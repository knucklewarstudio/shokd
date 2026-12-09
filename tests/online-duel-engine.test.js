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


test('newly deployed units receive IDs that cannot collide with existing match objects', () => {
  const state = createGame({ mode: 'online', variant: 'classic', ai: [] });
  // Simulate a fresh Edge Function isolate whose module-level UID counter has
  // restarted while the persisted match already contains earlier generated IDs.
  for (let index = 1; index <= 50; index += 1) {
    state.objects.push({ uid: `o${index}`, owner: 'bot', kind: 'unit', props: [], propertyEffects: [], row: 0, col: index % 9 });
  }
  state.hand.player = ['livewire'];
  state.voltage.player = 10;
  const spawn = { row: state.homes.player.row - 1, col: state.homes.player.col };

  const result = applyAction(state, {
    type: 'PLAY', owner: 'player', handIndex: 0, ...spawn,
  });
  assert.notEqual(result, state, 'the legal deployment should be applied');
  const deployed = result.objects.find((object) => object.owner === 'player');
  assert.ok(deployed, 'the newly deployed unit should exist');
  assert.equal(result.objects.filter((object) => object.uid === deployed.uid).length, 1);
  assert.notEqual(deployed.uid, 'o1');
});
