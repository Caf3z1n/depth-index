import { buildSync } from "esbuild";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
mkdirSync(".cache", { recursive: true });
buildSync({
  entryPoints: ["scripts/refresh.ts"],
  outfile: ".cache/refresh.cjs",
  bundle: true,
  platform: "node",
  target: "node22",
  logLevel: "silent",
});
createRequire(import.meta.url)("../.cache/refresh.cjs");
