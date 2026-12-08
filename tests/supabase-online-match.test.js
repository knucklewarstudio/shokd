import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseOnlineMatch } from '../src/game/supabaseOnlineMatchCore.js';

const MATCH_ID = '123e4567-e89b-42d3-a456-426614174000';
const USER = { id: 'user-1', email: 'player@example.com', user_metadata: { full_name: 'Player One' } };

function clientStub({ user = USER, rpcHandlers = {}, invokeResult = { data: { recorded: true }, error: null }, tournament = null } = {}) {
  const rpcCalls = [];
  const invokeCalls = [];
  const client = {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    rpc: async (name, args) => {
      rpcCalls.push([name, args]);
      const handler = rpcHandlers[name];
      return handler ? handler(args) : { data: null, error: null };
    },
    functions: { invoke: async (...args) => { invokeCalls.push(args); return invokeResult; } },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: tournament, error: null }),
        }),
      }),
    }),
  };
  return { client, rpcCalls, invokeCalls };
}

test('creates a mode-specific lobby through the authenticated RPC and reads its safe projection', async () => {
  const safeMatch = { id: MATCH_ID, status: 'waiting', mode: 'teams', variant: 'teams' };
  const { client, rpcCalls } = clientStub({
    rpcHandlers: {
      create_authenticated_match_lobby_safe: async () => ({ data: { id: MATCH_ID }, error: null }),
      get_authenticated_match_state: async () => ({ data: safeMatch, error: null }),
    },
  });
  const api = createSupabaseOnlineMatch(client);
  const deckList = [['livewire', 3]];
  const created = await api.createLobby({
    user: USER, deckList, mode: 'teams', variant: 'teams', players: 4,
    scenario: 'standard', map: 'open', size: 9,
  });
  assert.deepEqual(created, safeMatch);
  const [name, args] = rpcCalls[0];
  assert.equal(name, 'create_authenticated_match_lobby_safe');
  assert.equal(args.p_mode, 'teams');
  assert.equal(args.p_variant, 'teams');
  assert.equal(args.p_players, 4);
  assert.deepEqual(args.p_host_deck, deckList);
  assert.match(args.p_code, /^[A-Z0-9]{5}$/);
  assert.deepEqual(rpcCalls[1], ['get_authenticated_match_state', { p_match_id: MATCH_ID }]);
});


test('accepts all four supported match formats with their required seat counts', async () => {
  const formats = [
    { mode: 'duel', variant: 'classic', players: 2 },
    { mode: 'teams', variant: 'teams', players: 4 },
    { mode: 'assassins', variant: 'assassins', players: 6 },
    { mode: 'ffa', variant: 'ffa', players: 4 },
  ];
  for (const format of formats) {
    const { client, rpcCalls } = clientStub({
      rpcHandlers: {
        create_authenticated_match_lobby_safe: async () => ({ data: { id: MATCH_ID }, error: null }),
        get_authenticated_match_state: async () => ({ data: { id: MATCH_ID, status: 'waiting' }, error: null }),
      },
    });
    const api = createSupabaseOnlineMatch(client);
    await api.createLobby({
      user: USER, deckList: [['livewire', 3]], scenario: 'standard',
      map: 'open', size: 9, ...format,
    });
    const [, args] = rpcCalls[0];
    assert.equal(args.p_mode, format.mode);
    assert.equal(args.p_variant, format.variant);
    assert.equal(args.p_players, format.players);
    assert.deepEqual(args.p_seat_colors, format.mode === 'ffa' ? { player: 'lime' } : {});
  }
});

test('joins a seat and adds spectators only through their dedicated RPCs', async () => {
  const safeMatch = { id: MATCH_ID, status: 'waiting', mode: 'ffa' };
  const { client, rpcCalls } = clientStub({
    rpcHandlers: {
      join_authenticated_match_seat_safe: async () => ({ data: {}, error: null }),
      add_authenticated_match_spectator_safe: async () => ({ data: {}, error: null }),
      get_authenticated_match_state: async () => ({ data: safeMatch, error: null }),
    },
  });
  const api = createSupabaseOnlineMatch(client);
  await api.joinSeat({ id: MATCH_ID }, { user: USER, deckList: [['livewire', 3]] });
  await api.addSpectator({ id: MATCH_ID }, USER);
  assert.equal(rpcCalls[0][0], 'join_authenticated_match_seat_safe');
  assert.equal(rpcCalls[0][1].p_match_id, MATCH_ID);
  assert.deepEqual(rpcCalls[0][1].p_deck, [['livewire', 3]]);
  assert.equal(rpcCalls[2][0], 'add_authenticated_match_spectator_safe');
  assert.equal(rpcCalls[3][0], 'get_authenticated_match_state');
});

