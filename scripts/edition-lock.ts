import { mkdir, open, readFile, unlink } from "node:fs/promises";

export async function withEditionLock(work: () => Promise<void>) {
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
    await work();
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}
