/* Les petites bêtes : cinq escargots à coquille précieuse, sept peluches. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, CC = r.CC = r.CC || {};
  const std = (T, o) => new T.MeshStandardMaterial(o);

  function peau(T, c) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = c.coque; x.fillRect(0, 0, 1024, 256);
    const ligne = (y, e, col) => { x.fillStyle = col; x.fillRect(0, y, 1024, e); };
    const pt = (a, b, ra, col) => { const g = x.createRadialGradient(a - ra * .3, b - ra * .3, 0, a, b, ra); g.addColorStop(0, '#fff'); g.addColorStop(.35, col); g.addColorStop(1, '#3a2030'); x.fillStyle = g; x.beginPath(); x.arc(a, b, ra, 0, 6.3); x.fill(); };
    for (let i = 0; i < 1024; i += 13) { x.fillStyle = `rgba(255,255,255,${.03 + Math.random() * .08})`; x.fillRect(i, 0, 5, 256); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(i + 7, 0, 3, 256); }
    if (c.motif === 'raies') for (let y = 20; y < 256; y += 42) { ligne(y, 7, c.filet); ligne(y + 12, 2, c.filet); }
    if (c.motif === 'nacre') for (let i = 0; i < 160; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 60); g.addColorStop(0, `hsla(${Math.random() * 360},75%,76%,.55)`); g.addColorStop(1, 'hsla(0,0%,100%,0)'); x.save(); x.translate(Math.random() * 1024, Math.random() * 256); x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.restore(); }
    if (c.motif === 'perles') for (let i = 12; i < 1024; i += 34) for (const y of [46, 128, 210]) pt(i + (y === 128 ? 17 : 0), y, 9, c.filet);
    if (c.motif === 'etoiles') for (let i = 0; i < 110; i++) { const a = Math.random() * 1024, b = Math.random() * 256, s = 4 + Math.random() * 10; x.fillStyle = c.filet; x.beginPath(); for (let k = 0; k < 10; k++) { const t = k * .628, q = k % 2 ? s * .42 : s; x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill(); }
    if (c.motif === 'cabochons') for (let i = 30; i < 1024; i += 74) { x.strokeStyle = c.filet; x.lineWidth = 7; x.beginPath(); x.ellipse(i, 128, 27, 44, 0, 0, 6.3); x.stroke(); pt(i, 128, 20, '#c04a18'); }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  /* un tuyau de rayon variable le long d'une courbe */
  function boyau(T, courbe, rayon, n = 60, c = 18) {
    const pos = [], uv = [], ix = [], F = courbe.computeFrenetFrames(n, false);
    for (let i = 0; i <= n; i++) { const p = courbe.getPointAt(i / n), ra = rayon(i / n); for (let j = 0; j <= c; j++) { const a = j / c * 6.2832, N = F.normals[i], B = F.binormals[i]; pos.push(p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * ra, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * ra, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * ra); uv.push(i / n, j / c); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const a = i * (c + 1) + j, b = a + c + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }

  /* l'escargot : environ 15 cm, tête vers +X, posé sur y = 0 */
  ES.escargot = (T, i) => {
    const c = ES.COUREURS[i], o = new T.Group(), V = (x, y, z) => new T.Vector3(x, y, z);
    const chair = std(T, { color: 0xf2c4a0, roughness: .42, emissive: 0x2a1008 }), or = std(T, { color: c.filet, metalness: .85, roughness: .24 });
    const pied = new T.Mesh(boyau(T, new T.CatmullRomCurve3([V(-.085, .004, 0), V(-.04, .016, 0), V(.02, .018, 0), V(.052, .028, 0), V(.066, .06, 0), V(.07, .072, 0)]), (u) => .003 + .019 * Math.sin(Math.PI * Math.min(1, u * .86 + .06)) ** .6 + (u > .93 ? -.006 * (u - .93) * 10 : 0)), chair); o.add(pied);
    const tete = new T.Mesh(new T.SphereGeometry(.0235, 24, 18), chair); tete.position.set(.07, .07, 0); o.add(tete);
    const semelle = new T.Mesh(new T.SphereGeometry(1, 24, 8), chair); semelle.scale.set(.085, .007, .027); semelle.position.set(-.004, .006, 0); o.add(semelle);
    const cornes = [];
    for (const s of [-1, 1]) {
      const h = new T.Group(); h.position.set(.074, .086, s * .01);
      const tige = new T.Mesh(new T.CylinderGeometry(.0032, .0045, .042, 10), chair); tige.position.y = .021;
      const oeil = new T.Mesh(new T.SphereGeometry(.0105, 18, 14), std(T, { color: 0xfff6e8, roughness: .2 })); oeil.position.y = .046;
      const pup = new T.Mesh(new T.SphereGeometry(.0058, 12, 10), std(T, { color: 0x1a0e20, roughness: .1 })); pup.position.set(.0065, .047, s * .001 + .006);
      const eclat = new T.Mesh(new T.SphereGeometry(.0017, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff })); eclat.position.set(.0095, .05, s * .001 + .0105);
      h.add(tige, oeil, pup, eclat); h.rotation.x = s * .28; h.rotation.z = -.22; o.add(h); cornes.push(h);
    }
    for (const s of [-1, 1]) { const joue = new T.Mesh(new T.SphereGeometry(.0055, 10, 8), std(T, { color: 0xf07a78, roughness: .6 })); joue.position.set(.084, .064, s * .016); o.add(joue); }
    const sourire = new T.Mesh(new T.TorusGeometry(.007, .0013, 6, 14, 2.4), std(T, { color: 0x7a2c30 })); sourire.position.set(.0932, .066, 0); sourire.rotation.set(0, 1.5708, 0); sourire.rotateZ(-2.77); o.add(sourire);
    /* la coquille : une spirale */
    const coq = new T.Group(), pts = [], TOURS = 2.6 * 6.2832;
    const pt = (u) => { const a = (u - 1) * TOURS - 1.9, k = Math.exp((u - 1) * 2.35); return V(Math.cos(-a) * .037 * k, Math.sin(-a) * .037 * k, (1 - k) * .012); };
    for (let k = 0; k <= 160; k++) pts.push(pt(k / 160));
    const courbe = new T.CatmullRomCurve3(pts), ray = (u) => { const a = (u * 160) | 0, p = pts[Math.min(160, a)]; return .0025 + .026 * Math.exp((courbe.getUtoTmapping(u) - 1) * 2.35); };
    const t = peau(T, c); t.repeat.set(3, 1);
    const email = new T.MeshPhysicalMaterial({ map: t, roughness: .22, metalness: .25, clearcoat: 1, clearcoatRoughness: .08, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 });
    coq.add(new T.Mesh(boyau(T, courbe, ray, 150, 24), email));
    for (const s of [-1, 1]) { const f = []; for (let k = 4; k <= 150; k += 2) { const u = k / 150, p = courbe.getPointAt(u); p.z += s * (ray(u) * .98); f.push(p); } coq.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(f), 120, .0019, 6), or)); }
    const bout = courbe.getPointAt(1), tg = courbe.getTangentAt(1), bord = new T.Mesh(new T.TorusGeometry(ray(1), .0032, 10, 36), or); bord.position.copy(bout); bord.quaternion.setFromUnitVectors(V(0, 0, 1), tg); coq.add(bord);
    const joyau = new T.Mesh(new T.OctahedronGeometry(.0085, 1), std(T, { color: c.filet, metalness: .6, roughness: .08, emissive: new T.Color(c.coque).multiplyScalar(.5) })); joyau.position.set(0, 0, .036); coq.add(joyau);
    coq.position.set(-.022, .067, 0); coq.rotation.z = .25; o.add(coq);
    /* le bouton du pari */
    const bouton = new T.Group(), nacre = std(T, { color: 0xe86a3a, roughness: .3, metalness: .2 }); bouton.add(new T.Mesh(new T.CylinderGeometry(.018, .018, .006, 24), nacre), new T.Mesh(new T.TorusGeometry(.015, .0028, 8, 28).rotateX(1.5708).translate(0, .003, 0), nacre));
    for (let k = 0; k < 4; k++) { const tr = new T.Mesh(new T.CylinderGeometry(.0028, .0028, .002, 8), std(T, { color: 0x2a1018 })); tr.position.set(Math.cos(k * 1.571 + .785) * .006, .0034, Math.sin(k * 1.571 + .785) * .006); bouton.add(tr); }
    bouton.position.set(-.02, .138, .004); bouton.rotation.set(.5, 0, -.15); bouton.visible = false; o.add(bouton);
    o.userData = { cornes, coq, bouton, tete: pied };
    return o;
  };

  /* ——— les peluches ——— */
  const ROBES = { lapin: [0xe9ddd0, 0xf2a8b0], ours: [0xb07a44, 0xe8caa0], renard: [0xd8682a, 0xf6ecdc], pieuvre: [0xb45aa0, 0xf0a8c8], chat: [0x6a6a9a, 0xe8e0f0], grenouille: [0x6aaa4a, 0xd8e890], elephant: [0x7aa0c0, 0xf0b8c0] };
  /* une boule de peluche : surface et poils courts */
  function touffe(T, ra, c, sx = 1, sy = 1, sz = 1, n = 500) {
    const g = new T.Group(), col = new T.Color(c);
    const m = new T.Mesh(new T.SphereGeometry(ra, 24, 18), std(T, { color: col, roughness: .96 })); m.scale.set(sx, sy, sz); g.add(m);
    const p = [], q = new T.Vector3(), nm = Math.round(n * Math.max(.3, ra / .09));
    const cp = [];
    for (let i = 0; i < nm; i++) { q.randomDirection(); const a = q.clone().multiplyScalar(ra * .98), b = q.clone().multiplyScalar(ra * (1.08 + Math.random() * .08)); b.x += (Math.random() - .5) * ra * .16; b.y -= Math.random() * ra * .12; p.push(a.x * sx, a.y * sy, a.z * sz, b.x * sx, b.y * sy, b.z * sz); const k = .9 + Math.random() * .6; cp.push(col.r, col.g, col.b, col.r * k, col.g * k, col.b * k); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(cp, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true })));
    return g;
  }
  /* assise sur y = 0, face vers +Z ; haute d'environ 36 cm × taille / 0,36 */
  CC.peluche = (T, espece) => {
    const [a, b] = ROBES[espece] || ROBES.ours, o = new T.Group(), corps = new T.Group(); o.add(corps);
    const mettre = (m, x, y, z, parent = corps) => { m.position.set(x, y, z); parent.add(m); return m; };
    const tete = new T.Group(); mettre(tete, 0, .235, .01);
    mettre(touffe(T, .09, a, 1, 1.12, .9), 0, .105, 0); mettre(touffe(T, .05, b, 1, 1.15, .5), 0, .1, .064);
    mettre(touffe(T, .095, a, 1.08, .95, .95), 0, 0, 0, tete);
    const noir = std(T, { color: 0x140a18, roughness: .08 }), blanc = new T.MeshBasicMaterial({ color: 0xffffff }), yeux = [];
    const gre = espece === 'grenouille';
    for (const s of [-1, 1]) {
      const e = new T.Group(); mettre(e, s * (gre ? .052 : .037), gre ? .092 : .012, gre ? .04 : .092, tete);
      if (gre) mettre(touffe(T, .032, a), 0, 0, -.012, e);
      mettre(new T.Mesh(new T.SphereGeometry(.0165, 18, 14), noir), 0, 0, gre ? .02 : 0, e); mettre(new T.Mesh(new T.SphereGeometry(.0048, 8, 6), blanc), .005, .007, gre ? .036 : .015, e); yeux.push(e);
      mettre(touffe(T, .033, a, 1, .8, 1.5), s * .07, .03, .06); mettre(touffe(T, .03, a, .85, 1.4, .85, 300), s * .095, .12, .035).rotation.z = s * .5;
      const joue = new T.Mesh(new T.CircleGeometry(.014, 16), new T.MeshBasicMaterial({ color: 0xff7090, transparent: true, opacity: .4, depthWrite: false })); mettre(joue, s * .06, -.02, .096, tete); joue.rotation.y = s * .55;
      if (espece === 'lapin') { const k = new T.Group(); mettre(k, s * .038, .072, -.01, tete); k.rotation.z = -s * (s < 0 ? .12 : .5); mettre(touffe(T, .027, a, 1, 3.1, .6), 0, .075, 0, k); mettre(touffe(T, .015, b, 1, 4, .4, 150), 0, .075, .014, k); }
      if (espece === 'ours') { mettre(touffe(T, .035, a, 1, 1, .6), s * .07, .075, -.01, tete); mettre(touffe(T, .019, b, 1, 1, .5), s * .07, .075, .012, tete); }
      if (espece === 'renard' || espece === 'chat') { const k = new T.Mesh(new T.ConeGeometry(.04, .085, 16), std(T, { color: a, roughness: .95 })); mettre(k, s * .058, .096, -.005, tete); k.rotation.z = -s * .4; const d = new T.Mesh(new T.ConeGeometry(.02, .048, 12), std(T, { color: b, roughness: .95 })); mettre(d, s * .056, .09, .024, tete); d.rotation.z = -s * .4; }
      if (espece === 'elephant') { mettre(touffe(T, .066, a, 1, 1.1, .22), s * .13, .01, -.01, tete).rotation.y = -s * .35; mettre(touffe(T, .044, b, 1, 1.1, .16, 200), s * .128, .01, .008, tete).rotation.y = -s * .35; }
    }
    if (espece === 'elephant') for (let i = 0; i < 6; i++) mettre(touffe(T, .03 - i * .0028, a, 1, 1, 1, 200), 0, -.022 - i * .022, .095 + i * .012 + (i > 3 ? (i - 3) * .012 : 0), tete);
    else if (espece === 'grenouille') { const m = new T.Mesh(new T.TorusGeometry(.044, .0032, 6, 30, 2.2), noir); mettre(m, 0, .012, .094, tete); m.rotation.z = -2.67; }
    else {
      if (espece !== 'pieuvre') mettre(touffe(T, .042, b, 1.2, .8, .7), 0, -.03, .074, tete);
      mettre(new T.Mesh(new T.SphereGeometry(.012, 12, 10), std(T, { color: espece === 'lapin' || espece === 'chat' ? 0xe0708a : 0x2a1418, roughness: .3 })), 0, -.018, espece === 'pieuvre' ? .094 : .106, tete);
      const s = new T.Mesh(new T.TorusGeometry(.014, .0024, 6, 16, 2.4), noir); mettre(s, 0, -.032, espece === 'pieuvre' ? .092 : .105, tete); s.rotation.z = -2.77;
    }
    if (espece === 'pieuvre') for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) { const t = -2.2 + i * .74; mettre(touffe(T, .032 - k * .005, k % 2 ? b : a, 1, .8, 1, 150), Math.sin(t) * (.08 + k * .034), .03 - k * .005, Math.cos(t) * (.08 + k * .034)); }
    if (espece === 'renard' || espece === 'chat') for (let k = 0; k < 5; k++) mettre(touffe(T, .03 + (espece === 'renard' ? .018 * Math.sin(k * .75) : 0), k === 4 ? b : a, 1, 1, 1, 220), .09 + Math.sin(k * .55) * .075, .035 + k * k * .008, -.06 + k * .012);
    /* le nœud au cou, et la couture */
    for (const s of [-1, 1]) { const n = new T.Mesh(new T.ConeGeometry(.022, .045, 12), std(T, { color: 0xc8243c, roughness: .5 })); mettre(n, s * .024, .168, .086); n.rotation.z = s * 1.5708; }
    mettre(new T.Mesh(new T.SphereGeometry(.012, 12, 10), std(T, { color: 0xe8b84a, metalness: .7, roughness: .3 })), 0, .168, .092);
    o.userData = { corps, tete, yeux };
    return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
