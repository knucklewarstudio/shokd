import { createGame } from '../../../src/game/engine.js';
import { mapFromRecord } from '../../../src/game/mapStore.js';
import { SCENARIO_IDS } from '../../../src/game/scenarios.js';
import { authenticate, corsHeaders, json, readBody, UUID, DUEL_VARIANTS, loadCardCatalog, validateDeck, getMatch, playerState, publicMatch, errorResponse } from '../_shared/online-duel.ts';

function parseStoredDeck(raw: unknown) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string') throw new Error('DECK_FORMAT_INVALID');
  try { return JSON.parse(raw); } catch { throw new Error('DECK_FORMAT_INVALID'); }
}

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
    if (match.mode !== 'duel' || !DUEL_VARIANTS.includes(match.variant)) throw new Error('MATCH_MODE_UNSUPPORTED');
    if (match.status !== 'waiting') throw new Error('MATCH_NOT_WAITING');
    if (match.host_email?.toLowerCase() !== auth.email) throw new Error('ONLY_HOST_CAN_START');
    if (!match.host_ready || !match.guest_ready) throw new Error('PLAYERS_NOT_READY');
    if (!match.guest_email || match.guest_email.toLowerCase() === match.host_email.toLowerCase()) {
      throw new Error('MATCH_PARTICIPANTS_INVALID');
    }

    await loadCardCatalog(auth.service);
    const [hostDeck, guestDeck] = await Promise.all([
      validateDeck(auth.service, match.host_email.toLowerCase(), parseStoredDeck(match.host_deck)),
      validateDeck(auth.service, match.guest_email.toLowerCase(), parseStoredDeck(match.guest_deck)),
    ]);
    const { data: profiles, error: profileError } = await auth.service.from('profiles')
      .select('email').in('email', [match.host_email, match.guest_email]);
    if (profileError) throw profileError;
    if ((profiles || []).length !== 2) throw new Error('MATCH_PARTICIPANTS_INVALID');

    if (!SCENARIO_IDS.includes(match.scenario)) throw new Error('MATCH_SCENARIO_INVALID');
    let customMap = null;
    if (!['open', 'killbox'].includes(match.map)) {
      const { data: mapRow, error: mapError } = await auth.service.from('game_maps')
        .select('*').eq('key', match.map).eq('is_active', true).maybeSingle();
      if (mapError) throw mapError;
      if (!mapRow) throw new Error('MATCH_MAP_INVALID');
      const normalizedMap = mapFromRecord({
        ...mapRow,
        nodes: JSON.stringify(mapRow.nodes || []),
        spawns: JSON.stringify(mapRow.spawns || []),
      });
      if (!normalizedMap) throw new Error('MATCH_MAP_INVALID');
      customMap = normalizedMap;
    }

    const state: Record<string, any> = createGame({
      mode: 'online',
      variant: match.variant,
      decks: { player: hostDeck, bot: guestDeck },
      ai: [],
      names: { player: match.host_name || 'Player 1', bot: match.guest_name || 'Player 2' },
      scenario: match.scenario,
      map: match.map || 'open',
      mapDef: customMap || undefined,
    });
    state.serverAuthority = 'supabase-v1';
    state.seq = 0;

    const { error } = await auth.service.rpc('start_online_duel', {
      p_match_id: matchId,
      p_user_id: auth.user.id,
      p_game_state: state,
    });
    if (error) throw error;

    const started = await getMatch(auth.service, matchId);
    return json({ match: publicMatch(started), side: 'player', state: playerState(state, 'player') });
  } catch (error) {
    const mapped = errorResponse(error);
    if (mapped) return mapped;
    if (error instanceof Error && ['MATCH_SCENARIO_INVALID', 'MATCH_MAP_INVALID'].includes(error.message)) {
      return json({ error: 'The lobby uses an unavailable scenario or map.' }, 409);
    }
    console.error('Start online duel failed:', error);
    return json({ error: 'Could not start the online duel.' }, 500);
  }
});
