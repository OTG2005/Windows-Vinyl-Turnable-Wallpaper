/* Now playing and the turntable's behaviour.
   Lively reports the title, artist and cover. If the music helper is running it
   also reports playing/paused and the song position, and lets the turntable's
   buttons control playback. Without the helper, pause is inferred from the
   audio level: the platter slows after ~1.5 s of silence and the arm lifts. */
(function () {
  'use strict';
  const { U } = WP;
  const TAU = Math.PI * 2;
  const RPM33 = (33.333 / 60) * TAU;
  const SILENCE = 0.0008;
  const R_OUT = 0.141, R_IN = 0.072; // groove radii the needle travels (metres)

  const M = (WP.Music = {
    track: null, id: '', title: '', artist: '', status: null, source: '',
    label: null, cover: null, color: [190, 90, 60], defaultLabel: null, thumbRaw: null,
    audioSeen: false, audioCalls: 0, lastSound: -1e9, soundStart: null,
    peak: 0, levelRaw: 0, bassRaw: 0, norm: 0.05,
    vu: 0, bass: 0, angle: 0, spin: 0, phi: null, lift: 0,
    playTime: 0, trackPlay0: 0, cueUntil: 0, trackChanged: false,
    playing: false, mode: 'rest', prog: 0, rawKeys: '(nothing received yet)', thumbInfo: '',
    optimistic: null,
  });

  function defaultLabel() {
    const c = U.canvas(256, 256), x = c.getContext('2d'), r = 128;
    x.translate(r, r);
    const g = x.createRadialGradient(0, 0, 10, 0, 0, r);
    g.addColorStop(0, '#a8382b'); g.addColorStop(1, '#7c241b');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(244,228,196,0.8)'; x.lineWidth = 3;
    x.beginPath(); x.arc(0, 0, r * 0.9, 0, TAU); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, r * 0.5, 0, TAU); x.stroke();
    x.fillStyle = '#f4e4c4'; x.textAlign = 'center';
    x.font = '600 22px Georgia, serif'; x.fillText('SIDE A', 0, -r * 0.6);
    x.font = 'italic 20px Georgia, serif'; x.fillText('33 ⅓', 0, r * 0.72);
    x.strokeStyle = '#f4e4c4'; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.moveTo(0, -r * 0.12); x.quadraticCurveTo(4, -r * 0.3, 0, -r * 0.42); x.stroke();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.45;
      x.beginPath(); x.moveTo(0, -r * 0.42); x.quadraticCurveTo(Math.cos(a) * 18, -r * 0.42 + Math.sin(a) * 14 - 6, Math.cos(a) * 30, -r * 0.42 + Math.sin(a) * 10 + 10); x.stroke();
    }
    hole(x, r);
    return c;
  }
  function hole(x, r) {
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.arc(0, 0, r * 0.12, 0, TAU); x.fill();
    x.fillStyle = '#d8d3c8'; x.beginPath(); x.arc(0, 0, r * 0.055, 0, TAU); x.fill();
  }

  /** Square-crop the cover (trimming letterbox bars), make the record label and the sleeve art. */
  function artLabel(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const t = U.canvas(w, h), tx = t.getContext('2d', { willReadFrequently: true });
    tx.drawImage(img, 0, 0);
    const d = tx.getImageData(0, 0, w, h).data;
    const dark = (i) => d[i] + d[i + 1] + d[i + 2] < 54;
    const rowDark = (y) => { let n = 0, k = 0; for (let x = 0; x < w; x += 3, k++) if (dark((y * w + x) * 4)) n++; return n > k * 0.96; };
    const colDark = (x) => { let n = 0, k = 0; for (let y = 0; y < h; y += 3, k++) if (dark((y * w + x) * 4)) n++; return n > k * 0.96; };
    let top = 0, bot = h - 1, left = 0, right = w - 1;
    while (top < h * 0.3 && rowDark(top)) top++;
    while (bot > h * 0.7 && rowDark(bot)) bot--;
    while (left < w * 0.3 && colDark(left)) left++;
    while (right > w * 0.7 && colDark(right)) right--;
    const cw = right - left + 1, ch = bot - top + 1, sq = Math.min(cw, ch);
    const sx = left + (cw - sq) / 2, sy = top + (ch - sq) / 2;
    let R = 0, Gs = 0, B = 0, W = 0;
    for (let y = sy; y < sy + sq; y += Math.max(1, sq / 24)) {
      for (let x = sx; x < sx + sq; x += Math.max(1, sq / 24)) {
        const i = ((y | 0) * w + (x | 0)) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), wt = 0.15 + (mx - mn) / 255;
        R += r * wt; Gs += g * wt; B += b * wt; W += wt;
      }
    }
    const c = U.canvas(256, 256), x = c.getContext('2d'), r = 128;
    x.translate(r, r);
    x.save();
    x.beginPath(); x.arc(0, 0, r, 0, TAU); x.clip();
    x.drawImage(img, sx, sy, sq, sq, -r, -r, 256, 256);
    const v = x.createRadialGradient(0, 0, r * 0.75, 0, 0, r);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.35)');
    x.fillStyle = v; x.fillRect(-r, -r, 256, 256);
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = 2;
    x.beginPath(); x.arc(0, 0, r - 2, 0, TAU); x.stroke();
    hole(x, r);
    const cover = U.canvas(256, 256);
    cover.getContext('2d').drawImage(img, sx, sy, sq, sq, 0, 0, 256, 256);
    return { c, cover, color: W ? [R / W, Gs / W, B / W] : [190, 90, 60], info: `${w}x${h} -> crop ${sq | 0}px at ${sx | 0},${sy | 0}` };
  }

  M.init = function () {
    M.defaultLabel = M.label = defaultLabel();
  };

  const cleanTitle = (s) => String(s || '')
    .replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|mv|hd|4k|remaster(ed)?)\b[^)\]]*[)\]]/gi, '')
    .trim() || String(s || '').trim();
  const cleanArtist = (s) => String(s || '').replace(/\s*-\s*Topic$/i, '').trim();
  function setSong(title, artist) {
    const id = title + '\u0001' + artist;
    if (id !== M.id) { M.id = id; M.title = title; M.artist = artist; M.trackChanged = true; }
  }
  function clearArt() { M.label = M.defaultLabel; M.cover = null; M.thumbRaw = null; M.color = [190, 90, 60]; }

  M.onTrack = function (data) {
    let obj = data;
    if (typeof data === 'string') { try { obj = JSON.parse(data); } catch (e) { obj = null; } }
    M.rawKeys = obj ? Object.keys(obj).join(', ') : 'null (nothing playing)';
    if (!obj || (!obj.Title && !obj.Artist)) {
      M.track = null; M.status = null;
      if (M.source !== 'helper') { M.id = ''; clearArt(); }
      return;
    }
    const st = obj.PlaybackStatus ?? obj.PlaybackState ?? obj.Status ?? null;
    M.status = st == null ? null : ({ 3: 'Stopped', 4: 'Playing', 5: 'Paused' }[st] || String(st));
    M.source = 'lively';
    setSong(cleanTitle(obj.Title), cleanArtist(obj.Artist || obj.AlbumArtist));
    M.track = obj;
    const th = obj.Thumbnail;
    if (th && th !== M.thumbRaw) {
      M.thumbRaw = th;
      const img = new Image();
      img.onload = () => {
        if (M.thumbRaw !== th) return;
        try { const a = artLabel(img); M.label = a.c; M.cover = a.cover; M.color = a.color; M.thumbInfo = a.info; }
        catch (e) { M.thumbInfo = 'art error: ' + e.message; }
      };
      img.onerror = () => { M.thumbInfo = 'thumbnail failed to decode'; };
      img.src = th.startsWith('data:') ? th : 'data:image/png;base64,' + th;
    } else if (!th) {
      clearArt(); M.thumbInfo = 'no thumbnail';
    }
  };

  M.onAudio = function (arr) {
    if (!arr || !arr.length) return;
    M.audioSeen = true;
    M.audioCalls++;
    let peak = 0, sum = 0, bass = 0;
    const n = arr.length, nb = Math.max(4, n >> 3);
    for (let i = 0; i < n; i++) {
      const v = +arr[i] || 0;
      if (v > peak) peak = v;
      sum += v;
      if (i < nb) bass += v;
    }
    M.peak = peak; M.levelRaw = sum / n; M.bassRaw = bass / nb;
    const now = performance.now();
    const sig = sum.toFixed(6) + '|' + (+arr[1] || 0).toFixed(6) + '|' + (+arr[n >> 1] || 0).toFixed(6);
    M.sameFrames = sig === M.lastSig ? (M.sameFrames || 0) + 1 : 0;
    M.lastSig = sig;
    if (peak > SILENCE && M.sameFrames < 10) {
      if (now - M.lastSound > 1500) M.soundStart = now;
      M.lastSound = now;
    }
    M.norm = Math.max(M.norm * 0.9993, peak, 0.02);
  };

  const phiCache = new Map();
  const phiFor = (r) => {
    const k = Math.round(r * 1000);
    let v = phiCache.get(k);
    if (v === undefined) { v = WP.Fg.phiFor(k / 1000); phiCache.set(k, v); }
    return v;
  };

  /** Helper state with the position carried forward to now. */
  function helperNow(now) {
    const H = WP.Helper;
    if (!H || !H.online || !H.st || !H.st.status || H.st.status === 'None') return null;
    const s = H.st;
    let status = s.status;
    if (M.optimistic && now < M.optimistic.until) status = M.optimistic.status;
    const playing = /play/i.test(status);
    const pos = (s.pos || 0) + (playing && /play/i.test(s.status) ? (now - H.stAt) / 1000 : 0);
    return { status, playing, pos, dur: s.dur || 0, title: s.title, artist: s.artist };
  }

  M.update = function (now, dt) {
    const Fg = WP.Fg;
    if (M.phi == null) M.phi = Fg.PHI_REST;
    const hs = helperNow(now);
    // without Lively's track info, show what the helper reports
    if (hs && !M.track && hs.title) { if (M.source !== 'helper') clearArt(); M.source = 'helper'; setSong(cleanTitle(hs.title), cleanArtist(hs.artist)); }
    if (!hs && !M.track && M.source === 'helper') { M.source = ''; M.id = ''; }
    const has = !!M.track || !!(hs && hs.title);
    const silent = (now - M.lastSound) / 1000;
    const status = hs ? hs.status : M.status;
    if (status && /play|pause|stop|closed/i.test(status)) {
      M.playing = has && /play/i.test(status);
      M.mode = M.playing ? 'play' : has && /pause/i.test(status) ? 'cue' : 'rest';
    } else if (M.audioSeen) {
      const sustained = silent < 1.5 && M.soundStart != null && now - M.soundStart > 700;
      M.playing = has && sustained;
      if (M.playing) M.lastPlaying = now;
      M.mode = M.playing ? 'play' : has && now - (M.lastPlaying || -1e9) < 4500 ? 'cue' : 'rest';
    } else {
      M.playing = has;
      M.mode = has ? 'play' : 'rest';
    }
    M.statusText = hs ? 'helper: ' + hs.status : M.status ? 'lively: ' + M.status : M.audioSeen ? 'inferred from audio' : 'no audio';

    const target = M.playing ? RPM33 : 0;
    M.spin += (target - M.spin) * (1 - Math.exp(-dt * (M.playing ? 1.6 : 0.85)));
    if (M.spin < 0.002 && !M.playing) M.spin = 0;
    M.angle = (M.angle + M.spin * dt) % TAU;
    if (M.playing) M.playTime += dt;
    if (M.trackChanged) {
      M.trackChanged = false;
      M.trackPlay0 = M.playTime;
      if (M.lift < 0.5 && M.mode === 'play' && Math.abs(M.phi - Fg.PHI_REST) > 0.05) M.cueUntil = now + 1500;
    }
    const cueing = now < M.cueUntil;
    M.prog = hs && hs.dur > 0 ? U.clamp(hs.pos / hs.dur, 0, 1) : U.clamp((M.playTime - M.trackPlay0) / 230, 0, 1);
    let targetPhi, liftT;
    if (M.mode === 'rest') { targetPhi = Fg.PHI_REST; }
    else if (M.mode === 'cue') { targetPhi = M.phi; }
    else targetPhi = cueing ? phiFor(R_OUT) : phiFor(U.lerp(R_OUT, R_IN, M.prog));
    const dphi = targetPhi - M.phi;
    if (M.mode === 'play' && !cueing && M.lift < 0.15 && Math.abs(dphi) < 0.03) {
      M.phi += dphi * Math.min(1, dt * 2);
      liftT = 0;
    } else if (M.mode === 'cue') {
      liftT = 1;
    } else {
      liftT = Math.abs(dphi) > 0.003 || cueing ? 1 : 0;
      if (M.lift > 0.92) M.phi += U.clamp(dphi, -0.55 * dt, 0.55 * dt);
    }
    M.lift = U.clamp(M.lift + (liftT > M.lift ? 1 : liftT < M.lift ? -1 : 0) * (dt / 0.55), 0, 1);

    let lv, bs;
    if (M.audioSeen) {
      lv = Math.min(1, M.levelRaw / (M.norm * 0.42));
      bs = Math.min(1, M.bassRaw / (M.norm * 0.7));
    } else {
      lv = M.playing ? 0.45 + 0.2 * Math.sin(now / 340) * Math.sin(now / 910) : 0;
      bs = lv * 0.6;
    }
    if (!M.playing) { lv = 0; bs = 0; }
    M.vu += (lv - M.vu) * (1 - Math.exp(-dt * 6));
    M.bass += (bs - M.bass) * (1 - Math.exp(-dt * 9));
  };

  /** Controls from the turntable. Returns false when they can't reach the music. */
  M.control = function (a, frac) {
    const H = WP.Helper;
    if (!H || !H.online) return false;
    const now = performance.now();
    if (a === 'toggle') M.optimistic = { status: M.playing ? 'Paused' : 'Playing', until: now + 1800 };
    if (a === 'seek') {
      const s = H.st;
      if (!s || !(s.dur > 0) || !s.canSeek) return 'noseek';
      H.cmd('seek', U.clamp(frac, 0, 0.995) * s.dur);
      return true;
    }
    H.cmd(a);
    return true;
  };
  /** Groove radius (metres) to a fraction of the song. */
  M.fracForRadius = (r) => U.clamp((R_OUT - r) / (R_OUT - R_IN), 0, 1);

  // ---------- demo mode (?demo) for testing outside Lively ----------
  function demoArt(w, h, bars, hue, text) {
    const c = U.canvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    const y0 = bars, hh = h - bars * 2;
    const g = x.createLinearGradient(0, y0, w, y0 + hh);
    g.addColorStop(0, `hsl(${hue},70%,55%)`); g.addColorStop(1, `hsl(${(hue + 60) % 360},65%,30%)`);
    x.fillStyle = g; x.fillRect(0, y0, w, hh);
    x.fillStyle = `hsla(${(hue + 180) % 360},80%,75%,0.85)`;
    x.beginPath(); x.arc(w / 2, y0 + hh * 0.45, hh * 0.22, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.font = `bold ${hh * 0.1}px Segoe UI, Tahoma, sans-serif`; x.textAlign = 'center';
    x.fillText(text, w / 2, y0 + hh * 0.85);
    return c.toDataURL('image/png').split(',')[1];
  }
  M.startDemo = function () {
    const arts = [demoArt(300, 300, 0, 25, 'NILE'), demoArt(480, 360, 45, 200, 'حقول'), null];
    const scenes = [
      { t: { Title: 'Golden Hour on the Nile', Artist: 'Oud & Strings Ensemble - Topic', Thumbnail: arts[0] }, audio: true },
      { t: { Title: 'نسمة العصاري على الترعة', Artist: 'فرقة الحقول', Thumbnail: arts[1] }, audio: true },
      { t: { Title: 'نسمة العصاري على الترعة', Artist: 'فرقة الحقول', Thumbnail: arts[1] }, audio: false },
      { t: { Title: 'Untitled Session (no cover art)', Artist: 'Unknown Artist', Thumbnail: null }, audio: true },
      { t: null, audio: false },
    ];
    const qs = new URLSearchParams(location.search);
    const fixed = qs.get('scene');
    let idx = fixed != null ? +fixed : 0;
    const apply = () => { const s = scenes[((idx % scenes.length) + scenes.length) % scenes.length]; window.livelyCurrentTrack(JSON.stringify(s.t)); M.demoScene = ((idx % scenes.length) + scenes.length) % scenes.length; };
    apply();
    if (fixed == null) setInterval(() => { idx++; apply(); }, 22000);
    M.demoStep = (d) => { idx += d; apply(); };
    const t0 = performance.now();
    setInterval(() => {
      const s = scenes[M.demoScene];
      const H = WP.Helper;
      const paused = H && H.fake && H.fake.status !== 'Playing';
      const arr = new Array(128).fill(0);
      if (s.audio && !paused) {
        const t = (performance.now() - t0) / 1000, beat = (t * 96) / 60;
        const env = 0.35 + 0.65 * Math.exp(-(beat % 1) * 5);
        for (let i = 0; i < 128; i++) arr[i] = env * Math.pow(1 - i / 128, 1.6) * (0.55 + 0.45 * Math.abs(U.noise(t * 3 + i * 0.3, i))) * 0.4;
      }
      window.livelyAudioListener(arr);
    }, 33);
  };
})();
