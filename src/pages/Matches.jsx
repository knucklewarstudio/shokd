const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth } from '@/lib/AuthContext';
import { openLobbies } from '@/game/online';
import OpenGameRow from '@/components/game/OpenGameRow';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';

const CARD = 'bcp-panel p-4 sm:p-5';

/** Every online lobby still waiting for players, with a seat to take. */
export default function Matches() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setRows(await openLobbies());
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const unsubscribe = db.entities.Match.subscribe(() => {
      reload().catch(() => {});
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [reload]);

  return (
    <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Open games" />
          <div className="flex items-center gap-2">
            <Link
              to="/history"
              className="bcp-chip"
            >
              History
            </Link>
            <Link
              to="/leaderboard"
              className="bcp-chip"
            >
              Leaderboard
            </Link>
            <Link
              to="/play"
              className="bcp-chip bcp-chip-on"
            >
              Play
            </Link>
          </div>
        </div>

        <PullToRefresh onRefresh={reload} className="space-y-4">
        <div className={CARD}>
          <p className="bcp-tag">Online play</p>
          <h1 className="bcp-title mt-3">Open games</h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            Every lobby waiting for players, live. Take a seat, or open your own from the launch menu.
          </p>

          <div className="mt-4">
            {loading ? (
              <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Reading the Grid&hellip;
              </p>
            ) : rows.length ? (
              rows.map((game) => (
                <OpenGameRow
                  key={game.id}
                  game={game}
                  user={user}
                  isAuthenticated={isAuthenticated}
                  onJoin={(record) => navigate(`/play?lobby=${record.code}`)}
                />
              ))
            ) : (
              <p className="py-6 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                No lobbies waiting right now
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/play"
            className="bcp-btn bcp-btn-ghost"
          >
            Open your own lobby
          </Link>
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
            Codes also work from the lobby screen
          </span>
        </div>
        </PullToRefresh>
      </div>
    </div>
  );
}