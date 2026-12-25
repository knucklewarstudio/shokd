import { CARDS, DECK_LIST } from './cards.js';
import { DEFAULT_SCENARIO, SCENARIO_IDS, scenarioById } from './scenarios.js';
import { BOARD_SIZES, CONTROL_TARGET, VARIANTS } from './modes.js';
import { defaultColors } from './palette.js';
import { effectById, isWormholeEffect } from './mapEffects.js';
import { mapById } from './mapStore.js';
let playSfx = () => {};

/** Attach browser audio without making the game rules depend on browser APIs. */
export function setEngineSfxPlayer(player) {
  playSfx = typeof player === 'function' ? player : () => {};
}

export const SIZE = 9;
export const TEAM_SIZE = 13;
export const PLAYER_HOME = { row: 8, col: 4 };
export const BOT_HOME = { row: 0, col: 4 };
export const TEAM_SIDES = ['player', 'bot', 'ally', 'foe'];
export const TEAM_OF = { player: 'lime', ally: 'lime', bot: 'rose', foe: 'rose' };
export const TEAM_HOMES = {
  player: { row: 12, col: 3 },
  bot: { row: 0, col: 3 },
  ally: { row: 12, col: 9 },
  foe: { row: 0, col: 9 },
};
const TEAM_NAMES = { player: 'You', ally: 'Ally', bot: 'Bot', foe: 'Foe' };
export const HOME_CAPACITY = 18;
export const START_VOLTAGE = 3;
export const START_HAND = 4;
export const MAX_CHARGE_PER_TURN = 3;

export const SIDE_POOL = ['player', 'bot', 'ally', 'foe', 'p5', 'p6'];
export const ASSASSIN_NAMES = {
  player: 'You',
  bot: 'Vector',
  ally: 'Halcyon',
  foe: 'Kestrel',
  p5: 'Nimbus',
  p6: 'Sable',
};

export const MODES = ['solo', 'local', 'online', 'teams', 'assassins', 'ffa'];
export const DIFFICULTIES = ['easy', 'normal', 'hard'];
export const DIFFICULTY_LABELS = { easy: 'Recruit', normal: 'Standard', hard: 'Overclocked' };

const DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export const key = (r, c) => `${r},${c}`;
export const inBounds = (r, c, state) => r >= 0 && r < rowsOf(state) && c >= 0 && c < colsOf(state);
export const distance = (a, b) => Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col));
export const isAdjacent = (a, b) => distance(a, b) === 1;
export const other = (owner) => (owner === 'player' ? 'bot' : 'player');

/** Every side in a match, in turn order. */
export const sidesOf = (state) => state?.sides || ['player', 'bot'];
export const rowsOf = (state) => state?.rows || SIZE;
export const colsOf = (state) => state?.cols || SIZE;
export const isTeams = (state) =>
  state?.variant ? state.variant === 'teams' : sidesOf(state).length === 4;
/** Assassins gives every seat a team of its own, so all other seats are enemies. */
export const teamOf = (state, owner) => {
  if (state?.variant === 'juggernaut') return owner === 'bot' ? 'rose' : 'lime';
  if (state?.variant === 'assassins' || state?.variant === 'ffa') return owner;
  return isTeams(state) ? TEAM_OF[owner] || 'rose' : owner === 'player' ? 'lime' : 'rose';
};
export const alliesOf = (state, owner) =>
  sidesOf(state).filter((side) => side === owner || teamOf(state, side) === teamOf(state, owner));
export const enemiesOf = (state, owner) =>
  sidesOf(state).filter((side) => teamOf(state, side) !== teamOf(state, owner));
export const nextSide = (state) => {
  const sides = sidesOf(state);
  const index = sides.indexOf(state.turn);
  for (let step = 1; step <= sides.length; step += 1) {
    const side = sides[(index + step) % sides.length];
    if (!state.eliminated?.[side]) return side;
  }
  return state.turn;
};

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** A sound an AI side makes plays only when the player turned AI turn audio on. */
const cue = (state, side, name) => playSfx(name, { ai: (state.ai || []).includes(side) });

/** Two human sides: local pass-and-play or an online match. */
const duo = (state) => state?.mode === 'local' || state?.mode === 'online';

/** Display name for a side, honouring the current mode. */
export const who = (state, owner) => {
  const named = state?.names?.[owner];
  if (named) return named;
  if (state?.variant === 'assassins') return ASSASSIN_NAMES[owner] || owner;
  if (state?.variant === 'ffa') return owner === 'player' ? 'You' : `Player ${SIDE_POOL.indexOf(owner) + 1}`;
  if (isTeams(state)) return TEAM_NAMES[owner] || owner;
  if (duo(state)) return owner === 'player' ? 'Player 1' : 'Player 2';
  return owner === 'player' ? 'You' : 'Bot';
};

/** True when a verb needs the third person "s" (e.g. "Player 2 deploys"). */
export const needsS = (state, owner) =>
  state?.variant === 'assassins' || state?.variant === 'ffa'
    ? owner !== 'player'
    : isTeams(state)
      ? owner !== 'player'
      : duo(state) || owner !== 'player';

/** Possessive for a Home Base, e.g. "your", "the bot's", "Player 1's". */
export const possessive = (state, owner) => {
  if (state?.variant === 'assassins' || state?.variant === 'ffa') {
    return owner === 'player' ? 'your' : `${who(state, owner)}'s`;
  }
  if (isTeams(state)) {
    if (owner === 'player') return 'your';
    if (owner === 'ally') return "your ally's";
    return owner === 'bot' ? "the bot's" : "the foe's";
  }
  if (duo(state)) return `${who(state, owner)}'s`;
  return owner === 'player' ? 'your' : "the bot's";
};

const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

let uidSeq = 0;
const makeUid = (state) => {
  let uid;
  do {
    uid = `o${++uidSeq}`;
  } while (state.objects.some((object) => object.uid === uid));
  return uid;
};

function buildDeck(deckList = DECK_LIST) {
  const deck = [];
  deckList.forEach(([cardId, count]) => {
    for (let i = 0; i < count; i += 1) deck.push(cardId);
  });
  return shuffle(deck);
}

function cloneState(state) {
  const clone = {
    ...state,
    voltage: { ...state.voltage },
    unitKills: { ...state.unitKills },
    fieldStats: Object.fromEntries(Object.entries(state.fieldStats || {}).map(([side, stats]) => [side, { ...stats }])),
    hand: {},
    deck: {},
    discard: {},
    homes: {},
    destroyed: [...state.destroyed],
    tournamentStats: state.tournamentStats ? { kills: { ...state.tournamentStats.kills }, eliminationOrder: [...state.tournamentStats.eliminationOrder], placement: { ...state.tournamentStats.placement } } : undefined,
    traps: (state.traps || []).map((trap) => ({ ...trap })),
    objects: state.objects.map((o) => ({ ...o, props: [...o.props], propertyEffects: (o.propertyEffects || []).map((effect) => ({ ...effect })) })),
    log: [...state.log],
  };
  sidesOf(state).forEach((side) => {
    clone.hand[side] = [...state.hand[side]];
    clone.deck[side] = [...state.deck[side]];
    clone.discard[side] = [...state.discard[side]];
    clone.homes[side] = { ...state.homes[side] };
  });
  return clone;
}

function pushLog(state, text, tone) {
  state.logSeq = (state.logSeq || 0) + 1;
  state.log.push({ id: state.logSeq, text, tone });
  if (state.log.length > 70) state.log.splice(0, state.log.length - 70);
}

/* -------------------------------- setup ---------------------------------- */

/**
 * The ring of edge Nodes, clockwise from the bottom-left corner.
 * Corners are left out so no Home Base can touch two edges at once.
 */
function ringCells(rows, cols = rows) {
  const cells = [];
  for (let col = 1; col <= cols - 2; col += 1) cells.push({ row: rows - 1, col });
  for (let row = rows - 2; row >= 1; row -= 1) cells.push({ row, col: cols - 1 });
  for (let col = cols - 2; col >= 1; col -= 1) cells.push({ row: 0, col });
  for (let row = 1; row <= rows - 2; row += 1) cells.push({ row, col: 0 });
  return cells;
}

/**
 * Home Base spots spread around every side of the Grid, evenly spaced along
 * the ring, so opposing seats never open the match next to each other.
 */
export function homeSpots(rows, colsOrSides, maybeSides) {
  const cols = Array.isArray(colsOrSides) ? rows : colsOrSides;
  const sides = Array.isArray(colsOrSides) ? colsOrSides : maybeSides;
  const ring = ringCells(rows, cols);
  const spots = {};
  sides.forEach((side, index) => {
    const spot = ring[Math.round((index * ring.length) / sides.length) % ring.length];
    if (spot) spots[side] = { row: spot.row, col: spot.col };
  });
  return spots;
}

/** The five Relay Nodes that Control scores on. */
export function relayNodes(rows, cols = rows) {
  const midRow = Math.floor(rows / 2);
  const midCol = Math.floor(cols / 2);
  const farRow = rows - 2;
  const farCol = cols - 2;
  return [
    { row: midRow, col: midCol },
    { row: midRow, col: 1 },
    { row: 1, col: midCol },
    { row: midRow, col: farCol },
    { row: farRow, col: midCol },
  ];
}

/** The special ability a map gave a Node, if any. */
export const nodeEffect = (state, row, col) =>
  state?.nodeEffects ? state.nodeEffects[key(row, col)] || null : null;

/** Resolve a wormhole endpoint to its paired, currently valid exit. */
export function wormholeExit(state, row, col) {
  const effect = nodeEffect(state, row, col);
  if (!isWormholeEffect(effect)) return null;
  const pair = Object.entries(state.nodeEffects || {})
    .filter(([, value]) => value === effect)
    .map(([cell]) => {
      const [exitRow, exitCol] = cell.split(',').map(Number);
      return { row: exitRow, col: exitCol };
    });
  if (pair.length !== 2) return null;
  const exit = pair.find((spot) => spot.row !== row || spot.col !== col);
  if (!exit || isDestroyed(state, exit.row, exit.col) || homeAt(state, exit.row, exit.col) || unitAt(state, exit.row, exit.col)) return null;
  return exit;
}

