const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useState } from 'react';

import CardSetEditor from '@/components/admin/CardSetEditor';
import { cardsOf, refreshCardSets, slugify } from '@/game/cardSets';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40';

export default function AdminCardSets() {
  const [sets, setSets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);

  async function reload() {
    const page = await db.entities.CardSet.filter({}, { sort: '-created_date', limit: 100 });
    const rows = page?.items || [];
    setSets(rows);
    return rows;
  }

  useEffect(() => {
    reload()
      .catch(() => setNote('Could not load card sets'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(draft) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      if (!draft.name.trim()) throw new Error('Give the set a name');
      if (!draft.cards.length) throw new Error('Add at least one card to the set');
      const key = slugify(draft.key || draft.name);
      if (sets.some((row) => row.key === key && row.id !== draft.id)) {
        throw new Error(`The key "${key}" is already used by another set`);
      }
      const cards = draft.cards.map((card, index) => ({
        ...card,
        slug: `${slugify(card.name)}${index ? index : ''}`,
      }));
      const payload = {
        key,
        name: draft.name.trim(),
        blurb: draft.blurb,
        crate_cost: Math.max(0, Number(draft.crate_cost) || 0),
        crate_pulls: Math.max(1, Number(draft.crate_pulls) || 1),
        is_active: !!draft.is_active,
        in_collector_pool: !!draft.in_collector_pool,
        cards: JSON.stringify(cards),
      };
      const saved = draft.id
        ? await db.entities.CardSet.update(draft.id, payload)
        : await db.entities.CardSet.create(payload);
      await refreshCardSets();
      const rows = await reload();
      setSelected(rows.find((row) => row.id === saved.id) || null);
      setCreating(false);
      setNote(`${payload.name} saved \u00b7 ${cards.length} cards live in the shop`);
    } catch (err) {
      setError(err.message || 'Could not save that set');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(draft) {
    setBusy(true);
    setError('');
    try {
      await db.entities.CardSet.delete(draft.id);
      await refreshCardSets();
      await reload();
      setSelected(null);
      setCreating(false);
      setNote(`${draft.name} deleted`);
    } catch (err) {
      setError(err.message || 'Could not delete that set');
    } finally {
      setBusy(false);
    }
  }

  const editing = creating || !!selected;

  return (
    <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
      <div className={PANEL}>
        <div className="flex items-center justify-between border-b border-border/50 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Sets</p>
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
            {sets.map((row) => (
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
                    {cardsOf(row).length} cards &middot; {row.crate_cost || 0} cr
                    {row.is_active ? '' : ' \u00b7 off'}
                    {row.in_collector_pool ? ' \u00b7 pool' : ''}
                  </span>
                </button>
              </li>
            ))}
            {!sets.length && (
              <li className="px-3 py-6 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                No sets yet
              </li>
            )}
          </ul>
        )}
      </div>

      <div>
        {editing ? (
          <CardSetEditor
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
              Pick a set to edit, or start a new one
            </p>
            <p className="mx-auto mt-2 max-w-sm text-[11.5px] leading-relaxed text-muted-foreground/80">
              Cards built here enter the live catalogue and become a crate in the supply shop for every player.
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