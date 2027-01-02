/* Poupée · les modèles en volumes : la petite salle de jeu, la maison (notre manoir en coupe), les petites pièces, le personnage. Sans three : des tableaux de triangles à couleur de sommet.
   Décor provisoire : le jour où la pièce calculée existe, la maison peinte prend la place de celle-ci (voir NOTES.md). */
(function (r) {
  'use strict';
  const PO = r.PO;
  const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  /* un lot de triangles : position, normale, couleur, [lueur propre, numéro d'objet (pour la secousse)] */
  class Lot {
    constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.num = 0; this.nb = 0; this.M = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]; this.pile = []; }
    objet() { this.num = ++this.nb; return this; }
    fixe() { this.num = 0; return this; }   /* les murs, eux, ne sautent pas quand on secoue */
    /* repère local : translation puis échelle et rotation autour de y */
    dans(x, y, z, s, ry, f) { const a = this.M, c = Math.cos(ry || 0), sn = Math.sin(ry || 0), b = [[c * s, 0, sn * s, x], [0, s, 0, y], [-sn * s, 0, c * s, z]]; this.pile.push(a); this.M = a.map((l) => [0, 1, 2, 3].map((j) => l[0] * b[0][j] + l[1] * b[1][j] + l[2] * b[2][j] + (j === 3 ? l[3] : 0))); f(this); this.M = this.pile.pop(); return this; }
    tri(P, N, col, e) {
      const M = this.M, c = typeof col === 'number' ? hex(col) : col;
      for (let i = 0; i < 3; i++) { const p = P[i], n = N[i]; for (const l of M) this.p.push(l[0] * p[0] + l[1] * p[1] + l[2] * p[2] + l[3]); const q = M.map((l) => l[0] * n[0] + l[1] * n[1] + l[2] * n[2]), d = Math.hypot(...q) || 1; this.n.push(q[0] / d, q[1] / d, q[2] / d); this.c.push(...c); this.e.push(e || 0, this.num); }
    }
    quad(a, b, c, d, col, e) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; this.tri([a, b, c], [n, n, n], col, e); this.tri([a, c, d], [n, n, n], col, e); return this; }
    boite(x, y, z, l, h, p, col, e) { const a = x - l / 2, b = x + l / 2, c = y - h / 2, d = y + h / 2, f = z - p / 2, g = z + p / 2;
      return this.quad([a, c, g], [b, c, g], [b, d, g], [a, d, g], col, e).quad([b, c, f], [a, c, f], [a, d, f], [b, d, f], col, e).quad([a, c, f], [a, c, g], [a, d, g], [a, d, f], col, e).quad([b, c, g], [b, c, f], [b, d, f], [b, d, g], col, e).quad([a, d, g], [b, d, g], [b, d, f], [a, d, f], col, e).quad([a, c, f], [b, c, f], [b, c, g], [a, c, g], col, e); }
    /* solide de révolution autour de y : profil [[rayon, hauteur]...] ; ex, ez : aplatissement */
    tour(x, y, z, prof, col, e, seg = 12, ex = 1, ez = 1) {
      for (let i = 0; i + 1 < prof.length; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], nr = h1 - h0, ny = r0 - r1;
        for (let s = 0; s < seg; s++) { const a = s / seg * 2 * Math.PI, b = (s + 1) / seg * 2 * Math.PI, P = (q, rr, h) => [x + Math.sin(q) * rr * ex, y + h, z + Math.cos(q) * rr * ez], N = (q) => [Math.sin(q) * nr / ex, ny, Math.cos(q) * nr / ez];
          if (r0 > 1e-6) this.tri([P(a, r0, h0), P(b, r0, h0), P(b, r1, h1)], [N(a), N(b), N(b)], col, e); if (r1 > 1e-6) this.tri([P(a, r0, h0), P(b, r1, h1), P(a, r1, h1)], [N(a), N(b), N(a)], col, e); } }
      return this;
    }
    boule(x, y, z, ra, col, e, seg = 12, ex = 1, ey = 1, ez = 1) { const pr = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI; pr.push([Math.max(0, Math.cos(a)) * ra, Math.sin(a) * ra * ey]); } return this.tour(x, y, z, pr, col, e, seg, ex, ez); }
    cyl(x, y, z, r0, r1, h, col, e, seg = 10) { return this.tour(x, y, z, [[0, 0], [r0, 0], [r1, h], [0, h]], col, e, seg); }
    /* anneau dans le plan xy (axe z) */
    anneau(x, y, z, R, e2, col, e, de = 0, a = 2 * Math.PI, seg = 20) { for (let i = 0; i < seg; i++) { const q = de + a * i / seg, s = de + a * (i + 1) / seg, P = (t, ra, dz) => [x + Math.cos(t) * ra, y + Math.sin(t) * ra, z + dz]; this.quad(P(q, R - e2, e2), P(q, R + e2, e2), P(s, R + e2, e2), P(s, R - e2, e2), col, e); this.quad(P(q, R + e2, e2), P(q, R + e2, -e2), P(s, R + e2, -e2), P(s, R + e2, e2), col, e); this.quad(P(q, R - e2, -e2), P(q, R - e2, e2), P(s, R - e2, e2), P(s, R - e2, -e2), col, e); } return this; }
    disque(x, y, z, R, col, e, seg = 20, ry = 1) { for (let i = 0; i < seg; i++) { const q = 2 * Math.PI * i / seg, s = 2 * Math.PI * (i + 1) / seg, n = [0, 0, 1]; this.tri([[x, y, z], [x + Math.cos(q) * R, y + Math.sin(q) * R * ry, z], [x + Math.cos(s) * R, y + Math.sin(s) * R * ry, z]], [n, n, n], col, e); } return this; }
  }
  PO.Lot = Lot;
  const BOIS = 0x6b3a22, BOIS2 = 0x8a5230, CIRE = 0x4a2616, LAITON = 0xd9a648, VELOURS = 0x8c1f33, NUIT = 0x1c2550, CREME = 0xf2e0bd, LAINE = 0xe8d9c4;

  /* ---- les lueurs (billboards additifs) : [x, y, z, taille, r, v, b, groupe de bougie 0..3 ou -1, dérive] ---- */
  const lueur = (L, x, y, z, t, col, g = -1, d = 0) => { const c = hex(col); L.push([x, y, z, t, c[0], c[1], c[2], g, d]); };
  PO.BOUGIES = [[-3.55, 1.72, -3.2], [0, 3.47, -1.9], [3.55, 1.72, -3.2], [-2.75, .62, -1.5]];
  const bougie = (S, L, x, y, z, g) => { S.objet(); S.cyl(x, y - .04, z, .13, .1, .05, LAITON, .15).cyl(x, y, z, .035, .035, .2, CREME, .25); lueur(L, x, y + .27, z, .07, 0xfff0b0, g); lueur(L, x, y + .28, z, .34, 0x803c10, g); };

  /* ---- la petite salle de jeu (la coque et ses jouets), repère de la pièce ---- */
  PO.salleDeJeu = (S, L) => {
    const J = PO.JEU; S.dans(-J.x / PO.K, -J.y / PO.K, -J.z / PO.K, 1 / PO.K, 0, (q) => PO.rebord(q, L, J));
    for (let i = 0; i < 16; i++) { const x = -4 + i * .5; for (let j = 0; j < 4; j++) { const z0 = -j * 1.25 - (i % 2) * .6, z1 = Math.max(-5, z0 - 1.25), za = Math.min(0, z0); if (za > z1) S.quad([x, 0, za], [x + .497, 0, za], [x + .497, 0, z1], [x, 0, z1], [BOIS, BOIS2, CIRE, BOIS][(i * 3 + j * 5) % 4]); } if (i % 2) S.quad([x, 0, 0], [x + .497, 0, 0], [x + .497, 0, -.6], [x, 0, -.6], BOIS2); }
    /* murs, plafond */
    S.fixe();
    S.quad([-4, 0, -5], [4, 0, -5], [4, 4.5, -5], [-4, 4.5, -5], 0x28305e);
    S.quad([-4, 0, 0], [-4, 0, -5], [-4, 4.5, -5], [-4, 4.5, 0], 0x2a2650).quad([4, 0, -5], [4, 0, 0], [4, 4.5, 0], [4, 4.5, -5], 0x2a2650);
    S.quad([-4, 4.5, 0], [-4, 4.5, -5], [4, 4.5, -5], [4, 4.5, 0], 0x1a1430);
    for (const x of [-2.7, -.9, .9, 2.7]) S.boite(x, 4.42, -2.5, .16, .16, 5, CIRE);
    for (const s of [-1, 1]) { S.boite(s * 3.97, .55, -2.5, .06, 1.1, 5, BOIS); S.boite(s * 3.94, 1.13, -2.5, .1, .07, 5, LAITON, .1);
      for (let i = 0; i < 6; i++) S.boite(s * 3.93, .55, -.45 - i * .82, .05, .75, .5, CIRE);
      /* étagère et livres */
      S.boite(s * 3.75, 1.55, -3.2, .5, .06, 1.5, BOIS2); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) S.boite(s * 3.78, 1.58 + .16, -2.6 - i * .14, .32, .26 + (i % 3) * .05, .11, [VELOURS, 0x2f6b55, 0x31427e, LAITON][i % 4]); }
    S.boite(0, .06, -4.96, 8, .12, .08, CIRE);
    /* les deux fenêtres sur la nuit : ni lune ni croissant, des étoiles et une aurore */
    for (const s of [-1, 1]) { const x = s * 3.38, ciel = (y) => [.06 + .05 * y / 3, .10 + .10 * Math.max(0, 1 - Math.abs(y - 2.4) * 1.4), .24 + .05 * y / 3];
      for (let i = 0; i < 8; i++) S.quad([x - .46, .8 + i * .3, -4.98], [x + .46, .8 + i * .3, -4.98], [x + .46, 1.1 + i * .3, -4.98], [x - .46, 1.1 + i * .3, -4.98], ciel(.15 + i * .38), 1);
      S.disque(x, 3.2, -4.975, .46, ciel(2.6), 1); S.anneau(x, 3.2, -4.96, .49, .04, CIRE, 0, 0, Math.PI, 14);
      for (const dx of [-.49, 0, .49]) S.boite(x + dx, 2, -4.95, .05, 2.45, .04, CIRE); for (const y of [.78, 2, 3.2]) S.boite(x, y, -4.95, 1.04, .05, .05, CIRE);
      for (let i = 0; i < 14; i++) S.disque(x - .4 + (i * .37 % .8), 1 + (i * .71 % 2.4), -4.94, .008 + (i % 3) * .003, 0xdfe8ff, 1, 5);
    }
    /* guirlandes */
    for (let i = 0; i <= 46; i++) { const x = -3.9 + i * .17, y = 4.12 - .22 * Math.abs(Math.sin(i * .41)); lueur(L, x, y, -4.85, .028, 0xffd27a); lueur(L, x, y, -4.86, .11, 0x50300c); }
    /* tapis-étang */
    S.fixe();
    S.tour(0, .004, -1.7, [[1.9, 0], [1.9, .012], [0, .012]], VELOURS, 0, 30, 1, .62); S.tour(0, .017, -1.7, [[1.55, 0], [0, .001]], 0x1f4a63, 0, 30, 1, .62); S.tour(0, .019, -1.7, [[1.2, 0], [1.15, .002]], LAITON, .2, 30, 1, .62);
    for (let i = 0; i < 7; i++) { const a = i * 2.3, x = Math.cos(a) * (.4 + i * .1), z = -1.7 + Math.sin(a) * .5; S.objet().boule(x, .025, z, .09, [0xe8743b, 0xd9a648, 0x6fb5a8][i % 3], .15, 8, 1.7, .12, .8); }
    /* les bougies */
    PO.BOUGIES.forEach(([x, y, z], g) => { if (g !== 1) bougie(S, L, x, y, z, g); });
    for (const s of [-1, 1]) S.boite(s * 3.55, 1.64, -3.2, .34, .06, .34, BOIS2);
    S.cyl(-2.75, 0, -1.5, .2, .06, .6, CIRE);
    /* cabane de coussins, cheval à bascule, cubes, balle, borne, train de cubes */
    S.objet(); S.tour(-3.45, 0, -3.9, [[.85, 0], [.5, .8], [0, 1.45]], 0x35406f, 0, 7); S.tour(-3.45, 0, -3.9, [[.86, .02], [.74, .2]], LAITON, .15, 7); lueur(L, -3.45, .45, -3.45, .3, 0x70400c);
    S.disque(-3.45, .32, -3.06, .26, 0xffc36a, .9, 12, 1.25);
    for (const [x, z, c] of [[-3.3, -2.6, VELOURS], [-2.85, -2.3, 0xc98a3a], [-3.45, -1.9, 0x31427e]]) S.objet().boule(x, .16, z, .27, c, 0, 10, 1.2, .55, 1);
    S.objet().dans(3.0, 0, -2.1, 1, -.5, (q) => { q.anneau(0, .62, 0, .6, .035, VELOURS, .1, 4.15, 1.12, 10); q.boule(0, .52, 0, .22, CREME, 0, 12, 1.5, .9, .8); for (const dx of [-.22, .22]) q.cyl(dx, .06, 0, .04, .05, .34, CREME); q.tour(.27, .6, 0, [[.09, 0], [.07, .3]], CREME); q.boule(.36, .95, 0, .13, CREME, 0, 10, 1.35, .9, .8); q.boule(.24, .98, 0, .1, CIRE, 0, 8, .7, 1.4, .8); q.boite(-.04, .73, 0, .3, .07, .4, VELOURS); q.boule(-.33, .56, 0, .1, CIRE, 0, 8, 1.2, 1, .7); });
    for (const [x, y, z, c, a] of [[3.08, .17, -3.25, VELOURS, .3], [3.48, .17, -3.15, 0x2f6b55, -.2], [3.28, .5, -3.22, LAITON, .5], [3.76, .17, -3.45, 0x31427e, .1]]) S.objet().dans(x, y, z, 1, a, (q) => q.boite(0, 0, 0, .33, .33, .33, c).boite(0, 0, .17, .19, .19, .01, CREME, .1));
    S.objet().boule(1.95, .22, -1.1, .22, VELOURS, .05, 14); S.anneau(1.95, .22, -1.1, .215, .018, CREME, .1);
    S.objet().dans(3.55, 0, -4.35, 1, -.5, (q) => { q.boite(0, .75, 0, .62, 1.5, .5, 0x22275a); q.boite(0, 1.12, .26, .46, .36, .02, 0x8fe0ff, .9); q.boite(0, .82, .3, .52, .06, .16, VELOURS); q.boite(0, 1.6, 0, .64, .16, .52, LAITON, .4); }); lueur(L, 3.4, 1.15, -3.95, .42, 0x183c60);
    /* la voie de laiton qui fait le tour, sur ses viaducs */
    S.fixe();
    for (const dz of [-.05, .05]) { S.boite(0, 3.02, -4.72 + dz, 7.6, .025, .025, LAITON, .3); for (const s of [-1, 1]) S.boite(s * (3.72 - dz), 3.02, -2.6, .025, .025, 4.25, LAITON, .3); }
    for (let i = 0; i < 38; i++) S.boite(-3.65 + i * .197, 3, -4.72, .05, .015, .17, CIRE);
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) S.boite(s * 3.72, 3, -.6 - i * .21, .17, .015, .05, CIRE);
  };
  /* le lustre-manège (mobile), autour de son axe (0, y, -1.9) */
  PO.lustre = (S, L) => {
    S.cyl(0, 3.95, 0, .015, .015, .6, LAITON, .3); S.tour(0, 3.55, 0, [[0, 0], [.62, .06], [.66, .14], [.3, .3], [0, .46]], LAITON, .2, 20); S.anneau(0, 3.5, 0, .1, .03, VELOURS, .2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI, x = Math.sin(a) * .64, z = Math.cos(a) * .64; S.cyl(x, 3.69, z, .025, .025, .14, CREME, .3); lueur(L, x, 3.87, z, .045, 0xfff0b0, 1); lueur(L, x, 3.88, z, .2, 0x703408, 1); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * Math.PI + .4; S.dans(Math.sin(a) * .44, 0, Math.cos(a) * .44, 1, a + Math.PI / 2 - Math.PI / 2, (q) => { q.cyl(0, 3.05, 0, .01, .01, .5, LAITON, .4); q.boule(0, 3.12, 0, .09, CREME, .15, 10, 1.6, .85, .8); q.boule(.15, 3.25, 0, .055, CREME, .15, 8, 1.3, 1, .8); q.tour(.09, 3.12, 0, [[.045, 0], [.035, .13]], CREME, .15, 8); q.boule(.1, 3.24, 0, .045, VELOURS, .1, 6); for (const dx of [-.08, .08]) q.cyl(dx, 2.96, 0, .015, .02, .14, CREME, .15, 6); }); }
  };
  /* les rideaux : un pan par côté de fenêtre ; ouvert = serré sur le bord */
  PO.rideau = (S) => { for (let i = 0; i < 4; i++) S.tour(.04 + i * .07, .72, -4.88, [[.055, 0], [.03, 1.2], [.062, 2.85]], i % 2 ? VELOURS : 0x741a2c, 0, 8, 1, .7); S.boite(.14, 3.6, -4.87, .34, .12, .12, LAITON, .2); };
  /* le petit train, à l'origine, tourné vers +x */
  PO.train = (S, L) => { S.boite(.08, .13, 0, .3, .09, .14, VELOURS, .25); S.tour(.16, .14, 0, [[0, 0], [.06, 0], [.06, .1], [0, .13]], 0x222438, .1); S.cyl(.2, .24, 0, .022, .035, .09, LAITON, .4); S.boite(-.02, .24, 0, .14, .13, .15, VELOURS, .25).boite(-.02, .33, 0, .18, .025, .18, LAITON, .4);
    for (let w = 1; w <= 3; w++) { const x = -.09 - w * .27; S.boite(x, .18, 0, .23, .15, .14, [0x31427e, 0x2f6b55, LAITON][w - 1], .2).boite(x, .27, 0, .25, .025, .16, LAITON, .4); for (const dx of [-.06, .04]) S.boite(x + dx, .19, .072, .065, .06, .004, 0xffd98a, 1); }
    for (let i = 0; i < 9; i++) S.disque(.18 - i * .13, .07, .085, .035, 0x1a1a22, 0, 8); lueur(L, .25, .18, .05, .1, 0x806020); };

  /* ---- la maison de poupée ---- */
  PO.maison = (S, L) => {
    S.fixe();
    const Z = PO.ZM, P = PO.K * 5, zc = Z - P / 2, H = 4.5 * PO.K, BORD = 0x9c6236;
    const occ = (x, rang) => PO.CASES.some((c) => Math.abs(c.x - x) < .1 && c.y === .55 + rang * .62);
    /* le meuble */
    S.boite(0, .27, zc - .03, 5.65, .52, P + .16, BOIS); S.boite(0, .545, zc, 5.75, .03, P + .2, LAITON, .1);
    for (let i = -2; i <= 2; i++) { S.boite(i * 1.1, .28, Z + .065, .92, .36, .02, CIRE); S.boule(i * 1.1, .29, Z + .09, .03, LAITON, .4, 8); }
    /* murs et planchers autour de chaque case */
    for (const c of PO.CASES) {
      for (const s of [-1, 1]) S.boite(c.x + s * .526, c.y + H / 2, zc, .05, H + .058, P, BORD);
      S.boite(c.x, c.y + H + .028, zc, 1.1, .054, P, BORD); S.boite(c.x, c.y - .013, zc, 1.1, .024, P, BORD);
      if (c.sorte !== 'jeu') { S.boite(c.x, c.y + H / 2, Z - P - .008, 1.0, H, .004, 0x120c1c); lueur(L, c.x, c.y + H - .07, Z + .02, .2, 0x3a2408); lueur(L, c.x, c.y + H - .03, Z + .02, .022, 0xffe0a0); }
      S.boite(c.x, c.y + H + .029, Z + .012, 1.1, .02, .02, LAITON, .25);
      for (const s of [-1, 1]) { S.boite(c.x + s * .525, c.y + H / 2, Z + .015, .018, H, .02, LAITON, .2); S.boule(c.x + s * .525, c.y + H + .029, Z + .02, .025, LAITON, .5, 8); }
    }
    /* toits en pignon, cheminées, lucarnes */
    const pignon = (x, y, l, h, col) => { const a = [x - l / 2, y, Z - .02], b = [x + l / 2, y, Z - .02], c = [x, y + h, Z - .02]; S.tri([a, b, c], [[0, 0, 1], [0, 0, 1], [0, 0, 1]], BORD);
      for (const [p, q] of [[a, c], [c, b]]) { S.quad([p[0], p[1] + .02, Z + .06], [q[0], q[1] + .02, Z + .06], [q[0], q[1] + .02, Z - P], [p[0], p[1] + .02, Z - P], col, .08); S.quad([p[0], p[1] - .03, Z + .065], [q[0], q[1] - .03, Z + .065], [q[0], q[1] + .03, Z + .065], [p[0], p[1] + .03, Z + .065], LAITON, .2); } S.boule(x, y + h + .06, Z, .04, LAITON, .6, 8); };
    const toit = .55 + 2 * .62 + H + .06;
    pignon(0, toit, 1.25, 1.05, 0x2f3a6e); pignon(-1.1, toit, 1.15, .55, 0x2f3a6e); pignon(1.1, toit, 1.15, .55, 0x2f3a6e);
    for (const x of [-1.5, .75, 1.45]) S.boite(x, toit + .42, Z - .3, .13, .45, .13, VELOURS).boite(x, toit + .66, Z - .3, .17, .04, .17, LAITON, .2);
    for (const x of [-1.1, 1.1]) { S.disque(x, toit + .2, Z + .01, .09, 0xffcf78, .95, 12); S.anneau(x, toit + .2, Z + .02, .095, .014, LAITON, .2); }
    /* la rosace */
    const ry = toit + .38, T = [0xff6fa8, 0x8f7bff, 0x5fd0ff, 0xffc04d, 0x7fe0a0, 0xff8a5f];
    S.disque(0, ry, Z + .005, .31, 0x2a1d4a, .6); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; S.disque(Math.cos(a) * .19, ry + Math.sin(a) * .19, Z + .012, .07, T[i % 6], .95, 8); } S.disque(0, ry, Z + .02, .075, 0xfff0c0, 1, 10); S.anneau(0, ry, Z + .025, .31, .022, LAITON, .3); lueur(L, 0, ry, Z + .1, .6, 0x281840);
    /* la tour de l'observatoire */
    const ty = .55 + 2 * .62 + H + .06;
    S.tour(-2.2, ty, Z - .33, [[.5, 0], [.56, .06], [.18, .75], [0, 1.15]], 0x2f3a6e, .05, 10, 1, .7); S.cyl(-2.2, ty + 1.1, Z - .33, .012, .012, .22, LAITON, .5); S.boule(-2.2, ty + 1.33, Z - .33, .045, LAITON, .8, 8);
    for (const rang of [0, 1]) if (!occ(-2.2, rang)) { S.boite(-2.2, .55 + rang * .62 + H / 2, zc - .05, 1.0, H + .05, P - .1, 0x8a6a4a); for (const dx of [-.22, .22]) { S.boite(-2.2 + dx, .55 + rang * .62 + .26, Z - .09, .16, .26, .02, 0xffc56a, .95); S.disque(-2.2 + dx, .55 + rang * .62 + .39, Z - .079, .08, 0xffc56a, .95, 10); S.boite(-2.2 + dx, .55 + rang * .62 + .28, Z - .075, .012, .3, .01, CIRE); } }
    /* la grande verrière, au-dessus de la serre */
    const vy = .55 + H + .06;
    for (let i = -3; i <= 3; i++) S.anneau(2.2, vy + .3, Z - .02, .06, .008, LAITON, .4, 0, Math.PI, 2);
    for (const rr of [.48, .33, .18]) S.anneau(2.2, vy + .45, Z - .03, rr, .012, 0x9fe6c0, .55, 0, Math.PI, 14);
    for (let i = -4; i <= 4; i++) S.boite(2.2 + i * .12, vy + .22, Z - .04, .012, .45, .012, 0x9fe6c0, .5);
    for (let i = 0; i < 26; i++) S.boule(2.2 + Math.sin(i * 7.3) * .42, vy + .03 + (i * .137 % .4), Z - .12 - (i % 3) * .04, .06 + (i % 3) * .015, [0x2f7a48, 0x4a9a50, 0x276a58][i % 3], .08, 7, 1, .7, 1);
    for (let i = 0; i < 8; i++) S.boule(2.2 + Math.sin(i * 3.1) * .36, vy + .08 + (i * .21 % .36), Z - .05, .022, [0xff8ab0, 0xffd060][i % 2], .6, 6);
    lueur(L, 2.2, vy + .3, Z + .05, .5, 0x103a24);
    /* un rebord, un escalier miniature posé devant le meuble */
    for (let i = 0; i < 5; i++) S.boite(.55 - i * .09, .03 + i * .1, Z + .22 - i * .035, .1, .06, .13, BOIS2, .08).boite(.55 - i * .09, .064 + i * .1, Z + .22 - i * .035, .11, .01, .14, LAITON, .3);
    for (const x of [-2.78, -1.65, 1.65, 2.78]) { S.boite(x, .585, Z + .08, .045, .045, .045, LAITON, .5); lueur(L, x, .63, Z + .08, .05, 0xffd080); }
  };

  /* ---- les petites pièces en volumes (repère de la boîte 8 × 4,5 × 5) ---- */
  const coque = (q, sol, mur, cote) => { q.quad([-4, 0, 0], [4, 0, 0], [4, 0, -5], [-4, 0, -5], sol); q.quad([-4, 0, -5], [4, 0, -5], [4, 4.5, -5], [-4, 4.5, -5], mur); q.quad([-4, 0, 0], [-4, 0, -5], [-4, 4.5, -5], [-4, 4.5, 0], cote || mur).quad([4, 0, -5], [4, 0, 0], [4, 4.5, 0], [4, 4.5, -5], cote || mur); q.quad([-4, 4.5, 0], [-4, 4.5, -5], [4, 4.5, -5], [4, 4.5, 0], 0x201830); q.boite(0, .1, -4.96, 8, .2, .08, CIRE); };
  const lampe = (q, Lg, x, y, z, col) => { q.cyl(x, y - .5, z, .16, .04, .5, LAITON, .2); q.tour(x, y, z, [[.45, 0], [.22, .42], [0, .44]], col, .85, 12); Lg(x, y + .1, z + .1, 1.1, 0x704018); };
  const PETITES = {
    galerie(q, Lg) { coque(q, CIRE, 0x3a2848); for (let i = -7; i <= 7; i++) if (Math.abs(i) > 1) q.cyl(i * .5, 0, -1, .06, .06, 1, LAITON, .2); for (const s of [-1, 1]) q.boite(s * 2.4, 1.05, -1, 3, .14, .14, BOIS2);
      q.tour(0, .4, -2.6, [[0, 0], [.95, .15], [1, .8], [.12, 1.65], [1, 2.5], [.95, 3.15], [0, 3.3]], 0xffd27a, .55, 16); q.tour(0, .42, -2.55, [[0, 0], [.82, .1], [.7, .6], [0, 1]], 0xffb534, .95, 14); q.cyl(0, 2.05, -2.6, .03, .03, 1.1, 0xffc850, 1); for (const y of [.25, 3.7]) q.cyl(0, y, -2.6, 1.2, 1.2, .18, LAITON, .25); for (const s of [-1, 1]) q.cyl(s * 1.05, .3, -2.6, .07, .07, 3.5, LAITON, .25); Lg(0, 1.6, -1.4, 2.4, 0x6a4208);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { q.boite(s * (2 + i * .55), 2.6 - i * .15, -4.94, .42, .55, .06, LAITON, .2); q.disque(s * (2 + i * .55), 2.62 - i * .15, -4.9, .13, 0x7a5a8a, .3, 10, 1.3); } },
    chambre(q, Lg) { coque(q, BOIS, 0x44608a); q.boite(.9, .55, -3.6, 3.2, .45, 1.9, CREME).boite(.9, .82, -3.3, 3.22, .22, 1.4, 0xb9d4ee).boite(2.55, 1.1, -3.6, .18, 1.5, 2, BOIS2).boite(-.75, .7, -3.6, .18, .8, 2, BOIS2); q.boule(1.95, 1, -3.6, .5, LAINE, 0, 12, .8, .45, 1.4); q.boule(1.75, 1.2, -3.5, .26, 0xe8b48a, 0, 10); q.tour(1.85, 1.33, -3.5, [[.27, 0], [.1, .3], [0, .42]], VELOURS, .1); q.boule(1.85, 1.77, -3.5, .09, LAINE, .2, 8);
      q.boite(-2.4, 2.5, -4.95, 1.5, 1.7, .05, 0x101c44, 1); for (let i = 0; i < 26; i++) q.disque(-3.1 + (i * .413 % 1.4), 1.7 + (i * .283 % 1.6), -4.9, .025, 0xe8f0ff, 1, 6); q.boite(-2.4, 2.5, -4.88, .08, 1.7, .04, CREME).boite(-2.4, 2.5, -4.88, 1.5, .08, .04, CREME).boite(-2.4, 1.6, -4.85, 1.8, .14, .2, 0xeef4ff, .3);
      q.boite(-2.9, .45, -2.6, .8, .9, .8, BOIS2); q.cyl(-2.9, .9, -2.6, .05, .05, .25, CREME, .4);
      q.tour(-.2, .004, -1.9, [[2, 0], [2, .02], [0, .02]], VELOURS, 0, 24, 1, .6); q.tour(-.2, .025, -1.9, [[1.5, 0], [0, .005]], 0xe0c078, .05, 24, 1, .6);
      /* l'armoire entrouverte, l'ours, les pantoufles, le mobile d'étoiles */
      q.boite(3.25, 1.5, -4.5, 1.25, 3, .7, CIRE).boite(2.95, 1.5, -4.13, .55, 2.75, .05, BOIS2).boite(3.56, 1.5, -4.13, .55, 2.75, .05, BOIS2); for (const x of [3.15, 3.36]) q.boule(x, 1.5, -4.06, .05, LAITON, .5, 6); q.disque(2.98, 2.5, -4.09, .06, 0xffe080, 1, 8); q.disque(3.1, 2.5, -4.09, .06, 0xffe080, 1, 8);
      q.boule(-1.7, .34, -2.7, .34, 0xb8824a, .06, 12, 1, 1.1, .9); q.boule(-1.7, .86, -2.65, .27, 0xb8824a, .06, 12); q.boule(-1.7, .79, -2.42, .11, CREME, .08, 8); q.boule(-1.7, .83, -2.31, .035, CIRE, 0, 6); for (const s of [-1, 1]) { q.boule(-1.7 + s * .22, 1.08, -2.65, .1, 0xb8824a, .06, 8); q.boule(-1.7 + s * .1, .93, -2.41, .035, 0x201418, 0, 6); q.boule(-1.7 + s * .36, .4, -2.6, .13, 0xb8824a, .06, 8); q.boule(-1.7 + s * .24, .13, -2.35, .15, 0xb8824a, .06, 8); }
      for (const x of [.1, .55]) q.boule(x, .09, -2.35, .14, 0x8c3a5a, .1, 8, 1, .6, 1.7);
      for (let i = 0; i < 7; i++) { const x = -1 + i * .55, y = 3.4 - (i % 3) * .28; q.boite(x, (y + 4.4) / 2, -3.2, .012, 4.4 - y, .012, LAITON, .3); q.disque(x, y, -3.19, .1, 0xffd878, 1, 5); }
      for (const [x, y, c] of [[.4, 2.7, 0x2f6b55], [1.35, 2.95, VELOURS], [2.1, 2.6, 0x31427e]]) q.boite(x, y, -4.93, .6, .72, .05, LAITON, .25).boite(x, y, -4.9, .46, .58, .03, c, .2).boule(x, y - .05, -4.86, .13, CREME, .25, 8, 1, 1, .2); },
    bains(q, Lg) { for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const x = -4 + i * .8, z = -j * .84; q.quad([x, 0, z], [x + .8, 0, z], [x + .8, 0, z - .84], [x, 0, z - .84], (i + j) % 2 ? 0x2a5a70 : CREME); } q.quad([-4, 0, -5], [4, 0, -5], [4, 4.5, -5], [-4, 4.5, -5], 0x4f9a98).quad([-4, 0, 0], [-4, 0, -5], [-4, 4.5, -5], [-4, 4.5, 0], 0x3d7a80).quad([4, 0, -5], [4, 0, 0], [4, 4.5, 0], [4, 4.5, -5], 0x3d7a80);
      q.tour(.3, .35, -3.2, [[0, 0], [1.1, .05], [1.45, 1.05], [1.56, 1.15], [1.4, 1.18]], 0xf4efe6, .06, 18, 1.15, .7); for (const s of [-1, 1]) for (const t of [-1, 1]) q.boule(.3 + s * 1.15, .22, -3.2 + t * .55, .2, LAITON, .3, 8, 1, 1.2, 1);
      for (let i = 0; i < 34; i++) q.boule(.3 + Math.sin(i * 2.4) * (i * .04), 1.48 + Math.abs(Math.sin(i * 5.1)) * .18, -3.2 + Math.cos(i * 2.4) * (i * .018), .15 + (i % 4) * .04, 0xf6fbff, .3, 8); q.anneau(-2.5, 2.6, -4.9, .62, .08, LAITON, .35); q.disque(-2.5, 2.6, -4.93, .6, 0xbfe4ee, .75, 24); q.disque(-2.7, 2.85, -4.91, .12, 0xffffff, 1, 10);
      q.boite(2.6, 2, -4.85, 1.5, .07, .25, LAITON, .25); for (let i = 0; i < 4; i++) q.tour(2.1 + i * .34, 2.04, -4.85, [[.1, 0], [.11, .22], [.04, .3], [.05, .38]], [0x8fd0a0, 0xe090b0, 0x90a8e8, 0xf0c060][i], .35, 8);
      q.cyl(3.1, .9, -4.6, .03, .03, 1.6, LAITON, .3); q.boite(3.1, 1.9, -4.45, .55, 1, .1, VELOURS, .1); for (let i = 0; i < 3; i++) q.boite(3.1, 1.6 + i * .25, -4.39, .56, .06, .01, CREME, .2);
      q.tour(-2.1, .004, -2.2, [[1.1, 0], [1.1, .02], [0, .02]], 0xe8a0a8, 0, 20, 1, .6);
      q.boule(-.5, 1.75, -2.6, .24, 0xffc93a, .25, 10, 1.25, .8, 1); q.boule(-.27, 1.98, -2.6, .15, 0xffc93a, .25, 10); q.boule(-.08, 1.95, -2.6, .07, 0xe8743b, .25, 8, 1.6, .6, 1);
      for (let i = 0; i < 7; i++) q.boule(1.6 + Math.sin(i * 4) * .7, 2.2 + i * .28, -3 + Math.cos(i * 3) * .4, .08 + (i % 3) * .05, 0xbfe8ff, .7, 8); },
    horloge(q, Lg) { coque(q, CIRE, 0x2c2440); const roue = (x, y, z, R, col, n) => { q.anneau(x, y, z, R, R * .09, col, .25); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; q.dans(x + Math.cos(a) * R * 1.13, y + Math.sin(a) * R * 1.13, z, 1, 0, (p) => p.boite(0, 0, 0, R * .16, R * .16, .14, col, .25)); } for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; q.quad([x - Math.cos(a) * R, y - Math.sin(a) * R - .05, z], [x + Math.cos(a) * R, y + Math.sin(a) * R - .05, z], [x + Math.cos(a) * R, y + Math.sin(a) * R + .05, z], [x - Math.cos(a) * R, y - Math.sin(a) * R + .05, z], col, .25); } q.disque(x, y, z + .03, R * .17, CREME, .3, 10); };
      roue(-1.9, 2.1, -4.6, 1.35, LAITON, 16); roue(.35, 1.25, -4.4, .75, 0xb8763a, 11); roue(1.5, 2.9, -4.7, 1.05, 0xc99a50, 14); q.disque(-1.9, 2.1, -4.45, .8, CREME, .55); q.boite(-1.9, 2.35, -4.4, .06, .55, .04, CIRE).boite(-1.7, 2.1, -4.4, .45, .06, .04, CIRE); q.cyl(2.8, 1, -3, .03, .03, 3.5, LAITON, .3); q.boule(2.8, .95, -3, .4, LAITON, .35, 12, 1, 1, .3); },
    cuisine(q, Lg) { for (let i = 0; i < 16; i++) q.quad([-4 + i * .5, 0, 0], [-3.5 + i * .5, 0, 0], [-3.5 + i * .5, 0, -5], [-4 + i * .5, 0, -5], i % 2 ? 0x8a4a30 : 0x73402a); q.quad([-4, 0, -5], [4, 0, -5], [4, 4.5, -5], [-4, 4.5, -5], 0xb98a5a).quad([-4, 0, 0], [-4, 0, -5], [-4, 4.5, -5], [-4, 4.5, 0], 0x9a6a48).quad([4, 0, -5], [4, 0, 0], [4, 4.5, 0], [4, 4.5, -5], 0x9a6a48);
      q.boite(-1.2, .8, -4.4, 2.4, 1.6, 1.1, 0x2a2a3a).boite(-1.2, .75, -3.82, 1.1, .8, .06, 0xff9a30, .95).cyl(-2.1, 1.6, -4.5, .16, .16, 2.9, 0x2a2a3a); q.tour(-.9, 1.6, -4.2, [[.3, 0], [.55, .25], [.52, .6], [.35, .68]], 0xc86a34, .2); for (let i = 0; i < 6; i++) q.boule(-.9 + Math.sin(i * 2) * .25, 2.45 + i * .27, -4.2, .14 + i * .03, 0xe8e4f0, .35, 8); Lg(-1.2, .9, -3.6, 1.2, 0x803008);
      q.boite(1.9, .95, -3, 2.1, .14, 1.2, BOIS2); for (const s of [-1, 1]) q.boite(1.9 + s * .9, .45, -3, .14, .9, 1, CIRE); for (let i = 0; i < 4; i++) q.cyl(1.9, 1.02 + i * .22, -3, .55 - i * .08, .55 - i * .08, .18, i % 2 ? 0xf0b8c0 : CREME, .2, 16); q.boule(1.9, 2, -3, .12, VELOURS, .4, 8);
      for (let i = 0; i < 5; i++) { q.cyl(.6 + i * .6, 3.3, -4.85, .02, .02, .4, CIRE); q.boule(.6 + i * .6, 3.05, -4.85, .22, 0xc86a34, .15, 10, 1, 1, .35); }
      for (const y of [1.55, 2.25]) { q.boite(1.9, y, -4.82, 2.6, .07, .32, BOIS2); for (let i = 0; i < 6; i++) { const x = .85 + i * .42; q.cyl(x, y + .04, -4.82, .13, .13, .3 + (i % 2) * .08, [0xd8503c, 0xe8b040, 0x6a9a50, 0x8a5aa8][(i + (y > 2 ? 2 : 0)) % 4], .3); q.cyl(x, y + .34 + (i % 2) * .08, -4.82, .14, .14, .05, CREME, .15); } }
      q.boite(-2.9, 2.8, -4.95, 1.3, 1.3, .05, 0x101c44, 1); for (let i = 0; i < 12; i++) q.disque(-3.45 + (i * .413 % 1.1), 2.25 + (i * .283 % 1.1), -4.9, .02, 0xe8f0ff, 1, 5); q.boite(-2.9, 2.8, -4.88, .07, 1.3, .03, CREME).boite(-2.9, 2.8, -4.88, 1.3, .07, .03, CREME); for (const s of [-1, 1]) q.tour(-2.9 + s * .75, 2.1, -4.8, [[.22, 0], [.1, .8], [.2, 1.45]], VELOURS, .1, 8, 1, .4);
      q.tour(0, .004, -1.8, [[1.7, 0], [1.7, .02], [0, .02]], 0xd8b070, 0, 20, 1, .55); q.boule(.2, .2, -1.9, .24, 0xd8782c, .08, 10, 1.3, .8, 1); q.boule(.48, .36, -1.75, .15, 0xd8782c, .08, 10); for (const s of [-1, 1]) q.tour(.48 + s * .09, .45, -1.75, [[.06, 0], [0, .12]], 0xd8782c, .08, 6); },
    observatoire(q, Lg) { coque(q, CIRE, 0x141a3c); for (let i = 0; i < 90; i++) q.disque(-3.8 + (i * .917 % 7.6), 1 + (i * .577 % 3.4), -4.93, .012 + (i % 4) * .006, [0xffffff, 0xbfd0ff, 0xffe0a0][i % 3], 1, 6);
      for (const s of [-1, 1, 0]) q.tour(-.2 + s * .55, 0, -3 + (s ? .3 : -.5), [[.07, 0], [.05, 1.4]], BOIS2); for (let i = 0; i < 12; i++) { const t = i / 11; q.boule(-1.3 + t * 2.7, 1.25 + t * 1.5, -3.1, .22 + t * .2, i % 5 === 4 ? VELOURS : LAITON, .25, 12); }
      q.boule(2.6, 1.4, -3.6, .55, 0x31427e, .3, 14); q.anneau(2.6, 1.4, -3.6, .8, .03, LAITON, .4); q.cyl(2.6, 0, -3.6, .25, .06, .85, BOIS); },
  };
  PO.petitePiece = (S, L, c) => {
    const K = PO.K, Lg = (x, y, z, t, col) => lueur(L, x * K + c.x, y * K + c.y, z * K + c.z, t * K, col);
    S.dans(c.x, c.y, c.z, K, 0, (q) => { q.fixe(); PETITES[c.id](q, Lg); });
  };
  /* le rebord de bois au premier plan et les poussières géantes de chaque pièce */
  PO.rebord = (S, L, c) => { const K = PO.K, l = .022, H = 4.5 * K, z = c.z + .006; S.boite(c.x - .5 + l / 2, c.y + H / 2, z, l, H, .014, BOIS2, .06).boite(c.x + .5 - l / 2, c.y + H / 2, z, l, H, .014, BOIS2, .06).boite(c.x, c.y + l * .6, z, 1, l * 1.2, .026, BOIS2, .1).boite(c.x, c.y + H - l / 2, z, 1, l, .014, BOIS2, .04);
    if (c.sorte !== 'jeu') for (let i = 0; i < 9; i++) lueur(L, c.x + Math.sin(i * 12.9) * .42, c.y + .06 + (i * .37 % .42), c.z + .02, .005 + (i % 3) * .006, i % 3 ? 0x8a7040 : 0xc0a058, -1, 1); };
  /* ce qui bouge chez les habitants : la lampe qu'on éteint, la porte qui se ferme, le rideau de douche */
  PO.habitants = {
    lampe: (S, L) => { const c = PO.case('chambre'), K = PO.K; S.dans(c.x, c.y, c.z, K, 0, (q) => lampe(q, (x, y, z, t, col) => lueur(L, x * K + c.x, y * K + c.y, z * K + c.z, t * K, col), -2.9, 1.4, -2.6, 0xffc060)); },
    porte: (S) => { const c = PO.case('cuisine'), K = PO.K; S.boite(.45 * K, 1.15 * K, 0, .9 * K, 2.3 * K, .1 * K, 0x3a6a58, .12); S.boule(.75 * K, 1.1 * K, .1 * K, .08 * K, LAITON, .6, 8); }, portePos: () => { const c = PO.case('cuisine'), K = PO.K; return [c.x - 3.75 * K, c.y, c.z - 4.8 * K]; },
    petit: (S) => { const K = PO.K; S.dans(0, 0, 0, K, 0, (q) => { q.boule(0, .35, 0, .35, 0x8a7a9a, .2, 10, 1, 1, .6); q.boule(0, .8, 0, .25, 0xc9b8d0, .2, 10); for (const s of [-1, 1]) q.boule(s * .18, 1.03, 0, .1, 0xc9b8d0, .2, 8); }); },
  };

  /* le mur de devant, qu'on ne voit qu'en se retournant : une grande fenêtre en arc (tourné vers l'intérieur) */
  PO.murFenetre = (S) => {
    const X = 2.55, Y0 = .62, Y1 = 2.45, mur = 0x2a2650, q = (x0, y0, x1, y1) => S.quad([x1, y0, 0], [x0, y0, 0], [x0, y1, 0], [x1, y1, 0], mur);
    q(-7, -2, -X, 7); q(X, -2, 7, 7); q(-X, -2, X, Y0); q(-X, Y1 + 1.75, X, 7);
    const haut = (x) => Y1 + 1.75 * Math.sqrt(Math.max(0, 1 - (x / X) * (x / X)));
    for (let i = 0; i < 24; i++) { const a = -X + i * X / 12, b = a + X / 12; S.quad([b, haut(b), 0], [a, haut(a), 0], [a, Y1 + 1.75, 0], [b, Y1 + 1.75, 0], mur); S.quad([b, haut(b) - .09, -.03], [a, haut(a) - .09, -.03], [a, haut(a) + .07, -.03], [b, haut(b) + .07, -.03], BOIS2, .06); }
    for (const s of [-1, 1]) { S.boite(s * X, (Y0 + Y1) / 2, -.05, .17, Y1 - Y0, .1, BOIS2, .06); S.boite(s * 1.5, (Y0 + haut(1.5)) / 2, -.02, .035, haut(1.5) - Y0, .02, CIRE, .05); }
    S.boite(0, Y0, -.14, 2 * X + .4, .14, .3, BOIS2, .08); S.boite(0, Y1, -.02, 2 * X, .05, .03, CIRE, .05);
  };

  /* ---- le personnage : de dos, assis sur son coussin ; à l'origine, il regarde vers -z ---- */
  PO.corps = (S, a) => {
    const pull = PO.HABITS[a.habit] || 0x2f7a72;
    S.boule(0, .13, .02, .42, VELOURS, 0, 14, 1.15, .36, 1); S.anneau(0, .14, .02, .01, .02, LAITON, .4);
    S.tour(0, .2, 0, [[0, 0], [.27, .02], [.25, .22], [.17, .52], [.09, .62], [0, .64]], pull, .03, 14, 1, .82);
    for (const s of [-1, 1]) { S.boule(s * .24, .52, -.02, .085, pull, .03, 10, 1, 1.7, 1); S.boule(s * .27, .36, -.14, .065, 0xe9b38c, .02, 8); S.boule(s * .24, .27, -.2, .12, 0x35406f, .02, 10, 1, .65, 1.9); S.boule(s * .3, .25, -.46, .09, CIRE, .05, 8, 1, .8, 1.3); }
    S.tour(0, .76, 0, [[.1, 0], [.16, .045], [.1, .1]], 0xe0a83a, .12, 14); S.boite(.07, .62, .17, .09, .34, .03, 0xe0a83a, .12); for (let i = 0; i < 3; i++) S.boite(.07, .5 + i * .1, .19, .092, .03, .005, VELOURS, .15);
  };
  PO.HABITS = { 'h-redingote': 0x5a2238, 'h-blouse': 0xe8e4dc, 'h-mariniere': 0x2a4a8a, 'h-explo': 0x8a6a34, 'h-scaphandre': 0xb8763a, 'h-magicien': 0x46307a, 'h-salopette': 0x3a66a0, 'h-pull': 0xb8452f };
  /* la tête, à l'origine (centre du crâne), visage vers -z */
  PO.tete = (S, a) => {
    const t = a.tete || '', peau = 0xeebb94, yeux = (y, x, z, ra) => { for (const s of [-1, 1]) { S.boule(s * x, y, z, ra, 0xfdf6ea, .25, 8, 1, 1.1, .6); S.boule(s * x, y, z - ra * .55, ra * .55, 0x2a1a20, 0, 8); S.boule(s * x - ra * .2, y + ra * .25, z - ra * 1.05, ra * .16, 0xffffff, 1, 5); } };
    let haut = .24;
    if (t === 't-hibou') { S.boule(0, 0, 0, .27, 0x8a5a30, .03, 16); for (const s of [-1, 1]) { S.tour(s * .16, .18, 0, [[.08, 0], [0, .17]], 0x6a4020, 0, 8); S.boule(s * .1, .02, -.22, .1, 0xe8cfa0, .1, 10, 1, 1, .5); } yeux(.03, .1, -.27, .055); S.tour(0, -.1, -.27, [[0, 0], [.035, .07]], LAITON, .3, 6); }
    else if (t === 't-renard' || t === 't-chat') { const c = t === 't-chat' ? 0x24202e : 0xd8702c; S.boule(0, 0, 0, .25, c, .03, 16, 1.06, .95, 1); for (const s of [-1, 1]) { S.tour(s * .15, .16, 0, [[.1, 0], [0, .24]], c, 0, 7); S.tour(s * .15, .18, -.03, [[.055, 0], [0, .16]], 0xf0a8a0, .1, 6); } S.boule(0, -.08, -.22, .11, t === 't-chat' ? 0x3a3448 : CREME, .05, 10, 1.2, .75, 1); S.boule(0, -.05, -.33, .03, 0x201418, 0, 6); yeux(.04, .1, -.22, .045); haut = .22; }
    else if (t === 't-grenouille') { S.boule(0, -.04, 0, .26, 0x5aa850, .04, 16, 1.2, .8, 1); for (const s of [-1, 1]) S.boule(s * .17, .18, -.02, .11, 0x5aa850, .04, 10); yeux(.2, .17, -.11, .06); S.boule(0, -.1, -.22, .1, 0xcfe8a0, .1, 10, 1.6, .25, .6); haut = .2; }
    else if (t === 't-theiere') { S.boule(0, -.02, 0, .26, 0x7fb8d8, .08, 16, 1.08, .95, 1); S.anneau(-.3, 0, 0, .11, .028, 0x7fb8d8, .1); S.tour(.28, -.08, 0, [[.06, 0], [.03, .16], [.04, .24]], 0x7fb8d8, .1, 8); S.anneau(0, .03, 0, .01, .01, LAITON, 0); S.boule(0, .27, 0, .06, LAITON, .4, 8); yeux(0, .09, -.25, .045); haut = .21; }
    else if (t === 't-scaphandre') { S.boule(0, 0, 0, .29, 0xc88a40, .12, 18); for (const s of [-1, 1]) S.anneau(s * .1, .04, .28, .065, .018, LAITON, .3); S.anneau(0, .02, -.29, .14, .03, LAITON, .3); S.disque(0, .02, -.285, .13, 0x8fd8e8, .6, 14); yeux(.04, .06, -.3, .03); S.anneau(0, -.25, 0, .02, .02, LAITON, .3); haut = .28; }
    else if (t === 't-ampoule') { S.boule(0, .03, 0, .24, 0xfff0a8, .75, 16, 1, 1.1, 1); S.cyl(0, -.3, 0, .11, .13, .11, 0x9a9aa8, .1); yeux(.06, .09, -.23, .04); haut = .27; }
    else if (t === 't-galet') { S.boule(0, -.03, 0, .27, 0x8a8a94, .03, 14, 1.15, .82, 1); yeux(.04, .09, -.24, .065); haut = .17; }
    else {
      const cheveux = { 't-fille': 0xc87830, 't-garcon': 0x5a3418, 't-dame': 0x2a1c28, 't-papi': 0xd8d8e0, 't-homme': 0x3a2418, 't-mamie': 0xc8c0d0, 't-ado': 0x7a4a24, 't-rousse': 0xd8501c }[t] || 0x6a3a1c;
      S.boule(0, 0, 0, .225, peau, .03, 16); for (const s of [-1, 1]) S.boule(s * .225, -.02, 0, .05, peau, .03, 8, .6, 1, 1); S.boule(0, .04, .05, .238, cheveux, .05, 16, 1.03, 1, .95); S.boule(0, .16, -.06, .17, cheveux, .05, 12, 1.15, .6, 1.1);
      if (t === 't-fille' || t === 't-rousse') for (const s of [-1, 1]) { S.boule(s * .24, -.08, .08, .09, cheveux, .05, 10, .9, 1.3, .9); S.boule(s * .21, .02, .1, .04, LAITON, .3, 8); }
      if (t === 't-mamie' || t === 't-dame') S.boule(0, .22, .14, .11, cheveux, .05, 10);
      if (!a.tete) { S.boule(.02, .25, .04, .045, cheveux, .05, 8, 1, 2, 1); }
      yeux(.0, .08, -.205, .036); S.anneau(0, -.085, -.224, .045, .006, 0x8a3a34, .1, Math.PI + .5, Math.PI - 1, 7); S.boule(0, -.07, -.225, .022, 0xe89a80, .05, 6); for (const s of [-1, 1]) S.boule(s * .12, -.07, -.18, .035, 0xf09080, .05, 8, 1, .7, .4);
    }
    const c = a.coiffe;
    if (c === 'c-haut') { S.cyl(0, haut - .06, 0, .23, .23, .03, 0x22202c).cyl(0, haut - .04, 0, .14, .16, .25, 0x22202c).cyl(0, haut - .02, 0, .147, .147, .05, VELOURS, .2, 14); }
    else if (c === 'c-explo' || c === 'c-canotier') { S.cyl(0, haut - .07, 0, .3, .3, .025, c === 'c-explo' ? 0xb89a60 : 0xe8c878, .05, 16); S.tour(0, haut - .06, 0, [[.17, 0], [.15, .12], [0, .15]], c === 'c-explo' ? 0xb89a60 : 0xe8c878, .05, 14); }
    else if (c === 'c-bonnet') { S.tour(0, haut - .1, 0, [[.23, 0], [.19, .13], [0, .22]], 0x2f6b9a, .08, 14); S.boule(0, haut + .15, 0, .07, LAINE, .15, 10); }
    else if (c === 'c-sorciere') { S.cyl(0, haut - .07, 0, .3, .3, .02, 0x36245a, .05, 16); S.tour(0, haut - .06, 0, [[.17, 0], [.07, .24], [0, .42]], 0x36245a, .05, 12); }
    else if (c === 'c-champi') for (let i = 0; i < 6; i++) { const q = i / 6 * 6.28; S.cyl(Math.sin(q) * .13, haut - .08, Math.cos(q) * .13, .02, .015, .1, CREME); S.tour(Math.sin(q) * .13, haut + .02, Math.cos(q) * .13, [[.06, 0], [0, .05]], 0xd84a34, .3, 8); }
    else if (c === 'c-pompier') { S.tour(0, haut - .1, 0, [[.25, 0], [.2, .12], [0, .19]], LAITON, .15, 14); S.boite(0, haut + .08, 0, .04, .06, .34, VELOURS, .2); }
    else if (c === 'c-perruque') for (let i = 0; i < 16; i++) S.boule(Math.sin(i * 2.4) * .2, haut - .04 - (i % 5) * .07, Math.abs(Math.cos(i * 2.4)) * .18, .08, 0xeae6f0, .1, 8);
  };
  PO.chat = (S) => { S.boule(0, .14, 0, .17, 0x26222e, .04, 12, 1, 1.05, 1.2); S.boule(0, .34, -.08, .11, 0x26222e, .04, 12); for (const s of [-1, 1]) { S.tour(s * .06, .41, -.08, [[.04, 0], [0, .09]], 0x26222e, 0, 6); S.boule(s * .04, .36, -.18, .018, 0xffd34a, 1, 6); } S.anneau(.12, .1, .12, .14, .025, 0x26222e, .04, -1, 3.4, 12); };
  PO.chaussette = (S) => { S.cyl(0, 0, 0, .07, .08, .3, 0xe86a5a, .35); S.boule(.08, .03, 0, .09, 0xe86a5a, .35, 10, 1.5, .8, 1); S.cyl(0, .22, 0, .083, .083, .07, CREME, .3); };
})(typeof window !== 'undefined' ? window : globalThis);
