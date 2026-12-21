/* Voyages — L'Eau : le ciel réel dans l'eau (global EAU_CIEL). Brique du rendu (B).
   Le ciel est celui de la brique `ciel` (Nimbus : Rayleigh, Mie, ozone, Soleil et Lune vrais), sans rien recalculer :
   - au fond de l'image : `CIEL.rendre` en lumière linéaire, avec la caméra de la scène ;
   - pour les reflets : six vues à 90° rendues par `CIEL.rendre` et rangées dans un atlas 3 × 2 (un cube déplié), relu dans
     n'importe quelle direction par `cielDir()` ; le disque du Soleil y est écrêté (son reflet passe par les éclats, loi de
     Nimbus `merEclat`) ; refait quand le Soleil a bougé (ou toutes les 60 s) ;
   - pour l'éclairage diffus : un « cube d'ambiance » (six éclairements, Valve 2006) intégré au processeur sur l'atlas ;
   - la lumière du Soleil (couleur après l'atmosphère, masse d'air de Kasten et Young 1989) pour les surfaces éclairées.
   Repère de la scène (CONTRAT.md § 0) : X le long du rivage (droite en regardant la mer), Y vers le haut, Z vers le large.
   Repère du ciel (brique `ciel`) : x est, y zénith, z sud. `cap` = azimut (degrés depuis le nord vers l'est) de la direction
   du large. Le passage scène → ciel est une matrice orthogonale (une symétrie : les produits scalaires sont gardés).
   Dépend de : gl/gl.js, ciel/ciel-gl.js, ciel/ciel-reel.js. Écrit pour Voyages (GPL-3.0).

   const K = EAU_CIEL.creer(C, { face: 64 })
   K.maj(etatCiel, cap, { force })     // refait l'atlas si besoin
   K.fond(cible, etatCiel, cam, expo)  // le ciel au fond de l'image (cam : { lacet, tangage, champ } en degrés, repère du ciel)
   K.uniformes()                        // { uCielAtlas, uVersCiel, uSoleil, uSoleilE, uLune, uAmb (6 × vec3), uCielHor, uNuit, uCielF }
   K.camCiel(avant, haut)              // lacet et tangage (degrés) d'une direction de la scène
   EAU_CIEL.GLSL                        // cielDir(dScene, lod), ambiance(n), soleilScene… à inclure dans les nuanceurs */
