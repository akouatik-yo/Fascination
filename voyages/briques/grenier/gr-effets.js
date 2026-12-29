/* La Compagnie du Grenier · gr-effets.js : vapeur, fumée, eau, catastrophes de dessin animé et petites choses du quotidien.
 *
 *  const E = GR.effets(V, { R })              (branché tout seul à la préparation du rendu : V.effets)
 *    E.emettre(genre, { x,y,z, vx,vy,vz, force:0..1, couleur, texte, rayon })
 *      genre : bouffee fumee vapeur poussiere purge rond etincelles eclats etoiles explosion suie mot confettis
 *              plouf rides gouttes embrun feuilles papillons neige pluie lucioles coeurs artifice
 *    E.vapeur(idTrain, {x,y,z, vx,vy,vz}, debit)   un panache à la main (les trains du monde fument déjà seuls)
 *    E.pas(dt)   seulement si créé avec { auto:false } · E.vider() · E.mesures() · E.ambiance = true|false
 *
 *  Tout tient en UN appel de dessin : des vignettes tournées vers la vue (ou couchées au sol), triées de loin en près,
 *  sans écrire la profondeur ni en copier. Aucun éclair : tout gonfle en 0,15 s au moins, et les surprises sont comptées.
 */
(function (R) {
'use strict';
const GR = R.GR = R.GR || {}, T = R.THREE, PI = Math.PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
const al = Math.random, entre = (a, b) => a + (b - a) * al(), moins = () => al() - .5, un = (L) => L[al() * L.length | 0];
const teintes = new Map(), rvb = (c) => { let r = teintes.get(c); if (!r) { const n = parseInt(String(c).slice(1), 16); r = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; teintes.set(c, r); } return r; };
const MAX = 600;
/* genres de vignettes */
const VOLUTE = 0, ETINCELLE = 1, ETOILE = 2, ECLAT = 3, CONFETTI = 4, FEUILLE = 5, PAPILLON = 6, FLOCON = 7, GOUTTE = 8, LUCIOLE = 9, COEUR = 10, RIDE = 11, ROND = 12, FEU = 13, SUIE = 14, MOT = 15, VOILE = 16;

const VERT = `precision highp float; precision highp int;
uniform mat4 viewMatrix, projectionMatrix; uniform float uTemps;
in vec3 position; in vec4 iP; in vec4 iQ; in vec4 iC; in vec4 iV;
out vec2 vQ; out vec4 vC; flat out int vK; flat out vec2 vS; flat out vec4 vM;
void main(){
  int k = int(iQ.x + .5); vK = k; vS = vec2(iQ.z, iQ.y); vC = iC; vM = iV; vec2 q = position.xy; vQ = q; float r = iP.w; vec4 c = viewMatrix * vec4(iP.xyz, 1.);
  if (k == ${RIDE} || k == ${SUIE}) { /* couchées : elles restent à plat dans le monde */
    float a = iQ.w; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + vec3(p.x, 0., p.y) * r, 1.); gl_Position.z -= .0006 * gl_Position.w; return; }
  if (k == ${ROND}) { c.xy += q * vec2(r, r * .62); gl_Position = projectionMatrix * c; return; }
  if (k == ${MOT}) { c.xy += q * vec2(r * 2.6, r * .86); c.xyz *= 1. - min(.3, 9. / max(1., -c.z)); gl_Position = projectionMatrix * c; return; }
  vec2 p = q;
  if (iV.w > .001) { vec3 d = (viewMatrix * vec4(iV.xyz, 0.)).xyz; float l = length(d.xy); vec2 u = l > .01 ? d.xy / l : vec2(0., 1.); float e = 1. + min(l * iV.w, 3.); p = u * q.x * e + vec2(-u.y, u.x) * q.y; }
  else if (k != ${VOLUTE} && k != ${FEU} && k != ${LUCIOLE} && k != ${VOILE} && k != ${COEUR} && k != ${PAPILLON}) { float a = iQ.w; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; }
  if (k == ${CONFETTI} || k == ${FEUILLE}) p.x *= .25 + .75 * abs(cos(iQ.w * 1.7 + iQ.z * 9.));
  c.xy += p * r; gl_Position = projectionMatrix * c;
}`;
const FRAG = `precision highp float; precision highp int;
uniform vec3 uTonJour, uTonOmbre, uTonSoleil, uL; uniform float uNuit, uTemps, uNeon; uniform sampler2D uMots;
in vec2 vQ; in vec4 vC; flat in int vK; flat in vec2 vS; flat in vec4 vM; out vec4 sortie;
float plein(float d){ float w = max(fwidth(d), 1e-3); return 1. - smoothstep(-w, w, d); }
void main(){
  vec2 q = vQ; float u = vS.y, s = vS.x, a = 0.; vec3 c = vC.rgb; vec3 encre = vec3(.17, .09, .16); int k = vK;
  if (k == ${MOT}) { float n = floor(s + .5); vec2 t = vec2((mod(n, 2.) + q.x * .5 + .5) / 2., (floor(n / 2.) + .5 - q.y * .5) / 12.); vec4 m = texture(uMots, t); sortie = m * vC.a; if (sortie.a < .01) discard; return; }
  float jour = 1. - .45 * uNuit;
  if (k == ${VOLUTE} || k == ${FEU}) {
    /* quatre lobes qui roulent : le plus en avant donne son relief, d'où les volutes */
    float d = 9., h = -9.; vec3 n = vec3(0., 0., 1.); float tour = vM.x * 0. + s * 6.28 + u * (s > .5 ? 1.7 : -1.7);
    for (int i = 0; i < 4; i++) { float f = float(i), an = tour + f * 2.09; vec2 o = i == 3 ? vec2(.04, .06) : vec2(cos(an), sin(an)) * (.4 + .05 * sin(s * 31. + f * 5.)); float rr = i == 3 ? .6 : .46 + .09 * sin(s * 17. + f * 2.3);
      vec2 e = q * (k == ${FEU} ? 1. + .15 * sin(atan(q.y, q.x) * 7. + s * 20. + u * 11.) : 1.) - o; float l = length(e); d = min(d, l - rr); if (l < rr) { float z = sqrt(rr * rr - l * l), zz = z + (i == 3 ? .12 : .07 * sin(an * 1.3 + f)); if (zz > h) { h = zz; n = vec3(e, z) / rr; } } }
    if (k == ${VOLUTE} && u > .45) { float t = (u - .45) / .55; for (int i = 0; i < 3; i++) { float f = float(i), an = s * 12. + f * 2.2; vec2 o = vec2(cos(an), sin(an)) * (1.12 - .3 * t); d = max(d, .2 + t * (.5 + .08 * f) - length((q - o) * vec2(1., 1.15))); } }
    a = plein(d); if (a < .01) discard;
    float w = fwidth(dot(n, uL)) + .02, l = dot(n, uL);
    if (k == ${FEU}) { /* boule de feu : trois aplats qui suivent le relief des lobes, puis tout rougit */
      float v = dot(n, normalize(vec3(-.15, .1, 1.))) - u * .55 + .07 * sin(q.x * 9. + s * 20. + u * 9.) * sin(q.y * 8. - u * 7.);
      c = mix(vec3(.8, .19, .11), vec3(1., .5, .1), smoothstep(.2 - w, .2 + w, v)); c = mix(c, vec3(1., .78, .2), smoothstep(.56 - w, .56 + w, v)); c = mix(c, vec3(1., .91, .5), smoothstep(.78 - w, .78 + w, v)); c = mix(c, vec3(.78, .2, .08), smoothstep(-.06, -.03, d) * .45); }
    else {
      vec3 ombre = c * mix(uTonOmbre, vec3(.86, .82, .95), .45), moyen = c * mix(vec3(1.), uTonJour, .6) * jour * .95 + .0, clair = min(vec3(1.), c * mix(uTonJour, uTonSoleil, .55) * 1.06 + .035) * jour;
      ombre = mix(ombre * (1. - .25 * uNuit), moyen, .12);
      c = mix(ombre, moyen, smoothstep(.12 - w, .12 + w, l)); c = mix(c, clair, smoothstep(.62 - w, .62 + w, l));
      c = mix(c, ombre * .84, smoothstep(-.085, -.05, d) * .8);
    }
    a *= vC.a;
  }
  else if (k == ${ETINCELLE}) { float d = abs(q.y) - .42 * max(0., 1. - q.x * q.x) * (.55 + .45 * q.x); a = plein(d); c = mix(c, vec3(1., .95, .62), plein(abs(q.y) - .16 * max(0., q.x))); a *= vC.a; }
  else if (k == ${ETOILE}) { float an = atan(q.x, q.y), r = length(q), f = abs(fract(an / 6.28318 * 5.) - .5) * 2.; float e = r - mix(.44, .95, f * f); a = plein(e); c = mix(c * jour + .05, encre, smoothstep(-.17, -.12, e)); a *= vC.a; }
  else if (k == ${ECLAT}) { float e = max(max(-q.y * 1.5, dot(q, vec2(.87, .5)) * 1.45), dot(q, vec2(-.75, .66)) * 1.3) - .8; a = plein(e); c *= (q.x > 0. ? 1. : .72) * jour; c = mix(c, encre, smoothstep(-.2, -.15, e)); a *= vC.a; }
  else if (k == ${CONFETTI}) { vec2 b = abs(q); float e = max(b.x - .66, b.y - .9); a = plein(e) * vC.a; c *= (.82 + .24 * step(0., q.x + q.y)) * jour; }
  else if (k == ${FEUILLE}) { float e = max(length(q - vec2(.55, 0.)), length(q + vec2(.55, 0.))) - 1.04; a = plein(e) * vC.a; c *= (q.x > 0. ? 1.08 : .86) * jour; c = mix(c, encre, max(smoothstep(-.13, -.08, e), plein(abs(q.x) - .045) * .5)); }
  else if (k == ${PAPILLON}) { float bat = .3 + .7 * abs(sin(uTemps * 9. + s * 20.)); vec2 p = vec2(abs(q.x) / bat, q.y); float e = min(length(p - vec2(.48, .28)) - .5, length(p - vec2(.36, -.34)) - .34); float corps = length(q * vec2(5.5, 1.3)) - .75; a = plein(min(e, corps)) * vC.a;
    c = mix(c * jour, vec3(1., .97, .85), plein(length(p - vec2(.56, .36)) - .16)); c = mix(c, encre, max(smoothstep(-.13, -.07, e), plein(corps))); }
  else if (k == ${FLOCON}) { float r = length(q); a = plein(r - .82) * vC.a; c = mix(vec3(1.), vec3(.68, .8, .96), smoothstep(.45, .7, r - q.y * .25)) * jour; }
  else if (k == ${GOUTTE}) { float e = length(vec2(q.x, q.y / max(.25, .8 - .55 * q.x))) - .95; a = plein(e) * vC.a; c = mix(c, vec3(1.), plein(length(q - vec2(.3, .3)) - .3)); c *= jour + .08; c = mix(c, vec3(.13, .42, .72), smoothstep(-.34, -.22, e) * .75); }
  else if (k == ${LUCIOLE}) { float r = length(q), b = .72 + .28 * sin(uTemps * 1.7 + s * 30.); a = (plein(r - .3) + (1. - smoothstep(.2, 1., r)) * .45) * b * vC.a; c = mix(vec3(.75, 1., .35), vec3(1., 1., .75), plein(r - .17)); }
  else if (k == ${COEUR}) { vec2 p = q * 1.2; p.y -= .08; p.y -= sqrt(abs(p.x) + .002) * .55; float e = length(p * vec2(1., 1.12)) - .82; a = plein(e) * vC.a; c = mix(c, vec3(1., .85, .88), plein(length(q - vec2(-.3, .28)) - .15)); c = mix(c, encre, smoothstep(-.17, -.11, e)); }
  else if (k == ${RIDE}) { float r = length(q), w = .09 * (1. - u) + .025; a = plein(abs(r - .88) - w) + plein(abs(r - .52) - w * .6) * step(u, .7) * .7; c = mix(c, vec3(1.), .35) * (jour + .06); a *= vC.a; }
  else if (k == ${ROND}) { float r = length(q) + .03 * sin(atan(q.y, q.x) * 7. + s * 9.), w = .2 * (1. - .55 * u); float e = abs(r - .72) - w; a = plein(e) * vC.a; vec3 base = c * mix(vec3(1.), uTonJour, .5) * jour; c = mix(base * vec3(.76, .74, .86), base, smoothstep(.69, .75, r)); c = mix(c, base * .64, smoothstep(-.05, -.02, e)); }
  else if (k == ${SUIE}) { float an = atan(q.y, q.x), r = length(q); float bord = .66 + .2 * sin(an * 5. + s * 20.) + .1 * sin(an * 11. + s * 7.); a = plein(r - bord) * vC.a; c = mix(vec3(.13, .08, .12), vec3(.24, .16, .2), step(bord * .62, r)); }
  else if (k == ${VOILE}) { vec2 p = q - vec2(0., .28); float dome = max(length(p * vec2(1., 1.45)) - .95, -(p.y + .06 - .09 * abs(sin(q.x * 9.4)))); a = plein(dome);
    float raie = step(.5, fract(asin(clamp(q.x / max(.12, sqrt(max(0., .92 - p.y * p.y * 2.))), -1., 1.)) * 1.6)); c = mix(vC.rgb, vec3(1., .95, .84), raie) * (q.x > .2 ? .82 : 1.) * jour; c = mix(c, encre, smoothstep(-.07, -.035, dome));
    float t = clamp((q.y + .95) / 1.14, 0., 1.), fil = min(min(abs(q.x - mix(0., -.9, t)), abs(q.x - mix(0., .9, t))), abs(q.x - mix(0., .3, t))); float f = plein(fil - .016) * step(q.y, .2) * step(-.95, q.y) * (1. - a); c = mix(c, encre, f); a = max(a, f) * vC.a; }
  if (a < .012) discard; sortie = vec4(c * a, a); if (uNeon > .5) { float h = max(c.r, max(c.g, c.b)), b = min(c.r, min(c.g, c.b)); vec3 t = mix(mix(vec3(.62, .25, 1.), vec3(.1, .8, 1.), .5 + .5 * sin(s * 40. + uTemps * .4)), (c - b * .8) / max(h - b * .8, .05), smoothstep(.1, .35, h - b)); sortie = k == ${VOLUTE} ? vec4(t * a * .16 * h, a * .12) : vec4(t * a, a * .5); }
}`;

/* les mots : peints une fois pour toutes dans une seule planche (2 × 12) */
const ECRITURE = '"Bangers","Lilita One","Arial Black","Impact",system-ui,sans-serif';
const COUL = { deraille: ['#ffd23e', '#e8452f'], choc: ['#fff3c4', '#f08a1d'], plouf: ['#d9f4ff', '#2f86d6'], envol: ['#eaffb0', '#38a860'], atterrit: ['#ffe9c2', '#b9763a'], sifflet: ['#ffffff', '#8a62c8'], decroche: ['#fff3c4', '#607898'], cloche: ['#ffe27a', '#b98418'], gelee: ['#ffc4ec', '#c0389a'], chat: ['#ffe2c4', '#d9661f'], carton: ['#f6e0b8', '#96683a'], canon: ['#ffd23e', '#8c2f46'], ressort: ['#d5ffe8', '#1f9c8c'], vapeur: ['#ffffff', '#7d8fb0'] };

GR.effets = function (V, opt) {
  opt = opt || {}; if (V.effets) return V.effets;
  const M = V.M, U = V.U, Rm = opt.R || V.R || null, auto = opt.auto !== false;
  const P = []; for (let i = 0; i < MAX + 30; i++) P.push({ on: false, k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, r1: 1, t: 0, d: 1, g: 0, fr: 0, rot: 0, vr: 0, c: [1, 1, 1], a: 1, sd: 0, toit: 1e9, sol: -1e9, et: 0, gr: 0, flot: 0, w: 0, amb: 0 });
  let curseur = 0, vivants = 0, plafondN = MAX, qual = 1, serre = 1, temps = 0, msCalcul = 0;
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const att = (n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  const iP = att('iP'), iQ = att('iQ'), iC = att('iC'), iV = att('iV'); g.instanceCount = 0;

  /* la planche des mots */
  const mots = new Map(); let toile = null, ctx = null, texMots = null, libre = 22;
  const peindre = (i, mot, cles) => { if (!ctx) return; const x0 = (i % 2) * 512, y0 = (i / 2 | 0) * 170, [c1, c2] = COUL[cles] || COUL.choc; ctx.save(); ctx.clearRect(x0, y0, 512, 170); ctx.translate(x0 + 256, y0 + 85); ctx.lineJoin = 'round';
    ctx.font = '104px ' + ECRITURE; const l = ctx.measureText(mot).width, e = Math.min(1, 420 / l);
    ctx.beginPath(); const n = 15, h = GR.hasard ? GR.hasard(i * 7 + 3) : al; for (let k = 0; k < n * 2; k++) { const an = k / (n * 2) * PI * 2, f = k % 2 ? .76 : .94 + h() * .1, x = Math.cos(an) * Math.min(248, l * e * .62 + 46) * f, y = Math.sin(an) * 80 * f; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.fillStyle = c2; ctx.strokeStyle = '#2a1526'; ctx.lineWidth = 7; ctx.fill(); ctx.stroke();
    ctx.scale(e, 1); ctx.rotate(-.04); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#2a1526'; ctx.lineWidth = 24; ctx.strokeText(mot, 0, 6); ctx.fillStyle = '#2a1526'; ctx.fillText(mot, 5, 12); ctx.strokeText(mot, 0, 0); ctx.fillStyle = c1; ctx.fillText(mot, 0, 0); ctx.restore(); };
  if (R.document) { toile = document.createElement('canvas'); toile.width = 1024; toile.height = 2048; ctx = toile.getContext('2d');
    const O = (GR.textes && GR.textes.onomatopees) || { deraille: ['PATATRAS', 'BADABOUM'], choc: ['BONK', 'PAF'], plouf: ['PLOUF'] }; let i = 0; for (const cle of ['deraille', 'choc', 'plouf', 'envol', 'atterrit', 'sifflet', 'canon', 'decroche', 'ressort', 'cloche', 'chat']) for (const m of O[cle] || []) if (i < 22) { const M_ = m.toUpperCase(); peindre(i, M_, cle); mots.set(M_, { i, cle }); i++; }
    texMots = new T.CanvasTexture(toile); texMots.flipY = false; texMots.premultiplyAlpha = true; texMots.colorSpace = T.NoColorSpace; texMots.anisotropy = 2; }
  const numeroMot = (texte) => { const m = String(texte).toUpperCase(); let v = mots.get(m); if (v) return v.i; libre = libre === 22 ? 23 : 22; for (const [k, o] of mots) if (o.i === libre) mots.delete(k); peindre(libre, m, 'choc'); if (texMots) texMots.needsUpdate = true; mots.set(m, { i: libre }); return libre; };

  const uL = { value: new T.Vector3(.3, .8, .5) };
  const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uNeon: U.uNeon, uTemps: U.uTemps, uTonJour: U.uTonJour, uTonOmbre: U.uTonOmbre, uTonSoleil: U.uTonSoleil, uNuit: U.uNuit, uL, uMots: { value: texMots } } });
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.matrixAutoUpdate = false; V.scene.add(mesh);

  /* ── naissance ── */
  const naitre = (k, o) => { if (vivants >= plafondN && o.amb) return null; let p = null; for (let i = 0; i < 40; i++) { curseur = (curseur + 1) % plafondN; if (!P[curseur].on) { p = P[curseur]; break; } } if (!p) { curseur = (curseur + 1) % plafondN; p = P[curseur]; } else vivants++;
    p.on = true; p.k = k; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.r = o.r || 1; p.r1 = o.r1 == null ? p.r : o.r1; p.t = -(o.attente || 0); p.d = o.d || 1; p.g = o.g || 0; p.fr = o.fr || 0; p.rot = o.rot == null ? al() * 6.3 : o.rot; p.vr = o.vr || 0; p.c = rvb(o.c || '#ffffff'); p.a = o.a == null ? 1 : o.a; p.sd = o.sd == null ? al() : o.sd; p.toit = o.toit == null ? 1e9 : o.toit; p.sol = o.sol == null ? -1e9 : o.sol; p.et = o.et || 0; p.gr = o.gr || .15; p.flot = o.flot || 0; p.w = o.w || 0; p.amb = o.amb || 0; return p; };
  const nb = (n) => Math.max(1, Math.round(n * qual));
  /* le sol sous un point */
  const solSous = (x, y, z) => { const S = GR.supportSous && M ? GR.supportSous(M, x, y + 1, z, 0) : null; if (!S) return 0; return S.relief && M._relief ? M._relief.hauteur(S.id, x, z) : S.y; };
  const volute = (x, y, z, o) => naitre(VOLUTE, Object.assign({ x, y, z, fr: 1.3, flot: 1 }, o));

  /* surprises comptées : jamais plus de trois par seconde */
  const coups = []; const permis = () => { while (coups.length && temps - coups[0] > 1) coups.shift(); if (coups.length >= 3) return false; coups.push(temps); return true; };
  const motsVifs = [], booms = [];
  const CONF = ['#ff5f6d', '#ffd23e', '#45c4ff', '#6ed96a', '#c07bff', '#ff9a3d'];

  const E = V.effets = { ambiance: true, mesh };
  E.emettre = (genre, o) => { o = o || {}; const x = o.x || 0, y = o.y || 0, z = o.z || 0, f = borne(o.force == null ? .5 : o.force, 0, 1), vx = o.vx || 0, vy = o.vy || 0, vz = o.vz || 0;
    switch (genre) {
      case 'bouffee': volute(x, y, z, { vx, vy: o.vy == null ? 7 : vy, vz, r: (o.rayon || 1.6) * .5, r1: (o.rayon || 1.6) * 1.35, d: o.duree || 2.4, c: o.couleur || '#f6f1ea', g: o.g || 0, gr: .3 }); break;
      case 'embrun': naitre(GOUTTE, { x, y, z, vx, vy, vz, g: 30, r: entre(.22, .45), d: .65, c: '#bfe6fa', w: .05 }); if (al() < .45) volute(x, y - .4, z, { vx: vx * .3, vy: 2.5, vz: vz * .3, r: .6, r1: 1.7, d: .8, c: '#eefaff', a: .75, gr: .4 }); break;
      case 'vapeur': case 'fumee': { const n = nb(1 + f * 2); for (let i = 0; i < n; i++) volute(x + moins(), y + i * .5, z + moins(), { vx: vx + moins() * 3, vy: vy || entre(5, 10), vz: vz + moins() * 3, r: .8 + f, r1: 2.6 + f * 3.4, d: entre(1.9, 3), c: o.couleur || (genre === 'fumee' ? '#aaa3b6' : '#fbf7f0'), attente: i * .09, gr: .28 }); break; }
      case 'purge': for (let i = 0, n = nb(3); i < n; i++) { const c = i % 2 ? 1 : -1, l = entre(12, 24); volute(x, y, z, { vx: vx + (o.lx || 0) * c * l, vy: entre(-1, 2), vz: vz + (o.lz || 1) * c * l, r: .8, r1: entre(2.6, 3.8), d: entre(.7, 1.1), c: '#ffffff', fr: 3, gr: .2 }); } break;
      case 'rond': naitre(ROND, { x, y, z, vx, vy: vy || 6, vz, r: 1.6, r1: 5.5 + f * 2, d: 3.2, fr: .45, c: o.couleur || '#f4efe6', gr: .2, a: .97, rot: 0, toit: o.toit }); break;
      case 'poussiere': for (let i = 0, n = nb(5 + f * 14); i < n; i++) { const a = al() * 6.3, l = entre(5, 14 + 26 * f); volute(x + Math.cos(a) * 1.5, y + al(), z + Math.sin(a) * 1.5, { vx: Math.cos(a) * l, vy: entre(1, 5 + 7 * f), vz: Math.sin(a) * l, r: .7, r1: entre(2, 3 + 3.5 * f), d: entre(.8, 1.8), c: o.couleur || un(['#e6cfa6', '#d8bc92', '#efe0c0']), fr: 2.6, flot: .2, gr: .16 }); } break;
      case 'etincelles': { const sol = solSous(x, y, z); for (let i = 0, n = nb(4 + f * 18); i < n; i++) naitre(ETINCELLE, { x, y, z, vx: vx + moins() * (25 + 60 * f), vy: entre(5, 20 + 40 * f), vz: vz + moins() * (25 + 60 * f), g: 110, r: entre(.35, .6 + f * .4), d: entre(.3, .75), c: un(['#ffb21e', '#ff8a1e', '#ffd23e']), w: .06, sol }); break; }
      case 'eclats': { const sol = solSous(x, y, z); for (let i = 0, n = nb(4 + f * 10); i < n; i++) naitre(ECLAT, { x, y: y + 1, z, vx: moins() * (30 + 50 * f), vy: entre(15, 45 + 30 * f), vz: moins() * (30 + 50 * f), g: 120, r: entre(.45, 1.05), vr: moins() * 16, d: entre(.8, 1.5), c: o.couleur || un(['#e8593f', '#f2c14e', '#4aa3c9', '#8a5a3a', '#d9d2c6']), sol }); break; }
      case 'etoiles': for (let i = 0, n = nb(3 + f * 5); i < n; i++) { const a = i / n * 6.28 + al() * .5, l = entre(9, 20); naitre(ETOILE, { x, y: y + 3, z, vx: Math.cos(a) * l, vy: entre(6, 17), vz: Math.sin(a) * l, fr: 2.4, r: .2, r1: entre(1, 1.6 + f), gr: .2, vr: moins() * 5, d: entre(.9, 1.4), c: un(['#ffd830', '#ffe86a', '#ffffff']) }); } break;
      case 'mot': { const d = V.camera.etat.dist, h = o.rayon || borne(d * .042, 2.6, 16); while (motsVifs.length && motsVifs[0].fin < temps) motsVifs.shift(); if (motsVifs.some((m) => Math.hypot(m.x - x, m.z - z) < Math.max(45, d * .3)) || !permis()) return false;
        const i = numeroMot(o.texte || un([...mots.keys()])); motsVifs.push({ x, z, fin: temps + 1.4 }); naitre(MOT, { x, y: y + 6 + h, z, vy: 2.5, r: h * .5, r1: h, d: 1.4, gr: .18, sd: i, rot: 0 }); return true; }
      case 'suie': naitre(SUIE, { x, y: solSous(x, y, z) + .12, z, r: 3 + f * 3, r1: 6 + f * 8, gr: .3, d: o.duree || 18, a: .72 }); break;
      case 'explosion': { while (booms.length && temps - booms[0].t > 1.2) booms.shift(); const pres = booms.find((b) => Math.hypot(b.x - x, b.y - y, b.z - z) < 45);
        if (pres || !permis()) { for (let i = 0, n = nb(3); i < n; i++) volute(x + moins() * 6, y + al() * 5, z + moins() * 6, { vx: moins() * 8, vy: entre(5, 12), vz: moins() * 8, r: 2, r1: 6, d: 2, c: '#8d7f95', gr: .35 }); return false; }
        booms.push({ x, y, z, t: temps }); const R0 = 5 + f * 7;
        for (let i = 0, n = nb(7); i < n; i++) { const a = i / n * 6.28, l = i ? R0 * .55 : 0; naitre(FEU, { x: x + Math.cos(a) * l, y: y + R0 * .5 + moins() * R0 * .5, z: z + Math.sin(a) * l, vx: Math.cos(a) * l * 1.3, vy: entre(5, 12), vz: Math.sin(a) * l * 1.3, fr: 2, r: R0 * .2, r1: i ? R0 * entre(.55, .8) : R0, gr: .28, d: entre(.6, .9), attente: i ? al() * .08 : 0 }); }
        for (let i = 0, n = nb(16); i < n; i++) { const tige = i < n * .35, a = al() * 6.3, l = tige ? al() * 3 : entre(3, R0 * 1.7); volute(x + Math.cos(a) * 2, y + (tige ? i * 1.7 : R0), z + Math.sin(a) * 2, { vx: Math.cos(a) * l, vy: tige ? entre(8, 17) : entre(17, 24), vz: Math.sin(a) * l, fr: 1.1, r: R0 * .25, r1: tige ? R0 * .42 : R0 * entre(.6, .9), d: entre(2.2, 3.4), c: un(['#8d7f95', '#a596a6', '#736880']), attente: .22 + al() * .25, gr: .2, flot: .4 }); }
        E.emettre('suie', { x, y, z, force: f }); E.emettre('eclats', { x, y, z, force: f }); E.emettre('etincelles', { x, y: y + 3, z, force: f * .7 }); break; }
      case 'confettis': { const sol = solSous(x, y, z); for (let i = 0, n = nb(20 + f * 40); i < n; i++) naitre(CONFETTI, { x, y: y + 4, z, vx: moins() * 45, vy: entre(12, 50), vz: moins() * 45, fr: 2.2, g: 40, r: entre(.65, 1.1), vr: moins() * 10, d: entre(1.8, 3.4), c: o.couleur || un(CONF), sol }); break; }
      case 'plouf': { const n = nb(12 + f * 26); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + al() * .3, l = entre(7, 20 + 18 * f); naitre(GOUTTE, { x: x + Math.cos(a) * 2, y: y + .5, z: z + Math.sin(a) * 2, vx: Math.cos(a) * l, vy: entre(22, 45 + 40 * f), vz: Math.sin(a) * l, g: 130, r: entre(.4, .65 + f * .45), d: 1.2, c: un(['#7cc6f0', '#b4e2fc', '#4ea6e2']), w: .04, sol: y }); }
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; volute(x + Math.cos(a) * 2.5, y + 1, z + Math.sin(a) * 2.5, { vx: Math.cos(a) * 9, vy: entre(4, 13), vz: Math.sin(a) * 9, g: 18, flot: 0, r: 1, r1: entre(2.4, 3.6 + 2 * f), d: entre(.6, 1), c: '#e4f7ff', gr: .18 }); }
        E.emettre('rides', { x, y, z, force: f }); break; }
      case 'rides': for (let i = 0; i < 3; i++) naitre(RIDE, { x, y: y + .25, z, r: 1.5, r1: 9 + f * 12 - i * 2, gr: 1, d: 1.6, attente: i * .3, c: o.couleur || '#aee0f7' }); break;
      case 'gouttes': for (let i = 0, n = nb(o.n || 4); i < n; i++) naitre(GOUTTE, { x: x + moins() * 3, y: y + moins(), z: z + moins() * 3, vx: moins() * 6, vy: entre(0, 8), vz: moins() * 6, g: 90, r: entre(.25, .5), d: .8, c: '#a8dcf8', w: .04 }); break;
      case 'feuilles': naitre(FEUILLE, { x, y, z, vx: moins() * 8, vy: -entre(4, 8), vz: moins() * 8, r: entre(1, 1.5), vr: moins() * 3, d: 8, c: un(['#d9622b', '#e8a32c', '#b8442e', '#cdbb3a']), w: 7, sol: solSous(x, y, z), amb: o.amb }); break;
      case 'papillons': naitre(PAPILLON, { x, y, z, vx: moins() * 10, vy: moins() * 3, vz: moins() * 10, r: entre(1.1, 1.5), d: entre(7, 12), c: o.couleur || un(['#ff8a3d', '#ffd23e', '#6aa8ff', '#ff7ab0']), w: 14, amb: o.amb }); break;
      case 'neige': naitre(FLOCON, { x, y, z, vx: moins() * 3, vy: -entre(5, 9), vz: moins() * 3, r: entre(.4, .75), d: 7, w: 4, sol: solSous(x, y, z), amb: o.amb }); break;
      case 'pluie': naitre(GOUTTE, { x, y, z, vy: -entre(16, 34), g: 8, r: entre(.6, 1.2), d: entre(.8, 1.6), c: '#e2f2ff', a: .9, w: .09, amb: o.amb }); break;
      case 'lucioles': naitre(LUCIOLE, { x, y, z, vx: moins() * 4, vy: moins() * 2, vz: moins() * 4, r: entre(.9, 1.4), d: entre(5, 9), w: 6, amb: o.amb }); break;
      case 'coeurs': for (let i = 0, n = nb(2 + f * 4); i < n; i++) naitre(COEUR, { x: x + moins() * 6, y: y + al() * 3, z: z + moins() * 6, vy: entre(5, 9), r: .2, r1: entre(1, 1.7), gr: .2, d: entre(1.4, 2.2), attente: i * .18, w: 6, c: un(['#ff4f7b', '#ff7aa2', '#f23d63']) }); break;
      case 'artifice': { if (!permis()) return false; const c = o.couleur || un(CONF), c2 = un(CONF); for (let i = 0, n = nb(44); i < n; i++) { const u = al() * 2 - 1, a = al() * 6.3, s = Math.sqrt(1 - u * u), l = i % 3 ? 34 : 20; naitre(ETINCELLE, { x, y, z, vx: Math.cos(a) * s * l, vy: u * l + 5, vz: Math.sin(a) * s * l, fr: 1.8, g: 22, r: entre(1, 1.5), d: entre(.9, 1.5), c: i % 3 ? c : c2, w: .14, attente: al() * .12 }); } break; }
      default: return false;
    }
    return true; };

  E.vapeur = (id, p, debit) => { const n = Math.max(1, Math.round(debit || 1)); for (let i = 0; i < n; i++) E.emettre('vapeur', Object.assign({ force: .5 }, p)); };

  /* ── les trains fument ── */
  const etats = new Map(), mq = new T.Quaternion(), va = new T.Vector3(), av = new T.Vector3(), cote = new T.Vector3(), tmp = {};
  const morceaux = (idv, s) => { const v = M.voies && M.voies[idv]; if (!v || !v.morceaux) return false; for (const m of v.morceaux) if (m.genre === 'tunnel' && s >= m.de && s <= m.a) return true; return false; };
  const fumees = (dt) => { if (!Rm || !Rm.trains || !V.trains) return; for (const [id, Et] of V.trains) { const t = Rm.trains[id]; if (!t || !t.vehicules) continue;
      for (let i = 0; i < Math.min(2, Et.vehicules.length); i++) { const W = Et.vehicules[i], v = t.vehicules[i], a = W.d.ancrages && W.d.ancrages.cheminee; if (!a || !v || W.d.sansVapeur || v.etat === 'range') continue;
        let e = etats.get(W.cle); if (!e) etats.set(W.cle, e = { d: 0, idle: al(), rond: entre(4, 12), arret: true, purge: 0, x: v.x, z: v.z, joue: 0 });
        const q = v.q || [0, 0, 0, 1]; mq.set(q[0], q[1], q[2], q[3]); va.set(a[0], a[1], a[2]).applyQuaternion(mq); const cx = v.x + va.x, cy = v.y + va.y, cz = v.z + va.z; av.set(1, 0, 0).applyQuaternion(mq); cote.set(0, 0, 1).applyQuaternion(mq);
        const dist = Math.hypot(v.x - e.x, v.z - e.z); e.x = v.x; e.z = v.z; const vit = Math.abs(t.v || 0), sv = (t.v || 0) * (t.sensMarche || 1), effort = Math.abs(t.effort || 0), vap = t.vapeur == null ? .6 : t.vapeur, tunnel = morceaux(t.voie, t.s), coul = W.d.couleurFumee || '#fbf7f0', taille = (W.d.fumee || 1) * (V.camera.suivi === id && V.camera.mode === 'cabine' ? .55 : 1);
        let toit = GR.PIECE && GR.PIECE.plafond ? GR.PIECE.plafond(cx) - 3 : 1e9; if (cy < 70 && cy > 20 && Math.abs(cx) < 116 && Math.abs(cz) < 62) toit = Math.min(toit, 70); if (tunnel) toit = cy + .8; if (!(toit > cy)) toit = cy + 1;
        const roule = vit > 1.5;
        if (roule) { e.d += dist; const pas = borne(4.4 - effort * 1.6, 2.6, 5) / Math.sqrt(qual); if (e.d > pas) { e.d %= pas; const fort = borne(effort * .8 + vap * .4, .2, 1.2);
              volute(cx, cy + .5, cz, { vx: av.x * sv * .28 + moins() * 2.5, vy: tunnel ? .5 : 6 + 7 * fort, vz: av.z * sv * .28 + moins() * 2.5, r: (1.1 + .5 * fort) * taille, r1: (3 + 2.4 * fort) * taille, d: entre(1.9, 2.7) + fort * .5, c: coul, fr: 1.7, toit, gr: .24 });
              if (fort > .75 && al() < .6 * qual) volute(cx - av.x * 1.2, cy + 1.6, cz - av.z * 1.2, { vx: av.x * sv * .2 + moins() * 5, vy: tunnel ? .5 : 10, vz: av.z * sv * .2 + moins() * 5, r: .7 * taille, r1: 2.6 * taille, d: entre(1.2, 1.9), c: coul, fr: 1.7, toit, gr: .2 }); } }
        else { e.idle -= dt; if (e.idle <= 0) { e.idle = entre(.7, 1.1); volute(cx, cy + .3, cz, { vx: moins() * 1.2, vy: entre(3.5, 5), vz: moins() * 1.2, r: .7 * taille, r1: 2.4 * taille, d: 2.2, c: coul, fr: .5, toit, gr: .45 }); } }
        if (i === 0 && vit < 14 && !tunnel) { e.rond -= dt; if (e.rond <= 0) { e.rond = entre(11, 24); E.emettre('rond', { x: cx, y: cy + 2.5, z: cz, vx: av.x * sv * .4, vz: av.z * sv * .4, couleur: coul, toit }); } }
        /* les purges : au démarrage, deux jets blancs de côté */
        if (e.arret && vit > 2 && i === 0 && !W.d.sansPurge) e.purge = 1.3; e.arret = vit < .6; if (e.purge > 0) { e.purge -= dt; e.joue -= dt; if (e.joue <= 0) { e.joue = .09; va.set(a[0] * .9, 1.3, 0).applyQuaternion(mq); E.emettre('purge', { x: v.x + va.x, y: v.y + va.y, z: v.z + va.z, lx: cote.x, lz: cote.z, vx: av.x * sv * .5, vz: av.z * sv * .5 }); } }
      } } };

  /* ── ce que raconte la marche ── */
  let dernierJoint = 0, dernierCoeur = 0;
  const dit = (cle) => { const O = GR.textes && GR.textes.onomatopees; return O && O[cle] ? un(O[cle]) : null; };
  const mot = (cle, e, dy) => { const t = dit(cle); if (t) E.emettre('mot', { x: e.x, y: e.y + (dy || 0), z: e.z, texte: t }); };
  E.evenement = (e) => { if (!e || e.x == null) return; const f = e.force == null ? .4 : e.force, p = { x: e.x, y: e.y, z: e.z, force: f };
    switch (e.genre) {
      case 'deraille': E.emettre('poussiere', p); E.emettre('etincelles', p); E.emettre('etoiles', p); mot('deraille', e, 4); break;
      case 'choc': { if (f < .08) { E.emettre('etincelles', { x: e.x, y: e.y, z: e.z, force: .05 }); break; } E.emettre('poussiere', { x: e.x, y: e.y, z: e.z, force: f * .7 }); E.emettre('etincelles', p);
        if (f > .55 && (e.quoi === 'wagon' || (e.ids && e.ids.length > 1)) && M.reglages && M.reglages.protege === false) E.emettre('explosion', p); else if (f > .25) E.emettre('etoiles', p); if (f > .15) mot('choc', e, 4); break; }
      case 'plouf': E.emettre('plouf', p); mot('plouf', e, 4); break;
      case 'envol': E.emettre('etoiles', { x: e.x, y: e.y, z: e.z, force: .2 }); mot('envol', e, 6); break;
      case 'atterrit': E.emettre('poussiere', p); if (f > .25) mot('atterrit', e, 3); break;
      case 'decroche': E.emettre('etincelles', { x: e.x, y: e.y, z: e.z, force: .15 }); break;
      case 'joint': if (U.uNuit.value > .5 && temps - dernierJoint > .35 && al() < .25) { dernierJoint = temps; for (let i = 0; i < 4; i++) naitre(ETINCELLE, { x: e.x, y: e.y + .3, z: e.z, vx: moins() * 22, vy: entre(3, 10), vz: moins() * 22, g: 90, r: .4, d: .35, c: '#ffb21e', w: .06 }); } break;
      case 'sifflet': volute(e.x, e.y + 6, e.z, { vy: 15, r: .5, r1: 2.2, d: .9, c: '#ffffff', gr: .18 }); if (V.camera.etat.dist < 180 && al() < .35) mot('sifflet', e, 6); break;
      case 'gare': if (temps - dernierCoeur > 6 && al() < .5) { dernierCoeur = temps; E.emettre('coeurs', { x: e.x, y: e.y + 6, z: e.z, force: .4 }); } break;
      case 'grue': E.emettre('poussiere', { x: e.x, y: e.y, z: e.z, force: .15 }); break;
    } };
  const debrancher = Rm && Rm.ecouter ? Rm.ecouter((e) => { try { E.evenement(e); } catch (x) { console.error('effets : ' + x.message); } }) : null;

  /* les voyageurs qui sautent : figurine de carton, et sa voile quand le parachute s'ouvre */
  const sauteurs = new Map(); let passe = 0, voiles = [];
  const gens = () => { voiles.length = 0; if (!Rm || !Rm.debris || !V.cartons) return; passe++; const noms = V.cartons.noms('voyageur'); for (const d of Rm.debris) { if (d.genre !== 'voyageur') continue; let s = sauteurs.get(d.id); if (!s) { s = { cle: 'saut' + d.id }; sauteurs.set(d.id, s); V.cartons.mettre(s.cle, { type: 'voyageur', nom: noms[d.id % (noms.length || 1)], x: d.x, y: d.y, z: d.z, h: 4.4 }); }
        s.passe = passe; V.cartons.bouger(s.cle, { x: d.x, y: d.y - 2, z: d.z, rz: d.parachute ? Math.sin(temps * 2.4 + d.id) * .18 : 0 }); if (d.parachute) voiles.push([d.x, d.y + 5.2, d.z, d.id]); }
      for (const [id, s] of sauteurs) if (s.passe !== passe) { V.cartons.oter(s.cle); sauteurs.delete(id); } };

  /* ── le quotidien ── */
  let tAmb = 0, tPluie = 0;
  const ambiance = (dt) => { if (!E.ambiance || !V.camera) return; const c = V.camera.etat, S = V.saison, nuit = U.uNuit.value; tAmb -= dt;
    const autour = (h0, h1) => { const l = borne(c.dist * .45, 30, 130), x = c.x + moins() * 2 * l, z = c.z + moins() * 2 * l, s = solSous(x, c.y + 20, z); return { x, y: s + entre(h0, h1), z, amb: 1 }; };
    if (tAmb <= 0) { tAmb = .22 / qual;
      if (S === 'hiver') { for (let i = 0; i < 2; i++) E.emettre('neige', autour(18, 60)); }
      else if (S === 'automne') { if (al() < .16) E.emettre('feuilles', autour(25, 55)); }
      else if (nuit > .55) { if (al() < .12) E.emettre('lucioles', autour(5, 24)); }
      else if (al() < .03) E.emettre('papillons', autour(8, 26)); }
    if (S === 'automne' || (M.reglages && M.reglages.pluie)) { tPluie -= dt; if (tPluie <= 0 && U.uVitre) { tPluie = .03 / qual; const W = U.uVitre.value, K = U.uCarreaux.value, y = W.z + al() * K.w; E.emettre('pluie', { x: y / W.w - K.z + 1.5, y, z: entre(W.x, W.y), amb: 1 }); } } };

  /* ── une image : avancer, trier, écrire ── */
  const ordre = [], cle = new Float32Array(MAX + 40), liste = [], parDevant = (i, j) => cle[j] - cle[i]; let tQual = 0;
  const avancer = (dt) => { const t0 = performance.now(); dt = borne(dt || 0, 0, .1); temps += dt; tQual -= dt;
    if (tQual <= 0) { tQual = 1.5; const n = opt.qualite || (V.mesures ? V.mesures().niveau : 'normal'); qual = n === 'eco' ? .6 : n === 'beau' ? 1.2 : 1; plafondN = n === 'eco' ? 320 : MAX; for (let i = plafondN; i < MAX; i++) P[i].on = false; }
    fumees(dt); gens(); ambiance(dt);
    const persp = V.persp, vm = persp.matrixWorldInverse.elements, py = persp.projectionMatrix.elements[5], budget = 3.6 * qual;
    /* la lumière vue par la caméra : toujours un peu de face et d'en haut */
    { const s = U.uSoleil.value; let x = vm[0] * s.x + vm[4] * s.y + vm[8] * s.z, y = vm[1] * s.x + vm[5] * s.y + vm[9] * s.z; x = x * .8; y = Math.abs(y) * .5 + .6; const z = .55, l = Math.hypot(x, y, z); uL.value.set(x / l, y / l, z / l); }
    liste.length = 0; let n = 0, aire = 0; vivants = 0;
    for (let i = 0; i < plafondN; i++) { const p = P[i]; if (!p.on) continue; p.t += dt; if (p.t < 0) { vivants++; continue; } const u = p.t / p.d; if (u >= 1) { p.on = false; continue; } vivants++;
      if (p.fr) { const f = Math.exp(-dt * p.fr); p.vx *= f; p.vz *= f; p.vy *= p.flot ? Math.exp(-dt * p.fr * .45) : f; }
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.w > 1) { const a = temps * 1.7 + p.sd * 40; p.x += Math.sin(a) * p.w * dt; p.z += Math.cos(a * .77 + 2) * p.w * dt; if (p.k === PAPILLON || p.k === LUCIOLE) p.y += Math.sin(a * 2.1) * p.w * .5 * dt; }
      if (p.y > p.toit) { p.y = p.toit; if (p.vy > 0) { p.vx += p.vy * (p.sd - .5) * .6; p.vz += p.vy * (.5 - p.sd) * .4; p.vy = 0; } }
      if (p.y < p.sol) { p.y = p.sol; if (p.k === ETINCELLE || p.k === ECLAT) { p.vy = -p.vy * .35; p.vx *= .6; p.vz *= .6; p.vr *= .5; } else if (p.k === GOUTTE) { p.on = false; continue; } else { p.vx = p.vz = p.vy = 0; p.vr = 0; p.w = 0; } }
      const prof = -(vm[2] * p.x + vm[6] * p.y + vm[10] * p.z + vm[14]); if (prof < 3) continue;
      let r = p.r + (p.r1 - p.r) * (p.k === VOLUTE ? 1 - Math.pow(1 - u, 2.2) : doux(u / p.gr));
      /* apparition douce (0,15 s pour ce qui est grand), disparition en fondu */
      let a = p.a * (p.k === VOLUTE || p.k === FEU || p.k === MOT ? Math.min(1, p.t / .15) : Math.min(1, p.t / .06));
      a *= 1 - doux((u - (p.k === VOLUTE ? .64 : p.k === FEU ? .55 : p.k === SUIE ? .6 : .78)) / (p.k === VOLUTE ? .36 : p.k === FEU ? .45 : p.k === SUIE ? .4 : .22));
      if (p.k === MOT) r *= .55 + .45 * doux(p.t / .18) + .12 * Math.sin(Math.min(1, p.t / .3) * PI);
      if (p.k === VOLUTE || p.k === FEU) r *= Math.min(1, .45 + p.t / .3) * serre;
      /* ce qui frôle l'œil s'efface et ne couvre jamais l'écran */
      let ec = r * py / prof; const lim = p.k === MOT ? .12 : .24; if (ec > lim) { r *= lim / ec; ec = lim; } if (prof < 16 && p.k !== MOT) a *= borne((prof - 5) / 11, 0, 1); if (a < .02 || r < .02) continue;
      if (p.k !== MOT) aire += ec * ec * (p.k === RIDE || p.k === ROND || p.k === SUIE ? 2 : 3);
      p._r = r; p._a = a; p._u = u; cle[i] = prof - (p.k === MOT ? 40 : 0) + (p.k === SUIE || p.k === RIDE ? 6 : 0); liste.push(i); n++; }
    for (const v of voiles) { if (n >= MAX) break; const p = tmp; p.k = VOILE; p.x = v[0]; p.y = v[1]; p.z = v[2]; p._r = 4.6; p._a = 1; p._u = 0; p.sd = 0; p.rot = 0; p.w = 0; p.vx = p.vy = p.vz = 0; p.c = rvb(CONF[v[3] % CONF.length]); const i = MAX + (v[3] % 30); Object.assign(P[i], p); cle[i] = -(vm[2] * p.x + vm[6] * p.y + vm[10] * p.z + vm[14]); liste.push(i); n++; }
    serre += (borne(Math.sqrt(budget / Math.max(.01, aire * 4 / Math.PI)), .55, 1) - serre) * Math.min(1, dt * 5);
    ordre.length = liste.length; for (let i = 0; i < liste.length; i++) ordre[i] = liste[i]; ordre.sort(parDevant);
    const A = iP.array, B = iQ.array, C = iC.array, D = iV.array, m = Math.min(MAX, ordre.length); for (let j = 0; j < m; j++) { const p = P[ordre[j]], k = j * 4; A[k] = p.x; A[k + 1] = p.y; A[k + 2] = p.z; A[k + 3] = p._r; B[k] = p.k; B[k + 1] = p._u; B[k + 2] = p.sd; B[k + 3] = p.rot; let cl = 0; if (p.k === VOLUTE) cl = doux(p._u) * .35; C[k] = p.c[0] + (1 - p.c[0]) * cl; C[k + 1] = p.c[1] + (1 - p.c[1]) * cl; C[k + 2] = p.c[2] + (1 - p.c[2]) * cl; C[k + 3] = p._a; const et = p.k === ETINCELLE || p.k === GOUTTE ? p.w : 0; D[k] = p.vx; D[k + 1] = p.vy; D[k + 2] = p.vz; D[k + 3] = et; }
    for (const at of [iP, iQ, iC, iV]) { at.clearUpdateRanges(); at.addUpdateRange(0, m * 4); at.needsUpdate = true; } g.instanceCount = m; mesh.visible = m > 0; msCalcul += (performance.now() - t0 - msCalcul) * .1; };
  E.pas = auto ? () => {} : avancer;
  E.vider = () => { for (const p of P) p.on = false; vivants = 0; motsVifs.length = booms.length = coups.length = 0; g.instanceCount = 0; };
  E.mesures = () => ({ particules: g.instanceCount, ms: +msCalcul.toFixed(3), serre: +serre.toFixed(2) });
  E.detruire = () => { if (debrancher) debrancher(); V.scene.remove(mesh); g.dispose(); mat.dispose(); if (texMots) texMots.dispose(); V.effets = null; };

  /* on remplace les bouffées provisoires du rendu : sa vapeur se tait, ses autres appels passent ici */
  for (let i = V.chaqueImage.length - 1; i >= 0; i--) { const f = V.chaqueImage[i]; if (f.name === 'vapeurs' || f.name === 'bouffees') V.chaqueImage.splice(i, 1); }
  V.bouffee = (o) => { if ((o.poids || 0) > 0) E.emettre('embrun', o); else E.emettre('bouffee', { x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, rayon: o.taille, couleur: o.couleur, duree: o.duree }); };
  if (auto) V.chaqueImage.push(avancer);
  return E; };

/* branché tout seul, après les trains */
(GR.etapesRendu = GR.etapesRendu || []).push({ nom: 'La vapeur et les surprises', rang: 55, fn: (V, M, Rm) => { GR.effets(V, { R: Rm }); } });
})(typeof window !== 'undefined' ? window : globalThis);
