/* L'Auberge · le masque dans la niche. Un moulage de plâtre : une seule surface, bombée d'un côté, creuse de l'autre.
   On te montre d'abord le creux. Le masque ne bouge que si tu le retournes, et tu le vois tourner. */
(function (AU) {
  'use strict';
  const m3 = AU.m3, V = m3.V, X = m3.X;
  const R = 0.43, ZS = 0.62, K = 1.62, ZM = 0.50, YM = -0.05;     // rayon de la niche, naissance de la voûte, échelle du masque, son centre
  m3.matiere('papier3', { couche: 'papier', teinte: [0.60, 0.72, 1.9], rug: 0.72, relief: 0.003, taille: 0.95 });
  m3.matiere('stuc', { couche: 'platre', teinte: [0.52, 0.62, 0.70], rug: 0.8, relief: 0.001, taille: 0.7 });
  m3.matiere('moulage', { couche: 'platre', teinte: [0.95, 0.90, 0.82], rug: 0.72, relief: 0.0008, taille: 0.4 });
  const LUM = { dessous: 'Bougies en bas', dessus: 'Lampe en haut', cote: 'Lampe de côté' };

  function batir(B) {
    const F = m3.F, fl = [], g = { grain: 0.02, sub: 0.2 }, PI = Math.PI;
    B.pas(0.05);
    /* fond de niche : demi-cylindre et coquille cannelée */
    B.mat('stuc'); const cotes = (a, t) => 1 - 0.065 * t * Math.pow(Math.abs(Math.sin(a * 6.5)), 0.8);
    B.grille(84, 34, (i, j) => { const a = i / 84 * PI, c = Math.cos(a), s = Math.sin(a), z = ZS * j / 34; return { p: [-R * c, R * s, z], n: [c, -s, 0], u: a * R, v: z }; });
    B.grille(156, 40, (i, j) => { const f = (ii, jj) => { const a = ii / 156 * PI, b = jj / 40 * PI / 2, r = R * cotes(a, Math.sin(b * 0.999) * Math.min(1, 2.2 * Math.cos(b) + 0.1)); return [-r * Math.cos(a) * Math.cos(b), r * Math.sin(a) * Math.cos(b), ZS + r * Math.sin(b)]; }; const q = f(i, j), n = V.norm(V.cx(V.sub(f(i + 0.4, j), f(i - 0.4, j)), V.sub(f(i, Math.min(40, j + 0.4)), f(i, j - 0.4)))), w = [-q[0], -q[1], ZS - q[2]]; return { p: q, n: V.dot(n, w) < 0 ? V.mul(n, -1) : n, u: i / 156 * PI * R, v: q[2] }; });
    B.mat('noyer').grille(40, 6, (i, j) => { const a = i / 40 * PI, r = R * j / 6; return { p: [-r * Math.cos(a), r * Math.sin(a), 0], n: [0, 0, 1], u: r * Math.sin(a), v: -r * Math.cos(a) }; });
    /* mur : papier peint, écoinçons de l'arc */
    const L = 1.7, Z0 = -1.1, Z1 = 2.1, bx = R + 0.02, bz = ZS + R + 0.02;
    B.mat('papier3').mur([-L, 0, 0], [1, 0, 0], [0, 0, 1], 2 * L, Z1, [[L - bx, L + bx, -1, bz]], Object.assign({ v: 0.3 }, g));
    B.grille(64, 5, (i, j) => { const a = i / 64 * PI, c = -Math.cos(a), s = Math.sin(a), A = [R * c, ZS + R * s], k = Math.min(bx / Math.max(1e-6, Math.abs(c)), (bz - ZS) / Math.max(1e-6, s)), E = [k * c, ZS + k * s], t = j / 5, x = A[0] + (E[0] - A[0]) * t, z = A[1] + (E[1] - A[1]) * t; return { p: [x, 0, z], n: [0, -1, 0], u: x + L, v: z + 0.3 }; });
    for (const s of [-1, 1]) B.quad([s < 0 ? -bx : R, 0, 0], [s < 0 ? -R : bx, 0, 0], [s < 0 ? -R : bx, 0, ZS], [s < 0 ? -bx : R, 0, ZS]);
    /* arc mouluré de bois doré, pilastres */
    const ch = [[-R, 0, 0], [-R, 0, ZS]]; for (let i = 1; i < 40; i++) { const a = PI - i / 40 * PI; ch.push([R * Math.cos(a), 0, ZS + R * Math.sin(a)]); } ch.push([R, 0, ZS], [R, 0, 0]);
    B.mat('noyer').moulure([[0, 0.004], [0.026, 0.004], [0.030, -0.004, 1], [0.030, -0.018], [0.022, -0.022, 1], [0.022, -0.042], [0.034, -0.05, 1], [0.040, -0.062, 1], [0.036, -0.074], [0, -0.08]], ch, [0, -1, 0]);
    B.mat('or').moulure([[0.021, -0.022], [0.027, -0.027, 1], [0.028, -0.032, 1], [0.027, -0.037, 1], [0.021, -0.042]], ch, [0, -1, 0]);
    B.mat('or'); for (let i = 0; i <= 46; i++) { const t = i / 46, a = PI * (1 - t); B.avec(X.pos((R + 0.032) * Math.cos(a), -0.027, ZS + (R + 0.032) * Math.sin(a)), () => B.tour([[0, -0.0075], [0.0055, -0.005], [0.0075, 0], [0.0055, 0.005], [0, 0.0075]], 8)); }
    /* clef d'arc */
    B.avec(X.pos(0, 0, ZS + R + 0.035), () => { B.mat('noyer'); B.quad([-0.045, -0.05, -0.05], [0.045, -0.05, -0.05], [0.062, -0.06, 0.075], [-0.062, -0.06, 0.075], 1); B.quad([-0.062, 0, 0.075], [-0.045, 0, -0.05], [-0.045, -0.05, -0.05], [-0.062, -0.06, 0.075]); B.quad([0.045, 0, -0.05], [0.062, 0, 0.075], [0.062, -0.06, 0.075], [0.045, -0.05, -0.05]); B.boite(-0.07, 0.07, -0.068, 0, 0.075, 0.09, { fil: 'x' }); });
    /* tablette, marche basse aux bougies, lambris dessous */
    B.mat('noyer').boite(-0.82, 0.82, -0.14, 0.02, -0.045, 0, { fil: 'x' }); B.moulure([[0, -0.05], [0.02, -0.04, 1], [0.045, -0.02, 1], [0.05, 0], [0, 0]], [[0.80, -0.06, -0.045], [-0.80, -0.06, -0.045]], [0, -1, 0]);
    B.boite(-1.0, 1.0, -0.66, 0, -0.32, -0.28, { fil: 'x' }); B.boite(-0.97, 0.97, -0.63, 0, -0.36, -0.32, { fil: 'x' }); B.boite(-0.9, 0.9, -0.05, 0, -0.28, -0.045, { fil: 'x', sans: 'fhb' }); F.cadre(B, -0.8, 0.8, -0.235, -0.09, -0.05);
    B.mat('chene').plaque([-L, 0, Z0], [2 * L, 0, 0], [0, 0, -Z0], g); for (let k = 0; k < 5; k++) F.cadre(B, -L + 0.06 + k * 0.68, -L + 0.62 + k * 0.68, -0.95, -0.42, 0);
    B.mat('chene').moulure(F.profils.cimaise, [[L, 0, 0], [0.82, 0, 0]], [0, -1, 0]); B.moulure(F.profils.cimaise, [[-0.82, 0, 0], [-L, 0, 0]], [0, -1, 0]);
    /* la salle, derrière nous : juste de quoi renvoyer un peu de lumière */
    const sa = { grain: 0.06, sub: 0.6, sansOmbre: 1 }; for (const [m, w] of [[X.repere([-L, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), [-4, 0]], [X.repere([L, 0, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1]), [0, 4]], [X.repere([0, -4, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1]), [-L, L]]]) B.avec(m, () => {
      const [a, b] = w, lg = b - a; B.mat('chene').plaque([a, 0, Z0], [lg, 0, 0], [0, 0, -Z0], sa); B.mat('papier3').plaque([a, 0, 0], [lg, 0, 0], [0, 0, Z1], Object.assign({ v: 0.3 }, sa)); B.ombre(0); B.mat('chene').moulure(F.profils.cimaise, [[b, 0, 0], [a, 0, 0]], [0, -1, 0]); B.moulure(F.profils.plinthe, [[b, 0, Z0], [a, 0, Z0]], [0, -1, 0]); const n = Math.round(lg / 0.66), pw = lg / n; for (let k = 0; k < n; k++) F.cadre(B, a + k * pw + 0.06, a + (k + 1) * pw - 0.06, -0.86, -0.14, 0); B.ombre(1);
    });
    for (const s of [-1, 1]) B.avec(s < 0 ? X.repere([-L, -0.95, 0.72], [0, 1, 0], [-1, 0, 0], [0, 0, 1]) : X.repere([L, -0.95, 0.72], [0, -1, 0], [1, 0, 0], [0, 0, 1]), () => { F.cadreDore(B, 0.27, 0.35, 0.09, 0.04, { pas: 0.014, nt: 16, feuille: 0.09, ombre: 0 }); B.mat('vitre'); B.quad([-0.28, -0.006, -0.36], [0.28, -0.006, -0.36], [0.28, -0.006, 0.36], [-0.28, -0.006, 0.36]); });
    B.mat('platre').teinte(0.8, 0.68, 0.55).plaque([-L, 0, Z1], [2 * L, 0, 0], [0, -4, 0], sa); B.teinte(); B.mat('parquet').plaque([-L, -4, Z0], [2 * L, 0, 0], [0, 4, 0], sa);
    /* le pied tournant et le masque (objet 1) */
    B.objet(1); B.mat('laiton'); B.tour([[0.115, 0], [0.12, 0.008], [0.112, 0.018], [0.10, 0.02, 0], [0.05, 0.026], [0.02, 0.036], [0.013, 0.05], [0.018, 0.06], [0.011, 0.07], [0.011, 0.13]], 32);
    for (const s of [-1, 1]) B.tube(Array.from({ length: 18 }, (_, i) => { const a = -PI / 2 + s * i / 17 * 0.62; return [0.279 * Math.cos(a), 0.004, ZM + 0.357 * Math.sin(a)]; }), (t) => 0.0085 - 0.003 * t, 8);
    const mq = m3.masque(); B.mat('moulage'); B.avec(X.repere([0, 0.035, ZM], [K, 0, 0], [0, K, 0], [0, 0, K]), () => B.poser(mq)); B.objet(0);
    /* bougies, sur la marche basse */
    B.pas(0.05); const bz2 = []; for (const [x, y, h] of [[-0.25, -0.38, 0.10], [-0.35, -0.29, 0.16], [0.31, -0.35, 0.12]]) { B.objet(2 + bz2.length); B.avec(X.pos(x, y, -0.28), () => { B.mat('laiton').tour([[0.046, 0], [0.05, 0.005], [0.044, 0.01], [0.022, 0.006], [0.018, 0.018], [0.0155, 0.02, 0]], 22); B.avec(X.pos(0, 0, 0.006), () => bz2.push(F.bougie(B, h, fl, x < 0 ? 0 : 1, { r: 0.0145, fl: 0.06 }))); }); } B.objet(0);
    return { flammes: fl, bougies: bz2, boite: [[-L, -4, Z0], [L, 0.1, Z1]], centre: [0, -0.7, 0.35], echelle: 0.5, loin: 7, rebonds: [100, 50], expo: 1.3, eMoy: 1.4, mobile: true, amesN: 0, lumieres: [] };
  }

  AU.bancs.masque = {
    id: 'masque', nom: 'Le masque', phrase: 'Un visage de plâtre te suit des yeux.',
    creer(hote, ctx) {
      let S = null, sc = null, glisse = [0, 0, 0], tenue = -1, vue = 'face', angle = Math.PI, tourne = null, lum = 'dessous', doux = !!ctx.reduit, revele = false, bal = null, fin = 0;
      const M = m3.moteur(hote, ctx, { id: 'masque', figures: ['masque'], batir(B) { sc = batir(B); sc.placer = placer; eclairer(); return sc; } });
      function eclairer() {
        const CB = [1, 0.68, 0.40], b = sc.bougies.map((p, i) => V.add(p, [glisse[i], 0, 0])), L = [], k = lum === 'dessous' ? 1 : 0;
        if (k) L.push({ pts: [b[0], b[1]], couleur: CB.map((c) => c * 0.40), groupe: 0, n: 40, rayon: [0.06, 0.05] }, { pts: [b[2]], couleur: CB.map((c) => c * 0.28), groupe: 1, n: 28, rayon: [0.06, 0.05] });
        else L.push({ pts: [lum === 'dessus' ? [-0.25, -1.1, 1.75] : [-1.45, -0.75, 0.55]], couleur: CB.map((c) => c * 2.6), groupe: 0, n: 48, rayon: [0.09, 0.09], axe: [0, 1, 0] });
        /* clarté diffuse de la salle */
        L.push({ genre: 'rect', o: [-0.7, -2.6, -0.05], eu: [0, 0, 1.1], ev: [1.4, 0, 0], couleur: [2.9, 2.6, 2.35], groupe: 2, n: 24 });
        sc.flammes.forEach((f) => { f.eteinte = !k; }); sc.lumieres = L;
      }
      function placer() { S = M.S; if (!S) return; S.matrices.set(X.tourZ(angle, [0, YM, 0]), 16); for (let i = 0; i < 3; i++) { S.matrices.set(X.pos(glisse[i], 0, 0), (2 + i) * 16); sc.flammes[i].p = V.add(sc.bougies[i], [glisse[i], 0, 0]); } }
      const VUES = { face: { oeil: [0, -2.25, ZM + 0.02], cible: [0, 0, 0.29], tx: 0.235, ty: 0.345, droit: 1 }, profil: { oeil: [-1.72, -0.42, ZM + 0.1], cible: [0, YM - 0.02, ZM + 0.02], tx: 0.21, ty: 0.26 } };
      const RG = m3.regard(M, { bornes: { dist: [0.8, 2.9], haut: [-0.55, 0.75], tour: [-1.5, 1.5] } }); RG.poser(VUES.face);
      const G = m3.gestes(hote, { debut() { bal = undefined; },
        /* prendre une bougie : la lumière bouge pour de vrai, et le visage creux semble éclairé à l'envers */
        saisir(x, y) { if (lum !== 'dessous' || RG.enVol() || !S) return false; tenue = -1; let m = 44; sc.bougies.forEach((p, i) => { const e = M.ecran(V.add(p, [glisse[i], 0, -0.03])); if (e && Math.hypot(e.x - x, e.y - y) < m) { m = Math.hypot(e.x - x, e.y - y); tenue = i; } }); return tenue >= 0; },
        tirer(x, y) { const r = M.rayon(x, y), p = sc.bougies[tenue], k = (p[1] - r.o[1]) / r.d[1]; if (!(k > 0)) return; glisse[tenue] = Math.max(-0.8, Math.min(0.8, r.o[0] + r.d[0] * k)) - p[0]; eclairer(); if (M.cuite) M.cuite.sources(sc.lumieres); rl(6); },
        lacher() { rl(48); tenue = -1; }, glisser(dx, dy) { if (!RG.enVol()) { RG.tourner(-dx * 0.0045, dy * 0.004); if (vue !== 'libre') { vue = 'libre'; CQ.montrer(false); ctx.emettre('reglages'); } } }, pincer(k) { RG.tourner(0, 0, 1 / k); }, toucher() { inst.agir('tourner'); } });
      /* coupe : le vrai profil du moulage, lu dans son maillage */
      const CQ = m3.calque(hote, M, (c, E) => {
        const q = m3.masque(), m = S.matrices.subarray(16, 32), P = (x, y, z) => X.point(m, [x * K, y * K + 0.035, z * K + ZM]), pts = []; let mx = 0, km = 0;
        for (let j = q.NR; j >= 0; j--) { const k = j * q.NA; pts.push([-q.H[k], q.XZ[k * 2 + 1]]); } for (let j = 1; j <= q.NR; j++) { const k = j * q.NA + q.NA / 2; pts.push([-q.H[k], q.XZ[k * 2 + 1]]); }
        pts.forEach((p, i) => { if (-p[0] > mx) { mx = -p[0]; km = i; } });
        const tr = (st, w) => { c.strokeStyle = st; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => { const e = E(P(0, p[0], p[1])); if (e) i ? c.lineTo(e.x, e.y) : c.moveTo(e.x, e.y); }); c.stroke(); }; tr('rgba(20,10,5,.65)', 5); tr('#ffd27a', 2);
        const a = E(P(0, 0, pts[km][1])), b = E(P(0, -mx, pts[km][1])); c.setLineDash([5, 4]); c.strokeStyle = '#ffd27a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.setLineDash([]);
        m3.etiquette(c, (Math.cos(angle) < 0 ? 'nez en creux : ' : 'nez en bosse : ') + (mx * K * 100).toFixed(1).replace('.', ',') + ' cm', (a.x + b.x) / 2, Math.max(a.y, b.y) + 40);
      });
      const rl = (n) => { placer(); M.relumiere(n); };
      const inst = {
        moteur: M, taille: (l, h, d) => M.taille(l, h, d),
        image(t, dt) {
          dt = M.pas(t, dt);
          RG.image(dt);
          if (S && M.cuite && M.cuite.finie) {
            /* un seul passage lent devant le masque, à l'arrivée */
            if (bal === null && !fin && !doux && !inst.sansBal) { fin = 1; bal = 0; }
            if (bal != null && !RG.enVol()) { bal += dt / 9; const e = Math.min(1, bal), a = 0.30 * Math.sin(e * 6.2832) * Math.sin(e * Math.PI); const v = VUES.face; RG.poser(Object.assign({}, v, { oeil: [2.25 * Math.sin(a), -2.25 * Math.cos(a), v.oeil[2]] })); if (bal >= 1) bal = undefined; }
            if (tourne) { tourne.t = Math.min(1, tourne.t + dt / 4.2); const e = tourne.t * tourne.t * (3 - 2 * tourne.t); angle = tourne.de + Math.PI * e; if (tourne.t >= 1) { angle = tourne.de + Math.PI; tourne = null; rl(48); ctx.emettre('reglages'); } else rl(5); }
          }
          M.image(t, dt); CQ.image(angle);
        },
        reglages: () => [{ cle: 'lum', nom: 'Éclairage', type: 'choix', valeur: lum, options: Object.entries(LUM).map(([id, nom]) => ({ id, nom })), groupe: 'lumière' }],
        regler(k, v) { if (k === 'lum' && LUM[v]) { lum = v; if (S) { eclairer(); M.changer(); } } }, prereglages: () => [], appliquer() {},
        vues: () => [['face', 'De face'], ['profil', 'Profil et coupe']].map(([id, nom]) => ({ id, nom, actif: vue === id })),
        vue(id) { if (!VUES[id]) return; bal = undefined; vue = id; RG.aller(VUES[id], doux ? 0 : 2); CQ.montrer(id === 'profil'); if (id === 'profil') { revele = true; ctx.emettre('decouvert'); } ctx.emettre('reglages'); },
        actions: () => [{ id: 'tourner', nom: 'Retourner', actif: !!tourne }, { id: 'passer', nom: 'Passer devant' }],
        agir(id) { if (id === 'tourner' && !tourne && S) { bal = undefined; if (doux) { angle += Math.PI; rl(48); } else tourne = { t: 0, de: angle }; revele = true; ctx.emettre('decouvert'); ctx.son.jouer('mecanisme', { force: 0.5 }); } if (id === 'passer') { vue = 'face'; CQ.montrer(false); RG.poser(VUES.face); bal = 0; } },
        reveler(o) { inst.vue(o ? 'profil' : 'face'); }, revele: () => vue === 'profil',
        recommencer() { angle = Math.PI; tourne = null; lum = 'dessous'; glisse = [0, 0, 0]; if (S) { placer(); eclairer(); M.changer(); } inst.vue('face'); },
        legende: () => (revele ? { titre: 'Le masque creux', texte: 'Tu regardais l’intérieur d’un moulage. Le nez s’enfonce au lieu de sortir. Mais on n’a jamais rencontré de visage creux : le cerveau préfère souvent voir un visage normal, éclairé d’ailleurs, et qui tourne la tête pour te suivre. L’effet dépend des personnes ; de près et avec les deux yeux, il faiblit.' } : null),
        etat: () => ({ v: 1, angle, lum, glisse, vue: vue === 'libre' ? 'face' : vue }), restaurer(e) { if (!e) return; if (e.angle != null) angle = e.angle; if (LUM[e.lum]) lum = e.lum; if (e.glisse) glisse = e.glisse.slice(); if (S) { placer(); eclairer(); M.changer(); } if (VUES[e.vue]) { vue = e.vue; RG.poser(VUES[vue]); CQ.montrer(vue === 'profil'); } bal = undefined; },
        actif() {}, doux(o) { doux = o; M.fige(o); if (o) bal = undefined; }, photo: (l) => M.photo(l), detruire() { G.detruire(); CQ.detruire(); M.detruire(); }
      };
      return inst;
    }
  };
})(window.AU);
