import * as esbuild from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const watch = process.argv.includes("--watch");
mkdirSync("dist", { recursive: true });
cpSync("public", "dist", { recursive: true });

// Harper's WASM binary (slim build) is shipped as a file next to background.js.
const harperDist = dirname(fileURLToPath(import.meta.resolve("harper.js")));
cpSync(join(harperDist, "harper_wasm_slim_bg.wasm"), "dist/harper_wasm_slim_bg.wasm");

const common = {
  outdir: "dist",
  bundle: true,
  target: "chrome120",
  sourcemap: true,
  logLevel: "info",
  // harper.js only imports "fs" when running under Node; never in the browser.
  external: ["fs"],
};

// The background worker is an ES module; content scripts must be classic scripts.
const contexts = await Promise.all([
  esbuild.context({ ...common, entryPoints: { background: "src/background.ts" }, format: "esm" }),
  esbuild.context({ ...common, entryPoints: { content: "src/content.ts" }, format: "iife" }),
]);

if (watch) await Promise.all(contexts.map((c) => c.watch()));
else for (const c of contexts) { await c.rebuild(); await c.dispose(); }
