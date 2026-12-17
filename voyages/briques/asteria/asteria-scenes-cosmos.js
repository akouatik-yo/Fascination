/* Astéria — famille « Grandes structures » : l'Univers observable (SceneUnivers : de la Voie lactée au fond diffus,
   les relevés, la loi de Hubble, puis la toile cosmique vue de l'extérieur), la collision (problème restreint de Toomre,
   avec le frottement dynamique de Chandrasekhar, calculée dans un Worker), et deux optiques indépendantes gardées tant
   que le catalogue les sert : les grands relevés (OptiqueReleves) et les marées (OptiqueMarees), toutes deux fondues
   dans SceneUnivers et SceneCollision. */

/* ── Couleur d'un corps noir : spectre de Planck intégré par les fonctions colorimétriques CIE 1931 (approximation
   analytique de Wyman, Sloan et Shirley, 2013), puis XYZ → sRGB linéaire (D65). Rendu : [r, g, b] linéaires, le plus
   fort canal à 1 (désaturé vers le blanc si hors gamut). Même méthode que les autres briques de Voyages. */
const _lobe = (l, m, a, b) => {
  const t = (l - m) / (l < m ? a : b);
  return Math.exp(-0.5 * t * t);
};
const _couleursPlanck = new Map();
function couleurPlanck(T) {
  T = Math.round(borne(T, 1000, 40000) / 25) * 25;
  const deja = _couleursPlanck.get(T);
  if (deja) return deja;
  let X = 0,
    Y = 0,
    Z = 0;
  for (let l = 380; l <= 780; l += 5) {
    const B = Math.pow(l, -5) / (Math.exp(1.4388e7 / (l * T)) - 1);
    X += B * (1.056 * _lobe(l, 599.8, 37.9, 31) + 0.362 * _lobe(l, 442, 16, 26.7) - 0.065 * _lobe(l, 501.1, 20.4, 26.2));
    Y += B * (0.821 * _lobe(l, 568.8, 46.9, 40.5) + 0.286 * _lobe(l, 530.9, 16.3, 31.1));
    Z += B * (1.217 * _lobe(l, 437, 11.8, 36) + 0.681 * _lobe(l, 459, 26, 13.8));
  }
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    b = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  const bas = Math.min(r, g, b);
  bas < 0 && ((r -= bas), (g -= bas), (b -= bas));
  const m = Math.max(r, g, b);
  const c = [r / m, g / m, b / m];
  return (_couleursPlanck.set(T, c), c);
}
// la même couleur, encodée en sRGB (pour les scènes qui rendent en 8 bits, sans tirage)
const versSRGB = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
function couleurPlanckSRGB(T) {
  return couleurPlanck(T).map(versSRGB);
}

/* ── Segments doux (B4) : chaque segment devient un ruban de quelques pixels tracé à l'écran, au profil gaussien,
   dont l'énergie par unité de longueur vaut celle d'un trait d'un pixel : plus de crénelage, à toute définition.
   segments : Float32Array (x1, y1, z1, x2, y2, z2 par segment) ; options : couleur, opacite, largeur (px),
   tirets [plein, vide] (unités du monde), additif (défaut vrai). La résolution se règle par traitsDouxResolution. */
function creerTraitsDoux(segments, o = {}) {
  const n = segments.length / 6,
    A = new Float32Array(n * 12),
    B = new Float32Array(n * 12),
    cote = new Float32Array(n * 4),
    bout = new Float32Array(n * 4),
    dist = new Float32Array(n * 8),
    idx = new Uint32Array(n * 6);
  let cumul = 0;
  for (let s = 0; s < n; s++) {
    const a = segments.subarray(s * 6, s * 6 + 3),
      b = segments.subarray(s * 6 + 3, s * 6 + 6),
      L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      d0 = o.continu ? cumul : 0;
    for (let k = 0; k < 4; k++) {
      (A.set(a, (s * 4 + k) * 3),
        B.set(b, (s * 4 + k) * 3),
        (cote[s * 4 + k] = k & 1 ? 1 : -1),
        (bout[s * 4 + k] = k < 2 ? 0 : 1),
        (dist[(s * 4 + k) * 2] = d0),
        (dist[(s * 4 + k) * 2 + 1] = d0 + L));
    }
    ((cumul += L), idx.set([s * 4, s * 4 + 1, s * 4 + 2, s * 4 + 2, s * 4 + 1, s * 4 + 3], s * 6));
  }
  const geo = new THREE.BufferGeometry();
  (geo.setAttribute("position", new THREE.BufferAttribute(A, 3)),
    geo.setAttribute("aB", new THREE.BufferAttribute(B, 3)),
    geo.setAttribute("aCote", new THREE.BufferAttribute(cote, 1)),
    geo.setAttribute("aBout", new THREE.BufferAttribute(bout, 1)),
    geo.setAttribute("aDist", new THREE.BufferAttribute(dist, 2)),
    geo.setIndex(new THREE.BufferAttribute(idx, 1)));
  const c = o.couleur ?? [1, 1, 1],
    t = o.tirets ?? [0, 0],
    mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: o.profondeur ?? true,
      blending: o.additif === false ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: {
        uRes: { value: new THREE.Vector2(1280, 720) },
        uLargeur: { value: o.largeur ?? 1.6 },
        uCouleur: { value: new THREE.Color(c[0], c[1], c[2]) },
        opacity: { value: o.opacite ?? 1 },
        uTirets: { value: new THREE.Vector2(t[0], t[1]) },
      },
      vertexShader: `
 uniform vec2 uRes;uniform float uLargeur;attribute vec3 aB;attribute float aCote,aBout;attribute vec2 aDist;
 varying float vCote,vD,vDemi;
 void main(){
 vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(aB,1.);
 float pres=-.02;
 if(a.z>pres&&b.z>pres){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(a.z>pres)a=mix(a,b,(pres-a.z)/(b.z-a.z));
 if(b.z>pres)b=mix(b,a,(pres-b.z)/(a.z-b.z));
 vec4 pa=projectionMatrix*a,pb=projectionMatrix*b;
 vec2 sa=pa.xy/pa.w*uRes*.5,sb=pb.xy/pb.w*uRes*.5,d=sb-sa;
 float L=length(d);d=L>1e-4?d/L:vec2(1.,0.);
 vDemi=max(.75,uLargeur*.5);
 float w=vDemi*2.2;
 vec4 p=aBout<.5?pa:pb;
 p.xy+=(vec2(-d.y,d.x)*aCote*w+d*(aBout<.5?-1.:1.)*vDemi)/uRes*2.*p.w;
 vCote=aCote*w;vD=mix(aDist.x,aDist.y,aBout);
 gl_Position=p;}`,
      fragmentShader: `
 uniform vec3 uCouleur;uniform float opacity;uniform vec2 uTirets;varying float vCote,vD,vDemi;
 void main(){
 float s=vDemi*.85,k=vCote/s;
 float a=min(1.,exp(-.5*k*k)/(s*1.5)*opacity);
 if(uTirets.x>0.){float P=uTirets.x+uTirets.y;a*=step(fract(vD/P),uTirets.x/P);}
 if(a<.0015)discard;
 gl_FragColor=vec4(uCouleur,a);}`,
    });
  const m = new THREE.Mesh(geo, mat);
  return ((m.frustumCulled = false), (m.userData.traitsDoux = true), m);
}
// met à jour la résolution de tous les traits doux d'une scène (à appeler avant le rendu)
function traitsDouxResolution(scene, renderer) {
  const w = renderer.domElement.width,
    h = renderer.domElement.height;
  scene.traverse((o) => o.userData.traitsDoux && o.material.uniforms.uRes.value.set(w, h));
}
// segments d'une géométrie de lignes (EdgesGeometry, LineSegments) ou d'une polyligne (Line)
function segmentsDe(geo, polyligne = false) {
  const p = geo.getAttribute("position").array;
  if (!polyligne) return new Float32Array(p);
  const n = p.length / 3 - 1,
    s = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) s.set(p.subarray(i * 3, i * 3 + 6), i * 6);
  return s;
}
const CATALOGUE_UNIVERS = [
  {
    id: "mw",
    name: "Voie lactée",
    kind: "galaxy",
    posMpc: [0, 0, 0],
    distMpc: 0,
    minLog: 0,
    maxLog: 0.42,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.05,
    color: [0.65, 0.88, 1],
  },
  {
    id: "m31",
    name: "Andromède (M31)",
    kind: "galaxy",
    posMpc: [0.68, -0.35, 0.16],
    distMpc: 0.78,
    minLog: 0,
    maxLog: 0.22,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.07,
    color: [0.78, 0.9, 1],
  },
  {
    id: "cena",
    name: "Centaurus A",
    kind: "galaxy",
    posMpc: [-3.2, 1.8, -0.4],
    distMpc: 3.8,
    minLog: 0.04,
    maxLog: 0.3,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.4,
    color: [1, 0.85, 0.65],
  },
  {
    id: "m81",
    name: "Groupe M81 / M82",
    kind: "galaxy",
    posMpc: [3.1, 1.6, 0.9],
    distMpc: 3.6,
    minLog: 0.04,
    maxLog: 0.28,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.35,
    color: [0.72, 0.88, 1],
  },
  {
    id: "virgo",
    name: "Amas de la Vierge",
    kind: "cluster",
    posMpc: [-3.4, 16, -0.7],
    distMpc: 16.5,
    minLog: 0.14,
    maxLog: 0.56,
    survey: "CosmicFlows-4",
    radiusMpc: 3.2,
    color: [1, 0.88, 0.62],
  },
  {
    id: "fornax",
    name: "Amas du Fourneau",
    kind: "cluster",
    posMpc: [-2.1, -15.4, -10.8],
    distMpc: 19,
    minLog: 0.16,
    maxLog: 0.48,
    survey: "CosmicFlows-4",
    radiusMpc: 2.5,
    color: [1, 0.84, 0.64],
  },
  {
    id: "local-void",
    name: "Vide local",
    kind: "void",
    posMpc: [18, -2, 24],
    distMpc: 30,
    minLog: 0.2,
    maxLog: 0.52,
    survey: "Zone reconstituée (ZoA)",
    radiusMpc: 19,
    color: [0.35, 0.62, 0.92],
  },
  {
    id: "perseus-pisces",
    name: "Superamas Persée-Poissons",
    kind: "supercluster",
    posMpc: [67, -33, -44],
    distMpc: 86,
    minLog: 0.3,
    maxLog: 0.72,
    survey: "CosmicFlows-4",
    radiusMpc: 24,
    color: [0.98, 0.78, 0.48],
  },
  {
    id: "laniakea",
    name: "Grand Attracteur (Laniakea)",
    kind: "supercluster",
    posMpc: [-88, -11, 55],
    distMpc: 104,
    minLog: 0.28,
    maxLog: 0.74,
    survey: "Zone reconstituée (ZoA)",
    radiusMpc: 28,
    color: [1, 0.72, 0.42],
  },
  {
    id: "coma",
    name: "Amas de Coma (Abell 1656)",
    kind: "cluster",
    posMpc: [1, 99, 3],
    distMpc: 99,
    minLog: 0.32,
    maxLog: 0.72,
    survey: "SDSS / BOSS",
    radiusMpc: 14,
    color: [1, 0.87, 0.58],
  },
  {
    id: "sculptor-void",
    name: "Vide du Sculpteur",
    kind: "void",
    posMpc: [33, -155, -23],
    distMpc: 160,
    minLog: 0.42,
    maxLog: 0.76,
    survey: "CosmicFlows-4",
    radiusMpc: 48,
    color: [0.32, 0.68, 0.98],
  },
  {
    id: "bootes-void",
    name: "Vide du Bouvier",
    kind: "void",
    posMpc: [-44, 178, 12],
    distMpc: 185,
    minLog: 0.44,
    maxLog: 0.8,
    survey: "SDSS / BOSS",
    radiusMpc: 52,
    color: [0.38, 0.72, 1],
  },
  {
    id: "shapley",
    name: "Superamas de Shapley",
    kind: "supercluster",
    posMpc: [-201, 88, -23],
    distMpc: 220,
    minLog: 0.42,
    maxLog: 0.82,
    survey: "CosmicFlows-4",
    radiusMpc: 42,
    color: [1, 0.68, 0.38],
  },
  {
    id: "sloan-wall",
    name: "Grand Mur de Sloan",
    kind: "wall",
    posMpc: [-110, 290, -55],
    distMpc: 315,
    minLog: 0.5,
    maxLog: 0.85,
    survey: "SDSS / BOSS",
    radiusMpc: 75,
    color: [0.95, 0.82, 0.6],
  },
  {
    id: "boss-wall",
    name: "Grand Mur BOSS",
    kind: "wall",
    posMpc: [240, 195, 110],
    distMpc: 328,
    minLog: 0.54,
    maxLog: 0.86,
    survey: "SDSS / BOSS",
    radiusMpc: 85,
    color: [0.85, 0.78, 1],
  },
  {
    id: "cmb",
    name: "Fond diffus cosmologique (z ≈ 1089)",
    kind: "horizon",
    posMpc: [0, 0, 0],
    distMpc: 13800,
    minLog: 0.84,
    maxLog: 1,
    survey: "Planck CMB",
    radiusMpc: 13800,
    color: [0.45, 0.78, 1],
  },
];
const s2 = [
  ["mw", "virgo"],
  ["mw", "fornax"],
  ["virgo", "laniakea"],
  ["virgo", "coma"],
  ["laniakea", "shapley"],
  ["fornax", "perseus-pisces"],
  ["coma", "sloan-wall"],
  ["coma", "boss-wall"],
  ["shapley", "sloan-wall"],
  ["perseus-pisces", "boss-wall"],
];
function creerToileCosmique(c = 24e3) {
  const t = hasardGraine(42071),
    A = creerBruitSimplex3D(t),
    n = new Float32Array(c * 3),
    p = new Float32Array(c * 3),
    l = new Float32Array(c),
    u = new Float32Array(c),
    o = new Float32Array(c),
    i = new Map(CATALOGUE_UNIVERS.map((U) => [U.id, U])),
    g = CATALOGUE_UNIVERS.filter((U) => U.kind === "void");
  let d = 0;
  const O = (U, V, J, C, y, K, P, M) => {
      if (d >= c) return;
      ((n[d * 3] = U), (n[d * 3 + 1] = V), (n[d * 3 + 2] = J));
      const E = Math.hypot(U, V, J) + 1e-4,
        z = Math.abs((0.18 * U - 0.12 * V + 0.97 * J) / E),
        R = E > 20 && z < 0.14 ? 1 : 0;
      ((p[d * 3] = R > 0.5 ? C * 0.75 + 0.12 : C),
        (p[d * 3 + 1] = R > 0.5 ? y * 0.8 + 0.12 : y),
        (p[d * 3 + 2] = R > 0.5 ? Math.min(1, K * 0.95 + 0.22) : K),
        (l[d] = P),
        (u[d] = M),
        (o[d] = R),
        d++);
    },
    I = () => {
      const U = Math.max(1e-6, t()),
        V = t();
      return Math.sqrt(-2 * Math.log(U)) * Math.cos(2 * Math.PI * V);
    },
    b = Math.floor(c * 0.12),
    H = CATALOGUE_UNIVERS.filter((U) => U.distMpc <= 22 && U.kind !== "void");
  for (let U = 0; U < b; U++)
    if (t() < 0.62) {
      const J = H[Math.floor(t() * H.length)],
        C = Math.max(0.35, J.radiusMpc * 1.1),
        y = J.posMpc[0] + I() * C,
        K = J.posMpc[1] + I() * C,
        P = J.posMpc[2] + I() * C * 0.65,
        M = J.color;
      O(y, K, P, M[0], M[1], M[2], 1.4 + t() * 2.2, 0);
    } else {
      const J = 1.5 + Math.pow(t(), 1.3) * 24,
        C = t() * Math.PI * 2,
        y = Math.cos(C) * J,
        K = Math.sin(C) * J,
        P = I() * (1.2 + J * 0.12);
      O(y, K, P, 0.72, 0.84, 1, 1 + t() * 1.4, 0);
    }
  const B = Math.floor(c * 0.13),
    j = CATALOGUE_UNIVERS.filter(
      (U) => U.kind === "cluster" || U.kind === "supercluster" || U.kind === "wall",
    );
  for (let U = 0; U < B; U++) {
    const V = j[Math.floor(t() * j.length)],
      J = V.radiusMpc * (V.kind === "wall" ? 0.85 : 0.55),
      C = V.kind === "wall" ? J * 1.8 : J,
      y = V.kind === "wall" ? J * 0.65 : J,
      K = J * 0.75,
      P = V.posMpc[0] + I() * C,
      M = V.posMpc[1] + I() * y,
      E = V.posMpc[2] + I() * K,
      z = Math.exp(-Math.hypot(P - V.posMpc[0], M - V.posMpc[1], E - V.posMpc[2]) / (J + 1)),
      R = Math.min(1, V.color[0] * (0.8 + 0.35 * z)),
      Z = Math.min(1, V.color[1] * (0.78 + 0.32 * z)),
      D = Math.min(1, V.color[2] * (0.82 + 0.25 * z));
    O(P, M, E, R, Z, D, 1.5 + z * 2.4 + t() * 1.2, 1);
  }
  const T = Math.floor(c * 0.14);
  for (let U = 0; U < T; U++) {
    const [V, J] = s2[Math.floor(t() * s2.length)],
      C = i.get(V),
      y = i.get(J),
      K = t();
    let P = C.posMpc[0] + (y.posMpc[0] - C.posMpc[0]) * K,
      M = C.posMpc[1] + (y.posMpc[1] - C.posMpc[1]) * K,
      E = C.posMpc[2] + (y.posMpc[2] - C.posMpc[2]) * K;
    const z = Math.sin(K * Math.PI),
      R = A(P * 0.008, M * 0.008, E * 0.008),
      Z = A(P * 0.008 + 13.7, M * 0.008, E * 0.008),
      D = A(P * 0.008, M * 0.008 + 29.3, E * 0.008),
      Q = 5 + z * 14;
    ((P += R * 18 * z + I() * Q),
      (M += Z * 18 * z + I() * Q),
      (E += D * 18 * z + I() * Q),
      O(P, M, E, 0.92, 0.8, 0.62, 1.1 + t() * 1.5, 1));
  }
  const W = d + Math.floor(c * 0.36);
  let m = 0;
  for (; d < W && m < c * 16;) {
    m++;
    const U = 70 + Math.pow(t(), 0.72) * 1050,
      V = t() * 2 - 1,
      J = t() * Math.PI * 2,
      C = Math.sqrt(1 - V * V),
      y = U * C * Math.cos(J),
      K = U * C * Math.sin(J),
      P = U * V;
    let M = false;
    for (const h of g)
      if (Math.hypot(y - h.posMpc[0], K - h.posMpc[1], P - h.posMpc[2]) < h.radiusMpc * 0.88 && t() < 0.94) {
        M = true;
        break;
      }
    if (M) continue;
    const E = 0.0042,
      z = Math.abs(A(y * E, K * E, P * E)),
      R = Math.abs(A(y * E + 41.2, K * E - 19.8, P * E + 7.4)),
      Z = z * z + R * R;
    if (Z > 0.095) continue;
    const D = Math.max(0, 1 - Z / 0.095),
      Q = D > 0.78,
      nt = Q ? 1 : 0.62 + 0.34 * D,
      et = Q ? 0.86 : 0.72 + 0.16 * D,
      at = Q ? 0.6 : 0.95 - 0.25 * D;
    O(y, K, P, nt, et, at, Q ? 2.2 + t() * 1.6 : 1 + t() * 1.1, 2);
  }
  for (m = 0; d < c && m < c * 12;) {
    m++;
    const U = 850 + Math.pow(t(), 0.78) * 6800,
      V = t() * 2 - 1,
      J = t() * Math.PI * 2,
      C = Math.sqrt(1 - V * V),
      y = U * C * Math.cos(J),
      K = U * C * Math.sin(J),
      P = U * V,
      M = 68e-5,
      E = Math.abs(A(y * M + 102, K * M, P * M)),
      z = Math.abs(A(y * M, K * M + 88, P * M - 31)),
      R = E * E + z * z;
    if (R > 0.15) continue;
    const Z = Math.max(0, 1 - R / 0.15);
    O(y, K, P, 0.58 + 0.38 * Z, 0.66 + 0.22 * Z, 0.92 - 0.18 * Z, 1 + Z * 1.5, 3);
  }
  return { positions: n, colors: p, sizes: l, lodBands: u, surveyFlags: o };
}
// pôle de la zone d'évitement (le plan de la Voie lactée vu de l'intérieur), dans le repère de la carte
const POLE_GALACTIQUE = new THREE.Vector3(0.18, -0.12, 0.97).normalize();
// empreintes schématiques des relevés : 1 = SDSS (cône nord de 34°), 2 = 2dFGRS (cône sud), 0 = ailleurs
function empreintesReleves(pos) {
  const n = pos.length / 3,
    e = new Float32Array(n),
    c = Math.cos((34 * Math.PI) / 180),
    P = POLE_GALACTIQUE;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2],
      r = Math.hypot(x, y, z);
    if (r < 3 || r > 1300) continue;
    const k = (x * P.x + y * P.y + z * P.z) / r;
    e[i] = k > c ? 1 : k < -c ? 2 : 0;
  }
  return e;
}
/* Loi de Hubble : décalage vers le rouge z d'une galaxie à la distance comobile d (Mpc), univers plat ΛCDM de Planck
   (H0 = 67,7 km/s/Mpc, Ωm = 0,31). Table de D(z) intégrée une fois, puis inversée. */
