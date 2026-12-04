import { FFA_COLORS } from '@/game/palette';
import { seatColors, setSeatColor } from '@/game/online';
import { TONE } from '@/game/colors';
import { cn } from '@/lib/utils';

/** Free-for-all: each seat claims a colour nobody else has. */
export default function ColorPicker({ record, side, onUpdate }) {
  const colors = seatColors(record);
  const taken = Object.entries(colors)
    .filter(([seat]) => seat !== side)
    .map(([, color]) => color);
  const mine = colors[side];

  async function pick(color) {
    if (taken.includes(color) || color === mine) return;
    const updated = await setSeatColor(record, side, color);
    onUpdate?.(updated);
  }

  return (
    <div className="mt-4">
      <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">Your colour</p>
      <div className="mt-2 flex gap-2">
        {FFA_COLORS.map((color) => {
          const used = taken.includes(color.id);
          const selected = color.id === mine;
          return (
            <button
              key={color.id}
              type="button"
              onClick={() => pick(color.id)}
              disabled={used}
              data-color={color.id}
              title={used ? `${color.name} is taken` : color.name}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors',
                selected
                  ? TONE[color.id].chip
                  : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground',
                used && 'cursor-not-allowed opacity-30 hover:border-border hover:text-muted-foreground'
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', TONE[color.id].dot)} />
              {color.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}