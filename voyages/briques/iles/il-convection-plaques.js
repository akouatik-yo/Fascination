/* Les Îles de la casserole · convection entre deux plaques (IL.plaques), le problème de Rayleigh et Bénard.
   Une tranche verticale à deux dimensions, deux bassins jumeaux calculés ensemble (moitié basse et moitié haute des textures).

     ∂u/∂t + (u·∇)u = −∇p + √(Pr/Ra) ∇²u + T ẑ       ∇·u = 0       ∂T/∂t + (u·∇)T = 1/√(Ra·Pr) ∇²T

   Longueur 1 = distance entre les plaques, largeur 2 ; temps « de chute libre » √(H/(gαΔT)) ; T = 1 sur la plaque chaude,
   0 sur la froide. Nombre de Rayleigh Ra = gαΔT H³/(νκ), nombre de Prandtl Pr = ν/κ. Sans glissement sur les plaques et les
   parois, parois isolées. Seuil théorique d'une couche infinie entre plaques rigides : Ra ≈ 1708 (Jeffreys 1928, Reid et Harris 1958) ;
   il est un peu plus haut ici, à cause des parois.
   Transport de MacCormack borné ; diffusion implicite ; la poussée est comptée
   à partir du profil de conduction (la différence, qui ne dépend que de la hauteur, ne fait que changer la pression) ; projection exacte sur grille décalée par multigrille (cycle en V). */
