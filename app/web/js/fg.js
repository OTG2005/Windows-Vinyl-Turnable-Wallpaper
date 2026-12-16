/* Animated terrace layer: clock hands, the vine fringe and grapes, string
   lights, the hanging lantern and its bokeh, the "now playing" sleeve, the
   spinning record, tonearm and VU needle, and the teapot's flame, bubbles and
   steam (which follow the burner being switched on or off). */
(function () {
  'use strict';
  const { U, G } = WP;
  const Fg = (WP.Fg = {});
  const tp = G.tp;
  let T; // WP.Terrace
  const INK = [42, 25, 14];

  Fg.init = function () {
    T = WP.Terrace;
    Fg.sprite = U.sprite(64);
    Fg.computeArm();
    bokehSprite = makeBokeh();
  };

  // ---------- tonearm geometry ----------
  const ARM = { L: 0.2, head: 0.055, bend: 0.42 };
  Fg.armTip = (phi) => {
    const p = T.TT.pivot;
    const e = [p[0] + Math.cos(phi) * ARM.L, p[1] + Math.sin(phi) * ARM.L];
    return [e[0] + Math.cos(phi + ARM.bend) * ARM.head, e[1] + Math.sin(phi + ARM.bend) * ARM.head];
  };
  Fg.computeArm = function () {
    const TT = T.TT;
    let best = 1e9;
    for (let phi = -0.6; phi > -2.2; phi -= 0.002) {
      const t = Fg.armTip(phi), d = Math.hypot(t[0] - TT.rest[0], t[1] - TT.rest[1]);
      if (d < best) { best = d; Fg.PHI_REST = phi; }
    }
  };
  Fg.phiFor = function (r) {
    const TT = T.TT;
    for (let phi = Fg.PHI_REST; phi > -3.4; phi -= 0.002) {
      const t = Fg.armTip(phi);
      if (Math.hypot(t[0] - TT.cx, t[1] - TT.cz) <= r) return phi;
    }
    return Fg.PHI_REST - 0.6;
  };
  /** The record's screen ellipse. */
  Fg.recordEll = () => T.hEll(T.TT.cx, 0.122, T.TT.cz, 0.15);

  // ---------- per-hour prep: record sprite ----------
  let rec = null, bokehSprite = null;
  Fg.prep = function (P, S) {
    const e = Fg.recordEll();
    const rad = Math.ceil(e.rx * S), c = U.canvas(rad * 2, rad * 2), x = c.getContext('2d');
    const L = T.lightAt(e.x, e.y);
    x.translate(rad, rad);
    x.fillStyle = U.rgb(U.mul([24, 22, 22], L));
    U.ell(x, 0, 0, rad, rad); x.fill();
    for (let rr = rad * 0.4; rr < rad * 0.975; rr += Math.max(1, rad / 70)) {
      const band = Math.abs(rr - rad * 0.68) < rad * 0.012 || Math.abs(rr - rad * 0.83) < rad * 0.012;
      x.strokeStyle = band ? 'rgba(0,0,0,0.6)' : U.rgb(U.mul([90, 86, 84], L), 0.18 + ((rr * 7) % 3) * 0.05);
      x.lineWidth = 0.6;
      U.ell(x, 0, 0, rr, rr); x.stroke();
    }
    const sheen = x.createConicGradient(-0.4, 0, 0);
    const hi = U.rgb(U.mul([255, 245, 230], L), 0.22), lo = 'rgba(0,0,0,0)';
    sheen.addColorStop(0, lo); sheen.addColorStop(0.06, hi); sheen.addColorStop(0.12, lo);
    sheen.addColorStop(0.5, lo); sheen.addColorStop(0.56, hi); sheen.addColorStop(0.62, lo); sheen.addColorStop(1, lo);
    x.fillStyle = sheen;
    U.ell(x, 0, 0, rad * 0.98, rad * 0.98); x.fill();
    x.strokeStyle = U.rgb(INK, 0.8); x.lineWidth = 2 * S;
    U.ell(x, 0, 0, rad - S, rad - S); x.stroke();
    rec = { c, e, S, L };
  };
  function makeBokeh() {
    return PANEL.map((col) => {
      const c = U.canvas(64, 64), x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, U.rgb(col, 0.55)); g.addColorStop(0.7, U.rgb(col, 0.4)); g.addColorStop(0.86, U.rgb(col, 0.75)); g.addColorStop(1, U.rgb(col, 0));
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return c;
    });
  }

  // ---------- state: burner heat, toggles, particles ----------
  const S = (Fg.state = { flame: true, flameLevel: 1, heat: 1, ignite: 0, lanternLevel: 0, stringLevel: 0, press: {} });
  const emit = [
    { key: 'spout', rate: 4, list: [], s0: 4, s1: 26, up: 15, life: [4, 7], a: 0.32, acc: 0 },
    { key: 'lid', rate: 2.6, list: [], s0: 5, s1: 26, up: 13, life: [4, 7.5], a: 0.22, acc: 0 },
    { key: 'cup', rate: 2.2, list: [], s0: 3, s1: 16, up: 10, life: [3.5, 6], a: 0.24, acc: 0 },
  ];
  const bubbles = [];
  let bubAcc = 0;
  const sparks = [];
  const bokeh = [];
  for (let i = 0; i < 34; i++) bokeh.push({ a: Math.random() * 6.28, d: 70 + Math.random() * 300, ph: Math.random() * 6.28, s: 8 + Math.random() * 16, col: i % 5 });

  function emitPos(key) {
    if (key === 'spout') return T.spoutTip();
    if (key === 'lid') return T.lidTop;
    return T.cupTop;
  }

  Fg.setFlame = function (on) {
    if (on && !S.flame) { S.ignite = 0.7; for (let i = 0; i < 14; i++) sparks.push({ a: Math.random() * 6.28, v: 20 + Math.random() * 40, age: 0, life: 0.25 + Math.random() * 0.35 }); }
    S.flame = on;
  };
  Fg.press = (name) => { S.press[name] = performance.now() / 1000; };

  Fg.update = function (dt, t, wind) {
    // the flame comes up quickly; the tea takes its time to heat and to cool
    S.flameLevel = U.clamp(S.flameLevel + (S.flame ? dt / 0.6 : -dt / 0.25), 0, 1);
    S.heat += S.flame ? (1 - S.heat) * Math.min(1, dt / 25) : -S.heat * Math.min(1, dt / 70);
    S.ignite = Math.max(0, S.ignite - dt);
    for (const s of sparks) s.age += dt;
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age > sparks[i].life) sparks.splice(i, 1);
    const steamK = { spout: U.smooth(0.25, 0.8, S.heat), lid: U.smooth(0.35, 0.85, S.heat), cup: 0.55 + 0.45 * U.smooth(0.2, 0.8, S.heat) };
    for (const e of emit) {
      const pos = emitPos(e.key);
      if (!pos) continue;
      e.acc += dt * e.rate * steamK[e.key];
      while (e.acc > 1) {
        e.acc -= 1;
        e.list.push({ x: pos[0] + (Math.random() - 0.5) * 3, y: pos[1], age: 0, life: U.lerp(e.life[0], e.life[1], Math.random()), seed: Math.random() * 100 });
      }
      for (const p of e.list) {
        p.age += dt;
        const k = p.age / p.life;
        p.y -= e.up * dt * (1 - k * 0.4);
        p.x += (U.noise(t * 0.35 + p.seed, 7) * 8 + wind * 3 * k) * dt;
      }
      e.list = e.list.filter((p) => p.age < p.life);
    }
    bubAcc += dt * 3.4 * U.smooth(0.55, 0.92, S.heat);
    const ps = T.potScreen();
    while (bubAcc > 1) {
      bubAcc -= 1;
      bubbles.push({ x: ps.cx + (Math.random() - 0.5) * 0.12 * ps.k, y: ps.yb + 2 + Math.random() * 3, v: 8 + Math.random() * 10, r: 0.6 + Math.random() * 1.2, ph: Math.random() * 6 });
    }
    const top = T.teaTop ? T.teaTop[1] + 2 : ps.yb - 25;
    for (const b of bubbles) { b.y -= b.v * dt; b.x += Math.sin(t * 6 + b.ph) * 3 * dt; }
    for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].y < top) bubbles.splice(i, 1);
    for (const b of bokeh) { b.a += dt * 0.012 * (b.col % 2 ? 1 : -1); b.ph += dt * 0.4; }
    updateDrift(dt, t, wind);
    updateCritters(dt, t);
  };

  const lum = (L) => (L[0] + L[1] + L[2]) / 3;

  function drawSteam(ctx) {
    const sp = Fg.sprite;
    for (const e of emit) {
      if (!e.list.length) continue;
      const pos = emitPos(e.key);
      const L = T.lightAt(pos[0], pos[1] - 40);
      const b = U.clamp(lum(L) * 1.25, 0.25, 1);
      for (const p of e.list) {
        const k = p.age / p.life, sz = U.lerp(e.s0, e.s1, k);
        ctx.globalAlpha = e.a * b * Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.15)), 0.8);
        ctx.drawImage(sp, p.x - sz / 2, p.y - sz / 2, sz, sz * 1.15);
      }
    }
    ctx.globalAlpha = 1;
  }
  const WISPS = [
    { key: 'spout', n: 2, h: 80, amp: 8, w: 3.6, a: 0.5 },
    { key: 'lid', n: 2, h: 66, amp: 6, w: 3, a: 0.36 },
    { key: 'cup', n: 2, h: 50, amp: 5, w: 2.4, a: 0.42 },
  ];
  function drawWisps(ctx, t, wind) {
    ctx.lineCap = 'round';
    for (const W of WISPS) {
      const pos = emitPos(W.key);
      if (!pos) continue;
      const k = W.key === 'cup' ? 0.55 + 0.45 * U.smooth(0.2, 0.8, S.heat) : U.smooth(0.3, 0.85, S.heat);
      if (k < 0.02) continue;
      const L = T.lightAt(pos[0], pos[1] - 40);
      const b = U.clamp(lum(L) * 1.3, 0.3, 1) * k;
      for (let i = 0; i < W.n; i++) {
        const ph = i * 2.4 + pos[0] * 0.01;
        const cyc = (t * 0.22 + i * 0.5) % 1;
        const y0 = pos[1] - 4 - cyc * 16, h = W.h * (0.75 + 0.25 * Math.sin(t * 0.3 + ph));
        const g = ctx.createLinearGradient(0, y0, 0, y0 - h);
        const col = [255, 252, 245];
        g.addColorStop(0, U.rgb(col, 0));
        g.addColorStop(0.18, U.rgb(col, W.a * b * Math.sin(Math.PI * cyc) ** 0.5));
        g.addColorStop(0.65, U.rgb(col, W.a * 0.45 * b));
        g.addColorStop(1, U.rgb(col, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = W.w;
        ctx.beginPath();
        for (let j = 0; j <= 14; j++) {
          const f = j / 14, y = y0 - f * h;
          const x = pos[0] + Math.sin(f * 5.2 - t * 1.3 + ph) * W.amp * (0.3 + f) + wind * 10 * f * f + (i - 0.5) * 3;
          if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  function drawFlame(ctx, t) {
    const lvl = S.flameLevel;
    const e = T.flameEll();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (S.ignite > 0) U.radial(ctx, e.x, e.y - 6, 40, [255, 170, 80], 0.6 * (S.ignite / 0.7));
    for (const s of sparks) {
      const k = s.age / s.life;
      ctx.fillStyle = `rgba(255,${(200 - k * 80) | 0},90,${(1 - k).toFixed(2)})`;
      ctx.fillRect(e.x + Math.cos(s.a) * s.v * s.age * 1.5, e.y - 4 - Math.abs(Math.sin(s.a)) * s.v * s.age, 1.6, 1.6);
    }
    if (lvl < 0.01) { ctx.restore(); return; }
    U.radial(ctx, e.x, e.y - 3, 20, [80, 120, 255], (0.3 + 0.05 * Math.sin(t * 9)) * lvl);
    const N = 14, order = [];
    for (let i = 0; i < N; i++) order.push(i);
    order.sort((a, b) => Math.sin((a / N) * 6.283) - Math.sin((b / N) * 6.283));
    for (const i of order) {
      const a = (i / N) * Math.PI * 2;
      const bx = e.x + Math.cos(a) * e.rx, by = e.y + Math.sin(a) * e.ry;
      const h = (4.5 + 3 * (0.5 + 0.5 * U.noise(t * 7 + i * 1.7, 4))) * (0.4 + 0.6 * lvl) * (1 + S.ignite), w = 2;
      const front = Math.sin(a) > 0;
      const g = ctx.createLinearGradient(0, by, 0, by - h);
      g.addColorStop(0, `rgba(70,110,255,${(front ? 0.9 : 0.5) * lvl})`);
      g.addColorStop(0.6, `rgba(120,170,255,${(front ? 0.55 : 0.3) * lvl})`);
      g.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - w, by);
      ctx.quadraticCurveTo(bx - w * 0.6, by - h * 0.6, bx + Math.sin(t * 5 + i) * 0.8, by - h);
      ctx.quadraticCurveTo(bx + w * 0.6, by - h * 0.6, bx + w, by);
      ctx.fill();
      if (U.noise(t * 3 + i * 5, 8) > 0.55) {
        ctx.fillStyle = `rgba(255,160,60,${0.45 * lvl})`;
        U.ell(ctx, bx, by - h * 0.85, 1, 1.8); ctx.fill();
      }
    }
    // warm spill on the table top and the teapot's base
    U.radial(ctx, e.x, e.y + 4, 46, [255, 140, 70], 0.12 * lvl);
    ctx.restore();
  }

  function drawBubbles(ctx) {
    if (!bubbles.length) return;
    ctx.save();
    T.bodyPath(ctx); ctx.clip();
    ctx.strokeStyle = 'rgba(255,225,170,0.6)';
    ctx.lineWidth = 0.6;
    for (const b of bubbles) { U.ell(ctx, b.x, b.y, b.r, b.r); ctx.stroke(); }
    ctx.restore();
  }

  // ---------- turntable ----------
  function drawRecord(ctx, M, react) {
    if (!rec) return;
    const e = rec.e;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(1, e.ry / e.rx);
    ctx.drawImage(rec.c, -e.rx, -e.rx, e.rx * 2, e.rx * 2);
    ctx.rotate(M.angle);
    ctx.strokeStyle = U.rgb(U.mul([200, 195, 190], rec.L), 0.08);
    ctx.lineWidth = 1.2;
    for (const [rr, a0, len] of [[0.62, 0.3, 0.8], [0.78, 2.4, 0.5], [0.9, 4.1, 0.9]]) {
      ctx.beginPath(); ctx.arc(0, 0, e.rx * rr, a0, a0 + len); ctx.stroke();
    }
    const lr = e.rx * 0.39;
    if (M.label) ctx.drawImage(M.label, -lr, -lr, lr * 2, lr * 2);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = U.rgb(U.scale(rec.L, 255));
    U.ell(ctx, e.x, e.y, lr, lr * (e.ry / e.rx)); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    U.ell(ctx, e.x - lr * 0.3, e.y - lr * 0.18, lr * 0.45, lr * 0.12, -0.2); ctx.fill();
    ctx.fillStyle = '#cfcac0'; U.ell(ctx, e.x, e.y, 2.6, 1.4); ctx.fill();
    if (react > 0.001) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      U.radial(ctx, e.x, e.y, e.rx * 1.6, U.mix(M.color, [255, 190, 120], 0.5), react);
      ctx.restore();
    }
  }
  function armPoints(M, yOff) {
    const TT = T.TT, p = TT.pivot, phi = M.phi;
    const y = 0.133 + M.lift * 0.02 + yOff;
    const el = [p[0] + Math.cos(phi) * ARM.L, p[1] + Math.sin(phi) * ARM.L];
    const tip = Fg.armTip(phi);
    const cw = [p[0] - Math.cos(phi) * 0.055, p[1] - Math.sin(phi) * 0.055];
    return { pv: tp(p[0], y, p[1]), el: tp(el[0], y, el[1]), tip: tp(tip[0], y - 0.009, tip[1]), cw: tp(cw[0], y, cw[1]), cwb: tp(cw[0] - Math.cos(phi) * 0.025, y, cw[1] - Math.sin(phi) * 0.025) };
  }
  Fg.armBox = function (M) {
    const a = armPoints(M, 0);
    const xs = [a.pv[0], a.el[0], a.tip[0], a.cw[0]], ys = [a.pv[1], a.el[1], a.tip[1], a.cw[1]];
    return [Math.min(...xs) - 10, Math.min(...ys) - 12, Math.max(...xs) + 10, Math.max(...ys) + 12];
  };
  function drawArm(ctx, M, L) {
    const sh = armPoints(M, -0.035 - M.lift * 0.014);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(0,0,0,${0.22 - M.lift * 0.06})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sh.cw[0] + 3, sh.cw[1] + 4); ctx.lineTo(sh.el[0] + 3, sh.el[1] + 4); ctx.lineTo(sh.tip[0] + 3, sh.tip[1] + 4); ctx.stroke();
    const a = armPoints(M, 0);
    const lit = (c) => U.rgb(U.mul(c, L));
    ctx.strokeStyle = U.rgb(INK, 0.9); ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(a.cwb[0], a.cwb[1]); ctx.lineTo(a.el[0], a.el[1]); ctx.stroke();
    ctx.strokeStyle = lit([214, 210, 202]); ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(a.cwb[0], a.cwb[1]); ctx.lineTo(a.el[0], a.el[1]); ctx.stroke();
    ctx.strokeStyle = lit([255, 255, 250]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a.pv[0], a.pv[1] - 1); ctx.lineTo(a.el[0], a.el[1] - 1); ctx.stroke();
    ctx.strokeStyle = lit([30, 28, 26]); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(a.el[0], a.el[1]); ctx.lineTo(a.tip[0], a.tip[1]); ctx.stroke();
    ctx.fillStyle = lit([180, 40, 30]);
    ctx.fillRect(a.tip[0] - 3.5, a.tip[1] - 1, 7, 5);
    const dx = a.tip[0] - a.el[0], dy = a.tip[1] - a.el[1], dl = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = lit([200, 196, 188]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(a.tip[0], a.tip[1]); ctx.lineTo(a.tip[0] - (dy / dl) * 9, a.tip[1] + (dx / dl) * 9); ctx.stroke();
    ctx.fillStyle = lit([60, 58, 55]); U.ell(ctx, a.cw[0], a.cw[1], 8, 6.5); ctx.fill(); U.ink(ctx, 1.2, 0.8, INK);
    ctx.fillStyle = lit([150, 146, 138]); U.ell(ctx, a.cw[0] - 1.5, a.cw[1] - 1.5, 5.5, 4); ctx.fill();
    ctx.fillStyle = lit([235, 232, 226]); U.ell(ctx, a.pv[0], a.pv[1], 6, 4); ctx.fill(); U.ink(ctx, 1.2, 0.8, INK);
    ctx.fillStyle = lit([120, 116, 110]); U.ell(ctx, a.pv[0], a.pv[1] + 1, 2.5, 1.6); ctx.fill();
  }
  function drawVU(ctx, M, P) {
    const vu = T.vu;
    if (!vu) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(vu.box[0], vu.box[1], vu.box[2], vu.box[3]); ctx.clip();
    const a = -Math.PI / 2 - 0.85 + U.clamp(M.vu, 0, 1) * 1.7;
    ctx.strokeStyle = 'rgba(30,20,15,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(vu.x, vu.y); ctx.lineTo(vu.x + Math.cos(a) * vu.r, vu.y + Math.sin(a) * vu.r); ctx.stroke();
    ctx.fillStyle = '#2a1d14'; U.ell(ctx, vu.x, vu.y, 3, 3); ctx.fill();
    const L = T.lightAt(vu.x, vu.y);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = U.rgb(U.scale(U.mix(L, [1, 0.8, 0.55], S.lanternLevel * 0.5), 255));
    ctx.fillRect(vu.box[0], vu.box[1], vu.box[2], vu.box[3]);
    ctx.restore();
  }
  function drawButtons(ctx, t, M) {
    const now = performance.now() / 1000;
    for (const [name, b] of Object.entries(T.buttons || {})) {
      const age = now - (S.press[name] || -10);
      if (age < 0.5) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        U.radial(ctx, b.x, b.y, b.r * 2.6, [255, 200, 120], 0.55 * (1 - age / 0.5));
        ctx.restore();
      }
    }
    // a soft glow behind play/pause while music is playing
    if (M.playing && T.buttons) {
      const b = T.buttons.play;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      U.radial(ctx, b.x, b.y, b.r * 1.8, [120, 220, 140], 0.12 + 0.04 * Math.sin(t * 2));
      ctx.restore();
    }
  }

  // ---------- now playing sleeve ----------
  /** The sleeve lies on the table: map a unit square onto it (a back-left, b back-right, d front-left). */
  function drawSleeve(ctx, M) {
    const s = T.sleeve;
    if (!s) return;
    const L = T.lightAt((s.a[0] + s.c[0]) / 2, (s.a[1] + s.c[1]) / 2);
    const quad = [s.a, s.b, s.c, s.d];
    ctx.fillStyle = 'rgba(25,12,5,0.35)'; U.poly(ctx, quad.map(([x, y]) => [x + 4, y + 5])); ctx.fill();
    ctx.save();
    ctx.transform(s.b[0] - s.a[0], s.b[1] - s.a[1], s.d[0] - s.a[0], s.d[1] - s.a[1], s.a[0], s.a[1]);
    ctx.fillStyle = '#efe6d0'; ctx.fillRect(0, 0, 1, 1);
    const art = M.cover;
    if (art) ctx.drawImage(art, 0.025, 0.025, 0.95, 0.95);
    else {
      ctx.fillStyle = '#e9d9b6'; ctx.fillRect(0.025, 0.025, 0.95, 0.95);
      ctx.fillStyle = '#d4553d'; U.ell(ctx, 0.5, 0.4, 0.2, 0.2); ctx.fill();
      ctx.fillStyle = '#2f5d8a'; ctx.fillRect(0.025, 0.6, 0.95, 0.06);
      ctx.fillStyle = '#3d7f86'; ctx.fillRect(0.025, 0.7, 0.95, 0.04);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(0.025, 0.025, 0.3, 0.95);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = U.rgb(U.scale(L, 255));
    U.poly(ctx, quad); ctx.fill();
    ctx.restore();
    U.poly(ctx, quad); U.ink(ctx, 1.8, 0.85, INK);
  }

  // ---------- pergola: vine fringe, grapes, string lights ----------
  const fringe = [];
  const grapes = [];
  (function () {
    const r = U.rng(55);
    for (let i = 0; i < 46; i++) {
      const x = 330 + r() * 820;
      if (x > 1110 && r() < 0.7) continue;
      fringe.push({ x, len: 8 + Math.pow(r(), 1.6) * 70, s: 11 + r() * 7, rot: (r() - 0.5) * 1.2, ph: r() * 6.28, f: 0.5 + r() * 0.6, shade: 0.72 + r() * 0.3, col: ['#3f6f2c', '#4d8034', '#5b9140', '#35602a', '#6a9d48'][(r() * 5) | 0] });
    }
    for (const x of [420, 585, 760, 930]) grapes.push({ x: x + (r() - 0.5) * 40, len: 26 + r() * 18, green: r() < 0.4, ph: r() * 6.28 });
  })();
  function drawFringe(ctx, t, wind, P) {
    const y0 = T.beamY + 8;
    const L = T.lightAt(700, 200), k = U.clamp(lum(L) * 1.15, 0.12, 1);
    ctx.save();
    ctx.filter = 'none';
    for (const g of grapes) {
      const sw = Math.sin(t * 0.8 + g.ph) * 0.06 + wind * 0.05;
      const ex = g.x + Math.sin(sw) * g.len, ey = y0 + Math.cos(sw) * g.len;
      ctx.strokeStyle = '#4a3a22'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(g.x, y0); ctx.lineTo(ex, ey); ctx.stroke();
      const base = g.green ? [150, 185, 80] : [110, 50, 95];
      for (let row = 0; row < 6; row++) {
        const n = 4 - Math.floor(row * 0.6);
        for (let j = 0; j < n; j++) {
          const gx = ex + (j - (n - 1) / 2) * 6 + Math.sin(sw) * row * 6, gy = ey + row * 5.5;
          ctx.fillStyle = U.rgb(U.scale(U.mix(base, [255, 255, 255], (j + row) % 3 === 0 ? 0.12 : 0), k));
          U.ell(ctx, gx, gy, 3.6, 3.6); ctx.fill();
          ctx.lineWidth = 0.9; ctx.strokeStyle = U.rgb(INK, 0.6); ctx.stroke();
        }
      }
    }
    for (const f of fringe) {
      const sw = Math.sin(t * f.f + f.ph) * 0.08 + wind * 0.06;
      const ex = f.x + Math.sin(sw) * f.len, ey = y0 + Math.cos(sw) * f.len;
      ctx.strokeStyle = '#3d5a26'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(f.x, y0); ctx.quadraticCurveTo(f.x + Math.sin(sw) * f.len * 0.3, y0 + f.len * 0.6, ex, ey); ctx.stroke();
      T.grapeLeaf(ctx, ex, ey + f.s * 0.7, f.s, f.rot + sw * 1.5, U.rgb(U.scale(U.col(f.col), k * f.shade)));
    }
    ctx.restore();
    void P;
  }
  const STR = [];
  (function () { for (let x = 330; x < 1190; x += 143) STR.push(x); })();
  function drawStrings(ctx, t, wind) {
    const lvl = S.stringLevel, y0 = T.beamY + 6;
    const L = T.lightAt(700, 180), k = U.clamp(lum(L) * 1.2, 0.15, 1);
    ctx.lineWidth = 1.3; ctx.strokeStyle = U.rgb(U.scale([40, 30, 22], k + 0.3));
    const pts = [];
    for (let s = 0; s < STR.length - 1; s++) {
      const xa = STR[s], xb = STR[s + 1], sag = 30 + Math.sin(t * 0.6 + s) * 2 + wind * 3;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, x = U.lerp(xa, xb, u), y = y0 + Math.sin(u * Math.PI) * sag;
        if (i % 2 === 1 && i < 10) pts.push([x, y + 4, s * 7 + i]);
        if (i === 0) { ctx.beginPath(); ctx.moveTo(x, y); } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const [x, y, id] of pts) {
      const tw = 0.85 + 0.15 * Math.sin(t * (1 + (id % 5) * 0.3) + id);
      if (lvl > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        U.radial(ctx, x, y + 2, 26, [255, 180, 90], 0.3 * lvl * tw);
        ctx.restore();
      }
      ctx.fillStyle = U.rgb(U.mix(U.scale([200, 180, 150], k), [255, 226, 160], lvl * tw));
      U.ell(ctx, x, y + 3, 3.2, 4.4); ctx.fill();
      ctx.lineWidth = 0.9; ctx.strokeStyle = U.rgb(INK, 0.7); ctx.stroke();
      ctx.fillStyle = '#2a2420'; ctx.fillRect(x - 1.8, y - 2.5, 3.6, 3);
    }
  }

  // ---------- lantern ----------
  const GLASS = [[205, 60, 50], [60, 160, 90], [220, 160, 50], [60, 110, 200]];
  const PANEL = [[255, 120, 80], [110, 230, 140], [255, 200, 90], [110, 160, 255], [255, 220, 170]];
  Fg.lanternBox = () => [T.lanternAnchor[0] - 36, T.lanternAnchor[1] + 90, 72, 150];
  function drawLantern(ctx, t, P, react) {
    const [ax, ay] = T.lanternAnchor;
    const ang = 0.012 * Math.sin(t * 0.45) + 0.006 * Math.sin(t * 0.83 + 1);
    const L = T.lightAt(ax, 300);
    const on = S.lanternLevel;
    const flick = 1 + 0.05 * U.noise(t * 6, 3) + react * 0.6;
    // bokeh drifting around it
    if (on > 0.01 && bokehSprite) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const b of bokeh) {
        const x = ax + Math.cos(b.a) * b.d * 1.3, y = ay + 190 + Math.sin(b.a) * b.d * 0.8;
        const a = on * 0.16 * (0.5 + 0.5 * Math.sin(b.ph)) * (1 - b.d / 400);
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.drawImage(bokehSprite[b.col], x - b.s, y - b.s, b.s * 2, b.s * 2);
      }
      ctx.globalAlpha = 1;
      U.radial(ctx, ax, ay + 190, 300, [255, 160, 80], 0.1 * on * flick);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    const brass = (c) => U.rgb(U.add(U.mul(c, L), U.scale(c, 0.35 * on)));
    ctx.strokeStyle = brass([60, 50, 40]); ctx.lineWidth = 2.2;
    for (let y = 2; y < 92; y += 9) { U.ell(ctx, 0, y + 4, (y / 9) % 2 ? 1.6 : 2.6, 4.2); ctx.stroke(); }
    ctx.translate(0, -96);
    if (on > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      U.radial(ctx, 0, 262, 140, [255, 170, 90], 0.22 * on * flick);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = brass([170, 130, 60]);
    ctx.beginPath(); ctx.moveTo(-8, 196); ctx.lineTo(8, 196); ctx.lineTo(30, 226); ctx.lineTo(-30, 226); ctx.closePath(); ctx.fill(); U.ink(ctx, 1.6, 0.85, INK);
    ctx.fillStyle = brass([210, 170, 90]); ctx.fillRect(-4, 186, 8, 12);
    ctx.fillStyle = brass([120, 90, 40]); ctx.fillRect(-32, 224, 64, 5);
    const faces = [[-28, -12, 0.65], [-12, 12, 1], [12, 28, 0.75]];
    for (let i = 0; i < 3; i++) {
      const [x0, x1, sh] = faces[i], gc = GLASS[(i + 1) % 4];
      const glass = on > 0.01 ? U.mix(U.mul(gc, L), U.scale(U.mix(gc, [255, 230, 170], 0.35), 1.2), on * Math.min(1, flick)) : U.mul(gc, L);
      ctx.fillStyle = U.rgb(U.scale(glass, sh * (0.55 + 0.45 * on)), 0.95);
      ctx.fillRect(x0, 229, x1 - x0, 68);
      ctx.strokeStyle = brass([110, 82, 36]); ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let y = 236; y < 296; y += 8) { ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y - 4, x1, y); }
      ctx.stroke();
      ctx.fillStyle = brass([150, 115, 50]); ctx.fillRect(x0 - 1, 229, 2.4, 68);
    }
    ctx.fillStyle = brass([150, 115, 50]); ctx.fillRect(27, 229, 2.4, 68);
    ctx.beginPath(); ctx.rect(-29, 229, 58, 68); U.ink(ctx, 1.8, 0.85, INK);
    if (on > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      U.radial(ctx, 0, 268, 26, [255, 220, 150], 0.6 * on * flick);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = brass([120, 90, 40]); ctx.fillRect(-32, 296, 64, 5);
    ctx.fillStyle = brass([170, 130, 60]);
    ctx.beginPath(); ctx.moveTo(-30, 301); ctx.lineTo(30, 301); ctx.lineTo(6, 326); ctx.lineTo(-6, 326); ctx.closePath(); ctx.fill(); U.ink(ctx, 1.6, 0.85, INK);
    ctx.fillStyle = brass([210, 170, 90]); U.ell(ctx, 0, 332, 4, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(-20, 200, 3, 22);
    ctx.restore();
  }

  function drawClock(ctx, now) {
    const c = T.clock;
    const h = now.getHours(), m = now.getMinutes() + now.getSeconds() / 60, s = now.getSeconds() + now.getMilliseconds() / 1000;
    const L = T.lightAt(c.x, c.y), col = U.rgb(U.mul([40, 28, 20], L));
    const hand = (a, len, w, cc) => {
      ctx.strokeStyle = cc; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(c.x - Math.sin(a) * len * 0.15, c.y + Math.cos(a) * len * 0.15); ctx.lineTo(c.x + Math.sin(a) * len, c.y - Math.cos(a) * len); ctx.stroke();
    };
    hand((((h % 12) + m / 60) / 12) * Math.PI * 2, c.r * 0.45, 3.2, col);
    hand((m / 60) * Math.PI * 2, c.r * 0.66, 2.2, col);
    hand((s / 60) * Math.PI * 2, c.r * 0.7, 0.9, U.rgb(U.mul([170, 40, 30], L)));
    ctx.fillStyle = col; U.ell(ctx, c.x, c.y, 2.4, 2.4); ctx.fill();
  }


  // ---------- the curtain tied back to the post, and leaves on the breeze ----------
  function drawCurtain(ctx, t, wind) {
    if (!T.postX) return;
    const [xa, xc] = T.postX;
    const top = T.beamY + 2, tieY = 556, hem = T.floorY + 8, tieX = xc + 2;
    const K = 8, N = 26, fTie = (tieY - top) / (hem - top);
    const L = T.lightAt(tieX + 30, 420), base = U.mul([252, 248, 240], L);
    const edges = [];
    for (let e = 0; e <= K; e++) {
      const u = e / K;
      const xTop = U.lerp(xa - 72, xc + 96, u), xTie = tieX - 18 + u * 24, xBot = U.lerp(xa - 34, xc + 64, u);
      const col = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N, y = U.lerp(top, hem, f);
        let x;
        if (f <= fTie) {
          const g = f / fTie, ease = g * g * (3 - 2 * g);
          x = U.lerp(xTop, xTie, ease) + Math.sin(g * Math.PI) * (u - 0.5) * 30 + Math.sin(t * 0.8 + e * 0.9) * 1.4 * Math.sin(g * Math.PI);
        } else {
          const g = (f - fTie) / (1 - fTie);
          x = U.lerp(xTie, xBot, Math.sqrt(g)) + (wind * 9 + Math.sin(t * 0.9 + e * 0.7 + g * 3) * 4) * g * g;
        }
        col.push([x, y]);
      }
      edges.push(col);
    }
    for (let k = 0; k < K; k++) {
      const a = edges[k], b = edges[k + 1];
      for (const [i0, i1] of [[0, Math.round(N * fTie)], [Math.round(N * fTie), N]]) {
        const A = a.slice(i0, i1 + 1), B = b.slice(i0, i1 + 1);
        const m = Math.floor(A.length / 2), g = ctx.createLinearGradient(A[m][0], 0, B[m][0] + 0.01, 0);
        const sh = k % 2 ? 0.88 : 0.98;
        g.addColorStop(0, U.rgb(U.scale(base, sh * 0.82), 0.9));
        g.addColorStop(0.5, U.rgb(U.scale(base, sh * 1.02), 0.84));
        g.addColorStop(1, U.rgb(U.scale(base, sh * 0.8), 0.9));
        ctx.fillStyle = g;
        U.poly(ctx, A.concat(B.slice().reverse())); ctx.fill();
      }
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = U.rgb(U.scale(base, 0.55), 0.35); ctx.lineWidth = 1;
    for (let k = 1; k < K; k++) { ctx.beginPath(); edges[k].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }
    ctx.beginPath();
    edges[0].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    edges[K].slice().reverse().forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.closePath();
    U.ink(ctx, 1.5, 0.45, INK);
    // rings on the beam and the rope that ties it back
    ctx.strokeStyle = U.rgb(U.mul([170, 140, 90], L)); ctx.lineWidth = 1.4;
    for (const col of edges) { U.ell(ctx, col[0][0], top - 1, 3, 3.6); ctx.stroke(); }
    const rope = U.rgb(U.mul([200, 170, 120], L)), ropeD = U.rgb(U.mul([120, 95, 60], L));
    ctx.lineCap = 'round';
    for (const [w, c] of [[6, ropeD], [4, rope]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.ellipse(tieX - 6, tieY, 24, 6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tieX + 12, tieY + 2); ctx.quadraticCurveTo(tieX + 18, tieY + 22, tieX + 14 + Math.sin(t * 1.1) * 2, tieY + 42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tieX + 10, tieY + 3); ctx.quadraticCurveTo(tieX + 6, tieY + 20, tieX + 4 + Math.sin(t * 1.3 + 1) * 2, tieY + 34); ctx.stroke();
    }
    ctx.fillStyle = rope; U.ell(ctx, tieX + 11, tieY + 2, 5, 4); ctx.fill(); U.ink(ctx, 1, 0.5, INK);
  }

  const drift = [];
  const leafCols = ['#7a8a3a', '#a58a45', '#5f7a35', '#b9924f', '#6a9a45', '#8f6a3a'];
  function newLeaf(anywhere) {
    return { x: anywhere ? Math.random() * 1900 : -30 - Math.random() * 300, y: 40 + Math.random() * 620, vx: 26 + Math.random() * 36, ph: Math.random() * 6.28,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.4, s: 5 + Math.random() * 4, col: leafCols[(Math.random() * leafCols.length) | 0], fall: 6 + Math.random() * 14 };
  }
  for (let i = 0; i < 7; i++) drift.push(newLeaf(true));
  function updateDrift(dt, t, wind) {
    for (const l of drift) {
      l.x += l.vx * (0.5 + wind) * dt;
      l.y += (l.fall + Math.sin(t * 1.2 + l.ph) * 22) * dt;
      l.rot += l.vr * dt * (0.6 + wind);
      if (l.x > 1980 || l.y > 1060) Object.assign(l, newLeaf(false));
    }
  }
  function drawDrift(ctx, t) {
    for (const l of drift) {
      const L = T.lightAt(l.x, l.y), k = U.clamp(lum(L) * 1.2, 0.25, 1);
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 2.2 + l.ph)));
      ctx.fillStyle = U.rgb(U.scale(U.col(l.col), k));
      ctx.beginPath(); ctx.moveTo(-l.s, 0); ctx.quadraticCurveTo(0, -l.s * 0.6, l.s, 0); ctx.quadraticCurveTo(0, l.s * 0.6, -l.s, 0); ctx.fill();
      ctx.strokeStyle = U.rgb(INK, 0.45); ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  }


  // ---------- a hanging rattan swing chair, and someone in a white hoodie on it ----------
  const SW = (Fg.swing = { X: -1.2, Z: 4.6, hookY: 3.2, ph: 0, push: 0 });
  Fg.swingPush = () => { SW.push = Math.min(1.6, SW.push + 1); };
  Fg.swingBox = () => {
    const k = 1226 / SW.Z, h = G.rp(SW.X, SW.hookY, SW.Z);
    return [h[0] - 0.55 * k, h[1] + 1.25 * k, 1.1 * k, 1.2 * k];
  };
  function drawSwing(ctx, t, P) {
    const k = 1226 / SW.Z, hook = G.rp(SW.X, SW.hookY, SW.Z);
    const ang = (0.035 + SW.push * 0.07) * Math.sin(SW.ph);
    const L = T.lightAt(hook[0], hook[1] + 1.8 * k), lit = (c) => U.rgb(U.mul(U.col(c), L));
    const px = (v) => v / k;
    // shadow on the floor, swaying with the chair
    const fs = G.rp(SW.X + Math.sin(ang) * 2.3, 0.004, SW.Z);
    ctx.fillStyle = 'rgba(25,12,5,0.17)'; U.ell(ctx, fs[0], fs[1], 0.46 * k, 0.09 * k); ctx.fill();
    ctx.save();
    ctx.translate(hook[0], hook[1]);
    ctx.rotate(ang);
    ctx.scale(k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const ink = (w, a = 0.8) => { ctx.lineWidth = px(w); ctx.strokeStyle = U.rgb(INK, a); ctx.stroke(); };
    // chain
    ctx.strokeStyle = lit('#4a4038'); ctx.lineWidth = px(2);
    for (let y = 0.02; y < 1.24; y += 0.045) { U.ell(ctx, 0, y, (y * 22) % 2 < 1 ? 0.012 : 0.006, 0.022); ctx.stroke(); }
    ctx.fillStyle = lit('#6a5a48'); U.ell(ctx, 0, 1.27, 0.05, 0.05); ctx.fill(); ink(1.4);
    // the woven shell (an egg with its opening to the left)
    const shell = () => { ctx.beginPath(); ctx.moveTo(0, 1.3); ctx.bezierCurveTo(0.42, 1.32, 0.52, 1.78, 0.46, 2.05); ctx.bezierCurveTo(0.4, 2.35, 0.18, 2.46, -0.02, 2.46); ctx.bezierCurveTo(-0.3, 2.46, -0.48, 2.28, -0.48, 1.98); ctx.bezierCurveTo(-0.48, 1.62, -0.3, 1.3, 0, 1.3); ctx.closePath(); };
    const sg = ctx.createLinearGradient(-0.5, 0, 0.5, 0);
    sg.addColorStop(0, lit('#a8763f')); sg.addColorStop(0.55, lit('#d3a265')); sg.addColorStop(1, lit('#9a6a38'));
    ctx.fillStyle = sg; shell(); ctx.fill();
    ctx.save(); shell(); ctx.clip();
    ctx.lineWidth = px(1.1);
    for (let i = -20; i < 20; i++) {
      ctx.strokeStyle = U.rgb(U.mul([110, 70, 35], L), 0.45);
      ctx.beginPath(); ctx.moveTo(i * 0.045, 1.25); ctx.lineTo(i * 0.045 + 0.7, 2.5); ctx.stroke();
      ctx.strokeStyle = U.rgb(U.mul([245, 215, 160], L), 0.3);
      ctx.beginPath(); ctx.moveTo(i * 0.045, 1.25); ctx.lineTo(i * 0.045 - 0.7, 2.5); ctx.stroke();
    }
    ctx.restore();
    shell(); ink(2.2);
    // the opening and the cushions inside
    const hole = () => { ctx.beginPath(); ctx.ellipse(-0.14, 1.92, 0.3, 0.42, 0.12, 0, Math.PI * 2); };
    const ig = ctx.createLinearGradient(-0.4, 0, 0.2, 0);
    ig.addColorStop(0, lit('#4a3020')); ig.addColorStop(1, lit('#6e4a2c'));
    ctx.fillStyle = ig; hole(); ctx.fill();
    ctx.save(); hole(); ctx.clip();
    ctx.fillStyle = lit('#4f8a8a'); U.ell(ctx, 0.08, 1.86, 0.2, 0.34); ctx.fill();
    ctx.fillStyle = lit('#ece0c4'); U.ell(ctx, -0.12, 2.26, 0.34, 0.12); ctx.fill();
    ctx.restore();
    // the rider: white hoodie, headphones, a glass of tea in both hands
    const skin = lit('#c98f6a'), hoodie = lit('#f3f1ec'), hoodieS = lit('#d3cfc4'), hair = lit('#2b1d16');
    // torso, leaning back into the cushion
    ctx.fillStyle = hoodie;
    ctx.beginPath(); ctx.moveTo(0.06, 2.2); ctx.quadraticCurveTo(0.12, 1.95, 0.06, 1.8); ctx.quadraticCurveTo(-0.02, 1.72, -0.12, 1.8); ctx.quadraticCurveTo(-0.17, 2.0, -0.12, 2.2); ctx.closePath(); ctx.fill(); ink(1.4, 0.7);
    ctx.fillStyle = hoodieS; U.ell(ctx, 0.05, 1.8, 0.07, 0.05, 0.4); ctx.fill(); // the hood, down
    ctx.strokeStyle = hoodieS; ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.moveTo(-0.08, 1.83); ctx.lineTo(-0.1, 1.93); ctx.moveTo(-0.05, 1.83); ctx.lineTo(-0.06, 1.92); ctx.stroke();
    // head
    ctx.fillStyle = skin; U.ell(ctx, -0.06, 1.66, 0.085, 0.095); ctx.fill(); ink(1.3, 0.7);
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(-0.13, 1.64); ctx.quadraticCurveTo(-0.12, 1.55, -0.04, 1.56); ctx.quadraticCurveTo(0.05, 1.57, 0.03, 1.7); ctx.quadraticCurveTo(0.0, 1.62, -0.06, 1.62); ctx.quadraticCurveTo(-0.1, 1.6, -0.13, 1.64); ctx.fill();
    U.ell(ctx, 0.0, 1.55, 0.045, 0.04); ctx.fill(); // bun
    ctx.strokeStyle = lit('#3a3a40'); ctx.lineWidth = px(3); ctx.beginPath(); ctx.arc(-0.05, 1.66, 0.1, -2.6, -0.2); ctx.stroke();
    ctx.fillStyle = lit('#3a3a40'); U.ell(ctx, 0.03, 1.68, 0.03, 0.045); ctx.fill();
    // face in profile: eye, brow, nose and a little blush
    ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(-0.14, 1.64); ctx.lineTo(-0.163, 1.685); ctx.lineTo(-0.142, 1.69); ctx.fill();
    ctx.strokeStyle = U.rgb(INK, 0.85); ctx.lineWidth = px(1.6); ctx.beginPath(); ctx.arc(-0.105, 1.655, 0.014, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.moveTo(-0.122, 1.632); ctx.lineTo(-0.094, 1.628); ctx.stroke();
    ctx.fillStyle = 'rgba(220,110,100,0.35)'; U.ell(ctx, -0.095, 1.69, 0.02, 0.012); ctx.fill();
    ctx.strokeStyle = U.rgb(INK, 0.6); ctx.lineWidth = px(1); ctx.beginPath(); ctx.moveTo(-0.135, 1.718); ctx.quadraticCurveTo(-0.122, 1.724, -0.11, 1.716); ctx.stroke();
    // arm and hands holding the glass
    ctx.strokeStyle = hoodie; ctx.lineWidth = px(9);
    ctx.beginPath(); ctx.moveTo(-0.04, 1.86); ctx.quadraticCurveTo(-0.08, 2.02, -0.2, 1.98); ctx.stroke();
    ctx.strokeStyle = U.rgb(INK, 0.5); ctx.lineWidth = px(1); ctx.stroke();
    ctx.fillStyle = skin; U.ell(ctx, -0.22, 1.97, 0.03, 0.025); ctx.fill();
    ctx.fillStyle = lit('#c8642a'); ctx.fillRect(-0.27, 1.9, 0.045, 0.065);
    ctx.fillStyle = 'rgba(230,245,240,0.5)'; ctx.fillRect(-0.272, 1.885, 0.05, 0.012);
    // the rim of the opening
    hole(); ctx.strokeStyle = lit('#b88850'); ctx.lineWidth = px(7); ctx.stroke(); ink(1.6, 0.7);
    // legs, knees up, feet resting on the rim
    ctx.strokeStyle = lit('#5a6b80'); ctx.lineWidth = px(11);
    ctx.beginPath(); ctx.moveTo(-0.02, 2.2); ctx.quadraticCurveTo(-0.2, 2.02, -0.3, 2.04); ctx.lineTo(-0.38, 2.28); ctx.stroke();
    ctx.strokeStyle = U.rgb(INK, 0.45); ctx.lineWidth = px(1); ctx.stroke();
    ctx.fillStyle = lit('#f4f2ec'); U.ell(ctx, -0.42, 2.3, 0.055, 0.03, -0.2); ctx.fill(); ink(1, 0.6);
    ctx.restore();
  }

  // ---------- butterflies by the flowers, a sparrow on the parapet ----------
  const flutter = [
    { hx: 470, hy: 760, col: '#f39a1e', ph: 0 }, { hx: 1000, hy: 600, col: '#fdfbf0', ph: 2 }, { hx: 90, hy: 560, col: '#f7d23a', ph: 4 }, { hx: 1620, hy: 520, col: '#6fa8dc', ph: 1 },
  ];
  const sparrow = { x: 700, tx: 700, hop: 0, next: 4, face: 1, peck: 0 };
  function updateCritters(dt, t) {
    SW.ph += dt * 2.25;
    SW.push *= Math.exp(-dt / 14);
    sparrow.next -= dt;
    if (sparrow.next <= 0) {
      if (Math.random() < 0.6) { sparrow.tx = U.clamp(sparrow.x + (Math.random() - 0.5) * 120, 640, 880); sparrow.face = sparrow.tx > sparrow.x ? 1 : -1; sparrow.hop = 1; }
      else sparrow.peck = 1;
      sparrow.next = 1.5 + Math.random() * 4;
    }
    if (sparrow.hop > 0) { sparrow.hop = Math.max(0, sparrow.hop - dt * 2.2); sparrow.x += (sparrow.tx - sparrow.x) * Math.min(1, dt * 5); }
    sparrow.peck = Math.max(0, sparrow.peck - dt * 2.5);
  }
  function drawCritters(ctx, t, P) {
    if (P.day < 0.3) return;
    const a = U.smooth(0.3, 0.6, P.day);
    ctx.globalAlpha = a;
    for (const b of flutter) {
      const x = b.hx + U.noise(t * 0.25 + b.ph, 31) * 70, y = b.hy + U.noise(t * 0.3 + b.ph, 37) * 45 + Math.sin(t * 3 + b.ph) * 4;
      const w = Math.abs(Math.sin(t * 14 + b.ph)) * 0.8 + 0.2;
      ctx.fillStyle = b.col;
      for (const s of [-1, 1]) { U.ell(ctx, x + s * 4.5 * w, y - 2, 5 * w, 4, s * 0.3); ctx.fill(); U.ell(ctx, x + s * 3.2 * w, y + 3, 3.4 * w, 2.8, -s * 0.3); ctx.fill(); }
      ctx.fillStyle = '#2a1e18'; ctx.fillRect(x - 0.7, y - 4, 1.4, 8);
    }
    // sparrow on the coping
    const s = sparrow, y = T.railTop - 1 - Math.sin(s.hop * Math.PI) * 10;
    ctx.save(); ctx.translate(s.x, y); ctx.scale(s.face, 1);
    ctx.fillStyle = '#8a6a4a'; U.ell(ctx, 0, -7, 9, 6.5, -0.2); ctx.fill();
    ctx.fillStyle = '#d9c8aa'; U.ell(ctx, 2, -5, 5, 3.6); ctx.fill();
    ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.moveTo(-7, -9); ctx.lineTo(-16, -12); ctx.lineTo(-14, -7); ctx.fill();
    const hy = -13 + s.peck * 7;
    ctx.fillStyle = '#7a5a3e'; U.ell(ctx, 6, hy, 5, 4.6); ctx.fill();
    ctx.fillStyle = '#e8b040'; ctx.beginPath(); ctx.moveTo(10, hy - 1); ctx.lineTo(14, hy + 1); ctx.lineTo(10, hy + 2); ctx.fill();
    ctx.fillStyle = '#111'; U.ell(ctx, 7.6, hy - 1, 1, 1); ctx.fill();
    ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1, -1); ctx.lineTo(-1, 1); ctx.moveTo(2, -1); ctx.lineTo(2, 1); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  Fg.draw = function (ctx, t, P, M, react, now, wind) {
    drawClock(ctx, now);
    drawStrings(ctx, t, wind);
    drawFringe(ctx, t, wind, P);
    drawLantern(ctx, t, P, react * 0.25);
    drawSleeve(ctx, M);
    drawRecord(ctx, M, react * 0.05);
    drawArm(ctx, M, rec ? rec.L : [1, 1, 1]);
    drawVU(ctx, M, P);
    drawButtons(ctx, t, M);
    drawCritters(ctx, t, P);
    drawSwing(ctx, t, P);
    drawBubbles(ctx);
    drawFlame(ctx, t);
    drawSteam(ctx);
    drawWisps(ctx, t, wind);
    drawDrift(ctx, t);
  };
})();
