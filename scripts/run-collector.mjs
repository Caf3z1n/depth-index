import { buildSync } from "esbuild";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
export function runCollector(name) {
  mkdirSync(".cache", { recursive: true });
  const outfile = ".cache/" + name + ".cjs";
  buildSync({
    entryPoints: ["scripts/" + name + ".ts"],
    outfile,
    bundle: true,
    platform: "node",
    target: "node22",
    logLevel: "silent",
  });
  createRequire(import.meta.url)("../" + outfile);
}
