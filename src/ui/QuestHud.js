export class QuestHud {
  constructor({ parent = document.body } = {}) {
    this.parent = parent;
    this.root = document.createElement('div');
    this.root.className = 'elven-quest-ui';
    this.root.setAttribute('aria-live', 'polite');

    this.banner = document.createElement('div');
    this.banner.className = 'elven-quest-banner';
    this.banner.hidden = true;

    this.bannerLabel = document.createElement('div');
    this.bannerLabel.className = 'elven-quest-banner-label';
    this.bannerLabel.textContent = 'مأموریت جدید';

    this.bannerTitle = document.createElement('div');
    this.bannerTitle.className = 'elven-quest-banner-title';

    this.banner.append(this.bannerLabel, this.bannerTitle);

    this.tracker = document.createElement('div');
    this.tracker.className = 'elven-quest-tracker';
    this.tracker.hidden = true;

    this.trackerLabel = document.createElement('div');
    this.trackerLabel.className = 'elven-quest-tracker-label';
    this.trackerLabel.textContent = 'هدف فعلی';

    this.trackerTitle = document.createElement('div');
    this.trackerTitle.className = 'elven-quest-tracker-title';

    this.tracker.append(this.trackerLabel, this.trackerTitle);
    this.root.append(this.banner, this.tracker);

    this.parent.append(this.root);

    this._bannerTimer = 0;
  }

  showQuest(title, { banner = true } = {}) {
    this.setObjective(title);

    if (!banner) return;

    window.clearTimeout(this._bannerTimer);

    this.bannerTitle.textContent = title;
    this.banner.hidden = false;
    this.banner.classList.remove('is-leaving');

    requestAnimationFrame(() => {
      this.banner.classList.add('is-visible');
    });

    this._bannerTimer = window.setTimeout(() => {
      this.hideBanner();
    }, 4200);
  }

  setObjective(title) {
    this.trackerTitle.textContent = title;
    this.tracker.hidden = false;
    this.tracker.classList.add('is-visible');
  }

  hideBanner() {
    if (this.banner.hidden) return;

    this.banner.classList.add('is-leaving');
    this.banner.classList.remove('is-visible');

    window.setTimeout(() => {
      this.banner.hidden = true;
      this.banner.classList.remove('is-leaving');
    }, 520);
  }

  hide() {
    window.clearTimeout(this._bannerTimer);
    this.banner.hidden = true;
    this.tracker.hidden = true;
  }

  dispose() {
    window.clearTimeout(this._bannerTimer);
    this.root.remove();
  }
}