const victory = new Audio(new URL('../../assets/audio/victory.mp3', import.meta.url).href);
victory.preload = 'auto';
victory.volume = 0.9;

export function playVictory() {
  victory.currentTime = 0;
  return victory.play().catch((error) => {
    if (error.name !== 'AbortError') console.warn('[ELVEN] Victory sound could not play:', error);
  });
}
