import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseProfile, PROFILE_SELECT } from '../src/game/supabaseProfileCore.js';

function createMockClient({ user = { id: 'auth-user-1' }, profile = null } = {}) {
  const calls = [];
  let result = { data: profile, error: null };
  const query = {
    select(columns) {
      calls.push({ method: 'select', columns });
      return this;
    },
    eq(column, value) {
      calls.push({ method: 'eq', column, value });
      return this;
    },
    maybeSingle: async () => result,
    update(patch) {
      calls.push({ method: 'update', patch });
      return this;
    },
    single: async () => result,
  };
  const client = {
    auth: {
      getUser: async () => ({ data: { user }, error: null }),
    },
    from(table) {
      calls.push({ method: 'from', table });
      return query;
    },
  };
  return { client, calls, setResult(value) { result = value; } };
}

test('reads the current profile by authenticated UUID and returns the selected player fields', async () => {
  const expected = {
    id: 'auth-user-1',
    username: 'GridPilot',
    display_name: 'Grid Pilot',
    games: 12,
    wins: 8,
    losses: 4,
    streak: 2,
    best_streak: 5,
    default_mode: 'solo',
    default_difficulty: 'normal',
  };
  const { client, calls } = createMockClient({ profile: expected });
  const profile = await createSupabaseProfile(client).getMyProfile();

  assert.deepEqual(profile, expected);
  assert.deepEqual(calls, [
    { method: 'from', table: 'profiles' },
    { method: 'select', columns: PROFILE_SELECT },
    { method: 'eq', column: 'id', value: 'auth-user-1' },
  ]);
});

test('does not query profiles when no Supabase user is signed in', async () => {
  const { client, calls } = createMockClient({ user: null });
  assert.equal(await createSupabaseProfile(client).getMyProfile(), null);
  assert.deepEqual(calls, []);
});

test('updates only the signed-in player and returns the refreshed profile', async () => {
  const updated = { id: 'auth-user-1', display_name: 'Pilot' };
  const { client, calls } = createMockClient({ profile: updated });
  const result = await createSupabaseProfile(client).updateMyProfile({
    display_name: ' Pilot ',
    default_mode: 'online',
    default_difficulty: 'hard',
  });

  assert.deepEqual(result, updated);
  assert.deepEqual(calls, [
    { method: 'from', table: 'profiles' },
    { method: 'update', patch: {
      display_name: 'Pilot',
      default_mode: 'online',
      default_difficulty: 'hard',
    } },
    { method: 'eq', column: 'id', value: 'auth-user-1' },
    { method: 'select', columns: PROFILE_SELECT },
  ]);
});

test('rejects attempts to modify server-owned profile fields before database access', async () => {
  const { client, calls } = createMockClient();
  const service = createSupabaseProfile(client);
  for (const patch of [
    { games: 999 },
    { wins: 999 },
    { losses: 0 },
    { streak: 999 },
    { best_streak: 999 },
    { credits: 999999 },
    { role: 'admin' },
    { email: 'attacker@example.com' },
    { id: 'another-user' },
  ]) {
    await assert.rejects(() => service.updateMyProfile(patch), /cannot be changed/);
  }
  assert.deepEqual(calls, []);
});

test('validates username, display name, mode, and difficulty', async () => {
  const { client, calls } = createMockClient();
  const service = createSupabaseProfile(client);
  for (const patch of [
    { username: 'ab' },
    { username: 'bad name' },
    { display_name: 'x'.repeat(25) },
    { default_mode: 'ranked' },
    { default_difficulty: 'impossible' },
  ]) {
    await assert.rejects(() => service.updateMyProfile(patch));
  }
  assert.deepEqual(calls, []);
});

test('requires authentication before updating profile', async () => {
  const { client, calls } = createMockClient({ user: null });
  await assert.rejects(
    () => createSupabaseProfile(client).updateMyProfile({ display_name: 'Pilot' }),
    /must be signed in/,
  );
  assert.deepEqual(calls, []);
});
