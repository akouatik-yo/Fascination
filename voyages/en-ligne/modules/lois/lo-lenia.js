/* L'Aquarium des lois minuscules · moteur Lenia (LO.moteurs.lenia), voir CONTRAT.md §3.
   Lenia : automate cellulaire continu de Bert Wang-Chak Chan (« Lenia, Biology of Artificial Life », Complex Systems 28-3, 2019 ;
   « Lenia and Expanded Universe », ALIFE 2020). Conventions reprises de son code Python (github.com/Chakazul/Lenia, MIT) :
     u_k = K_k * A[c0]        convolution par un noyau en anneaux, normalisé (somme 1), rayon R cellules
     A[c1] ← borne(A[c1] + dt · Σ h_k G(u_k) / Σ h_k, 0, 1)        G : cloche de centre mu et de largeur sigma, entre −1 et 1
   La convolution passe par une transformée de Fourier sur la carte graphique (Stockham, base 4 puis 2) : son prix ne dépend pas
   du rayon. Les canaux sont de vrais nombres rangés deux par deux dans des complexes, l'état EST donc l'entrée de la transformée.
   Un champ seul (un canal, un noyau) est plié en deux : lignes paires et impaires font un complexe, le calcul coûte moitié moins.
   Au-delà de quatre canaux, la loi se partage en blocs de quatre qui ne se sentent pas : c'est exact tant qu'aucun noyau ne va d'un bloc à l'autre.
   Un repli direct (somme sur le disque) sert de comparaison et aux cartes sans cible en flottants 32 bits.
   Dépend, à la création seulement, de lo-noyau.js et de ../gl/gl.js. */
(function (LO) {
  'use strict';

  const CORPS = [
    (r) => Math.pow(4 * r * (1 - r), 4),
    (r) => { const q = r * (1 - r); return q <= 0 ? 0 : Math.exp(4 - 1 / q); },
    (r) => (r >= 0.25 && r <= 0.75 ? 1 : 0),
    (r) => (r >= 0.25 && r <= 0.75 ? 1 : r < 0.25 ? 0.5 : 0),
  ];
  function croissance(gn, u, m, s) {
    const d = u - m;
    if (gn === 2) return Math.exp(-d * d / (2 * s * s)) * 2 - 1;
    if (gn === 3) return Math.abs(d) <= s ? 1 : -1;
    const q = Math.max(0, 1 - d * d / (9 * s * s));
    return q * q * q * q * 2 - 1;
  }
  /* le noyau discret, valeurs de somme 1, côté n = 2R+1 (rangé ligne par ligne) */
  function noyauDiscret(p, R) {
    const n = 2 * R + 1, v = new Float64Array(n * n), B = p.b.length, rr = p.r || 1, f = CORPS[(p.kn || 1) - 1];
    let somme = 0;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y) / R / rr; if (d >= 1) continue;
      const q = B * d, k = f(q % 1) * p.b[Math.min(B - 1, Math.floor(q))];
      v[(y + R) * n + x + R] = k; somme += k;
    }
    if (somme > 0) for (let i = 0; i < v.length; i++) v[i] /= somme;
    return { n, valeurs: v };
  }

  /* ── transformée de Fourier en JS (doubles) : sert une fois par loi, pour le spectre des noyaux ── */
  function fft1(re, im, off, pas, n, cos, sin) {
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
      if (i < j) { const a = off + i * pas, c = off + j * pas; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; }
    }
    for (let L = 2; L <= n; L <<= 1) {
      const d = L >> 1, k = n / L;
      for (let i = 0; i < n; i += L) for (let j = 0; j < d; j++) {
        const a = off + (i + j) * pas, c = a + d * pas, wr = cos[j * k], wi = sin[j * k];
        const xr = re[c] * wr - im[c] * wi, xi = re[c] * wi + im[c] * wr;
        re[c] = re[a] - xr; im[c] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  function tables(n) { const c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = -Math.sin(2 * Math.PI * i / n); } return [c, s]; }
  function fft2(re, im, l, h) {
    let [c, s] = tables(l); for (let y = 0; y < h; y++) fft1(re, im, y * l, 1, l, c, s);
    [c, s] = tables(h); for (let x = 0; x < l; x++) fft1(re, im, x, l, h, c, s);
  }

  /* ── nuanceurs ── */
  const T = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vUv; out vec4 o;
`;
  const FS_FFT = (base) => T + `
uniform sampler2D uS, uW; uniform int uN, uNs, uAxe; uniform float uSens;
vec4 mu(vec2 w, vec4 z){ return vec4(w.x*z.x - w.y*z.y, w.x*z.y + w.y*z.x, w.x*z.z - w.y*z.w, w.x*z.w + w.y*z.z); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  int i = uAxe == 0 ? p.x : p.y, L = uNs * ${base}, m = i & (L - 1), j = (i / L) * uNs + (m & (uNs - 1)), q = uN / ${base};
  ivec2 a = uAxe == 0 ? ivec2(j, p.y) : ivec2(p.x, j), d = uAxe == 0 ? ivec2(q, 0) : ivec2(0, q);
  vec4 w = texelFetch(uW, ivec2(m * (1024 / L), 0), 0); w.yw *= uSens;
  ${base === 4
    ? 'vec2 w3 = vec2(w.x*w.z - w.y*w.w, w.x*w.w + w.y*w.z);\n  o = texelFetch(uS, a, 0) + mu(w.xy, texelFetch(uS, a + d, 0)) + mu(w.zw, texelFetch(uS, a + 2*d, 0)) + mu(w3, texelFetch(uS, a + 3*d, 0));'
    : 'o = texelFetch(uS, a, 0) + mu(w.xy, texelFetch(uS, a + d, 0));'}
}`;
  // quatre noyaux d'un coup : Z = K0·Â + i·K1·Â', K2·Â'' + i·K3·Â''' ; les canaux sont démêlés par la symétrie des spectres de champs réels
  const FS_PRODUIT = T + `
uniform sampler2D uS, uK; uniform ivec2 uT; uniform vec4 uC;
vec2 canal(float c, vec4 p, vec4 n){
  vec2 a = c < 1.5 ? p.xy : p.zw, b = c < 1.5 ? n.xy : n.zw; b.y = -b.y;
  if (c < .5 || (c > 1.5 && c < 2.5)) return .5 * (a + b);
  vec2 d = .5 * (a - b); return vec2(d.y, -d.x);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), q = ivec2((uT.x - p.x) & (uT.x - 1), (uT.y - p.y) & (uT.y - 1));
  vec4 a = texelFetch(uS, p, 0), b = texelFetch(uS, q, 0), k = texelFetch(uK, p, 0);
  vec2 u0 = canal(uC.x, a, b) * k.x, u1 = canal(uC.y, a, b) * k.y, u2 = canal(uC.z, a, b) * k.z, u3 = canal(uC.w, a, b) * k.w;
  o = vec4(u0.x - u1.y, u0.y + u1.x, u2.x - u3.y, u2.y + u3.x);
}`;
  // champ seul plié : Z = A(lignes paires) + i·A(lignes impaires)
  const FS_PLIE = T + `
