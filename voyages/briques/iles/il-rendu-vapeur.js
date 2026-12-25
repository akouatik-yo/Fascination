/* Les Îles de la casserole · vapeur, panaches, cendres et étincelles (IL.rendu.vapeur, IL.rendu.eclats).
   Le panache est une approximation annoncée : une colonne qui monte, s'élargit par entraînement et se couche dans le vent
   (d'après le modèle de panache de Morton, Taylor et Turner 1956 ; Briggs 1969 pour le panache couché), dont la densité
   est rongée par un bruit qui monte avec elle. Sa force vient de la chaleur que la lave cède à l'eau (il-lave.js).
   Il est traversé par le regard (marche en volume, au quart de la définition) et éclairé par la lave au-dessous et l'astre au-dessus.
   Les éclats suivent le tir parabolique avec frottement de l'air. */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {});
  const NS = 8;
  const DENS = `
uniform sampler3D uB3; uniform vec4 uSrc[8], uSrcP[8]; uniform float uPhase[8]; uniform int uNb; uniform vec2 uVent;
// uSrc : pied (x, y, z), force ; uSrcP : rayon au pied, hauteur, rougeoiement, part de cendre
float montee(float y){ return (y + y * y / 260.) / 12.; }
float panache(vec3 p, int i, out float y){ vec4 S = uSrc[i], Q = uSrcP[i]; vec3 q = p - S.xyz; y = q.y; if (y < -4. || y > Q.y) return 0.; float yy = max(y, 0.); vec2 x = uVent * montee(yy); float X = length(x); float r = Q.x * (.8 + .2 * smoothstep(0., 40., yy)) + .30 * yy + .09 * X; x += r * .55 * vec2(sin(yy / 61. - uTemps * .21 + uPhase[i]), cos(yy / 53. - uTemps * .19 + uPhase[i] * 1.7)) * smoothstep(10., 90., yy); vec2 e = q.xz - x; float d = length(e) / r; if (d > 1.25) return 0.; float pu = textureLod(uB3, vec3(uPhase[i] * .13, yy / 520. - uTemps * .026, uPhase[i] * .17), 0.).a; pu = mix(1., .35 + 1.3 * rampe(.38, .62, pu), smoothstep(15., 90., yy)); return pu * (1. - smoothstep(.15, 1.15, d)) * (1. - smoothstep(Q.y * .35, Q.y, y)); }
float dens(vec3 p, bool fin, out float noir){ float s = 0., f = 0.; noir = 0.; for (int i = 0; i < uNb; i++){ float y; float d = panache(p, i, y); s = max(s, d); float k = d * uSrc[i].w * min(1., 2.6 * pow(uSrcP[i].x / (uSrcP[i].x + .3 * max(y, 0.)), .8)); f = max(f, k); noir = max(noir, d * uSrcP[i].w); } if (s <= .003) return 0.; noir /= max(s, .02); noir = min(noir, 1.);
  vec3 m = p - vec3(uVent.x, 9., uVent.y) * uTemps; float a = textureLod(uB3, m / 260., 0.).r, b = textureLod(uB3, (m + vec3(0., -3. * uTemps, 0.)) / 88., 0.).g; float n = a * .50 + b * .50; if (fin){ float c = textureLod(uB3, (m + vec3(0., -6. * uTemps, 0.)) / 31., 0.).b; n = n * .76 + c * .24; }
  n = rampe(.28, .82, n); return sat((s * 1.08 + n * 1.62 - 1.24) * 1.7) * smoothstep(0., .12, s) * f / max(s, .05); }
`;
  /* la densité sans lecture de bruit : assez pour savoir ce que l'épaisseur du panache cache au loin */
  const DENS_G = `
float densG(vec3 p){ float s = 0., f = 0.; for (int i = 0; i < uNb; i++){ vec4 S = uSrc[i], Q = uSrcP[i]; vec3 q = p - S.xyz; float yy = max(q.y, 0.); if (q.y < -4. || q.y > Q.y) continue; vec2 x = uVent * montee(yy); float X = length(x), r = Q.x + .30 * yy + .09 * X; x += r * .55 * vec2(sin(yy / 61. - uTemps * .21 + uPhase[i]), cos(yy / 53. - uTemps * .19 + uPhase[i] * 1.7)) * smoothstep(10., 90., yy); float d = (1. - smoothstep(.15, 1.15, length(q.xz - x) / r)) * (1. - smoothstep(Q.y * .35, Q.y, yy)) * .85; s = max(s, d); f = max(f, d * S.w * min(1., 2.6 * pow(Q.x / (Q.x + .3 * yy), .8))); }
  return sat((s * 1.08 - .43) * 1.7) * f / max(s, .05); }
`;
  const FS_VOL = `
in vec2 vUv; out vec4 o; uniform int uTourV; uniform vec3 uOeil, uDx, uDy, uDz; uniform sampler2D uScene; uniform float uAvecFond, uPas, uFeuK, uMer, uMiroir;
void main(){ vec2 p2 = vUv * 2. - 1.; vec3 d = normalize(uDz + uDx * p2.x + uDy * p2.y), e = uOeil; vec3 dv = d; if (uMiroir > .5){ e.y = 2. * uMer - e.y; d.y = -d.y; }
  vec3 iv = 1. / (d + step(abs(d), vec3(1e-5)) * 1e-5); float t0 = 1e9, t1 = 0.;   // chaque panache, en deux boîtes (le pied, puis la partie couchée par le vent) : les pas ne se perdent plus dans le vide
  for (int k = 0; k < uNb; k++) for (int q = 0; q < 2; q++){ float ya = q == 0 ? 0. : uSrcP[k].y * .38, yb = q == 0 ? uSrcP[k].y * .38 : uSrcP[k].y; vec2 xa = uVent * montee(ya), xb = uVent * montee(yb); float r = 2.05 * (uSrcP[k].x + .30 * yb + .09 * length(xb)); vec3 A = vec3(min(xa, xb) - r, ya - 4.).xzy + uSrc[k].xyz, Z = vec3(max(xa, xb) + r, yb).xzy + uSrc[k].xyz; vec3 a = (A - e) * iv, b = (Z - e) * iv, mi = min(a, b), mx = max(a, b); float u = max(max(mi.x, mi.y), max(mi.z, 0.)), v = min(mx.x, min(mx.y, mx.z)); if (v > u){ t0 = min(t0, u); t1 = max(t1, v); } }
  if (uMiroir > .5 && d.y > 1e-4) t0 = max(t0, (uMer - e.y) / d.y);
  if (uAvecFond > .5) t1 = min(t1, texture(uScene, vUv).a); if (t1 <= t0){ o = vec4(0.); return; }
  float dt = (t1 - t0) / uPas; dt = max(dt, 11.); // le premier pas est décalé selon neuf rangs qui se répètent tous les trois points : la pose en fait la moyenne exacte, et le motif disparaît
  ivec2 g3 = ivec2(gl_FragCoord.xy) % 3; const int RANG[9] = int[9](0, 5, 7, 4, 8, 2, 6, 1, 3); int rang = RANG[g3.x + 3 * g3.y]; float t = t0 + dt * (float((rang + uTourV) % 9) + .5) / 9.; float T = 1.; vec3 c = vec3(0.); float mu = dot(d, uSol.xyz); float ph = mix(.0796 * .64 / pow(1.36 - 1.2 * mu, 1.5), .0796, .55) * 2.2; vec3 haut = ambiant(vec3(0., 1., 0.)) , bas = ambiant(vec3(0., -.2, 0.)) ; float dm = 0., pm = 0.;
  for (int i = 0; i < 64; i++){ if (t > t1 || T < .015) break; vec3 p = e + d * t; float noir, dn = dens(p, true, noir); if (dn > .004){
      float n2, o1 = dens(p + uSol.xyz * 24., false, n2) * 30. + densG(p + uSol.xyz * 78.) * 62.;
      vec3 l = uSolC * mix(1., .40, uNuit) * ph * mix(exp(-o1 * .045) + .25 * exp(-o1 * .012), exp(-o1 * .058) + .10 * exp(-o1 * .012), uNuit); float yb = p.y - uMer; vec3 am = mix(bas, haut, sat(.35 + yb / 420.)) * mix(.5, .16, uNuit);
      // la lave, en dessous : lueur voisine du sol, foyers, assombrie par l'épaisseur traversée
      vec3 f = vec3(0.); for (int k = 0; k < uNb; k++){ if (uSrcP[k].z <= 0.) continue; vec3 q = p - uSrc[k].xyz - vec3(0., 8., 0.); float r2 = dot(q, q); f += uSrcP[k].z * (2600. / (r2 + 2600.)) * mix(vec3(1., .22, .035), vec3(1., .36, .07), 2600. / (r2 + 2600.)); }
      vec2 u = domUV(p.xz); if (all(greaterThan(u, vec2(.01))) && all(lessThan(u, vec2(.99)))) f += texture(uLueur, u).rgb * mix(1.5, 1.3, uNuit) * exp(-max(yb, 0.) / mix(130., 105., uNuit));
      float o3 = dens(p - vec3(0., 22., 0.), false, n2) * 26. + densG(p - vec3(0., 64., 0.)) * 40. * uNuit; f *= uFeuK * mix(.17 + .62 * exp(-o3 * .05), .04 + .80 * exp(-o3 * .050), uNuit);   // la nuit, la lave n'éclaire que le ventre du panache : le haut reste à la Lune
      vec3 al = mix(vec3(.92, .93, .95), vec3(.10, .092, .088), noir); float ex = dn * mix(.030, .055, noir); float w = 1. - exp(-ex * dt); vec3 s = al * (l + am + f); c += T * w * s; dm += T * w * t; pm += T * w; T *= 1. - w; }
    t += dt; }
  if (pm > .001){ vec3 q = brumer(c / pm, e, d, dm / pm); c = q * pm; } o = vec4(c, 1. - T); }`;
  const FS_POSE = `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uE; uniform float uBouge; void main(){ vec2 e = uE * mix(.5, .95, uBouge); o = (texture(uT, vUv + e) + texture(uT, vUv - e) + texture(uT, vUv + vec2(e.x, -e.y)) + texture(uT, vUv + vec2(-e.x, e.y))) * .25; }`;
  /* les images successives, chacune avec ses rangs décalés, se fondent ; le panache devient lisse et coule. Si la caméra bouge, l'image d'avant est relue là où elle a glissé */
  const FS_FONDRE = `in vec2 vUv; uniform sampler2D uT, uAv; uniform float uA, uLoin; uniform vec3 uOeil, uDx, uDy, uDz; uniform mat4 uVPa; out vec4 o; void main(){ vec4 n = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); vec2 u = vUv; if (uLoin > 0.){ vec2 p = vUv * 2. - 1.; vec4 q = uVPa * vec4(uOeil + normalize(uDz + uDx * p.x + uDy * p.y) * uLoin, 1.); u = q.xy / q.w * .5 + .5; } float k = uA; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) k = 1.; o = k >= 1. ? n : mix(textureLod(uAv, u, 0.), n, k); }`;

  const VS_EC = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aV; layout(location=2) in vec4 aQ;   // position, taille ; vitesse, étirement ; température, voile, graine, âge
