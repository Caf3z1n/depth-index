import { Brand, Credit, SourceNote } from "@/components/commons";
import { Nav } from "@/components/nav";
import { latestFailure } from "@/lib/data";
export default function Edition({ children }: { children: React.ReactNode }) {
  const failed = latestFailure();
  return (
    <div className="paper">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="top">
        <Brand />
        <Nav />
      </header>
      {failed && (
        <aside>
          <p>
            Latest refresh unavailable · {failed.at} · {failed.reason}. Showing
            the previous completed edition.
          </p>
          {failed.sources.length > 0 && <SourceNote sources={failed.sources} />}
        </aside>
      )}
      <main id="content">{children}</main>
      <footer>
        <Brand />
        <Credit />
      </footer>
    </div>
  );
}
