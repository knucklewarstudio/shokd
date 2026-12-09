import { applyAction, getPlayRejectionReason } from '../../../src/game/engine.js';
import { authenticate, corsHeaders, json, readBody, UUID, loadCardCatalog, getMatch, playerState, publicMatch, errorResponse } from '../_shared/online-duel.ts';

function sanitizeAction(raw: unknown, side: 'player' | 'bot') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const type = value.type;
  if (type === 'END_TURN') return { type, owner: side };
  if (type === 'PLAY') {
    if (!Number.isInteger(value.handIndex) || !Number.isInteger(value.row) || !Number.isInteger(value.col)) return null;
    const action: Record<string, unknown> = { type, owner: side, handIndex: value.handIndex, row: value.row, col: value.col };
    if (value.secondRow !== undefined || value.secondCol !== undefined) {
      if (!Number.isInteger(value.secondRow) || !Number.isInteger(value.secondCol)) return null;
      action.secondRow = value.secondRow;
      action.secondCol = value.secondCol;
    }
    return action;
  }
  if (type === 'MOVE') {
    if (typeof value.uid !== 'string' || !Number.isInteger(value.row) || !Number.isInteger(value.col)) return null;
    return { type, owner: side, uid: value.uid, row: value.row, col: value.col };
  }
  if (type === 'ATTACK') {
    if (typeof value.uid !== 'string' || !value.target || typeof value.target !== 'object') return null;
    const target = value.target as Record<string, unknown>;
    if (target.type === 'home' && (target.owner === 'player' || target.owner === 'bot')) {
      return { type, owner: side, uid: value.uid, target: { type: 'home', owner: target.owner } };
    }
    if (target.type === 'object' && typeof target.uid === 'string') {
      return { type, owner: side, uid: value.uid, target: { type: 'object', uid: target.uid } };
    }
    return null;
  }
  if (type === 'SUPERCHARGE' && typeof value.uid === 'string') return { type, owner: side, uid: value.uid };
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const auth = await authenticate(req);
  if (!auth.ok) return auth.response;
  const body = await readBody(req);
  const matchId = typeof body?.matchId === 'string' ? body.matchId.trim() : '';
  const expectedSeq = body?.expectedSeq;
  if (!body || !UUID.test(matchId) || !Number.isInteger(expectedSeq) || Number(expectedSeq) < 0 || Number(expectedSeq) > 2147483646) {
    return json({ error: 'A valid matchId and expectedSeq are required.' }, 400);
  }

  try {
    const match = await getMatch(auth.service, matchId);
    if (match.mode !== 'duel' || !['classic', 'control'].includes(match.variant)) throw new Error('MATCH_MODE_UNSUPPORTED');
    if (match.status !== 'active') throw new Error('MATCH_NOT_ACTIVE');
    const side: 'player' | 'bot' = match.host_email?.toLowerCase() === auth.email
      ? 'player'
      : match.guest_email?.toLowerCase() === auth.email ? 'bot' : null as never;
    if (!side) throw new Error('CALLER_NOT_PARTICIPANT');

    const state = match.game_state;
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('MATCH_STATE_INVALID');
    if (state.serverAuthority !== 'supabase-v1') throw new Error('MATCH_NOT_SERVER_AUTHORITY');
    if (Number(state.seq || 0) !== expectedSeq) throw new Error('MATCH_STATE_CONFLICT');
    if (state.turn !== side) throw new Error('NOT_YOUR_TURN');
    await loadCardCatalog(auth.service);
    const action = sanitizeAction(body.action, side);
    if (!action) return json({ error: 'The submitted game action is invalid.' }, 400);

    const next: Record<string, any> = applyAction(state, action as any) as Record<string, any>;
    if (next === state) {
      const reason = getPlayRejectionReason(state, action);
      console.warn('Online duel action rejected by game engine:', {
        matchId,
        seq: Number(expectedSeq),
        side,
        actionType: action.type,
        ...(action.type === 'PLAY' ? {
          handIndex: action.handIndex,
          row: action.row,
          col: action.col,
          cardId: state.hand?.[side]?.[Number(action.handIndex)] ?? null,
          reason: reason || 'ENGINE_RULE_REJECTED',
        } : { reason: 'ENGINE_RULE_REJECTED' }),
      });
      return json({
        error: 'The game engine rejected that action.',
        code: 'ACTION_REJECTED',
        reason: reason || 'ENGINE_RULE_REJECTED',
      }, 409);
    }
    next.seq = Number(expectedSeq) + 1;

    const { error: commitError } = await auth.service.rpc('commit_online_duel_action', {
      p_match_id: matchId,
      p_user_id: auth.user.id,
      p_expected_seq: Number(expectedSeq),
      p_next_state: next,
    });
    if (commitError) throw commitError;

    if (next.winner) {
      const { error: resultError } = await auth.service.rpc('record_online_duel_result', {
        p_match_id: matchId,
        p_user_id: auth.user.id,
      });
      if (resultError) console.error('Finished duel stat recording will need retry:', resultError);
    }

    const updated = await getMatch(auth.service, matchId);
    return json({ match: publicMatch(updated), side, state: playerState(next, side) });
  } catch (error) {
    const mapped = errorResponse(error);
    if (mapped) return mapped;
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('NOT_YOUR_TURN')) return json({ error: 'It is not your turn.' }, 403);
    if (message.includes('MATCH_STATE_CONFLICT') || message.includes('40001')) return json({ error: 'The match changed. Refresh the board before acting.' }, 409);
    if (message.includes('MATCH_STATE_INVALID')) return json({ error: 'The saved match state is invalid.' }, 409);
    console.error('Apply online duel action failed:', error);
    return json({ error: 'Could not apply that game action.' }, 500);
  }
});
