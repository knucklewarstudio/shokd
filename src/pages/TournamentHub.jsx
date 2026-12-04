const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { useAuth } from '@/lib/AuthContext';
import AudioManager from '@/components/AudioManager';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';
import { mapById } from '@/game/mapStore';
import { ensureMaps } from '@/game/mapRegistry';
import {
  generateRoundRobinRounds,
  generateSingleEliminationRound,
  generateSwissPairings,
  tournamentStandings,
} from '@/game/tournaments';

const CHAT_PREFIX = 'tournament:';
const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4 sm:p-5';
const LABEL = 'font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground';

function Countdown({ startsAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const target = startsAt ? new Date(startsAt).getTime() : NaN;
  if (!Number.isFinite(target)) return <p className="font-mono text-xs text-muted-foreground">Start time not announced</p>;
  const remaining = target - now;
  if (remaining <= 0) return <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">Tournament start time reached</p>;
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return (
    <div className="grid grid-cols-4 gap-2">
      {[['Days', days], ['Hours', hours], ['Minutes', minutes], ['Seconds', seconds]].map(([label, value]) => (
        <div key={label} className="rounded-xl border border-border/60 bg-background/60 px-2 py-3 text-center">
          <p className="font-display text-2xl tabular-nums">{String(value).padStart(2, '0')}</p>
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
        </div>
      ))}
    </div>
  );
}

function TournamentChat({ tournamentId, user, canPost }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const channelId = CHAT_PREFIX + tournamentId;

  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    db.entities.ChatMessage.filter({ match_id: channelId }, { sort: 'created_date', limit: 80 })
      .then(page => { if (!cancelled) setMessages(page?.items || []); })
      .catch(() => {});
    const unsubscribe = db.entities.ChatMessage.subscribe(event => {
      if (event.type !== 'create' || event.data?.match_id !== channelId) return;
      setMessages(current => current.some(item => item.id === event.data.id) ? current : [...current, event.data].slice(-100));
    });
    return () => { cancelled = true; unsubscribe(); };
  }, [channelId]);

  async function send(event) {
    event.preventDefault();
    const body = draft.trim().slice(0, 240);
    if (!body || sending || !canPost) return;
    setSending(true);
    try {
      const created = await db.entities.ChatMessage.create({
        match_id: channelId,
        author_email: user?.email || '',
        author_name: user?.full_name || user?.email || 'Player',
        body,
      });
      if (created) setMessages(current => current.some(item => item.id === created.id) ? current : [...current, created].slice(-100));
      setDraft('');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={PANEL}>
      <div className="flex items-center justify-between gap-3">
        <div><p className={LABEL}>Tournament channel</p><h2 className="mt-1 font-heading text-lg">Pre-event chat</h2></div>
        <span className="font-mono text-[9px] text-muted-foreground">{messages.length} messages</span>
      </div>
      <div className="scroll-contain mt-4 h-64 space-y-2 overflow-y-auto rounded-xl border border-border/50 bg-background/50 p-3">
        {messages.length === 0 && <p className="font-mono text-[10px] text-muted-foreground">No messages yet. Be the first to greet the field.</p>}
        {messages.map(message => (
          <p key={message.id} className="break-words font-mono text-[10px] leading-relaxed">
            <span className="text-primary/90">{message.author_name || 'Player'}: </span>
            <span className="text-foreground/80">{message.body}</span>
          </p>
        ))}
      </div>
      {canPost ? <form onSubmit={send} className="mt-2 flex gap-2">
        <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={240} placeholder="Message the tournament…" className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 font-mono text-[10px] outline-none focus:border-primary/60" />
        <button disabled={sending || !draft.trim()} className="rounded-lg bg-primary px-4 font-mono text-[9px] uppercase tracking-[0.14em] text-primary-foreground disabled:opacity-50">{sending ? 'Sending' : 'Send'}</button>
      </form> : <p className="mt-2 font-mono text-[9px] text-muted-foreground">Registered entrants can post in this channel.</p>}
    </section>
  );
}

