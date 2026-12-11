import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronRight, Cpu, Crosshair, Crown, Swords, Users } from 'lucide-react';
import { allMaps } from '@/game/mapStore';
import {
  BOARD_SIZES,
  MODES,
  OPPONENTS,
  TURN_TIMERS,
  modeById,
  prefsForVariant,
  startModeFor,
  timerLabel,
} from '@/game/modes';

const PLAYABLE_MODES = MODES.filter((mode) => mode.id !== 'spectate');
const DIFFICULTIES = [
  { id: 'easy', name: 'Recruit', detail: 'A lighter challenge' },
  { id: 'normal', name: 'Standard', detail: 'The intended experience' },
  { id: 'hard', name: 'Overclocked', detail: 'A tougher opponent' },
];

const MODE_ART = {
  classic: {
    label: 'DUEL PROTOCOL',
    icon: Swords,
    tint: 'from-cyan-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(34,211,238,.26)',
    mark: '1V1',
  },
  teams: {
    label: 'SQUAD LINK',
    icon: Users,
    tint: 'from-blue-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(96,165,250,.25)',
    mark: '2V2',
  },
  assassins: {
    label: 'CONTRACT HUNT',
    icon: Crosshair,
    tint: 'from-rose-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(244,63,94,.25)',
    mark: 'HUNT',
  },
  control: {
    label: 'TERRITORY WAR',
    icon: Crown,
    tint: 'from-amber-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(245,158,11,.25)',
    mark: '10 PTS',
  },
  juggernaut: {
    label: 'HUNTER PROTOCOL',
    icon: Crown,
    tint: 'from-lime-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(163,230,53,.25)',
    mark: '1–4 VS 1',
  },
  ffa: {
    label: 'LAST GRID STANDING',
    icon: Cpu,
    tint: 'from-violet-500/25 via-slate-900/70 to-slate-950',
    glow: 'rgba(167,139,250,.25)',
    mark: 'FREE',
  },
};

