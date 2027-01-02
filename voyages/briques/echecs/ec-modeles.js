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
    const Or = mat('#d9a441', .28, .95), Laiton = mat('#c79a4a', .34, .9), Email = mat('#f3ecde', .07), Creme = mat('#ecdcbc', .22), Noir = mat('#1c1620', .4),
      Nuit = mat('#182456', .95, 0, 0, 1), Nuit2 = mat('#27367a', .93, 0, 0, 1), Bordeaux = mat('#6a1a2c', .93, 0, 0, 1), Laine = mat('#f1e4cc', .95, 0, 0, .7),
      Bois = mat('#351a11', .22), Bois2 = mat('#4a2515', .24), Rouge = mat('#c4282c', .45), Jaune = mat('#ffa400', .22, 0, .3), Pain = mat('#e8ae52', .8, 0, .1), Croute = mat('#8c4a1c', .75),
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
        point(p, q, c, m) { P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); C.push(c.r, c.g, c.b); M.push(m.ru, m.me, m.em, m.ve); return o; },
        /* repeindre ce qui vient d'être ajouté : f(x, y, z) rend un facteur de couleur, ou [facteur, lueur] */
        peindre(de, f) { for (let i = de * 3, j = de; i < P.length; i += 3, j++) { let k = f(P[i], P[i + 1], P[i + 2]); if (k.length) { M[j * 4 + 2] = k[1]; k = k[0]; } C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; } return o; },
        geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('aM', new T.Float32BufferAttribute(M, 4)); g.computeBoundingSphere(); return g; }
      };
      return o;
    }
    const sph = (r, a = 14, b = 10, t0 = 0, tl = Math.PI) => new T.SphereGeometry(r, a, b, 0, TAU, t0, tl);
    const cyl = (a, b, h, s = 20, ouvert = false) => new T.CylinderGeometry(a, b, h, s, 1, ouvert);
    const cone = (r, h, s = 12) => new T.ConeGeometry(r, h, s);
    const tore = (r, t, a = 24, b = 6, arc = TAU) => new T.TorusGeometry(r, t, b, a, arc);
    const tour = (pts, s = 24) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), s);
    const tube = (pts, r, s = 14, k = 5) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), s, r, k, false);
    /* boîte aux arêtes douces (superellipsoïde) */
    const douce = (w, h, d, e = .25, a = 24, b = 16) => { const g = sph(1, a, b), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (q) => Math.sign(q) * Math.pow(Math.abs(q), e); p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2); } g.computeVertexNormals(); return g; };
    const pompon = (m, pos, o, long = .016) => { o.add(sph(.0036, 8, 6), Or, pos); o.add(cone(.0055, long, 10), m, [pos[0], pos[1] - long / 2 - .002, pos[2]]); };
    const couronne = (o, y, ray, pos = [0, 0]) => { const [x, z] = pos; o.add(cyl(ray, ray * .92, .008, 16), Or, [x, y, z]); o.add(sph(ray * .85, 14, 8, 0, Math.PI / 2), Bordeaux, [x, y + .003, z]); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; o.add(tube([[x + Math.cos(a) * ray, y + .003, z + Math.sin(a) * ray], [x + Math.cos(a) * ray * .8, y + .017, z + Math.sin(a) * ray * .8], [x, y + .018, z]], .0016, 8, 4), Or); o.add(sph(.0026, 6, 5), Or, [x + Math.cos(a) * ray, y + .009, z + Math.sin(a) * ray]); } o.add(sph(.0042, 8, 6), Or, [x, y + .022, z]); o.add(tore(ray, .0016, 28, 6), Or, [x, y - .004, z], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = (i + .5) * TAU / 6; o.add(cone(.0032, .012, 8), Or, [x + Math.cos(a) * ray, y + .009, z + Math.sin(a) * ray]).add(sph(.0018, 6, 5), Email, [x + Math.cos(a) * ray, y + .016, z + Math.sin(a) * ray]); } };
    const soucoupe = (o) => o.add(tour([[0, 0], [.027, 0], [.029, .003], [.027, .006], [.012, .008], [0, .008]], 24), Bois).add(tore(.0275, .0012, 24, 4), Or, [0, .0035, 0], [Math.PI / 2, 0, 0]);

    /* une plume : une mèche fuselée et un peu aplatie le long d'une courbe, avec sa nervure */
    const plume = (o, pts, large, m, k = 1, nervure) => { const N = 14, R6 = 7, c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), g = new T.TubeGeometry(c, N, large, R6, false), q = g.attributes.position, v = V(0, 0, 0);
      for (let i = 0; i <= N; i++) { const u = i / N, p = c.getPointAt(u), w = Math.pow(Math.sin(Math.PI * (u * .84 + .08)), .8) * (1 - .35 * u) + .06;
        for (let j = 0; j <= R6; j++) { const t = i * (R6 + 1) + j; v.fromBufferAttribute(q, t).sub(p); v.z *= .6; v.multiplyScalar(w * (1 + .1 * Math.cos(j / R6 * TAU * 5))); v.add(p); q.setXYZ(t, v.x, v.y, v.z); } }
      g.computeVertexNormals(); o.add(g, m, [0, 0, 0], [0, 0, 0], [1, 1, 1], (1 - k) * 2);
      if (nervure) o.add(tube(pts.slice(0, -1).map((p) => [p[0], p[1] + large * .55, p[2]]), .00045, 16, 4), nervure);
    };
    /* un rameau doré peint autour d'une porcelaine : la tige ondule, les feuilles la suivent deux à deux, de petits boutons */
    const rameau = (o, y, ray, n, x = 0, z = 0) => { const pas = n * 8, ou = (i) => { const a = i * TAU / pas; return [x + Math.cos(a) * ray, y + Math.sin(a * n) * .0022, z + Math.sin(a) * ray, a]; };
      const tige = []; for (let i = 0; i <= pas; i += 2) tige.push(ou(i).slice(0, 3)); o.add(tube(tige, .00048, pas, 4), Or);
      for (let i = 0; i < pas; i += 2) { const [px, py, pz, a] = ou(i + 1), pente = Math.cos(a * n) * .45, s = i % 4 ? 1 : -1; o.add(sph(.0017, 6, 5), Or, [px, py + s * .0019, pz], [0, Math.PI / 2 - a, 0], [1.5, .62, .3]); if (i % 8 === 2) o.add(sph(.0011, 6, 4), Or, [px, py - s * .0022, pz]); void pente; } };
    /* de la laine bouclée : une forme bosselée de mille petites boucles, les creux plus sombres, quelques brins */
    const grains = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - y * y), t = i * 2.39996; return V(Math.cos(t) * s, y, Math.sin(t) * s); });
    const frise = (o, m, centre, rayons, n, amp, rot = 0) => { const G = grains(n), g = n < 100 ? sph(1, 20, 14) : sph(1, 40, 28), q = g.attributes.position, d = V(0, 0, 0), rel = [], seuil = 9 / n, axe = V(0, 0, 1);
      for (let i = 0; i < q.count; i++) { d.fromBufferAttribute(q, i).normalize(); let pres = 9; for (const u of G) { const e = d.distanceToSquared(u); if (e < pres) pres = e; } const b = Math.sqrt(Math.max(0, 1 - pres / seuil)); rel.push(b);
        const p = V(d.x * (rayons[0] + amp * b), d.y * (rayons[1] + amp * b), d.z * (rayons[2] + amp * b)).applyAxisAngle(axe, rot); q.setXYZ(i, p.x + centre[0], p.y + centre[1], p.z + centre[2]); }
      g.computeVertexNormals(); const idx = g.index.array, nn = g.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0), c = new T.Color();
      for (let i = 0; i < idx.length; i++) { const t = idx[i]; v.fromBufferAttribute(q, t); w.fromBufferAttribute(nn, t); o.point(v, w, c.copy(m.c).multiplyScalar(.4 + .68 * rel[t] * rel[t]), m); }
      { const Z = V(0, 0, 1), Qb = new T.Quaternion(), Qt = new T.Quaternion(), E = new T.Euler(); for (const u of grains(Math.round(n * 1.15))) { const p = V(u.x * (rayons[0] + amp * .75), u.y * (rayons[1] + amp * .75), u.z * (rayons[2] + amp * .75)).applyAxisAngle(axe, rot).add(V(...centre)); const dir = V(u.x / rayons[0], u.y / rayons[1], u.z / rayons[2]).normalize().applyAxisAngle(axe, rot); Qb.setFromUnitVectors(Z, dir).multiply(Qt.setFromAxisAngle(Z, al() * TAU)); E.setFromQuaternion(Qb); const ray = Math.min(rayons[1] * .2, .0027) * (.8 + al() * .45); o.add(new T.TorusGeometry(ray * 1.06, ray * .5, 4, 7, Math.PI * 1.6), m, [p.x, p.y, p.z], [E.x, E.y, E.z], 1, .22); } }
      for (let i = 0; i < 40; i++) { const t = al() * q.count | 0; v.fromBufferAttribute(q, t); w.fromBufferAttribute(nn, t); const u = V(-w.z, 0, w.x).normalize().multiplyScalar(.0006), bout = v.clone().addScaledVector(w, .0006 + al() * .0007).add(V((al() - .5) * .0018, (al() - .5) * .0018, (al() - .5) * .0018)); o.tri(v.clone().add(u), v.clone().sub(u), bout, m, 1.05); } };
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
      const Ecru = mat('#ead9b4', .3), Dore = mat('#d5a246', .32, .7);
      const ecaille = (x, y, z, ry, rz, t, m) => o.add(sph(t, 10, 8), m, [x, y, z], [0, ry, rz], [1.7, .62, .34]);
      o.add(sph(.0215, 28, 22), Email, [-.003, .04, 0], [0, 0, .32], [1.18, .94, .86]);
      o.add(tube([[.006, .044, 0], [.017, .055, 0], [.017, .068, 0], [.021, .076, 0]], .0096, 20, 16), Email).add(sph(.0118, 20, 16), Email, [.0215, .0765, 0], [0, 0, 0], [1.05, 1, .92]);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const a = (i + r * .5) * TAU / 12, y = .068 - r * .0062, ra = .0098 + r * .0016, cx0 = .016 - r * .0028; ecaille(cx0 + Math.cos(a) * ra, y - Math.cos(a) * .002, Math.sin(a) * ra, -a, -1.25, .0042 + r * .0004, (i + r) % 3 ? Email : Ecru); }
      for (const [x, y, rr] of [[.014, .0875, .0048], [.0195, .0915, .0058], [.0255, .0905, .0054], [.0305, .086, .004]]) o.add(sph(rr, 14, 10), Rouge, [x, y, 0], [0, 0, 0], [.95, 1.15, .42]);
      o.add(cone(.0046, .013, 12), Or, [.0363, .0755, 0], [0, 0, -Math.PI / 2 - .12]).add(cone(.003, .007, 8), Laiton, [.0345, .0718, 0], [0, 0, -Math.PI / 2 - .4]);
      for (const s of [-1, 1]) { o.add(sph(.0045, 10, 8), Rouge, [.0305, .0665, s * .0033], [0, 0, .2], [.75, 1.6, .6]); o.add(sph(.0036, 12, 8), Rouge, [.026, .0782, s * .0095], [0, 0, 0], [1, 1, .45]).add(sph(.0019, 8, 6), Noir, [.0268, .0786, s * .0108]).add(sph(.0006, 5, 4), mat('#ffffff', .1, 0, 1), [.0277, .0794, s * .0122]);
        o.add(sph(.0145, 20, 14), Creme, [-.005, .042, s * .016], [0, 0, .22], [1.28, .76, .36]);
        for (let i = 0; i < 5; i++) plume(o, [[.004, .049 - i * .0042, s * .0205], [-.012, .047 - i * .0048, s * .0232], [-.028 - (2 - Math.abs(i - 2)) * .003, .048 - i * .0056, s * .0155]], .0034, i % 2 ? Ecru : Creme, 1, Dore); }
      for (let i = 0; i < 11; i++) { const z = (i - 5) * .0028, k = 1 - Math.abs(i - 5) * .075, h = (i % 3) * .004;
        plume(o, [[-.019, .042, z * .3], [-.027, .058 + .01 * k, z * .7], [-.038, .067 + .01 * k - h, z * 1.1], [-.05, .06 + .006 * k - h, z * 1.5], [-.056 * k - h * .5, .043 - h * .6, z * 1.9], [-.052 * k, .027 + h, z * 2.1]], .0042 * k + .0014, [Email, Ecru, Creme][i % 3], 1, i % 2 ? Dore : null); }
      return { corps: o, h: .095, regard: 1 }; };
    F.N = () => { const o = moule(), p = moule(), Ivoire = mat('#f0e3c6', .2);
      for (const x of [-1, 1]) for (const z of [-1, 1]) o.add(sph(.0055, 10, 8), Or, [x * .022, .0052, z * .013]);
      o.add(douce(.062, .046, .042, .32, 32, 22), Ivoire, [0, .032, 0]).add(douce(.064, .006, .043, .25), Or, [0, .012, 0]);
      for (const z of [-1, 1]) o.add(douce(.044, .004, .0085, .3), Noir, [0, .054, z * .0085]).add(tore(.004, .0012, 10, 4), Or, [0, .03, z * .0215]);
      o.add(douce(.004, .022, .003, .3), Noir, [.031, .032, 0]).add(douce(.009, .006, .014, .5), Or, [.034, .04, 0]);
      const f = new T.Shape(); f.moveTo(-.017, 0); f.lineTo(.017, 0); f.lineTo(.017, .022); f.bezierCurveTo(.03, .038, .006, .047, 0, .037); f.bezierCurveTo(-.006, .047, -.03, .038, -.017, .022); f.closePath();
      const ex = (k) => new T.ExtrudeGeometry(f, { depth: .0066 * k, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 1, curveSegments: 8 });
      const mie = (x, y, z) => .82 + .3 * Math.abs(Math.sin(x * 2100 + Math.sin(y * 1300) * 3) * Math.cos(y * 1700 + x * 900)); p.add(ex(1), Croute, [0, .062, -.0033]); let de = p.n(); p.add(new T.ExtrudeGeometry(f, { depth: .0108, bevelEnabled: false, curveSegments: 20 }), Pain, [0, .0658, -.0054], [0, 0, 0], [.8, .8, 1]); p.peindre(de, mie); for (const z of [-.0056, .0056]) for (let i = 0; i < 46; i++) { const x = (al() - .5) * .022, y = .069 + al() * .022; p.add(sph(.0007 + al() * .0011, 5, 4), al() < .5 ? Pain : Croute, [x, y, z], [0, 0, 0], [1.3, 1, .35]); }
      const h = []; for (let i = 0; i <= 48; i++) h.push([Math.cos(i * .9) * .007, .045 + i * .0004, Math.sin(i * .9) * .007]); p.add(tube(h, .0011, 64, 4), Laiton);
      return { corps: o, part: p, h: .11, regard: 1 }; };
    const tasse = (o, y, a, x = 0) => { o.add(tour([[0, 0], [.0125, 0], [.0128, .0028], [.009, .0045], [.0155, .0065], [.0198, .011], [.0212, .016], [.0208, .019], [.0225, .0232], [.021, .0234], [.0188, .017], [.012, .01], [0, .009]], 28), Email, [x, y, 0]); o.add(tore(.0125, .0009, 32, 4), Or, [x, y + .001, 0], [Math.PI / 2, 0, 0]); o.add(tore(.0219, .0011, 40, 5), Or, [x, y + .0233, 0], [Math.PI / 2, 0, 0]); o.add(tore(.0085, .0023, 14, 6), Email, [x + Math.cos(a) * .024, y + .012, Math.sin(a) * .024], [0, -a, 0]); rameau(o, y + .0135, .0212, 5, x, 0); };
    F.R = () => { const o = moule(), p = moule();
      o.add(tour([[0, 0], [.018, 0], [.02, .003], [.031, .008], [.031, .01], [.012, .01], [0, .01]], 28), Email).add(tore(.031, .0013, 28, 5), Or, [0, .0095, 0], [Math.PI / 2, 0, 0]); rameau(o, .0062, .0262, 8);
      tasse(o, .01, .4, .001); tasse(o, .032, 2.5, -.002); tasse(o, .054, -1.2, .002); tasse(p, .076, 1.6, -.002);
      return { corps: o, part: p, h: .1, regard: 1 }; };
    F.P = () => { const o = moule(), p = moule(), Coquille = mat('#fffaf0', .48), Blanc = mat('#fffdf6', .3);
      o.add(tour([[0, 0], [.021, 0], [.022, .003], [.009, .008], [.007, .016], [.011, .02], [.019, .027], [.022, .037], [.019, .037], [.014, .026], [0, .024]], 24), Email);
      for (const [rr, y] of [[.021, .003], [.0221, .037], [.009, .016]]) o.add(tore(rr, .0013, 24, 5), Or, [0, y, 0], [Math.PI / 2, 0, 0]);
      rameau(o, .03, .0212, 6);
      const g = tour([[0, .024], [.01, .0255], [.0168, .031], [.0204, .04], [.0202, .048], [.0184, .056], [.0158, .0625]], 48), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) if (q.getY(i) > .062) { const a = Math.round((Math.atan2(q.getZ(i), q.getX(i)) + Math.PI) / TAU * 48); q.setY(i, [.066, .0632, .0605, .0645, .062, .0615][a % 6]); }
      g.computeVertexNormals(); p.add(g, Coquille).add(tour([[.0163, .06], [.011, .0592], [0, .059]], 48), Blanc).add(sph(.012, 24, 10, 0, Math.PI / 2), Jaune, [0, .059, 0], [0, 0, 0], [1, .36, 1]).add(sph(.0018, 8, 6), Blanc, [-.004, .0628, .004], [0, 0, 0], [1.4, .4, 1]);
      return { corps: o, part: p, h: .072, regard: 1 }; };
    /* ── le Sommeil ── */
    F.k = () => { const o = moule(); soucoupe(o);
      const g = tour([[0, .008], [.015, .009], [.0245, .014], [.028, .024], [.0265, .04], [.0245, .055], [.0265, .07], [.028, .086], [.0245, .096], [.015, .101], [0, .102]], 48), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), y = q.getY(i), bout = Math.max(0, Math.abs(y - .055) - .022) / .025, k = 1 + .09 * Math.min(1, bout) * (Math.abs(Math.sin(a * 6)) - .5); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); }
      g.computeVertexNormals(); o.add(g, Nuit);
      for (const y of [.024, .086]) { o.add(tore(.0282, .0024, 32, 6), Or, [0, y, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 24; i++) o.add(sph(.0014, 5, 4), Or, [Math.cos(i * TAU / 24) * .0302, y, Math.sin(i * TAU / 24) * .0302]); }
      for (const z of [-1, 1]) { const gl = (x, y) => { o.add(tube([[0, .087, z * .029], [x * .7, (y + .087) / 2, z * .034], [x, y, z * .033]], .0012, 8, 4), Or); o.add(sph(.0048, 10, 8), Or, [x, y, z * .033]); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; o.add(tube([[x, y - .002, z * .033], [x + Math.cos(a) * .0048, y - .012, z * .033 + Math.sin(a) * .0048], [x + Math.cos(a) * .0058, y - .023, z * .033 + Math.sin(a) * .0058]], .0008, 5, 3), Or); } }; gl(.01, .062); gl(-.009, .052); }
      for (const s of [-1, 1]) for (const z of [-1, 1]) o.add(sph(.0016, 5, 4), Noir, [s * .019, .066, z * .019], [0, 0, 0], [1.9, .5, 1.9]);
      couronne(o, .106, .0195);
      return { corps: o, h: .13, regard: 1 }; };
    F.q = () => { const o = moule(), p = moule();
      o.add(tour([[0, 0], [.028, 0], [.03, .005], [.022, .01], [.01, .014], [0, .014]], 28), Bois).add(tore(.0292, .0013, 28, 5), Or, [0, .006, 0], [Math.PI / 2, 0, 0]);
      o.add(tour([[.008, .012], [.0045, .018], [.009, .028], [.0035, .036], [.006, .05], [.0032, .056], [.0032, .084]], 16), Laiton).add(sph(.006, 10, 8), Or, [0, .04, 0]);
      const Soie = mat('#c98a34', .62, 0, .2, .35), PLIS = 22;
      const g = tour([[.0405, .069], [.0385, .074], [.0345, .081], [.029, .089], [.0245, .097], [.0205, .104], [.017, .111]], PLIS * 6), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), u = ((a / TAU * PLIS) % 1 + 1) % 1, k = 1 + .085 * (Math.abs(u - .5) - .25); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals();
      const de = p.n(); p.add(g, Soie); p.peindre(de, (x, y, z) => { const u = (((Math.atan2(z, x) / TAU * PLIS) % 1) + 1) % 1, pli = Math.abs(u - .5) * 2, bas = Math.max(0, Math.min(1, (.111 - y) / .042)); return [(.62 + .55 * pli) * (.6 + .55 * bas), (.04 + .42 * bas * bas) * (.35 + .65 * pli)]; });
      p.add(tore(.0405, .0016, 36, 5), Or, [0, .07, 0], [Math.PI / 2, 0, 0]).add(tore(.017, .0018, 24, 5), Or, [0, .11, 0], [Math.PI / 2, 0, 0]).add(sph(.0045, 8, 6), Or, [0, .117, 0]);
      for (let i = 0; i < 56; i++) { const a = i * TAU / 56; p.add(cyl(.0007, .001, .011, 4), Or, [Math.cos(a) * .0408, .0635, Math.sin(a) * .0408]); p.add(sph(.0013, 5, 4), Or, [Math.cos(a) * .0408, .0575, Math.sin(a) * .0408]); }
      return { corps: o, part: p, h: .122, regard: 0 }; };
    F.b = () => { const o = moule(), p = moule(); soucoupe(o);
      o.add(tube([[-.016, .006, 0], [-.019, .06, 0], [-.008, .092, 0], [.012, .092, 0], [.017, .078, 0]], .0028, 30, 6), Laiton).add(sph(.0042, 8, 6), Or, [-.016, .01, 0]);
      p.add(tour([[.026, .03], [.0245, .036], [.019, .045], [.016, .06], [.011, .07], [.004, .075], [0, .076]], 28), Or, [.017, 0, 0]).add(tore(.0258, .0024, 28, 6), Laiton, [.017, .031, 0], [Math.PI / 2, 0, 0]).add(tore(.0172, .0012, 24, 4), Laiton, [.017, .052, 0], [Math.PI / 2, 0, 0]).add(sph(.0048, 8, 6), Or, [.017, .079, 0]); rameau(p, .0425, .0207, 5, .017, 0);
      return { corps: o, part: p, h: .095, regard: 1 }; };
    F.n = () => { const o = moule(), Toison = mat('#dcc091', .97, 0, 0, .4), Tete = mat('#4a2a1e', .7, 0, 0, .6), Nez = mat('#b5806a', .7); soucoupe(o);
      for (const [x, z, rr] of [[0, 0, .016], [.017, .004, .011], [-.016, -.004, .012], [.002, .015, .01], [.003, -.015, .01], [-.008, .012, .01]]) o.add(sph(rr, 18, 14), Nuit2, [x, .013, z], [0, 0, 0], [1, .66, 1]);
      for (const z of [-1, 1]) { o.add(tube([[.012, .054, z * .009], [.027, .048, z * .011], [.031, .036, z * .011], [.026, .029, z * .011]], .0029, 16, 8), Tete).add(sph(.0036, 8, 6), Noir, [.0255, .028, z * .011]);
        o.add(tube([[-.015, .052, z * .009], [-.022, .038, z * .01], [-.017, .029, z * .01], [-.024, .019, z * .01]], .0032, 16, 8), Tete).add(sph(.0036, 8, 6), Noir, [-.0245, .018, z * .01]); }
      frise(o, Toison, [-.004, .061, 0], [.027, .0185, .0182], 130, .0048, .2);
      frise(o, Toison, [-.035, .063, 0], [.007, .007, .007], 60, .002);
      o.add(sph(.0105, 24, 18), Tete, [.028, .076, 0], [0, 0, -.45], [.92, 1.22, .9]).add(sph(.0068, 18, 14), Tete, [.0345, .0705, 0], [0, 0, -.5], [1.15, .95, .95]).add(sph(.0022, 8, 6), Nez, [.0412, .0705, 0], [0, 0, 0], [.6, .8, 1.5]);
      for (const z of [-1, 1]) { o.add(sph(.0062, 12, 10), Tete, [.022, .0815, z * .0135], [z * .75, z * .3, -.2], [.55, .34, 1.45]).add(sph(.0027, 10, 8), Email, [.0358, .0795, z * .0062]).add(sph(.0016, 8, 6), Noir, [.0378, .0796, z * .0066]).add(sph(.0005, 5, 4), mat('#ffffff', .1, 0, 1), [.0392, .0803, z * .0072]); }
      frise(o, Toison, [.024, .0885, 0], [.007, .005, .0075], 60, .0018);
      return { corps: o, h: .1, regard: 1 }; };
    F.r = () => { const o = moule(), p = moule(), Cuir1 = mat('#1b2552', .48), Cuir2 = mat('#72202a', .46), Cuir3 = mat('#6b3418', .44), Tranche = mat('#e9c784', .55); let y = .0055;
      o.add(douce(.062, .0055, .052, .25, 20, 10), Bois, [0, .0028, 0]);
      const livre = (q, w, h, d, c, a) => { const ca = Math.cos(a), sa = Math.sin(a), pos = (x, yy, z) => [x * ca + z * sa, yy, -x * sa + z * ca];
        const de = q.n(); q.add(douce(w - .005, h - .0042, d - .005, .08, 16, 14), Tranche, pos(.0015, y + h / 2, 0), [0, a, 0]); q.peindre(de, (x, yy) => .78 + .34 * Math.abs(Math.sin(yy * 3300)));
        for (const s of [0, 1]) q.add(douce(w, .003, d, .14, 16, 6), c, [0, y + .0015 + s * (h - .003), 0], [0, a, 0]);
        q.add(douce(.007, h, d, .35, 10, 10), c, pos(-(w / 2 - .0025), y + h / 2, 0), [0, a, 0]);
        for (const s of [-.3, -.18, .22]) q.add(douce(.0078, .0011, d * 1.02, .4, 10, 6), Or, pos(-(w / 2 - .0025), y + h / 2 + s * h, 0), [0, a, 0]);
        for (const z of [-1, 1]) for (const yy of [.0016, h - .0016]) q.add(douce(.007, .0034, .007, .5, 6, 4), Or, pos(w / 2 - .0045, y + yy, z * (d / 2 - .0045)), [0, a, 0]);
        y += h; };
      livre(o, .06, .021, .047, Cuir1, .06); livre(o, .056, .017, .044, Cuir2, -.12); livre(o, .054, .018, .042, Cuir3, .14); livre(o, .049, .014, .04, Cuir1, -.04); livre(p, .047, .016, .038, Cuir2, .16);
      return { corps: o, part: p, h: .095, regard: 1 }; };
    F.p = () => { const o = moule(), Semelle = mat('#3a1e12', .45), Fourrure = mat('#dcc091', .97, 0, 0, .4);
      o.add(douce(.072, .01, .044, .75, 40, 10), Semelle, [0, .005, 0]).add(tore(.0212, .0013, 48, 5), Or, [0, .0098, 0], [Math.PI / 2, 0, 0], [1.66, 1.02, 1]);
      const g = sph(1, 28, 14, 0, Math.PI / 2), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), devant = .5 + .5 * x; q.setXYZ(i, x * .0345, y * (.019 + .006 * devant) * (1 + .25 * Math.max(0, 1 - Math.abs(x - .25) * 2)), z * .0205 * (1 + .06 * x)); }
      g.computeVertexNormals(); o.add(g, Nuit, [.001, .0095, 0]);
      o.add(sph(.012, 20, 10), mat('#0a0d24', .95, 0, 0, .4), [-.014, .028, 0], [0, 0, .28], [1.25, .35, .98]);
      const anneau = new T.TorusGeometry(.0146, .0056, 10, 44), a = anneau.attributes.position, nn = anneau.attributes.normal, rel = [];
      for (let i = 0; i < a.count; i++) { const b = Math.abs(Math.sin(a.getX(i) * 1500) * Math.sin(a.getY(i) * 1500)) + .4 * Math.abs(Math.sin(a.getZ(i) * 2600 + a.getX(i) * 900)); rel.push(b); a.setXYZ(i, a.getX(i) + nn.getX(i) * b * .0019, a.getY(i) + nn.getY(i) * b * .0019, a.getZ(i) + nn.getZ(i) * b * .0019); }
      anneau.computeVertexNormals(); const de = o.n(); o.add(anneau, Fourrure, [-.014, .0292, 0], [Math.PI / 2 - .28 * 0, -.28, 0], [1.22, .98, 1.05]); o.peindre(de, (x, y, z) => .58 + .55 * Math.abs(Math.sin(x * 1900 + z * 1300) * Math.cos(y * 2100 + z * 800)));
      { const Z = V(0, 0, 1), Qb = new T.Quaternion(), E = new T.Euler(); for (let i = 0; i < 54; i++) { const u = i * TAU / 18 + (i % 3) * .1, v = -.6 + (i % 3) * 1.25 + al() * .3, ca = Math.cos(v) * .0068, px = -.014 + Math.cos(u) * (.0146 + ca) * 1.22, d = V(Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)).normalize(); Qb.setFromUnitVectors(Z, d); E.setFromQuaternion(Qb); o.add(new T.TorusGeometry(.0026, .0012, 4, 7, Math.PI * 1.6), Fourrure, [px, .0292 + Math.sin(v) * .0068 + (px + .014) * -.28, Math.sin(u) * (.0146 + ca) * .98], [E.x, E.y, E.z + al() * 6], 1, .22); } }
      for (let i = 0; i < 70; i++) { const u = al() * TAU, v = al() * TAU, ca = Math.cos(v) * .0062, px = -.014 + Math.cos(u) * (.0146 + ca) * 1.22, pz = Math.sin(u) * (.0146 + ca) * .98, py = .0292 + Math.sin(v) * .0062 + (px + .014) * -.28;
        const d = V(Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)), b = V(px, py, pz), c = b.clone().addScaledVector(d, .001 + al() * .001).add(V((al() - .5) * .0022, al() * .0008, (al() - .5) * .0022)); o.tri(b.clone().add(V(.0007, 0, 0)), b.clone().add(V(-.0004, 0, .0006)), c, Fourrure, .9 + al() * .25); }
      for (const s of [-1, 1]) o.add(tube([[-.022, .02, s * .0196], [.002, .019, s * .0218], [.022, .017, s * .0178], [.0338, .0135, s * .004]], .001, 24, 5), Or);
      o.add(tube([[.001, .0345, 0], [.01, .0372, 0], [.019, .0355, 0]], .0013, 10, 5), Or).add(sph(.0058, 14, 10), Or, [.021, .0348, 0]).add(tore(.0043, .0012, 16, 5), Laiton, [.0248, .0322, 0], [0, Math.PI / 2, -.5]);
      for (let i = -6; i <= 6; i++) o.add(tube([[.0235, .034 - Math.abs(i) * .0002, i * .0006], [.031, .03 - Math.abs(i) * .0004, i * .0015], [.0365, .019, i * .0021]], .00085, 8, 4), i % 2 ? Or : Laiton);
      return { corps: o, h: .044, regard: 1 }; };

    /* ── les nouks : un corps de laine douce, de grands yeux, une petite bouche, des pieds, des oreilles.
       Deux silhouettes : le Réveil, poire dressée aux oreilles pointues ; le Sommeil, dôme large aux oreilles tombantes.
       Les yeux sont au même endroit pour les deux : (x .0228, y .034, z ±.0102) ; les paupières tournent autour de la ligne des yeux. */
    const NK = {
      W: { laine: '#d9684f', clair: '#f7c9a0', patte: '#c8642f', iris: '#7a3a16', R: .027, haut: .058 },
      S: { laine: '#33549f', clair: '#9bbbe8', patte: '#1d6a74', iris: '#0f6f78', R: .0305, haut: .05 }
    };
    const OEIL = [.0228, .034, .0102];
    const GRAINS = Array.from({ length: 150 }, (_, i) => { const y = 1 - 2 * (i + .5) / 150, s = Math.sqrt(1 - y * y), t = i * 2.39996; return V(Math.cos(t) * s, y, Math.sin(t) * s); });
    const boule = (k, a, b, frise) => {
      const c = NK[k], g = sph(1, a, b), q = g.attributes.position, relief = [], d = V(0, 0, 0);
      for (let i = 0; i < q.count; i++) {
        d.fromBufferAttribute(q, i).normalize();
        let m = 0; if (frise) { let pres = 9; for (const u of GRAINS) { const e = d.distanceToSquared(u); if (e < pres) pres = e; } m = Math.sqrt(Math.max(0, 1 - pres / .036)); }
        const h = Math.max(0, d.y), face = Math.max(0, d.x - .55) / .45, f = 1 + (.085 * m) * (1 - .85 * face);
        const serre = k === 'W' ? 1 - .2 * h * h : 1 - .04 * h * h, bas = .021;
        const y = d.y < 0 ? bas + d.y * bas : bas + d.y * (c.haut - bas);
        q.setXYZ(i, d.x * c.R * serre * f, y * (1 + (f - 1) * .5), d.z * c.R * serre * f);
        relief.push(m);
      }
      g.computeVertexNormals();
      return { g, relief };
    };
    const corpsNouk = (k) => { const c = NK[k], o = moule(), L = mat(c.laine, .97, 0, 0, .8), C = mat(c.clair, .97, 0, 0, .6), { g, relief } = boule(k, 40, 30, true);
      /* le museau clair, le creux des boucles plus sombre */
      const idx = g.index.array, p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0);
      for (let i = 0; i < idx.length; i += 3) for (let j = 0; j < 3; j++) { const t = idx[i + j]; v.fromBufferAttribute(p, t); w.fromBufferAttribute(n, t);
        const museau = Math.max(0, Math.min(1, (v.x / c.R - .45) * 2.4)) * Math.max(0, Math.min(1, (.046 - v.y) / .018));
        const m = relief[t], ombre = (.55 + .6 * m) * (.45 + .68 * Math.min(1, v.y / .052));
        o.point(v, w, L.c.clone().lerp(C.c, museau).multiplyScalar(ombre), L); }
      return o.geo(); };
    const duvet = (k) => { const P = [], N = [], H = [], { g } = boule(k, 20, 14, false), q = g.toNonIndexed(), p = q.attributes.position, n = q.attributes.normal;
      for (const h of [.5, 1]) for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), face = x > .017 && y < .048 && y > .01 && Math.abs(z) < .022 ? .15 : 1, e = (.0018 + .0034 * h) * face; P.push(x + n.getX(i) * e, y + n.getY(i) * e, z + n.getZ(i) * e); N.push(n.getX(i), n.getY(i), n.getZ(i)); H.push(h); }
      const d = new T.BufferGeometry(); d.setAttribute('position', new T.Float32BufferAttribute(P, 3)); d.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); d.setAttribute('aH', new T.Float32BufferAttribute(H, 1));
      return d; };
    const oreilles = (k) => { const c = NK[k], o = moule(), L = mat(c.laine, .97, 0, 0, .8), C = mat(c.clair, .95, 0, 0, .6);
      for (const s of [-1, 1]) {
        if (k === 'W') { const rot = [s * .34, 0, 0]; o.add(sph(.0085, 16, 12), L, [-.002, .0605, s * .0145], rot, [.6, 1.55, .95]).add(sph(.0056, 12, 10), C, [.0022, .0608, s * .0147], rot, [.4, 1.5, .85]).add(sph(.0032, 8, 6), L, [-.002, .0728, s * .0192], rot, [.8, 1.3, .8]); }
        else { o.add(tube([[-.002, .045, s * .022], [-.003, .05, s * .032], [-.002, .04, s * .0375], [0, .026, s * .038]], .0052, 16, 10), L).add(sph(.0082, 16, 12), L, [0, .0225, s * .038], [s * -.15, 0, 0], [.75, 1.3, .8]).add(sph(.0052, 10, 8), C, [.0042, .022, s * .0385], [0, 0, 0], [.4, 1.3, .8]); }
      }
      return o.geo(); };
    const pieds = (k) => { const o = moule(), P = mat(NK[k].patte, .7, 0, 0, .3);
      for (const s of [-1, 1]) { o.add(sph(.0082, 12, 8), P, [.017, .0048, s * .0125], [0, -s * .22, 0], [1.35, .6, 1]); for (const t of [-1, 0, 1]) o.add(sph(.0028, 8, 6), P, [.0268 - Math.abs(t) * .0012, .0034, s * .0145 + t * .0046]); }
      return o.geo(); };
    const blanc = () => { const o = moule(); for (const s of [-1, 1]) o.add(sph(.0098, 18, 12), mat('#fbf7ee', .12, 0, .08), [OEIL[0], OEIL[1], s * OEIL[2]], [0, 0, 0], [.72, 1.04, .98]); return o.geo(); };
    const iris = (k) => { const o = moule(); for (const s of [-1, 1]) { const x = OEIL[0] + .0052, z = s * (OEIL[2] - .0004); o.add(sph(.0067, 14, 8), mat(NK[k].iris, .06, 0, .12), [x, OEIL[1], z], [0, 0, 0], [.4, 1, 1]).add(sph(.0047, 12, 8), mat('#0c0710', .03), [x + .0014, OEIL[1], z], [0, 0, 0], [.4, 1, 1]).add(sph(.0021, 8, 6), mat('#ffffff', .1, 0, 1.4), [x + .0034, OEIL[1] + .0026, z + .0022]).add(sph(.001, 8, 6), mat('#ffffff', .1, 0, 1.2), [x + .0034, OEIL[1] - .0022, z - .0022]); } return o.geo(); };
    /* les paupières : une calotte au-dessus de chaque œil, bordée d'un cil ; géométrie centrée sur la ligne des yeux */
    const paupieres = (k) => { const o = moule(), L = mat('#' + new T.Color(NK[k].laine).multiplyScalar(.86).getHexString(), .95, 0, 0, .6), Cil = mat(k === 'W' ? '#7a3520' : '#101a45', .6);
      for (const s of [-1, 1]) { o.add(sph(.0101, 16, 6, 0, Math.PI / 2), L, [0, 0, s * OEIL[2]], [0, 0, 0], [.76, 1.06, 1]); o.add(tore(.01, .00075, 14, 4, Math.PI), Cil, [0, 0, s * OEIL[2]], [Math.PI / 2, 0, -Math.PI / 2], [1, .8, 1]); }
      return o.geo(); };
    const bouche = (i) => { const o = moule(), Noir2 = mat('#3a0f18', .45), Langue = mat('#e8636f', .4);
      if (i === 0) o.add(sph(.0062, 20, 10, Math.PI / 2, Math.PI / 2), Noir2, [0, .001, 0], [0, 0, 0], [.42, .92, 1.15]).add(sph(.0033, 12, 8), Langue, [.0012, -.0032, 0], [0, 0, 0], [.4, .55, 1.15]).add(tore(.0062, .0008, 20, 5, Math.PI), Noir2, [.0004, .001, 0], [0, Math.PI / 2, Math.PI], [1.15, .92, 1]);
      else if (i === 1) o.add(tore(.0028, .0011, 14, 6), Noir2, [0, 0, 0], [0, Math.PI / 2, 0], [1, 1.2, 1]).add(sph(.0024, 10, 8), Noir2, [-.001, 0, 0], [0, 0, 0], [.4, 1.2, 1]);
      else if (i === 2) o.add(tore(.0068, .001, 18, 5, Math.PI * .62), Noir2, [0, .004, .0006], [.16, Math.PI / 2, Math.PI * 1.17]);
      else o.add(sph(.0048, 16, 12), Noir2, [-.0012, -.001, 0], [0, 0, 0], [.4, 1.3, 1]).add(sph(.0028, 10, 8), Langue, [.0003, -.0045, 0], [0, 0, 0], [.4, .6, 1.1]);
      return o.geo(); };
    /* la coiffe de celui qui est sur les épaules : il tient les oreilles de son porteur, et porte fanion ou bonnet.
       Repère du cavalier (réduit) ; les mains descendent jusqu'aux oreilles du porteur. */
    const coiffe = (k) => { const c = NK[k], o = moule(), L = mat(c.laine, .97, 0, 0, .8), P = mat(c.patte, .7, 0, 0, .3);
      for (const s of [-1, 1]) { const m = k === 'W' ? [.004, -.001, s * .02] : [.006, -.022, s * .045]; o.add(tube([[.008, .024, s * .024], [.012, (.024 + m[1]) / 2 + .004, s * (Math.abs(m[2]) + .008)], m], .0038, 14, 8), L).add(sph(.0062, 14, 10), P, m, [0, 0, 0], [1.1, .9, 1]); }
      if (k === 'W') { o.add(cyl(.0011, .0011, .05, 8), Or, [-.018, .066, 0], [0, 0, .28]).add(sph(.0026, 8, 6), Or, [-.0249, .0905, 0]);
        const R = mat('#c8243a', .7, 0, .12, .5), a = V(-.0244, .088, 0), b = V(-.0204, .074, 0), e = V(-.052, .078, .006); o.tri(a, b, e, R); o.tri(a, e, b, R);
        o.add(cyl(.009, .0105, .007, 18, true), Or, [-.001, .0592, 0]); for (let i = 0; i < 5; i++) { const t = i * TAU / 5; o.add(cone(.0025, .007, 8), Or, [-.001 + Math.cos(t) * .009, .066, Math.sin(t) * .009]); o.add(sph(.0012, 6, 4), Or, [-.001 + Math.cos(t) * .009, .07, Math.sin(t) * .009]); } }
      else { const B = mat('#b8304a', .95, 0, 0, .8); o.add(tour([[.0175, 0], [.015, .008], [.01, .017], [.005, .025], [0, .03]], 20), B, [-.001, .046, 0], [0, 0, .12]).add(tore(.017, .0036, 24, 8), Laine, [-.0012, .047, 0], [Math.PI / 2 + 0, .12, 0]).add(tube([[-.004, .072, 0], [-.018, .08, 0], [-.03, .07, .004], [-.034, .054, .006]], .0036, 16, 8), B).add(sph(.0068, 14, 10), Laine, [-.034, .05, .006]); }
      return o.geo(); };
    const nouks = () => { graine = 5; const f = (k) => ({ corps: corpsNouk(k), duvet: duvet(k), oreilles: oreilles(k), pieds: pieds(k), iris: iris(k), paupiere: paupieres(k), coiffe: coiffe(k) }); return { W: f('W'), S: f('S'), blanc: blanc(), bouches: [0, 1, 2, 3].map(bouche), OEIL, NK }; };
    F.W = () => ({ corps: moule(), h: .072, regard: 1 });
    F.S = () => ({ corps: moule(), h: .062, regard: 1 });
    /* le duvet : des coquilles dont il ne reste que des brins */
    const matDuvet = (k) => { const m = new T.MeshStandardMaterial({ color: new T.Color(NK[k].laine).lerp(new T.Color(NK[k].clair), .12), roughness: 1 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = 'attribute float aH;varying float vH;varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=aH;vB=position;');
        s.fragmentShader = 'varying float vH;varying vec3 vB;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif(fract(sin(dot(floor(vB*1150.),vec3(12.9898,78.233,37.719)))*43758.5453)>.34-vH*.26)discard;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.rgb*=.7+.35*vH;{float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);totalEmissiveRadiance+=diffuseColor.rgb*(.02+.3*fr);}');
      };
      m.customProgramCacheKey = () => 'duvet'; m.userData.jx = 1; return JX.cachable(m); };
    /* la matière commune */
    const matiere = (() => {
      const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: T.DoubleSide });
      m.onBeforeCompile = (s) => {
        s.vertexShader = 'attribute vec4 aM;varying vec4 vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;');
        s.fragmentShader = 'varying vec4 vM;\n' + s.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vM.z;{float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);totalEmissiveRadiance+=(diffuseColor.rgb*1.6+vec3(.028,.022,.045))*fr*vM.w*.75;diffuseColor.rgb*=1.-.22*vM.w*(1.-fr);}');
      };
      m.userData.jx = 1; return JX.cachable(m);
    })();

    const cache = {};
    const modele = (t) => { if (!cache[t]) { graine = 11 + t.charCodeAt(0); const f = F[t](); cache[t] = { corps: f.corps.geo(), part: f.part ? f.part.geo() : null, h: f.h, regard: f.regard }; } return cache[t]; };

    /* ── le plateau en marqueterie et sa boîte à tiroir ── */
    const bois = (x, y, w, h, base, sens, c) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = base; c.fillRect(x, y, w, h);
      for (let i = 0; i < 46; i++) { c.strokeStyle = al() < .5 ? `rgba(35,14,6,${.05 + al() * .12})` : `rgba(240,215,175,${.02 + al() * .06})`; c.lineWidth = .6 + al() * 2.6; const k = al(), a = al() * 5; c.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, v = k + Math.sin(u * 5 + a) * .035; const px = sens ? x + v * w : x + u * w, py = sens ? y + u * h : y + v * h; j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); } c.restore(); };
    const texture = () => { graine = 99; const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'), B = 48, K = (n - 2 * B) / 8;
      bois(0, 0, n, n, '#2c1610', 0, c);
      for (let f = 0; f < 8; f++) for (let g = 0; g < 8; g++) { /* colonne g = rang (X), ligne f = colonne (Z) */ const x = B + g * K, y = B + f * K; bois(x, y, K + .5, K + .5, (f + g) % 2 ? '#c9a172' : '#3d2018', (f + g) % 2, c); c.strokeStyle = 'rgba(40,10,0,.35)'; c.lineWidth = 1.5; c.strokeRect(x, y, K, K); }
      c.strokeStyle = '#e8bb62'; c.lineWidth = 7; c.strokeRect(B - 9, B - 9, n - 2 * B + 18, n - 2 * B + 18); c.lineWidth = 2.5; c.strokeRect(16, 16, n - 32, n - 32);
      for (let i = 0; i < 4; i++) { c.save(); c.translate(n / 2, n / 2); c.rotate(i * Math.PI / 2); c.fillStyle = '#e8bb62'; for (let k = -3; k <= 3; k++) { c.beginPath(); c.arc(k * 110, n / 2 - 28, k ? 3.5 : 7, 0, TAU); c.fill(); } c.restore(); }
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const COTE = .7, EP = .045;
    const plateau = (avecTable) => {
      const g = new T.Group(), dessusG = new T.Group(), faire = (m) => { const q = new T.Mesh(m.geo(), matiere); g.add(q); return q; };
      const dessus = new T.Mesh(new T.PlaneGeometry(COTE, COTE), new T.MeshStandardMaterial({ map: texture(), roughness: .2, metalness: .03 })); dessus.rotation.x = -Math.PI / 2; dessusG.add(dessus);
      const o = moule(), c = COTE / 2;
      for (const s of [-1, 1]) { o.add(douce(.016, EP, COTE + .016, .15), Bois, [s * c, -EP / 2 - .001, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [s * (c + .002), -.002, 0], [Math.PI / 2, 0, 0]); o.add(cyl(.0042, .0042, COTE + .01, 8), Or, [0, -.002, s * (c + .002)], [0, 0, Math.PI / 2]); for (const t of [-1, 1]) o.add(sph(.014, 12, 8), Or, [s * c, -.006, t * c], [0, 0, 0], [1, .75, 1]); }
      o.add(douce(COTE, EP, .016, .15), Bois, [0, -EP / 2 - .001, -c]);
      for (const s of [-1, 1]) o.add(douce(.13, EP, .016, .15), Bois, [s * (c - .065), -EP / 2 - .001, c]);
      faire(o);
      if (avecTable) { const t = moule(); t.add(tore(.545, .0022, 96, 5), Or, [0, -EP - .001, 0], [Math.PI / 2, 0, 0]); t.add(tour([[0, -EP - .002], [.6, -EP - .002], [.62, -EP - .008], [.61, -EP - .02], [.58, -EP - .026], [.58, -EP - .07], [.53, -EP - .09], [0, -EP - .09]], 72), mat('#241009', .18)).add(tore(.612, .004, 96, 6), Laiton, [0, -EP - .018, 0], [Math.PI / 2, 0, 0]).add(cyl(.06, .1, .5, 24), Bois, [0, -EP - .34, 0]); faire(t);
        const cv = document.createElement('canvas'), n = cv.width = cv.height = 1024, c = cv.getContext('2d'); graine = 31; bois(0, 0, n, n, '#3c1e12', 0, c);
        const gr = c.createRadialGradient(n / 2, n / 2, n * .18, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(220,160,100,.1)'); gr.addColorStop(.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = gr; c.fillRect(0, 0, n, n);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const dessusT = new T.Mesh(new T.CircleGeometry(.6, 72), new T.MeshStandardMaterial({ map: tx, roughness: .22, metalness: .05 })); dessusT.rotation.x = -Math.PI / 2; dessusT.position.y = -EP - .0015; g.add(dessusT);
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
      g.add(dessusG);
      /* les quatre petites bougies des coins : celles du camp qui joue s'allument, avec un filet de lumière sur son bord */
      const lueur = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(.25, 'rgba(255,180,80,.55)'); gr.addColorStop(1, 'rgba(255,150,50,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
      const feux = {};
      for (const camp of [1, -1]) { const x = -camp * .3365, allume = new T.Group(), b = moule(), flamme = moule();
        for (const z of [-.3365, .3365]) {
          b.add(tour([[0, 0], [.013, 0], [.0138, .004], [.008, .006], [0, .006]], 20), Laiton, [x, .001, z]).add(cyl(.0062, .0066, .026, 14), mat('#f4e2bc', .45), [x, .019, z]).add(cyl(.0007, .0007, .006, 5), Noir, [x, .034, z]);
          flamme.add(tour([[0, 0], [.0044, .004], [.0046, .008], [.0026, .016], [0, .025]], 12), mat('#ffb040', .6, 0, 2.2), [x, .035, z]);
          for (const [e, h] of [[.045, .047], [.1, .004]]) { const s = new T.Sprite(new T.SpriteMaterial({ map: lueur, blending: T.AdditiveBlending, depthWrite: false, opacity: h > .01 ? .75 : .25 })); s.material.userData.jx = 1; s.position.set(x, h, z); s.scale.set(e, e, 1); allume.add(s); }
        }
        const filet = new T.Mesh(new T.PlaneGeometry(.05, .72), new T.MeshBasicMaterial({ map: lueur, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .6 })); filet.material.userData.jx = 1; filet.rotation.x = -Math.PI / 2; filet.position.set(x, .0025, 0); allume.add(filet);
        allume.add(new T.Mesh(flamme.geo(), matiere)); dessusG.add(new T.Mesh(b.geo(), matiere), allume); feux[camp] = allume; }
      return { groupe: g, dessus: dessusG, feux, tiroir, COTE, EP };
    };
    return { modele, matiere, plateau, moule, nouks, matDuvet, mats: { Or, Email, Bordeaux } };
  };
})(typeof self !== 'undefined' ? self : globalThis);
