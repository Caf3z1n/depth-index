import type { Validation } from "@/lib/schema";
import { validationSummary } from "@/lib/validation";
export function ValidationText({ v }: { v: Validation }) {
  return <p>{validationSummary(v)}</p>;
}
