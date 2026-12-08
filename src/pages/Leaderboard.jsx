import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import supabase from '@/api/supabaseClient';
import { useAuth } from '@/lib/AuthContext';
import BoardTable from '@/components/leaderboard/BoardTable';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';
import { cn } from '@/lib/utils';

const CARD = 'bcp-panel p-4 sm:p-5';

const BOARDS = [
  { id: 'wins', label: 'Wins', hint: 'Total matches won.' },
  { id: 'rate', label: 'Win rate', hint: 'Best win rate — five matches minimum.' },
  { id: 'streak', label: 'Streak', hint: 'Longest run of wins in a row.' },
];

export default function Leaderboard() {
  const { user, isAuthenticated } = useAuth();
  const [board, setBoard] = useState('wins');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!isAuthenticated) {
      setData(null);
      setError('');
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    supabase.functions.invoke('leaderboard')
      .then(({ data: result, error: invokeError }) => {
        if (invokeError) throw invokeError;
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load leaderboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, reloadKey]);

  const active = BOARDS.find((entry) => entry.id === board) || BOARDS[0];
  const rows = data?.boards?.[board] || [];
  const you = data?.you;

  return (
    <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Leaderboard" />
          <div className="flex items-center gap-2">
            <Link to="/achievements" className="bcp-chip">Achievements</Link>
            <Link to="/play" className="bcp-chip bcp-chip-on">Play</Link>
          </div>
        </div>

        <PullToRefresh onRefresh={refresh} className="space-y-4">
          <div className={CARD}>
            <p className="bcp-tag">Standings</p>
            <h1 className="bcp-title mt-3">Leaderboard</h1>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
              {data
                ? `${data.players} players on the record. Every finished match counts — solo, local and online.`
                : 'Every finished match counts — solo, local and online.'}
            </p>

            {!isAuthenticated ? (
              <Link
                to="/login?returnTo=%2Fleaderboard"
                className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 font-heading text-[12.5px] font-medium text-primary-foreground transition-all hover:brightness-110"
              >
                Sign in to see the standings
              </Link>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="bcp-tile px-2.5 py-2">
                    <p className="font-mono text-[15px] font-semibold tabular-nums text-primary">
                      {you?.ranks?.wins ?? '—'}
                    </p>
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Your rank</p>
                  </div>
                  <div className="bcp-tile px-2.5 py-2">
                    <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">
                      {you?.wins ?? 0}
                    </p>
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Wins</p>
                  </div>
                  <div className="bcp-tile px-2.5 py-2">
                    <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">
                      {you ? `${you.rate}%` : '0%'}
                    </p>
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Win rate</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {BOARDS.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setBoard(entry.id)}
                      className={cn('bcp-chip', board === entry.id && 'bcp-chip-on')}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{active.hint}</p>
              </>
            )}
          </div>

          {isAuthenticated && (
            <div className={CARD}>
              {error ? (
                <p role="alert" className="py-6 text-center text-sm text-destructive">{error}</p>
              ) : loading && !data ? (
                <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Reading the standings&hellip;
                </p>
              ) : (
                <BoardTable rows={rows} metric={board} />
              )}
            </div>
          )}
        </PullToRefresh>
      </div>
    </div>
  );
}
