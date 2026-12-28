/* L'Auberge · le dessin (AU.m3.moteur) : matières, caméra, flammes, image finale.
   Caméra en mouvement : une image multi-échantillonnée. Caméra posée : douze images décalées d'une fraction de pixel
   s'accumulent, une par groupe de flammes ; ensuite il ne reste qu'à les doser (le vacillement ne coûte presque rien). */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {}), V = m3.V, X = m3.X, N = AU.noyau;
  const TETE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp samplerCube;\n';
  /* Limites. Les matières de toutes les pièces réunies vivent dans une petite texture (une ligne par matière) : leur nombre ne coûte
     aucun uniforme, alors qu'une carte modeste n'en garantit que 224 par nuanceur. Objets et flammes restent des uniformes. */
  const MAX = (m3.MAX = { matieres: 256, objets: 16, flammes: 32 });
  function verifierLimites(id, S, sc) {
    let ob = 0; for (const m of [S.vol, S.pla]) for (let i = 1; i < m.ids.length; i += 4) if (m.ids[i] > ob) ob = m.ids[i];
    const dit = (n, max, quoi) => { if (n > max) throw new Error('Auberge, pièce « ' + id + ' » : ' + n + ' ' + quoi + ', le moteur en accepte ' + max + ' (voir AU.m3.MAX dans au-3d-rendu.js)'); };
    dit(m3.MATIERES.length, MAX.matieres, 'matières déclarées, toutes pièces réunies'); dit(ob + 1, MAX.objets, 'objets mobiles'); dit((sc.flammes || []).length, MAX.flammes, 'flammes');
  }

  const VS = (volume) => TETE + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in vec4 aCol; layout(location=4) in uvec4 aIds;
${volume ? 'layout(location=5) in uvec2 aOu; uniform sampler2D uL0, uL1, uL2, uL3; out vec3 vE0, vE1, vE2; out vec4 vDi;' : 'layout(location=5) in vec2 aLm; out vec2 vLm;'}
uniform mat4 uVP; out vec3 vP, vN; out vec2 vUv; out vec3 vCol; flat out int vM; flat out int vO;` + m3.GLSL_MONDE + `
void main(){ int o = int(aIds.y); vP = monde(aPos, o); vN = tourner(aNor, aPos, o); vUv = aUv; vCol = aCol.rgb * aCol.rgb; vM = int(aIds.x); vO = o;
${volume ? 'ivec2 t = ivec2(aOu); vE0 = texelFetch(uL0, t, 0).rgb; vE1 = texelFetch(uL1, t, 0).rgb; vE2 = texelFetch(uL2, t, 0).rgb; vDi = texelFetch(uL3, t, 0);' : 'vLm = aLm;'}
gl_Position = uVP * vec4(vP, 1.); }`;

  const FS = (volume, groupes) => TETE + `
