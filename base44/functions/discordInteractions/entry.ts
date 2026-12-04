const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';
import { buildBoards, SET_LABELS } from '../../shared/leaderboard.ts';
import { BUILTIN_MAPS, mapBlock, normalizeMap } from '../../shared/maps.ts';

const APP_URL = 'https://shokd.db.app';
const DISCORD_API = 'https://discord.com/api/v10';

function hexToBytes(hex) {
  const clean = String(hex || '').trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Discord signs every interaction with the app's Ed25519 key. */
async function signatureValid(publicKeyHex, signatureHex, timestamp, rawBody) {
  const rawKey = hexToBytes(publicKeyHex);
  const signature = hexToBytes(signatureHex);
  if (!rawKey || !signature || rawKey.length !== 32) return false;

  const message = new TextEncoder().encode(`${timestamp}${rawBody}`);
  const spki = new Uint8Array([
    0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00, ...rawKey,
  ]);

  for (const candidate of [{ format: 'raw', data: rawKey }, { format: 'spki', data: spki }]) {
    try {
      const key = await crypto.subtle.importKey(candidate.format, candidate.data, { name: 'Ed25519' }, false, [
        'verify',
      ]);
      if (await crypto.subtle.verify({ name: 'Ed25519' }, key, signature, message)) return true;
    } catch (error) {
      /* try the next key encoding */
    }
  }
  return false;
}

function option(payload, name) {
  const found = (payload?.data?.options || []).find((entry) => entry.name === name);
  return found ? String(found.value || '').trim() : '';
}

function reply(content) {
  return Response.json({ type: 4, data: { content: content.slice(0, 1900) } });
}

function cardBlock(card) {
  const setLabel = SET_LABELS[card.set] || card.set || 'Core';
  const lines = [`**${card.name}** \u00b7 ${card.type} \u00b7 ${card.cost} Volt \u00b7 ${setLabel}`];
  if (card.amp !== null && card.amp !== undefined) {
    lines.push(`Amperage ${card.amp} \u00b7 Capacity ${card.cap ?? '?'}`);
  }
  if (card.bonus) lines.push(`Generator \u00b7 +${card.bonus} Voltage each turn`);
  if (card.short) lines.push(`Effect \u00b7 ${card.short}`);
  if (Array.isArray(card.props) && card.props.length) lines.push(`Properties \u00b7 ${card.props.join(', ')}`);
  lines.push(`> ${card.text}`);
  return lines.join('\n');
}

async function cardCommand(base44, payload) {
  const query = option(payload, 'query').toLowerCase();
  if (!query) return reply('Give me a card name to look up.');

  const { items } = await db.asServiceRole.entities.CardInfo.filter({}, { limit: 500 });
  const matches = (items || []).filter(
    (card) =>
      String(card.name || '').toLowerCase().includes(query) ||
      String(card.card_id || '').includes(query.replace(/\s+/g, ''))
  );

  if (!matches.length) return reply(`No card matches "${query}".`);
  if (matches.length === 1) return reply(cardBlock(matches[0]));
  return reply(
    `${matches.length} cards match "${query}": ${matches.slice(0, 12).map((card) => card.name).join(', ')}\nTry a longer name.`
  );
}

async function mapCommand(base44, payload) {
  const query = option(payload, 'name').toLowerCase();
  const { items } = await db.asServiceRole.entities.GameMap.filter({ is_active: true }, { limit: 100 });
  const maps = [...BUILTIN_MAPS, ...(items || []).map(normalizeMap).filter((map) => map.key)];

  if (!query) {
    const lines = maps.slice(0, 12).map((map) => `**${map.name}** \u00b7 ${map.blurb || 'a custom Grid'}`);
    return reply(`**Shokd maps**\n${lines.join('\n')}\n\nRun /map name:<map> for its special tiles.`);
  }

  const map =
    maps.find((entry) => String(entry.name).toLowerCase() === query) ||
    maps.find((entry) => String(entry.name).toLowerCase().includes(query)) ||
    maps.find((entry) => String(entry.key).toLowerCase().includes(query));
  if (!map) return reply(`No map matches "${query}". Run /map to see every Grid.`);
  return reply(mapBlock(map));
}

async function leaderboardCommand(base44, payload) {
  const board = option(payload, 'board') || 'wins';
  const boards = await buildBoards(base44, { limit: 10 });
  const rows = boards[board] || boards.wins;
  if (!rows.length) return reply('No matches on the record yet.');

  const title = board === 'rate' ? 'Win rate' : board === 'streak' ? 'Best streak' : 'Wins';
  const lines = rows.map((row, index) => {
    const detail =
      board === 'rate'
        ? `${row.rate}% (${row.wins}W ${row.losses}L)`
        : board === 'streak'
          ? `${row.streak} in a row`
          : `${row.wins} wins (${row.games} played)`;
    return `${index + 1}. **${row.name}** \u2014 ${detail}`;
  });
  const note = board === 'rate' ? '\n-# Five matches minimum.' : '';
  return reply(`**Shokd leaderboard \u00b7 ${title}**\n${lines.join('\n')}${note}`);
}

async function linkCommand(base44, payload, discord) {
  const code = option(payload, 'code').toUpperCase();
  if (!code) return reply('Give me the code from your Shokd profile page.');

  const { items } = await db.asServiceRole.entities.DiscordLink.filter({ code }, { limit: 1 });
  const record = items?.[0];
  if (!record) {
    return reply(`No link code like that. Generate one at ${APP_URL}/profile and run /link again.`);
  }

  await db.asServiceRole.entities.DiscordLink.update(record.id, {
    discord_id: discord.id,
    discord_name: discord.name,
    linked: true,
    code: '',
  });

  const { items: profiles } = await db.asServiceRole.entities.PlayerProfile.filter(
    { user_email: record.user_email },
    { limit: 1 }
  );
  const name = profiles?.[0]?.display_name || String(record.user_email).split('@')[0];
  return reply(`Linked to **${name}**. Try /leaderboard, or /signup to enter an event.`);
}

async function tournamentCommand(base44) {
  const { items } = await db.asServiceRole.entities.Tournament.filter(
    { status: { $in: ['open', 'live'] } },
    { sort: 'starts_at', limit: 8 }
  );
  if (!items?.length) return reply('No events are open right now. Check back soon.');

  const lines = items.map((event) => {
    const when = event.starts_at ? String(event.starts_at).slice(0, 10) : 'date TBA';
    const prize = event.prize_credits ? ` \u00b7 ${event.prize_credits} credits` : '';
    return `**${event.name}** \u00b7 ${event.mode} \u00b7 ${event.seats} seats \u00b7 ${when}${prize}`;
  });
  return reply(`**Open events**\n${lines.join('\n')}\n\nSign up with /signup event:<name>.`);
}

async function signupCommand(base44, payload, discord) {
  const name = option(payload, 'event');
  if (!name) return reply('Which event? Run /tournaments to see the open ones.');

  const { items: links } = await db.asServiceRole.entities.DiscordLink.filter(
    { discord_id: discord.id, linked: true },
    { limit: 1 }
  );
  const link = links?.[0];
  if (!link) {
    return reply(`Link your account first: generate a code at ${APP_URL}/profile, then run /link code:<code>.`);
  }

  const { items: events } = await db.asServiceRole.entities.Tournament.filter(
    { status: { $in: ['open', 'live'] } },
    { sort: 'starts_at', limit: 20 }
  );
  const wanted = name.toLowerCase();
  const event =
    events.find((entry) => String(entry.name).toLowerCase() === wanted) ||
    events.find((entry) => String(entry.name).toLowerCase().includes(wanted));
  if (!event) return reply(`No open event matches "${name}". Run /tournaments to see the list.`);

  const { items: existing } = await db.asServiceRole.entities.TournamentEntry.filter(
    { tournament_id: event.id, user_email: link.user_email },
    { limit: 1 }
  );
  if (existing?.length) return reply(`You are already entered in **${event.name}**.`);

  const taken = await db.asServiceRole.entities.TournamentEntry.count({ tournament_id: event.id });
  if (event.seats && taken >= event.seats) return reply(`**${event.name}** is full.`);

  const { items: profiles } = await db.asServiceRole.entities.PlayerProfile.filter(
    { user_email: link.user_email },
    { limit: 1 }
  );
  const displayName = profiles?.[0]?.display_name || String(link.user_email).split('@')[0];

  await db.asServiceRole.entities.TournamentEntry.create({
    tournament_id: event.id,
    tournament_name: event.name,
    user_email: link.user_email,
    display_name: displayName,
    discord_id: discord.id,
    discord_name: discord.name,
  });

  return reply(`**${displayName}** is in for **${event.name}**. Seat ${taken + 1} of ${event.seats}.`);
}

export default async function (req) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-signature-ed25519');
    const timestamp = req.headers.get('x-signature-timestamp');
    if (!signature || !timestamp) return new Response('Bad request', { status: 400 });

    const valid = await signatureValid(secrets.get('DISCORD_PUBLIC_KEY'), signature, timestamp, rawBody);
    if (!valid) return new Response('Invalid request signature', { status: 401 });

    const payload = JSON.parse(rawBody);
    if (payload.type === 1) return Response.json({ type: 1 });
    if (payload.type !== 2) return reply('That interaction is not supported yet.');

    const base44 = createClientFromRequest(req);
    const user = payload.member?.user || payload.user || {};
    const discord = {
      id: String(user.id || ''),
      name: user.global_name || user.username || 'player',
    };

    switch (payload.data?.name) {
      case 'card':
        return await cardCommand(base44, payload);
      case 'map':
        return await mapCommand(base44, payload);
      case 'leaderboard':
        return await leaderboardCommand(base44, payload);
      case 'link':
        return await linkCommand(base44, payload, discord);
      case 'tournaments':
        return await tournamentCommand(base44);
      case 'signup':
        return await signupCommand(base44, payload, discord);
      default:
        return reply(`Unknown command. Try /card, /map, /leaderboard, /tournaments or /signup.`);
    }
  } catch (error) {
    return Response.json({
      type: 4,
      data: { content: `Something shorted out: ${String(error.message).slice(0, 300)}` },
    });
  }
}