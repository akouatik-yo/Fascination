/* Le Blob · Saint-Flocon : les bâtiments, chacun sa silhouette. Plan : SAINT-FLOCON.md §2. */
(function (R) {
'use strict';
const BL = R.BL, T = R.THREE, K = BL.bourgKit, P = BL.bourgPeindre, PI = Math.PI, ton = K.ton;
const KRAFT = '#c9a56c', CREME = '#f4e8cc';

BL.bourgBati = (S) => {
  const { A, A2, B, E, E2, D, al } = S, C = A.cases;
  /* le couvercle : la façade du Palace se bâtit à part pour pouvoir basculer */
  S.couvercle = (oui) => { for (const X of [B, E, E2]) X.calque(oui ? 'couvercle' : ''); };
  const boite = (x, y, z, l, h, p, c, r, o) => B.boite(x, y, z, l, h, p, r || C.blanc, c, Object.assign({ al }, o));
  const barre = (p, q, e, c) => B.barre(p, q, e, C.blanc, c);
  const solide = (x0, x1, y0, y1, z0, z1, qui) => S.solides.push({ genre: 'boite', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, l: x1 - x0, h: y1 - y0, p: z1 - z0, qui });
  S.solide = solide; let noms = 0;

  /* une face de bâtiment : repère local, z vers l'extérieur */
  const surFace = (b, f, fn) => { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, F = { f: [cx, b.z1, 0, b.x1 - b.x0], a: [cx, b.z0, PI, b.x1 - b.x0], g: [b.x0, cz, -PI / 2, b.z1 - b.z0], d: [b.x1, cz, PI / 2, b.z1 - b.z0] }[f];
    const m = new T.Matrix4().makeRotationY(F[2]).setPosition(F[0], 0, F[1]), monde = (u, y, z) => new T.Vector3(u, y, z).applyMatrix4(m);
    const lid = b.couvercle && f === 'f'; if (lid) S.couvercle(true); for (const X of [B, E, E2, D]) X.pousser(F[0], 0, F[1], F[2]); fn(F[3], monde, m); for (const X of [B, E, E2, D]) X.tirer(); if (lid) S.couvercle(false); };
  const volet = (b, m, u, y, l, h) => S.volets.push({ id: b.id, m: m.clone().multiply(new T.Matrix4().compose(new T.Vector3(u, y + h / 2, .38), new T.Quaternion(), new T.Vector3(l, h, 1))) });

  /* lumière sur le pavé devant une ouverture : flaque + traînée du vernis */
  const flaque = (l, y, c, force, long) => { const k = (v) => '#' + new T.Color(c).multiplyScalar(v).getHexString(); const q = (r, a, b_, lg, v) => D.quad([-lg, a, b_[0]], [lg, a, b_[0]], [lg, a, b_[1]], [-lg, a, b_[1]], r, k(v));
    q(C.halo, .045, [l * .8 + 3, -1.6], l * .75, .42 * force); D.quad([-l * .55, .055, long], [l * .55, .055, long], [l * .55, .055, .1], [-l * .55, .055, .1], C.reflet, k(1.05 * force)); };

  const fenetre = (b, m, u, bas, lf, hf, nuit, o) => { const r = C[nuit ? 'fenN' : 'fen' + (noms++ % 3)]; E.quad([u - lf / 2, bas, .06], [u + lf / 2, bas, .06], [u + lf / 2, bas + hf, .06], [u - lf / 2, bas + hf, .06], r, nuit ? '#ffffff' : '#fff6ea');
    boite(u, bas - .24, .22, lf + .5, .22, .5, o.clair || CREME); boite(u, bas + hf + .02, .12, lf + .36, .18, .3, o.clair || CREME);
    if (o.volets) for (const s of [-1, 1]) { B.pousser(u + s * (lf / 2), bas, .1, s * .28); boite(s * lf * .27, 0, .04, lf * .5, hf, .14, o.volets); for (let i = 1; i < 5; i++) boite(s * lf * .27, i * hf / 5, .13, lf * .38, .07, .08, ton(o.volets, -.35)); B.tirer(); }
    if (o.fleurs && !nuit && bas > 3) { boite(u, bas - .22, .42, lf + .2, .26, .34, '#9a5032'); for (let i = 0; i < 6; i++) S.boule(u - lf / 2 + .15 + i * (lf - .3) / 5, bas + .12 + al() * .1, .5, .18, i % 2 ? '#d63a4e' : '#4f8a3e'); }
    volet(b, m, u, bas, lf, hf); };

  const auvent = (u, y, l, av, c1, c2, ch) => { ch = ch || .75; const n = Math.max(4, Math.round(l / .8)); for (let i = 0; i < n; i++) { const a = u - l / 2 + l * i / n, b_ = u - l / 2 + l * (i + 1) / n, c = i % 2 ? c2 : c1; B.quad([a, y - ch, av], [b_, y - ch, av], [b_, y, .1], [a, y, .1], C.blanc, c); B.quad([b_, y - ch, av], [a, y - ch, av], [a, y, .1], [b_, y, .1], C.blanc, ton(c, -.45)); B.tri([[a, y - ch, av + .01], [(a + b_) / 2, y - ch - (ch < .6 ? .3 : .5), av + .06], [b_, y - ch, av + .01]], [[C.blanc.u0, C.blanc.v0], [C.blanc.u1, C.blanc.v0], [C.blanc.u1, C.blanc.v1]], c); }
    for (const s of [-1, 1]) barre([u + s * (l / 2 - .1), y - ch, av], [u + s * (l / 2 - .1), y - ch - .95, .1], .09, '#4a4048'); };

  const vitrine = (b, m, monde, v) => { const y = v.y == null ? .7 : v.y, u = v.u || 0; const nom = 'vit' + (noms++);
    P.vitrine(A, nom, v.l, v.h, v, al);
    const sa = v.saillie || 0; if (sa) { for (const X of [B, E, D]) X.pousser(0, 0, sa); for (const s of [-1, 1]) { const a = u + s * v.l / 2; E.quad([a, y, s > 0 ? .12 : -sa], [a, y, s > 0 ? -sa : .12], [a, y + v.h, s > 0 ? -sa : .12], [a, y + v.h, s > 0 ? .12 : -sa], C.fen2); }
      boite(u, y + v.h + .25, -sa / 2 + .2, v.l + .9, .3, sa + .8, v.toitBaie || '#6c5c70', C.tuiles, { ppc: 15 }); boite(u, 0, -sa / 2, v.l + .4, y - .4, sa + .2, v.bois || '#6e3f28', C.bois); }
    E.quad([u - v.l / 2, y, .12], [u + v.l / 2, y, .12], [u + v.l / 2, y + v.h, .12], [u - v.l / 2, y + v.h, .12], C[nom]);
    const bc = v.bois || '#6e3f28'; boite(u, y - .4, .28, v.l + .7, .4, .6, bc); boite(u, y + v.h, .22, v.l + .7, .3, .46, bc); for (const s of [-1, 1]) boite(u + s * (v.l / 2 + .16), y, .18, .32, v.h, .38, bc);
    if (v.auvent) { const s_ = v.saillie; if (s_) for (const X of [B]) X.pousser(0, 0, 0); auvent(u, y + v.h + (s_ ? .62 : .55), v.l + .8, s_ ? .75 : 1.25, v.auvent[0], v.auvent[1] || CREME, s_ ? .35 : .75); if (s_) B.tirer(); }
    B.pousser(u, 0, 0); E.pousser(u, 0, 0); D.pousser(u, 0, 0); flaque(v.l, y, v.couleur || '#ffa04a', v.force || 1, v.long || Math.min(9, 4 + v.l * .5)); B.tirer(); E.tirer(); D.tirer();
    if (!b.couvercle) D.quad([u - v.l * .75, y - 1.2, .5], [u + v.l * .75, y - 1.2, .5], [u + v.l * .75, y + v.h + 1.2, .5], [u - v.l * .75, y + v.h + 1.2, .5], C.halo, '#3a1c08');
    if (sa) for (const X of [B, E, D]) X.tirer();
    const w = monde(u, y + v.h / 2, .7 + sa), col = new T.Color(v.couleur || '#ffb45c'); S.vitrines.push({ x: w.x, y: w.y, z: w.z, couleur: [col.r, col.g, col.b], force: (v.force || 1) * v.l / 6, l: v.l, h: v.h, qui: b.id });
    volet(b, sa ? m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, sa)) : m, u, y, v.l, v.h); };

  const enseigne = S.enseigne = (nom, l, h, lignes, fond, encre, o) => { P.enseigne(A2, nom, l, h, lignes, fond, encre, al, o); return A2.cases[nom]; };
  /* panneau peint ; penché vers la caméra (incl) pour que ses lettres se lisent d'en haut */
  const panneau = S.panneau = (r, x, y, z, l, h, c, incl, bt) => { bt = bt || E2; incl = incl == null ? .72 : incl; const dz = Math.sin(incl) * h / 2; for (const X of [B, bt]) X.pousser(x, y, z + dz, 0, -incl); boite(0, 0, 0, l + .35, h + .35, .4, c || KRAFT); bt.quad([-l / 2, .17, .23], [l / 2, .17, .23], [l / 2, .17 + h, .23], [-l / 2, .17 + h, .23], r, '#f4e8d6'); for (const X of [B, bt]) X.tirer(); };

  /* ── murs : carton peint, tranches visibles aux angles ── */
  const murs = (b) => { const w = b.x1 - b.x0, d = b.z1 - b.z0;
    for (const f of b.faces || 'fagd') surFace(b, f, (L, monde, m) => {
      const o = b.f && b.f[f], trou = o && o.trou;
      let r = null, fen = [];
      if (o && (f === 'f' || o.trou)) { const nom = 'fac_' + b.id + '_' + f; fen = P.facade(A, nom, L, b.h, Object.assign({ c: b.c, clair: b.clair, brique: b.brique }, o), al); r = C[nom]; }
      else if (o) { fen = (o.fen || []).map(([cx, bas, lf, hf, nuit]) => [cx - L / 2, bas, lf, hf, nuit]); for (const [u, bas, lf, hf] of fen) boite(u, bas - .1, 0, lf + .5, hf + .3, .08, b.clair || CREME); for (const et of o.etages || []) boite(0, et - .15, 0, L, .3, .2, b.clair || CREME); boite(0, 0, 0, L, .9, .16, ton(b.c, -.3)); }
      const pan = (u0, u1, y0, y1) => { let q = r; if (r) q = { u0: r.u0 + (r.u1 - r.u0) * (u0 / L + .5), u1: r.u0 + (r.u1 - r.u0) * (u1 / L + .5), v0: r.v0 + (r.v1 - r.v0) * y0 / b.h, v1: r.v0 + (r.v1 - r.v0) * y1 / b.h }; else q = B.part(C.crepi, u1 - u0, y1 - y0, 16, al);
        B.quad([u0, y0, 0], [u1, y0, 0], [u1, y1, 0], [u0, y1, 0], q, r ? '#ffffff' : ton(b.c, f === 'a' ? -.06 : -.02)); };
      if (trou) { const [tu, tl, th] = trou; pan(-L / 2, tu - tl / 2, 0, b.h); pan(tu + tl / 2, L / 2, 0, b.h); pan(tu - tl / 2, tu + tl / 2, th, b.h); } else pan(-L / 2, L / 2, 0, b.h);
      for (const [u, bas, lf, hf, nuit] of fen) fenetre(b, m, u, bas, lf, hf, nuit, { volets: o.volets, fleurs: o.fleurs, clair: b.clair });
      for (const v of (b.vit || [])) if (v.face === f) vitrine(b, m, monde, v);
      if (b.sur && b.sur[f]) b.sur[f](L, monde, m);
    });
    for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) B.boite(x, 0, z, .3, b.h + .1, .3, C.carton, '#e6d2ae', { entier: true });
    S.pieds.push([b.x0, b.x1, b.z0, b.z1]); };

  /* ── toits ── */
  const bord = (p, q) => barre(p, q, .34, '#d9b67c');
  const pignonBas = (b, y, hr, rot, c) => { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, long = rot ? d : w, larg = rot ? w : d;
    B.pousser(cx, 0, cz, rot ? PI / 2 : 0);
    const h2 = long / 2 + (b.deb || .4), l2 = larg / 2 + .6, pente = [[-l2, y - .25], [0, y + hr], [l2, y - .25]];
    const rv = B.part(C.tuiles, long + 1, Math.hypot(l2, hr), 17, al);
    B.quad([-h2, y - .25, -l2], [-h2, y + hr, 0], [h2, y + hr, 0], [h2, y - .25, -l2], rv, c);
    B.quad([-h2, y + hr, 0], [-h2, y - .25, l2], [h2, y - .25, l2], [h2, y + hr, 0], rv, c);
    for (const x of [-long / 2, long / 2]) { const pts = [[x, y, -larg / 2], [x, y + hr - .1, 0], [x, y, larg / 2]]; if (x < 0) pts.reverse(); const u = C.crepi; const uv = [[u.u0, u.v0], [u.u0 + (u.u1 - u.u0) * .2, u.v0 + (u.v1 - u.v0) * .25], [u.u0 + (u.u1 - u.u0) * .4, u.v0]]; B.tri([pts[0], pts[1], pts[2]], uv, b.c); }
    for (const x of [-h2, h2]) { bord([x, y - .25, -l2], [x, y + hr, 0]); bord([x, y + hr, 0], [x, y - .25, l2]); }
    barre([-h2, y - .3, l2], [h2, y - .3, l2], .34, '#77808c'); barre([-h2, y - .3, -l2], [h2, y - .3, -l2], .34, '#77808c');
    for (let x = -h2 + .4; x < h2; x += .9) B.tour(x, y + hr - .2, 0, [[0, 0], [.34, .1], [.2, .45], [0, .5]], 6, C.blanc, ton(c, -.2));
    B.tirer(); };
  const chemin = (x, y, z, h, fume) => { boite(x, y, z, 1.3, h, 1.1, '#e0c4b4', C.brique, { ppc: 26 }); boite(x, y + h, z, 1.6, .3, 1.4, CREME); for (const s of [-.3, .3]) B.cyl(x + s, y + h + .3, z, .24, .6, C.blanc, '#b2603c', 7); if (fume) S.fumees.push([x, y + h + 1.1, z]); };
  S.chemin = chemin;
  const gouttiere = (b) => barre([b.x1 + .25, b.h, b.z1 + .25], [b.x1 + .25, 0, b.z1 + .25], .28, '#7d8894');

  /* toit plat à acrotère */
  const plat = (b, c, rel) => { boite((b.x0 + b.x1) / 2, b.h - .1, (b.z0 + b.z1) / 2, b.x1 - b.x0, .15, b.z1 - b.z0, c || '#6a6470', C.crepi, { faces: 'h' });
    const e = .5, h = rel || .9; for (const [x, z, l, p] of [[(b.x0 + b.x1) / 2, b.z0 + e / 2, b.x1 - b.x0, e], [(b.x0 + b.x1) / 2, b.z1 - e / 2, b.x1 - b.x0, e], [b.x0 + e / 2, (b.z0 + b.z1) / 2, e, b.z1 - b.z0], [b.x1 - e / 2, (b.z0 + b.z1) / 2, e, b.z1 - b.z0]]) { boite(x, b.h - .05, z, l + .1, h, p + .1, b.c, C.crepi); boite(x, b.h + h - .05, z, l + .45, .25, p + .45, CREME); } };

  const maison = S.maison = (b) => { murs(b); if (b.toit) b.toit(b); if (!b.creux) solide(b.x0, b.x1, 0, b.hs || b.h, b.z0, b.z1, b.id); return b; };
  return { boite, barre, solide, surFace, fenetre, vitrine, auvent, enseigne, panneau, murs, pignonBas, chemin, gouttiere, plat, maison, bord, flaque };
};
})(typeof window !== 'undefined' ? window : globalThis);
