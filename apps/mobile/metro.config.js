const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const workspaceRoot = path.resolve(__dirname, "../..");
const config = getDefaultConfig(__dirname);

// Keep Expo's platform-aware package export conditions.
config.resolver.unstable_enablePackageExports = true;

// Workspace packages use NodeNext ".js" extensions in TypeScript sources.
// Fall back to extensionless resolution so Metro finds ".ts"/".tsx" files.
// Also map Gradle's relative "./index.js" entry from monorepo root to apps/mobile/index.js.
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolveRequest ?? context.resolveRequest;
  if (
    moduleName === "./index.js" &&
    path.resolve(path.dirname(context.originModulePath)) === workspaceRoot
  ) {
    return { type: "sourceFile", filePath: path.resolve(__dirname, "index.js") };
  }
  if (moduleName.startsWith(".") && moduleName.endsWith(".js")) {
    try {
      return resolve(context, moduleName, platform);
    } catch {
      return resolve(context, moduleName.slice(0, -3), platform);
    }
  }
  return resolve(context, moduleName, platform);
};

// Resolve NativeWind inputs from this app's directory, not process.cwd().
// This is important in a pnpm monorepo where Expo may be launched at the
// workspace root instead of apps/mobile.
module.exports = withNativeWind(config, {
  input: path.resolve(__dirname, "global.css"),
  configPath: path.resolve(__dirname, "tailwind.config.js"),
});
