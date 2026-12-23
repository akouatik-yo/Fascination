/* Le Tisserand du chaos · les deux fils de l'orage (banc `deux-fils`, ouverture du module).
   Deux états de Lorenz partent à un cheveu l'un de l'autre : mêmes équations, même méthode (Runge-Kutta 4), même pas, double
   précision. Rien d'autre ne les distingue. Chaque fil garde le chemin que son état a vraiment suivi.
   Autour, des trajectoires du même monde, invisibles dans la nuit : seules les deux têtes les éclairent en passant. */
(function (CH) {
  'use strict';
  const COULEURS = ['#ffb045', '#58cfff'];
  const POINTS = 4096, AVANCE = 2, OUVERT = 3.2;         // OUVERT : temps déjà parcouru quand on arrive
  const DEPARTS = [
    { id: 'orage', nom: 'L’orage', phrase: 'Un écart d’un dix-millième. Ils se croient jumeaux, puis l’un change d’aile.', ecart: 1e-4, rho: 28 },
    { id: 'souffle', nom: 'Un souffle', phrase: 'Un écart cent mille fois plus petit : la séparation vient plus tard, mais elle vient.', ecart: 1e-9, rho: 28 },
    { id: 'jumeaux', nom: 'Vrais jumeaux', phrase: 'Exactement le même départ : ils ne se quitteront jamais.', ecart: 0, rho: 28 },
    { id: 'calme', nom: 'Temps calme', phrase: 'Un air à peine chauffé : les deux fils finissent au même endroit, l’écart s’efface.', ecart: 2, rho: 14 }
  ];

  function creer(hote, ctx) {
    const N = CH.noyau, S = CH.systemes.lorenz;
    const toile = N.toile(hote, { budget: 1.9e6 }), gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    const trace = document.createElement('canvas'); trace.style.cssText = 'position:absolute;left:0;width:100%;pointer-events:none;display:none'; hote.appendChild(trace);
    const marque = document.createElement('canvas'); marque.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none'; hote.appendChild(marque);
    let instant = -1, rectC = null;                         // instant choisi sur la courbe (n° de point), et la zone du tracé
    const F = CH.fils.creer(gl, { fils: 2, points: POINTS }), V = CH.fils.creer(gl, { fils: 320, points: 320 });
    const R = CH.fils.regard(hote, ctx, Object.assign({ balance: 0.55, debord: 1.05 }, CH.systemes.lorenz.vue));
    const pasPoint = S.couture * S.dt, J = CH.fils.juge(); let q = J.lire(ctx, 0);
    const G = { ecart: 1e-4, axe: 0, rho: 28, vitesse: 0.7, courbe: false, echelle: 'log', voile: true, renouveler: true, matiere: 'soie' };
    let p, a, b, depart, sim = 0, temps = 0, pause = false, actif = true, L = 1, H = 1, dpr = 1, choisi = 'orage', numero = 0, voileau = 1, fondu = 0;
    const m = [0, 0, 0], ta = [0, 0, 0], tb = [0, 0, 0];
    let ecarts = new Float64Array(8192), ne = 0;           // écart au même instant simulé, un par point

    const distance = () => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    function semerDepart(n) {
      // des points de départ variés, tous sur l'attracteur : on laisse courir une trajectoire de référence
      const e = [-3.4622, -5.2771, 16.5031]; for (let i = 0; i < n * 5230; i++) S.pas(e); return e;
    }
    function point() {
      N.monde(S, a, m); F.ajouter(0, m[0], m[1], m[2], S.vitesse(a, p));
      N.monde(S, b, m); F.ajouter(1, m[0], m[1], m[2], S.vitesse(b, p));
      if (ne === ecarts.length) { ecarts.copyWithin(0, 4096); ne -= 4096; base0 += 4096; }
      ecarts[ne++] = distance();
    }
    let base0 = 0;
    function avancer() { for (let k = 0; k < S.couture; k++) { S.pas(a, S.dt, p); S.pas(b, S.dt, p); } sim++; point(); }
    function recommencer(avec) {
      p = S.defauts(); p[1] = G.rho; F.vider(); instant = -1; ne = 0; base0 = 0; sim = 0;
      a = (avec || depart).slice(); b = a.slice(); b[G.axe] += G.ecart;
      point(); temps = OUVERT; while (sim * pasPoint < temps + AVANCE * pasPoint) avancer();
      habiller(); fondu = 1;
    }
    function habiller() {
      COULEURS.forEach((c, i) => F.habiller(i, { couleur: c, part: 0.95, eclat: 0.6 }));
    }
    function voile() {
      const al = N.alea(7), e = S.depart.slice(), q = [0, 0, 0], d = S.defauts();
      for (let i = 0; i < V.fils; i++) {
        for (let k = 0; k < 60 + 200 * al(); k++) S.pas(e);
        const f = e.slice(); V.couper(i); V.habiller(i, { eclat: al(), gros: 0.7 + 0.6 * al() });
        for (let k = 0; k < V.points; k++) { S.pas(f); S.pas(f); N.monde(S, f, q); V.ajouter(i, q[0], q[1], q[2], S.vitesse(f, d)); }
      }
    }
    depart = semerDepart(0); voile(); recommencer();
    R.nuage((i, o) => { const k = ((i * 37) % V.fils * V.points + (i * 101) % V.points) * 4, d = V.donnees; o[0] = d[k]; o[1] = d[k + 1]; o[2] = d[k + 2]; return true; });
    // on arrive tout près de la soie, puis le regard recule et découvre les ailes
    let entree = !ctx.reduit;

    /* ── la courbe d'écart ── */
    function pente() {
      // droite ajustée sur le logarithme de l'écart, entre dix fois l'écart de départ et 1 : la seule fenêtre où il croît librement
      const e0 = Math.abs(G.ecart); if (!e0 || e0 > 0.02) return null;
      let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, x0 = 0, x1 = 0;
      for (let i = 0; i < ne; i++) { const d = ecarts[i]; if (d > 1) break; if (d < 10 * e0) continue; const x = (base0 + i) * pasPoint, y = Math.log(d); if (!n) x0 = x; x1 = x; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
      if (n < 100 || x1 - x0 < 2) return null; return { k: (n * sxy - sx * sy) / (n * sxx - sx * sx), de: x0, a: x1 };
    }
    function tracer() {
      const c = trace.getContext('2d'), w = trace.width / dpr, h = trace.height / dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const g = 46, d = 16, ht = 26, bs = 22, W = w - g - d, Hh = h - ht - bs, fin = Math.max(20, (base0 + ne) * pasPoint), deb = base0 * pasPoint;
      const log = G.echelle === 'log', mn = Math.min(-5, Math.floor(Math.log10(Math.max(1e-13, Math.abs(G.ecart) || 1e-13)))), mx = log ? 2 : 50;
      const X = (t) => g + W * (t - deb) / (fin - deb), Y = (v) => ht + Hh * (log ? (mx - Math.log10(Math.max(v, 10 ** mn))) / (mx - mn) : 1 - v / mx);
      c.font = '12px ' + (getComputedStyle(document.body).fontFamily || 'sans-serif'); c.fillStyle = 'rgba(241,236,223,.72)'; c.strokeStyle = 'rgba(241,236,223,.12)'; c.lineWidth = 1;
      const q = pente();
      c.fillText('Écart entre les deux fils', 14, 15);
      if (q) { c.textAlign = 'right'; c.fillStyle = 'rgba(240,196,121,.9)'; c.fillText('× 10 toutes les ' + N.nombre(Math.LN10 / q.k, 0.1) + ' unités de temps', w - d, h - 6); c.textAlign = 'left'; c.fillStyle = 'rgba(241,236,223,.72)'; }
      const niv = log ? [mn, Math.round((mn + mx) / 2), 1] : [0, 25, 50];
      c.textAlign = 'right'; for (const n of niv) { const y = Y(log ? 10 ** n : n); c.beginPath(); c.moveTo(g, y); c.lineTo(w - d, y); c.stroke(); c.fillText(log ? (n < 0 ? '10' + String(n).replace(/./g, (s) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(s)]) : String(10 ** n)) : String(n), g - 6, y + 4); }
      c.textAlign = 'left'; c.fillText('temps →', g, h - 6);
      const gr = c.createLinearGradient(0, ht, 0, ht + Hh); gr.addColorStop(0, COULEURS[1]); gr.addColorStop(1, COULEURS[0]); c.strokeStyle = gr; c.lineWidth = 1.8; c.lineJoin = 'round'; c.beginPath();
      rectC = { g, w: W, deb, fin, max: base0 + ne - 1 - AVANCE };
      const st = Math.max(1, Math.floor(ne / (W * 1.5))); for (let i = 0; i < ne - AVANCE; i += st) { const x = X((base0 + i) * pasPoint), y = Y(ecarts[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      if (instant >= base0) {
        const v = ecarts[instant - base0], x = X(instant * pasPoint), y = Y(v);
        c.strokeStyle = 'rgba(241,236,223,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, ht); c.lineTo(x, ht + Hh); c.stroke(); c.fillStyle = '#f1ecdf'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
        c.textAlign = 'right'; const txt = v === 0 ? 'aucun écart' : v < 0.01 ? v.toExponential(1).replace('.', ',').replace(/e-(\d+)/, (m, n) => ' × 10' + ('-' + n).replace(/./g, (s) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(s)])) : N.nombre(v, 0.01);
        c.fillText('au temps ' + N.nombre(instant * pasPoint, 0.1) + ' : ' + txt, w - d, 15); c.textAlign = 'left';
      }
    }
    /* les deux positions à l'instant choisi, montrées dans le volume */
    const pa = [0, 0, 0], pb = [0, 0, 0];
    function lirePoint(i, n, o) { const k = (i * F.points + n % F.points) * 4; o[0] = F.donnees[k]; o[1] = F.donnees[k + 1]; o[2] = F.donnees[k + 2]; return o; }
    function marquer(cam) {
      const c = marque.getContext('2d'); if (marque.width !== Math.round(L * dpr) || marque.height !== Math.round(H * dpr)) { marque.width = Math.round(L * dpr); marque.height = Math.round(H * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, H);
      const u = N.projeter(cam, pa, L, H), v = N.projeter(cam, pb, L, H); c.lineWidth = 1.2; c.strokeStyle = 'rgba(241,236,223,.6)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(u.x, u.y); c.lineTo(v.x, v.y); c.stroke(); c.setLineDash([]);
      [[u, COULEURS[0], 11], [v, COULEURS[1], 15]].forEach(([q, k, r]) => { c.strokeStyle = k; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.stroke(); });
    }
    function choisir(px) { if (!rectC) return; const t = rectC.deb + (px - rectC.g) / rectC.w * (rectC.fin - rectC.deb), n = Math.round(t / pasPoint); instant = Math.max(base0, sim + 2 - F.points, Math.min(rectC.max, n)); lirePoint(0, instant, pa); lirePoint(1, instant, pb); }
    let tient = null; const surCourbe = (e) => { if (!G.courbe) return false; const r = trace.getBoundingClientRect(); return e.clientY >= r.top && e.clientY <= r.bottom; };
    const prises = [
      ['pointerdown', (e) => { if (tient !== null) { if (e.pointerId !== tient) return; } else if (!surCourbe(e)) return; e.stopImmediatePropagation(); tient = e.pointerId; try { hote.setPointerCapture(tient); } catch (x) { /* simulé */ } choisir(e.clientX - hote.getBoundingClientRect().left); if (!pause) { pause = true; ctx.emettre('reglages'); } }],
      ['pointermove', (e) => { if (e.pointerId !== tient) return; e.stopImmediatePropagation(); choisir(e.clientX - hote.getBoundingClientRect().left); }],
      ['pointerup', (e) => { if (e.pointerId === tient) { e.stopImmediatePropagation(); tient = null; } }], ['pointercancel', (e) => { if (e.pointerId === tient) { e.stopImmediatePropagation(); tient = null; } }]];
    prises.forEach((x) => hote.addEventListener(x[0], x[1], true));
    function placer() { const mg = ctx.marges(), h = Math.min(170, H * 0.24); R.bas = G.courbe ? h + 10 : 0; R.reculer(); trace.style.display = G.courbe ? 'block' : 'none'; trace.style.height = h + 'px'; trace.style.bottom = mg.bas + 6 + 'px'; trace.width = Math.round(L * dpr); trace.height = Math.round(h * dpr); }

    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { N.vgl(gl).perdu = true; }, restaure() { N.vgl(gl).perdu = false; F.restaurer(); V.restaurer(); } }) : null;
    function echelle() { const t = toile.tailler(L, H, dpr, Math.sqrt(q.echelle)); F.taille(t.w, t.h); }
    let ech = 1; const retirer = ctx.qualite.ecouter(() => { ech = 0; });

    const V3 = (q, r) => Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]);
    function options(cam) {
      F.tete(0, AVANCE, frac(), ta); F.tete(1, AVANCE, frac(), tb);
      if (instant >= 0) { for (let k = 0; k < 3; k++) { ta[k] = pa[k]; tb[k] = pb[k]; } }
      const lampes = [{ p: ta, force: 1.1, couleur: COULEURS[0] }, { p: tb, force: 1.1, couleur: COULEURS[1] }];
      // de loin (téléphone tenu droit), le fil grossit un peu pour rester un fil ; de près, il garde sa vraie grosseur
      const gros = Math.max(1, Math.min(1.9, cam.distance / 2.9)), u = Math.max(0.02, V3(ta, cam.oeil)), w = Math.max(0.02, V3(tb, cam.oeil));
      const o = {
        matiere: G.matiere, apparait: 1 - voileau, avance: AVANCE, frac: frac(), long: POINTS - 40, brins: q.part < 0.6 ? 5 : 7, tolerance: Math.min(0.22, q.tolerance), rayon: 0.0014 * gros, grosBrin: 0.0042 * gros, torsion: 0.21, ouverture: 0.007, foyer: cam.distance < 1 ? Math.min(u, w) : cam.distance,
        eclatTete: 3.2, tauTete: 85, plancher: 0.2, gain: 1, lanternes: 0.06 * gros, forceLanterne: 1.2, lampes, exposition: 1.25 * (1 - voileau) * (0.35 + 0.65 * Math.min(1, cam.distance / 1.6)), halo: 0.09, saturation: 1.05, declin: 2.4
      };
      if (G.voile) o.autres = [[V, { long: V.points - 3, part: q.part, tolerance: q.tolerance * 1.3, rayon: 0.0011 * gros, gain: 0.012, plancher: 0.1, ouverture: 0.007, foyer: o.foyer, portee: 42, lampes: lampes.map((q) => ({ ...q, force: 0.6 })) }]];
      return o;
    }
    const frac = () => Math.max(0, Math.min(1, temps / pasPoint - (sim - AVANCE)));
    const I = {
      taille(l, h, d) { L = l; H = h; dpr = Math.min(2, d || 1); R.taille(l, h); echelle(); placer(); if (entree) { entree = false; const u = R.lire(); R.poser({ azimut: u.azimut - 0.22, elevation: u.elevation - 0.05, zoom: 0.55, cible: [0.04, -0.1, 0] }); R.aller({}, 11); } },
      image(t, dt) {
        if (!actif) return; J.image(); q = J.lire(ctx, dt); if (q.echelle !== ech) { ech = q.echelle; echelle(); }
        voileau += ((fondu < 0 ? 1 : 0) - voileau) * (1 - Math.exp(-dt * (fondu < 0 ? 1.6 : 1.1)));
        if (!pause) {
          temps += dt * G.vitesse; let n = 0; while (sim * pasPoint < temps + AVANCE * pasPoint && n++ < 400) avancer();
          if (n >= 400) temps = (sim - AVANCE) * pasPoint;
          if (G.renouveler && !G.courbe && G.ecart && G.rho === 28 && temps > 52) { if (fondu >= 0) fondu = -1; else if (voileau > 0.985) { numero++; depart = semerDepart(numero); recommencer(); } }
          ctx.son.mesure && ctx.son.mesure('deux-fils', { ecart: ecarts[ne - 1], vitesse: S.vitesse(a, p) });
        }
        const cam = R.camera(dt); if (!I._.muet) F.dessiner(cam, Object.assign(options(cam), { t }));
        if (G.courbe) tracer();
        marque.style.display = G.courbe && instant >= 0 ? 'block' : 'none'; if (G.courbe && instant >= 0) marquer(cam);
      },
      pause(o) { pause = !!o; if (!pause) instant = -1; }, enPause: () => pause,
      recommencer() { recommencer(); ctx.emettre('neuf'); },
      regler(c, v) {
        if (c === 'ecart') { G.ecart = v <= -13 ? 0 : 10 ** v; recommencer(); } else if (c === 'axe') { G.axe = +v; recommencer(); } else if (c === 'rho') { G.rho = +v; recommencer(); } else if (c === 'tourne') R.tourne = v ? 0.055 : 0;
        else if (c in G) G[c] = v; else return;
        if (c === 'courbe') { if (!v) instant = -1; placer(); } ctx.emettre('reglages');
      },
      reglages: () => [
        { cle: 'vitesse', nom: 'Vitesse du temps', type: 'curseur', min: 0.05, max: 3, pas: 0.05, valeur: G.vitesse, groupe: 'temps' },
        { cle: 'ecart', nom: 'Écart de départ (puissance de dix)', type: 'curseur', min: -13, max: 0, pas: 1, valeur: G.ecart ? Math.round(Math.log10(Math.abs(G.ecart))) : -13, groupe: 'loi' },
        { cle: 'axe', nom: 'Sens de l’écart', type: 'choix', options: [{ id: 0, nom: 'x' }, { id: 1, nom: 'y' }, { id: 2, nom: 'z' }], valeur: G.axe, groupe: 'loi' },
        { cle: 'rho', nom: 'Chauffage de l’air (ρ)', type: 'curseur', min: 5, max: 45, pas: 0.5, valeur: G.rho, groupe: 'loi' },
        { cle: 'matiere', nom: 'Matière', type: 'choix', options: CH.fils.matieres, valeur: G.matiere, groupe: 'matiere' },
        { cle: 'courbe', nom: 'Montrer la courbe d’écart', type: 'bascule', valeur: G.courbe, groupe: 'matiere' },
        { cle: 'echelle', nom: 'Échelle de la courbe', type: 'choix', options: [{ id: 'log', nom: 'En puissances de dix' }, { id: 'lin', nom: 'Ordinaire' }], valeur: G.echelle, groupe: 'matiere' },
        { cle: 'voile', nom: 'Le monde autour, éclairé au passage', type: 'bascule', valeur: G.voile, groupe: 'matiere' },
        { cle: 'renouveler', nom: 'Un autre départ de temps en temps', type: 'bascule', valeur: G.renouveler, groupe: 'avance' },
        { cle: 'tourne', nom: 'La vue tourne lentement', type: 'bascule', valeur: R.tourne > 0, groupe: 'avance' }
      ],
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase })),
      appliquer(id) { const d = DEPARTS.find((q) => q.id === id); if (!d) return; choisi = id; G.ecart = d.ecart; G.rho = d.rho; G.axe = 0; depart = semerDepart(0); voileau = 1; recommencer(); if (id !== 'orage') { G.courbe = true; placer(); } ctx.emettre('reglages'); ctx.emettre('neuf'); },
      legende: () => ({ titre: 'Les deux fils', texte: instant >= 0 ? 'Au même instant, l’un est ici, l’autre là. Glisse le long de la courbe pour remonter le temps.' : G.ecart === 0 ? 'Même départ, au dernier chiffre près : les deux fils n’en font qu’un, pour toujours.' : 'Deux départs presque identiques. L’écart grandit sans bruit, puis chacun raconte son histoire.' }),
      etat: () => ({ v: 1, banc: 'deux-fils', choisi, reglages: Object.assign({}, G), depart: Array.from(depart), temps, vue: R.lire() }),
      restaurer(e) {
        if (!e) return; if (e.reglages) Object.assign(G, e.reglages); if (e.depart) depart = e.depart.slice(); if (e.choisi) choisi = e.choisi;
        recommencer(); if (e.temps > temps) { temps = Math.min(e.temps, 400); while (sim * pasPoint < temps + AVANCE * pasPoint) avancer(); }       // même départ, même pas : on retrouve exactement les mêmes états
        if (e.vue) R.poser(e.vue); placer(); ctx.emettre('reglages');
      },
      actif(o) { actif = !!o; },
      photo(large) { return CH.fils.photo(toile.canvas, F, large, L, H, (cam) => F.dessiner(cam, Object.assign(options(cam), { t: 0 })), () => R.camera(0), echelle); },
      detruire() { retirer(); R.detruire(); garde && garde.detruire && garde.detruire(); F.detruire(); V.detruire(); toile.canvas.remove(); trace.remove(); marque.remove(); prises.forEach((x) => hote.removeEventListener(x[0], x[1], true)); },
      /* pour les essais */
      _: { choisir, instant: () => [instant, pa.slice(), pb.slice(), ecarts[instant - base0]], etats: () => [a, b], ecart: distance, temps: () => temps, regard: R, F, avancer(s) { voileau = 0; for (let k = 0; k < s * 60; k++) { temps += G.vitesse / 60; while (sim * pasPoint < temps + AVANCE * pasPoint) avancer(); } R.camera(0); } }
    };
    return I;
  }

  CH.bancs['deux-fils'] = { id: 'deux-fils', programmes: () => CH.fils.programmes(), nom: 'Les deux fils de l’orage', phrase: 'Partis presque du même point, ils ne finiront pas ensemble.', creer };
})(window.CH);
