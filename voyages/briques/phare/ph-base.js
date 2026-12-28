/* Le phare aux trois ombres — base : WebGL 2, matrices, tampons, images, doigts, boucle à pas fixe, annonces, passage d'une vue à l'autre. */
'use strict';
var PH = typeof PH !== 'undefined' ? PH : {};
if (typeof module !== 'undefined') module.exports = PH;
PH.vues = PH.vues || {}; PH.t = 0; PH.pause = false;
/* ---- état partagé (contrat) : l'azimut est l'angle atan2(x, -z) de la lampe : 0 = nord, tourne vers l'est ---- */
PH.phare = { azimut: -1.0, vitesse: 0.42, sens: 1, largeur: 0.17, remanence: 5, zenith: 0, guide: false, x: 0, y: 7.05, z: 8.6 };
PH.bateau = PH.bateau || { x: 12, z: -6, cap: 0, vitesse: 0 };
/* ---- petites mathématiques ---- */
PH.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
PH.lisse = (a, b, x) => { const t = PH.borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
PH.mel = (a, b, t) => a + (b - a) * t;
PH.angle = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; }; // écart ramené à [-π, π]
PH.graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
{ // bruit de valeur 2D lissé, même graine partout
  const P = new Float32Array(65536), r = PH.graine(77); for (let i = 0; i < 65536; i++) P[i] = r();
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8;
    return (P[a + c] * (1 - u) + P[b + c] * u) * (1 - v) + (P[a + d] * (1 - u) + P[b + d] * u) * v; };
  PH.bruit = n2;
  PH.fbm = (x, y, o) => { let s = 0, a = 0.5, t = 0; for (let k = 0; k < (o || 4); k++) { s += a * n2(x, y); t += a; a *= 0.5; const q = x * 1.62 - y * 1.18 + 17.3; y = x * 1.18 + y * 1.62 + 5.1; x = q; } return s / t; };
}
/* Un bouton répond au doigt levé, sans attendre le « clic » du navigateur, qui se perd parfois après un tracé ou un fondu. */
PH.appui = (b, f) => { let pris = false, fait = 0;
  b.addEventListener('pointerdown', () => { pris = true; });
  b.addEventListener('pointercancel', () => { pris = false; });
  b.addEventListener('pointerup', (e) => { if (!pris) return; pris = false; const r = b.getBoundingClientRect(); if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return; fait = performance.now(); e.preventDefault(); f(b); });
  b.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); });
  b.addEventListener('click', () => { if (performance.now() - fait > 700) f(b); }); };
