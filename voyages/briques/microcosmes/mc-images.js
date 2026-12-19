/* Microcosmes — chargement des images (WebP relatifs à la page), avec repli procédural.
   MCIMAGES.charger(url, repli?) → Promise<Image|Canvas>   (jamais de rejet : en cas d'échec, le repli ou un canvas neutre)
   MCIMAGES.repli(type, w, graine) → canvas (texture douce, couleurs par type : 'clair'|'phase'|'meb'|'met'|'stereo'|'eau')
   MCIMAGES.cache, MCIMAGES.base (préfixe d'URL, '' par défaut) */
(function (g) {
  'use strict';
  var cache = {};
  var PAL = { clair: [[236, 232, 214], [190, 205, 170]], eau: [[232, 230, 214], [206, 212, 196]], phase: [[128, 128, 126], [150, 150, 146]],
    meb: [[24, 24, 26], [150, 150, 152]], met: [[200, 200, 200], [70, 70, 72]], stereo: [[40, 36, 32], [150, 130, 100]] };
  function rng(s) { s = s >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function repli(type, w, graine) {
    w = w || 512; var c = document.createElement('canvas'); c.width = c.height = w; var x = c.getContext('2d'), p = PAL[type] || PAL.clair, r = rng(graine || 7);
    x.fillStyle = 'rgb(' + p[0].join(',') + ')'; x.fillRect(0, 0, w, w);
    for (var i = 0; i < 70; i++) { var X = r() * w, Y = r() * w, R = w * (0.03 + r() * 0.12), gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, 'rgba(' + p[1].join(',') + ',0.25)'); gr.addColorStop(1, 'rgba(' + p[1].join(',') + ',0)'); x.fillStyle = gr; x.fillRect(X - R, Y - R, 2 * R, 2 * R); }
    return c;
  }
  function charger(url, rep) {
    if (cache[url]) return cache[url];
    cache[url] = new Promise(function (ok) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(typeof rep === 'function' ? rep() : (rep || repli('clair', 256, 3))); };
      im.src = (API.base || '') + url;
    });
    return cache[url];
  }
  var API = { base: '', cache: cache, charger: charger, repli: repli, rng: rng };
  g.MCIMAGES = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
