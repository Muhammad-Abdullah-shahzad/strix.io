// Remotion CLI / Studio config (the engine passes its own options to @remotion/renderer).
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);

// 3D looks (three/): headless Chrome's default GL falls back to software and renders a 9:16 3D scene at
// <1 fps; ANGLE uses the GPU (~7–10× faster). Harmless for the 2D styles.
Config.setChromiumOpenGlRenderer("angle");

// Emit fonts and other assets under plain names. By default they keep their source path, which with pnpm
// runs through node_modules/.pnpm/…; Studio's dev server won't serve a dot-folder path and answers with its
// HTML page instead, so the fonts fail to load ("Invalid font data").
Config.overrideWebpackConfig((config) => ({
  ...config,
  output: { ...config.output, assetModuleFilename: "static/[name]-[contenthash:8][ext]" },
}));
