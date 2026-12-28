/* Fracas · l'encre : les matériaux « BD en volume » et les formes rondes communes à tout le module.
   Un seul nuanceur pour tous les objets opaques : aplats en deux ou trois tons, hachures qui suivent la forme et gardent leur finesse
   à toute distance, reflets dessinés, métal rayé d'un horizon, lumière des feux, et tous les états (mouillé, brûlé, gelé, électrisé, collant…).
   Le canal alpha de l'image opaque porte un numéro de facette : le tirage final y lit les traits d'encre intérieurs.
   Script classique, dépend de THREE. Remplit FC.encre, FC.encrer, FC.geo, FC.U. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE;
if (!T) return;

/* ─── 1. trames : une image de seuils calculée (R hachures, V croisé, B points, A veines) et un bruit doux ─── */
function hasard(g) { let s = g >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* les tirages des modèles (teinte d'une planche, variante d'un masque) : on peut les relire, pour refaire le même modèle en plus léger */
const tirages = [];
FC.hasardRendu = (g) => { let s = g >>> 0; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.lire = () => s; f.poser = (v) => { s = v; }; tirages.push(f); return f; };
FC.graines = (v) => (v ? tirages.forEach((f, i) => { if (i < v.length) f.poser(v[i]); }) : tirages.map((f) => f.lire()));
function texDonnees(d, n, mip) {
  const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!mip; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function trames() {
  const N = 512, d = new Uint8Array(N * N * 4), h = hasard(7), P = 6.283185307;
  const rang = 32, ph = [], br = []; for (let i = 0; i < rang; i++) { ph.push(h() * P, h() * P); br.push(h() * P, 1 + Math.floor(h() * 3), h()); }
  const veine = 26, vy = [], va = []; for (let i = 0; i < veine; i++) { vy.push((i + 0.15 + h() * 0.7) / veine); va.push([h() * P, h() * P, 0.004 + h() * 0.010, 1 + Math.floor(h() * 2), h()]); }
  const noeuds = [[0.23, 0.3, 0.05], [0.71, 0.76, 0.04]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, o = (y * N + x) * 4;
    // hachures : traits presque parallèles, un sur deux arrive plus tard, qui se lèvent par endroits
    const onde = Math.sin(u * P + 1.3) * 0.08 + Math.sin(u * P * 3 + v * P) * 0.03;
    let yy = v * rang + onde; let k = Math.floor(yy); let f = yy - k; k = ((k % rang) + rang) % rang;
    const leve = Math.max(0, Math.sin(u * P * br[k * 3 + 1] + br[k * 3]) - 0.35) * 0.55;
    const ds = Math.abs(f - 0.5 - 0.08 * Math.sin(u * P * 4 + ph[k * 2])) * 2;
    let s = (k & 1 ? 0.42 : 0.12) + ds * 0.62 + leve;
    d[o] = Math.min(255, Math.max(0, s * 235));
    // croisé : seconde nappe, plus maigre
    yy = v * rang + 0.18 * Math.sin(u * P * 2 + 2); k = Math.floor(yy); f = yy - k; k = ((k % rang) + rang) % rang;
    d[o + 1] = Math.min(255, (0.2 + Math.abs(f - 0.5) * 1.5 + Math.max(0, Math.sin(u * P * 2 + ph[k * 2 + 1])) * 0.35) * 220);
    // points de trame, en quinconce
    const gx = u * 24, gy = v * 24, a = (gx + gy), b = (gx - gy), da = a - Math.round(a), db = b - Math.round(b);
    d[o + 2] = Math.min(255, Math.sqrt(da * da + db * db) * 1.42 * 255);
    // veines du bois : lignes longues qui contournent deux nœuds
    let vv = v; for (const n of noeuds) { let dx = u - n[0], dy = v - n[1]; dx -= Math.round(dx); dy -= Math.round(dy); const q = Math.exp(-(dx * dx / 0.012 + dy * dy / 0.0035)); vv += dy > 0 ? -q * 0.028 : q * 0.028; }
    let m = 1; for (let i = 0; i < veine; i++) { const w = va[i]; let dy = vv - vy[i] - w[2] * Math.sin(u * P * w[3] + w[0]); dy -= Math.round(dy); const ep = 0.0016 + 0.0026 * Math.max(0, Math.sin(u * P + w[1])) * w[4]; m = Math.min(m, Math.abs(dy) / (ep * 3.2)); }
    for (const n of noeuds) { let dx = u - n[0], dy = v - n[1]; dx -= Math.round(dx); dy -= Math.round(dy); const r = Math.sqrt(dx * dx * 0.5 + dy * dy * 3) / n[2]; if (r < 1) m = Math.min(m, Math.abs(((r * 2.6) % 1) - 0.5) * 3); }
    d[o + 3] = Math.min(255, m * 255);
  }
  return texDonnees(d, N, true);
}
function bruit() {
  const N = 256, d = new Uint8Array(N * N * 4), h = hasard(21);
  for (let c = 0; c < 4; c++) {
    const somme = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let g = [4, 8, 5, 16][c], i = 0; i < (c === 3 ? 3 : 4); i++, g *= 2) {
      const t = new Float32Array(g * g); for (let q = 0; q < g * g; q++) t[q] = h();
      for (let y = 0; y < N; y++) { const fy = y / N * g, iy = fy | 0; let ty = fy - iy; ty = ty * ty * (3 - 2 * ty); const a = iy * g, b = ((iy + 1) % g) * g;
        for (let x = 0; x < N; x++) { const fx = x / N * g, ix = fx | 0; let tx = fx - ix; tx = tx * tx * (3 - 2 * tx); const jx = (ix + 1) % g; somme[y * N + x] += amp * ((t[a + ix] * (1 - tx) + t[a + jx] * tx) * (1 - ty) + (t[b + ix] * (1 - tx) + t[b + jx] * tx) * ty); } }
      tot += amp; amp *= 0.5;
    }
    for (let q = 0; q < N * N; q++) d[q * 4 + c] = Math.max(0, Math.min(255, ((somme[q] / tot - 0.5) * 1.7 + 0.5) * 255));
  }
  return texDonnees(d, N, true);
}

/* ─── 2. uniformes communs (même objet pour tous les matériaux) ─── */
const vide = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); vide.needsUpdate = true;
const U = FC.U = {
  uT: { value: 0 }, uTrame: { value: null }, uBruit: { value: null },
  uLeger: { value: 0 }, uFin: { value: 0 }, uSol: { value: new T.Vector3(-0.42, 0.78, 0.48).normalize() }, uSolC: { value: new T.Color(1.06, 1.0, 0.92) },
  uCiel: { value: new T.Color(0.62, 0.60, 0.80) }, uSolA: { value: new T.Color(0.40, 0.30, 0.36) },
  uCam: { value: new T.Vector3() }, uRes: { value: new T.Vector2(1280, 800) }, uPx: { value: 1 },
  uOmb: { value: vide }, uOmbM: { value: new T.Matrix4() }, uOmbOn: { value: 0 },
  uLp: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, -50, 0, 0)) }, uLc: { value: [0, 1, 2, 3].map(() => new T.Color(0, 0, 0)) },
  uEncre: { value: new T.Color(0.045, 0.025, 0.06) }, uFroid: { value: 0 },
};
/* ─── diagnostic sur l'appareil (adresse terminée par ?diag ou #diag) ───
   de gros boutons coupent une chose à la fois ; celui qui fait cesser un défaut d'affichage le désigne. Sans « diag » dans l'adresse, rien n'est créé. */
