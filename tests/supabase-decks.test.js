import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseDecks, deckFromSupabaseRecord, sanitizeDeck } from '../src/game/supabaseDeckCore.js';

function mockClient({ user = { id: 'player-uuid' }, rows = [], rpcResult = null } = {}) {
  const calls = [];
  const query = {
    select(columns) { calls.push(['select', columns]); return this; },
    eq(column, value) { calls.push(['eq', column, value]); return this; },
    order(column, options) { calls.push(['order', column, options]); return Promise.resolve({ data: rows, error: null }); },
    limit(value) { calls.push(['limit', value]); return Promise.resolve({ data: rows, error: null }); },
    maybeSingle() { return Promise.resolve({ data: rows[0] || null, error: null }); },
    delete() { calls.push(['delete']); return this; },
  };
  const client = {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from(table) { calls.push(['from', table]); return query; },
    rpc: async (name, args) => { calls.push(['rpc', name, args]); return { data: rpcResult, error: null }; },
  };
  return { client, calls };
}

test('sanitizes card counts and ignores unknown card ids', () => {
  assert.deepEqual(sanitizeDeck({ fluxrunner: 8, unknown_card: 2, embercell: -1 }), { fluxrunner: 3 });
});

test('reads Supabase jsonb card-pair arrays and tolerates legacy object values', () => {
  assert.deepEqual(deckFromSupabaseRecord({ cards: [['fluxrunner', 2]] }), { fluxrunner: 2 });
  assert.deepEqual(deckFromSupabaseRecord({ cards: { fluxrunner: 1 } }), { fluxrunner: 1 });
});

test('lists only the authenticated player decks using UUID ownership', async () => {
  const { client, calls } = mockClient({ rows: [{ id: 'deck-1', name: 'Main', cards: [['fluxrunner', 2]], is_active: true }] });
  const rows = await createSupabaseDecks(client).listDecks();
  assert.equal(rows[0].cards, JSON.stringify({ fluxrunner: 2 }));
  assert.ok(calls.some((call) => call[0] === 'eq' && call[1] === 'owner_id' && call[2] === 'player-uuid'));
});

test('saves decks through the transactional RPC using card-pair jsonb', async () => {
  const saved = { id: 'deck-1', name: 'Main', cards: [['fluxrunner', 2]], is_active: true };
  const { client, calls } = mockClient({ rpcResult: saved });
  const result = await createSupabaseDecks(client).saveDeck({ name: ' Main ', deck: { fluxrunner: 2 } });
  assert.equal(result.id, 'deck-1');
  assert.ok(calls.some((call) => call[0] === 'rpc' && call[1] === 'save_player_deck'
    && call[2].deck_name === 'Main' && call[2].deck_cards[0][0] === 'fluxrunner'));
});

test('rejects unauthenticated reads and writes', async () => {
  const { client, calls } = mockClient({ user: null });
  const service = createSupabaseDecks(client);
  await assert.rejects(() => service.listDecks(), /must be signed in/);
  await assert.rejects(() => service.saveDeck({ name: 'Main', deck: {} }), /must be signed in/);
  assert.deepEqual(calls, []);
});

test('requires a valid deck name before invoking the database', async () => {
  const { client, calls } = mockClient();
  await assert.rejects(() => createSupabaseDecks(client).saveDeck({ name: ' ', deck: {} }), /Deck name/);
  assert.deepEqual(calls, []);
});
