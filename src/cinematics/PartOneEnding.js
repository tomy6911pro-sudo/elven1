const URL_MP4 = new URL('../../assets/video/part-one-ending.mp4?v=fire-mux-1', import.meta.url).href;
const FILM_END = 44;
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
    };
    this.video.ontimeupdate = () => this.showCredits(this.video.currentTime - FILM_END);
    this.video.onended = () => location.replace(new URL('../../', import.meta.url).href);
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

  showCredits(seconds) {
    if (seconds < 0) return;
    const classes = this.root.classList;
    classes.add('fade-film');
    classes.toggle('show-credits', seconds >= 1.05 && seconds < 28);
    const title = seconds >= 5.2 && seconds < 13;
    const author = seconds >= 14.7 && seconds < 24.3;
    if (title || author) {
      const text = title ? 'پایان قسمت اول' : 'سازنده بازی: محسن جعفری';
      if (this.status.textContent !== text) this.status.textContent = text;
    }
    classes.toggle('show-credit-text', title || author);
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
    this.video.onplaying = this.video.ontimeupdate = this.video.onended = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.root.remove();
  }
}
