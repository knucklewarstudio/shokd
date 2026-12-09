import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CARD_LIBRARY, CARD_TYPES } from '@/game/cards';
import { getPlayerFavorites, setFavoriteCard, setFavoriteDeck } from '@/game/favorites';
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
import MobileHeader from '@/components/MobileHeader';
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
  const [favorites, setFavorites] = useState({ favorite_deck_id: null, favorite_card_id: null });
  const [favoriteError, setFavoriteError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    listDecks(user)
      .then((rows) => {
        if (cancelled) return;
        setDecks(rows);
        const active = rows.find((row) => row.is_active);
        if (active) {
          const stored = deckFromRecord(active);
          if (Object.keys(stored).length) setDeck(stored);
          setCurrentId(active.id);
          setName(active.name || '');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    loadUnlocks(user)
      .then((ids) => {
        if (!cancelled) setUnlocked(ids);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    getPlayerFavorites(user).then((value) => { if (!cancelled) setFavorites(value); })
      .catch((error) => { if (!cancelled) setFavoriteError(error?.message || 'Could not load favorites'); });
    return () => { cancelled = true; };
  }, [isAuthenticated, user]);

  async function toggleFavoriteDeck(deckId) {
    const next = favorites.favorite_deck_id === deckId ? null : deckId;
    setFavoriteError('');
    try { await setFavoriteDeck(user, next); setFavorites((current) => ({ ...current, favorite_deck_id: next })); }
    catch (error) { setFavoriteError(error?.message || 'Could not save favorite deck'); }
  }

  async function toggleFavoriteCard(cardId) {
    const next = favorites.favorite_card_id === cardId ? null : cardId;
    setFavoriteError('');
    try { await setFavoriteCard(user, next); setFavorites((current) => ({ ...current, favorite_card_id: next })); }
    catch (error) { setFavoriteError(error?.message || 'Could not save favorite card'); }
  }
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
        <div className="profile-collection-unlocked"><h2>Cards Unlocked:</h2><strong>{unlocked.length}/{CARD_LIBRARY.length}</strong></div>
        <div className="profile-collection-stat"><h3>Decks:</h3><strong>{decks.length}</strong></div>
        <div className="profile-collection-stat"><h3>Favorite Card:</h3><strong>{CARD_LIBRARY.find((card) => card.id === favorites.favorite_card_id)?.name || 'Not set'}</strong></div>
        <div className="profile-collection-stat"><h3>Favorite Deck:</h3><strong>{decks.find((record) => record.id === favorites.favorite_deck_id)?.name || 'Not set'}</strong></div>
      </section>
      <header className="pt-safe sticky top-0 z-20 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <MobileHeader title="Deck builder" />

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
          <div className="bcp-panel mt-5 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                Your decks
              </span>
              {decks.map((record) => (
                <div key={record.id} className="flex items-center gap-1">
                  <button type="button" onClick={() => openDeck(record)} className={cn('bcp-chip', currentId === record.id && 'bcp-chip-on')}>
                    {record.name}{record.is_active ? ' \u2022' : ''}
                  </button>
                  <button type="button" aria-label={favorites.favorite_deck_id === record.id ? 'Remove favorite deck' : 'Set favorite deck'} aria-pressed={favorites.favorite_deck_id === record.id} onClick={() => toggleFavoriteDeck(record.id)} className={cn('rounded-full border px-2 py-1 text-[11px] transition-colors', favorites.favorite_deck_id === record.id ? 'border-primary/50 text-primary' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-primary')}>
                    {favorites.favorite_deck_id === record.id ? '★' : '☆'}
                  </button>
                </div>
              ))}
              {!decks.length && (
                <span className="font-mono text-[10px] text-muted-foreground/70">No saved decks yet</span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Deck name"
                maxLength={28}
                className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 font-heading text-[12px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
              />
              <button
                type="button"
                onClick={handleSaveAs}
                disabled={!valid || !name.trim() || busy}
                className="bcp-chip bcp-chip-on disabled:opacity-30"
              >
                Save as new
              </button>
              {currentId && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="bcp-chip disabled:opacity-30"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        )}

        {favoriteError && <p role="alert" className="mt-3 text-[11px] text-destructive">{favoriteError}</p>}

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
              favorite={favorites.favorite_card_id === card.id}
              onToggleFavorite={isAuthenticated ? toggleFavoriteCard : undefined}
              onChange={changeCount}
            />
          ))}
        </div>
      </div>
    </div>
    </ProfileSectionLayout>
  );
}