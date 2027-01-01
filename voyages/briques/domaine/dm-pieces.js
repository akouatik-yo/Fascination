/* Le domaine — les vingt-deux lieux du manoir, en volumes simples (maquette de carton).
   Repère de plans.js : x est, y SUD, h hauteur. Chaque lieu déclare aussi son « emprise » ([contour, dessous, dessus]) : deux pièces ne doivent jamais se recouvrir. */
(function () {
  'use strict';
  const DM = window.DM, T = window.THREE, PI = Math.PI, EP = .3;
  const R = DM.rect, rad = (a) => a * PI / 180;
  /* point à l'azimut az (depuis le nord, vers l'est) et à la distance r */
  const pol = (cx, cy, az, r) => [cx + r * Math.sin(rad(az)), cy - r * Math.cos(rad(az))];
  const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => pol(cx, cy, a0 + (a1 - a0) * i / n, r));
  const SOLS = { rdc: 'sol', etage: 'vert', combles: 'bleu', cave: 'pierre' };

  /* ------------------------------------------------------------ petits volumes */
  /* poutre d'un point [x, y, h] à un autre */
  const poutre = (V, a, b, e = .25, mat = 'bois') => {
    const A = new T.Vector3(a[0], a[2], a[1]), B = new T.Vector3(b[0], b[2], b[1]), d = B.clone().sub(A), g = new T.BoxGeometry(e, e, d.length());
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.normalize()));
    return V.pose(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { mat });
  };
  /* disque vertical (rose, cadran, roue) ; tour : 0 = face au sud, 90 = face à l'ouest */
  const disque = (V, x, y, h, r, mat, tour = 0, ep = .12, cotes = 24) => V.pose(new T.CylinderGeometry(r, r, ep, cotes).rotateX(PI / 2), x, y, h, { mat, tour });
  /* coupole aplatie, avec ou sans fente */
  const coupole = (V, x, y, h, r, e, mat, fente = 0) => V.pose(new T.SphereGeometry(r, 24, 8, rad(fente), 2 * PI - rad(fente), 0, PI / 2).scale(1, e / r, 1), x, y, h, { mat, aretes: false });
  const table = (V, x, y, h, l, p, e = .8, mat = 'bois') => { V.boite(x, y, h + e - .1, l, p, .1, { mat }); for (const i of [-1, 1]) for (const j of [-1, 1]) V.boite(x + i * (l / 2 - .15), y + j * (p / 2 - .15), h, .12, .12, e - .1, { mat, aretes: false }); };
  const fauteuil = (V, x, y, h, mat = 'rouge', tour = 0) => { V.boite(x, y, h, 1.1, 1.1, .45, { mat, tour }); const [bx, by] = pol(x, y, tour + 180, .45); V.boite(bx, by, h + .45, 1.1, .22, .8, { mat, tour }); };
  const lit = (V, x, y, h, l, p, mat = 'bleu') => { V.boite(x, y, h, l, p, .55, { mat: 'bois' }); V.boite(x, y + .15, h + .55, l - .15, p - .5, .18, { mat }); V.boite(x, y - p / 2 + .4, h + .73, l - .5, .45, .18); V.boite(x, y - p / 2 + .06, h, l, .12, 1.5, { mat: 'bois' }); };

  /* ------------------------------------------------------------ parois, portes, fenêtres */
  const porte = (x, y, l = 1.4, e = 2.6, mat = 'bois', bas = 0) => ({ p: [x, y], l, e, bas, mat, porte: true });
  const fen = (x, y, l = 1.6, e = 2.4, bas = 1) => ({ p: [x, y], l, e, bas });
  const trou = (x, y, l, e, bas = 0) => ({ p: [x, y], l, e, bas, nu: true });
  /* paroi de a à b (dans le sens où « n » est l'intérieur), percée ; o : { mat, ep } */
  const paroi = (V, a, b, h0, H, ouv, n, o = {}) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, tour = Math.atan2(dy, dx) * 180 / PI;
    const Q = ouv.map((q) => ({ ...q, a: (q.p[0] - a[0]) * ux + (q.p[1] - a[1]) * uy })).map((q) => ({ ...q, l: Math.min(q.l, L - .3), a: Math.max(Math.min(q.l, L - .3) / 2 + .1, Math.min(L - Math.min(q.l, L - .3) / 2 - .1, q.a)) }));
    V.mur(a, b, h0, H, Q.map((q) => ({ a: q.a, l: q.l, e: q.e, bas: q.bas })), { mat: o.mat || 'mur', ep: o.ep || EP });
    for (const q of Q) {
      if (q.nu) continue;
      const P = (u, v = 0) => [a[0] + ux * u + n[0] * v, a[1] + uy * u + n[1] * v], B = (u, v, h, l, p, e, mat) => V.boite(...P(u, v), h, l, p, e, { mat, tour }), z = h0 + q.bas;
      if (q.porte) {
        for (const s of [-1, 1]) B(q.a + s * (q.l / 2 + .08), .04, z, .16, .34, q.e, q.mat);
        B(q.a, .04, z + q.e, q.l + .32, .34, .18, q.mat);
        B(q.a, 0, z, q.l, .08, q.e, q.mat); B(q.a + q.l * .3, .09, z + Math.min(1, q.e * .45), .12, .1, .12, 'or');      // battant fermé, sa poignée
      } else {
        B(q.a, 0, z, q.l, .06, q.e, 'verre'); B(q.a, 0, z, .07, .14, q.e, 'bois'); B(q.a, 0, z + q.e * .6, q.l, .14, .07, 'bois'); B(q.a, .08, z - .1, q.l + .2, .42, .1, 'bois');
      }
    }
  };
  /* une pièce d'après son contour : sol, parois rentrées dans l'emprise, ouvertures posées sur le côté le plus proche.
     o : { sol, mat, saute: [côtés], ep, trousSol: [contours] } ; o.plafond === false : pas de plafond */
  const piece = (V, pts, h0, H, ouv = [], o = {}) => {
    const N = pts.length, sens = Math.sign(pts.reduce((s, p, i) => { const q = pts[(i + 1) % N]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)), ep = o.ep || EP;
    V.dalle(pts, h0 - .2, .2, { mat: o.sol || 'sol', trous: o.trousSol });
    if (o.plafond !== false) V.dalle(pts, h0 + H, .15, { mat: o.plafond || 'carton' });
    const cotes = pts.map((a, i) => { const b = pts[(i + 1) % N], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, L, n: [-sens * (b[1] - a[1]) / L, sens * (b[0] - a[0]) / L], q: [] }; });
    for (const q of ouv) {
      let best = null, d = .8;
      for (const c of cotes) { const ux = (c.b[0] - c.a[0]) / c.L, uy = (c.b[1] - c.a[1]) / c.L, t = Math.max(0, Math.min(c.L, (q.p[0] - c.a[0]) * ux + (q.p[1] - c.a[1]) * uy)), e = Math.hypot(q.p[0] - c.a[0] - ux * t, q.p[1] - c.a[1] - uy * t); if (e < d) { d = e; best = c; } }
      if (best) best.q.push(q); else console.error('ouverture sans paroi', q.p);
    }
    cotes.forEach((c, i) => { if ((o.saute || []).includes(i)) return; const m = (p) => [p[0] + c.n[0] * ep / 2, p[1] + c.n[1] * ep / 2]; paroi(V, m(c.a), m(c.b), h0, H, c.q, c.n, { mat: o.mat, ep }); });
    return V;
  };
  /* sas : un bout de couloir entre deux portes qui ne se touchent pas (sol, deux joues, plafond) */
  const sas = (V, q, h0, H, sol = 'sol') => { V.dalle(q, h0 - .2, .2, { mat: sol }); V.dalle(q, h0 + H, .15); for (const [a, b] of [[q[0], q[3]], [q[1], q[2]]]) V.mur(a, b, h0, H, [], { ep: .12 }); };

  /* ------------------------------------------------------------ vues et passages */
  const vue = (id, nom, x, y, h, az, el = -4, champ = 48) => ({ id, nom, pos: [x, y, h], az: (az + 360) % 360, el, champ });
  /* d'après plans.js : angle 0 = est, 90 = sud */
  const vp = (id, nom, x, y, angle, sol, el = -5, champ = 48) => vue(id, nom, x, y, sol + 1.6, angle + 90, el, champ);
  const va = (vers, nom, x, y, h, de, secret = false) => ({ vers, nom, pos: [x, y, h], de, secret });
  /* « module » ou « module:scene » (une scène, un lieu) ; plus : { etat: 'proposition' | 'a-creer', nom } */
  const M = (cle, x, y, h, az, taille = 1.2, plus) => { const [id, scene] = cle.split(':'); return Object.assign({ id, pos: [x, y, h], az, taille }, scene ? { scene } : {}, plus); };
  const PROPOSE = { etat: 'proposition' };

  /* ============================================================ REZ-DE-CHAUSSÉE */

  /* ---- le hall du sablier : huit côtés, galeries tous les 4,2 m, le porche au sud */
  const OCT = DM.octogone(0, 0, 9.7), TAMBOUR = DM.octogone(0, 0, 10.2), PORCHE = R(-5, 8.96, 10, 9.04);
  DM.lieu('hall', {
    sol: 0, voir: ['ile'],
    emprise: [[OCT, -.2, 20.8], [TAMBOUR, 20.8, 26.6], [PORCHE, -.2, 9.2]],
    batir(V) {
      piece(V, OCT, 0, 20.8, [
        porte(-5.24, -7.43, 2.4, 2.6, 'bois'),            // ronde, à vitrail (NO)
        porte(-8.96, -1.9, 1.7, 1.75, 'bleu'),            // basse, coupée en deux (O)
        porte(8.19, -4.48, 1.5, 9.9, 'violet'),           // bien trop haute (NE)
        porte(6.9, -5.77, 1, 2.05, 'vert'),               // de travers (NE)
        porte(4.39, -8.28, .92, 1.5, 'rose'),             // minuscule (NE)
        trou(0, 8.96, 6.7, 8),                            // arche du porche
        porte(8.96, -.2, 1.05, 2.2, 'or', 5.25),          // à l'envers
        porte(6.27, 6.41, 1.7, 2.7, 'bleu', 8.45),        // triangulaire
        fen(0, -8.96, 1, 2.4, 5),
        // les grandes fenêtres de la scène finie (étages 3 et 4), gardées sur les seules faces en biais : les autres donneraient dans les pièces voisines
        ...[45, 135, 225, 315].flatMap((a) => [13.22, 17.42].map((z) => fen(...pol(0, 0, a, 8.96), 2.25, 3.25, z)))], { plafond: false });
      piece(V, PORCHE, 0, 9, [porte(0, 18, 2.6, 3.9, 'bois')], { saute: [0] });
      /* galeries : une couronne par étage, coupée devant la porte trop haute aux deux premières */
      const dehors = DM.octogone(0, 0, 9.35), dedans = DM.octogone(0, 0, 7.05);
      for (let n = 1; n <= 4; n++) for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8; if (n <= 2 && i === 6) continue;
        V.dalle([dehors[i], dehors[j], dedans[j], dedans[i]], n * 4.2 - .25, .25, { mat: 'bois' });
        poutre(V, [...dedans[i], n * 4.2 + 1], [...dedans[j], n * 4.2 + 1], .12);
      }
      /* trois volées et deux paliers */
      V.marches([-7.4, 2.2, 0], [-7.4, -3.6, 4.2], 1.3);
      V.marches([6.9, 1, 4.2], [-2.4, 2.55, 7.1], 1.3); V.boite(-3.2, 2.55, 6.9, 1.8, 1.8, .2, { mat: 'bois' }); V.marches([-4.1, 2.4, 7.1], [-7, 1.6, 8.4], 1.3);
      V.marches([-6.2, 3.2, 8.4], [-5.8, -.8, 12.1], 1.3); V.marches([-5.8, -1.6, 12.1], [-2, -7.2, 12.6], 1.3);
      /* le sablier et sa flaque de sable */
      V.rond(0, 0, 0, 3.1, .35, { mat: 'sable' });
      V.rond(0, 0, 6, 2.6, 5.5, { r2: .25, mat: 'verre', cotes: 16 }); V.rond(0, 0, 11.5, .25, 5.5, { r2: 2.6, mat: 'verre', cotes: 16 });
      V.rond(0, 0, 6.05, 2.1, 1.9, { r2: .9, mat: 'sable', aretes: false }); V.rond(0, 0, 5.6, 2.9, .45, { mat: 'or' }); V.rond(0, 0, 17, 2.9, .45, { mat: 'or' });
      for (const a of [45, 165, 285]) { const [x, y] = pol(0, 0, a, 2.75); V.rond(x, y, 6, .14, 11, { mat: 'or', cotes: 8 }); }
      poutre(V, [0, 0, 17.4], [0, 0, 23.4], .12, 'sombre'); V.rond(0, 0, .35, .08, 5.25, { mat: 'sable', cotes: 6, aretes: false });
      /* la voûte : un tambour octogonal qui traverse les combles (21 à 24,2), ses petites fenêtres basses, et la lanterne */
      piece(V, TAMBOUR, 21, 3.2, [0, 315, 45, 270].map((a) => trou(...pol(0, 0, a, 9.42), 1.2, .8, .5)), { sol: 'bois', plafond: false, trousSol: [OCT] });
      V.rond(0, 0, 24.2, 10.2, .9, { r2: 1.6, cotes: 8, tour: 22.5, mat: 'toit', ouvert: true });
      V.rond(0, 0, 25.1, 1.6, 1, { cotes: 8, tour: 22.5, mat: 'verre' }); V.rond(0, 0, 26.1, 1.8, .4, { r2: .1, cotes: 8, tour: 22.5, mat: 'toit' });
      V.boule(4.9, 4.7, 14.9, .55, { mat: 'or' }); poutre(V, [4.9, 4.7, 15.4], [5.9, 5.9, 20.6], .08, 'sombre');
      fauteuil(V, -4.9, 4.6, 0, 'rouge', 45); V.boule(5.9, 5.6, 1.2, .7, { mat: 'bleu' }); V.rond(5.9, 5.6, 0, .35, .5, { mat: 'bois' });
      V.personne(4.6, 1.2, 0);
    },
    vues: [
      vue('seuil', 'Le seuil', 0, 14.5, 1.7, 0, 14, 39), vue('entree', 'Vers l’entrée', 0, 8.2, 1.7, 0, 14, 48), vue('pied', 'Au pied du sablier', 2.9, 3.4, 1.1, 320, 32, 47),
      vue('galerie', 'La galerie', -6.72, -1.1, 10.25, 114, -16, 44), vue('fauteuil', 'Le fauteuil rouge', -3.5, 5.3, .58, 343, 7, 47), vue('ronde', 'Devant la porte ronde', -3.4, -3.7, 1.25, 312, 8, 47),
      vue('globe', 'Derrière le globe', 4.9, 7.2, 1.25, 330, 10, 46), vue('chat', 'Comme un chat', 6.3, -2.4, .25, 250, 10, 47), vue('crocodile', 'Le crocodile', -2.2, 4.05, 6.6, 346, 4, 46),
      vue('merveilles', 'Le palier des merveilles', -6.64, 1.75, 5.75, 322, -2, 47), vue('volee', 'Le grand escalier', -5.8, -.8, 13.6, 140, -21, 46), vue('lustre', 'Derrière le lustre', 5.05, 4.85, 13.95, 315, 6, 44),
      vue('fenetre', 'La grande fenêtre', -4.1, 5.2, 14.1, 254, 5, 47), vue('oeil', 'Tout en haut', 0, 3.5, 20.3, 0, -74, 50)],
    passages: [
      va('jardins', 'Les jardins', 0, 17.4, 0, ['seuil']),
      va('bibliotheque/entree', 'La bibliothèque', -5, -6.9, 0, ['ronde', 'pied']),
      va('salon/seuil', 'Le salon', -8.3, -1.9, 0, ['fauteuil', 'entree']),
      va('salle-a-manger/seuil', 'La salle à manger', 7.8, -4.2, 0, ['chat', 'pied']),
      va('cuisine/seuil', 'La cuisine', 6.5, -5.4, 0, ['chat', 'globe']),
      va('caves/escalier', 'Les caves', 4.2, -7.8, 0, ['pied', 'ronde']),
      va('chambre-qui-ment/seuil', 'La porte à l’envers', 8, -.2, 4.2, ['merveilles']),
      va('horloge/seuil', 'La porte triangulaire', 5.8, 5.9, 8.4, ['galerie', 'crocodile']),
      va('couloir/seuil', 'Les chambres', 7.9, -3, 12.6, ['volee', 'lustre', 'fenetre']),
      va('salle-de-jeu/seuil', 'La salle de jeu', -7.9, 2, 12.6, ['volee', 'lustre', 'fenetre']),
      va('galerie/seuil', 'Les portraits', 0, -7.9, 12.6, ['volee', 'lustre', 'fenetre']),
      va('combles/ronde', 'Les combles', 0, -8.8, 21.5, ['oeil']),
      va('observatoire/seuil', 'L’observatoire', -7.4, -2.4, 21, ['oeil'])],
  });

  /* ---- le salon du feu (choix de la scène finie : cheminée à l'ouest) */
  const SALON = R(-27, -5, 18, 14);
  DM.lieu('salon', {
    sol: 0, voir: ['ile'],
    emprise: [[SALON, -.2, 10.8]],
    batir(V) {
      piece(V, SALON, 0, 6.35, [porte(-9, -1.9, 1.7, 1.75, 'bleu'), porte(-27, -2.9, 2.2, 3.2), porte(-9, 3, .5, .8, 'or', 3.97), fen(-22.2, 9, 2.4, 5.6, .45), fen(-19.55, 9, 2.4, 5.9, .45), fen(-16.9, 9, 2.4, 5.6, .45)], { plafond: false });
      V.toit(-18, 2, 6.35, 18, 14, 4.25, { mat: 'nuit' }); for (const x of [-22.95, -18, -13.65]) { poutre(V, [x, -4.7, 6.4], [x, 8.7, 6.4], .3); poutre(V, [x, 2, 6.4], [x, 2, 10.4], .25); }
      /* la cheminée-chouette, contre le mur ouest */
      for (const s of [-1, 1]) V.boite(-26.15, 2 + s * 1.75, 0, 1.1, .9, 3.2, { mat: 'pierre' });
      V.boite(-25.95, 2, 3.2, 1.5, 4.6, .45, { mat: 'pierre' }); V.boite(-26.45, 2, 3.65, .5, 3.2, 2.7, { mat: 'pierre' });
      V.boule(-26.15, 2, 5.5, .95, { mat: 'sombre' }); for (const s of [-.45, .45]) disque(V, -25.18, 2 + s, 5.7, .3, 'or', 90); V.rond(-26.2, 2, 0, .7, 1, { r2: .02, mat: 'feu', cotes: 8 });
      /* tribune au-dessus de la porte, et son colimaçon */
      V.boite(-10.7, .6, 3.75, 2.8, 10.4, .22, { mat: 'bois' }); poutre(V, [-12.1, -4.4, 4.9], [-12.1, 5.8, 4.9], .12); for (const y of [-4.2, 1.5, 5.6]) V.rond(-12.1, y, 0, .12, 3.75, { mat: 'bois', cotes: 8 });
      for (let i = 0; i < 20; i++) { const [x, y] = pol(-10.6, 7.5, i * 24, .6); V.boite(x, y, i * .195, 1.1, .4, .08, { mat: 'bois', tour: i * 24 - 90, aretes: false }); } V.rond(-10.6, 7.5, 0, .09, 4.9, { mat: 'bois', cotes: 8 });
      V.rond(-21, 2, .02, 3, .03, { mat: 'rose' }); fauteuil(V, -21.6, -.4, 0, 'vert', 225); fauteuil(V, -21.2, 5, 0, 'rouge', 315); V.boite(-17.6, 2, 0, 1.1, 2.8, .5, { mat: 'violet' }); V.boite(-17.15, 2, .5, .25, 2.8, .65, { mat: 'violet' });
      table(V, -13.9, .9, 0, 1, 1); V.boite(-12.9, 8, 0, 2.4, 1.2, 1.1, { mat: 'sombre' }); V.boite(-19.55, 8.25, 0, 5.4, .8, .5, { mat: 'bleu' });
      V.personne(-22.6, 5.9, 0);
    },
    vues: [
      vue('seuil', 'Passer la porte basse', -11.25, -1.55, 1.62, 257, 9), vue('tapis', 'Au milieu du tapis', -18.45, 2.25, 1.5, 271, 13, 46), vue('ras', 'À hauteur de pantoufles', -22.45, .58, .19, 255, 15, 47),
      vue('chouette', 'Bec à nez', -22.75, 3.35, 3.6, 292, 4, 45), vue('manteau', 'Sur la cheminée', -25.9, 1.05, 6.06, 99, -16), vue('chasse', 'Les grands tableaux', -19.2, 1.5, 1.65, 356, 13),
      vue('lave', 'La lampe à lave', -13.25, -.15, 1.22, 214, 3, 45), vue('fenetre', 'Le banc', -16.95, 7.15, 1.45, 238, 8, 47), vue('piano', 'Le coin du piano', -15.65, 4.75, 1.5, 141, 9, 47),
      vue('trophee', 'Nez à nez', -11.38, -3.15, 1.68, 77, 4, 45), vue('cabinet', 'Sous la tribune', -12.85, 2.9, 1.45, 88, 5, 47), vue('tribune', 'La tribune', -10.98, -.35, 5.55, 252, -13)],
    passages: [va('hall/fauteuil', 'Le hall', -9.7, -1.9, 0, ['seuil', 'cabinet', 'trophee']), va('cathedrale/transept', 'La cathédrale', -26.3, -2.9, 0, ['seuil', 'tapis', 'chasse']),
      va('caves/cheminee', 'Le fond de la cheminée', -26, 2, 0, ['ras', 'tapis'], true),
      va('salle-de-jeu/seuil', 'La porte de souris', -9.7, 3, 3.97, ['tribune'], true)],
    modules: [M('feu', -24.4, 2, 0, 90, 2), M('lave', -13.9, .9, .8, 45, .8)],
  });

  /* ---- la salle à manger */
  DM.lieu('salle-a-manger', {
    sol: 0, voir: ['ile'],
    emprise: [[R(9, -5, 18, 14), -.2, 8.2]],
    batir(V) {
      piece(V, R(9, -5, 18, 14), 0, 8, [porte(9, -3.9, 1.5, 6.5, 'violet'), porte(14, -5, 1.6, 2.6, 'vert'), porte(27, 2, 2, 2.8, 'bois'), fen(12, 9, 2, 4), fen(18, 9, 2, 4), fen(24, 9, 2, 4)]);
      table(V, 18, 3.6, 0, 13, 2); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { V.boite(12.6 + i * 1.8, 3.6 + s * 1.5, 0, .6, .6, .5, { mat: 'bois' }); V.boite(12.6 + i * 1.8, 3.6 + s * 1.75, .5, .6, .1, .75, { mat: 'bois' }); }
      for (const x of [13, 18, 23]) { poutre(V, [x, 3.6, 8], [x, 3.6, 5.5], .06, 'sombre'); V.rond(x, 3.6, 5.2, 1, .25, { mat: 'or' }); }
      V.boite(24, -4.35, 0, 1.6, .7, 2.2, { mat: 'sombre' }); V.boite(18, -4.4, 0, 4, .8, 1.1, { mat: 'bois' });
      V.personne(12.3, -.8, 0);
    },
    vues: [vp('seuil', 'Le bout de la table', 11, 2, 0, 0, -8), vp('fond', 'Depuis le fond', 25, 7, -140, 0, -8), vp('buffet', 'Devant le buffet', 18, -3.4, 90, 0, -10)],
    passages: [va('hall/chat', 'Le hall', 9.8, -3.9, 0, ['seuil', 'buffet']), va('cuisine/four', 'La cuisine', 14, -4.3, 0, ['seuil', 'fond']), va('verriere/seuil', 'La verrière', 26.3, 2, 0, ['seuil', 'buffet']),
      va('combles/montecharge', 'Le monte-plat', 24, -3.4, 0, ['buffet', 'fond'], true)],
    modules: [M('cymatique', 18, 3.6, .8, 270, 1.4)],
  });

  /* ---- la cuisine, avec le sas de la porte de travers */
  const SASC = [[6.41, -6.27], [7.4, -5.28], [9, -7.2], [9, -8.8]];
  DM.lieu('cuisine', {
    sol: 0, voir: ['ile'],
    emprise: [[R(9, -21, 18, 16), -.2, 7.2], [SASC, -.2, 3]],
    batir(V) {
      piece(V, R(9, -21, 18, 16), 0, 7, [porte(9, -8, 1.4, 2.4, 'vert'), porte(14, -5, 1.6, 2.6, 'vert'), fen(13, -21, 1.8, 2.6, 1.4), fen(23, -21, 1.8, 2.6, 1.4), fen(27, -14, 2, 2.6, 1.4)]);
      sas(V, [SASC[0], SASC[1], SASC[2], SASC[3]], 0, 2.6);
      V.boite(18, -19.9, 0, 6.6, 1.6, 1.3, { mat: 'sombre' }); V.boite(18, -20.4, 2.6, 7.2, .9, 1.2, { mat: 'pierre' }); V.rond(18, -20.5, 3.8, .6, 3.2, { mat: 'pierre' });
      for (const x of [16, 20]) V.rond(x, -19.8, 1.3, .55, .6, { mat: 'or' }); V.rond(18, -19.8, 1.3, .8, 1, { mat: 'verre' }); V.rond(18, -19.8, 1.35, .45, .35, { r2: .1, mat: 'herbe' });
      table(V, 18, -10, 0, 6, 2.2, .95); V.boite(9.9, -15, 0, 1.1, 5, 1.1, { mat: 'bois' }); V.boite(26.1, -9, 0, 1.1, 5, 2.4, { mat: 'bois' });
      for (let i = 0; i < 5; i++) V.rond(15.5 + i * 1.3, -10, 4.6, .3, .45, { mat: 'or', cotes: 10 }); poutre(V, [14.8, -10, 5.1], [21.6, -10, 5.1], .1, 'sombre');
      V.personne(13.5, -13.5, 0);
    },
    vues: [vp('seuil', 'En entrant', 11, -7, -40, 0), vp('four', 'Près de la table', 25, -7, -140, 0), vp('fourneau', 'Le fourneau', 25, -19, 140, 0), vp('coin', 'Le vaisselier', 12, -19, 50, 0)],
    passages: [va('hall/chat', 'Le hall', 9.6, -8, 0, ['seuil', 'coin']), va('salle-a-manger/seuil', 'La salle à manger', 14, -5.8, 0, ['seuil', 'four'])],
    modules: [M('iles', 18, -18.6, 0, 180, 1.4), M('sirop', 19.6, -10, .95, 180, 1), M('paillasse:cuisine', 12, -12.4, 0, 170, 1.2, PROPOSE)],
  });

  /* ---- la grande bibliothèque : tour ronde à seize travées (choix de la scène finie) */
  const BX = -18, BY = -16, BR = 9.9;
  const TOUR16 = arc(BX, BY, BR / Math.cos(PI / 16), 11.25, 348.75, 15), bp = (az, r) => pol(BX, BY, az, r);
  const SASB = [bp(129, 9.75), bp(141, 9.75), [-5.75, -6.75], [-4.4, -8.1]];
  DM.lieu('bibliotheque', {
    sol: 0, voir: ['ile'],
    emprise: [[TOUR16, -.2, 20.6], [SASB, -.2, 3.4]],
    batir(V) {
      piece(V, TOUR16, 0, 15.1, [porte(...bp(135, BR), 2.4, 2.8), porte(...bp(315, BR), 1.4, 2.4, 'rouge'), fen(...bp(0, BR), 2.6, 6.35, .7), fen(...bp(22.5, BR), 2.6, 6.35, .7), fen(...bp(45, BR), 2.6, 6.35, .7),
        ...[67.5, 135, 202.5, 292.5].map((a) => fen(...bp(a, BR), 1, 2.4, 12.4))], { plafond: false });
      sas(V, SASB, 0, 3.1);
      coupole(V, BX, BY, 15.1, 9.75, 5.3, 'nuit');
      /* galeries à 4,5 / 8,2 / 11,8 : la première s'interrompt devant les grandes fenêtres */
      for (const [z, n0, n1] of [[4.5, 3, 16], [8.2, 0, 16], [11.8, 0, 16]]) for (let k = n0; k < n1; k++) {
        const a = k * 22.5 - 11.25, b = a + 22.5;
        V.dalle([bp(a, 9.6), bp(b, 9.6), bp(b, 7.7), bp(a, 7.7)], z - .2, .2, { mat: 'bois' }); poutre(V, [...bp(a, 7.7), z + 1], [...bp(b, 7.7), z + 1], .1);
      }
      /* rayonnages : des bandes de livres sur les travées pleines */
      for (const [z, K] of [[.2, [4, 5, 8, 9, 10, 11, 12]], [4.7, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]], [8.4, [0, 2, 4, 6, 8, 10, 12, 14]], [12, [1, 3, 5, 7, 9, 11, 13, 15]]]) for (const k of K) { const [x, y] = bp(k * 22.5, 9.4); V.boite(x, y, z, 3.2, .35, 3, { mat: ['rouge', 'bleu', 'vert', 'or'][k % 4], tour: k * 22.5 }); }
      V.rond(BX, BY, 0, 4.9, .04, { mat: 'rose' });
      V.boule(BX, BY, 8.4, 1.2, { mat: 'or' }); poutre(V, [BX, BY, 9.6], [BX, BY, 20.2], .1, 'sombre'); V.rond(BX, BY, 8.35, 2.6, .08, { mat: 'or', ouvert: true });
      for (let i = 0; i < 24; i++) { const [x, y] = pol(...bp(343, 6.8), i * 30, .6); V.boite(x, y, i * .49, .9, .35, .08, { mat: 'bois', tour: i * 30 - 90, aretes: false }); } V.rond(...bp(343, 6.8), 0, .1, 11.8, { mat: 'bois', cotes: 8 });
      table(V, ...bp(271, 6.4), 0, 2, 3); V.boule(...bp(111, 6.6), 1.2, .65, { mat: 'bleu' }); V.rond(...bp(111, 6.6), 0, .2, .6, { mat: 'bois' });
      V.boite(...bp(247.5, 8.8), 0, 2.4, .8, 1.6, { mat: 'bois', tour: 247.5 });
      V.personne(-14.5, -12.5, 0);
    },
    vues: [
      vue('entree', 'En entrant', -12.05, -10.45, 1.7, 312, 13), vue('cartes', 'La salle des cartes', -21.05, -16.45, 1.95, 280, -1, 49), vue('blanche', 'La carte blanche', -22.95, -18.05, 1.5, 292.5, 6, 46),
      vue('fichier', 'Le fichier', -23.25, -13.83, 1.5, 247.5, 7, 42), vue('herbier', 'L’herbier', -19.15, -12.45, 1.35, 212, -2, 47), vue('graveur', 'La machine à rosaces', -14.45, -19.05, 1.55, 46, 2, 47),
      vue('cherche', 'Le pupitre', -16.65, -10.25, 1.62, 168, -9, 45), vue('chat', 'À hauteur de chat', -21.5, -21.42, .36, 151, 9), vue('passage', 'Derrière les livres', -22.45, -20.75, 1.45, 318, 3, 46),
      vue('galerie', 'Tout en haut', -13.55, -10.35, 13.55, 322, -57, 50), vue('nid', 'Sous la voûte', -14.25, -22.5, 15.72, 294, 12, 49), vue('coursive', 'La première galerie', -24.05, -10.75, 6.2, 325, 2, 49)],
    passages: [va('hall/ronde', 'Le hall', ...bp(135, 8.7), 0, ['entree', 'cherche']), va('verriere/etagere', 'Le livre rouge', ...bp(315, 8.7), 0, ['passage', 'cartes'], true),
      va('cathedrale/orgue', 'Le tuyau d’orgue', ...bp(258, 8.9), 0, ['cartes', 'fichier'], true)],
    modules: [M('cherche', ...bp(160, 7.8), 0, 340, 1.2), M('herbier', ...bp(207, 7.7), 0, 27, 1.6), M('graveur', ...bp(46, 7.6), 0, 226, 1.4)],
  });

  /* ---- la cathédrale : nef, abside au nord (la scène), rosace ; un sas vers le salon */
  const NEF = [[-48, 14], [-48, -20], [-46, -26], [-39.5, -30], [-33, -26], [-31, -20], [-31, 14]];
  const SASF = [[-48, 11.2], [-48, 13.2], [-48.45, 13.65], [-49.35, 13.1]];
  DM.lieu('cathedrale', {
    sol: 0, voir: ['ile'],
    emprise: [[NEF, -.2, 20.8], [R(-31, -4.4, 4, 3), -.2, 3.9], [SASF, -.2, 3.2]],
    batir(V) {
      piece(V, NEF, 0, 13, [porte(-31, -2.9, 2.2, 3.2), porte(-48, 12, 1.4, 2.6), porte(-31, -18, 1.2, 4.5, 'or'),
        ...[-14, -8, 2, 8].flatMap((y) => [fen(-48, y, 2.2, 7, 3), fen(-31, y, 2.2, 7, 3)]), porte(-39.5, 14, 3, 5, 'bois')], { plafond: false });
      sas(V, [[-31, -4.2], [-31, -1.6], [-27, -1.6], [-27, -4.2]], 0, 3.6); sas(V, SASF, 0, 2.9);
      V.toit(-39.5, -3, 13, 17, 34, 7.4, { ns: true }); V.dalle([[-48, -20], [-46, -26], [-39.5, -30], [-33, -26], [-31, -20]], 13, .15);
      /* rosace */
      disque(V, -39.5, -27.6, 8.5, 3.6, 'violet', 0, .15); disque(V, -39.5, -27.48, 8.5, 2.3, 'or', 0, .15, 8); disque(V, -39.5, -27.36, 8.5, 1, 'bleu');
      V.boite(-39.5, -23.5, 0, 11, 6, 1, { mat: 'bois' }); V.marches([-39.5, -19, 0], [-39.5, -20.6, 1], 6);
      for (const y of [-13, -5, 3, 11]) for (const x of [-45, -34]) V.rond(x, y, 0, .45, 13, { mat: 'pierre', cotes: 10 });
      for (let i = 0; i < 5; i++) for (const x of [-42.4, -36.6]) V.boite(x, -10 + i * 2.6, 0, 3.4, .7, .6, { mat: 'bois' });
      for (let i = 0; i < 9; i++) V.rond(-32.1, -17 + i * .6, 0, .22, 4 + 5 * Math.sin((i + 1) / 10 * PI), { mat: 'or', cotes: 8 });
      V.personne(-37.5, 9, 0);
    },
    vues: [vp('nef', 'La nef', -39.5, 12, -90, 0, 8), vp('ouest', 'Le bas-côté est', -46, 2, -60, 0, 2), vp('transept', 'Le bas-côté ouest', -33, 2, -120, 0, 2), vp('choeur', 'Depuis la scène', -39.5, -17.5, 90, 0, 6), vp('orgue', 'Près de l’orgue', -33, -18, -160, 0, 0), vp('absidiole', 'Devant l’orgue', -46, -18, -20, 0, 2)],
    passages: [va('salon/tapis', 'Le salon', -31.8, -2.9, 0, ['transept', 'nef', 'ouest']), va('foudre/escalier', 'L’escalier de la tour', -47.2, 12, 0, ['nef', 'ouest']),
      va('bibliotheque/cartes', 'Le tuyau d’orgue', -31.8, -18, 0, ['orgue', 'absidiole'], true)],
    modules: [M('kaleidoscope', -39.5, -24.5, 1, 180, 2), M('resonance', -34.3, -11.5, 0, 270, 1.4), M('lumiere', -44.5, -9, 0, 90, 1.4), M('sillage', -44.5, 5.5, 0, 90, 1.4), M('lutherie', -34.3, 5.5, 0, 270, 1.4)],
  });

  /* ---- la grande verrière : serre au sud, laboratoire au nord */
  const VERR = [[27, -12], [46, -12], ...arc(46, -1.5, 10.5, 30, 150, 4), [46, 9], [27, 9]];
  DM.lieu('verriere', {
    sol: 0, voir: ['ile'],
    emprise: [[VERR, -.2, 10]],
    batir(V) {
      const vitres = [...[31, 36, 41].flatMap((x) => [fen(x, -12, 4, 3.8, .7), fen(x, 9, 4, 3.8, .7)]),
        ...VERR.slice(1, 7).map((a, i) => { const b = VERR[i + 2]; return fen((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4, 3.8, .7); })];
      piece(V, VERR, 0, 5, [porte(27, 2, 2, 2.8), porte(40.5, -12, 1.2, 2.6, 'rouge'), ...vitres.filter((f) => !(f.p[1] === -12 && f.p[0] === 41))], { plafond: false });
      V.toit(36.5, -1.5, 5, 19, 21, 4.6, { mat: 'verre' }); V.rond(46, -1.5, 5, 10.4, 4.6, { r2: .1, mat: 'verre', cotes: 12, ouvert: true });
      for (const x of [31, 36, 41, 46]) for (const s of [-1, 1]) poutre(V, [x, -1.5 + s * 10.3, 5], [x, -1.5, 9.5], .18);
      for (const [x, y, e] of [[31, 7, 5.5], [40, 7, 6.5], [46, 6.3, 5], [52, 1.8, 4.5]]) V.arbre(x, y, 0, e);
      table(V, 33, -9.5, 0, 5, 1.4, .95); table(V, 41, -9.8, 0, 4, 1.3, .95);
      V.boite(42.5, -11.4, 0, 2.2, .6, 3, { mat: 'bois' }); for (const x of [31.5, 34.5]) V.boule(x, -9.5, 1.3, .35, { mat: 'verre' });
      V.rond(49, -6, 0, 2, .6, { mat: 'pierre' }); V.rond(49, -6, .6, 1.8, .1, { mat: 'eau' });
      V.personne(34, -3, 0);
    },
    vues: [vp('seuil', 'En entrant', 29, -1.5, 0, 0), vp('serre', 'Côté serre', 36, 6, -60, 0), vp('labo', 'Côté laboratoire', 36, -7.5, 60, 0), vp('palmiers', 'Sous les palmiers', 47, 6, -130, 0), vp('etagere', 'Près de l’étagère', 47, -8.5, 130, 0), vp('fond', 'Le fond de la serre', 55, -1.5, 180, 0)],
    passages: [va('salle-a-manger/seuil', 'La salle à manger', 27.8, 2, 0, ['seuil', 'serre']), va('bibliotheque/passage', 'Derrière l’étagère', 40.5, -11, 0, ['labo', 'etagere'], true)],
    modules: [M('aquareve', 49, -6, .7, 225, 1.6), M('lois', 38.5, -6, 0, 250, 1.2), M('paillasse', 31.5, -9.5, .95, 160, 1.2), M('blob', 48.5, 3.8, 0, 290, 1.2), M('ferrofluide', 38, 3.6, 0, 280, 1.2), M('maladroits', 31.5, 5.8, 0, 50, 1.2)],
  });

  /* ============================================================ PREMIER ÉTAGE (sol 12,6) */
  const E = 12.6, etage = (pts, haut, voir, batir, reste) => Object.assign({ sol: E, voir, emprise: [[pts, E - .2, E + haut + .2]], batir }, reste);

  const COUL = R(9, -7, 31, 5);
  DM.lieu('couloir', etage(COUL, 4.4, ['ile'], (V) => {
    piece(V, COUL, E, 4.4, [porte(9, -4.5, 1.6, 2.8, 'bois'), porte(14.5, -7, 1.3, 2.5, 'bleu'), porte(24.5, -7, 1.3, 2.7, 'violet'), porte(34.5, -7, .9, 1.9, 'or'), porte(14.5, -2, 1.3, 2.5, 'vert'), porte(30, -2, 1.5, 2.9, 'rouge'), fen(40, -4.5, 2, 2.6)], { sol: SOLS.etage });
    V.boite(24.5, -4.5, E + .02, 29, 1.6, .03, { mat: 'rouge' }); for (const x of [12, 19.5, 27.5, 37]) { V.boite(x, -6.5, E + 2.2, .3, .25, .45, { mat: 'or' }); } V.boite(19.5, -6.4, E, 1.4, .6, 1, { mat: 'bois' }); V.boite(37, -2.6, E, 1.4, .6, 1, { mat: 'bois' });
    V.personne(27, -3.3, E);
  }, {
    vues: [vp('seuil', 'Le bout du couloir', 10.5, -4.5, 0, E), vp('milieu', 'Au milieu', 24, -4.5, 180, E), vp('fond', 'Le fond', 38.5, -4.5, 180, E)],
    passages: [va('hall/volee', 'Le hall', 9.8, -4.5, E, ['seuil', 'milieu']), va('galerie/est', 'Les portraits, par le hall', 10.4, -5.9, E, ['seuil']), va('salle-de-jeu/seuil', 'La salle de jeu, par le hall', 10.4, -3.1, E, ['seuil']),
      va('chambre-hiver/seuil', 'La chambre d’hiver', 14.5, -6.3, E, ['seuil', 'milieu']), va('tisserand/seuil', 'Le tisserand', 24.5, -6.3, E, ['seuil', 'fond']), va('chambre-qui-ment/seuil', 'La chambre qui ment', 34.5, -6.3, E, ['milieu', 'fond']),
      va('salle-de-bains/seuil', 'La salle de bains', 14.5, -2.7, E, ['seuil', 'milieu']), va('chambre-joueur/seuil', 'Ta chambre', 30, -2.7, E, ['milieu', 'fond'])],
  }));

  const GAL = R(-8, -21, 17, 12);
  DM.lieu('galerie', etage(GAL, 5.4, ['ile'], (V) => {
    piece(V, GAL, E, 5.4, [porte(0, -9, 2, 3, 'bois'), porte(1.5, -21, 1.2, 2.4, 'vert'), fen(-4, -21, 1.6, 3), fen(5.5, -21, 1.6, 3)], { sol: SOLS.etage });
    for (const y of [-19, -16, -13]) for (const [x, c] of [[-7.65, 'bleu'], [8.65, 'rouge']]) { V.boite(x, y, E + 1.4, .1, 1.7, 2.3, { mat: 'or' }); V.boite(x + (x < 0 ? .06 : -.06), y, E + 1.55, .08, 1.4, 2, { mat: c }); }
    for (const x of [-4.5, 4.5]) { V.boite(x, -9.35, E + 1.4, 1.8, .1, 2.3, { mat: 'or' }); V.boite(x, -9.43, E + 1.55, 1.5, .08, 2, { mat: 'violet' }); }
    fauteuil(V, -2.5, -17.5, E, 'rouge', 180); fauteuil(V, 3.5, -12.5, E, 'vert', 0); V.boite(.5, -15, E + .02, 12, 4, .03, { mat: 'rose' });
    V.personne(1, -15.5, E);
  }, {
    vues: [vp('seuil', 'L’enfilade', -6.5, -15, 0, E), vp('est', 'Côté est', 7.5, -19, 160, E), vp('cadre', 'Le cadre neuf', 7.5, -11, -160, E)],
    passages: [va('hall/volee', 'Le hall', 0, -9.8, E, ['seuil', 'est']), va('couloir/seuil', 'Les chambres, par le hall', 7.6, -10, E, ['seuil', 'cadre']),
      va('observatoire/terrasse', 'La porte peinte', 1.5, -20.2, E, ['seuil', 'est'], true)],
  }));

  const CHAMBRE = R(20, -2, 20, 11), BAIE = [[20, -2], [40, -2], [40, 9], [35, 9], ...arc(30, 12.32, 6, 123.6, 236.4, 6).slice(1, -1), [25, 9], [20, 9]];
  DM.lieu('chambre-joueur', etage(BAIE, 5.6, ['ile'], (V) => {
    const baie = BAIE.slice(3, -2).map((a, i) => { const b = BAIE[4 + i]; return fen((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.2, 3.4, .6); });
    piece(V, BAIE, E, 5.6, [porte(30, -2, 1.5, 2.9, 'rouge'), fen(40, 3.5, 2, 2.8), fen(22.5, 9, 1.8, 2.8), ...baie], { sol: SOLS.etage });
    lit(V, 37.8, 4.2, E, 2.6, 3.4); for (const [i, c] of ['or', 'or', 'or'].entries()) V.boule(36.6 + i * 1.1, 3.4 + (i % 2), E + 4.6, .14, { mat: c });
    V.boite(20.9, 4.5, E, 1.1, 3.6, 2.6, { mat: 'bois' }); for (const x of [23.4, 25.6, 27.8]) V.boite(x, -1.65, E + 1.8, 1.6, .1, 1.2, { mat: 'or' }); V.rond(30, 5, E + .02, 2.6, .03, { mat: 'rose' });
    fauteuil(V, 28, 13.5, E, 'bleu', 20); table(V, 33, 13, E, 1.8, 1.2);
    /* la cage à tubes des nouks : 2,5 m de long, plateformes, tube, toboggan, roue */
    table(V, 25.2, 6.6, E, 2.7, 1.4, .6); V.boite(25.2, 6.6, E + .6, 2.5, 1.2, 1.4, { mat: 'verre' });
    for (const i of [-1.25, 1.25]) for (const j of [-.6, .6]) V.boite(25.2 + i, 6.6 + j, E + .6, .07, .07, 1.4, { mat: 'or' }); for (const j of [-.6, .6]) V.boite(25.2, 6.6 + j, E + 2, 2.57, .07, .07, { mat: 'or' }); for (const i of [-1.25, 1.25]) V.boite(25.2 + i, 6.6, E + 2, .07, 1.2, .07, { mat: 'or' });
    V.boite(24.35, 6.6, E + 1.25, .7, 1.1, .06, { mat: 'bois' }); V.boite(25.9, 6.9, E + 1.6, .9, .5, .06, { mat: 'bois' }); poutre(V, [24.7, 6.4, E + 1.25], [25.7, 6.4, E + .65], .22, 'rouge');
    poutre(V, [24.2, 7, E + 1.75], [25.5, 7, E + 1.75], .24, 'violet'); V.pose(new T.TorusGeometry(.32, .06, 6, 16), 26.05, 6.5, E + 1.02, { mat: 'bleu', aretes: false });
    V.boule(24.3, 6.5, E + .8, .17, { mat: 'rose' }); V.boule(25.9, 6.9, E + 1.8, .15, { mat: 'rose' });
    V.personne(34, 5.5, E);
  }, {
    vues: [vp('seuil', 'En entrant', 21.5, -.5, 30, E), vp('baie', 'Dans la rotonde', 30, 14.5, -90, E), vp('lit', 'Près du lit', 38.5, 7.8, -150, E), vp('coin', 'Le coin fenêtre', 38.5, -.6, 150, E)],
    passages: [va('couloir/milieu', 'Le couloir', 30, -1.2, E, ['seuil', 'baie', 'coin'])],
    modules: [M('refuge:refuge', 28.2, 5.4, E, 300, 1.2, { etat: 'a-creer', nom: 'La cage à tubes' })],
  }));

  const HIVER = R(9, -21, 11, 14);
  DM.lieu('chambre-hiver', etage(HIVER, 5, ['ile'], (V) => {
    piece(V, HIVER, E, 5, [porte(14.5, -7, 1.3, 2.5, 'bleu'), porte(15, -21, 1.6, 3, 'bois'), fen(11.2, -21, 1.6, 2.6), fen(18, -21, 1.6, 2.6)], { sol: SOLS.etage });
    V.dalle(R(9.4, -20.6, 10.2, 13.2), E, .06, { mat: 'carton', trous: [DM.cercle(17, -12, 1.9, 16)] });
    lit(V, 11.2, -18.6, E, 2.4, 3); V.rond(17.4, -12.6, E, .6, 1.5, { mat: 'sombre' }); V.rond(17.4, -12.6, E + 1.5, .18, 3.5, { mat: 'sombre', cotes: 8 }); fauteuil(V, 16.1, -11.4, E, 'rouge', 60);
    for (const s of [-1, 1]) V.boite(15 + s * 1.2, -20.5, E, .7, .5, 3.2, { mat: 'bois' });
    for (let i = 0; i < 14; i++) V.boule(10 + (i * 3.7) % 9, -19.5 + (i * 5.3) % 11, E + 2.6 + (i % 5) * .45, .07);
    V.personne(13, -9.5, E);
  }, {
    vues: [vp('seuil', 'En entrant', 10.5, -8.5, -50, E), vp('poele', 'Près du poêle', 18.5, -8.5, -130, E), vp('armoire', 'Devant l’armoire', 14.5, -19, 90, E)],
    passages: [va('couloir/milieu', 'Le couloir', 14.5, -7.8, E, ['seuil', 'poele', 'armoire']), va('dunes', 'L’armoire', 15, -20.2, E, ['seuil', 'poele'], true)],
    modules: [M('cristal', 14.5, -14.5, E, 180, 1.4), M('bulles:gel', 10.8, -14.2, E, 160, 1.2, PROPOSE)],
  }));

  const TISS = R(20, -21, 9, 14);
  DM.lieu('tisserand', etage(TISS, 5, ['ile'], (V) => {
    piece(V, TISS, E, 5, [porte(24.5, -7, 1.3, 2.7, 'violet'), fen(22.5, -21, 1.4, 2.8), fen(26.5, -21, 1.4, 2.8)], { sol: SOLS.etage });
    for (const x of [21.5, 26.5]) for (const y of [-17.8, -15.2]) V.boite(x, y, E, .25, .25, 2.8, { mat: 'bois' }); for (const y of [-17.8, -15.2]) poutre(V, [21.5, y, E + 2.8], [26.5, y, E + 2.8], .25);
    for (let i = 0; i < 11; i++) poutre(V, [21.8 + i * .44, -17.8, E + 2.7], [21.8 + i * .44, -15.2, E + .9], .04, i % 2 ? 'or' : 'rose'); poutre(V, [21.5, -15.2, E + .8], [26.5, -15.2, E + .8], .3);
    lit(V, 27.4, -11, E, 2, 2.8, 'violet'); V.rond(21, -14, E, .45, .8, { mat: 'or' });
    V.personne(27.5, -14, E);
  }, {
    vues: [vp('seuil', 'En entrant', 21.5, -8.5, -60, E), vp('metier', 'Derrière le métier', 27.5, -19.5, 130, E)],
    passages: [va('couloir/milieu', 'Le couloir', 24.5, -7.8, E, ['seuil', 'metier'])],
    modules: [M('chaos', 24, -12.8, E, 200, 1.4)],
  }));

  const MENT = [[29, -21], [40, -18], [40, -7], [29, -7]];
  DM.lieu('chambre-qui-ment', etage(MENT, 5, ['ile'], (V) => {
    piece(V, MENT, E, 5, [porte(34.5, -7, .9, 1.9, 'or'), porte(29, -14, 1, 2.2, 'or'), fen(40, -12, 1.2, 1.2, 3.2), fen(34.5, -19.5, 2.4, 1.4, .3)], { sol: SOLS.etage });
    lit(V, 36.8, -11, E, 2.2, 2.8, 'rose'); table(V, 32, -17, E, 2.4, 1.4, 2); fauteuil(V, 33, -10, E, 'violet', 140); V.boite(38.8, -16, E, .7, .7, 4, { mat: 'bois', tour: 20 }); V.boite(30.3, -18.5, E, .5, .5, .5, { mat: 'rouge' });
    V.personne(34, -12.5, E);
  }, {
    vues: [vp('seuil', 'En entrant', 30.5, -8.5, -45, E), vp('lit', 'Près du lit', 38.5, -8.5, -135, E), vp('table', 'Sous la table', 38, -16, 150, E)],
    passages: [va('couloir/milieu', 'Le couloir', 34.5, -7.8, E, ['seuil', 'lit']), va('hall/merveilles', 'La porte à l’envers', 29.8, -14, E, ['seuil', 'table'])],
    modules: [M('auberge', 35, -15, E, 200, 1.4)],
  }));

  const BAINS = R(9, -2, 11, 11);
  DM.lieu('salle-de-bains', etage(BAINS, 5, ['ile'], (V) => {
    piece(V, BAINS, E, 5, [porte(14.5, -2, 1.3, 2.5, 'vert'), fen(12, 9, 1.4, 2.4), fen(17, 9, 1.4, 2.4)], { sol: SOLS.etage });
    V.boite(15, 3.3, E + .35, 4.8, 2.6, 1, { mat: 'carton' }); V.boite(15, 3.3, E + 1.3, 4.4, 2.2, .1, { mat: 'eau' }); for (const i of [-1, 1]) for (const j of [-1, 1]) V.boule(15 + i * 2.1, 3.3 + j * 1.05, E + .25, .25, { mat: 'or' });
    for (const [x, y, h, r] of [[13.4, 3, 2.3, .55], [16.5, 3.8, 3, .8], [15.4, 2.6, 4, .4], [17.5, 2, 2.2, .3]]) V.boule(x, y, E + h, r, { mat: 'verre' });
    V.boite(19.3, 5.5, E, .8, 1.6, .9, { mat: 'bleu' }); V.boite(19.6, 5.5, E + 1.4, .06, 1.2, 1.4, { mat: 'verre' }); V.rond(10, 7.5, E, .35, 1.8, { mat: 'bois' });
    V.personne(11, 5, E);
  }, {
    vues: [vp('seuil', 'En entrant', 10.5, -.5, 45, E, -10), vp('bain', 'Près du bain', 18.5, 7.5, -140, E, -10), vp('fenetre', 'Côté fenêtre', 10.5, 7.5, -45, E, -10)],
    passages: [va('couloir/milieu', 'Le couloir', 14.5, -1.2, E, ['seuil', 'bain', 'fenetre']), va('lagon', 'Le siphon', 13, 5.8, E, ['fenetre', 'bain'], true)],
    modules: [M('bulles:etabli', 16.8, .8, E, 220, 1.2)],
  }));

  const JEU = R(-27, -5, 18, 14);
  DM.lieu('salle-de-jeu', etage(JEU, 6, ['ile'], (V) => {
    piece(V, JEU, E, 6, [porte(-9, 2, 1.6, 2.8, 'rouge'), porte(-9, -3, .5, .8, 'or'), fen(-27, -1, 2, 3), fen(-27, 5, 2, 3), fen(-22, 9, 2, 3), fen(-14, 9, 2, 3)], { sol: SOLS.etage });
    /* la maison de poupée : le manoir */
    V.boite(-23, -3.9, E, 3.6, 1.2, 2.4, { mat: 'carton' }); V.toit(-23, -3.9, E + 2.4, 3.6, 1.2, .9); for (const x of [-24, -23, -22]) for (const h of [.4, 1.4]) V.boite(x, -3.28, E + h, .5, .04, .6, { mat: 'nuit' });
    /* le canon, le coffre, les cubes */
    V.boite(-22.5, 5.5, E, 1.4, 1, .6, { mat: 'bois' }); poutre(V, [-22.9, 5.5, E + .8], [-21.2, 5.5, E + 1.5], .55, 'sombre');
    V.boite(-13, 6.8, E, 2.4, 1.4, 1.1, { mat: 'bois' }); V.boite(-13, 7.55, E + 1.1, 2.4, .15, 1, { mat: 'or' });
    for (const [x, y, h, c] of [[-14.2, -3.4, 0, 'rouge'], [-13.2, -3.4, 0, 'bleu'], [-13.7, -3.4, 1, 'or'], [-12, -3.6, 0, 'vert']]) V.boite(x, y, E + h, .95, .95, .95, { mat: c });
    V.rond(-18, 2, E + .02, 3.2, .03, { mat: 'rose' }); V.personne(-18.5, 2.5, E);
    /* la table du petit train : un ovale de voie, trois wagons */
    table(V, -15.2, 4.5, E, 3, 2, .75);
    const voie = Array.from({ length: 16 }, (_, i) => [-15.2 + 1.3 * Math.cos(i * PI / 8), 4.5 + .8 * Math.sin(i * PI / 8)]); voie.forEach((a, i) => poutre(V, [...a, E + .77], [...voie[(i + 1) % 16], E + .77], .06, 'sombre'));
    for (const [i, c] of [[3, 'rouge'], [4, 'bleu'], [5, 'vert']]) V.boite(...voie[i], E + .8, .36, .22, i === 3 ? .34 : .24, { mat: c, tour: i * 22.5 + 90 });
  }, {
    vues: [vp('seuil', 'En entrant', -11, 2, 180, E), vp('canon', 'Côté canon', -25, 7, -40, E), vp('poupee', 'Depuis la maison', -25, -3, 35, E), vp('coffre', 'Côté coffre', -18, 7.6, -90, E), vp('cubes', 'Côté cubes', -12, -2.5, 140, E)],
    passages: [va('hall/volee', 'Le hall', -9.8, 2, E, ['seuil', 'canon']), va('couloir/seuil', 'Les chambres, par le hall', -10, 4, E, ['seuil']),
      va('salon/tribune', 'L’escalier de souris', -9.7, -3, E, ['seuil', 'cubes'], true)],
    /* les trois jeux se jouent sur des bornes d'arcade (leurs dessins diffèrent du reste : la borne le justifie) ; borne : couleur de l'enseigne */
    modules: [M('grenier', -15.2, 4.5, E + .75, 75, 1), M('fracas', -20.1, -4.15, E, 180, .95, { borne: 'rouge' }), M('badaboum', -18.6, -4.15, E, 180, .95, { borne: 'bleu' }), M('patatras', -17.1, -4.15, E, 180, .95, { borne: 'vert' })],
  }));

  /* ============================================================ COMBLES ET TOURS (sol 21) */
  const C = 21, TOUR_T = [[4.32, 9], [9.42, 3.9], [9.42, -3.9], [3.9, -9.42], [-3.9, -9.42], [-9.42, -3.9], [-9.42, 3.9], [-4.32, 9]];     // le tambour du hall, contourné par le nord
  const GRENIER = [[-27, -5], [-11.7, -5], [-7, -11.7], [7, -11.7], [11.7, -5], [40, -5], [40, 9], ...TOUR_T, [-27, 9]];
  const PASSERELLE = [[-27, 4], [-27, 7], [-45.9, 16.8], [-47.2, 14.4]];
  DM.lieu('combles', {
    sol: C, voir: ['ile', 'hall'],
    emprise: [[GRENIER, C - .2, C + 6.2], [PASSERELLE, C - .2, C + 2.4]],
    batir(V) {
      const iVide = TOUR_T.slice(1).map((_, i) => 7 + i);     // les côtés du tambour : ses murs sont ceux du hall
      piece(V, GRENIER, C, 2, [porte(-27, 5.5, 1.4, 1.9), porte(-18, -5, 1.6, 1.9), porte(5.4, 9, 1.2, 1.9, 'or')], { sol: SOLS.combles, plafond: false, saute: iVide });
      /* la charpente, comme une coque renversée */
      for (const x of [-25, -21.5, -14.5, -10, 10, 14.5, 19, 23.5, 28, 32.5, 37.5]) for (const s of [-1, 1]) { poutre(V, [x, 2 + s * 6.8, C + 2], [x, 2 + s * 4, C + 4.6], .3); poutre(V, [x, 2 + s * 4, C + 4.6], [x, 2, C + 5.8], .3); }
      for (const [a, b] of [[-27, -10.4], [10.4, 40]]) { poutre(V, [a, 2, C + 5.8], [b, 2, C + 5.8], .35); V.toit((a + b) / 2, 2, C + 5.9, b - a, 3, .2, { mat: 'toit' }); }
      /* le chemin de fer */
      for (const [x0, x1] of [[-24, -11], [11, 37]]) { for (const y of [-1.5, 5.5]) for (const d of [-.25, .25]) poutre(V, [x0, y + d, C + .08], [x1, y + d, C + .08], .08, 'sombre'); for (const x of [x0, x1]) for (const d of [-.25, .25]) poutre(V, [x + d, -1.5, C + .08], [x + d, 5.5, C + .08], .08, 'sombre'); }
      for (let i = 0; i < 4; i++) V.boite(-22 + i * 1.5, 5.5, C + .15, 1.2, .7, i ? .6 : .9, { mat: ['rouge', 'bleu', 'vert', 'or'][i] });
      table(V, 24, 1.5, C, 5, 2.4, .8);
      V.dalle(PASSERELLE, C - .2, .2, { mat: 'bois' }); for (const [a, b] of [[PASSERELLE[0], PASSERELLE[3]], [PASSERELLE[1], PASSERELLE[2]]]) { poutre(V, [...a, C + 1], [...b, C + 1], .1); for (let k = 0; k <= 1; k += .25) V.rond(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, C, .06, 1, { mat: 'bois', cotes: 6 }); }
      V.personne(14, 3.5, C);
    },
    vues: [vp('ouest', 'L’aile ouest', -25, 2, 0, C), vp('hall', 'Côté observatoire', -11, 7, 180, C), vp('montecharge', 'L’aile est', 12, 2, 0, C), vp('fond', 'Le bout des rails', 38, 2, 180, C), vue('ronde', 'Accroupi à la fenêtre ronde', 0, -9.9, C + 1.1, 180, -32, 48)],
    passages: [va('hall/oeil', 'Le hall, vu d’en haut', 0, -9.9, C, ['ronde']),
      va('horloge/seuil', 'La tour de l’horloge', 5.5, 8.5, C, ['montecharge', 'fond']), va('observatoire/seuil', 'L’observatoire', -18, -4.2, C, ['ouest', 'hall']),
      va('foudre/seuil', 'La passerelle', -26.2, 5.5, C, ['ouest', 'hall']), va('salle-a-manger/buffet', 'Le monte-plat', 24, 8, C, ['montecharge', 'fond'], true)],
    modules: [M('grenier:d18', 24, 1.5, C + .8, 270, 1.6, PROPOSE)],
  });

  const HORL = R(-6, 9.42, 12, 10.98);
  DM.lieu('horloge', {
    sol: C, voir: ['ile'],
    emprise: [[HORL, C - .2, C + 9]],
    batir(V) {
      piece(V, HORL, C, 8.6, [porte(5.25, 9.4, 1.2, 1.9, 'or'), porte(-6, 18, 1.6, 2.6, 'bleu')], { sol: SOLS.combles, plafond: false });
      V.toit(0, 14.9, C + 8.6, 12, 11, .35, { ns: true });
      disque(V, 0, 20, C + 4.6, 3.6, 'carton', 0, .15, 32); disque(V, 0, 19.9, C + 4.6, 3.3, 'verre', 0, .08, 32); poutre(V, [0, 19.75, C + 4.6], [0, 19.75, C + 7.2], .18, 'sombre'); poutre(V, [0, 19.75, C + 4.6], [1.9, 19.75, C + 4.6], .24, 'sombre');
      for (const [x, y, h, r] of [[-2.6, 11.2, 2.2, 1.7], [0, 12.4, 4.4, 1.3], [2.2, 11.4, 5.8, 1.1]]) { disque(V, x, y, C + h, r, 'or', 0, .25, 16); disque(V, x, y + .14, C + h, r * .25, 'sombre'); }
      V.boite(-5, 15, C, 1.4, 3, 1.4, { mat: 'sombre' }); poutre(V, [3.6, 14, C + 8.5], [3.9, 14, C + 2], .1, 'sombre'); disque(V, 3.9, 14, C + 1.7, .5, 'or');
      V.personne(1.8, 17.5, C);
    },
    vues: [vp('seuil', 'Derrière le cadran', 0, 18.6, -90, C, 4), vp('roues', 'Les roues', -4.6, 11, 40, C), vp('balancier', 'Le balancier', 4.6, 11, 140, C), vp('cadran', 'Le cadran', 4.6, 18.6, -135, C, 6)],
    passages: [va('combles/montecharge', 'Les combles', 5.25, 10.4, C, ['seuil', 'roues']), va('hall/galerie', 'La porte triangulaire', -5.2, 18, C, ['seuil', 'balancier'])],
    modules: [M('rouages', -1.5, 13.8, C, 180, 1.4)],
  });

  const OBS = DM.cercle(-18, -16, 10.6, 24), TERR = R(-7, -21, 12, 8.4), SASO = R(-7.6, -17, .7, 2.4);
  DM.lieu('observatoire', {
    sol: C, voir: ['ile', 'bois'],
    emprise: [[OBS, C - .2, C + 11], [TERR, C - .2, C + 5], [SASO, C - .2, C + 3]],
    batir(V) {
      piece(V, OBS, C, 4.2, [porte(-18, -5.4, 1.6, 2.2), porte(-7.4, -15.8, 1.8, 2.6, 'bleu'), fen(...pol(-18, -16, 0, 10.6), 1.8, 2), fen(...pol(-18, -16, 270, 10.6), 1.8, 2), fen(...pol(-18, -16, 225, 10.6), 1.8, 2)], { sol: SOLS.combles, plafond: false });
      coupole(V, -18, -16, C + 4.2, 10.4, 6.5, 'or', 40);
      V.rond(-18, -14, C, 1.9, 1, { mat: 'pierre' }); poutre(V, [-18, -14, C + 1.8], [-14.6, -19, C + 7], 1.1, 'or'); poutre(V, [-18, -14, C + 1], [-18, -14, C + 1.8], .5, 'sombre');
      table(V, -24.5, -13, C, 1.6, 3); V.boite(-24, -21.5, C, 3, .7, 2.6, { mat: 'bois', tour: -40 });
      /* la terrasse de l'orage */
      V.dalle(TERR, C - .2, .2, { mat: 'pierre' }); V.dalle(SASO, C - .2, .2, { mat: 'pierre' });
      for (const [a, b] of [[[-7, -20.85], [5, -20.85]], [[4.85, -21], [4.85, -12.6]], [[5, -12.75], [-7, -12.75]]]) V.mur(a, b, C, 1.1, [], { ep: .25 });
      for (const [x, y, r] of [[1.6, -18, .9], [2.7, -18, .7], [.6, -17.8, .65]]) V.boule(x, y, C + 3.8, r, { mat: 'sombre' }); poutre(V, [1.6, -18, C + 3], [.6, -16.5, C], .04, 'sombre'); poutre(V, [2, -18, C + 3.2], [2.4, -18, C + 2.2], .1, 'or');
      V.personne(-14, -12, C); V.personne(2.6, -14.6, C);
    },
    vues: [vp('seuil', 'Sous la coupole', -18, -7.2, -90, C, 8), vp('telescope', 'Le télescope', -26, -16, 0, C, 10), vp('cartes', 'Côté cartes', -12, -22, 135, C), vp('porte', 'Vers la terrasse', -15, -14, -5, C), vp('terrasse', 'La terrasse de l’orage', -5.5, -13.8, -30, C, 6)],
    passages: [va('combles/hall', 'Les combles', -18, -6.4, C, ['seuil', 'telescope']), va('hall/oeil', 'Le hall', -12, -8.8, C, ['seuil']), va('galerie/est', 'La porte peinte', -4, -19.8, C, ['terrasse'], true), va('bois/branche', 'La branche de l’Arbre-Monde', -6, -19.6, C, ['terrasse'], true)],
    modules: [M('asteria', -15.6, -11.6, C, 250, 1.6), M('nimbus', -.5, -16.5, C, 240, 1.4)],
  });

  const FX = -52, FY = 18, FOUD = DM.cercle(FX, FY, 5.5, 16), fp = (az, r) => pol(FX, FY, az, r);
  DM.lieu('foudre', {
    sol: C, voir: ['ile'],
    emprise: [[FOUD, -.2, C + 9.4]],
    batir(V) {
      piece(V, FOUD, 0, C - .2, [porte(...fp(37, 5.5), 1.2, 2.4), fen(...fp(225, 5.5), 1, 2.4, 6), fen(...fp(135, 5.5), 1, 2.4, 12)], { sol: 'pierre', plafond: false });
      piece(V, FOUD, C, 6, [porte(...fp(62, 5.5), 1.4, 2.4, 'or'), fen(...fp(180, 5.5), 1.4, 2.4), fen(...fp(270, 5.5), 1.4, 2.4), fen(...fp(337, 5.5), 1.4, 2.4)], { sol: SOLS.combles, plafond: false, trousSol: [DM.cercle(...fp(315, 3.4), 1.2, 12)] });
      V.rond(FX, FY, C + 6, 5.45, 3.2, { r2: .1, mat: 'toit', cotes: 16 });
      for (let i = 0; i < 84; i++) { const a = i * 17, [x, y] = fp(a, 4.3); V.boite(x, y, i * .25, 1.7, .9, .12, { mat: 'bois', tour: a + 90, aretes: false }); }
      for (const [az, r, e] of [[0, 3.9, 3], [232, 3.6, 3.6]]) { const [x, y] = fp(az, r); V.rond(x, y, C, .65, e, { mat: 'or', cotes: 12 }); V.boule(x, y, C + e + .5, .6, { mat: 'pierre' }); }
      for (let i = 0; i < 5; i++) { const [x, y] = fp(250 + i * 12, 4.7); V.rond(x, y, C + 1.2, .22, .7, { mat: 'verre', cotes: 8 }); }
      V.personne(...fp(20, 2), C);
    },
    vues: [vp('seuil', 'Au milieu des bobines', FX, FY + 3.6, -90, C, 4), vp('escalier', 'Côté escalier', FX - 3.6, FY - 2, 20, C), vp('passerelle', 'Côté passerelle', FX + 3.6, FY - 1.2, 165, C)],
    passages: [va('combles/ouest', 'La passerelle', ...fp(62, 4.4), C, ['seuil', 'escalier']), va('cathedrale/ouest', 'L’escalier de la tour', ...fp(315, 3.4), C, ['seuil', 'passerelle'])],
    modules: [M('egide', FX, FY - .5, C, 180, 1.4)],
  });

  /* ============================================================ SOUS-SOL */
  const S = -8;
  const CAVE = [[17, -33], [34, -33], [34, -21], [50, -21], [50, 9], [30, 9], [30, -21], [17, -21]];
  DM.lieu('caves', {
    sol: S, voir: [],
    emprise: [[CAVE, S - .2, -3]],
    batir(V) {
      piece(V, CAVE, S, 4.8, [porte(30, 0, 2, 3, 'or'), porte(17, -27, 1.4, 2.4, 'pierre'), porte(23, -33, 1.2, 2.2, 'bois'), porte(50, 4, 1.8, 2.6, 'bleu'), porte(40, 9, 1.6, 2.6, 'pierre'), porte(40, -21, 1.4, 2.4)], { sol: SOLS.cave, mat: 'pierre', plafond: 'pierre' });
      for (const x of [35, 45]) for (const y of [-14, -6, 2]) V.rond(x, y, S, .5, 4.8, { mat: 'pierre', cotes: 8 }); for (const y of [-14, -6, 2]) { poutre(V, [30.4, y, S + 3], [35, y, S + 4.6], .4, 'pierre'); poutre(V, [35, y, S + 4.6], [45, y, S + 4.6], .4, 'pierre'); poutre(V, [45, y, S + 4.6], [49.6, y, S + 3], .4, 'pierre'); }
      for (const y of [-10, -8, -2]) disque(V, 48.6, y, S + .85, .85, 'bois', 90, 1.8, 12); for (const x of [40.5, 43.5, 46.5]) disque(V, x, 7.6, S + .85, .85, 'bois', 0, 1.8, 12);
      for (const [x, y, r] of [[20, -30, .9], [22, -24, .7], [26, -30.5, 1.1], [31, -27, .6], [19, -27, .45]]) { V.rond(x, y, S, r * .3, r, { mat: 'carton', cotes: 8 }); V.rond(x, y, S + r, r, r * .5, { r2: .1, mat: 'violet', cotes: 10 }); }
      for (const [a, b] of [[[24, -26], [31, -22]], [[31, -22], [34, -14]], [[34, -14], [31, -4]], [[34, -14], [38, -2]], [[38, -2], [34, 4]], [[24, -26], [22, -31]], [[24, -26], [30, -28]]]) poutre(V, [...a, S + .1], [...b, S + .1], .18, 'vert');
      /* le puits de plongée : margelle ronde, eau noire, échelle, scaphandre */
      V.rond(41.5, -12, S, 1.8, .7, { mat: 'pierre', cotes: 16, ouvert: true }); V.rond(41.5, -12, S + .08, 1.75, .3, { mat: 'nuit', cotes: 16 });
      for (const d of [-.3, .3]) poutre(V, [40.1, -12 + d, S + .35], [39.5, -12 + d, S + 1.5], .09, 'or'); for (let i = 0; i < 4; i++) poutre(V, [40.05 - i * .15, -12.3, S + .45 + i * .28], [40.05 - i * .15, -11.7, S + .45 + i * .28], .07, 'or');
      V.rond(44.2, -10.4, S, .34, 1.15, { mat: 'sombre', cotes: 10 }); V.boule(44.2, -10.4, S + 1.5, .36, { mat: 'or' }); disque(V, 43.85, -10.4, S + 1.5, .17, 'verre', 90);
      V.personne(38, -2, S);
    },
    vues: [vp('escalier', 'Au milieu des voûtes', 32, 7, -60, S), vp('champignons', 'La champignonnière', 20, -30, 20, S), vp('tonneaux', 'Les tonneaux', 47, -18, 120, S), vp('cheminee', 'Le pied de la cheminée', 31.5, -23.5, 195, S)],
    passages: [va('porte/seuil', 'La porte aux sept clés', 30.8, 0, S, ['escalier', 'tonneaux']), va('hall/pied', 'L’escalier du hall', 40, -20.2, S, ['escalier', 'tonneaux', 'champignons']),
      va('salon/ras', 'La cheminée', 17.8, -27, S, ['champignons', 'cheminee'], true), va('bois', 'La souche', 23, -32.2, S, ['champignons'], true), va('jardins', 'Le puits', 40, 8.2, S, ['tonneaux', 'escalier'], true), va('jetee', 'Le tunnel de verre', 49.2, 4, S, ['escalier'], true)],
    modules: [M('mycelium:foret', 24, -26, S, 315, 1.4), M('abysses:l10', 40.5, -8.6, S, 220, 1.5)],
  });

  const PORTE = R(17, -3.5, 13, 7);
  DM.lieu('porte', {
    sol: S, voir: ['cube'],
    emprise: [[PORTE, S - .2, -3]],
    batir(V) {
      piece(V, PORTE, S, 4.8, [trou(17, -1.4, 2.4, 3.6), trou(17, 1.75, 2.6, 2.6, .9), porte(30, 0, 2, 3, 'or')], { sol: SOLS.cave, mat: 'pierre', plafond: 'pierre' });
      /* la porte, ouverte dans la maquette ; ses sept serrures au-dessus ; le grand hublot */
      for (const s of [-1, 1]) V.boite(17.4, -1.4 + s * 1.4, S, .5, .35, 3.9, { mat: 'or' }); V.boite(17.4, -1.4, S + 3.6, .5, 3.15, .6, { mat: 'or' }); V.boite(18.4, -2.9, S, 2, .15, 3.5, { mat: 'bois' });
      for (let i = 0; i < 7; i++) disque(V, 17.7, -2.6 + i * .4, S + 3.9, .15, ['or', 'carton', 'bleu', 'feu', 'vert', 'violet', 'rose'][i], 90);
      V.pose(new T.TorusGeometry(1.45, .18, 8, 28).rotateY(PI / 2), 17.35, 1.75, S + 2.2, { mat: 'or', aretes: false });
      V.boite(24, 3, S, 3, .5, .5, { mat: 'bois' }); V.personne(22.5, 1.2, S);
    },
    vues: [vp('seuil', 'Devant la porte', 28.5, 0, 180, S), vp('hublot', 'Le grand hublot', 20.5, 2.2, -172, S, -8)],
    passages: [va('caves/escalier', 'Les caves', 29.2, 0, S, ['seuil']), va('cube/balcon-est', 'La salle du cube', 17.8, -1.4, S, ['seuil', 'hublot'])],
  });

  const SALLE = R(-17, -17, 34, 34);
  DM.lieu('cube', {
    sol: S, voir: ['porte'],
    emprise: [[SALLE, -24.2, -2.9]],
    batir(V) {
      piece(V, SALLE, -24, 20.8, [trou(17, -1.4, 2.4, 3.6, 16), trou(17, 1.75, 2.6, 2.6, 16.9)], { sol: 'nuit', mat: 'pierre', plafond: 'nuit' });
      /* le balcon, de plain-pied avec la porte, et son garde-corps */
      const in_ = R(-13.6, -13.6, 27.2, 27.2);
      V.dalle(R(-16.7, -16.7, 33.4, 33.4), S - .25, .25, { mat: 'bois', trous: [in_] });
      in_.forEach((a, i) => { const b = in_[(i + 1) % 4]; poutre(V, [...a, S + 1.05], [...b, S + 1.05], .15); for (let k = .0625; k < 1; k += .125) V.rond(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, S, .08, 1.05, { mat: 'bois', cotes: 6, aretes: false }); });
      /* le cube de verre, sa machine et le sable qui tombe */
      V.boite(0, 0, -24, 16, 16, 1.2, { mat: 'sombre' }); V.boite(0, 0, -22.8, 14.4, 14.4, 16.8, { mat: 'verre' });
      for (const i of [-7.2, 7.2]) for (const j of [-7.2, 7.2]) V.boite(i, j, -22.8, .5, .5, 16.8, { mat: 'or' }); for (const h of [-22.8, -6.4]) for (const i of [-7.2, 7.2]) { V.boite(0, i, h, 14.9, .5, .4, { mat: 'or' }); V.boite(i, 0, h, .5, 13.9, .4, { mat: 'or' }); }
      V.rond(0, 0, -22.8, 5, 5, { r2: .2, mat: 'sable' }); V.rond(0, 0, -6, .15, 2.9, { mat: 'sable', cotes: 8 });
      for (const [x, y, r] of [[-12.4, -11.5, 2.2], [12.4, -11.8, 1.9], [-12.5, 11, 1.6]]) { V.rond(x, y, -24, r, 7, { mat: 'or', cotes: 12 }); V.rond(x, y, -17, r * .5, 2, { mat: 'sombre', cotes: 10 }); }
      V.personne(13.8 + 1, 3, S);
    },
    vues: [vp('balcon-sud', 'Le balcon sud', 0, 14.1, -90, S, -18), vp('balcon-ouest', 'Le balcon ouest', -14.1, 0, 0, S, -18), vp('balcon-est', 'Le balcon est', 14.1, 0, 180, S, -18), vp('balcon-nord', 'Le balcon nord', 0, -14.1, 90, S, -18), vp('angle', 'Dans l’angle', -14.2, 14.2, -45, S, -20)],
    passages: [va('porte/hublot', 'La porte aux sept clés', 16, -1.4, S, ['balcon-est', 'balcon-sud'])],
  });
})();
