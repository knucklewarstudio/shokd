/**
 * Player audio preferences: music and sound-effect levels (0-100).
 *
 * Stored on the device and shared through a tiny subscription, so a slider in
 * Settings or in the pause menu changes the audio that is already playing.
 */

import { useSyncExternalStore } from 'react';

const MUSIC_KEY = 'shokd_music_volume';
const SFX_KEY = 'shokd_sfx_volume';
const AI_SFX_KEY = 'shokd_ai_turn_sfx';

export const DEFAULT_MUSIC_VOLUME = 60;
export const DEFAULT_SFX_VOLUME = 80;

const clamp = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? clamp(value) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // The level still applies for this session when storage is unavailable.
  }
}

function readFlag(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : raw === 'true';
  } catch {
    return fallback;
  }
}

let state = {
  musicVolume: read(MUSIC_KEY, DEFAULT_MUSIC_VOLUME),
  sfxVolume: read(SFX_KEY, DEFAULT_SFX_VOLUME),
  // Bot turns stay quiet until the player asks to hear them.
  aiTurnSfx: readFlag(AI_SFX_KEY, false),
};
// Muting from the floating music button restores this level when turned back on.
let lastMusicVolume = state.musicVolume || DEFAULT_MUSIC_VOLUME;
const listeners = new Set();

const snapshot = () => state;

function emit(next) {
  state = next;
  listeners.forEach((listener) => listener(state));
}

export const getAudioSettings = snapshot;

export function subscribeAudioSettings(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setMusicVolume(value) {
  const musicVolume = clamp(value);
  if (musicVolume > 0) lastMusicVolume = musicVolume;
  write(MUSIC_KEY, musicVolume);
  emit({ ...state, musicVolume });
  return musicVolume;
}

export function setSfxVolume(value) {
  const sfxVolume = clamp(value);
  write(SFX_KEY, sfxVolume);
  emit({ ...state, sfxVolume });
  return sfxVolume;
}

export function setAiTurnSfx(enabled) {
  const aiTurnSfx = !!enabled;
  try {
    window.localStorage.setItem(AI_SFX_KEY, String(aiTurnSfx));
  } catch {
    // The choice still applies for this session when storage is unavailable.
  }
  emit({ ...state, aiTurnSfx });
  return aiTurnSfx;
}

/** Mute the music, or bring it back at the level the player last chose. */
export function toggleMusic() {
  return setMusicVolume(state.musicVolume > 0 ? 0 : lastMusicVolume || DEFAULT_MUSIC_VOLUME);
}

/** Live settings for React screens. */
export function useAudioSettings() {
  return useSyncExternalStore(subscribeAudioSettings, snapshot);
}