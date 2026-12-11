import { notFound } from "next/navigation";
import { byMint, snapshot, mints } from "@/lib/data";
import { card } from "@/lib/social";
export const generateStaticParams = mints;
export const dynamic = "force-static";
export const dynamicParams = false;
export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ mint: string }>;
  },
) {
  const t = byMint((await params).mint);
  if (!t) notFound();
  return card(snapshot(), t);
}
