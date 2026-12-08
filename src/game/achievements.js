const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { fetchProfile } from './profile';
import { loadUnlocks, lockedPool } from './unlocks';
import { CREDITS_PER_ACHIEVEMENT } from './credits';
import { ensureCardSets, getCardSets } from './cardSets';

export const ACHIEVEMENTS = [
  {
    id: 'first_discharge',
    name: 'First Discharge',
    desc: 'Win your first recorded match.',
    metric: 'wins',
    goal: 1,
  },
  {
    id: 'grid_veteran',
    name: 'Grid Veteran',
    desc: 'Finish 10 recorded matches.',
    metric: 'games',
    goal: 10,
  },
  {
    id: 'live_wire',
    name: 'Live Wire',
    desc: 'Win 3 matches in a row.',
    metric: 'bestStreak',
    goal: 3,
  },
  {
    id: 'relay_runner',
    name: 'Relay Runner',
    desc: 'Win a Control match on Relay points.',
    metric: 'controlWins',
    goal: 1,
  },
  {
    id: 'silent_contract',
    name: 'Silent Contract',
    desc: 'Close a contract in Assassins.',
    metric: 'assassinWins',
    goal: 1,
  },
  {
    id: 'brownout',
    name: 'Brownout',
    desc: 'Win a match inside 15 turns.',
    metric: 'fastWins',
    goal: 1,
  },
  {
    id: 'overclocked',
    name: 'Overclocked',
    desc: 'Beat the bot on Overclocked difficulty.',
    metric: 'hardWins',
    goal: 1,
  },
  {
    id: 'duelist',
    name: 'Duelist',
    desc: 'Win an online match.',
    metric: 'onlineWins',
    goal: 1,
  },
  {
    id: 'deck_architect',
    name: 'Deck Architect',
    desc: 'Save 3 decks to your account.',
    metric: 'decks',
    goal: 3,
  },
  {
    id: 'connected_circuit',
    name: 'Connected Circuit',
    desc: 'Add 3 friends to your circuit.',
    metric: 'friends',
    goal: 3,
  },
  {
    id: 'collector',
    name: 'Collector',
    desc: 'Open 5 Supply crates.',
    metric: 'unlocked',
    goal: 5,
  },
  {
    id: 'scrap_heap',
    name: 'Scrap Heap',
    desc: 'Pull 3 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 3,
    set: 'robots',
  },
  {
    id: 'workshop_foreman',
    name: 'Workshop Foreman',
    desc: 'Pull 8 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 8,
    set: 'robots',
  },
  {
    id: 'map_roamer',
    name: 'Map Roamer',
    desc: 'Finish 3 matches on custom maps.',
    metric: 'customMapGames',
    goal: 3,
  },
  {
    id: 'cartographer',
    name: 'Cartographer',
    desc: 'Play matches on 5 different custom maps.',
    metric: 'distinctCustomMaps',
    goal: 5,
  },
  {
    id: 'starfarer',
    name: 'Starfarer',
    desc: 'Pull 3 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 3,
    set: 'tothestars',
  },
  {
    id: 'deep_space_explorer',
    name: 'Deep Space Explorer',
    desc: 'Pull 8 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 8,
    set: 'tothestars',
  },
];

/** Name shown for a crate that comes from a claimed achievement. */
const SET_CRATE_NAMES = { core: 'supply', robots: 'Robots Activate', tothestars: 'To the Stars' };
export const crateSetName = (claim) => SET_CRATE_NAMES[claim?.card_set || 'core'] || 'collector';

function blankAchievements() {
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    progress: 0,
    done: false,
    claimed: false,
  }));
}

