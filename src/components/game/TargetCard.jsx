import { who } from '@/game/engine';

/** Assassins: only the seat owner ever sees this card. */
export default function TargetCard({ state, side }) {
  const targets = state.targets?.[side] || [];
  return (
    <div className="rounded-xl border border-opponent/40 bg-opponent/[0.05] px-3 py-2.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">Your contract</p>
      <p className="mt-1 font-heading text-[13px] font-medium tracking-tight text-opponent">
        {targets.length ? targets.map((target) => who(state, target)).join(', ') : 'No targets left'}
      </p>
      <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground/60">
        Only you can see this
      </p>
    </div>
  );
}