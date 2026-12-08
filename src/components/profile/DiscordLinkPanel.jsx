import { useCallback, useEffect, useState } from "react";
import supabase from "@/api/supabaseClient";

const CARD = "bcp-panel p-5";

function JoinButton() {
  return (
    <a href="https://discord.gg/kyTVmP22ms" target="_blank" rel="noreferrer"
      className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary">
      Join our Discord!
    </a>
  );
}

async function requestLinkAction(action) {
  const { data, error } = await supabase.functions.invoke("discord-link-account", { body: { action } });
  if (error) {
    let message = error.message || "The Discord link request failed.";
    if (error.context && typeof error.context.clone === "function") {
      try {
        const payload = await error.context.clone().json();
        if (payload?.error) message = payload.error;
      } catch { /* Keep the SDK error message. */ }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export default function DiscordLinkPanel({ user }) {
  const [link, setLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    if (!user?.email) {
      setLink(null);
      setLoading(false);
      return;
    }
    const data = await requestLinkAction("status");
    setLink(data.link || null);
    setNote("");
    setLoading(false);
  }, [user?.email]);

  useEffect(() => {
    let active = true;
    requestLinkAction("status")
      .then((data) => {
        if (active) {
          setLink(data.link || null);
          setNote("");
        }
      })
      .catch((error) => {
        if (active) setNote(error.message || "Could not load Discord link status.");
      })
      .finally(() => { if (active) setLoading(false); });
    const onFocus = () => {
      requestLinkAction("status").then((data) => {
        if (active) setLink(data.link || null);
      }).catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [user?.email]);

  async function createCode() {
    setBusy(true);
    setNote("");
    try {
      const data = await requestLinkAction("create");
      setLink(data.link || null);
    } catch (error) {
      setNote(error.message || "Could not generate a code.");
    } finally { setBusy(false); }
  }

  async function unlink() {
    setBusy(true);
    setNote("");
    try {
      await requestLinkAction("unlink");
      setLink(null);
    } catch (error) {
      setNote(error.message || "Could not unlink Discord.");
    } finally { setBusy(false); }
  }

  const linked = Boolean(link?.linked);

  return (
    <div className={CARD}>
      <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Discord</p>
      <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">
        {linked ? `Linked as ${link.discord_name || "Discord user"}` : "Link your Discord account"}
      </h2>
      <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
        {linked
          ? "Use /tournaments and /signup in the Shokd server to enter events with this account."
          : "Generate a code, then run /link in Discord with it. Linked accounts can sign up for tournaments from the server."}
      </p>
      {loading ? (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Loading…</p>
      ) : linked ? (
        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={() => load().catch((error) => setNote(error.message))}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Refresh</button>
          <button type="button" onClick={unlink} disabled={busy}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground disabled:opacity-50">Unlink</button>
          <JoinButton />
        </div>
      ) : (
        <>
          {link?.code && (
            <div className="bcp-panel bcp-panel-s mt-3 px-3.5 py-3">
              <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-primary">Your code</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-[0.22em] text-foreground">{link.code}</p>
              <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">
                In Discord, run <span className="font-mono text-foreground">/link code:{link.code}</span>. Codes expire after 15 minutes.
              </p>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={createCode} disabled={busy}
              className="rounded-full bg-primary px-4 py-2 font-heading text-[12px] font-medium text-primary-foreground disabled:opacity-50">
              {link?.code ? "New code" : "Generate code"}
            </button>
            {link?.code && <button type="button" onClick={() => load().catch((error) => setNote(error.message))}
              className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Refresh</button>}
            <JoinButton />
          </div>
        </>
      )}
      {note && <p role="status" className="mt-2 break-words font-mono text-[9px] text-opponent">{note}</p>}
    </div>
  );
}
