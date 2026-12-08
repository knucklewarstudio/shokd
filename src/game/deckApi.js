import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { MAX_COPIES } from './deckStore';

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
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase.from('decks').select('*')
      .eq('owner_email', user.email.toLowerCase())
      .order('created_at', { ascending: false }).limit(30);
    if (error) throw error;
    return data || [];
  }
  const page = await db.entities.Deck.filter(
    { owner_email: user.email },
    { sort: '-created_date', limit: 30 }
  );
  return page.items || [];
}

export async function clearActive(user) {
  if (!user?.email) return;
  if (isSupabaseUser(user)) {
    const { error } = await supabase.from('decks').update({ is_active: false })
      .eq('owner_email', user.email.toLowerCase()).eq('is_active', true);
    if (error) throw error;
    return;
  }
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
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase.from('decks').insert({
      ...payload,
      cards: deckForSupabase(cleanDeck),
    }).select().single();
    if (error) throw error;
    return data;
  }
  return db.entities.Deck.create({ ...payload, cards: JSON.stringify(cleanDeck) });
}

export async function updateDeck(user, id, { name, deck }) {
  const cleanDeck = sanitizeDeck(deck);
  const patch = { is_active: true };
  if (name) patch.name = name;
  await clearActive(user);
  if (isSupabaseUser(user)) {
    const { data, error } = await supabase.from('decks').update({
      ...patch,
      cards: deckForSupabase(cleanDeck),
    }).eq('id', id).eq('owner_email', user.email.toLowerCase()).select().single();
    if (error) throw error;
    return data;
  }
  return db.entities.Deck.update(id, { ...patch, cards: JSON.stringify(cleanDeck) });
}

export async function deleteDeck(id, user) {
  if (user?.id && user?.email) {
    const { error } = await supabase.from('decks').delete()
      .eq('id', id).eq('owner_email', user.email.toLowerCase());
    if (error) throw error;
    return;
  }
  return db.entities.Deck.delete(id);
}

/** The card list ([id, count] pairs) of the deck marked active, or null. */
export async function loadActiveDeck(user) {
  if (!user?.email) return null;
  const rows = await listDecks(user);
  const record = rows.find((row) => row.is_active);
  if (!record) return null;
  const list = Object.entries(deckFromRecord(record));
  return list.length ? list : null;
}
