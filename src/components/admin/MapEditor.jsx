import { useMemo, useState } from 'react';
import MapCanvas from '@/components/admin/MapCanvas';
import { EFFECT_STYLE, NODE_EFFECTS, effectById, nextWormholePairId, wormholePairIds, isWormholeEffect, wormholeColor } from '@/game/mapEffects';
import { mapFromRecord } from '@/game/mapStore';
import { cn } from '@/lib/utils';

const MIN_DIMENSION = 5;
const MAX_DIMENSION = 50;
const MAX_SPAWNS = 6;
const INPUT =
  'w-full rounded-lg border border-border bg-background/60 px-3 py-2 font-body text-[12.5px] text-foreground outline-none focus:border-primary/50';

function draftOf(record) {
  const def = record ? mapFromRecord(record) : null;
  return {
    id: record?.id || null,
    name: record?.name || '',
    blurb: record?.blurb || '',
    rows: def?.rows || def?.size || 9,
    cols: def?.cols || def?.size || 9,
    spawns: def?.spawns || [],
    nodes: def?.nodes || {},
    is_active: record ? record.is_active !== false : true,
  };
}

const chipCls = (active) =>
  cn(
    'rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors',
    active
      ? 'border-primary/60 bg-primary/[0.12] text-primary'
      : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
  );

