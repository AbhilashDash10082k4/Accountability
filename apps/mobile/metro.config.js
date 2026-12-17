const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Keep Expo's platform-aware package export conditions.
config.resolver.unstable_enablePackageExports = true;

// Resolve NativeWind inputs from this app's directory, not process.cwd().
// This is important in a pnpm monorepo where Expo may be launched at the
// workspace root instead of apps/mobile.
module.exports = withNativeWind(config, {
  input: path.resolve(__dirname, "global.css"),
  configPath: path.resolve(__dirname, "tailwind.config.js"),
});
