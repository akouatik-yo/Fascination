/* La pêche dans le tapis · le jeu : la canne, le pompon, le doigt, l'instant où le motif prend corps, le carnet. */
(function (r) {
  'use strict';
  const PE = r.PE = r.PE || {}, JX = r.JX;
  const lisse = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  let E = null;

  /* un tube qu'on retord à chaque image (canne, fil) */
  function tube(T, n, c, rayon, mat) {
    const p = new Float32Array((n + 1) * c * 3), nm = new Float32Array(p.length), col = new Float32Array(p.length).fill(1), ix = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < c; j++) { const a = i * c + j, b = i * c + (j + 1) % c; ix.push(a, b, a + c, b, b + c, a + c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nm, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ix);
    const m = new T.Mesh(g, mat); m.frustumCulled = false;
    const t = new T.Vector3(), u = new T.Vector3(), v = new T.Vector3(), y = new T.Vector3(0, 1, 0);
    m.tendre = (pt) => {
      for (let i = 0, k = 0; i <= n; i++) {
        const a = pt(Math.max(0, i - 1) / n), b = pt(Math.min(n, i + 1) / n), q = pt(i / n), ra = rayon(i / n);
        t.subVectors(b, a).normalize(); u.crossVectors(t, y).normalize(); v.crossVectors(u, t);
        for (let j = 0; j < c; j++, k += 3) { const an = j / c * 6.2832, cx = Math.cos(an), sy = Math.sin(an), x = u.x * cx + v.x * sy, yy = u.y * cx + v.y * sy, z = u.z * cx + v.z * sy; p[k] = q.x + x * ra; p[k + 1] = q.y + yy * ra; p[k + 2] = q.z + z * ra; nm[k] = x; nm[k + 1] = yy; nm[k + 2] = z; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
    return m;
  }

  /* la page seule : un coin de salle de jeu pour poser le tapis (dans la pièce, le décor calculé le remplace) */
  function coin(T, parent) {
    const bougies = [];
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.save(); x.translate(i * 64 + 32, j * 64 + 32); x.rotate((i + j) & 1 ? 1.5708 : 0); for (let k = 0; k < 4; k++) { const v = 44 + Math.random() * 24; x.fillStyle = `rgb(${v + 22},${v * .68},${v * .5})`; x.fillRect(-32, -32 + k * 16, 64, 15); } x.restore(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = T.SRGBColorSpace;
    const sol = new T.Mesh(new T.CircleGeometry(7.5, 48), new T.MeshStandardMaterial({ map: t, roughness: .42, metalness: .05, envMapIntensity: .5 })); sol.rotation.x = -Math.PI / 2; sol.position.y = -.004; parent.add(sol);
    /* ce qui traîne au bord : coussins de velours, cubes, piles de livres, bougies */
    const fibre = new T.CanvasTexture(PE.laine()); fibre.wrapS = fibre.wrapT = T.RepeatWrapping; fibre.repeat.set(6, 4);
    const velours = (c) => new T.MeshStandardMaterial({ color: c, roughness: .95, envMapIntensity: .5, bumpMap: fibre, bumpScale: 9, map: fibre }), or = new T.MeshStandardMaterial({ color: 0xd8a84a, metalness: .8, roughness: .3 });
    const coussin = (px, pz, ra, c, h = .42) => { const g = new T.SphereGeometry(ra, 36, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / ra, b = p.getY(i) / ra, d = p.getZ(i) / ra; p.setXYZ(i, Math.sign(a) * Math.abs(a) ** .7 * ra, Math.sign(b) * Math.abs(b) ** .8 * ra * h, Math.sign(d) * Math.abs(d) ** .7 * ra); } g.computeVertexNormals(); const q = new T.Mesh(g, velours(c)); q.position.set(px, ra * h, pz); q.rotation.y = px * 2.7; const n = new T.Mesh(new T.SphereGeometry(.04, 10, 8), or); n.position.y = ra * h; q.add(n); const l = new T.Mesh(new T.TorusGeometry(ra * .97, .012, 6, 48), or); l.rotation.x = 1.5708; q.add(l); parent.add(q); };
    coussin(-2.55, -1.6, .42, 0x8a1c30); coussin(-2.1, -2.35, .34, 0x23306a); coussin(2.5, -1.75, .45, 0x5a2466); coussin(1.7, -2.7, .3, 0xa86a20); coussin(-.9, -2.95, .36, 0x1e5a5a); coussin(3.0, -.7, .4, 0x8a1c30);
    const cb = document.createElement('canvas'); cb.width = cb.height = 128; const b2 = cb.getContext('2d'); b2.fillStyle = '#fff'; b2.fillRect(0, 0, 128, 128); b2.strokeStyle = '#a08050'; b2.lineWidth = 7; b2.strokeRect(10, 10, 108, 108); b2.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .6283 - 1.5708, ra = i % 2 ? 18 : 40; b2.lineTo(64 + Math.cos(a) * ra, 64 + Math.sin(a) * ra); } b2.closePath(); b2.fillStyle = '#ffe6a8'; b2.fill(); b2.stroke(); const bois = new T.CanvasTexture(cb); bois.colorSpace = T.SRGBColorSpace;
    for (const [px, py, pz, c] of [[-1.55, .11, -2.65, 0xb8323a], [-1.36, .11, -2.8, 0x2f6a9a], [-1.47, .33, -2.72, 0xd8a13a], [.75, .11, -2.85, 0x4f8a4a], [2.35, .11, -2.45, 0x2f6a9a]]) { const q = new T.Mesh(new T.BoxGeometry(.21, .21, .21), new T.MeshStandardMaterial({ color: c, roughness: .45, map: bois, bumpMap: bois, bumpScale: 2 })); q.position.set(px, py, pz); q.rotation.y = px * 5; parent.add(q); }
    for (const [px, pz] of [[.05, -3.0], [-2.75, -.75]]) [0x6a2030, 0x243a5a, 0x2f5a3a, 0x7a4a20].forEach((c, i) => { const q = new T.Mesh(new T.BoxGeometry(.5 - i * .04, .085, .34), new T.MeshStandardMaterial({ color: c, roughness: .6 })); q.position.set(px + (i & 1) * .03, .045 + i * .088, pz); q.rotation.y = i * .23; const t = new T.Mesh(new T.BoxGeometry(.49 - i * .04, .055, .01), new T.MeshStandardMaterial({ color: 0xf0e0bc, roughness: .8 })); t.position.z = .172; q.add(t); parent.add(q); });
    const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hx = hc.getContext('2d'), hg = hx.createRadialGradient(32, 32, 0, 32, 32, 32); hg.addColorStop(0, 'rgba(255,240,200,1)'); hg.addColorStop(.12, 'rgba(255,190,90,.75)'); hg.addColorStop(1, 'rgba(255,140,40,0)'); hx.fillStyle = hg; hx.fillRect(0, 0, 64, 64);
    const halo = new T.SpriteMaterial({ map: new T.CanvasTexture(hc), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
    for (const [px, pz, h] of [[-1.9, -2.75, .36], [-1.72, -2.95, .24], [.08, -3.0, .52], [1.15, -2.9, .3], [2.85, -1.2, .34], [-2.9, -1.15, .28]]) { const g = new T.Group(); g.position.set(px, 0, pz); const b = new T.Mesh(new T.CylinderGeometry(.035, .04, h, 12), new T.MeshStandardMaterial({ color: 0xf4e4c0, emissive: 0x8a5a20, roughness: .6 })); b.position.y = h / 2; const f = new T.Sprite(halo); f.scale.setScalar(.34); f.position.y = h + .05; const s = new T.Mesh(new T.CylinderGeometry(.075, .095, .025, 18), or); s.position.y = .012; g.add(b, f, s); parent.add(g); bougies.push(g); }
    /* le mur : hautes fenêtres de nuit, étagères de livres et de jouets, guirlandes */
    const m = document.createElement('canvas'); m.width = 1024; m.height = 512; const y = m.getContext('2d');
    const deg = (x0, y0, y1, liste) => { const g = y.createLinearGradient(x0, y0, x0, y1); liste.forEach(([k, c]) => g.addColorStop(k, c)); return g; };
    y.fillStyle = deg(0, 0, 512, [[0, '#0a0a1e'], [.55, '#1d1740'], [1, '#2c1830']]); y.fillRect(0, 0, 1024, 512);
    const lueur = (a, b, ra, co) => { const g = y.createRadialGradient(a, b, 0, a, b, ra); g.addColorStop(0, co); g.addColorStop(1, 'rgba(255,170,60,0)'); y.fillStyle = g; y.fillRect(a - ra, b - ra, ra * 2, ra * 2); };
    const ogive = (cx, w, bas, haut) => { y.beginPath(); y.moveTo(cx - w, bas); y.lineTo(cx - w, haut + w * 1.3); y.quadraticCurveTo(cx - w, haut + w * .3, cx, haut); y.quadraticCurveTo(cx + w, haut + w * .3, cx + w, haut + w * 1.3); y.lineTo(cx + w, bas); y.closePath(); };
    for (let i = 0; i < 4; i++) {
      const cx = i * 256 + 64;
      ogive(cx, 46, 400, 120); y.fillStyle = deg(0, 120, 400, [[0, '#0b1440'], [.7, '#1c3a78'], [1, '#27547e']]); y.fill(); y.save(); y.clip(); for (let k = 0; k < 40; k++) lueur(cx - 46 + Math.random() * 92, 125 + Math.random() * 230, 1.5 + Math.random() * 3, '#fff4d0'); y.restore();
      y.strokeStyle = '#6a3a26'; y.lineWidth = 7; ogive(cx, 46, 400, 120); y.stroke(); y.lineWidth = 3; y.beginPath(); y.moveTo(cx, 122); y.lineTo(cx, 400); for (const h of [230, 310]) { y.moveTo(cx - 46, h); y.lineTo(cx + 46, h); } y.stroke();
      for (const s of [-1, 1]) { y.fillStyle = deg(0, 110, 420, [[0, '#5a1224'], [1, '#86203a']]); y.beginPath(); y.moveTo(cx + s * 66, 112); y.lineTo(cx + s * 30, 112); y.quadraticCurveTo(cx + s * 44, 260, cx + s * 58, 300); y.quadraticCurveTo(cx + s * 40, 360, cx + s * 44, 414); y.lineTo(cx + s * 72, 414); y.closePath(); y.fill(); lueur(cx + s * 58, 300, 7, '#ffd070'); }
      const x0 = i * 256 + 142;
      y.fillStyle = '#2a1418'; y.fillRect(x0, 150, 166, 265);
      for (let e2 = 0; e2 < 4; e2++) { const bas = 208 + e2 * 66; y.fillStyle = '#7a4426'; y.fillRect(x0 - 4, bas, 174, 7); let u = x0 + 6; while (u < x0 + 156) { const v = Math.random(); if (v < .72) { const w = 6 + Math.random() * 9, h = 28 + Math.random() * 22; y.fillStyle = ['#8a2438', '#24487a', '#2e6a4a', '#b8862c', '#5a2a66', '#a8542a'][Math.random() * 6 | 0]; y.fillRect(u, bas - h, w, h); y.fillStyle = 'rgba(240,200,110,.7)'; y.fillRect(u, bas - h + 6, w, 2); u += w + 1; } else if (v < .86) { y.fillStyle = '#c8a060'; y.beginPath(); y.arc(u + 12, bas - 14, 13, 0, 6.3); y.arc(u + 12, bas - 33, 9, 0, 6.3); y.fill(); u += 28; } else { y.fillStyle = '#f0dcb0'; y.fillRect(u + 4, bas - 26, 6, 26); lueur(u + 7, bas - 32, 18, '#ffd080'); u += 20; } } }
    }
    for (let i = 0; i < 8; i++) { y.strokeStyle = '#3a2a20'; y.lineWidth = 1.5; y.beginPath(); y.moveTo(i * 128, 92); y.quadraticCurveTo(i * 128 + 64, 138, i * 128 + 128, 92); y.stroke(); for (let k = 1; k < 9; k++) { const t = k / 9; lueur(i * 128 + t * 128, 92 + 92 * t * (1 - t) + 3, 7, '#ffe0a0'); } }
    for (let i = 0; i < 16; i++) { y.fillStyle = '#3c1e22'; y.fillRect(i * 64 + 3, 418, 58, 94); y.strokeStyle = '#8a5432'; y.lineWidth = 2; y.strokeRect(i * 64 + 12, 430, 40, 70); }
    y.fillStyle = '#9a6a38'; y.fillRect(0, 414, 1024, 5);
    const flou = document.createElement('canvas'); flou.width = 1024; flou.height = 512; const z = flou.getContext('2d'); z.filter = 'blur(3.5px) brightness(.7) saturate(.85)'; z.drawImage(m, 0, 0);   // au loin, doux comme un fond de film
    const mt = new T.CanvasTexture(flou); mt.colorSpace = T.SRGBColorSpace; mt.wrapS = T.RepeatWrapping; mt.repeat.x = 2;
    const mur = new T.Mesh(new T.CylinderGeometry(7.5, 7.5, 5.8, 72, 1, true), new T.MeshBasicMaterial({ map: mt, side: T.BackSide })); mur.position.y = 2.9; parent.add(mur);
    return bougies;
  }

  function preparer(J) {
    const T = r.THREE, O = J.objet, e = E = { J, t: 0, gestes: null, montre: null, vol: [], tourne: 0, garde: [], clic: 0, corde: 0, ripa: 0 };
    const lu = J.lire() || {};
    e.tapis = PE.tapis(T, O, J.options.image || PE.IMAGE_TAPIS);
    e.P = PE.partie({ carnet: lu.carnet, heure: J.options.heure });
    e.bougies = J.options.seul ? coin(T, O) : [];
    if (J.options.geant) for (let i = 0; i < 4; i++) e.P.motifs[i].id = 'geant';

    /* la canne : bambou, viroles de laiton, petit moulinet */
    e.canne = tube(T, 24, 8, (u) => .028 - .019 * u + (u * 6 % 1 < .07 ? .005 : 0), new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .15 })); O.add(e.canne);
    { const col = e.canne.geometry.attributes.color; for (let i = 0; i <= 24; i++) for (let j = 0; j < 8; j++) { const u = i / 24, c = new T.Color(u < .2 ? 0x6a1822 : (i % 4 === 0 ? 0xd8a84a : 0xb98a44)); col.setXYZ(i * 8 + j, c.r, c.g, c.b); } }
    const laiton = new T.MeshStandardMaterial({ color: 0xd8a84a, metalness: .85, roughness: .25 });
    e.moulinet = new T.Group(); const tambour = new T.Mesh(new T.CylinderGeometry(.05, .05, .045, 20), laiton); tambour.rotation.z = 1.5708; const poignee = new T.Mesh(new T.SphereGeometry(.018, 10, 8), new T.MeshStandardMaterial({ color: 0xf2e6d0, roughness: .3 })); poignee.position.set(.035, .045, 0); e.moulinet.add(tambour, poignee); O.add(e.moulinet);
    e.fil = tube(T, 30, 4, () => .0035, new T.MeshBasicMaterial({ color: 0xf2e2c0 })); O.add(e.fil);

    /* le pompon */
    const pg = new T.IcosahedronGeometry(.055, 3), pp = pg.attributes.position, pc = [], v = new T.Vector3();
    const rouge = new T.Color(0xd83438), creme = new T.Color(0xf4e6c8), orc = new T.Color(0xe8b84a);
    const coul = (y) => (y > .012 ? rouge : y < -.012 ? creme : orc);
    const poils = [], pcol = [];
    for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); const k = 1 + .1 * Math.sin(v.x * 400) * Math.sin(v.y * 370 + v.z * 290); v.multiplyScalar(k); pp.setXYZ(i, v.x, v.y, v.z); const c = coul(v.y); pc.push(c.r, c.g, c.b); }
    for (let i = 0; i < 520; i++) { v.randomDirection().multiplyScalar(.052); const c = coul(v.y), q = v.clone().multiplyScalar(1.3 + Math.random() * .3); q.x += (Math.random() - .5) * .016; poils.push(v.x, v.y, v.z, q.x, q.y, q.z); pcol.push(c.r, c.g, c.b, c.r * 1.3, c.g * 1.3, c.b * 1.3); }
    pg.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); pg.computeVertexNormals();
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(poils, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(pcol, 3));
    e.pompon = new T.Group(); const boule = new T.Mesh(pg, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, emissive: 0x3a1008 })); const anneau = new T.Mesh(new T.TorusGeometry(.018, .005, 6, 14), laiton); anneau.position.y = .07; e.pompon.add(boule, new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true })), anneau); O.add(e.pompon);
    e.ombres = J.ombres(2);

    /* la visée : un rond de points d'or cousus */
    const viseur = new T.Group(); const pt = new T.SphereGeometry(.014, 6, 4), pm = new T.MeshBasicMaterial({ color: 0xffd880 });
    for (let i = 0; i < 16; i++) { const m = new T.Mesh(pt, pm); m.position.set(Math.cos(i * .3927) * .17, 0, Math.sin(i * .3927) * .17); viseur.add(m); }
    viseur.visible = false; O.add(viseur); e.viseur = viseur;

    /* les fils qui retiennent encore la prise, et les paillettes d'or */
    const nf = 30, fils = new T.BufferGeometry(); fils.setAttribute('position', new T.BufferAttribute(new Float32Array(nf * 6), 3));
    e.fils = new T.LineSegments(fils, new T.LineBasicMaterial({ color: 0xc8a060, transparent: true })); e.fils.visible = false; e.fils.frustumCulled = false; O.add(e.fils);
    e.graines = Array.from({ length: nf }, () => [Math.random() - .5, Math.random() - .5, Math.random()]);
    const ng = 130, gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(new Float32Array(ng * 3), 3));
    e.paillettes = new T.Points(gg, new T.PointsMaterial({ color: 0xffe0a0, size: .016, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); e.paillettes.frustumCulled = false; e.paillettes.visible = false; O.add(e.paillettes);
    e.grains = Array.from({ length: ng }, () => ({ p: new T.Vector3(), v: new T.Vector3(), a: 0 }));

    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,214,130,.85)'); g.addColorStop(.35, 'rgba(255,180,90,.38)'); g.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      e.halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); e.halo.scale.setScalar(1.3); e.halo.visible = false; O.add(e.halo); }
    /* les fils qui pendent sous la prise, et les gouttes de laine qui en tombent */
    { const nb = 14, ns = 6, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(nb * ns * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(nb * ns * 6), 3));
      e.pend = new T.LineSegments(g, new T.LineBasicMaterial({ vertexColors: true })); e.pend.frustumCulled = false; e.pend.visible = false; O.add(e.pend);
      e.brins = Array.from({ length: nb }, () => ({ bout: 0, long: 0, p: Array.from({ length: ns + 1 }, () => new T.Vector3()), q: Array.from({ length: ns + 1 }, () => new T.Vector3()) }));
      const gg2 = new T.SphereGeometry(.011, 10, 8), pp2 = gg2.attributes.position; for (let i = 0; i < pp2.count; i++) if (pp2.getY(i) > .005) pp2.setXYZ(i, pp2.getX(i) * .45, pp2.getY(i) * 1.9, pp2.getZ(i) * .45); gg2.computeVertexNormals();
      e.gouttes = new T.InstancedMesh(gg2, new T.MeshStandardMaterial({ roughness: .8, emissive: 0x221108 }), 22); e.gouttes.frustumCulled = false; O.add(e.gouttes);
      e.gts = Array.from({ length: 22 }, () => ({ a: 0, p: new T.Vector3(), v: 0 })); const M0 = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 22; i++) { e.gouttes.setMatrixAt(i, M0); e.gouttes.setColorAt(i, new T.Color(0xe8a060)); } }
    /* le panier au bord */
    const osier = new T.MeshStandardMaterial({ color: 0x9a6a34, roughness: .7 }), panier = new T.Group();
    for (let i = 0; i < 6; i++) { const t = new T.Mesh(new T.TorusGeometry(.17 + i * .013, .016, 6, 40), osier); t.rotation.x = 1.5708; t.position.y = .02 + i * .025; panier.add(t); }
    const fond = new T.Mesh(new T.CircleGeometry(.18, 30), new T.MeshStandardMaterial({ color: 0x5a1a28, roughness: .9 })); fond.rotation.x = -1.5708; fond.position.y = .03; panier.add(fond);
    panier.position.set(1.38, 0, .5); O.add(panier); e.panier = panier; e.contenu = new T.Group(); panier.add(e.contenu); e.ombresP = J.ombres(1); e.ombresP.poser(0, 1.38, .018, .5, .34, 1);
    for (const id of e.P.carnet.garde.slice(-4)) dansPanier(id);
    habillage(J);
    avancer(1 / 30, J);
  }

  function dansPanier(id) {
    const T = r.THREE, e = E, o = PE.volume(T, id, e.tapis, true), i = e.contenu.children.length % 6;
    o.scale.setScalar(.62); o.position.set(Math.cos(i * 2.3) * .08, .13 + i * .022, Math.sin(i * 2.3) * .08); o.rotation.set(-1.1 + (i % 3) * .2, 0, i * 1.9);
    e.contenu.add(o); while (e.contenu.children.length > 4) { const v = e.contenu.children[0]; e.contenu.remove(v); v.userData.liberer(); }
  }

  /* ——— les boutons et le carnet, par-dessus ——— */
  const ICONES = {
    carnet: '<path d="M7 6h11a3 3 0 013 3v17H10a3 3 0 01-3-3z"/><path d="M21 9h4v17h-4M11 6v20" /><path d="M13 13l3-2 3 2-3 2z"/>',
    garder: '<path d="M5 14h22l-3 12H8z"/><path d="M9 14c0-12 14-12 14 0M11 18v5M16 18v5M21 18v5"/>',
    lacher: '<path d="M4 20q4-4 8 0t8 0t8 0M4 26q4-4 8 0t8 0t8 0"/><path d="M16 4v11M11 11l5 5 5-5"/>',
    fermer: '<path d="M9 9l14 14M23 9L9 23"/>'
  };
  function habillage(J) {
    const e = E, h = document.createElement('div'); h.className = 'pe-habit';
    h.innerHTML = `<style>.pe-habit{position:absolute;inset:0;pointer-events:none;font-family:Georgia,serif;color:#f6e7c4}
.pe-b{pointer-events:auto;position:absolute;width:58px;height:58px;border-radius:50%;border:2px solid #e0b45c;background:radial-gradient(circle at 35% 30%,#4a2a52,#1c1230);box-shadow:0 4px 14px #0009,inset 0 0 0 3px #2a1838;padding:9px;cursor:pointer;transition:opacity .4s,transform .25s}
.pe-b svg{width:100%;height:100%;fill:none;stroke:#f3cf82;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.pe-b.cache{opacity:0;pointer-events:none;transform:scale(.6)}
.pe-carnet{pointer-events:auto;position:absolute;inset:5% 8%;border-radius:18px;background:#2a1a34f2;border:3px double #e0b45c;box-shadow:0 12px 40px #000c;overflow:auto;padding:14px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px;align-content:start}
.pe-carnet figure{margin:0;text-align:center;font-size:11px;line-height:1.25;background:#14233c;border-radius:12px;padding:6px 4px;border:1px dashed #e0b45c66}
.pe-carnet canvas{width:72px;height:72px}.pe-carnet figure.inconnu{opacity:.45}
.pe-nom{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;padding:4px 20px;border-radius:20px;background:#1c1230cc;border:1px solid #e0b45c88;top:5%;text-align:center;font-size:22px;font-style:italic;text-shadow:0 2px 8px #000;transition:opacity .5s}
.pe-geste{position:absolute;right:24%;bottom:6%;width:14px;height:14px;border-radius:50%;background:#ffd880;box-shadow:0 0 14px #ffd880;animation:pe-tire 2.2s ease-in-out infinite}
@keyframes pe-tire{0%{transform:translateY(-90px);opacity:0}20%{opacity:.95}80%{opacity:.6}100%{transform:translateY(0);opacity:0}}
@media(max-height:480px){.pe-b{width:48px;height:48px;padding:7px}.pe-nom{font-size:17px}}</style>
<div class="pe-nom" style="opacity:0"></div><div class="pe-geste"></div>`;
    const bouton = (nom, css, titre, f) => { const b = document.createElement('button'); b.className = 'pe-b'; b.setAttribute('aria-label', titre); b.style.cssText = css; b.innerHTML = `<svg viewBox="0 0 32 32">${ICONES[nom]}</svg>`; b.addEventListener('click', (ev) => { ev.stopPropagation(); f(); }); h.appendChild(b); return b; };
    e.bCarnet = bouton('carnet', 'left:16px;bottom:16px', 'Le carnet', () => feuilleter());
    e.bGarder = bouton('garder', 'left:calc(50% - 78px);bottom:14px', 'Garder', () => garder());
    e.bLacher = bouton('lacher', 'left:calc(50% + 20px);bottom:14px', 'Relâcher', () => relacher());
    e.bGarder.classList.add('cache'); e.bLacher.classList.add('cache');
    e.nom = h.querySelector('.pe-nom'); e.geste = h.querySelector('.pe-geste');
    J.hote.appendChild(h); e.habit = h;
  }
  function feuilleter() {
    const e = E; if (e.page) { e.page.remove(); e.page = null; return; }
    const d = document.createElement('div'); d.className = 'pe-carnet';
    for (const p of PE.PRISES) {
      const vu = e.P.carnet.vu[p.id], f = document.createElement('figure'), c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d');
      x.drawImage(PE.motif(p.id), 0, 0, 144, 144);
      if (!vu) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#6a6a9a'; x.fillRect(0, 0, 144, 144); f.className = 'inconnu'; }
      f.appendChild(c); const l = document.createElement('figcaption'); l.textContent = vu ? p.nom + (vu > 1 ? ' · ' + vu : '') : '…'; f.appendChild(l); d.appendChild(f);
    }
    d.addEventListener('click', feuilleter); e.habit.appendChild(d); e.page = d;
  }

  /* ——— le moment : le motif prend corps ——— */
  const presentation = () => { const T = r.THREE, J = E.J; const m = J.objet.matrixWorld.clone().invert(); const f = new T.Vector3(0, -.14, .5).unproject(J.cam).sub(J.cam.position).normalize().multiplyScalar(1.15).add(J.cam.position); return f.applyMatrix4(m); };
  function sortir(id, x, z) {
    const T = r.THREE, e = E, o = PE.volume(T, id, e.tapis); e.J.objet.add(o); e.grand = Math.max(1, Math.min(1.75, .58 / PE.PRISE[id].taille));
    const qPlat = new T.Quaternion().setFromEuler(new T.Euler(-1.5708, 0, 1.2, 'YXZ'));
    const p = presentation(), cam = e.J.cam.position.clone().applyMatrix4(e.J.objet.matrixWorld.clone().invert());
    const face = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(cam, p, new T.Vector3(0, 1, 0)));
    o.position.set(x, e.tapis.hauteur(x, z) + .02, z); o.quaternion.copy(qPlat); o.userData.corps.scale.z = .001;
    pendre(o); e.montre = { o, id, tang: 0, libre: 0, t: 0, de: o.position.clone(), a: p, qPlat, face, lacet: 0, vit: 0, etat: 'sort' };
    e.tapis.ride(x, z, .026); eclat(x, .05, z, 90, .9);
    JX.son.bruit({ f: 500, f2: 2600, d: 1.3, v: .12, q: 3, attaque: .5 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => JX.son.note({ f, d: 1.1, v: .09, retard: .35 + i * .13, forme: 'triangle' }));
  }
  function eclat(x, y, z, n, v) { let k = 0; for (const g of E.grains) { if (g.a > 0) continue; g.p.set(x + (Math.random() - .5) * .25, y, z + (Math.random() - .5) * .25); g.v.set((Math.random() - .5) * v, Math.random() * v, (Math.random() - .5) * v); g.a = .7 + Math.random() * 1.1; if (++k >= n) break; } }
  function pendre(o) {
    const e = E, T = r.THREE, bords = o.userData.bords, col = e.pend.geometry.attributes.color.array, c = new T.Color(); if (!bords.length) return;
    const tri = bords.slice().sort((a, b) => a[0] - b[0]);
    e.brins.forEach((br, i) => {
      br.bout = tri[Math.floor((i + .5) / e.brins.length * tri.length)]; br.long = .018 + Math.random() * .03; br.neuf = true;
      c.setHex(i % 4 === 0 ? 0xf2d488 : br.bout[2]);
      for (let k = 0; k < 12; k++) col.set([c.r, c.g, c.b], (i * 6 * 2 + k) * 3);
    });
    e.pend.geometry.attributes.color.needsUpdate = true;
  }
  function pendiller(dt) {
    const e = E, m = e.montre; e.pend.visible = !!(m && m.etat !== 'rend');
    if (e.pend.visible) {
      const o = m.o, T = r.THREE, corps = o.userData.corps, inv = e.J.objet.matrixWorld.clone().invert(), pos = e.pend.geometry.attributes.position.array, v = new T.Vector3();
      o.updateMatrixWorld(true);
      e.brins.forEach((br, i) => {
        if (!br.bout) return;
        const a = v.set(br.bout[0], br.bout[1], 0).applyMatrix4(corps.matrixWorld).applyMatrix4(inv), P = br.p, Q = br.q, n = P.length;
        if (br.neuf) { br.neuf = false; for (let k = 0; k < n; k++) { P[k].copy(a); P[k].y -= k * br.long * .3; Q[k].copy(P[k]); } }
        P[0].copy(a);
        for (let k = 1; k < n; k++) { const x = P[k].x, y = P[k].y, z = P[k].z; P[k].x += (x - Q[k].x) * .92 + Math.sin(e.t * 2.3 + i) * .0003; P[k].y += (y - Q[k].y) * .92 - dt * dt * 3.2; P[k].z += (z - Q[k].z) * .92; Q[k].set(x, y, z); }
        for (let t = 0; t < 2; t++) for (let k = 1; k < n; k++) { const d = v.subVectors(P[k], P[k - 1]), l = d.length() || 1e-6; P[k].copy(P[k - 1]).addScaledVector(d, br.long / l); }
        for (let k = 0; k < n - 1; k++) pos.set([P[k].x, P[k].y, P[k].z, P[k + 1].x, P[k + 1].y, P[k + 1].z], (i * (n - 1) + k) * 6);
        const goutte = m.etat === 'sort' ? .06 : .004;
        if (Math.random() < goutte) { const j = e.gts.findIndex((g) => g.a <= 0); if (j >= 0) { const g = e.gts[j]; g.a = 2; g.v = 0; g.p.copy(P[n - 1]); e.gouttes.setColorAt(j, new T.Color(br.bout[2])); e.gouttes.instanceColor.needsUpdate = true; } }
      });
      e.pend.geometry.attributes.position.needsUpdate = true;
    }
    const M = new r.THREE.Matrix4(); let n = 0;
    e.gts.forEach((g, j) => {
      if (g.a <= 0) return; n++;
      g.v += dt * 2.2; g.p.y -= g.v * dt; g.a -= dt;
      if (g.p.y <= e.tapis.hauteur(g.p.x, g.p.z) + .008) { g.a = 0; e.tapis.ride(g.p.x, g.p.z, .006); if (Math.random() < .6) JX.son.note({ f: 900 + Math.random() * 700, f2: 1900, d: .07, v: .05 }); }
      e.gouttes.setMatrixAt(j, g.a > 0 ? M.makeTranslation(g.p.x, g.p.y, g.p.z) : M.makeScale(0, 0, 0)); e.gouttes.instanceMatrix.needsUpdate = true;
    });
  }
  function garder() {
    const e = E, m = e.montre; if (!m || m.etat !== 'la') return;
    e.P.garder(); m.etat = 'panier'; m.t = 0; m.de.copy(m.o.position); boutons(false); JX.son.note({ f: 660, f2: 990, d: .25, v: .16 }); e.J.garder(); e.J.demander();
  }
  function relacher() {
    const e = E, m = e.montre; if (!m || m.etat !== 'la') return;
    m.etat = 'rend'; m.t = 0; m.de.copy(m.o.position); m.cible = new (r.THREE.Vector3)(e.P.bouchon.x * .6, .03, e.P.bouchon.z * .6); boutons(false); JX.son.note({ f: 520, f2: 260, d: .5, v: .14 }); e.J.demander();
  }
  function boutons(oui) { const e = E; e.bGarder.classList.toggle('cache', !oui); e.bLacher.classList.toggle('cache', !oui); e.bCarnet.classList.toggle('cache', oui); e.nom.style.opacity = oui ? 1 : 0; }

  function montrer(dt) {
    const e = E, m = e.montre, o = m.o, T = r.THREE, corps = o.userData.corps, taille = PE.PRISE[m.id].taille; m.t += dt;
    const gr = m.etat === 'sort' ? 1 + (e.grand - 1) * lisse(m.t / 1.8) : m.etat === 'rend' ? 1 + (e.grand - 1) * (1 - lisse(m.t / .9)) : e.grand;
    if (m.etat !== 'panier') o.scale.setScalar(gr);
    e.halo.visible = true; e.halo.material.opacity = (m.etat === 'sort' ? lisse((m.t - .6) / 1.4) : m.etat === 'la' ? 1 : 1 - lisse(m.t * 2)) * (.4 + .04 * Math.sin(e.t * 2));
    e.halo.position.copy(m.a).addScaledVector(m.a.clone().sub(e.J.cam.position.clone().applyMatrix4(e.J.objet.matrixWorld.clone().invert())).normalize(), .35);
    PE.fretiller(o, e.t, m.etat === 'sort' ? 1.3 : .35 + .6 * Math.max(0, Math.sin(e.t * .8)) ** 6);
    const fp = e.fils.geometry.attributes.position.array; e.fils.visible = false;
    if (m.etat === 'sort') {
      const k = m.t / 2.2, monte = lisse((k - .12) / .8), gonfle = lisse((k - .15) / .5);
      o.position.lerpVectors(m.de, m.a, monte); o.position.y += Math.sin(Math.PI * monte) * .22 + Math.sin(m.t * 26) * .008 * (1 - monte);
      o.quaternion.slerpQuaternions(m.qPlat, m.face, lisse((k - .25) / .7)); o.rotateY(Math.sin(monte * Math.PI) * .45); o.userData.mat.emissiveIntensity = .13 + .6 * Math.sin(Math.PI * lisse(k * 1.15));
      corps.scale.z = taille * Math.max(.001, gonfle * (1 + .35 * Math.sin(Math.PI * lisse((k - .45) / .5))));
      if (k < .82) {
        e.fils.visible = true; e.fils.material.opacity = .65 * (1 - lisse((k - .6) / .22));
        e.graines.forEach(([a, b, c], i) => { const casse = k > .45 + c * .35, x = m.de.x + a * taille * 1.3, z = m.de.z + b * taille * 1.3, h = casse ? e.tapis.hauteur(x, z) + .05 * c : o.position.y + b * taille * .3; fp.set([x, e.tapis.hauteur(x, z), z, casse ? x + a * .04 : o.position.x + a * taille * .6, h, casse ? z + b * .04 : o.position.z], i * 6); });
        e.fils.geometry.attributes.position.needsUpdate = true;
      }
      eclat(o.position.x + (Math.random() - .5) * taille, o.position.y - .03, o.position.z + (Math.random() - .5) * taille * .5, 2, .3);
      if (m.t >= 2.2) m.etat = 'la';
    } else if (m.etat === 'la') {
      if (!e.gestes) {
        m.lacet += m.vit * dt; m.vit *= Math.exp(-dt * 2.5); m.libre -= dt;
        if (m.libre <= 0) { const vise = Math.round(m.lacet / 6.2832) * 6.2832 + Math.sin(e.t * .6) * .34; m.lacet += (vise - m.lacet) * dt * .8; m.tang *= 1 - dt; }
      }
      o.position.copy(m.a); o.position.y += Math.sin(e.t * 1.6) * .012; o.quaternion.copy(m.face); o.rotateX(m.tang); o.rotateY(m.lacet); o.rotateZ(Math.sin(e.t * 1.1) * .05);
      corps.scale.z = taille * (1 + Math.sin(e.t * 2.4) * .04);
      if (Math.random() < .07) eclat(o.position.x + (Math.random() - .5) * taille, o.position.y + (Math.random() - .5) * taille * .6, o.position.z, 1, .06);
    } else if (m.etat === 'panier') {
      const k = lisse(m.t / .9), b = e.panier.position; o.position.lerpVectors(m.de, new T.Vector3(b.x, .17, b.z), k); o.position.y += Math.sin(Math.PI * k) * .4; o.scale.setScalar(e.grand + (.62 - e.grand) * k); o.rotateX(-dt * 1.4); o.rotateZ(dt * 3);
      if (m.t > .9) { fini(); dansPanier(m.id); e.tapis.ride(1.2, .5, .012); JX.son.bruit({ f: 700, d: .12, v: .18 }); }
    } else {
      const k = lisse(m.t / 1.3); o.position.lerpVectors(m.de, m.cible, k); o.position.y += Math.sin(Math.PI * k) * .25; o.quaternion.slerpQuaternions(m.face, m.qPlat, k); corps.scale.z = taille * Math.max(.001, 1 - lisse(m.t));
      if (m.t > 1.3) { fini(); e.P.relacher(); e.tapis.ride(m.cible.x, m.cible.z, .04); eclat(m.cible.x, .04, m.cible.z, 40, .5); JX.son.bruit({ f: 900, f2: 200, d: .6, v: .25, type: 'lowpass' }); e.J.garder(); }
    }
  }
  function fini() { const e = E; e.J.objet.remove(e.montre.o); e.montre.o.userData.liberer(); e.montre = null; e.fils.visible = false; e.halo.visible = false; }

  /* ——— les sons de la partie ——— */
  function dire(ev) {
    const e = E, s = JX.son;
    switch (ev.t) {
      case 'lance': s.bruit({ f: 600, f2: 2400, d: .45, v: .12, q: 2, attaque: .15 }); break;
      case 'plouf': e.tapis.ride(ev.x, ev.z, .035); s.bruit({ f: 420, f2: 150, d: .22, v: .3, type: 'lowpass' }); s.note({ f: 210, f2: 420, d: .14, v: .1 }); break;
      case 'goute': e.tapis.ride(ev.x, ev.z, .011); s.note({ f: 520 + Math.random() * 120, f2: 880, d: .09, v: .13 }); break;
      case 'prise': e.tapis.ride(ev.x, ev.z, .04); s.note({ f: 330, f2: 90, d: .3, v: .3 }); s.note({ f: 180, f2: 320, d: .16, v: .14, retard: .18 }); break;
      case 'recrache': e.tapis.ride(ev.x, ev.z, .02); [600, 720, 560, 680].forEach((f, i) => s.note({ f, f2: f * 1.25, d: .08, v: .09, retard: i * .09, forme: 'triangle' })); break;
      case 'effraie': s.note({ f: 800, f2: 1500, d: .12, v: .08 }); e.tapis.ride(ev.x, ev.z, .018); break;
      case 'ferre': s.note({ f: 150, f2: 300, d: .2, v: .25, forme: 'triangle' }); break;
      case 'tire': e.tapis.ride(ev.x, ev.z, .03); s.bruit({ f: 300, d: .3, v: .2, type: 'lowpass' }); break;
      case 'lache': e.tapis.ride(ev.x, ev.z, .045); s.note({ f: 240, f2: 120, d: .5, v: .25, forme: 'triangle' }); break;
      case 'echappe': e.vague = 3.4; e.tapis.ride(0, -.4, .09); s.note({ f: 70, f2: 38, d: 1.6, v: .4 }); break;
      case 'sortie': sortir(ev.id, Math.max(-1.2, Math.min(1.2, ev.x)), Math.min(.35, ev.z)); break;
      case 'montre': boutons(true); e.nom.textContent = PE.PRISE[ev.id].nom + (e.P.nouveau ? ' ✧' : ''); break;
    }
  }

  /* ——— une image ——— */
  function avancer(dt, J) {
    const T = r.THREE, e = E, P = e.P; e.t += dt; const t = e.t, G = e.gestes;
    const tient = !!(G && G.genre === 'ramene');
    for (const ev of P.avancer(dt, tient) || []) dire(ev);
    const b = P.bouchon, tap = e.tapis, combat = P.phase === 'combat', geant = combat && P.prise === 'geant', elu = P.elu();
    /* motifs */
    const bosses = []; let i = 0;
    for (const m of P.motifs) {
      if (i >= 9) break; const p = PE.PRISE[m.id], vif = Math.min(1, m.age / 1.5), proche = m === elu ? 1 : 0;
      if (m.id === 'geant') { bosses.push([m.x, m.z, .34, proche ? .03 : .014]); continue; }   // lui, on n'en voit que la bosse
      if (m.mode === 'ferre') m.cap = Math.atan2(m.z - PE.BORD.z, m.x - PE.BORD.x) + Math.sin(t * 8) * .5 * P.tire;
      const ta = p.taille * 1.55;
      tap.poser(tap.nappes[i++], { id: m.id, x: m.mode === 'ferre' ? m.x + Math.cos(m.cap) * -ta * .45 : m.x, z: m.mode === 'ferre' ? m.z + Math.sin(m.cap) * -ta * .45 : m.z, cap: m.cap, taille: ta, phase: m.mode === 'ferre' ? t * 16 : m.phase, fond: proche ? 0 : .02 + m.fond * .2, vif });
      if (bosses.length < 11) bosses.push([m.x, m.z, p.taille * .42, m.mode === 'ferre' ? .03 + .02 * P.tire : .007 + .008 * proche]);
    }
    /* la chose trop grande : tout le tapis se bombe et elle passe sous nous ; jamais on ne la voit en entier */
    const ici = geant || (P.phase === 'touche' && elu && elu.id === 'geant');
    e.gk = (e.gk || 0) + ((ici || e.vague > 0 ? 1 : 0) - (e.gk || 0)) * Math.min(1, dt * 1.4);
    e.gt = ici || e.gk > .01 ? (e.gt || 0) + dt : 0; e.vague = Math.max(0, (e.vague || 0) - dt);
    let bx = 0, bz = -9, bh = 0;
    if (e.gk > .01) {
      const u = e.vague > 0 ? 1 - e.vague / 3.4 : ((e.gt + 1.2) % 6.4) / 6.4, cote = Math.floor((e.gt + 1.2) / 6.4) % 2 ? -1 : 1;
      bz = -1.7 + u * 4.3; bx = cote * (.5 - u * .65) + Math.sin(e.gt * 1.3) * .12; bh = e.gk * (e.vague > 0 ? .42 : .31) * (.85 + .15 * Math.sin(e.gt * 5));
      tap.geant(bx, bz, .78, bh);
      tap.poser(tap.nappes[i++], { id: 'nageoire', x: bx * .6 - .15, z: Math.max(-1.25, bz - 1.25), cap: 1.57 + Math.sin(e.gt * 2.2) * .35, taille: 1.9, phase: e.gt * 3, fond: .2, vif: e.gk * Math.max(0, 1 - Math.max(0, bz - 1.6)) });
      tap.poser(tap.nappes[i++], { id: 'ombre', x: bx, z: Math.min(1.25, bz), cap: 1.57, taille: 2.5, phase: e.gt * 3, fond: 0, vif: e.gk * .5 });
      if ((e.ripa -= dt) <= 0) { e.ripa = .42; tap.ride(bx + (Math.random() - .5), Math.min(1.4, bz), .028 * e.gk); JX.son.note({ f: 52, f2: 40, d: .6, v: .26 * e.gk }); }
      /* l'œil : une seule fois, une seconde, quand la bosse est devant nous */
      if (geant && !e.vu && bz > -.5 && bz < .3) e.vu = .001;
    } else { tap.geant(0, 0, 1, 0); if (!ici) e.vu = 0; }
    if (e.vu > 0 && e.vu < 2.3) {
      e.vu += dt; const o = lisse((e.vu - .25) / .35) * (1 - lisse((e.vu - 1.6) / .3));
      e.oz = .2;
      tap.ouvrirOeil(-.15, e.oz, 0, o, Math.min(1, e.vu * 4) * Math.min(1, (2.3 - e.vu) * 2.5));
      if (e.vu > .3 && e.vu - dt <= .3) { JX.son.note({ f: 180, f2: 240, d: 1.1, v: .2, forme: 'triangle' }); JX.son.note({ f: 1320, f2: 1320, d: .9, v: .04, retard: .15 }); }
    } else tap.ouvrirOeil(0, 0, 0, 0, 0);
    /* les bougies s'inclinent loin de la bosse, et nous avec */
    for (const g of e.bougies) { const dx = g.position.x - bx, dz = g.position.z - bz, d = Math.hypot(dx, dz) || 1, k = e.gk * bh * 1.9 / (1 + d * .35); g.rotation.z = -dx / d * k + Math.sin(t * 9 + d * 4) * k * .15; g.rotation.x = dz / d * k; g.position.y = Math.max(0, Math.sin(t * 11 + d * 3)) * k * .03; }
    const roulis = e.gk * Math.max(0, 1 - Math.abs(bz - 1.7) / 1.6) * .035, mat = J.cam.matrix.elements;
    if (roulis || e.roulis) { const nv = roulis * (1 + .25 * Math.sin(t * 13)); mat[13] += nv - (e.roulis || 0); J.cam.position.y += nv - (e.roulis || 0); e.roulis = nv; J.cam.matrixWorld.copy(J.cam.matrix); J.cam.matrixWorldInverse.copy(J.cam.matrix).invert(); }
    for (; i < tap.nappes.length; i++) tap.nappes[i].visible = false;
    if (P.phase === 'attente' || combat || P.phase === 'touche') bosses.push([b.x, b.z, .13, -.006 - .017 * b.plonge]);
    tap.bosses(bosses);
    tap.avancer(t);

    /* canne, fil, pompon */
    const V = (x, y, z) => new T.Vector3(x, y, z);
    let arme = 0, cote = 0;
    if (G && G.genre === 'vise') { arme = G.arme; cote = G.cote; }
    e.arme = (e.arme || 0) + (arme - (e.arme || 0)) * Math.min(1, dt * (arme ? 14 : 22));
    const fouet = P.phase === 'vol' ? Math.sin(Math.min(1, P.vol * 2.2) * Math.PI) : 0;
    const base = V(.8, .36, 2.3), bout = V(.5 + cote * .14, .84 + e.arme * .22 - fouet * .3, 1.35 + e.arme * .22 - fouet * .3);
    if (combat) { bout.x += (b.x - bout.x) * .14; bout.y -= P.tension * .16 + Math.sin(t * 30) * .006 * Math.max(0, P.tension - .6); }
    if (P.phase === 'repos' && !G) bout.y += Math.sin(t * 1.4) * .012;
    const ploie = combat ? .1 + P.tension * .22 : e.arme * .14 + fouet * .1 + .03;
    const milieu = base.clone().lerp(bout, .55); milieu.y += ploie + .05;
    const courbe = (u) => base.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(milieu, 2 * u * (1 - u)).addScaledVector(bout, u * u);
    e.canne.tendre(courbe); e.moulinet.position.copy(courbe(.24)); e.moulinet.position.y -= .045;
    if (tient) e.moulinet.rotation.x -= dt * 12;
    let pos;
    if (P.phase === 'repos' || P.phase === 'emerge' || P.phase === 'montre') pos = V(bout.x - .04 + Math.sin(t * 1.7) * .03, bout.y - .34 + e.arme * .06, bout.z + .02);
    else if (P.phase === 'vol') { const k = P.vol; pos = V(bout.x, bout.y - .3, bout.z).lerp(V(b.x, tap.hauteur(b.x, b.z) + .04, b.z), k); pos.y += Math.sin(Math.PI * k) * .75; }
    else pos = V(b.x, tap.hauteur(b.x, b.z) + .045 - b.plonge * .058 + Math.sin(t * 2.2) * .004, b.z);
    if (e.montre) pos = V(bout.x - .02, bout.y - .36, bout.z);
    e.pompon.position.copy(pos); e.pompon.scale.setScalar(P.phase === 'attente' || combat || P.phase === 'touche' ? 1.05 : .68); e.pompon.rotation.set(Math.sin(t * 1.3) * .12 + b.plonge * .6 * Math.sin(t * 20), t * .15, Math.cos(t * 1.1) * .12);
    const pose = (P.phase === 'attente' || combat || P.phase === 'touche');
    e.ombres.poser(0, pos.x, tap.hauteur(pos.x, pos.z) + .004, pos.z, .1, pose ? .9 : .6);
    const mou = combat ? (1 - P.tension) * .12 : P.phase === 'vol' ? .18 : pose ? .34 : .01;
    const haut = pos.clone(); haut.y += .06;
    e.fil.tendre((u) => { const q = bout.clone().lerp(haut, u); q.y -= Math.sin(Math.PI * u) * mou; if (combat && P.tension > .55) q.x += Math.sin(u * 40 + t * 45) * .006 * (P.tension - .55) * Math.sin(Math.PI * u) * 2; if (pose) q.y = Math.max(q.y, tap.hauteur(q.x, q.z) + .008); return q; });
    e.fil.material.color.setHex(0xf2e2c0).lerp(new T.Color(0xff3020), combat ? lisse((P.tension - .45) / .5) : 0);
    if (combat) {
      if (tient && (e.clic -= dt) <= 0) { e.clic = .085; JX.son.bruit({ f: 2800, d: .018, v: .1, q: 6 }); }
      if (P.tension > .6 && (e.corde -= dt) <= 0) { e.corde = .42 - P.tension * .2; JX.son.note({ f: 140 + P.tension * 340, d: .18, v: .07 + P.tension * .08, forme: 'triangle' }); }
    }
    e.viseur.visible = !!(G && G.genre === 'vise' && G.arme > .08);
    if (e.viseur.visible) { e.viseur.position.set(G.x, 0, G.z); e.viseur.rotation.y = t; for (const m of e.viseur.children) m.position.y = tap.hauteur(G.x + m.position.x, G.z + m.position.z) + .02; }

    if (e.montre) montrer(dt);
    pendiller(Math.min(dt, .05));
    const gp = e.paillettes.geometry.attributes.position.array; let vif = false, k = 0;
    for (const g of e.grains) { if (g.a > 0) { g.a -= dt; g.v.y -= dt * .35; g.v.multiplyScalar(Math.exp(-dt * 1.2)); g.p.addScaledVector(g.v, dt); vif = true; gp[k++] = g.p.x; gp[k++] = g.p.y; gp[k++] = g.p.z; } }
    e.paillettes.visible = vif; e.paillettes.geometry.setDrawRange(0, k / 3); e.paillettes.geometry.attributes.position.needsUpdate = true;
    return true;
  }

  /* ——— le doigt ——— */
  function surTapis(p) { const q = p.plan(.012); return q && Math.hypot(q.x, q.z) < PE.RAYON ? q : null; }
  function bas(p, J) {
    const e = E, P = e.P; if (e.page) { feuilleter(); return; }
    if (e.montre) { e.gestes = { genre: 'tourne', id: p.id, x0: p.x, y0: p.y }; return; }
    if (P.phase === 'touche') { P.ferrer(); e.gestes = { genre: 'ramene', id: p.id }; for (const ev of P.avancer(0, false) || []) dire(ev); return; }
    if (P.phase === 'combat') { e.gestes = { genre: 'ramene', id: p.id }; return; }
    const q = surTapis(p);
    e.gestes = { genre: p.y > J.H * .6 ? 'vise' : 'caresse', id: p.id, x0: p.x, y0: p.y, arme: 0, cote: 0, x: 0, z: 0, q, t: e.t, loin: 0, haut: 0, recul: 0 };
    if (e.gestes.genre === 'caresse' && q) { e.tapis.ride(q.x, q.z, .012); JX.son.bruit({ f: 1500, d: .15, v: .04 }); }
  }
  function bouge(p, J) {
    const e = E, G = e.gestes; if (!G || G.id !== p.id) return;
    if (G.genre === 'tourne') { const d = (p.x - G.x0) / J.L * 7; G.x0 = p.x; if (e.montre) { const m = e.montre; m.lacet += d; m.vit = d * 12; m.libre = 6; m.tang = Math.max(-.7, Math.min(.7, m.tang + (p.y - G.y0) / J.H * 3)); } G.y0 = p.y; return; }
    if (G.genre === 'ramene') return;
    const dx = p.x - G.x0, dy = p.y - G.y0; G.loin = Math.max(G.loin, Math.hypot(dx, dy));
    if (G.genre === 'vise') {
      G.recul = Math.max(G.recul, dy / (J.H * .26)); G.haut = Math.max(G.haut, -dy / (J.H * .55));
      G.arme = Math.max(0, Math.min(1, dy / (J.H * .26)));
      const force = Math.min(1, Math.max(G.recul, G.haut)); G.cote = Math.max(-1, Math.min(1, dx / (J.L * .2)));
      G.z = .2 - force * 1.75; G.x = (G.recul >= G.haut ? -1 : 1) * G.cote * 1.25;
      if (G.arme > .2 && Math.abs(G.arme - (G.son || 0)) > .18) { G.son = G.arme; JX.son.note({ f: 110 + G.arme * 130, d: .07, v: .07, forme: 'triangle' }); }
    } else {
      const q = surTapis(p); if (!q) return;
      if (G.q) { const dx3 = q.x - G.q.x, dz3 = q.z - G.q.z; e.tapis.brosser(q.x, q.z, dx3, dz3); if (e.t - G.t > .13 && Math.hypot(dx3, dz3) > .01) { G.t = e.t; e.tapis.ride(q.x, q.z, .01); JX.son.bruit({ f: 900 + Math.random() * 900, d: .16, v: .05, q: .8, attaque: .04 }); } }
      G.q = q;
    }
  }
  function haut(p, J, annule) {
    const e = E, G = e.gestes; if (!G || G.id !== p.id) return; e.gestes = null;
    if (annule || e.montre) return;
    const P = e.P;
    if (G.genre === 'vise') {
      if (Math.max(G.recul, G.haut) > .22) { if (P.lancer(G.x, G.z)) e.geste.style.display = 'none'; }
      else if (G.loin < 12) { if (P.phase === 'attente') { if (P.elu()) P.ferrer(); else P.ramener(); } else { e.geste.style.display = ''; e.arme = .5; } }
    } else if (G.genre === 'caresse' && G.loin < 12 && P.phase === 'attente') P.ferrer();
  }

  JX.jeu({
    nom: 'peche',
    objet: { dist: 2.5, el: -17, champ: 46, cible: [0, .5, -.06] },   // œil à 1,25 m, assis au bord : la caméra de la pièce
    preparer,
    pas: (dt, J) => avancer(dt, J),
    endormir: () => { if (E) { E.gestes = null; if (E.montre && E.P.phase === 'montre') { const id = E.P.garder(); fini(); boutons(false); if (id) dansPanier(id); } } },
    etat: () => (E ? { carnet: E.P.carnet } : {}),
    bas, bouge, haut,
    fermer: () => { if (E && E.habit) E.habit.remove(); PE.oublier(); E = null; }
  });
  PE.etat = () => E;
  /* dans la pièce : PE.ouvrir(hôte, { pose, vue, decor, image }) */
  PE.ouvrir = async (hote, o = {}) => {
    const image = o.image || PE.IMAGE_TAPIS, im = typeof image === 'string' ? await new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = image; }) : image;
    const planche = o.planche || PE.IMAGE_CARPES;
    if (planche && !PE.planche) PE.planche = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = planche; });   // sans elle, carpes au point tracé
    const p2 = o.prises || PE.IMAGE_PRISES;
    if (p2 && !PE.planche2) PE.planche2 = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = p2; });
    return JX.ouvrir('peche', hote, Object.assign({ pose: { pos: [0, 0, 0], cap: 0 } }, o, { image: im }));
  };
})(typeof window !== 'undefined' ? window : globalThis);
