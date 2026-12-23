/* La Note qu'on peut ramasser — banc « La cuve » : ondes de Faraday (calcul : cy-cuve-solveur.js, image : cy-cuve-rendu.js).
   Le calcul tourne dans un Worker (blob:), l'image fond deux états successifs et bat à la phase de ralenti commune (vue au stroboscope).
   Gestes : un doigt sur l'eau la trouble ; à côté, il tourne autour ; deux doigts : approcher et pencher. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}); CY.bancs = CY.bancs || {};
  const D = CY.DECOR, PI = Math.PI, borne = (v, a, b) => Math.min(b, Math.max(a, v));

  // trois registres d'une octave : la même note y tombe à un seul endroit (octaves exactes)
  const REGISTRES = { grave: { nom: 'Grave', min: 16.5, max: 33 }, moyen: { nom: 'Moyen', min: 24, max: 48 }, aigu: { nom: 'Aigu', min: 32, max: 64 } };
  // force × 2,4 = secousse en seuils ; germe : figure stable trouvée par le même calcul (cy-cuve-germes.js), semée faible, qui repousse ici
  const REGIMES = [
    { id: 'rosace', nom: 'Rosace', phrase: 'Un cœur calme, des pétales, une ronde d’anneaux.', forme: 'disque', liquide: 'eau', freq: 44, force: 0.585, prof: 20 },
    { id: 'libre', nom: 'Laisser faire l’eau', phrase: 'Eau lisse, rien d’amorcé : en dix à quarante secondes, elle trouve sa figure seule.', forme: 'disque', liquide: 'eau', freq: 44, force: 0.585, prof: 20 },
    { id: 'etoile', nom: 'Étoile', phrase: 'Cinq branches hautes, au cœur du disque.', forme: 'disque', liquide: 'eau', freq: 33, force: 0.71, prof: 20 },
    { id: 'soleil', nom: 'Soleil', phrase: 'Dix-huit rayons qui partent d’un centre calme.', forme: 'disque', liquide: 'eau', freq: 30, force: 0.64, prof: 20 },
    { id: 'corolle', nom: 'Corolle', phrase: 'Tout se passe au bord ; le milieu reste un miroir.', forme: 'disque', liquide: 'eau', freq: 27, force: 0.585, prof: 20 },
    { id: 'damier', nom: 'Damier', phrase: 'Cuve carrée : deux trains d’ondes à angle droit.', forme: 'carre', liquide: 'eau', freq: 30, force: 0.585, prof: 20 },
    { id: 'ecailles', nom: 'Écailles', phrase: 'L’huile fine préfère les carrés, même dans un rond.', forme: 'disque', liquide: 'huile', freq: 35, force: 0.55, prof: 20 },
    { id: 'dentelle', nom: 'Dentelle', phrase: 'Plus aigu : le réseau devient fin.', forme: 'disque', liquide: 'eau', freq: 52, force: 0.61, prof: 20 },
    { id: 'tissage', nom: 'Tissage', phrase: 'Cuve longue : la trame et la chaîne.', forme: 'rect', liquide: 'eau', freq: 40, force: 0.585, prof: 20 },
    { id: 'mercure', nom: 'Miroir liquide', phrase: 'Du mercure virtuel : le cabinet entier s’y reflète.', forme: 'disque', liquide: 'mercure', freq: 24, force: 0.67, prof: 20 },
    { id: 'seuil', nom: 'Juste sous le seuil', phrase: 'Presque rien : des rides naissent du bord. Pousse la force.', forme: 'disque', liquide: 'eau', freq: 33, force: 0.39, prof: 20 },
  ];
  const VUES = { dessus: { tangage: 1.535, dist: 1, haut: 0 }, oblique: { tangage: 0.74, dist: 0.98, haut: -0.02 }, rasante: { tangage: 0.245, dist: 1.02, haut: 0.0, bas: 0.40 } };

  function germe(id, c) { const g = CY.cuveGermes && CY.cuveGermes[id]; return g ? { g, c } : null; }

  function creer(hote, ctx) {
    const noyau = ctx.noyau, cv = ctx.toile || document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    hote.appendChild(cv);
    const PLAGE = { min: 24, max: 48 }; // vivante : suit le registre
    const R = { registre: 'moyen', forme: 'disque', liquide: 'eau', profondeur: 20, diametre: 12, gain: 2.4, temps: 1, vue: 'dessus', fond: 'email', lumiere: 'lanternes', relief: 1.2, menisque: 1, iris: 0, rayons: true, regime: 'rosace' };
    let C = null, rendu = null, l = 390, h = 844, dpr = 1, vivant = true, actif = true, sale = true;
    const cam = { lacet: 0.0, tangage: VUES.dessus.tangage, dist: 5, cible: [0, 0, 0], fov: 0.50 }, but = { lacet: 0.0, tangage: VUES.dessus.tangage, zoom: 1, haut: 0 };
    let zoom = 1, lum = Object.assign({}, D.LUMIERES.lanternes), tang = 1.5, premiere = true, mode = '', force = 1, dec = [0, 0], decBut = [0, 0], crete = 0;

    /* ── le calcul ── */
    const manuel = /[?&]manuel/.test(location.search);
    let serv = null, ouvrier = null, occupe = false, dernier = null, attente = 0, aEnvoyer = { params: true, semer: germe('rosace', 0.45) }, gouttes = [], tampons = [], marque = 0, cles = '', tRecu = 0, ecart = 0.05, courbe = null, tete = null;
    function lancer() {
      if (!manuel) {
        try {
          const src = 'const S=(' + CY.CUVE_SOLVEUR.toString() + ')();const f=S.serveur();onmessage=(e)=>{const r=f(e.data);postMessage(r,[r.A.buffer,r.Z.buffer]);};';
          const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
          ouvrier = new Worker(url); URL.revokeObjectURL(url);
          ouvrier.onmessage = (e) => { occupe = false; recevoir(e.data); };
          ouvrier.onerror = sansOuvrier;
          return;
        } catch (e) { ouvrier = null; }
      }
      serv = CY.CUVE_SOLVEUR().serveur();
    }
    function sansOuvrier() { if (ouvrier) ouvrier.terminate(); ouvrier = null; occupe = false; serv = serv || CY.CUVE_SOLVEUR().serveur(); aEnvoyer.params = true; if (dernier) aEnvoyer.charger = { r: dernier.r, i: dernier.i }; else aEnvoyer.semer = aEnvoyer.semer || germe('rosace', 0.45); }
    let muet = 0, tImage = 0;
    const vie = [0, 26, 3, 0]; let tVie = 0;   // [force, nombre d'onde, branches, temps]
    function parametres() {
      // plusieurs notes à la fois (micro, musique) : la même reste en tête tant qu'aucune ne la dépasse nettement ; au quart de hertz près
      const n = noyau.pour(PLAGE), cs = n.composantes, autres = []; let d = cs[0] || n;
      if (cs.length > 1) { const q = cs.find((c) => c.id === tete); if (q && q.amplitude > d.amplitude * 0.75) d = q; }
      tete = d.id; const fin = cs.length > 1 ? 4 : 2000;
      for (const c of cs) if (c !== d && c.amplitude > 0.05 && autres.length < 4) autres.push({ freq: Math.round(c.freq * fin) / fin, secousse: Math.round(c.amplitude * R.gain * 40) / 40 });
      return { forme: R.forme, liquide: R.liquide, rayon: R.diametre / 200, profondeur: R.profondeur / 1000, freq: Math.round(borne(d.freq, 8, 120) * fin) / fin, secousse: cs.length > 1 ? Math.round(d.amplitude * R.gain * 40) / 40 : arr(n.amplitude * R.gain), menisque: R.menisque, bruit: cs.length > 1 ? 8 : 1, autres }; // musique, micro : une source réelle secoue toujours un peu, la figure part plus vite
    }
    const arr = (v) => Math.round(v * 2000) / 2000;
    function demander(n, dt) {
      const p = parametres(), k = JSON.stringify(p), m = { n, dt, gouttes: gouttes.splice(0), marque };
      if (k !== cles || aEnvoyer.params) { cles = k; m.params = p; aEnvoyer.params = false; m.courbe = [PLAGE.min, PLAGE.max]; }
      if (aEnvoyer.effacer) { m.effacer = true; aEnvoyer.effacer = false; }
      if (aEnvoyer.charger) { m.charger = aEnvoyer.charger; aEnvoyer.charger = null; }
      if (aEnvoyer.semer) { m.semer = aEnvoyer.semer; aEnvoyer.semer = null; }
      const t = tampons.pop(); if (t) { m.A = t.A; m.Z = t.Z; }
      if (ouvrier) { occupe = true; ouvrier.postMessage(m, t ? [t.A.buffer, t.Z.buffer] : []); } else recevoir(serv(m));
    }
    function recevoir(r) {
      if (!vivant) return;
      const now = performance.now() / 1000; if (tRecu) ecart += (borne(now - tRecu, 0.012, 0.3) - ecart) * 0.25; tRecu = now;
      if (rendu && !C.perdu) rendu.recevoir(r);
      if (dernier && dernier.A) { /* le tampon vient de servir */ }
      tampons.push({ A: r.A, Z: r.Z }); if (tampons.length > 2) tampons.shift();
      if (r.courbe) { courbe = r.courbe; noyau.emettre('resonances', { banc: 'cuve' }); }
      dernier = { r: r.r, i: r.i, pente: r.pente, phys: r.phys, dominants: r.dominants, forme: r.forme, crete: r.crete };
      { let d = r.crete - crete; d = Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2; crete += d * 0.15; }
    }
    lancer();

    /* ── WebGL ── */
    function monter() {
      C = window.VGL && window.VGL.creer(cv, { nom: 'cuve', alpha: true, antialias: false, depth: false, perdu() {}, restaure() { rendu.restaurer(); tampons = []; aEnvoyer.params = true; sale = true; demanderVue(); } });
      if (!C) { hote.appendChild(Object.assign(document.createElement('p'), { textContent: 'L’eau demande WebGL 2, absent ici.', style: 'padding:30% 24px;text-align:center' })); return; }
      rendu = CY.CUVE_RENDU(C, window.TIRAGE); regler_();
    }
    function regler_() {
      if (!rendu) return; const q = ctx.compact ? 0 : ctx.qualite.index;
      rendu.definition([320, 512, 640][q]); rendu.dispersion(q > 1); rendu.echantillons(q > 0 ? 4 : 2); sale = true;
    }
    function demanderVue() { if (!occupe) demander(0, 1 / 60); }
    monter();

    // dans la salle de concert : ni table ni fenêtre, la cuve et son ombre seules, sous la lumière prêtée (ctx.lumiere)
    const detoure = () => !!(ctx.detoure != null ? ctx.detoure : ctx.salle != null ? ctx.salle : ctx.compact), SALLE = { tangage: 0.66, dist: 1.10, haut: -0.17 };
    const vue = () => (ctx.compact ? SALLE : VUES[R.vue] || VUES.dessus);
    /* ── cadrage ── */
    const etendue = () => (R.forme === 'disque' ? [1.085, 1.085] : R.forme === 'carre' ? [1.09, 1.09] : [1.33, 0.89]);
    function viser() {
      const m = ctx.marges || { haut: 0, bas: 0, gauche: 0, droite: 0 }, lw = Math.max(120, l - m.gauche - m.droite), lh = Math.max(120, h - m.haut - m.bas), t = Math.tan(cam.fov / 2);
      decBut = [(m.gauche - m.droite) / l, (m.bas - m.haut) / h - (h > l ? vue().bas || 0 : (vue().bas || 0) * 0.55) * (lh / h)];
      const e = etendue(), port = lh > lw && R.forme === 'rect', X = port ? e[1] : e[0], Y = port ? e[0] : e[1];
      const v = vue(); tang = ctx.compact ? v.tangage : but.tangage; const st = Math.sin(tang), asp = l / h;
      // la largeur et la profondeur apparente doivent tenir dans la zone libre
      const dl = X * 1.05 / (t * asp * (lw / l)), dh = (Y * st + 0.12) * 1.06 / (t * (lh / h));
      const serre = 1 - (1 - st) * 0.12; // en vue penchée, le devant se rapproche : reculer d'autant
      but.dist = (Math.max(dl, dh) * v.dist + Y * Math.cos(tang) * 0.62) * serre / (ctx.compact ? 1 : but.zoom);
      but.base = port ? PI / 2 : 0;
    }
    function taille(L, H, d) { l = Math.max(1, L); h = Math.max(1, H); dpr = d || 1; const bud = ctx.compact ? 0.5e6 : [0.9e6, 1.5e6, 2.3e6][ctx.qualite.index], k = Math.min(dpr, Math.sqrt(bud / (l * h))); const w = Math.round(l * k), hh = Math.round(h * k); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } regler_(); viser(); const m = [detoure(), !!ctx.compact].join(); if (m !== mode) { mode = m; premiere = true; poserLumiere(1); } }

    let tVue = 0;
    function poserLumiere(k) { const s = detoure(), L = s ? D.lumiereSalle(ctx.lumiere, D.LUMIERES[R.lumiere]) : D.LUMIERES[R.lumiere]; force = s ? 0.35 + L.force * 0.85 : 1; if (s) lum = L; else if (k === 1 || lum.nom === 'salle') lum = Object.assign({}, L); else lum = D.melerLumieres(lum, L, k); }
    function image(t, dt) {
      if (!actif || !rendu || C.perdu) return;
      tVue = t; attente = Math.min(attente + dt * R.temps, 0.25);
      const dts = 1 / 60;
      // réponse attendue depuis 10 s d'affichage (un trou d'onglet caché ne compte que pour 1 s)
      { const n = performance.now(); muet = occupe && ouvrier ? muet + Math.min(1000, n - (tImage || n)) : 0; tImage = n; if (muet > 10000) sansOuvrier(); }
      if (!occupe && (attente >= dts * (ctx.compact ? 2 : 1) || !dernier)) { const n = dernier ? Math.min(4, Math.floor(attente / dts)) : 1; attente -= n * dts; if (attente > 6 * dts) attente = 0; demander(n, dts); }
      viser();
      const k = premiere ? 1 : 1 - Math.exp(-dt / 0.28); if (rendu.recu) premiere = false;
      cam.lacet += ((ctx.compact ? 0 : but.lacet) + but.base - cam.lacet) * k; cam.tangage += (tang - cam.tangage) * k; cam.dist += (but.dist - cam.dist) * k; dec = [dec[0] + (decBut[0] - dec[0]) * k, dec[1] + (decBut[1] - dec[1]) * k]; cam.cible[1] += (vue().haut - cam.cible[1]) * k;
      poserLumiere(Math.min(1, k * 0.8));
      maintenir(dt); dessiner(cv.width, cv.height);
    }
    function dessiner(w, hh) {
      const melange = ouvrier ? borne((performance.now() / 1000 - tRecu) / Math.max(0.016, ecart), 0, 1) : 1;
      // rides de vie : fortes quand la figure calculée est pauvre (loin d'une résonance), absentes quand elle est là
      {
        const tv = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, tv - tVie)); tVie = tv;
        const pente = dernier ? dernier.pente : 0, x = borne((pente - 0.035) / 0.075, 0, 1), pauvre = 1 - x * x * (3 - 2 * x);
        const joue = noyau.note.active && noyau.note.amplitude > 0.01, cible = pauvre * (joue ? Math.min(1, 0.55 + noyau.note.amplitude) : 0.28), lent = borne(dt * 1.6, 0, 1);
        const p = dernier && dernier.phys, k = p && p.lambda > 0 ? borne(2 * PI * R.diametre / 200 / p.lambda, 14, 46) : 26;
        const branches = 3 + (Math.round(Math.log2(borne(noyau.note.freq, 20, 5000)) * 12) * 5 % 5 + 5) % 5;
        vie[0] += (cible - vie[0]) * lent; vie[1] += (k - vie[1]) * lent; vie[2] = branches; vie[3] = (vie[3] + dt) % 2856;
      }
      rendu.dessiner({ vie, cam: D.camera(cam, w, hh, dec), w, h: hh, phase: phaseVue(), melange, prof: R.profondeur / 1000 / (R.diametre / 200), lum, fond: R.fond, relief: R.relief, gain: 1, metal: R.liquide === 'mercure', iris: R.iris, menisque: 1, detoure: detoure(), crete: dernier ? 1.7 * R.relief * dernier.pente / dernier.phys.kR + 0.004 : 0.03, t: tVue, expo: (R.fond === 'nacre' ? 0.75 : 1.0) * force });
    }
    // on s'attarde un peu près des crêtes : le passage à plat est bref, comme pour une vraie balançoire vue au stroboscope
    const phaseVue = () => { const p = noyau.note.phaseVue; return p - 0.40 * Math.sin(2 * (p - crete)); };

    /* ── gestes ── */
    const doigts = new Map(); let geste = null;
    function auSol(x, y) { const c = D.camera(cam, l, h, dec), d = c.rayon(x / l * 2 - 1, 1 - y / h * 2); if (d[1] > -0.01) return null; const t = -c.oeil[1] / d[1]; return [c.oeil[0] + d[0] * t, c.oeil[2] + d[2] * t]; }
    function dedans(p) { if (!p) return false; if (R.forme === 'disque') return Math.hypot(p[0], p[1]) < 0.99; const e = etendue(); return Math.abs(p[0]) < e[0] - 0.09 && Math.abs(p[1]) < e[1] - 0.09; }
    function troubler(p, force) {
      const k0 = dernier ? dernier.phys.kR : 25, s = borne(1.5 / k0, 0.03, 0.12), hh = -0.42 / k0 * (R.diametre / 200) * force;
      gouttes.push([p[0], p[1], s, hh, phaseVue()]); if (gouttes.length > 24) gouttes.shift();
      noyau.emettre('eau', { banc: 'cuve', intensite: borne(force * 0.6, 0, 1) });
    }
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function bas(e) {
      if (!vivant) return; const p = pos(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      doigts.set(e.pointerId, { x: p[0], y: p[1], vx: 0, eau: null, d: 0 }); noyau.geste({ banc: 'cuve' });
      if (doigts.size === 1) { const s = auSol(...p); if (dedans(s)) { doigts.get(e.pointerId).eau = s; troubler(s, 1.3); } }
      else if (doigts.size === 2) { for (const d of doigts.values()) d.eau = null; const [a, b] = Array.from(doigts.values()); geste = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), y: (a.y + b.y) / 2, zoom: but.zoom, lacet: but.lacet, tangage: but.tangage }; }
      e.preventDefault();
    }
    function bouge(e) {
      const d = doigts.get(e.pointerId); if (!d) return; const [x, y] = pos(e), dx = x - d.x, dy = y - d.y; d.x = x; d.y = y;
      if (doigts.size >= 2 && geste) {
        const [a, b] = Array.from(doigts.values()), dd = Math.hypot(a.x - b.x, a.y - b.y), my = (a.y + b.y) / 2; let an = Math.atan2(b.y - a.y, b.x - a.x) - geste.a; an = Math.atan2(Math.sin(an), Math.cos(an));
        but.zoom = borne(geste.zoom * dd / Math.max(20, geste.d), 0.7, 5); but.lacet = geste.lacet + an; but.tangage = borne(geste.tangage + (my - geste.y) * 0.006, 0.12, 1.55);
      } else if (d.eau) { const s = auSol(x, y); if (dedans(s)) { const pas = Math.hypot(s[0] - d.eau[0], s[1] - d.eau[1]); d.d += pas; if (d.d > 0.035) { troubler(s, borne(0.35 + pas * 6, 0.3, 1)); d.d = 0; } d.eau = s; } }
      else { but.lacet -= dx * 0.006; but.tangage = borne(but.tangage + dy * 0.005, 0.12, 1.55); }
    }
    function leve(e) { doigts.delete(e.pointerId); if (doigts.size < 2) geste = null; }
    let tenu = 0;
    function maintenir(dt) { tenu += dt; if (tenu < 0.16) return; tenu = 0; for (const d of doigts.values()) if (d.eau) troubler(d.eau, 0.28); }
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', leve); cv.addEventListener('pointercancel', leve); cv.addEventListener('lostpointercapture', leve);
    const molette = (e) => { e.preventDefault(); but.zoom = borne(but.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 5); }; cv.addEventListener('wheel', molette, { passive: false });

    /* ── réglages ── */
    const opt = (o) => Object.keys(o).map((k) => ({ id: k, nom: o[k].nom }));
    function reglages() {
      return [
        { cle: 'vue', nom: 'Vue', type: 'choix', valeur: R.vue, acces: 'direct', options: [{ id: 'dessus', nom: 'Dessus' }, { id: 'oblique', nom: 'Oblique' }, { id: 'rasante', nom: 'Rasante' }] },
        { cle: 'registre', nom: 'Registre de l’eau', type: 'choix', valeur: R.registre, groupe: 'La cuve', options: opt(REGISTRES) },
        { cle: 'forme', nom: 'Cuve', type: 'choix', valeur: R.forme, groupe: 'La cuve', options: [{ id: 'disque', nom: 'Ronde' }, { id: 'carre', nom: 'Carrée' }, { id: 'rect', nom: 'Longue' }] },
        { cle: 'liquide', nom: 'Liquide', type: 'choix', valeur: R.liquide, groupe: 'La cuve', options: [{ id: 'eau', nom: 'Eau' }, { id: 'alcool', nom: 'Alcool' }, { id: 'huile', nom: 'Huile fine' }, { id: 'mercure', nom: 'Mercure' }] },
        { cle: 'profondeur', nom: 'Profondeur', type: 'curseur', min: 3, max: 30, pas: 1, valeur: R.profondeur, unite: 'mm', groupe: 'La cuve' },
        { cle: 'diametre', nom: 'Largeur', type: 'curseur', min: 6, max: 14, pas: 0.5, valeur: R.diametre, unite: 'cm', groupe: 'La cuve' },
        { cle: 'gain', nom: 'Secousse (force maximale, en seuils)', type: 'curseur', min: 1, max: 3, pas: 0.1, valeur: R.gain, unite: '× le seuil', groupe: 'La cuve' },
        { cle: 'temps', nom: 'Vitesse du temps', type: 'curseur', min: 0.1, max: 1, pas: 0.05, valeur: R.temps, unite: '×', groupe: 'Regarder' },
        { cle: 'relief', nom: 'Relief grossi', type: 'curseur', min: 0.5, max: 4, pas: 0.1, valeur: R.relief, unite: '×', groupe: 'Regarder' },
        { cle: 'fond', nom: 'Fond', type: 'choix', valeur: R.fond, groupe: 'Matière et lumière', options: rendu ? opt(rendu.FONDS) : [] },
        { cle: 'lumiere', nom: 'Lumière', type: 'choix', valeur: R.lumiere, groupe: 'Matière et lumière', options: opt(D.LUMIERES) },
        { cle: 'iris', nom: 'Film irisé', type: 'curseur', min: 0, max: 1, pas: 0.05, valeur: R.iris, unite: '', groupe: 'Matière et lumière' },
        { cle: 'calmer', nom: 'Lisser l’eau', type: 'action', groupe: 'Matière et lumière' },
      ];
    }
    function regler(cle, v) {
      if (cle === 'calmer') { aEnvoyer.effacer = true; return; }
      if (!(cle in R)) return;
      R[cle] = typeof R[cle] === 'number' ? +v : v;
      if (cle === 'vue') { but.tangage = VUES[v].tangage; but.lacet = 0; but.zoom = 1; }
      if (cle === 'registre') registre();
      viser();
    }
    function registre() { const r = REGISTRES[R.registre] || REGISTRES.moyen; PLAGE.min = r.min; PLAGE.max = r.max; aEnvoyer.params = true; noyau.emettre('resonances', { banc: 'cuve' }); }
    const prereglages = () => REGIMES.map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase + (germe(r.id, 1) ? ' La figure est amorcée, l’eau fait le reste.' : '') }));
    // la note de la molette la plus proche qui, par octaves exactes, donne la fréquence voulue ici
    function noteVers(f) { const m = noyau.molette ? noyau.molette.freq : 440; let g = f; while (g < m / Math.SQRT2) g *= 2; while (g > 2500) g /= 2; return g; }
    function appliquer(id) {
      const r = REGIMES.find((x) => x.id === id); if (!r) return;
      R.regime = id; R.registre = r.freq < 24 ? 'grave' : r.freq > 47 ? 'aigu' : 'moyen'; registre(); R.forme = r.forme; R.liquide = r.liquide; R.profondeur = r.prof; R.diametre = 12;
      aEnvoyer.semer = germe(id, 0.22); if (id === 'libre') aEnvoyer.effacer = true; noyau.regler({ freq: noteVers(r.freq), amplitude: r.force, active: true }); viser(); noyau.emettre('reglages', { banc: 'cuve' });
    }
    function etat() {
      const e = { v: 1, regles: Object.assign({}, R), cam: { lacet: but.lacet, tangage: but.tangage, zoom: but.zoom }, note: { freq: noyau.note.freq, amplitude: noyau.note.amplitude } };
      if (dernier) { e.r = CY.b64(dernier.r); e.i = CY.b64(dernier.i); }
      return e;
    }
    function restaurer(e) {
      if (!e) return; for (const k in R) if (e.regles && e.regles[k] !== undefined && typeof e.regles[k] === typeof R[k]) R[k] = e.regles[k];
      registre();
      if (e.cam) { but.lacet = +e.cam.lacet || 0; but.tangage = borne(+e.cam.tangage || 1.5, 0.12, 1.55); but.zoom = borne(+e.cam.zoom || 1, 0.7, 5); }
      if (e.r && e.i) { try { const r = CY.deB64(e.r, Float32Array), i = CY.deB64(e.i, Float32Array); aEnvoyer.charger = { r, i }; aEnvoyer.params = true; if (dernier) { dernier.r = r; dernier.i = i; } if (serv && !ouvrier) demander(0, 1 / 60); } catch (x) { /* état incomplet : la figure renaîtra */ } }
      viser();
    }
    const nomMode = (n, m, f) => (f !== 'disque' ? n + ' × ' + m + ' bandes' : n === 0 ? m + ' anneaux' : 2 * n + ' branches');
    function resonances() {
      if (!courbe) return []; const o = [], { f, v, mo } = courbe;
      for (let i = 1; i < f.length - 1; i++) if (v[i] >= v[i - 1] && v[i] > v[i + 1] && v[i] > 0.55) o.push({ freq: f[i], force: v[i], nom: nomMode(mo[2 * i], mo[2 * i + 1], R.forme) });
      o.sort((a, b) => b.force - a.force); const g = []; for (const x of o) if (!g.some((y) => Math.abs(Math.log2(x.freq / y.freq)) < 0.055)) g.push(x); return g.sort((a, b) => a.freq - b.freq);
    }
    function reponse(fr) { if (!courbe) return 0.5; const { f, v } = courbe, x = borne(Math.log(fr / f[0]) / Math.log(f[f.length - 1] / f[0]), 0, 1) * (f.length - 1), i = Math.min(f.length - 2, Math.floor(x)); return v[i] + (v[i + 1] - v[i]) * (x - i); }
    function mesures() {
      if (!dernier) return []; const p = dernier.phys, d = dernier.dominants[0], calme = dernier.pente < 0.02;
      return [{ nom: 'secousse', valeur: (p.acc / 9.81).toFixed(2).replace('.', ','), unite: 'g' }, { nom: 'l’eau bat à', valeur: (p.w / 2 / PI).toFixed(1).replace('.', ','), unite: 'Hz' }, { nom: 'd’une crête à l’autre', valeur: (p.lambda * 1000).toFixed(1).replace('.', ','), unite: 'mm' }, { nom: 'figure', valeur: calme ? 'eau calme' : nomMode(d.n, d.m, R.forme), unite: '' }];
    }
    // ce que dit la planche du carnet, et son cadrage : la cuve et un peu de table
    function empreinte() {
      const F = { disque: 'cuve ronde', carre: 'cuve carrée', rect: 'cuve longue' }, Q = { eau: 'eau', alcool: 'alcool', huile: 'huile fine', mercure: 'mercure' };
      if (!dernier) return { texte: Q[R.liquide] + ', ' + F[R.forme] }; const d = dernier.dominants[0], calme = dernier.pente < 0.02;
      return { texte: Q[R.liquide] + ', ' + F[R.forme] + ' de ' + String(R.diametre).replace('.', ',') + ' cm · ' + (calme ? 'eau calme' : nomMode(d.n, d.m, R.forme) + ', une crête tous les ' + Math.round(dernier.phys.lambda * 1000) + ' mm') };
    }
    function cadre() {
      const c = D.camera(cam, l, h, dec), e = etendue(), p = R.profondeur / 1000 / (R.diametre / 200); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < 24; i++) for (const y of [0.09, -p - 0.08]) { const a = i / 24 * 2 * PI, u = R.forme === 'disque' ? [Math.cos(a) * 1.12, Math.sin(a) * 1.12] : [Math.sign(Math.cos(a)) * e[0], Math.sign(Math.sin(a)) * e[1]], q = c.projeter([u[0], y, u[1]]), x = (q[0] * 0.5 + 0.5) * l, z = (0.5 - q[1] * 0.5) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, z); y1 = Math.max(y1, z); }
      const m = 0.09 * (x1 - x0), haut = R.vue === 'rasante' ? 0.75 * (x1 - x0) : m; x0 = Math.max(0, x0 - m); x1 = Math.min(l, x1 + m); y0 = Math.max(0, y0 - haut); y1 = Math.min(h, y1 + m); return x1 - x0 > 60 && y1 - y0 > 60 ? { x: x0, y: y0, l: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, l, h };
    }
    // contour de la cuve à l'écran (margelle et flanc), une fois le cadrage posé
    function emprise() {
      const c = D.camera({ lacet: (ctx.compact ? 0 : but.lacet) + but.base, tangage: tang, dist: but.dist, cible: [0, vue().haut, 0], fov: cam.fov }, l, h, decBut), p = R.profondeur / 1000 / (R.diametre / 200), e = R.forme === 'rect' ? [Math.sqrt(1.55), 1 / Math.sqrt(1.55)] : [1, 1], pts = [];
      for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI; for (const [y, o] of [[0.085, 0.055], [-p - 0.07, 0.112]]) { const u = R.forme === 'disque' ? [Math.cos(a) * (1 + o), Math.sin(a) * (1 + o)] : [Math.sign(Math.cos(a)) * e[0] + Math.cos(a) * o, Math.sign(Math.sin(a)) * e[1] + Math.sin(a) * o], q = c.projeter([u[0], y, u[1]]); pts.push([(q[0] * 0.5 + 0.5) * l, (0.5 - q[1] * 0.5) * h]); } }
      return [{ forme: 'poly', points: D.enveloppe(pts) }];
    }
    function photo(largeur) {
      const w = Math.min(4096, Math.round(largeur || 2000)), hh = Math.round(w * h / l), o = [cv.width, cv.height];
      cv.width = w; cv.height = hh; dessiner(w, hh); C.gl.finish();
      const s = document.createElement('canvas'); s.width = w; s.height = hh; s.getContext('2d').drawImage(cv, 0, 0);
      cv.width = o[0]; cv.height = o[1]; dessiner(o[0], o[1]); return Promise.resolve(s);
    }
    return {
      plage: PLAGE, taille, image, reglages, regler, prereglages, appliquer, etat, restaurer, photo, resonances, reponse, mesures, empreinte, cadre, emprise, salle: true,
      noteInitiale: () => 44 * 8, // 352 Hz sur la molette : 44 Hz ici
      actif(o) { actif = !!o; tRecu = 0; }, 
      detruire() { vivant = false; if (ouvrier) ouvrier.terminate(); ouvrier = null; if (rendu) rendu.liberer(); cv.remove(); },
      // essais : fait avancer l'eau seule, sans dessiner (mode manuel)
      calculer(s) { for (let i = 0; i < 40; i++) noyau.avancer(1 / 60); for (let t = 0; t < s; t++) demander(60, 1 / 60); }, get rendu() { return rendu; }, get contexte() { return C; }, get dernier() { return dernier; },
    };
  }
  CY.bancs.cuve = { id: 'cuve', nom: 'La cuve', phrase: 'L’eau se plisse en mandalas.', creer,
    profondeur: false, programmes(C) { CY.CUVE_RENDU.programmes(C); } };
})();
