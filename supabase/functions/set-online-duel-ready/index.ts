import { authenticate, corsHeaders, json, readBody, UUID, publicMatch } from '../_shared/online-duel.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  const matchId = typeof body?.matchId === 'string' ? body.matchId.trim() : '';
  if (!body || !UUID.test(matchId) || typeof body.ready !== 'boolean') {
    return json({ error: 'A valid matchId and ready flag are required.' }, 400);
  }

  const { data: match, error: readError } = await auth.service.from('matches')
    .select('*').eq('id', matchId).maybeSingle();
  if (readError) {
    console.error('Read online duel before ready failed:', readError);
    return json({ error: 'Could not update lobby readiness.' }, 500);
  }
  if (!match) return json({ error: 'Lobby not found.' }, 404);
  if (match.status !== 'waiting') return json({ error: 'This lobby has already started.' }, 409);

  let field: 'host_ready' | 'guest_ready';
  if (match.host_email?.toLowerCase() === auth.email) field = 'host_ready';
  else if (match.guest_email?.toLowerCase() === auth.email) field = 'guest_ready';
  else return json({ error: 'Only a seated player can change readiness.' }, 403);

  const { data, error } = await auth.service.from('matches').update({ [field]: body.ready })
    .eq('id', matchId).eq('status', 'waiting').select('*').maybeSingle();
  if (error) {
    console.error('Update online duel readiness failed:', error);
    return json({ error: 'Could not update lobby readiness.' }, 500);
  }
  if (!data) return json({ error: 'This lobby has already started.' }, 409);
  return json({ match: publicMatch(data), side: field === 'host_ready' ? 'player' : 'bot' });
});
