const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useState } from 'react';

const CARD = 'bcp-panel p-5';

function JoinButton() {
  return (
    <a
      href="https://discord.gg/kyTVmP22ms"
      target="_blank"
      rel="noreferrer"
      className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
    >
      Join our Discord!
    </a>
  );
}

function makeCode() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
}

export default function DiscordLinkPanel({ user }) {
  const [link, setLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user?.email) return;
    const page = await db.entities.DiscordLink.filter({ user_email: user.email }, { limit: 1 });
    setLink(page.items?.[0] || null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load().catch(() => setLoading(false));
    const onFocus = () => load().catch(() => {});
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  async function createCode() {
    if (!user?.email) return;
    setBusy(true);
    try {
      const code = makeCode();
      if (link) {
        const updated = await db.entities.DiscordLink.update(link.id, {
          code,
          discord_id: '',
          discord_name: '',
          linked: false,
        });
        setLink(updated);
      } else {
        const created = await db.entities.DiscordLink.create({ user_email: user.email, code, linked: false });
        setLink(created);
      }
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    if (!link) return;
    setBusy(true);
    try {
      await db.entities.DiscordLink.update(link.id, {
        code: '',
        discord_id: '',
        discord_name: '',
        linked: false,
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  const linked = !!link?.linked && !!link?.discord_id;

  return (
    <div className={CARD}>
      <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Discord</p>
      <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">
        {linked ? `Linked as ${link.discord_name || link.discord_id}` : 'Link your Discord account'}
      </h2>
      <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
        {linked
          ? 'Use /tournaments and /signup in the Shokd server to enter events with this account.'
          : 'Generate a code, then run /link in Discord with it. Linked accounts can sign up for tournaments from the server.'}
      </p>

      {loading ? (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Loading&hellip;</p>
      ) : linked ? (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={unlink}
            disabled={busy}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-opponent/50 hover:text-opponent disabled:opacity-50"
          >
            Unlink
          </button>
          <JoinButton />
        </div>
      ) : (
        <>
          {link?.code && (
            <div className="bcp-panel bcp-panel-s mt-3 px-3.5 py-3">
              <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-primary">Your code</p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-[0.22em] text-foreground">{link.code}</p>
              <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">
                In Discord, run <span className="font-mono text-foreground">/link code:{link.code}</span>. Come back
                here and refresh once the bot confirms.
              </p>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={createCode}
              disabled={busy}
              className="rounded-full bg-primary px-4 py-2 font-heading text-[12px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
            >
              {link?.code ? 'New code' : 'Generate code'}
            </button>
            {link?.code && (
              <button
                type="button"
                onClick={load}
                className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
              >
                Refresh
              </button>
            )}
            <JoinButton />
          </div>
        </>
      )}
    </div>
  );
}