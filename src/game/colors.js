import { teamOf } from './engine';

/**
 * Seat colours. On the Grid a seat is drawn in its own colour, so every tone
 * below needs one literal class bundle per surface.
 */
export const TONE = {
  lime: {
    dot: 'bg-primary',
    text: 'text-primary',
    chip: 'border-primary/60 bg-primary/[0.12] text-primary',
    tile: 'border-primary/70 bg-primary/20 text-primary',
    home: 'border-primary/80 bg-primary/25 shadow-[0_0_16px_-3px_hsl(var(--primary)/0.7)]',
    bar: 'bg-primary/50',
    label: 'text-primary-foreground/90',
    badge: 'bg-primary text-primary-foreground',
  },
  red: {
    dot: 'bg-opponent',
    text: 'text-opponent',
    chip: 'border-opponent/60 bg-opponent/[0.12] text-opponent',
    tile: 'border-opponent/70 bg-opponent/20 text-opponent',
    home: 'border-opponent/80 bg-opponent/25 shadow-[0_0_16px_-3px_hsl(var(--opponent)/0.7)]',
    bar: 'bg-opponent/50',
    label: 'text-foreground',
    badge: 'bg-opponent text-foreground',
  },
  blue: {
    dot: 'bg-mate',
    text: 'text-mate',
    chip: 'border-mate/60 bg-mate/[0.12] text-mate',
    tile: 'border-mate/70 bg-mate/20 text-mate',
    home: 'border-mate/80 bg-mate/25 shadow-[0_0_16px_-3px_hsl(var(--mate)/0.7)]',
    bar: 'bg-mate/50',
    label: 'text-foreground',
    badge: 'bg-mate text-background',
  },
  orange: {
    dot: 'bg-hazard',
    text: 'text-hazard',
    chip: 'border-hazard/60 bg-hazard/[0.12] text-hazard',
    tile: 'border-hazard/70 bg-hazard/20 text-hazard',
    home: 'border-hazard/80 bg-hazard/25 shadow-[0_0_16px_-3px_hsl(var(--hazard)/0.7)]',
    bar: 'bg-hazard/50',
    label: 'text-foreground',
    badge: 'bg-hazard text-background',
  },
};

export const toneClasses = (tone) => TONE[tone] || TONE.red;

/**
 * Which tone a seat wears from a given viewpoint:
 * your own seat lime, your teammate blue, your contract red, everyone else
 * orange — unless the match deals fixed colours (free-for-all).
 */
export function seatTone(state, side, viewer) {
  const chosen = state?.colors?.[side];
  if (chosen && TONE[chosen]) return chosen;
  // Classic two-seat matches use stable seat colours on every client.
  // A viewer-relative palette made each player's board swap colours, which
  // could make both seats appear to share the same colour across clients.
  if (state?.variant === 'classic' && (state?.sides || []).length === 2) {
    return state.sides[0] === side ? 'lime' : 'red';
  }
  if (side === viewer) return 'lime';
  if (state?.variant === 'assassins') {
    return (state?.targets?.[viewer] || []).includes(side) ? 'red' : 'orange';
  }
  if (viewer && teamOf(state, side) === teamOf(state, viewer)) return 'blue';
  return 'red';
}

export function tonesFor(state, viewer) {
  const tones = {};
  (state?.sides || ['player', 'bot']).forEach((side) => {
    tones[side] = seatTone(state, side, viewer);
  });
  return tones;
}