/** Achievement progress, unopened crates and the cards already unlocked. */
export async function loadAchievementData(user) {
  await ensureCardSets();
  const toTheStarsLive = getCardSets().some(
    (record) => String(record.key || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === 'tothestars' &&
      record.is_active === true && Number(record.crate_cost || 250) > 0
  );
  const visibleAchievements = ACHIEVEMENTS.filter(
    (achievement) => achievement.set !== 'tothestars' || toTheStarsLive
  );
  if (!user?.email) {
    return { achievements: blankAchievements().filter((achievement) => achievement.set !== 'tothestars' || toTheStarsLive), crates: [], unlocked: [], signedIn: false };
  }

  const [profile, resultsPage, decksPage, friendsPage, unlocked, claimPage] = await Promise.all([
    fetchProfile(user),
    db.entities.MatchResult.filter(
      { player_email: user.email },
      { sort: '-created_date', limit: 200 }
    ),
    db.entities.Deck.filter({ owner_email: user.email }, { limit: 30 }),
    db.entities.Friendship.filter({ user_email: user.email }, { limit: 50 }),
    loadUnlocks(user),
    supabase.from('achievement_claims').select('id,achievement_id,card_set,crate_opened,card_id,created_at').eq('user_email', user.email.toLowerCase()).limit(100),
  ]);

  const results = resultsPage.items || [];
  if (claimPage.error) throw claimPage.error;
  const claims = claimPage.data || [];
  const claimedIds = new Set(claims.map((claim) => claim.achievement_id));

  const customMapResults = results.filter((row) => {
    const mapId = row.map_id || row.mapId;
    return Boolean(mapId && !['open', 'killbox'].includes(String(mapId).toLowerCase()));
  });
  const distinctCustomMaps = new Set(
    customMapResults.map((row) => row.map_id || row.mapId)
  ).size;

  const metrics = {
    customMapGames: customMapResults.length,
    distinctCustomMaps,
    wins: profile?.wins || 0,
    games: profile?.games || 0,
    bestStreak: profile?.best_streak || 0,
    controlWins: results.filter((row) => row.won && row.variant === 'control').length,
    assassinWins: results.filter((row) => row.won && row.variant === 'assassins').length,
    fastWins: results.filter((row) => row.won && (row.turns || 99) <= 15).length,
    hardWins: results.filter((row) => row.won && row.difficulty === 'hard').length,
    onlineWins: results.filter((row) => row.won && row.mode === 'online').length,
    decks: (decksPage.items || []).length,
    friends: (friendsPage.items || []).length,
    unlocked: unlocked.length,
    robotCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'robots').length,
    starCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'tothestars').length,
  };

  const achievements = visibleAchievements.map((achievement) => {
    const progress = metrics[achievement.metric] || 0;
    return {
      ...achievement,
      progress,
      done: progress >= achievement.goal,
      claimed: claimedIds.has(achievement.id),
    };
  });

  return {
    achievements,
    crates: claims.filter((claim) => !claim.crate_opened),
    unlocked,
    signedIn: true,
  };
}

export async function claimAchievement(user, achievementId) {
  if (!user?.id || !user?.email) return null;
  const achievement = ACHIEVEMENTS.find((entry) => entry.id === achievementId);
  if (!achievement) throw new Error('Unknown achievement');
  const { data, error } = await supabase.rpc('claim_achievement_reward', {
    p_achievement_id: achievementId,
    p_card_set: achievement.set || 'core',
  });
  if (error) throw error;
  return data?.claim || null;
}onst db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { fetchProfile } from './profile';
import { loadUnlocks, lockedPool } from './unlocks';
import { CREDITS_PER_ACHIEVEMENT } from './credits';
import { ensureCardSets, getCardSets } from './cardSets';

