// Fatal error overlay (Persian + English). Markup lives in index.html.
export class ErrorScreen {
  constructor(root = document.getElementById('error-screen')) {
    if (!root) throw new Error('#error-screen is missing from index.html');
    this.root = root;
    this.q = (role) => root.querySelector(`[data-role=${role}]`);
    this.q('reload').addEventListener('click', () => location.reload());
  }
  show({ titleFa, titleEn, messageFa, messageEn, hint, detail, code }) {
    this.q('title-fa').textContent = titleFa;
    this.q('message-fa').textContent = messageFa;
    this.q('title-en').textContent = `${titleEn}  [${code}]`;
    this.q('message-en').textContent = messageEn;
    const hintEl = this.q('hint');
    hintEl.textContent = hint ?? '';
    hintEl.hidden = !hint;
    this.q('detail').textContent = detail ?? '';
    document.getElementById('loading-screen')?.classList.add('is-hidden');
    this.root.hidden = false;
  }
}
