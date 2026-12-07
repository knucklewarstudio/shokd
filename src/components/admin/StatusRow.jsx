import { cn } from '@/lib/utils';

/** One integration line in the admin status list. */
export default function StatusRow({ title, state, details = [], note }) {
  const tone =
    state === 'ok' ? 'bg-primary' : state === 'checking' ? 'bg-muted-foreground animate-pulse' : state === 'unknown' ? 'bg-muted-foreground/50' : 'bg-destructive';
  const label = state === 'ok' ? 'Connected' : state === 'checking' ? 'Checking' : state === 'unknown' ? 'Not verified' : 'Not connected';

  return (
    <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn('h-2 w-2 shrink-0 rounded-full', tone)} />
          <p className="truncate font-heading text-[13px] tracking-tight text-foreground">{title}</p>
        </div>
        <span
          className={cn(
            'shrink-0 font-mono text-[8.5px] uppercase tracking-[0.16em]',
            state === 'ok' ? 'text-primary' : state === 'checking' || state === 'unknown' ? 'text-muted-foreground' : 'text-destructive'
          )}
        >
          {label}
        </span>
      </div>

      {details.length > 0 && (
        <dl className="mt-2 space-y-1">
          {details.map((entry) => (
            <div key={entry.label} className="flex items-baseline justify-between gap-3">
              <dt className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                {entry.label}
              </dt>
              <dd className="min-w-0 truncate text-right font-mono text-[11px] text-foreground">
                {entry.href ? (
                  <a href={entry.href} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {entry.value}
                  </a>
                ) : (
                  entry.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {note && <p className={cn('mt-1.5 text-[11px] leading-snug', state === 'unknown' ? 'text-muted-foreground' : 'text-destructive')}>{note}</p>}
    </div>
  );
}