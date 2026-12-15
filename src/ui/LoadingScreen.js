// Drives the #loading-screen markup from index.html (visible before any JS runs).
export class LoadingScreen {
  constructor(root = document.getElementById('loading-screen')) {
    if (!root) throw new Error('#loading-screen is missing from index.html');
    this.root = root;
    this.bar = root.querySelector('[data-role=bar]');
    this.label = root.querySelector('[data-role=label]');
    this.percent = root.querySelector('[data-role=percent]');
    this.version = root.querySelector('[data-role=version]');
    this._fmt = new Intl.NumberFormat('fa-IR');
  }
  setVersion(text) { if (this.version) this.version.textContent = text; }
  set(ratio, label) {
    const r = Math.min(1, Math.max(0, ratio));
    this.bar.style.transform = `scaleX(${r})`;
    if (label) this.label.textContent = label;
    this.percent.textContent = `${this._fmt.format(Math.round(r * 100))}٪`;
  }
  hide() {
    return new Promise((resolve) => {
      const finish = () => { this.root.remove(); resolve(); };
      this.root.addEventListener('transitionend', finish, { once: true });
      setTimeout(finish, 1000); // safety net if transitions are disabled
      this.root.classList.add('is-hidden');
    });
  }
  /** Used by the error screen: the loading UI must not cover the message. */
  dismissImmediately() { this.root.classList.add('is-hidden'); }
}
