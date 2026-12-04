export default function LegalDocument({ doc }) {
  return (
    <article>
      <p className="font-mono text-[9px] uppercase tracking-[0.35em] text-primary/80">{doc.subtitle}</p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{doc.title}</h1>
      <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{doc.summary}</p>

      <div className="mt-8 space-y-8">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-heading text-[15px] font-medium tracking-tight text-foreground">{section.heading}</h2>
            <div className="mt-2 space-y-2.5">
              {section.body?.map((line) => (
                <p key={line} className="text-[13px] leading-relaxed text-muted-foreground">
                  {line}
                </p>
              ))}
              {!!section.bullets?.length && (
                <ul className="space-y-1.5 pl-4">
                  {section.bullets.map((line) => (
                    <li
                      key={line}
                      className="list-disc text-[13px] leading-relaxed text-muted-foreground marker:text-primary/60"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              )}
              {section.after?.map((line) => (
                <p key={line} className="text-[13px] leading-relaxed text-muted-foreground">
                  {line}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}