const HUBBLE_H0 = 67.7;
const TABLE_HUBBLE = (() => {
  const t = [[0, 0]];
  let D = 0,
    z = 0;
  for (let k = 1; k <= 4000; k++) {
    const z2 = Math.pow(1101, k / 4000) - 1,
      E = (x) => Math.sqrt(0.31 * (1 + x) ** 3 + 9e-5 * (1 + x) ** 4 + 0.69),
      zm = (z + z2) / 2;
    ((D += ((299792.458 / HUBBLE_H0) * (z2 - z)) / E(zm)), (z = z2), t.push([D, z]));
  }
  return t;
})();
function decalageHubble(d) {
  const t = TABLE_HUBBLE;
  if (d <= 0) return 0;
  if (d >= t[t.length - 1][0]) return t[t.length - 1][1];
  let a = 0,
    b = t.length - 1;
  for (; b - a > 1;) {
    const m = (a + b) >> 1;
    t[m][0] < d ? (a = m) : (b = m);
  }
  const f = (d - t[a][0]) / (t[b][0] - t[a][0]);
  return t[a][1] + (t[b][1] - t[a][1]) * f;
}
const nombreFr = (x, n = 0) => x.toLocaleString("fr-FR", { minimumFractionDigits: n, maximumFractionDigits: n });
function texteHubble(d) {
  if (d < 4) return "";
  const z = decalageHubble(d);
  return z < 0.1
    ? `z = ${nombreFr(z, z < 0.01 ? 4 : 3)} · fuit à ${nombreFr(Math.round((HUBBLE_H0 * d) / 100) * 100)} km/s`
    : `z = ${nombreFr(z, z < 1 ? 2 : z < 10 ? 1 : 0)}`;
}
const i2 = 2;
const kJ = 16500;
function echelleUnivers(c) {
  return i2 * Math.pow(kJ / i2, borne(c, 0, 1));
}
class SceneUnivers {
  dprMultiplier = 1;
  scene;
  camera;
  universeRoot;
  pointsMat;
  cmbMesh;
  cmbMat;
  cmbTexture;
  mwGroup;
  surveyGroup;
  voidRingsGroup;
  filamentLines;
  targetScaleLog = 1;
  currentScaleLog = 1;
  autoDriftDir = -1;
  hubble = false;
  toile;
  legende;
  el;
  userInteracted = false;
  targetAzimuth = 0.62;
  currentAzimuth = 0.62;
  targetElevation = 0.38;
  currentElevation = 0.38;
  showSurveys = true;
  projectedLabels = [];
  tmpVec = new THREE.Vector3();
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(48, A / n, 0.08, 1200)),
      this.camera.position.set(0, 0, 26),
      (this.universeRoot = new THREE.Group()),
      this.scene.add(this.universeRoot));
    const p = creerToileCosmique(45e3),
      l = new THREE.BufferGeometry();
    (l.setAttribute("position", new THREE.BufferAttribute(p.positions, 3)),
      l.setAttribute("aColor", new THREE.BufferAttribute(p.colors, 3)),
      l.setAttribute("aSize", new THREE.BufferAttribute(p.sizes, 1)),
      l.setAttribute("aBand", new THREE.BufferAttribute(p.lodBands, 1)),
      l.setAttribute("aZoa", new THREE.BufferAttribute(p.surveyFlags, 1)),
      l.setAttribute("aSurvey", new THREE.BufferAttribute(empreintesReleves(p.positions), 1)),
      (this.pointsMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uScaleLog: { value: this.currentScaleLog },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uShowSurveys: { value: 1 },
          uTime: { value: 0 },
          uHubble: { value: 0 },
          uFondu: { value: 1 },
        },
        vertexShader: `
        attribute vec3 aColor;
        attribute float aSurvey;
        uniform float uHubble;
        uniform float uFondu;
        attribute float aSize;
        attribute float aBand;
        attribute float aZoa;

        uniform float uScaleLog;
        uniform float uPixelRatio;
        uniform float uShowSurveys;
        uniform float uTime;

        varying vec3 vColor;
        varying float vAlpha;

        float bandWeight(float band, float s) {
          if (band < 0.5) {
            // Local Group / Local Volume (0.0 -> 0.42)
            return 1.0 - smoothstep(0.24, 0.48, s);
          } else if (band < 1.5) {
            // Laniakea / CosmicFlows-4 (0.14 -> 0.80)
            return smoothstep(0.08, 0.24, s) * (1.0 - smoothstep(0.68, 0.88, s));
          } else if (band < 2.5) {
            // SDSS/BOSS Cosmic Web Filaments & Voids (0.30 -> 0.90)
            return smoothstep(0.26, 0.44, s) * (1.0 - smoothstep(0.80, 0.94, s));
          } else {
            // Deep Cosmological Web (0.58 -> 0.98)
            return smoothstep(0.55, 0.72, s) * (1.0 - smoothstep(0.90, 0.99, s));
          }
        }

        void main() {
          float w = bandWeight(aBand, uScaleLog);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.2, -mvPosition.z);

          // relevés : empreintes SDSS (cyan) et 2dFGRS (orangé), zone d'évitement reconstituée (violet)
          vec3 col = aColor;
          if (uShowSurveys > 0.5) {
            if (aZoa > 0.5) col = mix(col, vec3(0.6, 0.5, 0.95), 0.52);
            else if (aSurvey > 0.5) col = mix(col, aSurvey < 1.5 ? vec3(0.4, 0.82, 1.0) : vec3(1.0, 0.66, 0.28), 0.62);
          }
          // loi de Hubble : plus loin, plus décalé vers le rouge
          if (uHubble > 0.0) {
            float k = clamp(log2(1.0 + length(position) / 600.0) / 4.6, 0.0, 1.0) * uHubble;
            col = mix(col, col * vec3(1.3, 0.6, 0.36) + vec3(0.06, 0.0, 0.0), k);
          }

          // Subtle organic twinkle for local galaxies
          float pulse = 1.0 + 0.05 * sin(uTime * 1.4 + position.x * 0.2 + position.y * 0.3);

          vColor = col;
          vAlpha = w * clamp(34.0 / (dist + 10.0), 0.16, 1.0) * (1.0 - 0.35 * aZoa * uShowSurveys) * uFondu;

          float ptSize = aSize * 1.65 * uPixelRatio * pulse * clamp(32.0 / dist, 0.75, 4.2);
          gl_PointSize = w > 0.01 ? clamp(ptSize, 1.2, 22.0) : 0.0;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
        fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha < 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;

          float core = exp(-r2 * 30.0);
          float halo = exp(-r2 * 7.5) * 0.45;
          float intensity = core + halo;

          gl_FragColor = vec4(vColor * (0.95 + core * 0.55), intensity * vAlpha);
        }
      `,
      })));
    const u = new THREE.Points(l, this.pointsMat);
    (this.universeRoot.add(u),
      (this.mwGroup = this.buildMilkyWayMarker()),
      this.universeRoot.add(this.mwGroup),
      (this.filamentLines = this.buildFilamentSpines()),
      this.universeRoot.add(this.filamentLines),
      (this.voidRingsGroup = this.buildVoidRings()),
      this.universeRoot.add(this.voidRingsGroup),
      (this.surveyGroup = this.buildSurveyFootprints()),
      this.universeRoot.add(this.surveyGroup));
    const o = new THREE.TextureLoader();
    ((this.cmbTexture = o.load(IMG_FOND_DIFFUS)),
      (this.cmbTexture.colorSpace = THREE.SRGBColorSpace),
      (this.cmbTexture.wrapS = THREE.RepeatWrapping),
      (this.cmbTexture.wrapT = THREE.ClampToEdgeWrapping),
      (this.cmbTexture.minFilter = THREE.LinearFilter),
      (this.cmbTexture.magFilter = THREE.LinearFilter),
      (this.cmbTexture.generateMipmaps = false));
    const i = new THREE.SphereGeometry(13800, 64, 48);
    ((this.cmbMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: this.cmbTexture }, uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;

        void main() {
          if (uOpacity < 0.005) discard;
          vec2 uv = vec2(fract(vUv.x + uTime * 0.002), vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;
          // Deepen contrast for observatory dark-sky aesthetic
          tex = pow(tex, vec3(1.18)) * 1.08;
          // Subtle spherical fresnel rim glow around the observable horizon
          float ndv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float rim = pow(1.0 - ndv, 2.2) * 0.65;
          vec3 col = tex + vec3(0.28, 0.58, 0.95) * rim;
          gl_FragColor = vec4(col, uOpacity * (0.78 + 0.22 * rim));
        }
      `,
    })),
      (this.cmbMesh = new THREE.Mesh(i, this.cmbMat)),
      this.universeRoot.add(this.cmbMesh),
      (this.toile = this.buildToile(t.domElement.height)),
      this.buildLegende(),
      this.resize(A, n));
  }
  buildMilkyWayMarker() {
    const t = new THREE.Group(),
      A = 900,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let o = 0; o < A; o++) {
      const i = o % 2,
        g = Math.pow(Math.random(), 1.4) * 0.24,
        d = g * 14 + i * Math.PI + (Math.random() - 0.5) * 0.45;
      ((n[o * 3] = Math.cos(d) * g),
        (n[o * 3 + 1] = Math.sin(d) * g),
        (n[o * 3 + 2] = (Math.random() - 0.5) * 0.025 * Math.exp(-g * 6)));
      const O = Math.exp(-g * 10);
      ((p[o * 3] = 0.65 + 0.35 * O), (p[o * 3 + 1] = 0.85 + 0.12 * O), (p[o * 3 + 2] = 1 - 0.15 * O));
    }
    const l = new THREE.BufferGeometry();
    (l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)));
    const u = new MateriauPointsEtoiles({
      size: 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return (t.add(new THREE.Points(l, u)), t);
  }
  buildFilamentSpines() {
    const t = [
        ["mw", "virgo"],
        ["virgo", "laniakea"],
        ["virgo", "coma"],
        ["laniakea", "shapley"],
        ["fornax", "perseus-pisces"],
        ["coma", "sloan-wall"],
        ["coma", "boss-wall"],
        ["shapley", "sloan-wall"],
      ],
      A = new Map(CATALOGUE_UNIVERS.map((u) => [u.id, u])),
      n = [];
    for (const [u, o] of t) {
      const i = A.get(u),
        g = A.get(o);
      !i || !g || n.push(...i.posMpc, ...g.posMpc);
    }
    return creerTraitsDoux(new Float32Array(n), { couleur: [0.984, 0.749, 0.141], opacite: 0.18, profondeur: false });
  }
  buildVoidRings() {
    const t = new THREE.Group(),
      A = CATALOGUE_UNIVERS.filter((n) => n.kind === "void");
    for (const n of A) {
      const l = new THREE.EdgesGeometry(new THREE.SphereGeometry(n.radiusMpc, 16, 12)),
        o = creerTraitsDoux(segmentsDe(l), { couleur: [0.22, 0.741, 0.973], opacite: 0.12, profondeur: false });
      (l.dispose(), o.position.set(...n.posMpc), t.add(o));
    }
    return t;
  }
  buildSurveyFootprints() {
    // empreintes schématiques : la coquille de CosmicFlows-4, deux cônes de relevés vers les pôles galactiques
    // (SDSS au nord, 2dFGRS au sud, hors de la zone d'évitement) et l'anneau de 360 Mpc en tirets
    const t = new THREE.Group(),
      e = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(220, 2)),
      A = creerTraitsDoux(segmentsDe(e), { couleur: [0.49, 0.827, 0.988], opacite: 0.11, profondeur: false });
    (e.dispose(), (A.name = "cf4-shell"), (A.userData.poids = 0.13), t.add(A));
    const n = new THREE.ConeGeometry(420, 620, 24, 1, true),
      p = new THREE.EdgesGeometry(n),
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), POLE_GALACTIQUE);
    for (const [sens, c] of [
      [1, [0.45, 0.85, 1]],
      [-1, [1, 0.72, 0.35]],
    ]) {
      const u = creerTraitsDoux(segmentsDe(p), { couleur: c, opacite: 0.16, profondeur: false }),
        g = new THREE.Group();
      (u.position.set(0, 310 * sens, 0), sens > 0 && (u.rotation.x = Math.PI), (u.userData.poids = 0.2), g.add(u), g.quaternion.copy(q), t.add(g));
    }
    (n.dispose(), p.dispose());
    const i = [],
      g = 360;
    for (let I = 0; I <= 72; I++) {
      const b = (I / 72) * Math.PI * 2;
      i.push(Math.cos(b) * g, Math.sin(b) * g, 0);
    }
    const O = creerTraitsDoux(segmentsDe({ getAttribute: () => ({ array: new Float32Array(i) }) }, true), {
      couleur: [0.22, 0.741, 0.973],
      opacite: 0.34,
      tirets: [18, 12],
      continu: true,
      profondeur: false,
    });
    return ((O.userData.poids = 0.34), O.rotation.set(0.18, 0.12, 0), t.add(O), t);
  }
  /* La toile cosmique vue de l'extérieur (dernier palier, après le fond diffus) : 244 nœuds reliés par des filaments,
     dans une sphère dont la surface est la dernière diffusion. Reprise de l'ancienne destination « La toile cosmique »,
     même hasard à graine (même image), allégée : halos des filaments un sur deux (deux fois plus lumineux), taille des
     points bornée. */
  buildToile(n) {
    const T = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(42, 1, 0.04, 180), root: new THREE.Group(), time: { value: 0 }, res: { value: n }, fondu: { value: 0 }, mats: [] };
    T.scene.add(T.root);
    const p = hasardGraine(571),
      l = creerBruitSimplex3D(p),
      u = () => p() + p() + p() + p() - 2,
      o = Math.PI,
      i = Math.cos,
      g = Math.sin;
    let d = [],
      O = [],
      I = [];
    const b = (V, J, C, y, K, P, M = 0) => {
        (d.push(V, J, C), O.push(...y.map((E) => E * K)), I.push(P, p(), M));
      },
      H = [0.24, 0.57, 1],
      B = [1, 0.59, 0.22],
      Tc = [0.74, 0.9, 1],
      W = (V) => {
        let J = new THREE.BufferGeometry();
        for (let [K, P] of Object.entries({ position: d, tint: O, attr: I }))
          J.setAttribute(K, new THREE.Float32BufferAttribute(P, 3));
        let C = new THREE.ShaderMaterial({
            uniforms: { t: T.time, res: T.res, fondu: T.fondu },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: `
 uniform float t,res,fondu;attribute vec3 tint,attr;varying vec3 v;varying float spike;
 void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*mv;
 float size=attr.x*res/720.*12./max(.1,-mv.z);
 gl_PointSize=clamp(size,1.35,145.);
 spike=step(.62,tint.r+tint.g+tint.b);
 v=fondu*tint*clamp(size/1.35,.35,1.)*smoothstep(.1,2.,-mv.z)*(.90+.10*sin(attr.y*531.+t*(.33+attr.y)));
 }`,
            fragmentShader: `varying vec3 v;varying float spike;void main(){
 vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);
 if(d>1.)discard;
 float b=exp(-d*11.)+.145*exp(-d*3.4)+spike*(exp(-d*70.)+.26*exp(-min(abs(q.x),abs(q.y))*58.-d*4.));
 gl_FragColor=vec4(v*b*(1.-smoothstep(.74,1.,d)),1.);}`,
          }),
          y = new THREE.Points(J, C);
        ((y.frustumCulled = false), V.add(y), T.mats.push(C), (d = []), (I = []), (O = []));
      };
    for (let V = 0; V < 5600; V++)
      b(u() * 42, u() * 27, -8 - p() * 45, p() < 0.25 ? B : Tc, 0.1 + p() ** 5 * 0.75, 4 + p() ** 12 * 30);
    W(T.scene);
    const m = (V, J, C, y, K) => {
        (b(V, J, C, y, 0.19, 80 * K), b(V, J, C, y, 0.41, 28 * K), b(V, J, C, Tc, 1, 13 * K));
      },
      Vn = [];
    for (; Vn.length < 244;) {
      let y = new THREE.Vector3(u() * 4, u() * 4, u() * 4);
      y.length() < 3.68 && Vn.push(y);
    }
    let Jn = new Set();
    Vn.forEach((y, K) => {
      const P = p() < 0.27 ? B : H;
      p() < 0.43 && m(y.x, y.y, y.z, P, p() + 0.32);
      for (let M of Vn.slice()
        .sort((E, z) => E.distanceTo(y) - z.distanceTo(y))
        .slice(1, 5)) {
        let E = Vn.indexOf(M),
          z = Math.min(K, E) * 1e3 + Math.max(K, E);
        if (Jn.has(z)) continue;
        Jn.add(z);
        let R = new THREE.Vector3(u(), u(), u()).multiplyScalar(0.16);
        for (let Z = 0; Z < 145; Z++) {
          let D = p(),
            Q = g(o * D),
            nt = y.clone().lerp(M, D).addScaledVector(R, Q),
            et = 0.012 + 0.137 * p() ** 4,
            at = nt.x + u() * et,
            h = nt.y + u() * et,
            tt = nt.z + u() * et,
            kt = l(at * 2.7, h * 2.7, tt * 2.7),
            f =
              P === B && Q < 0.62
                ? B
                : p() < 0.12
                  ? Tc
                  : l(at * 0.6, h * 0.6, tt * 0.6) > 0.21
                    ? [0.44, 0.35, 1]
                    : [0.16, 0.65, 1];
          (b(
            at + 0.125 * kt,
            h + 0.145 * l(h * 3, tt * 3, at * 3),
            tt,
            f,
            0.048 + p() ** 4 * 0.24,
            p() < 0.16 ? 11 : 3.1,
          ),
            Z % 9 === 1 &&
              (Z % 18 === 1
                ? b(at + 0.12 * kt, h + 0.14 * l(h * 3, tt * 3, at * 3), tt, f, 0.032, 34 + p() * 19)
                : (p(), p())));
        }
      }
    });
    const C = new THREE.Mesh(
      new THREE.SphereGeometry(3.86, 72, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { fondu: T.fondu },
        vertexShader:
          "varying float f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}",
        fragmentShader:
          "uniform float fondu;varying float f;void main(){gl_FragColor=vec4(fondu*vec3(.18,.52,1.)*(.018+.12*pow(f,3.)+.48*pow(f,16.)),1.);}",
      }),
    );
    (T.root.add(C), T.mats.push(C.material));
    for (let y = 0; y < 25800; y++) {
      let K = p() * o * 2,
        P = Math.acos(2 * p() - 1),
        M = 3.82 + u() * 0.06,
        E = M * i(K) * g(P),
        z = M * g(K) * g(P),
        R = M * i(P);
      b(E, z, R, l(E, z, R) > 0.24 ? B : H, 0.042, 4.6);
    }
    return (W(T.root), T);
  }
  // légende des relevés (puces de couleur), posée sur la scène, masquée en contemplation
  buildLegende() {
    ((this.el = document.createElement("div")), (this.el.className = "labels"));
    const L = document.createElement("div");
    (Object.assign(L.style, {
      position: "absolute",
      left: "50%",
      top: "max(calc(env(safe-area-inset-top, 0px) + 104px), 15%)",
      transform: "translateX(-50%)",
      display: "flex",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: "4px 12px",
      maxWidth: "min(92vw, 560px)",
      fontSize: "12px",
      lineHeight: "1.3",
      color: "rgba(230,236,255,.88)",
      textShadow: "0 0 6px #000",
      transition: "opacity .4s",
      opacity: "0",
    }),
      (L.innerHTML = [
        ["#73d9ff", "SDSS (empreinte schématique)"],
        ["#ffb85a", "2dFGRS"],
        ["#9980f2", "Zone d’évitement reconstituée"],
      ]
        .map(([c, t]) => `<span style="white-space:nowrap"><i style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;background:${c};box-shadow:0 0 6px ${c}"></i>${t}</span>`)
        .join("")),
      this.el.append(L, document.createElement("i")),
      (this.legende = L),
      document.getElementById("stage")?.append(this.el));
  }
  resize(t, A) {
    // en portrait, champ vertical élargi : la carte garde sa largeur utile
    ((this.camera.aspect = t / Math.max(1, A)),
      (this.camera.fov = this.camera.aspect < 1 ? (2 * Math.atan(Math.tan((24 * Math.PI) / 180) / Math.pow(this.camera.aspect, 0.55)) * 180) / Math.PI : 48),
      this.camera.updateProjectionMatrix(),
      this.toile && ((this.toile.cam.aspect = this.camera.aspect), this.toile.cam.updateProjectionMatrix()));
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.0052),
      (this.targetElevation = borne(this.targetElevation + A * 0.0052, -1.35, 1.35)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetScaleLog = borne(this.targetScaleLog - t * 0.22, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "scaleLog" && typeof A == "number"
      ? ((this.userInteracted = true), (this.targetScaleLog = borne(A, 0, 1)))
      : t === "showSurveys" && typeof A == "boolean"
        ? (this.showSurveys = A)
        : t === "hubble" && (this.hubble = !!A);
  }
  // fondu vers la toile cosmique vue de l'extérieur (dernier palier de l'échelle)
  fonduToile() {
    return lisseEntre(0.89, 0.97, this.currentScaleLog);
  }
  update(t, A, n) {
    if (this.userInteracted) this.targetAzimuth += t * 0.022;
    else {
      const lent = this.targetScaleLog > 0.88 ? 0.4 : 1;
      ((this.targetAzimuth += t * 0.085),
        (this.targetScaleLog = borne(this.targetScaleLog + t * 0.028 * lent * this.autoDriftDir, 0, 1)),
        this.targetScaleLog >= 1 && (this.autoDriftDir = -1),
        this.targetScaleLog < 0.2 && (this.autoDriftDir = 1));
    }
    ((this.currentScaleLog = amortir(this.currentScaleLog, this.targetScaleLog, 5.5, t)),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 7, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 7, t)));
    const F = this.fonduToile(),
      s = this.currentScaleLog;
    (traitsDouxResolution(this.scene, n), (n.autoClear = true));
    let I = [];
    if (F < 0.999) {
      const l = 16 / echelleUnivers(s);
      this.universeRoot.scale.setScalar(l);
      const u = 28,
        o = Math.cos(this.currentElevation);
      (this.camera.position.set(
        Math.sin(this.currentAzimuth) * o * u,
        Math.sin(this.currentElevation) * u,
        Math.cos(this.currentAzimuth) * o * u,
      ),
        this.camera.lookAt(0, 0, 0));
      const U = this.pointsMat.uniforms;
      ((U.uScaleLog.value = s),
        (U.uPixelRatio.value = n.domElement.height / 690),
        (U.uShowSurveys.value = this.showSurveys ? 1 : 0),
        (U.uTime.value = A),
        (U.uHubble.value = amortir(U.uHubble.value, this.hubble ? 1 : 0, 4, t)),
        (U.uFondu.value = 1 - F),
        (this.mwGroup.visible = s < 0.45),
        (this.mwGroup.rotation.z = A * 0.12));
      const i = lisseEntre(0.18, 0.34, s) * (1 - lisseEntre(0.68, 0.84, s));
      this.filamentLines.material.uniforms.opacity.value = i * (this.showSurveys ? 0.24 : 0.09);
      const g = lisseEntre(0.28, 0.45, s) * (1 - lisseEntre(0.76, 0.88, s));
      ((this.voidRingsGroup.visible = this.showSurveys && g > 0.01),
        this.voidRingsGroup.children.forEach((b) => {
          b.material.uniforms.opacity.value = g * 0.14;
        }));
      const d = lisseEntre(0.22, 0.36, s) * (1 - lisseEntre(0.78, 0.9, s));
      ((this.surveyGroup.visible = this.showSurveys && d > 0.01),
        this.surveyGroup.traverse((b) => {
          b.userData.traitsDoux && (b.material.uniforms.opacity.value = d * b.userData.poids);
        }),
        (this.legende.style.opacity = this.showSurveys && d > 0.3 ? String(Math.min(1, d * 1.2)) : "0"));
      const O = lisseEntre(0.72, 0.88, s) * (1 - F);
      ((this.cmbMesh.visible = O > 0.005),
        (this.cmbMat.uniforms.uOpacity.value = O * 0.94),
        (this.cmbMat.uniforms.uTime.value = A),
        this.universeRoot.updateMatrixWorld(true),
        this.camera.updateMatrixWorld(true));
      if (F < 0.5)
        for (const b of CATALOGUE_UNIVERS) {
          const H = lisseEntre(b.minLog - 0.04, b.minLog + 0.06, s),
            B = 1 - lisseEntre(b.maxLog - 0.07, b.maxLog + 0.04, s),
            j = H * B * (1 - 2 * F);
          if (j < 0.08) continue;
          if (b.kind === "horizon") {
            I.push({
              id: b.id,
              name: b.name,
              kind: b.kind,
              survey: b.survey,
              x: 0.5,
              y: 0.22,
              opacity: j,
              distanceLabel: "13 800 Mpc · z ≈ 1 100",
            });
            continue;
          }
          if (
            (this.tmpVec.set(b.posMpc[0] * l, b.posMpc[1] * l, b.posMpc[2] * l),
            this.tmpVec.project(this.camera),
            this.tmpVec.z > 1 || this.tmpVec.z < -1)
          )
            continue;
          const T = (this.tmpVec.x + 1) * 0.5,
            W = (1 - this.tmpVec.y) * 0.5;
          if (T < 0.06 || T > 0.94 || W < 0.12 || W > 0.84) continue;
          const z = texteHubble(b.distMpc);
          I.push({
            id: b.id,
            name: b.name,
            kind: b.kind,
            survey: b.survey,
            x: T,
            y: W,
            opacity: j,
            redshift: z,
            distanceLabel:
              (b.distMpc < 1
                ? b.distMpc === 0
                  ? "Origine"
                  : `${Math.round(b.distMpc * 1e3)} kpc`
                : `${Math.round(b.distMpc)} Mpc`) + (z ? " · " + z : ""),
          });
        }
      n.render(this.scene, this.camera);
    } else this.legende.style.opacity = "0";
    if (((this.projectedLabels = I), F > 0.001)) {
      const T = this.toile,
        z = 0.34 + (1.135 - 0.34) * lisseEntre(0.89, 1, s);
      ((T.time.value = A),
        (T.res.value = n.domElement.height),
        (T.fondu.value = F),
        (T.cam.position.z = (12 * z) / Math.min(1, T.cam.aspect * 1.14)),
        (T.root.rotation.y = 0.62 - this.currentAzimuth * 0.8 + A * 0.032),
        (T.root.rotation.x = (this.currentElevation - 0.38) * 0.6 + Math.sin(A * 0.064) * 0.07),
        (n.autoClear = F >= 0.999),
        n.render(T.scene, T.cam),
        (n.autoClear = true));
    }
  }
  getTelemetry() {
    const t = echelleUnivers(this.currentScaleLog);
    let A;
    t < 10
      ? (A = `${t.toFixed(1)} Mpc`)
      : t < 1e3
        ? (A = `${Math.round(t)} Mpc`)
        : (A = `${(t / 1e3).toFixed(2)} Gpc`);
    let n = "Voisinage de la Voie lactée";
    const p = [];
    return (
      this.currentScaleLog < 0.22
        ? ((n = "Groupe Local & Feuille Locale"), p.push("Groupe Local / 2MRS"))
        : this.currentScaleLog < 0.48
          ? ((n = "Superamas Laniakea & Amas proches"),
            p.push("CosmicFlows-4", "2MRS", "Zone reconstituée (ZoA)"))
          : this.currentScaleLog < 0.78
            ? ((n = "Toile cosmique : Filaments, Murs & Vides"),
              p.push("SDSS / BOSS", "CosmicFlows-4", "Zone reconstituée (ZoA)"))
            : this.fonduToile() < 0.5
              ? ((n = "Horizon cosmologique & Fond diffus (CMB)"),
                p.push("Planck CMB (ESA)", "Toile profonde extrapolée"))
              : ((n = "La toile cosmique : l’Univers observable vu de l’extérieur"),
                (A = "≈ 28 Gpc de diamètre"),
                p.push("Filaments et vides reconstitués", "Surface de dernière diffusion")),
      {
        universe: {
          scaleLog: this.currentScaleLog,
          distanceMpc: t,
          scaleLabel: A,
          regimeName: n,
          activeSurveys: p,
          showSurveys: this.showSurveys,
          labels: this.projectedLabels,
          toile: this.fonduToile(),
          hubble: this.hubble,
          redshiftLabel: this.fonduToile() > 0.5 ? "" : t > 13e3 ? "z ≈ 1 100" : texteHubble(t),
        },
      }
    );
  }
  dispose() {
    (this.el?.remove(),
      this.toile?.scene.traverse((t) => {
        (t.geometry?.dispose(), t.material?.dispose());
      }),
      this.cmbTexture?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
}
/* ── La collision : problème restreint (Toomre et Toomre, 1972). Deux noyaux massifs (halo adouci de Plummer) et des
   étoiles-tests ; les noyaux se freinent l'un l'autre par FROTTEMENT DYNAMIQUE (Chandrasekhar, 1943 : décélération
   ∝ M ρ v / (v² + σ²)^{3/2}, ρ la densité du halo de l'autre noyau), repris des « marées galactiques » : après le
   premier passage, ils retombent et fusionnent. Le temps s'accélère après le premier passage (12 pas par image au
   lieu de 3). Calcul fait une fois, dans un Worker, puis rejoué : la frise permet de remonter le temps. */
const PARAMS_COLLISION = {
  etoiles: 12000,
  partA: 0.5625, // part des étoiles de la première galaxie (spirale tardive, plus bleue)
  images: 160,
  pas: 3,
  pasApres: 12,
  bascule: 76,
  dt: 0.068,
  e2: 1.35,
  M1: 12,
  M2: 9.2,
  frottement: 0.05,
  rHalo: 6,
  sigma2: 0.3,
  maParUnite: 26.6,
};
function calculerCollision(P = PARAMS_COLLISION) {
  const hasard = hasardGraine(197201),
    gauss = () => {
      const u = Math.max(1e-6, hasard());
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * hasard());
    },
    N = P.etoiles,
    NF = P.images,
    dt = P.dt,
    e2 = P.e2,
    M1 = P.M1,
    M2 = P.M2;
  // noyaux : position et vitesse, repère du centre de masse
  let x1 = -10.6, y1 = -1.1, z1 = 5.3, vx1 = 0.84, vy1 = 0.08, vz1 = -0.08;
  let x2 = 13.2, y2 = 1.4, z2 = -6.5, vx2 = -1.06, vy2 = -0.1, vz2 = 0.1;
  const Mt = M1 + M2,
    cx = (M1 * vx1 + M2 * vx2) / Mt,
    cy = (M1 * vy1 + M2 * vy2) / Mt,
    cz = (M1 * vz1 + M2 * vz2) / Mt;
  ((vx1 -= cx), (vy1 -= cy), (vz1 -= cz), (vx2 -= cx), (vy2 -= cy), (vz2 -= cz));
  const X = new Float32Array(N),
    Y = new Float32Array(N),
    Z = new Float32Array(N),
    VX = new Float32Array(N),
    VY = new Float32Array(N),
    VZ = new Float32Array(N),
    temperatures = new Float32Array(N),
    sizes = new Float32Array(N),
    flambee = new Float32Array(N),
    gaz = new Float32Array(N).fill(1),
    NA = Math.round(N * P.partA);
  // un disque d'étoiles en rotation képlérienne autour de son noyau (16 % de bulbe), incliné de (incA, incB)
  const disque = (debut, n, x0, y0, z0, vx0, vy0, vz0, M, R, incA, incB, bleue) => {
    const ca = Math.cos(incA), sa = Math.sin(incA), cb = Math.cos(incB), sb = Math.sin(incB);
    const tourne = (x, y, z) => {
      const u = x * cb - y * sb, w = x * sb + y * cb;
      return [u, w * ca - z * sa, w * sa + z * ca];
    };
    for (let k = 0; k < n; k++) {
      const i = debut + k,
        bulbe = k < n * 0.16,
        r = bulbe ? Math.pow(hasard(), 1.8) * (R * 0.25) : 0.45 + Math.pow(hasard(), 0.78) * (R - 0.45),
        a = hasard() * Math.PI * 2,
        px = Math.cos(a) * r,
        pz = Math.sin(a) * r,
        py = bulbe ? gauss() * 0.35 : gauss() * (0.09 + 0.12 * Math.exp(-r * 0.4)),
        v = Math.sqrt((M * r * r) / Math.pow(r * r + e2, 1.5)),
        ux = -Math.sin(a) * v + gauss() * (bulbe ? 0.22 : 0.04),
        uz = Math.cos(a) * v + gauss() * (bulbe ? 0.22 : 0.04),
        uy = gauss() * (bulbe ? 0.18 : 0.025),
        [qx, qy, qz] = tourne(px, py, pz),
        [wx, wy, wz] = tourne(ux, uy, uz);
      ((X[i] = x0 + qx), (Y[i] = y0 + qy), (Z[i] = z0 + qz), (VX[i] = vx0 + wx), (VY[i] = vy0 + wy), (VZ[i] = vz0 + wz));
      // température (K) : bulbes anciens orangés ; disque de la spirale tardive jeune et bleu, de plus en plus vers le
      // bord, avec des étoiles très chaudes ; disque de la seconde galaxie ancien, jaune orangé
      const f = borne(r / R, 0, 1),
        h = hasard();
      ((temperatures[i] = bleue
        ? bulbe
          ? 4800 + 1200 * h
          : h < 0.2
            ? 16000 + 14000 * hasard()
            : 8000 + 9000 * f + 3000 * h
        : bulbe
          ? 3700 + 600 * h
          : h < 0.04
            ? 8000 + 4000 * hasard()
            : 3600 + 1600 * f + 900 * h),
        (sizes[i] = bulbe ? 1.9 + hasard() * 1.6 : 1.15 + hasard() * 1.55));
    }
  };
  (disque(0, NA, x1, y1, z1, vx1, vy1, vz1, M1, 6.2, 0.24, 0.18, true),
    disque(NA, N - NA, x2, y2, z2, vx2, vy2, vz2, M2, 5.1, -0.34, -0.22, false));
  const frames = [],
    bursts = [],
    core1 = new Float32Array(NF * 3),
    core2 = new Float32Array(NF * 3),
    temps = new Float32Array(NF),
    separations = new Float32Array(NF);
  let t = 0;
  for (let f = 0; f < NF; f++) {
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) ((pos[i * 3] = X[i]), (pos[i * 3 + 1] = Y[i]), (pos[i * 3 + 2] = Z[i]));
    (frames.push(pos),
      bursts.push(new Float32Array(flambee)),
      core1.set([x1, y1, z1], f * 3),
      core2.set([x2, y2, z2], f * 3),
      (temps[f] = t * P.maParUnite),
      (separations[f] = Math.hypot(x2 - x1, y2 - y1, z2 - z1)));
    const pas = f < P.bascule ? P.pas : P.pasApres;
    for (let k = 0; k < pas; k++) {
      // noyaux : gravité mutuelle adoucie + frottement dynamique de Chandrasekhar
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1,
        r2 = dx * dx + dy * dy + dz * dz + e2 * 2.2,
        r = Math.sqrt(r2),
        i3 = 1 / (r2 * r),
        ux = vx1 - vx2, uy = vy1 - vy2, uz = vz1 - vz2,
        u2 = ux * ux + uy * uy + uz * uz,
        g = (P.frottement / (1 + (r / P.rHalo) ** 2)) / Math.pow(u2 + P.sigma2, 1.5);
      ((vx1 += (dx * M2 * i3 - ux * g * M2) * dt),
        (vy1 += (dy * M2 * i3 - uy * g * M2) * dt),
        (vz1 += (dz * M2 * i3 - uz * g * M2) * dt),
        (vx2 += (-dx * M1 * i3 + ux * g * M1) * dt),
        (vy2 += (-dy * M1 * i3 + uy * g * M1) * dt),
        (vz2 += (-dz * M1 * i3 + uz * g * M1) * dt),
        (x1 += vx1 * dt), (y1 += vy1 * dt), (z1 += vz1 * dt),
        (x2 += vx2 * dt), (y2 += vy2 * dt), (z2 += vz2 * dt),
        (t += dt));
      // étoiles-tests ; la « flambée » (formation d'étoiles) suit la compression de marée quand les noyaux se croisent
      // vite et de près ; une fois fusionnés (vitesse relative nulle), le gaz est consommé et la flambée s'éteint
      const proche = borne(1 - (Math.sqrt(r2) - 4) / 14, 0, 1) * borne(Math.sqrt(u2) / 1.1, 0, 1);
      for (let i = 0; i < N; i++) {
        const px = X[i], py = Y[i], pz = Z[i],
          ax = x1 - px, ay = y1 - py, az = z1 - pz,
          d1 = ax * ax + ay * ay + az * az + e2,
          g1 = M1 / (d1 * Math.sqrt(d1)),
          bx = x2 - px, by = y2 - py, bz = z2 - pz,
          d2 = bx * bx + by * by + bz * bz + e2,
          g2 = M2 / (d2 * Math.sqrt(d2));
        ((VX[i] += (ax * g1 + bx * g2) * dt),
          (VY[i] += (ay * g1 + by * g2) * dt),
          (VZ[i] += (az * g1 + bz * g2) * dt),
          (X[i] = px + VX[i] * dt),
          (Y[i] = py + VY[i] * dt),
          (Z[i] = pz + VZ[i] * dt));
        // le gaz de chaque région se consume en formant des étoiles : le second passage flambe moins que le premier
        const m = ((proche * Math.min(g1, g2)) / (Math.max(g1, g2) + 1e-4)) * 0.11 * gaz[i];
        ((gaz[i] = Math.max(0, gaz[i] - m * 0.4)), (flambee[i] = Math.max(0, Math.min(1, flambee[i] * 0.995 + m))));
      }
    }
  }
  // repères du récit : premier passage, plus grand éloignement, fusion
  let peri = 0;
  for (let f = 1; f < NF * 0.65; f++) separations[f] < separations[peri] && (peri = f);
  let apo = peri;
  for (let f = peri; f < NF; f++) separations[f] > separations[apo] && (apo = f);
  let fusion = NF - 1;
  for (let f = apo; f < NF; f++)
    if (separations[f] < 1.2) {
      fusion = f;
      break;
    }
  return {
    frames, bursts, core1, core2, temperatures, sizes, temps, separations,
    pericenterFrame: peri, apocentreFrame: apo, fusionFrame: fusion, nA: NA,
  };
}
// le Worker reçoit le même code (hasardGraine, borne, calculerCollision), pas une copie à part
const SOURCE_TRAVAILLEUR_COLLISION = `(function(){"use strict";${hasardGraine};${borne};const PARAMS_COLLISION=${JSON.stringify(PARAMS_COLLISION)};${calculerCollision};const x=calculerCollision();self.postMessage(x,{transfer:[...x.frames,...x.bursts,x.core1,x.core2,x.temperatures,x.sizes,x.temps,x.separations].map(l=>l.buffer)})})();`;
const BLOB_TRAVAILLEUR_COLLISION =
  typeof self < "u" &&
  self.Blob &&
  new Blob(
    ["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", SOURCE_TRAVAILLEUR_COLLISION],
    { type: "text/javascript;charset=utf-8" },
  );