function mapEffectsOf(def, rows, cols) {
  const effects = {};
  Object.entries(def?.nodes || {}).forEach(([cell, effect]) => {
    const [row, col] = cell.split(',').map(Number);
    if (effectById(effect) && row >= 0 && row < rows && col >= 0 && col < cols) effects[cell] = effect;
  });
  return effects;
}

function cellsOf(effects, kinds) {
  return Object.entries(effects)
    .filter(([, effect]) => kinds.includes(effect))
    .map(([cell]) => {
      const [row, col] = cell.split(',').map(Number);
      return { row, col };
    })
    .filter((cell) => Number.isInteger(cell.row) && Number.isInteger(cell.col));
}

/** Home Bases open on the map's own start spaces, in seat order. */
function seatSpots(def, rows, cols, sides) {
  const unique = [];
  (def?.spawns || []).forEach((spot) => {
    if (spot.row < 0 || spot.row >= rows || spot.col < 0 || spot.col >= cols) return;
    if (unique.some((entry) => entry.row === spot.row && entry.col === spot.col)) return;
    unique.push({ row: spot.row, col: spot.col });
  });
  if (unique.length >= sides.length) {
    return Object.fromEntries(sides.map((side, index) => [side, unique[index]]));
  }
  return homeSpots(rows, cols, sides);
}

/** One closed loop of contracts: every player hunts exactly one other. */
function assassinTargets(sides) {
  const order = shuffle(sides);
  const map = {};
  order.forEach((side, index) => {
    map[side] = [order[(index + 1) % order.length]];
  });
  return map;
}

export function createGame(setup = {}) {
  const cfg = Array.isArray(setup) ? { deck: setup } : setup || {};
  const variant = VARIANTS.includes(cfg.variant)
    ? cfg.variant
    : cfg.mode === 'teams'
      ? 'teams'
      : cfg.mode === 'assassins'
        ? 'assassins'
        : 'classic';
  const mode = MODES.includes(cfg.mode)
    ? cfg.mode
    : variant === 'juggernaut'
      ? 'solo'
    : variant === 'teams'
      ? 'teams'
      : variant === 'assassins'
        ? 'assassins'
        : 'solo';
  const difficulty = DIFFICULTIES.includes(cfg.difficulty) ? cfg.difficulty : 'normal';
  const scenarioId = SCENARIO_IDS.includes(cfg.scenario) ? cfg.scenario : DEFAULT_SCENARIO;
  const scenario = scenarioById(scenarioId);
  const mapDef = cfg.mapDef || mapById(cfg.map || 'open');
  const mapId = mapDef.id;
  const playerCount =
    variant === 'assassins'
      ? Math.min(6, Math.max(3, cfg.players || 4))
      : variant === 'ffa'
        ? Math.min(4, Math.max(2, cfg.players || 4))
        : variant === 'juggernaut'
          ? Math.min(4, Math.max(1, Number(cfg.players) || 2)) + 1
          : 0;
  const playerDeckList = cfg.deck && cfg.deck.length ? cfg.deck : DECK_LIST;
  const opponentDeck =
    Array.isArray(cfg.opponentDeck) && cfg.opponentDeck.length ? cfg.opponentDeck : playerDeckList;

  const sides =
    variant === 'teams'
      ? TEAM_SIDES
      : variant === 'assassins' || variant === 'ffa'
        ? SIDE_POOL.slice(0, playerCount)
        : variant === 'juggernaut'
          ? ['player', 'ally', 'foe', 'p5'].slice(0, playerCount - 1).concat('bot')
          : ['player', 'bot'];
  const defaultBoard = BOARD_SIZES.includes(cfg.size)
    ? cfg.size
    : variant === 'teams' || variant === 'assassins' || variant === 'ffa'
      ? 11
      : SIZE;
  const boardRows = Number(mapDef.rows) || Number(mapDef.size) || defaultBoard;
  const boardCols = Number(mapDef.cols) || Number(mapDef.size) || defaultBoard;
  const spots = seatSpots(mapDef, boardRows, boardCols, sides);
  const effects = mapEffectsOf(mapDef, boardRows, boardCols);
  const relayCells = cellsOf(effects, ['relay']);

  const homes = {};
  const deck = {};
  const hand = {};
  const voltage = {};
  const discard = {};
  const deckLists = {};

  sides.forEach((side) => {
    const spot = spots[side];
    homes[side] = { owner: side, row: spot.row, col: spot.col, capacity: variant === 'juggernaut' && side === 'bot' ? 60 : variant === 'juggernaut' ? 20 : scenario.home };

    const own = cfg.decks && cfg.decks[side] && cfg.decks[side].length ? cfg.decks[side] : null;
    const friendly = side === 'player' || side === 'ally';
    const list =
      own ||
      (friendly
        ? playerDeckList
        : mode === 'solo' || variant === 'teams' || variant === 'assassins' || variant === 'ffa'
          ? DECK_LIST
          : opponentDeck);
    deckLists[side] = list.map((entry) => Array.isArray(entry) ? [entry[0], Number(entry[1]) || 0] : entry);
    deck[side] = buildDeck(list);
    hand[side] = deck[side].splice(0, START_HAND);
    voltage[side] = scenario.startVoltage;
    discard[side] = [];
  });

  const points = {};
  sides.forEach((side) => {
    points[side] = 0;
  });

  const state = {
    turn: 'player',
    turnNumber: 1,
    rows: boardRows,
    cols: boardCols,
    size: boardRows === boardCols ? boardRows : Math.max(boardRows, boardCols),
    sides,
    teams: variant === 'teams' ? TEAM_OF : null,
    variant,
    mode,
    difficulty,
    colors: variant === 'ffa' ? cfg.colors || defaultColors(sides) : null,
    mapId,
    mapName: mapId === 'open' ? null : mapDef.name,
    nodeEffects: effects,
    traps: [],
    ai:
      cfg.ai ||
      (variant === 'assassins' || variant === 'ffa' || variant === 'juggernaut'
        ? sides.filter((side) => side !== 'player')
        : variant === 'teams'
          ? mode === 'online'
            ? []
            : ['bot', 'ally', 'foe']
          : mode === 'solo'
            ? ['bot']
            : []),
    names:
      cfg.names ||
      (variant === 'assassins'
        ? Object.fromEntries(sides.map((side) => [side, ASSASSIN_NAMES[side]]))
        : null),
    voltage,
    hand,
    deck,
    deckLists,
    cardUsage: Object.fromEntries(sides.map((side) => [side, {}])),
    discard,
    destroyed: Array(boardRows * boardCols).fill(false),
    objects: [],
    homes,
    points,
    relays: variant === 'control' ? (relayCells.length ? relayCells : relayNodes(boardRows, boardCols)) : [],
    targets: variant === 'assassins' ? assassinTargets(sides) : null,
    eliminated: {},
    unitKills: Object.fromEntries(sides.map((side) => [side, 0])),
    fieldStats: Object.fromEntries(sides.map((side) => [side, { unitsDeployed: 0, unitsOverloaded: 0 }])),
    tournamentStats: { kills: Object.fromEntries(sides.map((side) => [side, 0])), eliminationOrder: [], placement: {} },
    scenario: scenarioId,
    homeCapacity: variant === 'juggernaut' ? 60 : scenario.home,
    incomeBonus: scenario.incomeBonus,
    winner: null,
    log: [],
    logSeq: 0,
    botSteps: 0,
    turnSerial: 0,
  };

  let opening;
  if (variant === 'assassins') {
    opening = `${sides.length} contracts are live. Destroy your target\u2019s Home Base \u2014 and keep yours standing.`;
  } else if (variant === 'control') {
    opening = 'The Grid is live. Relay Nodes bank a point each at the start of your turn.';
  } else if (variant === 'ffa') {
    opening = `${sides.length} seats enter the Free-for-all. The last Home Base standing takes the Grid.`;
  } else if (variant === 'teams') {
    opening = cfg.names
      ? `The 2v2 Grid is live. ${cfg.names.player} and ${cfg.names.ally} open the match.`
      : 'The 2v2 Grid is live. You and your Ally open the match.';
  } else {
    opening = mode === 'solo' ? 'The Grid is live. You open the match.' : 'The Grid is live. Player 1 opens the match.';
  }
  pushLog(state, opening, 'system');
  if (mapId === 'killbox') {
    state.traps = placeTraps(state);
    pushLog(state, `Killbox: ${state.traps.length} hidden traps are buried in the Grid.`, 'system');
  } else if (mapId !== 'open') {
    cellsOf(effects, ['rubble']).forEach((cell) => {
      state.destroyed[cell.row * boardCols + cell.col] = true;
    });
    const buried = cellsOf(effects, ['trap']);
    if (buried.length) state.traps = buried.map((cell) => ({ ...cell, armed: true }));
    pushLog(state, `${mapDef.name}: ${mapDef.blurb || 'a custom Grid'}.`, 'system');
    if (buried.length) pushLog(state, `${buried.length} hidden traps are buried in the Grid.`, 'system');
  }
  return state;
}

/* ---------------------------------- reads --------------------------------- */

export const unitAt = (state, row, col) =>
  state.objects.find((o) => o.row === row && o.col === col && (o.kind === 'unit' || o.kind === 'infrastructure') && !o.pilotedBy);

export const pilotPassenger = (state, pilot) =>
  pilot?.pilotedUid ? state.objects.find((o) => o.uid === pilot.pilotedUid && o.pilotedBy === pilot.uid) || null : null;

export function canDismountTo(state, pilot, row, col) {
  if (!pilot || !pilot.pilotedUid || !pilotPassenger(state, pilot)) return false;
  return row >= 0 && row < rowsOf(state) && col >= 0 && col < colsOf(state) &&
    isAdjacent(pilot, { row, col }) && !isDestroyed(state, row, col) &&
    !homeAt(state, row, col) && !unitAt(state, row, col) && !generatorAt(state, row, col);
}

function combinedProps(state, object) {
  const passenger = pilotPassenger(state, object);
  return [...new Set([...(object?.props || []), ...(passenger?.props || [])])];
}

function syncPilotPosition(state, pilot) {
  const passenger = pilotPassenger(state, pilot);
  if (passenger) {
    passenger.row = pilot.row;
    passenger.col = pilot.col;
  }
}

