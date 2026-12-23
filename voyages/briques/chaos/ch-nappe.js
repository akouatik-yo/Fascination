/* Le Tisserand du chaos · la nappe : une étoffe calculée (champ de réaction-diffusion), tendue dans le volume des fils.
   CH.nappe(gl) → { peindre(cam, f, o), lumiere(...), ... }. La matière est celle de `ch-etoffes.js`, dessinée telle quelle dans
   une image (seulement la partie visible, à la finesse de l'écran), puis posée en perspective sur la feuille.
   Ici s'ajoute la lumière que les deux mondes échangent : les fils éclairent l'étoffe (F.eclairer), s'y reflètent (caméra en
   miroir), et chaque passage y laisse une goutte qui s'éteint. Rien n'écrit dans le champ. */
(function (CH) {
  'use strict';
  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const BANDE = 144;
  const VS = TETE + `
uniform mat4 uVP; uniform vec3 uC, uE1, uE2, uN; uniform float uEt, uParUnite, uT, uHaut; uniform sampler2D uRelief;
out vec2 vQ, vCel; out vec3 vP;
void main(){
  ivec2 g = ivec2((gl_VertexID >> 1), gl_InstanceID + (gl_VertexID & 1)); vec2 q = vec2(g) / float(${BANDE}) * 2. - 1.;
  vec2 s = q * uEt; vCel = vec2(.5 + s.x * uParUnite, .5 - s.y * uParUnite);
  float v = textureLod(uRelief, vCel, 2.6).r;
  /* la nappe respire : une houle très lente, plus ample loin du centre où passent les fils */
  float loin = dot(q, q), houle = (sin(q.x * 4.1 + uT * .31) * .6 + sin(q.y * 3.3 - uT * .23 + q.x * 2.) * .7) * .016 * smoothstep(.1, 1., loin) - .10 * loin * loin;
  vP = uC + s.x * uE1 + s.y * uE2 + uN * (houle + uHaut * smoothstep(.1, .8, v)); vQ = q; gl_Position = uVP * vec4(vP, 1.);
}`;
  const FS = TETE + `
in vec2 vQ, vCel; in vec3 vP; out vec4 o;
uniform sampler2D uTuile, uTuileJ, uRelief, uReliefJ, uLumiere, uGouttes, uMiroir;
uniform vec4 uFen; uniform vec3 uOeil, uN, uE1, uE2; uniform vec2 uEcran, uTexel; uniform float uJumelle, uParUnite, uEt, uAmb, uVerni, uApparait, uMir, uDos, uVoile, uOurlet; uniform float uT; uniform vec3 uCle;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
void main(){
  vec2 ecran = gl_FragCoord.xy / uEcran; bool j = uJumelle > .5 && ecran.x > .5;
  float r = length(vQ), an = atan(vQ.y, vQ.x), fr = fract(sin(floor(an * 210.) * 12.9898) * 43758.5453), bord = 1. - smoothstep(.66, .97, r + .04 * sin(an * 5. + 1.) + .055 * (fr - .5) * smoothstep(.55, .9, r));      // le bord s'effile en franges
  if (uOurlet > 0.) { float fw = max(fwidth(length(vQ)), .004); bord = 1. - smoothstep(.876 - 1.6 * fw, .876, r); }      // un étage de lanterne : bord net, cousu d'un fil d'or
  if (bord <= .002) discard;
  /* la matière, prise dans la fenêtre dessinée : uFen = coin (px), côté de la fenêtre, côté de l'étoffe entière */
  vec2 t = (vec2(vCel.x, 1. - vCel.y) * uFen.w - uFen.xy) / uFen.z;
  vec3 A; vec3 h; vec2 e = uTexel * 1.2;
  if (j) { A = lin(texture(uTuileJ, t).rgb); h = vec3(texture(uReliefJ, vCel).r, texture(uReliefJ, vCel + vec2(e.x, 0.)).r - texture(uReliefJ, vCel - vec2(e.x, 0.)).r, texture(uReliefJ, vCel - vec2(0., e.y)).r - texture(uReliefJ, vCel + vec2(0., e.y)).r); }
  else { A = lin(texture(uTuile, t).rgb); h = vec3(texture(uRelief, vCel).r, texture(uRelief, vCel + vec2(e.x, 0.)).r - texture(uRelief, vCel - vec2(e.x, 0.)).r, texture(uRelief, vCel - vec2(0., e.y)).r - texture(uRelief, vCel + vec2(0., e.y)).r); }
  vec3 V = normalize(uOeil - vP); float cote = dot(V, uN) < 0. ? -1. : 1.;
  /* grands plis souples : ils ne touchent que la lumière */
  vec2 w = vQ * 3.1 + vec2(uT * .021, -uT * .015); vec2 pli = vec2(cos(w.x * 1.7 + w.y * .9 + 1.6 * sin(w.y * 1.3)), .7 * cos(w.x * .9 - w.y * 1.6 + 1.3 * sin(w.x * 1.1 + 2.))) * .17;
  vec3 N = normalize(uN * cote - (uE1 * (h.y * .85 + pli.x) + uE2 * (h.z * .85 + pli.y)));
  float moire = pow(max(dot(N, normalize(uCle + V)), 0.), 26.);
  vec2 lu = vQ * .5 + .5; vec3 L = texture(uLumiere, lu).rgb;
  /* d'où vient la lumière des fils : la pente de la tache lumineuse */
  vec2 pl = vec2(1. / 96., 0.); float gx = dot(texture(uLumiere, lu + pl).rgb - texture(uLumiere, lu - pl).rgb, vec3(1.)), gy = dot(texture(uLumiere, lu + pl.yx).rgb - texture(uLumiere, lu - pl.yx).rgb, vec3(1.));
  float force = dot(L, vec3(1.)) + 1e-3; vec3 D = normalize((uE1 * gx + uE2 * gy) / force * 2.2 + uN * cote * .55);
  float dif = .35 + .8 * max(dot(N, D), 0.), spec = pow(max(dot(N, normalize(D + V)), 0.), 38.);
  float nv = max(dot(N, V), 0.), F = .05 + .95 * pow(abs(1. - nv), 4.);
  vec3 g = j ? vec3(0.) : texture(uGouttes, lu).rgb; g = g / (1. + .55 * max(g.r, max(g.g, g.b)));
  L = L / (1. + .9 * max(L.r, max(L.g, L.b)));
  vec3 c = A * (uAmb * (.62 + .9 * pow(max(dot(N, uCle), 0.), 2.)) + 1.5 * L * dif) + (A * 1.6 + vec3(.004, .009, .016)) * moire * uVerni + L * spec * uVerni * (.35 + A * 2.) * .9;
  /* les fils se mirent dans l'étoffe vernie ; le relief casse leur reflet */
  vec2 ond = vec2(dot(N, normalize(cross(uN, V))), dot(N - uN * cote, uN)) * .05 + vec2(h.y, h.z) * .035;
  vec3 m = texture(uMiroir, ecran + ond).rgb; m = m / (1. + max(m.r, max(m.g, m.b)));
  c += m * uMir * (F * 1.4 + .10) * (.35 + .65 * uVerni) * smoothstep(1., .3, r);
  c += g * (.22 + .55 * smoothstep(.0, .6, h.x)) + A * g * 1.8;
  c = mix(c * vec3(.42, .5, .72), c, .45 + .55 * uDos * (cote > 0. ? 1. : .55));
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  float couvert = j ? 0. : smoothstep(.04, .22, textureLod(uRelief, vCel, 5.5).r);        // nue, l'étoffe est un voile ; couverte, elle cache ce qui est dessous
  float a = bord * mix(mix(uVoile, .97, couvert), .985, smoothstep(.05, .5, h.x + dot(g, vec3(.3)))) * uApparait;
  if (uOurlet > 0.) { float fil = exp(-pow(abs((r - .862) / max(.0055, .9 * fwidth(length(vQ)))), 2.)) * uOurlet * uApparait; c = mix(c, vec3(.86, .5, .2) * (.45 + .3 * sin(an * 420.) + 1.1 * L), min(1., fil)); a = max(a, fil * bord); }
  o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) * a, a);
  if (uJumelle > .5) o.rgb += vec3(.94, .77, .47) * .55 * bord * smoothstep(1.4, .3, abs(gl_FragCoord.x - uEcran.x * .5));
}`;
  /* le champ, recopié en image filtrable (relief) */
  const FS_RELIEF = TETE + 'uniform sampler2D uS; out vec4 o; void main(){ o = vec4(texelFetch(uS, ivec2(gl_FragCoord.xy), 0).g / .36, 0., 0., 1.); }';
  /* gouttes de lumière : un coeur vif qui s'éteint, un cercle qui s'ouvre */
  const VS_GOUTTE = TETE + 'layout(location=0) in vec4 aG; uniform float uTaille; uniform float uGros; out float vA, vF; void main(){ gl_Position = vec4(aG.xy, 0., 1.); vA = aG.z; vF = aG.w; gl_PointSize = clamp(uGros * uTaille * (vF > 1.5 ? 2.4 : 1.), 3., 64.); }';
  const FS_GOUTTE = TETE + 'in float vA, vF; uniform vec3 uCoul; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q); if (r > 1.) discard; float a = 1. - vA, k = (r - vA * .92) * 9.; o = vec4((exp(-r * r * 26.) * a * a * 1.1 + exp(-k * k) * a * a * .30 * (1. - r) + exp(-r * r * 5.) * a * a * .16 * (1. - r)) * uCoul * min(vF, 2.), 1.); }';

  const programmesNappe = () => [[VS, FS, 'nappe'], [null, FS_RELIEF, 'relief'], [VS_GOUTTE, FS_GOUTTE, 'gouttes']];
  CH.nappe = function (gl) {
    const C = CH.noyau.vgl(gl); let P, PR, PG, vao, vaoG, buf, lum, gou, vide, rel = new Map(), tuiles = new Map();
    const TL = 96, TG = 512; let cap = 0;
    function monter() {
      P = C.programme(VS, FS, 'nappe'); PR = C.programme(null, FS_RELIEF, 'relief'); PG = C.programme(VS_GOUTTE, FS_GOUTTE, 'gouttes'); rel = new Map(); tuiles = new Map();
      vao = gl.createVertexArray(); vaoG = gl.createVertexArray(); buf = gl.createBuffer(); cap = 0;
      gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      lum = []; gou = []; vide = C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) });
    }
    monter();
    const cibleMip = (l, h, format) => {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(l, h))) + 1, format, l, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { t: tex, f, w: l, h };
    };
    const oter = (x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } };
    const N = {
      BANDE,
      /* le relief d'un champ : à refaire quand le champ a changé */
      relief(cle, champ) {
        let r = rel.get(cle); if (!r || r.w !== champ.l) { oter(r); r = cibleMip(champ.l, champ.h, gl.RGBA16F); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); rel.set(cle, r); }
        gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); C.versCible(r); C.utiliser(PR, { uS: { t: champ.tex } }); C.plein(); gl.bindTexture(gl.TEXTURE_2D, r.t); gl.generateMipmap(gl.TEXTURE_2D); return r;
      },
      /* la fenêtre d'étoffe à dessiner : la partie de la feuille que l'on voit, à peu près à la finesse de l'écran ; ne change que par crans */
      fenetre(cam, f, w, h, cote, avant) {
        const E = f.etendue, u = f.parUnite, v = cam.vp; let x0 = 2, x1 = -2, y0 = 2, y1 = -2, dens = 0, n = 0; const foc = h / 2 / Math.tan(cam.fov / 2);
        for (let i = 0; i <= 24; i++) for (let k = 0; k <= 24; k++) {
          const a = (i / 12 - 1) * E, b = (k / 12 - 1) * E; if (a * a + b * b > E * E) continue; const p = [0, 1, 2].map((c) => f.c[c] + a * f.e1[c] + b * f.e2[c]);
          const cw = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15]; if (cw < 0.05) continue; const X = (v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / cw, Y = (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / cw; if (Math.abs(X) > 1.15 || Math.abs(Y) > 1.15) continue;
          const s = 0.5 + a * u, t = 0.5 + b * u; x0 = Math.min(x0, s); x1 = Math.max(x1, s); y0 = Math.min(y0, t); y1 = Math.max(y1, t); dens = Math.max(dens, foc / cw); n++;
        }
        if (!n) return avant || { V: cote, x: 0, y: 0, T: cote };
        const marge = E * u / 12 * 1.2; x0 -= marge; x1 += marge; y0 -= marge; y1 += marge;
        const large = Math.max(x1 - x0, y1 - y0); let V = Math.min(cote / large, dens / u * 1.5, 4096); V = Math.pow(2, Math.floor(Math.log2(V) * 4 + 1e-6) / 4);
        if (avant && avant.T === cote && Math.abs(Math.log2(V / avant.V)) < 0.6 && x0 * avant.V >= avant.x - 1 && x1 * avant.V <= avant.x + cote + 1 && y0 * avant.V >= avant.y - 1 && y1 * avant.V <= avant.y + cote + 1) return avant;
        const c = (a, b) => Math.round(((a + b) / 2 * V - cote / 2) / 32) * 32; return { V, x: c(x0, x1), y: c(y0, y1), T: cote };
      },
      /* la matière de C, dessinée dans cette fenêtre (feuille vue de face, sans inclinaison) */
      tuile(cle, etoffe, champ, fen, style, t) {
        let q = tuiles.get(cle); if (!q || q.w !== fen.T) { oter(q); q = cibleMip(fen.T, fen.T, gl.RGBA8); if (C.caps.aniso) gl.texParameterf(gl.TEXTURE_2D, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso); tuiles.set(cle, q); }
        etoffe.dessiner(champ, { cible: q.f, coin: [-fen.x - Math.round(fen.V / 2), -fen.y - Math.round(fen.V / 2)], vue: [2 * Math.round(fen.V / 2) * 2, 2 * Math.round(fen.V / 2) * 2],      // deux fois la feuille : l'étoffe se répète au-delà de ses bords
          centre: [champ.l / 2, champ.h / 2], zoom: fen.V / champ.l, style, t, incline: 0 });
        gl.bindTexture(gl.TEXTURE_2D, q.t); gl.generateMipmap(gl.TEXTURE_2D); return q;
      },
      /* les lumières tombées sur la feuille k : celle des fils et celle des gouttes (liste [x, y (−1..1), âge 0..1, force]) */
      lumieres(k, F, f, o, gouttes) {
        if (!lum[k]) { lum[k] = C.cible(TL, TL, { format: 'rgba16f' }); gou[k] = C.cible(TG, TG, { format: 'rgba16f' }); }
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
        if (F) { C.versCible(lum[k]); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); F.eclairer(f, o, lum[k]); }
        C.versCible(gou[k]); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const n = gouttes.length / 4;
        if (n) { const d = new Float32Array(gouttes); gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (d.length > cap) { cap = d.length * 2; gl.bufferData(gl.ARRAY_BUFFER, cap * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); C.melange('add'); C.utiliser(PG, { uTaille: TG, uGros: 0.075 / f.etendue, uCoul: o.couleur || [1, .74, .42] }); gl.drawArrays(gl.POINTS, 0, n); gl.bindVertexArray(null); C.melange(null); }
      },
      /* la feuille f = { c, e1, e2, n, etendue, parUnite } posée sur `cible`, mélange opaque prémultiplié */
      peindre(cam, k, f, o) {
        const r = rel.get(o.cle), q = tuiles.get(o.cle), rj = rel.get('jumelle'), qj = tuiles.get('jumelle'), ju = o.jumelle && rj && qj;
        gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); C.melange('premult'); gl.bindVertexArray(vao);
        C.utiliser(P, { uVP: cam.vp, uC: f.c, uE1: f.e1, uE2: f.e2, uN: f.n, uEt: f.etendue, uParUnite: f.parUnite, uT: o.t, uHaut: o.relief === undefined ? 0.006 : o.relief, uTuile: q, uRelief: r, uTuileJ: ju ? qj : q, uReliefJ: ju ? rj : r, uLumiere: lum[k], uGouttes: gou[k], uMiroir: o.miroir || vide,
          uFen: [o.fen.x, o.fen.y, o.fen.T, o.fen.V], uOeil: cam.oeil, uEcran: [o.w, o.h], uTexel: [1 / r.w, 1 / r.h], uJumelle: ju ? 1 : 0, uAmb: o.ambiance === undefined ? 0.55 : o.ambiance, uVerni: o.verni === undefined ? 0.6 : o.verni, uApparait: o.apparait === undefined ? 1 : o.apparait, uMir: o.miroir ? 1 : 0, uDos: 1, uT: o.t, uCle: CH.noyau.vec.unit([0, 1, 2].map((i) => -0.5 * cam.droite[i] + 0.8 * cam.haut[i] - 0.45 * cam.avant[i])), uVoile: o.voile === undefined ? 0.86 : o.voile, uOurlet: o.ourlet || 0 });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (BANDE + 1), BANDE); gl.bindVertexArray(null); C.melange(null);
      },
      /* la même caméra, vue dans le miroir de la feuille */
      miroir(cam, f) {
        const n = f.n, d = CH.noyau.vec.scal(n, f.c), refl = (p) => { const k = 2 * (CH.noyau.vec.scal(n, p) - d); return p.map((x, i) => x - k * n[i]); }, dir = (u) => { const k = 2 * CH.noyau.vec.scal(n, u); return u.map((x, i) => x - k * n[i]); };
        const v = cam.vp, m = new Float32Array(16), R = [[1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2]], [-2 * n[1] * n[0], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2]], [-2 * n[2] * n[0], -2 * n[2] * n[1], 1 - 2 * n[2] * n[2]]];
        for (let l = 0; l < 4; l++) { for (let c = 0; c < 3; c++) m[c * 4 + l] = v[l] * R[0][c] + v[4 + l] * R[1][c] + v[8 + l] * R[2][c]; m[12 + l] = v[12 + l] + 2 * d * (v[l] * n[0] + v[4 + l] * n[1] + v[8 + l] * n[2]); }
        return Object.assign({}, cam, { vp: m, oeil: refl(cam.oeil), droite: dir(cam.droite), haut: dir(cam.haut), avant: dir(cam.avant) });
      },
      restaurer: monter,
      detruire() { for (const x of [...rel.values(), ...tuiles.values()]) oter(x); for (const x of [...lum, ...gou, vide, P, PR, PG]) if (x) C.liberer(x); gl.deleteVertexArray(vao); gl.deleteVertexArray(vaoG); gl.deleteBuffer(buf); }
    };
    return N;
  };
  CH.nappe.programmes = programmesNappe;
})(window.CH);
