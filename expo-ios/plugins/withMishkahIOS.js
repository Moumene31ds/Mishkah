const fs = require('fs');
const path = require('path');
const { withInfoPlist, withEntitlementsPlist, withDangerousMod } = require('@expo/config-plugins');

/**
 * Custom Expo Config Plugin for Mishkah iOS:
 * - Configures App Groups, Time-Sensitive Notifications & Sign in with Apple entitlements
 * - Injects Home Screen Quick Actions (UIApplicationShortcutItems)
 * - Unlocks 120Hz ProMotion (CADisableMinimumFrameDurationOnPhone) & Live Activities
 * - Copies any prepared `.caf` Adhan tones into ios/<App>/sounds/
 * - Stages the fixed Swift 6 extensions (Dynamic Island Live Activity, Control Center, App Intents, Watch)
 *   into ios/MishkahExtensionsStaging/ so Xcode/EAS targets can include them directly.
 */
function withMishkahIOS(config, options = {}) {
  const appGroupId = options.appGroupId || 'group.app.mishkah.spiritual';

  // 1. Info.plist additions (Quick Actions, 120Hz ProMotion, Live Activities, Languages)
  config = withInfoPlist(config, (mod) => {
    const plist = mod.modResults;
    plist.CADisableMinimumFrameDurationOnPhone = true;
    plist.NSSupportsLiveActivities = true;
    plist.NSSupportsLiveActivitiesFrequentUpdates = true;
    plist.ITSAppUsesNonExemptEncryption = false;
    plist.CFBundleLocalizations = ['ar', 'en', 'fr', 'tr', 'id', 'ur'];

    const bgModes = Array.isArray(plist.UIBackgroundModes) ? plist.UIBackgroundModes : [];
    for (const mode of ['audio', 'remote-notification']) {
      if (!bgModes.includes(mode)) bgModes.push(mode);
    }
    plist.UIBackgroundModes = bgModes;

    plist.UIApplicationShortcutItems = [
      {
        UIApplicationShortcutItemType: 'quran',
        UIApplicationShortcutItemTitle: 'المصحف والتدبر',
        UIApplicationShortcutItemIconSymbolName: 'book.closed.fill',
      },
      {
        UIApplicationShortcutItemType: 'qibla',
        UIApplicationShortcutItemTitle: 'بوصلة القبلة',
        UIApplicationShortcutItemIconSymbolName: 'safari.fill',
      },
      {
        UIApplicationShortcutItemType: 'athkar',
        UIApplicationShortcutItemTitle: 'الأذكار والمسبحة',
        UIApplicationShortcutItemIconSymbolName: 'sparkles',
      },
      {
        UIApplicationShortcutItemType: 'standby',
        UIApplicationShortcutItemTitle: 'الاستعداد الليلي StandBy',
        UIApplicationShortcutItemIconSymbolName: 'bed.double.fill',
      },
    ];

    return mod;
  });

  // 2. Entitlements (App Group + Time-Sensitive Notifications + Sign in with Apple)
  config = withEntitlementsPlist(config, (mod) => {
    const ent = mod.modResults;
    const existingGroups = Array.isArray(ent['com.apple.security.application-groups'])
      ? ent['com.apple.security.application-groups']
      : [];
    if (!existingGroups.includes(appGroupId)) {
      existingGroups.push(appGroupId);
    }
    ent['com.apple.security.application-groups'] = existingGroups;
    ent['com.apple.developer.usernotifications.time-sensitive'] = true;
    ent['com.apple.developer.applesignin'] = ['Default'];
    return mod;
  });

  // 3. Copy Swift extension sources & .caf sounds during `expo prebuild --platform ios`
  config = withDangerousMod(config, [
    'ios',
    (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const iosRoot = mod.modRequest.platformProjectRoot;

      const stagingDir = path.join(iosRoot, 'MishkahExtensionsStaging');
      const swiftSrc = path.join(projectRoot, 'plugins', 'ios-swift');
      if (fs.existsSync(swiftSrc)) {
        fs.mkdirSync(stagingDir, { recursive: true });
        for (const f of fs.readdirSync(swiftSrc)) {
          if (f.endsWith('.swift')) {
            fs.copyFileSync(path.join(swiftSrc, f), path.join(stagingDir, f));
          }
        }
      }

      const soundSrc = path.join(projectRoot, 'assets', 'sounds');
      const appName = mod.modRequest.projectName || 'Mishkah';
      const soundDst = path.join(iosRoot, appName, 'sounds');
      if (fs.existsSync(soundSrc)) {
        const cafs = fs.readdirSync(soundSrc).filter((f) => f.endsWith('.caf'));
        if (cafs.length > 0) {
          fs.mkdirSync(soundDst, { recursive: true });
          for (const f of cafs) {
            fs.copyFileSync(path.join(soundSrc, f), path.join(soundDst, f));
          }
        }
      }

      return mod;
    },
  ]);

  return config;
}

module.exports = withMishkahIOS;
