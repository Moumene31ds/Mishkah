import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getOrCreateVapidKeys,
  isAllowedPushEndpoint,
  isServerlessRuntime,
  sendWebPushNotification,
  validatePushSubscriptionKeys,
  type WebPushNotificationMessage,
  type WebPushSubscriptionPayload,
} from '@/lib/webPushServer';
import {
  createBoundedRateLimiter,
  readJsonBodyWithByteLimit,
  resolveAllowedApiCorsOrigin,
  resolveTrustedClientIp,
  verifyFirebaseBearerToken,
} from '@/lib/adminServerAuth';

const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
};

const MAX_PUSH_BODY_BYTES = 128_000;

const allowPushGet = createBoundedRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  maxBuckets: 2000,
});

const allowPushPostByIp = createBoundedRateLimiter({
  windowMs: 60_000,
  maxRequests: 40,
  maxBuckets: 2000,
});

const allowPushPostByUid = createBoundedRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  maxBuckets: 4000,
});

function buildPushHeaders(corsOrigin: string | null): Record<string, string> {
  if (!corsOrigin) return NO_STORE_HEADERS;
  return {
    ...NO_STORE_HEADERS,
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

const SubscriptionSchema = z
  .object({
    endpoint: z.string().url().max(2048),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({
      p256dh: z.string().min(80).max(200),
      auth: z.string().min(20).max(120),
    }),
  })
  .refine((sub) => validatePushSubscriptionKeys(sub.keys.p256dh, sub.keys.auth), {
    message: 'Invalid Web Push cryptographic subscription keys',
  });

const ScheduledPushItemSchema = z.object({
  id: z.string().max(120),
  fireAtEpochMs: z.number().int().positive(),
  title: z.string().min(1).max(140),
  body: z.string().min(1).max(320),
  category: z.string().max(40).optional(),
  prayerKey: z.string().max(24).optional(),
  url: z
    .string()
    .max(240)
    .refine((v) => v.startsWith('/') && !v.startsWith('//'), {
      message: 'Notification URL must be a relative path',
    })
    .optional(),
});

const PostRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('subscribe'),
    subscription: SubscriptionSchema,
    locale: z.enum(['ar', 'fr', 'en']).optional(),
    sendWelcome: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('test'),
    subscription: SubscriptionSchema,
    locale: z.enum(['ar', 'fr', 'en']).optional(),
    cityName: z.string().max(80).optional(),
    nextPrayerName: z.string().max(40).optional(),
    nextPrayerTime: z.string().max(24).optional(),
  }),
  z.object({
    action: z.literal('schedule-window'),
    subscription: SubscriptionSchema,
    locale: z.enum(['ar', 'fr', 'en']).optional(),
    alerts: z.array(ScheduledPushItemSchema).max(40),
  }),
  z.object({
    action: z.literal('unsubscribe'),
    endpoint: z.string().url().max(2048),
  }),
]);

// Lightweight in-memory rolling timer queue for long-lived Node.js deployments (`next start` / VPS)
// Keyed by `${ownerUid}::${endpoint}` so callers can never cancel or overwrite another user's timers
interface ActiveSubscriptionTimers {
  ownerUid: string;
  clientIp: string;
  timers: Set<ReturnType<typeof setTimeout>>;
}
const MAX_SUBSCRIPTION_TIMERS = 500;
const MAX_TIMERS_PER_UID = 3;
const MAX_TIMERS_PER_IP = 10;
const subscriptionTimers = new Map<string, ActiveSubscriptionTimers>();

function buildTimerKey(ownerUid: string, endpoint: string): string {
  return `${ownerUid}::${endpoint}`;
}

function clearTimersForOwnerEndpoint(ownerUid: string, endpoint: string) {
  const key = buildTimerKey(ownerUid, endpoint);
  const existing = subscriptionTimers.get(key);
  if (existing) {
    existing.timers.forEach((t) => clearTimeout(t));
    existing.timers.clear();
    subscriptionTimers.delete(key);
  }
}

