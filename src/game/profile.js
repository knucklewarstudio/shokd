import { supabase } from '@/api/supabaseClient';

const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

const DEFAULTS = {
  games: 0,
  wins: 0,
  losses: 0,
  streak: 0,
  best_streak: 0,
  default_mode: 'solo',
  default_difficulty: 'normal',
};

const isSupabaseUser = (user) => Boolean(user?.id && user?.email);

/** Loads the signed-in player's profile from Supabase, with legacy fallback. */
export async function fetchProfile(user) {
  if (!user?.email) return null;
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      ...data,
      user_email: data.email,
      full_name: data.display_name,
      created_date: data.created_at,
    };
  }

  try {
    const page = await db.entities.PlayerProfile.filter({ user_email: user.email }, { limit: 1 });
    const existing = page.items?.[0];
    if (existing) return existing;
    return await db.entities.PlayerProfile.create({
      ...DEFAULTS,
      user_email: user.email,
      display_name: (user.email || '').split('@')[0],
    });
  } catch (err) {
    return null;
  }
}

/** Only user-editable profile preferences are accepted by the Supabase policy. */
export async function saveProfile(id, patch) {
  if (typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    const safePatch = {};
    for (const key of ['display_name', 'default_mode', 'default_difficulty']) {
      if (Object.prototype.hasOwnProperty.call(patch || {}, key)) safePatch[key] = patch[key];
    }
    const { data, error } = await supabase.from('profiles').update(safePatch).eq('id', id).select().maybeSingle();
    if (error) throw error;
    return data;
  }
  return db.entities.PlayerProfile.update(id, patch);
}

/** One atomic Supabase RPC records the result and updates lifetime statistics. */
export async function recordMatchResult(
  user,
  { opponentEmail, opponentName, teammateEmails, unitsDestroyed, won, mode, scenario, difficulty, turns, variant, mapId }
) {
  if (!user?.email) return null;
  if (isSupabaseUser(user)) {
    const teammates = Array.isArray(teammateEmails)
      ? teammateEmails
      : String(teammateEmails || '').split(',').map((value) => value.trim()).filter(Boolean);
    const { data, error } = await supabase.rpc('record_authenticated_match_result_v2', {
      p_opponent_email: opponentEmail && opponentEmail !== 'bot' ? opponentEmail : null,
      p_opponent_name: opponentName || (opponentEmail === 'bot' ? 'Practice Bot' : null),
      p_teammate_emails: teammates,
      p_units_destroyed: Math.max(0, Number(unitsDestroyed) || 0),
      p_won: Boolean(won),
      p_mode: mode || 'solo',
      p_scenario: scenario || 'standard',
      p_difficulty: difficulty || 'normal',
      p_turns: Math.max(0, Number(turns) || 0),
      p_variant: variant || 'classic',
      p_map_id: mapId || null,
    });
    if (error) throw error;
    return data;
  }

  try {
    return await db.entities.MatchResult.create({
      player_email: user.email,
      player_name: user.full_name || (user.email || '').split('@')[0],
      opponent_email: opponentEmail || 'bot',
      opponent_name: opponentName || 'Practice Bot',
      teammate_emails: teammateEmails || '',
      won: !!won,
      mode: mode || 'solo',
      variant: variant || 'classic',
      scenario: scenario || 'standard',
      difficulty: difficulty || 'normal',
      turns: turns || 0,
      units_destroyed: Math.max(0, Number(unitsDestroyed) || 0),
    });
  } catch (err) {
    /* best effort for legacy accounts */
    return null;
  }
}

/** Legacy-only stats update. Supabase stats are updated atomically by recordMatchResult. */
export async function recordResult(user, won) {
  if (!user?.email || isSupabaseUser(user)) return;
  try {
    const profile = await fetchProfile(user);
    if (!profile) return;
    const streak = won ? (profile.streak || 0) + 1 : 0;
    await db.entities.PlayerProfile.update(profile.id, {
      games: (profile.games || 0) + 1,
      wins: (profile.wins || 0) + (won ? 1 : 0),
      losses: (profile.losses || 0) + (won ? 0 : 1),
      streak,
      best_streak: Math.max(profile.best_streak || 0, streak),
    });
  } catch (err) {
    /* stats are best-effort and never block play */
  }
}
