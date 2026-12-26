/* Astéria — l'échelle des distances, partagée par la scène, les confins, les missions et la Fabrique.
   Repère de la scène : x = X écliptique J2000, y = nord de l'écliptique, z = −Y écliptique ; origine = le Soleil (ou le barycentre).
   Jusqu'à Neptune : r = 17,4·ln(1 + 2,4·a) / ln(1 + 72,48), comme toujours. Au-delà : ln r = ln r0 + p·u + k·u², u = ln(a / a0) :
   même valeur et même pente à la jointure, donc ni saut ni cassure ; 100 000 ua (nuage d'Oort) tombent à 900 unités. */
const ECHELLE = (() => {
  const L = Math.log1p(72.48),
    A0 = 30.07,
    R0 = (17.4 * Math.log1p(2.4 * A0)) / L,
    P = ((17.4 / L) * 2.4 * A0) / (1 + 2.4 * A0) / R0,
    OORT = 1e5,
    UO = Math.log(OORT / A0),
    K = (Math.log(900 / R0) - P * UO) / (UO * UO),
    scene = (a) => {
      if (a <= A0) return (17.4 * Math.log1p(2.4 * Math.max(0, a))) / L;
      const u = Math.log(a / A0);
      return R0 * Math.exp(u * (P + K * u));
    },
    au = (r) => {
      if (r <= R0) return Math.expm1((r * L) / 17.4) / 2.4;
      const c = Math.log(r / R0);
      return A0 * Math.exp((Math.sqrt(P * P + 4 * K * c) - P) / (2 * K));
    };
  return {
    OORT_AU: OORT,
    OORT: 900,
    // ua -> unités de scène, et l'inverse
    scene,
    au,
    // position héliocentrique écliptique J2000 (ua) -> scène ; `cible` : Vector3 ou {x,y,z}
    placer(x, y, z, cible = {}) {
      const d = Math.hypot(x, y, z),
        k = d > 1e-9 ? scene(d) / d : 0;
      cible.x = x * k;
      cible.y = z * k;
      cible.z = -y * k;
      return cible;
    },
    // distance affichée (en RAYONS de la planète) d'une lune ou d'une sonde à aKm du centre d'une planète de rayon rKm
    orbite: (aKm, rKm) => Math.min(aKm / rKm, 1.9 + 1.1 * Math.log1p(aKm / 9e4)),
    // la même échelle dans un nuanceur
    GLSL: `
float echelleScene(float a){
  if(a<=${A0.toFixed(4)})return ${(17.4 / L).toFixed(7)}*log(1.+2.4*max(a,0.));
  float u=log(a/${A0.toFixed(4)});return ${R0.toFixed(6)}*exp(u*(${P.toFixed(7)}+${K.toFixed(7)}*u));
}
vec3 echellePlacer(vec3 e){float d=max(length(e),1e-9);return vec3(e.x,e.z,-e.y)*(echelleScene(d)/d);}
`,
  };
})();