/* Matrices 4×4 en colonnes ; la sortie est toujours le premier argument, rien n'est alloué. */
PH.m4 = {
  neuf: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(o, a, b) { const t = PH.m4._t; for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) t[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; o.set(t); return o; },
  perspective(o, fovy, asp, n, f) { const k = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = k / asp; o[5] = k; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(o, g, d, b, h, n, f) { o.fill(0); o[0] = 2 / (d - g); o[5] = 2 / (h - b); o[10] = -2 / (f - n); o[12] = -(d + g) / (d - g); o[13] = -(h + b) / (h - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  regarder(o, ex, ey, ez, cx, cy, cz, hx, hy, hz) {
    let zx = ex - cx, zy = ey - cy, zz = ez - cz, l = 1 / Math.hypot(zx, zy, zz); zx *= l; zy *= l; zz *= l;
    let xx = hy * zz - hz * zy, xy = hz * zx - hx * zz, xz = hx * zy - hy * zx; l = 1 / (Math.hypot(xx, xy, xz) || 1); xx *= l; xy *= l; xz *= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0; o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0; o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * ex + xy * ey + xz * ez); o[13] = -(yx * ex + yy * ey + yz * ez); o[14] = -(zx * ex + zy * ey + zz * ez); o[15] = 1; return o; },
  inverse(o, m) { const a = m, b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6],
    b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06), t = PH.m4._t;
    t[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; t[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; t[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; t[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    t[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; t[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; t[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; t[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    t[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; t[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; t[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; t[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    t[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; t[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; t[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; t[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    o.set(t); return o; },
  _t: new Float32Array(16)
};
/* ---- annonces ---- */
{ const ecoutes = {}; PH.ecouter = (nom, f) => { (ecoutes[nom] = ecoutes[nom] || []).push(f); return () => { ecoutes[nom] = ecoutes[nom].filter((g) => g !== f); }; };
  PH.dire = (nom, x) => { const l = ecoutes[nom]; if (l) for (let i = 0; i < l.length; i++) l[i](x); }; }
/* ---- images et WebGL ---- */
/* une image est décodée hors du fil principal (createImageBitmap) ; à défaut, une balise ordinaire. Gardée jusqu'à PH.oublier(nom). */
const imagesLues = {};
PH.image = (nom) => imagesLues[nom] || (imagesLues[nom] = (async () => { const src = (typeof window !== 'undefined' && window.PH_DONNEES && window.PH_DONNEES['images/' + nom]) || 'images/' + nom;
  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') try { const r = await fetch(src); if (r.ok) return await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none' }); } catch (e) { /* lecture directe refusée (file://) : la balise prend le relais */ }
  return new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image ' + nom)); i.src = src; }); })());
PH.oublier = (nom) => { const p = imagesLues[nom]; delete imagesLues[nom]; if (p) p.then((i) => i.close && i.close(), () => {}); };
/* ---- préparation en tranches : jamais plus d'une dizaine de millisecondes d'affilée ---- */
{ let debut = 0, canal = null; const file = []; if (typeof MessageChannel !== 'undefined') { canal = new MessageChannel(); canal.port1.onmessage = () => { debut = performance.now(); const f = file.shift(); if (f) f(); }; }
  PH.souffle = () => (!canal || performance.now() - debut < 9 ? null : new Promise((ok) => { file.push(ok); canal.port2.postMessage(0); }));
  PH.trame = () => new Promise((ok) => { let fait = false; const f = () => { if (!fait) { fait = true; debut = performance.now(); ok(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  PH.derouler = async (g) => { let r; while (!(r = g.next()).done) { const s = PH.souffle(); if (s) await s; } return r.value; };
  PH.dUnTrait = (g) => { let r; do r = g.next(); while (!r.done); return r.value; }; }
/* jalons de l'ouverture, lus par le banc : de quoi nommer l'étape d'un arrêt */
PH.etapes = []; PH.etape = (nom) => { if (!PH.pret) PH.etapes.push([performance.now(), nom]); };
/* attendre que la carte ait fini ce qu'on lui a donné : sinon tout s'empile chez elle et la page se fige d'un coup au premier affichage */
PH.carteLibre = async (gl) => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); do await PH.trame(); while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t < 4000); gl.deleteSync(s); };
/* le premier dessin de chaque programme coûte cher à la carte : on joue la vue autant de fois qu'il y a de programmes, en n'en laissant passer qu'un nouveau à chaque fois */
PH.chauffer = async (gl, peindre) => { const faits = new Set(), noms = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'], U = gl.useProgram.bind(gl); let courant = null, permis = null; gl.useProgram = (p) => { courant = p; U(p); };
  for (const n of noms) { const f = gl[n].bind(gl); gl[n] = (...a) => { if (!permis && !faits.has(courant)) permis = courant; if (courant === permis) { PH.etape('premier dessin « ' + (PH.noms.get(courant) || '?') + ' »'); f(...a); } }; }
  try { for (let k = 0; k < 40; k++) { permis = null; peindre(); if (!permis) break; faits.add(permis); PH.avance(1); await PH.carteLibre(gl); } } finally { delete gl.useProgram; for (const n of noms) delete gl[n]; } };
/* travaux remis à plus tard : quelques millisecondes par image, dans l'ordre ; un travail du même nom remplace le précédent. vite : douze millisecondes, pour ce que l'on attend. */
{ const file = []; PH.plusTard = (nom, g, vite) => { const i = file.findIndex((t) => t.nom === nom); if (i >= 0) file.splice(i, 1); file.push({ nom, g, vite }); };
  PH.enFile = (nom) => file.some((t) => t.nom === nom);
  PH.avancer = () => { const t = file[0]; if (!t) return; const a = performance.now(), l = t.vite ? 12 : 3; let r; do r = t.g.next(); while (!r.done && performance.now() - a < l); if (r.done && file[0] === t) file.shift(); };
  PH.finirTravauxVite = () => { while (file.length) { const t = file[0]; PH.dUnTrait(t.g); if (file[0] === t) file.shift(); } }; // essais
  PH.finirTravaux = async () => { while (file.length) { const t = file[0]; await PH.derouler(t.g); if (file[0] === t) file.shift(); } }; }
/* Les programmes sont tous lancés d'abord ; leur état et leurs réglages (u) ne sont lus qu'après, par PH.verifier : la carte les prépare en parallèle. */
const lances = []; PH.noms = new Map();
PH.programme = (gl, vs, fs, nom) => {
  const p = gl.createProgram(), P = { p, u: {}, nom, o: [] };
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s.startsWith('#version') ? s : '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp samplerCubeShadow;precision highp sampler2DShadow;\n' + s); gl.compileShader(o); gl.attachShader(p, o); P.o.push(o); }
  gl.linkProgram(p); lances.push(P); PH.noms.set(p, nom || 'sans nom'); return P;
};
PH.verifier = async (gl) => { const par = gl.getExtension('KHR_parallel_shader_compile');
  while (lances.length) { const P = lances.shift(), p = P.p; if (par) while (!gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) await PH.trame(); else await PH.trame();
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((P.nom || '') + ' ' + P.o.map((o) => gl.getShaderInfoLog(o) || '').join(' ') + gl.getProgramInfoLog(p));
    const u = P.u, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    for (const o of P.o) gl.deleteShader(o); P.o = null; PH.avance(1); const s = PH.souffle(); if (s) await s; } };
/* la netteté de biais suit le palier : les textures concernées se rangent ici */
const biaises = []; const biais = PH.biais = (gl, cible, t) => { if (!PH.aniso) return; gl.texParameterf(cible, PH.aniso, Math.min(PH.anisoMax, PH.reglage.aniso)); biaises.push([cible, t]); };
PH.texture = (gl, img, o) => { o = o || {}; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  biais(gl, gl.TEXTURE_2D, t); return t; };
/* Cible de rendu : { f, t, z, l, h } ; couleur RGBA16F par défaut ; prof = avec profondeur, jamais relue (la distance à l'œil est dans l'alpha de la couleur) ; ech = échantillons (rendu multiple, résolu par PH.resoudre) */
PH.cible = (gl, l, h, o) => { o = o || {}; const c = { l, h, f: gl.createFramebuffer() };
  c.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texStorage2D(gl.TEXTURE_2D, 1, o.format || gl.RGBA16F, l, h);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0);
  if (o.prof && !(o.ech > 1)) { c.z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c.z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c.z); }
  if (o.ech > 1) { c.fm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fm); c.rc = gl.createRenderbuffer(); c.rz = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, c.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, o.format || gl.RGBA16F, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c.rc);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c.rz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, gl.DEPTH_COMPONENT24, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c.rz); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return c; };
PH.resoudre = (gl, c) => { if (!c.fm) { if (c.z) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, SEUL_Z); } return; }
  /* la profondeur n'est pas recopiée, et rien de la cible multiple n'est gardé : elle ne quitte pas la puce */
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.fm); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, SEUL_Z); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.f);
  gl.blitFramebuffer(0, 0, c.l, c.h, 0, 0, c.l, c.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, TOUT); };
const SEUL_Z = [0x8D00], TOUT = [0x8CE0, 0x8D00];
PH.jeter = (gl, c) => { if (!c) return; gl.deleteFramebuffer(c.f); gl.deleteTexture(c.t); if (c.z) gl.deleteRenderbuffer(c.z); if (c.fm) { gl.deleteFramebuffer(c.fm); gl.deleteRenderbuffer(c.rc); gl.deleteRenderbuffer(c.rz); } };
PH.VS_PLEIN = 'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}'; // triangle plein écran : drawArrays(TRIANGLES,0,3) avec PH.vaoVide
/* ---- maillages : sommets de 40 octets : place 3f, normale 3f, uv 2f, teinte 4ub, matière 4ub (couche 0-11, rugosité, métal, émission) ---- */
PH.COUCHES = { granite: 0, lichen: 1, herbe: 2, galets: 3, planches: 4, chaux: 5, cuivre: 6, laiton: 7, voile: 8, lin: 9, rouille: 10, algues: 11 };
PH.maille = () => { const S = [], I = []; const M = { S, I, n: 0, teinte: [255, 255, 255, 255], mat: [0, 200, 0, 0],
  s(x, y, z, nx, ny, nz, u, v) { S.push(x, y, z, nx, ny, nz, u, v, M.teinte[0], M.teinte[1], M.teinte[2], M.teinte[3], M.mat[0], M.mat[1], M.mat[2], M.mat[3]); return M.n++; },
  t(a, b, c) { I.push(a, b, c); }, q(a, b, c, d) { I.push(a, b, c, a, c, d); } }; return M; };
PH.envoyer = (gl, M) => { const n = M.n, B = new ArrayBuffer(n * 40), f = new Float32Array(B), b = new Uint8Array(B), S = M.S;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 8; k++) f[i * 10 + k] = S[i * 16 + k]; for (let k = 0; k < 8; k++) b[i * 40 + 32 + k] = S[i * 16 + 8 + k]; }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW);
  const A = [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 2, gl.FLOAT, false, 24], [3, 4, gl.UNSIGNED_BYTE, true, 32], [4, 4, gl.UNSIGNED_BYTE, false, 36]];
  for (const a of A) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 40, a[4]); }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(M.I), gl.STATIC_DRAW); gl.bindVertexArray(null);
  return { vao, n: M.I.length, vb, ib, dessiner() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_INT, 0); } }; };