export const ACHIEVEMENTS = [
  {
    id: 'first_discharge',
    name: 'First Discharge',
    desc: 'Win your first recorded match.',
    metric: 'wins',
    goal: 1,
  },
  {
    id: 'grid_veteran',
    name: 'Grid Veteran',
    desc: 'Finish 10 recorded matches.',
    metric: 'games',
    goal: 10,
  },
  {
    id: 'live_wire',
    name: 'Live Wire',
    desc: 'Win 3 matches in a row.',
    metric: 'bestStreak',
    goal: 3,
  },
  {
    id: 'relay_runner',
    name: 'Relay Runner',
    desc: 'Win a Control match on Relay points.',
    metric: 'controlWins',
    goal: 1,
  },
  {
    id: 'silent_contract',
    name: 'Silent Contract',
    desc: 'Close a contract in Assassins.',
    metric: 'assassinWins',
    goal: 1,
  },
  {
    id: 'brownout',
    name: 'Brownout',
    desc: 'Win a match inside 15 turns.',
    metric: 'fastWins',
    goal: 1,
  },
  {
    id: 'overclocked',
    name: 'Overclocked',
    desc: 'Beat the bot on Overclocked difficulty.',
    metric: 'hardWins',
    goal: 1,
  },
  {
    id: 'duelist',
    name: 'Duelist',
    desc: 'Win an online match.',
    metric: 'onlineWins',
    goal: 1,
  },
  {
    id: 'deck_architect',
    name: 'Deck Architect',
    desc: 'Save 3 decks to your account.',
    metric: 'decks',
    goal: 3,
  },
  {
    id: 'connected_circuit',
    name: 'Connected Circuit',
    desc: 'Add 3 friends to your circuit.',
    metric: 'friends',
    goal: 3,
  },
  {
    id: 'collector',
    name: 'Collector',
    desc: 'Open 5 Supply crates.',
    metric: 'unlocked',
    goal: 5,
  },
  {
    id: 'scrap_heap',
    name: 'Scrap Heap',
    desc: 'Pull 3 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 3,
    set: 'robots',
  },
  {
    id: 'workshop_foreman',
    name: 'Workshop Foreman',
    desc: 'Pull 8 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 8,
    set: 'robots',
  },
  {
    id: 'map_roamer',
    name: 'Map Roamer',
    desc: 'Finish 3 matches on custom maps.',
    metric: 'customMapGames',
    goal: 3,
  },
  {
    id: 'cartographer',
    name: 'Cartographer',
    desc: 'Play matches on 5 different custom maps.',
    metric: 'distinctCustomMaps',
    goal: 5,
  },
  {
    id: 'starfarer',
    name: 'Starfarer',
    desc: 'Pull 3 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 3,
    set: 'tothestars',
  },
  {
    id: 'deep_space_explorer',
    name: 'Deep Space Explorer',
    desc: 'Pull 8 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 8,
    set: 'tothestars',
  },
];

/** Name shown for a crate that comes from a claimed achievement. */
const SET_CRATE_NAMES = { core: 'supply', robots: 'Robots Activate', tothestars: 'To the Stars' };
export const crateSetName = (claim) => SET_CRATE_NAMES[claim?.card_set || 'core'] || 'collector';

function blankAchievements() {
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    progress: 0,
    done: false,
    claimed: false,
  }));
}

/** Achievement progress, unopened crates and the cards already unlocked. */
export async function loadAchievementData(user) {
  await ensureCardSets();
  const toTheStarsLive = getCardSets().some(
    (record) => String(record.key || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === 'tothestars' &&
      record.is_active === true && Number(record.crate_cost || 250) > 0
  );
  const visibleAchievements = ACHIEVEMENTS.filter(
    (achievement) => achievement.set !== 'tothestars' || toTheStarsLive
  );
  if (!user?.email) {
    return { achievements: blankAchievements().filter((achievement) => achievement.set !== 'tothestars' || toTheStarsLive), crates: [], unlocked: [], signedIn: false };
  }

  const [profile, resultsPage, decksPage, friendsPage, unlocked, claimPage] = await Promise.all([
    fetchProfile(user),
    db.entities.MatchResult.filter(
      { player_email: user.email },
      { sort: '-created_date', limit: 200 }
    ),
    db.entities.Deck.filter({ owner_email: user.email }, { limit: 30 }),
    db.entities.Friendship.filter({ user_email: user.email }, { limit: 50 }),
    loadUnlocks(user),
    supabase.from('achievement_claims').select('id,achievement_id,card_set,crate_opened,card_id,created_at').eq('user_email', user.email.toLowerCase()).limit(100),
  ]);

  const results = resultsPage.items || [];
  if (claimPage.error) throw claimPage.error;
  const claims = claimPage.data || [];
  const claimedIds = new Set(claims.map((claim) => claim.achievement_id));

  const customMapResults = results.filter((row) => {
    const mapId = row.map_id || row.mapId;
    return Boolean(mapId && !['open', 'killbox'].includes(String(mapId).toLowerCase()));
  });
  const distinctCustomMaps = new Set(
    customMapResults.map((row) => row.map_id || row.mapId)
  ).size;

  const metrics = {
    customMapGames: customMapResults.length,
    distinctCustomMaps,
    wins: profile?.wins || 0,
    games: profile?.games || 0,
    bestStreak: profile?.best_streak || 0,
    controlWins: results.filter((row) => row.won && row.variant === 'control').length,
    assassinWins: results.filter((row) => row.won && row.variant === 'assassins').length,
    fastWins: results.filter((row) => row.won && (row.turns || 99) <= 15).length,
    hardWins: results.filter((row) => row.won && row.difficulty === 'hard').length,
    onlineWins: results.filter((row) => row.won && row.mode === 'online').length,
    decks: (decksPage.items || []).length,
    friends: (friendsPage.items || []).length,
    unlocked: unlocked.length,
    robotCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'robots').length,
    starCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'tothestars').length,
  };

  const achievements = visibleAchievements.map((achievement) => {
    const progress = metrics[achievement.metric] || 0;
    return {
      ...achievement,
      progress,
      done: progress >= achievement.goal,
      claimed: claimedIds.has(achievement.id),
    };
  });

  return {
    achievements,
    crates: claims.filter((claim) => !claim.crate_opened),
    unlocked,
    signedIn: true,
  };
}

