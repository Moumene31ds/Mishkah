import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getOrCreateVapidKeys,
  isAllowedPushEndpoint,
  sendWebPushNotification,
  type WebPushNotificationMessage,
  type WebPushSubscriptionPayload,
} from '@/lib/webPushServer';

const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
};

function resolveAllowedPushOrigin(req: NextRequest): { allowed: boolean; corsOrigin: string | null } {
  const origin = req.headers.get('origin');
  if (!origin) {
    const fetchSite = req.headers.get('sec-fetch-site');
    const host = req.headers.get('host') || '';
    const isLocalHost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    return { allowed: fetchSite === 'same-origin' || isLocalHost, corsOrigin: null };
  }
  const isDevServer = process.env.NODE_ENV !== 'production';
  if (
    origin === 'https://localhost' ||
    origin === 'capacitor://localhost' ||
    (isDevServer && origin === 'http://localhost:3000')
  ) {
    return { allowed: true, corsOrigin: origin };
  }
  const configuredWebUrl = process.env.NEXT_PUBLIC_WEB_APP_URL?.trim();
  if (configuredWebUrl) {
    try {
      if (new URL(configuredWebUrl).origin === origin) {
        return { allowed: true, corsOrigin: origin };
      }
    } catch {
      // Ignore invalid URL
    }
  }
  const host = req.headers.get('host');
  if (!host) return { allowed: false, corsOrigin: null };
  try {
    return new URL(origin).host === host
      ? { allowed: true, corsOrigin: origin }
      : { allowed: false, corsOrigin: null };
  } catch {
    return { allowed: false, corsOrigin: null };
  }
}

function buildPushHeaders(corsOrigin: string | null): Record<string, string> {
  if (!corsOrigin) return NO_STORE_HEADERS;
  return {
    ...NO_STORE_HEADERS,
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

const SubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(40).max(200),
    auth: z.string().min(16).max(120),
  }),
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

// Lightweight in-memory rolling timer queue for active Node.js server deployments (`next start` / Cloud Run / VPS)
interface ActiveSubscriptionTimers {
  timers: ReturnType<typeof setTimeout>[];
}
const MAX_SUBSCRIPTION_TIMERS = 500;
const subscriptionTimers = new Map<string, ActiveSubscriptionTimers>();
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = (rateBuckets.get(ip) || []).filter((t) => now - t < 60_000);
  if (bucket.length >= 20) {
    rateBuckets.set(ip, bucket);
    return false;
  }
  bucket.push(now);
  rateBuckets.set(ip, bucket);
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.length === 0 || now - list[list.length - 1] > 60_000) {
        rateBuckets.delete(k);
      }
    }
  }
  return true;
}

function clearTimersForEndpoint(endpoint: string) {
  const existing = subscriptionTimers.get(endpoint);
  if (existing) {
    existing.timers.forEach((t) => clearTimeout(t));
    subscriptionTimers.delete(endpoint);
  }
}

function armInProcessPushTimers(
  subscription: WebPushSubscriptionPayload,
  alerts: z.infer<typeof ScheduledPushItemSchema>[],
  locale: 'ar' | 'fr' | 'en'
): number {
  clearTimersForEndpoint(subscription.endpoint);
  const now = Date.now();
  const maxHorizonMs = 48 * 3600_000; // Up to 48h in-memory timer horizon
  const timers: ReturnType<typeof setTimeout>[] = [];

  for (const item of alerts) {
    const delayMs = item.fireAtEpochMs - now;
    if (delayMs < 2_000 || delayMs > maxHorizonMs) continue;
    const timer = setTimeout(() => {
      const msg: WebPushNotificationMessage = {
        title: item.title,
        body: item.body,
        tag: `mishkah-push-${item.id}`,
        category: item.category || 'adhan',
        prayerKey: item.prayerKey,
        url: item.url || '/',
        locale,
      };
      void sendWebPushNotification(subscription, msg).catch(() => {});
    }, delayMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    timers.push(timer);
  }

  if (timers.length > 0) {
    if (subscriptionTimers.size >= MAX_SUBSCRIPTION_TIMERS) {
      const oldestKey = subscriptionTimers.keys().next().value;
      if (oldestKey) clearTimersForEndpoint(oldestKey);
    }
    subscriptionTimers.set(subscription.endpoint, { timers });
  }
  return timers.length;
}

export async function OPTIONS(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedPushOrigin(req);
  if (!allowed) {
    return new NextResponse(null, { status: 403, headers: NO_STORE_HEADERS });
  }
  return new NextResponse(null, { status: 204, headers: buildPushHeaders(corsOrigin) });
}

export async function GET(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedPushOrigin(req);
  const resHeaders = buildPushHeaders(corsOrigin);
  if (!allowed) {
    return NextResponse.json(
      { supported: false, error: 'Forbidden origin' },
      { status: 403, headers: resHeaders }
    );
  }
  try {
    const vapid = getOrCreateVapidKeys();
    return NextResponse.json(
      {
        supported: true,
        publicKey: vapid.publicKey,
      },
      { status: 200, headers: resHeaders }
    );
  } catch {
    return NextResponse.json(
      { supported: false, error: 'VAPID initialization failed' },
      { status: 500, headers: resHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedPushOrigin(req);
  const resHeaders = buildPushHeaders(corsOrigin);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden origin' },
      { status: 403, headers: resHeaders }
    );
  }

  const forwardedChain = req.headers
    .get('x-forwarded-for')
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const ip =
    (forwardedChain && forwardedChain.length > 0
      ? forwardedChain[forwardedChain.length - 1]
      : null) ||
    req.headers.get('x-real-ip')?.trim() ||
    'local';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { ok: false, error: 'Too many push requests, please wait a moment.' },
      { status: 429, headers: resHeaders }
    );
  }

  let bodyUnknown: unknown;
  try {
    bodyUnknown = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON payload' },
      { status: 400, headers: resHeaders }
    );
  }

  const parsed = PostRequestSchema.safeParse(bodyUnknown);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Invalid request parameters' },
      { status: 400, headers: resHeaders }
    );
  }

  const data = parsed.data;

  if (data.action === 'unsubscribe') {
    clearTimersForEndpoint(data.endpoint);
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
        status: res.ok ? 200 : 502,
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
      status: res.ok ? 200 : 502,
      headers: resHeaders,
    });
  }

  if (data.action === 'schedule-window') {
    const armedCount = armInProcessPushTimers(data.subscription, data.alerts, locale);
    return NextResponse.json(
      { ok: true, armedCount },
      { status: 200, headers: resHeaders }
    );
  }

  return NextResponse.json({ ok: false }, { status: 400, headers: resHeaders });
}