PH.jeterMaille = (gl, m) => { if (m) { gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); gl.deleteVertexArray(m.vao); } };
/* Matières communes : PH.matieres = { couleur, relief } deux TEXTURE_2D_ARRAY de 12 couches 512² (relief : normale xy, hauteur, cavité), prêtes après PH.chargerMatieres(). */
PH.chargerMatieres = async (gl) => { if (PH.matieres) return PH.matieres; const img = await PH.image('matieres.webp'), N = 512;
  const faire = (fmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, fmt, N, N, 12); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT); biais(gl, gl.TEXTURE_2D_ARRAY, t); return t; };
  const couleur = faire(gl.SRGB8_ALPHA8), relief = faire(gl.RGBA8), cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true });
  PH.etape('matières : programmes'); await PH.verifier(gl); const P = PH.relief; PH.etape('matières : découpe et relief');
  /* chaque couche est découpée hors du fil principal, puis envoyée seule */
  const couche = async (i) => { if (img.close && typeof createImageBitmap === 'function') return createImageBitmap(img, 0, i * N, N, N); x.drawImage(img, 0, i * N, N, N, 0, 0, N, N); return cv; };
  const src = gl.createTexture(), fb = gl.createFramebuffer(); PH.vaoVide = PH.vaoVide || gl.createVertexArray();
  for (let i = 0; i < 12; i++) { const cv = await couche(i); const s = PH.souffle(); if (s) await s;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, couleur); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, relief, 0, i); gl.viewport(0, 0, N, N); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.p); gl.uniform1i(P.u.s, 0); gl.uniform1f(P.u.f, i === 7 || i === 8 ? 2.2 : 4.5);
    gl.bindVertexArray(PH.vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3); if (cv.close) cv.close(); PH.avance(1); if (i % 3 === 2) await PH.carteLibre(gl); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(src); gl.deleteFramebuffer(fb); gl.deleteProgram(P.p);
  PH.etape('matières : réductions'); for (const t of [couleur, relief]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); await PH.carteLibre(gl); }
  return (PH.matieres = { couleur, relief }); };
