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
  MATCH_ID_REQUIRED: { status: 400, message: 'Match ID is required.' },
  CALLER_EMAIL_REQUIRED: { status: 401, message: 'The signed-in account has no email address.' },
  MATCH_NOT_FOUND: { status: 404, message: 'Match not found.' },
  CALLER_NOT_PARTICIPANT: { status: 403, message: 'Only a player in this match can submit its result.' },
  MATCH_NOT_FINISHED: { status: 409, message: 'The match is not finished.' },
  MATCH_MODE_NOT_FFA: { status: 409, message: 'Tournament group matches must use Free-for-all.' },
  TOURNAMENT_FORMAT_UNSUPPORTED: { status: 409, message: 'This tournament does not use group-point scoring.' },
  MATCH_STATS_MISSING: { status: 409, message: 'This match does not contain completed elimination statistics.' },
  MATCH_WINNER_INVALID: { status: 409, message: 'The match winner data is invalid.' },
  RECORDED_WINNER_NOT_PARTICIPANT: { status: 409, message: 'The recorded winner is not seated in this match.' },
  TOURNAMENT_ENTRY_MISSING: { status: 409, message: 'Every player must be registered in this tournament.' },
  TOURNAMENT_GROUP_ASSIGNMENT_INVALID: { status: 409, message: 'The tournament administrator must assign every player to the same group before scoring.' },
  MATCH_PARTICIPANTS_INVALID: { status: 409, message: 'The match does not contain enough participants.' },
  MATCH_PARTICIPANTS_DUPLICATED: { status: 409, message: 'A player occupies more than one seat in this match.' },
  TOURNAMENT_KILL_TOTAL_OVERFLOW: { status: 409, message: 'The tournament kill total exceeds the supported limit.' },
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
    console.error('Tournament result environment is incomplete');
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
  if (!matchId || matchId.length > 128) return json({ error: 'A valid matchId is required.' }, 400);

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const serviceClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401);
  const email = authData.user.email?.trim().toLowerCase();
  if (!email) return json({ error: 'The signed-in account has no email address.' }, 401);

  const { data, error } = await serviceClient.rpc('record_tournament_result', {
    p_match_id: matchId,
    p_user_email: email,
  });
  if (error) {
    const code = Object.keys(rpcErrors).find((candidate) => error.message?.includes(candidate));
    const mapped = code ? rpcErrors[code] : undefined;
    if (mapped) return json({ error: mapped.message }, mapped.status);
    console.error('Tournament result RPC failed:', error);
    return json({ error: 'Could not record tournament result.' }, 500);
  }

  return json(data || { recorded: false });
});
