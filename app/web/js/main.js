/* Wires everything together: layers, re-lighting with crossfades, the
   on-screen settings, parallax for the view, the song card, the debug overlay
   and the frame loop. */
(function () {
  'use strict';
  const { U, G } = WP;
  const $ = (s) => document.querySelector(s);
  const qs = new URLSearchParams(location.search);
  const Set = WP.Settings, Fg = WP.Fg, T = WP.Terrace, UI = WP.UI;
  Set.load();

  // URL overrides for testing (?hour=17.2, ?mode=7, ?debug, ?fps=60, ?parallax); never saved
  const ov = {};
  const hourOverride = qs.has('hour') ? parseFloat(qs.get('hour')) : null;
  if (qs.has('mode')) ov.timeMode = +qs.get('mode') || 0;
  if (qs.has('debug')) ov.debug = true;
  if (qs.has('fps')) ov.fps = +qs.get('fps') || 30;
  if (qs.has('parallax')) ov.parallax = true;
  if (qs.has('guide')) ov.guide = true;
  for (const k of ['flame', 'lantern', 'strings', 'frameSize', 'frameStyle']) if (qs.has(k)) ov[k] = k === 'flame' ? qs.get(k) !== '0' : qs.get(k);
  const prop = (k) => (k in ov ? ov[k] : Set.v[k]);
  WP.prop = prop;

  const st = (WP.st = { W: 0, H: 0, dpr: 1, S: 1, ox: 0, oy: 0, M: 0, P: null, bakedKey: '', terKey: '', ready: false });
  const vt = (st.vt = (ctx) => ctx.setTransform(st.S, 0, 0, st.S, st.ox + st.M, st.oy + st.M));
  const outPlane = $('#outPlane'), terPlane = $('#terPlane'), vl = $('#vl'), card = $('#card'), fx = $('#fx'), dbg = $('#debug');

  function newCanvas() {
    const c = document.createElement('canvas');
    c.width = st.W + 2 * st.M;
    c.height = st.H + 2 * st.M;
    c.style.width = c.width / st.dpr + 'px';
    c.style.height = c.height / st.dpr + 'px';
    c.style.left = c.style.top = -st.M / st.dpr + 'px';
    return c;
  }
  function layer(parent) {
    const wrap = document.createElement('div');
    wrap.className = 'layer';
    parent.appendChild(wrap);
    return { wrap, canvas: null, ctx: null };
  }
  const L = {
    sky: layer(outPlane), clouds: layer(outPlane), land: layer(outPlane), life: layer(outPlane),
    terrace: layer(terPlane), fg: layer(terPlane),
  };

  function bakeLayer(Lr, draw, fade) {
    const c = newCanvas(), x = c.getContext('2d');
    draw(x, c);
    const olds = Array.from(Lr.wrap.children);
    Lr.wrap.appendChild(c);
    Lr.canvas = c;
    if (fade && olds.length) {
      // crossfade driven by the frame loop (CSS transitions can stall when the page is behind the desktop icons)
      c.style.opacity = '0';
      fades.push({ c, olds, t0: performance.now(), dur: (fade === true ? 3 : fade) * 1000 });
    } else olds.forEach((o) => o.remove());
  }
  const fades = [];
  function stepFades(now) {
    for (let i = fades.length - 1; i >= 0; i--) {
      const f = fades[i], k = Math.min(1, (now - f.t0) / f.dur);
      f.c.style.opacity = k >= 1 ? '' : k.toFixed(3);
      if (k >= 1) { f.olds.forEach((o) => o.remove()); fades.splice(i, 1); }
    }
  }
  let terFade = true;
  const bakeSteps = {
    sky: (fade) => { bakeLayer(L.sky, (x) => { vt(x); WP.Sky.bake(x, st.P); }, fade); WP.Sky.prep(st.P, st.S); },
    land: (fade) => bakeLayer(L.land, (x) => { vt(x); WP.Land.bake(x); }, fade),
    terrace: (fade) => { bakeLayer(L.terrace, (x) => T.bake(x, st.terBase, st.P, vt, st.levels), fade ? terFade : false); Fg.prep(st.P, st.S); terFade = true; },
  };
  let bakeQueue = [];

  function computeP() {
    const P = WP.Light.compute(new Date(), prop('latitude'), prop('timeMode'), hourOverride);
    P.fixedHour = prop('timeMode') ? P.hrs : hourOverride;
    return P;
  }
  function levels(P) {
    const pick = (mode, auto) => (mode === 'on' ? 1 : mode === 'off' ? 0 : auto);
    return { lanternLevel: pick(prop('lantern'), P.lantern), stringLevel: pick(prop('strings'), P.strings), flame: !!prop('flame') };
  }
  function refreshLight(force, quick) {
    if (!st.ready) return;
    const P = computeP(), lv = levels(P);
    const tkey = [lv.lanternLevel.toFixed(2), lv.stringLevel.toFixed(2), lv.flame ? 1 : 0].join('|');
    if (force || P.key !== st.bakedKey) {
      st.P = P; st.bakedKey = P.key; st.levels = lv; st.terKey = tkey;
      WP.Land.setP(P);
      bakeQueue = ['sky', 'land', 'terrace'];
    } else if (tkey !== st.terKey) {
      st.levels = lv; st.terKey = tkey;
      if (quick) terFade = 0.7;
      if (!bakeQueue.includes('terrace')) bakeQueue.push('terrace');
    }
  }
  function frameOpts() { const hm = WP.Helper.hostMode; return { frame: prop('frame'), frameSize: prop('frameSize'), frameStyle: prop('frameStyle'), app: !!hm && hm !== 'wallpaper' }; }
  WP.onHostMode = () => { if (!st.ready) return; rebuildBase(); terFade = 0.5; if (!bakeQueue.includes('terrace')) bakeQueue.push('terrace'); };
  function rebuildBase() {
    st.terBase = newCanvas();
    const bx = st.terBase.getContext('2d');
    vt(bx);
    T.drawBase(bx, frameOpts());
  }

  function drawFx() {
    fx.width = st.W; fx.height = st.H;
    const x = fx.getContext('2d');
    const n = U.canvas(256, 256), nx = n.getContext('2d'), img = nx.createImageData(256, 256), r = U.rng(11);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (r() - 0.5) * 70; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    nx.putImageData(img, 0, 0);
    x.fillStyle = x.createPattern(n, 'repeat');
    x.fillRect(0, 0, st.W, st.H);
  }

  function placeVL() {
    vl.style.transform = `translate(${(st.ox / st.dpr).toFixed(2)}px, ${(st.oy / st.dpr).toFixed(2)}px) scale(${(st.S / st.dpr).toFixed(5)})`;
    const s = T.sleeve;
    if (s) { card.style.left = s.d[0] + 52 + 'px'; card.style.top = s.d[1] - 6 + 'px'; card.style.transform = 'rotate(-3deg)'; }
  }

  function resize() {
    st.dpr = window.devicePixelRatio || 1;
    st.W = Math.round(innerWidth * st.dpr);
    st.H = Math.round(innerHeight * st.dpr);
    st.S = Math.max(st.W / 1920, st.H / 1080);
    st.ox = (st.W - 1920 * st.S) / 2;
    st.oy = (st.H - 1080 * st.S) / 2;
    st.M = Math.ceil(16 * st.dpr);
    for (const k of ['clouds', 'life', 'fg']) {
      const c = newCanvas();
      L[k].wrap.replaceChildren(c);
      L[k].canvas = c;
      L[k].ctx = c.getContext('2d');
    }
    rebuildBase();
    drawFx();
    const P = computeP();
    st.P = P;
    st.bakedKey = P.key;
    st.levels = levels(P);
    st.terKey = [st.levels.lanternLevel.toFixed(2), st.levels.stringLevel.toFixed(2), st.levels.flame ? 1 : 0].join('|');
    WP.Land.setP(P);
    bakeSteps.sky(false);
    bakeSteps.land(false);
    bakeSteps.terrace(false);
    bakeQueue = [];
    placeVL();
    UI.layout();
    lightCard();
  }

  // ---------- song card ----------
  let shownId = null, cardBusy = false;
  const cTitle = card.querySelector('.title'), cArtist = card.querySelector('.artist');
  function updateCard() {
    const Mu = WP.Music;
    const want = prop('showCard') && Mu.id && (Mu.track || Mu.source === 'helper') ? Mu.id : '';
    if (want === shownId || cardBusy) return;
    cardBusy = true;
    card.classList.add('hidden');
    setTimeout(() => {
      shownId = want;
      if (want) {
        cTitle.textContent = Mu.title || '';
        cArtist.textContent = Mu.artist || '';
        for (const [el, size, min] of [[cTitle, 12.5, 9.5], [cArtist, 10, 8]]) {
          let fs = size;
          el.style.fontSize = fs + 'px';
          while (el.scrollWidth > el.clientWidth && fs > min) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
        }
        card.classList.remove('hidden');
      }
      cardBusy = false;
    }, shownId ? 650 : 0);
  }
  function lightCard() {
    if (!st.P || !T.sleeve) return;
    const Lc = T.lightAt(T.sleeve.d[0] + 130, T.sleeve.d[1] + 18), lum = (Lc[0] + Lc[1] + Lc[2]) / 3;
    card.style.filter = `brightness(${U.clamp(lum * 1.2, 0.25, 1.05).toFixed(2)}) sepia(${(0.35 * Fg.state.lanternLevel).toFixed(2)})`;
  }

  // ---------- debug ----------
  let measuredFps = 0;
  function updateDebug() {
    const on = !!prop('debug');
    dbg.classList.toggle('hidden', !on);
    if (!on) return;
    const Mu = WP.Music, P = st.P, now = performance.now(), H = WP.Helper;
    dbg.textContent = [
      'Lively track keys: ' + Mu.rawKeys,
      'title:  ' + (Mu.title || '-') + '   (' + (Mu.source || '-') + ')',
      'artist: ' + (Mu.artist || '-'),
      'state: ' + (Mu.statusText || '-') + '   mode ' + Mu.mode + '   prog ' + (Mu.prog * 100).toFixed(1) + '%',
      'helper: ' + (H.fake ? 'demo' : H.online ? `online (${H.st && H.st.app}) ${H.st && H.st.status} ${H.st && H.st.pos}/${H.st && H.st.dur}s` : `offline (${H.lastErr || 'not checked'})`),
      'cover: ' + (Mu.thumbInfo || '-'),
      'audio: ' + (Mu.audioSeen ? `yes, ${Mu.audioCalls} frames, peak ${Mu.peak.toFixed(4)}, norm ${Mu.norm.toFixed(3)}, silent ${((now - Mu.lastSound) / 1000).toFixed(1)}s` : 'none received'),
      `playing: ${Mu.playing}  lift ${Mu.lift.toFixed(2)}  vu ${Mu.vu.toFixed(2)}`,
      `sun: ${P.el.toFixed(1)}°  ${P.pm ? 'afternoon' : 'morning'}  lantern ${Fg.state.lanternLevel.toFixed(2)}  strings ${Fg.state.stringLevel.toFixed(2)}  heat ${Fg.state.heat.toFixed(2)}`,
      `fps: ${measuredFps.toFixed(0)} (cap ${prop('fps')})  screen ${st.W}x${st.H} @${st.dpr}`,
    ].join('\n');
  }

  // ---------- settings changes ----------
  Set.on((k, v) => {
    delete ov[k];
    switch (k) {
      case 'timeMode': case 'latitude': refreshLight(true); break;
      case 'frame': case 'frameSize': case 'frameStyle': rebuildBase(); terFade = 0.5; if (!bakeQueue.includes('terrace')) bakeQueue.push('terrace'); UI.layout(); break;
      case 'guide': UI.layoutGuide(); break;
      case 'flame': Fg.setFlame(!!v); refreshLight(false, true); break;
      case 'lantern': case 'strings': refreshLight(false, true); break;
      case 'debug': updateDebug(); break;
    }
  });

  // ---------- parallax (the view only, so the frame and buttons stay put) ----------
  let mx = 0, my = 0, px = 0, py = 0;
  addEventListener('mousemove', (e) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; });

  // ---------- loop ----------
  let last = performance.now(), lightTimer = 0, slowTimer = 0, fpsN = 0, fpsT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 1000 / prop('fps') - 1.5) return;
    if (WP.Helper.paused) { last = now; return; } // a fullscreen app covers the desktop
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    fpsN++; fpsT += dt;
    if (fpsT > 1) { measuredFps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
    const dpr = window.devicePixelRatio || 1;
    if (Math.round(innerWidth * dpr) !== st.W || Math.round(innerHeight * dpr) !== st.H) {
      if (!st.sizeChange) st.sizeChange = now;
      else if (now - st.sizeChange > 300) { st.sizeChange = 0; resize(); }
    } else st.sizeChange = 0;
    stepFades(now);
    if (bakeQueue.length) bakeSteps[bakeQueue.shift()](true);
    lightTimer += dt;
    if (lightTimer > 15) { lightTimer = 0; refreshLight(false); }
    slowTimer += dt;
    if (slowTimer > 0.5) { slowTimer = 0; updateCard(); updateDebug(); lightCard(); UI.tick(); }

    const P = st.P, Mu = WP.Music, lv = st.levels;
    const fs = Fg.state, k = 1 - Math.exp(-dt * 2.5);
    fs.lanternLevel += (lv.lanternLevel - fs.lanternLevel) * k;
    fs.stringLevel += (lv.stringLevel - fs.stringLevel) * k;
    Mu.update(now, dt);
    WP.Life.update(dt, t, P);
    const wind = WP.Life.wind();
    Fg.update(dt, t, wind);
    const react = (prop('reactivity') / 100) * Mu.bass;

    const draw = (key, fn) => {
      const x = L[key].ctx;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, L[key].canvas.width, L[key].canvas.height);
      vt(x);
      fn(x);
    };
    draw('clouds', (x) => WP.Sky.draw(x, t, P));
    draw('life', (x) => WP.Life.draw(x, t, P));
    draw('fg', (x) => Fg.draw(x, t, P, Mu, react, new Date(), wind));

    const par = !!prop('parallax');
    const tx = par ? mx + Math.sin(t * 0.05) * 0.15 : 0, ty = par ? my + Math.sin(t * 0.037) * 0.1 : 0;
    const kk = 1 - Math.exp(-dt * 2);
    px += (tx - px) * kk; py += (ty - py) * kk;
    outPlane.style.transform = `translate3d(${(-px * 9).toFixed(2)}px, ${(-py * 5).toFixed(2)}px, 0)`;
  }

  function init() {
    WP.Music.init();
    Fg.init();
    UI.init();
    const fl = !!prop('flame');
    Object.assign(Fg.state, { flame: fl, flameLevel: fl ? 1 : 0, heat: fl ? 1 : 0 });
    window.livelyCurrentTrack = (d) => WP.Music.onTrack(d);
    window.livelyAudioListener = (a) => WP.Music.onAudio(a);
    window.livelyPropertyListener = () => {};
    for (const [kind, a] of WP.q || []) if (kind === 'track') WP.Music.onTrack(a);
    if (WP.lastAudio) WP.Music.onAudio(WP.lastAudio);
    WP.q = [];
    const demo = qs.has('demo');
    WP.Helper.start(demo && !qs.has('realhelper'));
    resize();
    const lv = st.levels;
    Fg.state.lanternLevel = lv.lanternLevel;
    Fg.state.stringLevel = lv.stringLevel;
    st.ready = true;
    updateDebug();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 250); });
    if (demo) WP.Music.startDemo();
    requestAnimationFrame(frame);
  }
  init();
})();
