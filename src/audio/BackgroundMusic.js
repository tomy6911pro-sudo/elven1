import { CONFIG } from '../config.js';
import { getDuckedMusicVolume, getMusicVolume } from './MusicLevel.js';
import { MusicTrack } from './MusicBus.js';

/*
 * موزیک پس‌زمینهٔ دهکده؛ یک قطعهٔ صوتی برای کل اجرا.
 *
 * سطح صدا از یک جای واحد می‌آید (src/audio/MusicLevel.js): اسلایدر منو، دکمهٔ ♪ داخل بازی، سینماتیک آغازین
 * و دهکده همه همان عدد را می‌خوانند، پس آنچه تنظیم می‌کنید همان چیزی است که می‌شنوید و تغییرش بدون
 * بارگذاری مجدد روی موزیک در حال پخش هم اثر می‌گذارد.
 *
 * پخش از MusicTrack (src/audio/MusicBus.js) انجام می‌شود، چون Safari روی iOS صفت volume المان صوتی را
 * نادیده می‌گیرد و موزیک همیشه با صدای کامل پخش می‌شد؛ آن مسیر صدا را با GainNode تنظیم می‌کند.
 *
 * سینماتیک‌ها هنگام صحبت سامِن و مهتاب صدای موزیک را کم می‌کنند (duck) و بعد از پایان گفتگو به سطح عادی
 * برمی‌گردانند — همان کاری که سینماتیک آغازین هنگام صحبت آرِن روی پل انجام می‌داد — تا صدای کاراکترها
 * همیشه بالاتر از موزیک بماند.
 */
const MUSIC_PATH =
  CONFIG.audio?.villageMusic || 'assets/audio/village-music.mp3';

class BackgroundMusic {
  constructor() {
    this.element = null;
    this.duckCount = 0;

    // iOS تا اولین لمس اجازهٔ پخش نمی‌دهد؛ با اولین لمس، موزیکِ آماده‌شده راه می‌افتد.
    window.addEventListener('pointerdown', () => {
      if (!this.element || !this.element.paused) return;
      this.play();
    });
  }

  /**
   * Starts downloading the music now (during the loading screen), so it is
   * already buffered when play() is called after the story page.
   */
  preload() {
    // MusicTrack creates an Audio element with preload='auto'. Reuse it for playback.
    this._ensure();
  }

  /**
   * Starts the music once. A browser that blocks autoplay gets one retry on the next touch.
   */
  play() {
    const audio = this._ensure();

    if (!audio.paused) return;

    audio.play()
      .then(() => this._fadeTo(this._targetVolume(), 1400))
      .catch(() => {
        window.addEventListener('pointerdown', () => {
          if (this.element !== audio || !audio.paused) return;

          audio.play()
            .then(() => this._fadeTo(this._targetVolume(), 900))
            .catch(() => {});
        }, { once: true });
      });
  }

  /**
   * Lowers the music while a character speaks: once per dialogue line.
   */
  duck(duration = 500) {
    this.duckCount += 1;
    this._fadeTo(this._targetVolume(), duration);
  }

  /**
   * Brings the music back after a line that was ducked. Extra calls are ignored.
   */
  release(duration = 1200) {
    if (this.duckCount === 0) return;

    this.duckCount -= 1;
    this._fadeTo(this._targetVolume(), duration);
  }

  /**
   * Ends every duck at once, when a cinematic is ended without finishing its lines.
   */
  releaseAll(duration = 1200) {
    if (this.duckCount === 0) return;

    this.duckCount = 0;
    this._fadeTo(this._targetVolume(), duration);
  }

  suspendForRiddle(duration = 650) {
    this.riddleCount = (this.riddleCount || 0) + 1;
    this._fadeTo(0, duration);
  }

  resumeAfterRiddle() {
    this.riddleCount = Math.max(0, (this.riddleCount || 0) - 1);
    this._fadeTo(this._targetVolume(), 850);
  }

  stop() {
    this.riddleCount = 0;
    this.duckCount = 0;

    if (!this.element) return;

    this.element.dispose();
    this.element = null;
  }

  _ensure() {
    if (this.element) return this.element;

    // MusicTrack (src/audio/MusicBus.js): سطح صدا با GainNode اعمال می‌شود، چون Safari روی iOS صفت
    // volume المان صوتی را نادیده می‌گیرد و موزیک همیشه با صدای کامل پخش می‌شد.
    const audio = new MusicTrack(MUSIC_PATH, { loop: true });

    audio.volume = 0;

    this.element = audio;

    return audio;
  }

  _targetVolume() {
    if (this.riddleCount > 0) return 0;
    // Fixed levels: 30% normally, 15% while a dialogue line is playing.
    return this.duckCount > 0 ? getDuckedMusicVolume() : getMusicVolume();
  }

  _fadeTo(targetVolume, duration) {
    const audio = this.element;

    if (!audio) return;

    // MusicTrack نرم‌کردن را خودش انجام می‌دهد (و روی iOS با gain کار می‌کند).
    audio.fadeTo(targetVolume, duration);
  }
}

export const backgroundMusic = new BackgroundMusic();