export const generatorAt = (state, row, col) =>
  state.objects.find((o) => o.row === row && o.col === col && o.kind === 'generator');

export const objectAt = (state, row, col) => unitAt(state, row, col) || generatorAt(state, row, col);

export const homeAt = (state, row, col) =>
  sidesOf(state).map((side) => state.homes[side]).find((home) => home && home.row === row && home.col === col) ||
  null;

export const isDestroyed = (state, row, col) => {
  if (row < 0 || col < 0 || row >= rowsOf(state) || col >= colsOf(state)) return true;
  return state.destroyed[row * colsOf(state) + col] === true;
};

function occupiedNodeCount(state, owner) {
  const set = new Set();
  state.objects.forEach((o) => {
    if (o.owner === owner) set.add(key(o.row, o.col));
  });
  return set.size;
}

export function canDeploy(state, owner, row, col, card = null) {
  if (isDestroyed(state, row, col)) return false;
  if (homeAt(state, row, col)) return false;
  const occupant = unitAt(state, row, col);
  if (occupant) {
    const canBoard = card?.type === 'Unit' && occupant.kind === 'unit' &&
      occupant.owner === owner && occupant.props?.includes('Pilot') &&
      !occupant.pilotedUid && !occupant.pilotedBy;
    if (!canBoard) return false;
  }
  if (isWormholeEffect(nodeEffect(state, row, col)) && !wormholeExit(state, row, col)) return false;
  if (occupant) return true;
  const home = state.homes[owner];
  if (distance({ row, col }, home) === 1) return true;
  return state.objects.some((o) => o.owner === owner && distance(o, { row, col }) === 1);
}


/**
 * Explain why a PLAY action would be rejected without mutating game state.
 * Kept beside canDeploy/playCard so online diagnostics use the authoritative rules.
 */
export function getPlayRejectionReason(state, action) {
  if (!action || action.type !== 'PLAY') return null;
  const owner = action.owner;
  if (!sidesOf(state).includes(owner) || owner !== state.turn) return 'NOT_ACTIVE_SIDE';
  const hand = state.hand?.[owner];
  if (!Array.isArray(hand) || !Number.isInteger(action.handIndex) ||
      action.handIndex < 0 || action.handIndex >= hand.length) return 'HAND_INDEX_INVALID';
  const cardId = hand[action.handIndex];
  const card = CARDS[cardId];
  if (!card) return 'CARD_DEFINITION_MISSING';
  if (!Number.isFinite(Number(state.voltage?.[owner])) || state.voltage[owner] < card.cost) return 'INSUFFICIENT_VOLTAGE';

  // Command cards have effect-specific target rules; leave their existing
  // validation untouched rather than reporting an inaccurate generic reason.
  if (card.type === 'Command') return null;

  const { row, col } = action;
  if (!Number.isInteger(row) || !Number.isInteger(col) ||
      row < 0 || row >= rowsOf(state) || col < 0 || col >= colsOf(state)) return 'TARGET_OUT_OF_BOUNDS';
  if (isDestroyed(state, row, col)) return 'TARGET_DESTROYED';
  if (homeAt(state, row, col)) return 'TARGET_IS_HOME_BASE';

  if (card.type === 'Generator') {
    const host = unitAt(state, row, col);
    if (!host || host.owner !== owner) return 'GENERATOR_REQUIRES_FRIENDLY_UNIT';
    if (generatorAt(state, row, col)) return 'GENERATOR_ALREADY_PRESENT';
    return null;
  }

  const occupant = unitAt(state, row, col);
  if (occupant) {
    const canBoard = card.type === 'Unit' && occupant.kind === 'unit' &&
      occupant.owner === owner && occupant.props?.includes('Pilot') &&
      !occupant.pilotedUid && !occupant.pilotedBy;
    if (!canBoard) return 'TARGET_OCCUPIED';
  }
  if (isWormholeEffect(nodeEffect(state, row, col)) && !wormholeExit(state, row, col)) {
    return 'WORMHOLE_EXIT_UNAVAILABLE';
  }
  if (occupant) return null;
  const home = state.homes?.[owner];
  if (!home) return 'HOME_BASE_MISSING';
  if (distance({ row, col }, home) === 1 ||
      state.objects.some((object) => object.owner === owner && distance(object, { row, col }) === 1)) return null;
  return 'DEPLOY_NOT_CONNECTED';
}

export function canLightspeedTo(state, mover, row, col) {
  if (!mover || mover.kind !== 'unit' || mover.pilotedBy) return false;
  if (isDestroyed(state, row, col) || homeAt(state, row, col) || objectAt(state, row, col)) return false;
  const dr = row - mover.row;
  const dc = col - mover.col;
  if (!dr && !dc) return false;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return false;
  const stepRow = Math.sign(dr);
  const stepCol = Math.sign(dc);
  const distance = Math.max(Math.abs(dr), Math.abs(dc));
  for (let step = 1; step < distance; step += 1) {
    const pathRow = mover.row + stepRow * step;
    const pathCol = mover.col + stepCol * step;
    if (isDestroyed(state, pathRow, pathCol) || homeAt(state, pathRow, pathCol) || objectAt(state, pathRow, pathCol)) return false;
  }
  if (isWormholeEffect(nodeEffect(state, row, col)) && !wormholeExit(state, row, col)) return false;
  return true;
}

export function canMoveTo(state, mover, row, col) {
  if (isDestroyed(state, row, col)) return false;
  if (homeAt(state, row, col)) return false;
  if (unitAt(state, row, col)) return false;
  if (mover.props?.includes('Zoomer')) {
    const moves = Number(mover.movesThisTurn) || (mover.moved ? 1 : 0);
    if (moves >= 2) return false;
    if (moves === 1) {
      const direction = mover.moveDirection;
      if (!direction || row !== mover.row + direction.dr || col !== mover.col + direction.dc) return false;
    } else if (!isAdjacent(mover, { row, col })) {
      return false;
    }
  } else if (!isAdjacent(mover, { row, col })) {
    return false;
  }
  if (isWormholeEffect(nodeEffect(state, row, col)) && !wormholeExit(state, row, col)) return false;
  return true;
}

export function attackTargets(state, attacker) {
  const enemies = enemiesOf(state, attacker.owner);
  const adjacentEnemies = state.objects.filter(
    (o) =>
      o.uid !== attacker.uid &&
      !o.pilotedBy &&
      enemies.includes(o.owner) &&
      (o.kind === 'unit' || o.kind === 'infrastructure') &&
      isAdjacent(o, attacker) &&
      (!o.evasiveUntilOwner || state.eliminated?.[o.evasiveUntilOwner])
  );
  const conductors = adjacentEnemies.filter((o) => o.props.includes('Conductor'));
  const pool = !attacker.props.includes('Shockwave') && conductors.length ? conductors : adjacentEnemies;
  const targets = pool.map((o) => ({ type: 'object', uid: o.uid, row: o.row, col: o.col, name: o.name }));
  enemies.forEach((enemy) => {
    if (state.variant === 'control') return;
    const home = state.homes[enemy];
    if (!home || home.capacity <= 0) return;
    if (isAdjacent(attacker, home)) {
      targets.push({ type: 'home', owner: enemy, row: home.row, col: home.col, name: 'Home Base' });
    }
  });
  return targets;
}

export function commandTargetOk(state, owner, cardId, row, col) {
  const card = CARDS[cardId];
  if (!card || card.type !== 'Command') return false;
  if (isDestroyed(state, row, col)) return false;

  const target = unitAt(state, row, col);
  if (card.effect === 'damage') return !!target && target.owner !== owner;
  if (card.effect === 'buff') return !!target && target.owner === owner && target.kind === 'unit';
  if (card.effect === 'repair') return !!target && target.owner === owner;
  if (card.effect === 'weaken') return !!target && target.owner !== owner && target.kind === 'unit';
  if (card.effect === 'refresh') return !!target && target.owner === owner && target.kind === 'unit';
  if (card.effect === 'divertpower') return !!target && target.owner === owner && target.kind === 'unit' && !target.deactivated;
  if (card.effect === 'reactivate') return !!target && target.owner === owner && target.kind === 'unit' && target.deactivated;
  if (card.effect === 'dismount') return !!target && target.owner === owner && target.kind === 'unit' && !!target.pilotedUid && !!pilotPassenger(state, target);
  if (card.effect === 'lightspeed') return !!target && target.owner === owner && target.kind === 'unit' && !target.pilotedBy;
  if (card.effect === 'evasive') return !!target && target.kind === 'unit';
  if (card.effect === 'collapse') return !homeAt(state, row, col);
  if (card.effect === 'overload') return !!target && target.owner !== owner && target.kind === 'unit';
  if (card.effect === 'return_home') return !!target && (target.kind === 'unit' || target.kind === 'infrastructure');
  return false;
}

/* -------------------------------- mutations ------------------------------- */

function drawCard(state, owner) {
  if (!state.deck[owner].length) {
    if (!state.discard[owner].length) return;
    state.deck[owner] = shuffle(state.discard[owner]);
    state.discard[owner] = [];
  }
  state.hand[owner].push(state.deck[owner].pop());
}

function returnSpot(state, owner) {
  const home = state.homes[owner];
  for (const [dr, dc] of DIRS) {
    const row = home.row + dr;
    const col = home.col + dc;
    if (!canDeploy(state, owner, row, col)) continue;
    if (unitAt(state, row, col)) continue;
    return { row, col };
  }
  return null;
}

