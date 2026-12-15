import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_NO_STORE_HEADERS,
  buildAdminCorsHeaders,
  resolveAllowedApiCorsOrigin,
  verifyAdminRequest,
} from '@/lib/adminServerAuth';
import { APP_VERSION, APP_VERSION_CODE } from '@/lib/appVersion';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function OPTIONS(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  if (!allowed) {
    return new NextResponse(null, { status: 403, headers: ADMIN_NO_STORE_HEADERS });
  }
  return new NextResponse(null, {
    status: 204,
    headers: buildAdminCorsHeaders(corsOrigin, 'POST, OPTIONS'),
  });
}

export async function POST(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  const resHeaders = buildAdminCorsHeaders(corsOrigin, 'POST, OPTIONS');

  if (!allowed) {
    return NextResponse.json(
      {
        authorized: false,
        code: 'FORBIDDEN_ORIGIN',
        message: 'Origin not allowed.',
      },
      { status: 403, headers: resHeaders }
    );
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json(
        {
          authorized: false,
          code: auth.code,
          message: auth.message,
        },
        { status: auth.status, headers: resHeaders }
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
      { status: 200, headers: resHeaders }
    );
  } catch (err) {
    console.error('[Mishkah /api/admin/verify] error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        authorized: false,
        code: 'INTERNAL_AUTH_ERROR',
        message: 'Admin verification failed unexpectedly.',
      },
      { status: 500, headers: resHeaders }
    );
  }
}
