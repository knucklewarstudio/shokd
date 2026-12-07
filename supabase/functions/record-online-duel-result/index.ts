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

const rpcErrors: Record<string, { status: number; message: string }> = {
  MATCH_AND_USER_REQUIRED: { status: 400, message: 'A match ID and signed-in account are required.' },
  MATCH_NOT_SERVER_AUTHORITY: { status: 409, message: 'This match was not completed by the trusted Supabase game engine.' },
  MATCH_NOT_FOUND: { status: 404, message: 'Match not found.' },
  MATCH_NOT_FINISHED: { status: 409, message: 'The match is not finished.' },
  MATCH_MODE_UNSUPPORTED: { status: 409, message: 'Only online duel results are supported by this operation.' },
  MATCH_PARTICIPANTS_INVALID: { status: 409, message: 'The match does not have two distinct participants.' },
  MATCH_WINNER_INVALID: { status: 409, message: 'The recorded winner is not a participant in this match.' },
  CALLER_PROFILE_NOT_FOUND: { status: 403, message: 'The signed-in account does not have a player profile.' },
  CALLER_NOT_PARTICIPANT: { status: 403, message: 'Only a player in this match can record its result.' },
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: 'Unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    console.error('Online duel result environment is incomplete');
    return json({ error: 'Server configuration error' }, 500);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'A valid JSON request body is required.' }, 400);
  }

  const matchId = typeof (body as { matchId?: unknown })?.matchId === 'string'
    ? (body as { matchId: string }).matchId.trim()
    : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(matchId)) {
    return json({ error: 'A valid matchId is required.' }, 400);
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

  const { data, error } = await serviceClient.rpc('record_online_duel_result', {
    p_match_id: matchId,
    p_user_id: authData.user.id,
  });

  if (error) {
    const code = Object.keys(rpcErrors).find((candidate) => error.message?.includes(candidate));
    const mapped = code ? rpcErrors[code] : undefined;
    if (mapped) return json({ error: mapped.message }, mapped.status);
    console.error('Online duel result RPC failed:', error);
    return json({ error: 'Could not record the online duel result.' }, 500);
  }

  return json(data || { recorded: false });
});
