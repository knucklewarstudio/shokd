import { cn } from '@/lib/utils';

const METRICS = {
  wins: {
    value: (row) => `${row.wins}`,
    sub: (row) => `${row.games} played`,
  },
  rate: {
    value: (row) => `${row.rate}%`,
    sub: (row) => `${row.wins}W \u00b7 ${row.losses}L`,
  },
  streak: {
    value: (row) => `${row.streak}`,
    sub: (row) => (row.streak === 1 ? 'win in a row' : 'wins in a row'),
  },
};

export default function BoardTable({ rows, metric, emptyLabel }) {
  const config = METRICS[metric] || METRICS.wins;

  if (!rows?.length) {
    return (
      <p className="px-1 py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {emptyLabel || 'No one has played yet'}
      </p>
    );
  }

  return (
    <div className="divide-y divide-border/50">
      {rows.map((row) => (
        <div
          key={`${row.rank}-${row.name}`}
          className={cn(
            'flex items-center gap-3 px-1 py-2.5',
            row.you && 'rounded-lg bg-primary/[0.07] px-2'
          )}
        >
          <span
            className={cn(
              'w-6 shrink-0 font-mono text-[10px] tabular-nums',
              row.rank === 1 ? 'text-primary' : 'text-muted-foreground/70'
            )}
          >
            {row.rank}
          </span>
          <span className="min-w-0 flex-1 truncate font-heading text-[13px] tracking-tight">
            {row.name}
            {row.you && (
              <span className="ml-2 font-mono text-[8px] uppercase tracking-[0.16em] text-primary">You</span>
            )}
          </span>
          <span className="shrink-0 text-right">
            <span className="block font-mono text-[12px] font-semibold tabular-nums">{config.value(row)}</span>
            <span className="block font-mono text-[8px] uppercase tracking-[0.12em] text-muted-foreground">
              {config.sub(row)}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}