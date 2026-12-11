import { venueContext } from "@/lib/depth-context";
import { useId } from "react";
import Link from "next/link";
import type { Grade, Source } from "@/lib/schema";
import { cgURL, cgText, gtURL, gtText } from "@/lib/format";

export function Mark() {
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="mark">
      <rect width="36" height="36" rx="8" fill="#135f52" />
      <path
        d="M7 12h22M7 18h16l6-5M7 24h10l12-10"
        fill="none"
        stroke="#f6f5ed"
        strokeWidth="2.6"
        strokeLinecap="square"
      />
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/">
      <Mark />
      Depth Index
    </Link>
  );
}
export function Credit() {
  return (
    <small className="credit">
      <a href={cgURL}>{cgText}</a>
      <span> · </span>
      <a href={gtURL}>{gtText}</a>
    </small>
  );
}
export function Pill({
  grade,
  cexShare,
  scoped,
}: {
  grade: Grade | null;
  cexShare?: number | null;
  scoped?: boolean;
}) {
  const context = venueContext(cexShare);
  return (
    <>
      <span className={"pill " + (grade ?? "missing").toLowerCase()}>
        {scoped && "Solana DEX depth: "}
        {grade ?? "Unrated"}
      </span>
      {context && <small className="venue-note">{context}</small>}
    </>
  );
}
export function SourceNote({ sources }: { sources: Source[] }) {
  const id = useId();
  return (
    <div className="source-control">
      <button className="source-trigger" popoverTarget={id}>
        Source details
      </button>
      <div
        className="source-pop"
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Source details"
      >
        <div className="source-title">
          <b>Source details</b>
          <button popoverTarget={id} popoverTargetAction="hide">
            Close
          </button>
        </div>
        {sources.map((s, i) => (
          <div className="source-entry" key={i}>
            <strong>{s.provider}</strong>
            <time dateTime={s.fetchedAt}>{s.fetchedAt}</time>
            <code>{s.endpoint}</code>
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.url}
            </a>
            {s.error && <p>Unavailable · {s.error}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
export function Arrow({
  children,
  href,
}: {
  children: React.ReactNode;
  href: string;
}) {
  return (
    <Link className="arrow" href={href}>
      {children}
      <span aria-hidden="true"> ↗</span>
    </Link>
  );
}