/* ---- empreinte provisoire (96×96) : remplacée par celle du volume ; site du phare et du port en cases ---- */
PH.SITE = { phare: { i: 46, j: 82 }, port: { i: 47, j: 59 }, passe: { i: 74, j: 47 } }; PH.CASE = 0.25; // une case = 0,25 unité ; x = (i + 0,5 - 48) * 0,25 ; z pareil avec j
PH.monde = (i, j) => [(i + 0.5 - 48) * PH.CASE, (j + 0.5 - 48) * PH.CASE];
PH.empreinteProvisoire = (ouverte) => { const n = 96, c = new Uint8Array(n * n);
  const cap = (x, y, ax, ay, bx, by, ra, rb) => { const dx = bx - ax, dy = by - ay, t = PH.borne(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ra + (rb - ra) * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let d = Math.min(cap(i, j, 46, 74, 46, 81.5, 13, 12), cap(i, j, 40, 58, 52, 58, 17, 17), cap(i, j, 44, 70, 50, 70, 13, 13), cap(i, j, 59, 48, 66, 17, 5, 3.9), cap(i, j, 49, 46, 51, 8, 5.2, 4), cap(i, j, 38, 47, 35, 13, 5, 3.9), cap(i, j, 28, 53, 18, 25, 4.6, 3.4), cap(i, j, 60, 70, 82, 47, 7, 4.4));
    d = Math.max(d, -(Math.hypot((i - 47) / 10.5, (j - 59) / 9.5) - 1) * 10); if (ouverte) d = Math.max(d, -cap(i, j, 52, 58, 80, 41, 4.4, 5));
    c[j * n + i] = d < 0 ? 1 : 0; } return c; };
/* ---- démarrage, tailles, boucle ---- */
let pv = null; const attentes = [], premiers = []; PH.preparer = (f, programmes) => { attentes.push(f); if (programmes) premiers.push(programmes); }; // f(gl) peut être asynchrone ; exécutées dans l'ordre des fichiers, après que tous les programmes ont été lancés
const IMAGES = ['mer.webp', 'ciel.webp', 'sol.webp', 'matieres.webp', 'sprites.webp', 'f1-chambre.jpg', 'table.webp'];
/* l'avancement, lu par l'écran d'attente */
PH.avance = (n) => { const V = typeof window !== 'undefined' && window.VOYAGES_PREPARE; if (V && V.scene === 'phare') V.fait = Math.min(V.total - 1, V.fait + n); };
premiers.push((gl) => {
  PH.relief = PH.programme(gl, PH.VS_PLEIN, `in vec2 v;out vec4 o;uniform highp sampler2D s;uniform float f;float h(ivec2 p){p=p&511;vec3 c=texelFetch(s,p,0).rgb;return dot(c,vec3(.3,.55,.15));}
    float H(ivec2 p){return h(p)*.5+(h(p+ivec2(2,0))+h(p-ivec2(2,0))+h(p+ivec2(0,2))+h(p-ivec2(0,2)))*.125;}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy);float a=H(p+ivec2(1,0))-H(p-ivec2(1,0)),b=H(p+ivec2(0,1))-H(p-ivec2(0,1)),c=H(p),m=0.;for(int i=0;i<8;i++){float g=float(i)*.785;m+=H(p+ivec2(vec2(cos(g),sin(g))*9.));}
    vec3 n=normalize(vec3(-a*f,-b*f,1.));o=vec4(n.xy*.5+.5,c,clamp(.5+(c-m*.125)*1.6,0.,1.));}`, 'relief');
  pv = PH.programme(gl, PH.VS_PLEIN, 'in vec2 v;out vec4 o;uniform float a;void main(){float r=length((v-.5)*vec2(1.5,1.));o=vec4(vec3(.50,.39,.23)*(.9-r*.6),clamp(a*(1.25-r*(1.-a)),0.,1.));}', 'voile'); });
PH.demarrer = async (toile, o) => { o = o || {}; PH.toile = toile; PH.essai = !!o.capture; if (!PH.empreinte) PH.empreinte = { n: 96, cases: PH.empreinteProvisoire(false), version: 1, provisoire: true };
  const gl = PH.gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.capture });
  if (!gl) throw new Error('WebGL 2 absent');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('couleurs étendues absentes'); gl.getExtension('OES_texture_float_linear');
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); PH.aniso = an ? an.TEXTURE_MAX_ANISOTROPY_EXT : 0; PH.anisoMax = an ? gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  PH.ecouter('aniso', (n) => { if (PH.aniso) for (const [c, t] of biaises) { gl.bindTexture(c, t); gl.texParameterf(c, PH.aniso, Math.min(PH.anisoMax, n)); } });
  PH.vaoVide = gl.createVertexArray(); PH.echMax = gl.getParameter(gl.MAX_SAMPLES); if (o.reglage) { PH.fixe = true; PH.regler(o.reglage); } else PH.regler(); taille(); window.addEventListener('resize', taille);
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  if (!window.VOYAGES_PREPARE) window.VOYAGES_PREPARE = { scene: 'phare', total: 100, fait: 0 };
  toile.style.visibility = 'hidden'; for (const n of IMAGES) PH.image(n).catch(() => {});
  PH.etape('programmes lancés');
  for (const f of premiers) { f(gl); const s = PH.souffle(); if (s) await s; }
  for (let i = 0; i < attentes.length; i++) { const f = attentes[i]; PH.etape('préparation ' + (i + 1) + '/' + attentes.length); await f(gl); PH.avance(3); await PH.souffle(); }
  PH.etape('lecture des programmes'); await PH.verifier(gl); PH.etape('travaux restants'); await PH.finirTravaux(); PH.etape('premiers dessins'); for (const n of IMAGES) if (n !== 'table.webp') PH.oublier(n);
  /* chaque vue est peinte une fois derrière l'écran d'attente : ce que la carte ne prépare qu'au premier dessin l'est ici, pas sous les yeux */
  for (const nom of Object.keys(PH.vues).sort((a, b) => (a === 'mer') - (b === 'mer'))) { const v = PH.vues[nom]; if (v.chauffer) for (const f of v.chauffer()) { if (f.vue) await PH.chauffer(gl, f); /* l'échauffement ne laisse passer qu'un programme : il use la demande d'ombres sans les peindre toutes. On les redemande. */ if (PH.lumiere) PH.lumiere.ombreSale = true; f(); PH.avance(1); await PH.carteLibre(gl); } }
  toile.style.visibility = ''; if (window.VOYAGES_PREPARE.scene === 'phare') window.VOYAGES_PREPARE.fait = window.VOYAGES_PREPARE.total;
  brancher(toile); PH.vue = PH.vue || (PH.vues.mer ? 'mer' : Object.keys(PH.vues)[0]); if (PH.vue && PH.vues[PH.vue].entrer) PH.vues[PH.vue].entrer(null);
  PH.pret = true; PH.dire('pret'); if (!o.capture) requestAnimationFrame(tour); };
