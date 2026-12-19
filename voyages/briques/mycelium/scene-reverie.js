/* Le Mycélium — la Rêverie : la clairière des songes (décor) et le spectacle de 13 min 30 en onze chapitres.
   Le décor est une toile 2D placée SOUS le canvas du moteur (qui s'y superpose en « lumière ») ; le spectacle ne dessine pas
   d'hyphes lui-même : il pilote le décor (lumière, lune, aurore, brume) et envoie des gestes au moteur (semer, onde, réglages).
   Décor repris des archives (lisières en silhouette, aurore en rideaux, lune, brume). */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  function mul(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const P = new Uint8Array(512); (function () { const r = mul(4242), p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; })();
  function vn(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const h = (a, b) => P[(P[a & 255] + (b & 255)) & 255] / 255; const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  let stars = null;
  function glow(g, x, y, r, rgb, a) { if (a <= 0.001) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  function lisiere(g, W, H, base, amp, seed, col) { const step = Math.max(6, W / 120); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + step; x += step) g.lineTo(x, base * H - amp * H * (0.5 * vn(x * 0.004 + seed, seed) + 0.3 * vn(x * 0.013 + seed * 2, 3.3) + 0.2 * vn(x * 0.04, seed * 5))); g.lineTo(W + step, H); g.closePath(); g.fillStyle = col; g.fill(); }
  function decor(g, W, H, t, o) {
    const light = o.light == null ? 0.6 : o.light, k = 0.2 + 0.8 * light;
    if (!stars) { const r = mul(90210); stars = []; for (let i = 0; i < 170; i++) stars.push({ x: r(), y: r() * 0.7, s: 0.5 + r() * 1.5, p: r() * TAU }); }
    const gr = g.createLinearGradient(0, 0, 0, H * 0.8);
    gr.addColorStop(0, 'rgb(' + Math.round(3 + 4 * k) + ',' + Math.round(2 + 4 * k) + ',' + Math.round(10 + 10 * k) + ')');
    gr.addColorStop(0.6, 'rgb(' + Math.round(12 + 12 * k) + ',' + Math.round(8 + 8 * k) + ',' + Math.round(30 + 18 * k) + ')');
    gr.addColorStop(1, 'rgb(' + Math.round(22 + 14 * k) + ',' + Math.round(12 + 8 * k) + ',' + Math.round(40 + 16 * k) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const s of stars) { const a = (0.35 + 0.65 * Math.sin(t * 1.7 + s.p)) * (0.25 + 0.75 * light) + 0.1; g.fillStyle = 'rgba(230,225,255,' + a + ')'; g.fillRect(s.x * W, s.y * H, s.s, s.s); }
    // aurore en rideaux
    g.save(); g.globalCompositeOperation = 'lighter'; const step = Math.max(8, W / 90), hue = (o.hue || 0) + 150;
    for (let b = 0; b < 4; b++) {
      const h = (hue + b * 48 + Math.sin(t * 0.15 + b) * 22) % 360, top = [], bot = [];
      for (let x = 0; x <= W + step; x += step) { const yt = H * (0.08 + 0.07 * b) + Math.sin(x * 0.0045 + t * 0.35 + b * 1.7) * H * 0.05 + Math.sin(x * 0.012 - t * 0.6 + b) * H * 0.014; top.push([x, yt]); bot.push([x, yt + H * (0.14 + 0.06 * Math.sin(x * 0.003 + t * 0.2 + b))]); }
      g.beginPath(); top.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]); g.closePath();
      const gg = g.createLinearGradient(0, H * 0.08, 0, H * 0.6);
      gg.addColorStop(0, 'hsla(' + h + ',95%,62%,' + (0.2 * light) + ')'); gg.addColorStop(0.5, 'hsla(' + ((h + 30) % 360) + ',90%,55%,' + (0.07 * light) + ')'); gg.addColorStop(1, 'hsla(' + h + ',80%,40%,0)');
      g.fillStyle = gg; g.fill();
    }
    g.restore();
    // lune
    const R = Math.min(W, H) * 0.07, cx = (o.moonX == null ? 0.78 : o.moonX) * W, cy = (o.moonY == null ? 0.22 : o.moonY) * H;
    glow(g, cx, cy, R * 6, '190,190,255', 0.10 + 0.22 * light); glow(g, cx, cy, R * 2.2, '230,225,255', 0.10 + 0.25 * light);
    const dg = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); dg.addColorStop(0, 'rgba(255,252,240,' + (0.45 + 0.5 * light) + ')'); dg.addColorStop(1, 'rgba(200,196,222,' + (0.3 + 0.45 * light) + ')');
    g.fillStyle = dg; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    lisiere(g, W, H, 0.66, 0.12, 3.1, 'rgb(20,13,34)'); lisiere(g, W, H, 0.76, 0.10, 7.7, 'rgb(12,8,22)');
    const mist = o.mist == null ? 0.5 : o.mist;
    for (let i = 0; i < 7; i++) { const x = W * ((((i * 0.23 + t * 0.012 * (i % 2 ? 1 : -1)) % 1.3) + 1.3) % 1.3 - 0.15), y = H * (0.52 + 0.06 * i / 7 + 0.03 * Math.sin(t * 0.2 + i)); glow(g, x, y, W * 0.3, '170,160,210', 0.06 * mist); }
    lisiere(g, W, H, 0.9, 0.06, 12.4, 'rgb(4,3,9)');
    const g2 = g.createLinearGradient(0, H * 0.9, 0, H); g2.addColorStop(0, 'rgba(8,5,16,0)'); g2.addColorStop(1, 'rgba(3,2,7,1)'); g.fillStyle = g2; g.fillRect(0, H * 0.9, W, H * 0.1);
  }

  /* le spectacle : chapitres (t en secondes), humeur cible, gestes envoyés au moteur (x, y en fractions de l'écran) */
  const DUR = 810;
  const CH = [
    { t: 0, titre: 'Avant la lumière', m: { light: 0, hue: 0, moonX: 0.78, moonY: 0.22, mist: 0.3 } },
    { t: 45, titre: 'Une spore de nacre', m: { light: 0.3, mist: 0.45, moonX: 0.72, moonY: 0.2 }, go: [['semer', 0.35, 0.55, 1]] },
    { t: 110, titre: 'L’aurore filaire', m: { light: 0.5, moonX: 0.6, moonY: 0.18 }, go: [['semer', 0.78, 0.3, 0], ['semer', 0.6, 0.42, 0]] },
    { t: 185, titre: 'Les perles', m: { light: 0.55 }, go: [['semer', 0.62, 0.7, 1], ['onde', 0.35, 0.55]] },
    { t: 260, titre: 'Le chant de la sirène', m: { light: 0.5 }, go: [['semer', 0.3, 0.4, 2], ['semer', 0.7, 0.55, 2]] },
    { t: 345, titre: 'Le tissage', m: { light: 0.6 }, go: [['semer', 0.2, 0.8, 0], ['semer', 0.8, 0.8, 1], ['onde', 0.5, 0.6]] },
    { t: 430, titre: 'Pluie d’or', m: { light: 0.6, mist: 0.9 }, go: [['semer', 0.5, 0.35, 3], ['onde', 0.3, 0.4], ['onde', 0.7, 0.6]] },
    { t: 510, titre: 'Renversement', m: { light: 0.7, hue: 180, moonX: 0.5, moonY: 0.5 }, go: [['onde', 0.5, 0.5]] },
    { t: 590, titre: 'Le réseau se souvient', m: { light: 0.7, hue: 180 }, go: [['onde', 0.25, 0.5], ['onde', 0.75, 0.5]] },
    { t: 670, titre: 'Retour à la nuit', m: { hue: 0, light: 0.35, moonX: 0.7, moonY: 0.2 }, go: [['onde', 0.5, 0.7]] },
    { t: 735, titre: 'Aube', m: { light: 0.1, mist: 0.4 } },
  ];

  function creer() {
    const mood = { light: 0.5, hue: 0, moonX: 0.78, moonY: 0.22, mist: 0.5 }, tgt = Object.assign({}, mood);
    let show = false, ts = 0, ch = -1;
    return {
      get spectacle() { return show; },
      get chapitre() { return show && ch >= 0 ? CH[ch].titre : ''; },
      get duree() { return DUR; },
      get avance() { return ts / DUR; },
      demarrer() { show = true; ts = 0; ch = -1; },
      arreter() { show = false; ch = -1; Object.assign(tgt, { light: 0.5, hue: 0, moonX: 0.78, moonY: 0.22, mist: 0.5 }); },
      /* hote : { semer(x,y,e), onde(x,y), W, H } (pixels CSS) */
      frame(g, W, H, t, dt, hote) {
        if (show) {
          ts += dt;
          let k = -1; for (let i = 0; i < CH.length; i++) if (ts >= CH[i].t) k = i;
          if (k !== ch) { ch = k; if (k >= 0) { Object.assign(tgt, CH[k].m); (CH[k].go || []).forEach((a) => { try { if (a[0] === 'semer') hote.semer(a[1] * W, a[2] * H, a[3]); else hote.onde(a[1] * W, a[2] * H); } catch (e) { /* rien */ } }); if (hote.chapitre) hote.chapitre(CH[k].titre); } }
          if (ts > DUR) { show = false; ch = -1; if (hote.fin) hote.fin(); }
        }
        const q = 1 - Math.exp(-dt * 0.5); for (const key in mood) mood[key] += (tgt[key] - mood[key]) * q;
        decor(g, W, H, t, mood);
      },
    };
  }
  window.REVERIE = { creer, CH, DUR };
})();
