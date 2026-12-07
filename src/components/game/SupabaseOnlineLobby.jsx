import { useCallback, useEffect, useRef, useState } from 'react';
import supabaseOnlineDuel from '@/game/supabaseOnlineDuel';

const CHIP = 'rounded-full border border-border px-3 py-2 font-mono text-[9px] uppercase tracking-[0.18em]';
const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5 sm:p-6';

function lobbyError(error) {
  const message = error?.message || 'Online lobby request failed.';
  if (/signed in|session/i.test(message)) return 'Sign in with your Shokd online account to use Supabase multiplayer.';
  return message;
}

export default function SupabaseOnlineLobby({ deckList, scenario, variant = 'classic', map = 'open', initialCode = '', onEnter, onCancel }) {
  const [phase, setPhase] = useState('choose');
  const supportedVariant = ['classic', 'control'].includes(variant);
  const [code, setCode] = useState('');
  const [record, setRecord] = useState(null);
  const [side, setSide] = useState(null);
  const [openLobbies, setOpenLobbies] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const enteredRef = useRef(false);
  const startingRef = useRef(false);

  const accept = useCallback((result) => {
    if (!result?.match) throw new Error('The server returned an invalid lobby.');
    const nextSide = result.side;
    setRecord(result.match);
    setSide(nextSide);
    if (result.state && ['active', 'finished'].includes(result.match.status)) {
      enteredRef.current = true;
      onEnter({
        match: { ...result.match, __supabase: true, __supabaseSide: nextSide },
        state: result.state,
      });
      return;
    }
    setPhase('waiting');
  }, [onEnter]);

  const refreshOpen = useCallback(async () => {
    const rows = await supabaseOnlineDuel.listOpenLobbies();
    setOpenLobbies(rows);
  }, []);

  useEffect(() => {
    refreshOpen().catch(() => {});
  }, [refreshOpen]);

  const join = useCallback(async (rawCode) => {
    const clean = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 5) {
      setError('Enter the 5-character lobby code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      try {
        const joined = await supabaseOnlineDuel.joinLobby(clean, deckList);
        accept(joined);
      } catch (joinError) {
        try {
          const resumed = await supabaseOnlineDuel.getMatchByCode(clean);
          accept(resumed);
        } catch {
          throw joinError;
        }
      }
    } catch (err) {
      setError(lobbyError(err));
    } finally {
      setBusy(false);
    }
  }, [accept, deckList]);

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode.toUpperCase());
      join(initialCode);
    }
  }, [initialCode, join]);

  const create = async () => {
    if (!supportedVariant) {
      setError('Supabase online currently supports 1v1 Classic and Control duels. Other formats are not migrated yet.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await supabaseOnlineDuel.createLobby({
        deckList,
        variant,
        scenario,
        map,
      });
      accept(result);
    } catch (err) {
      setError(lobbyError(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!record?.id || phase !== 'waiting' || enteredRef.current) return undefined;
    let cancelled = false;
    const poll = async () => {
      try {
        const result = await supabaseOnlineDuel.getMatch(record.id);
        if (cancelled || enteredRef.current) return;
        setRecord(result.match);
        setSide(result.side);
        if (result.state && ['active', 'finished'].includes(result.match.status)) {
          accept(result);
          return;
        }
        if (
          result.side === 'player' &&
          result.match.status === 'waiting' &&
          result.match.host_ready &&
          result.match.guest_ready &&
          !startingRef.current
        ) {
          startingRef.current = true;
          try {
            const started = await supabaseOnlineDuel.startMatch(result.match.id);
            if (!cancelled) accept(started);
          } catch (err) {
            if (!cancelled) setError(lobbyError(err));
          } finally {
            startingRef.current = false;
          }
        }
      } catch (err) {
        if (!cancelled) setError(lobbyError(err));
      }
    };
    const timer = setInterval(() => poll(), 1800);
    poll();
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [record?.id, phase, accept]);

  const setReady = async () => {
    if (!record?.id) return;
    setBusy(true);
    setError('');
    try {
      const result = await supabaseOnlineDuel.setReady(record.id, !(side === 'player' ? record.host_ready : record.guest_ready));
      setRecord(result.match);
      setSide(result.side);
    } catch (err) {
      setError(lobbyError(err));
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(record.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setError('Could not copy the lobby code.');
    }
  };

  const hosted = side === 'player';
  const ready = side === 'player' ? record?.host_ready : record?.guest_ready;
  const filled = record?.guest_name ? 2 : 1;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Supabase online play</p>
          <button type="button" onClick={onCancel} className={CHIP}>Back</button>
        </div>
        {phase === 'choose' ? (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">Open a duel lobby</h1>
            <p className="mt-2 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
              Server-validated 1v1 matches. Each player brings their own saved deck.
            </p>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className={CARD}>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Create lobby</p>
                <p className="mt-2 text-sm text-muted-foreground">Variant: {variant === 'control' ? 'Control' : 'Classic'}</p>
                {!supportedVariant && <p className="mt-3 text-xs text-destructive">Only 1v1 Classic and Control are currently supported by the Supabase game server.</p>}
                <button type="button" disabled={busy || !supportedVariant} onClick={create} className="mt-5 w-full rounded-full bg-primary py-3 font-heading text-sm text-primary-foreground disabled:opacity-50">
                  {busy ? 'Working…' : 'Create duel'}
                </button>
              </div>
              <div className={CARD}>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Join with a code</p>
                <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); join(code); }}>
                  <input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={5} placeholder="ABCDE" className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-center font-mono tracking-[0.3em]" />
                  <button type="submit" disabled={busy} className={CHIP}>Join</button>
                </form>
              </div>
              <div className={CARD + ' lg:col-span-2'}>
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Open Supabase duels</p>
                  <button type="button" onClick={() => refreshOpen().catch((err) => setError(lobbyError(err)))} className={CHIP}>Refresh</button>
                </div>
                {openLobbies.length ? openLobbies.map((lobby) => (
                  <div key={lobby.id} className="mt-3 flex items-center justify-between gap-3 border-t border-border/50 pt-3">
                    <div>
                      <p className="text-sm font-medium">{lobby.host_name || 'Player'} · {lobby.variant === 'control' ? 'Control' : 'Classic'}</p>
                      <p className="text-[11px] text-muted-foreground">{lobby.map || 'Open'} map · {lobby.scenario || 'Standard'}</p>
                    </div>
                    <button type="button" disabled={busy} onClick={() => join(lobby.code)} className={CHIP}>Join</button>
                  </div>
                )) : <p className="mt-4 text-sm text-muted-foreground">No open duels right now.</p>}
              </div>
            </div>
          </>
        ) : record ? (
          <>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">{hosted ? 'Waiting for opponent' : 'You are seated'}</h1>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Duel · {filled}/2 seated</p>
            <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="space-y-4">
                <button type="button" onClick={copyCode} className="w-full rounded-2xl border border-primary/40 bg-primary/[0.07] py-6 text-center">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.3em] text-primary/70">Lobby code</span>
                  <span className="mt-1 block font-mono text-4xl font-semibold tracking-[0.35em] text-primary">{record.code}</span>
                  <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">{copied ? 'Copied' : 'Tap to copy'}</span>
                </button>
                <div className={CARD}>
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Lobby details</p>
                  <p className="mt-3 text-sm">{record.host_name || 'Host'} <span className="text-muted-foreground">vs</span> {record.guest_name || 'Waiting for opponent'}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">{record.variant === 'control' ? 'Control' : 'Classic'} · {record.scenario || 'Standard'} · {record.map || 'Open'} map</p>
                  <p className="mt-4 text-[11px] text-muted-foreground">{record.host_ready ? 'Host ready' : 'Host not ready'} · {record.guest_ready ? 'Guest ready' : 'Guest not ready'}</p>
                </div>
                <button type="button" onClick={onCancel} className={CHIP + ' w-full'}>Leave lobby</button>
              </div>
              <div className={CARD}>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Your seat</p>
                <p className="mt-3 text-lg font-medium">{hosted ? record.host_name : record.guest_name}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{ready ? 'Ready' : 'Not ready'}</p>
                <button type="button" disabled={busy || !record.guest_name} onClick={setReady} className={CHIP + ' mt-5 w-full ' + (ready ? 'border-primary text-primary' : '')}>
                  {ready ? 'Unready' : 'Ready up'}
                </button>
                <p className="mt-4 text-[11px] text-muted-foreground">The match starts automatically when both players are ready.</p>
              </div>
            </div>
          </>
        ) : null}
        {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
