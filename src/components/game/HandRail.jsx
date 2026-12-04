import { CARDS } from '@/game/cards';
import CardTile from './CardTile';

export default function HandRail({ hand, voltage, selection, disabled, onSelect, ownerLabel }) {
  return (
    <div className="bottom-above-tabs fixed inset-x-0 z-20 border-t border-border/70 bg-background/92 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-3 pt-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:px-6">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
          <span>{ownerLabel ? `${ownerLabel} \u00b7 ` : 'Hand \u00b7 '}{hand.length}</span>
          <span className="text-primary">{voltage} Voltage</span>
        </div>
        {hand.length === 0 ? (
          <div className="flex h-[112px] items-center justify-center rounded-lg border border-dashed border-border/60 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
            Hand empty &middot; end your turn to draw
          </div>
        ) : (
          <div className="scrollbar-thin flex gap-2 overflow-x-auto overscroll-x-contain pb-1">
            {hand.map((cardId, index) => {
              const card = CARDS[cardId];
              return (
                <CardTile
                  key={`${cardId}-${index}`}
                  cardId={cardId}
                  index={index}
                  affordable={!!card && voltage >= card.cost}
                  selected={selection?.kind === 'card' && selection.index === index}
                  disabled={disabled}
                  onSelect={onSelect}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}