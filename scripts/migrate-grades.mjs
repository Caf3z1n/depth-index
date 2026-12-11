import { readFile, readdir, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const files = [
  "data/snapshot.json",
  ...(await readdir("data/history"))
    .sort()
    .filter((name) => name.endsWith(".json"))
    .map((name) => "data/history/" + name),
];
for (const file of files) {
  const before = await readFile(file, "utf8");
  JSON.parse(before);
  const after = before.replace(/("grade"\s*:\s*)"Paper"/g, '$1"Minimal"');
  if (after !== before) {
    const temp = file + "." + randomUUID() + ".tmp";
    await writeFile(temp, after);
    await rename(temp, file);
  }
}