(function (IL) {
  'use strict';
  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; out vec4 o;
`;
  function creer(C, op) {
    op = op || {};
    const NY = op.ny || 160, NX = NY * 2, gl = C.gl, P = {}, h = 1 / NY;
    const com = TETE + `#define NX ${NX}
#define NY ${NY}
const float H = ${(1 / NY).toFixed(8)};
bool mur(ivec2 c, int b){ return c.x < 0 || c.x >= NX || c.y < b * NY || c.y >= (b + 1) * NY; }
vec4 bil(sampler2D s, vec2 g, int b){ g = vec2(clamp(g.x, 0., float(NX - 1)), clamp(g.y, float(b * NY), float((b + 1) * NY - 1))); vec2 i = floor(g), f = g - i; ivec2 a = ivec2(i), m = ivec2(NX - 1, (b + 1) * NY - 1);
  return mix(mix(texelFetch(s, a, 0), texelFetch(s, min(a + ivec2(1, 0), m), 0), f.x), mix(texelFetch(s, min(a + ivec2(0, 1), m), 0), texelFetch(s, min(a + 1, m), 0), f.x), f.y); }
`;
    const F = {
      aller: `uniform sampler2D uQ; uniform float uDt; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 g = vec2(c), v = texelFetch(uQ, c, 0).xy; v = bil(uQ, g - .5 * uDt / H * v, b).xy; o = bil(uQ, g - uDt / H * v, b); }`,
      pas: `uniform sampler2D uQ, uA; uniform float uDt; uniform vec4 uDoigt; uniform vec2 uChaud; uniform float uPince; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 g = vec2(c); vec4 q = texelFetch(uQ, c, 0); vec2 v = bil(uQ, g - .5 * uDt / H * q.xy, b).xy, d = g - uDt / H * v;
  vec4 a = texelFetch(uA, c, 0), n = a + .5 * (q - bil(uA, g + uDt / H * v, b)); d = vec2(clamp(d.x, 0., float(NX - 1)), clamp(d.y, float(b * NY), float((b + 1) * NY - 1))); ivec2 i = ivec2(floor(d)), m = ivec2(NX - 1, (b + 1) * NY - 1);
  vec4 e = texelFetch(uQ, i, 0), f = texelFetch(uQ, min(i + ivec2(1, 0), m), 0), k = texelFetch(uQ, min(i + ivec2(0, 1), m), 0), l = texelFetch(uQ, min(i + 1, m), 0); n = clamp(n, min(min(e, f), min(k, l)), max(max(e, f), max(k, l)));
  float yy = (float(c.y - b * NY) + .5) * H; n.y += uDt * (n.z - (uChaud[b] > .5 ? 1. - yy : yy)); vec2 x = (g + .5 - vec2(0., float(b * NY))) * H - uDoigt.xy; if (int(uDoigt.w) == b && uPince != 0.) n.z = clamp(n.z + uPince * exp(-dot(x, x) / (uDoigt.z * uDoigt.z)), -.1, 1.1); o = n; }`,
      // (1 − a∇²) x = r : a = diffusivité·dt/h² ; plaques à température fixée, vitesses nulles aux parois
      diffuse: `uniform sampler2D uR, uX, uY; uniform vec4 uA[2]; uniform vec2 uChaud; uniform float uW; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec4 r = texelFetch(uR, c, 0), x = texelFetch(uX, c, 0), s = vec4(0.), dd = vec4(4.); vec3 a = vec3(uA[b].x, uA[b].x, uA[b].y); float bas = uChaud[b], haut = 1. - bas; ivec2 e;
  e = c + ivec2(1, 0); if (mur(e, b)){ dd.xy += 1.; dd.z -= 1.; } else s += texelFetch(uX, e, 0); e = c - ivec2(1, 0); if (mur(e, b)){ dd.xy += 1.; dd.z -= 1.; } else s += texelFetch(uX, e, 0);
  e = c + ivec2(0, 1); if (mur(e, b)){ dd.xyz += 1.; s.z += 2. * haut; } else s += texelFetch(uX, e, 0); e = c - ivec2(0, 1); if (mur(e, b)){ dd.xyz += 1.; s.z += 2. * bas; } else s += texelFetch(uX, e, 0);
  vec3 j = (r.xyz + a * s.xyz) / (1. + a * dd.xyz); vec3 y = texelFetch(uY, c, 0).xyz; o = vec4(uW * (j - y) + y, 1.); }`,
      faces: `uniform sampler2D uQ, uN, uF; uniform float uIni; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 f = texelFetch(uF, c, 0).xy, n = texelFetch(uN, c, 0).xy, d = n - texelFetch(uQ, c, 0).xy, r = vec2(0.);
  for (int a = 0; a < 2; a++){ ivec2 e = c + ivec2(a == 0 ? 1 : 0, a); if (mur(e, b)) continue; float m = texelFetch(uN, e, 0)[a], q = texelFetch(uQ, e, 0)[a], v = .5 * (n[a] + m); r[a] = uIni > .5 ? v : mix(f[a] + .5 * (d[a] + m - q), v, .03); } o = vec4(r, 0., 0.); }`,
      div: `uniform sampler2D uF, uP; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 v = texelFetch(uF, c, 0).xy; float d = v.x + v.y; ivec2 e = c - ivec2(1, 0); if (!mur(e, b)) d -= texelFetch(uF, e, 0).x; e = c - ivec2(0, 1); if (!mur(e, b)) d -= texelFetch(uF, e, 0).y; o = vec4(texelFetch(uP, c, 0).x, d * H, 0., 1.); }`,
      grad: `uniform sampler2D uF, uP; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 v = texelFetch(uF, c, 0).xy; float m = texelFetch(uP, c, 0).x; ivec2 e = c + ivec2(1, 0); v.x = mur(e, b) ? 0. : v.x - (texelFetch(uP, e, 0).x - m) / H; e = c + ivec2(0, 1); v.y = mur(e, b) ? 0. : v.y - (texelFetch(uP, e, 0).x - m) / H; o = vec4(v, 0., 0.); }`,
      centre: `uniform sampler2D uF, uN; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec2 v = texelFetch(uF, c, 0).xy; ivec2 e = c - ivec2(1, 0); if (!mur(e, b)) v.x += texelFetch(uF, e, 0).x; e = c - ivec2(0, 1); if (!mur(e, b)) v.y += texelFetch(uF, e, 0).y; o = vec4(.5 * v, texelFetch(uN, c, 0).z, 1.); }`,
      // ce que l'image lit : T, sa pente, le tourbillon
      vue: `uniform sampler2D uQ; uniform vec2 uChaud; float T(ivec2 c, int b, float s){ if (c.x < 0) c.x = 0; if (c.x >= NX) c.x = NX - 1; if (c.y < b * NY) return 2. * uChaud[b] - s; if (c.y >= (b + 1) * NY) return 2. * (1. - uChaud[b]) - s; return texelFetch(uQ, c, 0).z; }
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / NY; vec4 q = texelFetch(uQ, c, 0); o = vec4(q.z, T(c + ivec2(1, 0), b, q.z) - T(c - ivec2(1, 0), b, q.z), T(c + ivec2(0, 1), b, q.z) - T(c - ivec2(0, 1), b, q.z), length(q.xy)); }`,
      grains: `uniform sampler2D uX, uQ; uniform float uDt, uT; vec3 h3(vec2 p, float s){ vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + s * .017); a += dot(a, a.yxz + 33.33); return fract((a.xxy + a.yzz) * a.zyx); }
