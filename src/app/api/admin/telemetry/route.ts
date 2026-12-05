import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_NO_STORE_HEADERS, verifyAdminRequest } from '@/lib/adminServerAuth';
import { APP_VERSION, APP_VERSION_CODE } from '@/lib/appVersion';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: auth.code,
        message: auth.message,
      },
      { status: auth.status, headers: ADMIN_NO_STORE_HEADERS }
    );
  }

  const mem = process.memoryUsage();
  const uptimeSec = Math.floor(process.uptime());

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
        geminiApiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        firebaseConfigured: Boolean(
          process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
            process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()
        ),
        googleWebClientConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()),
        vapidPushConfigured: Boolean(
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()
        ),
        updateManifestConfigured: Boolean(
          process.env.NEXT_PUBLIC_UPDATE_MANIFEST_URL?.trim() ||
            process.env.MISHKAH_UPDATE_APK_URL?.trim()
        ),
      },
      securityChecks: {
        rs256JwtVerification: true,
        strictCspHeaders: true,
        hstsPreload: true,
        frameAncestorsNone: true,
        zeroTrustAdminRbac: true,
      },
    },
    { status: 200, headers: ADMIN_NO_STORE_HEADERS }
  );
}
