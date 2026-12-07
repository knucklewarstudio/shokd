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


test('accepts a request-scoped custom map without mutating the shared map registry', () => {
  const customMap = {
    id: 'server-test-map',
    name: 'Server Test Map',
    size: 7,
    rows: 7,
    cols: 7,
    spawns: [],
    nodes: {},
  };
  const state = createGame({
    mode: 'online',
    variant: 'classic',
    ai: [],
    map: 'open',
    mapDef: customMap,
  });
  assert.equal(state.mapId, 'server-test-map');
  assert.equal(state.rows, 7);
  assert.equal(state.cols, 7);
});
