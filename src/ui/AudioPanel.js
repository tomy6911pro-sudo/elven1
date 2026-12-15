import {
  getMusicLevel,
  getMusicVolume,
  setMusicLevel
} from '../audio/MusicLevel.js';
/*
 * In-game music control: a small ♪ button in a corner that opens one slider.
 *
 * The level is the one stored by src/audio/MusicLevel.js, the same value the main menu's slider
 * (#elven-music) writes and the same one every music player reads, so a change here is heard at once
 * (BackgroundMusic listens to the "elven:music-level" event) and survives a reload.
 *
 * Dialogue volumes are deliberately NOT part of this: character voices stay at full volume so a quiet
 * music bed never takes them down with it.
 */
export class AudioPanel {
  constructor({ parent = document.body } = {}) {
    this.root = document.createElement('div');
    this.root.className = 'elven-audio';

    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'elven-audio-btn';
    this.button.setAttribute('aria-label', 'صدای موزیک');
    this.button.textContent = '♪';

    this.panel = document.createElement('div');
    this.panel.className = 'elven-audio-panel';
    this.panel.hidden = true;

    const label = document.createElement('div');
    label.className = 'elven-audio-label';
    label.textContent = 'صدای موزیک';

    this.slider = document.createElement('input');
    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.max = '100';
    this.slider.step = '1';
    this.slider.value = String(getMusicLevel());
    this.slider.setAttribute('aria-label', 'صدای موزیک پس‌زمینه');

    this.value = document.createElement('div');
    this.value.className = 'elven-audio-value';

    this.panel.append(label, this.slider, this.value);
    this.root.append(this.button, this.panel);
    parent.append(this.root);

    this._onInput = () => {
      setMusicLevel(this.slider.value);
      this._renderValue();
    };

    this._onToggle = () => {
      this.panel.hidden = !this.panel.hidden;
    };

    // A closed panel must not keep the joystick's zone busy, so the tap is stopped here.
    this._onPanelDown = (event) => event.stopPropagation();

    this.slider.addEventListener('input', this._onInput);
    this.button.addEventListener('click', this._onToggle);
    this.panel.addEventListener('pointerdown', this._onPanelDown);

    this._renderValue();
  }

  _renderValue() {
    const level = Number(this.slider.value) || 0;
    const audible = getMusicVolume() > 0;

    this.value.textContent = audible
      ? `${level}%`
      : 'خاموش';

    this.button.classList.toggle('is-off', !audible);
  }

  dispose() {
    this.slider.removeEventListener('input', this._onInput);
    this.button.removeEventListener('click', this._onToggle);
    this.panel.removeEventListener('pointerdown', this._onPanelDown);
    this.root.remove();
  }
}
