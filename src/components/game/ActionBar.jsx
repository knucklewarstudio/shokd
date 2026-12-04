import { MAX_CHARGE_PER_TURN } from '@/game/engine';

export default function ActionBar({ hint, selectedObj, voltage, canAct, onSupercharge, onClear }) {
  const chargeableUnit =
    selectedObj &&
    selectedObj.kind === 'unit' &&
    selectedObj.chargeUsed < MAX_CHARGE_PER_TURN &&
    voltage >= 1;
  const chargeableGen = selectedObj && selectedObj.kind === 'generator' && !selectedObj.genBoosted && voltage >= 2;
  const canCharge = canAct && (chargeableUnit || chargeableGen);

  return (
    <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-card/40 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-[12px] leading-snug text-muted-foreground">{hint}</p>
        {selectedObj && (
          <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.15em] text-foreground/60">
            {selectedObj.name} &middot; {selectedObj.amp} amp / {selectedObj.cap} cap
            {selectedObj.props.length ? ` \u00b7 ${selectedObj.props.join(', ')}` : ''}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {canCharge && (
          <button
            type="button"
            onClick={() => onSupercharge(selectedObj.uid)}
            className="rounded-full border border-primary/50 bg-primary/10 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.15em] text-primary transition-colors hover:bg-primary/20"
          >
            Supercharge &middot; {chargeableGen ? 2 : 1} V
          </button>
        )}
        {selectedObj && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}