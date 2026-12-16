/* The roof terrace: the rooftop room's wall (clock, shelf, weather frame),
   the railing, a wooden pergola with a grapevine, the tiled floor and rug, a
   rattan chair and the tea table, and the turntable table. Drawn once unlit in
   an inked, illustrated style, then lit per hour with a light map (multiply)
   and a glow pass (additive). */
(function () {
  'use strict';
  const { U, G } = WP;
  const T = (WP.Terrace = {});
  const rp = G.rp, tp = G.tp, ts = G.ts, PZ = G.PZ, F = 1226;
  const INK = [48, 28, 16];
  const ink = (ctx, w = 2, a = 0.85) => U.ink(ctx, w * 0.9, a * 0.78, INK);

  /** Ellipse of a horizontal circle on the turntable table. */
  const hEll = (T.hEll = (cx, y, cz, R) => {
    const a = tp(cx, y, cz - R), b = tp(cx, y, cz + R);
    return { x: tp(cx, y, cz)[0], y: (a[1] + b[1]) / 2, rx: R * ts(cz), ry: (a[1] - b[1]) / 2 };
  });
  /** Ellipse of a horizontal circle on the terrace. */
  const rEll = (T.rEll = (X, Y, Z, R) => {
    const a = rp(X, Y, Z - R), b = rp(X, Y, Z + R);
    return { x: rp(X, Y, Z)[0], y: (a[1] + b[1]) / 2, rx: (R * F) / Z, ry: Math.abs(a[1] - b[1]) / 2 };
  });
  function cylE(ctx, b, t, cols, topCol, outline) {
    const g = ctx.createLinearGradient(b.x - b.rx, 0, b.x + b.rx, 0);
    g.addColorStop(0, cols[2]); g.addColorStop(0.3, cols[1]); g.addColorStop(0.55, cols[0]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx, Math.max(0.1, b.ry), 0, 0, Math.PI);
    ctx.lineTo(t.x - t.rx, t.y);
    ctx.ellipse(t.x, t.y, t.rx, Math.max(0.1, t.ry), 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    if (outline) ink(ctx, outline, 0.7);
    ctx.fillStyle = topCol || cols[1];
    U.ell(ctx, t.x, t.y, t.rx, t.ry);
    ctx.fill();
    if (outline) ink(ctx, outline * 0.8, 0.6);
    return t;
  }
  const cylT = (ctx, cx, cz, R, y0, y1, cols, topCol, o) => cylE(ctx, hEll(cx, y0, cz, R), hEll(cx, y1, cz, R), cols, topCol, o);
  const cylR = (ctx, X, Z, R, y0, y1, cols, topCol, o) => cylE(ctx, rEll(X, y0, Z, R), rEll(X, y1, Z, R), cols, topCol, o);

  // 2D value noise for plaster, dapples and leaves
  const h2 = (i, j, s) => {
    let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function vn(x, y, s = 0) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  const fbm2 = (T.fbm2 = (x, y, s = 0) => vn(x, y, s) * 0.58 + vn(x * 2.13 + 5.1, y * 2.13 + 3.7, s + 1) * 0.28 + vn(x * 4.37 + 1.3, y * 4.37 + 7.9, s + 2) * 0.14);

  // ---------------- layout ----------------
  const XW = 1.0; // the rooftop room starts here (its front wall is at Z = PZ)
  T.wallX = rp(XW, 0, PZ)[0];
  T.floorY = rp(0, 0, PZ)[1];
  T.railTop = rp(0, 1.0, PZ)[1];
  const BEAM = { y0: 3.2, y1: 3.38 };
  T.beamY = rp(0, BEAM.y0, PZ)[1];
  const POST = { X: -3.0, Z: 5.45, w: 0.16 };
  T.post = POST;
  const RAFTERS = [-4.4, -2.8, -1.2, 0.4, 2.0, 3.6];
  T.clock = { x: 1322, y: 250, r: 38 };
  T.lanternAnchor = [1232, 128];
  const FRAME_SIZES = { S: [300, 182], M: [340, 208], L: [372, 232], XL: [420, 262] };
  T.FRAME_C = [1630, 296];
  /** Inner (picture) rectangle of the weather frame, in virtual px. */
  T.frameRect = (size) => {
    const [w, h] = FRAME_SIZES[size] || FRAME_SIZES.L;
    return { x: T.FRAME_C[0] - w / 2, y: T.FRAME_C[1] - h / 2, w, h };
  };

  // ---------------- the rooftop room's wall ----------------
  function wall(ctx, r) {
    const xL = T.wallX;
    // side face, going back from the corner
    const side = [rp(XW, 4.2, PZ), rp(XW, 4.2, 6.6), rp(XW, 0, 6.6), rp(XW, 0, PZ)];
    ctx.fillStyle = '#c9b796'; U.poly(ctx, side); ctx.fill();
    ink(ctx, 2);
    const front = [[xL, 60], [1990, 60], [1990, T.floorY], [xL, T.floorY]];
    const g = ctx.createLinearGradient(0, 60, 0, T.floorY);
    g.addColorStop(0, '#eadcc0'); g.addColorStop(0.6, '#e6d6b8'); g.addColorStop(1, '#d9c6a4');
    ctx.fillStyle = g; U.poly(ctx, front); ctx.fill();
    ctx.save(); U.poly(ctx, front); ctx.clip();
    // plaster mottling
    for (let i = 0; i < 70; i++) {
      const x = xL + r() * (1990 - xL), y = 60 + r() * (T.floorY - 60);
      U.radial(ctx, x, y, 30 + r() * 90, r() < 0.5 ? [200, 180, 145] : [250, 242, 225], 0.18);
    }
    // a faded teal band near the floor
    const dado = rp(0, 0.85, PZ)[1];
    ctx.fillStyle = 'rgba(96,140,132,0.55)'; ctx.fillRect(xL, dado, 1990 - xL, T.floorY - dado);
    ctx.fillStyle = 'rgba(70,110,104,0.6)'; ctx.fillRect(xL, dado - 4, 1990 - xL, 4);
    // hairline cracks
    ctx.strokeStyle = 'rgba(110,85,60,0.45)'; ctx.lineWidth = 1.1;
    for (const [x0, y0, n] of [[1210, 560, 7], [1880, 200, 6], [1530, 640, 5]]) {
      let x = x0, y = y0;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 0; i < n; i++) { x += (r() - 0.4) * 22; y += 8 + r() * 14; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(xL, 60); ctx.lineTo(xL, T.floorY); ink(ctx, 2.5);
    // ledger beam that carries the pergola on this side
    const a = rp(XW, BEAM.y1, PZ), b = rp(XW, BEAM.y0, PZ);
    beamRect(ctx, side[0][0] - 4, a[1], 1990, b[1], r);
  }
  function beamRect(ctx, x0, y0, x1, y1, r) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#6b4429'); g.addColorStop(0.5, '#5a3820'); g.addColorStop(1, '#43291a');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      const y = y0 + r() * (y1 - y0);
      ctx.strokeStyle = r() < 0.5 ? 'rgba(40,22,10,0.45)' : 'rgba(150,100,60,0.35)';
      ctx.beginPath(); ctx.moveTo(x0, y);
      for (let x = x0; x <= x1; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 1.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ink(ctx, 2.4);
  }

  function clockFace(ctx) {
    const c = T.clock;
    ctx.fillStyle = 'rgba(60,40,20,0.25)'; U.ell(ctx, c.x + 4, c.y + 6, c.r + 4, c.r + 4); ctx.fill();
    ctx.fillStyle = '#6e4626'; U.ell(ctx, c.x, c.y, c.r + 5, c.r + 5); ctx.fill(); ink(ctx, 2.2);
    ctx.fillStyle = '#f5ecd6'; U.ell(ctx, c.x, c.y, c.r, c.r); ctx.fill(); ink(ctx, 1.4, 0.6);
    ctx.strokeStyle = '#3a2a1e';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
      ctx.lineWidth = big ? 2 : 0.8;
      const r0 = c.r * (big ? 0.8 : 0.88);
      ctx.beginPath(); ctx.moveTo(c.x + Math.sin(a) * r0, c.y - Math.cos(a) * r0); ctx.lineTo(c.x + Math.sin(a) * c.r * 0.94, c.y - Math.cos(a) * c.r * 0.94); ctx.stroke();
    }
    ctx.fillStyle = '#3a2a1e'; ctx.font = '600 9px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [n, a] of [['12', 0], ['3', 1.5708], ['6', 3.1416], ['9', 4.7124]]) ctx.fillText(n, c.x + Math.sin(a) * c.r * 0.64, c.y - Math.cos(a) * c.r * 0.64 + 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(c.x - c.r * 0.3, c.y - c.r * 0.4, c.r * 0.5, c.r * 0.22, -0.5, 0, Math.PI * 2); ctx.fill();
  }

  const BOOKS = ['#7b2e2a', '#2f4b6e', '#c79a3e', '#4f6b3a', '#d9cdb0', '#8a4b2a', '#33524f', '#a8432f', '#5e3d5c', '#e2d6bb', '#6c7d3e', '#284060', '#b5793a'];
  function shelf(ctx, r) {
    const x0 = 1205, x1 = 1408, y = 476;
    for (const bx of [x0 + 26, x1 - 26]) {
      ctx.fillStyle = '#5a3820';
      U.poly(ctx, [[bx - 5, y + 10], [bx + 5, y + 10], [bx + 5, y + 46], [bx - 5, y + 18]]); ctx.fill(); ink(ctx, 1.6);
    }
    let x = x0 + 8;
    while (x < x1 - 70) {
      const w = 9 + r() * 8, h = 46 + r() * 26, col = BOOKS[(r() * BOOKS.length) | 0];
      const lean = x > x1 - 110 && r() < 0.5 ? 0.12 : 0;
      ctx.save(); ctx.translate(x, y); ctx.rotate(lean);
      ctx.fillStyle = col; ctx.fillRect(0, -h, w, h);
      ctx.fillStyle = 'rgba(255,240,200,0.45)'; ctx.fillRect(1.5, -h + 8, w - 3, 2); ctx.fillRect(1.5, -12, w - 3, 2);
      ctx.beginPath(); ctx.rect(0, -h, w, h); ink(ctx, 1.4);
      ctx.restore();
      x += w + 0.5;
    }
    // a little stack lying flat and a brass coffee pot
    let sy = y;
    for (let i = 0; i < 3; i++) {
      const w = 44 - i * 4, h = 8;
      ctx.fillStyle = BOOKS[(i * 5 + 2) % BOOKS.length]; ctx.fillRect(x1 - 66 + i * 2, sy - h, w, h);
      ctx.beginPath(); ctx.rect(x1 - 66 + i * 2, sy - h, w, h); ink(ctx, 1.2);
      sy -= h;
    }
    const px = x1 - 45, py = sy;
    ctx.fillStyle = '#c9963c';
    ctx.beginPath(); ctx.moveTo(px - 9, py); ctx.quadraticCurveTo(px - 12, py - 14, px - 5, py - 22); ctx.lineTo(px + 5, py - 22); ctx.quadraticCurveTo(px + 12, py - 14, px + 9, py); ctx.closePath(); ctx.fill(); ink(ctx, 1.4);
    ctx.beginPath(); ctx.moveTo(px - 7, py - 16); ctx.quadraticCurveTo(px - 22, py - 22, px - 24, py - 32); ink(ctx, 2.6, 0.9);
    ctx.fillStyle = '#e0b85a'; U.ell(ctx, px, py - 25, 6, 4); ctx.fill(); ink(ctx, 1.2);
    // plank
    ctx.fillStyle = '#7a4c2c'; ctx.fillRect(x0, y, x1 - x0, 10);
    ctx.fillStyle = '#9b6a42'; ctx.fillRect(x0, y, x1 - x0, 3);
    ctx.beginPath(); ctx.rect(x0, y, x1 - x0, 10); ink(ctx, 2);
    // trailing pothos from a small pot at the left end
    const pot = [x0 + 18, y];
    ctx.fillStyle = '#b8643c';
    U.poly(ctx, [[pot[0] - 13, pot[1] - 24], [pot[0] + 13, pot[1] - 24], [pot[0] + 10, pot[1]], [pot[0] - 10, pot[1]]]); ctx.fill(); ink(ctx, 1.5);
    const vines = [[pot[0] - 6, 130, -8], [pot[0] + 2, 95, 6], [pot[0] + 8, 60, 12]];
    for (const [vx, len, dx] of vines) {
      ctx.strokeStyle = '#3f6a2c'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(vx, pot[1] - 18);
      ctx.bezierCurveTo(vx + dx * 2, pot[1] + 10, vx + dx, pot[1] + len * 0.6, vx + dx * 1.6, pot[1] + len);
      ctx.stroke();
      for (let i = 0; i < len / 13; i++) {
        const u = i / (len / 13);
        const lx = vx + dx * (u * 1.6) + Math.sin(i * 2.1) * 6, ly = pot[1] - 10 + u * (len + 14);
        ctx.fillStyle = i % 2 ? '#4f8a3a' : '#3d7330';
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.sin(i * 1.7) * 0.8);
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(7, -2, 0, 7); ctx.quadraticCurveTo(-7, -2, 0, -6); ctx.fill(); ink(ctx, 1, 0.7);
        ctx.restore();
      }
    }
  }

  function LandFrond(ctx, x0, y0, dx, up, L, w, droop) { WP.Land.frond(ctx, x0, y0, dx, up, L, w, droop); }
  function weatherFrame(ctx, opts) {
    const r = U.rng(77);
    if (!opts.frame) return;
    const f = T.frameRect(opts.frameSize), m = 20;
    // shadow and nail
    ctx.fillStyle = 'rgba(50,30,15,0.28)'; ctx.fillRect(f.x - m + 6, f.y - m + 8, f.w + 2 * m, f.h + 2 * m);
    ctx.fillStyle = '#3a2a1e'; U.ell(ctx, f.x + f.w / 2, f.y - m - 10, 3, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(60,45,30,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(f.x + 30, f.y - m + 2); ctx.lineTo(f.x + f.w / 2, f.y - m - 10); ctx.lineTo(f.x + f.w - 30, f.y - m + 2); ctx.stroke();
    // moulding: four bevelled sides
    const o = [f.x - m, f.y - m, f.x + f.w + m, f.y + f.h + m], i = [f.x, f.y, f.x + f.w, f.y + f.h];
    const side = (pts, col) => { ctx.fillStyle = col; U.poly(ctx, pts); ctx.fill(); };
    side([[o[0], o[1]], [o[2], o[1]], [i[2], i[1]], [i[0], i[1]]], '#8a5a34');
    side([[o[0], o[1]], [i[0], i[1]], [i[0], i[3]], [o[0], o[3]]], '#7a4c2c');
    side([[o[2], o[1]], [o[2], o[3]], [i[2], i[3]], [i[2], i[1]]], '#5a361e');
    side([[o[0], o[3]], [i[0], i[3]], [i[2], i[3]], [o[2], o[3]]], '#4a2c18');
    ctx.strokeStyle = 'rgba(255,215,160,0.35)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(f.x - m + 6, f.y - m + 6, f.w + 2 * m - 12, f.h + 2 * m - 12);
    ctx.beginPath(); ctx.rect(o[0], o[1], o[2] - o[0], o[3] - o[1]); ink(ctx, 2.2);
    ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(i[0], i[1]); ctx.moveTo(o[2], o[1]); ctx.lineTo(i[2], i[1]); ctx.moveTo(o[0], o[3]); ctx.lineTo(i[0], i[3]); ctx.moveTo(o[2], o[3]); ctx.lineTo(i[2], i[3]); ink(ctx, 1.2, 0.6);
    // the picture area, kept plain so the weather widget reads on it
    const dark = opts.frameStyle !== 'light';
    const g = ctx.createRadialGradient(f.x + f.w / 2, f.y + f.h / 2, 10, f.x + f.w / 2, f.y + f.h / 2, Math.max(f.w, f.h) * 0.7);
    if (dark) { g.addColorStop(0, '#2a3532'); g.addColorStop(1, '#18201e'); }
    else { g.addColorStop(0, '#efe5cf'); g.addColorStop(1, '#ddcfb2'); }
    ctx.fillStyle = g; ctx.fillRect(i[0], i[1], f.w, f.h);
    ctx.fillStyle = dark ? 'rgba(0,0,0,0.35)' : 'rgba(90,60,30,0.18)';
    ctx.fillRect(i[0], i[1], f.w, 5); ctx.fillRect(i[0], i[1], 4, f.h);
    if (opts.app) {
      // outside the desktop there is no weather widget: hang a little painting of the Nile instead
      ctx.save(); ctx.beginPath(); ctx.rect(i[0], i[1], f.w, f.h); ctx.clip();
      const hz = i[1] + f.h * 0.6, sky = ctx.createLinearGradient(0, i[1], 0, hz);
      sky.addColorStop(0, '#3b4f86'); sky.addColorStop(0.55, '#d98a6a'); sky.addColorStop(1, '#f6c27a');
      ctx.fillStyle = sky; ctx.fillRect(i[0], i[1], f.w, f.h);
      U.radial(ctx, i[0] + f.w * 0.62, hz - f.h * 0.08, f.h * 0.5, [255, 220, 150], 0.6);
      ctx.fillStyle = '#ffe2a6'; U.ell(ctx, i[0] + f.w * 0.62, hz - f.h * 0.08, f.h * 0.07, f.h * 0.07); ctx.fill();
      const wg = ctx.createLinearGradient(0, hz, 0, i[1] + f.h);
      wg.addColorStop(0, '#e9a873'); wg.addColorStop(1, '#5a6f8a');
      ctx.fillStyle = wg; ctx.fillRect(i[0], hz, f.w, f.h);
      ctx.fillStyle = 'rgba(255,230,180,0.6)';
      for (let k = 0; k < 14; k++) ctx.fillRect(i[0] + f.w * 0.62 - 20 + r() * 40, hz + 6 + k * 5, 8 + r() * 16, 1.5);
      ctx.fillStyle = '#2e3a2a';
      ctx.beginPath(); ctx.moveTo(i[0], hz + 2); for (let x = 0; x <= f.w; x += 12) ctx.lineTo(i[0] + x, hz - 4 - Math.abs(Math.sin(x * 0.07)) * 6); ctx.lineTo(i[0] + f.w, hz + 2); ctx.fill();
      for (const [px, h] of [[0.12, 0.42], [0.2, 0.34], [0.86, 0.46]]) {
        const bx = i[0] + f.w * px, by = hz, H = f.h * h;
        ctx.strokeStyle = '#2a2a22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 6, by - H * 0.5, bx + 4, by - H); ctx.stroke();
        ctx.fillStyle = '#2a3326';
        for (let k = 0; k < 9; k++) LandFrond(ctx, bx + 4, by - H, Math.cos(k * 0.7), 0.3 - (k % 3) * 0.25, H * 0.4, 3, 0.5);
      }
      const fx = i[0] + f.w * 0.4, fy = hz + f.h * 0.14;
      ctx.fillStyle = '#2a2020'; ctx.beginPath(); ctx.moveTo(fx - 26, fy); ctx.quadraticCurveTo(fx, fy + 10, fx + 30, fy - 3); ctx.lineTo(fx - 26, fy); ctx.fill();
      ctx.fillStyle = '#f2e6d0'; ctx.beginPath(); ctx.moveTo(fx + 22, fy - 4); ctx.lineTo(fx - 18, fy - f.h * 0.34); ctx.quadraticCurveTo(fx - 24, fy - f.h * 0.15, fx - 14, fy - 4); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.rect(i[0], i[1], f.w, f.h); ink(ctx, 1.6);
    T.frameOuter = { x: o[0], y: o[1], w: o[2] - o[0], h: o[3] - o[1] };
  }

  // ---------------- railing, post, pergola ----------------
const BRICK = ['#a8573a', '#b5623f', '#9a4e34', '#bf6c48', '#a45a3e', '#8f4a30', '#b86a4a'];
  /** Brick courses filling a rectangle (use inside a clip). */
  function bricks(ctx, x0, y0, x1, y1, bh, bw, r) {
    ctx.fillStyle = '#8a6a52'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    let row = 0;
    for (let y = y0; y < y1; y += bh, row++) {
      for (let x = x0 - (row % 2) * bw * 0.5; x < x1; x += bw) {
        ctx.fillStyle = BRICK[(r() * BRICK.length) | 0];
        ctx.fillRect(x + 1.2, y + 1.2, bw - 2.4, bh - 2.4);
        ctx.fillStyle = 'rgba(255,215,175,0.16)'; ctx.fillRect(x + 1.2, y + 1.2, bw - 2.4, 1.6);
        ctx.fillStyle = 'rgba(50,20,8,0.18)'; ctx.fillRect(x + 1.2, y + bh - 3, bw - 2.4, 1.8);
        if (r() < 0.3) { ctx.fillStyle = 'rgba(60,30,15,0.25)'; U.ell(ctx, x + r() * bw, y + r() * bh, 2 + r() * 3, 1 + r() * 2); ctx.fill(); }
      }
    }
  }
  /** A hairline crack wandering from (x, y), down (dir 1) or up (dir -1). */
  function crack(ctx, r, x, y, n, dir = 1) {
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      x += (r() - 0.5) * 16; y += (5 + r() * 12) * dir;
      ctx.lineTo(x, y);
      if (r() < 0.25) { ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 22, y + (6 + r() * 10) * dir); ctx.moveTo(x, y); }
    }
    ctx.stroke();
  }

  function parapet(ctx, r) {
    const xR = T.wallX, yb = T.floorY, y0 = rp(0, 0.9, PZ)[1];
    // whitewashed plaster face
    const g = ctx.createLinearGradient(0, y0, 0, yb);
    g.addColorStop(0, '#efe6d3'); g.addColorStop(0.65, '#e4d7be'); g.addColorStop(1, '#cdb895');
    ctx.fillStyle = g; ctx.fillRect(-40, y0, xR + 40, yb - y0);
    ctx.save(); ctx.beginPath(); ctx.rect(-40, y0, xR + 40, yb - y0); ctx.clip();
    for (let i = 0; i < 110; i++) U.radial(ctx, -40 + r() * (xR + 40), y0 + r() * (yb - y0), 12 + r() * 55, r() < 0.55 ? [175, 152, 118] : [255, 251, 240], 0.12 + r() * 0.12);
    for (let i = 0; i < 9; i++) {
      // rain stains running down from the coping, soft and uneven
      const x = r() * xR, w = 14 + r() * 50, h = 30 + r() * (yb - y0) * 0.7;
      ctx.save(); ctx.beginPath();
      ctx.moveTo(x, y0); ctx.lineTo(x + w, y0);
      ctx.quadraticCurveTo(x + w * (0.6 + r() * 0.3), y0 + h * 0.6, x + w * 0.5 + (r() - 0.5) * w * 0.4, y0 + h);
      ctx.quadraticCurveTo(x + w * (0.1 + r() * 0.3), y0 + h * 0.5, x, y0);
      const sg = ctx.createLinearGradient(0, y0, 0, y0 + h);
      sg.addColorStop(0, 'rgba(115,95,70,0.2)'); sg.addColorStop(1, 'rgba(115,95,70,0)');
      ctx.fillStyle = sg; ctx.fill(); ctx.restore();
    }
    const dg = ctx.createLinearGradient(0, yb - 46, 0, yb);
    dg.addColorStop(0, 'rgba(105,80,55,0)'); dg.addColorStop(1, 'rgba(105,80,55,0.38)');
    ctx.fillStyle = dg; ctx.fillRect(-40, yb - 46, xR + 40, 46);
    // where the plaster has fallen away, the bricks show
    for (const [cx, cy, w, h] of [[150, yb - 40, 200, 74], [372, yb - 58, 92, 62], [900, yb - 34, 170, 62], [760, y0 + 44, 74, 40]]) {
      const pts = [];
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, rr = 0.72 + r() * 0.32; pts.push([cx + Math.cos(a) * (w / 2) * rr, cy + Math.sin(a) * (h / 2) * rr]); }
      ctx.save(); U.poly(ctx, pts); ctx.clip();
      bricks(ctx, cx - w, cy - h, cx + w, cy + h, 13, 36, r);
      const sh = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
      sh.addColorStop(0, 'rgba(40,20,10,0.35)'); sh.addColorStop(0.35, 'rgba(40,20,10,0)');
      ctx.fillStyle = sh; ctx.fillRect(cx - w, cy - h, 2 * w, 2 * h);
      ctx.restore();
      U.poly(ctx, pts); ctx.strokeStyle = 'rgba(80,55,38,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.translate(-1.2, -1.6); U.poly(ctx, pts); ctx.strokeStyle = 'rgba(255,250,238,0.75)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    }
    ctx.strokeStyle = 'rgba(95,70,50,0.55)'; ctx.lineWidth = 1.1;
    for (const [x, n] of [[40, 6], [300, 4], [600, 7], [800, 5], [1000, 6], [1150, 3]]) crack(ctx, r, x, y0 + 3, n);
    for (const [x, n] of [[230, 3], [660, 4], [980, 3]]) crack(ctx, r, x, yb - 2, n, -1);
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-40, yb); ctx.lineTo(xR, yb); ink(ctx, 1.6, 0.55);
    coping(ctx, r);
  }
  /** Bricks laid across the top of the parapet; we look down on them a little. */
  function coping(ctx, r) {
    const xR = T.wallX;
    const band = [rp(-4.9, 1.0, PZ), rp(XW, 1.0, PZ), rp(XW, 0.9, PZ), rp(-4.9, 0.9, PZ)];
    const topB = [rp(-4.9, 1.0, PZ + 0.32), rp(XW, 1.0, PZ + 0.32), rp(XW, 1.0, PZ - 0.02), rp(-4.9, 1.0, PZ - 0.02)];
    ctx.fillStyle = '#6e4a36'; U.poly(ctx, band); ctx.fill(); U.poly(ctx, topB); ctx.fill();
    for (let X = -4.9; X < XW - 0.03; X += 0.118) {
      const w = 0.104 + r() * 0.008, hj = (r() - 0.5) * 0.014, dz = (r() - 0.5) * 0.025;
      const Zf = PZ - 0.025 + dz, col = BRICK[(r() * BRICK.length) | 0];
      if (r() < 0.04) continue; // a missing brick
      const top = [rp(X, 1 + hj, Zf), rp(X + w, 1 + hj, Zf), rp(X + w, 1 + hj, PZ + 0.31), rp(X, 1 + hj, PZ + 0.31)];
      const front = [rp(X, 1 + hj, Zf), rp(X + w, 1 + hj, Zf), rp(X + w, 0.905, Zf), rp(X, 0.905, Zf)];
      ctx.fillStyle = U.rgb(U.mix(col, '#f0c8a0', 0.18)); U.poly(ctx, top); ctx.fill();
      ctx.fillStyle = col; U.poly(ctx, front); ctx.fill();
      if (r() < 0.35) { ctx.fillStyle = 'rgba(70,80,45,0.3)'; const p = rp(X + w * r(), 1 + hj, Zf + 0.1 + r() * 0.15); U.ell(ctx, p[0], p[1], 4 + r() * 6, 1.5 + r()); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,225,190,0.25)'; ctx.fillRect(front[0][0] + 1, front[0][1], front[1][0] - front[0][0] - 2, 1.5);
      U.poly(ctx, front); ctx.strokeStyle = 'rgba(70,35,20,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    }
    const y1 = rp(0, 0.9, PZ)[1];
    const sg = ctx.createLinearGradient(0, y1, 0, y1 + 10);
    sg.addColorStop(0, 'rgba(60,35,20,0.35)'); sg.addColorStop(1, 'rgba(60,35,20,0)');
    ctx.fillStyle = sg; ctx.fillRect(-40, y1, xR + 40, 10);
    ctx.beginPath(); ctx.moveTo(-40, topB[3][1]); ctx.lineTo(xR, topB[2][1]); ink(ctx, 1.6, 0.6);
  }

  /** A terracotta box of geraniums and daisies on the parapet. */
/** A screen of tall wooden planks on the left, standing on the parapet up to the beam. */
  const WOOD = ['#8a5a36', '#96643c', '#7d5030', '#a06c42', '#8f5e38', '#9a6a44'];
  function plankScreen(ctx, r) {
    const Z = PZ + 0.2, X0 = -5.2, X1 = POST.X - POST.w / 2 - 0.01, y0 = 1.0;
    // two rails behind the planks, seen through the gaps
    for (const h of [1.35, 2.55]) {
      const a = rp(X0, h + 0.07, Z + 0.04), b = rp(X1, h - 0.07, Z + 0.04);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    }
    for (let X = X0, i = 0; X < X1 - 0.02; X += 0.16, i++) {
      const xa = X, xb = Math.min(X + 0.135 + r() * 0.01, X1), top = 2.92 + r() * 0.16;
      const q = [rp(xa, top, Z), rp(xb, top, Z), rp(xb, y0, Z), rp(xa, y0, Z)];
      const col = WOOD[(r() * WOOD.length) | 0];
      const g = ctx.createLinearGradient(q[0][0], 0, q[1][0], 0);
      g.addColorStop(0, U.rgb(U.scale(U.col(col), 0.82))); g.addColorStop(0.45, U.rgb(U.scale(U.col(col), 1.08))); g.addColorStop(1, U.rgb(U.scale(U.col(col), 0.78)));
      ctx.fillStyle = g; U.poly(ctx, q); ctx.fill();
      ctx.save(); U.poly(ctx, q); ctx.clip();
      const w = q[1][0] - q[0][0];
      for (let k = 0; k < 5; k++) {
        const x0 = q[0][0] + w * (0.12 + r() * 0.76);
        ctx.strokeStyle = r() < 0.5 ? 'rgba(50,28,14,0.35)' : 'rgba(200,150,105,0.28)'; ctx.lineWidth = 0.8 + r() * 0.8;
        ctx.beginPath(); ctx.moveTo(x0, q[0][1]);
        for (let y = q[0][1]; y < q[3][1]; y += 24) ctx.lineTo(x0 + Math.sin(y * 0.03 + k + i) * 1.6, y);
        ctx.stroke();
      }
      if (r() < 0.45) { const ky = U.lerp(q[0][1], q[3][1], 0.2 + r() * 0.6), kx = q[0][0] + w * (0.3 + r() * 0.4); ctx.fillStyle = 'rgba(55,30,15,0.55)'; U.ell(ctx, kx, ky, 3, 4.5); ctx.fill(); ctx.strokeStyle = 'rgba(55,30,15,0.35)'; ctx.lineWidth = 1; U.ell(ctx, kx, ky, 5.5, 8); ctx.stroke(); }
      // weathering: greyer at the bottom where rain splashes
      const wg = ctx.createLinearGradient(0, q[3][1] - 90, 0, q[3][1]);
      wg.addColorStop(0, 'rgba(120,110,95,0)'); wg.addColorStop(1, 'rgba(120,110,95,0.3)');
      ctx.fillStyle = wg; ctx.fillRect(q[0][0], q[3][1] - 90, w, 90);
      ctx.restore();
      // nails on the rails
      ctx.fillStyle = '#2e2620';
      for (const h of [1.35, 2.55]) { const p = rp((xa + xb) / 2, h, Z); U.ell(ctx, p[0] - w * 0.2, p[1], 1.6, 1.6); ctx.fill(); U.ell(ctx, p[0] + w * 0.2, p[1], 1.6, 1.6); ctx.fill(); }
      U.poly(ctx, q); ink(ctx, 1.6, 0.75);
    }
    // hanging planters on the planks: trailing petunias and ivy
    for (const [X, h, potCol, cols] of [[-4.45, 2.2, '#3f7f9a', ['#b04aa8', '#d36bc6', '#8f3a8f']], [-3.95, 1.75, '#c9774a', ['#f4f0e6', '#f7d6e6', '#e8a0c0']], [-3.45, 2.35, '#e0b84a', ['#e0503a', '#f07a50', '#ffb060']]]) {
      const hook = rp(X, h + 0.28, Z - 0.03);
      ctx.strokeStyle = '#2e2620'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hook[0], hook[1], 4, Math.PI, Math.PI * 2.2); ctx.stroke();
      const pz = Z - 0.12;
      const rim = rp(X, h + 0.12, pz);
      ctx.strokeStyle = '#3a2e24'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hook[0], hook[1] + 3); ctx.lineTo(rim[0] - 12, rim[1]); ctx.moveTo(hook[0], hook[1] + 3); ctx.lineTo(rim[0] + 12, rim[1]); ctx.stroke();
      // trailing stems first, then the pot, then the blooms on top
      for (let k = 0; k < 6; k++) {
        const sx = rim[0] + (k - 2.5) * 5, len = 30 + r() * 55;
        ctx.strokeStyle = '#3f6a2c'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(sx, rim[1]); ctx.quadraticCurveTo(sx + (r() - 0.5) * 20, rim[1] + len * 0.5, sx + (r() - 0.5) * 16, rim[1] + len); ctx.stroke();
        for (let j = 0; j < 4; j++) grapeLeaf(ctx, sx + (r() - 0.5) * 14, rim[1] + 10 + j * len / 4, 4 + r() * 2, r() * 6.28, LEAF[(r() * LEAF.length) | 0]);
      }
      cylR(ctx, X, pz, 0.09, h - 0.03, h + 0.12, [potCol, U.rgb(U.scale(U.col(potCol), 0.85)), U.rgb(U.scale(U.col(potCol), 0.6))], '#3e2818', 1.3);
      for (let k = 0; k < 14; k++) {
        const fx = rim[0] + (r() - 0.5) * 46, fy = rim[1] - 6 + r() * 38, c = cols[(r() * cols.length) | 0];
        ctx.fillStyle = c;
        for (let p = 0; p < 5; p++) { const a = (p / 5) * 6.283; U.ell(ctx, fx + Math.cos(a) * 3, fy + Math.sin(a) * 2.6, 2.6, 2.2); ctx.fill(); }
        ctx.fillStyle = '#f6e08a'; U.ell(ctx, fx, fy, 1.2, 1.1); ctx.fill();
      }
    }
  }

  /** Potted plants along the foot of the parapet. */
  function floorPots(ctx, r) {
    const Z = PZ - 0.25;
    // a lemon tree
    (() => {
      const X = -2.62;
      cylR(ctx, X, Z, 0.17, 0, 0.36, ['#c9774a', '#b0603a', '#7a3c22'], '#3e2818', 1.6);
      const base = rp(X, 0.36, Z), top = rp(X, 1.12, Z);
      ctx.strokeStyle = '#5a3e26'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.quadraticCurveTo(base[0] + 6, (base[1] + top[1]) / 2, top[0], top[1] + 20); ctx.stroke();
      for (let i = 0; i < 46; i++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 62;
        grapeLeaf(ctx, top[0] + Math.cos(a) * d, top[1] + Math.sin(a) * d * 0.62, 6 + r() * 3, r() * 6.28, ['#2f6a2c', '#3f7f35', '#4c8f3c', '#5a9946'][(r() * 4) | 0]);
      }
      for (let i = 0; i < 9; i++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * 50, x = top[0] + Math.cos(a) * d, y = top[1] + Math.sin(a) * d * 0.62;
        ctx.fillStyle = '#f2cf3a'; U.ell(ctx, x, y, 5, 4, a); ctx.fill(); ink(ctx, 0.9, 0.6);
        ctx.fillStyle = 'rgba(255,250,200,0.6)'; U.ell(ctx, x - 1.5, y - 1.2, 1.6, 1.1); ctx.fill();
      }
    })();
    // lavender
    (() => {
      const X = -2.2, z = Z - 0.05;
      cylR(ctx, X, z, 0.12, 0, 0.24, ['#7fa7b4', '#5f8a98', '#3f6470'], '#3e2818', 1.4);
      const top = rp(X, 0.24, z);
      for (let i = 0; i < 26; i++) {
        const dx = (r() - 0.5) * 40, h = 40 + r() * 40;
        ctx.strokeStyle = '#6f8f5a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(top[0] + dx * 0.3, top[1]); ctx.lineTo(top[0] + dx, top[1] - h); ctx.stroke();
        ctx.fillStyle = ['#8a6ac8', '#a37fdc', '#7556b0'][(r() * 3) | 0];
        for (let j = 0; j < 5; j++) { U.ell(ctx, top[0] + dx + (r() - 0.5) * 2, top[1] - h + j * 3.2, 2.2, 1.8); ctx.fill(); }
      }
    })();
    // marigolds in an old tin
    (() => {
      const X = -1.9, z = Z + 0.02;
      cylR(ctx, X, z, 0.1, 0, 0.2, ['#d8d2c4', '#aaa392', '#6f6a5e'], '#3e2818', 1.4);
      const lab = rEll(X, 0.1, z, 0.1);
      ctx.fillStyle = '#2f6f8a'; ctx.fillRect(lab.x - lab.rx * 0.7, lab.y - 6, lab.rx * 1.4, 9);
      const top = rp(X, 0.2, z);
      for (let i = 0; i < 14; i++) grapeLeaf(ctx, top[0] + (r() - 0.5) * 36, top[1] - r() * 18, 5 + r() * 2, r() * 6.28, LEAF[(r() * 3) | 0]);
      for (let i = 0; i < 7; i++) {
        const fx = top[0] + (r() - 0.5) * 34, fy = top[1] - 14 - r() * 16;
        ctx.fillStyle = i % 2 ? '#f39a1e' : '#f7b733'; U.ell(ctx, fx, fy, 6, 5); ctx.fill(); ink(ctx, 0.8, 0.5);
        ctx.fillStyle = '#c8620e'; U.ell(ctx, fx, fy, 2.4, 2); ctx.fill();
      }
    })();
    // a little blue pot of succulents in front
    (() => {
      const X = -2.05, z = Z - 0.32;
      cylR(ctx, X, z, 0.09, 0, 0.12, ['#4f86b8', '#3a6a98', '#244a6e'], '#3e2818', 1.3);
      const top = rp(X, 0.12, z);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.32;
        ctx.fillStyle = i % 2 ? '#7fb08a' : '#9cc4a0';
        ctx.save(); ctx.translate(top[0], top[1] - 2); ctx.rotate(a + Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(5, -9, 0, -18); ctx.quadraticCurveTo(-5, -9, 0, 0); ctx.fill(); ink(ctx, 0.8, 0.5);
        ctx.restore();
      }
    })();
  }

  function flowerBox(ctx, r) {
    const X0 = -4.62, X1 = -3.86, Zf = PZ + 0.03, Zb = PZ + 0.25, y0 = 1.0, y1 = 1.2;
    const front = [rp(X0, y1, Zf), rp(X1, y1, Zf), rp(X1, y0, Zf), rp(X0, y0, Zf)];
    const side = [rp(X1, y1, Zf), rp(X1, y1, Zb), rp(X1, y0, Zb), rp(X1, y0, Zf)];
    ctx.fillStyle = 'rgba(50,25,12,0.3)'; U.poly(ctx, [rp(X0, y0, Zf - 0.02), rp(X1 + 0.05, y0, Zf - 0.02), rp(X1 + 0.05, y0, Zb), rp(X0, y0, Zb)]); ctx.fill();
    ctx.fillStyle = '#93502f'; U.poly(ctx, side); ctx.fill(); ink(ctx, 1.3, 0.6);
    const g = ctx.createLinearGradient(front[0][0], 0, front[1][0], 0);
    g.addColorStop(0, '#b4603a'); g.addColorStop(0.4, '#c8754a'); g.addColorStop(1, '#a65632');
    ctx.fillStyle = g; U.poly(ctx, front); ctx.fill();
    ctx.save(); U.poly(ctx, front); ctx.clip();
    for (let i = 0; i < 12; i++) U.radial(ctx, U.lerp(front[0][0], front[1][0], r()), U.lerp(front[0][1], front[3][1], r()), 6 + r() * 14, r() < 0.5 ? [120, 60, 30] : [230, 170, 130], 0.2);
    ctx.fillStyle = 'rgba(255,210,170,0.3)'; ctx.fillRect(front[0][0], front[0][1], front[1][0] - front[0][0], 4);
    ctx.restore();
    U.poly(ctx, front); ink(ctx, 1.6);
    const mid = (u, h) => rp(U.lerp(X0 + 0.04, X1 - 0.04, u), y1 + h, (Zf + Zb) / 2);
    // geranium leaves: round and scalloped
    const greens = ['#3f7a34', '#4c8a3c', '#5a9946', '#356a2c'];
    for (let i = 0; i < 30; i++) {
      const p = mid(r(), 0.02 + r() * 0.11), rad = 7 + r() * 5;
      ctx.fillStyle = greens[(r() * greens.length) | 0];
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 2, rr = rad * (k % 2 ? 0.86 : 1); ctx.lineTo(p[0] + Math.cos(a) * rr, p[1] + Math.sin(a) * rr * 0.8); }
      ctx.fill(); ink(ctx, 0.9, 0.5);
      ctx.strokeStyle = 'rgba(30,60,20,0.35)'; ctx.lineWidth = 2; U.ell(ctx, p[0], p[1], rad * 0.5, rad * 0.4); ctx.stroke();
    }
    // flower heads on stalks, and a few white daisies
    const heads = [['#e8607a', '#f58aa0'], ['#f08a6a', '#f7aa8e'], ['#d8352a', '#ee5a48'], ['#e8607a', '#f58aa0'], ['#f08a6a', '#f7aa8e'], ['#d8352a', '#ee5a48'], ['#e8607a', '#f58aa0']];
    heads.forEach(([c0, c1], i) => {
      const base = mid((i + 0.5) / heads.length, 0.03), top = [base[0] + (r() - 0.5) * 14, base[1] - 30 - r() * 22];
      ctx.strokeStyle = '#4a6b2e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.quadraticCurveTo(base[0], top[1] + 10, top[0], top[1]); ctx.stroke();
      for (let k = 0; k < 11; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 9;
        ctx.fillStyle = k % 3 ? c0 : c1;
        U.ell(ctx, top[0] + Math.cos(a) * d, top[1] + Math.sin(a) * d * 0.75, 3.6, 3.2); ctx.fill();
      }
      U.ell(ctx, top[0], top[1], 11, 9); ctx.strokeStyle = 'rgba(80,20,25,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    });
    for (let i = 0; i < 6; i++) {
      const p = mid(r(), 0.1 + r() * 0.08);
      ctx.fillStyle = '#fbf6ea';
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; U.ell(ctx, p[0] + Math.cos(a) * 3.4, p[1] + Math.sin(a) * 2.8, 2.6, 1.4, a); ctx.fill(); }
      ctx.fillStyle = '#e8b830'; U.ell(ctx, p[0], p[1], 1.8, 1.6); ctx.fill();
    }
  }

  /** A pothos in a small pot on the parapet, trailing down the wall. */
  function pothosWall(ctx, r) {
    const X = -2.62, Z = PZ + 0.12;
    const top = rp(X, 1.16, Z);
    const cols = ['#5d9a3e', '#7fb24f', '#4a8034', '#6aa645', '#8fbf5a'];
    const vines = [[-14, 230, -10], [-4, 160, 6], [6, 250, 14], [14, 120, 22], [0, 80, -20], [-9, 190, -2]];
    const leaf = (x, y, s, rot, col) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 1.1, -s * 0.9, s * 0.9, s * 0.5, 0, s); ctx.bezierCurveTo(-s * 0.9, s * 0.5, -s * 1.1, -s * 0.9, 0, -s); ctx.fill();
      ctx.lineWidth = 0.9; ctx.strokeStyle = U.rgb(INK, 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,240,170,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -s * 0.8); ctx.lineTo(0, s * 0.7); ctx.stroke();
      ctx.restore();
    };
    for (const [dx, len, sway] of vines) {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, over = U.smooth(0, 0.18, u);
        pts.push([top[0] + dx + Math.sin(u * 5 + dx) * 6 + sway * u, top[1] + 4 + u * len + (1 - over) * -6]);
      }
      ctx.strokeStyle = '#3f6a2c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      for (let i = 2; i < pts.length; i += 2) {
        const sgn = i % 4 ? 1 : -1;
        leaf(pts[i][0] + sgn * 6, pts[i][1], 6 + r() * 2.5 - i * 0.08, sgn * (0.6 + r() * 0.5), cols[(r() * cols.length) | 0]);
      }
    }
    cylR(ctx, X, Z, 0.09, 1.0, 1.16, ['#c9774a', '#b0603a', '#7a3c22'], '#4a3020', 1.4);
    for (let i = 0; i < 9; i++) leaf(top[0] + (r() - 0.5) * 30, top[1] - 4 - r() * 14, 7 + r() * 2, (r() - 0.5) * 2.4, cols[(r() * cols.length) | 0]);
  }

  /** Dry leaves blown onto the tiles. */
  function fallenLeaves(ctx, r) {
    const cols = ['#8a7a3a', '#a58a45', '#6f7f3a', '#b9924f', '#5f7a35', '#9c6a3a'];
    for (let i = 0; i < 34; i++) {
      const X = -4.2 + r() * 5.6, Z = 3.6 + r() * 1.95;
      const p = rp(X, 0.004, Z), s = (0.04 + r() * 0.03) * (F / Z);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((r() - 0.5) * 0.8); ctx.scale(1, 0.42 + r() * 0.15);
      ctx.rotate(r() * 6.28);
      ctx.fillStyle = cols[(r() * cols.length) | 0];
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.6, s, 0); ctx.quadraticCurveTo(0, s * 0.6, -s, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(50,30,15,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 1.15, 0); ctx.lineTo(s * 0.9, 0); ctx.strokeStyle = 'rgba(60,40,20,0.45)'; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.restore();
    }
  }

  function post(ctx, r) {
    const yTop = rp(0, BEAM.y0, PZ)[1] - 4, yb = rp(0, 0, POST.Z)[1];
    const xa = rp(POST.X - POST.w / 2, 0, POST.Z)[0], xb = rp(POST.X + POST.w / 2, 0, POST.Z)[0], xc = rp(POST.X + POST.w / 2, 0, POST.Z + 0.16)[0];
    ctx.fillStyle = '#3e2718'; U.poly(ctx, [[xb, yTop], [xc, yTop], [xc, yb - 4], [xb, yb]]); ctx.fill(); ink(ctx, 1.6);
    const g = ctx.createLinearGradient(xa, 0, xb, 0);
    g.addColorStop(0, '#5c3a22'); g.addColorStop(0.5, '#7a5034'); g.addColorStop(1, '#5a3821');
    ctx.fillStyle = g; ctx.fillRect(xa, yTop, xb - xa, yb - yTop);
    ctx.strokeStyle = 'rgba(35,20,10,0.4)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const x = xa + 4 + r() * (xb - xa - 8); ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x + (r() - 0.5) * 4, yb); ctx.stroke(); }
    ctx.beginPath(); ctx.rect(xa, yTop, xb - xa, yb - yTop); ink(ctx, 2.2);
    T.postX = [xa, xc];
  }

  function grapeLeaf(ctx, x, y, s, rot, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    const lobes = [[-0.95, -0.15], [-0.75, -0.75], [0, -1.05], [0.75, -0.75], [0.95, -0.15]];
    ctx.quadraticCurveTo(-0.55, 0.75, lobes[0][0], lobes[0][1]);
    ctx.quadraticCurveTo(-0.55, -0.3, lobes[1][0], lobes[1][1]);
    ctx.quadraticCurveTo(-0.3, -0.55, lobes[2][0], lobes[2][1]);
    ctx.quadraticCurveTo(0.3, -0.55, lobes[3][0], lobes[3][1]);
    ctx.quadraticCurveTo(0.55, -0.3, lobes[4][0], lobes[4][1]);
    ctx.quadraticCurveTo(0.55, 0.75, 0, 1);
    ctx.fill();
    // shade: darker at the stalk, catching light towards the tips
    const sh = ctx.createLinearGradient(0, 1, 0, -1);
    sh.addColorStop(0, 'rgba(20,35,10,0.28)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(255,250,200,0.14)');
    ctx.fillStyle = sh; ctx.fill();
    ctx.lineWidth = 1.6 / s; ctx.strokeStyle = U.rgb(INK, 0.55); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,230,150,0.35)'; ctx.lineWidth = 1 / s;
    ctx.beginPath(); ctx.moveTo(0, 0.9); ctx.lineTo(0, -0.8); ctx.moveTo(0, 0.4); ctx.lineTo(-0.6, -0.4); ctx.moveTo(0, 0.4); ctx.lineTo(0.6, -0.4); ctx.stroke();
    ctx.restore();
  }
  T.grapeLeaf = grapeLeaf;
  const LEAF = ['#3f6f2c', '#4d8034', '#5b9140', '#35602a', '#6a9d48'];

