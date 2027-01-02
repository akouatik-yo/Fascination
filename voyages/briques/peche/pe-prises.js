/* La pêche · ce qu'on sort : le motif plat gonfle en objet de laine et de broderie. */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {}, N = 72, formes = {};
  const EPAIS = { bouton: .09, lettre: .06, cle: .07, lunettes: .05, cuillere: .08, geant: .07, tortue: .2, boite: .3, chaussette: .13, jumelle: .13, de: .22, nenuphar: .08, etoile: .17, canard: .22 };
  const METAL = { cle: 1, cuillere: 1, de: 1, lunettes: 1 };

  /* gonfler : l'épaisseur suit la distance au bord de la silhouette */
  function forme(T, id) {
    if (formes[id]) return formes[id];
    const c = document.createElement('canvas'); c.width = c.height = N + 1; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(PE.motif(id), 0, 0, N + 1, N + 1); const px = x.getImageData(0, 0, N + 1, N + 1).data, M = N + 1;
    const d = new Float32Array(M * M); for (let i = 0; i < M * M; i++) d[i] = px[i * 4 + 3] > 110 ? 99 : 0;
    const voir = (i, a, b, p) => { if (a >= 0 && b >= 0 && a < M && b < M) d[i] = Math.min(d[i], d[b * M + a] + p); else d[i] = Math.min(d[i], p); };
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { const i = b * M + a; if (d[i]) { voir(i, a - 1, b, 1); voir(i, a, b - 1, 1); voir(i, a - 1, b - 1, 1.41); voir(i, a + 1, b - 1, 1.41); } }
    for (let b = M - 1; b >= 0; b--) for (let a = M - 1; a >= 0; a--) { const i = b * M + a; if (d[i]) { voir(i, a + 1, b, 1); voir(i, a, b + 1, 1); voir(i, a + 1, b + 1, 1.41); voir(i, a - 1, b + 1, 1.41); } }
    const ep = EPAIS[id] || (PE.POISSONS.has(id) ? .38 : .2), pos = [], uv = [], ix = [], ha = Float32Array.from(d, (v) => { const q = Math.max(0, Math.min(1, (v - .6) / 15)); return ep * .5 * (PE.POISSONS.has(id) ? q * q * (3 - 2 * q) : Math.sqrt(q * (2 - q))); }), z = (i) => ha[i];
    for (let n = 0; n < 3; n++) { const av = Float32Array.from(ha); for (let i = M + 1; i < M * M - M - 1; i++) if (d[i] > 1.5) ha[i] = (av[i] * 4 + av[i - 1] + av[i + 1] + av[i - M] + av[i + M]) / 8; };
    for (const s of [1, -1]) for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { pos.push(a / N - .5, .5 - b / N, s * z(b * M + a)); uv.push(a / N, 1 - b / N); }
    for (const [s, o] of [[1, 0], [-1, M * M]]) for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const i = b * M + a; if (!(d[i] || d[i + 1] || d[i + M] || d[i + M + 1])) continue;
      const A = o + i, B = A + 1, C = A + M, D = C + 1; if (s > 0) ix.push(A, C, B, B, C, D); else ix.push(A, B, C, B, D, C);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    /* les petits poils de laine qui dépassent du bord */
    const p = [], cp = [], col = new T.Color();
    for (let b = 1; b < N; b++) for (let a = 1; a < N; a++) {
      const i = b * M + a; if (!d[i] || d[i] > 1.5) continue;
      const nx = d[i - 1] - d[i + 1], ny = d[i + M] - d[i - M], n = Math.hypot(nx, ny) || 1;
      for (let k = 0; k < 3; k++) { const u = a / N - .5 + (Math.random() - .5) / N, v = .5 - b / N + (Math.random() - .5) / N, L = (.008 + Math.random() * .022) * (PE.planche && PE.POISSONS.has(id) ? .45 : 1), w = (Math.random() - .5) * .04; col.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, T.SRGBColorSpace); p.push(u, v, 0, u + nx / n * L, v + ny / n * L, w * .6); cp.push(col.r, col.g, col.b, col.r * 1.5, col.g * 1.5, col.b * 1.5); }
    }
    const poils = new T.BufferGeometry(); poils.setAttribute('position', new T.Float32BufferAttribute(p, 3)); poils.setAttribute('color', new T.Float32BufferAttribute(cp, 3));
    return (formes[id] = { g, poils, base: Float32Array.from(pos), ep });
  }

  PE.volume = (T, id, tapis) => {
    const f = forme(T, id), t = tapis.texture(id), o = new T.Group(), taille = PE.PRISE[id].taille, corps = new T.Group(); o.add(corps);
    const mat = new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 5, alphaTest: .45, side: T.DoubleSide, roughness: METAL[id] ? .34 : .78, metalness: METAL[id] ? .55 : 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .13 });
    const g = f.g.clone(), m = new T.Mesh(g, mat); corps.add(m);
    corps.add(new T.LineSegments(f.poils, new T.LineBasicMaterial({ vertexColors: true })));
    const laiton = new T.MeshStandardMaterial({ color: 0xd8a84a, metalness: .85, roughness: .28 });
    if (id === 'boite') {   // une vraie boîte, qu'on ne sait pas ouvrir
      m.visible = false; corps.children[1].visible = false;
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8a2d4a'; x.fillRect(0, 0, 256, 256); x.drawImage(PE.motif(id), 64, 66, 192, 188, 0, 0, 256, 256);
      const tb = new T.CanvasTexture(c); tb.colorSpace = T.SRGBColorSpace;
      corps.add(new T.Mesh(new T.BoxGeometry(.64, .6, .42), new T.MeshStandardMaterial({ map: tb, bumpMap: tb, bumpScale: 5, roughness: .7, emissive: 0xffffff, emissiveMap: tb, emissiveIntensity: .13 })));
      for (const [w, h, p] of [[.09, .62, .44], [.66, .09, .44]]) corps.add(new T.Mesh(new T.BoxGeometry(w, h, p), new T.MeshStandardMaterial({ color: 0xd8a83c, roughness: .4, metalness: .4 })));
      for (const s of [-1, 1]) { const n = new T.Mesh(new T.TorusGeometry(.085, .025, 8, 18), laiton); n.position.set(s * .07, .34, 0); n.rotation.z = s * .5; corps.add(n); }
    }
    if (id === 'hamecons') for (const [x, y, s] of [[.4, -.05, 1], [.35, -.12, .8], [.41, .06, .9]]) {
      const h = new T.Group(), tige = new T.Mesh(new T.CylinderGeometry(.006, .006, .09, 6), laiton), croc = new T.Mesh(new T.TorusGeometry(.028, .006, 6, 16, 4), laiton); tige.position.y = -.04; croc.position.set(.028, -.085, 0); croc.rotation.z = Math.PI; h.add(tige, croc); h.position.set(x, y, .04); h.scale.setScalar(s); h.rotation.z = (x - .4) * 3; corps.add(h);
    }
    if (id === 'bouton') for (const s of [-1, 1]) { const a = new T.Mesh(new T.TorusGeometry(.355, .04, 10, 48), new T.MeshStandardMaterial({ color: 0xc9873a, roughness: .45 })); a.position.z = s * .035; corps.add(a); }
    corps.scale.setScalar(taille); o.userData = { corps, mat, geo: g, base: f.base, poisson: PE.POISSONS.has(id) || id === 'pieuvre', id };
    return o;
  };
  /* la queue qui frétille */
  PE.fretiller = (o, t, force) => {
    const u = o.userData; if (!u.poisson) return;
    const p = u.geo.attributes.position.array, b = u.base;
    for (let i = 0; i < p.length; i += 3) { const q = .5 - b[i]; p[i + 2] = b[i + 2] + Math.sin(t * 9 - q * 5) * .11 * q * q * force; }
    u.geo.attributes.position.needsUpdate = true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
