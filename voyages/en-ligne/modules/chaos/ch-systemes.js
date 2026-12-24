/* Le Tisserand du chaos · les systèmes continus (voir CONTRAT.md, section 5).
   Huit systèmes de trois équations différentielles, intégrés en double précision par Runge-Kutta d'ordre 4 à pas fixe.
   Centres, rayons, vitesses et exposants de Lyapunov mesurés (verif-chaos.mjs les recalcule).

   Références
   · Lorenz : E. N. Lorenz, « Deterministic Nonperiodic Flow », J. Atmos. Sci. 20, 1963.
   · Rössler : O. E. Rössler, « An equation for continuous chaos », Phys. Lett. A 57, 1976.
   · Aizawa : système attribué à Y. Aizawa, variante du système de Langford (W. F. Langford, 1984).
   · Thomas : R. Thomas, « Deterministic chaos seen in terms of feedback circuits », Int. J. Bifurcation and Chaos 9, 1999.
   · Halvorsen : A. Halvorsen, cité par J. C. Sprott, « Chaos and Time-Series Analysis », Oxford, 2003.
     La valeur a = 1,89 que l'on trouve souvent donne ici une boucle PÉRIODIQUE (exposant nul) : on part de a = 1,4, chaotique.
   · Dadras : S. Dadras, H. R. Momeni, « A novel three-dimensional autonomous chaotic system… », Phys. Lett. A 373, 2009.
   · Lorenz 84 (le septième) : E. N. Lorenz, « Irregularity: a fundamental property of the atmosphere », Tellus 36A, 1984.
   · Newton-Leipnik (le huitième) : R. B. Leipnik, T. A. Newton, « Double strange attractors in rigid body motion with linear feedback
     control », Phys. Lett. A 86, 1981. Un solide qui tourne sur lui-même et qu'un moteur corrige. */
