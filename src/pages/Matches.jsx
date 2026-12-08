import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth } from '@/lib/AuthContext';
import supabaseOnlineMatch from '@/game/supabaseOnlineMatch';
import OpenGameRow from '@/components/game/OpenGameRow';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';

const CARD = 'bcp-panel p-4 sm:p-5';

/** Every Supabase duel lobby still waiting for its second player. */
export default function Matches() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!isAuthenticated) {
      setRows([]);
      setError('');
      return;
    }
    const matches = await supabaseOnlineMatch.listOpenLobbies();
    setRows(matches);
    setError('');
  }, [isAuthenticated]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        await reload();
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load open games.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setLoading(true);
    load();
    if (!isAuthenticated) {
      return () => { cancelled = true; };
    }

    // The server exposes only safe public lobby projections; refresh while this page is open.
    const timer = window.setInterval(load, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [reload, isAuthenticated]);

  const refresh = async () => {
    setError('');
    await reload();
  };

  return (
    <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Open games" />
          <div className="flex items-center gap-2">
            <Link to="/history" className="bcp-chip">History</Link>
            <Link to="/leaderboard" className="bcp-chip">Leaderboard</Link>
            <Link to="/play" className="bcp-chip bcp-chip-on">Play</Link>
          </div>
        </div>

        <PullToRefresh onRefresh={refresh} className="space-y-4">
          <div className={CARD}>
            <p className="bcp-tag">Online play</p>
            <h1 className="bcp-title mt-3">Open games</h1>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
              Browse Supabase-hosted Duel, Teams, Assassins, and Free-for-all lobbies. Lists refresh automatically.
            </p>

            <div className="mt-4">
              {loading ? (
                <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Reading the Grid&hellip;
                </p>
              ) : error ? (
                <p role="alert" className="py-6 text-center text-sm text-destructive">{error}</p>
              ) : !isAuthenticated ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Sign in to browse and join open games.
                </p>
              ) : rows.length ? (
                rows.map((game) => (
                  <OpenGameRow
                    key={game.id}
                    game={game}
                    user={user}
                    isAuthenticated={isAuthenticated}
                    onJoin={(record) => navigate(`/play?lobby=${record.code}&lobbyMode=${record.mode}&lobbyVariant=${record.variant}${record.tournament_id ? `&tournament=${record.tournament_id}` : ''}`)}
                  />
                ))
              ) : (
                <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  No open games waiting right now
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/play" className="bcp-btn bcp-btn-ghost">Open your own lobby</Link>
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
              Lobby codes can also be entered from the play screen
            </span>
          </div>
        </PullToRefresh>
      </div>
    </div>
  );
}
