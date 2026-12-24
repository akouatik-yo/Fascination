/* La Note qu'on peut ramasser — banc « plaque » : le sable dessine la note (contrat : CONTRAT.md).
   Ici : l'image (caméra, loupe, lumière), les gestes, la comparaison de deux plaques sous la même note, la plaque dessinée au doigt.
   La physique d'une plaque est dans cy-plaque-plateau.js, celle des grains dans cy-grains.js. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}); CY.bancs = CY.bancs || {};
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
  const { FORMES, MATIERES, hertz } = CY.formes, { TABLE, contourDe } = CY.plateau;

  /* ── caméra ── */
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  function inverse(m) {
    const a = Array.from(m), o = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (let i = 0; i < 4; i++) {
      let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(a[i * 4 + r]) > Math.abs(a[i * 4 + p])) p = r;
      if (p !== i) for (let c = 0; c < 4; c++) { let t = a[c * 4 + i]; a[c * 4 + i] = a[c * 4 + p]; a[c * 4 + p] = t; t = o[c * 4 + i]; o[c * 4 + i] = o[c * 4 + p]; o[c * 4 + p] = t; }
      const d = 1 / a[i * 4 + i]; for (let c = 0; c < 4; c++) { a[c * 4 + i] *= d; o[c * 4 + i] *= d; }
      for (let r = 0; r < 4; r++) if (r !== i) { const k = a[i * 4 + r]; for (let c = 0; c < 4; c++) { a[c * 4 + r] -= k * a[c * 4 + i]; o[c * 4 + r] -= k * o[c * 4 + i]; } }
    }
    return new Float32Array(o);
  }
  // incl : inclinaison depuis la verticale ; az : rotation ; dx, dy : décalage du centre à l'écran (−1…1)
  function camera(cible, incl, az, dist, fov, l, h, dx, dy) {
    const si = Math.sin(incl), ci = Math.cos(incl), sa = Math.sin(az), ca = Math.cos(az), av = [sa * si, ca * si, -ci], oeil = [cible[0] - av[0] * dist, cible[1] - av[1] * dist, cible[2] - av[2] * dist];
    const droite = [ca, -sa, 0], haut = croix(droite, av), f = 1 / Math.tan(fov / 2), as = l / h, n = Math.max(2, dist * 0.05), z = dist * 6 + 2000;
    const V = new Float32Array([droite[0], haut[0], -av[0], 0, droite[1], haut[1], -av[1], 0, droite[2], haut[2], -av[2], 0, 0, 0, 0, 1]);
    const d3 = (a) => -(a[0] * oeil[0] + a[1] * oeil[1] + a[2] * oeil[2]); V[12] = d3(droite); V[13] = d3(haut); V[14] = -d3(av);
    const Pm = new Float32Array([f / as, 0, 0, 0, 0, f, 0, 0, -dx, -dy, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]);
    const vp = mul(Pm, V); return { vp, inv: inverse(vp), oeil, droite, haut: unit(haut), av, focale: f * h / 2, px: 2 / (f * h), dist, l, h };
  }
  const projeter = (c, p) => { const m = c.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w]; };

  const FS_LOUPE = (T) => T.TETE + T.LUMIERE + `
in vec2 vUv; out vec4 o; uniform sampler2D uL; uniform vec4 uC; uniform vec2 uR;       // centre, rayon px, anneau px ; taille
void main(){
  vec2 q = (gl_FragCoord.xy - uC.xy) / uC.z; float r = length(q), an = uC.w / uC.z, pa = 1.5 / uC.z; vec2 dr = q / max(r, 1e-4); vec4 s = vec4(0.);
  // manche
  vec2 a = vec2(.7071, -.7071), k = vec2(dot(q, a), dot(q, vec2(a.y, -a.x))); float hm = k.x - 1. - an, lm = .055 + .018 * smoothstep(.02, .12, hm) - .012 * smoothstep(.1, .5, hm);
  float m = smoothstep(pa, -pa, abs(k.y) - lm) * smoothstep(-.03, 0., hm) * smoothstep(.62 + pa, .62, hm);
  if (m > 0.){ float y = k.y / lm; vec3 n = normalize(vec3(vec2(a.y, -a.x) * y, sqrt(max(1. - y * y, 0.)) + .05)); vec3 b = hm < .06 ? vec3(.90, .69, .36) : vec3(.11, .035, .018); vec3 p = vec3(q * 60., 60.); s = vec4(b * (DIFFUS(p, n) * .7 + .02) + CABINET(p, reflect(vec3(0., 0., -1.), n), .10) * (hm < .06 ? b * .8 : vec3(.05)), 1.) * m; }
  float om = smoothstep(1. + an + .16, 1. + an - .02, length(q + vec2(-.05, .06))); s = mix(vec4(0., 0., 0., om * .55), s, s.a) ;
  if (r < 1. + an + pa){
    float bord = smoothstep(.45, 1.05, r); vec2 u = q * (.97 - .06 * bord);              // le bord de la lentille courbe l'image
    vec3 c; vec2 w = u * .5 + .5; vec2 ca = dr * .002 * bord * bord; c = vec3(texture(uL, w + ca).r, texture(uL, w).g, texture(uL, w - ca).b);
    c *= 1. - .55 * smoothstep(.86, 1.02, r); c += vec3(1., .78, .52) * .05 * smoothstep(.10, 0., abs(length(q - vec2(.16, -.18)) - 1.02)) * smoothstep(.2, -.8, q.x - q.y) * uLampe;
    float g = (r - 1.) / an; float cou = smoothstep(1. - pa, 1. + pa, r);
    if (cou > 0.){ float y = g * 2. - 1.; vec3 n = normalize(vec3(dr * y * 1.5, sqrt(max(1. - y * y, 0.)) + .12)); vec3 p = vec3(q * 60., 60.); n = normalize(n + vec3(dr * (h11(floor(g * 9.)) - .5) * .10, 0.)); vec3 b = vec3(.90, .69, .36) * (CABINET(p, reflect(vec3(0., 0., -1.), n), .07) * 1.1 + DIFFUS(p, n) * .05 + .004); c = mix(c, b, cou); }
    s = mix(s, vec4(c, 1.), smoothstep(1. + an + pa, 1. + an - pa, r));
  }
  o = s;
}`;

  const POUDRES = { or: ['Poussière d’or', [1, .72, .32]], blanc: ['Sable blanc', [.88, .84, .76]], sombre: ['Limaille sombre', [.05, .05, .06]], lueur: ['Grains luminescents', [.1, .8, .7]], lycopode: ['Lycopode, très fine', [.9, .7, .28]] };
  const VISSE = true, LIBRE = false;
  // des accords choisis à l'oreille des calculs : rang du mode visé, pas la fréquence (elle dépend de la matière)
  const PRE = [
    ['or', 'L’or et l’ardoise', 'La première figure de la soirée.', 'carre', 'ardoise', 'or', LIBRE, 0, 0, 471],
    ['tour', 'Sable du tourneur', 'Un anneau, quatre arcs, rien au hasard.', 'carre', 'acier', 'blanc', LIBRE, 0, 0, 346],
    ['forge', 'La fleur de limaille', 'Le cuivre porte une fleur noire.', 'carre', 'cuivre', 'sombre', LIBRE, 0, 0, 601],
    ['treillis', 'Le treillis', 'Plus grave, plus large : des fenêtres de sable.', 'carre', 'ardoise', 'or', LIBRE, 0, 0, 300],
    ['dentelle', 'La dentelle', 'Une note aiguë, des mailles minuscules.', 'carre', 'ardoise', 'blanc', LIBRE, 0, 0, 1062],
    ['etoile', 'L’étoile de mer', 'Cinq branches, cinq pétales.', 'etoile', 'ardoise', 'lueur', LIBRE, 0, 0, 1005],
    ['roue', 'La grande roue', 'Le disque choisit des rayons.', 'disque', 'acier', 'blanc', LIBRE, .34, 0, 389],
    ['cible', 'La cible', 'Poussé au centre, il ne sait faire que des cercles.', 'disque', 'cuivre', 'blanc', LIBRE, 0, 0, 627],
    ['luthier', 'L’atelier du luthier', 'La forme d’un violon, sa voix en lignes.', 'violon', 'laiton', 'sombre', LIBRE, 0, .1, 485],
    ['feuille', 'La nervure', 'Une feuille de métal qui se dessine elle-même.', 'feuille', 'cuivre', 'or', LIBRE, 0, .05, 620],
    ['chladni', 'L’archet de Chladni', 'Vissée au centre, frottée au bord, comme en 1787.', 'carre', 'laiton', 'blanc', VISSE, .47, 0, 351],
    ['faraday', 'La poudre contraire', 'Si fine que l’air l’emporte : elle va là où ça vibre.', 'carre', 'ardoise', 'lycopode', LIBRE, 0, 0, 346],
  ].map(([id, nom, phrase, forme, matiere, poudre, vis, sx, sy, lam]) => ({ id, nom, phrase, forme, matiere, poudre, vis, source: [sx, sy], lam }));

  // étincelles de la découpe : points brillants, en mm
  const VS_ETIN = `#version 300 es
precision highp float; layout(location=0) in vec4 a; uniform mat4 uVP; uniform float uK; out float vF;
void main(){ vF = a.w; gl_Position = uVP * vec4(a.xyz, 1.); gl_PointSize = max(1.5, uK * (.5 + .7 * a.w) / gl_Position.w); }`;
  const FS_ETIN = `#version 300 es
precision highp float; in float vF; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float k = max(1. - dot(q, q), 0.) * vF; o = vec4(vec3(9., 4.2 * vF + .8, 2.2 * vF * vF) * k, 0.); }`;
  // concert : la plaque seule, sur fond transparent (couleur prémultipliée), même courbe que le tirage
  const FS_DETOUR = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS;` + TIRAGE.GLSL.aces + `