/** Resolve the deliberately small, validated custom-property mechanic vocabulary. */
function runPropertyEffects(state, object, trigger, context = {}) {
  if (!object) return;
  (object.propertyEffects || []).filter((entry) => entry.trigger === trigger).forEach((entry) => {
    const amount = Math.max(1, Math.min(5, Number(entry.amount) || 1));
    const target = entry.target === 'attacker' ? context.attacker
      : entry.target === 'adjacent_enemies'
        ? state.objects.filter((candidate) => candidate.uid !== object.uid && !candidate.pilotedBy && candidate.owner !== object.owner && candidate.kind !== 'generator' && isAdjacent(candidate, object))
        : object;
    if (entry.effect === 'gain_voltage' && entry.target === 'self') {
      state.voltage[object.owner] += amount;
      pushLog(state, `${object.name}: custom property grants ${amount} Voltage.`, object.owner);
    } else if (entry.effect === 'restore_capacity' && entry.target === 'self') {
      const before = object.cap;
      object.cap = Math.min(object.maxCap, object.cap + amount);
      pushLog(state, `${object.name}: custom property restores ${object.cap - before} Capacity.`, object.owner);
    } else if (entry.effect === 'gain_amperage' && entry.target === 'self') {
      object.tempAmp = (object.tempAmp || 0) + amount;
      pushLog(state, `${object.name}: custom property gains +${amount} Amperage this turn.`, object.owner);
    } else if (entry.effect === 'reduce_amperage' && target?.uid) {
      target.tempAmp = (target.tempAmp || 0) - amount;
      pushLog(state, `${object.name}: custom property reduces ${target.name}'s Amperage by ${amount} this turn.`, object.owner);
    } else if (entry.effect === 'damage' && (Array.isArray(target) ? target.length > 0 : !!target?.uid)) {
      const victims = Array.isArray(target) ? target.map((item) => item.uid) : [target.uid];
      victims.forEach((uid) => {
        const victim = state.objects.find((item) => item.uid === uid);
        if (!victim) return;
        victim.cap -= amount;
        pushLog(state, `${object.name}: custom property deals ${amount} damage to ${victim.name}.`, object.owner);
        if (victim.cap <= 0) overloadObject(state, victim.uid, object.owner);
      });
    }
  });
}

function overloadObject(state, uid, by = null) {
  const obj = state.objects.find((o) => o.uid === uid);
  if (!obj) return;
  if (obj.pilotedBy) return overloadObject(state, obj.pilotedBy, by);
  const passenger = pilotPassenger(state, obj);

  if (obj.kind === 'unit') {
    state.fieldStats = state.fieldStats || {};
    state.fieldStats[obj.owner] = state.fieldStats[obj.owner] || { unitsDeployed: 0, unitsOverloaded: 0 };
    state.fieldStats[obj.owner].unitsOverloaded += 1;
  }

  if (obj.resolvingPropertyOverload) return;
  obj.resolvingPropertyOverload = true;
  runPropertyEffects(state, obj, 'on_overload');
  obj.resolvingPropertyOverload = false;
  if (!state.objects.some((entry) => entry.uid === uid)) return;

  // Mothership rescues each friendly Unit at most once, placing it beside a friendly Mothership.
  if (obj.kind === 'unit' && !obj.mothershipUsed) {
    const carriers = state.objects
      .filter((candidate) => candidate.uid !== obj.uid && candidate.owner === obj.owner && candidate.kind === 'unit' && candidate.props.includes('Mothership'))
      .sort((a, b) => distance(a, obj) - distance(b, obj));
    let rescueSpot = null;
    let carrier = null;
    for (const candidate of carriers) {
      const spots = DIRS
        .map(([dr, dc]) => ({ row: candidate.row + dr, col: candidate.col + dc }))
        .filter((spot) =>
          spot.row >= 0 && spot.row < rowsOf(state) && spot.col >= 0 && spot.col < colsOf(state) &&
          !isDestroyed(state, spot.row, spot.col) &&
          !homeAt(state, spot.row, spot.col) &&
          !unitAt(state, spot.row, spot.col) &&
          canDeploy(state, obj.owner, spot.row, spot.col)
        );
      if (spots.length) {
        carrier = candidate;
        rescueSpot = spots[0];
        break;
      }
    }
    if (carrier && rescueSpot) {
      obj.row = rescueSpot.row;
      obj.col = rescueSpot.col;
      syncPilotPosition(state, obj);
      if (passenger) passenger.mothershipUsed = true;
      obj.mothershipUsed = true;
      const ownBaseAmp = obj.pilotHostBase?.baseAmp ?? obj.baseAmp ?? CARDS[obj.cardId]?.amp ?? obj.amp;
      const ownBaseCap = obj.pilotHostBase?.baseCap ?? obj.baseCap ?? CARDS[obj.cardId]?.cap ?? obj.maxCap;
      const ownMaxCap = ownBaseCap;
      obj.amp = ownBaseAmp + (passenger?.baseAmp ?? passenger?.amp ?? 0);
      obj.cap = ownBaseCap + (passenger?.baseCap ?? passenger?.cap ?? 0);
      obj.maxCap = ownMaxCap + (passenger?.baseCap ?? passenger?.cap ?? 0);
      obj.tempAmp = 0;
      obj.deactivated = true;
      obj.moved = true;
      obj.attacked = true;
      pushLog(state, `Mothership: ${obj.name} is rescued beside ${carrier.name} at base stats, deactivated. This Unit cannot be rescued again.`, obj.owner);
      return;
    }
  }

  if (obj.props.includes('Parallel Circuits') && !obj.parallelUsed) {
    const spot = returnSpot(state, obj.owner);
    if (spot) {
      obj.row = spot.row;
      obj.col = spot.col;
      syncPilotPosition(state, obj);
      obj.parallelUsed = true;
      obj.deactivated = true;
      obj.moved = true;
      obj.attacked = true;
      obj.cap = obj.maxCap;
      pushLog(state, `Parallel Circuits: ${obj.name} is rebuilt at the Home Base line, deactivated.`, obj.owner);
      return;
    }
  }

  if (obj.props.includes('Fuse')) {
    state.voltage[obj.owner] += 3;
    pushLog(
      state,
      `Fuse: ${who(state, obj.owner)} ${needsS(state, obj.owner) ? 'gains' : 'gain'} 3 Voltage.`,
      obj.owner
    );
  }

  if (obj.props.includes('Volatile')) {
    const blast = Math.max(0, obj.amp + (obj.tempAmp || 0));
    const victims = state.objects
      .filter(
        (o) => o.uid !== obj.uid && !o.pilotedBy && o.owner !== obj.owner && o.kind !== 'generator' && isAdjacent(o, obj)
      )
      .map((o) => o.uid);
    if (victims.length) {
      pushLog(state, `Volatile: ${obj.name} detonates for ${blast}.`, obj.owner);
      victims.forEach((victimUid) => {
        const victim = state.objects.find((o) => o.uid === victimUid);
        if (!victim) return;
        victim.cap -= blast;
        pushLog(
          state,
          `${victim.name} takes ${blast} from the blast. Capacity ${Math.max(0, victim.cap)}/${victim.maxCap}.`,
          obj.owner
        );
        if (victim.cap <= 0) overloadObject(state, victimUid, obj.owner);
      });
    }
  }

  const index = state.objects.findIndex((o) => o.uid === uid);
  if (index === -1) return;
  if (passenger) {
    state.objects = state.objects.filter((entry) => entry.uid !== passenger.uid);
    pushLog(state, `${passenger.name} is Overloaded with ${obj.name}.`, obj.owner);
  }
  state.objects.splice(index, 1);
  if (by && by !== obj.owner && obj.kind === 'unit') {
    state.unitKills = state.unitKills || {};
    state.unitKills[by] = (state.unitKills[by] || 0) + 1;
  }
  cue(state, obj.owner, 'overloaded');
  pushLog(state, `${obj.name} is Overloaded and removed from the Grid.`, obj.owner);
}

/** Assassins: a destroyed Home Base eliminates its owner and hands the contract on. */
function recordTournamentElimination(state, killer, victim) {
  if (!state.tournamentStats) {
    state.tournamentStats = { kills: Object.fromEntries(sidesOf(state).map((side) => [side, 0])), eliminationOrder: [], placement: {} };
  }
  if (killer && killer !== victim) state.tournamentStats.kills[killer] = (state.tournamentStats.kills[killer] || 0) + 1;
  if (!state.tournamentStats.eliminationOrder.includes(victim)) state.tournamentStats.eliminationOrder.push(victim);
}

function finalizeTournamentPlacements(state) {
  const winner = state.winner;
  const order = [winner, ...[...(state.tournamentStats?.eliminationOrder || [])].reverse().filter((side) => side !== winner)];
  sidesOf(state).forEach((side) => { if (!order.includes(side)) order.push(side); });
  state.tournamentStats ||= { kills: {}, eliminationOrder: [], placement: {} };
  state.tournamentStats.placement = Object.fromEntries(order.map((side, index) => [side, index + 1]));
}

function assassinHit(state, killer, victim) {
  if (state.eliminated[victim]) return;
  state.eliminated[victim] = true;
  recordTournamentElimination(state, killer, victim);
  state.objects = state.objects.filter((o) => o.owner !== victim);
  pushLog(
    state,
    victim === 'player' ? 'You are out of the match.' : `${who(state, victim)} is out of the match.`,
    'alert'
  );

  // A contract is finished the moment its mark falls, whoever lands the final blow.
  const holders = sidesOf(state).filter(
    (side) => side !== victim && (state.targets[side] || []).includes(victim)
  );
  holders.forEach((side) => {
    state.targets[side] = (state.targets[side] || []).filter((t) => t !== victim && !state.eliminated[t]);
    pushLog(
      state,
      side === killer
        ? `${who(state, side)} ${needsS(state, side) ? 'completes' : 'complete'} the contract.`
        : `Contract fulfilled: the mark is down, so ${who(state, side)} ${needsS(state, side) ? 'completes' : 'complete'} the contract.`,
      'result'
    );
  });

  const champion = holders.find((side) => !(state.targets[side] || []).length);
  if (champion) {
    state.winner = champion;
    finalizeTournamentPlacements(state);
    pushLog(
      state,
      `${who(state, champion)} ${needsS(state, champion) ? 'has' : 'have'} no contracts left and ${needsS(state, champion) ? 'wins' : 'win'}.`,
      'result'
    );
    return;
  }

  const held = state.targets[killer] || [];
  const inherited = (state.targets[victim] || []).filter((t) => t !== killer && !state.eliminated[t]);
  const next = [...new Set([...held, ...inherited])];
  state.targets[killer] = next;
  if (!next.length) {
    state.winner = killer;
    finalizeTournamentPlacements(state);
    pushLog(state, `${who(state, killer)} has no targets left and wins.`, 'result');
    return;
  }
  if (inherited.length) {
    pushLog(state, `${who(state, killer)} ${needsS(state, killer) ? 'inherits' : 'inherit'} a contract.`, killer);
  } else if (!holders.includes(killer)) {
    pushLog(state, `${who(state, killer)} ${needsS(state, killer) ? 'takes' : 'take'} nothing from the strike.`, killer);
  }
}

