import { supabase } from '@/api/supabaseClient';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isSupabaseUser = (user) => Boolean(user?.id && user?.email);

/** The lobby this player is hosting and still waiting for players. */
export async function findMyWaitingLobby(user) {
  if (!isSupabaseUser(user)) return null;
  const { data, error } = await supabase.rpc('list_open_match_lobby_previews');
  if (error) throw error;
  return (data || []).find((match) =>
    String(match.host_email || '').toLowerCase() === user.email.toLowerCase()
  ) || null;
}

export async function inviteFriend({ user, friendEmail, match }) {
  if (!isSupabaseUser(user) || !friendEmail || !match?.code || !UUID_PATTERN.test(String(match.id || ''))) return null;
  const { data, error } = await supabase.from('lobby_invites').insert({
    from_email: user.email.toLowerCase(),
    from_name: user.display_name || user.user_metadata?.full_name || user.email.split('@')[0],
    to_email: friendEmail.trim().toLowerCase(),
    match_id: match.id,
    match_code: match.code,
    status: 'pending',
  }).select().single();
  if (error) throw error;
  return data;
}

export async function loadIncomingInvites(user) {
  if (!isSupabaseUser(user)) return [];
  const { data, error } = await supabase.from('lobby_invites').select('*')
    .eq('to_email', user.email.toLowerCase()).eq('status', 'pending')
    .order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data || [];
}

/** Friends already invited to one lobby, so the invite button can show as sent. */
export async function loadInvitedEmails(user, matchId) {
  if (!isSupabaseUser(user) || !UUID_PATTERN.test(String(matchId || ''))) return [];
  const { data, error } = await supabase.from('lobby_invites').select('to_email')
    .eq('from_email', user.email.toLowerCase()).eq('match_id', matchId).eq('status', 'pending')
    .limit(50);
  if (error) throw error;
  return (data || []).map((row) => row.to_email);
}

export async function setInviteStatus(invite, status) {
  if (!invite?.id || !UUID_PATTERN.test(String(invite.id))) return null;
  if (!['accepted', 'declined'].includes(status)) throw new Error('Invalid invite status.');
  const { data, error } = await supabase.from('lobby_invites').update({ status })
    .eq('id', invite.id).eq('status', 'pending').select().maybeSingle();
  if (error) throw error;
  return data;
}
