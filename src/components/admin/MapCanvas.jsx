import { cn } from '@/lib/utils';
import { effectMark, effectStyle, isWormholeEffect, wormholeColor, effectById } from '@/game/mapEffects';

/** The paintable Grid used by the map builder. */
export default function MapCanvas({ rows, cols, spawns, nodes, onCell }) {
  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) cells.push({ row, col });
  }

  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, minWidth: cols > 18 ? `${cols * 22}px` : undefined }}>
      {cells.map(({ row, col }) => {
        const effect = nodes[`${row},${col}`] || null;
        const seat = spawns.findIndex((spot) => spot.row === row && spot.col === col);
        const wormhole = isWormholeEffect(effect);
        const color = wormhole ? wormholeColor(effect) : undefined;
        return (
          <button
            key={`${row}-${col}`}
            type="button"
            onClick={() => onCell(row, col)}
            data-node={`${row},${col}`}
            title={effect ? effectById(effect)?.name : undefined}
            style={wormhole ? { borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 22%, transparent)`, color } : undefined}
            className={cn(
              'relative flex aspect-square items-center justify-center rounded-[4px] border font-mono text-[9px] font-semibold transition-colors',
              effect && !wormhole ? effectStyle(effect) : 'border-white/[0.07] bg-white/[0.025] hover:border-white/25'
            )}
          >
            {seat >= 0 ? (
              <span className="rounded-[2px] bg-foreground px-[3px] text-[8px] font-bold leading-[11px] text-background">
                {seat + 1}
              </span>
            ) : effect ? (
              effectMark(effect)
            ) : (
              <span className="h-[2px] w-[2px] rounded-full bg-white/20" />
            )}
          </button>
        );
      })}
    </div>
  );
}
