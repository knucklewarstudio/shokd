const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

/**
 * Game sound effects.
 *
 * One short clip per game event, played straight from the browser so the
 * engine can fire them without waiting on React. Each clip keeps a single
 * audio element, so a repeat of the same sound restarts instead of stacking.
 */

import { getAudioSettings, subscribeAudioSettings } from './audioSettings';

const BASE =
  'https://db.app/api/apps/6b04f369028ba01e337d2ab5/files/mp/public/6b04f369028ba01e337d2ab5/';

export const SFX = {
  etb: `${BASE}7958c782dfc60324bf8dd651db43db03_shokd-etb.wav`,
  attack: `${BASE}60d346ae70d977c2dd8c8fd79a833ec2_shokd-attack.wav`,
  overloaded: `${BASE}8d0749a6d9d7b31574c6a2c9d4e3c2e1_shokd-overloaded.wav`,
  supercharge: `${BASE}030ba55a0d861ab10b952138afd4c43e_shokd-supercharge.wav`,
  movement: `${BASE}e760b63b20ec6fb705909c8880bdd3df_shokd-movement.wav`,
  error: `${BASE}61565303702a44001ccb23342fd7acf5_shokd-error.wav`,
  victory: `${BASE}9a22bb60c19d5ae38f61c19eab0a079b_shokd-victory.wav`,
  defeat: `${BASE}0aabcec548285c8e6314670c7f25c53d_shokd-defeat.wav`,
  turnstart: `${BASE}1a3271cc766daf1dec1f7f251b0b6094_shokd-turnstart.wav`,
  turnend: `${BASE}81ccf7131f0620231d3c593d62016f73_shokd-turnend.wav`,
  click: `${BASE}e8e9d5147f06d44eb6d15932bb67d399_shokd-click.wav`,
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