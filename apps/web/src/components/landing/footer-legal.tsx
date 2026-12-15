/**
 * The frame for the pages the footer's legal links open (/privacy, /terms): a draft marker, the title,
 * the date and short plain sections, in the landing's dark theme.
 */
import "./footer.css";

export interface LegalSection {
  title: string;
  body: readonly string[];
}

export function FooterLegalPage({ title, sections }: { title: string; sections: readonly LegalSection[] }) {
  return (
    <article className="lp-legal">
      <p className="lp-mono">Draft · to be reviewed</p>
      <h1 className="lp-h2 mt-5">{title}</h1>
      <p className="lp-legal-date">Last updated December 15, 2026</p>
      {sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.body.map((p) => (
            <p key={p} className="lp-body">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
