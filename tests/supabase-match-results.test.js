import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseMatchResults } from '../src/game/supabaseMatchResultsCore.js';

function createClient({ user = { id: 'auth-user-1' }, authError = null, invokeResult = { data: { recorded: true }, error: null } } = {}) {
  const calls = [];
  return {
    calls,
    client: {
      auth: {
        getUser: async () => ({ data: { user }, error: authError }),
      },
      functions: {
        invoke: async (...args) => {
          calls.push(args);
          return invokeResult;
        },
      },
    },
  };
}

test('invokes the trusted result function with only a validated match ID', async () => {
  const { client, calls } = createClient();
  const result = await createSupabaseMatchResults(client).recordMyOnlineDuelResult(
    '123e4567-e89b-42d3-a456-426614174000',
  );
  assert.deepEqual(result, { recorded: true });
  assert.deepEqual(calls, [[
    'record-online-duel-result',
    { body: { matchId: '123e4567-e89b-42d3-a456-426614174000' } },
  ]]);
});

test('rejects malformed match IDs before network calls', async () => {
  const { client, calls } = createClient();
  await assert.rejects(
    () => createSupabaseMatchResults(client).recordMyOnlineDuelResult('not-a-uuid'),
    /valid match ID/,
  );
  assert.deepEqual(calls, []);
});

test('requires a signed-in Supabase user', async () => {
  const { client, calls } = createClient({ user: null });
  await assert.rejects(
    () => createSupabaseMatchResults(client).recordMyOnlineDuelResult('123e4567-e89b-42d3-a456-426614174000'),
    /must be signed in/,
  );
  assert.deepEqual(calls, []);
});

test('propagates Auth and Edge Function errors', async () => {
  const authFailure = new Error('auth unavailable');
  const { client: authClient } = createClient({ authError: authFailure });
  await assert.rejects(
    () => createSupabaseMatchResults(authClient).recordMyOnlineDuelResult('123e4567-e89b-42d3-a456-426614174000'),
    /auth unavailable/,
  );

  const functionFailure = new Error('function unavailable');
  const { client: functionClient } = createClient({ invokeResult: { data: null, error: functionFailure } });
  await assert.rejects(
    () => createSupabaseMatchResults(functionClient).recordMyOnlineDuelResult('123e4567-e89b-42d3-a456-426614174000'),
    /function unavailable/,
  );
});
