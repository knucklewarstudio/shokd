import { authenticate, corsHeaders, json, readBody, loadCardCatalog, validateDeck, publicMatch, errorResponse } from '../_shared/online-duel.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  const code = typeof body?.code === 'string' ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (!body || code.length !== 5) return json({ error: 'A valid five-character lobby code is required.' }, 400);

  try {
    await loadCardCatalog(auth.service);
    const deck = await validateDeck(auth.service, auth.email, body.deckList);
    const { data: found, error: readError } = await auth.service.from('matches')
      .select('*').eq('code', code).maybeSingle();
    if (readError) throw readError;
    if (!found) return json({ error: 'Lobby not found.' }, 404);
    if (found.status !== 'waiting' || found.mode !== 'duel' || !['classic', 'control'].includes(found.variant)) {
      return json({ error: 'This lobby is no longer accepting players.' }, 409);
    }
    if (found.host_email?.toLowerCase() === auth.email) return json({ error: 'The host cannot join their own lobby twice.' }, 409);
    if (found.guest_email) return json({ error: 'This lobby is full.' }, 409);

    const { data: profile, error: profileError } = await auth.service.from('profiles').select('display_name').eq('id', auth.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return json({ error: 'The signed-in account does not have a player profile.' }, 403);
    const guestName = profile?.display_name || auth.user.user_metadata?.full_name || auth.email.split('@')[0];
    const { data, error } = await auth.service.from('matches').update({
      guest_email: auth.email,
      guest_name: String(guestName).slice(0, 80),
      guest_deck: JSON.stringify(deck),
      guest_ready: false,
    }).eq('id', found.id).eq('status', 'waiting').is('guest_email', null).select('*').maybeSingle();
    if (error) throw error;
    if (!data) return json({ error: 'Another player took that seat. Refresh and try another lobby.' }, 409);
    return json({ match: publicMatch(data), side: 'bot' });
  } catch (error) {
    const mapped = errorResponse(error);
    if (mapped) return mapped;
    console.error('Join online duel failed:', error);
    return json({ error: 'Could not join the online duel lobby.' }, 500);
  }
});
