/* La Lettre dans le sirop · l'aquarium des encres. Une goutte plus lourde que l'eau tombe, s'ouvre, s'enroule et se divise.
   Couleur et densité sont deux propriétés séparées : la densité est transportée à part (canal vert de c1). */
(function (SI) {
  'use strict';
  const NY = SI.noyau;
  /* compositions d'une goutte : cœur et robe (deux encres qui se feuillettent en s'enroulant) */
  const GOUTTES = {
    nuit: { coeur: [0, 0, 0.25, 1.2, 0.9], robe: [0, 0, 0, 1.15, 0.06], lourd: 1 },
    pivoine: { coeur: [0, 0.35, 0, 0, 1.7], robe: [0, 1.35, 0, 0, 0], lourd: 1 },
    seiche: { coeur: [0, 0, 2.3, 0, 0], robe: [0, 0, 1.2, 0, 0], lourd: 0.9 },
    or: { coeur: [1.8, 0.35, 0, 0, 0], robe: [1.7, 0, 0, 0, 0], lourd: 0.8 }
  };
  const PURES = [[1.9, 0, 0, 0, 0], [0, 1.7, 0, 0, 0], [0, 0, 1.9, 0, 0], [0, 0, 0, 1.8, 0], [0, 0, 0, 0, 1.8]];

  function creer(hote, ctx) {
    const R = { encre: 3, poids: 1, taille: 0.42, viscosite: 0.32, spontanees: true, depart: 'bouquet', gravite: 1, penche: 0 };
    let alea = NY.alea(7), prochaine = 1e9, filet = null, outil = 'goutte', numero = 0, Q = null, traines = [], attente = [], chauffe = 0;

    const eau = (F) => { const u = Q.unite, g = 150 * R.gravite * u; F.nu = (0.4 + 16 * R.viscosite) * u * u; F.gravite = [0, -g]; };
    /* une goutte : robe large, cœur plus petit, poussée vers le bas comme une goutte qui traverse la surface */
    function goutte(F, x, y, r, q, poids, elan) {
      const g = numero++ * 1.37, c = q.coeur, b = q.robe;
      const dif = c.map((v, i) => v - b[i]);
      F.verser(x, y, r * 1.75, [b[0] * .07, b[1] * .07, b[2] * .07, b[3] * .07, b[4] * .07, 0], 0.8, 0.1, g + 1);
      F.verser(x, y, r, [b[0], b[1], b[2], b[3], b[4], poids], 0.10, 0.09, g);
      F.verser(x + r * 0.06, y + r * 0.04, r * 0.66, [dif[0], dif[1], dif[2], dif[3], dif[4], 0], 0.16, 0.22, g + 2);
      if (elan && r > 6 * Q.unite) traines.push({ x, y: y + r * 0.3 * Math.sign(elan), r: r * 0.16, t: 0.9, q: b, p: poids });
      if (elan) F.doigts.push({ x0: x, y0: y, x1: x + 0.01, y1: y, vx: 0, vy: -elan * Q.unite, r: r * 1.05, k: 0.9 });
    }
    /* le bouquet : des encres lourdes tombent, une légère monte à leur rencontre, elles se croisent. t (s), x, y en part du bac */
    const BOUQUET = [
      { t: 0, x: 0.29, y: 0.88, r: 0.098, q: 'nuit', p: 1 }, { t: 0, x: 0.70, y: 0.80, r: 0.082, q: 'pivoine', p: 0.85 }, { t: 0, x: 0.50, y: 0.13, r: 0.088, q: 'or', p: -0.8 },
      { t: 2.3, x: 0.52, y: 0.92, r: 0.062, q: 'pivoine', p: 0.95 }, { t: 3.6, x: 0.80, y: 0.10, r: 0.060, q: 'or', p: -0.75 }, { t: 5.2, x: 0.20, y: 0.92, r: 0.056, q: 'nuit', p: 1.05 }
    ], LARGE = [{ t: 0.9, x: 0.10, y: 0.84, r: 0.082, q: 'pivoine', p: 0.9 }, { t: 1.5, x: 0.89, y: 0.88, r: 0.088, q: 'nuit', p: 0.95 }, { t: 0.7, x: 0.215, y: 0.12, r: 0.07, q: 'or', p: -0.8 }, { t: 1.2, x: 0.79, y: 0.13, r: 0.075, q: 'or', p: -0.75 }];
    const DEPARTS = {
      bouquet: { nom: 'Le bouquet', phrase: 'Bleu, rose et or se croisent : les lourdes tombent, la légère monte.' },
      goutte: { nom: 'Une seule goutte', phrase: 'Elle tombe, s’ouvre et fleurit.' },
      pluie: { nom: 'La pluie d’encres', phrase: 'Des gouttes de toutes les couleurs, une à une.' },
      seiche: { nom: 'La seiche', phrase: 'Une seule encre brune, en grand.' }
    };
    function regler(F, G, q) { Q = q; F.pese = true; F.relire = Q.pas > 0.03 ? 3 : 6; F.frein = 0.05; F.voile = 0.55; F.voileTemps = 0.6; eau(F); }
    function partir(F) {
      F.formes = []; F.murs = []; F.polys = []; F.solides(); alea = NY.alea(7); numero = 0; filet = null; traines = []; attente = [];
      // l'eau n'est jamais tout à fait immobile
      F.partir('float ps(vec2 s){ return vb(s * vec2(3., 3. * uN.y / uN.x) + 5.) + .5 * vb(s * vec2(7., 7. * uN.y / uN.x) + 11.); } vec2 vit(vec2 s){ vec2 e = vec2(.004, 0.); float b = smoothstep(0., .06, min(min(s.x, 1. - s.x), min(s.y, 1. - s.y))); return 5. * b * vec2(ps(s + e.yx) - ps(s - e.yx), -(ps(s + e.xy) - ps(s - e.xy))) / .008 * .06; }', null);
      const u = Math.min(F.n, F.m);
      if (R.depart === 'bouquet') { attente = BOUQUET.concat(F.n > F.m * 1.15 ? LARGE : []).map((b) => Object.assign({}, b)); servir(F, 0); prochaine = 15; chauffe = Math.round(0.75 / Q.pas); return; }
      if (R.depart === 'pluie') { goutte(F, F.n * 0.36, F.m * 0.9, u * 0.05, GOUTTES.pivoine, 0.9, 30); prochaine = 0.8; }
      else goutte(F, F.n * 0.5, F.m * 0.89, u * 0.115, R.depart === 'seiche' ? GOUTTES.seiche : GOUTTES.nuit, 1, 30);
      if (R.depart !== 'pluie') prochaine = 14;
      chauffe = Math.round(0.57 / Q.pas);   // la goutte vient de traverser la surface
    }
    function servir(F, t) {
      const u = Math.min(F.n, F.m);
      attente = attente.filter((b) => { if (b.t > t) return true; goutte(F, F.n * b.x, F.m * b.y, u * b.r, GOUTTES[b.q], b.p, b.p > 0 ? 30 : -26); return false; });
    }
    Q = SI.bassin.creer({
      hote, ctx, id: 'aquarium', bac: true, cases: 62000, bords: [0, 0, 0, 0], adherent: true, regler, partir,
      migre() { traines = []; filet = null; doigts.clear(); },
      vortEchelle: () => 9,
      avancer(F, dt) {
        F.fane = R.spontanees ? 80 : 0;   // les vieilles encres pâlissent : l'eau reste claire pour les suivantes
        const u = Math.min(F.n, F.m);
        if (attente.length) servir(F, F.temps);
        if (filet) F.verser(filet.x, filet.y, u * 0.012, PURES[R.encre].map((v) => v * filet.debit * 9 * dt).concat([R.poids * filet.debit * 9 * dt]), 0.5, 0, 0);
        // la queue de la goutte : un fil qui s'amincit
        for (const q of traines) { q.t -= dt; const f = Math.max(0, q.t / 0.9); F.verser(q.x + Math.sin(q.t * 9) * q.r * 0.6, q.y, q.r * (0.5 + 0.5 * f), q.q.map((v) => v * 7 * dt).concat([q.p * 5 * dt]), 0.6, 0, 0); }
        traines = traines.filter((q) => q.t > 0);
        if (R.spontanees && F.temps > prochaine) {
          const cles = Object.keys(GOUTTES), q = GOUTTES[cles[Math.floor(alea() * cles.length)]];
          goutte(F, F.n * (0.18 + 0.64 * alea()), F.m * (0.88 + 0.06 * alea()), u * (0.03 + 0.045 * alea()), q, q.lourd * (0.6 + 0.6 * alea()), 24);
          prochaine = F.temps + (R.depart === 'pluie' ? 1.6 + 2.4 * alea() : 5 + 5 * alea());
        }
      }
    });
    const doigts = new Map();
    const G = SI.bassin.gestes(hote, Q, {
      debut(id, x, y) {
        const F = Q.F, p = Q.versCases(x, y), u = Math.min(F.n, F.m);
        if (outil === 'sonde') { Q.lacherSonde(p[0], p[1]); return; }
        ctx.emettre('geste'); prochaine = Math.max(prochaine, F.temps + 9);
        if (outil === 'goutte') { const q = PURES[R.encre]; goutte(F, p[0], p[1], u * (0.02 + 0.09 * R.taille), { coeur: q.map((v) => v * 1.15), robe: q.map((v) => v * 0.8) }, R.poids, 0); ctx.son && ctx.son.jouer && ctx.son.jouer('goutte', { force: R.taille, pan: x / hote.clientWidth * 2 - 1, hauteur: 1 - R.taille }); }
        else if (outil === 'filet') filet = { id, x: p[0], y: p[1], debit: 1 };
        doigts.set(id, p);
      },
      suite(id, x, y, dx, dy) {
        const F = Q.F, p = Q.versCases(x, y), a = doigts.get(id); if (!a) return; const v = Q.vecteur(dx, dy);
        if (outil === 'filet') { if (filet) { filet.x = p[0]; filet.y = p[1]; } }
        else Q.pousser(a, p, dx, dy, 8 * Q.unite, 0.6);
        doigts.set(id, p);
      },
      fin(id) { if (filet && filet.id === id) filet = null; doigts.delete(id); ctx.emettre('action'); },
      annuler(id) { if (filet && filet.id === id) filet = null; doigts.delete(id); }
    });
    const inst = Object.assign(Q.base(R, (c, v, F) => { eau(F); if (c === 'encre' && outil !== 'filet') { outil = 'goutte'; ctx.emettre('reglages'); } }), {
      image(t, dt) { if (chauffe > 0 && Q.F && !Q.enPause()) for (let i = Math.min(8, chauffe); i > 0; i--, chauffe--) Q.un(Q.pas); if (!(chauffe > 0)) Q.avancer(dt); Q.dessiner(t); },
      reglages: () => [
        Q.regard(),
        { cle: 'encre', nom: 'Encre', type: 'choix', valeur: R.encre, options: NY.ENCRES.map((e, i) => ({ id: i, nom: e.nom })), groupe: 'outil' },
        { cle: 'taille', nom: 'Taille de la goutte', type: 'curseur', min: 0, max: 1, pas: 0.01, valeur: R.taille, groupe: 'outil' },
        { cle: 'poids', nom: 'Poids de l’encre', type: 'curseur', min: -1, max: 2, pas: 0.05, valeur: R.poids, groupe: 'outil' },
        { cle: 'spontanees', nom: 'Gouttes spontanées', type: 'bascule', valeur: R.spontanees, groupe: 'outil' },
        { cle: 'viscosite', nom: 'Viscosité', type: 'curseur', min: 0, max: 3, pas: 0.05, valeur: R.viscosite, groupe: 'loi' },
        { cle: 'gravite', nom: 'Pesanteur', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: R.gravite, groupe: 'loi' }
      ],
      outils: () => [['remuer', 'Remuer', 'remuer'], ['goutte', 'Goutte', 'goutte'], ['filet', 'Filet', 'filet'], ['sonde', 'Perle', 'perle']].map(([id, nom, i]) => ({ id, nom, icone: Q.icones[i], actif: outil === id })),
      outil(id) { outil = id; ctx.emettre('reglages'); },
      prereglages: () => Object.keys(DEPARTS).map((id) => ({ id, nom: DEPARTS[id].nom, phrase: DEPARTS[id].phrase })),
      appliquer(id) { if (!DEPARTS[id]) return; R.depart = id; Q.recommencer(); ctx.emettre('neuf'); },
      preparer() { while (chauffe > 0) { Q.un(Q.pas); chauffe--; } }, vivre(dt) { inst.preparer(); Q.vivre(dt); },
      remettre() { inst.appliquer(R.depart); },
      titre: () => 'Aquarium des encres, ' + DEPARTS[R.depart].nom.toLowerCase(),
      jouer(a) {
        const F = Q.F; if (!F || !a) return; const x = a.x * F.n, y = (1 - a.y) * F.m, u = Math.min(F.n, F.m);
        if (a.type === 'goutte') { const q = PURES[a.encre || 0]; goutte(F, x, y, u * (0.02 + 0.09 * (a.taille == null ? 0.4 : a.taille)), { coeur: q.map((v) => v * 1.15), robe: q.map((v) => v * 0.8) }, a.densite == null ? 1 : a.densite, 20); }
        else if (a.type === 'filet') { R.encre = a.encre == null ? R.encre : a.encre; filet = a.debit ? { x, y, debit: a.debit } : null; }
        else Q.jouer(a);
      },
      etat: () => Object.assign(Q.etat(), { r: Object.assign({}, R), attente }),
      restaurer(e) { if (!e) return; if (e.r) Object.assign(R, e.r); Q.recommencer(); Q.adopter(e.grille); if (Q.restaurer(e)) { chauffe = 0; traines = []; attente = (e.attente || []).map((b) => Object.assign({}, b)); eau(Q.F); prochaine = Q.F.temps + 6; } },
      detruire() { G.retirer(); Q.detruire(); }
    });
    return inst;
  }
  SI.bancs.aquarium = { programmes: () => SI.bassin.programmes(true), toile: { alpha: false, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' }, id: 'aquarium', nom: 'L’aquarium des encres', phrase: 'Une goutte plus lourde que l’eau tombe et fleurit.', creer };
})(window.SI);
