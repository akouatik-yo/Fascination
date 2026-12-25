/* L'Herbier de l'infini — fr-chou.js : le romanesco, en volume (lancer de rayons), et la plongée sans fin.
   Chaque fleuron est un cône fait de cônes plus petits, posés en spirale à l'angle d'or (modèle de Vogel porté sur
   un cône). Sur la surface déroulée les fleurons forment un réseau : on trouve le plus proche sans les parcourir.
   Plongée : un bourgeon est le romanesco entier, réduit et tourné (similitude S). La caméra suit S^x autour de son
   point fixe ; à chaque unité franchie on oublie l'ancêtre le plus lointain et l'image est la même. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const PI = Math.PI, TAU = 2 * PI;

  const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes, uB1, uB2; uniform mat2 uInv;
uniform vec3 uRo, uAv, uDr, uHa, uLum, uCiel;
uniform float uH, uSinB, uCosB, uK, uCR, uLnMax, uUnite, uLoin;
uniform int uNiveaux, uTeinte, uFeuilles, uPasse, uApres;
uniform ivec2 uMarche;
uniform sampler2D uProche, uBourgeons;
uniform float uLnQ; uniform int uPremier;
out vec4 o;
float gHaut = 0.5, gCreux = 0.0, gDessous = 0.0;
float cone(vec3 q, float maigre){
  vec3 r = q - vec3(0.0, uH, 0.0);
  vec2 v = vec2(length(r.xz), -r.y);
  float le = dot(v, vec2(uSinB, uCosB)), cote = dot(v, vec2(uCosB, -uSinB)) + maigre * max(le, 0.0);
  float d = le < 0.0 ? length(v) : cote;
  /* dessous en pointe mousse : aucun disque plat ne se montre sous un bourgeon */
  return max(d, (0.45 * length(q.xz) - q.y - 0.32) * 0.9);
}
/* pix : taille d'un pixel à cette distance. Un étage apparaît en fondu quand ses fleurons dépassent quelques pixels :
   rien ne surgit pendant qu'on approche, et le détail suit la caméra. */