function taille() { const c = PH.toile, d = Math.min(window.devicePixelRatio || 1, 1.5); PH.dpr = d; PH.lp = c.clientWidth || innerWidth; PH.hp = c.clientHeight || innerHeight;
  const l = Math.max(2, Math.round(PH.lp * d)), h = Math.max(2, Math.round(PH.hp * d)); if (c.width !== l || c.height !== h) { c.width = l; c.height = h; } PH.l = l; PH.h = h; PH.dire('taille'); }
/* Les paliers : finesse = part de la définition de l'écran calculée en 3D (l'agrandissement final garde des bords nets) ; vol et pas = grain et pas du faisceau ;
   aniso = netteté des matières vues de biais ; net = rehaut du détail à l'agrandissement. Un juge par vue (brique « qualite »), au temps mesuré et non au nombre d'images ; le palier tenu est retenu. */
PH.PALIERS = { leger: { finesse: 0.5, vol: 3, pas: 8, aniso: 1, net: 0.6 }, sobre: { finesse: 0.6, vol: 3, pas: 9, aniso: 2, net: 0.55 }, normal: { finesse: 0.7, vol: 3, pas: 10, aniso: 2, net: 0.5 },
  beau: { finesse: 0.85, vol: 3, pas: 12, aniso: 4, net: 0.4 }, plein: { finesse: 1, vol: 2, pas: 16, aniso: 4, net: 0.3 } };
