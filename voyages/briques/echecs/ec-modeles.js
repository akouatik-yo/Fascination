/* echecs · les modèles : douze pièces, deux nouks, le plateau et son tiroir. Tout en code, couleurs par sommet,
   une seule matière pour toutes les pièces (rugosité, métal, lueur par sommet). Repère : y = pied de la pièce, +X = devant. */
(function (r) {
  'use strict';
  const EC = r.EC = r.EC || {};
  EC.modeles = (T, JX) => {
    const TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z);
    let graine = 7; const al = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    /* matières : [couleur, rugosité, métal, lueur, velours] */
    const mat = (c, ru = .5, me = 0, em = 0, ve = 0) => ({ c: new T.Color(c), ru, me, em, ve });
    const Or = mat('#d9a441', .28, .95), Laiton = mat('#c79a4a', .34, .9), Email = mat('#f6efe0', .16), Creme = mat('#eee0c4', .4), Noir = mat('#1c1620', .4),
      Nuit = mat('#1d2a63', .92, 0, 0, 1), Nuit2 = mat('#2b3a80', .9, 0, 0, 1), Bordeaux = mat('#7c1f2e', .88, 0, 0, 1), Laine = mat('#f1e4cc', .95, 0, 0, .7),
      Bois = mat('#5a2a17', .32), Bois2 = mat('#8a4a22', .36), Rouge = mat('#c4282c', .45), Jaune = mat('#ffa400', .22, 0, .3), Pain = mat('#d99a45', .8), Croute = mat('#8c4a1c', .75),
      Page = mat('#f3e6c3', .8), Lampe = mat('#ffbe55', .7, 0, .62), Peau = mat('#3a2a2a', .85, 0, 0, .5);
    function moule() {
      const P = [], N = [], C = [], M = []; const v = V(), n = V(), nm = new T.Matrix3();
      const o = {
        /* ajouter une géométrie three avec une matière, placée (pos, rot, ech) ; teinte : variation de couleur par sommet */
        add(g, m, pos = [0, 0, 0], rot = [0, 0, 0], ech = [1, 1, 1], teinte = 0) {
          const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, nn = q.attributes.normal;
          const X = new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(...(typeof ech === 'number' ? [ech, ech, ech] : ech))); nm.getNormalMatrix(X);
          const k = 1 + (al() - .5) * teinte;
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(X); n.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(m.c.r * k, m.c.g * k, m.c.b * k); M.push(m.ru, m.me, m.em, m.ve); }
          return o;
        },
        tri(a, b, c, m, k = 1) { n.subVectors(b, a).cross(v.subVectors(c, a)).normalize(); for (const p of [a, b, c]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(m.c.r * k, m.c.g * k, m.c.b * k); M.push(m.ru, m.me, m.em, m.ve); } return o; },
        n: () => P.length / 3,
        ombrer(de, f) { for (let i = de * 3; i < P.length; i += 3) { const k = f(P[i + 1]); C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; } return o; },
        geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(M, 4)); g.computeBoundingSphere(); return g; }
      };
      return o;
    }
    const sph = (r, a = 16, b = 12, t0 = 0, tl = Math.PI) => new T.SphereGeometry(r, a, b, 0, TAU, t0, tl);
    const cyl = (a, b, h, s = 20, ouvert = false) => new T.CylinderGeometry(a, b, h, s, 1, ouvert);
    const cone = (r, h, s = 12) => new T.ConeGeometry(r, h, s);
    const tore = (r, t, a = 24, b = 6, arc = TAU) => new T.TorusGeometry(r, t, b, a, arc);
    const tour = (pts, s = 24) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), s);
    const tube = (pts, r, s = 16, k = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), s, r, k, false);
    /* boîte aux arêtes douces (superellipsoïde) */
    const douce = (w, h, d, e = .25, a = 24, b = 16) => { const g = sph(1, a, b), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (q) => Math.sign(q) * Math.pow(Math.abs(q), e); p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); } g.computeVertexNormals(); return g; };
    const pompon = (m, pos, o, long = .016) => { o.add(sph(.0036, 8, 6), Or, pos); o.add(cone(.0055, long, 10), m, [pos[0], pos[1] - long / 2 - .002, pos[2]]); };
    const couronne = (o, y, ray, pos = [0, 0]) => { const [x, z] = pos; o.add(cyl(ray, ray * .92, .008, 16), Or, [x, y, z]); o.add(sph(ray * .85, 14, 8, 0, Math.PI / 2), Bordeaux, [x, y + .003, z]); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; o.add(tube([[x + Math.cos(a) * ray, y + .003, z + Math.sin(a) * ray], [x + Math.cos(a) * ray * .8, y + .017, z + Math.sin(a) * ray * .8], [x, y + .018, z]], .0016, 8, 4), Or); o.add(sph(.0026, 6, 5), Or, [x + Math.cos(a) * ray, y + .009, z + Math.sin(a) * ray]); } o.add(sph(.0042, 8, 6), Or, [x, y + .022, z]); };
    const soucoupe = (o) => o.add(tour([[0, 0], [.027, 0], [.029, .003], [.027, .006], [.012, .008], [0, .008]], 24), Bois).add(tore(.0275, .0012, 24, 4), Or, [0, .0035, 0], [Math.PI / 2, 0, 0]);

    /* une plume : un ruban fuselé le long d'une courbe, légèrement creusé, avec sa nervure */
    const plume = (o, pts, large, m, k = 1, nervure) => { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), N = 12, L = [];
      for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPoint(u), t = c.getTangent(u), cote = V(0, 0, 1).addScaledVector(t, -t.z).normalize(), dos = t.clone().cross(cote).normalize(), w = large * Math.pow(Math.sin(Math.PI * (u * .92 + .04)), .7);
        L.push([p.clone().addScaledVector(cote, w).addScaledVector(dos, w * .35), p.clone(), p.clone().addScaledVector(cote, -w).addScaledVector(dos, w * .35)]); }
      for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) { const a = L[i][s], b = L[i][s + 1], d = L[i + 1][s + 1], e = L[i + 1][s], q = k * (s ? .9 : 1.04); o.tri(a, b, d, m, q); o.tri(a, d, e, m, q); }
      if (nervure) o.add(tube(pts, .0007, 12, 4), nervure);
    };
    /* un rameau doré : de petites feuilles couchées le long d'un cercle de porcelaine */
    const rameau = (o, y, ray, n, x = 0, z = 0) => { for (let i = 0; i < n; i++) { const a = i * TAU / n; for (const [da, dy, pen] of [[-.16, -.0018, .6], [0, 0, 0], [.16, .0018, -.6]]) { const b = a + da * (.022 / Math.max(.012, ray)); o.add(sph(.0021, 6, 4), Or, [x + Math.cos(b) * ray, y + dy, z + Math.sin(b) * ray], [0, -b, pen], [.35, .55, 1.5]); } } };
    const F = {};
    /* ── le Réveil ── */
    F.K = () => { const o = moule(), p = moule();
      for (const s of [-1, 1]) { o.add(cyl(.0028, .0028, .022, 8), Or, [s * .02, .01, 0], [0, 0, s * .5]); o.add(sph(.0048, 10, 8), Or, [s * .026, .0048, .002]); }
      o.add(cyl(.036, .036, .024, 36), Laiton, [0, .05, 0], [Math.PI / 2, 0, 0]).add(tore(.033, .0042, 36, 8), Or, [0, .05, .012]).add(tore(.033, .0042, 36, 8), Or, [0, .05, -.012]);
      o.add(cyl(.0305, .0305, .002, 36), Email, [0, .05, .0128], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; o.add(sph(i % 3 ? .0011 : .0019, 6, 4), Noir, [Math.sin(a) * .025, .05 + Math.cos(a) * .025, .014]); }
      o.add(douce(.0032, .018, .0015), Noir, [-.007, .054, .0145], [0, 0, 1.05]).add(douce(.0024, .024, .0015), Noir, [.0055, .06, .0148], [0, 0, -.5]).add(sph(.0026, 8, 6), Or, [0, .05, .0148]);
      for (const s of [-1, 1]) { p.add(sph(.0165, 18, 8, 0, Math.PI / 2), Or, [s * .022, .083, 0], [0, 0, -s * .5]); p.add(sph(.0032, 8, 6), Or, [s * .031, .1, 0]); p.add(cyl(.002, .002, .01, 6), Laiton, [s * .021, .082, 0], [0, 0, -s * .5]); }
      p.add(tube([[-.022, .096, 0], [0, .11, 0], [.022, .096, 0]], .0018, 12, 5), Laiton);
      couronne(p, .112, .012);
      return { corps: o, part: p, h: .14, regard: 0 }; };
    F.Q = () => { const o = moule(), p = moule();
      o.add(tour([[0, 0], [.027, 0], [.029, .004], [.022, .008], [.016, .014], [.018, .016]], 32), Or);
      const g = tour([[.016, .015], [.026, .028], [.028, .044], [.022, .064], [.0165, .08], [.019, .094]], 48), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + .045 * Math.abs(Math.sin(a * 7)); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); o.add(g, Email);
      o.add(tore(.0195, .002, 28, 6), Or, [0, .094, 0], [Math.PI / 2, 0, 0]).add(tore(.017, .0016, 28, 5), Or, [0, .018, 0], [Math.PI / 2, 0, 0]);
      o.add(tube([[.02, .04, 0], [.037, .052, 0], [.039, .076, 0], [.05, .09, 0]], .0042, 16, 8), Or);
      o.add(tube([[-.018, .086, 0], [-.042, .082, 0], [-.045, .056, 0], [-.026, .038, 0]], .0038, 18, 8), Or);
      rameau(o, .047, .0287, 7); rameau(o, .07, .022, 6);
      p.add(tour([[.019, .095], [.018, .101], [.01, .108], [.005, .11], [0, .11]], 28), Email).add(tore(.016, .0014, 24, 5), Or, [0, .101, 0], [Math.PI / 2, 0, 0]).add(sph(.0062, 10, 8), Or, [0, .115, 0]).add(cone(.003, .012, 8), Or, [0, .125, 0]);
      return { corps: o, part: p, h: .13, regard: 1 }; };
    F.B = () => { const o = moule(); soucoupe(o);
      for (const s of [-1, 1]) { o.add(cyl(.0022, .0022, .02, 6), Or, [.002, .016, s * .008]); for (const a of [-.6, 0, .6]) o.add(cyl(.0015, .001, .012, 5), Or, [.007, .009, s * .008 + a * .006], [0, -a, Math.PI / 2]); }
      o.add(sph(.022, 20, 16), Email, [-.002, .04, 0], [0, 0, .35], [1.15, .95, .9]);
      o.add(sph(.014, 14, 10), Email, [.012, .053, 0], [0, 0, -.5], [.9, 1.5, .85]).add(sph(.0125, 14, 10), Email, [.019, .072, 0]);
      for (const [x, y, rr] of [[.012, .085, .0055], [.019, .088, .0066], [.026, .084, .0052]]) o.add(sph(rr, 10, 8), Rouge, [x, y, 0], [0, 0, 0], [1, 1.15, .5]);
      o.add(cone(.0048, .014, 8), Or, [.035, .071, 0], [0, 0, -Math.PI / 2]).add(sph(.0048, 8, 6), Rouge, [.028, .062, 0], [0, 0, 0], [.7, 1.5, .7]);
      for (const s of [-1, 1]) { o.add(sph(.0017, 6, 5), Noir, [.025, .075, s * .0108]); o.add(sph(.014, 12, 8), Creme, [-.005, .041, s * .017], [0, 0, .25], [1.25, .75, .35]); }
      const Ecru = mat('#e9d6ae', .35), Dore = mat('#d8a94e', .35, .6);
      for (let i = 0; i < 9; i++) { const z = (i - 4) * .0034, k = 1 - Math.abs(i - 4) * .1; plume(o, [[-.017, .044, z * .35], [-.026, .063 + .024 * k, z], [-.041, .07 + .022 * k, z * 1.7], [-.052 - .002 * k, .05 + .02 * k, z * 2.4]], .0058 * k, [Email, Ecru, Creme][i % 3], 1, i % 2 ? Dore : null); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) plume(o, [[.006, .048 - i * .006, s * .02], [-.01, .046 - i * .007, s * .0228], [-.027, .045 - i * .008, s * .016]], .0045, i % 2 ? Ecru : Creme);
      for (let i = 0; i < 9; i++) { const a = (i - 4) * .42; plume(o, [[.016 + Math.cos(a) * .004, .071, Math.sin(a) * .009], [.015 + Math.cos(a) * .012, .056, Math.sin(a) * .015], [.008 + Math.cos(a) * .017, .046, Math.sin(a) * .019]], .0028, Ecru); }
      return { corps: o, h: .095, regard: 1 }; };
    F.N = () => { const o = moule(), p = moule(), Ivoire = mat('#f0e3c6', .2);
      for (const x of [-1, 1]) for (const z of [-1, 1]) o.add(sph(.0055, 10, 8), Or, [x * .022, .0052, z * .013]);
      o.add(douce(.062, .046, .042, .32, 32, 22), Ivoire, [0, .032, 0]).add(douce(.064, .006, .043, .25), Or, [0, .012, 0]);
      for (const z of [-1, 1]) o.add(douce(.044, .004, .0085, .3), Noir, [0, .054, z * .0085]).add(tore(.004, .0012, 10, 4), Or, [0, .03, z * .0215]);
      o.add(douce(.004, .022, .003, .3), Noir, [.031, .032, 0]).add(douce(.009, .006, .014, .5), Or, [.034, .04, 0]);
      const f = new T.Shape(); f.moveTo(-.017, 0); f.lineTo(.017, 0); f.lineTo(.017, .022); f.bezierCurveTo(.03, .038, .006, .047, 0, .037); f.bezierCurveTo(-.006, .047, -.03, .038, -.017, .022); f.closePath();
      const ex = (k) => new T.ExtrudeGeometry(f, { depth: .0066 * k, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 1, curveSegments: 8 });
      p.add(ex(1), Croute, [0, .062, -.0033]).add(ex(1.35), Pain, [0, .065, -.0045], [0, 0, 0], [.82, .82, 1]);
      const h = []; for (let i = 0; i <= 48; i++) h.push([Math.cos(i * .9) * .007, .045 + i * .0004, Math.sin(i * .9) * .007]); p.add(tube(h, .0011, 64, 4), Laiton);
      return { corps: o, part: p, h: .11, regard: 1 }; };
    const tasse = (o, y, a, x = 0) => { o.add(tour([[0, 0], [.012, 0], [.0135, .003], [.021, .017], [.022, .022], [.0205, .022], [.018, .014], [0, .008]], 24), Email, [x, y, 0]); o.add(tore(.0217, .0013, 24, 5), Or, [x, y + .0218, 0], [Math.PI / 2, 0, 0]); o.add(tore(.018, .0009, 24, 4), Or, [x, y + .012, 0], [Math.PI / 2, 0, 0]); o.add(tore(.0085, .0023, 14, 6), Email, [x + Math.cos(a) * .024, y + .012, Math.sin(a) * .024], [0, -a, 0]); rameau(o, y + .0085, .0172, 5, x, 0); };
    F.R = () => { const o = moule(), p = moule();
      o.add(tour([[0, 0], [.018, 0], [.02, .003], [.031, .008], [.031, .01], [.012, .01], [0, .01]], 28), Email).add(tore(.031, .0013, 28, 5), Or, [0, .0095, 0], [Math.PI / 2, 0, 0]); rameau(o, .0062, .0262, 8);
      tasse(o, .01, .4, .001); tasse(o, .032, 2.5, -.002); tasse(o, .054, -1.2, .002); tasse(p, .076, 1.6, -.002);
      return { corps: o, part: p, h: .1, regard: 1 }; };
    F.P = () => { const o = moule(), p = moule(), Coquille = mat('#fffaf0', .48), Blanc = mat('#fffdf6', .3);
      o.add(tour([[0, 0], [.021, 0], [.022, .003], [.009, .008], [.007, .016], [.011, .02], [.019, .027], [.022, .037], [.019, .037], [.014, .026], [0, .024]], 24), Email);
      for (const [rr, y] of [[.021, .003], [.0221, .037], [.009, .016]]) o.add(tore(rr, .0013, 24, 5), Or, [0, y, 0], [Math.PI / 2, 0, 0]);
      rameau(o, .031, .0208, 6); rameau(o, .0045, .0165, 5);
      const g = tour([[0, .025], [.012, .027], [.0185, .035], [.0205, .045], [.0196, .054], [.018, .061]], 32), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) if (q.getY(i) > .0605) { const a = Math.round((Math.atan2(q.getZ(i), q.getX(i)) + Math.PI) / TAU * 32); q.setY(i, [.066, .061, .058, .062][a % 4]); }
      g.computeVertexNormals(); p.add(g, Coquille).add(tour([[.0179, .0575], [.012, .059], [0, .0592]], 32), Blanc).add(sph(.0118, 18, 10, 0, Math.PI / 2), Jaune, [0, .0588, 0], [0, 0, 0], [1, .92, 1]).add(sph(.0022, 8, 6), Blanc, [-.004, .0677, .005], [0, 0, 0], [1, .5, 1]);
      return { corps: o, part: p, h: .072, regard: 1 }; };
    /* ── le Sommeil ── */
    F.k = () => { const o = moule(); soucoupe(o);
      const g = tour([[0, .008], [.015, .009], [.0245, .014], [.028, .024], [.0265, .04], [.0245, .055], [.0265, .07], [.028, .086], [.0245, .096], [.015, .101], [0, .102]], 48), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), y = q.getY(i), bout = Math.max(0, Math.abs(y - .055) - .022) / .025, k = 1 + .09 * Math.min(1, bout) * (Math.abs(Math.sin(a * 6)) - .5); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); }
      g.computeVertexNormals(); o.add(g, Nuit);
      for (const y of [.024, .086]) { o.add(tore(.0282, .0024, 32, 6), Or, [0, y, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 24; i++) o.add(sph(.0014, 5, 4), Or, [Math.cos(i * TAU / 24) * .0302, y, Math.sin(i * TAU / 24) * .0302]); }
      for (const z of [-1, 1]) { const gl = (x, y) => { o.add(tube([[0, .087, z * .029], [x * .7, (y + .087) / 2, z * .034], [x, y, z * .033]], .0012, 8, 4), Or); o.add(sph(.0048, 10, 8), Or, [x, y, z * .033]); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; o.add(tube([[x, y - .002, z * .033], [x + Math.cos(a) * .0048, y - .012, z * .033 + Math.sin(a) * .0048], [x + Math.cos(a) * .0058, y - .023, z * .033 + Math.sin(a) * .0058]], .0008, 5, 3), Or); } }; gl(.01, .062); gl(-.009, .052); }
      for (const s of [-1, 1]) for (const z of [-1, 1]) o.add(sph(.0016, 5, 4), Noir, [s * .019, .066, z * .019], [0, 0, 0], [1.9, .5, 1.9]);
      couronne(o, .106, .0165);
      return { corps: o, h: .13, regard: 1 }; };
    F.q = () => { const o = moule(), p = moule();
      o.add(tour([[0, 0], [.028, 0], [.03, .005], [.022, .01], [.01, .014], [0, .014]], 28), Bois).add(tore(.0292, .0013, 28, 5), Or, [0, .006, 0], [Math.PI / 2, 0, 0]);
      o.add(tour([[.008, .012], [.0045, .018], [.009, .028], [.0035, .036], [.006, .05], [.0032, .056], [.0032, .084]], 16), Laiton).add(sph(.006, 10, 8), Or, [0, .04, 0]);
      const g = tour([[.04, .07], [.034, .082], [.024, .096], [.02, .106], [.017, .11]], 48), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + .05 * Math.cos(a * 16); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); p.add(g, Lampe);
      p.add(tore(.0405, .0016, 36, 5), Or, [0, .07, 0], [Math.PI / 2, 0, 0]).add(tore(.017, .0018, 24, 5), Or, [0, .11, 0], [Math.PI / 2, 0, 0]).add(sph(.0045, 8, 6), Or, [0, .117, 0]);
      for (let i = 0; i < 40; i++) { const a = i * TAU / 40; p.add(cyl(.0009, .0011, .012, 4), Or, [Math.cos(a) * .0405, .064, Math.sin(a) * .0405]); }
      return { corps: o, part: p, h: .122, regard: 0 }; };
    F.b = () => { const o = moule(), p = moule(); soucoupe(o);
      o.add(tube([[-.016, .006, 0], [-.019, .06, 0], [-.008, .092, 0], [.012, .092, 0], [.017, .078, 0]], .0028, 30, 6), Laiton).add(sph(.0042, 8, 6), Or, [-.016, .01, 0]);
      p.add(tour([[.026, .03], [.0245, .036], [.019, .045], [.016, .06], [.011, .07], [.004, .075], [0, .076]], 28), Or, [.017, 0, 0]).add(tore(.0258, .0024, 28, 6), Laiton, [.017, .031, 0], [Math.PI / 2, 0, 0]).add(tore(.0172, .0012, 24, 4), Laiton, [.017, .052, 0], [Math.PI / 2, 0, 0]).add(sph(.0048, 8, 6), Or, [.017, .079, 0]);
      return { corps: o, part: p, h: .095, regard: 1 }; };
    F.n = () => { const o = moule(); soucoupe(o);
      for (const [x, z, rr] of [[0, 0, .016], [.016, .004, .011], [-.015, -.004, .012], [.002, .014, .01], [.003, -.014, .01]]) o.add(sph(rr, 14, 10), Nuit2, [x, .014, z], [0, 0, 0], [1, .65, 1]);
      o.add(cyl(.0025, .002, .03, 6), Peau, [-.012, .034, .006], [0, 0, .45]).add(cyl(.0025, .002, .03, 6), Peau, [-.012, .034, -.006], [0, 0, .25]);
      for (const z of [-1, 1]) o.add(tube([[.012, .052, z * .008], [.028, .05, z * .01], [.032, .034, z * .01]], .0026, 10, 5), Peau);
      o.add(sph(.019, 16, 12), Laine, [-.002, .06, 0], [0, 0, .25], [1.35, 1, .95]);
      for (let i = 0; i < 170; i++) { const y = 1 - 2 * (i + .5) / 170, q = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * q * .027, y * .019, Math.sin(a) * q * .019).applyAxisAngle(V(0, 0, 1), .25); o.add(sph(.0042 + al() * .0012, 7, 5), Laine, [-.002 + d.x * 1.05, .06 + d.y * 1.05, d.z * 1.05], [0, 0, 0], 1, .18); }
      o.add(sph(.011, 14, 10), Peau, [.028, .078, 0], [0, 0, -.5], [.95, 1.25, .9]);
      for (const z of [-1, 1]) { o.add(sph(.0062, 8, 6), Peau, [.022, .084, z * .013], [z * .7, 0, 0], [.55, .35, 1.4]); o.add(sph(.0017, 6, 4), Email, [.0355, .082, z * .0062]); o.add(sph(.0009, 5, 4), Noir, [.037, .082, z * .0064]); }
      for (const [x, z] of [[.022, 0], [.018, .006], [.018, -.006]]) o.add(sph(.0055, 7, 5), Laine, [x, .091, z]);
      o.add(sph(.008, 8, 6), Laine, [-.035, .062, 0]);
      return { corps: o, h: .1, regard: 1 }; };
    F.r = () => { const o = moule(), p = moule(); let y = 0;
      const livre = (q, w, h, d, c, a) => { q.add(douce(w - .004, h - .005, d - .004, .15, 16, 8), Page, [.001, y + h / 2, 0], [0, a, 0]); for (const s of [0, 1]) q.add(douce(w, .0036, d, .18, 16, 8), c, [0, y + .002 + s * (h - .004), 0], [0, a, 0]); q.add(douce(.006, h, d, .3, 10, 10), c, [-(w / 2 - .002) * Math.cos(a), y + h / 2, (w / 2 - .002) * Math.sin(a)], [0, a, 0]); for (const s of [-.28, .28]) q.add(douce(.0066, .0016, d * 1.01, .4, 8, 6), Or, [-(w / 2 - .002) * Math.cos(a), y + h / 2 + s * h, (w / 2 - .002) * Math.sin(a)], [0, a, 0]); y += h; };
      livre(o, .058, .022, .048, Nuit, .08); livre(o, .052, .018, .044, Bordeaux, -.2); livre(o, .055, .019, .04, mat('#5c2a1a', .7), .22); livre(o, .046, .015, .038, Nuit2, -.05); livre(p, .044, .017, .036, Nuit, .3);
      return { corps: o, part: p, h: .095, regard: 1 }; };
    F.p = () => { const o = moule();
      o.add(douce(.07, .012, .042, .6, 24, 10), mat('#0f1638', .7), [0, .006, 0]).add(tore(.0205, .0011, 32, 4), Or, [0, .011, 0], [Math.PI / 2, 0, 0], [1.66, 1, 1]);
      o.add(sph(.021, 22, 12, 0, Math.PI / 2), Nuit, [.008, .01, 0], [0, 0, 0], [1.3, 1.25, .98]);
      o.add(douce(.032, .018, .04, .7, 16, 10), Nuit, [-.018, .015, 0]).add(tore(.0215, .0013, 32, 4), Or, [0, .0035, 0], [Math.PI / 2, 0, 0], [1.66, 1, 1]);
      for (let i = 0; i < 20; i++) { const a = i * TAU / 20; o.add(sph(.0068, 7, 5), Laine, [-.013 + Math.cos(a) * .0165, .027 + Math.cos(a) * .007, Math.sin(a) * .0152], [0, 0, 0], 1, .12); }
      o.add(sph(.0125, 10, 6), Peau, [-.013, .018, 0], [0, 0, 0], [1.2, .4, 1]);
      o.add(tube([[.002, .036, 0], [.012, .038, 0], [.021, .036, 0]], .0012, 8, 4), Or).add(sph(.0052, 10, 8), Or, [.022, .036, 0]); for (let i = -4; i <= 4; i++) o.add(tube([[.024, .036, 0], [.031, .031 - Math.abs(i) * .0003, i * .0019], [.036, .021, i * .0027]], .0009, 6, 3), Or);
      for (const s of [-1, 1]) o.add(tube([[-.006, .03, s * .018], [.012, .026, s * .0195], [.03, .012, s * .01]], .0008, 10, 4), Or);
      return { corps: o, h: .042, regard: 1 }; };

    /* ── les nouks : une boule laineuse, mille brins, ni yeux ni bouche ── */
    const nouk = (a, b, houppe) => { const o = moule(), A = mat(a, .96, 0, 0, .38), B = mat(b, .96, 0, 0, .38), Sombre = mat('#' + A.c.clone().multiplyScalar(.6).getHexString(), .96), R = .0295, H = .031;
      /* une goutte de laine : large et posée en bas, qui s'étire vers une mèche */
      const forme = (d) => { const h = Math.max(0, d.y), serre = 1 - .3 * h * h, pli = 1 - .07 * Math.exp(-Math.pow((d.y + .12) * 5, 2)) ; return V(d.x * R * serre * pli + h * h * h * .004, d.y < 0 ? H * .78 + d.y * H * .78 : H * .78 + H * (d.y + .34 * h * h * h * h), d.z * R * serre * pli); };
      /* la lumière est peinte dans la laine : le dessus doré, le dessous dans l'ombre */
      const clair = (p) => { const y = Math.min(1, p.y / .066), c = .5 + .5 * Math.max(-1, Math.min(1, (-p.x * .2 + p.z * .35) / R)); return .3 + .95 * y * y * (3 - 2 * y) + .18 * c; };
      const g = sph(1, 28, 22), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const p = forme(V(q.getX(i), q.getY(i), q.getZ(i)).normalize()); q.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals(); const avant = o.n(); o.add(g, Sombre); o.ombrer(avant, (y) => .35 + 1.1 * Math.min(1, y / .06));
      for (let i = 0; i < 1300; i++) { const y = 1 - 2 * (i + .5) / 1300, s = Math.sqrt(1 - y * y), t = i * 2.39996, d = V(Math.cos(t) * s, y, Math.sin(t) * s), p = forme(d); if (p.y < .004) continue;
        const n = p.clone().sub(V(0, H * .8, 0)).normalize(), u = V(-d.z, 0, d.x).normalize(), w = n.clone().cross(u), L = .004 + al() * .0048, bout = p.clone().addScaledVector(n, L * .75).addScaledVector(u, (al() - .5) * L * 1.7).addScaledVector(w, (al() - .5) * L * 1.7);
        const m = al() < .3 ? B : A, k = clair(p) * (.78 + al() * .5); o.tri(p.clone().addScaledVector(u, .00145), p.clone().addScaledVector(u, -.00145), bout, m, k); o.tri(p.clone().addScaledVector(u, -.00145), p.clone().addScaledVector(u, .00145), bout, m, k * .93); }
      for (let i = 0; i < 14; i++) { const s = V(.003 + (al() - .5) * .004, H * 2.1, (al() - .5) * .004), e = V(s.x + (houppe ? .012 : -.002) + (al() - .5) * .014, s.y + .006 + al() * .011, (al() - .5) * .016); o.tri(s.clone().add(V(-.0016, -.004, 0)), s.clone().add(V(.0016, -.004, 0)), e, i % 2 ? A : B, 1.15 + al() * .3); }
      return { corps: o, h: .066, regard: 1 }; };
    F.W = () => nouk('#ee8f78', '#ffe2bc', true);
    F.S = () => nouk('#2d55a6', '#63cfc8', false);

    /* la matière commune */
    const matiere = (() => {
      const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide });
      m.onBeforeCompile = (s) => {
        s.vertexShader = 'attribute vec4 aM;varying vec4 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;');
        s.fragmentShader = 'varying vec4 vM;\n' + s.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vM.z;{float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);totalEmissiveRadiance+=(diffuseColor.rgb*1.3+vec3(.02,.015,.03))*fr*vM.w*.55;}');
      };
      m.userData.jx = 1; return JX.cachable(m);
    })();

    const cache = {};
    const modele = (t) => { if (!cache[t]) { graine = 11 + t.charCodeAt(0); const f = F[t](); cache[t] = { corps: f.corps.geo(), part: f.part ? f.part.geo() : null, h: f.h, regard: f.regard }; } return cache[t]; };

    /* ── le plateau en marqueterie et sa boîte à tiroir ── */
    const bois = (x, y, w, h, base, sens, c) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = base; c.fillRect(x, y, w, h);
      for (let i = 0; i < 46; i++) { c.strokeStyle = al() < .5 ? `rgba(60,20,5,${.05 + al() * .12})` : `rgba(255,220,170,${.03 + al() * .08})`; c.lineWidth = .6 + al() * 2.6; const k = al(), a = al() * 5; c.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, v = k + Math.sin(u * 5 + a) * .035; const px = sens ? x + v * w : x + u * w, py = sens ? y + u * h : y + v * h; j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); } c.restore(); };
    const texture = () => { graine = 99; const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'), B = 48, K = (n - 2 * B) / 8;
      bois(0, 0, n, n, '#451d12', 0, c);
      for (let f = 0; f < 8; f++) for (let g = 0; g < 8; g++) { /* colonne g = rang (X), ligne f = colonne (Z) */ const x = B + g * K, y = B + f * K; bois(x, y, K + .5, K + .5, (f + g) % 2 ? '#dcac6a' : '#5c2818', (f + g) % 2, c); c.strokeStyle = 'rgba(40,10,0,.35)'; c.lineWidth = 1.5; c.strokeRect(x, y, K, K); }
      c.strokeStyle = '#e8bb62'; c.lineWidth = 7; c.strokeRect(B - 9, B - 9, n - 2 * B + 18, n - 2 * B + 18); c.lineWidth = 2.5; c.strokeRect(16, 16, n - 32, n - 32);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(n / 2, n / 2); c.rotate(i * Math.PI / 2); c.fillStyle = '#e8bb62'; for (let k = -3; k <= 3; k++) { c.beginPath(); c.arc(k * 110, n / 2 - 28, k ? 3.5 : 7, 0, TAU); c.fill(); } c.restore(); }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const COTE = .7, EP = .045;
    const plateau = (avecTable) => {
      const g = new T.Group(), faire = (m) => { const q = new T.Mesh(m.geo(), matiere); g.add(q); return q; };
      const dessus = new T.Mesh(new T.PlaneGeometry(COTE, COTE), new T.MeshStandardMaterial({ map: texture(), roughness: .3, metalness: .05 })); dessus.rotation.x = -Math.PI / 2; g.add(dessus);
      const o = moule(), c = COTE / 2;
      for (const s of [-1, 1]) { o.add(douce(.016, EP, COTE + .016, .15), Bois, [s * c, -EP / 2 - .001, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [s * (c + .002), -.002, 0], [Math.PI / 2, 0, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [0, -.002, s * (c + .002)], [0, 0, Math.PI / 2]); for (const t of [-1, 1]) o.add(sph(.014, 12, 8), Or, [s * c, -.006, t * c], [0, 0, 0], [1, .75, 1]); }
      o.add(douce(COTE, EP, .016, .15), Bois, [0, -EP / 2 - .001, -c]);
      for (const s of [-1, 1]) o.add(douce(.13, EP, .016, .15), Bois, [s * (c - .065), -EP / 2 - .001, c]);
      faire(o);
      if (avecTable) { const t = moule(); t.add(tore(.545, .0022, 96, 5), Or, [0, -EP - .001, 0], [Math.PI / 2, 0, 0]); t.add(tour([[0, -EP - .002], [.6, -EP - .002], [.62, -EP - .008], [.61, -EP - .02], [.58, -EP - .026], [.58, -EP - .07], [.53, -EP - .09], [0, -EP - .09]], 72), mat('#3a170e', .2)).add(tore(.612, .004, 96, 6), Laiton, [0, -EP - .018, 0], [Math.PI / 2, 0, 0]).add(cyl(.06, .1, .5, 24), Bois, [0, -EP - .34, 0]); faire(t);
        const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'); graine = 31; bois(0, 0, n, n, '#4d2214', 0, c);
        const gr = c.createRadialGradient(n / 2, n / 2, n * .18, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,170,80,.16)'); gr.addColorStop(.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = gr; c.fillRect(0, 0, n, n);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const dessusT = new T.Mesh(new T.CircleGeometry(.6, 72), new T.MeshStandardMaterial({ map: tx, roughness: .34, metalness: .05 })); dessusT.rotation.x = -Math.PI / 2; dessusT.position.y = -EP - .0015; g.add(dessusT);
        const b = moule(), y0 = -EP, Cire = mat('#ffe9bd', .5, 0, .22), Feu = mat('#ffb347', .6, 0, 1.6), Coeur = mat('#fff3c0', .6, 0, 2), Vert = mat('#4f6b3a', .7), Fleur = mat('#fff4dc', .7, 0, .15), Dentelle = mat('#f0e2c6', .9);
        const bx = -.545, bz = -.21;
        b.add(tour([[0, 0], [.055, 0], [.062, .006], [.058, .012], [.05, .008], [.034, .008], [0, .01]], 32), Laiton, [bx, y0, bz]).add(tour([[0, .008], [.03, .008], [.029, .1], [.026, .108], [.012, .1], [0, .101]], 28), Cire, [bx, y0, bz]);
        for (const [a, l] of [[.4, .035], [2.3, .02], [4.4, .048]]) b.add(sph(.005, 8, 6), Cire, [bx + Math.cos(a) * .029, y0 + .102 - l / 2, bz + Math.sin(a) * .029], [0, 0, 0], [1, l / .009, 1]);
        b.add(cyl(.0012, .0012, .012, 6), Noir, [bx, y0 + .106, bz]).add(tour([[0, 0], [.008, .007], [.0085, .014], [.005, .026], [0, .04]], 14), Feu, [bx, y0 + .11, bz]).add(tour([[0, 0], [.004, .006], [.003, .013], [0, .022]], 10), Coeur, [bx, y0 + .114, bz + .0062]);
        const vx = .552, vz = -.22;
        for (let i = 0; i < 40; i++) { const a = i * TAU / 40; b.add(tore(.011, .0016, 14, 4), Dentelle, [vx + Math.cos(a) * .06, y0 + .001, vz + Math.sin(a) * .06], [Math.PI / 2, 0, 0]); }
        for (const rr of [.051, .038]) b.add(tore(rr, .0022, 40, 4), Dentelle, [vx, y0 + .001, vz], [Math.PI / 2, 0, 0]);
        b.add(tour([[0, 0], [.03, 0], [.032, .006], [.022, .014], [.044, .04], [.046, .058], [.028, .082], [.022, .092], [.03, .104], [.026, .104], [.02, .094]], 32), Laiton, [vx, y0, vz]);
        graine = 5; for (let i = 0; i < 15; i++) { const a = i * 2.39996, d = .012 + .05 * Math.sqrt(i / 15), x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d, y = y0 + .19 - d * .8 + al() * .02;
          b.add(tube([[vx, y0 + .09, vz], [(vx + x) / 2, y - .03, (vz + z) / 2], [x, y, z]], .0012, 10, 4), Vert);
          for (let k = 0; k < 7; k++) { const q = k * TAU / 6, e = k === 6 ? 0 : .007; b.add(sph(k === 6 ? .003 : .0046, 7, 5), k === 6 ? Or : Fleur, [x + Math.cos(q) * e, y + (k === 6 ? .003 : 0), z + Math.sin(q) * e], [0, 0, 0], [1, .6, 1]); }
          if (i % 2) plume(b, [[vx, y0 + .1, vz], [(vx + x) / 2 + .012, y - .045, (vz + z) / 2], [x * 1.01 - vx * .01, y - .03, z]], .006, Vert); }
        faire(b); }
      /* le tiroir : façade, bouton, caisse */
      const d = moule(), L = .43;
      d.add(douce(L, EP - .006, .016, .15), Bois2, [0, -EP / 2 - .001, c]).add(sph(.0095, 12, 10), Or, [0, -EP / 2, c + .012]).add(tore(.015, .0018, 20, 5), Or, [0, -EP / 2, c + .009]);
      for (const s of [-1, 1]) d.add(douce(.008, EP - .014, .14, .2), Bois2, [s * (L / 2 - .006), -EP / 2 - .003, c - .07]);
      d.add(douce(L - .01, .004, .14, .2), Bordeaux, [0, -EP + .007, c - .07]);
      const tiroir = faire(d);
      return { groupe: g, tiroir, COTE, EP };
    };
    return { modele, matiere, plateau, moule, mats: { Or, Email, Bordeaux } };
  };
})(typeof self !== 'undefined' ? self : globalThis);
