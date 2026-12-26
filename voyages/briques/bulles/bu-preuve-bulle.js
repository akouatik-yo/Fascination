/* La peau du ciel · page de preuve : une bulle, ses gestes, sa rupture, cinquante autres. Rien ici n'appartient au module final sauf les gestes. */
(async () => {
  'use strict';
  const $ = (i) => document.getElementById(i), BU = window.BU, B = BU.bulles, E = BU.eclat, R = BU.rendu, P = BU.peau, T = BU.temps, canevas = $('c');
  const dire = (t) => { $('x').textContent = t; $('x').style.opacity = 1; $('x').style.display = 'flex'; };
  if (!BU.ouvrir(canevas)) return dire('Cette tablette ne sait pas dessiner la bulle (WebGL 2 absent).');
  if (!BU.sait.demi) return dire('Cette carte graphique ne sait pas porter la membrane (demi-flottants absents).');
  const sources = window.BU_IMAGES || { panorama: 'images/panorama.webp', fenetre: 'images/fenetre.webp' };
  try {
    P.programmes(); BU.film.programmesCiel(); R.programmes();
    await Promise.all([BU.programmesPrets(), BU.images.charger(sources)]);
    BU.prepare('lumière', 0, 1); await BU.film.preparerCiel(BU.images.panorama); R.decor(BU.images.fenetre); P.ouvrir(); R.ouvrir(); BU.prepare(null);
  } catch (e) { console.error(e); return dire('La membrane n\'a pas pris : ' + e.message); }
  B.graine(5); B.poserGrande(9.2);
  for (let i = 0; i < 44; i++) E.perler(-9, i * 2.39996 + 0.1 * Math.sin(i * 7), 0.07 + 0.2 * Math.pow((i * 0.618) % 1, 2));
  const CAM0 = { lacet: 0, tangage: 0.105, dist: 41 };
  const cam = BU.camera({ ...CAM0, cible: [0, 5.7, 0], champ: 0.55, min: 17, max: 78, haut: 0.62, bas: -0.22 });
  let ralenti = false, tempsRalenti = 0, tVrai = 0, dernierGeste = 0, C = null;

  /* ---- taille : le canevas ne change qu'avant un dessin ---- */
  const tailler = () => { const k = Math.min(1.25, window.devicePixelRatio || 1) * R.echelle, l = Math.round(innerWidth * k), h = Math.round(innerHeight * k); if (canevas.width !== l || canevas.height !== h) { canevas.width = l; canevas.height = h; } R.tailler(l, h); C = R.vue(cam, l, h); };

  /* ---- gestes ---- */
  const doigts = new Map(); let pince = 0;
  const rayon = (e) => R.rayon(C, e.clientX / innerWidth, e.clientY / innerHeight);
  const auPlan = (e, z) => { const d = rayon(e), k = ((z - C.o[0] * C.f[0] - C.o[1] * C.f[1] - C.o[2] * C.f[2])) / (d[0] * C.f[0] + d[1] * C.f[1] + d[2] * C.f[2]); return C.o.map((v, i) => v + d[i] * k); };
  const profondeur = () => cam.cible[0] * C.f[0] + cam.cible[1] * C.f[1] + cam.cible[2] * C.f[2];
  /* direction matérielle touchée sur une bulle (repère tourné de la bulle) */
  const eclater = (b, n) => {
    B.eclater(b, n); noter(T.t + T.reste); if (ralenti) { tempsRalenti = 1; T.facteur = 1 / 45; }
    if (b.grande) for (let i = B.liste.length; i < 50; i++) B.file.push(B.t + 0.35 + (i - B.liste.length) * 0.05);
  };
  canevas.addEventListener('pointerdown', (e) => {
    canevas.setPointerCapture(e.pointerId); dernierGeste = tVrai; if (!C) return;
    const v = B.viser(C.o, rayon(e)); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, t: e.timeStamp, v, genre: null, vx: 0, vy: 0, l0: cam.but.lacet, g0: cam.but.tangage, n: v && v.n });
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; pince = Math.hypot(a.x - b.x, a.y - b.y); for (const d of doigts.values()) { if (d.genre === 'souffle') B.souffler(false); d.genre = 'pince'; } }
  });
  canevas.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId); if (!d) return; dernierGeste = tVrai; const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(1, e.timeStamp - d.t);
    d.vx += (dx / dt - d.vx) * 0.4; d.vy += (dy / dt - d.vy) * 0.4; d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp;
    if (d.genre === 'pince') { if (doigts.size === 2) { const [a, b] = [...doigts.values()], q = Math.hypot(a.x - b.x, a.y - b.y); if (pince > 20) cam.but.dist *= pince / Math.max(20, q); pince = q; cam.but.lacet -= dx * 0.0025; cam.but.tangage += dy * 0.002; } return; }
    if (!d.genre && Math.hypot(d.x - d.x0, d.y - d.y0) > 9) d.genre = d.v && d.v.b.grande ? 'sillage' : 'tourne';
    if (d.genre === 'sillage') {
      const b = d.v.b, v = B.viser(C.o, rayon(e)); if (v && v.b === b && d.n && B.liste.includes(b)) { const s = Math.max(0.012, dt / 1000), f = [0, 1, 2].map((i) => (v.n[i] - d.n[i]) / s), l = Math.hypot(...f), k = Math.min(1, 2.6 / Math.max(l, 1e-3)); (d.trace = d.trace || []).push({ n: v.n, f: f.map((q) => q * k), p: Math.min(1.2, 0.25 + l) }); }
      d.n = v && v.b === b ? v.n : null;
    } else if (d.genre === 'tourne') { cam.but.lacet -= dx * 0.0062; cam.but.tangage += dy * 0.0042; }
    else if (d.genre === 'souffle' && B.poche.temps < 0.3 && Math.hypot(d.x - d.x0, d.y - d.y0) > 18) { B.poche.V = 0; B.souffler(false); d.genre = 'tourne'; }   /* c'était un geste, pas un souffle */
  });
  const lever = (e) => {
    const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); const duree = e.timeStamp - d.t0, vite = Math.hypot(d.vx, d.vy);
    if (d.genre === 'souffle') return B.souffler(false); if (e.type === 'pointercancel') return;
    if (!d.genre && duree < 320) { if (d.v && B.liste.includes(d.v.b)) eclater(d.v.b, d.v.n); else { const p = auPlan(e, profondeur()); const b = B.creer(p[0], p[1], p[2], 0.7 + Math.random() * 1.1); B.secouer(b, 0.3); } return; }
    if (d.genre === 'tourne' && duree < 400 && vite > innerWidth * 0.00065) { /* geste vif : une rafale, et la vue revient où elle était */
      cam.but.lacet = d.l0; cam.but.tangage = d.g0; const a = auPlan({ clientX: d.x0, clientY: d.y0 }, profondeur()), k = [0, 1, 2].map((i) => C.d[i] * d.vx - C.h[i] * d.vy - C.f[i] * 0.15); B.rafale(a, k, 11); B.brise(a, k.map((v) => v * 14));
    }
  };
  canevas.addEventListener('pointerup', lever); canevas.addEventListener('pointercancel', lever);
  canevas.addEventListener('wheel', (e) => { cam.but.dist *= Math.exp(e.deltaY * 0.001); e.preventDefault(); }, { passive: false });
  addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---- boucle ---- */
  const noter = (t) => { for (const ev of B.evenements) if (ev.genre === 'eclat') E.ajouter(ev, t); B.evenements.length = 0; };
  const simuler = (dt) => { B.pas(dt); noter(T.t + dt); };
  const dessiner = (dt) => {
    tVrai += dt;
    for (const d of doigts.values()) {
      if (!d.genre && !d.v && (d.tenu = (d.tenu || 0) + Math.min(dt, 0.05)) > 0.24 && doigts.size === 1) { d.genre = 'souffle'; B.souffler(true); }
      if (d.trace) { const s = d.trace; if (s.length) { const m = s.length, a = s[m - 1]; P.pousser(a.n, a.f, 0.005, a.p); if (m > 2) P.pousser(s[m >> 1].n, s[m >> 1].f, 0.005, s[m >> 1].p); d.trace = []; } }
    }
    /* après l'éclat au ralenti, le temps reprend doucement sa vitesse */
    if (tempsRalenti > 0) { tempsRalenti += dt; T.facteur = tempsRalenti < 4.2 ? 1 / 45 : BU.melange(1 / 45, 1, BU.lisse(4.2, 6.6, tempsRalenti) ** 2); if (tempsRalenti > 6.6) { tempsRalenti = 0; T.facteur = 1; } }
    const g = B.grande; const but = cam.but.cible; if (g && !g.fixe) { but[0] = g.x * 0.75; but[1] = g.y * 0.8; but[2] = g.z * 0.5; } else { but[0] = 0; but[1] = 5.7; but[2] = 0; }
    cam.avancer(Math.min(dt, 0.1)); tailler(); P.avancer(dt * Math.min(1, T.facteur + 0.02)); E.menage(T.t);
    R.dessiner(C, T.reste / T.pas, T.t + T.reste, tVrai); cadencer(dt);
  };
  /* trop lent pour de bon (plus de 40 ms par image, quarante images de suite) : un peu moins de points */
  let lentes = 0; const cadencer = (dt) => { if (mesure || !boucle || manuel) return; lentes = dt > 0.040 ? lentes + 1 : Math.max(0, lentes - 2); if (lentes > 40 && R.echelle > 0.62) { R.echelle *= 0.86; lentes = 0; } };

  /* ---- boutons d'essai ---- */
  const bascule = (id, f) => { $(id).onclick = () => { const o = $(id).getAttribute('aria-pressed') !== 'true'; $(id).setAttribute('aria-pressed', o); f(o); }; };
  bascule('ralenti', (o) => { ralenti = o; if (!o) { T.facteur = 1; tempsRalenti = 0; } }); bascule('fige', (o) => { P.fige = o; });
  $('cinquante').onclick = () => B.arrivee(50); $('tout').onclick = () => { for (const b of B.liste.slice()) if (!b.fixe) setTimeout(() => { if (B.liste.includes(b)) B.eclater(b, [Math.random() - 0.5, Math.random() - 0.5, 1]); }, Math.random() * 420); };
  $('grande').onclick = () => { P.naitre(1 + (Math.random() * 999 | 0)); B.poserGrande(9.2); Object.assign(cam.but, CAM0); };
  const accoler = (r1, r2) => { const z = 9, a = B.creer(-11 - r1, 8, z, r1, { vie: 90, a: 20, b: 0.9 }), b = B.creer(-11 + r2, 8, z, r2, { vie: 90, a: 0, b: 0.95 }); a.vx = 5; b.vx = -3; const l = B.accoler(a, b); l.t = 0; return l; };
  $('deux').onclick = () => accoler(2.4, 3.9);

  /* ---- mesurer : cadence réelle et coût net (dessins enchaînés, puis relecture d'un point) ---- */
  let mesure = false, manuel = false;
  const mesurer = async () => {
    if (mesure) return; mesure = true; const gl = BU.gl, res = [], px = new Uint8Array(4), im = () => new Promise(requestAnimationFrame), m = $('m'); m.style.display = 'block';
    const essai = async (nom, avant) => {
      avant(); m.textContent = 'Essai : ' + nom + '…'; for (let i = 0; i < 150; i++) await im(); const d = []; let t = performance.now(); for (let i = 0; i < 60; i++) { await im(); const n = performance.now(); d.push(n - t); t = n; } d.sort((a, b) => a - b);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const c0 = performance.now(); for (let i = 0; i < 4; i++) { P.pas(); R.dessiner(C, 0, T.t, tVrai); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); res.push([nom, B.liste.length, d[30].toFixed(1), d[57].toFixed(1), ((performance.now() - c0) / 4).toFixed(1), T.calcul.toFixed(1)]);
    };
    await essai('une seule, immense', () => { B.vider(); B.poserGrande(9.2); Object.assign(cam.but, CAM0); }); await essai('gros plan', () => { cam.but.dist = 21; }); await essai('immense et cinquante', () => { Object.assign(cam.but, CAM0); B.arrivee(50); }); await essai('cinquante, six accolées', () => { for (let i = 0; i < 4; i++) accoler(1.5 + i * 0.3, 2 + i * 0.4); }); await essai('tout éclate', () => { $('tout').onclick(); });
    const tab = '<table><tr><th>essai</th><th>bulles</th><th>image médiane</th><th>pire</th><th>coût net</th><th>calcul</th></tr>' + res.map((l) => '<tr>' + l.map((v, i) => '<td>' + v + (i > 1 ? ' ms' : '') + '</td>').join('') + '</tr>').join('') + '</table>' + canevas.width + ' × ' + canevas.height + ', matière ' + P.N + '². Touche pour fermer.';
    m.innerHTML = tab; try { localStorage.setItem('bulles-mesure', JSON.stringify({ quand: new Date().toISOString(), res, l: canevas.width, h: canevas.height })); } catch (e) { /* stockage fermé */ } mesure = false; return res;
  };
  $('mesurer').onclick = mesurer; $('m').onclick = () => { if (!mesure) $('m').style.display = 'none'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { for (const d of doigts.values()) if (d.genre === 'souffle') B.souffler(false); doigts.clear(); } });

  tailler(); const boucle = BU.boucle(simuler, dessiner);
  window.PREUVE = { cam, B, E, R, P, T, boucle, eclater, accoler, mesurer, CAM0, get C() { return C; }, manuel(o) { manuel = o; boucle.manuel(o); }, ralentir(o) { ralenti = o; }, set facteur(v) { T.facteur = v; tempsRalenti = 0; } };
  $('x').style.opacity = 0; setTimeout(() => { $('x').style.display = 'none'; }, 520);
})();