test('routes ready, FFA color, bot, and leave operations to validated RPCs', async () => {
  const safeMatch = { id: MATCH_ID, status: 'waiting', mode: 'ffa' };
  const { client, rpcCalls } = clientStub({
    rpcHandlers: {
      set_authenticated_match_ready_safe: async () => ({ data: {}, error: null }),
      set_authenticated_match_seat_color_safe: async () => ({ data: {}, error: null }),
      manage_authenticated_match_bot_safe: async () => ({ data: {}, error: null }),
      leave_authenticated_match_lobby_safe: async () => ({ data: {}, error: null }),
      get_authenticated_match_state: async () => ({ data: safeMatch, error: null }),
    },
  });
  const api = createSupabaseOnlineMatch(client);
  await api.setReady({ id: MATCH_ID }, true);
  await api.setSeatColor({ id: MATCH_ID }, 'red');
  await api.manageBot({ id: MATCH_ID }, 'add', 'p5');
  await api.leaveLobby({ id: MATCH_ID }, USER);
  assert.deepEqual(rpcCalls.filter(([name]) => name !== 'get_authenticated_match_state').map(([name]) => name), [
    'set_authenticated_match_ready_safe',
    'set_authenticated_match_seat_color_safe',
    'manage_authenticated_match_bot_safe',
    'leave_authenticated_match_lobby_safe',
  ]);
});

test('starts a match with sequence zero and submits the next state with optimistic concurrency', async () => {
  const safeMatch = { id: MATCH_ID, status: 'active', game_state: { seq: 0 } };
  const { client, rpcCalls } = clientStub({
    rpcHandlers: {
      start_authenticated_match_safe: async () => ({ data: {}, error: null }),
      get_authenticated_match_state: async () => ({ data: safeMatch, error: null }),
      submit_authenticated_match_state_safe: async () => ({ data: {}, error: null }),
    },
  });
  const api = createSupabaseOnlineMatch(client);
  const initial = { turn: 'player', turnNumber: 1, log: [] };
  await api.startMatch(MATCH_ID, initial);
  const current = { turn: 'bot', turnNumber: 1, seq: 0, log: ['move'] };
  await api.submitState(MATCH_ID, current);
  const startCall = rpcCalls.find(([name]) => name === 'start_authenticated_match_safe');
  assert.equal(startCall[1].p_initial_state.seq, 0);
  const submitCall = rpcCalls.find(([name]) => name === 'submit_authenticated_match_state_safe');
  assert.equal(submitCall[1].p_expected_seq, 0);
  assert.equal(submitCall[1].p_state.seq, 1);
});

test('records a finished multi-mode result and group-points tournament result idempotently', async () => {
  const finished = {
    id: MATCH_ID, status: 'finished', mode: 'ffa', tournament_id: 'tournament-1',
    game_state: { winner: 'player', seq: 3 },
  };
  const { client, invokeCalls, rpcCalls } = clientStub({
    tournament: { format: 'group_points' },
    rpcHandlers: {
      submit_authenticated_match_state_safe: async () => ({ data: {}, error: null }),
      get_authenticated_match_state: async () => ({ data: finished, error: null }),
    },
  });
  const api = createSupabaseOnlineMatch(client);
  await api.submitState(MATCH_ID, { turn: 'player', turnNumber: 2, seq: 2, winner: 'player' });
  assert.deepEqual(invokeCalls.map(([name]) => name), [
    'record-online-multimode-result',
    'record-tournament-result',
  ]);
  assert.equal(rpcCalls.filter(([name]) => name === 'get_authenticated_match_state').length, 2);
});

test('rejects anonymous requests, invalid IDs, and invalid FFA colors', async () => {
  const { client } = clientStub({ user: null });
  const api = createSupabaseOnlineMatch(client);
  await assert.rejects(() => api.getMatchState(MATCH_ID), /signed in/);
  const signedIn = createSupabaseOnlineMatch(clientStub().client);
  await assert.rejects(() => signedIn.getMatchState('not-a-uuid'), /valid match ID/);
  await assert.rejects(() => signedIn.setSeatColor({ id: MATCH_ID }, 'purple'), /Invalid FFA color/);
});