uniform sampler2D uS;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(uS, ivec2(p.x, 2*p.y), 0).x, texelFetch(uS, ivec2(p.x, 2*p.y + 1), 0).x, 0., 0.); }`;
  const FS_PRODUIT_PLIE = T + `
uniform sampler2D uS, uK, uW; uniform ivec2 uT;   // uT : l, h entiers
vec2 mc(vec2 a, vec2 b){ return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); int M = uT.y >> 1; ivec2 q = ivec2((uT.x - p.x) & (uT.x - 1), (M - p.y) & (M - 1));
  vec2 a = texelFetch(uS, p, 0).xy, b = texelFetch(uS, q, 0).xy; b.y = -b.y;
  vec2 pair = .5*(a + b), d = .5*(a - b), w = texelFetch(uW, ivec2(p.y*(1024/uT.y), 0), 0).xy, imp = mc(vec2(w.x, -w.y), vec2(d.y, -d.x));
  vec2 u0 = (pair + imp)*texelFetch(uK, p, 0).x, u1 = (pair - imp)*texelFetch(uK, p + ivec2(0, M), 0).x;
  vec2 e = u0 + u1, i = mc(w, u0 - u1);
  o = vec4(e.x - i.y, e.y + i.x, 0., 0.);
}`;
  // repli et comparaison : la somme directe sur le disque (uO : décalages, uK : poids de quatre noyaux)
  const FS_DIRECT = T + `
uniform sampler2D uS, uO, uK; uniform ivec2 uT; uniform vec4 uC; uniform int uNb;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy) + uT; vec4 s = vec4(0.); ivec4 c = ivec4(uC + .5);
  for (int i = 0; i < uNb; i++){
    ivec2 e = ivec2(i & 1023, i >> 10); vec2 d = texelFetch(uO, e, 0).xy;
    vec4 a = texelFetch(uS, (p + ivec2(floor(d + .5))) & (uT - 1), 0);
    s += texelFetch(uK, e, 0) * vec4(a[c.x], a[c.y], a[c.z], a[c.w]);
  }
  o = s;
}`;
  const suite = (n) => [...Array(n).keys()];
  const FS_CROIT = (n, plie) => T + `
uniform sampler2D uS, ${suite(n).map((i) => 'uU' + i).join(', ')};
uniform vec4 uM[${n}], uG[${n}], uH[${n * 4}]; uniform float uDt; uniform int uGn, uMarge; uniform ivec2 uT;
vec4 G(vec4 u, vec4 m, vec4 s){
  vec4 d = u - m;
  if (uGn == 2) return exp(-d*d / (2.*s*s)) * 2. - 1.;
  if (uGn == 3) return 1. - 2. * step(s, abs(d));
  vec4 q = max(vec4(0.), 1. - d*d / (9.*s*s)); q *= q; return q*q*2. - 1.;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 g, D = vec4(0.);
  ${suite(n).map((i) => `g = G(${plie ? 'vec4((p.y & 1) == 0 ? texelFetch(uU0, ivec2(p.x, p.y >> 1), 0).x : texelFetch(uU0, ivec2(p.x, p.y >> 1), 0).y, 0., 0., 0.)' : `texelFetch(uU${i}, p, 0)`}, uM[${i}], uG[${i}]); D += uH[${i * 4}]*g.x + uH[${i * 4 + 1}]*g.y + uH[${i * 4 + 2}]*g.z + uH[${i * 4 + 3}]*g.w;`).join('\n  ')}
  o = clamp(texelFetch(uS, p, 0) + uDt * D, 0., 1.);
  if (uMarge > 0 && (p.x < uMarge || p.y < uMarge || p.x >= uT.x - uMarge || p.y >= uT.y - uMarge)) o = vec4(0.);
}`;
  const FS_PINCEAU = T + `
