import db from '@/api/base44Client';
import supabase from '@/api/supabaseClient';
import { useCallback, useEffect, useState } from 'react';

import { CARD_LIBRARY } from '@/game/cards';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5';
const ENDPOINT = 'https://jquwwqggroxoluyexcuh.supabase.co/functions/v1/discord-interactions';

async function getFunctionErrorMessage(error) {
  if (error?.context && typeof error.context.clone === 'function') {
    try {
      const payload = await error.context.clone().json();
      if (payload?.error) return payload.error;
      if (payload?.message) return payload.message;
    } catch {
      // Fall back to the SDK error message when the response is not JSON.
    }
  }
  return error?.message || 'The Supabase request failed';
}

export default function AdminDiscord() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [entries, setEntries] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDiscordData = useCallback(async () => {
    setLoading(true);
    try {
      const [entryResult, linkResult] = await Promise.all([
        supabase
          .from('tournament_entries')
          .select('id, tournament_name, display_name, user_email, discord_name, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('discord_links')
          .select('id, user_email, discord_id, discord_name, linked')
          .eq('linked', true)
          .limit(100),
      ]);

      if (entryResult.error) throw entryResult.error;
      if (linkResult.error) throw linkResult.error;
      setEntries(entryResult.data || []);
      setLinks(linkResult.data || []);
      setNote(null);
    } catch (err) {
      console.error('Supabase Discord admin data loading failed:', err);
      setNote(`Could not load Discord data: ${err.message || 'request failed'}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDiscordData();
  }, [loadDiscordData]);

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
      // Card catalogue content is still served by the legacy Base44 content function.
      const response = await db.functions.invoke('syncCardCatalog', { cards });
      setNote(`${response.data.synced} cards synced to the bot.`);
    } catch (err) {
      console.error('Discord card catalogue sync failed:', err);
      setNote(err.message || 'Card catalogue sync failed. Check the legacy content function logs.');
    } finally {
      setBusy(false);
    }
  }

  async function syncCommands() {
    setBusy(true);
    setNote(null);
    try {
      const { data, error } = await supabase.functions.invoke('discord-sync-commands', {
        body: {},
      });
      if (error) throw new Error(await getFunctionErrorMessage(error));
      if (!data?.registered) {
        throw new Error(data?.error || 'The command registration function did not confirm registration.');
      }
      setNote('Discord slash commands registered successfully.');
    } catch (err) {
      console.error('Supabase Discord command registration failed:', err);
      setNote(`Command registration failed: ${err.message || 'request failed'}`);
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
          This is the Supabase Interactions Endpoint. The Discord developer portal should point to this address.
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
          <button
            type="button"
            onClick={loadDiscordData}
            disabled={loading || busy}
            className="rounded-full border border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
          >
            Refresh data
          </button>
        </div>

        {note && <p role="status" className="mt-2 break-words font-mono text-[9px] uppercase tracking-[0.16em] text-primary">{note}</p>}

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
        {loading ? (
          <p className="mt-2 text-[11.5px] text-muted-foreground">Loading Supabase Discord data…</p>
        ) : entries.length === 0 ? (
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
