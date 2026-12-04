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
  privateJwk: crypto.JsonWebKey;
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

let cachedVapid: StoredVapidKeyPair | null = null;

export function isAllowedPushEndpoint(endpointRaw: string): boolean {
  try {
    const parsed = new URL(endpointRaw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) =>
        host === suffix.replace(/^\./, '') || (suffix.startsWith('.') && host.endsWith(suffix))
    );
  } catch {
    return false;
  }
}

function generateFreshVapidKeyPair(subject: string): StoredVapidKeyPair {
  const { privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const jwk = privateKey.export({ format: 'jwk' });
  if (!jwk.x || !jwk.y || !jwk.d) {
    throw new Error('Failed to export ECDSA P-256 JWK components');
  }
  const xBuf = Buffer.from(jwk.x, 'base64url');
  const yBuf = Buffer.from(jwk.y, 'base64url');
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

/**
 * Loads VAPID keys from environment variables (`NEXT_PUBLIC_VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY`),
 * falling back to a persistent local `.vapid-keys.json` file (or in-memory keypair on read-only serverless FS).
 */
export function getOrCreateVapidKeys(): StoredVapidKeyPair {
  if (cachedVapid) return cachedVapid;

  const subject = (process.env.VAPID_SUBJECT || 'mailto:alerts@mishkah.app').trim();
  const envPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const envPriv = process.env.VAPID_PRIVATE_KEY;

  if (envPub && envPriv) {
    const fromEnv = importVapidFromEnv(envPub, envPriv, subject);
    if (fromEnv) {
      cachedVapid = fromEnv;
      return fromEnv;
    }
  }

  const localKeyPath = path.join(process.cwd(), '.vapid-keys.json');
  try {
    if (fs.existsSync(localKeyPath)) {
      const parsed = JSON.parse(fs.readFileSync(localKeyPath, 'utf8')) as Partial<StoredVapidKeyPair>;
      if (parsed.publicKey && parsed.privateJwk?.d && parsed.privateJwk?.x && parsed.privateJwk?.y) {
        cachedVapid = {
          publicKey: parsed.publicKey,
          privateJwk: parsed.privateJwk,
          subject: parsed.subject || subject,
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
    // Read-only filesystem in serverless — keep cached in memory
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

/**
 * Encrypts UTF-8 JSON payload per RFC 8291 (`aes128gcm` Web Push Encryption).
 * Verified compatible with Apple Push Notification Service (`web.push.apple.com` on iOS 16.4–26) & FCM.
 */
export function encryptWebPushPayload(
  plaintextUtf8: string,
  clientP256dhB64Url: string,
  clientAuthB64Url: string
): Buffer {
  const uaPublic = Buffer.from(clientP256dhB64Url, 'base64url');
  const authSecret = Buffer.from(clientAuthB64Url, 'base64url');

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid subscription p256dh public key');
  }
  if (authSecret.length < 16) {
    throw new Error('Invalid subscription auth secret');
  }

  const ecdh = crypto.createECDH('prime256v1');
  const asPublic = ecdh.generateKeys(); // 65-byte uncompressed ephemeral server public key
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);

  // RFC 8291 Section 3.3: IKM = HKDF-SHA256(salt=auth_secret, ikm=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, L=32)
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'ascii'),
    uaPublic,
    asPublic,
  ]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));

  // RFC 8291 Section 3.4 / RFC 8188: CEK (16B) & Nonce (12B)
  const cekInfo = Buffer.from('Content-Encoding: aes128gcm\0', 'ascii');
  const nonceInfo = Buffer.from('Content-Encoding: nonce\0', 'ascii');
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, cekInfo, 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, nonceInfo, 12));

  // Final record delimiter 0x02 + AES-128-GCM
  const paddedPlaintext = Buffer.concat([
    Buffer.from(plaintextUtf8, 'utf8'),
    Buffer.from([0x02]),
  ]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([
    cipher.update(paddedPlaintext),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  // RFC 8188 binary header: salt (16B) || rs (uint32BE = 4096) || idlen (uint8 = 65) || keyid (asPublic, 65B)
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

  const vapid = getOrCreateVapidKeys();
  const endpointUrl = new URL(subscription.endpoint);
  const jwt = createVapidJwt(endpointUrl.origin, vapid);
  const encryptedBody = encryptWebPushPayload(
    JSON.stringify(message),
    subscription.keys.p256dh,
    subscription.keys.auth
  );

  const res = await fetch(subscription.endpoint, {
    method: 'POST',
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
    return {
      ok: false,
      status: res.status,
      error: text.slice(0, 200) || `Push gateway returned HTTP ${res.status}`,
    };
  }

  return { ok: true, status: res.status };
}
