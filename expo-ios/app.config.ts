import type { ExpoConfig, ConfigContext } from 'expo/config';

const APP_VERSION = '7.13.0';
const IOS_BUILD_NUMBER = '7130';
const BUNDLE_ID = 'app.mishkah.spiritual';
const APP_GROUP_ID = 'group.app.mishkah.spiritual';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'مِشكاة | Mishkah',
  slug: 'mishkah-ios',
  version: APP_VERSION,
  scheme: 'mishkah',
  orientation: 'default',
  userInterfaceStyle: 'dark',
  icon: './assets/icon.png',
  backgroundColor: '#05070e',
  newArchEnabled: true,
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#05070e',
  },
  ios: {
    bundleIdentifier: BUNDLE_ID,
    buildNumber: IOS_BUILD_NUMBER,
    supportsTablet: true,
    requireFullScreen: false,
    usesAppleSignIn: true,
    icon: {
      light: './assets/icon.png',
      dark: './assets/icon-dark.png',
      tinted: './assets/icon-tinted.png',
    },
    entitlements: {
      'com.apple.security.application-groups': [APP_GROUP_ID],
      'com.apple.developer.applesignin': ['Default'],
      'com.apple.developer.usernotifications.time-sensitive': true,
    },
    infoPlist: {
      CFBundleDisplayName: 'مِشكاة',
      CFBundleLocalizations: ['ar', 'en', 'fr', 'tr', 'id', 'ur'],
      ITSAppUsesNonExemptEncryption: false,
      CADisableMinimumFrameDurationOnPhone: true,
      NSSupportsLiveActivities: true,
      NSSupportsLiveActivitiesFrequentUpdates: true,
      UIBackgroundModes: ['audio', 'remote-notification'],
      NSFaceIDUsageDescription:
        'يستخدم مِشكاة Face ID لفتح درع الخصوصية وحماية سجلات العبادة والزكاة.',
      NSLocationWhenInUseUsageDescription:
        'لحساب مواقيت الصلاة الفلكية واتجاه القبلة بدقة عالية لموقعك.',
      NSMotionUsageDescription:
        'لتحسين دقة بوصلة القبلة والمستشعر المغناطيسي في اتجاه الكعبة المشرفة.',
      NSCalendarsWriteOnlyAccessUsageDescription:
        'لإضافة مواقيت الصلاة وأذكار الصباح والمساء إلى تقويم آبل.',
      NSCalendarsFullAccessUsageDescription:
        'لمزامنة مواقيت الصلاة والجمعة وصيام السنة مع تقويم آبل دون تكرار.',
      NSCameraUsageDescription:
        'لعرض عدسة القبلة بالواقع المعزز (AR Qibla Lens).',
      NSMicrophoneUsageDescription:
        'لتشغيل معلم التجويد الذكي بالذكاء الاصطناعي.',
      NSPhotoLibraryAddUsageDescription:
        'لحفظ بطاقات الآيات والأدعية المصممة في ألبوم الصور.',
    },
    config: {
      usesNonExemptEncryption: false,
    },
  },
  plugins: [
    'expo-router',
    'expo-apple-authentication',
    'expo-audio',
    'expo-font',
    'expo-secure-store',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'لحساب مواقيت الصلاة الفلكية واتجاه القبلة بدقة عالية لموقعك.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/splash-icon.png',
        color: '#E6B980',
        enableBackgroundRemoteNotifications: true,
      },
    ],
    [
      'expo-local-authentication',
      {
        faceIDPermission:
          'يستخدم مِشكاة Face ID لفتح درع الخصوصية وحماية سجلات العبادة والزكاة.',
      },
    ],
    [
      'expo-calendar',
      {
        calendarPermission:
          'لمزامنة مواقيت الصلاة والجمعة وصيام السنة مع تقويم آبل.',
      },
    ],
    [
      './plugins/withMishkahIOS.js',
      {
        appGroupId: APP_GROUP_ID,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    appGroupId: APP_GROUP_ID,
    eas: {
      // Replace with your real EAS projectId after running `eas init`
      projectId: 'mishkah-ios-project-id',
    },
  },
});
