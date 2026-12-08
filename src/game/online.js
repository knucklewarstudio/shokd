import supabaseOnlineMatch from './supabaseOnlineMatch.js';


import { createGame } from '@/game/engine';
import { FFA_COLOR_IDS } from '@/game/palette';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Seat-backed fields on a Match record, by side. */
const SIDE_FIELD = { player: 'host', bot: 'guest', ally: 'ally', foe: 'foe', p5: 'p5', p6: 'p6' };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const LOBBY_FORMATS = { duel: 'Duel 1v1', teams: 'Teams 2v2', assassins: 'Assassins', ffa: 'Free-for-all' };
export const SEAT_SIDES = { duel: ['player', 'bot'], teams: ['player', 'bot', 'ally', 'foe'] };
/** Every seat an assassins or free-for-all lobby can hold, in turn order. */
export const SEAT_POOL = ['player', 'bot', 'ally', 'foe', 'p5', 'p6'];
export const SIDE_TEAM = { player: 'lime', ally: 'lime', bot: 'rose', foe: 'rose' };
export const SEAT_LABELS = {
  player: 'Player 1',
  bot: 'Player 2',
  ally: 'Ally',
  foe: 'Opponent',
  p5: 'Player 5',
  p6: 'Player 6',
};

export function generateCode() {
  let out = '';
  for (let i = 0; i < 5; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

/** The stored state keeps only the tail of the log so records stay small. */
export function serializeState(state) {
  return { ...state, log: Array.isArray(state?.log) ? state.log.slice(-18) : [] };
}

export function parseState(raw) {
  if (!raw) return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  try { return JSON.parse(raw); } catch { return null; }
}

export function serializeDeck(list) {
  return Array.isArray(list) ? list : [];
}

export function parseDeck(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw) return [];
  try { const list = JSON.parse(raw); return Array.isArray(list) ? list : []; } catch { return []; }
}

export function displayNameFor(user) {
  if (!user) return 'Player';
  if (user.full_name) return user.full_name;
  return (user.email || '').split('@')[0] || 'Player';
}

/* --------------------------------- seats --------------------------------- */

export const modeOf = (record) =>
  record?.variant === 'ffa' || record?.mode === 'ffa'
    ? 'ffa'
    : record?.variant === 'assassins' || record?.mode === 'assassins'
      ? 'assassins'
      : record?.mode === 'teams'
        ? 'teams'
        : 'duel';

/** Assassins seat 3-6 hunters, free-for-all 2-4 seats; duels and 2v2 have fixed seats. */
export const sidesOfMatch = (record) => {
  const mode = modeOf(record);
  if (mode === 'assassins') return SEAT_POOL.slice(0, clamp(record?.players || 4, 3, 6));
  if (mode === 'ffa') return SEAT_POOL.slice(0, clamp(record?.players || 4, 2, 4));
  return SEAT_SIDES[mode];
};

export const sideForSeat = (record, email) => {
  if (!record || !email) return null;
  return sidesOfMatch(record).find((side) => record[`${SIDE_FIELD[side]}_email`] === email) || null;
};

export const emailForSide = (record, side) => record?.[`${SIDE_FIELD[side]}_email`] || '';

export const nameForSide = (record, side) => record?.[`${SIDE_FIELD[side]}_name`] || '';

/** Seat colours chosen in a free-for-all lobby. */
export function seatColors(record) {
  const raw = record?.seat_colors;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (!raw) return {};
  try { const parsed = JSON.parse(raw); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; }
}

export async function setSeatColor(record, side, color) {
  const current = seatColors(record);
  if (Object.entries(current).some(([seat, id]) => seat !== side && id === color)) return record;
  return supabaseOnlineMatch.setSeatColor(record, color);
}

export const readyFieldForSide = (side) => `${SIDE_FIELD[side]}_ready`;
export const readyForSide = (record, side) => !!record?.[readyFieldForSide(side)];
export const readyCount = (record) => seatsOf(record).filter((seat) => seat.email && readyForSide(record, seat.side)).length;
export const allPlayersReady = (record) => isFull(record) && readyCount(record) === sidesOfMatch(record).length;
export async function setPlayerReady(record, user, ready) {
  const side = sideForSeat(record, user?.email);
  if (!side || record?.status !== 'waiting') return record;
  return supabaseOnlineMatch.setReady(record, !!ready);
}

export const seatsFilled = (record) => seatsOf(record).filter((seat) => seat.email).length;

export const isFull = (record) => seatsFilled(record) === sidesOfMatch(record).length;

export const openSeat = (record) => sidesOfMatch(record).find((side) => !emailForSide(record, side)) || null;

export function namesOf(record) {
  const names = {};
  sidesOfMatch(record).forEach((side) => {
    names[side] = nameForSide(record, side) || SEAT_LABELS[side];
  });
  return names;
}

function decksOf(record) {
  const decks = {};
  sidesOfMatch(record).forEach((side) => {
    decks[side] = parseDeck(record[`${SIDE_FIELD[side]}_deck`]);
  });
  return decks;
}

/* -------------------------------- lobbies -------------------------------- */

export async function createLobby(options) {
  return supabaseOnlineMatch.createLobby(options);
}

export async function findLobby(rawCode) {
  return supabaseOnlineMatch.getLobbyByCode(rawCode);
}

/** Every lobby still waiting for players, newest first. */
export async function openLobbies() {
  return supabaseOnlineMatch.listOpenLobbies();
}

/** Give a seat back when a player leaves a waiting lobby; a host leaving closes it. */
/** Lobby bots use a reserved email marker so they fit the existing Match seat schema. */
const BOT_EMAIL = (side) => 'shokd-bot:' + side;
const isBotSeat = (record, side) => emailForSide(record, side) === BOT_EMAIL(side);
const unreadyHumanSeats = (record) => Object.fromEntries(
  sidesOfMatch(record)
    .filter((side) => emailForSide(record, side) && !isBotSeat(record, side))
    .map((side) => [readyFieldForSide(side), false])
);

/** Host adds a bot to the first empty seat in a waiting lobby. */
export async function addBotToLobby(record, user) {
  if (!record?.id || record.status !== 'waiting' || record.host_email !== user?.email) return record;
  const side = openSeat(record);
  if (!side) return record;
  return supabaseOnlineMatch.manageBot(record, 'add', side);
}

/** Host removes an AI from its seat before a waiting match starts. */
export async function removeBotFromLobby(record, user, side) {
  if (!record?.id || record.status !== 'waiting' || record.host_email !== user?.email || !isBotSeat(record, side)) return record;
  return supabaseOnlineMatch.manageBot(record, 'remove', side);
}

export async function leaveLobby(record, user) {
  if (!record?.id || !user?.email) return null;
  return supabaseOnlineMatch.leaveLobby(record, user);
}

/** Take the first empty seat. Returns the updated record (or the record itself when full). */
export async function joinSeat(record, { user, deckList }) {
  if (!record?.id || record.status !== 'waiting' || sideForSeat(record, user?.email)) return record;
  if (!openSeat(record)) return record;
  return supabaseOnlineMatch.joinSeat(record, { user, deckList });
}

export function parseSpectators(record) {
  const raw = record?.spectators;
  if (Array.isArray(raw)) return raw;
  try { const list = JSON.parse(raw || '[]'); return Array.isArray(list) ? list : []; } catch { return []; }
}

export async function addSpectator(record, user) {
  if (!record?.id || !user?.email) return record;
  const list = parseSpectators(record);
  if (list.some((entry) => entry.email === user.email)) return supabaseOnlineMatch.getMatchState(record.id);
  return supabaseOnlineMatch.addSpectator(record, user);
}

/** The opening state for a full lobby, built from the seated players' own decks. */
export function buildOnlineGame(record) {
  const mode = modeOf(record);
  const variant = record.variant || (mode === 'ffa' ? 'ffa' : mode === 'teams' ? 'teams' : 'classic');
  return createGame({
    mode: mode === 'teams' || mode === 'assassins' || mode === 'ffa' ? mode : 'online',
    variant,
    decks: decksOf(record),
    ai: sidesOfMatch(record).filter((side) => isBotSeat(record, side)),
    names: namesOf(record),
    colors: mode === 'ffa' ? seatColors(record) : undefined,
    players: record.players || 4,
    scenario: record.scenario || 'standard',
    map: record.map || 'open',
    size: Number(record.size) || 9,
  });
}

export async function saveMatchState(matchId, state, winnerEmail) {
  return supabaseOnlineMatch.submitState(matchId, serializeState(state));
}

export async function saveMatchState(matchId, state, winnerEmail) {
  const patch = {
    game_state: serializeState(state),
    turn_number: state.turnNumber,
    status: state.winner ? 'finished' : 'active',
  };
  if (state.winner) {
    patch.status = 'finished';
    patch.winner_email = winnerEmail || '';
  }
  await db.entities.Match.update(matchId, patch);
  if (state.winner) {
    await db.functions.invoke('recordTournamentResult', { matchId }).catch(() => {});
  }
}