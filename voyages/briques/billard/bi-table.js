/* Le billard · la table, en volumes : acajou ciré, filets de laiton, nacre, pieds sculptés, franges d'or, feutre.
   Repère : plan du tapis à y = 0, X long, Z vers le joueur. */
(function (r) {
  'use strict';
  const BI = r.BI;
  let T, g = 5; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const std = (o) => new T.MeshStandardMaterial(o), phy = (o) => new T.MeshPhysicalMaterial(o);
  /* les pièces immobiles d'un groupe, réunies par matière : peu d'appels */
  BI.fondre = (groupe) => {
    groupe.updateMatrixWorld(true);
    const inv = groupe.matrixWorld.clone().invert(), tas = new Map(), partis = [];
    groupe.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.userData.vif) return; let p = o.parent; while (p && p !== groupe) { if (p.userData.vif) return; p = p.parent; } const cle = o.material; if (!tas.has(cle)) tas.set(cle, []); tas.get(cle).push(o); });
    for (const [mat, L] of tas) {
      if (L.length < 2) continue;
      const noms = ['position', 'normal', 'uv', 'color'].filter((n) => L.every((o) => o.geometry.attributes[n])), acc = noms.map(() => []);
      for (const o of L) { const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); src.applyMatrix4(inv.clone().multiply(o.matrixWorld)); noms.forEach((n, i) => { const a = src.attributes[n].array; for (let k = 0; k < a.length; k++) acc[i].push(a[k]); }); src.dispose(); partis.push(o); }
      const ge = new T.BufferGeometry(); noms.forEach((n, i) => ge.setAttribute(n, new T.Float32BufferAttribute(acc[i], L[0].geometry.attributes[n].itemSize))); const m = new T.Mesh(ge, mat); m.renderOrder = L[0].renderOrder; groupe.add(m);
    }
    for (const o of partis) { o.parent.remove(o); o.geometry.dispose(); }
  };
  /* l'acajou : brun profond, veines fines, moire flammée */
  const acajouPeint = () => { const t = BI.toile(1024, 256, (x, w, h) => {
    x.fillStyle = '#381409'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const u = alea() * w, l = 14 + alea() * 60; const d = x.createLinearGradient(u - l, 0, u + l, 0), c = alea() < .5 ? '112,48,20' : '20,6,2'; d.addColorStop(0, `rgba(${c},0)`); d.addColorStop(.5, `rgba(${c},${.1 + alea() * .2})`); d.addColorStop(1, `rgba(${c},0)`); x.save(); x.transform(1, 0, alea() * .5 - .25, 1, 0, 0); x.fillStyle = d; x.fillRect(u - l, 0, l * 2, h); x.restore(); }
    for (let i = 0; i < 520; i++) { x.strokeStyle = alea() < .62 ? '#150503' : '#7c3a1a'; x.globalAlpha = .08 + alea() * .26; x.lineWidth = .4 + alea() * alea() * 2; const y = alea() * h, a = alea() * 9 - 4.5; x.beginPath(); x.moveTo(-10, y); x.bezierCurveTo(w * .3, y + a, w * .65, y - a, w + 10, y + a * .6); x.stroke(); }
    x.fillStyle = '#b8743a'; for (let i = 0; i < 2600; i++) { x.globalAlpha = .05 + alea() * .12; x.fillRect(alea() * w, alea() * h, 1 + alea() * 4, .7); }
    x.globalAlpha = 1; }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  /* le feutre : fibres, broderies d'or, craie, usure, la lumière chaude qui s'y pose */
  const feutre = () => BI.toile(1536, 800, (x, w, h) => {
    const U = (m) => (m / 2.95 + .5) * w, W = (m) => (m / 1.55 + .5) * h;
    x.fillStyle = '#1d3a94'; x.fillRect(0, 0, w, h);
    const halo = (u, v, ray, c, a) => { const d = x.createRadialGradient(u, v, 0, u, v, ray); d.addColorStop(0, `rgba(${c},${a})`); d.addColorStop(1, `rgba(${c},0)`); x.fillStyle = d; x.fillRect(u - ray, v - ray, ray * 2, ray * 2); };
    for (let i = 0; i < 90; i++) halo(alea() * w, alea() * h, 30 + alea() * 150, alea() < .5 ? '52,78,160' : '6,10,34', .13);
    for (let i = 0; i < 52000; i++) { const u = alea() * w, v = alea() * h, a = alea() * 6.3, l = 2 + alea() * 4; x.strokeStyle = alea() < .5 ? 'rgba(120,148,230,.17)' : 'rgba(2,4,20,.22)'; x.lineWidth = .9; x.beginPath(); x.moveTo(u, v); x.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l * .6); x.stroke(); }
    /* l'usure : à la casse, au point de départ */
    halo(U(.72), W(0), 150, '128,150,214', .2); halo(U(-.7), W(0), 120, '128,150,214', .22);
    for (let i = 0; i < 40; i++) { const a = (alea() - .5) * .5, u = U(-.72) + alea() * 60 - 30, v = W(0) + alea() * 90 - 45, l = 40 + alea() * 320; x.strokeStyle = `rgba(150,172,232,${.025 + alea() * .05})`; x.lineWidth = 1 + alea() * 3; x.beginPath(); x.moveTo(u, v); x.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l); x.stroke(); }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(90,170,235,${alea() * .3})`; const grappe = alea() < .5; x.fillRect(U(grappe ? -.74 : (alea() - .5) * 2.7) + alea() * 34 - 17, W(grappe ? .1 : (alea() - .5) * 1.3) + alea() * 20 - 10, 1 + alea() * 3, 1 + alea() * 2); }
    for (const [u, v, a] of [[-.86, .17, -.5], [.28, -.47, .9], [1.1, .5, 2.6]]) { x.strokeStyle = 'rgba(110,190,245,.22)'; x.lineWidth = 5; x.beginPath(); x.arc(U(u), W(v), 22, a, a + 1.1); x.stroke(); }
    /* broderies au fil d'or */
    const etoile = (u, v, s, a, n = 8, creux = .28) => { for (const [dx, dy, c] of [[1.2, 1.6, 'rgba(3,6,24,.6)'], [0, 0, `rgba(214,170,82,${a})`], [-.6, -.8, `rgba(255,232,160,${a * .55})`]]) { x.fillStyle = c; x.beginPath(); for (let k = 0; k < n * 2; k++) { const q = k * Math.PI / n, d = (k % 2 ? s * creux : s * (k % 4 ? .6 : 1)) * (dx < 0 ? .6 : 1); x.lineTo(u + dx + Math.cos(q) * d, v + dy + Math.sin(q) * d); } x.fill(); } };
    for (let i = 0; i < 170; i++) etoile(alea() * w, alea() * h, 2 + alea() * 3.4, .2 + alea() * .35, 4, .2);
    for (let i = 0; i < 13; i++) etoile(60 + alea() * (w - 120), 50 + alea() * (h - 100), 9 + alea() * 9, .8);
    etoile(w / 2, h / 2, 74, .5, 16, .16); x.strokeStyle = 'rgba(214,170,82,.35)'; x.lineWidth = 2.5; for (const ray of [84, 92]) { x.setLineDash(ray > 85 ? [2, 9] : []); x.beginPath(); x.arc(w / 2, h / 2, ray, 0, 7); x.stroke(); }
    x.setLineDash([5, 8]); x.beginPath(); x.rect(U(-1.33), W(-.63), U(1.33) - U(-1.33), W(.63) - W(-.63)); x.stroke(); x.beginPath(); x.moveTo(U(-.7), W(-.68)); x.lineTo(U(-.7), W(.68)); x.stroke(); x.setLineDash([]);
    halo(w * .5, h * .42, w * .46, '120,150,255', .16); halo(w * .24, h * .28, w * .2, '255,196,120', .09);
    const bord = x.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, w * .58); bord.addColorStop(0, 'rgba(0,0,0,0)'); bord.addColorStop(1, 'rgba(0,0,14,.38)'); x.fillStyle = bord; x.fillRect(0, 0, w, h);
  });
  const arrondi = (s, w, h, c) => { s.moveTo(-w + c, -h); s.lineTo(w - c, -h); s.quadraticCurveTo(w, -h, w, -h + c); s.lineTo(w, h - c); s.quadraticCurveTo(w, h, w - c, h); s.lineTo(-w + c, h); s.quadraticCurveTo(-w, h, -w, h - c); s.lineTo(-w, -h + c); s.quadraticCurveTo(-w, -h, -w + c, -h); return s; };
  const EP = BI.EP = .12;
  /* le plateau qui pivote ; renvoie { pivot, faceA, faceB, bouches, fixe, levier, franges, m, mats } */
  BI.table3d = (objet, o = {}) => {
    T = r.THREE; g = 5;
    const bm = acajouPeint();
    const acajou = phy({ map: bm, roughness: .42, clearcoat: .75, clearcoatRoughness: .07, envMapIntensity: 1.15 }), laiton = std({ color: 0xcf9f4c, metalness: 1, roughness: .26 }), vieux = std({ color: 0x8c6a30, metalness: 1, roughness: .45 }), sombre = std({ color: 0x07060c, roughness: 1 });
    const nacre = phy({ color: 0xf2e6d8, roughness: .18, metalness: .25, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1 });
    const pivot = new T.Group(), faceA = new T.Group(), faceB = new T.Group(); pivot.position.y = -EP / 2; faceA.position.y = EP / 2; faceB.position.y = -EP / 2; faceB.rotation.x = Math.PI; pivot.add(faceA, faceB); objet.add(pivot);
    faceA.userData.vif = faceB.userData.vif = true;
    const m = (geo, mat, x = 0, y = 0, z = 0, ou = pivot) => { const a = new T.Mesh(geo, mat); a.position.set(x, y, z); ou.add(a); return a; };
    const cadre = (w, h, wi, hi, bas, haut, mat, ou, biseau = .012, coin = .12) => { const s = arrondi(new T.Shape(), w, h, coin), t = arrondi(new T.Path(), wi, hi, Math.max(.01, coin - (w - wi))); s.holes.push(t); const ge = new T.ExtrudeGeometry(s, { depth: Math.max(.001, haut - bas - biseau * 2), bevelEnabled: biseau > 0, bevelSize: biseau, bevelOffset: -biseau * .6, bevelThickness: biseau, bevelSegments: 3, curveSegments: 6 }); ge.rotateX(-Math.PI / 2); ge.translate(0, bas + biseau, 0); const uv = ge.attributes.uv, p = ge.attributes.position; for (let i = 0; i < uv.count; i++) { const X = p.getX(i), Z = p.getZ(i), Y = p.getY(i); if (Math.abs(Z) > hi - .005) uv.setXY(i, X * .42, (Z + Y) * 1.7); else uv.setXY(i, Z * .42, (X + Y) * 1.7); } return m(ge, mat, 0, 0, 0, ou); };
    const HAUT = EP / 2 + .06;
    cadre(1.6, .9, 1.475, .775, -EP / 2, HAUT, acajou, pivot, .022);
    /* filets de laiton, sur le dessus et au pourtour */
    cadre(1.572, .872, 1.562, .862, HAUT - .004, HAUT + .0025, laiton, pivot, 0, .1);
    cadre(1.503, .803, 1.493, .793, HAUT - .004, HAUT + .0025, laiton, pivot, 0, .05);
    for (const y of [-.03, .072]) cadre(1.608, .908, 1.58, .88, y, y + .009, laiton, pivot, .002, .125);
    cadre(1.604, .904, 1.59, .89, -.002, .042, vieux, pivot, 0, .122);
    m(new T.BoxGeometry(2.96, .02, 1.56), sombre, 0, -.005, 0);
    /* nacre : étoiles et gouttes sur la ceinture, rosaces aux flancs */
    const etoile = (n, R1, R2) => { const s = new T.Shape(); for (let k = 0; k < n * 2; k++) { const q = k * Math.PI / n, d = k % 2 ? R2 : R1; k ? s.lineTo(Math.cos(q) * d, Math.sin(q) * d) : s.moveTo(d, 0); } const ge = new T.ShapeGeometry(s); ge.rotateX(-Math.PI / 2); return ge; };
    const e8 = etoile(8, .03, .008), e4 = etoile(4, .02, .005), rond = new T.CircleGeometry(.0065, 10).rotateX(-Math.PI / 2);
    for (const s of [-1, 1]) {
      for (let i = -6; i <= 6; i++) { const u = i * .215; if (Math.abs(i) === 0) continue; if (Math.abs(u) < 1.4) m(i % 2 ? e4 : e8, nacre, u, HAUT + .0035, s * .832); m(rond, laiton, u + .107, HAUT + .003, s * .832); }
      for (let i = -2; i <= 2; i++) m(i % 2 ? e4 : e8, nacre, s * 1.533, HAUT + .0035, i * .24);
    }
    const coquille = new T.SphereGeometry(.03, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), petale = new T.SphereGeometry(.016, 8, 6);
    for (const s of [-1, 1]) for (const u of [-1.05, -.52, .52, 1.05]) { const gr = new T.Group(); gr.position.set(u, .02, s * .905); gr.rotation.x = s * Math.PI / 2; pivot.add(gr); const c = m(coquille, laiton, 0, 0, 0, gr); c.scale.y = .5; for (let k = 0; k < 8; k++) { const a = k * .785, p = m(petale, laiton, Math.cos(a) * .045, 0, Math.sin(a) * .045, gr); p.scale.set(1.3, .35, .6); p.rotation.y = -a; } }
    for (const s of [-1, 1]) for (const z of [-1, 1]) { const c = m(new T.TorusGeometry(.085, .016, 8, 14, Math.PI / 2), laiton, s * 1.505, HAUT - .006, z * .805); c.rotation.set(-Math.PI / 2, 0, s > 0 ? (z > 0 ? -Math.PI / 2 : 0) : (z > 0 ? Math.PI : Math.PI / 2)); }
    /* les franges d'or, qui pendent toujours vers le bas */
    const fil = new T.CylinderGeometry(.0022, .003, .1, 5).translate(0, -.056, 0), gland = new T.SphereGeometry(.005, 6, 5).scale(1, 1.9, 1).translate(0, -.109, 0), or = std({ color: 0xe0b050, metalness: .85, roughness: .38 });
    const franges = [];
    for (const [x, z] of [[-1.47, .912], [0, .912], [1.47, .912], [-1.47, -.912], [0, -.912], [1.47, -.912]]) {
      const gr = new T.Group(); gr.position.set(x, .02, z); gr.userData.vif = true; pivot.add(gr);
      const f = new T.InstancedMesh(fil, or, 19), b = new T.InstancedMesh(gland, or, 19), X = new T.Matrix4(), Q = new T.Quaternion(), Ax = new T.Vector3(0, 0, 1), P = new T.Vector3(), S = new T.Vector3(); for (let i = 0; i < 19; i++) { const u = (i - 9) / 9; Q.setFromAxisAngle(Ax, u * .17 + (alea() - .5) * .08); X.compose(P.set(u * .08, -.004, (i % 2) * .007), Q, S.set(1, 1.05 - u * u * .42 + alea() * .1, 1)); f.setMatrixAt(i, X); b.setMatrixAt(i, X); } gr.add(f, b);
      const barre = m(new T.CylinderGeometry(.014, .014, .19, 10).rotateZ(Math.PI / 2), laiton, 0, -.004, 0, gr); barre.scale.z = .8; franges.push(gr);
    }
    /* face billard */
    const tm = phy({ map: feutre(), roughness: .95, sheen: .6, sheenRoughness: .5, sheenColor: new T.Color(0x3a62d8), envMapIntensity: .45, emissive: 0x030820 });
    const pl = new T.PlaneGeometry(2.95, 1.55); pl.rotateX(-Math.PI / 2); m(pl, tm, 0, 0, 0, faceA);
    const drap = phy({ color: 0x2446ac, roughness: .92, sheen: .7, sheenColor: new T.Color(0x4a66b8), envMapIntensity: .35 });
    const bande = (ax, az, bx, bz, nx, nz) => { const q = .05, h = .052, e = .072, ux = (bx - ax), uz = (bz - az), n = Math.hypot(ux, uz), tx = ux / n * q, tz = uz / n * q;
      const P = [[ax, 0, az], [bx, 0, bz], [bx, h * .7, bz], [ax, h * .7, az], [ax - nx * e + tx * -.2, h, az - nz * e + tz * -.2], [bx - nx * e + tx * .2, h, bz - nz * e + tz * .2]];
      const F = [[0, 1, 2], [0, 2, 3], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2]], v = [];
      for (const f of F) { const [a, b, c] = f.map((i) => P[i]); const cx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), cz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); v.push(...(cy + cx * nx + cz * nz < 0 ? [a, c, b] : [a, b, c]).flat()); }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(v, 3)); ge.computeVertexNormals(); m(ge, drap, 0, 0, 0, faceA); };
    const M0 = BI.table(); for (const s of M0.segments) if (s.dos) bande(s.ax, s.az, s.bx, s.bz, s.nx, s.nz);
    /* les poches gourmandes */
    const levre = phy({ color: 0x74122a, roughness: .3, clearcoat: .8 }), dent = std({ color: 0xf4ecd8, roughness: .3 }), disque = new T.CircleGeometry(.07, 24).rotateX(-Math.PI / 2);
    const bouches = M0.trous.map((t) => {
      const bo = new T.Group(); bo.position.set(t.x, .002, t.z); bo.userData.vif = true; faceA.add(bo);
      m(disque, sombre, 0, .002, 0, bo);
      const vers = Math.atan2(t.x * .35, t.z);
      const levres = [0, 1].map((k) => { const ge = new T.TorusGeometry(.075, .018, 8, 18, Math.PI); ge.rotateX(-Math.PI / 2); const a = m(ge, levre, 0, .012, 0, bo); a.rotation.y = vers + k * Math.PI; return a; });
      const dents = new T.InstancedMesh(new T.ConeGeometry(.009, .022, 6), dent, 5), X = new T.Matrix4(); for (let i = 0; i < 5; i++) { const a = vers + (i - 2) * .42; X.makeRotationX(Math.PI).setPosition(-Math.sin(a) * .064, .016, -Math.cos(a) * .064); dents.setMatrixAt(i, X); } bo.add(dents);
      const or2 = m(new T.TorusGeometry(.097, .007, 6, 24, Math.PI * 1.25).rotateX(-Math.PI / 2), laiton, t.x, .055, t.z, faceA); or2.rotation.y = vers + Math.PI * -.125;
      return { groupe: bo, levres, dents, t, mache: 0 };
    });
    for (const s of [-1, 1]) { const x = s * 1.64; m(new T.CylinderGeometry(.075, .075, .1, 28).rotateZ(Math.PI / 2), laiton, x, 0, 0); for (const [ray, ep, dx] of [[.062, .01, .055], [.036, .007, .062]]) m(new T.TorusGeometry(ray, ep, 8, 28).rotateY(Math.PI / 2), vieux, x + s * dx, 0, 0); m(new T.SphereGeometry(.022, 12, 8), laiton, x + s * .062, 0, 0); for (let k = 0; k < 8; k++) m(new T.SphereGeometry(.008, 6, 5), laiton, x + s * .052, Math.sin(k * .785) * .049, Math.cos(k * .785) * .049); }
    /* le bâti : quatre pieds tournés, cannelés, à griffes ; traverses ; le levier */
    const fixe = new T.Group(); objet.add(fixe);
    const profil = [[0, .05], [.055, .05], [.05, .08], [.036, .1], [.052, .13], [.044, .16], [.056, .2], [.095, .27], [.105, .33], [.088, .39], [.046, .45], [.04, .47], [.062, .5], [.05, .53], [.052, .56], [.072, .68], [.06, .7], [.092, .72], [.092, .8], [0, .8]].map((p) => new T.Vector2(...p));
    const pied = new T.LatheGeometry(profil, 64); { const p = pied.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i); let k = 1; if (y > .21 && y < .41) k = 1 + .1 * Math.abs(Math.sin(Math.atan2(z, x) * 8)) * Math.sin((y - .21) / .2 * Math.PI); else if (y > .55 && y < .69) k = 1 - .09 * Math.abs(Math.sin(Math.atan2(z, x) * 7)); p.setX(i, x * k); p.setZ(i, z * k); } pied.computeVertexNormals(); }
    const sol = o.sol === undefined ? -.84 : o.sol, ky = (-sol - .08) / .8, boule = new T.SphereGeometry(.045, 14, 10), doigt = new T.SphereGeometry(.022, 8, 6), bague = new T.TorusGeometry(1, .13, 6, 28).rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      for (const z of [-.66, .66]) {
        const x = s * 1.74, p = m(pied, acajou, x, sol, z, fixe); p.scale.y = ky;
        m(boule, laiton, x, sol + .045, z, fixe); for (let k = 0; k < 4; k++) { const a = k * 1.571 + .785, d = m(doigt, vieux, x + Math.cos(a) * .045, sol + .028, z + Math.sin(a) * .045, fixe); d.scale.set(1, 1.25, 1); }
        for (const [y, ray] of [[.15, .052], [.47, .05], [.71, .078]]) m(bague, laiton, x, sol + y * ky, z, fixe).scale.setScalar(ray);
        m(new T.SphereGeometry(.04, 14, 10), laiton, x, sol + .8 * ky + .025, z, fixe);
      }
      m(new T.BoxGeometry(.13, .1, 1.4), acajou, s * 1.74, -.13, 0, fixe);
      m(new T.BoxGeometry(.012, .012, 1.3), laiton, s * 1.81, -.13, 0, fixe);
      m(new T.SphereGeometry(.052, 16, 10), laiton, s * 1.74, -.055, 0, fixe);
      const vol = new T.TorusGeometry(.16, .022, 8, 24, Math.PI); for (const z of [-1, 1]) { const v = m(vol, acajou, s * 1.74, -.18, z * .47, fixe); v.rotation.set(Math.PI, Math.PI / 2, 0); }
      m(new T.BoxGeometry(.06, .06, 1.32), acajou, s * 1.74, sol + .2 * ky, 0, fixe);
    }
    m(new T.CylinderGeometry(.028, .028, 3.48, 12).rotateZ(Math.PI / 2), laiton, 0, sol + .2 * ky, 0, fixe);
    m(new T.SphereGeometry(.07, 18, 12), vieux, 0, sol + .2 * ky, 0, fixe);
    const levier = new T.Group(); levier.position.set(1.74, -.08, .62); levier.userData.vif = true; fixe.add(levier);
    m(new T.CylinderGeometry(.015, .022, .34, 10), laiton, 0, .17, 0, levier); m(new T.TorusGeometry(.022, .008, 6, 14).rotateX(Math.PI / 2), vieux, 0, .31, 0, levier);
    const pomme = m(new T.SphereGeometry(.058, 20, 14), phy({ color: 0x9c1424, roughness: .12, clearcoat: 1 }), 0, .36, 0, levier);
    levier.rotation.x = .55;
    BI.fondre(pivot); BI.fondre(fixe); BI.fondre(faceA);
    return { pivot, faceA, faceB, bouches, fixe, levier, pomme, franges, m, mats: { acajou, laiton, vieux, sombre, nacre } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