${groupes ? 'layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;' : 'out vec4 o0;'}
in vec3 vP, vN; in vec2 vUv; in vec3 vCol; flat in int vM; flat in int vO;
${volume ? 'in vec3 vE0, vE1, vE2; in vec4 vDi; uniform sampler2D uL0, uL1, uL2;' : 'in vec2 vLm; uniform sampler2D uL0, uL1, uL2, uL3;'}
uniform sampler2DArray uTx; uniform samplerCube uCube; uniform sampler2D uTab;
uniform sampler2D uMat; // une ligne par matière ; a : teinte, couche ; b : rugosité, métal, relief, 1/taille ; c : émission, uniforme, cire (ou neige, négative), vitre ; d : clarté moyenne et contraste de la texture
uniform vec3 uOeil, uPoids, uBMin, uBMax, uBCentre; uniform float uEnv, uEMoy; uniform int uMir; uniform vec4 uBete, uFeu, uFeuLm; uniform vec3 uFeuT, uTable; uniform sampler2D uLune; uniform vec4 uLuneD; uniform vec4 uBrume; uniform vec2 uBrumeZ; uniform float uLodM; uniform vec4 uAlla; // objet touché : halo
float haut(vec3 c, vec2 s){ return s.y > 0. ? clamp(.5 + (dot(sqrt(max(c, 0.)), vec3(.3, .55, .15)) - s.x) / s.y * .165, 0., 1.) : .5; }
float bv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
void main(){
  vec4 A = texelFetch(uMat, ivec2(0, vM), 0), B = texelFetch(uMat, ivec2(1, vM), 0), K = texelFetch(uMat, ivec2(2, vM), 0); vec2 uv = vUv * B.w; vec3 n = normalize(vN), v = normalize(uOeil - vP);
  if (dot(n, v) < 0.) n = -n;
  vec4 tx;
  if (K.w > 0.){
    /* une vitre : le dehors est à l'infini, il dépend de la direction du regard ; chaque carreau, soufflé, le tord un peu */
    vec3 d = -v; vec2 f = floor(vUv + .001), q = vUv - f; float g1 = fract(sin(dot(f, vec2(12.7, 78.2))) * 4375.5), g2 = fract(sin(dot(f, vec2(39.3, 11.1))) * 2745.3);
    vec2 on = vec2(sin(q.y * 9. + g1 * 6.3 + q.x * 3.), sin(q.x * 8. + g2 * 6.3 - q.y * 4.)) * .0032 + vec2(g1 - .5, g2 - .5) * .010 + (q - .5) * (g1 - .4) * .02;
    if (A.w > 90.) on = vec2(0.);
    vec2 e = vec2(atan(d.x, d.y) * K.w * .15915, clamp(.42 + d.z / max(length(d.xy), .02) * K.w * .15915 * (A.w > 90. ? 4. : 1.), .004, .99)) + on;
    /* au raccord du tour d'horizon, atan saute : on choisit le palier de flou sans lui */
    vec2 g1x = dFdx(e), g1y = dFdy(e); g1x.x -= floor(g1x.x + .5); g1y.x -= floor(g1y.x + .5);
    tx = vec4(A.w > 90. ? textureGrad(uTab, e, g1x, g1y).rgb : textureGrad(uTx, vec3(e, A.w), g1x, g1y).rgb, .5);
    /* étoiles, puis la Lune : son vrai disque, dans une direction fixe du monde */
    vec3 dd = normalize(vec3(d.xy, d.z) + (A.w > 90. ? vec3(0.) : vec3(on.x, 0., on.y) * .9)); float ciel = smoothstep(.03, .22, dd.z);
    vec3 c3 = floor(dd * 95.), f3 = fract(dd * 95.) - .5; float h3 = fract(sin(dot(c3, vec3(12.99, 78.23, 37.72))) * 43758.5), h4 = fract(h3 * 971.3); tx.rgb += vec3(.75, .86, 1.) * smoothstep(.30, .0, length(f3 - (vec3(h4, fract(h4 * 57.), fract(h4 * 91.)) - .5) * .5)) * step(.955, h3) * (.15 + 1.1 * h4 * h4) * ciel;
    vec3 lx = normalize(cross(uLuneD.xyz, vec3(0., 0., 1.))), ly = cross(lx, uLuneD.xyz); vec2 lp = vec2(dot(dd, lx), dot(dd, ly)) / uLuneD.w; float lr = length(lp), av = step(0., dot(dd, uLuneD.xyz)), bo = max(fwidth(lr), .004);
    tx.rgb += vec3(.62, .72, .92) * (exp(-max(lr - 1., 0.) * 1.1) * .30 + exp(-max(lr - 1., 0.) * .28) * .10) * av; tx.rgb = mix(tx.rgb, texture(uLune, lp * .497 + .5).rgb * vec3(6.2, 6., 5.6), smoothstep(1. + bo, 1. - bo, lr) * av);
  } else tx = A.w > 90. ? vec4(texture(uTab, vUv).rgb, .5) : texture(uTx, vec3(uv, A.w));
  vec2 st = texelFetch(uMat, ivec2(3, vM), 0).xy; tx.a = haut(tx.rgb, st);
  vec3 alb = tx.rgb * A.rgb * vCol;
  vec3 m = n; float rug = B.x, relief = B.z;
  /* neige : là où la surface regarde le ciel, en plaques, avec un bourrelet doux ; mousse au creux des murs */
  if (K.z < 0.){
    float q = bv(vP.xy * 7. + vP.z * 5.) * .6 + bv(vP.xy * 19. + vP.z * 13.) * .3 + bv(vP.xy * 53.) * .1, s = smoothstep(.42, .60, n.z + (q - .5) * .75) * -K.z, mo = smoothstep(.45, .8, bv(vec2(vP.x + vP.y, vP.z) * 3.1) * .7 + bv(vec2(vP.x + vP.y, vP.z) * 11.) * .5) * (1. - s) * smoothstep(-.2, .3, n.z + .2) * .75;
    alb = mix(alb, vec3(.045, .070, .022) * (.6 + q), mo * min(1., -K.z)); alb = mix(alb, vec3(.74, .80, .88) * (.86 + .22 * q), s); rug = mix(rug, .72, s); relief *= 1. - s * .85;
    vec2 g2 = vec2(bv(vP.xy * 19. + vec2(.3, 0.)) - bv(vP.xy * 19. - vec2(.3, 0.)), bv(vP.xy * 19. + vec2(0., .3)) - bv(vP.xy * 19. - vec2(0., .3))); m = normalize(n - vec3(g2, 0.) * .32 * s);
  }
  vec3 nb = m;
  if (relief > 0.){
    /* relief tiré de la texture (Mikkelsen 2010) */
    vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(uv), uy = dFdy(uv);
    /* vu de loin, le relief ne se dessine plus : il ne ferait que scintiller */
    float rel = relief * smoothstep(3.2, .6, log2(max(length(ux), length(uy)) * 1024. + 1e-6));
    float hx = (haut(texture(uTx, vec3(uv + ux, A.w)).rgb, st) - tx.a) * rel, hy = (haut(texture(uTx, vec3(uv + uy, A.w)).rgb, st) - tx.a) * rel;
    vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2);
    m = normalize(abs(det) * nb - gr);
  }
  ${volume ? 'vec3 E0 = vE0, E1 = vE1, E2 = vE2; vec4 di = vDi;' : 'vec3 E0 = texture(uL0, vLm).rgb, E1 = texture(uL1, vLm).rgb, E2 = texture(uL2, vLm).rgb; vec4 di = texture(uL3, vLm);'}
  E0 = max(E0, 0.); E1 = max(E1, 0.); E2 = max(E2, 0.); di.w = max(di.w, 0.); float dl = length(di.xyz), a = clamp(dl / max(di.w, 1e-6), 0., 1.); vec3 l = di.xyz / max(dl, 1e-6);
  float nl0 = max(dot(n, l), .12), nl = max(dot(m, l), 0.), k = mix(1., clamp(nl / nl0, .15, 2.2), a * .92);
  vec3 F0 = mix(vec3(.04), alb, B.y), dif = alb * (1. - B.y) / 3.14159 * k;
  float rg = clamp(rug + (1. - a) * .35 + (tx.a - .5) * .18 * (1. - B.y), mix(.34, .12, B.y), 1.); { vec3 q1 = dFdx(m), q2 = dFdy(m); rg = min(1., sqrt(rg * rg + min(.3, 1.2 * (dot(q1, q1) + dot(q2, q2))))); } float ar = rg * rg; vec3 h = normalize(l + v); float nv = max(dot(m, v), .04);
  float nh = max(dot(m, h), 0.), vh = max(dot(v, h), 0.), g = 1. / mix(4. * nl * nv, 2., .5 * ar + .25);
  vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.);
  vec3 sp = F * ggx(nh, ar) * min(g, 6.) * nl * min(a / nl0, 3.);
  vec3 f = dif + min(sp, mix(vec3(.6), vec3(12.), B.y));
  /* cire : la lumière traverse */
  f += max(K.z, 0.) * alb * .12;
  vec3 e0 = E0 * f, e1 = E1 * f, e2 = E2 * f;
  if (uEnv > 0.){
    vec3 r = reflect(-v, m);
    /* le reflet part du bon endroit : on recoupe la boîte de la pièce (parallaxe corrigée) */
    vec3 q1 = (uBMax - vP) / r, q2 = (uBMin - vP) / r, q = max(q1, q2); float t = min(min(q.x, q.y), q.z); vec3 rr = vP + r * max(t, 0.) - uBCentre;
    float rgb2 = rug; vec3 env = textureLod(uCube, rr, rgb2 * uLodM).rgb;
    vec4 c0 = vec4(-1., -.0275, -.572, .022), c1 = vec4(1., .0425, 1.04, -.04), rq = rgb2 * c0 + c1; float a4 = min(rq.x * rq.x, exp2(-9.28 * nv)) * rq.x + rq.y; vec2 ab = vec2(-1.04, 1.04) * a4 + rq.zw;
    float et = dot(E0 + E1 + E2, vec3(.3, .55, .15)), oc = clamp(sqrt(et / uEMoy), 0., 1.);
    vec3 s = env * (F0 * ab.x + ab.y) * oc * uEnv, p = vec3(dot(E0, vec3(1.)), dot(E1, vec3(1.)), dot(E2, vec3(1.))) + 1e-5; p /= p.x + p.y + p.z;
    e0 += s * p.x; e1 += s * p.y; e2 += s * p.z;
  }
  e2 += K.x * alb * (K.w > 0. ? 1. : .22 + .78 * nv);
  if (uBrume.w > 0.){ float b = 1. - exp(-uBrume.w * max(0., uBrumeZ.x - vP.z) * (1. + .35 * sin(vP.x * 1.3 + 2. * sin(vP.y * .9)) * sin(vP.y * 1.1))); b = max(b, 1. - exp(-length(uOeil - vP) * uBrumeZ.y)); b = clamp(b, 0., 1.) * (K.w > 0. ? 0. : 1.); e0 *= 1. - b; e1 *= 1. - b; e2 = mix(e2, uBrume.rgb * (.86 + .3 * sin(vP.x * .55 + 1.7 * sin(vP.y * .42)) * sin(vP.y * .61 + 1.3 * sin(vP.x * .37))), b); }
