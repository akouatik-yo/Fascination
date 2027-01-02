/* Poupée · les rares choses dessinées en vrai par-dessus les images : le petit personnage et le petit train. Sans three : des tableaux de triangles à couleur de sommet.
   Chaque sommet porte une matière : 0 laine mate, 1 bois peint et verni, 2 laine tricotée, 3 œil verni, 4 laiton. */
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
  /* la normale des solides de révolution, lissée d'un anneau à l'autre : le bois tourné ne montre pas de facettes */
  Lot.prototype.tour = function (x, y, z, prof, col, e, seg = 28, ex = 1, ez = 1) {
    seg = Math.max(6, Math.round(seg * (PO.finesse || 1)));
    const N = prof.map((_, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], nr = b[1] - a[1], ny = a[0] - b[0], d = Math.hypot(nr, ny) || 1; return [nr / d, ny / d]; });
    for (let i = 0; i + 1 < prof.length; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1];
      for (let s = 0; s < seg; s++) { const a = s / seg * 2 * Math.PI, b = (s + 1) / seg * 2 * Math.PI, P = (q, rr, h) => [x + Math.sin(q) * rr * ex, y + h, z + Math.cos(q) * rr * ez], n = (q, j) => [Math.sin(q) * N[j][0] / ex, N[j][1], Math.cos(q) * N[j][0] / ez];
        if (r0 > 1e-6) this.tri([P(a, r0, h0), P(b, r0, h0), P(b, r1, h1)], [n(a, i), n(b, i), n(b, i + 1)], col, e); if (r1 > 1e-6) this.tri([P(a, r0, h0), P(b, r1, h1), P(a, r1, h1)], [n(a, i), n(b, i + 1), n(a, i + 1)], col, e); } }
    return this;
  };
  Lot.prototype.boule = function (x, y, z, ra, col, e, seg = 28, ex = 1, ey = 1, ez = 1) { const pr = [], nb = (PO.finesse || 1) < 1 ? 6 : 16; for (let i = 0; i <= nb; i++) { const a = -Math.PI / 2 + i / nb * Math.PI; pr.push([Math.max(0, Math.cos(a)) * ra, Math.sin(a) * ra * ey]); } return this.tour(x, y, z, pr, col, e, seg, ex, ez); };

  const LAITON = 0xd9a648, VELOURS = 0x8c1f33, CREME = 0xf2e0bd, CIRE = 0x4a2616;
  const MAT = 0, VERNI = 1, LAINE = 2, OEIL = 3, OR = 4;
  PO.HABITS = { 'h-redingote': 0x6e2a46, 'h-blouse': 0xe8e4dc, 'h-mariniere': 0x2a4a8a, 'h-explo': 0x8a6a34, 'h-scaphandre': 0xb8763a, 'h-magicien': 0x46307a, 'h-salopette': 0x3a72b0, 'h-pull': 0xc0503a };
  /* ---- le corps : un enfant assis en tailleur sur son coussin ; à l'origine, il regarde vers -z ; une unité = un mètre ---- */
  PO.corps = (S, a) => {
    const pull = PO.HABITS[a.habit] || 0x2f7a72;
    /* le coussin de velours à bouton, galon d'or, glands */
    S.tour(0, 0, .02, [[0, 0], [.40, .012], [.47, .07], [.44, .13], [.30, .16], [0, .14]], VELOURS, MAT, 40);
    S.tour(0, .064, .02, [[.472, 0], [.484, .012], [.472, .024]], LAITON, OR, 40);
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + Math.PI / 4; S.boule(Math.sin(q) * .475, .075, .02 + Math.cos(q) * .475, .028, LAITON, OR, 10); S.tour(Math.sin(q) * .49, .005, .02 + Math.cos(q) * .49, [[.03, 0], [.012, .06]], LAITON, OR, 10); }
    /* le buste : un pull en tricot, ou l'habit du portrait */
    S.tour(0, .14, 0, [[0, 0], [.17, .005], [.215, .05], [.20, .17], [.16, .30], [.115, .37], [.05, .40]], pull, LAINE, 32, 1, .82);
    S.tour(0, .19, 0, [[.219, 0], [.222, .02], [.214, .045]], CREME, LAINE, 32, 1, .82);
    for (const s of [-1, 1]) {
      /* bras et mains posées sur les genoux */
      S.boule(s * .165, .45, -.01, .072, pull, LAINE, 20); S.boule(s * .205, .37, -.06, .062, pull, LAINE, 20, 1, 1.25, 1); S.boule(s * .205, .30, -.13, .055, pull, LAINE, 20, 1, 1, 1.25);
      S.tour(s * .20, .285, -.18, [[.046, 0], [.048, .02], [.04, .04]], CREME, LAINE, 16); S.boule(s * .185, .285, -.22, .044, 0xeeb48a, VERNI, 18, 1, .8, 1.1);
      /* jambes croisées, chaussettes rayées, souliers vernis */
      S.boule(s * .17, .185, -.08, .095, 0x35406f, LAINE, 20, 1.15, .75, 1.3); S.boule(s * .25, .175, -.22, .072, 0x35406f, LAINE, 20, 1.1, .85, 1.3);
      for (let i = 0; i < 4; i++) S.boule(s * (.20 - i * .045), .17, -.31 - i * .012, .055, i % 2 ? CREME : VELOURS, LAINE, 16);
      S.boule(s * .035, .168, -.37, .062, CIRE, VERNI, 20, 1.35, .85, 1);
    }
    /* l'écharpe, son pan qui pend dans le dos */
    S.tour(0, .495, 0, [[.06, 0], [.125, .012], [.132, .045], [.10, .075], [.06, .08]], 0xe0a83a, LAINE, 28);
    for (let i = 0; i < 6; i++) S.tour(.055 + i * .004, .47 - i * .05, .14 + i * .012, [[.0, 0], [.048, .004], [.048, .048], [0, .05]], i % 2 ? VELOURS : 0xe0a83a, LAINE, 12, 1, .32);
    for (let i = -2; i <= 2; i++) S.tour(.076 + i * .018, .19, .205, [[.004, 0], [.006, .03]], 0xe0a83a, LAINE, 6);
  };
  /* la pile de coussins qui le met à la hauteur de sa maison */
  PO.pile = (S) => { for (const [y, r, c, dx] of [[-.15, .50, 0x2f3f7a, .03], [-.29, .52, 0x2f6b55, -.04], [-.43, .54, 0x6e2a46, .02], [-.55, .60, 0x2f3f7a, -.02]]) { S.tour(dx, y, .03, [[0, 0], [r * .82, .01], [r, .07], [r * .9, .14], [0, .15]], c, LAINE, 36); S.tour(dx, y + .062, .03, [[r + .002, 0], [r + .012, .012], [r + .002, .024]], LAITON, OR, 36); } };
  /* un bougeoir de laiton posé au bord de la commode (la flamme est vive) */
  PO.bougeoir = (S) => { S.tour(0, 0, 0, [[0, 0], [.075, .004], [.07, .02], [.022, .035], [.017, .09], [.055, .105], [.058, .12], [0, .12]], LAITON, OR, 24); S.tour(0, .12, 0, [[.026, 0], [.024, .15], [.017, .162], [0, .164]], CREME, VERNI, 20); S.tour(0, .282, 0, [[.003, 0], [.002, .025]], 0x201418, MAT, 6); };
  /* ---- la tête (centre du crâne à l'origine, visage vers -z) : grosse, ronde, en bois peint et verni ---- */
  PO.tete = (S, a) => {
    const t = a.tete || '', peau = 0xf0b890;
    const yeux = (y, x, z, ra) => { for (const s of [-1, 1]) { S.boule(s * x, y, z, ra, 0xfdf6ea, OEIL, 20, 1, 1.12, .55); S.boule(s * x * .98, y - ra * .05, z - ra * .42, ra * .66, 0x4a2a16, OEIL, 20, 1, 1.1, .5); S.boule(s * x * .97, y - ra * .05, z - ra * .68, ra * .36, 0x120a0c, OEIL, 14); S.boule(s * x * .97 - ra * .24, y + ra * .3, z - ra * .98, ra * .17, 0xffffff, OEIL, 8); } };
    let haut = .24;
    if (t === 't-hibou') { S.boule(0, 0, 0, .27, 0x8a5a30, VERNI, 36, 1.04, .98, 1); for (const s of [-1, 1]) { S.tour(s * .16, .18, 0, [[.08, 0], [.04, .09], [0, .18]], 0x6a4020, VERNI, 16); S.boule(s * .1, .02, -.22, .11, 0xe8cfa0, VERNI, 24, 1, 1, .45); } yeux(.03, .1, -.27, .062); S.tour(0, -.11, -.275, [[0, 0], [.025, .03], [.035, .07]], LAITON, OR, 10); }
    else if (t === 't-renard' || t === 't-chat') { const c = t === 't-chat' ? 0x2a2636 : 0xd8702c; S.boule(0, 0, 0, .25, c, VERNI, 36, 1.08, .95, 1); for (const s of [-1, 1]) { S.tour(s * .15, .15, 0, [[.105, 0], [.06, .12], [0, .25]], c, VERNI, 16); S.tour(s * .15, .17, -.035, [[.06, 0], [0, .17]], 0xf0a8a0, MAT, 12); S.boule(s * .12, -.07, -.17, .09, t === 't-chat' ? 0x3a3448 : CREME, VERNI, 16, 1.1, .85, .8); } S.boule(0, -.07, -.23, .095, t === 't-chat' ? 0x3a3448 : CREME, VERNI, 20, 1.1, .75, 1.1); S.boule(0, -.045, -.335, .03, 0x201418, OEIL, 12); yeux(.045, .095, -.225, .048); haut = .22; }
    else if (t === 't-grenouille') { S.boule(0, -.04, 0, .26, 0x5aa850, VERNI, 36, 1.2, .82, 1); for (const s of [-1, 1]) S.boule(s * .17, .17, -.02, .115, 0x5aa850, VERNI, 24); yeux(.19, .17, -.11, .068); S.boule(0, -.11, -.22, .11, 0xcfe8a0, VERNI, 24, 1.6, .22, .55); haut = .2; }
    else if (t === 't-theiere') { S.boule(0, -.02, 0, .26, 0x7fb8d8, VERNI, 40, 1.08, .95, 1); for (let i = 0; i < 14; i++) { const q = Math.PI / 2 + i / 13 * Math.PI; S.boule(-.29 + Math.sin(q - Math.PI / 2 + Math.PI) * .10, Math.cos(q - Math.PI / 2) * .11, 0, .028, 0x7fb8d8, VERNI, 10); } S.tour(.27, -.09, 0, [[.065, 0], [.035, .15], [.045, .24]], 0x7fb8d8, VERNI, 16); S.tour(0, .21, 0, [[.13, 0], [.11, .04], [0, .06]], 0x9fd0e8, VERNI, 28); S.boule(0, .29, 0, .045, LAITON, OR, 16); for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283; S.boule(Math.sin(q) * .265, -.11, Math.cos(q) * .245, .024, CREME, VERNI, 8); } yeux(.01, .09, -.255, .05); haut = .2; }
    else if (t === 't-scaphandre') { S.boule(0, 0, 0, .29, 0xc88a40, OR, 40); for (const s of [-1, 1]) S.boule(s * .285, .02, 0, .08, LAITON, OR, 20, .4, 1, 1); S.boule(0, .02, -.215, .15, 0x9fd8e8, OEIL, 28, 1, 1, .5); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283; S.boule(Math.sin(q) * .165, .02 + Math.cos(q) * .165, -.23, .026, LAITON, OR, 10); } yeux(.04, .058, -.285, .032); S.tour(0, -.29, 0, [[.2, 0], [.22, .04], [.17, .07]], LAITON, OR, 32); haut = .28; }
    else if (t === 't-ampoule') { S.boule(0, .03, 0, .24, 0xffe89a, OEIL, 36, 1, 1.1, 1); S.tour(0, -.31, 0, [[.09, 0], [.11, .02], [.095, .045], [.12, .07], [.105, .095], [.13, .11]], 0x9a9aa8, OR, 28); yeux(.06, .09, -.235, .045); haut = .27; }
    else if (t === 't-galet') { S.boule(0, -.03, 0, .27, 0x8a8a94, MAT, 36, 1.16, .84, 1); yeux(.04, .095, -.245, .072); haut = .17; }
    else {
      const cheveux = { 't-fille': 0xc87830, 't-garcon': 0x5a3418, 't-dame': 0x3a2838, 't-papi': 0xd8d8e0, 't-homme': 0x3a2418, 't-mamie': 0xc8c0d0, 't-ado': 0x7a4a24, 't-rousse': 0xd8501c }[t] || 0x7a4420;
      S.boule(0, -.005, 0, .235, peau, VERNI, 40, 1.03, .97, 1); for (const s of [-1, 1]) { S.boule(s * .238, -.025, 0, .055, peau, VERNI, 18, .55, 1, .9); S.boule(s * .252, -.025, -.012, .028, 0xe8987a, MAT, 10, .4, 1, 1); }
      /* la chevelure : une calotte de bois peint, des mèches douces couchées dessus, une frange */
      S.boule(0, .04, .04, .247, cheveux, VERNI, 40, 1.05, .99, .97); S.boule(0, -.04, .075, .21, cheveux, VERNI, 32, 1.06, .95, .95);
      for (let i = 0; i < 17; i++) { const q = -1.76 + i * .22, x = Math.sin(q) * .218, z = .045 + Math.cos(q) * .206; S.boule(x, -.03 - (i % 2) * .012, z, .056, cheveux, VERNI, 16, .9, 1.65 - (i % 3) * .1, .55); }
      for (let i = 0; i < 6; i++) S.boule(-.15 + i * .06, .175 - Math.abs(i - 2.5) * .014, -.165 + Math.abs(i - 2.5) * .02, .052, cheveux, VERNI, 18, 1.1, .62, .9);
      S.boule(.03, .25, .06, .04, cheveux, VERNI, 12, .6, 1.7, .6);
      if (t === 't-fille' || t === 't-rousse') for (const s of [-1, 1]) { S.boule(s * .255, -.09, .07, .08, cheveux, LAINE, 18, .9, 1.2, .9); S.boule(s * .27, -.18, .07, .06, cheveux, LAINE, 16); S.boule(s * .235, -.015, .08, .034, VELOURS, MAT, 12); }
      if (t === 't-mamie' || t === 't-dame') S.boule(0, .24, .13, .11, cheveux, LAINE, 24);
      yeux(-.005, .085, -.205, .047);
      for (const s of [-1, 1]) { S.boule(s * .135, -.075, -.183, .04, 0xf4887c, MAT, 14, 1, .65, .35); for (let i = 0; i < 5; i++) S.boule(s * (.05 + i * .018), .075 + Math.sin(i / 4 * Math.PI) * .012, -.222 + i * .007, .008, cheveux, MAT, 6); }
      S.boule(0, -.062, -.232, .022, 0xe8947a, VERNI, 12);
      for (let i = 0; i < 9; i++) { const u = (i - 4) / 4; S.boule(u * .05, -.118 + u * u * .022, -.213 + u * u * .006, .0085 - Math.abs(u) * .002, 0x8a3434, MAT, 6); }
    }
    const c = a.coiffe;
    if (c === 'c-haut') { S.tour(0, haut - .065, 0, [[0, 0], [.23, .005], [.235, .02], [.15, .035]], 0x26222e, MAT, 36); S.tour(0, haut - .04, 0, [[.14, 0], [.165, .25], [.15, .265], [0, .27]], 0x26222e, MAT, 36); S.tour(0, haut - .02, 0, [[.145, 0], [.151, .055]], VELOURS, LAINE, 36); }
    else if (c === 'c-explo' || c === 'c-canotier') { const k = c === 'c-explo' ? 0xb89a60 : 0xe8c878; S.tour(0, haut - .075, 0, [[0, .005], [.31, 0], [.315, .018], [.17, .035]], k, LAINE, 36); S.tour(0, haut - .05, 0, [[.17, 0], [.16, .09], [.10, .135], [0, .145]], k, LAINE, 36); S.tour(0, haut - .035, 0, [[.172, 0], [.169, .035]], VELOURS, MAT, 36); }
    else if (c === 'c-bonnet') { S.tour(0, haut - .115, 0, [[.232, 0], [.25, .035], [.235, .055]], CREME, LAINE, 40); S.tour(0, haut - .07, 0, [[.23, 0], [.205, .08], [.13, .155], [.05, .19], [0, .195]], 0x2f6b9a, LAINE, 40); S.boule(0, haut + .165, 0, .072, CREME, LAINE, 22); }
    else if (c === 'c-sorciere') { S.tour(0, haut - .07, 0, [[0, .01], [.31, 0], [.3, .02], [.17, .03]], 0x36245a, LAINE, 36); S.tour(0, haut - .05, 0, [[.17, 0], [.11, .13], [.06, .27], [0, .43]], 0x36245a, LAINE, 32); S.tour(0, haut - .03, 0, [[.162, 0], [.148, .04]], LAITON, OR, 32); }
    else if (c === 'c-champi') for (let i = 0; i < 7; i++) { const q = i / 7 * 6.28, x = Math.sin(q) * .14, z = Math.cos(q) * .14; S.tour(x, haut - .09, z, [[.022, 0], [.016, .11]], CREME, VERNI, 10); S.tour(x, haut + .01, z, [[.065, 0], [.05, .035], [0, .05]], 0xd84a34, VERNI, 20); S.boule(x, haut + .058, z, .011, CREME, VERNI, 6); }
    else if (c === 'c-pompier') { S.tour(0, haut - .11, 0, [[.265, 0], [.245, .02], [.22, .10], [.13, .17], [0, .19]], LAITON, OR, 40); S.boule(0, haut + .07, 0, .05, VELOURS, VERNI, 20, .4, 1, 3.4); }
    else if (c === 'c-perruque') for (let i = 0; i < 26; i++) S.boule(Math.sin(i * 2.4) * .21, haut - .03 - (i % 6) * .06, .03 + Math.abs(Math.cos(i * 2.4)) * .17, .072, 0xeae6f0, LAINE, 14);
  };
  /* ---- le petit train, à l'origine, tourné vers +x ---- */
  PO.train = (S) => {
    S.boule(.17, .13, 0, .075, 0x8c1f33, VERNI, 24, 1.6, 1, 1); S.tour(.23, .17, 0, [[.022, 0], [.035, .08], [.04, .09]], LAITON, OR, 16);
    S.boule(-.01, .17, 0, .085, 0x8c1f33, VERNI, 20, .95, 1.1, 1); S.tour(-.01, .255, 0, [[.10, 0], [.08, .025], [0, .03]], LAITON, OR, 20, 1.1, 1);
    for (let w = 1; w <= 3; w++) { const x = -.07 - w * .24, c = [0x31427e, 0x2f6b55, 0xb8763a][w - 1]; for (let i = -2; i <= 2; i++) S.boule(x + i * .038, .14, 0, .07, c, VERNI, 14); S.tour(x, .205, 0, [[.06, 0], [.05, .018], [0, .022]], LAITON, OR, 20, 1.9, 1.2); for (const dx of [-.055, 0, .055]) for (const dz of [-.066, .066]) S.boule(x + dx, .148, dz, .02, 0xffdc8a, MAT, 8, 1, 1.2, .4); }
    for (let i = 0; i < 9; i++) for (const dz of [-.06, .06]) S.boule(.21 - i * .11, .055, dz, .038, 0x2a2430, OR, 12, 1, 1, .35);
  };
  PO.chat = (S) => { S.boule(0, .14, 0, .17, 0x2a2634, LAINE, 28, 1, 1.05, 1.2); S.boule(0, .34, -.08, .11, 0x2a2634, LAINE, 28); for (const s of [-1, 1]) { S.tour(s * .06, .41, -.08, [[.04, 0], [0, .09]], 0x2a2634, LAINE, 12); S.boule(s * .04, .36, -.18, .02, 0xffd34a, OEIL, 12); } for (let i = 0; i < 14; i++) { const q = -1 + i * .25; S.boule(.12 + Math.cos(q) * .14, .03 + i * .002, .12 + Math.sin(q) * .14, .028, 0x2a2634, LAINE, 8); } };
})(typeof window !== 'undefined' ? window : globalThis);
