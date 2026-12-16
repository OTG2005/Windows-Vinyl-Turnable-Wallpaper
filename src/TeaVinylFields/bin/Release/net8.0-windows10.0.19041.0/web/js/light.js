/* Time of day: sun position from the clock, and the palette that goes with it. */
(function () {
  'use strict';
  const { U } = WP;

  const NIGHT = { top: '#050817', mid: '#0a1128', hor: '#141d3a', tint: [0.17, 0.2, 0.33], amb: [0.1, 0.11, 0.18] };
  const DAY = { top: '#4a8bdc', mid: '#8fc0e8', hor: '#d5e9f1', tint: [1, 0.99, 0.96], amb: [0.74, 0.7, 0.64] };
  // The balcony faces west: evenings get the sunset, mornings the pink "belt of Venus".
  const PM = [
    { e: -90, ...NIGHT }, { e: -16, ...NIGHT },
    { e: -9, top: '#0f1a3e', mid: '#283364', hor: '#62507a', tint: [0.3, 0.31, 0.48], amb: [0.2, 0.2, 0.3] },
    { e: -4, top: '#1d2a5a', mid: '#5a4d80', hor: '#cf7c5c', tint: [0.48, 0.42, 0.5], amb: [0.32, 0.28, 0.34] },
    { e: 0, top: '#324c88', mid: '#c4876f', hor: '#ffa758', tint: [0.86, 0.62, 0.48], amb: [0.52, 0.4, 0.34] },
    { e: 5, top: '#4b7abf', mid: '#e0ad88', hor: '#ffc983', tint: [1, 0.82, 0.64], amb: [0.64, 0.52, 0.43] },
    { e: 14, top: '#4a88d2', mid: '#a4c8e4', hor: '#efdfc0', tint: [1, 0.94, 0.84], amb: [0.7, 0.64, 0.57] },
    { e: 35, ...DAY }, { e: 91, ...DAY },
  ];
  const AM = [
    { e: -90, ...NIGHT }, { e: -16, ...NIGHT },
    { e: -9, top: '#152049', mid: '#343e6d', hor: '#5b5880', tint: [0.32, 0.33, 0.48], amb: [0.2, 0.2, 0.3] },
    { e: -4, top: '#32477f', mid: '#9282a6', hor: '#ddacaf', tint: [0.56, 0.53, 0.62], amb: [0.34, 0.32, 0.38] },
    { e: 1, top: '#5a80bd', mid: '#c2b0c4', hor: '#f2cfbf', tint: [0.88, 0.8, 0.74], amb: [0.52, 0.48, 0.48] },
    { e: 7, top: '#6598d4', mid: '#b2cfe9', hor: '#efe3d2', tint: [1, 0.93, 0.86], amb: [0.64, 0.6, 0.56] },
    { e: 20, top: '#4f8edb', mid: '#99c6ea', hor: '#d9eaf1', tint: [1, 0.98, 0.94], amb: [0.7, 0.67, 0.62] },
    { e: 91, ...DAY },
  ];

  function interp(list, e) {
    let i = 0;
    while (i < list.length - 2 && e > list[i + 1].e) i++;
    const a = list[i], b = list[i + 1];
    const t = U.clamp((e - a.e) / (b.e - a.e), 0, 1);
    return {
      top: U.mix(a.top, b.top, t), mid: U.mix(a.mid, b.mid, t), hor: U.mix(a.hor, b.hor, t),
      tint: U.mix(a.tint, b.tint, t), amb: U.mix(a.amb, b.amb, t),
    };
  }

  function solar(date, lat) {
    const y = date.getFullYear();
    const doy = Math.floor((date - new Date(y, 0, 0)) / 864e5);
    const decl = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (284 + doy)) / 365);
    const jan = new Date(y, 0, 1).getTimezoneOffset(), jul = new Date(y, 6, 1).getTimezoneOffset();
    const dst = date.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0;
    const hrs = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const noon = 12 + dst;
    const la = (lat * Math.PI) / 180;
    const H = ((hrs - noon) * 15 * Math.PI) / 180;
    const el = (Math.asin(Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(H)) * 180) / Math.PI;
    const cosH0 = (Math.sin((-0.833 * Math.PI) / 180) - Math.sin(la) * Math.sin(decl)) / (Math.cos(la) * Math.cos(decl));
    const h0 = (Math.acos(U.clamp(cosH0, -1, 1)) * 180) / Math.PI / 15;
    return { el, pm: hrs >= noon, hrs, rise: noon - h0, set: noon + h0 };
  }

  function moonPhase(date) {
    const syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
    let p = ((date.getTime() - ref) / 864e5) % syn / syn;
    if (p < 0) p += 1;
    return p; // 0 new, 0.5 full
  }

  // Fixed looks for the "Time of day" property (index 0 = follow the clock).
  const MODES = [
    null,
    { el: -3, pm: false, h: 6.1 },
    { el: 16, pm: false, h: 8.6 },
    { el: 62, pm: true, h: 12.6 },
    { el: 8, pm: true, h: 16.1 },
    { el: 0.6, pm: true, h: 17.0 },
    { el: -6, pm: true, h: 17.6, tn: 0.03 },
    { el: -35, pm: true, h: 22.5, tn: 0.35 },
  ];

  WP.Light = {
    compute(now, lat, mode, hourOverride) {
      let s;
      const m = MODES[mode];
      if (m) s = { el: m.el, pm: m.pm, hrs: m.h, rise: 6.4, set: 17.2 };
      else {
        let d = now;
        if (hourOverride != null && !isNaN(hourOverride)) {
          d = new Date(now);
          d.setHours(Math.floor(hourOverride), Math.round((hourOverride % 1) * 60), 0, 0);
        }
        s = solar(d, lat);
      }
      const el = s.el, pm = s.pm;
      const P = { el, pm, hrs: s.hrs, ...interp(pm ? PM : AM, el) };
      P.haze = P.hor;
      P.day = U.smooth(-6, 8, el);
      P.stars = 1 - U.smooth(-13, -4, el);
      P.lantern = 1 - U.smooth(-5, 2, el);
      P.beam = pm ? U.smooth(0.3, 4, el) * (1 - U.smooth(48, 68, el)) : 0;
      P.village = 1 - U.smooth(-7, -1.5, el);
      P.activity = U.smooth(-5, 1, el);
      P.golden = pm ? U.smooth(-3, 2, el) * (1 - U.smooth(9, 20, el)) : 0;

      const sunCol = el < 0 ? U.hex('#ff7f3f')
        : el < 6 ? U.mix('#ff8f45', '#ffd27a', el / 6)
          : U.mix('#ffd27a', '#fff4dc', U.clamp((el - 6) / 14, 0, 1));
      P.strings = 1 - U.smooth(-6, 1, el);
      P.sun = {
        col: sunCol, x: 560 + el * 10, y: 426 - el * 21,
        vis: pm && el > -1.2 && el < 16,
        glow: pm ? U.smooth(-6, 0, el) * (1 - U.smooth(14, 40, el)) : 0,
      };

      const ph = moonPhase(now);
      let tn;
      if (m && m.tn != null) tn = m.tn;
      else {
        const len = 24 - s.set + s.rise;
        tn = s.hrs >= s.set ? (s.hrs - s.set) / len : s.hrs <= s.rise ? (s.hrs + 24 - s.set) / len : 0;
      }
      tn = U.clamp(tn, 0, 1);
      const illum = (1 - Math.cos(2 * Math.PI * ph)) / 2;
      P.moon = {
        phase: ph, illum,
        x: 380 + 720 * tn, y: 408 - 236 * Math.sin(Math.PI * tn),
        alpha: (1 - U.smooth(-8, -2, el)) * U.smooth(0.03, 0.12, illum),
      };
      P.key = [Math.round(el / 0.7), pm ? 1 : 0, Math.round(P.moon.x / 8)].join('|');
      return P;
    },
  };
})();