function strike(state, attacker, target) {
  if (attacker?.uid) runPropertyEffects(state, attacker, 'on_attack', { target });
  const attackerProps = combinedProps(state, attacker);
  const raw = Math.max(0, attacker.amp + (attacker.tempAmp || 0));

  if (attackerProps.includes('Leech')) {
    state.voltage[attacker.owner] += 1;
    pushLog(
      state,
      `Leech: ${who(state, attacker.owner)} ${needsS(state, attacker.owner) ? 'gains' : 'gain'} 1 Voltage.`,
      attacker.owner
    );
  }

  if (target.type === 'home') {
    const home = state.homes[target.owner];
    home.capacity = Math.max(0, home.capacity - raw);
    pushLog(
      state,
      `${attacker.name} strikes ${possessive(state, target.owner)} Home Base for ${raw}. Integrity ${home.capacity}/${state.homeCapacity || HOME_CAPACITY}.`,
      attacker.owner
    );
    if (home.capacity <= 0) {
      pushLog(state, `${cap(possessive(state, target.owner))} Home Base is shut down.`, 'alert');
      if (state.variant === 'assassins') {
        assassinHit(state, attacker.owner, target.owner);
        return;
      }
      if (state.variant === 'ffa') {
        ffaHit(state, attacker.owner, target.owner);
        return;
      }
      if (state.variant === 'juggernaut' && target.owner === 'bot') {
        state.winner = attacker.owner;
        pushLog(state, 'The Juggernaut Home Base has been destroyed. The Hunters win!', 'result');
        return;
      }
      if (state.variant === 'juggernaut' && target.owner !== 'bot') {
        state.eliminated[target.owner] = true;
        const hunters = sidesOf(state).filter((side) => side !== 'bot');
        if (hunters.every((side) => state.eliminated[side] || state.homes[side].capacity <= 0)) {
          state.winner = 'bot';
          pushLog(state, 'All Hunters have been eliminated. The Juggernaut wins!', 'result');
        }
        return;
      }
      if (state.variant === 'control') return;
      const team = teamOf(state, target.owner);
      const teamHomes = sidesOf(state).filter((side) => teamOf(state, side) === team);
      const eliminated = teamHomes.every((side) => (state.homes[side]?.capacity || 0) <= 0);
      if (eliminated) {
        state.winner = attacker.owner;
        pushLog(
          state,
          isTeams(state)
            ? `${team === 'lime' ? 'Lime' : 'Rose'} team has no Home Bases left. ${who(state, attacker.owner)} ${
                needsS(state, attacker.owner) ? 'wins' : 'win'
              } the match.`
            : `${who(state, attacker.owner)} ${needsS(state, attacker.owner) ? 'wins' : 'win'} the match.`,
          'result'
        );
      }
    }
    return;
  }

  const obj = state.objects.find((o) => o.uid === target.uid);
  // A discharge must never damage its source or a friendly object. Keep this
  // invariant here as well as in target generation so every attack path is safe.
  if (!obj || obj.uid === attacker.uid || obj.owner === attacker.owner) return;

  runPropertyEffects(state, obj, 'on_attacked', { attacker });
  if (!state.objects.some((entry) => entry.uid === obj.uid)) return;

  const targetProps = combinedProps(state, obj);
  const insulated = targetProps.includes('Insulated') && !attackerProps.includes('Grounded');
  let dealt = insulated ? Math.ceil(raw / 2) : raw;
  if (targetProps.includes('Barrier')) dealt = Math.max(1, dealt - 1);
  const capBefore = obj.cap;
  obj.cap = capBefore - dealt;

  pushLog(
    state,
    `${attacker.name} discharges ${dealt} into ${obj.name}${insulated ? ' (Insulated halves it)' : ''}. Capacity ${Math.max(0, obj.cap)}/${obj.maxCap}.`,
    attacker.owner
  );

  if (targetProps.includes('Static') && attacker.uid) {
    attacker.tempAmp = (attacker.tempAmp || 0) - 1;
    pushLog(
      state,
      `Static: ${attacker.name} drops to ${Math.max(0, attacker.amp + attacker.tempAmp)} Amperage for the turn.`,
      obj.owner
    );
  }

  if (targetProps.includes('Surge') && obj.owner !== attacker.owner) {
    state.voltage[obj.owner] += raw;
    pushLog(
      state,
      `Surge: ${who(state, obj.owner)} ${needsS(state, obj.owner) ? 'gains' : 'gain'} ${raw} Voltage.`,
      obj.owner
    );
  }

  if (attackerProps.includes('Power Trip')) {
    const excess = Math.max(0, dealt - capBefore);
    if (excess > 0) {
      state.voltage[attacker.owner] += excess;
      pushLog(
        state,
        `Power Trip: ${who(state, attacker.owner)} ${needsS(state, attacker.owner) ? 'gains' : 'gain'} ${excess} Voltage.`,
        attacker.owner
      );
    }
  }

  const shorts = attackerProps.includes('Short Circuiting');
  if (shorts && obj.cap > 0) pushLog(state, `Short Circuiting overloads ${obj.name} anyway.`, attacker.owner);
  if (shorts || obj.cap <= 0) overloadObject(state, obj.uid, attacker.owner);
}

function collapseNode(state, row, col, by = null) {
  const index = row * colsOf(state) + col;
  if (state.destroyed[index]) return;
  const occupants = state.objects.filter((o) => o.row === row && o.col === col);
  occupants.forEach((o) => {
    const i = state.objects.findIndex((x) => x.uid === o.uid);
    if (i !== -1) state.objects.splice(i, 1);
  });
  if (by) {
    const killed = occupants.filter((o) => o.kind === 'unit' && o.owner !== by).length;
    if (killed) {
      state.unitKills = state.unitKills || {};
      state.unitKills[by] = (state.unitKills[by] || 0) + killed;
    }
  }
  state.destroyed[index] = true;
  cue(state, state.turn, 'overloaded');
  pushLog(state, `Node (${row + 1},${col + 1}) is Overloaded and removed from the Grid.`, 'alert');
}

/** Black Hole collapses its target and all eight surrounding Nodes, except protected spaces. */
function collapseBlackHole(state, row, col, by = null) {
  const affected = [{ row, col }, ...DIRS.map(([dr, dc]) => ({ row: row + dr, col: col + dc }))];
  affected.forEach((spot) => {
    if (spot.row < 0 || spot.row >= rowsOf(state) || spot.col < 0 || spot.col >= colsOf(state)) return;
    if (homeAt(state, spot.row, spot.col)) return;
    if ((state.relays || []).some((relay) => relay.row === spot.row && relay.col === spot.col)) return;
    if (nodeEffect(state, spot.row, spot.col) === 'relay') return;
    collapseNode(state, spot.row, spot.col, by);
  });
}

/** Killbox: hidden traps buried in the interior, clear of every Home Base. */
function placeTraps(state) {
  const size = rowsOf(state);
  const homes = sidesOf(state)
    .map((side) => state.homes[side])
    .filter(Boolean);
  const count = Math.max(4, Math.round((size * size) / 12));
  const traps = [];
  let guard = 0;
  while (traps.length < count && guard < 600) {
    guard += 1;
    const row = 1 + Math.floor(Math.random() * Math.max(1, size - 2));
    const col = 1 + Math.floor(Math.random() * Math.max(1, size - 2));
    if (traps.some((trap) => trap.row === row && trap.col === col)) continue;
    if (homes.some((home) => distance(home, { row, col }) <= 2)) continue;
    traps.push({ row, col, armed: true });
  }
  return traps;
}

/** A trap fires once, when something ends up standing on its Node. */
function springTrap(state, row, col) {
  const trap = (state.traps || []).find((entry) => entry.armed && entry.row === row && entry.col === col);
  if (!trap) return;
  trap.armed = false;
  pushLog(state, `A hidden trap detonates on Node (${row + 1},${col + 1}).`, 'alert');
  const victim = unitAt(state, row, col);
  if (!victim) return;
  victim.cap -= 3;
  pushLog(
    state,
    `${victim.name} takes 3 from the blast. Capacity ${Math.max(0, victim.cap)}/${victim.maxCap}.`,
    'alert'
  );
  if (victim.cap <= 0) overloadObject(state, victim.uid);
}

/** Free-for-all: a dark Home Base knocks that seat out; the last one standing wins. */
function ffaHit(state, killer, victim) {
  if (state.eliminated[victim]) return;
  state.eliminated[victim] = true;
  recordTournamentElimination(state, killer, victim);
  state.objects = state.objects.filter((o) => o.owner !== victim);
  pushLog(
    state,
    victim === 'player' ? 'You are out of the match.' : `${who(state, victim)} is out of the match.`,
    'alert'
  );
  const alive = sidesOf(state).filter((side) => !state.eliminated[side]);
  if (alive.length === 1) {
    state.winner = alive[0];
    finalizeTournamentPlacements(state);
    pushLog(state, `${who(state, alive[0])} is the last Home Base standing.`, 'result');
  }
}