FC.diag = {};
FC.ouvrirDiag = function () {
  const d = document, r = d.createElement('div'), D = FC.diag; r.id = 'fc-diag'; r.style.cssText = 'position:fixed;left:50%;top:26px;translate:-50% 0;z-index:99999;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:86vw;pointer-events:none;font:700 15px system-ui';
  const garde = { omb: null }, bouton = (nom, faire) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = nom; b.style.cssText = 'pointer-events:auto;min-height:48px;padding:6px 14px;border-radius:12px;border:2px solid #111;background:#fff;color:#111;font:inherit;opacity:.92'; b.onclick = (e) => { e.stopPropagation(); const v = faire(); b.style.background = v ? '#ffcf3a' : '#fff'; }; r.append(b); return b; };
  for (const [nom, k] of [['Ombres figées', 'fige'], ['Sans contours', 'traits'], ['Sans lueurs', 'lueurs'], ['Sans poussière', 'fumee'], ['Sans lissage', 'lisse'], ['Points simples', 'points']]) { if (k === 'fumee' && !R.BF || k === 'lueurs' && R.BF) continue; bouton(nom, () => { D[k] = !D[k]; if (k === 'points') D.neuf = 1; return D[k]; }); }
  bouton('Sans ombres', () => { if (garde.omb) { U.uOmb.value = garde.omb; garde.omb = null; return false; } garde.omb = U.uOmb.value; U.uOmb.value = vide; return true; });
  const p = d.createElement('button'); p.type = 'button'; p.textContent = 'Replier'; p.style.cssText = 'pointer-events:auto;min-height:48px;padding:6px 14px;border-radius:12px;border:2px solid #111;background:#333;color:#fff;font:inherit'; p.onclick = (e) => { e.stopPropagation(); const v = r.dataset.plie = r.dataset.plie ? '' : '1'; for (const b of r.children) if (b !== p) b.style.display = v ? 'none' : ''; p.textContent = v ? 'Essais' : 'Replier'; }; r.append(p); d.body.append(r); return r;
};
if (typeof document !== 'undefined' && (R.VOYAGES_DIAG || /[?#&]diag\b/.test(location.search + location.hash))) addEventListener('load', FC.ouvrirDiag);
FC.preparerEncre = function () { if (!U.uTrame.value) { U.uTrame.value = trames(); U.uBruit.value = bruit(); } };

/* ─── 3. GLSL commun ─── */
const GL = FC.GLSL = {};
GL.commun = `
uniform float uT, uPx; uniform sampler2D uTrame, uBruit; uniform float uLeger; uniform vec3 uSol, uSolC, uCiel, uSolA, uCam, uEncre; uniform vec2 uRes;
uniform sampler2D uOmb; uniform mat4 uOmbM; uniform float uOmbOn; uniform vec4 uLp[4]; uniform vec3 uLc[4];
float trait(float seuil, float noir, float mou){ return 1.0 - smoothstep(noir - mou, noir + mou, seuil); }
/* hachures à densité d'écran constante : deux octaves voisines fondues */
vec2 hachures(vec2 h){
  float g = max(length(vec2(dFdx(h.y), dFdy(h.y))), 1e-5);
  float o = log2(g * 32.0 * 6.0 * uPx); float e = floor(o), f = smoothstep(0.35, 0.65, o - e); float s = exp2(-e);
  vec2 a = h * s; vec2 dx = dFdx(h) * s, dy = dFdy(h) * s;
  /* sept fois sur dix une seule octave compte : l'autre n'est pas lue */
  vec2 A = vec2(0.0), B = vec2(0.0);
  if (f < 1.0) A = vec2(textureGrad(uTrame, a, dx, dy).r, textureGrad(uTrame, mat2(0.5, 0.866, -0.866, 0.5) * a, dx, dy).g);
  a *= 0.5; dx *= 0.5; dy *= 0.5;
  if (f > 0.0) B = vec2(textureGrad(uTrame, a, dx, dy).r, textureGrad(uTrame, mat2(0.5, 0.866, -0.866, 0.5) * a, dx, dy).g);
  return mix(A, B, f);
}
float ombrePortee(vec3 p, vec3 n, float dec){
  if (uOmbOn < 0.5) return 1.0;
  vec4 q = uOmbM * vec4(p + n * 0.035, 1.0); vec3 s = q.xyz / q.w * 0.5 + 0.5;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  vec2 t = vec2(1.0 / float(textureSize(uOmb, 0).x)); s.xy += dec * t * 2.0; float z = s.z - 0.0012, r = 0.0;
  vec2 b = fract(s.xy / t - 0.5), c = (floor(s.xy / t - 0.5) + 0.5) * t;
  vec4 k = vec4(texture2D(uOmb, c).r, texture2D(uOmb, c + vec2(t.x, 0.0)).r, texture2D(uOmb, c + vec2(0.0, t.y)).r, texture2D(uOmb, c + t).r);
  k = step(vec4(z), k); r = mix(mix(k.x, k.y, b.x), mix(k.z, k.w, b.x), b.y);
  return smoothstep(0.25, 0.75, r);
}
/* lumière des feux, des arcs, des lampes : par paliers dont le bord est haché */
vec3 lueurs(vec3 p, vec3 n, float h){
  vec3 s = vec3(0.0);
  for (int i = 0; i < 4; i++) { if (uLp[i].w <= 0.0) continue; if (uLeger > 0.5 && i > 2) break; vec3 d = uLp[i].xyz - p; float r2 = dot(d, d); float a = uLp[i].w / (1.0 + r2 * 0.9);
    a *= max(0.0, dot(n, d) / sqrt(r2 + 0.02) * 0.72 + 0.28); float q = a * 3.2 + (h - 0.5) * 0.06; s += uLc[i] * (floor(q) + smoothstep(0.0, 0.22, fract(q))) / 3.2 * step(0.0, q); }
  return s;
}`;
GL.bruit3 = `float br3(vec3 p){ return texture2D(uBruit, p.xy * 0.21 + p.z * vec2(0.13, 0.17)).r * 0.5 + texture2D(uBruit, p.zy * 0.23 + p.x * vec2(0.11, -0.19)).r * 0.5; }`;
/* déformations : carton qui s'affaisse, gelée qui tremble ; commun au dessin, au contour et à l'ombre */
GL.deforme = `
uniform vec4 uE1, uE2, uE3, uE4; uniform vec3 uDem;
vec3 deforme(vec3 p){
  float a = uE2.y; if (a > 0.003) { vec3 d = max(uDem, vec3(0.02)), q = p / d; float s = uE2.z * 6.28, h = clamp(q.y * 0.5 + 0.5, 0.0, 1.0), L = uE4.y - 1.0, m = smoothstep(0.0, 0.5, a);
    /* plis francs en accordéon (une onde triangulaire par paroi), gondole molle, dévers vers l'avant ; les coins du haut bâillent */
    float env = sin(h * 3.1416), tx = abs(fract(h * 1.55 + 0.20 + 0.13 * sin(s + q.z * 1.3)) - 0.5) * 4.0 - 1.0, tz = abs(fract(h * 1.45 + 0.62 + 0.11 * sin(s * 1.7 + q.x * 1.6)) - 0.5) * 4.0 - 1.0, bx = abs(q.x) * sign(q.x), bz = abs(q.z) * sign(q.z);
    p.x += d.x * (a * (0.20 * tx * env * bx + 0.05 * sin(q.z * 4.0 + h * 5.0 + s) * bx * env + 0.20 * h * h * sin(s * 1.7)) + L * q.x * (0.35 + 0.8 * env));
    p.z += d.z * (a * (0.24 * tz * env * bz + 0.06 * sin(q.x * 4.6 + h * 4.0 + s) * bz * env + 0.16 * h * h) + L * q.z * (0.35 + 0.8 * env));
    float haut = smoothstep(0.80, 1.0, h), coin = pow(abs(q.x), 3.0) * (0.4 + 0.6 * abs(q.z)), k = uE4.x * (1.0 + a * h * (0.22 * sin(s + q.x * 1.6 + q.z * 1.1) + 0.16 * q.x * q.z * sin(s * 3.1) - 0.34 * (1.0 - q.x * q.x) * (1.0 - q.z * q.z) * haut));
    p.y = -d.y + max(0.004, (p.y + d.y) * max(k, 0.05)) + d.y * a * haut * 0.30 * coin * (0.6 + 0.4 * sin(s * 2.0 + sign(q.x) * 1.3)); p.x += d.x * a * haut * coin * 0.16 * sign(q.x); p.y += d.y * m * 0.035 * sin(q.x * 6.0 + s) * h * (1.0 - haut); }
  if (uE4.w > 0.001) { p.x += uE4.w * 0.05 * sin(p.y * 9.0 + uE4.z * 34.0); p.y += uE4.w * 0.04 * sin(p.x * 8.0 + uE4.z * 29.0); }
  return p;
}`;

/* un modèle entier en un seul appel : chaque sommet connaît sa pièce mobile (aP), dont la matrice vient dans un tableau ; la dernière ligne
   d'une matrice est toujours (0, 0, 0, 1) : on y loge l'épaisseur du trait et l'effacement des traits intérieurs de cette pièce */
const NP = 24;
GL.pivots = `attribute float aP; uniform mat4 uPiv[${NP}]; uniform float uUni;
mat4 poser(inout vec3 ex){ if (uUni < 0.5) return modelMatrix; mat4 m = uPiv[int(aP + 0.5)]; ex = vec3(m[0].w, m[1].w, m[2].w); m[0].w = 0.0; m[1].w = 0.0; m[2].w = 0.0; return m; }
`;
/* pièces en foule : l'état de chacune (mouillée, en feu, gelée…) voyage avec elle, au lieu d'imposer un appel par pièce qui brûle */
const ETAT_S = `
#ifdef FOULE
attribute vec4 iE1, iE3; attribute float iGr; flat varying vec4 vE1, vE2, vE3;
#endif
`, ETAT_F = `
#ifdef FOULE
flat varying vec4 vE1, vE2, vE3;
#define uE1 vE1
#define uE2 vE2
#define uE3 vE3
#else
uniform vec4 uE1, uE2, uE3;
#endif
`;
const VERT = `${ETAT_S}
attribute vec4 aC, aM; attribute vec2 aH; uniform vec4 uC, uM; uniform float uAttr;
varying vec4 vC, vM; varying vec2 vH; varying vec3 vP, vN, vL, vQ;
${GL.deforme}${GL.pivots}
void main(){
  vec3 ex = vec3(1.0, uE2.w, 0.0); float gr = uE2.z;
  #ifdef FOULE
  vE1 = iE1; vE2 = vec4(iE3.w, 0.0, iGr, uE2.w); vE3 = vec4(iE3.xyz, 0.0); gr = iGr;
  #endif
  vC = mix(uC, aC, uAttr); vM = mix(uM, aM, uAttr); vH = aH; vL = position; vQ = position / max(uDem, vec3(0.02));
  if (uAttr < 0.5) { vec3 n = abs(normal); vH = n.y > max(n.x, n.z) ? position.xz : n.x > n.z ? position.zy : position.xy; }
  #ifdef USE_INSTANCING
  mat4 MM = modelMatrix * instanceMatrix;
#else
  mat4 MM = poser(ex);
#endif
  vM.w = mix(vM.w, 0.12 + 0.8 * fract(gr * 7.3), min(1.0, ex.y * 1.05)); /* tout petit à l'écran : un seul numéro de facette, plus de trait intérieur */
  vec4 p = MM * vec4(deforme(position), 1.0); vP = p.xyz; vN = mat3(MM) * normal;
  gl_Position = projectionMatrix * (viewMatrix * p);
}`;
/* matières (aM.x) : 0 lisse peint, 1 bois, 2 carton, 3 métal, 4 pierre, 5 tissu, 6 plume/poil, 7 peau, 8 écaille, 9 terre cuite, 10 lumineux */
const FRAG = `
varying vec4 vC, vM; varying vec2 vH; varying vec3 vP, vN, vL, vQ; uniform vec3 uTeinte;${ETAT_F}
${GL.commun}${GL.bruit3}
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  if (uE2.y > 0.02) { vec3 g = normalize(cross(dFdx(vP), dFdy(vP))); N = normalize(mix(N, g, min(1.0, uE2.y * 4.0) * 0.8)); }
  vec3 V = normalize(uCam - vP), base = vC.rgb * uTeinte; float mat = floor(vM.x + 0.5), gloss = vM.y, metal = vM.z, id = vM.w;
  float mouille = uE1.x, feu = uE1.y, gele = uE1.z, charge = uE1.w, colle = uE2.x, huile = uE3.x, temp = uE3.y, brule = uE3.z;
  vec2 H2 = hachures(vH); float h = H2.x, encre = 0.0; float sale = br3(vL * 3.0 + vH.xyx), gros = texture2D(uBruit, vH * 0.6).g;
  /* le grain de chaque matière */
  if (mat < 0.5) base *= 0.96 + 0.08 * gros;
  else if (mat < 1.5) { vec4 w = texture2D(uTrame, vH * vec2(0.55, 1.1)); encre = trait(w.a, 0.30, 0.22) * 0.62; base *= 0.86 + 0.26 * gros; base = mix(base, base * vec3(1.12, 1.0, 0.82), smoothstep(0.5, 0.7, sale)); }
  else if (mat < 2.5) { base *= 0.93 + 0.14 * gros; base *= 1.0 - 0.10 * smoothstep(0.62, 0.70, sale); base *= 0.965 + 0.07 * texture2D(uBruit, vH * vec2(0.35, 7.0)).r; }
  else if (mat < 3.5) { base *= 0.93 + 0.12 * gros; float ray = texture2D(uTrame, vH * 0.8 + sale * 0.05).a; encre = trait(ray, 0.10, 0.08) * 0.22 * step(0.55, sale); }
  else if (mat < 4.5) { base *= 0.80 + 0.36 * sale; vec4 w = texture2D(uTrame, vH * 1.2); encre = trait(w.b, 0.20 * smoothstep(0.45, 0.8, sale), 0.12) * 0.7 + trait(texture2D(uBruit, vH * 0.9).b * 1.0, 0.255, 0.012) * 0.0; }
  else if (mat < 5.5) { base *= 0.92 + 0.14 * gros; encre = trait(h, 0.13, 0.1) * 0.35; }
  else if (mat < 6.5) { base *= 0.86 + 0.26 * gros; encre = trait(texture2D(uTrame, vH * vec2(1.0, 2.0)).a, 0.34, 0.2) * 0.7; }
  else if (mat < 8.5 && mat > 7.5) { vec2 e = vH * 13.0; e.x += 0.5 * mod(floor(e.y), 2.0); vec2 f = fract(e) - vec2(0.5, 0.0); float r = length(f * vec2(1.0, 0.9)); encre = smoothstep(0.42, 0.5, r) * (1.0 - smoothstep(0.52, 0.62, r)) * 0.75; base *= 0.92 + 0.2 * (1.0 - r); }
  /* états qui changent la surface */
  float eau = 0.0;
  if (mouille > 0.01) { float bord = smoothstep(0.0, 0.25, mouille * 1.25 - (0.55 - 0.45 * vQ.y) * 0.45 + (sale - 0.5) * 0.35); eau = bord * min(1.0, mouille * 1.6); float aur = bord * (1.0 - smoothstep(0.25, 0.75, bord)) * 1.6; base *= mix(vec3(1.0), mat > 1.5 && mat < 2.5 ? vec3(0.50, 0.44, 0.44) : vec3(0.60, 0.60, 0.68), eau * 0.95); base *= 1.0 - 0.35 * aur; gloss = mix(gloss, mat > 1.5 && mat < 2.5 ? 0.34 : 0.95, eau * 0.8); encre *= 1.0 + eau * 0.6; }
  if (huile > 0.01) { float so = br3(vL * 0.8), k = smoothstep(0.30, 0.42, so + huile * 0.7 - 0.35) * min(1.0, huile * 1.5); vec3 ir = 0.5 + 0.5 * cos(6.28 * (dot(N, V) * 1.1 + so * 0.8 + vec3(0.0, 0.33, 0.67))); base = mix(base, mix(vec3(0.10, 0.08, 0.12), ir, 0.20), k * 0.85); gloss = max(gloss, k); }
  float char_ = clamp(max(brule, feu * 0.75), 0.0, 1.0); vec3 braise = vec3(0.0);
  if (char_ > 0.01) { float k = smoothstep(0.0, 0.3, char_ * 1.35 - sale * 0.9 + max(0.0, -vQ.y) * 0.15); base = mix(base, vec3(0.10, 0.065, 0.06), k * 0.92); gloss *= 1.0 - k; float f = abs(texture2D(uBruit, vH * 1.6 + vec2(0.0, uT * 0.015)).b - 0.5); braise = mix(vec3(1.0, 0.30, 0.04), vec3(1.0, 0.85, 0.3), smoothstep(0.02, 0.0, f)) * smoothstep(0.055, 0.03, f) * k * min(1.0, feu * 2.0 + 0.0) * (0.7 + 0.3 * sin(uT * 5.0 + sale * 30.0)); }
  /* lumière */
  float dec = (h - 0.5), nl = dot(N, uSol), om = ombrePortee(vP, N, dec);
  float jour = smoothstep(-0.03, 0.09, nl + dec * 0.16) * om, plein = smoothstep(0.62, 0.72, nl + dec * 0.22) * om;
  vec3 amb = mix(uSolA, uCiel, N.y * 0.5 + 0.5), lu = lueurs(vP, N, h), lum = amb * (0.86 + 0.14 * sale) + uSolC * (jour * 0.52 + plein * 0.16) + lu;
  float clair = clamp(dot(lum, vec3(0.36, 0.42, 0.22)), 0.0, 1.3);
  vec3 col = base * lum; col = mix(col, col * col * 1.12 + col * 0.10, 0.30);
  if (metal > 0.01) { vec3 r = reflect(-V, N); float y = r.y + dec * 0.10 + (gros - 0.5) * 0.1; vec3 m = base * mix(vec3(0.62, 0.56, 0.60), vec3(1.10, 1.07, 1.04), smoothstep(0.16, 0.24, y)); m = mix(m, base * vec3(0.30, 0.24, 0.30), smoothstep(-0.16, -0.10, y) * (1.0 - smoothstep(0.08, 0.16, y)) * 0.85); m = mix(m, vec3(1.0, 0.98, 0.92), smoothstep(0.62, 0.68, y) * (1.0 - smoothstep(0.80, 0.86, y)) * 0.75);
    m += base * lu * 1.1; col = mix(col, m * (0.62 + 0.46 * jour), metal); }
  /* encre des ombres : hachures simples, puis croisées, puis noir */
  float nuit = 1.0 - clamp(clair * 0.92 + 0.10 * nl, 0.0, 1.0); nuit = max(nuit, 0.0);
  float hach = trait(h, nuit * 1.10 - 0.20, 0.10) * 0.74; hach = max(hach, trait(H2.y, nuit * 1.1 - 0.42, 0.12) * 0.72);
  encre = max(encre * (0.65 + 0.5 * nuit), hach * (1.0 - vC.a));
  col = mix(col, uEncre + base * 0.10, clamp(encre, 0.0, 0.92));
  /* givre */
  if (gele > 0.01) { float cr = texture2D(uBruit, vH * 1.1).b, k = smoothstep(0.0, 0.18, gele * 1.4 - sale * 0.7 - 0.15 + N.y * 0.2 * gele); vec3 glace = mix(vec3(0.40, 0.74, 0.96), vec3(0.93, 0.99, 1.0), smoothstep(0.35, 0.75, nl * 0.5 + 0.5 + (cr - 0.5) * 0.5)); glace *= 0.72 + 0.34 * jour + lu * 0.3; float nerv = smoothstep(0.035, 0.0, abs(fract(cr * 7.0) - 0.5) * 0.35); glace = mix(glace, vec3(1.0), nerv * 0.8); col = mix(col, glace, k * (0.82 - 0.25 * smoothstep(0.7, 0.4, gele))); gloss = max(gloss, k * 0.9); float et = step(0.985, texture2D(uBruit, floor(vH * 40.0) / 40.0 * 3.7).a) ; col += et * k * (0.5 + 0.5 * sin(uT * 3.0 + vH.x * 90.0)); }
  if (temp > 0.01) col = mix(col, mix(vec3(0.95, 0.16, 0.03), vec3(1.0, 0.86, 0.35), smoothstep(0.5, 1.0, temp)) * (0.75 + 0.4 * dot(N, V)), temp * 0.85);
  /* colle : une nappe qui dégouline depuis le haut */
  if (colle > 0.01) { float g = vQ.y + 0.45 * sin(vH.x * 21.0 + uE2.z * 9.0) * 0.6 + (sale - 0.5) * 0.5, l = 1.1 - colle * 2.0, k = smoothstep(l, l + 0.05, g), b = k * (1.0 - smoothstep(l + 0.05, l + 0.14, g)); vec3 v = mix(vec3(0.46, 0.78, 0.10), vec3(0.72, 0.95, 0.22), jour); col = mix(col, v, k); col = mix(col, uEncre, b * 0.9); gloss = mix(gloss, 1.0, k); }
  /* reflets dessinés : éclat du soleil au bord peigné, fenêtre courbe, liseré */
  vec3 Hh = normalize(uSol + V); float nh = max(dot(N, Hh), 0.0), sp = pow(nh, mix(10.0, 70.0, gloss));
  float ecl = smoothstep(0.52, 0.60, sp + dec * 0.42) * gloss * mix(0.35, 1.0, om); float liser = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
  col = mix(col, vec3(1.0, 0.99, 0.95), clamp(ecl * 0.92, 0.0, 1.0));
  if (gloss > 0.3) { vec3 r = reflect(-V, N); float b = smoothstep(0.50, 0.56, r.y + dec * 0.12) * (1.0 - smoothstep(0.66, 0.72, r.y + dec * 0.12)) * smoothstep(-0.7, -0.5, r.x) * (1.0 - smoothstep(-0.05, 0.1, r.x)); col = mix(col, vec3(1.0), b * gloss * 0.38); }
  col += base * smoothstep(0.35, 0.6, liser + dec * 0.2) * (uCiel * 0.35 + lu * 0.9) * (0.4 + gloss);
  if (eau > 0.01) { float go = texture2D(uBruit, vec2((vL.x + vL.z) * 2.4, vL.y * 0.42 + uT * 0.05)).a, k = smoothstep(0.77, 0.80, go) * eau * (1.0 - abs(N.y)); col = mix(col, vec3(0.70, 0.90, 1.0), k * 0.42); col = mix(col, uEncre, smoothstep(0.75, 0.77, go) * (1.0 - smoothstep(0.77, 0.79, go)) * eau * 0.4 * (1.0 - abs(N.y))); }
  if (charge > 0.01) { float a = abs(texture2D(uBruit, vH * 1.3 + vec2(floor(uT * 5.0) * 0.37, floor(uT * 5.0) * 0.61)).b - 0.5), f = smoothstep(0.022, 0.006, a); col += vec3(0.15, 0.45, 1.0) * (liser * 1.6 + smoothstep(0.08, 0.0, a) * 0.6) * charge + vec3(0.85, 0.97, 1.0) * f * charge; }
  col = mix(col, vC.rgb * uTeinte * 1.08, vC.a); col += braise;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), id);
}`;
const VERT_TRAIT = `${ETAT_S}
attribute vec3 aN; attribute vec4 aM; uniform vec2 uRes; uniform float uPx, uGras, uAttr, uGraine, uFin; uniform vec3 uSol; uniform sampler2D uBruit; varying float vG;
${GL.deforme}${GL.pivots}
void main(){
  #ifdef FOULE
  vE1 = iE1; vE2 = vec4(0.0); vE3 = vec4(0.0);
  #endif
  vec3 ex = vec3(1.0, 0.0, 0.0);
  #ifdef USE_INSTANCING
  mat4 MM = modelMatrix * instanceMatrix;
#else
  mat4 MM = poser(ex);
#endif
  vec3 q = position; vec4 p = projectionMatrix * (viewMatrix * (MM * vec4(deforme(q), 1.0)));
  vec3 a = uAttr > 0.5 ? aN : normal; vec3 n = mat3(MM) * a; vec2 d = (projectionMatrix * (viewMatrix * vec4(n, 0.0))).xy; d.x *= uRes.x / uRes.y; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);
  /* un trait vivant : la plume appuie du côté de l'ombre, et respire le long du contour */
  float plume = 0.70 + 0.55 * textureLod(uBruit, q.xy * 0.9 + q.z * 0.7 + uGraine, 0.0).r; float ombre = 0.80 + 0.45 * smoothstep(0.2, -0.7, dot(normalize(n), uSol));
  float w = uGras * ex.x * plume * ombre * uPx * clamp(9.0 / p.w, 0.45, 1.15); w = max(w, uFin); /* sans échantillons multiples, un trait plus fin qu'un point se hacherait */
  p.xy += d * w * 2.0 / uRes * p.w; p.z += 0.0006 * p.w; vG = 1.0; gl_Position = p;
}`;
const FRAG_TRAIT = `uniform vec3 uEncre; ${ETAT_F} varying float vG; void main(){ gl_FragColor = vec4(mix(uEncre, vec3(0.05, 0.10, 0.28), uE1.z * 0.8 + uE1.w * 0.6), 0.02); }`;
const VERT_OMB = `${GL.deforme}${GL.pivots} void main(){
#ifdef USE_INSTANCING
  gl_Position = projectionMatrix * (modelViewMatrix * (instanceMatrix * vec4(deforme(position), 1.0)));
#else
  vec3 ex = vec3(0.0); gl_Position = projectionMatrix * (viewMatrix * (poser(ex) * vec4(deforme(position), 1.0)));
#endif
}`;

/* ─── 4. matériaux ─── */
const communs = ['uLeger', 'uT', 'uTrame', 'uBruit', 'uSol', 'uSolC', 'uCiel', 'uSolA', 'uCam', 'uRes', 'uPx', 'uOmb', 'uOmbM', 'uOmbOn', 'uLp', 'uLc', 'uEncre'];
FC.uniformes = function (plus) { const u = {}; for (const c of communs) u[c] = U[c]; return Object.assign(u, plus || {}); };
const SEUL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const etats = () => ({ uE1: { value: new T.Vector4() }, uE2: { value: new T.Vector4() }, uE3: { value: new T.Vector4() }, uE4: { value: new T.Vector4(1, 1, 0, 0) }, uDem: { value: new T.Vector3(1, 1, 1) }, uUni: { value: 0 }, uPiv: { value: SEUL } });
const MATIERES = { lisse: 0, bois: 1, carton: 2, metal: 3, pierre: 4, tissu: 5, poil: 6, plume: 6, peau: 7, ecaille: 8, terre: 9, lumineux: 10, papier: 2, caoutchouc: 0, plastique: 0, laiton: 3, cuivre: 3 };
const TEINTES = { rouge: '#d8202c', bleu: '#4f86a6', laiton: '#e9b53c', cuivre: '#e08050', acier: '#9fb0bf', noir: '#25222c', bois: '#b5713a', boisSombre: '#7c4a2c', carton: '#d09a5e', creme: '#fff0cf', jaune: '#ffc91f', blanc: '#fbf7ee' };
FC.teintes = TEINTES;
const cache = new Map();
/* FC.encre({ couleur, matiere, brillance 0..1, metal 0..1, lumineux 0..1, deuxFaces }) → matériau partagé */
FC.encre = function (o) {
  if (typeof o === 'string') o = { couleur: o }; o = o || {};
  const m = typeof o.matiere === 'number' ? o.matiere : MATIERES[o.matiere] || 0, met = o.metal != null ? o.metal : m === 3 ? 1 : 0, br = o.brillance != null ? o.brillance : m === 3 ? 0.8 : m === 0 ? 0.6 : 0.08, lu = o.lumineux != null ? o.lumineux : m === 10 ? 1 : 0;
  const coul = new T.Color(); coul.set(TEINTES[o.couleur] || o.couleur || '#cccccc'); coul.convertLinearToSRGB();
  const cle = [coul.r.toFixed(3), coul.g.toFixed(3), coul.b.toFixed(3), m, br, met, lu, o.deuxFaces ? 1 : 0].join();
  if (cache.has(cle)) return cache.get(cle);
  const r = new T.ShaderMaterial({ uniforms: FC.uniformes(Object.assign(etats(), { uC: { value: new T.Vector4(coul.r, coul.g, coul.b, lu) }, uM: { value: new T.Vector4(m, br, met, ((cache.size * 0.618) % 1) * 0.9 + 0.08) }, uAttr: { value: 0 }, uTeinte: { value: new T.Color(1, 1, 1) } })), vertexShader: VERT, fragmentShader: FRAG, side: o.deuxFaces ? T.DoubleSide : T.FrontSide });
  r.userData.encre = { c: [coul.r, coul.g, coul.b, lu], m: [m, br, met] }; r.toneMapped = false; cache.set(cle, r); return r;
};
let uber = null, uber2 = null, traitM = null, ombM = null;
function materiau(deux) { if (!uber) { const f = (s) => { const r = new T.ShaderMaterial({ uniforms: FC.uniformes(Object.assign(etats(), { uC: { value: new T.Vector4() }, uM: { value: new T.Vector4() }, uAttr: { value: 1 }, uTeinte: { value: new T.Color(1, 1, 1) } })), vertexShader: VERT, fragmentShader: FRAG, side: s }); r.toneMapped = false; return r; }; uber = f(T.FrontSide); uber2 = f(T.DoubleSide); } return deux ? uber2 : uber; }
function materiauTrait() { if (!traitM) { traitM = new T.ShaderMaterial({ uniforms: FC.uniformes(Object.assign(etats(), { uGras: { value: 1.45 }, uAttr: { value: 1 }, uGraine: { value: 0 }, uFin: U.uFin })), vertexShader: VERT_TRAIT, fragmentShader: FRAG_TRAIT, side: T.BackSide }); traitM.toneMapped = false; } return traitM; }
FC.materiauOmbre = function () { if (!ombM) ombM = new T.ShaderMaterial({ uniforms: etats(), vertexShader: VERT_OMB, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: T.DoubleSide }); return ombM; };
/* le même matériau pour les pièces en foule : sans ce jumeau, three recalcule la clef du programme à chaque passage de l'un à l'autre */
const jumeaux = new Map();
FC.jumeau = (m) => { let j = jumeaux.get(m); if (!j) { j = new T.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite, depthTest: m.depthTest }); if (m.fragmentShader.includes('FOULE')) j.defines = { FOULE: 1 }; j.toneMapped = false; j.userData = m.userData; jumeaux.set(m, j); } return j; };
FC.materiaux = () => [materiau(), materiau(true), materiauTrait(), FC.materiauOmbre()];
const E0 = FC.etatNeutre = () => ({ mouille: 0, feu: 0, gele: 0, charge: 0, colle: 0, affaisse: 0, graine: Math.random(), tremble: 0, huile: 0, chaud: 0, brule: 0, hauteur: 1, large: 1, dem: new T.Vector3(1, 1, 1), teinte: new T.Color(1, 1, 1), gras: 1.45 });
const NEUTRE = E0();
FC.neutre = (m) => { m.userData.etat = NEUTRE; m.onBeforeRender = pousser; return m; };
const plume = (px) => px > 190 ? 1 : px < 24 ? 0.38 : 0.30 + 0.70 * px / 190;
/* les matrices des pièces mobiles d'un modèle uni, une fois par passe (le corps et son contour partagent) ; une pièce cachée se réduit à un point */
function poses(uni, mesh, rend, cam) {
  const f = rend.info.render.frame, m = uni.m; if (uni.vu === f && uni.cam === cam) return m; uni.vu = f; uni.cam = cam;
  const persp = cam.isPerspectiveCamera, ce = cam.matrixWorldInverse.elements, foc = persp ? cam.projectionMatrix.elements[5] * U.uRes.value.y / U.uPx.value : 0, racine = mesh.parent;
  for (let i = 0; i < uni.piv.length; i++) {
    const p = uni.piv[i], o = i * 16; let q = p, vu = true; while (q && q !== racine) { if (!q.visible) { vu = false; break; } q = q.parent; }
    if (!vu || !q) { for (let k = 0; k < 15; k++) m[o + k] = 0; m[o + 12] = mesh.matrixWorld.elements[12]; m[o + 13] = mesh.matrixWorld.elements[13]; m[o + 14] = mesh.matrixWorld.elements[14]; m[o + 15] = 1; continue; }
    const e = p.matrixWorld.elements; for (let k = 0; k < 16; k++) m[o + k] = e[k];
    if (persp) { const z = -(ce[2] * e[12] + ce[6] * e[13] + ce[10] * e[14] + ce[14]), px = uni.ray[i] * Math.hypot(e[0], e[1], e[2]) * foc / Math.max(0.5, z); m[o + 3] = uni.gras[i] * plume(px); m[o + 7] = px > 150 ? 0 : px < 40 ? 1 : (150 - px) / 110; }
  }
  return m;
}
function pousser(rend, sc, cam, geo, mat) {
  const e = this.userData.etat || NEUTRE, u = mat.uniforms; if (!u || !u.uE1) return;
  const uni = this.userData.uni; u.uUni.value = uni ? 1 : 0; u.uPiv.value = uni ? poses(uni, this, rend, cam) : SEUL;
  /* taille à l'écran : la plume s'affine sur les petits objets, leurs traits intérieurs s'effacent avant de se toucher */
  let px = 999; if (cam.isPerspectiveCamera && !uni) { const bs = geo.boundingSphere, me = this.matrixWorld.elements, ce = cam.matrixWorldInverse.elements; if (bs) { const z = -(ce[2] * me[12] + ce[6] * me[13] + ce[10] * me[14] + ce[14]), k = Math.hypot(me[0], me[1], me[2]); px = 2 * bs.radius * k * cam.projectionMatrix.elements[5] * U.uRes.value.y * 0.5 / Math.max(0.5, z) / U.uPx.value; } }
  const fin = px > 150 ? 0 : px < 40 ? 1 : (150 - px) / 110;
  u.uE1.value.set(e.mouille, e.feu, e.gele, e.charge); u.uE2.value.set(e.colle, e.affaisse, e.graine, fin); u.uE3.value.set(e.huile, e.chaud, e.brule, 0); u.uE4.value.set(e.hauteur, e.large, U.uT.value, e.tremble); u.uDem.value.copy(e.dem);
  if (u.uTeinte) u.uTeinte.value.copy(e.teinte); if (u.uGras) { u.uGras.value = e.gras * (uni ? 1 : (this.userData.gras || 1) * plume(px)); u.uGraine.value = e.graine; }
  mat.uniformsNeedUpdate = true;
}

/* ─── lissage des bords ───
   Les contours sont tracés après coup, sur l'image : les échantillons multiples ne les voient pas et ils sortent en escalier. Cette passe cherche la direction de chaque bord et son bout, puis glisse d'une fraction de point (principe du FXAA, sans la partie qui floute les détails fins : hachures, lettres et images peintes restent nettes).
   const l = FC.lissage(rendu, camQ) ; setRenderTarget(l.cible(L, H)) ; … ; setRenderTarget(null) ; l.rendre() */
const F_LISSE = `varying vec2 vU; uniform sampler2D uI; uniform vec2 uT1; uniform float uFort; /* 1 : l'image n'a pas d'échantillons multiples, les traits fins sont lissés aussi */
float lu(vec3 c){ return dot(c, vec3(0.30, 0.59, 0.11)); }
float L(vec2 u){ return lu(textureLod(uI, u, 0.0).rgb); }
void main(){
  vec3 c = textureLod(uI, vU, 0.0).rgb; float m = lu(c), n = L(vU + vec2(0.0, uT1.y)), s = L(vU - vec2(0.0, uT1.y)), e = L(vU + vec2(uT1.x, 0.0)), o = L(vU - vec2(uT1.x, 0.0));
  float hi = max(m, max(max(n, s), max(e, o))), lo = min(m, min(min(n, s), min(e, o))), d = hi - lo; if (d < max(0.06, hi * 0.14)) { gl_FragColor = vec4(c, 1.0); return; }
  float ne = L(vU + uT1), so = L(vU - uT1), no = L(vU + vec2(-uT1.x, uT1.y)), se = L(vU + vec2(uT1.x, -uT1.y));
  float ev, eh = abs(no + so - 2.0 * o) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e); ev = abs(no + ne - 2.0 * n) + 2.0 * abs(o + e - 2.0 * m) + abs(so + se - 2.0 * s);
  bool h = eh >= ev; float a = h ? s : o, b = h ? n : e, ga = abs(a - m), gb = abs(b - m), pas = h ? uT1.y : uT1.x, moy; bool versA = ga >= gb; float g = 0.46 * max(ga, gb); if (versA) { pas = -pas; moy = 0.5 * (a + m); } else moy = 0.5 * (b + m);
  vec2 u = vU, q = h ? vec2(uT1.x, 0.0) : vec2(0.0, uT1.y); if (h) u.y += pas * 0.5; else u.x += pas * 0.5;
  vec2 p1 = u - q, p2 = u + q; float d1 = L(p1) - moy, d2 = L(p2) - moy; bool f1 = abs(d1) >= g, f2 = abs(d2) >= g; float k = 1.5;
  for (int i = 0; i < 6; i++) { if (f1 && f2) break; if (!f1) { p1 -= q * k; d1 = L(p1) - moy; f1 = abs(d1) >= g; } if (!f2) { p2 += q * k; d2 = L(p2) - moy; f2 = abs(d2) >= g; } k = i < 2 ? 2.0 : i < 4 ? 3.0 : 6.0; }
  float l1 = h ? vU.x - p1.x : vU.y - p1.y, l2 = h ? p2.x - vU.x : p2.y - vU.y, lon = l1 + l2; bool pres1 = l1 < l2; float gl = -min(l1, l2) / lon + 0.5; bool bon = ((pres1 ? d1 : d2) < 0.0) != (m < moy); gl = bon && (f1 || f2) ? gl : 0.0;
  /* point isolé (escalier d'une ligne fine) : un quart de glissement, pas plus */
  float x9 = (2.0 * (n + s + e + o) + ne + no + se + so) / 12.0, sp = clamp(abs(x9 - m) / d, 0.0, 1.0); sp = smoothstep(0.0, 1.0, sp); gl = max(gl, sp * sp * 0.40) * smoothstep(1.2, 3.2, d / max(0.06, hi * 0.14)); /* fondu à l'entrée : sinon un bord juste au seuil devient un pointillé */
  if ((a - m) * (b - m) > 0.0 && min(ga, gb) > 0.4 * max(ga, gb)) gl *= mix(0.25, 0.85, uFort); /* trait d'un seul point : on le laisse */
  vec2 w = vU; if (h) w.y += gl * pas; else w.x += gl * pas; gl_FragColor = vec4(textureLod(uI, w, 0.0).rgb, 1.0); }`;
/* Compile UN nuanceur à la fois, et rend la main entre deux. La tablette n'a pas la compilation parallèle : demandés tous ensemble,
   ils figeaient l'image (jusqu'à deux secondes). liste : [[scène, caméra, cible ou null, matériau imposé ou rien]] ; l'ancienne image reste. */
FC.chauffer = async function (rendu, liste, suivi) {
  const l = [], vus = new Set();
  for (const [sc, cam, cible, impose] of liste) if (sc) sc.traverse((o) => {
    const m = (typeof impose === 'function' ? impose(o) : impose) || o.material; if (!m || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const k = [].concat(m).map((x) => x.id).join() + (o.isInstancedMesh ? (o.instanceColor ? 'I' : 'i') : o.isSkinnedMesh ? 's' : '') + (o.geometry && o.geometry.attributes.color ? 'c' : '') + (cible ? 't' : 'e');
    if (!vus.has(k)) { vus.add(k); l.push([o, sc, cam, cible, impose && m]); }
  });
  const souffler = () => new Promise((r) => { let fait = false; const f = () => { if (!fait) { fait = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 100); });
  const textures = new Set(); let t0 = performance.now();
  for (let i = 0; i < l.length; i++) {
    const [o, sc, cam, cible, impose] = l[i], enfants = o.children, matiere = o.material, avant = rendu.getRenderTarget(), n = rendu.info.programs.length;
    try {
      o.children = []; if (impose) o.material = impose; rendu.setRenderTarget(cible || null); rendu.compile(o, cam, sc);
      for (let j = n; j < rendu.info.programs.length; j++) rendu.info.programs[j].getUniforms(); /* la liaison se fait maintenant, pas au premier dessin */
      for (const x of [].concat(o.material)) for (const u of Object.values(x.uniforms || {}).concat([{ value: x.map }])) { const t = u && u.value; if (t && t.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && !textures.has(t) && t.image && (t.image.width || t.image.data)) { textures.add(t); rendu.initTexture(t); } }
    } catch (e) { console.warn(e); } finally { o.children = enfants; o.material = matiere; rendu.setRenderTarget(avant); }
    if (suivi) suivi(i + 1, l.length);
    if (rendu.info.programs.length > n || performance.now() - t0 > 10) { await souffler(); t0 = performance.now(); }
  }
};
FC.lissage = function (rendu, camQ) {
  let R0 = null; const u = { uI: { value: null }, uT1: { value: new T.Vector2() }, uFort: { value: 0 } }, geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: F_LISSE, depthTest: false, depthWrite: false })), scene = new T.Scene(); m.frustumCulled = false; scene.add(m); camQ = camQ || new T.Camera();
  return { scene, fort: u.uFort, cible(l, h) { if (!R0 || R0.width !== l || R0.height !== h) { if (R0) R0.dispose(); R0 = new T.WebGLRenderTarget(l, h, { depthBuffer: true, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); u.uI.value = R0.texture; u.uT1.value.set(1 / l, 1 / h); } return R0; }, rendre() { rendu.render(scene, camQ); }, jeter() { if (R0) R0.dispose(); R0 = null; } };
};

/* ─── remontée nette : l'image calculée plus petite (définition ajustée à la tablette) est agrandie à la taille réelle de l'écran
   avec les bords raffermis (bornés par leurs voisins : aucun liseré), au lieu de l'étirement flou du navigateur.
   const u = FC.remontee(rendu, camQ) ; setRenderTarget(u.cible(l, h)) ; … ; setRenderTarget(null) ; u.rendre() */
const F_REMONTE = `varying vec2 vU; uniform sampler2D uI; uniform vec2 uT1; uniform float uNet;
void main(){
  vec3 c = textureLod(uI, vU, 0.0).rgb;
  if (uNet > 0.0) {
    vec2 t = uT1 * 0.75;
    vec3 n = textureLod(uI, vU + vec2(0.0, t.y), 0.0).rgb, s = textureLod(uI, vU - vec2(0.0, t.y), 0.0).rgb, e = textureLod(uI, vU + vec2(t.x, 0.0), 0.0).rgb, o = textureLod(uI, vU - vec2(t.x, 0.0), 0.0).rgb;
    vec3 mn = min(c, min(min(n, s), min(e, o))), mx = max(c, max(max(n, s), max(e, o)));
    c = clamp(c + (4.0 * c - n - s - e - o) * uNet, mn, mx);
  }
  gl_FragColor = vec4(c, 1.0);
}`;
FC.remontee = function (rendu, camQ) {
  let R1 = null; const u = { uI: { value: null }, uT1: { value: new T.Vector2() }, uNet: { value: 0.6 } }, geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: F_REMONTE, depthTest: false, depthWrite: false })), scene = new T.Scene(); m.frustumCulled = false; scene.add(m);
  return { scene, net: u.uNet, cible(l, h) { if (!R1 || R1.width !== l || R1.height !== h) { if (R1) R1.dispose(); R1 = new T.WebGLRenderTarget(l, h, { depthBuffer: true, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); u.uI.value = R1.texture; u.uT1.value.set(1 / l, 1 / h); } return R1; }, rendre() { rendu.render(scene, camQ); }, jeter() { if (R1) R1.dispose(); R1 = null; } };
};
/* image collée sur un objet, qui se déforme avec lui : FC.etiquette(texture, l, h) → Mesh (à placer avant FC.encrer) */
let etiM = new Map(); FC.etiquette = function (tex, l, h, p, r) { let m = etiM.get(tex); if (!m) { m = new T.ShaderMaterial({ uniforms: FC.uniformes(Object.assign(etats(), { uImgE: { value: tex } })), vertexShader: `attribute vec3 aL; varying vec2 vT; varying vec3 vP, vNe; ${GL.deforme} void main(){ vT = uv; vec4 q = modelMatrix * vec4(deforme(position), 1.0); vP = q.xyz; vNe = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * q; gl_Position.z -= 0.0009 * gl_Position.w; }`, fragmentShader: `varying vec2 vT; varying vec3 vP, vNe; uniform sampler2D uImgE; uniform vec4 uE1, uE3; ${GL.commun} void main(){ vec4 t = texture2D(uImgE, vT); if (t.a < 0.5) discard; vec3 N = normalize(vNe); float om = ombrePortee(vP, N, 0.0), j = smoothstep(-0.03, 0.09, dot(N, uSol)) * om; vec3 lum = mix(uSolA, uCiel, 0.5) + uSolC * j * 0.52 + lueurs(vP, N, 0.5); vec3 c = t.rgb * lum * mix(1.0, 0.72, uE1.x); c = mix(c, vec3(0.08, 0.05, 0.05), max(uE3.z, uE1.y * 0.7)); gl_FragColor = vec4(c, 0.5); }`, side: T.FrontSide }); m.toneMapped = false; etiM.set(tex, m); }
  const g = new T.PlaneGeometry(l, h, 10, 6), P = g.attributes.position, M4 = new T.Matrix4().makeRotationY(r || 0); M4.setPosition(p[0], p[1], p[2]); g.applyMatrix4(M4); const x = new T.Mesh(g, m); x.userData.garder = true; x.onBeforeRender = pousser; x.userData.etat = NEUTRE; if (FC.allege) x.layers.set(2); /* collée à une face qui porte déjà l'ombre */ return x; };
