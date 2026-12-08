import { supabase } from '@/api/supabaseClient';
import supabaseOnlineMatch from '@/game/supabaseOnlineMatch';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import SelectField from '@/components/ui/select-field';
import {
  LOBBY_FORMATS,
  addSpectator,
  allPlayersReady,
  readyCount,
  readyForSide,
  setPlayerReady,
  buildOnlineGame,
  createLobby,
  findLobby,
  isFull,
  openSeat,
  addBotToLobby,
  removeBotFromLobby,
  joinSeat,
  leaveLobby,
  modeOf,
  parseState,
  saveMatchState,
  seatsFilled,
  sideForSeat,
  sidesOfMatch,
} from '@/game/online';
import SeatList from '@/components/game/SeatList';
import LobbyInvitePanel from '@/components/game/LobbyInvitePanel';
import ColorPicker from '@/components/game/ColorPicker';
import { ASSASSIN_COUNTS, FFA_COUNTS, MODES } from '@/game/modes';
import { mapById } from '@/game/mapStore';
import { ensureMaps } from '@/game/mapRegistry';
import { cn } from '@/lib/utils';

const CHIP = 'rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em]';
const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5 sm:p-6';
const LABEL = 'font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground';

const FORMAT_HINT = { duel: 'Two seats', teams: 'Four seats', assassins: '3\u20136 hunters', ffa: '2\u20134 colours' };

function MetaRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border/40 py-2 first:border-t-0 first:pt-0">
      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
      <span className="truncate font-heading text-[12px] tracking-tight">{value}</span>
    </div>
  );
}

