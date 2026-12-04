import { cn } from '@/lib/utils';
import { toneClasses } from '@/game/colors';
import { effectById, effectMark, isWormholeEffect, wormholeColor } from '@/game/mapEffects';

/** Node abilities a player is allowed to see on the Grid. */
const VISIBLE_EFFECTS = ['power', 'shield', 'surge', 'asteroid'];
const EFFECT_TONE = {
  power: 'text-primary/80',
  shield: 'text-mate/80',
  surge: 'text-hazard/80',
  asteroid: 'text-orange-300',
};

function UnitTile({ obj, passenger, selected, tone }) {
  const style = toneClasses(tone);
  const spent = (obj.moved && obj.attacked) || obj.deactivated;
  const isInfra = obj.kind === 'infrastructure';

  return (
    <div title={passenger ? `${obj.name} carrying ${passenger.name}` : obj.name}
      className={cn('relative flex h-full w-full flex-col items-center justify-center rounded-[4px] border leading-none transition-all', style.tile, spent && 'opacity-45', selected && 'ring-2 ring-foreground/80 ring-offset-1 ring-offset-[#080A0D]', isInfra && 'rounded-[2px] border-dashed')}>
      <span className="font-mono text-[11px] font-semibold tabular-nums">{obj.amp}</span>
      <span className="mt-[1px] font-mono text-[8px] tabular-nums opacity-70">{obj.cap}</span>
      {obj.props.length > 0 && (
        <span title={obj.props.join(' · ')} className="mt-[1px] max-h-[13px] w-full overflow-hidden break-words px-[1px] text-center font-mono text-[5px] leading-[5.5px] tracking-[-0.02em] opacity-80 sm:text-[6px] sm:leading-[6.5px]">{obj.props.join(' · ')}</span>
      )}
      {obj.tempAmp > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-primary px-[3px] font-mono text-[7px] font-bold text-primary-foreground">+</span>}
    </div>
  );
}

export default function NodeCell({
  row, col, obj, passenger = null, gen, home, relay, destroyed, highlight, selected, tones = {},
  homeMax = 18, trap = false, effect = null, focused = false, onClick,
}) {
  if (destroyed) return <div className="aspect-square rounded-[5px] border border-dashed border-white/[0.05] bg-black/70" />;

  if (home) {
    const style = toneClasses(tones[home.owner] || 'red');
    const pct = Math.max(0, Math.min(1, home.capacity / (homeMax || 18)));
    const attackable = highlight === 'attack';
    return (
      <button type="button" data-node={`${row},${col}`} data-highlight={highlight || 'none'} data-home={home.owner} onClick={onClick}
        title={`${tones[home.owner] === 'lime' ? 'Friendly' : 'Enemy'} Home Base — ${home.capacity} Capacity`}
        className={cn('relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-[5px] border transition-all duration-150 focus:outline-none', style.home, attackable && 'cursor-pointer ring-2 ring-foreground/80 shadow-[0_0_22px_-2px_hsl(var(--foreground)/0.6)] hover:brightness-125', focused && 'z-10 ring-2 ring-accent ring-offset-2 ring-offset-[#07090C]')}>
        <span className={cn('absolute inset-x-0 bottom-0 transition-all', style.bar)} style={{ height: `${pct * 100}%` }} />
        <span className={cn('relative font-mono text-[11px] font-semibold tabular-nums', style.label)}>{home.capacity}</span>
        <span className={cn('relative mt-[1px] font-mono text-[6px] tracking-[0.15em]', style.label)}>BASE</span>
      </button>
    );
  }

  const highlightCls =
    highlight === 'move' ? 'border-primary/60 bg-primary/[0.12] shadow-[inset_0_0_12px_-4px_hsl(var(--primary)/0.8)]'
    : highlight === 'attack' ? 'border-opponent/80 bg-opponent/[0.14] shadow-[inset_0_0_12px_-4px_hsl(var(--opponent)/0.9)]'
    : highlight === 'deploy' ? 'border-accent bg-accent/25 shadow-[0_0_12px_-3px_hsl(var(--accent)/0.9)]'
    : highlight === 'target' ? 'border-foreground/50 bg-foreground/[0.08]'
    : 'border-white/[0.07] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]';
  const wormhole = isWormholeEffect(effect);
  const portalColor = wormhole ? wormholeColor(effect) : undefined;

  return (
    <button type="button" data-node={`${row},${col}`} data-highlight={highlight || 'none'} data-trap={trap ? 'sprung' : undefined}
      onClick={onClick}
      title={effect ? effectById(effect)?.name : undefined}
      style={wormhole ? { borderColor: portalColor, boxShadow: `inset 0 0 12px ${portalColor}33` } : undefined}
      className={cn('relative aspect-square rounded-[5px] border transition-all duration-150 focus:outline-none', relay && 'ring-1 ring-accent/40', highlightCls, wormhole && 'bg-white/[0.04]', focused && 'z-10 ring-2 ring-accent ring-offset-2 ring-offset-[#07090C]')}>
      {relay && <span className="absolute left-[2px] top-[1px] font-mono text-[6px] font-bold uppercase tracking-[0.06em] text-accent/80">R</span>}
      {obj ? <UnitTile obj={obj} passenger={passenger} selected={selected} tone={tones[obj.owner] || 'red'} /> : <span className="absolute left-1/2 top-1/2 h-[2px] w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/25" />}
      {gen && <span title={`${gen.name}${gen.props?.length ? ` · ${gen.props.join(' · ')}` : ''} +${gen.bonus} Voltage`} className={cn('absolute bottom-[1px] right-[1px] rounded-[2px] px-[2px] font-mono text-[7px] font-bold leading-[9px]', toneClasses(tones[gen.owner] || 'red').badge)} >+{gen.bonus}</span>}
      {effect && (VISIBLE_EFFECTS.includes(effect) || wormhole) && (
        <span title={effectById(effect)?.name}
          style={wormhole ? { color: portalColor, textShadow: `0 0 5px ${portalColor}` } : undefined}
          className={cn('absolute bottom-[1px] left-[2px] font-mono text-[6px] font-bold uppercase leading-none', EFFECT_TONE[effect])}>
          {effectMark(effect)}
        </span>
      )}
      {trap && <span className="absolute right-[2px] top-[1px] font-mono text-[8px] leading-none text-hazard/70" title="Sprung trap">&#10035;</span>}
    </button>
  );
}