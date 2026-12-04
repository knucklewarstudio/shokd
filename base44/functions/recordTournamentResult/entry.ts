const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SIDE_FIELDS = {
  player: 'host',
  bot: 'guest',
  ally: 'ally',
  foe: 'foe',
  p5: 'p5',
  p6: 'p6',
};

function parseState(raw) {
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function placementTable(raw) {
  const fallback = { 1: 10, 2: 7, 3: 5, 4: 3, 5: 2, 6: 1 };
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? { ...fallback, ...parsed }
      : fallback;
  } catch { return fallback; }
}

export default async function (req) {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await db.auth.me().catch((error) => error.status === 401 ? null : Promise.reject(error));
    if (!user?.email) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const matchId = String(body.matchId || '').trim();
    if (!matchId) return Response.json({ error: 'Match ID is required.' }, { status: 400 });

    const service = db.asServiceRole;
    const match = await service.entities.Match.get(matchId);
    if (!match?.tournament_id) return Response.json({ recorded: false, reason: 'not_a_tournament_match' });
    if (match.status !== 'finished') return Response.json({ error: 'The match is not finished.' }, { status: 409 });
    if (match.tournament_result_recorded) return Response.json({ recorded: true, duplicate: true });

    const participants = Object.entries(SIDE_FIELDS)
      .map(([side, field]) => ({ side, email: match[`${field}_email`] || '' }))
      .filter((seat) => seat.email);
    if (!participants.some((seat) => seat.email === user.email)) {
      return Response.json({ error: 'Only a player in this match can submit its result.' }, { status: 403 });
    }

    if (match.mode !== 'ffa') return Response.json({ error: 'Tournament group matches must use Free-for-all.' }, { status: 409 });

    const tournament = await service.entities.Tournament.get(match.tournament_id);
    if (!tournament || tournament.format !== 'group_points') {
      return Response.json({ error: 'This tournament does not use group-point scoring.' }, { status: 409 });
    }

    const state = parseState(match.game_state);
    if (!state?.winner || !state.tournamentStats) {
      return Response.json({ error: 'This match does not contain completed elimination statistics.' }, { status: 409 });
    }
    const winnerEmail = match.winner_email || '';
    if (winnerEmail && !participants.some((seat) => seat.email === winnerEmail)) {
      return Response.json({ error: 'The recorded winner is not seated in this match.' }, { status: 409 });
    }

    const entriesPage = await service.entities.TournamentEntry.filter({ tournament_id: tournament.id }, { limit: 500 });
    const entries = entriesPage?.items || [];
    const entryByEmail = new Map(entries.map((entry) => [entry.user_email, entry]));
    const playerEntries = participants.map((seat) => ({ ...seat, entry: entryByEmail.get(seat.email) }));
    if (playerEntries.some((seat) => !seat.entry)) {
      return Response.json({ error: 'Every player must be registered in this tournament.' }, { status: 409 });
    }
    if (playerEntries.some((seat) => !seat.entry.group_id)) {
      return Response.json({ error: 'The tournament administrator must assign every player to a group before match results can be scored.' }, { status: 409 });
    }
    const groups = new Set(playerEntries.map((seat) => seat.entry.group_id));
    if (groups.size !== 1) {
      return Response.json({ error: 'Tournament matches must be played within the same assigned group.' }, { status: 409 });
    }

    const table = placementTable(tournament.placement_points);
    const pointsPerKill = Math.max(0, Number(tournament.points_per_kill ?? 1) || 0);
    const results = [];
    for (const seat of playerEntries) {
      const kills = Math.max(0, Math.floor(Number(state.tournamentStats.kills?.[seat.side]) || 0));
      const placement = Math.max(1, Math.floor(Number(state.tournamentStats.placement?.[seat.side]) || (seat.side === state.winner ? 1 : participants.length)));
      const gained = kills * pointsPerKill + (Number(table[placement]) || 0);
      const entry = seat.entry;
      let processed = [];
      try {
        const parsed = JSON.parse(entry.processed_matches || '[]');
        if (Array.isArray(parsed)) processed = parsed;
      } catch { /* treat an invalid ledger as empty */ }
      if (processed.includes(match.id)) {
        results.push({ email: seat.email, duplicate: true });
        continue;
      }
      await service.entities.TournamentEntry.update(entry.id, {
        kills: (Number(entry.kills) || 0) + kills,
        placement,
        points: Math.round(((Number(entry.points) || 0) + gained) * 100) / 100,
        processed_matches: JSON.stringify([...processed, match.id]),
      });
      results.push({ email: seat.email, kills, placement, points: gained });
    }

    await service.entities.Match.update(match.id, { tournament_result_recorded: true });
    return Response.json({ recorded: true, tournament_id: tournament.id, results });
  } catch (error) {
    return Response.json({ error: String(error?.message || 'Could not record tournament result.').slice(0, 400) }, { status: 500 });
  }
}
