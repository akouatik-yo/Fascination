// Banc déterministe : Math.random à graine, horloge et requestAnimationFrame simulés, minuteries simulées, transitions CSS coupées.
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
  window.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
    document.head.appendChild(st);
  });
})();
// Gestes simulés (bancs seulement) : événements pointeur dont l'horodatage suit l'horloge simulée.
window.__ptr = (sel, type, x, y, o = {}) => {
  const el = document.querySelector(sel);
  const ev = new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: o.id || 1, pointerType: o.pointerType || 'mouse', pressure: o.pressure ?? (type === 'pointerup' ? 0 : 0.5), button: o.button || 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true });
  Object.defineProperty(ev, 'timeStamp', { value: window.__now() });
  el.dispatchEvent(ev);
};
// Empreinte de la feuille (à lire dans la même tâche que le dernier dessin).
window.__hashSheet = () => {
  const u = document.getElementById('sheet').toDataURL();
  let a = 0x811c9dc5;
  for (let i = 0; i < u.length; i++) { a ^= u.charCodeAt(i); a = Math.imul(a, 16777619); }
  return u.length + ':' + (a >>> 0).toString(16);
};
window.__tickHash = (n, dt) => { window.__tick(n, dt); return window.__hashSheet(); };
