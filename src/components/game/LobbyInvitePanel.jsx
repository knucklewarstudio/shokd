import { supabase } from '@/api/supabaseClient';

const db = globalThis.__B44_DB__ || { entities: new Proxy({}, { get: () => ({ filter: async () => ({ items: [] }) }) }) };

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { inviteFriend, loadInvitedEmails } from '@/game/invites';
import { isOnline, loadPresence } from '@/game/presence';
import { cn } from '@/lib/utils';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const CHIP = 'rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em]';

/** Invite a friend straight into this lobby, instead of sharing the code. */
export default function LobbyInvitePanel({ record, user }) {
  const [friends, setFriends] = useState([]);
  const [presence, setPresence] = useState({});
  const [invited, setInvited] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.email || !record?.id) return undefined;
    let cancelled = false;

    (async () => {
      let rows = [];
      if (user.id) {
        const { data, error } = await supabase.from('friendships').select('*')
          .eq('user_email', user.email.toLowerCase()).order('created_at', { ascending: false }).limit(50);
        if (error) throw error;
        rows = data || [];
      } else {
        const page = await db.entities.Friendship.filter(
          { user_email: user.email },
          { sort: '-created_date', limit: 50 }
        );
        rows = page.items || [];
      }
      const [presenceMap, invitedEmails] = await Promise.all([
        loadPresence(rows.map((row) => row.friend_email)),
        loadInvitedEmails(user, record.id),
      ]);
      if (cancelled) return;
      setFriends(rows);
      setPresence(presenceMap);
      setInvited(invitedEmails);
    })().catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user, record?.id]);

  async function invite(friend) {
    setBusy(friend.friend_email);
    setError('');
    try {
      await inviteFriend({ user, friendEmail: friend.friend_email, match: record });
      setInvited((current) => [...new Set([...current, friend.friend_email])]);
    } catch (err) {
      setError(err.message || 'Could not send that invite');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className={CARD}>
      <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">Invite a friend</p>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
        Friends see the invite on their Friends page and can take an open seat without the code.
      </p>

      {friends.length ? (
        <ul className="mt-3 space-y-1.5">
          {friends.map((friend) => {
            const online = isOnline(presence[friend.friend_email]);
            const sent = invited.includes(friend.friend_email);
            return (
              <li key={friend.id} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      online ? 'bg-primary' : 'bg-muted-foreground/40'
                    )}
                  />
                  <span className="truncate text-[12px]">{friend.friend_name || friend.friend_email}</span>
                  {!online && (
                    <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground/60">
                      Offline
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => invite(friend)}
                  disabled={!!busy || sent}
                  className={cn(CHIP, 'shrink-0 text-muted-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40')}
                >
                  {sent ? 'Invited' : busy === friend.friend_email ? 'Sending\u2026' : 'Invite'}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground/80">
          No friends yet.{' '}
          <Link to="/friends" className="text-primary hover:underline">
            Add players
          </Link>{' '}
          to invite them here.
        </p>
      )}

      {error && <p className="mt-2 text-[11px] text-destructive">{error}</p>}
    </div>
  );
}