/**
 * Tournament format helpers. Kept independent of UI and persistence so the
 * scoring and pairing rules can be tested deterministically.
 */
export const TOURNAMENT_FORMATS = [
  { value: 'single_elimination', label: 'Single elimination' },
  { value: 'double_elimination', label: 'Double elimination' },
  { value: 'swiss', label: 'Swiss' },
  { value: 'round_robin', label: 'Round robin' },
  { value: 'group_points', label: 'Group points (kills + placement)' },
];

export const DEFAULT_PLACEMENT_POINTS = { 1: 10, 2: 7, 3: 5, 4: 3, 5: 2, 6: 1 };

export function scoreTournamentEntry({ kills = 0, placement = 0 }, tournament = {}) {
  const killValue = Math.max(0, Number(kills) || 0);
  const place = Math.max(0, Math.floor(Number(placement) || 0));
  let placementTable = DEFAULT_PLACEMENT_POINTS;
  try {
    const parsed = JSON.parse(tournament.placement_points || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) placementTable = { ...DEFAULT_PLACEMENT_POINTS, ...parsed };
  } catch { /* retain safe defaults */ }
  const perKill = Math.max(0, Number(tournament.points_per_kill ?? 1) || 0);
  return Math.round((killValue * perKill + (Number(placementTable[place]) || 0)) * 100) / 100;
}

/** Stable snake-draft group assignment avoids clustering adjacent seeds. */
export function distributeTournamentGroups(entries, groupCount = 4) {
  const count = Math.max(1, Math.min(26, Math.floor(Number(groupCount) || 1)));
  const sorted = [...entries].sort((a, b) =>
    (Number(b.points) || 0) - (Number(a.points) || 0) ||
    String(a.display_name || a.user_email).localeCompare(String(b.display_name || b.user_email))
  );
  const groups = Array.from({ length: count }, (_, i) => ({ id: `group-${i + 1}`, name: `Group ${String.fromCharCode(65 + i)}`, entries: [] }));
  sorted.forEach((entry, index) => {
    const cycle = Math.floor(index / count);
    const offset = index % count;
    const groupIndex = cycle % 2 === 0 ? offset : count - 1 - offset;
    groups[groupIndex].entries.push(entry);
  });
  return groups;
}

export function tournamentStandings(entries, tournament = {}) {
  return [...entries].map(entry => ({
    ...entry,
    calculated_points: entry.points !== undefined && entry.points !== null
      ? Math.round((Number(entry.points) || 0) * 100) / 100
      : scoreTournamentEntry(entry, tournament),
  })).sort((a, b) =>
    b.calculated_points - a.calculated_points ||
    (Number(b.kills) || 0) - (Number(a.kills) || 0) ||
    (Number(a.placement) || Infinity) - (Number(b.placement) || Infinity) ||
    String(a.display_name || a.user_email).localeCompare(String(b.display_name || b.user_email))
  );
}

/** Circle-method round robin. A null opponent denotes a bye for odd fields. */
export function generateRoundRobinRounds(entries) {
  const players = [...entries];
  if (players.length < 2) return [];
  if (players.length % 2) players.push(null);
  const rounds = [];
  const fixed = players[0];
  let rotating = players.slice(1);
  for (let round = 0; round < players.length - 1; round += 1) {
    const ring = [fixed, ...rotating];
    const pairings = [];
    for (let i = 0; i < ring.length / 2; i += 1) {
      const a = ring[i];
      const b = ring[ring.length - 1 - i];
      if (a && b) pairings.push([a, b]);
      else if (a || b) pairings.push([a || b, null]);
    }
    rounds.push(pairings);
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, -1)];
  }
  return rounds;
}

/** Swiss pairing by current score; avoids repeat opponents when possible. */
export function generateSwissPairings(entries, priorPairs = []) {
  const ranked = [...entries].sort((a, b) =>
    (Number(b.points) || 0) - (Number(a.points) || 0) ||
    String(a.display_name || a.user_email).localeCompare(String(b.display_name || b.user_email))
  );
  const used = new Set();
  const pairs = [];
  const prior = new Set(priorPairs.map(pair => [pair[0], pair[1]].sort().join('|')));
  for (let i = 0; i < ranked.length; i += 1) {
    if (used.has(i)) continue;
    let opponent = -1;
    for (let j = i + 1; j < ranked.length; j += 1) {
      if (used.has(j)) continue;
      const key = [ranked[i].user_email, ranked[j].user_email].sort().join('|');
      if (!prior.has(key)) { opponent = j; break; }
      if (opponent < 0) opponent = j;
    }
    used.add(i);
    if (opponent >= 0) { used.add(opponent); pairs.push([ranked[i], ranked[opponent]]); }
    else pairs.push([ranked[i], null]);
  }
  return pairs;
}

/** Seeded knockout opening round; byes are represented with opponent=null. */
export function generateSingleEliminationRound(entries) {
  const ranked = [...entries].sort((a, b) =>
    (Number(b.points) || 0) - (Number(a.points) || 0) ||
    String(a.display_name || a.user_email).localeCompare(String(b.display_name || b.user_email))
  );
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, ranked.length)));
  const slots = [...ranked, ...Array(Math.max(0, size - ranked.length)).fill(null)];
  const pairings = [];
  for (let i = 0; i < size / 2; i += 1) pairings.push([slots[i], slots[size - 1 - i]]);
  return pairings;
}
