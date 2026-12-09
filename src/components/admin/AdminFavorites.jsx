import { useCallback, useEffect, useMemo, useState } from 'react';
import supabase from '@/api/supabaseClient';
import { CARDS } from '@/game/cards';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const CHIP = 'font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground';

export default function AdminFavorites() {
  const [rows, setRows] = useState([]);
  const [decks, setDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [favoritesResult, decksResult] = await Promise.all([
        supabase.from('player_favorites').select('user_id,favorite_deck_id,favorite_card_id'),
        supabase.from('decks').select('id,name'),
      ]);
      if (favoritesResult.error) throw favoritesResult.error;
      if (decksResult.error) throw decksResult.error;
      setRows(favoritesResult.data || []);
      setDecks(decksResult.data || []);
    } catch (err) {
      setError(err?.message || 'Could not load favorite statistics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const deckNames = useMemo(() => new Map(decks.map((deck) => [deck.id, deck.name])), [decks]);
  const topCards = useMemo(() => {
    const counts = new Map();
    rows.forEach((row) => {
      if (row.favorite_card_id) counts.set(row.favorite_card_id, (counts.get(row.favorite_card_id) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [rows]);
  const topDecks = useMemo(() => {
    const counts = new Map();
    rows.forEach((row) => {
      if (row.favorite_deck_id) counts.set(row.favorite_deck_id, (counts.get(row.favorite_deck_id) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [rows]);

  return (
    <section className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className={CHIP}>Player preferences</p>
          <h2 className="mt-1 font-display text-lg font-medium">Favorite tracking</h2>
        </div>
        <button type="button" onClick={load} disabled={loading} className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:border-primary/50 hover:text-primary disabled:opacity-40">Refresh</button>
      </div>
      {error && <p role="alert" className="mt-3 text-[11px] text-destructive">{error}</p>}
      {loading ? <p className="py-8 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Loading favorites…</p> : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-3"><p className={CHIP}>Players tracked</p><strong className="mt-1 block font-mono text-xl tabular-nums">{rows.length}</strong></div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-3"><p className={CHIP}>Favorite decks</p><strong className="mt-1 block font-mono text-xl tabular-nums">{rows.filter((row) => row.favorite_deck_id).length}</strong></div>
            <div className="rounded-xl border border-border/60 bg-background/50 p-3"><p className={CHIP}>Favorite cards</p><strong className="mt-1 block font-mono text-xl tabular-nums">{rows.filter((row) => row.favorite_card_id).length}</strong></div>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <p className={CHIP}>Most favorited cards</p>
              <ol className="mt-2 space-y-2">
                {topCards.map(([id, count]) => <li key={id} className="flex items-center justify-between gap-3 border-b border-border/40 pb-2 text-[12px]"><span>{CARDS[id]?.name || id}</span><strong className="font-mono tabular-nums text-primary">{count}</strong></li>)}
                {!topCards.length && <li className="text-[11px] text-muted-foreground">No card favorites yet.</li>}
              </ol>
            </div>
            <div>
              <p className={CHIP}>Most favorited decks</p>
              <ol className="mt-2 space-y-2">
                {topDecks.map(([id, count]) => <li key={id} className="flex items-center justify-between gap-3 border-b border-border/40 pb-2 text-[12px]"><span>{deckNames.get(id) || 'Deleted deck'}</span><strong className="font-mono tabular-nums text-primary">{count}</strong></li>)}
                {!topDecks.length && <li className="text-[11px] text-muted-foreground">No deck favorites yet.</li>}
              </ol>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
