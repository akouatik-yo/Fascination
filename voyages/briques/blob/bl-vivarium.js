/* Le Blob · le vivarium : une seule bête, deux aspects, une seule caméra.
 * v = BL.vivarium(toile, { monde, graine, fragments, avance | photo, aspect, couleur, planche, volume, grains, objets, bordure, manuel }) ; voir CONTRAT.md § 5 et « Ajouts ».
 * Images : le sol et le vrai (bl-vrai) → la scène en volume (three) → la gélatine (bl-gel-rendu) ou, en vrai, la même mise en ton. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {}, borne = (v, a, b) => v < a ? a : v > b ? b : v, doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DIR = [0.46, -0.74, 0.50], FOV = 30, SOUFRE = { sigma: [0.08, 0.40, 7.5], lait: [0.23, 0.155, 0.002] };
  const hasard = (g) => () => (g = g * 48271 % 2147483647) / 2147483647;

  /* ---- un seul moteur de rendu par toile : changer de scène ne recompile rien ---- */
  const outils = new WeakMap();
  function outil(toile) {
    let o = outils.get(toile); if (o) return o; const T = racine.THREE;
    const R = new T.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace; R.setPixelRatio(1);
    const gl = R.getContext(), e = new T.Scene(), b = (c, i, p, l, h) => { const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new T.Color(0.10, 0.06, 0.045); b('#fff0dd', 8, [-4.0, 7.4, -5.4], 10, 8); b('#5fe6f0', 3, [9, 2.2, -3.2], 12, 3); b('#ffb25e', 3, [-8, 3, 5.2], 6, 6);
    const g = new T.PMREMGenerator(R), env = g.fromScene(e, 0.03).texture;
    o = { R, gl, env, gel: BL.gelRendu(gl, { qualite: 1 }), vrais: {}, W: 0, H: 0 }; outils.set(toile, o); return o;
  }
  BL.outilToile = outil;

  /* ---- peintures calculées ---- */
  const toileDe = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); return c; };
  const gardees = {}, garde = (k, f) => gardees[k] || (gardees[k] = f());
  BL.planches = {
    /* plateau émaillé crème, filet et rosace bleus */
    email: (L = 32, P = 20) => garde('e' + L + 'x' + P, () => { const al = hasard(77); return toileDe(2048, Math.round(2048 * P / L), (x, l, h) => { const u = l / L; x.fillStyle = '#e9dcc4'; x.fillRect(0, 0, l, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${al() < 0.5 ? '120,96,64' : '255,255,255'},${al() * 0.05})`; x.beginPath(); x.arc(al() * l, al() * h, 1 + al() * 26, 0, 7); x.fill(); }
      x.strokeStyle = x.fillStyle = '#2d5f93'; const cadre = (m, w, r) => { x.lineWidth = w * u; x.beginPath(); x.roundRect(m * u, m * u, l - 2 * m * u, h - 2 * m * u, r * u); x.stroke(); }; cadre(1.15, 0.16, 1.5); cadre(1.55, 0.05, 1.2);
      x.save(); x.translate(l / 2, h / 2); x.lineWidth = 0.07 * u; for (let k = 0; k < 16; k++) { x.rotate(Math.PI / 8); x.beginPath(); x.moveTo(1.2 * u, 0); x.bezierCurveTo(2.6 * u, -1.1 * u, 4.4 * u, -u, 5.6 * u, 0); x.bezierCurveTo(4.4 * u, u, 2.6 * u, 1.1 * u, 1.2 * u, 0); x.stroke(); x.beginPath(); x.arc(6.25 * u, 0, 0.13 * u, 0, 7); x.fill(); x.beginPath(); x.ellipse(3.9 * u, 0, 0.9 * u, 0.16 * u, 0, 0, 7); x.fill(); } for (const q of [0.95, 6.8, 7.0]) { x.beginPath(); x.arc(0, 0, q * u, 0, 7); x.stroke(); } x.restore(); }); }),
    noyer: () => garde('n', () => { const al = hasard(31); return toileDe(1024, 1024, (x, l, h) => { x.fillStyle = '#4a2a18'; x.fillRect(0, 0, l, h); for (let k = 0; k < 5; k++) { const y0 = k * h / 5; x.fillStyle = `rgba(${40 + al() * 40},${18 + al() * 20},8,.35)`; x.fillRect(0, y0, l, h / 5); for (let i = 0; i < 90; i++) { const y = y0 + al() * h / 5; x.strokeStyle = `rgba(${al() < 0.5 ? '22,9,3' : '128,78,44'},${0.05 + al() * 0.2})`; x.lineWidth = 0.6 + al() * 2.4; x.beginPath(); const p = al() * 9, a = 2 + al() * 6; for (let u = 0; u <= l; u += 24) x.lineTo(u, Math.min(y0 + h / 5 - 1, Math.max(y0 + 1, y + Math.sin(u / l * 6.283 + p) * a))); x.stroke(); } x.fillStyle = 'rgba(10,4,1,.8)'; x.fillRect(0, y0, l, 2.5); } }); }),
  };

  /* ---- les choses qu'on lui donne ---- */
  BL.bibelots = function (T) {
    const M = (c, r, m = 0, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o)), laiton = M('#d8a24a', 0.24, 1), acier = M('#e9edf0', 0.16, 1), noir = M('#20140e', 0.4);
    const tex = (l, h, f) => { const t = new T.CanvasTexture(toileDe(l, h, f)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const aj = (g, geo, m, p = [0, 0, 0], r) => { const q = new T.Mesh(geo, m); q.position.set(...p); if (r) q.rotation.set(...r); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    let cadran = null;
    return {
      horloge(t) { const g = new T.Group(); cadran = cadran || tex(512, 512, (x) => { x.translate(256, 256); x.fillStyle = '#fbf3df'; x.beginPath(); x.arc(0, 0, 256, 0, 7); x.fill(); x.fillStyle = '#2a1a12'; x.font = 'bold 58px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let k = 1; k <= 12; k++) { const a = k * Math.PI / 6; x.fillText(k, Math.sin(a) * 186, -Math.cos(a) * 186); } for (let k = 0; k < 60; k++) { x.save(); x.rotate(k * Math.PI / 30); x.fillRect(-2, -240, 4, k % 5 ? 10 : 20); x.restore(); } });
        aj(g, new T.CylinderGeometry(t, t * 0.96, t * 0.56, 40), laiton); aj(g, new T.TorusGeometry(t * 0.95, t * 0.075, 10, 40), laiton, [0, t * 0.29, 0], [Math.PI / 2, 0, 0]); aj(g, new T.CircleGeometry(t * 0.9, 40), M('#fff', 0.45, 0, { map: cadran }), [0, t * 0.292, 0], [-Math.PI / 2, 0, 0]);
        for (const s of [-1, 1]) aj(g, new T.SphereGeometry(t * 0.27, 18, 12), laiton, [s * t * 0.52, 0, -t * 0.98]); const h = new T.Group(), m = new T.Group(); aj(h, new T.BoxGeometry(t * 0.09, t * 0.03, t * 0.5), noir, [0, 0, -t * 0.22]); aj(m, new T.BoxGeometry(t * 0.055, t * 0.03, t * 0.75), noir, [0, 0, -t * 0.34]); h.position.y = t * 0.32; m.position.y = t * 0.35; g.add(h, m); g.tic = (s) => { m.rotation.y = -s * 0.5 - 1; h.rotation.y = -s * 0.5 / 12 - 2.2; }; return g; },
      cuillere(t) { const g = new T.Group(), c = new T.CatmullRomCurve3([[-0.36, 0.05, 0], [-0.1, 0.06, 0], [0.4, 0.09, 0], [0.92, 0.03, 0]].map((p) => new T.Vector3(...p.map((v) => v * t)))); aj(g, new T.TubeGeometry(c, 24, t * 0.055, 9), acier).scale.set(1, 0.6, 1.25); aj(g, new T.SphereGeometry(t * 0.085, 14, 10), acier, [t * 0.92, 0.02 * t, 0]).scale.set(1.5, 0.4, 1); aj(g, new T.SphereGeometry(t * 0.31, 28, 14, 0, 6.3, Math.PI * 0.5, Math.PI * 0.5), M('#e9edf0', 0.14, 1, { side: 2 }), [-t * 0.62, t * 0.06, 0]).scale.set(1.18, 0.42, 0.82); return g; },
      boite(t) { const g = new T.Group(), f = (n) => M('#fbf4e6', 0.28, 0, { map: tex(128, 128, (x) => { x.fillStyle = '#fbf4e6'; x.fillRect(0, 0, 128, 128); x.fillStyle = n === 1 ? '#c8202c' : '#1d2436'; const d = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [0, 2], [2, 2], [1, 1]], 6: [[0, 0], [2, 0], [0, 2], [2, 2], [0, 1], [2, 1]] }[n]; for (const [a, b] of d) { x.beginPath(); x.arc(32 + a * 32, 32 + b * 32, n === 1 ? 17 : 12, 0, 7); x.fill(); } }) }); aj(g, new T.BoxGeometry(t * 1.4, t * 1.4, t * 1.4), [3, 4, 6, 1, 2, 5].map(f)); return g; },
      bille(t) { const g = new T.Group(); aj(g, new T.SphereGeometry(t, 32, 20), M('#fff', 0.06, 0, { map: tex(256, 128, (x) => { x.fillStyle = '#dff2f4'; x.fillRect(0, 0, 256, 128); ['#0e6fae', '#f2a01c', '#0e6fae', '#d8343a'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 13; x.beginPath(); for (let u = 0; u <= 256; u += 8) x.lineTo(u, 64 + 46 * Math.sin(u / 256 * 6.283 + i * 1.57)); x.stroke(); }); }) })); return g; },
      cle(t) { const g = new T.Group(); aj(g, new T.TorusGeometry(t * 0.24, t * 0.065, 10, 28), laiton, [-t * 0.66, 0, 0], [Math.PI / 2, 0, 0]); aj(g, new T.CylinderGeometry(t * 0.06, t * 0.06, t * 1.3, 12), laiton, [t * 0.24, 0, 0], [0, 0, Math.PI / 2]); for (const [x, l] of [[0.62, 0.26], [0.8, 0.34]]) aj(g, new T.BoxGeometry(t * 0.1, t * 0.09, t * l), laiton, [t * x, 0, t * l / 2]); aj(g, new T.CylinderGeometry(t * 0.1, t * 0.1, t * 0.08, 16), laiton, [-t * 0.36, 0, 0], [0, 0, Math.PI / 2]); return g; },
      voiture(t) { const g = new T.Group(), r = M('#c62a2f', 0.22), v = M('#bfe0e6', 0.08); aj(g, new T.BoxGeometry(t * 1.9, t * 0.34, t * 0.78), r, [0, -t * 0.02, 0]); aj(g, new T.CylinderGeometry(t * 0.52, t * 0.62, t * 0.34, 4, 1, false, Math.PI / 4), v, [-t * 0.08, t * 0.3, 0]).scale.set(1.15, 1, 0.78); aj(g, new T.BoxGeometry(t * 0.7, t * 0.06, t * 0.56), r, [-t * 0.08, t * 0.48, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) aj(g, new T.CylinderGeometry(t * 0.2, t * 0.2, t * 0.14, 20), noir, [a * t * 0.58, -t * 0.16, b * t * 0.38], [Math.PI / 2, 0, 0]); for (const b of [-1, 1]) aj(g, new T.SphereGeometry(t * 0.09, 12, 8), M('#fff3c4', 0.2), [t * 0.95, t * 0.04, b * t * 0.26]); return g; },
    };
  };
  /* taille, densité, hauteur où il flotte une fois avalé, hauteur posé */
  BL.OBJETS = { horloge: { nom: 'Réveil', taille: 1.3, densite: 2, flotte: 1.9, pose: 0.4 }, cuillere: { nom: 'Cuillère', taille: 2.6, densite: 2, flotte: 1.8, pose: 0.3 }, boite: { nom: 'Dé', taille: 0.95, densite: 1.2, flotte: 1.7, pose: 0.67 }, bille: { nom: 'Bille', taille: 0.8, densite: 1.6, flotte: 1.6, pose: 0.8 }, cle: { nom: 'Clé', taille: 1.7, densite: 2, flotte: 1.8, pose: 0.12 }, voiture: { nom: 'Petite auto', taille: 1.25, densite: 1.4, flotte: 1.7, pose: 0.42 } };

  /* La forme que la gelée cherche : le champ du corps, épaissi en lobes et en gros bras (64 × 40). */
  BL.champGelee = function (im, l, p, S = 1.4, seuil = 0.045, puiss = 1.2) {
    const A = 64, B = 40, N = A * B, M = new Float32Array(N), C = new Float32Array(N), nx = im.nx, nz = im.nz, I = im.interdit;
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { let s = 0, n = 0, w = 0; for (let j = b * nz / B | 0; j < ((b + 1) * nz / B | 0); j++) for (let i = a * nx / A | 0; i < ((a + 1) * nx / A | 0); i++) { const k = i + nx * j; n++; if (I && I[k] > 0.5) { w++; continue; } s += 1 - Math.exp(-4 * Math.min(1.5, im.masse[k])); } M[a + A * b] = n ? s / n : 0; C[a + A * b] = (n && w / n > 0.5 ? 0 : 1) * doux(0, 2.6, Math.min(a, A - 1 - a, b, B - 1 - b) + 0.4); /* elle ne s'appuie pas sur le rebord */ }
    const R = Math.ceil(S * 2.5), G = []; let g = 0; for (let k = -R; k <= R; k++) { const v = Math.exp(-k * k / (2 * S * S)); G.push(v); g += v; } const t = new Float32Array(N);
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { let s = 0; for (let k = -R; k <= R; k++) { const i = a + k; if (i >= 0 && i < A) s += G[k + R] * M[i + A * b]; } t[a + A * b] = s / g; }
    for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { let s = 0; for (let k = -R; k <= R; k++) { const i = b + k; if (i >= 0 && i < B) s += G[k + R] * t[a + A * i]; } M[a + A * b] = Math.pow(Math.max(0, s / g - seuil), puiss) * C[a + A * b]; }
    for (const f of im.flocons || []) if (f.couvert > 0.35) { const r2 = 2 * (0.5 + f.r) ** 2, q = 0.16 * Math.min(1, f.couvert); for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const x = (a + 0.5) / A * l - l / 2 - f.x, z = (b + 0.5) / B * p - p / 2 - f.z, d = x * x + z * z; if (d < 9 * r2) M[a + A * b] += q * Math.exp(-d / r2) * C[a + A * b]; } }
    let s = 0, n = 0; for (const x of M) if (x > 0.01) { s += x; n++; } const h = n ? 1.5 * s / n : 1; for (let i = 0; i < N; i++) M[i] = M[i] / (1 + M[i] / h);   // pas de clocher : les sommets s'arrondissent
    return M;
  };

  BL.vivarium = function (toile, o = {}) {
    const T = racine.THREE, X = outil(toile), { R, gl, gel } = X, monde = Object.assign({ l: 32, p: 20 }, o.monde), l = monde.l, p = monde.p;
    const vrai = X.vrais[l + 'x' + p] || (X.vrais[l + 'x' + p] = BL.vrai(gl, { l, p })); R.resetState();
    const v = { vitesse: 1, pause: false, outil: 'main', toile, monde, vrai, gelRendu: gel, pret: false, stats: {}, three: R }, ecoutes = []; let vivant = true;
    v.couleur = o.couleur || 'framboise';

    /* --- préparation annoncée --- */
    const etapes = { nuanceurs: 0, corps: 0, gelee: 0 }; const annoncer = () => { const f = etapes.nuanceurs + etapes.corps + etapes.gelee; racine.VOYAGES_PREPARE = f >= 3 ? null : { scene: o.nom || 'vivarium', fait: f, total: 3 }; }; annoncer();

    /* --- le corps --- */
    const c = v.corps = BL.corpsTravail({ monde, graine: o.graine || 3, fragments: o.fragments, reglages: o.reglages, avance: o.photo ? 0 : o.avance || 0, photo: o.photo, cadence: o.cadence || 15, sansTravailleur: !!o.manuel });
    c.surEvenement = (e) => ecoutes.forEach((f) => f(e)); v.surEvenement = (f) => { ecoutes.push(f); return () => ecoutes.splice(ecoutes.indexOf(f), 1); };
    let imVue = null, imGel = null, champ = null, tCible = 0;
    c.surImage = (im) => { if (!etapes.corps) { etapes.corps = 1; annoncer(); naitre(im); } v.stats.corps = im.ms; };

    /* --- la gelée, qui naît à la forme du corps --- */
    let g = null, etatG = null, neufG = false, dort = false; const objets = []; const e0 = { t: 1, but: 1, ec: 1 };
    const murs = []; for (const m of monde.murs || []) { const h = m.h || 1.5; if (m.ligne) for (let i = 1; i < m.ligne.length; i++) { const [x1, z1] = m.ligne[i - 1], [x2, z2] = m.ligne[i], L = Math.hypot(x2 - x1, z2 - z1), e = m.e || 0.4; murs.push({ type: 'boite', x: (x1 + x2) / 2, y: h / 2, z: (z1 + z2) / 2, l: L + e, h, p: e, angle: Math.atan2(z2 - z1, x2 - x1) }); } else murs.push({ type: 'boite', x: m.x, y: h / 2, z: m.z, l: m.l, h, p: m.p, angle: 0 }); }
    v.solides = (liste) => { v.solidesListe = liste; if (g) g.solides(liste); }; v.solidesListe = murs.concat(o.solides || []);
    const recuG = (s) => { s.calme = true; /* rien ne frétille au repos (bl-gel-rendu) */ etatG = s; neufG = true; if (!etapes.gelee) { etapes.gelee = 1; annoncer(); } };
    function naitre(im) {
      if (!vivant) return; champ = BL.champGelee(im, l, p); const opt = { n: o.grains || 3800, volume: o.volume || 320, graine: 5, monde: { l, p }, prise: o.prise || 1.5, objets: (o.objets || []).map(preObjet), solides: v.solidesListe, champ, champNx: 64, champNz: 40, poser: o.manuel ? 0.5 : 1, reglages: Object.assign({ conduite: 850 }, o.reglagesGelee) };
      if (o.manuel) { g = BL.gel(opt); opt.objets.forEach(g.objet); g.solides(opt.solides); g.semer(champ, 64, 40); g.marche = () => {}; recuG(g.etat()); } else g = BL.gelTravail(opt, recuG);
      if (e0.but === 0) endormir(true);
    }
    const endormir = (b) => { if (dort === b || !g) return; dort = b; g.marche(!b); };
    v.gelee = () => g;

    /* --- la scène en volume --- */
    const S = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1.6, 0.5, 260); S.environment = X.env; S.environmentIntensity = 0.55; const jetables = [];
    const G = (q) => (jetables.push(q), q), soleil = new T.DirectionalLight('#fff0dc', 2.5), dm = Math.max(l, p) * 0.62; soleil.position.set(-DIR[0] * 40, -DIR[1] * 40, -DIR[2] * 40); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); Object.assign(soleil.shadow.camera, { left: -dm, right: dm, top: dm, bottom: -dm, near: 1, far: 90 }); soleil.shadow.radius = 4; soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; S.add(soleil);
    const fondA = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }), quad = new T.Mesh(G(new T.PlaneGeometry(2, 2)), G(new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: fondA.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,u).rgb,1.);}' }))); quad.frustumCulled = false; quad.renderOrder = -100; S.add(quad);
    const plan = new T.Mesh(G(new T.PlaneGeometry(l + 1, p + 1)), G(new T.ShadowMaterial({ opacity: 0.5, depthWrite: true }))); plan.rotation.x = -Math.PI / 2; plan.receiveShadow = true; plan.renderOrder = -50; S.add(plan);
    const bord = new T.Group(); S.add(bord);
    const rect = (F, a, b, r) => { a /= 2; b /= 2; const s = new F(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
    if (o.bordure !== false) {
      const table = new T.Shape(); table.moveTo(-150, -150); table.lineTo(150, -150); table.lineTo(150, 150); table.lineTo(-150, 150); table.lineTo(-150, -150); table.holes.push(rect(T.Path, l + 0.6, p + 0.6, 1.6)); const gt = G(new T.ShapeGeometry(table, 10)), uv = gt.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 46, uv.getY(i) / 46);
      const nt = G(new T.CanvasTexture(BL.planches.noyer())); nt.colorSpace = T.SRGBColorSpace; nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.anisotropy = 8; const tb = new T.Mesh(gt, G(new T.MeshStandardMaterial({ map: nt, roughness: 0.4 }))); tb.rotation.x = -Math.PI / 2; tb.receiveShadow = true; bord.add(tb);
      const pts = rect(T.Shape, l + 0.7, p + 0.7, 1.7).getSpacedPoints(160).map((q) => new T.Vector3(q.x, 0.12, -q.y)), tube = new T.Mesh(G(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 300, 0.42, 12, true)), G(new T.MeshStandardMaterial({ color: '#b8683a', roughness: 0.3, metalness: 1 }))); tube.castShadow = tube.receiveShadow = true; bord.add(tube);
    }
    const ciel = new T.Mesh(G(new T.SphereGeometry(140, 24, 12, 0, 6.3, 0, Math.PI / 2)), G(new T.MeshBasicMaterial({ color: new T.Color(0.035, 0.018, 0.012), side: T.BackSide, fog: false }))); S.add(ciel);
    if (o.mursVisibles !== false) for (const m of murs) { const q = new T.Mesh(G(new T.BoxGeometry(m.l, m.h, m.p)), BL.matMur || (BL.matMur = new T.MeshStandardMaterial({ color: '#c79a63', roughness: 0.6 }))); q.position.set(m.x, m.y, m.z); q.rotation.y = -m.angle; q.castShadow = q.receiveShadow = true; S.add(q); }
    v.scene = S; v.lampesGelee = [];
    /* opt.fixe : le groupe ne bougera pas tout seul (sinon la scène est redessinée à chaque image) */
    let animees = 0; v.surcouche = (gr, opt) => { const f = opt && opt.fixe ? 0 : 1; S.add(gr); animees += f; v.salir(); let la = true; return () => { if (la) { la = false; S.remove(gr); animees -= f; v.salir(); } }; };

    /* --- le sol --- */
    const sol = (q) => { const i = q && q.getContext ? { image: q } : q; vrai.planche(i); R.resetState(); v.salir(); };
    let fixe = false; v.sol = (image, opt) => { fixe = !!image; sol(image ? Object.assign({ image }, opt) : emailee()); }; const emailee = () => ({ image: o.email || BL.planches.email(l, p) });   /* o.email : un autre fond sous la gélatine seulement, le bois reste au vrai */
    if (o.planche) v.solInitial = () => v.sol(o.planche.image || o.planche, o.planche); else v.solInitial = () => sol(emailee());

    /* --- les objets --- */
    const FAB = BL.bibelots(T); const preObjet = (q) => { const d = BL.OBJETS[q.forme] || BL.OBJETS.bille, r = Object.assign({ taille: d.taille, densite: d.densite, flotte: d.flotte, pose: d.pose, y: d.pose, q: [0, Math.sin((q.angle || 0) / 2), 0, Math.cos((q.angle || 0) / 2)] }, q), m = FAB[q.forme](r.taille); m.position.set(r.x, r.y, r.z); m.visible = false; S.add(m); objets.push({ m, d: r, actif: true }); return r; };
    v.objet = (q) => { if (objets.length >= 24 || !g) return -1; const r = preObjet(Object.assign({ y: 4 }, q)); g.objet(r); if (o.manuel) recuG(g.etat()); return objets.length - 1; };
    v.objets = () => objets.map((q, i) => ({ i, forme: q.d.forme, x: q.m.position.x, y: q.m.position.y, z: q.m.position.z, avale: q.avale || 0, actif: q.actif }));
    v.cracher = (i) => { const q = objets[i]; if (!q || !q.actif || !g) return false; const s = etatG.stats, dx = q.m.position.x - s[4] || 1, dz = q.m.position.z - s[6] || 0.3, d = Math.hypot(dx, dz); g.lancer(i, dx / d * 17, 30, dz / d * 14); return true; };
    v.oterObjet = (i) => { const q = objets[i]; if (!q) return; q.actif = false; q.m.visible = false; g.retirer(i); };
    const qp = new T.Quaternion(), qv = new T.Quaternion(), eul = new T.Euler();
    const poserObjets = () => { const a = etatG && etatG.objets, k = e0.ec; for (let i = 0; i < objets.length; i++) { const q = objets[i], m = q.m; if (!a || a.length < i * 9 + 9) continue; m.visible = q.actif; const j = i * 9; q.avale = a[j + 7]; qp.set(a[j + 3], a[j + 4], a[j + 5], a[j + 6]); if (k < 0.999) { eul.setFromQuaternion(qp, 'YXZ'); qv.setFromEuler(eul.set(0, eul.y, 0, 'YXZ')); qp.slerp(qv, 1 - k); } m.position.set(a[j], a[j + 1] * k + (1 - k) * Math.min(a[j + 1], q.d.pose), a[j + 2]); m.quaternion.copy(qp);
        /* avalé, il bouge à chaque image ; posé, il fait partie du décor (la trotteuse du réveil saute alors toutes les secondes) */
        if (BL.mobile(m, q.actif && q.avale > (m.userData.blMobile ? 0.12 : 0.25))) cuire = true; if (m.tic) { const s = m.userData.blMobile ? horloge : Math.floor(horloge); m.tic(s); if (!m.userData.blMobile && s !== q.sec) { q.sec = s; cuire = true; } }
        const p = m.position, w = m.quaternion, c = q.cuit || (q.cuit = [1e9, 0, 0, 0, 0, 0, 0]), d = Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]) + 1.5 * (Math.abs(w.x - c[3]) + Math.abs(w.y - c[4]) + Math.abs(w.z - c[5]) + Math.abs(w.w - c[6])); if (!q.actif) continue; if (m.userData.blMobile) { if (d > 0.7 && horloge - tCuit > 0.3) cuire = true; } else if (d > 0.03) { remue = horloge; cuire = true; } } };
    let cuire = true, tCuit = -9, remue = -9;

    /* --- la caméra : cible au sol, largeur vue, hauteur du regard --- */
    const K = v.camera = { x: 0, z: 0, largeur: 30, el: 0.95, az: 0, but: null, libre: null }; let W = 0, H = 0, cle = '', demande = true, tourne = 0;
    v.salir = () => { demande = true; };
    const pose = (k) => { const asp = W / H, d = k.largeur / (2 * Math.tan(FOV * Math.PI / 360) * asp), c = Math.cos(k.el); return { position: [k.x + Math.sin(k.az) * c * d, Math.sin(k.el) * d, k.z + Math.cos(k.az) * c * d], visee: [k.x, 0, k.z], champ: FOV, largeur: k.largeur }; };
    const placer = () => { const q = K.libre || pose(K); cam.aspect = W / H; cam.fov = q.champ || FOV; cam.position.set(...q.position); cam.up.set(0, 1, 0); cam.lookAt(...q.visee); const dist = Math.hypot(...q.position.map((a, i) => a - q.visee[i])); cam.near = Math.max(0.05, dist * 0.04); cam.far = 320; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); v.largeurVue = q.largeur || 2 * dist * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; };
    const mvp = new T.Matrix4(); const homographie = () => { const m = mvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, L = (i) => [m[i], m[8 + i], m[12 + i]], a = L(0), b = L(1), w = L(3); return [...a.map((q, i) => 0.5 * W * (q + w[i])), ...b.map((q, i) => 0.5 * H * (w[i] - q)), ...w]; };
    v.cadre = () => { const asp = W / H || 1.6; let a = l * 0.6, b = l * 3; for (let i = 0; i < 24; i++) { const m = (a + b) / 2, q = pose({ x: 0, z: 0, largeur: m, el: elRepos(), az: 0 }); cam.aspect = asp; cam.fov = FOV; cam.position.set(...q.position); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const f = (x, z) => new T.Vector3(x, 0, z).project(cam); const mg = o.marge || [1.10, 1.0]; const p1 = f(-l / 2, p / 2), p2 = f(0, p / 2), p3 = f(0, -p / 2); const ok = -p1.x < mg[0] && -p2.y < mg[1] && p3.y < mg[1]; if (ok) b = m; else a = m; } return b; };
    const elRepos = () => o.elevation || 0.84; v.retour = (duree) => v.viser({ x: 0, z: o.decalZ || 0, largeur: v.cadre(), el: elRepos(), az: 0 }, duree === undefined ? 0.9 : duree);
    v.viser = (q, duree = 1) => { K.libre = null; if (!duree) { Object.assign(K, q); K.but = null; return; } K.but = { de: { x: K.x, z: K.z, largeur: K.largeur, el: K.el, az: K.az }, a: Object.assign({ x: K.x, z: K.z, largeur: K.largeur, el: K.el, az: K.az }, q), t: 0, duree }; };
    const borneCam = () => { const mi = e0.but ? 9 : 1.1; K.largeur = borne(K.largeur, mi, l * 1.5); K.x = borne(K.x, -l / 2, l / 2); K.z = borne(K.z, -p / 2, p / 2); };
    const echelle = () => { const m = X.maxLargeur || 1440, dpr = racine.devicePixelRatio || 1; return Math.min(dpr, m / toile.clientWidth) * (X.definition || 1); };
    const tailler = () => { const k = echelle(), a = Math.max(2, Math.round(toile.clientWidth * k)), b = Math.max(2, Math.round(toile.clientHeight * k)); if (a === W && b === H && X.W === a && X.H === b) return; const premier = !W, asp = W / H; W = X.W = a; H = X.H = b; R.setSize(W, H, false); fondA.setSize(W, H); demande = true; if (premier || Math.abs(asp - W / H) > 0.01) v.retour(0); };
    let decor = v.decor = BL.decor(R, { hdr: true, lisse: X.sansLissage ? 0 : 4 }); v.decorer = (q) => { decor.detruire(); decor = v.decor = BL.decor(R, q); }; v.essai = null; /* banc de mesure : 'tout' ou 'bouge' */
    /* mise en ton commune ; « gel » : 1 = celle de la gélatine, 0 = celle du vrai */
    const tonM = G(new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, gel: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float gel;vec3 a(vec3 x){return (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);}void main(){vec3 x=max(texture2D(t,u).rgb,vec3(0.));vec2 p=u-.5;float r=dot(p,p);vec3 v=a(x*1.18*(1.-.68*r));vec3 y=x*.9;float m=max(max(y.r,y.g),y.b)+1e-5;float k=a(vec3(m)).x;vec3 b=y/m*k;b=mix(b,vec3(k),smoothstep(.75,1.,k)*.45);vec3 c=pow(clamp(mix(a(y),b,.55),0.,1.),vec3(1./2.2))*(1.-.512*r);v=pow(clamp(v,0.,1.),vec3(1./2.2));vec3 o=mix(v,c,gel);o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(o,1.);}' }));
    const SF = new T.Scene(), qf = new T.Mesh(quad.geometry, tonM), cf = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); qf.frustumCulled = false; SF.add(qf);

    /* --- écran ↔ plateau, rayons --- */
    const V3 = new T.Vector3(); v.rayon = (px, py) => { V3.set(px / toile.clientWidth * 2 - 1, 1 - py / toile.clientHeight * 2, 0.5).unproject(cam).sub(cam.position).normalize(); const f = new T.Vector3(); cam.getWorldDirection(f); return { origine: cam.position.toArray(), direction: V3.toArray(), axe: f.toArray() }; };
    v.ecran = (x, z, y = 0) => { V3.set(x, y, z).project(cam); return [(V3.x + 1) / 2 * toile.clientWidth, (1 - V3.y) / 2 * toile.clientHeight]; };
    v.plateau = (px, py, y = 0) => { const r = v.rayon(px, py), t = (y - r.origine[1]) / (r.direction[1] || -1e-6); return { x: r.origine[0] + r.direction[0] * t, z: r.origine[2] + r.direction[2] * t }; };

    /* --- les gestes --- */
    /* une coupe s'ouvre pour de bon pendant trois secondes, puis se referme */
    const plaies = [], ouvrirPlaies = (M) => { for (const q of plaies) { const w = 1.05 * doux(3.4, 2.2, q.t); if (w <= 0) continue; const ux = (q.b[0] - q.a[0]) / q.L, uz = (q.b[1] - q.a[1]) / q.L; for (let b = 0; b < 40; b++) for (let a = 0; a < 64; a++) { const x = (a + 0.5) / 64 * l - l / 2 - q.a[0], z = (b + 0.5) / 40 * p - p / 2 - q.a[1], s = x * ux + z * uz; if (s < -0.5 || s > q.L + 0.5) continue; const d = Math.abs(x * uz - z * ux); if (d < w) M[a + 64 * b] = 0; } } return M; };
    /* un flocon tombe du ciel, tourne, et se pose : c'est là que le corps le sent */
    const chutes = [], gF = G(new T.SphereGeometry(1, 22, 10)), mF = G(new T.MeshStandardMaterial({ color: '#d9bb88', roughness: 0.85 })); { const q = gF.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7 + 2); q.setXYZ(i, x * k, y * 0.2 * (1 - 0.5 * Math.exp(-z * z * 26)), z * k * 0.85); } gF.computeVertexNormals(); }
    const tomber = (x, z, r, opt) => { const m = new T.Mesh(gF, mF); m.scale.setScalar(r); m.castShadow = true; m.position.set(x, 11, z); S.add(m); chutes.push({ m, x, z, r, opt, t: 0 }); };
    const chuter = (dt) => { for (let i = chutes.length - 1; i >= 0; i--) { const q = chutes[i]; q.t += dt; const u = Math.min(1, q.t / 0.55); q.m.position.y = 0.1 + 11 * (1 - u * u); q.m.rotation.set(5 * (1 - u), 3 * (1 - u) + q.x, 4 * (1 - u)); if (u >= 1) { S.remove(q.m); chutes.splice(i, 1); c.geste('nourrir', q.x, q.z, q.r, q.opt); demande = true; if (v.surPose) v.surPose(q); } } };
    let nLampe = null; v.geste = (nom, pts, q = {}) => { const a = pts && pts[0], b = pts && pts[pts.length - 1]; demande = true;
      if (nom === 'avoine') { const r = q.r || 0.55 + 0.2 * Math.abs(Math.sin(a[0] * 7.3 + a[1] * 3.1)); if (q.tombe === false) c.geste('nourrir', a[0], a[1], r, q.options); else tomber(a[0], a[1], r, q.options); } else if (nom === 'sel') c.geste('saler', pts.length > 1 ? pts : [a, [a[0] + 0.05, a[1]]]); else if (nom === 'gomme') c.geste('gommer', a[0], a[1], q.r || 0.9);
      else if (nom === 'lampe') { nLampe = a || null; c.geste('eclairer', a ? a[0] : 0, a ? a[1] : 0, a ? q.r || 2.4 : 0); }
      else if (nom === 'ciseaux') { c.geste('couper', a[0], a[1], b[0], b[1]); if (g && !dort) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; g.couper({ point: [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], normale: [-dz / L, 0, dx / L], rayon: L / 2 + 0.6 }); plaies.push({ a, b, L, t: 0 }); tCible = 9; imGel = null; } } };
    /* doigts : un seul = l'outil (ou malaxer / déplacer la vue), deux = la vue */
    const doigts = new Map(); let surDoigt = null, pince = null, dansOutil = null; v.surDoigt = (f) => { surDoigt = f; }; v.dernierGeste = 0;
    const lieu = (e) => { const r = toile.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const dire = (type, d, id) => { const s = v.plateau(d.px, d.py); return surDoigt ? surDoigt({ type, id, x: s.x, z: s.z, px: d.px, py: d.py, x0: d.x0, z0: d.z0, duree: d.t1 - d.t0 }) : false; };
    const finOutil = (d, id, annule) => { if (d.pris) dire(annule ? 'annule' : 'fin', d, id); else if (d.malaxe) g && g.doigt(id, null); else if (v.outil === 'lampe') v.geste('lampe', null); else if (v.outil === 'ciseaux' && !annule) { const s = v.plateau(d.px, d.py); if (Math.hypot(s.x - d.x0, s.z - d.z0) > 0.25) { v.geste('ciseaux', [[d.x0, d.z0], [s.x, s.z]]); if (v.surGeste) v.surGeste('ciseaux', s); } } d.pris = d.malaxe = d.actif = false; };
    const bas = (e) => { try { toile.setPointerCapture(e.pointerId); } catch (_) {} const [px, py] = lieu(e), s = v.plateau(px, py), d = { px, py, x0: s.x, z0: s.z, t0: e.timeStamp, t1: e.timeStamp, dernier: [s.x, s.z], actif: true }; doigts.set(e.pointerId, d); v.dernierGeste = horloge;
      const libres = [...doigts.values()]; if (doigts.size === 2 && !(v.outil === 'main' && libres[0].malaxe && e.timeStamp - libres[0].t0 > 350)) { for (const [i, q] of doigts) if (q !== d && q.actif) finOutil(q, i, true); d.actif = false; const [a, b] = libres; pince = { e: Math.hypot(a.px - b.px, a.py - b.py), x: (a.px + b.px) / 2, y: (a.py + b.py) / 2 }; K.but = null; return; }
      if (dire('debut', d, e.pointerId)) { d.pris = true; return; } const u = v.outil;
      if (u === 'main') { if (!dort && g && e0.but) { d.malaxe = true; dernierMalaxe = horloge; g.doigt(e.pointerId, v.rayon(px, py)); if (v.surGeste) v.surGeste('main', s); } return; }
      if (u === 'avoine') v.geste('avoine', [[s.x, s.z]]); else if (u === 'gomme') v.geste('gomme', [[s.x, s.z]]); else if (u === 'lampe') v.geste('lampe', [[s.x, s.z]]); if (u !== 'ciseaux' && u !== 'sel' && v.surGeste) v.surGeste(u, s); };
    const bouge = (e) => { const d = doigts.get(e.pointerId); if (!d) return; const ax = d.px, ay = d.py; [d.px, d.py] = lieu(e); d.t1 = e.timeStamp; v.dernierGeste = horloge;
      if (pince) { const [a, b] = [...doigts.values()]; if (!b) return; const q = { e: Math.max(20, Math.hypot(a.px - b.px, a.py - b.py)), x: (a.px + b.px) / 2, y: (a.py + b.py) / 2 }, s0 = v.plateau(pince.x, pince.y); K.libre = null; K.largeur *= pince.e / q.e; borneCam(); placer(); const s1 = v.plateau(q.x, q.y); K.x += s0.x - s1.x; K.z += s0.z - s1.z; borneCam(); placer(); pince = q; return; }
      if (!d.actif) return; if (d.pris) { dire('bouge', d, e.pointerId); return; } const s = v.plateau(d.px, d.py), u = v.outil;
      if (d.malaxe) { dernierMalaxe = horloge; g.doigt(e.pointerId, v.rayon(d.px, d.py)); return; } if (u === 'main') { const s0 = v.plateau(ax, ay); K.libre = null; K.but = null; K.x += s0.x - s.x; K.z += s0.z - s.z; borneCam(); placer(); return; }
      if (Math.hypot(s.x - d.dernier[0], s.z - d.dernier[1]) < 0.18) return; const n = [s.x, s.z]; if (u === 'sel') { v.geste('sel', [d.dernier, n]); if (v.surGeste) v.surGeste('sel', s); } else if (u === 'gomme') v.geste('gomme', [n]); else if (u === 'lampe') v.geste('lampe', [n]); else if (u === 'avoine') { if (Math.hypot(n[0] - d.dernier[0], n[1] - d.dernier[1]) < 2.2) return; v.geste('avoine', [n]); if (v.surGeste) v.surGeste('avoine', s); } d.dernier = n; };
    const haut = (e) => { const d = doigts.get(e.pointerId); if (!d) return; d.t1 = e.timeStamp; doigts.delete(e.pointerId); if (d.actif) finOutil(d, e.pointerId, e.type === 'pointercancel'); if (doigts.size < 2) pince = null; if (doigts.size) for (const q of doigts.values()) q.actif = false; };
    const roue = (e) => { e.preventDefault(); const [px, py] = lieu(e), a = v.plateau(px, py); K.but = K.libre = null; K.largeur *= Math.exp(e.deltaY * 0.0014); borneCam(); placer(); const b = v.plateau(px, py); K.x += a.x - b.x; K.z += a.z - b.z; borneCam(); v.dernierGeste = horloge; };
    const ecouter = [['pointerdown', bas], ['pointermove', bouge], ['pointerup', haut], ['pointercancel', haut], ['wheel', roue]]; for (const [n, f] of ecouter) toile.addEventListener(n, f, { passive: false });

    /* --- la bascule : e0.t va de 1 (gélatine) à 0 (vrai) --- */
    const D1 = 1.9, D2 = 2.1; let nom = o.aspect === 'vrai' ? 'vrai' : 'gelatine', secoue = 0; e0.t = e0.but = e0.ec = nom === 'vrai' ? 0 : 1;
    v.aspect = (n) => { if (!n || n === nom) return nom; nom = n; e0.but = n === 'vrai' ? 0 : 1; demande = true; if (e0.but) { if (g && dort && c.image) { champ = BL.champGelee(c.image, l, p); g.semer(champ, 64, 40); endormir(false); } if (K.largeur < 9) v.viser({ largeur: 14 }, 1.2); } if (v.surBascule) v.surBascule(n); return nom; };
    v.enBascule = () => Math.abs(e0.t - e0.but) > 1e-3;
    const bas_ = () => v.enBascule(); let cibleVue = null, dernierMalaxe = -9, conduite = 0, horloge = 0, gelTon = nom === 'vrai' ? 0 : 1, tFond = 1, centreL = null, dt = 0.016;

    v.pas = (d) => { dt = Math.min(0.1, d); horloge += dt; v.temps = horloge;
      if (!v.pause) c.pas(dt * v.vitesse); if (chutes.length) chuter(dt);
      if (g && o.manuel && !dort) { g.pas(dt, 1e4); recuG(g.etat()); }
      if (v.enBascule()) { e0.t = e0.but ? Math.min(1, e0.t + dt / D2) : Math.max(0, e0.t - dt / D1); if (!v.enBascule()) { demande = true; if (!e0.but) endormir(true); else if (g) { g.secouer(5, 9, 3); } } }
      /* l'affaissement ; au retour elle monte trop haut, redescend et tremble */
      const t = e0.t; if (e0.but && t < 1) { const s = Math.max(0, (t - 0.22) / 0.78) * D2 * 0.78; e0.ec = Math.max(0.07, 1 - Math.exp(-3.6 * s) * (0.93 * Math.cos(8.2 * s) + 0.42 * Math.sin(8.2 * s))); } else if (e0.but) e0.ec += (1 - e0.ec) * Math.min(1, dt * 4); else e0.ec = Math.min(e0.ec, Math.max(0.07, doux(0.30, 1.0, t)));
      tCible += dt; if (g && !dort && c.image && c.image !== imGel && (tCible > 0.22 || o.manuel || plaies.length)) { tCible = 0; imGel = c.image; champ = e0.but ? BL.champGelee(imGel, l, p) : BL.champGelee(imGel, l, p, 0.8, 0.03, 0.9); /* au repos la forme voulue glisse au lieu de sauter d'une image du corps à l'autre : la gelée ne reçoit plus de petits coups */
        if (cibleVue && !plaies.length && !bas_() && horloge - dernierMalaxe > 2.6) for (let i = 0; i < champ.length; i++) champ[i] = cibleVue[i] + (champ[i] - cibleVue[i]) * 0.3;
        cibleVue = champ; g.cible(ouvrirPlaies(champ), 64, 40); }
      /* sous le doigt elle se laisse faire ; seule, elle suit la bête de près */
      { const q = horloge - dernierMalaxe < 2.6 || plaies.length ? 750 : 2400; if (g && !dort && q !== conduite) { conduite = q; g.regler({ conduite: q }); } }
      for (let i = plaies.length - 1; i >= 0; i--) if ((plaies[i].t += dt) > 3.5) plaies.splice(i, 1);
      if (K.but) { const q = K.but; q.t = Math.min(1, q.t + dt / q.duree); const s = q.t * q.t * (3 - 2 * q.t); for (const k of ['x', 'z', 'el', 'az']) K[k] = q.de[k] + (q.a[k] - q.de[k]) * s; K.largeur = q.de.largeur * Math.pow(q.a.largeur / q.de.largeur, s); if (q.t >= 1) K.but = null; } };

    const teinte = () => { const a = typeof v.couleur === 'object' ? v.couleur : BL.GELS[v.couleur] || BL.GELS.framboise, k = 1 - doux(0.42, 0.88, e0.t); if (k <= 0) return a; const m = (x, y) => x.map((q, i) => Math.exp(Math.log(q) * (1 - k) + Math.log(y[i]) * k)); return { sigma: m(a.sigma, SOUFRE.sigma), lait: m(a.lait, SOUFRE.lait) }; };
    const pts = new Float32Array(8192 * 4);
    const verser = () => { /* l'état des grains, affaissé pendant la bascule */ const s = etatG, k = e0.ec; neufG = false; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (Math.abs(k - 1) < 1e-3) { gel.recevoir(s); return; } const q = pts.subarray(0, s.points.length), f = 0.35 * s.e * (1 - Math.min(1, k)); for (let i = 0; i < q.length; i += 4) { q[i] = s.points[i]; q[i + 1] = s.points[i + 1] * k + f; q[i + 2] = s.points[i + 2]; q[i + 3] = s.points[i + 3]; } const st = s.stats.slice(); st[5] *= k; gel.recevoir({ calme: true, temps: s.temps, n: s.n, e: s.e * (0.8 + 0.2 * doux(0.05, 0.6, Math.min(1, k))), points: q, fils: s.fils, bulles: k < 0.6 ? new Float32Array(0) : s.bulles.map((x, i) => i % 4 === 1 ? x * k : x), stats: st }); };

    v.dessiner = () => {
      if (!vivant) return false; tailler(); placer(); if (v.solInitial) { v.solInitial(); v.solInitial = null; }
      if (!etapes.nuanceurs) { if (vrai.pret() && gel.preparer()) { etapes.nuanceurs = 1; annoncer(); } else return false; } if (!c.image) return false; const t = e0.t, gelee = t > 0.02 && etatG; if (t >= 1 && !etatG) return false;
      const bas = v.enBascule(), opV = 1 - doux(0.20, 0.58, t), opG = doux(0.10, 0.42, t);
      /* 1. le sol, et le vrai s'il se voit */
      const pe = homographie(), k2 = pe.map((x) => x.toFixed(3)).join(); tFond += dt; const nouvelle = c.image !== imVue; let sol = false, glisse = k2 !== cle;
      if (demande || bas || k2 !== cle || t <= 0.02 || (nouvelle && tFond > 0.3)) { sol = true; if (nouvelle) { imVue = c.image; vrai.recevoir(imVue); } cle = k2; demande = false; tFond = 0; if (!centreL && etatG) centreL = [etatG.stats[4], etatG.stats[6]];
        const pr = R.properties; if (!pr.get(fondA).__webglFramebuffer) R.initRenderTarget(fondA); const front = fixe ? 0 : doux(0, 1, borne((0.93 - t) / 0.75, 0, 1)) * (Math.hypot(l, p) * 0.75 + 6);
        vrai.dessiner({ w: W, h: H, camera: { pe, largeur: v.largeurVue, x: K.x, z: K.z }, dt: v.pause ? 0 : dt * Math.min(1.5, v.vitesse), temps: horloge, opacite: opV, mucus: 1, dessous: o.dessous || 0, lineaire: true, front, centre: front ? foyer() : [0, 0], cible: pr.get(fondA).__webglFramebuffer }); R.resetState(); }
      /* 2. la scène en volume par-dessus */
      cuire = false; poserObjets(); const vivante = gelee && t >= 1 && (glisse || animees > 0 || chutes.length > 0 || horloge - remue < 0.25), sale = sol || cuire || !(gelee && t >= 1); let mob = false; const zone = [1e9, 1e9, -1e9, -1e9]; for (const q of objets) if (q.actif && q.m.userData.blMobile) { mob = true; V3.copy(q.m.position).project(cam); const d = V3.z < 1 ? 1.7 * q.d.taille * H / 2 * cam.projectionMatrix.elements[5] / Math.max(1, cam.position.distanceTo(q.m.position)) + 6 : 9e3, X = (V3.x + 1) / 2 * W, Y = (V3.y + 1) / 2 * H; zone[0] = Math.min(zone[0], X - d); zone[1] = Math.min(zone[1], Y - d); zone[2] = Math.max(zone[2], X + d); zone[3] = Math.max(zone[3], Y + d); } const banc = v.essai;
      if (sale || vivante) { tCuit = horloge; for (const q of objets) { const p = q.m.position, w = q.m.quaternion; q.cuit = [p.x, p.y, p.z, w.x, w.y, w.z, w.w]; } }
      decor.rendre({ scene: S, camera: cam, l: W, h: H, direct: banc === 'bouge' || (vivante && !banc), sale: sale || banc === 'tout', mobiles: mob, zone });
      /* 3. la gélatine, ou la seule mise en ton */
      if (gelee && opG > 0.003) { if (neufG || bas) verser(); const pr = R.properties, b = boite(); gelTon = 1;
        const la = v.lampesGelee.concat(nLampe ? [{ pos: [nLampe[0], 3.4, nLampe[1]], couleur: [3.4, 2.6, 1.5], portee: 2.6 }] : []);
        const ok = gel.dessiner({ camera: { vue: cam.matrixWorldInverse.elements, proj: cam.projectionMatrix.elements }, fond: decor.couleur, profondeur: decor.profondeur, lissage: decor.lissage, bouge: vivante, decor: decor.version, largeur: W, hauteur: H, couleur: teinte(), sol: 0, opacite: opG, part: 0.74 * opG, echelle: o.echelle, etendue: b.r, centreLumiere: [b.x, 1, b.z], lumieres: { dir: DIR, lampes: la, fenetre: 0.22 + 0.78 * doux(0.35, 0.95, Math.min(1, e0.ec)) }, melange: o.manuel ? 1 : undefined }); R.resetState(); if (ok) { v.pret = true; return true; } }
      gelTon = t > 0.5 ? 1 : Math.max(0, gelTon - dt * 2.5); tonM.uniforms.t.value = decor.cible.texture; tonM.uniforms.gel.value = gelTon; R.render(SF, cf); if (!gelee || t <= 0.02) v.pret = true; return true; };
    const foyer = () => { const a = c.image.masse, nx = c.image.nx, nz = c.image.nz; if (foyer.p) return foyer.p; let s = 0, x = 0, z = 0; for (let j = 0; j < nz; j += 3) for (let i = 0; i < nx; i += 3) { const m = a[i + nx * j]; s += m; x += m * i; z += m * j; } return (foyer.p = s ? [(x / s / nx - 0.5) * l, (z / s / nz - 0.5) * p] : [0, 0]); };
    /* la boîte de lumière serre toute la bête, sans à-coups */
    const Bx = { x: 0, z: 0, r: 0 }; const boite = () => { const q = etatG.points; let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < q.length; i += 28) { const x = q[i], z = q[i + 2]; if (x < a) a = x; if (x > b) b = x; if (z < d) d = z; if (z > e) e = z; } const n = { x: (a + b) / 2, z: (d + e) / 2, r: Math.min(20, Math.max(7, Math.max(b - a, (e - d)) / 2 + 2.4)) }, k = Bx.r ? 0.08 : 1; for (const j in n) Bx[j] += (n[j] - Bx[j]) * k; return Bx; };
    v.centreGelee = () => (etatG ? [etatG.stats[4], etatG.stats[6]] : [0, 0]); v.etatGelee = () => etatG;
    const viaBascule = v.aspect; v.aspect = (n) => { if (n && n !== nom) foyer.p = null; return viaBascule(n); };

    /* grosse veine à suivre à la loupe */
    let suivie = -1; v.veine = () => { const im = c.image; if (!im) return null; const Q = im.tubes; let k = -1, m = 0; for (let i = 0; i < Q.nb; i++) { const r = Math.abs(Q.donnees[i * 12 + 8]) + (Q.liens[i * 3 + 2] === suivie ? 0.06 : 0); if (r > m) { m = r; k = i; } } if (k < 0) return null; suivie = Q.liens[k * 3 + 2]; const j = k * 12, d = Q.donnees; return { x: (d[j] + d[j + 2]) / 2, z: (d[j + 1] + d[j + 3]) / 2, r: Math.abs(d[j + 8]), debit: d[j + 10] }; };
    v.qualite = (q) => { X.maxLargeur = q.largeur || 1440; X.definition = q.definition || 1; gel.qualite = q.finesse === undefined ? 1 : q.finesse; };
    v.liberer = () => { vivant = false; for (const [n, f] of ecouter) toile.removeEventListener(n, f); c.detruire(); if (g && g.detruire) g.detruire(); g = null; for (const q of jetables) q.dispose(); for (const q of objets) q.m.traverse((m) => { if (m.geometry) m.geometry.dispose(); for (const x of [].concat(m.material || [])) { if (x.map) x.map.dispose(); x.dispose(); } }); fondA.dispose(); decor.detruire(); soleil.shadow.map && soleil.shadow.map.dispose(); vrai.planche(null); R.resetState(); racine.VOYAGES_PREPARE = null; };
    return v;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
