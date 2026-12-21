/* Voyages — L'Eau : les embruns (global EAU_EMBRUNS). Brique du rendu (B).
   Gouttes et brume lancées par la vague, suivies au processeur (balistique, traînée vers le vent) :
   - à la pointe de la lèvre, quand le jet se défait en ligaments puis en gouttes : elles partent avec la vitesse de la pointe
     (célérité de la vague + mouvement de la lèvre, lu dans le profil) ;
   - au claquement de la lèvre dans le creux (le rebond, « splash-up » de Peregrine 1983) : une gerbe vers le haut et l'avant ;
   - au sommet de la crête quand le vent vient de la terre : la plume que le vent arrache et rabat vers le large
     (choix 10 du commanditaire : oui par défaut, curseur de vent) ;
   - au front du rouleau d'écume, un peu.
   Dessin : quadrilatères doux étirés selon la vitesse (brique `feu` n° 2 : l'énergie s'étale sur la traînée, largeur minimale
   d'un pixel et quart), éclairés par le soleil avec une forte diffusion vers l'avant (à contre-jour, la plume s'allume) et par
   le ciel ; deux familles : gouttes (nettes, tombent vite) et brume (larges, pâles, portées par le vent).
   Dépend de : gl/gl.js, eau-profils.js, EAU_CIEL.GLSL. Écrit pour Voyages (GPL-3.0).

   const EM = EAU_EMBRUNS.creer(C, { max: 2400 })
   EM.avancer(dt, lames, { vent, t })   EM.dessiner(U)   EM.n (nombre vivant) */
