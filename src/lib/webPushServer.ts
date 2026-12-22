import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface WebPushSubscriptionPayload {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface WebPushNotificationMessage {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  category?: string;
  prayerKey?: string;
  badgeCount?: number;
  locale?: 'ar' | 'fr' | 'en';
}

interface StoredVapidKeyPair {
  publicKey: string;
  privateJwk: JsonWebKey;
  subject: string;
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.push.apple.com',
  'web.push.apple.com',
  'fcm.googleapis.com',
  '.fcm.googleapis.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
];

const MAX_WEB_PUSH_PLAINTEXT_BYTES = 4079; // paddedPlaintext (+1B delimiter) + 16B GCM tag <= 4096B record size
const PUSH_FETCH_TIMEOUT_MS = 10_000;

let cachedVapid: StoredVapidKeyPair | null = null;

export function isAllowedPushEndpoint(endpointRaw: string): boolean {
  try {
    const parsed = new URL(endpointRaw);
    if (parsed.protocol !== 'https:') return false;
    // Reject non-standard ports and embedded URL credentials
    if (parsed.port !== '' || parsed.username !== '' || parsed.password !== '') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) =>
        host === suffix.replace(/^\./, '') || (suffix.startsWith('.') && host.endsWith(suffix))
    );
  } catch {
    return false;
  }
}

function padTo32Bytes(buf: Buffer): Buffer {
  if (buf.length === 32) return buf;
  if (buf.length > 32) return buf.subarray(buf.length - 32);
  return Buffer.concat([Buffer.alloc(32 - buf.length), buf]);
}

function resolveValidatedVapidSubject(): string {
  const raw = (process.env.VAPID_SUBJECT || 'mailto:alerts@mishkah.app').trim();
  if (raw.startsWith('mailto:') || raw.startsWith('https://')) {
    return raw;
  }
  return 'mailto:alerts@mishkah.app';
}

function generateFreshVapidKeyPair(subject: string): StoredVapidKeyPair {
  const { privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const jwk = privateKey.export({ format: 'jwk' });
  if (!jwk.x || !jwk.y || !jwk.d) {
    throw new Error('Failed to export ECDSA P-256 JWK components');
  }
  const xBuf = padTo32Bytes(Buffer.from(jwk.x, 'base64url'));
  const yBuf = padTo32Bytes(Buffer.from(jwk.y, 'base64url'));
  const uncompressedPub = Buffer.concat([Buffer.from([0x04]), xBuf, yBuf]);
  return {
    publicKey: uncompressedPub.toString('base64url'),
    privateJwk: {
      kty: 'EC',
      crv: 'P-256',
      x: jwk.x,
      y: jwk.y,
      d: jwk.d,
    },
    subject,
  };
}

function importVapidFromEnv(
  publicB64Url: string,
  privateB64Url: string,
  subject: string
): StoredVapidKeyPair | null {
  try {
    const pubRaw = Buffer.from(publicB64Url.trim(), 'base64url');
    const privRaw = Buffer.from(privateB64Url.trim(), 'base64url');
    if (pubRaw.length !== 65 || pubRaw[0] !== 0x04 || privRaw.length !== 32) {
      return null;
    }
    const x = pubRaw.subarray(1, 33).toString('base64url');
    const y = pubRaw.subarray(33, 65).toString('base64url');
    const d = privRaw.toString('base64url');
    return {
      publicKey: pubRaw.toString('base64url'),
      privateJwk: { kty: 'EC', crv: 'P-256', x, y, d },
      subject,
    };
  } catch {
    return null;
  }
}

export function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL === '1' ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY === 'true'
  );
}

/**
 * Loads VAPID keys from environment variables (`NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY`).
 * In production serverless environments, refuses ephemeral key drift if env vars are missing.
 */
export function getOrCreateVapidKeys(): StoredVapidKeyPair {
  if (cachedVapid) return cachedVapid;

  const subject = resolveValidatedVapidSubject();
  const envPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const envPriv = process.env.VAPID_PRIVATE_KEY;

  if (envPub && envPriv) {
    const fromEnv = importVapidFromEnv(envPub, envPriv, subject);
    if (fromEnv) {
      cachedVapid = fromEnv;
      return fromEnv;
    }
  }

  if (process.env.NODE_ENV === 'production' && isServerlessRuntime()) {
    throw new Error('VAPID_ENV_KEYS_REQUIRED_IN_PRODUCTION');
  }

  const localKeyPath = path.join(process.cwd(), '.vapid-keys.json');
  try {
    if (fs.existsSync(localKeyPath)) {
      const parsed = JSON.parse(fs.readFileSync(localKeyPath, 'utf8')) as Partial<StoredVapidKeyPair>;
      if (parsed.publicKey && parsed.privateJwk?.d && parsed.privateJwk?.x && parsed.privateJwk?.y) {
        cachedVapid = {
          publicKey: parsed.publicKey,
          privateJwk: parsed.privateJwk,
          subject: parsed.subject && (parsed.subject.startsWith('mailto:') || parsed.subject.startsWith('https://'))
            ? parsed.subject
            : subject,
        };
        return cachedVapid;
      }
    }
  } catch {
    // Ignore FS read error
  }

  const fresh = generateFreshVapidKeyPair(subject);
  cachedVapid = fresh;
  try {
    fs.writeFileSync(localKeyPath, JSON.stringify(fresh, null, 2), { mode: 0o600 });
  } catch {
    // Keep in memory in local read-only environments
  }
  return fresh;
}

