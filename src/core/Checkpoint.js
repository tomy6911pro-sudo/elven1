const KEY = `elven.checkpoint.v1:${new URL('../../', import.meta.url).pathname}`;
export const CHECKPOINTS = ['intro', 'mahtab', 'diamonds', 'night'];

export function checkpointEnabled() {
  const url = new URL(location.href);
  return !url.pathname.endsWith('/gate-test.html') &&
    !['testQuest', 'gateTest', 'afterGate', 'skipStory', 'diamonds'].some(key => url.searchParams.has(key));
}

export function readCheckpoint() {
  if (!checkpointEnabled()) return null;
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (!data || !CHECKPOINTS.includes(data.stage) ||
        ![data.x, data.z, data.heading].every(Number.isFinite)) return null;
    if (['diamonds', 'night'].includes(data.stage) &&
        (!Array.isArray(data.stones) || !data.stones.every(index => Number.isInteger(index) && index >= 0) ||
         !Number.isInteger(data.keys) || data.keys < 0)) return null;
    return data;
  } catch { return null; }
}

export function saveCheckpoint(stage, player, quest) {
  if (!checkpointEnabled() || !CHECKPOINTS.includes(stage)) return;
  const { x, z } = player.position;
  const data = { stage, x, z, heading: player.heading };
  if (quest) {
    data.keys = quest.keys;
    data.stones = quest.stones.flatMap((stone, index) => stone.solved ? [index] : []);
  }
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* browser storage unavailable */ }
}
