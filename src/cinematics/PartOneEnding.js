import { audioContext } from '../audio/MusicBus.js';

const URL_FIRE = new URL('../../assets/video/ending-fire.mp3', import.meta.url).href;
const URL_MP4 = new URL('../../assets/video/part-one-ending.mp4', import.meta.url).href;
const URL_STILL = new URL('../../assets/video/ending-village.webp', import.meta.url).href;

export class PartOneEnding {
  constructor() {
    this.timers = [];
    this.root = document.createElement('section');
    this.root.className = 'part-one-ending';
    this.root.hidden = true;
    this.root.innerHTML = '<div class="ending-meteor" aria-hidden="true"></div><div class="ending-curtain"><video playsinline preload="none" aria-label="فیلم پایان بخش اول"></video><div class="ending-credits"><img alt="" decoding="async"><p dir="rtl" role="status"></p></div></div>';
    document.body.append(this.root);
    this.video = this.root.querySelector('video');
    this.still = this.root.querySelector('img');
    this.status = this.root.querySelector('p');
    this.video.onplaying = () => {
      if (!this.still.hasAttribute('src')) this.still.src = URL_STILL;
      this.prepareFire();
    };
    this.video.onended = () => this.showCredits();
    this.prime = () => {
      if (this.started) return;
      this.prepare();
      // Request playback in a real game gesture and pause before showing the film.
      this.video.play().catch(() => {});
      this.video.pause();
    };
    window.addEventListener('pointerdown', this.prime, { once: true, capture: true });
  }

  prepare() {
    if (this.video.hasAttribute('src')) return;
    this.video.preload = 'auto';
    this.video.src = URL_MP4;
  }

  start(onFilm) {
    this.started = true;
    this.prepare();
    this.root.hidden = false;
    this.after(2350, () => this.root.classList.add('show-meteor'));
    this.after(3450, () => this.root.classList.add('show-curtain'));
    this.after(4250, () => { onFilm(); this.play(); });
  }

  prepareFire() {
    if (this.fireReady) return;
    this.fireAbort = new AbortController();
    const context = audioContext();
    if (!context) {
      this.fireAudio = new Audio(URL_FIRE);
      this.fireAudio.preload = 'auto';
      this.fireReady = Promise.resolve(null);
      return;
    }
    this.fireReady = fetch(URL_FIRE, { signal: this.fireAbort.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Credits audio: ${response.status}`);
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .catch(() => null);
  }

  async playFire() {
    const started = performance.now();
    this.prepareFire();
    if (this.fireAudio) { this.fireAudio.play().catch(() => {}); return; }
    const buffer = await this.fireReady;
    if (!buffer || !this.root.isConnected) return;
    const offset = (performance.now() - started) / 1000;
    if (offset >= buffer.duration) return;
    const context = audioContext();
    this.fireSource = context.createBufferSource();
    this.fireSource.buffer = buffer;
    this.fireSource.connect(context.destination);
    this.fireSource.start(0, offset);
  }

  showCredits() {
    if (this.creditsStarted) return;
    this.creditsStarted = true;
    this.root.classList.add('fade-film');
    this.playFire();
    this.after(1050, () => this.root.classList.add('show-credits'));
    this.after(5200, () => {
      this.status.textContent = 'پایان قسمت اول';
      this.root.classList.add('show-credit-text');
    });
    this.after(13000, () => this.root.classList.remove('show-credit-text'));
    this.after(14700, () => {
      this.status.textContent = 'سازنده بازی: محسن جعفری';
      this.root.classList.add('show-credit-text');
    });
    this.after(24300, () => this.root.classList.remove('show-credit-text'));
    this.after(28000, () => this.root.classList.remove('show-credits'));
    this.after(30000, () => location.replace(new URL('../../', import.meta.url).href));
  }

  async play() {
    try { await this.video.play(); }
    catch (error) {
      if (!this.root.isConnected) return;
      if (error.name === 'NotAllowedError') {
        this.video.muted = true;
        try { await this.video.play(); } catch { this.retry(); }
      } else this.retry();
    }
  }

  retry() {
    if (!this.root.isConnected || this.retries >= 2) return;
    this.retries = (this.retries || 0) + 1;
    this.after(2000, () => { this.video.load(); this.play(); });
  }

  after(ms, fn) { this.timers.push(setTimeout(fn, ms)); }

  dispose() {
    window.removeEventListener('pointerdown', this.prime, true);
    this.timers.forEach(clearTimeout);
    this.fireAbort?.abort();
    this.fireAudio?.pause();
    this.fireSource?.stop();
    this.fireSource?.disconnect();
    this.video.onplaying = this.video.onended = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.root.remove();
  }
}
