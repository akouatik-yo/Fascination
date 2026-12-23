/* Le Tisserand du chaos · les autres matières des fils. Mêmes états, mêmes trajectoires que la soie ; seule la façon de les
   montrer change, et chacune part d'une vraie grandeur du calcul :
   · verre et méduse : des membranes tendues entre voisins nés côte à côte ; elles s'amincissent quand la nappe s'étire, et leur
     couleur est celle d'une lame mince (interférences) de cette épaisseur-là ; trop étirées, elles se déchirent en filaments ;
   · écume : des bulles portées par le courant, chacune un état qui avance ; plus grosses là où il ralentit ;
   · encre : traits opaques qui se croisent dessus-dessous (lignes à halo : A. Appel, F. J. Rohlf, A. J. Stein, « The haloed line
     effect for hidden line elimination », SIGGRAPH 1979) ; épais quand l'état traîne, fins quand il file, renflés dans l'ombre ;
   · or : quelques fils massifs, opaques, qui reflètent un studio calculé, au-dessus d'un sol de laque noire. */
(function (CH) {
  'use strict';
  const FI = (CH.fils = CH.fils || {});

  FI.autresMatieres = function (F, O) {
    const { gl, C, COMMUN, TRONC, NUIT, BLOC } = O;
    let P = {}, w = 0, h = 0, ms = null, net = null;           // ms : cible à plusieurs échantillons ; net : sa version lissée
    const programme = (nom, vs, fs) => P[nom] || (P[nom] = C.programme(COMMUN + TRONC + vs, COMMUN + fs, nom));

    /* ruban face à l'œil, commun à l'encre et à l'or */
    const RUBAN = `
uniform float uMiroir, uSol;
vec4 ruban(inout vec3 p, vec3 T, float r, float cote, out vec3 S, out vec3 V){
  V = normalize(uOeil - p); S = cross(T, V); float ls = length(S); S = ls > 1e-4 ? S / ls : vec3(1., 0., 0.);
  if (uMiroir > .5) { p.y = 2. * uSol - p.y; S.y = -S.y; }
  return uVP * vec4(p + S * r * cote, 1.);
}
`;

    /* ── verre et méduse ── */
    const VS_MEMBRANE = `
uniform vec3 uL1, uL2; uniform float uRang;
out vec3 vN, vV, vC; out vec4 vX; out float vI;     // épaisseur, présence, travers (0..1), âge ; instant
void main(){
  int i = int(aT.x), c = gl_VertexID & 1; float k = float(gl_VertexID >> 1) * uPas;
  vec4 m0 = texelFetch(uMeta, ivec2(0, i), 0), m1 = texelFetch(uMeta, ivec2(0, i + 1), 0);
  Point a = courbe(i, aT.y, k, m0), b = courbe(i + 1, aT.y, k, m1);
  vec3 u = b.p - a.p; float large = length(u); Point q = a; if (c == 1) q = b;
  vec3 T = normalize(a.vit + b.vit + 1e-9), A = u / max(large, 1e-6);
  float tendu = large / .0026;                                                    // 1 : écart de naissance typique entre deux voisins
  float q0 = q.age / uLong, vie = a.vie * b.vie * pow(clamp(1. - q0, 0., 1.), .7) * smoothstep(0., 14., q.age);
  vie *= 1. - smoothstep(.028, .075, large);                                      // trop étirée : la membrane se déchire
  if (uRang > 1. && int(mod(float(i), uRang)) == int(uRang) - 1) vie = 0.;
  vec4 clip = uVP * vec4(q.p, 1.); vie *= smoothstep(.04, .4, clip.w);
  gl_Position = vie <= 0. ? vec4(2., 2., 2., 1.) : clip;
  vN = cross(T, A); vV = uOeil - q.p; vC = palette(q.v);
  vX = vec4(1. / (.55 + tendu * .5), vie, (mod(float(i), uRang) + float(c)) / uRang, q.age); vI = aT.y + k;
}`;
    const FS_MEMBRANE = `
in vec3 vN, vV, vC; in vec4 vX; in float vI; out vec4 o; uniform vec3 uL1, uL2;
void main(){
  vec3 N = normalize(vN), V = normalize(vV); float nv = dot(N, V); if (nv < 0.) { N = -N; nv = -nv; }
  float f = pow(1. - nv, 2.4), e = clamp(vX.x, .05, 1.8);
  // lame mince : différence de marche 2·n·e·cos, pour trois longueurs d'onde
  float ct = sqrt(1. - (1. - nv * nv) / 1.77), marche = 2. * 1.33 * e * 520. * ct;
  vec3 film = .5 - .5 * cos(6.28318 * marche / vec3(650., 532., 450.));
  film = mix(vec3(dot(film, vec3(.33))), film, 1.5); vec3 teinte = max(mix(vec3(.26, .70, 1.), film * vec3(1.15, .95, 1.25), .86), 0.);
  vec3 H1 = normalize(uL1 + V), H2 = normalize(uL2 + V);
  float s1 = pow(max(dot(N, H1), 0.), 900.), s2 = pow(abs(dot(N, H2)), 90.), dedans = pow(max(0., dot(-uL2, V)), 2.);
  float bord = smoothstep(.035, 0., min(vX.z, 1. - vX.z));                       // l'ourlet du voile
  // les nervures : la ligne des points partis ensemble, au même instant
  float fi = fwidth(vI) + 1e-4, tr = abs(fract(vI / 16. + .5) - .5) * 16., veine = smoothstep(1.4 * fi, 0., tr) * smoothstep(.45, .12, fi);          // seulement de près
  vec3 c = teinte * veine * (.05 + .3 * f) + teinte * (.034 + .85 * f + .05 * dedans) + vC * .012 + vec3(1., .98, .95) * s1 * .8 + teinte * s2 * .20 + mix(teinte, vec3(1.), .4) * bord * (.05 + .4 * f);
  o = vec4(c * vX.y, 0.);
}`;
    /* fil isolé (sans voisin) : un capillaire de verre */
    const VS_TUBE = RUBAN + `
uniform vec3 uL1; uniform float uTeinte; out vec3 vC; out vec4 vX; out vec2 vR;
void main(){
  int i = int(aT.x); vec4 m = texelFetch(uMeta, ivec2(0, i), 0), t = texelFetch(uMeta, ivec2(1, i), 0);
  Point c = courbe(i, aT.y, float(gl_VertexID >> 1) * uPas, m); float cote = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec3 T = normalize(c.vit + 1e-9), S, V, p = c.p; float w = max((uVP * vec4(p, 1.)).w, .01), px = uFocale / w;
  float r = max(uRayon * m.w, .8 / px); vec4 clip = ruban(p, T, r + .8 / px, cote, S, V);
  float q = c.age / uLong, tl = dot(T, uL1), tv = dot(T, V);
  gl_Position = clip; vC = mix(palette(c.v), t.rgb, t.a);
  vX = vec4(cote * (r + .8 / px) / r, c.vie * pow(clamp(1. - q, 0., 1.), .9) * part(i) * smoothstep(.03, .3, w) * min(1., uRayon * m.w * px / .8), max(0., sqrt(max(0., 1. - tl * tl)) * sqrt(max(0., 1. - tv * tv)) - tl * tv), .8 / px / r); vR = vec2(dot(S, uL1), c.age);
}`;
    const FS_TUBE = `
in vec3 vC; in vec4 vX; in vec2 vR; out vec4 o; uniform float uTeinte;
void main(){ float v = abs(vX.x), a = 1. - smoothstep(1. - vX.w, 1. + vX.w, v); v = min(v, 1.);
  float paroi = pow(abs(v), 6.) + .35 * smoothstep(.62, .72, v) * smoothstep(.84, .74, v), coeur = exp(-pow(abs((v - .12) * 7.), 2.)) * .10, l = pow(vX.z, 60.) * exp(-pow(abs((vX.x - vR.x * .55) * 5.), 2.));
  vec3 g = mix(vec3(.45, .8, .95), vC, uTeinte);
  o = vec4((g * (.05 + .8 * paroi + coeur) + vec3(1., .98, .94) * l * 2.2 + g * exp(-vR.y / 30.) * .9) * a * vX.y, 0.); }`;

    /* ── écume ── */
    const VS_BULLE = `
uniform float uEsp, uTeteF, uMaxPt; uniform vec3 uL1;
out vec4 vB; out vec3 vC; flat out float vH;
void main(){
  int i = int(aT.x); vec4 m = texelFetch(uMeta, ivec2(0, i), 0), t = texelFetch(uMeta, ivec2(1, i), 0);
  float tete = float(int(m.x) - 1 - uAvance) - aT.y;                              // tête, comptée depuis le tronçon
  // les bulles gardent leur rang derrière la tête : elles avancent avec elle
  float r0 = mod(mod(tete, uEsp) + uFrac, uEsp), k = r0 + float(gl_VertexID) * uEsp, rang = floor((tete + uFrac - k) / uEsp + .5);
  float h = h11(rang * 1.37 + float(i) * 3.71), h2 = h11(rang * 2.11 + float(i) * 1.13 + 7.);
  Point c = courbe(i, aT.y, k, m); float q = c.age / uLong;
  float r = uRayon * (.32 + .55 * h2 + 2.1 * pow(h, 9.)) * mix(1.5, .62, c.v) * m.w; r *= smoothstep(0., .05, q) * smoothstep(1., .86, q);
  bool non = k >= ${BLOC}. || tete + uFrac < k || c.vie < .5 || part(i) < .5;
  vec4 clip = uVP * vec4(c.p, 1.); float px = r * uFocale / max(clip.w, .02);
  gl_Position = non || clip.w < .06 ? vec4(2., 2., 2., 1.) : clip; gl_PointSize = min(2. * px + 1.5, uMaxPt);
  vB = vec4(px, clip.w, c.v, q); vH = h11(rang * 5.3 + float(i)); vC = mix(palette(c.v), t.rgb, t.a);
}`;
    const FS_BULLE = `
in vec4 vB; in vec3 vC; flat in float vH; out vec4 o; uniform vec3 uL1; uniform vec3 uDroiteL; uniform float uFoyer, uTeinte;
void main(){
  vec2 q = (gl_PointCoord * 2. - 1.) * vec2(1., -1.) * (vB.x + .75) / max(vB.x, .2); float r2 = dot(q, q), bord = .8 / max(vB.x, .8);
  if (r2 > (1. + bord) * (1. + bord)) discard;
  float z = sqrt(max(0., 1. - min(r2, 1.))), f = pow(1. - z, 2.6); vec3 n = vec3(q, z);
  // l'eau de la paroi descend : film mince en haut, épais en bas
  float e = 180. + 420. * (.5 - .5 * n.y) + 160. * vH; vec3 film = .5 - .5 * cos(6.28318 * 2. * 1.33 * e * sqrt(1. - r2 * .56) / vec3(650., 532., 450.));
  vec3 L = uDroiteL; float s = pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 90.), s2 = pow(max(dot(vec3(-q, z), normalize(L * .7 + vec3(0., 0., 1.))), 0.), 40.);
  float jour = .5 + .5 * dot(n, L);
  vec3 fond = mix(vec3(.010, .030, .055), vec3(.05, .13, .19), jour);
  vec3 c = fond + mix(vec3(.62, .82, .9), vec3(1., .97, .92), jour) * f * (.35 + .75 * jour) + film * (.05 + .30 * f) * jour + vC * (.10 + .55 * f) * (.5 + uTeinte) + vec3(1.) * (s * 1.3 + s2 * .28);
  float loin = exp(-max(0., vB.y - uFoyer) / uFoyer * 2.2); c *= .62 + .38 * smoothstep(-.9, .5, n.y); c = mix(vec3(.006, .018, .036), c, loin);
  float a = clamp((1. + bord - sqrt(r2)) / (2. * bord), 0., 1.); c = pow(c / (c + .55) * 1.35, vec3(1. / 2.2));
  if (a < .35) discard;
  o = vec4(c * a, a);
}`;

    /* ── encre ── */
    const VS_ENCRE = RUBAN + `
uniform vec3 uL1; uniform float uHalo; out vec4 vX; out vec3 vC; out float vD2;
void main(){
  int i = int(aT.x); vec4 m = texelFetch(uMeta, ivec2(0, i), 0), t = texelFetch(uMeta, ivec2(1, i), 0);
  Point c = courbe(i, aT.y, float(gl_VertexID >> 1) * uPas, m); float cote = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec3 p = c.p, T = normalize(c.vit + 1e-9), S, V; float w = max((uVP * vec4(p, 1.)).w, .01), px = uFocale / w, q = c.age / uLong;
  vec3 N = cross(c.vit, c.acc); N = length(N) > 1e-12 ? normalize(N) : vec3(0., 1., 0.); if (dot(N, uOeil - p) < 0.) N = -N;
  float ombre = .5 - .5 * dot(N, uL1);
  float r = uRayon * mix(2., .42, pow(c.v, .75)) * mix(.55, 1.55, ombre * ombre) * (.8 + .4 * m.z);                // lent : épais ; vif : fin ; renflé dans l'ombre
  r *= smoothstep(0., 40., c.age) * smoothstep(1., .55, q) * c.vie;                                                    // la plume se pose et se lève
  r *= mix(1., .62, clamp((w - uFoyer - .12) / .95, 0., 1.)); float reel = r * px, trait = max(reel, .42), ext = uHalo > .5 ? trait + 3.4 + .5 * reel : trait + .7;
  gl_Position = ruban(p, T, ext / px, cote, S, V); if (reel < .03 || w < .05) gl_Position = vec4(2., 2., 2., 1.);
  float prof = clamp((w - uFoyer - .12) / .95, 0., 1.);
  vX = vec4(cote * ext, trait, min(1., reel / .42) * mix(1., .20, prof), c.s); vD2 = uHalo > .5 ? 1. : 0.; vC = t.rgb * t.a;
}`;
    const FS_ENCRE = `
in vec4 vX; in vec3 vC; in float vD2; out vec4 o; uniform float uTeinte;
void main(){
  if (vD2 > .5) { o = vec4(0.); gl_FragDepth = gl_FragCoord.z + .008 * .11 * gl_FragCoord.w * gl_FragCoord.w; return; }        // le halo : le trait de devant efface un liseré de celui de derrière
  gl_FragDepth = gl_FragCoord.z;
  float a = clamp(vX.y + .5 - abs(vX.x), 0., 1.) * vX.z; if (a < .02) discard;
  vec3 encre = mix(vec3(.105, .085, .09), sqrt(vC) * vec3(.62, .5, .55), uTeinte);
  o = vec4(encre * a, a);
}`;

    /* une nappe pleine : le papier lui-même, entre deux fils voisins, cache ce qui passe derrière (formes creuses et serrées) */
    const FS_PAPIER = `
in vec4 vX; out vec4 o; void main(){ if (vX.y < .12) discard; o = vec4(0.); gl_FragDepth = gl_FragCoord.z + .008 * .05 * gl_FragCoord.w * gl_FragCoord.w; }`;

    /* ── or ── */
    const VS_OR = RUBAN + `
out vec3 vT, vS, vV, vP; out vec4 vX;
void main(){
  int i = int(aT.x); vec4 m = texelFetch(uMeta, ivec2(0, i), 0), t = texelFetch(uMeta, ivec2(1, i), 0);
  Point c = courbe(i, aT.y, float(gl_VertexID >> 1) * uPas, m); float cote = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec3 p = c.p, S, V; vT = normalize(c.vit + 1e-9); float q = c.age / uLong;
  float r = uRayon * (.55 + .9 * m.z) * m.w * smoothstep(0., 26., c.age) * smoothstep(1., .72, q) * c.vie;             // le fil s'effile aux deux bouts
  gl_Position = ruban(p, vT, r, cote, S, V); if (r < uRayon * .02) gl_Position = vec4(2., 2., 2., 1.);
  if (uMiroir > .5) vT.y = -vT.y; vS = S; vV = uOeil - p; vP = p; vX = vec4(cote, gl_Position.w, m.z, t.a * t.b);
}`;
    const FS_OR = `
in vec3 vT, vS, vV, vP; in vec4 vX; out vec4 o; uniform float uMiroir, uSol, uFoyer, uArgent; uniform vec3 uCD, uCH, uCA;
float boite(vec2 q, vec2 c, vec2 t, float d){ vec2 e = abs(q - c) - t; return smoothstep(d, -d, max(e.x, e.y)); }
// le studio : trois panneaux de lumière et un sol noir, vus dans la direction r (repère de la caméra)
vec3 studio(vec3 r){
  vec3 c = vec3(.020, .017, .017) + vec3(.30, .26, .21) * pow(smoothstep(-.5, 1., r.y), 2.) + vec3(.16, .10, .05) * smoothstep(.3, -1., r.y) * smoothstep(-.2, .8, r.x);
  if (r.z > -.98) { vec2 q = r.xy / (1. + r.z + .02); c += vec3(7., 6.4, 5.6) * boite(q, vec2(-.62, .55), vec2(.20, .34), .07); c += vec3(1.7, 2., 2.7) * boite(q, vec2(.86, .10), vec2(.10, .55), .09); c += vec3(4.2, 3.2, 2.2) * boite(q, vec2(.18, .98), vec2(.55, .07), .06); c += vec3(1.3, .62, .26) * boite(q, vec2(-.1, -1.05), vec2(.8, .12), .2); }
  return c;
}
void main(){
  float v = clamp(vX.x, -1., 1.); vec3 T = normalize(vT), S = normalize(vS), V = normalize(vV), F = normalize(cross(S, T)); if (dot(F, V) < 0.) F = -F;
  vec3 N = normalize(S * v + F * sqrt(1. - v * v)), R = reflect(-V, N); float nv = max(dot(N, V), 0.);
  vec3 r = vec3(dot(R, uCD), dot(R, uCH), -dot(R, uCA));
  vec3 F0 = mix(vec3(1., .66, .23), vec3(.86, .90, .96), clamp(vX.w * uArgent, 0., 1.)), fr = F0 + (1. - F0) * pow(1. - nv, 5.);
  // métal étiré : le reflet file un peu le long du fil
  vec3 a = .5 * studio(r) + .25 * studio(normalize(r + .16 * vec3(dot(T, uCD), dot(T, uCH), -dot(T, uCA)))) + .25 * studio(normalize(r - .16 * vec3(dot(T, uCD), dot(T, uCH), -dot(T, uCA))));
  vec3 c = a * fr + F0 * .06 * (.4 + .6 * nv); c *= .45 + .55 * nv;
  c *= mix(.10, 1., exp(-max(0., vX.y - uFoyer * .86) / uFoyer * 2.6));                            // le fond du volume tombe dans le noir
  if (uMiroir > .5) { if (vP.y > uSol) discard; c *= .20 * exp(-(uSol - vP.y) * 2.4); }
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

    /* fin d'image des matières opaques : fond, matière lissée, halo */
    const FS_FIN = `
in vec2 vUv; out vec4 o; uniform sampler2D uA, uH, uNuit; uniform int uGenre; uniform float uHalo, uT, uAsp, uFond, uExpo; uniform vec2 uTaille;
` + NUIT + `
float b2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y); }
void main(){
  vec4 a = texture(uA, vUv) * uExpo; vec3 lueur = texture(uH, vUv).rgb * uExpo; vec3 c;
  if (uGenre == 2) {          // papier ivoire : fibres, grain, cuvette de la plaque
    vec2 p = vUv * uTaille, d = p - .5 * uTaille; float g = b2(p * .021) * .5 + b2(p * .083 + 9.) * .3 + b2(p * vec2(.31, .09) + 3.) * .2, f = b2(p * .9) * .6 + b2(p * 1.9) * .4;
    vec2 m = .5 * uTaille - abs(d); float bord = min(m.x, m.y), c0 = min(uTaille.x, uTaille.y) * .035, pli = smoothstep(c0 - 1.6, c0, bord) - smoothstep(c0, c0 + 1.6, bord);
    vec3 papier = vec3(.945, .915, .845) + (g - .5) * vec3(.040, .042, .050) + (f - .5) * .022; papier *= 1. - .16 * dot(d, d) / dot(uTaille, uTaille) * 4. * .5;
    papier -= pli * .035 * vec3(1., 1.05, 1.2) * (m.x < m.y ? sign(d.x) : -sign(d.y)); papier *= 1. - .012 * step(c0, bord);
    float encre = a.a * (.86 + .22 * f - .10 * step(.80, f)); encre = clamp(encre, 0., 1.);     // l'encre boit le grain
    vec3 e = a.a > .003 ? a.rgb / a.a : vec3(0.); c = mix(papier, e, encre);
  } else {
    vec3 f = uGenre == 1 ? texture(uNuit, vUv).rgb * vec3(.8, 1.35, 1.15) + vec3(.0006, .0016, .0026) : vec3(.0016, .0013, .0012) * (1. + 1.6 * exp(-dot(vUv - vec2(.5, .42), vUv - vec2(.5, .42)) * 7.));
    f = pow(f * uFond, vec3(1. / 2.2)); c = a.rgb + f * (1. - a.a); vec3 l = lueur * uHalo; c = 1. - (1. - clamp(c, 0., 1.)) * (1. - clamp(l, 0., 1.));
  }
  o = vec4(c + (hash(gl_FragCoord.xy + fract(uT) * 71.) - .5) / 200., 1.);
}`;

    function cibles() {
      if (net) return; const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES)[0] || 1);
      net = C.cible(w, h, { format: 'rgba8' });
      const rb = gl.createRenderbuffer(), db = gl.createRenderbuffer(), f = gl.createFramebuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, db); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); ms = { f, rb, db };
    }
    function oter() { if (net) C.liberer(net); if (ms) { gl.deleteFramebuffer(ms.f); gl.deleteRenderbuffer(ms.rb); gl.deleteRenderbuffer(ms.db); } net = ms = null; }
    function ouvrir() { cibles(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); }
    function fermer(cam, o, vue, genre, halo) {
      gl.disable(gl.DEPTH_TEST); C.melange(null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, net.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      const l = halo ? O.tirage().halo(net, { seuil: [0.55, 1], poids: [0.5, 0.8, 1, 0.8, 0.5, 0.3] }) : net;
      const p = P.fin || (P.fin = C.programme(null, COMMUN + FS_FIN, 'fin des matières'));
      const nuit = F.nuitDe(cam);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(vue[0], vue[1], vue[2], vue[3]);
      C.utiliser(p, Object.assign({ uA: net, uH: l, uNuit: nuit, uGenre: genre, uHalo: halo || 0, uT: o.t || 0, uTaille: [vue[2], vue[3]], uExpo: o.apparait === undefined ? 1 : o.apparait }, F.decor(cam, o))); C.plein(); gl.bindVertexArray(null);
    }
    const autres = (o, fn) => { for (const [G, og] of o.autres || []) if (og.couleurs) fn(G, og); };
    const finesse = (cam) => Math.max(1, Math.min(1.7, cam.distance / 3.2));
    const lampe = (cam, a, b, c) => CH.noyau.vec.unit([0, 1, 2].map((i) => a * cam.droite[i] + b * cam.haut[i] - c * cam.avant[i]));

    const RENDUS = {
      meduse(cam, o, scene, vue) {
        C.versCible(scene); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        if (o.rangs > 1) {
          const m = Object.assign({}, o, { tolerance: (o.tolerance || 0.5) * 2.2, part: 1, marge: 0.05, choix: (i) => i % o.rangs !== o.rangs - 1 && i + 1 < (o.nb || F.fils), ouverture: 0 }), p = programme('membranes', VS_MEMBRANE, FS_MEMBRANE);
          O.trier(cam, m, w, h); C.utiliser(p, Object.assign(O.uniformes(cam, m, scene), O.lumieres(cam), { uRang: o.rangs })); C.melange('add'); O.tirer(p, 1);
          // les nervures : quelques fils du voile, et tout ce qui s'est déchiré
          F.accumuler(cam, Object.assign({}, o, { part: 1, choix: (i) => { const k = i % o.rangs; return k === 0 || k === o.rangs - 1 || k === 13 || k === 26; }, gain: 0.6, rayon: 0.0011, eclatTete: 3, tauTete: 6, plancher: 0.05, autres: null, palette: ['#3d6fb0', '#79cfe6', '#d6c6f4', '#ffdfe9'] }), scene);
        } else {
          const p = programme('capillaires', VS_TUBE, FS_TUBE), tube = (G, q) => { const u = Object.assign({}, q, { rayon: (q.rayonVerre || 0.018) * finesse(cam), brins: 1, marge: 0.02, ouverture: 0 }); O.trier(cam, u, w, h); C.utiliser(p, Object.assign(O.uniformes(cam, u, scene), { uL1: lampe(cam, -0.55, 0.75, 0.5), uTeinte: q.lanternes ? 0.75 : 0.3, uMiroir: 0, uSol: -9 })); C.melange('add'); O.tirer(p, 1); };
          for (const [G, og] of o.autres || []) G.accumuler(cam, Object.assign({}, og, { gain: 0.004 }), scene);
          tube(F, o);
          if (o.lanternes) F.accumuler(cam, Object.assign({}, o, { gain: 0.05, lampes: [], brins: 1 }), scene);
        }
        C.melange(null);
        F.finir(cam, Object.assign({}, o, { exposition: (o.expoVerre || 1.5) * (o.apparait === undefined ? 1 : o.apparait), halo: 0.07, saturation: 1.55, contraste: 4.5 }), scene, vue);
      },
      ecume(cam, o, scene, vue) {
        ouvrir(); const un = !(o.rangs > 1), esp = un ? 1 : 4, r = (o.rayonBulle || 0.0135) * Math.min(1.25, finesse(cam)), u = Object.assign({}, o, { rayon: r, marge: 0.05, brins: 1, ouverture: 0, tolerance: 99 }), p = programme('écume', VS_BULLE, FS_BULLE);
        O.trier(cam, u, w, h); C.utiliser(p, Object.assign(O.uniformes(cam, u, { w, h }), { uTeinte: un && o.lanternes ? 1.6 : 0, uEsp: esp, uMaxPt: gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1], uDroiteL: CH.noyau.vec.unit([-0.5, 0.75, 0.45]) }));
        C.melange(null); O.tirer(p, 1, gl.POINTS, () => BLOC / esp); fermer(cam, o, vue, 1, 0.16);
      },
      gravure(cam, o, scene, vue) {
        ouvrir(); const un = !(o.rangs > 1), u = Object.assign({}, o, { rayon: (o.rayonEncre || (un ? 0.0044 : 0.00135)) * finesse(cam), marge: 0.03, foyer: Math.max(0.15, cam.distance - 0.5), brins: 1, ouverture: 0, part: 1, choix: un ? null : (i) => (i * 7 + ((i / o.rangs) | 0) * 3) % 20 < 5 }), p = programme('encre', VS_ENCRE, FS_ENCRE);
        O.trier(cam, u, w, h); const U = Object.assign(O.uniformes(cam, u, { w, h }), { uL1: lampe(cam, -0.6, 0.7, 0.4), uTeinte: un && o.lanternes ? 1 : 0, uMiroir: 0, uSol: -9 });
        C.melange(null);
        if (o.plein && !un) { const q = programme('papier', VS_MEMBRANE, FS_PAPIER), m = Object.assign({}, u, { tolerance: 1.5, choix: (i) => i % o.rangs !== o.rangs - 1 && i + 1 < (o.nb || F.fils) }); O.trier(cam, m, w, h); C.utiliser(q, Object.assign(O.uniformes(cam, m, { w, h }), { uRang: o.rangs })); O.tirer(q, 1); O.trier(cam, u, w, h); }
        C.utiliser(p, Object.assign({ uHalo: 1 }, U)); O.tirer(p, 1); C.melange('premult'); C.utiliser(p, Object.assign({ uHalo: 0 }, U)); O.tirer(p, 1); fermer(cam, o, vue, 2, 0);
      },
      or(cam, o, scene, vue) {
        ouvrir(); const un = !(o.rangs > 1), u = Object.assign({}, o, { rayon: (o.rayonOr || (un ? 0.0125 : 0.0105)) * finesse(cam), marge: 0.03, brins: 1, ouverture: 0, part: 1, choix: un ? null : (i) => (i * 3 + ((i / o.rangs) | 0) * 7) % 20 === 0 }), p = programme('or', VS_OR, FS_OR);
        const sol = o.sol === undefined ? -1.06 : o.sol, U = Object.assign(O.uniformes(cam, u, { w, h }), { uSol: sol, uArgent: un ? 1 : 0, uCD: cam.droite, uCH: cam.haut, uCA: cam.avant });
        C.melange(null);
        O.trier(cam, u, w, h); C.utiliser(p, Object.assign({ uMiroir: 0 }, U)); O.tirer(p, 1);
        if (!cam.roulis && cam.oeil[1] > sol) { O.trier(cam, Object.assign({}, u, { marge: 3, tolerance: 1.4 }), w, h); C.utiliser(p, Object.assign({ uMiroir: 1 }, U)); O.tirer(p, 1); }
        fermer(cam, o, vue, 3, 0.34);
      }
    };
    return {
      taille(a, b) { w = a; h = b; oter(); },
      dessiner(cam, o, scene, vue) { const r = RENDUS[o.matiere]; if (!r) return false; r(cam, o, scene, vue); gl.disable(gl.DEPTH_TEST); C.melange(null); gl.bindVertexArray(null); return true; },
      detruire() { oter(); for (const k in P) C.liberer(P[k]); P = {}; }
    };
  };
})(window.CH);
