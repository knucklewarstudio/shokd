import { HOME_CAPACITY, generatorAt, homeAt, isDestroyed, pilotPassenger, unitAt } from '@/game/engine';
import { tonesFor } from '@/game/colors';
import NodeCell from './NodeCell';

export default function GridBoard({ state, markers, onNode, viewer = 'player', focus = null }) {
  const rows = state.rows || 9;
  const cols = state.cols || 9;
  const gap = cols > 9 ? 2 : 3;
  const tones = tonesFor(state, viewer);
  const homeMax = state.homeCapacity || HOME_CAPACITY;
  const sprung = state.traps || [];

  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) cells.push({ row, col });
  }

  return (
    <div className="relative overflow-x-auto rounded-2xl border border-border/70 bg-[#07090C] p-2 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.95)] sm:p-3">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 rounded-t-2xl bg-gradient-to-b from-opponent/[0.07] to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 rounded-b-2xl bg-gradient-to-t from-primary/[0.07] to-transparent" />
      <div
        className="relative grid"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: `${gap}px`, minWidth: cols > 18 ? `${cols * 22}px` : undefined }}
      >
        {cells.map(({ row, col }) => {
          const marker = markers.get(`${row},${col}`) || {};
          const trap = sprung.find((entry) => entry.row === row && entry.col === col);
          const obj = unitAt(state, row, col);
          const gen = generatorAt(state, row, col);
          return (
            <NodeCell
              key={`${row}-${col}`}
              row={row}
              col={col}
              obj={obj}
              passenger={pilotPassenger(state, obj)}
              gen={gen}
              home={homeAt(state, row, col)}
              relay={(state.relays || []).some((node) => node.row === row && node.col === col)}
              effect={state.nodeEffects ? state.nodeEffects[`${row},${col}`] || null : null}
              destroyed={isDestroyed(state, row, col)}
              highlight={marker.highlight}
              selected={marker.selected}
              focused={!!focus && focus.row === row && focus.col === col}
              tones={tones}
              homeMax={homeMax}
              trap={!!trap && !trap.armed}
              onClick={() => onNode(row, col, obj?.uid || gen?.uid || null)}
            />
          );
        })}
      </div>
    </div>
  );
}