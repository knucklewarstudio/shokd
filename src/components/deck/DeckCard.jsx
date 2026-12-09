import { Lock, Minus, Plus, Star } from 'lucide-react';
import { CARDS } from '@/game/cards';
import { MAX_COPIES } from '@/game/deckStore';
import { cn } from '@/lib/utils';

const TONE = {
  Unit: 'border-primary/25',
  Generator: 'border-accent/25',
  Command: 'border-white/15',
  Infrastructure: 'border-amber-400/25',
};

const TYPE_INK = {
  Unit: 'text-primary/70',
  Generator: 'text-accent/70',
  Command: 'text-muted-foreground',
  Infrastructure: 'text-amber-400/70',
};

export default function DeckCard({ cardId, count, deckFull, locked, favorite, onToggleFavorite, onChange }) {
  const card = CARDS[cardId];
  if (!card) return null;

  const canAdd = !locked && count < MAX_COPIES && !deckFull;
  const inDeck = count > 0;

  return (
    <div
      className={cn(
        'bcp-card flex flex-col gap-2 border p-3 transition-colors',
        inDeck ? TONE[card.type] : 'border-border/50',
        locked && 'opacity-70'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] bg-primary px-1 font-mono text-[11px] font-bold tabular-nums text-primary-foreground">
              {card.cost}
            </span>
            <p className="truncate font-heading text-[13px] font-medium tracking-tight text-foreground">{card.name}</p>
            {locked && <Lock className="h-3 w-3 shrink-0 text-amber-400/70" />}
          </div>
          <p className={cn('mt-1 font-mono text-[8px] uppercase tracking-[0.18em]', TYPE_INK[card.type])}>
            {locked ? 'Locked \u00b7 supply crate' : card.type}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onToggleFavorite && (
            <button type="button" aria-label={favorite ? `Remove ${card.name} as favorite card` : `Set ${card.name} as favorite card`} aria-pressed={favorite} onClick={() => onToggleFavorite(card.id)} className={cn("flex h-6 w-6 items-center justify-center rounded-md border transition-colors", favorite ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40 hover:text-primary")}>
              <Star className="h-3 w-3" fill={favorite ? "currentColor" : "none"} />
            </button>
          )}
          <button
            type="button"
            aria-label={`Remove one ${card.name}`}
            onClick={() => onChange(card.id, -1)}
            disabled={!inDeck}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground disabled:opacity-25"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="w-5 text-center font-mono text-[12px] font-bold tabular-nums text-foreground">{count}</span>
          <button
            type="button"
            aria-label={`Add one ${card.name}`}
            onClick={() => onChange(card.id, 1)}
            disabled={!canAdd}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-primary/40 text-primary transition-colors hover:bg-primary/10 disabled:opacity-25"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      <p className="text-[11.5px] leading-snug text-muted-foreground">{card.text}</p>

      <div className="mt-auto flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted-foreground/80">
        {card.type === 'Unit' && (
          <span className="tabular-nums">
            {card.amp} amp / {card.cap} cap
          </span>
        )}
        {card.type === 'Infrastructure' && (
          <span className="tabular-nums">
            {card.amp} amp / {card.cap} cap
          </span>
        )}
        {card.type === 'Generator' && <span className="tabular-nums">+{card.bonus} volt per turn</span>}
        {card.props?.map((prop) => (
          <span key={prop} className="text-primary/60">
            {prop}
          </span>
        ))}
      </div>
    </div>
  );
}