import { pct, usd } from "@/lib/format";
import type { Token } from "@/lib/schema";
import { Credit, SourceNote } from "./commons";
export function Backing({ t }: { t: Token }) {
  const share = t.share;
  return (
    <figure className="backing">
      <figcaption>
        <b>Sellable share of market cap</b>
        <span>{pct(share)}</span>
      </figcaption>
      {share === null ? (
        <p>
          Unavailable · {t.reasons.pools ?? "Missing reserves or market cap."}
        </p>
      ) : (
        <>
          <svg
            viewBox="0 0 1000 20"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              pct(share) + " of global cap sellable at 10% modeled impact"
            }
          >
            <defs>
              <pattern
                id="paper-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="#f2e8d5" />
                <path
                  d="M-2 2l4-4M0 8l8-8M6 10l4-4"
                  stroke="#d8c4a1"
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>
            <rect width="1000" height="20" fill="url(#paper-hatch)" />
            <rect
              width={Math.min(1, share) * 1000}
              height="20"
              fill="#146651"
            />
          </svg>
          <div className="backing-key">
            <span>
              <i /> {usd(t.sell10)} modeled sale
            </span>
            <span>{usd(t.cap)} global cap</span>
          </div>
        </>
      )}
      <Credit />
      <SourceNote sources={[t.sources.market, t.sources.pools]} />
    </figure>
  );
}
