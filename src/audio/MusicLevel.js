import { CONFIG } from '../config.js';

/*
 * One stored music level, shared by every music player in ELVEN:
 *   - the gameplay bed (src/audio/BackgroundMusic.js)
 *   - the opening cinematic (src/cinematics/IntroCinematic.js)
 *   - the narrator page (src/ui/MainMenu.js)
 *
 * The menu slider in index.html (#elven-music) writes this 0..100 value; the players read it, and the
 * "elven:music-level" event lets a player that is already running follow a change without a reload.
 *
 * CONFIG.audio.maxVolume is what 100% means. It is deliberately well below 1.0, because the village music is a
 * bed under the voices, not a soundtrack. The default level is 5%, i.e. a quiet bed; the slider in the main menu
 * and the ♪ button in the game (src/ui/AudioPanel.js) both change it, and a change is heard immediately.
 */
export const MUSIC_LEVEL_KEY = 'elven.audio.musicLevel';
export const MUSIC_MAX_VOLUME = CONFIG.audio?.maxVolume ?? 0.6;
export const MUSIC_DEFAULT_LEVEL = CONFIG.audio?.defaultLevel ?? 5;

const clampLevel = (value) => Math.max(0, Math.min(100, value));

export function getMusicLevel() {
  try {
    const raw = localStorage.getItem(MUSIC_LEVEL_KEY);

    // No stored value yet: Number(null) is 0, which would silently mean "music off".
    if (raw === null || raw === '') return MUSIC_DEFAULT_LEVEL;

    const stored = Number(raw);

    if (Number.isFinite(stored)) return clampLevel(stored);
  } catch (_) {
    /* private mode / storage disabled: fall back to the default */
  }

  return MUSIC_DEFAULT_LEVEL;
}

export function setMusicLevel(level) {
  const safe = clampLevel(Number(level) || 0);

  try {
    localStorage.setItem(MUSIC_LEVEL_KEY, String(Math.round(safe)));
  } catch (_) {}

  window.dispatchEvent(
    new CustomEvent('elven:music-level', { detail: { level: safe } })
  );

  return safe;
}

export function musicVolumeFromLevel(level = getMusicLevel()) {
  return (clampLevel(level) / 100) * MUSIC_MAX_VOLUME;
}

export function getMusicVolume() {
  return musicVolumeFromLevel(getMusicLevel());
}
