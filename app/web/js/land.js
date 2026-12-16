/* The view from the roof (baked): hills, village and minaret, dovecotes, a
   patchwork of fields and a canal winding away with a dirt path beside it. */
(function () {
  'use strict';
  const { U, G } = WP;
  const Land = (WP.Land = {});
  const XL = -70, XR = 1320, HZ = G.HZ;
  let P = null, cache = new Map();

  const hazeK = (D) => U.clamp(1 - Math.exp(-(D - 30) / 1500), 0, 0.82);
  // Facing west, the late sun is behind everything: darker, contre-jour shapes.
  let back = 1;
  Land.setP = (p) => { P = p; cache = new Map(); back = p.pm ? 1 - 0.28 * p.golden : 1; };
  /** Outdoor colour: base x daylight tint, faded into the horizon haze by distance. */
  Land.oc = (c, D, k = 1) => U.mix(U.scale(U.mul(c, P.tint), k * back), P.haze, hazeK(D));
  const C = (Land.C = (c, D, a, k) => {
    const key = c + '|' + Math.round(D) + '|' + (a === undefined ? 1 : a) + '|' + (k === undefined ? 1 : k);
    let v = cache.get(key);
    if (!v) { v = U.rgb(Land.oc(c, D, k === undefined ? 1 : k), a); cache.set(key, v); }
    return v;
  });

  // ---------- the canal: a winding centreline, 7 m wide ----------
  const CP = [[16, -330], [22, -60], [28, 150], [36, 320], [48, 450], [64, 520], [86, 500], [115, 420], [155, 345], [210, 360], [290, 450], [400, 540], [560, 600], [900, 640]];
  const lnCP = CP.map(([D, x]) => [Math.log(D), x]);
  function cx(D) {
    const l = Math.log(D);
    if (l <= lnCP[0][0]) return lnCP[0][1];
    for (let i = 1; i < lnCP.length; i++) {
      if (l <= lnCP[i][0]) {
        const p0 = lnCP[Math.max(0, i - 2)], p1 = lnCP[i - 1], p2 = lnCP[i], p3 = lnCP[Math.min(lnCP.length - 1, i + 1)];
        const t = (l - p1[0]) / (p2[0] - p1[0]);
        const m1 = (p2[1] - p0[1]) / 2, m2 = (p3[1] - p1[1]) / 2, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
      }
    }
    return lnCP[lnCP.length - 1][1];
  }
  const CW = 7, PATH_OFF = 2.3, PATH_W = 2.6;
  /** Canal centre X (metres) at distance D. */
  Land.canalX = (D) => G.gX(cx(D), D);
  Land.CW = CW;
  /** Screen point on a line running alongside the canal, `off` metres from its centre. */
  Land.along = (D, off, h = 0) => G.gp(Land.canalX(D) + off, D, h);
  Land.pathOff = CW / 2 + PATH_OFF + PATH_W / 2;
  const Ds = [];
  for (let D = 17; D < 1400; D *= 1.018) Ds.push(D);
  Land.Ds = Ds;
  function band(off0, off1) {
    const a = Ds.map((D) => Land.along(D, off0)), b = Ds.map((D) => Land.along(D, off1)).reverse();
    return a.concat(b);
  }

  /** A tapered, drooping frond (filled) from (x0,y0). */
  Land.frond = function (ctx, x0, y0, dx, up, L, w, droop) {
    const n = 9, L1 = [], R = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = x0 + dx * L * u, y = y0 - up * L * u + droop * L * u * u;
      const tx = dx * L, ty = -up * L + 2 * droop * L * u;
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.7) * (1 - u * 0.35);
      L1.push([x + nx * ww, y + ny * ww]);
      R.push([x - nx * ww, y - ny * ww]);
    }
    ctx.beginPath();
    ctx.moveTo(L1[0][0], L1[0][1]);
    for (let i = 1; i < L1.length; i++) ctx.lineTo(L1[i][0], L1[i][1]);
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    ctx.fill();
  };

  /** Date palm drawn in one go (used for the baked, more distant palms). */
  Land.palm = function (ctx, x, D, hM, seed) {
    const s = G.gs(D), by = G.gy(D), r = U.rng(seed);
    const H = hM * s, lean = (r() - 0.5) * 0.22;
    const tx = x + lean * H, ty = by - H;
    ctx.lineCap = 'round';
    ctx.strokeStyle = C('#5a4634', D);
    ctx.lineWidth = Math.max(0.8, 0.45 * s);
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.quadraticCurveTo(x + lean * H * 0.15, by - H * 0.55, tx, ty);
    ctx.stroke();
    const n = 13;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + r() * 0.3;
        const bk = Math.sin(th) > 0;
        if ((pass === 0) !== bk) continue;
        const ph = -0.35 + r() * 1.05;
        const L = (3.4 + r() * 1.4) * s;
        ctx.fillStyle = C(bk ? '#2f4f2a' : '#4c7438', D, 1, 0.9 + r() * 0.2);
        Land.frond(ctx, tx, ty, Math.cos(th) * Math.cos(ph), Math.sin(ph) * 0.9, L, Math.max(0.6, 0.32 * s), 0.55);
      }
    }
  };

  function tree(ctx, x, D, hM, seed) {
    const s = G.gs(D), by = G.gy(D), r = U.rng(seed), H = hM * s;
    ctx.strokeStyle = C('#4d3d2c', D);
    ctx.lineWidth = Math.max(0.8, 0.5 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.lineTo(x + (r() - 0.5) * 0.4 * s, by - H * 0.5);
    ctx.stroke();
    const cx0 = x, cy = by - H * 0.64, rx = H * 0.5, ry = H * 0.36;
    const tones = ['#294d25', '#386630', '#4e7d3a', '#679448'];
    for (let pass = 0; pass < 4; pass++) {
      ctx.fillStyle = C(tones[pass], D);
      const nb = 9 - pass * 2;
      for (let i = 0; i < nb; i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (1 - pass * 0.18);
        const bx = cx0 + Math.cos(a) * rx * d * 0.8 + pass * rx * 0.08;
        const by2 = cy + Math.sin(a) * ry * d * 0.8 - pass * ry * 0.12;
        U.ell(ctx, bx, by2, rx * (0.42 - pass * 0.06), ry * (0.5 - pass * 0.07));
        ctx.fill();
      }
    }
  }

  function banana(ctx, x, D, seed) {
    const s = G.gs(D), by = G.gy(D), r = U.rng(seed);
    const n = 7 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.3;
      const L = (2.6 + r() * 1.4) * s, w = (0.45 + r() * 0.15) * s;
      const sx = x + (r() - 0.5) * 0.4 * s, sy = by - (0.8 + r() * 0.6) * s;
      const ex = sx + Math.cos(a) * L, ey = sy + Math.sin(a) * L * 0.85 + Math.abs(Math.cos(a)) * L * 0.25;
      const mx = (sx + ex) / 2 - Math.sin(a) * w * 0.6, my = (sy + ey) / 2 - L * 0.12;
      ctx.fillStyle = C(i % 3 ? '#5c8f3a' : '#4a7a30', D, 1, 0.92 + r() * 0.16);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx - Math.sin(a) * w, my + Math.cos(a) * w * 0.4, ex, ey);
      ctx.quadraticCurveTo(mx + Math.sin(a) * w, my - Math.cos(a) * w * 0.4 + w * 0.4, sx, sy);
      ctx.fill();
      ctx.strokeStyle = C('#9cc46a', D, 0.6); ctx.lineWidth = Math.max(0.5, 0.05 * s);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    }
    ctx.fillStyle = C('#6b7a3a', D);
    ctx.fillRect(x - 0.12 * s, by - 1.2 * s, 0.24 * s, 1.2 * s);
  }

  // ---------- static layout (generated once) ----------
  const patches = [];
  const verticals = [];
  (function gen() {
    const r = U.rng(77);
    const rows = [700, 560, 450, 360, 290, 235, 190, 155, 125, 100, 82, 68, 56, 46, 38, 31, 25, 19];
    const crops = ['berseem', 'young', 'wheat', 'dark', 'soil', 'berseem', 'young', 'cabbage', 'berseem'];
    for (let i = 0; i < rows.length - 1; i++) {
      const Df = rows[i], Dn = rows[i + 1];
      let X = G.gX(XL - 80, Df);
      const Xend = G.gX(XR + 80, Df);
      while (X < Xend) {
        const w = (0.07 + r() * 0.22) * Df;
        patches.push({ Df, Dn, Xl: X, Xr: X + w, type: crops[(r() * crops.length) | 0], seed: (r() * 1e9) | 0, k: 0.92 + r() * 0.16 });
        X += w;
      }
    }
    // village on the horizon: back row, mosque, front row
    const cols = ['#ece3d0', '#d9b27c', '#b98d63', '#a9c0c8', '#dbb4a0', '#cfb590', '#ece3d0', '#c9a77e', '#e6d3b0'];
    for (let x = 150; x < 980;) {
      const D = 400 + r() * 40, w = 7 + r() * 10, s = G.gs(D);
      verticals.push({ kind: 'house', x: x + (w * s) / 2, D, w, h: 4.5 + r() * 6, col: cols[(r() * cols.length) | 0], seed: (r() * 1e9) | 0, clutter: r() < 0.4 });
      x += w * s * (0.7 + r() * 0.5);
    }
    verticals.push({ kind: 'minaret', x: 648, D: 352 });
    verticals.push({ kind: 'mosque', x: 682, D: 349 });
    for (let x = 190; x < 940;) {
      const D = 315 + r() * 25, w = 6 + r() * 9, s = G.gs(D);
      if (x > 610 && x < 715) { x += 12; continue; } // keep the mosque clear
      verticals.push({ kind: 'house', x: x + (w * s) / 2, D, w, h: 3.5 + r() * 5, col: cols[(r() * cols.length) | 0], seed: (r() * 1e9) | 0, clutter: r() < 0.5 });
      x += w * s * (0.85 + r() * 0.7);
    }
    // a farmhouse among the fields
    verticals.push({ kind: 'house', x: 905, D: 140, w: 9, h: 4.6, col: '#e2cfa8', seed: 99, clutter: true });
    // mud-brick houses closer on the left, with a domed bread oven in front
    const mud = ['#b48a62', '#a77d55', '#c09a6e', '#9d7350', '#b99266'];
    for (let x = -70; x < 250;) {
      const D = 135 + r() * 40, w = 6 + r() * 6, s = G.gs(D);
      verticals.push({ kind: 'house', x: x + (w * s) / 2, D, w, h: 3.2 + r() * 2.6, col: mud[(r() * mud.length) | 0], seed: (r() * 1e9) | 0, clutter: true, mud: true });
      x += w * s * (0.8 + r() * 0.5);
    }
    verticals.push({ kind: 'oven', x: 150, D: 122 });
    verticals.push({ kind: 'oven', x: 1095, D: 255 });
    verticals.push({ kind: 'dovecote', x: 1040, D: 178 });
    verticals.push({ kind: 'dovecote', x: 120, D: 270, small: true });
    const farPalms = [[205, 330, 15], [262, 300, 13], [470, 365, 17], [538, 320, 14], [760, 330, 15], [812, 300, 13], [880, 360, 16], [1000, 310, 14], [1110, 290, 15], [1170, 330, 13], [60, 300, 14], [-20, 320, 15],
      [300, 215, 14], [330, 228, 12], [585, 240, 15], [1135, 215, 14], [960, 205, 13], [40, 200, 14], [705, 170, 13], [1210, 160, 15]];
    for (const [x, D, h] of farPalms) verticals.push({ kind: 'palm', x, D, h, seed: (r() * 1e9) | 0 });
    const trees = [[400, 260, 10], [1080, 250, 9], [150, 230, 11], [860, 215, 9], [1180, 190, 10], [250, 170, 9], [990, 150, 8], [560, 125, 8], [-30, 140, 11]];
    for (const [x, D, h] of trees) verticals.push({ kind: 'tree', x, D, h, seed: (r() * 1e9) | 0 });
    const midPalms = [[205, 128, 13], [148, 110, 12], [785, 118, 14], [1170, 108, 13], [1010, 96, 12], [360, 98, 13]];
    for (const [x, D, h] of midPalms) verticals.push({ kind: 'palm', x, D, h, seed: (r() * 1e9) | 0 });
    for (const [x, D] of [[268, 76], [650, 70], [1105, 64], [196, 58]]) verticals.push({ kind: 'banana', x, D, seed: (r() * 1e9) | 0 });
    for (const [x, D] of [[880, 74], [900, 76], [1150, 58]]) verticals.push({ kind: 'corn', x, D, seed: (r() * 1e9) | 0 });
    verticals.sort((a, b) => b.D - a.D);
  })();

  const CROP = {
    berseem: ['#5cab3d', '#76be4c', '#4b9232'],
    young: ['#79bb4c', '#94ca63', '#63a23d'],
    wheat: ['#a8c45a', '#bfcd6c', '#93b04a'],
    dark: ['#4a8b33', '#5c9d3e', '#3b7429'],
    soil: ['#8d6d4c', '#a2825d', '#74593a'],
    cabbage: ['#6ea26a', '#8cba85', '#57885a'],
  };

  function drawPatch(ctx, p) {
    const a = G.gp(p.Xl, p.Df), b = G.gp(p.Xr, p.Df), c = G.gp(p.Xr, p.Dn), d = G.gp(p.Xl, p.Dn);
    if (Math.max(b[0], c[0]) < XL || Math.min(a[0], d[0]) > XR) return;
    const Dm = (p.Df + p.Dn) / 2, cols = CROP[p.type];
    ctx.fillStyle = C(cols[0], Dm, 1, p.k);
    U.poly(ctx, [a, b, c, d]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const r = U.rng(p.seed);
    const minX = Math.max(XL, Math.min(a[0], d[0])), maxX = Math.min(XR, Math.max(b[0], c[0]));
    if (p.Dn >= 70) {
      const area = (maxX - minX) * (d[1] - a[1]);
      const n = Math.min(220, (area / 14) | 0);
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = minX + r() * (maxX - minX), y = a[1] + r() * (d[1] - a[1]);
        ctx.strokeStyle = C(cols[1 + ((r() * 2) | 0)], Dm, 0.5, p.k);
        ctx.lineWidth = 0.8 + r() * 0.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2 + r() * 5, y); ctx.stroke();
      }
    } else {
      for (let D = p.Dn; D < p.Df; D += Math.max(0.45, D * 0.012)) {
        const s = G.gs(D), y = G.gy(D), x0 = Math.max(XL, G.gp(p.Xl, D)[0]), x1 = Math.min(XR, G.gp(p.Xr, D)[0]);
        if (x1 <= x0) continue;
        if (p.type === 'soil') {
          ctx.strokeStyle = C(cols[2], D, 0.6); ctx.lineWidth = Math.max(0.6, 0.1 * s);
          ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
          ctx.strokeStyle = C(cols[1], D, 0.45); ctx.lineWidth = Math.max(0.5, 0.06 * s);
          ctx.beginPath(); ctx.moveTo(x0, y - 0.12 * s); ctx.lineTo(x1, y - 0.12 * s); ctx.stroke();
        } else if (p.type === 'cabbage') {
          for (let x = x0 + r() * 0.5 * s; x < x1; x += 0.6 * s) {
            ctx.fillStyle = C(cols[1 + ((r() * 2) | 0)], D);
            U.ell(ctx, x, y - 0.12 * s, 0.25 * s, 0.15 * s); ctx.fill();
          }
        } else {
          ctx.strokeStyle = C(cols[1 + ((r() * 2) | 0)], D, 0.62);
          ctx.lineWidth = Math.max(0.7, (p.type === 'wheat' ? 0.22 : 0.16) * s);
          ctx.beginPath();
          for (let x = x0; x < x1; x += Math.max(1.4, 0.38 * s)) {
            const hh = (0.12 + r() * 0.14) * s * (p.type === 'wheat' ? 1.8 : 1);
            ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 0.2 * s, y - hh);
          }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // a darker ridge (bund) along the near edge
    ctx.strokeStyle = C('#3c6029', Dm, 0.5);
    ctx.lineWidth = Math.max(0.6, 0.16 * G.gs(p.Dn));
    ctx.beginPath(); ctx.moveTo(d[0], d[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
  }

  function drawHouse(ctx, o) {
    const s = G.gs(o.D), by = G.gy(o.D) + 0.5, w = o.w * s, h = o.h * s, x0 = o.x - w / 2;
    const side = U.clamp((960 - o.x) / 70, -3, 3) * s * 0.4;
    if (side > 0.4) {
      ctx.fillStyle = C(o.col, o.D, 1, 0.72);
      U.poly(ctx, [[x0 + w, by], [x0 + w + side, by - side * 0.35], [x0 + w + side, by - h - side * 0.35], [x0 + w, by - h]]);
      ctx.fill();
    }
    ctx.fillStyle = C(o.col, o.D);
    ctx.fillRect(x0, by - h, w, h);
    ctx.fillStyle = C(o.col, o.D, 1, 0.84);
    ctx.fillRect(x0 - 0.15 * s, by - h - 0.45 * s, w + 0.3 * s, 0.45 * s);
    ctx.fillStyle = C(o.col, o.D, 1, 0.9);
    ctx.fillRect(x0, by - h * 0.25, w, h * 0.25);
    if (o.clutter) {
      ctx.fillStyle = C('#8a6b45', o.D);
      ctx.fillRect(x0 + w * 0.18, by - h - 1.2 * s, w * 0.38, 0.75 * s);
    }
    const r = U.rng(o.seed);
    const nw = Math.max(1, Math.floor(o.w / 3.2)), fl = Math.max(1, Math.floor(o.h / 3));
    for (let f = 0; f < fl; f++) {
      for (let i = 0; i < nw; i++) {
        if (r() < 0.3) continue;
        const wx = x0 + ((i + 0.5) * w) / nw - 0.45 * s, wy = by - ((f + 0.65) * h) / fl - 0.5 * s;
        const lit = r() < 0.6;
        ctx.fillStyle = C('#3a2f25', o.D);
        ctx.fillRect(wx, wy, 0.9 * s, 1.05 * s);
        if (lit && P.village > 0.01) {
          U.radial(ctx, wx + 0.45 * s, wy + 0.5 * s, 3.4 * s, [255, 190, 110], 0.24 * P.village);
          ctx.fillStyle = U.rgb([255, 206, 130], 0.95 * P.village);
          ctx.fillRect(wx, wy, 0.9 * s, 1.05 * s);
        }
      }
    }
    ctx.fillStyle = C('#4a3a2c', o.D);
    ctx.fillRect(x0 + w * 0.62, by - 2.1 * s, 1.1 * s, 2.1 * s);
  }

  function drawMinaret(ctx, o) {
    const s = G.gs(o.D), by = G.gy(o.D), x = o.x;
    const white = '#efe9db', shade = '#cfc6b4', green = '#4f8a64';
    const rect = (w, y0, y1, col, k) => { ctx.fillStyle = C(col, o.D, 1, k || 1); ctx.fillRect(x - (w * s) / 2, by - y1 * s, w * s, (y1 - y0) * s); };
    rect(3.4, 0, 15, white);
    ctx.fillStyle = C(shade, o.D); ctx.fillRect(x + 0.6 * s, by - 15 * s, 1.1 * s, 15 * s);
    rect(3.9, 14.6, 15.4, white, 0.92);
    rect(2.5, 15.4, 24.5, white);
    ctx.fillStyle = C(shade, o.D); ctx.fillRect(x + 0.4 * s, by - 24.5 * s, 0.85 * s, 9.1 * s);
    for (const yy of [18, 21.5]) { ctx.fillStyle = C('#5b5043', o.D); ctx.fillRect(x - 0.25 * s, by - (yy + 1.2) * s, 0.5 * s, 1.2 * s); }
    rect(3.8, 24.5, 25.3, green);
    rect(1.7, 25.3, 30.5, white);
    rect(2.7, 30.5, 31.1, green);
    rect(1.1, 31.1, 33.3, white);
    ctx.fillStyle = C(green, o.D);
    ctx.beginPath();
    ctx.moveTo(x - 0.75 * s, by - 33.3 * s);
    ctx.quadraticCurveTo(x - 0.95 * s, by - 34.8 * s, x, by - 36.2 * s);
    ctx.quadraticCurveTo(x + 0.95 * s, by - 34.8 * s, x + 0.75 * s, by - 33.3 * s);
    ctx.fill();
    ctx.strokeStyle = C('#8f8a6a', o.D); ctx.lineWidth = Math.max(0.6, 0.15 * s);
    ctx.beginPath(); ctx.moveTo(x, by - 36.2 * s); ctx.lineTo(x, by - 37.6 * s); ctx.stroke();
    if (P.village > 0.01) {
      const a = P.village;
      for (const [yy, rr] of [[25, 1.9], [30.8, 1.35]]) {
        U.radial(ctx, x, by - yy * s, 5 * s, [90, 255, 150], 0.35 * a);
        ctx.fillStyle = U.rgb([150, 255, 180], 0.95 * a);
        for (let i = -3; i <= 3; i++) ctx.fillRect(x + (i / 3) * rr * s - 0.25, by - yy * s - 0.6, 0.9, 0.9);
      }
      U.radial(ctx, x, by - 35.5 * s, 4 * s, [90, 255, 150], 0.5 * a);
    }
  }

  function drawMosque(ctx, o) {
    const s = G.gs(o.D), by = G.gy(o.D), x = o.x, w = 11 * s, h = 7 * s;
    ctx.fillStyle = C('#e8decd', o.D); ctx.fillRect(x - w / 2, by - h, w, h);
    ctx.fillStyle = C('#cfc3ae', o.D); ctx.fillRect(x + w * 0.2, by - h, w * 0.3, h);
    ctx.fillStyle = C('#f1eadc', o.D);
    ctx.beginPath(); ctx.ellipse(x - w * 0.05, by - h, 3.6 * s, 4.2 * s, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = C('#d6ccb8', o.D);
    ctx.beginPath(); ctx.ellipse(x + 1.2 * s, by - h, 2.3 * s, 4.0 * s, 0, Math.PI * 1.5, 0); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = C('#5d4d3a', o.D);
      const ax = x - w * 0.38 + i * w * 0.3;
      ctx.beginPath(); ctx.ellipse(ax, by - h * 0.45, 0.6 * s, 0.9 * s, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(ax - 0.6 * s, by - h * 0.45, 1.2 * s, 1.4 * s);
      if (P.village > 0.01) { ctx.fillStyle = U.rgb([255, 214, 140], 0.85 * P.village); ctx.fillRect(ax - 0.6 * s, by - h * 0.45, 1.2 * s, 1.4 * s); }
    }
  }

  function drawDovecote(ctx, o) {
    const s = G.gs(o.D) * (o.small ? 0.8 : 1), by = G.gy(o.D), x = o.x;
    const H = 10 * s, bw = 3.2 * s, tw = 1.9 * s;
    ctx.fillStyle = C('#a88463', o.D);
    U.poly(ctx, [[x - bw, by], [x + bw, by], [x + tw, by - H], [x - tw, by - H]]);
    ctx.fill();
    ctx.fillStyle = C('#8b6a4c', o.D);
    U.poly(ctx, [[x + bw * 0.35, by], [x + bw, by], [x + tw, by - H], [x + tw * 0.35, by - H]]);
    ctx.fill();
    for (let row = 1; row < 9; row++) {
      const yy = by - (row / 9) * H, ww = U.lerp(bw, tw, row / 9);
      ctx.fillStyle = C('#3e2f22', o.D, 0.75);
      for (let i = -3; i <= 3; i++) { U.ell(ctx, x + (i / 3.6) * ww, yy, 0.22 * s, 0.17 * s); ctx.fill(); }
    }
    ctx.fillStyle = C('#e4dccb', o.D);
    ctx.fillRect(x - tw - 0.2 * s, by - H - 0.4 * s, tw * 2 + 0.4 * s, 0.4 * s);
    for (const dx of [-1.2, 0, 1.2]) {
      ctx.fillStyle = C('#b08c6a', o.D);
      ctx.beginPath(); ctx.ellipse(x + dx * s, by - H - 0.4 * s, 0.6 * s, 1.0 * s, 0, Math.PI, 0); ctx.fill();
    }
    if (!o.small) Land.dovecote = [x, by - H * 0.7];
  }

  function drawCorn(ctx, o) {
    const s = G.gs(o.D), by = G.gy(o.D), r = U.rng(o.seed), H = (2.2 + r() * 0.6) * s, W = 1.1 * s;
    ctx.fillStyle = C('#5d4a30', o.D, 0.35);
    U.ell(ctx, o.x, by, W * 1.2, 0.25 * s); ctx.fill();
    ctx.lineCap = 'round';
    const tones = ['#c9a46a', '#b08a52', '#dcc08a', '#9c7a48'];
    for (let i = 0; i < 70; i++) {
      const u = r() * 2 - 1;
      ctx.strokeStyle = C(tones[(r() * 4) | 0], o.D, 0.9);
      ctx.lineWidth = Math.max(0.6, 0.07 * s);
      ctx.beginPath();
      ctx.moveTo(o.x + u * W * (0.9 + r() * 0.3), by);
      ctx.quadraticCurveTo(o.x + u * W * 0.35, by - H * 0.6, o.x + u * 0.25 * s + (r() - 0.5) * 0.5 * s, by - H * (0.9 + r() * 0.15));
      ctx.stroke();
    }
  }

  function reeds(ctx, off, r, dMax) {
    ctx.lineCap = 'round';
    for (const D of Ds) {
      if (D > dMax) break;
      const s = G.gs(D);
      const [x, y] = Land.along(D, off);
      if (x < XL || x > XR) continue;
      const n = D < 60 ? 3 : 1;
      for (let k = 0; k < n; k++) {
        if (r() < 0.3) continue;
        const xx = x + (r() - 0.5) * 1.6 * s, h = (0.8 + r() * 1.3) * s;
        ctx.strokeStyle = C(r() < 0.5 ? '#4b7834' : '#6a8f43', D, 0.9);
        ctx.lineWidth = Math.max(0.6, 0.07 * s);
        ctx.beginPath(); ctx.moveTo(xx, y); ctx.quadraticCurveTo(xx + (r() - 0.5) * 0.3 * s, y - h * 0.6, xx + (r() - 0.5) * 0.6 * s, y - h); ctx.stroke();
      }
    }
  }

  function canal(ctx, r) {
    // banks (a strip of darker grass), then the water, then the dirt path
    ctx.fillStyle = C('#3f6a2c', 60);
    U.poly(ctx, band(-CW / 2 - 1.3, CW / 2 + 1.1)); ctx.fill();
    const water = band(-CW / 2, CW / 2);
    const wg = ctx.createLinearGradient(0, HZ, 0, 820);
    const sky1 = U.mix(P.hor, P.mid, 0.3), sky2 = U.mix(P.mid, P.top, 0.5);
    wg.addColorStop(0, U.rgb(U.mix(sky1, [60, 80, 70], 0.2)));
    wg.addColorStop(0.25, U.rgb(U.mix(sky1, [40, 70, 75], 0.3)));
    wg.addColorStop(1, U.rgb(U.mix(sky2, [25, 50, 60], 0.45)));
    ctx.fillStyle = wg;
    U.poly(ctx, water); ctx.fill();
    ctx.save();
    U.poly(ctx, water); ctx.clip();
    // soft bank reflections along both edges
    for (const side of [-1, 1]) {
      ctx.strokeStyle = U.rgb(Land.oc('#2f4d26', 80), 0.35);
      ctx.lineWidth = 1;
      for (const D of Ds) {
        if (D > 500) break;
        const s = G.gs(D), [x, y] = Land.along(D, side * (CW / 2 - 0.4));
        ctx.fillStyle = U.rgb(Land.oc('#2f4d26', D), 0.25);
        ctx.fillRect(x - 0.6 * s, y - 0.05 * s, 1.2 * s, 0.35 * s);
      }
    }
    // sun or moon glitter where the canal crosses below them
    const glow = (gx, col, a) => {
      for (const D of Ds) {
        const [x0] = Land.along(D, -CW / 2), [x1] = Land.along(D, CW / 2), y = G.gy(D);
        if (gx < x0 - 30 || gx > x1 + 30 || D > 900) continue;
        const s = G.gs(D), n = Math.max(1, (s * 0.6) | 0);
        for (let k = 0; k < n; k++) {
          const xx = gx + (r() - 0.5) * (10 + s * 1.5), w = 3 + r() * (4 + s * 0.6);
          ctx.fillStyle = U.rgb(col, a * (0.4 + r() * 0.6));
          ctx.fillRect(xx - w / 2, y + r() * 1.5, w, Math.max(0.8, s * 0.04));
        }
      }
    };
    if (P.moon.alpha > 0.05) glow(P.moon.x, [225, 232, 255], 0.5 * P.moon.alpha);
    if (P.sun.vis || P.golden > 0.1) glow(P.sun.x, U.mix(P.sun.col, [255, 255, 255], 0.3), 0.55 * Math.max(P.golden, P.sun.vis ? 0.6 : 0));
    ctx.restore();
    // path on the right bank, with wheel ruts
    const path = band(CW / 2 + PATH_OFF, CW / 2 + PATH_OFF + PATH_W);
    ctx.fillStyle = C('#c4a77e', 70);
    U.poly(ctx, path); ctx.fill();
    ctx.save(); U.poly(ctx, path); ctx.clip();
    for (const f of [0.3, 0.7]) {
      ctx.strokeStyle = C('#a3865f', 60, 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      Ds.forEach((D, i) => { const [x, y] = Land.along(D, CW / 2 + PATH_OFF + PATH_W * f); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    }
    ctx.restore();
  }

  Land.bake = function (ctx) {
    const r = U.rng(1234);
    // limestone hills on the horizon
    ctx.fillStyle = C('#c9a07a', 5500);
    ctx.beginPath();
    ctx.moveTo(XL, HZ + 3);
    for (let x = XL; x <= XR; x += 5) {
      const plateau = U.smooth(-0.15, 0.25, U.fbm(x * 0.005, 3));
      ctx.lineTo(x, HZ + 1 - (3 + plateau * 15 + U.noise(x * 0.06, 5) * 1.1));
    }
    ctx.lineTo(XR, HZ + 3);
    ctx.closePath();
    ctx.fill();

    // ground
    const gg = ctx.createLinearGradient(0, HZ + 1, 0, 820);
    for (const [y, c] of [[HZ + 1, '#7c9a4f'], [HZ + 6, '#6f9445'], [HZ + 30, '#689b3e'], [HZ + 80, '#5e9638'], [HZ + 160, '#5a8f35'], [820, '#557f33']]) {
      gg.addColorStop((y - HZ - 1) / (820 - HZ - 1), C(c, (1226 * 6.1) / Math.max(0.5, y - HZ)));
    }
    ctx.fillStyle = gg;
    ctx.fillRect(XL, HZ + 1, XR - XL, 820 - HZ);

    // far tree line
    for (let x = XL; x < XR; x += 2 + r() * 6) {
      const D = 900 + r() * 1400;
      const s = G.gs(D), by = G.gy(D);
      ctx.fillStyle = C('#355230', D);
      ctx.strokeStyle = C('#355230', D);
      if (r() < 0.55) {
        const h = (11 + r() * 7) * s;
        ctx.lineWidth = Math.max(0.6, 0.4 * s);
        ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + (r() - 0.5) * 2, by - h); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI + (i / 5) * Math.PI + (r() - 0.5) * 0.4;
          ctx.beginPath(); ctx.moveTo(x, by - h);
          ctx.quadraticCurveTo(x + Math.cos(a) * 2.5 * s, by - h - 1.5 * s, x + Math.cos(a) * 4 * s, by - h + 1.5 * s);
          ctx.stroke();
        }
      } else {
        U.ell(ctx, x, by - 3 * s, (3 + r() * 3) * s, (2.5 + r() * 2) * s); ctx.fill();
      }
    }

    for (const p of patches) drawPatch(ctx, p);
    canal(ctx, r);
    reeds(ctx, -CW / 2 - 0.2, r, 260);
    reeds(ctx, CW / 2 + 0.3, r, 260);

    for (const o of verticals) {
      if (o.kind === 'house') drawHouse(ctx, o);
      else if (o.kind === 'minaret') drawMinaret(ctx, o);
      else if (o.kind === 'mosque') drawMosque(ctx, o);
      else if (o.kind === 'dovecote') drawDovecote(ctx, o);
      else if (o.kind === 'palm') Land.palm(ctx, o.x, o.D, o.h, o.seed);
      else if (o.kind === 'tree') tree(ctx, o.x, o.D, o.h, o.seed);
      else if (o.kind === 'banana') banana(ctx, o.x, o.D, o.seed);
      else if (o.kind === 'corn') drawCorn(ctx, o);
      else if (o.kind === 'oven') drawOven(ctx, o);
    }
    U.applyTexture(ctx, Land.tex || (Land.tex = U.paintTexture(640, 13)), 0.65);
  };

  Land.ovens = [];
  function drawOven(ctx, o) {
    const s = G.gs(o.D), by = G.gy(o.D), x = o.x;
    ctx.fillStyle = C('#203018', o.D, 0.3); U.ell(ctx, x, by, 1.5 * s, 0.25 * s); ctx.fill();
    ctx.fillStyle = C('#9a6a45', o.D);
    ctx.beginPath(); ctx.moveTo(x - 1.2 * s, by); ctx.quadraticCurveTo(x - 1.25 * s, by - 1.5 * s, x, by - 1.55 * s); ctx.quadraticCurveTo(x + 1.25 * s, by - 1.5 * s, x + 1.2 * s, by); ctx.fill();
    ctx.fillStyle = C('#7f5537', o.D);
    ctx.beginPath(); ctx.moveTo(x + 0.3 * s, by); ctx.quadraticCurveTo(x + 0.9 * s, by - 1.3 * s, x + 0.1 * s, by - 1.55 * s); ctx.quadraticCurveTo(x + 1.25 * s, by - 1.5 * s, x + 1.2 * s, by); ctx.fill();
    // the glowing mouth
    const glow = U.mix([255, 150, 60], [255, 200, 110], 0.3);
    ctx.fillStyle = U.rgb(U.mix(Land.oc('#2a1a10', o.D), glow, 0.35 + 0.5 * (1 - P.day * 0.7)));
    ctx.beginPath(); ctx.moveTo(x - 0.35 * s, by - 0.05 * s); ctx.lineTo(x - 0.35 * s, by - 0.4 * s); ctx.quadraticCurveTo(x, by - 0.75 * s, x + 0.35 * s, by - 0.4 * s); ctx.lineTo(x + 0.35 * s, by - 0.05 * s); ctx.fill();
    if (!Land.ovens.some((v) => v.x === x)) Land.ovens.push({ x, D: o.D });
  }
})();
