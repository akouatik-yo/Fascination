/* La Note qu'on peut ramasser — banc « Les verres qui chantent » (modèle : cy-verre-modele.js, image : cy-verre-rendu.js).
   Gestes : tourner le doigt sur un bord fait chanter le verre (la note part vers tous les instruments) ; glisser dans un calice le remplit ou le vide ;
   à côté, on tourne autour de la table ; deux doigts : approcher et pencher. Plusieurs verres à la fois, un par doigt. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}); CY.bancs = CY.bancs || {};
  const D = CY.DECOR, PI = Math.PI, borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const PLAGE = { min: 330, max: 1080 };
  const LUM = {
    lanternes: { nom: 'Lanternes', L: [-0.50, 0.66, -0.56], cle: [1.0, 0.72, 0.42], ca: [1.0, 0.62, 0.30], cb: [0.36, 0.56, 1.0], anneau: 8, fen: [0.10, 0.20, 0.44], amb: 1, bougies: 1.6, bandes: 7 },
    crepuscule: { nom: 'Crépuscule', L: [0.46, 0.60, -0.65], cle: [1.0, 0.50, 0.30], ca: [1.0, 0.40, 0.30], cb: [0.62, 0.42, 1.0], anneau: 6, fen: [0.70, 0.30, 0.20], amb: 1.6, bougies: 0.8, bandes: 6 },
    lune: { nom: 'Lune', L: [0.44, 0.72, -0.54], cle: [0.60, 0.76, 1.0], ca: [0.72, 0.88, 1.0], cb: [0.25, 0.90, 0.85], anneau: 7, fen: [0.20, 0.34, 0.60], amb: 1.2, bougies: 0.35, bandes: 6 },
  };
  for (const k in LUM) LUM[k].L = D.norme(LUM[k].L);
  const VINS = { eau: { nom: 'Eau', t: [0.16, 0.05, 0.04] }, rubis: { nom: 'Rubis', t: [0.25, 3.2, 2.6] }, ambre: { nom: 'Ambre', t: [0.10, 0.75, 2.8] }, absinthe: { nom: 'Vert d’eau', t: [1.3, 0.12, 0.55] } };
  const VUES = { table: { nom: 'La table' }, verre: { nom: 'Un verre' }, dessus: { nom: 'Dessus' } };
  const PRE = [
    { id: 'soiree', nom: 'Quatre verres', phrase: 'Fais le tour d’un bord du bout du doigt.', niveaux: [0.42, 0.62, 0.34, 0.70], vin: 'eau', vue: 'table', i: 0 },
    { id: 'couronne', nom: 'La couronne', phrase: 'De près : quatre bouquets de rides naissent du bord.', niveaux: [0.60, 0.62, 0.40, 0.70], vin: 'eau', vue: 'dessus', i: 0, auto: true },
    { id: 'gamme', nom: 'La gamme d’eau', phrase: 'Plus il y a d’eau, plus la note descend.', niveaux: [0.80, 0.70, 0.55, 0.20], vin: 'ambre', vue: 'table', i: 1, auto: true },
    { id: 'rubis', nom: 'Rubis', phrase: 'La lampe traverse le verre et peint la table.', niveaux: [0.45, 0.50, 0.42, 0.55], vin: 'rubis', vue: 'verre', i: 2 },
  ];

  function creer(hote, ctx) {
    const noyau = ctx.noyau, cv = ctx.toile || document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; hote.appendChild(cv);
    const M = CY.VERRE_MODELE(), R = { vue: 'table', choisi: 0, vin: 'eau', lumiere: 'lanternes', grossi: 1, auto: false };
    const vs = M.VERRES.map((_, i) => { const v = M.creer(i); v.px = v.V.x; v.pz = v.V.z; v.vueK = 0.3; return v; }); const auto = { angle: 0, v: 0 };
    let C = null, rendu = null, l = 390, h = 844, dprVu = 1, vivant = true, actif = true, tVue = 0, premiere = true;
    const cam = { lacet: 0, tangage: 0.24, dist: 12, cible: [0, 1.7, 0], fov: 0.46 }, but = { lacet: 0, tangage: 0.24, zoom: 1, dist: 12, cible: [0, 1.7, 0] };
    let ecart = 0, force = 1, mode = '', dec = [0, 0], decBut = [0, 0], lum = Object.assign({}, LUM.lanternes), teinte = VINS.eau.t.slice();
    function monter() {
      C = window.VGL && window.VGL.creer(cv, { nom: 'verres', alpha: true, antialias: false, depth: false, perdu() {}, restaure() { rendu.restaurer(); rendu.preparer(vs); } });
      if (!C) { hote.appendChild(Object.assign(document.createElement('p'), { textContent: 'Le cristal demande WebGL 2, absent ici.', style: 'padding:30% 24px;text-align:center' })); return; }
      rendu = CY.VERRE_RENDU(C, window.TIRAGE); rendu.preparer(vs);
    }
    monter();

    // dans la salle de concert : ni table ni fenêtre, les verres et leur ombre seuls, sous la lumière prêtée (ctx.lumiere)
    const detoure = () => !!(ctx.detoure != null ? ctx.detoure : ctx.salle != null ? ctx.salle : ctx.compact), vue = () => (ctx.compact ? 'table' : R.vue);
    function viser() {
      const m = ctx.marges || { haut: 0, bas: 0, gauche: 0, droite: 0 }, lw = Math.max(120, l - m.gauche - m.droite), lh = Math.max(120, h - m.haut - m.bas), t = Math.tan(cam.fov / 2), asp = l / h, v = vs[R.choisi];
      let X, Y, c, dy = 0;
      if (vue() === 'table') { X = 2.75; Y = 2.35; c = [0.42, 1.75, 0]; dy = h > l ? -0.10 : 0; if (ctx.compact) { X = 2.62; Y = 2.42; c = [0.42, 1.82, 0]; dy = 0; } }
      else if (vue() === 'verre') { X = v.G.Rb * 1.35; Y = v.G.haut * 0.60; c = [v.px, v.G.haut * 0.50, v.pz]; }
      else { X = v.G.Rb * 1.10; Y = v.G.Rb * 1.15; c = [v.px, v.G.haut * 0.90, v.pz]; }
      const d = Math.max(X / (t * asp * (lw / l)), Y / (t * (lh / h)));
      but.dist = (d + (vue() === 'dessus' ? 0.4 : 0.8)) / (ctx.compact ? 1 : but.zoom); but.cible = c; decBut = [(m.gauche - m.droite) / l, (m.bas - m.haut) / h + dy * (lh / h)];
    }
    const tangages = { table: 0.27, verre: 0.20, dessus: 1.36 };
    function taille(L, H, dpr) { l = Math.max(1, L); h = Math.max(1, H); const q = ctx.compact ? 0 : ctx.qualite.index, fin = R.vue === 'dessus' && !ctx.compact && q < 2 ? 0.9 : 1, bud = (ctx.compact ? 0.25e6 : [0.40e6, 0.75e6, 1.25e6][q]) * (fin > 1 ? 1.25 : 1), k = Math.min((dpr || 1) * fin, Math.sqrt(bud / (l * h))), w = Math.round(l * k), hh = Math.round(h * k); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } if (rendu) { rendu.echantillons(q > 1 ? 4 : 1); /* les contours naissent dans le nuanceur : plusieurs échantillons n’y lissent rien et coûtent cher à une carte à tuiles */ rendu.oublier(); } dprVu = dpr; viser(); const m = [detoure(), !!ctx.compact].join(); if (m !== mode) { mode = m; premiere = true; } }

    /* ── gestes ── */
    const doigts = new Map(); let pince = null;
    const camera = () => D.camera(cam, l, h, dec);
    const ecran = (c, p) => { const q = c.projeter(p); return [(q[0] * 0.5 + 0.5) * l, (0.5 - q[1] * 0.5) * h, q[2]]; };
    // où tombe le doigt : le bord d'un verre, l'intérieur d'un calice, ou à côté
    function toucherQuoi(x, y) {
      const c = camera(); let mieux = null;
      vs.forEach((v, i) => {
        const o = [v.px, v.G.haut, v.pz], e = ecran(c, o), r = v.G.bord, a = ecran(c, [o[0] + c.dr[0] * r, o[1], o[2] + c.dr[2] * r]), rx = Math.abs(a[0] - e[0]) || 1, ry = Math.max(3, rx * Math.abs(Math.sin(cam.tangage)));
        const u = (x - e[0]) / rx, w = (y - e[1]) / ry, q = Math.hypot(u, w), dpx = Math.abs(q - 1) * Math.min(rx, Math.max(ry, 1)) * (Math.abs(w) > Math.abs(u) ? ry / Math.min(rx, ry) : 1);
        const pres = Math.min(dpx, Math.hypot(Math.max(0, Math.abs(x - e[0]) - rx), y - e[1]) + (ry < 14 ? 0 : 999)); // bord vu de profil : une ligne
        if (pres < 26 && (!mieux || pres < mieux.p)) mieux = { i, p: pres, genre: 'bord', e, rx, ry };
        if (!mieux || mieux.genre !== 'bord') { const b = ecran(c, [o[0], v.G.fondY, o[2]]); if (Math.abs(x - e[0]) < rx * 1.15 && y > Math.min(e[1], b[1]) - 10 && y < Math.max(b[1], e[1]) + 14 && R.vue !== 'dessus') { const p = 60 + e[2]; if (!mieux || p < mieux.p) mieux = { i, p, genre: 'calice', haut: e[1], bas: b[1] }; } }
      });
      return mieux;
    }
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function bas(e) {
      const [x, y] = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (z) { /* */ } noyau.geste({ banc: 'verre' });
      const q = toucherQuoi(x, y), d = { x, y, q, t: e.timeStamp, v: 0, angle: 0, x0: x, y0: y, moment: tVue }; doigts.set(e.pointerId, d);
      if (q && q.genre === 'bord') { d.angle = angleDe(q, x, y); if (R.choisi !== q.i) { R.choisi = q.i; if (R.vue !== 'table') viser(); noyau.emettre('reglages', { banc: 'verre' }); } R.auto = false; }
      if (q && q.genre === 'calice') { d.n0 = vs[q.i].niveau; d.garde = true; }
      const libres = Array.from(doigts.values()).filter((o) => !o.q || o.q.genre !== 'bord');
      if (libres.length === 2) { for (const o of libres) o.q = null; const [a, b] = libres; pince = { a, b, d: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2, an: Math.atan2(b.y - a.y, b.x - a.x), zoom: but.zoom, lacet: but.lacet, tangage: but.tangage }; }
      e.preventDefault();
    }
    // angle du doigt autour du verre, dans le repère de la table
    function angleDe(q, x, y) { const s = Math.max(0.12, Math.sin(cam.tangage)), u = (x - q.e[0]), w = (y - q.e[1]) / s, c = Math.cos(cam.lacet), n = Math.sin(cam.lacet); return Math.atan2(-u * n + w * c, u * c + w * n); }
    function bouge(e) {
      const d = doigts.get(e.pointerId); if (!d) return; const [x, y] = pos(e), dx = x - d.x, dy = y - d.y, now = e.timeStamp; d.x = x; d.y = y;
      if (pince && (d === pince.a || d === pince.b)) { const { a, b } = pince; let an = Math.atan2(b.y - a.y, b.x - a.x) - pince.an; an = Math.atan2(Math.sin(an), Math.cos(an)); but.zoom = borne(pince.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pince.d), 0.7, 4); but.lacet = pince.lacet + an; but.tangage = borne(pince.tangage + ((a.y + b.y) / 2 - pince.y) * 0.005, 0.06, 1.45); viser(); return; }
      if (d.q && d.q.genre === 'bord') {
        const ech = vs[d.q.i].G.bord * M.U / Math.max(8, d.q.rx), dt = Math.max(0.004, (now - d.t) / 1000), s = Math.hypot(dx, dy * Math.min(2.5, 1 / Math.max(0.15, Math.sin(cam.tangage)))) * ech / dt; d.v += (Math.min(s, 2) - d.v) * 0.35; d.angle = angleDe(d.q, x, y); d.t = now; d.moment = tVue;
      } else if (d.q && d.q.genre === 'calice') {
        if (Math.abs(x - d.x0) > 24 && Math.abs(y - d.y0) < 14 && d.garde) { d.q = null; return; } if (Math.abs(y - d.y0) > 14) d.garde = false;
        const v = vs[d.q.i], av = v.niveau; v.remplir(d.n0 + (d.y0 - y) / Math.max(40, d.q.bas - d.q.haut)); if (Math.abs(v.niveau - av) > 1e-4) { noyau.emettre('eau', { banc: 'verre', intensite: borne(Math.abs(v.niveau - av) * 30, 0.05, 0.6) }); nouveau = true; }
      } else { but.lacet -= dx * 0.006; but.tangage = borne(but.tangage + dy * 0.004, 0.06, 1.45); }
    }
    function leve(e) { const d = doigts.get(e.pointerId); doigts.delete(e.pointerId); if (pince && d && (d === pince.a || d === pince.b)) pince = null; }
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('lostpointercapture', leve);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); but.zoom = borne(but.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 4); viser(); }, { passive: false });
    let nouveau = false, tNeuf = 0, cadence = 1; const chante = vs.map(() => false);

    function calcul(dt) {
      if (R.auto) { auto.v += (0.17 - auto.v) * (1 - Math.exp(-dt / 0.8)); auto.angle += dt * 0.55; } else auto.v = 0;
      const n = noyau.pour(PLAGE);
      vs.forEach((v, i) => {
        let doigt = null; for (const d of doigts.values()) if (d.q && d.q.genre === 'bord' && d.q.i === i) { if (tVue - d.moment > 0.06) d.v *= Math.exp(-dt / 0.12); doigt = { vitesse: d.v, angle: d.angle, appui: 1 }; }
        if (!doigt && R.auto && i === R.choisi) doigt = { vitesse: auto.v, angle: auto.angle, appui: 0.9 };
        if (doigt && doigt.vitesse < 0.012) doigt = null;
        const id = 'verre-' + i;
        // un verre qui répond seul à la note tremble à peine (en grand, il semblait se tordre sous une lumière changeante) ; frotté, ses quatre lobes se voient
        if (doigt) v.duDoigt = true; else if (v.x < 0.04) v.duDoigt = false;
        v.vueK += ((v.duDoigt ? 1 : 0.3) - v.vueK) * (1 - Math.exp(-dt / 0.25)); v.pas(dt, doigt, n.composantes.filter((c) => c.id !== id).map((c) => ({ freq: c.freq, amplitude: c.amplitude })));
        if (doigt) { noyau.source(id, { freq: v.f, amplitude: borne(v.x, 0, 1), timbre: 'verre' }); chante[i] = true; noyau.emettre('frottement', { banc: 'verre', intensite: borne(doigt.vitesse / 0.3, 0, 1), freq: v.f }); }
        else if (chante[i]) { chante[i] = false; noyau.retirer(id, v.tau); }
      });
      tNeuf += dt; if (nouveau && tNeuf > 0.25) { nouveau = false; tNeuf = 0; noyau.emettre('resonances', { banc: 'verre' }); }
    }
    function image(t, dt) {
      if (!actif || !rendu || C.perdu) return; tVue = t; cadence = Math.min(3, Math.max(1, (dt || 0) * 60)); calcul(dt); viser();
      const k = premiere ? 1 : 1 - Math.exp(-dt / 0.30); premiere = false;
      cam.lacet += ((ctx.compact ? 0 : but.lacet) - cam.lacet) * k; cam.tangage += ((ctx.compact ? 0.22 : but.tangage) - cam.tangage) * k; cam.dist += (but.dist - cam.dist) * k; for (let i = 0; i < 3; i++) cam.cible[i] += (but.cible[i] - cam.cible[i]) * k; dec = [dec[0] + (decBut[0] - dec[0]) * k, dec[1] + (decBut[1] - dec[1]) * k];
      const L = detoure() ? Object.assign(D.lumiereSalle(ctx.lumiere, LUM[R.lumiere]), { anneau: 3, bandes: 11 }) : LUM[R.lumiere];
      force = detoure() ? 0.35 + L.force * 0.85 : 1;
      if (detoure()) { lum = L; } else if (lum.nom === 'salle') lum = Object.assign({}, L); else if (lum.nom !== L.nom) { lum = D.melerLumieres(lum, L, k); if (Math.abs(lum.cle[1] - L.cle[1]) + Math.abs(lum.L[0] - L.L[0]) + Math.abs(lum.fen[0] - L.fen[0]) < 0.01) lum = Object.assign({}, L); }
      // vu de dessus, les autres verres s'écartent
      ecart += ((vue() === 'dessus' ? 1 : 0) - ecart) * k; { const c = vs[R.choisi].V; vs.forEach((v, i) => { const e = i === R.choisi ? 0 : ecart, dx = v.V.x - c.x, dz = v.V.z - c.z, d = Math.hypot(dx, dz) || 1; v.px = v.V.x + dx / d * e * 3.2; v.pz = v.V.z + dz / d * e * 3.2; }); }
      teinte = teinte.map((v, i) => v + (VINS[R.vin].t[i] - v) * k); dessiner(cv.width, cv.height, false);
    }
    function dessiner(w, hh, fin) {
      const q = fin ? 2 : ctx.compact ? 0 : ctx.qualite.index;
      rendu.dessiner({ cam: D.camera(cam, w, hh, dec), w, h: hh, lum, phase: noyau.note.phaseVue, grossi: R.grossi, photons: Math.round([12000, 24000, 48000][q] * cadence), pose: ctx.compact ? 2 : 4, plus: vue() === 'dessus' ? [0, 0, 2][q] : 0, finesse: [0.9, 0.62, 0.2][q], force: !!fin, detoure: detoure(), pas: fin ? 52 : vue() === 'dessus' ? [26, 30, 44][q] : [28, 36, 52][q], etapes: fin ? 9 : vue() === 'dessus' ? [5, 6, 8][q] : [6, 7, 9][q], reflets: [1, 2, 5][q], dispersion: q > 0, teinte, brille: 1 + 2.5 * Math.max(0, Math.sin(cam.tangage) - 0.3), pxU: hh / (2 * Math.tan(cam.fov / 2) * Math.max(1, cam.dist - 1)), expo: force, t: tVue, tout: fin });
    }
    const opt = (o) => Object.keys(o).map((k) => ({ id: k, nom: o[k].nom }));
    function reglages() {
      const v = vs[R.choisi];
      return [
        { cle: 'vue', nom: 'Vue', type: 'choix', valeur: R.vue, acces: 'direct', options: opt(VUES) },
        { cle: 'auto', nom: 'Doigt invisible', type: 'bascule', valeur: R.auto, acces: 'direct' },
        { cle: 'choisi', nom: 'Verre', type: 'choix', valeur: String(R.choisi), groupe: 'Le verre choisi', options: vs.map((x, i) => ({ id: String(i), nom: x.V.nom })) },
        { cle: 'niveau', nom: 'Remplissage', type: 'curseur', min: 0, max: 0.92, pas: 0.01, valeur: v.niveau, unite: '', groupe: 'Le verre choisi' },
        { cle: 'vin', nom: 'Liquide', type: 'choix', valeur: R.vin, groupe: 'Matière et lumière', options: opt(VINS) },
        { cle: 'lumiere', nom: 'Lumière', type: 'choix', valeur: R.lumiere, groupe: 'Matière et lumière', options: opt(LUM) },
        { cle: 'grossi', nom: 'Vibration grossie', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: R.grossi, unite: '×', groupe: 'Regarder' },
      ];
    }
    function regler(cle, x) {
      if (cle === 'niveau') { vs[R.choisi].remplir(+x); nouveau = true; return; }
      if (cle === 'choisi') { R.choisi = borne(+x | 0, 0, vs.length - 1); viser(); noyau.emettre('reglages', { banc: 'verre' }); return; }
      if (!(cle in R)) return; R[cle] = typeof R[cle] === 'number' ? +x : x;
      if (cle === 'vue') { but.tangage = tangages[x]; but.lacet = 0; but.zoom = 1; taille(l, h, dprVu); }
      viser();
    }
    const prereglages = () => PRE.map((p) => ({ id: p.id, nom: p.nom, phrase: p.phrase }));
    let cibles = null;
    function appliquer(id) { const p = PRE.find((x) => x.id === id); if (!p) return; p.niveaux.forEach((n, i) => vs[i].remplir(n)); R.vin = p.vin; R.choisi = p.i; R.auto = !!p.auto; regler('vue', p.vue); nouveau = true; noyau.emettre('reglages', { banc: 'verre' }); }
    const resonances = () => vs.map((v) => ({ freq: v.f, force: 1, nom: v.V.nom })).sort((a, b) => a.freq - b.freq);
    const reponse = (f) => Math.min(1, Math.max(...vs.map((v) => v.gain(f))));
    function mesures() { const v = vs[R.choisi], n = CY.nomNote ? CY.nomNote(v.f) : null; return [{ nom: v.V.nom, valeur: v.f.toFixed(0), unite: 'Hz' }, { nom: 'vide, il sonnerait à', valeur: v.M.f0.toFixed(0), unite: 'Hz' }, { nom: 'vibre encore', valeur: v.tau.toFixed(1).replace('.', ','), unite: 's' }]; }
    function etat() { return { v: 1, regles: Object.assign({}, R), verres: vs.map((v) => ({ n: v.niveau, x: v.x, theta: v.theta, B: CY.b64(v.B) })), cam: { lacet: but.lacet, tangage: but.tangage, zoom: but.zoom } }; }
    function restaurer(e) {
      if (!e) return; for (const k in R) if (e.regles && typeof e.regles[k] === typeof R[k]) R[k] = e.regles[k]; R.choisi = borne(R.choisi | 0, 0, vs.length - 1);
      (e.verres || []).forEach((q, i) => { const v = vs[i]; if (!v) return; v.remplir(+q.n || 0); v.x = +q.x || 0; v.theta = +q.theta || 0; if (q.B) try { v.B.set(CY.deB64(q.B, Float32Array).subarray(0, v.B.length)); } catch (z) { /* */ } });
      if (e.cam) { but.lacet = +e.cam.lacet || 0; but.tangage = borne(+e.cam.tangage || 0.25, 0.06, 1.45); but.zoom = borne(+e.cam.zoom || 1, 0.7, 4); } nouveau = true; viser();
    }
    function empreinte() { const v = vs[R.choisi], n = Math.round(v.niveau / 0.92 * 100); return { texte: v.V.nom.toLowerCase() + ', ' + (n < 2 ? 'vide' : VINS[R.vin].nom.toLowerCase() + ' à ' + n + ' %') + ' · sonne à ' + Math.round(v.f) + ' Hz' }; }
    function cadre() {
      const c = camera(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; vs.forEach((v, i) => { if (R.vue !== 'table' && i !== R.choisi) return; for (let k = 0; k < 12; k++) for (const y of [0, v.G.haut]) { const a = k / 6 * PI, q = ecran(c, [v.px + Math.cos(a) * v.G.Rb, y, v.pz + Math.sin(a) * v.G.Rb]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } });
      const m = 0.10 * (x1 - x0); x0 = Math.max(0, x0 - m); x1 = Math.min(l, x1 + m); y0 = Math.max(0, y0 - m * 1.6); y1 = Math.min(h, y1 + m * 1.6); return x1 - x0 > 60 && y1 - y0 > 60 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, l, h };
    }
    // contour de chaque verre à l'écran (coupe, jambe, pied), une fois le cadrage posé
    function emprise() {
      const c = D.camera({ lacet: ctx.compact ? 0 : but.lacet, tangage: ctx.compact ? 0.22 : but.tangage, dist: but.dist, cible: but.cible, fov: cam.fov }, l, h, decBut);
      return vs.map((v) => { const g = [], d = []; for (const [r, y] of v.V.dehors) for (const [s, t] of [[-1, g], [1, d]]) { const q = c.projeter([v.V.x + s * c.dr[0] * (r + 0.01), y, v.V.z + s * c.dr[2] * (r + 0.01)]); t.push([(q[0] * 0.5 + 0.5) * l, (0.5 - q[1] * 0.5) * h]); } return { forme: 'poly', points: g.concat(d.reverse()) }; });
    }
    // un doigt posé sur un bord s'apprête à le frotter : pas d'appui long là
    const ramassable = (x, y) => { const q = toucherQuoi(x, y); return !(q && q.genre === 'bord'); };
    function photo(largeur) {
      const w = Math.min(3000, Math.round(largeur || 2000)), hh = Math.round(w * h / l), o = [cv.width, cv.height]; cv.width = w; cv.height = hh; dessiner(w, hh, true); C.gl.finish();
      const s = document.createElement('canvas'); s.width = w; s.height = hh; s.getContext('2d').drawImage(cv, 0, 0); cv.width = o[0]; cv.height = o[1]; rendu.oublier(); dessiner(o[0], o[1], false); return Promise.resolve(s);
    }
    return { plage: PLAGE, taille, image, reglages, regler, prereglages, appliquer, etat, restaurer, photo, resonances, reponse, mesures, empreinte, cadre, emprise, salle: true, ramassable, noteInitiale: () => vs[1].f,
      actif(o) { actif = !!o; if (rendu) rendu.oublier(); if (!o) { doigts.clear(); chante.forEach((c, i) => { if (c) { chante[i] = false; noyau.retirer('verre-' + i, 0.2); } }); } },
      detruire() { vivant = false; if (rendu) rendu.liberer(); cv.remove(); },
      calculer(s) { for (let t = 0; t < s; t += 1 / 60) { noyau.avancer(1 / 60); tVue += 1 / 60; calcul(1 / 60); } }, vs, ecran: (p) => ecran(camera(), p), get rendu() { return rendu; } };
  }
  CY.bancs.verre = { id: 'verre', nom: 'Les verres', phrase: 'Un doigt sur le bord, et le cristal chante.', creer,
    profondeur: false, programmes(C) { CY.VERRE_RENDU.programmes(C); } };
})();
