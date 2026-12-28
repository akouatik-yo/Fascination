/* Le Temps des rouages — base : WebGL 2, matrices, tampons, images, doigts, boucle à pas fixe, annonces. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
RO.vues = RO.vues || {}; RO.t = 0; RO.pause = false;
/* ---- petites mathématiques ---- */
RO.borne = (x, a, b) => (x < a ? a : x > b ? b : x);
RO.lisse = (a, b, x) => { const t = RO.borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
RO.mel = (a, b, t) => a + (b - a) * t;
RO.angle = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; }; // écart ramené à [-π, π]
RO.graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
{ // bruit de valeur 2D lissé, même graine partout
  const P = new Float32Array(65536), r = RO.graine(77); for (let i = 0; i < 65536; i++) P[i] = r();
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = i & 255, b = (i + 1) & 255, c = (j & 255) << 8, d = ((j + 1) & 255) << 8;
    return (P[a + c] * (1 - u) + P[b + c] * u) * (1 - v) + (P[a + d] * (1 - u) + P[b + d] * u) * v; };
  RO.bruit = n2;
  RO.fbm = (x, y, o) => { let s = 0, a = 0.5, t = 0; for (let k = 0; k < (o || 4); k++) { s += a * n2(x, y); t += a; a *= 0.5; const q = x * 1.62 - y * 1.18 + 17.3; y = x * 1.18 + y * 1.62 + 5.1; x = q; } return s / t; };
}
/* Un bouton répond au doigt levé, sans attendre le « clic » du navigateur, qui se perd parfois après un tracé ou un fondu. */
RO.appui = (b, f) => { let pris = false, fait = 0;
  b.addEventListener('pointerdown', () => { pris = true; });
  b.addEventListener('pointercancel', () => { pris = false; });
  b.addEventListener('pointerup', (e) => { if (!pris) return; pris = false; const r = b.getBoundingClientRect(); if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return; fait = performance.now(); e.preventDefault(); f(b); });
  b.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); });
  b.addEventListener('click', () => { if (performance.now() - fait > 700) f(b); }); };
