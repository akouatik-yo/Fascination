/* Le Tisserand du chaos · les traversées : une section de Poincaré dans le volume.
   Une feuille est placée dans l'attracteur ; chaque fois qu'une trajectoire la franchit dans le sens choisi, elle y laisse un point.
   On compare la distance signée au plan entre deux pas de Runge-Kutta ; au changement de signe, le point est estimé par
   interpolation linéaire entre les deux états. Les fils sont ceux de `CH.fils`, les équations celles de `CH.systemes`.
   Le relevé : 65 536 autres trajectoires, mêmes équations, même méthode et même pas, suivies par la carte graphique (32 bits) ;
   leurs passages s'ajoutent dans un compte flottant, tiré en logarithme comme la dentelle. De près, le compte recommence
   dans la fenêtre choisie : une ligne se révèle être un feuilleté de lignes (H. Poincaré, 1892 ; M. Hénon, 1976).
   CH.section (la géométrie et le dessin de la feuille) sert aussi au couplage. */
(function (CH) {
  'use strict';
  const N = CH.noyau;

  /* ── la feuille : centre et normale en coordonnées monde, carré de demi-côté `demi` ── */
  function feuille(o) {
    const F = { c: o.c.slice(), az: o.az, el: o.el, demi: o.demi, sens: o.sens === undefined ? 1 : o.sens, n: [0, 0, 1], e1: [1, 0, 0], e2: [0, 1, 0] };
    F.maj = () => {
      const ce = Math.cos(F.el);
      F.n = [ce * Math.sin(F.az), Math.sin(F.el), ce * Math.cos(F.az)];
      F.e1 = [Math.cos(F.az), 0, -Math.sin(F.az)];
      F.e2 = N.vec.croix(F.n, F.e1);
      return F;
    };
    /* p0 → p1 traversent-ils dans le sens choisi (0 : les deux sens) ? rend [s, t] (−demi..demi) dans `out`, ou null */
    F.traverse = (p0, p1, out) => {
      const n = F.n, c = F.c;
      const d0 = (p0[0] - c[0]) * n[0] + (p0[1] - c[1]) * n[1] + (p0[2] - c[2]) * n[2];
      const d1 = (p1[0] - c[0]) * n[0] + (p1[1] - c[1]) * n[1] + (p1[2] - c[2]) * n[2];
      if (!(F.sens > 0 ? d0 < 0 && d1 >= 0 : F.sens < 0 ? d0 > 0 && d1 <= 0 : (d0 < 0) !== (d1 < 0))) return null;
      const k = d0 / (d0 - d1);
      const x = p0[0] + (p1[0] - p0[0]) * k - c[0], y = p0[1] + (p1[1] - p0[1]) * k - c[1], z = p0[2] + (p1[2] - p0[2]) * k - c[2];
      const s = x * F.e1[0] + y * F.e1[1] + z * F.e1[2], t = x * F.e2[0] + y * F.e2[1] + z * F.e2[2];
      if (Math.abs(s) > F.demi || Math.abs(t) > F.demi) return null;
      out[0] = s; out[1] = t; return out;
    };
    F.point = (s, t) => [0, 1, 2].map((i) => F.c[i] + s * F.e1[i] + t * F.e2[i]);
    return F.maj();
  }

  /* les sections préparées : un point du système, une normale, un sens */
  const SECTIONS = {
    lorenz: { c: [0, 0, 27], az: 0, el: Math.PI / 2, demi: 0.95, sens: -1, phrase: 'à la hauteur des deux yeux du papillon, en descendant', coef: ['rho', 4] },
    rossler: { c: [-5.5, 0, 3], az: 0, el: 0, demi: 0.5, sens: 1, phrase: 'en travers du ruban, avant qu’il ne s’élève', coef: ['c', 0.9] },
    thomas: { c: null, az: 0.75 * Math.PI, el: Math.asin(1 / Math.sqrt(3)), demi: 0.95, sens: 1, phrase: 'selon son axe de symétrie : une fleur à trois bras, et trois autres dans l’autre sens', coef: ['b', 0.025] },
    jetstream: { c: null, az: 0, el: Math.PI / 2, demi: 1.05, sens: -1, phrase: 'le grand vent en son milieu : un feuillage replié sans fin' },
    halvorsen: { c: null, az: 0.75 * Math.PI, el: Math.asin(1 / Math.sqrt(3)), demi: 1.05, sens: 0, phrase: 'en travers de son axe : trois bras en spirale' },
    aizawa: { c: null, az: 0, el: Math.PI / 2, demi: 1.05, sens: 0, phrase: 'par le milieu : un grand cercle, et le puits en son centre' }
  };
  function sectionDe(id) {
    const S = CH.systemes[id], d = SECTIONS[id] || { c: null, az: 0, el: Math.PI / 2, demi: 1, sens: 1 };
    return feuille({ c: N.monde(S, d.c || S.centre), az: d.az, el: d.el, demi: d.demi, sens: d.sens });
  }

  /* la vue qui montre une feuille comme une table : à `haut` radians au-dessus d'elle, en tournant de `tour`, l'horizon redressé */
  function vueSur(n, haut, tour, autres) {
    const v = N.vec, a = v.unit(Math.abs(n[1]) > 0.999 ? [1, 0, 0] : v.croix([0, 1, 0], n)), b = v.croix(n, a), e = [0, 1, 2].map((i) => Math.sin(haut) * n[i] + Math.cos(haut) * (Math.cos(tour) * a[i] + Math.sin(tour) * b[i]));
    const x = v.unit(v.croix([0, 1, 0], e)), y = v.croix(e, x); return Object.assign({ azimut: Math.atan2(e[0], e[2]), elevation: Math.asin(e[1]), roulis: Math.atan2(-v.scal(n, x), v.scal(n, y)) }, autres);
  }

  /* ── dessin de la feuille et de ses points, par-dessus les fils ── */
  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aT;
uniform mat4 uVP; uniform float uFocale; out vec4 vC;
void main(){ gl_Position = uVP * vec4(aP, 1.); gl_PointSize = clamp(aT * uFocale / max(gl_Position.w, .1), 1., 64.); vC = aC; }`;
  const FS = `#version 300 es
precision mediump float; in vec4 vC; uniform int uRond; out vec4 o;
void main(){ float a = 1.; if (uRond == 1){ vec2 q = gl_PointCoord*2. - 1.; a = max(0., 1. - dot(q,q)); a *= a; } o = vec4(vC.rgb * vC.a * a, 1.); }`;
  function peintre(gl) {
    let P, vao, buf, U, data = new Float32Array(8 * 4096);
    function monter() {
      const C = N.vgl(gl); P = C.programme(VS, FS, 'feuille'); const p = P.p || P;
      U = { vp: gl.getUniformLocation(p, 'uVP'), f: gl.getUniformLocation(p, 'uFocale'), r: gl.getUniformLocation(p, 'uRond') };
      vao = gl.createVertexArray(); buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      [[0, 3, 0], [1, 4, 12], [2, 1, 28]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
      gl.bindVertexArray(null);
    }
    monter();
    let n = 0;
    return {
      vider() { n = 0; },
      sommet(p, r, g, b, a, taille) {
        if (8 * (n + 1) > data.length) { const d = new Float32Array(data.length * 2); d.set(data); data = d; }
        const k = 8 * n++; data[k] = p[0]; data[k + 1] = p[1]; data[k + 2] = p[2]; data[k + 3] = r; data[k + 4] = g; data[k + 5] = b; data[k + 6] = a; data[k + 7] = taille || 0;
      },
      tirer(cam, hauteurPx, mode) {
        if (!n) return;
        gl.useProgram(P.p || P); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, 8 * n), gl.DYNAMIC_DRAW);
        gl.uniformMatrix4fv(U.vp, false, cam.vp); gl.uniform1f(U.f, hauteurPx / 2 / Math.tan(cam.fov / 2)); gl.uniform1i(U.r, mode === 'points' ? 1 : 0);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(mode === 'points' ? gl.POINTS : mode === 'lignes' ? gl.LINES : gl.TRIANGLES, 0, n);
        gl.disable(gl.BLEND); gl.bindVertexArray(null); n = 0;
      },
      /* la feuille : un voile, un cadre, un quadrillage discret */
      voile(f, cam, h, force) {
        const d = f.demi, q = [f.point(-d, -d), f.point(d, -d), f.point(d, d), f.point(-d, d)];
        this.vider(); for (const i of [0, 1, 2, 0, 2, 3]) this.sommet(q[i], 0.55, 0.66, 1, 0.055 * (force || 1)); this.tirer(cam, h, 'triangles');
        for (let i = 0; i < 4; i++) { this.sommet(q[i], 0.94, 0.77, 0.47, 0.55); this.sommet(q[(i + 1) % 4], 0.94, 0.77, 0.47, 0.55); }
        for (let k = 1; k < 4; k++) { const u = -d + 2 * d * k / 4; for (const p of [f.point(u, -d), f.point(u, d), f.point(-d, u), f.point(d, u)]) this.sommet(p, 0.6, 0.7, 1, 0.08); }
        this.tirer(cam, h, 'lignes');
      },
      restaurer: monter,
      detruire() { gl.deleteBuffer(buf); gl.deleteVertexArray(vao); }
    };
  }

  /* ── des trajectoires qui avancent et signalent leurs passages ── */
  function troupe(sys, n, graine, p) { const g = troupeEnTranches(sys, n, graine, p); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  function* troupeEnTranches(sys, n, graine, p) {
    const al = N.alea(graine), etats = [], x = sys.depart.slice();
    for (let k = 0; k < 3000; k++) sys.pas(x, sys.dt, p);
    for (let i = 0; i < n; i++) {
      /* chaque trajectoire a son propre départ, à peine écarté : sans cela elles parcourraient toutes le même chemin */
      const y = x.map((v) => v + (al() - 0.5) * 0.04 * sys.rayon);
      for (let k = 0, m = 2500 + ((al() * 500) | 0); k < m; k++) sys.pas(y, sys.dt, p);
      if (!sys.sain(y)) for (let c = 0; c < 3; c++) y[c] = sys.depart[c];
      etats.push({ e: y, m: N.monde(sys, y), depuis: -1e9 });
      if (i % 6 === 5) yield;
    }
    const avant = [0, 0, 0], st = [0, 0];
    return {
      etats,
      /* un pas pour la trajectoire i ; surPassage(s, t, temps depuis le passage précédent) ; pour une liste de feuilles : surPassage(k, s, t) */
      pas(i, f, p2, surPassage) {
        const q = etats[i]; avant[0] = q.m[0]; avant[1] = q.m[1]; avant[2] = q.m[2];
        sys.pas(q.e, sys.dt, p2); q.depuis += sys.dt;
        if (!sys.sain(q.e)) { for (let c = 0; c < 3; c++) q.e[c] = sys.depart[c]; N.monde(sys, q.e, q.m); q.depuis = 0; return false; }
        N.monde(sys, q.e, q.m);
        if (Array.isArray(f)) { for (let k = 0; k < f.length; k++) if (f[k].traverse(avant, q.m, st)) surPassage(k, st[0], st[1]); }
        else if (f && f.traverse(avant, q.m, st)) { surPassage(st[0], st[1], q.depuis); q.depuis = 0; }
        return true;
      }
    };
  }

  CH.section = { vueSur, feuille, sectionDe, SECTIONS, peintre, troupe, troupeEnTranches };


  /* ── le relevé : des trajectoires par dizaines de milliers, et le compte de leurs passages ── */
  const PREC = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const COTE_R = 256, PAS_R = 8;
  const fsPas = (glsl) => PREC + `
uniform sampler2D uS; uniform float p[6]; uniform float uDt, uRayon; uniform vec3 uCentre, uC, uN, uE1, uE2; uniform int uSens;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oT;
vec3 F(vec3 v){ float x = v.x, y = v.y, z = v.z; return ${glsl}; }
vec3 monde(vec3 v){ vec3 q = (v - uCentre) / uRayon; return vec3(q.x, q.z, -q.y); }
void main(){
  vec4 s = texelFetch(uS, ivec2(gl_FragCoord.xy), 0); vec3 v = s.xyz, m = monde(v) - uC; float d = dot(m, uN), t = s.w; oT = vec4(0.);
  for (int i = 0; i < ${PAS_R}; i++){
    vec3 a = F(v), b = F(v + .5 * uDt * a), c = F(v + .5 * uDt * b), e = F(v + uDt * c); v += uDt / 6. * (a + 2. * b + 2. * c + e); t += uDt;
    vec3 n = monde(v) - uC; float d1 = dot(n, uN);
    if (uSens > 0 ? d < 0. && d1 >= 0. : uSens < 0 ? d > 0. && d1 <= 0. : (d < 0.) != (d1 < 0.)) { vec3 q = mix(m, n, d / (d - d1)); oT = vec4(dot(q, uE1), dot(q, uE2), t, d1 > d ? 1. : 2.); t = 0.; }
    m = n; d = d1;
  }
  if (!(dot(v, v) < 1e8)) { v = uCentre + vec3(.1, .2, .3) * uRayon * fract(gl_FragCoord.x * .137); t = -1e6; oT = vec4(0.); }
  o = vec4(v, t);
}`;
  const VS_POSE = PREC + `
uniform sampler2D uT; uniform vec4 uFen; uniform vec2 uTaille, uRet; uniform int uTour; out vec4 vC;
void main(){ vec4 q = texelFetch(uT, ivec2(gl_VertexID % ${COTE_R}, gl_VertexID / ${COTE_R}), 0); gl_PointSize = 1.; if (q.w < .5) { gl_Position = vec4(2., 2., 2., 1.); vC = vec4(0.); return; }
  vec2 g = fract(vec2(.754877666, .569840291) * float((gl_VertexID + uTour * 7919) % 65536)) - .5;
  gl_Position = vec4((q.xy - uFen.xy) * uFen.zw + g * 2.2 / uTaille, 0., 1.); float r = clamp(.5 + (q.z - uRet.x) / (3. * uRet.y), 0., 1.); vC = vec4(1., q.z < 0. || q.z > 1e4 ? .5 : r, q.w - 1., 0.); }`;
  const FS_POSE = PREC + 'in vec4 vC; out vec4 o; void main(){ o = vC; }';
  const FS_VERSE = PREC + 'uniform sampler2D uA, uB; uniform float uGarde; out vec4 o; void main(){ ivec2 q = ivec2(gl_FragCoord.xy); o = texelFetch(uA, q, 0) * uGarde + texelFetch(uB, q, 0); }';
  /* lecture du compte : densité en logarithme, couleur selon le temps de retour ou le sens du passage */
  const TIRE = `
uniform sampler2D uD; uniform float uN, uExpo; uniform int uCoul; uniform vec3 uPal[4]; uniform vec2 uTD;
vec3 rampe(float t){ t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(uPal[0], uPal[1], t) : t < 2. ? mix(uPal[1], uPal[2], t - 1.) : mix(uPal[2], uPal[3], t - 2.); }
float ton(float n){ return log(1. + n * uN * uExpo) / log(1. + 300. * uExpo); }
vec3 encre(vec4 s){ float n = max(s.x, 1e-4), t = ton(s.x); vec3 c = uCoul == 1 ? mix(uPal[1], uPal[3], s.z / n) : uCoul == 2 ? mix(uPal[2], uPal[3], .3) : rampe(s.y / n); c = mix(c, vec3(1., .96, .88), .55 * smoothstep(.7, 1.25, t)); return pow(c, vec3(1.15)) * pow(min(t, 1.7), 1.35) * 1.9; }
`;
  const FS_PLAT = PREC + TIRE + `in vec2 vUv; out vec4 o; uniform sampler2D uH; uniform float uT, uFondu;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ ivec2 g = ivec2(gl_FragCoord.xy); vec4 s = vec4(0.); for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) s += texelFetch(uD, g + ivec2(i, j), 0) * exp(-float(i * i + j * j) * .55) * .5; vec3 c = encre(s) + texture(uH, vUv).rgb * .22; c = c / (1. + max(c.r, max(c.g, c.b)) * .2); vec2 q = vUv - .5; c = c * uFondu + vec3(.0008, .0012, .0034) + uPal[0] * .02 * exp(-dot(q, q) * 5.); o = vec4(pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(uT) * 71.) - .5) / 220., 1.); }`;
  const FS_LUEUR = PREC + TIRE + 'in vec2 vUv; out vec4 o; void main(){ vec2 p = vUv * uTD; vec4 s = vec4(0.); for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) s += texelFetch(uD, clamp(ivec2(p) + ivec2(i, j), ivec2(0), ivec2(uTD) - 1), 0); o = vec4(encre(s * .5) * .8, 1.); }';
  /* la feuille dans le volume : une plaque de verre sombre qui garde les passages */
  const VS_FEUILLE = PREC + 'uniform mat4 uVP; uniform vec3 uC, uE1, uE2; uniform float uDemi; out vec2 vQ; void main(){ vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = uVP * vec4(uC + uDemi * (vQ.x * uE1 + vQ.y * uE2), 1.); }';
  const FS_FEUILLE = PREC + `in vec2 vQ; out vec4 o; uniform sampler2D uImage, uLum; uniform float uApparait;
