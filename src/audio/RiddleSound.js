import { audioContext } from './MusicBus.js';
import { backgroundMusic } from './BackgroundMusic.js';

function note(ctx, output, hz, time, length, volume, type = 'sine') {
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  osc.type = type;
  osc.frequency.value = hz;
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(volume, time + 0.035);
  envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
  osc.connect(envelope);
  envelope.connect(output);
  osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
  osc.start(time);
  osc.stop(time + length);
}

export function startRiddleMusic() {
  const ctx = audioContext();
  if (!ctx) return () => {};
  ctx.resume().catch(() => {});
  const mix = ctx.createGain();
  mix.gain.setValueAtTime(0, ctx.currentTime);
  mix.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.65);
  mix.connect(ctx.destination);
  backgroundMusic.suspendForRiddle();
  let next = ctx.currentTime;
  const phrase = () => {
    if (next > ctx.currentTime + 0.5) return;
    next = Math.max(next, ctx.currentTime);
    note(ctx, mix, 110, next, 2.85, 0.045);
    [220, 329.63, 261.63, 311.13, 164.81, 196].forEach((hz, i) => {
      note(ctx, mix, hz, next + i * 0.48, 0.65, 0.04, 'triangle');
    });
    next += 2.88;
  };
  phrase();
  const timer = window.setInterval(phrase, 240);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    window.clearInterval(timer);
    mix.gain.cancelScheduledValues(ctx.currentTime);
    mix.gain.setTargetAtTime(0, ctx.currentTime, 0.13);
    window.setTimeout(() => mix.disconnect(), 650);
    backgroundMusic.resumeAfterRiddle();
  };
}

export function playAnswerSound(correct) {
  const ctx = audioContext();
  if (!ctx) return;
  ctx.resume().catch(() => {});
  const notes = correct ? [523.25, 659.25, 783.99] : [293.66, 220];
  notes.forEach((hz, i) => note(ctx, ctx.destination, hz, ctx.currentTime + i * 0.09, 0.17, 0.10, 'triangle'));
}
