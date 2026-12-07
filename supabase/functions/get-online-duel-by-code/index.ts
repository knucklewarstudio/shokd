import { authenticate, corsHeaders, json, readBody, UUID, playerState, publicMatch, getMatch } from '../_shared/online-duel.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  const code = typeof body?.code === 'string' ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (!body || code.length !== 5) return json({ error: 'A valid five-character lobby code is required.' }, 400);

  try {
    const { data, error } = await auth.service.from('matches')
      .select('id')
      .eq('code', code)
      .eq('mode', 'duel')
      .maybeSingle();
    if (error) throw error;
    if (!data) return json({ error: 'Lobby not found.' }, 404);
    const match = await getMatch(auth.service, data.id);
    let side: 'player' | 'bot';
    if (match.host_email?.toLowerCase() === auth.email) side = 'player';
    else if (match.guest_email?.toLowerCase() === auth.email) side = 'bot';
    else return json({ error: 'You are not seated in this lobby. Join it with your deck first.' }, 403);

    if (['active', 'finished'].includes(match.status) && match.game_state?.serverAuthority !== 'supabase-v1') {
      return json({ error: 'This match was not created by the trusted Supabase game engine.' }, 409);
    }
    const state = match.game_state?.serverAuthority === 'supabase-v1'
      ? playerState(match.game_state, side)
      : null;
    return json({ match: publicMatch(match), side, state });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('MATCH_NOT_FOUND')) return json({ error: 'Lobby not found.' }, 404);
    console.error('Get online duel by code failed:', error);
    return json({ error: 'Could not load that online duel.' }, 500);
  }
});
