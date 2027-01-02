/* Le billard · la table et le pays, en volumes. Repère : plan du tapis à y = 0, X long, Z vers le joueur. */
(function (r) {
  'use strict';
  const BI = r.BI;
  let T, g = 5; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const std = (o) => new T.MeshStandardMaterial(o);
  const bois = () => { const t = BI.toile(512, 64, (x, w, h) => { x.fillStyle = '#5a2414'; x.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { x.strokeStyle = alea() < .5 ? '#2a0d06' : '#8a4220'; x.globalAlpha = .1 + alea() * .35; x.lineWidth = .5 + alea() * 2.4; const y = alea() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + alea() * 14 - 7, w * .65, y + alea() * 14 - 7, w, y + alea() * 10 - 5); x.stroke(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const tapis = () => BI.toile(1024, 512, (x, w, h) => {
    const d = x.createRadialGradient(w * .5, h * .45, 40, w * .5, h * .5, w * .62); d.addColorStop(0, '#203a86'); d.addColorStop(1, '#0c153e'); x.fillStyle = d; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.fillStyle = alea() < .5 ? '#4a66b8' : '#050a24'; x.globalAlpha = .16; x.fillRect(alea() * w, alea() * h, 2, 1); }
    x.globalAlpha = .16; for (let i = 0; i < 26; i++) { const u = alea() * w, v = alea() * h, k = x.createRadialGradient(u, v, 0, u, v, 40 + alea() * 90); k.addColorStop(0, '#7a8cf0'); k.addColorStop(1, '#7a8cf000'); x.fillStyle = k; x.fillRect(0, 0, w, h); }
    const etoile = (u, v, s, a) => { x.globalAlpha = a; x.fillStyle = '#f5d98a'; x.beginPath(); for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4, d = k % 2 ? s * .28 : s; x.lineTo(u + Math.cos(q) * d, v + Math.sin(q) * d); } x.fill(); };
    for (let i = 0; i < 230; i++) etoile(alea() * w, alea() * h, 1 + alea() * 2.4, .25 + alea() * .5);
    for (let i = 0; i < 16; i++) etoile(alea() * w, alea() * h, 5 + alea() * 6, .85);
    x.strokeStyle = '#d9b260'; x.globalAlpha = .35; x.lineWidth = 1.5; for (const c of [[[150, 120], [196, 96], [238, 132], [300, 118], [322, 170]], [[700, 380], [742, 420], [806, 402], [850, 440]], [[780, 90], [826, 130], [884, 104]]]) { x.beginPath(); c.forEach((p, i) => { i ? x.lineTo(...p) : x.moveTo(...p); }); x.stroke(); c.forEach((p) => etoile(p[0], p[1], 5, .8)); x.globalAlpha = .35; }
    x.globalAlpha = .4; x.beginPath(); x.moveTo(w * .25, 0); x.lineTo(w * .25, h); x.setLineDash([3, 7]); x.stroke(); x.globalAlpha = 1;
  });
  const arrondi = (s, w, h, c) => { s.moveTo(-w + c, -h); s.lineTo(w - c, -h); s.quadraticCurveTo(w, -h, w, -h + c); s.lineTo(w, h - c); s.quadraticCurveTo(w, h, w - c, h); s.lineTo(-w + c, h); s.quadraticCurveTo(-w, h, -w, h - c); s.lineTo(-w, -h + c); s.quadraticCurveTo(-w, -h, -w + c, -h); return s; };
  const EP = BI.EP = .12;
  /* le plateau qui pivote : cadre d'acajou, chevilles de laiton, les deux faces ; renvoie { pivot, faceA, faceB, bouches, fixe, levier } */
  BI.table3d = (objet, o = {}) => {
    T = r.THREE;
    const bm = bois(), acajou = std({ map: bm, roughness: .24, metalness: .05, envMapIntensity: 1.1 }), laiton = std({ color: 0xd6a650, metalness: 1, roughness: .27 }), sombre = std({ color: 0x07060c, roughness: 1 });
    const pivot = new T.Group(), faceA = new T.Group(), faceB = new T.Group(); pivot.position.y = -EP / 2; faceA.position.y = EP / 2; faceB.position.y = -EP / 2; faceB.rotation.x = Math.PI; pivot.add(faceA, faceB); objet.add(pivot);
    const m = (geo, mat, x = 0, y = 0, z = 0, ou = pivot) => { const a = new T.Mesh(geo, mat); a.position.set(x, y, z); ou.add(a); return a; };
    const cadre = (w, h, wi, hi, bas, haut, mat, ou) => { const s = arrondi(new T.Shape(), w, h, .12), t = arrondi(new T.Path(), wi, hi, .035); s.holes.push(t); const ge = new T.ExtrudeGeometry(s, { depth: haut - bas - .024, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 6 }); ge.rotateX(-Math.PI / 2); ge.translate(0, bas + .012, 0); return m(ge, mat, 0, 0, 0, ou); };
    const L = 1.4, l = .7;
    cadre(1.59, .89, 1.475, .775, -EP / 2, EP / 2 + .06, acajou);      // la ceinture, commune aux deux faces
    cadre(1.591, .891, 1.57, .87, -.016, .016, laiton);
    m(new T.BoxGeometry(2.96, EP - .065, 1.56), sombre);
    /* face billard */
    const tm = std({ map: tapis(), roughness: .92, metalness: 0, envMapIntensity: .45 });
    const pl = new T.PlaneGeometry(2.95, 1.55); pl.rotateX(-Math.PI / 2); m(pl, tm, 0, 0, 0, faceA);
    const drap = std({ color: 0x1b2f72, roughness: .9, envMapIntensity: .5 });
    const bande = (ax, az, bx, bz, nx, nz) => { const q = .05, h = .052, e = .072, ux = (bx - ax), uz = (bz - az), n = Math.hypot(ux, uz), tx = ux / n * q, tz = uz / n * q;
      const P = [[ax, 0, az], [bx, 0, bz], [bx, h * .7, bz], [ax, h * .7, az], [ax - nx * e + tx * -.2, h, az - nz * e + tz * -.2], [bx - nx * e + tx * .2, h, bz - nz * e + tz * .2]];
      const F = [[0, 1, 2], [0, 2, 3], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2]], v = [];
      for (const f of F) { const [a, b, c] = f.map((i) => P[i]); const cx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), cz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); v.push(...(cy + cx * nx + cz * nz < 0 ? [a, c, b] : [a, b, c]).flat()); }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(v, 3)); ge.computeVertexNormals(); m(ge, drap, 0, 0, 0, faceA); };
    const M0 = BI.table(); for (const s of M0.segments) if (s.dos) bande(s.ax, s.az, s.bx, s.bz, s.nx, s.nz);
    /* les poches gourmandes : trou, collerette, deux lèvres qui mâchent */
    const levre = new T.MeshPhysicalMaterial({ color: 0x8c1830, roughness: .35, clearcoat: .6 }), dent = std({ color: 0xf4ecd8, roughness: .3 });
    const bouches = M0.trous.map((t) => {
      const bo = new T.Group(); bo.position.set(t.x, .002, t.z); faceA.add(bo);
      const disque = new T.CircleGeometry(.07, 24); disque.rotateX(-Math.PI / 2); m(disque, sombre, 0, .002, 0, bo);
      const vers = Math.atan2(t.x * .35, t.z);   // la bouche s'ouvre vers le tapis
      const levres = [0, 1].map((k) => { const ge = new T.TorusGeometry(.074, .017, 8, 18, Math.PI); ge.rotateX(-Math.PI / 2); const a = m(ge, levre, 0, .012, 0, bo); a.rotation.y = vers + k * Math.PI; return a; });
      const dg = new T.ConeGeometry(.009, .022, 6); const dents = new T.InstancedMesh(dg, dent, 5), X = new T.Matrix4(); for (let i = 0; i < 5; i++) { const a = vers + Math.PI / 2 * 0 + (i - 2) * .42; X.makeRotationX(Math.PI).setPosition(-Math.sin(a) * .064, .016, -Math.cos(a) * .064); dents.setMatrixAt(i, X); } bo.add(dents);
      return { groupe: bo, levres, dents, t, mache: 0 };
    });
    /* losanges de laiton sur la ceinture, des deux côtés */
    const los = new T.InstancedMesh(new T.OctahedronGeometry(.018), laiton, 36), X = new T.Matrix4(); let i = 0;
    for (const s of [-1, 1]) { for (const u of [-1.05, -.7, -.35, .35, .7, 1.05]) { X.makeScale(1, .35, 1).setPosition(u, EP / 2 + .06, s * .832); los.setMatrixAt(i++, X); } for (const u of [-.35, 0, .35]) { X.makeScale(1, .35, 1).setPosition(s * 1.532, EP / 2 + .06, u); los.setMatrixAt(i++, X); } }
    los.count = i; pivot.add(los);
    for (const s of [-1, 1]) { const c = new T.CylinderGeometry(.07, .07, .1, 24); c.rotateZ(Math.PI / 2); m(c, laiton, s * 1.63, 0, 0); const a = new T.TorusGeometry(.046, .009, 8, 20); a.rotateY(Math.PI / 2); m(a, laiton, s * 1.685, 0, 0); }
    /* le bâti, immobile : deux joues tournées et leurs pieds, le levier */
    const fixe = new T.Group(); objet.add(fixe);
    const profil = [[0, 0], [.1, 0], [.085, .05], [.05, .1], [.075, .2], [.09, .27], [.045, .34], [.04, .5], [.07, .6], [.055, .66], [.08, .72], [.08, .76], [0, .76]].map((p) => new T.Vector2(...p)), pied = new T.LatheGeometry(profil, 18), sol = o.sol === undefined ? -.84 : o.sol;
    for (const s of [-1, 1]) { for (const z of [-.6, .6]) { const p = m(pied, acajou, s * 1.72, sol, z, fixe); p.scale.y = (-sol - .1) / .76; } m(new T.BoxGeometry(.11, .09, 1.34), acajou, s * 1.72, -.12, 0, fixe); m(new T.SphereGeometry(.05, 16, 10), laiton, s * 1.72, -.05, 0, fixe); }
    const traverse = new T.CylinderGeometry(.03, .03, 3.44, 12); traverse.rotateZ(Math.PI / 2); m(traverse, laiton, 0, sol + .2, 0, fixe);
    const levier = new T.Group(); levier.position.set(1.72, -.08, .62); fixe.add(levier);
    const manche = m(new T.CylinderGeometry(.016, .022, .34, 10), laiton, 0, .17, 0, levier); manche.castShadow = false;
    const pomme = m(new T.SphereGeometry(.058, 20, 14), new T.MeshPhysicalMaterial({ color: 0xb01c28, roughness: .15, clearcoat: 1 }), 0, .36, 0, levier);
    levier.rotation.x = .55;
    return { pivot, faceA, faceB, bouches, fixe, levier, pomme, acajou, laiton, sombre, m };
  };
  /* le pays des billes, sur la face B */
  BI.pays3d = (t) => {
    const { faceB: f, laiton, acajou, sombre, m } = t, D = BI.decor, h = BI.hauteur;
    const ge = new T.PlaneGeometry(2.95, 1.55, 236, 124); ge.rotateX(-Math.PI / 2);
    const p = ge.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), sable = new T.Color(0xb39268), creux = new T.Color(0x2f7c9c), pont = new T.Color(0x9c5a2c), herbe = new T.Color(0x8a8a58), nuit = new T.Color(0x6a4f86);
    const surPont = (x, z) => x > D.pont.x0 && x < D.pont.x1 && Math.abs(z - D.pont.z) < D.pont.l, surTremplin = (x, z) => x > D.tremplin.x0 && x < D.tremplin.x1 && Math.abs(z - D.tremplin.z) < D.tremplin.l;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = h(x, z); p.setY(i, y);
      c.copy(sable);
      if (y < -.006) c.lerp(creux, Math.min(1, (-y - .006) * 80));
      if (y > .012) c.lerp(herbe, Math.min(.6, (y - .012) * 16));
      c.lerp(nuit, Math.max(0, Math.sin(x * 3.1 + z * 5) * Math.sin(z * 4.3 - x * 1.7)) * .25);
      if (surPont(x, z)) c.copy(pont).multiplyScalar(Math.floor(x * 24) % 2 ? 1 : .72);
      if (surTremplin(x, z)) c.copy(pont).multiplyScalar(Math.floor(x * 20) % 2 ? 1.1 : .8);
      const pente = (h(x + .012, z + .006) - h(x - .012, z - .006)) / .027; c.multiplyScalar((.93 + alea() * .14) * (1 + Math.max(-.45, Math.min(.35, pente * 1.5))));
      c.multiplyScalar(1 + .06 * Math.sin(x * 60 + Math.sin(z * 14) * 2.5));
      col.set([c.r, c.g, c.b], i * 3);
    }
    ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.computeVertexNormals();
    m(ge, std({ vertexColors: true, roughness: .95, envMapIntensity: .25 }), 0, 0, 0, f);
    const tube = (pts, ray, mat, seg = 40) => m(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q))), seg, ray, 8), mat, 0, 0, 0, f);
    /* l'eau de la gouttière */
    tube(D.gouttiere.map(([x, z]) => [x, h(x, z) - .005, z]), .012, std({ color: 0x48c8e0, emissive: 0x1a6a8a, roughness: .12, metalness: .1 }));
    const pts = []; for (const [zone, x0, x1] of [[D.pont, D.pont.x0 + .1, D.pont.x1 - .1], [D.tremplin, D.tremplin.x0 + .04, D.tremplin.x1]]) for (const s of [-1, 1]) { const z = zone.z + s * zone.l, A = []; for (let k = 0; k <= 8; k++) { const x = x0 + (x1 - x0) * k / 8; A.push([x, h(x, zone.z + s * (zone.l - .004)) + .038, z]); if (k % 2 === 0) pts.push([x, h(x, zone.z + s * (zone.l - .004)), z]); } tube(A, .006, laiton, 24); }
    const pot = new T.InstancedMesh(new T.CylinderGeometry(.006, .008, .045, 6), laiton, pts.length), X = new T.Matrix4(); pts.forEach((q, i) => { X.makeTranslation(q[0], q[1] + .02, q[2]); pot.setMatrixAt(i, X); }); f.add(pot);
    /* les trous, ourlés de laiton */
    for (const [x, z] of D.trous) { const y = h(x, z) + .004, d = new T.CircleGeometry(.042, 24); d.rotateX(-Math.PI / 2); m(d, sombre, x, y, z, f); const a = new T.TorusGeometry(.046, .008, 8, 24); a.rotateX(Math.PI / 2); m(a, laiton, x, y, z, f); }
    /* la tour en spirale : tourelle, rampe hélicoïdale, toit d'étoiles, toboggan */
    const Tr = D.tour, muraille = std({ color: 0xc96a4a, roughness: .8 }), nu = Math.PI * 2 - 1.1;
    const fut = new T.CylinderGeometry(Tr.r * .55, Tr.r * .68, Tr.h, 24); m(fut, muraille, Tr.x, Tr.h / 2, Tr.z, f);
    const bas = new T.CylinderGeometry(Tr.r, Tr.r * 1.04, .055, 36, 1, true, -Math.PI / 2 + .55, nu); bas.rotateY(0); m(bas, std({ color: 0xc96a4a, roughness: .8, side: T.DoubleSide }), Tr.x, .027, Tr.z, f);
    const helice = []; for (let k = 0; k <= 60; k++) { const u = k / 60, a = Math.PI + u * Math.PI * 5, ray = Tr.r * (.86 - .2 * u); helice.push([Tr.x + Math.cos(a) * ray, .02 + u * (Tr.h - .02), Tr.z + Math.sin(a) * ray]); }
    tube(helice, .012, laiton, 150);
    const toit = new T.ConeGeometry(Tr.r * .72, .17, 24); m(toit, std({ color: 0x24306e, roughness: .5, metalness: .2 }), Tr.x, Tr.h + .085, Tr.z, f); m(new T.OctahedronGeometry(.032), laiton, Tr.x, Tr.h + .2, Tr.z, f);
    for (let k = 0; k < 4; k++) { const a = 1.2 + k * 1.5, y = .09 + k * .055, ray = Tr.r * (.68 - .13 * y / Tr.h) + .002, fen = m(new T.PlaneGeometry(.028, .042), new T.MeshBasicMaterial({ color: 0xffc86a }), Tr.x + Math.cos(a) * ray, y, Tr.z + Math.sin(a) * ray, f); fen.rotation.y = Math.PI / 2 - a; }
    const s = Tr.sortie, toboggan = [helice[60], [Tr.x - .1, Tr.h * .86, Tr.z + .13], [s[0] + .16, .14, s[1] + .03], [s[0] + .02, .035, s[1]], [s[0] - .06, .03, s[1]]];
    tube(toboggan, .01, laiton, 40);
    /* fanions du parcours, et de petits riens */
    const drapeaux = D.drapeaux.map(([x, z], i) => { const y = h(x, z), gr = new T.Group(); gr.position.set(x, y, z - .085); f.add(gr); m(new T.CylinderGeometry(.004, .005, .17, 6), laiton, 0, .085, 0, gr); const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.085, -.028); s.lineTo(0, -.056); const fl = m(new T.ShapeGeometry(s), std({ color: 0xb01c28, emissive: 0x000000, side: T.DoubleSide, roughness: .7 }), 0, .17, 0, gr); return fl; });
    const cail = new T.InstancedMesh(new T.IcosahedronGeometry(.018, 0), std({ color: 0x8fa0c8, roughness: .3, metalness: .4 }), 40); for (let i = 0; i < 40; i++) { const x = (alea() - .5) * 2.7, z = (i < 20 ? -1 : 1) * (.62 + alea() * .07); X.makeRotationY(alea() * 6).scale(new T.Vector3(1, .6 + alea() * 1.6, 1)).setPosition(x, h(x, z) + .008, z); cail.setMatrixAt(i, X); } f.add(cail);
    const tri = [[-.62, .13], [-.2, .13], [-.41, -.16]]; const sillon = std({ color: 0xfff0c8, roughness: .6 });
    const triangle = new T.Group(); f.add(triangle); for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3], A = []; for (let k = 0; k <= 12; k++) { const x = a[0] + (b[0] - a[0]) * k / 12, z = a[1] + (b[1] - a[1]) * k / 12; A.push(new T.Vector3(x, h(x, z) + .003, z)); } triangle.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(A), 24, .0045, 5), sillon)); }
    return { drapeaux, triangle, tri, helice, toboggan, chemin: new T.CatmullRomCurve3([...helice, ...toboggan.slice(1)].map((q) => new T.Vector3(...q))) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
