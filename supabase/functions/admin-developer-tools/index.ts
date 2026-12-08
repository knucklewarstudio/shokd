import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const METHODS = ["merge", "squash", "rebase"];
const STATES = ["open", "closed", "all"];
const REPOSITORY = "knucklewarstudio/shokd";
const WORKFLOW = "pages.yml";
const PREVIEW_URL = "https://knucklewarstudio.github.io/shokd/";
const DISCORD_API = "https://discord.com/api/v10";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function githubHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "shokd-admin",
    "Content-Type": "application/json",
  };
}
async function github(path: string, token: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init, headers: { ...githubHeaders(token), ...(init.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null);
  return { response, data };
}
async function integrationStatus(repo: string, githubToken: string | null) {
  const githubStatus: any = { connected: false, account: null, repository: null, error: null };
  const discord: any = { configured: false, connected: false, bot: null, guild: null, error: null };
  if (!githubToken) githubStatus.error = "GITHUB_TOKEN is not set in Supabase Edge Function secrets";
  else {
    try {
      const me = await github("/user", githubToken);
      if (!me.response.ok) throw new Error(me.data?.message || `GitHub responded ${me.response.status}`);
      githubStatus.connected = true;
      githubStatus.account = { login: me.data?.login || null, name: me.data?.name || null, profile_url: me.data?.html_url || null };
      if (REPO_PATTERN.test(repo)) {
        const result = await github(`/repos/${repo}`, githubToken);
        if (!result.response.ok) githubStatus.error = result.data?.message || `GitHub responded ${result.response.status} for ${repo}`;
        else githubStatus.repository = {
          full_name: result.data.full_name, private: !!result.data.private,
          default_branch: result.data.default_branch || null, html_url: result.data.html_url || null,
          can_push: !!result.data.permissions?.push,
        };
      }
    } catch (error) { githubStatus.connected = false; githubStatus.error = (error as Error).message; }
  }
  const botToken = Deno.env.get("DISCORD_BOT_TOKEN");
  const guildId = (Deno.env.get("DISCORD_GUILD_ID") || "").trim();
  discord.configured = !!botToken;
  if (!botToken) discord.error = "DISCORD_BOT_TOKEN is not set";
  else {
    try {
      const botResponse = await fetch(`${DISCORD_API}/users/@me`, {
        headers: { Authorization: `Bot ${botToken}` }, signal: AbortSignal.timeout(10000),
      });
      const bot = await botResponse.json().catch(() => null);
      if (!botResponse.ok) throw new Error(bot?.message || `Discord responded ${botResponse.status}`);
      discord.connected = true;
      discord.bot = { username: bot?.username || null, discriminator: bot?.discriminator && bot.discriminator !== "0" ? bot.discriminator : null, id: bot?.id || null };
      if (!guildId) discord.error = "DISCORD_GUILD_ID is not set";
      else {
        const guildResponse = await fetch(`${DISCORD_API}/guilds/${guildId}`, {
          headers: { Authorization: `Bot ${botToken}` }, signal: AbortSignal.timeout(10000),
        });
        const guild = await guildResponse.json().catch(() => null);
        if (!guildResponse.ok) discord.error = guild?.message || `Discord responded ${guildResponse.status}`;
        else discord.guild = { id: guild.id, name: guild.name, members: guild.approximate_member_count ?? null };
      }
    } catch (error) { discord.connected = false; discord.error = (error as Error).message; }
  }
  return { checked_at: new Date().toISOString(), repo: repo || null, github: githubStatus, discord };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const bearer = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json({ error: "Unauthorized" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Server configuration error" }, 500);
  const authClient = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${bearer}` } } });
  const adminClient = createClient(url, service, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await authClient.auth.getUser(bearer);
  if (authError || !auth.user) return json({ error: "Unauthorized" }, 401);
  const { data: profile, error: profileError } = await adminClient.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (profileError) return json({ error: "Could not verify administrator access" }, 500);
  if (profile?.role !== "admin") return json({ error: "Admins only" }, 403);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ error: "A valid JSON body is required" }, 400);
  const action = String(body.action || "");
  const githubToken = Deno.env.get("GITHUB_TOKEN") || null;

  if (action === "integrationStatus") {
    const repo = String(body.repo || "").trim();
    return json(await integrationStatus(repo, githubToken));
  }
  if (action === "deployPreview") {
    if (!githubToken) return json({ error: "GITHUB_TOKEN is not set in Supabase Edge Function secrets" }, 503);
    const mode = body.mode === "dispatch" ? "dispatch" : "status";
    if (mode === "dispatch") {
      const result = await github(`/repos/${REPOSITORY}/actions/workflows/${WORKFLOW}/dispatches`, githubToken, {
        method: "POST", body: JSON.stringify({ ref: "main" }),
      });
      if (!result.response.ok) return json({ error: result.data?.message || `GitHub rejected deployment (${result.response.status})` }, result.response.status === 404 ? 404 : 502);
      return json({ ok: true, preview_url: PREVIEW_URL, message: "Preview deployment requested for the latest main branch. GitHub Actions will publish it when the build succeeds." });
    }
    const result = await github(`/repos/${REPOSITORY}/actions/workflows/${WORKFLOW}/runs?per_page=1`, githubToken);
    if (!result.response.ok) return json({ error: result.data?.message || `Could not read deployment status (${result.response.status})` }, 502);
    const run = result.data?.workflow_runs?.[0];
    return json({ preview_url: PREVIEW_URL, workflow: run ? { status: run.status, conclusion: run.conclusion, html_url: run.html_url, updated_at: run.updated_at } : null, message: run ? null : "No preview workflow runs yet." });
  }
  if (action === "githubPulls") {
    if (!githubToken) return json({ error: "GITHUB_TOKEN is not set in Supabase Edge Function secrets" }, 503);
    const repo = String(body.repo || "").trim();
    if (!REPO_PATTERN.test(repo)) return json({ error: "Repository must look like owner/name" }, 400);
    const operation = String(body.operation || "list");
    if (!["list", "merge", "close", "reopen"].includes(operation)) return json({ error: "Unknown pull request action" }, 400);
    const api = `/repos/${repo}`;
    if (operation === "list") {
      const state = STATES.includes(body.state) ? body.state : "open";
      const result = await github(`${api}/pulls?state=${state}&sort=updated&direction=desc&per_page=30`, githubToken);
      if (!result.response.ok) return json({ error: result.data?.message || `GitHub responded ${result.response.status}` }, result.response.status === 404 ? 404 : 502);
      const pulls = (Array.isArray(result.data) ? result.data : []).map((pull: any) => ({
        number: pull.number, title: pull.title, author: pull.user?.login || "unknown",
        head: pull.head?.ref || "", base: pull.base?.ref || "", draft: !!pull.draft,
        state: pull.state, merged: !!pull.merged_at, comments: pull.comments || 0,
        updated_at: pull.updated_at, html_url: pull.html_url,
      }));
      return json({ repo, state, pulls });
    }
    const number = Number(body.number);
    if (!Number.isSafeInteger(number) || number <= 0) return json({ error: "A valid pull request number is required" }, 400);
    if (operation === "merge") {
      const method = METHODS.includes(body.method) ? body.method : "squash";
      const result = await github(`${api}/pulls/${number}/merge`, githubToken, { method: "PUT", body: JSON.stringify({ merge_method: method }) });
      if (!result.response.ok) return json({ error: result.data?.message || `GitHub responded ${result.response.status}` }, 502);
      return json({ ok: true, merged: !!result.data?.merged, message: result.data?.message || "Pull request merged" });
    }
    const result = await github(`${api}/pulls/${number}`, githubToken, { method: "PATCH", body: JSON.stringify({ state: operation === "close" ? "closed" : "open" }) });
    if (!result.response.ok) return json({ error: result.data?.message || `GitHub responded ${result.response.status}` }, 502);
    return json({ ok: true, state: result.data?.state, number: result.data?.number });
  }
  return json({ error: "Unknown action" }, 400);
});
