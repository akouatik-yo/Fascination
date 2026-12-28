/* La Note qu'on peut ramasser — le tube de flammes (d'après le tube de Rubens, 1905), entièrement virtuel.
   Acoustique à une dimension, régime permanent, pertes aux parois et aux bouts :
     p(x) = A·(e^(−ikx) + R·e^(−ik(2L−x))),  A = U / (1 − R·e^(−2ikL)),  k = 2πf/c − iα,  α = a·√f
   (membrane à gauche, imposée en vitesse ; R : réflexion du bout droit, fermé, ouvert ou feutré).
   La hauteur des flammes suit la pression par une CONVENTION D'AFFICHAGE, bornée (voir hauteurDe) : ce n'est ni
   une mesure instantanée ni un modèle de brûleur. Débit doux : hautes aux ventres de pression ; débit fort : l'effet
   s'inverse (flammes un peu plus basses aux ventres), comme l'ont décrit Ficken et Stephenson (Phys. Teach. 17, 1979).
   Contrat : CONTRAT.md. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  CY.bancs = CY.bancs || {};
  const TAU = Math.PI * 2;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ───── le modèle ─────
  const PLAGE = { min: 70, max: 900 };       // Hz : au-delà, les bosses seraient plus serrées que les flammes
  const GAZ = { propane: { c: 258, nom: 'Propane' }, air: { c: 343, nom: 'Air' }, methane: { c: 446, nom: 'Méthane' }, lourd: { c: 205, nom: 'Gaz lourd' } };
  const BOUTS = { ferme: { R: 0.92, corr: 0 }, ouvert: { R: -0.9, corr: 0.024 }, feutre: { R: 0.04, corr: 0 } };
  const PERTES = 0.0005;          // α = PERTES·√f, en népers par mètre
  const P_REF = 16;               // pression (unités de la source) d'un ventre à la résonance
  const L_MIN = 0.9, L_MAX = 2.2, L_USUEL = 1.8;

  // champ complexe en n points de [0, L] ; re, im : pression ; dre, dim : dérivée en x (pour le mouvement du gaz)
  function champ(f, L, bout, c, n, re, im, dre, dim) {
    const B = BOUTS[bout], R = B.R, Le = L + B.corr, k = (TAU * f) / c, a = PERTES * Math.sqrt(f);
    const g = R * Math.exp(-2 * a * Le), nr = 1 - g * Math.cos(2 * k * Le), ni = g * Math.sin(2 * k * Le), m = nr * nr + ni * ni;
    const Ar = nr / m, Ai = -ni / m;
    for (let i = 0; i < n; i++) {
      const x = (L * i) / (n - 1), y = 2 * Le - x;
      const e1 = Math.exp(-a * x), c1 = e1 * Math.cos(k * x), s1 = -e1 * Math.sin(k * x);     // e^(−ikx)
      const e2 = R * Math.exp(-a * y), c2 = e2 * Math.cos(k * y), s2 = -e2 * Math.sin(k * y); // R·e^(−ik(2L−x))
      const ur = c1 + c2, ui = s1 + s2;
      re[i] = Ar * ur - Ai * ui; im[i] = Ar * ui + Ai * ur;
      if (dre) {
        // d/dx : (−ik)·e^(−ikx) + (+ik)·R·e^(−ik(2L−x)), avec ik = ik_r + α
        const wr = c2 - c1, wi = s2 - s1, vr = a * wr - k * wi, vi = a * wi + k * wr;
        dre[i] = Ar * vr - Ai * vi; dim[i] = Ar * vi + Ai * vr;
      }
    }
  }
  const bufR = new Float32Array(160), bufI = new Float32Array(160);
  function reponseDe(f, L, bout, c) {
    champ(f, L, bout, c, 160, bufR, bufI);
    let m = 0;
    for (let i = 0; i < 160; i++) m = Math.max(m, Math.hypot(bufR[i], bufI[i]));
    return borne(m / P_REF, 0, 1);
  }
  function resonancesDe(L, bout, c) {
    const out = [];
    if (bout === 'feutre') return out;
    for (let n = 1; n < 80; n++) {
      const f = bout === 'ferme' ? (n * c) / (2 * L) : ((2 * n - 1) * c) / (4 * (L + BOUTS.ouvert.corr));
      if (f > PLAGE.max) break;
      if (f >= PLAGE.min) out.push({ freq: f, force: reponseDe(f, L, bout, c), nom: 'mode ' + n, n });
    }
    return out;
  }
  // convention d'affichage : pression efficace (en unités de P_REF) → hauteur de flamme (0..1)
  function hauteurDe(p, debit) {
    const x = 1.25 * Math.max(0, p), y = x < 0.7 ? x : 0.7 + 0.3 * Math.tanh((x - 0.7) / 0.3);    // proportionnelle, puis bornée
    const s = Math.pow(y, 1.45);                                                           // creux appuyés, lisibles sur un petit écran
    return debit === 'fort' ? 0.6 - 0.4 * s : 0.09 + 0.93 * s;
  }

  const STYLES = {
    ambre: { nom: 'Ambre', base: [0.08, 0.22, 1.0], corps: [1.0, 0.33, 0.035], coeur: [1.0, 0.7, 0.24], bout: [0.8, 0.09, 0.015], lum: [1.0, 0.52, 0.2] },
    azur: { nom: 'Azur', base: [0.04, 0.16, 1.0], corps: [0.05, 0.3, 1.0], coeur: [0.4, 0.82, 1.0], bout: [0.22, 0.06, 0.75], lum: [0.25, 0.5, 1.0] },
    emeraude: { nom: 'Émeraude', base: [0.02, 0.4, 0.6], corps: [0.03, 0.85, 0.3], coeur: [0.55, 1.0, 0.55], bout: [0.0, 0.32, 0.36], lum: [0.22, 0.95, 0.5] },
    opale: { nom: 'Opale', base: [0.2, 0.18, 1.0], corps: [0.62, 0.16, 0.95], coeur: [1.0, 0.58, 0.9], bout: [0.3, 0.04, 0.55], lum: [0.75, 0.36, 1.0] },
  };

  // ───── nuanceurs ─────
  const COMMUN = `
uniform vec2 uRes; uniform float uDpr, uT;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
  // lecture interpolée d'une ligne de la texture de données (256 points)
  const DONNEES = `
uniform sampler2D uD;
vec4 ligne(int l, float s){ float x = clamp(s, 0., 1.) * 255.; int i = int(floor(x)); int j = min(i + 1, 255);
  return mix(texelFetch(uD, ivec2(i, l), 0), texelFetch(uD, ivec2(j, l), 0), fract(x)); }`;

  const FS_DECOR = `#version 300 es
precision highp float;
${COMMUN}
${DONNEES}
uniform vec4 uTube;      // x0, x1, axe y, rayon
uniform vec4 uTable;     // ligne de contact des pieds, hauteur de flamme maximale, pas des trous, premier trou
uniform vec4 uCourbe;    // haut et bas du bandeau de la courbe, visibilité de l'onde, phase de ralenti
uniform vec3 uLum;
uniform int uBout, uTrous, uNoeudsN, uDetoure;
uniform float uNoeuds[24];
uniform sampler2D uLaiton, uBois;
out vec4 o;

vec3 tex(sampler2D s, vec2 p){ vec2 m = abs(fract(p * .5) * 2. - 1.); return pow(texture(s, m).rgb, vec3(2.2)); }
float g2(float x){ return exp(-x * x); }

// Laiton poli sur un cylindre d'axe horizontal ; ny de −1 (dessus) à 1 (dessous). Le métal ne montre que ce qu'il
// reflète : le feu au-dessus, une fenêtre de lune, l'horizon noir de la pièce, puis la table.
vec3 laiton(vec2 p, float ny, float doux, float vif, float teinte){
  ny = clamp(ny, -1., 1.);
  float nz = sqrt(max(0., 1. - ny * ny));
  float haut = -2. * nz * ny;                                     // vers où part le reflet : +1 le plafond, −1 la table
  vec3 F0 = vec3(.95, .70, .33) * teinte;
  float grain = .86 + 1.1 * tex(uLaiton, vec2(p.x / 1100., ny * .11 + .31)).g;
  vec3 env = vec3(.014, .013, .02);
  env += uLum * (doux * 1.05 + .02) * smoothstep(.1, .95, haut);
  env += vec3(.11, .17, .32) * g2((haut - .34) / .11);
  env += uLum * (doux * .30 + .012) * smoothstep(-.3, -.85, haut);
  env *= 1. - .82 * g2((haut + .1) / .17);
  vec3 c = F0 * env * grain;
  // les éclats : nets et allongés sur toute la longueur, plus vifs sous les grandes flammes
  c += vec3(1., .84, .5) * g2((ny + .56) / .085) * (.05 + vif * .75 + doux * .22);
  c += vec3(1., .96, .82) * g2((ny + .57) / .026) * (.22 + vif * 1.5);
  c += vec3(.42, .55, .9) * F0 * g2((ny - .30) / .032) * .75;
  c += uLum * F0 * (doux * .7 + .03) * g2((ny - .83) / .055);
  return c * (.07 + .93 * smoothstep(.0, .6, nz));                 // les bords s'assombrissent
}
// le même métal sur un cylindre debout (les pieds) : nx de −1 à 1
vec3 colonne(vec2 p, float nx, float doux, float teinte){
  nx = clamp(nx, -1., 1.);
  float nz = sqrt(max(0., 1. - nx * nx));
  vec3 F0 = vec3(.95, .70, .33) * teinte;
  vec3 env = vec3(.014, .013, .02) + uLum * (doux * .24 + .012) + vec3(.11, .17, .32) * g2((nx + .62) / .12);
  env *= 1. - .75 * g2((nx + .12) / .22);
  vec3 c = F0 * env;
  c += vec3(1., .86, .55) * g2((nx - .46) / .09) * (.08 + doux * .6);
  c += vec3(1., .95, .8) * g2((nx - .46) / .028) * (.1 + doux * .5);
  return c * (.12 + .88 * smoothstep(0., .55, nz));
}
float boite(vec2 d, float aa){ return smoothstep(aa, -aa, d.x) * smoothstep(aa, -aa, d.y); }

// tout ce qui est posé sur la table, à la position q : (couleur, présence). Sert aussi à son reflet.
vec4 appareil(vec2 q, float doux, float vif, float aa){
  float x0 = uTube.x, x1 = uTube.y, yc = uTube.z, r = uTube.w, yt = uTable.x;
  vec3 c = vec3(0.); float a = 0.;
  // ── les deux pieds : fût cintré et semelle qui porte sur la table
  for (int i = 0; i < 2; i++) {
    float xs = mix(x0, x1, i == 0 ? .16 : .84);
    float t = clamp((q.y - yc) / (yt - yc), 0., 1.);
    float demi = r * (.30 + .12 * g2((t - .55) / .12) + .34 * pow(t, 5.));
    float m = boite(vec2(abs(q.x - xs) - demi, abs(q.y - (yc + yt - r * .2) * .5) - (yt - r * .2 - yc) * .5), aa);
    if (m > 0.) { c = mix(c, colonne(q, (q.x - xs) / demi, doux, .9) * (.35 + .65 * smoothstep(.0, .5, abs(q.y - (yc + r)) / r)), m); a = max(a, m); }
    float ds = r * 1.05;
    m = boite(vec2(abs(q.x - xs) - ds, abs(q.y - (yt - r * .13)) - r * .13), aa);
    if (m > 0.) {
      vec3 cs = colonne(q, (q.x - xs) / ds, doux, 1.);
      cs += vec3(1., .8, .45) * g2((q.y - (yt - r * .24)) / (r * .03)) * (.12 + doux * .5);
      c = mix(c, cs, m); a = max(a, m);
    }
  }
  // ── le tube
  float ny = (q.y - yc) / r;
  float m = boite(vec2(max(x0 - q.x, q.x - x1), abs(q.y - yc) - r), aa);
  if (m > 0.) {
    vec3 ct = laiton(q, ny, doux, vif, 1.);
    float pas = uTable.z, i = floor((q.x - uTable.w) / pas + .5);
    if (i >= 0. && i < float(uTrous)) {                       // les trous, sur le dessus
      vec2 h = vec2((q.x - uTable.w - i * pas) / min(pas * .2, r * .1), (q.y - (yc - r * .86)) / (r * .08));
      float e = length(h);
      ct = mix(ct, vec3(.002), smoothstep(1.15, .85, e));
      ct += uLum * vif * g2((e - 1.2) / .28) * .5 * step(0., h.y);
    }
    float v = uCourbe.z * smoothstep(.78, .68, abs(ny - .08));     // la coupe de verre : « voir l'onde »
    if (v > 0.) {
      vec4 g = ligne(1, (q.x - x0) / (x1 - x0));
      float inst = g.g * cos(uCourbe.w) - g.b * sin(uCourbe.w);
      vec3 gaz = vec3(.006, .009, .016);
      gaz += max(inst, 0.) * vec3(.55, .16, .02) + max(-inst, 0.) * vec3(.02, .17, .5);
      gaz += vec3(.07, .1, .16) * g2((ny + .45) / .08) * .5;
      ct = mix(ct, gaz, v);
    }
    ct += uCourbe.z * vec3(.5, .34, .14) * g2((abs(ny - .08) - .75) / .04) * .14;
    c = mix(c, ct, m); a = max(a, m);
  }
  // ── les viroles
  for (int i = 0; i < 4; i++) {
    float xs = i == 0 ? x0 + r * .1 : i == 1 ? x1 - r * .1 : mix(x0, x1, i == 2 ? .16 : .84);
    float demi = i < 2 ? r * .27 : r * .2, R = i < 2 ? r * 1.17 : r * 1.09;
    float mv = boite(vec2(abs(q.x - xs) - demi, abs(q.y - yc) - R), aa);
    if (mv > 0.) {
      float u = (q.x - xs) / demi;
      vec3 cc = laiton(q, (q.y - yc) / R, doux, vif, 1.08) * (.55 + .6 * sqrt(max(0., 1. - u * u * .85)));
      cc += vec3(1., .85, .55) * g2((u + .45) / .13) * (.04 + doux * .18) * (1. - abs((q.y - yc) / R));
      cc *= 1. - .75 * g2((abs(u) - .66) / .08) - .5 * smoothstep(.86, 1., abs(u));
      c = mix(c, cc, mv); a = max(a, mv);
    }
  }
  // ── à gauche, la membrane : un petit pavillon
  {
    float lg = r * 1.45, s = (x0 - r * .15 - q.x) / lg;
    if (s > -.02 && s < 1.02) {
      float R = r * (1.04 + .82 * pow(clamp(s, 0., 1.), 2.2));
      float mp = boite(vec2(max(-s, s - 1.) * lg, abs(q.y - yc) - R), aa);
      if (mp > 0.) {
        vec3 cc = laiton(q, (q.y - yc) / R, doux, vif * .5, 1.);
        cc *= 1. - .6 * g2((s - .76) / .03) - .4 * g2((s - .28) / .025);
        if (s > .82) cc = laiton(q, (q.y - yc) / R, doux, vif, 1.2) * (.7 + .5 * g2((s - .91) / .06));
        c = mix(c, cc, mp); a = max(a, mp);
      }
    }
  }
  // ── à droite, le bout : bouchon à poignée, ouverture, ou feutre
  float u = q.x - x1;
  if (uBout == 0 && u > -aa) {
    float mb = boite(vec2(abs(u - r * .3) - r * .3, abs(q.y - yc) - r * 1.22), aa);
    if (mb > 0.) { c = mix(c, laiton(q, (q.y - yc) / (r * 1.22), doux, vif, 1.05) * (1. - .45 * smoothstep(r * .4, r * .6, u)) * (1. - .6 * g2((u - r * .28) / (r * .035))), mb); a = max(a, mb); }
    float tige = boite(vec2(abs(u - r * .82) - r * .24, abs(q.y - yc) - r * .25), aa);
    if (tige > 0.) { c = mix(c, laiton(q, (q.y - yc) / (r * .25), doux, vif, .85), tige); a = max(a, tige); }
    float R = r * .68 * sqrt(max(0., 1. - pow(abs((u - r * 1.32) / (r * .46)), 2.)));
    float b = boite(vec2(abs(u - r * 1.32) - r * .46, abs(q.y - yc) - R), aa);
    if (b > 0.) {
      float stries = .72 + .28 * smoothstep(-.2, .2, sin((q.y - yc) / r * 22.));
      c = mix(c, laiton(q, (q.y - yc) / max(R, 1.), doux + .05, vif + .08, 1.15) * stries, b); a = max(a, b);
    }
  } else if (uBout == 1) {
    vec2 h = vec2(u / (r * .34), ny);
    float e = length(h);
    float mo = smoothstep(1.17, 1.09, e) * step(-r * .34, u);
    if (mo > 0.) { c = mix(c, laiton(q, ny, doux, vif, 1.3), mo); a = max(a, mo); }
    float t = smoothstep(.93, .84, e);
    if (t > 0.) c = mix(c, vec3(.004, .003, .003) + uLum * doux * .03 * smoothstep(-.2, .9, h.x), t);
  } else if (uBout == 2 && u > 0.) {
    float lg = r * 1.45, bord = r * (1.02 + .1 * (bruit(q / 3.) - .5)) * sqrt(max(0., 1. - pow(abs(max(0., u - lg * .6) / (lg * .4)), 2.)));
    float mf = boite(vec2(u - lg, abs(q.y - yc) - bord), aa);
    if (mf > 0.) {
      float f = bruit(q * .9) * .6 + bruit(q * .31) * .4;
      vec3 cc = vec3(.11, .085, .075) * (.35 + 1.2 * f * f) * (vec3(.12, .14, .2) + uLum * doux * (1.1 - ny));
      c = mix(c, cc, mf); a = max(a, mf);
    }
  }
  return vec4(c, a);
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float x0 = uTube.x, x1 = uTube.y, yc = uTube.z, r = uTube.w, yt = uTable.x, Hm = uTable.y;
  vec4 lum = ligne(2, p.x / uRes.x);
  float doux = lum.b, vif = lum.a;
  float aa = 1. / uDpr;
  float bordT = yt - r * .95;                              // le fond du plateau, derrière le tube

  // ── dans la salle du concert : ni mur ni table (la salle les peint) ; l'appareil, son ombre et un reflet léger
  if (uDetoure == 1) {
    vec4 s = vec4(0.);
    float dy = p.y - yt;
    for (int i = 0; i < 2; i++) {
      float xs = mix(x0, x1, i == 0 ? .16 : .84);
      vec2 e = vec2((p.x - xs) / (r * 1.6), (p.y - yt - r * .06) / (r * .24));
      s.a = max(s.a, .75 * exp(-dot(e, e) * 1.3));
    }
    if (dy > 0.) { vec4 m = appareil(vec2(p.x, yt - dy / .82), doux, vif, aa + dy * .03); float k = m.a * .28 * exp(-dy / (r * 2.2)); s = vec4(m.rgb, 1.) * k + s * (1. - k); }
    vec4 m = appareil(p, doux, vif, aa);
    o = vec4(m.rgb, 1.) * m.a + s * (1. - m.a);                  // alpha prémultiplié
    return;
  }

  // ── le mur : des panneaux de noyer dans la pénombre
  float pan = max(150., min(uRes.x, uRes.y) * .36);
  float ux = (p.x - uRes.x * .5) / pan;
  float joint = abs(fract(ux) - .5) * pan;
  float creux = smoothstep(pan * .5 - 3., pan * .5, joint);
  float moul = g2((joint - pan * .39) / 2.2);
  vec3 bois = tex(uBois, vec2(p.x / 520. + floor(ux) * .37, p.y / 900.).yx);
  float chute = g2((p.y - (yc - Hm * .40)) / (Hm * .9));
  vec3 c = bois * (vec3(.024, .036, .068) * (1.25 - p.y / uRes.y) + uLum * doux * chute * .30);
  c += vec3(.0016, .0024, .0055);
  c *= 1. - .6 * creux; c += bois * moul * (uLum * doux * chute * .35 + vec3(.018, .028, .045));
  c += uLum * doux * g2((p.y - (yc - Hm * .32)) / (Hm * .5)) * .008;

  // ── la table cirée
  if (p.y > bordT) {
    float d = p.y - bordT;
    float z = 1. / (1. + d / 240.);
    vec3 a = tex(uBois, vec2((p.x - uRes.x * .5) * z / 560. + .2, -z * 1.5));
    float l = exp(-abs(p.y - yt) / (Hm * .7));
    c = a * (vec3(.03, .04, .068) + uLum * (doux * l * .62 + .01));
    c += vec3(.008, .011, .02) * g2((d - 1.) / 1.1) + uLum * doux * g2((d - 1.) / 1.1) * .05;
    // le reflet de l'appareil, accroché aux semelles
    float dy = p.y - yt;
    if (dy > 0.) {
      float tremble = (a.r - .12) * min(5., dy * .08);
      vec4 m = appareil(vec2(p.x + tremble, yt - dy / .82), doux, vif, aa + dy * .02);
      c = mix(c, m.rgb * (.55 + 1.4 * a.r), m.a * .36 * exp(-dy / (r * 3.8)));
    }
    // ombres de contact sous les semelles
    for (int i = 0; i < 2; i++) {
      float xs = mix(x0, x1, i == 0 ? .16 : .84);
      vec2 e = vec2((p.x - xs) / (r * 1.35), (p.y - yt - r * .04) / (r * .17));
      c *= 1. - .82 * exp(-dot(e, e) * 1.3);
    }
    // l'ombre douce du tube sur le plateau
    c *= 1. - .35 * g2((p.y - yt + r * .1) / (r * .5)) * smoothstep(x0 - r * 2., x0 + r, p.x) * smoothstep(x1 + r * 2., x1 - r, p.x);
  }

  vec4 m = appareil(p, doux, vif, aa);
  c = mix(c, m.rgb, m.a);

  // ── la courbe de pression sous la table
  if (uCourbe.z > 0. && uCourbe.y > uCourbe.x + 24. && p.x > x0 - 6. && p.x < x1 + 6. && p.y > uCourbe.x - 8. && p.y < uCourbe.y + 8.) {
    float haut = uCourbe.x, bas = uCourbe.y, mi = (haut + bas) * .5, A = (bas - haut) * .46;
    float fond = smoothstep(haut - 8., haut + 4., p.y) * smoothstep(bas + 8., bas - 4., p.y) * smoothstep(x0 - 6., x0 + 2., p.x) * smoothstep(x1 + 6., x1 - 2., p.x);
    c = mix(c, c * .22 + vec3(.004, .006, .012), fond * uCourbe.z * .92);
    float s = (p.x - x0) / (x1 - x0), ds = 1. / (x1 - x0);
    if (s >= 0. && s <= 1.) {
      vec4 g = ligne(1, s), gv = ligne(1, s + ds);
      float cs = cos(uCourbe.w), sn = sin(uCourbe.w);
      float y = mi - (g.g * cs - g.b * sn) * A, y2 = mi - (gv.g * cs - gv.b * sn) * A;
      float d = abs(p.y - y) / sqrt(1. + (y2 - y) * (y2 - y));
      vec3 col = vec3(1.1, .72, .3) * (smoothstep(1.7, .4, d) + exp(-d / 4.) * .12);
      float e = min(abs(p.y - (mi - g.r * A)), abs(p.y - (mi + g.r * A))) / sqrt(1. + pow(abs((gv.r - g.r) * A), 2.));
      col += vec3(.2, .36, .62) * smoothstep(1.3, .3, e) * step(.35, fract(p.x / 9.));
      col += vec3(.05, .07, .11) * smoothstep(1., .2, abs(p.y - mi));
      for (int i = 0; i < 24; i++) {
        if (i >= uNoeudsN) break;
        float xn = mix(x0, x1, uNoeuds[i]);
        col += vec3(.45, .8, 1.) * smoothstep(5., 3.6, abs(p.x - xn) + abs(p.y - mi));
        col += vec3(.12, .22, .34) * smoothstep(.9, .2, abs(p.x - xn)) * step(.5, fract(p.y / 7.)) * step(haut, p.y) * step(p.y, bas);
      }
      c += col * uCourbe.z;
    }
  }
  o = vec4(c, 1.);
}`;

  // ── le feu : un rideau continu. Chaque trou a son petit cône bleu ; au-dessus, les langues voisines s'élargissent,
  // se tordent ensemble et fondent en une nappe là où elles sont hautes.
  const VS_FLAMME = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec4 uTube, uTable; uniform float uMiroir, uCime;
void main(){
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  float base = uTube.z - uTube.w * .9;
  float x = mix(uTube.x - 40., uTube.y + 40., q.x);
  // au-dessus de la plus haute langue il n'y a rien à peindre (uCime) : le rectangle s'arrête là
  float y = uMiroir > .5 ? mix(uTable.x, min(min(uRes.y, uTable.x + uTable.y * .9), uTable.x + .82 * (uCime + uTable.x - base)), q.y) : mix(base - min(uTable.y * 1.55, uCime), base + 6., q.y);
  gl_Position = vec4(x / uRes.x * 2. - 1., 1. - y / uRes.y * 2., 0., 1.);
}`;

  const FS_FLAMME = `#version 300 es
precision highp float;
${COMMUN}
uniform sampler2D uD;
uniform vec4 uTube, uTable; uniform float uMiroir; uniform int uTrous;
uniform vec3 uBase, uCorps, uCoeur, uBoutF;
out vec4 o;
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  float attenue = 1., Hm = uTable.y, pas = uTable.z, base = uTube.z - uTube.w * .9, t = uT;
  if (uMiroir > .5) {
    float dy = p.y - uTable.x;
    p.y = uTable.x - dy / .82;
    p.x += (bruit(vec2(p.x / 26., dy / 3.)) - .5) * min(7., dy * .12);
    attenue = .17 * exp(-dy / (Hm * .45)) * smoothstep(0., uTube.w * 1.2, dy);
  }
  float hy = base - p.y;
  if (hy < -6.) discard;
  // l'air chaud : une même torsion pour les voisines, qui les fait danser et se mêler
  float monte = smoothstep(10., 110., hy);
  float w1 = bruit(vec2(p.x / (pas * 5.), hy / 70. - t * 2.3)) - .5;
  float w2 = bruit(vec2(p.x / (pas * 1.6) + 7., hy / 25. - t * 4.6)) - .5;
  float px = p.x - (w1 * 2.0 + w2 * .55) * pas * monte;
  int i0 = int(floor((px - uTable.w) / pas + .5));
  float vide = 1., sy = 0., sh = 0., sw = 0., bleu = 0.;
  for (int k = -3; k <= 3; k++) {
    int j = i0 + k;
    if (j < 0 || j >= uTrous) continue;
    vec4 F = texelFetch(uD, ivec2(j, 0), 0);                  // x, hauteur (px), penchant, graine
    float H = max(F.y, 2.), y = hy / H, rel = H / Hm;
    // le cône bleu, propre à chaque trou
    if (abs(k) <= 2) {
      float hb = hy / max(9., min(H * .34, 30.));
      float xb = (p.x - F.x - F.z * H * y * y - w2 * pas * .5 * clamp(hb, 0., 1.)) / (pas * (.34 - .12 * clamp(hb - .4, 0., 1.)));
      bleu += exp(-xb * xb) * smoothstep(-.02, .2, hb) * smoothstep(1.55, .4, hb) * (.42 + .72 * smoothstep(.1, .9, abs(xb)));
    }
    if (y > 1.08) continue;
    float gros = smoothstep(.12, .5, rel);
    float w = pas * (.36 + (.2 + .9 * gros) * smoothstep(.05, .42, y)) * pow(max(1. - y, 0.), .5) + .5;
    float seule = (bruit(vec2(F.w * 7.3, hy / 30. - t * 3.3)) - .5) * pas * 1.6 * monte;   // chacune se tord à sa façon
    float d = (px - seule - F.x - F.z * H * y * y) / w;
    float b = exp(-d * d * 1.45) * smoothstep(-.02, .03, y) * smoothstep(1.05, .72, y);
    vide *= 1. - b * .64;
    sy += b * y; sh += b * H; sw += b;
  }
  float S = 1. - vide;
  float Y = sw > 0. ? sy / sw : 0., H = sw > 0. ? sh / sw : 0.;
  // la pointe se déchire en lambeaux qui s'envolent
  float lamb = bruit(vec2(px / (pas * 1.5), hy / 34. - t * 5.6)) * .66 + bruit(vec2(px / (pas * .8) + 3., hy / 15. - t * 9.5)) * .34;
  S *= mix(1., smoothstep(.2, .68, lamb + (1. - Y) * .82 - .17), smoothstep(.3, .88, Y));
  float chair = .55 + .9 * bruit(vec2(px / (pas * 2.3) + 11., hy / 52. - t * 3.4));   // l'épaisseur inégale de la nappe
  float hb = hy / max(9., min(H * .34, 30.));
  float suie = smoothstep(.45, 1.6, hb) * smoothstep(.13, .45, H / Hm);
  float coeur = smoothstep(.35, .95, S) * smoothstep(.72, .18, Y);
  vec3 col = mix(uCorps, uCoeur, coeur);
  col = mix(col, uBoutF, smoothstep(.48, .92, Y));
  vec3 e = col * pow(S, 1.6) * suie * chair * (.62 + .42 * coeur);
  e += uBase * min(bleu, 1.3) * 1.15;
  e += mix(uBase, uCorps, .5) * .2 * S * smoothstep(.35, 1., hb) * (1. - suie) * smoothstep(1., .35, Y);
  o = vec4(e * attenue, 0.);
}`;

  const VS_GRAINS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uAmpX, uPhase, uVoir;
uniform vec4 uTube;
${DONNEES}
out vec4 vC;
float h(float n){ return fract(sin(n * 91.345 + 4.17) * 47453.5453); }
void main(){
  float id = float(gl_VertexID);
  float s = fract(id * .6180339887), v = h(id) * 2. - 1.;
  vec4 g = ligne(1, s);
  int i = int(s * 255.); vec4 a = texelFetch(uD, ivec2(i, 2), 0), b = texelFetch(uD, ivec2(min(i + 1, 255), 2), 0);
  vec2 dp = mix(a.rg, b.rg, fract(s * 255.));
  float c = cos(uPhase), sn = sin(uPhase);
  float xi = (dp.x * c - dp.y * sn) * uAmpX;
  float inst = g.g * c - g.b * sn;
  float x = mix(uTube.x, uTube.y, s) + xi + (h(id + 7.) - .5) * 3.;
  x = clamp(x, uTube.x + 2., uTube.y - 2.);
  float y = uTube.z + uTube.w * (.08 + v * .64);
  gl_Position = vec4(x / uRes.x * 2. - 1., 1. - y / uRes.y * 2., 0., 1.);
  gl_PointSize = (1.3 + 1.7 * h(id + 3.)) * clamp(uTube.w / 28., .55, 1.) * uDpr;
  vec3 col = vec3(.42, .46, .56) + max(inst, 0.) * vec3(1.1, .45, .05) + max(-inst, 0.) * vec3(.0, .3, .9);
  vC = vec4(col * uVoir * (.25 + .55 * h(id + 11.)), 1.);
}`;
  const FS_GRAINS = `#version 300 es
precision highp float; in vec4 vC; out vec4 o;
void main(){ vec2 d = gl_PointCoord - .5; float a = smoothstep(.5, .15, length(d)); o = vec4(vC.rgb * a, 0.); }`;

  // en salle : tonalité et halo, puis une transparence qui suit ce qui est posé (l'appareil) et ce qui brille (le feu)
  const FS_SALLE = `#version 300 es
precision highp float;
uniform sampler2D uS, uB; uniform float uHalo; in vec2 vUv; out vec4 o;
${window.TIRAGE ? window.TIRAGE.GLSL.epaule : ''}
void main(){
  vec4 s = texture(uS, vUv);
  // la lueur s'éteint avant les bords : aucun cadre ne doit se voir dans la salle
  float bord = smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x) * smoothstep(0., .14, vUv.y) * smoothstep(1., .86, vUv.y);
  vec3 c = s.rgb + texture(uB, vUv).rgb * uHalo * bord;
  vec3 d = pow(max(epaule(c * 1.05, .6, .35), vec3(0.)), vec3(1. / 2.2));
  float eclat = max(d.r, max(d.g, d.b));
  d *= mix(smoothstep(.02, .24, eclat), 1., s.a);                  // la brume la plus faible disparaît : pas de cadre
  float a = clamp(max(s.a, max(d.r, max(d.g, d.b)) * .96), 0., 1.);
  o = vec4(min(d, vec3(a)), a);
}`;

  const N = 256, MAX_FLAMMES = 96;
  // bruit lisse à deux dimensions (la vie propre du feu)
  const alea = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  function ondule(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (alea(i, j) * (1 - a) + alea(i + 1, j) * a) * (1 - b) + (alea(i, j + 1) * (1 - a) + alea(i + 1, j + 1) * a) * b;
  }

  const lesProgrammes = (C) => ({
    decor: C.programme(null, FS_DECOR, 'cy-flammes décor'),
    flamme: C.programme(VS_FLAMME, FS_FLAMME, 'cy-flammes feu'),
    grains: C.programme(VS_GRAINS, FS_GRAINS, 'cy-flammes gaz'),
    salle: C.programme(null, FS_SALLE, 'cy-flammes salle'),
  });
  function creer(hote, ctx) {
    const noyau = ctx.noyau;
    const canvas = ctx.toile || document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    const etiquette = document.createElement('div');
    etiquette.style.cssText = 'position:absolute;left:0;top:0;transform:translate(-50%,-100%);padding:5px 11px;border-radius:14px;background:rgba(10,9,12,.78);border:1px solid rgba(233,185,106,.35);color:#f2e6cf;font:500 13px/1.3 system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .35s';
    hote.append(canvas, etiquette);

    const S = { L: 1.8, bout: 'ferme', gaz: 'propane', debit: 'doux', style: 'ambre', onde: false };
    const c = () => GAZ[S.gaz].c;

    // champ et flammes (état lissé)
    const re = new Float32Array(N), im = new Float32Array(N), dre = new Float32Array(N), dim = new Float32Array(N);
    const carre = new Float32Array(N), eff = new Float32Array(N);                 // pression efficace lissée (en P_REF)
    const Pr = new Float32Array(N), Pi = new Float32Array(N), Dr = new Float32Array(N), Di = new Float32Array(N);   // dominante, lissée
    const lean = new Float32Array(MAX_FLAMMES), vit = new Float32Array(MAX_FLAMMES), hf = new Float32Array(MAX_FLAMMES);
    const donnees = new Float32Array(N * 3 * 4);
    const noeuds = new Float32Array(24); let nNoeuds = 0;
    let onde = 0, tempsFeu = 0, balayage = null, horlogeEtiq = 0, note = noyau.pour(PLAGE);

    // géométrie (px CSS)
    const G = { l: 300, h: 300, x0: 0, x1: 0, pxm: 1, pxmUsuel: 1, yc: 0, r: 16, yt: 0, Hm: 200, pas: 9, trou0: 0, n: 0, haut: 0, bas: 0 };
    let marges = ctx.marges || { haut: 0, bas: 0, gauche: 0, droite: 0 };

    const C = window.VGL.creer(canvas, { alpha: true, antialias: false, nom: 'flammes', restaure: () => monter() });
    if (!C) {
      hote.textContent = 'Cet appareil ne sait pas dessiner les flammes (WebGL 2 absent).';
      return { taille() {}, image() {}, reglages: () => [], regler() {}, prereglages: () => [], appliquer() {}, etat: () => ({ v: 1 }), restaurer() {}, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() {} };
    }
    const gl = C.gl;
    let P = null, D = null, TL = null, TB = null, T = null, scene = null;
    const images = {};
    function textureImage(nom, secours) {
      const boite = { t: C.texture(1, 1, { donnees: new Uint8Array(secours), format: 'rgba8' }) };
      const src = CY.images[nom];
      if (!src) return boite;
      const poser = (im0) => { if (C.perdu) return; const n = C.texture(0, 0, { source: im0, mip: true }); C.liberer(boite.t); boite.t = n; };
      if (images[nom] && images[nom].complete && images[nom].naturalWidth) poser(images[nom]);
      else { const i = (images[nom] = images[nom] || new Image()); i.addEventListener('load', () => poser(i), { once: true }); if (!i.src) i.src = src; }
      return boite;
    }
    function monter() {
      P = lesProgrammes(C);
      D = C.texture(N, 3, { format: 'rgba32f', filtre: 'proche' });
      TL = textureImage('laiton', [172, 140, 76, 255]);
      TB = textureImage('noyer', [88, 38, 14, 255]);
      T = window.TIRAGE.creer(C, { niveaux: 6 });
      scene = null;
      dimensionner();
    }
    function dimensionner() {
      if (!canvas.width || !canvas.height) return;
      T.taille(canvas.width, canvas.height);
      if (scene) C.liberer(scene);
      scene = T.scene();
    }

    function disposer() {
      const { l, h } = G;
      const salle = !!ctx.detoure;
      const haut = salle ? 0 : marges.haut || 0, bas = salle ? h : h - (marges.bas || 0), g = salle ? 0 : marges.gauche || 0, d = salle ? l : l - (marges.droite || 0);
      const r = salle ? borne(Math.min(l * 0.036, h * 0.085), 9, 34) : borne(Math.min(l, h) * 0.054, 16, 44);
      const debord = salle ? 6 : h > l ? 5 : Math.max(12, l * 0.04);
      const xl = g + debord + r * 1.62, x1max = d - debord - r * 1.8;
      // le tube ordinaire va d'un bord à l'autre ; plus long, la vue recule ; plus court, il raccourcit
      G.pxm = Math.max(40, (x1max - xl) / Math.max(L_USUEL, S.L));
      G.pxmUsuel = Math.max(40, (x1max - xl) / L_USUEL);
      const x0 = xl + Math.max(0, x1max - xl - S.L * G.pxm) * 0.5;
      G.r = r; G.x0 = x0; G.x1 = x0 + S.L * G.pxm;
      const zone = bas - haut;
      let yc = haut + zone * (h > l ? 0.72 : 0.76);
      yc = Math.min(yc, bas - r * 2.6);
      if (salle) yc = h - r * 3.2;                          // posé tout en bas : la table de la salle commence là
      G.yc = yc; G.yt = yc + r * 1.75;
      G.Hm = salle ? Math.max(30, (yc - r) * 0.86) : borne((yc - r - haut) * 0.84, 40, Math.max(120, Math.min(h * 0.5, l * 0.9)));
      G.pas = Math.max(ctx.compact ? 5.5 : 7.6, 0.025 * G.pxm);
      const utile = G.x1 - G.x0 - r * 1.1;
      G.n = Math.min(MAX_FLAMMES, Math.max(3, Math.floor(utile / G.pas) + 1));
      G.pas = utile / (G.n - 1);
      G.trou0 = G.x0 + r * 0.55;
      const h0 = G.yt + Math.max(16, r * 1.1);
      G.haut = h0;
      G.bas = Math.min(h0 + Math.max(60, h * 0.13), (ctx.compact ? h : bas) - 6);
      if (G.bas - G.haut < 34) { G.bas = h - 8; G.haut = Math.min(h0, G.bas - 40); }
    }

    function calculer(dt) {
      note = noyau.pour(PLAGE);
      const comps = note.composantes, B = S.bout, cc = c();
      carre.fill(0);
      let dom = null;
      // la dominante en dernier, pour que ses tampons restent en place
      for (let j = comps.length - 1; j >= 0; j--) {
        const q = comps[j];
        champ(q.freq, S.L, B, cc, N, re, im, j === 0 ? dre : null, j === 0 ? dim : null);
        const a = q.amplitude / P_REF;
        for (let i = 0; i < N; i++) carre[i] += a * a * (re[i] * re[i] + im[i] * im[i]);
        if (j === 0) dom = { a, k: (TAU * q.freq) / cc };
      }
      const km = 1 - Math.exp(-dt / 0.14), kd = 1 - Math.exp(-dt / 0.32), kc = 1 - Math.exp(-dt / 0.12);
      for (let i = 0; i < N; i++) {
        const v = Math.sqrt(carre[i]);
        eff[i] += (v - eff[i]) * (v > eff[i] ? km : kd);
        const a = dom ? dom.a : 0, ks = dom ? a / dom.k : 0;
        Pr[i] += ((dom ? re[i] * a : 0) - Pr[i]) * kc; Pi[i] += ((dom ? im[i] * a : 0) - Pi[i]) * kc;
        Dr[i] += ((dom ? dre[i] * ks : 0) - Dr[i]) * kc; Di[i] += ((dom ? dim[i] * ks : 0) - Di[i]) * kc;
      }
    }
    const lire = (tab, s) => { const x = borne(s, 0, 1) * (N - 1), i = x | 0, j = Math.min(N - 1, i + 1); return tab[i] + (tab[j] - tab[i]) * (x - i); };

    function remplir(dt) {
      let max = 1e-4;
      for (let i = 0; i < N; i++) if (eff[i] > max) max = eff[i];
      // nœuds : creux nets de la pression efficace
      nNoeuds = 0;
      if (max > 0.04) for (let i = 2; i < N - 2 && nNoeuds < 24; i++) {
        if (eff[i] < eff[i - 1] && eff[i] <= eff[i + 1] && eff[i] < max * 0.4) noeuds[nNoeuds++] = i / (N - 1);
      }
      const norme = Math.max(max, 0.3);
      const L = G.x1 - G.x0;
      for (let i = 0; i < G.n; i++) {
        const x = G.trou0 + i * G.pas;
        const p = lire(eff, (x - G.x0) / L);
        const graine = ((i * 0.61803) % 1) * 9;
        // chaque langue a sa hauteur à elle, qui respire ; sans rapport avec le son
        const vie = 0.3 * (ondule(i * 0.47, tempsFeu * 1.7) - 0.5) + 0.22 * (ondule(i * 1.31 + 9, tempsFeu * 4.1) - 0.5);
        const cible = G.Hm * hauteurDe(p, S.debit) * (0.97 + 0.06 * ((i * 0.7548) % 1) + vie);
        hf[i] += (cible - hf[i]) * (1 - Math.exp(-dt / 0.06));
        // le vent du doigt : un ressort amorti
        for (let q = 0, nq = Math.max(1, Math.ceil(dt / 0.05)), h = dt / nq; q < nq; q++) {   // image lente : petits pas, sinon le ressort s'emballe
          vit[i] += (-38 * lean[i] - 6.5 * vit[i]) * h;
          lean[i] = borne(lean[i] + vit[i] * h, -0.9, 0.9);
        }
        donnees[i * 4] = x; donnees[i * 4 + 1] = hf[i]; donnees[i * 4 + 2] = lean[i]; donnees[i * 4 + 3] = graine;
      }
      for (let i = G.n; i < MAX_FLAMMES; i++) hf[i] = 0;
      for (let i = 0; i < N; i++) {
        const k = (N + i) * 4;
        donnees[k] = eff[i] / norme; donnees[k + 1] = Pr[i] / norme; donnees[k + 2] = Pi[i] / norme; donnees[k + 3] = 0;
      }
      // lumière que la rangée jette, colonne par colonne d'écran : douce (mur, table) et vive (reflets du laiton)
      let dmax = 1e-6;
      for (let i = 0; i < N; i++) dmax = Math.max(dmax, Math.hypot(Dr[i], Di[i]));
      const sd = Math.max(34, G.l * 0.07), sv = Math.max(5, G.pas * 0.8);
      for (let j = 0; j < N; j++) {
        const X = (j / (N - 1)) * G.l;
        let doux = 0, vif = 0;
        for (let i = 0; i < G.n; i++) {
          const dx = X - donnees[i * 4], e = 0.25 + (hf[i] / G.Hm) * 1.35;
          const a = dx / sd; if (a > -3 && a < 3) doux += e * Math.exp(-a * a);
          const b = dx / sv; if (b > -3 && b < 3) vif += e * Math.exp(-b * b);
        }
        const k = (2 * N + j) * 4;
        donnees[k] = Dr[j] / Math.max(dmax, 0.5); donnees[k + 1] = Di[j] / Math.max(dmax, 0.5);
        donnees[k + 2] = (doux * G.pas) / (sd * 1.772); donnees[k + 3] = (vif * G.pas) / (sv * 1.772);
      }
      C.envoyer(D, donnees);
    }

    function dessiner(t) {
      if (C.perdu || !scene) return;
      const st = STYLES[S.style], dpr = canvas.width / G.l;
      const base = {
        uRes: [G.l, canvas.height / dpr], uT: tempsFeu, uDpr: dpr,
        uTube: [G.x0, G.x1, G.yc, G.r], uTable: [G.yt, G.Hm, G.pas, G.trou0],
      };
      C.passe(P.decor, scene, Object.assign({
        uD: D, uCourbe: [G.haut, G.bas, onde, note.phaseVue], uLum: st.lum,
        uBout: S.bout === 'ferme' ? 0 : S.bout === 'ouvert' ? 1 : 2, uTrous: G.n, uNoeuds: noeuds, uNoeudsN: nNoeuds, uDetoure: ctx.detoure ? 1 : 0,
        uLaiton: TL.t, uBois: TB.t,
      }, base));
      C.versCible(scene);
      C.melange('add');
      gl.bindVertexArray(null);
      let cime = 0; for (let i = 0; i < G.n; i++) if (hf[i] > cime) cime = hf[i];
      // 1,08 : la pointe la plus haute ; 47 px : le cône bleu ; 4 px de marge
      const feu = Object.assign({ uD: D, uTrous: G.n, uBase: st.base, uCorps: st.corps, uCoeur: st.coeur, uBoutF: st.bout, uCime: Math.max(47, cime * 1.08) + 4 }, base);
      for (const miroir of ctx.detoure ? [0] : [1, 0]) {
        C.utiliser(P.flamme, Object.assign({ uMiroir: miroir }, feu));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (onde > 0.01) {
        const lambda = (c() / Math.max(20, note.freq)) * G.pxm;
        C.utiliser(P.grains, Object.assign({ uD: D, uAmpX: Math.min(16, lambda * 0.11) * borne(note.amplitude * 1.5, 0, 1), uPhase: note.phaseVue, uVoir: onde }, base));
        const nb = Math.round(borne((G.x1 - G.x0) * G.r * 0.13, 300, ctx.qualite.niveau === 'eco' || ctx.compact ? 900 : 2200));   // selon la surface de la coupe
        gl.drawArrays(gl.POINTS, 0, nb);
      }
      C.melange(null);
      if (ctx.detoure) {
        const halo = T.halo(scene, { seuil: [0.7, 0.5] });
        C.passe(P.salle, null, { uS: scene, uB: halo, uHalo: 0.5 / 6 }, { effacer: [0, 0, 0, 0] });
      } else T.composer(scene, null, { courbe: 'epaule', genou: 0.6, blanc: 0.35, expo: 1.05, halo: ctx.qualite.niveau === 'eco' ? 0.45 : 0.55, seuil: [0.7, 0.5], vignette: 0.55, grain: 1.6 / 255, t });
    }

    // ───── gestes ─────
    const doigts = new Map();
    const dire = (txt, x, y, duree = 1.6) => {
      etiquette.textContent = txt;
      etiquette.style.left = borne(x, 110, G.l - 110) + 'px'; etiquette.style.top = Math.max(34, y - 14) + 'px';
      etiquette.style.opacity = '1'; horlogeEtiq = duree;
    };
    const metres = (v) => v.toFixed(2).replace('.', ',') + ' m';
    const xy = (e) => { const b = hote.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    function down(e) {
      const q = xy(e);
      const prise = Math.abs(q.x - (G.x1 + G.r * 0.9)) < Math.max(34, G.r * 2) && Math.abs(q.y - G.yc) < Math.max(36, G.r * 2.2);
      doigts.set(e.pointerId, { x: q.x, y: q.y, bout: prise, xs: q.x, L0: S.L, bouge: 0, t: e.timeStamp });
      try { hote.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      if (prise) dire('Glisse pour allonger : ' + metres(S.L), G.x1, G.yc - G.r, 2);
    }
    function move(e) {
      const d = doigts.get(e.pointerId);
      if (!d) return;
      const q = xy(e), dx = q.x - d.x, dy = q.y - d.y;
      d.bouge += Math.abs(dx) + Math.abs(dy); d.x = q.x; d.y = q.y;
      if (d.bout) {
        const L = borne(d.L0 + (q.x - d.xs) / G.pxmUsuel, L_MIN, L_MAX);
        if (Math.abs(L - S.L) > 0.001) { S.L = L; disposer(); noyau.emettre('resonances', { banc: 'flammes' }); }
        dire(metres(S.L), G.x1, G.yc - G.r);
        return;
      }
      // le souffle du doigt parmi les flammes
      if (q.y < G.yc + G.r && q.y > G.yc - G.Hm - 40) {
        for (let i = 0; i < G.n; i++) {
          const u = (G.trou0 + i * G.pas - q.x) / 40;
          if (u > -2.5 && u < 2.5) vit[i] += borne(dx, -30, 30) * 0.11 * Math.exp(-u * u);
        }
      }
    }
    function up(e) {
      const d = doigts.get(e.pointerId);
      if (!d) return;
      doigts.delete(e.pointerId);
      if (e.type === 'pointercancel' || d.bout || d.bouge > 10 || e.timeStamp - d.t > 500) return;
      if (d.x > G.x0 && d.x < G.x1 && d.y < G.yc + G.r * 2 && d.y > G.yc - G.Hm) {
        const s = (d.x - G.x0) / (G.x1 - G.x0), p = lire(eff, s);
        let max = 1e-4; for (let i = 0; i < N; i++) max = Math.max(max, eff[i]);
        const mot = max < 0.02 ? 'Silence : la veilleuse' : p > max * 0.8 ? 'Ventre : la pression bat fort' : p < max * 0.35 ? 'Nœud : la pression reste calme' : 'Entre nœud et ventre';
        dire(mot + ' · ' + metres(s * S.L), d.x, d.y, 2.2);
      }
    }
    hote.addEventListener('pointerdown', down); hote.addEventListener('pointermove', move);
    hote.addEventListener('pointerup', up); hote.addEventListener('pointercancel', up);

    function viser(n) {
      const r = resonancesDe(S.L, S.bout, c()).find((q) => q.n === n);
      if (r) noyau.regler({ freq: r.freq, active: true });
      return r;
    }
    const PRE = [
      { id: 'collines', nom: 'Les collines', phrase: 'Cinq demi-vagues tiennent dans le tube.', regle: { L: 1.8, bout: 'ferme', gaz: 'propane', debit: 'doux', style: 'ambre', onde: false }, n: 5 },
      { id: 'grande', nom: 'La grande vague', phrase: 'Une note grave, deux larges bosses.', regle: { L: 1.8, bout: 'ferme', gaz: 'propane', debit: 'doux', style: 'ambre', onde: false }, n: 2 },
      { id: 'dentelle', nom: 'La dentelle', phrase: 'Aiguë : les bosses se serrent.', regle: { L: 2.2, bout: 'ferme', gaz: 'propane', debit: 'doux', style: 'ambre', onde: false }, n: 12 },
      { id: 'nu', nom: 'L’onde à nu', phrase: 'La coupe montre le gaz aller et venir.', regle: { L: 1.8, bout: 'ferme', gaz: 'propane', debit: 'doux', style: 'azur', onde: true }, n: 4 },
      { id: 'ouvert', nom: 'Le bout ouvert', phrase: 'Les résonances changent de place.', regle: { L: 1.8, bout: 'ouvert', gaz: 'propane', debit: 'doux', style: 'emeraude', onde: false }, n: 5 },
      { id: 'sansecho', nom: 'Sans écho', phrase: 'Le feutre avale l’onde : plus de bosses.', regle: { L: 1.8, bout: 'feutre', gaz: 'propane', debit: 'doux', style: 'opale', onde: false }, f: 358 },
      { id: 'envers', nom: 'À l’envers', phrase: 'Débit fort : les ventres baissent.', regle: { L: 1.8, bout: 'ferme', gaz: 'propane', debit: 'fort', style: 'ambre', onde: false }, n: 4 },
    ];

    monter();

    const instance = {
      plage: PLAGE,
      salle: true,                                     // sait se dessiner détouré (ctx.detoure)
      // l'emprise sur la table, et le feu pour la lumière de la salle
      emprise() {
        const g = G.x0 - G.r * 1.5, d = G.x1 + G.r * 1.6;
        return [{ forme: 'poly', points: [[g, G.yt - G.r * 0.3], [d, G.yt - G.r * 0.3], [d, G.yt + G.r * 0.2], [g, G.yt + G.r * 0.2]] }];
      },
      lueur() {
        let s = 0; for (let i = 0; i < G.n; i++) s += hf[i];
        return { x: (G.x0 + G.x1) / 2, y: G.yc - G.r, couleur: STYLES[S.style].lum, force: borne(G.n ? s / G.n / Math.max(1, G.Hm) : 0, 0, 1) };
      },
      // la planche : les flammes, le tube et un peu de son reflet
      cadre() {
        const y = Math.max(0, G.yc - G.Hm * 1.2 - 16), bas = Math.min(G.h, G.yt + Math.max(G.r * 4, onde > 0.5 ? G.bas - G.yt + 12 : 0));
        return { x: 0, y, l: G.l, h: bas - y };
      },
      // l'appui long ramasse l'empreinte, sauf sur le bouton qu'on tire
      ramassable(x, y) { return !(Math.abs(x - (G.x1 + G.r * 0.9)) < Math.max(34, G.r * 2) && Math.abs(y - G.yc) < Math.max(36, G.r * 2.2)); },
      taille(l, h, dpr) {
        G.l = Math.max(1, l); G.h = Math.max(1, h);
        marges = ctx.marges || marges;
        const k = Math.min(dpr, Math.sqrt((ctx.compact ? 6e5 : 2.4e6) / (G.l * G.h)));
        const W = Math.round(G.l * k), H = Math.round(G.h * k);
        if (canvas.width !== W || canvas.height !== H || !scene) { canvas.width = W; canvas.height = H; dimensionner(); }
        disposer();
      },
      image(t, dt) {
        if (balayage) {
          if (Math.abs(noyau.molette.freq - balayage.f) > balayage.f * 0.004) { balayage = null; noyau.emettre('reglages', { banc: 'flammes' }); }
          else { balayage.t += dt; balayage.f = PLAGE.min * Math.pow(PLAGE.max / PLAGE.min, (balayage.t / 70) % 1); noyau.regler({ freq: balayage.f, active: true }); }
        }
        tempsFeu += dt * (ctx.reduit ? 0.35 : 1);
        onde += ((S.onde ? 1 : 0) - onde) * (1 - Math.exp(-dt / 0.25));
        if (horlogeEtiq > 0) { horlogeEtiq -= dt; if (horlogeEtiq <= 0) etiquette.style.opacity = '0'; }
        calculer(dt); remplir(dt); dessiner(t);
      },
      noteInitiale: () => (5 * c()) / (2 * S.L),
      resonances: () => resonancesDe(S.L, S.bout, c()),
      reponse: (f) => reponseDe(f, S.L, S.bout, c()),
      mesures() {
        const f = note.freq, r = resonancesDe(S.L, S.bout, c()).find((q) => Math.abs(q.freq - f) < Math.max(3, f * 0.012));
        return [
          { nom: r ? 'résonance' : 'hors résonance', valeur: r ? r.nom : '·', unite: '' },
          { nom: 'longueur d’onde', valeur: (c() / f).toFixed(2).replace('.', ','), unite: 'm' },
          { nom: 'nœuds', valeur: String(nNoeuds), unite: '' },
        ];
      },
      reglages() {
        return [
          { cle: 'onde', nom: 'Voir l’onde', type: 'bascule', valeur: S.onde, acces: 'direct' },
          { cle: 'bout', nom: 'Bout du tube', type: 'choix', valeur: S.bout, options: [{ id: 'ferme', nom: 'Fermé' }, { id: 'ouvert', nom: 'Ouvert' }, { id: 'feutre', nom: 'Feutré' }], groupe: 'Le tube' },
          { cle: 'L', nom: 'Longueur', type: 'curseur', min: L_MIN, max: L_MAX, pas: 0.01, valeur: +S.L.toFixed(2), unite: 'm', groupe: 'Le tube' },
          { cle: 'gaz', nom: 'Gaz (le son y va plus ou moins vite)', type: 'choix', valeur: S.gaz, options: Object.keys(GAZ).map((id) => ({ id, nom: GAZ[id].nom })), groupe: 'Le tube' },
          { cle: 'debit', nom: 'Débit', type: 'choix', valeur: S.debit, options: [{ id: 'doux', nom: 'Doux' }, { id: 'fort', nom: 'Fort : l’effet s’inverse' }], groupe: 'Les flammes' },
          { cle: 'style', nom: 'Couleur du feu', type: 'choix', valeur: S.style, options: Object.keys(STYLES).map((id) => ({ id, nom: STYLES[id].nom })), groupe: 'Les flammes' },
          { cle: 'balayer', nom: balayage ? 'Arrêter le balayage' : 'Balayer les notes', type: 'action', groupe: 'Explorer' },
        ];
      },
      regler(cle, v) {
        if (cle === 'balayer') {
          balayage = balayage ? null : { t: 0, f: PLAGE.min };
          if (balayage) noyau.regler({ freq: PLAGE.min, active: true });
          noyau.emettre('reglages', { banc: 'flammes' });
          return;
        }
        if (cle === 'L') S.L = borne(+v, L_MIN, L_MAX);
        else if (cle === 'bout' && BOUTS[v]) S.bout = v;
        else if (cle === 'gaz' && GAZ[v]) S.gaz = v;
        else if (cle === 'debit') S.debit = v === 'fort' ? 'fort' : 'doux';
        else if (cle === 'style' && STYLES[v]) S.style = v;
        else if (cle === 'onde') S.onde = !!v;
        else return;
        disposer();
        if (cle === 'L' || cle === 'bout' || cle === 'gaz') noyau.emettre('resonances', { banc: 'flammes' });
      },
      prereglages: () => PRE.map((p) => ({ id: p.id, nom: p.nom, phrase: p.phrase })),
      appliquer(id) {
        const p = PRE.find((q) => q.id === id);
        if (!p) return;
        balayage = null;
        Object.assign(S, p.regle);
        disposer();
        if (p.n) viser(p.n); else noyau.regler({ freq: p.f, active: true });
        noyau.emettre('resonances', { banc: 'flammes' });
        noyau.emettre('reglages', { banc: 'flammes' });
      },
      etat: () => ({ v: 1, L: +S.L.toFixed(4), bout: S.bout, gaz: S.gaz, debit: S.debit, style: S.style, onde: S.onde }),
      restaurer(e) {
        if (!e) return;
        for (const k of ['L', 'bout', 'gaz', 'debit', 'style', 'onde']) if (e[k] !== undefined) this.regler(k, e[k]);
        noyau.emettre('reglages', { banc: 'flammes' });
      },
      actif(oui) { if (!oui) { doigts.clear(); etiquette.style.opacity = '0'; balayage = null; } },
      photo(largeur) {
        const avant = [canvas.width, canvas.height];
        const max = Math.min(C.caps.maxTexture || 4096, 4096);
        const k = Math.min((largeur || 2400) / G.l, max / Math.max(G.l, G.h));
        canvas.width = Math.round(G.l * k); canvas.height = Math.round(G.h * k); dimensionner();
        dessiner(0);
        const copie = document.createElement('canvas'); copie.width = canvas.width; copie.height = canvas.height;
        copie.getContext('2d').drawImage(canvas, 0, 0);
        canvas.width = avant[0]; canvas.height = avant[1]; dimensionner(); dessiner(0);
        return Promise.resolve(copie);
      },
      detruire() {
        hote.removeEventListener('pointerdown', down); hote.removeEventListener('pointermove', move);
        hote.removeEventListener('pointerup', up); hote.removeEventListener('pointercancel', up);
        try { T.liberer(); C.toutLiberer(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { /* */ }
        canvas.remove(); etiquette.remove();
      },
      // essais : grandeurs du modèle
      sonde: () => ({ geom: Object.assign({}, G), freq: note.freq, octaves: note.octaves, hauteurs: Array.from(hf.slice(0, G.n)), pression: Array.from(eff), noeuds: Array.from(noeuds.slice(0, nNoeuds)) }),
    };
    return instance;
  }

  CY.bancs.flammes = { id: 'flammes', nom: 'Les flammes', phrase: 'Le feu dessine la vague cachée.', creer, profondeur: true, programmes(C) { lesProgrammes(C); }, modele: { champ, reponseDe, resonancesDe, hauteurDe, GAZ, BOUTS, PLAGE } };
})();