${volume ? `
  if (vM == uMir){
    /* le miroir : pour chaque point, le rayon venu de l'œil repart selon la loi de la réflexion ; on regarde où il touche la table */
    vec3 r = reflect(-v, n), t0 = vec3(.93, .92, .89) * (.88 + .12 * pow(abs(1. - nv), 4.)); bool vu = false;
    vec3 oc = vP - uBete.xyz; float bb = dot(oc, r), cc = dot(oc, oc) - uBete.w * uBete.w, dd = bb * bb - cc;
    if (uBete.w > 0. && dd > 0. && -bb - sqrt(dd) > 0.){ vec3 q = vP + r * (-bb - sqrt(dd)), m2 = normalize(q - uBete.xyz); vec3 z = vec3(.55, .04, .02) * (.35 + .65 * max(m2.z, 0.)) * step(.12, abs(dot(m2, normalize(vec3(uBete.x * -1., 1., 0.))))) + pow(max(dot(m2, normalize(vec3(.3, -.4, .8))), 0.), 40.) * .8; e0 = z * .3; e1 = z * .3; e2 = z * .2; vu = true; }
    else if (r.z < -1e-4){ vec2 q = (vP + r * (-vP.z / r.z)).xy, f = (q - uFeu.xy) / uFeu.zw;
      if (all(greaterThan(f, vec2(0.))) && all(lessThan(f, vec2(1.)))){ vec2 lm = uFeuLm.xy + f * uFeuLm.zw; vec3 c = texture(uTab, f).rgb * uFeuT * t0 / 3.14159; e0 = texture(uL0, lm).rgb * c; e1 = texture(uL1, lm).rgb * c; e2 = texture(uL2, lm).rgb * c; vu = true; } }
    if (!vu){ vec3 q1 = (uBMax - vP) / r, q2 = (uBMin - vP) / r, q = max(q1, q2), but = vP + r * max(min(min(q.x, q.y), q.z), 0.); if (r.z < -1e-4){ vec3 w = vP + r * (-vP.z / r.z); if (length(w.xy - uTable.xy) < uTable.z) but = w; } vec3 s = textureLod(uCube, but - uBCentre, 0.).rgb * t0 * step(.001, uEnv); e0 = s * .4; e1 = s * .3; e2 = s * .3; }
  }` : ''}
  if (K.y > 0.){ e0 = vec3(0.); e1 = vec3(0.); e2 = alb * K.y; }
  if (float(vO) == uAlla.w) e2 += alb * uAlla.rgb;
  e0 = clamp(e0, 0., 400.); e1 = clamp(e1, 0., 400.); e2 = clamp(e2, 0., 400.);
  ${groupes ? 'o0 = vec4(e0, 1.); o1 = vec4(e1, 1.); o2 = vec4(e2, 1.);' : 'o0 = vec4(e0 * uPoids.x + e1 * uPoids.y + e2 * uPoids.z, 1.);'}
}`;

  /* une flamme de bougie : face à la caméra, debout ; uF = position et hauteur ; iB = graine, force */
  const VS_FL = TETE + `uniform mat4 uVP; uniform vec3 uOeil; uniform float uHalo; uniform vec4 uFl[${MAX.flammes}]; uniform vec4 uFc[${MAX.flammes}]; out vec2 q; flat out vec4 fc;
void main(){ vec4 f = uFl[gl_InstanceID]; fc = uFc[gl_InstanceID]; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 z = normalize(uOeil - f.xyz), x = normalize(cross(vec3(0., 0., 1.), z)), y = uHalo > .5 ? cross(z, x) : vec3(0., 0., 1.);
  if (uHalo > .5){ q = c * 2. - 1.; vec3 p = f.xyz + vec3(0., 0., f.w * .45) + (x * q.x + y * q.y) * f.w * 5.; gl_Position = uVP * vec4(p, 1.); }
  else { q = vec2((c.x * 2. - 1.) * .5, c.y * 1.2 - .08); vec3 p = f.xyz + (x * q.x + y * q.y) * f.w + z * f.w * .12; gl_Position = uVP * vec4(p, 1.); } }`;
  const FS_FL = TETE + `in vec2 q; flat in vec4 fc; uniform float uHalo, uT; out vec4 o;
