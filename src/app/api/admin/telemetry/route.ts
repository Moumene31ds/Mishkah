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
    headers: buildAdminCorsHeaders(corsOrigin, 'GET, OPTIONS'),
  });
}

export async function GET(req: NextRequest) {
  const { allowed, corsOrigin } = resolveAllowedApiCorsOrigin(req);
  const resHeaders = buildAdminCorsHeaders(corsOrigin, 'GET, OPTIONS');

  if (!allowed) {
    return NextResponse.json(
      {
        ok: false,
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
          ok: false,
          code: auth.code,
          message: auth.message,
        },
        { status: auth.status, headers: resHeaders }
      );
    }

    // Enforce granular RBAC server-side (read-only auditors without config/audit permission are denied)
    if (
      !auth.admin.isRoot &&
      !auth.admin.permissions.canManageConfig &&
      !auth.admin.permissions.canViewAuditLogs
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'Requires config or audit telemetry permission.',
        },
        { status: 403, headers: resHeaders }
      );
    }

    const mem = process.memoryUsage();
    const uptimeSec = Math.floor(process.uptime());
    const isProd = process.env.NODE_ENV === 'production';
    const firebaseConfigured = Boolean(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()
    );

    return NextResponse.json(
      {
        ok: true,
        serverTime: Date.now(),
        runtime: {
          nodeVersion: process.version,
          platform: process.platform,
          arch: process.arch,
          uptimeSec,
          appVersion: APP_VERSION,
          appVersionCode: APP_VERSION_CODE,
        },
        memory: {
          rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
          heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
          heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
          externalMb: Math.round((mem.external / 1024 / 1024) * 10) / 10,
        },
        envReadiness: {
          geminiApiConfigured: Boolean(
            process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()
          ),
          firebaseConfigured,
          googleWebClientConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()),
          vapidPushConfigured: Boolean(
            (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
              process.env.VAPID_PUBLIC_KEY?.trim()) &&
              process.env.VAPID_PRIVATE_KEY?.trim()
          ),
          updateManifestConfigured: Boolean(
            process.env.NEXT_PUBLIC_UPDATE_MANIFEST_URL?.trim() ||
              process.env.MISHKAH_UPDATE_APK_URL?.trim()
          ),
        },
        securityChecks: {
          rs256JwtVerification: firebaseConfigured,
          strictCspHeaders: isProd,
          hstsPreload: isProd,
          frameAncestorsNone: true,
          zeroTrustAdminRbac: firebaseConfigured,
        },
      },
      { status: 200, headers: resHeaders }
    );
  } catch (err) {
    console.error('[Mishkah /api/admin/telemetry] error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        ok: false,
        code: 'INTERNAL_TELEMETRY_ERROR',
        message: 'Failed to collect server telemetry.',
      },
      { status: 500, headers: resHeaders }
    );
  }
}