function createVapidJwt(audienceOrigin: string, vapid: StoredVapidKeyPair): string {
  const header = Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600; // 12h (< Apple's 24h max requirement)
  const payload = Buffer.from(
    JSON.stringify({
      aud: audienceOrigin,
      exp,
      sub: vapid.subject,
    })
  ).toString('base64url');

  const signingInput = `${header}.${payload}`;
  const privateKey = crypto.createPrivateKey({
    key: vapid.privateJwk,
    format: 'jwk',
  });
  const sig = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${sig.toString('base64url')}`;
}

export function validatePushSubscriptionKeys(p256dh: string, auth: string): boolean {
  try {
    const uaPublic = Buffer.from(p256dh, 'base64url');
    const authSecret = Buffer.from(auth, 'base64url');
    if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) return false;
    if (authSecret.length < 16) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Encrypts UTF-8 JSON payload per RFC 8291 (`aes128gcm` Web Push Encryption).
 */
export function encryptWebPushPayload(
  plaintextUtf8: string,
  clientP256dhB64Url: string,
  clientAuthB64Url: string
): Buffer {
  const uaPublic = Buffer.from(clientP256dhB64Url, 'base64url');
  const authSecret = Buffer.from(clientAuthB64Url, 'base64url');

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('INVALID_SUBSCRIPTION_KEYS');
  }
  if (authSecret.length < 16) {
    throw new Error('INVALID_SUBSCRIPTION_KEYS');
  }

  const plaintextBuf = Buffer.from(plaintextUtf8, 'utf8');
  if (plaintextBuf.length > MAX_WEB_PUSH_PLAINTEXT_BYTES) {
    throw new Error('PAYLOAD_EXCEEDS_RECORD_SIZE');
  }

  const ecdh = crypto.createECDH('prime256v1');
  const asPublic = ecdh.generateKeys(); // 65-byte uncompressed ephemeral server public key
  let ecdhSecret: Buffer;
  try {
    ecdhSecret = ecdh.computeSecret(uaPublic);
  } catch {
    throw new Error('INVALID_SUBSCRIPTION_KEYS');
  }
  const salt = crypto.randomBytes(16);

  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'ascii'),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));

  const cekInfo = Buffer.from('Content-Encoding: aes128gcm\0', 'ascii');
  const nonceInfo = Buffer.from('Content-Encoding: nonce\0', 'ascii');
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, cekInfo, 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, nonceInfo, 12));

  const paddedPlaintext = Buffer.concat([plaintextBuf, Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([
    cipher.update(paddedPlaintext),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  const header = Buffer.alloc(16 + 4 + 1 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, ciphertext]);
}

export async function sendWebPushNotification(
  subscription: WebPushSubscriptionPayload,
  message: WebPushNotificationMessage
): Promise<{ ok: boolean; status: number; expired?: boolean; error?: string }> {
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    return { ok: false, status: 400, error: 'Unsupported or untrusted push endpoint' };
  }

  let vapid: StoredVapidKeyPair;
  let jwt: string;
  let encryptedBody: Buffer;
  try {
    vapid = getOrCreateVapidKeys();
    const endpointUrl = new URL(subscription.endpoint);
    jwt = createVapidJwt(endpointUrl.origin, vapid);
    encryptedBody = encryptWebPushPayload(
      JSON.stringify(message),
      subscription.keys.p256dh,
      subscription.keys.auth
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : 'CRYPTO_ERROR';
    if (code === 'INVALID_SUBSCRIPTION_KEYS' || code === 'PAYLOAD_EXCEEDS_RECORD_SIZE') {
      return { ok: false, status: 400, error: code };
    }
    return { ok: false, status: 503, error: code };
  }

  try {
    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(PUSH_FETCH_TIMEOUT_MS),
      headers: {
        Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
        'Content-Type': 'application/octet-stream',
        'Content-Encoding': 'aes128gcm',
        'Content-Length': String(encryptedBody.length),
        TTL: '86400',
        Urgency: 'high',
      },
      body: new Uint8Array(encryptedBody),
    });

    if (res.status === 404 || res.status === 410) {
      return { ok: false, status: res.status, expired: true, error: 'Push subscription expired' };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn('[Mishkah WebPush] upstream gateway error:', res.status, text.slice(0, 200));
      return {
        ok: false,
        status: res.status,
        error: `PUSH_GATEWAY_HTTP_${res.status}`,
      };
    }

    return { ok: true, status: res.status };
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout ? 'Push gateway timed out' : 'Push gateway delivery failed',
    };
  }
}
