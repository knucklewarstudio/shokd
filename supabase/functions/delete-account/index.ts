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

  const token = req.headers.get('Authorization')?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return json({ error: 'Unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    console.error('Account deletion environment is incomplete');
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

  const email = authData.user.email?.trim();
  if (!email) return json({ error: 'The signed-in account has no email address.' }, 400);

  // Remove user-owned data first. If any cleanup fails, keep the Auth account
  // intact so the player can retry instead of leaving a partially deleted user.
  const cleanup = await Promise.all([
    serviceClient.from('decks').delete().eq('owner_email', email),
    serviceClient.from('card_unlocks').delete().eq('user_email', email),
    serviceClient.from('achievement_claims').delete().eq('user_email', email),
    serviceClient.from('friendships').delete().eq('user_email', email),
    serviceClient.from('friendships').delete().eq('friend_email', email),
    serviceClient.from('tournament_entries').delete().eq('user_email', email),
    serviceClient.from('discord_links').delete().eq('user_email', email),
    serviceClient.from('match_results').delete().eq('player_email', email),
    serviceClient.from('chat_messages').delete().eq('author_email', email),
    serviceClient.from('matches').delete().eq('host_email', email).eq('status', 'waiting'),
    serviceClient.from('player_presence').delete().eq('user_email', email),
    serviceClient.from('lobby_invites').delete().eq('from_email', email),
    serviceClient.from('lobby_invites').delete().eq('to_email', email),
  ]);

  const failed = cleanup.filter((result) => result.error);
  if (failed.length) {
    console.error('Account data cleanup failed:', failed.map((result) => result.error));
    return json({ error: 'Could not safely remove all account data. No account was deleted; please retry.' }, 500);
  }

  const { error: deleteError } = await serviceClient.auth.admin.deleteUser(authData.user.id);
  if (deleteError) {
    console.error('Auth user deletion failed after data cleanup:', deleteError);
    return json({ error: 'Account data was cleaned up, but the sign-in account could not be deleted. Please contact support.' }, 500);
  }

  return json({ deleted: true });
});
