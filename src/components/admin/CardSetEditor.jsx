import { useState } from 'react';
import { CARD_TYPES } from '@/game/cards';
import { allProperties } from '@/game/properties';
import { cardsOf, slugify } from '@/game/cardSets';
import SelectField from '@/components/ui/select-field';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const INPUT =
  'w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-heading text-[12px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60';
const LABEL = 'block font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground';

const BLANK_CARD = {
  name: '',
  type: 'Unit',
  cost: 2,
  amp: 1,
  cap: 2,
  bonus: 1,
  props: [],
  effect: '',
  amount: 0,
  text: '',
};

function draftFrom(record) {
  return {
    id: record?.id || null,
    key: record?.key || '',
    name: record?.name || '',
    blurb: record?.blurb || '',
    crate_cost: record?.crate_cost || 250,
    crate_pulls: record?.crate_pulls || 1,
    is_active: record?.is_active !== false,
    in_collector_pool: !!record?.in_collector_pool,
    cards: record ? cardsOf(record) : [],
  };
}

export default function CardSetEditor({ record, busy, error, note, onSave, onDelete, onCancel }) {
  const [draft, setDraft] = useState(() => draftFrom(record));
  const [card, setCard] = useState(BLANK_CARD);

  function addCard() {
    if (!card.name.trim()) return;
    setDraft({
      ...draft,
      cards: [
        ...draft.cards,
        {
          ...card,
          name: card.name.trim(),
          cost: Math.max(0, Number(card.cost) || 0),
          amp: Math.max(0, Number(card.amp) || 0),
          cap: Math.max(0, Number(card.cap) || 0),
          bonus: Math.max(0, Number(card.bonus) || 0),
          amount: Math.max(0, Number(card.amount) || 0),
        },
      ],
    });
    setCard({ ...BLANK_CARD, type: card.type });
  }

  function removeCard(index) {
    setDraft({ ...draft, cards: draft.cards.filter((_, i) => i !== index) });
  }

  function toggleProp(prop) {
    setCard({
      ...card,
      props: card.props.includes(prop) ? card.props.filter((entry) => entry !== prop) : [...card.props, prop],
    });
  }

  const key = slugify(draft.key || draft.name);

  return (
    <div className={PANEL}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-primary/80">
          {draft.id ? 'Edit set' : 'New set'}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
        >
          Close
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL}>Set name</label>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Kaiju Protocol"
            className={cn(INPUT, 'mt-1')}
          />
        </div>
        <div>
          <label className={LABEL}>Key {key && `\u00b7 ${key}`}</label>
          <input
            value={draft.key}
            onChange={(e) => setDraft({ ...draft, key: e.target.value })}
            placeholder="auto from the name"
            className={cn(INPUT, 'mt-1 font-mono text-[11px]')}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL}>Crate blurb</label>
          <input
            value={draft.blurb}
            onChange={(e) => setDraft({ ...draft, blurb: e.target.value })}
            placeholder="What players get from this crate"
            className={cn(INPUT, 'mt-1')}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Crate cost</label>
            <input
              value={draft.crate_cost}
              onChange={(e) => setDraft({ ...draft, crate_cost: e.target.value.replace(/[^0-9]/g, '') })}
              inputMode="numeric"
              className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
            />
          </div>
          <div>
            <label className={LABEL}>Cards per crate</label>
            <input
              value={draft.crate_pulls}
              onChange={(e) => setDraft({ ...draft, crate_pulls: e.target.value.replace(/[^0-9]/g, '') })}
              inputMode="numeric"
              className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
            />
          </div>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => setDraft({ ...draft, is_active: !draft.is_active })}
            className={cn(
              'w-full rounded-lg border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] transition-colors',
              draft.is_active
                ? 'border-primary/50 bg-primary/[0.09] text-primary'
                : 'border-border text-muted-foreground'
            )}
          >
            {draft.is_active ? 'On sale in the shop' : 'Hidden from the shop'}
          </button>
        </div>
        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={() => setDraft({ ...draft, in_collector_pool: !draft.in_collector_pool })}
            className={cn(
              'w-full rounded-lg border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] transition-colors',
              draft.in_collector_pool
                ? 'border-primary/50 bg-primary/[0.09] text-primary'
                : 'border-border text-muted-foreground'
            )}
          >
            {draft.in_collector_pool ? 'In the collector crate pool' : 'Not in the collector crate pool'}
          </button>
          <p className="mt-1.5 text-[10.5px] leading-snug text-muted-foreground/80">
            Its cards can also come out of the Spark, Surge and Grid packs.
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-border/50 pt-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          Cards &middot; {draft.cards.length}
        </p>

        <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px]">
          <input
            value={card.name}
            onChange={(e) => setCard({ ...card, name: e.target.value })}
            placeholder="Card name"
            className={INPUT}
          />
          <SelectField
            value={card.type}
            onChange={(value) => setCard({ ...card, type: value, effect: value === 'Command' ? card.effect : '' })}
            options={CARD_TYPES.map((type) => ({ value: type, label: type }))}
            className="font-mono text-[10px] uppercase tracking-[0.1em]"
          />
        </div>

        <div className="mt-2 grid grid-cols-4 gap-2">
          <div>
            <label className={LABEL}>Cost</label>
            <input
              value={card.cost}
              onChange={(e) => setCard({ ...card, cost: e.target.value.replace(/[^0-9]/g, '') })}
              inputMode="numeric"
              className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
            />
          </div>
          {card.type === 'Generator' ? (
            <div className="col-span-3">
              <label className={LABEL}>Voltage per turn</label>
              <input
                value={card.bonus}
                onChange={(e) => setCard({ ...card, bonus: e.target.value.replace(/[^0-9]/g, '') })}
                inputMode="numeric"
                className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
              />
            </div>
          ) : (
            <>
              <div>
                <label className={LABEL}>Amp</label>
                <input
                  value={card.amp}
                  onChange={(e) => setCard({ ...card, amp: e.target.value.replace(/[^0-9]/g, '') })}
                  inputMode="numeric"
                  className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
                />
              </div>
              <div>
                <label className={LABEL}>Cap</label>
                <input
                  value={card.cap}
                  onChange={(e) => setCard({ ...card, cap: e.target.value.replace(/[^0-9]/g, '') })}
                  inputMode="numeric"
                  className={cn(INPUT, 'mt-1 text-center font-mono tabular-nums')}
                />
              </div>
              <div />
            </>
          )}
        </div>

        {card.type === 'Command' && (
          <div className="mt-2">
            <label className={LABEL}>Command ability</label>
            <SelectField
              value={card.effect || ''}
              onChange={(value) => setCard({ ...card, effect: value })}
              options={[
                { value: '', label: 'Standard command (choose target in code)' },
                { value: 'evasive', label: 'Evasive Maneuvers — protect a Unit until your next turn' },
                { value: 'reactivate', label: 'Full Thrust — reactivate a deactivated Unit' },
                { value: 'dismount', label: 'Dismount — unpilot a Unit onto an adjacent empty Node' },
                { value: 'lightspeed', label: 'Lightspeed — move a Unit along a clear straight line' },
                { value: 'divertpower', label: 'Divert Power — deactivate one Unit, reactivate another' },
                { value: 'collapse', label: 'Black Hole — overload a Node and every Node around it' },
                { value: 'damage', label: 'Strike — deal damage to one enemy Unit' },
                { value: 'overload', label: 'Crash Landing — overload one enemy Unit' },
                { value: 'return_home', label: 'Up, Up, and Away! — send a Unit back to its Home Base' },
              ]}
              className="mt-1"
            />
            {card.effect === 'damage' && (
              <div className="mt-2">
                <label className={LABEL}>Damage</label>
                <input
                  value={card.amount ?? 0}
                  onChange={(e) => setCard({ ...card, amount: e.target.value.replace(/[^0-9]/g, '') })}
                  inputMode="numeric"
                  className={cn(INPUT, 'mt-1 w-20 text-center font-mono tabular-nums')}
                />
              </div>
            )}
          </div>
        )}

        <div className="mt-2">
          <label className={LABEL}>Flavour text</label>
          <input
            value={card.text}
            onChange={(e) => setCard({ ...card, text: e.target.value })}
            placeholder="One line on what it does"
            className={cn(INPUT, 'mt-1')}
          />
        </div>

        <div className="mt-3">
          <label className={LABEL}>Properties</label>
          <div className="mt-1.5 flex max-h-[116px] flex-wrap gap-1.5 overflow-y-auto scrollbar-thin">
            {allProperties().map(({ name: prop }) => (
              <button
                key={prop}
                type="button"
                onClick={() => toggleProp(prop)}
                className={cn(
                  'rounded-full border px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.12em] transition-colors',
                  card.props.includes(prop)
                    ? 'border-primary/60 bg-primary/[0.12] text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {prop}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={addCard}
          className="mt-3 rounded-full border border-primary/40 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary/10"
        >
          Add card
        </button>

        {draft.cards.length > 0 && (
          <ul className="mt-3 divide-y divide-border/40 rounded-lg border border-border/50">
            {draft.cards.map((entry, index) => (
              <li key={`${entry.name}-${index}`} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-[12px] tracking-tight">{entry.name}</p>
                  <p className="truncate font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    {entry.type} &middot; {entry.cost} &middot;{' '}
                    {entry.type === 'Generator' ? `+${entry.bonus || 0}V` : `${entry.amp || 0}/${entry.cap || 0}`}
                    {entry.props?.length ? ` \u00b7 ${entry.props.join(', ')}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeCard(index)}
                  className="shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground hover:text-opponent"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onSave(draft)}
          disabled={busy}
          className="rounded-full bg-primary px-5 py-2 font-heading text-[12px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
        >
          {busy ? 'Saving\u2026' : draft.id ? 'Save set' : 'Publish set'}
        </button>
        {draft.id && (
          <button
            type="button"
            onClick={() => onDelete(draft)}
            disabled={busy}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-opponent/50 hover:text-opponent disabled:opacity-40"
          >
            Delete set
          </button>
        )}
        {error && <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-destructive">{error}</span>}
        {!error && note && (
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary/90">{note}</span>
        )}
      </div>
    </div>
  );
}