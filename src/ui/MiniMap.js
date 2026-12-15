import { PATHS } from '../world/village/VillageMap.js';

const WORLD = {
  minX: -32,
  maxX: 72,
  minZ: -48,
  maxZ: 78
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export class MiniMap {
  constructor({ parent = document.body, getPlayerPosition, getTargetPosition }) {
    this.getPlayerPosition = getPlayerPosition;
    this.getTargetPosition = getTargetPosition;

    this.root = document.createElement('div');
    this.root.className = 'elven-minimap';
    this.root.setAttribute('aria-label', 'مینی‌مپ مأموریت');

    this.canvas = document.createElement('canvas');
    this.canvas.width = 220;
    this.canvas.height = 160;

    this.caption = document.createElement('div');
    this.caption.className = 'elven-minimap-caption';
    this.caption.textContent = 'مسیر خانه';

    this.root.append(this.canvas, this.caption);
    parent.append(this.root);

    this.ctx = this.canvas.getContext('2d');
    this.visible = true;
    this.markers = [];
    this.showRoute = true;
    this.root.style.background = 'transparent';
    this.canvas.style.background = 'transparent';
  }

  setCaption(text) {
    this.caption.textContent = text;
  }

  show() {
    this.visible = true;
    this.root.hidden = false;
  }

  hide() {
    this.visible = false;
    this.root.hidden = true;
  }

  worldToMap(x, z) {
    const w = this.canvas.width;
    const h = this.canvas.height;

    const px = ((x - WORLD.minX) / (WORLD.maxX - WORLD.minX)) * w;
    const py = h - ((z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ)) * h;

    return {
      x: clamp(px, 8, w - 8),
      y: clamp(py, 8, h - 8)
    };
  }

  drawPath(points, color, width) {
    if (!points || points.length < 2) return;

    const ctx = this.ctx;

    ctx.beginPath();

    points.forEach(([x, z], index) => {
      const p = this.worldToMap(x, z);
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  setMarkers(markers) {
    this.markers = Array.isArray(markers) ? markers : [];
  }

  setShowRoute(show) {
    this.showRoute = Boolean(show);
  }

  drawMarker(x, z, radius, fill, stroke) {
    const p = this.worldToMap(x, z);
    const ctx = this.ctx;

    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();

    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  update() {
    if (!this.visible || !this.ctx) return;

    const player = this.getPlayerPosition();
    const target = this.getTargetPosition();

    if (!player || (this.showRoute && !target)) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // پس‌زمینه‌ی نیمه‌شفاف — بدون پرکردن کامل، تا شفافیت CSS حفظ شود
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, 'rgba(32, 24, 18, 0.55)');
    gradient.addColorStop(1, 'rgba(9, 12, 15, 0.55)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(229, 193, 116, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    PATHS.forEach((path) => {
      this.drawPath(path.pts, 'rgba(224, 190, 116, 0.34)', 4);
    });

    const route = this.showRoute && target ? [
      [player.x, player.z],
      ...this._routeViaKnownRoad(player, target),
      [target.x, target.z]
    ] : [];

    if (route.length >= 2) this.drawPath(route, 'rgba(255, 218, 128, 0.92)', 3);

    if (this.showRoute && target) {
      this.drawMarker(target.x, target.z, 7, '#ffd66f', 'rgba(35, 20, 8, 0.95)');
    }
    for (const m of this.markers) {
      this.drawMarker(m.x, m.z, m.radius || 6, m.color || '#ffd66f', m.stroke || 'rgba(35, 20, 8, 0.95)');
    }
    this.drawMarker(player.x, player.z, 5, '#8fe8ff', 'rgba(6, 12, 18, 0.95)');
  }

  _routeViaKnownRoad(player, target) {
    /*
     * مسیر تزئینی نیست: از نزدیک‌ترین راه اصلی موجود در VillageMap
     * و نقطه واقعی مقصد استفاده می‌کند. چون سیستم ناوبری کامل هنوز نداریم،
     * مسیر ساده و واقعی بر اساس شبکه راه‌های تعریف‌شده ساخته می‌شود.
     */
    const route = [];
    let bestPath = null;
    let bestScore = Infinity;

    for (const path of PATHS) {
      for (let i = 0; i < path.pts.length; i += 1) {
        const [x, z] = path.pts[i];
        const score =
          Math.hypot(player.x - x, player.z - z) +
          Math.hypot(target.x - x, target.z - z);

        if (score < bestScore) {
          bestScore = score;
          bestPath = path;
        }
      }
    }

    if (!bestPath) return route;

    const pts = bestPath.pts;

    let nearestToPlayer = 0;
    let nearestToTarget = 0;
    let playerDistance = Infinity;
    let targetDistance = Infinity;

    pts.forEach(([x, z], index) => {
      const dp = Math.hypot(player.x - x, player.z - z);
      const dt = Math.hypot(target.x - x, target.z - z);

      if (dp < playerDistance) {
        playerDistance = dp;
        nearestToPlayer = index;
      }

      if (dt < targetDistance) {
        targetDistance = dt;
        nearestToTarget = index;
      }
    });

    const step = nearestToPlayer <= nearestToTarget ? 1 : -1;

    for (
      let i = nearestToPlayer;
      step > 0 ? i <= nearestToTarget : i >= nearestToTarget;
      i += step
    ) {
      route.push(pts[i]);
    }

    return route;
  }

  dispose() {
    this.root.remove();
  }
}
