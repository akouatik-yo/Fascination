/* La vitrine : regarder une merveille de près (contrat : CONTRAT.md).
   VT.ouvrir(id, { depuis:{x,y}, fond:<canvas ou image> }) → promesse ; VT.fermer() ; VT.ouverte() ; VT.retour() (true si elle s'est fermée).
   three.js est celui de la page (global THREE). Un seul moteur de rendu, rendu à la fermeture.
   Essais : VT.manuel = true puis VT.pas(dt, n) ; VT.regler({ rx, ry, zoom, x, y }) ; VT.etat(). */
(function (racine) {
  'use strict';
  const VT = racine.VT = racine.VT || {};
  const BASE = (document.currentScript && document.currentScript.src.replace(/[^/]*$/, '')) || '';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180;
  const doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, sortie = (t) => 1 - Math.pow(1 - borne(t, 0, 1), 3);
  const hasard = (g) => () => { g = (g + 1831565813) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let S = null, catalogue = VT.catalogue || null;

  /* ---------- fichiers (file:// : XHR, puis une adresse blob, que WebGL accepte) ---------- */
  const lire = (url, type) => new Promise((ok, non) => { const x = new XMLHttpRequest(); x.open('GET', BASE + url); x.responseType = type || 'text'; x.onload = () => ((x.status === 200 || x.status === 0) && x.response ? ok(x.response) : non(new Error(url))); x.onerror = () => non(new Error(url)); x.send(); });
  const image = async (url) => { const u = URL.createObjectURL(await lire(url, 'blob')), im = new Image(); try { await new Promise((ok, non) => { im.onload = ok; im.onerror = () => non(new Error(url)); im.src = u; }); await (im.decode ? im.decode().catch(() => {}) : 0); } finally { URL.revokeObjectURL(u); } return im; };
  /* le catalogue des murs, et celui des volumes s'il est là */
  VT.charger = async () => {
    if (catalogue) return catalogue;
    const a = JSON.parse(await lire('catalogue.json')); let b = {}; try { b = JSON.parse(await lire('catalogue-volumes.json')); } catch (e) { /* pas encore de volumes */ }
    return (catalogue = VT.catalogue = Object.assign({}, b, a));
  };
  /* ce qui ne sert qu'à certains objets, chargé la première fois qu'on en a besoin */
  const charges = {};
  const ajouter = (nom, css) => charges[nom] || (charges[nom] = new Promise((ok) => { const b = document.createElement(css ? 'link' : 'script'); if (css) { b.rel = 'stylesheet'; b.href = BASE + nom; } else b.src = BASE + nom; b.onload = () => ok(true); b.onerror = () => { delete charges[nom]; b.remove(); ok(false); }; document.head.appendChild(b); }));
  const style = () => (document.querySelector('link[href$="vitrine.css"]') ? Promise.resolve() : ajouter('vitrine.css', true));
  VT.connait = (id) => !!(catalogue && catalogue[id]);

  /* ---------- les sons : un glissement, un petit ting (par la sortie commune si la page l'a) ---------- */
  let audio = null;
  function son(quoi) {
    if (VT.muet) return;
    try {
      if (!audio) { const AC = racine.AudioContext || racine.webkitAudioContext; if (!AC) return; const c = new AC(); const g = c.createGain(); g.gain.value = .5; g.connect(racine.SORTIE_AUDIO ? racine.SORTIE_AUDIO.creer(c).entree : c.destination); audio = { c, g }; }
      const { c, g } = audio; if (c.state === 'suspended') c.resume(); const t = c.currentTime;
      if (quoi === 'ting') for (const [f, v, d, r] of [[1760, .10, 1.6, 0], [2637, .055, 1.1, .012], [4186, .022, .6, .018]]) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f; a.gain.setValueAtTime(0, t + r); a.gain.linearRampToValueAtTime(v, t + r + .006); a.gain.exponentialRampToValueAtTime(.0005, t + r + d); o.connect(a); a.connect(g); o.start(t + r); o.stop(t + r + d + .05); }
      else { const n = Math.floor(c.sampleRate * .55), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), h = hasard(7); for (let i = 0; i < n; i++) d[i] = (h() * 2 - 1) * Math.pow(Math.sin(Math.PI * i / n), 2); const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(quoi === 'retour' ? 1900 : 500, t); f.frequency.exponentialRampToValueAtTime(quoi === 'retour' ? 420 : 2100, t + .5); a.gain.value = .16; s.connect(f); f.connect(a); a.connect(g); s.start(t); }
    } catch (e) { /* pas de son : tant pis */ }
  }

  /* ---------- le décor derrière : une seule image, réduite puis agrandie (aucun flou recalculé) ---------- */
  function peindreFond(cv, source, cx, cy) {
    const W = cv.width = Math.max(320, Math.round(innerWidth / 2)), H = cv.height = Math.max(160, Math.round(innerHeight / 2)), g = cv.getContext('2d');
    g.fillStyle = '#080604'; g.fillRect(0, 0, W, H);
    const l = source && (source.naturalWidth || source.width), h = source && (source.naturalHeight || source.height);
    if (l && h) {
      try {
        const pas = (src, w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, hh); return c; };
        const r = h / l; let c = pas(source, 640, Math.max(2, Math.round(640 * r)));
        for (const w of [320, 160, 80, 40]) c = pas(c, w, Math.max(2, Math.round(w * r)));
        for (const w of [64, 40, 72, 48]) c = pas(c, w, Math.max(2, Math.round(w * r)));
        for (const w of [96, 192, 384, 768]) c = pas(c, w, Math.max(2, Math.round(w * r)));
        const k = Math.max(W / c.width, H / c.height) * 1.08; g.drawImage(c, (W - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k);
        g.fillStyle = 'rgba(11,7,4,.38)'; g.fillRect(0, 0, W, H);
      } catch (e) { g.fillStyle = '#080604'; g.fillRect(0, 0, W, H); }
    }
    const x = cx * W / innerWidth, y = cy * H / innerHeight;
    let d = g.createRadialGradient(x, y - H * .12, 0, x, y, Math.max(W, H) * .52);
    d.addColorStop(0, 'rgba(255,198,120,.17)'); d.addColorStop(.45, 'rgba(255,170,90,.055)'); d.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = d; g.fillRect(0, 0, W, H);
    d = g.createRadialGradient(x, y, H * .35, W / 2, H / 2, Math.hypot(W, H) * .62); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,.66)'); g.fillStyle = d; g.fillRect(0, 0, W, H);
    /* le grain : il empêche les bandes dans les dégradés sombres */
    const im = g.getImageData(0, 0, W, H), p = im.data, rd = hasard(11); for (let i = 0; i < p.length; i += 4) { const n = (rd() - .5) * 5; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(im, 0, 0);
  }

  /* ---------- la plaque : laiton patiné et ivoire, tout est dessiné ici ---------- */
  function patine(cv, w, h) {
    const k = Math.min(2, devicePixelRatio || 1); cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d'), r = hasard(5); g.scale(k, k);
    let d = g.createLinearGradient(0, 0, w * .7, h);
    [[0, '#d9bc74'], [.16, '#a68440'], [.34, '#c9a961'], [.52, '#8f6e30'], [.7, '#b7954d'], [.86, '#806128'], [1, '#a98843']].forEach(([s, c]) => d.addColorStop(s, c)); g.fillStyle = d; g.fillRect(0, 0, w, h);
    for (let i = 0; i < h * 5; i++) { const y = r() * h, x = r() * w - 40, l = 20 + r() * 150; g.fillStyle = r() < .5 ? 'rgba(255,238,180,' + (.04 + r() * .09) + ')' : 'rgba(60,38,6,' + (.04 + r() * .09) + ')'; g.fillRect(x, y, l, .6); }
    for (let i = 0; i < 70; i++) { const bord = r() < .75, x = bord ? (r() < .5 ? r() * 22 : w - r() * 22) : r() * w, y = bord && r() < .5 ? (r() < .5 ? r() * 30 : h - r() * 30) : r() * h, q = 3 + r() * 20; d = g.createRadialGradient(x, y, 0, x, y, q); const c = r() < .22 ? '52,78,52' : '48,28,4'; d.addColorStop(0, 'rgba(' + c + ',' + (.1 + r() * .2) + ')'); d.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = d; g.fillRect(x - q, y - q, 2 * q, 2 * q); }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { d = g.createRadialGradient(x, y, 0, x, y, 80); d.addColorStop(0, 'rgba(40,24,2,.45)'); d.addColorStop(1, 'rgba(40,24,2,0)'); g.fillStyle = d; g.fillRect(x - 80, y - 80, 160, 160); }
    /* deux filets gravés près du bord : un creux sombre et sa lèvre claire */
    const filet = (m, e) => { g.lineWidth = e; g.strokeStyle = 'rgba(58,36,4,.7)'; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.lineWidth = .8; g.strokeStyle = 'rgba(255,240,188,.6)'; g.strokeRect(m + e * .8, m + e * .8, w - 2 * m, h - 2 * m); };
    filet(4.5, 1.3); filet(8, .7);
  }
  function grain(cv, w, h) {
    cv.width = w; cv.height = h; const g = cv.getContext('2d'), r = hasard(9);
    for (let i = 0; i < w * h / 26; i++) { g.fillStyle = 'rgba(120,88,36,' + (.03 + r() * .09) + ')'; g.fillRect(r() * w, r() * h, 1 + r() * 1.4, 1); }
    g.lineCap = 'round'; for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * h, a = r() * 7; g.strokeStyle = 'rgba(150,110,50,.09)'; g.lineWidth = .5 + r(); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 14; j++) { a += (r() - .5) * 1.1; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); }
  }
  /* le double filet et les quatre écoinçons de l'ivoire */
  function filets(svg, w, h) {
    const coin = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 19C11 19 19 11 19 0M0 12.5C7 12.5 12.5 7 12.5 0" fill="none"/><path d="M19 0c4 0 7 1 8 4-2 2-5 1-5-1M0 19c0 4 1 7 4 8 2-2 1-5-1-5" fill="none"/><circle cx="5.5" cy="5.5" r="1.9" fill="#93712f" stroke="none"/></g>`;
    const m = 9, n = 13, cadre = (q, c) => `M${q + c} ${q}H${w - q - c}A${c} ${c} 0 0 0 ${w - q} ${q + c}V${h - q - c}A${c} ${c} 0 0 0 ${w - q - c} ${h - q}H${q + c}A${c} ${c} 0 0 0 ${q} ${h - q - c}V${q + c}A${c} ${c} 0 0 0 ${q + c} ${q}Z`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<g fill="none" stroke="#93712f"><path d="${cadre(m, 17)}" stroke-width="1.5"/><path d="${cadre(n, 14)}" stroke-width=".6"/>${coin(m + 1, m + 1, .85, .85).replace('<g ', '<g stroke-width="1" ')}${coin(w - m - 1, m + 1, -.85, .85)}${coin(m + 1, h - m - 1, .85, -.85)}${coin(w - m - 1, h - m - 1, -.85, -.85)}</g>`;
  }
  const FLEURON = '<svg class="vt-fleuron" viewBox="0 0 160 18" aria-hidden="true"><g fill="none" stroke="#93712f" stroke-width="1.1" stroke-linecap="round"><path d="M8 9h42M152 9h-42"/><path d="M50 9c8 0 9-6 15-6 5 0 6 7 1 7-3 0-3-4 0-4M110 9c-8 0-9-6-15-6-5 0-6 7-1 7 3 0 3-4 0-4M52 9c7 1 10 6 17 4M108 9c-7 1-10 6-17 4"/></g><path d="M80 1l6 8-6 8-6-8z" fill="#93712f"/><path d="M80 5l3 4-3 4-3-4z" fill="#f7edd2"/><g fill="#93712f"><circle cx="5" cy="9" r="2"/><circle cx="155" cy="9" r="2"/><circle cx="70" cy="9" r="1.6"/><circle cx="90" cy="9" r="1.6"/></g></svg>';
  const CROIX = '<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M19 19l14 14M33 19L19 33" stroke="#f3dfa9" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>';

  /* ---------- trois dimensions ---------- */
  /* un atelier de studio peint à la main, pour les reflets du métal */
  function studio(T, rendu) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    let d = g.createLinearGradient(0, 0, 0, 256); d.addColorStop(0, '#6a5940'); d.addColorStop(.45, '#2b2117'); d.addColorStop(.75, '#130d08'); d.addColorStop(1, '#3a2a18'); g.fillStyle = d; g.fillRect(0, 0, 512, 256);
    const boite = (x, y, rx, ry, coul, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); d = g.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, 'rgba(' + coul + ',' + a + ')'); d.addColorStop(.55, 'rgba(' + coul + ',' + a * .8 + ')'); d.addColorStop(1, 'rgba(' + coul + ',0)'); g.fillStyle = d; g.fillRect(-1, -1, 2, 2); g.restore(); };
    boite(150, 62, 85, 55, '255,238,205', 1); boite(340, 95, 26, 80, '255,218,160', .9); boite(455, 70, 30, 90, '160,190,255', .6); boite(40, 120, 45, 40, '255,190,110', .7); boite(256, 10, 200, 40, '255,230,190', .55);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace;
    const p = new T.PMREMGenerator(rendu), env = p.fromEquirectangular(t); p.dispose(); t.dispose(); return env.texture;
  }
  const rondDoux = (T, coul, plein) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, coul + plein + ')'); d.addColorStop(.5, coul + plein * .5 + ')'); d.addColorStop(1, coul + '0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); };

  /* une moulure : un profil [écart vers l'extérieur, hauteur] balayé autour d'un rectangle, coupé d'onglet */
  function moulure(T, l, h, profil) {
    const P = [], N = [], U = [], I = [], L = profil.length;
    const normales = profil.map((p, i) => { const a = profil[Math.max(0, i - 1)], b = profil[Math.min(L - 1, i + 1)], do_ = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(do_, dz) || 1; return [-dz / n, do_ / n]; });
    const cotes = [[[-1, 1], [1, 1], [0, 1]], [[1, 1], [1, -1], [1, 0]], [[1, -1], [-1, -1], [0, -1]], [[-1, -1], [-1, 1], [-1, 0]]];
    cotes.forEach(([a, b, dehors]) => {
      const n0 = P.length / 3, long = dehors[0] ? h : l;
      profil.forEach(([o, z], i) => { for (const [s, k] of [[a, 0], [b, 1]]) { P.push(s[0] * (l / 2 + o), s[1] * (h / 2 + o), z); N.push(dehors[0] * normales[i][0], dehors[1] * normales[i][0], normales[i][1]); U.push((k - .5) * (long + 2 * o), i / (L - 1)); } });
      for (let i = 0; i < L - 1; i++) { const q = n0 + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const arc = (o0, z0, o1, z1, bombe, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, b = Math.sin(Math.PI * t) * bombe, dx = o1 - o0, dz = z1 - z0, m = Math.hypot(dx, dz) || 1; return [o0 + dx * t - dz / m * b, z0 + dz * t + dx / m * b]; });
  /* le relief sculpté de la grosse moulure : des feuilles et des perles, en carte de relief */
  function sculpture(T) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#666'; g.fillRect(0, 0, 256, 128);
    const feuille = (x, y, a, lg, la) => { g.save(); g.translate(x, y); g.rotate(a); const d = g.createRadialGradient(lg * .45, 0, 1, lg * .45, 0, lg * .6); d.addColorStop(0, '#fff'); d.addColorStop(1, '#777'); g.fillStyle = d; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(lg * .25, -la, lg * .8, -la, lg, 0); g.bezierCurveTo(lg * .8, la * .55, lg * .25, la, 0, 0); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(lg * .5, -la * .25, lg - 6, 0); g.stroke(); g.restore(); };
    /* une guirlande continue : la tige ondule, les feuilles se chevauchent, des perles dans les creux */
    const tige = (x) => 64 + 20 * Math.sin(x * Math.PI / 128);
    for (let x = -128; x <= 384; x += 32) { const y = tige(x), p = Math.atan(20 * Math.PI / 128 * Math.cos(x * Math.PI / 128)); feuille(x, y, p - .75, 54, 19); feuille(x, y, p + .75, 54, 19); feuille(x + 16, tige(x + 16), p + .08, 38, 11); }
    g.strokeStyle = '#ddd'; g.lineWidth = 7; g.beginPath(); for (let x = -8; x <= 264; x += 8) g.lineTo(x, tige(x)); g.stroke();
    for (const x of [64, 192]) { g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(x, x === 64 ? 30 : 98, 10, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  /* la même moulure autour d'un ovale */
  function moulureOvale(T, l, h, profil) {
    const P = [], N = [], U = [], I = [], L = profil.length, M = 160; let s = 0, ax = l / 2, ay = 0;
    for (let k = 0; k <= M; k++) {
      const a = k / M * Math.PI * 2, x = Math.cos(a) * l / 2, y = Math.sin(a) * h / 2; let nx = Math.cos(a) * h, ny = Math.sin(a) * l; const n = Math.hypot(nx, ny); nx /= n; ny /= n; s += Math.hypot(x - ax, y - ay); ax = x; ay = y;
      profil.forEach(([o, z], i) => { const p = profil[Math.max(0, i - 1)], q = profil[Math.min(L - 1, i + 1)], d = q[0] - p[0], dz = q[1] - p[1], m = Math.hypot(d, dz) || 1; P.push(x + nx * o, y + ny * o, z); N.push(-dz / m * nx, -dz / m * ny, d / m); U.push(s, i / (L - 1)); });
    }
    for (let k = 0; k < M; k++) for (let i = 0; i < L - 1; i++) { const a = k * L + i, b = a + L; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const TEINTES = {
    or: { or: 0xd8ac58, creux: 0x8a6a34, coeur: 0xd2a450, bois: 0x24130a },
    noyer: { or: 0xc89a4c, creux: 0x4a2a12, coeur: 0x6e3c1a, bois: 0x33190b, boiseux: true },
    ebene: { or: 0xe0b660, creux: 0x1a110b, coeur: 0xcf9f4c, bois: 0x0f0a07 },
  };
  function cadre(T, l, h, env, modele, ovale) {
    const K = TEINTES[modele] || TEINTES.or;
    const G = new T.Group(), or = (o) => new T.MeshStandardMaterial(Object.assign({ color: K.or, metalness: 1, roughness: .34, envMap: env, envMapIntensity: 1.25 }, o));
    const bois = new T.MeshStandardMaterial({ color: K.bois, metalness: .1, roughness: .38, envMap: env, envMapIntensity: .7 });
    const sc = sculpture(T); sc.repeat.set(1 / .34, 1);
    const seg = (prof, mat) => { G.add(new T.Mesh((ovale ? moulureOvale : moulure)(T, l, h, prof), mat)); };
    seg([[-.012, -.01], [-.012, .030], [.006, .040]], or({ roughness: .22 }));                  // la feuillure
    seg(arc(.006, .040, .040, .052, .010, 8), or({ roughness: .26 }));
    seg(arc(.040, .052, .074, .066, -.012, 8), or({ color: K.creux, roughness: .52 }));        // la gorge, patinée
    seg(arc(.074, .066, .178, .084, .052, 16), or(Object.assign({ bumpMap: sc, bumpScale: 3.6, color: K.coeur, roughness: .36 }, K.boiseux ? { metalness: .35, roughness: .3 } : {})));
    seg(arc(.178, .084, .196, .062, .006, 5), or({ color: K.creux, roughness: .5 }));
    seg(arc(.196, .062, .232, .060, .012, 8), bois);
    seg(arc(.232, .060, .262, .030, .020, 10), or({ roughness: .28 }));
    seg([[.262, .030], [.262, -.075]], bois);
    /* les perles */
    const boule = new T.SphereGeometry(1, 10, 8), perles = (o, z, r, pas, mat) => { if (ovale) { const a_ = l / 2 + o, b_ = h / 2 + o, n = Math.round(Math.PI * (a_ + b_) / pas), m = new T.InstancedMesh(boule, mat, n), q = new T.Matrix4(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; m.setMatrixAt(i, q.makeScale(r, r, r).setPosition(Math.cos(a) * a_, Math.sin(a) * b_, z)); } G.add(m); return; } const pts = [], w = l + 2 * o, hh = h + 2 * o, nx = Math.max(2, Math.round(w / pas)), ny = Math.max(2, Math.round(hh / pas)); for (let i = 0; i < nx; i++) pts.push([-w / 2 + w * i / nx, hh / 2], [w / 2 - w * i / nx, -hh / 2]); for (let i = 0; i < ny; i++) pts.push([w / 2, hh / 2 - hh * i / ny], [-w / 2, -hh / 2 + hh * i / ny]); const m = new T.InstancedMesh(boule, mat, pts.length), q = new T.Matrix4(); pts.forEach(([x, y], i) => m.setMatrixAt(i, q.makeScale(r, r, r).setPosition(x, y, z))); G.add(m); };
    perles(.026, .056, .0105, .027, or({ roughness: .2 }));
    perles(.214, .068, .0085, .021, or({ roughness: .25 }));
    /* les fleurons d'angle */
    const or2 = or({ color: 0xe0b660, roughness: .26 });
    for (const [sx, sy] of ovale ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const f = new T.Group(); f.position.set(sx * (l / 2 + .128), sy * (h / 2 + .128), .128); f.rotation.z = Math.atan2(sy, sx);
      for (let i = 0; i < 8; i++) { const p = new T.Mesh(boule, or2), a = i * Math.PI / 4, grand = i % 2 === 0 ? 1 : .72; p.scale.set(.052 * grand, .022 * grand, .016); p.position.set(Math.cos(a) * .05 * grand, Math.sin(a) * .05 * grand, 0); p.rotation.z = a; f.add(p); }
      const coeur = new T.Mesh(boule, or2); coeur.scale.set(.031, .031, .03); coeur.position.z = .008; f.add(coeur);
      const anneau = new T.Mesh(new T.TorusGeometry(.04, .008, 8, 28), or2); anneau.position.z = .006; f.add(anneau); G.add(f);
    }
    const dos = new T.Mesh(ovale ? new T.CircleGeometry(.5, 96).scale(l + .524, h + .524, 1) : new T.PlaneGeometry(l + .524, h + .524), bois); dos.position.z = -.075; dos.rotation.y = Math.PI; G.add(dos);
    G.userData = { l: l + .524, h: h + .524 }; return G;
  }

  const SOMMET = 'varying vec2 vUv; varying vec3 vN, vP, vL; void main(){ vUv=uv; vL=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const BRUIT = 'float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float br(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+1.),f.x), f.y); }';
  /* la toile peinte : la couleur de l'image telle quelle, l'épaisseur de la pâte, la trame de près, le vernis qui glisse */
  const TOILE = 'uniform sampler2D carte; uniform vec2 taille, texel; uniform float zoom, passe, ovale; varying vec2 vUv; varying vec3 vN, vP;' + BRUIT +
    'float lum(vec2 u){ return dot(texture2D(carte,u).rgb, vec3(.3,.6,.1)); }' +
    'void main(){ vec3 c=texture2D(carte,vUv).rgb; float pres=smoothstep(1.4,3.2,zoom);' +
    ' vec2 pate=vec2(lum(vUv+vec2(texel.x,0.))-lum(vUv-vec2(texel.x,0.)), lum(vUv+vec2(0.,texel.y))-lum(vUv-vec2(0.,texel.y)));' +
    ' vec2 q=vUv*taille*330.; vec2 trame=vec2(sin(q.x*6.283)*(.6+br(q*.7)), sin(q.y*6.283)*(.6+br(q.yx*.9)));' +
    ' vec3 N=normalize(vN + vec3(-pate*.9 - trame*.055*pres + (vec2(br(vUv*taille*9.),br(vUv*taille*9.+31.))-.5)*.05, 0.));' +
    ' vec3 V=normalize(cameraPosition-vP), L=normalize(vec3(-.42,.62,.66)), R=reflect(-V,N);' +
    ' c*=1.+dot(N.xy,L.xy)*(.10+.20*pres)-.02; c*=1.+(br(q*.5)-.5)*.11*pres;' +
    ' c*=mix(.80,1.07,smoothstep(1.25,.0,distance(vUv*vec2(1.5,1.),vec2(.72,1.04))));' +       /* la lampe de tableau, en haut */
    ' float bord=min(min(vUv.x,1.-vUv.x)*taille.x, (1.-vUv.y)*taille.y); if(ovale>.5) bord=(.5-length(vUv-.5))*min(taille.x,taille.y); c*=mix(.48,1.,smoothstep(0.,.05,bord));' +   /* l’ombre de la feuillure */
    ' float s=max(dot(R,L),0.); float v=pow(s,90.)*.42+pow(s,12.)*.085;' +
    ' float bande=(R.x*1.5+R.y*.8)+(vUv.x-.5)*.35+(vUv.y-.5)*.2; v+=exp(-pow((bande+.62)*5.,2.))*.085+exp(-pow((bande-.50)*11.,2.))*.05;' +
    ' v+=exp(-pow((vUv.x+vUv.y*.45-passe)*6.,2.))*.20;' +      /* l’éclat de l’arrivée */
    ' gl_FragColor=vec4(c+vec3(1.,.93,.78)*v,1.); }';
  /* le parchemin : les plis prennent la lumière quand on l'incline ; la fibre se voit de près */
  const PAPIER = 'uniform sampler2D carte; uniform vec2 taille; uniform float zoom, passe; varying vec2 vUv; varying vec3 vN, vP;' + BRUIT +
    'void main(){ vec3 c=texture2D(carte,vUv).rgb; float pres=smoothstep(1.4,3.2,zoom); vec2 q=vUv*taille*190.;' +
    ' float fib=br(q*vec2(1.,3.4))+br(q.yx*vec2(1.,3.9)+17.)-1.;' +
    ' vec3 N=normalize(vN+vec3((br(q*.35)-.5)*.09, (br(q*.35+9.)-.5)*.09, 0.));' +
    ' vec3 V=normalize(cameraPosition-vP), L=normalize(vec3(-.50,.58,.64));' +
    ' float d=dot(N,L); c*=.36+.98*max(d,0.); c*=1.+fib*(.045+.10*pres);' +
    ' vec2 g=(vUv-.5)*taille; float pli=min(abs(g.x+taille.x*.17), min(abs(g.x-taille.x*.17), abs(g.y))); c+=(1.-smoothstep(0.,.007,pli))*.12*(br(q*.6)*1.4);' +
    ' vec2 e=min(vUv,1.-vUv)*taille; c*=mix(vec3(.70,.55,.38),vec3(1.),smoothstep(0.,.075,min(e.x,e.y)+br(vUv*38.)*.02-.008));' +
    ' c*=mix(.86,1.05,smoothstep(1.35,0.,distance(vUv*vec2(1.5,1.),vec2(.6,1.05))));' +
    ' c+=vec3(1.,.9,.7)*(pow(max(dot(reflect(-V,N),L),0.),14.)*.07 + exp(-pow((vUv.x+vUv.y*.45-passe)*6.,2.))*.13);' +
    ' gl_FragColor=vec4(c,1.); }';
  const uniformes = (T, tex, l, h) => ({ carte: { value: tex }, taille: { value: new T.Vector2(l, h) }, texel: { value: new T.Vector2(1.3 / tex.image.width, 1.3 / tex.image.height) }, zoom: { value: 1 }, passe: { value: -1 }, ovale: { value: 0 } });

  function tableau(T, tex, env, modele, ovale) {
    const im = tex.image, r = im.width / im.height, l = r >= 1 ? 2 : 2 * r, h = r >= 1 ? 2 / r : 2, G = cadre(T, l, h, env, modele, ovale);
    const u = uniformes(T, tex, l, h); u.ovale.value = ovale ? 1 : 0;
    let gm; if (ovale) { gm = new T.CircleGeometry(.5, 160); gm.scale(l, h, 1); const p = gm.attributes.position, uv = gm.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / l + .5, p.getY(i) / h + .5); } else gm = new T.PlaneGeometry(l, h);
    const m = new T.Mesh(gm, new T.ShaderMaterial({ uniforms: u, vertexShader: SOMMET, fragmentShader: TOILE })); m.position.z = .012; G.add(m);
    G.userData.u = u; return G;
  }
  function parchemin(T, tex, env) {
    const im = tex.image, r = im.width / im.height, l = r >= 1 ? 2 : 2 * r, h = r >= 1 ? 2 / r : 2, G = new T.Group(), NX = 120, NY = 80, rd = hasard(3);
    /* plié en six : des pans presque plats qui prennent chacun la lumière à leur façon, et un coin qui se relève */
    const zig = (x) => Math.asin(.96 * Math.sin(Math.PI * x)) / 1.287;
    const zed = (u, v) => .022 * zig(u * 3 - .5) + .014 * zig(v * 2 - .5) + .008 * Math.sin(u * 9.4 + 1) * Math.sin(v * 4.1) + .17 * Math.pow(borne((u - .84) / .16, 0, 1), 2) * Math.pow(borne((.22 - v) / .22, 0, 1), 2);
    const bx = Array.from({ length: NY + 1 }, () => [(rd() - .5) * .007, (rd() - .5) * .007]), by = Array.from({ length: NX + 1 }, () => [(rd() - .5) * .004, (rd() - .5) * .004]);
    const P = [], U = [], I = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NY; P.push((u - .5) * l + (i === 0 ? bx[j][0] : i === NX ? bx[j][1] : 0), (v - .5) * h + (j === 0 ? by[i][0] : j === NY ? by[i][1] : 0), zed(u, v)); U.push(u, v); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const u = uniformes(T, tex, l, h); G.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: SOMMET, fragmentShader: PAPIER })));
    /* l'épaisseur : le dos et la tranche */
    const ep = .016, tour = []; for (let i = 0; i <= NX; i++) tour.push(i); for (let j = 1; j <= NY; j++) tour.push(j * (NX + 1) + NX); for (let i = NX - 1; i >= 0; i--) tour.push(NY * (NX + 1) + i); for (let j = NY - 1; j >= 0; j--) tour.push(j * (NX + 1));
    const T2 = [], I2 = []; tour.forEach((k) => T2.push(P[3 * k], P[3 * k + 1], P[3 * k + 2], P[3 * k], P[3 * k + 1], P[3 * k + 2] - ep)); for (let i = 0; i < tour.length - 1; i++) { const a = i * 2; I2.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const gt = new T.BufferGeometry(); gt.setAttribute('position', new T.Float32BufferAttribute(T2, 3)); gt.setIndex(I2); G.add(new T.Mesh(gt, new T.MeshBasicMaterial({ color: 0x9c7c4c, side: T.DoubleSide })));
    const dos = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x8c6d42, roughness: .95, side: T.BackSide })); dos.position.z = -ep; G.add(dos);
    /* tringles de bois, embouts de laiton, et la cordelière qui la suspend */
    const bois = new T.MeshStandardMaterial({ color: 0x6a3a1a, roughness: .24, metalness: .25, envMap: env, envMapIntensity: 1.6 }), laiton = new T.MeshStandardMaterial({ color: 0xd8ac58, roughness: .25, metalness: 1, envMap: env, envMapIntensity: 1.3 });
    const R = .036, prof = [[0, 0], [.022, .004], [.030, .02], [.018, .04], [.046, .058], [.052, .08], [.040, .105], [.014, .12], [.018, .135], [0, .15]].map(([x, y]) => new T.Vector2(x, y)), bout = new T.LatheGeometry(prof, 24);
    for (const s of [1, -1]) {
      const barre = new T.Mesh(new T.CylinderGeometry(R, R, l + .10, 24), bois); barre.rotation.z = Math.PI / 2; barre.position.set(0, s * (h / 2 + R * .55), -.012); G.add(barre);
      for (const c of [-1, 1]) { const e = new T.Mesh(bout, laiton); e.rotation.z = -c * Math.PI / 2; e.position.set(c * (l / 2 + .05), barre.position.y, -.012); G.add(e); const bague = new T.Mesh(new T.TorusGeometry(R * 1.04, .007, 8, 28), laiton); bague.rotation.y = Math.PI / 2; bague.position.set(c * (l / 2 + .038), barre.position.y, -.012); G.add(bague); }
    }
    const y = h / 2 + R * .55, corde = new T.CatmullRomCurve3([new T.Vector3(-l * .40, y, -.03), new T.Vector3(-l * .2, y + .10, -.05), new T.Vector3(0, y + .17, -.055), new T.Vector3(l * .2, y + .10, -.05), new T.Vector3(l * .40, y, -.03)], false, 'catmullrom', .3);
    G.add(new T.Mesh(new T.TubeGeometry(corde, 60, .007, 8), new T.MeshStandardMaterial({ color: 0x7a1f1a, roughness: .8 })));
    const clou = new T.Mesh(new T.SphereGeometry(.028, 16, 12), laiton); clou.position.set(0, y + .17, -.04); G.add(clou);
    G.userData = { l: l + .42, h: h + .40, u, dy: -.05 }; return G;
  }
  /* un volume : le GLB de la brique, ou l'objet d'essai */
  async function volume(T, f, env) {
    const pivot = new T.Group(); let objet, clips = [], mesure = null, habille = false;
    if (f.fichier === 'essai') {
      objet = new T.Group(); const laiton = new T.MeshStandardMaterial({ color: 0xd8ac58, roughness: .28, metalness: 1, envMap: env }), email = new T.MeshStandardMaterial({ color: 0x1d5a66, roughness: .2, metalness: .3, envMap: env });
      const n = new T.Mesh(new T.TorusKnotGeometry(.5, .16, 160, 24), email); n.name = 'noeud'; objet.add(n);
      for (let i = 0; i < 3; i++) { const a = new T.Mesh(new T.TorusGeometry(.86, .028, 12, 80), laiton); a.rotation.set(i * 1.05, i * .6, 0); objet.add(a); }
      const q = new T.Quaternion(), pistes = [0, .25, .5, .75, 1].flatMap((t) => q.setFromAxisAngle(new T.Vector3(0, 0, 1), t * Math.PI * 2).toArray()); clips = [new T.AnimationClip('action', 2.4, [new T.QuaternionKeyframeTrack('noeud.quaternion', [0, .6, 1.2, 1.8, 2.4], pistes)])];
    } else {
      if (!VT.GLTFLoader && !T.GLTFLoader) await ajouter('vt-gltf.js'); if (!VT.habiller) await ajouter('vt-matieres.js');
      const Charge = VT.GLTFLoader || T.GLTFLoader; if (!Charge) throw new Error('pas de lecteur GLB dans la page');
      const g = await new Promise(async (ok, non) => { try { new Charge().parse(await lire(f.fichier, 'arraybuffer'), '', ok, non); } catch (e) { non(e); } });
      objet = g.scene; clips = g.animations; const u = objet.userData || {}; if (u.centre && u.rayon > 0) mesure = u; if (VT.habiller) { VT.habiller(objet, env); habille = true; }
    }
    /* le centre et l'échelle de toute l'animation (écrits dans le GLB), à défaut la boîte au repos ; le socle, lui, touche le bas au repos */
    objet.updateMatrixWorld(true); const b = new T.Box3(); objet.traverse((m) => { if (m.isMesh && (m.material || {}).name !== 'halo') b.expandByObject(m, true); }); if (b.isEmpty()) b.setFromObject(objet);
    const t = b.getSize(new T.Vector3()), c = mesure ? new T.Vector3().fromArray(mesure.centre) : b.getCenter(new T.Vector3()), k = mesure ? 1.18 / mesure.rayon : 2 / Math.max(t.x, t.y, t.z);
    const coins = []; for (let i = 0; i < 8; i++) coins.push(new T.Vector3((i & 1 ? b.max : b.min).x, (i & 2 ? b.max : b.min).y, (i & 4 ? b.max : b.min).z).sub(c).multiplyScalar(k).applyAxisAngle(new T.Vector3(0, 1, 0), -(f.face || 0) * RAD));
    const tenu = new T.Group(); tenu.add(objet); objet.position.sub(c); tenu.scale.setScalar(k); tenu.rotation.y = -(f.face || 0) * RAD; pivot.add(tenu);
    const mixeur = clips.length ? new T.AnimationMixer(objet) : null, clip = clips.find((a) => a.name === 'action') || clips[0];
    let action = null; if (mixeur) { action = mixeur.clipAction(clip); const b_ = f.anim && f.anim.boucle; action.setLoop(b_ === 'aller-retour' ? T.LoopPingPong : b_ === 'boucle' ? T.LoopRepeat : T.LoopOnce, b_ === 'aller-retour' ? 2 : 1); action.clampWhenFinished = false; }
    pivot.userData = { l: 2.1, h: 2.75, dy: .22, mixeur, action, bas: (b.min.y - c.y) * k, coins, habille };
    return pivot;
  }
  function socle(T, y, env) {
    const G = new T.Group(), v = (x) => x.map(([a, b]) => new T.Vector2(a, b));
    const pierre = new T.Mesh(new T.LatheGeometry(v([[0, -.3], [.92, -.3], [.94, -.27], [.86, -.22], [.80, -.10], [.86, -.07], [.86, -.05], [0, -.05]]), 72), new T.MeshStandardMaterial({ color: 0x1c1715, roughness: .45, metalness: .25, envMap: env, envMapIntensity: .6 }));
    const velours = new T.Mesh(new T.LatheGeometry(v([[.82, -.05], [.80, -.015], [.72, 0], [0, 0]]), 72), new T.MeshStandardMaterial({ color: 0x4a0f18, roughness: 1 }));
    const jonc = new T.Mesh(new T.TorusGeometry(.855, .013, 10, 90), new T.MeshStandardMaterial({ color: 0xd8ac58, roughness: .3, metalness: 1, envMap: env })); jonc.rotation.x = Math.PI / 2; jonc.position.y = -.055;
    const ombre = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.MeshBasicMaterial({ map: rondDoux(T, 'rgba(0,0,0,', .8), transparent: true, depthWrite: false })); ombre.rotation.x = -Math.PI / 2; ombre.position.y = .006;
    G.add(pierre, velours, jonc, ombre); G.position.y = y; return G;
  }

  /* ---------- ouvrir ---------- */
  VT.ouverte = () => !!S;
  VT.retour = () => { if (!S || S.part) return false; VT.fermer(); return true; };
  VT.ouvrir = async (id, o = {}) => {
    if (S) return false; const T = racine.THREE; if (!T) return false;
    const e = S = { id, o, t: 0, part: 0, pret: false };
    try {
      const [C] = await Promise.all([VT.charger(), style()]); let f = C[id]; if (!f) throw new Error('inconnu : ' + id);
      if (o.reve && f.reve) f = Object.assign({}, f, f.reve); e.f = f;
      const plat = f.genre !== 'volume';
      const im = plat ? await image(f.fichier) : null; if (S !== e) return false;
      const hote = e.hote = document.createElement('div'); hote.className = 'vt'; hote.setAttribute('role', 'dialog'); hote.setAttribute('aria-modal', 'true'); hote.setAttribute('aria-label', f.titre);
      hote.innerHTML = '<canvas class="vt-fond"></canvas><canvas class="vt-scene" tabindex="0"></canvas>' +
        '<div class="vt-plaque"><canvas class="vt-patine"></canvas><i class="vt-vis vt-haut"></i><div class="vt-ivoire"><canvas class="vt-grain"></canvas><svg class="vt-filets" aria-hidden="true"></svg><h2></h2>' + FLEURON + '<p></p><div class="vt-matiere"></div></div><i class="vt-vis vt-bas"></i><div class="vt-lueur"></div><div class="vt-eclat"></div></div>' +
        '<button type="button" class="vt-fermer" aria-label="Fermer">' + CROIX + '</button>';
      const q = (s) => hote.querySelector(s); q('h2').textContent = f.titre; q('p').textContent = f.texte; q('.vt-matiere').textContent = f.matiere;
      e.plaque = q('.vt-plaque'); document.body.appendChild(hote);
      q('.vt-fermer').onclick = () => VT.fermer();

      const rendu = e.rendu = new T.WebGLRenderer({ canvas: q('.vt-scene'), antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
      rendu.setClearColor(0, 0);
      const scene = e.scene = new T.Scene(), env = studio(T, rendu); e.env = env;
      const cam = e.cam = new T.PerspectiveCamera(26, 2, .1, 60);
      scene.add(new T.HemisphereLight(0xfff0d8, 0x201208, .55));
      const cle = new T.DirectionalLight(0xffe2b8, 2.1); cle.position.set(-3, 4, 4); scene.add(cle);
      const contre = new T.DirectionalLight(0x9db8ff, .8); contre.position.set(4, 1, -1); scene.add(contre);
      let tex = null; if (plat) { tex = new T.Texture(im); tex.needsUpdate = true; tex.anisotropy = rendu.capabilities.getMaxAnisotropy(); tex.generateMipmaps = true; }
      const objet = e.objet = f.genre === 'tableau' ? tableau(T, tex, env, o.cadre || f.cadre, o.ovale) : f.genre === 'carte' ? parchemin(T, tex, env) : await volume(T, f, env); if (S !== e) return false;
      const porte = e.porte = new T.Group(); porte.add(objet); scene.add(porte);
      if (plat) { e.ombre = new T.Mesh(new T.PlaneGeometry(objet.userData.l * 1.5, objet.userData.h * 1.55), new T.MeshBasicMaterial({ map: rondDoux(T, 'rgba(0,0,0,', .85), transparent: true, depthWrite: false })); e.ombre.position.z = -.4; }
      else { e.ombre = socle(T, objet.userData.bas - .06, env); }
      scene.add(e.ombre);
      /* la poussière dans la lumière */
      const rd = hasard(21), pts = []; for (let i = 0; i < 90; i++) pts.push((rd() - .5) * 4.6, (rd() - .5) * 3, (rd() - .3) * 1.6);
      const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      e.poussiere = new T.Points(gp, new T.PointsMaterial({ map: rondDoux(T, 'rgba(255,214,150,', 1), size: .022, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); scene.add(e.poussiere);

      Object.assign(e, { plat, rx: 0, ry: plat ? 0 : .5, vx: 0, vy: 0, zoom: 1, zv: 1, x: 0, y: 0, pres: 0, repos: 0, doigts: new Map(), calme: racine.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, qv: new T.Quaternion() });
      if (!plat) e.qv.setFromEuler(new T.Euler(.12, -.35, 0));
      /* la plaque se mesure avec sa vraie police */
      if (document.fonts) await Promise.race([Promise.all(['700 31px "Voyages Serif"', 'italic 17px "Voyages Serif"', '12px "Voyages Serif"'].map((x) => document.fonts.load(x))).catch(() => {}), new Promise((ok) => setTimeout(ok, 500))]);
      if (S !== e) return false;
      tailler(e); ecouter(e); if (cran) alleger(e);
      e.depuis = o.depuis || { x: e.cx, y: e.cy };
      peindreFond(q('.vt-fond'), o.fond, e.cx, e.cy);
      avancer(e, 0); rendu.compile(scene, cam); dessiner(e);
      e.pret = true; requestAnimationFrame(() => { if (S === e) hote.classList.add('vt-vu'); });
      q('.vt-scene').focus({ preventScroll: true }); son('glisse');
      let avant = 0;
      const boucle = (h) => { if (S !== e) return; e.raf = requestAnimationFrame(boucle); if (VT.manuel || document.hidden) { avant = 0; return; } const dt = avant ? Math.min(.05, (h - avant) / 1000) : 1 / 60; if (avant) cadence(e, h - avant); avant = h; avancer(e, dt); dessiner(e); };
      e.raf = requestAnimationFrame(boucle);
      return true;
    } catch (x) { console.warn('vitrine : ' + x.message); liberer(e); return false; }
  };

  /* où l'objet se tient : à gauche de la plaque ; de près, il reprend le milieu de l'écran */
  function tailler(e) {
    const W = e.W = e.hote.clientWidth, H = e.H = e.hote.clientHeight, petit = H <= 520;
    e.dpr = Math.min(devicePixelRatio || 1, W * H > 1500000 ? 1.25 : 1.75); e.rendu.setPixelRatio(e.dpr); e.rendu.setSize(W, H, false);
    const p = e.plaque, pl = p.offsetWidth, ph = p.offsetHeight, dr = parseFloat(getComputedStyle(p).right) || 0;
    const libre = W - pl - dr; const br = document.querySelector('.rm-racine button'), rb = br && br.getBoundingClientRect(), coin = rb && rb.width && rb.left < 100 && rb.top < H / 2 ? (petit ? 34 : 56) : 0;   /* le bouton des remarques, s'il est là */
    e.cx = libre / 2 + coin / 2 + (petit ? 0 : 8); e.cy = H / 2 + (petit ? 2 : 0);
    const u = e.objet.userData, larg = libre - coin - (petit ? 22 : 80), haut = H - (petit ? 26 : 74);
    e.ppu = Math.min(larg / u.l, haut / u.h);          // points d'écran par unité, au repos
    e.cam.aspect = W / H; e.dist = H / (2 * Math.tan(e.cam.fov * RAD / 2) * e.ppu); e.cam.position.set(0, 0, e.dist); e.cam.lookAt(0, 0, 0);
    const im = e.objet.userData.u && e.objet.userData.u.carte.value.image; e.zmax = e.plat && im ? borne(im.width / (2 * e.ppu) * 2.6, 3.5, 7) : 3.5;
    patine(e.hote.querySelector('.vt-patine'), pl, ph);
    const iv = e.hote.querySelector('.vt-ivoire'); grain(e.hote.querySelector('.vt-grain'), iv.offsetWidth, iv.offsetHeight); filets(e.hote.querySelector('.vt-filets'), iv.offsetWidth, iv.offsetHeight);
  }

  function avancer(e, dt) {
    const T = racine.THREE; e.t += dt;
    const dur = e.calme ? .01 : .72, a = borne(e.t / dur, 0, 1);
    if (e.part) e.part = Math.min(1, e.part + dt / .42);
    const libre = !e.doigts.size;
    if (libre) {
      e.repos += dt;
      const frein = Math.pow(.04, dt);
      if (e.plat) {
        e.ry += e.vy * dt; e.rx += e.vx * dt; e.vy *= frein; e.vx *= frein;
        const m = 35 * RAD; if (Math.abs(e.ry) > m) { e.ry = borne(e.ry, -m, m); e.vy = 0; } if (Math.abs(e.rx) > m) { e.rx = borne(e.rx, -m, m); e.vx = 0; }
        if (e.repos > 2.5 && e.zoom < 1.1) { const k = 1 - Math.exp(-dt * .9), s = doux((e.repos - 2.5) / 3); e.ry += (Math.sin(e.t * .42) * .085 * s - e.ry) * k; e.rx += (Math.sin(e.t * .31 + 1) * .035 * s - e.rx) * k; }
      } else {
        tournerQ(e, e.vy * dt + (e.repos > 4 && !e.calme ? .22 * doux((e.repos - 4) / 2) * dt : 0), e.vx * dt); e.vy *= frein; e.vx *= frein;
      }
    }
    const k = dt ? 1 - Math.exp(-dt * 14) : 1; e.zv += (e.zoom - e.zv) * k; if (e.zoom <= 1.001) { e.x *= 1 - k * .6; e.y *= 1 - k * .6; }
    const presVoulu = e.zoom > 1.3 ? 1 : 0; e.pres += (presVoulu - e.pres) * (dt ? 1 - Math.exp(-dt * 7) : 1); e.hote.classList.toggle('vt-pres', !!presVoulu);

    /* l'arrivée : de l'endroit touché au centre, en s'agrandissant, avec un petit arc */
    const cx = mix(e.cx, e.W / 2, e.pres), cy = e.cy, g = e.part ? 1 - doux(e.part) : sortie(a), rebond = e.part || e.calme ? 0 : Math.sin(Math.PI * borne((a - .45) / .55, 0, 1)) * .022;
    e.cam.setViewOffset(e.W, e.H, e.W / 2 - cx, e.H / 2 - cy, e.W, e.H);
    const dx = (e.depuis.x - cx) / e.ppu * (1 - g), dy = -(e.depuis.y - cy) / e.ppu * (1 - g) + (e.calme ? 0 : Math.sin(Math.PI * g) * .12);
    e.porte.position.set(dx + e.x * g, dy + (e.objet.userData.dy || 0) * g + e.y * g, 0);
    e.porte.scale.setScalar(mix(.09, e.zv, g) + rebond);
    const tour = (1 - g) * (e.depuis.x < cx ? 1 : -1);
    if (e.plat) { e.porte.rotation.set(e.rx - (1 - g) * .25, e.ry + tour * .95, tour * -.06); }
    else { e.porte.rotation.set(0, tour * 2.4, 0); e.objet.quaternion.copy(e.qv); const u = e.objet.userData; if (u.mixeur) u.mixeur.update(dt); if (!e.joue && a >= 1) { e.joue = true; jouer(e); } }
    e.rendu.domElement.style.opacity = e.part ? String(1 - doux((e.part - .55) / .45)) : String(borne(.25 + a * 2.2, 0, 1));
    if (e.plat) { e.ombre.position.set(e.porte.position.x + .06 - e.ry * .25, e.porte.position.y - .12 + e.rx * .2, -.45 * e.zv); e.ombre.scale.setScalar(e.porte.scale.x); e.ombre.material.opacity = g; }
    else { const ub = e.objet.userData; let bas = 0; const v = e.vb || (e.vb = new T.Vector3()); for (const p of ub.coins || []) bas = Math.min(bas, v.copy(p).applyQuaternion(e.qv).y); bas = Math.max(ub.bas + Math.min(0, bas - ub.bas) * .55, -1.35); e.sol = e.sol === undefined ? bas : e.sol + (bas - e.sol) * (1 - Math.exp(-dt * 10));
      e.ombre.position.x = e.porte.position.x; e.ombre.scale.setScalar(Math.max(.01, g * e.zv)); e.ombre.position.y = e.porte.position.y + (e.sol - .012) * g * e.zv; e.ombre.rotation.x = .16; }
    const u = e.objet.userData.u; if (u) { u.zoom.value = e.zv; u.passe.value = e.calme ? -1 : mix(-.5, 2, doux((e.t - .62) / 1.15)); if (e.t > 1.8) u.passe.value = -1; }
    e.poussiere.material.opacity = .42 * doux((e.t - .5) / 1.2) * (1 - e.part) * (1 - e.pres * .7);
    const pos = e.poussiere.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) + dt * (.018 + (i % 7) * .004); if (y > 1.6) y = -1.6; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(e.t * .5 + i) * dt * .012); } pos.needsUpdate = true;
    if (!e.posee && e.t > dur * .8) { e.posee = true; e.hote.classList.add('vt-posee'); son('ting'); }
    const lueur = e.plat ? e.ry * 1.6 + e.rx * .6 : Math.sin(new T.Euler().setFromQuaternion(e.qv, 'YXZ').y) * .6;
    const gl = (-.42 + lueur).toFixed(3); if (gl !== e.gl) { e.gl = gl; e.plaque.style.setProperty('--g', gl); }
    if (e.part >= 1) liberer(e);
  }
  const dessiner = (e) => { if (S !== e) return; e.rendu.render(e.scene, e.cam); if (e.objet.userData.habille && VT.rayonner && !e.part) VT.rayonner(e.rendu); };
  /* trop lent (moins de 30 images par seconde) : la visionneuse s'allège, un cran à la fois, sans jamais remonter :
     d'abord la définition, puis les couches du pelage (les mêmes longueurs, moins serrées) */
  let cran = 0;
  const CRANS = [{ def: 1, couches: 14 }, { def: .85, couches: 14 }, { def: .72, couches: 14 }, { def: .72, couches: 11 }, { def: .64, couches: 9 }, { def: .56, couches: 7 }];
  function alleger(e) {
    const c = CRANS[cran]; e.rendu.setPixelRatio(Math.max(.75, e.dpr * c.def)); e.rendu.setSize(e.W, e.H, false);
    e.porte.traverse((m) => { const a = m.name === 'vt-poil' && m.geometry.attributes.couche; if (!a || c.couches > a.count) return; for (let i = 0; i < c.couches; i++) a.array[i] = (i + 1) / c.couches; a.needsUpdate = true; m.geometry.instanceCount = c.couches; });
  }
  function cadence(e, ms) {
    if (e.t < 1.5 || ms > 250) return;          // l'arrivée et les à-coups isolés ne comptent pas
    e.somme = (e.somme || 0) + ms; e.n = (e.n || 0) + 1; if (e.somme < 1200) return;
    if (e.somme / e.n > 35 && cran < CRANS.length - 1) { cran++; alleger(e); }
    e.somme = e.n = 0;
  }
  function tournerQ(e, ax, ay) { if (!ax && !ay) return; const T = racine.THREE, q = e.qq || (e.qq = new T.Quaternion()), v = e.vv || (e.vv = new T.Vector3()); e.qv.premultiply(q.setFromAxisAngle(v.set(0, 1, 0), ax)); e.qv.premultiply(q.setFromAxisAngle(v.set(1, 0, 0), ay)); }
  function jouer(e) { const a = e.objet.userData.action; if (!a) return; a.reset().play(); if (e.f.son) son('ting'); }

  /* zoomer autour d'un point de l'écran : ce qui est sous le doigt y reste */
  function zoomer(e, z, px, py) {
    z = borne(z, 1, e.zmax); const k = z / e.zoom, presApres = z > 1.3, cx = presApres ? e.W / 2 : e.cx;
    const wx = (px - cx) / e.ppu, wy = -(py - e.cy) / e.ppu; e.x = wx - (wx - e.x) * k; e.y = wy - (wy - e.y) * k; e.zoom = z; if (z === 1) { e.x = 0; e.y = 0; } caler(e);
  }
  function caler(e) { const u = e.objet.userData, mx = Math.max(0, u.l * e.zoom / 2 - .35 * e.W / e.ppu), my = Math.max(0, u.h * e.zoom / 2 - .35 * e.H / e.ppu); e.x = borne(e.x, -mx, mx); e.y = borne(e.y, -my, my); }

  function ecouter(e) {
    const c = e.rendu.domElement, fin = e.fin = [], sur = (q, n, f, o) => { q.addEventListener(n, f, o); fin.push(() => q.removeEventListener(n, f, o)); };
    let dernier = null, toucheAvant = null;
    const sur_objet = (x, y) => { const T = racine.THREE, r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / e.W * 2 - 1, 1 - y / e.H * 2), e.cam); return r.intersectObject(e.porte, true).length > 0; };
    sur(c, 'pointerdown', (ev) => { ev.preventDefault(); c.setPointerCapture(ev.pointerId); e.doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); e.vx = e.vy = 0; e.repos = 0; if (e.doigts.size === 1) dernier = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, bouge: 0, plus: false }; else if (dernier) dernier.plus = true; });
    sur(c, 'pointermove', (ev) => {
      const d = e.doigts.get(ev.pointerId); if (!d) return; e.repos = 0;
      if (e.doigts.size >= 2) {
        const [a, b] = [...e.doigts.values()], l0 = Math.hypot(a.x - b.x, a.y - b.y), m0x = (a.x + b.x) / 2, m0y = (a.y + b.y) / 2; d.x = ev.clientX; d.y = ev.clientY;
        const l1 = Math.hypot(a.x - b.x, a.y - b.y), m1x = (a.x + b.x) / 2, m1y = (a.y + b.y) / 2; if (l0 > 10) zoomer(e, e.zoom * l1 / l0, m1x, m1y); e.x += (m1x - m0x) / e.ppu; e.y -= (m1y - m0y) / e.ppu; caler(e); return;
      }
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y; d.x = ev.clientX; d.y = ev.clientY;
      if (dernier) { dernier.bouge += Math.abs(dx) + Math.abs(dy); if (dernier.bouge < 6) return; }
      const dt = Math.max(.008, (ev.timeStamp - (dernier ? dernier.tm || dernier.t : ev.timeStamp)) / 1000); if (dernier) dernier.tm = ev.timeStamp;
      if (e.plat && e.zoom > 1.15) { e.x += dx / e.ppu; e.y -= dy / e.ppu; caler(e); }
      else if (e.plat) { const k = 2.4 / Math.max(320, e.H), m = 35 * RAD; e.ry = borne(e.ry + dx * k * .8, -m, m); e.rx = borne(e.rx + dy * k, -m, m); e.vy = borne(dx * k * .8 / dt, -2.5, 2.5); e.vx = borne(dy * k / dt, -2.5, 2.5); }
      else { const k = 4.2 / Math.max(320, e.H); tournerQ(e, dx * k, dy * k); e.vy = borne(dx * k / dt, -7, 7); e.vx = borne(dy * k / dt, -7, 7); }
    });
    const lacher = (ev) => {
      const d = e.doigts.get(ev.pointerId); if (!d) return; e.doigts.delete(ev.pointerId); e.repos = 0;
      if (e.doigts.size || !dernier) return; const g = dernier; dernier = null;
      if (g.tm && ev.timeStamp - g.tm > 90) e.vx = e.vy = 0;
      if (ev.type !== 'pointerup' || g.plus || g.bouge >= 10 || ev.timeStamp - g.t > 450) return;
      e.vx = e.vy = 0;
      const x = ev.clientX, y = ev.clientY;
      if (!sur_objet(x, y) && e.zoom <= 1.05) { VT.fermer(); return; }
      if (toucheAvant && ev.timeStamp - toucheAvant.t < 320 && Math.hypot(x - toucheAvant.x, y - toucheAvant.y) < 40) { zoomer(e, e.zoom > 1.2 ? 1 : Math.min(2.8, e.zmax), x, y); toucheAvant = null; }
      else { toucheAvant = { x, y, t: ev.timeStamp }; if (!e.plat) jouer(e); }
    };
    sur(c, 'pointerup', lacher); sur(c, 'pointercancel', lacher);
    sur(c, 'wheel', (ev) => { ev.preventDefault(); e.repos = 0; zoomer(e, e.zoom * Math.exp(-ev.deltaY * .0016), ev.clientX, ev.clientY); }, { passive: false });
    sur(racine, 'keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); VT.fermer(); } }, true);
    sur(racine, 'resize', () => { tailler(e); if (cran) alleger(e); peindreFond(e.hote.querySelector('.vt-fond'), e.o.fond, e.cx, e.cy); });
    sur(c, 'webglcontextlost', () => { VT.fermer(); liberer(e); });
  }

  VT.fermer = () => {
    const e = S; if (!e || e.part) return false; if (!e.pret) { liberer(e); return true; }
    e.part = 1e-3; e.zoom = 1; e.x = e.y = 0; e.vx = e.vy = 0; e.hote.classList.add('vt-part'); e.hote.style.pointerEvents = 'none'; son('retour'); return true;
  };
  function liberer(e) {
    if (S === e) S = null;
    cancelAnimationFrame(e.raf); (e.fin || []).forEach((f) => f());
    if (e.scene) e.scene.traverse((m) => { if (m.geometry) m.geometry.dispose(); for (const x of [].concat(m.material || [])) { for (const k of ['map', 'bumpMap']) if (x[k]) x[k].dispose(); if (x.uniforms && x.uniforms.carte) x.uniforms.carte.value.dispose(); x.dispose(); } });
    if (VT.eteindre) VT.eteindre(); if (e.env) e.env.dispose(); if (e.rendu) { e.rendu.dispose(); e.rendu.forceContextLoss(); }
    if (e.hote) e.hote.remove();
    const f = e.o && e.o.surFermeture; if (f) { e.o.surFermeture = null; f(); }
  }

  /* ---------- la manette : stick droit tourner, gâchettes zoomer, A jouer, B fermer ; stick gauche déplacer ---------- */
  VT.tourner = (x, y, dt) => { const e = S; if (!e || e.part || (!x && !y)) return; e.repos = 0; if (e.plat) { const m = 35 * RAD; e.ry = borne(e.ry + x * 1.1 * dt, -m, m); e.rx = borne(e.rx + y * 1.1 * dt, -m, m); } else tournerQ(e, x * 2.4 * dt, y * 2.4 * dt); };
  VT.deplacer = (x, y, dt) => { const e = S; if (!e || e.part || (!x && !y)) return; e.repos = 0; e.x -= x * 1.4 * dt; e.y += y * 1.4 * dt; caler(e); };
  VT.approcher = (k) => { const e = S; if (!e || e.part || !k) return; e.repos = 0; zoomer(e, e.zoom * Math.exp(k), e.zoom > 1.3 ? e.W / 2 : e.cx, e.cy); };
  VT.animer = () => { const e = S; if (e && e.pret && !e.plat) jouer(e); };
  VT.manette = () => ({
    stickD: { nom: 'Tourner', bouger: (x, y, dt) => VT.tourner(x, y, dt) }, stickG: { nom: 'Déplacer', bouger: (x, y, dt) => VT.deplacer(x, y, dt) },
    LT: { nom: 'Éloigner', tenir: (v, dt) => VT.approcher(-1.4 * v * dt) }, RT: { nom: 'Approcher', tenir: (v, dt) => VT.approcher(1.4 * v * dt) },
    A: { nom: 'Animer', faire: () => VT.animer() }, B: { nom: 'Fermer', faire: () => VT.fermer() },
  });

  /* ---------- essais ---------- */
  VT.pas = (dt, n = 1) => { for (let i = 0; i < n && S && S.pret; i++) avancer(S, dt); if (S && S.pret) dessiner(S); };
  VT.regler = (r) => { if (!S) return; S.repos = 0; for (const k of ['rx', 'ry']) if (r[k] !== undefined) S[k] = r[k]; if (r.zoom !== undefined) zoomer(S, r.zoom, r.px === undefined ? S.W / 2 : r.px, r.py === undefined ? S.cy : r.py); };
  VT.etat = () => S && ({ cran, id: S.id, t: S.t, zoom: S.zoom, zmax: S.zmax, rx: S.rx, ry: S.ry, x: S.x, y: S.y, pret: S.pret });
})(typeof window !== 'undefined' ? window : globalThis);
