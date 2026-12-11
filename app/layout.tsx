import type { Metadata } from "next";
import { SocialMeta } from "@/components/social-meta";
import { siteOrigin } from "@/lib/site";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: siteOrigin ? new URL(siteOrigin) : null,
  openGraph: { images: siteOrigin ? [siteOrigin + "/opengraph-image"] : [] },
  twitter: {
    card: "summary_large_image",
    images: siteOrigin ? [siteOrigin + "/opengraph-image"] : [],
  },
  title: {
    default: "Depth Index — The Solana liquidity review",
    template: "%s | Depth Index",
  },
  description:
    "An independent examination of how much of a token’s market cap its Solana pools can absorb.",
};
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {!siteOrigin && <SocialMeta />}
        {children}
      </body>
    </html>
  );
}
