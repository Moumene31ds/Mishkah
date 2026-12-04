import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Modality } from '@google/genai';

const TOKEN_WINDOW_MS = 60_000;
const TOKEN_MAX_PER_MIN = 8;
const tokenBuckets = new Map<string, number[]>();

const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
};

function resolveAllowedCorsOrigin(req: NextRequest): { allowed: boolean; corsOrigin: string | null } {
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
      // Ignore invalid env URL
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

function buildApiHeaders(corsOrigin: string | null): Record<string, string> {
  if (!corsOrigin) return NO_STORE_HEADERS;
  return {
    ...NO_STORE_HEADERS,
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function isTokenRateLimited(req: NextRequest): boolean {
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
  const now = Date.now();
  const recent = (tokenBuckets.get(ip) || []).filter((t) => now - t < TOKEN_WINDOW_MS);
  if (recent.length >= TOKEN_MAX_PER_MIN) {
    tokenBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  tokenBuckets.set(ip, recent);
  if (tokenBuckets.size > 400) {
    for (const [k, v] of tokenBuckets) {
      if (v.length === 0 || now - v[v.length - 1] > TOKEN_WINDOW_MS) {
        tokenBuckets.delete(k);
      }
    }
  }
  return false;
}

export async function OPTIONS(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedCorsOrigin(req);
  if (!allowed) {
    return new NextResponse(null, { status: 403, headers: NO_STORE_HEADERS });
  }
  return new NextResponse(null, { status: 204, headers: buildApiHeaders(corsOrigin) });
}

export async function POST(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedCorsOrigin(req);
  const resHeaders = buildApiHeaders(corsOrigin);

  if (!allowed) {
    return NextResponse.json(
      { token: null, reason: 'forbidden_origin' },
      { status: 403, headers: resHeaders }
    );
  }

  if (isTokenRateLimited(req)) {
    return NextResponse.json(
      { token: null, reason: 'rate_limited' },
      { status: 429, headers: resHeaders }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { token: null, reason: 'missing_api_key' },
      { status: 200, headers: resHeaders }
    );
  }

  let verseKey = '1:1';
  let expectedAyah = '';
  try {
    const body = (await req.json()) as { verseKey?: unknown; expectedAyah?: unknown };
    const rawVk = String(body?.verseKey || '1:1').slice(0, 16);
    if (/^\d{1,3}:\d{1,3}$/.test(rawVk)) verseKey = rawVk;
    expectedAyah = String(body?.expectedAyah || '')
      .replace(/[\u0000-\u001f<>]/g, ' ')
      .slice(0, 1200);
  } catch {
    // Default verse fallback
  }

  const lockedInstruction = `أنت معلم تجويد رحيم ودقيق مخصص حصرياً لتلاوة القرآن الكريم في تطبيق مِشكاة. يستمع المستخدم لتلاوة الآية (${verseKey})${expectedAyah ? `: "${expectedAyah}"` : ''}. استمع بهدوء وراقب التشكيل وأحكام التجويد (المدود، الغنن، القلقلة، الإخفاء والإظهار) وقدّم ملاحظات موجزة ولطيفة عند التوقف فقط. ارفض أي طلب خارج نطاق تلاوة القرآن والتجويد.`;

  try {
    const client = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
    const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

    // gemini-3.8-live requires AUDIO response modality; transcriptions deliver live text safely.
    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [{ text: lockedInstruction }],
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        token: token.name || null,
        model: 'gemini-3.8-live',
        lockedInstruction,
      },
      { headers: resHeaders }
    );
  } catch (err) {
    console.error('[Mishkah /api/gemini/live-token] error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { token: null, reason: 'token_error' },
      { status: 200, headers: resHeaders }
    );
  }
}