PH.reglage = Object.assign({}, PH.PALIERS.normal); const juges = {};
const juge = (vue) => { if (juges[vue] || typeof QUALITE === 'undefined') return juges[vue];
  /* 30 images par seconde visées : on descend au-delà de 38 ms ; la brique double presque ces seuils pour une cible de 30, on les divise d'autant */
  return (juges[vue] = QUALITE.creer({ niveaux: Object.keys(PH.PALIERS), cle: 'voyages-phare2-' + vue, cible: 30, prudence: true, intervalle: 2, attenteMontee: 12, echelleMin: 0.84, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, surChange: (n, i) => { const q = juges[vue]; if (i.raison === 'lent') { monte.attente = Math.min(600, monte.attente * (monte.quand && performance.now() - monte.quand < 40000 ? 2 : 1)); monte.quand = 0; if (q.stats().med > 0.06 && q.index > 0) return q.baisser(); /* très lent : deux crans d'un coup */ } monte.depuis = performance.now(); PH.regler(); } })); };
/* À trente images par seconde tout rond, on ne sait pas si la carte travaille dix ou trente millisecondes : une sonde le mesure de loin en loin, et l'on ne remonte que s'il reste vraiment de la place. */
const monte = { attente: 15, quand: 0, depuis: 0, sonde: null, vue: 0, charges: [] };
function sonder(gl, q) { const t = performance.now(); if (monte.sonde || t - monte.vue < 1200 || q.index >= q.niveaux.length - 1) return; monte.vue = t; const s = monte.sonde = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  const lire = () => { if (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t < 200) return setTimeout(lire, 2); gl.deleteSync(s); monte.sonde = null; const c = monte.charges; c.push(performance.now() - t); if (c.length < 6) return; const m = c.sort((a, b) => a - b)[3]; c.length = 0; PH.charge = m;
    if (m * 1.25 < 30 && performance.now() - monte.depuis > monte.attente * 1000 && q.ips > 27) { monte.quand = performance.now(); q.monter(); } }; setTimeout(lire, 2); }
