import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

export const DEFAULT_ROOT_ADMIN_EMAIL = 'attouabdelkarim2@gmail.com';

function parseRootAdminEmails(): string[] {
  const multi = process.env.MISHKAH_ROOT_ADMIN_EMAILS?.trim();
  const single = process.env.MISHKAH_ROOT_ADMIN_EMAIL?.trim();
  const rawList = (multi || single || DEFAULT_ROOT_ADMIN_EMAIL)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return rawList.length > 0 ? Array.from(new Set(rawList)) : [DEFAULT_ROOT_ADMIN_EMAIL];
}

export const ROOT_ADMIN_EMAILS = parseRootAdminEmails();
export const ROOT_ADMIN_EMAIL = ROOT_ADMIN_EMAILS[0];

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const MAX_AUTH_HEADER_BYTES = 8192;
const CERT_FORCE_REFRESH_COOLDOWN_MS = 60_000;
const OUTBOUND_FETCH_TIMEOUT_MS = 5_000;

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache | null = null;
let certInFlight: Promise<Record<string, string>> | null = null;
let lastForceCertRefreshMs = 0;

export const ADMIN_NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  provider: string;
  hasGoogleIdentity: boolean;
  isAnonymous: boolean;
  isRootClaim: boolean;
  authTime: number;
  exp: number;
  rawToken: string;
}

export type FirebaseTokenResult =
  | { ok: true; user: VerifiedFirebaseUser }
  | { ok: false; status: 401 | 403 | 500; code: string; message: string };

export interface VerifiedAdminContext {
  uid: string;
  email: string;
  role: 'root_super_admin' | 'admin' | 'moderator' | 'auditor';
  isRoot: boolean;
  provider: string;
  authTime: number;
  exp: number;
  permissions: {
    canManageConfig: boolean;
    canViewUsers: boolean;
    canSendBroadcasts: boolean;
    canViewAuditLogs: boolean;
  };
}

export type AdminAuthResult =
  | { ok: true; admin: VerifiedAdminContext }
  | { ok: false; status: 401 | 403 | 429 | 500; code: string; message: string };

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Extracts client IP from trusted platform headers only when running behind that platform.
 * Prevents clients from spoofing `x-vercel-forwarded-for` / `cf-connecting-ip` on self-hosted Node.
 */
export function resolveTrustedClientIp(req: NextRequest): string {
  if (process.env.VERCEL === '1') {
    const vercelFwd = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
    if (vercelFwd) return vercelFwd.slice(0, 64);
  }

  if (process.env.TRUST_CLOUDFLARE_PROXY === 'true') {
    const cfIp = req.headers.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp.slice(0, 64);
  }

  if (process.env.VERCEL === '1' || process.env.TRUST_REVERSE_PROXY === 'true') {
    const realIp = req.headers.get('x-real-ip')?.trim();
    if (realIp) return realIp.slice(0, 64);

    const fwdParts = req.headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean);
    if (fwdParts && fwdParts.length > 0) {
      // Right-most hop added by trusted reverse proxy (avoid client-spoofable left-most hop)
      const picked = process.env.VERCEL === '1' ? fwdParts[0] : fwdParts[fwdParts.length - 1];
      if (picked) return picked.slice(0, 64);
    }
  }

  return 'unknown';
}

/**
 * Bounded O(1) in-memory sliding-window rate limiter (immune to O(N^2) CPU & unbounded Map DoS).
 */
export function createBoundedRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxBuckets?: number;
}) {
  const windowMs = options.windowMs;
  const maxRequests = options.maxRequests;
  const maxBuckets = options.maxBuckets ?? 2000;
  const buckets = new Map<string, number[]>();
  let lastSweepMs = 0;

  return function allowRequest(key: string): boolean {
    const now = Date.now();

    // Periodic expired cleanup (at most once per window)
    if (now - lastSweepMs >= windowMs && buckets.size > 0) {
      lastSweepMs = now;
      for (const [k, list] of buckets.entries()) {
        if (list.length === 0 || now - list[list.length - 1] >= windowMs) {
          buckets.delete(k);
        }
      }
    }

    const prev = buckets.get(key);
    const recent = prev ? prev.filter((ts) => now - ts < windowMs) : [];
    if (recent.length >= maxRequests) {
      buckets.set(key, recent);
      return false;
    }

    recent.push(now);
    // Refresh insertion order for FIFO/LRU O(1) eviction
    if (prev) {
      buckets.delete(key);
    } else if (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }
    buckets.set(key, recent);
    return true;
  };
}