(function (CH) {
  'use strict';
  const k1 = new Float64Array(3), k2 = new Float64Array(3), k3 = new Float64Array(3), k4 = new Float64Array(3), m = new Float64Array(3);

  /* un pas de Runge-Kutta d'ordre 4 ; modifie e et le rend ; aucun objet créé */
  function pas(e, dt, p) {
    const h = dt === undefined ? this.dt : dt; p = p || this._defauts;
    const f = this.derivee, x = e[0], y = e[1], z = e[2], d = h / 2;
    f(e, p, k1); m[0] = x + d * k1[0]; m[1] = y + d * k1[1]; m[2] = z + d * k1[2];
    f(m, p, k2); m[0] = x + d * k2[0]; m[1] = y + d * k2[1]; m[2] = z + d * k2[2];
    f(m, p, k3); m[0] = x + h * k3[0]; m[1] = y + h * k3[1]; m[2] = z + h * k3[2];
    f(m, p, k4);
    const s = h / 6;
    e[0] = x + s * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    e[1] = y + s * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    e[2] = z + s * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    return e;
  }
  /* vitesse de l'état, ramenée à 0..1 (échelle logarithmique entre la plus lente et la plus rapide mesurées) : c'est elle qui colore */
  function vitesse(e, p) {
    this.derivee(e, p || this._defauts, k1);
    const v = Math.hypot(k1[0], k1[1], k1[2]);
    const t = Math.log(v / this.vmin) / Math.log(this.vmax / this.vmin);
    return t > 0 ? (t < 1 ? t : 1) : 0;
  }
  /* fini et pas parti au loin : sinon l'appelant coupe le fil et redonne un départ */
  function sain(e) {
    const r2 = (e[0] - this.centre[0]) ** 2 + (e[1] - this.centre[1]) ** 2 + (e[2] - this.centre[2]) ** 2;
    return r2 < 100 * this.rayon * this.rayon;        // faux aussi pour NaN
  }
  function defauts() { return this._defauts.slice(); }

  function ajouter(o) {
    o._defauts = Float64Array.from(o.params, (q) => q.defaut);
    o.pas = pas; o.vitesse = vitesse; o.sain = sain; o.defauts = defauts;
    CH.systemes[o.id] = o;
  }
  const P = (cle, nom, defaut, min, max, pasR) => ({ cle, nom, defaut, min, max, pas: pasR });

  /* dt : pas de calcul ; couture : nombre de pas entre deux points du fil ; allure : temps du système par seconde ;
     glsl : la même dérivée pour la carte graphique (relevé des traversées) ; soie : quatre couleurs, du plus lent au plus rapide ; vue : premier cadrage (azimut, élévation, recul, portrait) */
  ajouter({
    id: 'lorenz', nom: 'Lorenz', phrase: 'De l’air chauffé par en dessous, réduit à trois nombres : le papillon.',
    params: [P('sigma', 'σ (viscosité)', 10, 4, 18, 0.1), P('rho', 'ρ (chauffage)', 28, 0.5, 60, 0.1), P('beta', 'β (forme des rouleaux)', 8 / 3, 1, 4, 0.01)],
    equations: ['x′ = σ (y − x)', 'y′ = x (ρ − z) − y', 'z′ = x y − β z'],
    centre: [0, 0, 24.2], rayon: 27.5, dt: 0.005, couture: 2, allure: 0.55, vmin: 33, vmax: 250, lyapunov: 0.906,
    depart: [-4.8496, -7.0708, 20.8885],
    soie: ['#2b3f9e', '#2fb6c9', '#f4e7c4', '#ff8a4c'], vue: { azimut: 0.62, elevation: 0.1, debord: 1.12, portrait: { azimut: 0.62, elevation: 0.12, roulis: 0.95, debord: 0.97 } },
    glsl: 'vec3(p[0]*(y-x), x*(p[1]-z)-y, x*y-p[2]*z)',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2]; o[0] = p[0] * (y - x); o[1] = x * (p[1] - z) - y; o[2] = x * y - p[2] * z; return o; }
  });
  ajouter({
    id: 'rossler', nom: 'Rössler', phrase: 'Un seul pli suffit : le ruban tourne, monte, et retombe sur lui-même.',
    params: [P('a', 'a', 0.2, 0.05, 0.36, 0.005), P('b', 'b', 0.2, 0.05, 1, 0.01), P('c', 'c', 5.7, 2, 14, 0.05)],
    equations: ['x′ = −y − z', 'y′ = x + a y', 'z′ = b + z (x − c)'],
    centre: [1.12, -1.46, 10.3], rayon: 14.7, dt: 0.02, couture: 2, allure: 3.4, vmin: 3, vmax: 36, lyapunov: 0.071, lisiere: 0.5,
    depart: [-3.0987, -5.416, 0.0215],
    soie: ['#123f6e', '#2a9d9a', '#f1e3b4', '#ff8f5c'], vue: { azimut: 0.9, elevation: 0.36, portrait: { azimut: 1.04, elevation: 0.2, roulis: -0.78 } },
    glsl: 'vec3(-y-z, x+p[0]*y, p[1]+z*(x-p[2]))',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2]; o[0] = -y - z; o[1] = x + p[0] * y; o[2] = p[1] + z * (x - p[2]); return o; }
  });
  ajouter({
    id: 'aizawa', nom: 'Aizawa', phrase: 'Une sphère de fil, traversée par un puits où tout replonge.',
    params: [P('a', 'a', 0.95, 0.7, 1.05, 0.005), P('b', 'b', 0.7, 0.55, 0.85, 0.005), P('c', 'c', 0.6, 0.45, 0.75, 0.005), P('d', 'd (rotation)', 3.5, 1, 6, 0.05), P('e', 'e', 0.25, 0.1, 0.4, 0.005), P('f', 'f', 0.1, 0, 0.16, 0.005)],
    equations: ['x′ = (z − b) x − d y', 'y′ = d x + (z − b) y', 'z′ = c + a z − z³⁄3 − (x² + y²)(1 + e z) + f z x³'],
    centre: [0, 0, 0.74], rayon: 1.52, dt: 0.01, couture: 2, allure: 1.5, vmin: 0.93, vmax: 5.4, lyapunov: 0.092, plein: true, lisiere: 1.8,
    depart: [0.3589, 0.0977, -0.0294],
    soie: ['#4a1f7c', '#d1366f', '#ff8f76', '#ffd7a6'], vue: { azimut: 0.4, elevation: 0.34, portrait: { azimut: 0.4, elevation: 0.34, roulis: 0.3 } },
    glsl: 'vec3((z-p[1])*x-p[3]*y, p[3]*x+(z-p[1])*y, p[2]+p[0]*z-z*z*z/3.-(x*x+y*y)*(1.+p[4]*z)+p[5]*z*x*x*x)',
    derivee(e, p, o) {
      const x = e[0], y = e[1], z = e[2], u = z - p[1];
      o[0] = u * x - p[3] * y; o[1] = p[3] * x + u * y;
      o[2] = p[2] + p[0] * z - z * z * z / 3 - (x * x + y * y) * (1 + p[4] * z) + p[5] * z * x * x * x; return o;
    }
  });
  ajouter({
    id: 'thomas', nom: 'Thomas', phrase: 'Trois variables qui se poursuivent en rond : un nœud de couloirs.',
    params: [P('b', 'b (frottement)', 0.185, 0.02, 0.32, 0.001)],
    equations: ['x′ = sin y − b x', 'y′ = sin z − b y', 'z′ = sin x − b z'],
    centre: [0, 0, 0], rayon: 4.6, dt: 0.075, couture: 2, allure: 7, vmin: 0.12, vmax: 1.7, lyapunov: 0.05, lumiere: 0.6,
    depart: [3.251, 2.9674, 0.9979],
    soie: ['#33249a', '#3f6cf0', '#7fd0f5', '#e4f3ff'], vue: { azimut: 0.95, elevation: 0.3, portrait: { azimut: 4.42, elevation: 0.35, roulis: 0.53 } },
    glsl: 'vec3(sin(y)-p[0]*x, sin(z)-p[0]*y, sin(x)-p[0]*z)',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2], b = p[0]; o[0] = Math.sin(y) - b * x; o[1] = Math.sin(z) - b * y; o[2] = Math.sin(x) - b * z; return o; }
  });
  ajouter({
    id: 'halvorsen', nom: 'Halvorsen', phrase: 'Trois pétales identiques qui se passent le fil.',
    params: [P('a', 'a', 1.4, 1.2, 2.2, 0.01)],
    equations: ['x′ = −a x − 4 y − 4 z − y²', 'y′ = −a y − 4 z − 4 x − z²', 'z′ = −a z − 4 x − 4 y − x²'],
    centre: [-3.37, -3.37, -3.4], rayon: 12.7, dt: 0.005, couture: 2, allure: 0.65, vmin: 12.7, vmax: 98, lyapunov: 0.69,
    depart: [-6.5728, 1.4751, -5.2483],
    soie: ['#0f4a5c', '#3fae9c', '#f6e3ba', '#f2785f'], vue: { azimut: 0.78, elevation: 0.62, portrait: { azimut: 4.94, elevation: 0.7, roulis: -1.05 } },
    glsl: 'vec3(-p[0]*x-4.*y-4.*z-y*y, -p[0]*y-4.*z-4.*x-z*z, -p[0]*z-4.*x-4.*y-x*x)',
    derivee(e, p, o) {
      const x = e[0], y = e[1], z = e[2], a = p[0];
      o[0] = -a * x - 4 * y - 4 * z - y * y; o[1] = -a * y - 4 * z - 4 * x - z * z; o[2] = -a * z - 4 * x - 4 * y - x * x; return o;
    }
  });
  ajouter({
    id: 'dadras', nom: 'Dadras', phrase: 'Quatre ailes, et de longs voiles jetés au loin.',
    params: [P('a', 'a', 3, 2, 4, 0.02), P('b', 'b', 2.7, 2, 3.4, 0.02), P('c', 'c', 1.7, 1.2, 2.2, 0.01), P('d', 'd', 2, 1.4, 2.6, 0.02), P('e', 'e', 9, 7, 11, 0.05)],
    equations: ['x′ = y − a x + b y z', 'y′ = c y − x z + z', 'z′ = d x y − e z'],
    centre: [0.33, -0.98, 0.33], rayon: 12.3, dt: 0.005, couture: 2, allure: 0.8, vmin: 0.8, vmax: 73, lyapunov: 0.37,
    depart: [0.691, 3.3698, 0.2718],
    soie: ['#33309c', '#a949d6', '#ff8fa8', '#ffd3a8'], vue: { azimut: 0.35, elevation: 1, portrait: { azimut: 4.68, elevation: 0.1, roulis: 1.31 } },
    glsl: 'vec3(y-p[0]*x+p[1]*y*z, p[2]*y-x*z+z, p[3]*x*y-p[4]*z)',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2]; o[0] = y - p[0] * x + p[1] * y * z; o[1] = p[2] * y - x * z + z; o[2] = p[3] * x * y - p[4] * z; return o; }
  });
  ajouter({
    id: 'newton', nom: 'Newton-Leipnik', phrase: 'Un solide qui tourne et qu’un moteur corrige sans cesse : une lanterne de fil.',
    params: [P('a', 'a', 0.4, 0.3, 0.5, 0.005), P('b', 'b', 0.175, 0.1, 0.25, 0.005)],
    equations: ['x′ = −a x + y + 10 y z', 'y′ = −x − 0,4 y + 5 x z', 'z′ = b z − 5 x y'],
    centre: [0, 0, 0], rayon: 0.86, dt: 0.02, couture: 2, allure: 4.2, vmin: 0.06, vmax: 0.79, lyapunov: 0.145,
    depart: [0.349, 0, -0.16], depart2: [0.349, 0, -0.18],   // deux attracteurs jumeaux coexistent : on montre les deux
    soie: ['#7a2230', '#e0703a', '#ffd88a', '#fff6dc'], vue: { azimut: 1.56, elevation: -0.6, portrait: { azimut: 1.56, elevation: -0.6 } },
    glsl: 'vec3(-p[0]*x+y+10.*y*z, -x-.4*y+5.*x*z, p[1]*z-5.*x*y)',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2]; o[0] = -p[0] * x + y + 10 * y * z; o[1] = -x - 0.4 * y + 5 * x * z; o[2] = p[1] * z - 5 * x * y; return o; }
  });
  ajouter({
    id: 'jetstream', nom: 'Lorenz 84', phrase: 'Le grand vent d’ouest et ses tempêtes, en trois nombres : une rose de soie.',
    params: [P('a', 'a', 0.25, 0.15, 0.4, 0.005), P('b', 'b', 4, 2, 6, 0.05), P('F', 'F (contraste équateur-pôle)', 8, 5, 10, 0.05), P('G', 'G (contraste mer-continent)', 1, 0.2, 1.6, 0.01)],
    equations: ['x′ = −y² − z² − a x + a F', 'y′ = x y − b x z − y + G', 'z′ = b x y + x z − z'],
    centre: [0.91, 0.09, 0.07], rayon: 2.2, dt: 0.01, couture: 2, allure: 1.1, vmin: 0.86, vmax: 12.9, lyapunov: 0.167,
    depart: [1.7358, -1.1202, -1.5822],
    soie: ['#5a1a3a', '#c8455a', '#ffae86', '#ffe3b8'], vue: { azimut: 1.35, elevation: 0.22, portrait: { azimut: 3.38, elevation: -0.2, roulis: 0.26 } },
    glsl: 'vec3(-y*y-z*z-p[0]*x+p[0]*p[2], x*y-p[1]*x*z-y+p[3], p[1]*x*y+x*z-z)',
    derivee(e, p, o) { const x = e[0], y = e[1], z = e[2]; o[0] = -y * y - z * z - p[0] * x + p[0] * p[2]; o[1] = x * y - p[1] * x * z - y + p[3]; o[2] = p[1] * x * y + x * z - z; return o; }
  });
})(typeof window !== 'undefined' ? window.CH : globalThis.CH);
