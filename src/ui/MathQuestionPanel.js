/*
 * پنل سؤال ریاضی — ۷ × ۶
 * بدون وابستگی به کتابخانه؛ HTML/CSS خالص با اعداد فارسی.
 */
import { balance, changeStars, starBar } from './StarWallet.js';
import { playAnswerSound, startRiddleMusic } from '../audio/RiddleSound.js';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFa(value) {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

function renderFractions(el, value) {
  const parts = toFa(value).split(/([۰-۹]+\/[۰-۹؟]+)/g);
  parts.forEach((part, i) => {
    if (i % 2 === 0) { el.append(part); return; }
    const fraction = document.createElement('span');
    fraction.dir = 'ltr';
    fraction.style.cssText = 'display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;line-height:1.15;margin-inline:.12em';
    const [numerator, denominator] = part.split('/');
    const top = document.createElement('span');
    top.textContent = numerator;
    top.style.cssText = 'border-bottom:1.5px solid currentColor;padding-inline:.2em';
    const bottom = document.createElement('span');
    bottom.textContent = denominator;
    fraction.append(top, bottom);
    el.append(fraction);
  });
}

export class MathQuestionPanel {
  constructor({
    parent = document.body,
    question = '۷ × ۶ = ؟',
    sideImage = false,
    questionImage = '',
    imageAlt = '',
    ltrOptions = false,
    options = [42, 36, 48],
    answer = 42,
    label: title = 'معمای خانم مهتاب',
    textbook = false,
    hint = '',
    state = null,
    continuousMusic = false,
    onAnswer = null
  } = {}) {
    this.parent = parent;
    this.question = question;
    this.options = options;
    this.answer = answer;
    this.onAnswer = onAnswer;
    this.state = state;
    this.continuousMusic = continuousMusic;

    this.root = document.createElement('div');
    this.root.className = 'elven-math';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'سؤال ریاضی');
    this.root.hidden = true;

    this.panel = document.createElement('div');
    this.panel.className = 'elven-math-panel';

    const label = document.createElement('div');
    label.className = 'elven-math-label';
    label.textContent = title;

    this.questionEl = document.createElement('div');
    this.questionEl.className = 'elven-math-question';
    if (textbook) {
      question.split('\n').forEach((line, i) => {
        const row = document.createElement('div');
        row.dir = i ? 'ltr' : 'rtl';
        if (i) row.style.marginTop = '.45em';
        renderFractions(row, line);
        this.questionEl.append(row);
      });
    } else {
      this.questionEl.textContent = question;
    }

    const image = questionImage ? document.createElement('img') : null;
    if (image) {
      image.src = questionImage;
      image.alt = imageAlt;
      image.style.cssText = 'display:block;max-width:100%;max-height:25vh;width:auto;height:auto;margin:.5em auto 0;object-fit:contain';
      this.questionEl.append(image);
    }

    this.feedback = document.createElement('div');
    this.feedback.className = 'elven-math-feedback';
    this.feedback.textContent = '';

    this.optionsEl = document.createElement('div');
    this.optionsEl.className = 'elven-math-options';

    if (textbook) this.optionsEl.dir = 'rtl';
    this.buttons = options.map((value, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'elven-math-option';
      if (textbook) {
        button.append(`${['الف', 'ب', 'ج', 'د'][i]}) `);
        if (ltrOptions) {
          const option = document.createElement('bdi');
          option.dir = 'ltr';
          renderFractions(option, value);
          button.append(option);
        } else {
          renderFractions(button, value);
        }
      } else {
        button.textContent = toFa(value);
      }
      button.addEventListener('click', () => this._choose(value, button));
      this.optionsEl.append(button);
      return button;
    });

    const heading = document.createElement('div');
    heading.className = 'elven-riddle-heading';
    heading.append(this.questionEl);
    if (hint) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'elven-hint-button';
      toggle.textContent = '◇ راهنما';
      toggle.setAttribute('aria-expanded', 'false');
      const help = document.createElement('div');
      help.className = 'elven-hint-box';
      help.hidden = true;
      const text = document.createElement('div');
      text.textContent = 'با دادن ۲ ستاره راهنما را دریافت کن';
      const buy = document.createElement('button');
      buy.type = 'button';
      buy.className = 'elven-hint-button';
      buy.textContent = 'دریافت راهنما';
      help.append(text, buy);
      heading.append(toggle);
      toggle.onclick = () => {
        if (this.resolved) return;
        help.hidden = !help.hidden;
        toggle.setAttribute('aria-expanded', String(!help.hidden));
      };
      buy.onclick = () => {
        if (this.resolved || buy.hidden) return;
        if (balance(this.state) < 2) {
          text.textContent = 'برای دریافت راهنما دست‌کم ۲ ستاره لازم داری.';
          return;
        }
        changeStars(this.state, -2);
        text.textContent = hint;
        buy.hidden = true;
        const wrong = options.findIndex(value => !this._isCorrect(value));
        if (wrong !== -1) this.buttons[wrong].disabled = true;
      };
      this.hintToggle = toggle;
      this.panel.append(label, heading, help, this.optionsEl, this.feedback);
    } else {
      this.panel.append(label, heading, this.optionsEl, this.feedback);
    }
    if (sideImage && image) {
      this.panel.classList.add('elven-math-side-image');
      const content = document.createElement('div');
      content.append(...this.panel.children);
      this.panel.append(image, content);
    }
    this.root.append(this.panel);
    this.parent.append(this.root);

    this.resolved = false;
    this._onKey = (event) => {
      if (event.key === 'Escape') event.preventDefault();
    };
  }

  show() {
    if (this.state) starBar(this.state);
    if (!this.continuousMusic) this.endMusic = startRiddleMusic();
    this.root.hidden = false;
    requestAnimationFrame(() => this.root.classList.add('is-visible'));
    window.addEventListener('keydown', this._onKey);
  }

  hide() {
    this.root.classList.remove('is-visible');
    window.removeEventListener('keydown', this._onKey);

    window.setTimeout(() => {
      this.root.hidden = true;
    }, 320);
  }

  _isCorrect(value) {
    return Array.isArray(this.answer) ? this.answer.includes(value) : value === this.answer;
  }

  _choose(value, button) {
    if (this.resolved || button.disabled) return;

    if (this._isCorrect(value)) {
      this.resolved = true;
      if (this.state) changeStars(this.state, 3);
      playAnswerSound(true);
      if (this.hintToggle) this.hintToggle.disabled = true;
      button.classList.add('is-correct');
      this.feedback.textContent = 'آفرین! درست بود.';
      this.feedback.classList.add('is-correct');
      this._lock();

      window.setTimeout(() => {
        this.hide();
        this.onAnswer?.(true);
      }, 900);

      return;
    }

    if (this.state) changeStars(this.state, -1);
    playAnswerSound(false);
    button.classList.add('is-wrong');
    this.feedback.textContent = 'اشکالی نداره، یه بار دیگه فکر کن.';
    this.feedback.classList.remove('is-correct');

    window.setTimeout(() => {
      button.classList.remove('is-wrong');
    }, 700);
  }

  _lock() {
    this.buttons.forEach((button) => {
      button.disabled = true;
    });
  }

  dispose() {
    this.endMusic?.();
    window.removeEventListener('keydown', this._onKey);
    this.root.remove();
  }
}
