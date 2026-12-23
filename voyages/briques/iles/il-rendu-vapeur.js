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
uniform sampler3D uB3; uniform vec4 uSrc[8], uSrcP[8]; uniform int uNb; uniform vec2 uVent; uniform vec3 uBmin, uBmax;
// uSrc : pied (x, y, z), force ; uSrcP : rayon au pied, hauteur, rougeoiement, part de cendre
float montee(float y){ return (y + y * y / 260.) / 12.; }
float panache(vec3 p, int i, out float y){ vec4 S = uSrc[i], Q = uSrcP[i]; vec3 q = p - S.xyz; y = q.y; if (y < -4. || y > Q.y) return 0.; float yy = max(y, 0.); vec2 x = uVent * montee(yy); float X = length(x); float r = Q.x * (.8 + .2 * smoothstep(0., 40., yy)) + .30 * yy + .09 * X; x += r * .55 * vec2(sin(yy / 61. - uTemps * .21 + S.x), cos(yy / 53. - uTemps * .19 + S.z)) * smoothstep(10., 90., yy); vec2 e = q.xz - x; float d = length(e) / r; if (d > 1.25) return 0.; float pu = textureLod(uB3, vec3(S.x * .013, yy / 520. - uTemps * .026, S.z * .017), 0.).a; pu = mix(1., .35 + 1.3 * rampe(.38, .62, pu), smoothstep(15., 90., yy)); return pu * (1. - smoothstep(.15, 1.15, d)) * (1. - smoothstep(Q.y * .35, Q.y, y)); }
float dens(vec3 p, bool fin, out float noir){ float s = 0., f = 0.; noir = 0.; for (int i = 0; i < uNb; i++){ float y; float d = panache(p, i, y); s = max(s, d); float k = d * uSrc[i].w * min(1., 2.6 * pow(uSrcP[i].x / (uSrcP[i].x + .3 * max(y, 0.)), .8)); f = max(f, k); noir = max(noir, d * uSrcP[i].w); } if (s <= .003) return 0.; noir /= max(s, .02); noir = min(noir, 1.);
  vec3 m = p - vec3(uVent.x, 9., uVent.y) * uTemps; float a = textureLod(uB3, m / 260., 0.).r, b = textureLod(uB3, (m + vec3(0., -3. * uTemps, 0.)) / 88., 0.).g; float n = a * .60 + b * .40; if (fin){ float c = textureLod(uB3, (m + vec3(0., -6. * uTemps, 0.)) / 31., 0.).b; n = n * .80 + c * .20; }
  n = rampe(.28, .82, n); return sat((s * 1.15 + n * 1.2 - 1.08) * 1.7) * smoothstep(0., .12, s) * f / max(s, .05); }
`;
  const FS_VOL = `