void main(){ vec4 p = texelFetch(uX, ivec2(gl_FragCoord.xy), 0); int b = int(gl_FragCoord.x) & 1; vec2 ori = vec2(0., float(b * NY)); vec3 r = h3(gl_FragCoord.xy, floor(uT * 9.)); p.z += uDt / 26.; if (p.z >= 1.){ o = vec4(r.x * 2., r.y, 0., 0.); return; }
  vec2 v = bil(uQ, p.xy / H - .5 + ori, b).xy; v = bil(uQ, (p.xy + .5 * uDt * v) / H - .5 + ori, b).xy; p.xy += uDt * v; p.xy = clamp(p.xy, vec2(.004), vec2(1.996, .996)); o = p; }`,
      copie: `uniform sampler2D uQ; void main(){ o = texelFetch(uQ, ivec2(gl_FragCoord.xy), 0); }`,
    };
    for (const k in F) P[k] = C.programme(null, com + F[k], 'plaques ' + k);
    /* multigrille : chaque niveau garde (p, second membre) ; l'opérateur est la somme des écarts aux voisins */
    const MG = TETE + `uniform ivec2 uN; bool mur(ivec2 c, int b){ return c.x < 0 || c.x >= uN.x || c.y < b * uN.y || c.y >= (b + 1) * uN.y; }
`;
    P.lisse = C.programme(null, MG + `uniform sampler2D uP; uniform float uW; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / uN.y; vec2 m = texelFetch(uP, c, 0).xy; float s = 0., n = 0.; ivec2 e; e = c + ivec2(1, 0); if (!mur(e, b)){ s += texelFetch(uP, e, 0).x; n++; } e = c - ivec2(1, 0); if (!mur(e, b)){ s += texelFetch(uP, e, 0).x; n++; } e = c + ivec2(0, 1); if (!mur(e, b)){ s += texelFetch(uP, e, 0).x; n++; } e = c - ivec2(0, 1); if (!mur(e, b)){ s += texelFetch(uP, e, 0).x; n++; } o = vec4(mix(m.x, (s - m.y) / n, uW), m.y, 0., 1.); }`, 'plaques lisse');
    P.reste = C.programme(null, MG + `uniform sampler2D uP; float r(ivec2 c, int b){ vec2 m = texelFetch(uP, c, 0).xy; float s = 0.; ivec2 e; e = c + ivec2(1, 0); if (!mur(e, b)) s += texelFetch(uP, e, 0).x - m.x; e = c - ivec2(1, 0); if (!mur(e, b)) s += texelFetch(uP, e, 0).x - m.x; e = c + ivec2(0, 1); if (!mur(e, b)) s += texelFetch(uP, e, 0).x - m.x; e = c - ivec2(0, 1); if (!mur(e, b)) s += texelFetch(uP, e, 0).x - m.x; return m.y - s; }
