// Static 2D collision world (circles + oriented boxes, each with a vertical extent) stored in a uniform grid.
// Used by the player (push-out + sliding) and by the camera (ray test so it never ends up inside geometry).
// Box convention matches THREE rotation.y: world = R(rot) * local  =>  local = (wx*cos - wz*sin, wx*sin + wz*cos).

export class Collision {
  constructor(cell = 8) { this.cell = cell; this.grid = new Map(); this.count = 0; this._mark = 0; }

  _cells(minX, minZ, maxX, maxZ, fn) {
    const c = this.cell;
    for (let ix = Math.floor(minX / c); ix <= Math.floor(maxX / c); ix++)
      for (let iz = Math.floor(minZ / c); iz <= Math.floor(maxZ / c); iz++) fn(ix * 73856093 ^ iz * 19349663);
  }
  _insert(o, minX, minZ, maxX, maxZ) {
    o.id = ++this.count; o.stamp = 0;
    this._cells(minX, minZ, maxX, maxZ, (k) => { let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(o); });
  }

  /** @param top height of the top (world y); base = bottom. Camera/player ignore it if they are fully above/below. */
  circle(x, z, r, top = 99, base = -99, flags) { this._insert({ t: 0, x, z, r, top, base, ...flags }, x - r, z - r, x + r, z + r); }
  box(x, z, hx, hz, rot = 0, top = 99, base = -99, flags) {
    const c = Math.cos(rot), s = Math.sin(rot), ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    this._insert({ t: 1, x, z, hx, hz, c, s, top, base, ...flags }, x - ex, z - ez, x + ex, z + ez);
  }
  /** Tree crown: blocks only the CAMERA; vertical ray entry is evaluated precisely. */
  canopy(x, z, r, top, base) { this._insert({ t: 0, x, z, r, top, base, camOnly: true, canopy: true }, x - r, z - r, x + r, z + r); }
  add(o) { o.type === 'circle' ? this.circle(o.x, o.z, o.r, o.top, o.base, o.flags) : this.box(o.x, o.z, o.hx, o.hz, o.rot, o.top, o.base, o.flags); }

  _each(minX, minZ, maxX, maxZ, fn) {
    const st = ++this._mark;
    this._cells(minX, minZ, maxX, maxZ, (k) => {
      const a = this.grid.get(k); if (!a) return;
      for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.stamp !== st) { o.stamp = st; fn(o); } }
    });
  }

  /** Pushes (pos.x, pos.z) out of every collider within `radius`. y = feet height (colliders far above/below are skipped). */
  resolve(pos, radius, y = 0, iterations = 3) {
    let hit = false;
    for (let it = 0; it < iterations; it++) {
      let moved = false;
      this._each(pos.x - radius - 1, pos.z - radius - 1, pos.x + radius + 1, pos.z + radius + 1, (o) => {
        if (o.camOnly || y > o.top - 0.15 || y + 1.6 < o.base) return;
        if (o.t === 0) {
          const dx = pos.x - o.x, dz = pos.z - o.z, min = o.r + radius, d2 = dx * dx + dz * dz;
          if (d2 >= min * min) return;
          const d = Math.sqrt(d2) || 1e-4, k = (min - d) / d;
          pos.x += (d2 ? dx : 1) * k; pos.z += dz * k; moved = true; return;
        }
        const dx = pos.x - o.x, dz = pos.z - o.z;
        const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
        const cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz));
        let nx = lx - cx, nz = lz - cz, d2 = nx * nx + nz * nz, px, pz;
        if (d2 > 0) {
          if (d2 >= radius * radius) return;
          const d = Math.sqrt(d2), k = (radius - d) / d; px = nx * k; pz = nz * k;
        } else { // centre inside the box: leave through the nearest face
          const ox = o.hx - Math.abs(lx), oz = o.hz - Math.abs(lz);
          if (ox < oz) { px = Math.sign(lx || 1) * (ox + radius); pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * (oz + radius); }
        }
        pos.x += px * o.c + pz * o.s; pos.z += -px * o.s + pz * o.c; moved = true;
      });
      if (!moved) break;
      hit = true;
    }
    return hit;
  }

  overlapsCircle(x, z, r, minTop = -99) {
    let found = false;
    this._each(x - r - 1, z - r - 1, x + r + 1, z + r + 1, (o) => {
      if (found || o.camOnly || o.top < minTop) return;
      if (o.t === 0) { found = Math.hypot(x - o.x, z - o.z) < o.r + r; return; }
      const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      const cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz));
      found = Math.hypot(lx - cx, lz - cz) < r;
    });
    return found;
  }

  /**
   * Ray from (ox,oy,oz) along (dx,dy,dz) for length `len`; returns the smallest hit distance (or Infinity).
   * `margin` fattens every collider (camera radius). Only colliders whose vertical extent contains the ray there count.
   */
  raycast(ox, oy, oz, dx, dy, dz, len, margin = 0.3) {
    let best = Infinity;
    const ex = ox + dx * len, ez = oz + dz * len;
    this._each(Math.min(ox, ex) - margin, Math.min(oz, ez) - margin, Math.max(ox, ex) + margin, Math.max(oz, ez) + margin, (o) => {
      if (o.noCam) return; // thin things (lamp posts) never block the camera
      let t0 = 0, t1 = len;
      if (o.t === 0) {
        const r = o.r + margin, fx = ox - o.x, fz = oz - o.z;
        const a = dx * dx + dz * dz, b = fx * dx + fz * dz, c = fx * fx + fz * fz - r * r;
        if (a < 1e-9) return;
        const disc = b * b - a * c; if (disc < 0) return;
        const sq = Math.sqrt(disc); t0 = (-b - sq) / a; t1 = (-b + sq) / a;
      } else { // slab test in box-local space
        const hx = o.hx + margin, hz = o.hz + margin, fx = ox - o.x, fz = oz - o.z;
        const lx = fx * o.c - fz * o.s, lz = fx * o.s + fz * o.c, ldx = dx * o.c - dz * o.s, ldz = dx * o.s + dz * o.c;
        t0 = -Infinity; t1 = Infinity;
        for (const [p, d, h] of [[lx, ldx, hx], [lz, ldz, hz]]) {
          if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return; continue; }
          let a = (-h - p) / d, b = (h - p) / d; if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return;
        }
      }
      // Intersect the horizontal interval with the vertical slab as well. The previous endpoint-only
      // check could report a hit too early (or miss a canopy) when the camera boom was angled vertically.
      t0 = Math.max(0, t0);
      t1 = Math.min(len, t1);
      if (t0 > t1) return;

      const minY = o.base - margin;
      const maxY = o.top + margin;
      if (Math.abs(dy) < 1e-9) {
        if (oy < minY || oy > maxY) return;
      } else {
        let y0 = (minY - oy) / dy;
        let y1 = (maxY - oy) / dy;
        if (y0 > y1) [y0, y1] = [y1, y0];
        t0 = Math.max(t0, y0);
        t1 = Math.min(t1, y1);
        if (t0 > t1) return;
      }

      if (t0 < best) best = t0;
    });
    return best;
  }
}
