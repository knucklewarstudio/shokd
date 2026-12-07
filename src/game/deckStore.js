import { CARDS, CARD_LIBRARY, DECK_LIST } from './cards.js';

const STORAGE_KEY = 'shokd.deck.v1';

export const DECK_MIN = 25;
export const DECK_MAX = 30;
export const MAX_COPIES = 3;

export function defaultDeck() {
  const deck = {};
  DECK_LIST.forEach(([cardId, count]) => {
    deck[cardId] = count;
  });
  return deck;
}

export function deckTotal(deck) {
  return Object.values(deck).reduce((sum, count) => sum + count, 0);
}

export function loadDeck() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultDeck();
    const parsed = JSON.parse(raw);
    const deck = {};
    CARD_LIBRARY.forEach((card) => {
      const count = Math.floor(Number(parsed?.[card.id]) || 0);
      if (count > 0) deck[card.id] = Math.min(MAX_COPIES, count);
    });
    return Object.keys(deck).length ? deck : defaultDeck();
  } catch {
    return defaultDeck();
  }
}

export function saveDeck(deck) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
  } catch {
    /* storage unavailable — the match still uses the deck in memory */
  }
}

export function deckToCardList(deck) {
  return Object.entries(deck)
    .filter(([cardId, count]) => CARDS[cardId] && count > 0)
    .map(([cardId, count]) => [cardId, count]);
}