import { cn } from '@/lib/utils';
import { HOME_CAPACITY, isTeams, who } from '@/game/engine';
import { seatTone, toneClasses } from '@/game/colors';

export default function HomeStatus({ owner, state, active, label, viewer = 'player', isDeveloper = false }) {
  const home = state.homes?.[owner];
  if (!home) return null;

  const tone = seatTone(state, owner, viewer);
  const style = toneClasses(tone);
  const name = label || who(state, owner);
  const objects = state.objects.filter((o) => o.owner === owner);
  const units = objects.filter((o) => o.kind === 'unit').length;
  const gens = objects.filter((o) => o.kind === 'generator').length;
  const maxCap = state.homeCapacity || HOME_CAPACITY;
  const pct = Math.max(0, Math.min(1, home.capacity / maxCap));

  return (
    <div
      className={cn(
        'rounded-xl border px-3 py-2 transition-colors',
        active ? style.chip : 'border-border/60 bg-card/30'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', style.dot)} />
          <span className="truncate font-heading text-[12px] font-medium tracking-tight">{name}</span>
          {isDeveloper && (
            <span className="shrink-0 rounded-full border border-primary/40 bg-primary/[0.08] px-2 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-[0.14em] text-primary">
              Developer
            </span>
          )}
          {isTeams(state) && (
            <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground/70">
              {state.teams?.[owner] === state.teams?.[viewer] ? 'Ally' : 'Foe'}
            </span>
          )}
          <span className="hidden shrink-0 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground sm:inline">
            {units}u &middot; {gens}g
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-3 font-mono text-[10px] tabular-nums">
          <span className={style.text}>{state.voltage[owner]} V</span>
          <span className="text-muted-foreground">
            BASE {home.capacity}/{maxCap}
          </span>
        </div>
      </div>
      <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white/[0.06]">
        <div className={cn('h-full transition-all duration-500', style.dot)} style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}