/* Fracas · le décor des modes sur rail : le plateau tournant, les armes de dessin animé, leurs effets, et la foule de pièces
   dessinée par instances (Armageddon). Rien ne se décide ici : on montre ce que le moteur dit. */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {}), T = g.THREE; if (!T || !FC.geo) return;
  const G = FC.geo, TAU = Math.PI * 2;
  const E = (c, m, b) => ({ couleur: c, matiere: m || 'lisse', brillance: b });
  const P = (geo, enc, pos, rot, ech) => FC.maille(geo, enc, pos, rot, ech);
  const groupe = (l) => { const r = new T.Group(); for (const m of l) r.add(m); return r; };
  const laiton = E('#e2a92c', 'metal', 0.9), acier = E('#9aa7b3', 'metal', 0.8), noir = E('#2a2530', 'lisse'), rouge = E('#d5231c', 'lisse', 0.8), bois = E('#a8663a', 'bois');

  /* ───────── le plateau tournant : un grand disque de parquet à secteurs, cerclé de laiton, sur son pied à engrenage ───────── */
  if (FC.fabriques) FC.fabriques._platine = function (t) {
    const R = t[0] / 2, h = t[1], l = [];
    l.push(P(G.cylindre(R, h * 0.6, 64, 0.04), E('#7a4a2a', 'bois'), [0, h * 0.2, 0]));
    for (let i = 0; i < 12; i++) {
      const s = new T.Shape(); s.moveTo(0, 0); s.absarc(0, 0, R * 0.93, i * TAU / 12, (i + 1) * TAU / 12, false); s.closePath(); s.isShape = true;
      const q = G.plaque(s, 0.02, 0.002, 10); q.rotateX(-Math.PI / 2); l.push(P(q, E(i % 2 ? '#c98a4b' : '#e0a862', 'bois'), [0, h / 2 - 0.01, 0]));
    }
    l.push(P(G.cylindre(R * 0.16, 0.03, 32, 0.006), rouge, [0, h / 2 - 0.004, 0]), P(G.tore(R * 0.93, 0.05, 64, 8), laiton, [0, h / 2 - 0.01, 0], [Math.PI / 2, 0, 0]), P(G.tore(R, 0.06, 64, 8), laiton, [0, -h * 0.02, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; l.push(P(G.boule(0.07, 0.07, 0.07, 10), i % 2 ? rouge : laiton, [Math.cos(a) * R * 1.0, h * 0.2, Math.sin(a) * R * 1.0])); }
    l.push(P(G.cylindre(R * 0.55, 0.16, 40, 0.03), acier, [0, -h / 2 - 0.02, 0]), P(G.cylindre(R * 0.24, 0.9, 28, 0.05), E('#3f7390', 'metal'), [0, -h / 2 - 0.5, 0]), P(G.cylindre(R * 0.42, 0.16, 32, 0.04), laiton, [0, -h / 2 - 0.98, 0]));
    for (let i = 0; i < 20; i++) { const a = i * TAU / 20; l.push(P(G.boite(0.14, 0.14, 0.2, 0.02), acier, [Math.cos(a) * R * 0.58, -h / 2 - 0.02, Math.sin(a) * R * 0.58], [0, -a + Math.PI / 2, 0])); }
    return groupe(l);
  };

  /* ───────── les armes : origine au pivot du chariot, le tube vers −z, environ 1,6 de long ───────── */
  const tube = (r, lg, z, enc, r2) => P(G.cylindre(r, lg, 28, 0.02, r2), enc, [0, 0, z], [-Math.PI / 2, 0, 0]);   // r2 : rayon du côté de la bouche
  const anneau = (R, r, z, enc) => P(G.tore(R, r, 28, 8), enc, [0, 0, z]);
  const ARMES = {
    bazooka: () => [tube(0.24, 1.7, -0.5, E('#4f7a35', 'metal')), anneau(0.27, 0.06, -1.35, laiton), anneau(0.25, 0.05, -0.5, noir), tube(0.24, 0.3, 0.45, noir, 0.34), P(G.boite(0.09, 0.34, 0.14, 0.02), noir, [0, -0.34, -0.1]), P(G.boite(0.14, 0.12, 0.3, 0.03), acier, [0.2, 0.24, -0.5]), P(G.boule(0.17, 0.17, 0.26, 18), rouge, [0, 0, -1.4])],
    grenade: () => { const l = [tube(0.2, 0.9, -0.85, E('#566b3a', 'metal')), anneau(0.23, 0.06, -1.3, laiton), tube(0.36, 0.55, -0.2, acier)]; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; l.push(P(G.boule(0.12, 0.12, 0.14, 14), E('#4f7a35'), [Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.2]), P(G.cylindre(0.04, 0.08, 8, 0.01), laiton, [Math.cos(a) * 0.36, Math.sin(a) * 0.36 + 0.13, -0.2])); } l.push(P(G.boite(0.1, 0.3, 0.14, 0.02), bois, [0, -0.45, 0.05])); return l; },
    mitraillette: () => { const l = [tube(0.3, 0.6, 0.05, E('#3f7390', 'metal'))]; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; l.push(P(G.cylindre(0.062, 1.35, 14, 0.01), acier, [Math.cos(a) * 0.17, Math.sin(a) * 0.17, -0.9], [-Math.PI / 2, 0, 0])); } l.push(anneau(0.24, 0.05, -0.75, laiton), anneau(0.24, 0.05, -1.45, noir)); for (let i = 0; i < 9; i++) l.push(P(G.cylindre(0.05, 0.22, 10, 0.02), laiton, [0.3 + i * 0.055, -0.1 - i * i * 0.008, 0.05], [0, 0, 0.3])); return l; },
    flammes: () => [tube(0.11, 1.3, -0.7, acier), tube(0.12, 0.34, -1.45, laiton, 0.22), P(G.boule(0.19, 0.19, 0.4, 24), rouge, [-0.21, -0.04, 0.05]), P(G.boule(0.19, 0.19, 0.4, 24), E('#f0a21c'), [0.23, -0.04, 0.05]), P(G.tube([[-0.21, 0.15, 0.05], [-0.1, 0.55, -0.3], [0, 0.1, -0.7]], 0.05, 16, 8), noir), P(G.cylindre(0.03, 0.2, 8, 0.005), acier, [0, -0.2, -1.55]), P(G.boule(0.07, 0.11, 0.07, 12), E('#ffcf3a', 'lumineux'), [0, -0.08, -1.62])],
    foudre: () => { const l = [tube(0.26, 0.7, -0.15, E('#5b3a8a', 'metal'))]; for (let i = 0; i < 6; i++) l.push(anneau(0.3 - i * 0.022, 0.055, -0.55 - i * 0.14, E('#c96f35', 'metal'))); l.push(tube(0.07, 0.9, -0.95, acier), P(G.boule(0.23, 0.23, 0.23, 24), E('#bfe6ff', 'lumineux'), [0, 0, -1.5]), P(G.cylindre(0.02, 0.7, 6, 0.004), laiton, [0, 0.45, -0.15]), P(G.boule(0.09, 0.09, 0.09, 12), laiton, [0, 0.85, -0.15])); return l; },
    eclairs: () => [tube(0.24, 0.8, -0.2, E('#1f9c8c', 'metal')), anneau(0.27, 0.06, -0.55, laiton), P(G.tube([[0.16, 0, -0.6], [0.38, 0, -0.95], [0.16, 0, -1.55]], 0.055, 20, 8), laiton), P(G.tube([[-0.16, 0, -0.6], [-0.38, 0, -0.95], [-0.16, 0, -1.55]], 0.055, 20, 8), laiton), P(G.boule(0.09, 0.09, 0.09, 12), E('#8ef0ff', 'lumineux'), [0.16, 0, -1.55]), P(G.boule(0.09, 0.09, 0.09, 12), E('#8ef0ff', 'lumineux'), [-0.16, 0, -1.55]), P(G.boule(0.16, 0.16, 0.16, 18), E('#8ef0ff', 'lumineux'), [0, 0.24, -0.1])],
    laser: () => [tube(0.22, 0.9, -0.25, E('#e8e4f0', 'metal')), tube(0.14, 0.7, -0.95, E('#9aa7b3', 'metal')), anneau(0.19, 0.05, -0.8, rouge), anneau(0.17, 0.05, -1.05, rouge), anneau(0.15, 0.05, -1.3, rouge), P(G.boule(0.12, 0.12, 0.2, 16), E('#ff3050', 'lumineux'), [0, 0, -1.45]), P(G.boule(0.26, 0.26, 0.34, 20), rouge, [0, 0, 0.3]), P(G.boite(0.05, 0.3, 0.5, 0.02), acier, [0, 0.3, -0.1])],
    neige: () => [tube(0.2, 0.8, -0.3, E('#4aa8d8', 'metal')), tube(0.2, 0.55, -0.95, E('#fbfdff'), 0.46), anneau(0.46, 0.055, -1.22, E('#a9e4fa')), P(G.boule(0.34, 0.34, 0.34, 24), E('#fbfdff', 'pierre'), [0, 0.34, 0.1]), P(G.boule(0.16, 0.16, 0.16, 16), E('#fbfdff', 'pierre'), [0, -0.02, -1.15])],
    mousse: () => [tube(0.26, 0.9, -0.3, E('#2f8fd8', 'metal')), tube(0.14, 0.5, -0.95, laiton, 0.24), P(G.boule(0.2, 0.2, 0.2, 18), E('#fbfdff', 'plume'), [0.02, 0.02, -1.25]), P(G.boule(0.12, 0.12, 0.12, 14), E('#fbfdff', 'plume'), [0.16, 0.1, -1.3]), P(G.boule(0.1, 0.1, 0.1, 14), E('#fbfdff', 'plume'), [-0.14, -0.08, -1.3]), P(G.boule(0.28, 0.42, 0.28, 20), E('#ff86b0'), [0, 0.38, 0.12]), P(G.cylindre(0.09, 0.12, 14, 0.02), acier, [0, 0.84, 0.12])],
    confettis: () => { const l = [tube(0.22, 1.1, -0.7, E('#ff5f86'), 0.5), anneau(0.5, 0.07, -1.24, E('#ffc91f')), anneau(0.3, 0.045, -0.5, E('#35a8d8')), P(G.boule(0.28, 0.28, 0.28, 20), E('#8be04a'), [0, 0, 0.1])]; for (let i = 0; i < 9; i++) { const a = i * 2.4; l.push(P(G.boite(0.11, 0.11, 0.02, 0.004), E(['#ff5f86', '#35a8d8', '#ffc91f'][i % 3]), [Math.cos(a) * 0.3, Math.sin(a) * 0.3, -1.3 - (i % 3) * 0.08], [a, a * 2, 0])); } return l; },
    dynamite: () => [P(G.boite(0.7, 0.4, 0.9, 0.05), bois, [0, -0.1, -0.2]), ...[-0.2, 0, 0.2].map((x) => P(G.cylindre(0.085, 0.95, 16, 0.02), rouge, [x, 0.18, -0.45], [-Math.PI / 2 + 0.16, 0, 0])), P(G.boite(0.62, 0.06, 0.1, 0.01), noir, [0, 0.24, -0.35]), P(G.tube([[0, 0.28, -0.93], [0.08, 0.5, -1.0], [0.24, 0.52, -0.95]], 0.02, 12, 6), E('#cfc2a0', 'tissu')), P(G.boule(0.07, 0.07, 0.07, 10), E('#ffcf3a', 'lumineux'), [0.26, 0.54, -0.95])],
    aspirateur: () => [tube(0.19, 0.6, -0.7, E('#55b04a', 'metal')), tube(0.19, 0.6, -1.3, noir, 0.56), anneau(0.57, 0.07, -1.6, acier), P(G.boule(0.46, 0.42, 0.5, 26), E('#8a4fc0'), [0, 0.02, 0.05]), P(G.boule(0.12, 0.14, 0.08, 14), E('#fdf7ea'), [-0.17, 0.24, -0.34]), P(G.boule(0.12, 0.14, 0.08, 14), E('#fdf7ea'), [0.17, 0.24, -0.34]), P(G.boule(0.05, 0.06, 0.04, 8), noir, [-0.17, 0.23, -0.42]), P(G.boule(0.05, 0.06, 0.04, 8), noir, [0.17, 0.23, -0.42]), P(G.tube([[0, 0.45, 0.1], [0, 0.68, 0.3], [0, 0.3, 0.55]], 0.06, 14, 8), noir)]
  };
  FC.armeModele = function (id) { const f = ARMES[id]; if (!f) return new T.Group(); const r = groupe(f()); FC.encrer(r); r.userData.etat.gras = 1.3; return r; };
  if (FC.fabriques) for (const id in ARMES) FC.fabriques['arme:' + id] = () => { const r = groupe(ARMES[id]()); const p = new T.Group(); r.rotation.y = 1.15; r.position.x = 0.25; p.add(r); return p; };

  /* ───────── les effets des armes ───────── */
  function image(dessin) { const c = document.createElement('canvas'); c.width = c.height = 128; dessin(c.getContext('2d')); return new T.CanvasTexture(c); }
  const rond = (x, r, c, cx, cy) => { x.fillStyle = c; x.beginPath(); x.arc(cx || 64, cy || 64, r, 0, TAU); x.fill(); };
  const nuage = (fond, clair, bord) => image((x) => { const b = [[64, 70, 36], [38, 62, 24], [90, 62, 26], [58, 40, 26], [82, 42, 18]]; for (const [a, c, r] of b) rond(x, r + 5, bord, a, c); for (const [a, c, r] of b) rond(x, r, fond, a, c); for (const [a, c, r] of b) rond(x, r * 0.55, clair, a - r * 0.15, c - r * 0.2); });
  let TEX = null;
  function textures() {
    return TEX || (TEX = {
      volute: image((x) => { const b = [[64, 72, 34], [36, 66, 22], [92, 66, 23], [48, 42, 25], [80, 40, 22], [64, 90, 20]]; for (const [a, c, r] of b) rond(x, r + 6, '#2a1a24', a, c); for (const [a, c, r] of b) rond(x, r, '#fff1d8', a, c); for (const [a, c, r] of b) rond(x, r * 0.62, '#fffdf4', a - r * 0.14, c - r * 0.2);
        x.strokeStyle = '#2a1a24'; x.lineWidth = 4; x.lineCap = 'round'; for (const [a, c, r, d] of [[50, 58, 14, 0.4], [82, 72, 12, 2.6], [62, 88, 10, 4.6]]) { x.beginPath(); x.arc(a, c, r, d, d + 3.6); x.stroke(); } }),
      lueur: image((x) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.35, '#ff9a1a'); g.addColorStop(1, 'rgba(255,40,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }),
      feu: nuage('#ff7a1a', '#ffe14a', '#7a1a08'), fumee: nuage('#b9aec0', '#efe8f2', '#3a2c40'), mousse: nuage('#dff4ff', '#ffffff', '#3f7fa8'),
      neige: image((x) => { x.lineCap = 'round'; for (const [l, c] of [[18, '#3f7fa8'], [9, '#ffffff']]) { x.strokeStyle = c; x.lineWidth = l; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; x.beginPath(); x.moveTo(64 - Math.cos(a) * 46, 64 - Math.sin(a) * 46); x.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); x.stroke(); } } }),
      eclat: image((x) => { for (const [r, c] of [[60, '#7a1a08'], [52, '#ffcf3a'], [28, '#fff6dc']]) { x.fillStyle = c; x.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, q = i % 2 ? r * 0.45 : r; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } x.fill(); } }),
      carre: image((x) => { x.fillStyle = '#171019'; x.fillRect(22, 36, 84, 56); x.fillStyle = '#fff'; x.fillRect(28, 42, 72, 44); })
    });
  }
  /* tout ce qui vole (bouffées, éclats, confettis, jets, traînées) : des carrés face à l'œil, un seul appel par image dessinée */
  const V_VOL = 'attribute vec4 iA, iB; attribute float iR; varying vec2 vU; varying vec4 vC; void main(){ vU = uv; vC = iB; float c = cos(iR), s = sin(iR); vec4 p = viewMatrix * vec4(iA.xyz, 1.0); p.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iA.w; gl_Position = projectionMatrix * p; }';
  const F_VOL = 'uniform sampler2D map; varying vec2 vU; varying vec4 vC; void main(){ vec4 t = texture2D(map, vU); gl_FragColor = vec4(t.rgb * vC.rgb, t.a * vC.a); }';
  /* balles, éclairs : des bâtons à six pans tendus entre deux points, un seul appel pour tous */
  const V_TRT = 'attribute vec4 iA, iB; attribute vec3 iC; varying vec3 vC; void main(){ vC = iC; vec3 d = iB.xyz - iA.xyz; float l = length(d); d = l > 1e-5 ? d / l : vec3(0.0, 0.0, 1.0); vec3 u = normalize(cross(abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), d)), v = cross(d, u); gl_Position = projectionMatrix * (viewMatrix * vec4(iA.xyz + (u * position.x + v * position.y) * iA.w + d * (position.z * l), 1.0)); }';
  const F_TRT = 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); }';
  function volee(base, cap, champs, mat) {
    const geo = new T.InstancedBufferGeometry(); for (const n in base.attributes) geo.setAttribute(n, base.attributes[n]); geo.setIndex(base.index); const t = {};
    for (const [n, w] of champs) { const b = new T.InstancedBufferAttribute(new Float32Array(cap * w), w); b.setUsage(T.DynamicDrawUsage); geo.setAttribute(n, b); t[n] = b; }
    geo.instanceCount = 0; mat.toneMapped = false; const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.set(2);
    return { m, cap, n: 0, t, fin() { m.visible = this.n > 0; geo.instanceCount = this.n; if (this.n) for (const [k, w] of champs) { t[k].clearUpdateRanges(); t[k].addUpdateRange(0, this.n * w); t[k].needsUpdate = true; } this.n = 0; } };
  }
  const plat = (tex, couleur) => { const m = new T.MeshBasicMaterial({ map: tex || null, color: new T.Color(couleur || '#fff').convertLinearToSRGB(), transparent: !!tex, depthWrite: !tex, side: T.DoubleSide }); m.toneMapped = false; return m; };
  FC.effetsArmes = function (s) {
    const racine = new T.Group(); s.scene3D.add(racine);
    const N = 260, brins = [], traits = []; let pi = 0, ti = 0;
    const vols = {}, tex = textures(), carre = new T.PlaneGeometry(1, 1); for (const k in tex) { const v = vols[k] = volee(carre, 420, [['iA', 4], ['iB', 4], ['iR', 1]], new T.ShaderMaterial({ uniforms: { map: { value: tex[k] } }, vertexShader: V_VOL, fragmentShader: F_VOL, transparent: true, depthWrite: false, side: T.DoubleSide })); v.m.renderOrder = k === 'lueur' ? 6 : 7; racine.add(v.m); }
    const poserVol = (k, p, taille, tour, r, v, b, op) => { const q = vols[k], n = q.n; if (n >= q.cap || op <= 0.004) return; q.n++; const A = q.t.iA.array, B = q.t.iB.array; A[n * 4] = p.x; A[n * 4 + 1] = p.y; A[n * 4 + 2] = p.z; A[n * 4 + 3] = taille; B[n * 4] = r; B[n * 4 + 1] = v; B[n * 4 + 2] = b; B[n * 4 + 3] = op; q.t.iR.array[n] = tour; };
    const baton = new T.CylinderGeometry(1, 1, 1, 6, 1, true); baton.translate(0, 0.5, 0); baton.rotateX(Math.PI / 2);
    const lignes = volee(baton, 120, [['iA', 4], ['iB', 4], ['iC', 3]], new T.ShaderMaterial({ vertexShader: V_TRT, fragmentShader: F_TRT, side: T.DoubleSide })); lignes.m.renderOrder = 6; racine.add(lignes.m);
    function brin(tex, x, y, z, o) {
      let b = brins[pi % N]; if (!b) b = brins[pi % N] = { p: new T.Vector3(), v: new T.Vector3(), c: new T.Color() };
      pi++; b.tex = tex; b.c.set(o.couleur || '#ffffff'); b.p.set(x, y, z); b.v.set(o.vx || 0, o.vy || 0, o.vz || 0); b.t = 0; b.vie = o.vie || 0.5; b.a = o.taille || 0.3; b.b = o.fin || b.a * 1.8; b.g = o.g || 0; b.tour = o.tour || 0; b.roule = Math.random() * TAU; b.vu = true;
    }
    function trait(a, b, r, couleur, vie) {
      let t = traits[ti % 120]; if (!t) t = traits[ti % 120] = { a: new T.Vector3(), b: new T.Vector3(), c: new T.Color() };
      ti++; t.c.set(couleur).convertLinearToSRGB(); t.a.copy(a); t.b.copy(b); t.r = r; t.t = 0; t.vie = vie; t.vu = true;
    }
    const V = (x, y, z) => new T.Vector3(x, y, z), h = (a, b) => a + Math.random() * (b - a);
    function zigzag(a, b, r, amp, vie) { vie = vie || 0.14; let p = a; const n = Math.max(3, Math.round(a.distanceTo(b) * 4)); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V(h(-amp, amp), h(-amp, amp), h(-amp, amp))); trait(p, q, r * 2.6, '#2a6cff', vie); trait(p, q, r, '#f4fdff', vie); p = q; } }
    function jet(o, p, tex, n, o2) { for (let i = 0; i < n; i++) { const f = h(0.02, 0.75), v = p.clone().sub(o).multiplyScalar(h(1.0, 2.0) * (1.05 - f)); brin(tex, o.x + (p.x - o.x) * f, o.y + (p.y - o.y) * f, o.z + (p.z - o.z) * f, Object.assign({ vx: v.x + h(-.4, .4), vy: v.y + h(-.3, .5), vz: v.z + h(-.4, .4) }, o2)); } }
    /* les jets tenus : un long ruban de bouffées qui ondule, tant que la détente est serrée */
    const JETS = { flamme: { n: 36, tex: 'feu', a: 0.26, b: 1.75, amp: 0.5, v: 2.4 }, neige: { n: 26, tex: 'neige', a: 0.14, b: 0.62, amp: 0.3, v: 2.0 }, mousse: { n: 26, tex: 'mousse', a: 0.18, b: 0.8, amp: 0.22, v: 1.6 }, aspire: { n: 22, tex: 'volute', a: 1.0, b: 0.12, amp: 0.45, v: 2.2, envers: 1 } };
    const jets = {}; let horloge = 0, laser = null; const marques = [];
    function ruban(nom) {
      let j = jets[nom]; if (j) return j;
      const J = JETS[nom]; j = jets[nom] = { t: -1, o: new T.Vector3(), p: new T.Vector3(), n: J.n };
      return j;
    }
    const tenir = (nom, o, p) => { const j = ruban(nom); if (horloge - j.t > 0.3) j.p.copy(p); else j.p.lerp(p, 0.55); j.o.copy(o); j.t = horloge; };
    const jd = new T.Vector3(), jc = new T.Vector3(), jp = new T.Vector3();
    function majRubans(dt) {
      const d = jd, c = jc;
      for (const nom in jets) { const j = jets[nom], J = JETS[nom], vif = horloge - j.t < 0.22 + dt /* même à peu d’images par seconde, le jet ne clignote pas */; d.copy(j.p).sub(j.o); const lg = d.length(), plus = J.envers ? 1 : 1 + (nom === 'flamme' ? 2.4 : 0.9) / Math.max(1, lg); c.set(-d.z, 0, d.x).normalize();
        if (vif) for (let i = 0; i < j.n; i++) { let u = (i / j.n + horloge * J.v) % 1; if (J.envers) u = 1 - u;
          const onde = Math.sin(u * 11 - horloge * 17 + (i % 3)) * J.amp * u, on2 = Math.cos(u * 8 - horloge * 13 + i) * J.amp * 0.6 * u;
          jp.copy(j.o).addScaledVector(d, u * plus).addScaledVector(c, onde); jp.y += on2 + (nom === 'flamme' ? u * u * 0.45 : nom === 'mousse' ? -u * u * 0.3 : 0);
          const e = J.envers ? J.b + (J.a - J.b) * u : J.a + (J.b - J.a) * u; poserVol(J.tex, jp, e, i * 2.4 + horloge * (i % 2 ? 5 : -5), 1, 1, 1, u > 0.82 ? (1 - u) / 0.18 : 1); } }
    }
    /* volutes dessinées, à la place des fumées floues */
    const volute = (x, y, z, o) => brin('volute', x, y, z, { vx: (o && o.vx || 0) * 0.6, vy: (o && o.vy || 0.6) * 0.6, vz: (o && o.vz || 0) * 0.6, taille: Math.min(0.55, (o && o.r || 0.25) * 1.5), fin: Math.min(1.1, (o && o.r || 0.25) * 3), vie: Math.min(1.1, o && o.vie || 0.8), tour: h(-1.2, 1.2) });
    let ajouter0 = null;
    return {
      /* un tracé à vide de chaque sorte : la carte graphique finit ses programmes sous l'affiche, pas au premier coup */
      amorcer(oui) { for (const v of [...Object.values(vols), lignes]) { v.m.visible = oui; v.m.geometry.instanceCount = oui ? 1 : 0; } },
      volutes(oui) { const F = s.effets; if (!F) return; s.sansVapeur = !!oui; if (!ajouter0) ajouter0 = F.ajouter; let n = 0, t0 = 0; F.ajouter = oui ? (k, x, y, z, o) => { if (k !== 2 && k !== 3) return ajouter0(k, x, y, z, o); if (horloge - t0 > 0.1) { t0 = horloge; n = 0; } if (n++ < 3) volute(x, y, z, o); return {}; } : ajouter0; },
      /* les traînées du laser restent sur les pièces, et tournent avec le plateau */
      tourner(da, p) { if (!p) return; const c = Math.cos(da * Math.PI / 180), si = Math.sin(da * Math.PI / 180); for (const t of marques) if (t.vu) { const dx = t.p.x - p.x, dz = t.p.z - p.z; t.p.x = p.x + dx * c + dz * si; t.p.z = p.z - dx * si + dz * c; } },
      vider() {
        for (const n in jets) jets[n].t = -9; for (const t of marques) t.vu = false; for (const k in vols) { vols[k].n = 0; vols[k].fin(); } lignes.n = 0; lignes.fin(); if (laser) { laser.t = -9; for (const m of laser.m) m.visible = false; } for (const b of brins) if (b) b.vu = false; for (const t of traits) if (t) t.vu = false; },
      evenement(e) {
        if (!e.arme && e.type !== 'gobe') return;
        const o = V(e.ox || 0, e.oy || 0, e.oz || 0), p = V(e.x, e.y, e.z);
        if (e.type === 'arme') { brin('eclat', o.x, o.y, o.z, { taille: 0.9, fin: 1.5, vie: 0.1 }); for (let i = 0; i < 4; i++) brin('fumee', o.x, o.y, o.z, { vx: h(-1, 1), vy: h(0, 1.4), vz: h(-.5, 1.5), taille: 0.3, fin: 0.8, vie: 0.5 }); }
        else if (e.type === 'balle') { trait(o.clone().lerp(p, h(0.1, 0.5)), p, 0.028, '#fff2a0', 0.07); brin('eclat', o.x, o.y, o.z, { taille: h(0.45, 0.7), vie: 0.06 }); brin(e.touche ? 'eclat' : 'fumee', p.x, p.y, p.z, { taille: 0.28, fin: 0.55, vie: 0.14 }); }
        else if (e.type === 'flamme') { tenir('flamme', o, p); brin('lueur', p.x, p.y, p.z + 0.2, { taille: 1.4, fin: 2.0, vie: 0.14 }); brin('feu', p.x + h(-.7, .7), p.y + h(-.3, .6), p.z + h(-.3, .3), { vy: h(.6, 1.8), taille: 0.35, fin: 0.7, vie: 0.6 }); if (Math.random() < 0.18) volute(p.x, p.y + 0.6, p.z, { vy: 1.6, r: 0.25 }); }
        else if (e.type === 'neige') { tenir('neige', o, p); brin('mousse', p.x + h(-.3, .3), p.y + h(-.2, .3), p.z, { taille: 0.2, fin: 0.5, vie: 0.35 }); }
        else if (e.type === 'mousse') { tenir('mousse', o, p); brin('mousse', p.x + h(-.5, .5), p.y + h(-.3, .3), p.z, { vy: -0.4, taille: 0.3, fin: 0.6, vie: 0.8, g: 2 }); }
        else if (e.type === 'confettis') { brin('eclat', o.x, o.y, o.z, { taille: 0.9, vie: 0.1 }); for (let i = 0; i < 46; i++) brin('carre', p.x, p.y, p.z, { couleur: ['#ff5f86', '#35a8d8', '#ffc91f', '#8be04a', '#b05cff'][i % 5], vx: h(-4, 4), vy: h(1, 6), vz: h(-3, 3), g: 9, taille: h(0.1, 0.19), fin: 0.1, vie: h(0.7, 1.3), tour: h(-12, 12) }); }
        else if (e.type === 'branches') { for (const b of e.br || []) { const a = V(...b[0]), c = V(...b[1]), r = 0.045 - b[2] * 0.008; zigzag(a, c, r, 0.22, 0.34 + b[2] * 0.05); brin('eclat', c.x, c.y, c.z + 0.3, { taille: 0.55, vie: 0.22 }); } }
        else if (e.type === 'foudre') { zigzag(V(p.x + h(-.5, .5), p.y + 7, p.z), p, 0.11, 0.4, 0.3); zigzag(V(p.x + h(-2, 2), p.y + 7, p.z), p, 0.05, 0.5, 0.2); zigzag(o, V(o.x + h(-.4, .4), o.y + 1.4, o.z - .2), 0.025, 0.14); brin('eclat', p.x, p.y + 0.2, p.z, { taille: 1.8, fin: 2.6, vie: 0.16 }); if (s.secouer) s.secouer(0.5); }
        else if (e.type === 'eclair') { const l = e.pts || []; for (let i = 0; i + 1 < l.length; i++) { zigzag(V(...l[i]), V(...l[i + 1]), 0.03, 0.14); brin('eclat', l[i + 1][0], l[i + 1][1], l[i + 1][2], { taille: 0.4, vie: 0.1 }); } }
        else if (e.type === 'laser') { if (!laser) { laser = { m: [['#ff3050', 0.11], ['#fff0f4', 0.042]].map(([c, r]) => { const m = new T.Mesh(baton, plat(null, c)); m.layers.set(2); m.frustumCulled = false; m.renderOrder = 6; m.userData.r = r; racine.add(m); return m; }) }; } laser.t = horloge; for (const m of laser.m) { m.position.copy(o); m.lookAt(p); m.scale.set(m.userData.r, m.userData.r, o.distanceTo(p)); m.visible = true; } brin('eclat', o.x, o.y, o.z, { taille: 0.6, vie: 0.07 }); for (const q of e.marques || []) { let t = marques.length < 90 ? null : marques.reduce((a, b) => (a.t < b.t ? a : b)); if (!t) { t = { p: new T.Vector3() }; marques.push(t); } t.t = horloge; t.p.set(q[0], q[1], q[2]); t.vu = true; brin('eclat', q[0], q[1], q[2], { taille: 0.25, vie: 0.05 }); } }
        else if (e.type === 'aspire') { tenir('aspire', o, p); for (let i = 0; i < 5; i++) { const a = V(p.x + h(-1, 1), p.y + h(-.8, 1), p.z + h(-1, 1)), v = o.clone().sub(a).multiplyScalar(2.6); brin('fumee', a.x, a.y, a.z, { vx: v.x, vy: v.y, vz: v.z, taille: 0.16, fin: 0.06, vie: 0.36 }); } }
        else if (e.type === 'gobe') brin('eclat', p.x, p.y, p.z, { taille: 0.7, fin: 0.1, vie: 0.18 });
      },
      maj(dt) {
        horloge += dt; majRubans(dt);
        if (laser) for (const m of laser.m) { m.visible = horloge - laser.t < 0.12 + dt; m.scale.x = m.scale.y = m.userData.r * (1 + 0.18 * Math.sin(horloge * 46)); }
        for (const t of marques) { if (!t.vu) continue; const age = horloge - t.t; if (age > 1.6) { t.vu = false; continue; } const e = 0.34 * (1 - age / 2.2) + 0.03 * Math.sin(horloge * 30 + t.t * 9); poserVol('lueur', t.p, e, 0, 1, 1, 1, 1 - age / 1.6); }
        for (const b of brins) { if (!b || !b.vu) continue; b.t += dt; const k = b.t / b.vie; if (k >= 1) { b.vu = false; continue; } b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.exp(-dt * 2.2)); const e = b.a + (b.b - b.a) * k; poserVol(b.tex, b.p, e, b.roule + b.tour * b.t, b.c.r, b.c.g, b.c.b, k < 0.65 ? 1 : (1 - k) / 0.35); }
        for (const t of traits) { if (!t || !t.vu) continue; t.t += dt; if (t.t >= t.vie) { t.vu = false; continue; } const n = lignes.n++, { iA, iB, iC } = lignes.t; iA.setXYZW(n, t.a.x, t.a.y, t.a.z, t.r * (1 - 0.5 * t.t / t.vie)); iB.setXYZ(n, t.b.x, t.b.y, t.b.z); iC.setXYZ(n, t.c.r, t.c.g, t.c.b); }
        for (const k in vols) vols[k].fin(); lignes.fin();
      }
    };
  };

  /* ───────── la foule : les pièces « sages » d'un même modèle sont dessinées en une fois ───────── */
  const CAP = 340, SEULS = /^(ampoule|poisson|chaudiere|bouilloire|auge)$/;
  FC.foule = function (s) {
    const lots = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), Qa = new T.Quaternion(), V3 = new T.Vector3(), UN = new T.Vector3(1, 1, 1);
    let actif = false, tour = 0; const E3 = new T.Vector3();
    /* un débris est une forme commune, étirée à ses mesures (0,4 × 0,3 × 0,06 rangées par longueur) */
    const echelle = (o) => { const t = o.taille, a = t[0], b = t[1], c = t[2], r = (x, i) => { let n = 0; for (let j = 0; j < 3; j++) if (t[j] > x || (t[j] === x && j < i)) n++; return x / (n === 0 ? 0.4 : n === 1 ? 0.3 : 0.06); }; return E3.set(r(a, 0), r(b, 1), r(c, 2)); };
    const marque = (o) => o.feu || o.gele || o.charge || o.colle || o.huile || o.mouille > 0.08 || o.noir > 0.05;
    const sage = (o) => !o.projectile && !o.temoin && !(o.contenu && o.niveau > 0) && !(o.debris && o.fond > 0 && o.fond < 1) && !o.role && !o.affaisse && !o.dedans && !(FC.estVerre(o.type) && marque(o)) && !(o.meche > 0) && !o.ech && !o.gonfle && !(o.fele > 0.01) && !(o.niveauV != null) && o.type !== '_platine' && !o.type.startsWith('aquarium') && !SEULS.test(o.type);
    const connus = new WeakMap();   // le lot d'une pièce ne se cherche qu'une fois
    function lot(o) { let c = connus.get(o); if (!c || c.type !== o.type || c.matiere !== o.matiere || c.taille !== o.taille || c.tour !== tour) connus.set(o, c = { type: o.type, matiere: o.matiere, taille: o.taille, tour, l: chercher(o) }); return c.l; }
    function chercher(o) {
      const eclat = o.debris && FC.protoDebris ? FC.protoDebris(o) : null; if (o.debris && !eclat) return null;
      const cle = eclat ? 'éclat ' + eclat.cle : o.type + '|' + o.taille.join() + '|' + o.matiere;
      let l = lots.get(cle);
      if (l === undefined) {
        l = null;
        if (eclat) { const meshes = []; eclat.p.updateMatrixWorld(true); eclat.p.traverse((x) => { if (x.isMesh) meshes.push(x); }); l = { n: 0, parts: null, e: etats() }; l.parts = meshes.map((x) => instances(x, x.userData.trait, null, l.e)); }
        else try {
          const def = ((s.niveau && s.niveau.objets) || []).find((q) => q.id === o.id) || {}, it = { taille: o.taille, matiere: o.matiere, forme: o.forme, couleur: def.couleur }, plein = FC.modele(o.type, it), r = FC.modele(o.type, Object.assign({ simple: true }, it)), lourds = [];
          plein.traverse((x) => { if (x.isMesh && x.visible) lourds.push(x.geometry.attributes.position.count > 1900); });   // l'ombre portée se décide sur la pièce fine : rien ne change à l'œil
          r.updateMatrixWorld(true); const meshes = [];   // une pièce sage ne bouge aucune de ses parties : tout se fige
          r.traverse((x) => { if (x.isMesh && x.visible) meshes.push(x); });
          if (meshes.length && meshes.length <= 10) { l = { n: 0, parts: null, e: etats() }; l.parts = meshes.map((x, k) => instances(x, x.userData.trait || lourds[k], null, l.e)); }   /* les pièces chargées en triangles ne portent pas d’ombre : la carte graphique respire */
          if (l && FC.estVerre(o.type)) { const g0 = FC.geo.simple; FC.geo.simple = true; let v; try { v = FC.verreRond(o.type, o.taille); } finally { FC.geo.simple = g0; } const q = instances(v, false, s.voiles); q.i.userData.v = v.userData.v; l.parts.push(q); }
        } catch (e) { console.warn(e); }
        lots.set(cle, l);
      }
      return l;
    }
    /* l'état de chaque pièce d'un lot (partagé par le corps et le contour) ; envoyé seulement si une pièce au moins en a un */
    function etats() { const e = {}; for (const [n, w] of [['iE1', 4], ['iE3', 4], ['iGr', 1]]) { e[n] = new T.InstancedBufferAttribute(new Float32Array(CAP * w), w); e[n].setUsage(T.DynamicDrawUsage); } e.vif = e.avant = false; return e; }
    const vues = new WeakMap(), cap = (x) => (x > 1 ? 1 : x > 0 ? x : 0);
    /* une pièce marquée : son état glisse vers celui du moteur, et une vue légère sert aux flammes */
    function vue(o, dt) {
      let v = vues.get(o); const neuf = !v; if (neuf) vues.set(o, v = { taille: o.taille, s: 1, etat: { graine: Math.random() }, a: new Float32Array(8) });
      const mm = FC.matieres && FC.matieres[o.matiere], a = v.a, but = [o.mouille || 0, o.feu || 0, o.gele || 0, cap(o.charge), cap(o.huile), mm && mm.brule == null && !mm.fond ? cap(((o.temp || 20) - 180) / 500) : 0, o.noir || 0, cap(o.colle)], vit = [5, 5, 4, 14, 5, 3, 3, 5];
      let reste = false; for (let i = 0; i < 8; i++) { a[i] = neuf ? but[i] : a[i] + (but[i] - a[i]) * (1 - Math.exp(-vit[i] * dt)); if (a[i] > 0.004) reste = true; else a[i] = 0; }
      if (!reste && !marque(o)) vues.delete(o); return v;
    }
    function instances(x, sansOmbre, ou, e) {
      let geo = x.geometry; if (e) { geo = new T.BufferGeometry(); for (const n in x.geometry.attributes) geo.setAttribute(n, x.geometry.attributes[n]); geo.setIndex(x.geometry.index); geo.setDrawRange(x.geometry.drawRange.start, x.geometry.drawRange.count); geo.boundingSphere = x.geometry.boundingSphere; for (const n of ['iE1', 'iE3', 'iGr']) geo.setAttribute(n, e[n]); }
      const i = new T.InstancedMesh(geo, FC.jumeau(x.material), CAP); i.userData = { etat: x.userData.etat, trait: x.userData.trait, gras: x.userData.gras }; i.onBeforeRender = x.onBeforeRender; i.frustumCulled = false; i.matrixAutoUpdate = false; i.count = 0; i.visible = false; i.layers.set(2); if (!sansOmbre && !ou) i.layers.enable(4); /* 2 : l'image ; 4 : l'ombre des pièces en foule */ i.renderOrder = x.renderOrder; i.instanceMatrix.setUsage(T.DynamicDrawUsage);
      (ou || s.scene3D).add(i); return { i, ou: ou || s.scene3D, rel: x.matrixWorld.clone(), net: x.matrixWorld.equals(UNITE) };
    }
    return {
      vider() { for (const l of lots.values()) if (l) for (const p of l.parts) { p.ou.remove(p.i); if (p.i.geometry.attributes.iE1) p.i.geometry.dispose(); p.i.dispose(); } lots.clear(); actif = false; tour++; },
      activer(b) { actif = !!b; }, vive: () => actif,
      debut() { for (const l of lots.values()) if (l) { l.n = 0; if (l.e) { l.e.avant = l.e.vif; l.e.vif = false; } } },
      /* rend faux (la pièce sera dessinée à part), vrai, ou la vue légère d'une pièce mouillée, en feu… */
      prendre(o, alpha, dt) {
        if (!(actif || o.debris) || !sage(o)) return false; const l = lot(o); if (!l || l.n >= CAP) return false;
        const a = o.x0 == null ? 1 : alpha; V3.set(o.x0 == null ? o.x : o.x0 + (o.x - o.x0) * a, o.y0 == null ? o.y : o.y0 + (o.y - o.y0) * a, o.z0 == null ? o.z : o.z0 + (o.z - o.z0) * a);
        Q.set(o.qx, o.qy, o.qz, o.qw); if (o.qw0 != null) { Qa.set(o.qx0, o.qy0, o.qz0, o.qw0); Qa.slerp(Q, a); Q.copy(Qa); }
        M.compose(V3, Q, o.debris ? echelle(o) : UN); for (const p of l.parts) { const m = p.i.instanceMatrix.array; (p.net ? M : Mtmp.multiplyMatrices(M, p.rel)).toArray(m, l.n * 16); } let v = true; const e = l.e, k = l.n * 4;
        if (e) { if (marque(o) || vues.has(o)) { v = vue(o, dt || 0); v.x = V3.x; v.y = V3.y; v.z = V3.z; for (let i = 0; i < 4; i++) { e.iE1.array[k + i] = v.a[i]; e.iE3.array[k + i] = v.a[4 + i]; } e.iGr.array[l.n] = v.etat.graine; e.vif = true; } else if (e.vif || e.avant) { e.iE1.array.fill(0, k, k + 4); e.iE3.array.fill(0, k, k + 4); } }
        l.n++; return v;
      },
      fin() { for (const l of lots.values()) if (l && l.e && l.n && (l.e.vif || l.e.avant)) for (const [n, w] of [['iE1', 4], ['iE3', 4], ['iGr', 1]]) { l.e[n].clearUpdateRanges(); l.e[n].addUpdateRange(0, l.n * w); l.e[n].needsUpdate = true; }
        for (const l of lots.values()) if (l) for (const p of l.parts) { p.i.count = l.n; p.i.visible = l.n > 0; if (l.n) { const a = p.i.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, l.n * 16); a.needsUpdate = true; } } }
    };
  };
  const Mtmp = new T.Matrix4(), UNITE = new T.Matrix4();
})(typeof window !== 'undefined' ? window : globalThis);
