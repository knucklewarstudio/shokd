const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from 'react';
import {
  ENGINE_BEHAVIOURS, PROPERTY_EFFECTS, PROPERTY_TARGETS, PROPERTY_TRIGGERS,
  validatePropertyMechanic,
} from '@/game/properties';

import SelectField from '@/components/ui/select-field';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const INPUT = 'w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-heading text-[12px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60';
const LABEL = 'block font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground';

export default function PropertyEditor({ record, busy, error, note, onSave, onDelete, onCancel }) {
  const [parseNote, setParseNote] = useState('');
  const [translating, setTranslating] = useState(false);
  const [draft, setDraft] = useState(() => ({
    id: record?.id || null, name: record?.name || '', text: record?.text || '',
    behaviour: record?.behaviour || 'none', trigger: record?.trigger || '',
    effect: record?.effect || '', amount: record?.amount ?? 1,
    target: record?.target || '', is_active: record?.is_active !== false,
  }));
  const mechanicEnabled = !!(draft.trigger || draft.effect || draft.target);
  const effectOptions = PROPERTY_EFFECTS.find((entry) => entry.value === draft.effect)?.targets || [];
  const mechanicError = mechanicEnabled ? validatePropertyMechanic(draft) : '';

  async function translateRules() {
    const rulesText = draft.text.trim();
    if (!rulesText) {
      setParseNote('Enter rules text before asking the AI translator.');
      return;
    }
    setTranslating(true);
    setParseNote('');
    try {
      const response = await db.functions.invoke('translatePropertyRules', { rulesText });
      const result = response?.data?.suggestion || response?.suggestion || response?.data || response;
      if (result?.status === 'supported') {
        const mechanic = {
          trigger: result.trigger,
          effect: result.effect,
          amount: Number(result.amount),
          target: result.target,
        };
        const validationError = validatePropertyMechanic(mechanic);
        if (validationError) {
          setParseNote(`AI suggestion failed local validation: ${validationError}`);
          return;
        }
        setDraft((current) => ({ ...current, ...mechanic }));
        setParseNote(`Suggested: ${result.explanation || 'Supported mechanic found.'} Review the fields before saving.`);
      } else if (result?.status === 'unsupported' || result?.status === 'needs_clarification') {
        const detail = result.explanation || 'The rule could not be mapped to a supported mechanic.';
        const question = result.clarification ? ` Question: ${result.clarification}` : '';
        setParseNote(`Not translated: ${detail}${question}`);
      } else {
        throw new Error(result?.error || 'The translator returned an unexpected response.');
      }
    } catch (err) {
      const message = err?.response?.data?.error || err?.message || 'AI translation failed.';
      setParseNote(message);
    } finally {
      setTranslating(false);
    }
  }

  return (
    <div className={PANEL}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-primary/80">{draft.id ? 'Edit property' : 'New property'}</p>
        <button type="button" onClick={onCancel} className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground">Close</button>
      </div>
      <div className="mt-3 space-y-3">
        <div><label className={LABEL}>Property name</label><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Overcharge" className={cn(INPUT, 'mt-1')} /></div>
        <div>
          <label className={LABEL}>Rules text</label>
          <textarea value={draft.text} onChange={(e) => { setDraft({ ...draft, text: e.target.value }); setParseNote(''); }} rows={3} placeholder="Whenever this Unit attacks, its owner gains 1 Voltage." className={cn(INPUT, 'mt-1 resize-y font-body text-[12.5px] leading-relaxed')} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={translateRules} disabled={translating || !draft.text.trim()} className="rounded-full border border-primary/40 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50">
              {translating ? 'Translating…' : 'AI translate rules'}
            </button>
            <span className="text-[10px] text-muted-foreground">AI suggestions are limited to supported game mechanics and must be reviewed.</span>
          </div>
          {parseNote && <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{parseNote}</p>}
        </div>
        <div>
          <label className={LABEL}>Existing engine behaviour (optional)</label>
          <SelectField
            value={draft.behaviour}
            onChange={(value) => setDraft({ ...draft, behaviour: value })}
            options={[
              { value: 'none', label: 'No existing behaviour' },
              ...ENGINE_BEHAVIOURS.map((entry) => ({ value: entry, label: entry })),
            ]}
            className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em]"
          />
        </div>
        <div className="rounded-xl border border-border/70 p-3">
          <p className={LABEL}>Custom mechanic builder</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Define one supported trigger and effect. These mechanics execute in matches; unsupported rule text remains descriptive only.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className={LABEL}>Trigger</label><SelectField value={draft.trigger} onChange={(value) => setDraft({ ...draft, trigger: value, target: '' })} options={[{ value: '', label: 'No custom trigger' }, ...PROPERTY_TRIGGERS]} className="mt-1" /></div>
            <div><label className={LABEL}>Effect</label><SelectField value={draft.effect} onChange={(value) => { const next = PROPERTY_EFFECTS.find((x) => x.value === value); setDraft({ ...draft, effect: value, target: next?.targets?.[0] || '' }); }} options={[{ value: '', label: 'Choose effect' }, ...PROPERTY_EFFECTS]} className="mt-1" /></div>
            <div><label className={LABEL}>Target</label><SelectField value={draft.target} onChange={(value) => setDraft({ ...draft, target: value })} options={[{ value: '', label: 'Choose target' }, ...PROPERTY_TARGETS.filter((entry) => effectOptions.includes(entry.value))]} className="mt-1" /></div>
            <div><label className={LABEL}>Amount (1–5)</label><input type="number" min="1" max="5" step="1" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className={cn(INPUT, 'mt-1')} /></div>
          </div>
          {mechanicError && <p className="mt-2 text-[11px] text-destructive">{mechanicError}</p>}
          {!mechanicEnabled && <p className="mt-2 text-[11px] text-muted-foreground">Leave these fields blank to use only an existing behaviour or rules text.</p>}
        </div>
        <button type="button" onClick={() => setDraft({ ...draft, is_active: !draft.is_active })} className={cn('w-full rounded-lg border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em]', draft.is_active ? 'border-primary/50 bg-primary/[0.09] text-primary' : 'border-border text-muted-foreground')}>{draft.is_active ? 'Available to cards' : 'Hidden'}</button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => onSave(draft)} disabled={busy || translating || !!mechanicError} className="rounded-full bg-primary px-5 py-2 font-heading text-[12px] font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50">{busy ? 'Saving…' : draft.id ? 'Save property' : 'Create property'}</button>
        {draft.id && <button type="button" onClick={() => onDelete(draft)} disabled={busy || translating} className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:border-opponent/50 hover:text-opponent disabled:opacity-40">Delete</button>}
        {error && <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-destructive">{error}</span>}
        {!error && note && <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary/90">{note}</span>}
      </div>
    </div>
  );
}