function pergola(ctx, r) {
    // reed mat over the right half
    const mat = [rp(0.4, 3.45, 3.3), rp(4.6, 3.45, 3.3), rp(4.6, 3.45, PZ), rp(0.4, 3.45, PZ)];
    ctx.fillStyle = '#a88a5c'; U.poly(ctx, mat); ctx.fill();
    ctx.save(); U.poly(ctx, mat); ctx.clip();
    for (let X = 0.4; X < 4.6; X += 0.035) {
      const a = rp(X, 3.45, 3.3), b = rp(X, 3.45, PZ);
      ctx.strokeStyle = r() < 0.5 ? 'rgba(90,65,35,0.55)' : 'rgba(215,190,140,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    for (const Z of [3.8, 4.4, 5.0]) { const a = rp(0.4, 3.45, Z), b = rp(4.6, 3.45, Z); ctx.strokeStyle = 'rgba(70,50,30,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore();
    U.poly(ctx, mat); ink(ctx, 2);
    // the vine lying on the rafters: a branch along each rafter and one along the
    // beam, every leaf on a short stalk from its branch (seen from below)
    const CAN = ['#3a6a2a', '#447a30', '#52893a', '#2f5c25', '#5e9442'];
    const branches = [];
    for (const rx of [-4.4, -2.8, -1.2, 0.4]) {
      const pts = [];
      for (let Z = PZ - 0.05; Z > 3.0; Z -= 0.1) pts.push([rx + Math.sin(Z * 3.1 + rx) * 0.16, Z, 1]);
      branches.push(pts);
    }
    const beamB = [];
    for (let X = -5.9; X < 0.45; X += 0.11) beamB.push([X, PZ - 0.08 + Math.sin(X * 2.3) * 0.04, 0]);
    branches.push(beamB);
    const leaves = [];
    for (const pts of branches) {
      for (const [bx, bz, along] of pts) {
        if (fbm2(bx * 1.3 + 0.3, bz * 2.2, 6) < 0.34) continue;
        const n = 2 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const off = (r() < 0.5 ? -1 : 1) * (0.06 + r() * 0.14);
          const X = along ? bx + off : bx + (r() - 0.5) * 0.12, Z = along ? bz + (r() - 0.5) * 0.08 : bz - Math.abs(off);
          if (Z > PZ) continue;
          const p = rp(X, 3.47, Z), b = rp(bx, 3.46, bz);
          if (p[1] > T.beamY + 2) continue;
          leaves.push({ p, b, s: (0.05 + r() * 0.026) * (F / Z), col: CAN[(r() * CAN.length) | 0], Z });
        }
      }
    }
    ctx.lineCap = 'round';
    for (const pts of branches) {
      ctx.beginPath();
      pts.forEach(([X, Z], i) => { const p = rp(X, 3.46, Z); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.strokeStyle = '#4f3622'; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = 'rgba(160,115,75,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    leaves.sort((a, b) => b.Z - a.Z);
    for (const L of leaves) {
      const dx = L.p[0] - L.b[0], dy = L.p[1] - L.b[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      ctx.strokeStyle = '#4a5a26'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(L.b[0], L.b[1]); ctx.lineTo(L.p[0], L.p[1]); ctx.stroke();
      // the leaf's base sits on the end of its stalk
      grapeLeaf(ctx, L.p[0] + ux * L.s * 0.92, L.p[1] + uy * L.s * 0.92, L.s, Math.atan2(ux, -uy), L.col);
    }
    // rafters, running back to the beam
    for (const X of RAFTERS) {
      const w = 0.05, Z0 = 3.0, Z1 = PZ;
      const bottom = [rp(X - w, BEAM.y0, Z0), rp(X + w, BEAM.y0, Z0), rp(X + w, BEAM.y0, Z1), rp(X - w, BEAM.y0, Z1)];
      const sx = X < 0 ? X + w : X - w;
      const sideF = [rp(sx, BEAM.y0, Z0), rp(sx, BEAM.y1, Z0), rp(sx, BEAM.y1, Z1), rp(sx, BEAM.y0, Z1)];
      ctx.fillStyle = '#3d2617'; U.poly(ctx, sideF); ctx.fill(); ink(ctx, 1.6);
      ctx.fillStyle = '#5e3c24'; U.poly(ctx, bottom); ctx.fill();
      ctx.save(); U.poly(ctx, bottom); ctx.clip();
      for (let i = 0; i < 4; i++) { const xx = U.lerp(-w, w, (i + 0.5) / 4); const a = rp(X + xx, BEAM.y0, Z0), b = rp(X + xx, BEAM.y0, Z1); ctx.strokeStyle = i % 2 ? 'rgba(30,15,5,0.35)' : 'rgba(150,100,60,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.restore();
      U.poly(ctx, bottom); ink(ctx, 2);
    }
    // the back beam, resting on the post and the room
    const a = rp(0, BEAM.y1, PZ), b = rp(0, BEAM.y0, PZ), c = rp(0, BEAM.y0, PZ + 0.18);
    ctx.fillStyle = '#3d2617'; ctx.fillRect(-40, b[1], T.wallX + 40, c[1] - b[1] + 6);
    beamRect(ctx, -40, a[1], T.wallX + 4, b[1], r);
  }

  function vine(ctx, r) {
    // trunk twisting up the post, then along the beam
    const [xa, xc] = T.postX, yb = T.floorY + 8, yTop = T.beamY + 10;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, y = U.lerp(yb, yTop, u);
      pts.push([U.lerp(xa, xc, 0.5) + Math.sin(u * 15) * (xc - xa) * 0.55, y]);
    }
    for (let i = 1; i <= 30; i++) { const u = i / 30; pts.push([xc + u * 560, yTop + 6 + Math.sin(u * 11) * 6 + u * 4]); }
    for (const [w, col] of [[9, U.rgb(INK, 0.9)], [6, '#6b4a30'], [2, 'rgba(170,125,85,0.6)']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    }
    // leaves along the trunk and the beam (the hanging ones sway in fg.js)
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = pts[i];
      if (y > 700 && r() < 0.6) continue;
      for (let k = 0; k < 2; k++) grapeLeaf(ctx, x + (r() - 0.5) * 40, y + (r() - 0.3) * 26, 12 + r() * 6, r() * 6.28, LEAF[(r() * LEAF.length) | 0]);
    }
    T.vinePts = pts;
    for (let i = 0; i < pts.length; i += 1) {
      if (r() < 0.45) continue;
      const [x, y] = pts[i];
      for (let k = 0; k < 2; k++) {
        const fx = x + (r() - 0.5) * 36, fy = y + (r() - 0.4) * 30;
        ctx.fillStyle = '#fbf8ee';
        for (let p = 0; p < 5; p++) { const a = (p / 5) * 6.283; U.ell(ctx, fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 1.9, 1.4, a); ctx.fill(); }
        ctx.fillStyle = '#e8c860'; U.ell(ctx, fx, fy, 0.9, 0.9); ctx.fill();
      }
    }
  }

  // ---------------- floor, rug, plants ----------------
function floor(ctx, r) {
    const y0 = T.floorY;
    ctx.fillStyle = '#74462f'; ctx.fillRect(-40, y0, 2000, 1120 - y0);
    const TILE = ['#b8683f', '#c2744a', '#ad5e39', '#c98154', '#b06a45', '#a35a38', '#c47a50', '#b3643f'];
    const tsz = 0.44, gap = 0.011;
    for (let iz = 0; iz < 10; iz++) {
      const Z1 = PZ - iz * tsz, Z0 = Z1 - tsz;
      if (Z1 < 2.9) break;
      for (let ix = -16; ix < 16; ix++) {
        const X0 = ix * tsz, X1 = X0 + tsz;
        const q = [rp(X0 + gap, 0, Z1 - gap), rp(X1 - gap, 0, Z1 - gap), rp(X1 - gap, 0, Z0 + gap), rp(X0 + gap, 0, Z0 + gap)];
        if (q[1][0] < -80 || q[0][0] > 2000) continue;
        ctx.fillStyle = TILE[(r() * TILE.length) | 0]; U.poly(ctx, q); ctx.fill();
        ctx.save(); U.poly(ctx, q); ctx.clip();
        const c = rp(X0 + tsz / 2, 0, Z0 + tsz / 2), k = F / ((Z0 + Z1) / 2);
        U.radial(ctx, c[0] + (r() - 0.5) * k * 0.15, c[1], k * 0.3, [236, 182, 140], 0.2 + r() * 0.15);
        for (let j = 0; j < 4; j++) U.radial(ctx, c[0] + (r() - 0.5) * k * 0.45, c[1] + (r() - 0.5) * k * 0.2, k * (0.05 + r() * 0.1), r() < 0.5 ? [120, 60, 35] : [214, 152, 112], 0.18);
        for (let j = 0; j < 10; j++) { ctx.fillStyle = r() < 0.5 ? 'rgba(80,40,20,0.3)' : 'rgba(240,200,160,0.25)'; ctx.fillRect(c[0] + (r() - 0.5) * k * 0.4, c[1] + (r() - 0.5) * k * 0.15, 1.5, 1.2); }
        if (r() < 0.12) { ctx.strokeStyle = 'rgba(70,35,20,0.5)'; ctx.lineWidth = 1; crack(ctx, r, c[0] + (r() - 0.5) * k * 0.3, c[1] - k * 0.08, 2); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,215,175,0.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(60,25,10,0.3)'; ctx.beginPath(); ctx.moveTo(q[3][0], q[3][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.stroke();
      }
    }
    for (let i = 0; i < 30; i++) U.radial(ctx, r() * 1920, y0 + r() * 240, 40 + r() * 90, [120, 85, 60], 0.08);
    // shade along the foot of the parapet and the wall
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + 46);
    sg.addColorStop(0, 'rgba(45,22,10,0.42)'); sg.addColorStop(1, 'rgba(45,22,10,0)');
    ctx.fillStyle = sg; ctx.fillRect(-40, y0, 2000, 46);
    ctx.beginPath(); ctx.moveTo(-40, y0); ctx.lineTo(1990, y0); ink(ctx, 1.8, 0.6);
  }

function rug(ctx, r) {
    const X0 = -2.7, X1 = 0.3, Z0 = 3.45, Z1 = 4.95, Y = 0.005;
    const q = (a, b, c, d) => [rp(a, Y, d), rp(b, Y, d), rp(b, Y, c), rp(a, Y, c)];
    ctx.fillStyle = 'rgba(40,25,15,0.3)'; U.poly(ctx, q(X0 - 0.03, X1 + 0.06, Z0 - 0.04, Z1 + 0.03)); ctx.fill();
    ctx.fillStyle = '#26344f'; U.poly(ctx, q(X0, X1, Z0, Z1)); ctx.fill();
    ctx.fillStyle = '#b4482e'; U.poly(ctx, q(X0 + 0.16, X1 - 0.16, Z0 + 0.16, Z1 - 0.16)); ctx.fill();
    ctx.strokeStyle = '#e9d6b0'; ctx.lineWidth = 2;
    for (const [za, zb] of [[Z0 + 0.04, Z0 + 0.12], [Z1 - 0.12, Z1 - 0.04]]) {
      ctx.beginPath();
      for (let X = X0 + 0.04, i = 0; X <= X1 - 0.04; X += 0.06, i++) { const p = rp(X, Y, i % 2 ? za : zb); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
    }
    for (const [xa, xb] of [[X0 + 0.04, X0 + 0.12], [X1 - 0.12, X1 - 0.04]]) {
      ctx.beginPath();
      for (let Z = Z0 + 0.04, i = 0; Z <= Z1 - 0.04; Z += 0.06, i++) { const p = rp(i % 2 ? xa : xb, Y, Z); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const cx = U.lerp(X0, X1, (i + 0.5) / 3), cz = (Z0 + Z1) / 2, w = 0.4, d = 0.42;
      for (const [k, col] of [[1, '#26344f'], [0.76, '#e0a646'], [0.54, '#efe2c4'], [0.32, '#b4482e'], [0.14, '#26344f']]) {
        ctx.fillStyle = col;
        U.poly(ctx, [rp(cx, Y, cz + d * k), rp(cx + w * k, Y, cz), rp(cx, Y, cz - d * k), rp(cx - w * k, Y, cz)]); ctx.fill();
      }
      ctx.fillStyle = '#26344f';
      for (const [dx, dz] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) { const p = rp(cx + dx * 0.36, Y, cz + dz * 0.6); U.ell(ctx, p[0], p[1], 5, 2.5); ctx.fill(); }
    }
    ctx.save(); U.poly(ctx, q(X0, X1, Z0, Z1)); ctx.clip();
    for (let Z = Z0; Z < Z1; Z += 0.018) { const a = rp(X0, Y, Z), b = rp(X1, Y, Z); ctx.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,240,220,0.06)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore();
    U.poly(ctx, q(X0, X1, Z0, Z1)); ink(ctx, 1.6, 0.6);
    ctx.strokeStyle = '#ecdcbc'; ctx.lineWidth = 1.6;
    for (let X = X0 + 0.02; X < X1; X += 0.035) {
      for (const [Z, dz] of [[Z1, 0.07], [Z0, -0.07]]) { const a = rp(X, Y, Z), b = rp(X + (r() - 0.5) * 0.02, Y, Z + dz); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
  }

  function bougainvillea(ctx, r) {
    const xR = T.wallX;
    const clumps = [];
    for (let i = 0; i < 26; i++) {
      const u = r();
      clumps.push([xR - 30 - u * 230 + (r() - 0.5) * 30, T.railTop - 10 + (r() - 0.5) * 70 - (1 - u) * 160 * r(), 16 + r() * 18]);
    }
    for (let i = 0; i < 10; i++) clumps.push([xR - 10 - r() * 30, T.railTop - 120 - r() * 260, 14 + r() * 14]);
    // woody stems up the corner
    ctx.strokeStyle = '#5a3a24'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(xR - 40, T.floorY); ctx.bezierCurveTo(xR - 70, 700, xR - 10, 600, xR - 22, 330); ctx.stroke();
    for (const [x, y, s] of clumps) {
      for (let k = 0; k < 5; k++) grapeLeaf(ctx, x + (r() - 0.5) * s * 1.6, y + (r() - 0.5) * s, s * 0.32, r() * 6.28, r() < 0.5 ? '#3d6e2b' : '#4f8436');
      for (let k = 0; k < 9; k++) {
        const fx = x + (r() - 0.5) * s * 1.7, fy = y + (r() - 0.5) * s * 1.1;
        ctx.fillStyle = ['#d1307a', '#e04a92', '#b8246a', '#f07ab0'][(r() * 4) | 0];
        ctx.beginPath(); ctx.moveTo(fx, fy - 4.5); ctx.quadraticCurveTo(fx + 5, fy, fx, fy + 4.5); ctx.quadraticCurveTo(fx - 5, fy, fx, fy - 4.5); ctx.fill();
      }
    }
  }

function bigPlant(ctx, r) {
    const X = -3.2, Z = 4.35, k = F / Z, rimY = 0.42;
    // pot, rim and the soil inside; the stems grow out of the soil
    cylR(ctx, X, Z, 0.23, 0, rimY - 0.05, ['#c9774a', '#b0603a', '#7a3c22'], '#5a3a22', 1.8);
    const rim = rEll(X, rimY, Z, 0.26), rimB = rEll(X, rimY - 0.06, Z, 0.26);
    ctx.fillStyle = '#c27048';
    ctx.beginPath(); ctx.ellipse(rimB.x, rimB.y, rimB.rx, rimB.ry, 0, 0, Math.PI); ctx.lineTo(rim.x - rim.rx, rim.y); ctx.ellipse(rim.x, rim.y, rim.rx, rim.ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ink(ctx, 1.6);
    ctx.fillStyle = '#cf8460'; U.ell(ctx, rim.x, rim.y, rim.rx, rim.ry); ctx.fill(); ink(ctx, 1.3, 0.6);
    const soil = rEll(X, rimY - 0.015, Z, 0.215);
    ctx.fillStyle = '#3e2818'; U.ell(ctx, soil.x, soil.y, soil.rx, soil.ry); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,60,0.5)';
    for (let i = 0; i < 10; i++) { U.ell(ctx, soil.x + (r() - 0.5) * soil.rx * 1.5, soil.y + (r() - 0.5) * soil.ry * 1.2, 2, 1.2); ctx.fill(); }
    const leaves = [[-2.3, 1.15], [-1.95, 1.4], [-1.5, 1.5], [-1.1, 1.45], [-0.75, 1.35], [-2.6, 0.95], [-0.42, 1.1], [-1.75, 1.2], [-1.28, 1.28], [-0.95, 1.12]];
    for (const [a, Lm] of leaves) {
      const len = Lm * k * 0.55;
      const sx = soil.x + Math.cos(a) * soil.rx * 0.18 + (r() - 0.5) * 6, sy = soil.y + (r() - 0.2) * soil.ry * 0.4;
      const stemEnd = [sx + Math.cos(a) * len * 0.42, sy + Math.sin(a) * len * 0.42];
      ctx.strokeStyle = '#3d6a2c'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + Math.cos(a) * len * 0.15, sy + Math.sin(a) * len * 0.3, stemEnd[0], stemEnd[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(25,45,15,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      const lw = len * 0.2, ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len + len * 0.08;
      const nx = -Math.sin(a), ny = Math.cos(a);
      const mx = (stemEnd[0] + ex) / 2, my = (stemEnd[1] + ey) / 2;
      const lg = ctx.createLinearGradient(mx + nx * lw, my + ny * lw, mx - nx * lw, my - ny * lw);
      lg.addColorStop(0, '#5c9a46'); lg.addColorStop(0.5, '#4a8a3a'); lg.addColorStop(1, '#2f6428');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(stemEnd[0], stemEnd[1]);
      ctx.quadraticCurveTo(mx + nx * lw, my + ny * lw, ex, ey);
      ctx.quadraticCurveTo(mx - nx * lw, my - ny * lw, stemEnd[0], stemEnd[1]);
      ctx.fill(); ink(ctx, 1.6, 0.75);
      ctx.strokeStyle = 'rgba(190,225,150,0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(stemEnd[0], stemEnd[1]); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,60,20,0.3)'; ctx.lineWidth = 1;
      for (let i = 1; i < 7; i++) {
        const u = i / 7, px = U.lerp(stemEnd[0], ex, u), py = U.lerp(stemEnd[1], ey, u), ww = lw * Math.sin(u * Math.PI) * 0.8;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + nx * ww + Math.cos(a) * 6, py + ny * ww + Math.sin(a) * 6); ctx.stroke();
      }
    }
  }

  function chair(ctx, r) {
    const X = -1.15, Z = 4.6, k = F / Z;
    const c = rp(X, 0, Z), seatY = rp(X, 0.44, Z)[1], backTop = rp(X, 0.98, Z)[1];
    const w = 0.56 * k, cx = c[0];
    // legs
    ctx.strokeStyle = '#8a6438'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const [dx, dz] of [[-0.25, 0.22], [0.25, 0.22], [-0.25, -0.2], [0.25, -0.2]]) {
      const a = rp(X + dx, 0.44, Z + dz), b = rp(X + dx * 1.05, 0, Z + dz);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.lineWidth = 1.6; ctx.strokeStyle = U.rgb(INK, 0.6);
    for (const [dx, dz] of [[-0.25, -0.2], [0.25, -0.2]]) { const a = rp(X + dx, 0.44, Z + dz), b = rp(X + dx * 1.05, 0, Z + dz); ctx.beginPath(); ctx.moveTo(a[0] - 3.5, a[1]); ctx.lineTo(b[0] - 3.5, b[1]); ctx.moveTo(a[0] + 3.5, a[1]); ctx.lineTo(b[0] + 3.5, b[1]); ctx.stroke(); }
    // seat (seen beyond the back's sides)
    const seat = [rp(X - 0.28, 0.44, Z - 0.24), rp(X + 0.28, 0.44, Z - 0.24), rp(X + 0.28, 0.44, Z + 0.24), rp(X - 0.28, 0.44, Z + 0.24)];
    ctx.fillStyle = '#c9a066'; U.poly(ctx, seat); ctx.fill(); ink(ctx, 1.6);
    // arms
    for (const sgn of [-1, 1]) {
      const a = rp(X + sgn * 0.3, 0.66, Z + 0.22), b = rp(X + sgn * 0.33, 0.68, Z - 0.22), d = rp(X + sgn * 0.33, 0.44, Z - 0.22);
      ctx.strokeStyle = '#b48a52'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0] + sgn * 10, b[1] - 6, d[0], d[1]); ctx.stroke();
      ctx.strokeStyle = U.rgb(INK, 0.7); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(a[0], a[1] - 4.5); ctx.quadraticCurveTo(b[0] + sgn * 10, b[1] - 10.5, d[0] + sgn * 4.5, d[1]); ctx.stroke();
    }
    // woven back with a cane frame
    const bx0 = cx - w * 0.52, bx1 = cx + w * 0.52, by1 = seatY + 4;
    const back = () => {
      ctx.beginPath();
      ctx.moveTo(bx0, by1);
      ctx.lineTo(bx0 - 4, backTop + 40);
      ctx.quadraticCurveTo(bx0 - 2, backTop, cx, backTop - 6);
      ctx.quadraticCurveTo(bx1 + 2, backTop, bx1 + 4, backTop + 40);
      ctx.lineTo(bx1, by1);
      ctx.closePath();
    };
    ctx.fillStyle = '#c99a5c'; back(); ctx.fill();
    ctx.save(); back(); ctx.clip();
    ctx.lineWidth = 1.2;
    for (let i = -30; i < 30; i++) {
      ctx.strokeStyle = 'rgba(120,80,40,0.55)';
      ctx.beginPath(); ctx.moveTo(bx0 + i * 9, by1); ctx.lineTo(bx0 + i * 9 + 120, backTop - 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,210,160,0.4)';
      ctx.beginPath(); ctx.moveTo(bx1 - i * 9, by1); ctx.lineTo(bx1 - i * 9 - 120, backTop - 10); ctx.stroke();
    }
    ctx.restore();
    back(); ctx.strokeStyle = '#a77a44'; ctx.lineWidth = 8; ctx.stroke();
    back(); ink(ctx, 2);
    ctx.strokeStyle = 'rgba(255,230,180,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx0 + 6, by1 - 8); ctx.quadraticCurveTo(bx0 + 4, backTop + 10, cx, backTop + 2); ctx.stroke();
    T.chairBox = [bx0 - 20, backTop - 10, bx1 + 20, rp(X, 0, Z - 0.22)[1]];
  }

  // ---------------- the tea table: gas burner, glass teapot, tea glass ----------------
  const TEA = (T.TEA = { X: -0.34, Z: 4.06, top: 0.56, half: 0.21 });
  const TPOT = (T.TPOT = { X: -0.42, Z: 4.12, y0: 0.56 + 0.135 });
  const PROF = [[0, 0.055], [0.012, 0.074], [0.035, 0.087], [0.06, 0.088], [0.085, 0.08], [0.105, 0.064], [0.118, 0.05], [0.125, 0.045], [0.14, 0.046]];
  T.potScreen = () => { const k = F / TPOT.Z, p = rp(TPOT.X, TPOT.y0, TPOT.Z); return { k, cx: p[0], yb: p[1] }; };
  function profR(hh) {
    for (let i = 1; i < PROF.length; i++) if (hh <= PROF[i][0]) { const a = PROF[i - 1], b = PROF[i]; return U.lerp(a[1], b[1], (hh - a[0]) / (b[0] - a[0])); }
    return PROF[PROF.length - 1][1];
  }
  T.bodyPath = function (ctx) {
    const { k, cx, yb } = T.potScreen();
    ctx.beginPath();
    const top = PROF[PROF.length - 1];
    ctx.moveTo(cx - top[1] * k, yb - top[0] * k);
    for (let i = PROF.length - 2; i >= 0; i--) ctx.lineTo(cx - PROF[i][1] * k, yb - PROF[i][0] * k);
    ctx.ellipse(cx, yb, PROF[0][1] * k, PROF[0][1] * k * 0.3, 0, Math.PI, 0, true);
    for (let i = 1; i < PROF.length; i++) ctx.lineTo(cx + PROF[i][1] * k, yb - PROF[i][0] * k);
    ctx.closePath();
  };
  function spoutPath(ctx) {
    const { k, cx, yb } = T.potScreen();
    ctx.beginPath();
    ctx.moveTo(cx - 0.08 * k, yb - 0.02 * k);
    ctx.bezierCurveTo(cx - 0.12 * k, yb - 0.02 * k, cx - 0.13 * k, yb - 0.08 * k, cx - 0.152 * k, yb - 0.12 * k);
    ctx.lineTo(cx - 0.141 * k, yb - 0.124 * k);
    ctx.bezierCurveTo(cx - 0.122 * k, yb - 0.09 * k, cx - 0.112 * k, yb - 0.065 * k, cx - 0.084 * k, yb - 0.06 * k);
    ctx.closePath();
  }
  T.spoutTip = () => { const { k, cx, yb } = T.potScreen(); return [cx - 0.148 * k, yb - 0.124 * k]; };
  T.flameEll = () => rEll(TPOT.X, TEA.top + 0.102, TPOT.Z, 0.021);

  function teaTable(ctx, r) {
    const { X, Z, top, half } = TEA, th = 0.035;
    // shadow
    ctx.fillStyle = 'rgba(40,25,15,0.3)';
    U.poly(ctx, [rp(X - half - 0.04, 0.003, Z - half), rp(X + half + 0.06, 0.003, Z - half), rp(X + half + 0.06, 0.003, Z + half + 0.05), rp(X - half - 0.04, 0.003, Z + half + 0.05)]); ctx.fill();
    // legs (back two, then front two after the apron)
    const leg = (dx, dz) => {
      const a = rp(X + dx - 0.022, top - th, Z + dz), b = rp(X + dx + 0.022, top - th, Z + dz), c = rp(X + dx + 0.018, 0, Z + dz), d = rp(X + dx - 0.018, 0, Z + dz);
      ctx.fillStyle = '#6a4228'; U.poly(ctx, [a, b, c, d]); ctx.fill(); ink(ctx, 1.6);
    };
    leg(-half + 0.03, half - 0.03); leg(half - 0.03, half - 0.03);
    const apron = [rp(X - half + 0.01, top - th, Z - half + 0.01), rp(X + half - 0.01, top - th, Z - half + 0.01), rp(X + half - 0.01, top - 0.12, Z - half + 0.01), rp(X - half + 0.01, top - 0.12, Z - half + 0.01)];
    ctx.fillStyle = '#5a3620'; U.poly(ctx, apron); ctx.fill(); ink(ctx, 1.6);
    leg(-half + 0.03, -half + 0.03); leg(half - 0.03, -half + 0.03);
    // a low shelf with a sugar tin
    const sh = [rp(X - half + 0.03, 0.16, Z - half + 0.03), rp(X + half - 0.03, 0.16, Z - half + 0.03), rp(X + half - 0.03, 0.16, Z + half - 0.03), rp(X - half + 0.03, 0.16, Z + half - 0.03)];
    ctx.fillStyle = '#7a4c2c'; U.poly(ctx, sh); ctx.fill(); ink(ctx, 1.4);
    cylR(ctx, X + 0.06, Z, 0.05, 0.16, 0.26, ['#d8d2c4', '#b5ad9b', '#7d766a'], '#c9c2b2', 1.4);
    // top
    const front = [rp(X - half, top, Z - half), rp(X + half, top, Z - half), rp(X + half, top - th, Z - half), rp(X - half, top - th, Z - half)];
    ctx.fillStyle = '#6e4428'; U.poly(ctx, front); ctx.fill(); ink(ctx, 1.8);
    const tq = [rp(X - half, top, Z - half), rp(X + half, top, Z - half), rp(X + half, top, Z + half), rp(X - half, top, Z + half)];
    ctx.fillStyle = '#9a643c'; U.poly(ctx, tq); ctx.fill();
    ctx.save(); U.poly(ctx, tq); ctx.clip();
    ctx.strokeStyle = 'rgba(80,45,22,0.4)'; ctx.lineWidth = 1;
    for (let z = Z - half; z < Z + half; z += 0.03) { const a = rp(X - half, top, z), b = rp(X + half, top, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    ctx.restore();
    U.poly(ctx, tq); ink(ctx, 2);
    T.teaBox = [front[0][0] - 10, rp(TPOT.X, TPOT.y0 + 0.2, TPOT.Z)[1], front[1][0] + 10, rp(X, 0, Z - half)[1]];
  }

  function burner(ctx) {
    const { X, Z } = TPOT, y0 = TEA.top;
    const sh = rEll(X, y0 + 0.002, Z, 0.07);
    ctx.fillStyle = 'rgba(30,18,10,0.35)'; U.ell(ctx, sh.x + 3, sh.y + 1, sh.rx, sh.ry); ctx.fill();
    cylR(ctx, X, Z, 0.052, y0, y0 + 0.07, ['#5b8fd6', '#3a6cb8', '#1d3a6b'], '#2a5598', 1.6);
    const band = rEll(X, y0 + 0.03, Z, 0.052), band2 = rEll(X, y0 + 0.045, Z, 0.052);
    ctx.fillStyle = 'rgba(245,240,230,0.9)';
    ctx.beginPath(); ctx.ellipse(band.x, band.y, band.rx, band.ry, 0, 0, Math.PI); ctx.lineTo(band2.x - band2.rx, band2.y); ctx.ellipse(band2.x, band2.y, band2.rx, band2.ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(band.x - band.rx * 0.45, band.y + band.ry - 2, band.rx * 0.9, 2.5);
    cylR(ctx, X, Z, 0.032, y0 + 0.07, y0 + 0.085, ['#f0ede6', '#b9b4aa', '#6e6a62'], '#cfcac0', 1.2);
    cylR(ctx, X, Z, 0.022, y0 + 0.085, y0 + 0.1, ['#6f6b66', '#45423e', '#26231f'], '#2a2724', 1.2);
    // the knob (clickable)
    const kn = rp(X + 0.065, y0 + 0.05, Z - 0.02);
    ctx.fillStyle = '#d7d2c8'; ctx.fillRect(kn[0] - 3, kn[1] - 4, 9, 7);
    ctx.beginPath(); ctx.rect(kn[0] - 3, kn[1] - 4, 9, 7); ink(ctx, 1.1);
    T.knob = [kn[0] + 9, kn[1]];
  }
  function potSupports(ctx, front) {
    const { X, Z } = TPOT, y0 = TEA.top;
    ctx.strokeStyle = '#2b2826'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const a of [0.6, 2.2, 3.8, 5.4]) {
      if ((Math.sin(a) < 0) !== front) continue;
      const p0 = rp(X + Math.cos(a) * 0.025, y0 + 0.09, Z + Math.sin(a) * 0.025), p1 = rp(X + Math.cos(a) * 0.07, y0 + 0.12, Z + Math.sin(a) * 0.07), p2 = rp(X + Math.cos(a) * 0.07, y0 + 0.137, Z + Math.sin(a) * 0.07);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    }
  }
  const TEA_H = 0.075;
  function teapot(ctx) {
    const { k, cx, yb } = T.potScreen();
    const yT = yb - TEA_H * k, rT = profR(TEA_H) * k;
    ctx.fillStyle = 'rgba(215,235,230,0.16)'; T.bodyPath(ctx); ctx.fill();
    ctx.fillStyle = 'rgba(215,235,230,0.14)'; spoutPath(ctx); ctx.fill();
    ctx.save(); T.bodyPath(ctx); ctx.clip();
    const tg = ctx.createLinearGradient(0, yT, 0, yb + 10);
    tg.addColorStop(0, 'rgba(190,84,24,0.82)'); tg.addColorStop(1, 'rgba(110,36,10,0.92)');
    ctx.fillStyle = tg; ctx.fillRect(cx - 50, yT, 100, yb + 14 - yT);
    ctx.restore();
    ctx.save(); spoutPath(ctx); ctx.clip(); ctx.fillStyle = 'rgba(170,70,20,0.8)'; ctx.fillRect(cx - 80, yT, 40, 40); ctx.restore();
    const sg = ctx.createLinearGradient(cx - rT, 0, cx + rT, 0);
    sg.addColorStop(0, 'rgba(140,56,18,0.95)'); sg.addColorStop(0.55, 'rgba(214,124,50,0.95)'); sg.addColorStop(1, 'rgba(146,60,20,0.95)');
    ctx.fillStyle = sg; U.ell(ctx, cx, yT, rT * 0.985, rT * 0.3); ctx.fill();
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; ctx.fillStyle = i % 2 ? '#4f8f3e' : '#3d7a33'; U.ell(ctx, cx + rT * 0.35 + Math.cos(a) * 3, yT - 0.5 + Math.sin(a) * 1.2, 3.4, 1.6, a); ctx.fill(); }
    ctx.lineCap = 'round';
    const hp = [[0.062, 0.108], [0.128, 0.098], [0.13, 0.035], [0.082, 0.02]].map(([dx, hh]) => [cx + dx * k, yb - hh * k]);
    for (const [w, c] of [[6, 'rgba(50,60,58,0.5)'], [4, 'rgba(230,245,240,0.4)'], [1.2, 'rgba(255,255,255,0.75)']]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(hp[0][0], hp[0][1]); ctx.bezierCurveTo(hp[1][0], hp[1][1], hp[2][0], hp[2][1], hp[3][0], hp[3][1]); ctx.stroke();
    }
    ctx.strokeStyle = U.rgb(INK, 0.55); ctx.lineWidth = 1.8; T.bodyPath(ctx); ctx.stroke(); spoutPath(ctx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.9; T.bodyPath(ctx); ctx.stroke();
    ctx.save(); T.bodyPath(ctx); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(cx - 0.07 * k, yb - 0.12 * k, 0.018 * k, 0.09 * k);
    ctx.restore();
    const rimR = PROF[PROF.length - 1][1] * k, yr = yb - 0.14 * k;
    const lg = ctx.createLinearGradient(cx - rimR, 0, cx + rimR, 0);
    lg.addColorStop(0, '#6f5020'); lg.addColorStop(0.35, '#d9b45a'); lg.addColorStop(0.6, '#a88232'); lg.addColorStop(1, '#5a3f18');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(cx, yr, rimR * 1.02, rimR * 0.3, 0, 0, Math.PI); ctx.bezierCurveTo(cx - rimR * 0.9, yr - 0.02 * k, cx - rimR * 0.4, yr - 0.03 * k, cx, yr - 0.03 * k); ctx.bezierCurveTo(cx + rimR * 0.4, yr - 0.03 * k, cx + rimR * 0.9, yr - 0.02 * k, cx + rimR * 1.02, yr); ctx.fill(); ink(ctx, 1.3, 0.7);
    ctx.fillStyle = '#c9a24c'; U.ell(ctx, cx, yr - 0.034 * k, 3.5, 2.4); ctx.fill(); ink(ctx, 1, 0.6);
    T.teaTop = [cx, yT];
    T.lidTop = [cx, yr - 0.03 * k];
  }
  const CUP = (T.CUP = { X: -0.2, Z: 3.97, y0: TEA.top + 0.008 });
  const CPROF = [[0, 0.026], [0.02, 0.029], [0.05, 0.03], [0.07, 0.034], [0.085, 0.037]];
  function teaGlass(ctx, r) {
    const { X, Z } = CUP, k = F / Z, b = rp(X, CUP.y0, Z), cx = b[0], yb = b[1];
    const s = rEll(X, TEA.top + 0.004, Z, 0.062);
    ctx.fillStyle = '#d9d4cc'; U.ell(ctx, s.x, s.y + 1.5, s.rx, s.ry); ctx.fill();
    ctx.fillStyle = '#f6f2ea'; U.ell(ctx, s.x, s.y, s.rx, s.ry); ctx.fill(); ink(ctx, 1.2, 0.6);
    ctx.strokeStyle = '#2f5d8a'; ctx.lineWidth = 1.2; U.ell(ctx, s.x, s.y, s.rx * 0.9, s.ry * 0.85); ctx.stroke();
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(cx - CPROF[4][1] * k, yb - CPROF[4][0] * k);
      for (let i = 3; i >= 0; i--) ctx.lineTo(cx - CPROF[i][1] * k, yb - CPROF[i][0] * k);
      ctx.ellipse(cx, yb, CPROF[0][1] * k, CPROF[0][1] * k * 0.3, 0, Math.PI, 0, true);
      for (let i = 1; i < 5; i++) ctx.lineTo(cx + CPROF[i][1] * k, yb - CPROF[i][0] * k);
      ctx.closePath();
    };
    const yT = yb - 0.068 * k, rT = 0.0335 * k;
    ctx.save(); path(); ctx.clip();
    const tg = ctx.createLinearGradient(0, yT, 0, yb + 6);
    tg.addColorStop(0, 'rgba(210,112,36,0.95)'); tg.addColorStop(1, 'rgba(120,45,12,0.95)');
    ctx.fillStyle = tg; ctx.fillRect(cx - 30, yT, 60, yb + 8 - yT);
    ctx.restore();
    ctx.fillStyle = 'rgba(232,150,60,0.95)'; U.ell(ctx, cx, yT, rT, rT * 0.3); ctx.fill();
    // mint sprig
    const greens = ['#3f7f35', '#559a44', '#6fb455', '#2f6a2c'];
    ctx.strokeStyle = '#4a6b2e'; ctx.lineWidth = 1.2;
    const stems = [[cx - 3, yT, cx - 11, yT - 30], [cx + 2, yT, cx + 8, yT - 25]];
    for (const [ax, ay, bx, by] of stems) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + 2, (ay + by) / 2, bx, by); ctx.stroke(); }
    for (const [ax, ay, bx, by] of stems) {
      for (let i = 0; i < 5; i++) {
        const u = 0.3 + i * 0.15, x = U.lerp(ax, bx, u), y = U.lerp(ay, by, u), sgn = i % 2 ? 1 : -1;
        ctx.fillStyle = greens[(r() * 4) | 0];
        ctx.save(); ctx.translate(x + sgn * 4, y + 1); ctx.rotate(sgn * 0.7);
        ctx.beginPath(); ctx.ellipse(0, 0, 5.5 - i * 0.4, 2.7 - i * 0.15, 0, 0, Math.PI * 2); ctx.fill(); ink(ctx, 0.8, 0.5);
        ctx.restore();
      }
    }
    ctx.fillStyle = 'rgba(220,240,235,0.14)'; path(); ctx.fill();
    ctx.strokeStyle = U.rgb(INK, 0.5); ctx.lineWidth = 1.5; path(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 0.9; U.ell(ctx, cx, yb - 0.085 * k, 0.037 * k, 0.037 * k * 0.3); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(cx - 0.024 * k, yb - 0.07 * k, 1.8, 0.055 * k);
    T.cupTop = [cx, yb - 0.085 * k];
  }

  // ---------------- the turntable table ----------------
  const TT = (T.TT = { x0: 0.44, x1: 0.92, z0: 0.14, z1: 0.5, h: 0.09, cx: 0.645, cz: 0.32, R: 0.155, pivot: [0.85, 0.43], rest: [0.858, 0.205] });
  const TB = (T.TB = { x0: 0.02, x1: 1.24, z1: 0.72, th: 0.05 });
  function leg(ctx, xc, z) {
    const prof = [[-0.05, 0.03], [-0.15, 0.03], [-0.15, 0.036], [-0.165, 0.036], [-0.17, 0.022], [-0.21, 0.026], [-0.3, 0.04], [-0.37, 0.024], [-0.38, 0.034], [-0.4, 0.034], [-0.41, 0.026], [-0.75, 0.018]];
    const L = prof.map(([y, w]) => tp(xc - w, y, z)), R = prof.map(([y, w]) => tp(xc + w, y, z)).reverse();
    const g = ctx.createLinearGradient(L[0][0], 0, R[R.length - 1][0], 0);
    g.addColorStop(0, '#3e2414'); g.addColorStop(0.35, '#7a4a2c'); g.addColorStop(0.6, '#5a3520'); g.addColorStop(1, '#341e10');
    ctx.fillStyle = g;
    U.poly(ctx, L.concat(R)); ctx.fill(); ink(ctx, 1.8);
  }
  function table(ctx, r) {
    const { x0, x1, z1, th } = TB;
    leg(ctx, x0 + 0.06, z1 - 0.05); leg(ctx, x1 - 0.06, z1 - 0.05);
    const apF = [tp(x0 + 0.03, -th, 0.03), tp(x1 - 0.03, -th, 0.03), tp(x1 - 0.03, -0.16, 0.03), tp(x0 + 0.03, -0.16, 0.03)];
    ctx.fillStyle = '#55321c'; U.poly(ctx, apF); ctx.fill(); ink(ctx, 1.8);
    ctx.fillStyle = '#3a2112';
    for (let i = 0; i < 12; i++) {
      const u = x0 + 0.1 + i * 0.093, c = tp(u, -0.16, 0.03), rr = 0.03 * ts(0.03);
      ctx.beginPath(); ctx.ellipse(c[0], c[1], rr, rr * 0.6, 0, Math.PI, 0); ctx.fill();
    }
    leg(ctx, x0 + 0.06, 0.05); leg(ctx, x1 - 0.06, 0.05);
    const side = [tp(x0, 0, 0), tp(x0, 0, z1), tp(x0, -th, z1), tp(x0, -th, 0)];
    ctx.fillStyle = '#3b2213'; U.poly(ctx, side); ctx.fill(); ink(ctx, 1.8);
    const front = [tp(x0, 0, 0), tp(x1, 0, 0), tp(x1, -th, 0), tp(x0, -th, 0)];
    const fg = ctx.createLinearGradient(0, front[0][1], 0, front[2][1]);
    fg.addColorStop(0, '#a06a40'); fg.addColorStop(0.2, '#6e4227'); fg.addColorStop(1, '#40240f');
    ctx.fillStyle = fg; U.poly(ctx, front); ctx.fill(); ink(ctx, 2.2);
    const top = [tp(x0, 0, 0), tp(x1, 0, 0), tp(x1, 0, z1), tp(x0, 0, z1)];
    const tg = ctx.createLinearGradient(0, top[2][1], 0, top[0][1]);
    tg.addColorStop(0, '#7a4a2c'); tg.addColorStop(1, '#94603a');
    ctx.fillStyle = tg; U.poly(ctx, top); ctx.fill();
    ctx.save(); U.poly(ctx, top); ctx.clip();
    ctx.lineWidth = 1;
    for (let z = 0.004; z < z1; z += 0.0075) {
      ctx.strokeStyle = U.rgb(r() < 0.5 ? '#5a3420' : '#a87248', 0.18 + r() * 0.22);
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const x = x0 + (k / 20) * (x1 - x0), zz = z + 0.004 * U.noise(x * 9 + z * 40, 3);
        const p = tp(x, 0, zz);
        if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      }
      ctx.stroke();
    }
    ctx.restore();
    U.poly(ctx, top); ink(ctx, 2.2);
    ctx.strokeStyle = 'rgba(255,215,170,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(top[0][0] + 2, top[0][1] + 1.5); ctx.lineTo(top[1][0] - 2, top[1][1] + 1.5); ctx.stroke();
    T.tableTop = top;
  }
  function softShadow(ctx, pts, a, grow) {
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = `rgba(25,12,5,${a / 3})`;
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      U.poly(ctx, pts.map(([x, y]) => [cx + (x - cx) * (1 + grow * i), cy + (y - cy) * (1 + grow * i * 1.6) + 3]));
      ctx.fill();
    }
  }
  /** A crate of records on the floor by the table. */
  function crate(ctx, r) {
    const X0 = 0.2, X1 = 0.62, Z0 = 3.72, Z1 = 4.1, H = 0.3;
    ctx.fillStyle = 'rgba(30,18,10,0.35)';
    U.poly(ctx, [rp(X0 - 0.02, 0.002, Z0 - 0.02), rp(X1 + 0.06, 0.002, Z0 - 0.02), rp(X1 + 0.06, 0.002, Z1 + 0.04), rp(X0 - 0.02, 0.002, Z1 + 0.04)]); ctx.fill();
    const back = [rp(X0, H, Z1), rp(X1, H, Z1), rp(X1, 0, Z1), rp(X0, 0, Z1)];
    ctx.fillStyle = '#7a5733'; U.poly(ctx, back); ctx.fill(); ink(ctx, 1.4);
    const sleeves = ['#d24a3a', '#e0c070', '#2f5d8a', '#efe6d0', '#5d8a4f', '#1f1f24', '#c77fa0', '#e8873a', '#3d7f86', '#7d5aa6', '#b8b2a0', '#e1543f'];
    for (let i = 12; i >= 0; i--) {
      const Z = Z0 + 0.03 + i * 0.026, tilt = 0.012 * Math.sin(i * 2.3), top = H + 0.04 + ((i * 37) % 7) * 0.006;
      const a = rp(X0 + 0.03 + tilt, top, Z), b = rp(X1 - 0.03 + tilt, top + 0.004, Z), c = rp(X1 - 0.03, 0.02, Z), d = rp(X0 + 0.03, 0.02, Z);
      ctx.fillStyle = sleeves[i % sleeves.length]; U.poly(ctx, [a, b, c, d]); ctx.fill(); ink(ctx, 1.1, 0.7);
    }
    const side = [rp(X0, H, Z0), rp(X0, H, Z1), rp(X0, 0, Z1), rp(X0, 0, Z0)];
    ctx.fillStyle = '#6a4a2a'; U.poly(ctx, side); ctx.fill(); ink(ctx, 1.6);
    const front = [rp(X0, H * 0.72, Z0), rp(X1, H * 0.72, Z0), rp(X1, 0, Z0), rp(X0, 0, Z0)];
    ctx.fillStyle = '#a27a4c'; U.poly(ctx, front); ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,25,0.55)'; ctx.lineWidth = 1.5;
    for (const y of [0.07, 0.14]) { const a = rp(X0, y, Z0), b = rp(X1, y, Z0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    const ha = rp((X0 + X1) / 2 - 0.06, H * 0.6, Z0), hb = rp((X0 + X1) / 2 + 0.06, H * 0.48, Z0);
    ctx.fillStyle = '#4a3020'; ctx.fillRect(ha[0], ha[1], hb[0] - ha[0], hb[1] - ha[1]);
    U.poly(ctx, front); ink(ctx, 2);
  }

  function turntable(ctx, r) {
    const { x0, x1, z0, z1, h } = TT;
    softShadow(ctx, [tp(x0, 0, z0), tp(x1, 0, z0), tp(x1, 0, z1), tp(x0, 0, z1)], 0.45, 0.025);
    const sideL = [tp(x0, 0, z0), tp(x0, 0, z1), tp(x0, h, z1), tp(x0, h, z0)];
    ctx.fillStyle = '#3e2414'; U.poly(ctx, sideL); ctx.fill(); ink(ctx, 1.6);
    const front = [tp(x0, 0, z0), tp(x1, 0, z0), tp(x1, h, z0), tp(x0, h, z0)];
    const fg = ctx.createLinearGradient(front[0][0], 0, front[1][0], 0);
    fg.addColorStop(0, '#6b3f22'); fg.addColorStop(0.5, '#8a5630'); fg.addColorStop(1, '#5e361d');
    ctx.fillStyle = fg; U.poly(ctx, front); ctx.fill();
    ctx.save(); U.poly(ctx, front); ctx.clip();
    U.strokes(ctx, r, front[0][0], front[2][1], front[1][0] - front[0][0], front[0][1] - front[2][1], 90, ['#4a2a16', '#9a6438'], 30, 1, 0.3, 0, 0.05);
    ctx.restore();
    U.poly(ctx, front); ink(ctx, 2);
    const top = [tp(x0, h, z0), tp(x1, h, z0), tp(x1, h, z1), tp(x0, h, z1)];
    const dg = ctx.createLinearGradient(top[0][0], top[3][1], top[1][0], top[0][1]);
    dg.addColorStop(0, '#cfc8b8'); dg.addColorStop(0.45, '#ebe5d6'); dg.addColorStop(0.55, '#d8d1c0'); dg.addColorStop(1, '#b5ad9b');
    ctx.fillStyle = dg; U.poly(ctx, top); ctx.fill();
    ctx.save(); U.poly(ctx, top); ctx.clip();
    ctx.lineWidth = 0.6;
    for (let z = z0; z < z1; z += 0.004) {
      const a = tp(x0, h, z), b = tp(x1, h, z);
      ctx.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(120,110,95,0.15)';
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
    U.poly(ctx, top); ink(ctx, 2);
    // control row on the front: LED, previous, play/pause, next
    const led = tp(0.462, 0.05, z0);
    ctx.fillStyle = '#3a1d0e'; U.ell(ctx, led[0], led[1], 4, 4); ctx.fill();
    T.led = led;
    T.buttons = {};
    const icons = { prev: 0, play: 1, next: 2 };
    for (const [name, bx] of [['prev', 0.505], ['play', 0.56], ['next', 0.615]]) {
      const c = tp(bx, 0.045, z0), rr = 0.019 * ts(z0);
      ctx.fillStyle = 'rgba(20,10,5,0.5)'; U.ell(ctx, c[0], c[1] + 1.5, rr + 2, rr * 0.85 + 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, c[1] - rr, 0, c[1] + rr);
      bg.addColorStop(0, '#f0ebe0'); bg.addColorStop(1, '#a9a294');
      ctx.fillStyle = bg; U.ell(ctx, c[0], c[1], rr, rr * 0.85); ctx.fill(); ink(ctx, 1.4);
      ctx.fillStyle = '#3a2a1e';
      const s = rr * 0.42;
      ctx.beginPath();
      if (icons[name] === 0) { ctx.moveTo(c[0] + s * 0.6, c[1] - s); ctx.lineTo(c[0] - s * 0.4, c[1]); ctx.lineTo(c[0] + s * 0.6, c[1] + s); ctx.fill(); ctx.fillRect(c[0] - s * 0.8, c[1] - s, s * 0.35, s * 2); }
      else if (icons[name] === 2) { ctx.moveTo(c[0] - s * 0.6, c[1] - s); ctx.lineTo(c[0] + s * 0.4, c[1]); ctx.lineTo(c[0] - s * 0.6, c[1] + s); ctx.fill(); ctx.fillRect(c[0] + s * 0.45, c[1] - s, s * 0.35, s * 2); }
      else { ctx.moveTo(c[0] - s * 0.8, c[1] - s); ctx.lineTo(c[0] + s * 0.2, c[1]); ctx.lineTo(c[0] - s * 0.8, c[1] + s); ctx.fill(); ctx.fillRect(c[0] + s * 0.35, c[1] - s * 0.9, s * 0.28, s * 1.8); ctx.fillRect(c[0] + s * 0.8, c[1] - s * 0.9, s * 0.28, s * 1.8); }
      T.buttons[name] = { x: c[0], y: c[1], r: rr };
    }
    // VU meter window
    const va = tp(0.785, 0.072, z0), vb = tp(0.885, 0.018, z0);
    ctx.fillStyle = '#24150b'; ctx.fillRect(va[0] - 3, va[1] - 3, vb[0] - va[0] + 6, vb[1] - va[1] + 6);
    const vg = ctx.createLinearGradient(0, va[1], 0, vb[1]);
    vg.addColorStop(0, '#f6ebcd'); vg.addColorStop(1, '#e6d4a6');
    ctx.fillStyle = vg; ctx.fillRect(va[0], va[1], vb[0] - va[0], vb[1] - va[1]);
    const pv = [(va[0] + vb[0]) / 2, vb[1] - 3], R = (vb[1] - va[1]) * 0.85;
    T.vu = { x: pv[0], y: pv[1], r: R * 0.95, box: [va[0], va[1], vb[0] - va[0], vb[1] - va[1]] };
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 - 0.85 + (i / 10) * 1.7;
      ctx.strokeStyle = i > 7 ? '#c0392b' : '#3a2a1e';
      ctx.beginPath(); ctx.moveTo(pv[0] + Math.cos(a) * R * 0.78, pv[1] + Math.sin(a) * R * 0.78); ctx.lineTo(pv[0] + Math.cos(a) * R * (i % 5 ? 0.88 : 0.95), pv[1] + Math.sin(a) * R * (i % 5 ? 0.88 : 0.95)); ctx.stroke();
    }
    ctx.strokeStyle = '#3a2a1e'; ctx.beginPath(); ctx.arc(pv[0], pv[1], R * 0.82, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85); ctx.stroke();
    ctx.fillStyle = '#3a2a1e'; ctx.font = '600 6px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('VU', pv[0], pv[1] - R * 0.35);
    ctx.beginPath(); ctx.rect(va[0] - 3, va[1] - 3, vb[0] - va[0] + 6, vb[1] - va[1] + 6); ink(ctx, 1.6);
    // platter
    const pb = hEll(TT.cx, h, TT.cz, TT.R * 1.02), pt = hEll(TT.cx, h + 0.03, TT.cz, TT.R);
    ctx.fillStyle = 'rgba(40,30,20,0.5)'; U.ell(ctx, pb.x, pb.y + 2, pb.rx + 3, pb.ry + 2); ctx.fill();
    const sg = ctx.createLinearGradient(pb.x - pb.rx, 0, pb.x + pb.rx, 0);
    sg.addColorStop(0, '#6d6a64'); sg.addColorStop(0.3, '#d5d2cb'); sg.addColorStop(0.5, '#f3f1ec'); sg.addColorStop(0.75, '#a9a59d'); sg.addColorStop(1, '#5e5a54');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(pb.x, pb.y, pb.rx, pb.ry, 0, 0, Math.PI); ctx.lineTo(pt.x - pt.rx, pt.y); ctx.ellipse(pt.x, pt.y, pt.rx, pt.ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ink(ctx, 1.6);
    ctx.fillStyle = 'rgba(40,40,40,0.55)';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI;
      const x = pb.x + Math.cos(a) * pb.rx, yy = U.lerp(pt.y, pb.y, 0.5) + Math.sin(a) * pb.ry;
      if (Math.sin(a) > 0.05) ctx.fillRect(x - 0.6, yy - 2.5, 1.2, 2.5);
    }
    ctx.fillStyle = '#26221f'; U.ell(ctx, pt.x, pt.y, pt.rx, pt.ry); ctx.fill();
    // tonearm base, pillar and rest
    const pv2 = hEll(TT.pivot[0], h, TT.pivot[1], 0.045);
    ctx.fillStyle = '#7d786e'; U.ell(ctx, pv2.x, pv2.y + 1.5, pv2.rx, pv2.ry); ctx.fill();
    ctx.fillStyle = '#d9d4ca'; U.ell(ctx, pv2.x, pv2.y, pv2.rx, pv2.ry); ctx.fill(); ink(ctx, 1.4);
    cylT(ctx, TT.pivot[0], TT.pivot[1], 0.016, h, 0.14, ['#f2efe9', '#c9c4ba', '#7b766c'], '#e4e0d8', 1.2);
    const rs = tp(TT.rest[0], h, TT.rest[1]), re = tp(TT.rest[0], 0.13, TT.rest[1]);
    ctx.strokeStyle = '#8c877d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rs[0], rs[1]); ctx.lineTo(re[0], re[1]); ctx.stroke();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(re[0] - 5, re[1] - 3); ctx.lineTo(re[0] - 4, re[1]); ctx.lineTo(re[0] + 4, re[1]); ctx.lineTo(re[0] + 5, re[1] - 3); ctx.stroke();
    const cl = tp(0.895, 0.15, 0.36), cl0 = tp(0.895, h, 0.36);
    ctx.strokeStyle = '#9b968c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cl0[0], cl0[1]); ctx.lineTo(cl[0], cl[1]); ctx.stroke();
    ctx.fillStyle = '#e6e1d7'; ctx.fillRect(cl[0] - 2, cl[1] - 2, 9, 3);
    T.plinth = [tp(x0, 0, z0), tp(x1, 0, z0), tp(x1, h, z1), tp(x0, h, z1)];
  }

  function herbPot(ctx, r, x, z, kind) {
    cylT(ctx, x, z, 0.06, 0, 0.1, ['#c9774a', '#b0603a', '#7a3c22'], '#4a3020', 1.6);
    const rim = hEll(x, 0.1, z, 0.066), rimB = hEll(x, 0.085, z, 0.066);
    ctx.fillStyle = '#c27048';
    ctx.beginPath(); ctx.ellipse(rimB.x, rimB.y, rimB.rx, rimB.ry, 0, 0, Math.PI); ctx.lineTo(rim.x - rim.rx, rim.y); ctx.ellipse(rim.x, rim.y, rim.rx, rim.ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ink(ctx, 1.4);
    const top = tp(x, 0.1, z), k = ts(z);
    const n = kind === 'basil' ? 34 : 52, R = 0.085 * k, Hh = 0.13 * k;
    const cols = kind === 'basil' ? ['#3f8530', '#4f9a3a', '#62ad48', '#357028'] : ['#2f6a2c', '#3f7f35', '#559a44', '#6fb455'];
    const lv = [];
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, v = Math.pow(r(), 0.7);
      const lx = top[0] + u * R, ly = top[1] - 4 - (1 - u * u) * Hh * v - Hh * 0.15;
      lv.push([lx, ly, r(), v]);
    }
    lv.sort((a, b) => a[3] - b[3]);
    for (const [lx, ly] of lv) { ctx.strokeStyle = '#3f6a2c'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(top[0] + (lx - top[0]) * 0.3, top[1] - 2); ctx.lineTo(lx, ly); ctx.stroke(); }
    for (const [lx, ly, q, v] of lv) {
      ctx.fillStyle = cols[Math.min(cols.length - 1, (v * cols.length) | 0)];
      ctx.save(); ctx.translate(lx, ly); ctx.rotate((q - 0.5) * 2.2);
      const s = kind === 'basil' ? 1.35 : 1.05;
      ctx.beginPath(); ctx.moveTo(-7 * s, 0); ctx.quadraticCurveTo(0, -5 * s, 7 * s, 0); ctx.quadraticCurveTo(0, 5 * s, -7 * s, 0); ctx.fill(); ink(ctx, 0.9, 0.6);
      ctx.strokeStyle = 'rgba(210,240,170,0.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-5 * s, 0); ctx.lineTo(5 * s, 0); ctx.stroke();
      ctx.restore();
    }
  }

  function herbs(ctx, r) {
    herbPot(ctx, r, 1.08, 0.62, 'mint');
    herbPot(ctx, r, 1.17, 0.4, 'basil');
  }
  function tableBits(ctx, r) {
    // the "now playing" sleeve lies on the table (cover drawn live in fg.js), on top of another
    const sl = (x0, z0, x1, z1, rot) => ({ a: tp(x0 + rot, 0.004, z1), b: tp(x1 + rot, 0.004, z1 - 0.02), d: tp(x0, 0.004, z0), c: tp(x1, 0.004, z0 - 0.02) });
    const under = sl(0.1, 0.1, 0.41, 0.41, -0.02);
    ctx.fillStyle = 'rgba(25,12,5,0.3)'; U.poly(ctx, [under.a, under.b, under.c, under.d].map(([x, y]) => [x + 4, y + 4])); ctx.fill();
    ctx.fillStyle = '#2f5d8a'; U.poly(ctx, [under.a, under.b, under.c, under.d]); ctx.fill(); ink(ctx, 1.6);
    ctx.fillStyle = '#e0c070'; U.poly(ctx, [tp(0.12, 0.005, 0.14), tp(0.39, 0.005, 0.135), tp(0.39, 0.005, 0.18), tp(0.12, 0.005, 0.185)]); ctx.fill();
    T.sleeve = sl(0.07, 0.115, 0.375, 0.425, 0.015);
    // a spare record leaning... lying flat with its sleeve
    const e = hEll(1.06, 0.004, 0.17, 0.12);
    ctx.fillStyle = 'rgba(25,12,5,0.35)'; U.ell(ctx, e.x + 3, e.y + 3, e.rx, e.ry); ctx.fill();
    ctx.fillStyle = '#1c1a19'; U.ell(ctx, e.x, e.y, e.rx, e.ry); ctx.fill(); ink(ctx, 1.4);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.8;
    for (let i = 1; i < 6; i++) { U.ell(ctx, e.x, e.y, e.rx * (0.45 + i * 0.09), e.ry * (0.45 + i * 0.09)); ctx.stroke(); }
    ctx.fillStyle = '#d9643a'; U.ell(ctx, e.x, e.y, e.rx * 0.36, e.ry * 0.36); ctx.fill();
    ctx.fillStyle = '#f4e4c4'; U.ell(ctx, e.x, e.y, 2.5, 1.5); ctx.fill();
    // loose mint leaves
    const greens = ['#3f7f35', '#559a44', '#6fb455'];
    for (let i = 0; i < 4; i++) {
      const p = tp(0.4 + i * 0.07 + r() * 0.03, 0.002, 0.05 + (i % 2) * 0.04);
      ctx.fillStyle = greens[i % 3];
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(r() * 3);
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); ink(ctx, 0.8, 0.5);
      ctx.restore();
    }
  }

  // ---------------- the whole unlit terrace ----------------
T.drawBase = function (ctx, opts) {
    const r = U.rng(2024);
    wall(ctx, r);
    clockFace(ctx);
    shelf(ctx, r);
    weatherFrame(ctx, opts);
    parapet(ctx, r);
    plankScreen(ctx, r);
    flowerBox(ctx, r);
    pothosWall(ctx, r);
    bougainvillea(ctx, r);
    pergola(ctx, r);
    floor(ctx, r);
    post(ctx, r);
    vine(ctx, r);
    rug(ctx, r);
    fallenLeaves(ctx, r);
    floorPots(ctx, r);
    teaTable(ctx, r);
    burner(ctx);
    potSupports(ctx, false);
    teapot(ctx);
    potSupports(ctx, true);
    teaGlass(ctx, r);
    bigPlant(ctx, r);
    table(ctx, r);
    crate(ctx, r);
    herbs(ctx, r);
    turntable(ctx, r);
    tableBits(ctx, r);
    // a painterly grain over everything, so flat fills don't look flat
    U.applyTexture(ctx, T.tex || (T.tex = U.paintTexture(768, 7)), 0.85);
  };

  // ---------------- lighting ----------------
  const LM = { w: 512, h: 302 };
  let lightData = null;
  T.lightAt = function (x, y) {
    if (!lightData) return [1, 1, 1];
    const ix = U.clamp(((x + 64) / 4) | 0, 0, LM.w - 1), iy = U.clamp(((y + 64) / 4) | 0, 0, LM.h - 1);
    const i = (iy * LM.w + ix) * 4;
    return [lightData[i] / 255, lightData[i + 1] / 255, lightData[i + 2] / 255];
  };

  /** How sunlit a point under the pergola is (leaf dapple), 0..1. */
function canopy(X, Z) {
    if (Z > PZ || Z < 1.2) return 1;
    let dmin = 9;
    for (const rx of RAFTERS) {
      if (Math.abs(X - rx) < 0.06) return 0;
      dmin = Math.min(dmin, Math.abs(X - rx - Math.sin(Z * 3.1 + rx) * 0.16));
    }
    if (X > 0.4 && X < 4.6 && Z > 3.3) return fbm2(X * 7, Z * 9, 9) > 0.78 ? 0.6 : 0;
    const leafy = (dmin < 0.26 && X < 0.6) || Z > PZ - 0.28;
    if (leafy && fbm2(X * 1.3 + 0.3, Z * 2.2, 6) > 0.34) return 0.1 + U.smooth(0.62, 0.5, fbm2(X * 5, Z * 7, 3)) * 0.45;
    return 1;
  }
  function sunDir(P) {
    const tanE = Math.tan((Math.max(P.el, 0.8) * Math.PI) / 180);
    // afternoon sun ahead (west, +Z) and a little left; morning sun behind and to the right
    return P.pm ? { hz: 1, hx: (P.sun.x - 960) / 1226, tanE } : { hz: -1, hx: 0.25, tanE };
  }
  /** Direct sun on the floor at (X, Z), with the railing's, post's and pergola's shadows. */
  function sunOnFloor(X, Z, d) {
    if (d.hz > 0) {
      const t1 = (PZ - Z) / d.hz, Xp = X + t1 * d.hx, Yp = t1 * d.tanE;
      if (Xp > XW - 0.02) return 0;
      if (Xp < POST.X - 0.08 && Yp < 3.0) { const m = (((Xp + 5.2) % 0.16) + 0.16) % 0.16; if (m < 0.14) return 0; }
      if (Yp < 1.02) return 0; // the solid parapet
      if (Yp < 1.34 && Xp > -4.66 && Xp < -3.8) return 0.12; // flowers on it
      if (Yp < 1.3 && Math.abs(Xp + 2.62) < 0.12) return 0.2; // the pothos pot
      const tP = (POST.Z - Z) / d.hz, Xq = X + tP * d.hx, Yq = tP * d.tanE;
      if (tP > 0 && Math.abs(Xq - POST.X) < POST.w / 2 + 0.02 && Yq < BEAM.y0) return 0;
      // chair (woven, mostly shade) and tea table
      for (const [cx, cz, hw, h0, h1] of [[-1.2, 4.6, 0.42, 0.5, 1.9], [TEA.X, TEA.Z, TEA.half, TEA.top - 0.12, TEA.top]]) {
        const tc = (cz - Z) / d.hz, Xc = X + tc * d.hx, Yc = tc * d.tanE;
        if (tc > 0 && Math.abs(Xc - cx) < hw && Yc > h0 && Yc < h1) return 0.1;
      }
      if (Yp < BEAM.y0) return 1;
      if (Yp < BEAM.y1 + 0.05) return 0;
      const tc = (3.4 - 0) / d.tanE, Zc = Z + tc * d.hz, Xc = X + tc * d.hx;
      return canopy(Xc, Zc);
    }
    // morning: the sun is behind us, low over the far side of the roof (a 1 m railing at Z = 0.4)
    if ((Z - 0.4) * d.tanE < 1.0) return 0;
    const tc = 3.4 / d.tanE, Zc = Z + tc * d.hz, Xc = X + tc * d.hx;
    return canopy(Xc, Zc);
  }

  function sunPatch(P, d) {
    const W = 960, y0 = Math.floor(T.floorY), H = Math.ceil((1090 - y0) / 2);
    const c = U.canvas(W, H), x = c.getContext('2d');
    const img = x.createImageData(W, H), px = img.data;
    const col = P.sun.col;
    for (let j = 0; j < H; j++) {
      const sy = y0 + j * 2 + 1, Z = (F * 1.9) / (sy - G.HZ);
      if (Z > PZ) continue;
      for (let i = 0; i < W; i++) {
        const sx = i * 2 + 1, X = ((sx - 960) * Z) / F;
        if (X > XW && Z > PZ - 0.01) continue;
        if (sx > 985 && sx < 1850 && sy > 830) continue; // under the turntable table
        const v = sunOnFloor(X, Z, d);
        if (v <= 0) continue;
        const k = (j * W + i) * 4;
        px[k] = col[0]; px[k + 1] = col[1]; px[k + 2] = col[2]; px[k + 3] = (255 * v) | 0;
      }
    }
    x.putImageData(img, 0, 0);
    return { c, x0: 0, y0, w: W * 2, h: H * 2 };
  }

  function sunStrength(P) {
    // direct sun reaching the terrace: fades in after sunrise and out at sunset
    return U.smooth(0.3, 5, P.el) * (P.pm ? 1 : 0.85);
  }

  function buildLight(P, st) {
    const c = U.canvas(LM.w, LM.h), x = c.getContext('2d');
    const img = x.createImageData(LM.w, LM.h), d8 = img.data;
    const amb = P.amb, sky = U.mix(P.hor, P.mid, 0.5);
    const sun = sunStrength(P), dir = sunDir(P), scol = U.scale(P.sun.col, 1 / 255);
    const wallX = T.wallX, fy = T.floorY, rail = T.railTop;
    const tt = T.tableTop;
    for (let j = 0; j < LM.h; j++) {
      const y = j * 4 - 64 + 2;
      for (let i = 0; i < LM.w; i++) {
        const xx = i * 4 - 64 + 2;
        let r = amb[0], g = amb[1], b = amb[2];
        // open sky above lights everything a little (less under the pergola and mat)
        const under = y < T.beamY + 20 ? 0.35 : xx > wallX - 40 && y < fy ? 0.55 : 0.75;
        const sk = 0.14 * (0.25 + 0.75 * P.day) * under;
        r += sky[0] / 255 * sk; g += sky[1] / 255 * sk; b += sky[2] / 255 * sk;
        let s = 0;
        if (sun > 0.001) {
          if (tt && U.inPoly(xx, y, tt)) {
            // turntable table, in the room's shadow when the sun is low in the west
            const k = P.pm ? 1 - U.smooth(4, 22, 30 - P.el) * 0.9 : 1;
            s = canopy(0.5 + (xx - 1100) / 400, 3.0 + (820 - y) / 200) * 0.8 * k;
          } else if (xx >= wallX && y < fy) {
            // the rooftop room's wall faces east: morning sun through the vine
            if (!P.pm) { const Zc = PZ - (3.4 - 1.5) / dir.tanE; s = canopy(((xx - 960) * PZ) / F - (PZ - Zc) * dir.hx, Zc) * 0.8 * U.smooth(4, 14, P.el); }
            else s = 0;
          } else if (y > rail && y < fy) {
            // railing face and things standing in front of it
            if (!P.pm) s = canopy(((xx - 960) * 5) / F, 3.6) * 0.8;
            else s = 0.06;
          } else if (y < rail) {
            s = P.pm ? 0.25 * U.smooth(0, 12, P.el) : 0.3; // pergola wood, rim-lit
          }
          s *= sun;
        }
        r += scol[0] * s * 0.5; g += scol[1] * s * 0.5; b += scol[2] * s * 0.5;
        const k = (j * LM.w + i) * 4;
        d8[k] = Math.min(255, r * 255); d8[k + 1] = Math.min(255, g * 255); d8[k + 2] = Math.min(255, b * 255); d8[k + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    x.setTransform(0.25, 0, 0, 0.25, 16, 16);
    x.globalCompositeOperation = 'lighter';
    // golden hour: warm light pouring in over the railing from the low sun
    if (P.golden > 0.02) {
      U.radial(x, P.sun.x, Math.max(P.sun.y, 320), 1250, U.scale(P.sun.col, 0.3 * P.golden), 1);
      U.radial(x, P.sun.x + 200, 700, 700, U.scale(P.sun.col, 0.18 * P.golden), 1);
    }
    // moonlight
    if (P.moon.alpha > 0.02) { x.fillStyle = U.rgb(U.scale([120, 140, 200], 0.16 * P.moon.alpha * P.moon.illum)); x.fillRect(-64, -64, 2048, 1208); }
    const lan = st.lanternLevel, str = st.stringLevel;
    if (lan > 0.01) {
      const [lx, ly] = [T.lanternAnchor[0], T.lanternAnchor[1] + 210];
      U.radial(x, lx, ly, 980, U.scale([255, 168, 92], 0.72 * lan), 1);
      U.radial(x, lx + 160, ly + 360, 560, U.scale([220, 140, 80], 0.45 * lan), 1);
      U.radial(x, lx, ly, 330, U.scale([255, 190, 120], 0.4 * lan), 1);
    }
    if (str > 0.01) {
      for (let sx = 40; sx < T.wallX; sx += 150) U.radial(x, sx, 260, 330, U.scale([255, 176, 104], 0.2 * str), 1);
      U.radial(x, 560, 900, 700, U.scale([255, 170, 100], 0.22 * str), 1);
    }
    if (st.flame && P.day < 0.6) {
      const fe = T.flameEll();
      U.radial(x, fe.x, fe.y, 170, U.scale([255, 150, 80], 0.22 * (1 - P.day)), 1);
      U.radial(x, fe.x, fe.y, 70, U.scale([110, 140, 255], 0.2 * (1 - P.day)), 1);
    }
    lightData = x.getImageData(0, 0, LM.w, LM.h).data;
    const patch = sun > 0.01 ? sunPatch(P, dir) : null;
    return { c, patch, sun };
  }

  function glows(ctx, P, L, st) {
    if (L.patch) {
      // sunlight on the floor: multiply alone can't brighten, so add it
      ctx.save();
      ctx.beginPath(); ctx.rect(-40, T.floorY, 2000, 300); ctx.clip();
      ctx.globalAlpha = 0.34 * L.sun;
      ctx.filter = 'blur(1px)';
      ctx.drawImage(L.patch.c, L.patch.x0, L.patch.y0, L.patch.w, L.patch.h);
      ctx.restore();
    }
    if (P.golden > 0.05) {
      // sunlit top edges: the railing, the chair's back and the tea table
      const rg = ctx.createLinearGradient(330, 0, T.wallX, 0);
      rg.addColorStop(0, U.rgb(P.sun.col, 0.32 * P.golden)); rg.addColorStop(1, U.rgb(P.sun.col, 0.08 * P.golden));
      ctx.strokeStyle = rg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(330, T.railTop + 1.5); ctx.lineTo(T.wallX - 20, T.railTop + 1.5); ctx.stroke();
      const g = ctx.createLinearGradient(0, T.beamY, 0, T.beamY + 420);
      g.addColorStop(0, U.rgb(P.sun.col, 0)); g.addColorStop(1, U.rgb(P.sun.col, 0.07 * P.golden));
      ctx.fillStyle = g; ctx.fillRect(-40, T.beamY, T.wallX + 40, 420);
    }
    if (T.led) U.radial(ctx, T.led[0], T.led[1], 9, [255, 170, 60], 0.5);
    if (st.lanternLevel > 0.01 && T.vu) U.radial(ctx, T.vu.x, T.vu.y - 12, 40, [255, 190, 110], 0.28 * st.lanternLevel);
  }

  /** Light the cached base onto a fresh canvas for this hour. */
  T.bake = function (ctx, base, P, vt, st) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    const L = buildLight(P, st);
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingQuality = 'high';
    vt(ctx);
    ctx.drawImage(L.c, -64, -64, 2048, 1208);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    vt(ctx);
    glows(ctx, P, L, st);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };
})();