void main(){ ivec2 c = ivec2(gl_FragCoord.xy) * 2; int b = c.y / uN.y; o = vec4(0., r(c, b) + r(c + ivec2(1, 0), b) + r(c + ivec2(0, 1), b) + r(c + 1, b), 0., 1.); }`, 'plaques reste');
    P.monte = C.programme(null, MG + `uniform sampler2D uP, uG; void main(){ ivec2 c = ivec2(gl_FragCoord.xy); int b = c.y / (uN.y * 2); vec2 m = texelFetch(uP, c, 0).xy; vec2 g = (vec2(c) + .5) * .5 - .5; ivec2 a = ivec2(floor(g)); vec2 f = g - vec2(a); ivec2 lo = ivec2(0, b * uN.y), hi = ivec2(uN.x - 1, (b + 1) * uN.y - 1);
#define E(q) texelFetch(uG, clamp(q, lo, hi), 0).x
  o = vec4(m.x + mix(mix(E(a), E(a + ivec2(1, 0)), f.x), mix(E(a + ivec2(0, 1)), E(a + 1), f.x), f.y), m.y, 0., 1.); }`, 'plaques monte');

    const f32 = { format: 'rgba32f', filtre: 'proche' }, W = NX, Ht = NY * 2, Q = C.double(W, Ht, f32), T1 = C.cible(W, Ht, f32), T2 = C.cible(W, Ht, f32), D = C.double(W, Ht, f32), E3 = [0, 1, 2].map(() => C.cible(W, Ht, f32)), Fa = C.double(W, Ht, f32), Vu = C.cible(W, Ht, { format: 'rgba16f' });
    const niv = []; for (let x = NX, y = NY; y >= 5 && Number.isInteger(y); x /= 2, y /= 2) niv.push({ x, y, d: C.double(x, y * 2, f32) });
    const GX = 128, GY = op.lignes || 40, X = C.double(GX, GY, f32);
    const S = { nx: NX, ny: NY, pas: 0.018, temps: 0, tour: 0, lois: [{ Ra: 3e6, Pr: 7, bas: 1 }, { Ra: 3e6, Pr: 7, bas: 0 }], doigt: null, grainesX: GX, grainesY: GY, nu: [1, 1] };
    const passe = (p, c, u) => C.passe(P[p], c, u);
    const vider = (c) => { for (const x of c._type === 'double' ? [c.lire, c.ecrire] : [c]) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
    S.neuf = function (graine, ampl) {
      const r = IL.noyau.alea(graine || 4), bruit = new Float32Array(NX * NY), d = new Float32Array(W * Ht * 4); const m = []; for (let k = 0; k < 14; k++) m.push([r() * 6.283, 0.5 + r(), 1 + Math.floor(r() * 12), 1 + Math.floor(r() * 3)]);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let s = 0; for (const q of m) s += q[1] * Math.cos(i / NX * Math.PI * q[2] + q[0]) * Math.sin((j + .5) / NY * Math.PI * q[3]); bruit[j * NX + i] = s / 6 + (r() - .5) * .3; }
      for (let b = 0; b < 2; b++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const y = (j + 0.5) / NY; d[((b * NY + j) * W + i) * 4 + 2] = (S.lois[b].bas ? 1 - y : y) + (ampl != null ? ampl : 0.02) * bruit[j * NX + i]; }
      C.envoyer(Q.lire, d); vider(Fa); niv.forEach((n) => vider(n.d)); S.temps = 0; S.tour = 0; semer(); vue();
    };
    function semer() { const r = IL.noyau.alea(11), d = new Float32Array(GX * GY * 4); for (let i = 0; i < GX * GY; i++) { d[i * 4] = r() * 2; d[i * 4 + 1] = r(); d[i * 4 + 2] = r(); } C.envoyer(X.lire, d); }
    function vue() { passe('vue', Vu, { uQ: Q.lire, uChaud: S.lois.map((l) => l.bas) }); }
    function projeter(cycles) {
      passe('div', niv[0].d, { uF: Fa.lire, uP: niv[0].d.lire }); const lis = (l, k) => { for (let i = 0; i < k; i++) passe('lisse', niv[l].d, { uP: niv[l].d.lire, uN: [niv[l].x, niv[l].y], uW: 0.8 }); }, L = niv.length - 1;
      for (let c = 0; c < cycles; c++) { for (let l = 0; l < L; l++) { lis(l, 2); passe('reste', niv[l + 1].d, { uP: niv[l].d.lire, uN: [niv[l].x, niv[l].y] }); } lis(L, 16); for (let l = L - 1; l >= 0; l--) { passe('monte', niv[l].d, { uP: niv[l].d.lire, uG: niv[l + 1].d.lire, uN: [niv[l + 1].x, niv[l + 1].y] }); lis(l, 2); } }
      passe('grad', Fa, { uF: Fa.lire, uP: niv[0].d.lire });
    }
    S.avancer = function (k) {
      for (let i = 0; i < (k || 1); i++) {
        const dt = S.pas, a = new Float32Array(8), chaud = S.lois.map((l) => l.bas); S.lois.forEach((l, b) => { a[b * 4] = Math.sqrt(l.Pr / l.Ra) * dt / (h * h); a[b * 4 + 1] = dt / Math.sqrt(l.Ra * l.Pr) / (h * h); });
        passe('aller', T1, { uQ: Q.lire, uDt: dt }); const g = S.doigt; passe('pas', T2, { uQ: Q.lire, uA: T1, uChaud: chaud, uDt: dt, uDoigt: g ? [g.x, g.y, g.r || 0.07, g.b] : [0, 0, 1, 0], uPince: g ? g.f : 0 });
        // diffusion implicite : autant de passes que la raideur le demande
        const am = Math.max(a[0], a[1], a[4], a[5]), rho2 = (4 * am / (1 + 4 * am)) ** 2, n = 2 * Math.min(18, Math.max(2, Math.ceil(1 + 1.7 * Math.sqrt(am)))); let w = 1, y = T2; passe('copie', D, { uQ: T2 });
        for (let j = 0; j < n; j++) { gl.useProgram(P.diffuse.p); gl.uniform4fv(P.diffuse.u.uA, a); const x = D.lire, c = E3[j % 3]; C.passe(P.diffuse, c, { uR: T2, uX: j ? E3[(j + 2) % 3] : x, uY: j > 1 ? E3[(j + 1) % 3] : x, uChaud: chaud, uW: w }); w = j ? 4 / (4 - rho2 * w) : 2 / (2 - rho2); }
        passe('copie', D, { uQ: E3[(n - 1) % 3] });
        passe('faces', Fa, { uQ: Q.lire, uN: D.lire, uF: Fa.lire, uIni: 0 }); projeter(S.tour < 3 ? 4 : 1); passe('centre', Q, { uF: Fa.lire, uN: D.lire });
        passe('grains', X, { uX: X.lire, uQ: Q.lire, uDt: dt, uT: S.temps }); S.temps += dt; S.tour++;
      }
      vue();
    };
    S.lire = () => C.lire(Q); S.lireF = () => C.lire(Fa);
    /* Nusselt : chaleur qui traverse, comparée à la conduction seule (lue sur les deux plaques) ; essais et légende */
    S.nusselt = function () { const o2 = []; for (let b = 0; b < 2; b++) { let s = 0; for (const j of [0, NY - 1]) { const d = C.lire(Q, 0, b * NY + j, NX, 1), w = (j === 0) === !!S.lois[b].bas ? 1 : 0; for (let i = 0; i < NX; i++) s += Math.abs(w - d[i * 4 + 2]) * 2 * NY; } o2.push(s / (2 * NX)); } S.nu = o2; return o2; };
    /* les mêmes relevés sans faire attendre la carte : un tampon, lu quand la clôture est passée (un seul en route à la fois par sorte) */
    const enRoute = {};
    function releverBientot(nom, octets, demander) {
      if (enRoute[nom]) return Promise.resolve(null); enRoute[nom] = true; const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, octets, gl.STREAM_READ); demander(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const cloture = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush();
      return new Promise((ok) => { const f = () => { let d = null; if (!gl.isContextLost()) { if (performance.now() - t0 < 6000 && gl.getSyncParameter(cloture, gl.SYNC_STATUS) !== gl.SIGNALED) { setTimeout(f, 20); return; } if (performance.now() - t0 < 6000) { d = new Float32Array(octets / 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); } gl.deleteSync(cloture); gl.deleteBuffer(b); } enRoute[nom] = false; ok(d); }; setTimeout(f, 20); });
    }
    S.nusseltBientot = () => { const l = NX * 16, bas = S.lois.map((x) => !!x.bas); return releverBientot('nusselt', l * 4, () => { gl.bindFramebuffer(gl.FRAMEBUFFER, Q.lire.f); [0, NY - 1, NY, 2 * NY - 1].forEach((y, i) => gl.readPixels(0, y, NX, 1, gl.RGBA, gl.FLOAT, i * l)); }).then((d) => {
      if (d) S.nu = [0, 1].map((b) => { let s = 0; for (let k = 0; k < 2; k++) { const w = (k === 0) === bas[b] ? 1 : 0, o = (b * 2 + k) * NX * 4; for (let i = 0; i < NX; i++) s += Math.abs(w - d[o + i * 4 + 2]) * 2 * NY; } return s / (2 * NX); }); return d && S.nu; }); };
    S.etatBientot = () => { const n = W * Ht * 4, copie = { nx: NX, ny: NY, temps: S.temps, lois: S.lois.map((l) => Object.assign({}, l)) }; return releverBientot('etat', n * 8, () => [Q.lire, Fa.lire].forEach((x, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.readPixels(0, 0, W, Ht, gl.RGBA, gl.FLOAT, i * n * 4); })).then((d) => {
      if (!d) return null; const u = new Uint16Array(W * Ht * 3); for (let i = 0; i < W * Ht; i++) { u[i * 3] = vers(d[n + i * 4]); u[i * 3 + 1] = vers(d[n + i * 4 + 1]); u[i * 3 + 2] = vers(d[i * 4 + 2]); } copie.champ = IL.noyau.coder(u); return copie; }); };
    S.sonde = (b, x, y) => { const d = C.lire(Q, Math.min(NX - 1, Math.max(0, Math.floor(x * NY))), b * NY + Math.min(NY - 1, Math.max(0, Math.floor(y * NY))), 1, 1); return { u: d[0], w: d[1], T: d[2] }; };
    /* état : température et vitesses aux faces en demi-précision ; le calcul en cours adopte ces valeurs, la reprise est exacte */
    const f = new Float32Array(1), ui = new Uint32Array(f.buffer), vers = (v) => { f[0] = v; const b = ui[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; return s | (e << 10) | ((b & 0x7fffff) >> 13); }, de = (x) => { const e = (x >> 10) & 31; return e ? (x & 0x8000 ? -1 : 1) * Math.pow(2, e - 15) * (1 + (x & 1023) / 1024) : 0; };
    function installer(u) { const q = new Float32Array(W * Ht * 4), a = new Float32Array(W * Ht * 4); for (let i = 0; i < W * Ht; i++) { a[i * 4] = de(u[i * 3]); a[i * 4 + 1] = de(u[i * 3 + 1]); q[i * 4 + 2] = de(u[i * 3 + 2]); } C.envoyer(Fa.lire, a); C.envoyer(T2, q); niv.forEach((n) => vider(n.d)); passe('centre', Q, { uF: Fa.lire, uN: T2 }); S.tour = 0; vue(); }
    S.etat = function () { const q = S.lire(), a = S.lireF(), u = new Uint16Array(W * Ht * 3); for (let i = 0; i < W * Ht; i++) { u[i * 3] = vers(a[i * 4]); u[i * 3 + 1] = vers(a[i * 4 + 1]); u[i * 3 + 2] = vers(q[i * 4 + 2]); } installer(u); return { nx: NX, ny: NY, temps: S.temps, lois: S.lois.map((l) => Object.assign({}, l)), champ: IL.noyau.coder(u) }; };
    S.restaurer = function (e) { if (e.lois) S.lois = e.lois.map((l) => Object.assign({}, l)); S.temps = e.temps || 0; if (e.nx === NX && e.champ) installer(IL.noyau.decoder(e.champ)); else S.neuf(4); };
    /* départ calculé à l'avance : température et vitesses des deux bassins, 8 bits, grille plus grossière */
    S.preparer = function (d) {
      const g = d.g.map((x) => { const t = atob(x.v), v = new Float32Array(t.length); for (let i = 0; i < v.length; i++) v[i] = x.a + (x.b - x.a) * t.charCodeAt(i) / 255; return Object.assign({ t: v }, x); }), q = new Float32Array(W * Ht * 4);
      const lire = (x, b, X, Y) => { const u = Math.max(0, Math.min(x.nx - 1.001, X * x.nx / 2 - 0.5)), w = Math.max(0, Math.min(x.ny - 1.001, Y * x.ny - 0.5)), i = u | 0, j = w | 0, f1 = u - i, f2 = w - j, o4 = (b * x.ny + j) * x.nx + i; return (x.t[o4] * (1 - f1) + x.t[o4 + 1] * f1) * (1 - f2) + (x.t[o4 + x.nx] * (1 - f1) + x.t[o4 + x.nx + 1] * f1) * f2; };
      for (let b = 0; b < 2; b++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const o4 = ((b * NY + j) * W + i) * 4, X = (i + 0.5) / NY, Y = (j + 0.5) / NY; for (let c = 0; c < 3; c++) q[o4 + c] = lire(g[c], b, X, Y); }
      C.envoyer(Q.lire, q); C.envoyer(Q.ecrire, q); niv.forEach((n) => vider(n.d)); passe('faces', Fa, { uQ: Q.lire, uN: Q.lire, uF: Fa.lire, uIni: 1 }); S.tour = 0; S.temps = d.temps || 0; vue(); return true;
    };
    S.mouler = function (ny2) { const q = S.lire(), o2 = []; for (let c = 0; c < 3; c++) { const m = c < 2 ? ny2 / 2 : ny2, n2 = m * 2, k = NY / m, u = new Uint8Array(n2 * m * 2); let a = c < 2 ? 0 : -0.02, b = c < 2 ? 0 : 1.02; if (c < 2) { for (let i = c; i < q.length; i += 4) b = Math.max(b, Math.abs(q[i])); a = -b; } for (let j = 0; j < m * 2; j++) for (let i = 0; i < n2; i++) { let s = 0; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) s += q[((j * k + y) * W + i * k + x) * 4 + c]; u[j * n2 + i] = Math.max(0, Math.min(255, Math.round((s / (k * k) - a) / (b - a) * 255))); } o2.push({ nx: n2, ny: m, a, b, v: IL.noyau.coder(u).b64 }); } return { temps: S.temps, g: o2 }; };
    Object.defineProperties(S, { vue: { get: () => Vu }, champ: { get: () => Q.lire }, grains: { get: () => X.lire } });
    S.detruire = function () { for (const k in P) C.liberer(P[k]); [Q, T1, T2, D, ...E3, Fa, Vu, X].forEach((x) => C.liberer(x)); niv.forEach((n) => C.liberer(n.d)); };
    S.neuf(4); return S;
  }
  IL.plaques = { creer };
})(window.IL);
