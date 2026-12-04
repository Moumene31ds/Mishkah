import crypto from 'node:crypto';

const { privateKey } = crypto.generateKeyPairSync('ec', {
  namedCurve: 'prime256v1',
});
const jwk = privateKey.export({ format: 'jwk' });
const pubRaw = Buffer.concat([
  Buffer.from([0x04]),
  Buffer.from(jwk.x, 'base64url'),
  Buffer.from(jwk.y, 'base64url'),
]);

console.log('\n# أضف هذه المتغيرات في إعدادات Vercel -> Environment Variables:\n');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${pubRaw.toString('base64url')}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
console.log('VAPID_SUBJECT=mailto:alerts@mishkah.app\n');
