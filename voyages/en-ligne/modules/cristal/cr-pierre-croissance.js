/* Le Cristal · la pierre, croissance (voir CONTRAT.md). Aucune image ici : ce fichier marche aussi sous Node et dans un travailleur
   (toute la matière est dans `fabrique`, dont le texte est donné tel quel au travailleur par cr-pierre-atelier.js).

   Un cristal est décrit par ses faces, chacune avançant à sa propre vitesse depuis le germe. Un point x est atteint par le cristal i à
       T_i(x) = t0_i + max sur les faces de (n · (x - germe)) / vitesse
   et il appartient au premier arrivé. Cette seule règle donne tout : la forme (homothétique tant que rien ne la gêne), les plans de
   contact, les bandes de croissance (T constant) qui portent la couleur, et la coupe, qui retrouve toujours les mêmes cristaux.
   Concurrence : quand la pointe d'un cristal entre dans un voisin déjà là, elle est bloquée et le cristal cesse de grandir
   (les germes couchés sont ainsi étouffés, Kolmogorov 1949, « sélection géométrique »). Simplifications annoncées : vitesses constantes,
   pas de transport du liquide, un cristal bloqué par la pointe est arrêté tout entier.
   Deux familles : le quartz (six faces de prisme, six de rhomboèdre : r, lentes donc grandes, et z) et les cristaux cubiques
   (six faces de cube, huit d'octaèdre) pour la fluorite et la pyrite. */