/* plusieurs étiquettes de la même image sur le même objet : un seul maillage */
FC.etiquettes = (tex, l) => { const x = l.map((q) => FC.etiquette(tex, ...q)); if (!FC.allege || x.length < 2) return x; const g = new T.BufferGeometry(), I = []; let n = 0; for (const m of x) { for (const i of m.geometry.index.array) I.push(i + n); n += m.geometry.attributes.position.count; } for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const t = []; for (const m of x) t.push(...m.geometry.attributes[k].array); g.setAttribute(k, new T.Float32BufferAttribute(t, w)); } g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); x[0].geometry = g; return [x[0]]; };
/* rend à la carte ce qu'un groupe qu'on jette lui avait envoyé. Une géométrie partagée (mémo, modèle) est simplement renvoyée au
   prochain dessin : on peut tout rendre. Côté textures, seules celles marquées `jetable` (toiles refaites à chaque niveau). */
FC.jeter = function (racine) {
  racine.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material; for (const x of Array.isArray(m) ? m : m ? [m] : []) { if (x.map && x.map.userData.jetable) x.map.dispose(); const u = x.uniforms; if (u) for (const k in u) { const v = u[k] && u[k].value; if (v && v.isTexture && v.userData.jetable) v.dispose(); } }
  });
};
/* ─── 5. FC.encrer(racine) : fond toutes les pièces fixes en un maillage + son contour ───
   Une pièce qui doit bouger seule : un Group (ou Object3D) avec userData.mobile = true ; ses enfants sont fondus à part, le pivot reste.
   userData.sansTrait sur un Mesh : pas de contour. userData.id (nombre) : numéro de facette imposé. userData.garder : maillage laissé tel quel. */
