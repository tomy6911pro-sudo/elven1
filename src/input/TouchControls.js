// Landscape touch controls: floating virtual joystick on the LEFT half (move), swipe on the RIGHT half (look),
// two-finger pinch on the right half (camera distance). Desktop fallback for testing: WASD/arrows + Shift, drag, wheel.
// Self-contained: injects its own DOM + CSS, owns no game logic, cleans up completely in dispose().

const CSS = `
#touch-ui{position:fixed;inset:0;z-index:20;pointer-events:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#touch-ui .tc-zone{position:absolute;top:0;bottom:0;pointer-events:auto;touch-action:none}
#touch-ui .tc-left{left:0;width:50%}#touch-ui .tc-right{right:0;width:50%}
#touch-ui .tc-pad{position:absolute;width:var(--tc-size);height:var(--tc-size);margin:calc(var(--tc-size)/-2) 0 0 calc(var(--tc-size)/-2);border-radius:50%;
  border:2px solid rgba(255,255,255,.28);background:radial-gradient(circle,rgba(20,24,30,.28),rgba(20,24,30,.14));opacity:.55;transition:opacity .2s;will-change:transform}
#touch-ui .tc-pad.on{opacity:.95}
#touch-ui .tc-knob{position:absolute;left:50%;top:50%;width:46%;height:46%;margin:-23% 0 0 -23%;border-radius:50%;border:3px solid rgba(226,184,74,.9);
  background:radial-gradient(circle at 35% 30%,rgba(60,66,76,.95),rgba(14,16,20,.95));box-shadow:0 2px 8px rgba(0,0,0,.45)}
#touch-ui .tc-look .tc-knob{background:rgba(14,16,20,.55);border-style:solid;width:30%;height:30%;margin:-15% 0 0 -15%}
#touch-ui{--tc-size:clamp(104px,23vmin,156px)}
`;

const DEAD = 0.1;

