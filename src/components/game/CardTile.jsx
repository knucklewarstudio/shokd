import { CARDS } from '@/game/cards';
import { cn } from '@/lib/utils';

const TONE = {
  Unit: 'border-primary/25 hover:border-primary/60',
  Generator: 'border-accent/25 hover:border-accent/60',
  Command: 'border-white/15 hover:border-white/40',
  Infrastructure: 'border-amber-400/25 hover:border-amber-400/60',
};

const TYPE_INK = {
  Unit: 'text-primary/70',
  Generator: 'text-accent/70',
  Command: 'text-muted-foreground',
  Infrastructure: 'text-amber-400/70',
};

export default function CardTile({ cardId, index, affordable, selected, disabled, onSelect }) {
  const card = CARDS[cardId];
  if (!card) return null;

  return (
    <button
      type="button"
      data-card={index}
      onClick={() => onSelect(index)}
      disabled={disabled || !affordable}
      className={cn(
        'group relative flex h-[112px] w-[104px] shrink-0 flex-col rounded-lg border bg-card/80 p-2 text-left transition-all duration-150',
        TONE[card.type],
        selected && 'border-foreground/70 bg-card ring-1 ring-foreground/40',
        !affordable && 'opacity-35',
        disabled && 'cursor-default'
      )}
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            'flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] px-1 font-mono text-[11px] font-bold tabular-nums',
            affordable ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          )}
        >
          {card.cost}
        </span>
        <span className={cn('font-mono text-[7px] uppercase tracking-[0.12em]', TYPE_INK[card.type])}>
          {card.type.slice(0, 5)}
        </span>
      </div>

      <p className="selectable mt-1.5 font-heading text-[11px] font-medium leading-[1.15] tracking-tight text-foreground">
        {card.name}
      </p>

      <div className="mt-auto">
        {card.type === 'Unit' && (
          <p className="font-mono text-[9px] tabular-nums text-muted-foreground">
            <span className="text-primary">{card.amp}</span> amp &middot; <span className="text-primary">{card.cap}</span> cap
          </p>
        )}
        {card.type === 'Generator' && (
          <p className="font-mono text-[9px] text-muted-foreground">+{card.bonus} volt / turn</p>
        )}
        {card.type === 'Infrastructure' && (
          <p className="font-mono text-[9px] tabular-nums text-muted-foreground">
            <span className="text-amber-400">{card.amp}</span> amp &middot; <span className="text-amber-400">{card.cap}</span> cap
          </p>
        )}
        {card.props?.length > 0 && (
          <p className="mt-1 font-mono text-[7px] uppercase leading-tight tracking-[0.08em] text-primary/60">
            {card.props[0]}
          </p>
        )}
        {card.type === 'Command' && !card.props?.length && (
          <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.08em] text-muted-foreground/60">
            {card.short || card.text}
          </p>
        )}
      </div>
    </button>
  );
}