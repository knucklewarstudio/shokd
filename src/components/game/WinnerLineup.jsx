/** The winner's surviving Units when the match ended. */
export default function WinnerLineup({ winnerName, units = [] }) {
  return (
    <div className="mt-5 rounded-xl border border-primary/30 bg-primary/[0.05] px-3 py-3 text-left">
      <p className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-primary/80">Winning lineup</p>
      <p className="mt-1 truncate font-heading text-[13px] font-medium tracking-tight text-foreground">{winnerName}</p>

      {units.length ? (
        <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto scrollbar-thin">
          {units.map((unit) => (
            <li
              key={unit.uid}
              className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-2 py-1.5"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[11.5px] text-foreground">{unit.name}</span>
                {unit.props.slice(0, 2).map((prop) => (
                  <span
                    key={prop}
                    className="shrink-0 rounded-full border border-border/70 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-muted-foreground"
                  >
                    {prop}
                  </span>
                ))}
              </span>
              <span className="shrink-0 font-mono text-[10px] tabular-nums text-primary">
                {unit.amp}/{unit.cap}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/60">
          No Units left standing
        </p>
      )}
    </div>
  );
}