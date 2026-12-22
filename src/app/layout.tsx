import type { Metadata, Viewport } from 'next';
import './fonts.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'مِشكاة | الرفيق الروحي بتقنية الزجاج السائل',
  description:
    'تطبيق مِشكاة للعبادة والقرآن والمواقيت الفلكية بتقنية الزجاج السائل البصري، التجويد الذكي، ومجالس الختمة الحية.',
  manifest: '/manifest.webmanifest',
  applicationName: 'مِشكاة',
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  icons: {
    icon: [
      { url: '/icons/mishkah-icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/mishkah-icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icons/mishkah-icon.svg', type: 'image/svg+xml' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'مشكاة',
    startupImage: [
      {
        url: '/icons/splash/apple-splash-1320-2868.png',
        media:
          '(device-width: 440px) and (device-height: 956px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1290-2796.png',
        media:
          '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1206-2622.png',
        media:
          '(device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1179-2556.png',
        media:
          '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1170-2532.png',
        media:
          '(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1125-2436.png',
        media:
          '(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-828-1792.png',
        media:
          '(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-750-1334.png',
        media:
          '(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-2048-2732.png',
        media:
          '(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)',
      },
      {
        url: '/icons/splash/apple-splash-1668-2388.png',
        media:
          '(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)',
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#05070e' },
    { media: '(prefers-color-scheme: light)', color: '#f1f5f9' },
  ],
  colorScheme: 'dark light',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var l=localStorage.getItem('mishkah_app_locale');if(l==='fr'||l==='en'||l==='tr'||l==='id'){document.documentElement.lang=l;document.documentElement.dir='ltr';}else if(l==='ur'||l==='ar'){document.documentElement.lang=l;document.documentElement.dir='rtl';}var th=localStorage.getItem('mishkah_theme_mode');if(th==='light'||th==='dark'){var isL=th==='light';document.documentElement.setAttribute('data-theme',th);document.documentElement.classList.toggle('mishkah-light',isL);document.documentElement.style.colorScheme=th;var mts=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<mts.length;i++){mts[i].setAttribute('content',isL?'#eef2f7':'#05070e');if(i===0)mts[i].removeAttribute('media');}}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-[100dvh] antialiased selection:bg-amber-300/30 selection:text-amber-50">
        {children}
      </body>
    </html>
  );
}
