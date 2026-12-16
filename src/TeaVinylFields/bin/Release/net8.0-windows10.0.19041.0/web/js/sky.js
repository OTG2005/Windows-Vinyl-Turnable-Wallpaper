/* Sky: baked gradient, sun, moon and stars; animated clouds and twinkles. */
(function () {
  'use strict';
  const { U, G } = WP;
  const Sky = (WP.Sky = {});
  const X0 = -60, X1 = 1340, HZ = G.HZ;

  Sky.bake = function (ctx, P) {
    const g = ctx.createLinearGradient(0, 0, 0, HZ + 2);
    g.addColorStop(0, U.rgb(P.top));
    g.addColorStop(0.5, U.rgb(U.mix(P.top, P.mid, 0.6)));
    g.addColorStop(0.78, U.rgb(P.mid));
    g.addColorStop(1, U.rgb(P.hor));
    ctx.fillStyle = g;
    ctx.fillRect(X0, -80, X1 - X0, HZ + 82);
    ctx.fillStyle = U.rgb(P.hor);
    ctx.fillRect(X0, HZ, X1 - X0, 700);
    const hb = ctx.createLinearGradient(0, HZ - 70, 0, HZ + 6);
    hb.addColorStop(0, U.rgb(P.hor, 0));
    hb.addColorStop(1, U.rgb(U.mix(P.hor, [255, 255, 255], 0.12), 0.55));
    ctx.fillStyle = hb;
    ctx.fillRect(X0, HZ - 70, X1 - X0, 76);

    if (P.stars > 0.01) {
      const r = U.rng(42);
      for (let i = 0; i < 700; i++) {
        const x = X0 + r() * (X1 - X0), y = -20 + Math.pow(r(), 1.2) * (HZ + 10);
        const s = 0.6 + r() * r() * 1.9;
        const a = P.stars * (0.2 + r() * 0.8) * U.smooth(HZ, HZ - 80, y);
        ctx.fillStyle = U.rgb(r() < 0.15 ? [255, 236, 200] : [236, 238, 255], a);
        ctx.fillRect(x, y, s, s);
      }
      // a faint milky band
      ctx.save();
      ctx.globalAlpha = 0.07 * P.stars;
      ctx.translate(700, 120);
      ctx.rotate(-0.35);
      const mg = ctx.createLinearGradient(0, -70, 0, 70);
      mg.addColorStop(0, 'rgba(200,210,255,0)'); mg.addColorStop(0.5, 'rgba(200,210,255,1)'); mg.addColorStop(1, 'rgba(200,210,255,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(-900, -70, 1800, 140);
      ctx.restore();
    }
    if (P.sun.glow > 0.01) {
      const sx = P.sun.x, sy = Math.max(P.sun.y, 150);
      const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 700);
      gg.addColorStop(0, U.rgb(P.sun.col, 0.62 * P.sun.glow));
      gg.addColorStop(0.2, U.rgb(P.sun.col, 0.26 * P.sun.glow));
      gg.addColorStop(1, U.rgb(P.sun.col, 0));
      ctx.fillStyle = gg;
      ctx.fillRect(X0, -80, X1 - X0, HZ + 80);
    }
    if (P.sun.vis) {
      const sx = P.sun.x, sy = P.sun.y, r = 17;
      const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2.6);
      gg.addColorStop(0, U.rgb(U.mix(P.sun.col, [255, 255, 255], 0.65)));
      gg.addColorStop(0.36, U.rgb(U.mix(P.sun.col, [255, 255, 255], 0.3), 0.97));
      gg.addColorStop(0.42, U.rgb(P.sun.col, 0.4));
      gg.addColorStop(1, U.rgb(P.sun.col, 0));
      ctx.fillStyle = gg;
      ctx.fillRect(sx - r * 2.6, sy - r * 2.6, r * 5.2, r * 5.2);
    }
    if (P.moon.alpha > 0.01) drawMoon(ctx, P);
    U.applyTexture(ctx, Sky.tex || (Sky.tex = U.paintTexture(640, 29)), 0.36);
  };

  function drawMoon(ctx, P) {
    const { x, y, phase, alpha, illum } = P.moon, r = 15;
    U.radial(ctx, x, y, r * 9, [190, 205, 240], 0.24 * alpha * illum);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(46,54,88,0.45)';
    U.ell(ctx, x, y, r, r);
    ctx.fill();
    const waxing = phase < 0.5, k = Math.cos(2 * Math.PI * phase);
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !waxing);
    const acw = waxing ? k > 0 : k <= 0;
    ctx.ellipse(x, y, Math.max(0.01, r * Math.abs(k)), r, 0, Math.PI / 2, -Math.PI / 2, acw);
    ctx.closePath();
    ctx.fillStyle = '#f6f0d8';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(150,150,140,0.22)';
    U.ell(ctx, x - 4, y - 3, 5, 4); ctx.fill();
    U.ell(ctx, x + 4, y + 5, 4, 3); ctx.fill();
    ctx.restore();
  }

  let sprites = [];
  const clouds = [];
  (function init() {
    const r = U.rng(9);
    for (let i = 0; i < 8; i++) clouds.push({ s: i % 6, x0: r() * 1600, y: 170 + r() * 200, v: 1.1 + r() * 2.4, sc: 0.6 + r() * 0.6 });
  })();

  /** Pre-render cloud sprites in this hour's colours (S = device px per virtual px). */
  Sky.prep = function (P, S) {
    const r = U.rng(19);
    const white = U.mul([255, 255, 255], P.tint);
    const lit = P.day > 0.05 ? U.mix(white, P.sun.col, P.golden * 0.6) : U.mix([60, 70, 105], [150, 160, 190], P.moon.alpha * 0.5);
    const shade = U.mix(U.mix(P.mid, P.top, 0.35), lit, 0.3);
    sprites = [];
    for (let i = 0; i < 6; i++) {
      const w = 170 + r() * 200, h = 32 + r() * 24, H = h * 1.7;
      const c = U.canvas(w * S, H * S), x = c.getContext('2d');
      x.scale(S, S);
      for (let j = 0; j < 34; j++) {
        const u = 0.1 + r() * 0.8;
        const bx = u * w, br = h * (0.22 + r() * 0.3) * (0.6 + Math.sin(u * Math.PI) * 0.6);
        const by = H * 0.62 - Math.sin(u * Math.PI) * h * 0.35 + (r() - 0.5) * h * 0.2;
        U.radial(x, bx, by, br * 1.6, [255, 255, 255], 0.5);
      }
      x.globalCompositeOperation = 'source-atop';
      const gr = x.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, U.rgb(lit));
      gr.addColorStop(1, U.rgb(shade));
      x.fillStyle = gr;
      x.fillRect(0, 0, w, H);
      sprites.push({ c, w, h: H });
    }
  };

  const twinkles = [];
  (function () { const r = U.rng(77); for (let i = 0; i < 46; i++) twinkles.push({ x: r() * 1250, y: 20 + r() * 330, ph: r() * 6.28, sp: 0.6 + r() * 1.6 }); })();

  Sky.draw = function (ctx, t, P) {
    if (!sprites.length) return;
    const a = P.day > 0.1 ? 0.62 : 0.32;
    for (const c of clouds) {
      const sp = sprites[c.s], w = sp.w * c.sc, h = sp.h * c.sc;
      const span = X1 - X0 + w;
      const x = X0 - w + ((c.x0 + t * c.v) % span);
      ctx.globalAlpha = a;
      ctx.drawImage(sp.c, x, c.y - h, w, h);
    }
    ctx.globalAlpha = 1;
    if (P.stars > 0.05) {
      for (const s of twinkles) {
        const a2 = P.stars * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)));
        ctx.fillStyle = U.rgb([240, 242, 255], a2);
        ctx.fillRect(s.x, s.y, 1.8, 1.8);
      }
    }
  };
})();
