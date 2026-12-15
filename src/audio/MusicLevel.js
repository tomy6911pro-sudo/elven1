import { CONFIG } from '../config.js';

/*
 * Fixed music levels for every background-music player in ELVEN:
 *   - the gameplay bed (src/audio/BackgroundMusic.js)
 *   - the opening cinematic (src/cinematics/IntroCinematic.js)
 *   - the narrator page (src/ui/MainMenu.js)
 *
 * There is no manual slider/button anymore: the music always plays at
 * CONFIG.audio.backgroundVolume (30%) and ducks to CONFIG.audio.dialogueVolume
 * (15%) while a character speaks, then returns to 30%.
 */
export const MUSIC_VOLUME = CONFIG.audio?.backgroundVolume ?? 0.3;
export const MUSIC_DUCKED_VOLUME = CONFIG.audio?.dialogueVolume ?? 0.15;

export function getMusicVolume() {
  return MUSIC_VOLUME;
}

export function getDuckedMusicVolume() {
  return MUSIC_DUCKED_VOLUME;
}
