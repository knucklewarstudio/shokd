const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useState } from 'react';

import { useAuth } from '@/lib/AuthContext';
import TournamentRow from './TournamentRow';

/** Open tournaments from the admin panel, with a join control for every seat. */
export default function TournamentBanner() {
  const { user, isAuthenticated } = useAuth();
  const [rows, setRows] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [openPage, livePage] = await Promise.all([
        db.entities.Tournament.filter({ status: 'open' }, { sort: 'starts_at', limit: 8 }),
        db.entities.Tournament.filter({ status: 'live' }, { sort: 'starts_at', limit: 8 }),
      ]);
      const pageItems = [...(openPage?.items || []), ...(livePage?.items || [])].slice(0, 8);
      let entries = [];
      if (isAuthenticated && user?.email) {
        const minePage = await db.entities.TournamentEntry.filter({ user_email: user.email }, { limit: 100 });
        entries = minePage?.items || [];
      }
      if (cancelled) return;
      setRows(pageItems);
      setMine(entries);
    }
    load()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.email]);

  return (
    <div className="bc-news">
      <div className="bc-bn bc-disp">Tournaments</div>
      <div className="bc-nb">
        <div className="bc-mono">{rows.length ? `${rows.length} events` : 'Season sign-ups'}</div>
        <h3 className="bc-disp">Take a seat on the Grid</h3>

        <div className="mt-5">
          {loading ? (
            <p className="bc-empty">Loading&hellip;</p>
          ) : rows.length ? (
            rows.map((tournament) => (
              <TournamentRow
                key={tournament.id}
                tournament={tournament}
                entry={mine.find((record) => record.tournament_id === tournament.id) || null}
                user={user}
                isAuthenticated={isAuthenticated}
                onJoined={(record) => setMine((list) => [...list, record])}
                onLeft={(id) => setMine((list) => list.filter((record) => record.id !== id))}
              />
            ))
          ) : (
            <p className="bc-empty">No tournaments open right now &mdash; check back soon.</p>
          )}
        </div>
      </div>
    </div>
  );
}