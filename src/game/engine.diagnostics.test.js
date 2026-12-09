import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from './cards.js';
import { getPlayRejectionReason } from './engine.js';

const unitId = Object.keys(CARDS).find((id) => CARDS[id]?.type === 'Unit');
assert.ok(unitId, 'A Unit card must exist for deployment diagnostics tests');

function stateAt(home, objects = []) {
  return {
    turn: 'player',
    sides: ['player', 'bot'],
    rows: 9,
    cols: 9,
    hand: { player: [unitId], bot: [] },
    voltage: { player: CARDS[unitId].cost, bot: 0 },
    homes: {
      player: { owner: 'player', row: home.row, col: home.col, capacity: 10 },
      bot: { owner: 'bot', row: 0, col: 4, capacity: 10 },
    },
    objects,
    destroyed: Array(81).fill(false),
    nodeEffects: {},
  };
}

test('reports an isolated deployment Node as disconnected', () => {
  const state = stateAt({ row: 8, col: 4 });
  assert.equal(getPlayRejectionReason(state, {
    type: 'PLAY', owner: 'player', handIndex: 0, row: 5, col: 5,
  }), 'DEPLOY_NOT_CONNECTED');
});

test('accepts a legal deployment adjacent to the Home Base', () => {
  const state = stateAt({ row: 8, col: 4 });
  assert.equal(getPlayRejectionReason(state, {
    type: 'PLAY', owner: 'player', handIndex: 0, row: 7, col: 4,
  }), null);
});

test('reports insufficient Voltage before checking Node connectivity', () => {
  const state = stateAt({ row: 8, col: 4 });
  state.voltage.player = Math.max(0, CARDS[unitId].cost - 1);
  assert.equal(getPlayRejectionReason(state, {
    type: 'PLAY', owner: 'player', handIndex: 0, row: 7, col: 4,
  }), 'INSUFFICIENT_VOLTAGE');
});

test('reports an occupied Node as unavailable', () => {
  const state = stateAt({ row: 8, col: 4 }, [{
    uid: 'occupied-unit', owner: 'bot', kind: 'unit', row: 7, col: 4, props: [],
  }]);
  assert.equal(getPlayRejectionReason(state, {
    type: 'PLAY', owner: 'player', handIndex: 0, row: 7, col: 4,
  }), 'TARGET_OCCUPIED');
});
