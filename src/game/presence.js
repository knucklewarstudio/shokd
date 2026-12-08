import { supabase } from '@/api/supabaseClient';

const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

/** A player counts as online for two minutes after their last heartbeat. */
export const ONLINE_WINDOW_MS = 2 * 60 * 1000;

export const isOnline = (presence) => {
  if (!presence?.last_seen) return false;
  const seen = new Date(presence.last_seen).getTime();
  return Number.isFinite(seen) && Date.now() - seen < ONLINE_WINDOW_MS;
};

/** Refresh the signed-in player's Supabase heartbeat row. */
export async function touchPresence(user, recordId) {
  if (!user?.email) return null;
  const patch = {
    last_seen: new Date().toISOString(),
    display_name: user.display_name || user.full_name || user.email.split('@')[0],
  };
  if (user.id) {
    const isUuid = typeof recordId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recordId);
    if (isUuid) {
      const { error } = await supabase.from('player_presence').update(patch)
        .eq('id', recordId).eq('owner_id', user.id);
      if (error) throw error;
      return recordId;
    }
    const { data: existing, error: readError } = await supabase.from('player_presence')
      .select('id').eq('owner_id', user.id).order('updated_at', { ascending: false }).limit(1).maybeSingle();
    if (readError) throw readError;
    if (existing?.id) {
      const { error } = await supabase.from('player_presence').update(patch)
        .eq('id', existing.id).eq('owner_id', user.id);
      if (error) throw error;
      return existing.id;
    }
    const { data, error } = await supabase.from('player_presence')
      .insert({ ...patch, user_email: user.email.toLowerCase(), owner_id: user.id })
      .select('id').single();
    if (error) throw error;
    return data.id;
  }

  if (recordId) {
    await db.entities.PlayerPresence.update(recordId, patch);
    return recordId;
  }
  const page = await db.entities.PlayerPresence.filter({ user_email: user.email }, { limit: 1 });
  const existing = page.items?.[0];
  if (existing) {
    await db.entities.PlayerPresence.update(existing.id, patch);
    return existing.id;
  }
  const created = await db.entities.PlayerPresence.create({ ...patch, user_email: user.email });
  return created.id;
}

/** Presence rows for a set of emails, keyed by email. */
export async function loadPresence(emails = []) {
  if (!emails.length) return {};
  const clean = [...new Set(emails.map((email) => String(email).toLowerCase()).filter(Boolean))];
  const { data, error } = await supabase.from('player_presence')
    .select('id,user_email,display_name,last_seen').in('user_email', clean);
  if (error) {
    const page = await db.entities.PlayerPresence.filter({ user_email: { $in: clean } }, { limit: 200 });
    const map = {};
    (page.items || []).forEach((row) => { map[row.user_email] = row; });
    return map;
  }
  const map = {};
  (data || []).forEach((row) => { map[row.user_email] = row; });
  return map;
}