/* Matrices 4×4 en colonnes ; la sortie est toujours le premier argument, rien n'est alloué. */
RO.m4 = {
  neuf: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(o, a, b) { const t = RO.m4._t; for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) t[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; o.set(t); return o; },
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
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06), t = RO.m4._t;
    t[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; t[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; t[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; t[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    t[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; t[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; t[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; t[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    t[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; t[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; t[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; t[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    t[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; t[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; t[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; t[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    o.set(t); return o; },
  _t: new Float32Array(16)
};
/* ---- annonces ---- */
{ const ecoutes = {}; RO.ecouter = (nom, f) => { (ecoutes[nom] = ecoutes[nom] || []).push(f); return () => { ecoutes[nom] = ecoutes[nom].filter((g) => g !== f); }; };
  RO.dire = (nom, x) => { const l = ecoutes[nom]; if (l) for (let i = 0; i < l.length; i++) l[i](x); }; }
/* ---- images et WebGL ---- */
RO.image = (nom) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image ' + nom));
  i.src = (typeof window !== 'undefined' && window.RO_DONNEES && window.RO_DONNEES['images/' + nom]) || 'images/' + nom; });
/* lancer : compile sans attendre (plusieurs à la fois) ; la fonction rendue lit le résultat. programme : les deux d'un coup */
RO.programme = (gl, vs, fs, nom) => RO.lancer(gl, vs, fs, nom)();
RO.lancer = (gl, vs, fs, nom) => {
  const p = gl.createProgram(), ss = [];
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp samplerCubeShadow;precision highp sampler2DShadow;\n' + s); gl.compileShader(o); gl.attachShader(p, o); ss.push(o); }
  gl.linkProgram(p); return () => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((nom || '') + ' ' + gl.getProgramInfoLog(p) + ss.map((o) => gl.getShaderInfoLog(o) || '').join(' ')); ss.forEach((o) => gl.deleteShader(o));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  return { p, u }; };
};
/* un nuanceur rarement utile n'est compilé qu'à la première demande */
RO.paresseux = (P, nom, f) => Object.defineProperty(P, nom, { configurable: true, get() { const p = f(); Object.defineProperty(P, nom, { value: p, writable: true, configurable: true }); return p; } });
RO.texture = (gl, img, o) => { o = o || {}; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, o.srgb ? gl.SRGB8_ALROA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  if (RO.aniso) gl.texParameterf(gl.TEXTURE_2D, RO.aniso, 4); return t; };
/* Cible de rendu : { f, t, z, l, h } ; couleur RGBA16F par défaut ; prof = texture de profondeur ; ech = échantillons (rendu multiple, résolu par RO.resoudre) */
RO.cible = (gl, l, h, o) => { o = o || {}; const c = { l, h, f: gl.createFramebuffer() };
  c.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texStorage2D(gl.TEXTURE_2D, 1, o.format || gl.RGBA16F, l, h);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0);
  if (o.prof) { c.z = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, c.z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, l, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, c.z, 0); }
  if (o.profonde) { c.rz = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c.rz); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c.rz); }
  if (o.ech > 1) { c.fm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fm); c.rc = gl.createRenderbuffer(); c.rz = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, c.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, o.format || gl.RGBA16F, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c.rc);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c.rz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.ech, gl.DEPTH_COMPONENT24, l, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, c.rz); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return c; };
RO.resoudre = (gl, c) => { if (!c.fm) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.fm); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.f);
  gl.blitFramebuffer(0, 0, c.l, c.h, 0, 0, c.l, c.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (c.z) gl.blitFramebuffer(0, 0, c.l, c.h, 0, 0, c.l, c.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); };
RO.jeter = (gl, c) => { if (!c) return; gl.deleteFramebuffer(c.f); gl.deleteTexture(c.t); if (c.z) gl.deleteTexture(c.z); if (c.fm) { gl.deleteFramebuffer(c.fm); gl.deleteRenderbuffer(c.rc); } if (c.rz) gl.deleteRenderbuffer(c.rz); };
RO.VS_PLEIN = 'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}'; // triangle plein écran : drawArrays(TRIANGLES,0,3) avec RO.vaoVide
/* ---- démarrage, tailles, boucle ---- */
const attentes = []; RO.preparer = (f) => attentes.push(f); // f(gl) peut être asynchrone ; exécutées dans l'ordre des fichiers
RO.demarrer = async (toile, o) => { o = o || {}; RO.toile = toile;
  const gl = RO.gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.capture });
  if (!gl) throw new Error('WebGL 2 absent');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('couleurs étendues absentes'); gl.getExtension('OES_texture_float_linear');
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); RO.aniso = an ? an.TEXTURE_MAX_ANISOTROPY_EXT : 0;
  RO.vaoVide = gl.createVertexArray(); RO.finesse = o.finesse || RO.finesseDepart(); taille(); window.addEventListener('resize', taille);
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  for (const f of attentes) await f(gl);
  brancher(toile); RO.vue = RO.vue || Object.keys(RO.vues)[0]; if (RO.vue && RO.vues[RO.vue].entrer) RO.vues[RO.vue].entrer(null);
  RO.pret = true; RO.dire('pret'); if (!o.capture) requestAnimationFrame(tour); };
const taille = () => { const c = RO.toile, d = Math.min(window.devicePixelRatio || 1, 1.5); RO.dpr = d; RO.lp = c.clientWidth || innerWidth; RO.hp = c.clientHeight || innerHeight;
  const l = Math.max(2, Math.round(RO.lp * d)), h = Math.max(2, Math.round(RO.hp * d)); if (c.width !== l || c.height !== h) { c.width = l; c.height = h; } RO.l = l; RO.h = h; RO.dire('taille'); }
/* La finesse (0,42 à 0,85) est le rapport du calcul à l'écran ; la remontée temporelle (ro-temps.js) rend le reste. Elle est jugée AU TEMPS, toutes les 1,2 s. La beauté d'abord : 24 images par seconde suffisent.
   On ne descend que sous 23 (43 ms), d'un seul coup à la bonne valeur ; on remonte d'un petit cran dès que le coût prévu tient encore dans 40 ms ; une montée reperdue double l'attente. La valeur tenue est gardée pour la visite suivante. */
let avant = 0, reste = 0; const PAS = 1 / 60, J = { t: 0, n: 0, bon: 0, attente: 12, montee: -1e9, passe: 0 }, CLE = 'ro-finesse-5';
let tenues = {}; try { tenues = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (_) {} // une valeur par machine : elles ne coûtent pas la même chose
const retenir = () => { tenues[RO.vue] = +RO.finesse.toFixed(2); try { localStorage.setItem(CLE, JSON.stringify(tenues)); } catch (_) {} };
const tenue = (v) => { const f = tenues[v]; return f >= 0.4 && f <= 1 ? f : 0; };
RO.finesseDepart = () => tenue('horloge') || (navigator.maxTouchPoints > 0 ? 0.55 : 0.8);
RO.menager = () => { J.t = J.n = 0; J.passe = 0.6; }; // après un changement de vue ou de taille : la première demi-seconde ne compte pas
const juger = (dt) => { if (RO.fixe) return; if (J.passe > 0) { J.passe -= dt; return; } J.t += dt; J.n++; J.bon += dt; if (J.t < 1.2) return; const ms = J.t / J.n * 1000; J.t = J.n = 0; RO.ms = ms;
  const bas = RO.finesseMin || 0.5, haut = RO.finesseMax || 1; let f = RO.finesse; if (ms > 43 && f > bas + 0.001) { f = Math.max(bas, f * Math.max(0.7, Math.sqrt(40 / ms))); if (J.bon < 40 && performance.now() - J.montee < 40000) J.attente = Math.min(120, J.attente * 2); J.bon = 0; } else if (ms * ((f + 0.05) / f) ** 2 < 40.5 && f < haut - 0.001 && J.bon > J.attente) { f = Math.min(haut, f + 0.05); J.bon = 0; J.montee = performance.now(); } else return;
  RO.finesse = f; J.passe = 0.4; retenir(); RO.dire('taille'); };
const tour = (ms) => { requestAnimationFrame(tour); const brut = (ms - avant) / 1000, dt = Math.min(0.1, brut); avant = ms; if (RO.pause || document.hidden) return;
  if (RO.vue !== J.vue) { J.vue = RO.vue; if (!RO.fixe && tenue(RO.vue)) RO.finesse = tenue(RO.vue); J.bon = 0; RO.menager(); } if (brut < 0.5) juger(brut); else RO.menager();
  reste += dt; let k = 0; const a = performance.now(); while (reste >= PAS && k++ < 4) { reste -= PAS; RO.pas(PAS); } if (k >= 4) reste = 0; RO.peindre(); RO.js = performance.now() - a; }
/* Un pas : vues[nom].monde(dt, t) de toutes les vues si présent, puis vues[courante].pas(dt, t). */
RO.pas = (dt) => { RO.t += dt; for (const k in RO.vues) { const v = RO.vues[k]; if (v.monde) v.monde(dt, RO.t); } const v = RO.vues[RO.vue]; if (v && v.pas) v.pas(dt, RO.t); RO.dire('pas', dt); };
RO.peindre = () => { const v = RO.vues[RO.vue]; if (v && v.rendre) { v.rendre(); } RO.dire('peint'); };
/* ---- doigts : la vue reçoit doigt(type, x, y, id) en points d'écran ; type = 'pose' | 'glisse' | 'leve' ; RO.doigts : les doigts posés ---- */
RO.doigts = new Map();
const brancher = (c) => { const env = (type) => (e) => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (type === 'pose') { try { c.setPointerCapture(e.pointerId); } catch (_) {} RO.doigts.set(e.pointerId, { x, y }); } else if (!RO.doigts.has(e.pointerId)) return; else if (type === 'leve') RO.doigts.delete(e.pointerId); else { const d = RO.doigts.get(e.pointerId); d.x = x; d.y = y; }
    const v = RO.vues[RO.vue]; if (v && v.doigt) v.doigt(type, x, y, e.pointerId); e.preventDefault(); };
  c.addEventListener('pointerdown', env('pose')); c.addEventListener('pointermove', env('glisse')); c.addEventListener('pointerup', env('leve')); c.addEventListener('pointercancel', env('leve')); }
}
