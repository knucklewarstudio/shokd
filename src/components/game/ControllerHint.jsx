import { Gamepad2 } from 'lucide-react';

const CONTROLS = [
  ['D-pad', 'Move'],
  ['A', 'Select'],
  ['B', 'Back'],
  ['X', 'End turn'],
  ['Y', 'Supercharge'],
  ['LB / RB', 'Cards'],
];

/** Control legend shown on the Grid while a gamepad is connected. */
export default function ControllerHint({ padName }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-accent/30 bg-accent/[0.06] px-3 py-2 font-mono text-[8.5px] uppercase tracking-[0.18em] text-muted-foreground">
      <span className="flex min-w-0 items-center gap-1.5 text-accent">
        <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{padName || 'Controller'}</span>
      </span>
      {CONTROLS.map(([key, label]) => (
        <span key={key} className="flex items-center gap-1">
          <b className="rounded border border-border/80 bg-background/80 px-1.5 py-0.5 text-[8px] font-semibold text-foreground">
            {key}
          </b>
          {label}
        </span>
      ))}
    </div>
  );
}