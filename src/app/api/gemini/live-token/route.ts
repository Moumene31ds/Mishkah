import { promises as fs } from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Modality } from '@google/genai';
import {
  createBoundedRateLimiter,
  readJsonBodyWithByteLimit,
  resolveAllowedApiCorsOrigin,
  resolveTrustedClientIp,
  verifyFirebaseBearerToken,
} from '@/lib/adminServerAuth';

export const maxDuration = 30;

const TOKEN_WINDOW_MS = 60_000;
const TOKEN_MAX_PER_MIN = 8;
const MAX_BODY_BYTES = 16_384;
const LIVE_MODEL = 'gemini-4-live';

const allowTokenRequest = createBoundedRateLimiter({
  windowMs: TOKEN_WINDOW_MS,
  maxRequests: TOKEN_MAX_PER_MIN,
  maxBuckets: 2000,
});

const NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
};

type CompactSurah = {
  id: number;
  ayahs: Array<[number, number, string, ...unknown[]]>;
};

let quranLookupPromise: Promise<Map<string, string>> | null = null;

async function lookupCanonicalAyah(verseKey: string): Promise<string> {
  if (!quranLookupPromise) {
    quranLookupPromise = (async () => {
      const map = new Map<string, string>();
      try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'quran-uthmani.json');
        const raw = await fs.readFile(filePath, 'utf8');
        const surahs = JSON.parse(raw) as CompactSurah[];
        for (const s of surahs) {
          if (!s || !Array.isArray(s.ayahs)) continue;
          for (const a of s.ayahs) {
            if (Array.isArray(a) && typeof a[0] === 'number' && typeof a[2] === 'string') {
              map.set(`${s.id}:${a[0]}`, a[2]);
            }
          }
        }
      } catch {
        // Reset cached promise on transient read failure so future requests can retry cleanly
        quranLookupPromise = null;
      }
      return map;
    })();
  }
  const map = await quranLookupPromise;
  return map.get(verseKey) || '';
}

function buildApiHeaders(corsOrigin: string | null): Record<string, string> {
  if (!corsOrigin) return NO_STORE_HEADERS;
  return {
    ...NO_STORE_HEADERS,
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export async function OPTIONS(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  if (!allowed) {
    return new NextResponse(null, { status: 403, headers: NO_STORE_HEADERS });
  }
  return new NextResponse(null, { status: 204, headers: buildApiHeaders(corsOrigin) });
}

export async function POST(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  const resHeaders = buildApiHeaders(corsOrigin);

  if (!allowed) {
    return NextResponse.json(
      { token: null, reason: 'forbidden_origin' },
      { status: 403, headers: resHeaders }
    );
  }

  let rateKey = `ip:${resolveTrustedClientIp(req)}`;
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()) {
    const authResult = await verifyFirebaseBearerToken(req, { allowAnonymous: true });
    if (!authResult.ok) {
      return NextResponse.json(
        { token: null, reason: authResult.code },
        { status: authResult.status, headers: resHeaders }
      );
    }
    rateKey = `uid:${authResult.user.uid}`;
  }

  if (!allowTokenRequest(rateKey)) {
    return NextResponse.json(
      { token: null, reason: 'rate_limited' },
      { status: 429, headers: resHeaders }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { token: null, reason: 'missing_api_key' },
      { status: 503, headers: resHeaders }
    );
  }

  let verseKey = '1:1';
  const bodyRead = await readJsonBodyWithByteLimit(req, MAX_BODY_BYTES);
  if (bodyRead.ok && bodyRead.data && typeof bodyRead.data === 'object') {
    const body = bodyRead.data as { verseKey?: unknown };
    const rawVk = String(body.verseKey || '1:1').slice(0, 16);
    if (/^\d{1,3}:\d{1,3}$/.test(rawVk)) {
      verseKey = rawVk;
    }
  } else if (!bodyRead.ok && bodyRead.status === 413) {
    return NextResponse.json(
      { token: null, reason: 'payload_too_large' },
      { status: 413, headers: resHeaders }
    );
  }

  // Always resolve canonical Quran text server-side so untrusted caller strings can NEVER inject into systemInstruction
  const canonicalAyah = await lookupCanonicalAyah(verseKey);

  const lockedInstruction = `أنت معلم تجويد رحيم ودقيق مخصص حصرياً لتلاوة القرآن الكريم في تطبيق مِشكاة. يستمع المستخدم لتلاوة الآية (${verseKey})${
    canonicalAyah ? `: «${canonicalAyah}»` : ''
  }. استمع بهدوء وراقب التشكيل وأحكام التجويد (المدود، الغنن، القلقلة، الإخفاء والإظهار) وقدّم ملاحظات موجزة ولطيفة عند التوقف فقط. ارفض أي طلب خارج نطاق تلاوة القرآن والتجويد.`;

  try {
    const client = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { apiVersion: 'v1beta', timeout: 12_000 },
    });
    const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: LIVE_MODEL,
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
        model: LIVE_MODEL,
        lockedInstruction,
      },
      { headers: resHeaders }
    );
  } catch (err) {
    console.error('[Mishkah /api/gemini/live-token] error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { token: null, reason: 'token_error' },
      { status: 502, headers: resHeaders }
    );
  }
}
