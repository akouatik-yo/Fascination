/* Les Îles de la casserole · les vivants (IL.rendu.vie) : arbres et oiseaux de mer.
   Arbres : images détourées, dressées face au regard, plantées là où le champ `foret` le permet (cocotiers près de l'eau,
   grands arbres et fougères dans les hauts), hauteur lue dans le relief. Oiseaux : cycles de battement d'ailes, boucles calculées. */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {});
  const VS_ARBRE = `
layout(location=0) in vec4 aA;   // x, z, hauteur, image + hasard
uniform sampler2D uBruit; uniform vec4 uDom; uniform mat4 uVP; uniform vec3 uOeil; uniform vec2 uVentA; uniform float uTempsA, uPixel, uPxMin; uniform sampler2D uKS; out vec2 vT; out vec3 vP; flat out float vI; out float vH;
` ;
  const VS_ARBRE2 = `
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); float im = floor(aA.w), al = fract(aA.w); vec3 b = vec3(aA.x, (hLisse(aA.xy) - uMer) * uExag + uMer - .6, aA.y); float f = texture(uKS, (aA.xy - uDom.xy) * uDom.zw).r; float vit = smoothstep(.10 + al * .35, .30 + al * .45, f); if (b.y < uMer + .4) vit = 0.;
  vec2 d = normalize(uOeil.xz - b.xz); vec3 dr = vec3(d.y, 0., -d.x); float pxl = aA.z / distance(uOeil, b) / uPixel; if (pxl < uPxMin && fract(al * 7.13) > pow(abs(pxl / uPxMin), 2.)) vit = 0.; float H = aA.z * vit, m = (al > .5 ? 1. : -1.) * (c.x - .5); vP = b + dr * m * H + vec3(0., c.y * H, 0.); vP += vec3(uVentA.x, 0., uVentA.y) * c.y * c.y * H * .010 * sin(uTempsA * 1.7 + aA.x * .05 + al * 9.);
  vT = (vec2(mod(im, 4.), floor(im / 4.)) + vec2(c.x, 1. - c.y) * .984 + .008) / vec2(4., 3.); vI = al; vH = c.y; gl_Position = vit < .02 ? vec4(2., 2., 2., 1.) : uVP * vec4(vP, 1.); }`;
  const FS_ARBRE = `
in vec2 vT; in vec3 vP; flat in float vI; in float vH; out vec4 o; uniform sampler2D uArbres; uniform vec3 uOeil; uniform vec4 uCoupe;
void main(){ if (uCoupe.w > .5 && dot(vP.xz, uCoupe.xy) > uCoupe.z) discard; vec4 c = texture(uArbres, vT); if (c.a < .42) discard; vec3 a = c.rgb * c.rgb * (.35 + .65 * c.rgb); a = mix(vec3(lum(a)), a, .85) * mix(vec3(.42, .62, .45), vec3(1.1, .92, .58), fract(vI * 5.7)) * mix(.55, 1., fract(vI * 3.1)); vec3 d = vP - uOeil; float t = length(d); d /= t; vec2 gk = texture(uKN, domUV(vP.xz)).xy; float om = texture(uKO, domUV(vP.xz)).r * mix(.25, 1., rampe(-.12, .25, dot(normalize(vec3(-gk.x, 1., -gk.y)), uSol.xyz)));
  vec3 n = normalize(vec3(-d.x, .9, -d.z)); float nl = .10 + .90 * sat(dot(n, uSol.xyz)), ct = pow(abs(sat(dot(d, uSol.xyz))), 4.); vec3 l = uSolC * om * (nl * .30 + ct * .06 * vH) + ambiant(vec3(0., .9, 0.)) * uAmb * (.35 + .65 * vH); vec3 k = a * l + a * texture(uLueur, domUV(vP.xz)).rgb * uFeuK; o = vec4(brumer(k, uOeil, d, t), t); }`;
  const VS_OISEAU = `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB;   // position, taille ; image, sens, roulis, teinte
uniform mat4 uVP; uniform vec3 uDroite, uHaut; out vec2 vT; out vec3 vP; void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 q = (c - .5) * aA.w; float s = sin(aB.z), k = cos(aB.z); q.x *= aB.y; q = mat2(k, s, -s, k) * q; vP = aA.xyz + uDroite * q.x + uHaut * q.y; vT = (vec2(mod(aB.x, 6.), floor(aB.x / 6.)) + vec2(c.x, 1. - c.y)) / vec2(6., 5.); gl_Position = uVP * vec4(vP, 1.); }`;
  const FS_OISEAU = `
in vec2 vT; in vec3 vP; out vec4 o; uniform sampler2D uOiseaux; uniform vec3 uOeil; void main(){ vec4 c = texture(uOiseaux, vT); if (c.a < .06) discard; vec3 a = c.rgb * c.rgb; vec3 d = vP - uOeil; float t = length(d); d /= t; vec3 l = uSolC * (.13 + .10 * pow(sat(dot(d, uSol.xyz)), 3.)) + ambiant(vec3(0., .6, 0.)) * .9; vec3 k = brumer(a * l, uOeil, d, t); o = vec4(k * c.a, c.a); }`;

  R.sourcesVie = function () { const G = R.G, tete = G.tete + G.base + G.ciel + G.brume, lum = 'uniform sampler2D uKO, uKN; uniform float uFeuK; uniform vec3 uAmb;'; return { a: [G.tete + VS_ARBRE + G.relief + VS_ARBRE2, tete + lum + FS_ARBRE, 'arbres'], o: [G.tete + VS_OISEAU, tete + FS_OISEAU, 'oiseaux'] }; };
  R.vie = function (C, tb) {
    const gl = C.gl; let arbres = null, oiseaux = null, mort = false;
    const P = IL.noyau.paresseux(C, R.sourcesVie());
    R.image('arbres').then((i) => { if (i && !mort) arbres = C.texture(0, 0, { source: i, mip: true, aniso: true }); }); R.image('oiseaux').then((i) => { if (i && !mort) oiseaux = C.texture(0, 0, { source: i, mip: true }); });
    const I = C.instances(4, [4], 4096), J = C.instances(8, [4, 4], 128); let semis = null;
    /* où planter : tirages reproductibles, une fois par terrain (`champ.plus.semis` change quand l'île change d'âge) */
    function planter(c, max) {
      const cle = c.plus.semis || c.plus.graine || 1; if (semis === cle + ':' + max) return; semis = cle + ':' + max; I.vider(); const A = IL.noyau.alea(77 + (c.plus.graine || 1)), N = IL.noyau, n = c.l * c.h, z = N.altitudes(c), L = c.l, rive = [], haut = [];
      const pente = (k) => Math.hypot(z[k + 1] - z[k - 1], z[k + L] - z[k - L]) / (2 * c.cote);
      for (let j = 2; j < c.h - 2; j++) for (let i = 2; i < L - 2; i++) { const k = j * L + i, alt = z[k] - c.mer; if (alt < 1.2 || c.foret[k] < 0.08) continue; if (alt < 8 && pente(k) < 0.6) rive.push(k); else if (c.foret[k] > 0.2) haut.push(k); }
      /* une image, une taille, un grain de teinte ; les plus hauts dépassent la canopée */
      const planter1 = (k, im, h) => { const o = I.place(); I.data.set([c.x0 + (k % L + A() - 0.5) * c.cote, c.z0 + (((k / L) | 0) + A() - 0.5) * c.cote, h, im + 0.02 + 0.96 * A()], o); };
      const nr = Math.min(max * 0.4, rive.length * 1.6) | 0, nh = haut.length ? Math.min(max - nr, haut.length * 0.5) | 0 : 0, b = N.bruit(5);
      for (let q = 0; q < nr; q++) { const k = rive[(A() * rive.length) | 0]; if (b((k % L) / 3.1, ((k / L) | 0) / 3.1) < 0.36) continue; const e = A(), im = e < 0.27 ? 0 : e < 0.52 ? 1 : e < 0.72 ? 2 : e < 0.86 ? 3 : e < 0.94 ? 4 : 11; planter1(k, im, [15, 14, 15, 16, 7, 7][im === 11 ? 5 : im] * (0.55 + 0.75 * A())); }
      for (let q = 0; q < nh; q++) { const k = haut[(A() * haut.length) | 0], alt = z[k] - c.mer, sec = b((k % L) / 17 + 40, ((k / L) | 0) / 17), e = A(); let im;
        if (alt > 320) im = e < 0.45 ? 10 : e < 0.7 ? 11 : e < 0.85 ? 5 : 8; else if (sec > 0.62) im = e < 0.5 ? 5 : e < 0.75 ? 9 : 8; else if (sec < 0.36) im = e < 0.5 ? 10 : e < 0.75 ? 8 : e < 0.9 ? 3 : 9; else im = e < 0.42 ? 6 : e < 0.50 ? 7 : e < 0.85 ? 8 : e < 0.93 ? 9 : 3;
        const h = [0, 0, 0, 17, 0, 16, 15, 11, 15, 24, 8, 6][im]; planter1(k, im, h * (0.45 + 0.35 * A() + 0.75 * Math.pow(A(), 4))); }
      I.envoyer();
    }
    /* les oiseaux : boucles larges devant le regard ; planer, battre, virer */
    const vols = []; { const A = IL.noyau.alea(19); for (let q = 0; q < 46; q++) { const g = q < 18 ? 0 : q < 38 ? 1 : 2; vols.push({ g, a: A() * 6.28, r: 12 + 46 * A(), s: (A() < 0.5 ? -1 : 1) * (g === 2 ? 0.10 : 0.17) * (0.7 + 0.6 * A()), h: (g === 2 ? 34 : 8) + 40 * A(), e: 0.45 + 0.5 * A(), p: A() * 9, bat: g === 2 ? 0 : 5 + 3 * A(), t: (g === 2 ? 2.3 : g ? 1.15 : 1.35) * 1.7, d: A() }); } }
    return {
      pret: () => (arbres ? 1 : 0),
      arbres(o, f, niv) {
        const c = o.champ, max = o.arbres == null ? niv.arbres : o.arbres; const lier = () => { gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); };
        if (max && arbres && c.plus.semis) { planter(c, max); lier(); gl.depthMask(true); gl.disable(gl.BLEND); C.utiliser(P.a, Object.assign({}, f.U, { uVP: f.cam.vp, uArbres: arbres, uVentA: o.vent || [-4, -2], uTempsA: o.t || 0, uPxMin: niv.arbre })); I.tirer(4); }
      },
      oiseaux(scene, o, f) {
        const c = o.champ, lier = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, scene.w, scene.h); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); };
        if (o.oiseaux > 0 && oiseaux) {
          const t = o.t || 0, cam = f.cam, cx = cam.oeil[0] + cam.avant[0] * 120 + (o.nid ? o.nid[0] : 0), cz = cam.oeil[2] + cam.avant[2] * 120 + (o.nid ? o.nid[1] : 0), cy = Math.max(c.mer + 14, cam.oeil[1] + cam.avant[1] * 110 + 4); J.vider(); const l = [];
          vols.slice(0, Math.round(vols.length * o.oiseaux)).forEach((v) => { const a = v.a + t * v.s, k = v.d * 6.28, pr = (v.d - 0.55) * 105, R2 = v.r * (1 + 0.25 * Math.sin(t * 0.11 + v.p)); const ex = Math.cos(k * 3) * 30, ez = Math.sin(k * 3) * 30, x = cx + ex + cam.avant[0] * pr + Math.cos(a) * R2, z = cz + ez + cam.avant[2] * pr + Math.sin(a) * R2 * v.e, y = Math.max(c.mer + 5, cy + v.h * 0.8 - 14 + 5 * Math.sin(t * 0.33 + v.p * 3)); const vx = -Math.sin(a) * v.s, vz = Math.cos(a) * v.s * v.e, u = vx * cam.droite[0] + vz * cam.droite[2];
            const plane = Math.sin(t * 0.5 + v.p * 5) > 0.45; let im; if (v.g === 2) im = 24 + (Math.floor(v.p * 7) % 6); else { const ph = plane ? 3 : (t * v.bat * 1.6 + v.p * 7) % 12; im = v.g * 12 + Math.floor(ph); } l.push([x, y, z, v.t, im, u > 0 ? 1 : -1, -0.22 * Math.sign(u) * Math.abs(vz) / Math.abs(v.s), 0, (x - cam.oeil[0]) * cam.avant[0] + (z - cam.oeil[2]) * cam.avant[2]]); });
          l.sort((a, b) => b[8] - a[8]).forEach((b) => J.data.set(b.slice(0, 8), J.place())); J.envoyer(); lier(); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
          C.utiliser(P.o, Object.assign({}, f.U, { uVP: cam.vp, uDroite: cam.droite, uHaut: cam.haut, uOiseaux: oiseaux })); f.apres = () => 0; J.tirer(4); gl.disable(gl.BLEND); gl.depthMask(true);
        }
      }
    };
  };
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
