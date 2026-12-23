/* La Lettre dans le sirop · l'allée de tourbillons (sillage de von Kármán).
   Un râteau dépose des filets d'encre en amont d'un galet ; au-delà d'un certain rapport entre inertie et viscosité,
   le sillage perd sa symétrie et les tourbillons se détachent l'un après l'autre. Rien n'est dessiné d'avance. */
(function (SI) {
  'use strict';
  const NY = SI.noyau;
  const FL = 0, RH = 1, BL = 3, PE = 4;

  /* râteaux : n filets → { y (0..1 en travers), l (demi-largeur), v (cinq concentrations) } ; pres : proximité de l'axe */
  const rang = (n, f) => { const r = [], p = 1 / n; for (let i = -Math.floor(n / 2); i <= n / 2; i++) { const y = 0.5 + i * p; if (y < 0.003 || y > 0.997) continue; const q = f(i, Math.exp(-Math.pow((y - 0.5) / 0.149, 2)), Math.abs(y - 0.5) * 2); q.y = y; q.l *= Math.min(1.9, Math.max(0.6, 52 / n)); r.push(q); } return r; };
  const RATEAUX = {
    /* deux familles : le violet et le rose d'un côté du galet, le bleu de l'autre ; un fil d'or au milieu */
    duo: (n) => rang(n, (i, pres, t) => {
      const a = Math.abs(i), fort = i % 3 === 0 ? 1 : 0.5, v = [0, 0, 0, 0, 0], q = (0.50 + 0.85 * pres) * (fort + 0.5 * pres * (1 - fort));
      if (i === 0) v[FL] = 1.7; else if (a % 12 === 6) v[FL] = 1.0;
      else if (i < 0) { v[BL] = q * (1 - 0.25 * t); v[PE] = 0.10 * q; } else { v[PE] = q * (0.95 - 0.75 * t); v[RH] = q * (0.10 + 0.60 * t); }
      return { l: (0.0026 + 0.0030 * pres) * (0.8 + 0.4 * fort), v };
    }),
    encre: (n) => rang(n, (i, pres) => ({ l: 0.0028 + 0.0036 * pres, v: [0, 0, 0.8 + 1.1 * pres, 0, 0] })),
    calme: (n) => rang(n, (i, pres) => (i % 10 === 0 ? { l: 0.0044, v: [1.3, 0, 0, 0, 0] } : { l: 0.0030 + 0.0016 * pres, v: [0, 0, 0, 0.45 + 0.6 * pres, 0.05 + 0.1 * pres] }))
  };
  const RAFALE = 1.15;   // secondes entre deux bouffées

  function creer(hote, ctx) {
    const R = { vitesse: 74, viscosite: 0.16, rateau: 'duo', nombre: 52, debit: 'continu', forme: 'aile', depart: 'galet' };
    let main = null, Q = null, outil = 'main', choisi = null, chauffe = 0, elan = 5, ouvert = true;
    const passe = [];                                     // obstacles d'avant le geste (pour « annuler »)
    const U = () => R.vitesse * Q.unite;                  // cases par seconde
    const nuDe = (F) => U() * 1.93 * Math.max(...F.formes.filter((f) => f.genre !== 'aile' && f.genre !== 'plaque').map((f) => f.taille), 0.06 * F.m) / (26 / Math.max(0.02, R.viscosite));   // viscosité 0,16 : Reynolds ≈ 160

    function profil(F) {
      const liste = ouvert ? (RATEAUX[R.rateau] || RATEAUX.duo)(R.nombre) : [];
      F.poserRateau((t) => { const v = [0, 0, 0, 0, 0, 0, 0, 0]; for (const q of liste) { const d = Math.abs(t - q.y) / q.l; if (d < 1.6) { const g = Math.exp(-Math.pow(d, 4)); for (let i = 0; i < 5; i++) v[i] += q.v[i] * g; } } return v; });
    }
    const DEPARTS = {
      galet: { nom: 'Le galet', phrase: 'Un galet dans le courant, des tourbillons un à un.', rateau: 'duo', nombre: 52, visc: 0.16, formes: (m, k) => [{ genre: 'galet', x: (0.24 + 0.38 * k) * m, y: 0.492 * m, taille: 0.088 * k * m, angle: 0.5 }] },
      jumeaux: { nom: 'Les deux piliers', phrase: 'Deux sillages voisins. Écarte-les : ils se séparent.', rateau: 'encre', nombre: 56, visc: 0.2, formes: (m, k) => [0.5 - 0.14 * k, 0.5 + 0.14 * k].map((y) => ({ genre: 'cylindre', x: (0.24 + 0.36 * k) * m, y: y * m, taille: 0.062 * k * m })) },
      aile: { nom: 'L’aile', phrase: 'Tire le bout de l’aile pour l’incliner : le courant décroche.', rateau: 'duo', nombre: 64, visc: 0.09, formes: (m, k) => [{ genre: 'aile', x: (0.28 + 0.40 * k) * m, y: 0.5 * m, taille: 0.20 * k * m, angle: -0.34, minceur: 0.14 }] },
      calme: { nom: 'L’eau lente', phrase: 'Trop visqueux pour tourbillonner : tout se referme.', rateau: 'calme', nombre: 51, visc: 1.1, formes: (m, k) => [{ genre: 'galet', x: (0.24 + 0.38 * k) * m, y: 0.5 * m, taille: 0.09 * k * m, angle: 0.5 }] }
    };
    function regler(F, G, q) { Q = q; F.entree = U(); F.nu = nuDe(F); F.xRateau = 0.45; F.relire = Q.pas > 0.03 ? 4 : 8; F.jacobien = 0; F.ecart = 0; F.eponge = [0.90, 8, 0]; F.vmax = 6 * Math.max(40, U()); F.voile = 0.3; F.voileTemps = 0.16; ouvert = R.debit !== 'ferme'; profil(F); }
    function partir(F) {
      const d = DEPARTS[R.depart]; choisi = null; passe.length = 0;
      F.formes = d.formes(F.m, Math.min(1, F.n / F.m / 2.4)).map((f) => Object.assign({ vx: 0, vy: 0 }, f)); F.murs = []; F.polys = []; F.nu = nuDe(F); F.solides();
      /* départ : un sillage déjà établi (vitesses calculées par ce même solveur, gardées en petit), filets encore droits.
         Les premiers instants passent vite : les filets s'enroulent sous les yeux. Sinon, courant à peine dissymétrique. */
      const k = SI.departsSillage && SI.departsSillage[R.depart];
      if (k && R.vitesse > 0) F.poserVitesse({ l: k.l, h: k.h, max: k.max, v: NY.decoder(k.v) }, U());
      else F.partir('uniform float uU; vec2 vit(vec2 s){ return uU * vec2(1. + .04 * sin(6.2832 * s.y), .12 * sin(9. * s.x) * exp(-pow(abs((s.y - .5) * 6.), 2.))); }', null, { uU: U() });
      F.filer();
      chauffe = Math.round((k ? 1.12 : R.depart === 'calme' ? 1.7 : 1.9) * F.n / Math.max(20, U()) / Q.pas);
    }
    function chauffer(dt) { elan = dt > 0.024 ? Math.max(4, elan - 1) : Math.min(9, elan + 1); for (let i = Math.min(elan, chauffe); i > 0; i--, chauffe--) Q.un(Q.pas); }

    Q = SI.bassin.creer({
      hote, ctx, id: 'sillage', orientee: true, marge: [0.05, 0.09], cases: 62000, bords: [SI.fluide.ENTREE, SI.fluide.SORTIE, SI.fluide.PAROI, SI.fluide.PAROI], regler, partir,
      migre() { choisi = null; main = null; passe.length = 0; },
      vortEchelle: (F) => U() / F.m * 14,
      avancer(F, dt) {
        if (R.debit === 'bouffees') { const o = (F.temps % RAFALE) < RAFALE * 0.5; if (o !== ouvert) { ouvert = o; profil(F); } }
        if (main) {   // l'obstacle suit le doigt, à vitesse bornée : l'eau est vraiment poussée
          const f = main.f;
          if (main.tourne) { let d = main.but - f.angle; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); f.angle += Math.max(-3 * dt, Math.min(3 * dt, d)); f.vx = f.vy = 0; F.solides(); }
          else { const vm = 190 * Q.unite, dx = main.x - f.x, dy = main.y - f.y, d = Math.hypot(dx, dy), v = Math.min(vm, d / dt * 0.35), bouge = d > 0.05; if (!bouge && !f.vx && !f.vy) return; f.vx = bouge ? dx / d * v : 0; f.vy = bouge ? dy / d * v : 0; f.x += f.vx * dt; f.y += f.vy * dt; F.solides(); }
        }
      }
    });
    const F = () => Q.F;
    const long = (f) => f.genre === 'plaque' || f.genre === 'aile';
    /* distance d'un point à une forme, assez juste pour le doigt */
    const dist = (f, p) => { if (!long(f)) return Math.hypot(f.x - p[0], f.y - p[1]) - f.taille; const c = Math.cos(f.angle), s = Math.sin(f.angle), x = (p[0] - f.x) * c + (p[1] - f.y) * s, y = -(p[0] - f.x) * s + (p[1] - f.y) * c; return Math.hypot(Math.max(0, Math.abs(x) - f.taille), y) - f.taille * 0.12; };
    const saisir = (x, y) => { const p = Q.versCases(x, y), t = 26 * Q.parCase(); let b = null, bd = 1e9; for (const f of F().formes) { const d = dist(f, p); if (d < bd) { bd = d; b = f; } } return bd < t ? b : null; };
    const noter = () => { const f = F(); passe.push(JSON.stringify([f.formes, f.murs, f.polys])); if (passe.length > 24) passe.shift(); };
    const lacher = () => { if (main) { main.f.vx = main.f.vy = 0; F().solides(); main = null; } };
    let trait = null;
    /* le trait devient un mur ; s'il se referme, un galet dessiné */
    function finir() {
      const t = trait; trait = null; if (!t) return; const f = F(), a = t.pts[0], b = t.pts[t.pts.length - 1]; let per = 0; for (let i = 1; i < t.pts.length; i++) per += Math.hypot(t.pts[i][0] - t.pts[i - 1][0], t.pts[i][1] - t.pts[i - 1][1]);
      if (per > 14 * Q.unite && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(7 * Q.unite, 0.16 * per)) { f.murs.length = t.debut; if (f.polys.length < 8) f.polys.push(t.pts); }
      else if (t.pts.length === 1) f.murs.push([a[0], a[1], a[0] + 0.2, a[1]]);
      f.solides();
    }
    function gommer(p) {
      const f = F(), r = 7 * Q.unite, n = f.formes.length + f.murs.length + f.polys.length;
      f.formes = f.formes.filter((q) => dist(q, p) > r * 0.5);
      f.murs = f.murs.filter((s) => { const x = s[2] - s[0], y = s[3] - s[1], t = Math.max(0, Math.min(1, ((p[0] - s[0]) * x + (p[1] - s[1]) * y) / Math.max(1e-6, x * x + y * y))); return Math.hypot(p[0] - s[0] - x * t, p[1] - s[1] - y * t) > r; });
      f.polys = f.polys.filter((q) => { let d = false, pres = 1e9; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { pres = Math.min(pres, Math.hypot(q[i][0] - p[0], q[i][1] - p[1])); if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) d = !d; } return !d && pres > r; });
      if (f.formes.length + f.murs.length + f.polys.length !== n) f.solides();
    }
    const doigts = new Map();
    const borne = (p, T) => [Math.min(F().n * 0.86, Math.max(T + 6, p[0])), Math.min(F().m - T - 3, Math.max(T + 3, p[1]))];
    const gestes = SI.bassin.gestes(hote, Q, {
      debut(id, x, y) {
        const p = Q.versCases(x, y);
        if (outil === 'sonde') { Q.lacherSonde(p[0], p[1]); return; }
        ctx.emettre('geste');
        if (outil === 'dessiner') { noter(); trait = { id, pts: [p], debut: F().murs.length }; return; }
        if (outil === 'gomme') { noter(); gommer(p); doigts.set(id, p); return; }
        let f = saisir(x, y);
        if (!f && outil === 'poser') {
          if (F().formes.length >= 12) { ctx.toast('Douze obstacles au plus.'); return; }
          noter(); const k = Math.min(1, F().n / F().m / 2.4), T = { galet: 0.07, cylindre: 0.055, plaque: 0.13, aile: 0.17 }[R.forme] * k * F().m, q = borne(p, T * 0.6);
          f = { genre: R.forme, x: q[0], y: q[1], taille: T, angle: R.forme === 'plaque' ? 1.25 : R.forme === 'aile' ? -0.3 : 0.5, minceur: R.forme === 'aile' ? 0.14 : 0.09, vx: 0, vy: 0 }; F().formes.push(f); F().solides(); ctx.son && ctx.son.jouer && ctx.son.jouer('verre', { force: 0.4 });
        } else if (f) noter();
        if (!f) { doigts.set(id, p); return; }
        if (choisi !== f) { choisi = f; ctx.emettre('reglages'); }
        const c = Math.cos(f.angle), s = Math.sin(f.angle), u = (p[0] - f.x) * c + (p[1] - f.y) * s, bout = long(f) && Math.abs(u) > f.taille * 0.5;
        main = bout ? { id, f, tourne: true, sens: u > 0 ? 0 : Math.PI, but: f.angle } : { id, f, x: f.x, y: f.y, ox: f.x - p[0], oy: f.y - p[1] };
      },
      suite(id, x, y, dx, dy) {
        const p = Q.versCases(x, y), f = F();
        if (trait && trait.id === id) { const a = trait.pts[trait.pts.length - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > 1.6 * Q.unite && f.murs.length < 480) { trait.pts.push(p); f.murs.push([a[0], a[1], p[0], p[1]]); f.solides(); } return; }
        if (outil === 'gomme') { if (doigts.has(id)) gommer(p); return; }
        if (main && main.id === id) { if (main.tourne) main.but = Math.atan2(p[1] - main.f.y, p[0] - main.f.x) + main.sens; else [main.x, main.y] = borne([p[0] + main.ox, p[1] + main.oy], long(main.f) ? main.f.taille * 0.5 : main.f.taille); return; }
        const a = doigts.get(id); if (!a) return; Q.pousser(a, p, dx, dy, 7.2 * Q.unite); doigts.set(id, p);
      },
      fin(id) { if (trait && trait.id === id) finir(); if (main && main.id === id) lacher(); doigts.delete(id); ctx.emettre('action'); },
      annuler(id) { if (trait && trait.id === id) { F().murs.length = trait.debut; F().solides(); trait = null; } if (main && main.id === id) lacher(); doigts.delete(id); },
      long(x, y) { if (outil !== 'main') return; const f = saisir(x, y); ctx.expliquer && ctx.expliquer(f ? (long(f) ? 'Tire un bout pour l’incliner, le milieu pour la déplacer.' : 'Déplace-le : le courant doit le contourner, et le sillage le suit.') : 'Chaque filet part du même injecteur. Derrière l’obstacle, il s’enroule dans le tourbillon qui se détache.', x, y); }
    });

    const inst = Object.assign(Q.base(R, (c, v, f) => {
      if (c === 'vitesse' || c === 'viscosite') { f.entree = U(); f.vmax = 6 * Math.max(40, U()); f.nu = nuDe(f); f.solides(); }
      if (c === 'debit') ouvert = v !== 'ferme';
      if (c === 'rateau' || c === 'debit' || c === 'nombre') profil(f);
      if (c === 'orientation' && choisi) { choisi.angle = v * Math.PI / 180; f.solides(); }
      if (c === 'forme') { outil = 'poser'; ctx.emettre('reglages'); }
    }), {
      image(t, dt) {
        if (chauffe > 0 && F() && !Q.enPause() && Q.eveille()) { chauffer(dt); Q.dessiner(t); return; }
        const k = Q.avancer(dt); if (k && ctx.son && ctx.son.continu) ctx.son.continu('courant', { force: Math.min(1, R.vitesse / 110) * 0.4, hauteur: 0.4 });
        Q.dessiner(t);
      },
      reglages: () => [
        Q.regard(),
        { cle: 'rateau', nom: 'Encres', type: 'choix', valeur: R.rateau, options: [{ id: 'duo', nom: 'Deux couleurs' }, { id: 'encre', nom: 'Sépia seule' }, { id: 'calme', nom: 'Bleu et or' }], groupe: 'matiere' },
        { cle: 'debit', nom: 'Injecteurs', type: 'choix', valeur: R.debit, options: [{ id: 'continu', nom: 'Ouverts' }, { id: 'bouffees', nom: 'Par bouffées' }, { id: 'ferme', nom: 'Fermés' }], groupe: 'outil' },
        { cle: 'nombre', nom: 'Nombre de filets', type: 'curseur', min: 7, max: 90, pas: 1, valeur: R.nombre, groupe: 'outil' },
        { cle: 'forme', nom: 'Obstacle à poser', type: 'choix', valeur: R.forme, options: [{ id: 'galet', nom: 'Galet' }, { id: 'cylindre', nom: 'Pilier' }, { id: 'plaque', nom: 'Plaque' }, { id: 'aile', nom: 'Aile' }], groupe: 'outil' },
        ...(choisi && long(choisi) ? [{ cle: 'orientation', nom: 'Inclinaison de l’obstacle', type: 'curseur', min: -90, max: 90, pas: 1, valeur: Math.round(Math.atan(Math.tan(choisi.angle)) * 180 / Math.PI), unite: '°', groupe: 'outil' }] : []),
        { cle: 'vitesse', nom: 'Vitesse du courant', type: 'curseur', min: 0, max: 110, pas: 1, valeur: R.vitesse, unite: '', groupe: 'loi' },
        { cle: 'viscosite', nom: 'Viscosité', type: 'curseur', min: 0.05, max: 1.5, pas: 0.01, valeur: R.viscosite, unite: '', groupe: 'loi' }
      ],
      prereglages: () => Object.keys(DEPARTS).map((id) => ({ id, nom: DEPARTS[id].nom, phrase: DEPARTS[id].phrase })),
      appliquer(id) { const d = DEPARTS[id]; if (!d) return; Object.assign(R, { depart: id, rateau: d.rateau, viscosite: d.visc, nombre: d.nombre, debit: 'continu' }); outil = 'main'; Q.recommencer(); ctx.emettre('neuf'); },
      remettre() { inst.appliquer(R.depart); },
      annuler() { const e = passe.pop(); if (!e) return false; const f = F(), v = JSON.parse(e); f.formes = v[0]; f.murs = v[1]; f.polys = v[2]; f.formes.forEach((q) => { q.vx = q.vy = 0; }); choisi = null; main = null; f.solides(); Q.sale(); return true; },
      outils: () => [['main', 'Main', 'main'], ['poser', 'Poser', 'poser'], ['dessiner', 'Dessiner', 'dessiner'], ['gomme', 'Gomme', 'gomme'], ['sonde', 'Perle', 'perle']].map(([id, nom, i]) => ({ id, nom, icone: Q.icones[i], actif: outil === id })),
      outil(id) { outil = id; ctx.emettre('reglages'); },
      vivre(dt) { inst.preparer(); Q.vivre(dt); },
      titre: () => DEPARTS[R.depart].nom + ', allée de tourbillons',
      restaurer(e) { if (!e) return; if (e.r) Object.assign(R, e.r); Q.recommencer(); if (Q.restaurer(e)) { chauffe = 0; F().nu = nuDe(F()); } },
      preparer() { while (chauffe > 0) { Q.un(Q.pas); chauffe--; } },   // tout de suite (photos, spectacle)
      jouer: Q.jouer,
      detruire() { gestes.retirer(); Q.detruire(); }
    });
    return inst;
  }
  SI.bancs.sillage = { programmes: () => SI.bassin.programmes(false), toile: { alpha: false, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' }, id: 'sillage', nom: 'L’allée de tourbillons', phrase: 'Un galet dans le courant : les tourbillons naissent un à un.', creer };
})(window.SI);
