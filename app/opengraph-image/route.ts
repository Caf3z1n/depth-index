import { snapshot } from "@/lib/data";
import { card } from "@/lib/social";
export const dynamic = "force-static";
export function GET() {
  return card(snapshot());
}
