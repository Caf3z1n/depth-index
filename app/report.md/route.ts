import { previous, snapshot } from "@/lib/data";
import { reportMarkdown } from "@/lib/report";
export const dynamic = "force-static";
export function GET() {
  return new Response(reportMarkdown(snapshot(), previous()), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="depth-index-report.md"',
    },
  });
}