function beginTurn(state, owner) {
  // Human turns always open with the cue; bot turns only when AI turn audio is on.
  cue(state, owner, 'turnstart');
  state.turn = owner;
  state.objects.forEach((o) => {
    if (o.evasiveUntilOwner === owner) delete o.evasiveUntilOwner;
  });
  state.turnNumber += 1;
  state.botSteps = 0;
  state.turnSerial += 1;

  state.objects.forEach((o) => {
    if (o.owner !== owner || o.pilotedBy) return;
    o.moved = false;
    o.movesThisTurn = 0;
    o.moveDirection = null;
    o.attacked = false;
    o.deactivated = false;
    o.tempAmp = 0;
    o.chargeUsed = 0;
    o.genBoosted = false;
  });

  state.objects.forEach((o) => {
    if (o.owner !== owner || o.pilotedBy) return;
    runPropertyEffects(state, o, 'turn_start');
    if (!state.objects.some((entry) => entry.uid === o.uid)) return;
    if (!o.props.includes('Regenerate')) return;
    if (o.cap >= o.maxCap) return;
    o.cap = Math.min(o.maxCap, o.cap + 2);
    pushLog(state, `${o.name} regenerates to ${o.cap}/${o.maxCap} Capacity.`, owner);
  });

  const nodes = occupiedNodeCount(state, owner);
  const generators = state.objects
    .filter((o) => o.owner === owner && o.kind === 'generator')
    .reduce((sum, o) => sum + (o.bonus || 0), 0);
  const capacitors = state.objects.filter((o) => o.owner === owner && !o.pilotedBy && o.props.includes('Capacitor')).length;
  const powerNodes = new Set(
    state.objects
      .filter((o) => o.owner === owner && nodeEffect(state, o.row, o.col) === 'power')
      .map((o) => key(o.row, o.col))
  ).size;
  const bonus = state.incomeBonus || 0;
  const baseIncome = 1 + nodes + generators + capacitors + powerNodes + bonus;
  const income = state.variant === 'juggernaut' && owner === 'bot' ? baseIncome * 2 : baseIncome;
  state.voltage[owner] += income;

  pushLog(
    state,
    `${who(state, owner)} ${needsS(state, owner) ? 'begins' : 'begin'} the turn: +${income} Voltage (1 base + ${nodes} Nodes${
      generators ? ` + ${generators} Generators` : ''
    }${capacitors ? ` + ${capacitors} Capacitors` : ''}${powerNodes ? ` + ${powerNodes} Power Nodes` : ''}${
      bonus ? ` + ${bonus} scenario` : ''
    }).`,
    owner
  );

  if (state.variant === 'control') {
    const held = (state.relays || []).filter((node) =>
      state.objects.some((o) => o.row === node.row && o.col === node.col && o.owner === owner)
    ).length;
    if (held) {
      state.points[owner] = (state.points[owner] || 0) + held;
      pushLog(
        state,
        `${who(state, owner)} ${needsS(state, owner) ? 'banks' : 'bank'} ${held} point${
          held === 1 ? '' : 's'
        } on the Relay Nodes (${state.points[owner]}/${CONTROL_TARGET}).`,
        owner
      );
      if (state.points[owner] >= CONTROL_TARGET) {
        state.winner = owner;
        pushLog(
          state,
          `${who(state, owner)} ${needsS(state, owner) ? 'holds' : 'hold'} the Grid at ${CONTROL_TARGET} points and wins.`,
          'result'
        );
      }
    }
  }

  drawCard(state, owner);
  if (state.variant === 'juggernaut' && owner === 'bot') drawCard(state, owner);
}

function playCard(state, owner, handIndex, row, col, secondRow, secondCol) {
  const cardId = state.hand[owner][handIndex];
  const card = CARDS[cardId];
  if (!card) return false;
  if (state.voltage[owner] < card.cost) return false;

  if (card.type === 'Command') {
    if (card.effect === 'lightspeed') {
      const target = unitAt(state, row, col);
      if (!target || target.owner !== owner || target.kind !== 'unit' || target.pilotedBy ||
          !canLightspeedTo(state, target, secondRow, secondCol)) return false;
      const fromRow = target.row;
      const fromCol = target.col;
      const entryRow = secondRow;
      const entryCol = secondCol;
      const portalExit = isWormholeEffect(nodeEffect(state, entryRow, entryCol))
        ? wormholeExit(state, entryRow, entryCol)
        : null;
      target.row = portalExit ? portalExit.row : entryRow;
      target.col = portalExit ? portalExit.col : entryCol;
      syncPilotPosition(state, target);
      target.moveDirection = { dr: Math.sign(entryRow - fromRow), dc: Math.sign(entryCol - fromCol) };
      target.movesThisTurn = Math.max(1, target.movesThisTurn || 0);
      target.moved = true;
      if (portalExit) pushLog(state, `${target.name} enters a wormhole and emerges at Node (${target.row + 1},${target.col + 1}).`, owner);
      springTrap(state, target.row, target.col);
      if (state.objects.some((entry) => entry.uid === target.uid) && nodeEffect(state, entryRow, entryCol) === 'asteroid') {
        target.cap -= 2;
        pushLog(state, `${target.name} crosses an asteroid field and takes 2 damage. Capacity ${Math.max(0, target.cap)}/${target.maxCap}.`, 'alert');
        if (target.cap <= 0) overloadObject(state, target.uid);
      }
      pushLog(state, `${card.name} moves ${target.name} from Node (${fromRow + 1},${fromCol + 1}) to Node (${target.row + 1},${target.col + 1}) in a straight line.`, owner);
      state.hand[owner].splice(handIndex, 1);
      state.discard[owner].push(card.id);
      state.voltage[owner] -= card.cost;
      return true;
    }
    if (card.effect === 'evasive') {
      const target = unitAt(state, row, col);
      if (!target || target.kind !== 'unit') return false;
      target.evasiveUntilOwner = owner;
      pushLog(state, `${card.name}: ${target.name} cannot be attacked until the beginning of your next turn.`, owner);
      state.hand[owner].splice(handIndex, 1);
      state.discard[owner].push(card.id);
      state.voltage[owner] -= card.cost;
      return true;
    }
    if (card.effect === 'dismount') {
      const pilot = unitAt(state, row, col);
      if (!pilot || pilot.owner !== owner || !canDismountTo(state, pilot, secondRow, secondCol)) return false;
      const passenger = pilotPassenger(state, pilot);
      if (!passenger) return false;
      const sharedCap = Math.max(0, pilot.cap);
      const sharedMaxCap = Math.max(1, pilot.maxCap);
      const hostMax = Math.max(0, pilot.pilotHostBase?.maxCap ?? pilot.baseCap ?? 0);
      const passengerMax = Math.max(0, passenger.maxCap ?? passenger.baseCap ?? 0);
      const hostMaxWithBonus = hostMax + Math.max(0, sharedMaxCap - hostMax - passengerMax);
      const hostShare = Math.min(hostMaxWithBonus, Math.round(sharedCap * hostMaxWithBonus / sharedMaxCap));
      const passengerShare = Math.max(0, sharedCap - hostShare);
      const base = pilot.pilotHostBase || {};
      pilot.amp = (base.amp ?? pilot.baseAmp ?? pilot.amp) + (pilot.pilotAmpBonus || 0);
      pilot.baseAmp = base.baseAmp ?? pilot.baseAmp;
      pilot.maxCap = hostMaxWithBonus;
      pilot.cap = hostShare;
      pilot.props = [...(base.props || pilot.props.filter((prop) => !passenger.props.includes(prop)))];
      pilot.propertyEffects = (base.propertyEffects || pilot.propertyEffects).map((effect) => ({ ...effect }));
      pilot.pilotedUid = null;
      delete pilot.pilotHostBase;
      delete pilot.pilotAmpBonus;
      passenger.pilotedBy = null;
      passenger.row = secondRow;
      passenger.col = secondCol;
      passenger.cap = Math.min(passenger.maxCap, passengerShare);
      passenger.moved = pilot.moved;
      passenger.movesThisTurn = pilot.movesThisTurn || 0;
      passenger.moveDirection = pilot.moveDirection ? { ...pilot.moveDirection } : null;
      passenger.attacked = pilot.attacked;
      passenger.deactivated = pilot.deactivated;
      passenger.tempAmp = 0;
      passenger.chargeUsed = pilot.chargeUsed || 0;
      pushLog(state, `${passenger.name} dismounts from ${pilot.name} to Node (${secondRow + 1},${secondCol + 1}). Shared Capacity is split between them.`, owner);
      state.hand[owner].splice(handIndex, 1);
      state.discard[owner].push(card.id);
      state.voltage[owner] -= card.cost;
      return true;
    }
    if (card.effect === 'divertpower') {
      const deactivateTarget = unitAt(state, row, col);
      const reactivateTarget = unitAt(state, secondRow, secondCol);
      if (!deactivateTarget || deactivateTarget.kind !== 'unit' || deactivateTarget.owner !== owner || deactivateTarget.deactivated) return false;
      if (!reactivateTarget || reactivateTarget.kind !== 'unit' || reactivateTarget.owner !== owner) return false;
      if (reactivateTarget.uid !== deactivateTarget.uid && !reactivateTarget.deactivated) return false;
      deactivateTarget.deactivated = true;
      reactivateTarget.deactivated = false;
      pushLog(state, `${card.name}: ${deactivateTarget.name} is deactivated.`, owner);
      pushLog(state, `${card.name}: ${reactivateTarget.name} is reactivated.`, owner);
      state.hand[owner].splice(handIndex, 1);
      state.discard[owner].push(card.id);
      state.voltage[owner] -= card.cost;
      return true;
    }
    if (!commandTargetOk(state, owner, card.id, row, col)) return false;
    const amount = card.amount || 0;
    const target = unitAt(state, row, col);

    if (card.effect === 'damage') {
      if (!target) return false;
      strike(
        state,
        { name: card.name, owner, amp: amount || 2, tempAmp: 0, props: [] },
        { type: 'object', uid: target.uid }
      );
    } else if (card.effect === 'buff') {
      if (!target) return false;
      target.tempAmp += amount || 2;
      pushLog(state, `${card.name}: ${target.name} gains +${amount || 2} Amperage until your next turn.`, owner);
    } else if (card.effect === 'repair') {
      if (!target) return false;
      target.cap = Math.min(target.maxCap, target.cap + (amount || 3));
      pushLog(state, `${card.name}: ${target.name} restores Capacity to ${target.cap}/${target.maxCap}.`, owner);
    } else if (card.effect === 'weaken') {
      if (!target) return false;
      target.tempAmp -= amount || 2;
      pushLog(
        state,
        `${card.name}: ${target.name} loses ${amount || 2} Amperage until its next turn.`,
        owner
      );
    } else if (card.effect === 'refresh') {
      if (!target) return false;
      target.moved = false;
      target.movesThisTurn = 0;
      target.moveDirection = null;
      target.attacked = false;
      target.deactivated = false;
      pushLog(state, `${card.name}: ${target.name} is ready to act again.`, owner);
    } else if (card.effect === 'reactivate') {
      if (!target) return false;
      target.deactivated = false;
      pushLog(state, `${card.name}: ${target.name} is reactivated.`, owner);
    } else if (card.effect === 'collapse') {
      const isBlackHole =
        (card.id || '').replace(/[^a-z0-9]/gi, '').toLowerCase() === 'blackhole' ||
        (card.name || '').trim().toLowerCase() === 'black hole';
      if (isBlackHole) collapseBlackHole(state, row, col, owner);
      else collapseNode(state, row, col, owner);
    } else if (card.effect === 'overload') {
      if (!target) return false;
      pushLog(state, `${card.name}: ${target.name} is Overloaded.`, owner);
      overloadObject(state, target.uid, owner);
    } else if (card.effect === 'return_home') {
      if (!target) return false;
      const spot = returnSpot(state, target.owner);
      if (!spot) return false;
      target.row = spot.row;
      target.col = spot.col;
      syncPilotPosition(state, target);
      target.moved = true;
      pushLog(state, `${card.name} returns ${target.name} to ${possessive(state, target.owner)} Home Base.`, owner);
    }
    state.hand[owner].splice(handIndex, 1);
    state.discard[owner].push(card.id);
    state.voltage[owner] -= card.cost;
    return true;
  }

  if (card.type === 'Generator') {
    const host = unitAt(state, row, col);
    if (!host || host.owner !== owner) return false;
    if (generatorAt(state, row, col)) return false;
  } else if (!canDeploy(state, owner, row, col, card)) {
    return false;
  }

  // A custom property carries its own name for display, plus the engine
  // behaviour it resolves, so the Grid treats it like the built-in.
  const propsOnGrid = [...(card.props || [])];
  (card.fx || []).forEach((fx) => {
    if (!propsOnGrid.includes(fx)) propsOnGrid.push(fx);
  });

  const portalExit = isWormholeEffect(nodeEffect(state, row, col)) ? wormholeExit(state, row, col) : null;
  const placed = {
    uid: makeUid(state),
    cardId: card.id,
    owner,
    kind: card.type.toLowerCase(),
    name: card.name,
    amp: card.amp || 0,
    baseAmp: card.amp || 0,
    cap: card.cap || 0,
    baseCap: card.cap || 0,
    maxCap: card.cap || 0,
    bonus: card.bonus || 0,
    props: propsOnGrid,
    propertyEffects: (card.propertyEffects || []).map((effect) => ({ ...effect })),
    row: portalExit ? portalExit.row : row,
    col: portalExit ? portalExit.col : col,
    moved: false,
    movesThisTurn: 0,
    moveDirection: null,
    attacked: false,
    deactivated: false,
    tempAmp: 0,
    chargeUsed: 0,
    genBoosted: false,
    parallelUsed: false,
  };
  const nodeAbility = card.type === 'Generator' ? null : nodeEffect(state, row, col);
  if (nodeAbility === 'shield' && !placed.props.includes('Barrier')) placed.props.push('Barrier');
  if (nodeAbility === 'surge') {
    placed.amp += 1;
    placed.cap += 1;
    placed.maxCap += 1;
  }
  const existingPilot = unitAt(state, row, col);
  if (existingPilot && card.type === 'Unit' && existingPilot.owner === owner &&
      existingPilot.kind === 'unit' && existingPilot.props.includes('Pilot') && !existingPilot.pilotedUid) {
    existingPilot.pilotHostBase = {
      amp: existingPilot.amp,
      baseAmp: existingPilot.baseAmp,
      cap: existingPilot.cap,
      baseCap: existingPilot.baseCap,
      maxCap: existingPilot.maxCap,
      props: [...existingPilot.props],
      propertyEffects: (existingPilot.propertyEffects || []).map((effect) => ({ ...effect })),
    };
    existingPilot.pilotedUid = placed.uid;
    existingPilot.amp += placed.amp;
    existingPilot.cap += placed.cap;
    existingPilot.maxCap += placed.maxCap;
    existingPilot.props = [...new Set([...existingPilot.props, ...placed.props])];
    existingPilot.propertyEffects = [...(existingPilot.propertyEffects || []), ...(placed.propertyEffects || []).map((effect) => ({ ...effect }))];
    placed.pilotedBy = existingPilot.uid;
    placed.row = existingPilot.row;
    placed.col = existingPilot.col;
    pushLog(state, `${placed.name} boards ${existingPilot.name}. Their Amperage, Capacity, and properties are combined.`, owner);
  }
  state.objects.push(placed);
  if (card.type === 'Unit') {
    state.fieldStats = state.fieldStats || {};
    state.fieldStats[owner] = state.fieldStats[owner] || { unitsDeployed: 0, unitsOverloaded: 0 };
    state.fieldStats[owner].unitsDeployed += 1;
  }
  cue(state, owner, 'etb');

  state.hand[owner].splice(handIndex, 1);
  state.voltage[owner] -= card.cost;

  if (portalExit) {
    pushLog(state, `${placed.name} enters a wormhole and emerges at Node (${portalExit.row + 1},${portalExit.col + 1}).`, owner);
  }
  if (card.type === 'Generator') {
    pushLog(
      state,
      `${who(state, owner)} ${needsS(state, owner) ? 'installs' : 'install'} ${card.name} on Node (${row + 1},${col + 1}) (+${card.bonus} Voltage per turn).`,
      owner
    );
  } else {
    pushLog(
      state,
      `${who(state, owner)} ${needsS(state, owner) ? 'deploys' : 'deploy'} ${card.name} (${card.amp}/${card.cap}) to Node (${placed.row + 1},${placed.col + 1}).`,
      owner
    );
  }
  if (nodeAbility === 'shield') {
    pushLog(state, `Node (${row + 1},${col + 1}) shields ${placed.name} with Barrier.`, owner);
  }
  if (nodeAbility === 'surge') {
    pushLog(
      state,
      `Node (${row + 1},${col + 1}) surges ${placed.name} to ${placed.amp}/${placed.cap}.`,
      owner
    );
  }
  if (card.type !== 'Generator') springTrap(state, placed.row, placed.col);
  return true;
}

