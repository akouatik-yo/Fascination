/* L'Orchestre impossible · La Grimace.
   Un petit théâtre de têtes mécaniques (cuir tendu, bois, laiton). Une tête par personne : elle copie ton visage en pire, et c'est sa
   mécanique qui sonne. Entrées (visage lu par LU.visage, doigts, démonstration) → douze niveaux par tête → événements JSON → jouer(evt)
   → ressorts et sons. Le direct, la relecture d'une chaise et le guide passent tous par jouer().
   bouche = voix (ouverture : force et voyelle), sourcils = hauteur, tête penchée = glissade, joues = tuba qui enfle puis « pouf »,
   nez pincé = klaxon, moue = sifflet à coulisse, œil gauche = bloc de bois, œil droit = clochette, les deux fermés = gong à la réouverture. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = LU.atelier, PI = Math.PI;
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, lis = (a, b, x) => { const t = born((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bosse = (x, y, r) => Math.exp(-(x * x + y * y) / (r * r));
  const CAN = ['bouche', 'moue', 'sourire', 'joues', 'leves', 'fronces', 'inquiet', 'oeilG', 'oeilD', 'penche', 'tourne', 'leve'], NC = CAN.length, K = {}; CAN.forEach((c, i) => { K[c] = i; });
  const YM = -.50, C0 = .66;   // la bouche ; la profondeur du masque

  /* les quatre comédiens */
  const ROLES = [
    { nom: 'Le Baron', voix: 'basse', bas: 98, tuba: 65, sif: 620, cuir: [1.06, .74, .57], a: [.80, .84, .66], b: 1.17, sourcil: 0x2a1710, poil: 1.25, iris: '#4f7a5a', levre: [.78, .42, .36], cons: ['b', 'm', 'g'], bois: 196, cloche: 5 },
    { nom: 'La Diva', voix: 'soprano', bas: 330, tuba: 98, sif: 1250, cuir: [1.42, 1.22, 1.32], a: [.78, .80, .50], b: 1.12, sourcil: 0x5a1c12, poil: .55, iris: '#3f6fa8', levre: [.80, .05, .08], cons: ['l', 'm', 'v'], bois: 392, cloche: 12 },
    { nom: 'Le Petit', voix: 'galet2', bas: 196, tuba: 82, sif: 930, cuir: [1.30, 1.00, .78], a: [.86, .96, .78], b: 1.0, sourcil: 0xb4541a, poil: .9, iris: '#7a5322', levre: [.86, .42, .36], cons: ['d', 'y', 'w'], bois: 523, cloche: 8 },
    { nom: 'Tatie Ressort', voix: 'galet3', bas: 262, tuba: 73, sif: 1050, cuir: [1.14, .95, 1.06], a: [.76, .84, .62], b: 1.08, sourcil: 0x9a92a4, poil: .7, iris: '#6c5a8c', levre: [.72, .14, .26], cons: ['n', 'm', 'r'], bois: 294, cloche: 10 }
  ];

  /* ═════════════ la peau : une seule surface de cuir, de la gorge au front, et ses sept grimaces (cibles de forme) ═════════════ */
  const NJ = 64, NI = 40, NB = 4, NL = 10;   // tour, anneaux ; anneaux du gosier, fin des lèvres
  const FORMES = ['o', 's', 'm', 'j', 'h', 'f', 'q'];
  function* masque(R) {
    const larg = (y) => { const t = born((y + R.b) / (2 * R.b), 0, 1); return t < .5 ? mel(R.a[2] * .86, R.a[1], Math.sin(t * PI)) : mel(R.a[1], R.a[0], lis(.5, .92, t)); };
    const ray = (x, y) => Math.pow(Math.pow(Math.abs(x / larg(y)), 2.35) + Math.pow(Math.abs(y / R.b), 2.35), 1 / 2.35);
    const fond = (x, y) => C0 * Math.pow(Math.max(0, 1 - Math.pow(ray(x, y), 2.3)), .56);
    const bords = []; for (let j = 0; j < NJ; j++) { const f = j / NJ * 2 * PI, c = Math.cos(f), s = Math.sin(f); let a = .05, b = 2.6; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; ray(c * m, YM + s * m) < .985 ? (a = m) : (b = m); } bords.push([c * a, YM + s * a]); }
    const relief = (x, y) => { const ax = Math.abs(x); return .085 * bosse(ax - .33, (y - .40) * 1.5, .24) - .15 * bosse(ax - .34, y - .13, .23) + .10 * bosse(ax - .50, y + .20, .24) + .13 * bosse(x, y + R.b * .86, .20) - .05 * bosse(x * .8, y - YM + .24, .10) + .10 * bosse(x * 1.6, y + .02, .22) + .03 * bosse(x, y - .72, .3)
      - .045 * Math.exp(-Math.pow((ax - .30 - (.12 - y) * .16) / .045, 2)) * lis(-.62, -.40, y) * lis(-.02, -.18, y) - .02 * Math.exp(-Math.pow((ax - .035) / .03, 2)) * lis(YM + .10, YM + .16, y) * lis(-.20, -.26, y); };
    const machoire = (x, y) => lis(YM + .14, YM - .22, y);
    /* déplacement d'un point de peau loin des lèvres */
    function champ(x, y, p, d, z) {
      const ax = Math.abs(x), sg = x < 0 ? -1 : 1, w = machoire(x, y); d[0] = -.12 * p.o * x * w; d[1] = -.60 * p.o * w; d[2] = -.10 * p.o * w - .10 * p.o * bosse(ax - .46, y + .34, .2);
      if (p.j) { const cx = .54, cy = YM + .06, cz = .14, ex = ax - cx, ey = y - cy, ez = z - cz, l = Math.hypot(ex, ey, ez) || 1, u = Math.hypot(ex * .95, ey), g = lis(.56, .26, u) * p.j; d[0] += sg * (cx + ex / l * .44 - ax) * g; d[1] += (cy + ey / l * .43 - y) * g; d[2] += (cz + Math.max(ez, .02) / l * .46 - z) * g; }   // la joue devient une vraie boule
      const r = bosse(ax - .50, y + .22, .22) * p.s; d[2] += .12 * r; d[1] += .10 * r; d[0] += sg * .03 * r;
      const fr = lis(.42, .56, y) * lis(R.b * .97, R.b * .80, y) * lis(.66, .45, ax); d[2] += p.h * fr * (.042 * Math.sin((y - .5 + .05 * Math.cos(x * 5)) * 2 * PI / .135) + .02); d[1] += p.h * (.07 * lis(.25, .5, y) * lis(R.b, .7, y));
      d[2] += p.q * fr * lis(.42, .1, ax) * .03 * Math.sin((y - .5 - .12 * Math.cos(x * 7)) * 2 * PI / .135); d[1] += p.q * .06 * bosse(x, y - .42, .22);
      const e = bosse(x * .9, y - .40, .20) * p.f; d[2] += e * (.055 * Math.cos(x * 2 * PI / .12) * lis(.22, .02, ax) + .03); d[0] -= sg * .05 * bosse(ax - .2, y - .42, .16) * p.f; d[1] -= .07 * bosse(ax - .2, y - .45, .22) * p.f;
      return d;
    }
    const ZL = Array.from({ length: 65 }, (_, k) => { const x = (k / 32 - 1) * .27; return fond(x, YM) + relief(x, YM); }), zLevre = (x) => { const u = born((x / .27 + 1) * 32, 0, 63.999), i = u | 0; return mel(ZL[i], ZL[i + 1], u - i); };
    /* contour intérieur des lèvres, et tout l'ourlet ; u : 0 dedans → 1 dehors */
    function levre(c, s, u, p, out) {
      const w = .27 - .03 * p.o + .17 * p.s - .155 * p.m - .05 * p.j, g = .006 + .40 * p.o + .045 * p.m, yc = YM - .27 * p.o + .02 * p.s, ep = (s > 0 ? .085 : .105) * (1 + .3 * p.m - .22 * p.s + .15 * p.j), rl = .075 * (1 + .7 * p.m - .2 * p.s), a = u * PI, d = ep * (1 - Math.cos(a)) / 2;
      const coin = Math.pow(Math.abs(c), 3), arc = s > 0 ? .018 * Math.cos(c * 6) * (1 - coin) : 0;
      out[0] = (w + d * .9) * c; out[1] = yc + (g + d * (1 - .55 * coin) + arc * u) * s + coin * (.17 * p.s - .06 * p.q - .03 * p.f) - .01 * coin;
      const xr = .27 * c; out[2] = zLevre(xr) + .012 + rl * Math.sin(a) * (1 - .35 * coin) + .30 * p.m + .07 * p.j - .04 * p.s * coin - (s < 0 ? .09 * p.o : 0) - .02 * (1 - u); return out;
    }
    const N = NI * NJ, L0 = [0, 0, 0], L1 = [0, 0, 0], D = [0, 0, 0], Z = { o: 0, s: 0, m: 0, j: 0, h: 0, f: 0, q: 0 };
    /* le visage au repos, une fois pour toutes : place, relief et mélange de chaque point de peau */
    const nP = (NI - NL) * NJ, RX = new Float32Array(nP), RY = new Float32Array(nP), RZ = new Float32Array(nP), RW = new Float32Array(nP), LX = new Float32Array(NJ * 3);
    for (let j = 0; j < NJ; j++) { const f = j / NJ * 2 * PI; levre(Math.cos(f), Math.sin(f), 1, Z, L0); LX.set(L0, j * 3); for (let i = NL; i < NI; i++) { const t = (i - NL + 1) / (NI - NL), te = mel(t, t * t, .30), x = mel(L0[0], bords[j][0], te), y = mel(L0[1], bords[j][1], te), q = (i - NL) * NJ + j; RX[q] = x; RY[q] = y; RW[q] = lis(0, .62, te); RZ[q] = mel(L0[2], fond(x, y) + relief(x, y) * lis(1.0, .88, te), lis(0, .16, te)); } } yield;
    function poser(p) {
      const P = new Float32Array(N * 3);
      for (let j = 0; j < NJ; j++) {
        const f = j / NJ * 2 * PI, c = Math.cos(f), s = Math.sin(f);
        for (let i = 0; i < NI; i++) {
          const k = (i * NJ + j) * 3;
          if (i < NB) { levre(c, s, 0, p, L0); const q = (NB - i) / NB, e = 1 - .985 * Math.pow(q, 4); P[k] = L0[0] * e; P[k + 1] = (YM - .27 * p.o) * (1 - e) + L0[1] * e; P[k + 2] = L0[2] - .42 * q - .02; }
          else if (i < NL) { levre(c, s, (i - NB) / (NL - 1 - NB), p, L0); P[k] = L0[0]; P[k + 1] = L0[1]; P[k + 2] = L0[2]; }
          else {
            const q = (i - NL) * NJ + j, x = RX[q], y = RY[q], w = RW[q], z0 = RZ[q]; L0[0] = LX[j * 3]; L0[1] = LX[j * 3 + 1]; L0[2] = LX[j * 3 + 2]; if (i === NL) levre(c, s, 1, p, L1); champ(x, y, p, D, z0);
            P[k] = x + mel(L1[0] - L0[0], D[0], w); P[k + 1] = y + mel(L1[1] - L0[1], D[1], w); P[k + 2] = z0 + mel(L1[2] - L0[2], D[2], w);
          }
        }
      }
      return P;
    }
    function normales(P) {
      const Q = new Float32Array(N * 3); for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
        const k = (i * NJ + j) * 3, a = (i * NJ + (j + 1) % NJ) * 3, b = (i * NJ + (j + NJ - 1) % NJ) * 3, c = (Math.min(NI - 1, i + 1) * NJ + j) * 3, d = (Math.max(0, i - 1) * NJ + j) * 3;
        const ux = P[c] - P[d], uy = P[c + 1] - P[d + 1], uz = P[c + 2] - P[d + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; Q[k] = x / l; Q[k + 1] = y / l; Q[k + 2] = z / l;
      } return Q;
    }
    const P0 = poser(Z), N0 = normales(P0), g = new T3.BufferGeometry(), I = []; for (let i = 0; i < NI - 1; i++) for (let j = 0; j < NJ; j++) { const a = i * NJ + j, b = i * NJ + (j + 1) % NJ, c = a + NJ, d = b + NJ; I.push(a, c, b, b, c, d); }
    g.setAttribute('position', new T3.BufferAttribute(P0, 3)); g.setAttribute('normal', new T3.BufferAttribute(N0, 3)); g.setIndex(I);
    const mp = [], mn = []; for (const f of FORMES) { yield; const p = Object.assign({}, Z, { [f]: 1 }), P = poser(p), Q = normales(P); for (let k = 0; k < P.length; k++) { P[k] -= P0[k]; Q[k] -= N0[k]; } mp.push(new T3.BufferAttribute(P, 3)); mn.push(new T3.BufferAttribute(Q, 3)); }
    g.morphAttributes.position = mp; g.morphAttributes.normal = mn; g.morphTargetsRelative = true; yield;
    const col = new Float32Array(N * 3); for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) {
      const k = (i * NJ + j) * 3, x = P0[k], y = P0[k + 1], ax = Math.abs(x); let r = 1, v = 1, b = 1;
      if (i < NB) { const q = i / NB; r = .10 + .25 * q; v = b = .015 + .05 * q; } else if (i < NL) { const q = lis(0, 1, (i - NB) / (NL - 1 - NB)), e = q > .82 ? (q - .82) / .18 : 0; r = mel(R.levre[0], 1, e); v = mel(R.levre[1], 1, e); b = mel(R.levre[2], 1, e); if (i === NB) { r *= .5; v *= .5; b *= .5; } }
      else { const ro = bosse(ax - .52, y + .24, .22) * .5; v -= ro * .55; b -= ro * .5; const o = .38 * bosse(ax - .34, y - .13, .22) + .28 * Math.exp(-Math.pow((ax - .30 - (.12 - y) * .16) / .05, 2)) * lis(-.62, -.40, y) * lis(-.02, -.18, y) + .3 * bosse(x * .7, y - YM + .22, .08) + .35 * lis(.86, 1.0, ray(x, y)); r *= 1 - o; v *= 1 - o * 1.1; b *= 1 - o * 1.15; }
      col[k] = r; col[k + 1] = v; col[k + 2] = b;
    }
    g.setAttribute('color', new T3.BufferAttribute(col, 3));
    /* le cerclage : un tube qui suit le bord, avec la mâchoire qui descend */
    function cercle(r, dec, dz) {
      const M = 6, faire = (o) => { const p = Object.assign({}, Z, { o }), P = new Float32Array((NJ + 1) * (M + 1) * 3), Q = new Float32Array(P.length); for (let j = 0; j <= NJ; j++) { const J = j % NJ, a = bords[(J + 1) % NJ], b = bords[(J + NJ - 1) % NJ], tx = a[0] - b[0], ty = a[1] - b[1], l = Math.hypot(tx, ty), nx = ty / l, ny = -tx / l, x = bords[J][0], y = bords[J][1]; champ(x, y, p, D, 0); for (let m = 0; m <= M; m++) { const t = m / M * 2 * PI, c = Math.cos(t), s = Math.sin(t), k = (j * (M + 1) + m) * 3; P[k] = x + D[0] + nx * (dec + r * c); P[k + 1] = y + D[1] + ny * (dec + r * c); P[k + 2] = dz + D[2] * .6 + r * s * 1.15; Q[k] = nx * c; Q[k + 1] = ny * c; Q[k + 2] = s; } } return [P, Q]; };
      const [P, Q] = faire(0), [P1] = faire(1), G = new T3.BufferGeometry(), J = []; for (let k = 0; k < P.length; k++) P1[k] -= P[k]; for (let j = 0; j < NJ; j++) for (let m = 0; m < M; m++) { const a = j * (M + 1) + m, b = a + M + 1; J.push(a, a + 1, b, b, a + 1, b + 1); }
      G.setAttribute('position', new T3.BufferAttribute(P, 3)); G.setAttribute('normal', new T3.BufferAttribute(Q, 3)); G.setIndex(J); G.morphAttributes.position = [new T3.BufferAttribute(P1, 3)]; G.morphTargetsRelative = true; return G;
    }
    return { geo: g, cercle, bords, z: (x, y) => fond(x, y) + relief(x, y), larg };
  }

  /* ═════════════ une tête ═════════════ */
  function* fabriquer(R, h, M, F) {
    const G = new T3.Group(), pied = new T3.Group(), cou = new T3.Group(), tete = new T3.Group(); G.add(pied, cou); cou.position.y = -1.28; cou.add(tete); tete.position.y = 1.28;
    const S = yield* masque(R), om = (m, r) => { m.receiveShadow = r !== false; return m; }, porte = (m) => { m.castShadow = true; return m; }, maille = (g, m, p, r) => { const x = om(new T3.Mesh(g, m), r); (p || tete).add(x); return x; };
    const peau = M.cuirs[h], visage = maille(S.geo, peau); visage.morphTargetInfluences.fill(0);
    const cer = maille(S.cercle(.075, .055, .03), M.noyer), fil = maille(S.cercle(.020, -.012, .105), M.laiton);
    yield;
    /* l'arrière du crâne */
    { const g = new T3.SphereGeometry(1, 28, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) * (R.b + .06), z = p.getZ(i), q = Math.pow(Math.abs(p.getX(i)), .92) * Math.sign(p.getX(i)); p.setXYZ(i, q * (S.larg(y) + .03), y, z > 0 ? z * .02 : z * .78); } g.computeVertexNormals(); porte(maille(g, M.noyer)).position.z = -.02; }
    yield;
    /* les clous de laiton : ceux du haut tiennent, ceux du menton suivent la mâchoire */
    const haut = [], bas = []; S.bords.forEach((b, j) => { if (j % 3) return; const e = 1.055, g = F.pose(new T3.SphereGeometry(.036, 8, 4, 0, 2 * PI, 0, PI / 2), [b[0] * e, YM + (b[1] - YM) * 1.05, .112], [PI / 2, 0, 0]); if (b[1] > YM + .14) haut.push(g); else if (b[1] < YM - .22) bas.push(g); });
    const machoire = new T3.Group(); tete.add(machoire); const fixes = haut; maille(F.fusion(bas), M.laiton, machoire);
    for (const s of [-1, 1]) fixes.push(F.pose(F.tour([[0, .065], [.05, .06], [.07, .035], [.11, .03], [.13, .01], [.125, -.03], [0, -.03]], { seg: 16 }), [s * (S.larg(YM) + .06), YM + .04, .06], [0, 0, -s * PI / 2]));

    yield;
    const perle = (a, b, c) => { const g = new T3.SphereGeometry(1, 8, 6), p = g.attributes.position, e = (v) => Math.sign(v) * Math.pow(Math.abs(v), .55); for (let i = 0; i < p.count; i++) p.setXYZ(i, e(p.getX(i)) * a, e(p.getY(i)) * b, e(p.getZ(i)) * c); g.computeVertexNormals(); return g; };
    /* dents et langue */
    const dent = (n, l, ht, trou) => { const L = []; for (let i = 0; i < n; i++) { if (trou === i) continue; const a = (i - (n - 1) / 2) / n * 1.5; L.push(F.pose(perle(l / 2, ht / 2, .04), [Math.sin(a) * .27, 0, Math.cos(a) * .17 - .17], [0, a, 0])); } return F.fusion(L); };
    const zl = S.z(0, YM), dH = maille(dent(6, .075, .15, h === 2 ? 2 : -1), M.os), dB = maille(dent(6, .066, .11, h === 0 ? 4 : -1), M.os, machoire); dH.position.set(0, YM + .085, zl - .10); dB.position.set(0, YM - .06, zl - .13);
    const langue = maille(F.pose(new T3.SphereGeometry(1, 14, 9), [0, 0, 0], null, [.17, .055, .26]), M.langue); langue.position.set(0, YM - .06, zl - .32);

    yield;
    /* le nez, en bois tourné ; il ballotte */
    const nez = new T3.Group(); nez.position.set(0, .05, S.z(0, -.05) - .02); tete.add(nez);
    { const L = []; if (h === 0) { L.push(F.tube([[0, .16, -.02], [0, .04, .13], [0, -.10, .22], [0, -.18, .17]], (t) => .055 + .06 * Math.sin(t * 2.6), { seg: 12, tour: 10, bouts: true }), F.pose(new T3.SphereGeometry(.105, 14, 10), [0, -.13, .20], null, [1.05, .95, 1])); for (const s of [-1, 1]) L.push(F.pose(new T3.SphereGeometry(.07, 10, 7), [s * .085, -.17, .12])); }
      else if (h === 1) { L.push(F.tube([[0, .18, -.02], [0, .02, .12], [0, -.12, .25], [0, -.13, .30]], (t) => .045 + .02 * Math.sin(t * 3), { seg: 12, tour: 10, bouts: true }), F.pose(new T3.SphereGeometry(.058, 16, 12), [0, -.12, .28])); for (const s of [-1, 1]) L.push(F.pose(new T3.SphereGeometry(.05, 12, 10), [s * .055, -.15, .17])); }
      else if (h === 2) L.push(F.pose(new T3.SphereGeometry(.185, 22, 14), [0, -.09, .15], null, [1.08, .95, 1]));
      else { L.push(F.tube([[0, .18, -.02], [.0, .06, .16], [.0, -.06, .30], [0, -.18, .40]], (t) => .07 - .035 * t, { seg: 12, tour: 10, bouts: true })); for (const s of [-1, 1]) L.push(F.pose(new T3.SphereGeometry(.055, 12, 10), [s * .065, -.12, .20])); }
      porte(maille(F.fusion(L), h === 2 ? M.rouge : M.nez, nez)); }

    yield;
    /* les yeux : globe, iris, deux paupières de cuivre, un cercle de laiton */
    const yeux = [-1, 1].map((s, i) => {
      const o = new T3.Group(), r = h === 2 ? .235 : .215, x = s * .335, y = .13; o.position.set(x, y, S.z(x, y) + .02); o.rotation.y = s * .16; tete.add(o);
      const globe = new T3.Group(); o.add(globe); maille(new T3.SphereGeometry(r, 20, 12), M.oeil, globe, false); const ir = maille(new T3.SphereGeometry(r * 1.012, 24, 5, 0, 2 * PI, 0, .52), M.iris[h], globe, false); ir.rotation.x = PI / 2;
      const m = h === 1 ? M.fard : M.cuivre, ph = maille(new T3.SphereGeometry(r * 1.07, 22, 7, 0, 2 * PI, 0, PI / 2), m, o), pb = maille(new T3.SphereGeometry(r * 1.06, 22, 7, 0, 2 * PI, 0, PI / 2), m, o); pb.rotation.x = PI;
      if (h === 1 || h === 3) { const L = []; for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.3; L.push(F.pose(new T3.ConeGeometry(.012, .15 + .03 * Math.abs(k - 4), 3, 1, true), [Math.sin(a) * r * 1.12, .02, Math.cos(a) * r * 1.12 + .05], [1.15, 0, -a * .55])); } const c = maille(F.fusion(L), M.noir, ph, false); c.position.y = -.01; }
      { const g = F.pose(new T3.TorusGeometry(r * 1.13, .036, 7, 28), [0, 0, -.03]); fixes.push(F.pose(g, [o.position.x, o.position.y, o.position.z], [0, s * .16, 0])); }
      return { o, globe, ph, pb, s, r };
    });
    yield;
    maille(F.fusion(fixes), M.laiton);
    /* les accessoires du regard */
    if (h === 0) { const y = yeux[1].o, t = maille(new T3.TorusGeometry(.285, .026, 6, 32), M.or, y); t.position.z = .16; const v = new T3.Mesh(new T3.CircleGeometry(.28, 36), M.verre); v.position.z = .165; y.add(v); const L = []; for (let k = 0; k < 13; k++) { const u = k / 12; L.push(F.pose(new T3.TorusGeometry(.022, .007, 4, 7), [.27 + u * .24, -.10 - Math.sin(u * PI * .8) * .5 - u * .1, .14 - u * .2], [0, k % 2 ? 1.2 : .2, u * 2])); } maille(F.fusion(L), M.or, y, false); }
    if (h === 3) { const L = []; for (const q of yeux) { const c = F.contour([[-.27, .02], [-.20, .20], [.04, .23], [.34 * 1, .33], [.29, .02], [.16, -.22], [-.12, -.23]].map((p) => [p[0] * q.s, p[1]])).getPoints(5).map((p) => [p.x, p.y, 0]); L.push(F.pose(F.tube(c.slice(0, -1), .026, { seg: 36, tour: 6, ferme: true }), [q.o.position.x, q.o.position.y, q.o.position.z + .19])); } L.push(F.tube([[-.09, .15, yeux[0].o.position.z + .2], [0, .20, yeux[0].o.position.z + .24], [.09, .15, yeux[0].o.position.z + .2]], .022, { seg: 12, tour: 8 })); maille(F.fusion(L), M.or); }

    yield;
    /* les sourcils : une brosse sur une tige de laiton, qui monte bien plus haut que nature */
    const sourcils = [-1, 1].map((s) => {
      const g = new T3.Group(), L = [], pl = R.poil; let gr = 7 + h * 13; const al = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 66; k++) { const u = al(), a = (u - .5) * 2, x = a * .255 * s, y = .055 * (1 - a * a) - (a > 0 ? .05 * a * a : 0), lg = (.09 + .08 * al()) * pl * (1 - .45 * Math.abs(a)); L.push(F.pose(new T3.ConeGeometry(.017 * (.7 + .5 * pl), lg * 1.1, 3, 1, true), [x, y + (al() - .5) * .05 * pl, (al() - .5) * .06], [(al() - .2) * 1.1, 0, -s * (.55 + a * .7) + (al() - .5) * .7])); }
      L.push(F.tube([[-.25 * s, -.005, 0], [0, .05, .0], [.25 * s, -.03, 0]], (t) => .034 * (.4 + pl * .6) * (.45 + Math.sin(PI * Math.min(1, t + .12)) * .7), { seg: 12, tour: 6, bouts: true }));
      maille(F.fusion(L), M.poils[h], g); const tige = maille(F.pose(new T3.CylinderGeometry(.018, .018, 1, 8), [0, -.5, 0]), M.laiton, g, false); tige.position.z = -.07; const y = .47, x = s * .33; g.position.set(x, y, S.z(x, y) + .10); tete.add(g); return { g, tige, s, y0: y, z0: g.position.z };
    });

    yield;
    /* les oreilles : deux pavillons de laiton, d'où sort le son */
    const pav = F.tour([[.05, 0], [.055, .10], [.075, .20], [.13, .29], [.215, .35], [.235, .345], [.22, .335], [.13, .265], [.06, .18], [.03, .02]], { seg: 22, doux: true }), oreilles = [-1, 1].map((s) => { const g = new T3.Group(), m = porte(maille(pav, h === 3 ? M.cuivre : M.laiton, g)); m.rotation.z = -s * 1.12; m.rotation.x = .5; g.position.set(s * (S.larg(.02) + .05), .06, -.02); if (h === 2) g.scale.setScalar(1.35); tete.add(g); return g; });

    yield;
    /* chapeaux et coiffures, sur un ressort */
    const chapeau = new T3.Group(), ressort = maille(F.tube(Array.from({ length: 60 }, (_, k) => [Math.cos(k * .75) * .16, k / 59, Math.sin(k * .75) * .16]), .02, { seg: 84, tour: 4 }), M.acier); tete.add(chapeau); chapeau.position.set(0, R.b - .10, -.12); ressort.position.set(0, R.b - .15, -.12); let helice = null; const plus = [];
    if (h === 0) { maille(F.fusion([F.tour([[0, .02], [.50, .02], [.86, .02], [.90, .055], [.88, .085], [.80, .075], [.56, .07], [.535, .10], [.51, .5], [.56, .86], [.54, .90], [0, .90]], { seg: 36 })]), M.feutre, chapeau).castShadow = true; maille(F.tour([[.545, .09], [.552, .10], [.528, .27], [.518, .27]], { seg: 36 }), M.rouge, chapeau); const b = maille(F.pose(F.tour([[0, .08], [.03, .078], [.045, .055], [.06, .05], [.085, .03], [.09, -.01], [0, -.01]], { seg: 14 }), [.36, .19, .41], [1.35, 0, -.6]), M.or, chapeau); chapeau.rotation.z = -.10; }
    if (h === 1) { const L = [], O = []; [[0, .20, .05, .34], [-.40, .02, .10, .24], [.40, .02, .10, .24], [-.66, -.30, .02, .20], [.66, -.30, .02, .20], [0, .62, -.02, .24], [0, .90, -.02, .14]].forEach(([x, y, z, r], k) => { const p = []; for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * 5.2 * PI * (k % 2 ? 1 : -1), q = r * (1 - .82 * u); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q, z + .14 * u + .05]); } L.push(F.tube(p, (t) => .072 * (r / .3) * (1 - .35 * t) + .012, { seg: 48, tour: 6 }), F.pose(new T3.SphereGeometry(r * .8, 12, 8), [x, y, z - .1], null, [1, 1, .8])); }); porte(maille(F.fusion(L), M.cuivreR, chapeau)); for (let k = 0; k < 7; k++) { const a = (k - 3) * .34; O.push(F.pose(new T3.SphereGeometry(.035, 8, 6), [Math.sin(a) * .62, .02 + Math.cos(a) * .12, .30 - Math.abs(a) * .12])); } maille(F.fusion(O), M.nacre, chapeau); for (const s of [-1, 1]) { const g = new T3.Group(); maille(F.fusion([F.pose(new T3.SphereGeometry(.05, 8, 6), [0, -.10, 0]), F.tour([[0, -.16], [.05, -.18], [.07, -.26], [.10, -.31], [.085, -.31], [0, -.24]], { seg: 14, doux: true })]), M.or, g); g.position.set(s * (S.larg(-.2) + .13), -.18, .05); tete.add(g); plus.push(g); } }
    if (h === 2) { const L = []; for (let k = 0; k < 6; k++) L.push(new T3.SphereGeometry(.80, 6, 8, k * PI / 3, PI / 3 - .02, 0, PI / 2)); [0, 1].forEach((q) => maille(F.pose(F.fusion(L.filter((_, k) => k % 2 === q).map((g) => g.clone())), [0, 0, 0], null, [1.04, .62, .98]), q ? M.creme : M.rouge, chapeau).castShadow = true); maille(F.pose(new T3.TorusGeometry(.815, .045, 7, 36), [0, .01, 0], [PI / 2, 0, 0], [1.04, .98, 1]), M.laiton, chapeau); maille(F.fusion([F.pose(new T3.CylinderGeometry(.022, .03, .22, 10), [0, .58, 0]), F.pose(new T3.SphereGeometry(.05, 14, 10), [0, .70, 0])]), M.laiton, chapeau); helice = new T3.Group(); helice.position.y = .66; const pa = F.contour([[0, .03], [.2, .10], [.42, .09], [.5, 0], [.42, -.07], [.2, -.06], [0, -.03], [-.2, -.10], [-.42, -.09], [-.5, 0], [-.42, .07], [-.2, .06]]); maille(F.pose(F.extrusion(pa, { ep: .022, biseau: .007, courbes: 3, pas: 1 }), [0, 0, 0], [PI / 2 - .15, 0, 0]), M.laiton, helice); chapeau.add(helice); chapeau.position.y = R.b - .34; const J = []; for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = s * (.42 + (k % 3) * .075), y = -.13 - (k % 4) * .06; J.push(F.pose(new T3.SphereGeometry(.014, 8, 6), [x, y, S.z(x, y) + .004], null, [1, 1, .5])); } maille(F.fusion(J), M.tache, tete, false); }
    if (h === 3) { const L = []; let gr = 31; const al = () => (gr = (gr * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 44; k++) { const a = (k % 12 - 5.5) * .30, t = Math.floor(k / 12), r = .74 - t * .13; L.push(F.pose(new T3.TorusGeometry(.095 + .03 * al(), .060, 6, 9), [Math.sin(a) * r * 1.02, -.02 + Math.cos(a) * .16 + t * .17, .10 + Math.cos(a) * .22 - t * .06], [al() * .9, al() * 1.2 - .6, 0])); } L.push(F.pose(new T3.SphereGeometry(.66, 18, 10), [0, .0, -.12], null, [1.05, .8, .8]), F.pose(new T3.SphereGeometry(.27, 20, 14), [0, .70, -.04])); porte(maille(F.fusion(L), M.laine, chapeau)); const E = []; for (const s of [-1, 1]) E.push(F.pose(new T3.CylinderGeometry(.018, .012, 1.0, 8), [0, .72, .02], [0, .2, s * 1.05]), F.pose(new T3.SphereGeometry(.05, 12, 10), [s * -.44, .97 , .02])); maille(F.fusion(E), M.or, chapeau); }
    yield;
    /* la moustache du Baron, la mouche de la Diva */
    let moustache = null; if (h === 0) { moustache = new T3.Group(); const L = []; for (const s of [-1, 1]) for (let q = 0; q < 4; q++) L.push(F.tube([[s * .02, .01 - q * .014, .02], [s * .17, -.035 - q * .012, .05], [s * .34, -.02 + q * .012, .0], [s * .47, .09 + q * .01, -.07], [s * .46, .19, -.09], [s * .39, .20 - q * .012, -.07]], (t) => .052 * (1 - q * .12) * Math.pow(1 - t, .7) + .008, { seg: 20, tour: 6 })); porte(maille(F.fusion(L), M.poils[0], moustache)); moustache.position.set(0, YM + .165, S.z(0, YM + .16) + .075); tete.add(moustache); }
    if (h === 1) maille(F.pose(new T3.SphereGeometry(.022, 10, 8), [.36, -.42, S.z(.36, -.42) + .005]), M.noir, tete, false);

    yield;
    /* le cou : soufflet de cuir ; le pied tourné ; et les percussions : bloc de bois à gauche, clochette à droite, chacun son maillet */
    const souf = []; for (let k = 0; k < 4; k++) { const e = (3 - k) * .025; souf.push([.29 + e, k * .125], [.36 + e, k * .125 + .03], [.42 + e, k * .125 + .062], [.36 + e, k * .125 + .095]); } souf.push([.29, .5], [.22, .53]); const soufflet = maille(F.tour(souf, { seg: 24, doux: true }), M.cuirN, G); soufflet.position.y = -1.72;
    maille(F.tour([[0, -2.40], [.74, -2.40], [.76, -2.34], [.70, -2.28], [.60, -2.24], [.50, -2.12], [.46, -1.98], [.52, -1.90], [.60, -1.86], [.62, -1.80], [.56, -1.74], [.36, -1.71], [0, -1.71]], { seg: 30 }), M.noyer, pied).castShadow = true; maille(F.fusion([[.53, -1.93, .05], [.765, -2.325, .06]].map(([r, y, e]) => F.tour([[r - .06, y + e], [r - .012, y + e], [r, y + e * .5], [r, y - e * .5], [r - .012, y - e], [r - .06, y - e]], { seg: 34, doux: true }))), M.laiton, pied);
    maille(F.tube([[-.78, -1.62, .30], [-.55, -1.78, .34], [0, -1.83, .55], [.55, -1.78, .34], [.78, -1.62, .30]], .028, { seg: 20, tour: 6 }), M.laiton, pied);
    const bloc = maille(F.fusion([F.pave(.34, .17, .20, .05)]), M.miel, pied); bloc.position.set(-.84, -1.52, .30); const fente = maille(new T3.BoxGeometry(.26, .028, .012), M.noir, bloc, false); fente.position.set(0, -.02, .10);
    const clo = new T3.Group(); maille(F.tour([[0, 0], [.05, 0], [.075, -.03], [.095, -.12], [.125, -.20], [.165, -.235], [.15, -.24], [.10, -.19], [0, -.15]], { seg: 22, doux: true }), M.or, clo); clo.position.set(.84, -1.38, .30); pied.add(clo); maille(F.pose(new T3.TorusGeometry(.04, .014, 5, 12), [0, .03, 0]), M.laiton, clo);
    const maillets = [-1, 1].map((s) => { const g = new T3.Group(); maille(F.pose(new T3.CylinderGeometry(.014, .018, .42, 8), [0, .21, 0]), M.miel, g); maille(F.pose(new T3.SphereGeometry(.058, 10, 7), [0, .43, 0]), s < 0 ? M.miel : M.laiton, g); g.position.set(s * .84, -1.80, .52); pied.add(g); return { g, x: .75, v: 0 }; });
    const contact = A.ombreContact(1.15, .8, .7); contact.position.y = -2.395; G.add(contact);

    const jeu = { x: new Float32Array(NC), v: new Float32Array(NC) };   // niveaux montrés : ressorts mous, qui dépassent
    return { G, tete, cou, visage, cer, fil, machoire, dH, dB, langue, nez, yeux, sourcils, oreilles, chapeau, ressort, helice, moustache, soufflet, bloc, clo, maillets, plus, jeu, chY: chapeau.position.y, haut: 0, hautV: 0, nezV: 0, nezX: 0, son: 0, tour: 0, cloV: 0, cloX: 0, blocV: 0, R, regard: [0, 0], prochain: 1, sommeil: 0, tremble: 0 };
  }

  /* ═════════════ les airs du guide : [temps, durée, demi-tons depuis la tonique] ; g = la grimace à faire ═════════════ */
  const suite = (t0, l) => { let t = t0; return l.map(([d, n]) => { const r = [t, d, n]; t += d; return r; }); };
  const AIRS = {
    jacques: { nom: 'Frère Jacques', bpm: 104, temps: 40, parts(n) {
      const base = [], met = (t, d, g, l) => base.push({ t, d, g, notes: suite(0, l) }), A1 = [[1, 0], [1, 2], [1, 4], [1, 0]], B1 = [[1, 4], [1, 5], [2, 7]], C1 = [[.5, 7], [.5, 9], [.5, 7], [.5, 5], [1, 4], [1, 0]], D1 = [[1, 0], [1, -5], [2, 0]];
      met(0, 4, 'bouche', A1); met(4, 4, 'leves', A1); met(8, 4, 'sourire', B1); met(12, 4, 'sourire', B1); met(16, 4, 'oeilG', C1); met(20, 4, 'oeilD', C1); met(24, 4, 'joues', D1); met(28, 4, 'joues', D1);
      return Array.from({ length: n }, (_, k) => base.map((s) => Object.assign({}, s, { t: s.t + k * 8 }))); },
      duree: (n) => 32 + (n - 1) * 8 },
    vent: { nom: 'Vive le vent', bpm: 118, parts(n) {
      const m = [], met = (l, t, d, g, q) => l.push({ t, d, g, notes: suite(0, q) });
      met(m, 0, 4, 'sourire', [[1, 4], [1, 4], [2, 4]]); met(m, 4, 4, 'bouche', [[1, 4], [1, 4], [2, 4]]); met(m, 8, 8, 'leves', [[1, 4], [1, 7], [1.5, 0], [.5, 2], [4, 4]]);
      met(m, 16, 4, 'moue', [[1, 5], [1, 5], [1.5, 5], [.5, 5]]); met(m, 20, 4, 'moue', [[1, 5], [1, 4], [1, 4], [.5, 4], [.5, 4]]); met(m, 24, 4, 'penche', [[1, 4], [1, 2], [1, 2], [1, 4]]); met(m, 28, 4, 'joues', [[2, 2], [2, 7]]);
      met(m, 32, 4, 'sourire', [[1, 4], [1, 4], [2, 4]]); met(m, 36, 4, 'bouche', [[1, 4], [1, 4], [2, 4]]); met(m, 40, 8, 'leves', [[1, 4], [1, 7], [1.5, 0], [.5, 2], [4, 4]]);
      met(m, 48, 4, 'moue', [[1, 5], [1, 5], [1.5, 5], [.5, 5]]); met(m, 52, 4, 'moue', [[1, 5], [1, 4], [1, 4], [.5, 4], [.5, 4]]); met(m, 56, 4, 'bouche', [[1, 7], [1, 7], [1, 5], [1, 2]]); met(m, 60, 4, 'joues', [[4, 0]]);
      const acc = [0, 0, 0, 0, 5, 0, 2, 7, 0, 0, 0, 0, 5, 0, 7, 0], P = [m];
      const b = []; for (let k = 0; k < 16; k += 2) met(b, k * 4, 8, 'joues', [[1, acc[k] - 12], [1, acc[k] - 5], [1, acc[k] - 12], [1, acc[k] - 5], [1, acc[k + 1] - 12], [1, acc[k + 1] - 5], [2, acc[k + 1] - 12]]); P.push(b);
      const c = []; for (let k = 0; k < 16; k += 2) { const q = []; for (let i = 0; i < 8; i++) q.push([.5, null], [.5, [acc[k + (i >> 2)] + 7, acc[k + (i >> 2)] + 12][i % 2]]); met(c, k * 4, 8, (k / 2) % 2 ? 'oeilD' : 'oeilG', q); } P.push(c);
      const d = []; for (let k = 0; k < 16; k += 4) { met(d, k * 4, 8, 'fronces', [[4, acc[k]], [4, acc[k + 1] + 4]]); met(d, k * 4 + 8, 8, 'moue', [[1, 7], [1, 4], [2, 0], [1, 7], [1, 4], [2, 7]]); } P.push(d);
      return P.slice(0, n); }, duree: () => 64 }
  };
  const DIT = { bouche: 'Grande bouche', leves: 'Sourcils au plafond', fronces: 'Très fâché', joues: 'Gonfle… et pouf', moue: 'Bisou', sourire: 'Sourire de photo', oeilG: 'Œil gauche', oeilD: 'Œil droit', penche: 'Tête penchée' };

  /* une grimace dessinée comme un petit médaillon gravé */
  function medaillon(g, r, q, vif) {
    const L = (v) => { g.beginPath(); v(); g.stroke(); }; g.save(); g.lineCap = g.lineJoin = 'round';
    const f = g.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r); f.addColorStop(0, vif ? '#ffe3a8' : '#d9b27a'); f.addColorStop(1, vif ? '#d8923c' : '#8d6233'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.lineWidth = r * .07; g.strokeStyle = '#3b1d0c'; g.stroke();
    if (q === 'penche') g.rotate(.42); g.strokeStyle = g.fillStyle = '#3b1d0c'; g.lineWidth = r * .10; const e = r * .36, ye = -r * .14, clos = (x) => L(() => { g.moveTo(x - r * .16, ye - r * .02); g.quadraticCurveTo(x, ye + r * .12, x + r * .16, ye - r * .02); }), oeil = (x, k) => { g.beginPath(); g.arc(x, ye, r * .095 * (k || 1), 0, 7); g.fill(); };
    q === 'oeilG' ? clos(-e) : oeil(-e, q === 'leves' ? 1.35 : 1); q === 'oeilD' ? clos(e) : oeil(e, q === 'leves' ? 1.35 : 1);
    const ys = q === 'leves' ? -r * .66 : -r * .42; for (const s of [-1, 1]) L(() => { const d = q === 'fronces' ? r * .16 : q === 'leves' ? -r * .02 : 0; g.moveTo(s * (e - r * .2), ys + d); g.quadraticCurveTo(s * e, ys - r * .08, s * (e + r * .2), ys + (q === 'leves' ? r * .08 : 0)); });
    if (q === 'bouche') { g.beginPath(); g.ellipse(0, r * .44, r * .24, r * .33, 0, 0, 7); g.fill(); g.fillStyle = '#c4553c'; g.beginPath(); g.ellipse(0, r * .62, r * .14, r * .12, 0, 0, 7); g.fill(); }
    else if (q === 'sourire') { g.beginPath(); g.moveTo(-r * .48, r * .22); g.quadraticCurveTo(0, r * .92, r * .48, r * .22); g.quadraticCurveTo(0, r * .40, -r * .48, r * .22); g.fillStyle = '#fff3da'; g.fill(); g.stroke(); }
    else if (q === 'moue') { L(() => { g.arc(0, r * .42, r * .13, 0, 7); }); L(() => { g.moveTo(r * .30, r * .36); g.lineTo(r * .48, r * .30); g.moveTo(r * .30, r * .50); g.lineTo(r * .50, r * .54); }); }
    else if (q === 'joues') { L(() => { g.moveTo(-r * .09, r * .42); g.lineTo(r * .09, r * .42); }); g.fillStyle = 'rgba(214,72,40,.55)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * .52, r * .34, r * .29, 0, 7); g.fill(); L(() => { g.arc(s * r * .52, r * .34, r * .29, s < 0 ? 1 : 2.2, s < 0 ? 5.2 : -1.9 + 2 * PI - .15, s > 0); }); } }
    else if (q === 'fronces') L(() => { g.moveTo(-r * .26, r * .52); g.quadraticCurveTo(0, r * .30, r * .26, r * .52); });
    else L(() => { g.moveTo(-r * .24, r * .40); g.quadraticCurveTo(0, r * .52, r * .24, r * .40); });
    g.restore();
  }

  /* ═════════════ l'instrument ═════════════ */
  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, F = A.formes, B = A.matieres, V = LU.visage;
    const lum = A.lumieres(ctx, 'scene', { ombre: 5.6, cible: [0, 0, 0], carte: 2048 }); lum.cle.shadow.autoUpdate = false; sc.background = new T3.Color(0x120507);
    const std = (c, o) => new T3.MeshStandardMaterial(Object.assign({ color: c, roughness: .5 }, o));
    const iris = (coul) => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 64); d.addColorStop(0, '#050304'); d.addColorStop(.44, '#050304'); d.addColorStop(.50, coul); d.addColorStop(.86, coul); d.addColorStop(.93, '#1c120e'); d.addColorStop(1, '#1c120e'); g.fillStyle = d; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 90; i++) { g.strokeStyle = 'rgba(255,240,200,' + (.08 + (i % 5) * .05) + ')'; g.beginPath(); g.moveTo(i * 1.43, 32); g.lineTo(i * 1.43 + 2, 54); g.stroke(); } const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return std(0xffffff, { map: t, roughness: .06, envMapIntensity: 1.4 }); };
    const cuir = (t, r) => { const m = A.habiller(std(0xffffff, { roughness: r || .46, vertexColors: true, side: T3.DoubleSide }), { c: A.texture('lu-os-c'), n: A.texture('lu-cuir-n', { donnees: true }), ech: 1.15, relief: .55, teinte: new T3.Color().setRGB(...t, T3.LinearSRGBColorSpace), fonce: .8, def: { OBJET: 1, FIL: 0, BOUT: '1.', OMBOUT: '1.' } }); return m; };   // cuir clair : la couleur de l'os, le grain du cuir
    const M = {
      cuirs: ROLES.map((r) => cuir(r.cuir)), noyer: B.noyer({ fil: 'y', ech: .8, teinte: 0xe2c0a4, rugosite: .6 }), noyerX: B.noyer({ fil: 'x', ech: .5, teinte: 0xd0a88c }), nez: B.noyer({ fil: 'y', ech: 1.4, teinte: 0xffd9b0, rugosite: .34 }), laiton: B.laiton({ patine: .2 }), or: B.or(), cuivre: B.cuivre({ patine: .15 }), cuivreR: B.cuivre({ patine: .1, teinte: 0xffb090 }), acier: B.acier(), os: B.os({ teinte: 0xfff6e4, rugosite: .3 }), nacre: B.nacre(), cuirN: A.habiller(std(0xffffff, { roughness: .42 }), { c: A.texture('lu-os-c'), n: A.texture('lu-cuir-n', { donnees: true }), ech: 1.6, relief: .5, teinte: 0x9a3324, def: { OBJET: 1, FIL: 0, BOUT: '1.', OMBOUT: '1.' } }),
      langue: std(0xb83a40, { roughness: .32 }), oeil: std(0xf7efe0, { roughness: .08 }), iris: ROLES.map((r) => iris(r.iris)), noir: std(0x140b09, { roughness: .6 }), fard: std(0x6d4fa0, { roughness: .28, metalness: .55 }), rouge: std(0xb01f1a, { roughness: .3 }), creme: std(0xf0d9a8, { roughness: .45 }), feutre: std(0x17120f, { roughness: .62 }), laine: std(0xcfc4d6, { roughness: .95 }), miel: B.noyer({ fil: 'x', ech: 1.2, teinte: 0xffd9a0 }), tache: std(0x9a4a22, { roughness: .8 }), poils: ROLES.map((r) => std(r.sourcil, { roughness: .72 })),
      verre: new T3.MeshStandardMaterial({ color: 0xffffff, roughness: .02, metalness: .3, transparent: true, opacity: .16, depthWrite: false })
    };

    /* ---- le théâtre ---- */
    const scene = new T3.Group(); sc.add(scene); const decor = A.decor(ctx, 'scene', { zoom: 1.02, x: .5, y: .5, flou: .5, lumiere: .86, ombre: .25 });
    const sol = A.solOmbre(16, 2.4, .38); sol.position.set(0, -2.405, .75); scene.add(sol);
    const rampe = []; for (let k = -6; k <= 6; k++) { const s = A.lueur(0xffb060, .75, .34); s.position.set(k * 1.05, -2.30, 1.5); scene.add(s); rampe.push(s); } { const L = []; for (let k = -6; k <= 6; k++) L.push(F.pose(new T3.SphereGeometry(.13, 12, 5, 0, 2 * PI, 0, PI / 2), [k * 1.05, -2.40, 1.44], [.5, 0, 0])); scene.add(new T3.Mesh(F.fusion(L), M.laiton)); }
    const feuR = new T3.PointLight(0xffa860, 9, 9, 1.6); feuR.position.set(0, -1.9, 2.9); sc.add(feuR);
    const poussiere = A.poussiere(18, [-4, -1.5, -.6, 4, 2.6, 1.6], 0xffd9a0, 46); sc.add(poussiere.points);
    /* les bouffées du « pouf » */
    const nues = Array.from({ length: 14 }, () => { const s = new T3.Sprite(new T3.SpriteMaterial({ map: nuage(), color: 0xfff0dc, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.renderOrder = 30; sc.add(s); return { s, t: 9, v: [0, 0, 0] }; });
    function nuage() { if (nuage.t) return nuage.t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (const [x, y, r] of [[32, 34, 22], [20, 38, 15], [45, 38, 15], [32, 22, 16]]) { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.75)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); } return (nuage.t = new T3.CanvasTexture(c)); }

    const TT = [null, null, null, null], chantiers = [0, 1, 2, 3].map((h) => fabriquer(ROLES[h], h, M, F));
    /* une tête se sculpte par petites tranches pendant qu'on joue ; demandée tout de suite, on finit le travail d'un coup */
    const sculpter = (h, ms) => { if (TT[h]) return true; const t0 = performance.now(); for (;;) { const r = chantiers[h].next(), dure = performance.now() - t0; if (LU.essaiTranches) LU.essaiTranches.push([h, +dure.toFixed(1)]); if (r.done) { const t = TT[h] = r.value; t.G.position.set(placeX(h, Math.max(n, h + 1)), -5, 0); t.mont = 0; t.pret = false; const ok = () => { t.pret = true; }; t.G.visible = true; if (h && ctx.rendu.compileAsync) { ctx.rendu.compileAsync(t.G, cam, sc).then(ok, ok); setTimeout(ok, 2500); } else t.pret = true; sc.add(t.G); return true; } if (performance.now() - t0 > ms) return false; } };
    const tete = (h) => { if (!TT[h]) sculpter(h, 1e9); return TT[h]; };
    let n = 1, nVoulu = 1, ordreDemo = null; const ECART = 2.62, placeX = (h, k) => (h - (k - 1) / 2) * ECART;

    /* ---- les états : direct (0) et chaises (1..4) ; chaque tête a ses niveaux visés et ses voix ---- */
    const etats = new Map(), etat = (c, h) => { const k = c * 4 + h; let e = etats.get(k); if (!e) etats.set(k, (e = { c, h, v: new Float32Array(NC), quand: -99, chante: false, rang: null, gonfle: 0, gonfleT: 0, sons: {}, aire: 0 })); return e; };
    const son = (e, m, r) => e.sons[m] || (e.sons[m] = LU.son.voix(r.modele || m, r.r));
    const pasG = () => { const d = LU.gamme.NOMS && LU.gamme.NOMS[LU.gamme.nom]; return d ? d.pas.length : 5; };
    /* plusieurs chanteurs sur une gamme de sept notes : on reste sur l'accord, tout va ensemble */
    let chanteurs = 1; const range = (r, h) => { const L = pasG(); if (LU.gamme.libre || L < 6 || h === 0 || chanteurs < 2) return r; const o = Math.floor(r / L), k = r - o * L; let b = 0, d = 9; for (const q of [0, 2, 4, 7]) if (Math.abs(q - k) < d) { d = Math.abs(q - k); b = q; } return o * L + b; };
    function hauteur(e, base, v, glisse) {
      const L = pasG(), but = LU.gamme.rang(base) + v[K.leves] * L * 1.25 - v[K.fronces] * L * .7; if (e.rang == null || Math.abs(but - e.rang) > .62) e.rang = Math.round(but);
      const p = v[K.penche] * glisse, a = Math.floor(p), r = range(e.rang + a, e.h), r2 = range(e.rang + a + 1, e.h), f = LU.gamme.degre(r) * Math.pow(LU.gamme.degre(r2) / LU.gamme.degre(r), lis(.28, .72, p - a)); return LU.gamme.libre ? LU.gamme.degre(0) * Math.pow(LU.gamme.degre(L) / LU.gamme.degre(0), (but + p) / L) : f;
    }
    /* la voyelle vient de la vraie forme de la bouche : mâchoire → premier formant, lèvres étirées ou arrondies → second */
    const voyelle = (v) => { const o = born(v[K.bouche], 0, 1), e = v[K.sourire] - v[K.moue] * 1.1; return [270 + 540 * Math.pow(o, .8), e > 0 ? mel(1300, 2280, Math.min(1, e)) : mel(1300, 720, Math.min(1, -e)), 2550 + 350 * Math.max(0, e)]; };

    function sonner(e, q) {
      const R = ROLES[e.h], v = e.v, quand = q || undefined, pan = born((n > 1 ? (e.h - (n - 1) / 2) / 2.4 : 0) + v[K.tourne] * .5, -.8, .8);
      /* la voix */
      const o = v[K.bouche], ch = son(e, 'voix', { modele: 'formants', r: { voix: R.voix, f: R.bas, piece: .4 } });
      if (o > .09) { const f = hauteur(e, R.bas, v, 3), effort = born(.18 + o * .75 + Math.max(0, v[K.leve]) * .2, 0, 1), voy = voyelle(v), vib = born(.7 + 2.3 * v[K.inquiet], 0, 3); if (!e.chante) { e.chante = true; ch.attaque({ f, force: born(.25 + o * .7, 0, 1), consonne: R.cons[(e.nc = (e.nc || 0) + 1) % 3], voyelle: voy, quand }); } ch.regler({ f, voyelle: voy, ouverture: born(.25 + o, 0, 1), effort, chant: born(.2 + o * .8, 0, 1), vibrato: vib, pan, quand }); }
      else if (e.chante && o < .05) { e.chante = false; ch.lacher(.14, quand); }
      /* le tuba dans les joues : il enfle, monte d'une quinte, et lâche tout */
      const j = v[K.joues], tu = son(e, 'tuba', { modele: 'cuivre', r: { f: R.tuba, piece: .25 } });
      if (performance.now() < (e.poufFin || 0)) { /* il est en train de se vider : on ne le coupe pas */ } else if (j > .12) { const L = pasG(), r = LU.gamme.rang(R.tuba) + (j > .5 ? 1 : 0) + (j > .85 ? 1 : 0) + Math.round(v[K.leves] * L * .8); tu.regler({ f: LU.gamme.degre(r), souffle: born(j, 0, 1) * .85, levres: -.18 * (1 - born(j * 1.6, 0, 1)), grogne: v[K.fronces] * .8, pan, quand }); if (j > e.gonfle) { e.gonfle = j; e.gonfleT = performance.now(); } }
      else if (e.souffleT) tu.regler({ souffle: 0, quand });
      e.souffleT = j > .12 && performance.now() > (e.poufFin || 0);
      /* le sifflet à coulisse au bout des lèvres */
      const m = o > .3 ? 0 : v[K.moue], si = son(e, 'sifflet', { modele: 'sifflet', r: { f: R.sif, piece: .4, gain: .7 } });
      if (m > .16) { const f = hauteur(e, R.sif, v, 5); si.regler({ f, souffle: born(m * .9, 0, 1), vibrato: born(.4 + v[K.inquiet] * 1.6, 0, 2), grelot: Math.abs(v[K.tourne]) > .5 ? .8 : 0, pan, quand }); e.siffle = true; } else if (e.siffle) { e.siffle = false; si.regler({ souffle: 0, quand }); }
    }
    function taire(e, quand) { e.v.fill(0); e.chante = e.siffle = e.souffleT = false; e.gonfle = 0; for (const k in e.sons) e.sons[k].lacher(.12, quand); }
    const elan = (h, f) => { const t = TT[h]; if (!t) return; t.hautV += f; };
    function frapper(e, o, force, quand) {
      const R = ROLES[e.h], t = tete(e.h), pan = born((n > 1 ? (e.h - (n - 1) / 2) / 2.4 : 0) + (o === 'g' ? -.2 : .2), -.8, .8);
      if (o === 'g') { son(e, 'bloc', { modele: 'lame', r: { f: R.bois, matiere: 'bois', piece: .3 } }).attaque({ f: LU.gamme.juste(R.bois), force, durete: .7, pan, quand }); t.maillets[0].v = -14; t.blocV = 1.6 * force; }
      else if (o === 'd') { const c = son(e, 'cloche', { modele: 'cloche', r: { f: 600, matiere: 'argent', piece: .5 } }); c.attaque({ f: LU.gamme.degre(R.cloche + [0, 2, 1, 4][(e.nd = (e.nd || 0) + 1) % 4]), force: force * .8, durete: .5, pan, quand }); t.maillets[1].v = -14; t.cloV = 5 * force; }
      else if (o === 'deux') { son(e, 'gong', { modele: 'cloche', r: { f: 90, piece: .7 } }).attaque({ f: LU.gamme.degre(-pasG()), force, durete: .25, quand }); son(e, 'cymb', { modele: 'coquillage', r: { f: 700 } }).attaque({ force: force * .6, quand }); t.hautV += 2.2 * force; for (const q of TT) if (q) { q.tremble = Math.max(q.tremble, force); } }
      else if (o === 'tic') son(e, 'tic', { modele: 'galet', r: { f: 900, piece: .1 } }).attaque({ f: LU.gamme.juste(880), force: .06, durete: .4, pan, quand });
      else if (o === 'nez') { const c = son(e, 'klaxon', { modele: 'cuivre', r: { f: R.tuba * 3 } }); c.attaque({ f: LU.gamme.juste(R.tuba * 3), force, duree: .16, levres: .05, quand }); t.nezV += 9; elan(e.h, .8); }
    }
    /* « pouf » : l'air sort d'un coup, le tuba dégringole, le chapeau saute */
    function pouf(e, force, quand) {
      const R = ROLES[e.h], t0 = quand || LU.son.maintenant(), tu = son(e, 'tuba', { modele: 'cuivre', r: { f: R.tuba } }), f = LU.gamme.juste(R.tuba * 2.6);
      son(e, 'air', { modele: 'souffle', r: { type: 'soufflet', piece: .3 } }).attaque({ force: born(.4 + force * .6, 0, 1), quand });
      tu.attaque({ f, force: .4 + .6 * force, duree: .30 + .35 * force, levres: -.42, quand }); for (let k = 1; k <= 6; k++) tu.regler({ f: f * Math.pow(.5, k / 6 * (.4 + .6 * force)), grogne: .7, quand: t0 + k * .055 });
      tu.regler({ grogne: 0, quand: t0 + .75 }); e.gonfle = 0; e.souffleT = false; e.poufFin = performance.now() + 420 + 350 * force; const t = tete(e.h); t.hautV += 3.4 * (.4 + force); t.nezV += 5 * force; bouffee(e.h, force);
    }
    function bouffee(h, force) { const t = TT[h], x = t.G.position.x; let k = 0; for (const q of nues) { if (q.t < 1 || k >= 3 + force * 4) continue; q.t = 0; const a = (k++ % 5 - 2) * .3; q.v = [a * 1.6 + Math.sin(k * 7) * .2, .2 + .25 * (k % 3), 1.6]; q.s.position.set(x + t.tete.rotation.z * -.6, YM + .02, 1.15); q.r = .16 + .1 * (k % 3); q.s.visible = true; } }

    /* ---- TOUT passe ici ---- */
    function jouer(evt) {
      const c = evt.chaise || 0, h = born(evt.id | 0, 0, 3), q = evt.quand;
      if (evt.type === 'relacher') { for (const e of etats.values()) if (e.c === c) taire(e, q); return; }
      if (c && h >= n) { nVoulu = Math.max(nVoulu, h + 1); }
      const e = etat(c, h); e.quand = performance.now();
      if (evt.type === 'face') { const v = e.v, avant = v[K.joues]; for (let i = 0; i < NC; i++) v[i] = (evt.v[i] || 0) / 100; tete(h); if (!evt.m) { sonner(e, q); if (v[K.joues] < .22 && avant > v[K.joues] && e.gonfle > .42) { if (performance.now() - e.gonfleT < 1200) pouf(e, born(e.gonfle, 0, 1), q); e.gonfle = 0; } } else e.gonfle = 0; }
      else if (evt.type === 'coup') { tete(h); frapper(e, evt.o, evt.force, q); }
      else if (evt.type === 'air') air(e, evt, q);
      else if (evt.type === 'fosse') { const k = 'f' + evt.k; if (evt.k === 't') son(e, k, { modele: 'galet', r: { f: 500, piece: .1 } }).attaque({ f: evt.f, force: evt.force, durete: .5, quand: q }); else son(e, k, { modele: 'peigne', r: { f: 400, piece: .4 } }).attaque({ f: evt.f, force: evt.force, durete: .4, quand: q }); }
      else if (evt.type === 'note') { const H = evt.degre < -2 ? 0 : evt.degre < 3 ? 2 : evt.degre < 7 ? 3 : 1, E2 = etat(c, H < n || c ? (H < n ? H : Math.abs(evt.degre) % n) : Math.abs(evt.degre) % n), f = LU.gamme.degre(evt.degre), R = ROLES[E2.h]; tete(E2.h); E2.quand = performance.now(); son(E2, 'voix', { modele: 'formants', r: { voix: R.voix, f, piece: .4 } }).attaque({ f, force: born(evt.force, .1, 1), consonne: R.cons[0], voyelle: 'a', duree: evt.duree || .4, quand: q }); mimer(E2.h, 'bouche', .4 + .6 * evt.force, (evt.duree || .4), q); mimer(E2.h, 'leves', born(evt.degre / 12 + .3, 0, 1), (evt.duree || .4), q); }
    }
    /* les notes du guide : la grimace choisit la mécanique, l'air choisit la note */
    function air(e, a, q) {
      const R = ROLES[e.h], f = a.f, force = a.force, d = a.duree, ob = { f, force, duree: Math.max(.12, d * .86), quand: q }; tete(e.h);
      const oct = (x, but) => { while (x < but / 1.42) x *= 2; while (x > but * 1.42) x /= 2; return x; };
      if (a.g === 'joues') { son(e, 'tuba', { modele: 'cuivre', r: { f: R.tuba, piece: .25 } }).attaque(Object.assign(ob, { f: oct(f, Math.max(75, R.tuba * 1.2)), levres: 0, force: force * .7 })); elan(e.h, .8 * force); }
      else if (a.g === 'fronces') { const c = son(e, 'grogne', { modele: 'cuivre', r: { f: 110, piece: .3 } }); c.regler({ grogne: .7, quand: q }); c.attaque(Object.assign(ob, { f: oct(f, 110), force: force * .7, levres: -.05 })); }
      else if (a.g === 'moue' || a.g === 'penche') { const c = son(e, 'sifflet', { modele: 'sifflet', r: { f: R.sif, piece: .4, gain: .7 } }); c.attaque(Object.assign(ob, { f: oct(f, a.g === 'penche' ? 780 : 1100) })); }
      else if (a.g === 'oeilG' || a.g === 'oeilD') { const g = a.g === 'oeilG', t = tete(e.h); son(e, g ? 'blocs' : 'cloches', { modele: 'lame', r: { f: 800, matiere: g ? 'bois' : 'argent', piece: .45 } }).attaque({ f: oct(f, g ? 620 : 1150), force, durete: g ? .7 : .5, quand: q }); t.maillets[g ? 0 : 1].v = -14; if (g) t.blocV = 1.5; else t.cloV = 4; }
      else { const voy = a.g === 'sourire' ? 'é' : a.g === 'leves' ? 'ou' : 'a'; son(e, 'voix', { modele: 'formants', r: { voix: R.voix, f, piece: .4 } }).attaque(Object.assign(ob, { f: oct(f, R.bas * 1.25), consonne: R.cons[(e.nc = (e.nc || 0) + 1) % 3], voyelle: voy, effort: .35 + .6 * force })); }
      if (a.g === 'leves' || a.g === 'sourire') mimer(e.h, 'bouche', (a.g === 'leves' ? .5 : .3) * force, d * .8, q);   // on voit qui chante
      const t = TT[e.h]; t.son = Math.max(t.son, force);
    }
    /* une grimace prêtée à une tête pour la durée d'une note */
    const mimes = []; function mimer(h, c, x, d, q) { mimes.push({ h, c: K[c], x, t0: q || LU.son.maintenant(), t1: (q || LU.son.maintenant()) + d }); if (mimes.length > 60) mimes.shift(); }

    /* ---- le direct : visage, doigts, démonstration → événements ---- */
    const direct = [0, 1, 2, 3].map(() => ({ v: new Float32Array(NC), envoye: new Float32Array(NC), tEnv: 0, doigt: new Float32Array(NC), actif: false, vu: -1e9, clinA: 0, grand: 0 }));
    const emettre = (evt) => { ctx.noter(evt); jouer(evt); };
    const doigts = new Map(); let demoT = -1, guide = null;
    const regarde = () => V && V.etat === 'regarde';
    function direct1(h, t, dt) {
      const D = direct[h], v = D.v; v.fill(0); D.actif = false; let F1 = null;
      if (regarde()) { F1 = V.visages.find((q) => q.id === h); if (F1 && F1.etat === 'joue') { for (let i = 0; i < NC; i++) v[i] = F1.a(CAN[i], t); D.actif = true; for (const c of F1.clins) if (c.t > D.clinA) { D.clinA = c.t; if (!guide) emettre({ type: 'coup', id: h, o: c.o, force: Math.round(c.force * 100) / 100 }); } } }
      for (let i = 0; i < NC; i++) if (D.doigt[i]) { v[i] = Math.abs(D.doigt[i]) > Math.abs(v[i]) ? D.doigt[i] : v[i]; D.actif = true; }
      if (demoT >= 0) comedie(h, v, D);
      if (D.actif) D.vu = t;
      let ec = 0; for (let i = 0; i < NC; i++) ec = Math.max(ec, Math.abs(v[i] - D.envoye[i])); const nul = !v.some((x) => Math.abs(x) > .02);
      if ((ec > .03 && t - D.tEnv > (ec > .25 ? 34 : 66)) || (nul && ec > .004 && t - D.tEnv > 60)) { D.tEnv = t; for (let i = 0; i < NC; i++) D.envoye[i] = nul ? 0 : v[i]; const evt = { type: 'face', id: h, v: Array.from(D.envoye, (x) => Math.round(x * 100)) }; if (guide) evt.m = 1; emettre(evt); }
      /* geste caché : la grande gueule. Bouche et sourcils à fond deux secondes et demie : toute la troupe s'y met */
      if (!guide && v[K.bouche] > .85 && v[K.leves] > .75) { D.grand += dt; if (D.grand > 2.5 && D.grand < 90) { D.grand = 99; emettre({ type: 'coup', id: h, o: 'deux', force: .9 }); LU.gamme.accord(4, 0).forEach((f, k) => emettre({ type: 'air', id: Math.min(k, n - 1), g: 'bouche', f: Math.round(f * 100) / 100, force: .8, duree: 3 })); ctx.annoncer('LA GRANDE GUEULE. Même le chapeau est impressionné.'); TT.forEach((q) => { if (q) q.hautV += 5; }); } } else D.grand = 0;
    }

    /* ---- le guide : des grimaces à imiter sur une pulsation. Pas de note, pas d'échec : la boîte à musique joue l'air, ta tête l'habille ---- */
    function lancerGuide(nom, demo) {
      arreterGuide(); const S = AIRS[nom], k = Math.max(1, n); LU.son.reveiller(); for (const e of etats.values()) if (e.c === 0) taire(e);
      guide = { nom, S, parts: S.parts(k), duree: S.duree(k), spb: 60 / S.bpm, t0: LU.son.maintenant() + 60 / S.bpm * 4 + .15, i: Array(k).fill(0).map(() => [0, 0]), battue: -4, demo: !!demo, enAttente: [], haut: Array(k).fill(null).map(() => []), n: k }; majBoutons(); for (const m of medailles) m.hidden = false;
      if (!demo) ctx.annoncer(S.nom + ' : fais la grimace quand elle s’allume.');
    }
    function arreterGuide() { if (!guide) return; guide = null; for (const m of medailles) m.hidden = true; majBoutons(); }
    const fair = (g, v, D, t) => (g === 'penche' ? Math.abs(v[K.penche]) : g.startsWith('oeil') ? Math.max(v[K[g]], v[K[g === 'oeilG' ? 'oeilD' : 'oeilG']] * .8) : v[K[g]]);
    const midiT = () => 48 + LU.gamme.tonique, fq = (d) => Math.round(440 * Math.pow(2, (midiT() + d - 69) / 12) * 100) / 100;
    const evq = (evt, quand) => { ctx.noter(Object.assign({}, evt)); jouer(Object.assign({ quand }, evt)); };
    function menerGuide() {
      const G = guide, m = LU.son.maintenant(), b = (m - G.t0) / G.spb, av = b + .07 / G.spb;
      while (G.battue < av && G.battue < G.duree) { const q = G.t0 + G.battue * G.spb; if (q > m - .1) evq({ type: 'fosse', id: 0, k: 't', f: G.battue % 4 ? 700 : 1050, force: G.battue < 0 ? .16 : .05 }, q); G.battue++; }
      for (let p = 0; p < G.n; p++) {
        const D = direct[p], P = G.parts[p], cur = G.i[p]; let seg = P[cur[0]]; const L = G.haut[p];
        if (seg) { const x = fair(seg.g, D.v, D); L.push([m, x]); while (L.length && L[0][0] < m - .45) L.shift(); }
        /* la grimace arrive un peu tard : la note part quand même, plus courte */
        const w = G.enAttente[p]; if (w) { const x = born((fair(w.g, D.v, D) - .16) / .6, 0, 1); if (m > w.fin - Math.min(.12, w.d * .3)) G.enAttente[p] = null; else if (x > .15) { G.enAttente[p] = null; evq({ type: 'air', id: p, g: w.g, f: w.f, force: Math.round((.35 + .6 * x) * 100) / 100, duree: Math.round((w.fin - m) * 1000) / 1000 }, m); } }
        while (seg && seg.t + (seg.notes[cur[1]] ? seg.notes[cur[1]][0] : 0) < av) {
          const nt = seg.notes[cur[1]]; if (!nt) { cur[0]++; cur[1] = 0; seg = P[cur[0]]; L.length = 0; continue; }
          const q = G.t0 + (seg.t + nt[0]) * G.spb; cur[1]++;
          if (nt[2] != null && q > m - .12) { const f = fq(nt[2]), x = born((Math.max(0, ...L.map((z) => z[1])) - .16) / .6, 0, 1); if (p === 0 || G.nom !== 'jacques' || x > 0) evq({ type: 'fosse', id: p, k: 'p' + (cur[1] % 3), f: f * (f < 200 ? 4 : 2), force: x > 0 ? .10 : p ? .13 : .22 }, q); if (x > 0) { G.enAttente[p] = null; evq({ type: 'air', id: p, g: seg.g, f, force: Math.round((.35 + .6 * x) * 100) / 100, duree: Math.round(nt[1] * G.spb * 1000) / 1000 }, q); } else G.enAttente[p] = { g: seg.g, f, fin: q + nt[1] * G.spb, d: nt[1] * G.spb }; }
        }
      }
      if (b > G.duree + 1) { const demo = G.demo; arreterGuide(); if (demo) finDemo(); else ctx.annoncer('Bravo. Personne n’oserait recommencer. Si ?'); }
    }

    /* ---- la démonstration : quatre comédiens fabriqués, le vrai moteur ---- */
    let nAvant = 1;
    function comedie(h, v, D) {
      const t = demoT, w = (a) => .5 + .5 * Math.sin(t * a + h * 1.9);
      if (!guide) { const q = Math.floor(t / .9) % 6; if (t < 5.4 && h === 0) { [['bouche', .9], ['leves', .9], ['joues', 1], ['bouche', .3], ['moue', .9], ['penche', .8]][q].forEach((x, i, a) => { if (!i) v[K[x]] = a[1] * lis(0, .25, (t % .9) / .9) * lis(1, .8, (t % .9) / .9); }); if (q === 5) v[K.moue] = .8; D.actif = true; } return; }
      const b = (LU.son.maintenant() - guide.t0) / guide.spb, P = guide.parts[h]; v[K.penche] = .16 * Math.sin(t * 2.3 + h); v[K.tourne] = .22 * Math.sin(t * .9 + h * 2); D.actif = true; if (!P) return;
      const s = P.find((x) => b > x.t - .4 && b < x.t + x.d - .25); if (!s) { v[K.sourire] = .3 * w(.7); return; }
      const nt = s.notes.filter((x) => s.t + x[0] <= b + .1).pop(), f = nt ? b - s.t - nt[0] : 0, a = .72 + .28 * Math.cos(born(f / (nt ? nt[1] : 1), 0, 1) * PI); if (s.g === 'oeilG' || s.g === 'oeilD') v[K[s.g]] = 1; else v[K[s.g]] = (s.g === 'penche' ? .95 : .95) * a; if (s.g === 'leves') v[K.bouche] = .4 * a; if (s.g === 'penche') v[K.moue] = .8; if (s.g === 'fronces') v[K.inquiet] = 0; if (s.g === 'sourire') v[K.bouche] = .22 * a;
    }
    function demo() { if (demoT >= 0) { finDemo(); return; } arreterGuide(); nAvant = nVoulu; demoT = 0; nVoulu = 1; }
    function finDemo() { if (demoT < 0) return; demoT = -1; const g = guide && guide.demo; if (g || !guide) arreterGuide(); nVoulu = nAvant; for (const e of etats.values()) if (e.c === 0) taire(e); direct.forEach((D) => { D.envoye.fill(0); D.v.fill(0); }); }

    /* ---- les doigts : tirer, pincer, appuyer ---- */
    const plan = new T3.Plane(new T3.Vector3(0, 0, 1), -.55), pt = new T3.Vector3();
    function doigt(type, id, x, y) {
      if (type === 'bas') {
        if (demoT >= 0) finDemo(); LU.son.reveiller(); if (!ctx.rayon(x, y).ray.intersectPlane(plan, pt)) return; let h = -1, d = 1.35; for (let k = 0; k < n; k++) if (TT[k]) { const e = Math.abs(pt.x - TT[k].G.position.x); if (e < d) { d = e; h = k; } } if (h < 0) return;
        const lx = pt.x - TT[h].G.position.x, ly = pt.y - TT[h].G.position.y, ax = Math.abs(lx); let z = 'crane';
        if (ax < .19 && ly > -.30 && ly < .12) z = 'nez'; else if (Math.hypot(ax - .335, ly - .13) < .27) z = lx < 0 ? 'oeilG' : 'oeilD'; else if (ly > .33 && ly < .98) z = 'sourcils'; else if (ly <= .33 && ly > -1.0 && ax > .38) z = ly < -.85 ? 'bouche' : 'joues'; else if (ly <= -.24 && ly > -1.45) z = 'bouche'; else if (ly < -1.3) z = ax > .5 ? (lx < 0 ? 'bloc' : 'clo') : 'bouche';
        doigts.set(id, { h, z, x: pt.x, y: pt.y, s: lx < 0 ? -1 : 1, t: performance.now() });
        if (z === 'nez') emettre({ type: 'coup', id: h, o: 'nez', force: .7 }); if (z === 'bloc') emettre({ type: 'coup', id: h, o: 'g', force: .7 }); if (z === 'clo') emettre({ type: 'coup', id: h, o: 'd', force: .7 });
        if (z.startsWith('oeil')) { const deux = [...doigts.values()].some((q) => q.h === h && q.z !== z && q.z.startsWith('oeil')); if (!deux && !guide) emettre({ type: 'coup', id: h, o: z === 'oeilG' ? 'g' : 'd', force: .75 }); }
        appliquer();
      } else if (type === 'bouge') { const d = doigts.get(id); if (d && ctx.rayon(x, y).ray.intersectPlane(plan, pt)) { d.dx = pt.x - d.x; d.dy = pt.y - d.y; appliquer(); } }
      else { const d = doigts.get(id); if (!d) return; doigts.delete(id); if (d.z.startsWith('oeil')) { const a = [...doigts.values()].find((q) => q.h === d.h && q.z.startsWith('oeil')); if (a && performance.now() - Math.max(a.t, d.t) > 260 && !guide) emettre({ type: 'coup', id: d.h, o: 'deux', force: .8 }); } appliquer(); }
    }
    function appliquer() {
      for (const D of direct) D.doigt.fill(0);
      for (const d of doigts.values()) {
        const w = direct[d.h].doigt, dx = d.dx || 0, dy = d.dy || 0, met = (c, x) => { const k = K[c]; if (Math.abs(x) > Math.abs(w[k])) w[k] = x; };
        if (d.z === 'sourcils') { met('leves', born(dy / .55, 0, 1.2)); met('fronces', born(-dy / .4, 0, 1.2)); if (Math.abs(dx) > .15) met('inquiet', born((Math.abs(dx) - .15) / .5, 0, 1)); }
        else if (d.z === 'joues') { met('joues', born(.18 + (dx * d.s) / .42, 0, 1.2)); if (dy > .12) met('sourire', born((dy - .12) / .4, 0, 1)); }
        else if (d.z === 'bouche') { met('bouche', born(.12 - dy / .62, 0, 1.2)); met('moue', born((dy - .10) / .35, 0, 1.2)); met('sourire', born((Math.abs(dx) - .10) / .4, 0, 1.1)); }
        else if (d.z.startsWith('oeil')) met(d.z, 1);
        else if (d.z === 'crane') { met('penche', born(dx / .9, -1.2, 1.2)); met('leve', born(dy / .7, -1, 1)); }
        else if (d.z === 'nez') { met('tourne', born(dx / .5, -1.2, 1.2)); met('leve', born(dy / .5, -1, 1)); }
      }
    }

    /* ---- petits boutons, bulles, médailles, lucarne ---- */
    const el = (tag, st, txt, p) => { const e = document.createElement(tag); e.style.cssText = st; if (txt != null) e.textContent = txt; (p || ctx.racine).appendChild(e); return e; };
    const barre = el('div', 'position:absolute;left:14px;bottom:24px;display:flex;flex-direction:column;gap:7px;width:104px;pointer-events:none');
    const bt = (t, f) => { const b = el('button', 'pointer-events:auto;white-space:normal;line-height:1.08;padding:5px 8px;font-size:13px;min-height:46px;width:104px', t, barre); b.type = 'button'; b.className = 'lu-b'; b.addEventListener('click', () => { LU.son.reveiller(); f(); }); return b; };
    const bLuc = bt('Me voir', () => { lucarneOuverte = !lucarneOuverte; majBoutons(); }), bNorm = bt('Tête normale', () => { V.recalibrer(); }), bAir = bt('À imiter', () => { if (demoT >= 0) finDemo(); if (guide) { const s = guide.nom === 'jacques' ? 'vent' : null; arreterGuide(); if (s) lancerGuide(s); } else lancerGuide('jacques'); }), bTetes = bt('', () => { if (demoT >= 0) finDemo(); nVoulu = nVoulu % 4 + 1; majBoutons(); }), bCam = bt('', () => camera(true));
    let lucarneOuverte = false, etatV = V ? V.etat : 'panne';
    const lucarne = el('canvas', 'position:absolute;right:104px;top:66px;width:148px;height:111px;border-radius:50%/46%;border:5px solid #b98a45;box-shadow:0 0 0 2px #3b1d0c,0 5px 16px rgba(0,0,0,.6);background:#1a0c06'); lucarne.width = 148; lucarne.height = 111; lucarne.hidden = true; const gl = lucarne.getContext('2d');
    const bulles = [0, 1, 2, 3].map(() => { const b = el('div', 'position:absolute;transform:translate(-50%,-100%);padding:7px 14px;border-radius:16px;background:#fff3da;color:#3b1d0c;font-size:15px;line-height:1.15;text-align:center;max-width:210px;box-shadow:0 4px 12px rgba(0,0,0,.45);border:2px solid #3b1d0c'); b.hidden = true; return b; });
    const medailles = [0, 1, 2, 3].map(() => { const c = el('canvas', 'position:absolute;transform:translate(-50%,-50%);width:190px;height:116px'); c.width = 380; c.height = 232; c.hidden = true; return c; });
    const CALME = ['Fais une tête normale.', 'Normale, j’ai dit.', 'Ne ris pas. (Trop tard ?)', 'Une tête de photo d’identité.'];
    function majBoutons() {
      const r = regarde(), pr = etatV === 'prepare' || etatV === 'demande'; bCam.textContent = r ? 'Caméra : ça suffit' : pr ? 'Un instant…' : 'Joue avec ta tête'; bCam.classList.toggle('lu-choisi', !r && !pr); bTetes.hidden = r; bTetes.textContent = 'Têtes : ' + nVoulu; bLuc.hidden = bNorm.hidden = !r; bLuc.textContent = lucarneOuverte ? 'Me cacher' : 'Me voir'; bAir.textContent = guide && !guide.demo ? (guide.nom === 'jacques' ? 'Autre air' : 'Arrêter l’air') : 'À imiter'; bCam.hidden = !V;
    }
    async function camera(encore) {
      if (!V) return; if (demoT >= 0) finDemo(); if (regarde() || V.etat === 'prepare') { V.arreter(); return; }
      const e = await V.demarrer({ encore }); if (!ctx.enMain()) { V.arreter(); return; }
      if (e === 'regarde') { nVoulu = 1; ctx.annoncer('Montrez-vous : jusqu’à quatre têtes. L’image ne sort pas d’ici.'); } else if (e !== 'repos') ctx.annoncer(e === 'refusé' ? 'Sans caméra : tire les sourcils, pince les joues, ça marche aussi.' : e === 'absente' ? 'Pas de caméra ici : tire les têtes avec les doigts.' : 'La lecture du visage n’a pas démarré : tire les têtes avec les doigts.');
    }
    if (V) V.sur((e) => { etatV = e; majBoutons(); if (e === 'prepare') ctx.annoncer('Elle chausse ses lunettes…'); if (e !== 'regarde') { for (const q of etats.values()) if (q.c === 0 && !guide) taire(q); direct.forEach((D) => D.envoye.fill(0)); } });

    /* ---- le dessin ---- */
    let boite = 1, cadre = { px: 80 }, temps = 0, acc = 0, img = 0; const proj = new T3.Vector3();
    function cadrerScene() { const t = ctx.taille(), l = Math.max(3.1, boite * ECART + .1); cadre = A.cadrer(cam, t, [-l / 2, -2.46, l / 2, boite > 1.5 ? 2.02 : 2.12], { haut: t.h < 480 ? 54 : 74, bas: 6, gauche: 122, droite: t.h < 480 ? 16 : 100 }, { incline: .05 }); cam.updateMatrixWorld(); }
    const aEcran = (x, y, z) => { const t = ctx.taille(); proj.set(x, y, z).project(cam); return [(proj.x + 1) / 2 * t.l, (1 - proj.y) / 2 * t.h]; };
    const RES = CAN.map((c) => (c.startsWith('oeil') ? [900, 42] : c === 'penche' || c === 'tourne' || c === 'leve' ? [210, 15] : c === 'joues' ? [260, 13] : c === 'leves' ? [420, 17] : [480, 22]));   // raideur, frein : tout rebondit un peu
    function animer(t, h, dt, cible) {
      const x = t.jeu.x, v = t.jeu.v; for (let i = 0; i < NC; i++) { v[i] += ((cible[i] - x[i]) * RES[i][0] - v[i] * RES[i][1]) * dt; x[i] += v[i] * dt; }
      t.hautV += (-t.haut * 150 - t.hautV * 7) * dt; t.haut += t.hautV * dt; if (t.haut < 0) { t.haut = 0; if (t.hautV < 0) t.hautV *= -.35; } if (t.haut > 1.3) { t.haut = 1.3; t.hautV *= -.2; }
      t.nezV += (-t.nezX * 420 - t.nezV * 9) * dt; t.nezX += t.nezV * dt; t.cloV += (-t.cloX * 190 - t.cloV * 3) * dt; t.cloX += t.cloV * dt; t.blocV *= Math.exp(-dt * 14); t.tremble *= Math.exp(-dt * 5); t.son *= Math.exp(-dt * 5);
      for (const m of t.maillets) { m.v += ((.75 - m.x) * 260 - m.v * 16) * dt; m.x += m.v * dt; if (m.x < -.12) { m.x = -.12; m.v *= -.4; } }
    }
    function poserTete(t, h, dt) {
      const x = t.jeu.x, R = t.R, o = Math.max(-.04, x[K.bouche]), I = t.visage.morphTargetInfluences, s = t.sommeil, hu = temps * 1.7 + h * 2;
      I[0] = o * 1.08 + s * .10; I[1] = Math.max(-.1, x[K.sourire]) * 1.1; I[2] = Math.max(-.1, x[K.moue]) * 1.1; I[3] = Math.max(-.05, x[K.joues]) * 1.35; I[4] = Math.max(0, x[K.leves]) * 1.15; I[5] = Math.max(0, x[K.fronces]) * 1.2; I[6] = Math.max(0, x[K.inquiet]); if (x[K.joues] > .2) { I[3] += .03 * Math.sin(temps * 38) * x[K.joues]; I[2] *= .4; }
      t.cer.morphTargetInfluences[0] = t.fil.morphTargetInfluences[0] = I[0]; t.machoire.position.set(0, -.60 * I[0], -.10 * I[0]); t.dB.position.y = YM - .06 + .055 * I[0]; t.dH.position.y = YM + .075 + .045 * I[0]; t.langue.position.y = YM - .07 - .52 * I[0]; t.langue.position.z = t.dH.position.z - .20 + .10 * o; t.langue.rotation.x = .15 + .25 * Math.sin(temps * 9) * o * (t.son > .1 || o > .3 ? 1 : 0);
      const re = Math.sin(temps * (s > .5 ? 1.3 : 1.9) + h) * (.012 + .02 * s); t.cou.rotation.z = -x[K.penche] * .62 + s * .16 + t.tremble * .12 * Math.sin(temps * 46); t.cou.rotation.y = x[K.tourne] * .75; t.cou.rotation.x = -x[K.leve] * .42 + s * .42 + re; t.cou.position.y = -1.28 + re * .8 + .05 * o + .04 * t.haut; t.soufflet.scale.y = 1 + (t.cou.position.y + 1.28) * 1.8 + .10 * Math.max(0, x[K.joues]);
      for (const q of t.sourcils) { const m = Math.max(0, x[K.leves]), f = Math.max(0, x[K.fronces]), i = Math.max(0, x[K.inquiet]); q.g.position.y = q.y0 + .62 * m - .13 * f + .10 * i - .05 * s; q.g.position.x = q.s * (.33 - .07 * f); q.g.position.z = q.z0 + .05 * f - .02 * m; q.g.rotation.z = q.s * (.55 * f - .60 * i - .10 * m) * 1; q.tige.scale.y = Math.max(.02, .62 * m + .02); q.tige.visible = m > .08; }
      /* le regard : il suit la tête avec du retard, saute d'un point à l'autre, et lorgne le voisin qui chante */
      if ((t.prochain -= dt) < 0) { t.prochain = .5 + 2.2 * Math.abs(Math.sin(temps * 7.7 + h * 3)); let vx = Math.sin(temps * 13 + h) * .22; const c = TT.findIndex((q, k) => q && k !== h && k < n && q.jeu.x[K.bouche] > .35); if (c >= 0 && Math.sin(temps * 5 + h) > -.3) vx = Math.sign(c - h) * .55; t.regard = [vx, Math.sin(temps * 9 + h * 2) * .12]; }
      t.rx = (t.rx || 0) + (t.regard[0] - x[K.tourne] * .3 - (t.rx || 0)) * Math.min(1, dt * 22); t.ry = (t.ry || 0) + (t.regard[1] + x[K.leve] * .2 - (t.ry || 0)) * Math.min(1, dt * 22); const clin = (t.cligne = (t.cligne || 2) - dt) < 0 ? 1 : 0; if (t.cligne < -.11) t.cligne = 2.5 + 3 * Math.abs(Math.sin(temps * 3.1 + h));
      t.yeux.forEach((q, i) => { const f = born(Math.max(x[i ? K.oeilD : K.oeilG], clin, s), 0, 1.1), gr = Math.max(0, x[K.leves]) * .55, pl = Math.max(0, x[K.sourire]) * .30, fr = Math.max(0, x[K.fronces]) * .38, r = 1 + .13 * gr; q.globe.rotation.set(-t.ry, t.rx - q.s * .10 - q.o.rotation.y * .7, 0); q.globe.scale.setScalar(r); q.ph.scale.setScalar(r * 1.015); q.pb.scale.setScalar(r * 1.015); q.ph.rotation.x = mel(Math.min(.02, -.62 - gr + fr * 1.15 + pl * .2), .44, f); q.ph.rotation.z = q.s * -.34 * fr; q.pb.rotation.x = PI - mel(-.74 + pl * 1.0 - gr * .3, -.36, f); });
      t.nez.rotation.set(t.nezX * .5, t.nezX * .35 + x[K.tourne] * .2, x[K.penche] * -.15 + t.nezX * .2); t.nez.scale.setScalar(1 + .12 * Math.abs(t.nezX) + .05 * x[K.joues]);
      const ch = Math.max(o, x[K.moue], x[K.joues] * .8), vib = 1 + .20 * Math.max(0, ch) * (1 + .4 * Math.sin(temps * 40)) + .15 * t.son; t.oreilles.forEach((q, i) => { q.scale.setScalar((h === 2 ? 1.35 : 1) * vib); q.rotation.z = (i ? -1 : 1) * (.25 * Math.max(0, x[K.leves]) - .2 * Math.max(0, x[K.fronces])); });
      const y = t.haut + .05 * Math.max(0, x[K.leves]); t.chapeau.position.y = t.chY + y; t.chapeau.rotation.x = -.12 * t.haut; t.chapeau.rotation.z = (h === 0 ? -.10 : 0) + .10 * t.haut * Math.sin(temps * 17) + x[K.penche] * .10; t.ressort.scale.y = Math.max(.05, y + .12); t.ressort.visible = y > .10;
      if (t.helice) { t.tour += dt * (.6 + 34 * Math.max(0, x[K.moue]) + 12 * t.haut); t.helice.rotation.y = t.tour; } if (t.moustache) { t.moustache.position.y = YM + .165 + .10 * I[0] * .9 + .05 * I[1]; t.moustache.position.z = t.moustache.userData.z || (t.moustache.userData.z = t.moustache.position.z); t.moustache.position.z = t.moustache.userData.z + .24 * Math.max(0, I[2]); t.moustache.scale.set(1 + .22 * I[1] - .30 * Math.max(0, I[2]), 1 + .3 * I[1], 1); t.moustache.rotation.z = .04 * Math.sin(temps * 30) * o; }
      for (const g of t.plus) g.rotation.z = t.cou.rotation.z * -.9 + .3 * t.nezX; t.clo.rotation.z = t.cloX * .9; t.bloc.rotation.z = t.blocV * .12 * Math.sin(temps * 60); t.maillets.forEach((m, i) => { m.g.rotation.x = m.x * 1.1 - .30; });
    }

    function dessiner(dt) {
      dt = Math.min(dt, .1); temps += dt; img++; if (img === 45 && ctx.enMain() && !doigts.size && demoT < 0 && !regarde()) ctx.annoncer('Tire un sourcil, pince une joue, ouvre-lui la bouche. Ou prête-lui ta tête.'); const t = performance.now(), main = ctx.enMain();
      if (main) {
        if (demoT >= 0) { demoT += dt; if (demoT > 5.6 && !guide) { nVoulu = 4; if (n === 4) lancerGuide('jacques', true); } if (demoT > 62) finDemo(); }
        if (regarde()) { let k = 1; for (const q of V.visages) k = Math.max(k, q.id + 1); if (!guide) nVoulu = k; else nVoulu = Math.max(nVoulu, k); }
        for (let h = 0; h < (demoT >= 0 && !guide ? 1 : n); h++) direct1(h, t, dt); if (guide) menerGuide(); chanteurs = 0; for (const e of etats.values()) if (e.chante || e.siffle) chanteurs++;
      }
      if (img > 20) for (let h = 1; h < 4; h++) if (!TT[h]) { sculpter(h, 5); break; }
      if (nVoulu !== n) { n = nVoulu; for (let h = 0; h < n; h++) tete(h); majBoutons(); }
      const db = n - boite; if (Math.abs(db) > .001) { boite += db * Math.min(1, dt * 4); if (Math.abs(n - boite) < .004) boite = n; cadrerScene(); }
      /* qui commande chaque tête : le direct s'il joue, sinon la chaise la plus récente */
      acc = Math.min(acc + dt, .12); const m = LU.son.maintenant(), pas = 1 / 120; let k = 0; while (acc >= pas) { acc -= pas; k++; }
      for (let h = 0; h < 4; h++) {
        const T = TT[h]; if (!T) continue; const la = h < n; T.mont += ((la && T.pret ? 1 : 0) - T.mont) * Math.min(1, dt * (la ? 5 : 3.5)); T.G.visible = T.mont > .02; if (!T.G.visible) continue; const px = placeX(h, n); if (T.mont < .05) T.G.position.x = px; T.G.position.x += (px - T.G.position.x) * Math.min(1, dt * 6); T.G.position.y = -4.9 * (1 - T.mont) * (1 - T.mont) + (la ? Math.sin(Math.min(1, T.mont) * PI) * .18 : 0);
        let e = null; for (let c = 0; c <= 4; c++) { const q = etats.get(c * 4 + h); if (!q) continue; if (c === 0 && direct[h].actif && main) { e = q; break; } const tenu = q.v.some((x) => x !== 0); if ((tenu || t - q.quand < 1200) && (!e || q.quand > e.quand)) e = q; }
        const cible = CIB; if (e) cible.set(e.v); else cible.fill(0); if (e && e.c === 0) for (let i = 0; i < NC; i++) cible[i] = direct[h].v[i];
        for (const q of mimes) if (q.h === h && m >= q.t0 && m < q.t1) cible[q.c] = Math.max(cible[q.c], q.x);
        const F1 = regarde() ? V.visages.find((q) => q.id === h) : null, dort = regarde() && demoT < 0 && (!F1 || F1.etat === 'absent') && t - direct[h].vu > 1600 && !(e && e.c); T.sommeil += ((dort ? 1 : 0) - T.sommeil) * Math.min(1, dt * 3);
        for (let i = 0; i < k; i++) animer(T, h, pas, cible); poserTete(T, h, dt);
        const b = bulles[h], calme = F1 && F1.etat === 'calme' && la, dit = calme ? CALME[h] : dort && la && !F1 && h === 0 ? 'Il y a quelqu’un ?' : ''; if (b.hidden === !!dit) b.hidden = !dit; if (dit) { if (b.textContent !== dit) b.textContent = dit; const [x, y] = aEcran(T.G.position.x, 1.55, .5); b.style.left = x.toFixed(0) + 'px'; b.style.top = Math.max(118, y).toFixed(0) + 'px'; if (calme) b.style.background = 'linear-gradient(90deg,#ffd27a ' + (F1.calibre * 100).toFixed(0) + '%,#fff3da 0)'; else b.style.background = '#fff3da'; }
      }
      for (const q of nues) if (q.t < 1) { q.t += dt * 1.5; if (q.t >= 1) { q.s.visible = false; continue; } const f = 1 - q.t; q.s.position.x += q.v[0] * dt * f; q.s.position.y += q.v[1] * dt; q.s.position.z += q.v[2] * dt * f; q.s.scale.setScalar(q.r * (1 + q.t * 4)); q.s.material.opacity = .7 * f * lis(0, .1, q.t); }
      poussiere.maj(dt); decor.maj(dt, 0, 0); const niv = LU.son.niveau(); rampe.forEach((s, i) => { s.material.opacity = .30 + .25 * Math.min(1, niv) + .03 * Math.sin(temps * 7 + i * 2); }); feuR.intensity = 9 + 5 * Math.min(1, niv);
      if (img % 2 === 0) lum.cle.shadow.needsUpdate = true; if (main) { if (guide) dessinerMedailles(); if (regarde() && (lucarneOuverte || V.visages.some((q) => q.etat === 'calme') || !V.visages.length)) { if (lucarne.hidden) { const pt = ctx.taille().h < 480; lucarne.style.right = pt ? '14px' : '104px'; lucarne.hidden = false; } if (img % 2) dessinerLucarne(); } else if (!lucarne.hidden) lucarne.hidden = true; }
    }
    const CIB = new Float32Array(NC);
    function dessinerLucarne() { const v = V.video; if (!v || v.readyState < 2) return; const a = v.videoWidth / v.videoHeight, L = 148, H = 111; let w = L, hh = L / a; if (hh < H) { hh = H; w = H * a; } gl.save(); gl.translate(L, 0); gl.scale(-1, 1); gl.drawImage(v, (L - w) / 2, (H - hh) / 2, w, hh); gl.restore(); for (const q of V.visages) if (q.cadre && q.etat !== 'absent') { const X = L - ((L - w) / 2 + q.x * w), Y = (H - hh) / 2 + q.y * hh - q.t * w * 1.4; gl.fillStyle = '#ffd27a'; gl.strokeStyle = '#3b1d0c'; gl.lineWidth = 3; gl.font = 'bold 13px Georgia,serif'; gl.textAlign = 'center'; const s = ROLES[q.id].nom; gl.strokeText(s, X, Math.max(26, Y)); gl.fillText(s, X, Math.max(26, Y)); } }
    function dessinerMedailles() {
      const G = guide, b = (LU.son.maintenant() - G.t0) / G.spb, petit = ctx.taille().h < 480; for (let p = 0; p < 4; p++) {
        const c = medailles[p], P = G.parts[p], T = TT[p]; if (!P || !T || p >= n) { c.hidden = true; continue; } c.hidden = false; const [x, y] = aEcran(T.G.position.x, -2.02, .9); c.style.left = x.toFixed(0) + 'px'; c.style.top = Math.min(ctx.taille().h - (petit ? 50 : 72), y).toFixed(0) + 'px'; const e = Math.min(1, cadre.px * ECART / 200) * (petit ? .8 : 1.15); c.style.width = 190 * e + 'px'; c.style.height = 116 * e + 'px';
        const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 380, 232); let i = P.findIndex((s) => b < s.t + s.d); if (i < 0) continue; const s = P[i], avant = b < s.t, suiv = avant ? P[i] : P[i + 1], x1 = fair(s.g, direct[p].v);
        const mot = DIT[s.g]; g.font = 'bold ' + Math.min(40, Math.max(27, 25 / e)).toFixed(0) + 'px Georgia,serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(30,12,5,.92)'; g.fillStyle = '#ffe9c0'; if (s.t - b < 2.5) { const lm = Math.max(134, Math.min(246, g.measureText(mot).width / 2 + 8)); g.strokeText(mot, lm, 212); g.fillText(mot, lm, 212); }
        const bat = 1 - (b - Math.floor(b)), r = 70 * (avant ? .86 : 1 + .05 * bat * bat); if (!avant) { const f = (b - s.t) / s.d; g.save(); g.translate(128, 92); g.shadowColor = x1 > .3 ? '#ffe08a' : 'transparent'; g.shadowBlur = 26; medaillon(g, r, s.g, true); g.restore(); g.lineWidth = 9; g.strokeStyle = 'rgba(30,12,5,.7)'; g.beginPath(); g.arc(128, 92, r + 9, 0, 7); g.stroke(); g.strokeStyle = x1 > .3 ? '#ffe08a' : '#c98a3a'; g.beginPath(); g.arc(128, 92, r + 9, -PI / 2, -PI / 2 + 2 * PI * f); g.stroke(); }
        if (suiv && suiv.t - b < 9) { const d = suiv.t - b, u = lis(1, 0, d), q = 44 + 26 * u; g.save(); g.globalAlpha = avant ? 1 : .55 + .45 * u; g.translate(mel(300, avant ? 128 : 270, u), 92); medaillon(g, avant ? mel(48, 70, u) : q, suiv.g, avant); g.restore(); if (avant && d <= 4 && b < 0) { g.fillStyle = '#ffe9c0'; g.strokeStyle = '#3b1d0c'; g.lineWidth = 9; g.font = 'bold 60px Georgia,serif'; g.textAlign = 'center'; const nb = String(Math.ceil(d)); g.strokeText(nb, 70, 112); g.fillText(nb, 70, 112); } }
      }
    }

    tete(0); cadrerScene(); majBoutons();
    return {
      doigt, jouer, dessiner, demo, taille() { cadrerScene(); },
      etat: () => ({ tetes: nVoulu }), poser(e) { if (e && e.tetes) { nVoulu = born(e.tetes | 0, 1, 4); majBoutons(); } },
      quitter() { finDemo(); arreterGuide(); doigts.clear(); appliquer(); if (V) V.arreter(); lucarneOuverte = false; lucarne.hidden = true; for (const b of bulles) b.hidden = true; for (const e of etats.values()) if (e.c === 0) taire(e); direct.forEach((D) => { D.envoye.fill(0); D.v.fill(0); }); majBoutons(); },
      essai: { TT, direct, etats, camera, lancerGuide, AIRS, get n() { return n; }, get guide() { return guide; }, voir(h, v) { const D = direct[h].doigt; D.fill(0); for (const c in v) D[K[c]] = v[c]; }, tetes(k) { nVoulu = k; } }
    };
  }

  /* la miniature de l'atelier : le Baron, bouche ouverte, chapeau en l'air */
  function maquette(THREE, atelier) {
    const g = new THREE.Group(), B = atelier.matieres, F = atelier.formes, m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const noyer = B.noyer({ fil: 'y', ech: 1.4 }), laiton = B.laiton(), cuir = B.os({ teinte: 0xffb98c, rugosite: .45 }), noir = new THREE.MeshStandardMaterial({ color: 0x120a08, roughness: .7 }), blanc = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: .15 }), rouge = new THREE.MeshStandardMaterial({ color: 0xa81d1a, roughness: .35 });
    m(F.tour([[0, 0], [.27, 0], [.28, .03], [.2, .07], [.15, .12], [.18, .17], [.12, .2], [0, .2]], { seg: 24 }), noyer); m(F.pose(new THREE.SphereGeometry(1, 24, 18), [0, 0, 0], null, [.27, .36, .24]), cuir, 0, .55, 0); m(F.pose(new THREE.TorusGeometry(1, .09, 8, 32), [0, 0, 0], null, [.275, .365, .3]), noyer, 0, .55, 0);
    m(F.pose(new THREE.SphereGeometry(1, 16, 12), [0, 0, 0], null, [.095, .12, .05]), noir, 0, .39, .20); m(F.pose(new THREE.TorusGeometry(1, .22, 8, 24), [0, 0, 0], null, [.10, .125, .12]), rouge, 0, .39, .215); m(F.pave(.12, .03, .03, .008), blanc, 0, .475, .235);
    for (const s of [-1, 1]) { m(new THREE.SphereGeometry(.075, 16, 12), blanc, s * .1, .62, .2); m(new THREE.SphereGeometry(.03, 10, 8), noir, s * .095, .62, .265); m(new THREE.TorusGeometry(.082, .013, 6, 20), laiton, s * .1, .62, .2); const q = m(F.pave(.15, .035, .03, .012), noir, s * .11, .77, .2); q.rotation.z = -s * .25; const o = m(F.tour([[.02, 0], [.03, .07], [.09, .13], [.08, .13], [.015, .02]], { seg: 18 }), laiton, s * .27, .57, 0); o.rotation.z = -s * 1.2; m(F.tube([[0, 0, 0], [s * .08, -.01, .01], [s * .15, .05, -.03]], (t) => .022 * (1 - t) + .003, { seg: 14, tour: 6 }), noir, 0, .515, .235); }
    m(new THREE.SphereGeometry(.045, 12, 10), noyer, 0, .56, .25); const c = m(F.tour([[0, 0], [.27, 0], [.27, .02], [.17, .025], [.16, .2], [.18, .27], [0, .27]], { seg: 28 }), noir, .02, .93, -.02); c.rotation.z = -.16; m(F.tour([[.186, .028], [.180, .085]], { seg: 24 }), rouge, .02, .93, -.02).rotation.z = -.16; const G = new THREE.Group(); g.scale.setScalar(1.12); G.add(g); return G;
  }

  const preparer = [() => A.ciel('scene'), (rendu) => rendu && A.environnement(rendu, 'scene')];
  LU.instruments.push({ preparer, id: 'grimace', nom: 'La Grimace', geste: 'Bouche, sourcils, joues, clins d’œil : ta tête est l’instrument.', capteurs: [], modele: 'formants', creer, maquette });
})();