(function () {
  'use strict';

  const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aV; layout(location = 2) in vec2 aS;   // aS : taille (m), opacité (signe : brume)
uniform mat4 uVP; uniform vec2 uEcran; uniform vec3 uCamP;
out vec2 vQ; out float vA; out float vBrume; out vec3 vPw;
void main(){
  int c = gl_VertexID;
  float brume = aS.y < 0. ? 1. : 0.;
  vec3 tete = aP, queue = aP - aV * (brume > .5 ? 0. : 1. / 40.);
  vec4 A = uVP * vec4(tete, 1.), B = uVP * vec4(queue, 1.);
  vec2 a = A.xy / A.w * uEcran * .5, b = B.xy / B.w * uEcran * .5;
  float rpx = max(aS.x * uEcran.y * .5 * uVP[1][1] / A.w, 1.25);
  vec2 dir = b - a; float L = length(dir); dir = L > .01 ? dir / L : vec2(1., 0.);
  vec2 nor = vec2(-dir.y, dir.x);
  float sx = (c == 0 || c == 2) ? -1. : 1., sy = (c < 2) ? -1. : 1.;
  vec2 p = mix(a, b, sy * .5 + .5) + dir * sy * rpx + nor * sx * rpx;
  vQ = vec2(sx, sy * (1. + L / max(rpx, 1.)));
  // l'énergie s'étale sur la traînée ; un point plus petit que le pixel garde sa lumière mais s'efface
  vA = abs(aS.y) * min(1., aS.x * uEcran.y * .5 * uVP[1][1] / A.w / 1.25 + .25) / (1. + L / (rpx * 2.));
  vBrume = brume; vPw = aP;
  gl_Position = vec4(p / (uEcran * .5) * A.w, A.z, A.w);
  if (A.w < .2) gl_Position = vec4(2., 2., 2., 1.);
}`;

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    const MAX = opts.max || 2400;
    const FS = `#version 300 es
precision highp float;
uniform float uExpo; uniform vec3 uCamP;
` + EAU_CIEL.GLSL + `
in vec2 vQ; in float vA; in float vBrume; in vec3 vPw; out vec4 o;
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (12.566 * pow(max(1e-4, 1. + g2 - 2. * g * c), 1.5)); }
void main(){
  float L = max(1., abs(vQ.y));
  float dy = max(0., abs(vQ.y) - (L - 1.));
  float r2 = vQ.x * vQ.x + dy * dy;
  float a = exp(-r2 * 3.2) - exp(-3.2); if (a <= 0.) discard;
  a *= vA;
  vec3 V = normalize(uCamP - vPw);
  float cf = dot(-V, uSoleil);
  // gouttes : diffusion de Mie, très vers l'avant ; brume : plus douce
  float ph = vBrume > .5 ? (.6 * hg(cf, .7) + .4 * .08) : (.7 * hg(cf, .8) + .3 * .08);
  vec3 col = uSoleilE * ph * 2.4 + (ambiance(vec3(0., 1., 0.)) * .6 + ambiance(V) * .4) * .3 + uLuneE * .3;
  o = vec4(col * uExpo * a, a);
}`;
    let P = null, I = null;
    const p = new Float32Array(MAX * 10);   // x y z vx vy vz vie vieMax taille genre
    let n = 0;
    function init() {
      P = C.programme(VS, FS, 'eau embruns', ['aP', 'aV', 'aS']);
      I = C.instances(8, [3, 3, 2], MAX, 4);
    }
    init();
    let hasard = 12345;
    const rnd = () => { hasard = (hasard * 1664525 + 1013904223) >>> 0; return hasard / 4294967296; };
    function emettre(x, y, z, vx, vy, vz, vie, taille, genre) {
      if (n >= MAX) return;
      const o = n * 10;
      p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = 0; p[o + 7] = vie; p[o + 8] = taille; p[o + 9] = genre;
      n++;
    }
    const reste = {};
    function avancer(dt, L, o) {
      o = o || {};
      if (dt > 0 && L) {
        const T = L.table, R = T.reperes;
        const vent = o.vent != null ? o.vent : 6;
        const budget = MAX / 2400;
        L.dessinees.forEach((I2, k) => {
          for (let i = 1; i < L.NV - 1; i++) {
            const H = I2.H[i], age = I2.age[i];
            if (H < 0.5) continue;
            const D0 = I2.dx[i], D1 = I2.dz[i], cc = I2.c, Tb = I2.Tb, dl = I2.dl;   // direction de propagation, célérité, durée du déferlement, pas le long de la crête
            const Tf = I2.table || T;
            const base = (s, ag) => { const q = EAU_PROFILS.point(Tf, s, ag); return [I2.x[i] + D0 * q[0] * H, q[1] * H, I2.z[i] + D1 * q[0] * H]; };
            const taux = [];
            if (age > 0.22 && age < 0.82) taux.push(['pointe', 40]);
            if (age > 0.68 && age < 0.98) taux.push(['claque', 55]);
            if (vent > 0.5 && age > -0.55 && age < 0.45) taux.push(['plume', 9 * vent / 6]);
            if (age > 0.95 && age < 1.5) taux.push(['rouleau', 6]);
            for (const [genre, t] of taux) {
              const cle = k + ':' + i + genre;
              let nb = (reste[cle] || 0) + t * dl * dt * budget * (H / 2.2);
              const m = Math.floor(nb); reste[cle] = nb - m;
              for (let e = 0; e < m; e++) {
                const ag = age + (rnd() - 0.5) * 0.03, lj = (rnd() - 0.5) * dl;
                const ax = -D1 * lj, az = D0 * lj;
                if (genre === 'pointe') {
                  const a0 = base(R.pointe + (rnd() - 0.6) * 0.02, ag), a1 = base(R.pointe, ag + 0.02);
                  const k2 = 1 / (0.02 * Tb);
                  const vx = D0 * cc + (a1[0] - a0[0]) * k2 * 0.5, vy = (a1[1] - a0[1]) * k2 * 0.5, vz = D1 * cc + (a1[2] - a0[2]) * k2 * 0.5;
                  emettre(a0[0] + ax, a0[1], a0[2] + az, vx + (rnd() - 0.5) * 1.2, vy + rnd() * 1.4, vz + (rnd() - 0.5) * 1.2, 0.5 + rnd() * 0.7, 0.005 + rnd() * 0.01, 0);
                } else if (genre === 'claque') {
                  const a0 = base(R.pointe, 0.76);
                  const up = 1.5 + rnd() * rnd() * 6 * Math.min(1.4, H / 2), fw = cc * (0.4 + rnd() * 0.6);
                  emettre(a0[0] + ax + D0 * 0.3, 0.05 + rnd() * 0.3, a0[2] + az + D1 * 0.3, D0 * fw + (rnd() - 0.5) * 2, up, D1 * fw + (rnd() - 0.5) * 2, 0.7 + rnd() * 0.8, 0.006 + rnd() * 0.012, 0);
                  if (rnd() < 0.35) emettre(a0[0] + ax, 0.3 + rnd() * 0.6, a0[2] + az, D0 * fw * 0.5, up * 0.5, D1 * fw * 0.5, 1.2 + rnd() * 1.4, 0.2 + rnd() * 0.3, 1);
                } else if (genre === 'plume') {
                  const a0 = base(R.crete + (rnd() - 0.5) * 0.01, ag);
                  const mist = rnd() < 0.45;
                  emettre(a0[0] + ax, a0[1] + 0.05, a0[2] + az, D0 * cc * 0.7, 1.2 + rnd() * 2.2, D1 * cc * 0.7, mist ? 1.4 + rnd() * 1.4 : 0.6 + rnd() * 0.6, mist ? 0.12 + rnd() * 0.22 : 0.004 + rnd() * 0.006, mist ? 1 : 0);
                } else {
                  const a0 = base(R.pointe, Math.min(ag, 1.4));
                  emettre(a0[0] + ax, a0[1], a0[2] + az, D0 * cc, 0.8 + rnd() * 1.6, D1 * cc, 0.6 + rnd() * 0.6, rnd() < 0.3 ? 0.3 + rnd() * 0.3 : 0.015, rnd() < 0.3 ? 1 : 0);
                }
              }
            }
          }
        });
        // mouvement : pesanteur (la brume flotte), traînée vers le vent (de la terre vers le large : +Z)
        const wz = vent;
        let j = 0;
        for (let i = 0; i < n; i++) {
          const o2 = i * 10;
          p[o2 + 6] += dt;
          const brume = p[o2 + 9] > 0.5;
          const kd = brume ? 1.6 : 0.25, g = brume ? 1.2 : 9.81;
          p[o2 + 3] += (0 - p[o2 + 3]) * kd * dt;
          p[o2 + 4] += -g * dt;
          p[o2 + 5] += (wz - p[o2 + 5]) * kd * dt;
          p[o2] += p[o2 + 3] * dt; p[o2 + 1] += p[o2 + 4] * dt; p[o2 + 2] += p[o2 + 5] * dt;
          if (brume) p[o2 + 8] *= 1 + 0.3 * dt;
          const mort = p[o2 + 6] > p[o2 + 7] || (p[o2 + 1] < -0.1 && p[o2 + 4] < 0 && !brume);
          if (!mort) { if (j !== i) p.copyWithin(j * 10, o2, o2 + 10); j++; }
        }
        n = j;
      }
      // instances
      I.vider();
      for (let i = 0; i < n; i++) {
        const o2 = i * 10, k = I.place();
        const vie = p[o2 + 6] / p[o2 + 7];
        const a = Math.min(1, p[o2 + 6] * 12) * (1 - vie * vie);
        const brume = p[o2 + 9] > 0.5;
        I.data[k] = p[o2]; I.data[k + 1] = p[o2 + 1]; I.data[k + 2] = p[o2 + 2];
        I.data[k + 3] = p[o2 + 3]; I.data[k + 4] = p[o2 + 4]; I.data[k + 5] = p[o2 + 5];
        I.data[k + 6] = p[o2 + 8]; I.data[k + 7] = brume ? -0.035 * a : 0.5 * a;
      }
      I.envoyer();
    }
    function dessiner(U) {
      if (!P || !n) return;
      C.utiliser(P, U);
      I.tirer(4);
    }
    return { avancer, dessiner, get n() { return n; }, vider() { n = 0; }, restaurer() { n = 0; init(); }, liberer() { C.liberer(P); C.liberer(I); } };
  }

  window.EAU_EMBRUNS = { creer };
})();
