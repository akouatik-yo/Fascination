/* Paillasse & Compagnie · pc-murs.js (D1) : les murs peints et la toile du dehors, calés sur PC.PLAN.murs (contrat § 6.1), plus quelques cartes peintes dans les vides.
 *  await PC.murs.monter(V, { base, cuisine:true })   APRÈS V = PC.rendu.ouvrir. Images : PC.IMAGES[nom] si embarquées, sinon base + 'images/' + nom + '.webp'.
 *  Remplace PC.piece.peintures (même appel). Secours : sans image, l'enduit uni de l'enveloppe reste.
 *  Ombres, tache de soleil et lampes de la scène passent sur la peinture ; variante DOUBLE inscrite dans V.fixesD : les murs entrent dans le décor gardé.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR;
/* cartes peintes : [planche, nom, mur 'fond'|'droit', abscisse, y du centre, hauteur, penché] */
const CARTES = [ /* les cadres du couloir, au bout de la porte ouverte */
  ['affiches', 'fougere', 'couloir', 352, 141, 38], ['affiches', 'meduse', 'couloir', 396, 146, 26, .03], ['affiches', 'papillon', 'couloir', 440, 141, 40]];
const PLANS = { couloir: { plan: 'z', a: 99.4, nz: -1 } };
const VS = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; in vec2 uv; out vec3 vM, vN; out vec2 u; void main(){ vM = position; vN = normal; u = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
const frag = (double, genre) => (double ? '#define DOUBLE\n' : '') + GR.GLSL.COMMUN + `in vec3 vM, vN; in vec2 u; layout(location = 0) out vec4 s;\n#ifdef DOUBLE\nlayout(location = 1) out vec4 s2;\n#endif\nuniform sampler2D uMur;` + GR.GLSL.LUMIERE + (genre === 'loin' ? `
void main(){ s = vec4(texture(uMur, u).rgb, 1.);
#ifdef DOUBLE
s2 = s;
#endif
}` : `
vec4 peint(vec3 c, float o){ c = mix(vec3(dot(c, vec3(.30, .59, .11))), c, 1.04); c *= mix(vec3(.93, .91, .92), vec3(1.02), o); c = mix(c, c * uTonSoleil, vitre(vM) * o); vec3 l = vec3(0.); for (int i = 0; i < uNL; i++) { float d = length((uLampes[i].xyz - vM) * uLampes[i].w); l += uTeintes[i] * max(0., 1. - d) * .5; } return vec4(lointain(c + c * l, vM), 1.); }
void main(){ vec4 t = texture(uMur, u);
  ${genre === 'carte' ? 'if (t.a < .5) discard;' : ''}
  s = peint(t.rgb, ombre(vM, vN));
#ifdef DOUBLE
  s2 = peint(t.rgb, 0.);
#endif
}`);
const MURS = PC.murs = { base: '', CARTES, mailles: [],
  async monter(V, o) { o = o || {}; const T = R.THREE, gl = V.gl, PL = PC.PLAN, base = o.base != null ? o.base : (PC.piece && PC.piece.base) || MURS.base;
    const charge = (n, ext) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = (PC.IMAGES && PC.IMAGES[n]) || base + 'images/' + n + '.' + (ext || 'webp'); });
    /* le mur provisoire de pc-piece.js (ancien calage) est retiré */
    const vieux = V.lots && V.lots.get('murs'); if (vieux) { vieux.detruire(); V.lots.delete('murs'); }
    V.fixesD = V.fixesD.filter((x) => !MURS.mailles.includes(x[0])); for (const m of MURS.mailles) { V.scene.remove(m); m.geometry.dispose(); } MURS.mailles.length = 0;
    const texture = (im, miroir) => { const t = new T.Texture(im); t.flipY = false; if (miroir) t.wrapS = T.MirroredRepeatWrapping; t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.premultiplyAlpha = false; t.needsUpdate = true; gl.initTexture(t); return t; };
    const matieres = (tex, genre) => [false, true].map((d) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: Object.assign({}, V.U, { uMur: { value: tex } }), vertexShader: VS, fragmentShader: frag(d, genre) }));
    const poser = (pos, nor, uv) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g; };
    const maille = (g, I, mats, rang) => { g.setIndex(I); const m = new T.Mesh(g, mats[0]); m.frustumCulled = false; m.renderOrder = rang; m.matrixAutoUpdate = false; V.scene.add(m); V.fixesD.push([m, mats[0], mats[1]]); MURS.mailles.push(m); return m; };
    const [IL, IH] = PL.taillePeinture, noms = Object.keys(PL.murs).filter((k) => k !== 'cuisine' || o.cuisine !== false), images = await Promise.all(noms.map((k) => charge(PL.murs[k].image)));
    let tout = true;
    for (let n = 0; n < noms.length; n++) { const M = PL.murs[noms[n]], im = images[n], loin = noms[n] === 'dehors'; if (!im) { tout = false; continue; }
      const mats = matieres(texture(im, M.miroir), loin ? 'loin' : 'mur'), L = M.morceaux.slice(); if (M.ciel) L.push([[M.z[0], 1050], [M.z[1], 1050], [M.z[1], M.ciel], [M.z[0], M.ciel]]);
      for (const P of L) { const pos = [], nor = [], uv = [], I = []; for (const [h, y] of P) { pos.push(...(M.plan === 'z' ? [h, y, M.a] : [M.a, y, h])); nor.push(...(M.plan === 'z' ? [0, 0, 1] : [M.a > 0 ? -1 : 1, 0, 0])); const q = M.px(h, y); uv.push(q[0] / IL, q[1] / IH); } for (let i = 1; i < P.length - 1; i++) I.push(0, i, i + 1); maille(poser(pos, nor, uv), I, mats, loin ? 9 : 2); }
      await PC.souffle(); }
    /* les cartes peintes, une géométrie par planche, un rien devant le mur */
    if (CARTES.length) { let desc = PC.IMAGES && PC.IMAGES.planches; if (!desc) try { desc = await (await fetch(base + 'images/planches.json')).json(); } catch (e) { desc = null; }
      if (desc) for (const nom of new Set(CARTES.map((c) => c[0]))) { const im = await charge(nom), D = desc[nom]; if (!im || !D) continue; const [W, H] = D.taille, pos = [], nor = [], uv = [], I = [];
        for (const [pl, id, mur, a, y, h, penche] of CARTES) { if (pl !== nom) continue; const r = D.objets[id], M = PL.murs[mur] || PLANS[mur]; if (!r) continue; const l = h * r[2] / r[3], c = Math.cos(penche || 0), s = Math.sin(penche || 0), i0 = pos.length / 3;
          for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (i - .5) * l * (M.nz || 1), w = (j - .5) * h, du = u * c - w * s, dy = u * s + w * c; pos.push(...(M.plan === 'z' ? [a + du, y + dy, M.a + .5] : [M.a - .5, y + dy, a + du])); nor.push(...(M.plan === 'z' ? [0, 0, M.nz || 1] : [-1, 0, 0])); uv.push((r[0] + i * r[2]) / W, (r[1] + (1 - j) * r[3]) / H); } I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); }
        if (pos.length) maille(poser(pos, nor, uv), I, matieres(texture(im), 'carte'), 3); } }
    V.perdreTout(); return tout; } };
if (PC.piece) PC.piece.peintures = (V) => MURS.monter(V);
})(typeof window !== 'undefined' ? window : globalThis);
