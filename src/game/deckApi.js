import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { MAX_COPIES } from './deckStore';
import { supabaseDecks } from './supabaseDecks';

const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

const isSupabaseUser = (user) => Boolean(user?.id && user?.email);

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
    const raw = record?.cards;
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
    const object = Array.isArray(parsed)
      ? Object.fromEntries(parsed.filter((entry) => Array.isArray(entry) && entry.length >= 2))
      : parsed;
    return sanitizeDeck(object);
  } catch (err) {
    return {};
  }
}

const deckForSupabase = (deck) => Object.entries(sanitizeDeck(deck));

export async function listDecks(user) {
  if (!user?.email) return [];
  if (isSupabaseUser(user)) return supabaseDecks.listDecks();
  const page = await db.entities.Deck.filter(
    { owner_email: user.email },
    { sort: '-created_date', limit: 30 }
  );
  return page.items || [];
}

export async function clearActive(user) {
  if (!user?.email) return;
  if (isSupabaseUser(user)) return;
  await db.entities.Deck.updateMany(
    { owner_email: user.email, is_active: true },
    { $set: { is_active: false } }
  );
}

export async function createDeck(user, name, deck) {
  if (!user?.email) throw new Error('Sign in before saving a deck.');
  await clearActive(user);
  const cleanDeck = sanitizeDeck(deck);
  const payload = {
    owner_email: user.email.toLowerCase(),
    name: name || 'My deck',
    is_active: true,
  };
  if (isSupabaseUser(user)) return supabaseDecks.saveDeck({ name: payload.name, deck: cleanDeck });
  return db.entities.Deck.create({ ...payload, cards: JSON.stringify(cleanDeck) });
}

export async function updateDeck(user, id, { name, deck }) {
  const cleanDeck = sanitizeDeck(deck);
  const patch = { is_active: true };
  if (name) patch.name = name;
  await clearActive(user);
  if (isSupabaseUser(user)) return supabaseDecks.saveDeck({ id, name: name || 'My deck', deck: cleanDeck });
  return db.entities.Deck.update(id, { ...patch, cards: JSON.stringify(cleanDeck) });
}

export async function deleteDeck(id, user) {
  if (user?.id && user?.email) return supabaseDecks.deleteDeck(id);
  return db.entities.Deck.delete(id);
}

/** The card list ([id, count] pairs) of the deck marked active, or null. */
export async function loadActiveDeck(user) {
  if (!user?.email) return null;
  if (isSupabaseUser(user)) return supabaseDecks.loadActiveDeck();
  const rows = await listDecks(user);
  const record = rows.find((row) => row.is_active);
  if (!record) return null;
  const list = Object.entries(deckFromRecord(record));
  return list.length ? list : null;
}
