"use client";
import { useEffect, useState } from "react";
import { siteOrigin } from "@/lib/site";
export function EmbedCode({ mint }: { mint: string }) {
  const [origin, setOrigin] = useState(siteOrigin ?? "");
  useEffect(() => setOrigin(siteOrigin ?? window.location.origin), []);
  return (
    <label className="embed-code">
      Embed this chart
      <textarea
        aria-label="Embeddable iframe HTML"
        readOnly
        rows={3}
        value={
          origin
            ? '<iframe src="' +
              origin +
              "/embed/" +
              mint +
              '" title="Depth Index liquidity curve" width="100%" height="380" loading="lazy"></iframe>'
            : ""
        }
        onFocus={(e) => e.currentTarget.select()}
      />
    </label>
  );
}