export async function claimAchievement(user, achievementId) {
  if (!user?.email) return null;
  const achievement = ACHIEVEMENTS.find((entry) => entry.id === achievementId);
  const claim = await db.entities.AchievementClaim.create({
    user_email: user.email,
    achievement_id: achievementId,
    card_set: achievement?.set || 'core',
    crate_opened: false,
  });
  // Every claimed achievement pays credits towards the Pack store.
  const profile = await fetchProfile(user);
  if (profile) {
    await db.entities.PlayerProfile.update(profile.id, {
      credits: (profile.credits || 0) + CREDITS_PER_ACHIEVEMENT,
    });
  }
  return claim;
}

/** Opens one crate: unlocks a random locked card. Returns the card id, or null when all are owned. */
export async function openCrate(user, claim) {
  if (!user?.id || !claim?.id) return null;
  const owned = await loadUnlocks(user);
  const pool = lockedPool(owned, claim.card_set || 'core');
  const cardId = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  const { data, error } = await supabase.rpc('open_player_crate', {
    p_claim_id: claim.id,
    p_card_id: cardId,
  });
  if (error) throw error;
  return data?.card_id || null;
}onst db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { fetchProfile } from './profile';
import { loadUnlocks, lockedPool } from './unlocks';
import { CREDITS_PER_ACHIEVEMENT } from './credits';
import { ensureCardSets, getCardSets } from './cardSets';

export const ACHIEVEMENTS = [
  {
    id: 'first_discharge',
    name: 'First Discharge',
    desc: 'Win your first recorded match.',
    metric: 'wins',
    goal: 1,
  },
  {
    id: 'grid_veteran',
    name: 'Grid Veteran',
    desc: 'Finish 10 recorded matches.',
    metric: 'games',
    goal: 10,
  },
  {
    id: 'live_wire',
    name: 'Live Wire',
    desc: 'Win 3 matches in a row.',
    metric: 'bestStreak',
    goal: 3,
  },
  {
    id: 'relay_runner',
    name: 'Relay Runner',
    desc: 'Win a Control match on Relay points.',
    metric: 'controlWins',
    goal: 1,
  },
  {
    id: 'silent_contract',
    name: 'Silent Contract',
    desc: 'Close a contract in Assassins.',
    metric: 'assassinWins',
    goal: 1,
  },
  {
    id: 'brownout',
    name: 'Brownout',
    desc: 'Win a match inside 15 turns.',
    metric: 'fastWins',
    goal: 1,
  },
  {
    id: 'overclocked',
    name: 'Overclocked',
    desc: 'Beat the bot on Overclocked difficulty.',
    metric: 'hardWins',
    goal: 1,
  },
  {
    id: 'duelist',
    name: 'Duelist',
    desc: 'Win an online match.',
    metric: 'onlineWins',
    goal: 1,
  },
  {
    id: 'deck_architect',
    name: 'Deck Architect',
    desc: 'Save 3 decks to your account.',
    metric: 'decks',
    goal: 3,
  },
  {
    id: 'connected_circuit',
    name: 'Connected Circuit',
    desc: 'Add 3 friends to your circuit.',
    metric: 'friends',
    goal: 3,
  },
  {
    id: 'collector',
    name: 'Collector',
    desc: 'Open 5 Supply crates.',
    metric: 'unlocked',
    goal: 5,
  },
  {
    id: 'scrap_heap',
    name: 'Scrap Heap',
    desc: 'Pull 3 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 3,
    set: 'robots',
  },
  {
    id: 'workshop_foreman',
    name: 'Workshop Foreman',
    desc: 'Pull 8 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 8,
    set: 'robots',
  },
  {
    id: 'map_roamer',
    name: 'Map Roamer',
    desc: 'Finish 3 matches on custom maps.',
    metric: 'customMapGames',
    goal: 3,
  },
  {
    id: 'cartographer',
    name: 'Cartographer',
    desc: 'Play matches on 5 different custom maps.',
    metric: 'distinctCustomMaps',
    goal: 5,
  },
  {
    id: 'starfarer',
    name: 'Starfarer',
    desc: 'Pull 3 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 3,
    set: 'tothestars',
  },
  {
    id: 'deep_space_explorer',
    name: 'Deep Space Explorer',
    desc: 'Pull 8 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 8,
    set: 'tothestars',
  },
];

