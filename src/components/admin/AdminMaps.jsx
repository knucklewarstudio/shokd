const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useState } from 'react';

import MapEditor from '@/components/admin/MapEditor';
import { refreshMaps } from '@/game/mapRegistry';
import { mapFromRecord } from '@/game/mapStore';
import { isWormholeEffect } from '@/game/mapEffects';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40';

const slug = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 14) || 'map';

export default function AdminMaps() {
  const [maps, setMaps] = useState([]);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);

  async function reload() {
    const page = await db.entities.GameMap.filter({}, { sort: '-created_date', limit: 100 });
    const rows = page?.items || [];
    setMaps(rows);
    return rows;
  }

  useEffect(() => {
    reload()
      .catch(() => setNote('Could not load maps'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(draft) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      if (!draft.name.trim()) throw new Error('Give the map a name');
      if (!Number.isInteger(Number(draft.rows)) || !Number.isInteger(Number(draft.cols)) || draft.rows < 5 || draft.cols < 5 || draft.rows > 50 || draft.cols > 50) {
        throw new Error('Map dimensions must be whole numbers between 5 and 50');
      }
      if (draft.spawns.length < 2) throw new Error('Mark at least two start spaces');
      const key = slug(draft.name);
      if (maps.some((row) => row.key === key && row.id !== draft.id)) {
        throw new Error(`The name "${draft.name}" clashes with another map`);
      }
      const wormholes = [...new Set(Object.values(draft.nodes).filter(isWormholeEffect))];
      wormholes.forEach((pair) => {
        const endpoints = Object.values(draft.nodes).filter((effect) => effect === pair).length;
        if (endpoints !== 2) {
          throw new Error(`Wormhole pair ${pair.split('-')[1]} needs exactly two endpoints (currently ${endpoints})`);
        }
      });
      const nodes = Object.entries(draft.nodes).map(([cell, effect]) => {
        const [row, col] = cell.split(',').map(Number);
        return { row, col, effect };
      });
      const payload = {
        key,
        name: draft.name.trim(),
        blurb: draft.blurb.trim(),
        rows: Number(draft.rows) || 9,
        cols: Number(draft.cols) || 9,
        size: Number(draft.rows) === Number(draft.cols) ? Number(draft.rows) : 9,
        is_active: !!draft.is_active,
        spawns: JSON.stringify(draft.spawns),
        nodes: JSON.stringify(nodes),
      };
      const saved = draft.id
        ? await db.entities.GameMap.update(draft.id, payload)
        : await db.entities.GameMap.create(payload);
      await refreshMaps();
      const rows = await reload();
      setSelected(rows.find((row) => row.id === saved.id) || null);
      setCreating(false);
      setNote(`${payload.name} saved \u00b7 ${nodes.length} special Nodes live`);
    } catch (err) {
      setError(err.message || 'Could not save that map');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(draft) {
    setBusy(true);
    setError('');
    try {
      await db.entities.GameMap.delete(draft.id);
      await refreshMaps();
      await reload();
      setSelected(null);
      setCreating(false);
      setNote(`${draft.name} deleted`);
    } catch (err) {
      setError(err.message || 'Could not delete that map');
    } finally {
      setBusy(false);
    }
  }

  const editing = creating || !!selected;

  return (
    <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
      <div className={PANEL}>
        <div className="flex items-center justify-between border-b border-border/50 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Maps</p>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setCreating(true);
              setError('');
              setNote('');
            }}
            className="rounded-full border border-primary/40 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-primary hover:bg-primary/10"
          >
            New
          </button>
        </div>
        {loading ? (
          <p className="px-3 py-6 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Loading&hellip;
          </p>
        ) : (
          <ul className="max-h-[420px] overflow-y-auto scrollbar-thin">
            {maps.map((row) => {
              const def = mapFromRecord(row);
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(row);
                      setCreating(false);
                      setError('');
                      setNote('');
                    }}
                    className={cn(
                      'flex w-full flex-col items-start gap-0.5 border-t border-border/40 px-3 py-2.5 text-left transition-colors',
                      selected?.id === row.id ? 'bg-primary/[0.07]' : 'hover:bg-white/[0.02]'
                    )}
                  >
                    <span
                      className={cn(
                        'truncate font-heading text-[12px] font-medium tracking-tight',
                        selected?.id === row.id && 'text-primary'
                      )}
                    >
                      {row.name}
                    </span>
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground">
                      {def?.rows || def?.size}&times;{def?.cols || def?.size} &middot; {def?.spawns.length} starts &middot;{' '}
                      {Object.keys(def?.nodes || {}).length} nodes{row.is_active ? '' : ' \u00b7 off'}
                    </span>
                  </button>
                </li>
              );
            })}
            {!maps.length && (
              <li className="px-3 py-6 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                No custom maps yet
              </li>
            )}
          </ul>
        )}
      </div>

      <div>
        {editing ? (
          <MapEditor
            key={selected?.id || 'new'}
            record={selected}
            busy={busy}
            error={error}
            note={note}
            onSave={handleSave}
            onDelete={handleDelete}
            onCancel={() => {
              setSelected(null);
              setCreating(false);
            }}
          />
        ) : (
          <div className={cn(PANEL, 'px-4 py-10 text-center')}>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Pick a map to edit, or start a new one
            </p>
            <p className="mx-auto mt-2 max-w-sm text-[11.5px] leading-relaxed text-muted-foreground/80">
              Paint start spaces and special Nodes, then save. Live maps appear in the launch menu for every player.
            </p>
          </div>
        )}
        {!editing && note && (
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-primary/90">{note}</p>
        )}
      </div>
    </div>
  );
}