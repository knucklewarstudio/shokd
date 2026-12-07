import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: 'Unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    console.error('Supabase leaderboard environment is incomplete');
    return json({ error: 'Server configuration error' }, 500);
  }

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const serviceClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401);

  const { data, error } = await serviceClient
    .from('profiles')
    .select('id,email,display_name,games,wins,losses,best_streak')
    .order('wins', { ascending: false })
    .limit(300);

  if (error) {
    console.error('Leaderboard profile query failed:', error);
    return json({ error: 'Could not load leaderboard' }, 500);
  }

  const rows = (data || [])
    .filter((profile) => profile?.email)
    .map((profile) => {
      const games = Number(profile.games) || 0;
      const wins = Number(profile.wins) || 0;
      return {
        id: profile.id,
        name: profile.display_name || String(profile.email).split('@')[0],
        games,
        wins,
        losses: Number(profile.losses) || 0,
        rate: games ? Math.round((wins / games) * 100) : 0,
        streak: Number(profile.best_streak) || 0,
      };
    });

  const byWins = [...rows].sort((a, b) => b.wins - a.wins || b.rate - a.rate);
  const byRate = rows
    .filter((row) => row.games >= 5)
    .sort((a, b) => b.rate - a.rate || b.wins - a.wins);
  const byStreak = [...rows].sort((a, b) => b.streak - a.streak || b.wins - a.wins);
  const userId = authData.user.id;

  const publish = (list: typeof rows) => list.slice(0, 25).map((row, index) => ({
    rank: index + 1,
    name: row.name,
    wins: row.wins,
    games: row.games,
    losses: row.losses,
    rate: row.rate,
    streak: row.streak,
    you: row.id === userId,
  }));

  const rankOf = (list: typeof rows) => {
    const index = list.findIndex((row) => row.id === userId);
    return index < 0 ? null : index + 1;
  };

  const mine = rows.find((row) => row.id === userId) || null;
  return json({
    boards: {
      wins: publish(byWins),
      rate: publish(byRate),
      streak: publish(byStreak),
    },
    you: mine ? {
      name: mine.name,
      wins: mine.wins,
      games: mine.games,
      losses: mine.losses,
      rate: mine.rate,
      streak: mine.streak,
      ranks: {
        wins: rankOf(byWins),
        rate: rankOf(byRate),
        streak: rankOf(byStreak),
      },
    } : null,
    players: rows.length,
    minGames: 5,
  });
});
