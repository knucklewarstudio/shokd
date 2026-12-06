const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

/** One open tournament with its seat line and join / withdraw control. */
export default function TournamentRow({ tournament, entry, user, isAuthenticated, onJoined, onLeft }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const { toast } = useToast();
  // Join and withdraw show on screen before the server answers.
  const joined = pending === 'join' ? true : pending === 'leave' ? false : !!entry;
  const starts = tournament.starts_at ? new Date(tournament.starts_at) : null;

  async function join() {
    setBusy(true);
    setError('');
    setPending('join');
    try {
      const record = await db.entities.TournamentEntry.create({
        tournament_id: tournament.id,
        tournament_name: tournament.name,
        user_email: user.email,
        display_name: user.full_name || user.email,
      });
      onJoined(record);
      navigate(`/tournaments/${tournament.id}`);
    } catch (err) {
      setPending(null);
      setError(err.message || 'Could not join');
      toast({
        variant: 'destructive',
        title: 'Could not join',
        description: err.message || 'That seat was not taken. Try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    setBusy(true);
    setError('');
    setPending('leave');
    try {
      await db.entities.TournamentEntry.delete(entry.id);
      onLeft(entry.id);
    } catch (err) {
      setPending(null);
      setError(err.message || 'Could not withdraw');
      toast({
        variant: 'destructive',
        title: 'Could not withdraw',
        description: err.message || 'You are still registered. Try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 py-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="truncate font-heading text-[13.5px] font-medium tracking-tight">{tournament.name}</p>
        <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
          {tournament.mode || 'classic'} &middot; {tournament.seats || 2} seats
          {tournament.prize_credits ? ` \u00b7 ${tournament.prize_credits} credits` : ''}
          {starts && !Number.isNaN(starts.getTime()) ? ` \u00b7 ${starts.toLocaleString()}` : ''}
        </p>
        {tournament.notes && <p className="mt-1 text-[12px] leading-snug text-muted-foreground/80">{tournament.notes}</p>}
        {error && <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-opponent">{error}</p>}
      </div>

      {!isAuthenticated ? (
        <Link
          to="/login"
          className="rounded-full border border-primary/40 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10"
        >
          Sign in to join
        </Link>
      ) : joined ? (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(`/tournaments/${tournament.id}`)} className="rounded-full bg-primary px-4 py-2 font-heading text-[11px] font-medium text-primary-foreground">Open hub</button>
          <button type="button" onClick={withdraw} disabled={busy} className={cn('rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:border-opponent/50 hover:text-opponent', busy && 'opacity-50')}>Withdraw</button>
        </div>
      ) : tournament.status !== 'open' ? (
        <span className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Registration closed</span>
      ) : (
        <button
          type="button"
          onClick={join}
          disabled={busy}
          className="rounded-full bg-primary px-5 py-2 font-heading text-[12px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
        >
          {busy ? 'Joining\u2026' : 'Join'}
        </button>
      )}
    </div>
  );
}