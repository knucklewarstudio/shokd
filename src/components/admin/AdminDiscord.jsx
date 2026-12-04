const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useState } from 'react';

import { CARD_LIBRARY } from '@/game/cards';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5';

const ENDPOINT = 'https://shokd.db.app/functions/discordInteractions';

export default function AdminDiscord() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [entries, setEntries] = useState([]);
  const [links, setLinks] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      db.entities.TournamentEntry.filter({}, { sort: '-created_date', limit: 50 }).catch(() => ({ items: [] })),
      db.entities.DiscordLink.filter({ linked: true }, { limit: 100 }).catch(() => ({ items: [] })),
    ]).then(([entryPage, linkPage]) => {
      if (cancelled) return;
      setEntries(entryPage.items || []);
      setLinks(linkPage.items || []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function syncCatalogue() {
    setBusy(true);
    setNote(null);
    try {
      const cards = CARD_LIBRARY.map((card) => ({
        id: card.id,
        name: card.name,
        type: card.type,
        cost: card.cost,
        amp: card.amp ?? null,
        cap: card.cap ?? null,
        bonus: card.bonus ?? null,
        props: card.props || [],
        text: card.text || '',
        set: card.set || 'core',
        effect: card.effect || null,
        amount: card.amount ?? null,
        short: card.short || null,
      }));
      const response = await db.functions.invoke('syncCardCatalog', { cards });
      setNote(`${response.data.synced} cards synced to the bot.`);
    } catch (err) {
      setNote('Sync failed. Check the function logs.');
    } finally {
      setBusy(false);
    }
  }

  async function syncCommands() {
    setBusy(true);
    setNote(null);
    try {
      const response = await db.functions.invoke('discordSyncCommands', {});
      setNote(response.data?.registered ? 'Slash commands registered.' : response.data?.error || 'Nothing registered.');
    } catch (err) {
      setNote('Could not reach Discord. Add the bot secrets first.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className={CARD}>
        <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Bot</p>
        <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">Discord</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
          Point the Interactions Endpoint URL in the Discord developer portal at this address, then register the
          commands.
        </p>
        <p className="mt-2 overflow-x-auto rounded-lg border border-border/60 bg-background/50 px-3 py-2 font-mono text-[10.5px] text-foreground">
          {ENDPOINT}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={syncCommands}
            disabled={busy}
            className="rounded-full bg-primary px-4 py-2 font-heading text-[12px] font-medium text-primary-foreground transition-all hover:brightness-110 disabled:opacity-50"
          >
            Register slash commands
          </button>
          <button
            type="button"
            onClick={syncCatalogue}
            disabled={busy}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
          >
            Sync card catalogue
          </button>
        </div>

        {note && <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-primary">{note}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-border/60 bg-background/40 px-2.5 py-2">
            <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">{links.length}</p>
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Linked accounts</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background/40 px-2.5 py-2">
            <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">{entries.length}</p>
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Tournament sign-ups</p>
          </div>
        </div>
      </div>

      <div className={CARD}>
        <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Sign-ups</p>
        {entries.length === 0 ? (
          <p className="mt-2 text-[11.5px] text-muted-foreground">No one has signed up through Discord yet.</p>
        ) : (
          <div className="mt-2 divide-y divide-border/50">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-[12.5px] tracking-tight">
                    {entry.display_name || entry.user_email}
                  </p>
                  <p className="truncate font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    {entry.tournament_name} &middot; {entry.discord_name || 'Discord'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}