PH.regler = (force) => { const q = juge(PH.vue || 'mer'), Z = PH.reglage; if (!PH.fixe) Object.assign(Z, PH.PALIERS[q ? q.niveau : 'normal']); if (q && !PH.fixe) Z.finesse *= q.echelle; if (force) Object.assign(Z, force); PH.finesse = Z.finesse; PH.palier = q ? q.niveau : 'normal';
  if (Z.aniso !== PH.anisoMis) { PH.anisoMis = Z.aniso; PH.dire('aniso', Z.aniso); } PH.dire('palier', Z); };
let avant = 0, reste = 0; const PAS = 1 / 60;
function tour(ms) { requestAnimationFrame(tour); const dt = Math.min(0.1, (ms - avant) / 1000); avant = ms; if (PH.pause || document.hidden) return;
  if (!PH.fixe && !PH.passage) { const q = juge(PH.vue); if (q) q.image(ms); }
  reste += dt; let k = 0; const a = performance.now(); while (reste >= PAS && k++ < 4) { reste -= PAS; PH.pas(PAS); } if (k >= 4) reste = 0; PH.avancer(); PH.peindre(); PH.js = performance.now() - a; if (!PH.fixe && !PH.passage && juges[PH.vue]) sonder(PH.gl, juges[PH.vue]); }