uniform mat4 uVP; uniform vec3 uDroite, uHaut, uOeil; uniform float uMin; out vec2 vC; out vec4 vQ; out vec3 vP;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vC = c; vQ = aQ; vec3 v = aV.xyz; vec2 s = vec2(dot(v, uDroite), dot(v, uHaut)); float l = length(s); vec2 a = l > .01 ? s / l : vec2(0., 1.), b = vec2(-a.y, a.x); float t = max(aP.w, distance(aP.xyz, uOeil) * uMin); vec2 q = a * c.y * (t + l * aV.w) + b * c.x * t; vP = aP.xyz + uDroite * q.x + uHaut * q.y; gl_Position = uVP * vec4(vP, 1.); }`;
  const FS_EC = `
in vec2 vC; in vec4 vQ; in vec3 vP; out vec4 o; uniform sampler2D uCN; uniform float uFeuK, uMer; uniform int uGenre; uniform vec3 uOeil;
void main(){ float r = dot(vC, vC); if (r > 1.) discard;
  if (uGenre == 0){ float k = exp(-r * 3.2) - .04; vec3 e = texture(uCN, vec2((vQ.x + 273. - 600.) / 1100., .5)).rgb; o = vec4(e * uFeuK * max(k, 0.) * vQ.y * 1.7, 0.); return; }
  float n = texture(uBruit, vC * .11 + vQ.z).r * .6 + texture(uBruit, vC * .27 + vQ.zz * 1.7).a * .4; float a = smoothstep(1., .1, r + (n - .5) * 1.5) * vQ.y; if (a < .004) discard; vec3 l = ambiant(vec3(0., 1., 0.)) * .5 + uSolC * .10; vec2 u = domUV(vP.xz); vec3 lu = texture(uLueur, u).rgb * exp(-max(vP.y - uMer, 0.) / 150.) * uFeuK * .55;
  vec3 al = mix(vec3(.045, .040, .038), vec3(.7), vQ.w); vec3 em = texture(uCN, vec2((vQ.x + 273. - 600.) / 1100., .5)).rgb * uFeuK * .5 * smoothstep(.75, .1, r) * n; vec3 c = al * (l + lu) + em; o = vec4(c * a, a); }`;

  R.sourcesVapeur = function () { const G = R.G, commun = G.tete + G.base + G.ciel + G.brume; return { vol: [null, commun + DENS + DENS_G + FS_VOL, 'vapeur'], pose: [null, G.tete + FS_POSE, 'vapeur posée'], fondre: [null, G.tete + FS_FONDRE, 'vapeur fondue'], ec: [G.tete + VS_EC, commun + FS_EC, 'éclats'] }; };
  R.vapeur = function (C, tb) {
    const gl = C.gl;
    const P = IL.noyau.paresseux(C, R.sourcesVapeur());
    let bas = null, basR = null, hist = null, niv = null, tourV = 0, vpAv = null; const I = C.instances(12, [4, 4, 4], 2048);
    function sources(o) {
      const s = (o.panaches || []).filter((p) => p.q > 0.02).slice(0, NS), a = new Float32Array(NS * 4), b = new Float32Array(NS * 4), ph = new Float32Array(NS); if (!s.length) return null; const v = o.vent || [-5, 1.6]; const mi = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      s.forEach((p, i) => { ph[i] = p.phase != null ? p.phase : p.x + p.z; a.set([p.x, p.y, p.z, Math.min(1.2, p.q)], i * 4); b.set([p.r, p.h, p.rouge || 0, p.noir || 0], i * 4); const T = (p.h + p.h * p.h / 230) / 13, r = p.r + 0.40 * p.h + 0.12 * Math.hypot(v[0], v[1]) * T; for (const [k, T2] of [[0, 0], [1, 1]]) { const rr = k ? r : p.r + 10, x = p.x + v[0] * T * T2, z = p.z + v[1] * T * T2; mi[0] = Math.min(mi[0], x - rr * 1.2); mx[0] = Math.max(mx[0], x + rr * 1.2); mi[2] = Math.min(mi[2], z - rr * 1.2); mx[2] = Math.max(mx[2], z + rr * 1.2); } mi[1] = Math.min(mi[1], p.y - 4); mx[1] = Math.max(mx[1], p.y + p.h); });
      return { a, b, ph, n: s.length, v, mi, mx };
    }
    function volume(cible, src, f, o, miroir, fond, pas) {
      C.passe(P.vol, cible, Object.assign({}, f.U, f.vuCiel, { uB3: tb.b3, uSrc: src.a, uSrcP: src.b, uPhase: src.ph, uNb: src.n, uVent: src.v, uScene: fond || tb.cn, uAvecFond: fond ? 1 : 0, uPas: pas, uMiroir: miroir ? 1 : 0, uTourV: miroir ? 0 : tourV, uTemps: (o.t || 0) * (o.vapeurVite || 1) }));
    }
    /* le rectangle de l'image où sont les panaches (0..1) : le reste de l'écran n'a rien à calculer */
    const PLEIN = [0, 0, 1, 1]; let zone = PLEIN;
    function cadrer(src, vp) {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0; const mo = (y) => (y + y * y / 260) / 12;
      for (let i = 0; i < src.n; i++) for (const [a, b] of [[0, 0.38], [0.38, 1]]) {
        const X = src.a[i * 4], Y = src.a[i * 4 + 1], Z = src.a[i * 4 + 2], h = src.b[i * 4 + 1], ya = h * a, yb = h * b, da = mo(ya), db = mo(yb), r = 2.05 * (src.b[i * 4] + 0.3 * yb + 0.09 * db * Math.hypot(src.v[0], src.v[1]));
        for (let q = 0; q < 8; q++) { const x = X + (q & 1 ? Math.max(src.v[0] * da, src.v[0] * db) + r : Math.min(src.v[0] * da, src.v[0] * db) - r), z = Z + (q & 2 ? Math.max(src.v[1] * da, src.v[1] * db) + r : Math.min(src.v[1] * da, src.v[1] * db) - r), y = Y + (q & 4 ? yb : ya - 4), w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w < 1) return PLEIN; const u = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5, v = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5 + 0.5; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      }
      return [Math.max(0, x0 - 0.02), Math.max(0, y0 - 0.02), Math.min(1, x1 + 0.02), Math.min(1, y1 + 0.02)];
    }
    /* la zone, en points de la cible, un peu plus large que la précédente pour que l'ancienne image s'efface aussi */
    function couper(c, z) { const x = Math.floor(z[0] * c.w), y = Math.floor(z[1] * c.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.max(0, Math.ceil(z[2] * c.w) - x), Math.max(0, Math.ceil(z[3] * c.h) - y)); }
    const unir = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
    let av1 = PLEIN, av2 = PLEIN;
    function lier(cible) { gl.bindFramebuffer(gl.FRAMEBUFFER, cible.f); gl.viewport(0, 0, cible.w, cible.h); }
    return {
      cibles: (w, h, n) => [C.cible(Math.ceil(w / n.vapeur), Math.ceil(h / n.vapeur), { format: 'rgba16f' }), C.cible(Math.ceil(w / n.vapeur / 2), Math.ceil(h / n.vapeur / 2), { format: 'rgba16f' }), Object.assign(C.double(Math.ceil(w / n.vapeur), Math.ceil(h / n.vapeur), { format: 'rgba16f' }), { neuf: true })],
      prendre(c, n) { if (c[2] !== hist) c[2].neuf = true; bas = c[0]; basR = c[1]; hist = c[2]; niv = n; },
      dansReflet(refl, o, f) {
        const s = sources(o); if (!s) return; volume(basR, s, f, o, true, null, niv.pas * 0.6);
        lier(refl); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); C.utiliser(P.pose, { uT: basR, uE: [1 / basR.w, 1 / basR.h], uBouge: 1 }); C.plein(); gl.disable(gl.BLEND);
      },
      eclats(scene, liste, genre, f) {
        if (!liste || !liste.n) return; I.vider(); for (let i = 0; i < liste.n; i++) { const k = I.place(); I.data.set(liste.d.subarray(i * 12, i * 12 + 12), k); } I.envoyer();
        lier(scene); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        C.utiliser(P.ec, Object.assign({}, f.U, { uVP: f.cam.vp, uDroite: f.cam.droite, uHaut: f.cam.haut, uGenre: genre, uMin: genre ? 0 : f.U.uPixel * 0.8 })); I.tirer(4); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      },
      dessiner(scene, o, f) {
        const s = sources(o); this.eclats(scene, o.cendres, 1, f);
        if (s) { const neuf = hist.neuf || !vpAv; if (neuf || !f.reprendre) { tourV = (tourV + 4) % 9; zone = neuf ? PLEIN : cadrer(s, f.cam.vp); const large = unir(zone, unir(av1, av2)); av2 = av1; av1 = zone; zone = large; couper(bas, zone); volume(bas, s, f, o, false, scene, niv.pas); C.passe(P.fondre, hist, Object.assign({}, f.vuCiel, { uT: bas, uAv: hist.lire, uA: neuf ? 1 : 0.26, uLoin: f.posee ? 0 : o.cam.dist, uVPa: vpAv || f.cam.vp })); hist.neuf = false; vpAv = f.cam.vp; gl.disable(gl.SCISSOR_TEST); }  lier(scene); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); C.utiliser(P.pose, { uT: hist.lire, uE: [1 / bas.w, 1 / bas.h], uBouge: neuf ? 1 : 0 }); couper(scene, zone); C.plein(); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); }
        else if (hist) hist.neuf = true;
        this.eclats(scene, o.etincelles, 0, f);
      }
    };
  };

  /* les éclats : tir parabolique, frottement, refroidissement ; feu = gerbes incandescentes, cendre = doigts noirs des jets */
  R.eclats = function (max, graine) {
    const A = IL.noyau.alea(graine || 5), p = { n: 0, d: new Float32Array(max * 12) }, vie = new Float32Array(max), dur = new Float32Array(max), gen = new Float32Array(max * 3); let tourne = 0;
    const e = {
      liste: p, max,
      /* o : { v, ouverture, az, incl, T, taille, dure, traine (s), frein, voile, vapeur } */
      lancer(x, y, z, n, o) {
        for (let q = 0; q < n; q++) {
          let i; if (p.n < max) i = p.n++; else { i = tourne; tourne = (tourne + 1) % max; }
          const a = o.az != null ? o.az + (A() - 0.5) * (o.ouverture || 0.5) : A() * 6.2832, inc = (o.incl != null ? o.incl : 0.12) + (A() - 0.5) * (o.ouverture || 0.5), v = o.v * (0.55 + 0.6 * A()), k = i * 12, s = Math.sin(inc);
          p.d.set([x + (A() - 0.5) * (o.large || 4), y, z + (A() - 0.5) * (o.large || 4), o.taille * (0.6 + 0.8 * A()), s * Math.cos(a) * v, Math.cos(inc) * v, s * Math.sin(a) * v, o.traine || 0, o.T, 0, A(), o.vapeur || 0], k);
          vie[i] = 0; dur[i] = o.dure * (0.6 + 0.8 * A()); gen[i * 3] = o.frein || 0.05; gen[i * 3 + 1] = o.voile != null ? o.voile : 1; gen[i * 3 + 2] = o.gonfle || 0;
        }
      },
      pas(dt, sol, vent) {
        for (let i = 0; i < p.n; i++) {
          const k = i * 12, d = p.d; vie[i] += dt; const u = vie[i] / dur[i];
          if (u >= 1) { p.n--; if (i < p.n) { d.copyWithin(k, p.n * 12, p.n * 12 + 12); vie[i] = vie[p.n]; dur[i] = dur[p.n]; gen.copyWithin(i * 3, p.n * 3, p.n * 3 + 3); i--; } continue; }
          const f = Math.exp(-gen[i * 3] * dt); d[k + 4] = (d[k + 4] - vent[0]) * f + vent[0]; d[k + 6] = (d[k + 6] - vent[1]) * f + vent[1]; d[k + 5] = d[k + 5] * f - 9.81 * dt; 
          d[k] += d[k + 4] * dt; d[k + 1] += d[k + 5] * dt; d[k + 2] += d[k + 6] * dt; d[k + 3] += gen[i * 3 + 2] * dt; d[k + 8] = Math.max(20, d[k + 8] - (d[k + 8] - 300) * 0.10 * dt * (d[k + 3] > 3 ? 2.2 : 1));
          const y = sol ? sol(d[k], d[k + 2]) : 0; if (d[k + 1] < y + 0.3) { d[k + 1] = y + 0.3; d[k + 4] *= 0.2; d[k + 6] *= 0.2; d[k + 5] = 0; if (y < 0.5) { vie[i] = dur[i]; } else vie[i] += dt * 1.5; }
          d[k + 9] = gen[i * 3 + 1] * Math.min(1, u * 14) * (1 - u * u);
        }
      }
    };
    return e;
  };
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
