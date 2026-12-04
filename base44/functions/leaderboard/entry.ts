const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildBoards } from '../../shared/leaderboard.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const boards = await buildBoards(base44, { limit: 25 });

    const publish = (list) =>
      list.map((row, index) => ({
        rank: index + 1,
        name: row.name,
        wins: row.wins,
        games: row.games,
        losses: row.losses,
        rate: row.rate,
        streak: row.streak,
        you: row.email === user.email,
      }));

    const rankOf = (list) => {
      const index = list.findIndex((row) => row.email === user.email);
      return index < 0 ? null : index + 1;
    };

    const mine = boards.ranked.wins.find((row) => row.email === user.email) || null;

    return Response.json({
      boards: {
        wins: publish(boards.wins),
        rate: publish(boards.rate),
        streak: publish(boards.streak),
      },
      you: mine
        ? {
            name: mine.name,
            wins: mine.wins,
            games: mine.games,
            losses: mine.losses,
            rate: mine.rate,
            streak: mine.streak,
            ranks: {
              wins: rankOf(boards.ranked.wins),
              rate: rankOf(boards.ranked.rate),
              streak: rankOf(boards.ranked.streak),
            },
          }
        : null,
      players: boards.players,
      minGames: 5,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}