import { supabase } from '@/api/supabaseClient';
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

/** Card ids this player has opened from Supabase. */
export async function loadUnlocks(user) {
  if (!user?.id) return [];
  const { data, error } = await supabase
    .from('card_unlocks')
    .select('card_id')
    .eq('user_email', user.email.toLowerCase())
    .limit(1000);
  if (error) throw error;
  return (data || []).map((record) => record.card_id).filter(Boolean);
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