/* Un pas : le monde (mer) vit toujours, même quand on est dans la lanterne : vues[nom].monde(dt,t) si présent, puis la vue courante. */
PH.pas = (dt) => { PH.t += dt; for (const k in PH.vues) { const v = PH.vues[k]; if (v.monde) v.monde(dt, PH.t); } const v = PH.vues[PH.vue]; if (v && v.pas) v.pas(dt, PH.t); if (PH.essai) PH.avancer();
  const p = PH.passage; if (p) { p.t += dt / p.duree; if (p.t >= 0.5 && PH.vue !== p.vers) { const a = PH.vues[p.de]; if (a && a.sortir) a.sortir(p.vers); PH.vue = p.vers; PH.regler(); const b = PH.vues[p.vers]; if (b.entrer) b.entrer(p.de); } if (p.t >= 1) { PH.passage = null; PH.dire('arrive', PH.vue); } } PH.dire('pas', dt); };
/* Le passage : la vue de départ s'avance dans la lumière (elle lit PH.passage.t de 0 à 0,5), l'autre en sort (0,5 à 1). PH.voile(gl) pose la clarté chaude qui fait la couture ; la boucle l'appelle après rendre(). */
PH.passage = null; PH.aller = (nom, duree) => { if (PH.passage || PH.vue === nom || !PH.vues[nom]) return false; PH.passage = { de: PH.vue, vers: nom, t: 0, duree: duree || 2.6 }; PH.dire('part', nom); return true; };
PH.voile = (gl) => { const p = PH.passage; if (!p) return; const a = Math.pow(Math.max(0, 1 - Math.abs(p.t - 0.5) * p.duree / 0.25), 1.3); if (a < 0.004) return; 
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, PH.l, PH.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pv.p); gl.uniform1f(pv.u.a, a); gl.bindVertexArray(PH.vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); };
PH.peindre = () => { const v = PH.vues[PH.vue]; if (v && v.rendre) { v.rendre(); PH.voile(PH.gl); } PH.dire('peint'); };
/* ---- doigts : la vue reçoit doigt(type, x, y, id) en points d'écran ; type = 'pose' | 'glisse' | 'leve' ; PH.doigts : les doigts posés ---- */
PH.doigts = new Map();
function brancher(c) { const env = (type) => (e) => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (type === 'pose') { try { c.setPointerCapture(e.pointerId); } catch (_) {} PH.doigts.set(e.pointerId, { x, y }); } else if (!PH.doigts.has(e.pointerId)) return; else if (type === 'leve') PH.doigts.delete(e.pointerId); else { const d = PH.doigts.get(e.pointerId); d.x = x; d.y = y; }
    const v = PH.vues[PH.vue]; if (v && v.doigt && !PH.passage) v.doigt(type, x, y, e.pointerId); e.preventDefault(); };
  c.addEventListener('pointerdown', env('pose')); c.addEventListener('pointermove', env('glisse')); c.addEventListener('pointerup', env('leve')); c.addEventListener('pointercancel', env('leve')); }
