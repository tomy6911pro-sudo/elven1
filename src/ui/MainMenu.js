/* Main menu + narrator page controller. Standalone: it does not touch the game engine. */
import { QUALITY_STORAGE_KEY } from '../graphics/GraphicsSettings.js';
import { MusicTrack } from '../audio/MusicBus.js';
import { getMusicVolume } from '../audio/MusicLevel.js';
import { readCheckpoint } from '../core/Checkpoint.js';

(() => {
  const root = document.getElementById('elven-main-menu');
  if (!root) return;

  const settings = document.getElementById('elven-settings');
  const exitDialog = document.getElementById('elven-exit');
  const quality = document.getElementById('elven-quality');

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;

  // The same key the engine reads, so the menu choice really applies on the next run.
  const QUALITY_KEY = QUALITY_STORAGE_KEY;
  const QUALITY_VALUES = ['high', 'medium', 'low'];

  try {
    const saved = localStorage.getItem(QUALITY_KEY);
    if (saved && QUALITY_VALUES.includes(saved) && quality) quality.value = saved;
  } catch (_) {}

  if (quality) {
    quality.addEventListener('change', () => {
      try { localStorage.setItem(QUALITY_KEY, quality.value); } catch (_) {}
    });
  }

  // Music level is fixed (30% / 15% duck) in src/audio/MusicLevel.js — no slider here anymore.

  let storyStarted = false;
  let narration;
  let music;
  let story;
  let magicWriter;
  let writingFrame = 0;
  let writingDone = false;
  let narrationFinished = false;
  const storyTimers = [];

  const narrationText = [
    'در دل کوهستانی سرسبز، جایی میان جنگل‌های انبوه و آبشارهای خروشان، روستایی کوچک و آرام قرار داشت.',
    'خانه‌های چوبی، چراغ‌های گرم و صدای رودخانه، هر شب به این روستا آرامشی وصف‌نشدنی می‌بخشیدند. مردمانش ساده زندگی می‌کردند و روزهایشان در سکوت و صلح می‌گذشت.',
    'در میان ساکنان این روستا، دو برادر زندگی می‌کردند؛ دو برادر که جز یکدیگر، تکیه‌گاه دیگری نداشتند.',
    'یکی از آن‌ها بزرگ‌تر و آرام‌تر بود؛ مراقب و مسئولیت‌پذیر. دیگری کوچک‌تر بود؛ پرشور، کنجکاو و سرشار از رؤیاهای کودکانه.',
    'آن‌ها هنوز نمی‌دانستند که روزی، سرنوشتشان از مسیر آرام زندگی جدا خواهد شد…'
  ];

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function setStoryTimer(callback, delay) {
    const timer = window.setTimeout(callback, delay);
    storyTimers.push(timer);
    return timer;
  }

  function clearStoryTimers() {
    while (storyTimers.length) {
      window.clearTimeout(storyTimers.pop());
    }
  }

  function getSelectedQuality() {
    try {
      const saved = localStorage.getItem('elven.graphics.quality');
      if (saved && ['high', 'medium', 'low'].includes(saved)) return saved;
    } catch (_) {}
    return quality?.value || 'high';
  }

  function createStoryPage() {
    if (story) return story;

    story = document.createElement('section');
    story.id = 'elven-story-screen';
    story.setAttribute('aria-label', 'روایت آغاز داستان');

    const paragraphs = narrationText.map((text, index) => {
      return `<p class="elven-story-line" data-story-line="${index}">
        <span>${escapeHTML(text)}</span>
      </p>`;
    }).join('');

    story.innerHTML = `
      <img class="elven-story-village" src="assets/images/village-intro.png" alt="">
      <div class="elven-story-vignette"></div>
      <img class="elven-story-elder" src="assets/images/elder.png" alt="پیرمرد دانا">
      <img class="elven-story-parchment" src="assets/images/parchment.png" alt="">
      <canvas class="elven-story-magic" aria-hidden="true"></canvas>
      <div class="elven-story-copy" dir="rtl" aria-live="polite">
        <div class="elven-story-copy-title">✦ روایتِ آغاز ✦</div>
        <div class="elven-story-text">${paragraphs}</div>
      </div>
      <button type="button" class="elven-story-control elven-story-skip" data-story-action="skip">رد کردن روایت</button>
      <div class="elven-story-controls">
        <button type="button" class="elven-story-control" data-story-action="continue" hidden>ادامه</button>
      </div>`;

    document.body.appendChild(story);

    magicWriter = createMagicParticles(story);

    story.addEventListener('click', (event) => {
      const action = event.target.closest('[data-story-action]')?.dataset.storyAction;
      if (action === 'skip') finishNarration({ revealText: true });
      if (action === 'continue') completeStory();
    });

    return story;
  }

  function createMagicParticles(page) {
    const canvas = page.querySelector('.elven-story-magic');
    const context = canvas?.getContext?.('2d', { alpha: true });
    const particles = [];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let running = false;
    let lastTime = 0;

    const qualityLevel = getSelectedQuality();
    const particleMultiplier = qualityLevel === 'low' ? 0.45 : qualityLevel === 'medium' ? 0.7 : 1;

    function resize() {
      if (!canvas || !context) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function start() {
      if (!canvas || !context || running || reducedMotion) return;
      running = true;
      resize();
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      particles.length = 0;
      if (context) context.clearRect(0, 0, width, height);
    }

    function burst(x, y, strength = 1) {
      if (!canvas || !context || reducedMotion) return;

      const rect = canvas.getBoundingClientRect();
      const localX = x - rect.left;
      const localY = y - rect.top;

      if (localX < 0 || localX > rect.width || localY < 0 || localY > rect.height) return;

      const count = Math.max(1, Math.round(3 * strength * particleMultiplier));

      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 10 + Math.random() * 34;

        particles.push({
          x: localX + (Math.random() - 0.5) * 10,
          y: localY + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed * 0.28,
          vy: Math.sin(angle) * speed * 0.2 - 10 - Math.random() * 12,
          life: 520 + Math.random() * 520,
          maxLife: 520 + Math.random() * 520,
          size: 1 + Math.random() * 2.2,
          twinkle: Math.random() * Math.PI * 2
        });
      }

      if (!running) start();
    }

    function tick(now) {
      if (!running || !context) return;

      const dt = Math.min(32, now - lastTime || 16);
      lastTime = now;

      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= dt;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const age = 1 - p.life / p.maxLife;
        const alpha = Math.sin((1 - age) * Math.PI) * 0.85;
        const glow = 0.55 + Math.sin(p.twinkle + now * 0.012) * 0.25;

        p.vy += 0.018 * dt;
        p.x += p.vx * dt * 0.055;
        p.y += p.vy * dt * 0.045;

        context.beginPath();
        context.fillStyle = `rgba(255, ${Math.round(210 + glow * 35)}, ${Math.round(116 + glow * 45)}, ${alpha})`;
        context.shadowColor = 'rgba(255, 204, 98, 0.9)';
        context.shadowBlur = 8;
        context.arc(p.x, p.y, p.size * (1 - age * 0.35), 0, Math.PI * 2);
        context.fill();
      }

      context.globalCompositeOperation = 'source-over';
      context.shadowBlur = 0;

      if (particles.length > 0) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
        frame = 0;
      }
    }

    window.addEventListener('resize', resize, { passive: true });

    return { resize, start, stop, burst };
  }

  function getWritingDurationMs() {
    if (narration && Number.isFinite(narration.duration) && narration.duration > 6) {
      return Math.max(9000, Math.round((narration.duration - 1.1) * 1000));
    }

    return 16500;
  }

  function revealAllStoryText() {
    if (!story) return;

    if (writingFrame) {
      cancelAnimationFrame(writingFrame);
      writingFrame = 0;
    }

    story.querySelectorAll('.elven-story-line').forEach((line) => {
      const span = line.querySelector('span');
      line.classList.add('is-line-active', 'is-line-complete');
      if (span) span.style.clipPath = 'inset(0 0 0 0)';
    });

    story.classList.add('elven-writing-complete');
    writingDone = true;
    magicWriter?.stop?.();
  }

  function startMagicalWriting(page) {
    if (!page || writingDone) return;

    const lines = Array.from(page.querySelectorAll('.elven-story-line'));
    if (!lines.length) {
      writingDone = true;
      return;
    }

    if (reducedMotion) {
      revealAllStoryText();
      return;
    }

    const totalCharacters = lines.reduce((sum, line) => {
      return sum + (line.textContent || '').trim().length;
    }, 0);

    const totalDuration = getWritingDurationMs();
    let elapsedBeforeLine = 0;

    magicWriter?.resize?.();

    const plan = lines.map((line) => {
      const charCount = Math.max(10, (line.textContent || '').trim().length);
      const duration = Math.max(1500, Math.round(totalDuration * (charCount / totalCharacters)));
      const item = {
        line,
        span: line.querySelector('span'),
        start: elapsedBeforeLine,
        duration
      };
      elapsedBeforeLine += duration + 260;
      return item;
    });

    const startedAt = performance.now();

    function animate(now) {
      const elapsed = now - startedAt;
      let activeCount = 0;

      for (const item of plan) {
        const { line, span, start, duration } = item;

        if (elapsed < start) {
          activeCount += 1;
          continue;
        }

        const progress = Math.min(1, (elapsed - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 2.2);

        line.classList.add('is-line-active');

        if (span) {
          span.style.clipPath = `inset(0 0 0 ${(1 - eased) * 100}%)`;
        }

        if (progress < 1) {
          activeCount += 1;

          const rect = span?.getBoundingClientRect?.();
          if (rect && progress > 0.03) {
            const x = rect.right - rect.width * eased;
            const y = rect.top + rect.height * (0.32 + Math.sin(progress * Math.PI) * 0.22);
            const strength = progress < 0.92 ? 1 : 0.4;
            magicWriter?.burst?.(x, y, strength);
          }
        } else {
          line.classList.add('is-line-complete');
          if (span) span.style.clipPath = 'inset(0 0 0 0)';
        }
      }

      if (activeCount > 0) {
        writingFrame = requestAnimationFrame(animate);
      } else {
        writingFrame = 0;
        writingDone = true;
        page.classList.add('elven-writing-complete');

        if (narrationFinished) {
          showContinueButton();
        }
      }
    }

    writingFrame = requestAnimationFrame(animate);
  }

  function fadeOutMusic() {
    if (!music) return;

    const start = music.volume;
    const duration = 1400;
    const startedAt = performance.now();

    const fade = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      music.volume = Math.max(0, start * (1 - progress));

      if (progress < 1) {
        requestAnimationFrame(fade);
      } else {
        music.pause();
        music.currentTime = 0;
      }
    };

    requestAnimationFrame(fade);
  }

  function showContinueButton() {
    const next = story?.querySelector('[data-story-action="continue"]');
    if (next) next.hidden = false;
  }

  function finishNarration(options = {}) {
    narrationFinished = true;

    if (narration) {
      narration.pause();
      narration.currentTime = 0;
    }

    fadeOutMusic();

    if (options.revealText !== false) {
      revealAllStoryText();
    }

    showContinueButton();
  }

  function completeStory() {
    clearStoryTimers();
    magicWriter?.stop?.();

    if (narration) {
      narration.pause();
      narration.currentTime = 0;
    }

    fadeOutMusic();

    story?.classList.remove('is-active');

    // The village scene may finish loading after the story ends: remember it, because the one-shot
    // "elven:story-complete" event would otherwise be missed and the player would stay locked.
    window.__elvenStoryDone = true;

    window.dispatchEvent(new CustomEvent('elven:story-complete'));
  }

  function startStory() {
    if (storyStarted) return;

    storyStarted = true;
    writingDone = false;
    narrationFinished = false;

    root.classList.add('is-hidden');
    root.setAttribute('aria-hidden', 'true');

    const page = createStoryPage();
    page.classList.add('is-active');
    page.classList.remove('elven-elder-entered', 'elven-scroll-open', 'elven-writing-complete');

    page.querySelectorAll('.elven-story-line').forEach((line) => {
      const span = line.querySelector('span');
      line.classList.remove('is-line-active', 'is-line-complete');
      if (span) span.style.clipPath = 'inset(0 0 0 100%)';
    });

    const continueButton = page.querySelector('[data-story-action="continue"]');
    if (continueButton) continueButton.hidden = true;

    narration = new Audio('assets/audio/narration.mp3');
    // MusicTrack, not Audio: iOS Safari ignores HTMLAudioElement.volume, so the narrator's music would
    // otherwise play at full level whatever the slider says.
    music = new MusicTrack('assets/audio/village-music.mp3', { loop: true });

    narration.preload = 'auto';
    // The same level the village and the opening cinematic use, so one slider governs all of them.
    music.volume = getMusicVolume();

    // A slow or blocked music request must not delay the visuals or narration.
    music.play().catch(() => {});

    setStoryTimer(() => page.classList.add('elven-elder-entered'), 900);

    setStoryTimer(() => {
      page.classList.add('elven-scroll-open');
      magicWriter?.resize?.();
    }, 2100);

    narration.addEventListener('ended', () => {
      narrationFinished = true;
      fadeOutMusic();

      if (!writingDone) revealAllStoryText();
      showContinueButton();
    }, { once: true });

    narration.addEventListener('error', () => {
      finishNarration({ revealText: true });
    }, { once: true });

    setStoryTimer(async () => {
      startMagicalWriting(page);

      try {
        await narration.play();
      } catch (_) {
        finishNarration({ revealText: true });
      }
    }, 3000);
  }

  const resume = root.querySelector('[data-elven-action="continue"]');
  if (resume) resume.disabled = !readCheckpoint();

  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-elven-action]');
    if (!button || button.disabled) return;

    switch (button.dataset.elvenAction) {
      case 'start':
        startStory();
        break;
      case 'continue': {
        const checkpoint = readCheckpoint();
        if (!checkpoint) { button.disabled = true; break; }
        root.classList.add('is-hidden');
        root.setAttribute('aria-hidden', 'true');
        window.__elvenCheckpoint = checkpoint;
        window.__elvenStoryDone = true;
        window.dispatchEvent(new CustomEvent('elven:story-complete'));
        break;
      }
      case 'settings':
        if (settings) settings.hidden = false;
        break;
      case 'close-settings':
        if (settings) settings.hidden = true;
        break;
      case 'exit':
        if (exitDialog) exitDialog.hidden = false;
        break;
      case 'close-exit':
        if (exitDialog) exitDialog.hidden = true;
        break;
    }
  });
})();