/** Name shown for a crate that comes from a claimed achievement. */
const SET_CRATE_NAMES = { core: 'supply', robots: 'Robots Activate', tothestars: 'To the Stars' };
export const crateSetName = (claim) => SET_CRATE_NAMES[claim?.card_set || 'core'] || 'collector';

function blankAchievements() {
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    progress: 0,
    done: false,
    claimed: false,
  }));
}

/** Achievement progress, unopened crates and the cards already unlocked. */
export async function loadAchievementData(user) {
  await ensureCardSets();
  const toTheStarsLive = getCardSets().some(
    (record) => String(record.key || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === 'tothestars' &&
      record.is_active === true && Number(record.crate_cost || 250) > 0
  );
  const visibleAchievements = ACHIEVEMENTS.filter(
    (achievement) => achievement.set !== 'tothestars' || toTheStarsLive
  );
  if (!user?.email) {
    return { achievements: blankAchievements().filter((achievement) => achievement.set !== 'tothestars' || toTheStarsLive), crates: [], unlocked: [], signedIn: false };
  }

  const [profile, resultsPage, decksPage, friendsPage, unlocked, claimPage] = await Promise.all([
    fetchProfile(user),
    db.entities.MatchResult.filter(
      { player_email: user.email },
      { sort: '-created_date', limit: 200 }
    ),
    db.entities.Deck.filter({ owner_email: user.email }, { limit: 30 }),
    db.entities.Friendship.filter({ user_email: user.email }, { limit: 50 }),
    loadUnlocks(user),
    supabase.from('achievement_claims').select('id,achievement_id,card_set,crate_opened,card_id,created_at').eq('user_email', user.email.toLowerCase()).limit(100),
  ]);

  const results = resultsPage.items || [];
  if (claimPage.error) throw claimPage.error;
  const claims = claimPage.data || [];
  const claimedIds = new Set(claims.map((claim) => claim.achievement_id));

  const customMapResults = results.filter((row) => {
    const mapId = row.map_id || row.mapId;
    return Boolean(mapId && !['open', 'killbox'].includes(String(mapId).toLowerCase()));
  });
  const distinctCustomMaps = new Set(
    customMapResults.map((row) => row.map_id || row.mapId)
  ).size;

  const metrics = {
    customMapGames: customMapResults.length,
    distinctCustomMaps,
    wins: profile?.wins || 0,
    games: profile?.games || 0,
    bestStreak: profile?.best_streak || 0,
    controlWins: results.filter((row) => row.won && row.variant === 'control').length,
    assassinWins: results.filter((row) => row.won && row.variant === 'assassins').length,
    fastWins: results.filter((row) => row.won && (row.turns || 99) <= 15).length,
    hardWins: results.filter((row) => row.won && row.difficulty === 'hard').length,
    onlineWins: results.filter((row) => row.won && row.mode === 'online').length,
    decks: (decksPage.items || []).length,
    friends: (friendsPage.items || []).length,
    unlocked: unlocked.length,
    robotCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'robots').length,
    starCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'tothestars').length,
  };

  const achievements = visibleAchievements.map((achievement) => {
    const progress = metrics[achievement.metric] || 0;
    return {
      ...achievement,
      progress,
      done: progress >= achievement.goal,
      claimed: claimedIds.has(achievement.id),
    };
  });

  return {
    achievements,
    crates: claims.filter((claim) => !claim.crate_opened),
    unlocked,
    signedIn: true,
  };
}