in vec2 vUv; out vec4 o; uniform vec3 uOeil, uDx, uDy, uDz; uniform sampler2D uScene; uniform float uAvecFond, uPas, uFeuK, uMer, uMiroir;
void main(){ vec2 p2 = vUv * 2. - 1.; vec3 d = normalize(uDz + uDx * p2.x + uDy * p2.y), e = uOeil; vec3 dv = d; if (uMiroir > .5){ e.y = 2. * uMer - e.y; d.y = -d.y; }
  vec3 iv = 1. / (d + step(abs(d), vec3(1e-5)) * 1e-5), a = (uBmin - e) * iv, b = (uBmax - e) * iv; vec3 mi = min(a, b), mx = max(a, b); float t0 = max(max(mi.x, mi.y), max(mi.z, 0.)), t1 = min(mx.x, min(mx.y, mx.z));
  if (uMiroir > .5 && d.y > 1e-4) t0 = max(t0, (uMer - e.y) / d.y);
  if (uAvecFond > .5) t1 = min(t1, texture(uScene, vUv).a); if (t1 <= t0){ o = vec4(0.); return; }
  float dt = (t1 - t0) / uPas; dt = max(dt, 9.); float t = t0 + dt * ign(gl_FragCoord.xy); float T = 1.; vec3 c = vec3(0.); float mu = dot(d, uSol.xyz); float ph = mix(.0796 * .64 / pow(1.36 - 1.2 * mu, 1.5), .0796, .55) * 2.2; vec3 haut = ambiant(vec3(0., 1., 0.)) , bas = ambiant(vec3(0., -.2, 0.)) ; float dm = 0., pm = 0.;
  for (int i = 0; i < 64; i++){ if (t > t1 || T < .015) break; vec3 p = e + d * t; float noir, dn = dens(p, true, noir); if (dn > .004){
      float n2, o1 = dens(p + uSol.xyz * 26., false, n2) * 26. + dens(p + uSol.xyz * 78., false, n2) * 62.;
      vec3 l = uSolC * mix(1., .30, uNuit) * ph * (exp(-o1 * .045) + .25 * exp(-o1 * .012)); float yb = p.y - uMer; vec3 am = mix(bas, haut, sat(.35 + yb / 420.)) * mix(.5, .22, uNuit);
      // la lave, en dessous : lueur voisine du sol, foyers, assombrie par l'épaisseur traversée
      vec3 f = vec3(0.); for (int k = 0; k < uNb; k++){ if (uSrcP[k].z <= 0.) continue; vec3 q = p - uSrc[k].xyz - vec3(0., 8., 0.); float r2 = dot(q, q); f += uSrcP[k].z * (2600. / (r2 + 2600.)) * mix(vec3(1., .22, .035), vec3(1., .36, .07), 2600. / (r2 + 2600.)); }
      vec2 u = domUV(p.xz); if (all(greaterThan(u, vec2(.01))) && all(lessThan(u, vec2(.99)))) f += texture(uLueur, u).rgb * 1.5 * exp(-max(yb, 0.) / 130.);
      float o3 = dens(p - vec3(0., 24., 0.), false, n2) * 24.; f *= uFeuK * (.17 + .62 * exp(-o3 * .05));
      vec3 al = mix(vec3(.92, .93, .95), vec3(.10, .092, .088), noir); float ex = dn * mix(.030, .055, noir); float w = 1. - exp(-ex * dt); vec3 s = al * (l + am + f); c += T * w * s; dm += T * w * t; pm += T * w; T *= 1. - w; }
    t += dt; }
  if (pm > .001){ vec3 q = brumer(c / pm, e, d, dm / pm); c = q * pm; } o = vec4(c, 1. - T); }`;
  const FS_POSE = `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uE; void main(){ vec4 c = texture(uT, vUv) * .25; for (int i = 0; i < 4; i++){ vec2 q = vec2(float(i & 1) * 2. - 1., float(i >> 1) * 2. - 1.); c += texture(uT, vUv + q * uE * .75) * .125; } c += (texture(uT, vUv + vec2(uE.x, 0.) * 1.2) + texture(uT, vUv - vec2(uE.x, 0.) * 1.2) + texture(uT, vUv + vec2(0., uE.y) * 1.2) + texture(uT, vUv - vec2(0., uE.y) * 1.2)) * .0625; o = c; }`;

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

  R.sourcesVapeur = function () { const G = R.G, commun = G.tete + G.base + G.ciel + G.brume; return { vol: [null, commun + DENS + FS_VOL, 'vapeur'], pose: [null, G.tete + FS_POSE, 'vapeur posée'], ec: [G.tete + VS_EC, commun + FS_EC, 'éclats'] }; };
  R.vapeur = function (C, tb) {
    const gl = C.gl;
    const P = IL.noyau.paresseux(C, R.sourcesVapeur());
    let bas = null, basR = null, niv = null; const I = C.instances(12, [4, 4, 4], 2048);
    function sources(o) {
      const s = (o.panaches || []).filter((p) => p.q > 0.02).slice(0, NS), a = new Float32Array(NS * 4), b = new Float32Array(NS * 4); if (!s.length) return null; const v = o.vent || [-5, 1.6]; const mi = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      s.forEach((p, i) => { a.set([p.x, p.y, p.z, Math.min(1.2, p.q)], i * 4); b.set([p.r, p.h, p.rouge || 0, p.noir || 0], i * 4); const T = (p.h + p.h * p.h / 230) / 13, r = p.r + 0.40 * p.h + 0.12 * Math.hypot(v[0], v[1]) * T; for (const [k, T2] of [[0, 0], [1, 1]]) { const rr = k ? r : p.r + 10, x = p.x + v[0] * T * T2, z = p.z + v[1] * T * T2; mi[0] = Math.min(mi[0], x - rr * 1.2); mx[0] = Math.max(mx[0], x + rr * 1.2); mi[2] = Math.min(mi[2], z - rr * 1.2); mx[2] = Math.max(mx[2], z + rr * 1.2); } mi[1] = Math.min(mi[1], p.y - 4); mx[1] = Math.max(mx[1], p.y + p.h); });
      return { a, b, n: s.length, v, mi, mx };
    }
    function volume(cible, src, f, o, miroir, fond, pas) {
      C.passe(P.vol, cible, Object.assign({}, f.U, f.vuCiel, { uB3: tb.b3, uSrc: src.a, uSrcP: src.b, uNb: src.n, uVent: src.v, uBmin: src.mi, uBmax: src.mx, uScene: fond || tb.cn, uAvecFond: fond ? 1 : 0, uPas: pas, uMiroir: miroir ? 1 : 0, uTemps: (o.t || 0) * (o.vapeurVite || 1) }));
    }
    function lier(cible) { gl.bindFramebuffer(gl.FRAMEBUFFER, cible.f); gl.viewport(0, 0, cible.w, cible.h); }
    return {
      cibles: (w, h, n) => [C.cible(Math.ceil(w / n.vapeur), Math.ceil(h / n.vapeur), { format: 'rgba16f' }), C.cible(Math.ceil(w / n.vapeur / 2), Math.ceil(h / n.vapeur / 2), { format: 'rgba16f' })],
      prendre(c, n) { bas = c[0]; basR = c[1]; niv = n; },
      dansReflet(refl, o, f) {
        const s = sources(o); if (!s) return; volume(basR, s, f, o, true, null, niv.pas * 0.6);
        lier(refl); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); C.utiliser(P.pose, { uT: basR, uE: [1 / basR.w, 1 / basR.h] }); C.plein(); gl.disable(gl.BLEND);
      },
      eclats(scene, liste, genre, f) {
        if (!liste || !liste.n) return; I.vider(); for (let i = 0; i < liste.n; i++) { const k = I.place(); I.data.set(liste.d.subarray(i * 12, i * 12 + 12), k); } I.envoyer();
        lier(scene); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        C.utiliser(P.ec, Object.assign({}, f.U, { uVP: f.cam.vp, uDroite: f.cam.droite, uHaut: f.cam.haut, uGenre: genre, uMin: genre ? 0 : f.U.uPixel * 0.8 })); I.tirer(4); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      },
      dessiner(scene, o, f) {
        const s = sources(o); this.eclats(scene, o.cendres, 1, f);
        if (s) { volume(bas, s, f, o, false, scene, niv.pas); lier(scene); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); C.utiliser(P.pose, { uT: bas, uE: [1 / bas.w, 1 / bas.h] }); C.plein(); gl.disable(gl.BLEND); }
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
