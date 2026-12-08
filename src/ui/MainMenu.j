/* Standalone menu + narrator page controller. Does not import or modify the game engine. */
(() => {
  const root = document.getElementById('elven-main-menu');
  if (!root) return;

  const settings = document.getElementById('elven-settings');
  const exitDialog = document.getElementById('elven-exit');
  const quality = document.getElementById('elven-quality');

  const reducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;

  try {
    const savedQuality = localStorage.getItem('elven.graphics.quality');

    if (
      quality &&
      savedQuality &&
      ['high', 'medium', 'low'].includes(savedQuality)
    ) {
      quality.value = savedQuality;
    }
  } catch (_) {
    /* localStorage may be unavailable in private or restricted contexts. */
  }

  if (quality) {
    quality.addEventListener('change', () => {
      try {
        localStorage.setItem('elven.graphics.quality', quality.value);
      } catch (_) {
        /* Keep the settings usable even when storage is unavailable. */
      }
    });
  }

  const narrationText = [
    'در دل کوهستانی سرسبز، جایی میان جنگل‌های انبوه و آبشارهای خروشان، روستایی کوچک و آرام قرار داشت.',
    'خانه‌های چوبی، چراغ‌های گرم و صدای رودخانه، هر شب به این روستا آرامشی وصف‌نشدنی می‌بخشیدند. مردمانش ساده زندگی می‌کردند و روزهایشان در سکوت و صلح می‌گذشت.',
    'در میان ساکنان این روستا، دو برادر زندگی می‌کردند؛ دو برادر که جز یکدیگر، تکیه‌گاه دیگری نداشتند.',
    'یکی از آن‌ها بزرگ‌تر و آرام‌تر بود؛ مراقب و مسئولیت‌پذیر. دیگری کوچک‌تر بود؛ پرشور، کنجکاو و سرشار از رؤیاهای کودکانه.',
    'آن‌ها هنوز نمی‌دانستند که روزی، سرنوشتشان از مسیر آرام زندگی جدا خواهد شد…'
  ];

  let storyStarted = false;
  let storyCompleted = false;

  let story;
  let narration;
  let music;
  let magicParticles;

  let writingAnimationFrame = 0;
  let musicFadeFrame = 0;

  let writingDone = false;
  let narrationFinished = false;
  let narrationStarted = false;

  const storyTimers = new Set();

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function setStoryTimer(callback, delay) {
    const timer = window.setTimeout(() => {
      storyTimers.delete(timer);
      callback();
    }, delay);

    storyTimers.add(timer);
    return timer;
  }

  function clearStoryTimers() {
    storyTimers.forEach((timer) => window.clearTimeout(timer));
    storyTimers.clear();
  }

  function getSelectedQuality() {
    try {
      const savedQuality = localStorage.getItem('elven.graphics.quality');

      if (
        savedQuality &&
        ['high', 'medium', 'low'].includes(savedQuality)
      ) {
        return savedQuality;
      }
    } catch (_) {
      /* Fall back to the currently selected value. */
    }

    return quality?.value || 'high';
  }

  function getParticleSettings() {
    const selectedQuality = getSelectedQuality();

    if (selectedQuality === 'low') {
      return {
        multiplier: 0.4,
        maxParticles: 32,
        maxDpr: 1
      };
    }

    if (selectedQuality === 'medium') {
      return {
        multiplier: 0.7,
        maxParticles: 55,
        maxDpr: 1.5
      };
    }

    return {
      multiplier: 1,
      maxParticles: 80,
      maxDpr: 2
    };
  }

  function createStoryPage() {
    if (story) return story;

    story = document.createElement('section');
    story.id = 'elven-story-screen';
    story.setAttribute('aria-label', 'روایت آغاز داستان');
    story.setAttribute('aria-hidden', 'true');

    const paragraphs = narrationText
      .map(
        (text, index) => `
          <p class="elven-story-line" data-story-line="${index}">
            <span>${escapeHTML(text)}</span>
          </p>
        `
      )
      .join('');

    story.innerHTML = `
      <img
        class="elven-story-village"
        src="assets/images/village-intro.png"
        alt=""
        draggable="false"
      >

      <div class="elven-story-vignette" aria-hidden="true"></div>

      <img
        class="elven-story-elder"
        src="assets/images/elder.png"
        alt="پیرمرد دانا"
        draggable="false"
      >

      <img
        class="elven-story-parchment"
        src="assets/images/parchment.png"
        alt=""
        draggable="false"
      >

      <canvas
        class="elven-story-magic"
        aria-hidden="true"
      ></canvas>

      <div class="elven-story-copy" dir="rtl">
        <div class="elven-story-copy-title" aria-hidden="true">
          ✦ روایتِ آغاز ✦
        </div>

        <div class="elven-story-text" aria-label="متن روایت آغاز داستان">
          ${paragraphs}
        </div>
      </div>

      <button
        type="button"
        class="elven-story-control elven-story-skip"
        data-story-action="skip"
      >
        رد کردن روایت
      </button>

      <div class="elven-story-controls">
        <button
          type="button"
          class="elven-story-control elven-story-continue"
          data-story-action="continue"
          hidden
        >
          ادامه
        </button>
      </div>
    `;

    document.body.appendChild(story);

    magicParticles = createMagicParticles(story);

    story.addEventListener('click', (event) => {
      const actionButton = event.target.closest('[data-story-action]');
      if (!actionButton || actionButton.disabled) return;

      switch (actionButton.dataset.storyAction) {
        case 'skip':
          finishNarration({ revealText: true });
          break;

        case 'continue':
          completeStory();
          break;
      }
    });

    return story;
  }

  function createMagicParticles(page) {
    const canvas = page.querySelector('.elven-story-magic');
    const context = canvas?.getContext?.('2d', { alpha: true });

    if (!canvas || !context) {
      return {
        resize() {},
        burst() {},
        stop() {},
        destroy() {}
      };
    }

    const particles = [];

    let canvasWidth = 1;
    let canvasHeight = 1;
    let animationFrame = 0;
    let animationRunning = false;
    let lastFrameTime = 0;
    let destroyed = false;

    function resize() {
      if (destroyed) return;

      const settings = getParticleSettings();
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);

      canvasWidth = Math.max(1, Math.round(rect.width));
      canvasHeight = Math.max(1, Math.round(rect.height));

      canvas.width = Math.max(1, Math.round(canvasWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvasHeight * dpr));

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, canvasWidth, canvasHeight);
    }

    function render(now) {
      if (!animationRunning || destroyed) return;

      const deltaTime = Math.min(32, now - lastFrameTime || 16.67);
      lastFrameTime = now;

      context.clearRect(0, 0, canvasWidth, canvasHeight);
      context.globalCompositeOperation = 'lighter';

      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];

        particle.life -= deltaTime;

        if (particle.life <= 0) {
          particles.splice(index, 1);
          continue;
        }

        const remaining = particle.life / particle.maxLife;
        const age = 1 - remaining;
        const fade = Math.sin(remaining * Math.PI);
        const twinkle =
          0.72 + Math.sin(particle.twinkle + now * 0.012) * 0.28;

        particle.vy += 0.018 * deltaTime;
        particle.vx *= 0.992;

        particle.x += particle.vx * deltaTime * 0.05;
        particle.y += particle.vy * deltaTime * 0.05;

        const radius = Math.max(
          0.35,
          particle.size * (1 - age * 0.45)
        );

        context.beginPath();
        context.fillStyle = `rgba(
          255,
          ${Math.round(206 + twinkle * 38)},
          ${Math.round(105 + twinkle * 55)},
          ${Math.max(0, fade * 0.84)}
        )`;
        context.shadowColor = 'rgba(255, 198, 84, 0.9)';
        context.shadowBlur = 7;
        context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
        context.fill();
      }

      context.globalCompositeOperation = 'source-over';
      context.shadowBlur = 0;

      if (particles.length > 0) {
        animationFrame = window.requestAnimationFrame(render);
      } else {
        animationRunning = false;
        animationFrame = 0;
      }
    }

    function start() {
      if (
        destroyed ||
        reducedMotion ||
        animationRunning ||
        particles.length === 0
      ) {
        return;
      }

      animationRunning = true;
      lastFrameTime = performance.now();
      animationFrame = window.requestAnimationFrame(render);
    }

    function burst(clientX, clientY, strength = 1) {
      if (destroyed || reducedMotion) return;

      const rect = canvas.getBoundingClientRect();

      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      if (
        localX < 0 ||
        localX > rect.width ||
        localY < 0 ||
        localY > rect.height
      ) {
        return;
      }

      const settings = getParticleSettings();
      const count = Math.max(
        1,
        Math.round(3 * strength * settings.multiplier)
      );

      for (
        let index = 0;
        index < count && particles.length < settings.maxParticles;
        index += 1
      ) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 9 + Math.random() * 25;
        const lifetime = 480 + Math.random() * 440;

        particles.push({
          x: localX + (Math.random() - 0.5) * 9,
          y: localY + (Math.random() - 0.5) * 7,
          vx: Math.cos(angle) * speed * 0.3,
          vy: Math.sin(angle) * speed * 0.18 - 8 - Math.random() * 10,
          size: 0.8 + Math.random() * 1.8,
          life: lifetime,
          maxLife: lifetime,
          twinkle: Math.random() * Math.PI * 2
        });
      }

      start();
    }

    function stop() {
      animationRunning = false;

      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }

      particles.length = 0;
      context.clearRect(0, 0, canvasWidth, canvasHeight);
    }

    function destroy() {
      if (destroyed) return;

      destroyed = true;
      stop();
      window.removeEventListener('resize', resize);
    }

    window.addEventListener('resize', resize, { passive: true });

    resize();

    return {
      resize,
      burst,
      stop,
      destroy
    };
  }

  function resetStoryVisualState(page) {
    writingDone = false;
    narrationFinished = false;
    narrationStarted = false;
    storyCompleted = false;

    page.classList.remove(
      'elven-elder-entered',
      'elven-scroll-open',
      'elven-writing-started',
      'elven-writing-complete'
    );

    page.querySelectorAll('.elven-story-line').forEach((line) => {
      line.classList.remove('is-line-active', 'is-line-complete');

      const text = line.querySelector('span');
      if (text) {
        text.style.clipPath = 'inset(0 0 0 100%)';
      }
    });

    const continueButton = page.querySelector(
      '[data-story-action="continue"]'
    );

    const skipButton = page.querySelector(
      '[data-story-action="skip"]'
    );

    if (continueButton) continueButton.hidden = true;
    if (skipButton) skipButton.hidden = false;
  }

  function getWritingDurationMs() {
    if (
      narration &&
      Number.isFinite(narration.duration) &&
      narration.duration > 6
    ) {
      return Math.max(
        9000,
        Math.round((narration.duration - 1) * 1000)
      );
    }

    return 16500;
  }

  function revealAllStoryText() {
    if (!story) return;

    if (writingAnimationFrame) {
      window.cancelAnimationFrame(writingAnimationFrame);
      writingAnimationFrame = 0;
    }

    story.querySelectorAll('.elven-story-line').forEach((line) => {
      line.classList.add('is-line-active', 'is-line-complete');

      const text = line.querySelector('span');
      if (text) {
        text.style.clipPath = 'inset(0 0 0 0)';
      }
    });

    writingDone = true;

    story.classList.add(
      'elven-writing-started',
      'elven-writing-complete'
    );

    magicParticles?.stop();
  }

  function startMagicalWriting(page) {
    if (!page || writingDone || storyCompleted) return;

    const lines = Array.from(
      page.querySelectorAll('.elven-story-line')
    );

    if (!lines.length) {
      writingDone = true;
      return;
    }

    page.classList.add('elven-writing-started');

    if (reducedMotion) {
      revealAllStoryText();
      return;
    }

    const totalCharacters = lines.reduce((total, line) => {
      return total + Math.max(1, line.textContent.trim().length);
    }, 0);

    const totalDuration = getWritingDurationMs();
    const lineGap = 230;

    let accumulatedStart = 0;

    const writingPlan = lines.map((line) => {
      const characterCount = Math.max(
        10,
        line.textContent.trim().length
      );

      const proportionalDuration =
        totalDuration * (characterCount / totalCharacters);

      const duration = Math.max(1500, Math.round(proportionalDuration));

      const plan = {
        line,
        text: line.querySelector('span'),
        start: accumulatedStart,
        duration,
        lastParticleProgress: -1
      };

      accumulatedStart += duration + lineGap;

      return plan;
    });

    magicParticles?.resize();

    const startedAt = performance.now();

    function animateWriting(now) {
      if (storyCompleted) {
        writingAnimationFrame = 0;
        return;
      }

      const elapsed = now - startedAt;
      let unfinishedLines = 0;

      writingPlan.forEach((plan) => {
        if (elapsed < plan.start) {
          unfinishedLines += 1;
          return;
        }

        const rawProgress = Math.min(
          1,
          (elapsed - plan.start) / plan.duration
        );

        const easedProgress =
          1 - Math.pow(1 - rawProgress, 2.1);

        plan.line.classList.add('is-line-active');

        if (plan.text) {
          const hiddenFromLeft = (1 - easedProgress) * 100;
          plan.text.style.clipPath =
            `inset(0 0 0 ${hiddenFromLeft}%)`;
        }

        if (rawProgress < 1) {
          unfinishedLines += 1;

          if (
            plan.text &&
            rawProgress - plan.lastParticleProgress >= 0.022
          ) {
            plan.lastParticleProgress = rawProgress;

            const rect = plan.text.getBoundingClientRect();
            const writingX =
              rect.right - rect.width * easedProgress;

            const writingY =
              rect.top +
              rect.height *
                (0.48 + Math.sin(rawProgress * Math.PI * 2) * 0.08);

            magicParticles?.burst(
              writingX,
              writingY,
              rawProgress > 0.92 ? 0.45 : 1
            );
          }
        } else {
          plan.line.classList.add('is-line-complete');

          if (plan.text) {
            plan.text.style.clipPath = 'inset(0 0 0 0)';
          }
        }
      });

      if (unfinishedLines > 0) {
        writingAnimationFrame =
          window.requestAnimationFrame(animateWriting);
        return;
      }

      writingAnimationFrame = 0;
      writingDone = true;

      page.classList.add('elven-writing-complete');

      if (narrationFinished) {
        showContinueButton();
      }
    }

    writingAnimationFrame =
      window.requestAnimationFrame(animateWriting);
  }

  function stopNarration() {
    if (!narration) return;

    narration.pause();

    try {
      narration.currentTime = 0;
    } catch (_) {
      /* Some browsers reject currentTime before metadata is loaded. */
    }
  }

  function stopMusicImmediately() {
    if (!music) return;

    if (musicFadeFrame) {
      window.cancelAnimationFrame(musicFadeFrame);
      musicFadeFrame = 0;
    }

    music.pause();
    music.volume = 0.12;

    try {
      music.currentTime = 0;
    } catch (_) {
      /* Ignore unavailable media seeking. */
    }
  }

  function fadeOutMusic() {
    if (!music || music.paused) return;

    if (musicFadeFrame) {
      window.cancelAnimationFrame(musicFadeFrame);
      musicFadeFrame = 0;
    }

    const startingVolume = music.volume;
    const duration = 1400;
    const startedAt = performance.now();

    function fade(now) {
      if (!music) {
        musicFadeFrame = 0;
        return;
      }

      const progress = Math.min(
        1,
        (now - startedAt) / duration
      );

      music.volume = Math.max(
        0,
        startingVolume * (1 - progress)
      );

      if (progress < 1) {
        musicFadeFrame = window.requestAnimationFrame(fade);
        return;
      }

      musicFadeFrame = 0;
      music.pause();
      music.volume = 0.12;

      try {
        music.currentTime = 0;
      } catch (_) {
        /* Ignore unavailable media seeking. */
      }
    }

    musicFadeFrame = window.requestAnimationFrame(fade);
  }

  function showContinueButton() {
    const continueButton = story?.querySelector(
      '[data-story-action="continue"]'
    );

    const skipButton = story?.querySelector(
      '[data-story-action="skip"]'
    );

    if (continueButton) {
      continueButton.hidden = false;

      window.setTimeout(() => {
        continueButton.focus({ preventScroll: true });
      }, 50);
    }

    if (skipButton) {
      skipButton.hidden = true;
    }
  }

  function finishNarration({ revealText = true } = {}) {
    if (storyCompleted) return;

    narrationFinished = true;

    stopNarration();
    fadeOutMusic();

    if (revealText) {
      revealAllStoryText();
    }

    showContinueButton();
  }

  function completeStory() {
    if (storyCompleted) return;

    storyCompleted = true;

    clearStoryTimers();

    if (writingAnimationFrame) {
      window.cancelAnimationFrame(writingAnimationFrame);
      writingAnimationFrame = 0;
    }

    magicParticles?.stop();
    stopNarration();
    fadeOutMusic();

    if (story) {
      story.classList.remove('is-active');
      story.setAttribute('aria-hidden', 'true');
    }

    window.dispatchEvent(
      new CustomEvent('elven:story-complete')
    );
  }

  async function playNarration() {
    if (
      narrationStarted ||
      narrationFinished ||
      storyCompleted ||
      !narration
    ) {
      return;
    }

    narrationStarted = true;

    startMagicalWriting(story);

    try {
      await narration.play();
    } catch (_) {
      finishNarration({ revealText: true });
    }
  }

  async function startStory() {
    if (storyStarted) return;

    storyStarted = true;

    root.classList.add('is-hidden');
    root.setAttribute('aria-hidden', 'true');

    const page = createStoryPage();

    resetStoryVisualState(page);

    page.classList.add('is-active');
    page.setAttribute('aria-hidden', 'false');

    narration = new Audio('assets/audio/narration.mp3');
    music = new Audio('assets/audio/village-music.mp3');

    narration.preload = 'auto';
    music.preload = 'auto';

    music.loop = true;
    music.volume = 0.12;

    narration.addEventListener(
      'ended',
      () => {
        if (storyCompleted) return;

        narrationFinished = true;
        fadeOutMusic();

        if (!writingDone) {
          revealAllStoryText();
        }

        showContinueButton();
      },
      { once: true }
    );

    narration.addEventListener(
      'error',
      () => {
        finishNarration({ revealText: true });
      },
      { once: true }
    );

    try {
      await music.play();
    } catch (_) {
      /*
       * Browsers can block media playback. The story remains usable
       * and narration gets another user-initiated opportunity below.
       */
    }

    setStoryTimer(() => {
      if (!storyCompleted) {
        page.classList.add('elven-elder-entered');
      }
    }, 900);

    setStoryTimer(() => {
      if (storyCompleted) return;

      page.classList.add('elven-scroll-open');
      magicParticles?.resize();
    }, 2100);

    setStoryTimer(() => {
      playNarration();
    }, 3000);
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-elven-action]');

    if (!button || button.disabled) return;

    switch (button.dataset.elvenAction) {
      case 'start':
        startStory();
        break;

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

  window.addEventListener(
    'pagehide',
    () => {
      clearStoryTimers();

      if (writingAnimationFrame) {
        window.cancelAnimationFrame(writingAnimationFrame);
        writingAnimationFrame = 0;
      }

      if (musicFadeFrame) {
        window.cancelAnimationFrame(musicFadeFrame);
        musicFadeFrame = 0;
      }

      magicParticles?.destroy();
      stopNarration();
      stopMusicImmediately();
    },
    { once: true }
  );
})();