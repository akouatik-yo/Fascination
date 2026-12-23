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
  uniform vec4 uFen; out vec2 q, vP; out float vLg; flat out vec4 vW; flat out vec4 vM;
  void main(){
    vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
    vec2 d = aP.zw - aP.xy; float l = length(d); vec2 t = l > 1e-4 ? d / l : vec2(1., 0.), n = vec2(-t.y, t.x);
    float w = max(aW.x, aW.y);
    q = vec2(mix(-w, l + w, c.x), mix(-w, w, c.y)); vLg = l; vW = aW; vM = aM;
    vec2 p = aP.xy + t * q.x + n * q.y;
    vP = p; gl_Position = vec4((p - uFen.xy) / uFen.zw * 2. - 1., 0., 1.);
  }`;
  /* sortes : 0 nervure en toit, 1 lame d'une tige (w.w = longueur déjà parcourue), 2 dent effilée d'une barbe, 3 perle gelée.
     Lames et dents portent les barbules : le troisième niveau de ramure, visible de près. */
  const PROFIL = `
  float h1(float a){ return fract(sin(a * 12.9898) * 43758.547); }
  float profil(vec2 q, float lg, vec4 w, float genre, float gr){
    float t = clamp(q.x / max(lg, 1e-4), 0., 1.), r = max(mix(w.x, w.y, t), .01);
    if (genre >= 30.){ float x = length(q) / r; return w.z * sqrt(max(0., 1. - x * x)); }
    if (genre >= 10.){
      bool d = genre >= 20.; if (d) r = max(w.x * (1. - pow(t, 1.8)), .2); float a = abs(q.y), pas = d ? 3.4 : 5.2, u = (q.x + (d ? 0. : w.w) - a * 1.15) / pas + (q.y > 0. ? .5 : 0.), c = floor(u), f = u - c, k = h1(c + gr * 71. + (q.y > 0. ? 37. : 0.));
      float lim = r * (.50 + .5 * k) * (1. - .55 * f), x = a / max(lim, .01);
      float ner = smoothstep(.34, .0, abs(f - .22)) * smoothstep(.1, .5, a / r);
      return w.z * clamp((1. - x) * 2.6, 0., 1.) * (.80 + .42 * ner) * step(-1.2, q.x) * step(q.x, lg + (d ? 0. : 1.2));
    }
    float x = length(vec2(q.x - t * lg, q.y)) / r;
    return mix(w.z, w.w, t) * max(0., (1.02 - sqrt(x * x + .03)) / .847); }`;
  /* quand on redessine d'après la mémoire : ce que la chaleur a déjà pris à cet endroit, depuis la naissance de l'aiguille */
  const PERTE = `
  uniform highp usampler2D uPris; uniform highp usampler2D uDegage; uniform float uRedire;
  float un(ivec2 i, float ne){ i = clamp(i, ivec2(0), textureSize(uPris, 0) - 1); return float(texelFetch(uDegage, i, 0).r) > ne * 4. + 1. ? 1.4 : float(texelFetch(uPris, i, 0).r) / 255.; }
  float perte(vec2 p, float ne){ if (uRedire < .5) return 0.; vec2 f = p / 2. - .5, t = fract(f); ivec2 i = ivec2(floor(f)); float a = mix(mix(un(i, ne), un(i + ivec2(1, 0), ne), t.x), mix(un(i + ivec2(0, 1), ne), un(i + ivec2(1, 1), ne), t.x), t.y); return a > .72 ? 9. : a * .8; }`;
  const FS_HAUT = `#version 300 es
  precision highp float; in vec2 q, vP; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;` + PROFIL + PERTE + `
  void main(){ float h = profil(q, vLg, vW, vM.y, vM.w) - perte(vP, vM.z); if (h <= .002) discard; o = vec4(h, 0., 0., h); }`;
  const FS_ORI = `#version 300 es
  precision highp float; in vec2 q, vP; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;` + PROFIL + PERTE + `
  void main(){ if (profil(q, vLg, vW, vM.y, vM.w) - perte(vP, vM.z) <= .03) discard; o = vec4(fract((vM.x + 1.5707963) / 3.14159265), mod(vM.y, 10.) / 1.5707963, clamp(vM.z / 240., 0., 1.), vM.w); }`;
  const FS_CONTACT = `#version 300 es
  precision highp float; in vec2 q; in float vLg; flat in vec4 vW; flat in vec4 vM; out vec4 o;
  void main(){ float t = clamp(q.x / max(vLg, 1e-4), 0., 1.), x = length(vec2(q.x - t * vLg, q.y)) / vW.x; float a = vW.z * clamp((1. - x) * 7., 0., 1.); if (a <= 0.) discard; o = vec4(a, 0., 0., a); }`;
  const FS_FONTE = `#version 300 es
  precision highp float; precision highp sampler2D; in vec2 vUv; uniform sampler2D uT; uniform vec2 uN; uniform vec4 uFen; uniform vec2 uL; out vec4 o;
  float l(ivec2 p){ return texelFetch(uT, clamp(p, ivec2(0), ivec2(uN) - 1), 0).r; }
  void main(){ vec2 f = (uFen.xy + vUv * uFen.zw) / uL * uN - .5; ivec2 i = ivec2(floor(f)); vec2 t = f - floor(f);
    float a = mix(mix(l(i), l(i + ivec2(1,0)), t.x), mix(l(i + ivec2(0,1)), l(i + ivec2(1,1)), t.x), t.y); o = vec4(a, 0., 0., a); }`;

  /* ── la lumière et la forêt, communs à la glace et aux gouttes ── */
  const AIR = `
  uniform sampler2D uNet, uMi, uFlou, uLum; uniform vec4 uVue;   // décalage et échelle : position (u) → image
  uniform float uJour, uMise, uPoele, uTemps, uNeige;
  uniform sampler2D uBete; uniform vec4 uB[3], uBc[3];       // bêtes : pied (image), taille signée ; case, opacité, clarté
  vec3 lin(vec3 c){ return c * c * (.35 + .65 * c); }
  vec3 heure(vec3 c, float l){                               // de la nuit bleue au rose de l'aube
    float chaud = smoothstep(.02, .42, c.r - c.b * .82);
    vec3 nuit = c * vec3(.34, .46, .78) * .62;
    vec3 aube = c * vec3(1.18, 1.05, 1.04) + chaud * vec3(.55, .26, .10) * (.35 + l);
    return mix(nuit, aube, uJour);
  }
  vec2 img(vec2 p){ return clamp(p * uVue.zw + uVue.xy, .002, .998); }
  float ha(vec2 p){ vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  vec3 betes(vec3 c, vec2 u, float lod){
    for (int i = 0; i < 3; i++){ if (uBc[i].z <= 0.) continue;
      vec2 q = (u - uB[i].xy) / uB[i].zw + vec2(.5, 1.); if (q.x < .012 || q.x > .988 || q.y < .012 || q.y > .995) continue;
      vec4 b = textureLod(uBete, (uBc[i].xy + q) * vec2(.25, .3333333), lod); if (b.a < .004) continue;
      vec3 k = lin(b.rgb / b.a); k = heure(k, .2) * vec3(.80, .86, 1.) * uBc[i].w + vec3(.016, .020, .034) * uBc[i].w; c = mix(c, k, b.a * uBc[i].z); }
    return c; }
  float flocons(vec2 u){                                     // la neige qui tombe dehors, en trois profondeurs, toujours un peu floue
    if (uNeige <= 0.) return 0.; float s = 0.; u.x *= 1.7778;
    for (int i = 0; i < 3; i++){ float f = float(i), e = 13. + f * 11.; vec2 g = u * e; g.y -= uTemps * (1.25 - f * .18); g.x += sin(uTemps * .31 + f * 2.1 + u.y * 5.) * .5 + uTemps * .09;
      vec2 c = floor(g); float h = ha(c + f * 19.); if (h > uNeige) continue; vec2 d = g - c - .28 - .44 * vec2(ha(c + 3.7), ha(c + 8.1)); float R = .10 + .10 * fract(h * 17.); s += smoothstep(R, R * .35, length(d)) * (.65 - f * .13); }
    return s; }
  vec3 foret(vec2 p, float uMise){ vec2 u = img(p); vec3 m = texture(uMi, u).rgb; m = uMise < .5 ? mix(texture(uNet, u).rgb, m, uMise * 2.) : mix(m, texture(uFlou, u).rgb, uMise * 2. - 1.); vec3 c = betes(heure(lin(m), .5), u, uMise * 2.6); return c + (c * .55 + vec3(.20, .23, .30) * (.35 + .65 * uJour)) * flocons(u); }
  vec3 floue(vec2 p){ vec2 u = img(p); return betes(heure(lin(texture(uFlou, u).rgb), .6), u, 3.4); }
  vec3 diffuse(vec2 p){ return heure(lin(texture(uLum, img(p)).rgb), 1.); }
  vec3 tirage(vec3 c){ c = max(c, 0.); c = c * (1. + c * .16) / (1. + c * .62) * 1.28; return pow(c, vec3(1. / 2.1)); }
  `;
  const FS_VITRE = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;
  uniform sampler2D uH, uO, uC, uW, uBois, uSpectre, uHd, uOd, uH2; uniform vec4 uDet; uniform float uD, uEcart;
  uniform vec2 uL, uCam, uTaille, uPas; uniform float uK, uRelief, uCadre; uniform vec4 uPol; uniform vec3 uAng; uniform vec2 uSoleil;
  out vec4 o;` + AIR + `
  /* la carte fine, refaite autour du regard quand on s'approche, se fond dans la carte entière */
  float dans(vec2 p){ vec2 q = (p - uDet.xy) / uDet.zw, b = smoothstep(vec2(0.), vec2(.03), q) * smoothstep(vec2(1.), vec2(.97), q); return b.x * b.y * uD; }
  float haut(vec2 p){ float h = texture(uH, p / uL).r; if (uD > 0.){ float d = dans(p); if (d > 0.) h = mix(h, texture(uHd, (p - uDet.xy) / uDet.zw).r, d); } return h; }
  vec4 grain(vec2 p){ if (uD > 0. && dans(p) > .5) return texelFetch(uOd, ivec2((p - uDet.xy) / uDet.zw * vec2(textureSize(uOd, 0))), 0); return texelFetch(uO, ivec2(p / uL * vec2(textureSize(uO, 0))), 0); }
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
    float e = max(mix(uPas.x, uPas.y, dans(p)), .5 / uK);
    float h = haut(p), hx = haut(p + vec2(e, 0.)) - haut(p - vec2(e, 0.)), hy = haut(p + vec2(0., e)) - haut(p - vec2(0., e));
    vec2 g = vec2(hx, hy) / (2. * e) * uRelief;
    float glace = smoothstep(.015, .10, h);
    if (glace > .001){                                        // stries de croissance, couchées selon l'orientation du grain
      float th = grain(p).r * 3.14159265 - 1.5707963; vec2 ax = vec2(cos(th), sin(th)), tr = vec2(-ax.y, ax.x);
      vec2 s = vec2(dot(p, ax) * .07, dot(p, tr) * .62); float n0 = br(s), n1 = br(s + vec2(0., .35)), gr = br(p * .33 + 9.);
      g += tr * (n0 - n1) * uRelief * .16 * (.35 + h) + (vec2(gr, br(p.yx * .33)) - .5) * .30 * (.2 + h);
      h *= .82 + .30 * gr + .12 * n0;
      /* de tout près : facettes et bulles minuscules prises dans la glace */
      float pr = smoothstep(1.3, 3.2, uK); if (pr > 0.){ vec2 s2 = vec2(dot(p, ax) * .34, dot(p, tr) * 2.1); g += tr * (br(s2) - br(s2 + vec2(0., .4))) * pr * .26 + (vec2(br(p * 1.7), br(p.yx * 1.7 + 5.)) - .5) * pr * .20 * h;
        vec2 cb = floor(p * .42), db = p * .42 - cb - .2 - .6 * vec2(ha(cb), ha(cb + 7.)); float rb = .05 + .10 * ha(cb + 13.), xb = length(db) / rb; if (ha(cb + 31.) > .72 && xb < 1.) { g += db / rb * pr * 1.3; h *= 1. - .3 * pr * (1. - xb); } }
    }
    float ep = h * (.65 + .7 * ch.r);
    /* le verre ancien ondule un peu ; la buée fait de petites lentilles */
    vec2 on = vec2(br(p * .006) - .5, br(p * .006 + 40.) - .5) * 16.;
    float cl = ch.b; vec3 net = foret(p + on * (1. - cl), uMise * (1. - .85 * cl)) * (1. + .16 * cl);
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
    rp.x += (br(vec2(rp.y * 11. + uTemps * 1.9, uTemps * .35)) - .5) * .09 * smoothstep(.10, -.16, rp.y); rp.y *= rp.y < 0. ? .62 + .3 * br(vec2(uTemps * 1.3, 4.)) : 1.25;   // flammes qui montent et vacillent
    float fl = exp(-dot(rp, rp) * 26.) * .55 + exp(-dot(rp * vec2(1.7, 1.), rp * vec2(1.7, 1.)) * 190.) * .9;
    col += vec3(1., .36, .09) * fl * uPoele * .11 * (1. - glace * .7) * (1. - .6 * min(1., bu));
    /* jumelles : ce qui diffère d'une vitre à l'autre, en lumière d'ambre */
    if (uEcart > 0.){ float h2 = 0., h3 = 0.; for (int i = 0; i < 4; i++){ vec2 a = vec2(i & 1, i >> 1) * 7. - 3.5; h2 += smoothstep(.02, .12, texture(uH2, (p + a) / uL).r); h3 += smoothstep(.02, .12, texture(uH, (p + a) / uL).r); } float dif = smoothstep(.15, .75, abs(h2 - h3) * .25 + .8 * abs(smoothstep(.02, .3, texture(uH2, uv).r) - smoothstep(.02, .3, texture(uH, uv).r)) * step(.3, abs(h2 - h3)));
      float gris = dot(col, vec3(.3, .5, .2)); col = mix(col, vec3(gris) * vec3(.62, .74, 1.) * .55, uEcart * .75) + vec3(1., .50, .14) * dif * uEcart * (.25 + gris * 1.4); }
    /* ombre du cadre sur le verre */
    vec2 bd = min(p, uL - p); col *= .62 + .38 * smoothstep(0., 26., min(bd.x, bd.y));

    /* ── deux filtres polarisants autour d'une portion de la vitre ── */
    if (uPol.w > 0.){
      float d = length(p - uPol.xy) - uPol.z, a = smoothstep(1.2 / uK, -1.2 / uK, d) * uPol.w;
      if (d < 26.){
        vec4 m = grain(p);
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
  const paysage = (img) => { const g = paysagePeuAPeu(img); let e; do e = g.next(); while (!e.done); return e.value; };
  function* paysagePeuAPeu(img) {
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
    let net = src; if (src.width !== 1920 || src.height !== 1080) { net = toile(1920, 1080); net.getContext('2d').drawImage(src, 0, 0, 1920, 1080); }
    const mi = (yield, reduit(960, 540, 2.2)), flou = (yield, reduit(640, 360, 3.8)), lum = (yield, reduit(160, 90, 8)); return { net, mi, flou, lum };
  }
  let commun = null, attente = null;
  const pret = () => attente || (attente = Promise.all([CR.noyau.image('vitre-foret'), CR.noyau.image('vitre-bois'), CR.noyau.image('vitre-betes')]).then(async ([f, b, a]) => (commun = { p: await CR.noyau.parTranches(paysagePeuAPeu(f)), bois: b, betes: a })));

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
      spectreT = tex(512, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, spectre()); dispo = null; if (!CR.noyau.ecart) fond();   // monté à l'écart : on attend le vrai paysage (pret), le repli peint n'est pas fabriqué pour rien
    };
    function fond() {
      const C = commun; if (dispo && (dispo.vrai || !C)) return dispo;
      if (dispo) for (const k of ['net', 'mi', 'flou', 'lum', 'bois', 'betes']) gl.deleteTexture(dispo[k]);
      const p = C ? C.p : paysage(null);
      dispo = { vrai: !!C, net: texImage(p.net, true), mi: texImage(p.mi), flou: texImage(p.flou), lum: texImage(p.lum), bois: C && C.bois ? texImage(C.bois, true, gl.MIRRORED_REPEAT) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([92, 66, 44, 255])) };
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); dispo.betes = C && C.betes ? texImage(C.betes, true) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); dispo.bestiaire = !!(C && C.betes);
      return dispo;
    }
    R.pret = () => !!(dispo && dispo.vrai);

    /* ── une couche : les cartes d'une vitre ── */
    function faireCarte(l, h, fen) {
      const c = { l, h, fen }; let f16 = !!gl.flottant;
      if (f16) { c.tH = tex(l, h, gl.R16F, gl.RED, gl.HALF_FLOAT); c.fH = cible(c.tH); if (!c.fH) { gl.deleteTexture(c.tH); c.tH = tex(l, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT); c.fH = cible(c.tH); } if (!c.fH) { gl.deleteTexture(c.tH); f16 = false; } }
      if (!f16) { c.tH = tex(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); c.fH = cible(c.tH); }
      c.tO = tex(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST); c.fO = cible(c.tO); return c;
    }
    const rendreCarte = (c) => { if (!c) return; gl.deleteTexture(c.tH); gl.deleteTexture(c.tO); gl.deleteFramebuffer(c.fH); gl.deleteFramebuffer(c.fO); };
    function vider(c) { for (const f of [c.fH, c.fO]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
    function instances(d, n) { gl.bindVertexArray(vaoT); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 12), gl.STREAM_DRAW); }
    R.couche = function (S, finesse) {
      const K = { S, k: finesse, det: null };
      const l = Math.max(64, Math.round(S.L * finesse)), h = Math.max(64, Math.round(S.H * finesse));
      const base = (K.base = faireCarte(l, h, [0, 0, S.L, S.H])); Object.defineProperty(K, 'tH', { get: () => base.tH }); Object.defineProperty(K, 'tO', { get: () => base.tO });
      K.tC = tex(S.gl, S.gh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); K.tW = tex(S.bl, S.bh, gl.R8, gl.RED, gl.UNSIGNED_BYTE); K.tF = tex(S.gl, S.gh, gl.R32F, gl.RED, gl.FLOAT, null, gl.NEAREST);
      K.tP = tex(S.fl, S.fh, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, null, gl.NEAREST); K.tD = tex(S.fl, S.fh, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, null, gl.NEAREST);
      K.oC = new Uint8Array(S.gl * S.gh * 4); K.oW = new Uint8Array(S.bl * S.bh); K.n = 0; K.version = S.version;
      const mode = (c, Q, redire) => { gl.useProgram(Q); gl.uniform4f(Q.u('uFen'), ...c.fen); gl.uniform1f(Q.u('uRedire'), redire ? 1 : 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, K.tP); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, K.tD); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(Q.u('uPris'), 0); gl.uniform1i(Q.u('uDegage'), 1); };
      function poserTraits(c, redire) {
        if (!S.nt) return; gl.viewport(0, 0, c.l, c.h); gl.bindVertexArray(vaoT);
        mode(c, Pg.haut, redire); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fH); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.nt);
        gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); mode(c, Pg.ori, redire); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.nt);
      }
      const memoire = () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.bindTexture(gl.TEXTURE_2D, K.tP); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.fl, S.fh, gl.RED_INTEGER, gl.UNSIGNED_BYTE, S.pris); gl.bindTexture(gl.TEXTURE_2D, K.tD); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.fl, S.fh, gl.RED_INTEGER, gl.UNSIGNED_SHORT, S.degage); };
      /* redessine d'après la mémoire du calcul (état rouvert, jumelle, contexte retrouvé) */
      K.rebatir = function () { vider(base); K.version = S.version; K.n = 0; S.buee = true; S.nt = 0; S.contacts.length = 0; memoire(); const m = S.memoire(); for (let i = 0; i < m; i += 20000) { S.redire(i, i + 20000); if (S.nt) { instances(S.traits, S.nt); poserTraits(base, true); } S.nt = 0; } K.lacher(); };
      K.lacher = () => { if (K.det) { rendreCarte(K.det.c); K.det = null; } };
      /* la carte fine : refaite par tranches autour de ce qu'on regarde de près, puis fondue */
      K.viser = function (o, dt) {
        const voulu = o.k > finesse * 1.18 && !o.sansDetail; if (!voulu) { if (K.det) { K.det.mel -= dt * 5; if (K.det.mel <= 0) K.lacher(); } return; }
        const vl = o.l / o.k, vh = o.h / o.k, x = o.cam[0], y = o.cam[1], D = K.det, dans = D && x >= D.c.fen[0] - 1 && y >= D.c.fen[1] - 1 && x + vl <= D.c.fen[0] + D.c.fen[2] + 1 && y + vh <= D.c.fen[1] + D.c.fen[3] + 1;
        if (!D || ((!dans || o.k > D.k * 1.45 || o.k < D.k * 0.6) && (D.pret || !dans))) {
          if (D && D.mel > 0 && D.pret) { D.mel = Math.max(0, D.mel - dt * 9); if (D.mel > 0) return; }
          const m = 0.16, fen = [x - vl * m, y - vh * m, vl * (1 + 2 * m), vh * (1 + 2 * m)]; let k = Math.min(o.k, 4.5); const max = 2.6e6, s = fen[2] * fen[3] * k * k; if (s > max) k *= Math.sqrt(max / s);
          const L2 = Math.round(fen[2] * k), H2 = Math.round(fen[3] * k); let c = D && D.c; if (!c || c.l !== L2 || c.h !== H2) { K.lacher(); c = faireCarte(L2, H2, fen); } else c.fen = fen; vider(c); memoire(); K.det = { c, k: o.k, e: k, i: 0, pret: false, mel: 0 }; return;
        }
        if (!D.pret) { S.nt = 0; const t0 = performance.now(), m = S.memoire(), f = D.c.fen; do { S.redire(D.i, D.i + 9000, [f[0], f[1], f[0] + f[2], f[1] + f[3]]); D.i += 9000; } while (D.i < m && performance.now() - t0 < 3 && S.nt < 24000); if (S.nt) { instances(S.traits, S.nt); poserTraits(D.c, true); } S.nt = 0; if (D.i >= S.memoire()) D.pret = true; }
        else D.mel = Math.min(1, D.mel + dt * 4);
      };
      /* pose dans les cartes ce que le calcul a produit depuis la dernière fois */
      K.relever = function () {
        if (K.version !== S.version) { vider(base); K.lacher(); K.version = S.version; K.n = 0; }
        gl.disable(gl.DEPTH_TEST); const cartes = K.det ? [base, K.det.c] : [base];
        if (S.nt) { instances(S.traits, S.nt); for (const c of cartes) poserTraits(c, false); S.nt = 0; }
        if (S.contacts.length) {
          const n = S.contacts.length, d = new Float32Array(n * 12); S.contacts.forEach((c, i) => { d.set([c[0], c[1], c[2], c[3], c[4], c[4], c[5], c[5]], i * 12); }); S.contacts.length = 0; instances(d, n);
          for (const c of cartes) { gl.viewport(0, 0, c.l, c.h); gl.useProgram(Pg.contact); gl.uniform4f(Pg.contact.u('uFen'), ...c.fen); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fH); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
        }
        const b = S.boite;
        if (b[2] >= b[0]) {
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, K.tF); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.gl, S.gh, gl.RED, gl.FLOAT, S.fonte); S.fonte.fill(0);
          gl.enable(gl.SCISSOR_TEST); gl.useProgram(Pg.fonte); gl.uniform1i(Pg.fonte.u('uT'), 0); gl.uniform2f(Pg.fonte.u('uN'), S.gl, S.gh); gl.uniform2f(Pg.fonte.u('uL'), S.L, S.H); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vaoVide);
          for (const c of cartes) { const k = S.G * c.l / c.fen[2], ox = c.fen[0] / S.G, oy = c.fen[1] / S.G; gl.viewport(0, 0, c.l, c.h); gl.scissor(Math.floor((b[0] - 1 - ox) * k), Math.floor((b[1] - 1 - oy) * k), Math.ceil((b[2] - b[0] + 3) * k), Math.ceil((b[3] - b[1] + 3) * k)); gl.uniform4f(Pg.fonte.u('uFen'), ...c.fen); gl.bindFramebuffer(gl.FRAMEBUFFER, c.fH); gl.drawArrays(gl.TRIANGLES, 0, 3); }
          gl.disable(gl.SCISSOR_TEST); S.boite = [S.gl, S.gh, 0, 0];
        }
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        if (K.n++ % 6 === 0) { const o = K.oC, m = S.masse, p = S.part, c = S.c, q = S.q; for (let i = 0, j = 0; i < m.length; i++, j += 4) { o[j] = m[i] * 255; o[j + 1] = Math.min(255, p[i] * 255); o[j + 2] = Math.min(255, Math.min(1, S.clair[i] * 2.2) * 255); o[j + 3] = Math.min(255, q[i] * 85); } gl.bindTexture(gl.TEXTURE_2D, K.tC); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.gl, S.gh, gl.RGBA, gl.UNSIGNED_BYTE, o); }
        if (S.buee) { S.buee = false; const o = K.oW, w = S.w; for (let i = 0; i < o.length; i++) { const v = w[i] * 159.4; o[i] = v > 255 ? 255 : v; } gl.bindTexture(gl.TEXTURE_2D, K.tW); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S.bl, S.bh, gl.RED, gl.UNSIGNED_BYTE, o); }
      };
      vider(base);
      K.liberer = () => { K.lacher(); rendreCarte(base); for (const t of ['tC', 'tW', 'tF', 'tP', 'tD']) gl.deleteTexture(K[t]); };
      return K;
    };
    /* o : { cam:[x, y] (u, coin haut gauche), k (pixels par u), l, h, cible, jour, mise, poele, t, pol, ang, fenetre:[x,y,l,h] découpe } */
    /* le cadrage du paysage pour une vue donnée : position (u) → image, et l'inverse */
    R.cadre = function (S, o) {
      const cx = o.cam[0] + o.l / o.k / 2, cy = o.cam[1] + o.h / o.k / 2, ech = o.champ || 0.94, sy = ech / S.H, sx = sy * 9 / 16, par = o.parallaxe == null ? 0.45 : o.parallaxe;
      return { sx, sy, vx: 0.553 + (0.5 - (o.soleil == null ? 0.5 : o.soleil)) * S.L * sx + (cx - S.L / 2) * sx * (par - 1) - S.L / 2 * sx, vy: 0.5 + (cy - S.H / 2) * sy * (par - 1) - S.H / 2 * sy };
    };
    R.dessiner = function (K, o) {
      const S = K.S, F = fond(), P = Pg.vitre, H = S.H;
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(0, 0, o.l, o.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if (o.fenetre) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...o.fenetre); }
      /* le paysage est loin : il bouge moins que la vitre quand on se déplace (parallaxe) */
      const { sx, sy, vx, vy } = R.cadre(S, o);
      const soleil = [(0.553 - vx) / sx, (0.635 - vy) / sy];
      const air = (Q) => { gl.uniform4f(Q.u('uVue'), vx, vy, sx, sy); gl.uniform1f(Q.u('uJour'), o.jour); gl.uniform1f(Q.u('uMise'), o.mise); gl.uniform1f(Q.u('uPoele'), o.poele); gl.uniform1f(Q.u('uTemps'), o.t); gl.uniform2f(Q.u('uSoleil'), soleil[0], soleil[1]); gl.uniform2f(Q.u('uCam'), o.cam[0], o.cam[1]); gl.uniform2f(Q.u('uTaille'), o.l, o.h); gl.uniform1f(Q.u('uK'), o.k);
        [F.net, F.flou, F.lum, F.mi].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(Q.u('uNet'), 0); gl.uniform1i(Q.u('uFlou'), 1); gl.uniform1i(Q.u('uLum'), 2); gl.uniform1i(Q.u('uMi'), 3); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, F.betes); gl.uniform1i(Q.u('uBete'), 4);
        const B = new Float32Array(12), Bc = new Float32Array(12); if (F.bestiaire) (o.betes || []).slice(0, 3).forEach((b, i) => { B.set([b.x, b.y, b.h * 0.5625 * (b.g ? -1 : 1), b.h], i * 4); Bc.set([b.c % 4, b.c / 4 | 0, b.a == null ? 1 : b.a, b.lum || 1], i * 4); }); gl.uniform4fv(Q.u('uB'), B); gl.uniform4fv(Q.u('uBc'), Bc); gl.uniform1f(Q.u('uNeige'), o.neige || 0); };
      gl.useProgram(P); air(P);
      [[K.tH, 'uH'], [K.tO, 'uO'], [K.tC, 'uC'], [K.tW, 'uW'], [F.bois, 'uBois'], [spectreT, 'uSpectre'], [K.det ? K.det.c.tH : K.tH, 'uHd'], [K.det ? K.det.c.tO : K.tO, 'uOd'], [o.autre ? o.autre.tH : K.tH, 'uH2']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE5 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u(n), 5 + i); });
      const D = K.det; gl.uniform4f(P.u('uDet'), ...(D ? D.c.fen : [0, 0, 1, 1])); gl.uniform1f(P.u('uD'), D ? Math.max(0, D.mel) : 0); gl.uniform1f(P.u('uEcart'), o.autre ? o.ecart || 0 : 0);
      gl.uniform2f(P.u('uL'), S.L, S.H); gl.uniform2f(P.u('uPas'), 1 / K.k, D ? 1 / D.e : 1 / K.k); gl.uniform1f(P.u('uRelief'), o.relief || 3.4);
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
