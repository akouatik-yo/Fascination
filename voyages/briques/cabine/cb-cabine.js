/* cabine · l'intérieur, en vrai volume : on tire le rideau, on tourne le cadran de « moi » à « miette », et le décor grandit autour de nous.
   CB.passage(hote, { sens: 1 (rapetisser) | -1 (grandir), env, son, preparer() (appelé dès que le rideau est tiré), fini() }) → { fermer() }   Unités : mètres. */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, PI = Math.PI, borne = (x, a, b) => (x < a ? a : x > b ? b : x), doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
  const toile = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  function hasard(g) { return () => (g = (g * 48271) % 2147483647) / 2147483647; }

  /* ── les images peintes : bois, cadran, petits portraits ── */
  const bois = (fond, veine, lattes) => toile(1024, 1024, (x, w, h) => {
    const a = hasard(11); x.fillStyle = fond; x.fillRect(0, 0, w, h);
    const l = w / lattes;
    for (let i = 0; i < lattes; i++) {
      x.fillStyle = 'rgba(' + (a() < .5 ? '0,0,0,' : '255,190,120,') + (.04 + a() * .1) + ')'; x.fillRect(i * l, 0, l, h);
      x.strokeStyle = veine; for (let k = 0; k < 26; k++) { x.lineWidth = .6 + a() * 2.4; x.globalAlpha = .12 + a() * .3; const u = i * l + a() * l; x.beginPath(); x.moveTo(u, 0); for (let y = 0; y <= h; y += 64) x.lineTo(u + Math.sin(y * .01 + k) * 5 * a(), y); x.stroke(); }
      x.globalAlpha = 1; x.fillStyle = 'rgba(20,6,2,.7)'; x.fillRect(i * l, 0, 5, h); x.fillStyle = 'rgba(255,200,130,.18)'; x.fillRect(i * l + 5, 0, 2, h);
      const ny = a() * h; x.fillStyle = 'rgba(40,14,5,.55)'; x.beginPath(); x.ellipse(i * l + l * (.3 + a() * .4), ny, 7, 14, 0, 0, 7); x.fill();
    }
  });
  function silhouette(x, quoi, s) {
    x.beginPath();
    const rond = (a, b, r) => { x.moveTo(a + r, b); x.arc(a, b, r, 0, 7); };
    if (quoi === 'moi') { rond(0, -.72 * s, .17 * s); x.roundRect(-.22 * s, -.52 * s, .44 * s, .52 * s, .16 * s); x.rect(-.17 * s, -.05 * s, .13 * s, .5 * s); x.rect(.04 * s, -.05 * s, .13 * s, .5 * s); }
    else if (quoi === 'enfant') { rond(0, -.4 * s, .2 * s); x.roundRect(-.18 * s, -.18 * s, .36 * s, .4 * s, .12 * s); x.rect(-.13 * s, .18 * s, .1 * s, .27 * s); x.rect(.03 * s, .18 * s, .1 * s, .27 * s); }
    else if (quoi === 'chat') { rond(0, -.02 * s, .22 * s); x.moveTo(-.22 * s, -.08 * s); x.lineTo(-.18 * s, -.38 * s); x.lineTo(-.02 * s, -.2 * s); x.moveTo(.22 * s, -.08 * s); x.lineTo(.18 * s, -.38 * s); x.lineTo(.02 * s, -.2 * s); x.ellipse(0, .3 * s, .25 * s, .17 * s, 0, 0, 7); }
    else if (quoi === 'theiere') { x.ellipse(0, .12 * s, .27 * s, .22 * s, 0, 0, 7); x.rect(-.07 * s, -.18 * s, .14 * s, .1 * s); rond(0, -.22 * s, .06 * s); x.moveTo(.2 * s, .12 * s); x.lineTo(.45 * s, -.12 * s); x.lineTo(.4 * s, .04 * s); x.lineTo(.22 * s, .24 * s); x.moveTo(-.25 * s, .02 * s); x.arc(-.28 * s, .12 * s, .13 * s, PI * .5, PI * 1.5); }
    else if (quoi === 'souris') { x.ellipse(0, .1 * s, .24 * s, .15 * s, 0, 0, 7); rond(.17 * s, -.05 * s, .09 * s); x.rect(-.46 * s, .18 * s, .26 * s, .035 * s); }
    else if (quoi === 'bouton') { x.arc(0, .1 * s, .19 * s, 0, 7); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.moveTo(a * .06 * s + .035 * s, .1 * s + b * .06 * s); x.arc(a * .06 * s, .1 * s + b * .06 * s, .035 * s, 0, 7, true); } }
    else { rond(-.06 * s, .14 * s, .09 * s); rond(.07 * s, .17 * s, .06 * s); rond(.01 * s, .06 * s, .055 * s); }
    x.fill();
  }
  const cadranImage = () => toile(1024, 1024, (x, w) => {
    const c = w / 2, g = x.createRadialGradient(c, c - 60, 40, c, c, 500); g.addColorStop(0, '#fff3d6'); g.addColorStop(.75, '#f0d49a'); g.addColorStop(1, '#c9964e');
    x.fillStyle = '#b9822f'; x.beginPath(); x.arc(c, c, 508, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(c, c, 462, 0, 7); x.fill();
    x.strokeStyle = '#7a4a20'; x.lineWidth = 6; x.beginPath(); x.arc(c, c, 444, 0, 7); x.stroke();
    for (let i = 0; i <= 36; i++) { const a = -PI * .75 + i / 36 * PI * 1.5, r = i % 6 ? 200 : 182; x.lineWidth = i % 6 ? 4 : 9; x.beginPath(); x.moveTo(c + Math.sin(a) * r, c - Math.cos(a) * r); x.lineTo(c + Math.sin(a) * 222, c - Math.cos(a) * 222); x.stroke(); }
    ['moi', 'enfant', 'chat', 'theiere', 'souris', 'bouton', 'miette'].forEach((q, i) => { const a = -PI * .75 + i / 6 * PI * 1.5; x.save(); x.translate(c + Math.sin(a) * 332, c - Math.cos(a) * 332); x.fillStyle = i === 6 ? '#93203a' : i === 0 ? '#233a63' : '#5a2f1c'; silhouette(x, q, 190 - i * 10); x.restore(); });
  });
  const portrait = (i) => toile(128, 160, (x) => { x.fillStyle = '#f8ecd2'; x.fillRect(0, 0, 128, 160); x.fillStyle = ['#46627f', '#7f4660', '#5c7046', '#8a6a3a'][i]; x.fillRect(10, 10, 108, 124); x.save(); x.translate(64, 88); x.fillStyle = '#1d1420'; silhouette(x, ['chat', 'theiere', 'souris', 'moi'][i], [120, 110, 150, 80][i]); x.restore(); });

  CB.passage = function (hote, o) {
    const T = R.THREE, S = (R.JX && R.JX.son) || { note() {}, bruit() {}, eveiller() {} };
    const boite = document.createElement('div'); boite.className = 'cb-passage'; const cv = document.createElement('canvas'), voile = document.createElement('i'); boite.append(cv, voile); hote.appendChild(boite);
    const rendu = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    rendu.toneMapping = T.ACESFilmicToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap;
    const L = hote.clientWidth || innerWidth, H = hote.clientHeight || innerHeight; rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.3e6 / (L * H)))); rendu.setSize(L, H, false);
    const scene = new T.Scene(); scene.background = new T.Color(0x120a14);
    const cam = new T.PerspectiveCamera(60, L / H, .02, 12); scene.add(cam);
    const tex = (c, rx = 1, ry = 1) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
    const mat = (c, r = .7, m = 0, plus) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, plus));
    const velours2 = mat(0xa8203a, .9), laiton = mat(0xd9a94a, .32, .85), velours = mat(0xa3213f, .92, 0, { side: T.DoubleSide }), sombre = mat(0x3a1e15, .6), bleu = mat(0x233a63, .85);
    const mettre = (g, m, x, y, z, parent = scene) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
    const bloc = (l, h, p, m, x, y, z, parent) => mettre(new T.BoxGeometry(l, h, p), m, x, y, z, parent);
    const cyl = (r1, r2, h, m, x, y, z, n = 20, parent) => mettre(new T.CylinderGeometry(r1, r2, h, n), m, x, y, z, parent);

    /* le sol, les murs, l'ouverture sur la salle à droite */
    const solT = tex(bois('#6b3a1f', '#2a1006', 7), 1.4, 1.4), murT = tex(bois('#8a4c2a', '#3a170a', 6), 1, 1.6);
    const sol = mettre(new T.PlaneGeometry(2.2, 1.9), mat(0xffffff, .55, 0, { map: solT }), 0, 0, .15); sol.rotation.x = -PI / 2; sol.castShadow = false;
    const mur = mat(0xffffff, .6, 0, { map: murT });
    bloc(1.0, 2.3, .04, mur, -.33, 1.15, -.57); bloc(.1, 2.3, .04, mur, .79, 1.15, -.57); bloc(.57, .3, .04, mur, .455, 2.15, -.57);
    bloc(.04, 2.3, 1.7, mur, -.83, 1.15, .25); bloc(.04, 2.3, 1.7, mur, .86, 1.15, .25);
    for (const x of [-.81, .175, .745]) cyl(.022, .022, 2.3, laiton, x, 1.15, -.545, 12);
    bloc(1.7, .06, .03, sombre, 0, .03, -.545).visible = false;
    for (const x of [-.33]) { bloc(.98, .08, .03, sombre, x, .04, -.54); bloc(.98, .04, .035, laiton, x, 1.52, -.54); }
    /* la salle, dehors : floue, chaude */
    const dehors = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), new T.MeshBasicMaterial({ color: 0xc9b0a0 })); dehors.position.set(.5, 1.0, -1.25); scene.add(dehors);
    if (o.env) { const t = tex(toile(512, 512, (x) => { x.filter = 'blur(3px) brightness(1.35)'; x.drawImage(o.env, o.env.width * .39, o.env.height * .3, o.env.width * .22, o.env.height * .44, 0, 0, 512, 512); })); dehors.material.map = t; dehors.material.color.set(0xffffff); }

    /* le tabouret : une tour en devenir */
    const tab = new T.Group(); tab.position.set(.24, 0, -.2); scene.add(tab);
    /* un pied tourné fin : des perles et des gorges, le profil passé à la courbe */
    const pied = new T.SplineCurve([[.001, 0], [.017, .001], [.02, .012], [.012, .024], [.009, .05], [.0085, .09], [.015, .106], [.017, .113], [.015, .12], [.009, .134], [.0078, .2], [.007, .29], [.009, .315], [.014, .33], [.009, .346], [.0085, .37], [.012, .44], [.013, .455], [.001, .46]].map(([a, b]) => new T.Vector2(a, b))).getPoints(110); pied.forEach((q) => { q.x = Math.max(.0005, q.x); });
    const boisTab = mat(0xffffff, .38, 0, { map: tex(bois('#9a5730', '#43190a', 3)) });
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; const m = mettre(new T.LatheGeometry(pied, 36), boisTab, Math.sin(a) * .12, 0, Math.cos(a) * .12, tab); m.rotation.set(-Math.cos(a) * .06, 0, Math.sin(a) * .06); cyl(.0125, .0125, .008, laiton, Math.sin(a) * .118, .062, Math.cos(a) * .118, 32, tab); }
    const anneau = mettre(new T.TorusGeometry(.115, .0045, 10, 90), laiton, 0, .17, 0, tab); anneau.rotation.x = PI / 2;
    cyl(.17, .16, .04, boisTab, 0, .47, 0, 72, tab); const coussin = mettre(new T.SphereGeometry(.158, 64, 20, 0, PI * 2, 0, PI / 2), velours2, 0, .488, 0, tab); coussin.scale.y = .42;
    mettre(new T.SphereGeometry(.018, 12, 8), laiton, 0, .557, 0, tab);

    /* le côté placard à balais et le côté photomaton */
    const balai = new T.Group(); balai.position.set(-.69, 0, -.4); balai.rotation.z = -.09; scene.add(balai);
    cyl(.012, .012, 1.35, boisTab, 0, .82, 0, 8, balai); cyl(.035, .085, .2, mat(0xd9b25a, .9), 0, .12, 0, 14, balai); cyl(.042, .042, .03, velours2, 0, .21, 0, 14, balai);
    for (let i = 0; i < 40; i++) { const a = i * 2.4, r = .02 + (i % 7) * .011; cyl(.0025, .0025, .09, mat(0xe6c36c, .9), Math.cos(a) * r, .04, Math.sin(a) * r, 5, balai); }
    const cadre = new T.Group(); cadre.position.set(-.63, 1.22, -.535); scene.add(cadre);
    bloc(.13, .66, .012, laiton, 0, 0, 0, cadre); for (let i = 0; i < 4; i++) { const p = mettre(new T.PlaneGeometry(.11, .145), mat(0xffffff, .5, 0, { map: tex(portrait(i)) }), 0, .232 - i * .155, .008, cadre); p.rotation.z = (i - 1.5) * .02; }
    for (let i = 0; i < 2; i++) { const x = .06 + i * .07; cyl(.008, .008, .05, laiton, x, 1.5, -.52, 8).rotation.x = PI / 2; }
    const echarpe = cyl(.022, .04, .5, bleu, .065, 1.25, -.5, 10); echarpe.scale.z = .4;
    const abat = cyl(.05, .16, .1, mat(0x2f6b5c, .5, .2, { side: T.DoubleSide }), -.05, 1.82, -.35, 24); abat.castShadow = false; cyl(.004, .004, .5, sombre, -.05, 2.1, -.35, 6);
    const ampoule = mettre(new T.SphereGeometry(.045, 16, 12), new T.MeshBasicMaterial({ color: 0xffe0a0 }), -.05, 1.775, -.35); ampoule.castShadow = false;

    /* au sol : tout ce qui deviendra un paysage */
    const a = hasard(5);
    const bouton = new T.Group(); bouton.position.set(.27, .005, -.36); scene.add(bouton); cyl(.028, .028, .008, mat(0x3f8f8a, .25, .1), 0, 0, 0, 32, bouton); const bord = mettre(new T.TorusGeometry(.024, .0035, 10, 36), mat(0x5fb0a8, .25), 0, .005, 0, bouton); bord.rotation.x = PI / 2; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(.0035, .0035, .002, sombre, u * .007, .005, v * .007, 10, bouton);
    const alu = cyl(.0022, .0022, .055, mat(0xe9c98a, .7), .47, .0022, -.32, 8); alu.rotation.set(PI / 2, 0, .9); mettre(new T.SphereGeometry(.0045, 10, 8), mat(0xc8352c, .5), .449, .0045, -.303);
    const miette = mat(0xd8a25c, .9, 0, { flatShading: true }); for (let i = 0; i < 70; i++) { const r = .001 + a() * a() * .006; const m = mettre(new T.IcosahedronGeometry(r, 0), miette, .1 + a() * .65, r * .6, -.5 + a() * .6); m.rotation.set(a() * 6, a() * 6, a() * 6); }
    const fil = new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new T.Vector3(.3 + i * .03 + a() * .03, .002, -.43 + Math.sin(i * 1.7) * .035))); mettre(new T.TubeGeometry(fil, 60, .0012, 6), mat(0xe0567a, .8), 0, 0, 0);

    /* le rideau et ses franges : des arbres, bientôt */
    const NU = 120, NV = 30, geoR = new T.PlaneGeometry(1, 1, NU, NV), rideau = new T.Mesh(geoR, velours); rideau.frustumCulled = false; rideau.castShadow = rideau.receiveShadow = true; scene.add(rideau);
    geoR.setAttribute('color', new T.BufferAttribute(new Float32Array(geoR.attributes.position.count * 3), 3)); velours.vertexColors = true;
    /* un gland : le cordon, le nœud, la jupe ; vu d'en bas, un sapin */
    const gf = (() => { /* cordon de deux brins torsadés, tête nouée d'un tour de fil, quatorze brins tors qui s'évasent */
      const parts = [], helice = (r0, r1, y0, y1, tours, ph, ep, n) => { const pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = ph + u * tours * PI * 2, r = mel(r0, r1, u); return new T.Vector3(Math.cos(a) * r, mel(y0, y1, u), Math.sin(a) * r); }); parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, ep, 4, false)); };
      for (const ph of [0, PI]) helice(.0011, .0011, .052, .016, 2.5, ph, .0009, 24);
      const tete = new T.SphereGeometry(.0048, 14, 10); tete.scale(1, 1.15, 1); tete.translate(0, .013, 0); parts.push(tete);
      for (const y of [.0085, .007]) { const t = new T.TorusGeometry(.0034, .0007, 5, 18); t.rotateX(PI / 2); t.translate(0, y, 0); parts.push(t); }
      for (let i = 0; i < 14; i++) helice(.0026, .0062 + (i % 3) * .0012, .007, -.032 - (i % 4) * .0015, .35, i / 14 * PI * 2, .00075, 8);
      const g = new T.BufferGeometry(), P = [], N = [], I = [];
      for (const q of parts) { const base = P.length / 3; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (const i of q.index.array) I.push(base + i); q.dispose(); }
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
    })(); const NF = 56, franges = new T.InstancedMesh(gf, mat(0xffffff, .7), NF * 2), M4 = new T.Matrix4(), Q = new T.Quaternion(), V3 = new T.Vector3(), E1 = new T.Vector3(1, 1, 1), axe = new T.Vector3();
    franges.castShadow = true; franges.frustumCulled = false; scene.add(franges); for (let i = 0; i < NF * 2; i++) franges.setColorAt(i, new T.Color([0xd9a94a, 0xa3213f, 0xe8bd62, 0x7d1a33][i % 4]));
    const tringle = cyl(.014, .014, .72, laiton, .46, 2.01, -.5, 12); tringle.rotation.z = PI / 2; mettre(new T.SphereGeometry(.028, 14, 10), laiton, .1, 2.01, -.5);
    const anneaux = []; for (let i = 0; i < 9; i++) { const m = mettre(new T.TorusGeometry(.024, .004, 8, 20), laiton, 0, 2.01, -.5); m.rotation.y = PI / 2; anneaux.push(m); }
    let ferme = o.sens > 0 ? 0 : 1, vent = 0;
    const plis = (u, c, t) => ({ x: .765 - u * mel(.15, .61, c), z: -.50 + Math.sin(u * PI * 2 * 7 + .4) * mel(.04, .022, c) + Math.sin(u * 9 + t * 1.3) * .004 * (1 + vent * 5) });
    function poserRideau(t) {
      const p = geoR.attributes.position, col = geoR.attributes.color;
      for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) { const u = i / NU, v = j / NV, q = plis(u, ferme, t), bas = 1 - v; p.setXYZ(k, q.x, mel(2.0, .072, v) + (v > .99 ? Math.sin(u * PI * 14) * .004 : 0), q.z + Math.sin(u * 13 + t * 2) * .012 * vent * v + (1 - bas) * .004); const s = .62 + .38 * (.5 + .5 * Math.sin(u * PI * 2 * 7 + .4)); col.setXYZ(k, s, s, s); }
      p.needsUpdate = col.needsUpdate = true; geoR.computeVertexNormals();
      for (let i = 0; i < NF * 2; i++) { const u = ((i % NF) + .5 * (i / NF | 0)) / NF, q = plis(u, ferme, t), bal = Math.sin(t * 1.7 + i) * .05; Q.setFromAxisAngle(axe.set(0, 0, 1), bal); V3.set(q.x, .042 + (i % 5) * .005, q.z + (i < NF ? .004 : -.008)); E1.set(1, .8 + (i * 7 % 5) * .12, 1); franges.setMatrixAt(i, M4.compose(V3, Q, E1)); }
      franges.instanceMatrix.needsUpdate = true;
      anneaux.forEach((m, i) => { m.position.x = plis(i / 8, ferme, t).x; });
    }

    /* le cadran */
    const cadran = new T.Group(); cadran.position.set(-.27, 1.02, -.535); cadran.scale.setScalar(1.22); scene.add(cadran);
    const face = mettre(new T.CircleGeometry(.25, 64), mat(0xffffff, .45, 0, { map: tex(cadranImage()), emissive: 0x332208 }), 0, 0, .012, cadran); face.castShadow = false;
    mettre(new T.TorusGeometry(.256, .017, 14, 72), laiton, 0, 0, .014, cadran);
    const aiguille = new T.Group(); aiguille.position.z = .03; cadran.add(aiguille);
    bloc(.02, .15, .012, mat(0x93203a, .35, .2), 0, .06, 0, aiguille); const pointe = mettre(new T.ConeGeometry(.022, .05, 4), mat(0x93203a, .35, .2), 0, .155, 0, aiguille); pointe.scale.z = .35;
    cyl(.052, .06, .035, laiton, 0, 0, .012, 32, aiguille).rotation.x = PI / 2; for (let i = 0; i < 12; i++) mettre(new T.SphereGeometry(.007, 8, 6), laiton, Math.sin(i * PI / 6) * .054, Math.cos(i * PI / 6) * .054, .024, aiguille);
    const halo = new T.Mesh(new T.PlaneGeometry(.9, .9), new T.MeshBasicMaterial({ map: tex(toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 30, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); })), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); halo.position.set(0, 0, .004); cadran.add(halo);

    /* la poussière dorée, et le grain qui passe comme une planète */
    const ND = 260, pd = new Float32Array(ND * 3); for (let i = 0; i < ND; i++) pd.set([-.5 + a() * 1.2, a() * a() * 1.3, -.5 + a() * .9], i * 3);
    const gd = new T.BufferGeometry(); gd.setAttribute('position', new T.BufferAttribute(pd, 3));
    const rondT = tex(toile(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.4, 'rgba(255,200,120,.5)'); g.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
    const poussiere = new T.Points(gd, new T.PointsMaterial({ map: rondT, size: .006, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 })); poussiere.frustumCulled = false; scene.add(poussiere);
    const grain = new T.Group(); grain.visible = false; cam.add(grain);
    { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .16 * Math.sin(v.x * 7) * Math.sin(v.y * 9 + 1) * Math.sin(v.z * 8 + 2); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); grain.add(new T.Mesh(g, mat(0xcdb48f, 1, 0, { emissive: 0x3a2410 })));
      const poils = []; for (let i = 0; i < 300; i++) { v.set(a() - .5, a() - .5, a() - .5).normalize(); poils.push(v.x, v.y, v.z); const k = 1.25 + a() * .7; poils.push(v.x * k + (a() - .5) * .4, v.y * k + (a() - .5) * .4, v.z * k); }
      const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.Float32BufferAttribute(poils, 3)); grain.add(new T.LineSegments(gp, new T.LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: .65 })));
      const an = new T.Mesh(new T.TorusGeometry(1.85, .025, 6, 80), new T.MeshBasicMaterial({ color: 0xe0567a })); an.rotation.set(1.25, .35, 0); grain.add(an); }

    /* les lumières */
    scene.add(new T.HemisphereLight(0xffdcb0, 0x8a4a34, 1.15));
    const spot = new T.SpotLight(0xffc67a, 7, 6, 1.15, .6, 1.4); spot.position.set(-.05, 1.76, -.2); spot.target.position.set(.15, 0, -.15); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = .05; spot.shadow.bias = -.0004; scene.add(spot, spot.target);
    const contre = new T.PointLight(0xff9a50, .35, 1.6, 1.4); contre.position.set(.05, .22, .12); scene.add(contre);
    const face2 = new T.DirectionalLight(0xffe0c0, .7); face2.position.set(.3, .6, 1); scene.add(face2);
    const dessous = new T.PointLight(0xffd080, 0, .6, 1.6); dessous.position.set(.47, .04, -.62); scene.add(dessous);
    const lueur = new T.Sprite(new T.SpriteMaterial({ map: rondT, color: 0xffcc80, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, opacity: 0 })); lueur.position.set(.44, .03, -.52); scene.add(lueur);

    /* une coccinelle grosse comme un fiacre, et, sous les franges, le petit train qui passe déjà, fenêtres allumées */
    const bete = new T.Group(); bete.position.set(.3, .002, -.34); scene.add(bete);
    { const dos = mettre(new T.SphereGeometry(.0085, 24, 14, 0, PI * 2, 0, PI / 2), mat(0xd0342c, .25), 0, .002, 0, bete); dos.scale.z = 1.25; mettre(new T.SphereGeometry(.0042, 14, 10), sombre, 0, .004, .0105, bete); bloc(.0006, .0085, .019, sombre, 0, .0063, 0, bete);
      for (const [x, z] of [[-.004, -.004], [.0045, -.001], [-.0045, .004], [.0038, .006]]) mettre(new T.SphereGeometry(.0017, 8, 6), sombre, x, .0088, z, bete).scale.y = .4;
      for (const s of [-1, 1]) { const an = cyl(.0003, .0003, .007, sombre, s * .002, .008, .0135, 5, bete); an.rotation.set(.7, 0, -s * .5); mettre(new T.SphereGeometry(.0009, 8, 6), new T.MeshBasicMaterial({ color: 0xffe0a0 }), s * .0037, .0105, .0158, bete); for (let i = -1; i <= 1; i++) { const p = cyl(.00045, .00045, .007, sombre, s * .0085, .0022, i * .005, 5, bete); p.rotation.z = s * 1.0; } } }
    const train = new T.Group(); train.position.set(.2, .004, -.468); train.visible = false; scene.add(train);
    { const vitre = new T.MeshBasicMaterial({ color: 0xffd98a }), coques = [mat(0xa3213f, .35, .2), mat(0x2f6b5c, .35, .2), mat(0x233a63, .35, .2)];
      for (let w = 0; w < 3; w++) { const x = -w * .036; bloc(.031, .016, .014, coques[w], x, .012, 0, train); bloc(.033, .003, .016, laiton, x, .0215, 0, train); for (let i = -1; i <= 1; i++) bloc(.006, .006, .0005, vitre, x + i * .009, .0135, .0073, train); for (const u of [-.01, .01]) { const r = cyl(.0042, .0042, .016, sombre, x + u, .0042, 0, 14, train); r.rotation.x = PI / 2; } }
      cyl(.0028, .0028, .01, sombre, .01, .027, 0, 10, train); cyl(.0045, .0028, .004, laiton, .01, .033, 0, 10, train); const phare = new T.Sprite(new T.SpriteMaterial({ map: rondT, color: 0xffe6a8, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); phare.position.set(.02, .012, .004); phare.scale.setScalar(.022); train.add(phare); }
    const bouffees = Array.from({ length: 6 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: rondT, color: 0xfff0e0, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; });
    let sifflet = false;

    /* ── le mouvement ── */
    const P0 = new T.Vector3(.02, 1.2, .66), C0 = new T.Vector3(.03, .93, -.5), P1 = new T.Vector3(.43, .032, -.31), C1 = new T.Vector3(.4, .066, -.52), pos = new T.Vector3(), vise = new T.Vector3();
    function camera(k, t) {
      const e = doux(k), y = P0.y * Math.pow(P1.y / P0.y, e), m = (y - P1.y) / (P0.y - P1.y);
      pos.copy(P1).lerp(P0, m); pos.y = y; vise.copy(C0).lerp(C1, doux(k * 1.7)); const vib = Math.sin(k * PI); pos.x += Math.sin(t * 2.3) * .004 * y * vib; cam.position.copy(pos); cam.lookAt(vise); cam.rotateZ(Math.sin(k * PI * 2) * .045);
      cam.fov = mel(L / H > 1.9 ? 55 : 60, 66, e) + Math.sin(k * PI) * 10; cam.near = Math.max(.0015, y * .06); cam.far = 12; cam.updateProjectionMatrix();
      poussiere.material.size = mel(.006, .0025, e);
      const g = (k - .38) / .42; grain.visible = g > 0 && g < 1; if (grain.visible) { const d = y * 2.2; grain.position.set(mel(-1.25, 1.25, g) * d, (.28 - g * .16) * d, -d * (1.35 - .3 * Math.sin(g * PI))); grain.scale.setScalar(d * .11); grain.rotation.set(t * .3, t * .5, .2); }
      bete.position.x = mel(.33, .395, doux((k - .45) / .55)); bete.position.z = -.385 - .02 * doux((k - .45) / .55); bete.rotation.y = 1.9 + Math.sin(t * 9) * .05; bete.position.y = .002 + Math.abs(Math.sin(t * 11)) * .0006;
      const q = (k - .7) / .3; train.visible = q > 0 && o.sens > 0; if (train.visible) { train.position.x = mel(.27, .52, q); train.position.y = .003 + Math.abs(Math.sin(q * 90)) * .0004; if (!sifflet) { sifflet = true; for (const [fr, r] of [[880, 0], [1108, 0], [880, .28], [1108, .28]]) S.note({ f: fr, d: r ? .6 : .2, v: .045, retard: r, forme: 'triangle', attaque: .03 }); for (let i = 0; i < 14; i++) S.bruit({ f: 900, f2: 400, q: 1.5, d: .09, v: .05, retard: i * .14 }); } }
      bouffees.forEach((b, i) => { const a = (t * 1.6 + i / 6) % 1; b.visible = train.visible && train.position.x - i * .012 > .25; b.position.set(train.position.x + .01 - a * .045, .036 + a * .035, -.468); b.scale.setScalar(.008 + a * .03); b.material.opacity = (1 - a) * .55; });
      const f = doux((k - .6) / .4); dessous.intensity = f * .35; lueur.material.opacity = f * .8; lueur.scale.setScalar(.06 + f * f * .22); voile.style.opacity = String(doux((k - .9) / .1));
    }
    let etat = o.sens > 0 ? 'rideau' : 'retour', k = o.sens > 0 ? 0 : 1, aig = o.sens > 0 ? 0 : 1, vise_f = null, avant = 0, raf = 0, t = 0, mort = false, cran = 0, prepare = false;
    const son = {
      rideau() { for (let i = 0; i < 5; i++) S.bruit({ f: 5200 - i * 300, q: 6, d: .06, v: .07, retard: i * .055 }); S.bruit({ f: 500, f2: 1500, d: .5, v: .1, type: 'lowpass' }); },
      cran(i) { S.note({ f: 760 - i * 42, d: .09, v: .1, forme: 'triangle' }); S.bruit({ f: 3200, q: 8, d: .025, v: .08 }); },
      etirer(sens, d) { const h = sens > 0; for (const [f, v] of [[392, .075], [587, .04], [784, .025], [196, .06]]) S.note({ f: h ? f : f / 5, f2: h ? f / 5 : f, d, v, attaque: .5 }); S.bruit({ f: h ? 2600 : 180, f2: h ? 180 : 2600, q: 1.4, d, v: .09, attaque: d * .4 }); for (let i = 0; i < 12; i++) S.note({ f: 520 * Math.pow(2, [0, 4, 7, 11, 12, 16][i % 6] / 12) * (h ? 1 : .8), d: 1.1, v: .03, retard: .4 + i * d / 14 }); },
      arrivee() { for (const [i, f] of [523, 659, 784, 1046].entries()) S.note({ f, d: 1.4, v: .06, retard: i * .09 }); }
    };
    function lancer() { if (etat !== 'cadran') return; etat = 'va'; halo.material.opacity = 0; son.etirer(1, 6.2); }
    function prepa() { if (prepare) return; prepare = true; if (o.preparer) setTimeout(o.preparer, 60); }
    function tour(ms) {
      if (mort) return; raf = requestAnimationFrame(tour); if (avant && ms - avant < 30) return; const dt = avant ? Math.min(.1, (ms - avant) / 1000) : .033; avant = ms; t += dt;
      vent *= Math.exp(-dt * 2.5);
      if (vise_f != null) { const d = vise_f - ferme; ferme += Math.sign(d) * Math.min(Math.abs(d), dt * 1.7); if (Math.abs(vise_f - ferme) < .002) { ferme = vise_f; vise_f = null; if (ferme === 1 && etat === 'rideau') { etat = 'cadran'; prepa(); S.note({ f: 988, d: .8, v: .07 }); } if (ferme === 0 && etat === 'ouvre') { etat = 'fin'; setTimeout(() => o.fini && o.fini(), 350); } } }
      if (etat === 'cadran') { halo.material.opacity = .55 + .45 * Math.sin(t * 3.4); }
      if (etat === 'rideau' && t > 2.5 && ferme === 0) vent = Math.max(vent, .35 * Math.max(0, Math.sin(t * 2.2)));
      if (etat === 'va') { if (aig < 1) { aig = Math.min(1, aig + dt * .75); const c = Math.floor(aig * 6); if (c > cran) { cran = c; son.cran(c); } } k = Math.min(1, k + dt / 6.4 * (aig > .15 ? 1 : .3)); if (k >= 1) { etat = 'fin'; son.arrivee(); setTimeout(() => o.fini && o.fini(), 260); } }
      if (etat === 'retour') { if (k === 1) son.etirer(-1, 3.4); k = Math.max(0, k - dt / 3.5); aig = Math.min(aig, k * 2); if (k <= 0) { etat = 'ouvre'; vise_f = 0; son.rideau(); } }
      if (etat !== 'fin') { poserRideau(t); aiguille.rotation.z = PI * .75 - aig * PI * 1.5; camera(k, t); }
      const p = gd.attributes.position; for (let i = 0; i < ND; i++) { let y = p.getY(i) + Math.sin(t * .6 + i) * .00012 - .00006; if (y < 0) y = 1.2; p.setY(i, y); } p.needsUpdate = true;
      rendu.render(scene, cam);
    }
    /* le doigt : tirer le rideau, tourner le cadran */
    let doigt = null;
    const centreCadran = () => { V3.copy(cadran.position).project(cam); return [(V3.x + 1) / 2 * cv.clientWidth, (1 - V3.y) / 2 * cv.clientHeight]; };
    cv.addEventListener('pointerdown', (e) => { S.eveiller(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* */ } const c = centreCadran(); doigt = { x: e.clientX, y: e.clientY, f: ferme, a: Math.atan2(e.clientX - c[0], c[1] - e.clientY), aig, bouge: 0 }; });
    cv.addEventListener('pointermove', (e) => {
      if (!doigt) return; doigt.bouge = Math.max(doigt.bouge, Math.hypot(e.clientX - doigt.x, e.clientY - doigt.y));
      if (etat === 'rideau') { vise_f = null; const av = ferme; ferme = borne(doigt.f + (doigt.x - e.clientX) / (cv.clientWidth * .28), 0, 1); vent = Math.min(1, vent + Math.abs(ferme - av) * 6); if (Math.floor(ferme * 7) !== Math.floor(av * 7)) S.bruit({ f: 4200, q: 6, d: .05, v: .06 }); }
      else if (etat === 'cadran') { const c = centreCadran(), n = Math.atan2(e.clientX - c[0], c[1] - e.clientY); let d = n - doigt.a; d = Math.atan2(Math.sin(d), Math.cos(d)); doigt.a = n; aig = borne(aig + d / (PI * 1.5), 0, 1); const q = Math.floor(aig * 6); if (q !== cran) { cran = q; son.cran(q); } if (aig > .45) lancer(); }
    });
    const lever = () => {
      if (!doigt) return; const tape = doigt.bouge < 12; doigt = null;
      if (etat === 'rideau') { vise_f = tape || ferme > .3 ? 1 : 0; if (vise_f === 1) son.rideau(); }
      else if (etat === 'cadran') { if (tape || aig > .15) lancer(); else aig = 0; }
    };
    cv.addEventListener('pointerup', lever); cv.addEventListener('pointercancel', lever);
    poserRideau(0); camera(k, 0); rendu.compile(scene, cam); raf = requestAnimationFrame(tour);
    return {
      fermer() { if (mort) return; mort = true; cancelAnimationFrame(raf); boite.classList.add('part'); setTimeout(() => { scene.traverse((m) => { if (m.geometry) m.geometry.dispose(); const x = m.material; if (x) { if (x.map) x.map.dispose(); x.dispose(); } }); rendu.dispose(); rendu.forceContextLoss(); boite.remove(); }, 900); },
      etat: () => ({ etat, k, ferme, aig }), tirer() { vise_f = 1; son.rideau(); }, tourner() { lancer(); }, aller(v) { k = v; if (etat === 'va') return; etat = 'fige'; ferme = 1; aig = 1; }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