let numero = 1; const nid = () => { numero = (numero + 1) % 997; return ((numero * 0.61803) % 1) * 0.86 + 0.10; };
FC.encrer = function (racine, o) {
  o = o || {}; const etat = o.etat || racine.userData.etat || E0(); racine.userData.etat = etat; racine.updateMatrixWorld(true);
  if (!o.gardeDem) { const b = boiteDe(racine); if (b) etat.dem.copy(b); }
  const pivots = [racine]; racine.traverse((x) => { if (x !== racine && x.userData.mobile) pivots.push(x); });
  if (o.figer) fondre(racine, etat, true); else if (FC.allege && FC.allege.unir && !o.apart && pivots.length > 1) unir(racine, pivots, etat); else for (const p of pivots) fondre(p, etat);
  return racine;
};
function boiteDe(r) { const b = new T.Box3(), i = new T.Matrix4().copy(r.matrixWorld).invert(), m = new T.Matrix4(), c = new T.Box3(); r.traverse((x) => { if (x.isMesh && x.geometry.attributes.position) { x.geometry.computeBoundingBox(); m.multiplyMatrices(i, x.matrixWorld); c.copy(x.geometry.boundingBox).applyMatrix4(m); b.union(c); } }); if (b.isEmpty()) return null; const v = b.getSize(new T.Vector3()).multiplyScalar(0.5); return v; }
/* les pièces mobiles visibles d'un modèle en un seul maillage par face (simple, double) ; celles qui sont cachées au départ (bras et bouches de
   rechange) restent à part : on ne calcule pas leurs sommets pour rien */
