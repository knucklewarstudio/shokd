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

/** Loads the signed-in player's profile, creating it on first visit. */
export async function fetchProfile(user) {
  if (!user?.email) return null;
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

export async function saveProfile(id, patch) {
  return db.entities.PlayerProfile.update(id, patch);
}

/** One row per finished match, used for the friends feed and head-to-head records. */
export async function recordMatchResult(
  user,
  { opponentEmail, opponentName, teammateEmails, unitsDestroyed, won, mode, scenario, difficulty, turns, variant }
) {
  if (!user?.email) return;
  try {
    await db.entities.MatchResult.create({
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
    /* best effort */
  }
}

/** Records a finished match for the signed-in player. Silent if they are anonymous. */
export async function recordResult(user, won) {
  if (!user?.email) return;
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