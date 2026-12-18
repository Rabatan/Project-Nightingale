import * as esbuild from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

mkdirSync("dist", { recursive: true });
cpSync("public", "dist", { recursive: true });
const harperDist = dirname(fileURLToPath(import.meta.resolve("harper.js")));
cpSync(join(harperDist, "harper_wasm_slim_bg.wasm"), "dist/harper_wasm_slim_bg.wasm");

await esbuild.build({
  entryPoints: { app: "src/app.ts" },
  outdir: "dist",
  bundle: true,
  format: "esm",
  target: "es2022",
  external: ["fs"],
  logLevel: "info",
});
