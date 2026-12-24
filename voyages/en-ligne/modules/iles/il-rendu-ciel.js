/* Les Îles de la casserole · le ciel (IL.rendu.ciel) : tables de bruit, heure → Soleil ou Lune, panorama du ciel.
   Le ciel entier (diffusion de Rayleigh et de Mie, ozone, cumulus en volume, voiles) est cuit dans une image panoramique,
   par tuiles, seulement quand l'heure change : il sert ensuite de fond, de reflet dans la mer et de lumière ambiante.
   Coefficients : Bruneton et Neyret 2008, Hillaire 2020 (valeurs publiées) ; nuages : méthode de Schneider et Vos 2015
   (érosion d'un bruit par un bruit plus fin), réécrite. */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {});
  const rad = Math.PI / 180;

  /* ── l'heure : direction et éclat de l'astre ── */
  const BR = [5.802e-6, 13.558e-6, 33.1e-6], OZ = [0.65e-6, 1.881e-6, 0.085e-6], BM = 4.4e-6;
  function transmission(elev, turb) {   // du sol vers l'astre
    const Rt = 6360e3, y0 = Rt + 60, dy = Math.sin(elev), dx = Math.cos(elev); let o = [0, 0, 0];
    const b = y0 * dy, disc = b * b - y0 * y0 + 6460e3 * 6460e3, d = -b + Math.sqrt(Math.max(0, disc)), n = 60; let pr = 0;
    for (let i = 0; i < n; i++) { const t1 = d * Math.pow((i + 1) / n, 2), t = (pr + t1) / 2, ds = t1 - pr; pr = t1; const h = Math.hypot(dx * t, y0 + dy * t) - Rt; if (h < 0) return [0, 0, 0];
      const r = Math.exp(-h / 8000), m = Math.exp(-h / 1200) * turb, oz = Math.max(0, 1 - Math.abs(h - 25000) / 15000); for (let c = 0; c < 3; c++) o[c] += (BR[c] * r + BM * m + OZ[c] * oz) * ds; }
    return o.map((v) => Math.exp(-v));
  }
  /* heure 0..24 → { soleil:[x,y,z], lune, astre:[x,y,z] (celui qui éclaire), couleur, nuit 0..1, expo } */
  R.heure = function (h) {
    h = ((h % 24) + 24) % 24;
    const lev = 6, dur = 12.9, a = (h - lev) / dur * Math.PI, elev = Math.sin(a) > 0 || (h > lev && h < lev + dur) ? 64 * rad * Math.sin(a) : -Math.min(50, 14 * Math.min(Math.abs(h - lev - dur), Math.abs(h - lev), Math.abs(h - lev + 24), Math.abs(h - lev - dur + 24))) * rad;
    const az = 0.12 + Math.min(1.12, Math.max(-0.1, (h - lev) / dur)) * Math.PI * 0.9;
    const soleil = [Math.cos(elev) * Math.cos(az), Math.sin(elev), -Math.cos(elev) * Math.sin(az)];
    const hn = h > 12 ? h - 21 : h + 3;   // la Lune monte pendant la nuit
    const le = (11.5 + hn * 2.6) * rad, la = (-66.5 - hn * 5) * rad; const lune = [Math.cos(le) * Math.cos(la), Math.sin(le), Math.cos(le) * Math.sin(la)];
    const nuit = 1 - IL.noyau.doux(-0.16, 0.01, Math.sin(elev)), jour = IL.noyau.doux(-0.02, 0.5, Math.sin(elev));
    const t = transmission(Math.max(elev, 0.4 * rad), 1.4), v = IL.noyau.doux(-0.022, 0.012, Math.sin(elev));
    const parSoleil = nuit < 0.5;
    const couleur = parSoleil ? t.map((c) => c * 21 * v) : [0.62, 0.78, 1.0].map((c) => c * 1.35 * IL.noyau.doux(0.5, 1, nuit));
    const crep = 1 - IL.noyau.doux(-0.16, 0.10, Math.sin(elev));
    const expo = Math.exp(Math.log(0.105) * (1 - crep) + Math.log(1) * crep) * (1 + 0.9 * IL.noyau.doux(0.35, 0.05, 0) * 0);
    return { h, elev, soleil, lune, astre: parSoleil ? soleil : lune, couleur, nuit, jour, expo: expo * (1 + 0.55 * (1 - IL.noyau.doux(0.05, 0.45, Math.sin(elev))) * (1 - crep)), crep };
  };

  const FS_BRUIT = `
in vec2 vUv; out vec4 o; uniform int uQuoi;
float hh(vec2 p, float n, float s){ return h12(mod(p, n) + s); }
float val(vec2 p, float n, float s){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hh(i, n, s), hh(i + vec2(1, 0), n, s), f.x), mix(hh(i + vec2(0, 1), n, s), hh(i + vec2(1, 1), n, s), f.x), f.y); }
float fbm(vec2 u, float n, float s){ float v = 0., a = .5, t = 0.; for (int k = 0; k < 6; k++){ v += a * val(u * n, n, s); t += a; a *= .52; n *= 2.; s += 17.; } return v / t; }
vec4 voro(vec2 u, float n, float s){ vec2 p = u * n, i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; vec2 id = vec2(0.), v1 = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 c = vec2(x, y), q = mod(i + c, n), r = c + .12 + .76 * h22(q + s) - f; float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; id = q; v1 = r; } else if (d < d2) d2 = d; }
  return vec4(sqrt(d1), sqrt(d2), h12(id + s * 1.7), 0.); }
float cime(vec2 u, out float id){ vec4 v = voro(u, 24., 3.); id = v.z; float r = .62 + .3 * v.z; float d = sqrt(max(0., 1. - pow(abs(v.x / r), 2.))); float fin = fbm(u, 48., 5.) - .5; return d * (.62 + .45 * v.z) + fin * .28 * d; }
void main(){
  if (uQuoi == 0){ vec4 v = voro(vUv + (vec2(fbm(vUv, 8., 2.), fbm(vUv, 8., 9.)) - .5) * .05, 16., 11.); float e = v.y - v.x;
    o = vec4(rampe(.18, .82, fbm(vUv, 5., 1.)), sat(e * 1.1), v.z, rampe(.15, .85, fbm(vUv, 13., 31.))); }
  else { float id, a, e = 1. / 1024.; float h = cime(vUv, id), hx = cime(vUv + vec2(e, 0.), a), hy = cime(vUv + vec2(0., e), a);
    vec2 g = clamp(vec2(hx - h, hy - h) / e / 24. * .5, -1., 1.); o = vec4(g * .5 + .5, sat(h), id); }
}`;
  const FS_B3 = `
in vec2 vUv; out vec4 o; uniform float uZ;
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float gr(vec3 p, float n){ vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); float r = 0.;
  for (int k = 0; k < 8; k++){ vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2); vec3 g = h33(mod(i + c, n) + .5) * 2. - 1.; vec3 w = mix(1. - u, u, c); r += w.x * w.y * w.z * dot(g, f - c); } return r; }
float wo(vec3 p, float n){ vec3 i = floor(p), f = fract(p); float d = 1.; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec3 c = vec3(x, y, z), r = c + h33(mod(i + c, n) + 7.) - f; d = min(d, dot(r, r)); } return 1. - sqrt(d); }
void main(){ vec3 p = vec3(vUv, uZ);
  float pf = 0., a = .5; for (float n = 4.; n < 33.; n *= 2.){ pf += a * gr(p * n, n); a *= .55; } pf = sat(pf * .9 + .5);
  float w1 = wo(p * 4., 4.) * .6 + wo(p * 8., 8.) * .3 + wo(p * 16., 16.) * .1, w2 = wo(p * 8., 8.) * .6 + wo(p * 16., 16.) * .4;
  o = vec4(sat(mix(pf, 1., 0.) * .55 + w1 * .62 - .10), sat(w1), sat(w2), pf); }`;

  /* le ciel nu : air, clair de lune, Voie lactée */
  const TETE_PANO = `
in vec2 vUv; out vec4 o; uniform sampler3D uB3; uniform vec3 uSoleil, uLune; uniform float uNuit; uniform vec2 uPanoT;
const float RT = 6360e3, RA = 6460e3;
const vec3 bR = vec3(5.802e-6, 13.558e-6, 33.1e-6), bO = vec3(.65e-6, 1.881e-6, .085e-6);
vec2 sph(vec3 p, vec3 d, float r){ float b = dot(p, d), c = dot(p, p) - r * r, h = b * b - c; if (h < 0.) return vec2(-1.); h = sqrt(h); return vec2(-b - h, -b + h); }
vec3 dens(float h){ return vec3(exp(-h / 8000.), exp(-h / 1200.) * 1.4, max(0., 1. - abs(h - 25000.) / 15000.)); }
vec3 od(vec3 p, vec3 L){ float d = sph(p, L, RA).y; vec3 s = vec3(0.); float pr = 0.; for (int i = 0; i < 9; i++){ float t1 = d * pow(abs((float(i) + 1.) / 9.), 2.), t = .5 * (pr + t1); s += dens(length(p + L * t) - RT) * (t1 - pr); pr = t1; } return s; }
vec3 att(vec3 s){ return exp(-(bR * s.x + 4.4e-6 * s.y + bO * s.z)); }
float omb(vec3 p, vec3 L){ float b = dot(p, L); if (b > 0.) return 1.; float d = sqrt(max(0., dot(p, p) - b * b)); return smoothstep(RT - 6000., RT + 9000., d); }
vec3 soleilEn(vec3 p, vec3 L){ return att(od(p, L)) * omb(p, L); }
vec3 visee(){ float v = max(0., (vUv.y - .5 * uPanoT.y) / (1. - uPanoT.y)), el = v * v * 1.5707963, az = (vUv.x - .5) * 6.2831853; return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); }
`;
  const FS_CLAIR = TETE_PANO + `
vec3 air(vec3 d, vec3 L, out vec3 tr, float g){
  vec3 p0 = vec3(0., RT + 120., 0.); float D = sph(p0, d, RA).y; vec3 s = vec3(0.), a = vec3(0.), m = vec3(0.), ms = vec3(0.); float pr = 0., mu = dot(d, L);
  for (int i = 0; i < 20; i++){ float t1 = D * pow((float(i) + 1.) / 20., 2.2), t = .5 * (pr + t1), ds = t1 - pr; pr = t1; vec3 p = p0 + d * t; vec3 q = dens(length(p) - RT) * ds; a += q * .5; vec3 T = att(a), S = soleilEn(p, L);
    s += T * S * q.x; m += T * S * q.y; ms += T * (bR * q.x + 4e-6 * q.y) * (S * .5 + .5 * att(od(p, normalize(vec3(L.x, max(L.y, .02), L.z)))) * smoothstep(-.22, .10, L.y)); a += q * .5; }
  tr = att(a); float pR = .0596831 * (1. + mu * mu), pM = .1193662 * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
  return s * bR * pR + m * 4e-6 * pM + ms * .055; }
void main(){ vec3 d = visee(), tr; vec3 c = air(d, uSoleil, tr, .78) * 21.;
  if (uNuit > .01){ vec3 tl; vec3 lu = air(d, uLune, tl, .72) * vec3(.80, .92, 1.1) * .20;
    vec3 axe = normalize(vec3(.55, .42, .72)); float b = dot(d, axe); float bande = exp(-b * b * 22.);
    float n = textureLod(uB3, d * 1.1 + .2, 0.).a * .6 + textureLod(uB3, d * 2.7 + .6, 0.).a * .4, pous = rampe(.35, .62, textureLod(uB3, d * 1.7 + .4, 0.).r);
    vec3 vl = mix(vec3(.020, .024, .040), vec3(.052, .043, .040), exp(-b * b * 90.)) * bande * (n * 1.5) * mix(.25, 1., pous);
    c += uNuit * (lu + vl * tr * .8 + vec3(.0026, .0046, .0100) * (1. + 1.4 * exp(-d.y * 7.))); }
  o = vec4(max(c, 0.), 1.); }`;
  /* les nuages seuls, bien plus fins : cumulus en volume (lobes rongés par trois échelles de bruit) devant des voiles hauts ;
     couleur prémultipliée, en racine, rapportée à uMax ; a : opacité */
  const FS_NUES = TETE_PANO + `
uniform float uCouv, uGraine, uVoile, uMax; uniform vec3 uFonce;
const float C0 = 640., C1 = 2500.;
#define B3(p) textureLod(uB3, p, 0.)
float forme(vec3 p, out float y){ y = (p.y - C0) / (C1 - C0); if (y < 0. || y > 1.) return 0.; vec3 q = p + vec3(uGraine * 9000., 0., uGraine * 4000.);
  float c = B3(q / vec3(21000., 60000., 21000.)).a, amas = B3(q / vec3(61000., 90000., 61000.) + .3).a; float couv = uCouv + (amas - .5) * .8;
  float b = B3(q / vec3(6400., 5600., 6400.)).r; float haut = .16 + .84 * sat(c * 1.5 - .35) * sat((b - .42) * 2.4 + .3);
  float f = rampe(0., .05, y) * (1. - rampe(haut * .35, haut, y)); return sat(b * .75 + c * .45 - (1. - couv)) * f; }
float nuage(vec3 p, bool fin){ float y, d = forme(p, y); if (d <= .004) return 0.; vec3 q = p + vec3(uGraine * 9000., 0., uGraine * 4000.);
  float e1 = B3(q / 1500.).g; if (!fin) return sat((d - (1. - e1) * .13) * 9.);
  float e2 = B3(q / 520. + .37).g, e3 = B3(q / 190. + .11).b; float r = (1. - e1) * .13 + (1. - e2) * .070 + (1. - e3) * .030 * (1. + y); return sat((d - r * mix(.75, 1.25, y)) * 11.); }
void main(){ vec3 d = visee(); vec3 L = uSoleil, c = vec3(0.); float A = 0.;
  if (d.y > .010 && uVoile > 0.){ float t = 9000. / (d.y + .02); vec2 p = d.xz * t; vec2 w = vec2(B3(vec3(p / 90000., .2)).a, B3(vec3(p / 90000., .7)).a) - .5; p = mat2(.86, -.5, .5, .86) * p + w * 26000.;
    float n = B3(vec3(p.x / 15000., p.y / 70000., .5)).a * .5 + B3(vec3(p.x / 5200., p.y / 32000., .1)).a * .32 + B3(vec3(p.x / 1700., p.y / 13000., .3)).a * .18; float k = rampe(.50, .78, n + .25 * w.x) * uVoile * exp(-.02 / d.y) * .5;
    vec3 S = soleilEn(vec3(0., RT + 9000., 0.) + vec3(d.x, 0., d.z) * t, L) * 21.; float mu = dot(d, L); vec3 cv = S * (.05 + .22 * pow(abs(sat(mu)), 8.)) + uNuit * vec3(.62, .78, 1.) * (.008 + .03 * pow(sat(dot(d, uLune)), 12.)); c = cv * k; A = k; }
  if (d.y > .004){ float t0 = C0 / d.y, t1 = min(C1 / d.y, t0 + 11000.); vec3 p0 = vec3(0., RT + 1500., 0.);
    if (t0 < 60000.){ float dt = (t1 - t0) / 64., t = t0 + dt * .8 * ign(gl_FragCoord.xy), T = 1.; vec3 s = vec3(0.); bool jour = uNuit < .5; vec3 LL = jour ? L : uLune, SC = soleilEn(p0, L) * 21. * (1. - uNuit) + uNuit * vec3(.62, .78, 1.) * .40;
      float mu = dot(d, LL), ph = mix(.0796 * (1. - .64) / pow(1.64 - 1.6 * mu, 1.5), .0796 * (1. - .09) / pow(1.09 + .6 * mu, 1.5), .45) + .02; ph = ph / (1. + ph * mix(1.2, 2.2, uNuit)); float pas = dt * 1.6; bool dedans = false;
      for (int i = 0; i < 110; i++){ if (t > t1 || T < .012) break; vec3 p = d * t; float y; if (!dedans){ if (forme(p, y) > .004){ dedans = true; t -= pas - dt * .4; continue; } t += pas; continue; }
        float dn = nuage(p, true); float h = dt * .55; if (dn > .01){ float ol = 0., st = 55.; vec3 q = p; for (int j = 0; j < 5; j++){ q += LL * st; ol += nuage(q, false) * st; st *= 1.9; }
          y = sat((p.y - C0) / (C1 - C0)); vec3 l = SC * ph * 3.1 * (exp(-ol * .016) + .30 * exp(-ol * .0032)) * (1. - .65 * exp(-dn * 5.)) + uFonce * (.30 + .9 * y); float a = 1. - exp(-dn * .034 * h); s += T * a * l; T *= 1. - a; }
        else if (forme(p, y) <= .004) dedans = false; t += h; }
      c = c * T + s; A = 1. - (1. - A) * T; } }
  o = vec4(sqrt(clamp(c / uMax, 0., 1.)), A); }`;
  /* réunion, en petit et en flottant : ce que la mer reflète, ce que la brume et l'ombre reçoivent */
  const FS_PANO = `
in vec2 vUv; out vec4 o; uniform sampler2D uClair, uNues; uniform float uMax; uniform vec2 uPanoT;
void main(){ float v = max(0., (vUv.y - .5 * uPanoT.y) / (1. - uPanoT.y)), y = sin(v * v * 1.5707963); vec3 c = texture(uClair, vUv).rgb; vec4 n = textureLod(uNues, vUv, 1.); vec3 s = n.rgb * n.rgb * uMax; float f = exp(-1300. / max(y, .004) / 34000.); s = mix(c * n.a, s, f); o = vec4(c * (1. - n.a) + s, 1. - n.a); }`;

  R.sourcesCiel = function () { const G = R.G, S = (f, n) => [null, G.tete + G.base + f, n]; return { bruit: S(FS_BRUIT, 'bruit'), b3: S(FS_B3, 'bruit 3D'), clair: S(FS_CLAIR, 'ciel nu'), nues: S(FS_NUES, 'nuages'), pano: S(FS_PANO, 'panorama') }; };
  R.tables = function (C) {
    const gl = C.gl, G = R.G, o = {};
    const src = R.sourcesCiel(), P = C.programme(...src.bruit), P3 = C.programme(...src.b3);
    const plan = (quoi, n) => { const c = C.cible(n, n, { format: 'rgba8', repete: true, mip: true }); C.passe(P, c, { uQuoi: quoi }); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.generateMipmap(gl.TEXTURE_2D); return c; };
    o.bruit = plan(0, 1024); o.cimes = plan(1, 1024);
    const n = 64, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, n, n, n);
    for (const [k, v] of [['TEXTURE_MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['TEXTURE_MAG_FILTER', gl.LINEAR], ['TEXTURE_WRAP_S', gl.REPEAT], ['TEXTURE_WRAP_T', gl.REPEAT], ['TEXTURE_WRAP_R', gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, gl[k], v);
    for (let z = 0; z < n; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); gl.viewport(0, 0, n, n); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); C.utiliser(P3, { uZ: (z + 0.5) / n }); C.plein(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.bindTexture(gl.TEXTURE_3D, t); gl.generateMipmap(gl.TEXTURE_3D); gl.bindTexture(gl.TEXTURE_3D, null);
    o.b3 = { t }; o.cn = C.texture(256, 1, { format: 'rgba16f', donnees: R.corpsNoir(256) });
    C.liberer(P); C.liberer(P3);
    return o;
  };
  R.ciel = function (C, tables) {
    const gl = C.gl, src = R.sourcesCiel(), P = { clair: C.programme(...src.clair), nues: C.programme(...src.nues), pano: C.programme(...src.pano) };
    let W = 0, jeu = null, autre = null, file = null, attente = null; const w = 1024, h = 320, PETIT = 1024;
    const fait = (N) => { const f = { format: 'rgba16f', mip: true }, j = { N, nues: C.cible(N, N * h / w, { format: 'rgba8', mip: true }), clair: C.cible(w, h, { format: 'rgba16f' }), pano: C.cible(w, h, f), max: 24 }; for (const c of [j.nues, j.clair, j.pano]) { gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); } return j; };
    const jeter = (j) => { if (j) for (const k of ['nues', 'clair', 'pano']) C.liberer(j[k]); };
    function lancer(o, N) { if (!autre || autre.N !== N) { jeter(autre); autre = fait(N); } file = { o, i: 0, N }; }
    const S = {
      pano: null, clair: null, nues: null, max: 24, T: [1 / w, 1 / h], astres: null,
      /* finesse voulue des nuages (px d'un tour d'horizon) : le ciel en place reste, le suivant sera plus fin */
      taille(N) { W = N; if (S.voulu && S.astres && jeu.N !== W && !file) lancer(S.voulu, W); },
      /* demande un ciel : d'abord en petit et vite (le curseur des heures reste suivi), puis repris en fin, par tuiles.
         avancer(n) en fait n, tout() finit tout. Lumière, exposition et ciel changent ensemble : lire S.astres. */
      demander(o) { S.voulu = o; if (file && file.N <= PETIT && S.astres) { attente = o; return; } lancer(o, Math.min(PETIT, W)); if (!S.astres) S.avancer(1e3, true); },
      avancer(n, un) {
        if (!file) return false; if (file.N <= PETIT) n = Math.max(n * 9, 9); const tx = 16, ty = 5, nt = tx * ty, o = file.o, heure = o.heure != null ? o.heure : 18.5, A = R.heure(heure), j = autre, H = j.nues.h, L = j.N;
        const cl = A.elev > 0 ? [0.55, 0.75, 1.15].map((v) => v * (0.25 + 1.5 * Math.sin(A.elev))) : [0, 0, 0], sun = A.couleur, max = A.nuit > 0.5 ? 0.8 : 24;
        const fonce = [0, 1, 2].map((q) => cl[q] * 0.9 + (A.nuit < 0.5 ? sun[q] * 0.012 : 0) + A.crep * [0.0050, 0.0072, 0.0120][q] + 0.06 * (1 - A.nuit) * [0.6, 0.55, 0.8][q]);
        const u = { uB3: tables.b3, uSoleil: A.soleil, uLune: A.lune, uNuit: A.nuit, uCouv: o.couv != null ? o.couv : 0.5, uGraine: o.graine || 0.3, uVoile: o.voile != null ? o.voile : 0.7, uPanoT: S.T, uFonce: fonce, uMax: max };
        for (let q = 0; q < n && file; q++) {
          if (file.i < nt) { const x = file.i % tx, y = (file.i / tx) | 0, a = Math.floor(L * x / tx), b = Math.floor(H * y / ty); gl.enable(gl.SCISSOR_TEST); gl.scissor(a, b, Math.floor(L * (x + 1) / tx) - a, Math.floor(H * (y + 1) / ty) - b); C.passe(P.nues, j.nues, Object.assign({}, u, { uPanoT: [1 / L, 1 / H] })); gl.disable(gl.SCISSOR_TEST); file.i++; continue; }
          if (file.i < nt + 4) { const y = file.i - nt; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h * y / 4, w, h / 4); C.passe(P.clair, j.clair, u); gl.disable(gl.SCISSOR_TEST); file.i++; continue; }
          gl.bindTexture(gl.TEXTURE_2D, j.nues.t); gl.generateMipmap(gl.TEXTURE_2D); C.passe(P.pano, j.pano, { uClair: j.clair, uNues: j.nues, uMax: max, uPanoT: S.T }); gl.bindTexture(gl.TEXTURE_2D, j.pano.t); gl.generateMipmap(gl.TEXTURE_2D);
          j.max = max; autre = jeu; jeu = j; S.pano = j.pano; S.clair = j.clair; S.nues = j.nues; S.max = max; S.astres = A; file = null; if (attente) { const o2 = attente; attente = null; lancer(o2, Math.min(PETIT, W)); } else if (j.N !== W) lancer(o, W); if (n > 900 && !un && file) S.avancer(n); return true;
        }
        return false;
      },
      tout() { return S.avancer(1e3); }, enCours: () => !!file,
      liberer() { jeter(jeu); jeter(autre); for (const k in P) C.liberer(P[k]); }
    };
    return S;
  };
  /* la vraie Lune : carte de Solar System Scope (CC BY 4.0), la même que celle de la brique `ciel` ; grise unie en attendant */
  R.lune = function (C) {
    const o = { t: C.texture(1, 1, { donnees: new Uint8Array([165, 165, 165, 255]) }).t };
    if (window.LUNE_CARTE) { const i = new Image(); i.onload = () => { if (!C.perdu) o.t = C.texture(0, 0, { source: i, repete: true, mip: true }).t; }; i.src = window.LUNE_CARTE; }
    return o;
  };

  /* le fond : panorama, étoiles, disque de l'astre */
  R.FS_CIEL = `
in vec2 vUv; out vec4 o; uniform vec3 uOeil, uDx, uDy, uDz; uniform vec3 uSoleil, uLune; uniform sampler2D uBruitC, uClair, uNues, uLuneT; uniform float uPixel, uMaxN, uCoupeOn;
float etoile(vec3 d, float n, float s){ vec3 a = abs(d); float f = a.x > a.y && a.x > a.z ? 0. : a.y > a.z ? 1. : 2.; vec2 u = f < .5 ? d.yz / d.x : f < 1.5 ? d.xz / d.y : d.xy / d.z; float cote = f + (f < .5 ? d.x : f < 1.5 ? d.y : d.z) > f ? 3. : 0.;
  u *= n; vec2 i = floor(u), q = fract(u) - .5; vec2 r = h22(i + f * 31. + cote * 57. + s); float m = h12(i + f * 11. + cote * 7. + s + 3.); q -= (r - .5) * .8; float px = n * uPixel * 1.05;
  float e = pow(m, 40.) * 3.4 + pow(m, 12.) * .10; float sc = 1. + .35 * sin(uTemps * (2. + 5. * r.x) + r.y * 40.); return e * sc * exp(-dot(q, q) / (px * px)) ; }
// la Lune éclairée par le Soleil couché : carte vraie, relief au terminateur, bord assombri (d'après la brique ciel)
vec4 lune(vec3 d){ const float R = .0098; vec3 x = normalize(cross(vec3(0., 1., 0.), uLune)), y = cross(uLune, x); vec2 p = -vec2(dot(d, x), -dot(d, y)) / R; float r2 = dot(p, p); if (dot(d, uLune) < 0. || r2 > 1.06) return vec4(0.); float z = sqrt(max(0., 1. - min(r2, 1.)));
  vec3 n = vec3(p, z); float a = -.35; n.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * n.xy; vec2 uv = vec2(atan(n.x, n.z) / 6.2831853 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159265 + .5); float px = uPixel / R; float t = textureLod(uLuneT, vec2(uv.x, 1. - uv.y), max(0., log2(px * 150.))).r;
  vec3 s = normalize(vec3(-.62, .30, .73)); float l = pow(max(0., dot(vec3(p, z), s)), .62); vec3 c = vec3(1., .97, .90) * (.10 + 1.12 * pow(t, 1.35)) * (l * .92 + .012); return vec4(c * (.8 + .2 * z), 1. - smoothstep(1. - px * 1.5, 1. + px * .5, sqrt(r2))); }
void main(){ vec2 p = vUv * 2. - 1.; vec3 d = normalize(uDz + uDx * p.x + uDy * p.y); if (uSousEau > .5){ o = vec4(immerger(vec3(0.), 4000., uOeil.y, d), 6e4); return; } if (uCoupeOn > .5 && d.y < -.004){ o = vec4(mix(vec3(.010, .016, .024), vec3(.004, .005, .008), sat(-d.y * 3.)) * mix(6., .6, uNuit), 6e4); return; } vec3 dh = vec3(d.x, max(d.y, 0.), d.z);
  vec2 uv = panoUV(dh); vec3 col = textureLod(uClair, uv, 0.).rgb; vec4 n = d.y > .002 ? textureLod(uNues, uv + vec2(uTemps * .000018, 0.), 0.) : vec4(0.);
  // le bord des nuages, trop mou une fois agrandi : on le ronge d'un bruit fin, à l'échelle de l'écran
  if (n.a > .004){ vec2 q = vec2(atan(d.x, -d.z), d.y * 1.15); float e = texture(uBruitC, q * 1.9).a * .55 + texture(uBruitC, q.yx * 4.7 + .3).a * .45; float a = sat(n.a + (e - .5) * .8 * n.a * (1. - n.a) * 2.2); a = mix(a, a * a * (3. - 2. * a), .6); n.rgb *= sqrt(a / max(n.a, .02)); n.rgb *= .93 + .14 * e; n.a = a; }
  vec3 cn = n.rgb * n.rgb * uMaxN; float f = exp(-1300. / max(d.y, .004) / 34000.); cn = mix(col * n.a, cn, f); float nu = 1. - n.a;
  if (d.y > 0.){
    if (uNuit > .02){ float ex = exp(-.10 / (d.y + .03)); vec4 L = lune(d); float e = etoile(d, 46., 0.) + etoile(d, 90., 9.) * .55; float tn = h12(floor(d.xy * 60.)); col += e * mix(vec3(1., .86, .72), vec3(.74, .86, 1.), tn) * uNuit * ex * (1. - L.a);
      float r = acos(clamp(dot(d, uLune), -1., 1.)) / .0098; col = mix(col, L.rgb * 1.5, L.a * uNuit); cn += n.a * vec3(.62, .78, 1.) * uNuit * .30 * exp(-r * .32); col += vec3(.62, .78, 1.) * uNuit * (.050 * exp(-max(r - 1., 0.) * .55) + .008 * exp(-r * .07)); }
    float ms = acos(clamp(dot(d, uSoleil), -1., 1.)), rs = ms / .0085; col += uSolC * (1. - uNuit) * ((1. - rampe(.9, 1.1, rs)) * 14. + .05 * exp(-ms * 42.)); }
  o = vec4(min(col * nu + cn, vec3(900.)), 6e4); }`;
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
