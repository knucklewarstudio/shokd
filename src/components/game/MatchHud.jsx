import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import TurnTimer from './TurnTimer';

export default function MatchHud({
  state,
  canAct,
  modeLabel,
  turnLabel,
  shortLabel,
  myTurn,
  newLabel = 'New',
  score,
  turnSeconds,
  turnOnExpire,
  onEndTurn,
  onRestart,
  onOpenRules,
  onSetup,
  paused = false,
  onPause,
}) {
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
      <div className="flex items-center gap-2">
        <Link to="/" className="font-display text-[13px] font-bold tracking-[0.22em] text-foreground">
          SHOKD
        </Link>
        <button
          type="button"
          onClick={onSetup}
          title="Change mode"
          className="rounded-full border border-border px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          {modeLabel}
        </button>
      </div>

      <div className="flex items-center gap-2">
        {score && (
          <span className="hidden rounded-full border border-accent/40 px-2.5 py-1 font-mono text-[9px] tracking-[0.08em] text-accent sm:inline">
            {score}
          </span>
        )}

        <TurnTimer
          seconds={turnSeconds}
          turnKey={`${turnLabel}-${state.turnSerial}`}
          active={canAct && !paused}
          onExpire={turnOnExpire}
        />

        <div
          className={cn(
            'flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em]',
            myTurn ? 'border-primary/40 text-primary' : 'border-opponent/40 text-opponent'
          )}
        >
          <span
            className={cn('h-1.5 w-1.5 rounded-full', myTurn ? 'bg-primary' : 'bg-opponent animate-pulse')}
          />
          <span className="hidden sm:inline">{turnLabel}</span>
          <span className="sm:hidden">{shortLabel}</span>
        </div>

        <button
          type="button"
          onClick={onEndTurn}
          disabled={!canAct}
          className="rounded-full bg-primary px-3.5 py-1.5 font-heading text-[11px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:cursor-default disabled:opacity-30 sm:px-4"
        >
          End turn
        </button>

        <button
          type="button"
          onClick={onPause}
          aria-label="Pause match"
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          Pause
        </button>

        <button
          type="button"
          onClick={onOpenRules}
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          Rules
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-opponent/50 hover:text-opponent"
        >
          {newLabel}
        </button>

        <Link
          to="/deck"
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
        >
          Deck
        </Link>
      </div>
    </header>
  );
}