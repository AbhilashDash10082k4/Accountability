module.exports = function (api) {
  api.cache(true);
  const presetExpo = require.resolve("babel-preset-expo", { paths: [__dirname] });
  const resolveFromApp = (name) =>
    require.resolve(name, { paths: [__dirname, presetExpo] });
  // Resolve string plugins in nativewind/babel up front so files outside apps/mobile
  // (e.g. .pnpm/expo-router/entry.js) do not fail Babel's relative plugin lookup.
  const nativewindBabel = () => {
    const cfg = require(resolveFromApp("nativewind/babel"))();
    return {
      ...cfg,
      plugins: (cfg.plugins || []).map((plugin) => {
        if (typeof plugin === "string") return resolveFromApp(plugin);
        if (Array.isArray(plugin) && typeof plugin[0] === "string") {
          return [resolveFromApp(plugin[0]), ...plugin.slice(1)];
        }
        return plugin;
      }),
    };
  };
  return {
    presets: [[presetExpo, { jsxImportSource: "nativewind" }], nativewindBabel],
  };
};