/* -------------------------------- reducer -------------------------------- */

export function applyAction(state, action) {
  if (state.winner) return state;
  if (action.owner && action.type !== 'END_TURN' && action.owner !== state.turn) return state;
  if (action.type === 'END_TURN' && action.owner !== state.turn) return state;

  const s = cloneState(state);

  switch (action.type) {
    case 'PLAY': {
      const cardId = s.hand[action.owner]?.[action.handIndex];
      if (!playCard(s, action.owner, action.handIndex, action.row, action.col, action.secondRow, action.secondCol)) return state;
      s.cardUsage ||= Object.fromEntries(sidesOf(s).map((side) => [side, {}]));
      s.cardUsage[action.owner] ||= {};
      if (cardId) s.cardUsage[action.owner][cardId] = (s.cardUsage[action.owner][cardId] || 0) + 1;
      return s;
    }

    case 'MOVE': {
      const mover = s.objects.find((o) => o.uid === action.uid && o.owner === action.owner && !o.pilotedBy);
      if (!mover || mover.kind !== 'unit') return state;
      const zoomerCanContinue = mover.props?.includes('Zoomer') && (mover.movesThisTurn || 0) < 2;
      if ((mover.moved && !zoomerCanContinue) || mover.deactivated) return state;
      if (!canMoveTo(s, mover, action.row, action.col)) return state;
      const fromRow = mover.row;
      const fromCol = mover.col;
      const entryRow = action.row;
      const entryCol = action.col;
      const portalExit = isWormholeEffect(nodeEffect(s, entryRow, entryCol))
        ? wormholeExit(s, entryRow, entryCol)
        : null;
      cue(s, action.owner, 'movement');
      mover.row = portalExit ? portalExit.row : entryRow;
      mover.col = portalExit ? portalExit.col : entryCol;
      syncPilotPosition(s, mover);
      mover.moveDirection = { dr: entryRow - fromRow, dc: entryCol - fromCol };
      mover.movesThisTurn = (mover.movesThisTurn || 0) + 1;
      mover.moved = true;
      if (portalExit) {
        pushLog(s, `${mover.name} enters a wormhole and emerges at Node (${mover.row + 1},${mover.col + 1}).`, action.owner);
      }
      springTrap(s, mover.row, mover.col);
      if (s.objects.some((entry) => entry.uid === mover.uid) && nodeEffect(s, entryRow, entryCol) === 'asteroid') {
        mover.cap -= 2;
        pushLog(s, `${mover.name} crosses an asteroid field and takes 2 damage. Capacity ${Math.max(0, mover.cap)}/${mover.maxCap}.`, 'alert');
        if (mover.cap <= 0) overloadObject(s, mover.uid);
      }
      if (action.owner === 'bot' || s.mode === 'local') {
        pushLog(
          s,
          `${who(s, action.owner)} moves ${mover.name} to Node (${mover.row + 1},${mover.col + 1}).`,
          action.owner
        );
      }
      return s;
    }

    case 'ATTACK': {
      const attacker = s.objects.find((o) => o.uid === action.uid && o.owner === action.owner && !o.pilotedBy);
      if (!attacker || attacker.kind === 'generator') return state;
      if (attacker.attacked || attacker.deactivated) return state;

      const legal = attackTargets(s, attacker);
      if (!legal.length) return state;

      if (attacker.props.includes('Shockwave')) {
        attacker.attacked = true;
        cue(s, attacker.owner, 'attack');
        pushLog(s, `${attacker.name} unleashes a Shockwave.`, attacker.owner);
        legal.forEach((target) => {
          if (s.winner) return;
          strike(s, attacker, target);
        });
        return s;
      }

      const chosen = legal.find((t) =>
        action.target.type === 'home'
          ? t.type === 'home' && t.owner === action.target.owner
          : t.type === 'object' && t.uid === action.target.uid
      );
      if (!chosen) return state;
      attacker.attacked = true;
      cue(s, attacker.owner, 'attack');
      strike(s, attacker, chosen);
      return s;
    }

    case 'SUPERCHARGE': {
      const obj = s.objects.find((o) => o.uid === action.uid && o.owner === action.owner);
      if (!obj) return state;
      if (obj.kind === 'generator') {
        if (obj.genBoosted || s.voltage[action.owner] < 2) return state;
        s.voltage[action.owner] -= 2;
        obj.bonus += 1;
        obj.genBoosted = true;
        cue(s, action.owner, 'supercharge');
        pushLog(s, `${obj.name} is supercharged: now +${obj.bonus} Voltage per turn.`, action.owner);
        return s;
      }
      if (obj.kind !== 'unit' || obj.pilotedBy) return state;
      if (obj.chargeUsed >= MAX_CHARGE_PER_TURN || s.voltage[action.owner] < 1) return state;
      s.voltage[action.owner] -= 1;
      obj.amp += 1;
      obj.cap += 1;
      obj.maxCap += 1;
      if (obj.pilotedUid) obj.pilotAmpBonus = (obj.pilotAmpBonus || 0) + 1;
      obj.chargeUsed += 1;
      cue(s, action.owner, 'supercharge');
      pushLog(s, `${obj.name} is supercharged to ${obj.amp}/${obj.cap}.`, action.owner);
      return s;
    }

    case 'END_TURN': {
      cue(s, action.owner, 'turnend');
      beginTurn(s, nextSide(state));
      return s;
    }

    default:
      return state;
  }
}

