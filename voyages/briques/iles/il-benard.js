/* Les Îles de la casserole · banc « benard » : deux bassins jumeaux entre une plaque chaude et une plaque froide.
   Calcul : il-convection-plaques.js (une tranche à deux dimensions, étirée ici en profondeur pour l'œil).
   Couleurs conventionnelles : bleu = plus froid que le milieu, or = plus chaud. */
(function (IL) {
  'use strict';
  const N = IL.noyau, borne = N.borne;
  const PALETTE = `
vec3 duo(float t){ t = clamp(t, 0., 1.); vec3 m = vec3(.020, .012, .034);
  if (t < .5){ float u = 1. - t * 2.; return u < .28 ? mix(m, vec3(.012, .042, .17), u / .28) : u < .66 ? mix(vec3(.012, .042, .17), vec3(.040, .30, .72), (u - .28) / .38) : mix(vec3(.040, .30, .72), vec3(.62, 1.15, 1.45), (u - .66) / .34); }
  float u = t * 2. - 1.; return u < .26 ? mix(m, vec3(.20, .022, .026), u / .26) : u < .60 ? mix(vec3(.20, .022, .026), vec3(1.15, .21, .022), (u - .26) / .34) : mix(vec3(1.15, .21, .022), vec3(2.7, 1.55, .42), (u - .60) / .40); }
`;
  const SCENE = () => IL.vueB.HEAD + window.VGL.GLSL.bruit + PALETTE + `in vec2 vUv; out vec4 o;
uniform vec3 uOeil, uD, uX, uY; uniform vec2 uTan; uniform float uDec, uT, uLiquide, uRelief; uniform vec2 uChaud, uForce; uniform vec4 uBa[2]; uniform float uPiles; uniform sampler2D uV, uCiel, uBois, uBasalte;
const float PR = .24, EP = .13, DB = .10; const vec3 SOL = ${'vec3(-.18,.41,-.894)'};
vec3 ciel(vec3 d, float l){ return textureLod(uCiel, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5), l).rgb; }
bool boite(vec3 p, vec3 d, vec3 c, vec3 h, inout float t, out vec3 n){ vec3 i = 1. / d, a = (c - h - p) * i, b = (c + h - p) * i, lo = min(a, b), hi = max(a, b); float t0 = max(lo.x, max(lo.y, lo.z)), t1 = min(hi.x, min(hi.y, hi.z)); if (t0 > t1 || t0 < 1e-3 || t0 > t) return false; t = t0; n = -sign(d) * step(lo.yzx, lo.xyz) * step(lo.zxy, lo.xyz); return true; }
vec4 lu(vec2 x, int b){ float e = .5 / float(textureSize(uV, 0).y); vec2 u = vec2(x.x * .5, clamp(x.y, 2. * e, 1. - 2. * e) * .5 + float(b) * .5); return texture(uV, u); }
vec3 champ(vec3 q, int b, vec3 n, vec3 d, vec3 fond, float lod){ // q : repère du bassin, x 0..2, y 0..1
  vec4 v = lu(q.xy, b); float ny = float(textureSize(uV, 0).y) * .5; vec2 g = v.yz * ny * .5; vec3 L = normalize(vec3(-.45, .75, .65)); vec3 c;
  if (uLiquide > .5){ // liquide : la courbure de l'indice trace des filets clairs et sombres
    float e = 1.6 / ny; float lap = lu(q.xy + vec2(e, 0.), b).x + lu(q.xy - vec2(e, 0.), b).x + lu(q.xy + vec2(0., e), b).x + lu(q.xy - vec2(0., e), b).x - 4. * v.x; float s = clamp(1. - lap * 26. + g.x * .030, .22, 2.6); c = fond * vec3(.34, .72, .74) * s + vec3(.008, .050, .058) * (.6 + .4 * s); }
  else { vec3 nn = normalize(vec3(-g * .055 * uRelief, 1.)); float li = .60 + .62 * max(0., dot(nn, L)); float sp = pow(max(0., dot(reflect(vec3(0., 0., -1.), nn), L)), 26.); c = duo(v.x) * li + vec3(.8, .85, 1.) * sp * .055; }
  return c; }
vec3 metal(vec3 p, vec3 d, vec3 n, vec3 teinte, float rug){ vec3 r = reflect(d, n); return (ciel(r, rug) * .75 + ciel(r + vec3(0., .3, .2), 5.) * .35) * teinte; }
vec3 pied(vec3 p, vec3 d, vec3 n){ return metal(p, d, n, vec3(.92, .62, .28), 2.2) + vec3(.03, .018, .006); }
// plaque : cuivre rougi si elle chauffe, acier givré si elle refroidit ; y est mesuré depuis la face mouillée
vec3 plaque(vec3 p, vec3 q, vec3 d, vec3 n, float chaud, float force, float y){ float g = fbm3(p.xy * vec2(9., 60.) + p.z * 7.), k = exp(-y / .045);
  if (chaud > .5){ vec3 c = metal(p, d, n, vec3(.80, .36, .17), 2.6) * (.62 + .5 * g); return c + vec3(3.0, .62, .07) * k * (.30 + .5 * g) * force + vec3(.7, .09, .008) * exp(-y / .11) * .35 * force; }
  // acier froid, brossé, avec un voile de givre lisse qui s'épaissit vers la face mouillée
  float br = fbm3(p.xy * vec2(3., 170.) + p.z * vec2(2., 90.)), ecl = .42 + .62 * max(0., dot(n, normalize(vec3(-.3, .8, .5)))); vec3 c = metal(p, d, n, vec3(.42, .50, .56), 2.6) * (.86 + .22 * br) + vec3(.030, .042, .055) * ecl;
  float giv = clamp(.14 + .80 * exp(-y / .040), 0., 1.); c = mix(c, vec3(.50, .64, .76) * ecl * (.96 + .08 * br), giv * .80); return c + vec3(.03, .17, .32) * k * force; }
vec3 loin(vec3 p, vec3 d){ return ciel(d, 1.4); }
bool trace(vec3 p, vec3 d, inout float t, out vec3 c, float lod){ bool ok = false; vec3 n; c = vec3(0.);
  for (int b = 0; b < 2; b++){ vec3 o3 = uBa[b].xyz; float x0 = t; 
    if (boite(p, d, o3 + vec3(0., .5 + EP * .5, 0.), vec3(1. + DB, EP * .5, PR + DB), t, n)){ vec3 x = p + d * t; c = plaque(x, x - o3, d, n, 1. - uChaud[b], uForce[b], n.y < -.5 ? 0. : x.y - o3.y - .5); ok = true; }
    if (boite(p, d, o3 - vec3(0., .5 + EP * .5, 0.), vec3(1. + DB, EP * .5, PR + DB), t, n)){ vec3 x = p + d * t; c = plaque(x, x - o3, d, n, uChaud[b], uForce[b], n.y > .5 ? 0. : o3.y - .5 - x.y); ok = true; }
    if (boite(p, d, o3, vec3(1., .5, PR), t, n)){ vec3 x = p + d * t, q = x - o3 + vec3(1., .5, 0.); if (abs(n.x) > .5) q.x = n.x > 0. ? 1.995 : .005; vec3 f = loin(x, d); if (d.y < 0. && uLiquide > .5){ float u = -x.y / d.y; vec3 w = x + d * u; if (w.z > -3.4) f = pow(textureLod(uBois, w.xz * .36, 3.).rgb, vec3(2.2)) * vec3(.9, .6, .5); }
      c = champ(q, b, n, d, f, lod); if (abs(n.x) > .5) c *= .55; float F = .035 + .8 * pow(1. - abs(dot(n, d)), 5.); c += ciel(reflect(d, n), 1.5) * F * .55; vec2 a = min(q.xy, vec2(2., 1.) - q.xy); if (abs(n.z) > .5) c *= .72 + .28 * smoothstep(0., .02, a.x); ok = true; }
    for (int k = 0; k < 4; k++){ vec3 s = vec3(k < 2 ? -1. : 1., 0., (k & 1) == 0 ? -1. : 1.); if (boite(p, d, o3 + vec3(s.x * (1. + DB * .5), 0., s.z * (PR + DB * .5)), vec3(.013, .5, .013), t, n)){ c = pied(p + d * t, d, n); ok = true; }
      float bas = b == 0 ? o3.y - .5 - EP : (uPiles > .5 ? uBa[1].y - uBa[0].y - 1. - 2. * EP : o3.y - .5 - EP); vec3 ce = o3 + vec3(s.x * (.86), -.5 - EP - bas * .5, s.z * PR * .8); if (boite(p, d, ce, vec3(.022, bas * .5, .022), t, n)){ c = pied(p + d * t, d, n); ok = true; } } }
  return ok; }
void main(){ vec2 q = vUv * 2. - 1.; vec3 d = normalize(uD + uX * q.x * uTan.x + uY * (q.y - uDec) * uTan.y), p = uOeil, c; float t = 1e9;
  if (!trace(p, d, t, c, 0.)){ if (d.y < 0.){ float u = -p.y / d.y; vec3 x = p + d * u; float l = length(x.xz); if (x.z > -3.6){
        vec3 b = pow(textureLod(uBois, x.xz * .36 + vec2(.37, .1), clamp(log2(l * .9 + .6) + 1.6, 0., 5.)).rgb, vec3(2.2)); b = mix(vec3(dot(b, vec3(.35, .5, .15))), b, .62) * vec3(.44, .36, .31);
        float om = 1.; for (int k = 0; k < 2; k++){ if (k == 1 && uPiles > .5) break; vec2 z = x.xz - uBa[k].xz - vec2(.0, .55); vec2 w = max(abs(z) - vec2(1.05, .75), 0.); om *= mix(.30, 1., smoothstep(0., .85, length(w))); }
        vec3 lu2 = vec3(0.); for (int k = 0; k < 2; k++){ vec2 z = x.xz - uBa[k].xz; float dd = length(max(abs(z) - vec2(1., PR), 0.)); lu2 += (uChaud[k] > .5 ? vec3(1.5, .34, .05) : vec3(.05, .16, .24)) * uForce[k] * exp(-dd * 2.6) / (1. + (uBa[k].y - .7) * (uBa[k].y - .7) * 6.); }
        c = b * (vec3(3.3, 1.95, .95) * om + vec3(.30, .33, .42) * .9 + lu2 * 2.2); vec3 r = reflect(d, normalize(vec3((b.r - .05) * .16, 1., 0.))); float F = .030 + .50 * pow(1. - max(0., -d.y), 5.); float t2 = 1e9; vec3 e; if (!trace(x + vec3(0., 1e-3, 0.), r, t2, e, 2.)) e = min(ciel(r, 4.), vec3(1.8, 1., .5)); c += min(e, vec3(1.5, 1.1, .9)) * F * .7; c = mix(ciel(d, 1.4), c, smoothstep(-3.6, -3.5, x.z)); } else c = ciel(d, 1.4); }
    else c = ciel(d, 1.4); }
  o = vec4(c, 1.); }`;
  const GRAIN_V = () => IL.vueB.HEAD + `uniform sampler2D uX, uQ; uniform mat4 uVP; uniform vec4 uBa[2]; uniform vec2 uPix; uniform float uPx, uTrait, uLiquide; uniform int uGX; out float vA; out vec2 vB; const float PR = .243;
void main(){ int i = gl_InstanceID, k = gl_VertexID; vec4 p = texelFetch(uX, ivec2(i % uGX, i / uGX), 0); int b = (i % uGX) & 1, ny = textureSize(uQ, 0).y / 2; ivec2 c = clamp(ivec2(p.xy * float(ny)), ivec2(0), ivec2(ny * 2 - 1, ny - 1)); vec2 v = texelFetch(uQ, c + ivec2(0, b * ny), 0).xy; float s = fract(sin(float(i) * 12.99) * 43758.5);
  vec2 A = clamp(p.xy - v * uTrait, vec2(.004), vec2(1.996, .996)); vec3 o3 = uBa[b].xyz - vec3(1., .5, 0.); vec4 a = uVP * vec4(o3 + vec3(A, PR), 1.), z = uVP * vec4(o3 + vec3(p.xy, PR), 1.); vec2 pa = a.xy / a.w / uPix, pb = z.xy / z.w / uPix, u = pb - pa; float l = length(u); u = l > .01 ? u / l : vec2(0., 1.);
  vec2 q = vec2(k & 1, k >> 1) * 2. - 1.; float r = uPx * (.55 + .5 * s); gl_Position = vec4((q.y > 0. ? pb + u * r : pa - u * r) * uPix + vec2(-u.y, u.x) * q.x * r * uPix, 0., 1.); vB = q; vA = smoothstep(0., .08, p.z) * (1. - smoothstep(.88, 1., p.z)) * (.25 + .55 * s) * (.35 + .65 * smoothstep(0., .05, length(v))) * (uLiquide > .5 ? .55 : .55); }`;
  const GRAIN_F = () => IL.vueB.HEAD + `in float vA; in vec2 vB; out vec4 o; void main(){ float f = vA * (1. - vB.x * vB.x) * (.45 + .55 * vB.y); o = vec4(vec3(1., .95, .88) * f, 0.); }`;

  const DEPARTS = [
    { id: 'ouverture', nom: 'Le même feu, retourné', phrase: 'Chauffé par le bas, tout tourne. Chauffé par le haut, rien ne bouge.', Ra: 3e6, Pr: 7, autre: 'sens', avance: 2200 },
    { id: 'seuil', nom: 'Le seuil', phrase: 'Presque la même chaleur : l’un s’éveille, l’autre se rendort.', Ra: 3000, Pr: 7, autre: 'seuil', ampl: 0.12, avance: 200 },
    { id: 'rouleaux', nom: 'Les rouleaux sages', phrase: 'Des rouleaux réguliers, côte à côte ; plus épais, le jumeau ralentit.', Ra: 6e4, Pr: 7, autre: 'epais', avance: 1500 },
    { id: 'vif', nom: 'La foule des panaches', phrase: 'Beaucoup de chaleur : des panaches naissent, se heurtent, se fondent.', Ra: 4e7, Pr: 4, autre: 'contraste', avance: 1500 },
    { id: 'sirop', nom: 'Le sirop et le métal', phrase: 'Le même élan dans un liquide épais et dans un métal fondu.', Ra: 1e6, Pr: 100, autre: 'metal', avance: 1500 },
  ];
  const AUTRES = [['sens', 'Chauffé par le haut'], ['seuil', 'Deux fois moins de contraste'], ['contraste', 'Cent fois moins de contraste'], ['epais', 'Dix fois plus épais'], ['metal', 'Un métal fondu']];
  const puissance = (x) => { const e = Math.floor(Math.log10(x)), m = x / 10 ** e, h = String(e).replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]); return x < 1e4 ? String(Math.round(x)).replace(/(\d)(\d{3})$/, '$1 $2') : m.toFixed(1).replace('.', ',') + ' × 10' + h; };

  const sources = () => ({ scene: [null, SCENE(), 'benard'], grain: [GRAIN_V(), GRAIN_F(), 'benard grains'], ciel: [null, IL.vueB.CIEL(), 'ciel'], fxaa: [null, IL.vueB.FXAA, 'fxaa'] });
  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 1.7e6 }), canvas = toile.canvas, V = IL.vueB;
    const R = { depart: 'ouverture', Ra: 3e6, Pr: 7, autre: 'sens', regard: 'chaleur', vitesse: 1, traceurs: true, relief: 1 };
    const cam = { cible: [0, 0, 0], dist: 6, azimut: 0.10, elev: 0.13, fov: 0.55, decale: 0 };
    let zoom = 1, C, gl, P, T, S, tx, etages = null, taille = { w: 2, h: 2, k: 1 }, css = [390, 844], dort = false, enPause = false, retard = 0, temps = 0, avance = 0, outil = 'chaud', sauvegarde = null, nuT = 0, vao = null, garde = 0;
    const ny = () => ({ eco: 80, normal: 160, beau: 160 })[ctx.qualite.niveau] || 160;
    function lois() { const a = { Ra: R.Ra, Pr: R.Pr, bas: 1 }, b = Object.assign({}, a); if (R.autre === 'sens') b.bas = 0; else if (R.autre === 'seuil') b.Ra = a.Ra / 2; else if (R.autre === 'contraste') b.Ra = a.Ra / 100; else if (R.autre === 'epais') { b.Ra = a.Ra / 10; b.Pr = a.Pr * 10; } else if (R.autre === 'metal') { b.Pr = 0.05; b.Ra = a.Ra; } S.lois = [a, b]; }
    function monter() { C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'benard', restaure() { etages = null; vao = null; construire(sauvegarde); } }); if (!C) throw new Error('WebGL 2 absent'); construire(null); }
    function construire(e) {
      gl = C.gl; S = IL.plaques.creer(C, { ny: ny(), lignes: ctx.qualite.niveau === 'eco' ? 24 : 44 }); P = {}; const so = sources(); for (const k in so) P[k] = C.programme(...so[k]); T = window.TIRAGE.creer(C, { niveaux: 6 });
      tx = { bois: C.texture(1, 1, { donnees: new Uint8Array([120, 74, 34, 255]) }), ciel: C.cible(2048, 1024, { format: 'rgba16f', repete: true }) }; C.passe(P.ciel, tx.ciel, {}); gl.bindTexture(gl.TEXTURE_2D, tx.ciel.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      IL.chargerB('chene').then((im) => { if (C && !C.perdu) { C.liberer(tx.bois); tx.bois = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); } }).catch(() => {});
      if (e) { S.restaurer(e); } else appliquer(R.depart);
    }
    function appliquer(id) { const d = DEPARTS.find((x) => x.id === id); if (!d) return; R.depart = id; R.Ra = d.Ra; R.Pr = d.Pr; R.autre = d.autre; lois(); const pret = IL.departsB && IL.departsB['benard-' + id]; S.neuf(4, d.ampl || 0.03); avance = d.avance; if (pret && S.preparer(pret)) avance = 0; ctx.emettre('neuf'); ctx.emettre('reglages'); }
    function tampons(w, h) { if (etages && etages.w === w && etages.h === h) return; if (etages) { C.liberer(etages.scene); C.liberer(etages.ldr); } T.taille(w, h); etages = { w, h, scene: T.scene(), ldr: C.cible(w, h, { format: 'rgba8' }) }; }
    const ba = new Float32Array(8);
    function cadrer(w, h) {
      const a = w / h, piles = a < 1.15, m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, ty = Math.tan(cam.fov / 2), libre = Math.max(0.55, 1 - (m.haut + m.bas) / css[1]);
      if (piles) { ba.set([0, 0.71, 0, 0, 0, 2.27, 0, 0]); cam.cible = [0, 1.47, 0]; cam.dist = Math.max(1.27 / (ty * a), 2.0 / (ty * libre)) / zoom + 0.35; } else { ba.set([-1.24, 0.71, 0, 0, 1.24, 0.71, 0, 0]); cam.cible = [0, 0.68, 0]; cam.dist = Math.max(2.55 / (ty * a), 1.12 / (ty * libre)) / zoom + 0.35; }
      cam.decale = (m.bas - m.haut) / css[1] * 0.9; return Object.assign(N.camera(cam, a), { piles });
    }
    function dessiner(w, h, sortie, k) {
      const c = cadrer(w, h), liq = R.regard === 'liquide' ? 1 : 0; gl.useProgram(P.scene.p); gl.uniform4fv(P.scene.u.uBa, ba);
      C.passe(P.scene, etages.scene, { uOeil: c.oeil, uD: c.avant, uX: c.droite, uY: c.haut, uTan: c.tan, uDec: c.decale, uT: temps, uLiquide: liq, uRelief: R.relief, uChaud: S.lois.map((l) => l.bas), uForce: S.lois.map((l) => borne(0.35 + (Math.log10(l.Ra) - 3) * 0.16, 0.35, 1.1)), uPiles: c.piles ? 1 : 0, uV: S.vue, uCiel: tx.ciel, uBois: tx.bois });
      if (R.traceurs) { if (!vao) vao = gl.createVertexArray(); gl.bindVertexArray(vao); C.versCible(etages.scene); C.melange('add'); C.utiliser(P.grain, { uX: S.grains, uQ: S.champ, uVP: c.vp, uPix: [2 / w, 2 / h], uPx: Math.max(0.9, k), uTrait: 0.16, uLiquide: liq, uGX: S.grainesX }); gl.uniform4fv(P.grain.u.uBa, ba); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.grainesX * S.grainesY); C.melange(null); }
      T.composer(etages.scene, etages.ldr, { courbe: 'aces', expo: 0.66, halo: 0.6, seuil: [1.0, 3.0], vignette: 0.42, t: temps }); C.passe(P.fxaa, sortie, { uT: etages.ldr, uTx: [1 / w, 1 / h] });
    }

    /* gestes : le doigt sur le liquide y dépose de la chaleur (ou du froid) ; ailleurs il tourne la scène ; deux doigts rapprochent */
    const doigts = new Map(); let ecart = 0, tourne = false;
    function viser(px, py) { const r = hote.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = 1 - (py - r.top) / r.height * 2, c = cadrer(taille.w, taille.h), d = [0, 1, 2].map((i) => c.avant[i] + c.droite[i] * x * c.tan[0] + c.haut[i] * (y - c.decale) * c.tan[1]), t = (0.24 - c.oeil[2]) / d[2], X = c.oeil[0] + d[0] * t, Y = c.oeil[1] + d[1] * t; for (let b = 0; b < 2; b++) { const u = X - ba[b * 4] + 1, v = Y - ba[b * 4 + 1] + 0.5; if (u > 0 && u < 2 && v > 0 && v < 1) return { b, x: u, y: v }; } return null; }
    const bas = (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); try { hote.setPointerCapture(e.pointerId); } catch (_) {} if (doigts.size === 2) { S.doigt = null; tourne = false; const q = [...doigts.values()]; ecart = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); return; } const v = viser(e.clientX, e.clientY); if (v && outil !== 'regard') { ctx.emettre('geste'); S.doigt = { b: v.b, x: v.x, y: v.y, r: 0.075, f: outil === 'chaud' ? 0.10 : -0.10 }; } else tourne = true; };
    const bouge = (e) => { const p = doigts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (doigts.size === 2) { const q = [...doigts.values()], n = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (ecart > 10 && n > 10) zoom = borne(zoom * n / ecart, 0.6, 3.5); ecart = n; return; } if (S.doigt) { const v = viser(e.clientX, e.clientY); if (v && v.b === S.doigt.b) { S.doigt.x = v.x; S.doigt.y = v.y; } } else if (tourne) { cam.azimut = borne(cam.azimut - dx * 0.005, -0.9, 0.9); cam.elev = borne(cam.elev + dy * 0.004, 0.02, 0.7); } };
    const fin = (e) => { if (!doigts.delete(e.pointerId)) return; if (S && S.doigt) { S.doigt = null; ctx.emettre('action'); } tourne = false; };
    const roue = (e) => { e.preventDefault(); zoom = borne(zoom * Math.exp(-e.deltaY * 0.001), 0.6, 3.5); };
    hote.style.touchAction = 'none'; hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', bouge); hote.addEventListener('pointerup', fin); hote.addEventListener('pointercancel', fin); hote.addEventListener('wheel', roue, { passive: false });
    monter();

    const inst = {
      taille(l, h, dpr) { css = [l, h]; taille = toile.tailler(l, h, dpr, ctx.qualite.echelle); if (!C.perdu) tampons(taille.w, taille.h); },
      image(t, dt) { if (dort || !C || C.perdu) return; tampons(taille.w, taille.h); temps = t % 3600;
        if (avance > 0) { const k = Math.min(avance, inst.lot || 8); S.avancer(k); avance -= k; } else if (!enPause) { retard = Math.min(retard + dt * R.vitesse, 0.14); const p = 1 / 60; let n = 0; while (retard >= p && n < 8) { retard -= p; n++; } if (n) S.avancer(n); }
        if (t - nuT > 2.5 && !enPause) { nuT = t; S.nusseltBientot(); } if (t - garde > 30 && !S.doigt) { garde = t; S.etatBientot().then((e) => { if (e) sauvegarde = e; }); }
        dessiner(taille.w, taille.h, null, taille.k); if (ctx.son.ambiance) ctx.son.ambiance('eau', enPause ? 0 : 0.4); },
      pause(o) { enPause = !!o; }, enPause: () => enPause,
      regler(cle, v) { if (cle === 'Ra') { R.Ra = Math.pow(10, v); lois(); } else if (cle === 'Pr') { R.Pr = Math.pow(10, v); lois(); } else if (cle === 'autre') { R.autre = v; lois(); } else if (cle in R) R[cle] = v; },
      reglages() { const c = (cle, nom, min, max, pas, valeur, groupe) => ({ cle, nom, type: 'curseur', min, max, pas, valeur, groupe }); return [c('Ra', 'Force de la chaleur', 3, 7.7, 0.1, Math.log10(R.Ra), 'principal'), { cle: 'autre', nom: 'Le jumeau est', type: 'choix', options: AUTRES.map(([id, nom]) => ({ id, nom })), valeur: R.autre, groupe: 'principal' }, { cle: 'regard', nom: 'Regard', type: 'choix', options: [{ id: 'chaleur', nom: 'La chaleur' }, { id: 'liquide', nom: 'Le liquide' }], valeur: R.regard, groupe: 'principal' }, c('Pr', 'Épaisseur du liquide', -1, 2.3, 0.1, Math.log10(R.Pr), 'avance'), c('vitesse', 'Vitesse du temps', 0.25, 3, 0.25, R.vitesse, 'temps'), c('relief', 'Relief de la chaleur', 0, 2, 0.1, R.relief, 'vue'), { cle: 'traceurs', nom: 'Traits du courant', type: 'bascule', valeur: R.traceurs, groupe: 'vue' }]; },
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase })), appliquer,
      outils: () => [['regard', 'Tourner', '<circle cx="12" cy="12" r="7.500"/><path d="M4.500 12c3 2.600 12 2.600 15 0M12 4.500c-3 3-3 12 0 15"/>'], ['chaud', 'Réchauffer', '<path d="M12 20V5M7 10l5-5 5 5"/>'], ['froid', 'Refroidir', '<path d="M12 4v15M7 14l5 5 5-5"/>']].map(([id, nom, d]) => ({ id, nom, actif: outil === id, icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">' + d + '</svg>' })), outil(id) { outil = id; },
      legende: () => { const f = (x) => (x < 1.15 ? 'comme la seule conduction' : x.toFixed(x < 10 ? 1 : 0).replace('.', ',') + ' fois la conduction'); return 'Ra ' + puissance(S.lois[0].Ra) + (S.lois[1].Ra !== S.lois[0].Ra ? ' et ' + puissance(S.lois[1].Ra) : '') + '. Chaleur transportée : ' + f(S.nu[0]) + ' ; ' + f(S.nu[1]); },
      etatBientot: () => S.etatBientot().then((sim) => (sim ? { v: 1, banc: 'benard', R: Object.assign({}, R), cam: { azimut: cam.azimut, elev: cam.elev, zoom }, sim } : null)),
      etat: () => ({ v: 1, banc: 'benard', R: Object.assign({}, R), cam: { azimut: cam.azimut, elev: cam.elev, zoom }, sim: S.etat() }),
      restaurer(e) { if (!e) return; if (e.R) Object.assign(R, e.R); if (e.cam) { cam.azimut = e.cam.azimut; cam.elev = e.cam.elev; zoom = e.cam.zoom; } avance = 0; if (e.sim) S.restaurer(e.sim); ctx.emettre('neuf'); ctx.emettre('reglages'); },
      actif(o) { dort = !o; },
      async photo(l) { const w0 = taille.w, h0 = taille.h, w = Math.min(l || 2048, C.caps.maxTexture), h = Math.round(w * h0 / w0), c0 = document.createElement('canvas'); c0.width = w; c0.height = h; tampons(w, h); const s = C.cible(w, h, { format: 'rgba8' }); dessiner(w, h, s, taille.k * w / w0); const d = C.lire(s), im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c0.getContext('2d').putImageData(im, 0, 0); C.liberer(s); tampons(w0, h0); return c0; },
      detruire() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', bouge); hote.removeEventListener('pointerup', fin); hote.removeEventListener('pointercancel', fin); hote.removeEventListener('wheel', roue); if (C) { S.detruire(); C.toutLiberer(); const x = gl.getExtension('WEBGL_lose_context'); C.perdu = true; if (C.garde && C.garde.detruire) C.garde.detruire(); x && x.loseContext(); } canvas.remove(); C = null; },
      get plaques() { return S; }, get gl() { return C; }, get zoom() { return zoom; }, get camera() { return cam; },
    };
    return inst;
  }
  IL.bancs.benard = { id: 'benard', nom: 'Les deux plaques', phrase: 'Le même liquide, chauffé par le bas ou par le haut : l’un danse, l’autre dort.', creer, contexte: { depth: false, alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false },
    programmes: () => Object.values(sources()).concat(IL.noyau.tirages()) };
})(window.IL);