(function () {
  'use strict';

  const D2R = Math.PI / 180;
  // les six faces : [lacet, tangage] (degrés) ; atlas : colonne = i % 3, rangée = ⌊i / 3⌋
  const FACES = [[0, 0], [90, 0], [180, 0], [270, 0], [0, 90], [0, -90]];
  function baseFace(a, p) {
    a *= D2R; p *= D2R;
    const sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(p), cp = Math.cos(p);
    return { F: [sa * cp, sp, -ca * cp], R: [ca, 0, sa], U: [-sa * sp, cp, ca * sp] };
  }
  const BASES = FACES.map(([a, p]) => baseFace(a, p));
  const vec = (v) => 'vec3(' + v.map((x) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(6)).join(',') + ')';

  const GLSL = `
uniform sampler2D uCielAtlas; uniform mat3 uVersCiel; uniform float uCielF;
uniform vec3 uSoleil, uSoleilE, uLune, uLuneE, uCielHor, uCielZen; uniform float uNuit;
uniform vec3 uAmb[6];   // éclairement diffus venu de +X, −X, +Y, −Y, +Z, −Z (repère de la scène)
const vec3 CF[6] = vec3[6](${BASES.map((b) => vec(b.F)).join(',')});
const vec3 CR[6] = vec3[6](${BASES.map((b) => vec(b.R)).join(',')});
const vec3 CU[6] = vec3[6](${BASES.map((b) => vec(b.U)).join(',')});
// le ciel (lumière linéaire, sans exposition) dans une direction de la scène
vec3 cielDir(vec3 d, float lod){
  vec3 D = uVersCiel * d;
  vec3 a = abs(D); int f;
  if (a.y >= a.x && a.y >= a.z) f = D.y > 0. ? 4 : 5;
  else if (a.x >= a.z) f = D.x > 0. ? 1 : 3;
  else f = D.z > 0. ? 2 : 0;
  float k = dot(D, CF[f]);
  vec2 p = vec2(dot(D, CR[f]), dot(D, CU[f])) / k;
  float ins = (0.5 + lod * 0.7) / uCielF;
  vec2 uv = clamp(p * 0.5 + 0.5, ins, 1. - ins);
  vec2 cell = vec2(float(f - (f / 3) * 3), float(f / 3));
  return textureLod(uCielAtlas, (cell + uv) / vec2(3., 2.), lod).rgb;
}
// éclairement diffus reçu par une surface de normale n (cube d'ambiance)
vec3 ambiance(vec3 n){
  vec3 q = n * n;
  return q.x * (n.x > 0. ? uAmb[0] : uAmb[1]) + q.y * (n.y > 0. ? uAmb[2] : uAmb[3]) + q.z * (n.z > 0. ? uAmb[4] : uAmb[5]);
}
`;

  const FS_COPIE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform float uMax;
void main(){ vec3 c = texture(uS, vUv).rgb; float m = max(c.r, max(c.g, c.b)); o = vec4(c * min(1., uMax / max(m, 1e-6)), 1.); }`;

  // couleur du Soleil après l'atmosphère (le blanc au zénith ; orange puis rouge vers l'horizon)
  function soleilCouleur(sy, turb) {
    const h = Math.asin(Math.max(-1, Math.min(1, sy))) / D2R;
    if (h < -1.2) return [0, 0, 0];
    const m = 1 / (Math.max(0, Math.sin(Math.max(h, -0.5) * D2R)) + 0.50572 * Math.pow(Math.max(0.1, h + 6.07995), -1.6364));
    const b = [0.052 + 0.06 * turb, 0.098 + 0.06 * turb, 0.215 + 0.06 * turb];
    const e = Math.min(1, Math.max(0, (h + 1.2) / 3.2)), r = e * e * (3 - 2 * e);
    return b.map((x) => Math.exp(-x * m) * r);
  }

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    const F = opts.face || 64;
    let S = null, face = null, atlas = null, P = null, cle = '', tMaj = -1e9, cap = 0;
    let M = [1, 0, 0, 0, 1, 0, 0, 0, 1];  // scène → ciel (colonnes : images de X, Y, Z)
    const amb = new Float32Array(18), lum = { soleil: [0, 1, 0], soleilE: [0, 0, 0], lune: [0, -1, 0], luneE: [0, 0, 0], hor: [0.3, 0.4, 0.5], zen: [0.1, 0.2, 0.4], nuit: 0 };

    function init() {
      S = CIEL.creer(C);
      face = C.cible(F, F, { format: 'rgba16f' });
      atlas = C.cible(3 * F, 2 * F, { format: 'rgba16f' });
      P = C.programme(null, FS_COPIE, 'eau ciel copie');
      cle = '';
    }
    init();

    function regler(c) {
      cap = c;
      const A = c * D2R, f = [Math.sin(A), 0, -Math.cos(A)], r = [Math.cos(A), 0, Math.sin(A)];
      M = [r[0], r[1], r[2], 0, 1, 0, f[0], f[1], f[2]];   // mat3 en colonnes : X → r, Y → haut, Z → f
    }
    const versScene = (v) => [v[0] * M[0] + v[1] * M[1] + v[2] * M[2], v[0] * M[3] + v[1] * M[4] + v[2] * M[5], v[0] * M[6] + v[1] * M[7] + v[2] * M[8]];
    const versCiel = (v) => [M[0] * v[0] + M[3] * v[1] + M[6] * v[2], M[1] * v[0] + M[4] * v[1] + M[7] * v[2], M[2] * v[0] + M[5] * v[1] + M[8] * v[2]];

    // l'atlas, et ce qu'on en tire au processeur
    function maj(e, c, o) {
      o = o || {};
      if (!e || C.perdu) return;
      if (c !== cap) { regler(c); cle = ''; }
      const k = e.soleil.map((x) => x.toFixed(3)).join(',') + e.lune.map((x) => x.toFixed(2)).join(',');
      const t = performance.now();
      if (!o.force && k === cle && t - tMaj < 60000) return;
      cle = k; tMaj = t;
      const sommes = [];
      for (let i = 0; i < 6; i++) {
        S.rendre(face, e, { lacet: FACES[i][0], tangage: FACES[i][1], champ: 90, hdr: true, expo: 1, etoiles: 1, temps: t / 1000 });
        sommes.push(C.lire(face));
        C.passe(P, atlas, { uS: face, uMax: 6.0 }, { vue: [(i % 3) * F, Math.floor(i / 3) * F, F, F] });
      }
      gl.bindTexture(gl.TEXTURE_2D, atlas.t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      // cube d'ambiance : éclairement venu de chaque demi-espace de la scène (intégrale de L·cos sur l'angle solide)
      const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(versCiel);
      amb.fill(0);
      const hor = [0, 0, 0], zen = [0, 0, 0]; let nh = 0, nz = 0;
      const pas = Math.max(1, F >> 5);
      for (let i = 0; i < 6; i++) {
        const B = BASES[i], px = sommes[i];
        for (let y = 0; y < F; y += pas) for (let x = 0; x < F; x += pas) {
          const u = (x + 0.5) / F * 2 - 1, v = (y + 0.5) / F * 2 - 1;
          let d = [B.F[0] + B.R[0] * u + B.U[0] * v, B.F[1] + B.R[1] * u + B.U[1] * v, B.F[2] + B.R[2] * u + B.U[2] * v];
          const l = Math.hypot(d[0], d[1], d[2]); d = d.map((q) => q / l);
          const dw = Math.pow(2 / F * pas, 2) / Math.pow(1 + u * u + v * v, 1.5);
          const o4 = (y * F + x) * 4;
          // écrêté comme l'atlas : le disque du Soleil n'éclaire pas deux fois
          let r = px[o4], g = px[o4 + 1], b = px[o4 + 2];
          const m = Math.max(r, g, b); if (m > 6) { r *= 6 / m; g *= 6 / m; b *= 6 / m; }
          // sous l'horizon, l'atlas prolonge le ciel de l'horizon (pour les reflets rasants) ; la lumière qui vient d'en bas
          // est celle de la mer : environ un dixième, bleuie
          if (d[1] < 0) { const k = 0.1; r *= k * 0.5; g *= k * 0.8; b *= k; }
          for (let a = 0; a < 6; a++) {
            const c2 = axes[a][0] * d[0] + axes[a][1] * d[1] + axes[a][2] * d[2];
            if (c2 > 0) { amb[a * 3] += r * c2 * dw; amb[a * 3 + 1] += g * c2 * dw; amb[a * 3 + 2] += b * c2 * dw; }
          }
          if (d[1] > 0.02 && d[1] < 0.12) { hor[0] += r; hor[1] += g; hor[2] += b; nh++; }
          if (d[1] > 0.8) { zen[0] += r; zen[1] += g; zen[2] += b; nz++; }
        }
      }
      lum.hor = hor.map((x) => x / Math.max(1, nh));
      lum.zen = zen.map((x) => x / Math.max(1, nz));
      lum.soleil = versScene(e.soleil);
      lum.lune = versScene(e.lune);
      lum.nuit = S.nuit(e);
      const sc = soleilCouleur(e.soleil[1], opts.turbidite || 1.1);
      const K = opts.soleil || 7.0;
      lum.soleilE = sc.map((x) => x * K);
      const lf = Math.max(0, Math.min(1, (e.lune[1] + 0.01) / 0.05)) * Math.pow(e.fraction || 0, 1.5) * lum.nuit;
      lum.luneE = [0.022 * lf, 0.026 * lf, 0.032 * lf];
    }

    function camCiel(avant) {
      const d = versCiel(avant);
      return { lacet: Math.atan2(d[0], -d[2]) / D2R, tangage: Math.asin(Math.max(-1, Math.min(1, d[1]))) / D2R };
    }

    return {
      maj, camCiel, versCiel, versScene,
      fond(cible, e, cam, expo) { S.rendre(cible, e, { lacet: cam.lacet, tangage: cam.tangage, champ: cam.champ, hdr: true, expo, turbidite: 1.1, temps: performance.now() / 1000 }); },
      exposition(e, cam, ev) { return S.exposition(e, cam.lacet, cam.tangage, ev); },
      uniformes() {
        return { uCielAtlas: atlas, uVersCiel: M, uCielF: F, uSoleil: lum.soleil, uSoleilE: lum.soleilE, uLune: lum.lune, uLuneE: lum.luneE,
          uAmb: amb, uCielHor: lum.hor, uCielZen: lum.zen, uNuit: lum.nuit };
      },
      get lumiere() { return lum; },
      get cap() { return cap; },
      restaurer() { init(); },
      liberer() { if (S) S.liberer(); C.liberer(face); C.liberer(atlas); C.liberer(P); },
    };
  }

  window.EAU_CIEL = { creer, GLSL, soleilCouleur, FACES, BASES };
})();
