/* Le Tisserand du chaos · la volière des trajectoires (banc `voliere`).
   Des centaines d'états indépendants suivent les équations du système choisi, en double précision ; chacun laisse le fil de son
   chemin. Ils naissent côte à côte, par rangs, comme une lisière de tissu : on voit la nappe s'étirer, se plier, se défaire.
   Un voile qui a assez vécu s'éteint, un autre naît ailleurs sur l'attracteur (le fil est coupé, jamais relié). */
(function (CH) {
  'use strict';
  const ORDRE = ['lorenz', 'rossler', 'aizawa', 'thomas', 'halvorsen', 'dadras', 'jetstream', 'newton'];
  const NMAX0 = 1120, RANG = 40, POINTS = 384, AVANCE = 2;

  function creer(hote, ctx) {
    const N = CH.noyau, toile = N.toile(hote, { budget: 1.7e6 }), gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    const NMAX = NMAX0, F = CH.fils.creer(gl, { fils: NMAX, points: POINTS });
    const G = { systeme: 'lorenz', vitesse: 1, matiere: 'soie', densite: 1, voyage: 'libre' };
    const R = CH.fils.regard(hote, ctx, { azimut: 0.6, elevation: 0.12, balance: 0.55, pris() { G.voyage = 'libre'; ctx.emettre('reglages'); } });
    let foyer = 0, vise = 0, S, p, L = 1, H = 1, dpr = 1, pause = false, actif = true, sim = 0, temps = 0, ombre = 1, al;
    const e = new Float64Array(NMAX * 3), VO = Math.ceil(NMAX / RANG), reserve = new Float64Array(VO * 3), mort = new Float64Array(VO);
    const x = [0, 0, 0], d1 = [0, 0, 0], d2 = [0, 0, 0], m = [0, 0, 0], LONG = POINTS - 6;
    const nb = () => Math.min(NMAX, Math.round(880 * G.densite)), J = CH.fils.juge(); let q = J.lire(ctx, 0);
    const suivi = { ici: [0, 0, 0], devant: [0, 0, 0], pret: false };

    function naitre(g, n) {
      // un rang de départs, tendu en travers du courant, au point où se trouve la trajectoire de réserve
      const r = reserve.subarray(g * 3, g * 3 + 3); x[0] = r[0]; x[1] = r[1]; x[2] = r[2];
      S.derivee(x, p, d1); const v = Math.hypot(...d1) || 1, h = 1e-3 * S.rayon / v;
      m[0] = x[0] + h * d1[0]; m[1] = x[1] + h * d1[1]; m[2] = x[2] + h * d1[2]; S.derivee(m, p, d2);
      let q = [d2[0] - d1[0], d2[1] - d1[1], d2[2] - d1[2]]; const s = (q[0] * d1[0] + q[1] * d1[1] + q[2] * d1[2]) / (v * v); q = q.map((c, i) => c - s * d1[i]);
      const l = Math.hypot(...q) || 1, large = S.rayon * (S.lisiere || 1) * (0.03 + 0.09 * al()), eclat = al();
      for (let k = 0; k < RANG; k++) {
        const i = g * RANG + k; if (i >= NMAX) break; const u = (k / (RANG - 1) - 0.5) * large;
        for (let c = 0; c < 3; c++) e[i * 3 + c] = r[c] + q[c] / l * u;
        F.couper(i); F.habiller(i, { naissance: n < 0 ? -1 : n + 0.8 * al(), eclat: 0.25 * eclat + 0.75 * al(), gros: 0.65 + 0.7 * al() });
      }
      mort[g] = n + LONG * (1.6 + 1.5 * al());
    }
    function pointer() {
      const c = S.couture;
      for (let g = 0; g < VO; g++) {
        x[0] = reserve[g * 3]; x[1] = reserve[g * 3 + 1]; x[2] = reserve[g * 3 + 2]; for (let k = 0; k < c; k++) S.pas(x, S.dt, p);
        if (!S.sain(x)) { x[0] = S.depart[0]; x[1] = S.depart[1]; x[2] = S.depart[2]; }
        reserve[g * 3] = x[0]; reserve[g * 3 + 1] = x[1]; reserve[g * 3 + 2] = x[2];
        if (sim >= mort[g]) naitre(g, sim);
      }
      const n = nb();
      for (let i = 0; i < n; i++) {
        const j = i * 3; x[0] = e[j]; x[1] = e[j + 1]; x[2] = e[j + 2]; for (let k = 0; k < c; k++) S.pas(x, S.dt, p);
        if (!S.sain(x)) { const g = (i / RANG) | 0; x[0] = reserve[g * 3]; x[1] = reserve[g * 3 + 1]; x[2] = reserve[g * 3 + 2]; F.couper(i); }
        e[j] = x[0]; e[j + 1] = x[1]; e[j + 2] = x[2];
        N.monde(S, x, m); F.ajouter(i, m[0], m[1], m[2], S.vitesse(x, p));
      }
      sim++;
    }
    const pasPoint = () => S.couture * S.dt, frac = () => Math.max(0, Math.min(1, temps / pasPoint() - (sim - 1 - AVANCE)));
    const chantier = N.chantier();
    function peupler() {
      al = N.alea(11); S = CH.systemes[G.systeme]; F.vider(); F.palette(S.soie); sim = 0; suivi.pret = false; chantier.lancer(tisser());
    }
    function* tisser() {
      for (const [k0, dep] of [S.depart, S.depart2 || S.depart].entries()) {
        const r = dep.slice(); for (let k = 0; k < 6000; k++) S.pas(r, S.dt, p);
        for (let g = k0; g < VO; g += 2) {
          const saut = 137 + 400 * al(); for (let k = 0; k < saut; k++) S.pas(r, S.dt, p);
          if (!S.sain(r)) for (let c = 0; c < 3; c++) r[c] = dep[c];
          for (let c = 0; c < 3; c++) reserve[g * 3 + c] = r[c];
          if (g % 8 < 2) yield;
        }
      }
      // on arrive dans une étoffe déjà tissée : les fils ont vécu un temps complet
      for (let g = 0; g < VO; g++) { naitre(g, -1); mort[g] = LONG * (0.25 + 2.3 * al()); }
      while (sim < LONG + AVANCE + 2) { pointer(); yield; } temps = (sim - 1 - AVANCE) * pasPoint(); suivi.pret = false; ombre = 1;
      R.nuage((i, o) => { const f = (i * 37) % nb(), k = (f * POINTS + (i * 101) % LONG) * 4, d = F.donnees; o[0] = d[k]; o[1] = d[k + 1]; o[2] = d[k + 2]; return true; });
    }
    function changer(id) { G.systeme = id; S = CH.systemes[id]; p = S.defauts(); peupler(); R.cadrer(S.vue); ombre = 1; G.voyage = 'libre'; }

    /* ── voyages : la caméra suit un vrai fil, de loin ou de tout près ── */
    const VOYAGES = {
      coeur(t, dt) {      // au fil : juste derrière la tête d'une trajectoire
        const a = F.tete(3, AVANCE + 34, frac(), [0, 0, 0]), b = F.tete(3, AVANCE + 6, frac(), [0, 0, 0]);
        if (!suivi.pret) { suivi.ici = a.slice(); suivi.devant = b.slice(); suivi.pret = true; }
        const k = 1 - Math.exp(-dt * 1.6), q = 1 - Math.exp(-dt * 2.4);
        for (let c = 0; c < 3; c++) { suivi.ici[c] += (a[c] * 1.06 - suivi.ici[c]) * k; suivi.devant[c] += (b[c] - suivi.devant[c]) * q; }
        const u = suivi.ici.map((c, i) => c - suivi.devant[i]), l = Math.hypot(...u) || 1, g = Math.max(l, 0.34);
        return { oeil: suivi.devant.map((c, i) => c + u[i] / l * g + (i === 1 ? 0.06 : 0)), cible: suivi.devant };
      },
      traversee(t) {      // une longue boucle qui entre dans l'étoffe et en ressort
        const w = t * 0.075, r = 0.95 + 0.72 * Math.cos(w * 1.7 + 2.2), az = w * 1.3 + 0.6, y = 0.42 * Math.sin(w * 1.1);
        return { oeil: [r * Math.sin(az), y, r * Math.cos(az)], cible: [0.32 * Math.sin(az + 2.1), 0.18 * Math.sin(w * 0.9 + 1), 0.32 * Math.cos(az + 2.1)] };
      }
    };
    changer('lorenz');

    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { N.vgl(gl).perdu = true; }, restaure() { N.vgl(gl).perdu = false; F.restaurer(); } }) : null;
    function echelle() { const t = toile.tailler(L, H, dpr, Math.sqrt(q.echelle)); F.taille(t.w, t.h); }
    let ech = 1;
    const retirer = ctx.qualite.ecouter(() => { ech = 0; });
    function options(cam) {
      const proche = Math.min(1, cam.distance / R.base), d = nb(), vus = d * q.part * q.long;
      return {
        matiere: G.matiere, apparait: 1 - ombre, avance: AVANCE, frac: frac(), foyer, long: Math.round((LONG - 4) * q.long), nb: d, part: q.part, tolerance: q.tolerance, memoire: !banc._.sansMemoire, rangs: RANG, plein: S.plein, rayon: 0.0013, ouverture: 0.004 + 0.007 * (1 - proche), plancher: 0.1,
        eclatTete: 1.3, tauTete: 9, front: 7, etale: 60, exposition: (1 - ombre) * 0.62 * (S.lumiere || 1) * Math.pow(880 / vus, 0.7) * (0.9 + 0.35 * (1 - proche)), halo: 0.05
      };
    }
    function mettreAuPoint(cam, dt) { if (vise-- <= 0 || !dt) { const f = F.viser(cam, LONG - 8, nb()); vise = 5; mettreAuPoint.but = f; if (!foyer || !dt) foyer = f; } foyer += (mettreAuPoint.but - foyer) * (1 - Math.exp(-dt * 3)); }
    const voyager = (id) => { G.voyage = id; suivi.pret = false; R.voyage(VOYAGES[id] || null); };
    const banc = {
      taille(l, h, d) { L = l; H = h; dpr = d || 1; R.taille(l, h); echelle(); },
      image(t, dt) {
        if (!actif) return; if (chantier.enCours && !chantier.avancer(14)) return;   // l'ancienne image reste à l'écran
        J.image(); q = J.lire(ctx, dt); if (q.echelle !== ech) { ech = q.echelle; echelle(); } ombre *= Math.exp(-dt * 2.2);
        if (!pause) { temps += dt * S.allure * G.vitesse; let n = 0; while ((sim - 1) * pasPoint() < temps + AVANCE * pasPoint() && n++ < 14) pointer(); if (n >= 14) temps = (sim - 1 - AVANCE) * pasPoint(); }
        const cam = R.camera(dt); mettreAuPoint(cam, dt); if (!this._.muet) F.dessiner(cam, Object.assign(options(cam), { t }));
      },
      pause(o) { pause = !!o; }, enPause: () => pause, recommencer() { peupler(); ombre = 1; ctx.emettre('neuf'); },
      regler(c, v) {
        if (c === 'systeme') changer(v); else if (c === 'voyage') voyager(v); else if (c === 'densite') { G.densite = v; peupler(); } else if (c === 'tourne') R.tourne = v ? 0.055 : 0;
        else if (c.startsWith('p_')) { const i = S.params.findIndex((q) => 'p_' + q.cle === c); if (i < 0) return; p[i] = +v; return; } else if (c in G) G[c] = v; else return;
        ctx.emettre('reglages');
      },
      reglages: () => [
        { cle: 'systeme', nom: 'Système', type: 'choix', options: ORDRE.map((id) => ({ id, nom: CH.systemes[id].nom })), valeur: G.systeme, groupe: 'matiere' },
        { cle: 'matiere', nom: 'Matière', type: 'choix', options: CH.fils.matieres, valeur: G.matiere, groupe: 'matiere' },
        { cle: 'voyage', nom: 'Voyage', type: 'choix', options: [{ id: 'libre', nom: 'À ma main' }, { id: 'traversee', nom: 'La traversée' }, { id: 'coeur', nom: 'Au bout d’un fil' }], valeur: G.voyage, groupe: 'matiere' },
        { cle: 'vitesse', nom: 'Vitesse du temps', type: 'curseur', min: 0, max: 4, pas: 0.05, valeur: G.vitesse, groupe: 'temps' },
        ...S.params.map((q, i) => ({ cle: 'p_' + q.cle, nom: q.nom, type: 'curseur', min: q.min, max: q.max, pas: q.pas, valeur: p[i], groupe: 'loi' })),
        { cle: 'densite', nom: 'Nombre de fils', type: 'curseur', min: 0.2, max: 1.2, pas: 0.1, valeur: G.densite, groupe: 'avance' },
        { cle: 'tourne', nom: 'La vue tourne lentement', type: 'bascule', valeur: R.tourne > 0, groupe: 'avance' }
      ],
      prereglages: () => ORDRE.map((id) => ({ id, nom: CH.systemes[id].nom, phrase: CH.systemes[id].phrase })),
      appliquer(id) { if (CH.systemes[id]) { changer(id); ctx.emettre('reglages'); ctx.emettre('neuf'); } },
      legende: () => ({ titre: S.nom, texte: S.phrase }),
      etat: () => ({ v: 1, banc: 'voliere', reglages: Object.assign({}, G), params: Array.from(p), vue: R.lire() }),
      restaurer(q) { if (!q) return; const g = q.reglages || {}; if (g.systeme) changer(g.systeme); Object.assign(G, g); if (q.params) { p = Float64Array.from(q.params); peupler(); } if (q.vue) R.poser(q.vue); if (G.voyage !== 'libre') voyager(G.voyage); ctx.emettre('reglages'); },
      actif(o) { actif = !!o; },
      photo(large) { chantier.finir(); const c0 = R.camera(0); return CH.fils.photo(toile.canvas, F, large, L, H, (cam) => F.dessiner(cam, Object.assign(options(cam), { t: 0 })), () => c0, echelle); },
      detruire() { retirer(); R.detruire(); garde && garde.detruire && garde.detruire(); F.detruire(); toile.canvas.remove(); },
      _: { regard: R, F, clair() { ombre = 0; }, systeme: () => S, avancer(s) { chantier.finir(); for (let k = 0; k < s * 60; k++) { temps += S.allure * G.vitesse / 60; while ((sim - 1) * pasPoint() < temps + AVANCE * pasPoint()) pointer(); } } }
    };
    return banc;
  }
  CH.bancs.voliere = { id: 'voliere', programmes: () => CH.fils.programmes(), nom: 'La volière des trajectoires', phrase: 'Huit systèmes d’équations, huit étoffes qui se tissent seules.', creer };
})(window.CH);