float h1(float x){ return fract(sin(x * 91.7) * 4373.5); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
void main(){
  if (uHalo > .5){ float r = length(q); float g = exp(-r * r * 9.) * .5 + exp(-r * 6.) * .5; g *= smoothstep(1., .6, r); o = vec4(vec3(1., .52, .2) * g * .085 * fc.y, 0.); return; }
  float t = uT * 1.6 + fc.x * 17., y = q.y, sw = (n1(t) - .5) * .16 + (n1(t * 2.7 + 3.) - .5) * .07;
  float x = q.x - sw * y * y * fc.z, ht = .9 + .12 * (n1(t * 1.3 + 9.) - .5) * fc.z; y /= ht;
  float w = .155 * pow(clamp(y * 3.4 + .22, 0., 1.), .7) * pow(clamp(1. - y, 0., 1.), .72) * 1.25; if (y > 1. || y < -.05) discard;
  float d = abs(x) / max(w, 1e-4), c = smoothstep(1.05, .25, d) * smoothstep(-.05, .04, y);
  /* manteau clair, cœur plus sombre autour de la mèche, pied bleu */
  float coeur = smoothstep(.0, .35, y) , pte = smoothstep(.55, 1., y);
  vec3 col = mix(vec3(1., .62, .24), vec3(1., .80, .46), smoothstep(.9, .1, d)); col = mix(col, vec3(1., .46, .12), pte * .7);
  float lu = c * (5. + 26. * coeur * (1. - pte * .6)) * (1. - .45 * smoothstep(.45, 0., d) * smoothstep(.34, .12, y));
  vec3 bl = vec3(.12, .3, 1.) * smoothstep(1.15, .5, d) * smoothstep(.2, .02, y) * smoothstep(-.06, .02, y) * 1.6;
  float me = smoothstep(.022, .012, abs(q.x)) * smoothstep(.16, .12, q.y);
  o = vec4((col * lu * mix(.12, 1., smoothstep(.02, .22, y)) + bl) * (1. - me * .8) * fc.y, clamp(c * .5, 0., 1.)); }`;

  /* nappes de brume : de grands voiles couchés qui dérivent, redessinés à chaque image par-dessus la scène posée */
  const VS_NA = TETE + `uniform mat4 uVP; uniform vec4 uNa[12]; uniform float uT; out vec2 q; out vec3 p; flat out float g;
void main(){ vec4 n = uNa[gl_InstanceID]; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; g = float(gl_InstanceID); q = c; float a = uT * .021 + g * 1.7; p = n.xyz + vec3(c * n.w, 0.) + vec3(sin(a) * 1.6, cos(a * .8) * 1.2, .06 * sin(a * 2.3)); gl_Position = uVP * vec4(p, 1.); }`;
  const FS_NA = TETE + `in vec2 q; in vec3 p; flat in float g; uniform float uT; uniform vec4 uTeinte; uniform vec3 uOeil; out vec4 o;
float b2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main(){ float r = length(q); if (r > 1.) discard; vec2 u = p.xy * .55 + vec2(uT * .035, -uT * .02) + g * 7.3; float n = b2(u) * .5 + b2(u * 2.1 + uT * .03) * .28 + b2(u * 4.3 - uT * .04) * .15 + b2(u * 9.) * .07; float ras = clamp(abs(normalize(uOeil - p).z) * 3., .0, 1.); float a = smoothstep(1., .25, r) * smoothstep(.36, .80, n) * uTeinte.w * ras; o = vec4(uTeinte.rgb * a, a); }`;

  const FS_ASS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uG0, uG1, uG2; uniform vec3 uPoids;
void main(){ vec4 a = texture(uG0, vUv); o = vec4((a.rgb * uPoids.x + texture(uG1, vUv).rgb * uPoids.y + texture(uG2, vUv).rgb * uPoids.z) / max(a.a, 1.), 1.); }`;
  const FS_FIN = () => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS, uB; uniform float uExpo, uHalo, uT, uVig, uSat, uFondu;` + g.TIRAGE.GLSL.agx + `
float hh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){ vec3 c = texture(uS, vUv).rgb + texture(uB, vUv).rgb * uHalo; c *= uExpo; vec2 v = vUv - .5; c *= 1. - uVig * dot(v, v) * 1.6;
  vec3 d = agx(c); d = pow(max(d, 0.), vec3(1. / 2.2));
  float l = dot(d, vec3(.2126, .7152, .0722)); d = mix(vec3(l), d, uSat); d = mix(d, d * d * (3. - 2. * d), .42);
  o = vec4(clamp(d * uFondu + (hh(gl_FragCoord.xy + fract(uT) * 71.) - .5) / 255., 0., 1.), 1.); }`;
  const g = window;

  /* planche de textures : une couche par matière. Albédo moyen (pour les rebonds), clarté moyenne et contraste (pour le relief) :
     mesurés une fois sur les fichiers, pour ne pas relire huit images au chargement. */
  const MESURES = {
    lambris: [[0.0603, 0.0219, 0.0082], 0.1668, 0.0236], papier: [[0.2058, 0.1566, 0.0549], 0.3518, 0.1628], tapis: [[0.2417, 0.0804, 0.0642], 0.3016, 0.1441],
    platre: [[0.9342, 0.8678, 0.7727], 0.9341, 0.0076], parquet: [[0.0672, 0.0494, 0.0350], 0.2262, 0.0289], noyer: [[0.0899, 0.0167, 0.0032], 0.1685, 0.0180],
    chene: [[0.3227, 0.1218, 0.0296], 0.3836, 0.0575], ronce: [[0.2452, 0.0613, 0.0128], 0.2973, 0.0495], uni: [[1, 1, 1], 1, 0], nuit: [[0, 0, 0], 0, 0],
    pierre: [[0.8258, 0.6143, 0.3505], 0.7921, 0.0242], dallage: [[0.5333, 0.4382, 0.3313], 0.6672, 0.0551]
  };

  /* ── le foyer : une seule toile et un seul contexte pour toutes les pièces ; il garde textures, nuanceurs et cibles.
     Les pièces quittées restent sur la carte graphique tant qu'il y a de la place (deux), puis leur lumière est mise en boîte. ── */
  /* direction et rayon apparent de la Lune, communs aux fenêtres (une scène peut donner la sienne) */
  const LUNE = (() => { const a = -14.5 * Math.PI / 180, e = 8.6 * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e), 0.034]; })();
  let foyer = null;
  const GARDEES = 2;
  function allumerFoyer() {
    if (foyer) return foyer;
    const T = N.toile(document.createElement('div'), { budget: 2.3e6, dprMax: 2 });
    const H0 = foyer = { T, canvas: T.canvas, C: null, P: {}, tex: null, ci: null, TI: null, W: 0, H: 0, moi: null, pieces: [], generation: 0 };
    H0.C = g.VGL.creer(T.canvas, { alpha: false, antialias: false, nom: 'auberge',
      perdu() { H0.pieces.forEach((p) => p.oublier()); H0.pieces = []; H0.C._cuisson = null; H0.C._vide = null; H0.P = {}; H0.tex = null; H0.ci = null; H0.TI = null; H0.noir = null; H0.blanc = null; H0.W = H0.H = 0; H0.generation++; },
      restaure() { if (H0.moi) H0.moi.charger(); } });
    return H0;
  }
  /* décodage des images hors du fil principal (sinon chaque envoi à la carte redécode l'image) */
  const souffle = () => new Promise((ok) => setTimeout(ok, 0));
  const octets = (url) => { const i = url.indexOf(','), s = atob(url.slice(i + 1)), d = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) d[k] = s.charCodeAt(k); return new Blob([d], { type: url.slice(5, url.indexOf(';')) }); };
  const bitmap = async (img, conversion) => { try { return await createImageBitmap(img.src.startsWith('data:') ? octets(img.src) : img, { premultiplyAlpha: 'none', colorSpaceConversion: conversion }); } catch (e) { return img; } };
  /* la lumière livrée, découpée en ses neuf tuiles d'avance */
  async function tuiles(img, L, H) {
    const tout = await bitmap(img, 'none'), l = [];
    try { for (let n = 0; n < 9; n++) l.push(await createImageBitmap(tout, 0, n * H, L, H, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); } catch (e) { return img; }
    if (tout.close) tout.close();
    return l;
  }

  function lesProgrammes(C, P) {
    P.v = C.programme(VS(1), FS(1, 0), 'volumes'); P.p = C.programme(VS(0), FS(0, 0), 'plaques'); P.vg = C.programme(VS(1), FS(1, 1), 'volumes groupes'); P.pg = C.programme(VS(0), FS(0, 1), 'plaques groupes');
    P.fl = C.programme(VS_FL, FS_FL, 'flammes'); P.na = C.programme(VS_NA, FS_NA, 'nappes'); P.ass = C.programme(null, FS_ASS, 'dosage'); P.fin = C.programme(null, FS_FIN(), 'image finale');
  }
  async function equiper(F0) {
    if (F0.tex) return F0.tex;
    return (F0.tex = (async () => {
      const C = F0.C, gl = C.gl, gen = F0.generation, P = F0.P, n = m3.COUCHES.length;
      const im = await Promise.all(m3.COUCHES.map((nom) => (nom === 'uni' ? null : nom === 'nuit' ? N.image('au-nuit') : N.image('au-tx-' + nom)))), il = await N.image('au-lune'); if (gen !== F0.generation) throw new Error('contexte changé');
      /* compilés sans attendre avant d'être demandés : la page reste vivante pendant que la carte travaille */
      if (g.VGL.preparer) {
        const liste = [], faux = { programme: (...a) => { liste.push(a); return null; } };
        lesProgrammes(faux, {}); m3.programmesCuisson(faux);
        await g.VGL.preparer(gl, liste, { urgent: true }).promesse; await g.VGL.apres(gl, 1500); if (gen !== F0.generation) throw new Error('contexte changé');
      }
      lesProgrammes(C, P);
      const bm = await Promise.all(im.map((x) => x && bitmap(x, 'default'))); if (gen !== F0.generation) throw new Error('contexte changé');
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.SRGB8_ALPHA8, 1024, 1024, n);
      /* une matière par tour : la page respire entre deux envois */
      for (let i = 0; i < n; i++) { const x = bm[i]; await souffle(); if (gen !== F0.generation) throw new Error('contexte changé'); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); if (x && (x.naturalWidth || x.width) === 1024) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, x); else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(1024 * 1024 * 4).fill(255)); if (x && x.close) x.close(); }
      await souffle(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (C._an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso);
      F0.lune = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, F0.lune); if (il) gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, il); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([160, 160, 150, 255])); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    })());
  }

  /* o : { id, batir(B) → scene, tableau?: canvas, matieres?: {nom: {…}} }
     scene : { lumieres, flammes: [{ p, h, groupe, f }], boite: [min, max], centre, objets: n, echelle, loin, rebonds, expo, mobile, ames } */
  m3.moteur = function (hote, ctx, o) {
    const F0 = allumerFoyer(), canvas = F0.canvas;
    const I = { canvas, id: o.id || '', pret: false, scene: null, expo: 1, poids: [1, 1, 1], sat: 1.12, vignette: 0.6, halo: 0.22, detruit: false, boite: null, temps: null };
    const C = F0.C, gl = C.gl;
    let W = 0, H = 0, TI = null, P = F0.P, vao = {}, nIdx = {}, cuite = null, S = null, tex = {}, ci = null, cube = null, cam = null, dims = [0, 0, 1], tampons = [];
    let acc = 0, sale = true, cubeFait = false, eMoy = 1, allume = 0, mvt = 0, fige = false, charge = null, dernier = 0;
    const NACC = 12;

    function tampon(a, type) { const b = gl.createBuffer(); tampons.push(b); gl.bindBuffer(type || gl.ARRAY_BUFFER, b); gl.bufferData(type || gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b; }
    function monterVao(m) {
      const n = m.pos.length / 3, nor = new Int8Array(n * 4), pos = tampon(new Float32Array(m.pos)), ids = tampon(new Uint8Array(m.ids)), r = {};
      for (let i = 0; i < n; i++) { nor[i * 4] = Math.round(m.nor[i * 3] * 127); nor[i * 4 + 1] = Math.round(m.nor[i * 3 + 1] * 127); nor[i * 4 + 2] = Math.round(m.nor[i * 3 + 2] * 127); }
      const bn = tampon(nor), buv = tampon(new Float32Array(m.uv)), bc = tampon(new Uint8Array(m.col)), bl = tampon(m.lm ? new Float32Array(m.lm) : m.ou);
      for (const q of ['idx', 'idxOmbre', 'idxRebond']) {
        const v = (r[q] = gl.createVertexArray()), at = (i, b, k, t, nrm, pas, ent) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); if (ent) gl.vertexAttribIPointer(i, k, t, 0, 0); else gl.vertexAttribPointer(i, k, t, !!nrm, pas || 0, 0); }; gl.bindVertexArray(v);
        at(0, pos, 3, gl.FLOAT); at(4, ids, 4, gl.UNSIGNED_BYTE, 0, 0, 1); if (q === 'idx') { at(1, bn, 3, gl.BYTE, 1, 4); at(2, buv, 2, gl.FLOAT); at(3, bc, 4, gl.UNSIGNED_BYTE, 1); if (m.lm) at(5, bl, 2, gl.FLOAT); else at(5, bl, 2, gl.UNSIGNED_SHORT, 0, 0, 1); }
        tampon(new Uint32Array(m[q] || m.idxOmbre), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      }
      return r;
    }
    /* mettre la pièce sur la carte graphique : formes, puis lumière (mémoire de la visite, boîte livrée, ou calcul) */
    I.charger = () => charge || (charge = monter().catch((e) => { if (!I.detruit && !C.perdu) console.error(e); }).then(() => { charge = null; }));
    async function monter() {
      const h0 = performance.now(); tex.a = await equiper(F0); const lu = N.image('au-cuit-' + I.id), fond = o.fond ? await N.image(o.fond) : null; if (I.detruit || C.perdu) return; P = F0.P; const h1 = performance.now();
      /* les figures de la pièce se taillent par petits coups avant qu'on la bâtisse */
      for (const nom of o.figures || []) while (!m3.sculpterFigure(nom, 12)) { await souffle(); if (I.detruit || C.perdu) return; }
      await souffle(); if (I.detruit || C.perdu) return;
      const etatS = S && { m: S.matrices, a: S.ames }; const B = m3.Maillage(); I.scene = o.batir(B); const h2 = performance.now(); await souffle(); if (I.detruit || C.perdu) return; S = B.finir(); verifierLimites(I.id, S, I.scene); const h3 = performance.now();
      S.matrices = new Float32Array(256); for (let i = 0; i < 16; i++) S.matrices.set(X.un(), i * 16); S.ames = I.scene.ames ? I.scene.ames.slice() : [0, 0, 0, 0]; S.amesK = I.scene.amesK || 1; S.amesN = I.scene.amesN == null ? 1 : I.scene.amesN;
      if (etatS) S.matrices.set(etatS.m); I.S = S; if (I.scene.placer) I.scene.placer(I);
      await souffle(); if (I.detruit || C.perdu) return; P = F0.P;
      const sc = I.scene, tb = fond || (o.tableau ? o.tableau() : null); tex.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !fond); if (tb) gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, tb); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (C._an) gl.texParameterf(gl.TEXTURE_2D, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso);
      const vv = monterVao(S.vol), pp = monterVao(S.pla), nb = (m, q) => (m[q] || m.idxOmbre).length; vao = { v: vv.idx, p: pp.idx, vv, pp }; nIdx = { v: S.vol.idx.length, p: S.pla.idx.length };
      const no = [nb(S.pla, 'idxOmbre'), nb(S.vol, 'idxOmbre'), nb(S.pla, 'idxRebond'), nb(S.vol, 'idxRebond')];
      S.tirerOmbres = (reb) => { const q = reb ? 'idxRebond' : 'idxOmbre'; gl.bindVertexArray(pp[q]); gl.drawElements(gl.TRIANGLES, no[reb ? 2 : 0], gl.UNSIGNED_INT, 0); gl.bindVertexArray(vv[q]); gl.drawElements(gl.TRIANGLES, no[reb ? 3 : 1], gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); };
      const plie = (ob) => ob < S.amesN && S.ames[3];
      S.monde = (p, ob) => { if (plie(ob)) { const c = S.ames, d = V.sub(p, c); p = V.add(c, V.mul(d, S.amesK / (1 + c[3] * d[0]))); } return X.point(S.matrices.subarray(ob * 16, ob * 16 + 16), p); };
      S.normale = (n, p, ob) => { if (plie(ob)) { const d = V.sub(p, S.ames), al = S.ames[3] / (1 + S.ames[3] * d[0]); n = V.add(n, [al * V.dot(d, n) / Math.max(1e-3, 1 - al * d[0]), 0, 0]); } return V.norm(X.dir(S.matrices.subarray(ob * 16, ob * 16 + 16), n)); };
      const alb = m3.MATIERES.map((m) => { const c = m.uniforme || m.emission ? [0, 0, 0] : m.couche === 'tableau' ? [0.4, 0.4, 0.4] : MESURES[m.couche][0]; return c.map((v, i) => Math.min(0.92, v * m.teinte[i])); });
      await souffle(); if (I.detruit || C.perdu) return;
      cuite = I.cuite = m3.cuisson(C, S, { echelle: sc.echelle || 1, loin: sc.loin || 16, albedos: alb, mobile: sc.mobile });
      const h4 = performance.now(), livre = m3.CUITS && m3.CUITS[I.id], bt = I.boite && I.boite.signe === signature() ? I.boite.d : null; let source = bt;
      if (!source && livre && !I.sansBoite && livre === signature()) { const image = await lu; source = image && await tuiles(image, S.L, S.H); } if (I.detruit || C.perdu || !cuite) return;
      if (source) ouvrir(source); else relancer();
      cubeFait = false; mm = null; F0.pieces = F0.pieces.filter((p) => p !== I); F0.pieces.push(I); while (F0.pieces.length > GARDEES) F0.pieces[0].decharger();
      I.temps = { textures: h1 - h0, formes: h2 - h1, planche: h3 - h2, envoi: h4 - h3, lumiere: bt ? 'mémoire' : source ? 'boîte' : 'calcul', ouverture: performance.now() - h4 }; I.pret = true; if (o.pret) o.pret(I); if (dims[0] && F0.moi === I) cibles(); I.sale();
    }
    /* la signature dit si une boîte de lumière correspond à ces formes, à ces lampes et à ces réglages */
    const signature = I.signature = () => { let s = 0; const q = S.vol.pos, r = S.pla.pos; for (let i = 0; i < q.length; i += 7) s = (s * 31 + Math.round(q[i] * 500)) | 0; for (const v of r) s = (s * 31 + Math.round(v * 500)) | 0; for (const v of S.ames) s = (s * 31 + Math.round(v * 1000)) | 0; for (const l of I.scene.lumieres) for (const v of [...l.couleur, ...(l.o || l.pts.flat())]) s = (s * 31 + Math.round(v * 200)) | 0; return S.H + '-' + S.nVol + '-' + (s >>> 0).toString(36); };
    function ouvrir(source) {
      const sc = I.scene; cuite.decoder(source); cuite.toutPret(sc.lumieres); if (sc.mobile) cuite.separer(); eMoy = sc.eMoy || 1;
    }
    function relancer() { if (!cuite) return; cuite.demarrer(I.scene.lumieres, { rebonds: I.scene.rebonds }); I.boite = null; cubeFait = false; eMoy = I.scene.eMoy || 1; I.sale(); }
    I.relancer = relancer;
    /* lampes ou formes changées à la main : la lumière directe est refaite tout de suite, avec tous ses points ; les rebonds gardés
       (faibles et diffus) restent ceux d'avant. Pas de noir, pas d'attente. */
    I.changer = () => { if (!cuite) return; if (I.scene.mobile && cuite.finie) { cuite.sources(I.scene.lumieres); cuite.relumiere(48); I.boite = null; cubeFait = false; I.sale(); } else relancer(); };
    /* garder la lumière calculée le temps de la visite */
    I.mettreEnBoite = () => { if (!cuite || !cuite.finie || C.perdu) return null; return (I.boite = { signe: signature(), d: cuite.coder(), L: S.L, H: S.H }); };
    I.oublier = () => { I.pret = false; cuite = I.cuite = null; cube = null; matT = null; mm = null; tampons = []; ci = null; TI = null; W = H = 0; };
    I.decharger = () => { if (!I.pret) return; if (!I.boite) I.mettreEnBoite(); if (cuite) cuite.detruire(); for (const v of [...Object.values(vao.vv), ...Object.values(vao.pp)]) gl.deleteVertexArray(v); tampons.forEach((b) => gl.deleteBuffer(b)); if (!tex.prete) gl.deleteTexture(tex.t); tex.prete = false; if (cube) { gl.deleteTexture(cube.t); gl.deleteFramebuffer(cube.f); gl.deleteRenderbuffer(cube.r); } if (matT) gl.deleteTexture(matT); F0.pieces = F0.pieces.filter((p) => p !== I); I.oublier(); };

    /* la planche des matières : quatre valeurs par matière, refaite quand la pièce change les siennes */
    let matT = null; const mats = () => {
      const n = m3.MATIERES.length, d = new Float32Array(n * 16);
      m3.MATIERES.forEach((m, i) => { const t = (o.matieres && o.matieres[m.nom] && Object.assign({}, m, o.matieres[m.nom])) || m, tb = t.couche === 'tableau', k = (!tb && MESURES[t.couche]) || [0, 0, 0]; d.set([...t.teinte, tb ? 99 : m3.COUCHES.indexOf(t.couche), t.rug, t.metal, t.relief, 1 / t.taille, t.emission * (t.lueur || 1), t.uniforme * (I.eclatTableau || 1), t.neige ? -t.neige : t.cire || 0, t.vitre || 0, k[1], k[2], 0, 0], i * 16); });
      if (!matT) matT = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, matT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, n, 0, gl.RGBA, gl.FLOAT, d);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return n;
    };
    let mm = null; I.majMatieres = () => { mm = null; I.sale(); };

    /* ── cibles (au foyer) ── */
    function cibles() {
      const [l, h, dpr] = dims, q = ctx.qualite, e = (q.niveau === 'eco' ? 0.72 : q.niveau === 'beau' ? 1 : 0.88) * q.echelle;
      const t = F0.T.tailler(l, h, dpr, e); dims[3] = t.k; if (t.w !== F0.W || t.h !== F0.H || !F0.ci || F0.eco !== (q.niveau === 'eco')) { F0.W = t.w; F0.H = t.h; F0.eco = q.niveau === 'eco'; creerCibles(); }
      W = F0.W; H = F0.H; ci = F0.ci; TI = F0.TI; acc = 0; sale = true;
    }
    function creerCibles() {
      const w = F0.W, h = F0.H; ci = F0.ci;
      if (ci) { for (const f of [ci.fs, ci.fm, ci.fg, ci.fv]) gl.deleteFramebuffer(f); for (const x of [ci.ts, ci.tv, ...ci.tg]) gl.deleteTexture(x); for (const r of ci.rb) gl.deleteRenderbuffer(r); }
      const txt = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f || gl.RGBA16F, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
      const rb = (f, n) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); return r; };
      const n = Math.min(F0.eco ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), ts = txt(), tg = [txt(), txt(), txt()], d = rb(gl.DEPTH_COMPONENT24), mc = rb(gl.R11F_G11F_B10F, n), md = rb(gl.DEPTH_COMPONENT24, n);
      const fs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fs); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ts, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      const fm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fm); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, mc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, md);
      const fg = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fg); tg.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i));
      /* l'image en mouvement : 32 bits par échantillon au lieu de 64 (moitié moins à écrire et relire sur la carte) ;
         l'image posée reste en 16 bits, octet pour octet la même */
      const tv = txt(gl.R11F_G11F_B10F), fv = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fv); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tv, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); ci = F0.ci = { fs, fm, fg, fv, ts, tv, tg, rb: [d, mc, md] };
      if (!F0.TI) F0.TI = g.TIRAGE.creer(C, { niveaux: 6 }); F0.TI.taille(w, h);
    }

    /* ── caméra : { oeil, cible, tx, ty (demi-ouvertures minimales), droit (verticales droites, par décentrement) } ── */
    I.camera = function (c) { cam = c; I.sale(); };
    function projeter(c, w, h, jx, jy) {
      const asp = w / h, mg = ctx.marges ? ctx.marges() : { haut: 0, bas: 0 }, hh = dims[1] || h, ub = (hh - (c.libre ? 0 : (mg.haut || 0) + (mg.bas || 0))) / hh;
      const ty = Math.max(c.ty / ub, c.tx / asp), tx = ty * asp, cible = c.droit ? [c.cible[0], c.cible[1], c.oeil[2]] : c.cible;
      let dy = c.droit ? (c.cible[2] - c.oeil[2]) / Math.hypot(c.cible[0] - c.oeil[0], c.cible[1] - c.oeil[1]) / ty : 0; dy -= c.libre ? 0 : ((mg.bas || 0) - (mg.haut || 0)) / hh;
      const pr = X.perspective(tx, ty, c.pres || 0.05, c.loin || 40, (c.dx || 0) + (jx || 0) / w * 2, dy + (jy || 0) / h * 2);
      return X.mul(pr, X.vue(c.oeil, cible, c.haut));
    }
    I.ecran = (p) => { if (!cam) return null; const q = X.clip(projeter(cam, dims[0], dims[1]), p); return q[3] <= 0 ? null : { x: (q[0] + 1) / 2 * dims[0], y: (1 - q[1]) / 2 * dims[1], w: q[3] }; };
    /* rayon sous le doigt : deux points du monde */
    I.rayon = (x, y) => { const c = cam, VP = projeter(c, dims[0], dims[1]), inv = inverse(VP), a = X.clip(inv, [x / dims[0] * 2 - 1, 1 - y / dims[1] * 2, 0.9]); return { o: c.oeil, d: V.norm(V.sub([a[0], a[1], a[2]], c.oeil)) }; };
    function inverse(m) {
      const a = Array.from(m), r = Array.from(X.un());
      for (let i = 0; i < 4; i++) { let p = i; for (let k = i + 1; k < 4; k++) if (Math.abs(a[i * 4 + k]) > Math.abs(a[i * 4 + p])) p = k; if (p !== i) for (let j = 0; j < 4; j++) { let t = a[j * 4 + i]; a[j * 4 + i] = a[j * 4 + p]; a[j * 4 + p] = t; t = r[j * 4 + i]; r[j * 4 + i] = r[j * 4 + p]; r[j * 4 + p] = t; }
        const d = a[i * 4 + i]; for (let j = 0; j < 4; j++) { a[j * 4 + i] /= d; r[j * 4 + i] /= d; } for (let k = 0; k < 4; k++) if (k !== i) { const f = a[i * 4 + k]; for (let j = 0; j < 4; j++) { a[j * 4 + k] -= f * a[j * 4 + i]; r[j * 4 + k] -= f * r[j * 4 + i]; } } }
      return new Float32Array(r);
    }

    function dessiner(VP, oeil, groupes, env) {
      if (mm !== m3.MATIERES.length) mm = mats(); const sc = I.scene, u = { uVP: VP, uMat: matT, uOeil: oeil, uPoids: I.poids, uBMin: sc.boite[0], uBMax: sc.boite[1], uBCentre: sc.centre, uEnv: env ? (sc.env || 1) : 0, uEMoy: eMoy, uAlla: I.alla || [0, 0, 0, -1], uLune: F0.lune, uLuneD: sc.lune || LUNE, uTable: sc.miroir ? sc.miroir.table : [0, 0, 0], uMir: sc.miroir ? m3.MAT[sc.miroir.mat] : -1, uBete: I.bete || [0, 0, 0, 0], uFeu: sc.miroir ? sc.miroir.feuille : [0, 0, 1, 1], uFeuLm: sc.miroir ? sc.miroir.lm : [0, 0, 0, 0], uFeuT: sc.miroir ? m3.MATIERES[m3.MAT[sc.miroir.feuilleMat]].teinte : [1, 1, 1], uBrume: sc.brume || [0, 0, 0, 0], uBrumeZ: sc.brumeZ || [0, 0], uLodM: 6.5 + Math.log2((sc.cube || 128) / 128), uObj: S.matrices, uAmes: S.ames, uAmesK: S.amesK, uAmesN: S.amesN, uL0: cuite.A.t[0], uL1: cuite.A.t[1], uL2: cuite.A.t[2], uL3: cuite.A.t[3], uTx: tex.a, uTab: tex.t };
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); if (sc.dos) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); }
      for (const k of ['p', 'v']) {
        const p = P[k + (groupes ? 'g' : '')]; C.utiliser(p, u);
        gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_CUBE_MAP, env ? cube.t : cubeNoir()); gl.uniform1i(p.u.uCube, 9);
        gl.bindVertexArray(vao[k]); gl.drawElements(gl.TRIANGLES, nIdx[k], gl.UNSIGNED_INT, 0);
      }
      gl.bindVertexArray(null); gl.disable(gl.CULL_FACE);
    }
    function cubeNoir() { if (!F0.noir) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.NEAREST); F0.noir = t; } return F0.noir; }
    function flammes(VP, oeil, t, halo) {
      const fl = I.scene.flammes; if (!fl || !fl.length) return;
      const a = new Float32Array(MAX.flammes * 4), b = new Float32Array(MAX.flammes * 4); let n = 0;
      for (const f of fl) { if (n >= MAX.flammes) break; if (f.eteinte || f.vie === 0) continue; a.set([f.p[0], f.p[1], f.p[2], f.h || 0.055], n * 4); b.set([f.graine || n * 1.37, (f.f || 1) * (f.vie == null ? 1 : f.vie), fige ? 0 : 1, 0], n * 4); n++; }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      C.utiliser(P.fl, { uVP: VP, uOeil: oeil, uHalo: 0, uT: t, uFl: a, uFc: b }); gl.bindVertexArray(C._vide || (C._vide = gl.createVertexArray())); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      if (halo) { gl.uniform1f(P.fl.u.uHalo, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
    }
    function nappes(VP, oeil, t) {
      const na = I.scene.nappes; if (!na) return; const a = new Float32Array(48); na.liste.forEach((n, i) => a.set(n, i * 4));
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); C.utiliser(P.na, { uVP: VP, uT: t, uTeinte: na.teinte, uOeil: oeil, uNa: a });
      gl.bindVertexArray(C._vide || (C._vide = gl.createVertexArray())); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, na.liste.length); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    /* reflets : la pièce vue de son centre, floutée par paliers */
    function faireCube() {
      const c = I.scene.cube || 128; if (!cube) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(c) + 1 | 0, gl.RGBA16F, c, c); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, c, c); cube = { t, r, f: gl.createFramebuffer() }; }
      const pp = I.poids, vies = (I.scene.flammes || []).map((f) => f.vie); I.poids = [1, 1, 1]; (I.scene.flammes || []).forEach((f) => { f.vie = 1; });
      const D = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]], e = I.scene.centre;
      D.forEach(([d, h], i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cube.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, cube.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, cube.r);
        gl.viewport(0, 0, c, c); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const VP = X.mul(X.perspective(1, 1, 0.03, 40), X.vue(e, V.add(e, d), h)); dessiner(VP, e, false, false); flammes(VP, e, 0, false);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube.t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); cubeFait = true; I.poids = pp; (I.scene.flammes || []).forEach((f, i) => { f.vie = vies[i]; }); I.sale();
    }
    /* suite de Halton : décalages sous le pixel */
    const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

    I.sale = () => { sale = true; };
    /* temps réellement écoulé depuis l'image précédente : la coquille borne le sien à un dixième de seconde, et une carte lente ferait
       durer trois fois plus longtemps chaque vol. Au-delà de trois secondes (onglet caché, pause), on reprend son pas. */
    let tPrec = null; I.pas = (t, dt) => { const d = tPrec == null ? -1 : t - tPrec; tPrec = t; return dt === 0 ? 0 : d > 0 && d < 3 ? Math.min(0.5, d) : dt; };
    /* ouverture longue : on le dit, au lieu de laisser un écran muet */
    let dit = null, t0Att = 0; function attendre() { const m = performance.now(); if (!t0Att) t0Att = m; if (dit || m - t0Att < 450) return; dit = document.createElement('div'); dit.setAttribute('role', 'status'); dit.className = 'au-seul'; dit.textContent = 'On allume les lampes…'; dit.style.cssText = "position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);padding:10px 20px;border-radius:22px;background:rgba(24,14,9,.82);border:1px solid rgba(226,186,116,.6);color:#f6e8cc;font:italic 17px 'Voyages Serif',Georgia,serif;pointer-events:none;white-space:nowrap"; hote.appendChild(dit); }
    const pretEnfin = () => { t0Att = 0; if (dit) { dit.remove(); dit = null; } };
    I.fige = (x) => { fige = x; };
    I.taille = function (l, h, dpr) { dims = [l, h, dpr || 1, dims[3] || 1]; if (I.pret && F0.moi === I) cibles(); };
    if (ctx.qualite.ecouter) ctx.qualite.ecouter(() => { if (I.pret && F0.moi === I) cibles(); });
    /* la toile est unique : elle passe chez la pièce qu'on regarde */
    function prendre() { if (F0.moi === I && canvas.parentNode === hote) return; F0.moi = I; hote.insertBefore(canvas, hote.firstChild); F0.pieces = F0.pieces.filter((p) => p !== I); if (I.pret) { F0.pieces.push(I); if (dims[0]) cibles(); } }
    /* allumage : portes et tableau d'abord, puis les flammes une à une ; la lumière de chaque groupe suit ses flammes */
    const DUREE = 2.4;
    function allumer(dt) {
      const fl = I.scene.flammes || []; if (fige) allume = DUREE + 1; else allume += dt; if (allume > DUREE + 0.7 && I._allumee) return; I._allumee = allume > DUREE + 0.7;
      const s = [0, 0, 0], n = [0, 0, 0]; fl.forEach((f, i) => { const r = Math.max(0, Math.min(1, (allume - 0.25 - (DUREE - 0.5) * (f.rang != null ? f.rang : i / fl.length)) / 0.55)); f.vie = r * r * (3 - 2 * r); if (!f.eteinte) { s[f.groupe || 0] += f.vie; n[f.groupe || 0]++; } });
      const q = Math.min(1, allume / 0.7); I.part = [0, 1, 2].map((k) => (n[k] ? s[k] / n[k] : q * q * (3 - 2 * q))); 
    }
    I.part = [0, 0, 0]; I.rallumer = () => { allume = 0; I._allumee = false; };
    /* renvoie faux si rien n'est encore visible */
    I.image = function (t, dt) {
      prendre(); if (C.perdu) return false; if (!I.pret) { attendre(); I.charger(); return false; } if (t0Att) pretEnfin(); if (!cam) return false; if (!ci || ci !== F0.ci) cibles();
      const debut = performance.now();
      if (!cuite.finie) { const av = cuite.faits, fini = I.parImage ? cuite.avancer(I.parImage) : cuite.auRythme(12); if (cuite.faits !== av || fini) sale = true; if (fini) faireCube(); else if (!cubeFait && cuite.faits > cuite.total * 0.3) faireCube(); } else { if (!cubeFait) faireCube(); /* pièces mobiles : les rebonds se séparent de la lumière directe en coulisse, pendant qu'on regarde */ if (cuite.aSeparer) { if (I.parImage) cuite.separerTout(); else cuite.separerUnPeu(8); } }
      allumer(dt);
      const ms = fige ? 0 : t; const nz = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), h = (k) => { const v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); }; return h(i) * (1 - s) + h(i + 1) * s - 0.5; };
      if (sale) { acc = 0; sale = false; mvt = 1; } else mvt = 0;
      const repos = !mvt && cuite.finie, calme = repos && acc >= NACC && I._allumee;
      /* caméra posée : trente images par seconde suffisent aux flammes ; « sans mouvement » : plus rien à dessiner */
      if (calme && !I._photo) { const libre = (fige && dernier < 0) || (!fige && t - dernier < 0.030 && t >= dernier); if (o.sculpte) m3.sculpterUnPeu(libre ? 9 : 4); if (libre) return true; }
      dernier = calme && fige ? -1 : t;
      I.poids = [1 + 0.07 * nz(ms * 2.1) + 0.05 * nz(ms * 5.3 + 7), 1 + 0.10 * nz(ms * 2.7 + 40) + 0.06 * nz(ms * 7.1 + 9), 1].map((x, i) => x * (I.dose ? I.dose[i] : 1) * I.part[i]);
      const VP = projeter(cam, W, H);
      if (repos && acc < NACC) {
        const j = projeter(cam, W, H, hal(acc + 1, 2) - 0.5, hal(acc + 1, 3) - 0.5);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ci.fg); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); if (!acc) gl.clear(gl.COLOR_BUFFER_BIT); gl.depthMask(true);
        /* accumulation : profondeur d'abord mise à neuf, puis addition */
        gl.clear(gl.DEPTH_BUFFER_BIT); accumuler(j); acc++;
      }
      const bouge = !repos || acc < 4;
      if (bouge) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ci.fm); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); dessiner(VP, cam.oeil, false, cubeFait);
        /* flammes et brumes peintes avant la réunion des échantillons : la profondeur n'a pas à sortir de la carte */
        nappes(VP, cam.oeil, ms); flammes(VP, cam.oeil, ms, true);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ci.fm); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ci.fv); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); // les échantillons ne sont pas relus
      } else {
        C.passe(P.ass, { _type: 'cible', f: ci.fs, w: W, h: H }, { uG0: ci.tg[0], uG1: ci.tg[1], uG2: ci.tg[2], uPoids: I.poids });
        gl.bindFramebuffer(gl.FRAMEBUFFER, ci.fs); gl.viewport(0, 0, W, H); nappes(VP, cam.oeil, ms); flammes(VP, cam.oeil, ms, true);
      }
      const vue = bouge ? ci.tv : ci.ts, hb = TI.halo({ _type: 'cible', t: vue, w: W, h: H }, {});
      C.passe(P.fin, null, { uS: vue, uB: hb, uExpo: I.expo * (I.scene.expo || 1), uHalo: I.halo / 6, uT: fige ? 0 : t, uVig: I.vignette, uSat: I.sat, uFondu: I.fondu == null ? 1 : I.fondu });
      I.dureeCpu = performance.now() - debut; return true;
    };
    function accumuler(j) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      /* deux passes : la profondeur seule, puis la couleur là où elle est égale (sinon les surfaces cachées s'ajouteraient) */
      gl.colorMask(false, false, false, false); dessiner(j, cam.oeil, true, cubeFait); gl.colorMask(true, true, true, true); dessiner(j, cam.oeil, true, cubeFait); gl.disable(gl.BLEND);
    }
    /* image vue d'un autre point, gardée comme « tableau » de la scène (verre dépoli de la chambre photographique) */
    let vueT = null;
    I.capturer = (c, l, h) => {
      if (!I.pret || !cuite.finie) return false; const neuf = !vueT || vueT.C !== cuite; if (neuf) vueT = { C: cuite, k: null };
      const k = C.cible(l, h, { format: 'rgba16f', profondeur: true, mip: true }), VP = X.mul(X.perspective(c.tx, c.ty, 0.05, 40), X.vue(c.oeil, c.cible)), pp = I.poids, av = tex.t;
      tex.t = blanc(); I.poids = [1, 1, 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.viewport(0, 0, l, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); dessiner(VP, c.oeil, false, cubeFait); flammes(VP, c.oeil, 0, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); I.poids = pp;
      gl.bindTexture(gl.TEXTURE_2D, k.t); gl.generateMipmap(gl.TEXTURE_2D); if (vueT.k) C.liberer(vueT.k); else gl.deleteTexture(av); vueT.k = k; tex.t = k.t; I.sale(); return true;
    };
    function blanc() { if (!F0.blanc) { F0.blanc = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, F0.blanc); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 20, 20, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); } return F0.blanc; }
    /* la scène emploie une texture faite ailleurs comme « tableau » */
    I.tableauDe = (t) => { if (tex.t && tex.t !== t && !tex.prete) gl.deleteTexture(tex.t); tex.t = t; tex.prete = true; I.sale(); };
    I.generation = () => F0.generation;
    I.repos = () => acc >= NACC && !!I._allumee;
    I.cam = () => cam; I.dims = () => dims; I.C = () => C; I.faireCube = () => faireCube();
    I.relumiere = (n) => { if (cuite && cuite.relumiere(n)) I.sale(); };
    /* photographie : même vue, plus de points ; tout se passe dans la même tâche, l'écran ne la voit pas */
    I.photo = async function (largeur) {
      for (let i = 0; i < 400 && !(I.pret && cuite && cuite.finie); i++) await new Promise((r) => setTimeout(r, 50)); if (!I.pret || C.perdu || !dims[0]) return null;
      prendre(); const l = dims[0], h = dims[1], k = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) / Math.max(l, h), Math.sqrt(6e6 / (l * h)), (largeur || 2048) / l); allume = 1e3; allumer(0);
      F0.W = W = Math.round(l * k); F0.H = H = Math.round(h * k); canvas.width = W; canvas.height = H; creerCibles(); TI = F0.TI; I._photo = true; acc = 0;
      for (let i = 0; i < NACC + 2; i++) { sale = false; I.image(dernier > 0 ? dernier + 0.001 : 0, 0); }
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(canvas, 0, 0); I._photo = false; F0.W = 0; cibles(); I.image(0, 0); return c;
    };
    I.detruire = function () { I.detruit = true; pretEnfin(); if (I.pret) { I.boite = I.boite || {}; I.decharger(); } if (canvas.parentNode === hote) canvas.remove(); if (F0.moi === I) F0.moi = null; };
    F0.moi = I; prendre(); I.charger();
    return I;
  };
})(window.AU);