export async function claimAchievement(user, achievementId) {
  if (!user?.id || !user?.email) return null;
  const achievement = ACHIEVEMENTS.find((entry) => entry.id === achievementId);
  if (!achievement) throw new Error('Unknown achievement');
  const { data, error } = await supabase.rpc('claim_achievement_reward', {
    p_achievement_id: achievementId,
    p_card_set: achievement.set || 'core',
  });
  if (error) throw error;
  return data?.claim || null;
}onst db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { supabase } from '@/api/supabaseClient';
import { CARDS } from './cards';
import { fetchProfile } from './profile';
import { loadUnlocks, lockedPool } from './unlocks';
import { CREDITS_PER_ACHIEVEMENT } from './credits';
import { ensureCardSets, getCardSets } from './cardSets';

export const ACHIEVEMENTS = [
  {
    id: 'first_discharge',
    name: 'First Discharge',
    desc: 'Win your first recorded match.',
    metric: 'wins',
    goal: 1,
  },
  {
    id: 'grid_veteran',
    name: 'Grid Veteran',
    desc: 'Finish 10 recorded matches.',
    metric: 'games',
    goal: 10,
  },
  {
    id: 'live_wire',
    name: 'Live Wire',
    desc: 'Win 3 matches in a row.',
    metric: 'bestStreak',
    goal: 3,
  },
  {
    id: 'relay_runner',
    name: 'Relay Runner',
    desc: 'Win a Control match on Relay points.',
    metric: 'controlWins',
    goal: 1,
  },
  {
    id: 'silent_contract',
    name: 'Silent Contract',
    desc: 'Close a contract in Assassins.',
    metric: 'assassinWins',
    goal: 1,
  },
  {
    id: 'brownout',
    name: 'Brownout',
    desc: 'Win a match inside 15 turns.',
    metric: 'fastWins',
    goal: 1,
  },
  {
    id: 'overclocked',
    name: 'Overclocked',
    desc: 'Beat the bot on Overclocked difficulty.',
    metric: 'hardWins',
    goal: 1,
  },
  {
    id: 'duelist',
    name: 'Duelist',
    desc: 'Win an online match.',
    metric: 'onlineWins',
    goal: 1,
  },
  {
    id: 'deck_architect',
    name: 'Deck Architect',
    desc: 'Save 3 decks to your account.',
    metric: 'decks',
    goal: 3,
  },
  {
    id: 'connected_circuit',
    name: 'Connected Circuit',
    desc: 'Add 3 friends to your circuit.',
    metric: 'friends',
    goal: 3,
  },
  {
    id: 'collector',
    name: 'Collector',
    desc: 'Open 5 Supply crates.',
    metric: 'unlocked',
    goal: 5,
  },
  {
    id: 'scrap_heap',
    name: 'Scrap Heap',
    desc: 'Pull 3 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 3,
    set: 'robots',
  },
  {
    id: 'workshop_foreman',
    name: 'Workshop Foreman',
    desc: 'Pull 8 machines out of Robots Activate crates.',
    metric: 'robotCards',
    goal: 8,
    set: 'robots',
  },
  {
    id: 'map_roamer',
    name: 'Map Roamer',
    desc: 'Finish 3 matches on custom maps.',
    metric: 'customMapGames',
    goal: 3,
  },
  {
    id: 'cartographer',
    name: 'Cartographer',
    desc: 'Play matches on 5 different custom maps.',
    metric: 'distinctCustomMaps',
    goal: 5,
  },
  {
    id: 'starfarer',
    name: 'Starfarer',
    desc: 'Pull 3 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 3,
    set: 'tothestars',
  },
  {
    id: 'deep_space_explorer',
    name: 'Deep Space Explorer',
    desc: 'Pull 8 cards out of To the Stars crates.',
    metric: 'starCards',
    goal: 8,
    set: 'tothestars',
  },
];

/** Name shown for a crate that comes from a claimed achievement. */
const SET_CRATE_NAMES = { core: 'supply', robots: 'Robots Activate', tothestars: 'To the Stars' };
export const crateSetName = (claim) => SET_CRATE_NAMES[claim?.card_set || 'core'] || 'collector';

function blankAchievements() {
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    progress: 0,
    done: false,
    claimed: false,
  }));
}