function unir(racine, pivots, etat) {
  const vus = [], apart = []; for (const p of pivots) { let q = p, v = true; while (q !== racine) { if (!q.visible) v = false; q = q.parent; } (v ? vus : apart).push(p); }
  while (vus.length) {
    const lot = vus.splice(0, NP), tas = [[[], []], [[], []]], uni = { piv: [], ray: [], gras: [], m: null };
    lot.forEach((p) => { const { lots, inv, aOter } = recolter(p); let ray = 0, plein = false; const k = uni.piv.length;
      for (const d of [0, 1]) for (const t of [0, 1]) { const l = lots[d].filter(([e]) => !e.userData.sansTrait === !t); if (!l.length) continue; plein = true; for (const [e, enc] of l) { const b = bake(e, enc, new T.Matrix4().multiplyMatrices(inv, e.matrixWorld)); b.k = k; tas[d][t].push(b); } }
      if (plein) { const l = []; for (const d of tas) for (const t of d) for (const b of t) if (b.k === k) l.push(b); ray = rayon(l); uni.piv.push(p); uni.ray.push(ray); uni.gras.push(p.userData.gras || 1); }
      oter(p, inv, aOter); });
    if (!uni.piv.length) continue; uni.m = new Float32Array(uni.piv.length * 16);
    /* la boîte du modèle au repos : les sommets, eux, sont dans le repère de leur pièce */
    const ir = new T.Matrix4().copy(racine.matrixWorld).invert(), mp = uni.piv.map((p) => new T.Matrix4().multiplyMatrices(ir, p.matrixWorld)), boite = (l) => { const b = new T.Box3(); for (const x of l) for (let i = 0; i < x.pos.length; i += 3) b.expandByPoint(v3.set(x.pos[i], x.pos[i + 1], x.pos[i + 2]).applyMatrix4(mp[x.k])); return b; };
    for (const d of [0, 1]) { const tous = tas[d][0].concat(tas[d][1]); if (!tous.length) continue; const g = coller(tous); let nt = 0; for (const b of tas[d][0]) nt += b.n; g.boundingBox = boite(tous); g.boundingBox.getBoundingSphere(g.boundingSphere);
      const m = new T.Mesh(g, materiau(!!d)); m.userData = { etat, uni, fondu: true }; m.onBeforeRender = pousser; m.frustumCulled = false; m.matrixAutoUpdate = false; racine.add(m);
      if (nt) { const t = new T.Mesh(contourDe(g, nt), materiauTrait()); t.userData = { etat, uni, trait: true, gras: 1 }; t.onBeforeRender = pousser; t.frustumCulled = false; t.matrixAutoUpdate = false; t.renderOrder = 1; racine.add(t); } }
  }
  for (const p of apart) fondre(p, etat);
}
/* les nt premiers indices d'une géométrie, mêmes tampons */
function contourDe(g, nt) { if (nt >= g.index.count) return g; const c = new T.BufferGeometry(); for (const n in g.attributes) c.setAttribute(n, g.attributes[n]); c.setIndex(g.index); c.setDrawRange(0, nt); c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox; g.addEventListener('dispose', () => c.dispose()); return c; }
function rayon(l) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const m of l) for (let i = 0; i < m.pos.length; i += 3) for (let c = 0; c < 3; c++) { const v = m.pos[i + c]; if (v < a[c]) a[c] = v; if (v > b[c]) b[c] = v; } const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2; let r = 0; for (const m of l) for (let i = 0; i < m.pos.length; i += 3) r = Math.max(r, (m.pos[i] - x) ** 2 + (m.pos[i + 1] - y) ** 2 + (m.pos[i + 2] - z) ** 2); return Math.sqrt(r); }
/* un modèle copié (FC.copierModele) : ses maillages unis suivent les pièces de la copie, retrouvées par la table ancien → nouveau */
FC.reunir = function (racine, table) { const vus = new Map(); racine.traverse((x) => { const u = x.userData.uni; if (!u) return; let n = vus.get(u); if (!n) vus.set(u, n = { piv: u.piv.map((p) => table.get(p)), ray: u.ray, gras: u.gras, m: new Float32Array(u.m.length) }); x.userData.uni = n; }); };
/* figer : aucune pièce ne bougera (pièces en foule), tout se fond, sans ce qui est caché */
function recolter(pivot, figer) {
  const lots = [[], []], inv = new T.Matrix4().copy(pivot.matrixWorld).invert(), aOter = [];
  (function va(x) { for (const e of x.children.slice()) { if (figer ? !e.visible : e.userData.mobile) continue; if (e.isMesh && !e.userData.garder) { const enc = e.material && e.material.userData.encre; if (enc) { lots[e.material.side === T.DoubleSide ? 1 : 0].push([e, enc]); aOter.push(e); } } va(e); } })(pivot);
  return { lots, inv, aOter };
}
function fondre(pivot, etat, figer) {
  const { lots, inv, aOter } = recolter(pivot, figer);
  if (pivot.isMesh && pivot.material.userData.encre) throw new Error('FC.encrer : la racine et les pivots mobiles doivent être des Group');
  if (FC.allege) { /* un seul maillage par face, les pièces à contour d'abord : le contour n'en dessine que le début */
    for (const d of [0, 1]) { const avec = lots[d].filter(([e]) => !e.userData.sansTrait), sans = lots[d].filter(([e]) => e.userData.sansTrait), tous = avec.concat(sans); if (!tous.length) continue;
      const l = tous.map(([e, enc]) => bake(e, enc, new T.Matrix4().multiplyMatrices(inv, e.matrixWorld))); let nt = 0; for (let i = 0; i < avec.length; i++) nt += l[i].n;
      const g = coller(l), m = new T.Mesh(g, materiau(!!d)); m.userData = { etat, fondu: true }; m.onBeforeRender = pousser; m.frustumCulled = false; m.matrixAutoUpdate = false; pivot.add(m);
      if (nt) { const t = new T.Mesh(contourDe(g, nt), materiauTrait()); t.userData = { etat, trait: true, gras: pivot.userData.gras || 1 }; t.onBeforeRender = pousser; t.frustumCulled = false; t.matrixAutoUpdate = false; t.renderOrder = 1; pivot.add(t); } }
    oter(pivot, inv, aOter); return;
  }
  for (const d of [0, 1]) for (const avecTrait of [true, false]) {
    const lot = lots[d].filter(([e]) => !e.userData.sansTrait === avecTrait); if (!lot.length) continue;
    const morceaux = lot.map(([e, enc]) => bake(e, enc, new T.Matrix4().multiplyMatrices(inv, e.matrixWorld)));
    const g = coller(morceaux), m = new T.Mesh(g, materiau(!!d)); m.userData.etat = etat; m.onBeforeRender = pousser; m.frustumCulled = false; m.userData.fondu = true; pivot.add(m);
    if (avecTrait) { const t = new T.Mesh(g, materiauTrait()); t.userData.etat = etat; t.onBeforeRender = pousser; t.frustumCulled = false; t.userData.trait = true; t.userData.gras = pivot.userData.gras || 1; t.renderOrder = 1; pivot.add(t); }
  }
  oter(pivot, inv, aOter);
}
function oter(pivot, inv, aOter) {
  for (const e of aOter) { while (e.children.length) { const c = e.children[0]; if (c.userData.fondu) break; const w = c.matrixWorld.clone(); e.remove(c); pivot.add(c); c.matrix.multiplyMatrices(inv, w); c.matrix.decompose(c.position, c.quaternion, c.scale); } if (e.parent) e.parent.remove(e); }
}
const nm = new T.Matrix3(), v3 = new T.Vector3();
function bake(e, enc, M) {
  let g = e.geometry; const src = g.index ? g.toNonIndexed() : g; const P = src.attributes.position, Nn = src.attributes.normal, n = P.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aC = new Float32Array(n * 4), aM = new Float32Array(n * 4), aH = new Float32Array(n * 2), aN = new Float32Array(n * 3);
  nm.getNormalMatrix(M); const H = src.attributes.aH, F = src.attributes.aF, tv = src.attributes.aT; const ids = {}, idb = e.userData.id != null ? e.userData.id : nid(); const ret = M.determinant() < 0;
  const ech = e.userData.hachure || 1;
  for (let i = 0; i < n; i++) {
    v3.fromBufferAttribute(P, i).applyMatrix4(M); pos[i * 3] = v3.x; pos[i * 3 + 1] = v3.y; pos[i * 3 + 2] = v3.z;
    v3.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); nor[i * 3] = v3.x; nor[i * 3 + 1] = v3.y; nor[i * 3 + 2] = v3.z;
    let r = enc.c[0], v = enc.c[1], b = enc.c[2]; if (tv) { r *= tv.getX(i); v *= tv.getY(i); b *= tv.getZ(i); }
    aC[i * 4] = r; aC[i * 4 + 1] = v; aC[i * 4 + 2] = b; aC[i * 4 + 3] = enc.c[3];
    let id = idb; if (F && e.userData.id == null) { const f = F.getX(i); id = ids[f] != null ? ids[f] : (ids[f] = f === 0 ? idb : nid()); }
    aM[i * 4] = enc.m[0]; aM[i * 4 + 1] = enc.m[1]; aM[i * 4 + 2] = enc.m[2]; aM[i * 4 + 3] = id;
    if (H) { aH[i * 2] = H.getX(i) * ech; aH[i * 2 + 1] = H.getY(i) * ech; }
  }
  if (!H) for (let i = 0; i < n; i += 3) { // projection de boîte, triangle par triangle
    const ax = P.getX(i), ay = P.getY(i), az = P.getZ(i), bx = P.getX(i + 1) - ax, by = P.getY(i + 1) - ay, bz = P.getZ(i + 1) - az, cx = P.getX(i + 2) - ax, cy = P.getY(i + 2) - ay, cz = P.getZ(i + 2) - az;
    const nx = Math.abs(by * cz - bz * cy), ny = Math.abs(bz * cx - bx * cz), nz = Math.abs(bx * cy - by * cx);
    for (let k = i; k < i + 3; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k); aH[k * 2] = (ny > nx && ny > nz ? x : nx > nz ? z : x) * ech; aH[k * 2 + 1] = (ny > nx && ny > nz ? z : y) * ech; }
  }
  // normales lissées pour le contour : somme par position (table de hachage numérique : une chaîne par sommet coûtait 100 ms par objet)
  const { rep } = regrouper([[pos, 3, 2000]], n), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = rep[i] * 3; S[k] += nor[i * 3]; S[k + 1] += nor[i * 3 + 1]; S[k + 2] += nor[i * 3 + 2]; }
  for (let i = 0; i < n; i++) { const k = rep[i] * 3, l = Math.hypot(S[k], S[k + 1], S[k + 2]) || 1; aN[i * 3] = S[k] / l; aN[i * 3 + 1] = S[k + 1] / l; aN[i * 3 + 2] = S[k + 2] / l; }
  if (ret) for (const [t, w] of [[pos, 3], [nor, 3], [aC, 4], [aM, 4], [aH, 2], [aN, 3]]) for (let i = 0; i < n; i += 3) for (let k = 0; k < w; k++) { const a = (i + 1) * w + k, b = (i + 2) * w + k, z = t[a]; t[a] = t[b]; t[b] = z; }
  return { n, pos, nor, aC, aM, aH, aN };
}
function coller(l) {
  let n = 0; for (const m of l) n += m.n; const g = new T.BufferGeometry();
  const f = (c, w, A, norm, k) => { const t = new A(n * w); let o = 0; for (const m of l) { const s = m[c]; if (k) for (let i = 0; i < s.length; i++) t[o + i] = Math.max(-k, Math.min(k, Math.round(s[i] * k))); else t.set(s, o); o += s.length; } return new T.BufferAttribute(t, w, norm); };
  g.setAttribute('position', f('pos', 3, Float32Array)); g.setAttribute('normal', f('nor', 3, Int16Array, true, 32767)); g.setAttribute('aC', f('aC', 4, Float32Array)); g.setAttribute('aM', f('aM', 4, Float32Array)); g.setAttribute('aH', f('aH', 2, Float32Array)); g.setAttribute('aN', f('aN', 3, Int16Array, true, 32767)); if (l[0].k != null) { const t = new Uint8Array(n); let o = 0; for (const m of l) { t.fill(m.k, o, o + m.n); o += m.n; } g.setAttribute('aP', new T.BufferAttribute(t, 1)); }
  g.computeBoundingSphere(); return indexer(g);
}
/* regroupe les sommets égaux (à la quantification près) : rep[i] = premier sommet égal à i */
function regrouper(cols, n) {
  let w = 0; for (const c of cols) w += c[1]; const Q = new Int32Array(n * w), rep = new Int32Array(n); let o = 0; for (const [t, k, q] of cols) { for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) Q[i * w + o + c] = Math.round(t[i * k + c] * q); o += k; }
  let T2 = 1; while (T2 < n * 2) T2 <<= 1; const tab = new Int32Array(T2).fill(-1), M2 = T2 - 1; let u = 0;
  for (let i = 0; i < n; i++) { let h = 0; const b = i * w; for (let c = 0; c < w; c++) { h = Math.imul(h ^ Q[b + c], 0x9E3779B1); h ^= h >>> 15; } h &= M2; for (;;) { const j = tab[h]; if (j < 0) { tab[h] = i; rep[i] = i; u++; break; } let e = true; for (let c = 0, d = j * w; c < w; c++) if (Q[b + c] !== Q[d + c]) { e = false; break; } if (e) { rep[i] = j; break; } h = (h + 1) & M2; } }
  return { rep, uniques: u };
}
/* réindexe (les sommets identiques ne sont calculés qu'une fois) */
function indexer(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, { rep, uniques } = regrouper(A.map(([, a]) => [a.array, a.itemSize, a.normalized ? 0.02 : a.itemSize === 1 ? 1 : 4096]), n), num = new Int32Array(n), idx = uniques < 65536 ? new Uint16Array(n) : new Uint32Array(n), garde = new Int32Array(uniques); let k = 0;
  for (let i = 0; i < n; i++) { if (rep[i] === i) { num[i] = k; garde[k++] = i; } idx[i] = num[rep[i]]; }
  const r = new T.BufferGeometry(); for (const [nom, a] of A) { const w = a.itemSize, s = a.array, t = new s.constructor(uniques * w); for (let d = 0; d < uniques; d++) { const o = garde[d] * w; for (let c = 0; c < w; c++) t[d * w + c] = s[o + c]; } r.setAttribute(nom, FC.allege && FC.allege.compact && (nom === 'aC' || nom === 'aM') ? new T.Float16BufferAttribute(Uint16Array.from(t, T.DataUtils.toHalfFloat), w) : new T.BufferAttribute(t, w, a.normalized)); }
  r.setIndex(new T.BufferAttribute(idx, 1)); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}

