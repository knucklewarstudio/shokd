import { supabase } from '@/api/supabaseClient';

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '@/lib/AuthContext';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';
import IncomingInvites from '@/components/friends/IncomingInvites';
import RecentlyPlayed from '@/components/friends/RecentlyPlayed';
import { isOnline, loadPresence } from '@/game/presence';
import { findMyWaitingLobby, inviteFriend, loadIncomingInvites, setInviteStatus } from '@/game/invites';
import { cn } from '@/lib/utils';

const CARD = 'bcp-panel p-4 sm:p-5';

const MODE_LABEL = { solo: 'Bot', local: 'Local', online: 'Online' };

const isEmail = (value) => typeof value === 'string' && value.includes('@');

/** Distinct opponents and teammates from the player's last matches, newest first. */
function recentPlayers(records, friendEmails, myEmail) {
  const known = new Set([...friendEmails, myEmail].filter(Boolean).map((value) => value.toLowerCase()));
  const found = new Map();
  const add = (email, record, teammate) => {
    const key = email.toLowerCase();
    if (known.has(key)) return;
    const entry = found.get(key) || { email: key, name: '', teammate: false, wins: 0, losses: 0 };
    if (teammate) entry.teammate = true;
    if (!entry.name && !teammate && record.opponent_name) entry.name = record.opponent_name;
    if (record.won) entry.wins += 1;
    else entry.losses += 1;
    found.set(key, entry);
  };
  records.forEach((record) => {
    String(record.opponent_email || '').split(',').filter(isEmail).forEach((email) => add(email, record, false));
    (Array.isArray(record.teammate_emails) ? record.teammate_emails : String(record.teammate_emails || '').split(',')).filter(isEmail).forEach((email) => add(email, record, true));
  });
  return [...found.values()].slice(0, 8);
}

