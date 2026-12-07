import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, createGame } from '../src/game/engine.js';

test('creates an online duel with two human-controlled sides', () => {
  const state = createGame({ mode: 'online', variant: 'classic', ai: [] });
  assert.equal(state.mode, 'online');
  assert.equal(state.variant, 'classic');
  assert.deepEqual(state.sides, ['player', 'bot']);
  assert.deepEqual(state.ai, []);
  assert.equal(state.turn, 'player');
});

test('the shared engine rejects actions from the wrong seat', () => {
  const state = createGame({ mode: 'online', variant: 'classic', ai: [] });
  assert.equal(applyAction(state, { type: 'END_TURN', owner: 'bot' }), state);
});

test('the shared engine advances a valid end-turn command', () => {
  const state = createGame({ mode: 'online', variant: 'classic', ai: [] });
  const result = applyAction(state, { type: 'END_TURN', owner: 'player' });
  assert.notEqual(result, state);
  assert.equal(result.turn, 'bot');
  assert.equal(result.turnNumber, 2);
});
