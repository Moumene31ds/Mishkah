const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// Allow bundling local JSON Quran/Tafsir assets cleanly
config.resolver.assetExts = [...(config.resolver.assetExts || []), 'caf', 'mp3', 'wav'];
config.watchFolders = [path.resolve(projectRoot, 'data')];

module.exports = config;
