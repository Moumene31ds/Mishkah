import crypto from 'node:crypto';

const { privateKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});
const jwk = privateKey.export({ format: 'jwk' });
function padCoord32(base64urlStr) {
  const buf = Buffer.from(base64urlStr, 'base64url');
  if (buf.length === 32) return buf;
  if (buf.length > 32) return buf.subarray(buf.length - 32);
  return Buffer.concat([Buffer.alloc(32 - buf.length), buf]);
}

const pubRaw = Buffer.concat([
  Buffer.from([0x04]),
  padCoord32(jwk.x),
  padCoord32(jwk.y),
]);

console.log('\n# أضف هذه المتغيرات في إعدادات Vercel -> Environment Variables:\n');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${pubRaw.toString('base64url')}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
console.log('VAPID_SUBJECT=mailto:alerts@mishkah.app\n');
