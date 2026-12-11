import { previous, snapshot } from "@/lib/data";
import { report } from "@/lib/report";
import { Credit } from "@/components/commons";
export const metadata = { title: "Weekly report" };
export default function Report() {
  const r = report(snapshot(), previous());
  return (
    <article className="reading">
      <div className="page-title">
        <span className="eyebrow">{r.subtitle}</span>
        <h1>{r.title}</h1>
        <p>{r.scope}</p>
        <a
          className="button"
          download="depth-index-report.md"
          href="/report.md"
        >
          Download Markdown ↓
        </a>
      </div>
      {r.sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          <ul>
            {s.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {s.table && (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {s.table.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map(([name, ...cells]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      {cells.map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
      <Credit />
    </article>
  );
}
