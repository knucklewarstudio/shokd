import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseAuth, validateUsername } from '../src/lib/supabaseAuthCore.js';

function createMockClient() {
  const calls = [];
  const auth = {};
  for (const method of [
    'signUp', 'signInWithPassword', 'signInWithOtp', 'signInWithOAuth', 'signOut', 'getUser',
    'getSession', 'onAuthStateChange', 'resetPasswordForEmail', 'updateUser', 'resend',
  ]) {
    auth[method] = (...args) => {
      calls.push({ method, args });
      return Promise.resolve({ data: { method }, error: null });
    };
  }
  return { client: { auth }, calls };
}

test('username validation enforces the profile constraint', () => {
  assert.equal(validateUsername('Player_01'), 'Player_01');
  for (const value of ['ab', 'this_username_is_way_too_long', 'two words', 'bad-name', '']) {
    assert.throws(() => validateUsername(value));
  }
});

test('signup stores username as auth metadata and uses email confirmation redirect', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.signUp({
    email: ' player@example.com ',
    password: 'password123',
    username: 'Player_01',
    emailRedirectTo: 'https://game.example/auth/callback',
  });
  assert.deepEqual(calls[0], {
    method: 'signUp',
    args: [{
      email: 'player@example.com',
      password: 'password123',
      options: {
        data: { username: 'Player_01' },
        emailRedirectTo: 'https://game.example/auth/callback',
      },
    }],
  });
});

test('existing account claim normalizes email and requests verification redirect', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.claimExistingAccount({
    email: ' Old.Player@Example.com ',
    username: 'OldPlayer',
    password: 'new-password-123',
    emailRedirectTo: 'https://game.example/claim-account?confirmed=1',
  });
  assert.deepEqual(calls[0], {
    method: 'signUp',
    args: [{
      email: 'old.player@example.com',
      password: 'new-password-123',
      options: { data: { username: 'OldPlayer' }, emailRedirectTo: 'https://game.example/claim-account?confirmed=1' },
    }],
  });
});

test('existing account claim rejects invalid email and weak password before network calls', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await assert.rejects(() => auth.claimExistingAccount({
    email: 'not-an-email',
    username: 'OldPlayer',
    password: 'new-password-123',
  }));
  await assert.rejects(() => auth.claimExistingAccount({
    email: 'player@example.com',
    username: 'OldPlayer',
    password: 'short',
  }));
  assert.equal(calls.length, 0);
});

test('password login and Google OAuth use Supabase Auth', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.signInWithPassword({ email: ' player@example.com ', password: 'secret' });
  await auth.signInWithGoogle('https://game.example/profile');
  assert.equal(calls[0].method, 'signInWithPassword');
  assert.equal(calls[0].args[0].email, 'player@example.com');
  assert.deepEqual(calls[1], {
    method: 'signInWithOAuth',
    args: [{ provider: 'google', options: { redirectTo: 'https://game.example/profile' } }],
  });
});

test('magic link login normalizes email, disables implicit signup, and sets redirect', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.requestMagicLink(' Player@Example.com ', 'https://game.example/auth/callback');
  assert.deepEqual(calls[0], {
    method: 'signInWithOtp',
    args: [{
      email: 'player@example.com',
      options: {
        shouldCreateUser: false,
        emailRedirectTo: 'https://game.example/auth/callback',
      },
    }],
  });
});

test('magic link login rejects invalid email before sending', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await assert.rejects(() => auth.requestMagicLink('not-an-email', 'https://game.example/auth/callback'));
  assert.equal(calls.length, 0);
});

test('password recovery, update, and confirmation resend delegate to Supabase', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.requestPasswordReset(' player@example.com ', 'https://game.example/reset-password');
  await auth.updatePassword('newpassword123');
  await auth.resendSignupConfirmation(' player@example.com ', 'https://game.example/');
  assert.equal(calls[0].method, 'resetPasswordForEmail');
  assert.equal(calls[0].args[0], 'player@example.com');
  assert.deepEqual(calls[1], { method: 'updateUser', args: [{ password: 'newpassword123' }] });
  assert.equal(calls[2].method, 'resend');
  assert.equal(calls[2].args[0].type, 'signup');
});

test('rejects invalid usernames and weak passwords before network calls', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await assert.rejects(() => auth.signUp({ email: 'a@b.com', password: 'password123', username: 'x!' }));
  await assert.rejects(() => auth.updatePassword('short'));
  assert.equal(calls.length, 0);
});

test('session and auth-state methods are exposed without changing callback semantics', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  const callback = () => {};
  await auth.getUser();
  await auth.getSession();
  auth.onAuthStateChange(callback);
  await auth.signOut();
  assert.deepEqual(calls.map(call => call.method), ['getUser', 'getSession', 'onAuthStateChange', 'signOut']);
  assert.equal(calls[2].args[0], callback);
});

test('legacy claim rejects an invalid username when one is provided', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await assert.rejects(() => auth.claimExistingAccount({
    email: 'player@example.com',
    password: 'password123',
    username: 'not valid',
  }));
  assert.equal(calls.length, 0);
});

test('legacy Base44 claim remains compatible when no username is supplied', async () => {
  const { client, calls } = createMockClient();
  const auth = createSupabaseAuth(client);
  await auth.claimExistingAccount({
    email: 'player@example.com',
    password: 'password123',
    emailRedirectTo: 'https://game.example/claim-account/complete',
  });
  assert.deepEqual(calls[0].args[0].options, {
    emailRedirectTo: 'https://game.example/claim-account/complete',
  });
});
