import { authenticate, corsHeaders, json, readBody, loadCardCatalog, validateDeck, publicMatch, errorResponse } from '../_shared/online-duel.ts';

function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  if (!body) return json({ error: 'A valid JSON request body is required.' }, 400);

  const variant = typeof body.variant === 'string' ? body.variant : 'classic';
  const scenario = typeof body.scenario === 'string' ? body.scenario : 'standard';
  const map = typeof body.map === 'string' ? body.map : 'open';
  if (!['classic', 'control'].includes(variant)) return json({ error: 'Only Classic and Control duels are supported.' }, 400);
  if (!['standard', 'blitz', 'fortress', 'overload'].includes(scenario)) return json({ error: 'Unknown match scenario.' }, 400);

  try {
    await loadCardCatalog(auth.service);
    const deck = await validateDeck(auth.service, auth.email, body.deckList);
    if (!['open', 'killbox'].includes(map)) {
      const { data: mapRow, error: mapError } = await auth.service.from('game_maps')
        .select('key').eq('key', map).eq('is_active', true).maybeSingle();
      if (mapError) throw mapError;
      if (!mapRow) return json({ error: 'That map is unavailable.' }, 400);
    }

    const { data: profile, error: profileError } = await auth.service.from('profiles').select('display_name').eq('id', auth.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: 'The signed-in account does not have a player profile.' }, 403);
    const hostName = profile?.display_name || auth.user.user_metadata?.full_name || auth.email.split('@')[0];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await auth.service.from('matches').insert({
        code: makeCode(),
        status: 'waiting',
        mode: 'duel',
        variant,
        players: 2,
        scenario,
        map,
        host_email: auth.email,
        host_name: String(hostName).slice(0, 80),
        host_deck: JSON.stringify(deck),
        host_ready: false,
        guest_ready: false,
      }).select('*').single();
      if (!error && data) return json({ match: publicMatch(data), side: 'player' }, 201);
      if (error?.code !== '23505') throw error;
    }
    return json({ error: 'Could not generate a unique lobby code. Try again.' }, 503);
  } catch (error) {
    const mapped = errorResponse(error);
    if (mapped) return mapped;
    console.error('Create online duel failed:', error);
    return json({ error: 'Could not create the online duel lobby.' }, 500);
  }
});
