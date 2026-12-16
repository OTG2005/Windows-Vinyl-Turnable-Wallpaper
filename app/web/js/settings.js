/* Settings chosen on the wallpaper itself. Saved in the wallpaper's storage
   and, when the music helper runs, in a file next to it (so they survive
   Lively clearing its browser data). */
(function () {
  'use strict';
  const KEY = 'tea-vinyl-fields.settings.v1';
  const DEF = {
    timeMode: 0, latitude: 30,
    frame: true, frameSize: 'L', frameStyle: 'dark', guide: false,
    showCard: true, reactivity: 50,
    flame: true, lantern: 'auto', strings: 'auto',
    fps: 30, parallax: false, debug: false,
    _t: 0,
  };
  const S = (WP.Settings = { v: Object.assign({}, DEF), def: DEF, subs: [] });

  const clean = (o) => {
    const out = {};
    for (const k of Object.keys(DEF)) if (o && o[k] !== undefined && typeof o[k] === typeof DEF[k]) out[k] = o[k];
    return out;
  };
  S.load = function () {
    try { Object.assign(S.v, clean(JSON.parse(localStorage.getItem(KEY) || '{}'))); } catch (e) { /* first run */ }
  };
  S.syncFromHelper = async function () {
    const r = await WP.Helper.loadSettings();
    if (!r) return;
    if (!r._t || r._t < (S.v._t || 0)) { if (S.v._t) WP.Helper.saveSettings(S.v); return; } // the backup is older: refresh it
    if (r._t === S.v._t) return;
    const c = clean(r);
    for (const k of Object.keys(c)) if (S.v[k] !== c[k]) { S.v[k] = c[k]; S.subs.forEach((f) => f(k, c[k])); }
    try { localStorage.setItem(KEY, JSON.stringify(S.v)); } catch (e) { /* ignore */ }
  };
  let saveT = 0;
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(S.v)); } catch (e) { /* ignore */ }
    clearTimeout(saveT);
    saveT = setTimeout(() => WP.Helper.saveSettings(S.v), 600);
  }
  S.set = function (k, v) {
    if (S.v[k] === v) return;
    S.v[k] = v;
    S.v._t = Date.now();
    persist();
    S.subs.forEach((f) => f(k, v));
  };
  S.reset = function () {
    for (const k of Object.keys(DEF)) if (k !== '_t') S.set(k, DEF[k]);
  };
  S.on = (f) => S.subs.push(f);
})();
