/* La Cathédrale de poche · la lumière : soleil, nuage, ombres, projection du vitrail.
   Le soleil suit un arc « artistique » réglé pour que la rose éclaire la nef de 7 h à 19 h (simplification assumée :
   ni latitude ni saison). La lumière directe n'entre que par la rose : pour un point P de la nef, on suit le rayon vers
   le soleil jusqu'au plan du verre (couleur du vitrail à cet endroit, avec plombs et pierre), puis une carte de
   profondeur vue du soleil dit si un mur, un pilier ou l'ébrasement l'arrête. Le soleil ne traverse donc jamais un mur.
   La pénombre grandit avec la distance au verre (diamètre apparent du soleil, un peu exagéré) : on lit le vitrail à un
   niveau réduit d'autant. Le nuage est une ombre qui glisse sur la rose : sous lui, les couleurs projetées s'effacent,
   le vitrail reste éclairé par le ciel. Pose KC.lumiere. */
(function () {
  'use strict';
  const KC = window.KC;
  const DEG = Math.PI / 180;

  let gl = null, OG = null;
  let carte = null, progOmbre = null, cleOmbre = '';
  const etat = {
    sol: [0, 0.6, -0.8], coul: [1, 0.85, 0.65], E: 6,
    nuage: 0,          // couverture voulue (0 = ciel clair)
    nuageT: 0,         // temps du nuage (glisse)
    entree: 1,         // 0..1 : « le soleil sort d'un nuage » pendant le recul (piloté par la nef)
    mat: new Float32Array(16),
    poussiere: 1,
    journee: false, vitesse: 0.25   // journée autonome : heures par minute
  };

  /* arc du soleil : h en heures (0–24), 12 = midi doré */
  function soleil(h) {
    const az = (h - 11.2) * 13 * DEG;                        // 0 = juste derrière la rose
    const elDeg = 12 + 24 * Math.sin(Math.PI * Math.min(1, Math.max(0, (h - 6) / 13)));
    const el = elDeg * DEG;
    const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
    // couleur : or de midi, plus orangé quand il est bas ; intensité qui s'éteint sous 8°
    const bas = Math.max(0, Math.min(1, (24 - elDeg) / 14));
    const coul = [1.0, 0.86 - 0.16 * bas, 0.64 - 0.28 * bas];
    const E = 11 * Math.max(0, Math.min(1, (elDeg - 4) / 8));
    const nuit = h < 6.3 || h > 18.7;
    return { dir, coul, E: nuit ? 0 : E, el: elDeg, az: az / DEG };
  }

  function init(g) {
    gl = g; OG = KC.vitrail.gl; carte = null; progOmbre = null; cleOmbre = '';
  }

  /* ombre : texture de profondeur 24 bits, comparaison matérielle (PCF 2×2 bilinéaire) */
  function preparerCarte() {
    const N = KC.niveau === 'eco' ? 1024 : KC.niveau === 'beau' ? 4096 : 2048;
    if (carte && carte.N === N) return;
    if (carte) { gl.deleteTexture(carte.tex); gl.deleteFramebuffer(carte.fbo); }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    carte = { tex, fbo, N };
    cleOmbre = '';
  }

  /* matrice vue-projection orthographique depuis le soleil, ajustée à la boîte de la scène */
  function matriceSoleil(dir, boite) {
    const f = [-dir[0], -dir[1], -dir[2]];                   // direction de visée (vers la scène)
    let up = Math.abs(f[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const nz = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
    const x = nz(cr(f, up)), y = cr(x, f), z = [-f[0], -f[1], -f[2]];
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < 8; i++) {
      const p = [boite[i & 1 ? 3 : 0], boite[i & 2 ? 4 : 1], boite[i & 4 ? 5 : 2]];
      const q = [x[0] * p[0] + x[1] * p[1] + x[2] * p[2], y[0] * p[0] + y[1] * p[1] + y[2] * p[2], z[0] * p[0] + z[1] * p[1] + z[2] * p[2]];
      for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); }
    }
    // ortho : x,y → [-1,1], z (vue) : près = mx[2] (le plus vers le soleil), loin = mn[2]
    const sx = 2 / (mx[0] - mn[0]), sy = 2 / (mx[1] - mn[1]);
    const tx = -(mx[0] + mn[0]) / (mx[0] - mn[0]), ty = -(mx[1] + mn[1]) / (mx[1] - mn[1]);
    const near = -(mx[2] + 1), far = -(mn[2] - 1);
    const tz = -(far + near) / (far - near);
    const szz = -2 / (far - near);
    // colonnes (GL)
    const m = etat.mat;
    m[0] = sx * x[0]; m[4] = sx * x[1]; m[8] = sx * x[2]; m[12] = tx;
    m[1] = sy * y[0]; m[5] = sy * y[1]; m[9] = sy * y[2]; m[13] = ty;
    m[2] = szz * z[0]; m[6] = szz * z[1]; m[10] = szz * z[2]; m[14] = tz;
    m[3] = 0; m[7] = 0; m[11] = 0; m[15] = 1;
    return m;
  }

  const VS_OMBRE = `#version 300 es
layout(location=0) in vec3 aP;
uniform mat4 uM;
void main(){ gl_Position = uM * vec4(aP, 1.0); }`;
  const FS_OMBRE = `#version 300 es
precision mediump float;
void main(){}`;

  /* refait la carte d'ombre si le soleil ou la géométrie ont changé ; dessiner(programme) trace les opaques */
  function ombres(boite, cleGeo, dessiner) {
    preparerCarte();
    const s = etat.sol;
    const cle = cleGeo + '|' + carte.N + '|' + s.map((v) => v.toFixed(4)).join(',');
    if (cle === cleOmbre) return;
    cleOmbre = cle;
    if (!progOmbre) progOmbre = OG.programme(gl, VS_OMBRE, FS_OMBRE, 'lumiere-ombre');
    matriceSoleil(s, boite);
    gl.bindFramebuffer(gl.FRAMEBUFFER, carte.fbo);
    gl.viewport(0, 0, carte.N, carte.N);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.0, 4.0);
    gl.useProgram(progOmbre);
    gl.uniformMatrix4fv(progOmbre.u('uM'), false, etat.mat);
    dessiner(progOmbre);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    OG.rendre(gl);
  }

  /* avance l'heure (journée autonome) et le nuage */
  function pas(dt) {
    if (etat.journee) {
      let h = KC.etat.heure + dt * etat.vitesse / 60;
      if (h > 19) h = 7;
      KC.regler({ heure: h });
    }
    etat.nuageT += dt;
    const s = soleil(KC.etat.heure);
    etat.sol = s.dir; etat.coul = s.coul; etat.E = s.E;
  }

  /* GLSL commun : à inclure dans les nuanceurs de la nef (pose les uniformes avec poser(p, unites)) */
  const GLSL = `
uniform vec3 uSol, uSolCoul;
uniform float uSolE, uNuageT, uNuage, uEntree, uLumN;
uniform mat4 uOmbreMat;
uniform highp sampler2DShadow uOmbre;
uniform sampler2D uLumV;
uniform vec4 uRose;          // xy centre (x, y), z plan du verre, w rayon
float kcNuage(vec2 w){
  // ombre de nuage qui glisse sur la rose (w : coordonnées de la rose, ~[-1,1])
  vec2 p = w * 0.55 + vec2(uNuageT * 0.045, uNuageT * 0.011);
  float n = kcBruit(p) * 0.55 + kcBruit(p * 2.1 + 7.3) * 0.3 + kcBruit(p * 4.3 + 1.7) * 0.15;
  float seuil = mix(1.15, 0.2, uNuage);
  float c = smoothstep(seuil - 0.18, seuil + 0.18, n);
  return 1.0 - 0.94 * c;
}
float kcOmbre(vec3 P, vec3 N){
  vec3 q = P + N * 0.035 + uSol * 0.02;
  vec4 c = uOmbreMat * vec4(q, 1.0);
  vec3 t = c.xyz * 0.5 + 0.5;
  if (any(lessThan(t.xy, vec2(0.0))) || any(greaterThan(t.xy, vec2(1.0)))) return 1.0;
  float tx = 1.0 / float(textureSize(uOmbre, 0).x);
  float s = 0.0;
  s += texture(uOmbre, vec3(t.xy + vec2(-0.5, -0.5) * tx, t.z));
  s += texture(uOmbre, vec3(t.xy + vec2( 0.5, -0.5) * tx, t.z));
  s += texture(uOmbre, vec3(t.xy + vec2(-0.5,  0.5) * tx, t.z));
  s += texture(uOmbre, vec3(t.xy + vec2( 0.5,  0.5) * tx, t.z));
  return s * 0.25;
}
/* lumière colorée du soleil à travers la rose, reçue en P (normale N) ; .a = part du soleil (pour la poussière) */
vec4 kcSoleilRose(vec3 P, vec3 N, float flou){
  if (uSolE <= 0.0 || uSol.z >= -0.01) return vec4(0.0);
  float ndl = dot(N, uSol);
  if (ndl <= 0.0) return vec4(0.0);
  float t = (uRose.z - P.z) / uSol.z;
  if (t <= 0.0) return vec4(0.0);
  vec3 W = P + uSol * t;
  vec2 uv = (W.xy - uRose.xy) / uRose.w;
  if (dot(uv, uv) > 1.0) return vec4(0.0);
  float sh = kcOmbre(P, N);
  if (sh <= 0.0) return vec4(0.0);
  float rayon = t * 0.0047 * flou + 0.004;                       // pénombre (m) : rayon apparent du soleil (0,27°), un peu forcé
  float lod = log2(max(rayon / (2.0 * uRose.w) * uLumN, 1.0));
  vec4 g = textureLod(uLumV, uv * 0.5 + 0.5, lod);
  float nu = kcNuage(uv);
  return vec4(g.rgb * uSolCoul * uSolE * nu * uEntree * sh * ndl, g.a * nu * uEntree * sh);
}
/* même chose dans l'air (pour les rais) : sans normale */
vec3 kcRaiAir(vec3 X){
  if (uSolE <= 0.0 || uSol.z >= -0.01) return vec3(0.0);
  float t = (uRose.z - X.z) / uSol.z;
  if (t <= 0.0) return vec3(0.0);
  vec3 W = X + uSol * t;
  vec2 uv = (W.xy - uRose.xy) / uRose.w;
  if (dot(uv, uv) > 1.0) return vec3(0.0);
  vec4 c = uOmbreMat * vec4(X, 1.0);
  vec3 tt = c.xyz * 0.5 + 0.5;
  float sh = texture(uOmbre, tt);
  float lod = log2(max(t * 0.007 / (2.0 * uRose.w) * uLumN, 1.0));
  return textureLod(uLumV, uv * 0.5 + 0.5, lod).rgb * uSolCoul * uSolE * kcNuage(uv) * uEntree * sh;
}
`;

  /* pose les uniformes de GLSL ; uOmbre sur l'unité uo, uLumV sur l'unité ul */
  function poser(p, uo, ul, rose) {
    const s = etat.sol;
    gl.uniform3f(p.u('uSol'), s[0], s[1], s[2]);
    gl.uniform3f(p.u('uSolCoul'), etat.coul[0], etat.coul[1], etat.coul[2]);
    gl.uniform1f(p.u('uSolE'), etat.E);
    gl.uniform1f(p.u('uNuageT'), etat.nuageT);
    gl.uniform1f(p.u('uNuage'), etat.nuage);
    gl.uniform1f(p.u('uEntree'), etat.entree);
    gl.uniformMatrix4fv(p.u('uOmbreMat'), false, etat.mat);
    gl.uniform4f(p.u('uRose'), rose[0], rose[1], rose[2], rose[3]);
    gl.activeTexture(gl.TEXTURE0 + uo); gl.bindTexture(gl.TEXTURE_2D, carte ? carte.tex : null); gl.uniform1i(p.u('uOmbre'), uo);
    const tl = KC.vitrail.textures().lumiere;
    gl.activeTexture(gl.TEXTURE0 + ul); gl.bindTexture(gl.TEXTURE_2D, tl); gl.uniform1i(p.u('uLumV'), ul);
    gl.uniform1f(p.u('uLumN'), KC.niveau === 'eco' ? 512 : 1024);
  }

  KC.lumiere = {
    sources: () => [[VS_OMBRE, FS_OMBRE, 'lumiere-ombre']],
    init, pas, ombres, poser, soleil, GLSL, etat,
    /* JS : point de la nef → point de la rose (uv) traversé par le rayon de soleil, ou null */
    versRose(P, rose) {
      const s = etat.sol;
      if (s[2] >= -0.01) return null;
      const t = (rose[2] - P[2]) / s[2];
      if (t <= 0) return null;
      const u = (P[0] + s[0] * t - rose[0]) / rose[3], v = (P[1] + s[1] * t - rose[1]) / rose[3];
      return u * u + v * v <= 1 ? { u, v, t, W: [P[0] + s[0] * t, P[1] + s[1] * t, rose[2]] } : null;
    },
    regler(o) { Object.assign(etat, o); }
  };
})();