void main(){ vec2 f = fwidth(vQ), a = (1. - abs(vQ)) / f; float fil = smoothstep(1.9, .7, min(a.x, a.y)); vec2 g = abs(fract(vQ * 4. + .5) - .5) / (f * 4.); float gr = max(1. - g.x, 1. - g.y);
  vec3 l = texture(uLum, vQ * .5 + .5).rgb; l = l / (1. + max(l.r, max(l.g, l.b)));
  vec3 c = texture(uImage, vQ * .5 + .5).rgb * 2.6 + vec3(.006, .010, .024) + l * vec3(.10, .12, .17) + vec3(.03, .045, .09) * max(gr, 0.) * .35 + vec3(.94, .77, .47) * fil * .42; c = c / (1. + .15 * c);
  float voile = .52 * uApparait; o = vec4(pow(c, vec3(1. / 2.2)) * uApparait, voile); }`;

  const FS_CRETE = PREC + `uniform sampler2D uD; uniform vec2 uTD; out vec4 o; void main(){ vec2 c = uTD / 24.; ivec2 b = ivec2(floor(gl_FragCoord.xy) * c); float m = 0.; for (int j = 0; j < 12; j++) for (int i = 0; i < 12; i++) m = max(m, texelFetch(uD, b + ivec2((vec2(i, j) + .5) * c / 12.), 0).x); o = vec4(m, 0., 0., 1.); }`;

  function relever(gl, C) {
    let crete = null, PCr = null, mesure = 0, niveau = 0; let S = null, pas = null, idPas = '', pose, verse, B, D, w = 0, h = 0, recolte = 0, tour = 0, sys, p, temps = 0;
    function monter() { pose = C.programme(VS_POSE, FS_POSE, 'traversées : pose'); verse = C.programme(null, FS_VERSE, 'traversées : compte'); PCr = C.programme(null, FS_CRETE, 'traversées : crête'); crete = null; S = null; pas = null; idPas = ''; B = D = null; if (w) { const a = w, b = h; w = 0; Q.taille(a, b); } }
    const Q = {
      get D() { return D; }, get recolte() { return recolte; }, get temps() { return temps; }, monter,
      taille(a, b) { if (a === w && b === h && D) return; w = a; h = b; if (B) C.liberer(B); if (D) C.liberer(D); B = C.cible(w, h, { format: 'rgba16f', filtre: 'proche' }); D = C.double(w, h, { format: 'rgba32f', filtre: 'proche' }); recolte = 0; },
      /* départs : des états pris le long d'une trajectoire de référence, en double précision */
      peupler(s, pp) {
        sys = s; p = pp; const n = COTE_R * COTE_R, d = new Float32Array(n * 4), al = N.alea(21); let x = s.depart.slice(), fait = 0;
        for (const dep of [s.depart, s.depart2 || s.depart]) { x = dep.slice(); for (let k = 0; k < 3000; k++) s.pas(x, s.dt, p); for (let i = 0; i < n / 2; i++, fait++) { for (let k = 0; k < 3; k++) s.pas(x, s.dt, p); if (!s.sain(x)) x = dep.slice(); for (let c = 0; c < 3; c++) d[fait * 4 + c] = x[c] + (al() - 0.5) * 2e-3 * s.rayon; d[fait * 4 + 3] = -1e6; } }
        if (idPas !== s.id) { if (pas) C.liberer(pas); pas = C.programme(null, fsPas(s.glsl), 'traversées : ' + s.id); idPas = s.id; }
        if (!S) { S = []; for (let k = 0; k < 2; k++) S.push(C.cible(COTE_R, COTE_R, { format: 'rgba32f', filtre: 'proche' })); S.t = C.cible(COTE_R, COTE_R, { format: 'rgba32f', filtre: 'proche' }); S.f = S.slice(0, 2).map((c) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, S.t.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return f; }); S.k = 0; }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S[S.k].t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COTE_R, COTE_R, gl.RGBA, gl.FLOAT, d); Q.vider(); temps = 0;
      },
      lois(pp) { p = pp; },
      vider() { recolte = 0; niveau = 0; mesure = 0; },
      /* l'exposition suit la densité vraiment trouvée : la crête des endroits touchés, relue de temps en temps */
      exposer() {
        if (mesure-- > 0 && niveau) return niveau * recolte; mesure = 14; if (!crete) crete = C.cible(24, 24, { format: 'rgba32f', filtre: 'proche' }); C.passe(PCr, crete, { uD: D.lire, uTD: [w, h] });
        const v = C.lire(crete), l = []; for (let i = 0; i < v.length; i += 4) if (v[i] > 0) l.push(v[i]); l.sort((a, b) => a - b); const c = l.length ? l[(l.length * 0.8) | 0] : 1; niveau = Math.max(1e-9, c / Math.max(1e-6, recolte)); return Math.max(c, 1);
      },
      /* n paquets de PAS_R pas ; fen = [cx, cy, échelle x, échelle y] : la fenêtre de la feuille que l'on compte */
      avancer(n, f, fen, garde, retour) {
        if (!pas || !D) return; const P6 = new Float32Array(6); P6.set(Array.from(p).slice(0, 6)); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); C.versCible(B); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); C.melange(null);
        for (let i = 0; i < n; i++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, S.f[1 - S.k]); gl.viewport(0, 0, COTE_R, COTE_R); C.melange(null);
          C.utiliser(pas, { uS: S[S.k], p: P6, uDt: sys.dt, uRayon: sys.rayon, uCentre: sys.centre, uC: f.c, uN: f.n, uE1: f.e1, uE2: f.e2, uSens: f.sens }); C.plein(); S.k = 1 - S.k; tour++; temps += PAS_R * sys.dt;
          C.versCible(B); C.melange('add'); C.utiliser(pose, { uT: S.t, uFen: fen, uTaille: [w, h], uRet: retour, uTour: tour }); gl.bindVertexArray(null); gl.drawArrays(gl.POINTS, 0, COTE_R * COTE_R); C.melange(null);
        }
        C.passe(verse, D, { uA: recolte ? D.lire : B, uB: B, uGarde: recolte ? garde : 0 }); recolte = (recolte ? recolte * garde : 0) + n * COTE_R * COTE_R * PAS_R * sys.dt;
      },
      detruire() { for (const x of [crete, PCr, pas, pose, verse, B, D, ...(S ? [S[0], S[1], S.t] : [])]) if (x) C.liberer(x); if (S) S.f.forEach((f) => gl.deleteFramebuffer(f)); }
    };
    monter(); return Q;
  }

  const I = (d) => '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const OUTILS = [
    ['tourner', 'Tourner', I('<path d="M4 12a8 8 0 1 0 3-6M4 4v5h5"/>')],
    ['deplacer', 'Glisser la feuille', I('<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>')],
    ['orienter', 'Pencher', I('<path d="M5 17L19 7M5 7v10h14"/>')]
  ];
  const ORDRE = ['jetstream', 'lorenz', 'halvorsen', 'thomas', 'aizawa', 'rossler'];
  const NT = 84, POINTS = 320, IMAGE = 768;

  const FS_IMAGE = PREC + TIRE + 'in vec2 vUv; out vec4 o; void main(){ ivec2 g = ivec2(gl_FragCoord.xy); vec4 s = vec4(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texelFetch(uD, clamp(g + ivec2(i, j), ivec2(0), ivec2(uTD) - 1), 0) * .4; o = vec4(encre(s), 1.); }';
  CH.bancs.traversees = {
    partagee: true,
    programmes: () => { const s = CH.systemes.jetstream; return [...CH.fils.programmes(), [VS, FS, 'feuille'], [VS_POSE, FS_POSE, 'traversées : pose'], [null, FS_VERSE, 'traversées : compte'], [null, FS_CRETE, 'traversées : crête'],
      [null, fsPas(s.glsl), 'traversées : ' + s.id], [null, FS_PLAT, 'feuille à plat'], [null, FS_LUEUR, 'feuille : lueur'], [VS_FEUILLE, FS_FEUILLE, 'feuille dans le volume'], [null, FS_IMAGE, 'feuille : image']]; },
    id: 'traversees', nom: 'Les traversées', phrase: 'une feuille garde la trace de chaque passage',
    creer(hote, ctx) {
      const P = N.partage(), gl = P.gl, cv = P.canvas, C = N.vgl(gl), hexLin = CH.fils.hexLin; P.prendre(hote);
      const F = CH.fils.creer(gl, { fils: NT, points: POINTS }), Q = relever(gl, C), R = CH.fils.regard(hote, ctx, Object.assign({ balance: 0.45 }, CH.systemes.jetstream.vue)), J = CH.fils.juge();
      const T = window.TIRAGE.creer(C, { niveaux: 5 });
      let PP, PL, PF, PI, lueur = null, image = null, lum = null, vao, S = 'jetstream', sys, p, f, visibles, L = 2, H = 2, dim = { w: 2, h: 2 }, pause = false, eveil = true, t = 0, outil = 'tourner', q = J.lire(ctx, 0);
      let couleur = 'retour', voirV = 'volume', vitesse = 1, expo = 1, total = 0, sim = 0, temps = 0, apparait = 0, fondu = 0, bouge = 0, vifs = [], rN = 0, rS = 0, rS2 = 0, tauxT = 0;
      const chantier = N.chantier();
      const plat = { x: 0, y: 0, z: 1 }; let boite = { x: 0, y: 0, l: 1, h: 1, a: 0 };
      const COUL = { retour: 0, sens: 1, unie: 2 };
      function monter() {
        PP = C.programme(null, FS_PLAT, 'feuille à plat'); PL = C.programme(null, FS_LUEUR, 'feuille : lueur'); PF = C.programme(VS_FEUILLE, FS_FEUILLE, 'feuille dans le volume');
        PI = C.programme(null, FS_IMAGE, 'feuille : image'); vao = gl.createVertexArray(); lueur = image = lum = null;
      }
      monter();
      const noter = (s, u, r) => { total++; if (r > 0 && r < 1e5) { rN++; rS += r; rS2 += r * r; } vifs.push(s, u, t); };
      const retour = () => { const m = rN ? rS / rN : 1, e = rN ? Math.sqrt(Math.max(1e-6, rS2 / rN - m * m)) : 1; return [m, e]; };
      function filer() {
        for (let i = 0; i < NT; i++) { for (let k = 0; k < sys.couture; k++) { if (!visibles.pas(i, f, p, noter)) F.couper(i); } const e = visibles.etats[i]; F.ajouter(i, e.m[0], e.m[1], e.m[2], sys.vitesse(e.e, p)); }
        sim++; tauxT += NT * sys.couture * sys.dt;
      }
      function choisir(id) {
        S = id; sys = CH.systemes[id]; p = sys.defauts(); f = sectionDe(id); F.vider(); F.palette(sys.soie); sim = 0; temps = 0; total = 0; rN = rS = rS2 = 0; tauxT = 0; vifs = [];
        for (let i = 0; i < NT; i++) F.habiller(i, { eclat: 0.3 + 0.7 * ((i * 0.618) % 1), gros: 0.7 + 0.5 * ((i * 0.377) % 1) });
        R.cadrer(Object.assign(vueSur(f.n, 0.62, S === 'lorenz' ? 2.1 : 1.0, { debord: 0.98 }), { portrait: vueSur(f.n, 0.8, S === 'lorenz' ? 2.1 : 1.0, { debord: 0.86 }) }));
        plat.x = plat.y = 0; plat.z = 1; chantier.lancer(tisser());
      }
      /* le chemin déjà parcouru, le relevé, le cadrage : par tranches */
      function* tisser() {
        visibles = yield* troupeEnTranches(sys, NT, 4, p);
        for (let k = 0; k < POINTS; k++) { filer(); if (k % 4 === 3) yield; } temps = sim * sys.couture * sys.dt; Q.peupler(sys, p); yield;
        R.nuage((i, o) => { const d = F.donnees, k = (((i * 37) % NT) * POINTS + (i * 101) % POINTS) * 4; o[0] = d[k]; o[1] = d[k + 1]; o[2] = d[k + 2]; return true; });
        yield* encadrerEnTranches(); apparait = fondu = 0; if (dim.w > 2) for (let k = 0; k < 6; k++) { yield; prechauffer(1); }
      }
      /* la figure vue à plat : bornes mesurées sur des passages calculés en double précision, tournées si l'écran y gagne */
      function encadrer() { const g = encadrerEnTranches(); while (!g.next().done); }
      function* encadrerEnTranches() {
        const e = yield* troupeEnTranches(sys, 12, 9, p), X = [], Y = []; const but = S === 'thomas' ? 30000 : 9000; for (let i = 0; i < 12; i++) for (let k = 0; k < but; k++) { if (k % 1500 === 1499) yield; e.pas(i, f, p, (s, u) => { X.push(s); Y.push(u); }); }
        if (X.length < 12) { boite = { x: 0, y: 0, l: 2 * f.demi, h: 2 * f.demi, a: 0 }; return; }
        const b = (a) => { const c = Math.cos(a), s = Math.sin(a); const A = Float32Array.from(X, (x, i) => c * x - s * Y[i]).sort(), B2 = Float32Array.from(X, (x, i) => s * x + c * Y[i]).sort(), n = X.length - 1, g = 0.03; return [A[(g * n) | 0], A[((1 - g) * n) | 0], B2[(g * n) | 0], B2[((1 - g) * n) | 0]]; };
        let mieux = null; for (let k = 0; k < 24; k++) { yield; const a = k * Math.PI / 24, r = b(a), e2 = Math.min(L / Math.max(0.05, r[1] - r[0]), H * 0.8 / Math.max(0.05, r[3] - r[2])); if (!mieux || e2 > mieux.e * (k ? 1.04 : 1)) mieux = { e: e2, a, r }; }
        const r = mieux.r, x = (r[0] + r[1]) / 2, y = (r[2] + r[3]) / 2, c = Math.cos(-mieux.a), s = Math.sin(-mieux.a); boite = { x: c * x - s * y, y: s * x + c * y, l: Math.max(0.06, r[1] - r[0]), h: Math.max(0.06, r[3] - r[2]), a: mieux.a };
      }
      /* la feuille tourne avec la vue à plat : on tourne ses deux axes, pas les points */
      function axes(a) { const c = Math.cos(a), s = Math.sin(a); return { c: f.c, n: f.n, sens: f.sens, e1: [0, 1, 2].map((i) => c * f.e1[i] - s * f.e2[i]), e2: [0, 1, 2].map((i) => s * f.e1[i] + c * f.e2[i]) }; }
      function fenetre() {        // ce que l'on compte : [cx, cy, échelle x, échelle y], et la feuille orientée
        if (voirV === 'volume') return { g: f, fen: [0, 0, 1 / f.demi, 1 / f.demi] };
        const m = ctx.marges(), libre = 1 - 0.6 * (m.haut + m.bas) / H, k = Math.min(L * 0.84 / boite.l, H * libre * 0.86 / boite.h) * plat.z, c = Math.cos(boite.a), s = Math.sin(boite.a), x = c * boite.x - s * boite.y + plat.x, y = s * boite.x + c * boite.y + plat.y - 0.3 * (m.bas - m.haut) / k;
        return { g: axes(boite.a), fen: [x, y, 2 * k / L, 2 * k / H], k };
      }
      function vider() { Q.vider(); }
      function tailler() {
        dim = P.tailler(L, H, window.devicePixelRatio || 1, Math.sqrt(q.echelle)); F.taille(dim.w, dim.h); const vol = voirV === 'volume', a = vol ? IMAGE : dim.w, b = vol ? IMAGE : dim.h; Q.taille(a, b);
        if (!lueur || lueur.w !== a >> 1 || lueur.h !== b >> 1) { if (lueur) C.liberer(lueur); lueur = C.cible(a >> 1, b >> 1, { format: 'rgba16f' }); T.taille(lueur.w, lueur.h); }
      }
      function prechauffer(n) { if (n === undefined && chantier.enCours) return; const z = fenetre(); for (let k = 0; k < (n || 6); k++) Q.avancer(10, z.g, z.fen, 1, retour()); }
      function releve(n) { const z = fenetre(); Q.avancer(n, z.g, z.fen, bouge > 0 ? 0.82 : 1, retour()); }
      const teinte = () => { return { uD: Q.D.lire, uTD: [Q.D.w, Q.D.h], uN: 60 / Q.exposer(), uExpo: expo * 1.2, uCoul: COUL[couleur], uPal: sys.soie.map(hexLin).flat() }; };
      function peindrePlat(cible) { const u = teinte(); C.passe(PL, lueur, u); const ha = T.halo(lueur, { poids: [0.5, 0.8, 1, 0.8, 0.6] }); C.versCible(null); gl.bindFramebuffer(gl.FRAMEBUFFER, cible || null); gl.viewport(0, 0, dim.w, dim.h); C.melange(null); C.utiliser(PP, Object.assign(u, { uH: ha, uT: t, uFondu: fondu })); C.plein(); gl.bindVertexArray(null); }
      function peindreVolume(cam, cible) {
        const u = teinte(); if (!image) { const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA16F, IMAGE, IMAGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (C.caps.aniso) gl.texParameterf(gl.TEXTURE_2D, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); image = { t: tex, f: fb, w: IMAGE, h: IMAGE }; }
        C.passe(PI, image, u); gl.bindTexture(gl.TEXTURE_2D, image.t); gl.generateMipmap(gl.TEXTURE_2D);
        if (!lum) lum = C.cible(96, 96, { format: 'rgba16f' }); C.versCible(lum); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); F.eclairer({ c: f.c, e1: f.e1, e2: f.e2, n: f.n, etendue: f.demi }, { long: POINTS - 8, avance: 1, force: 0.5 }, lum);
        const niv = N.vec.scal(f.n, f.c), dessus = N.vec.scal(f.n, cam.oeil) > niv, o = { cible, long: POINTS - 8, nb: NT, tolerance: Math.min(0.12, q.tolerance), rayon: 0.0018, ouverture: 0.004, plancher: 0.13, eclatTete: 2.4, tauTete: 10, front: 3, exposition: 1.9 * (sys.lumiere || 1) * apparait, halo: 0.055, t, avance: 1, frac: 1, plan: [...f.n, niv], vue: [0, 0, dim.w, dim.h] };
        F.tranche(cam, Object.assign({}, o, { tranche: dessus ? [-9, 0, 1.4] : [0, 9, 1.4], fond: true }));
        gl.bindFramebuffer(gl.FRAMEBUFFER, cible || null); gl.viewport(0, 0, dim.w, dim.h); C.melange('premult'); C.utiliser(PF, { uVP: cam.vp, uC: f.c, uE1: f.e1, uE2: f.e2, uDemi: f.demi, uImage: image, uLum: lum, uApparait: apparait }); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); C.melange(null);
        F.tranche(cam, Object.assign({}, o, { tranche: dessus ? [0, 9, 1.4] : [-9, 0, 1.4], fond: false, melange: 'ecran', exposition: o.exposition * 0.5 }));        // devant la feuille, les fils se font légers
        pe.vider(); for (let i = 0; i < vifs.length; i += 3) { const a = 1 - (t - vifs[i + 2]) / 0.7; if (a > 0) pe.sommet(f.point(vifs[i], vifs[i + 1]), 1, 0.84, 0.6, a * a * 0.6, 0.045 * (1.5 - a)); } gl.bindFramebuffer(gl.FRAMEBUFFER, cible || null); pe.tirer(cam, dim.h, 'points');
      }
      const pe = peintre(gl), dessiner = (cible, cam) => (voirV === 'volume' ? peindreVolume(cam, cible) : peindrePlat(cible));

      /* ── gestes : le regard ; avec un outil, le doigt déplace ou penche la feuille ; à plat, on glisse et on pince ── */
      const doigts = new Map(); let pince = null, tape = 0, depart = null;
      const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const mien = () => voirV === 'feuille' || outil !== 'tourner';
      const bouger = () => { bouge = 0.5; vifs = []; };
      function zoomer(k, a) { const z = fenetre(), x = z.fen[0] + (a[0] / L * 2 - 1) / z.fen[2], y = z.fen[1] + (1 - a[1] / H * 2) / z.fen[3]; plat.z = Math.max(0.6, Math.min(600, plat.z * k)); const w = fenetre(); plat.x += x - (w.fen[0] + (a[0] / L * 2 - 1) / w.fen[2]); plat.y += y - (w.fen[1] + (1 - a[1] / H * 2) / w.fen[3]); vider(); }
      const prises = [
        ['pointerdown', (e) => { if (!mien()) return; e.stopImmediatePropagation(); try { hote.setPointerCapture(e.pointerId); } catch (x) { /* simulé */ } doigts.set(e.pointerId, local(e)); pince = null; depart = doigts.size === 1 ? local(e) : null; }],
        ['pointermove', (e) => {
          if (!doigts.has(e.pointerId)) return; e.stopImmediatePropagation(); const a = doigts.get(e.pointerId), b = local(e), dx = b[0] - a[0], dy = b[1] - a[1]; doigts.set(e.pointerId, b); if (depart && Math.hypot(b[0] - depart[0], b[1] - depart[1]) > 8) depart = null;
          if (voirV === 'feuille') {
            const z = fenetre(); plat.x -= dx / z.k / doigts.size; plat.y += dy / z.k / doigts.size; if (dx || dy) vider();
            if (doigts.size === 2) { const [m, n] = [...doigts.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pince) zoomer(d / pince, [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2]); pince = d; } return;
          }
          if (outil === 'deplacer') { const d = -dy * 0.0035; for (let i = 0; i < 3; i++) f.c[i] = Math.max(-1, Math.min(1, f.c[i] + f.n[i] * d)); } else { f.az -= dx * 0.006; f.el = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, f.el + dy * 0.006)); f.maj(); } bouger();
        }],
        ...['pointerup', 'pointercancel'].map((n) => [n, (e) => {
          if (!doigts.delete(e.pointerId)) return; e.stopImmediatePropagation(); pince = null;
          if (voirV === 'feuille') { if (depart && n === 'pointerup') { const m = e.timeStamp; if (m - tape < 340) { plat.x = plat.y = 0; plat.z = 1; vider(); tape = 0; } else tape = m; } } else if (!doigts.size) { encadrer(); ctx.emettre('action'); ctx.emettre('reglages'); }
        }]),
        ['wheel', (e) => { if (voirV !== 'feuille') return; e.stopImmediatePropagation(); e.preventDefault(); zoomer(Math.exp(-e.deltaY * 0.0014), local(e)); }]
      ];
      prises.forEach((x) => hote.addEventListener(x[0], x[1], { capture: true, passive: false }));
      const lacher = P.garde({ perdu() { eveil = false; C.perdu = true; }, restaure() { C.perdu = false; F.restaurer(); pe.restaurer(); T.restaurer(); monter(); Q.monter(); Q.peupler(sys, p); tailler(); prechauffer(); eveil = true; } });
      const retirer = ctx.qualite.ecouter(() => { if (eveil) tailler(); });
      choisir('jetstream');
      const inst = {
        taille(l, h) { const avant = H > L; const neuf = L < 3; L = Math.max(1, l); H = Math.max(1, h); R.taille(L, H); if ((avant !== H > L || neuf) && !chantier.enCours) encadrer(); tailler(); prechauffer(); },
        image(temps2, dt) {
          if (!eveil || C.perdu) return; t = temps2; if (chantier.enCours && !chantier.avancer(14)) return; J.image(); q = J.lire(ctx, dt); apparait += (1 - apparait) * (1 - Math.exp(-dt * 1.8)); fondu = Math.min(1, fondu + dt * 1.5);
          if (!pause) { temps += dt * sys.allure * vitesse; const pp = sys.couture * sys.dt; let n = 0; while (sim * pp < temps && n++ < 8) filer(); if (n >= 8) temps = sim * pp; }
          const eq = Q.recolte * (total / Math.max(1, tauxT)); if (eq < 6e8) releve(bouge > 0 ? 10 : q.part < 0.5 ? 4 : 8); bouge = Math.max(0, bouge - dt);
          while (vifs.length && t - vifs[2] > 0.7) vifs.splice(0, 3); if (vifs.length > 900) vifs.splice(0, vifs.length - 900);
          const cam = R.camera(dt); if (!inst._.muet) dessiner(null, cam); ctx.son.mesure('traversees', { total });
        },
        pause(o) { pause = !!o; }, enPause: () => pause, recommencer() { vider(); },
        avancer(n) { chantier.finir(); for (let k = 0; k < n; k++) { filer(); releve(4); } temps = sim * sys.couture * sys.dt; },
        regler(c, v) {
          if (c === 'systeme') { choisir(v); ctx.emettre('neuf'); } else if (c === 'couleur') couleur = v; else if (c === 'expo') expo = +v; else if (c === 'vue') { voirV = v; fondu = 0; if (v === 'feuille') encadrer(); tailler(); vider(); prechauffer(); } else if (c === 'vitesse') vitesse = +v;
          else if (c === 'sens') { f.sens = v === 'un' ? 1 : v === 'autre' ? -1 : 0; vider(); bouger(); } else if (c === 'hauteur') { const d = +v - N.vec.scal(f.c, f.n); for (let i = 0; i < 3; i++) f.c[i] += f.n[i] * d; bouger(); return; } else if (c === 'az' || c === 'el') { f[c] = +v * Math.PI / 180; f.maj(); bouger(); return; } else return;
          ctx.emettre('reglages');
        },
        reglages: () => [
          { cle: 'vue', nom: 'Ce qu’on regarde', type: 'choix', valeur: voirV, options: [{ id: 'volume', nom: 'La feuille dans le volume' }, { id: 'feuille', nom: 'La feuille à plat' }], groupe: 'matiere' },
          { cle: 'couleur', nom: 'Couleur des passages', type: 'choix', valeur: couleur, options: [{ id: 'retour', nom: 'Temps de retour' }, { id: 'sens', nom: 'Sens du passage' }, { id: 'unie', nom: 'Une seule' }], groupe: 'matiere' },
          { cle: 'expo', nom: 'Exposition', type: 'curseur', min: 0.2, max: 5, pas: 0.05, valeur: expo, groupe: 'matiere' },
          { cle: 'systeme', nom: 'Système', type: 'choix', valeur: S, options: ORDRE.map((id) => ({ id, nom: CH.systemes[id].nom })), groupe: 'loi' },
          { cle: 'sens', nom: 'Passages comptés', type: 'choix', valeur: f.sens > 0 ? 'un' : f.sens < 0 ? 'autre' : 'deux', options: [{ id: 'deux', nom: 'Les deux sens' }, { id: 'un', nom: 'Un sens' }, { id: 'autre', nom: 'L’autre' }], groupe: 'loi' },
          { cle: 'hauteur', nom: 'Place de la feuille', type: 'curseur', min: -0.9, max: 0.9, pas: 0.01, valeur: Math.round(N.vec.scal(f.c, f.n) * 100) / 100, groupe: 'loi' },
          { cle: 'az', nom: 'Tourner la feuille', type: 'curseur', min: -180, max: 180, pas: 1, valeur: Math.round(f.az * 180 / Math.PI), unite: '°', groupe: 'loi' },
          { cle: 'el', nom: 'Pencher la feuille', type: 'curseur', min: -90, max: 90, pas: 1, valeur: Math.round(f.el * 180 / Math.PI), unite: '°', groupe: 'loi' },
          { cle: 'vitesse', nom: 'Vitesse du temps', type: 'curseur', min: 0, max: 4, pas: 0.05, valeur: vitesse, groupe: 'temps' }
        ],
        prereglages: () => ORDRE.map((id) => ({ id, nom: CH.systemes[id].nom, phrase: SECTIONS[id].phrase })),
        appliquer(id) { if (SECTIONS[id]) { choisir(id); ctx.emettre('reglages'); ctx.emettre('neuf'); } },
        actions: () => [{ id: 'plat', nom: voirV === 'feuille' ? 'Dans le volume' : 'À plat', actif: voirV === 'feuille' }], action() { inst.regler('vue', voirV === 'feuille' ? 'volume' : 'feuille'); },
        outils: () => (voirV === 'feuille' ? [] : OUTILS.map(([id, nom, icone]) => ({ id, nom, icone, actif: id === outil }))), outil(id) { outil = id; doigts.clear(); },
        legende: () => (voirV === 'feuille' ? { titre: 'La feuille à plat', texte: 'Chaque point, un passage. Approche-toi : une ligne en cache d’autres, et d’autres encore.' } : { titre: 'Les traversées', texte: CH.systemes[S].nom + ' : la feuille coupe ' + SECTIONS[S].phrase + '.' }),
        etat: () => ({ v: 2, banc: 'traversees', systeme: S, feuille: { c: f.c.slice(), az: f.az, el: f.el, demi: f.demi, sens: f.sens }, couleur, expo, vue: voirV, plat: Object.assign({}, plat), regard: R.lire() }),
        restaurer(e) { if (!e) return; if (e.systeme) choisir(e.systeme); if (e.feuille) { Object.assign(f, e.feuille, { c: e.feuille.c.slice() }); f.maj(); } if (e.couleur in COUL) couleur = e.couleur; if (e.expo) expo = e.expo; if (e.vue === 'feuille' || e.vue === 'volume') voirV = e.vue; encadrer(); if (e.plat) Object.assign(plat, e.plat); if (e.regard) R.poser(e.regard); tailler(); vider(); prechauffer(); ctx.emettre('reglages'); },
        actif(o) { eveil = !!o; if (o) { P.prendre(hote); tailler(); } else doigts.clear(); },
        photo(largeur) {
          chantier.finir(); const w0 = cv.width, h0 = cv.height, w = Math.min(2600, largeur || 2000), h = Math.round(w * H / L), cam = R.camera(0), pt = P.tailler; cv.width = w; cv.height = h; dim = { w, h }; P.tailler = () => ({ w, h }); tailler(); P.tailler = pt; if (voirV === 'feuille') for (let k = 0; k < (w < 500 ? 6 : 40); k++) releve(10); const a = apparait, b = fondu; apparait = fondu = 1; dessiner(null, cam); apparait = a; fondu = b;
          const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0); cv.width = w0; cv.height = h0; tailler(); if (voirV === 'feuille') prechauffer(); return Promise.resolve(c);
        },
        _: { zoomer, get total() { return total; }, f: () => f, regard: R, Q, fenetre, retour, plat, clair() { chantier.finir(); apparait = fondu = 1; }, mur(n) { chantier.finir(); apparait = fondu = 1; for (let i = 0; i < n; i++) releve(10); }, vider },
        detruire() { retirer(); lacher(); R.detruire(); prises.forEach((x) => hote.removeEventListener(x[0], x[1], { capture: true })); F.detruire(); pe.detruire(); Q.detruire(); T.liberer(); for (const x of [PP, PL, PF, PI, lueur, lum]) if (x) C.liberer(x); if (image) { gl.deleteTexture(image.t); gl.deleteFramebuffer(image.f); } gl.deleteVertexArray(vao); }
      };
      return inst;
    }
  };
})(window.CH);