export function gameReducer(state, action) {
  if (action.type === 'NEW_GAME') {
    return createGame({
      deck: action.deck,
      mode: action.mode,
      difficulty: action.difficulty,
      scenario: action.scenario,
      variant: action.variant,
      size: action.size,
      players: action.players,
      map: action.map,
    });
  }
  if (action.type === 'BOT_STEP') return botStep(state);
  return applyAction(state, action);
}

/* ---------------------------------- bot ---------------------------------- */

function finishBot(state, action) {
  const owner = state.turn;
  const next = applyAction(state, { ...action, owner });
  if (next === state) {
    const ended = applyAction(state, { type: 'END_TURN', owner });
    return { ...ended, botSteps: 0 };
  }
  // Recording the steps of a finished turn would leak into the next one.
  if (action.type === 'END_TURN') return { ...next, botSteps: 0 };
  return { ...next, botSteps: (state.botSteps || 0) + 1 };
}

export function botStep(state) {
  if (state.winner) return state;
  const me = state.turn;
  const aiSides = state.ai || (state.mode === 'solo' ? ['bot'] : []);
  if (!aiSides.includes(me) || !sidesOf(state).includes(me)) return state;

  const diff = state.difficulty === 'easy' || state.difficulty === 'hard' ? state.difficulty : 'normal';
  const maxSteps = diff === 'easy' ? 8 : diff === 'hard' ? 46 : 30;
  if ((state.botSteps || 0) > maxSteps) return finishBot(state, { type: 'END_TURN' });

  const usesCommands = diff !== 'easy';
  const maxUnits = diff === 'easy' ? 3 : diff === 'hard' ? 9 : 7;
  const maxGenerators = diff === 'easy' ? 1 : diff === 'hard' ? 3 : 2;

  const enemies = enemiesOf(state, me);
  const mine = state.objects.filter((o) => o.owner === me && !o.pilotedBy);
  const attackers = mine.filter(
    (o) => (o.kind === 'unit' || o.kind === 'infrastructure') && !o.attacked && !o.deactivated
  );
  const units = mine.filter((o) => o.kind === 'unit');
  const generators = mine.filter((o) => o.kind === 'generator');
  const ownHome = state.homes[me];
  const enemyHomes = enemies
    .map((side) => state.homes[side])
    .filter((home) => home && home.capacity > 0)
    .sort((a, b) => distance(a, ownHome) - distance(b, ownHome));
  const contracts = state.targets?.[me] || [];
  const contractHomes = enemyHomes.filter((home) => contracts.includes(home.owner));
  const focus = contractHomes[0] || enemyHomes[0] || ownHome;
  const voltage = state.voltage[me];
  const hand = state.hand[me];

  const findCard = (predicate) => {
    let best = -1;
    hand.forEach((cardId, i) => {
      const card = CARDS[cardId];
      if (!card || card.cost > voltage || !predicate(card)) return;
      if (best === -1 || card.cost < CARDS[hand[best]].cost) best = i;
    });
    return best;
  };

  const spots = () => {
    const list = [];
    for (let r = 0; r < rowsOf(state); r += 1) {
      for (let c = 0; c < colsOf(state); c += 1) {
        if (unitAt(state, r, c)) continue;
        if (canDeploy(state, me, r, c)) list.push({ row: r, col: c });
      }
    }
    return list.sort((a, b) => distance(a, focus) - distance(b, focus));
  };

  // 1. Overclock a unit standing on an enemy Home Base line
  const overclockIndex = hand.findIndex((id) => id === 'overclock');
  if (usesCommands && overclockIndex >= 0 && voltage >= CARDS.overclock.cost) {
    const striker = attackers.find(
      (a) => a.kind === 'unit' && enemyHomes.some((home) => isAdjacent(a, home))
    );
    if (striker) return finishBot(state, { type: 'PLAY', handIndex: overclockIndex, row: striker.row, col: striker.col });
  }

  // 1b. The Overclocked bot pumps its breakers before swinging
  if (diff === 'hard') {
    const charger = attackers.find(
      (a) =>
        a.kind === 'unit' &&
        !a.attacked &&
        a.chargeUsed < MAX_CHARGE_PER_TURN &&
        enemyHomes.some((home) => isAdjacent(a, home))
    );
    if (charger && voltage >= 1) return finishBot(state, { type: 'SUPERCHARGE', uid: charger.uid });
  }

  // 2. Break an enemy Home Base open
  for (const attacker of attackers) {
    const homeTarget = attackTargets(state, attacker).find((t) => t.type === 'home');
    if (homeTarget) return finishBot(state, { type: 'ATTACK', uid: attacker.uid, target: homeTarget });
  }

  // 3. Take any kill it can get
  for (const attacker of attackers) {
    const options = attackTargets(state, attacker).filter((t) => t.type === 'object');
    for (const option of options) {
      const target = state.objects.find((o) => o.uid === option.uid);
      if (!target) continue;
      const dealt = Math.ceil((attacker.amp + (attacker.tempAmp || 0)) / (target.props.includes('Insulated') ? 2 : 1));
      if (target.cap <= dealt || attacker.props.includes('Short Circuiting')) {
        return finishBot(state, { type: 'ATTACK', uid: attacker.uid, target: option });
      }
    }
  }

  // 4. Otherwise hit the softest adjacent object
  for (const attacker of attackers) {
    const options = attackTargets(state, attacker)
      .filter((t) => t.type === 'object')
      .map((t) => ({ t, obj: state.objects.find((o) => o.uid === t.uid) }))
      .filter((entry) => entry.obj)
      .sort((a, b) => a.obj.cap - b.obj.cap);
    if (options.length) return finishBot(state, { type: 'ATTACK', uid: attacker.uid, target: options[0].t });
  }

  // 5. Advance
  for (const unit of units) {
    const canContinueZoomerMove = unit.props?.includes('Zoomer') && (unit.movesThisTurn || 0) < 2;
    if ((unit.moved && !canContinueZoomerMove) || unit.deactivated) continue;
    let best = null;
    let bestDistance = distance(unit, focus);
    for (const [dr, dc] of DIRS) {
      const row = unit.row + dr;
      const col = unit.col + dc;
      if (!canMoveTo(state, unit, row, col)) continue;
      const exit = isWormholeEffect(nodeEffect(state, row, col)) ? wormholeExit(state, row, col) : null;
      const destination = exit || { row, col };
      const d = distance(destination, focus);
      if (d < bestDistance) {
        best = { row, col };
        bestDistance = d;
      }
    }
    if (best) return finishBot(state, { type: 'MOVE', uid: unit.uid, row: best.row, col: best.col });
  }

  // 6. Develop the board
  if (usesCommands) {
    const nodeCollapseIndex = hand.findIndex((id) => id === 'nodecollapse');
    if (nodeCollapseIndex >= 0 && voltage >= CARDS.nodecollapse.cost) {
      const prize = state.objects
        .filter((o) => !o.pilotedBy && enemies.includes(o.owner) && o.kind === 'unit')
        .sort((a, b) => b.amp + b.cap - (a.amp + a.cap))[0];
      if (prize) {
        return finishBot(state, { type: 'PLAY', handIndex: nodeCollapseIndex, row: prize.row, col: prize.col });
      }
    }

    const faultIndex = hand.findIndex((id) => id === 'groundfault');
    if (faultIndex >= 0 && voltage >= CARDS.groundfault.cost) {
      const targets = state.objects.filter((o) => !o.pilotedBy && enemies.includes(o.owner) && o.kind === 'unit');
      const killable = targets.filter((o) => o.cap <= 2).sort((a, b) => b.amp - a.amp)[0];
      const biggest = [...targets].sort((a, b) => b.amp * b.cap - a.amp * a.cap)[0];
      const pick = killable || (diff === 'hard' || voltage >= 5 ? biggest : null);
      if (pick) return finishBot(state, { type: 'PLAY', handIndex: faultIndex, row: pick.row, col: pick.col });
    }
  }

  if (generators.length < maxGenerators) {
    const genIndex = findCard((card) => card.type === 'Generator');
    if (genIndex >= 0) {
      const host = units
        .filter((u) => !generatorAt(state, u.row, u.col))
        .sort((a, b) => distance(a, focus) - distance(b, focus))[0];
      if (host) return finishBot(state, { type: 'PLAY', handIndex: genIndex, row: host.row, col: host.col });
    }
  }

  const unitIndex = findCard((card) => card.type === 'Unit');
  if (unitIndex >= 0 && units.length < maxUnits) {
    const open = spots();
    if (open.length) return finishBot(state, { type: 'PLAY', handIndex: unitIndex, row: open[0].row, col: open[0].col });
  }

  const infraIndex = findCard((card) => card.type === 'Infrastructure');
  if (infraIndex >= 0 && mine.filter((o) => o.kind === 'infrastructure').length < (diff === 'hard' ? 3 : 2)) {
    const open = spots();
    if (open.length) return finishBot(state, { type: 'PLAY', handIndex: infraIndex, row: open[0].row, col: open[0].col });
  }

  return finishBot(state, { type: 'END_TURN' });
}