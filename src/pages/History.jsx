import { supabase } from '@/api/supabaseClient';

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '@/lib/AuthContext';
import MobileHeader from '@/components/MobileHeader';
import MatchHistoryRow from '@/components/history/MatchHistoryRow';
import { cn } from '@/lib/utils';

const CARD = 'bcp-panel p-4 sm:p-5';
const PAGE_SIZE = 25;
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'wins', label: 'Wins' },
  { id: 'losses', label: 'Losses' },
];

const filterQuery = (id) => (id === 'wins' ? { won: true } : id === 'losses' ? { won: false } : {});

/** Every finished match this player has on record. */
export default function History() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState('all');
  const [stats, setStats] = useState({ games: 0, wins: 0, destroyed: 0 });
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!user?.email) return undefined;
    let cancelled = false;
    setLoading(true);

    (async () => {
      const [summaryResult, pageResult] = await Promise.all([
        supabase.rpc('get_my_match_history_summary'),
        (() => {
          let query = supabase.from('match_results').select('*', { count: 'exact' })
            .eq('player_email', user.email.toLowerCase())
            .order('created_at', { ascending: false }).range(0, PAGE_SIZE - 1);
          if (filter === 'wins') query = query.eq('won', true);
          if (filter === 'losses') query = query.eq('won', false);
          return query;
        })(),
      ]);
      if (summaryResult.error) throw summaryResult.error;
      if (pageResult.error) throw pageResult.error;
      if (cancelled) return;
      const summary = summaryResult.data?.[0] || {};
      setStats({
        games: Number(summary.total_games) || 0,
        wins: Number(summary.total_wins) || 0,
        destroyed: Number(summary.total_units_destroyed) || 0,
      });
      setRows(pageResult.data || []);
      setCursor(PAGE_SIZE);
      setHasMore((pageResult.count || 0) > PAGE_SIZE);
    })()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, filter]);

  async function loadMore() {
    if (cursor === null || !user?.email) return;
    setMore(true);
    try {
      let query = supabase.from('match_results').select('*')
        .eq('player_email', user.email.toLowerCase())
        .order('created_at', { ascending: false }).range(cursor, cursor + PAGE_SIZE - 1);
      if (filter === 'wins') query = query.eq('won', true);
      if (filter === 'losses') query = query.eq('won', false);
      const { data, error } = await query;
      if (error) throw error;
      setRows((current) => [...current, ...(data || [])]);
      setCursor((current) => current + PAGE_SIZE);
      setHasMore((data || []).length === PAGE_SIZE);
    } finally {
      setMore(false);
    }
  }

  const losses = Math.max(0, stats.games - stats.wins);
  const rate = stats.games ? Math.round((stats.wins / stats.games) * 100) : 0;
  const tiles = [
    { label: 'Matches', value: stats.games },
    { label: 'Wins', value: stats.wins, tone: 'text-primary' },
    { label: 'Losses', value: losses, tone: 'text-opponent' },
    { label: 'Win rate', value: `${rate}%` },
    { label: 'Units destroyed', value: stats.destroyed },
  ];

  return (
    <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Match history" />
          <div className="flex items-center gap-2">
            <Link to="/profile" className="bcp-chip">
              Profile
            </Link>
            <Link to="/play" className="bcp-chip bcp-chip-on">
              Play
            </Link>
          </div>
        </div>

        <div className={CARD}>
          <p className="bcp-tag">Record</p>
          <h1 className="bcp-title mt-3">Every match you have played</h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            Results, turns, units destroyed and who you faced, newest first.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {tiles.map((tile) => (
              <div key={tile.label} className="bcp-tile px-2.5 py-2">
                <p
                  className={cn(
                    'font-mono text-[16px] font-semibold tabular-nums',
                    tile.tone || 'text-foreground'
                  )}
                >
                  {tile.value}
                </p>
                <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">
                  {tile.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className={CARD}>
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                className={cn('bcp-chip', filter === option.id && 'bcp-chip-on')}
              >
                {option.label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Reading the log&hellip;
            </p>
          ) : rows.length ? (
            <>
              <ul className="mt-2">
                {rows.map((record) => (
                  <MatchHistoryRow key={record.id} record={record} />
                ))}
              </ul>
              {hasMore && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={more}
                  className="mt-3 w-full rounded-full border border-border py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
                >
                  {more ? 'Loading\u2026' : 'Load more'}
                </button>
              )}
            </>
          ) : (
            <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {filter === 'all' ? 'No matches recorded yet' : `No ${filter} recorded yet`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}