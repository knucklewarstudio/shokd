import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function makeCode() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = req.headers.get("Authorization")?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "Unauthorized" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publicKey || !serviceKey) {
    return json({ error: "Server configuration is incomplete" }, 500);
  }

  const authClient = createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user?.email) return json({ error: "A verified signed-in account is required" }, 401);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "A valid JSON request body is required" }, 400);
  }

  const action = String(body?.action || "status");
  const email = user.email.trim().toLowerCase();

  const { data: existing, error: lookupError } = await serviceClient
    .from("discord_links")
    .select("id,user_email,code,discord_id,discord_name,linked")
    .ilike("user_email", email)
    .maybeSingle();
  if (lookupError) {
    console.error("Discord link lookup failed:", lookupError);
    return json({ error: "Could not load Discord link status" }, 500);
  }

  if (action === "status") {
    return json({
      link: existing ? {
        code: existing.code,
        discord_name: existing.discord_name,
        linked: Boolean(existing.linked && existing.discord_id),
      } : null,
    });
  }

  if (action === "create") {
    if (existing?.linked && existing.discord_id) {
      return json({ error: "This account is already linked. Unlink it before generating a new code." }, 409);
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = makeCode();
      const now = new Date().toISOString();
      const update = {
        code,
        discord_id: null,
        discord_name: null,
        linked: false,
        updated_at: now,
      };
      const result = existing
        ? await serviceClient.from("discord_links").update(update).eq("id", existing.id).select("code").single()
        : await serviceClient.from("discord_links").insert({
            user_email: email,
            ...update,
          }).select("code").single();

      if (!result.error) return json({ link: { code: result.data.code, linked: false } });
      if (result.error.code !== "23505") {
        console.error("Discord link code creation failed:", result.error);
        return json({ error: "Could not generate a Discord link code" }, 500);
      }
    }
    return json({ error: "Could not generate a unique code. Please try again." }, 503);
  }

  if (action === "unlink") {
    if (!existing) return json({ link: null });
    const { error } = await serviceClient.from("discord_links").update({
      code: null,
      discord_id: null,
      discord_name: null,
      linked: false,
      updated_at: new Date().toISOString(),
    }).eq("id", existing.id);
    if (error) {
      console.error("Discord account unlink failed:", error);
      return json({ error: "Could not unlink the Discord account" }, 500);
    }
    return json({ link: null });
  }

  return json({ error: "Unknown action" }, 400);
});
