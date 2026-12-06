const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { CARDS } from './cards';
import { MAX_COPIES } from './deckStore';

/** Keeps only real card ids, within the copy limit. */
export function sanitizeDeck(raw) {
  const deck = {};
  if (!raw || typeof raw !== 'object') return deck;
  Object.keys(raw).forEach((cardId) => {
    const count = Math.floor(Number(raw[cardId]) || 0);
    if (CARDS[cardId] && count > 0) deck[cardId] = Math.min(MAX_COPIES, count);
  });
  return deck;
}

export function deckFromRecord(record) {
  try {
    return sanitizeDeck(JSON.parse(record?.cards || '{}'));
  } catch (err) {
    return {};
  }
}

export async function listDecks(user) {
  if (!user?.email) return [];
  const page = await db.entities.Deck.filter(
    { owner_email: user.email },
    { sort: '-created_date', limit: 30 }
  );
  return page.items || [];
}

export async function clearActive(user) {
  if (!user?.email) return;
  await db.entities.Deck.updateMany(
    { owner_email: user.email, is_active: true },
    { $set: { is_active: false } }
  );
}

export async function createDeck(user, name, deck) {
  await clearActive(user);
  return db.entities.Deck.create({
    owner_email: user.email,
    name: name || 'My deck',
    cards: JSON.stringify(deck),
    is_active: true,
  });
}

export async function updateDeck(user, id, { name, deck }) {
  const patch = { cards: JSON.stringify(deck) };
  if (name) patch.name = name;
  await clearActive(user);
  patch.is_active = true;
  return db.entities.Deck.update(id, patch);
}

export async function deleteDeck(id) {
  return db.entities.Deck.delete(id);
}

/** The card list ([id, count] pairs) of the deck marked active, or null. */
export async function loadActiveDeck(user) {
  if (!user?.email) return null;
  const page = await db.entities.Deck.filter(
    { owner_email: user.email, is_active: true },
    { limit: 1 }
  );
  const record = page.items?.[0];
  if (!record) return null;
  const list = Object.entries(deckFromRecord(record));
  return list.length ? list : null;
}