function BracketPreview({ tournament, entries }) {
  const format = tournament.format || 'single_elimination';
  const standings = useMemo(() => tournamentStandings(entries, tournament), [entries, tournament]);
  let pairings = [];
  if (format === 'round_robin') pairings = generateRoundRobinRounds(standings)[0] || [];
  else if (format === 'swiss') pairings = generateSwissPairings(standings, []);
  else if (format === 'single_elimination' || format === 'double_elimination') pairings = generateSingleEliminationRound(standings);

  return (
    <section className={PANEL}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><p className={LABEL}>Competition layout</p><h2 className="mt-1 font-heading text-lg">{format === 'group_points' ? 'Current standings' : 'Bracket preview'}</h2></div>
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{entries.length} registered</span>
      </div>
      {format === 'group_points' ? (
        <div className="mt-3 space-y-2">
          {standings.length ? standings.map((entry, index) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/50 px-3 py-2">
              <div className="flex min-w-0 items-center gap-3"><span className="font-mono text-[10px] text-primary">#{index + 1}</span><span className="truncate text-xs">{entry.display_name || entry.user_email}</span></div>
              <span className="font-mono text-[10px] tabular-nums">{entry.calculated_points} pts</span>
            </div>
          )) : <p className="mt-3 text-xs text-muted-foreground">The standings will appear once players register.</p>}
        </div>
      ) : (
        <>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            {format === 'double_elimination' ? 'Opening winners-bracket pairings. A lower bracket follows after results are recorded.' : format === 'swiss' ? 'Round one is paired by seed. Later rounds use current standings.' : format === 'round_robin' ? 'Opening round of the round-robin schedule.' : 'Seeded opening round. Empty slots represent byes.'}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {pairings.map((pair, index) => (
              <div key={index} className="rounded-xl border border-border/50 bg-background/40 p-3">
                <p className={LABEL}>Match {index + 1}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="truncate">{pair[0]?.display_name || pair[0]?.user_email || 'BYE'}</span><span className="font-mono text-[9px] text-muted-foreground">VS</span><span className="truncate text-right">{pair[1]?.display_name || pair[1]?.user_email || 'BYE'}</span></div>
              </div>
            ))}
            {!pairings.length && <p className="text-xs text-muted-foreground">Pairings will appear as players register.</p>}
          </div>
        </>
      )}
    </section>
  );
}

