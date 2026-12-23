/* La Lettre dans le sirop · ce que les quatre cuves ont en commun : toile, solveur, cadrage (loupe, écran tourné),
   dessin des encres par SI.encres, solides posés dans l'eau (galet, plaque, aile, verre), états, champ, photo, gestes. */
(function (SI) {
  'use strict';
  const NY = SI.noyau;

  /* les solides et la cuve, dessinés par-dessus l'encre (alpha prémultiplié : l'ombre assombrit, la matière couvre) */
  const FS_SOLIDES = () => `#version 300 es
precision highp float; precision highp int; in vec2 vUv; out vec4 o;
uniform vec2 uN; uniform sampler2D uPhi; uniform vec4 uCadre, uAxes; uniform vec2 uTaille; uniform int uLum; uniform float uGrain, uMur;
` + SI.fluide.GLSL_BRUIT + SI.fluide.FORMES + `
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vb(p); p = mat2(.8, .6, -.6, .8) * p * 2.07 + 3.7; a *= .5; } return s; }
void main(){
  vec2 u = uCadre.xy + vUv * uCadre.zw, s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5, p = s * uN;
  float d = texture(uPhi, s).x; float px = length(uCadre.zw * vec2(length(uAxes.xz * uN), length(uAxes.yw * uN)) / uTaille) * .7071;   // cases par pixel
  /* lumière dans le repère de l'écran : du haut à gauche ; on la ramène dans la cuve */
  vec2 Lx = normalize(vec2(-.55, .83)); vec2 L = vec2(dot(uAxes.xy, Lx), dot(uAxes.zw, Lx));
  vec4 r = vec4(0.);
  if (d < 40.){
    /* ombre portée : douce, un peu décalée, plus dense au contact */
    float ds = texture(uPhi, s - L * -uGrain * .0 + L * uGrain * .16 / uN).x;
    float om = .34 * exp(-max(ds, 0.) / (uGrain * .20)) + .30 * exp(-max(d, 0.) / (uGrain * .05));
    if (uLum == 1) om *= .5;
    r = vec4(vec3(.03, .035, .05) * om, om);
    /* la forme la plus proche */
    int K = -1; float dm = 1e4; for (int k = 0; k < 12; k++){ if (k >= uNF) break; float e = forme(k, p); if (e < dm){ dm = e; K = k; } }
    bool mur = K < 0 || (dm > d + .6 && dm > -.5);
    float g = mur ? 9. : uG[K].x;
    float couv = clamp(.5 - d / px, 0., 1.);
    if (couv > 0.){
      vec2 e = vec2(.75, 0.); vec2 n2 = vec2(texture(uPhi, s + e.xy / uN).x - texture(uPhi, s - e.xy / uN).x, texture(uPhi, s + e.yx / uN).x - texture(uPhi, s - e.yx / uN).x); n2 /= max(length(n2), 1e-4);
      float ep = max(-d, 0.); vec3 col;
      vec2 q = mur ? p : p - uF[K].xy; float T = mur ? uMur : uF[K].z;
      if (!mur){ float a = uF[K].w; q = vec2(cos(a) * q.x + sin(a) * q.y, -sin(a) * q.x + cos(a) * q.y); }
      if (g > .5 && g < 1.5){
        /* galet d'ardoise mouillée : dôme, grain, une veine de quartz, le reflet mou d'une fenêtre */
        float h = clamp(ep / (T * .92), 0., 1.), z = sqrt(max(1. - (1. - h) * (1. - h), 0.));
        vec2 w = q / T; float gr = fb(w * 5. + 7.), gf = fb(w * 23.);
        vec3 n = normalize(vec3(n2 * (1. - h) * 1.05 + (vec2(fb(w * 9.), fb(w * 9. + 31.)) - .47) * .22, z * .95 + .05));
        vec3 pierre = mix(vec3(.060, .072, .088), vec3(.150, .165, .180), gr) * (.72 + .6 * gf);
        float ve = abs(w.y * .82 + w.x * .34 - .16 + .20 * (fb(w * 1.7 + 2.) - .5) * 2.); float larg = .030 + .025 * fb(w * 3. + 9.);
        float v1 = smoothstep(larg, larg * .35, ve), v2 = smoothstep(.018, .004, abs(w.x * .8 - w.y * .5 + .33 + .12 * (fb(w * 2.6 + 5.) - .5) * 2.));
        pierre = mix(pierre, vec3(.62, .60, .56) * (.75 + .5 * gf), max(v1 * .85, v2 * .45));
        vec3 L3 = normalize(vec3(L * .8, .75)), V = vec3(0., 0., 1.), H = normalize(L3 + V);
        float dif = max(dot(n, L3), 0.), sp = pow(max(dot(n, H), 0.), 90.), nappe = smoothstep(.80, .97, dot(n, normalize(vec3(L * .62, .78))));
        float fre = pow(1. - clamp(n.z, 0., 1.), 3.);
        vec3 amb = uLum == 0 ? vec3(.62, .64, .66) : uLum == 1 ? vec3(.10, .08, .28) : vec3(.42, .38, .34);
        vec3 lam = uLum == 0 ? vec3(1.55, 1.5, 1.42) : uLum == 1 ? vec3(.16, .12, .55) : vec3(1.9, 1.62, 1.25);
        col = pierre * (amb + lam * dif) + lam * (.055 * nappe * (.8 + .4 * gf) + .30 * sp) + (uLum == 1 ? vec3(.05, .03, .22) : vec3(.85, .88, .90)) * fre * .34;
        col *= .55 + .45 * smoothstep(0., .22, h);
      } else {
        /* cylindre, plaque, aile, paroi : verre épais taillé ; le bord concentre la lumière, le cœur la laisse passer */
        float R = g < .5 ? T : max(uGrain * .10, 2.); float h = clamp(ep / R, 0., 1.);
        float bord = exp(-ep / (R * .16 + px)), lis = exp(-pow(abs((ep - R * .22) / (R * .07 + px * .6)), 2.));
        float cote = dot(n2, L);
        vec3 teinte = uLum == 1 ? vec3(.03, .035, .12) : uLum == 0 ? vec3(.62, .73, .72) : vec3(.52, .56, .50);
        col = teinte * (1. - .62 * bord) ;
        col += (uLum == 1 ? vec3(.10, .10, .45) : vec3(.42)) * lis * (.35 + .65 * max(cote, 0.));
        col += (uLum == 1 ? vec3(.12, .12, .5) : vec3(.9)) * pow(max(cote, 0.), 5.) * exp(-pow(abs((ep - R * .42) / (R * .13 + px)), 2.)) * .6;
        if (g < .5) col = mix(col, col * (.9 + .25 * dot(q / T, L)), .8);
      }
      col = mix(col * 12.92, 1.055 * pow(max(col, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, col));
      r = mix(r, vec4(col, 1.), couv);
    }
  }
  o = r;
}`;

  /* le bac de verre : parois, fond épais, surface de l'eau et son ménisque, ombre sur la table */
  const FS_BAC = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform vec4 uCadre; uniform vec2 uTaille; uniform int uLum; uniform float uK; uniform vec2 uCl;   // uCl : (0 côte à côte, 1 l'une sur l'autre ; part de l'intervalle, 0 = une seule cuve)
void main(){
  vec2 s = uCadre.xy + vUv * uCadre.zw, e = uCadre.zw / uTaille * uK;   // e : un pixel d'interface, en fraction du bac
  vec2 bas = vec2(0.), hau = vec2(1.);
  if (uCl.y > 0.){ if (uCl.x < .5){ if (s.x > .5) bas.x = .5 + .5 * uCl.y; else hau.x = .5 - .5 * uCl.y; } else { if (s.y > .5 - .10 * uCl.y) bas.y = .5 + .5 * uCl.y; else hau.y = .5 - .5 * uCl.y; } }
  float g = (bas.x - s.x) / e.x, d = (s.x - hau.x) / e.x, x = max(g, d), y = (bas.y - s.y) / e.y, h = (s.y - hau.y) / e.y;   // distances hors du bac (px)
  float ep = 6., ef = 13., rebord = 16.;
  vec4 r = vec4(0.); vec3 sombre = uLum == 1 ? vec3(.10, .11, .30) : uLum == 0 ? vec3(.36, .47, .47) : vec3(.30, .30, .25), clair = uLum == 1 ? vec3(.22, .24, .62) : vec3(1.);
  float fo = uLum == 1 ? .5 : 1.;
  bool haut = h > rebord;
  if (!haut && (x > 0. || y > 0.)){
    float dx = max(x - ep, 0.), dy = max(y - ef, 0.), l = length(vec2(dx, dy));
    if (l > 0.){ float a = .20 * exp(-l / 9.) * fo * smoothstep(rebord, rebord - 12., h); r = vec4(vec3(.10, .09, .08) * a, a); }
    else {
      float t = y > 0. ? y / ef : x / ep;                 // 0 côté eau, 1 côté air
      float a = .13 + .55 * exp(-t * (y > 0. ? 9. : 5.)) + .42 * exp(-(1. - t) * (y > 0. ? 10. : 5.));
      float b = exp(-pow(abs((t - .42) / .13), 2.)) * .75;
      vec3 c = mix(sombre, clair, b); a = max(a * .8, b * .8) * fo; r = vec4(c * a, a);
    }
  } else if (y <= 0. && x <= 0.){
    /* contact de l'eau et du verre : un filet d'ombre, à l'intérieur */
    float i = min(min(-x, -y) , 40.); float a = .10 * exp(-i / 2.2) * fo; r = vec4(sombre * .5 * a, a);
    float men = 5. * exp(x / 7.), z = h - men;            // l'eau remonte le long du verre
    float li = exp(-pow(abs(z / .9), 2.)) * .50, sous = exp(-pow(abs((z + 3.) / 2.2), 2.)) * .55 * (uLum == 1 ? .4 : 1.);
    if (z < 6.){ float A = max(li, sous) * fo; vec3 c = mix(clair, sombre * .8, li / max(li + sous, 1e-3)); vec4 q = vec4(c * A, A); r = q + r * (1. - A); }
  }
  o = r;
}`;

  /* paillettes de mica : chacune est une plaque emportée et tournée par l'eau. On remonte le trajet de l'eau ;
     la déformation subie dit vers où les plaques se sont couchées (surface matérielle : Jeffery 1922, Savaş 1985),
     et un grain semé sur la matière elle-même s'étire en soie. Rien n'est plaqué : arrête l'eau, la soie s'éteint. */
  const FS_NACRE_A = `#version 300 es
precision highp float; in vec2 vUv; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
uniform vec2 uN; uniform float uPer; uniform sampler2D uVel; uniform vec4 uCadre, uAxes; uniform vec3 uAge;
vec2 vitesse(vec2 p){ vec2 a = p + vec2(.5, 0.), b = p + vec2(0., .5); return vec2(texture(uVel, a / (uN + 1.)).x, texture(uVel, b / (uN + 1.)).y); }
vec2 trajet(vec2 p, float T){ float h = T / 7.; for (int i = 0; i < 7; i++){ vec2 v = vitesse(p); p -= h * vitesse(p - .5 * h * v); } return p; }
void main(){ vec2 u = uCadre.xy + vUv * uCadre.zw, s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5, p = s * uN; o0 = vec4(trajet(p, uAge.x), trajet(p, uAge.y)) ; o1 = vec4(trajet(p, uAge.z) - p, 0., 1.); }`;
  const FS_NACRE_B = () => `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o;
` + SI.encres.GLSL + `
uniform sampler2D uXa, uXf, uE0, uE1; uniform vec2 uN, uTaille, uTX, uCl; uniform vec4 uCadre, uAxes; uniform vec2 uPoids, uGr; uniform float uCase, uBac; uniform int uLum;
float gr(vec2 X, float g){ X *= uCase * .40; return .50 * siBruit(X + g) + .26 * siBruit(X * 2.03 - g) + .24 * siBruit(X * .37 + 9. * g); }
void main(){
  vec2 u = uCadre.xy + vUv * uCadre.zw, s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5;
  vec2 e = 1. / uTX, pc = uCadre.zw / uTX; // pas d'un texel, en cuve
  vec2 dx = vec2(uAxes.x, uAxes.z) * pc.x * uN * 2., dy = vec2(uAxes.y, uAxes.w) * pc.y * uN * 2.;
  vec2 gx = (texture(uXf, vUv + vec2(e.x, 0.)).xy - texture(uXf, vUv - vec2(e.x, 0.)).xy) / length(dx), gy = (texture(uXf, vUv + vec2(0., e.y)).xy - texture(uXf, vUv - vec2(0., e.y)).xy) / length(dy);
  gx += normalize(dx); gy += normalize(dy);                                   // dérivées de l'origine selon l'écran
  float a = dot(gx, gx), b = dot(gx, gy), d = dot(gy, gy), q = sqrt(.25 * (a - d) * (a - d) + b * b), lam = .5 * (a + d) + q;
  float couche = 1. - 1. / max(lam, 1.), t2 = atan(2. * b, a - d);             // part de paillettes couchées, deux fois l'angle de leur normale
  vec4 X = texture(uXa, vUv); float n = (uPoids.x * (gr(X.xy, uGr.x) - .5) + uPoids.y * (gr(X.zw, uGr.y) - .5)) / length(uPoids) + .5;
  float f = .5 + .5 * cos(t2 - 1.92), ec = mix(.36, .02 + .98 * f * f * (3. - 2. * f), couche);   // miroir : ne brillent que les plaques tournées vers la fenêtre
  float soie = clamp((n - .5) * 2.6, -1., 1.), v = ec * (1. + (.14 + .52 * couche) * soie) + .05 * soie * couche, pt = smoothstep(.70, .86, n) * smoothstep(.45, .95, ec);
  vec3 creux = vec3(.050, .085, .165), argent = vec3(.955, .925, .880), col = mix(creux, argent, clamp(v, 0., 1.)) + pt * vec3(.22, .22, .20);
  col *= mix(vec3(1.), vec3(1.03, 1., .955), smoothstep(.45, .95, v));
  if (uLum == 1) col = col * vec3(.13, .13, .26) + siEmis(texture(uE0, vUv), texture(uE1, vUv)) * .5 * (.35 + .9 * v); else {   // les encres teintent franchement le mica, qui s'irise selon la façon dont il est couché
    col *= exp(-.55 * siOD(texture(uE0, vUv), texture(uE1, vUv)));
    col *= mix(vec3(1.), .66 + .52 * cos(t2 + vec3(0., 2.09, 4.19)) * .65 + .34, couche * .45 * smoothstep(.25, .8, v));
  }
  if (uLum == 2) col *= vec3(1., .955, .87);
  vec2 bas = vec2(0.), hau = vec2(1.); if (uCl.y > 0.){ if (uCl.x < .5){ if (s.x > .5) bas.x = .5 + .5 * uCl.y; else hau.x = .5 - .5 * uCl.y; } else { if (s.y > .5) bas.y = .5 + .5 * uCl.y; else hau.y = .5 - .5 * uCl.y; } }
  float dedans = uBac > .5 && (s.x < bas.x || s.y < bas.y || s.x > hau.x || s.y > hau.y) ? 0. : 1.;
  o = vec4(siSRGB(siCourbe(col)) + (siTrame(gl_FragCoord.xy) - .5) / 255., 1.) * dedans;
}`;

  /* o : { hote, ctx, id, orientee (le courant suit le grand côté), marge: [amont, aval] (part cachée), cases, fin, bords, adherent,
           regler(F, G, Q) (les lois, sur un solveur neuf), partir(F, G, Q) (pose la scène), avancer(F, dt) (avant chaque pas),
           cloison(L, H) → [0 côte à côte | 1 l'une sur l'autre, intervalle en px] } */
  /* paliers : cases de vitesse, finesse de l'encre, pas de temps, finesse du voile. En éco et en normal, un pas de calcul
     pour deux images : entre deux pas l'image glisse avec le courant (la carte de retour le permet, sans rien refaire). */
  const PALIERS = {
    eco: { cases: 0.55, fin: 4, pas: 1 / 30, voile: 3, fond: 3 },
    normal: { cases: 1, fin: 5, pas: 1 / 30, voile: 2, fond: 4 },
    beau: { cases: 1.3, fin: 5, pas: 1 / 60, voile: 2, fond: 4 }
  };
  function creer(o) {
    const { hote, ctx } = o;
    const toile = NY.toile(hote, { budget: 2.2e6 });
    const canvas = toile.canvas;
    let C, gl, F = null, encres = null, Psol = null, Pbac = null, Pna = null, Pnb = null, Kna = null, Pex = null, Tex = null, L = 0, H = 0, dpr = 1, sale = true, perdu = false, pause = false, actif = true, reste = 0;
    const G = { l: 1, h: 1, k: 1, portrait: false, axes: [1, 0, 0, 1], base: [0, 0, 1, 1], zoom: 1, cx: 0.5, cy: 0.5, lumiere: 'blanc', regard: 'encre', vitesse: 1 };
    const Q = { get F() { return F; }, get C() { return C; }, get gl() { return gl; }, G, canvas, pas: 1 / 60, unite: 1 };
    const palier = () => PALIERS[ctx.qualite ? ctx.qualite.niveau : 'normal'] || PALIERS.normal;

    function contexte() {
      C = VGL.creer(canvas, { alpha: false, antialias: false, depth: false, preserve: !!o.preserve, nom: 'sirop ' + o.id, perdu() { perdu = true; }, restaure() { perdu = false; ressources(); monter(); if (garde) { Q.restaurer(garde); if (o.apresRetour) o.apresRetour(); } } });
      if (!C) throw new Error('WebGL 2 absent');
      gl = C.gl;
    }
    let garde = null, cacher = null;
    function ressources() { encres = SI.encres.rendu(gl); Psol = C.programme(null, FS_SOLIDES(), 'solides'); Pbac = o.bac ? C.programme(null, FS_BAC, 'bac') : null; Pna = Pnb = Kna = Pex = Tex = null; F = null; }
    contexte(); ressources();

    /* la cuve dans l'écran : pleine page (courants), ou bac de verre posé sur la table (o.bac) */
    function zone() {
      if (!o.bac) return { x: 0, y: 0, w: L, h: H };
      const m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, c = Math.max(10, Math.min(L, H) * 0.03), b = Math.max(c * 1.6, (m.bas || 0) + 10), t = Math.max(H * 0.035, (m.haut || 0) * 0.6 + 8);
      return { x: c, y: t, w: L - 2 * c - (m.droite || 0), h: H - t - b };
    }
    function geometrie() {
      const zn = zone(), asp = o.orientee ? Math.max(L, H) / Math.min(L, H) : zn.w / zn.h, port = !!o.orientee && H > L;
      const cases = (o.cases || 60000) * palier().cases;
      const ma = o.marge || [0, 0], long = asp * (1 + ma[0] + ma[1]);
      let m = Math.max(64, 32 * Math.round(Math.sqrt(cases / long) / 32)), n = 16 * Math.ceil(m * long / 16 - 0.05);
      if (long < 1) { n = Math.max(64, 32 * Math.round(Math.sqrt(cases * long) / 32)); m = 16 * Math.ceil(n / long / 16 - 0.05); }
      return { n, m, port, asp };
    }
    function cadrer() {
      const g = geometrie();
      G.portrait = g.port;
      // portrait : le courant descend l'écran ; s (le long) = 1 - v, t (en travers) = u : même sens de rotation des tourbillons
      G.axes = g.port ? [0, -1, 1, 0] : [1, 0, 0, 1];
      const n = F ? F.n : g.n, m = F ? F.m : g.m, vis = m * g.asp / n, ma = o.marge || [0, 0], a = (1 - vis) * (ma[0] / ((ma[0] + ma[1]) || 1));
      if (o.bac) {   // le bac garde ses proportions : écran tourné, il rapetisse au lieu de s'étirer
        let z = zone(); const r = n / m; let w = z.w, h = z.h; if (w / h > r) w = h * r; else h = w / r;
        z = { x: z.x + (z.w - w) / 2, y: z.y + (z.h - h) / 2, w, h }; G.zone = z; G.base = [-z.x / z.w, -(H - z.y - z.h) / z.h, L / z.w, H / z.h];
      }
      else if (!o.orientee) { G.base = m * g.asp <= n ? [(1 - vis) / 2, 0, vis, 1] : [0, 0, 1, n / g.asp / m]; }
      else if (vis <= 1) G.base = g.port ? [0, 1 - a - vis, 1, vis] : [a, 0, vis, 1];
      else G.base = g.port ? [(1 - 1 / vis) / 2, 0, 1 / vis, 1] : [0, (1 - 1 / vis) / 2, 1, 1 / vis];
    }
    function cadre() { const z = 1 / G.zoom, b = G.base; return [b[0] + b[2] * (G.cx - z / 2), b[1] + b[3] * (G.cy - z / 2), b[2] * z, b[3] * z]; }
    Q.borner = function () { G.zoom = Math.min(14, Math.max(1, G.zoom)); const z = 0.5 / G.zoom; G.cx = Math.min(1 - z, Math.max(z, G.cx)); G.cy = Math.min(1 - z, Math.max(z, G.cy)); sale = true; };
    /* px CSS de l'hôte → cases ; et retour */
    Q.versCases = function (x, y) {
      const c = cadre(), u = c[0] + x / L * c[2] - 0.5, v = c[1] + (1 - y / H) * c[3] - 0.5, a = G.axes;
      return [(a[0] * u + a[1] * v + 0.5) * F.n, (a[2] * u + a[3] * v + 0.5) * F.m];
    };
    Q.versEcran = function (x, y) {
      const c = cadre(), a = G.axes, s = x / F.n - 0.5, t = y / F.m - 0.5, u = a[0] * s + a[2] * t + 0.5, v = a[1] * s + a[3] * t + 0.5;
      return [(u - c[0]) / c[2] * L, (1 - (v - c[1]) / c[3]) * H];
    };
    Q.parCase = () => cadre()[2] * (G.portrait ? F.m : F.n) / L;   // cases par px CSS
    Q.vecteur = function (dx, dy) { const c = cadre(), a = G.axes, u = dx / L * c[2], v = -dy / H * c[3]; return [(a[0] * u + a[1] * v) * F.n, (a[2] * u + a[3] * v) * F.m]; };

    let clo = [0, 0], niveauFait = '';
    function neuf(g, cloison) {
      Kna = null; const p = palier(); niveauFait = p; Q.pas = p.pas; Q.unite = Math.min(g.n, g.m) / 160;
      const f = SI.fluide.creer(C, { n: g.n, m: g.m, encre: p.fin, bords: o.bords, adherent: o.adherent, cycles: o.cycles });
      f.voileFin = p.voile; f.fond = p.fond; const c = cloison || (o.cloison && o.cloison(zone().w, zone().h)); clo = cloison ? c : c ? [c[0], c[1] / (c[0] ? zone().h : zone().w)] : [0, 0]; Q.cloison = clo;
      return f;
    }
    function monter(g, cloison) { Q.oterSonde(); if (F) F.detruire(); F = neuf(g || geometrie(), cloison); cadrer(); o.regler(F, G, Q); o.partir(F, G, Q); reste = 0; sale = true; }
    /* ce que la personne a fait dans un bac ne s'efface pas quand l'écran tourne */
    let touche = false, prevenu = false;
    Q.marquer = () => { touche = true; };
    /* rouvrir un état pris sur un bac d'une autre forme (écran tourné) : on refait ce bac-là */
    Q.adopter = (grille, cloison) => {
      if (!o.bac || !F || !grille) return;
      if (Math.abs((grille[0] / grille[1]) / (F.n / F.m) - 1) > 0.03 || (cloison && Q.cloison && cloison[0] !== Q.cloison[0])) monter({ n: grille[0], m: grille[1] }, cloison);
      touche = true;
    };
    /* autre grille, même histoire : vitesses, encres et solides passent d'un solveur à l'autre sur la carte graphique */
    function migrer(g) {
      const A = F, rx = g.n / A.n, ry = g.m / A.m; F = neuf(g);
      F.formes = A.formes.map((f) => Object.assign({}, f, { x: f.x * rx, y: f.y * ry, taille: f.taille * ry, vx: 0, vy: 0 }));
      F.murs = A.murs.map((q) => [q[0] * rx, q[1] * ry, q[2] * rx, q[3] * ry]); F.polys = A.polys.map((q) => q.map((v) => [v[0] * rx, v[1] * ry]));
      cadrer(); o.regler(F, G, Q); F.solides(); F.reprendre(A); if (o.migre) o.migre(F, rx, ry); if (perle) { perle.x *= rx; perle.y *= ry; }
      A.detruire(); sale = true;
    }
    Q.recommencer = () => { touche = prevenu = false; if (L) monter(); };
    Q.sale = () => { sale = true; };
    const oterEcoute = ctx.qualite && ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { if (!F || perdu) return; if (L) { const t = toile.tailler(L, H, dpr, ctx.qualite.echelle); G.l = t.w; G.h = t.h; G.k = t.k; } if (palier() !== niveauFait) migrer(geometrie()); sale = true; }) : null;

    Q.taille = function (l, h, d) {
      const avant = F && geometrie().asp;
      L = Math.max(1, l); H = Math.max(1, h); dpr = d || 1;
      const t = toile.tailler(L, H, dpr, ctx.qualite ? ctx.qualite.echelle : 1); G.l = t.w; G.h = t.h; G.k = t.k;
      if (!F) monter();
      else {
        const g = geometrie(), autre = g.n !== F.n || g.m !== F.m;
        if (o.bac) {
          if (autre && !touche) monter();
          else { cadrer(); if (autre && !prevenu) { prevenu = true; ctx.toast('La cuve garde sa forme : rien n’est effacé.'); } }
        } else if (autre && !(o.orientee && Math.abs(avant - g.asp) < 0.02)) migrer(g); else cadrer();
      }
      Q.borner(); sale = true;
    };

    Q.un = function (dt) { if (o.avancer) o.avancer(F, dt, Q); F.pas(dt); suivrePerle(dt); sale = true; };
    /* pas fixe ; au plus trois pas par image, le retard est oublié (la lenteur ralentit, elle ne casse rien) */
    Q.avancer = function (dt) {
      if (!actif || pause || !F || perdu) return 0;
      reste = Math.min(reste + dt * G.vitesse, (Q.pas > 0.03 ? 2 : 3) * Q.pas + 1e-6); let k = 0; sale = true;
      while (reste >= Q.pas - 1e-6) { Q.un(Q.pas); reste -= Q.pas; k++; }
      return k;
    };
    /* sans dessiner, même endormi : la presse fait poser la cuve cachée */
    Q.vivre = function (dt) {
      if (!F || perdu) return; reste += Math.min(dt, 0.25);
      while (reste >= Q.pas - 1e-6) { Q.un(Q.pas); reste -= Q.pas; }
    };
    /* une petite perle de verre que le courant emporte vraiment ; elle donne la vitesse et le sens du tourbillon où elle passe */
    let perle = null, elPerle = null, suivi = 0;
    Q.lacherSonde = function (x, y) {
      perle = { x, y, v: [0, 0, 0] }; suivi = 0;
      if (!elPerle) { elPerle = document.createElement('div'); elPerle.className = 'si-perle'; elPerle.style.cssText = 'position:absolute;left:0;top:0;width:15px;height:15px;margin:-7.5px;border-radius:50%;pointer-events:none;background:radial-gradient(circle at 34% 30%,#fff 0 12%,rgba(255,255,255,.35) 30%,rgba(255,190,90,.55) 62%,rgba(120,60,10,.75));box-shadow:0 2px 5px rgba(30,20,10,.4),0 0 0 1.5px rgba(255,255,255,.75)'; hote.appendChild(elPerle); }
      placerPerle();
    };
    Q.oterSonde = function () { perle = null; if (elPerle) elPerle.remove(); elPerle = null; };
    /* { x, y (0..1, haut gauche), vitesse, vorticite, force 0..1, sens -1..1 } ou null */
    Q.sonde = function () {
      if (!perle) return null; const e = Q.versEcran(perle.x, perle.y), E = o.vortEchelle ? o.vortEchelle(F) : 6, s = Math.max(-1, Math.min(1, perle.v[2] / E));
      return { x: e[0] / L, y: e[1] / H, vitesse: Math.hypot(perle.v[0], perle.v[1]) / F.m, vorticite: perle.v[2], force: Math.abs(s), sens: s };
    };
    function placerPerle() { if (!elPerle || !perle) return; const e = Q.versEcran(perle.x, perle.y); elPerle.style.transform = 'translate(' + e[0].toFixed(1) + 'px,' + e[1].toFixed(1) + 'px)'; }
    function suivrePerle(dt) {
      if (!perle) return; if (suivi++ % 2 === 0) perle.v = F.sonder(perle.x, perle.y);
      perle.x += perle.v[0] * dt; perle.y += perle.v[1] * dt;
      const e = Q.versEcran(perle.x, perle.y); if (o.orientee && (e[0] < -20 || e[1] < -20 || e[0] > L + 20 || e[1] > H + 20)) { if (perle.x > 0.6 * F.n) Q.oterSonde(); }
      if (perle && !o.orientee) { perle.x = Math.max(2, Math.min(F.n - 2, perle.x)); perle.y = Math.max(2, Math.min(F.m - 2, perle.y)); }
    }
    function peindre(w, h, cible, t) {
      const cd = cadre(), e = F.montrer(w, h, cd, G.axes, reste > 1e-4 ? reste : 0); let vort = null, vortEchelle = 1;
      if (G.regard === 'vorticite') {
        const ch = F.montrerChamps(Math.ceil(w / 2), Math.ceil(h / 2), cd, G.axes, o.derive && o.derive(F)); vort = ch;
        vortEchelle = o.vortEchelle ? o.vortEchelle(F) : 6;
      }
      encres.dessiner(Object.assign({ c0: e.t0, c1: e.t1, cible, vue: [0, 0, w, h], lumiere: G.lumiere, regard: G.regard === 'nacre' ? 'encre' : G.regard, vort: vort && Q.canalVort(vort, w, h), vortEchelle, t }, o.matiere ? o.matiere(F, G) : null));
      if (G.regard === 'nacre') nacre(w, h, cd, e, cible);
      if (!o.cloison && (F.formes.length || F.murs.length || F.polys.length)) {
        const a = new Float32Array(48), b = new Float32Array(48), genres = { cylindre: 0, galet: 1, plaque: 2, aile: 3 }; let grain = o.grain || F.m * 0.08;
        F.formes.slice(0, 12).forEach((q, i) => { a.set([q.x + (q.vx || 0) * reste, q.y + (q.vy || 0) * reste, q.taille, q.angle || 0], i * 4); b.set([genres[q.genre] || 0, q.minceur == null ? 0.12 : q.minceur, 0, 0], i * 4); grain = i ? Math.max(grain, q.taille) : q.taille; });
        C.passe(Psol, cible, { uN: [F.n, F.m], uPhi: F.phi, uCadre: cd, uAxes: G.axes, uTaille: [w, h], uLum: G.lumiere === 'noir' ? 1 : G.lumiere === 'atelier' ? 2 : 0, uGrain: grain, uMur: F.rayonMur, uNF: Math.min(12, F.formes.length), uF: a, uG: b }, { melange: 'premult', vue: [0, 0, w, h] });
      }
      if (Pbac) C.passe(Pbac, cible, { uCadre: cd, uTaille: [w, h], uK: w / L, uCl: clo, uLum: G.lumiere === 'noir' ? 1 : G.lumiere === 'atelier' ? 2 : 0 }, { melange: 'premult', vue: [0, 0, w, h] });
    }
    function nacre(w, h, cd, e, cible) {
      if (!Pna) { Pna = C.programme(null, FS_NACRE_A, 'paillettes : trajets'); Pnb = C.programme(null, FS_NACRE_B(), 'paillettes'); }
      const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), T = 1.05, t = F.temps + reste, a = (t / T) % 1, b = (a + 0.5) % 1;
      if (!Kna || Kna.w !== w2 || Kna.h !== h2) { if (Kna && Kna.F === F) F.jeterPaire(Kna); Kna = F.paire(w2, h2); Kna.F = F; }
      const u = { uN: [F.n, F.m], uCadre: cd, uAxes: G.axes };
      C.passe(Pna, Kna, Object.assign({ uVel: F.vitesse, uAge: [a * T, b * T, 0.55] }, u));
      C.passe(Pnb, cible, Object.assign({ uXa: Kna.t0, uXf: Kna.t1, uE0: e.t0, uE1: e.t1, uTX: [w2, h2], uTaille: [w, h], uPoids: [1 - Math.abs(2 * a - 1), 1 - Math.abs(2 * b - 1)], uGr: [Math.floor(t / T) * 3.7 % 97, Math.floor(t / T + 0.5) * 5.3 % 89 + 40], uCase: w / L / Q.parCase(), uBac: o.bac ? 1 : 0, uCl: clo, uLum: G.lumiere === 'noir' ? 1 : G.lumiere === 'atelier' ? 2 : 0 }, u), { melange: 'premult', vue: [0, 0, w, h] });
    }
    /* SI.encres lit la vorticité dans le canal rouge : petite passe d'extraction */
    Q.canalVort = function (ch) {
      if (!Pex || Pex.C !== gl) { Pex = C.programme(null, '#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = vec4(texture(uT, vUv).b, 0., 0., 1.); }', 'canal'); Pex.C = gl; }
      if (!Tex || Tex.w !== ch.w || Tex.h !== ch.h) { if (Tex) C.liberer(Tex); Tex = C.cible(ch.w, ch.h, { format: 'r16f' }); }
      C.passe(Pex, Tex, { uT: ch }); return Tex;
    };
    Q.dessiner = function (t) { if (!F || perdu || !actif || !sale) return; sale = false; peindre(G.l, G.h, null, t); placerPerle();
      if (perle && !pause && ctx.son && ctx.son.continu) { const s = Q.sonde(); ctx.son.continu('sonde', { force: s.force, hauteur: 0.5 + 0.5 * s.sens }); }
    };

    Q.pause = (oui) => { pause = oui == null ? !pause : !!oui; };
    Q.enPause = () => pause; Q.eveille = () => actif && !perdu;
    Q.actif = function (oui) {
      actif = !!oui; reste = 0; if (actif) sale = true;
    };
    Q.photo = function (largeur) {
      const w = Math.min(3200, Math.round(largeur || 2000)), h = Math.round(w * H / L), K = C.cible(w, h, { format: 'rgba8' });
      peindre(w, h, K, 0);
      const d = C.lire(K); C.liberer(K); sale = true;
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
      for (let j = 0; j < h; j++) im.data.set(d.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      x.putImageData(im, 0, 0); return Promise.resolve(c);
    };

    /* champ : concentrations, vitesses, tourbillons, solides, vus de l'écran (origine en haut à gauche) */
    /* les passes sont lancées tout de suite ; `lire` dit comment relire ; rend la fonction qui met les pixels en forme */
    function prendreChamp(op, lire) {
      const l = Math.max(16, Math.round((op && op.largeur) || 512)), h = Math.max(16, Math.round(o.bac ? l * F.m / F.n : l * H / L)), b = o.bac ? [0, 0, 1, 1] : G.base, a = G.axes;
      const e = F.montrer(l, h, b, a), A = lire(e, l, h, 0), B = lire(e, l, h, 1);
      const V = lire(F.montrerChamps(l, h, b, a), l, h, 0), ech = l / (b[2] * (G.portrait ? F.m : F.n)), temps = F.temps;
      sale = true;
      const former = () => {
        const n = l * h, c = new Float32Array(n * 5), vit = new Float32Array(n * 2), vort = new Float32Array(n), solide = new Uint8Array(n);
        for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
          const s = ((h - 1 - j) * l + i) * 4, d = j * l + i;
          c[d * 5] = A[s]; c[d * 5 + 1] = A[s + 1]; c[d * 5 + 2] = A[s + 2]; c[d * 5 + 3] = A[s + 3]; c[d * 5 + 4] = B[s];
          vit[d * 2] = V[s] * ech; vit[d * 2 + 1] = -V[s + 1] * ech; vort[d] = V[s + 2]; solide[d] = V[s + 3] < 0 ? 1 : 0;
        }
        return { sonde: Q.sonde(), l, h, c, vit, vort, solide, forme: 'rect', temps };
      };
      return { l, h, former };
    }
    /* champ : concentrations, vitesses, tourbillons, solides, vus de l'écran (origine en haut à gauche) */
    Q.champ = function (op) {
      return prendreChamp(op, (e, l, h, k) => {
        const t = new Float32Array(l * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, e.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, t);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return t;
      }).former();
    };
    /* la même lecture sans attendre la carte : rend une fonction qui donne le champ quand il est arrivé, null avant */
    Q.champDiffere = function (op) {
      const d = SI.noyau.differe(gl), p = prendreChamp(op, (e, l, h, k) => d.lire(e.f, l, h, true, k));
      return Object.assign(() => (d.pret() ? p.former() : null), { l: p.l, h: p.h });
    };

    /* état compact : vitesses à demi-finesse (8 bits), encres présentes seulement (8 bits, pleine finesse, serrées), solides, temps */
    Q.etat = function () {
      const e = { v: 1, banc: o.id, temps: F.temps, lumiere: G.lumiere, regard: G.regard, grille: [F.n, F.m], base: 1 };
      const k = F.garderVitesse(2, 1); e.vit = { l: k.l, h: k.h, max: k.max, v: NY.coder(k.v) };
      const x = F.serrerEncre(430000); e.enc = { l: x.l, h: x.h, pas: x.pas, bornes: x.bornes, o: NY.coder(x.o) };
      e.formes = F.formes.map((f) => ({ genre: f.genre, x: f.x / F.m, y: f.y / F.m, taille: f.taille / F.m, angle: f.angle, minceur: f.minceur }));
      e.murs = F.murs.map((s) => s.map((v) => +(v / F.m).toFixed(4))); e.polys = F.polys.map((q) => q.map((v) => v.map((c) => +(c / F.m).toFixed(4))));
      return e;
    };
    /* se pose sur la grille courante, même d'une autre finesse (les longueurs suivent la largeur de la cuve) */
    Q.restaurer = function (e) {
      if (!F || !e || !e.vit) return false;
      const r = F.m / e.grille[1];
      if (e.formes) F.formes = e.formes.map((f) => Object.assign({}, f, { x: f.x * F.m, y: f.y * F.m, taille: f.taille * F.m, vx: 0, vy: 0 }));
      if (e.murs) F.murs = e.murs.map((s) => s.map((v) => v * F.m)); if (e.polys) F.polys = e.polys.map((q) => q.map((v) => v.map((c) => c * F.m))); F.solides();
      F.poserVitesse({ l: e.vit.l, h: e.vit.h, max: e.vit.max, v: NY.decoder(e.vit.v) }, r);
      F.desserrerEncre({ l: e.enc.l, h: e.enc.h, pas: e.enc.pas, bornes: e.enc.bornes, o: NY.decoder(e.enc.o) }); F.temps = e.temps || 0; reste = 0;
      if (e.lumiere) G.lumiere = e.lumiere; if (e.regard) G.regard = e.regard; sale = true; return true;
    };
    /* ce que toutes les instances partagent ; surRegler(cle, v) fait le reste */
    Q.base = function (R, surRegler) {
      return {
        taille: Q.taille, pause: Q.pause, enPause: Q.enPause, actif: Q.actif, photo: Q.photo, champ: Q.champ, champDiffere: Q.champDiffere, sonde: Q.sonde,
        regler(c, v) { if (c === 'lumiere' || c === 'regard') { G[c] = v; sale = true; return; } R[c] = v; if (F) surRegler(c, v, F); sale = true; },
        etat: () => Object.assign(Q.etat(), { r: Object.assign({}, R) }), _: Q
      };
    };
    Q.regard = () => ({ cle: 'regard', nom: 'Regard', type: 'choix', valeur: G.regard, options: [{ id: 'encre', nom: 'Encres' }, { id: 'nacre', nom: 'Nacre' }, { id: 'vorticite', nom: 'Tourbillons' }], groupe: 'matiere' });
    /* un geste de la main dans l'eau, de a à b (cases) ; dx, dy : px CSS parcourus depuis le dernier évènement */
    Q.pousser = function (a, b, dx, dy, r, k) {
      const v = Q.vecteur(dx, dy), M = 250 * Q.unite, n = Math.hypot(v[0], v[1]) * 45, e = n > M ? M / n : 1;
      if (F.doigts.length < 10) F.doigts.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], vx: v[0] * 45 * e, vy: v[1] * 45 * e, r: r || 8 * Q.unite, k: k || 0.55 });
    };
    Q.jouer = function (a) {
      if (!F || !a) return; touche = true; const p = Q.versCases((a.x || 0) * L, (a.y || 0) * H);
      if (a.type === 'remuer') { const v = Q.vecteur(a.dx * L, a.dy * H); F.doigts.push({ x0: p[0], y0: p[1], x1: p[0] + v[0], y1: p[1] + v[1], vx: v[0] * 20, vy: v[1] * 20, r: 8 * Q.unite, k: 0.5 }); }
      else if (a.type === 'perturber') F.doigts.push({ x0: p[0], y0: p[1], x1: p[0] + 0.1, y1: p[1], vx: 0, vy: 110 * Q.unite * (a.force || 1), r: 9 * Q.unite, k: 0.7 });
    };
    Q.icones = ICONES;
    Q.detruire = function () { if (oterEcoute) oterEcoute(); document.removeEventListener('visibilitychange', cacher); Q.oterSonde(); if (F) F.detruire(); if (encres) encres.detruire(); const x = gl.getExtension('WEBGL_lose_context'); if (C.garde && C.garde.detruire) C.garde.detruire(); if (x && !perdu) x.loseContext(); canvas.remove(); };
    /* Android reprend le contexte quand l'application passe derrière : on garde l'état au moment où l'écran se cache */
    cacher = () => { if (document.hidden && F && !perdu && F.pasFaits) garde = Q.etat(); }; document.addEventListener('visibilitychange', cacher);
    return Q;
  }

  const ic = (d) => '<svg viewBox="0 0 24 24">' + d + '</svg>';
  const ICONES = {
    main: ic('<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v7c0 4-2 6.500-5.500 6.500S7 19 5.500 16L4 13c1-1.500 3-1 4 1"/>'),
    perle: ic('<circle cx="12" cy="12" r="5.500"/><path d="M10 10.500a2 2 0 0 1 2-1.500M3 19c4 0 4-2 7-2s4 3 11 1"/>'),
    poser: ic('<path d="M7 9c2-4 9-4 11 1s-1 9-6 9-7-6-5-10z"/><path d="M12 9.500v5M9.500 12h5"/>'),
    dessiner: ic('<path d="M4 20c1-5 4-3 6-6s-2-5 1-7 6 1 9-3"/><path d="M4 20h5"/>'),
    gomme: ic('<path d="M9 19 4 14l9-9 6 6-8 8H9z"/><path d="m8.500 9.500 6 6M9 19h11"/>'),
    remuer: ic('<path d="M4 9c3-3 6 3 9 0s4-3 7 0M4 15c3-3 6 3 9 0s4-3 7 0"/>'),
    goutte: ic('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>'),
    filet: ic('<path d="M12 3v8c0 4-4 4-4 7s4 3 4 3"/>'),
    retourner: ic('<path d="M7 4v13m0 0-3-3m3 3 3-3M17 20V7m0 0-3 3m3-3 3 3"/>')
  };

  /* gestes : un doigt agit (selon l'outil), deux doigts cadrent (loupe), appui long explique */
  function gestes(hote, Q, g) {
    const pts = new Map(); let pince = null, long = 0;
    const pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const finLong = () => { clearTimeout(long); long = 0; };
    const bas = (e) => {
      if (e.target.closest && e.target.closest('button,input,a')) return;
      try { hote.setPointerCapture(e.pointerId); } catch (x) { /* pointeur simulé */ }
      const [x, y] = pos(e); pts.set(e.pointerId, { x, y, x0: x, y0: y, t: e.timeStamp, bouge: false });
      if (Q.marquer) Q.marquer();
      if (pts.size === 2) {
        finLong(); for (const id of pts.keys()) if (id !== e.pointerId) g.annuler && g.annuler(id);
        const [a, b] = [...pts.values()]; pince = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      } else if (pts.size === 1) {
        g.debut(e.pointerId, x, y); long = setTimeout(() => requestAnimationFrame(() => setTimeout(() => { const p = pts.get(e.pointerId); if (p && !p.bouge && g.long) g.long(p.x, p.y); }, 0)), 620);
      }
    };
    const mvt = (e) => {
      const p = pts.get(e.pointerId); if (!p) return; const [x, y] = pos(e), dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
      if (Math.hypot(x - p.x0, y - p.y0) > 7) { p.bouge = true; finLong(); }
      if (pince && pts.size >= 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const L = hote.clientWidth, H = hote.clientHeight, G = Q.G, z0 = G.zoom, z1 = Math.min(14, Math.max(1, z0 * d / pince.d));
        const fx = G.cx + (mx / L - 0.5) / z0, fy = G.cy - (my / H - 0.5) / z0;
        G.zoom = z1; G.cx = fx - (mx / L - 0.5) / z1 - (mx - pince.mx) / L / z1; G.cy = fy + (my / H - 0.5) / z1 + (my - pince.my) / H / z1;
        Q.borner(); pince = { d, mx, my };
      } else if (!pince) g.suite(e.pointerId, x, y, dx, dy, p);
    };
    const fin = (e) => {
      const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId); finLong();
      if (pince) { if (!pts.size) pince = null; return; }
      g.fin(e.pointerId, p.x, p.y, p, e.type === 'pointercancel');
    };
    const roue = (e) => { e.preventDefault(); const [x, y] = pos(e), G = Q.G, L = hote.clientWidth, H = hote.clientHeight, z0 = G.zoom, z1 = Math.min(14, Math.max(1, z0 * Math.exp(-e.deltaY * 0.0015)));
      const fx = G.cx + (x / L - 0.5) / z0, fy = G.cy - (y / H - 0.5) / z0; G.zoom = z1; G.cx = fx - (x / L - 0.5) / z1; G.cy = fy + (y / H - 0.5) / z1; Q.borner(); };
    hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', mvt); hote.addEventListener('pointerup', fin); hote.addEventListener('pointercancel', fin); hote.addEventListener('wheel', roue, { passive: false });
    return { retirer() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', mvt); hote.removeEventListener('pointerup', fin); hote.removeEventListener('pointercancel', fin); hote.removeEventListener('wheel', roue); finLong(); } };
  }

  const programmes = (bac) => [...SI.fluide.programmes(), ...SI.encres.programmes(), [null, FS_SOLIDES(), 'solides'], ...(bac ? [[null, FS_BAC, 'bac']] : []), [null, FS_NACRE_A, 'paillettes : trajets'], [null, FS_NACRE_B(), 'paillettes']];
  SI.bassin = { programmes, creer, gestes };
})(window.SI);
