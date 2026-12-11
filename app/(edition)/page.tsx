import { depthScope } from "@/lib/depth-context";
import { snapshot } from "@/lib/data";
import { findings, ranked, stress } from "@/lib/findings";
import { ValidationText } from "@/components/validation";
import { date, usd } from "@/lib/format";
import { Matrix, Bars } from "@/components/charts";
import { Arrow, Credit } from "@/components/commons";
import { League, row } from "@/components/league";
export default function Home() {
  const s = snapshot(),
    stories = findings(s),
    top = stress(s.tokens),
    measured = top.filter((t) => t.over10 !== null),
    failed = measured.filter((t) => t.over10),
    rated = s.tokens.filter((t) => t.grade);
  const lead = stories.find((f) => f.id === "stress");
  return (
    <>
      <div className="dateline">
        <span>
          <i />
          Solana liquidity review
        </span>
        <time>
          {date(s.at)} <b> / </b>
          {s.at.slice(11, 16)} UTC
        </time>
      </div>
      <section className="lead">
        <div>
          <h1>How real is Solana’s market cap?</h1>
          <p className="lede">
            {depthScope}{" "}
            {lead ? (
              <>
                <strong>
                  {failed.length} of the {measured.length} measured tokens
                </strong>{" "}
                in the top {top.length} cross 10% modeled price impact on a{" "}
                {usd(100000)} sale. This edition traces the pool reserves behind{" "}
                {s.tokens.length} Solana-native tokens.
              </>
            ) : (
              <>
                This edition covers {s.tokens.length} mints. The sell test is
                unavailable because comparable pool reserves are missing.
              </>
            )}
          </p>
          <Arrow href="/report">Read the weekly report</Arrow>
        </div>
        <div>
          <Matrix tokens={s.tokens} />
          <Credit />
        </div>
      </section>
      <div className="issue-strip">
        <span>
          <b>{s.tokens.length}</b> Mints tracked
        </span>
        <span>
          <b>{rated.length}</b> Depth grades
        </span>
        <span>
          <b>{s.validation.valid}</b> Matched quotes
        </span>
      </div>
      <aside className="trust-note">
        <h2>How far to trust these numbers</h2>
        <ValidationText v={s.validation} />
        <Arrow href="/methodology#validation">How we checked the model</Arrow>
      </aside>
      <div className="section-head">
        <h2>Findings from the index</h2>
        <span className="eyebrow">{stories.length} findings</span>
      </div>
      <div className="stories">
        {stories.map((f) => (
          <article key={f.id} id={f.id}>
            <div className="story-label">
              <b>{f.section}</b>
            </div>
            <h3>{f.headline}</h3>
            <p>{f.explanation}</p>
            <Bars chart={f.chart} />
            <p className="note">{f.method} {depthScope}</p>
            <Credit />
          </article>
        ))}
      </div>
      <div className="section-head">
        <h2>The league table</h2>
        <Arrow href="/table">All {s.tokens.length} mints</Arrow>
      </div>
      <p className="note">{depthScope}</p>
      <League rows={ranked(s.tokens).slice(0, 6).map(row)} />
      <Credit />
    </>
  );
}