function TravailleurCollision(c) {
  let t;
  try {
    if (
      ((t =
        BLOB_TRAVAILLEUR_COLLISION &&
        (self.URL || self.webkitURL).createObjectURL(BLOB_TRAVAILLEUR_COLLISION)),
      !t)
    )
      throw "";
    const A = new Worker(t, { name: c?.name });
    return (
      A.addEventListener("error", () => {
        (self.URL || self.webkitURL).revokeObjectURL(t);
      }),
      A
    );
  } catch {
    return new Worker(
      "data:text/javascript;charset=utf-8," + encodeURIComponent(SOURCE_TRAVAILLEUR_COLLISION),
      { name: c?.name },
    );
  }
}
let collisionPrete = null;
let travailleurCollision;
const attenteCollision = new Set();
function lancerCalculCollision() {
  if (!collisionPrete && !travailleurCollision)
    try {
      ((travailleurCollision = new TravailleurCollision()),
        (travailleurCollision.onmessage = ({ data: c }) => {
          ((collisionPrete = c), travailleurCollision.terminate(), (travailleurCollision = null));
          for (const f of attenteCollision) f();
        }),
        (travailleurCollision.onerror = () => {
          (travailleurCollision?.terminate(), (travailleurCollision = null));
          // sans Worker : calcul sur place, une seule fois
          if (attenteCollision.size) {
            collisionPrete = calculerCollision();
            for (const f of attenteCollision) f();
          }
        }));
    } catch {
      attenteCollision.size && ((collisionPrete = calculerCollision()), queueMicrotask(() => attenteCollision.forEach((f) => f())));
    }
}
let SceneCollision = class {
  dprMultiplier = 1;
  scene;
  camera;
  sim;
  starGeom;
  starMat;
  posAttr;
  burstAttr;
  coreGlow1;
  coreGlow2;
  coreTex;
  bgStars;
  progress = 0.22;
  playing = true;
  speed = 1;
  targetAzimuth = 0.35;
  currentAzimuth = 0.35;
  targetElevation = 0.88;
  currentElevation = 0.88;
  targetDist = 32;
  currentDist = 32;
  userInteracted = false;
  pret = false;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(44, A / n, 0.1, 500)),
      (this.starGeom = new THREE.BufferGeometry()));
    // la rencontre est calculée dans un Worker ; en attendant, l'état initial (calculé sur place, instantané) est montré
    collisionPrete
      ? ((this.sim = collisionPrete), (this.pret = true))
      : ((this.sim = calculerCollision({ ...PARAMS_COLLISION, images: 1 })),
        (this.attente = () => this.recevoir()),
        attenteCollision.add(this.attente),
        lancerCalculCollision());
    const N = this.sim.sizes.length,
      p = new Float32Array(this.sim.frames[0]),
      l = new Float32Array(this.sim.bursts[0]),
      c = new Float32Array(N * 3);
    // couleurs des étoiles : corps noir (Planck × CIE) à leur température, encodé pour une cible 8 bits
    for (let i = 0; i < N; i++) c.set(couleurPlanckSRGB(this.sim.temperatures[i]), i * 3);
    ((this.posAttr = new THREE.BufferAttribute(p, 3)),
      (this.burstAttr = new THREE.BufferAttribute(l, 1)),
      this.starGeom.setAttribute("position", this.posAttr),
      this.starGeom.setAttribute("aColor", new THREE.BufferAttribute(c, 3)),
      this.starGeom.setAttribute("aSize", new THREE.BufferAttribute(this.sim.sizes, 1)),
      this.starGeom.setAttribute("aBurst", this.burstAttr),
      (this.starMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
        vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aBurst;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = max(6.0, -mvPos.z);

          // flambée d'étoiles là où la marée comprime le gaz : régions H II (Hα rouge et Hβ, [O III]) : rose
          // la couleur intégrée d'un disque est plus saturée que celle d'une étoile isolée vue de près : renforcée
          vec3 c = max(mix(vec3(dot(aColor, vec3(0.2126, 0.7152, 0.0722))), aColor, 2.8), 0.0);
          // flambée : les jeunes étoiles chaudes (O, B : bleu) naissent dans le gaz comprimé, qu'elles ionisent :
          // régions H II qui rayonnent en Hα (656 nm, rouge) mêlé de Hβ (486 nm) : un rose magenta. Le bleu borde la
          // flambée naissante ou finissante, le rose en marque le cœur.
          vec3 jeunes = vec3(0.42, 0.62, 1.0), hII = vec3(1.0, 0.22, 0.52);
          c = mix(c, jeunes, smoothstep(0.03, 0.3, aBurst) * 0.75);
          vColor = mix(c, hII, smoothstep(0.12, 0.6, aBurst) * 0.92);
          vAlpha = clamp(42.0 / (dist + 12.0), 0.32, 0.94) * (0.76 + aBurst * 0.5);

          float s = aSize * (1.0 + aBurst * 0.85);
          float veil=step(.74,fract(aSize*1122.));
          gl_PointSize = clamp(s * uPixelRatio * (52.0 / dist)*(1.+veil*4.8), 1.35, 40.0);
          vAlpha*=1.-veil*.931;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
        fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;
          float core = exp(-r2 * 26.0);
          float halo = exp(-r2 * 7.0) * 0.45;
          gl_FragColor = vec4(vColor * (0.95 + core * 0.6), (core + halo) * vAlpha * 0.47);
        }
      `,
      })));
    const u = new THREE.Points(this.starGeom, this.starMat);
    this.scene.add(u);
    // trajectoires des deux noyaux (segments doux)
    this.trajectoires = new THREE.Group();
    this.scene.add(this.trajectoires);
    this.tracerTrajectoires();
    this.coreTex = this.createNucleusGlowTexture();
    const i = new THREE.SpriteMaterial({
        map: this.coreTex,
        color: 14412542,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      g = new THREE.SpriteMaterial({
        map: this.coreTex,
        color: 16639626,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    ((this.coreGlow1 = new THREE.Sprite(i)),
      this.coreGlow1.scale.set(5.4, 5.4, 1),
      (this.coreGlow2 = new THREE.Sprite(g)),
      this.coreGlow2.scale.set(4.5, 4.5, 1),
      this.scene.add(this.coreGlow1, this.coreGlow2),
      (this.bgStars = this.buildBackgroundStars()),
      this.scene.add(this.bgStars),
      this.sampleFrame(this.progress));
  }
  tracerTrajectoires() {
    for (const o of [...this.trajectoires.children]) (this.trajectoires.remove(o), o.geometry.dispose(), o.material.dispose());
    if (this.sim.core1.length < 6) return;
    const seg = (c) => segmentsDe({ getAttribute: () => ({ array: c }) }, true);
    this.trajectoires.add(
      creerTraitsDoux(seg(this.sim.core1), { couleur: [0.49, 0.827, 0.988], opacite: 0.07, largeur: 1.4 }),
      creerTraitsDoux(seg(this.sim.core2), { couleur: [0.984, 0.749, 0.141], opacite: 0.07, largeur: 1.4 }),
    );
  }
  // la rencontre complète arrive du Worker : mêmes étoiles au départ, on garde l'instant montré
  recevoir() {
    if (!collisionPrete || this.pret || !this.posAttr) return;
    ((this.sim = collisionPrete), (this.pret = true), attenteCollision.delete(this.attente), this.tracerTrajectoires(), this.sampleFrame(this.progress));
  }
  createNucleusGlowTexture() {
    const t = document.createElement("canvas");
    ((t.width = 128), (t.height = 128));
    const A = t.getContext("2d"),
      n = A.createRadialGradient(64, 64, 0, 64, 64, 64);
    (n.addColorStop(0, "rgba(255,255,255,1)"),
      n.addColorStop(0.18, "rgba(255,245,225,0.72)"),
      n.addColorStop(0.45, "rgba(255,220,180,0.2)"),
      n.addColorStop(1, "rgba(0,0,0,0)"),
      (A.fillStyle = n),
      A.fillRect(0, 0, 128, 128));
    const p = new THREE.CanvasTexture(t);
    return ((p.needsUpdate = true), p);
  }
  buildBackgroundStars() {
    const t = hasardGraine(88312),
      A = 1400,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let u = 0; u < A; u++) {
      const o = 130 + t() * 170,
        i = t() * 2 - 1,
        g = t() * Math.PI * 2,
        d = Math.sqrt(1 - i * i);
      ((n[u * 3] = o * d * Math.cos(g)), (n[u * 3 + 1] = o * i), (n[u * 3 + 2] = o * d * Math.sin(g)));
      const O = 0.35 + t() * 0.5;
      ((p[u * 3] = O), (p[u * 3 + 1] = O * 0.96), (p[u * 3 + 2] = O * 1.05));
    }
    const l = new THREE.BufferGeometry();
    return (
      l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)),
      new THREE.Points(
        l,
        new MateriauPointsEtoiles({
          size: 0.55,
          vertexColors: true,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      )
    );
  }
  sampleFrame(t) {
    const NF = this.sim.frames.length,
      N3 = this.posAttr.array.length,
      A = borne(t, 0, 1) * (NF - 1),
      n = Math.floor(A),
      p = Math.min(NF - 1, n + 1),
      l = A - n,
      u = this.sim.frames[n],
      o = this.sim.frames[p],
      i = this.sim.bursts[n],
      g = this.sim.bursts[p],
      d = this.posAttr.array,
      O = this.burstAttr.array;
    for (let H = 0; H < N3; H++) d[H] = u[H] + (o[H] - u[H]) * l;
    for (let H = 0; H < N3 / 3; H++) O[H] = i[H] + (g[H] - i[H]) * l;
    ((this.posAttr.needsUpdate = true), (this.burstAttr.needsUpdate = true));
    const I = this.sim.core1,
      b = this.sim.core2;
    (this.coreGlow1.position.set(
      I[n * 3] + (I[p * 3] - I[n * 3]) * l,
      I[n * 3 + 1] + (I[p * 3 + 1] - I[n * 3 + 1]) * l,
      I[n * 3 + 2] + (I[p * 3 + 2] - I[n * 3 + 2]) * l,
    ),
      this.coreGlow2.position.set(
        b[n * 3] + (b[p * 3] - b[n * 3]) * l,
        b[n * 3 + 1] + (b[p * 3 + 1] - b[n * 3 + 1]) * l,
        b[n * 3 + 2] + (b[p * 3 + 2] - b[n * 3 + 2]) * l,
      ));
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.0055),
      (this.targetElevation = borne(this.targetElevation + A * 0.0055, -1.42, 1.42)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDist = borne(this.targetDist * (1 - t * 0.45), 16, 82)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "progress" && typeof A == "number"
      ? ((this.progress = borne(A, 0, 1)), this.sampleFrame(this.progress))
      : t === "playing" && typeof A == "boolean"
        ? (this.playing = A)
        : t === "speed" && typeof A == "number" && (this.speed = A);
  }
  update(t, A, n) {
    (this.playing &&
      this.pret &&
      ((this.progress += (t / 27) * this.speed),
      this.progress > 1 && (this.progress -= 1),
      this.progress < 0 && (this.progress += 1),
      this.sampleFrame(this.progress)),
      this.userInteracted ? (this.targetAzimuth += t * 0.018) : (this.targetAzimuth += t * 0.075),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 6, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 6, t)),
      (this.currentDist = amortir(this.currentDist, this.targetDist, 6, t)));
    const p = (this.coreGlow1.position.x + this.coreGlow2.position.x) * 0.5,
      l = (this.coreGlow1.position.y + this.coreGlow2.position.y) * 0.5,
      u = (this.coreGlow1.position.z + this.coreGlow2.position.z) * 0.5,
      o = this.coreGlow1.position.distanceTo(this.coreGlow2.position),
      i = (this.currentDist * (0.53 + Math.min(1.4, o / 29))) / Math.min(1, this.camera.aspect * 0.8),
      g = Math.cos(this.currentElevation);
    (this.camera.position.set(
      p + Math.sin(this.currentAzimuth) * g * i,
      l + Math.sin(this.currentElevation) * i,
      u + Math.cos(this.currentAzimuth) * g * i,
    ),
      this.camera.lookAt(p, l, u),
      (this.starMat.uniforms.uPixelRatio.value = n.domElement.height / 680),
      traitsDouxResolution(this.scene, n),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    const S = this.sim,
      NF = S.frames.length,
      F = borne(this.progress, 0, 1) * (NF - 1),
      k = Math.floor(F),
      tps = S.temps[k] + ((S.temps[Math.min(NF - 1, k + 1)] ?? S.temps[k]) - S.temps[k]) * (F - k),
      A = Math.round(tps - S.temps[S.pericenterFrame] || 0),
      n = this.coreGlow1.position.distanceTo(this.coreGlow2.position),
      p = Math.round(n * 3.8);
    let l = "Approche gravitationnelle";
    return (
      this.pret
        ? F < S.pericenterFrame - 5
          ? (l = "Approche gravitationnelle")
          : F < S.pericenterFrame + 6
            ? (l = "Premier passage — choc de marée")
            : F < S.apocentreFrame
              ? (l = "Ponts et queues de marée (Toomre)")
              : F < S.fusionFrame - 10
                ? (l = "Frottement dynamique : les noyaux retombent")
                : F < S.fusionFrame + 4
                  ? (l = "Second passage et fusion")
                  : (l = "Une seule galaxie, frangée de ses queues")
        : (l = "Calcul de la rencontre…"),
      {
        collision: {
          progress: this.progress,
          timeMyr: A,
          playing: this.playing,
          speed: this.speed,
          phaseLabel: l,
          separationKpc: p,
          ready: this.pret,
        },
      }
    );
  }
  dispose() {
    (attenteCollision.delete(this.attente),
      this.coreTex?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
};
const fp = [
  {
    name: "Andromède (M31)",
    kind: "galaxie",
    ra: 10.68,
    dec: 41.27,
    d: 0.78,
    radius: 0.09,
    labelFrom: 0.1,
    note: "Grande spirale voisine, ~0,78 Mpc",
  },
  {
    name: "Triangle (M33)",
    kind: "galaxie",
    ra: 23.46,
    dec: 30.66,
    d: 0.84,
    radius: 0.04,
    labelFrom: 0.1,
    note: "Spirale du Groupe local",
  },
  {
    name: "Grand Nuage de Magellan",
    kind: "galaxie",
    ra: 80.89,
    dec: -69.76,
    d: 0.05,
    radius: 0.01,
    labelFrom: 0.02,
    note: "Galaxie satellite irrégulière",
  },
  {
    name: "Centaure A",
    kind: "galaxie",
    ra: 201.37,
    dec: -43.02,
    d: 3.8,
    radius: 0.03,
    labelFrom: 0.5,
    note: "Galaxie elliptique active",
  },
  {
    name: "M81",
    kind: "galaxie",
    ra: 148.89,
    dec: 69.07,
    d: 3.6,
    radius: 0.03,
    labelFrom: 0.5,
    note: "Spirale de Bode",
  },
  {
    name: "Groupe local (centre)",
    kind: "groupe",
    ra: 0,
    dec: 0,
    d: 0,
    radius: 1.2,
    labelFrom: 0.5,
    note: "Voie lactée, Andromède, M33 et leurs compagnes",
  },
  {
    name: "Amas de la Vierge",
    kind: "amas",
    ra: 187.7,
    dec: 12.39,
    d: 16.5,
    radius: 2.5,
    labelFrom: 5,
    note: "Amas dense riche de galaxies elliptiques",
  },
  {
    name: "Amas du Fourneau",
    kind: "amas",
    ra: 54.62,
    dec: -35.45,
    d: 19,
    radius: 2.2,
    labelFrom: 6,
    note: "Amas dans l'hémisphère sud",
  },
  {
    name: "Amas de Centaure",
    kind: "amas",
    ra: 192.2,
    dec: -41.3,
    d: 45,
    radius: 3,
    labelFrom: 12,
    note: "Amas massif, proche du Grand Attracteur",
  },
  {
    name: "Grand Attracteur",
    kind: "zone",
    ra: 228,
    dec: -43,
    d: 70,
    radius: 10,
    labelFrom: 20,
    note: "Zone de convergence des vitesses, reconstituée",
  },
  {
    name: "Amas de Persée",
    kind: "amas",
    ra: 49.95,
    dec: 41.51,
    d: 73,
    radius: 3.5,
    labelFrom: 20,
    note: "Amas très massif, gaz chaud",
  },
  {
    name: "Amas de Coma",
    kind: "amas",
    ra: 194.95,
    dec: 27.98,
    d: 100,
    radius: 4,
    labelFrom: 25,
    note: "Amas de la Chevelure de Bérénice",
  },
  {
    name: "Superamas de Shapley",
    kind: "superamas",
    ra: 201,
    dec: -31,
    d: 190,
    radius: 25,
    labelFrom: 50,
    note: "Concentration massive de galaxies, position approximative",
  },
  {
    name: "Vide de Boötes",
    kind: "vide",
    ra: 217.5,
    dec: 34.2,
    d: 200,
    radius: 22,
    labelFrom: 60,
    note: "Région presque vide de galaxies, diamètre ~40 Mpc",
  },
];
function zp(c) {
  const t = (c.ra * Math.PI) / 180,
    A = (c.dec * Math.PI) / 180;
  return [c.d * Math.cos(A) * Math.cos(t), c.d * Math.cos(A) * Math.sin(t), c.d * Math.sin(A)];
}
const Uk = {
  SDSS: { label: "SDSS (empreinte schématique)", color: [0.45, 0.85, 1] },
  "2dF": { label: "2dFGRS (empreinte schématique)", color: [1, 0.72, 0.35] },
  reconstitue: { label: "Zone reconstituée (hors relevé)", color: [0.6, 0.5, 0.95] },
  local: { label: "Voisinage local (catalogue embarqué)", color: [1, 1, 1] },
};
function dT(c, t) {
  return t > -5 && c > 120 && c < 260 ? "SDSS" : t < -10 && (c > 300 || c < 60) ? "2dF" : "reconstitue";
}
function qV(c = 42) {
  const t = hasardGraine2(c),
    A = ["SDSS", "2dF", "reconstitue", "local"],
    n = (I) => A.indexOf(I),
    p = [
      ...fp.filter((I) => I.kind === "vide").map((I) => ({ center: zp(I), radius: I.radius, name: I.name })),
    ];
  for (let I = 0; I < 9; I++) {
    const b = [gaussien(t), gaussien(t), gaussien(t)],
      H = Math.hypot(b[0], b[1], b[2]) || 1,
      B = 40 + t() * 160;
    p.push({ center: [(b[0] / H) * B, (b[1] / H) * B, (b[2] / H) * B], radius: 12 + t() * 14 });
  }
  const l = (I, b, H) =>
      p.some(
        (B) => (I - B.center[0]) ** 2 + (b - B.center[1]) ** 2 + (H - B.center[2]) ** 2 < B.radius * B.radius,
      ),
    u = [],
    o = [],
    i = [],
    g = (I, b, H, B, j, T = 1) => {
      if (l(I, b, H)) return;
      u.push(I, b, H);
      const W = dT(B, j),
        m = Uk[W].color;
      (o.push(m[0] * T, m[1] * T, m[2] * T), i.push(n(W)));
    },
    d = (I, b, H) => {
      const B = Math.hypot(I, b, H) || 1e-6,
        j = (Math.asin(H / B) * 180) / Math.PI;
      let T = (Math.atan2(b, I) * 180) / Math.PI;
      return (T < 0 && (T += 360), { ra: T, dec: j });
    },
    O = fp
      .filter((I) => I.kind !== "vide" && I.name !== "Groupe local (centre)")
      .map((I) => ({ a: I, p: zp(I) }));
  for (const { a: I, p: b } of O) {
    const H = I.kind === "superamas" ? 500 : I.kind === "amas" ? 260 : 140,
      B = I.kind === "superamas" ? 14 : Math.max(1.2, I.radius * 0.45);
    for (let j = 0; j < H; j++) {
      const T = b[0] + gaussien(t) * B,
        W = b[1] + gaussien(t) * B,
        m = b[2] + gaussien(t) * B,
        { ra: U, dec: V } = d(T, W, m);
      g(T, W, m, U, V);
    }
  }
  for (let I = 0; I < O.length; I++) {
    const b = O[I].p,
      H = O.map((B, j) => ({ j, d: Math.hypot(B.p[0] - b[0], B.p[1] - b[1], B.p[2] - b[2]) }))
        .filter((B) => B.j !== I)
        .sort((B, j) => B.d - j.d)
        .slice(0, 2);
    for (const B of H) {
      const j = O[B.j].p,
        T = B.d,
        W = Math.max(40, Math.round(T * 4));
      for (let m = 0; m < W; m++) {
        const U = t(),
          V = 3.2,
          J = b[0] + (j[0] - b[0]) * U + gaussien(t) * V,
          C = b[1] + (j[1] - b[1]) * U + gaussien(t) * V,
          y = b[2] + (j[2] - b[2]) * U + gaussien(t) * V,
          { ra: K, dec: P } = d(J, C, y);
        g(J, C, y, K, P, 0.8);
      }
    }
  }
  for (let I = 0; I < 1400; I++) {
    const b = t(),
      H = 260 * Math.cbrt(b),
      B = t() * Math.PI * 2,
      j = 2 * t() - 1,
      T = Math.sqrt(1 - j * j),
      W = H < 40 ? 0.35 : 1,
      m = H * T * Math.cos(B),
      U = H * T * Math.sin(B),
      V = H * j * W,
      { ra: J, dec: C } = d(m, U, V);
    g(m, U, V, J, C, 0.45);
  }
  for (let I = 0; I < 500; I++) {
    const b = t() * Math.PI * 2,
      H = Math.sqrt(t()) * 8,
      B = H * Math.cos(b),
      j = H * Math.sin(b),
      T = gaussien(t) * 0.6;
    (u.push(B, j, T), o.push(1, 1, 1), i.push(n("local")));
  }
  return {
    pos: new Float32Array(u),
    color: new Float32Array(o),
    survey: new Uint8Array(i),
    keys: A,
    voids: p,
  };
}
const oS = -2.6;
const D0 = 4.1;
const DV = 14e3;
const q2 = 55;
const MV = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const QV = `
uniform float uOpacity;
varying vec3 vDir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float t = fbm(d * 3.5) * 0.8 + fbm(d * 9.0 + 7.0) * 0.35;
  vec3 c1 = vec3(0.03, 0.06, 0.32);
  vec3 c2 = vec3(0.12, 0.42, 0.92);
  vec3 c3 = vec3(0.95, 0.92, 0.78);
  vec3 c4 = vec3(0.92, 0.38, 0.14);
  vec3 col = mix(c1, c2, smoothstep(0.25, 0.5, t));
  col = mix(col, c3, smoothstep(0.52, 0.62, t));
  col = mix(col, c4, smoothstep(0.7, 0.86, t));
  gl_FragColor = vec4(col * uOpacity, uOpacity);
}`;
class OptiqueReleves {
  id = "univers";
  number = 1;
  title = "L'Univers observable";
  subtitle = "Du voisinage de la Voie lactée au fond diffus cosmologique";
  gestures =
    "Glisse : tourner · Pince : changer d'échelle · Maintiens immobile : s'éloigner · Touche un libellé : s'y rendre";
  nature =
    "Observation : positions approximatives de structures réelles (littérature générale). Reconstitution : filaments et vides procéduraux. Mise en scène : carte du fond diffus simulée.";
  options = [
    { type: "toggle", key: "surveys", label: "Couleurs des relevés", value: true },
    { type: "toggle", key: "voids", label: "Vides et zones reconstituées", value: true },
    { type: "toggle", key: "labels", label: "Libellés", value: true },
    { type: "toggle", key: "tour", label: "Voyage automatique", value: false },
  ];
  actions = [
    { id: "mw", label: "Voie lactée" },
    { id: "cosmos", label: "Vue cosmique" },
  ];
  renderer;
  cmb;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(q2, 1, 1e-6, 1e5);
  disposables = [];
  overlays = [];
  galaxy;
  web;
  webMat;
  webColorAttr;
  webOn;
  webOff;
  local;
  localMat;
  sprites = [];
  voids = [];
  cmbMat;
  cmbLabel;
  legend;
  labels = [];
  logD = Math.log10(105);
  logGoal = Math.log10(105);
  yaw = 0.6;
  pitch = 0.35;
  target = new THREE.Vector3();
  targetGoal = new THREE.Vector3();
  opts = { surveys: true, voids: true, labels: true, tour: false };
  time = 0;
  w = 1;
  h = 1;
  centerName = "Voisinage galactique";
  centerSurvey = "";
  init(t, A) {
    this.renderer = A;
    const n = textureHalo(64);
    (this.disposables.push(n),
      (this.cmbMat = new THREE.ShaderMaterial({
        vertexShader: MV,
        fragmentShader: QV,
        uniforms: { uOpacity: { value: 0 } },
        side: THREE.BackSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })),
      (this.cmb = new THREE.Mesh(new THREE.SphereGeometry(DV, 72, 40), this.cmbMat)),
      (this.cmb.renderOrder = -2),
      this.scene.add(this.cmb),
      (this.galaxy = new bT("spiral", { count: 9e3, pointSize: 0.012, seed: 3 })),
      this.galaxy.object.scale.setScalar(0.015),
      (this.galaxy.object.rotation.x = 0.95),
      (this.galaxy.object.renderOrder = 2),
      this.scene.add(this.galaxy.object),
      this.disposables.push(this.galaxy));
    const p = fp.filter((H) => H.kind === "galaxie"),
      l = new Float32Array(p.length * 3),
      u = new Float32Array(p.length * 3);
    p.forEach((H, B) => {
      const j = zp(H);
      (l.set(j, B * 3), u.set([1, 0.9, 0.7], B * 3));
    });
    const o = new THREE.BufferGeometry();
    (o.setAttribute("position", new THREE.BufferAttribute(l, 3)),
      o.setAttribute("color", new THREE.BufferAttribute(u, 3)),
      (this.localMat = new THREE.PointsMaterial({
        size: 10,
        sizeAttenuation: false,
        map: n,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })),
      (this.local = new THREE.Points(o, this.localMat)),
      (this.local.renderOrder = 3),
      this.scene.add(this.local),
      this.disposables.push(o, this.localMat));
    const i = qV(42),
      g = new THREE.BufferGeometry();
    (g.setAttribute("position", new THREE.BufferAttribute(i.pos, 3)),
      (this.webOn = i.color),
      (this.webOff = new Float32Array(i.pos.length).fill(0.85)),
      (this.webColorAttr = new THREE.BufferAttribute(this.webOn, 3)),
      g.setAttribute("color", this.webColorAttr),
      (this.webMat = new THREE.PointsMaterial({
        size: 3.85,
        sizeAttenuation: false,
        map: n,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.9,
      })),
      (this.web = new THREE.Points(g, this.webMat)),
      (this.web.renderOrder = 1),
      this.scene.add(this.web),
      this.disposables.push(g, this.webMat));
    const d = { amas: [1, 0.75, 0.45], superamas: [0.6, 0.8, 1], zone: [0.75, 0.55, 1] };
    for (const H of fp) {
      if (!d[H.kind]) continue;
      const B = new THREE.SpriteMaterial({
          map: n,
          color: new THREE.Color(...d[H.kind]),
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
        }),
        j = new THREE.Sprite(B);
      (j.position.set(...zp(H)),
        j.scale.setScalar(H.radius * 5),
        (j.renderOrder = 4),
        this.scene.add(j),
        this.sprites.push({ s: j, anchor: H }),
        this.disposables.push(B));
    }
    for (const H of i.voids) {
      const B = new THREE.MeshBasicMaterial({
          color: 8023295,
          wireframe: true,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
        j = new THREE.Mesh(new THREE.SphereGeometry(H.radius, 22, 12), B);
      (j.position.set(...H.center),
        (j.renderOrder = 2),
        this.scene.add(j),
        this.voids.push({ m: j, mat: B, zone: false }),
        this.disposables.push(j.geometry, B));
    }
    const O = fp.find((H) => H.kind === "zone");
    if (O) {
      const H = new THREE.MeshBasicMaterial({
          color: 13798399,
          wireframe: true,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
        B = new THREE.Mesh(new THREE.SphereGeometry(O.radius, 22, 12), H);
      (B.position.set(...zp(O)),
        this.scene.add(B),
        this.voids.push({ m: B, mat: H, zone: true }),
        this.disposables.push(B.geometry, H));
    }
    const I = [
      ...fp.filter((H) => H.kind !== "vide" && H.name !== "Groupe local (centre)"),
      {
        name: "Voie lactée (ici)",
        kind: "groupe",
        ra: 0,
        dec: 0,
        d: 0,
        radius: 0.02,
        labelFrom: 0.02,
        note: "",
      },
    ];
    for (const H of I) {
      const B = document.createElement("div");
      ((B.textContent = H.name),
        Object.assign(B.style, {
          position: "absolute",
          transform: "translate(-50%, -140%)",
          pointerEvents: "none",
          whiteSpace: "nowrap",
          fontSize: "11px",
          letterSpacing: "0.02em",
          color: "rgba(230,236,255,0.9)",
          textShadow: "0 0 6px rgba(0,0,0,0.9)",
          padding: "2px 6px",
          borderRadius: "6px",
          background: "rgba(4,8,20,0.45)",
          display: "none",
        }),
        t.appendChild(B));
      const j = H.d === 0 ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(...zp(H));
      this.labels.push({
        el: B,
        pos: j,
        from: Math.max(0.01, H.labelFrom),
        radius: H.radius,
        name: H.name,
        sx: 0,
        sy: 0,
        shown: false,
      });
    }
    (this.overlays.push(...this.labels.map((H) => H.el)),
      (this.cmbLabel = document.createElement("div")),
      (this.cmbLabel.textContent =
        "Fond diffus cosmologique · lumière émise ~380 000 ans après le Big Bang · carte simulée"),
      Object.assign(this.cmbLabel.style, {
        position: "absolute",
        right: "12px",
        bottom: "120px",
        maxWidth: "58%",
        textAlign: "right",
        fontSize: "11px",
        color: "rgba(255,240,220,0.85)",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity .3s",
      }),
      t.appendChild(this.cmbLabel),
      this.overlays.push(this.cmbLabel),
      (this.legend = document.createElement("div")),
      Object.assign(this.legend.style, {
        position: "absolute",
        left: "12px",
        top: "19%",
        maxWidth: "28%",
        fontSize: "11px",
        lineHeight: "1.5",
        color: "rgba(230,236,255,0.9)",
        background: "rgba(4,8,20,0.55)",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: "10px",
        padding: "8px 10px",
        pointerEvents: "none",
        backdropFilter: "blur(4px)",
      }));
    const b = Object.entries(Uk)
      .map(([, H]) => {
        const [B, j, T] = H.color,
          W = `rgb(${Math.round(B * 255)},${Math.round(j * 255)},${Math.round(T * 255)})`;
        return `<div><span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:${W};box-shadow:0 0 6px ${W}"></span>${H.label}</div>`;
      })
      .join("");
    ((this.legend.innerHTML = `${b}<div style="opacity:.6;margin-top:4px">Relevés schématiques · positions approximatives · filaments et vides reconstitués</div>`),
      t.appendChild(this.legend),
      this.overlays.push(this.legend),
      this.resetCamera(),
      (this.logGoal = this.logD));
  }
  resetCamera() {
    (this.target.set(0, 0, 0), this.targetGoal.set(0, 0, 0));
  }
  flyTo(t, A) {
    (this.targetGoal.copy(t), (this.logGoal = borne2(Math.log10(Math.max(0.2, A * 6)), oS, D0)));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((this.time += A),
      (this.w = t.width),
      (this.h = t.height),
      (n.dx || n.dy) &&
        ((this.yaw -= n.dx * 0.005), (this.pitch = borne2(this.pitch + n.dy * 0.005, -1.4, 1.4))),
      n.pinch !== 1 && (this.logGoal = borne2(this.logGoal - Math.log10(n.pinch), oS, D0)),
      n.holding &&
        n.holdTime > 0.5 &&
        Math.abs(n.dx) + Math.abs(n.dy) < 2 &&
        (this.logGoal = borne2(this.logGoal + A * 0.7, oS, D0)));
    for (const j of n.taps) {
      const T = this.labels.find((W) => W.shown && Math.hypot(W.sx - j.x, W.sy - j.y) < 34);
      T && this.flyTo(T.pos, T.radius);
    }
    if (this.opts.tour) {
      if (n.pinch === 1) {
        const j = (1 - Math.cos(this.time * 0.09)) / 2;
        this.logGoal = oS + (D0 - oS) * j;
      }
      ((this.yaw += A * 0.025), this.targetGoal.set(0, 0, 0));
    }
    const p = 1 - Math.exp(-A * 3.2);
    ((this.logD += (this.logGoal - this.logD) * p), this.target.lerp(this.targetGoal, p));
    const l = Math.pow(10, this.logD),
      u = new THREE.Vector3(
        Math.cos(this.pitch) * Math.sin(this.yaw),
        Math.sin(this.pitch),
        Math.cos(this.pitch) * Math.cos(this.yaw),
      );
    (this.camera.position.copy(this.target).addScaledVector(u, l),
      this.camera.lookAt(this.target),
      (this.camera.aspect = this.w / this.h),
      (this.camera.near = Math.max(1e-6, l * 0.01)),
      (this.camera.far = Math.max(6e4, l * 6)),
      this.camera.updateProjectionMatrix());
    const o = this.logD,
      i = _e(borne2((o + 1.1) / 0.8, 0, 1)) * (1 - _e(borne2((o - 2.5) / 0.7, 0, 1)));
    ((this.webMat.opacity = 0.65 * i),
      (this.galaxy.object.visible = o < 0.6),
      this.galaxy.setBrightness(1),
      this.galaxy.setPixelScale(l * 180),
      this.galaxy.setTime(this.time, 0.6),
      (this.localMat.opacity = 0.9 * (1 - 0.6 * _e(borne2((o - 0.5) / 1.5, 0, 1)))));
    const g = _e(borne2((o - 2) / 0.9, 0, 1));
    ((this.cmbMat.uniforms.uOpacity.value = g), (this.cmbLabel.style.opacity = String(g > 0.4 ? g : 0)));
    for (const { s: j, anchor: T } of this.sprites) {
      const W = Math.log10(T.labelFrom),
        m = _e(borne2((o - (W - 0.3)) / 0.6, 0, 1)) * (1 - _e(borne2((o - (W + 1.8)) / 0.7, 0, 1)));
      j.material.opacity = (this.opts.surveys ? 0.5 : 0.35) * m * (this.opts.voids ? 1 : 0.6);
    }
    for (const j of this.voids) {
      const T = j.zone ? 0.35 : 0.22;
      j.mat.opacity = this.opts.voids
        ? T * 0.23 * _e(borne2((o - 0.9) / 0.6, 0, 1)) * (1 - _e(borne2((o - 3.4) / 0.4, 0, 1)))
        : 0;
    }
    const d = this.opts.surveys ? this.webOn : this.webOff;
    (this.webColorAttr.array !== d && ((this.webColorAttr.array = d), (this.webColorAttr.needsUpdate = true)),
      (this.legend.style.opacity = this.opts.surveys ? "1" : "0.45"));
    const O = new THREE.Vector3();
    let I = null;
    const b = this.target.length();
    for (const j of this.labels) {
      (O.copy(j.pos).project(this.camera),
        (j.sx = ((O.x + 1) / 2) * this.w),
        (j.sy = ((1 - O.y) / 2) * this.h));
      const T = o >= Math.log10(j.from) - 0.4 && o <= Math.log10(j.from) + 2.3,
        W = O.z < 1 && j.sx > -60 && j.sx < this.w + 60 && j.sy > -30 && j.sy < this.h + 30;
      ((j.shown = this.opts.labels && T && W),
        (j.el.style.display = j.shown ? "block" : "none"),
        j.shown && ((j.el.style.left = `${j.sx}px`), (j.el.style.top = `${j.sy}px`)));
      const m = this.target.distanceTo(j.pos);
      m < Math.max(j.radius * 2.5, 0.2) && (!I || m < I.d) && (I = { name: j.name, d: m, radius: j.radius });
    }
    this.centerName = I ? I.name : b < 1e-6 ? "Voie lactée" : "Espace intergalactique";
    const H = (Math.atan2(this.target.y, this.target.x) * 180) / Math.PI,
      B = (Math.asin(this.target.z / Math.max(1e-9, this.target.length())) * 180) / Math.PI;
    ((this.centerSurvey = Uk[dT(H < 0 ? H + 360 : H, B)].label),
      this.renderer.setClearColor(0, 0),
      this.renderer.render(this.scene, this.camera));
  }
  setOption(t, A) {
    t in this.opts && ((this.opts[t] = !!A), t === "tour" && !A && (this.logGoal = this.logD));
  }
  action(t) {
    t === "mw"
      ? (this.targetGoal.set(0, 0, 0), (this.logGoal = Math.log10(0.05)))
      : t === "cosmos" && (this.targetGoal.set(0, 0, 0), (this.logGoal = Math.log10(1500)));
  }
  status() {
    const t = Math.pow(10, this.logD);
    return [
      { label: "Échelle", value: formatDistance(t) },
      { label: "Champ de vue", value: formatDistance(2 * t * Math.tan((q2 / 2) * (Math.PI / 180))) },
      { label: "Au centre", value: this.centerName },
      { label: "Relevé visé", value: this.centerSurvey || "—" },
    ];
  }
  dispose() {
    for (const t of this.overlays) t.remove();
    ((this.overlays = []), libererObjet(this.scene));
    for (const t of this.disposables) t.dispose();
    ((this.disposables = []), (this.sprites = []), (this.voids = []), (this.labels = []), this.scene.clear());
  }
}
const Mp = 0.004;
class SimulationMarees {
  n;
  pos;
  vel;
  owner;
  core;
  mass = [2, 1.6];
  soft = [0.25, 0.2];
  diskRadius = 3.2;
  friction;
  t = 0;
  accP;
  accC;
  constructor(t) {
    const A = hasardGraine2(t.seed);
    ((this.n = t.particlesPerGalaxy * 2),
      (this.pos = new Float32Array(this.n * 3)),
      (this.vel = new Float32Array(this.n * 3)),
      (this.owner = new Uint8Array(this.n)),
      (this.core = new Float64Array(12)),
      (this.friction = t.friction),
      (this.accP = new Float64Array(this.n * 3)),
      (this.accC = new Float64Array(6)));
    const n = this.mass[0] + this.mass[1],
      p = t.separation,
      l = t.pericentre,
      u = (p + l) / 2,
      o = Math.sqrt(n * (2 / p - 1 / u)),
      i = [p, 0, 0],
      g = [0, o, 0];
    for (let I = 0; I < 2; I++) {
      const b = I === 0 ? -this.mass[1] / n : this.mass[0] / n;
      for (let H = 0; H < 3; H++) ((this.core[I * 6 + H] = b * i[H]), (this.core[I * 6 + 3 + H] = b * g[H]));
    }
    const d = [
        { inc: 0.5, node: 0.3 },
        { inc: 1.25, node: 1.9 },
      ],
      O = t.particlesPerGalaxy;
    for (let I = 0; I < 2; I++) {
      const { inc: b, node: H } = d[I],
        B = [Math.sin(b) * Math.cos(H), Math.sin(b) * Math.sin(H), Math.cos(b)],
        j = [-Math.sin(H), Math.cos(H), 0],
        T = [B[1] * j[2] - B[2] * j[1], B[2] * j[0] - B[0] * j[2], B[0] * j[1] - B[1] * j[0]],
        W = this.mass[I],
        m = this.soft[I];
      for (let U = 0; U < O; U++) {
        const V = I * O + U,
          J = A(),
          C = -0.8 * Math.log(1 - J * (1 - Math.exp(-this.diskRadius / 0.8))) + 0.2,
          y = A() * Math.PI * 2,
          K = Math.cos(y),
          P = Math.sin(y),
          M = Math.sqrt((W * C * C) / Math.pow(C * C + m * m, 1.5)),
          E = gaussien(A) * 0.04;
        for (let z = 0; z < 3; z++)
          ((this.pos[V * 3 + z] = C * K * j[z] + C * P * T[z] + E * B[z] + this.core[I * 6 + z]),
            (this.vel[V * 3 + z] = M * (-P * j[z] + K * T[z]) + this.core[I * 6 + 3 + z]));
        this.owner[V] = I;
      }
    }
    this.computeAcc();
  }
  computeAcc() {
    const t = this.core,
      A = t[0] - t[6],
      n = t[1] - t[7],
      p = t[2] - t[8],
      l = A * A + n * n + p * p + 0.01,
      u = 1 / (l * Math.sqrt(l));
    for (let b = 0; b < 2; b++) {
      const H = 1 - b,
        B = b === 0 ? 1 : -1,
        j = -1 * this.mass[H] * u * B,
        T = t[b * 6 + 3] - t[H * 6 + 3],
        W = t[b * 6 + 4] - t[H * 6 + 4],
        m = t[b * 6 + 5] - t[H * 6 + 5],
        U = T * T + W * W + m * m + 0.25,
        V = (-this.friction * this.mass[H]) / (U * Math.sqrt(U));
      ((this.accC[b * 3] = j * A + V * T - Mp * t[b * 6]),
        (this.accC[b * 3 + 1] = j * n + V * W - Mp * t[b * 6 + 1]),
        (this.accC[b * 3 + 2] = j * p + V * m - Mp * t[b * 6 + 2]));
    }
    const o = this.soft[0] * this.soft[0],
      i = this.soft[1] * this.soft[1],
      g = this.mass[0],
      d = this.mass[1],
      O = this.pos,
      I = this.accP;
    for (let b = 0; b < this.n; b++) {
      const H = b * 3,
        B = O[H],
        j = O[H + 1],
        T = O[H + 2],
        W = B - t[0],
        m = j - t[1],
        U = T - t[2],
        V = W * W + m * m + U * U + o,
        J = (-1 * g) / (V * Math.sqrt(V)),
        C = B - t[6],
        y = j - t[7],
        K = T - t[8],
        P = C * C + y * y + K * K + i,
        M = (-1 * d) / (P * Math.sqrt(P));
      ((I[H] = J * W + M * C - Mp * B),
        (I[H + 1] = J * m + M * y - Mp * j),
        (I[H + 2] = J * U + M * K - Mp * T));
    }
  }
  step(t) {
    const A = t / 2,
      n = this.core,
      p = this.n * 3,
      l = this.vel,
      u = this.pos,
      o = this.accP;
    for (let i = 0; i < p; i++) l[i] += o[i] * A;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + 3 + g] += this.accC[i * 3 + g] * A;
    for (let i = 0; i < p; i++) u[i] += l[i] * t;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + g] += n[i * 6 + 3 + g] * t;
    this.computeAcc();
    for (let i = 0; i < p; i++) l[i] += o[i] * A;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + 3 + g] += this.accC[i * 3 + g] * A;
    this.t += t;
  }
  advance(t, A = 0.04, n = 60) {
    const p = t < 0 ? -1 : 1;
    let l = Math.abs(t),
      u = 0;
    for (; l > 1e-9 && u < n;) {
      const o = this.separation(),
        i = Math.min(l, A * Math.min(1, Math.max(0.15, o / 3)));
      (this.step(p * i), (l -= i), u++);
    }
    return u;
  }
  separation() {
    const t = this.core;
    return Math.hypot(t[0] - t[6], t[1] - t[7], t[2] - t[8]);
  }
  escapedCount(t = 5.5) {
    let A = 0;
    const n = this.core;
    for (let p = 0; p < this.n; p++) {
      const l = this.owner[p],
        u = this.pos[p * 3] - n[l * 6],
        o = this.pos[p * 3 + 1] - n[l * 6 + 1],
        i = this.pos[p * 3 + 2] - n[l * 6 + 2];
      Math.hypot(u, o, i) > t && A++;
    }
    return A;
  }
}
const zV = 4200;
const _g = 10;
const LV = 2.4;
const FV = 0.0015;
const $g = new THREE.Color(0.62, 0.86, 1);
const tk = new THREE.Color(1, 0.72, 0.42);
class OptiqueMarees {
  id = "collision";
  number = 3;
  title = "La collision";
  subtitle = "Approche, périastre, ponts et queues de marée, en temps accéléré";
  gestures =
    "Glisse : tourner autour · Pince : zoomer · Maintiens : accélérer le temps · Curseur négatif : remonter la séquence";
  nature =
    "Simulation : restreinte à deux noyaux et à des particules test (type Toomre & Toomre 1972), friction dynamique simplifiée. Mise en scène : couleurs et rendu.";
  options = [
    { type: "range", key: "speed", label: "Temps (négatif = retour)", min: -3, max: 3, step: 0.05, value: 1 },
    { type: "toggle", key: "cores", label: "Noyaux", value: true },
    { type: "toggle", key: "tidal", label: "Matière arrachée", value: true },
  ];
  actions = [
    { id: "restart", label: "Recommencer" },
    { id: "top", label: "Vue de dessus" },
    { id: "side", label: "Vue de côté" },
  ];
  renderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
  sim;
  geom = new THREE.BufferGeometry();
  colors = new Float32Array(0);
  colorAttr;
  posAttr;
  points;
  pointsMat;
  coreSprites = [];
  coreMats = [];
  glow;
  speed = 1;
  speedCur = 1;
  cores = true;
  tidal = true;
  yaw = 0.4;
  pitch = 0.9;
  pitchGoal = 0.9;
  dist = 16;
  distGoal = 16;
  center = new THREE.Vector3();
  prevSep = _g;
  phase = "Approche";
  time = 0;
  init(t, A) {
    ((this.renderer = A),
      (this.glow = textureHalo(64)),
      this.buildSim(),
      (this.pointsMat = new THREE.PointsMaterial({
        size: 0.17,
        sizeAttenuation: true,
        map: this.glow,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.62,
      })),
      (this.points = new THREE.Points(this.geom, this.pointsMat)),
      this.scene.add(this.points));
    for (const [n, p] of [
      [$g, 3.6],
      [tk, 3.6],
    ]) {
      const l = new THREE.SpriteMaterial({
          map: this.glow,
          color: n,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        u = new THREE.Sprite(l);
      (u.scale.setScalar(p), this.scene.add(u), this.coreSprites.push(u), this.coreMats.push(l));
    }
  }
  buildSim() {
    this.sim = new SimulationMarees({
      particlesPerGalaxy: zV,
      separation: _g,
      pericentre: LV,
      friction: FV,
      seed: 11,
    });
    const t = this.sim.n;
    ((this.colors = new Float32Array(t * 3)),
      this.geom.dispose(),
      (this.geom = new THREE.BufferGeometry()),
      (this.posAttr = new THREE.BufferAttribute(this.sim.pos, 3)),
      this.posAttr.setUsage(THREE.DynamicDrawUsage),
      (this.colorAttr = new THREE.BufferAttribute(this.colors, 3)),
      this.colorAttr.setUsage(THREE.DynamicDrawUsage),
      this.geom.setAttribute("position", this.posAttr),
      this.geom.setAttribute("color", this.colorAttr),
      (this.geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80)),
      this.points && (this.points.geometry = this.geom),
      (this.prevSep = _g),
      (this.phase = "Approche"),
      (this.time = 0));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((this.time += A),
      (n.dx || n.dy) &&
        ((this.yaw -= n.dx * 0.005), (this.pitchGoal = borne2(this.pitchGoal + n.dy * 0.005, 0.02, 1.5))),
      n.pinch !== 1 && (this.distGoal = borne2(this.distGoal / n.pinch, 14, 130)));
    const p = n.holding ? (n.holdTime > 0.4 ? 4 : 2) : 1;
    this.speedCur += (this.speed * p - this.speedCur) * (1 - Math.exp(-A * 5));
    const l = borne2(A * this.speedCur * 1, -0.5, 0.5);
    Math.abs(l) > 1e-6 && this.sim.advance(l);
    const u = this.sim.core,
      o = (u[0] * 2 + u[6] * 1.6) / 3.6,
      i = (u[1] * 2 + u[7] * 1.6) / 3.6,
      g = (u[2] * 2 + u[8] * 1.6) / 3.6;
    (this.center.lerp(new THREE.Vector3(o, i, g), 1 - Math.exp(-A * 4)),
      (this.pitch += (this.pitchGoal - this.pitch) * (1 - Math.exp(-A * 3))),
      (this.dist += (this.distGoal - this.dist) * (1 - Math.exp(-A * 3))),
      n.holding || (this.yaw += A * 0.02));
    const d = new THREE.Vector3(
      Math.cos(this.pitch) * Math.sin(this.yaw),
      Math.sin(this.pitch),
      Math.cos(this.pitch) * Math.cos(this.yaw),
    );
    (this.camera.position.copy(this.center).addScaledVector(d, this.dist),
      this.camera.lookAt(this.center),
      (this.camera.aspect = t.width / t.height),
      this.camera.updateProjectionMatrix(),
      this.updateColors(),
      (this.posAttr.needsUpdate = true),
      (this.colorAttr.needsUpdate = true));
    const O = this.coreSprites[0],
      I = this.coreSprites[1];
    (O.position.set(u[0], u[1], u[2]),
      I.position.set(u[6], u[7], u[8]),
      (O.visible = I.visible = this.cores));
    const b = 1 + 0.06 * Math.sin(this.time * 3);
    (O.scale.setScalar(3.4 * b), I.scale.setScalar(3.4 * b));
    const H = this.sim.separation(),
      B = H < this.prevSep;
    ((this.prevSep = H),
      H > 6.5
        ? (this.phase = "Approche")
        : H < 3.2
          ? (this.phase = B ? "Périastre" : "Éloignement après le passage")
          : (this.phase = B ? "Rapprochement" : "Séparation"),
      this.renderer.setClearColor(0, 0),
      this.renderer.render(this.scene, this.camera));
  }
  updateColors() {
    const t = this.sim.n,
      A = this.sim.core,
      n = this.sim.pos,
      p = this.sim.owner;
    for (let l = 0; l < t; l++) {
      const u = p[l],
        o = 1 - u,
        i = n[l * 3],
        g = n[l * 3 + 1],
        d = n[l * 3 + 2],
        O = Math.hypot(i - A[u * 6], g - A[u * 6 + 1], d - A[u * 6 + 2]),
        I = Math.hypot(i - A[o * 6], g - A[o * 6 + 1], d - A[o * 6 + 2]),
        b = this.tidal ? _e(borne2((O - I) / 4 + 0.25, 0, 1)) : 0,
        H = u === 0 ? $g : tk,
        B = u === 0 ? tk : $g,
        j = b * 0.8,
        T = this.tidal ? 0.85 + 0.25 * b : 1;
      ((this.colors[l * 3] = (H.r * (1 - j) + B.r * j) * T),
        (this.colors[l * 3 + 1] = (H.g * (1 - j) + B.g * j) * T),
        (this.colors[l * 3 + 2] = (H.b * (1 - j) + B.b * j) * T));
    }
  }
  setOption(t, A) {
    t === "speed"
      ? (this.speed = Number(A))
      : t === "cores"
        ? (this.cores = !!A)
        : t === "tidal" && (this.tidal = !!A);
  }
  getOption(t) {
    if (t === "speed") return this.speed;
    if (t === "cores") return this.cores;
    if (t === "tidal") return this.tidal;
  }
  action(t) {
    t === "restart"
      ? (this.buildSim(), (this.speed = 1), (this.speedCur = 1), this.center.set(0, 0, 0))
      : t === "top"
        ? (this.pitchGoal = 1.5)
        : t === "side" && (this.pitchGoal = 0.08);
  }
  status() {
    const t = this.sim.separation();
    return [
      { label: "Phase", value: this.phase },
      { label: "Temps simulé", value: `${this.sim.t.toFixed(1)} u.s.` },
      { label: "Distance des noyaux", value: `${t.toFixed(2)} (rayon disque ≈ 3,2)` },
      { label: "Matière arrachée", value: `${this.sim.escapedCount(5.5)} particules` },
    ];
  }
  dispose() {
    (this.geom.dispose(), this.pointsMat.dispose());
    for (const t of this.coreMats) t.dispose();
    (this.glow.dispose(), this.scene.clear(), (this.coreSprites = []), (this.coreMats = []));
  }
}
