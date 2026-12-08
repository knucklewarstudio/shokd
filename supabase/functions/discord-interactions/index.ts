import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

const APP_URL = "https://knucklewarstudio.github.io/shokd";
const DISCORD_API = "https://discord.com/api/v10";
const SET_LABELS: Record<string, string> = { core: "Core", robots: "Robots Activate" };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
function hexToBytes(hex: string) {
  const clean = String(hex || "").trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
async function signatureValid(publicKeyHex: string, signatureHex: string, timestamp: string, rawBody: string) {
  const keyBytes = hexToBytes(publicKeyHex);
  const signature = hexToBytes(signatureHex);
  if (!keyBytes || keyBytes.length !== 32 || !signature || signature.length !== 64) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
  const spki = new Uint8Array([0x30,0x2a,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x03,0x21,0x00,...keyBytes]);
  try {
    const key = await crypto.subtle.importKey("spki", spki, { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, signature, new TextEncoder().encode(timestamp + rawBody));
  } catch (error) {
    console.error("Discord signature verification failed:", error);
    return false;
  }
}
function option(payload: any, name: string) {
  const found = (payload?.data?.options || []).find((entry: any) => entry.name === name);
  return found ? String(found.value || "").trim() : "";
}
function reply(content: string) {
  return json({ type: 4, data: { content: content.slice(0, 1900) } });
}
function cardBlock(card: any) {
  const setLabel = SET_LABELS[card.set] || card.set || "Core";
  const lines = [`**${card.name}** · ${card.type} · ${card.cost} Volt · ${setLabel}`];
  if (card.amp !== null && card.amp !== undefined) lines.push(`Amperage ${card.amp} · Capacity ${card.cap ?? "?"}`);
  if (card.bonus) lines.push(`Generator · +${card.bonus} Voltage each turn`);
  if (card.short) lines.push(`Effect · ${card.short}`);
  if (Array.isArray(card.props) && card.props.length) lines.push(`Properties · ${card.props.join(", ")}`);
  lines.push(`> ${card.text}`);
  return lines.join("\n");
}
function mapBlock(map: any) {
  const nodes = Array.isArray(map.nodes) ? map.nodes : [];
  const counts = nodes.reduce((result: Record<string, number>, node: any) => {
    const effect = String(node?.effect || "special");
    result[effect] = (result[effect] || 0) + 1;
    return result;
  }, {});
  const specialTiles = Object.entries(counts).map(([effect, count]) => `${effect}: ${count}`).join(", ");
  const dimensions = map.rows && map.cols ? `${map.rows}×${map.cols}` : `${map.size}×${map.size}`;
  return [
    `**${map.name}** · ${dimensions}`,
    map.blurb || "",
    map.is_active ? "Status · Published" : "Status · Unpublished",
    `Spawns · ${Array.isArray(map.spawns) ? map.spawns.length : 0}`,
    specialTiles ? `Special tiles · ${specialTiles}` : "No special tiles listed.",
  ].filter(Boolean).join("\n");
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const rawBody = await req.text();
  const signature = req.headers.get("x-signature-ed25519") || "";
  const timestamp = req.headers.get("x-signature-timestamp") || "";
  const publicKey = Deno.env.get("DISCORD_PUBLIC_KEY") || "";
  if (!publicKey) return new Response("Discord public key is not configured", { status: 503 });
  if (!signature || !timestamp || !(await signatureValid(publicKey, signature, timestamp, rawBody))) {
    return new Response("Invalid request signature", { status: 401 });
  }

  let payload: any;
  try { payload = JSON.parse(rawBody); } catch { return new Response("Invalid JSON", { status: 400 }); }
  if (payload.type === 1) return json({ type: 1 });
  if (payload.type !== 2) return reply("That interaction is not supported yet.");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return reply("Shokd account services are temporarily unavailable.");
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const command = payload.data?.name;
  const user = payload.member?.user || payload.user || {};
  const discord = { id: String(user.id || ""), name: user.global_name || user.username || "player" };

  try {
    if (command === "card") {
      const query = option(payload, "query").slice(0, 80);
      if (!query) return reply("Tell me which card to look up.");
      const safeQuery = query.replace(/[%_]/g, " ").trim();
      let { data: cards, error: cardError } = await db.from("card_info")
        .select("card_id,name,type,cost,amp,cap,bonus,props,text,set,effect,amount,short")
        .ilike("name", `%${safeQuery}%`).order("name").limit(5);
      if (cardError) throw cardError;
      if (!cards?.length) {
        const result = await db.from("card_info")
          .select("card_id,name,type,cost,amp,cap,bonus,props,text,set,effect,amount,short")
          .ilike("card_id", `%${safeQuery}%`).order("name").limit(5);
        if (result.error) throw result.error;
        cards = result.data || [];
      }
      if (!cards?.length) return reply(`No Shokd card matched "${query}". Check the card name and try again.`);
      return reply(cards.map(cardBlock).join("\n\n"));
    }

    if (command === "map") {
      const query = option(payload, "name").slice(0, 80).replace(/[%_]/g, " ").trim();
      let mapQuery = db.from("game_maps")
        .select("key,name,blurb,size,rows,cols,spawns,nodes,is_active")
        .order("name").limit(10);
      if (query) mapQuery = mapQuery.ilike("name", `%${query}%`);
      const { data: maps, error: mapError } = await mapQuery;
      if (mapError) throw mapError;
      if (!maps?.length) {
        return reply(query
          ? `No Shokd map matched "${query}".`
          : "There are no maps in the catalogue yet.");
      }
      return reply(maps.map(mapBlock).join("\n\n"));
    }

    if (command === "link") {
      const code = option(payload, "code").toUpperCase();
      if (!code) return reply("Give me the code from your Shokd profile page.");
      const { data: link, error } = await db.from("discord_links").select("id,user_email,code,linked,discord_id")
        .eq("code", code).maybeSingle();
      if (error) throw error;
      if (!link) return reply(`No link code like that. Generate one at ${APP_URL}/profile and run /link again.`);
      if (link.linked || !link.code) return reply("That link code has already been used. Generate a new one in your Shokd profile.");
      const updatedAtResult = await db.from("discord_links").select("updated_at").eq("id", link.id).single();
      const issuedAt = Date.parse(updatedAtResult.data?.updated_at || "");
      if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > 15 * 60 * 1000) {
        return reply("That code has expired. Generate a fresh one in your Shokd profile.");
      }
      const { data: existing } = await db.from("discord_links").select("user_email").eq("discord_id", discord.id).maybeSingle();
      if (existing && existing.user_email.toLowerCase() !== link.user_email.toLowerCase()) {
        return reply("That Discord account is already linked to another Shokd account. Unlink it there first.");
      }
      const { error: updateError } = await db.from("discord_links").update({
        discord_id: discord.id, discord_name: discord.name, linked: true, code: null, updated_at: new Date().toISOString(),
      }).eq("id", link.id);
      if (updateError) throw updateError;
      const { data: profile } = await db.from("profiles").select("display_name").ilike("email", link.user_email).maybeSingle();
      const displayName = profile?.display_name || link.user_email.split("@")[0];
      return reply(`Linked to **${displayName}**. Try /leaderboard, or /signup to enter an event.`);
    }

    if (command === "leaderboard") {
      const board = option(payload, "board") || "wins";
      const { data, error } = await db.rpc("get_public_leaderboards");
      if (error) throw error;
      const boards = data?.boards || data || {};
      const rows = boards[board] || boards.wins || [];
      if (!rows.length) return reply("No matches on the record yet.");
      const title = board === "rate" ? "Win rate" : board === "streak" ? "Best streak" : "Wins";
      const lines = rows.slice(0, 10).map((row: any, index: number) => {
        const detail = board === "rate" ? `${row.rate}% (${row.wins}W ${row.losses}L)`
          : board === "streak" ? `${row.streak} in a row` : `${row.wins} wins (${row.games} played)`;
        return `${index + 1}. **${row.name}** — ${detail}`;
      });
      return reply(`**Shokd leaderboard · ${title}**\n${lines.join("\n")}${board === "rate" ? "\n-# Five matches minimum." : ""}`);
    }

    if (command === "tournaments") {
      const { data, error } = await db.from("tournaments").select("id,name,mode,seats,starts_at,prize_credits")
        .in("status", ["open", "live"]).order("starts_at", { ascending: true }).limit(8);
      if (error) throw error;
      if (!data?.length) return reply("No events are open right now. Check back soon.");
      const lines = data.map((event: any) => {
        const when = event.starts_at ? String(event.starts_at).slice(0, 10) : "date TBA";
        const prize = event.prize_credits ? ` · ${event.prize_credits} credits` : "";
        return `**${event.name}** · ${event.mode} · ${event.seats} seats · ${when}${prize}`;
      });
      return reply(`**Open events**\n${lines.join("\n")}\n\nSign up with /signup event:<name>.`);
    }

    if (command === "signup") {
      const name = option(payload, "event");
      if (!name) return reply("Which event? Run /tournaments to see the open ones.");
      const { data: link, error: linkError } = await db.from("discord_links")
        .select("user_email,discord_name").eq("discord_id", discord.id).eq("linked", true).maybeSingle();
      if (linkError) throw linkError;
      if (!link) return reply(`Link your account first: generate a code at ${APP_URL}/profile, then run /link code:<code>.`);
      const { data: events, error: eventsError } = await db.from("tournaments").select("*")
        .in("status", ["open", "live"]).order("starts_at", { ascending: true }).limit(100);
      if (eventsError) throw eventsError;
      const wanted = name.toLowerCase();
      const event = (events || []).find((entry: any) => String(entry.name).toLowerCase() === wanted)
        || (events || []).find((entry: any) => String(entry.name).toLowerCase().includes(wanted));
      if (!event) return reply(`No open event matches "${name}". Run /tournaments to see the list.`);
      const { data: existing, error: existingError } = await db.from("tournament_entries").select("id")
        .eq("tournament_id", event.id).ilike("user_email", link.user_email).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return reply(`You are already entered in **${event.name}**.`);
      const { count, error: countError } = await db.from("tournament_entries").select("id", { count: "exact", head: true })
        .eq("tournament_id", event.id);
      if (countError) throw countError;
      if (event.seats && (count || 0) >= event.seats) return reply(`**${event.name}** is full.`);
      const { data: profile } = await db.from("profiles").select("display_name").ilike("email", link.user_email).maybeSingle();
      const displayName = profile?.display_name || link.user_email.split("@")[0];
      const { error: insertError } = await db.from("tournament_entries").insert({
        tournament_id: event.id, tournament_name: event.name, user_email: link.user_email,
        display_name: displayName, discord_id: discord.id, discord_name: discord.name,
      });
      if (insertError?.code === "23505") return reply(`You are already entered in **${event.name}**.`);
      if (insertError) throw insertError;
      return reply(`**${displayName}** is in for **${event.name}**. Seat ${(count || 0) + 1} of ${event.seats}.`);
    }
    return reply("Unknown command. Try /card, /map, /leaderboard, /tournaments or /signup.");
  } catch (error) {
    console.error("Discord interaction failed:", error);
    return reply(`Something shorted out: ${String(error?.message || error).slice(0, 250)}`);
  }
});
