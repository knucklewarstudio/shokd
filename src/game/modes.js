/** Game modes, board sizes and turn clocks offered by the launch menu. */

export const VARIANTS = ['classic', 'control', 'teams', 'assassins', 'ffa', 'juggernaut'];

export const MODES = [
  {
    id: 'classic',
    name: 'Classic',
    tagline: '1v1',
    blurb: 'Shut the enemy Home Base down before it shuts yours. Two sides, one Grid.',
    objective: 'Break through and destroy the enemy Home Base.',
    opponents: ['bot', 'local', 'online'],
  },
  {
    id: 'control',
    name: 'Control',
    tagline: 'Relay nodes',
    blurb: 'Five Relay Nodes burn in the middle. Hold them at the start of your turn to bank points.',
    objective: 'Be the first to bank 10 points from Relay Nodes.',
    opponents: ['bot', 'local', 'online'],
  },
  {
    id: 'teams',
    name: '2v2',
    tagline: 'Four seats',
    blurb: 'You and an Ally hold the bottom bases. Every seat brings its own deck.',
    objective: 'Knock out both enemy Home Bases.',
    opponents: ['bot', 'online'],
  },
  {
    id: 'assassins',
    name: 'Assassins',
    tagline: '3–6 players',
    blurb: 'Every player is handed one secret target. Take their Home Base and the contract is yours.',
    objective: 'Destroy your secret target\u2019s Home Base. Targets are never shared.',
    opponents: ['bot', 'online'],
  },
  {
    id: 'ffa',
    name: 'Free-for-all',
    tagline: '2\u20134 players',
    blurb: 'Every seat for itself. Pick a colour in the lobby and be the last Home Base standing.',
    objective: 'Every other Home Base goes dark. The last one standing wins.',
    opponents: ['bot', 'online'],
  },
  {
    id: 'juggernaut',
    name: 'Juggernaut',
    tagline: '1–4 Hunters vs 1',
    blurb: 'A fortified opponent faces a coordinated Hunter team. Everyone hunts before the Juggernaut responds.',
    objective: 'Destroy the Juggernaut Home Base. Hunters share a team; the Juggernaut has 60 Home Base Capacity.',
    opponents: ['bot'],
  },
  {
    id: 'spectate',
    name: 'Spectate',
    tagline: 'Watch live',
    blurb: 'Enter a lobby code and watch the match unfold on the Grid. Hands stay hidden.',
    objective: 'No cards, no controls \u2014 just the board, the log and the chat.',
    opponents: [],
  },
];

export const modeById = (id) => MODES.find((mode) => mode.id === id) || MODES[0];

/** The patch that switches the main menu to a variant, with sensible seats and size. */
export function prefsForVariant(prefs, variant) {
  const counts = variant === 'ffa' ? FFA_COUNTS : variant === 'juggernaut' ? [1, 2, 3, 4] : ASSASSIN_COUNTS;
  const size = variant === 'teams' || variant === 'assassins' || variant === 'ffa' || variant === 'juggernaut' ? 11 : prefs.size;
  const players = counts.includes(prefs.players) ? prefs.players : 4;
  return { variant, mode: startModeFor(variant, 'bot'), size, players };
}

export const OPPONENTS = [
  { id: 'bot', name: 'Practice bot', blurb: 'You versus the machine.' },
  { id: 'local', name: 'Local 2P', blurb: 'Two players, one device.' },
  { id: 'online', name: 'Online', blurb: 'Share a code and play across devices.' },
];

export const BOARD_SIZES = [7, 9, 11, 13];
export const TURN_TIMERS = [0, 30, 60, 120];
export const ASSASSIN_COUNTS = [3, 4, 5, 6];
export const FFA_COUNTS = [2, 3, 4];

export const MAPS = [
  { id: 'open', name: 'Open Grid', blurb: 'Clean Nodes, nothing buried.' },
  { id: 'killbox', name: 'Killbox', blurb: 'Hidden traps wait in the interior.' },
];
export const MAP_IDS = MAPS.map((map) => map.id);

export const timerLabel = (seconds) => (seconds ? `${seconds}s` : 'Off');

export const CONTROL_TARGET = 10;

/** Which transport an opponent choice maps to for a given mode. */
export function startModeFor(variant, opponent) {
  if (variant === 'spectate') return 'online';
  if (variant === 'assassins') return opponent === 'online' ? 'online' : 'assassins';
  if (variant === 'ffa') return opponent === 'online' ? 'online' : 'ffa';
  if (variant === 'teams') return opponent === 'online' ? 'online' : 'teams';
  return opponent === 'bot' ? 'solo' : opponent;
}