float tete(vec3 q, float pix){
  float echelle = 1.0;
  float lisse[10], noyau[10], poids[10];
  float fin = 0.0; int n = 0;
  gHaut = 0.5; gDessous = 0.0;
  for (; n < 10; n++){
    float c0 = cone(q, 0.0);
    float feuille = (c0 - 0.04) * echelle;
    float w = smoothstep(3.5, 14.0, echelle / pix);
    if (n >= uNiveaux || w <= 0.0){ fin = feuille; break; }
    vec3 r = q - vec3(0.0, uH, 0.0);
    float s = max(length(r), 1e-5);
    if (c0 > uCR * s * (uH + 0.5) + 0.06){ fin = mix(feuille, (c0 - uCR * s * (uH + 0.3)) * echelle, w); break; }
    vec2 p = vec2(log(s), uK * atan(r.z, r.x));
    vec2 f0 = floor(uInv * p);
    float mieux = 1e9; vec2 bw = vec2(0.0);
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++){
      vec2 W = (f0.x + float(i)) * uB1 + (f0.y + float(j)) * uB2;
      if (W.x > uLnMax) continue;
      vec2 e = p - W; float dd = dot(e, e);
      if (dd < mieux){ mieux = dd; bw = W; }
    }
    lisse[n] = feuille; noyau[n] = cone(q, 0.55 * uCR) * echelle; poids[n] = w;
    if (mieux > 1e8){ fin = noyau[n]; n++; break; }
    /* repère du bourgeon, calculé d'avance en double précision : les sinus du processeur graphique sont trop
       approximatifs pour que l'image se raccorde d'un étage à l'autre */
    int rang = int(floor(bw.x / uLnQ + 0.5)) - uPremier;
    if (rang < 0){ fin = noyau[n]; n++; break; }
    vec4 B = texelFetch(uBourgeons, ivec2(rang, 0), 0);
    vec3 T = texelFetch(uBourgeons, ivec2(rang, 1), 0).xyz, axe = texelFetch(uBourgeons, ivec2(rang, 2), 0).xyz, Z = texelFetch(uBourgeons, ivec2(rang, 3), 0).xyz;
    float cs = B.w;
    vec3 dq = q - B.xyz;
    q = vec3(dot(dq, T), dot(dq, axe), dot(dq, Z)) / cs;
    echelle *= cs;
    /* sous un bourgeon : une zone lisse, qu'on laisse dans l'ombre */
    gDessous = max(gDessous, (1.0 - smoothstep(-0.02, 0.1, q.y)) * smoothstep(10.0, 40.0, echelle / pix) * (1.0 - smoothstep(0.05, 0.2, cone(q, 0.0))));
    /* la teinte suit la hauteur dans le fleuron qui se voit à l'écran, quel que soit son étage */
    gHaut = mix(gHaut, clamp(q.y / uH, 0.0, 1.0), smoothstep(6.0, 40.0, echelle / pix) * (1.0 - smoothstep(0.1, 0.4, cone(q, 0.0))));
  }
  if (n >= 10){ fin = (cone(q, 0.0) - 0.04) * echelle; }
  gCreux = 0.0;
  for (int i = min(n, 10) - 1; i >= 0; i--){ gCreux = (noyau[i] < fin ? 1.0 : gCreux) * poids[i]; fin = mix(lisse[i], min(noyau[i], fin), poids[i]); }
  return fin;
}
float gFeuille = 0.0;
float scene(vec3 p, float pix){
  float d = tete(p, pix);
  gFeuille = 0.0;
  if (uFeuilles == 0) return d;
  float a = atan(p.z, p.x), sec = 6.28318530718 / 5.0, id = floor(a / sec + 0.5), aa = a - id * sec, r = length(p.xz);
  vec3 l = vec3(r * cos(aa), p.y, r * sin(aa));
  float x = l.x - 0.55;
  l.y -= -0.12 + 0.3 * x * x + 0.04 * sin(l.z * 9.0 + id) - 0.1 * l.z * l.z;
  float large = (0.6 - 0.05 * sin(id * 2.0)) * clamp(1.15 - 0.55 * (l.x - 0.6), 0.12, 1.1);
  float f = (length(vec3((l.x - 1.05) / 0.82, l.y / 0.035, l.z / large)) - 1.0) * 0.022;
  if (f < d){ gFeuille = 1.0; return f; }
  return d;
}
void main(){
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / min(uRes.x, uRes.y);
  vec3 rd = normalize(uAv * 3.0 + uv.x * uDr + uv.y * uHa);
  float pa = 2.0 / min(uRes.x, uRes.y) / 3.0;
  /* scene() est recopiée par le compilateur à chaque endroit qui l'appelle : deux endroits seulement (la marche, puis tout ce
     qui suit la touche), et des bornes de boucle venues de dehors (uMarche, uApres) pour qu'elles ne soient pas déroulées.
     Neuf recopies gelaient l'image près d'une seconde à la compilation. */
  bool repere = uPasse == 1;
  float t = 0.0, d = 0.0, proche = 1.0; bool touche = false;
  if (!repere){
    vec2 st = gl_FragCoord.xy / uRes, px = 1.0 / vec2(textureSize(uProche, 0));
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++){ vec2 c = texture(uProche, st + vec2(i, j) * px).rg; proche = min(proche, c.r + c.g / 255.0); }
    t = max(0.0, proche * uLoin * 0.985);
  }
  /* passe 1 : reconnaissance grossière, jusqu'où le faisceau du pixel est sûrement libre */
  int pas = repere ? uMarche.x : (proche < 0.999 ? uMarche.y : 0);
  for (int i = 0; i < pas; i++){
    d = scene(uRo + rd * t, repere ? max(t, uUnite) * pa * 0.2 : t * pa);
    if (d < t * pa * (repere ? 1.2 : 0.9)){ touche = true; break; }
    t += repere ? (d - t * pa * 0.8) * 0.8 : d * 0.75;
    if (t > uLoin) break;
  }
  if (repere){
    float v = clamp(t / uLoin, 0.0, 1.0) * 255.0;
    o = vec4(floor(v) / 255.0, fract(v), 0.0, 1.0);
    return;
  }
  if (!touche && t <= uLoin && d < t * pa * 6.0 && proche < 0.999) touche = true;
  vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.07, 0.085, 0.11), exp(-dot(uv, uv) * 0.6));
  if (touche){
    vec3 p = uRo + rd * t;
    float e = t * pa * 0.7, pix = t * pa, u = uUnite; vec2 k = vec2(1.0, -1.0);
    vec3 n = vec3(0.0);
    float haut = 0.5, estF = 0.0, coeur = 0.0, ombre = 1.0, s = 0.02 * u, ao = 0.0, w = 1.0;
    /* 0 à 3 : la normale ; 4 : la teinte ; 5 à 18 : l'ombre portée ; 19 à 21 : l'ombre des creux */
    for (int j = 0; j < uApres; j++){
      vec3 q = p; float fin_ = pix, h = 0.024 * float(j - 18) * u;
      if (j < 4){ q = p + (j == 0 ? k.xyy : j == 1 ? k.yyx : j == 2 ? k.yxy : k.xxx) * e; }
      else if (j >= 5 && j < 19){ q = p + n * 0.012 * u + uLum * s; fin_ = pix * 4.0; }
      else if (j >= 19){ q = p + n * h; fin_ = pix * 2.5; }
      float r = scene(q, fin_);
      if (j < 4){
        n += (j == 0 ? k.xyy : j == 1 ? k.yyx : j == 2 ? k.yxy : k.xxx) * r;
        if (j == 3) n = normalize(n);
      } else if (j == 4){ haut = gHaut; estF = gFeuille; coeur = max(gCreux, gDessous); }
      else if (j < 19){
        ombre = min(ombre, 9.0 * r / s); s += clamp(r, 0.03 * u, 0.25 * u);
        if (ombre < 0.02 || s > 1.4 * u) j = 18;
      } else { ao += w * max(0.0, h - r) / u; w *= 0.65; }
    }
    ombre = clamp(ombre, 0.0, 1.0);
    ao = clamp(1.0 - ao * 16.0, 0.12, 1.0);
    vec3 creux = vec3(0.05, 0.13, 0.02), pointe = vec3(0.52, 0.70, 0.13);
    if (uTeinte == 1){ creux = vec3(0.30, 0.02, 0.30); pointe = vec3(0.98, 0.62, 0.20); }
    if (uTeinte == 2){ creux = vec3(0.22, 0.2, 0.14); pointe = vec3(0.93, 0.89, 0.74); }
    vec3 alb = mix(creux, pointe, clamp(haut * 0.75 + 0.3 * ao, 0.0, 1.0));
    alb *= 1.0 - 0.78 * coeur;
    if (estF > 0.5){ float v = smoothstep(0.985, 1.0, cos(atan(p.z, p.x) * 60.0 + sin(length(p.xz) * 14.0) * 2.0)); alb = mix(vec3(0.035, 0.12, 0.06), vec3(0.14, 0.28, 0.12), v); ao = clamp(0.3 + length(p.xz) * 0.55, 0.0, 1.0); }
    float dif = max(dot(n, uLum), 0.0), ciel = 0.5 + 0.5 * dot(n, uCiel), bord = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    col = alb * (vec3(1.55, 1.42, 1.15) * dif * ombre + vec3(0.30, 0.40, 0.55) * ciel * ao + vec3(0.12, 0.08, 0.04) * (1.0 - ciel) * ao);
    col += vec3(0.25, 0.36, 0.5) * bord * ao * 0.3;
    col += vec3(1.0, 0.96, 0.85) * pow(max(dot(n, normalize(uLum - rd)), 0.0), 28.0) * 0.12 * ombre;
  }
  col = col / (1.0 + col * 0.18);
  o = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

  /* ---------- géométrie, la même que dans le nuanceur ---------- */
  const HC = 1.3, SINB = 1 / Math.hypot(1, HC), COSB = HC * SINB, LNQ = 0.0125;
  const CR = 0.66 * Math.sqrt(LNQ * TAU * SINB), LNMAX = Math.log(Math.hypot(1, HC) * 0.94);
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => fois(a, 1 / Math.hypot(a[0], a[1], a[2]));
  const mel = (a, b, t) => plus(a, fois(moins(b, a), t));

  /* réseau des fleurons sur le cône déroulé : base courte (réduction de Gauss) */
  const RESEAU = (function () {
    const periode = TAU * SINB, or = PI * (3 - Math.sqrt(5));
    let a = [LNQ, (SINB * or) % periode], b = [0, periode];
    const n2 = (v) => v[0] * v[0] + v[1] * v[1];
    for (let i = 0; i < 40; i++) {
      if (n2(b) < n2(a)) [a, b] = [b, a];
      const m = Math.round((a[0] * b[0] + a[1] * b[1]) / n2(a));
      if (!m) break;
      b = [b[0] - m * a[0], b[1] - m * a[1]];
    }
    const det = a[0] * b[1] - a[1] * b[0];
    return { a, b, inv: [b[1] / det, -a[1] / det, -b[0] / det, a[0] / det] };
  })();

  /* le bourgeon de rang n du réseau : son échelle et son repère dans le chou qui le porte */
  function bourgeon(n) {
    const sn = Math.exp(n * LNQ), ph = n * PI * (3 - Math.sqrt(5)), cp = Math.cos(ph), sp = Math.sin(ph);
    const dirS = [SINB * cp, -COSB, SINB * sp], nor = [COSB * cp, SINB, COSB * sp];
    const axe = unit(mel(nor, [0, 1, 0], 0.48)), cs = CR * sn;
    let T = [-sp, 0, cp];
    T = unit(moins(T, fois(axe, point(T, axe))));
    return { n, sn, cs, T, axe, Z: croix(T, axe), nor, base: moins(plus([0, HC, 0], fois(dirS, sn)), fois(axe, cs * 0.28)) };
  }
  const PREMIER = -400, DERNIER = Math.floor(LNMAX / LNQ);

  /* la similitude S d'un bourgeon : x → base + cs·M·x. On choisit celui qui fait le moins tourner la vue. */
  const BOURGEON = (function () {
    let c = null;
    for (let n = Math.ceil(Math.log(0.85) / LNQ); n <= Math.min(DERNIER, Math.floor(Math.log(1.2) / LNQ)); n++) {
      const b = bourgeon(n);
      b.angle = Math.acos(H.borne((b.T[0] + b.axe[1] + b.Z[2] - 1) / 2, -1, 1));
      if (!c || b.angle < c.angle) c = b;
    }
    const M = (v) => [c.T[0] * v[0] + c.axe[0] * v[1] + c.Z[0] * v[2], c.T[1] * v[0] + c.axe[1] * v[1] + c.Z[1] * v[2], c.T[2] * v[0] + c.axe[2] * v[1] + c.Z[2] * v[2]];
    /* point fixe p = base + cs·M·p, par itération (cs < 1 : converge vite) */
    let p = [0, 0, 0];
    for (let k = 0; k < 60; k++) p = plus(c.base, fois(M(p), c.cs));
    /* axe de la rotation M, pour en prendre des puissances fractionnaires */
    const axeR = unit([c.axe[2] - c.Z[1], c.Z[0] - c.T[2], c.T[1] - c.axe[0]]);
    return { cs: c.cs, p, axeR, angle: c.angle, nor: c.nor, M };
  })();
  /* R^x v (Rodrigues) */
  function tourner(v, x) {
    const k = BOURGEON.axeR, a = BOURGEON.angle * x, c = Math.cos(a), s = Math.sin(a);
    return plus(plus(fois(v, c), fois(croix(k, v), s)), fois(k, point(k, v) * (1 - c)));
  }
  const S = (v, x) => plus(BOURGEON.p, fois(tourner(moins(v, BOURGEON.p), x), Math.pow(BOURGEON.cs, x)));

  function base(cible, pos, haut, lum, ciel, unite) {
    const av = unit(moins(cible, pos)), dr = unit(croix(av, haut));
    return { ro: pos, av, dr, ha: croix(dr, av), lum: unit(lum), ciel: unit(ciel), unite, loin: Math.hypot(...moins(cible, pos)) + 4 * unite };
  }
  /* caméra de l'atelier : orbite autour de la tête entière */
  function orbite(v) {
    const cible = [0, 0.42, 0], cp = Math.cos(v.pitch);
    const pos = plus(cible, fois([cp * Math.sin(v.yaw), Math.sin(v.pitch), cp * Math.cos(v.yaw)], v.dist));
    const c = base(cible, pos, [0, 1, 0], [0.5, 0.8, 0.45], [0, 1, 0], 1);
    c.loin = v.dist + 3; c.niveaux = v.niveaux; c.teinte = v.teinte; c.feuilles = 1;
    return c;
  }
  /* caméra de la plongée à la profondeur x (en étages de bourgeons) ; yaw, pitch : déviation au doigt */
  function plongee(x, o) {
    o = o || {};
    const d = Math.floor(x), k = Math.min(d, 2), u = x - d, r = k + u;
    const t = H.borne(x, 0, 1), a = t * t * (3 - 2 * t);
    const n = BOURGEON.nor, vise = unit(mel(n, [0, 1, 0], 0.45));
    const vers = unit(mel(unit([Math.sin(0.5) * 0.8, 0.6, Math.cos(0.5) * 0.8]), vise, a));
    const cible = mel([0, 0.42, 0], BOURGEON.p, a), dist = 5.4 + (3.1 - 5.4) * a;
    const haut = unit(mel([0, 1, 0], unit(moins([0, 1, 0], fois(vise, vise[1]))), a));
    /* la déviation tourne autour de la cible : elle se conserve d'un étage à l'autre */
    const dr = unit(croix(fois(vers, -1), haut)), ha = croix(dr, fois(vers, -1));
    const v2 = unit(plus(plus(vers, fois(dr, o.yaw || 0)), fois(ha, o.pitch || 0)));
    const pos = plus(cible, fois(v2, dist));
    const lum = mel([0.5, 0.8, 0.45], unit(plus(plus(fois(vise, 0.7), fois(dr, 0.75)), fois(ha, 0.55))), a);
    const unite = Math.pow(BOURGEON.cs, r);
    const c = base(S(cible, r), S(pos, r), tourner(haut, r), tourner(lum, r), tourner([0, 1, 0], r), unite);
    c.loin = Math.hypot(...moins(c.ro, S(cible, r))) + (3.2 + 4 * a) * unite;
    c.niveaux = k + 5; c.teinte = o.teinte || 0; c.feuilles = d - k === 0 ? 1 : 0;
    return c;
  }

  function rendeur(canvas) {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.0-1.0, 0.0, 1.0); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const U = {};
    for (const n of ['uRes', 'uB1', 'uB2', 'uInv', 'uRo', 'uAv', 'uDr', 'uHa', 'uLum', 'uCiel', 'uH', 'uSinB', 'uCosB', 'uK', 'uCR', 'uLnMax', 'uUnite', 'uLoin', 'uBourgeons', 'uLnQ', 'uPremier', 'uNiveaux', 'uTeinte', 'uFeuilles', 'uPasse', 'uProche', 'uMarche', 'uApres']) U[n] = gl.getUniformLocation(p, n);
    gl.uniform1f(U.uH, HC); gl.uniform1f(U.uSinB, SINB); gl.uniform1f(U.uCosB, COSB); gl.uniform1f(U.uK, SINB);
    gl.uniform1f(U.uCR, CR); gl.uniform1f(U.uLnMax, LNMAX);
    gl.uniform2fv(U.uB1, RESEAU.a); gl.uniform2fv(U.uB2, RESEAU.b); gl.uniformMatrix2fv(U.uInv, false, RESEAU.inv);
    gl.uniform1i(U.uProche, 0); gl.uniform2i(U.uMarche, 80, 110); gl.uniform1i(U.uApres, 22);
    /* table des bourgeons : une colonne par rang ; lignes : base et échelle, puis les trois axes */
    const nb = DERNIER - PREMIER + 1, table = new Float32Array(nb * 16);
    for (let i = 0; i < nb; i++) {
      const b = bourgeon(PREMIER + i);
      table.set([...b.base, b.cs], i * 4);
      table.set([...b.T, 0], (nb + i) * 4);
      table.set([...b.axe, 0], (2 * nb + i) * 4);
      table.set([...b.Z, 0], (3 * nb + i) * 4);
    }
    gl.activeTexture(gl.TEXTURE1);
    const reperes = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, reperes);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, nb, 4, 0, gl.RGBA, gl.FLOAT, table);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.uBourgeons, 1); gl.uniform1f(U.uLnQ, LNQ); gl.uniform1i(U.uPremier, PREMIER);
    /* petite cible pour la reconnaissance grossière (un pixel sur cinq) */
    const tex = gl.createTexture(), fbo = gl.createFramebuffer();
    let pw = 0, ph = 0;
    function preparer(W, Ht) {
      const w = Math.ceil(W / 5), h = Math.ceil(Ht / 5);
      if (w === pw && h === ph) return;
      pw = w; ph = h;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return {
      gl,
      /* bande = [début, fin] en fraction de la hauteur : un rendu fin peut se faire par tranches */
      dessiner(c, bande) {
        const W = canvas.width, Ht = canvas.height;
        preparer(W, Ht);
        gl.uniform3fv(U.uRo, c.ro); gl.uniform3fv(U.uAv, c.av); gl.uniform3fv(U.uDr, c.dr); gl.uniform3fv(U.uHa, c.ha);
        gl.uniform3fv(U.uLum, c.lum); gl.uniform3fv(U.uCiel, c.ciel); gl.uniform1f(U.uUnite, c.unite); gl.uniform1f(U.uLoin, c.loin);
        gl.uniform1i(U.uNiveaux, c.niveaux); gl.uniform1i(U.uTeinte, c.teinte); gl.uniform1i(U.uFeuilles, c.feuilles);
        if (!bande || bande[1] >= 1) {
          gl.disable(gl.SCISSOR_TEST);
          gl.bindTexture(gl.TEXTURE_2D, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.viewport(0, 0, pw, ph); gl.uniform2f(U.uRes, pw, ph); gl.uniform1i(U.uPasse, 1);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.bindTexture(gl.TEXTURE_2D, tex);
        }
        gl.viewport(0, 0, W, Ht); gl.uniform2f(U.uRes, W, Ht); gl.uniform1i(U.uPasse, 0);
        if (bande) {
          gl.enable(gl.SCISSOR_TEST);
          const y0 = Math.floor(Ht * bande[0]), y1 = Math.ceil(Ht * bande[1]);
          gl.scissor(0, y0, W, y1 - y0);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      liberer() { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
    };
  }

  /* La plongée animée dans un canvas : la définition s'ajuste à l'appareil pour garder le mouvement régulier. */
  function animation(canvas) {
    const R = rendeur(canvas);
    if (!R) return null;
    let x = 0, k = 0.6, moyen = 20, avant = 0, attente = 0;
    const o = { yaw: 0, pitch: 0, teinte: 0 };
    return {
      o,
      get profondeur() { return x; },
      get definition() { return k; },
      aller(v) { x = Math.max(0, v); },
      /* dt en secondes ; allure : 1 = un étage de bourgeons en 14 s */
      avancer(dt, allure) {
        x += H.borne(dt, 0, 0.1) * (allure == null ? 1 : allure) / 14;
        const t = performance.now();
        if (avant) moyen += (Math.min(200, t - avant) - moyen) * 0.08;
        avant = t;
        /* changement de définition rare et par petits pas, pour qu'il ne se voie pas */
        if (++attente > 45) {
          if (moyen > 30 && k > 0.35) { k = Math.max(0.35, k * 0.85); attente = 0; }
          else if (moyen < 19 && k < 1) { k = Math.min(1, k * 1.12); attente = 0; }
        }
        const d = k * Math.min(g.devicePixelRatio || 1, 1.5);
        const W = Math.max(2, Math.round((canvas.clientWidth || g.innerWidth) * d)), Ht = Math.max(2, Math.round((canvas.clientHeight || g.innerHeight) * d));
        if (canvas.width !== W || canvas.height !== Ht) { canvas.width = W; canvas.height = Ht; }
        this.dessiner();
      },
      dessiner() { R.dessiner(plongee(x, o)); },
      liberer() { R.liberer(); }
    };
  }

  /* ---------- la scène du voyage (contrat, § 7) ---------- */
  function scene() {
    let canvas = null, A = null, t = 0, houle = 0;
    const api = {
      canvas: null,
      entrer(o) {
        api.liberer();
        canvas = H.h('canvas', { class: 'scene-voyage', 'aria-hidden': 'true' });
        canvas.style.opacity = '0';
        (document.getElementById('fr-scenes') || document.body).append(canvas);
        api.canvas = canvas;
        try { A = animation(canvas); } catch (e) { console.error(e); A = null; }
        if (A) { A.aller((o && o.profondeur) || 0); t = 0; A.avancer(0, 0); }
        return !!A;
      },
      /* allure : 1 = un étage en 14 s */
      avancer(dt, allure) { if (A) A.avancer(dt, allure); },
      dessiner(dt, o) {
        if (!A) return;
        o = o || {};
        t += dt; houle = o.houle || 0;
        const fondu = H.borne(o.fondu == null ? 1 : o.fondu, 0, 1);
        canvas.style.opacity = String(fondu * fondu * (3 - 2 * fondu));
        A.o.yaw = 0.1 * Math.sin(t * 0.13);
        A.o.pitch = 0.07 * Math.sin(t * 0.09);
        A.avancer(dt, o.allure == null ? 0.85 + 0.5 * Math.sin(houle * TAU) * 0.5 + 0.4 * (o.intensite || 0) : o.allure);
      },
      /* copie de l'image affichée, pour le fondu de raccord */
      instantane() {
        if (!canvas) return null;
        const c = H.h('canvas', { width: canvas.width, height: canvas.height });
        c.getContext('2d').drawImage(canvas, 0, 0);
        return c;
      },
      get profondeur() { return A ? A.profondeur : 0; },
      sortir() { return { image: api.instantane() }; },
      liberer() {
        if (A) A.liberer();
        if (canvas) canvas.remove();
        A = null; canvas = null; api.canvas = null;
      }
    };
    api.demarrer = api.entrer;
    api.arreter = api.liberer;
    return api;
  }

  const vueDe = () => ({ yaw: 0.5, pitch: 0.62, dist: 5.4, niveaux: 6, teinte: 0 });

  function monter(ctx, initial) {
    const vue = Object.assign(vueDe(), initial || {});
    /* deux toiles : l'ébauche suit le doigt, l'image fine la recouvre tranche par tranche au repos */
    const rapide = H.h('canvas', { class: 'plein' }), fin = H.h('canvas', { class: 'plein passant', 'aria-label': 'Le romanesco' });
    ctx.scene.append(rapide, fin);
    let A = null, B = null, raf = 0, bouge = true, bande = 0, dernier = 0, avant = 0, P = null, toileP = null;
    const PARTS = 40;
    try { A = rendeur(rapide); B = rendeur(fin); } catch (e) { console.error(e); }
    if (!A || !B) { ctx.note('Cet appareil ne peut pas calculer le volume.'); return { demonter() {} }; }
    const toucher = () => { bouge = true; bande = 0; dernier = performance.now(); fin.style.visibility = 'hidden'; };
    const taille = (c, k) => { c.width = Math.max(2, Math.round(c.clientWidth * k)); c.height = Math.max(2, Math.round(c.clientHeight * k)); };
    function dimensionner() {
      taille(rapide, 0.45);
      taille(fin, Math.min(g.devicePixelRatio || 1, 1.6));
      toucher();
    }
    H.gestes(rapide, {
      glisser(dx, dy) {
        if (P) { P.o.yaw = H.borne(P.o.yaw - dx * 0.003, -0.45, 0.45); P.o.pitch = H.borne(P.o.pitch + dy * 0.003, -0.35, 0.35); return; }
        vue.yaw -= dx * 0.008; vue.pitch = H.borne(vue.pitch + dy * 0.006, 0.05, 1.45); toucher();
      },
      pincer(f) {
        if (P) { P.aller(P.profondeur + Math.log(f) / -Math.log(BOURGEON.cs)); return; }
        vue.dist = H.borne(vue.dist / f, 2.1, 7.5); toucher();
      }
    });
    function plonger(bouton) {
      if (P) {
        P.liberer(); toileP.remove(); P = null; bouton.textContent = 'Plonger'; bouton.classList.remove('actif');
        rapide.style.opacity = ''; toucher(); return;
      }
      toileP = H.h('canvas', { class: 'plein passant' });
      ctx.scene.append(toileP);
      P = animation(toileP);
      if (!P) return;
      P.o.teinte = vue.teinte;
      rapide.style.opacity = '0'; fin.style.visibility = 'hidden';
      bouton.textContent = 'Remonter'; bouton.classList.add('actif');
      ctx.note('Un bourgeon, un romanesco entier, un bourgeon… sans fin. Glisse pour pencher la tête.');
    }
    const teinte = (n) => () => { vue.teinte = n; if (P) P.o.teinte = n; else toucher(); };
    ctx.outils([
      { nom: 'Plonger', faire: plonger },
      { nom: 'Vert', faire: teinte(0) },
      { nom: 'Ivoire', faire: teinte(2) },
      { nom: 'Songe', faire: teinte(1) },
      { nom: 'Image', faire: () => ctx.exporter(P ? toileP : bouge || bande < PARTS ? rapide : fin, 'romanesco.png') }
    ]);
    function boucle(ms) {
      raf = requestAnimationFrame(boucle);
      const dt = (ms - (avant || ms)) / 1000; avant = ms;
      if (P) P.avancer(dt, 1);
      else if (bouge) { A.dessiner(orbite(vue)); bouge = false; }
      else if (bande < PARTS && performance.now() - dernier > 300) {
        if (!bande) { fin.style.visibility = 'visible'; B.gl.disable(B.gl.SCISSOR_TEST); B.gl.clearColor(0, 0, 0, 0); B.gl.clear(B.gl.COLOR_BUFFER_BIT); }
        /* la première tranche est celle du haut : elle refait la reconnaissance grossière */
        B.dessiner(orbite(vue), [1 - (bande + 1) / PARTS, 1 - bande / PARTS]); B.gl.flush(); bande++;
      }
    }
    const obs = new ResizeObserver(dimensionner);
    obs.observe(ctx.scene);
    dimensionner(); boucle(0);
    ctx.note('Tourne-le, approche-toi : chaque pointe est un chou tout entier. « Plonger » pour descendre sans fin.');
    return {
      demonter() { cancelAnimationFrame(raf); obs.disconnect(); A.liberer(); B.liberer(); if (P) P.liberer(); },
      etat: () => Object.assign({}, vue)
    };
  }

  H.chou = { rendeur, vueDe, orbite, plongee, animation, BOURGEON };
  const FR = (g.FR = g.FR || {});
  FR.scenes = FR.scenes || {};
  FR.scenes.chou = scene();
  H.ateliers.inscrire({ id: 'chou', nom: 'Le romanesco', sous: 'en volume', monter });
})(window);
