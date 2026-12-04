const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const DISCORD_API = 'https://discord.com/api/v10';
const GITHUB_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'shokd-admin',
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const repo = String(body.repo || '').trim();

    const github = { connected: false, account: null, repository: null, error: null };
    const discord = { configured: false, connected: false, bot: null, guild: null, error: null };

    // ---- GitHub: who the app's connector is acting as, and the exact repository
    let accessToken = null;
    try {
      const connection = await db.asServiceRole.connectors.getConnection('github');
      accessToken = connection?.accessToken || null;
    } catch (error) {
      github.error = 'GitHub is not connected to this app';
    }
    if (!accessToken && !github.error) github.error = 'GitHub is not connected to this app';

    if (accessToken) {
      try {
        const headers = { ...GITHUB_HEADERS, Authorization: `Bearer ${accessToken}` };
        const meResponse = await fetch('https://api.github.com/user', {
          headers,
          signal: AbortSignal.timeout(10000),
        });
        const me = await meResponse.json().catch(() => null);
        if (!meResponse.ok) throw new Error(me?.message || `GitHub responded ${meResponse.status}`);
        github.connected = true;
        github.account = {
          login: me?.login || null,
          name: me?.name || null,
          profile_url: me?.html_url || null,
        };

        if (REPO_PATTERN.test(repo)) {
          const repoResponse = await fetch(`https://api.github.com/repos/${repo}`, {
            headers,
            signal: AbortSignal.timeout(10000),
          });
          const data = await repoResponse.json().catch(() => null);
          if (!repoResponse.ok) {
            github.error = data?.message || `GitHub responded ${repoResponse.status} for ${repo}`;
          } else {
            github.repository = {
              full_name: data.full_name,
              private: !!data.private,
              default_branch: data.default_branch || null,
              html_url: data.html_url || null,
              can_push: !!data.permissions?.push,
            };
          }
        }
      } catch (error) {
        github.connected = false;
        github.error = error.message || 'GitHub could not be reached';
      }
    }

    // ---- Discord: the bot token and the server it serves
    const token = secrets.get('DISCORD_BOT_TOKEN');
    const guildId = (secrets.get('DISCORD_GUILD_ID') || '').trim();
    discord.configured = !!token;
    if (!token) {
      discord.error = 'DISCORD_BOT_TOKEN is not set';
    } else {
      try {
        const botResponse = await fetch(`${DISCORD_API}/users/@me`, {
          headers: { Authorization: `Bot ${token}` },
          signal: AbortSignal.timeout(10000),
        });
        const bot = await botResponse.json().catch(() => null);
        if (!botResponse.ok) throw new Error(bot?.message || `Discord responded ${botResponse.status}`);
        discord.connected = true;
        discord.bot = {
          username: bot?.username || null,
          discriminator: bot?.discriminator && bot.discriminator !== '0' ? bot.discriminator : null,
          id: bot?.id || null,
        };

        if (!guildId) {
          discord.error = 'DISCORD_GUILD_ID is not set';
        } else {
          const guildResponse = await fetch(`${DISCORD_API}/guilds/${guildId}`, {
            headers: { Authorization: `Bot ${token}` },
            signal: AbortSignal.timeout(10000),
          });
          const guild = await guildResponse.json().catch(() => null);
          if (!guildResponse.ok) {
            discord.error = guild?.message || `Discord responded ${guildResponse.status} for the server`;
          } else {
            discord.guild = { id: guild.id, name: guild.name, members: guild.approximate_member_count ?? null };
          }
        }
      } catch (error) {
        discord.connected = false;
        discord.error = error.message || 'Discord could not be reached';
      }
    }

    return Response.json({ checked_at: new Date().toISOString(), repo: repo || null, github, discord });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}