/* une forme de verre n'a besoin que de sa position et de sa normale : ses sommets communs ne se calculent qu'une fois */
FC.serrer = (g) => { if (!FC.allege) return g; const r = new T.BufferGeometry(); r.setAttribute('position', g.attributes.position); r.setAttribute('normal', g.attributes.normal); return indexer(g.index ? r.setIndex(g.index).toNonIndexed() : r); };
/* ─── 6. formes rondes (FC.geo) : toutes portent aH (hachures le long de la forme, en mètres) et aF (numéro de facette) ─── */
const G = FC.geo = { grain: (FC.allege && FC.allege.grain) || 0 };
/* le nombre de pans d'un cercle de rayon r : juste assez pour que la corde ne s'écarte pas de l'arc de plus que le grain (les normales restent
   lisses : le modelé ne change pas), jamais plus que ce que le modèle demande */
const grainDe = () => (G.grain ? (G.simple ? Math.max(G.grain, FC.allege.foule) : G.grain) : 0);
const pans = (r, seg, min) => { const e = grainDe(); return !e || !(r > 0) ? seg : Math.min(seg, Math.max(min || 6, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.6, e / r))))); };
G.pans = pans;
/* une courbe de longueur L qui tourne de a radians en tout */
const pasCourbe = (L, a, seg, min) => { const e = grainDe(); return !e ? seg : Math.min(seg, Math.max(min || 2, Math.ceil(1.35 * Math.sqrt(L * a / (8 * e))))); };
function faire(p, n, h, f, i) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('aH', new T.Float32BufferAttribute(h, 2)); g.setAttribute('aF', new T.Float32BufferAttribute(f, 1)); if (i) g.setIndex(i); return g; }
/* la même boîte pour les pièces en foule : six faces, douze chanfreins, huit coins (44 triangles au lieu de 108), mêmes normales aux raccords */
function chanfrein(l, h, p, r) {
  const D = [l / 2, h / 2, p / 2], P = [], N = [], H = [], F = [], I = [];
  const som = (q, axe, sg, face) => { const n = [0, 0, 0]; n[axe] = sg; P.push(q[0], q[1], q[2]); N.push(n[0], n[1], n[2]); const ax = face >> 1, X = ax === 0 ? q[2] : q[0], Y = ax === 1 ? q[2] : q[1]; H.push(l > h || ax === 1 ? X : Y, l > h || ax === 1 ? Y : X); F.push(face + 1); return P.length / 3 - 1; };
  const pt = (sx, sy, sz, axe) => [sx, sy, sz].map((s, i) => s * (i === axe ? D[i] : D[i] - r));   // sommet du rectangle de la face « axe »
  const tri = (a, b, c) => { const v = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = v(a), B = v(b), C = v(c), u = [0, 1, 2].map((i) => B[i] - A[i]), w = [0, 1, 2].map((i) => C[i] - A[i]), x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0]; if (x * (A[0] + B[0] + C[0]) + y * (A[1] + B[1] + C[1]) + z * (A[2] + B[2] + C[2]) >= 0) I.push(a, b, c); else I.push(a, c, b); };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, coin = (su, sv) => { const t = [0, 0, 0]; t[ax] = s; t[u] = su; t[v] = sv; return som(pt(t[0], t[1], t[2], ax), ax, s, ax * 2 + (s > 0 ? 1 : 0)); }; quad(coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)); }
  for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) { const face = u * 2 + (su > 0 ? 1 : 0), coin = (long, axe) => { const t = [0, 0, 0]; t[ax] = long; t[u] = su; t[v] = sv; return som(pt(t[0], t[1], t[2], axe), axe, t[axe], face); }; quad(coin(-1, u), coin(1, u), coin(1, v), coin(-1, v)); } }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz]; tri(...[0, 1, 2].map((axe) => som(pt(sx, sy, sz, axe), axe, s[axe], sx > 0 ? 1 : 0))); }
  return faire(P, N, H, F, I);
}
/* en foule, un arrondi de deux points d'écran ne se voit pas : douze triangles, mêmes hachures et mêmes numéros de facette */
function pave(l, h, p) {
  const D = [l / 2, h / 2, p / 2], P = [], N = [], H = [], F = [], I = [];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], n = [0, 0, 0]; q[ax] = s * D[ax]; q[u] = x * D[u]; q[v] = y * D[v]; n[ax] = s; P.push(...q); N.push(...n); const X = ax === 0 ? q[2] : q[0], Y = ax === 1 ? q[2] : q[1]; H.push(l > h || ax === 1 ? X : Y, l > h || ax === 1 ? Y : X); F.push(ax * 2 + (s > 0 ? 1 : 0) + 1); } if (s > 0) I.push(b, b + 1, b + 2, b, b + 2, b + 3); else I.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  return faire(P, N, H, F, I);
}
/* boîte aux arêtes arrondies : r = rayon, seg = découpes du plat (pour ce qui se déforme) */
G.boite = function (l, h, p, r, seg) {
  r = Math.min(r == null ? 0.03 : r, Math.min(l, h, p) * 0.49); if (G.simple && grainDe() && r <= grainDe() * 2.5) return pave(l, h, p); if (G.simple && r <= 0.045 || G.grain && !(seg > 1) && r <= G.grain * 11) return chanfrein(l, h, p, r); seg = G.simple ? 1 : seg || 1; const D = [l / 2, h / 2, p / 2], P = [], N = [], H = [], F = [], I = [];
  const pas = (d) => { const a = d - r, fin = r > 0.045, t = fin ? [-d, -a - r * 0.42, -a] : [-d, -a]; for (let i = 1; i < seg; i++) t.push(-a + 2 * a * i / seg); if (fin) t.push(a, a + r * 0.42, d); else t.push(a, d); return t; };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, U1 = pas(D[u]), V1 = pas(D[v]), b = P.length / 3;
    for (const y of V1) for (const x of U1) { const q = [0, 0, 0]; q[ax] = s * D[ax]; q[u] = x; q[v] = y; const c = q.map((e, i) => Math.max(-(D[i] - r), Math.min(D[i] - r, e))); const d = q.map((e, i) => e - c[i]), L = Math.hypot(...d) || 1; for (let i = 0; i < 3; i++) { P.push(c[i] + d[i] / L * r); N.push(d[i] / L); } const X = ax === 1 ? q[0] : ax === 0 ? q[2] : q[0], Y = ax === 1 ? q[2] : q[1]; H.push(l > h || ax === 1 ? X : Y, l > h || ax === 1 ? Y : X); F.push(ax * 2 + (s > 0 ? 1 : 0) + 1); }
    const w = U1.length; for (let j = 0; j < V1.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = b + j * w + i; if (s > 0) I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); else I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
  return faire(P, N, H, F, I);
};
/* pièce tournée : profil [[rayon, y], …] de bas en haut, coins adoucis de « doux » mètres */
/* les grandes courbes sont arrondies pour de bon : plus de pans autour, et le profil passe en courbe par ses points « rond » */
function lisser(prof) {
  const r = [prof[0]];
  for (let i = 0; i + 1 < prof.length; i++) {
    const a = prof[Math.max(0, i - 1)], b = prof[i], c = prof[i + 1], d = prof[Math.min(prof.length - 1, i + 2)];
    if ((b[2] === 'rond' || c[2] === 'rond') && Math.hypot(c[0] - b[0], c[1] - b[1]) > 0.09) for (const t of G.simple && grainDe() ? [0.5] : [0.25, 0.5, 0.75]) {
      const f = (k) => { const p0 = b[2] === 'rond' ? a[k] : 2 * b[k] - c[k], p3 = c[2] === 'rond' ? d[k] : 2 * c[k] - b[k]; return 0.5 * (2 * b[k] + (c[k] - p0) * t + (2 * p0 - 5 * b[k] + 4 * c[k] - p3) * t * t + (3 * b[k] - p0 - 3 * c[k] + p3) * t * t * t); };
      r.push([Math.max(0, f(0)), f(1), 'rond']);
    }
    r.push(c);
  }
  return r;
}
G.tour = function (prof, seg, doux, o) {
  seg = seg || 28; doux = doux == null ? 0.012 : doux; o = o || {}; prof = lisser(prof); { let g = 0; for (const p of prof) g = Math.max(g, p[0]); if (g > 0.2) seg = Math.max(seg, Math.min(72, Math.round(g * 64))); seg = pans(g, seg); } const pts = [], sec = []; let k = 0;
  for (let i = 0; i < prof.length; i++) { const p = prof[i], a = prof[i - 1], b = prof[i + 1];
    if (!a || !b) { pts.push(p); sec.push(k); continue; }
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), cosA = ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / ((la * lb) || 1);
    if (cosA > 0.92 || p[2] === 'rond') { pts.push(p); sec.push(k); continue; }
    const d = Math.min(p[2] || doux, la * 0.45, lb * 0.45), A = [p[0] + (a[0] - p[0]) * d / la, p[1] + (a[1] - p[1]) * d / la], B = [p[0] + (b[0] - p[0]) * d / lb, p[1] + (b[1] - p[1]) * d / lb];
    const net = grainDe(), coupes = !net ? [0, 0.33, 0.67, 1] : d < net * 12 ? [0, 1] : [0, 0.5, 1], saut = coupes[coupes.length >> 1]; for (const t of coupes) { if (net && t === saut) k++; pts.push([A[0] * (1 - t) * (1 - t) + 2 * t * (1 - t) * p[0] + t * t * B[0], A[1] * (1 - t) * (1 - t) + 2 * t * (1 - t) * p[1] + t * t * B[1]]); if (!net && t === 0.67) k++; sec.push(k); } }
  const n = pts.length, P = [], N = [], H = [], F = [], I = [], L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let rm = 0; for (const p of pts) rm = Math.max(rm, p[0]); const t0 = o.debut || 0, tl = o.arc || Math.PI * 2;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    for (let j = 0; j <= seg; j++) { const t = t0 + j / seg * tl, c = Math.cos(t), s = Math.sin(t); P.push(pts[i][0] * c, pts[i][1], -pts[i][0] * s); N.push(nx * c, ny, -nx * s); H.push(L[i], j / seg * Math.round(Math.max(1, tl * rm * 2)) / 2); F.push(sec[i]); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  // la facette d'un triangle est celle de son premier sommet : dédoubler proprement
  const g = faire(P, N, H, F, I).toNonIndexed(), fa = g.attributes.aF; for (let i = 0; i < fa.count; i += 3) { const m = Math.min(fa.getX(i), fa.getX(i + 1), fa.getX(i + 2)); fa.setX(i, m); fa.setX(i + 1, m); fa.setX(i + 2, m); } return g;
};
G.cylindre = (r, h, seg, doux, r2) => G.tour([[0, -h / 2], [r, -h / 2], [r2 == null ? r : r2, h / 2], [0, h / 2]], seg, doux);
/* boule étirée ; f(point, normale) optionnelle déplace les sommets puis les normales sont recalculées */
G.boule = function (rx, ry, rz, seg, f) { ry = ry == null ? rx : ry; rz = rz == null ? rx : rz; seg = pans(Math.max(rx, ry, rz) * (f ? 1.8 : 1), seg || 24, 7); const g = new T.SphereGeometry(1, seg, Math.max(grainDe() ? 5 : 8, Math.round(seg * (grainDe() && !f ? 0.6 : 0.7)))), P = g.attributes.position, uv = g.attributes.uv, H = []; g.scale(rx, ry, rz); if (f) { for (let i = 0; i < P.count; i++) { v3.fromBufferAttribute(P, i); f(v3); P.setXYZ(i, v3.x, v3.y, v3.z); } } g.computeVertexNormals(); if (f || true) couture(g); for (let i = 0; i < uv.count; i++) H.push(uv.getY(i) * ry * 3.1, uv.getX(i) * Math.max(1, Math.round((rx + rz) * 6)) / 2); g.setAttribute('aH', new T.Float32BufferAttribute(H, 2)); g.setAttribute('aF', new T.Float32BufferAttribute(new Float32Array(P.count), 1)); g.deleteAttribute('uv'); return g; };
function couture(g) { const p = g.attributes.position.array, q = g.attributes.normal.array, n = p.length / 3, { rep } = regrouper([[p, 3, 10000]], n), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) S[rep[i] * 3 + c] += q[i * 3 + c]; for (let i = 0; i < n; i++) { const k = rep[i] * 3, l = Math.hypot(S[k], S[k + 1], S[k + 2]) || 1; for (let c = 0; c < 3; c++) q[i * 3 + c] = S[k + c] / l; } }
/* tube le long de points (THREE.Vector3 ou [x,y,z]), rayon constant ou fonction t→rayon, bouts bombés ({ ouvert:true } : début sans bouchon) */
G.tube = function (pts, r, seg, rad, o) {
  o = o || {}; seg = seg || 24; rad = rad || 10; const c = new T.CatmullRomCurve3(pts.map((p) => p.isVector3 ? p : new T.Vector3(...p)), !!o.ferme, o.type || 'centripetal', 0.5), R = typeof r === 'function' ? r : () => r;
  if (grainDe()) { let rx = 0; for (let i = 0; i <= 8; i++) rx = Math.max(rx, Math.abs(R(i / 8))); rad = pans(rx, rad, 5); let a = 0, u = null; const v = new T.Vector3(); for (let i = 0; i <= 16; i++) { c.getTangent(i / 16, v); if (u) a += u.angleTo(v); u = v.clone(); } seg = pasCourbe(c.getLength(), a, seg, typeof r === 'function' ? Math.min(seg, 6) : o.ferme ? 6 : 1); }
  const fr = c.computeFrenetFrames(seg, !!o.ferme), P = [], N = [], H = [], F = [], I = [], L = c.getLength(); const rangs = [];
  if (!o.ferme && !o.ouvert) for (const a of [80, 45]) rangs.push([0, -Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)]);
  for (let i = 0; i <= seg; i++) rangs.push([i / seg, 0, 1]);
  if (!o.ferme) for (const a of [45, 80]) rangs.push([1, Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)]);
  const rm = R(0.5); const q = new T.Vector3();
  rangs.forEach(([t, av, k]) => { const i = Math.round(t * seg), p = c.getPointAt(t), rr = R(t), t3 = fr.tangents[i], n = fr.normals[i], b = fr.binormals[i];
    for (let j = 0; j <= rad; j++) { const a = j / rad * 6.283185, co = Math.cos(a), si = Math.sin(a); q.set(0, 0, 0).addScaledVector(n, co * k).addScaledVector(b, si * k).addScaledVector(t3, av); P.push(p.x + q.x * rr, p.y + q.y * rr, p.z + q.z * rr); N.push(q.x, q.y, q.z); H.push(t * L, j / rad * Math.max(1, Math.round(rm * 12)) / 2); F.push(0); } });
  for (let i = 0; i < rangs.length - 1; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  return faire(P, N, H, F, I);
};
/* découpes des arcs et des courbes d'une forme : ce que demande la plus grande */
function arcsDe(s, seg) { if (!grainDe()) return seg; let n = 1; for (const f of [s].concat(s.holes || [])) for (const c of f.curves || []) { if (c.isEllipseCurve) { let a = Math.abs(c.aEndAngle - c.aStartAngle); if (a > 6.2832 || a < 1e-3) a = 6.2832; n = Math.max(n, pans(Math.max(c.xRadius, c.yRadius), 999) * a / 12.566); } else if (!c.isLineCurve) n = Math.max(n, pasCourbe(c.getLength(), 1.7, seg)); } return Math.min(seg, Math.ceil(n)); }
/* forme découpée et épaissie, chanfrein compris : shape = THREE.Shape ou liste de [x, y] ; centrée en z */
G.plaque = function (forme, ep, ch, seg) {
  const s = forme.getPoints ? forme : new T.Shape(forme.map((p) => new T.Vector2(p[0], p[1]))); ch = ch == null ? 0.012 : ch; ch = Math.min(ch, ep * 0.45);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(1e-4, ep - 2 * ch), bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: grainDe() && ch < grainDe() * 14 ? 1 : 2, curveSegments: arcsDe(s, seg || 12) }); g.translate(0, 0, -(ep - 2 * ch) / 2); g.deleteAttribute('uv'); return G.lisser(g, 38, true);
};
/* normales lissées par angle ; facettes = grandes directions */
G.lisser = function (g, angle, facettes) {
  if (g.index) g = g.toNonIndexed(); const P = g.attributes.position, p = P.array, n = P.count, N = new Float32Array(n * 3), F = new Float32Array(n), c = Math.cos((angle || 40) * Math.PI / 180), nt = n / 3, FN = new Float32Array(n), U = [];
  for (let i = 0; i < nt; i++) { const o = i * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1e-9; FN[i * 3] = x; FN[i * 3 + 1] = y; FN[i * 3 + 2] = z; U.push({ x: x / l, y: y / l, z: z / l }); }
  const { rep } = regrouper([[p, 3, 5000]], n), tete = new Int32Array(n).fill(-1), suiv = new Int32Array(n); for (let i = 0; i < n; i++) { suiv[i] = tete[rep[i]]; tete[rep[i]] = i; }
  for (let i = 0; i < n; i++) { const u = U[(i / 3) | 0]; let x = 0, y = 0, z = 0; for (let j = tete[rep[i]]; j >= 0; j = suiv[j]) { const w = (j / 3) | 0, v = U[w]; if (v.x * u.x + v.y * u.y + v.z * u.z >= c) { x += FN[w * 3]; y += FN[w * 3 + 1]; z += FN[w * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
  if (facettes) for (let i = 0; i < n; i += 3) { const u = U[i / 3]; const f = Math.abs(u.z) > 0.8 ? (u.z > 0 ? 1 : 2) : 3; F[i] = F[i + 1] = F[i + 2] = f; }
  g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('aF', new T.BufferAttribute(F, 1)); return g;
};
/* roue dentée : rayon au creux r, dents d, hauteur de dent hd, trou central, rayons éventuels */
G.engrenage = function (r, d, hd, ep, trou, bras) {
  const s = new T.Shape(), p = Math.PI * 2 / d; for (let i = 0; i < d; i++) { const a = i * p; for (const [f, q] of [[0, 0], [0.20, 0], [0.30, 1], [0.62, 1], [0.72, 0]]) { const R1 = r + q * hd, t = a + f * p; if (i === 0 && f === 0) s.moveTo(R1, 0); else s.lineTo(Math.cos(t) * R1, Math.sin(t) * R1); } } s.closePath();
  if (trou) { const h = new T.Path(); h.absarc(0, 0, trou, 0, Math.PI * 2, true); s.holes.push(h); }
  if (bras) { const r1 = r * 0.36, r2 = r * 0.80; for (let i = 0; i < bras; i++) { const a = i / bras * Math.PI * 2, e = Math.PI / bras; const h = new T.Path(), d1 = e - 0.16 * r / r1 * 0.5, d2 = e - 0.10; h.absarc(0, 0, r2, a - d2, a + d2, false); h.absarc(0, 0, r1, a + d1, a - d1, true); h.closePath(); s.holes.push(h); } }
  return G.plaque(s, ep, Math.min(0.012, ep * 0.2), 10);
};
G.rivet = (r) => G.simple && r < grainDe() * 4 ? G.tour([[r, 0], [0, r * 0.7]], 5, 0) : G.tour([[r, 0], [r * 0.92, r * 0.34], [r * 0.6, r * 0.62], [0, r * 0.74]], G.simple ? 6 : 10, 0);
G.boulon = (r, h) => { const s = new T.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283185; if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(r, 0); } s.closePath(); const g = G.plaque(s, h || r * 0.8, r * 0.16); g.rotateX(-Math.PI / 2); return g; };
G.tore = (R1, r, a, b) => { const g = new T.TorusGeometry(R1, r, pans(r, Math.min(a || 12, b || 32), 5), pans(R1 + r, Math.max(a || 12, b || 32))), uv = g.attributes.uv, H = [], k = Math.max(1, Math.round(r * 12)) / 2; for (let i = 0; i < uv.count; i++) H.push(uv.getX(i) * R1 * 6.28, uv.getY(i) * k); g.setAttribute('aH', new T.Float32BufferAttribute(H, 2)); g.setAttribute('aF', new T.Float32BufferAttribute(new Float32Array(uv.count), 1)); g.deleteAttribute('uv'); return g; };

/* raccourci : maille(geo, encre, [x,y,z], [rx,ry,rz], échelle) */
FC.maille = function (g, m, p, r, e) { const x = new T.Mesh(g, m && m.isMaterial ? m : FC.encre(m)); if (p) x.position.set(p[0], p[1], p[2]); if (r) x.rotation.set(r[0], r[1], r[2]); if (e) { if (e.length) x.scale.set(e[0], e[1], e[2]); else x.scale.setScalar(e); } return x; };
FC.groupe = function (enfants, mobile) { const g = new T.Group(); for (const e of enfants || []) if (e) g.add(e); if (mobile) g.userData.mobile = true; return g; };
/* outils communs aux modèles et aux décors : E(couleur, matière, plus), piv(nom, position, enfants) = pivot nommé, nu(maille) = sans contour */
const E = (c, m, o) => FC.encre(Object.assign({ couleur: c, matiere: m || 'lisse' }, o)), piv = (nom, pos, enf) => { const x = FC.groupe(enf, true); x.userData.nom = nom; if (pos) x.position.set(...pos); return x; }, nu = (m) => { m.userData.sansTrait = true; return m; };
FC.outilsModele = { G, M: FC.maille, g: FC.groupe, E, piv, nu, ENCRE: '#17121c' };
})(typeof window !== 'undefined' ? window : globalThis);
