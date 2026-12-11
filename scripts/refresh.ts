import { mkdir, open, readFile, rm, unlink } from "node:fs/promises";
import { collect, session } from "./collect";
import { atomic } from "./source";
import { UniverseUnavailable } from "./universe";
import { compute } from "../lib/metrics";
import { validate } from "./validate";
import { validationStats } from "../lib/validation";
import type { Snapshot } from "../lib/schema";

async function refresh() {
  await mkdir(".cache", { recursive: true });
  const lockPath = ".cache/refresh.lock";
  try {
    const old = JSON.parse(await readFile(lockPath, "utf8"));
    let live = true;
    try {
      process.kill(old.pid, 0);
    } catch (err) {
      live = (err as NodeJS.ErrnoException).code !== "ESRCH";
    }
    if (!live) await unlink(lockPath);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const lock = await open(lockPath, "wx").catch(() => {
    throw Error("Another refresh owns .cache/refresh.lock");
  });
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid }));
    await lock.close();
    const s = await session();
    const { inputs, excluded, sources } = await collect(s);
    const tokens = inputs.map(compute);
    console.log("Validating stratified Jupiter sample…");
    await validate(s.c, tokens, s.validation);
    const at = new Date().toISOString();
    const edition: Snapshot = {
      version: 2,
      started: s.started,
      at,
      config: { size: s.size, extra: s.extra, validation: s.validation },
      calls: s.c.calls,
      sources,
      excluded,
      tokens,
      validation: validationStats(tokens),
    };
    await mkdir("data/history", { recursive: true });
    await atomic(
      "data/history/" + s.started.replace(/:/g, "-") + ".json",
      edition,
    );
    await atomic("data/snapshot.json", edition);
    await rm("data/refresh-failure.json", { force: true });
    await unlink(".cache/pending.json");
    console.log(
      JSON.stringify({
        at,
        tokens: tokens.length,
        calls: edition.calls,
        validation: edition.validation,
      }),
    );
  } catch (error) {
    if (error instanceof UniverseUnavailable) {
      await mkdir("data", { recursive: true });
      await atomic("data/refresh-failure.json", {
        at: new Date().toISOString(),
        reason: error.message,
        sources: error.sources,
      });
    }
    throw error;
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}
refresh().catch((e) => {
  console.error(e instanceof Error ? e.message : "Refresh failed");
  process.exitCode = 1;
});
