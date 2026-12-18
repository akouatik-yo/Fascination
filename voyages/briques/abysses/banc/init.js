// Banc déterministe : Math.random à graine, horloge et requestAnimationFrame simulés, minuteries simulées.
(() => {
  let s = 20261218;
  function mulberry() { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  let nrand = 0;
  Math.random = function () { nrand++; return mulberry(); };
  window.__reseed = (v) => { s = v | 0; nrand = 0; };
  window.__nrand = () => nrand;
  let now = 5000;
  performance.now = () => now;
  Date.now = () => 1.7e12 + now;
  let q = [], rid = 0, timers = [], tid = 0;
  window.requestAnimationFrame = (cb) => { q.push([++rid, cb]); return rid; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  window.setTimeout = (fn, ms = 0, ...a) => { timers.push({ id: ++tid, at: now + (ms || 0), fn, a, every: 0 }); return tid; };
  window.setInterval = (fn, ms = 0, ...a) => { timers.push({ id: ++tid, at: now + (ms || 1), fn, a, every: ms || 1 }); return tid; };
  window.clearTimeout = window.clearInterval = (i) => { timers = timers.filter((t) => t.id !== i); };
  function fire() { for (;;) { const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!due) break; if (due.every) due.at += due.every; else timers = timers.filter((t) => t !== due); due.fn(...due.a); } }
  window.__pending = () => q.length;
  window.__now = () => now;
  window.__tick = (n, dt = 1000 / 30) => {
    for (let i = 0; i < n; i++) {
      now += dt; fire();
      const cur = q; q = [];
      for (const [, cb] of cur) cb(now);
    }
  };
  window.__advance = (ms) => { now += ms; fire(); };
  // Empreinte du dernier tableau dessiné par WebGL (à lire dans la même tâche que le dernier dessin) :
  // elle ne dépend pas de la composition du DOM par le navigateur.
  window.__hashCanvas = () => {
    const c = window.__ab.canvas, g = c.getContext('webgl2') || c.getContext('webgl');
    const w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
    let a = 0x811c9dc5, b = 0;
    for (let i = 0; i < px.length; i++) { a ^= px[i]; a = Math.imul(a, 16777619); b = (b + px[i] * ((i % 251) + 1)) | 0; }
    return w + 'x' + h + ':' + (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16);
  };
  window.__tickHash = (n, dt) => { window.__tick(n, dt); return window.__hashCanvas(); };
  window.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
    document.head.appendChild(st);
  });
})();
