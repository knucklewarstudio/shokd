import { cn } from '@/lib/utils';

export default function AchievementRow({ achievement, busy, onClaim }) {
  const { name, desc, goal, progress, done, claimed, set } = achievement;
  const pct = Math.min(100, Math.round((progress / goal) * 100));

  return (
    <div
      className={cn(
        'bcp-panel bcp-panel-s px-3.5 py-3',
        done || claimed ? '' : 'bcp-panel-n'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-heading text-[12.5px] font-medium tracking-tight">{name}</p>
            {set === 'robots' && (
              <span className="rounded-full border border-accent/40 px-1.5 py-[1px] font-mono text-[7.5px] uppercase tracking-[0.14em] text-accent">
                Robots
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">{desc}</p>
        </div>

        {claimed ? (
          <span className="shrink-0 rounded-full border border-primary/40 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-primary">
            Claimed
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onClaim(achievement.id)}
            disabled={!done || busy}
            className="shrink-0 rounded-lg border border-primary/50 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-primary transition-colors hover:bg-primary/10 disabled:border-border disabled:text-muted-foreground/50 disabled:hover:bg-transparent"
          >
            Claim crate
          </button>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full bg-primary transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="font-mono text-[9px] tabular-nums text-muted-foreground">
          {Math.min(progress, goal)}/{goal}
        </span>
      </div>
    </div>
  );
}