void main(){ vec4 s = texture(uS, vUv); float a = clamp(s.a, 0., 1.); vec3 c = pow(max(aces(s.rgb / max(a, .02) * 1.05), 0.), vec3(1. / 2.2)); o = vec4(c * a, a); }`;
  const lesProgrammes = (C) => ({ decor: C.programme(null, CY.metal.FS_DECOR, 'plaque decor'), couches: C.programme(null, CY.metal.FS_COUCHES, 'plaque couches'), compo: C.programme(null, CY.metal.FS_COMPO, 'plaque compo'), loupe: C.programme(null, FS_LOUPE(CY.metal), 'plaque loupe'), etin: C.programme(VS_ETIN, FS_ETIN, 'plaque etincelles'), detour: C.programme(null, FS_DETOUR, 'plaque detouree') });
  const T_COUPE = 2.8;   // durée d'un tour de la tête de coupe (s)

  function creer(hote, ctx) {
    const noyau = ctx.noyau, el = (c, css) => { const e = document.createElement(c); e.style.cssText = css; hote.appendChild(e); return e; };
    const canvas = ctx.toile || document.createElement('canvas'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; hote.appendChild(canvas);
    const petit = () => !!ctx.compact, detoure = () => !!(ctx.compact || ctx.detoure);     // la salle de concert change ctx.compact en route : à relire à chaque fois
    const niveau = () => borne(ctx.qualite ? ctx.qualite.index : 2, 0, 2), quantite = () => (petit() ? 30000 : [44000, 80000, 130000][niveau()]), grosseur = () => (petit() ? .8 : [.70, .58, .50][niveau()]);
    const A0 = { forme: 'carre', ratio: 1.35, taille: 300, matiere: 'ardoise', vis: false, source: [0, 0], dessin: null }, B0 = Object.assign({}, A0);
    const R = { poudre: 'or', outil: 'balayer', vue: 'dessus', loupe: false, onduler: false, allure: 1, lampe: 1, bord: false, grossissement: 1, lam: 471, comparer: 'non', forme2: 'disque', matiere2: 'acier' };
    let base = null, baseL = null, fond = null, fondAge = 0, halo = null, haloAge = 0, memoire = true; const vus3 = ['', '', ''];      // couches gardées en mémoire (voir dessinerScene)
    let C = null, T = null, P = {}, tx = {}, scene = null, oLoupe = null, sLoupe = null, etin = null, mort = false, L = 0, H = 0, W = 0, Hp = 0, dprVu = 1, qVu = quantite(), geste = 0;
    const cam = { incl: 0, az: 0, zoom: 1 }, but = { incl: 0, az: 0, zoom: 1 }, loupe = { x: 0, y: 0, k: 0, i: 0, px: null }, doigts = new Map(); let onde = 0, pince = null, dernier = null, essaiB = null;

    /* ── ressources ── */
    function images() {
      const faire = (nom, repli) => { const t = C.texture(1, 1, { donnees: new Uint8Array(repli), repete: true }); tx[nom] = t; const src = CY.images && CY.images[nom]; if (!src) return; const im = new Image(); im.onload = () => { if (mort || C.perdu) return; tx[nom] = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); C.liberer(t); tx.pretes = (tx.pretes || 0) + 1; }; im.src = src; };
      faire('plaque-ardoise', [40, 46, 50, 255]); faire('plaque-acier', [180, 180, 178, 255]); faire('plaque-cuivre', [205, 128, 92, 255]); faire('plaque-noyer', [80, 40, 22, 255]);
    }
    function ressources() { P = lesProgrammes(C); images(); etin = C.instances(4, [4], 256); C.gl.bindVertexArray(etin.vao); C.gl.vertexAttribDivisor(0, 0); C.gl.bindVertexArray(null); oLoupe = sLoupe = scene = null; base = baseL = fond = halo = null; }
    C = VGL.creer(canvas, { alpha: true, antialias: false, depth: false, nom: 'plaque', restaure() {
      C._cyGrains = null; ressources(); T.restaurer(); for (const p of pl) { p.restaurerGL(); p.ombre = null; p.semer(quantite() / pl.length, 7); p.poser(); } if (dernier) dernier.forEach((g, i) => pl[i] && pl[i].reprendre(g)); L && taille(L, H, dprVu); } });
    if (!C) { hote.appendChild(Object.assign(document.createElement('p'), { textContent: 'Cet appareil ne sait pas dessiner la plaque (WebGL 2 manque).', style: 'position:absolute;inset:40% 20px auto;text-align:center' })); return muet(); }
    const gl = C.gl; T = TIRAGE.creer(C, { niveaux: 6 }); ressources();
    const grille = () => (petit() ? 224 : [256, 320, 352][niveau()]);
    const naitre = (K) => { const p = CY.plateau.creer(C, K, { tas: grille() }); p.vue = null; p.lisse = null; p.ombre = null; p.pasFond = 0; p.dec = [0, 0]; p.cad = [0, 0]; p.G.S.dm = grosseur(); return p; };
    const pl = [naitre(A0)], vus = () => (petit() ? pl.slice(0, 1) : pl);
    const Mg = () => CY.grains.POUDRES[R.poudre];
    const poser = (p) => p.poser().then((oui) => { if (oui && p === pl[0]) { const g = p.plage(); if (g) inst.plage = g; noyau.emettre('resonances', { banc: 'plaque' }); noyau.emettre('reglages', { banc: 'plaque' }); } return oui; });
    const dire = (texte) => noyau.emettre('message', { texte });

    /* ── cadrage : un plateau, ou deux moitiés d'écran ── */
    const lame = document.createElement('div'); lame.style.cssText = 'position:absolute;pointer-events:none;background:linear-gradient(90deg,#3a2a14,#d9b36a 30%,#8a6631 60%,#3a2a14);opacity:0;transition:opacity .6s;box-shadow:0 0 12px #000'; hote.appendChild(lame);
    const noms = [0, 1].map(() => { const e = el('div', 'position:absolute;pointer-events:none;transform:translateX(-50%);padding:4px 13px;border-radius:14px;background:#0b0907b8;color:#f0e2c4;font:15px/1.4 var(--v-serif,Georgia,serif);opacity:0;transition:opacity .6s;white-space:nowrap;max-width:90%'); return e; });
    function panneaux() {
      const m = ctx.marges || { haut: 0, bas: 0, gauche: 0, droite: 0 }; if (vus().length < 2) return [{ x: 0, y: 0, l: L, h: H, m }];
      if (H >= L) { const y = Math.round(m.haut + (H - m.haut - m.bas) / 2); return [{ x: 0, y: 0, l: L, h: y, m: { haut: m.haut, bas: 0, gauche: 0, droite: 0 } }, { x: 0, y, l: L, h: H - y, m: { haut: 0, bas: m.bas, gauche: 0, droite: 0 } }]; }
      const x = Math.round(L / 2); return [{ x: 0, y: 0, l: x, h: H, m: { haut: m.haut, bas: m.bas, gauche: 0, droite: 0 } }, { x, y: 0, l: L - x, h: H, m: { haut: m.haut, bas: m.bas, gauche: 0, droite: 0 } }];
    }
    const FOV = .50, SALLE = { incl: .78, az: .30, zoom: 1.06 }, VUES = { dessus: [0, 0], perspective: [.98, .42] };
    function cadrer(p, q, dt) {   // recule jusqu'à ce que la plaque tienne dans la zone libre, puis la centre ; en douceur
      const f = p.S.f, t = p.S.T, pts = [], m = q.m, r = p.K.forme === 'rectangle' ? p.K.ratio : 1, tole = trace && p === pl[0];
      if (tole) { const h = trace.demi; for (const x of [-h, h]) for (const y of [-h, h]) pts.push([x - p.dec[0], y - p.dec[1], 0]); } else if (f.type === 'rect') for (const x of [-.5, .5]) for (const y of [-r / 2, r / 2]) pts.push([x * t, y * t, 0]); else for (let i = 0; i < 720; i += 24) { const a = i / 720 * TAU; pts.push([f.rayons[i] * Math.cos(a) * t, f.rayons[i] * Math.sin(a) * t, 0]); }
      const lx = Math.max(.3, (q.l - m.gauche - m.droite) / q.l) * .93, ly = Math.max(.3, (q.h - m.haut - m.bas) / q.h) * (vus().length > 1 ? .88 : .92), boite = (c) => { let a = [9, 9, -9, -9]; for (const k of pts) { const u = projeter(c, k); a = [Math.min(a[0], u[0]), Math.min(a[1], u[1]), Math.max(a[2], u[0]), Math.max(a[3], u[1])]; } return a; };
      const v = (d, dx, dy, l, h) => camera([0, 0, 0], cam.incl, cam.az, d, FOV, l, h, dx, dy); let lo = 120, hi = 6000; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2, a = boite(v(d, 0, 0, q.l, q.h)); if ((a[2] - a[0]) / 2 > lx || (a[3] - a[1]) / 2 > ly) lo = d; else hi = d; }
      const d = hi / cam.zoom, a = boite(v(d, 0, 0, q.l, q.h)), c = [d, (m.gauche - m.droite) / q.l - (a[0] + a[2]) / 2, (m.bas - m.haut) / q.h - (a[1] + a[3]) / 2];
      if (!p.lisse || dt == null) p.lisse = c; else { const k = 1 - Math.exp(-dt / .28); p.lisse = p.lisse.map((x, i) => (Math.abs(x - c[i]) < (i ? 2e-4 : .08) ? c[i] : mix(x, c[i], k))); }
      const e = W / L; p.q = q; p.vp = [Math.round(q.x * e), Math.round(Hp - (q.y + q.h) * e), Math.round(q.l * e), Math.round(q.h * e)]; p.vue = v(p.lisse[0], p.lisse[1], p.lisse[2], p.vp[2], p.vp[3]);
    }
    const ecran = (p, x, y) => { const s = projeter(p.vue, [x, y, 0]); return [p.q.x + (s[0] * .5 + .5) * p.q.l, p.q.y + (.5 - s[1] * .5) * p.q.h]; };
    function versPlaque(p, x, y) { const c = p.vue, nx = (x - p.q.x) / p.q.l * 2 - 1, ny = 1 - (y - p.q.y) / p.q.h * 2, m = c.inv, w = m[3] * nx + m[7] * ny + m[11] + m[15], P2 = [0, 1, 2].map((i) => (m[i] * nx + m[4 + i] * ny + m[8 + i] + m[12 + i]) / w), k = -c.oeil[2] / (P2[2] - c.oeil[2]); return [c.oeil[0] + (P2[0] - c.oeil[0]) * k, c.oeil[1] + (P2[1] - c.oeil[1]) * k]; }
    const sous = (x, y) => pl.find((p) => p.q && x >= p.q.x && x < p.q.x + p.q.l && y >= p.q.y && y < p.q.y + p.q.h) || pl[0];

    /* ── images ── */
    function taille(l, h, dpr) {
      L = l; H = h; dprVu = dpr; const budget = petit() ? .6e6 : [1e6, 1.7e6, 2.8e6][niveau()], k = Math.min(Math.max(dpr, petit() ? dpr : Math.min(2, dpr * 1.6)), Math.sqrt(budget / (l * h)));   // petit écran : on dessine plus fin que l'écran
      const kc = Math.min(k, dpr); canvas.width = Math.round(l * kc); canvas.height = Math.round(h * kc); W = Math.round(l * k); Hp = Math.round(h * k);
      oublier(); if (scene) C.liberer(scene); T.taille(W, Hp); scene = T.scene({ profondeur: true }); if (sLoupe) C.liberer(sLoupe); sLoupe = null; for (const p of pl) p.lisse = null;
      if (qVu !== quantite()) { qVu = quantite(); for (const p of pl) p.viser(qVu / pl.length, grosseur() * (pl.length > 1 ? 1.12 : 1)); } if (petit() && trace) { trace = null; svg.style.opacity = 0; } hote.style.background = '';
      placerNoms();
    }
    function faireLoupe() { const c = Math.round(Math.min(W, Hp) * .60); sLoupe = C.cible(c, c, { format: 'rgba16f', profondeur: true }); baseL = jeter(baseL); loupe.neuve = true; if (!oLoupe) oLoupe = C.cible(640, 640, { format: 'r16f' }); }
    const lum = () => ({ uLampe: R.lampe * (R.poudre === 'lueur' ? .34 : detoure() ? 1.45 : 1), uFenetre: R.poudre === 'lueur' ? .8 : 1 });
    /* L'image coûte surtout par sa matière (métal, bois, reflets), qui ne change que si la caméra, la lampe ou la plaque changent.
       – caméra posée : la matière est gardée en deux couches (éclairée droit, éclairée par la pièce) ; chaque image n'y repose que les ombres ;
       – figure posée : la plaque et les grains qui dorment sont gardés dans « fond », refait dix fois par seconde ; seuls les grains éveillés sont redessinés ;
       – la plaque ondule, se découpe ou la caméra bouge : tout est refait, comme avant. */
    const couches = (l, h) => { const x = C.cible(l, h, { format: 'rgba16f' }), y = C.cible(l, h, { format: 'rgba16f' }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); [x, y].forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { x, y, f, w: l, h, cles: [] }; };
    const jeter = (k) => { if (k) { C.liberer(k.x); C.liberer(k.y); gl.deleteFramebuffer(k.f); } return null; };
    const oublier = () => { base = jeter(base); baseL = jeter(baseL); if (fond) C.liberer(fond); fond = null; halo = null; };
    // la matière est-elle la même qu'à l'image d'avant ? (rang : 0 et 1, les plateaux ; 2, la loupe)
    function cleDe(p, c) { let k = ''; for (const x of c.vp) k += x.toFixed(4) + ','; return k + [p.version, p.K.matiere === 'ardoise' ? 0 : p.champs, p.K.source, p.K.vis, p.K.matiere, R.lampe, R.poudre === 'lueur', petit(), detoure(), tx.pretes, p.dec, c.l, c.h].join(); }
    function dessinerScene(p, cible, c, ombre, fen, macro, vue, rang, tri) {
      const m = Mg(), l = lum(), ph = noyau.note.phaseVue || 0, t = trace && p === pl[0] ? trace : null, coupe = t && t.phase === 'coupe', temps = coupe ? t.t / T_COUPE : 0;
      const commun = Object.assign({ uH: p.G.tas, uS: p.sdfT, uO: ombre, uVo: p.G.voile, uOFen: fen, uF: p.champT, uOnde: 10 * onde * Math.min(1, p.energie / 60) * p.S.T / 300, uVmax: Math.max(p.Vmax, 1), uPhase: [Math.cos(ph), Math.sin(ph)], uLueurG: 1 }, l);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cible.f); gl.viewport(0, 0, cible.w, cible.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(...(vue || [0, 0, cible.w, cible.h]));
      if (tri !== 2) {
        const nomT = { ardoise: 'plaque-ardoise', acier: 'plaque-acier', cuivre: 'plaque-cuivre', laiton: 'plaque-acier' }[p.K.matiere], chute = coupe ? Math.max(0, t.t - T_COUPE) : 0, eclat = p.calcul && !(coupe && temps < 1) && attente(p) > .35, cercle = macro ? 1.02 : 0;
        const tout = Object.assign({ uInv: c.inv, uOeil: c.oeil, uD: p.S.D, uEp: p.K.matiere === 'ardoise' ? 2.6 : 1.8, uTable: TABLE, uPx: c.px, uTex: tx[nomT], uBois: tx['plaque-noyer'], uMat: CY.metal.INDICE[p.K.matiere], uVis: p.K.vis ? 7 : 0, uFlou: 1, uCompact: petit() ? 1 : 0, uDetoure: detoure() ? 1 : 0, uSource: [p.K.source[0], p.K.source[1], Math.min(5.2, p.S.T * .03), t ? 0 : 1], uTeinteGrain: POUDRES[R.poudre][1], uLueur: R.poudre === 'lueur' ? .16 : 0, uCercle: cercle,
          uDecal: p.dec, uCoupe: coupe ? [temps, T_COUPE, -Math.min(TABLE - 1, 1500 * chute * chute), borne(2.2 - chute * 1.1, 0, 1)] : [0, 0, 0, 0], uTole: coupe ? [-p.dec[0], -p.dec[1], t.demi, 0] : [0, 0, 1, 0], uTete: coupe && temps < 1 ? [t.tete[0], t.tete[1], .8 + .4 * Math.random(), 0] : [0, 0, 0, 0], uEclat: eclat ? (attente(p) * .55) % 1 : -1 }, commun);
        gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); const cle = cleDe(p, c), fixe = memoire && !t && !eclat && commun.uOnde === 0 && cle === vus3[rang]; vus3[rang] = cle;
        if (fixe) {
          let k = rang === 2 ? baseL : base; if (!k) { k = couches(cible.w, cible.h); if (rang === 2) baseL = k; else base = k; }
          if (k.cles[rang] !== cle) { C.passe(P.couches, k, tout, { vue }); k.cles[rang] = cle; }
          C.passe(P.compo, cible, { uX: k.x, uY: k.y, uH: tout.uH, uO: ombre, uVo: tout.uVo, uInv: c.inv, uOeil: c.oeil, uD: tout.uD, uLueur: tout.uLueur, uCercle: cercle, uOFen: fen, uMat: tout.uMat, uTeinteGrain: tout.uTeinteGrain, uLampe: l.uLampe, uFenetre: l.uFenetre }, { vue });
        } else C.passe(P.decor, cible, tout, { vue });
      }
      C.versCible(cible, vue); p.G.dessiner(m, { vp: c.vp, oeil: c.oeil, droite: c.droite, haut: c.haut, ecran: [c.focale, 1.55, c.dist, macro ? c.focale * macro : 0] }, tri ? Object.assign(commun, { uTri: tri, uDepuis: tri === 2 ? p.pas - p.pasFond : 0 }) : commun, !!macro);
      if (coupe && etincelles.length) { etin.vider(); for (const e of etincelles) { const k = etin.place(); etin.data.set([e[0], e[1], e[2], borne(e[6] / e[7], 0, 1)], k); } etin.envoyer(); C.versCible(cible, vue); C.melange('add'); C.utiliser(P.etin, { uVP: c.vp, uK: c.focale * 1.5 }); gl.bindVertexArray(etin.vao); gl.drawArrays(gl.POINTS, 0, etin.n); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
      gl.disable(gl.SCISSOR_TEST);
    }
    const attente = (p) => (p.calcul ? (performance.now() - (p.depuis || (p.depuis = performance.now()))) / 1000 : (p.depuis = 0));
    let tic = 0;
    function dessiner(sortie, neuf) {
      const l = lum(), v = vus(), posee = memoire && !neuf && !trace && onde === 0 && !doigts.size && v.every((p, i) => p.calme > 1.5 && !p.calcul && !p.pluie && vus3[i] === cleDe(p, p.vue)); tic++;
      const ombrer = (p, i, oui) => { const n = petit() || pl.length > 1 ? 640 : 1024; if (!p.ombre) { p.ombre = C.cible(n, n, { format: 'r16f' }); oui = true; } if (oui) p.G.ombrer(Mg(), p.ombre, [0, 0, p.S.D, 0], l); };
      if (posee) {
        if (!fond) { fond = T.scene({ profondeur: true }); fondAge = 99; }
        if (++fondAge >= 6) { fondAge = 0; v.forEach((p, i) => { ombrer(p, i, true); p.pasFond = p.pas; dessinerScene(p, fond, p.vue, p.ombre, [0, 0, p.S.D, 0], 0, p.vp, i, 1); }); }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fond.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f); gl.blitFramebuffer(0, 0, W, Hp, 0, 0, W, Hp, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        v.forEach((p, i) => dessinerScene(p, scene, p.vue, p.ombre, [0, 0, p.S.D, 0], 0, p.vp, i, 2));
      } else { fondAge = 99; v.forEach((p, i) => { ombrer(p, i, neuf || doigts.size || (tic + i) % 2 === 0); dessinerScene(p, scene, p.vue, p.ombre, [0, 0, p.S.D, 0], 0, p.vp, i, 0); }); }
      const p = pl[loupe.i] || pl[0];
      if (loupe.k > .01 && !trace && !petit()) {
        if (!sLoupe) faireLoupe(); const [x, y] = [loupe.x, loupe.y], g = 1 / R.grossissement, vueL = camera([x, y, .8], Math.max(cam.incl * .9, .80), cam.az, 56 * g, .36, sLoupe.w, sLoupe.h, 0, -.05);
        const fen = [x, y, 28 * g, 0]; if (tic % 2 || neuf || loupe.neuve) { p.G.ombrer(Mg(), oLoupe, fen, l); loupe.neuve = false; } dessinerScene(p, sLoupe, vueL, oLoupe, fen, .0075, null, 2, 0);
        const s = ecran(p, x, y), e = W / L, X = s[0] * e, Y = Hp - s[1] * e, r = Math.min(W, Hp) * .30 * loupe.k, an = r * .065; loupe.px = [s[0], s[1], r / e];
        gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, X - r * 1.5), Math.max(0, Y - r * 1.75), Math.max(1, r * 3.2), Math.max(1, r * 3.1)); C.passe(P.loupe, scene, Object.assign({ uL: sLoupe, uC: [X, Y, r, an], uR: [W, Hp] }, l), { melange: 'premult' }); gl.disable(gl.SCISSOR_TEST);
      }
      if (detoure()) { C.passe(P.detour, sortie || null, { uS: scene }, { effacer: [0, 0, 0, 0] }); return; }
      // le halo, large et doux, est refait une image sur trois
      const seuil = R.poudre === 'lueur' ? [.5, .4] : [1.1, .8]; if (!halo || neuf || trace || ++haloAge >= 3) { halo = T.halo(scene, { seuil }); haloAge = 0; }
      T.composer(scene, sortie || null, { courbe: 'aces', expo: 1.05, halo: R.poudre === 'lueur' ? .8 : .55, haloCible: halo, vignette: .5, grain: 1.2 / 255 });
    }

    /* ── la plaque dessinée au doigt ── */
    // trace : { phase: 'trait' | 'coupe', demi, pts, t, tete, suite }
    let trace = null; const etincelles = [];
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .5s;overflow:visible';
    const traits = ['#000a', '#fff3d6'].map((c, i) => { const q = document.createElementNS(NS, 'path'); q.setAttribute('fill', 'none'); q.setAttribute('stroke', c); q.setAttribute('stroke-width', i ? 2.2 : 5); q.setAttribute('stroke-linecap', 'round'); q.setAttribute('stroke-linejoin', 'round'); svg.appendChild(q); return q; }); traits[1].style.filter = 'drop-shadow(0 0 5px #ffc96b)'; hote.appendChild(svg);
    const tracer = (d) => { for (const q of traits) q.setAttribute('d', d); };
    function commencerDessin() {
      if (R.comparer !== 'non') regler('comparer', 'non'); const p = pl[0]; R.loupe = false; regler('vue', 'dessus'); but.az = 0; p.vider(); Object.assign(p.K, { forme: 'carre', source: [0, 0], vis: false }); p.dec = [0, 0]; poser(p);
      trace = { phase: 'trait', demi: p.K.taille / 2, pts: [], t: 0 }; tracer(''); svg.style.opacity = 1; dire('Trace le contour de ta plaque, d’un seul trait.'); noyau.emettre('reglages', { banc: 'plaque' });
    }
    function finirTrait() {
      const p = pl[0], h = trace.demi - 4, k = contourDe(trace.pts.map((a) => [borne(a[0], -h, h), borne(a[1], -h, h)]));
      if (!k) { trace.pts = []; tracer(''); dire('Un peu plus grand : fais le tour d’un seul trait.'); return; }
      // la tôle ne bouge pas à l'écran : la plaque naît là où elle a été tracée, puis vient au centre
      p.K.dessin = { rayons: k.rayons, taille: k.taille }; p.K.forme = 'dessin'; p.K.source = [0, 0]; p.dec = k.centre.slice(); trace.phase = 'coupe'; trace.t = 0; trace.rayons = k.rayons; trace.r = k.taille; trace.tete = [0, 0]; decalerVue(p, k.centre); svg.style.opacity = 0; R.lam = 0; etincelles.length = 0;
      poser(p).then((oui) => { if (oui && trace) trace.pret = true; else if (oui) chanter(p); }); if (k.net < .9) dire('Les replis ont été adoucis, pour que la plaque puisse vibrer.');
    }
    function decalerVue(p, c) { const a = projeter(p.vue, [0, 0, 0]), b = projeter(p.vue, [c[0], c[1], 0]); p.lisse[1] += b[0] - a[0]; p.lisse[2] += b[1] - a[1]; }
    // sa propre figure : la résonance la plus franche au milieu de la molette, assez ornée et pas trop aiguë
    function chanter(p) { const L2 = p.resonances().filter((r) => r.freq > 180 && r.freq < 2200), c = borne(330 / Math.max(.2, p.S.aire / (p.S.T * p.S.T)) * hertz(p.mat(), p.S.T), 420, 1500); let m = null, s = -1; for (const r of L2) { const k = r.force * Math.exp(-(Math.log(r.freq / c) ** 2) / .12); if (k > s) { s = k; m = r; } } if (m) { R.lam = m.freq / hertz(p.mat(), p.S.T); noyau.regler({ freq: m.freq, active: true }); dire('Voici ta plaque, et sa figure à ' + Math.round(m.freq) + ' Hz.'); } p.pleuvoir(); }
    function avancerDessin(dt) {
      if (!trace || trace.phase !== 'coupe') return; const p = pl[0], t = trace; t.t += dt; const f = t.t / T_COUPE;
      if (f < 1) {
        const a = (.25 - f) * TAU, i = ((a / TAU % 1) + 1) % 1 * 720, r = t.rayons[Math.floor(i) % 720] * t.r, x = r * Math.cos(a), y = r * Math.sin(a), vx = (x - t.tete[0]) / Math.max(dt, .005), vy = (y - t.tete[1]) / Math.max(dt, .005), s = Math.hypot(vx, vy) || 1; t.tete = [x, y];
        if (!ctx.reduit) for (let k = 0; k < 5 && etincelles.length < 250; k++) { const b = Math.random() * TAU, q = 40 + 260 * Math.random() ** 2, v = .25 + .5 * Math.random(); etincelles.push([x, y, .5, -vx / s * 190 * Math.random() + q * Math.cos(b), -vy / s * 190 * Math.random() + q * Math.sin(b), 160 + 520 * Math.random(), v, v]); }
      }
      for (let i = etincelles.length - 1; i >= 0; i--) { const e = etincelles[i]; e[5] -= 2600 * dt; e[0] += e[3] * dt; e[1] += e[4] * dt; e[2] += e[5] * dt; if (e[2] < .3 && p.sdf(e[0], e[1]) < 0) { e[2] = .3; e[5] *= -.45; } e[6] -= dt; if (e[6] <= 0 || e[2] < -TABLE) etincelles.splice(i, 1); }
      if (f > 1.12 && t.pret && !t.chante) { t.chante = true; chanter(p); } if (t.chante && t.t > T_COUPE + 2.4) { trace = null; etincelles.length = 0; noyau.emettre('reglages', { banc: 'plaque' }); }
    }

    /* ── comparer : même note, même sable au départ, une seule différence ── */
    function comparer(quoi) {
      R.comparer = quoi; const p = pl[0]; if (quoi === 'non') { while (pl.length > 1) { const x = pl.pop(); if (x.ombre) C.liberer(x.ombre); x.liberer(); } p.viser(quantite(), grosseur()); p.lisse = null; loupe.i = 0; if (p.ombre) { C.liberer(p.ombre); p.ombre = null; } placerNoms(); return Promise.resolve(); }
      if (trace) { trace = null; svg.style.opacity = 0; } const a = A0; Object.assign(B0, a, { source: a.source.slice() });
      if (quoi === 'forme') { if (R.forme2 === a.forme) R.forme2 = a.forme === 'disque' ? 'carre' : 'disque'; B0.forme = R.forme2; } if (quoi === 'matiere') { if (R.matiere2 === a.matiere) R.matiere2 = a.matiere === 'acier' ? 'ardoise' : 'acier'; B0.matiere = R.matiere2; } if (quoi === 'source') B0.source = essaiB ? essaiB.slice() : [a.source[0] + p.S.T * .30, a.source[1] + p.S.T * .12];
      if (pl.length < 2) pl.push(naitre(B0)); const q = pl[1]; if (p.ombre) { C.liberer(p.ombre); p.ombre = null; }
      const n = Math.round(quantite() / 2); for (const x of pl) { x.G.S.dm = grosseur() * 1.12; x.lisse = null; }
      const w = Promise.all([poser(p), q.poser()]); q.placerSource(B0.source[0], B0.source[1]); for (const x of pl) x.semer(n, 20260); placerNoms(); return w.then(() => { for (const x of pl) x.bancs.clear(); });
    }
    const NOM = { forme: (K) => (K.forme === 'dessin' ? 'Ta plaque' : FORMES[K.forme].nom), matiere: (K) => MATIERES[K.matiere].nom, source: (K, i) => (i ? 'Poussée de côté' : Math.hypot(...K.source) < 5 ? 'Poussée au centre' : 'Poussée d’origine') };
    function placerNoms() {
      const deux = vus().length > 1; lame.style.opacity = deux ? 1 : 0; noms.forEach((e, i) => { e.style.opacity = deux ? 1 : 0; if (deux) e.textContent = NOM[R.comparer](pl[i].K, i); }); geste = 0; if (!deux || !L) return;
      const q = panneaux(); if (q[1].y) lame.style.cssText += ';left:0;top:' + (q[1].y - 1) + 'px;width:100%;height:2px'; else lame.style.cssText += ';left:' + (q[1].x - 1) + 'px;top:0;width:2px;height:100%';
      noms.forEach((e, i) => { e.style.left = q[i].x + q[i].l / 2 + 'px'; e.style.top = q[i].y + (q[i].m.haut || 6) + 'px'; });
    }

    /* ── temps ── */
    function image(t, dt) {
      if (mort || C.perdu || !W) return; geste += dt; const m = Mg(), comps = noyau.pour(inst.plage).composantes; let bal = 0, bec = null;
      for (const p of vus()) { const dg = []; let b = null; for (const d of doigts.values()) if (d.pl === p) { if (d.role === 'balayer') dg.push({ a: d.a, p: d.p, rayon: 9 }); if (d.role === 'verser') { b = d.p; bec = d.p; } } p.vibrer(comps, dt); bal = Math.max(bal, p.avancer(m, dt, R.allure, dg, b, R.bord)); }
      for (const d of doigts.values()) if (d.role === 'balayer') d.a = d.p; if (bal > 5) noyau.emettre('balaie', { banc: 'plaque', intensite: Math.min(1, bal / 500) }); if (bec || pl[0].pluie) noyau.emettre('verse', { banc: 'plaque', intensite: .7 });
      avancerDessin(dt); const k = 1 - Math.exp(-dt / .22); const vise = petit() ? SALLE : but; for (const c in vise) cam[c] = Math.abs(cam[c] - vise[c]) < 1e-4 ? vise[c] : mix(cam[c], vise[c], k);      // posée dans la salle, on la voit de côté
      onde = mix(onde, R.onduler ? 1 : 0, 1 - Math.exp(-dt / .5)); if (onde < .004) onde = 0; loupe.k = mix(loupe.k, R.loupe ? 1 : 0, 1 - Math.exp(-dt / .12)); if (loupe.k > .995 && R.loupe) loupe.k = 1;
      if (vus().length > 1) noms.forEach((e) => { e.style.opacity = geste > 7 ? 0 : 1; }); const q = panneaux(); vus().forEach((p, i) => cadrer(p, q[i], dt)); dessiner();
    }

    /* ── gestes ── */
    const pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, ec = {};
    ec.pointerdown = (e) => {
      const s = pos(e), pp = sous(s[0], s[1]); if (!pp.vue || petit()) return; geste = 0; const p = versPlaque(pp, s[0], s[1]); try { hote.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      const d = { s, s0: s, p, a: p, pl: pp, role: R.outil }, src = ecran(pp, ...pp.K.source);
      if (trace) { if (trace.phase !== 'trait' || doigts.size) return; d.role = 'trait'; trace.pts = [p]; trace.ec = [s]; }
      else if (R.loupe && loupe.px && Math.hypot(s[0] - loupe.px[0], s[1] - loupe.px[1]) < loupe.px[2] * 1.1) { d.role = 'loupe'; d.o = [loupe.x - p[0], loupe.y - p[1]]; }
      else if (doigts.size) { d.role = 'vue'; for (const x of doigts.values()) x.role = 'vue'; pince = null; }
      else if (Math.hypot(s[0] - src[0], s[1] - src[1]) < 24) d.role = 'source';
      doigts.set(e.pointerId, d); if (d.role === 'frapper') taper(pp, p);
    };
    function taper(p, a) { const L2 = p.frapper(a[0], a[1], .8); if (L2) noyau.emettre('frappe', { banc: 'plaque', force: .8, partiels: L2 }); }
    ec.pointermove = (e) => {
      const d = doigts.get(e.pointerId); if (!d || !d.pl.vue) return; d.s = pos(e); geste = 0; if (d.role === 'loupe') { const x = sous(d.s[0], d.s[1]); if (x !== d.pl) { d.pl = x; loupe.i = pl.indexOf(x); } } const p = (d.p = versPlaque(d.pl, d.s[0], d.s[1])), D = d.pl.S.D;
      if (d.role === 'trait') { const u = trace.ec[trace.ec.length - 1]; if (Math.hypot(d.s[0] - u[0], d.s[1] - u[1]) > 3) { trace.pts.push(p); trace.ec.push(d.s); tracer('M' + trace.ec.map((a) => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L')); } }
      else if (d.role === 'loupe') { loupe.x = borne(p[0] + d.o[0], -D * .9, D * .9); loupe.y = borne(p[1] + d.o[1], -D * .9, D * .9); }
      else if (d.role === 'source') { d.pl.placerSource(p[0], p[1]); if (d.pl === pl[1]) essaiB = d.pl.K.source.slice(); if (pl.length > 1 && R.comparer !== 'source') { const o = pl[d.pl === pl[0] ? 1 : 0]; o.placerSource(...d.pl.K.source); } }
      else if (d.role === 'vue' && doigts.size >= 2) { const [a, c] = Array.from(doigts.values()), l = Math.hypot(a.s[0] - c.s[0], a.s[1] - c.s[1]), my = (a.s[1] + c.s[1]) / 2, an = Math.atan2(c.s[1] - a.s[1], c.s[0] - a.s[0]); if (pince) { but.zoom = borne(but.zoom * l / Math.max(pince[0], 20), .8, 4); but.incl = borne(but.incl - (my - pince[1]) * .005, 0, 1.2); let da = an - pince[2]; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; but.az += da; } pince = [l, my, an]; }
    };
    ec.pointerup = ec.pointercancel = ec.lostpointercapture = (e) => {
      const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); pince = null;
      if (d.role === 'trait' && trace && trace.phase === 'trait') { if (e.type === 'pointerup') finirTrait(); else { trace.pts = []; tracer(''); } }
      if (d.role === 'source') { if (e.type === 'pointerup' && Math.hypot(d.s[0] - d.s0[0], d.s[1] - d.s0[1]) < 6) regler('onduler', !R.onduler); else noyau.emettre('resonances', { banc: 'plaque' }); }   // un toucher sur le bouton rouge : on voit la plaque onduler
    };
    ec.wheel = (e) => { e.preventDefault(); but.zoom = borne(but.zoom * Math.exp(-e.deltaY * 0.0012), .8, 4); };   // souris : la molette approche
    for (const k in ec) hote.addEventListener(k, ec[k]);

    /* ── contrat ── */
    const opts = (o) => Object.keys(o).map((k) => ({ id: k, nom: o[k].nom || o[k][0] || o[k] }));
    function reglages() {
      const K = A0, formes = opts(FORMES); if (K.dessin) formes.push({ id: 'dessin', nom: 'Ta plaque' });
      const l = [
        { cle: 'outil', nom: 'Geste', type: 'choix', valeur: R.outil, options: [{ id: 'balayer', nom: 'Balayer' }, { id: 'verser', nom: 'Verser' }, { id: 'frapper', nom: 'Frapper' }], acces: 'direct' },
        { cle: 'loupe', nom: 'Loupe', type: 'bascule', valeur: R.loupe, acces: 'direct' },
        { cle: 'dessiner', nom: 'Dessiner ta plaque', type: 'action', groupe: 'La plaque' },
        { cle: 'forme', nom: 'Forme', type: 'choix', valeur: K.forme, options: formes, groupe: 'La plaque' },
        { cle: 'matiere', nom: 'Matière', type: 'choix', valeur: K.matiere, options: opts(MATIERES), groupe: 'La plaque' },
        { cle: 'vis', nom: 'Vissée au centre', type: 'bascule', valeur: K.vis, groupe: 'La plaque' },
        { cle: 'taille', nom: 'Largeur', type: 'curseur', min: 180, max: 420, pas: 10, valeur: K.taille, unite: 'mm', groupe: 'La plaque' },
        { cle: 'ratio', nom: 'Longueur du rectangle', type: 'curseur', min: 1.05, max: 1.8, pas: .05, valeur: K.ratio, unite: '×', groupe: 'La plaque' },
        { cle: 'comparer', nom: 'Deux plaques, une seule différence', type: 'choix', valeur: R.comparer, options: [{ id: 'non', nom: 'Une plaque' }, { id: 'forme', nom: 'La forme' }, { id: 'matiere', nom: 'La matière' }, { id: 'source', nom: 'Le point poussé' }], groupe: 'Comparer' },
        { cle: 'poudre', nom: 'Grains', type: 'choix', valeur: R.poudre, options: opts(POUDRES), groupe: 'Les grains' },
        { cle: 'bord', nom: 'Les grains tombent du bord', type: 'bascule', valeur: R.bord, groupe: 'Les grains' },
        { cle: 'onduler', nom: 'Voir la plaque onduler (ou touche le bouton rouge)', type: 'bascule', valeur: R.onduler, groupe: 'Regarder' },
        { cle: 'vue', nom: 'Vue (ou deux doigts)', type: 'choix', valeur: R.vue, options: [{ id: 'dessus', nom: 'Dessus' }, { id: 'perspective', nom: 'De côté' }], groupe: 'Regarder' },
        { cle: 'allure', nom: 'Allure du temps', type: 'curseur', min: .1, max: 2, pas: .1, valeur: R.allure, unite: '×', groupe: 'Regarder' },
        { cle: 'grossissement', nom: 'Force de la loupe', type: 'curseur', min: .6, max: 2, pas: .1, valeur: R.grossissement, unite: '×', groupe: 'Regarder' },
        { cle: 'lampe', nom: 'Lampe', type: 'curseur', min: .2, max: 1.5, pas: .05, valeur: R.lampe, groupe: 'Regarder' },
      ];
      const i = l.findIndex((r) => r.cle === 'comparer') + 1; if (R.comparer === 'forme') l.splice(i, 0, { cle: 'forme2', nom: 'L’autre forme', type: 'choix', valeur: R.forme2, options: opts(FORMES).filter((o) => o.id !== K.forme), groupe: 'Comparer' }); if (R.comparer === 'matiere') l.splice(i, 0, { cle: 'matiere2', nom: 'L’autre matière', type: 'choix', valeur: R.matiere2, options: opts(MATIERES).filter((o) => o.id !== K.matiere), groupe: 'Comparer' });
      return l;
    }
    const milliers = (x) => String(Math.round(x / (x > 1000 ? 100 : 10)) * (x > 1000 ? 100 : 10)).replace(/(\d)(?=(\d{3})+$)/g, '$1 ');
    function regler(c, v) {
      const p = pl[0]; if (c === 'source') { p.placerSource(v[0], v[1]); return Promise.resolve(); } if (c === 'dessiner') { commencerDessin(); return Promise.resolve(); }
      if (c === 'comparer') { const w = comparer(v); noyau.emettre('reglages', { banc: 'plaque' }); return w; } if (c === 'forme2' || c === 'matiere2') { R[c] = v; return comparer(R.comparer); }
      if (c in A0) {
        if (c === 'forme' && v === 'dessin' && !A0.dessin) return Promise.resolve(); const neuve = c === 'forme' && v !== A0.forme; A0[c] = v; if (trace) { trace = null; svg.style.opacity = 0; } p.dec = [0, 0]; if (R.comparer !== 'non') { const w = comparer(R.comparer); noyau.emettre('reglages', { banc: 'plaque' }); return w; }
        if (neuve) { p.vider(); } const w = poser(p); p.placerSource(A0.source[0], A0.source[1]); if (neuve) p.pleuvoir(); return w;
      }
      if (!(c in R)) return Promise.resolve(); R[c] = v;
      if (c === 'vue') { but.incl = VUES[v][0]; but.az = VUES[v][1]; but.zoom = 1; }
      if (c === 'onduler') { if (v && R.vue === 'dessus') { but.incl = 1.02; but.az = .42; } if (!v && R.vue === 'dessus') { but.incl = but.az = 0; }   // de côté, on voit vraiment les bosses
        if (v) { const n = noyau.pour(inst.plage), w = TAU * Math.max(n.freq, 20); dire('La plaque au ralenti : ' + milliers(n.freq / (ctx.reduit ? .3 : .8)) + ' fois plus lente, creux et bosses grossis ' + milliers(10 / Math.max(p.Vmax / w, 1e-4)) + ' fois.'); } noyau.emettre('reglages', { banc: 'plaque' }); }
      return Promise.resolve();
    }
    const noteInitiale = () => pl[0].accord(R.lam || 471);
    const inst = {
      plage: { min: 40, max: 2500 }, taille, image, reglages, regler, noteInitiale, resonances: () => pl[0].resonances(), reponse: (f) => pl[0].reponse(f),
      prereglages: () => PRE.map(({ id, nom, phrase }) => ({ id, nom, phrase })),
      async appliquer(id) {
        const q = PRE.find((x) => x.id === id); if (!q) return; if (R.comparer !== 'non') comparer('non'); if (trace) { trace = null; svg.style.opacity = 0; } const p = pl[0], neuve = q.forme !== A0.forme; Object.assign(A0, { forme: q.forme, matiere: q.matiere, vis: q.vis }); Object.assign(R, { poudre: q.poudre, lam: q.lam }); p.dec = [0, 0];
        if (neuve) p.vider(); const w = poser(p); p.placerSource(q.source[0] * p.S.T, q.source[1] * p.S.T); if (neuve) p.pleuvoir(); await w; noyau.regler({ freq: noteInitiale() }); noyau.emettre('reglages', { banc: 'plaque' });
      },
      etat() { dernier = pl.map((p) => p.quantifier()); const K = JSON.parse(JSON.stringify(A0)); if (A0.dessin) K.dessin = { taille: A0.dessin.taille, b64: CY.b64(Float32Array.from(A0.dessin.rayons)) }; return { v: 2, plaque: K, reglages: Object.assign({}, R), source2: pl[1] ? pl[1].K.source.slice() : null, cam: Object.assign({}, but), loupe: [loupe.x, loupe.y], grains: dernier }; },
      restaurer(e) {
        if (!e) return Promise.resolve(); if (e.v === 1) e = Object.assign({}, e, { plaque: e.reglages, grains: e.grains ? [e.grains] : [] });   // première forme des empreintes
        trace = null; svg.style.opacity = 0; const K = e.plaque || {}; for (const k in A0) if (K[k] !== undefined && k !== 'dessin') A0[k] = K[k]; if (K.dessin) A0.dessin = { taille: K.dessin.taille, rayons: Float64Array.from(CY.deB64(K.dessin.b64)) };
        for (const k in e.reglages || {}) if (k in R && k !== 'comparer') R[k] = e.reglages[k]; Object.assign(but, e.cam || {}); Object.assign(cam, but); if (e.loupe) [loupe.x, loupe.y] = e.loupe; pl[0].dec = [0, 0]; if (e.source2) essaiB = e.source2;
        const w = comparer((e.reglages && e.reglages.comparer) || 'non'), w2 = pl.length > 1 ? w : poser(pl[0]); (e.grains || []).forEach((g, i) => pl[i] && pl[i].reprendre(g)); noyau.emettre('reglages', { banc: 'plaque' }); return w2;
      },
      empreinte() {
        const K = A0, m = { ardoise: 'd’ardoise', acier: 'd’acier', cuivre: 'de cuivre', laiton: 'de laiton' }[K.matiere], g = { or: 'poussière d’or', blanc: 'sable blanc', sombre: 'limaille sombre', lueur: 'grains luminescents', lycopode: 'poudre de lycopode' }[R.poudre];
        const f = { carre: 'un carré', rectangle: 'un rectangle', disque: 'un disque', violon: 'un violon', etoile: 'une étoile', feuille: 'une feuille', dessin: 'une plaque dessinée,' }[K.forme]; return { texte: g + ' sur ' + f + ' ' + m + (pl.length > 1 ? ', face à une autre plaque' : '') };
      },
      ramassable(x, y) { if (trace || !pl[0].vue || R.outil === 'verser') return false; const p = sous(x, y), s = ecran(p, ...p.K.source); return Math.hypot(x - s[0], y - s[1]) > 26 && !(R.loupe && loupe.px && Math.hypot(x - loupe.px[0], y - loupe.px[1]) < loupe.px[2] * 1.1); },
      // la planche se cadre autour de la plaque (ou des deux) et de son ombre
      cadre() {
        if (!pl[0].vue) return null; let a = [1e9, 1e9, -1e9, -1e9]; for (const p of vus()) { const f = p.S.f, r = p.K.forme === 'rectangle' ? p.K.ratio : 1, t = p.S.T; for (let i = 0; i < 72; i++) { const g = i / 72 * TAU, q = f.type === 'rect' ? 1 / Math.max(Math.abs(Math.cos(g)) * 2, Math.abs(Math.sin(g)) * 2 / r) : f.rayons[i * 10], e = ecran(p, q * Math.cos(g) * t, q * Math.sin(g) * t); a = [Math.min(a[0], e[0]), Math.min(a[1], e[1]), Math.max(a[2], e[0]), Math.max(a[3], e[1])]; } }
        const m = Math.max(a[2] - a[0], a[3] - a[1]) * .09, x = Math.max(0, a[0] - m), y = Math.max(0, a[1] - m); return { x, y, l: Math.min(L, a[2] + m) - x, h: Math.min(H, a[3] + m * 2) - y };
      },
      mesures() { const p = pl[0]; return p.M ? [{ nom: 'Modes en jeu', valeur: p.enJeu(), unite: '' }, { nom: 'Vitesse de vibration', valeur: Math.round(p.energie), unite: 'mm/s' }] : []; },
      actif(oui) { if (!oui) { doigts.clear(); if (!C.perdu && pl[0].G.N) dernier = pl.map((p) => p.quantifier()); } },   // Android reprend souvent le contexte écran éteint : on garde les grains ici
      async photo(largeur) {
        const a = [L, H, dprVu], k = largeur / L, garde = scene; oublier(); canvas.width = W = Math.round(L * k); canvas.height = Hp = Math.round(H * k); T.taille(W, Hp); scene = T.scene({ profondeur: true }); if (sLoupe) { C.liberer(sLoupe); sLoupe = null; } const q = panneaux(); vus().forEach((p, i) => cadrer(p, q[i])); dessiner(null, true);
        const o = document.createElement('canvas'); o.width = W; o.height = Hp; o.getContext('2d').drawImage(canvas, 0, 0); C.liberer(scene); scene = garde; taille(a[0], a[1], a[2]); return o;
      },
      detruire() { mort = true; for (const k in ec) hote.removeEventListener(k, ec[k]); for (const p of pl) p.liberer(); T.liberer(); C.toutLiberer(); if (C.garde) C.garde.detruire(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); for (const e of [canvas, lame, svg, ...noms]) e.remove(); },
      // essais
      _: { ctx, set memoire(v) { memoire = v; oublier(); }, redessiner() { dessiner(); }, hater() { Object.assign(cam, petit() ? SALLE : but); onde = R.onduler ? 1 : 0; for (const p of pl) p.lisse = null; }, R, A0, B0, pl, loupe, but, cam, doigts, comparer, get C() { return C; }, get trace() { return trace; }, get freqs() { return pl[0].freqs; }, get energie() { return pl[0].energie; }, get pret() { return !pl[0].calcul && !!pl[0].M; }, get occupe() { return pl.some((p) => p.calcul); }, lire: () => pl[0].G.lire(),
        simuler(dt) { const c = noyau.pour(inst.plage).composantes; for (const p of pl) { p.vibrer(c, dt); p.avancer(Mg(), dt, R.allure, [], null, R.bord); } } },
    };
    poser(pl[0]); pl[0].semer(quantite(), 7);
    return inst;
  }
  function muet() { return { taille() {}, image() {}, reglages: () => [], regler() {}, prereglages: () => [], appliquer() {}, etat: () => ({ v: 1 }), restaurer() {}, actif() {}, photo: async () => document.createElement('canvas'), detruire() {} }; }
  CY.bancs.plaque = { id: 'plaque', nom: 'La plaque', phrase: 'Le sable dessine la note.', creer,
    profondeur: false, programmes(C) { lesProgrammes(C); CY.grains.programmes(C); } };
})();
