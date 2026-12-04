const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { CARDS, CARD_LIBRARY } from './cards';
import { collectorPoolSets } from './cardSets';

/** Core cards that start locked and come out of crates. */
export const LOCKED_CARDS = [
  'fluxrunner',
  'embercell',
  'glazier',
  'nullfield',
  'ionarc',
  'microcell',
  'turbine',
  'rallypoint',
  'dampen',
];

/** Every card in a crate-only set is locked until it is opened. */
export const isLockedCard = (cardId) => LOCKED_CARDS.includes(cardId) || Boolean(CARDS[cardId]?.set);

/** How many collector cards exist across every set. */
export function totalLocked() {
  return CARD_LIBRARY.filter((card) => isLockedCard(card.id)).length;
}

/** Card ids this player has opened from crates. */
export async function loadUnlocks(user) {
  if (!user?.email) return [];
  const page = await db.entities.CardUnlock.filter({ user_email: user.email }, { limit: 200 });
  return (page.items || []).map((record) => record.card_id).filter(Boolean);
}

/** Cards from the sets the admin added to the collector pool. */
function collectorPoolCards() {
  const keys = collectorPoolSets();
  return CARD_LIBRARY.filter((card) => card.set && keys.includes(card.set)).map((card) => card.id);
}

/** Locked cards still available in one crate set. */
export function lockedPool(unlocked, set = 'core') {
  const owned = new Set(unlocked || []);
  const pool =
    set === 'core'
      ? [...new Set([...LOCKED_CARDS, ...collectorPoolCards()])]
      : CARD_LIBRARY.filter((card) => (card.set || 'core') === set).map((card) => card.id);
  return pool.filter((cardId) => CARDS[cardId] && !owned.has(cardId));
}