/** Achievement progress, unopened crates and the cards already unlocked. */
export async function loadAchievementData(user) {
  await ensureCardSets();
  const toTheStarsLive = getCardSets().some(
    (record) => String(record.key || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === 'tothestars' &&
      record.is_active === true && Number(record.crate_cost || 250) > 0
  );
  const visibleAchievements = ACHIEVEMENTS.filter(
    (achievement) => achievement.set !== 'tothestars' || toTheStarsLive
  );
  if (!user?.email) {
    return { achievements: blankAchievements().filter((achievement) => achievement.set !== 'tothestars' || toTheStarsLive), crates: [], unlocked: [], signedIn: false };
  }

  const [profile, resultsPage, decksPage, friendsPage, unlocked, claimPage] = await Promise.all([
    fetchProfile(user),
    db.entities.MatchResult.filter(
      { player_email: user.email },
      { sort: '-created_date', limit: 200 }
    ),
    db.entities.Deck.filter({ owner_email: user.email }, { limit: 30 }),
    db.entities.Friendship.filter({ user_email: user.email }, { limit: 50 }),
    loadUnlocks(user),
    supabase.from('achievement_claims').select('id,achievement_id,card_set,crate_opened,card_id,created_at').eq('user_email', user.email.toLowerCase()).limit(100),
  ]);

  const results = resultsPage.items || [];
  if (claimPage.error) throw claimPage.error;
  const claims = claimPage.data || [];
  const claimedIds = new Set(claims.map((claim) => claim.achievement_id));

  const customMapResults = results.filter((row) => {
    const mapId = row.map_id || row.mapId;
    return Boolean(mapId && !['open', 'killbox'].includes(String(mapId).toLowerCase()));
  });
  const distinctCustomMaps = new Set(
    customMapResults.map((row) => row.map_id || row.mapId)
  ).size;

  const metrics = {
    customMapGames: customMapResults.length,
    distinctCustomMaps,
    wins: profile?.wins || 0,
    games: profile?.games || 0,
    bestStreak: profile?.best_streak || 0,
    controlWins: results.filter((row) => row.won && row.variant === 'control').length,
    assassinWins: results.filter((row) => row.won && row.variant === 'assassins').length,
    fastWins: results.filter((row) => row.won && (row.turns || 99) <= 15).length,
    hardWins: results.filter((row) => row.won && row.difficulty === 'hard').length,
    onlineWins: results.filter((row) => row.won && row.mode === 'online').length,
    decks: (decksPage.items || []).length,
    friends: (friendsPage.items || []).length,
    unlocked: unlocked.length,
    robotCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'robots').length,
    starCards: unlocked.filter((cardId) => CARDS[cardId]?.set === 'tothestars').length,
  };

  const achievements = visibleAchievements.map((achievement) => {
    const progress = metrics[achievement.metric] || 0;
    return {
      ...achievement,
      progress,
      done: progress >= achievement.goal,
      claimed: claimedIds.has(achievement.id),
    };
  });

  return {
    achievements,
    crates: claims.filter((claim) => !claim.crate_opened),
    unlocked,
    signedIn: true,
  };
}

export async function claimAchievement(user, achievementId) {
  if (!user?.email) return null;
  const achievement = ACHIEVEMENTS.find((entry) => entry.id === achievementId);
  const claim = await db.entities.AchievementClaim.create({
    user_email: user.email,
    achievement_id: achievementId,
    card_set: achievement?.set || 'core',
    crate_opened: false,
  });
  // Every claimed achievement pays credits towards the Pack store.
  const profile = await fetchProfile(user);
  if (profile) {
    await db.entities.PlayerProfile.update(profile.id, {
      credits: (profile.credits || 0) + CREDITS_PER_ACHIEVEMENT,
    });
  }
  return claim;
}

/** Opens one crate: unlocks a random locked card. Returns the card id, or null when all are owned. */
export async function openCrate(user, claim) {
  if (!user?.email || !claim) return null;
  const owned = await loadUnlocks(user);
  const pool = lockedPool(owned, claim.card_set || 'core');
  if (!pool.length) {
    await db.entities.AchievementClaim.update(claim.id, { crate_opened: true });
    return null;
  }
  const cardId = pool[Math.floor(Math.random() * pool.length)];
  await db.entities.CardUnlock.create({ user_email: user.email, card_id: cardId });
  await db.entities.AchievementClaim.update(claim.id, { crate_opened: true, card_id: cardId });
  return cardId;
}