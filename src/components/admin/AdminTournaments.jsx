import supabase from '@/api/supabaseClient';
import { useEffect, useMemo, useState } from 'react';

import SelectField from '@/components/ui/select-field';
import { cn } from '@/lib/utils';
import { TOURNAMENT_FORMATS, scoreTournamentEntry, distributeTournamentGroups, tournamentStandings } from '@/game/tournaments';
import { ensureMaps, allMaps } from '@/game/mapRegistry';
import { MODES, BOARD_SIZES, ASSASSIN_COUNTS, FFA_COUNTS } from '@/game/modes';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const INPUT = 'w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-[11.5px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60';
const LABEL = 'block font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground';
const TOURNAMENT_MODES = MODES.filter(mode => ['classic', 'control', 'teams', 'assassins', 'ffa'].includes(mode.id));
const STATUSES = ['draft', 'open', 'live', 'finished'];
const DEFAULT_POINTS = JSON.stringify({ 1: 10, 2: 7, 3: 5, 4: 3, 5: 2, 6: 1 });

function toLocalDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}
const BLANK = {
  id: null, name: '', mode: 'classic', format: 'single_elimination', status: 'draft',
  starts_at: '', seats: 8, prize_credits: 500, notes: '', group_count: 4,
  advance_per_group: 2, points_per_kill: 1, placement_points: DEFAULT_POINTS,
  map: 'open', size: 9, players: 2,
};

