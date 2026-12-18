const URL_MP4 = new URL('../../assets/video/part-one-ending.mp4', import.meta.url).href;

export class PartOneEnding {
  constructor(onFilm) {
    this.timers = [];
    this.root = document.createElement('section');
    this.root.className = 'part-one-ending';
    this.root.innerHTML = '<div class="ending-meteor" aria-hidden="true"></div><div class="ending-curtain"><video playsinline preload="none" aria-label="فیلم پایان بخش اول"></video><p role="status" hidden></p><button type="button" data-play hidden>پخش فیلم</button><button type="button" data-exit hidden>رد کردن فیلم</button></div>';
    document.body.append(this.root);
    this.video = this.root.querySelector('video');
    this.playButton = this.root.querySelector('[data-play]');
    this.exitButton = this.root.querySelector('[data-exit]');
    this.status = this.root.querySelector('p');
    this.playButton.onclick = () => this.play();
    this.exitButton.onclick = () => location.assign(new URL('../../', import.meta.url).href);
    this.video.onplaying = () => { this.status.hidden = this.playButton.hidden = true; };
    this.video.onended = () => this.finish('پایان بخش اول');
    this.video.onerror = () => this.finish('فیلم بارگذاری نشد.');
    this.after(2350, () => this.root.classList.add('show-meteor'));
    this.after(3450, () => this.root.classList.add('show-curtain'));
    this.after(4250, () => {
      onFilm();
      this.exitButton.hidden = false;
      this.status.textContent = 'در حال بارگذاری فیلم…';
      this.status.hidden = false;
      this.video.src = URL_MP4;
      this.play();
    });
  }

  async play() {
    this.playButton.hidden = true;
    try { await this.video.play(); }
    catch (error) {
      if (!this.root.isConnected || this.video.error) return;
      if (error.name !== 'NotAllowedError') { this.finish('فیلم پخش نشد.'); return; }
      this.status.hidden = true;
      this.playButton.hidden = false;
      this.playButton.focus();
    }
  }

  finish(text) {
    this.video.hidden = this.playButton.hidden = true;
    this.exitButton.textContent = 'بازگشت به منو';
    this.status.textContent = text;
    this.status.hidden = false;
  }

  after(ms, fn) { this.timers.push(setTimeout(fn, ms)); }

  dispose() {
    this.timers.forEach(clearTimeout);
    this.video.onplaying = this.video.onended = this.video.onerror = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.root.remove();
  }
}