uniform sampler2D uS; uniform vec2 uT; uniform vec4 uP, uMasque; uniform vec2 uQ;   // uP : x, y, rayon, dureté ; uQ : valeur, mode (0 ajoute, 1 efface)
void main(){
  vec4 a = texelFetch(uS, ivec2(gl_FragCoord.xy), 0);
  vec2 d = gl_FragCoord.xy - uP.xy; d -= uT * floor(d / uT + .5);
  float k = 1. - smoothstep(uP.z * uP.w, uP.z, length(d));
  o = uQ.y > .5 ? a * (1. - k * uQ.x * uMasque) : clamp(a + k * uQ.x * uMasque, 0., 1.);
}`;

  /* ── ce qui se partage entre moteurs d'un même contexte : programmes, tampons de travail, table des angles ── */
  const partages = new WeakMap();
  function partage(gl) {
    let S = partages.get(gl);
    if (S && gl.isProgram(S.P.f4.p)) return S;
    const C = LO.noyau.vgl(gl);
    const w = new Float32Array(1024 * 4);
    for (let i = 0; i < 1024; i++) { const a = 2 * Math.PI * i / 1024; w.set([Math.cos(a), Math.sin(a), Math.cos(2 * a), Math.sin(2 * a)], i * 4); }
    S = { C, tampons: new Map(), croit: {}, tenant: {},
      P: { f4: C.programme(null, FS_FFT(4), 'fourier 4'), f2: C.programme(null, FS_FFT(2), 'fourier 2'), produit: C.programme(null, FS_PRODUIT, 'produit'), plie: C.programme(null, FS_PLIE, 'plie'), produitPlie: C.programme(null, FS_PRODUIT_PLIE, 'produit plié'), direct: C.programme(null, FS_DIRECT, 'direct'), pinceau: C.programme(null, FS_PINCEAU, 'pinceau') },
      W: C.texture(1024, 1, { format: 'rgba32f', filtre: 'proche', donnees: w }) };
    S.tampon = (l, h, f, i) => { const c = [l, h, f, i].join(); let t = S.tampons.get(c); if (!t) S.tampons.set(c, t = C.cible(l, h, { format: f, filtre: 'proche' })); return t; };
    S.progCroit = (n, plie) => { const c = n + (plie ? 'p' : ''); return S.croit[c] || (S.croit[c] = C.programme(null, FS_CROIT(n, plie), 'croissance ' + c)); };
    partages.set(gl, S);
    return S;
  }

  const po2 = (n, d) => 1 << Math.max(5, Math.min(10, Math.round(Math.log2(n || d))));
  const bases = (n) => { const r = []; while (n >= 4) { r.push(4); n /= 4; } if (n === 2) r.push(2); return r; };
  const copieLois = (L) => ({ R: L.R, dt: L.dt, gn: L.gn, bord: L.bord, canaux: L.canaux, noms: L.noms ? L.noms.slice() : undefined,
    noyaux: L.noyaux.map((k) => ({ b: k.b.slice(), m: k.m, s: k.s, h: k.h == null ? 1 : k.h, r: k.r == null ? 1 : k.r, c: (k.c || [0, 0]).slice(), kn: k.kn || 1 })) });
  /* ce que le moteur compile pour un monde à une couche (mêmes textes), pour le préparer sans attendre */
  LO.programmesLenia = () => [FS_FFT(4), FS_FFT(2), FS_PRODUIT, FS_PLIE, FS_PRODUIT_PLIE, FS_DIRECT, FS_PINCEAU, FS_CROIT(1, false), FS_CROIT(1, true)].map((f) => [null, f, 'lenia']);
  const ORBIUM = { R: 13, dt: 0.1, gn: 1, bord: 'tore', canaux: 1, noyaux: [{ b: [1], m: 0.15, s: 0.015, c: [0, 0] }] };

  /* un bloc : quatre canaux au plus. `rang` lui réserve ses tampons de potentiels parmi les blocs d'un même moteur */
  function creerBloc(gl, options, rang) {
    options = options || {}; rang = rang || 0;
    let S = partage(gl), C = S.C;
    let l = po2(options.l, 256), h = po2(options.h, 256);
    let lois = copieLois(Object.assign({}, ORBIUM, options.lois || {}));
    for (const c of ['mu', 'sigma', 'R', 'dt', 'bord']) if (options[c] != null) poserCle(c, options[c]);
    let mode = options.mode || (C.caps.cible32 ? 'fourier' : 'direct');
    let E = null, spectres = [], directs = null, valeurs = null, sale = true, generation = 0, revision = 0, frais = true;
    const cible = (n) => (n <= 1 ? 'r32f' : n <= 2 ? 'rg32f' : 'rgba32f');

    function vider(c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.disable(gl.SCISSOR_TEST); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    function allouer() { if (E) C.liberer(E); E = C.double(l, h, { format: cible(lois.canaux), filtre: 'proche' }); vider(E.lire); vider(E.ecrire); }
    function libererLoi() { spectres.forEach((t) => C.liberer(t)); spectres = []; if (directs) { C.liberer(directs.o); directs.k.forEach((t) => C.liberer(t)); directs = null; } }

    /* spectres des noyaux (réels, le noyau étant symétrique) : quatre par texture, deux par transformée */
    function preparer() {
      sale = false;
      const N = lois.noyaux, n = l * h, groupes = Math.ceil(N.length / 4);
      valeurs = N.map((k) => noyauDiscret(k, lois.R));
      libererLoi();
      if (mode === 'direct') {
        const c = 2 * lois.R + 1, liste = [];
        for (let i = 0; i < c * c; i++) if (valeurs.some((v) => v.valeurs[i])) liste.push(i);
        const H = Math.max(1, Math.ceil(liste.length / 1024)), o = new Float32Array(1024 * H * 4), ks = [];
        liste.forEach((i, j) => { o[j * 4] = i % c - lois.R; o[j * 4 + 1] = Math.floor(i / c) - lois.R; });
        for (let q = 0; q < groupes; q++) {
          const k = new Float32Array(1024 * H * 4);
          for (let p = 0; p < 4 && q * 4 + p < N.length; p++) liste.forEach((i, j) => { k[j * 4 + p] = valeurs[q * 4 + p].valeurs[i]; });
          ks.push(C.texture(1024, H, { format: 'rgba32f', filtre: 'proche', donnees: k }));
        }
        directs = { o: C.texture(1024, H, { format: 'rgba32f', filtre: 'proche', donnees: o }), k: ks, nb: liste.length };
        return;
      }
      for (let q = 0; q < groupes; q++) {
        const t = new Float32Array(n * 4);
        for (let p = 0; p < 4 && q * 4 + p < N.length; p += 2) {
          const re = new Float64Array(n), im = new Float64Array(n);
          [re, im].forEach((d, e) => {
            const v = valeurs[q * 4 + p + e]; if (!v) return;
            for (let y = 0; y < v.n; y++) for (let x = 0; x < v.n; x++) { const w = v.valeurs[y * v.n + x]; if (w) d[mod(y - lois.R, h) * l + mod(x - lois.R, l)] += w; }
          });
          fft2(re, im, l, h);
          for (let i = 0; i < n; i++) { t[i * 4 + p] = re[i] / n; t[i * 4 + p + 1] = im[i] / n; }
        }
        spectres.push(C.texture(l, h, { format: 'rgba32f', filtre: 'proche', donnees: t }));
      }
    }

    /* transformée complète d'une texture dans une paire de tampons ; rend celui qui porte le résultat */
    const plie = () => mode === 'fourier' && lois.canaux === 1 && lois.noyaux.length === 1 && h >= 64;
    function fourier(src, fmt, sens, base, hh) {
      hh = hh || h;
      const a = S.tampon(l, hh, fmt, base), b = S.tampon(l, hh, fmt, base + 1);
      let lu = src, ecrit = src === a ? b : a;
      for (const axe of [0, 1]) {
        const N = axe ? hh : l; let Ns = 1;
        for (const r of bases(N)) {
          C.passe(r === 4 ? S.P.f4 : S.P.f2, ecrit, { uS: lu, uW: S.W, uN: N, uNs: Ns, uAxe: axe, uSens: sens });
          lu = ecrit; ecrit = lu === a ? b : a; Ns *= r;
        }
      }
      return lu;
    }
    /* potentiels de tous les noyaux, quatre par texture */
    function potentiels() {
      if (sale) preparer();
      const N = lois.noyaux, U = [];
      S.tenant[rang] = null;
      const B = 10 + rang * 40;
      if (plie()) {
        const a = S.tampon(l, h / 2, 'rg32f', 0), z = S.tampon(l, h / 2, 'rg32f', B);
        C.passe(S.P.plie, a, { uS: E.lire });
        C.passe(S.P.produitPlie, z, { uS: fourier(a, 'rg32f', -1, 0, h / 2), uK: spectres[0], uW: S.W, uT: [l, h] });
        U.push(fourier(z, 'rg32f', 1, B, h / 2)); U.plie = true;
        return U;
      }
      const F = mode === 'fourier' ? fourier(E.lire, lois.canaux <= 2 ? 'rg32f' : 'rgba32f', -1, 0) : null;
      for (let q = 0; q * 4 < N.length; q++) {
        const c = [0, 1, 2, 3].map((e) => (N[q * 4 + e] ? N[q * 4 + e].c[0] : 0)), fmt = N.length - q * 4 <= 2 ? 'rg32f' : 'rgba32f';
        // une paire de tampons par groupe : tous les potentiels restent lisibles ensemble
        const z = S.tampon(l, h, fmt, B + q * 2);
        if (F) { C.passe(S.P.produit, z, { uS: F, uK: spectres[q], uT: [l, h], uC: c }); U.push(fourier(z, fmt, 1, B + q * 2)); }
        else { C.passe(S.P.direct, z, { uS: E.lire, uO: directs.o, uK: directs.k[q], uT: [l, h], uC: c, uNb: directs.nb }); U.push(z); }
      }
      return U;
    }
    const marge = () => (lois.bord === 'mort' ? Math.ceil(lois.R / 2) : 0);
    function pas(n) {
      n = n == null ? 1 : n;
      const k = Math.ceil(lois.noyaux.length / 4), M = new Float32Array(k * 4).fill(9), G = new Float32Array(k * 4).fill(1), H = new Float32Array(k * 16), somme = [0, 0, 0, 0];
      lois.noyaux.forEach((q) => { somme[q.c[1]] += q.h; });
      lois.noyaux.forEach((q, i) => { M[i] = q.m; G[i] = q.s; H[i * 4 + q.c[1]] = q.h / (somme[q.c[1]] || 1); });
      for (let i = 0; i < n; i++) {
        const U = potentiels(), u = { uS: E.lire, uM: M, uG: G, uH: H, uDt: lois.dt, uGn: lois.gn, uMarge: marge(), uT: [l, h] };
        U.forEach((t, j) => { u['uU' + j] = t; });
        C.passe(S.progCroit(k, U.plie), E, u);
        generation++; revision++;
        frais = false;
        if (i === n - 1) S.tenant[rang] = { E, generation, U };
      }
    }

    /* ── lecture, écriture (canal par canal ; sans canal : le premier) ── */
    function lireBrut(x, y, lx, hy, c) {
      const v = new Float32Array(lx * hy * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, (c || E.lire).f); gl.readPixels(x, y, lx, hy, gl.RGBA, gl.FLOAT, v); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return v;
    }
    function lire(x, y, lx, hy, canal) {
      x = x || 0; y = y || 0; lx = lx == null ? l : lx; hy = hy == null ? h : hy; canal = canal || 0;
      const v = lireBrut(x, y, lx, hy), r = new Float32Array(lx * hy);
      for (let i = 0; i < r.length; i++) r[i] = v[i * 4 + canal];
      return r;
    }
    function ecrireBrut(x, y, lx, hy, v4) {
      const comp = lois.canaux <= 1 ? 1 : lois.canaux <= 2 ? 2 : 4;
      let d = v4;
      if (comp < 4) { d = new Float32Array(lx * hy * comp); for (let i = 0; i < lx * hy; i++) for (let c = 0; c < comp; c++) d[i * comp + c] = v4[i * 4 + c]; }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      revision++; S.tenant[rang] = null; frais = true;
      // l'image précédente reçoit la même matière : l'activité affichée ne ment pas après une écriture
      for (const c of [E.lire, E.ecrire]) { gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, lx, hy, comp === 1 ? gl.RED : comp === 2 ? gl.RG : gl.RGBA, gl.FLOAT, d); }
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    function ecrire(x, y, lx, hy, v, canal) {
      canal = canal || 0;
      const b = lois.canaux > 1 ? lireBrut(x, y, lx, hy) : new Float32Array(lx * hy * 4);
      for (let i = 0; i < lx * hy; i++) b[i * 4 + canal] = v[i];
      ecrireBrut(x, y, lx, hy, b);
    }
    function mod(a, n) { return ((a % n) + n) % n; }
    /* rectangle qui peut franchir le bord du tore : f(x, y, l, h, dx, dy) par morceau */
    function morceaux(x, y, lx, hy, f) {
      for (let dy = 0; dy < hy;) {
        const yy = mod(y + dy, h), H = Math.min(hy - dy, h - yy);
        for (let dx = 0; dx < lx;) { const xx = mod(x + dx, l), L = Math.min(lx - dx, l - xx); f(xx, yy, L, H, dx, dy); dx += L; }
        dy += H;
      }
    }
    function lireTore(x, y, lx, hy, canal) {
      const r = new Float32Array(lx * hy);
      morceaux(x, y, lx, hy, (xx, yy, L, H, dx, dy) => { const v = lire(xx, yy, L, H, canal); for (let j = 0; j < H; j++) r.set(v.subarray(j * L, j * L + L), (dy + j) * lx + dx); });
      return r;
    }
    /* pose un fragment centré en (cx, cy) ; mode 'max' (défaut), 'remplace' ou 'ajoute' */
    function poser(cx, cy, lx, hy, v, o) {
      o = o || {};
      const c = o.canal || 0;
      morceaux(Math.round(cx - lx / 2), Math.round(cy - hy / 2), lx, hy, (xx, yy, L, H, dx, dy) => {
        const a = o.mode === 'remplace' ? new Float32Array(L * H) : lire(xx, yy, L, H, c);
        for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const s = v[(dy + j) * lx + dx + i], k = j * L + i; a[k] = o.mode === 'ajoute' ? Math.min(1, a[k] + s) : Math.max(a[k], s); }
        ecrire(xx, yy, L, H, a, c);
      });
    }
    function peindre(x, y, rayon, valeur, o) {
      o = o || {}; const m = [0, 0, 0, 0]; if (o.canal == null || o.canal < 0) m.fill(1); else m[o.canal] = 1;
      C.passe(S.P.pinceau, E, { uS: E.lire, uT: [l, h], uP: [x, y, rayon, o.durete == null ? 0.2 : o.durete], uQ: [valeur, o.gomme ? 1 : 0], uMasque: m });
      revision++; S.tenant[rang] = null; frais = true;
    }

    /* ── lois ── */
    function poserCle(cle, v) {
      const p = cle.split('.'), nom = p[0], k = lois.noyaux[+p[1] || 0];
      if (!k) return false;
      if (nom === 'mu') k.m = +v; else if (nom === 'sigma') k.s = +v;
      else if (nom === 'R') lois.R = Math.max(2, Math.min(Math.min(l, h) / 2 - 1, Math.round(+v)));
      else if (nom === 'dt') lois.dt = +v; else if (nom === 'gn') lois.gn = +v; else if (nom === 'bord') lois.bord = v === 'mort' ? 'mort' : 'tore';
      else if (nom === 'b') k.b = (Array.isArray(v) ? v : String(v).split(',')).map(Number);
      else return false;
      return true;
    }
    function regler(cle, v) { if (!poserCle(cle, v)) return false; if (/^(R$|b)/.test(cle) && !/^bord/.test(cle)) sale = true; return true; }
    const signature = () => JSON.stringify([lois.R, lois.noyaux.map((k) => [k.b, k.r, k.c[0], k.kn])]);
    function changerLois(L) { const nc = lois.canaux, avant = signature(); lois = copieLois(Object.assign({}, ORBIUM, L)); if (signature() !== avant) sale = true; return nc !== lois.canaux; }
    function reglages() {
      const r = [];
      r.push({ cle: 'R', nom: 'Portée du regard', type: 'curseur', min: 5, max: 48, pas: 1, valeur: lois.R, unite: 'cellules', groupe: 'loi' });
      r.push({ cle: 'dt', nom: 'Pas de temps', type: 'curseur', min: 0.02, max: 1, pas: 0.01, valeur: lois.dt, unite: '', groupe: 'loi' });
      r.push({ cle: 'bord', nom: 'Bords', type: 'choix', options: [{ id: 'tore', nom: 'Sans bord' }, { id: 'mort', nom: 'Parois' }], valeur: lois.bord, groupe: 'avance' });
      return r;
    }
    const cloche = (i) => { const k = lois.noyaux[i], gn = lois.gn, m = k.m, s = k.s; return (u) => croissance(gn, u, m, s); };
    const flottants = (v) => ({ n: v.n, valeurs: Float32Array.from(v.valeurs) });
    function loi() {
      if (sale || !valeurs) preparer();
      const k = lois.noyaux[0];
      return { type: 'lenia', R: lois.R, dt: lois.dt, noyau: flottants(valeurs[0]), mu: k.m, sigma: k.s, g: cloche(0), canaux: lois.canaux,
        noyaux: lois.noyaux.map((q, i) => ({ nom: lois.noms && lois.noms[i], noyau: flottants(valeurs[i]), anneaux: q.b, mu: q.m, sigma: q.s, h: q.h, de: q.c[0], vers: q.c[1], g: cloche(i) })) };
    }
    /* la vérité d'une cellule : tout est recalculé ici, en double, depuis les valeurs lues dans l'état */
    function verite(x, y, canal) {
      canal = canal || 0; x = mod(Math.floor(x), l); y = mod(Math.floor(y), h);
      if (sale || !valeurs) preparer();
      const n = 2 * lois.R + 1, champs = {}, detail = [], val = lire(x, y, 1, 1, canal)[0];
      let D = 0, H = 0;
      lois.noyaux.forEach((k, i) => {
        if (k.c[1] !== canal) return;
        const a = champs[k.c[0]] || (champs[k.c[0]] = lireTore(x - lois.R, y - lois.R, n, n, k.c[0])), c = new Float32Array(n * n), w = valeurs[i].valeurs; let u = 0;
        for (let j = 0; j < c.length; j++) { const p = w[j] * a[j]; c[j] = p; u += p; }
        const g = croissance(lois.gn, u, k.m, k.s); D += k.h * g; H += k.h; detail.push({ u, g, h: k.h, de: k.c[0], contrib: { n, valeurs: c } });
      });
      const mg = marge(), dedans = !mg || (x >= mg && y >= mg && x < l - mg && y < h - mg), p = detail[0] || { u: 0, contrib: { n, valeurs: new Float32Array(n * n) } };
      return { x, y, canal, generation, valeur: val, prochain: dedans ? Math.min(1, Math.max(0, val + lois.dt * (H ? D / H : 0))) : 0, u: p.u, g: H ? D / H : 0, dt: lois.dt, contrib: p.contrib, detail };
    }

    /* ── instantanés ; données canal par canal, l'un après l'autre ── */
    function donnees() {
      const v = lireBrut(0, 0, l, h), n = l * h, nc = lois.canaux, d = new Float32Array(n * nc);
      for (let c = 0; c < nc; c++) for (let i = 0; i < n; i++) d[c * n + i] = v[i * 4 + c];
      return d;
    }
    /* la même lecture sans arrêter la page : la carte copie l'état dans un tampon, repris quand elle a fini.
       Rend une fonction à interroger : null tant que ce n'est pas prêt (false si le contexte est perdu). */
    function demander() {
      const n = l * h, nc = lois.canaux, tampon = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * 16, gl.STREAM_READ);
      gl.bindFramebuffer(gl.FRAMEBUFFER, E.lire.f); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const fin = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      const tete = { type: 'lenia', l, h, generation, lois: copieLois(lois) };
      return () => {
        if (gl.isContextLost()) return false;
        if (gl.clientWaitSync(fin, 0, 0) === gl.TIMEOUT_EXPIRED) return null;
        const v = new Float32Array(n * 4), d = new Float32Array(n * nc);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, v); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteSync(fin); gl.deleteBuffer(tampon);
        for (let c = 0; c < nc; c++) for (let i = 0; i < n; i++) d[c * n + i] = v[i * 4 + c];
        return Object.assign(tete, { donnees: d });
      };
    }
    function remettre(i, d) {
      const taille = i.l !== l || i.h !== h;
      if (taille) { l = i.l; h = i.h; sale = true; }
      const canaux = changerLois(i.lois || lois);
      if (taille || canaux) allouer();
      const n = l * h, v = new Float32Array(n * 4);
      for (let c = 0; c < lois.canaux; c++) for (let k = 0; k < n; k++) v[k * 4 + c] = d[c * n + k];
      ecrireBrut(0, 0, l, h, v); generation = i.generation || 0; S.tenant[rang] = null;
    }

    allouer();
    return {
      type: 'lenia',
      get revision() { return revision; },   // change à chaque pas et à chaque écriture
      get frais() { return frais; },         // écrit depuis le dernier pas : l'état d'avant ne dit plus rien
      get l() { return l; }, get h() { return h; }, get generation() { return generation; }, get dt() { return lois.dt; }, get canaux() { return lois.canaux; }, get R() { return lois.R; },
      get lois() { return copieLois(lois); }, get mode() { return mode; }, get precision() { return E.format; },
      pas, lire, ecrire, lireTore, poser, peindre, regler, reglages, loi, verite,
      /* change toute la loi d'un coup (canaux compris) ; la matière reste si le nombre de canaux ne change pas */
      changer(L) { if (changerLois(L)) allouer(); },
      vider() { vider(E.lire); vider(E.ecrire); generation = 0; revision++; S.tenant[rang] = null; frais = true; },
      instantane() { return { type: 'lenia', l, h, generation, lois: copieLois(lois), donnees: donnees() }; },
      demander,
      revenir(i) { remettre(i, i.donnees); },
      etat() { return { type: 'lenia', l, h, generation, lois: copieLois(lois), donnees: LO.noyau.coder(donnees()) }; },
      restaurer(e) { remettre(e, LO.noyau.decoder(e.donnees)); },
      texture() { return { tex: E.lire.t, echelle: 1 }; },
      /* l'état d'avant, pour montrer ce qui naît et ce qui se défait (dessin seulement) */
      precedente() { return { tex: E.ecrire.t, echelle: 1 }; },
      /* les potentiels qui ont produit l'état courant (quatre noyaux par texture), pour le dessin : gratuits juste après `pas`,
         recalculés si un autre moteur du même contexte est passé entre-temps ; à lire tout de suite */
      voisinage() { const d = S.tenant[rang]; return d && d.E === E && d.generation === generation ? d.U : potentiels(); },
      potentiel(i) { i = i || 0; const U = potentiels(), t = U[i >> 2], r = new Float32Array(l * h), v = lireBrut(0, 0, l, U.plie ? h / 2 : h, t);
        if (U.plie) { for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) r[y * l + x] = v[((y >> 1) * l + x) * 4 + (y & 1)]; return r; }
        for (let k = 0; k < r.length; k++) r[k] = v[k * 4 + (i & 3)]; return r; },
      masse(canal) { const d = donnees(), n = l * h, a = canal == null ? 0 : canal * n, b = canal == null ? d.length : a + n; let s = 0; for (let i = a; i < b; i++) s += d[i]; return s; },
      modeCalcul(v) { mode = v; sale = true; },
      /* après une perte de contexte : tout recréer, vide ; le banc remet son instantané */
      renaitre() { S = partage(gl); C = S.C; E = null; spectres = []; directs = null; sale = true; allouer(); revision++; },
      detruire() { if (E) C.liberer(E); libererLoi(); E = null; },
    };
  }

  /* le moteur du contrat : un bloc, ou plusieurs quand la loi compte plus de quatre canaux */
  function creer(gl, options) {
    options = options || {};
    let B = [], ordre = [];            // ordre[i] : [bloc, rang dans le bloc] du noyau i
    function partager(L) {
      L = copieLois(Object.assign({}, ORBIUM, L)); const nb = Math.ceil(L.canaux / 4), P = []; ordre = [];
      for (let b = 0; b < nb; b++) P.push(Object.assign({}, L, { canaux: Math.min(4, L.canaux - b * 4), noyaux: [], noms: undefined }));
      L.noyaux.forEach((k) => {
        const b = k.c[0] >> 2; if (b !== k.c[1] >> 2) throw new Error('au-delà de quatre canaux, un noyau ne peut pas aller d’un bloc de quatre à un autre');
        ordre.push([b, P[b].noyaux.length]); P[b].noyaux.push(Object.assign({}, k, { c: [k.c[0] & 3, k.c[1] & 3] }));
      });
      noms = L.noms; return P;
    }
    let noms = null, tours = 0, encours = 0, revu = 0;   // encours : blocs déjà avancés d'une génération que les autres n'ont pas encore faite
    const T0 = { l: options.l, h: options.h, mode: options.mode };
    partager(options.lois || {}).forEach((L, b) => B.push(creerBloc(gl, Object.assign({}, T0, { lois: L }), b)));
    for (const c of ['mu', 'sigma', 'R', 'dt', 'bord']) if (options[c] != null) regler(c, options[c]);
    /* une génération peut s'étaler sur plusieurs images, un bloc à la fois. Tant qu'elle n'est pas finie elle n'existe pas :
       generation et revision restent celles d'avant, et toute lecture ou écriture la termine d'abord. */
    function avancerBloc() { if (!encours) revu = somme(); B[encours++].pas(1); if (encours >= B.length) { encours = 0; return true; } return false; }
    function achever() { while (encours) avancerBloc(); }
    const somme = () => B.reduce((s, b) => s + b.revision, tours);
    const nc = () => B.reduce((s, b) => s + b.canaux, 0), dans = (c) => { achever(); return B[(c || 0) >> 2] || B[0]; };
    function lois() {
      const L = B.map((b) => b.lois), r = Object.assign({}, L[0], { canaux: nc(), noms: noms ? noms.slice() : undefined });
      r.noyaux = ordre.map(([b, i]) => { const k = L[b].noyaux[i]; return Object.assign({}, k, { c: [k.c[0] + b * 4, k.c[1] + b * 4] }); });
      return r;
    }
    function ajuster(L, l, h) {
      achever(); tours += 1e6;
      const P = partager(L); let neuf = false;
      while (B.length > P.length) B.pop().detruire();
      P.forEach((q, b) => { if (B[b]) B[b].changer(q); else { neuf = true; B.push(creerBloc(gl, { l: l || B[0].l, h: h || B[0].h, mode: B[0].mode, lois: q }, b)); } });
      return neuf;
    }
    function regler(cle, v) {
      achever(); const p = cle.split('.');
      if (!/^(mu|sigma|b)$/.test(p[0])) return B.map((b) => b.regler(cle, v)).every(Boolean);
      const o = ordre[+p[1] || 0]; return o ? B[o[0]].regler(p[0] + '.' + o[1], v) : false;
    }
    function reglages() {
      const L = lois(), r = [], N = L.noyaux;
      // au-delà de six noyaux, la loi se lit sous le couvercle mais ne se règle plus curseur par curseur
      if (N.length <= 6) N.forEach((k, i) => {
        const s = i ? '.' + i : '', nom = N.length > 1 ? ' · ' + ((noms && noms[i]) || 'loi ' + (i + 1)) : '';
        r.push({ cle: 'mu' + s, nom: 'Foule idéale' + nom, type: 'curseur', min: 0.02, max: 0.5, pas: 0.001, valeur: k.m, unite: '', groupe: 'loi' });
        r.push({ cle: 'sigma' + s, nom: 'Tolérance' + nom, type: 'curseur', min: 0.002, max: 0.12, pas: 0.0002, valeur: k.s, unite: '', groupe: 'loi' });
      });
      return r.concat(B[0].reglages().filter((q) => !/^(mu|sigma)/.test(q.cle)));
    }
    function reunir() { achever(); const D = B.map((b) => b.instantane().donnees); if (D.length === 1) return D[0]; const d = new Float32Array(D.reduce((s, q) => s + q.length, 0)); let o = 0; D.forEach((q) => { d.set(q, o); o += q.length; }); return d; }
    function remettre(i, d) {
      ajuster(i.lois || lois(), i.l, i.h); const n = i.l * i.h; let o = 0;
      B.forEach((b) => { const q = b.canaux * n; b.revenir({ l: i.l, h: i.h, generation: i.generation || 0, lois: b.lois, donnees: d.subarray(o, o + q) }); o += q; });
    }
    const m = {
      type: 'lenia',
      get revision() { return encours ? revu : somme(); },   // change à chaque pas et à chaque écriture
      get frais() { return B.some((b) => b.frais); },                     // écrit depuis le dernier pas : l'état d'avant ne dit plus rien
      get l() { return B[0].l; }, get h() { return B[0].h; }, get generation() { return B[B.length - 1].generation; }, get dt() { return B[0].dt; }, get canaux() { return nc(); }, get R() { return B[0].R; },
      get lois() { return lois(); }, get mode() { return B[0].mode; }, get precision() { return B[0].precision; },
      pas(n) { achever(); B.forEach((b) => b.pas(n)); },
      get blocs() { return B.length; }, avancerBloc, achever,
      lire: (x, y, l, h, c) => dans(c).lire(x, y, l, h, (c || 0) & 3), ecrire: (x, y, l, h, v, c) => dans(c).ecrire(x, y, l, h, v, (c || 0) & 3),
      lireTore: (x, y, l, h, c) => dans(c).lireTore(x, y, l, h, (c || 0) & 3), poser: (x, y, l, h, v, o) => dans(o && o.canal).poser(x, y, l, h, v, Object.assign({}, o, { canal: ((o && o.canal) || 0) & 3 })),
      peindre(x, y, r, v, o) { achever(); o = o || {}; if (o.canal == null || o.canal < 0) B.forEach((b) => b.peindre(x, y, r, v, o)); else dans(o.canal).peindre(x, y, r, v, Object.assign({}, o, { canal: o.canal & 3 })); },
      regler, reglages,
      loi() { const q = B.map((b) => b.loi()); return Object.assign({}, q[0], { canaux: nc(), noyaux: ordre.map(([b, i], j) => { const k = q[b].noyaux[i]; return Object.assign({}, k, { nom: noms && noms[j], de: k.de + b * 4, vers: k.vers + b * 4 }); }) }); },
      verite(x, y, c) { c = c || 0; return Object.assign(dans(c).verite(x, y, c & 3), { canal: c }); },
      /* change toute la loi d'un coup (canaux compris) ; la matière reste si le nombre de canaux ne change pas */
      changer(L) { ajuster(L); },
      vider() { achever(); B.forEach((b) => b.vider()); },
      instantane() { achever(); return { type: 'lenia', l: m.l, h: m.h, generation: m.generation, lois: lois(), donnees: reunir() }; },
      revenir(i) { remettre(i, i.donnees); },
      demander() {
        achever(); const l = m.l, h = m.h, tete = { type: 'lenia', l, h, generation: m.generation, lois: lois() }, q = B.map((b) => b.demander()), recu = [];
        return () => {
          for (let i = 0; i < q.length; i++) if (!recu[i]) { const r = q[i](); if (!r) return r; recu[i] = r.donnees; }
          if (recu.length === 1) return Object.assign(tete, { donnees: recu[0] });
          const d = new Float32Array(recu.reduce((s, x) => s + x.length, 0)); let o = 0; recu.forEach((x) => { d.set(x, o); o += x.length; });
          return Object.assign(tete, { donnees: d });
        };
      },
      etat() { achever(); return { type: 'lenia', l: m.l, h: m.h, generation: m.generation, lois: lois(), donnees: LO.noyau.coder(reunir()) }; },
      restaurer(e) { remettre(e, LO.noyau.decoder(e.donnees)); },
      texture: () => dans(0).texture(), precedente: () => dans(0).precedente(),
      /* pour la matière : les textures d'une couche. `u` est à lire tout de suite (voir `voisinage` du bloc) */
      couche(c) {
        achever(); const b = B[c >> 2], q = c & 3, L = b.lois, i = Math.max(0, L.noyaux.findIndex((k) => k.c[1] === q)), U = b.voisinage(), k = L.noyaux[i] || L.noyaux[0];
        return { tex: b.texture().tex, avant: b.precedente().tex, u: U[i >> 2], compo: q, compoU: i & 3, plie: !!U.plie, mu: k.m, sigma: k.s, gn: L.gn, frais: b.frais };
      },
      potentiel(i) { achever(); const o = ordre[i || 0]; return B[o[0]].potentiel(o[1]); },
      masse(c) { achever(); return c == null ? B.reduce((s, b) => s + b.masse(), 0) : dans(c).masse(c & 3); },
      modeCalcul(v) { B.forEach((b) => b.modeCalcul(v)); },
      renaitre() { encours = 0; B.forEach((b) => b.renaitre()); },
      detruire() { B.forEach((b) => b.detruire()); },
    };
    return m;
  }

  LO.moteurs.lenia = { type: 'lenia', creer, croissance, noyauDiscret, CORPS };
})(window.LO);