export default function OnlineLobby({
  user,
  deckList,
  scenario,
  variant = 'classic',
  players = 4,
  map = 'open',
  initialCode = '',
  initialTournamentId = '',
  onEnter,
  onCancel,
}) {
  const [phase, setPhase] = useState('choose');
  const [format, setFormat] = useState(
    variant === 'ffa'
      ? 'ffa'
      : variant === 'teams'
        ? 'teams'
        : variant === 'assassins'
          ? 'assassins'
          : 'duel'
  );
  const [seats, setSeats] = useState(
    (variant === 'ffa' ? FFA_COUNTS : ASSASSIN_COUNTS).includes(players) ? players : 4
  );
  const [record, setRecord] = useState(null);
  const [spectator, setSpectator] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tournaments, setTournaments] = useState([]);
  const [tournamentId, setTournamentId] = useState('');
  const enteredRef = useRef(false);
  const onEnterRef = useRef(onEnter);

  useEffect(() => {
    onEnterRef.current = onEnter;
  }, [onEnter]);

  const matchId = record?.id;

  useEffect(() => {
    if (!user?.email) return;
    let cancelled = false;
    async function loadTournaments() {
      await ensureMaps();
      const { data: joined, error: entriesError } = await supabase
        .from('tournament_entries').select('tournament_id')
        .eq('user_email', user.email.toLowerCase()).limit(100);
      if (entriesError) throw entriesError;
      const ids = [...new Set((joined || []).map((entry) => entry.tournament_id).filter(Boolean))];
      let available = [];
      if (ids.length) {
        const { data, error } = await supabase.from('tournaments').select('*')
          .in('id', ids).in('status', ['open', 'live']);
        if (error) throw error;
        available = data || [];
      }
      if (!cancelled) {
        setTournaments(available);
        if (initialTournamentId) {
          const initialTournament = available.find(item => item.id === initialTournamentId);
          if (initialTournament) {
            setTournamentId(initialTournamentId);
            setFormat(initialTournament.format === 'group_points' ? 'ffa' : ['teams', 'assassins', 'ffa'].includes(initialTournament.mode) ? initialTournament.mode : 'duel');
          }
        }
      }
    }
    loadTournaments().catch(() => {});
    return () => { cancelled = true; };
  }, [user?.email, initialTournamentId]);
  const hosted = !!record && record.host_email === user?.email;
  const selectedTournament = tournaments.find(item => item.id === tournamentId);
  const tournamentMode = selectedTournament?.format === 'group_points' ? MODES.find(item => item.id === 'ffa') : MODES.find(item => item.id === selectedTournament?.mode) || MODES[0];
  const recordMap = record ? mapById(record.map || 'open') : null;

  // Poll the authenticated match projection; raw match rows are never exposed to clients.
  useEffect(() => {
    if (!matchId) return undefined;
    let cancelled = false;

    const consider = async (rec) => {
      if (cancelled || !rec) return;
      setRecord(rec);
      const saved = parseState(rec.game_state);
      if (saved && ['active', 'finished'].includes(rec.status)) {
        if (enteredRef.current) return;
        enteredRef.current = true;
        onEnterRef.current({
          match: { ...rec, __supabase: true, __supabaseSide: sideForSeat(rec, user?.email) },
          state: saved,
        });
        return;
      }
      if (hosted && allPlayersReady(rec) && rec.status === 'waiting' && !enteredRef.current) {
        try {
          const initialState = buildOnlineGame(rec);
          const started = await supabaseOnlineMatch.startMatch(rec.id, initialState);
          const state = parseState(started.game_state);
          if (!cancelled && state) {
            enteredRef.current = true;
            onEnterRef.current({
              match: { ...started, __supabase: true, __supabaseSide: 'player' },
              state,
            });
          }
        } catch (error) {
          if (!cancelled) setError(error.message || 'Could not start the match.');
        }
      }
    };

    const refresh = () => supabaseOnlineMatch.getMatchState(matchId).then(consider).catch((err) => {
      if (!cancelled) setError(err.message || 'Could not refresh the lobby.');
    });
    refresh();
    const timer = window.setInterval(refresh, 1600);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [matchId, hosted, user?.email]);

  const joinByCode = useCallback(
    async (rawCode) => {
      if (!user?.email) {
        setError('Sign in to join a lobby');
        return;
      }
      const clean = (rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length < 4) {
        setError('Enter the 5-character lobby code');
        return;
      }
      setBusy(true);
      setError('');
      try {
        const found = await findLobby(clean);
        if (!found) {
          setError('No lobby with that code. Check it and try again.');
          return;
        }

        const seated = sideForSeat(found, user.email);
        if (seated) {
          const current = await supabaseOnlineMatch.getMatchState(found.id);
          setSpectator(false);
          setRecord(current);
          setPhase('waiting');
          return;
        }

        if (found.status === 'waiting') {
          const joined = await joinSeat(found, { user, deckList });
          if (sideForSeat(joined, user.email)) {
            setSpectator(false);
            setRecord(joined);
            setPhase('waiting');
            return;
          }
        }

        // Every seat is taken or the match is under way: watch from the sidelines.
        const watching = await addSpectator(found, user);
        setSpectator(!sideForSeat(watching, user.email));
        setRecord(watching || found);
        setPhase('waiting');
      } catch (err) {
        setError(err.message || 'Could not join that lobby');
      } finally {
        setBusy(false);
      }
    },
    [user, deckList]
  );

  // Arriving from the open-games list: take a seat straight away.
  useEffect(() => {
    if (!initialCode || enteredRef.current) return;
    setInputCode(initialCode.toUpperCase());
    joinByCode(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  async function handleCreate() {
    setBusy(true);
    setError('');
    try {
      const tournament = selectedTournament;
      const created = await createLobby({
        user,
        deckList,
        mode: tournamentId ? (['teams', 'assassins', 'ffa'].includes(tournamentMode.id) ? tournamentMode.id : 'duel') : format,
        players: tournamentId ? (tournamentMode.id === 'teams' ? 4 : tournamentMode.id === 'classic' || tournamentMode.id === 'control' ? 2 : Number(tournament?.players) || 4) : seats,
        scenario: tournamentId ? 'standard' : scenario,
        map: tournament?.map || map,
        size: Number(tournament?.size) || 9,
        variant: tournamentId ? tournamentMode.id : format === 'assassins' ? 'assassins' : format === 'ffa' ? 'ffa' : variant === 'control' ? 'control' : 'classic',
        tournamentId,
      });
      setSpectator(false);
      setRecord(created);
      setPhase('waiting');
    } catch (err) {
      setError(err.message || 'Could not open a lobby');
    } finally {
      setBusy(false);
    }
  }

  function handleJoin(e) {
    e.preventDefault();
    joinByCode(inputCode);
  }

  async function handleAddBot() {
    if (!record || !hosted) return;
    setBusy(true);
    setError('');
    try {
      const updated = await addBotToLobby(record, user);
      setRecord(updated || record);
    } catch (err) {
      setError(err.message || 'Could not add bot');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveBot(side) {
    setBusy(true);
    try {
      const updated = await removeBotFromLobby(record, user, side);
      setRecord(updated || record);
    } catch (err) {
      setError(err.message || 'Could not remove bot');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (record) await leaveLobby(record, user).catch(() => {});
    onCancel();
  }

  function copyCode() {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(record.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  const formatLabel = LOBBY_FORMATS[record ? modeOf(record) : format];
  const totalSeats = record
    ? sidesOfMatch(record).length
    : format === 'teams'
      ? 4
      : format === 'assassins' || format === 'ffa'
        ? seats
        : 2;
  const mySide = record ? sideForSeat(record, user?.email) : null;
  const filled = record ? seatsFilled(record) : 0;
  const waitingTitle = spectator
    ? 'Watching this lobby'
    : hosted
      ? isFull(record)
        ? 'Waiting for everyone to ready'
        : 'Waiting for players'
      : 'You are seated';

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Online play</p>
          <button
            type="button"
            onClick={phase === 'waiting' ? handleLeave : onCancel}
            className={cn(CHIP, 'text-muted-foreground hover:text-foreground')}
          >
            {phase === 'waiting' ? 'Leave' : 'Back'}
          </button>
        </div>

        {phase === 'choose' && (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">Open a lobby</h1>
            <p className="mt-2 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
              Every player brings the deck saved on their own account. Share the code, or take a seat in a lobby
              that is already waiting.
            </p>

            <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
              <div className={CARD}>
                <p className={LABEL}>Format</p>
                {tournaments.length > 0 && (
                  <div className="mt-2">
                    <label className={LABEL}>Tournament queue (optional)</label>
                    <SelectField
                      value={tournamentId}
                      onChange={(value) => { setTournamentId(value); if (value) setFormat('ffa'); }}
                      options={[
                        { value: '', label: 'Casual match' },
                        ...tournaments.map((item) => ({
                          value: item.id,
                          label: `${item.name} · ${item.format === 'group_points' ? 'Group points' : 'Tournament'}`,
                        })),
                      ]}
                      className="mt-1 h-10 text-[11px]"
                    />
                    {tournamentId && <p className="mt-1 text-[10px] text-muted-foreground">Assigned settings: {mapById(selectedTournament?.map || map).name} · {tournamentMode.name} · {tournamentMode.id === 'teams' ? 4 : tournamentMode.id === 'classic' || tournamentMode.id === 'control' ? 2 : selectedTournament?.players || 4} players.</p>}
                  </div>
                )}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {Object.entries(LOBBY_FORMATS).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      disabled={!!tournamentId}
                      onClick={() => {
                        setFormat(id);
                        const counts = id === 'ffa' ? FFA_COUNTS : ASSASSIN_COUNTS;
                        if (!counts.includes(seats)) setSeats(4);
                      }}
                      className={cn(
                        'rounded-xl border px-3 py-2.5 text-left transition-colors',
                        format === id
                          ? 'border-primary/60 bg-primary/[0.08] text-foreground'
                          : 'border-border/60 text-muted-foreground hover:border-foreground/30',
                        tournamentId && 'cursor-not-allowed opacity-50'
                      )}
                    >
                      <span className="block font-heading text-[12px] font-medium tracking-tight">{label}</span>
                      <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">
                        {FORMAT_HINT[id]}
                      </span>
                    </button>
                  ))}
                </div>

                {(format === 'assassins' || format === 'ffa') && (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                      {format === 'ffa' ? 'Seats at the table' : 'Hunters seated'}
                    </span>
                    <div className="flex gap-1.5">
                      {(format === 'ffa' ? FFA_COUNTS : ASSASSIN_COUNTS).map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setSeats(count)}
                          className={cn(
                            'h-7 w-7 rounded-full border font-mono text-[10px] transition-colors',
                            seats === count
                              ? 'border-primary/60 bg-primary/[0.12] text-primary'
                              : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                          )}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={busy}
                  className="mt-5 w-full rounded-full bg-primary py-3 font-heading text-[13px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
                >
                  {busy ? 'Working\u2026' : `Create ${formatLabel.toLowerCase()} lobby`}
                </button>
              </div>

              <div className="space-y-4">
                <div className={CARD}>
                  <p className={LABEL}>Join with a code</p>
                  <form onSubmit={handleJoin} className="mt-2 flex gap-2">
                    <input
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                      placeholder="CODE"
                      maxLength={6}
                      className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2.5 text-center font-mono text-[15px] uppercase tracking-[0.35em] text-foreground outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg border border-primary/50 px-4 font-mono text-[10px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                    >
                      Join
                    </button>
                  </form>
                  {error && (
                    <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive">{error}</p>
                  )}
                  <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
                    Joining a code with every seat filled drops you in as a spectator.
                  </p>
                </div>

                <div className={CARD}>
                  <p className={LABEL}>Open games</p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                    See every lobby waiting for players and take a free seat.
                  </p>
                  <Link
                    to="/matches"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    Browse open games <span aria-hidden>&rarr;</span>
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}

        {phase === 'waiting' && record && (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{waitingTitle}</h1>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              {formatLabel} &middot; {filled}/{totalSeats} seated
            </p>

            <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={copyCode}
                  title="Copy code"
                  className="w-full rounded-2xl border border-primary/40 bg-primary/[0.07] py-6 text-center transition-colors hover:bg-primary/[0.12]"
                >
                  <span className="block font-mono text-[9px] uppercase tracking-[0.3em] text-primary/70">
                    Lobby code
                  </span>
                  <span className="mt-1 block font-mono text-[36px] font-semibold tracking-[0.35em] text-primary">
                    {record.code}
                  </span>
                  <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                    {copied ? 'Copied' : 'Tap to copy'}
                  </span>
                </button>

                {record.status === 'waiting' && !spectator && !isFull(record) && (
                  <LobbyInvitePanel record={record} user={user} />
                )}

                <div className={CARD}>
                  <MetaRow label="Format" value={formatLabel} />
                  {record.tournament_id && <MetaRow label="Tournament" value={tournaments.find((item) => item.id === record.tournament_id)?.name || 'Tournament match'} />}
                  <MetaRow label="Seats" value={`${filled} of ${totalSeats} taken`} />
                  <MetaRow label="Map" value={mapById(record.map || 'open').name} />
                  <MetaRow label="Game mode" value={MODES.find(item => item.id === (record.variant || record.mode))?.name || 'Classic'} />
                  <MetaRow label="Board" value={recordMap?.rows && recordMap?.cols ? `${recordMap.rows}×${recordMap.cols}` : `${record.size || 9}×${record.size || 9}`} />

                  <p className="mt-3 flex items-center gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
                    <span
                      className={cn(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        spectator ? 'bg-accent' : 'bg-primary',
                        'animate-pulse'
                      )}
                    />
                    {spectator
                      ? parseState(record.game_state)
                        ? 'Opening the match\u2026'
                        : 'Everyone must ready up before the match begins.'
                      : hosted
                        ? isFull(record)
                          ? 'Starting the match\u2026'
                          : 'Share the code \u2014 the match starts as soon as every seat is taken.'
                        : 'Waiting for the host to open the match\u2026'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLeave}
                  className={cn(CHIP, 'w-full py-2.5 text-muted-foreground hover:border-opponent/50 hover:text-opponent')}
                >
                  {hosted ? 'Close lobby' : spectator ? 'Stop watching' : 'Leave seat'}
                </button>
              </div>

              <div className={CARD}>
                <p className={LABEL}>Seats</p>
                <SeatList record={record} user={user} hosted={hosted} onRemoveBot={handleRemoveBot} />
                {hosted && record.status === 'waiting' && !record.tournament_id && openSeat(record) && (
                  <button type="button" disabled={busy} onClick={handleAddBot} className={cn(CHIP, 'mt-3 w-full border-primary/30 text-primary hover:bg-primary/10')}>Add bot to empty seat</button>
                )}
                {!spectator && mySide && record.status === 'waiting' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const updated = await setPlayerReady(record, user, !readyForSide(record, mySide));
                        setRecord(updated || record);
                      } catch (err) {
                        setError(err.message || 'Could not update ready status');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className={cn(CHIP, 'mt-4 w-full py-3', readyForSide(record, mySide) ? 'border-primary/50 bg-primary/[0.08] text-primary' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-primary')}
                  >
                    {readyForSide(record, mySide) ? 'Unready' : 'Ready up'}
                  </button>
                )}
                <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  {readyCount(record)}/{totalSeats} ready
                </p>
                {!spectator && mySide && modeOf(record) === 'ffa' && (
                  <ColorPicker record={record} side={mySide} onUpdate={setRecord} />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}