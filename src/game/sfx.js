/**
 * Game sound effects.
 *
 * One short clip per game event, played straight from the browser so the
 * engine can fire them without waiting on React. Each clip keeps a single
 * audio element, so a repeat of the same sound restarts instead of stacking.
 */

import { getAudioSettings, subscribeAudioSettings } from './audioSettings';

// BASE_URL keeps the same assets working on GitHub Pages (/shokd/) and Base44 (/).
const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`;
const audioFile = (filename) => `${AUDIO_BASE}${encodeURIComponent(filename)}`;

export const SFX = {
  etb: audioFile('ETB.wav'),
  attack: audioFile('Attack.wav'),
  overloaded: audioFile('Overloaded .wav'),
  supercharge: audioFile('Supercharge .wav'),
  movement: audioFile('Movement .wav'),
  error: audioFile('Error.wav'),
  victory: audioFile('Victory .wav'),
  defeat: audioFile('Defeat.wav'),
  turnstart: audioFile('Turn start.wav'),
  turnend: audioFile('Turn end.wav'),
  click: audioFile('UI click.wav'),
};

// Interface clicks sit under everything else, so they play softer.
const VOLUME = { click: 0.3, error: 0.5, victory: 0.8, defeat: 0.8, turnstart: 0.45, turnend: 0.45 };
const MIN_GAP = { click: 90 };

const elements = new Map();
const lastPlayed = new Map();

/** Each clip's own mix, scaled by the player's sound-effect level. */
const levelFor = (name) => (VOLUME[name] ?? 0.6) * (getAudioSettings().sfxVolume / 100);

// Sliders in Settings and the pause menu retune clips that are already loaded.
subscribeAudioSettings(({ sfxVolume }) => {
  elements.forEach((audio, name) => {
    audio.volume = (VOLUME[name] ?? 0.6) * (sfxVolume / 100);
  });
});

function element(name) {
  let audio = elements.get(name);
  if (!audio) {
    audio = new Audio(SFX[name]);
    audio.preload = 'auto';
    audio.volume = levelFor(name);
    elements.set(name, audio);
  }
  return audio;
}

/**
 * Play a game sound by event name. Unknown names and non-browser runs are ignored.
 * `ai` marks a sound an AI side made, which stays quiet unless the player asked for it.
 */
export function playSfx(name, { ai = false } = {}) {
  if (typeof window === 'undefined' || !SFX[name]) return;
  if (ai && !getAudioSettings().aiTurnSfx) return;

  const now = Date.now();
  if (now - (lastPlayed.get(name) || 0) < (MIN_GAP[name] ?? 45)) return;
  lastPlayed.set(name, now);

  const audio = element(name);
  try {
    audio.currentTime = 0;
  } catch {
    // Not buffered yet; play() still starts it from the beginning.
  }
  audio.play().catch(() => {});
}

/** Warm the clips so the first click, deploy or attack is not silent. */
export function preloadSfx() {
  if (typeof window === 'undefined') return;
  Object.keys(SFX).forEach(element);
}
