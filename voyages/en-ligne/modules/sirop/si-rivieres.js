/* La Lettre dans le sirop · deux rivières (instabilité de Kelvin-Helmholtz).
   Deux couches entrent côte à côte à des vitesses différentes. La frontière frémit à peine ; plus loin elle ondule, s'enroule,
   les volutes s'avalent deux à deux. D'amont en aval, l'écran montre tous les âges de l'instabilité à la fois
   (couche de mélange : Brown et Roshko 1974). La stratification (lourd dessous) la calme : au-delà d'un nombre de
   Richardson d'un quart, plus rien ne pousse (Miles et Howard 1961). */
(function (SI) {
  'use strict';
  const FL = 0;
  const teintes = {
    roseBleu: (t, k) => (t > 0 ? [0, k * (0.95 - 0.35 * t), 0, 0, k * 0.55 * t] : [0, 0, 0, k * (1 + 0.15 * t), k * 0.12 * -t]),
    sepia: (t, k) => (t > 0 ? [0, 0, k * 1.35, 0, 0] : [0, 0, k * 0.42, 0, 0]),
    aurore: (t, k) => (t > 0 ? [k * 1.15, k * 0.30 * t, 0, 0, 0] : [0, k * 0.12, 0, k * 0.35, k * (0.75 + 0.2 * t)])
  };
  function creer(hote, ctx) {
    const R = { cisaillement: 0.74, stratification: 0, viscosite: 0.16, fremissement: 0.6, encres: 'roseBleu', depart: 'volutes' };
    let Q = null, outil = 'main', chauffe = 0, elan = 5; const Uc = 62, EP = 0.0125;
    const dU = () => Uc * R.cisaillement * Q.unite;
    const profil = (F) => {
      const teinte = teintes[R.encres] || teintes.roseBleu;
      F.poserRateau((y) => {
        const t = (y - 0.5) * 2, a = Math.abs(t), i = Math.round(a / 0.034), d = Math.abs(a - i * 0.034) / 0.034, fort = i % 4 === 1 ? 1 : i % 2 ? 0.55 : 0.34;
        // une nappe pâle, des filets dedans, plus serrés et plus pleins vers la frontière ; un fil d'or (ou d'encre) sur la frontière même
        const pres = Math.exp(-a * a / 0.10), filet = Math.exp(-Math.pow(d / (0.15 + 0.09 * fort), 4)), k = 0.03 + 0.17 * pres + filet * fort * (0.40 + 0.95 * pres);
        const v = teinte(t, k), or = Math.exp(-Math.pow(a / 0.0125, 4)); for (let c = 0; c < 5; c++) v[c] *= 1 - or; if (R.encres === 'sepia') v[2] += 2 * or; else v[FL] += 1.8 * or;
        return v.concat([-0.5 * Math.tanh((y - 0.5) / EP), 0, 0]);
      });
    };
    function lois(F) {
      F.entree = Uc * Q.unite; F.ecart = dU(); F.limite = 0.5; F.epaisseur = EP; F.nu = (0.5 + 9 * R.viscosite) * Q.unite * Q.unite;
      // Richardson au centre : g Δρ (2 δ) / ΔU², avec Δρ = 1 et ΔU = 2 · écart
      const e = 2 * EP * F.m, U2 = 2 * Math.max(4 * Q.unite, dU()); F.pese = R.stratification > 0.001; F.gravite = [0, -R.stratification * U2 * U2 / e]; F.strates = [-0.5, 0.5, EP, 0]; F.eponge = [0.84, 9, 14 * Math.min(1, R.stratification * 5)]; F.solides();
    }
    function regler(F, G, q) { Q = q; F.xRateau = 0.45; F.relire = Q.pas > 0.03 ? 4 : 8; F.jacobien = 0;  F.voile = 0.38; F.voileTemps = 0.22; profil(F); lois(F); }
    const DEPARTS = {
      volutes: { nom: 'Les volutes', phrase: 'La frontière ondule, s’enroule, puis les volutes s’avalent.', r: { cisaillement: 0.74, stratification: 0, viscosite: 0.16, fremissement: 0.6, encres: 'roseBleu' } },
      calme: { nom: 'L’eau rangée', phrase: 'Lourde dessous, légère dessus : la frontière reste plane.', r: { cisaillement: 0.42, stratification: 0.42, viscosite: 0.35, fremissement: 0.12, encres: 'aurore' } },
      sepia: { nom: 'À l’encre brune', phrase: 'Le même mouvement, sans couleur.', r: { cisaillement: 0.76, stratification: 0.03, viscosite: 0.1, fremissement: 0.6, encres: 'sepia' } }
    };
    function partir(F) {
      F.formes = []; F.murs = []; F.polys = [];
      F.partir('uniform vec3 uP; vec2 vit(vec2 s){ return vec2(uP.x + uP.y * tanh((s.y - .5) / uP.z), uP.y * .05 * sin(s.x * 24.) * exp(-pow(abs((s.y - .5) / .05), 2.))); }', null, { uP: [F.entree, F.ecart, EP] });
      F.filer(); chauffe = Math.round(1.55 * F.n / F.entree / Q.pas);
    }
    Q = SI.bassin.creer({
      hote, ctx, id: 'rivieres', orientee: true, marge: [0.02, 0.10], cases: 66000, bords: [SI.fluide.ENTREE, SI.fluide.SORTIE, SI.fluide.PAROI, SI.fluide.PAROI], regler, partir,
      vortEchelle: (F) => 0.62 * dU() / (EP * F.m),
      avancer(F) {   // la frontière frémit à l'entrée : la longueur d'onde préférée (≈ 14 δ) et ses sous-harmoniques
        const f = Uc / (14 * EP * 160) * 6.2832, t = F.temps, A = 0.0042 * R.fremissement;
        F.limite = 0.5 + A * (Math.sin(f * t) + 0.75 * Math.sin(f * 0.5 * t + 1.1) + 0.55 * Math.sin(f * 0.23 * t + 2.6) + 0.4 * Math.sin(f * 1.37 * t)); F.entrer();
      }
    });
    const doigts = new Map();
    const gestes = SI.bassin.gestes(hote, Q, {
      debut(id, x, y) { const p = Q.versCases(x, y); if (outil === 'sonde') { Q.lacherSonde(p[0], p[1]); return; } ctx.emettre('geste'); doigts.set(id, p); },
      suite(id, x, y, dx, dy) { const a = doigts.get(id); if (!a) return; const p = Q.versCases(x, y); Q.pousser(a, p, dx, dy, 7 * Q.unite, 0.5); doigts.set(id, p); },
      fin(id, x, y, p) {
        const a = doigts.get(id); doigts.delete(id);
        if (a && p && !p.bouge) Q.F.doigts.push({ x0: a[0], y0: a[1], x1: a[0] + 0.1, y1: a[1], vx: Uc * Q.unite, vy: (a[1] > Q.F.m / 2 ? -1 : 1) * 70 * Q.unite, r: 6 * Q.unite, k: 0.8 });   // un toucher : une bosse sur la frontière
        ctx.emettre('action');
      },
      annuler(id) { doigts.delete(id); },
      long(x, y) { if (ctx.expliquer) ctx.expliquer(R.stratification > 0.25 ? 'L’eau du dessous est plus lourde : elle rappelle chaque vague à sa place. Baisse la stratification pour voir la frontière céder.' : 'La couche rapide tire la crête de chaque vague, la lente retient son creux : la vague s’enroule.', x, y); }
    });
    const chauffer = (dt) => { elan = dt > 0.024 ? Math.max(4, elan - 1) : Math.min(9, elan + 1); for (let i = Math.min(elan, chauffe); i > 0; i--, chauffe--) Q.un(Q.pas); };
    const inst = Object.assign(Q.base(R, (c, v, F) => { if (c === 'encres') profil(F); lois(F); }), {
      image(t, dt) {
        if (chauffe > 0 && Q.F && !Q.enPause() && Q.eveille()) { chauffer(dt); Q.dessiner(t); return; }
        const k = Q.avancer(dt); if (k && ctx.son && ctx.son.continu) ctx.son.continu('courant', { force: 0.15 + 0.3 * R.cisaillement, hauteur: 0.3 }); Q.dessiner(t);
      },
      reglages: () => [
        Q.regard(),
        { cle: 'encres', nom: 'Encres', type: 'choix', valeur: R.encres, options: [{ id: 'roseBleu', nom: 'Rose et bleu' }, { id: 'aurore', nom: 'Or et violet' }, { id: 'sepia', nom: 'Sépia' }], groupe: 'matiere' },
        { cle: 'cisaillement', nom: 'Écart de vitesse', type: 'curseur', min: 0, max: 0.85, pas: 0.01, valeur: R.cisaillement, groupe: 'loi' },
        { cle: 'stratification', nom: 'Eau lourde dessous', type: 'curseur', min: 0, max: 0.6, pas: 0.01, valeur: R.stratification, groupe: 'loi' },
        { cle: 'fremissement', nom: 'Frémissement à l’entrée', type: 'curseur', min: 0, max: 1, pas: 0.01, valeur: R.fremissement, groupe: 'loi' },
        { cle: 'viscosite', nom: 'Viscosité', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: R.viscosite, groupe: 'loi' }
      ],
      prereglages: () => Object.keys(DEPARTS).map((id) => ({ id, nom: DEPARTS[id].nom, phrase: DEPARTS[id].phrase })),
      appliquer(id) { if (!DEPARTS[id]) return; Object.assign(R, DEPARTS[id].r, { depart: id }); Q.recommencer(); ctx.emettre('neuf'); },
      remettre() { inst.appliquer(R.depart); },
      outils: () => [['main', 'Main', 'main'], ['sonde', 'Perle', 'perle']].map(([id, nom, i]) => ({ id, nom, icone: Q.icones[i], actif: outil === id })),
      outil(id) { outil = id; ctx.emettre('reglages'); },
      preparer() { while (chauffe > 0) { Q.un(Q.pas); chauffe--; } }, vivre(dt) { inst.preparer(); Q.vivre(dt); }, jouer: Q.jouer,
      titre: () => 'Deux rivières, ' + DEPARTS[R.depart].nom.toLowerCase(),
      restaurer(e) { if (!e) return; if (e.r) Object.assign(R, e.r); Q.recommencer(); if (Q.restaurer(e)) { chauffe = 0; lois(Q.F); } },
      detruire() { gestes.retirer(); Q.detruire(); }
    });
    return inst;
  }
  SI.bancs.rivieres = { programmes: () => SI.bassin.programmes(false), toile: { alpha: false, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' }, id: 'rivieres', nom: 'Les deux rivières', phrase: 'Deux courants glissent l’un sur l’autre : leur frontière s’enroule.', creer };
})(window.SI);