export default function Friends() {
  const { user } = useAuth();
  const [friends, setFriends] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [headToHead, setHeadToHead] = useState({});
  const [history, setHistory] = useState({});
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [presence, setPresence] = useState({});
  const [invites, setInvites] = useState([]);
  const [lobby, setLobby] = useState(null);
  const [invited, setInvited] = useState([]);
  const [inviting, setInviting] = useState('');
  const [recent, setRecent] = useState([]);
  const [adding, setAdding] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!user?.email) return undefined;
    let cancelled = false;
    setLoading(true);

    (async () => {
      const { data: rows, error: friendsError } = await supabase.from('friendships')
        .select('*').eq('user_email', user.email.toLowerCase())
        .order('created_at', { ascending: false }).limit(50);
      if (friendsError) throw friendsError;
      if (cancelled) return;
      setFriends(rows);

      const emails = rows.map((row) => row.friend_email);
      const [incoming, waiting, playedPage] = await Promise.all([
        loadIncomingInvites(user),
        findMyWaitingLobby(user),
        supabase.from('match_results').select('id,player_email,opponent_email,opponent_name,teammate_emails,won,mode,created_at')
          .eq('player_email', user.email.toLowerCase()).order('created_at', { ascending: false }).limit(60),
      ]);
      if (cancelled) return;
      setInvites(incoming);
      setLobby(waiting);
      if (playedPage.error) throw playedPage.error;
      setRecent(recentPlayers(playedPage.data || [], emails, user.email));

      if (!emails.length) {
        setProfiles({});
        setHeadToHead({});
        setHistory({});
        setPresence({});
        setLoading(false);
        return;
      }

      const [profileResult, versusResult, recentResult, presenceMap] = await Promise.all([
        supabase.rpc('get_my_friend_summaries', { p_friend_emails: emails }),
        supabase.rpc('get_my_head_to_head', { p_friend_emails: emails }),
        supabase.rpc('get_my_friend_recent_matches', { p_friend_emails: emails }),
        loadPresence(emails),
      ]);
      for (const result of [profileResult, versusResult, recentResult]) {
        if (result.error) throw result.error;
      }
      if (cancelled) return;

      const profileMap = {};
      (profileResult.data || []).forEach((record) => {
        profileMap[record.friend_email] = record;
      });

      const versus = {};
      (versusResult.data || []).forEach((record) => {
        versus[record.opponent_email] = { wins: Number(record.wins) || 0, losses: Number(record.losses) || 0 };
      });

      const recent = {};
      (recentResult.data || []).forEach((record) => {
        const list = recent[record.player_email] || [];
        if (list.length < 4) list.push(record);
        recent[record.player_email] = list;
      });

      setProfiles(profileMap);
      setHeadToHead(versus);
      setHistory(recent);
      setPresence(presenceMap);
      setLoading(false);
    })().catch(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [user, reloadKey]);

  // Online dots and incoming invites stay fresh while the page is open.
  useEffect(() => {
    if (!user?.email) return undefined;
    const timer = setInterval(() => {
      const emails = friends.map((friend) => friend.friend_email);
      Promise.all([loadPresence(emails), loadIncomingInvites(user)])
        .then(([presenceMap, incoming]) => {
          setPresence(presenceMap);
          setInvites(incoming);
        })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [user, friends]);

  async function addFriend(rawEmail) {
    const clean = String(rawEmail || '').trim().toLowerCase();
    if (!clean.includes('@')) throw new Error('Enter the email they signed up with');
    if (clean === user?.email?.toLowerCase()) throw new Error('That is your own account');
    if (friends.some((friend) => friend.friend_email.toLowerCase() === clean)) {
      throw new Error('Already on your list');
    }

    let name = clean.split('@')[0];
    const found = await supabase.rpc('get_my_friend_summaries', { p_friend_emails: [clean] });
    if (found.error) throw found.error;
    if (found.data?.[0]?.display_name) name = found.data[0].display_name;
    const { error } = await supabase.from('friendships').insert({
      user_email: user.email.toLowerCase(),
      friend_email: clean,
      friend_name: name,
    });
    if (error) throw error;
  }

  async function handleAdd(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await addFriend(email);
      setEmail('');
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message || 'Could not add that player');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRecent(player) {
    setAdding(player.email);
    setError('');
    try {
      await addFriend(player.email);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message || 'Could not add that player');
    } finally {
      setAdding('');
    }
  }

  async function handleRemove(friend) {
    setBusy(true);
    try {
      const { error } = await supabase.from('friendships').delete().eq('id', friend.id).eq('user_email', user.email.toLowerCase());
      if (error) throw error;
      setFriends((current) => current.filter((row) => row.id !== friend.id));
    } finally {
      setBusy(false);
    }
  }

  async function handleInvite(friend) {
    if (!lobby) {
      setError('Open a lobby in Play first, then invite friends to it');
      return;
    }
    setInviting(friend.friend_email);
    setError('');
    try {
      await inviteFriend({ user, friendEmail: friend.friend_email, match: lobby });
      setInvited((current) => [...new Set([...current, friend.friend_email])]);
    } catch (err) {
      setError(err.message || 'Could not send that invite');
    } finally {
      setInviting('');
    }
  }

  function handleAcceptInvite(invite) {
    setInviteStatus(invite, 'accepted').catch(() => {});
  }

  async function handleDismissInvite(invite) {
    setInvites((current) => current.filter((row) => row.id !== invite.id));
    await setInviteStatus(invite, 'declined').catch(() => {});
  }

  return (
    <ProfileSectionLayout active="friends">
      <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Friends" />
          <div className="flex items-center gap-2">
            <Link
              to="/profile"
              className="bcp-chip"
            >
              Profile
            </Link>
            <Link
              to="/play"
              className="bcp-chip bcp-chip-on"
            >
              Play
            </Link>
            <a
              href="https://discord.gg/kyTVmP22ms"
              target="_blank"
              rel="noreferrer"
              className="bcp-chip"
            >
              Join our Discord!
            </a>
          </div>
        </div>

        <PullToRefresh onRefresh={refresh} className="space-y-4">
        <div className={CARD}>
          <p className="bcp-tag">Friends</p>
          <h1 className="bcp-title mt-3">Your circuit</h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            Add players by the email they signed up with to follow their record and your head-to-head history.
          </p>

          <form onSubmit={handleAdd} className="mt-4 flex flex-wrap gap-2">
            <input
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="player@example.com"
              inputMode="email"
              className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2.5 font-heading text-[12.5px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
            />
            <button
              type="submit"
              disabled={busy}
              className="bcp-btn px-4 py-2.5"
            >
              Add friend
            </button>
          </form>
          {error && <p className="mt-2 text-[11.5px] text-destructive">{error}</p>}
        </div>

        {!!invites.length && (
          <IncomingInvites invites={invites} onAccept={handleAcceptInvite} onDismiss={handleDismissInvite} />
        )}

        {!loading && <RecentlyPlayed players={recent} adding={adding} onAdd={handleAddRecent} />}

        {loading && (
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Loading roster&hellip;</p>
        )}

        {!loading && !friends.length && (
          <div className={CARD}>
            <p className="text-[12.5px] text-muted-foreground">
              No friends yet. Add someone above, then open an online lobby together.
            </p>
          </div>
        )}

        {friends.map((friend) => {
          const profile = profiles[friend.friend_email];
          const versus = headToHead[friend.friend_email];
          const games = profile?.games || 0;
          const wins = profile?.wins || 0;
          const losses = profile?.losses || 0;
          const recent = history[friend.friend_email] || [];
          const online = isOnline(presence[friend.friend_email]);

          return (
            <div key={friend.id} className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-heading text-[14px] font-medium tracking-tight">
                    <span
                      className={cn(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        online ? 'bg-primary' : 'bg-muted-foreground/40'
                      )}
                    />
                    <span className="truncate">
                      {profile?.display_name || friend.friend_name || friend.friend_email.split('@')[0]}
                    </span>
                  </p>
                  <p className="truncate font-mono text-[10px] text-muted-foreground">
                    {friend.friend_email} &middot; {online ? 'Online' : 'Offline'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleInvite(friend)}
                    disabled={busy || inviting === friend.friend_email || invited.includes(friend.friend_email)}
                    title={lobby ? `Invite to lobby ${lobby.code}` : 'Open a lobby in Play first'}
                    className="bcp-chip disabled:opacity-40"
                  >
                    {invited.includes(friend.friend_email)
                      ? 'Invited'
                      : inviting === friend.friend_email
                        ? 'Inviting\u2026'
                        : 'Invite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(friend)}
                    disabled={busy}
                    className="bcp-chip disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2">
                {[
                  { label: 'Matches', value: games },
                  { label: 'Wins', value: wins, tone: 'text-primary' },
                  { label: 'Losses', value: losses, tone: 'text-opponent' },
                  { label: 'Streak', value: profile?.streak || 0 },
                ].map((stat) => (
                  <div key={stat.label} className="bcp-tile px-2.5 py-2">
                    <p className={cn('font-mono text-[15px] font-semibold tabular-nums', stat.tone || 'text-foreground')}>
                      {stat.value}
                    </p>
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em]">
                <span className="text-muted-foreground">Head to head</span>
                <span className="bcp-badge bcp-badge-on">
                  {versus?.wins || 0}W
                </span>
                <span className="bcp-badge bcp-badge-bad">
                  {versus?.losses || 0}L
                </span>
              </div>

              <div className="mt-3 border-t border-border/60 pt-2.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                  Recent games
                </p>
                {recent.length ? (
                  <ul className="mt-1.5 space-y-1">
                    {recent.map((game) => (
                      <li key={game.id} className="flex items-center gap-2 font-mono text-[10px]">
                        <span
                          className={cn(
                            'w-3 shrink-0 font-semibold',
                            game.won ? 'text-primary' : 'text-opponent'
                          )}
                        >
                          {game.won ? 'W' : 'L'}
                        </span>
                        <span className="truncate text-muted-foreground">
                          vs {game.opponent_name || game.opponent_email || 'Bot'}
                        </span>
                        <span className="ml-auto shrink-0 text-muted-foreground/60">
                          {MODE_LABEL[game.mode] || 'Match'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground/60">No recorded games yet</p>
                )}
              </div>
            </div>
          );
        })}
        </PullToRefresh>
      </div>
    </div>
    </ProfileSectionLayout>
  );
}