export default function MapEditor({ record, busy, error, note, onSave, onDelete, onCancel }) {
  const [draft, setDraft] = useState(() => draftOf(record));
  const [tool, setTool] = useState('spawn');
  const pairIds = useMemo(() => wormholePairIds(draft.nodes), [draft.nodes]);
  const patch = (changes) => setDraft((current) => ({ ...current, ...changes }));

  function resizeDraft(axis, value) {
    const nextValue = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Number(value) || MIN_DIMENSION));
    const rows = axis === 'rows' ? nextValue : draft.rows;
    const cols = axis === 'cols' ? nextValue : draft.cols;
    const nodes = Object.fromEntries(Object.entries(draft.nodes).filter(([cell]) => {
      const [row, col] = cell.split(',').map(Number);
      return row < rows && col < cols;
    }));
    patch({ rows, cols, nodes, spawns: draft.spawns.filter((spot) => spot.row < rows && spot.col < cols) });
  }

  function addWormholePair() {
    const id = nextWormholePairId(draft.nodes);
    setTool(id);
  }

  function paint(row, col) {
    const cell = `${row},${col}`;
    if (tool === 'erase') {
      const nodes = { ...draft.nodes };
      delete nodes[cell];
      patch({
        nodes,
        spawns: draft.spawns.filter((spot) => !(spot.row === row && spot.col === col)),
      });
      return;
    }
    if (tool === 'spawn') {
      const taken = draft.spawns.some((spot) => spot.row === row && spot.col === col);
      if (taken) {
        patch({ spawns: draft.spawns.filter((spot) => !(spot.row === row && spot.col === col)) });
        return;
      }
      if (draft.spawns.length >= MAX_SPAWNS) return;
      patch({ spawns: [...draft.spawns, { row, col }] });
      return;
    }
    const nodes = { ...draft.nodes };
    if (nodes[cell] === tool) delete nodes[cell];
    else {
      if (isWormholeEffect(tool) && Object.values(nodes).filter((value) => value === tool).length >= 2) return;
      nodes[cell] = tool;
    }
    patch({ nodes });
  }

  const toolLabel = tool === 'spawn' ? 'start space' : tool === 'erase' ? 'erase' : isWormholeEffect(tool) ? effectById(tool).name : 'ability';

  return (
    <div className="rounded-2xl border border-border/70 bg-card/40 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">
            {draft.id ? 'Editing map' : 'New map'}
          </p>
          <h2 className="mt-1 font-display text-xl font-medium tracking-tight">{draft.name || 'Untitled Grid'}</h2>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
            Rows
            <input type="number" min={MIN_DIMENSION} max={MAX_DIMENSION} value={draft.rows} onChange={(event) => resizeDraft('rows', event.target.value)} className="w-16 rounded-md border border-border bg-background/60 px-2 py-1.5 text-center text-foreground" />
          </label>
          <label className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
            Columns
            <input type="number" min={MIN_DIMENSION} max={MAX_DIMENSION} value={draft.cols} onChange={(event) => resizeDraft('cols', event.target.value)} className="w-16 rounded-md border border-border bg-background/60 px-2 py-1.5 text-center text-foreground" />
          </label>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Name</span>
          <input className={cn(INPUT, 'mt-1.5')} value={draft.name} onChange={(event) => patch({ name: event.target.value })} placeholder="Foundry" />
        </label>
        <label className="block">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Blurb</span>
          <input className={cn(INPUT, 'mt-1.5')} value={draft.blurb} onChange={(event) => patch({ blurb: event.target.value })} placeholder="Power Nodes line the centre lane." />
        </label>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
        <div className="overflow-x-auto rounded-xl border border-border/60 bg-[#07090C] p-2.5">
          <MapCanvas rows={draft.rows} cols={draft.cols} spawns={draft.spawns} nodes={draft.nodes} onCell={paint} />
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Paint</p>
          <button type="button" onClick={() => setTool('spawn')} className={cn(chipCls(tool === 'spawn'), 'w-full text-left')}>
            Start space &middot; {draft.spawns.length}/{MAX_SPAWNS}
          </button>
          <button type="button" onClick={() => setTool('erase')} className={cn(chipCls(tool === 'erase'), 'w-full text-left')}>Erase cell</button>

          <div className="space-y-1 pt-1">
            {NODE_EFFECTS.map((effect) => (
              <button
                key={effect.id}
                type="button"
                onClick={() => setTool(effect.id)}
                className={cn(
                  'flex w-full flex-col items-start gap-0.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors',
                  tool === effect.id ? EFFECT_STYLE[effect.id] : 'border-border/70 bg-card/30 text-muted-foreground hover:border-foreground/25'
                )}
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.14em]">{effect.name}</span>
                <span className="text-[10px] leading-snug opacity-80">{effect.blurb}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1 border-t border-border/50 pt-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Wormholes</p>
              <button type="button" onClick={addWormholePair} className={chipCls(isWormholeEffect(tool) && !pairIds.includes(tool))}>
                + Pair
              </button>
            </div>
            {pairIds.map((id) => {
              const count = Object.values(draft.nodes).filter((value) => value === id).length;
              const color = wormholeColor(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  style={tool === id ? { borderColor: color, color, backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` } : undefined}
                  className={cn('flex w-full items-center justify-between rounded-lg border px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.14em]', tool === id ? '' : 'border-border/70 bg-card/30 text-muted-foreground hover:border-foreground/25')}
                >
                  <span>Pair {id.split('-')[1]}</span>
                  <span>{count}/2 endpoints</span>
                </button>
              );
            })}
            {!pairIds.length && <p className="text-[10px] leading-snug text-muted-foreground">Add a pair, then paint exactly two endpoints with that color.</p>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
            <input type="checkbox" checked={draft.is_active} onChange={(event) => patch({ is_active: event.target.checked })} className="h-3.5 w-3.5 accent-[hsl(var(--primary))]" />
            Live in the launch menu
          </label>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/60">
            {draft.rows}&times;{draft.cols} &middot; {draft.spawns.length} starts &middot; {Object.keys(draft.nodes).length} nodes
          </span>
        </div>
        <div className="flex items-center gap-2">
          {draft.id && <button type="button" disabled={busy} onClick={() => onDelete(draft)} className="rounded-full border border-opponent/40 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-opponent hover:bg-opponent/10 disabled:opacity-40">Delete</button>}
          <button type="button" onClick={onCancel} className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:border-foreground/30 hover:text-foreground">Cancel</button>
          <button type="button" disabled={busy} onClick={() => onSave(draft)} className="rounded-full bg-primary px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-primary-foreground transition-all hover:brightness-110 disabled:opacity-40">{busy ? 'Saving…' : 'Save map'}</button>
        </div>
      </div>

      <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/60">Painting: {toolLabel}</p>
      {error && <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-opponent">{error}</p>}
      {note && !error && <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-primary/90">{note}</p>}
    </div>
  );
}
