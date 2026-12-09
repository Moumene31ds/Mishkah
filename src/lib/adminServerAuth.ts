import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

export const ROOT_ADMIN_EMAIL = 'attouabdelkarim2@gmail.com';

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const rateBuckets = new Map<string, number[]>();

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache | null = null;

export const ADMIN_NO_STORE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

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

function getClientKey(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  const chain = fwd
    ? fwd
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const ip =
    (chain.length > 0 ? chain[chain.length - 1] : null) ||
    req.headers.get('x-real-ip')?.trim() ||
    'unknown';
  return ip || 'unknown';
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) || [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 500) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        rateBuckets.delete(k);
      }
    }
  }
  return true;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && now < certCache.expiresAtMs) {
    return certCache.certs;
  }
  const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public certificates (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Math.max(Number.parseInt(maxAgeMatch[1], 10), 60), 21_600) : 3600;
  certCache = {
    certs,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return certs;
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
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        active?: { booleanValue?: boolean };
        role?: { stringValue?: string };
        expiresAt?: { integerValue?: string; doubleValue?: number };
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
    const expRaw = doc.fields?.expiresAt?.integerValue
      ? Number.parseInt(doc.fields.expiresAt.integerValue, 10)
      : doc.fields?.expiresAt?.doubleValue;
    if (typeof expRaw === 'number' && Number.isFinite(expRaw) && expRaw > 0 && Date.now() > expRaw) {
      return null;
    }
    const roleStr = doc.fields?.role?.stringValue;
    const role: VerifiedAdminContext['role'] =
      roleStr === 'admin' || roleStr === 'moderator' || roleStr === 'auditor' ? roleStr : 'admin';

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
  const clientKey = getClientKey(req);
  if (!checkRateLimit(clientKey)) {
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many admin requests. Please wait before retrying.',
    };
  }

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

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: {
      sign_in_provider?: string;
      identities?: Record<string, unknown>;
    };
  };

  try {
    header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'JWT_DECODE_FAILED',
      message: 'Unable to decode token.',
    };
  }

  if (header.alg !== 'RS256' || !header.kid) {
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
    if (!certs[header.kid]) {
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

  const certPem = certs[header.kid];
  if (!certPem) {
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
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > nowSec + 300
  ) {
    return {
      ok: false,
      status: 401,
      code: 'TOKEN_EXPIRED_OR_FUTURE',
      message: 'Token is expired or has invalid timestamps.',
    };
  }

  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_SUBJECT',
      message: 'Invalid token subject.',
    };
  }

  const provider = payload.firebase?.sign_in_provider || 'unknown';
  const identities = payload.firebase?.identities;
  const hasGoogleIdentity = Boolean(
    identities && typeof identities === 'object' && 'google.com' in identities
  );
  if (provider === 'anonymous' && !hasGoogleIdentity) {
    return {
      ok: false,
      status: 403,
      code: 'ANONYMOUS_DENIED',
      message: 'Anonymous accounts cannot access admin endpoints.',
    };
  }

  const email = (payload.email || '').trim().toLowerCase();
  if (!email || payload.email_verified !== true) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_UNVERIFIED',
      message: 'A verified email address is required.',
    };
  }

  const isRoot = email === ROOT_ADMIN_EMAIL;
  let role: VerifiedAdminContext['role'] | null = isRoot ? 'root_super_admin' : null;
  let permissions: VerifiedAdminContext['permissions'] = getDefaultPermissionsForRole('root_super_admin');

  if (!isRoot) {
    const delegated = await fetchDelegatedAdminRole(projectId, email, token);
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
      uid: payload.sub,
      email,
      role,
      isRoot,
      provider,
      authTime: payload.auth_time,
      exp: payload.exp,
      permissions,
    },
  };
}
