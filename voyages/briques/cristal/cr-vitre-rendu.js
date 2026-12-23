/* Le Cristal · la vitre : le dessin du givre calculé par cr-vitre-sim.js.
   Les aiguilles sont posées une fois pour toutes dans une carte de hauteur (mélange « maximum » : les nervures se croisent
   en arêtes vives) et une carte d'orientation. À l'écran, la glace n'a pas de couleur à elle : elle dévie, diffuse et renvoie
   l'aube qui est derrière elle, et la lueur du poêle qui est devant.
   Entre polariseurs : I = cos²(α−β) − sin 2(α−θ) sin 2(β−θ) sin²(πΔ/λ), Δ = Δn sin²τ · épaisseur, sommé sur le visible. */
(function (CR) {
  'use strict';
  const VS_PLEIN = `#version 300 es
  out vec2 vUv; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const VS_TRAIT = `#version 300 es
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aW; layout(location=2) in vec4 aM;
  uniform vec2 uL; out vec2 q; out float vLg; flat out vec4 vW; flat out vec4 vM;
  void main(){
    vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
    vec2 d = aP.zw - aP.xy; float l = length(d); vec2 t = l > 1e-4 ? d / l : vec2(1., 0.), n = vec2(-t.y, t.x);
    float w = max(aW.x, aW.y);
    q = vec2(mix(-w, l + w, c.x), mix(-w, w, c.y)); vLg = l; vW = aW; vM = aM;
    vec2 p = aP.xy + t * q.x + n * q.y;
    gl_Position = vec4(p / uL * 2. - 1., 0., 1.);
  }`;
  const PROFIL = `
  float profil(vec2 q, float lg, vec4 w, float genre){ float t = clamp(q.x / max(lg, 1e-4), 0., 1.), r = mix(w.x, w.y, t); float x = length(vec2(q.x - t * lg, q.y)) / max(r, .01);
    if (genre > 5.) return w.z * clamp((1. - abs(q.y) / max(r, .01)) * 4., 0., 1.) * step(-2.5, q.x) * step(q.x, lg + 2.5);    // lame : plate, au bord biseauté
    return mix(w.z, w.w, t) * max(0., (1.02 - sqrt(x * x + .03)) / .847); }`;
  const FS_HAUT = `#version 300 es
  precision highp float; in vec2 q; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;` + PROFIL + `
  void main(){ float h = profil(q, vLg, vW, vM.y); if (h <= .002) discard; o = vec4(h, 0., 0., h); }`;
  const FS_ORI = `#version 300 es
  precision highp float; in vec2 q; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;` + PROFIL + `
  void main(){ if (profil(q, vLg, vW, vM.y) <= .03) discard; o = vec4(fract((vM.x + 1.5707963) / 3.14159265), mod(vM.y, 10.) / 1.5707963, clamp(vM.z / 240., 0., 1.), vM.w); }`;
  const FS_CONTACT = `#version 300 es
  precision highp float; in vec2 q; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;
  void main(){ float t = clamp(q.x / max(vLg, 1e-4), 0., 1.), x = length(vec2(q.x - t * vLg, q.y)) / vW.x; float a = vW.z * clamp((1. - x) * 2.5, 0., 1.); if (a <= 0.) discard; o = vec4(a, 0., 0., a); }`;
  const FS_FONTE = `#version 300 es
  precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D uT; uniform vec2 uN; out vec4 o;
  float l(ivec2 p){ return texelFetch(uT, clamp(p, ivec2(0), ivec2(uN) - 1), 0).r; }
  void main(){ vec2 f = vUv * uN - .5; ivec2 i = ivec2(floor(f)); vec2 t = f - floor(f);
    float a = mix(mix(l(i), l(i + ivec2(1,0)), t.x), mix(l(i + ivec2(0,1)), l(i + ivec2(1,1)), t.x), t.y); o = vec4(a, 0., 0., a); }`;

  /* ── la lumière et la forêt, communs à la glace et aux gouttes ── */
  const AIR = `
  uniform sampler2D uNet, uMi, uFlou, uLum; uniform vec4 uVue;   // décalage et échelle : position (u) → image
  uniform float uJour, uMise, uPoele, uTemps;
  vec3 lin(vec3 c){ return c * c * (.35 + .65 * c); }
  vec3 heure(vec3 c, float l){                               // de la nuit bleue au rose de l'aube
    float chaud = smoothstep(.02, .42, c.r - c.b * .82);
    vec3 nuit = c * vec3(.34, .46, .78) * .62;
    vec3 aube = c * vec3(1.18, 1.05, 1.04) + chaud * vec3(.55, .26, .10) * (.35 + l);
    return mix(nuit, aube, uJour);
  }
  vec2 img(vec2 p){ return clamp(p * uVue.zw + uVue.xy, .002, .998); }
  vec3 foret(vec2 p){ vec2 u = img(p); vec3 m = texture(uMi, u).rgb; m = uMise < .5 ? mix(texture(uNet, u).rgb, m, uMise * 2.) : mix(m, texture(uFlou, u).rgb, uMise * 2. - 1.); return heure(lin(m), .5); }
  vec3 floue(vec2 p){ return heure(lin(texture(uFlou, img(p)).rgb), .6); }
  vec3 diffuse(vec2 p){ return heure(lin(texture(uLum, img(p)).rgb), 1.); }
  float ha(vec2 p){ vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  vec3 tirage(vec3 c){ c = max(c, 0.); c = c * (1. + c * .16) / (1. + c * .62) * 1.28; return pow(c, vec3(1. / 2.1)); }
  `;
  const FS_VITRE = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform sampler2D uH, uO, uC, uW, uBois, uSpectre;
  uniform vec2 uL, uCam, uTaille, uPas; uniform float uK, uRelief, uCadre; uniform vec4 uPol; uniform vec3 uAng; uniform vec2 uSoleil;
  out vec4 o;` + AIR + `
  float haut(vec2 p){ return texture(uH, p / uL).r; }
  float br(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(ha(i), ha(i + vec2(1,0)), f.x), mix(ha(i + vec2(0,1)), ha(i + vec2(1,1)), f.x), f.y); }
  vec3 bois(vec2 p){
    vec2 d = max(-p, p - uL); float e = max(d.x, d.y); bool cote = d.x > d.y;
    vec2 s = cote ? vec2(p.y, e) : vec2(p.x, e);
    vec3 t = lin(texture(uBois, vec2(s.x / 1100., .04 + s.y / 72.)).rgb);
    float bis = smoothstep(0., 3., e) * (1. - smoothstep(9., 13., e));        // la moulure qui tient le verre
    float ombre = smoothstep(-1., 9., e) * (.55 + .45 * smoothstep(13., 20., e));
    vec3 jour = diffuse(clamp(p, vec2(0.), uL));
    t = mix(t, vec3(dot(t, vec3(.3, .5, .2))), .35);
    vec3 c = t * (jour * (1.5 * bis + .55 * smoothstep(60., 10., e)) + vec3(1., .50, .22) * uPoele * (.12 + .5 * smoothstep(uL.x * .2, uL.x, p.x)));
    return c * ombre * 1.6;
  }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, uTaille.y - gl_FragCoord.y), p = uCam + px / uK;
    if (p.x < 0. || p.y < 0. || p.x > uL.x || p.y > uL.y){ o = vec4(tirage(bois(p)), 1.); return; }
    vec2 uv = p / uL;
    vec4 ch = texture(uC, uv);                                // givre en épaisseur, part de glace, humidité, chaleur
    /* relief de la glace, à la maille de l'écran */
    float e = max(uPas.x, .5 / uK);
    float h = haut(p), hx = haut(p + vec2(e, 0.)) - haut(p - vec2(e, 0.)), hy = haut(p + vec2(0., e)) - haut(p - vec2(0., e));
    vec2 g = vec2(hx, hy) / (2. * e) * uRelief;
    float glace = smoothstep(.015, .10, h);
    if (glace > .001){                                        // stries de croissance, couchées selon l'orientation du grain
      float th = texelFetch(uO, ivec2(uv * vec2(textureSize(uO, 0))), 0).r * 3.14159265 - 1.5707963; vec2 ax = vec2(cos(th), sin(th)), tr = vec2(-ax.y, ax.x);
      vec2 s = vec2(dot(p, ax) * .07, dot(p, tr) * .62); float n0 = br(s), n1 = br(s + vec2(0., .35)), gr = br(p * .33 + 9.);
      g += tr * (n0 - n1) * uRelief * .16 * (.35 + h) + (vec2(gr, br(p.yx * .33)) - .5) * .30 * (.2 + h);
      h *= .82 + .30 * gr + .12 * n0;
    }
    float ep = h * (.65 + .7 * ch.r);
    /* le verre ancien ondule un peu ; la buée fait de petites lentilles */
    vec2 on = vec2(br(p * .006) - .5, br(p * .006 + 40.) - .5) * 16.;
    vec3 net = foret(p + on);
    float bu = texture(uW, uv).r * 1.6;
    vec3 col = net;
    if (bu > .01){
      vec2 gr = p / 5.2, ig = floor(gr); float cou = 0.; vec2 nb = vec2(0.);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 c = ig + vec2(i, j); float r1 = ha(c), r2 = ha(c + 17.3); vec2 d = gr - c - .2 - .6 * vec2(r1, r2); float R = (.16 + .5 * ha(c + 5.1)) * sqrt(clamp(bu, 0., 1.2)), x = length(d) / max(R, .01); if (x < 1.){ cou = max(cou, 1. - x * x); nb += d / R; } }
      vec3 voile = diffuse(p) * 1.02 + .012;
      float a = smoothstep(.0, .85, bu);
      vec3 fin = mix(mix(net, floue(p), min(1., a * 1.6)), voile, a * .87);
      vec3 per = floue(p - nb * 46.) * (.80 + .45 * clamp(-nb.y * .6 + .5, 0., 1.));
      col = mix(fin, per, smoothstep(0., .35, cou) * .55 * smoothstep(.02, .3, bu));
    }
    /* le givre fin qui comble l'entre-deux des nervures : un voile qui prend la couleur du ciel */
    float fin = smoothstep(.03, .5, ch.g) * (.25 + .75 * smoothstep(0., .5, ch.r)) * (1. - smoothstep(.05, .3, ch.a));
    col = mix(col, diffuse(p) * 1.12 + .006, fin * .42);
    if (glace > .001){
      float pente = length(g); vec2 nn = g / (1. + pente * .55);
      vec3 N = normalize(vec3(-g, 1.));
      /* 1. l'image dévoyée par les nervures : chaque arête est une petite lentille */
      vec3 devie = floue(p - nn * 120.);
      /* 2. la lumière diffusée dans l'épaisseur : elle garde la couleur du ciel vers lequel la pente regarde,
            mêlée à celle de tout le ciel */
      vec3 ici = diffuse(p), ciel = diffuse(vec2(uSoleil.x, uL.y * .30)), aube = diffuse(uSoleil);
      vec3 dif = mix(diffuse(p - nn * 420.), ciel, .35) * (1.9 + 1.1 * exp(-dot(p - uSoleil, p - uSoleil) / 3.2e5)) + ici * .25 + .014;
      float opa = 1. - exp(-(ep * 2.3 + ch.r * .5));
      vec3 c = mix(devie, dif, clamp(.16 + opa * .88, 0., 1.));
      /* 3. la crête concentre la lumière, les flancs raides la renvoient de côté */
      vec2 vs = normalize(uSoleil - p + 1e-3); float face = dot(N.xy, vs), raide = smoothstep(.12, .95, pente);
      c *= 1. + .55 * smoothstep(.15, .8, h) * (1. - raide);
      c *= 1. - .62 * raide * (1. - smoothstep(-.35, .55, face));
      c += (aube * 1.25 + ciel * .3) * raide * pow(max(face, 0.), 1.6) * (.35 + .5 * opa);
      /* éclats du soleil et du poêle */
      float ec = pow(max(dot(N, normalize(vec3(vs * .8, .62))), 0.), 90.);
      c += diffuse(uSoleil) * 1.6 * ec * uJour * (.3 + .7 * ch.r + h * .4);
      vec2 vp = normalize(vec2(uCam + uTaille * vec2(.95, 1.05) / uK) - p);
      float po = pow(max(dot(N, normalize(vec3(vp * .75, .8))), 0.), 34.);
      c += vec3(1., .42, .13) * po * uPoele * .30;
      col = mix(col, c, glace);
    }
    /* reflet discret du poêle dans la vitre lisse */
    vec2 sc = px / uTaille, rp = (sc - vec2(.80, .80)) * vec2(uTaille.x / uTaille.y, 1.);
    float fl = exp(-dot(rp, rp) * 26.) * .55 + exp(-dot(rp * vec2(1.7, 1.), rp * vec2(1.7, 1.)) * 190.) * .9;
    col += vec3(1., .36, .09) * fl * uPoele * .11 * (1. - glace * .7) * (1. - .6 * min(1., bu));
    /* ombre du cadre sur le verre */
    vec2 bd = min(p, uL - p); col *= .62 + .38 * smoothstep(0., 26., min(bd.x, bd.y));

    /* ── deux filtres polarisants autour d'une portion de la vitre ── */
    if (uPol.w > 0.){
      float d = length(p - uPol.xy) - uPol.z, a = smoothstep(1.2 / uK, -1.2 / uK, d) * uPol.w;
      if (d < 26.){
        vec4 m = texelFetch(uO, ivec2(uv * vec2(textureSize(uO, 0))), 0);
        float ms = ch.r * 2., th = m.r * 3.14159265, st = sin(m.g * 1.5707963);
        for (int i = 0; i < 8; i++){ float t = float(i) * .7854; ms += texture(uC, (p + vec2(cos(t), sin(t)) * (i % 2 == 0 ? 44. : 24.)) / uL).r; }
        float D = st * st * (330. + 900. * m.a + 1250. * ms * .1 + 330. * h) * glace;   // Δn = 0,0014 : 1000 nm ↔ 0,7 mm de glace vue de côté (givre grossi)
        float al = uAng.x, be = uAng.y;
        vec3 S2 = texture(uSpectre, vec2(clamp(D / 3000., 0., 1.), .5)).rgb;
        float dr = cos(al - be); dr *= dr;
        vec3 I = vec3(dr) - sin(2. * (al - th)) * sin(2. * (be - th)) * S2;
        vec3 fond = (diffuse(vec2(uL.x * .5, uL.y * .3)) + .55) * uAng.z;
        I = max(mix(vec3(dot(I, vec3(.3, .55, .15))), I, .95), 0.); vec3 v = I * fond * (.86 + .3 * clamp(dot(g, vec2(.4, -.5)), -1., 1.)) + vec3(.0015, .002, .004);
        col = mix(col, v, a);
        /* la bague de laiton qui tient les filtres */
        float an = atan(p.y - uPol.y, p.x - uPol.x), bg = smoothstep(0., 2., d) * (1. - smoothstep(15., 17., d)) * uPol.w, pr = (d - 8.) / 8.;
        vec3 lai = vec3(.72, .47, .18) * (.10 + .55 * pow(max(0., dot(normalize(vec3(cos(an) * pr, sin(an) * pr, 1. - .6 * abs(pr))), normalize(vec3(-.4, -.7, .6)))), 5.) * 2.2) + vec3(1., .5, .2) * .12 * uPoele * max(0., pr * sin(an));
        float cr = smoothstep(.018, .008, abs(mod(an - uAng.x + 1.5707963, 3.14159265) - 1.5707963)) * step(0., d);
        lai *= 1. - .75 * cr;
        col = mix(col, lai, bg); col *= 1. - .45 * smoothstep(26., 16., d) * step(16., d) * uPol.w;
      }
    }
    col = tirage(col) + (ha(gl_FragCoord.xy) - .5) / 200.;
    o = vec4(col, 1.);
  }`;

  /* ── les gouttes : chacune est une lentille qui renverse le paysage ── */
  const VS_GOUTTE = `#version 300 es
  layout(location=0) in vec4 aG; uniform vec2 uCam, uTaille; uniform float uK; out vec2 q; flat out vec4 vG; out vec2 vP;
  void main(){ vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; q = c * 1.25; vG = aG;
    float al = 1. + clamp(aG.w / 260., 0., .5); vP = aG.xy + q * aG.z * vec2(1. - .15 * (al - 1.), al); vec2 s = (vP - uCam) * uK / uTaille; gl_Position = vec4(s.x * 2. - 1., 1. - s.y * 2., 0., 1.); }`;
  const FS_GOUTTE = `#version 300 es
  precision highp float; precision highp sampler2D; in vec2 q; flat in vec4 vG; in vec2 vP; uniform float uK; uniform vec2 uSoleil; out vec4 o;` + AIR + `
  void main(){
    float an = atan(q.y, q.x), R = 1. - .06 * sin(an * 2. + vG.x) - .05 * sin(an * 3. + vG.y) + .05 * q.y;
    float x = length(q) / R, a = smoothstep(1. + 1.1 / (vG.z * uK), 1. - 1.1 / (vG.z * uK), x); if (a <= 0.) discard;
    x = min(x, 1.); vec2 n = q / R; float z = sqrt(max(0., 1. - x * x));
    vec3 c = floue(vP - n * (90. + 260. * x * x)) * (.92 + .35 * q.y);
    c *= 1. - .72 * smoothstep(.62, 1., x) * (1. - .55 * smoothstep(-.1, .9, n.y));
    vec3 N = normalize(vec3(n * .9, z + .15));
    c += vec3(1., .97, .92) * pow(max(dot(N, normalize(vec3(-.42, -.62, .66))), 0.), 110.) * (.35 + .9 * uJour);
    c += vec3(1., .45, .15) * pow(max(dot(N, normalize(vec3(.6, .5, .62))), 0.), 60.) * uPoele * .7;
    o = vec4(tirage(c), 1.) * a;
  }`;

  /* sin²(πΔ/λ) sommé sur le visible, en rouge-vert-bleu linéaires (courbes de l'œil : ajustement de Wyman, Sloan et Shirley, 2013) */
  function spectre() {
    const g = (x, m, a, b) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2), T = new Uint8Array(512 * 4), som = [0, 0, 0], bases = [];
    for (let l = 390; l <= 710; l += 8) {
      const X = 1.056 * g(l, 599.8, 37.9, 31) + 0.362 * g(l, 442, 16, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2), Y = 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1), Z = 1.217 * g(l, 437, 11.8, 36) + 0.681 * g(l, 459, 26, 13.8);
      const c = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]; bases.push([l, c]); for (let i = 0; i < 3; i++) som[i] += c[i];
    }
    for (let k = 0; k < 512; k++) { const D = k / 511 * 3000, s = [0, 0, 0]; for (const [l, c] of bases) { const v = Math.sin(Math.PI * D / l) ** 2; for (let i = 0; i < 3; i++) s[i] += v * c[i]; } for (let i = 0; i < 3; i++) T[k * 4 + i] = Math.max(0, Math.min(255, s[i] / som[i] * 255)); T[k * 4 + 3] = 255; }
    return T;
  }

  /* le paysage, préparé une fois : net, flou de mise au point, et lumière diffuse très douce */
  function paysage(img) {
    const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c; };
    let src = img;
    if (!src) {                                        // repli dessiné : aube et troncs
      src = toile(1024, 576); const x = src.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 576);
      g.addColorStop(0, '#5d8fd8'); g.addColorStop(.45, '#b9a3cc'); g.addColorStop(.62, '#f2a878'); g.addColorStop(.7, '#8fa3cc'); g.addColorStop(1, '#6f97dc'); x.fillStyle = g; x.fillRect(0, 0, 1024, 576);
      const r = CR.noyau.alea(5); for (let i = 0; i < 60; i++) { const f = r(), a = r() * 1024, w = 2 + f * f * 26; x.fillStyle = `rgba(${40 + 60 * (1 - f)},${48 + 70 * (1 - f)},${80 + 80 * (1 - f)},.9)`; x.fillRect(a, 0, w, 400 + f * 80); }
    }
    const reduit = (l, h, flou) => {
      let a = toile(l, h), x = a.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, l, h);
      const b = toile(l, h), y = b.getContext('2d');
      if ('filter' in y) { y.filter = 'blur(' + flou + 'px)'; const m = flou * 2; y.drawImage(a, -m, -m, l + 2 * m, h + 2 * m); y.filter = 'none'; return b; }
      let f = Math.max(2, flou), k = toile(Math.max(2, l / f | 0), Math.max(2, h / f | 0)), z = k.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(a, 0, 0, k.width, k.height); y.imageSmoothingQuality = 'high'; y.drawImage(k, 0, 0, l, h); return b;
    };
    const net = toile(1920, 1080), n = net.getContext('2d'); n.drawImage(src, 0, 0, 1920, 1080);
    return { net, mi: reduit(960, 540, 2.2), flou: reduit(640, 360, 3.8), lum: reduit(160, 90, 8) };
  }
  let commun = null, attente = null;
  const pret = () => attente || (attente = Promise.all([CR.noyau.image('vitre-foret'), CR.noyau.image('vitre-bois')]).then(([f, b]) => (commun = { p: paysage(f), bois: b })));

  /* ── un rendu : une toile GL, une ou plusieurs vitres (couches) ── */
  function creer(gl) {
    const N = CR.noyau; let Pg = {}, T = {}, vaoVide, tampon, vaoT, tamponG, vaoG, dispo = null, spectreT = null;
    const R = { gl };
    function tex(l, h, fi, f, t, donnees, filtre, bord) {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fi, l, h, 0, f, t, donnees || null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre || gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, bord || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, bord || gl.CLAMP_TO_EDGE); return x;
    }
    function texImage(c, mip, bord) {
      const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, bord || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, bord || gl.CLAMP_TO_EDGE); return x;
    }
    function cible(x) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; if (ok) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } return ok ? f : null; }
    R.preparer = function () {
      Pg = { haut: N.programme(gl, VS_TRAIT, FS_HAUT), ori: N.programme(gl, VS_TRAIT, FS_ORI), contact: N.programme(gl, VS_TRAIT, FS_CONTACT), fonte: N.programme(gl, VS_PLEIN, FS_FONTE), vitre: N.programme(gl, VS_PLEIN, FS_VITRE), goutte: N.programme(gl, VS_GOUTTE, FS_GOUTTE) };
      vaoVide = gl.createVertexArray(); vaoT = gl.createVertexArray(); tampon = gl.createBuffer(); vaoG = gl.createVertexArray(); tamponG = gl.createBuffer();
      gl.bindVertexArray(vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, tamponG); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(null);
      spectreT = tex(512, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, spectre()); dispo = null; fond();
    };
    function fond() {
      const C = commun; if (dispo && (dispo.vrai || !C)) return dispo;
      if (dispo) for (const k of ['net', 'mi', 'flou', 'lum', 'bois']) gl.deleteTexture(dispo[k]);
      const p = C ? C.p : paysage(null);
      dispo = { vrai: !!C, net: texImage(p.net, true), mi: texImage(p.mi), flou: texImage(p.flou), lum: texImage(p.lum), bois: C && C.bois ? texImage(C.bois, true, gl.MIRRORED_REPEAT) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([92, 66, 44, 255])) };
      return dispo;
    }
    R.pret = () => !!(dispo && dispo.vrai);

    /* ── une couche : les cartes d'une vitre ── */
    R.couche = function (S, finesse) {
      const K = { S, k: finesse }; let f16 = !!gl.flottant;
      const l = K.l = Math.max(64, Math.round(S.L * finesse)), h = K.h = Math.max(64, Math.round(S.H * finesse));
      if (f16) { K.tH = tex(l, h, gl.R16F, gl.RED, gl.HALF_FLOAT); K.fH = cible(K.tH); if (!K.fH) { gl.deleteTexture(K.tH); K.tH = tex(l, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT); K.fH = cible(K.tH); } if (!K.fH) { gl.deleteTexture(K.tH); f16 = false; } }
      if (!f16) { K.tH = tex(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); K.fH = cible(K.tH); }
      K.tO = tex(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST); K.fO = cible(K.tO);
      K.tC = tex(S.gl, S.gh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); K.tW = tex(S.bl, S.bh, gl.R8, gl.RED, gl.UNSIGNED_BYTE); K.tF = tex(S.gl, S.gh, gl.R32F, gl.RED, gl.FLOAT, null, gl.NEAREST);
      K.oC = new Uint8Array(S.gl * S.gh * 4); K.oW = new Uint8Array(S.bl * S.bh); K.n = 0; K.version = S.version;
      const vider = () => { for (const f of [K.fH, K.fO]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };
      function instances(d, n) { gl.bindVertexArray(vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 12), gl.STREAM_DRAW); }
      /* pose dans les cartes ce que le calcul a produit depuis la dernière fois */
      K.relever = function () {
        if (K.version !== S.version) { vider(); K.version = S.version; K.n = 0; }
        gl.viewport(0, 0, l, h); gl.disable(gl.DEPTH_TEST);
        if (S.nt) {
          instances(S.traits, S.nt);
          gl.useProgram(Pg.haut); gl.uniform2f(Pg.haut.u('uL'), S.L, S.H); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fH); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.nt);
          gl.disable(gl.BLEND); gl.useProgram(Pg.ori); gl.uniform2f(Pg.ori.u('uL'), S.L, S.H); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.nt);
          S.nt = 0;
        }
        if (S.contacts.length) {
          const n = S.contacts.length, d = new Float32Array(n * 12); S.contacts.forEach((c, i) => { d.set([c[0], c[1], c[2], c[3], c[4], c[4], c[5], c[5]], i * 12); }); S.contacts.length = 0;
          instances(d, n); gl.useProgram(Pg.contact); gl.uniform2f(Pg.contact.u('uL'), S.L, S.H); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fH); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        }
        const b = S.boite;
        if (b[2] >= b[0]) {
          gl.bindTexture(gl.TEXTURE_2D, K.tF); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.gl, S.gh, gl.RED, gl.FLOAT, S.fonte); S.fonte.fill(0);
          const k = S.G * finesse; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor((b[0] - 1) * k), Math.floor((b[1] - 1) * k), Math.ceil((b[2] - b[0] + 3) * k), Math.ceil((b[3] - b[1] + 3) * k));
          gl.useProgram(Pg.fonte); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(Pg.fonte.u('uT'), 0); gl.uniform2f(Pg.fonte.u('uN'), S.gl, S.gh); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fH); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
          S.boite = [S.gl, S.gh, 0, 0]; b[0] = S.gl;
        }
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        if (K.n++ % 6 === 0) { const o = K.oC, m = S.masse, p = S.part, c = S.c, q = S.q; for (let i = 0, j = 0; i < m.length; i++, j += 4) { o[j] = m[i] * 255; o[j + 1] = Math.min(255, p[i] * 255); o[j + 2] = Math.min(255, c[i] * 180); o[j + 3] = Math.min(255, q[i] * 85); } gl.bindTexture(gl.TEXTURE_2D, K.tC); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.gl, S.gh, gl.RGBA, gl.UNSIGNED_BYTE, o); }
        if (S.buee) { S.buee = false; const o = K.oW, w = S.w; for (let i = 0; i < o.length; i++) { const v = w[i] * 159.4; o[i] = v > 255 ? 255 : v; } gl.bindTexture(gl.TEXTURE_2D, K.tW); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.bl, S.bh, gl.RED, gl.UNSIGNED_BYTE, o); }
      };
      K.liberer = () => { for (const t of ['tH', 'tO', 'tC', 'tW', 'tF']) gl.deleteTexture(K[t]); gl.deleteFramebuffer(K.fH); gl.deleteFramebuffer(K.fO); };
      return K;
    };
    /* o : { cam:[x, y] (u, coin haut gauche), k (pixels par u), l, h, cible, jour, mise, poele, t, pol, ang, fenetre:[x,y,l,h] découpe } */
    R.dessiner = function (K, o) {
      const S = K.S, F = fond(), P = Pg.vitre, H = S.H;
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(0, 0, o.l, o.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (o.fenetre) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...o.fenetre); }
      /* le paysage est loin : il bouge moins que la vitre quand on se déplace (parallaxe) */
      const cx = o.cam[0] + o.l / o.k / 2, cy = o.cam[1] + o.h / o.k / 2, ech = o.champ || 0.94, sy = ech / H, sx = sy * 9 / 16, par = o.parallaxe == null ? 0.45 : o.parallaxe;
      const vx = 0.553 + (0.5 - (o.soleil == null ? 0.5 : o.soleil)) * S.L * sx + (cx - S.L / 2) * sx * (par - 1) - S.L / 2 * sx, vy = 0.5 + (cy - H / 2) * sy * (par - 1) - H / 2 * sy;
      const soleil = [(0.553 - vx) / sx, (0.635 - vy) / sy];
      const air = (Q) => { gl.uniform4f(Q.u('uVue'), vx, vy, sx, sy); gl.uniform1f(Q.u('uJour'), o.jour); gl.uniform1f(Q.u('uMise'), o.mise); gl.uniform1f(Q.u('uPoele'), o.poele); gl.uniform1f(Q.u('uTemps'), o.t); gl.uniform2f(Q.u('uSoleil'), soleil[0], soleil[1]); gl.uniform2f(Q.u('uCam'), o.cam[0], o.cam[1]); gl.uniform2f(Q.u('uTaille'), o.l, o.h); gl.uniform1f(Q.u('uK'), o.k);
        [F.net, F.flou, F.lum, F.mi].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(Q.u('uNet'), 0); gl.uniform1i(Q.u('uFlou'), 1); gl.uniform1i(Q.u('uLum'), 2); gl.uniform1i(Q.u('uMi'), 3); };
      gl.useProgram(P); air(P);
      [[K.tH, 'uH'], [K.tO, 'uO'], [K.tC, 'uC'], [K.tW, 'uW'], [F.bois, 'uBois'], [spectreT, 'uSpectre']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u(n), 4 + i); });
      gl.uniform2f(P.u('uL'), S.L, S.H); gl.uniform2f(P.u('uPas'), 1 / K.k, 1 / K.k); gl.uniform1f(P.u('uRelief'), o.relief || 3.4);
      const p = o.pol; gl.uniform4f(P.u('uPol'), p ? p.x : 0, p ? p.y : 0, p ? p.r : 0, p ? p.force : 0); gl.uniform3f(P.u('uAng'), p ? p.a : 0, p ? p.b : 0, p ? p.lum : 0);
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const G = S.perles;
      if (G.length && !o.sansGouttes) {
        const d = new Float32Array(G.length * 4); G.forEach((g, i) => d.set([g.x, g.y, g.r, g.v], i * 4));
        gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, tamponG); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STREAM_DRAW);
        gl.useProgram(Pg.goutte); air(Pg.goutte); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.length); gl.disable(gl.BLEND);
      }
      gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
    };
    R.preparer();
    return R;
  }
  CR.vitreRendu = { creer, pret };
})(window.CR);
