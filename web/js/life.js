/* Life outside, animated every frame: swaying palms, cows, egrets, a farmer
   walking the canal path, a cyclist riding it, a felucca, pigeons, flocks,
   oven smoke, water shimmer and fireflies. */
(function () {
  'use strict';
  const { U, G } = WP;
  const Life = (WP.Life = {});
  const C = (...a) => WP.Land.C(...a);
  const Land = WP.Land;

  // ----- animated palms (nearest ones) -----
  const palms = [
    { x: 385, D: 140, h: 14, lean: 0.04 },
    { x: 560, D: 112, h: 13.5, lean: -0.05 },
    { x: 935, D: 90, h: 13, lean: -0.04 },
    { x: 120, D: 72, h: 15, lean: 0.07 },
    { x: 1100, D: 76, h: 14, lean: -0.06 },
    { x: 760, D: 60, h: 15, lean: 0.06 },
    { x: 240, D: 52, h: 14.5, lean: -0.08 },
    { x: 905, D: 45, h: 15.5, lean: 0.09 },
  ];
  (function initPalms() {
    const r = U.rng(31);
    palms.forEach((p, i) => {
      p.seed = i * 17 + 3;
      p.fronds = [];
      const n = p.D < 70 ? 22 : 16;
      for (let j = 0; j < n; j++) {
        p.fronds.push({ th: (j / n) * Math.PI * 2 + r() * 0.35, ph: -0.55 + r() * 1.25, len: 3.6 + r() * 1.5, ph0: r() * 6.28, sp: 0.35 + r() * 0.4 });
      }
      p.fronds.sort((a, b) => Math.sin(b.th) - Math.sin(a.th));
      p.dates = p.D < 70 ? 2 : 0;
    });
  })();

  function drawPalm(ctx, p, t, wind) {
    const s = G.gs(p.D), by = G.gy(p.D), H = p.h * s;
    const sway = (Math.sin(t * 0.33 + p.seed) * 0.5 + wind) * 0.006 * H;
    const tx = p.x + p.lean * H + sway, ty = by - H;
    const n = 14, Lp = [], Rp = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = U.lerp(p.x, tx, u) + Math.sin(u * Math.PI) * p.lean * H * -0.12 + sway * u * u * 0.3;
      const y = by - H * u, w = U.lerp(0.32, 0.22, u) * s;
      Lp.push([x - w, y]); Rp.push([x + w, y]);
    }
    ctx.fillStyle = C('#66513f', p.D);
    U.poly(ctx, Lp.concat(Rp.reverse()));
    ctx.fill();
    if (s > 9) {
      ctx.strokeStyle = C('#3f3126', p.D, 0.55);
      ctx.lineWidth = Math.max(0.6, 0.05 * s);
      ctx.beginPath();
      for (let i = 1; i < n * 3; i++) {
        const u = i / (n * 3);
        const x = U.lerp(p.x, tx, u) + Math.sin(u * Math.PI) * p.lean * H * -0.12 + sway * u * u * 0.3;
        const y = by - H * u, w = U.lerp(0.32, 0.22, u) * s;
        ctx.moveTo(x - w, y + 0.06 * s); ctx.lineTo(x + w, y - 0.06 * s);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = C('#8a7550', p.D);
    ctx.lineWidth = Math.max(0.6, 0.12 * s);
    for (let i = 0; i < 6; i++) {
      const a = -0.5 + i * 0.2;
      ctx.beginPath(); ctx.moveTo(tx, ty + 0.3 * s);
      ctx.quadraticCurveTo(tx + Math.sin(a) * 1.4 * s, ty + 1.0 * s, tx + Math.sin(a) * 1.8 * s, ty + 2.6 * s);
      ctx.stroke();
    }
    const lw = Math.max(0.55, 0.045 * s);
    for (const f of p.fronds) {
      const th = f.th + Math.sin(t * f.sp + f.ph0) * 0.05;
      const ph = f.ph + Math.sin(t * f.sp * 1.3 + f.ph0) * 0.04;
      const dx = Math.cos(th) * Math.cos(ph), up = Math.sin(ph) * 0.95;
      const L = f.len * s, droop = 0.5 + 0.08 * Math.sin(t * 0.7 + f.ph0);
      const push = wind * 0.07 * L;
      const bk = Math.sin(th) > 0.25;
      ctx.strokeStyle = C(bk ? '#30502a' : '#4f7838', p.D, 1, 0.92 + (f.ph0 % 0.16));
      ctx.lineWidth = lw;
      ctx.beginPath();
      let px = tx, py = ty;
      ctx.moveTo(tx, ty);
      const pts = [];
      for (let i = 1; i <= 10; i++) {
        const u = i / 10;
        const x = tx + dx * L * u + push * u * u, y = ty - up * L * u + droop * L * u * u;
        pts.push([x, y, x - px, y - py]);
        ctx.lineTo(x, y);
        px = x; py = y;
      }
      const nl = s > 15 ? 2 : 1;
      for (let k = 0; k < pts.length; k++) {
        const [x, y, vx, vy] = pts[k];
        const vl = Math.hypot(vx, vy) || 1, tX = vx / vl, tY = vy / vl;
        const u = (k + 1) / 10, ll = L * 0.2 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.9 + 0.15);
        for (let j = 0; j < nl; j++) {
          const ox = x - vx * (j / nl), oy = y - vy * (j / nl);
          for (const sgn of [-1, 1]) {
            const lx = -tY * sgn * 0.75 + tX * 0.55, ly = tX * sgn * 0.75 + tY * 0.55 + 0.55;
            const l2 = Math.hypot(lx, ly);
            ctx.moveTo(ox, oy);
            ctx.lineTo(ox + (lx / l2) * ll, oy + (ly / l2) * ll);
          }
        }
      }
      ctx.stroke();
    }
    if (p.dates) {
      for (let i = 0; i < p.dates; i++) {
        const a = -0.6 + i * 1.2;
        const cx = tx + Math.sin(a) * 0.55 * s, cy = ty + 0.7 * s;
        ctx.fillStyle = C('#8a4a1e', p.D);
        U.ell(ctx, cx, cy + 0.4 * s, 0.22 * s, 0.38 * s); ctx.fill();
        ctx.fillStyle = C('#b86a2a', p.D, 0.8);
        U.ell(ctx, cx - 0.06 * s, cy + 0.3 * s, 0.1 * s, 0.18 * s); ctx.fill();
      }
    }
  }

  // ----- cows -----
  const cows = [
    { x: 880, D: 66, col: '#a5683a', patch: '#efe6d6', dir: 1, ph: 0, sp: 0.06, min: 820, max: 1060 },
    { x: 975, D: 70, col: '#c08550', patch: null, dir: -1, ph: 2.1, sp: 0.05, min: 840, max: 1080 },
    { x: 1030, D: 63, col: '#6e4630', patch: '#e8dfcf', dir: -1, ph: 4.2, sp: 0.07, min: 860, max: 1100 },
  ];
  function drawCow(ctx, c, t, P) {
    const s = G.gs(c.D), by = G.gy(c.D);
    const resting = P.activity < 0.3;
    const graze = resting ? 0 : U.smooth(-0.35, 0.35, Math.sin(t * c.sp + c.ph));
    const chew = Math.sin(t * 5 + c.ph) * 0.03 * graze;
    const swish = Math.sin(t * 1.7 + c.ph) * Math.max(0, Math.sin(t * 0.3 + c.ph * 2)) * 0.25;
    ctx.save();
    ctx.translate(c.x, by);
    ctx.scale(c.dir * s, s);
    ctx.fillStyle = C('#203018', c.D, 0.35);
    U.ell(ctx, 0, 0, 1.25, 0.18); ctx.fill();
    const body = C(c.col, c.D), dark = C(c.col, c.D, 1, 0.68);
    if (resting) {
      ctx.fillStyle = body; U.ell(ctx, -0.05, -0.45, 0.95, 0.42); ctx.fill();
      ctx.fillStyle = dark; U.ell(ctx, 0.85, -0.6, 0.28, 0.2); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const lx of [-0.72, -0.55, 0.42, 0.58]) { ctx.moveTo(lx, -0.75); ctx.lineTo(lx + 0.02, 0); }
    ctx.stroke();
    ctx.fillStyle = body;
    U.ell(ctx, -0.05, -1.0, 0.86, 0.34); ctx.fill();
    U.ell(ctx, 0.45, -1.12, 0.32, 0.27); ctx.fill();
    if (c.patch) { ctx.fillStyle = C(c.patch, c.D); U.ell(ctx, -0.35, -0.98, 0.3, 0.2, 0.3); ctx.fill(); }
    ctx.fillStyle = C('#ffffff', c.D, 0.12); U.ell(ctx, 0, -1.22, 0.6, 0.1); ctx.fill();
    const hx = U.lerp(1.08, 1.02, graze), hy = U.lerp(-1.32, -0.32, graze) + chew;
    ctx.strokeStyle = body; ctx.lineWidth = 0.34;
    ctx.beginPath(); ctx.moveTo(0.55, -1.12); ctx.quadraticCurveTo(0.95, -1.2 + graze * 0.4, hx - 0.05, hy); ctx.stroke();
    ctx.fillStyle = body;
    U.ell(ctx, hx, hy + 0.04, 0.24, 0.15, graze * 1.2 + 0.3); ctx.fill();
    ctx.fillStyle = dark;
    U.ell(ctx, hx + 0.16, hy + 0.12 + graze * 0.05, 0.09, 0.07); ctx.fill();
    U.ell(ctx, hx - 0.12, hy - 0.12, 0.1, 0.05, -0.4); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(-0.88, -1.15); ctx.quadraticCurveTo(-1.02 + swish * 0.3, -0.8, -0.98 + swish, -0.42); ctx.stroke();
    ctx.restore();
  }

  // ----- egrets -----
  const egrets = [
    { x: 900, D: 68, dir: 1, ph: 1 }, { x: 940, D: 64.5, dir: -1, ph: 2.5 }, { x: 1065, D: 67, dir: 1, ph: 4 },
  ];
  function drawEgret(ctx, e, t) {
    const s = G.gs(e.D), by = G.gy(e.D);
    const peck = U.smooth(0.7, 0.95, Math.sin(t * 0.8 + e.ph * 3));
    const step = Math.sin(t * 3 + e.ph);
    ctx.save();
    ctx.translate(e.x, by);
    ctx.scale(e.dir * s, s);
    ctx.strokeStyle = C('#b08d3a', e.D);
    ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(-0.04, -0.42); ctx.lineTo(-0.06 + step * 0.04, 0); ctx.moveTo(0.04, -0.42); ctx.lineTo(0.06 - step * 0.04, 0); ctx.stroke();
    ctx.fillStyle = C('#f4f2ea', e.D);
    U.ell(ctx, 0, -0.55, 0.22, 0.13, -0.25); ctx.fill();
    const hx = U.lerp(0.22, 0.34, peck), hy = U.lerp(-0.85, -0.25, peck);
    ctx.strokeStyle = C('#f4f2ea', e.D); ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(0.14, -0.6); ctx.quadraticCurveTo(0.08, -0.78 + peck * 0.3, hx, hy); ctx.stroke();
    U.ell(ctx, hx, hy, 0.06, 0.045); ctx.fill();
    ctx.strokeStyle = C('#e0b040', e.D); ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.moveTo(hx + 0.04, hy); ctx.lineTo(hx + 0.18, hy + 0.03 + peck * 0.08); ctx.stroke();
    ctx.restore();
  }

  // ----- farmer in a blue galabeya, strolling the canal path -----
  const farmer = { D: 58, dirD: 1, walking: false, timer: 6, phase: 0, min: 50, max: 74, x: 0, by: 0, face: 1 };
  function drawFarmer(ctx, f) {
    const s = G.gs(f.D), by = f.by;
    const st = f.walking ? Math.sin(f.phase) : 0;
    ctx.save();
    ctx.translate(f.x, by);
    ctx.scale(s * f.face, s);
    ctx.fillStyle = C('#203018', f.D, 0.3);
    U.ell(ctx, 0, 0, 0.35, 0.07); ctx.fill();
    ctx.fillStyle = C('#3a2a1e', f.D);
    U.ell(ctx, -0.08 + st * 0.12, -0.03, 0.1, 0.04); ctx.fill();
    U.ell(ctx, 0.08 - st * 0.12, -0.03, 0.1, 0.04); ctx.fill();
    const robe = C('#46739e', f.D), robeD = C('#46739e', f.D, 1, 0.75);
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(-0.17, -1.42); ctx.lineTo(0.17, -1.42);
    ctx.quadraticCurveTo(0.3, -0.7, 0.3 + st * 0.05, -0.08);
    ctx.lineTo(-0.27 + st * 0.05, -0.08);
    ctx.quadraticCurveTo(-0.28, -0.7, -0.17, -1.42);
    ctx.fill();
    ctx.fillStyle = robeD;
    ctx.beginPath(); ctx.moveTo(-0.05, -1.35); ctx.quadraticCurveTo(-0.22, -0.7, -0.24 + st * 0.05, -0.08); ctx.lineTo(-0.12, -0.08); ctx.quadraticCurveTo(-0.1, -0.7, -0.05, -1.35); ctx.fill();
    U.ell(ctx, -0.14, -0.88, 0.09, 0.14); ctx.fill();
    // a hoe over the shoulder
    ctx.strokeStyle = C('#7a5a38', f.D); ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(-0.45, -1.0); ctx.lineTo(0.35, -1.55); ctx.stroke();
    ctx.fillStyle = C('#5a5550', f.D); ctx.fillRect(-0.52, -1.04, 0.12, 0.2);
    ctx.fillStyle = C('#6e4a32', f.D);
    U.ell(ctx, 0.03, -1.55, 0.1, 0.12); ctx.fill();
    ctx.fillStyle = C('#efece4', f.D);
    U.ell(ctx, 0.01, -1.64, 0.13, 0.08); ctx.fill();
    ctx.restore();
  }

  // ----- cyclist riding the canal path into the distance (or back) -----
  const bike = { active: false, D: 30, dirD: 1, next: 20, v: 3.6, ped: 0, face: 1, x: 0, by: 0 };
  function drawBike(ctx, b, s) {
    ctx.save();
    ctx.translate(b.x, b.by);
    ctx.scale(s * b.face, s);
    const dark = C('#2c2622', b.D);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.05;
    for (const wx of [-0.52, 0.52]) {
      U.ell(ctx, wx, -0.33, 0.32, 0.32); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = b.ped * 0.8 + (i * Math.PI) / 3;
        ctx.moveTo(wx + Math.cos(a) * 0.3, -0.33 + Math.sin(a) * 0.3);
        ctx.lineTo(wx - Math.cos(a) * 0.3, -0.33 - Math.sin(a) * 0.3);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(-0.52, -0.33); ctx.lineTo(-0.05, -0.33); ctx.lineTo(0.38, -0.82); ctx.lineTo(-0.15, -0.8); ctx.lineTo(-0.05, -0.33);
    ctx.moveTo(-0.15, -0.8); ctx.lineTo(-0.52, -0.33);
    ctx.moveTo(0.38, -0.82); ctx.lineTo(0.52, -0.33);
    ctx.moveTo(0.38, -0.82); ctx.lineTo(0.33, -0.98); ctx.lineTo(0.22, -0.98);
    ctx.stroke();
    if (b.rider !== false) {
      const kx = Math.cos(b.ped) * 0.17, ky = Math.sin(b.ped) * 0.17;
      const robe = C('#d9d2c2', b.D), robeD = C('#a49c8a', b.D);
      ctx.strokeStyle = robeD; ctx.lineWidth = 0.14;
      ctx.beginPath(); ctx.moveTo(-0.12, -0.9); ctx.lineTo(0.12 + kx * 0.4, -0.62); ctx.lineTo(-0.05 + kx, -0.33 + ky); ctx.stroke();
      ctx.fillStyle = robe;
      ctx.beginPath(); ctx.moveTo(-0.28, -0.88); ctx.lineTo(0.05, -1.48); ctx.lineTo(0.22, -1.42); ctx.lineTo(0.18, -0.6); ctx.lineTo(-0.3, -0.62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = robe; ctx.lineWidth = 0.1;
      ctx.beginPath(); ctx.moveTo(0.12, -1.35); ctx.lineTo(0.27, -0.98); ctx.stroke();
      ctx.fillStyle = C('#6e4a32', b.D); U.ell(ctx, 0.14, -1.6, 0.1, 0.12); ctx.fill();
      ctx.fillStyle = C('#f0ede6', b.D); U.ell(ctx, 0.13, -1.69, 0.12, 0.06); ctx.fill();
    }
    ctx.restore();
  }
  // a bicycle left leaning by the path
  const parked = { D: 49, x: 0, by: 0, face: -1, ped: 0.6, rider: false };

  // ----- felucca on the canal -----
  const boat = { D: 120, dirD: 1, v: 0.9, wait: 0, face: 1 };
  function boatShape(ctx, x, y, s, face, t) {
    const bob = Math.sin(t * 0.9) * 0.06;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * face, s);
    ctx.rotate(Math.sin(t * 0.7) * 0.01);
    ctx.translate(0, bob);
    const D = 1226 / s;
    ctx.fillStyle = C('#4b3423', D);
    ctx.beginPath();
    ctx.moveTo(-3.9, -0.95); ctx.quadraticCurveTo(-3.2, 0.25, 0, 0.25); ctx.quadraticCurveTo(3.3, 0.25, 4.2, -1.25);
    ctx.lineTo(3.7, -0.95); ctx.lineTo(-3.4, -0.75); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C('#e6dfcf', D); ctx.fillRect(-3.4, -0.95, 7.0, 0.16);
    ctx.fillStyle = C('#2f6f8a', D); ctx.fillRect(-3.0, -0.62, 6.0, 0.12);
    ctx.strokeStyle = C('#3a2a1c', D); ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(0.7, -0.9); ctx.lineTo(0.75, -7.2); ctx.stroke();
    ctx.lineWidth = 0.09;
    ctx.beginPath(); ctx.moveTo(3.6, -1.4); ctx.lineTo(-3.6, -10.6); ctx.stroke();
    const sg = ctx.createLinearGradient(-3, -10, 2, -1.5);
    sg.addColorStop(0, C('#f6efe2', D)); sg.addColorStop(1, C('#d9cfbc', D));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(3.45, -1.6); ctx.lineTo(-3.45, -10.3);
    ctx.quadraticCurveTo(-3.8, -5.2, -2.6, -1.35);
    ctx.quadraticCurveTo(0.6, -2.2, 3.45, -1.6);
    ctx.fill();
    ctx.fillStyle = C('#ece6da', D); U.ell(ctx, -2.3, -1.45, 0.17, 0.2); ctx.fill();
    ctx.fillStyle = C('#5b3d2a', D); U.ell(ctx, -2.3, -1.68, 0.1, 0.1); ctx.fill();
    ctx.restore();
  }
  const rower = { D: 62, dirD: 1, v: 0.5, wait: 0, face: 1, ph: 0 };
  function rowboat(ctx, t, P) {
    const D = rower.D, s = G.gs(D), [x, y] = Land.along(D, -0.7);
    const stroke = Math.sin(rower.ph), bob = Math.sin(t * 0.8) * 0.04;
    // ripples behind
    ctx.strokeStyle = U.rgb(U.mix(P.hor, [255, 255, 255], 0.4), 0.3); ctx.lineWidth = Math.max(0.6, 0.04 * s);
    for (let i = 1; i <= 3; i++) { U.ell(ctx, x - rower.face * (1.6 + i * 0.9) * s, y + 0.05 * s, (0.5 + i * 0.4) * s, (0.08 + i * 0.03) * s); ctx.stroke(); }
    ctx.save();
    ctx.translate(x, y + bob * s);
    ctx.scale(s * rower.face, s);
    ctx.fillStyle = 'rgba(10,20,25,0.3)'; U.ell(ctx, 0, 0.12, 2.3, 0.18); ctx.fill();
    // far oar
    const oa = -0.5 + stroke * 0.55;
    ctx.strokeStyle = C('#6a4a2c', D); ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(0.1, -0.62); ctx.lineTo(0.1 + Math.cos(oa) * 1.6, -0.62 + Math.sin(oa) * 0.5 + 0.55); ctx.stroke();
    // hull
    ctx.fillStyle = C('#5d3d26', D);
    ctx.beginPath(); ctx.moveTo(-2.1, -0.55); ctx.quadraticCurveTo(-1.7, 0.15, 0, 0.15); ctx.quadraticCurveTo(1.8, 0.15, 2.3, -0.65); ctx.lineTo(-2.1, -0.55); ctx.fill();
    ctx.strokeStyle = C('#2a1a10', D, 0.7); ctx.lineWidth = 0.05; ctx.stroke();
    ctx.fillStyle = C('#8b603c', D); ctx.fillRect(-2.0, -0.6, 4.2, 0.1);
    ctx.fillStyle = C('#2f6f8a', D); ctx.fillRect(-1.7, -0.36, 3.5, 0.08);
    // the boatman, leaning into each stroke
    const lean = stroke * 0.12;
    ctx.save(); ctx.translate(0.1, -0.62); ctx.rotate(lean);
    ctx.fillStyle = C('#e9e4d6', D);
    ctx.beginPath(); ctx.moveTo(-0.28, 0); ctx.quadraticCurveTo(-0.3, -0.55, -0.12, -0.78); ctx.lineTo(0.14, -0.78); ctx.quadraticCurveTo(0.3, -0.5, 0.3, 0); ctx.fill();
    ctx.fillStyle = C('#6e4a32', D); U.ell(ctx, 0.02, -0.92, 0.12, 0.14); ctx.fill();
    ctx.fillStyle = C('#f2efe6', D); U.ell(ctx, 0.0, -1.02, 0.15, 0.07); ctx.fill();
    ctx.strokeStyle = C('#d9d3c4', D); ctx.lineWidth = 0.09;
    ctx.beginPath(); ctx.moveTo(0.05, -0.62); ctx.lineTo(0.45 - stroke * 0.25, -0.38); ctx.stroke();
    ctx.restore();
    // near oar
    ctx.strokeStyle = C('#7a5634', D); ctx.lineWidth = 0.08;
    const na = 0.35 + stroke * 0.55;
    ctx.beginPath(); ctx.moveTo(0.55 - stroke * 0.25, -0.98 + lean); ctx.lineTo(0.55 + Math.cos(na) * 1.9, -0.6 + Math.sin(na) * 0.55 + 0.3); ctx.stroke();
    ctx.fillStyle = C('#7a5634', D); U.ell(ctx, 0.55 + Math.cos(na) * 1.9, -0.3 + Math.sin(na) * 0.55, 0.22, 0.07, na); ctx.fill();
    ctx.restore();
  }

  // ----- a donkey carrying clover, walking behind the farmer -----
  function drawDonkey(ctx, x, by, s, face, ph, D, walking) {
    const st = walking ? Math.sin(ph) : 0;
    ctx.save();
    ctx.translate(x, by);
    ctx.scale(s * face, s);
    ctx.fillStyle = C('#203018', D, 0.3); U.ell(ctx, 0, 0, 0.75, 0.1); ctx.fill();
    const body = C('#8a8178', D), dark = C('#5e5650', D), belly = C('#cfc8bc', D);
    ctx.strokeStyle = dark; ctx.lineWidth = 0.09; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [lx, k] of [[-0.42, 1], [-0.3, -1], [0.34, -1], [0.46, 1]]) { ctx.moveTo(lx, -0.58); ctx.lineTo(lx + st * 0.08 * k, 0); }
    ctx.stroke();
    ctx.fillStyle = body; U.ell(ctx, 0, -0.72, 0.6, 0.24); ctx.fill();
    ctx.fillStyle = belly; U.ell(ctx, 0.02, -0.6, 0.42, 0.1); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 0.18;
    ctx.beginPath(); ctx.moveTo(0.45, -0.8); ctx.quadraticCurveTo(0.62, -1.0, 0.72, -1.05); ctx.stroke();
    ctx.fillStyle = body; U.ell(ctx, 0.8, -1.0, 0.18, 0.1, 0.5); ctx.fill();
    ctx.fillStyle = dark; U.ell(ctx, 0.92, -0.95, 0.07, 0.06); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(0.66, -1.08); ctx.lineTo(0.6, -1.36); ctx.moveTo(0.72, -1.08); ctx.lineTo(0.74, -1.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.58, -0.78); ctx.quadraticCurveTo(-0.72, -0.6, -0.68 + st * 0.03, -0.42); ctx.stroke();
    // the load of berseem
    ctx.fillStyle = C('#5f9a3e', D); U.ell(ctx, -0.05, -0.98, 0.42, 0.2); ctx.fill();
    ctx.fillStyle = C('#7cb452', D); U.ell(ctx, 0.05, -1.06, 0.28, 0.12); ctx.fill();
    ctx.fillStyle = C('#4a7a30', D); U.ell(ctx, -0.32, -0.86, 0.16, 0.22); ctx.fill();
    ctx.restore();
  }

  // ----- pigeons, flocks, smoke, fireflies -----
  const pigeons = [];
  (function () { const r = U.rng(3); for (let i = 0; i < 9; i++) pigeons.push({ rx: 18 + r() * 34, ry: 6 + r() * 9, sp: 0.35 + r() * 0.35, ph: r() * 6.28, cy: -2 + r() * 14 }); })();
  const ghayya = [];
  (function () { const r = U.rng(8); for (let i = 0; i < 26; i++) ghayya.push({ a0: r() * 6.28, rr: 0.8 + r() * 0.35, dy: (r() - 0.5) * 18, ph: r() * 6.28 }); })();
  const flock = { active: false, x: 0, next: 18, birds: [], white: false, dir: 1, y: 300 };
  function startFlock(P) {
    const r = U.rng((Math.random() * 1e9) | 0);
    flock.active = true;
    flock.white = P.golden > 0.2 || (P.el < 4 && P.el > -10) || r() < 0.4;
    flock.dir = flock.white ? 1 : r() < 0.5 ? 1 : -1;
    flock.x = flock.dir > 0 ? -60 : 1240;
    flock.y = 190 + r() * 170;
    flock.v = (flock.white ? 22 : 34) + r() * 12;
    flock.birds = [];
    const n = 4 + ((r() * 7) | 0);
    for (let i = 0; i < n; i++) flock.birds.push({ dx: -i * (10 + r() * 7), dy: (i % 2 ? 1 : -1) * i * (2.8 + r() * 2) + (r() - 0.5) * 6, ph: r() * 6.28, s: 0.8 + r() * 0.4 });
  }
  function bird(ctx, x, y, w, flap, col) {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - w, y - flap * w * 0.7);
    ctx.quadraticCurveTo(x - w * 0.45, y - w * 0.15 - flap * w * 0.25, x, y);
    ctx.quadraticCurveTo(x + w * 0.45, y - w * 0.15 - flap * w * 0.25, x + w, y - flap * w * 0.7);
    ctx.stroke();
  }
  const flies = [];
  (function () { const r = U.rng(21); for (let i = 0; i < 34; i++) flies.push({ D: 34 + r() * 40, off: (r() - 0.5) * 26, h: 0.4 + r() * 1.6, ph: r() * 6.28, sp: 0.4 + r() * 0.8 }); })();

  let wind = 0;
  Life.wind = () => wind;

  function onPath(o, D) {
    const p = Land.along(D, Land.pathOff), q = Land.along(D + 0.5, Land.pathOff);
    o.x = p[0]; o.by = p[1];
    return q[0] - p[0];
  }

  Life.update = function (dt, t, P) {
    wind = 0.45 + U.fbm(t * 0.05, 4) * 0.9;
    // the boatman rows up and down the near stretch of canal, resting at each end
    if (rower.wait > 0) rower.wait -= dt;
    else {
      rower.D += rower.dirD * rower.v * dt * (rower.D / 70);
      rower.ph += dt * 2.3;
      if (rower.D > 118 || rower.D < 44) { rower.dirD *= -1; rower.D = U.clamp(rower.D, 44, 118); rower.wait = 15 + Math.random() * 35; }
      const p = Land.along(rower.D, 0), q = Land.along(rower.D + 1, 0), dx = (q[0] - p[0]) * rower.dirD;
      if (Math.abs(dx) > 0.03) rower.face = dx > 0 ? 1 : -1;
    }
    const act = P.activity > 0.5;
    // farmer: stroll the path, pause, turn
    farmer.timer -= dt;
    if (farmer.timer <= 0) {
      farmer.walking = !farmer.walking;
      farmer.timer = farmer.walking ? 7 + Math.random() * 9 : 8 + Math.random() * 14;
      if (farmer.walking && Math.random() < 0.5) farmer.dirD *= -1;
    }
    if (farmer.walking) {
      farmer.D += farmer.dirD * 0.7 * dt;
      farmer.phase += dt * 3.2;
      if (farmer.D < farmer.min || farmer.D > farmer.max) { farmer.dirD *= -1; farmer.D = U.clamp(farmer.D, farmer.min, farmer.max); }
    }
    const fdx = onPath(farmer, farmer.D) * farmer.dirD;
    if (farmer.walking && Math.abs(fdx) > 0.05) farmer.face = fdx > 0 ? 1 : -1;
    onPath(parked, parked.D);
    parked.x += 1.4 * G.gs(parked.D);
    for (const c of cows) {
      c.x += c.dir * 0.035 * G.gs(c.D) * dt;
      if (c.x < c.min || c.x > c.max) { c.dir *= -1; c.x = U.clamp(c.x, c.min, c.max); }
    }
    for (const e of egrets) {
      e.x += e.dir * 0.12 * G.gs(e.D) * dt * (0.5 + 0.5 * Math.sin(t * 0.4 + e.ph));
      if (e.x < 840 || e.x > 1110 || Math.random() < dt * 0.02) e.dir *= -1;
    }
    // cyclist
    if (!bike.active) {
      bike.next -= dt;
      if (bike.next <= 0 && act) { bike.active = true; bike.dirD = Math.random() < 0.5 ? 1 : -1; bike.D = bike.dirD > 0 ? 26 : 330; }
    } else {
      bike.D += bike.dirD * bike.v * dt * U.clamp(bike.D / 40, 0.6, 3);
      bike.ped += dt * 5;
      if (bike.D < 25 || bike.D > 340) { bike.active = false; bike.next = 80 + Math.random() * 110; }
      const dx = onPath(bike, bike.D) * bike.dirD;
      if (Math.abs(dx) > 0.02) bike.face = dx > 0 ? 1 : -1;
    }
    // felucca drifts up and down the canal, resting at each end
    if (boat.wait > 0) boat.wait -= dt;
    else {
      boat.D += boat.dirD * boat.v * dt * (boat.D / 120);
      if (boat.D > 330 || boat.D < 95) { boat.dirD *= -1; boat.D = U.clamp(boat.D, 95, 330); boat.wait = 50 + Math.random() * 80; }
      const p = Land.along(boat.D, 0), q = Land.along(boat.D + 1, 0), dx = (q[0] - p[0]) * boat.dirD;
      if (Math.abs(dx) > 0.03) boat.face = dx > 0 ? 1 : -1;
    }
    if (!flock.active) {
      flock.next -= dt;
      if (flock.next <= 0 && P.activity > 0.2) startFlock(P);
    } else {
      flock.x += flock.dir * flock.v * dt;
      if (flock.x < -120 || flock.x > 1300) { flock.active = false; flock.next = 60 + Math.random() * 80; }
    }
  };

  Life.draw = function (ctx, t, P) {
    const act = P.activity;
    // water shimmer along the canal
    const shim = U.mix(U.mix(P.hor, [255, 255, 255], 0.35), P.sun.col, P.golden * 0.6);
    const Ds = Land.Ds;
    for (let i = 0; i < 70; i++) {
      const D = Ds[(i * 37) % 120];
      const s = G.gs(D), off = ((((i * 0.618) % 1) - 0.5) * 0.85 + Math.sin(t * 0.3 + i) * 0.04) * Land.CW;
      const [x, y] = Land.along(D, off);
      if (x < -40 || x > 1240) continue;
      ctx.fillStyle = U.rgb(shim, (0.16 + 0.16 * Math.sin(t * 1.3 + i * 1.7)) * (0.3 + P.day * 0.7 + P.moon.alpha * 0.3));
      ctx.fillRect(x + Math.sin(t * 0.5 + i) * s * 0.3, y, Math.max(2, s * (0.5 + (i % 4) * 0.3)), Math.max(0.7, s * 0.04));
    }
    // pigeons around the dovecote, and a pigeon-keeper's flock circling the village at golden hour
    const dc = Land.dovecote || [1040, 400];
    if (act > 0.3) {
      ctx.lineWidth = 0.9;
      const col = C('#3c3a3a', 180);
      for (const p of pigeons) {
        const a = t * p.sp + p.ph;
        bird(ctx, dc[0] + Math.cos(a) * p.rx, dc[1] - 10 + p.cy + Math.sin(a) * p.ry, 2.2, Math.sin(t * 9 + p.ph), col);
      }
    }
    const gA = U.smooth(0.15, 0.5, P.golden) + (P.pm ? 0 : U.smooth(2, 8, P.el) * (1 - U.smooth(14, 22, P.el)));
    if (gA > 0.02) {
      ctx.lineWidth = 1.1;
      const col = U.rgb(U.mix([60, 55, 55], P.sun.col, 0.15), 0.85 * Math.min(1, gA));
      for (const g of ghayya) {
        const a = g.a0 + t * 0.32;
        const x = 520 + Math.cos(a) * 150 * g.rr, y = 300 + Math.sin(a) * 34 * g.rr + g.dy;
        bird(ctx, x, y, 2.6 * (0.8 + 0.3 * Math.sin(a)), Math.sin(t * 8 + g.ph), col);
      }
    }
    if (flock.active) {
      ctx.lineWidth = flock.white ? 1.7 : 1.3;
      const col = flock.white ? U.rgb(U.mix([250, 246, 236], P.sun.col, 0.3), 0.95) : C('#2a2826', 300);
      for (const b of flock.birds) {
        bird(ctx, flock.x + b.dx * flock.dir, flock.y + b.dy + Math.sin(t * 0.8 + b.ph) * 2, (flock.white ? 6 : 4) * b.s, Math.sin(t * (flock.white ? 5 : 8) + b.ph), col);
      }
    }
    // smoke from a village bread oven, mornings and evenings
    const smokeA = 0.45 + 0.55 * (P.pm ? U.smooth(-6, -1, P.el) * (1 - U.smooth(6, 14, P.el)) : U.smooth(-4, 0, P.el) * (1 - U.smooth(12, 22, P.el)));
    if (WP.Fg && WP.Fg.sprite) {
      const sp = WP.Fg.sprite;
      for (const o of Land.ovens || []) {
        const s = G.gs(o.D), mx = o.x, my = G.gy(o.D) - 0.25 * s;
        const fire = 0.35 + 0.65 * (1 - P.day * 0.8);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        U.radial(ctx, mx, my, 1.6 * s, [255, 140, 50], 0.35 * fire * (0.8 + 0.2 * Math.sin(t * 7 + o.x)));
        ctx.restore();
        for (let i = 0; i < 10; i++) {
          const age = (t * 0.07 + i / 10 + o.x * 0.001) % 1;
          const x = mx + age * 2.4 * s * (0.6 + wind) + Math.sin(t * 0.3 + i) * 0.2 * s, y = my - 1.2 * s - age * 6 * s, sz = (0.5 + age * 2.6) * s;
          ctx.globalAlpha = smokeA * 0.26 * Math.sin(age * Math.PI);
          ctx.drawImage(sp, x - sz / 2, y - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1;
      }
    }
    // everything standing on the ground, far to near
    const items = [];
    for (const p of palms) items.push([p.D, () => drawPalm(ctx, p, t, wind)]);
    items.push([boat.D, () => {
      const [x, y] = Land.along(boat.D, 0), s = G.gs(boat.D);
      boatShape(ctx, x, y, s, boat.face, t);
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.translate(0, 2 * y);
      ctx.scale(1, -1);
      boatShape(ctx, x, y, s, boat.face, t);
      ctx.restore();
    }]);
    items.push([rower.D, () => rowboat(ctx, t, P)]);
    items.push([parked.D, () => drawBike(ctx, parked, G.gs(parked.D))]);
    if (bike.active) items.push([bike.D, () => drawBike(ctx, bike, G.gs(bike.D))]);
    if (act > 0.5) {
      items.push([farmer.D, () => drawFarmer(ctx, farmer)]);
      const dD = farmer.D - farmer.dirD * 1.9, dp = Land.along(dD, Land.pathOff);
      items.push([dD, () => drawDonkey(ctx, dp[0], dp[1], G.gs(dD), farmer.face, farmer.phase, dD, farmer.walking)]);
    }
    if (act > 0.15) {
      for (const c of cows) items.push([c.D, () => drawCow(ctx, c, t, P)]);
      if (act > 0.5) for (const e of egrets) items.push([e.D, () => drawEgret(ctx, e, t)]);
    }
    items.sort((a, b) => b[0] - a[0]);
    for (const it of items) it[1]();
    // fireflies over the canal banks at night
    const ff = 1 - U.smooth(-6, -1, P.el);
    if (ff > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const f of flies) {
        const blink = Math.max(0, Math.sin(t * f.sp * 2 + f.ph)) ** 3;
        if (blink < 0.05) continue;
        const [x, y] = Land.along(f.D + Math.sin(t * 0.1 + f.ph) * 2, f.off + Math.sin(t * 0.2 + f.ph) * 1.5, f.h + Math.sin(t * 0.7 + f.ph) * 0.3);
        U.radial(ctx, x, y, 6, [200, 255, 120], 0.5 * blink * ff);
        ctx.fillStyle = U.rgb([235, 255, 170], 0.9 * blink * ff);
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
      ctx.restore();
    }
  };
})();
