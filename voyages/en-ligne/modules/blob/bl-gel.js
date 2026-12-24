/* Voyages — briques/blob · la gélatine : matière malaxable (calcul dans bl-gel.c / bl-gel-wasm.js).
 * BL.gel(options)        : le moteur, synchrone, sans DOM (Node, page ou travailleur).
 * BL.gelTravail(options) : le même, dans un travailleur ; mêmes ordres, états reçus par surEtat(). */
(function (G) {
  "use strict";
  const BL = G.BL = G.BL || {};
  const FABRIQUE = function (G) {
    const BL = G.BL = G.BL || {};
    /* l'ordre suit l'énumération de bl-gel.c ; longueurs en écarts `e`, le reste en cm et s */
    const NOMS = ["gravite", "raideur", "amorti", "seuil", "fluage", "volume", "proche", "cohesion", "frottement", "colle", "casse", "filMax", "lier", "liensMax", "conduite", "grimpe", "vie", "faim", "air", "demiL", "demiP", "rappel", "viscosite", "tenue"];
    const DEFAUT = { gravite: 380, raideur: 10000, amorti: 4, seuil: 0.34, fluage: 8, volume: 14000, proche: 20000, cohesion: 0.25, frottement: 2000, colle: 260, casse: 2.5, filMax: 6, lier: 1.34, liensMax: 14, conduite: 480, grimpe: 5, vie: 1, faim: 130, air: 0.12, demiL: 16, demiP: 10, rappel: 0, viscosite: 0.3, tenue: 150 };
    /* formes des objets : primitives [type, x, y, z, a, b, c] en unités de leur taille (0 sphère, 1 disque, 2 boîte, 3 bâton selon x) */
    const FORMES = {
      horloge: { r: 1, p: [[1, 0, 0, 0, 1, 0.34, 0]] },
      cuillere: { r: 1, p: [[3, 0.28, 0.02, 0, 0.075, 0.62, 0], [1, -0.62, 0, 0, 0.3, 0.07, 0]] },
      flocon: { r: 1, p: [[1, 0, 0, 0, 1, 0.26, 0]] },
      boite: { r: 1.2, p: [[2, 0, 0, 0, 0.7, 0.7, 0.7]] },
      bille: { r: 1, p: [[0, 0, 0, 0, 1, 0, 0]] },
      cle: { r: 1, p: [[3, 0.2, 0, 0, 0.09, 0.66, 0], [1, -0.66, 0, 0, 0.3, 0.09, 0]] },
      voiture: { r: 1, p: [[2, 0, 0, 0, 0.95, 0.3, 0.4]] },
    };
    const TYPES = { boite: 0, cylindre: 1 };
    const octets = (b64) => { const s = atob(b64), t = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) t[i] = s.charCodeAt(i); return t; };

    BL.gel = function (o = {}, module) {
      const m = module || new WebAssembly.Module(octets(G.BL_GEL_WASM)), W = new WebAssembly.Instance(m, {}).exports;
      const F = (k, n) => new Float32Array(W.memory.buffer, W.adr(k), n), I = (k, n) => new Int32Array(W.memory.buffer, W.adr(k), n);
      const NM = 8192, R = F(6, 40), S = F(7, 128 * 12), O = F(8, 24 * 20), OP = F(9, 24 * 32), D = F(10, 80), B = F(11, 96 * 4), V = F(12, 64 * 40), P = F(13, NM * 4), fils = I(14, 8192), stats = F(15, 24), profil = F(16, 34);
      const x = F(0, NM), y = F(1, NM), z = F(2, NM), vx = F(3, NM), vy = F(4, NM), vz = F(5, NM);
      const monde = Object.assign({ l: 32, p: 20 }, o.monde), volume = o.volume || 250, n0 = Math.min(NM, o.n || 4000), e = o.e || Math.cbrt(volume / n0);
      const regl = Object.assign({}, DEFAUT, { demiL: monde.l / 2, demiP: monde.p / 2 }, o.reglages);
      const g = { e, monde, reglages: regl, objets: [], solidesListe: [], x, y, z, vx, vy, vz, stats };
      const poserR = () => NOMS.forEach((k, i) => { R[i] = regl[k]; });
      g.regler = (r) => { Object.assign(regl, r); poserR(); };
      poserR(); W.poser(0, e); W.poser(1, o.graine || 1); W.caler();
      let gr = (o.graine || 1) * 7919 % 2147483647 || 1; const alea = () => (gr = gr * 48271 % 2147483647) / 2147483647;

      /* remplit une forme (dedans(x,y,z)) d'un réseau cubique centré, légèrement brouillé */
      const remplir = (n, bas, haut, dedans) => { const a = 1.2599 * e, pts = [];
        for (let Y = bas[1]; Y <= haut[1]; Y += a / 2) { const k = Math.round((Y - bas[1]) / (a / 2)) & 1; for (let X = bas[0] + k * a / 2; X <= haut[0]; X += a) for (let Z = bas[2] + k * a / 2; Z <= haut[2]; Z += a) { const f = dedans(X, Y, Z); if (f > 0) pts.push([X, Y, Z, f]); } }
        pts.sort((a, b) => b[3] - a[3]); pts.length = Math.min(pts.length, n); /* rangés par voisinage : la mémoire suit l'espace, le calcul va plus vite */ const c = 1.96 * e, cl = (p) => Math.floor(p[2] / c + 500) * 1e6 + Math.floor(p[1] / c + 500) * 1e3 + Math.floor(p[0] / c + 500); pts.sort((a, b) => cl(a) - cl(b)); for (const p of pts) { W.ajouter(p[0] + (alea() - 0.5) * 0.12 * e, p[1] + (alea() - 0.5) * 0.12 * e, p[2] + (alea() - 0.5) * 0.12 * e, 0, 0, 0); } };
      const [cx, cz] = o.centre || [0, 0];
      if (o.bocal) { const b = o.bocal; W.poser(5, 1); W.poser(6, b.y0); W.poser(7, b.y1); W.poser(8, b.x || 0); W.poser(9, b.z || 0);
        for (let i = 0; i <= 32; i++) { const t = i / 32 * (b.profil.length - 1), k = Math.min(b.profil.length - 2, t | 0); profil[i] = b.profil[k] + (b.profil[k + 1] - b.profil[k]) * (t - k); } profil[33] = profil[32];
        const ray = (Y) => profil[Math.max(0, Math.min(32, Math.round((Y - b.y0) / (b.y1 - b.y0) * 32)))] - 0.6 * e;
        remplir(n0, [(b.x || 0) - 12, b.y0 + 0.5 * e, (b.z || 0) - 12], [(b.x || 0) + 12, b.y1, (b.z || 0) + 12], (X, Y, Z) => (Math.hypot(X - (b.x || 0), Z - (b.z || 0)) < ray(Y) ? 100 - Y : 0)); }
      else if (o.vide !== true) { const r = Math.cbrt(volume / 2.0944 * 1.12) * 0.88, hy = r * 1.2; remplir(n0, [cx - r * 1.2, 0.5 * e, cz - r * 1.2], [cx + r * 1.2, r * 1.6, cz + r * 1.2], (X, Y, Z) => 1.4 - ((X - cx) ** 2 + (Z - cz) ** 2) / (r * r) - Y * Y / (hy * hy)); }
      W.poser(11, o.bulles === undefined ? 46 : o.bulles); for (let i = 0; i < 96; i++) B[4 * i + 1] = -99;

      g.solides = (liste) => { g.solidesListe = liste; liste.slice(0, 128).forEach((s, i) => { const a = s.angle || 0; S.set([TYPES[s.type || "boite"], s.x, s.y, s.z, s.r || (s.l / 2), s.h / 2, (s.p || 0) / 2, Math.cos(a), Math.sin(a), 0, 0, 0], i * 12); }); W.poser(2, Math.min(128, liste.length)); };
      g.objet = (q) => { const i = g.objets.length, f = FORMES[q.forme] || FORMES.bille, t = q.taille || 1; if (i >= 24) return -1; const qq = q.q || [0, 0, 0, 1];
        O.set([q.x, q.y, q.z, 0, 0, 0, ...qq, 0, 0, 0, q.densite || 1, 0, 1, f.p.length, f.r * t, 0, q.flotte || 2.6 * t], i * 20);
        f.p.forEach((p, k) => { OP.set([p[0], ...p.slice(1).map((v) => v * t), 0].slice(0, 8), (i * 4 + k) * 8); });
        g.objets.push(Object.assign({}, q, { id: q.id || "o" + i, taille: t, q: qq, avale: 0 })); W.poser(3, g.objets.length); return i; };
      g.deplacer = (i, X, Y, Z) => { O.set([X, Y, Z, 0, 0, 0], i * 20); O[i * 20 + 14] = 0; };
      /* recraché : il part en l'air, et la bête n'en veut plus pendant deux secondes */
      const boude = {}; g.lancer = (i, U, V, Z) => { if (i < g.objets.length) boude[i] = { t: 0, v: [U, V, Z] }; }; const cracher = () => { for (const i in boude) { const b = boude[i], q = i * 20; b.t += TR; if (b.t > 2) { delete boude[i]; continue; } O[q + 14] = 0; if (!b.sorti) { O.set(b.v, q + 3); if (O[q + 1] > stats[7] + 1 || b.t > 0.7) b.sorti = true; } } };
      g.retirer = (i) => { O[i * 20 + 15] = 0; };
      g.cible = (champ, nx, nz) => { if (!champ) { W.poser(4, 0); return; } let s = 0; for (let b = 0; b < 40; b++) for (let a = 0; a < 64; a++) { const v = Math.max(0, champ[Math.min(nx - 1, (a + 0.5) / 64 * nx | 0) + nx * Math.min(nz - 1, (b + 0.5) / 40 * nz | 0)]); V[a + 64 * b] = v; s += v; } if (s > 0) for (let i = 0; i < 2560; i++) V[i] /= s; W.poser(4, s > 0 ? 1 : 0); };
      g.verser = (X, Y, Z, vol, v = [0, -20, 0]) => { let n = Math.round(vol / (e * e * e)); const r = Math.cbrt(vol / 4.19) * 1.05, a = 1.2599 * e; let c = 0; for (let k = 0, Yy = -r; Yy <= r; Yy += a / 2, k ^= 1) for (let Xx = -r + k * a / 2; Xx <= r; Xx += a) for (let Zz = -r + k * a / 2; Zz <= r; Zz += a) if (Xx * Xx + Yy * Yy + Zz * Zz < r * r && n-- > 0 && W.ajouter(X + Xx, Y + Yy, Z + Zz, ...v) >= 0) c++; return c; };
      /* range toute la matière d'un coup sous la forme donnée (à faire quand elle ne se voit pas : ouverture, retour du vrai) */
      g.semer = (champ, nx, nz) => { let s = 0; const H = new Float32Array(2560); for (let b = 0; b < 40; b++) for (let a = 0; a < 64; a++) { const v = Math.max(0, champ[Math.min(nx - 1, (a + 0.5) / 64 * nx | 0) + nx * Math.min(nz - 1, (b + 0.5) / 40 * nz | 0)]); H[a + 64 * b] = v; s += v; } if (!(s > 0)) return 0;
        const N = W.lire(0), L = regl.demiL, Pz = regl.demiP, cx = 2 * L / 64, cz = 2 * Pz / 40, a = 1.2599 * e, k0 = N * e * e * e / (s * cx * cz); let pts = [], f = 1;
        const haut = (X, Z) => { const u = Math.max(0, Math.min(62.99, (X + L) / cx - 0.5)), w = Math.max(0, Math.min(38.99, (Z + Pz) / cz - 0.5)), i = u | 0, j = w | 0, p = u - i, q = w - j; return ((H[i + 64 * j] * (1 - p) + H[i + 1 + 64 * j] * p) * (1 - q) + (H[i + 64 * j + 64] * (1 - p) + H[i + 65 + 64 * j] * p) * q) * k0; };
        const dans = (X, Y, Z) => g.solidesListe.some((o) => { const c = Math.cos(o.angle || 0), n = Math.sin(o.angle || 0), dx = X - o.x, dz = Z - o.z, m = 0.4 * e; return Math.abs(Y - o.y) < o.h / 2 + m && (o.type === "cylindre" ? Math.hypot(dx, dz) < o.r + m : Math.abs(c * dx + n * dz) < o.l / 2 + m && Math.abs(-n * dx + c * dz) < o.p / 2 + m); });
        for (let t = 0; t < 12; t++) { pts = []; for (let k = 0, Y = 0.5 * e; Y < 7; Y += a / 2, k ^= 1) for (let U = -L - Pz + k * a / 2; U < L + Pz; U += a) for (let V = -L - Pz + k * a / 2; V < L + Pz; V += a) { /* réseau tourné et brouillé : aucun rang ne se voit */ const X = 0.8829 * U - 0.4695 * V + (alea() - 0.5) * 0.5 * e, Z = 0.4695 * U + 0.8829 * V + (alea() - 0.5) * 0.5 * e; if (Math.abs(X) > L - 0.5 * e || Math.abs(Z) > Pz - 0.5 * e) continue; const d = haut(X, Z) * f - Y; if (d > 0 && !dans(X, Y, Z)) pts.push([X, Y, Z, d]); } if (pts.length >= N) break; f *= Math.min(1.6, 1.02 + 0.8 * (N / Math.max(1, pts.length) - 1)); }
        pts.sort((p, q) => q[3] - p[3]); pts.length = Math.min(pts.length, N); const c = 1.96 * e, cl = (p) => Math.floor(p[2] / c + 500) * 1e6 + Math.floor(p[1] / c + 500) * 1e3 + Math.floor(p[0] / c + 500); pts.sort((p, q) => cl(p) - cl(q));
        for (const id of Object.keys(doigts)) g.doigt(id, null); while (bras.length) W.lacher(bras.pop().k); W.poser(10, 0); for (const p of pts) W.ajouter(p[0] + (alea() - 0.5) * 0.12 * e, p[1] + (alea() - 0.5) * 0.12 * e, p[2] + (alea() - 0.5) * 0.12 * e, 0, 0, 0); g.cible(champ, nx, nz); for (let i = 0; i < 8; i++) g.trame(); return pts.length; };
      g.couper = (p) => W.couper(...p.point, ...p.normale, p.rayon || 1e3);
      g.secouer = (a, b, c) => W.secouer(a, b, c);

      /* le doigt : au contact il colle ; immobile il s'enfonce ; en glissant il tire à lui ce qu'il tient */
      const doigts = {}, rPrise = o.prise || 1.5;
      const surPlan = (f, r) => { const d = r.direction, n = f.n, k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (Math.abs(k) < 0.05) return f.p; const t = ((f.h[0] - r.origine[0]) * n[0] + (f.h[1] - r.origine[1]) * n[1] + (f.h[2] - r.origine[2]) * n[2]) / k; return [0, 1, 2].map((i) => r.origine[i] + d[i] * t); };
      g.doigt = (id, r) => { let k = Object.keys(doigts).length; let f = doigts[id];
        if (!r) { if (f) { if (f.pris) W.lacher(f.k); delete doigts[id]; } return false; }
        if (!f) { const pris = new Set(Object.values(doigts).map((d) => d.k)); for (k = 0; pris.has(k); k++); if (k > 4) return false; /* 0 à 4 : les doigts ; 5 à 9 : les bras */ f = doigts[id] = { k, pris: false, t: 0 }; }
        const l = Math.hypot(...r.direction); r = { origine: r.origine, direction: r.direction.map((v) => v / l), axe: r.axe };
        if (!f.pris) { const t = W.viser(...r.origine, ...r.direction); if (t < 0) return false; f.h = r.origine.map((v, i) => v + r.direction[i] * t); f.p = f.h.slice(); f.c = f.h.slice(); f.d = r.direction; f.n = r.axe || r.direction; f.t = 0; f.l = 0;
          f.dedans = f.h.map((v, i) => v + f.d[i] * rPrise * 0.45); f.nb = W.prendre(f.k, ...f.dedans, rPrise); f.pris = true; }
        f.p = surPlan(f, r); return true; };
      g.prise = (id) => (doigts[id] && doigts[id].pris ? doigts[id].h : null);
      const bougerDoigts = (dt) => { for (const f of Object.values(doigts)) { if (!f.pris) continue; f.t += dt; const L = Math.hypot(f.p[0] - f.h[0], f.p[1] - f.h[1], f.p[2] - f.h[2]); f.l = Math.max(f.l, L);
        const fond = Math.min(1, f.t / 0.16) * 1.75 * rPrise * Math.max(0, 1 - f.l / (1.5 * rPrise)), leve = -Math.min(1, Math.max(0, f.l / rPrise - 0.5)) * 0.8 * rPrise;
        for (let i = 0; i < 3; i++) { const but = f.p[i] + f.d[i] * (rPrise * 0.45 + fond + leve); f.c[i] += (but - f.c[i]) * Math.min(1, dt * 30); }
        f.c[1] = Math.max(f.c[1], 0.5 * e); const re = fond > 0.1 * rPrise ? rPrise * 0.72 : 0, a = rPrise * 0.95; D.set([1, f.c[0], f.c[1], f.c[2], re, f.c[0] - f.d[0] * a, f.c[1] - f.d[1] * a, f.c[2] - f.d[2] * a], f.k * 8); } };

      /* un bras : la bête elle-même saisit un point de sa peau et le tend quelque part (paroi, couvercle, enseigne), tient, puis lâche */
      const bras = []; g.bras = (de, vers, o = {}) => { const libres = [5, 6, 7, 8, 9].filter((k) => !bras.some((b) => b.k === k)); if (!libres.length) return false; const b = { k: libres[0], de, vers, t: 0, duree: o.duree || 3, tenue: o.tenue === undefined ? 2 : o.tenue, r: o.r || rPrise }; if (!W.prendre(b.k, ...de, b.r)) { W.lacher(b.k); return false; } bras.push(b); return true; };
      g.peau = (X, Z) => { const t = W.viser(X, 60, Z, 0, -1, 0); return t < 0 ? -1 : 60 - t; };
      const bougerBras = (dt) => { for (let i = bras.length - 1; i >= 0; i--) { const b = bras[i]; b.t += dt; if (b.t > b.duree + b.tenue) { W.lacher(b.k); bras.splice(i, 1); continue; } const u = Math.min(1, b.t / b.duree), v = u * u * (3 - 2 * u), h = Math.sin(v * 3.1416) * (b.arc || 0); D.set([1, ...[0, 1, 2].map((c) => b.de[c] + (b.vers[c] - b.de[c]) * v + (c === 1 ? h : 0)), 0], b.k * 8); } };
      /* dans le bocal, sans personne : des lobes montent, se collent au verre, filent, cassent, retombent */
      let prochain = 0.3; const vivre = () => { if (!o.bocal || !regl.vie || g.temps < prochain) return; const b = o.bocal, a = alea() * 6.283, ra = alea() * 0.75, i = (y) => profil[Math.max(0, Math.min(32, Math.round((y - b.y0) / (b.y1 - b.y0) * 32)))]; const X = Math.cos(a) * ra * 3.6, Z = Math.sin(a) * ra * 3.6, Y = g.peau(X, Z); prochain = g.temps + 0.35 + alea() * 0.8; if (Y < 0) return; const voute = alea() < 0.3, y2 = voute ? b.y1 - 0.5 : Math.min(b.y1 - 0.9, Y + 1.8 + alea() * 4.2), a2 = a + (alea() - 0.5) * 1.6, r2 = (i(y2) - 0.3) * (voute ? 0.2 + alea() * 0.7 : 1); /* toujours collé : au verre ou sous le couvercle */ g.bras([X, Y - rPrise * 0.35, Z], [Math.cos(a2) * r2, y2, Math.sin(a2) * r2], { duree: 1.6 + alea() * 2.4, tenue: 2 + alea() * 5, r: rPrise * (0.55 + alea() * 0.4) }); };

      /* pas fixe de 1/60 s (rattrapé, borné) : la gelée tremble pareil à 16, 33 ou 120 ms par image */
      let reste = 0; const TR = 1 / 60; g.sous = o.sous || 6; g.temps = 0; g.trames = 0;
      g.trame = () => { for (const f of g.brut.trames) f(TR); vivre(); bougerBras(TR); bougerDoigts(TR); cracher(); W.trame(TR, g.sous); g.temps += TR; g.trames++; };
      g.pas = (dt, budget = 6) => { reste = Math.min(reste + dt, budget * TR); let k = 0; while (reste >= TR - 1e-6 && k < budget) { g.trame(); reste -= TR; k++; } return k; };
      g.etat = () => { W.montrer(); const n = W.lire(0), nf = W.lire(2), nb = W.lire(5); const ob = new Float32Array(g.objets.length * 9);
        for (let i = 0; i < g.objets.length; i++) { const q = i * 20; ob.set([O[q], O[q + 1], O[q + 2], O[q + 6], O[q + 7], O[q + 8], O[q + 9], O[q + 14], O[q + 15]], i * 9); const c = g.objets[i]; c.x = O[q]; c.y = O[q + 1]; c.z = O[q + 2]; c.q = [O[q + 6], O[q + 7], O[q + 8], O[q + 9]]; c.avale = O[q + 14]; }
        return { n, e, temps: g.temps, points: P.slice(0, n * 4), fils: fils.slice(0, nf * 2), bulles: B.slice(0, nb * 4), objets: ob, stats: stats.slice(0, 8) }; };
      Object.defineProperty(g, "n", { get: () => W.lire(0) }); g.info = () => ({ n: W.lire(0), liens: W.lire(1), fils: W.lire(2), paires: W.lire(3), densite: W.lire(4), morceaux: stats[0], gros: stats[2], centre: [stats[4], stats[5], stats[6]], haut: stats[7] });
      g.brut = { W, F, I, S, O, OP, OMAX: 24, volume, trames: [] }; if (o.monstre && BL.gelPlus) BL.gelPlus(g, o);
      /* laisse la masse se poser avant de la montrer */
      g.poser = (secondes = 1.5) => { const a = regl.amorti, v = R[18]; R[2] = a * 4; R[18] = 4; for (let i = 0; i < secondes * 60; i++) g.trame(); R[2] = a; R[18] = v; g.temps = 0; };
      return g;
    };
    /* boucle du travailleur */
    BL.gelBoucle = function (envoyer, horloge) {
      let g = null, marche = true, dernier = 0, cout = 0, minuterie = 0; const now = horloge || (() => performance.now());
      const tour = () => { minuterie = setTimeout(tour, 4); if (!g || !marche) { dernier = now(); return; } const t0 = now(), dt = Math.min(0.1, (t0 - dernier) / 1000); 
        const k = g.pas(dt, 3); dernier = t0; if (!k) return; const t1 = now(); cout += ((t1 - t0) / k - cout) * 0.08; const s = g.etat(); s.cout = cout; envoyer({ type: "etat", etat: s }, [s.points.buffer, s.fils.buffer, s.bulles.buffer, s.objets.buffer]); };
      return { recevoir(m) { if (m.type === "creer") { const o = m.options, faire = (n) => { g = BL.gel(Object.assign({}, o, { n }), m.module); (o.objets || []).forEach(g.objet); if (o.solides) g.solides(o.solides); if (o.champ) g.semer(o.champ, o.champNx, o.champNz); const s = o.poser === undefined ? 1.5 : o.poser, t0 = now(); g.poser(s); return s ? (now() - t0) / (s * 60) : 0; };
          /* l'appareil peine ? la même masse, avec moins de grains, avant de la montrer (jamais en cours de route) */
          const n = o.n || 3500, c = faire(n), plafond = o.plafond || 11; if (c > plafond && n > 1800) faire(Math.max(1800, Math.round(n * plafond / c))); dernier = now(); clearTimeout(minuterie); tour(); }
        else if (m.type === "marche") marche = m.valeur; else if (m.type === "ordre" && g) g[m.nom](...m.args); }, fin() { clearTimeout(minuterie); } };
    };
  };
  FABRIQUE(G);
  /* même API d'ordres que BL.gel ; les états arrivent par surEtat(etat) */
  BL.gelTravail = function (options, surEtat) {
    const recu = (m) => { if (m.type === "etat") { p.vu = true; surEtat(m.etat); } };
    const p = { vu: false, dansLaPage: false }; let w = null, boucle = null, fini = false; const attente = [];
    const poster = (m) => { if (w) w.postMessage(m); else if (boucle) boucle.recevoir(m); else attente.push(m); };
    const repli = () => { if (p.vu || fini || boucle) return; if (w) { w.terminate(); w = null; } p.dansLaPage = true; const s = atob(G.BL_GEL_WASM), t = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) t[i] = s.charCodeAt(i);
      WebAssembly.compile(t).then((module) => { if (fini) return; boucle = BL.gelBoucle((m) => recu(m)); boucle.recevoir({ type: "creer", options, module }); attente.forEach((m) => boucle.recevoir(m)); }); };
    try { const src = (BL.gelPlus ? "self.BL={gelPlus:" + BL.gelPlus + "};" : "") + "self.BL_GEL_WASM=" + JSON.stringify(G.BL_GEL_WASM) + ";(" + FABRIQUE + ")(self);const B=self.BL.gelBoucle((m,t)=>postMessage(m,t));onmessage=(e)=>B.recevoir(e.data);";
      w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" }))); w.onmessage = (e) => recu(e.data); w.onerror = repli; w.postMessage({ type: "creer", options }); setTimeout(repli, 9000); } catch (err) { w = null; repli(); }
    for (const nom of ["doigt", "cible", "solides", "objet", "deplacer", "retirer", "verser", "couper", "secouer", "regler", "bras", "semer", "lancer", ...(options.ordres || [])]) p[nom] = (...args) => poster({ type: "ordre", nom, args });
    p.marche = (valeur) => poster({ type: "marche", valeur }); p.detruire = () => { fini = true; if (w) w.terminate(); if (boucle) boucle.fin(); };
    return p;
  };
  if (typeof module !== "undefined" && module.exports) module.exports = BL;
})(typeof self !== "undefined" ? self : globalThis);
