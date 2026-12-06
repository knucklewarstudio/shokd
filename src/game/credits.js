const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { CARDS } from './cards';
import { fetchProfile } from './profile';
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
    blurb: 'Five cards \u2014 everything the pool has left.',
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
  const profile = await fetchProfile(user);
  return { profile, credits: profile?.credits || 0 };
}

/** Spends credits and unlocks the cards the pack pulls. */
export async function openPack(user, pack) {
  if (!user?.email) throw new Error('Sign in to open packs');
  const profile = await fetchProfile(user);
  if (!profile) throw new Error('Sign in to open packs');
  if ((profile.credits || 0) < pack.cost) throw new Error('Not enough credits yet');

  const owned = await loadUnlocks(user);
  const pool = lockedPool(owned, pack.set || 'core');
  if (!pool.length) throw new Error('Every card in this set is already unlocked');

  const working = [...pool];
  const picks = [];
  for (let i = 0; i < pack.pulls && working.length; i += 1) {
    picks.push(working.splice(Math.floor(Math.random() * working.length), 1)[0]);
  }

  await db.entities.CardUnlock.bulkCreate(
    picks.map((cardId) => ({ user_email: user.email, card_id: cardId }))
  );
  await db.entities.PlayerProfile.update(profile.id, {
    credits: (profile.credits || 0) - pack.cost,
  });

  return picks.map((cardId) => CARDS[cardId]).filter(Boolean);
}