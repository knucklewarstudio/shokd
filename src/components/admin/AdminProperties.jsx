import { supabase } from '@/api/supabaseClient';
import { useEffect, useState } from 'react';

import PropertyEditor from '@/components/admin/PropertyEditor';
import PropertySmith from '@/components/admin/PropertySmith';
import { PROPERTY_TEXT } from '@/game/cards';
import { allProperties, refreshProperties, validatePropertyMechanic } from '@/game/properties';
import { refreshCardSets } from '@/game/cardSets';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40';

export default function AdminProperties() {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);

  async function reload() {
    const { data, error } = await supabase.from('card_properties').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    const list = data || [];
    setRows(list);
    return list;
  }

  useEffect(() => {
    reload()
      .catch(() => setNote('Could not load properties'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(draft) {
    setBusy(true);
    setError('');
    setNote('');
    try {
      const name = draft.name.trim();
      if (!name) throw new Error('Give the property a name');
      if (PROPERTY_TEXT[name] || allProperties().some((entry) => entry.name === name && !entry.custom)) {
        throw new Error(`"${name}" is already a built-in property`);
      }
      if (rows.some((row) => row.name === name && row.id !== draft.id)) {
        throw new Error(`"${name}" already exists`);
      }
      const hasMechanic = !!(draft.trigger || draft.effect || draft.target);
      if (hasMechanic) {
        const mechanicError = validatePropertyMechanic(draft);
        if (mechanicError) throw new Error(mechanicError);
      }
      const payload = {
        name,
        text: draft.text.trim(),
        behaviour: draft.behaviour || 'none',
        trigger: hasMechanic ? draft.trigger : '',
        effect: hasMechanic ? draft.effect : '',
        amount: hasMechanic ? Number(draft.amount) : 1,
        target: hasMechanic ? draft.target : '',
        is_active: !!draft.is_active,
      };
      const result = draft.id
        ? await supabase.from('card_properties').update(payload).eq('id', draft.id).select().single()
        : await supabase.from('card_properties').insert(payload).select().single();
      if (result.error) throw result.error;
      const saved = result.data;
      await refreshProperties();
      await refreshCardSets();
      const list = await reload();
      setSelected(list.find((row) => row.id === saved.id) || null);
      setCreating(false);
      setNote(`${name} saved`);
    } catch (err) {
      setError(err.message || 'Could not save that property');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(draft) {
    setBusy(true);
    setError('');
    try {
      const { error: deleteError } = await supabase.from('card_properties').delete().eq('id', draft.id);
      if (deleteError) throw deleteError;
      await refreshProperties();
      await refreshCardSets();
      await reload();
      setSelected(null);
      setCreating(false);
      setNote(`${draft.name} deleted`);
    } catch (err) {
      setError(err.message || 'Could not delete that property');
    } finally {
      setBusy(false);
    }
  }

  const editing = creating || !!selected;

  return (
    <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
      <div className={PANEL}>
        <div className="flex items-center justify-between border-b border-border/50 px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Properties</p>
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
            {rows.map((row) => (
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
                    {row.behaviour && row.behaviour !== 'none'
                      ? row.behaviour
                      : row.trigger && row.effect
                        ? `${row.trigger} \u2192 ${row.effect}`
                        : 'text only'}
                    {row.is_active === false ? ' \u00b7 off' : ''}
                  </span>
                </button>
              </li>
            ))}
            {!rows.length && (
              <li className="px-3 py-6 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                No custom properties
              </li>
            )}
          </ul>
        )}
      </div>

      <div>
        {editing ? (
          <PropertyEditor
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
              Pick a property to edit, or create a new one
            </p>
            <p className="mx-auto mt-2 max-w-md text-[11.5px] leading-relaxed text-muted-foreground/80">
              New properties appear in the card set editor&rsquo;s property picker and in the public glossary. Pick an
              engine behaviour to make it act on the Grid, or leave it as rules text only.
            </p>
          </div>
        )}
        {!editing && note && (
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-primary/90">{note}</p>
        )}

        <PropertySmith
          onCreated={async () => {
            await refreshProperties();
            await refreshCardSets();
            await reload();
            setNote('Property added by the Property Smith');
          }}
        />
      </div>
    </div>
  );
}