export default function AdminTournaments() {
  const [rows, setRows] = useState([]);
  const [maps, setMaps] = useState(() => allMaps());
  const [draft, setDraft] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [entries, setEntries] = useState([]);
  const [entryDrafts, setEntryDrafts] = useState({});
  const [entriesLoading, setEntriesLoading] = useState(false);

  async function reload() {
    const { data, error } = await supabase.from('tournaments').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    setRows(data || []);
  }

  async function loadEntries(tournament) {
    setSelected(tournament);
    setEntriesLoading(true);
    try {
      const { data, error } = await supabase.from('tournament_entries').select('*').eq('tournament_id', tournament.id).order('display_name', { ascending: true }).limit(500);
      if (error) throw error;
      const list = data || [];
      setEntries(list);
      setEntryDrafts(Object.fromEntries(list.map(entry => [entry.id, {
        group_id: entry.group_id || '', kills: Number(entry.kills) || 0, placement: Number(entry.placement) || 0,
      }])));
    } catch (err) { setNote(err.message || 'Could not load tournament entries'); }
    finally { setEntriesLoading(false); }
  }

  useEffect(() => {
    ensureMaps().then(() => setMaps(allMaps()));
    reload().catch(() => setNote('Could not load tournaments')).finally(() => setLoading(false));
  }, []);

  function edit(row) {
    setDraft({ ...BLANK, ...row, mode: row.format === 'group_points' ? 'ffa' : row.mode || 'classic', starts_at: toLocalDateTime(row.starts_at), placement_points: typeof row.placement_points === 'string' ? row.placement_points : JSON.stringify(row.placement_points || JSON.parse(DEFAULT_POINTS)), map: row.map || 'open', size: Number(row.size) || 9, players: Number(row.players) || (row.mode === 'classic' || row.mode === 'control' ? 2 : 4) });
  }

  async function save() {
    if (!draft.name.trim()) { setNote('Name the tournament first'); return; }
    let placementPoints;
    try {
      placementPoints = typeof draft.placement_points === 'string' ? JSON.parse(draft.placement_points || DEFAULT_POINTS) : draft.placement_points;
      if (!placementPoints || typeof placementPoints !== 'object' || Array.isArray(placementPoints)) throw new Error();
    } catch {
      setNote('Placement points must be valid JSON object data');
      return;
    }
    setBusy(true); setNote('');
    try {
      const payload = {
        name: draft.name.trim(), mode: draft.format === 'group_points' ? 'ffa' : draft.mode, format: draft.format, status: draft.status,
        starts_at: draft.starts_at ? new Date(draft.starts_at).toISOString() : null, seats: Math.max(2, Number(draft.seats) || 2),
        prize_credits: Math.max(0, Number(draft.prize_credits) || 0), notes: draft.notes,
        group_count: Math.max(1, Math.min(26, Number(draft.group_count) || 1)),
        advance_per_group: Math.max(1, Number(draft.advance_per_group) || 1),
        points_per_kill: Math.max(0, Number(draft.points_per_kill) || 0),
        placement_points: placementPoints,
        map: draft.map || 'open',
        size: Math.max(7, Math.min(13, Number(draft.size) || 9)),
        players: draft.mode === 'assassins' ? Math.max(3, Math.min(6, Number(draft.players) || 4)) : draft.mode === 'ffa' ? Math.max(2, Math.min(4, Number(draft.players) || 4)) : draft.mode === 'teams' ? 4 : 2,
      };
      const result = draft.id ? await supabase.from('tournaments').update(payload).eq('id', draft.id) : await supabase.from('tournaments').insert(payload);
      if (result.error) throw result.error;
      await reload(); setDraft(BLANK); setNote(`${payload.name} saved`);
    } catch (err) { setNote(err.message || 'Could not save that tournament'); }
    finally { setBusy(false); }
  }

  async function remove(row) {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('tournaments').delete().eq('id', row.id);
      if (error) throw error;
      await reload();
      if (selected?.id === row.id) setSelected(null);
      setNote(`${row.name} deleted`);
    }
    catch (err) { setNote(err.message || 'Could not delete that tournament'); }
    finally { setBusy(false); }
  }

  async function setStatus(row, status) {
    try {
      const { error } = await supabase.from('tournaments').update({ status }).eq('id', row.id);
      if (error) throw error;
      setRows(list => list.map(entry => entry.id === row.id ? { ...entry, status } : entry));
      if (selected?.id === row.id) setSelected({ ...selected, status });
    } catch (err) { setNote(err.message || 'Could not change the status'); }
  }

  async function distributeGroups() {
    if (!selected || !entries.length) return;
    const groups = distributeTournamentGroups(entries, selected.group_count || 4);
    setBusy(true);
    try {
      const updates = groups.flatMap(group => group.entries.map(entry => ({
        id: entry.id, group_id: group.id, group_name: group.name,
      })));
      await Promise.all(updates.map(async update => {
        const { error } = await supabase.from('tournament_entries').update({ group_id: update.group_id, group_name: update.group_name }).eq('id', update.id);
        if (error) throw error;
      }));
      await loadEntries(selected);
      setNote('Players distributed into groups');
    } catch (err) { setNote(err.message || 'Could not assign groups'); }
    finally { setBusy(false); }
  }

  async function saveEntry(entry) {
    const values = entryDrafts[entry.id] || {};
    const kills = Math.max(0, Math.floor(Number(values.kills) || 0));
    const placement = Math.max(0, Math.floor(Number(values.placement) || 0));
    const points = scoreTournamentEntry({ kills, placement }, selected);
    setBusy(true);
    try {
      const { error } = await supabase.from('tournament_entries').update({
        group_id: values.group_id || null,
        group_name: values.group_id ? String.fromCharCode(65 + Math.max(0, Number(values.group_id.replace('group-', '')) - 1)) : null,
        kills, placement, points,
      }).eq('id', entry.id);
      if (error) throw error;
      await loadEntries(selected);
      setNote(`${entry.display_name || entry.user_email}: ${points} points saved`);
    } catch (err) { setNote(err.message || 'Could not save player score'); }
    finally { setBusy(false); }
  }

  const standings = useMemo(() => tournamentStandings(entries, selected || {}), [entries, selected]);
  const selectedMap = maps.find(map => map.id === draft.map) || maps[0];
  const grouped = useMemo(() => {
    const map = new Map();
    standings.forEach(entry => {
      const key = entry.group_id || 'unassigned';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    });
    return [...map.entries()];
  }, [standings]);

  return (
    <div className="space-y-3">
      <div className={PANEL}>
        <div className="flex items-center justify-between">
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-primary/80">{draft.id ? 'Edit tournament' : 'New tournament'}</p>
          {draft.id && <button type="button" onClick={() => setDraft(BLANK)} className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Cancel</button>}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className={LABEL}>Name</label><input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Friday Night Turbine" className={cn(INPUT, 'mt-1')} /></div>
          <div><label className={LABEL}>Game mode</label><SelectField value={draft.format === 'group_points' ? 'ffa' : draft.mode} disabled={draft.format === 'group_points'} onChange={value => setDraft({ ...draft, mode: value, players: value === 'assassins' ? 4 : value === 'ffa' ? 4 : value === 'teams' ? 4 : 2 })} options={TOURNAMENT_MODES.map(mode => ({ value: mode.id, label: mode.name }))} className="mt-1" />{draft.format === 'group_points' && <p className="mt-1 text-[9px] text-muted-foreground">Locked to Free-for-all for kill and placement scoring.</p>}</div>
          <div><label className={LABEL}>Tournament format</label><SelectField value={draft.format} onChange={value => setDraft({ ...draft, format: value, mode: value === 'group_points' ? 'ffa' : draft.mode })} options={TOURNAMENT_FORMATS.map(format => ({ value: format.value, label: format.label }))} className="mt-1" /></div>
          <div><label className={LABEL}>Status</label><SelectField value={draft.status} onChange={value => setDraft({ ...draft, status: value })} options={STATUSES.map(status => ({ value: status, label: status }))} className="mt-1" /></div>
          <div><label className={LABEL}>Starts</label><input type="datetime-local" value={draft.starts_at} onChange={e => setDraft({ ...draft, starts_at: e.target.value })} className={cn(INPUT, 'mt-1')} /></div>
          <div><label className={LABEL}>Tournament map</label><SelectField value={draft.map} onChange={value => setDraft({ ...draft, map: value })} options={maps.map(map => ({ value: map.id, label: `${map.name}${map.rows && map.cols ? ` · ${map.rows}×${map.cols}` : ''}` }))} className="mt-1" /></div>
          <div><label className={LABEL}>Board size</label><SelectField value={String(draft.size)} disabled={!!(selectedMap?.rows && selectedMap?.cols)} onChange={value => setDraft({ ...draft, size: Number(value) })} options={BOARD_SIZES.map(size => ({ value: String(size), label: `${size}×${size}` }))} className="mt-1" />{selectedMap?.rows && selectedMap?.cols && <p className="mt-1 text-[9px] text-muted-foreground">Map dimensions are fixed at {selectedMap.rows}×{selectedMap.cols}.</p>}</div>
          <div><label className={LABEL}>Players per match</label><SelectField value={String(draft.players)} onChange={value => setDraft({ ...draft, players: Number(value) })} options={(draft.mode === 'assassins' ? ASSASSIN_COUNTS : draft.mode === 'ffa' ? FFA_COUNTS : [draft.mode === 'teams' ? 4 : 2]).map(count => ({ value: String(count), label: `${count} players` }))} className="mt-1" />{draft.format === 'group_points' && <p className="mt-1 text-[9px] text-muted-foreground">Group-points tournaments use Free-for-all matches.</p>}</div>
          <div className="grid grid-cols-2 gap-3"><div><label className={LABEL}>Seats</label><input value={draft.seats} onChange={e => setDraft({ ...draft, seats: e.target.value.replace(/[^0-9]/g, '') })} className={cn(INPUT, 'mt-1 text-center')} /></div><div><label className={LABEL}>Prize credits</label><input value={draft.prize_credits} onChange={e => setDraft({ ...draft, prize_credits: e.target.value.replace(/[^0-9]/g, '') })} className={cn(INPUT, 'mt-1 text-center')} /></div></div>
          {draft.format === 'group_points' && <>
            <div><label className={LABEL}>Number of groups</label><input type="number" min="1" max="26" value={draft.group_count} onChange={e => setDraft({ ...draft, group_count: e.target.value })} className={cn(INPUT, 'mt-1')} /></div>
            <div><label className={LABEL}>Advance per group</label><input type="number" min="1" value={draft.advance_per_group} onChange={e => setDraft({ ...draft, advance_per_group: e.target.value })} className={cn(INPUT, 'mt-1')} /></div>
            <div><label className={LABEL}>Points per kill</label><input type="number" min="0" step="0.5" value={draft.points_per_kill} onChange={e => setDraft({ ...draft, points_per_kill: e.target.value })} className={cn(INPUT, 'mt-1')} /></div>
            <div><label className={LABEL}>Placement points (JSON)</label><input value={draft.placement_points} onChange={e => setDraft({ ...draft, placement_points: e.target.value })} className={cn(INPUT, 'mt-1')} placeholder='{"1":10,"2":7,"3":5}' /></div>
          </>}
          <div className="sm:col-span-2"><label className={LABEL}>Notes</label><input value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} placeholder="Deck rules, check-in time, anything players need" className={cn(INPUT, 'mt-1')} /></div>
        </div>
        <div className="mt-3 flex items-center gap-3"><button type="button" onClick={save} disabled={busy} className="rounded-full bg-primary px-5 py-2 font-heading text-[12px] font-medium text-primary-foreground disabled:opacity-50">{busy ? 'Saving…' : draft.id ? 'Save changes' : 'Create tournament'}</button>{note && <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{note}</span>}</div>
      </div>

      <div className={PANEL}>
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">{rows.length} tournament{rows.length === 1 ? '' : 's'}</p>
        {loading ? <p className="py-4 text-center font-mono text-[10px] text-muted-foreground">Loading…</p> : <ul className="mt-2">{rows.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 py-2.5 first:border-t-0">
          <button type="button" onClick={() => loadEntries(row)} className="min-w-0 text-left"><p className="truncate font-heading text-[12.5px] font-medium">{row.name}</p><p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{TOURNAMENT_MODES.find(mode => mode.id === row.mode)?.name || row.mode} · {row.map || 'open'} · {row.format || 'single_elimination'} · {row.seats || 2} seats · {row.prize_credits || 0} credits</p></button>
          <div className="flex items-center gap-1.5"><SelectField value={row.status || 'draft'} onChange={value => setStatus(row, value)} options={STATUSES.map(status => ({ value: status, label: status }))} className="h-8 w-auto min-w-[92px] px-2 font-mono text-[9px] uppercase" /><button type="button" onClick={() => edit(row)} className="rounded-full border border-border px-2.5 py-1 font-mono text-[9px]">Edit</button><button type="button" onClick={() => remove(row)} className="rounded-full border border-border px-2.5 py-1 font-mono text-[9px]">Delete</button></div>
        </li>)}</ul>}
      </div>

      {selected && <div className={PANEL}>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary/80">Tournament control</p><h3 className="font-heading text-lg">{selected.name}</h3></div><button type="button" onClick={() => setSelected(null)} className="font-mono text-[9px] uppercase text-muted-foreground">Close</button></div>
        {selected.format === 'group_points' ? <>
          <p className="mt-1 text-[11px] text-muted-foreground">Group matches use Free-for-all. Each opponent Home Base elimination counts as a kill; finishing placement is calculated from elimination order. Points = kills × points-per-kill + placement points. Ties break on kills, then placement.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" disabled={busy || !entries.length} onClick={distributeGroups} className="rounded-full border border-primary/40 px-3 py-2 font-mono text-[9px] uppercase text-primary disabled:opacity-40">Auto-assign groups</button><span className="font-mono text-[9px] text-muted-foreground">{entries.length} registered players</span></div>
          {entriesLoading ? <p className="py-4 text-center text-xs text-muted-foreground">Loading entries…</p> : !entries.length ? <p className="py-4 text-center text-xs text-muted-foreground">No registered players yet.</p> : <>
            <div className="mt-4 space-y-4">{grouped.map(([groupId, members]) => <section key={groupId}><h4 className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-primary">{members[0]?.group_name || (groupId === 'unassigned' ? 'Unassigned' : groupId)}</h4><div className="space-y-2">{members.map((entry, index) => { const values = entryDrafts[entry.id] || {}; return <div key={entry.id} className="grid grid-cols-[minmax(0,1fr)_64px_64px_64px_auto] items-center gap-2 border-t border-border/40 pt-2"><div className="min-w-0"><p className="truncate text-[11px] font-medium">{index + 1}. {entry.display_name || entry.user_email}</p><p className="font-mono text-[9px] text-muted-foreground">{entry.points || 0} pts · {entry.kills || 0} kills</p></div><input aria-label="Kills" title="Kills" type="number" min="0" value={values.kills ?? 0} onChange={e => setEntryDrafts(current => ({ ...current, [entry.id]: { ...values, kills: e.target.value } }))} className={cn(INPUT, 'px-1 text-center')} /><input aria-label="Placement" title="Placement (1 is first)" type="number" min="0" value={values.placement ?? 0} onChange={e => setEntryDrafts(current => ({ ...current, [entry.id]: { ...values, placement: e.target.value } }))} className={cn(INPUT, 'px-1 text-center')} /><SelectField aria-label="Group" value={values.group_id || ''} onChange={value => setEntryDrafts(current => ({ ...current, [entry.id]: { ...values, group_id: value } }))} options={[{ value: '', label: '—' }, ...Array.from({ length: selected.group_count || 4 }, (_, i) => ({ value: `group-${i + 1}`, label: `Group ${String.fromCharCode(65 + i)}` }))]} className="h-9 px-1 font-mono text-[10px]" /><button type="button" disabled={busy} onClick={() => saveEntry(entry)} className="rounded-full border border-border px-2 py-1 font-mono text-[9px]">Save</button></div>; })}</div></section>)}</div>
            <div className="mt-4 rounded-xl border border-border/50 p-3"><p className="mb-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Advancement snapshot · top {selected.advance_per_group || 2} per group</p>{grouped.filter(([id]) => id !== 'unassigned').map(([id, members]) => <p key={id} className="text-[10px] text-muted-foreground">{members[0]?.group_name || id}: {tournamentStandings(members, selected).slice(0, selected.advance_per_group || 2).map(e => e.display_name || e.user_email).join(', ') || '—'}</p>)}</div>
          </>}
        </> : <p className="mt-2 text-[11px] text-muted-foreground">Format selected: {TOURNAMENT_FORMATS.find(f => f.value === selected.format)?.label || selected.format}. This format is saved on the tournament. Pairing/bracket progression is not yet connected to match scheduling; group scoring and standings are available for Group points tournaments.</p>}
      </div>}
    </div>
  );
}