export class TouchControls {
  constructor(engine, { sensitivity = 2.4, pinchGain = 0.03, parent = document.body } = {}) {
    this.engine = engine; this.sensitivity = sensitivity; this.pinchGain = pinchGain;
    this.move = { x: 0, y: 0, mag: 0 };
    this._lookX = 0; this._lookY = 0; this._zoom = 0;
    this._keys = new Set(); this._cleanups = [];
    this._stick = null; this._look = new Map(); this._pinchPrev = 0;

    this.style = document.createElement('style'); this.style.textContent = CSS; document.head.append(this.style);
    this.root = document.createElement('div'); this.root.id = 'touch-ui';
    this.left = this._zone('tc-left'); this.right = this._zone('tc-right');
    this.padMove = this._pad(this.left, ''); this.padLook = this._pad(this.right, 'tc-look');
    this.root.append(this.left, this.right); parent.append(this.root);
    this._rest(this.padMove, 'left'); this._rest(this.padLook, 'right');

    this._on(this.left, 'pointerdown', (e) => this._stickDown(e));
    this._on(this.left, 'pointermove', (e) => this._stickMove(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this._on(this.left, t, (e) => this._stickUp(e));
    this._on(this.right, 'pointerdown', (e) => this._lookDown(e));
    this._on(this.right, 'pointermove', (e) => this._lookMove(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this._on(this.right, t, (e) => this._lookUp(e));
    this._on(this.root, 'contextmenu', (e) => e.preventDefault());
    this._on(this.right, 'wheel', (e) => { e.preventDefault(); this._zoom += Math.sign(e.deltaY) * 0.6; }, { passive: false });
    this._on(window, 'keydown', (e) => { if (e.code.startsWith('Key') || e.code.startsWith('Arrow') || e.code.startsWith('Shift')) this._keys.add(e.code); });
    this._on(window, 'keyup', (e) => this._keys.delete(e.code));
    this._on(window, 'blur', () => this.releaseAll());
    this._on(document, 'visibilitychange', () => { if (document.hidden) this.releaseAll(); });
    this._on(window, 'resize', () => this.releaseAll());
  }

  _on(t, type, fn, opts) { t.addEventListener(type, fn, opts); this._cleanups.push(() => t.removeEventListener(type, fn, opts)); }
  _zone(cls) { const d = document.createElement('div'); d.className = `tc-zone ${cls}`; return d; }
  _pad(zone, cls) {
    const pad = document.createElement('div'); pad.className = `tc-pad ${cls}`;
    const knob = document.createElement('div'); knob.className = 'tc-knob'; pad.append(knob); zone.append(pad); pad.knob = knob; return pad;
  }
  get _size() { return this.padMove.offsetWidth || 120; }
  _place(pad, x, y) { pad.style.left = `${x}px`; pad.style.top = `${y}px`; }
  _rest(pad, side) { // default resting spot (bottom corners, inside the safe area)
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight, s = this._size;
    const inset = Math.max(24, Math.round(0.07 * w));
    this._place(pad, side === 'left' ? inset + s / 2 : w - inset - s / 2, h - Math.max(24, 0.1 * h) - s / 2);
    pad.knob.style.transform = ''; pad.classList.remove('on');
  }
  _local(zone, x, y) {
    const r = zone.getBoundingClientRect();
    return document.body.clientWidth > document.body.clientHeight && matchMedia('(orientation:portrait) and (pointer:coarse)').matches
      ? [y - r.top, r.right - x] : [x - r.left, y - r.top];
  }
  _clampIn(zone, x, y) {
    const s = this._size / 2 + 8;
    return [Math.min(zone.clientWidth - s, Math.max(s, x)), Math.min(zone.clientHeight - s, Math.max(s, y))];
  }

  // ---- movement stick -------------------------------------------------------------------------------------
  _stickDown(e) {
    if (this._stick) return;
    e.preventDefault(); this.left.setPointerCapture(e.pointerId);
    const [x, y] = this._clampIn(this.left, ...this._local(this.left, e.clientX, e.clientY));
    this._stick = { id: e.pointerId, cx: x, cy: y };
    this._place(this.padMove, x, y); this.padMove.classList.add('on'); this._stickMove(e);
  }
  _stickMove(e) {
    const s = this._stick; if (!s || e.pointerId !== s.id) return;
    const [x, y] = this._local(this.left, e.clientX, e.clientY);
    const max = this._size * 0.42; let dx = x - s.cx, dy = y - s.cy;
    const len = Math.hypot(dx, dy), l = Math.min(len, max);
    if (len > max) { dx *= max / len; dy *= max / len; }
    this.padMove.knob.style.transform = `translate(${dx}px,${dy}px)`;
    let m = l / max; m = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD);
    if (m === 0) { this.move.x = this.move.y = this.move.mag = 0; return; }
    this.move.x = (dx / l) * m; this.move.y = (-dy / l) * m; this.move.mag = m;
  }
  _stickUp(e) {
    const s = this._stick; if (!s || e.pointerId !== s.id) return;
    this._stick = null; this.move.x = this.move.y = this.move.mag = 0; this._rest(this.padMove, 'left');
  }

  // ---- camera swipe / pinch -------------------------------------------------------------------------------
  _lookDown(e) {
    e.preventDefault(); this.right.setPointerCapture(e.pointerId);
    const [x, y] = this._local(this.right, e.clientX, e.clientY);
    this._look.set(e.pointerId, { x, y });
    if (this._look.size === 1) { this._place(this.padLook, ...this._clampIn(this.right, x, y)); this.padLook.classList.add('on'); }
    else this._pinchPrev = this._pinchDist();
  }
  _pinchDist() { const p = [...this._look.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  _lookMove(e) {
    const p = this._look.get(e.pointerId); if (!p) return;
    const [x, y] = this._local(this.right, e.clientX, e.clientY);
    const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
    if (this._look.size >= 2) { const d = this._pinchDist(); this._zoom += (this._pinchPrev - d) * this.pinchGain; this._pinchPrev = d; return; }
    const k = this.sensitivity / Math.min(innerWidth, innerHeight);      // one screen-height of swipe = `sensitivity` radians
    this._lookX += dx * k; this._lookY += dy * k * 0.8;
    const m = this._size * 0.2, kx = Math.max(-m, Math.min(m, dx * 2)), ky = Math.max(-m, Math.min(m, dy * 2));
    this.padLook.knob.style.transform = `translate(${kx}px,${ky}px)`;
  }
  _lookUp(e) {
    if (!this._look.delete(e.pointerId)) return;
    if (this._look.size === 0) { this._rest(this.padLook, 'right'); }
    else this._pinchPrev = 0;
  }

  consumeLook() { const o = { x: this._lookX, y: this._lookY }; this._lookX = this._lookY = 0; return o; }
  consumeZoom() { const z = this._zoom; this._zoom = 0; return z; }

  /** Merges the stick with the keyboard fallback; call once per frame. */
  poll() {
    if (this._stick) return this.move;
    const k = this._keys; let x = 0, y = 0;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1; if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1; if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (!x && !y) { this.move.x = this.move.y = this.move.mag = 0; return this.move; }
    const l = Math.hypot(x, y), run = k.has('ShiftLeft') || k.has('ShiftRight');
    this.move.x = x / l; this.move.y = y / l; this.move.mag = run ? 1 : 0.5;
    return this.move;
  }

  releaseAll() {
    this._stick = null; this._look.clear(); this._keys.clear();
    this.move.x = this.move.y = this.move.mag = 0; this._lookX = this._lookY = this._zoom = 0;
    this._rest(this.padMove, 'left'); this._rest(this.padLook, 'right');
  }

  dispose() {
    for (const fn of this._cleanups.splice(0)) fn();
    this.root.remove(); this.style.remove();
  }
}
