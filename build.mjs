// Bundles the app with esbuild (Vite is not installable in the authoring sandbox).
// With network access you may swap this for Vite; keep `dist/` as the output so Cloudflare Pages is unaffected.
import { build } from "esbuild";
import { mkdirSync, copyFileSync } from "node:fs";

export async function buildApp(outdir = "dist") {
  mkdirSync(outdir, { recursive: true });
  await build({
    entryPoints: ["src/main.tsx"],
    bundle: true,
    outfile: `${outdir}/app.js`,
    jsx: "automatic",
    loader: { ".css": "css" },
    minify: false,
    sourcemap: false,
    logLevel: "warning",
  });
  copyFileSync("index.html", `${outdir}/index.html`);
}

if (import.meta.url === `file://${process.argv[1]}`) await buildApp();
