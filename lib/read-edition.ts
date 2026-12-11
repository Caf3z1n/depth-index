import type { Snapshot } from "./schema";

export function parseEdition(json: string): Snapshot {
  const edition = JSON.parse(json);
  for (const token of edition.tokens) {
    if (token.grade === "Paper") token.grade = "Minimal";
  }
  return edition;
}
