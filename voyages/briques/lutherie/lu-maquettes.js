/* L’Orchestre impossible · les miniatures posées dans l'atelier (une par instrument, ~1,15 de haut, pieds en y = 0).
   Un instrument peut fournir la sienne (def.maquette) ; sinon on prend celle-ci. Formes simples, matières franches. */
'use strict';
(function () {
  const LU = window.LU = window.LU || {}; LU.instruments = LU.instruments || [];
  let T, M;
  function matieres(THREE) {
    if (M) return M;
    const std = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.5, metalness: 0 }, o || {}));
    M = {
      noyer: std(0x5a3019, { roughness: 0.42 }), noyerS: std(0x351b0d, { roughness: 0.55 }),
      laiton: std(0xd6a548, { metalness: 1, roughness: 0.27 }), cuivre: std(0xc4703f, { metalness: 1, roughness: 0.33 }),
      acier: std(0xd5d8de, { metalness: 1, roughness: 0.2 }),
      verre: new THREE.MeshStandardMaterial({ color: 0xcfe8ff, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.34, depthWrite: false }),
      eau: std(0x1fb5b0, { roughness: 0.12, transparent: true, opacity: 0.85, emissive: 0x06403e }),
      pierre: [0x77736d, 0x9c8a72, 0x55575c, 0x8f5a4c, 0x6e7562].map((c) => std(c, { roughness: 0.82, flatShading: false })),
      noir: std(0x0d0808, { roughness: 1 }), nacre: std(0xf3eee6, { roughness: 0.18, metalness: 0.35 }),
      cuir: std(0x7d1d20, { roughness: 0.62 }), papier: std(0xf0e2bc, { roughness: 0.9 }),
      lueur: std(0x2b1606, { emissive: 0xffb04a, emissiveIntensity: 1.15, roughness: 1 }),
      corde: std(0xffd98a, { emissive: 0xc98a20, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 }),
      meduse: std(0x8fb8ff, { emissive: 0x4a62ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.75, depthWrite: false }),
      meduseR: std(0xffa6d2, { emissive: 0xd2367e, emissiveIntensity: 0.9, transparent: true, opacity: 0.75, depthWrite: false })
    };
    /* les matières de l'atelier commun, si elles sont là : les miniatures sont du même bois que les instruments */
    const A = LU.atelier && LU.atelier.matieres;
    if (A) {
      try {
        M.noyer = A.noyer({ fil: 'x', ech: 0.6, teinte: 0xdcd2c8 }); M.noyerS = A.noyer({ fil: 'x', ech: 0.6, teinte: 0x8d7a6c });
        M.laiton = A.laiton(); M.cuivre = A.cuivre(); M.acier = A.acier(); M.cuir = A.cuir({ teinte: 0xb03a36 }); M.nacre = A.nacre();
        M.pierre = [0xd8d2ca, 0xe0c49c, 0x9a9ea6, 0xd08a74, 0xa8b496].map((t) => A.pierre({ teinte: t }));
      } catch (e) { console.warn('matières de l’atelier', e); }
    }
    return M;
  }
  const V = (x, y, z) => new T.Vector3(x, y, z || 0);
  const maille = (g, m, x, y, z, parent) => { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !m.transparent; o.receiveShadow = !m.transparent; if (parent) parent.add(o); return o; };
  const boite = (p, m, l, h, d, x, y, z) => maille(new T.BoxGeometry(l, h, d), m, x, y, z, p);
  const cyl = (p, m, r1, r2, h, x, y, z, n) => maille(new T.CylinderGeometry(r1, r2, h, n || 18), m, x, y, z, p);
  const boule = (p, m, r, x, y, z) => maille(new T.SphereGeometry(r, 20, 14), m, x, y, z, p);
  const tour = (p, m, profil, x, y, z, n) => maille(new T.LatheGeometry(profil.map((q) => new T.Vector2(q[0], q[1])), n || 24), m, x, y, z, p);
  const tube = (p, m, pts, r, n) => maille(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n || 40, r, 8, false), m, 0, 0, 0, p);
  const fil = (p, m, a, b, r) => { const d = b.clone().sub(a), o = cyl(p, m, r, r, d.length(), 0, 0, 0, 6); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); o.castShadow = false; return o; };

  const F = {
    arche(g) {
      cyl(g, M.noyerS, 0.42, 0.46, 0.09, 0, 0.045, 0, 32);
      const pts = [V(-0.14, 0.08), V(-0.34, 0.42), V(-0.36, 0.82), V(-0.18, 1.1), V(0.14, 1.16), V(0.4, 1.0)];
      tube(g, M.noyer, pts, 0.065, 48); tube(g, M.noyer, [V(-0.02, 0.08), V(-0.26, 0.3), V(-0.4, 0.62)], 0.038, 20);
      const c = new T.CatmullRomCurve3(pts);
      boule(g, M.laiton, 0.075, 0.4, 0.99, 0); boule(g, M.laiton, 0.07, 0.02, 0.2, 0.05);
      for (let i = 0; i < 7; i++) fil(g, M.corde, V(0.02 + i * 0.05, 0.16 + i * 0.012, 0.05), c.getPoint(0.95 - i * 0.075), 0.006);
    },
    galets(g) {
      boite(g, M.noyer, 1.36, 0.1, 0.42, 0, 0.13, 0); boite(g, M.noyerS, 0.1, 0.08, 0.46, -0.55, 0.04, 0); boite(g, M.noyerS, 0.1, 0.08, 0.46, 0.55, 0.04, 0);
      [[0.16, 0.24], [0.19, 0.3], [0.23, 0.38], [0.17, 0.28], [0.15, 0.22]].forEach(([r, h], i) => {
        const x = (i - 2) * 0.27, p = boule(g, M.pierre[i], 1, x, 0.18 + h, 0); p.scale.set(r * 0.86, h, r * 0.86);
        /* bouche de pierre : une fissure qui s'ouvre, jamais de lèvres */
        const trou = boule(g, M.noir, 1, x, 0.18 + h * 0.85, r * 0.79); trou.scale.set(r * 0.42, r * (i % 2 ? 0.26 : 0.16), r * 0.12); trou.rotation.z = (i - 2) * 0.09;
        for (const s of [-1, 1]) { const oe = boite(g, M.noir, r * 0.24, 0.012, 0.02, x + s * r * 0.3, 0.18 + h * 1.25, r * 0.8); oe.rotation.z = s * 0.14; }
      });
    },
    ombres(g) {
      boite(g, M.noyer, 1.24, 0.12, 0.34, 0, 0.1, 0); boite(g, M.noyer, 1.24, 0.14, 0.3, 0, 0.9, 0);
      for (let i = 0; i < 5; i++) boite(g, M.noyer, 0.06, 0.72, 0.26, -0.59 + i * 0.295, 0.5, 0);
      for (let i = 0; i < 4; i++) {
        const x = -0.442 + i * 0.295; boite(g, M.lueur, 0.24, 0.68, 0.02, x, 0.5, 0);
        const c = boule(g, M.noir, 0.072, x + (i < 2 ? -0.01 : 0.01), 0.5, 0.03); c.scale.z = 0.15;
        const e = cyl(g, M.noir, 0.045, 0.11, 0.26, x, 0.3, 0.02); e.scale.z = 0.12;
      }
      const f = maille(new T.CylinderGeometry(0.64, 0.64, 0.24, 24, 1, false, -Math.PI / 2, Math.PI), M.noyerS, 0, 0.92, 0, g); f.rotation.x = -Math.PI / 2; f.scale.z = 0.3;
      boule(g, M.nacre, 0.055, 0, 1.06, 0.14); boule(g, M.laiton, 0.045, -0.6, 1.02, 0); boule(g, M.laiton, 0.045, 0.6, 1.02, 0);
    },
    verres(g) {
      boite(g, M.noyer, 1.34, 0.16, 0.46, 0, 0.1, 0); boite(g, M.laiton, 1.36, 0.025, 0.48, 0, 0.185, 0);
      const h = [0.56, 0.7, 0.9, 0.72, 0.6], eau = [0.6, 0.45, 0.7, 0.35, 0.55];
      h.forEach((haut, i) => {
        const x = (i - 2) * 0.27, r = 0.075 + haut * 0.055;
        tour(g, M.verre, [[0.001, 0], [r * 0.7, 0], [r * 0.7, 0.012], [0.014, 0.03], [0.012, haut * 0.45], [r * 0.6, haut * 0.55], [r, haut * 0.74], [r * 0.96, haut]], x, 0.19, 0);
        const n = haut * 0.55 + haut * 0.45 * eau[i];
        tour(g, M.eau, [[0.001, haut * 0.53], [r * 0.56, haut * 0.57], [r * 0.9, Math.min(n, haut * 0.74)], [r * 0.9, n], [0.001, n]], x, 0.19, 0);
        maille(new T.TorusGeometry(r * 0.96, 0.006, 6, 24), M.acier, x, 0.19 + haut, 0, g).rotation.x = Math.PI / 2;
      });
    },
    carillon(g) {
      cyl(g, M.noyerS, 0.3, 0.34, 0.07, 0, 0.035, 0); fil(g, M.laiton, V(0, 0, -0.22), V(0, 1.18, -0.22), 0.022); fil(g, M.laiton, V(0, 1.18, -0.22), V(0, 1.14, 0), 0.016);
      const an = maille(new T.TorusGeometry(0.48, 0.03, 10, 48), M.laiton, 0, 1.0, 0, g); an.rotation.x = Math.PI / 2;
      maille(new T.TorusGeometry(0.2, 0.018, 8, 32), M.noyer, 0, 1.0, 0, g).rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; fil(g, M.laiton, V(0, 1.14, 0), V(Math.cos(a) * 0.48, 1.0, Math.sin(a) * 0.48), 0.006); }
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, x = Math.cos(a) * 0.48, z = Math.sin(a) * 0.48, q = (i / 4) | 0, l = 0.26 + (i % 4) * 0.08;
        fil(g, M.acier, V(x, 1.0, z), V(x, 0.82, z), 0.003);
        if (q === 0) tour(g, M.nacre, [[0.065, 0], [0.05, 0.02], [0.04, 0.08], [0.001, 0.11]], x, 0.72, z, 14);
        else if (q === 1) cyl(g, M.cuivre, 0.024, 0.024, l, x, 0.82 - l / 2, z, 10);
        else if (q === 2) boite(g, M.noyer, 0.05, l, 0.018, x, 0.82 - l / 2, z);
        else { const c = boule(g, M.pierre[1], 0.055, x, 0.76, z); c.scale.set(1, 0.85, 0.4); }
      }
    },
    grognon(g) {
      const tor = maille(new T.TorusGeometry(0.3, 0.085, 14, 40), M.cuivre, -0.2, 0.5, -0.08, g); tor.rotation.y = 0.2;
      const pav = tour(g, M.cuivre, [[0.07, 0], [0.08, 0.2], [0.13, 0.34], [0.27, 0.45], [0.3, 0.46]], -0.04, 0.72, 0.06, 30); pav.rotation.set(2.05, 0, -0.1);
      pav.material = M.cuivre.clone(); pav.material.side = T.DoubleSide;
      const tete = boule(g, M.cuivre, 0.21, -0.04, 0.76, 0.02); tete.scale.set(1.1, 0.9, 0.9);
      for (const s of [-1, 1]) {
        boule(g, M.nacre, 0.07, -0.04 + s * 0.09, 0.84, 0.19); boule(g, M.noir, 0.03, -0.04 + s * 0.085, 0.825, 0.252);
        const pa = boule(g, M.cuivre, 0.082, -0.04 + s * 0.09, 0.87, 0.19); pa.scale.set(1.1, 0.55, 1.05); pa.rotation.z = -s * 0.35;
      }
      for (let i = 0; i < 8; i++) boite(g, i % 2 ? M.cuir : M.noyerS, 0.045, 0.5 - (i % 2) * 0.05, 0.3 - (i % 2) * 0.04, 0.16 + i * 0.048, 0.56, -0.06);
      boite(g, M.cuir, 0.08, 0.52, 0.32, 0.58, 0.56, -0.06); for (let i = 0; i < 4; i++) boule(g, M.nacre, 0.022, 0.63, 0.42 + i * 0.09, 0.02);
      for (let i = 0; i < 3; i++) { cyl(g, M.laiton, 0.022, 0.022, 0.2, -0.13 + i * 0.09, 1.04, -0.06); cyl(g, M.laiton, 0.04, 0.04, 0.025, -0.13 + i * 0.09, 1.15, -0.06); }
      for (const [x, z] of [[-0.38, 0.1], [0.1, 0.18], [0.45, 0]]) { fil(g, M.cuivre, V(x * 0.7, 0.4, z * 0.4), V(x, 0.06, z), 0.035); const p = boule(g, M.laiton, 0.07, x, 0.05, z + 0.03); p.scale.set(1, 0.6, 1.3); }
    },
    manege(g) {
      cyl(g, M.laiton, 0.52, 0.55, 0.13, 0, 0.1, 0, 36); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; boule(g, M.nacre, 0.032, Math.cos(a) * 0.545, 0.1, Math.sin(a) * 0.545); }
      cyl(g, M.laiton, 0.025, 0.025, 1.0, 0, 0.66, 0); boule(g, M.laiton, 0.055, 0, 1.19, 0);
      const pts = []; for (let i = 0; i <= 96; i++) { const t = i / 96, a = t * Math.PI * 6, r = 0.48 - t * 0.28; pts.push(V(Math.cos(a) * r, 0.24 + t * 0.82, Math.sin(a) * r)); }
      tube(g, M.laiton, pts, 0.017, 140);
      for (let i = 0; i < 6; i++) {
        const t = 0.05 + i * 0.165, a = t * Math.PI * 6, r = 0.48 - t * 0.28, c = new T.Group(); c.position.set(Math.cos(a) * r, 0.34 + t * 0.82, Math.sin(a) * r); c.rotation.y = -a - Math.PI / 2; c.rotation.z = i % 2 ? 0.22 : 0.05; g.add(c);
        const co = boule(c, M.nacre, 0.04, 0, 0, 0); co.scale.set(1.75, 0.95, 0.85);
        tube(c, M.nacre, [V(0.045, 0.005), V(0.08, 0.04), V(0.09, 0.085)], 0.019, 8); /* l'encolure */
        const te = boule(c, M.nacre, 0.02, 0.113, 0.082, 0); te.scale.set(1.9, 0.95, 0.9); te.rotation.z = -0.6;
        for (const s of [-1, 1]) fil(c, M.nacre, V(0.082, 0.1, s * 0.009), V(0.078, 0.125, s * 0.013), 0.004);
        tube(c, M.laiton, [V(0.095, 0.1), V(0.06, 0.07), V(0.038, 0.03)], 0.007, 8); /* la crinière */
        tube(c, M.laiton, [V(-0.065, 0.01), V(-0.11, 0.02), V(-0.13, -0.035)], 0.009, 8); /* la queue */
        /* au galop : antérieurs levés, postérieurs tendus */
        for (const s of [-1, 1]) {
          tube(c, M.nacre, [V(0.045, -0.02, s * 0.022), V(0.095, -0.035, s * 0.024), V(0.082 + s * 0.012, -0.08, s * 0.024)], 0.0085, 8);
          tube(c, M.nacre, [V(-0.045, -0.02, s * 0.022), V(-0.078, -0.055, s * 0.024), V(-0.11 - s * 0.012, -0.072, s * 0.024)], 0.0085, 8);
        }
        fil(c, M.laiton, V(0, -0.12), V(0, 0.11), 0.005);
      }
      tube(g, M.laiton, [V(0.54, 0.1), V(0.68, 0.1), V(0.68, 0.24), V(0.77, 0.24)], 0.016, 30); cyl(g, M.noyer, 0.035, 0.035, 0.12, 0.83, 0.24, 0).rotation.z = Math.PI / 2;
    },
    rouleuse(g) {
      for (const s of [-1, 1]) { boite(g, M.noyer, 0.09, 0.42, 0.34, s * 0.64, 0.21, 0); boule(g, M.laiton, 0.05, s * 0.7, 0.34, 0); }
      const p = new T.Group(); p.position.set(0, 0.42, 0); p.rotation.x = 0.42; g.add(p);
      boite(p, M.noyerS, 1.24, 0.05, 0.7, 0, 0, 0);
      for (let i = 0; i < 11; i++) boite(p, M.acier, 0.06, 0.025, 0.3 - i * 0.014, -0.45 + i * 0.09, 0.06, 0.14);
      const rail = [V(-0.55, 0.36, -0.28), V(-0.2, 0.3, -0.05), V(0.05, 0.27, -0.3), V(0.35, 0.2, -0.08), V(0.55, 0.14, 0.12)];
      tube(p, M.laiton, rail, 0.012, 50); tube(p, M.laiton, rail.map((v) => v.clone().add(V(0, 0, 0.09))), 0.012, 50);
      const c = new T.CatmullRomCurve3(rail);
      for (const t of [0.08, 0.45, 0.82]) { const q = c.getPoint(t); boule(p, M.acier, 0.052, q.x, q.y + 0.045, q.z + 0.045); fil(p, M.laiton, V(q.x, 0, q.z), V(q.x, q.y - 0.02, q.z), 0.01); }
      tube(g, M.laiton, [V(0.45, 0.3, -0.3), V(0.45, 1.0, -0.3), V(0.1, 1.08, -0.3), V(-0.2, 1.0, -0.3)], 0.016, 30);
      for (let i = 0; i < 3; i++) { fil(g, M.acier, V(-0.14 + i * 0.2, 1.04, -0.3), V(-0.14 + i * 0.2, 0.94, -0.3), 0.004); tour(g, M.laiton, [[0.065 - i * 0.008, 0], [0.045, 0.03], [0.035, 0.085], [0.001, 0.1]], -0.14 + i * 0.2, 0.85, -0.3, 14); }
    },
    orage(g) {
      tour(g, M.noyerS, [[0.001, 0], [0.34, 0], [0.36, 0.05], [0.27, 0.1], [0.3, 0.17], [0.22, 0.2]], 0, 0, 0, 30);
      maille(new T.TorusGeometry(0.24, 0.028, 10, 36), M.laiton, 0, 0.2, 0, g).rotation.x = Math.PI / 2;
      [[-0.15, 0.62, 0.05, 0.14, M.meduse], [0.16, 0.86, -0.05, 0.17, M.meduseR], [0.13, 0.46, 0.1, 0.09, M.meduse]].forEach(([x, y, z, r, m]) => {
        maille(new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), m, x, y, z, g);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, px = x + Math.cos(a) * r * 0.7, pz = z + Math.sin(a) * r * 0.7; const t = tube(g, m, [V(px, y, pz), V(px + 0.03, y - r * 0.9, pz), V(px - 0.02, y - r * 1.8, pz + 0.02)], 0.007, 10); t.castShadow = false; }
      });
      const globe = boule(g, M.verre, 0.52, 0, 0.7, 0); globe.material = M.verre.clone(); globe.material.opacity = 0.2;
    },
    boite(g) {
      boite(g, M.noyer, 1.08, 0.32, 0.56, 0, 0.21, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) boule(g, M.laiton, 0.05, sx * 0.46, 0.045, sz * 0.22);
      boite(g, M.laiton, 1.1, 0.02, 0.58, 0, 0.375, 0); boite(g, M.noyerS, 0.96, 0.02, 0.46, 0, 0.39, 0);
      const cou = new T.Group(); cou.position.set(0, 0.38, -0.28); cou.rotation.x = -0.22; g.add(cou); boite(cou, M.noyer, 1.08, 0.66, 0.06, 0, 0.33, 0); boite(cou, M.cuir, 0.94, 0.52, 0.01, 0, 0.33, 0.036);
      const r = cyl(g, M.papier, 0.16, 0.16, 0.76, 0, 0.56, -0.04, 28); r.rotation.z = Math.PI / 2;
      for (let i = 0; i < 26; i++) { const a = 0.15 + (i * 0.37) % 1.3; boule(g, M.noir, 0.013, -0.33 + (i * 0.213) % 0.66, 0.56 + Math.sin(a) * 0.158, -0.04 + Math.cos(a) * 0.158); }
      for (const s of [-1, 1]) { const d = cyl(g, M.laiton, 0.17, 0.17, 0.04, s * 0.41, 0.56, -0.04); d.rotation.z = Math.PI / 2; boite(g, M.laiton, 0.04, 0.18, 0.1, s * 0.45, 0.47, -0.04); }
      boite(g, M.acier, 0.76, 0.03, 0.08, 0, 0.415, 0.2); for (let i = 0; i < 22; i++) boite(g, M.acier, 0.018, 0.012, 0.14 - i * 0.002, -0.36 + i * 0.0343, 0.45 + 0.02, 0.13).rotation.x = -0.5;
      tube(g, M.laiton, [V(0.45, 0.56, -0.04), V(0.66, 0.56, -0.04), V(0.66, 0.42, 0.05), V(0.74, 0.42, 0.05)], 0.018, 30); cyl(g, M.noyer, 0.035, 0.035, 0.12, 0.8, 0.42, 0.05).rotation.z = Math.PI / 2;
    }
  };

  /* une miniature = un maillage par matière : une poignée d'appels de dessin au lieu d'une centaine */
  function fondre(groupe) {
    groupe.updateMatrixWorld(true);
    const lots = new Map();
    groupe.traverse((o) => { if (!o.isMesh) return; if (!lots.has(o.material)) lots.set(o.material, []); lots.get(o.material).push(o); });
    const sortie = new T.Group();
    for (const [matiere, mailles] of lots) {
      const morceaux = mailles.map((o) => { const x = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); x.applyMatrix4(o.matrixWorld); return x; });
      const n = morceaux.reduce((s, x) => s + x.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let i = 0;
      for (const x of morceaux) { pos.set(x.attributes.position.array, i * 3); nor.set(x.attributes.normal.array, i * 3); if (x.attributes.uv) uv.set(x.attributes.uv.array, i * 2); i += x.attributes.position.count; x.dispose(); }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      const m = new T.Mesh(geo, matiere); m.castShadow = mailles.some((o) => o.castShadow); m.receiveShadow = !matiere.transparent; sortie.add(m);
      mailles.forEach((o) => o.geometry.dispose());
    }
    return sortie;
  }

  LU.maquettes = {
    matieres,
    creer(id, THREE) {
      T = THREE; matieres(THREE);
      const g = new THREE.Group();
      (F[id] || F.boite)(g);
      return fondre(g);
    }
  };
})();
