import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { loadUnlocks, lockedPool } from './unlocks';
import { customPacks, ensureCardSets } from './cardSets';
import { HOLIDAY_CRATE, ensureHolidayCards } from './holiday';
import { getSetting, loadSiteConfig } from './siteConfig';

/** Credits paid out for each claimed achievement. */
export const CREDITS_PER_ACHIEVEMENT = 100;

export const PACKS = [
  {
    id: 'spark',
    name: 'Spark pack',
    cost: 100,
    pulls: 1,
    set: 'core',
    blurb: 'A single card from the collector pool.',
  },
  {
    id: 'surge',
    name: 'Surge pack',
    cost: 250,
    pulls: 3,
    set: 'core',
    blurb: 'Three cards. The quickest way to widen a line.',
  },
  {
    id: 'grid',
    name: 'Grid pack',
    cost: 450,
    pulls: 5,
    set: 'core',
    blurb: 'Five cards — everything the pool has left.',
  },
  {
    id: 'robots',
    name: 'Robots Activate crate',
    cost: 300,
    pulls: 2,
    set: 'robots',
    blurb: 'Two machines from the Robots Activate set.',
  },
];

/** Base packs, a crate for every admin-built set, and the holiday crate while the event is live. */
export async function loadPacks() {
  await Promise.all([ensureCardSets(), loadSiteConfig()]);
  ensureHolidayCards();
  const holiday = getSetting('holiday_theme') === 'on' ? [HOLIDAY_CRATE] : [];
  return [...PACKS, ...customPacks(), ...holiday];
}

export async function loadCredits(user) {
  if (!user?.id) return { profile: null, credits: 0 };
  const { data, error } = await supabase
    .from('profiles')
    .select('id,email,credits')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return { profile: data, credits: Number(data?.credits) || 0 };
}

/** Spends credits and unlocks the selected cards in one server-side transaction. */
export async function openPack(user, pack) {
  if (!user?.id || !user?.email) throw new Error('Sign in to open packs');
  const owned = await loadUnlocks(user);
  const pool = lockedPool(owned, pack.set || 'core');
  if (!pool.length) throw new Error('Every card in this set is already unlocked');

  const working = [...pool];
  const picks = [];
  for (let i = 0; i < pack.pulls && working.length; i += 1) {
    picks.push(working.splice(Math.floor(Math.random() * working.length), 1)[0]);
  }

  const { error } = await supabase.rpc('purchase_player_pack', {
    p_cost: pack.cost,
    p_card_set: pack.set || 'core',
    p_card_ids: picks,
  });
  if (error) throw error;
  return picks.map((cardId) => CARDS[cardId]).filter(Boolean);
}
