import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CARD_LIBRARY, CARD_TYPES } from '@/game/cards';
import { getPlayerUsage } from '@/game/favorites';
import { useAuth } from '@/lib/AuthContext';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import { createDeck, deckFromRecord, deleteDeck, listDecks, updateDeck } from '@/game/deckApi';
import { isLockedCard, loadUnlocks, totalLocked } from '@/game/unlocks';
import {
  DECK_MAX,
  DECK_MIN,
  MAX_COPIES,
  deckTotal,
  defaultDeck,
  loadDeck,
  saveDeck,
} from '@/game/deckStore';
import DeckCard from '@/components/deck/DeckCard';
import { cn } from '@/lib/utils';

const FILTERS = ['All', ...CARD_TYPES];

export default function Deck() {
  const navigate = useNavigate();
  const [deck, setDeck] = useState(loadDeck);
  const [filter, setFilter] = useState('All');
  const [saved, setSaved] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const [decks, setDecks] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState([]);
  const [usage, setUsage] = useState([]);
  const [favoriteError, setFavoriteError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setUnlocked([]);
      return undefined;
    }
    let cancelled = false;
    loadUnlocks(user)
      .then((cardIds) => { if (!cancelled) setUnlocked(cardIds); })
      .catch((error) => {
        if (!cancelled) console.error('Could not load unlocked cards:', error);
      });
    return () => { cancelled = true; };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    getPlayerUsage(user).then((rows) => { if (!cancelled) setUsage(rows); }).catch((error) => { if (!cancelled) setFavoriteError(error?.message || 'Could not load usage statistics'); });
    return () => { cancelled = true; };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated) {
      setDecks([]);
      return undefined;
    }
    let cancelled = false;
    listDecks(user)
      .then((rows) => {
        if (cancelled) return;
        setDecks(rows);
        const active = rows.find((record) => record.is_active);
        if (active && !currentId) {
          const stored = deckFromRecord(active);
          if (Object.keys(stored).length) {
            setDeck(stored);
            setCurrentId(active.id);
            setName(active.name || '');
          }
        }
      })
      .catch((error) => {
        if (!cancelled) setFavoriteError(error?.message || 'Could not load saved decks');
      });
    return () => { cancelled = true; };
  }, [isAuthenticated, user]);
  const usageCardCounts = useMemo(() => { const counts = {}; usage.forEach((row) => Object.entries(row.card_counts || {}).forEach(([id, n]) => { counts[id] = (counts[id] || 0) + Number(n || 0); })); return counts; }, [usage]);
  const favoriteCardId = Object.entries(usageCardCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const deckUsage = useMemo(() => { const counts = new Map(); usage.forEach((row) => { const signature = JSON.stringify([...(row.deck_cards || [])].sort((a, b) => String(a[0]).localeCompare(String(b[0])))); const item = counts.get(signature) || { count: 0 }; item.count += 1; counts.set(signature, item); }); return [...counts.values()].sort((a, b) => b.count - a.count); }, [usage]);
  const favoriteDeck = deckUsage[0];

  const total = deckTotal(deck);
  const deckFull = total >= DECK_MAX;
  const valid = total >= DECK_MIN && total <= DECK_MAX;

  const cards = useMemo(
    () => CARD_LIBRARY.filter((card) => filter === 'All' || card.type === filter),
    [filter]
  );

  function changeCount(cardId, delta) {
    setDeck((prev) => {
      const next = (prev[cardId] || 0) + delta;
      if (next < 0 || next > MAX_COPIES) return prev;
      if (delta > 0 && deckTotal(prev) >= DECK_MAX) return prev;
      const copy = { ...prev };
      if (next === 0) delete copy[cardId];
      else copy[cardId] = next;
      return copy;
    });
    setSaved(false);
  }

  async function persist({ asNew }) {
    saveDeck(deck);
    if (!isAuthenticated) return;
    setBusy(true);
    try {
      if (!asNew && currentId) {
        await updateDeck(user, currentId, { name: name.trim(), deck });
      } else {
        const record = await createDeck(user, name.trim() || 'My deck', deck);
        setCurrentId(record.id);
        setName(record.name);
      }
      setDecks(await listDecks(user));
    } finally {
      setBusy(false);
    }
  }

  function handleSave(play) {
    saveDeck(deck);
    persist({ asNew: false })
      .then(() => setSaved(true))
      .catch(() => {});
    if (play) navigate('/play');
  }

  async function handleSaveAs() {
    if (!name.trim()) return;
    try {
      await persist({ asNew: true });
      setSaved(true);
    } catch (err) {
      /* the deck stays in memory even if saving fails */
    }
  }

  function openDeck(record) {
    const stored = deckFromRecord(record);
    setDeck(Object.keys(stored).length ? stored : defaultDeck());
    setCurrentId(record.id);
    setName(record.name || '');
    setSaved(false);
  }

  async function handleDelete() {
    if (!currentId) return;
    setBusy(true);
    try {
      await deleteDeck(currentId, user);
      setCurrentId(null);
      setDecks(await listDecks(user));
    } finally {
      setBusy(false);
    }
  }

  function handleReset() {
    setDeck(defaultDeck());
    setSaved(false);
  }

  return (
    <ProfileSectionLayout active="collection">
      <div className="bcp-page min-h-screen bg-background pb-16">
      <section className="profile-collection-summary">
        <div className="profile-collection-unlocked"><h2>Cards Unlocked:</h2><strong>{unlocked.length}/{totalLocked()}</strong></div>
        <div className="profile-collection-stat"><h3>Decks:</h3><strong>{decks.length}</strong></div>
        <div className="profile-collection-stat"><h3>Favorite Card:</h3><strong>{CARD_LIBRARY.find((card) => card.id === favoriteCardId)?.name || 'Not played yet'}</strong></div>
        <div className="profile-collection-stat"><h3>Favorite Deck:</h3><strong>{favoriteDeck ? (favoriteDeck.count + ' matches') : 'No matches yet'}</strong></div>
      </section>
      <header className="pt-safe sticky top-0 z-20 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3 px-3 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className={cn('bcp-chip tabular-nums', !valid && 'bcp-chip-bad')}>
              {total} / {DECK_MAX}
            </span>
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={!valid}
              className="bcp-btn bcp-btn-s"
            >
              Save &amp; play
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={!valid}
              className="bcp-chip disabled:opacity-30"
            >
              {saved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-3 pt-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="bcp-title">Choose your cards.</h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
              Up to {MAX_COPIES} copies of a card, and {DECK_MIN}&ndash;{DECK_MAX} cards in total. The Practice Bot
              plays the standard deck.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="bcp-chip"
          >
            Reset to default
          </button>
        </div>


        {isAuthenticated && (
          <section className="mt-5 rounded-xl border border-border/70 bg-card/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-foreground">Saved decks</h2>
                <p className="mt-1 text-xs text-muted-foreground">Keep multiple builds and switch between them at any time.</p>
              </div>
              <span className="bcp-chip tabular-nums">{decks.length} saved</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {decks.map((record) => (
                <button key={record.id} type="button" onClick={() => openDeck(record)} disabled={busy} className={cn('bcp-chip', currentId === record.id && 'bcp-chip-on')}>
                  {record.name || 'Untitled deck'}{record.is_active ? ' · Active' : ''}
                </button>
              ))}
              {!decks.length && <p className="text-xs text-muted-foreground">No saved decks yet. Name this build and save it below.</p>}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={28} placeholder="Deck name" aria-label="Deck name" className="min-w-[180px] flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary" />
              <button type="button" onClick={() => handleSave(false)} disabled={!valid || busy} className="bcp-btn bcp-btn-s">{busy ? 'Saving…' : 'Save deck'}</button>
              <button type="button" onClick={handleSaveAs} disabled={!valid || !name.trim() || busy} className="bcp-chip disabled:opacity-40">Save as new</button>
              <button type="button" onClick={handleDelete} disabled={!currentId || busy} className="bcp-chip disabled:opacity-30">Delete selected</button>
              <button type="button" onClick={() => { setCurrentId(null); setName(''); setDeck(defaultDeck()); setSaved(false); }} disabled={busy} className="bcp-chip">New deck</button>
            </div>
            {favoriteError && <p role="alert" className="mt-2 text-xs text-amber-400">{favoriteError}</p>}
          </section>
        )}

        <div className="mt-5 flex flex-wrap gap-1.5">
          {FILTERS.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilter(type)}
              className={cn('bcp-chip', filter === type && 'bcp-chip-on')}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
            {valid ? 'Deck ready' : total < DECK_MIN ? `Add ${DECK_MIN - total} more cards` : `Remove ${total - DECK_MAX} cards`}
          </p>
          {unlocked.length < totalLocked() && (
            <Link
              to="/packs"
              className="font-mono text-[9px] uppercase tracking-[0.16em] text-amber-400/90 transition-colors hover:text-amber-400"
            >
              {totalLocked() - unlocked.length} cards locked &middot; open crates
            </Link>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <DeckCard
              key={card.id}
              cardId={card.id}
              count={deck[card.id] || 0}
              deckFull={deckFull}
              locked={isLockedCard(card.id) && !unlocked.includes(card.id)}
              usageCount={usageCardCounts[card.id] || 0}
              onChange={changeCount}
            />
          ))}
        </div>
      </div>
    </div>
    </ProfileSectionLayout>
  );
}