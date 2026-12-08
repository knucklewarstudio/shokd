import { supabase } from '@/api/supabaseClient';

const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isSupabaseUser = (user) => Boolean(user?.id && user?.email);

/** The lobby this player is hosting and still waiting for players. */
export async function findMyWaitingLobby(user) {
  if (!user?.email) return null;
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase.rpc('list_open_match_lobby_previews');
    if (error) throw error;
    return (data || []).find((match) => String(match.host_email || '').toLowerCase() === user.email.toLowerCase()) || null;
  }
  const page = await db.entities.Match.filter(
    { host_email: user.email, status: 'waiting' },
    { sort: '-created_date', limit: 1 }
  );
  return page.items?.[0] || null;
}

export async function inviteFriend({ user, friendEmail, match }) {
  if (!user?.email || !friendEmail || !match?.code) return null;
  if (isSupabaseUser(user) && UUID_PATTERN.test(String(match.id || ''))) {
    const { data, error } = await supabase.from('lobby_invites').insert({
      from_email: user.email.toLowerCase(),
      from_name: user.display_name || user.user_metadata?.full_name || user.email.split('@')[0],
      to_email: friendEmail.toLowerCase(),
      match_id: match.id,
      match_code: match.code,
      status: 'pending',
    }).select().single();
    if (error) throw error;
    return data;
  }
  return db.entities.LobbyInvite.create({
    from_email: user.email,
    from_name: user.full_name || user.email.split('@')[0],
    to_email: friendEmail,
    match_id: match.id,
    match_code: match.code,
    status: 'pending',
  });
}

export async function loadIncomingInvites(user) {
  if (!user?.email) return [];
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase.from('lobby_invites').select('*')
      .eq('to_email', user.email.toLowerCase()).eq('status', 'pending')
      .order('created_at', { ascending: false }).limit(20);
    if (error) throw error;
    return data || [];
  }
  const page = await db.entities.LobbyInvite.filter(
    { to_email: user.email, status: 'pending' },
    { sort: '-created_date', limit: 20 }
  );
  return page.items || [];
}

/** Friends already invited to one lobby, so the invite button can show as sent. */
export async function loadInvitedEmails(user, matchId) {
  if (!user?.email || !matchId) return [];
  if (isSupabaseUser(user) && UUID_PATTERN.test(String(matchId))) {
    const { data, error } = await supabase.from('lobby_invites').select('to_email')
      .eq('from_email', user.email.toLowerCase()).eq('match_id', matchId).eq('status', 'pending')
      .limit(50);
    if (error) throw error;
    return (data || []).map((row) => row.to_email);
  }
  const page = await db.entities.LobbyInvite.filter(
    { from_email: user.email, match_id: matchId, status: 'pending' },
    { limit: 50 }
  );
  return (page.items || []).map((row) => row.to_email);
}

export async function setInviteStatus(invite, status) {
  if (!invite?.id) return null;
  if (UUID_PATTERN.test(String(invite.id))) {
    if (!['accepted', 'declined'].includes(status)) throw new Error('Invalid invite status.');
    const { data, error } = await supabase.from('lobby_invites').update({ status })
      .eq('id', invite.id).eq('status', 'pending').select().maybeSingle();
    if (error) throw error;
    return data;
  }
  return db.entities.LobbyInvite.update(invite.id, { status });
}
