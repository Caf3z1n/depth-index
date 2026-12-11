import { mints } from "@/lib/data";
export const generateStaticParams = mints;
export const dynamicParams = false;
export default function TokenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
