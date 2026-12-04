import { cn } from '@/lib/utils';
import {
  ASSASSIN_COUNTS,
  BOARD_SIZES,
  FFA_COUNTS,
  MODES,
  OPPONENTS,
  TURN_TIMERS,
  modeById,
  prefsForVariant,
  startModeFor,
  timerLabel,
} from '@/game/modes';
import { allMaps } from '@/game/mapStore';

const DIFFICULTIES = [
  { id: 'easy', name: 'Recruit' },
  { id: 'normal', name: 'Standard' },
  { id: 'hard', name: 'Overclocked' },
];

const chipCls = (active) =>
  cn(
    'rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
    active
      ? 'border-primary/60 bg-primary/[0.12] text-primary'
      : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
  );

function Row({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">{label}</span>
        {hint && <span className="font-mono text-[9px] text-muted-foreground/50">{hint}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/** Mode and match settings, shared by the main menu and the in-game setup screen. */
export default function MatchOptions({ prefs, onChange, compact = false }) {
  const active = modeById(prefs.variant);
  const opponent =
    prefs.mode === 'teams' || prefs.mode === 'assassins' || prefs.mode === 'ffa' || prefs.mode === 'solo'
      ? 'bot'
      : prefs.mode;
  const showBotSettings =
    prefs.mode === 'solo' || prefs.mode === 'teams' || prefs.mode === 'assassins' || prefs.mode === 'ffa';
  const spectate = prefs.variant === 'spectate';
  const seatCounts = prefs.variant === 'ffa' ? FFA_COUNTS : ASSASSIN_COUNTS;
  const maps = allMaps();
  const selectedMap = maps.find((map) => map.id === prefs.map) || maps[0];
  const fixedMapSize = !!(selectedMap?.rows && selectedMap?.cols);

  function chooseVariant(variant) {
    onChange(prefsForVariant(prefs, variant));
  }

  return (
    <div className="space-y-6">
      <div className={cn('grid gap-2 sm:grid-cols-2', compact && 'bc-modecards')}>
        {MODES.map((mode) => {
          const selected = mode.id === prefs.variant;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => chooseVariant(mode.id)}
              data-mode={mode.id}
              data-selected={selected ? 'true' : 'false'}
              className={cn(
                'rounded-xl border px-4 py-3 text-left transition-colors',
                selected
                  ? 'border-primary/60 bg-primary/[0.08]'
                  : 'border-border/70 bg-card/30 hover:border-foreground/25'
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className={cn('font-heading text-[13px] font-medium tracking-tight', selected && 'text-primary')}>
                  {mode.name}
                </span>
                <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                  {mode.tagline}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{mode.blurb}</p>
            </button>
          );
        })}
      </div>

      <p className="rounded-lg border border-border/50 bg-card/20 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-primary/80">Win condition</span>
        <span className="ml-2">{active.objective}</span>
      </p>

      {!spectate && (
        <div className={compact ? 'bc-opt-grid' : 'space-y-5'}>
          {active.opponents.length > 1 && (
            <Row label="Opponent">
              {OPPONENTS.filter((option) => active.opponents.includes(option.id)).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChange({ mode: startModeFor(prefs.variant, option.id) })}
                  className={chipCls(opponent === option.id)}
                >
                  {option.name}
                </button>
              ))}
            </Row>
          )}

          {(prefs.variant === 'assassins' || prefs.variant === 'ffa') && (
            <Row label="Players" hint={prefs.mode === 'online' ? 'lobby seats' : 'you + bots'}>
              {seatCounts.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => onChange({ players: count })}
                  className={chipCls(prefs.players === count)}
                >
                  {count}
                </button>
              ))}
            </Row>
          )}

          {!fixedMapSize && (
            <Row label="Board">
              {BOARD_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => onChange({ size })}
                  className={chipCls(prefs.size === size)}
                >
                  {size}&times;{size}
                </button>
              ))}
            </Row>
          )}

          <Row label="Map" hint={fixedMapSize ? `${selectedMap.rows}×${selectedMap.cols} · map size locked` : undefined}>
            {maps.map((map) => (
              <button
                key={map.id}
                type="button"
                title={map.blurb}
                onClick={() => onChange({ map: map.id, size: map.rows && map.cols ? Math.max(map.rows, map.cols) : BOARD_SIZES.includes(prefs.size) ? prefs.size : 9 })}
                className={chipCls(prefs.map === map.id)}
              >
                {map.name}
              </button>
            ))}
          </Row>

          <Row label="Turn clock">
            {TURN_TIMERS.map((seconds) => (
              <button
                key={seconds}
                type="button"
                onClick={() => onChange({ turnSeconds: seconds })}
                className={chipCls(prefs.turnSeconds === seconds)}
              >
                {timerLabel(seconds)}
              </button>
            ))}
          </Row>

          {showBotSettings && (
            <Row label="Bot level">
              {DIFFICULTIES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChange({ difficulty: option.id })}
                  className={chipCls(prefs.difficulty === option.id)}
                >
                  {option.name}
                </button>
              ))}
            </Row>
          )}
        </div>
      )}
    </div>
  );
}