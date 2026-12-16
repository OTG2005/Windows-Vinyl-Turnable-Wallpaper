/* Talks to the optional music helper (music-helper.ps1) on this PC, which can
   pause/skip/seek through Windows' media controls and report play state.
   With ?demo it is replaced by a pretend helper so the controls can be tried. */
(function () {
  'use strict';
  const BASE = 'http://127.0.0.1:47823';
  const H = (WP.Helper = { online: false, st: null, stAt: 0, fails: 0, fake: null, lastErr: '', checked: false, host: !!(window.chrome && window.chrome.webview), hostMode: '', paused: false });
  // Inside the Tea, Vinyl & Fields app (WebView2) the app itself reads and controls the music.
  const hostPost = (H.post = (msg) => { try { window.chrome.webview.postMessage(msg); } catch (e) { /* not hosted */ } });
  let lastId = '', lastThumb = null;
  function onHost(msg) {
    if (!msg || typeof msg !== 'object') return;
    const d = msg.data || {};
    if (msg.type === 'media') {
      H.online = true; H.checked = true; H.stAt = performance.now();
      if (!d.hasSession) {
        H.st = { ok: true, status: 'None' };
        if (lastId) WP.Music.onTrack(null);
        lastId = ''; lastThumb = null;
        return;
      }
      H.st = { ok: true, status: d.isPlaying ? 'Playing' : 'Paused', pos: +d.positionSec || 0, dur: +d.durationSec || 0, canSeek: true, canNext: true, canPrev: true, app: d.sourceApp, title: d.title, artist: d.artist };
      const id = d.title + '|' + d.artist, th = d.thumbnailUrl || null;
      if (id !== lastId || th !== lastThumb) { lastId = id; lastThumb = th; WP.Music.onTrack(JSON.stringify({ Title: d.title, Artist: d.artist, Thumbnail: th })); }
    } else if (msg.type === 'audio') {
      const e = +d.energy || 0, p = +d.peak || 0, arr = new Array(32);
      for (let i = 0; i < 32; i++) arr[i] = i < 4 ? e * 1.3 : e * 0.8;
      arr[5] = p;
      WP.Music.onAudio(arr);
    } else if (msg.type === 'settings') {
      if (d.hostMode && d.hostMode !== H.hostMode) { H.hostMode = d.hostMode; document.body.dataset.host = d.hostMode; if (WP.onHostMode) WP.onHostMode(d.hostMode); }
      if (d.paused !== undefined) H.paused = !!d.paused;
    } else if (msg.type === 'setSetting') {
      if (WP.Settings && msg.key in WP.Settings.v) WP.Settings.set(msg.key, msg.value);
    } else if (msg.type === 'openSettings') {
      if (WP.UI) WP.UI.openPanel();
    }
  }
  if (H.host) window.chrome.webview.addEventListener('message', (ev) => onHost(ev.data));

  function get(path, ms = 1200) {
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), ms);
    return fetch(BASE + path, { cache: 'no-store', signal: ac.signal })
      .then((r) => r.json())
      .finally(() => clearTimeout(tm));
  }

  let timer = 0;
  async function poll() {
    clearTimeout(timer);
    if (H.fake) { fakeTick(); timer = setTimeout(poll, 1000); return; }
    try {
      const s = await get('/state', 2500);
      const was = H.online;
      H.st = s; H.stAt = performance.now(); H.online = !!s.ok; H.fails = 0;
      // the helper may start after the wallpaper (e.g. at sign-in): sync the settings backup then
      if (H.online && !was && WP.Settings) WP.Settings.syncFromHelper();
    } catch (e) {
      H.fails++;
      H.lastErr = String((e && e.name) || e);
      if (H.fails >= 2) { H.online = false; H.st = null; }
    }
    H.checked = true;
    timer = setTimeout(poll, H.online ? 1000 : 5000);
  }

  H.start = function (fake) {
    if (fake) H.fake = { status: 'Playing', pos: 35, dur: 214, t: performance.now() };
    if (H.host && !fake) { hostPost({ type: 'webReady' }); return; }
    poll();
  };
  H.cmd = async function (a, s) {
    if (H.fake) { fakeCmd(a, s); return true; }
    if (H.host) { hostPost({ type: 'mediaControl', action: a === 'toggle' ? 'playPause' : a, sec: s == null ? null : Number(s) }); return true; }
    try {
      const r = await get('/cmd?a=' + encodeURIComponent(a) + (s != null ? '&s=' + Number(s).toFixed(2) : ''), 3500);
      setTimeout(poll, 350);
      return !!r.done;
    } catch (e) { return false; }
  };
  H.loadSettings = async function () {
    if (H.fake || H.host) return null;
    try { return await get('/settings', 2500); } catch (e) { return null; }
  };
  H.saveSettings = function (obj) {
    if (H.fake || H.host) return;
    get('/settings?set=' + encodeURIComponent(JSON.stringify(obj)), 2000).catch(() => {});
  };

  // ---------- pretend helper for ?demo ----------
  function fakeTick() {
    const f = H.fake, now = performance.now(), M = WP.Music;
    if (f.status === 'Playing') f.pos += (now - f.t) / 1000;
    f.t = now;
    if (f.pos > f.dur) { f.pos = 0; if (M.demoStep) M.demoStep(1); }
    H.st = M.track
      ? { ok: true, status: f.status, pos: f.pos, dur: f.dur, canSeek: true, canNext: true, canPrev: true, app: 'Demo', title: M.title, artist: M.artist }
      : { ok: true, status: 'None' };
    H.stAt = now; H.online = true; H.checked = true;
  }
  function fakeCmd(a, s) {
    const f = H.fake, M = WP.Music;
    fakeTick();
    if (a === 'toggle') f.status = f.status === 'Playing' ? 'Paused' : 'Playing';
    else if (a === 'next') { f.pos = 0; if (M.demoStep) M.demoStep(1); }
    else if (a === 'prev') { if (f.pos < 4 && M.demoStep) M.demoStep(-1); f.pos = 0; }
    else if (a === 'seek') f.pos = +s || 0;
    fakeTick();
  }
})();
