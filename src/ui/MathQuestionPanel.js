/*
 * پنل سؤال ریاضی — ۷ × ۶
 * بدون وابستگی به کتابخانه؛ HTML/CSS خالص با اعداد فارسی.
 */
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
    options = [42, 36, 48],
    answer = 42,
    label: title = 'معمای خانم مهتاب',
    textbook = false,
    onAnswer = null
  } = {}) {
    this.parent = parent;
    this.question = question;
    this.options = options;
    this.answer = answer;
    this.onAnswer = onAnswer;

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
        renderFractions(button, value);
      } else {
        button.textContent = toFa(value);
      }
      button.addEventListener('click', () => this._choose(value, button));
      this.optionsEl.append(button);
      return button;
    });

    this.panel.append(label, this.questionEl, this.optionsEl, this.feedback);
    this.root.append(this.panel);
    this.parent.append(this.root);

    this.resolved = false;
    this._onKey = (event) => {
      if (event.key === 'Escape') event.preventDefault();
    };
  }

  show() {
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

  _choose(value, button) {
    if (this.resolved) return;

    if (Array.isArray(this.answer) ? this.answer.includes(value) : value === this.answer) {
      this.resolved = true;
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
    window.removeEventListener('keydown', this._onKey);
    this.root.remove();
  }
}
