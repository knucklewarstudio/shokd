import { CARDS } from './cards.js';
import { MAX_COPIES } from './deckStore.js';

function toCardPairs(deck) {
  return Object.entries(sanitizeDeck(deck));
}

function fromCardPairs(cards) {
  if (Array.isArray(cards)) return sanitizeDeck(Object.fromEntries(cards));
  // Tolerate legacy object-shaped payloads during the migration window.
  if (cards && typeof cards === 'object') return sanitizeDeck(cards);
  if (typeof cards === 'string') {
    try {
      return fromCardPairs(JSON.parse(cards));
    } catch {
      return {};
    }
  }
  return {};
}

export function sanitizeDeck(raw) {
  const deck = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return deck;
  for (const [cardId, value] of Object.entries(raw)) {
    const count = Math.floor(Number(value) || 0);
    if (CARDS[cardId] && count > 0) deck[cardId] = Math.min(MAX_COPIES, count);
  }
  return deck;
}

export function deckFromSupabaseRecord(record) {
  return fromCardPairs(record?.cards);
}

export function createSupabaseDecks(client) {
  if (!client?.auth || !client?.from || !client?.rpc) {
    throw new TypeError('A Supabase client with Auth, database, and RPC support is required.');
  }

  async function requireUser() {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    if (!data?.user) throw new Error('You must be signed in to access saved decks.');
    return data.user;
  }

  return {
    async listDecks() {
      const user = await requireUser();
      const { data, error } = await client
        .from('decks')
        .select('id,name,cards,is_active,created_at,updated_at')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data || []).map((record) => ({ ...record, cards: JSON.stringify(deckFromSupabaseRecord(record)) }));
    },

    async saveDeck({ id = null, name, deck }) {
      await requireUser();
      const safeName = typeof name === 'string' ? name.trim() : '';
      if (!safeName || safeName.length > 28) {
        throw new Error('Deck name must be between 1 and 28 characters.');
      }
      const cards = toCardPairs(deck);
      const { data, error } = await client.rpc('save_player_deck', {
        deck_id: id,
        deck_name: safeName,
        deck_cards: cards,
      });
      if (error) throw error;
      return { ...data, cards: JSON.stringify(deckFromSupabaseRecord(data)) };
    },

    async deleteDeck(id) {
      const user = await requireUser();
      if (typeof id !== 'string' || !id) throw new Error('A deck ID is required.');
      const { error } = await client
        .from('decks')
        .delete()
        .eq('id', id)
        .eq('owner_id', user.id);
      if (error) throw error;
    },

    async loadActiveDeck() {
      const user = await requireUser();
      const { data, error } = await client
        .from('decks')
        .select('cards')
        .eq('owner_id', user.id)
        .eq('is_active', true)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const pairs = Object.entries(deckFromSupabaseRecord(data));
      return pairs.length ? pairs : null;
    },
  };
}
