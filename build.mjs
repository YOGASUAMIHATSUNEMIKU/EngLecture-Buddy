// Bundles the app with esbuild (Vite is not installable in the authoring sandbox).
// With network access you may swap this for Vite; keep `dist/` as the output so Cloudflare Pages is unaffected.
import { build } from "esbuild";
import { mkdirSync, copyFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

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
    // Shown in "Salin info masalah" so the owner can tell which deploy a student is on.
    define: { __BUILD_DATE__: JSON.stringify(`${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`) },
  });
  copyFileSync("index.html", `${outdir}/index.html`);
}

// Run when executed directly (`node build.mjs`), not when imported by tests.
// Compare real file paths: on Windows `file://${argv[1]}` never matches `import.meta.url`.
const real = (p) => { try { return realpathSync(p).toLowerCase(); } catch { return ""; } };
if (process.argv[1] && real(fileURLToPath(import.meta.url)) === real(process.argv[1])) await buildApp();
