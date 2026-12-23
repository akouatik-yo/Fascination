/* Le Mycélium (Voyages) — simulation. Script classique : window.MYC_SIM.creer(W, H, options).
   Une pointe = un petit agent (marche aléatoire corrélée, gradients de nutriments et de densité, ramification,
   anastomose, énergie). Croissance « verte » ondulée d'après la page d'accueil de legeekdesbois.fr ;
   comportements des quatre espèces (neutre, symbiotique, craintive, prédatrice) d'après « Le Mycélium » de
   Fascinations ; espèces de la Rêverie (spirale, aurore, perles, lien doré) d'après les archives du module.
   Aucune structure ne croît avec le temps : graphe en tampon circulaire, pointes plafonnées, segments vidés
   à chaque image. Une courbe de couverture cible(t) pilote la vigueur pour que l'écran soit plein à `duree`.
   Coordonnées : pixels CSS du canevas. Hasard reproductible : mulberry32 (domaine public, CC0). */
window.MYC_SIM = (function () {
  'use strict';
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function mul(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  /* ───────── palettes ───────── */
  // gamme du site : sombres nombreux, lumineux rares
  var VERTS = [['#0B2418', 0.17], ['#17402A', 0.17], ['#2C6234', 0.32], ['#4F8A3A', 0.25], ['#86B843', 0.07], ['#BEE33A', 0.02]].map(function (e) { return [hex(e[0]), e[1]]; });
  // hyphes tardives (densification) : olive, ocre, brun, ivoire cendré
  var TARDIFS = [['#3E4A1C', 0.26], ['#6A5A22', 0.24], ['#8A5E26', 0.2], ['#4E3420', 0.2], ['#9C937A', 0.1]].map(function (e) { return [hex(e[0]), e[1]]; });
  var IVOIRE = hex('#FFF5DF'), MENTHE = hex('#84D7C5'), ACIDE = hex('#D6F51A'), OR = [244 / 255, 195 / 255, 96 / 255];

  /* ambiances : couleurs des quatre « places » d'espèces, comportement de chaque place, rendu associé */
  var AMBIANCES = {
    foret: {
      nom: 'Forêt',
      places: [
        { nom: 'Hyphe verte', comp: 'verte', v: 3.4, br: 1 / 20, c: null, pointe: ACIDE },
        { nom: 'Lichen', comp: 'neutre', v: 5.5, br: 1 / 28, c: mul(hex('#86B843'), 0.42), pointe: ACIDE },
        { nom: 'Mousse', comp: 'symbiote', v: 4.6, br: 1 / 26, c: mul(hex('#4F8A3A'), 0.55), pointe: hex('#BEE33A') },
        { nom: 'Menthe', comp: 'craintive', v: 4.2, br: 1 / 22, c: mul(MENTHE, 0.38), pointe: hex('#C8FFF0') },
      ],
      rendu: { amb: 0, ocre: '#C89A3C', brun: '#6B4424', feutre: '#E8EDD0', spore: '#140E08', reflet: '#E9C46A', tache: '#7A6A2A', moisi: '#6F7D45', RT: 16 },
    },
    naturel: {
      nom: 'Naturel',
      places: [
        { nom: 'Mucor mucedo', comp: 'neutre', v: 6.5, br: 1 / 30, c: mul([228 / 255, 226 / 255, 214 / 255], 0.34), pointe: [1, 0.98, 0.93] },
        { nom: 'Laccaria bicolor', comp: 'symbiote', v: 5, br: 1 / 26, c: mul([1, 194 / 255, 92 / 255], 0.36), pointe: [1, 0.89, 0.59] },
        { nom: 'Penicillium chrysogenum', comp: 'craintive', v: 4.5, br: 1 / 22, c: mul([158 / 255, 226 / 255, 236 / 255], 0.36), pointe: [0.82, 0.98, 1] },
        { nom: 'Fusarium oxysporum', comp: 'predatrice', v: 6, br: 1 / 30, c: mul([246 / 255, 128 / 255, 194 / 255], 0.36), pointe: [1, 0.75, 0.9] },
      ],
      rendu: { amb: 1, ocre: '#B8A27A', brun: '#5A4A3A', feutre: '#F2EEE4', spore: '#12100E', reflet: '#F0E0B0', tache: '#6A5C3E', moisi: '#3E8E7E', RT: 14 },
    },
    reverie: {
      nom: 'Rêverie',
      places: [
        { nom: 'Lunaire', comp: 'reve', v: 5.2, br: 1 / 22, c: mul(hex('#5BDDFF'), 0.24), pointe: hex('#DCFFFF'), mode: 'boucles' },
        { nom: 'Nacre perlée', comp: 'reve', v: 4.2, br: 1 / 30, c: mul(hex('#E7B2ED'), 0.2), pointe: hex('#FFF8FF'), mode: 'perles' },
        { nom: 'Aurore filaire', comp: 'reve', v: 5.4, br: 1 / 18, c: mul(hex('#5BCFEB'), 0.24), pointe: hex('#EFF0FF'), mode: 'aurore' },
        { nom: 'Sirène en spirale', comp: 'reve', v: 4.8, br: 1 / 30, c: mul(hex('#74A1FF'), 0.17), pointe: hex('#D4EFFF'), mode: 'spirale' },
      ],
      rendu: { amb: 2, ocre: '#C89A3C', brun: '#6B4424', feutre: '#D8E4FF', spore: '#0A0614', reflet: '#FFD27A', tache: '#3A2A6A', moisi: '#7A4FD8', RT: 11 },
    },
  };

  var QUALITES = { haute: 1700, moyenne: 1050, basse: 620 };

  function creer(W0, H0, o) {
    o = o || {};
    var graine = (o.graine == null ? (Math.random() * 1e9) | 0 : o.graine) >>> 0;
    var R = mulberry32(graine);
    function rnd(a, b) { a = a == null ? 1 : a; b = b || 0; return b + R() * (a - b); }
    function rint(n) { return (R() * n) | 0; }
    function gauss() { return (R() + R() + R() + R() - 2) * 1.22; }

    var W = W0, H = H0;
    var mode = o.mode === 'combat' ? 'combat' : 'colonisation';
    var ambNom = AMBIANCES[o.ambiance] ? o.ambiance : (mode === 'combat' ? 'naturel' : 'foret');
    var AMB = AMBIANCES[ambNom];
    var duree = Math.max(60, +o.duree || 600);
    var TMAXQ = QUALITES[o.qualite] || QUALITES.haute;
    var amorce = o.amorce !== false;
    var incl = [0, 0];
    var kS = clamp(Math.min(W, H) / 800, 0.6, 1.4), kW = clamp(0.55 + 0.45 * kS, 0.8, 1.1);

    /* ───────── grilles (cellules de 6 px) ───────── */
    var CS = 6, GW, GH, NC, D, NU, N0, AB, BAR, BIRTH, COV, NGA, NGS, TMP;
    function allouer() {
      GW = Math.ceil(W / CS); GH = Math.ceil(H / CS); NC = GW * GH;
      D = [0, 1, 2, 3].map(function () { return new Float32Array(NC); });
      NU = new Float32Array(NC); N0 = new Float32Array(NC); AB = new Float32Array(NC); TMP = new Float32Array(NC);
      BAR = new Uint8Array(NC); COV = new Uint8Array(NC); BIRTH = new Float32Array(NC).fill(-1);
      NGA = new Int32Array(NC).fill(-1); NGS = [0, 1, 2, 3].map(function () { return new Int32Array(NC).fill(-1); });
    }
    function bil(A, x, y) {
      // bord de l'écran en miroir : ni attirant ni repoussant (sinon les colonies longent le bord et deviennent rectangulaires)
      if (x < 0) x = -x; else if (x > W) x = 2 * W - x;
      if (y < 0) y = -y; else if (y > H) y = 2 * H - y;
      var fx = x / CS - 0.5, fy = y / CS - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      var x1 = x0 + 1, y1 = y0 + 1;
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= GW) x1 = GW - 1; if (y1 >= GH) y1 = GH - 1;
      if (x0 >= GW || y0 >= GH || x1 < 0 || y1 < 0) return 0;
      var a = A[y0 * GW + x0], b = A[y0 * GW + x1], c = A[y1 * GW + x0], d = A[y1 * GW + x1];
      return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    function ci(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? -1 : ((y / CS) | 0) * GW + ((x / CS) | 0); }
    function substrat() {
      // substrat nourricier inégal : les fronts avancent par vagues, pas en tache d'huile
      var taches = [];
      for (var i = 0; i < 16; i++) taches.push([rnd(W), rnd(H), rnd(W * 0.2, W * 0.05), rnd(0.75, 0.25)]);
      for (var gy = 0; gy < GH; gy++) for (var gx = 0; gx < GW; gx++) {
        var x = (gx + 0.5) * CS, y = (gy + 0.5) * CS, v = 0.62 + rnd(0.14);
        for (var k = 0; k < taches.length; k++) { var b = taches[k], dx = x - b[0], dy = y - b[1]; v += b[3] * Math.exp(-(dx * dx + dy * dy) / (b[2] * b[2])); }
        NU[gy * GW + gx] = N0[gy * GW + gx] = v;
      }
    }
    allouer(); substrat();
    // champ lent (taches de 50 à 90 px) : là où il est haut, une pointe qui rencontre une AUTRE colonie passe au travers au lieu de longer la frontière
    var PQ = new Float32Array(32 * 32); for (var ipq = 0; ipq < 1024; ipq++) PQ[ipq] = R();
    function perce(x, y) {
      var v = 0, k, e; for (k = 0, e = 1; k < 2; k++, e *= 0.5) { var fx = x / (74 * e) + k * 7.3, fy = y / (74 * e) + k * 3.1, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); var g = function (i, j) { return PQ[((j & 31) << 5) + (i & 31)]; }; v += (k ? 0.35 : 0.65) * ((g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty); }
      return lisse(0.38, 0.62, v);
    }

    /* ───────── graphe du réseau : tampon circulaire ───────── */
    var NMAX = 240000;
    var NX = new Float32Array(NMAX), NY = new Float32Array(NMAX), NP = new Int32Array(NMAX), NQ = new Int32Array(NMAX), NS = new Uint8Array(NMAX), NCOL = new Uint16Array(NMAX);
    var seq = 0;
    function noeud(x, y, p, s, col) {
      var n = seq % NMAX; NQ[n] = seq; seq++;
      NX[n] = x; NY[n] = y; NP[n] = p; NS[n] = s; NCOL[n] = col;
      var c = ci(x, y); if (c >= 0) { NGA[c] = n; NGS[s][c] = n; }
      return n;
    }
    function parentValide(n) { var p = NP[n]; return p >= 0 && NQ[p] < NQ[n]; }
    function noeudDe(grille, c) { var n = grille[c]; return n >= 0 && ci(NX[n], NY[n]) === c ? n : -1; }
    function noeudProche(grille, x, y, Rm) {
      var c0 = ci(clamp(x, 0, W - 1), clamp(y, 0, H - 1)), gx = c0 % GW, gy = (c0 / GW) | 0;
      for (var r = 0; r <= Rm; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        var x2 = gx + dx, y2 = gy + dy;
        if (x2 < 0 || y2 < 0 || x2 >= GW || y2 >= GH) continue;
        var n = noeudDe(grille, y2 * GW + x2); if (n >= 0) return n;
      }
      return -1;
    }

    /* ───────── couleurs des colonies (table circulaire) ───────── */
    var COULEURS = [], CMAX = 2048, cIdx = 0;
    function couleur(c) { var i = cIdx % CMAX; cIdx++; COULEURS[i] = c; return i; }
    function tirer(table, j) {
      var u = R(), b = table[0][0];
      for (var i = 0; i < table.length; i++) { if (u < table[i][1]) { b = table[i][0]; break; } u -= table[i][1]; }
      return mul(b, rnd(1 + j, 1 - j));
    }
    function couleurColonie(s, premiere) {
      var pl = AMB.places[s];
      if (pl.c) return couleur(mul(pl.c, rnd(1.08, 0.92)));
      if (premiere) return couleur(mul(hex(R() < 0.5 ? '#86B843' : '#4F8A3A'), rnd(0.9, 0.75)));   // la première colonie : un vert lumineux
      var r = R();
      if (r < 0.03) return couleur(mul(MENTHE, 0.42));
      if (r < 0.06) return couleur(mul(IVOIRE, 0.16));
      return couleur(tirer(VERTS, 0.1));
    }
    var maturite = 0; // 0 → 1 au fil de la colonisation, pour les couleurs tardives
    function couleurTardive(col) {
      var c = COULEURS[col] || [0.2, 0.3, 0.15], t = tirer(TARDIFS, 0.12), k = 0.35 + 0.6 * maturite;
      if (ambNom === 'reverie') { t = mul(c, 0.8); k = 0.3; }
      if (ambNom === 'naturel') { t = mul([0.55, 0.5, 0.42], 0.5); k = 0.25 + 0.3 * maturite; }
      return couleur([c[0] + (t[0] - c[0]) * k, c[1] + (t[1] - c[1]) * k, c[2] + (t[2] - c[2]) * k]);
    }

    /* ───────── état ───────── */
    var T = 0, pointes = [], cnt = [0, 0, 0, 0], impulsions = [], segs = [], points = [], gommes = [];
    var perles = [], gouttes = [], spores = [], ondes = [], evts = [];
    var cov = 0, covEsp = [0, 0, 0, 0], libres = NC, vig = 1, deficit = 0, colonies = 0, fini = false, tFin = -1;
    var prochaineColonie = 1.5, accComb = 0, accDens = 0, accStat = 0, accMat = 0, accAB = 0, accPuff = 30;
    var aAmorce = false, grilleSale = true, decor = 0;
    var flor = [0, 0, 0, 0].map(function () { return { etat: 0, t: 0, front: 0, cd: 60 }; }), contest = [[], [], [], []];
    var dernRencontre = -9;
    function TMAX() { return Math.round(Math.min(TMAXQ, clamp((W * H) / 850, 520, 1700))); }
    function emit(type, d) { if (evts.length < 64) evts.push({ type: type, d: d || {} }); }

    function cible(t) {
      // comme l'aire d'un disque qui grandit au début, puis saturation : ~30 % au tiers, ~98 % à `duree`
      var u = t / duree;
      return clamp((1 - Math.exp(-Math.pow(u / 0.45, 1.5))) / 0.975, 0, 1);
    }

    function pointe(s, x, y, a, gen, nd, e, col, opts) {
      if (pointes.length >= TMAX()) return null;
      cnt[s]++;
      var p = { s: s, x: x, y: y, a: a, gen: gen, nd: nd, e: e, col: col, w: 0, nz: 0, lx: x, ly: y, dn: 0, bc: rnd(0.5), cd: rnd(2), fd: false, age: 0, dz: 0, spin: R() < 0.5 ? -1 : 1, rx: x, ry: y, ph: rnd(TAU), pc: 0, ct: 0 };
      if (opts) for (var k in opts) p[k] = opts[k];
      pointes.push(p);
      return p;
    }

    function semer(x, y, s, n, premiere) {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      if (s == null) s = mode === 'combat' || ambNom !== 'foret' ? rint(4) : 0;
      s = clamp(s | 0, 0, 3);
      var col = couleurColonie(s, premiere);
      var root = noeud(x, y, -1, s, col), k = n || (4 + rint(3)), a0 = rnd(TAU);
      for (var i = 0; i < k; i++) pointe(s, x, y, a0 + (i * TAU) / k + rnd(0.3, -0.3), 0, root, 2.1, col, { rx: x, ry: y });
      colonies++;
      points.push({ x: x, y: y, t: T, s: s, col: col, type: 'spore' });
      emit('semis', { x: x, y: y, espece: s });
    }

    function impulsion(n, b, col) {
      if (n < 0 || !parentValide(n) || impulsions.length >= 420) return;
      impulsions.push({ n: n, tgt: NP[n], f: 0, b: b, s: NS[n], col: col == null ? NCOL[n] : col });
    }

    /* lien doré : deux espèces se rencontrent */
    function rencontre(p, i0) {
      for (var o2 = 0; o2 < 4; o2++) {
        if (o2 === p.s || D[o2][i0] < 0.2) continue;
        var n = noeudProche(NGS[o2], p.x, p.y, 2);
        if (n < 0) continue;
        if (R() < 0.4) segs.push(p.x, p.y, NX[n], NY[n], OR[0] * 0.26, OR[1] * 0.26, OR[2] * 0.26, 0, 1.1, T);
        impulsion(n, 0.9, -1); impulsion(p.nd, 0.9, -1);
        if (p.s === 1 && ambNom !== 'reverie' && o2 !== 2 && R() < 0.35) pointe(o2, p.x, p.y, rnd(TAU), 3, n, 1.6, NCOL[n]);
        if (T - dernRencontre > 0.7) { dernRencontre = T; emit('rencontre', { x: p.x, y: p.y, a: p.s, b: o2 }); }
        break;
      }
      var gx = i0 % GW, gy = (i0 / GW) | 0;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        var x2 = gx + dx, y2 = gy + dy;
        if (x2 >= 0 && y2 >= 0 && x2 < GW && y2 < GH) { var j = y2 * GW + x2; NU[j] = Math.min(2.5, NU[j] + 0.3); }
      }
    }

    /* ───────── croissance d'une pointe ───────── */
    function pousser(p, dt, sf) {
      var s = p.s, pl = AMB.places[s], comp = pl.comp, Ds = D[s], i0 = ci(p.x, p.y);
      if (i0 < 0) return false;
      p.cd -= dt; p.age += dt;
      var look = 13, aL = p.a - 0.55, aR = p.a + 0.55, ca = Math.cos(p.a), sa = Math.sin(p.a);
      var il = ci(p.x + Math.cos(aL) * look, p.y + Math.sin(aL) * look), ic = ci(p.x + ca * look, p.y + sa * look), ir = ci(p.x + Math.cos(aR) * look, p.y + Math.sin(aR) * look);
      var verte = comp === 'verte';
      // gradients lus en interpolation bilinéaire : une lecture par case donnerait des fronts rectilignes alignés sur la grille
      var xl = p.x + Math.cos(aL) * look, yl = p.y + Math.sin(aL) * look, xr = p.x + Math.cos(aR) * look, yr = p.y + Math.sin(aR) * look;
      var wd = (bil(NU, xr, yr) - bil(NU, xl, yl)) * (verte ? 0.8 : 1.6);
      // contact avec une autre colonie (pas la sienne) : lisière lobée, mêlée par endroits, jamais une ligne
      if (!p.dz && (p.ct -= dt) <= 0) { p.ct = 0.4; var nc = ic < 0 ? -1 : noeudDe(NGS[s], ic); if (nc >= 0 && NCOL[nc] !== p.col) p.pc = perce(p.x, p.y); else if (p.pc > 0) p.pc = Math.max(0, p.pc - 0.06); }
      wd += (bil(Ds, xl, yl) - bil(Ds, xr, yr)) * (1 - 0.92 * p.pc) * (verte ? 0.7 + 0.9 * p.ph / TAU : 1.4);   // évitement variable : pas de lisière rectiligne entre colonies
      var oc = ic < 0 ? 0 : Ds[ic];
      if (oc > (p.dz ? 1.6 : verte ? 1.25 + 0.5 * p.ph / TAU + 0.8 * p.pc : 0.95 + 0.5 * p.pc) && p.gen > 0 && R() < dt * 3) {   // seuil propre à chaque pointe : frontières de contact dentelées
        // anastomose : la pointe fusionne avec le réseau voisin
        var na = noeudDe(NGS[s], ic);
        if (na >= 0) { var c0 = COULEURS[p.col] || ACIDE; segs.push(p.x, p.y, NX[na], NY[na], c0[0] * 0.7, c0[1] * 0.7, c0[2] * 0.7, 0, p.dz ? 0.7 : 1, T); }
        return false;
      }
      var fo = function (i) { return i < 0 ? 0 : D[0][i] + D[1][i] + D[2][i] + D[3][i] - Ds[i]; };
      p.fd = false;
      if (!verte) {
        var fl = fo(il), fr = fo(ir), fc = fo(ic), f0 = fo(i0), a0 = AB[i0];
        if (comp === 'neutre') {
          wd += (fl - fr) * 2.2 + ((il < 0 ? 0 : AB[il]) - (ir < 0 ? 0 : AB[ir])) * 4;
          if (fc > 0.35 && R() < dt * 4) return false;
          if (a0 > 0.55 && R() < dt * 2) return false;
        } else if (comp === 'symbiote') {
          wd += (fr - fl) * 2.4;
          if (f0 > 0.3 && p.cd <= 0) { p.cd = 5; rencontre(p, i0); }
        } else if (comp === 'craintive') {
          var s2 = 30, jl = ci(p.x + Math.cos(p.a - 0.7) * s2, p.y + Math.sin(p.a - 0.7) * s2), jc = ci(p.x + ca * s2, p.y + sa * s2), jr = ci(p.x + Math.cos(p.a + 0.7) * s2, p.y + Math.sin(p.a + 0.7) * s2);
          var gl = fo(jl), gr = fo(jr), gc = fo(jc);
          wd += (gl - gr) * 6;
          if (gc > 0.3) wd += (gl >= gr ? 1 : -1) * 4;
          if (f0 > 0.22) {
            // ligne de défense : personne ne la franchit
            var gx = i0 % GW, gy = (i0 / GW) | 0;
            for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
              var x2 = gx + dx, y2 = gy + dy;
              if (x2 >= 0 && y2 >= 0 && x2 < GW && y2 < GH && !BAR[y2 * GW + x2]) BAR[y2 * GW + x2] = 1;
            }
            grilleSale = true;
            return false;
          }
          AB[i0] = Math.min(3, AB[i0] + dt * 0.9);
        } else if (comp === 'predatrice') {
          wd += (fr - fl) * 3;
          if (a0 > 0) p.e -= a0 * 0.6 * dt;
          if (f0 > 0.15) {
            var got = 0;
            for (var o3 = 0; o3 < 4; o3++) { if (o3 === s) continue; var d = D[o3][i0]; if (d > 0) { var tk = Math.min(d, 1.6 * dt); D[o3][i0] = d - tk; got += tk; } }
            if (got > 0.005) { p.fd = true; p.e = Math.min(3, p.e + got * 1.2); p.bc += got * 0.5; if (R() < 0.08) gommes.push(p.x, p.y, 5); }
          }
        } else if (comp === 'reve') {
          wd += (fr - fl) * 1.1;
          if (f0 > 0.3 && p.cd <= 0) { p.cd = 4; rencontre(p, i0); }
          if (pl.mode === 'spirale') {
            // spirale autour de la spore d'origine (d'après la « Sirène » des archives)
            var ang = Math.atan2(p.y - p.ry, p.x - p.rx) + Math.PI * 0.6 * p.spin, da = Math.atan2(Math.sin(ang - p.a), Math.cos(ang - p.a));
            wd += da * 3.2;
          } else if (pl.mode === 'boucles') wd += Math.sin(p.age * 0.9 + p.ph) * 1.0;
        }
        if (s !== 2 ? BAR[i0] : BAR[i0] === 2) return false;
        if (ic >= 0 && (s !== 2 ? BAR[ic] : BAR[ic] === 2)) wd += (p.w >= 0 ? 1 : -1) * 6;
      } else {
        if (BAR[i0] === 2) return false;
        if (ic >= 0 && BAR[ic] === 2) wd += (p.w >= 0 ? 1 : -1) * 6;
      }
      if (incl[0] || incl[1]) {
        var gA = Math.atan2(incl[1], incl[0]), gm = Math.min(1, Math.hypot(incl[0], incl[1])), dg = Math.atan2(Math.sin(gA - p.a), Math.cos(gA - p.a));
        wd += clamp(dg, -1, 1) * 2.6 * gm;
      }
      var amp = verte ? 1 : comp === 'reve' ? 0.9 : 0.75;
      p.nz += -p.nz * 1.2 * dt + gauss() * amp * Math.sqrt(dt);
      wd += p.nz * (verte ? 0.8 : 0.6);
      p.w += (clamp(wd, -4, 4) - p.w) * Math.min(1, dt * 6);
      p.a += p.w * dt * Math.min(1, sf);
      var nl = NU[i0];
      var ds = pl.v * kS * dt * (0.45 + 0.55 * Math.min(1.3, nl) / 1.3) * (p.fd ? 1.25 : 1) * sf * (p.dz ? 0.8 : 1);
      p.x += Math.cos(p.a) * ds; p.y += Math.sin(p.a) * ds;
      // la pointe qui touche le bord rebondit (réflexion), comme si le mycélium continuait dans son reflet
      if (p.x < 0.5) { p.x = 1 - p.x; p.a = Math.PI - p.a; p.w = -p.w; } else if (p.x > W - 0.5) { p.x = 2 * W - 1 - p.x; p.a = Math.PI - p.a; p.w = -p.w; }
      if (p.y < 0.5) { p.y = 1 - p.y; p.a = -p.a; p.w = -p.w; } else if (p.y > H - 0.5) { p.y = 2 * H - 1 - p.y; p.a = -p.a; p.w = -p.w; }
      if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) return false;
      var mange = nl * 0.22 * dt;
      NU[i0] = nl - mange * 0.5;
      p.e = Math.min(3, p.e + mange - ds * (p.dz ? 0.03 : 0.014));
      if (p.e <= 0) return false;
      var i1 = ci(p.x, p.y);
      if (i1 >= 0) {
        Ds[i1] = Math.min(3, Ds[i1] + ds * 0.085);
        if (BIRTH[i1] < 0 && Ds[i1] > 0.3) BIRTH[i1] = T;
      }
      var mx = p.x - p.lx, my = p.y - p.ly;
      if (mx * mx + my * my > 6.25) {
        var c = COULEURS[p.col] || ACIDE, f, l;
        if (pl.mode === 'aurore') {
          // teinte qui change le long du fil (aurore filaire)
          var ph = p.x * 0.006 + p.y * 0.004 + T * 0.02;
          c = [(155 + 90 * Math.sin(ph)) / 255 * 0.22, (165 + 85 * Math.sin(ph + 2.09)) / 255 * 0.22, (185 + 65 * Math.sin(ph + 4.18)) / 255 * 0.22];
        }
        if (p.dz) { f = 0.5; l = 0.75 * kW; }
        else if (verte) { f = p.gen === 0 ? 0.75 : p.gen < 3 ? 0.62 : 0.52; l = (p.gen === 0 ? 1.7 : p.gen < 3 ? 1.25 : 1) * kW; }
        else { f = p.gen === 0 ? 1 : p.gen < 3 ? 0.82 : 0.68; l = (p.gen === 0 ? 1.5 : p.gen < 3 ? 1.05 : 0.75) * kS; if (pl.mode === 'perles') { l *= 1.2; f *= 0.8; } }
        if (p.menthe) { c = MENTHE; f *= 0.6; }
        segs.push(p.lx, p.ly, p.x, p.y, c[0] * f, c[1] * f, c[2] * f, 0, l, T);
        p.lx = p.x; p.ly = p.y;
      }
      p.dn += ds;
      if (p.dn > 8) { p.nd = noeud(p.x, p.y, p.nd, s, p.col); p.dn = 0; if (pl.mode === 'perles' && R() < 0.05 && perles.length < 500) perles.push({ x: p.x, y: p.y, r: rnd(3.8, 1.3), t: T, vie: rnd(900, 300), col: pl.pointe, nacre: true }); }
      p.bc += ds * pl.br * (0.4 + 0.6 * Math.min(1.3, nl)) * (p.gen > 5 ? 0.6 : 1) * (p.dz ? 0.7 : 1);
      if (p.bc >= 1) {
        p.bc = 0;
        if (p.e > 0.6) {
          p.nd = noeud(p.x, p.y, p.nd, s, p.col); p.dn = 0;
          var side = R() < 0.5 ? -1 : 1;
          var q = pointe(s, p.x, p.y, p.a + side * rnd(verte ? 1.25 : 1.05, verte ? 0.6 : 0.55), p.gen + 1, p.nd, p.e * 0.5, p.col, { dz: p.dz, rx: p.rx, ry: p.ry, spin: p.spin });
          if (q && verte && !p.dz && R() < 0.015) q.menthe = true;
          p.e *= 0.6; p.a -= side * 0.12;
        }
      }
      return true;
    }

    /* ───────── colonisation pilotée ───────── */
    function lieuVide(marge) {
      for (var e = 0; e < 60; e++) {
        var bord = R() < 0.35, x, y;
        if (bord) { var c = rint(4); x = c < 2 ? rnd(W) : c === 2 ? rnd(W * 0.06) : W - rnd(W * 0.06); y = c >= 2 ? rnd(H) : c === 0 ? rnd(H * 0.06) : H - rnd(H * 0.06); }
        else { x = rnd(W * 0.97, W * 0.03); y = rnd(H * 0.97, H * 0.03); }
        if (libreAutour(x, y, marge)) return [x, y];
      }
      return null;
    }
    function libreAutour(x, y, r) {
      var Rr = Math.ceil(r / CS), c0 = ci(x, y); if (c0 < 0) return false;
      var gx = c0 % GW, gy = (c0 / GW) | 0;
      for (var dy = -Rr; dy <= Rr; dy += 2) for (var dx = -Rr; dx <= Rr; dx += 2) {
        var x2 = gx + dx, y2 = gy + dy;
        if (x2 < 0 || y2 < 0 || x2 >= GW || y2 >= GH) continue;
        var j = y2 * GW + x2; if (COV[j] || BAR[j] === 2) return false;
      }
      return true;
    }
    // comblement : une pointe repart d'un nœud ancien vers un vide voisin
    function combler() {
      for (var e = 0; e < 6; e++) {
        var c = rint(NC);
        if (COV[c] || BAR[c] === 2) continue;
        var gx = c % GW, gy = (c / GW) | 0, x = (gx + 0.5) * CS, y = (gy + 0.5) * CS;
        // seulement les trous entourés de mycélium (pas de fil solitaire qui part dans le noir)
        var autour = 0, rr = 5;
        for (var k = 0; k < 8; k++) { var x2 = gx + Math.round(Math.cos(k * 0.785) * rr), y2 = gy + Math.round(Math.sin(k * 0.785) * rr); if (x2 < 0 || y2 < 0 || x2 >= GW || y2 >= GH || COV[y2 * GW + x2]) autour++; }
        if (autour < (cov > 0.8 ? 4 : 6)) continue;
        var n = noeudProche(NGA, x, y, 6);
        if (n < 0) continue;
        var cn = ci(NX[n], NY[n]);
        if (BIRTH[cn] < 0 || T - BIRTH[cn] < 22) continue; // les fronts restent rayonnants : on ne comble que derrière eux
        var a = Math.atan2(y - NY[n], x - NX[n]) + rnd(0.5, -0.5);
        pointe(NS[n], NX[n], NY[n], a, 3, n, 1.5, NCOL[n]);
        return true;
      }
      return false;
    }
    // densification : de nouvelles hyphes, plus fines et plus brunes, sur les vieilles zones
    function densifier() {
      for (var e = 0; e < 8; e++) {
        var c = rint(NC), b = BIRTH[c];
        if (b < 0 || T - b < Math.max(70, duree * 0.18) || BAR[c] === 2) continue;
        var n = noeudDe(NGA, c), x, y, s, col;
        if (n >= 0) { x = NX[n]; y = NY[n]; s = NS[n]; col = NCOL[n]; }
        else { x = ((c % GW) + R()) * CS; y = (((c / GW) | 0) + R()) * CS; s = 0; var dm = 0; for (var o2 = 0; o2 < 4; o2++) if (D[o2][c] > dm) { dm = D[o2][c]; s = o2; } col = couleurColonie(s); n = noeud(x, y, -1, s, col); }
        pointe(s, x, y, rnd(TAU), 6, n, 1.4, couleurTardive(col), { dz: 1 });
        return true;
      }
      return false;
    }

    /* statistiques (toutes les 0,5 s) : couverture lissée 3×3, frontières disputées */
    function stats() {
      var c = 0, ce = [0, 0, 0, 0], lib = 0, tot = TMP;
      for (var i = 0; i < NC; i++) tot[i] = D[0][i] + D[1][i] + D[2][i] + D[3][i];
      for (var s = 0; s < 4; s++) contest[s].length = 0;
      for (var gy = 0; gy < GH; gy++) for (var gx = 0; gx < GW; gx++) {
        var i2 = gy * GW + gx;
        if (BAR[i2] === 2) { COV[i2] = 0; continue; }
        lib++;
        var sm = 0, k = 0;
        for (var dy = -1; dy <= 1; dy++) { var y2 = gy + dy; if (y2 < 0 || y2 >= GH) continue; for (var dx = -1; dx <= 1; dx++) { var x2 = gx + dx; if (x2 < 0 || x2 >= GW) continue; sm += tot[y2 * GW + x2]; k++; } }
        var cv = tot[i2] >= 0.3 || sm / k >= 0.2;
        COV[i2] = cv ? 1 : 0;
        if (cv) {
          c++;
          var best = 0, bm = -1, n2 = 0;
          for (var o2 = 0; o2 < 4; o2++) { var d = D[o2][i2]; if (d > bm) { bm = d; best = o2; } if (d > 0.3) n2++; }
          ce[best]++;
          if (n2 > 1 && mode === 'combat') for (var o3 = 0; o3 < 4; o3++) if (D[o3][i2] > 0.3 && contest[o3].length < 400) contest[o3].push(i2);
        }
      }
      libres = Math.max(1, lib);
      cov = c / libres;
      for (var s2 = 0; s2 < 4; s2++) covEsp[s2] = ce[s2] / libres;
      grilleSale = true;
    }

    /* maturité : recyclage (la densité retombe lentement derrière le front, les nutriments reviennent) */
    function murir(dt) {
      var M = Math.min(900, Math.round(5000 * dt)), tau = Math.max(120, duree * 0.5), sen = Math.max(80, duree * 0.25);
      for (var k = 0; k < M; k++) {
        var i = rint(NC), b = BIRTH[i];
        if (b < 0) continue;
        var age = T - b;
        if (age < sen) continue;
        var f = Math.exp(-(dt * NC / M) / tau);
        for (var o2 = 0; o2 < 4; o2++) D[o2][i] = Math.max(0, D[o2][i] * f);
        NU[i] += (N0[i] * 0.85 - NU[i]) * Math.min(1, (dt * NC / M) / tau);
        if (ambNom === 'naturel' || mode === 'combat') { if (D[2][i] > 0.3) AB[i] = Math.min(3, AB[i] + 0.05); }
      }
    }

    /* Floraison noire : une lisière longtemps disputée se perle de gouttes sombres, puis essaime par-dessus */
    function floraison(dt) {
      for (var s = 0; s < 4; s++) {
        var F = flor[s], L = contest[s];
        F.cd -= dt;
        if (F.cd > 0) continue;
        var seuil = Math.max(24, (W * H) / 22000);
        if (F.etat === 0) {
          if (L.length > seuil) { F.front += dt; if (F.front > 8) { F.etat = 1; F.t = 14; emit('floraison', { espece: s, phase: 'signes' }); } }
          else F.front = Math.max(0, F.front - dt * 0.5);
        } else if (F.etat === 1) {
          F.t -= dt;
          if (L.length && R() < dt * 2.2) {
            var c = L[rint(L.length)];
            perles.push({ x: ((c % GW) + R()) * CS, y: (((c / GW) | 0) + R()) * CS, r: 0.8, rmax: rnd(3.6, 2), t: T, vie: 20, sombre: true, col: AMB.places[s].pointe });
            if (perles.length > 700) perles.shift();
          }
          if (F.t <= 0) {
            F.etat = 0; F.front = 0; F.cd = 170;
            var faits = 0;
            for (var k = 0; k < 30 && faits < 4 && L.length; k++) {
              var c2 = L[rint(L.length)], a = rnd(TAU), dd = rnd(180, 90) * kS;
              var x = clamp(((c2 % GW) + 0.5) * CS + Math.cos(a) * dd, 30, W - 30), y = clamp((((c2 / GW) | 0) + 0.5) * CS + Math.sin(a) * dd, 30, H - 30);
              var j = ci(x, y); if (j < 0 || BAR[j]) continue;
              var autres = 0; for (var o2 = 0; o2 < 4; o2++) if (o2 !== s) autres += D[o2][j];
              if (autres < 0.12) continue;
              semer(x, y, s, 7); faits++;
            }
            if (faits) emit('floraison', { espece: s, phase: 'essaimage', foyers: faits });
          }
        }
      }
    }

    /* ───────── un pas ───────── */
    function pas(dt) {
      T += dt;
      maturite = clamp(T / (duree * 1.6), 0, 1);
      if (!aAmorce && amorce && T > 1.2) {
        aAmorce = true;
        if (!colonies) {
          if (mode === 'combat') {
            var port = H > W * 1.1;
            var ST = port ? [[0, 0.3, 0.2], [2, 0.72, 0.38], [1, 0.35, 0.62], [3, 0.72, 0.84]] : [[0, 0.22, 0.3], [2, 0.76, 0.28], [1, 0.4, 0.72], [3, 0.8, 0.76]];
            for (var k = 0; k < ST.length; k++) semer(W * ST[k][1], H * ST[k][2], ST[k][0], 6);
          } else semer(W * rnd(0.6, 0.4), H * rnd(0.6, 0.42), ambNom === 'foret' ? 0 : rint(4), 6, true);
        }
      }
      var c = cible(T);
      deficit = c - cov;
      vig = fini && cov > 0.9 ? 0.35 : clamp(1 + deficit * 6, 0.12, 3);
      var sf = fini ? 0.7 : clamp(0.28 + 0.72 * vig, 0.36, 1.6);
      var tm = TMAX();
      // nouvelles colonies : là où il n'y a rien, d'autant plus souvent qu'on est en retard sur la courbe
      if (amorce && T >= prochaineColonie) {
        if (colonies > 0 && (mode !== 'combat' ? cov < 0.85 : deficit > 0.01)) {
          var l = lieuVide(55 * kS);
          if (l) semer(l[0], l[1], mode === 'combat' ? rint(4) : (ambNom === 'foret' ? 0 : rint(4)), 4 + rint(3));
        }
        var base = mode === 'combat' ? 26 : 19;
        prochaineColonie = T + (colonies < 4 && mode !== 'combat' ? rnd(5, 2.5) : rnd(base * 1.35, base * 0.65) / Math.max(0.6, vig));
      }
      // comblement des vides derrière les fronts
      if (colonies && pointes.length < tm * 0.92) {
        accComb += dt * clamp(deficit * 120 + (cov < 0.985 ? 3 : 0), 0, 70) * (T > 25 ? 1 : 0);
        while (accComb >= 1) { accComb -= 1; combler(); }
      }
      // densification : l'écran continue de « moisir » une fois plein
      if (colonies && pointes.length < tm * 0.75) {
        accDens += dt * (0.6 + 9 * lisse(0.5, 0.97, cov)) * (T > 60 ? 1 : 0);
        while (accDens >= 1) { accDens -= 1; densifier(); }
      }
      for (var i = pointes.length - 1; i >= 0; i--) {
        var p = pointes[i];
        if (!pousser(p, dt, sf)) { cnt[p.s]--; pointes[i] = pointes[pointes.length - 1]; pointes.pop(); }
      }
      // impulsions lumineuses : de la pointe vers la spore, le long des hyphes
      var v = 95 * kS;
      for (var j = impulsions.length - 1; j >= 0; j--) {
        var q = impulsions[j], vivant = true;
        q.b *= Math.exp(-dt * 0.25);
        if (!parentValide(q.n)) vivant = false;
        else {
          var len = Math.max(1, Math.hypot(NX[q.tgt] - NX[q.n], NY[q.tgt] - NY[q.n]));
          q.f += (v * dt) / len;
          while (q.f >= 1 && vivant) { q.f -= 1; q.n = q.tgt; if (!parentValide(q.n)) vivant = false; else q.tgt = NP[q.n]; }
        }
        if (!vivant || q.b < 0.05) { impulsions[j] = impulsions[impulsions.length - 1]; impulsions.pop(); }
      }
      var taux = ambNom === 'reverie' ? 4 : 1.8;
      if (pointes.length && R() < dt * taux) { var pp = pointes[rint(pointes.length)]; impulsion(pp.nd, pp.dz ? 0.6 : 0.9); }
      else if (seq > 50 && R() < dt * taux * (pointes.length ? 0.2 : 0.8)) impulsion(rint(Math.min(seq, NMAX)), 0.8);
      if (ambNom === 'reverie' && seq > 200 && R() < dt * 0.05) onde(rnd(W), rnd(H), 0.6, true);
      // spores qui montent, perles, gouttes, ondes
      for (var k2 = spores.length - 1; k2 >= 0; k2--) {
        var sp = spores[k2]; sp.vie -= dt;
        sp.vx += (R() - 0.5) * 18 * dt; sp.vx *= Math.exp(-dt * 0.8); sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        if (sp.vie <= 0 || sp.y < -10) { spores[k2] = spores[spores.length - 1]; spores.pop(); }
      }
      for (var k3 = perles.length - 1; k3 >= 0; k3--) { var pe = perles[k3]; if (pe.rmax) pe.r = Math.min(pe.rmax, pe.r + dt * 0.6); if (T - pe.t > pe.vie) perles.splice(k3, 1); }
      for (var k4 = ondes.length - 1; k4 >= 0; k4--) if (T - ondes[k4].t > 7) ondes.splice(k4, 1);
      for (var k5 = gouttes.length - 1; k5 >= 0; k5--) { var g = gouttes[k5], cg = ci(g.x, g.y); g.k = cg < 0 ? 0 : clamp((NU[cg] - 0.6) / 2.2, 0, 1); if (g.k < 0.02) gouttes.splice(k5, 1); }
      for (var k6 = points.length - 1; k6 >= 0; k6--) if (T - points[k6].t > 5) points.splice(k6, 1);
      // tâches lentes
      if ((accStat -= dt) <= 0) { accStat = 0.5; stats(); if (mode === 'combat' || ambNom !== 'foret') floraison(0.5); }
      if ((accMat -= dt) <= 0) { accMat = 0.25; murir(0.25); }
      if ((accAB -= dt) <= 0) {
        accAB = 0.25;
        if (mode === 'combat' || ambNom !== 'foret') { diffuser(AB, 0.18); var fA = Math.exp(-0.03 * 0.25); for (var a2 = 0; a2 < NC; a2++) AB[a2] *= fA; }
      }
      // la fin : l'écran est colonisé, le champignon fructifie
      if (!fini && cov >= 0.95) { fini = true; tFin = T; emit('fin', { t: T, couverture: cov }); bouffee(60, true); }
      if (fini && (accPuff -= dt) <= 0) { accPuff = rnd(40, 18); bouffee(1, false); }
      if (fini && T - tFin < 14 && R() < dt * 4) bouffee(1, false);
    }
    function bouffee(n, grand) {
      for (var e = 0; e < n; e++) {
        var c = rint(NC); if (!COV[c]) continue;
        var x = ((c % GW) + R()) * CS, y = (((c / GW) | 0) + R()) * CS, k = grand ? 3 : 14 + rint(18);
        for (var i = 0; i < k && spores.length < 420; i++) spores.push({ x: x + rnd(8, -8), y: y + rnd(8, -8), vx: rnd(10, -10), vy: -rnd(16, 5) * kS, vie: rnd(14, 6), v0: 14, r: rnd(2.6, 1.2) });
      }
    }
    function diffuser(A, k) {
      for (var y = 0; y < GH; y++) for (var x = 0; x < GW; x++) {
        var i = y * GW + x, s = 0, n = 0;
        if (x > 0) { s += A[i - 1]; n++; } if (x < GW - 1) { s += A[i + 1]; n++; }
        if (y > 0) { s += A[i - GW]; n++; } if (y < GH - 1) { s += A[i + GW]; n++; }
        TMP[i] = A[i] + k * (s / n - A[i]);
      }
      A.set(TMP);
    }

    /* ───────── gestes ───────── */
    function disque(x, y, r, fn) {
      var Rr = Math.ceil(r / CS), c0 = ci(clamp(x, 0, W - 1), clamp(y, 0, H - 1));
      var gx = c0 % GW, gy = (c0 / GW) | 0;
      for (var dy = -Rr; dy <= Rr; dy++) for (var dx = -Rr; dx <= Rr; dx++) {
        var x2 = gx + dx, y2 = gy + dy;
        if (x2 < 0 || y2 < 0 || x2 >= GW || y2 >= GH || dx * dx + dy * dy > Rr * Rr) continue;
        fn(y2 * GW + x2, Math.sqrt(dx * dx + dy * dy) / Math.max(1, Rr));
      }
    }
    function nourrir(x, y, r) {
      r = r || 30 * kS;
      disque(x, y, r, function (j, d) { NU[j] = Math.min(3.2, NU[j] + 2.2 * (1 - d * d)); });
      if (gouttes.length > 40) gouttes.shift();
      gouttes.push({ x: x, y: y, r: rnd(14, 9) * kS, k: 1 });
      emit('nourrir', { x: x, y: y });
    }
    function lissePts(pts) {
      var out = [];
      if (!pts) return out;
      if (typeof pts[0] === 'number') { for (var i = 0; i + 1 < pts.length; i += 2) out.push([pts[i], pts[i + 1]]); return out; }
      for (var k = 0; k < pts.length; k++) { var p = pts[k]; if (p == null) continue; out.push(Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y]); }
      return out;
    }
    function parcourir(pts, pasPx, fn) {
      var P = lissePts(pts); if (!P.length) return;
      if (P.length === 1) { fn(P[0][0], P[0][1]); return; }
      for (var i = 1; i < P.length; i++) {
        var a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / pasPx));
        for (var k = i === 1 ? 0 : 1; k <= n; k++) fn(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
      }
    }
    function tracer(pts) {
      parcourir(pts, 3, function (x, y) { disque(x, y, 7, function (j) { BAR[j] = 2; }); });
      grilleSale = true; decor++;
      emit('tracer', {});
    }
    function gratter(pts, r) {
      r = r || 16;
      parcourir(pts, 5, function (x, y) {
        disque(x, y, r, function (j) {
          for (var o2 = 0; o2 < 4; o2++) { D[o2][j] = 0; NGS[o2][j] = -1; }
          NGA[j] = -1; BIRTH[j] = -1; AB[j] *= 0.3; BAR[j] = 0; COV[j] = 0;
        });
        for (var i = pointes.length - 1; i >= 0; i--) { var p = pointes[i]; if (Math.hypot(p.x - x, p.y - y) < r) { cnt[p.s]--; pointes[i] = pointes[pointes.length - 1]; pointes.pop(); } }
        for (var k = perles.length - 1; k >= 0; k--) if (Math.hypot(perles[k].x - x, perles[k].y - y) < r) perles.splice(k, 1);
        gommes.push(x, y, r);
      });
      grilleSale = true; decor++;
      emit('gratter', {});
    }
    function onde(x, y, force, auto) {
      var any = false;
      for (var s = 0; s < 4; s++) {
        var n = noeudProche(NGS[s], x, y, 4);
        if (n < 0) continue;
        any = true; impulsion(n, 1);
        for (var k = 0; k < 5; k++) { var n2 = noeudProche(NGS[s], x + rnd(40, -40), y + rnd(40, -40), 3); if (n2 >= 0) impulsion(n2, 0.9); }
      }
      if (ondes.length >= 8) ondes.shift();
      ondes.push({ x: x, y: y, t: T, f: force || 1, s: auto ? rint(4) : -1 });
      if (!auto) emit('onde', { x: x, y: y, touche: any });
      return any;
    }

    /* ───────── redimensionnement : mise à l'échelle uniforme centrée (aire conservée) ───────── */
    function redimensionner(W1, H1) {
      var s = Math.sqrt((W1 * H1) / (W * H)), ox = W1 / 2 - (W / 2) * s, oy = H1 / 2 - (H / 2) * s;
      var tx = function (x) { return x * s + ox; }, ty = function (y) { return y * s + oy; };
      var GW0 = GW, GH0 = GH, D0 = D, NU0 = NU, N00 = N0, AB0 = AB, BAR0 = BAR, BI0 = BIRTH;
      var Wo = W, Ho = H;
      W = W1; H = H1; kS = clamp(Math.min(W, H) / 800, 0.6, 1.4); kW = clamp(0.55 + 0.45 * kS, 0.8, 1.1);
      allouer();
      for (var gy = 0; gy < GH; gy++) for (var gx = 0; gx < GW; gx++) {
        var x = ((gx + 0.5) * CS - ox) / s, y = ((gy + 0.5) * CS - oy) / s, j = gy * GW + gx;
        if (x < 0 || y < 0 || x >= Wo || y >= Ho) { NU[j] = N0[j] = 0.7 + rnd(0.3); continue; }
        var i = ((y / CS) | 0) * GW0 + ((x / CS) | 0);
        for (var o2 = 0; o2 < 4; o2++) D[o2][j] = D0[o2][i];
        NU[j] = NU0[i]; N0[j] = N00[i]; AB[j] = AB0[i]; BAR[j] = BAR0[i]; BIRTH[j] = BI0[i];
      }
      for (var n = 0; n < Math.min(seq, NMAX); n++) { NX[n] = tx(NX[n]); NY[n] = ty(NY[n]); var c = ci(NX[n], NY[n]); if (c >= 0 && NQ[n] >= seq - NMAX) { NGA[c] = n; NGS[NS[n]][c] = n; } }
      var garde = [];
      for (var k = 0; k < pointes.length; k++) {
        var p = pointes[k]; p.x = tx(p.x); p.y = ty(p.y); p.lx = tx(p.lx); p.ly = ty(p.ly); p.rx = tx(p.rx); p.ry = ty(p.ry);
        if (p.x > 0 && p.y > 0 && p.x < W && p.y < H) garde.push(p); else cnt[p.s]--;
      }
      pointes = garde;
      [perles, gouttes, spores, ondes, points].forEach(function (L) { for (var k2 = 0; k2 < L.length; k2++) { L[k2].x = tx(L[k2].x); L[k2].y = ty(L[k2].y); } });
      segs.length = 0; gommes.length = 0;
      stats();
      return { s: s, ox: ox, oy: oy };
    }

    /* ───────── sérialisation des grilles ───────── */
    function b64(arr) { var u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
    function deb64(str, Type) { var s = atob(str), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Type(u.buffer); }
    function exporter() {
      return { W: W, H: H, T: T, mode: mode, ambiance: ambNom, duree: duree, graine: graine, colonies: colonies, fini: fini, tFin: tFin, seq: 0,
        grilles: { D0: b64(D[0]), D1: b64(D[1]), D2: b64(D[2]), D3: b64(D[3]), NU: b64(NU), N0: b64(N0), AB: b64(AB), BAR: b64(BAR), BIRTH: b64(BIRTH) } };
    }
    function importer(e) {
      if (!e || !e.grilles) return false;
      var Wo = W, Ho = H;
      W = e.W; H = e.H; allouer();
      var g = e.grilles;
      D = [deb64(g.D0, Float32Array), deb64(g.D1, Float32Array), deb64(g.D2, Float32Array), deb64(g.D3, Float32Array)];
      NU = deb64(g.NU, Float32Array); N0 = deb64(g.N0, Float32Array); AB = deb64(g.AB, Float32Array); BAR = deb64(g.BAR, Uint8Array); BIRTH = deb64(g.BIRTH, Float32Array);
      T = e.T; colonies = e.colonies || 1; fini = !!e.fini; tFin = e.tFin; aAmorce = true;
      pointes = []; cnt = [0, 0, 0, 0]; impulsions = []; perles = []; spores = []; ondes = []; seq = 0;
      setAmbiance(e.ambiance); mode = e.mode; duree = e.duree;
      stats();
      if (Wo !== W || Ho !== H) redimensionner(Wo, Ho);
      return true;
    }
    function setAmbiance(nom) { if (AMBIANCES[nom]) { ambNom = nom; AMB = AMBIANCES[nom]; } }

    /* grille pour le nuanceur : R densité, G âge, B sillon, A espèce dominante */
    function grilleRGBA(buf, ageS) {
      for (var i = 0; i < NC; i++) {
        var t0 = D[0][i] + D[1][i] + D[2][i] + D[3][i], o = i * 4, b = BIRTH[i];
        buf[o] = Math.min(255, t0 * 170);
        buf[o + 1] = b < 0 ? 0 : Math.min(255, ((T - b) / ageS) * 255);
        buf[o + 2] = BAR[i] === 2 ? 255 : BAR[i] === 1 ? 150 : 0;
        var best = 0, bm = 0; for (var s = 0; s < 4; s++) if (D[s][i] > bm) { bm = D[s][i]; best = s; }
        buf[o + 3] = best * 85;
      }
      grilleSale = false;
    }

    return {
      pas: pas, semer: function (x, y, s) { semer(x, y, s); aAmorce = true; }, nourrir: nourrir, tracer: tracer, gratter: gratter, onde: onde,
      redimensionner: redimensionner, exporter: exporter, importer: importer, grilleRGBA: grilleRGBA, cible: cible, stats: stats,
      // accès pour le rendu
      segs: segs, gommes: gommes, NX: NX, NY: NY, COULEURS: COULEURS,
      get pointes() { return pointes; }, get impulsions() { return impulsions; }, get perles() { return perles; }, get gouttes() { return gouttes; },
      get spores() { return spores; }, get ondes() { return ondes; }, get points() { return points; }, evts: evts,
      get T() { return T; }, get W() { return W; }, get H() { return H; }, get GW() { return GW; }, get GH() { return GH; }, CS: CS,
      get couverture() { return cov; }, get couvEsp() { return covEsp; }, get vigueur() { return vig; }, get deficit() { return deficit; },
      get nNoeuds() { return Math.min(seq, NMAX); }, get colonies() { return colonies; }, get fini() { return fini; }, get tFin() { return tFin; },
      get grilleSale() { return grilleSale; }, get decor() { return decor; }, get ambiance() { return ambNom; }, get AMB() { return AMB; },
      get mode() { return mode; }, get duree() { return duree; }, get kS() { return kS; }, get graine() { return graine; },
      set duree(v) { duree = Math.max(60, +v || 600); }, set mode(v) { mode = v === 'combat' ? 'combat' : 'colonisation'; },
      set ambiance(v) { setAmbiance(v); }, set qualite(v) { TMAXQ = QUALITES[v] || TMAXQ; }, set inclinaison(v) { incl = v ? [+v.x || +v[0] || 0, +v.y || +v[1] || 0] : [0, 0]; },
      set amorce(v) { amorce = !!v; },
      ACIDE: ACIDE, IVOIRE: IVOIRE, OR: OR,
    };
  }

  return { creer: creer, AMBIANCES: AMBIANCES, QUALITES: QUALITES };
})();