function StepHeader({ step, title, subtitle }) {
  return (
    <div className="mb-7">
      <div className="mb-3 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.28em] text-primary/80">
        <span>Match setup</span><span className="text-muted-foreground/40">/</span><span>Step 0{step} of 03</span>
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function Choice({ selected, children, onClick, className = '' }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-11 rounded-lg border px-4 py-2.5 text-left text-sm transition-all ${selected
        ? 'border-primary/70 bg-primary/[0.12] text-primary shadow-[0_0_22px_hsl(var(--primary)/0.08)]'
        : 'border-border bg-card/50 text-muted-foreground hover:border-foreground/30 hover:text-foreground'} ${className}`}
    >
      {children}
    </button>
  );
}

function MapPreview({ map, size }) {
  const rows = map?.rows || size || 9;
  const cols = map?.cols || size || 9;
  const cells = Math.min(rows * cols, 121);
  const obstacles = map?.nodes ? Object.keys(map.nodes).length : map?.id === 'killbox' ? 8 : 0;
  return (
    <div className="relative flex min-h-[270px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#080d12] p-5 sm:min-h-[350px]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(74,222,128,.10),transparent_65%)]" />
      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(148,163,184,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(148,163,184,.08) 1px,transparent 1px)', backgroundSize: '28px 28px' }} />
      <div className="relative w-full max-w-[330px]">
        <div className="mb-3 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.2em] text-slate-500">
          <span>Grid preview</span><span>{rows} × {cols} nodes</span>
        </div>
        <div className="grid aspect-square gap-[3px] rounded-lg border border-emerald-400/20 bg-black/40 p-2" style={{ gridTemplateColumns: `repeat(${Math.min(cols, 11)}, minmax(0, 1fr))` }}>
          {Array.from({ length: cells }, (_, index) => {
            const row = Math.floor(index / cols);
            const col = index % cols;
            const home = (row === 0 && col === Math.floor(cols / 2)) || (row === rows - 1 && col === Math.floor(cols / 2));
            const hazard = map?.id === 'killbox' && ((row * 7 + col * 3) % 11 === 0) && !home;
            return <span key={index} className={`aspect-square rounded-[2px] ${home ? 'bg-lime-300 shadow-[0_0_9px_rgba(190,242,100,.7)]' : hazard ? 'bg-rose-500/80' : 'bg-slate-700/70'}`} />;
          })}
        </div>
        <div className="mt-3 flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.16em] text-slate-500">
          <span>Home base</span><span>{obstacles ? 'Hazards detected' : 'Clear terrain'}</span>
        </div>
      </div>
    </div>
  );
}

export default function MatchSetup({ prefs, deckSize, isAuthenticated, onStart, onOpenRules }) {
  const [local, setLocal] = useState(prefs);
  const [step, setStep] = useState(1);
  const maps = useMemo(() => allMaps(), []);
  const selectedMap = maps.find((map) => map.id === local.map) || maps[0];
  const activeMode = modeById(local.variant);
  const allowedOpponents = OPPONENTS.filter((option) => activeMode.opponents.includes(option.id));
  const opponentId = local.mode === 'online' ? 'online' : local.mode === 'local' ? 'local' : 'bot';
  const needsSignIn = local.mode === 'online' && !isAuthenticated;
  const fixedMapSize = !!(selectedMap?.rows && selectedMap?.cols);

  function chooseMode(variant) {
    const next = prefsForVariant(local, variant);
    setLocal((current) => ({ ...current, ...next }));
  }

  function chooseOpponent(opponent) {
    setLocal((current) => ({ ...current, mode: startModeFor(current.variant, opponent) }));
  }

  function nextStep() {
    setStep((current) => Math.min(3, current + 1));
  }

  function previousStep() {
    setStep((current) => Math.max(1, current - 1));
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-4 pb-12 pt-safe text-foreground sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.09),transparent_48%)]" />
      <div className="relative mx-auto w-full max-w-6xl py-7 sm:py-10">
        <div className="mb-9 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Main menu
          </Link>
          <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/60">{deckSize} cards loaded</div>
        </div>

        <div className="mb-8 flex items-center gap-2 sm:gap-3" aria-label="Setup progress">
          {['Mode', 'Map', 'Settings'].map((label, index) => {
            const number = index + 1;
            return (
              <div key={label} className="flex flex-1 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] ${step >= number ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`}>
                  {step > number ? <Check className="h-3.5 w-3.5" /> : `0${number}`}
                </div>
                <span className={`hidden font-mono text-[9px] uppercase tracking-[0.18em] sm:block ${step === number ? 'text-foreground' : 'text-muted-foreground/60'}`}>{label}</span>
                {index < 2 && <div className={`h-px flex-1 ${step > number ? 'bg-primary/60' : 'bg-border'}`} />}
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <section>
            <StepHeader step={1} title="Choose your protocol" subtitle="Select a game mode. Each protocol changes the objective, the pace, and the way the Grid is contested." />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PLAYABLE_MODES.map((mode) => {
                const selected = local.variant === mode.id;
                const art = MODE_ART[mode.id];
                const Icon = art.icon;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => chooseMode(mode.id)}
                    data-mode={mode.id}
                    data-selected={selected ? 'true' : 'false'}
                    className={`group relative isolate min-h-[210px] overflow-hidden rounded-none [clip-path:polygon(12%_0,100%_0,88%_100%,0_100%)] border p-5 text-left transition-all duration-300 ${selected ? 'border-primary/70 shadow-[0_0_30px_hsl(var(--primary)/0.10)]' : 'border-border/80 hover:-translate-y-1 hover:border-white/25'}`}
                    style={{ boxShadow: selected ? `0 0 34px ${art.glow}` : undefined }}
                  >
                    <div className={`absolute inset-0 -z-20 bg-gradient-to-br ${art.tint}`} />
                    <div className="absolute inset-0 -z-10 opacity-50 transition-opacity duration-300 group-hover:opacity-80" style={{ background: `radial-gradient(circle at 80% 12%, ${art.glow}, transparent 55%)` }} />
                    <div className="absolute -right-4 -top-7 -z-10 select-none font-display text-[76px] font-bold tracking-tighter text-white/[0.035]">{art.mark}</div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-white/50">{art.label}</span>
                      <Icon className={`h-4 w-4 ${selected ? 'text-primary' : 'text-white/45'}`} />
                    </div>
                    <div className="mt-7 flex items-center justify-between gap-2">
                      <h2 className={`font-display text-lg font-semibold tracking-tight ${selected ? 'text-primary' : 'text-white'}`}>{mode.name}</h2>
                      <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/45">{mode.tagline}</span>
                    </div>
                    <div className={`grid transition-all duration-300 ${selected ? 'mt-3 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
                      <div className="overflow-hidden">
                        <p className="max-w-md text-[11px] leading-relaxed text-white/75">{mode.blurb}</p>
                        <p className="mt-2 border-t border-white/10 pt-2 text-[9px] leading-relaxed text-white/50"><span className="font-mono uppercase tracking-wider text-primary/90">Objective</span> · {mode.objective}</p>
                      </div>
                    </div>
                    <div className={`absolute bottom-3 right-3 h-1.5 w-1.5 rounded-full ${selected ? 'bg-primary shadow-[0_0_10px_hsl(var(--primary))]' : 'bg-white/20'}`} />
                  </button>
                );
              })}
            </div>

            <div className="mt-7 rounded-xl border border-border/70 bg-card/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Match type</p>
                  <p className="mt-1 text-sm text-foreground">How do you want to play?</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allowedOpponents.map((option) => (
                    <Choice key={option.id} selected={opponentId === option.id} onClick={() => chooseOpponent(option.id)}>{option.name}</Choice>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <StepHeader step={2} title="Select your battlefield" subtitle="Choose a map for this match. The preview updates with the selected arena." />
            <div className="grid gap-5 lg:grid-cols-[minmax(220px,0.72fr)_minmax(0,1.5fr)]">
              <div className="flex flex-col gap-2">
                {maps.map((map, index) => {
                  const selected = local.map === map.id;
                  return (
                    <button key={map.id} type="button" aria-pressed={selected} onClick={() => setLocal((current) => ({ ...current, map: map.id, size: map.rows && map.cols ? Math.max(map.rows, map.cols) : current.size }))} className={`group flex min-h-[76px] items-center justify-between gap-3 rounded-none [clip-path:polygon(6%_0,100%_0,94%_100%,0_100%)] border px-6 py-3 text-left transition-all ${selected ? 'border-primary/70 bg-primary/[0.08]' : 'border-border bg-card/40 hover:border-foreground/30'}`}>
                      <div>
                        <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-muted-foreground/60">Arena 0{index + 1}</span>
                        <p className={`mt-1 font-heading text-sm font-medium ${selected ? 'text-primary' : 'text-foreground'}`}>{map.name}</p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">{map.blurb}</p>
                      </div>
                      <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${selected ? 'translate-x-0.5 text-primary' : 'text-muted-foreground/40'}`} />
                    </button>
                  );
                })}
              </div>
              <div>
                <MapPreview map={selectedMap} size={local.size} />
                <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                  <div><span className="font-medium text-foreground">{selectedMap.name}</span><span className="ml-2 text-muted-foreground">{selectedMap.blurb}</span></div>
                  <span className="shrink-0 font-mono text-[9px] text-primary">{selectedMap.rows && selectedMap.cols ? `${selectedMap.rows}×${selectedMap.cols}` : `${local.size}×${local.size}`}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {step === 3 && (
          <section>
            <StepHeader step={3} title="Configure the match" subtitle="Set the Grid dimensions, turn clock, and practice opponent before launching." />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="space-y-6 rounded-xl border border-border/70 bg-card/40 p-5 sm:p-6">
                {!fixedMapSize && <div>
                  <h2 className="mb-3 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Board size</h2>
                  <div className="flex flex-wrap gap-2">
                    {BOARD_SIZES.map((size) => <Choice key={size} selected={local.size === size} onClick={() => setLocal((current) => ({ ...current, size }))} className="min-w-[76px] text-center">{size} × {size}</Choice>)}
                  </div>
                </div>}
                <div>
                  <h2 className="mb-3 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Turn timer</h2>
                  <div className="flex flex-wrap gap-2">
                    {TURN_TIMERS.map((seconds) => <Choice key={seconds} selected={local.turnSeconds === seconds} onClick={() => setLocal((current) => ({ ...current, turnSeconds: seconds }))} className="min-w-[76px] text-center">{timerLabel(seconds)}</Choice>)}
                  </div>
                </div>
                {(local.mode === 'solo' || local.mode === 'teams' || local.mode === 'assassins' || local.mode === 'ffa') && (
                  <div>
                    <h2 className="mb-3 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Bot difficulty</h2>
                    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                      {DIFFICULTIES.map((difficulty) => <Choice key={difficulty.id} selected={local.difficulty === difficulty.id} onClick={() => setLocal((current) => ({ ...current, difficulty: difficulty.id }))} className="min-w-0"><span className="block font-medium">{difficulty.name}</span><span className="mt-1 block text-[9px] opacity-60">{difficulty.detail}</span></Choice>)}
                    </div>
                  </div>
                )}
                {(local.variant === 'assassins' || local.variant === 'ffa' || local.variant === 'juggernaut') && (
                  <div>
                    <h2 className="mb-3 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Players</h2>
                    <div className="flex flex-wrap gap-2">{(local.variant === 'ffa' ? [2, 3, 4] : local.variant === 'juggernaut' ? [1, 2, 3, 4] : [3, 4, 5, 6]).map((count) => <Choice key={count} selected={local.players === count} onClick={() => setLocal((current) => ({ ...current, players: count }))}>{local.variant === 'juggernaut' ? `${count} Hunters` : `${count} seats`}</Choice>)}</div>
                  </div>
                )}
                <div className="border-t border-border/70 pt-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-muted-foreground">Selected protocol</p>
                  <p className="mt-1 font-heading text-sm text-primary">{activeMode.name} <span className="text-muted-foreground">· {selectedMap.name}</span></p>
                </div>
              </div>
              <div>
                <MapPreview map={selectedMap} size={local.size} />
                <div className="mt-3 flex items-center justify-between rounded-lg border border-border/60 bg-card/30 px-4 py-3">
                  <div><p className="text-sm font-medium">{selectedMap.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{activeMode.name} · {local.turnSeconds ? `${local.turnSeconds}s turns` : 'No turn timer'}</p></div>
                  <span className="font-mono text-[9px] text-primary">{selectedMap.rows && selectedMap.cols ? `${selectedMap.rows}×${selectedMap.cols}` : `${local.size}×${local.size}`}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
          <div className="flex items-center gap-2">
            {step > 1 && <button type="button" onClick={previousStep} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back</button>}
            <button type="button" onClick={onOpenRules} className="min-h-11 rounded-lg px-3 text-xs text-muted-foreground transition-colors hover:text-foreground">Rules</button>
          </div>
          {step < 3 ? (
            <button type="button" onClick={nextStep} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 font-heading text-sm font-semibold text-primary-foreground transition-all hover:brightness-110">Continue <ArrowRight className="h-4 w-4" /></button>
          ) : needsSignIn ? (
            <Link to="/login" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 font-heading text-sm font-semibold text-primary-foreground transition-all hover:brightness-110">Sign in to play online <ArrowRight className="h-4 w-4" /></Link>
          ) : (
            <button type="button" onClick={() => onStart(local)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 font-heading text-sm font-semibold text-primary-foreground transition-all hover:brightness-110">{local.mode === 'online' ? 'Open lobby' : 'Start match'} <ArrowRight className="h-4 w-4" /></button>
          )}
        </div>
      </div>
    </main>
  );
}
