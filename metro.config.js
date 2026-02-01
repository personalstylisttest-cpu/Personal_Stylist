const { getDefaultConfig } = require('expo/metro-config');

// Force disable CI mode globally
process.env.CI = '0';
process.env.WATCHMAN = '1';

const config = getDefaultConfig(__dirname);

// Add web-specific resolver
config.resolver.platforms = ['ios', 'android', 'native', 'web'];

// Add alias for BackHandler polyfill
config.resolver.alias = {
  ...config.resolver.alias,
  'react-native-web/dist/exports/BackHandler': './src/polyfills/BackHandler.web.js',
};

module.exports = config;
