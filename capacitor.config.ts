import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.mishkah.spiritual',
  appName: 'مِشكاة | Mishkah',
  webDir: 'out',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
    backgroundColor: '#05070e',
    allowsLinkPreview: false,
    scrollEnabled: true,
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#05070e',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_mishkah',
      iconColor: '#E6B980',
    },
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 3500,
      backgroundColor: '#05070e',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
    },
    SystemBars: {
      insetsHandling: 'disable',
      style: 'DARK',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
