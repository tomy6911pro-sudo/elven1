const URL_MP4 = new URL('../../assets/video/part-one-ending.mp4', import.meta.url).href;

export class PartOneEnding {
  constructor() {
    this.timers = [];
    this.root = document.createElement('section');
    this.root.className = 'part-one-ending';
    this.root.hidden = true;
    this.root.innerHTML = '<div class="ending-meteor" aria-hidden="true"></div><div class="ending-curtain"><video playsinline preload="none" aria-label="فیلم پایان بخش اول"></video><p role="status" hidden></p><button type="button" hidden>بازگشت به منو</button></div>';
    document.body.append(this.root);
    this.video = this.root.querySelector('video');
    this.status = this.root.querySelector('p');
    this.menu = this.root.querySelector('button');
    this.menu.onclick = () => location.assign(new URL('../../', import.meta.url).href);
    this.video.onended = () => {
      this.status.textContent = 'پایان بخش اول';
      this.status.hidden = this.menu.hidden = false;
      this.video.hidden = true;
    };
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
    this.video.onended = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.root.remove();
  }
}
