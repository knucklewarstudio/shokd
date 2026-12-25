import { DEFAULT_SCENARIO, SCENARIO_IDS } from './scenarios';
import { ASSASSIN_COUNTS, BOARD_SIZES, FFA_COUNTS, TURN_TIMERS, VARIANTS } from './modes';

const KEY = 'shokd.match.v2';
const MODES = ['solo', 'local', 'online', 'teams', 'assassins', 'ffa'];
const DIFFICULTIES = ['easy', 'normal', 'hard'];
const PLAYER_COUNTS = [...new Set([...ASSASSIN_COUNTS, ...FFA_COUNTS, 1])].sort((a, b) => a - b);

export const DEFAULT_PREFS = {
  variant: 'classic',
  mode: 'solo',
  difficulty: 'normal',
  size: 9,
  turnSeconds: 0,
  players: 4,
  scenario: DEFAULT_SCENARIO,
  map: 'open',
};

export function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      variant: VARIANTS.includes(parsed?.variant) ? parsed.variant : DEFAULT_PREFS.variant,
      mode: MODES.includes(parsed?.mode) ? parsed.mode : DEFAULT_PREFS.mode,
      difficulty: DIFFICULTIES.includes(parsed?.difficulty) ? parsed.difficulty : DEFAULT_PREFS.difficulty,
      size: BOARD_SIZES.includes(parsed?.size) ? parsed.size : DEFAULT_PREFS.size,
      turnSeconds: TURN_TIMERS.includes(parsed?.turnSeconds) ? parsed.turnSeconds : DEFAULT_PREFS.turnSeconds,
      players: PLAYER_COUNTS.includes(parsed?.players) ? parsed.players : DEFAULT_PREFS.players,
      scenario: SCENARIO_IDS.includes(parsed?.scenario) ? parsed.scenario : DEFAULT_PREFS.scenario,
      map: typeof parsed?.map === 'string' && parsed.map ? parsed.map : DEFAULT_PREFS.map,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable — the match still runs with the chosen settings */
  }
}