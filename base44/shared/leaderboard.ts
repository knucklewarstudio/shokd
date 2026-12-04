const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

/** Shared leaderboard builder: one read of player profiles, ranked three ways. */
export async function buildBoards(base44, { limit = 25 } = {}) {
  const { items } = await db.asServiceRole.entities.PlayerProfile.filter(
    {},
    { sort: '-wins', limit: 300 }
  );

  const rows = (items || [])
    .filter((player) => player && player.user_email)
    .map((player) => {
      const games = player.games || 0;
      const wins = player.wins || 0;
      return {
        email: player.user_email,
        name: player.display_name || String(player.user_email).split('@')[0],
        games,
        wins,
        losses: player.losses || 0,
        rate: games ? Math.round((wins / games) * 100) : 0,
        streak: player.best_streak || 0,
      };
    });

  const byWins = [...rows].sort((a, b) => b.wins - a.wins || b.rate - a.rate);
  const byRate = rows
    .filter((r) => r.games >= 5)
    .sort((a, b) => b.rate - a.rate || b.wins - a.wins);
  const byStreak = [...rows].sort((a, b) => b.streak - a.streak || b.wins - a.wins);

  return {
    wins: byWins.slice(0, limit),
    rate: byRate.slice(0, limit),
    streak: byStreak.slice(0, limit),
    ranked: { wins: byWins, rate: byRate, streak: byStreak },
    players: rows.length,
  };
}

/** Card catalogue name for a set key used in bot output. */
export const SET_LABELS = { core: 'Core', robots: 'Robots Activate' };