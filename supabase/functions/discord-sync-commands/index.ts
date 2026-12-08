import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const DISCORD_API = "https://discord.com/api/v10";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const COMMANDS = [
  { name: "card", description: "Look up a Shokd card", options: [{ type: 3, name: "query", description: "Card name", required: true }] },
  { name: "map", description: "Look up a Shokd map and its special tiles", options: [{ type: 3, name: "name", description: "Map name", required: false }] },
  { name: "leaderboard", description: "Show the Shokd standings", options: [{ type: 3, name: "board", description: "Which board", required: false, choices: [{ name: "Wins", value: "wins" }, { name: "Win rate", value: "rate" }, { name: "Streak", value: "streak" }] }] },
  { name: "link", description: "Link your Discord to your Shokd account", options: [{ type: 3, name: "code", description: "Code from your profile page", required: true }] },
  { name: "tournaments", description: "List the open Shokd events" },
  { name: "signup", description: "Enter an open tournament with your linked account", options: [{ type: 3, name: "event", description: "Event name", required: true }] },
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function readDefaultKey(variable: string): string | null {
  const raw = Deno.env.get(variable);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const value = parsed.default || Object.values(parsed)[0];
      return typeof value === "string" ? value : null;
    }
  } catch {
    // Older Supabase runtimes expose legacy keys as plain strings.
  }
  return raw;
}

async function discord(path: string, token: string, init: RequestInit) {
  const response = await fetch(`${DISCORD_API}${path}`, {
    ...init,
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, data };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || readDefaultKey("SUPABASE_PUBLISHABLE_KEYS");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || readDefaultKey("SUPABASE_SECRET_KEYS");
  const botToken = Deno.env.get("DISCORD_BOT_TOKEN");

  const missing = [
    !supabaseUrl && "SUPABASE_URL",
    !publishableKey && "Supabase publishable/anon key",
    !serviceKey && "Supabase secret/service-role key",
    !botToken && "DISCORD_BOT_TOKEN",
  ].filter(Boolean);

  if (missing.length) {
    return json({ error: `Missing server configuration: ${missing.join(", ")}` }, 500);
  }

  const authClient = createClient(supabaseUrl!, publishableKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const serviceClient = createClient(supabaseUrl!, serviceKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Unauthorized" }, 401);

  const { data: profile, error: profileError } = await serviceClient
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError) return json({ error: "Could not verify administrator access" }, 500);
  if (profile?.role !== "admin") return json({ error: "Admins only" }, 403);

  const me = await discord("/applications/@me", botToken!, { method: "GET" });
  if (!me.ok) return json({ registered: 0, error: `Discord rejected the bot token (${me.status})` }, 400);

  const applicationId = me.data?.id;
  if (!applicationId) return json({ registered: 0, error: "Discord returned no application" }, 502);

  const guildId = (Deno.env.get("DISCORD_GUILD_ID") || "").trim();
  const attempts = [];
  if (guildId) attempts.push({ scope: "server", path: `/applications/${applicationId}/guilds/${guildId}/commands` });
  attempts.push({ scope: "global", path: `/applications/${applicationId}/commands` });

  let lastError: any = null;
  for (const attempt of attempts) {
    const result = await discord(attempt.path, botToken!, {
      method: "PUT",
      body: JSON.stringify(COMMANDS),
    });

    if (result.ok) {
      return json({
        registered: Array.isArray(result.data) ? result.data.length : COMMANDS.length,
        scope: attempt.scope,
        app: me.data?.name || null,
        note: attempt.scope === "global" && guildId
          ? "Server registration failed; commands were registered globally."
          : null,
      });
    }
    lastError = result;
  }

  return json({
    registered: 0,
    app: me.data?.name || null,
    error: `Discord said: ${lastError?.data?.message || lastError?.status}`,
  }, 502);
});
