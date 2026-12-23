/* Le Graveur à deux mains — gv-papier.js : les matières de feuille, fabriquées par le calcul (fibres une à une, grain, vergeures).
   Pose GV.papier. Dépend de ../gl/gl.js (VGL) et, pour les fibres, du pinceau de gv-trait.js (GV.trait.pinceau).
   const P = GV.papier.creer(C, 'ivoire' | 'torchon' | 'chiffon' | 'noir' | 'email' | 'velin' | 'nuit', { taille: 1024 })
   P.t : tuile raccordable, rgb = teinte (sRGB), a = relief (0..1). P.mm : côté de la tuile en millimètres. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});

  // mm : côté de la tuile ; teinte ; grain : [force du grain, échelle] ; fibres : [nombre, longueur mm, largeur mm, force]
  const SORTES = {
    ivoire:  { mm: 118, teinte: [.957, .925, .850], ombre: [.86, .80, .69], grain: .26, ech: 78, torchon: 0, vergeures: 0, fibres: [2600, 6, .06, .75], colorees: .014 },
    torchon: { mm: 118, teinte: [.968, .952, .912], ombre: [.84, .82, .78], grain: .30, ech: 60, torchon: .95, vergeures: 0, fibres: [900, 6, .09, .42], colorees: .006 },
    chiffon: { mm: 118, teinte: [.945, .905, .815], ombre: [.80, .72, .58], grain: .30, ech: 70, torchon: .18, vergeures: .34, fibres: [3000, 9, .08, .55], colorees: .022 },
    noir:    { mm: 118, teinte: [.050, .049, .056], ombre: [.016, .016, .021], grain: .62, ech: 90, torchon: 0, vergeures: 0, fibres: [2600, 4, .07, .7], colorees: 0 },
    velin:   { mm: 118, teinte: [.972, .955, .915], ombre: [.90, .87, .80], grain: .15, ech: 88, torchon: 0, vergeures: 0, fibres: [2200, 4, .05, .4], colorees: .004 },
    nuit:    { mm: 118, teinte: [.105, .125, .205], ombre: [.045, .055, .105], grain: .50, ech: 84, torchon: 0, vergeures: 0, fibres: [2600, 5, .07, .8], colorees: 0 },
    email:   { mm: 118, teinte: [.052, .082, .150], ombre: [.024, .040, .086], grain: .12, ech: 24, torchon: 0, vergeures: 0, fibres: [0, 1, 1, 0], colorees: 0 },
  };

  const FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uFib; uniform vec3 uTeinte, uOmbre; uniform float uGrain, uEch, uTorchon, uVergeures, uCol;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// bruit de gradient raccordable (période entière)
vec2 g(vec2 i, float per, float gr){ i = mod(i, per); float a = 6.2831853 * h(i + gr * 17.3); return vec2(cos(a), sin(a)); }
float bg(vec2 p, float per, float gr){ vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(g(i,per,gr),f), dot(g(i+vec2(1,0),per,gr),f-vec2(1,0)),u.x), mix(dot(g(i+vec2(0,1),per,gr),f-vec2(0,1)), dot(g(i+vec2(1,1),per,gr),f-vec2(1,1)),u.x),u.y); }
void main(){
  vec4 f = texture(uFib, vUv);
  float grain = bg(vUv*uEch*2.,uEch*2.,1.)*.55 + bg(vUv*uEch*4.,uEch*4.,2.)*.32 + bg(vUv*uEch*8.,uEch*8.,3.)*.2;
  float nuage = bg(vUv*5.,5.,4.)*.6 + bg(vUv*13.,13.,5.)*.4;
  // grain torchon : bosses serrées, creux nets (là où l'aquarelle granule)
  vec2 w = vUv + .004*vec2(bg(vUv*30.,30.,6.), bg(vUv*30.,30.,7.));
  float bosse = bg(w*66.,66.,8.)*.75 + bg(w*110.,110.,9.)*.45;
  float torch = smoothstep(-.42,.42,bosse) - .5;
  // vergeures : fils serrés de la forme, chaînettes tous les 24 mm environ
  float ver = .5*cos(vUv.y*6.2831853*92. + .5*bg(vUv*8.,8.,10.)) * (.7+.6*bg(vUv*40.,40.,11.));
  float ch = 1.-smoothstep(0.,.006,abs(fract(vUv.x*5.)-.5)/5.);
  float rel = .5 + grain*uGrain + torch*uTorchon*.55 + ver*uVergeures*.16 - ch*uVergeures*.10 + (1.-exp(-f.a*.8))*.16 - .05;
  float clair = .74 + .52*(rel-.5) + nuage*.16 + (1.-exp(-f.a*.9))*.12 - ver*uVergeures*.05;
  vec3 c = mix(uOmbre, uTeinte, clamp(clair + .12, 0., 1.35));
  c *= 1. - uCol*12.*(1.-exp(-f.rgb*1.2));                // quelques fibres teintées
  o = vec4(clamp(c, 0., 1.), clamp(rel, 0., 1.));
}`;

  function alea(g) { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // chaque fibre : une petite courbe de six segments, recopiée de l'autre côté quand elle dépasse le bord (tuile raccordable)
  function fibres(C, S, taille) {
    const K = C.cible(taille, taille, { format: 'rgba16f', repete: true });
    const [n, L, l, force] = S.fibres, mm = S.mm, r = alea(4177 + n);
    C.gl.bindFramebuffer(C.gl.FRAMEBUFFER, K.f); C.gl.disable(C.gl.SCISSOR_TEST); C.gl.clearColor(0, 0, 0, 0); C.gl.clear(C.gl.COLOR_BUFFER_BIT);
    if (!n) return K;
    const pin = GV.trait.pinceau(C, 8192);
    for (let i = 0; i < n; i++) {
      let x = r() * mm, y = r() * mm, a = r() * 6.283; const da = (r() - .5) * .9, pas = L * (.35 + r() * 1.3) / 6;
      const w = l * (.6 + r() * .9), q = force * (.4 + r() * .8), teinte = r() < .035 ? [.5, .9, 1.4] : [0, 0, 0];
      const p = [];
      for (let k = 0; k <= 6; k++) { p.push(x, y); a += da * .4 + (r() - .5) * .35; x += Math.cos(a) * pas; y += Math.sin(a) * pas; }
      const dx = [0], dy = [0];
      for (let k = 0; k <= 6; k++) { const X = p[k * 2], Y = p[k * 2 + 1]; if (X < 1 && !dx.includes(mm)) dx.push(mm); if (X > mm - 1 && !dx.includes(-mm)) dx.push(-mm); if (Y < 1 && !dy.includes(mm)) dy.push(mm); if (Y > mm - 1 && !dy.includes(-mm)) dy.push(-mm); }
      for (const ox of dx) for (const oy of dy) for (let k = 0; k < 6; k++) {
        const f0 = Math.sin(Math.PI * (k + .25) / 6.5), f1 = Math.sin(Math.PI * (k + 1.25) / 6.5);
        pin.segment(p[k * 2] + ox, p[k * 2 + 1] + oy, p[k * 2 + 2] + ox, p[k * 2 + 3] + oy, w * (.5 + .5 * f0), w * (.5 + .5 * f1), q * f0, q * f1, teinte);
      }
    }
    pin.peindre(K, [0, 0, mm, mm], { profil: 0 });
    pin.liberer();
    return K;
  }

  function creer(C, sorte, o) {
    o = o || {};
    const S = SORTES[sorte] || SORTES.ivoire, taille = o.taille || 1024;
    const prog = C.programme(null, FS, 'papier');
    const F = fibres(C, S, taille);
    const T = C.cible(taille, taille, { format: 'rgba8', repete: true, mip: true });
    C.passe(prog, T, { uFib: F, uTeinte: S.teinte, uOmbre: S.ombre, uGrain: S.grain, uEch: S.ech, uTorchon: S.torchon, uVergeures: S.vergeures, uCol: S.colorees });
    C.liberer(F); C.liberer(prog);
    C.gl.bindFramebuffer(C.gl.FRAMEBUFFER, null);
    C.gl.bindTexture(C.gl.TEXTURE_2D, T.t); C.gl.generateMipmap(C.gl.TEXTURE_2D);
    T.mm = S.mm; T.sorte = sorte;
    return T;
  }

  GV.papier = { programmes: (C) => C.programme(null, FS, 'papier'), creer, SORTES, alea };
})();
