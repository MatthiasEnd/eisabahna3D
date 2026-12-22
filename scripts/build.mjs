// Bündelt src/ zu einem klassischen Skript, damit index.html auch per Doppelklick (file://) läuft.
import * as esbuild from "esbuild";

const options = {
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020", "safari15"],
  outfile: "dist/game.js",
  // Bilder fürs Teilen-Bild werden eingebettet: über file:// geladene Bilder würden das Canvas sperren.
  loader: { ".webp": "dataurl" },
  legalComments: "eof",
  banner: { js: "/*! Code: MIT, Bilder: CC BY-NC 4.0. Siehe LICENSE, assets/LICENSE.md und THIRD-PARTY-LICENSES.md */" },
  logLevel: "info"
};

if (process.argv.includes("--serve")) {
  const ctx = await esbuild.context({ ...options, minify: false, sourcemap: "inline" });
  await ctx.serve({ servedir: ".", port: 8000 });
} else {
  await esbuild.build(options);
}