(function (racine) {
  'use strict';
  function fabrique(CR) {
    const S = Math.sin(51.79 * Math.PI / 180), C = Math.cos(51.79 * Math.PI / 180);   // angle réel entre l'axe c et les rhomboèdres du quartz
    const U = [[1, 0], [0.5, Math.sqrt(3) / 2], [-0.5, Math.sqrt(3) / 2]], R3 = 1 / Math.sqrt(3);
    /* quartz, faces 0..5 : m à 0, 60, 120, 180, 240, 300° ; 6..11 : rhomboèdres aux mêmes azimuts (r à 0, 120, 240 ; z ailleurs) ;
       12 : base ; 13 : dessus plat (la glace seulement) */
    const NQ = [];
    for (let k = 0; k < 6; k++) { const s = k < 3 ? 1 : -1, u = U[k % 3]; NQ.push([s * u[0], s * u[1], 0]); }
    for (let k = 0; k < 6; k++) { const n = NQ[k]; NQ.push([S * n[0], S * n[1], C]); }
    NQ.push([0, 0, -1], [0, 0, 1]);
    /* cube : ±x ±y ±z ; octaèdre : ± quatre diagonales (la quatrième paire en 12 et 13) */
    const NC = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]], DG = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]].map((v) => v.map((x) => x * R3));
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) NC.push(DG[k].map((x) => x * s));
    NC.push(DG[3], DG[3].map((x) => -x));
    const MAJEUR = [1, 0, 1, 0, 1, 0], LOIN = 50;
    const FAMILLES = { quartz: { normales: NQ }, cube: { normales: NC } };

    const alea = (graine) => { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const tourner = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
    const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    /* rotation qui mène z sur n, puis `tour` autour de l'axe */
    function versAxe(n, tour) {
      let q = n[2] < -0.9999 ? [1, 0, 0, 0] : [-n[1], n[0], 0, 1 + n[2]];
      const l = Math.hypot(q[0], q[1], q[2], q[3]); q = q.map((v) => v / l);
      return mulQ(q, [0, 0, Math.sin(tour / 2), Math.cos(tour / 2)]);
    }

    /* ── la pierre : rayon intérieur (la cavité), extérieur (la roche) et épaisseur d'agate selon la direction ── */
    function forme(graine, o) {
      o = o || {};
      const r = alea(graine ^ 0x51ED27), bosses = [], ext = [], axes = [0.93 + 0.12 * r(), 0.80 + 0.12 * r(), 0.86 + 0.12 * r()], dir = () => unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
      for (let i = 0; i < 12; i++) bosses.push({ d: dir(), a: (r() - 0.45) * 0.09, k: 3 + 6 * r() });
      for (let i = 0; i < 40; i++) ext.push({ d: dir(), a: (r() - 0.35) * 0.055, k: 10 + 40 * r() });
      /* la croûte : un ruban qui enfle et s'amincit, et deux ou trois renflements */
      const s = alea(graine ^ 0x7A11), ph = [0, 1, 2, 3].map(() => s() * 6.283), renfl = [];
      for (let i = 0; i < 3; i++) renfl.push({ d: unit([s() * 2 - 1, s() * 2 - 1, s() * 2 - 1]), a: 0.03 + 0.045 * s(), k: 16 + 20 * s() });
      const lobes = (L, d) => { let t = 0; for (const b of L) { const e = b.k * (b.d[0] * d[0] + b.d[1] * d[1] + b.d[2] * d[2] - 1); if (e > -9) t += b.a * Math.exp(e); } return t; };
      const vide = o.vide || 0.80, ep = o.agate == null ? 1 : o.agate;
      const interieur = (d) => { const e = 1 / Math.hypot(d[0] / axes[0], d[1] / axes[1], d[2] / axes[2]); return vide * e * (1 + lobes(bosses, d)); };
      const croute = (d) => ep * Math.max(0.018, 0.050 + 0.022 * Math.sin(2.1 * d[0] + 1.3 * d[1] + ph[0]) * Math.cos(1.7 * d[2] + ph[1]) + 0.012 * Math.sin(5.3 * d[1] - 3.1 * d[2] + ph[2]) + 0.006 * Math.sin(9.7 * d[0] + 6.1 * d[2] + ph[3]) + lobes(renfl, d));
      const exterieur = (d) => 0.80 / vide * interieur(d) + 0.147 + 0.02 * Math.sin(3 * d[1] - 2 * d[2]) + lobes(ext, d) + 0.6 * lobes(renfl, d);
      return { interieur, exterieur, croute, axes };
    }

    /* un germe : position, axe, vitesses des faces (forme de taille 1 à τ = 1) */
    function germe(p, n, r, o) {
      o = o || {};
      const d = [], v = o.vitesse || 1, inegal = o.inegal == null ? 1 : o.inegal;
      if (o.famille === 'cube') {
        const oct = o.octa || 0;      // 0 : cube pur ; 1 : octaèdre pur ; entre les deux, coins coupés
        for (let k = 0; k < 6; k++) d.push(v * (1 + inegal * (r() - 0.5) * 0.34) * (oct > 0.5 ? 1 + (oct - 0.5) * 3 : 1) * 0.5);
        for (let k = 0; k < 8; k++) d.push(v * (1 + inegal * (r() - 0.5) * 0.16) * (oct > 0 ? 0.5 * (1.72 - 0.86 * oct) : 9));
        return { p, q: versAxe(n, r() * 6.2832), n, d, c: 1, t0: o.t0 || 0, tau: 1, graine: r(), lait: r(), teinte: r(), fissure: r(), hb: 0, tip: 1, bas: -LOIN, genre: 0 };
      }
      const base = o.largeur || 0.5;
      for (let k = 0; k < 6; k++) d.push(v * base * (1 + inegal * (r() - 0.45) * 0.62));
      const h = v * C * (0.96 + 0.08 * r());
      for (let k = 0; k < 6; k++) d.push(h * (MAJEUR[k] ? 1 + inegal * (r() - 0.5) * 0.30 : 1.07 + inegal * (0.05 + r() * 0.34)));
      const q = versAxe(n, r() * 6.2832);
      return { p, q, n, d, c: 0, t0: o.t0 || 0, tau: 1, graine: r(), lait: r(), teinte: r(), fissure: r(), hb: 0, tip: 1, bas: -0.35 * v, genre: 0 };
    }
    const plansDe = (g) => { const P = (g.c ? NC : NQ).map((n, k) => ({ n, d: g.d[k] })); if (!g.c) { P[12].d = -g.bas; P[13].d = g.dessus || LOIN; } return P; };
    /* instant relatif (0..1 à la taille finale) auquel le cristal atteint le point local */
    function rel(g, x, y, z) { let t = -1e9; const N = g.c ? NC : NQ, n = g.c ? 14 : 12; for (let k = 0; k < n; k++) { const m = N[k]; t = Math.max(t, (m[0] * x + m[1] * y + m[2] * z) / g.d[k]); } return g.dessus ? Math.max(t, z / g.dessus) : t; }
    const local = (g, x) => tourner([-g.q[0], -g.q[1], -g.q[2], g.q[3]], [x[0] - g.p[0], x[1] - g.p[1], x[2] - g.p[2]]);
    const arrivee = (g, x) => { const l = local(g, x); return l[2] < g.bas * g.tau ? 1e9 : g.t0 + rel(g, l[0], l[1], l[2]); };
    const axer = (g) => { g.X = tourner(g.q, [1, 0, 0]); g.Y = tourner(g.q, [0, 1, 0]); g.Z = tourner(g.q, [0, 0, 1]); return g; };
    /* local + rel en une fois, sans rien créer (appelé des millions de fois) ; g.X, g.Y, g.Z : axes du cristal ; sous zmin : jamais */
    function vite(g, x, y, z, zmin) {
      const p = g.p, X = g.X, Y = g.Y, Z = g.Z, d = g.d; x -= p[0]; y -= p[1]; z -= p[2];
      const lz = Z[0] * x + Z[1] * y + Z[2] * z; if (lz < zmin) return 1e9;
      const lx = X[0] * x + X[1] * y + X[2] * z, ly = Y[0] * x + Y[1] * y + Y[2] * z;
      if (g.c) {
        let t = Math.max(lx > 0 ? lx / d[0] : -lx / d[3], ly > 0 ? ly / d[1] : -ly / d[4], lz > 0 ? lz / d[2] : -lz / d[5]);
        const a = (lx + ly) * R3, b = (lx - ly) * R3, e = lz * R3;
        return Math.max(t, (a + e) / d[6], (a - e) / d[7], (b + e) / d[8], (-a - e) / d[9], (e - a) / d[10], (-b - e) / d[11], (e - b) / d[12], (b - e) / d[13]);
      }
      const c = C * lz, a = lx * 0.5, h = ly * 0.8660254037844386;
      let t = Math.max(lx > 0 ? lx / d[0] : -lx / d[3], (S * lx + c) / d[6], (c - S * lx) / d[9]);
      let u = a + h; t = Math.max(t, u > 0 ? u / d[1] : -u / d[4], (S * u + c) / d[7], (c - S * u) / d[10]);
      u = h - a; return Math.max(t, u > 0 ? u / d[2] : -u / d[5], (S * u + c) / d[8], (c - S * u) / d[11]);
    }

    /* polyèdre : liste de faces { k, pts } en coordonnées locales */
    function polyedre(g) {
      const plans = plansDe(g), faces = [];
      for (let k = 0; k < 14; k++) {
        const { n, d } = plans[k]; if (d >= LOIN) continue;
        const a = unit(Math.abs(n[2]) < 0.9 ? croix([0, 0, 1], n) : croix([1, 0, 0], n)), b = croix(n, a), R = 6;
        let P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [n[0] * d + R * (u * a[0] + v * b[0]), n[1] * d + R * (u * a[1] + v * b[1]), n[2] * d + R * (u * a[2] + v * b[2])]);
        for (let j = 0; j < 14 && P.length; j++) {
          if (j === k) continue; const q = plans[j]; if (q.d >= LOIN) continue; const m = q.n, Q = []; let dehors = false;
          const D = P.map((A) => { const e = m[0] * A[0] + m[1] * A[1] + m[2] * A[2] - q.d; if (e > 0) dehors = true; return e; }); if (!dehors) continue;
          for (let i = 0; i < P.length; i++) { const A = P[i], i1 = (i + 1) % P.length, B = P[i1], da = D[i], db = D[i1]; if (da <= 0) Q.push(A); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); Q.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]), A[2] + t * (B[2] - A[2])]); } }
          P = Q;
        }
        if (P.length > 2) faces.push({ k, pts: P });
      }
      return faces;
    }
    /* la pointe : le sommet le plus haut sur l'axe (quartz), ou le plus avancé vers le vide (cube) */
    function mesurer(g) {
      g.faces = polyedre(g); let t = [0, 0, 0], m = -9, r = 0; const v = g.c ? tourner([-g.q[0], -g.q[1], -g.q[2], g.q[3]], g.vers || g.n) : [0, 0, 1];
      for (const f of g.faces) for (const p of f.pts) { const e = scal(p, v); if (e > m) { m = e; t = p; } r = Math.max(r, Math.hypot(p[0], p[1], p[2])); }
      g.pointe = t; g.tip = m; g.rayon = r; return g;
    }

    /* ── faire pousser une cavité ──
       o : { graine, mineral, germes, duree (longueur d'une pointe libre), ajoutes: [{p, n, …}], retires: [id], semis, cuit } */
    const MINERAUX = {
      quartz: { germes: 5200, duree: 0.17, semis: 460, penche: 1.05, forme: {} },
      fluorite: { germes: 620, duree: 0.21, semis: 170, penche: 3.1, octa: 0, forme: { agate: 0.55 } },
      octaedre: { germes: 560, duree: 0.22, semis: 150, penche: 3.1, octa: 1, forme: { agate: 0.55 } },
      pyrite: { germes: 520, duree: 0.24, semis: 200, penche: 3.1, octa: 0.06, inegal: 0.5, forme: { agate: 0.25 } }
    };
    function pousser(o) {
      const D = MINERAUX[(o && o.mineral) || 'quartz']; o = Object.assign({ graine: 7, mineral: 'quartz', ajoutes: [], retires: [], grands: 0.018 }, D, o);
      const F = forme(o.graine, o.forme), r = alea(o.graine), G = [], or = Math.PI * (3 - Math.sqrt(5)), cube = o.mineral !== 'quartz';
      for (let i = 0; i < o.germes; i++) {
        const y = 1 - 2 * (i + 0.5) / o.germes, a = i * or, h = Math.sqrt(1 - y * y), j = 1.7 / Math.sqrt(o.germes);
        const d = unit([h * Math.cos(a) + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j, h * Math.sin(a) + (r() - 0.5) * 2 * j]);
        const R = F.interieur(d), p = [d[0] * R, d[1] * R, d[2] * R];
        const t1 = unit(croix(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), t2 = croix(d, t1), pen = Math.pow(r(), 0.75) * o.penche, az = r() * 6.2832;
        const n = unit([0, 1, 2].map((k) => -d[k] * Math.cos(pen) + Math.sin(pen) * (Math.cos(az) * t1[k] + Math.sin(az) * t2[k])));
        let g;
        if (cube) { const gros = r(); g = germe(p, n, r, { famille: 'cube', octa: o.octa, inegal: o.inegal, vitesse: 0.42 + 1.25 * gros * gros * gros + 0.2 * r(), t0: 0.35 * o.duree * r() * r() }); g.vers = d.map((v) => -v); }
        else {
          const grand = r() < o.grands;
          g = germe(p, grand ? unit([n[0] - 1.6 * d[0], n[1] - 1.6 * d[1], n[2] - 1.6 * d[2]]) : n, r, { largeur: grand ? 0.21 + 0.10 * r() : 0.36 + 0.26 * r(), vitesse: grand ? 1.5 + 0.7 * r() : 0.72 + 0.5 * r(), t0: grand ? 0 : 0.25 * o.duree * r() * r() });
          if (grand) g.genre = 1;
        }
        g.id = i; G.push(g);
      }
      o.ajoutes.forEach((a, k) => { const g = germe(a.p, a.n, alea(a.graine || 1), Object.assign({ famille: cube ? 'cube' : 'quartz', octa: o.octa, largeur: 0.24, vitesse: 1.9 }, a)); g.id = 60000 + k; g.genre = 1; g.vers = unit(a.p.map((v) => -v)); G.push(g); });
      let gardes;
      if (o.cuit) gardes = decuire(o.cuit, G, o.duree);
      else { const vivants = G.filter((g) => !o.retires.includes(g.id)); concurrence(vivants, o.duree, F); gardes = trier(vivants, o.duree); }
      finir(gardes);
      if (o.semis) semer(gardes, o, F);
      return { v: 1, o, forme: F, duree: o.duree, cristaux: gardes, germes: o.germes, mineral: o.mineral };
    }

    /* voisins possibles de chacun jusqu'à l'instant `fin` (rayons déjà arrêtés compris) ; debut : seulement ceux que la POINTE des vivants
       peut rencontrer entre debut et fin */
    function voisins(L, fin, debut) {
      const ray = L.map((g) => g.rayon * Math.max(0, Math.min(fin, g.arret) - g.t0)), gros = [], cote = 0.08, H = new Map();
      const cle = (a, b, c) => (a + 64) * 16384 + (b + 64) * 128 + c + 64; let max = 0;
      L.forEach((g, i) => { if (ray[i] <= 0) return; if (ray[i] > 0.16) { gros.push(i); return; } max = Math.max(max, ray[i]); const k = cle(Math.floor(g.p[0] / cote), Math.floor(g.p[1] / cote), Math.floor(g.p[2] / cote)), q = H.get(k); if (q) q.push(i); else H.set(k, [i]); });
      return L.map((g, i) => {
        const V = []; let ri = ray[i], C0 = g.p; if (debut != null) { if (g.arret < fin || g.t0 >= fin) return V; const a = Math.max(0, debut - g.t0), b = fin - g.t0, m = (a + b) / 2; C0 = [g.p[0] + g.dir[0] * m, g.p[1] + g.dir[1] * m, g.p[2] + g.dir[2] * m]; ri = (b - a) / 2 * Math.hypot(g.dir[0], g.dir[1], g.dir[2]); }
        const n = Math.ceil((ri + max) / cote), c0 = Math.floor(C0[0] / cote), c1 = Math.floor(C0[1] / cote), c2 = Math.floor(C0[2] / cote);
        const voir = (j) => { if (j === i) return; const h = L[j], s = ri + ray[j], x = C0[0] - h.p[0], y = C0[1] - h.p[1], z = C0[2] - h.p[2]; if (x * x + y * y + z * z < s * s) V.push(j); };
        for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let d = -n; d <= n; d++) { const q = H.get(cle(c0 + a, c1 + b, c2 + d)); if (q) for (let e = 0; e < q.length; e++) voir(q[e]); }
        for (let e = 0; e < gros.length; e++) voir(gros[e]);
        return V;
      });
    }
    const CUIT = 65535;
    function concurrence(L, fin, F) {
      L.forEach((g) => { mesurer(g); g.arret = fin; g.dir = tourner(g.q, g.pointe); axer(g); });
      let V = null; const bas = (h) => (h.c ? -LOIN : 0);
      const pris = (i, t) => {      // la pointe de i à l'instant t est-elle dans un voisin déjà là (ou dans la paroi d'en face) ?
        const g = L[i], s = t - g.t0, x = g.p[0] + g.dir[0] * s, y = g.p[1] + g.dir[1] * s, z = g.p[2] + g.dir[2] * s, W = V[i];
        for (let e = 0; e < W.length; e++) { const h = L[W[e]]; if (h.t0 < t && h.t0 + vite(h, x, y, z, bas(h)) < Math.min(t, h.arret) - 1e-6) return true; }
        const R = Math.hypot(x, y, z); return s > 0.12 && R > F.interieur([x / R, y / R, z / R]);
      };
      let debut = 0;
      for (const [part, pas] of [[0.06, 5], [0.14, 6], [0.28, 8], [0.5, 9], [0.75, 9], [1, 9]]) {
        const bout = fin * part; V = voisins(L, bout, debut);
        for (let k = 1; k <= pas; k++) {
          const t = debut + (bout - debut) * k / pas, avant = debut + (bout - debut) * (k - 1) / pas;
          for (let i = 0; i < L.length; i++) {
            const g = L[i]; if (g.arret < fin || g.t0 >= t || !pris(i, t)) continue;
            let a = Math.max(avant, g.t0), b = t; for (let e = 0; e < 5; e++) { const m = (a + b) / 2; if (pris(i, m)) b = m; else a = m; }
            g.arret = Math.min(CUIT - 1, Math.round(b / fin * CUIT)) / CUIT * fin;      // même arrondi que la version cuite : les deux chemins donnent la même pierre
          }
        }
        debut = bout;
      }
      V = voisins(L, fin); L.forEach((g, i) => { g.voisins = V[i].map((j) => L[j]); });
    }
    /* ensevelis écartés, hauteur où chaque cristal se dégage de ses voisins */
    function trier(L, fin) {
      const dans = (g, x, y, z) => { const V = g.voisins; for (let e = 0; e < V.length; e++) { const h = V[e]; if (h.tauF > 0 && vite(h, x, y, z, h.bas * h.tauF) < h.tauF - 1e-5) return true; } return false; };
      L.forEach((g) => { g.tauF = Math.max(0, g.arret - g.t0); }); const gardes = [];
      L.forEach((g) => g.voisins.sort((a, b) => b.tauF * b.rayon - a.tauF * a.rayon));
      const libre = (g, m) => { const w = tourner(g.q, m); return !dans(g, g.p[0] + w[0], g.p[1] + w[1], g.p[2] + w[2]); };
      for (const g of L) {
        if (g.tauF < 0.004) continue; let vu = false; const s = g.tauF;
        for (const f of g.faces) { if (!g.c && f.k === 12) continue; const c = [0, 0, 0]; f.pts.forEach((p) => { for (let k = 0; k < 3; k++) c[k] += p[k] / f.pts.length; });
          for (const p of f.pts.concat([c])) { const m = [0, 1, 2].map((k) => (p[k] * 0.98 + c[k] * 0.02) * s); if (g.c ? scal(tourner(g.q, m), g.vers) < -0.01 : m[2] < -0.02) continue; if (libre(g, m)) { vu = true; break; } }
          if (vu) break; }
        if (!vu) continue;
        let hb = 0;
        if (!g.c) for (let e = 9; e >= 0; e--) { const z = g.tip * e / 10; let n = 0; for (let a = 0; a < 6; a++) { const u = NQ[a], R = Math.min(g.d[a], (g.d[6 + a] - C * z) / S); if (libre(g, [u[0] * R * s, u[1] * R * s, z * s])) n++; } if (n < 3) { hb = e; break; } }
        g.hb = hb / 10 * g.tip; g.hbE = hb; gardes.push(g);
      }
      return gardes;
    }
    /* mise à la taille finale : d, tip… deviennent des longueurs réelles ; à l'instant t, on les multiplie par (t − t0) / tau */
    function finir(gardes) {
      for (const g of gardes) { const s = g.tauF; g.d = g.d.map((v) => (v * s > LOIN / 4 ? LOIN : v * s)); g.tip *= s; g.hb *= s; if (!g.c) g.bas *= s; g.rayon *= s; g.faces = g.faces.map((f) => ({ k: f.k, pts: f.pts.map((p) => p.map((v) => v * s)) })); g.pointe = g.pointe.map((v) => v * s); g.tau = s; delete g.voisins; delete g.dir; delete g.arret; delete g.tauF; }
    }
    /* la version cuite : qui survit, quand il s'arrête, où il se dégage (trois entiers par cristal) ; tout le reste se recalcule */
    function cuire(o) { const G = pousser(Object.assign({}, o, { semis: 0 })), L = G.cristaux, B = new Uint16Array(L.length * 3); L.forEach((g, i) => B.set([g.id, Math.round((g.t0 + g.tau) / G.duree * CUIT), g.hbE], i * 3)); return B; }
    function decuire(B, G, fin) { const L = []; for (let i = 0; i < B.length; i += 3) { const g = mesurer(G[B[i]]); g.tauF = B[i + 1] / CUIT * fin - g.t0; g.hbE = B[i + 2]; g.hb = g.hbE / 10 * g.tip; axer(g); L.push(g); } return L; }

    /* ── les petits, nés tard sur les flancs des grands (seconde génération) ── */
    function semer(L, o, F) {
      const r = alea(o.graine * 77 + 3), n0 = L.length, fin = o.duree, cube = o.mineral !== 'quartz', cum = []; let s = 0;
      for (const g of L) { s += g.tip * g.tip * (g.tip > 0.1 ? 1 : 0.15); cum.push(s); }
      const pres = (x) => { const V = []; for (let i = 0; i < n0; i++) { const h = L[i], a = x[0] - h.p[0], b = x[1] - h.p[1], c = x[2] - h.p[2]; if (a * a + b * b + c * c < h.rayon * h.rayon) V.push(h); } return V; };
      for (let e = 0, faits = 0; e < o.semis * 5 && faits < o.semis; e++) {
        const cible = r() * s; let a = 0, b = n0 - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] < cible) a = m + 1; else b = m; }
        const g = L[a], fs = g.faces.filter((f) => (g.c ? true : f.k < 6)); if (!fs.length) continue; const f = fs[(r() * fs.length) | 0], P = f.pts, k = 1 + ((r() * (P.length - 2)) | 0); let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const l = [0, 1, 2].map((j) => P[0][j] + u * (P[k][j] - P[0][j]) + v * (P[k + 1][j] - P[0][j])); if (!g.c && (l[2] < g.hb * 0.3 || l[2] > g.tip * 0.72)) continue;
        const nl = (g.c ? NC : NQ)[f.k], w = tourner(g.q, l), nw = tourner(g.q, nl), x = [0, 1, 2].map((j) => g.p[j] + w[j] - nw[j] * 0.002), R = Math.hypot(x[0], x[1], x[2]); if (R > F.interieur(x.map((q) => q / R)) - 0.01) continue;
        const V = pres(x).filter((h) => h !== g), dedans = (y) => V.some((h) => vite(h, y[0], y[1], y[2], h.bas) < h.tau); if (dedans(x)) continue;
        const ax = tourner(g.q, [0, 0, 1]), pen = 0.9, n = unit([0, 1, 2].map((j) => nw[j] + (r() - 0.5) * pen + (cube ? 0 : ax[j] * 0.55))), taille = 0.10 + 0.34 * r() * r();
        const c = germe(x, n, r, cube ? { famille: 'cube', octa: o.octa, vitesse: 1.1 } : { largeur: 0.26 + 0.2 * r(), vitesse: 1 }); c.vers = nw; c.t0 = fin * (1 - taille); c.tauF = fin * taille; c.genre = 2; c.id = 50000 + faits; axer(c); mesurer(c);
        const t = tourner(c.q, c.pointe), y = [0, 1, 2].map((j) => x[j] + t[j] * c.tauF); if (dedans(y)) continue;
        c.hb = 0; c.hbE = 0; c.lait = 0.1 * c.lait; c.fissure = 0; finir([c]); L.push(c); faits++;
      }
    }

    /* rayon contre un cristal à sa taille finale : [entrée, sortie], ou null */
    function percer(g, o, d) {
      const L = [g.p[0] - o[0], g.p[1] - o[1], g.p[2] - o[2]], b = scal(L, d); if (scal(L, L) - b * b > g.rayon * g.rayon) return null;
      const iq = [-g.q[0], -g.q[1], -g.q[2], g.q[3]], p = tourner(iq, [-L[0], -L[1], -L[2]]), v = tourner(iq, d), N = g.c ? NC : NQ; let en = 0, ex = 1e9;
      for (let k = 0; k < 14; k++) { const D = !g.c && k === 12 ? -g.bas : !g.c && k === 13 ? g.dessus || LOIN : g.d[k]; if (D >= LOIN) continue; const n = N[k], e = D - scal(n, p), c = scal(n, v); if (Math.abs(c) < 1e-9) { if (e < 0) return null; continue; } const t = e / c; if (c > 0) ex = Math.min(ex, t); else en = Math.max(en, t); if (en > ex) return null; }
      return [en, ex];
    }
    /* des cristaux seuls, dressés : une pointe de quartz ; « Glace et quartz » : la pointe et une colonne de glace */
    function pointeSeule(graine, o) {
      o = Object.assign({ longueur: 1, largeur: 0.24 }, o); const g = germe([0, 0, 0], [0, 1, 0], alea(graine), { largeur: o.largeur, vitesse: o.longueur });
      g.bas = o.bas == null ? -0.06 : o.bas; g.hb = o.hb == null ? 0.12 : o.hb; g.id = 0; mesurer(axer(g));
      return { v: 1, o, forme: null, duree: 1, cristaux: [g], germes: 1, mineral: 'quartz' };
    }
    function duo(graine) {
      const a = pointeSeule(graine, { longueur: 0.98, largeur: 0.27, bas: -0.30, hb: 0.02 }).cristaux[0], b = germe([0, 0, 0], [0, 1, 0], alea(5), { largeur: 0.30, inegal: 0.10 });
      a.q = [0, 0, 0, 1]; for (let k = 6; k < 12; k++) b.d[k] = LOIN; b.dessus = 0.44; b.bas = -0.44; b.hb = 0; b.lait = 0; b.fissure = 0; b.teinte = 0; b.indice = 1.31; b.q = [0, 0, 0, 1]; b.id = 1;
      a.fissure = 0.6; [a, b].forEach((g) => mesurer(axer(g)));
      return { v: 1, o: { graine }, forme: null, duree: 1, cristaux: [a, b], germes: 2, mineral: 'quartz' };
    }

    /* ── pour la carte graphique : huit texels par cristal, une grille de listes, et les sommets ── */
    const PAR = 8;
    function donnees(L) {
      const l = 512, n = L.length * PAR, h = Math.max(1, Math.ceil(n / l)), D = new Float32Array(l * h * 4);
      L.forEach((g, i) => { const d = g.d; D.set([...g.p, g.t0, ...g.q, d[0], d[1], d[2], g.tip, d[3], d[4], d[5], g.hb, d[6], d[7], d[8], g.tau, d[9], d[10], d[11], g.graine, g.lait, g.teinte, g.fissure, g.bas, g.rayon, g.genre, g.c ? d[12] : g.dessus || LOIN, g.c ? d[13] : g.indice || 0], i * PAR * 4); });
      return { l, h, D };
    }
    function grille(L, cote) {
      cote = cote || 22; const B = 1.02, pas = 2 * B / cote, listes = Array.from({ length: cote * cote * cote }, () => []);
      L.forEach((g, i) => {
        const Pl = plansDe(g).filter((p) => p.d < LOIN).map(({ n, d }) => { const w = tourner(g.q, n); return [w[0], w[1], w[2], d + scal(w, g.p) + (Math.abs(w[0]) + Math.abs(w[1]) + Math.abs(w[2])) * pas * 0.51]; }), mn = [9, 9, 9], mx = [-9, -9, -9];
        for (const f of g.faces) for (const q of f.pts) { const w = tourner(g.q, q); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k] + g.p[k]); mx[k] = Math.max(mx[k], w[k] + g.p[k]); } }
        const a = mn.map((v) => Math.max(0, Math.floor((v + B) / pas - 0.01))), b = mx.map((v) => Math.min(cote - 1, Math.floor((v + B) / pas + 0.01)));
        for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
          const c0 = (x + 0.5) * pas - B, c1 = (y + 0.5) * pas - B, c2 = (z + 0.5) * pas - B; let hors = false;
          for (const p of Pl) if (p[0] * c0 + p[1] * c1 + p[2] * c2 > p[3]) { hors = true; break; }
          if (!hors) listes[(z * cote + y) * cote + x].push(i);
        }
      });
      const tete = new Uint32Array(cote * cote * cote * 2), suite = []; listes.forEach((q, i) => { tete[i * 2] = suite.length; tete[i * 2 + 1] = q.length; for (const v of q) suite.push(v); });
      const lS = 1024, hS = Math.max(1, Math.ceil(suite.length / lS)), corps = new Uint16Array(lS * hS); corps.set(suite);
      return { cote, B, tete, lS, hS, corps, total: suite.length, max: Math.max(...listes.map((q) => q.length)) };
    }
    /* on ne garde pas ce qui s'enfonce à plus de 4 centièmes sous la paroi : la pierre le cache, et il ne doit pas ressortir dehors ;
       bornes : où commencent les sommets de chaque cristal (chaque moitié ne dessine que les siens) */
    function sommets(L, seul) {
      const v = [], bornes = new Uint32Array(L.length + 1);
      L.forEach((g, i) => {
        const R = Math.hypot(...g.p), n = !seul ? tourner([-g.q[0], -g.q[1], -g.q[2], g.q[3]], g.p.map((x) => x / R)) : null, d = (p) => scal(n, p) - 0.04;
        for (const f of g.faces) {
          let Q = f.pts; if (n) { Q = []; f.pts.forEach((A, k) => { const B = f.pts[(k + 1) % f.pts.length], a = d(A), b = d(B); if (a <= 0) Q.push(A); if (a * b < 0) { const t = a / (a - b); Q.push(A.map((x, j) => x + t * (B[j] - x))); } }); }
          for (let k = 1; k + 1 < Q.length; k++) for (const p of [Q[0], Q[k], Q[k + 1]]) v.push(p[0], p[1], p[2], i * 16 + f.k);
        }
        bornes[i + 1] = v.length / 4;
      });
      return { v: new Float32Array(v), bornes };
    }
    /* sphère déformée : rayon selon la direction, normales tirées de la grille elle-même */
    function coquille(rayon, nu, nv, sens) {
      const D = new Float32Array((nu + 1) * (nv + 1) * 6), I = new Uint32Array(nu * nv * 6), L = nu + 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i % nu) / nu * 2 * Math.PI, b = Math.min(Math.PI - 1e-3, Math.max(1e-3, j / nv * Math.PI)), s = Math.sin(b), d = [s * Math.cos(a), Math.cos(b), s * Math.sin(a)], r = rayon(d), k = (j * L + i) * 6; D[k] = d[0] * r; D[k + 1] = d[1] * r; D[k + 2] = d[2] * r; }
      const P = (i, j) => { const k = (j * L + ((i + nu) % nu)) * 6; return [D[k], D[k + 1], D[k + 2]]; };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = (j * L + i) * 6, bord = j === 0 || j === nv, a = P(i - 1, j), b = P(i + 1, j), c = P(i, Math.max(0, j - 1)), d = P(i, Math.min(nv, j + 1)), p = [D[k], D[k + 1], D[k + 2]];
        let n = bord ? unit(p) : unit(croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])); if (scal(n, p) * sens < 0) n = n.map((v) => -v); D[k + 3] = n[0]; D[k + 4] = n[1]; D[k + 5] = n[2];
      }
      let k = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * L + i, b = a + L; I[k++] = a; I[k++] = b; I[k++] = a + 1; I[k++] = a + 1; I[k++] = b; I[k++] = b + 1; }
      return { D, I };
    }
    const FACES = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
    function cubeForme(F, n) { return FACES.map((f) => { const A = new Float32Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = unit(f((i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1)); A.set([F.interieur(q), F.exterieur(q), F.croute(q), 0], (j * n + i) * 4); } return A; }); }
    const peau = (graine, mineral) => { const F = forme(graine, MINERAUX[mineral || 'quartz'].forme); return { ext: coquille(F.exterieur, 144, 88, 1), int: coquille((q) => F.interieur(q) + 0.004, 72, 44, -1), forme: cubeForme(F, 48), n: 48 }; };

    /* ── un belvédère dans la cavité : au ras des pointes, de grandes tours devant, le fond de la cavité au loin ── */
    function belvedere(G) {
      const L = G.cristaux.filter((c) => c.genre < 2), F = G.forme, r = alea(G.o.graine * 31 + 5), cube = L[0].c; let mieux = null;
      for (let i = 0; i < 90; i++) {
        const n = unit([r() * 2 - 1, r() * 1.2 - 1.05, r() * 2 - 1]), prof = 0.24 + 0.16 * r(), R = F.interieur(n) - prof, o = n.map((v) => v * R), up = n.map((v) => -v), t1 = unit(croix(up, [r() - 0.5, r() - 0.5, r() - 0.5])), d = unit([0, 1, 2].map((j) => t1[j] * 0.90 + up[j] * 0.06)), z = d.map((v) => -v), x = unit(croix(up, z)), y = croix(z, x);
        const proches = L.filter((c) => Math.hypot(c.p[0] - o[0], c.p[1] - o[1], c.p[2] - o[2]) < c.rayon + 1.7); let note = 0, court = 9, ciel = 0;
        for (let a = -3; a <= 3; a++) for (let b = -4; b <= 4; b++) {
          const v = unit([0, 1, 2].map((j) => d[j] + x[j] * a * 0.13 + y[j] * b * 0.15)); let t = 9, q = null; for (const c of proches) { const e = percer(c, o, v); if (e && e[0] < t) { t = e[0]; q = c; } }
          court = Math.min(court, t); if (t < 0.15) note -= 4; else if (t < 0.42) note += (b < 0 ? 0.9 : Math.abs(a) > 1 ? 0.8 : -0.5) * (q && q.genre === 1 ? 1.5 : 1); else if (t > 0.75) { note += 0.8; ciel++; } else note += 0.25;
          if (q && !cube && local(q, [0, 1, 2].map((j) => o[j] + v[j] * t))[2] < q.hb * 0.7) note -= t < 0.4 ? 1.6 : 0.3;
        }
        if (court < 0.10) note -= 25; note += Math.min(ciel, 14) * 0.25; if (!mieux || note > mieux.note) mieux = { note, oeil: o, dir: d, haut: up };
      }
      return mieux;
    }

    /* ── la lame mince : ce qu'une tranche de pierre, taillée dans le plan de coupe, laisse à la lumière (la plaque de la lanterne) ──
       N : [normale, décalage] ; épaisseur vraie de matière dans la lame, orientation de l'axe optique, âge. */
    function lame(G, N, A, B, cote, demi) {
      const L = G.cristaux, F = G.forme, n = cote * cote, ep = new Float32Array(n), ori = new Float32Array(n), age = new Float32Array(n), E = 0.90, K = demi || 0.045, PAS = 6;
      const pres = L.filter((c) => Math.abs(scal(c.p, N) - N[3]) < c.rayon + K), BL = 24, blocs = Array.from({ length: BL * BL }, () => []);
      for (const c of pres) { const u = scal(c.p, A), v = scal(c.p, B), f = (w) => (w / E * 0.5 + 0.5) * BL, a0 = Math.max(0, Math.floor(f(u - c.rayon))), a1 = Math.min(BL - 1, Math.floor(f(u + c.rayon))), b0 = Math.max(0, Math.floor(f(v - c.rayon))), b1 = Math.min(BL - 1, Math.floor(f(v + c.rayon))); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) blocs[b * BL + a].push(c); }
      for (const c of pres) { const w = tourner(c.q, [0, 0, 1]); let a = Math.atan2(scal(w, B), scal(w, A)) / Math.PI; a = a - Math.floor(a); c.ang = a; }
      for (let j = 0; j < cote; j++) for (let i = 0; i < cote; i++) {
        const u = ((i + 0.5) / cote * 2 - 1) * E, v = (1 - (j + 0.5) / cote * 2) * E, Q = blocs[Math.min(BL - 1, Math.floor((v / E * 0.5 + 0.5) * BL)) * BL + Math.min(BL - 1, Math.floor((u / E * 0.5 + 0.5) * BL))], k = j * cote + i; let m = 0, coul = 0, qui = null, tm = 0;
        const x0 = N[0] * N[3] + A[0] * u + B[0] * v, y0 = N[1] * N[3] + A[1] * u + B[1] * v, z0 = N[2] * N[3] + A[2] * u + B[2] * v, r0 = Math.hypot(x0, y0, z0) || 1e-6, dir = [x0 / r0, y0 / r0, z0 / r0], Ri = F.interieur(dir);
        if (r0 > Ri) { const x = (r0 - Ri) / F.croute(dir); if (x < 1) { ep[k] = 0.42 + 0.16 * Math.sin(x * 31 + 2 * Math.sin(x * 9 + u * 7)); ori[k] = (Math.atan2(v, u) / Math.PI + 1) % 1; age[k] = 0.05 * x; } continue; }
        for (let e = 0; e < PAS; e++) { const h = ((e + 0.5) / PAS * 2 - 1) * K, x = x0 + N[0] * h, y = y0 + N[1] * h, z = z0 + N[2] * h; let mn = 1e9, w = null; for (let q = 0; q < Q.length; q++) { const c = Q[q], a = vite(c, x, y, z, c.bas); if (a <= 1 && c.t0 + a * c.tau < mn) { mn = c.t0 + a * c.tau; w = c; } } if (w) { m++; coul += Math.max(0, mn / G.duree - 0.45); qui = w; tm = mn; } }
        if (m) { ep[k] = Math.min(1, m / PAS * (0.42 + 1.0 * coul / m)); ori[k] = qui.ang; age[k] = Math.min(1, 0.1 + 0.9 * tm / G.duree); }
      }
      return { ep, ori, age, cote };
    }
    /* un cristal seul, vu de côté par transparence : épaisseur traversée */
    function profil(g, cote) {
      const n = cote * cote, ep = new Float32Array(n), ori = new Float32Array(n), age = new Float32Array(n), h = Math.max(g.tip, g.dessus || 0), b = g.bas, E = (h - b) * 0.56, my = (h + b) / 2, c = Object.assign({}, g, { p: [0, 0, 0], q: versAxe([0, 1, 0], 0.3) }); let mx = 0;
      for (let j = 0; j < cote; j++) for (let i = 0; i < cote; i++) { const u = ((i + 0.5) / cote * 2 - 1) * E, v = my + (1 - (j + 0.5) / cote * 2) * E, t = percer(c, [u, v, 3], [0, 0, -1]), k = j * cote + i; if (!t) continue; ep[k] = t[1] - t[0]; mx = Math.max(mx, ep[k]); ori[k] = 0.5; const l = local(c, [u, v, 3 - (t[0] + t[1]) / 2]); age[k] = Math.max(0, Math.min(1, rel(c, l[0], l[1], l[2]))); }
      for (let k = 0; k < n; k++) ep[k] = ep[k] / (mx || 1) * 0.9; return { ep, ori, age, cote };
    }
    /* tout ce qu'il faut à la page, tableaux compris (appelé dans le travailleur) */
    function preparer(o, etape) {
      if (o.peau !== false) etape('peau', peau(o.graine, o.mineral));
      const G = pousser(o), d = donnees(G.cristaux), g = grille(G.cristaux), s = sommets(G.cristaux), lieu = belvedere(G);
      return { G, d, g, s, lieu };
    }
    const alleger = (c) => { const r = Object.assign({}, c); delete r.faces; return r; };

    CR.pierreCroissance = { S, C, U, NORMALES: NQ, NORMALES_CUBE: NC, FAMILLES, MINERAUX, LOIN, forme, germe, pousser, cuire, pointeSeule, duo, polyedre, mesurer, axer, arrivee, rel, vite, local, tourner, mulQ, versAxe, donnees, grille, sommets, percer, belvedere, lame, profil, peau, preparer, alleger, alea, unit, croix, scal, PAR };
    return CR.pierreCroissance;
  }
  const P = fabrique(racine.CR); P.fabrique = fabrique;
})(typeof window !== 'undefined' ? window : globalThis);
