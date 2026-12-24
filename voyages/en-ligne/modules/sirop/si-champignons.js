/* La Lettre dans le sirop · les champignons d'encre (instabilité de Rayleigh-Taylor).
   Deux cuves jumelles : mêmes encres, même frontière, même minuscule ondulation. Dans l'une, l'encre violette est plus lourde
   que l'eau : elle descend en doigts qui s'épanouissent. Dans l'autre, c'est l'eau du dessous qui est lourde : rien ne bouge,
   ou à peine. Un seul solveur calcule les deux, séparées par une vraie paroi : mêmes lois, mêmes pas, même grille. */
(function (SI) {
  'use strict';
  const DEPART = `
uniform vec2 uCl; uniform float uGraine, uAmp, uMono; uniform vec2 uSens;
void enc(vec2 s, out vec4 a, out vec4 b){
  /* (q : place dans sa cuve, k : laquelle) — la même formule pour les deux : seul le signe de la densité change */
  vec2 q = s, asp; float k;
  if (uCl.x < .5){ float l = .5 - .5 * uCl.y; k = step(.5, s.x); q.x = (s.x - k * (.5 + .5 * uCl.y)) / l; asp = vec2(uN.x * l / uN.y, 1.); }
  else { float l = .5 - .5 * uCl.y; k = step(s.y, .5); q.y = (s.y - (1. - k) * (.5 + .5 * uCl.y)) / l; asp = vec2(uN.x / (uN.y * l), 1.); }
  float x = q.x * asp.x, on = 0., w = 0.;
  for (int i = 0; i < 9; i++){ float f = 2.6 + 1.55 * float(i) + 1.3 * h21(vec2(float(i), uGraine)); on += sin(6.2832 * (f * x + h21(vec2(uGraine, float(i) + 3.)))) / sqrt(f); w += 1.; }
  float y = q.y - .54 - uAmp * on / w * 3., haut = smoothstep(-.0028, .0028, y);
  float bande = .5 + .5 * cos(6.2832 * y / .042), fin = pow(bande, 3.), tr = pow(abs(.5 + .5 * cos(6.2832 * y / .126)), 6.);
  float h = haut * (.20 + .34 * fin + .62 * exp(-y / .045)), bas = (1. - haut) * (.03 + .26 * pow(bande, 9.)), rose = smoothstep(.05, .34, y);
  a = vec4(.85 * bas, h * (.12 + .75 * rose + .25 * tr), 0., .10 * h * (1. - rose)); b = vec4(h * (1. - .72 * rose), 0., 0., 0.);
  if (uMono > .5){ a = vec4(0., 0., 1.5 * h + .5 * bas, 0.); b = vec4(0.); }
  b.y = (k < .5 ? uSens.x : uSens.y) * (haut - .5);
}`;
  function creer(hote, ctx) {
    const R = { contraste: 0.26, penche: 0, viscosite: 0.3, encres: 'violet', depart: 'jumelles', seul: true };
    let Q = null, outil = 'main', graine = 3, sens = 1, vers = 1, depuis = 0, tours = 0, chauffe = 0;
    const lois = (F) => { const g = 190 * R.contraste * Q.unite * sens, a = R.penche * Math.PI / 180; F.nu = (0.6 + 14 * R.viscosite) * Q.unite * Q.unite; F.gravite = [Math.sin(a) * g, -Math.cos(a) * g]; };
    const DEPARTS = {
      jumelles: { nom: 'Les cuves jumelles', phrase: 'Même encre, même frisson. Une seule fleurit.', sens: [1, -1], encres: 'violet', visc: 0.3 },
      encore: { nom: 'Deux fois le jardin', phrase: 'Les deux cuves sont instables : deux jardins cousins.', sens: [1, 1], encres: 'violet', visc: 0.18 },
      sepia: { nom: 'À l’encre brune', phrase: 'Les jumelles, sans couleur.', sens: [1, -1], encres: 'sepia', visc: 0.26 }
    };
    function regler(F, G, q) { Q = q; F.pese = true; F.relire = Q.pas > 0.03 ? 3 : 6; F.jacobien = 0; F.plein = true; F.coupe = Q.cloison; F.frein = 0.04; F.voile = 0.5; F.voileTemps = 0.5; lois(F); }
    function partir(F) {
      const c = Q.cloison, d = DEPARTS[R.depart]; sens = vers = 1; depuis = 0; tours = 0; lois(F);
      // la paroi entre les deux cuves, vraie pour le calcul ; l'image la remplace par le verre et l'intervalle
      const e = c[1] * (c[0] ? F.m : F.n) / 2, T = Math.max(F.n, F.m);
      F.formes = [{ genre: 'plaque', x: F.n / 2, y: F.m / 2, taille: T, angle: c[0] ? 0 : Math.PI / 2, minceur: e / T, vx: 0, vy: 0 }]; F.murs = []; F.polys = []; F.solides();
      F.partir('vec2 vit(vec2 s){ return vec2(0.); }', DEPART, { uCl: c, uGraine: graine, uAmp: 0.0105, uMono: R.encres === 'sepia' ? 1 : 0, uSens: d.sens });
      chauffe = Math.round(1.1 / Q.pas);
    }
    Q = SI.bassin.creer({
      hote, ctx, id: 'champignons', bac: true, cases: 56000, bords: [0, 0, 0, 0], adherent: true, regler, partir,
      cloison: (l, h) => (l > h * 1.05 ? [0, 40] : [1, 66]), vortEchelle: () => 8,
      avancer(F, dt) {
        depuis += dt;
        /* laissées seules, les cuves se retournent quand tout s'est calmé ; après trois retournements, une encre neuve */
        if (R.seul && depuis > 24 && !ctx.reduit) { depuis = 0; if (++tours > 3) { graine = (graine * 7 + 5) % 97; neuve = true; } else vers = -vers; }
        if (sens !== vers) { sens = vers > sens ? Math.min(vers, sens + dt * 1.6) : Math.max(vers, sens - dt * 1.6); lois(F); }
      }
    });
    let neuve = false;
    const doigts = new Map();
    const gestes = SI.bassin.gestes(hote, Q, {
      debut(id, x, y) { const p = Q.versCases(x, y); if (outil === 'sonde') { Q.lacherSonde(p[0], p[1]); return; } ctx.emettre('geste'); depuis = -20; doigts.set(id, p); },
      suite(id, x, y, dx, dy) { const a = doigts.get(id); if (!a) return; const p = Q.versCases(x, y); Q.pousser(a, p, dx, dy, 7 * Q.unite, 0.5); doigts.set(id, p); },
      fin(id, x, y, p) { const a = doigts.get(id); doigts.delete(id); if (a && p && !p.bouge) Q.F.doigts.push({ x0: a[0], y0: a[1], x1: a[0] + 0.1, y1: a[1], vx: 0, vy: -60 * Q.unite, r: 6 * Q.unite, k: 0.8 }); ctx.emettre('action'); },
      annuler(id) { doigts.delete(id); },
      long(x, y) { if (ctx.expliquer) ctx.expliquer('Les deux cuves ont la même encre et la même frontière. Dans l’une, le dessus est plus lourd que le dessous. Retourne-les pour échanger leurs rôles.', x, y); }
    });
    const inst = Object.assign(Q.base(R, (c, v, F) => { if (c === 'encres') Q.recommencer(); else lois(F); }), {
      image(t, dt) { if (neuve) { neuve = false; Q.recommencer(); } if (chauffe > 0 && Q.F && !Q.enPause()) for (let i = Math.min(8, chauffe); i > 0; i--, chauffe--) Q.un(Q.pas); if (!(chauffe > 0)) Q.avancer(dt); Q.dessiner(t); },
      reglages: () => [
        Q.regard(),
        { cle: 'encres', nom: 'Encres', type: 'choix', valeur: R.encres, options: [{ id: 'violet', nom: 'Violet et or' }, { id: 'sepia', nom: 'Sépia' }], groupe: 'matiere' },
        { cle: 'contraste', nom: 'Écart de densité', type: 'curseur', min: 0, max: 1.5, pas: 0.01, valeur: R.contraste, groupe: 'loi' },
        { cle: 'penche', nom: 'Pesanteur inclinée', type: 'curseur', min: -60, max: 60, pas: 1, valeur: R.penche, unite: '°', groupe: 'loi' },
        { cle: 'viscosite', nom: 'Viscosité', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: R.viscosite, groupe: 'loi' },
        { cle: 'seul', nom: 'Se retourne tout seul', type: 'bascule', valeur: R.seul, groupe: 'avance' }
      ],
      prereglages: () => Object.keys(DEPARTS).map((id) => ({ id, nom: DEPARTS[id].nom, phrase: DEPARTS[id].phrase })),
      appliquer(id) { const d = DEPARTS[id]; if (!d) return; Object.assign(R, { depart: id, encres: d.encres, viscosite: d.visc, penche: 0 }); Q.recommencer(); ctx.emettre('neuf'); },
      remettre() { inst.appliquer(R.depart); },
      outils: () => [['main', 'Main', 'main'], ['retourner', 'Retourner', 'retourner'], ['sonde', 'Perle', 'perle']].map(([id, nom, i]) => ({ id, nom, icone: Q.icones[i], actif: outil === id })),
      outil(id) { if (id === 'retourner') { Q.marquer(); vers = -vers; depuis = -20; ctx.emettre('action'); } else outil = id; ctx.emettre('reglages'); },
      preparer() { while (chauffe > 0) { Q.un(Q.pas); chauffe--; } }, vivre(dt) { inst.preparer(); Q.vivre(dt); }, jouer: Q.jouer,
      titre: () => 'Champignons d’encre, ' + DEPARTS[R.depart].nom.toLowerCase(),
      etat: () => Object.assign(Q.etat(), { r: Object.assign({}, R), graine, sens: vers, cloison: Q.cloison }),
      restaurer(e) {
        if (!e) return; if (e.r) Object.assign(R, e.r); if (e.graine) graine = e.graine; Q.recommencer();
        Q.adopter(e.grille, e.cloison);      // une planche prise écran tourné retrouve ses cuves telles qu'elles étaient
        const mur = Q.F.formes; if (Q.restaurer(e)) { chauffe = 0; Q.F.formes = mur; Q.F.solides(); sens = vers = e.sens || 1; lois(Q.F); }
      },
      detruire() { gestes.retirer(); Q.detruire(); }
    });
    return inst;
  }
  SI.bancs.champignons = { programmes: () => SI.bassin.programmes(true), toile: { alpha: false, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance' }, id: 'champignons', nom: 'Les champignons d’encre', phrase: 'Une encre lourde sur une eau légère : elle descend en champignons.', creer };
})(window.SI);
