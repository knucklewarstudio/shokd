import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseOnlineDuel } from '../src/game/supabaseOnlineDuelCore.js';

function clientStub({ user = { id: 'user-1' }, authError = null, invokeResult = { data: { ok: true }, error: null } } = {}) {
  const calls = [];
  return {
    calls,
    client: {
      auth: { getUser: async () => ({ data: { user }, error: authError }) },
      functions: { invoke: async (...args) => { calls.push(args); return invokeResult; } },
    },
  };
}

test('creates and joins a duel using authenticated function calls', async () => {
  const { client, calls } = clientStub();
  const api = createSupabaseOnlineDuel(client);
  const deckList = [['livewire', 3]];
  await api.createLobby({ deckList, variant: 'classic', scenario: 'standard', map: 'open' });
  await api.joinLobby('ABCDE', deckList);
  assert.deepEqual(calls, [
    ['create-online-duel', { body: { deckList, variant: 'classic', scenario: 'standard', map: 'open' } }],
    ['join-online-duel', { body: { code: 'ABCDE', deckList } }],
  ]);
});

test('starts, reads, readies, and submits only the requested match command', async () => {
  const { client, calls } = clientStub();
  const api = createSupabaseOnlineDuel(client);
  const matchId = '123e4567-e89b-42d3-a456-426614174000';
  await api.setReady(matchId, true);
  await api.startMatch(matchId);
  await api.getMatch(matchId);
  await api.submitAction(matchId, { type: 'END_TURN' }, 3);
  assert.deepEqual(calls.map(([name]) => name), [
    'set-online-duel-ready', 'start-online-duel', 'get-online-duel', 'play-online-duel-action',
  ]);
  assert.deepEqual(calls[3][1].body, { matchId, action: { type: 'END_TURN' }, expectedSeq: 3 });
});

test('rejects invalid match IDs and action sequence values before invoking functions', async () => {
  const { client, calls } = clientStub();
  const api = createSupabaseOnlineDuel(client);
  assert.throws(() => api.startMatch('bad-id'), /valid match ID/);
  assert.throws(() => api.submitAction('123e4567-e89b-42d3-a456-426614174000', {}, -1), /expected sequence/);
  assert.deepEqual(calls, []);
});

test('requires a signed-in Supabase user and propagates errors', async () => {
  const { client: anonymous } = clientStub({ user: null });
  await assert.rejects(() => createSupabaseOnlineDuel(anonymous).getMatch('123e4567-e89b-42d3-a456-426614174000'), /must be signed in/);
  const failure = new Error('function unavailable');
  const { client } = clientStub({ invokeResult: { data: null, error: failure } });
  await assert.rejects(() => createSupabaseOnlineDuel(client).getMatch('123e4567-e89b-42d3-a456-426614174000'), /function unavailable/);
});

test('requires Auth and Functions capabilities on construction', () => {
  assert.throws(() => createSupabaseOnlineDuel({}), /Supabase client/);
});


test('lists public open duels and resumes a seated match by code', async () => {
  const { client, calls } = clientStub({ invokeResult: { data: { matches: [{ id: 'match-1' }] }, error: null } });
  const api = createSupabaseOnlineDuel(client);
  assert.deepEqual(await api.listOpenLobbies(), [{ id: 'match-1' }]);
  await api.getMatchByCode('ABCDE');
  assert.deepEqual(calls, [
    ['list-open-online-duels', { body: {} }],
    ['get-online-duel-by-code', { body: { code: 'ABCDE' } }],
  ]);
  assert.throws(() => api.getMatchByCode('bad'), /five-character lobby code/);
});

test('exposes the authenticated Supabase user without invoking an Edge Function', async () => {
  const { client, calls } = clientStub({ user: { id: 'user-7', email: 'player@example.com' } });
  const api = createSupabaseOnlineDuel(client);
  assert.deepEqual(await api.getUser(), { id: 'user-7', email: 'player@example.com' });
  assert.deepEqual(calls, []);
});


test('surfaces safe Edge Function error messages to the UI', async () => {
  const response = new Response(JSON.stringify({ error: 'This lobby is full.' }), {
    status: 409,
    headers: { 'Content-Type': 'application/json' },
  });
  const { client } = clientStub({ invokeResult: { data: null, error: Object.assign(new Error('Edge Function returned a non-2xx status code'), { context: response }) } });
  await assert.rejects(
    () => createSupabaseOnlineDuel(client).getMatch('123e4567-e89b-42d3-a456-426614174000'),
    /This lobby is full/
  );
});
