import { backgroundMusic } from '../audio/BackgroundMusic.js';
import { MusicTrack } from '../audio/MusicBus.js';

const points = [[75,225],[153,170],[211,204],[260,116],[320,153],[365,74],[455,103]];
const links = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]];
const missing = [1,3,5];

export function showSilentObservatory(ask, onReturn) {
  const root = document.createElement('section');
  root.className = 'elven-observatory';
  root.dir = 'rtl';
  root.setAttribute('aria-label', 'رصدخانهٔ خاموش');
  let seed = 27;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const sky = Array.from({ length: 230 }, () =>
    `<circle cx="${(random()*540).toFixed(1)}" cy="${(random()*300).toFixed(1)}" r="${(.25 + random()*1.15).toFixed(2)}" opacity="${(.18 + random()*.72).toFixed(2)}"/>`).join('');
  root.innerHTML = `<div class="elven-observatory-sky">
    <svg viewBox="0 0 540 300" aria-hidden="true">
    <g fill="#d9e8ff">${sky}</g>
    ${links.map(([a,b],i) => `<line x1="${points[a][0]}" y1="${points[a][1]}" x2="${points[b][0]}" y2="${points[b][1]}" class="${missing.includes(i) ? 'missing' : 'lit'}"/>`).join('')}
    ${points.map(([x,y]) => `<circle class="anchor" cx="${x}" cy="${y}" r="3.4"/>`).join('')}
    </svg>
    <div class="elven-observatory-copy" hidden><h2>رصدخانهٔ خاموش</h2><p aria-live="polite"></p><button type="button"></button></div>
    </div>`;
  document.body.append(root);
  const copy = root.querySelector('.elven-observatory-copy');
  const text = copy.querySelector('p');
  const button = copy.querySelector('button');
  const lines = [...root.querySelectorAll('line')];
  const audio = new Audio(new URL('../../assets/audio/aren-observatory.mp3', import.meta.url));
  const soundtrack = new MusicTrack(new URL('../../assets/audio/observatory-ambient.mp3', import.meta.url).href, { loop: true });
  backgroundMusic.suspendForRiddle(0);
  let disposed = false;
  let speaking = false;
  soundtrack.volume = .30;
  const startMusic = () => {
    if (!disposed && soundtrack.paused) soundtrack.play().catch(() => {});
  };
  root.addEventListener('pointerdown', startMusic);
  startMusic();
  let part = 0;
  let audioLimit;
  let exit;
  const ready = () => {
    if (disposed || !button.hidden) return;
    clearTimeout(audioLimit);
    speaking = false;
    audio.pause();
    soundtrack.fadeTo(.30, 450);
    text.textContent = 'برای بازگشت به دهکده، سه پیوند گمشدهٔ نقشهٔ ستاره‌ای را کامل کن.';
    button.hidden = false;
    button.textContent = 'ترمیم اولین پیوند';
    button.focus();
  };
  button.hidden = true;
  audio.addEventListener('playing', () => {
    if (disposed || !button.hidden || speaking) return;
    speaking = true;
    soundtrack.fadeTo(.10, 120);
  });
  audio.addEventListener('ended', ready);
  audio.addEventListener('error', () => { if (!copy.hidden) ready(); });
  const intro = setTimeout(() => {
    copy.hidden = false;
    text.textContent = 'آرن به آسمان نگاه می‌کند…';
    if (audio.error) { ready(); return; }
    audioLimit = setTimeout(ready, 45000);
    audio.play().catch(ready);
  }, 3200);
  button.addEventListener('click', async () => {
    if (part === missing.length) {
      button.disabled = true;
      root.classList.add('returning');
      exit = setTimeout(() => { dispose(); onReturn(); }, 850);
      return;
    }
    button.disabled = true;
    const correct = await ask(part, root);
    if (disposed) return;
    if (correct) lines[missing[part++]].setAttribute('class', 'lit');
    text.textContent = part === missing.length ? 'نقشه کامل شد. راه دهکده دوباره باز است!' :
      correct ? 'یک پیوند روشن شد. حالا نوبت پیوند بعدی است.' : 'هنوز این پیوند کامل نشده. دوباره امتحان کن.';
    button.textContent = part === missing.length ? 'بازگشت به دهکده' : correct ? 'ترمیم پیوند بعدی' : 'تلاش دوباره';
    button.disabled = false;
    button.focus();
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    soundtrack.dispose();
    backgroundMusic.resumeAfterRiddle();
    clearTimeout(intro);
    clearTimeout(audioLimit);
    clearTimeout(exit);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    root.remove();
  }
  return dispose;
}
