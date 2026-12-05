import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_NO_STORE_HEADERS, verifyAdminRequest } from '@/lib/adminServerAuth';
import { APP_VERSION, APP_VERSION_CODE } from '@/lib/appVersion';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json(
      {
        authorized: false,
        code: auth.code,
        message: auth.message,
      },
      { status: auth.status, headers: ADMIN_NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      authorized: true,
      admin: auth.admin,
      serverTime: Date.now(),
      appVersion: APP_VERSION,
      appVersionCode: APP_VERSION_CODE,
      verificationMethod: 'RS256_GOOGLE_X509_JWKS',
    },
    { status: 200, headers: ADMIN_NO_STORE_HEADERS }
  );
}
