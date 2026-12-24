/* L'Orchestre impossible · La Boîte à musique à percer.
   On perce le papier du bout du doigt, on tourne la manivelle à son allure ; chaque trou qui passe la ligne de lecture lève une dent du peigne.
   Entrées → événements JSON → jouer(evt) → lecteurs (un pour le direct, un par chaise ; pas fixe 1/120 s) → dents datées → son et dessin. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000, PI = Math.PI;
  const NC = 22, NMAX = 256, HZ = 120, TOUR = 8, ID = 'boite';   // colonnes, longueur maximale (en crans de papier), pas de calcul, crans par tour de manivelle

  /* ================================================================ 1. le lecteur (sans dépendance) : un rouleau qui défile, une dent par trou */
  const vide = (n) => new Uint8Array(NC * n);   // 0 papier, 1 trou, 2 trou rebouché
  const chiffres = '0123456789abcdefghijklmnopqrstuvwxyz';
  const ecrire = (T, n) => { let s = '', p = 0; for (let i = 0; i < n; i++) for (let c = 0; c < NC; c++) { const v = T[i * NC + c]; if (v) { s += chiffres[Math.min(35, i - p)] ; let d = i - p - 35; while (d >= 0) { s += '.' + chiffres[Math.min(35, d)]; d -= 35; } s += (v === 2 ? '-' : '') + chiffres[c]; p = i; } } return s; };
  const lire = (s, n) => { const T = vide(n); let p = 0, j = 0; while (j < s.length) { p += parseInt(s[j++], 36); while (s[j] === '.') { p += parseInt(s[j + 1], 36); j += 2; } let v = 1; if (s[j] === '-') { v = 2; j++; } const c = parseInt(s[j++], 36); if (p < n && c < NC) T[p * NC + c] = v; } return T; };
  class Lecteur {
    constructor(e) { this.k = 0; this.dents = []; this.poser(e || {}); }
    poser(e) { this.n = born(e.n || 64, 8, NMAX); this.T = lire(e.t || '', this.n); this.nom = e.nom || ''; this.allure = e.allure || 4; this.anneau = e.anneau ? 1 : 0; this.pos = e.pos == null ? -2 : e.pos; this.v = e.v || 0; this.vc = e.vc || 0; this.mode = e.mode || 0; this.k = e.k || 0; this.bout = 0; return this; }
    photo() { return { n: this.n, t: ecrire(this.T, this.n), nom: this.nom, allure: this.allure, anneau: this.anneau, pos: this.pos, v: this.v, vc: this.vc, mode: this.mode, k: this.k }; }
    cran(i) { return this.anneau ? ((i % this.n) + this.n) % this.n : i >= 0 && i < this.n ? i : -1; }
    /** mode 0 : roue libre qui s'épuise ; 1 : la main tient la manivelle ; 2 : le ressort entretient l'allure */
    pas() {
      this.k++; const h = 1 / HZ; if (this.mode === 1) this.v += (this.vc - this.v) * 26 * h; else if (this.mode === 2) this.v += (this.vc - this.v) * 3.2 * h; else { this.v *= 1 - .95 * h; if (Math.abs(this.v) < .12) this.v = 0; }
      const a = this.pos; let b = a + this.v * h; this.bout = 0; if (!this.anneau) { if (b > this.n + 2) { b = this.n + 2; if (this.v > 0) this.bout = 1; this.v = 0; } else if (b < -2.5) { b = -2.5; if (this.v < 0) this.bout = -1; this.v = 0; } }
      if (b !== a) { const av = b > a; let i = av ? Math.floor(a) + 1 : Math.ceil(a) - 1; while (av ? i <= b : i >= b) { const j = this.cran(i); if (j >= 0) for (let c = 0; c < NC; c++) if (this.T[j * NC + c] === 1) this.dents.push({ c, f: (i - a) / (b - a), v: Math.abs(this.v), k: this.k }); i += av ? 1 : -1; } }
      if (this.anneau && Math.abs(b) > this.n * 8) b -= Math.sign(b) * this.n * 8; this.pos = b;
    }
  }

  /* ================================================================ les rouleaux de départ : airs du domaine public et une valse d'ici. [colonne, durée en crans] ; r = silence */
  function graver(n, parties) { const T = vide(n); for (const [d0, L] of parties) { let t = d0; for (const q of L) { const c = q[0]; if (c !== 'r') for (const x of Array.isArray(c) ? c : [c]) if (x >= 0 && x < NC && t < n) T[Math.round(t) * NC + x] = 1; t += q[1]; } } return ecrire(T, n); }
  const mesures = (L, m) => { const r = []; L.forEach((q, i) => q.forEach((e) => r.push([i * m + e[0], [[e[1], 1]]]))); return r; };
  function douceNuit() {
    const m = (L) => L.map((q) => [typeof q[0] === 'number' ? q[0] + 7 : q[0], q[1]]), A = [[4, 3], [5, 1], [4, 2], [2, 6]], B = [[5, 4], [5, 2], [7, 3], [6, 1], [5, 2], ...A], chant = m([...A, ...A, [8, 4], [8, 2], [6, 6], [7, 4], [7, 2], [4, 6], ...B, ...B, [8, 4], [8, 2], [10, 3], [8, 1], [6, 2], [7, 6], [9, 6], [7, 2], [4, 2], [2, 2], [4, 3], [3, 1], [1, 2], [0, 12]]);
    const I = [0, 4, 7], V = [4, 6, 8], IV = [3, 5, 7], H = [I, I, I, I, V, V, I, I, IV, IV, I, I, IV, IV, I, I, V, V, I, I, I, V, I, I], b = H.map((h, i) => (i === 23 ? [[0, 0], [0, 4]] : [[0, h[0]], [2, h[1]], [4, h[2]]])), pluie = [[1, 16, 18], [3, 18, 16], [5, 18, 15], [7, 18, 16], [11, 16, 18], [15, 18, 21], [18, 18, 14], [22, 14, 18]].flatMap(([i, x, y]) => [[i * 6 + 3, [[x, 1]]], [i * 6 + 5, [[y, 1]]]]); return graver(144, [[0, chant], ...mesures(b, 6), ...pluie, [140, [[21, 1]]]]);
  }
  function lesAnges() {
    const o = (L) => L.map((q) => [q[0] === 'r' ? 'r' : q[0] + 14, q[1]]), C = [[2, 2], [2, 2], [2, 2], [4, 2], [4, 3], [3, 1], [2, 4], [2, 2], [1, 2], [2, 2], [4, 2], [2, 3], [1, 1], [0, 4]], G = [[4, 4], [5, 1], [4, 1], [3, 1], [2, 1], [3, 4], [4, 1], [3, 1], [2, 1], [1, 1], [2, 4], [3, 1], [2, 1], [1, 1], [0, 1], [1, 3], [-3, 1], [-3, 4]], chant = o([...C, ...C, ...G, [0, 2], [1, 2], [2, 2], [3, 2], [2, 4], [1, 4], ...G, [0, 2], [1, 2], [2, 2], [3, 2], [2, 4], [1, 4], [0, 8]]);
    const c1 = [[0, 7], [4, 11]], c2 = [[0, 7], [3, 10], [4, 9]], c3 = [[0, 9], [2, 8], [4, 7], [6, 11]], c4 = [[0, 11], [3, 8], [4, 7], [6, 4]], g = [[[0, 7], [0, 9], [2, 11], [4, 9], [6, 11]], [[0, 8], [0, 10], [2, 8], [4, 11], [6, 8]], [[0, 7], [0, 9], [2, 11], [4, 7], [6, 9]], [[0, 4], [2, 8], [4, 6], [6, 8]]], f1 = [[0, 7], [2, 4], [4, 7], [6, 10]], f2 = [[0, 11], [0, 7], [4, 4], [4, 8]];
    return graver(168, [[0, chant], ...mesures([c1, c2, c3, c4, c1, c2, c3, c4, ...g, f1, f2, ...g, f1, f2, [[0, 7], [2, 11], [4, 16], [6, 21]]], 8)]);
  }
  function laValse() {
    const chant = [[16, 4], [18, 2], [21, 4], [18, 2], [19, 3], [18, 1], [16, 2], [14, 6], [17, 4], [19, 2], [18, 2], [17, 2], [15, 2], [16, 4], [18, 2], [15, 6], [16, 4], [18, 2], [21, 4], [20, 2], [19, 2], [21, 2], [19, 2], [18, 4], [16, 2], [17, 2], [19, 2], [17, 2], [15, 2], [16, 2], [18, 2], [14, 4], [16, 1], [18, 1], [21, 6]];
    const I = [0, 9, 11], vi = [5, 7, 9], IV = [3, 7, 10], V = [4, 8, 11], b = [I, I, vi, vi, IV, V, I, V, I, I, vi, vi, IV, V, I, I].map((h) => [[0, h[0]], [2, h[1]], [2, h[2]], [4, h[1]], [4, h[2]]]); return graver(96, [[0, chant], ...mesures(b, 6)]);
  }
  const ROULEAUX = [
    { nom: 'Douce nuit', n: 144, t: douceNuit(), allure: 3.1 }, { nom: 'Les anges dans nos campagnes', n: 168, t: lesAnges(), allure: 4.3 }, { nom: 'La valse du poinçon', n: 96, t: laValse(), allure: 5.2, anneau: 1 }, { nom: 'Papier vierge', n: 48, t: '', allure: 4, anneau: 1 },
  ];
  LU.boite = { Lecteur, ROULEAUX, ecrire, lire, NC, HZ, vide };
  const T3 = window.THREE, A = LU.atelier; if (!T3 || !A || typeof document === 'undefined') return;

  /* ================================================================ 2. l'objet */
  const CIEL = 'atelier', LC = .235, XP = (c) => (c - (NC - 1) / 2) * LC, LPAP = NC * LC + .34, CRAN = .168, TEINTES = [0xe0354c, 0xf07a28, 0xf0bf30, 0x43b863, 0x25b0bd, 0x4a74ea, 0xa552d8];
  const HEPTA = { mineure: 'mineure', pentamineure: 'mineure', hirajoshi: 'mineure', dorienne: 'dorienne' };
  /** la dent c : sept notes par octave, qui contiennent toujours la gamme commune ; la plus grave est la tonique (294 Hz en ré) */
  function hauteur(c) { const g = LU.gamme, p = g.nom === 'tons' ? [0, 2, 4, 6, 8, 10, 10] : ((g.NOMS && g.NOMS[HEPTA[g.nom] || 'majeure']) || { pas: [0, 2, 4, 5, 7, 9, 11] }).pas, o = Math.floor(c / 7); return 440 * Math.pow(2, (60 + g.tonique + 12 * o + p[c - 7 * o] - 69) / 12); }
  /* le trajet du papier vu de profil (y, z) : rouleau du haut, pupitre incliné, barre de lecture, puis il plonge dans la boîte. s = 0 à la ligne de lecture, positif vers le haut */
  const BAS = [1.42, .62], HAUT = [3.62, -1.02], DL = Math.hypot(HAUT[0] - BAS[0], HAUT[1] - BAS[1]), DU = [(HAUT[0] - BAS[0]) / DL, (HAUT[1] - BAS[1]) / DL], NP = [-DU[1], DU[0]], RT = .30, RB = .17;   // DU le long du pupitre, NP vers le joueur
  function profil(s) {   // → [y, z, ny, nz]
    if (s >= 0 && s <= DL) return [BAS[0] + DU[0] * s, BAS[1] + DU[1] * s, NP[0], NP[1]];
    const haut = s > 0, R = haut ? RT : RB, P = haut ? HAUT : BAS, c = [P[0] - NP[0] * R, P[1] - NP[1] * R], a = haut ? (s - DL) / R : s / R; const am = haut ? Math.min(a, 2.9) : Math.max(a, -2.3), ca = Math.cos(am), sa = Math.sin(am), n = [NP[0] * ca + DU[0] * sa, NP[1] * ca + DU[1] * sa], t = [DU[0] * ca - NP[0] * sa, DU[1] * ca - NP[1] * sa], ex = (a - am) * R; return [c[0] + n[0] * R + t[0] * ex, c[1] + n[1] * R + t[1] * ex, n[0], n[1]];
  }

  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, M = A.matieres, F = A.formes, V3 = T3.Vector3;
    const lum = A.lumieres(ctx, CIEL, { ombre: 4.6, cible: [0, 1.5, 0] }); lum.cle.shadow.autoUpdate = false; sc.environmentIntensity = .95; lum.cle.intensity = 2.1; lum.cle.color.set(0xffd9a6); lum.cle.position.set(-3.6, 7.6, 6.6); lum.contre.color.set(0x86aaff); lum.contre.intensity = 2.4; lum.contre.position.set(3.4, 6, -5);
    const decor = A.decor(ctx, CIEL, { zoom: 1.0, x: .5, y: .5, flou: .9, lumiere: .92, ombre: .28 }), pous = A.poussiere(20, [-5, .3, -3, 5, 5, 1.8], 0xffd9a0, 44); sc.add(pous.points); const O = new T3.Group(); sc.add(O);
    const om = (m, r) => { m.castShadow = true; m.receiveShadow = r !== false; return m; }, aj = (p, g, m, r) => { const q = om(new T3.Mesh(g, m), r); p.add(q); return q; };
    const laiton = M.laiton({ patine: .26 }), or = M.or({ patine: .12 }), acier = M.metal(0xb8bec8, .26, { patine: .08, ech: 1.1 }), bo = (fil, t, o) => M.noyer(Object.assign({ fil, ech: .62, teinte: t || 0xe0b094, rugosite: .55, relief: .6 }, o)), noyer = bo('x'), noyerY = bo('y'), sombre = bo('x', 0x6a4a3a), boite = (l, h, p) => new T3.BoxGeometry(l, h, p), cyl = (r, l, n) => new T3.CylinderGeometry(r, r, l, n || 16), COUCHE = [PI / 2, 0, 0], EN_X = [0, 0, PI / 2];

    /* ---------------------------------------------------------------- le coffret de noyer : marqueterie, coins, pieds, couvercle levé */
    const LB = 3.22, ZA = 1.62, ZR = -1.42, HB = 1.02;
    aj(O, F.fusion([F.pose(F.pave(2 * LB, HB, .14, .035), [0, .20 + HB / 2, ZA - .07]), F.pose(F.pave(2 * LB, HB, .14, .035), [0, .20 + HB / 2, ZR + .07]), F.pose(F.pave(2 * LB + .22, .12, ZA - ZR + .22, .045), [0, .20, (ZA + ZR) / 2]), F.pose(F.pave(2 * LB + .10, .09, .20, .035), [0, .20 + HB, ZA - .05])]), noyer);
    aj(O, F.fusion([-1, 1].flatMap((s) => [F.pose(F.pave(.14, HB, ZA - ZR, .035), [s * (LB - .07), .20 + HB / 2, (ZA + ZR) / 2]), F.pose(F.extrusion([[ZA - .22, 0], [ZR, 0], [ZR, 2.45], [ZR + .50, 2.45], [ZR + .95, 1.95], [ZA - 1.35, .55], [ZA - .5, .12]], { ep: .12, biseau: .025 }), [s * (LB - .07), .20 + HB, 0], [0, -PI / 2, 0])])), M.noyer({ fil: 'y', ech: .62, teinte: 0xe0b094, rugosite: .55, relief: .6 }));
    { const c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = d.width = 1536; c.height = d.height = 224; const g = c.getContext('2d'), m = d.getContext('2d'); m.fillStyle = 'rgb(0,120,0)'; m.fillRect(0, 0, 1536, 224);
      const deux = (f) => { for (const k of [g, m]) { k.save(); f(k, k === g ? (a) => a : () => 'rgb(0,86,200)'); k.restore(); } }, feuille = (k, x, y, a, l) => { k.save(); k.translate(x, y); k.rotate(a); k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(l * .5, -l * .36, l, 0); k.quadraticCurveTo(l * .5, l * .30, 0, 0); k.fill(); k.restore(); };
      deux((k, C) => { k.strokeStyle = C('#dca452'); k.lineWidth = 3; k.strokeRect(14, 14, 1508, 196); k.lineWidth = 1.5; k.strokeRect(24, 24, 1488, 176); for (const s of [-1, 1]) { k.save(); k.translate(768, 112); k.scale(s, 1); k.lineWidth = 4; k.strokeStyle = C('#d39a4c'); k.beginPath(); k.moveTo(130, 0); k.bezierCurveTo(230, -86, 330, 78, 440, 4); k.bezierCurveTo(500, -40, 560, -52, 640, 10); k.stroke(); k.lineWidth = 2.5; for (const [x, y, r, q] of [[214, -30, 24, 0], [330, 34, 26, 1], [470, -14, 24, 0], [600, -10, 22, 1]]) { k.beginPath(); for (let t = 0; t < 26; t++) { const a = t * .34 + q * PI, rr = r * (1 - t / 30); k.lineTo(x + Math.cos(a) * rr, y + (q ? 26 : -26) + Math.sin(a) * rr); } k.stroke(); }
          for (const [x, y, a, l, t] of [[170, -22, -1.1, 44, 0], [205, -34, .5, 46, 1], [262, -14, 1.2, 42, 0], [292, 12, -.4, 46, 1], [350, 40, .7, 42, 0], [392, 34, -1, 46, 1], [446, 0, .9, 40, 0], [500, -30, -.9, 44, 1], [548, -36, .6, 42, 0], [606, -8, 1.0, 40, 1], [640, 10, .2, 44, 0]]) { k.fillStyle = C(t ? '#e8b868' : '#b86c34'); feuille(k, x, y, a, l); } k.restore(); }
        for (let i = 0; i < 12; i++) { k.fillStyle = C(i % 2 ? '#e9bd70' : '#a8502c'); feuille(k, 768, 112, i * PI / 6, i % 2 ? 92 : 74); } k.fillStyle = C('#f6e3b4'); for (let i = 0; i < 8; i++) feuille(k, 768, 112, i * PI / 4 + .2, 44); k.fillStyle = C('#8a3420'); k.beginPath(); k.arc(768, 112, 13, 0, 7); k.fill(); });
      const t = new T3.CanvasTexture(c), n = new T3.CanvasTexture(d); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; const q = new T3.Mesh(new T3.PlaneGeometry(5.5, .80), new T3.MeshStandardMaterial({ map: t, transparent: true, roughnessMap: n, metalnessMap: n, metalness: .6, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); q.position.set(0, .20 + HB / 2, ZA + .003); q.receiveShadow = true; O.add(q); }
    { const f = [], coin = F.extrusion([[0, 0], [.46, 0], [.42, .09], [.20, .13], [.13, .20], [.09, .42], [0, .46]], { ep: .03, biseau: .01 }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = sx * (LB + .012), y = .20 + HB / 2 + sy * (HB / 2 - .02); f.push(F.pose(coin.clone(), [x, y, ZA + .012], [0, 0, sx > 0 ? (sy > 0 ? PI : PI / 2) : (sy > 0 ? -PI / 2 : 0)])); for (const q of [[.07, .07], [.31, .05], [.05, .31]]) f.push(F.pose(F.piece('clou', .022), [x - sx * q[0], y - sy * q[1], ZA + .026], COUCHE)); } for (const x of [-LB + .25, LB - .25]) for (const z of [ZA - .25, ZR + .25]) f.push(F.pose(F.piece('pied', .19), [x, .01, z])); f.push(F.pose(cyl(.03, .5), [-1.9, .22 + HB, ZR - .02], EN_X), F.pose(cyl(.03, .5), [1.9, .22 + HB, ZR - .02], EN_X)); aj(O, F.fusion(f), or); }
    const couv = new T3.Group(); couv.position.set(0, .20 + HB + .02, ZR - .02); couv.rotation.x = -.13; O.add(couv); const HL = 3.42;
    aj(couv, F.fusion([F.pose(F.pave(2 * LB + .06, HL, .10, .035), [0, HL / 2, -.22]), F.pose(F.pave(2 * LB + .06, .12, .5, .035), [0, HL - .06, 0])]), noyer); aj(couv, F.fusion([-1, 1].map((s) => F.pose(F.pave(.12, HL, .5, .035), [s * (LB - .03), HL / 2, 0]))), noyerY);
    const cC = document.createElement('canvas'); cC.width = 1024; cC.height = 512; const tC = new T3.CanvasTexture(cC); tC.colorSpace = T3.SRGBColorSpace; tC.anisotropy = 4; const doublure = new T3.Mesh(new T3.PlaneGeometry(2 * LB - .16, HL - .14), new T3.MeshStandardMaterial({ map: tC, roughness: .86, emissiveMap: tC, emissive: 0xffffff, emissiveIntensity: .20 })); doublure.position.set(0, HL / 2 - .05, -.165); doublure.receiveShadow = true; couv.add(doublure);
    function cartouche(nom) { const g = cC.getContext('2d'), L = 1024, H = 512, d = g.createRadialGradient(L / 2, 210, 40, L / 2, 240, 620); d.addColorStop(0, '#8c1f34'); d.addColorStop(1, '#3a0b1a'); g.fillStyle = d; g.fillRect(0, 0, L, H); g.strokeStyle = 'rgba(236,190,110,.85)'; g.lineWidth = 4; g.strokeRect(20, 18, L - 40, H - 36); g.lineWidth = 1.6; g.strokeRect(30, 28, L - 60, H - 56); let s = 5; const h = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(240,200,124,.55)'; for (let i = 0; i < 90; i++) { const x = 50 + h() * (L - 100), y = 40 + h() * (H - 80), r = 2 + h() * 5; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * PI / 4, q = j % 2 ? r * .3 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.fillStyle = '#ffdf9e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 46px Georgia, "Times New Roman", serif'; g.fillText(nom, L / 2, 62); tC.needsUpdate = true; }

    /* ---------------------------------------------------------------- la platine, le pupitre, les rouleaux, les engrenages */
    aj(O, F.pose(boite(2 * LB - .28, .05, ZA - ZR - .28), [0, .20 + HB - .16, (ZA + ZR) / 2]), sombre); const MIL = [(BAS[0] + HAUT[0]) / 2, (BAS[1] + HAUT[1]) / 2], PENTE = Math.atan2(-DU[1], DU[0]);   // penché vers l'arrière
    aj(O, F.pose(boite(LPAP + .06, DL - .1, .07), [0, MIL[0] - NP[0] * .075, MIL[1] - NP[1] * .075], [-PENTE, 0, 0]), bo('x', 0x4a3026, { rugosite: .8 }));
    const tour = (r, P) => { const g = new T3.Group(); g.position.set(0, P[0] - NP[0] * (P === HAUT ? RT : RB), P[1] - NP[1] * (P === HAUT ? RT : RB)); O.add(g); return g; }, rH = tour(RT, HAUT), rB = tour(RB, BAS), X1 = LPAP / 2 + .05;
    aj(rH, F.pose(cyl(RT - .012, LPAP + .02, 40), null, EN_X), sombre); aj(rH, F.fusion([-1, 1].flatMap((s) => [F.pose(F.tour([[0, -.03], [RT + .07, -.03], [RT + .085, -.01], [RT + .085, .02], [RT + .05, .04], [.10, .05], [.08, .12], [0, .12]], { seg: 44 }), [s * X1, 0, 0], [0, 0, -s * PI / 2]), ...[0, 1, 2, 3, 4, 5].map((i) => F.pose(F.piece('clou', .026), [s * (X1 + .045), Math.cos(i * PI / 3) * .24, Math.sin(i * PI / 3) * .24], [0, 0, -s * PI / 2]))])), or);
    aj(rB, F.pose(cyl(RB - .015, LPAP + .02, 32), null, EN_X), laiton);
    /* petites étoiles, une par dent, qu'un trou fait tourner d'un cran */
    const etoiles = new T3.InstancedMesh((() => { const s = new T3.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, r = i % 2 ? .115 : .185; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const g = F.extrusion(s, { ep: .05, biseau: .008, pas: 1 }); g.rotateY(PI / 2); return g; })(), or, NC); etoiles.castShadow = true; etoiles.frustumCulled = false; O.add(etoiles);
    const roueD = (r, nd, ep, trous) => { const s = new T3.Shape(), h = Math.min(.05, r * .16); for (let i = 0; i < nd * 4; i++) { const a = i / (nd * 4) * 2 * PI, q = i % 4 < 2 ? r : r - h; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } for (let q = 0; q < trous; q++) { const p = new T3.Path(), a = q / trous * 2 * PI; p.absarc(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .20, 0, 2 * PI, true); s.holes.push(p); } return F.extrusion(s, { ep, biseau: .008, courbes: 7, pas: 1 }); };
    const roues = []; for (const [r, nd, x, P, rap] of [[.42, 34, -1, rH.position, .5], [.27, 22, -1, rB.position, -1], [.20, 16, 1, rB.position, -1], [.42, 34, 1, rH.position, .5]]) { const g = new T3.Group(); g.position.set(x * (X1 + .17), P.y, P.z); const q = aj(g, F.pose(roueD(r, nd, .05, r > .3 ? 6 : r > .24 ? 5 : 0), null, [0, PI / 2, 0]), or); void q; aj(g, F.pose(F.piece('molette', .07), [x * .02, 0, 0], [0, 0, -x * PI / 2]), laiton); O.add(g); roues.push([g, rap]); }
    { const f = []; for (const s of [-1, 1]) f.push(F.pose(F.extrusion(F.contour([[-1.32, .0], [.85, .0], [.80, .30], [.45, .55], [-.55, 2.25], [-.95, 2.62], [-1.42, 2.42], [-1.35, 1.6]]), { ep: .05, biseau: .012 }), [s * (X1 + .30), 1.08, 0], [0, -PI / 2, 0])); f.push(F.pose(cyl(.022, 2 * X1 + .6), [0, 2.4, -1.25], EN_X)); aj(O, F.fusion(f), laiton);
      aj(O, F.fusion([F.pose(cyl(.028, LPAP + .5), [0, BAS[0] + DU[0] * .16 + NP[0] * .055, BAS[1] + DU[1] * .16 + NP[1] * .055], EN_X), ...[-1, 1].map((s) => F.pose(F.piece('molette', .06), [s * (LPAP / 2 + .22), BAS[0] + DU[0] * .16 + NP[0] * .055, BAS[1] + DU[1] * .16 + NP[1] * .055], [0, 0, -s * PI / 2]))]), or); }

    /* ---------------------------------------------------------------- le peigne d'acier : 22 dents, chacune sa longueur */
    const YB = 1.30, ZT = BAS[1] + .10, dents = [], gD = (() => { const g = F.pave(.150, .036, 1, .010); g.translate(0, 0, .5); return g; })(), peigne = new T3.InstancedMesh(gD, acier, NC); peigne.castShadow = peigne.receiveShadow = true; peigne.frustumCulled = false; O.add(peigne);
    const LD = (c) => .60 - c * .0135, plaque = []; for (let c = 0; c < NC; c++) dents.push({ lev: 0, vib: 0, ph: 0, f: 0, t: -9, et: 0, etV: 0, lu: 0 });
    { const s = new T3.Shape(), a = LPAP / 2 + .12, zb = ZT + .64, za = ZT + .34; s.moveTo(-a, zb + .30); s.lineTo(a, zb + .30); s.lineTo(a, za - .02); s.lineTo(-a, zb); s.closePath(); void za; const g = F.extrusion(s, { ep: .085, biseau: .014 }); plaque.push(F.pose(g, [0, YB, 0], [PI / 2, 0, 0])); aj(O, F.fusion(plaque), acier); const v = []; for (let i = 0; i < 7; i++) { const x = (i / 6 - .5) * (LPAP - .25); v.push(F.pose(F.fusion([F.tour([[0, .06], [.05, .058], [.065, .04], [.07, 0], [0, 0]], { seg: 22 }), F.pose(boite(.10, .012, .016), [0, .061, 0])]), [x, YB + .042, zb + .17], [0, i * .9, 0])); } v.push(F.pose(boite(LPAP + .24, .022, .02), [0, YB - .055, zb + .345])); aj(O, F.fusion(v), or); aj(O, F.pose(F.pave(LPAP + .30, .26, .30, .03), [0, YB - .18, zb + .17]), noyer); }
    const pastE = new T3.InstancedMesh(new T3.SphereGeometry(.036, 12, 8), new T3.MeshStandardMaterial({ roughness: .18, metalness: .1 }), NC); pastE.frustumCulled = false; O.add(pastE);
    const feutre = aj(O, F.pose(F.pave(LPAP + .05, .07, .12, .03), [0, 0, 0]), new T3.MeshStandardMaterial({ color: 0xa3182c, roughness: .95 })); feutre.position.set(0, YB - .15, ZT + .16);

    /* ---------------------------------------------------------------- la manivelle, de face, sous la main */
    const XM = 4.06, YM = 1.92, ZM = .62, RM = .60, mani = new T3.Group(); mani.position.set(XM, YM, ZM); O.add(mani);
    aj(mani, F.fusion([F.pose(roueD(.40, 36, .07, 6), [0, 0, 0]), F.pose(F.piece('molette', .13), [0, 0, .03], COUCHE), F.pose(F.extrusion(F.contour([[-.10, -.10], [-.06, .1], [-.045, .4], [-.085, .56], [0, .69], [.085, .56], [.045, .4], [.06, .1], [.10, -.10], [0, -.15]]), { ep: .06, biseau: .016 }), [0, 0, .10]), F.pose(F.tour([[.07, 0], [.072, .03], [.05, .05], [.03, .06], [.03, .10], [0, .10]], { seg: 20 }), [0, RM, .13], COUCHE)]), or); aj(mani, F.pose(F.tour([[0, .46], [.05, .455], [.085, .42], [.10, .36], [.085, .26], [.055, .17], [.05, .10], [.07, .06], [.065, .03], [0, .03]], { seg: 26, lisse: 40 }), [0, RM, .20], COUCHE), bo('y', 0xc06a44, { ech: 1.3, rugosite: .35 }));
    aj(O, F.fusion([F.pose(cyl(.055, .9), [XM, YM, ZM - .45], COUCHE), F.pose(F.tour([[.05, 0], [.16, 0], [.17, .03], [.13, .06], [.09, .08], [.08, .20], [.05, .2]], { seg: 28 }), [LB + .0, YM, ZM - .5], [0, 0, -PI / 2]), F.pose(cyl(.04, XM - LB + .3), [(XM + LB) / 2 - .1, YM, ZM - .5], EN_X), F.pose(F.tour([[0, -.13], [.12, -.13], [.14, -.08], [.14, .08], [.12, .13], [0, .13]], { seg: 28 }), [XM, YM, ZM - .5], COUCHE)]), laiton);

    /* ---------------------------------------------------------------- le papier : une bande dont les trous sont vrais (on voit le bois derrière) */
    const dT = new Uint8Array(NC * NMAX * 4), tT = new T3.DataTexture(dT, NC, NMAX, T3.RGBAFormat); tT.minFilter = tT.magFilter = T3.NearestFilter; tT.needsUpdate = true; const S0 = -.62, S1 = DL + .95, NS = 72;
    const uP = { uT: { value: tT }, uPos: { value: 0 }, uN: { value: 64 }, uAn: { value: 0 }, uVise: { value: new T3.Vector4(-1, 0, 0, 0) }, uRet: { value: 0 }, uTemps: { value: 0 }, uBruit: { value: A.texture('lu-metal', { donnees: true }) }, uFrais: { value: new T3.Vector4(-1, 0, 9, 0) } };
    const gP = new T3.BufferGeometry(); { const P = [], N = [], U = [], I = [], nx = 12; for (let i = 0; i <= NS; i++) { const s = mel(S0, S1, i / NS), q = profil(s); for (let j = 0; j <= nx; j++) { const x = (j / nx - .5) * LPAP; P.push(x, q[0], q[1]); N.push(0, q[2], q[3]); U.push(x / LC + NC / 2, s / CRAN); if (i < NS && j < nx) { const a = i * (nx + 1) + j, b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } } } gP.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); gP.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); gP.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); gP.setIndex(I); }
    const mP = new T3.MeshStandardMaterial({ color: 0xffffff, roughness: .82, side: T3.DoubleSide }); mP.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uP); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;uniform float uRet;').replace('#include <begin_vertex>', 'vec3 transformed=position;vU=uv;float reA=uRet*3.14159265;transformed.x*=cos(reA);transformed.z+=abs(sin(reA))*.5+sin(reA)*position.x*.35;transformed.y+=abs(sin(reA))*.18;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vU;uniform sampler2D uT,uBruit;uniform float uPos,uN,uAn,uTemps;uniform vec4 uVise,uFrais;float gRug;
      vec4 lireT(float c,float i){return texture2D(uT,vec2((c+.5)/${NC}.,(i+.5)/${NMAX}.));}`).replace('#include <map_fragment>', `
      float u=vU.y+uPos,i0=floor(u+.5),ic=uAn>.5?mod(i0,uN):i0,c0=floor(vU.x);vec2 q=vec2((vU.x-c0-.5)*${LC},(u-i0)*${CRAN});float r=length(q);gRug=0.;
      if(uAn<.5){float bord=.35*sin(vU.x*1.9)*.25;if(u<-1.6+bord||u>uN+1.2+bord)discard;}
      vec3 n1=texture2D(uBruit,vec2(vU.x*.13,mod(u,uN)*.11)).rgb,n2=texture2D(uBruit,vec2(vU.x*.7,mod(u,uN)*.6)).rgb;vec3 pap=vec3(.80,.66,.44)*(.93+.12*n1.r+.10*n2.g);pap*=1.-.10*smoothstep(.55,.9,n1.b);
      float dansC=step(0.,c0)*step(c0,${NC - 1}.);float deg=mod(c0,7.);float ligne=smoothstep(.0075,.0030,abs(q.x))*(deg<.5?.85:.42);pap=mix(pap,vec3(.42,.22,.12),ligne*dansC);
      float tr=smoothstep(.0055,.0020,abs(q.y));float mes=mod(ic,2.)<.5?.32:.12;pap=mix(pap,vec3(.42,.22,.12),tr*mes*dansC);
      float marge=min(vU.x+.72,${NC}.+.72-vU.x);pap*=.80+.20*smoothstep(0.,.18,marge);
      if(dansC>.5&&(uAn>.5||(ic>=0.&&ic<uN))){float v=lireT(c0,ic).r*255.;float rt=.070;
        if(v>.5&&v<1.5){if(r<rt)discard;float a=atan(q.y,q.x);pap*=.62+.38*smoothstep(rt,rt+.022,r);pap+=vec3(.30,.24,.15)*smoothstep(rt+.014,rt+.002,r)*max(0.,-sin(a));}
        else if(v>1.5){float rp=.088+.004*sin(atan(q.y,q.x)*9.);vec2 q2=q+vec2(.006,-.010);pap*=1.-.35*smoothstep(rp+.016,rp-.01,length(q2));if(r<rp){pap=vec3(.93,.84,.66)*(.94+.1*n2.r);pap*=.90+.10*smoothstep(rp,rp-.014,r);pap*=1.-.10*smoothstep(.012,.0,abs(r-${'.070'}));}}
        if(uVise.x>=0.&&abs(c0-uVise.x)<.5&&abs(ic-uVise.y)<.5){float an=smoothstep(.012,.004,abs(r-.092-.006*sin(uTemps*7.)));pap=mix(pap,vec3(1.,.42,.12),an*uVise.z);pap=mix(pap,pap*.72,smoothstep(rt,.0,r)*uVise.z*(1.-step(.5,v)*step(v,1.5)));}
      }
      if(uVise.x>=0.&&abs(c0-uVise.x)<.5)pap=mix(pap,vec3(1.,.62,.24),.16*uVise.z);
      if(uAn>.5){float d=min(mod(u+.5,uN),uN-mod(u+.5,uN));if(d<.62&&marge>.12){float b=smoothstep(.62,.56,d);pap=mix(pap,pap*vec3(1.02,.86,.58)+.03,b*.9);pap*=1.-.35*smoothstep(.05,.0,abs(d-.60));gRug=-.45*b;}pap*=1.-.55*smoothstep(.06,.0,d);}
      float lect=smoothstep(.10,.0,abs(vU.y));pap+=vec3(.10,.06,.02)*lect;diffuseColor.rgb*=pap;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+gRug,.1,1.);');
    }; mP.customProgramCacheKey = () => 'lu-papier'; const papier = new T3.Mesh(gP, mP); papier.receiveShadow = true; papier.castShadow = true; papier.frustumCulled = false; O.add(papier);

    /* ---- le poinçon, posé sur le rebord ; il vient sous le doigt pour percer */
    const poin = new T3.Group(); aj(poin, F.tour([[0, 0], [.012, .05], [.018, .20], [.03, .24]], { seg: 14 }), acier); aj(poin, F.tour([[.03, .24], [.065, .25], [.07, .29], [.055, .32], [.06, .36], [.085, .50], [.095, .66], [.085, .80], [.05, .88], [0, .90]], { seg: 26, lisse: 60 }), bo('y', 0xb85a3c, { ech: 1.6, rugosite: .32 })); aj(poin, F.pose(F.piece('bague', .072), [0, .30, 0]), or); O.add(poin); const REPOS = [1.55, .20 + HB + .11, ZA - .06];
    /* ---- confettis */
    const NK = 160, conf = new T3.InstancedMesh(new T3.CircleGeometry(.062, 14), new T3.MeshStandardMaterial({ color: 0xe8cf9c, roughness: .85, side: T3.DoubleSide }), NK), K = Array.from({ length: NK }, () => ({ v: 0 })); conf.castShadow = true; conf.frustumCulled = false; conf.count = 0; O.add(conf); let nk = 0;
    const lueurs = Array.from({ length: 10 }, () => { const l = A.lueur(0xffc870, .5, 0); l.visible = false; O.add(l); return { l, v: 0 }; }); let nl = 0;
    const sol = A.solOmbre(16, 9, .55); sol.position.y = .003; sc.add(sol); { const q = A.ombreContact(4.3, 2.3, .85); q.position.set(.1, .006, .1); sc.add(q); }

    /* ================================================================ 3. état, son, événements */
    const S = { t: 0, W: null, montre: null, mondes: new Map(), demo: null, gele: false, av: .06, vue: { px: 120 }, rang: 0, miens: [], ret: 0, retC: 0, concert: 0, etouffe: 0, etV: 0, dit: {}, vise: null, ombre: 3, angle: 0, poin: 0, change: false, touche: false, fume: 0, touchees: new Set() };
    const son = () => LU.son, horloge = () => son().maintenant(), dt0 = 1 / HZ, tempsDe = (W, k) => W.t0 + (k - W.k0) * dt0, recaler = (W, t) => { W.t0 = t; W.k0 = W.L.k; W.dern = horloge(); };
    const ouvrirMonde = (ch, e, t0) => { const L = new Lecteur(e); return { ch, L, t0, k0: L.k, dern: horloge(), file: [], effets: [], hist: [[t0, L.pos]] }; };
    const voix = new Map(); function voixDe(ch, c) { const k = ch + ':' + c; let v = voix.get(k); if (!v) { try { v = son().voix('peigne', { f: hauteur(c), pan: (c / (NC - 1) - .5) * .7, gain: .74, piece: .42 }); } catch (e) { return null; } voix.set(k, v); } return v; }
    const oublier = (ch) => { for (const [k, v] of voix) if (k.startsWith(ch + ':')) { v.lacher(.25); v.oublier(); voix.delete(k); } };
    let vPap = null, vClic = null, vRoue = null; const dureeDe = () => (S.etouffe ? .10 : 1);
    function pincer(ch, c, force, quand, f) { const v = voixDe(ch, c); if (!v) return; const a = { f: f || hauteur(c), force: born(force, .05, 1), durete: .55 + .35 * force, position: .5 }; if (quand) a.quand = quand; if (S.etouffe !== v.et) { v.et = S.etouffe; v.regler({ duree: dureeDe() }); } v.attaque(a); }
    const claquer = (f, force, d) => { try { vPap = vPap || son().voix('lame', { matiere: 'bois', duree: .07, gain: .7, piece: .15 }); vClic = vClic || son().voix('galet', { gain: .5, piece: .15 }); vPap.attaque({ f, force, durete: d }); vClic.attaque({ f: f * 2.3, force: force * .6, durete: .9 }); } catch (e) { /* percé sans bruit */ } };
    const direct = () => S.demo || S.W;
    function peindre() { const L = S.montre.L; dT.fill(0); for (let i = 0; i < L.n; i++) for (let c = 0; c < NC; c++) dT[(i * NC + c) * 4] = L.T[i * NC + c]; tT.needsUpdate = true; uP.uN.value = L.n; uP.uAn.value = L.anneau; }
    function appliquer(W, e) {
      const L = W.L, vu = W === S.montre; switch (e.type) {
        case 'tourne': L.mode = 1; L.vc = e.v; break; case 'lache': L.mode = 0; L.v = e.v; break;
        case 'ressort': if (e.v) { if (!L.anneau && L.pos > L.n + 1) { L.pos = -2; W.hist.length = 0; } L.mode = 2; L.vc = e.v; } else L.mode = 0; break;
        case 'tire': L.mode = 1; L.vc = e.v; break;
        case 'perce': case 'bouche': { const j = L.cran(e.i); if (j < 0 || e.c < 0 || e.c >= NC) break; L.T[j * NC + e.c] = e.type === 'perce' ? 1 : 2; if (vu) { dT[(j * NC + e.c) * 4] = L.T[j * NC + e.c]; tT.needsUpdate = true; if (e.type === 'perce') confetti(e.c, e.i - posVue()); } if (!W.ch) { S.change = true; claquer(e.type === 'perce' ? 900 : 420, e.type === 'perce' ? .55 : .3, e.type === 'perce' ? .9 : .2); } break; }
        case 'colle': { L.anneau = e.v; if (e.v) L.pos = ((L.pos % L.n) + L.n) % L.n; else L.pos = born(((L.pos % L.n) + L.n) % L.n, -2, L.n); W.hist.length = 0; if (vu) uP.uAn.value = e.v; if (!W.ch) claquer(260, .4, .2); break; }
        case 'retourne': { const T = L.T, Z = vide(L.n); for (let i = 0; i < L.n; i++) for (let c = 0; c < NC; c++) Z[i * NC + NC - 1 - c] = T[i * NC + c]; L.T = Z; W.aPeindre = 1; if (vu) S.ret = 1; if (!W.ch) S.change = true; break; }
        case 'rouleau': { L.poser(Object.assign({}, e.etat, { k: L.k })); W.hist.length = 0; if (vu) { peindre(); cartouche(L.nom); } break; }
        case 'pince': pincer(W.ch, e.c, e.f, e.quand); vibrer(e.c, e.f); break;
        case 'etouffe': S.etouffe = e.v; for (const v of voix.values()) { v.et = e.v; v.regler(e.v ? { duree: .10, etouffe: 1 } : { duree: 1, etouffe: 0 }); } if (e.v) for (const d of dents) d.vib *= .1; break;
        case 'secoue': for (let c = 0; c < NC; c += 1 + (c % 3)) { pincer(W.ch, c, .12 * e.f, horloge() + c * .012); vibrer(c, .25); } S.fume = 1; break;
      }
    }
    function jouer(e) {
      const ch = e.chaise || 0;
      if (e.type === 'monde') { oublier(ch); S.mondes.set(ch, ouvrirMonde(ch, e.etat, (e.quand == null ? horloge() : e.quand) + (e.a || S.av))); ceder(ch); return; }
      if (e.type === 'relacher') { if (ch) { S.mondes.delete(ch); oublier(ch); } else { S.etouffe = 0; if (S.W && S.W.L.mode === 1) S.W.L.mode = 0; } return; }
      if (e.type === 'note') { const f = LU.gamme.degre(e.degre), t = e.quand || horloge(); let m = 0, d = 99; for (let c = 0; c < NC; c++) { const q = Math.abs(Math.log2(hauteur(c) / f)); if (q < d) { d = q; m = c; } } let g = f; if (d > .9) g = hauteur(m); S.concert = S.t; pincer('c' + ch, m, .25 + .6 * (e.force == null ? .5 : e.force), t, d > .9 ? hauteur(m) : g); (S.montre || S.W).effets.push({ t, c: m, f: .3 + .7 * (e.force || .5) }); return; }
      const W = ch ? S.mondes.get(ch) : direct(); if (!W) return; if (ch && e.k != null && e.k > W.L.k) { W.file.push(e); return; } appliquer(W, e);
    }
    /** une chaise reprend le rouleau : ton ressort s'arrête, pour ne pas jouer deux fois la même chose */
    const vues = new Map(); function ceder(ch) { const neuve = !vues.has(ch) || S.t - vues.get(ch) > 1; vues.set(ch, S.t); const L = S.W.L; if (!neuve || !ctx.enMain() || (L.mode !== 2 && Math.abs(L.v) < .3)) return; L.mode = 0; L.v = 0; ctx.annoncer('La chaise rejoue ce rouleau. Reprends la manivelle quand tu veux.'); }
    function photoSiArmee() { const o = LU.orchestre; if (o && o.chaises && ctx.noter && !S.demo && o.chaises.some((c) => c.etat === 'arme' && c.id === ID)) ctx.noter({ type: 'monde', etat: S.W.L.photo(), a: S.av }); }
    function emettre(e) { if (S.demo) arreterDemo(); photoSiArmee(); e.k = S.W.L.k; if (ctx.noter) ctx.noter(e); jouer(e); }
    const vibrer = (c, f) => { const d = dents[c]; d.vib = Math.max(d.vib * .3, f); d.t = S.t; d.lev = 0; d.etV += .785; const l = lueurs[nl++ % lueurs.length]; l.v = .35 + .5 * f; l.l.material.color.setHex(TEINTES[c % 7]); l.l.position.set(XP(c), YB + .10, ZT + .10); };

    function avancer(W, maxi) {
      const h = horloge(); if (h < W.dern - .4 || h > W.dern + (W.ch ? 30 : .5)) recaler(W, h); W.dern = h; const fin = h + (W.ch > 0 ? Math.min(S.av, .09) : S.av); let n = 0;
      while (tempsDe(W, W.L.k + 1) <= fin && n < maxi) { n++; if (W.file.length) for (let i = 0; i < W.file.length; i++) if (W.file[i].k <= W.L.k) { const e = W.file.splice(i--, 1)[0]; delete e.quand; appliquer(W, e); } const L = W.L; L.pas(); const t1 = tempsDe(W, L.k); for (const d of L.dents) { const t = t1 - (1 - d.f) * dt0, f = born(.34 + .055 * d.v, .3, .82); if (t > h - .06) pincer(W.ch, d.c, f, t); W.effets.push({ t, c: d.c, f }); if (W === S.W) photoSiArmee(); } L.dents.length = 0; W.hist.push([t1, L.pos]); }
      while (W.hist.length > 3 && W.hist[1][0] < h - .1) W.hist.shift(); if (n >= maxi && !W.ch) recaler(W, fin);
    }
    /** position du papier à l'instant où l'on regarde (le lecteur a un peu d'avance sur le son) */
    function posVue() { const W = S.montre, H = W.hist, h = horloge(); for (let i = H.length - 1; i > 0; i--) if (H[i - 1][0] <= h) { const a = H[i - 1], b = H[i], u = born((h - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1); return Math.abs(b[1] - a[1]) > 2 ? b[1] : mel(a[1], b[1], u); } return H.length ? H[0][1] : W.L.pos; }

    /* ================================================================ les doigts */
    const doigts = new Map(), ray = new V3(), p3 = new V3(), org = new V3(), taille = () => ctx.taille();
    const ecran = (x, y, z) => { const t = taille(); p3.set(x, y, z).project(cam); return { x: (p3.x * .5 + .5) * t.l, y: (.5 - p3.y * .5) * t.h }; }, viser = (x, y) => { const t = taille(); ray.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam); org.copy(cam.position); ray.sub(org); };
    /** point du papier sous le doigt : { x, s } le long du pupitre */
    function surPapier(x, y) { viser(x, y); const d = ray.y * NP[0] + ray.z * NP[1], k = ((BAS[0] - org.y) * NP[0] + (BAS[1] - org.z) * NP[1]) / d, py = org.y + ray.y * k, pz = org.z + ray.z * k; return { x: org.x + ray.x * k, s: (py - BAS[0]) * DU[0] + (pz - BAS[1]) * DU[1] }; }
    const surZ = (x, y, z) => { viser(x, y); const k = (z - org.z) / ray.z; return { x: org.x + ray.x * k, y: org.y + ray.y * k }; }, surY = (x, y, h) => { viser(x, y); const k = (h - org.y) / ray.y; return { x: org.x + ray.x * k, z: org.z + ray.z * k }; };
    const colonne = (x) => born(Math.round(x / LC + (NC - 1) / 2), 0, NC - 1), vibreur = (n) => { try { if (navigator.vibrate && ctx.enMain()) navigator.vibrate(n); } catch (e) { /* sans vibreur */ } }, dire = (c, t) => { if (!S.dit[c]) { S.dit[c] = 1; ctx.annoncer(t); } };
    const caseDe = (q) => { const L = S.W.L, i = Math.round(q.s / CRAN + posVue()); return { c: colonne(q.x), i: L.anneau ? ((i % L.n) + L.n) % L.n : i, b: i }; };
    function doigt(type, id, x, y, t) {
      const px = S.vue.px;
      if (type === 'bas') {
        if (S.demo) arreterDemo(); S.gele = false; S.touche = true; const d = { id, x, y, x0: x, y0: y, t, t0: t, h0: horloge(), b: 0, mode: null }; doigts.set(id, d);
        const m = surZ(x, y, ZM + .1), rm = Math.hypot(m.x - XM, m.y - YM); if (rm < RM + Math.max(.32, 34 / px)) { d.mode = 'mani'; d.a = Math.atan2(m.y - YM, m.x - XM); d.v = 0; d.tm = t; d.mode0 = S.W.L.mode; d.vc0 = S.W.L.vc; d.r = rm; return; }
        const pe = surY(x, y, YB + .03), e = ecran(0, YB, ZT - .02); if (Math.abs(pe.x) < LPAP / 2 + .1 && y > e.y - 6 && pe.z < ZT + 1.1) { d.mode = 'peigne'; d.c = colonne(pe.x); d.pose = t; return; }
        const p = surPapier(x, y); if (Math.abs(p.x) < LPAP / 2 && p.s > -.02 && p.s < DL + .35) { d.mode = 'papier'; d.p0 = p; d.cs = caseDe(p); d.pos0 = S.W.L.pos; d.glisse = false; d.tenait = S.W.L.mode === 2 ? S.W.L.vc : 0; S.vise = d; return; } d.mode = 'vide'; return;
      }
      const d = doigts.get(id); if (!d) return; const dt = Math.max(1, t - d.t);
      if (type === 'bouge') {
        d.b = Math.max(d.b, Math.hypot(x - d.x0, y - d.y0));
        if (d.mode === 'mani' && d.b > 6) { const m = surZ(x, y, ZM + .1); let a = Math.atan2(m.y - YM, m.x - XM), da = a - d.a; da -= 2 * PI * Math.round(da / (2 * PI)); if (Math.hypot(m.x - XM, m.y - YM) > .1) { d.a = a; d.cum = (d.cum || 0) + da; } const de = t - d.tm; if (de > 30) { const v = born(-(d.cum || 0) / (2 * PI) * TOUR / (de / 1000), -40, 40); d.cum = 0; d.v = mel(d.v, v, .6); d.tm = t; d.tourne = 1; emettre({ type: 'tourne', v: r3(d.v) }); } }
        else if (d.mode === 'peigne') { const c = colonne(surY(x, y, YB + .03).x); if (c !== d.c) { const s = Math.sign(c - d.c); if (S.etouffe) emettre({ type: 'etouffe', v: 0 }); for (let k = d.c + (d.frotte ? s : 0); k !== c + s; k += s) emettre({ type: 'pince', c: k, f: r3(born(.3 + Math.abs(x - d.x) / dt * .22, .25, .85)) }); d.c = c; d.frotte = 1; vibreur(4); } }
        else if (d.mode === 'papier') { const p = surPapier(x, y), dx = Math.abs(x - d.x0), dy = Math.abs(y - d.y0);
          if (!d.glisse && !d.fin && t - d.t0 < 340 && dy > 26 && dy > dx * 1.1) { d.glisse = true; S.vise = null; d.s = p.s; d.v = 0; d.tm = t; } if (!d.glisse && t - d.t0 >= 340) d.fin = true;
          if (d.glisse) { const de = t - d.tm; if (de > 30) { d.v = mel(d.v, born(-(p.s - d.s) / CRAN / (de / 1000), -60, 60), .7); d.s = p.s; d.tm = t; emettre({ type: 'tire', v: r3(d.v) }); } } else { d.p = p; } }
        d.x = x; d.y = y; d.t = t; return;
      }
      doigts.delete(id); if (S.vise === d) S.vise = null; if (S.etouffe) emettre({ type: 'etouffe', v: 0 });
      if (type === 'annule') { if (d.mode === 'mani' || d.glisse) emettre({ type: 'lache', v: 0 }); return; }
      if (d.mode === 'mani') { if (d.tourne) { const v = t - d.tm > 90 ? 0 : d.v; emettre({ type: 'lache', v: r3(v) }); if (Math.abs(v) > .5) dire('ressort', 'Touche la manivelle sans la tourner : le ressort s’en charge.'); } else { const on = d.mode0 === 2; emettre({ type: 'ressort', v: on ? 0 : S.W.L.allure }); vibreur(8); if (!on) dire('perce', 'Touche le papier : le poinçon fait un trou. Touche un trou : une pastille le rebouche.'); } }
      else if (d.mode === 'peigne') { if (!d.frotte && t - d.t0 < 400) { emettre({ type: 'pince', c: d.c, f: .55 }); vibreur(5); } }
      else if (d.mode === 'papier') {
        if (d.glisse) { const v = t - d.tm > 90 ? 0 : d.v; emettre(d.tenait ? { type: 'ressort', v: d.tenait } : { type: 'lache', v: r3(born(v, -26, 26)) }); }
        else if (t - d.t0 < 380 && Math.abs(x - d.x0) > LPAP * px * .34 && Math.abs(y - d.y0) < Math.abs(x - d.x0) * .5) { emettre({ type: 'retourne' }); vibreur(14); ctx.annoncer('Papier retourné : les graves deviennent aigus. L’air à l’envers est encore un air.'); }
        else { const c = d.cs, L = S.W.L; if (L.cran(c.i) >= 0) { const plein = L.T[L.cran(c.i) * NC + c.c] === 1; emettre({ type: plein ? 'bouche' : 'perce', c: c.c, i: c.b }); S.poin = 1; vibreur(plein ? 6 : 12); if (!plein && !L.v) emettre({ type: 'pince', c: c.c, f: .4 }); majBoutons(); } }
      }
    }

    /* ================================================================ confettis */
    function confetti(c, du) { const s = du * CRAN, q = profil(born(s, 0, DL)); for (let i = 0; i < 2; i++) { const k = K[nk++ % NK]; Object.assign(k, { v: 1, x: XP(c) + (i ? .02 : 0), y: q[0] + q[2] * .06, z: q[1] + q[3] * .06, vx: (((nk * 37) % 17) / 17 - .5) * .7, vy: .5 + ((nk * 13) % 7) / 9, vz: 1.5 + ((nk * 29) % 11) / 5.5, a: nk, b: nk * 1.7, wa: 4 + (nk % 5), wb: 3 + (nk % 4), pose: 0, e: i ? .55 : 1 }); } conf.count = Math.min(NK, Math.max(conf.count, nk)); }
    function volConfettis(h) { for (let i = 0; i < conf.count; i++) { const k = K[i]; if (!k.v || k.pose) continue; k.vy -= 3.2 * h; const f = Math.exp(-h * 2.4); k.vx = k.vx * f + Math.sin(k.a) * h * .9; k.vz = k.vz * f + Math.cos(k.b) * h * .5; k.vy *= Math.exp(-h * 2.8); k.a += k.wa * h; k.b += k.wb * h; k.x += k.vx * h; k.y += k.vy * h; k.z += k.vz * h; const y0 = k.z > ZA + .06 || Math.abs(k.x) > LB + .06 ? .012 : k.z > ZA - .16 ? .20 + HB + .052 : k.z > ZT + .5 ? YB + .052 : YB + .072; if (k.y < y0 + (i % 5) * .002) { k.y = y0 + (i % 5) * .002; k.pose = 1; } } }

    /* ================================================================ la démonstration */
    function demo() { if (S.demo) { arreterDemo(); return false; } S.gele = false; const R = ROULEAUX[1], W = ouvrirMonde('d', Object.assign({}, R, { pos: -1.5 }), horloge()); W.T = S.t; W.e = 0; S.demo = W; appliquer(W, { type: 'ressort', v: R.allure }); return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; oublier('d'); recaler(S.W, horloge()); }
    function conduireDemo() { const W = S.demo, t = S.t - W.T, L = W.L; const v = t < 16 ? 4.3 : t < 18 ? mel(4.3, 9, (t - 16) / 2) : t < 21 ? 9 : t < 22.5 ? mel(9, -5, (t - 21) / 1.5) : t < 26 ? -5 : t < 27 ? mel(-5, 4.3, t - 26) : 4.3; L.vc = v; if (t > 34) arreterDemo(); }

    /* ================================================================ image */
    const mat = new T3.Matrix4(), qt = new T3.Quaternion(), eu = new T3.Euler(), v3 = new V3(), s3 = new V3(1, 1, 1), col = new T3.Color(); let sec = 0, cs = 0, reste = 0, lt = null, etaitLa = false;
    for (let c = 0; c < NC; c++) pastE.setColorAt(c, col.setHex(TEINTES[c % 7]));
    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; S.av = mel(S.av, born(dt * 1.7 + .02, .05, .19), .1); const la = ctx.enMain(); if (la && !etaitLa) { S.gele = false; recaler(S.W, horloge()); } etaitLa = la; const concert = S.concert > 0 && S.t - S.concert < 2.5, premier = S.mondes.values().next().value, avant = S.montre;
      S.montre = S.demo || (la || !premier ? S.W : premier); if (S.montre !== avant) { peindre(); cartouche(S.montre.L.nom || 'Mon rouleau'); }
      if (S.demo) { conduireDemo(); if (S.demo) avancer(S.demo, 60); } else if (la && !S.gele && !concert) avancer(S.W, 60); else recaler(S.W, horloge()); for (const W of S.mondes.values()) { avancer(W, 600); vues.set(W.ch, S.t); } if (S.montre !== S.demo && S.montre.ch === 'd') { S.montre = S.W; peindre(); cartouche(S.W.L.nom || 'Mon rouleau'); }
      const h = horloge(), W = S.montre, L = W.L; for (const w of new Set([W, ...S.mondes.values()])) { let j = 0; for (const e of w.effets) { if (e.t > h) w.effets[j++] = e; else if (h - e.t < .6) vibrer(e.c, e.f); } w.effets.length = j; }
      if (la && LU.capteurs) { const s = LU.capteurs.secousse || 0; sec -= dt; if (s > .55 && sec < 0) { sec = .6; emettre({ type: 'secoue', f: r3(s) }); } }
      if (L.bout && !W.ditBout && la && !W.ch) { W.ditBout = 1; ctx.annoncer(L.bout > 0 ? 'Bout du papier. Touche la manivelle pour recommencer, ou colle le rouleau en anneau.' : 'Début du papier.'); if (L.mode === 2) L.mode = 0; } if (!L.bout && Math.abs(L.v) > .1) W.ditBout = 0;
      /* le papier, les roues, la manivelle */
      const pos = posVue(); uP.uPos.value = pos; uP.uTemps.value = S.t % 1000; if (S.ret > 0) { const a = S.ret; S.ret = Math.max(0, S.ret - dt * 1.9); if (a > .5 && S.ret <= .5) peindre(); uP.uRet.value = S.ret > .5 ? 1 - S.ret : -S.ret; S.ombre = 2; }
      if (concert !== !!S.enConcert) { S.enConcert = concert; cartouche(concert ? 'Petit concert' : L.nom || 'Mon rouleau'); } if (concert) S.tourConcert = (S.tourConcert || 0) + dt * 5.2;   // au concert, quelqu'un tourne la manivelle
      const an = -pos / TOUR * 2 * PI - (S.tourConcert || 0); mani.rotation.z = an; rH.rotation.x = pos * CRAN / RT; rB.rotation.x = pos * CRAN / RB; for (const [g, r] of roues) g.rotation.x = r > 0 ? pos * CRAN / RT : -pos * CRAN / RB * -1;
      const vr = born(Math.abs(L.v) / 14, 0, 1) * (W.ch ? 0 : 1); if (la && vr > .02 && !vRoue) vRoue = son().voix('bille', { surface: 'bois', taille: .2, gain: .10, piece: .1 }); if (vRoue && Math.abs(vr - (vRoue.d || 0)) > .02) { vRoue.d = vr; vRoue.regler({ roule: r3(vr < .03 ? 0 : .15 + vr * .6) }); }
      /* les dents : soulevées par le trou qui arrive, puis lâchées */
      const sens = L.v >= 0 ? 1 : -1; S.etV = mel(S.etV, S.etouffe, 1 - Math.exp(-dt * 16)); feutre.position.y = YB - .15 + S.etV * .095;
      for (let c = 0; c < NC; c++) {
        const d = dents[c]; let lev = 0; if (Math.abs(L.v) > .05) { const i = sens > 0 ? Math.ceil(pos + 1e-6) : Math.floor(pos - 1e-6), j = L.cran(i); if (j >= 0 && L.T[j * NC + c] === 1) { const e = Math.abs(i - pos); lev = born(1 - e / .55, 0, 1); lev *= lev; } } if (S.vise && S.vise.cs && S.vise.cs.c === c && d.vib < .1) lev = Math.max(lev, .35);
        d.lev = lev > d.lev ? lev : mel(d.lev, lev, 1 - Math.exp(-dt * 60)); d.vib *= Math.exp(-dt * (S.etouffe ? 30 : 2.2 + c * .07)); if (d.vib < .004) d.vib = 0; d.et = mel(d.et, d.etV, 1 - Math.exp(-dt * 18));
        const l = LD(c), a = .30 + d.lev * .16 + d.vib * .10 * Math.sin((S.t - d.t) * (88 + c * 3.1)); eu.set(a - .30 + .02, 0, 0); qt.setFromEuler(eu); const zb = ZT + .34 + (NC - 1 - c) / (NC - 1) * .30 + .06, y = YB + .03;
        /* la dent part de la plaque et va vers le papier */ eu.set(-(a - .22), PI, 0, 'YXZ'); qt.setFromEuler(eu); mat.compose(v3.set(XP(c), y, zb), qt, s3.set(1, 1, zb - ZT + .02)); peigne.setMatrixAt(c, mat); void l;
        mat.compose(v3.set(XP(c), YB + .058, zb + .07), qt.identity(), s3.set(1, .55, 1)); pastE.setMatrixAt(c, mat); col.setHex(TEINTES[c % 7]).multiplyScalar(1 + d.vib * 5); pastE.setColorAt(c, col);
        eu.set(d.et + .2, 0, 0, 'XYZ'); qt.setFromEuler(eu); mat.compose(v3.set(XP(c), rB.position.y - .10, rB.position.z + .27), qt, s3.set(1, 1, 1)); etoiles.setMatrixAt(c, mat);
      } peigne.instanceMatrix.needsUpdate = pastE.instanceMatrix.needsUpdate = pastE.instanceColor.needsUpdate = etoiles.instanceMatrix.needsUpdate = true;
      for (const l of lueurs) { if (l.v > .02) { l.v *= Math.exp(-dt * 5); l.l.visible = true; l.l.material.opacity = l.v * .7; l.l.scale.setScalar(.30 + l.v * .5); } else l.l.visible = false; }
      /* on vise : la case s'allume, le poinçon arrive */
      const V = S.vise; if (V) { if (V.p) { const c = caseDe(V.fin ? { x: mel(V.p0.x, V.p.x, .6), s: mel(V.p0.s, V.p.s, .6) } : { x: V.p.x, s: V.p.s }); if (c.c !== V.cs.c) { pincer(0, c.c, .18); vibrer(c.c, .2); } V.cs = c; } else if (Math.abs(L.v) > .1) V.cs = caseDe(V.p0); uP.uVise.value.set(V.cs.c, V.cs.i, Math.min(1, uP.uVise.value.z + dt * 9), 0); } else { uP.uVise.value.z = Math.max(0, uP.uVise.value.z - dt * 8); if (!uP.uVise.value.z) uP.uVise.value.x = -1; }
      S.poin = Math.max(0, S.poin - dt * 5); const vis = V || S.poin > 0; if (V) { const s = born((V.cs.b - pos) * CRAN, 0, DL), q = profil(s); S.pt = [XP(V.cs.c), q[0] + q[2] * .10, q[1] + q[3] * .10]; } const T0 = vis && S.pt ? S.pt : REPOS, kp = 1 - Math.exp(-dt * (vis ? 22 : 7)); poin.position.set(mel(poin.position.x, T0[0], kp), mel(poin.position.y, T0[1] - (vis ? S.poin * .10 * NP[0] : 0), kp), mel(poin.position.z, T0[2] - (vis ? S.poin * .10 * NP[1] : 0), kp)); const cb = vis ? [.62, 0, -.42] : [0, 0, -PI / 2 + .03]; poin.rotation.x = mel(poin.rotation.x, cb[0], kp); poin.rotation.z = mel(poin.rotation.z, cb[2], kp); if (vis || Math.abs(poin.position.y - REPOS[1]) > .01) S.ombre = Math.max(S.ombre, 1);
      for (const d of doigts.values()) if (d.mode === 'peigne' && !d.frotte && !S.etouffe && horloge() - d.h0 > .42) { emettre({ type: 'etouffe', v: 1 }); dire('feutre', 'Le feutre monte : les dents se taisent aussitôt pincées.'); }
      reste += dt; let n = 0; while (reste > 1 / 90 && n < 24) { volConfettis(1 / 90); reste -= 1 / 90; n++; } if (n === 24) reste = 0; if (S.fume) { S.fume = 0; for (const k of K) if (k.v) { k.pose = 0; k.vy = 1.6 + (k.a % 1) * 1.2; k.vx = Math.sin(k.b * 3) * 1.6; k.vz = .4; } }
      const sf = la && LU.capteurs ? LU.capteurs.souffle || 0 : 0; if (sf > .25) for (const k of K) if (k.v && k.pose && (k.a * 7 % 1) < dt * 8) { k.pose = 0; k.vy = .8 + sf; k.vz = -.5; k.vx = Math.sin(k.b * 5) * 2 * sf; }
      if (conf.count) { for (let i = 0; i < conf.count; i++) { const k = K[i]; eu.set(k.pose ? -PI / 2 : k.a, 0, k.pose ? k.b : k.b, 'XYZ'); qt.setFromEuler(eu); mat.compose(v3.set(k.x, k.y, k.z), qt, s3.set(k.e, k.e, k.e)); conf.setMatrixAt(i, mat); } conf.instanceMatrix.needsUpdate = true; } s3.set(1, 1, 1);
      const P = (la && LU.capteurs && LU.capteurs.pente) || { x: 0, y: 0 }; decor.maj(dt, P.x, P.y); pous.maj(dt, sf); S.t1 = (S.t1 || 0) + dt; if (S.t1 > .9 && S.t1 < 5) { S.t1 = 9; S.ombre = 2; } cs += dt; if (S.ombre > 0 && cs > .05) { cs = 0; S.ombre--; lum.cle.shadow.needsUpdate = true; } else if (Math.abs(L.v) > .1 && cs > .25) { cs = 0; lum.cle.shadow.needsUpdate = true; }
      const T = taille(); if (!lt || lt.l !== T.l || lt.h !== T.h) { lt = { l: T.l, h: T.h }; cadre(); }
    }
    const boutons = []; function cadre() { const t = taille(), petit = t.h < 520; S.vue = A.cadrer(cam, t, [-LB - .72, petit ? -.34 : -.66, XM + .80, petit ? 4.62 : 4.86], { haut: petit ? 52 : 66, bas: petit ? 2 : 20, gauche: petit ? 88 : 20, droite: petit ? 14 : 94 }, { incline: .34, ancreX: .5 }); cam.updateMatrixWorld(true); boutons.forEach((b, i) => { b.style.right = petit ? (i ? 154 : 14) + 'px' : '98px'; b.style.bottom = petit || !i ? '24px' : '76px'; }); }

    /* ---- deux boutons : changer de rouleau, coller ou décoller l'anneau ; un rouleau modifié est gardé */
    let bR = null, bA = null; const majBoutons = () => { if (bA) bA.textContent = S.W.L.anneau ? 'Décoller l’anneau' : 'Coller en anneau'; if (bR) bR.textContent = 'Rouleau suivant'; };
    if (ctx.racine) { const b = (y, f) => { const q = document.createElement('button'); q.type = 'button'; q.className = 'lu-petit'; q.style.cssText = 'position:absolute;right:98px;bottom:' + y + 'px;min-height:44px;min-width:132px'; q.addEventListener('click', f); ctx.racine.appendChild(q); boutons.push(q); return q; }; bR = b(8, () => { arreterDemo(); S.gele = false; suivant(); }); bA = b(58, () => { arreterDemo(); S.gele = false; emettre({ type: 'colle', v: S.W.L.anneau ? 0 : 1 }); majBoutons(); ctx.annoncer(S.W.L.anneau ? 'Les deux bouts se tiennent : ça tourne sans fin.' : 'Anneau décollé.'); }); }
    function ranger() { if (!S.change) return; const p = S.W.L.photo(), N = ROULEAUX.length, q = { nom: '', n: p.n, t: p.t, allure: p.allure, anneau: p.anneau }; if (S.rang >= N) { q.nom = S.miens[S.rang - N].nom; S.miens[S.rang - N] = q; } else { const nn = Math.max(0, ...S.miens.map((m) => +(m.nom.split(' ')[2] || 0))) + 1; q.nom = 'Mon rouleau ' + nn; S.miens.push(q); if (S.miens.length > 6) S.miens.shift(); } S.change = false; }
    function suivant() { const etait = S.rang; ranger(); const tous = ROULEAUX.concat(S.miens); S.rang = (etait + 1) % tous.length; const m = S.W.L.mode, e = Object.assign({ pos: -2 }, tous[S.rang]); if (m === 2) { e.mode = 2; e.vc = e.allure; } emettre({ type: 'rouleau', etat: e }); majBoutons(); ctx.annoncer(e.nom === 'Papier vierge' ? 'Papier vierge : à toi de percer.' : e.nom + '. Tourne la manivelle.'); }
    S.W = S.montre = ouvrirMonde(0, Object.assign({}, ROULEAUX[0]), horloge()); peindre(); cartouche(S.W.L.nom); majBoutons(); poin.position.set(...REPOS); poin.rotation.z = -PI / 2; cadre();

    return {
      doigt, jouer, demo, dessiner, taille: cadre,
      etat() { const p = S.W.L.photo(); p.v = p.vc = p.mode = p.k = 0; p.pos = r3(p.pos); return { v: 1, r: p, rang: S.rang, miens: S.miens, ch: S.change ? 1 : 0 }; },
      poser(e) { if (!e || !e.r) return; S.miens = Array.isArray(e.miens) ? e.miens : []; S.rang = born(e.rang || 0, 0, ROULEAUX.length + S.miens.length - 1); S.change = !!e.ch; oublier(0); S.W = S.montre = ouvrirMonde(0, e.r, horloge()); peindre(); cartouche(S.W.L.nom || 'Mon rouleau'); majBoutons(); },
      quitter() { arreterDemo(); doigts.clear(); S.vise = null; if (S.etouffe) appliquer(S.W, { type: 'etouffe', v: 0 }); S.W.L.mode = 0; S.W.L.v = 0; S.gele = true; oublier(0); if (vRoue) { vRoue.d = 0; vRoue.regler({ roule: 0 }); } },
      debug: { S, ecran, doigts, dents, profil, surPapier, XP, XM, YM, ZM, RM, YB, ZT, CRAN, DL, K, voix, hauteur, posVue },
    };
  }
  /** miniature de l'accueil */
  function maquette(T, at) {
    const F = at.formes, m = at.matieres, g = new T.Group(), o = (G0, q, x, y, z, rx) => { const z0 = new T.Mesh(G0, q); z0.position.set(x || 0, y || 0, z || 0); z0.rotation.x = rx || 0; z0.castShadow = z0.receiveShadow = true; g.add(z0); return z0; }, no = m.noyer({ ech: .7, teinte: 0xe0b094 });
    o(F.fusion([F.pose(new T.BoxGeometry(1.12, .28, .56), [0, .19, 0]), F.pose(new T.BoxGeometry(1.16, .04, .60), [0, .05, 0]), F.pose(new T.BoxGeometry(1.12, .66, .05), [0, .64, -.31], [-.13, 0, 0])]), no); const c = document.createElement('canvas'); c.width = 128; c.height = 96; const k = c.getContext('2d'); k.fillStyle = '#e8d2a4'; k.fillRect(0, 0, 128, 96); k.fillStyle = '#4a2a18'; for (let i = 0; i < 46; i++) { k.beginPath(); k.arc(8 + ((i * 37) % 19) * 6.2, 6 + ((i * 23) % 14) * 6.4, 2.1, 0, 7); k.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    o(new T.PlaneGeometry(.90, .46), new T.MeshStandardMaterial({ map: t, roughness: .85 }), 0, .56, -.05, -.62); o(F.fusion([F.pose(new T.CylinderGeometry(.06, .06, 1.0, 16), [0, .75, -.20], [0, 0, PI / 2]), F.pose(new T.CylinderGeometry(.12, .12, .03, 20), [-.51, .75, -.2], [0, 0, PI / 2]), F.pose(new T.TorusGeometry(.10, .02, 8, 24), [.66, .40, .12]), F.pose(new T.BoxGeometry(.03, .16, .03), [.66, .47, .14]), ...[-.5, .5].flatMap((x) => [-.22, .22].map((z) => F.pose(new T.SphereGeometry(.04, 10, 8), [x, .025, z])))]), m.laiton());
    o(F.fusion(Array.from({ length: 14 }, (_, i) => F.pose(new T.BoxGeometry(.045, .012, .18 - i * .004), [(i - 6.5) * .064, .355, .19]))), m.acier()); o(new T.SphereGeometry(.045, 14, 10), m.noyer({ teinte: 0xc06a44 }), .66, .55, .19); return g;
  }
  const preparer = [() => A.ciel(CIEL), (rendu) => rendu && A.environnement(rendu, CIEL)];
  LU.instruments.push({ maquette, preparer, id: ID, nom: 'La Boîte à musique à percer', geste: 'Tourne la manivelle à ton allure. Touche le papier pour le percer.', capteurs: ['micro'], raisons: { micro: { titre: 'Souffler les confettis', raison: 'Pour que ton souffle balaie les confettis de papier, il faut que je l’entende.', sans: 'Sans micro, presse « Souffler ».' } }, creer });
})();
