import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAuthReturnTo } from '../src/lib/supabaseAuthRedirects.js';

test('return path stays within the configured GitHub Pages base path', () => {
  assert.equal(resolveAuthReturnTo('/profile?tab=decks', '/shokd/'), '/shokd/profile?tab=decks');
  assert.equal(resolveAuthReturnTo('/shokd/friends', '/shokd/'), '/shokd/friends');
});

test('external and malformed return destinations fall back to the app base', () => {
  assert.equal(resolveAuthReturnTo('https://attacker.example/steal', '/shokd/'), '/shokd/');
  assert.equal(resolveAuthReturnTo('//attacker.example/path', '/shokd/'), '/shokd/');
  assert.equal(resolveAuthReturnTo('\\\\attacker.example\\path', '/shokd/'), '/shokd/');
});

test('auth credentials and callback parameters are stripped from return destinations', () => {
  assert.equal(
    resolveAuthReturnTo('/shokd/profile?tab=decks&access_token=secret&code=abc&type=recovery', '/shokd/'),
    '/shokd/profile?tab=decks',
  );
});
