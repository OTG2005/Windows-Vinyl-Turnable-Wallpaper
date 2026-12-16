/* What you can click: the burner, the turntable's buttons, record and arm, the
   lantern and the string lights; plus the settings menu (gear, top right),
   tooltips, a toast for hints, and the weather frame's size guide. */
(function () {
  'use strict';
  const { U, G } = WP;
  const UI = (WP.UI = {});
  const $ = (s) => document.querySelector(s);
  let vl, tip, panel, gear, toastEl, guide, tipFor = null;
  const hot = {};
  const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------- hotspots ----------
  function mk(id, cls, onClick, tipFn, live) {
    const b = document.createElement('button');
    b.className = 'hot ' + (cls || '');
    b.dataset.id = id;
    b.tabIndex = -1;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(e, b); setTimeout(() => showTip(b, tipFn(e)), 60); });
    b.addEventListener('mouseenter', (e) => showTip(b, tipFn(e)));
    if (live) b.addEventListener('mousemove', (e) => showTip(b, tipFn(e)));
    b.addEventListener('mouseleave', hideTip);
    vl.appendChild(b);
    hot[id] = b;
    return b;
  }
  const place = (b, x, y, w, h) => {
    b.style.left = x.toFixed(1) + 'px'; b.style.top = y.toFixed(1) + 'px';
    b.style.width = Math.max(4, w).toFixed(1) + 'px'; b.style.height = Math.max(4, h).toFixed(1) + 'px';
  };
  function showTip(b, text) {
    if (!text) return hideTip();
    tipFor = b;
    tip.innerHTML = text;
    const x = parseFloat(b.style.left) + parseFloat(b.style.width) / 2, y = parseFloat(b.style.top);
    tip.style.left = x + 'px'; tip.style.top = y - 8 + 'px';
    tip.classList.add('show');
  }
  function hideTip() { tipFor = null; tip.classList.remove('show'); }
  let toastT = 0;
  UI.toast = function (html, ms = 5200) {
    toastEl.innerHTML = html;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  };

  const H = () => WP.Helper, M = () => WP.Music, S = () => WP.Settings;
  const needHelper = () => (H().online ? '' : '<small>needs the music helper</small>');
  function music(a, btn, frac) {
    if (btn) WP.Fg.press(btn);
    const r = M().control(a, frac);
    if (r === false) UI.toast('The turntable can show what is playing, but to <b>pause, skip or seek</b> it needs the small music helper. Open <b>⚙ Settings → Music</b> to see how to start it.');
    else if (r === 'noseek') UI.toast("This player doesn't allow jumping to a point in the song.", 3500);
  }
  function lit(kind) { return kind === 'lantern' ? WP.Fg.state.lanternLevel > 0.5 : WP.Fg.state.stringLevel > 0.5; }
  function recordHit(e) {
    const r = WP.Fg.recordEll(), b = vl.getBoundingClientRect(), k = b.width / 1920;
    const x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k;
    const rho = Math.hypot((x - r.x) / r.rx, (y - r.y) / r.ry) * 0.15;
    return { rho, label: rho < 0.062, frac: M().fracForRadius(rho) };
  }

  UI.init = function () {
    vl = $('#vl'); tip = $('#tip'); panel = $('#panel'); gear = $('#gear'); toastEl = $('#toast'); guide = $('#guide');
    mk('burner', '', () => S().set('flame', !S().v.flame), () => (S().v.flame ? 'Turn the flame down and off' : 'Light the burner'));
    mk('prev', 'round', () => music('prev', 'prev'), () => 'Previous song' + needHelper());
    mk('play', 'round', () => music('toggle', 'play'), () => (M().playing ? 'Pause' : 'Play') + needHelper());
    mk('next', 'round', () => music('next', 'next'), () => 'Next song' + needHelper());
    mk('record', 'ellipse', (e) => {
      const h = recordHit(e);
      if (h.label || !H().online) music('toggle', 'play');
      else music('seek', null, h.frac);
    }, (e) => {
      const h = recordHit(e), s = H().st;
      if (h.label) return (M().playing ? 'Pause' : 'Play') + needHelper();
      if (H().online && s && s.dur > 0) return 'Drop the needle here: play from ' + fmt(h.frac * s.dur);
      return 'Drop the needle here' + needHelper();
    }, true);
    mk('arm', '', () => music('toggle', 'play'), () => (M().playing ? 'Lift the arm (pause)' : 'Lower the arm (play)') + needHelper());
    mk('lantern', '', () => S().set('lantern', lit('lantern') ? 'off' : 'on'), () => (lit('lantern') ? 'Put out the lantern' : 'Light the lantern'));
    mk('swing', '', () => WP.Fg.swingPush(), () => 'Give the swing a push');
    mk('strings', '', () => S().set('strings', lit('strings') ? 'off' : 'on'), () => (lit('strings') ? 'Switch off the string lights' : 'Switch on the string lights'));

    gear.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.contains('open') ? closePanel() : openPanel(); });
    document.addEventListener('click', (e) => { if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== gear) closePanel(); });
    buildPanel();
    S().on(() => refreshPanel());
  };

  /** Place the hotspots on the drawn objects (virtual px). */
  UI.layout = function () {
    const T = WP.Terrace, Fg = WP.Fg;
    if (!T.TT) return;
    const ps = T.potScreen(), base = G.rp(T.TPOT.X, T.TEA.top, T.TPOT.Z);
    const x0 = ps.cx - 0.17 * ps.k, x1 = (T.knob ? T.knob[0] : ps.cx + 0.09 * ps.k) + 8;
    place(hot.burner, x0, T.lidTop[1] - 12, x1 - x0, base[1] + 6 - (T.lidTop[1] - 12));
    for (const n of ['prev', 'play', 'next']) { const b = T.buttons[n]; place(hot[n], b.x - b.r - 5, b.y - b.r - 5, 2 * b.r + 10, 2 * b.r + 10); }
    const e = Fg.recordEll();
    place(hot.record, e.x - e.rx, e.y - e.ry, 2 * e.rx, 2 * e.ry);
    UI.layoutArm();
    const lb = Fg.lanternBox();
    place(hot.lantern, lb[0], lb[1], lb[2], lb[3]);
    place(hot.strings, 320, T.beamY + 4, T.wallX - 340, 52);
    const sb = Fg.swingBox();
    place(hot.swing, sb[0], sb[1], sb[2], sb[3]);
    UI.layoutGuide();
  };
  UI.layoutArm = function () {
    if (!hot.arm || !WP.Music) return;
    const a = WP.Fg.armBox(WP.Music);
    place(hot.arm, a[0], a[1], a[2] - a[0], a[3] - a[1]);
    if (tipFor) { const id = tipFor.dataset.id; if (id === 'play' || id === 'arm' || id === 'record') { /* keep text fresh */ } }
  };
  UI.frameScreenRect = function () {
    const st = WP.st, f = WP.Terrace.frameRect(S().v.frameSize);
    const x = Math.round(st.ox + f.x * st.S), y = Math.round(st.oy + f.y * st.S);
    return { x, y, w: Math.round(f.w * st.S), h: Math.round(f.h * st.S) };
  };
  UI.layoutGuide = function () {
    const v = S().v, f = WP.Terrace.frameRect(v.frameSize);
    const show = v.frame && v.guide;
    guide.classList.toggle('show', show);
    if (!show) return;
    place(guide, f.x, f.y, f.w, f.h);
    const r = UI.frameScreenRect();
    guide.querySelector('span').innerHTML = `${r.w} × ${r.h} px<br>top-left ${r.x}, ${r.y}`;
  };

  // ---------- settings panel ----------
  const SPEC = [
    { col: 0, title: 'Time of day', rows: [
      { label: 'Light', key: 'timeMode', type: 'chips', opts: [[0, 'My clock'], [1, 'Dawn'], [2, 'Morning'], [3, 'Noon'], [4, 'Golden hour'], [5, 'Sunset'], [6, 'Dusk'], [7, 'Night']] },
      { label: 'Latitude', key: 'latitude', type: 'step', min: 0, max: 60, step: 1, unit: '°', hint: 'Sets your sunrise and sunset. Cairo is 30°.' },
    ] },
    { col: 0, title: 'Weather frame', rows: [
      { label: 'Frame', key: 'frame', type: 'toggle' },
      { label: 'Size', key: 'frameSize', type: 'chips', opts: [['S', 'S'], ['M', 'M'], ['L', 'L'], ['XL', 'XL']] },
      { label: 'Inside', key: 'frameStyle', type: 'chips', opts: [['dark', 'Dark'], ['light', 'Light']] },
      { label: 'Size guide', key: 'guide', type: 'toggle' },
      { type: 'info', id: 'frameInfo' },
    ] },
    { col: 1, title: 'Music', rows: [
      { label: 'Song card', key: 'showCard', type: 'toggle' },
      { label: 'Reacts to music', key: 'reactivity', type: 'chips', opts: [[0, 'Off'], [50, 'Subtle'], [100, 'Lively']] },
      { type: 'info', id: 'helperInfo' },
    ] },
    { col: 1, title: 'Terrace', rows: [
      { label: 'Burner', key: 'flame', type: 'toggle' },
      { label: 'Lantern', key: 'lantern', type: 'chips', opts: [['auto', 'After dark'], ['on', 'On'], ['off', 'Off']] },
      { label: 'String lights', key: 'strings', type: 'chips', opts: [['auto', 'After dark'], ['on', 'On'], ['off', 'Off']] },
    ] },
    { col: 1, title: 'Display', rows: [
      { label: 'Full screen', type: 'action', act: 'fullscreen', text: 'Open full screen', hint: 'Shows the terrace over everything, with the music controls. Press Esc to come back.' },
    ] },
    { col: 1, title: 'Performance', rows: [
      { label: 'Frame rate', key: 'fps', type: 'chips', opts: [[24, '24'], [30, '30'], [60, '60']] },
      { label: 'Mouse parallax', key: 'parallax', type: 'toggle', hint: 'Moves only the view, so the frame and buttons stay put.' },
      { label: 'Debug info', key: 'debug', type: 'toggle' },
    ] },
  ];
  function buildPanel() {
    const cols = [document.createElement('div'), document.createElement('div')];
    cols.forEach((c) => (c.className = 'col'));
    for (const sec of SPEC) {
      const s = document.createElement('section');
      s.innerHTML = `<h3>${sec.title}</h3>`;
      for (const row of sec.rows) {
        const r = document.createElement('div');
        r.className = 'row';
        if (row.type === 'info') { r.className = 'info'; r.id = row.id; s.appendChild(r); continue; }
        let ctl = '';
        if (row.type === 'chips') ctl = `<div class="chips">${row.opts.map(([v, t]) => `<button data-k="${row.key}" data-v="${v}">${t}</button>`).join('')}</div>`;
        else if (row.type === 'toggle') ctl = `<button class="switch" data-k="${row.key}" data-toggle="1"><i></i></button>`;
        else if (row.type === 'action') ctl = `<button class="act" data-act="${row.act}">${row.text}</button>`;
        else if (row.type === 'step') ctl = `<div class="step"><button data-k="${row.key}" data-d="-${row.step}">−</button><b data-show="${row.key}"></b><button data-k="${row.key}" data-d="${row.step}">+</button></div>`;
        r.innerHTML = `<label>${row.label}</label>${ctl}` + (row.hint ? `<p class="hint">${row.hint}</p>` : '');
        s.appendChild(r);
      }
      cols[sec.col].appendChild(s);
    }
    const body = panel.querySelector('.body');
    body.replaceChildren(...cols);
    panel.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'close') return closePanel();
      if (b.dataset.act === 'reset') { S().reset(); return; }
      if (b.dataset.act === 'fullscreen') { UI.toggleFullscreen(); closePanel(); return; }
      const k = b.dataset.k;
      if (!k) return;
      const cur = S().v[k];
      if (b.dataset.toggle) S().set(k, !cur);
      else if (b.dataset.d) { const row = SPEC.flatMap((x) => x.rows).find((x) => x.key === k); S().set(k, U.clamp(cur + +b.dataset.d, row.min, row.max)); }
      else S().set(k, typeof cur === 'number' ? +b.dataset.v : b.dataset.v);
    });
    refreshPanel();
  }
  function refreshPanel() {
    if (!panel) return;
    const v = S().v;
    panel.querySelectorAll('[data-k]').forEach((b) => {
      const k = b.dataset.k;
      if (b.dataset.toggle) b.classList.toggle('on', !!v[k]);
      else if (b.dataset.v !== undefined) b.classList.toggle('on', String(v[k]) === b.dataset.v);
    });
    panel.querySelectorAll('[data-show]').forEach((el) => { el.textContent = v[el.dataset.show] + '°'; });
    panel.querySelectorAll('[data-k="frameSize"],[data-k="frameStyle"],[data-k="guide"]').forEach((b) => (b.disabled = !v.frame));
    refreshInfo();
  }
  function refreshInfo() {
    const fi = $('#frameInfo'), hi = $('#helperInfo');
    if (fi && WP.st && WP.st.S) {
      const r = UI.frameScreenRect();
      fi.innerHTML = S().v.frame ? `Inside the frame: <b>${r.w} × ${r.h}</b> screen pixels, top-left at <b>${r.x}, ${r.y}</b>. Drag your Rainmeter weather skin into it.` : 'The frame is hidden.';
    }
    if (hi) {
      const h = H();
      if (h.fake) hi.innerHTML = '<span class="dot ok"></span>Music controls: demo mode.';
      else if (h.online) hi.innerHTML = `<span class="dot ok"></span>Music controls are on${h.st && h.st.app ? ` (${String(h.st.app).replace(/\.exe$/i, '')})` : ''}. Use the turntable's buttons, click the arm to pause, or click a groove to jump.`;
      else if (!h.checked) hi.innerHTML = '<span class="dot"></span>Looking for the music helper…';
      else hi.innerHTML = '<span class="dot off"></span>Music controls are off: the music helper isn\'t running. Run <b>Install-Music-Helper.cmd</b> from the helper folder once; it starts with Windows after that.';
    }
  }
  function openPanel() {
    refreshPanel();
    const fb = panel.querySelector('[data-act="fullscreen"]');
    if (fb) fb.textContent = H().hostMode === 'fullscreen' ? 'Leave full screen' : 'Open full screen';
    panel.classList.add('open'); hideTip();
  }
  UI.openPanel = openPanel;
  UI.toggleFullscreen = async function () {
    const h = H();
    if (h.host) { h.post({ type: 'toggleFullscreen' }); return; }
    if (h.online && !h.fake) {
      try {
        const r = await fetch('http://127.0.0.1:47823/cmd?a=fullscreen', { cache: 'no-store' }).then((x) => x.json());
        if (r && r.done) return;
      } catch (e) { /* fall through */ }
    }
    UI.toast('Full screen comes from the <b>Tea, Vinyl &amp; Fields app</b>. Start it once (Start-TeaVinylFields.bat); after that this button opens it full screen.', 7000);
  };
  // In the app, clicks and hovers on the desktop arrive here (the wallpaper sits behind the icons).
  let fwdHover = null;
  const at = (nx, ny) => { const x = nx * innerWidth, y = ny * innerHeight; return { x, y, el: document.elementFromPoint(x, y) }; };
  window.onDesktopPointerMove = (nx, ny) => {
    const { x, y, el } = at(nx, ny), opt = { clientX: x, clientY: y, bubbles: false };
    window.dispatchEvent(new MouseEvent('mousemove', opt));
    const target = el && (el.closest('.hot') || el.closest('#gear'));
    if (target !== fwdHover) {
      if (fwdHover) { fwdHover.classList.remove('fhover'); fwdHover.dispatchEvent(new MouseEvent('mouseleave', opt)); }
      fwdHover = target;
      if (target) { target.classList.add('fhover'); target.dispatchEvent(new MouseEvent('mouseenter', opt)); }
    } else if (target) target.dispatchEvent(new MouseEvent('mousemove', opt));
  };
  window.onDesktopClick = (nx, ny) => {
    const { x, y, el } = at(nx, ny);
    if (el) el.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true, cancelable: true }));
  };
  addEventListener('keydown', (e) => {
    if (!H().host) return;
    if (e.key === 'Escape' && H().hostMode === 'fullscreen') H().post({ type: 'exitFullscreen' });
    if (e.key === 'F11') { e.preventDefault(); H().post({ type: 'toggleFullscreen' }); }
  });
  function closePanel() { panel.classList.remove('open'); }
  UI.tick = function () {
    if (panel && panel.classList.contains('open')) refreshInfo();
    UI.layoutArm();
  };
})();
