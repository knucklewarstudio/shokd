import { authenticate, corsHeaders, json, publicMatch } from '../_shared/online-duel.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.service.from('matches')
    .select('id,code,status,mode,variant,players,scenario,map,host_name,guest_name,host_ready,guest_ready,turn_number,winner_email,host_email,created_at,updated_at')
    .eq('status', 'waiting')
    .eq('mode', 'duel')
    .in('variant', ['classic', 'control'])
    .is('guest_email', null)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) {
    console.error('List online duels failed:', error);
    return json({ error: 'Could not load open online duels.' }, 500);
  }
  return json({ matches: (data || []).map(publicMatch) });
});
