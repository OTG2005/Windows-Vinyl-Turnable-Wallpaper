/* Shared helpers: math, colour, noise, drawing and the three scene cameras. */
(function () {
  'use strict';
  const WP = (window.WP = window.WP || {});
  const U = (WP.U = {});

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (e0, e1, x) => {
    const t = U.clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (i, s) => {
    let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul((s | 0) + 1, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  /** Smooth value noise in -1..1 */
  U.noise = (x, s = 0) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return (hash(i, s) * (1 - u) + hash(i + 1, s) * u) * 2 - 1;
  };
  U.fbm = (x, s = 0) => U.noise(x, s) * 0.62 + U.noise(x * 2.07, s + 11) * 0.27 + U.noise(x * 4.3, s + 23) * 0.11;

  const hexCache = new Map();
  U.hex = (h) => {
    let c = hexCache.get(h);
    if (!c) {
      let s = h.replace('#', '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      const n = parseInt(s, 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      hexCache.set(h, c);
    }
    return c;
  };
  U.col = (c) => (typeof c === 'string' ? U.hex(c) : c);
  U.mix = (a, b, t) => {
    a = U.col(a); b = U.col(b);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  U.mul = (c, m) => { c = U.col(c); return [c[0] * m[0], c[1] * m[1], c[2] * m[2]]; };
  U.scale = (c, k) => { c = U.col(c); return [c[0] * k, c[1] * k, c[2] * k]; };
  U.add = (a, b, k = 1) => { a = U.col(a); b = U.col(b); return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; };
  const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
  U.rgb = (c, a) => {
    c = U.col(c);
    if (a === undefined || a >= 1) return `rgb(${cl(c[0])},${cl(c[1])},${cl(c[2])})`;
    return `rgba(${cl(c[0])},${cl(c[1])},${cl(c[2])},${a <= 0 ? 0 : a.toFixed(3)})`;
  };
  U.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  U.poly = (ctx, pts, close = true) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close) ctx.closePath();
  };
  U.ell = (ctx, x, y, rx, ry, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.01, Math.abs(rx)), Math.max(0.01, Math.abs(ry)), rot, 0, Math.PI * 2);
  };
  U.inPoly = (x, y, pts) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  U.radial = (ctx, x, y, r, col, a, a1 = 0) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, U.rgb(col, a));
    g.addColorStop(1, U.rgb(col, a1));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  /** Soft round white sprite for steam, motes and glows. */
  U.sprite = (size, col = [255, 255, 255]) => {
    const c = U.canvas(size, size), x = c.getContext('2d'), r = size / 2;
    const g = x.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, U.rgb(col, 1));
    g.addColorStop(0.35, U.rgb(col, 0.6));
    g.addColorStop(1, U.rgb(col, 0));
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
    return c;
  };

  /** Painterly soft blotches inside the current clip. */
  U.blotches = (ctx, rng, x0, y0, w, h, n, colors, rMin, rMax, alpha) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + rng() * w, y = y0 + rng() * h, r = rMin + rng() * (rMax - rMin);
      U.radial(ctx, x, y, r, colors[(rng() * colors.length) | 0], alpha);
    }
  };
  /** Short brush strokes inside the current clip. */
  U.strokes = (ctx, rng, x0, y0, w, h, n, colors, len, width, alpha, angle = 0, jitter = 0.3) => {
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = x0 + rng() * w, y = y0 + rng() * h, l = len * (0.5 + rng());
      const a = angle + (rng() - 0.5) * jitter;
      ctx.strokeStyle = U.rgb(colors[(rng() * colors.length) | 0], alpha * (0.5 + rng() * 0.5));
      ctx.lineWidth = width * (0.6 + rng() * 0.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  };

  /** A tileable grey "paint" texture: soft blotches, short brush strokes and grain around mid-grey. */
  U.paintTexture = (size = 768, seed = 5) => {
    const c = U.canvas(size, size), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, size, size);
    const r = U.rng(seed);
    const wrap = (px, py, rad, fn) => {
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        const X = px + ox, Y = py + oy;
        if (X + rad < 0 || X - rad > size || Y + rad < 0 || Y - rad > size) continue;
        fn(X, Y);
      }
    };
    for (let i = 0; i < 170; i++) {
      const px = r() * size, py = r() * size, rad = 30 + r() * 130, v = r() < 0.5 ? 92 : 166;
      wrap(px, py, rad, (X, Y) => U.radial(x, X, Y, rad, [v, v, v], 0.16));
    }
    x.lineCap = 'round';
    for (let i = 0; i < 1400; i++) {
      const px = r() * size, py = r() * size, a = r() * Math.PI, L = 5 + r() * 20, v = r() < 0.5 ? 96 : 160;
      const dx = Math.cos(a) * L, dy = Math.sin(a) * L, w = 1 + r() * 3, al = 0.1 + r() * 0.12;
      wrap(px, py, L, (X, Y) => {
        x.strokeStyle = `rgba(${v},${v},${v},${al.toFixed(3)})`; x.lineWidth = w;
        x.beginPath(); x.moveTo(X, Y); x.lineTo(X + dx, Y + dy); x.stroke();
      });
    }
    const img = x.getImageData(0, 0, size, size), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 24; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    x.putImageData(img, 0, 0);
    return c;
  };
  /** Blend a paint texture into what is already drawn on ctx's canvas (only where it is opaque). */
  U.applyTexture = (ctx, tex, alpha, mode = 'soft-light') => {
    const cv = ctx.canvas, W = cv.width, H = cv.height;
    const t = U.canvas(W, H), tx = t.getContext('2d');
    tx.fillStyle = tx.createPattern(tex, 'repeat');
    tx.fillRect(0, 0, W, H);
    tx.globalCompositeOperation = 'destination-in';
    tx.drawImage(cv, 0, 0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = alpha;
    ctx.drawImage(t, 0, 0);
    ctx.restore();
  };

  /** Ink outline in the illustrated style: stroke the current path. */
  U.ink = (ctx, w = 2, a = 0.85, col = [42, 25, 14]) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = U.rgb(col, a);
    ctx.lineWidth = w;
    ctx.stroke();
  };

  /*
   * Scene geometry, in a 1920x1080 virtual space. All cameras share the
   * vanishing point x = 960 and the horizon y = 430.
   *  rp: the roof terrace (metres; eye 1.9 m above the terrace floor, parapet at Z = 5.6)
   *  gp: the ground outside (the roof is 4.2 m up, so the eye is 6.1 m above it)
   *  tp: the turntable table, seen from a little higher so the record reads well
   */
  const G = (WP.G = {});
  const HZ = (G.HZ = 430), F = 1226, EYE = 1.9, GE = 6.1;
  G.PZ = 5.6; // parapet / rooftop-room wall plane
  G.rp = (X, Y, Z) => [960 + (F * X) / Z, HZ + (F * (EYE - Y)) / Z];
  G.rs = (Z) => F / Z;
  G.gp = (X, D, h = 0) => [960 + (F * X) / D, HZ + (F * (GE - h)) / D];
  G.gy = (D, h = 0) => HZ + (F * (GE - h)) / D;
  G.gs = (D) => F / D;
  /** Ground distance seen at screen row y (below the horizon). */
  G.gD = (y) => (F * GE) / Math.max(0.01, y - HZ);
  /** Ground X at screen column x and distance D. */
  G.gX = (x, D) => ((x - 960) * D) / F;
  G.tp = (x, y, z) => {
    const Z = z + 2.6;
    return [960 + (1870 * x) / Z, -187 + (1870 * (1.4 - y)) / Z];
  };
  G.ts = (z) => 1870 / (z + 2.6);
})();