function armInProcessPushTimers(
  ownerUid: string,
  clientIp: string,
  subscription: WebPushSubscriptionPayload,
  alerts: z.infer<typeof ScheduledPushItemSchema>[],
  locale: 'ar' | 'fr' | 'en'
): number {
  clearTimersForOwnerEndpoint(ownerUid, subscription.endpoint);

  // Enforce per-UID and per-IP caps so one attacker cannot evict legitimate users' timers
  let uidCount = 0;
  let ipCount = 0;
  let oldestUidKey: string | null = null;
  for (const [k, entry] of subscriptionTimers.entries()) {
    if (entry.ownerUid === ownerUid) {
      uidCount++;
      if (!oldestUidKey) oldestUidKey = k;
    }
    if (clientIp !== 'unknown' && entry.clientIp === clientIp) {
      ipCount++;
    }
  }
  if (uidCount >= MAX_TIMERS_PER_UID && oldestUidKey) {
    const old = subscriptionTimers.get(oldestUidKey);
    old?.timers.forEach((t) => clearTimeout(t));
    subscriptionTimers.delete(oldestUidKey);
  }
  if (clientIp !== 'unknown' && ipCount >= MAX_TIMERS_PER_IP) {
    return -1;
  }

  const now = Date.now();
  const maxHorizonMs = 48 * 3600_000;
  const timerKey = buildTimerKey(ownerUid, subscription.endpoint);
  const timerSet = new Set<ReturnType<typeof setTimeout>>();

  for (const item of alerts) {
    const delayMs = item.fireAtEpochMs - now;
    if (delayMs < 2_000 || delayMs > maxHorizonMs) continue;
    const timer = setTimeout(() => {
      timerSet.delete(timer);
      if (timerSet.size === 0) {
        subscriptionTimers.delete(timerKey);
      }
      const msg: WebPushNotificationMessage = {
        title: item.title,
        body: item.body,
        tag: `mishkah-push-${item.id}`,
        category: item.category || 'adhan',
        prayerKey: item.prayerKey,
        url: item.url || '/',
        locale,
      };
      void sendWebPushNotification(subscription, msg)
        .then((res) => {
          if (res && (res.status === 404 || res.status === 410)) {
            // Endpoint expired: cancel all remaining timers for this dead subscription
            for (const pending of timerSet) {
              clearTimeout(pending);
            }
            timerSet.clear();
            subscriptionTimers.delete(timerKey);
          }
        })
        .catch(() => {});
    }, delayMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    timerSet.add(timer);
  }

  if (timerSet.size > 0) {
    if (subscriptionTimers.size >= MAX_SUBSCRIPTION_TIMERS) {
      const oldestKey = subscriptionTimers.keys().next().value;
      if (oldestKey) {
        const old = subscriptionTimers.get(oldestKey);
        old?.timers.forEach((t) => clearTimeout(t));
        subscriptionTimers.delete(oldestKey);
      }
    }
    subscriptionTimers.set(timerKey, { ownerUid, clientIp, timers: timerSet });
  }
  return timerSet.size;
}

export async function OPTIONS(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  if (!allowed) {
    return new NextResponse(null, { status: 403, headers: NO_STORE_HEADERS });
  }
  return new NextResponse(null, { status: 204, headers: buildPushHeaders(corsOrigin) });
}

export async function GET(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  const resHeaders = buildPushHeaders(corsOrigin);
  if (!allowed) {
    return NextResponse.json(
      { supported: false, error: 'Forbidden origin' },
      { status: 403, headers: resHeaders }
    );
  }
  const ip = resolveTrustedClientIp(req);
  if (!allowPushGet(ip)) {
    return NextResponse.json(
      { supported: false, error: 'Rate limited' },
      { status: 429, headers: resHeaders }
    );
  }
  try {
    const vapid = getOrCreateVapidKeys();
    return NextResponse.json(
      {
        supported: true,
        publicKey: vapid.publicKey,
        schedulingMode: isServerlessRuntime() ? 'serverless_ephemeral' : 'in_process_node',
      },
      { status: 200, headers: resHeaders }
    );
  } catch {
    return NextResponse.json(
      { supported: false, error: 'PUSH_SERVICE_UNAVAILABLE' },
      { status: 503, headers: resHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  const resHeaders = buildPushHeaders(corsOrigin);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden origin' },
      { status: 403, headers: resHeaders }
    );
  }

  const clientIp = resolveTrustedClientIp(req);
  const hasFirebaseProject = Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim());
  if (!hasFirebaseProject && process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { ok: false, error: 'auth_service_unconfigured' },
      { status: 503, headers: resHeaders }
    );
  }

  if (!allowPushPostByIp(`ip:${clientIp}`)) {
    return NextResponse.json(
      { ok: false, error: 'Too many push requests, please wait a moment.' },
      { status: 429, headers: resHeaders }
    );
  }

  let ownerUid = `ip:${clientIp}`;
  if (hasFirebaseProject) {
    const authResult = await verifyFirebaseBearerToken(req, { allowAnonymous: true });
    if (!authResult.ok) {
      return NextResponse.json(
        { ok: false, error: authResult.code },
        { status: authResult.status, headers: resHeaders }
      );
    }
    ownerUid = authResult.user.uid;
    if (!allowPushPostByUid(`uid:${ownerUid}`)) {
      return NextResponse.json(
        { ok: false, error: 'Too many push requests, please wait a moment.' },
        { status: 429, headers: resHeaders }
      );
    }
  }

  const bodyRead = await readJsonBodyWithByteLimit(req, MAX_PUSH_BODY_BYTES);
  if (!bodyRead.ok) {
    return NextResponse.json(
      { ok: false, error: bodyRead.error },
      { status: bodyRead.status, headers: resHeaders }
    );
  }

  const parsed = PostRequestSchema.safeParse(bodyRead.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Invalid request parameters' },
      { status: 400, headers: resHeaders }
    );
  }

  const data = parsed.data;

  if (data.action === 'unsubscribe') {
    clearTimersForOwnerEndpoint(ownerUid, data.endpoint);
    return NextResponse.json({ ok: true }, { status: 200, headers: resHeaders });
  }

  if (!isAllowedPushEndpoint(data.subscription.endpoint)) {
    return NextResponse.json(
      { ok: false, error: 'Untrusted push endpoint domain' },
      { status: 400, headers: resHeaders }
    );
  }

  const locale = data.locale || 'ar';

  if (data.action === 'subscribe') {
    if (data.sendWelcome) {
      const welcomeMsg: WebPushNotificationMessage = {
        title:
          locale === 'fr'
            ? 'مِشكاة · Alertes iOS Safari activées ✓'
            : locale === 'en'
              ? 'Mishkah · iOS Safari Push Active ✓'
              : 'مِشكاة · تم تفعيل إشعارات iOS بنجاح ✓',
        body:
          locale === 'fr'
            ? 'Les rappels de prière arriveront désormais sur votre écran verrouillé iPhone/iPad.'
            : locale === 'en'
              ? 'Prayer alerts are now connected to Apple Push Notification Service on your Lock Screen.'
              : 'باتت إشعارات مِشكاة مربوطة بخدمة Apple Push لتصلك على شاشة القفل وساعة آبل.',
        tag: 'mishkah-ios-welcome',
        category: 'adhan',
        url: '/?sheet=notifications',
        locale,
      };
      const res = await sendWebPushNotification(data.subscription, welcomeMsg);
      return NextResponse.json(res, {
        status: res.ok ? 200 : res.status >= 400 && res.status < 600 ? res.status : 502,
        headers: resHeaders,
      });
    }
    return NextResponse.json({ ok: true }, { status: 200, headers: resHeaders });
  }

  if (data.action === 'test') {
    const prayerInfo =
      data.nextPrayerName && data.nextPrayerTime
        ? `${data.nextPrayerName} (${data.nextPrayerTime})`
        : '';
    const testMsg: WebPushNotificationMessage = {
      title:
        locale === 'fr'
          ? `🕌 Test Push iOS · ${data.cityName || 'Mishkah'}`
          : locale === 'en'
            ? `🕌 iOS Push Test · ${data.cityName || 'Mishkah'}`
            : `🕌 إشعار تجريبي لـ iOS · ${data.cityName || 'مِشكاة'}`,
      body:
        locale === 'fr'
          ? `Connexion Apple Push opérationnelle ✓ ${prayerInfo ? `Prochaine : ${prayerInfo}` : ''}`
          : locale === 'en'
            ? `Apple Web Push verified on Lock Screen ✓ ${prayerInfo ? `Next: ${prayerInfo}` : ''}`
            : `وصول فوري عبر خدمة Apple Push لشاشة القفل ✓ ${prayerInfo ? `الصلاة القادمة: ${prayerInfo}` : ''}`,
      tag: 'mishkah-ios-test',
      category: 'adhan',
      url: '/',
      locale,
    };
    const res = await sendWebPushNotification(data.subscription, testMsg);
    return NextResponse.json(res, {
      status: res.ok ? 200 : res.status >= 400 && res.status < 600 ? res.status : 502,
      headers: resHeaders,
    });
  }

  if (data.action === 'schedule-window') {
    if (isServerlessRuntime()) {
      return NextResponse.json(
        {
          ok: false,
          armedCount: 0,
          mode: 'serverless_ephemeral',
          error: 'Background scheduled Web Push requires persistent storage/cron on serverless deployments.',
        },
        { status: 501, headers: resHeaders }
      );
    }
    const armedCount = armInProcessPushTimers(ownerUid, clientIp, data.subscription, data.alerts, locale);
    if (armedCount < 0) {
      return NextResponse.json(
        { ok: false, armedCount: 0, error: 'too_many_active_subscriptions_for_ip' },
        { status: 429, headers: resHeaders }
      );
    }
    return NextResponse.json(
      { ok: true, armedCount, mode: 'in_process_node' },
      { status: 200, headers: resHeaders }
    );
  }

  return NextResponse.json({ ok: false }, { status: 400, headers: resHeaders });
}
