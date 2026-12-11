"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// A static HTML file can be served from multiple origins. Keep a valid relative
// image before hydration, then resolve it against the reader's actual origin.
export function SocialMeta() {
  const pathname = usePathname();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const token = pathname?.match(/^\/token\/([^/]+)/);
  const image =
    origin + (token ? "/token/" + token[1] : "") + "/opengraph-image";
  return (
    <>
      <meta property="og:image" content={image} />
      <meta name="twitter:image" content={image} />
    </>
  );
}
