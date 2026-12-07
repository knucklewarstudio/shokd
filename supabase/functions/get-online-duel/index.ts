import { authenticate, corsHeaders, json, readBody, UUID, getMatch, playerState, publicMatch } from '../_shared/online-duel.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  const matchId = typeof body?.matchId === 'string' ? body.matchId.trim() : '';
  if (!UUID.test(matchId)) return json({ error: 'A valid matchId is required.' }, 400);

  try {
    const match = await getMatch(auth.service, matchId);
    let side: 'player' | 'bot';
    if (match.host_email?.toLowerCase() === auth.email) side = 'player';
    else if (match.guest_email?.toLowerCase() === auth.email) side = 'bot';
    else return json({ error: 'Only a seated player can view this duel.' }, 403);

    const state = match.game_state && typeof match.game_state === 'object'
      ? playerState(match.game_state, side)
      : null;
    return json({ match: publicMatch(match), side, state });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('MATCH_NOT_FOUND')) return json({ error: 'Match not found.' }, 404);
    console.error('Get online duel failed:', error);
    return json({ error: 'Could not load the online duel.' }, 500);
  }
});
