const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

const DISCORD_API = 'https://discord.com/api/v10';

const COMMANDS = [
  {
    name: 'card',
    description: 'Look up a Shokd card',
    options: [{ type: 3, name: 'query', description: 'Card name', required: true }],
  },
  {
    name: 'map',
    description: 'Look up a Shokd map and its special tiles',
    options: [{ type: 3, name: 'name', description: 'Map name', required: false }],
  },
  {
    name: 'leaderboard',
    description: 'Show the Shokd standings',
    options: [
      {
        type: 3,
        name: 'board',
        description: 'Which board',
        required: false,
        choices: [
          { name: 'Wins', value: 'wins' },
          { name: 'Win rate', value: 'rate' },
          { name: 'Streak', value: 'streak' },
        ],
      },
    ],
  },
  {
    name: 'link',
    description: 'Link your Discord to your Shokd account',
    options: [{ type: 3, name: 'code', description: 'Code from your profile page', required: true }],
  },
  { name: 'tournaments', description: 'List the open Shokd events' },
  {
    name: 'signup',
    description: 'Enter an open tournament with your linked account',
    options: [{ type: 3, name: 'event', description: 'Event name', required: true }],
  },
];

async function discord(path, token, init) {
  const response = await fetch(`${DISCORD_API}${path}`, {
    ...init,
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const token = secrets.get('DISCORD_BOT_TOKEN');
    if (!token) return Response.json({ error: 'Add the Discord bot secrets first' }, { status: 400 });

    // The token's own application ID is authoritative — an old ID in the secrets cannot break this.
    const me = await discord('/applications/@me', token, { method: 'GET' });
    if (!me.ok) {
      return Response.json({ registered: 0, error: `Discord rejected the bot token (${me.status})` });
    }
    const applicationId = me.data?.id;
    if (!applicationId) return Response.json({ registered: 0, error: 'Discord returned no application' });

    const guildId = (secrets.get('DISCORD_GUILD_ID') || '').trim();
    const attempts = [];
    if (guildId) attempts.push({ scope: 'server', path: `/applications/${applicationId}/guilds/${guildId}/commands` });
    attempts.push({ scope: 'global', path: `/applications/${applicationId}/commands` });

    let lastError = null;
    for (const attempt of attempts) {
      const result = await discord(attempt.path, token, {
        method: 'PUT',
        body: JSON.stringify(COMMANDS),
      });
      if (result.ok) {
        return Response.json({
          registered: Array.isArray(result.data) ? result.data.length : COMMANDS.length,
          scope: attempt.scope,
          app: me.data?.name || null,
          note:
            attempt.scope === 'global' && guildId
              ? 'Server registration needs the bot invited to that server, so these went global.'
              : null,
        });
      }
      lastError = result;
    }

    return Response.json({
      registered: 0,
      app: me.data?.name || null,
      error: `Discord said: ${lastError?.data?.message || lastError?.status}`,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}