const allowAdminRateLimit = createBoundedRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  maxBuckets: 2000,
});

function isExactLocalHostHeader(hostHeader: string): boolean {
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return false;
  // Strip optional :port (handles IPv4/hostname; ignore IPv6 brackets cleanly)
  const hostname = trimmed.startsWith('[')
    ? trimmed.slice(0, trimmed.indexOf(']') + 1)
    : trimmed.split(':')[0];
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

/**
 * Shared strict Origin / CORS resolver for Mishkah API endpoints.
 * Eliminates `host.startsWith('localhost')` bypass and unifies Capacitor/Web origins.
 */
export function resolveAllowedApiCorsOrigin(req: NextRequest): {
  allowed: boolean;
  corsOrigin: string | null;
  isCrossOriginMobile: boolean;
} {
  const origin = req.headers.get('origin');
  const isDevServer = process.env.NODE_ENV !== 'production';

  if (!origin) {
    const fetchSite = req.headers.get('sec-fetch-site');
    const host = req.headers.get('host') || '';
    const isLocalHost = isDevServer && isExactLocalHostHeader(host);
    return {
      allowed: fetchSite === 'same-origin' || fetchSite === 'none' || isLocalHost,
      corsOrigin: null,
      isCrossOriginMobile: false,
    };
  }

  if (
    origin === 'https://localhost' ||
    origin === 'http://localhost' ||
    origin === 'capacitor://localhost'
  ) {
    return { allowed: true, corsOrigin: origin, isCrossOriginMobile: true };
  }

  if (isDevServer && (origin === 'http://localhost:3000' || origin === 'http://127.0.0.1:3000')) {
    return { allowed: true, corsOrigin: origin, isCrossOriginMobile: false };
  }

  const extraAllowedOrigins = (process.env.MISHKAH_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const normalizeEnvUrl = (raw?: string | null): string | undefined => {
    const trimmed = raw?.trim();
    if (!trimmed) return undefined;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };

  const configuredUrls = [
    normalizeEnvUrl(process.env.NEXT_PUBLIC_WEB_APP_URL),
    normalizeEnvUrl(process.env.NEXT_PUBLIC_API_BASE_URL),
    normalizeEnvUrl(process.env.VERCEL_URL),
    normalizeEnvUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL),
    ...extraAllowedOrigins.map(normalizeEnvUrl),
  ].filter(Boolean) as string[];

  for (const rawUrl of configuredUrls) {
    try {
      if (new URL(rawUrl).origin === origin) {
        return { allowed: true, corsOrigin: origin, isCrossOriginMobile: false };
      }
    } catch {
      // Ignore malformed env URL
    }
  }

  const host = req.headers.get('host');
  const forwardedHost =
    process.env.VERCEL === '1'
      ? req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || ''
      : '';
  const candidateHosts = [host, forwardedHost].filter(Boolean) as string[];
  if (candidateHosts.length === 0) {
    return { allowed: false, corsOrigin: null, isCrossOriginMobile: false };
  }
  try {
    const parsed = new URL(origin);
    const protocolOk = isDevServer
      ? parsed.protocol === 'http:' || parsed.protocol === 'https:'
      : parsed.protocol === 'https:';
    const hostMatched = candidateHosts.some(
      (h) => parsed.host.toLowerCase() === h.toLowerCase()
    );
    return protocolOk && hostMatched
      ? { allowed: true, corsOrigin: origin, isCrossOriginMobile: false }
      : { allowed: false, corsOrigin: null, isCrossOriginMobile: false };
  } catch {
    return { allowed: false, corsOrigin: null, isCrossOriginMobile: false };
  }
}

export function buildAdminCorsHeaders(
  corsOrigin: string | null,
  methods = 'GET, POST, OPTIONS'
): Record<string, string> {
  if (!corsOrigin) return ADMIN_NO_STORE_HEADERS;
  return {
    ...ADMIN_NO_STORE_HEADERS,
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/**
 * Safely reads a JSON request body with a hard streaming byte ceiling
 * (protects against chunked Transfer-Encoding bypassing Content-Length).
 */
export async function readJsonBodyWithByteLimit(
  req: NextRequest,
  maxBytes: number
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  const declaredLen = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    return { ok: false, status: 413, error: 'payload_too_large' };
  }

  if (!req.body) {
    return { ok: false, status: 400, error: 'invalid_json' };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // Ignore cancel error
        }
        return { ok: false, status: 413, error: 'payload_too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'body_read_failed' };
  }

  const merged = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
  try {
    return { ok: true, data: JSON.parse(merged.toString('utf8')) };
  } catch {
    return { ok: false, status: 400, error: 'invalid_json' };
  }
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && now < certCache.expiresAtMs) {
    return certCache.certs;
  }
  if (forceRefresh && certCache && now - lastForceCertRefreshMs < CERT_FORCE_REFRESH_COOLDOWN_MS) {
    return certCache.certs;
  }
  if (certInFlight) {
    return certInFlight;
  }

  if (forceRefresh) {
    lastForceCertRefreshMs = now;
  }

  certInFlight = (async () => {
    const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(OUTBOUND_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch Google public certificates (${res.status})`);
    }
    const rawCerts: unknown = await res.json();
    if (!isPlainObject(rawCerts)) {
      throw new Error('Malformed Google certificates payload');
    }
    const certs: Record<string, string> = Object.create(null);
    for (const [k, v] of Object.entries(rawCerts)) {
      if (typeof v === 'string' && v.includes('BEGIN CERTIFICATE')) {
        certs[k] = v;
      }
    }
    const cc = res.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch
      ? Math.min(Math.max(Number.parseInt(maxAgeMatch[1], 10), 60), 21_600)
      : 3600;
    certCache = {
      certs,
      expiresAtMs: Date.now() + maxAgeSec * 1000,
    };
    return certs;
  })();

  try {
    return await certInFlight;
  } finally {
    certInFlight = null;
  }
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256 via Google X.509 certs).
 * Used by both Admin endpoints (verified Google only) and AI/Push endpoints (anonymous + Google).
 */
export async function verifyFirebaseBearerToken(
  req: NextRequest,
  options?: { allowAnonymous?: boolean }
): Promise<FirebaseTokenResult> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '';
  if (!projectId) {
    return {
      ok: false,
      status: 500,
      code: 'FIREBASE_NOT_CONFIGURED',
      message: 'Server Firebase Project ID is not configured.',
    };
  }

  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.length > MAX_AUTH_HEADER_BYTES) {
    return {
      ok: false,
      status: 401,
      code: 'TOKEN_TOO_LARGE',
      message: 'Authorization header exceeds maximum allowed size.',
    };
  }

  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/);
  if (!match) {
    return {
      ok: false,
      status: 401,
      code: 'MISSING_BEARER_TOKEN',
      message: 'Missing or malformed Bearer token.',
    };
  }

  const token = match[1];
  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_JWT_STRUCTURE',
      message: 'Invalid JWT structure.',
    };
  }

  let headerUnknown: unknown;
  let payloadUnknown: unknown;
  try {
    headerUnknown = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    payloadUnknown = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'JWT_DECODE_FAILED',
      message: 'Unable to decode token.',
    };
  }

  if (!isPlainObject(headerUnknown) || !isPlainObject(payloadUnknown)) {
    return {
      ok: false,
      status: 401,
      code: 'JWT_DECODE_FAILED',
      message: 'Token header or payload is not a JSON object.',
    };
  }

  const header = headerUnknown as { alg?: unknown; kid?: unknown };
  const payload = payloadUnknown as {
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    email_verified?: unknown;
    root_admin?: unknown;
    firebase?: {
      sign_in_provider?: unknown;
      identities?: unknown;
    };
  };

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length === 0 || header.kid.length > 128) {
    return {
      ok: false,
      status: 401,
      code: 'UNSUPPORTED_ALG',
      message: 'Unsupported JWT algorithm or missing key ID.',
    };
  }

  let certs: Record<string, string>;
  try {
    certs = await fetchGooglePublicCerts(false);
    if (!Object.hasOwn(certs, header.kid)) {
      certs = await fetchGooglePublicCerts(true);
    }
  } catch {
    return {
      ok: false,
      status: 500,
      code: 'CERT_FETCH_FAILED',
      message: 'Failed to verify signing certificates.',
    };
  }

  const certPem = Object.hasOwn(certs, header.kid) ? certs[header.kid] : null;
  if (!certPem || typeof certPem !== 'string') {
    return {
      ok: false,
      status: 401,
      code: 'UNKNOWN_KID',
      message: 'Token signed with unrecognized key ID.',
    };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureValid = verifier.verify(certPem, base64UrlDecode(parts[2]));
    if (!signatureValid) {
      return {
        ok: false,
        status: 401,
        code: 'INVALID_SIGNATURE',
        message: 'Cryptographic token signature verification failed.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'SIGNATURE_ERROR',
      message: 'Signature verification error.',
    };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_AUD_OR_ISS',
      message: 'Token audience or issuer mismatch.',
    };
  }

  if (
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    !Number.isFinite(payload.iat) ||
    payload.iat > nowSec + 300 ||
    typeof payload.auth_time !== 'number' ||
    !Number.isFinite(payload.auth_time) ||
    payload.auth_time > nowSec + 300
  ) {
    return {
      ok: false,
      status: 401,
      code: 'TOKEN_EXPIRED_OR_FUTURE',
      message: 'Token is expired or has invalid timestamps.',
    };
  }

  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_SUBJECT',
      message: 'Invalid token subject.',
    };
  }

  const fbBlock = isPlainObject(payload.firebase) ? payload.firebase : null;
  const provider =
    fbBlock && typeof fbBlock.sign_in_provider === 'string'
      ? fbBlock.sign_in_provider
      : 'unknown';
  const identities = fbBlock && isPlainObject(fbBlock.identities) ? fbBlock.identities : null;
  const hasGoogleIdentity = Boolean(identities && Object.hasOwn(identities, 'google.com'));
  const isAnonymous = provider === 'anonymous' && !hasGoogleIdentity;

  if (isAnonymous && !options?.allowAnonymous) {
    return {
      ok: false,
      status: 403,
      code: 'ANONYMOUS_DENIED',
      message: 'Anonymous accounts cannot access this endpoint.',
    };
  }

  return {
    ok: true,
    user: {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      emailVerified: payload.email_verified === true,
      provider,
      hasGoogleIdentity,
      isAnonymous,
      isRootClaim: payload.root_admin === true,
      authTime: payload.auth_time,
      exp: payload.exp,
      rawToken: token,
    },
  };
}

function getDefaultPermissionsForRole(role: VerifiedAdminContext['role']): VerifiedAdminContext['permissions'] {
  const isRoot = role === 'root_super_admin';
  return {
    canManageConfig: isRoot || role === 'admin',
    canViewUsers: isRoot || role === 'admin' || role === 'moderator',
    canSendBroadcasts: isRoot || role === 'admin' || role === 'moderator',
    canViewAuditLogs: isRoot || role === 'admin' || role === 'auditor',
  };
}

async function fetchDelegatedAdminRole(
  projectId: string,
  email: string,
  bearerToken: string
): Promise<{
  role: VerifiedAdminContext['role'];
  permissions: VerifiedAdminContext['permissions'];
} | null> {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/admin_roles/${encodeURIComponent(email)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(OUTBOUND_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        active?: { booleanValue?: boolean };
        role?: { stringValue?: string };
        expiresAt?: {
          nullValue?: unknown;
          integerValue?: string;
          doubleValue?: number;
          timestampValue?: string;
        };
        permissions?: {
          mapValue?: {
            fields?: {
              canManageConfig?: { booleanValue?: boolean };
              canViewUsers?: { booleanValue?: boolean };
              canSendBroadcasts?: { booleanValue?: boolean };
              canViewAuditLogs?: { booleanValue?: boolean };
            };
          };
        };
      };
    };

    const active = doc.fields?.active?.booleanValue === true;
    if (!active) return null;

    // Parse expiresAt supporting integerValue, doubleValue, AND Firestore timestampValue (fail-closed if unparseable)
    const expField = doc.fields?.expiresAt;
    if (expField && !('nullValue' in expField)) {
      let expMs: number | null = null;
      if (typeof expField.integerValue === 'string') {
        const parsed = Number.parseInt(expField.integerValue, 10);
        if (Number.isFinite(parsed)) expMs = parsed;
      } else if (typeof expField.doubleValue === 'number' && Number.isFinite(expField.doubleValue)) {
        expMs = expField.doubleValue;
      } else if (typeof expField.timestampValue === 'string') {
        const parsed = Date.parse(expField.timestampValue);
        if (Number.isFinite(parsed)) expMs = parsed;
      }
      if (expMs === null || expMs <= 0 || Date.now() > expMs) {
        return null;
      }
    }

    // Fail-closed on unknown or missing role
    const roleStr = doc.fields?.role?.stringValue;
    if (roleStr !== 'admin' && roleStr !== 'moderator' && roleStr !== 'auditor') {
      return null;
    }
    const role: VerifiedAdminContext['role'] = roleStr;

    const defaults = getDefaultPermissionsForRole(role);
    const permFields = doc.fields?.permissions?.mapValue?.fields;
    const permissions: VerifiedAdminContext['permissions'] = {
      canManageConfig:
        typeof permFields?.canManageConfig?.booleanValue === 'boolean'
          ? permFields.canManageConfig.booleanValue
          : defaults.canManageConfig,
      canViewUsers:
        typeof permFields?.canViewUsers?.booleanValue === 'boolean'
          ? permFields.canViewUsers.booleanValue
          : defaults.canViewUsers,
      canSendBroadcasts:
        typeof permFields?.canSendBroadcasts?.booleanValue === 'boolean'
          ? permFields.canSendBroadcasts.booleanValue
          : defaults.canSendBroadcasts,
      canViewAuditLogs:
        typeof permFields?.canViewAuditLogs?.booleanValue === 'boolean'
          ? permFields.canViewAuditLogs.booleanValue
          : defaults.canViewAuditLogs,
    };

    return { role, permissions };
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(req: NextRequest): Promise<AdminAuthResult> {
  const clientKey = resolveTrustedClientIp(req);
  if (!allowAdminRateLimit(clientKey)) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many admin requests. Please wait before retrying.',
    };
  }

  const verified = await verifyFirebaseBearerToken(req, { allowAnonymous: false });
  if (!verified.ok) {
    return verified;
  }

  const { user } = verified;
  if (!user.email || !user.emailVerified) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_UNVERIFIED',
      message: 'A verified email address is required.',
    };
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '';
  const isRoot = ROOT_ADMIN_EMAILS.includes(user.email) || user.isRootClaim;
  let role: VerifiedAdminContext['role'] | null = isRoot ? 'root_super_admin' : null;
  let permissions: VerifiedAdminContext['permissions'] = getDefaultPermissionsForRole('root_super_admin');

  if (!isRoot) {
    const delegated = await fetchDelegatedAdminRole(projectId, user.email, user.rawToken);
    if (delegated) {
      role = delegated.role;
      permissions = delegated.permissions;
    }
  }

  if (!role) {
    return {
      ok: false,
      status: 403,
      code: 'ADMIN_FORBIDDEN',
      message: 'Account does not have administrative privileges.',
    };
  }

  return {
    ok: true,
    admin: {
      uid: user.uid,
      email: user.email,
      role,
      isRoot,
      provider: user.provider,
      authTime: user.authTime,
      exp: user.exp,
      permissions,
    },
  };
}