export default function TournamentHub() {
  const { tournamentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tournament, setTournament] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const refresh = useCallback(() => setRefreshTick((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      await ensureMaps();
      const [event, roster] = await Promise.all([
        db.entities.Tournament.get(tournamentId),
        db.entities.TournamentEntry.filter({ tournament_id: tournamentId }, { sort: 'created_date', limit: 500 }),
      ]);
      if (cancelled) return;
      setTournament(event);
      setEntries(roster?.items || []);
      if (user?.role !== 'admin' && !(roster?.items || []).some(entry => entry.user_email === user?.email)) {
        setError('You are not registered for this tournament.');
      } else setError('');
    }
    load().catch(err => { if (!cancelled) setError(err.message || 'Could not load tournament'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tournamentId, user?.email, user?.role, refreshTick]);

  useEffect(() => {
    const unsubscribe = db.entities.TournamentEntry.subscribe(event => {
      if (event.type === 'create' && event.data?.tournament_id === tournamentId) setEntries(current => current.some(item => item.id === event.data.id) ? current : [...current, event.data]);
      if (event.type === 'delete' && event.data?.tournament_id === tournamentId) setEntries(current => current.filter(item => item.id !== event.data.id));
    });
    return unsubscribe;
  }, [tournamentId]);

  const map = tournament ? mapById(tournament.map || 'open') : null;
  const starts = tournament?.starts_at ? new Date(tournament.starts_at) : null;
  const registered = entries.some(entry => entry.user_email === user?.email);

  if (loading) return <div className="min-h-screen bg-background p-10 text-center font-mono text-xs text-muted-foreground">Loading tournament…</div>;
  if (!tournament) return <div className="min-h-screen bg-background p-10 text-center"><p className="text-sm">Tournament not found.</p><Link className="mt-4 inline-block text-primary" to="/">Return home</Link></div>;
  if (error === 'You are not registered for this tournament.') return <div className="min-h-screen bg-background p-10 text-center"><AudioManager track="tournament" /><p className="text-sm">You are not registered for this tournament.</p><Link className="mt-4 inline-block text-primary" to="/">Return home</Link></div>;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AudioManager track="tournament" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_50%_-15%,hsl(var(--primary)/0.2),transparent_70%)]" />
      <main className="relative mx-auto max-w-6xl space-y-5 px-4 py-7 pt-safe pb-safe sm:px-6">
        <MobileHeader title="Tournament" />
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Shokd · Tournament control</p><h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">{tournament.name}</h1></div>
          <div className="flex gap-2"><button onClick={() => setRefreshTick(value => value + 1)} className="rounded-full border border-border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Refresh</button><Link to="/" className="rounded-full border border-border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Exit hub</Link></div>
        </header>
        <PullToRefresh onRefresh={refresh} className="space-y-5">
        {error && <div className="rounded-xl border border-opponent/40 bg-opponent/5 p-4 text-sm">{error} <button onClick={() => navigate('/')} className="ml-2 underline">Return home</button></div>}
        <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-2xl border border-primary/25 bg-[radial-gradient(ellipse_at_100%_0%,hsl(var(--primary)/0.15),transparent_65%)] p-5 sm:p-7">
            <p className={LABEL}>Tournament begins in</p>
            <div className="mt-4"><Countdown startsAt={tournament.starts_at} /></div>
            <div className="mt-5 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
              <span className="rounded-full border border-border/60 px-3 py-1.5 uppercase">{tournament.status || 'open'}</span>
              <span className="rounded-full border border-border/60 px-3 py-1.5">{starts && !Number.isNaN(starts.getTime()) ? starts.toLocaleString() : 'Start time TBD'}</span>
              <span className="rounded-full border border-border/60 px-3 py-1.5">{entries.length}/{tournament.seats || 8} entrants</span>
            </div>
          </div>
          <div className={PANEL}>
            <p className={LABEL}>Event briefing</p>
            <h2 className="mt-1 font-heading text-lg">Tournament settings</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Format</dt><dd className="text-right">{(tournament.format || 'single_elimination').replaceAll('_', ' ')}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Mode</dt><dd className="text-right">{tournament.mode || 'classic'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Map</dt><dd className="text-right">{map?.name || tournament.map || 'Open'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Board</dt><dd className="text-right">{map?.rows || tournament.size || 9} × {map?.cols || tournament.size || 9}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Players per match</dt><dd className="text-right">{tournament.players || 2}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Prize</dt><dd className="text-right">{Number(tournament.prize_credits) || 0} credits</dd></div>
            </dl>
            {tournament.notes && <p className="mt-4 border-t border-border/50 pt-3 text-[11px] leading-relaxed text-muted-foreground">{tournament.notes}</p>}
            {registered && tournament.status === 'live' && <Link to={`/play?tournament=${tournament.id}`} className="mt-4 inline-flex rounded-full bg-primary px-4 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-primary-foreground">Open tournament lobby</Link>}
          </div>
        </section>
        <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-5">
            <BracketPreview tournament={tournament} entries={entries} />
            <section className={PANEL}>
              <div className="flex items-center justify-between gap-3"><div><p className={LABEL}>Registered field</p><h2 className="mt-1 font-heading text-lg">Entrants</h2></div><span className="font-mono text-[9px] text-muted-foreground">{entries.length} / {tournament.seats || 8}</span></div>
              <div className="mt-3 space-y-1.5">
                {entries.map((entry, index) => <div key={entry.id} className="flex items-center gap-3 rounded-lg border border-border/40 px-3 py-2"><span className="w-6 font-mono text-[10px] text-muted-foreground">{String(index + 1).padStart(2, '0')}</span><span className="min-w-0 flex-1 truncate text-xs">{entry.display_name || entry.user_email}</span>{entry.user_email === user?.email && <span className="font-mono text-[8px] uppercase text-primary">You</span>}</div>)}
                {!entries.length && <p className="text-xs text-muted-foreground">No entrants yet.</p>}
              </div>
            </section>
          </div>
          <TournamentChat tournamentId={tournamentId} user={user} canPost={registered || user?.role === 'admin'} />
        </div>
        </PullToRefresh>
      </main>
    </div>
  );
}