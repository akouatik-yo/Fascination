/* Les Îles de la casserole · nuanceurs du relief et de la mer (voir il-rendu.js).
   Relief : roche volcanique, cendres, strates des falaises, sable, récif, forêt, lave. Mer : houle (trains d'ondes dont les plus fins
   deviennent rugosité avec la distance, d'après la mer de Nimbus), reflet plan du paysage, fond vu par transparence, écume. */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {}), G = (R.G = R.G || {});

  /* la canopée vue du ciel, sans répétition visible : deux tirages décalés, choisis par un bruit lent (principe d'Inigo Quilez, 2015, réécrit) */
  G.canopee = `
vec4 canTir(vec2 u, float lod){ return TIRER; }
vec4 canopee(vec2 p, float lod){ vec2 u = p / 104.; float k = textureLod(uBruit, p / 1150., 0.).a * 9., i = floor(k), f = fract(k); vec4 a = canTir(u + sin(vec2(3., 7.) * i), lod), b = canTir(u + sin(vec2(3., 7.) * (i + 1.)), lod); return mix(a, b, smoothstep(.2, .8, f + .5 * (b.a - a.a) * f)); }
`;

  /* maille d'un carreau : position 0..1 et jupe ; un carreau par instance */
  R.VS_SOL = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aI;   // x, z du coin, taille, finesse (m par maille)
uniform mat4 uVP; uniform float uMiroir; uniform sampler2D uTexB, uKS; out vec3 vP; out float vFin;
uniform sampler2D uBruit; uniform vec4 uDom;
` + G.relief + `
void main(){ vec2 p = aI.xy + aP.xy * aI.z; float h;
  if (aI.w > uGrille.z * .75){ vec2 u = (p - uDom.xy) / uGrille.z - .5; h = hCase(ivec2(floor(u + .5))); } else h = hLisse(p);
  vec2 q = (p - uDom.xy) * uDom.zw; float d = h - uMer;
  if (aI.w < uGrille.z * .75){
    vec4 s = texture(uKS, q); float f = s.r; vec4 kn = texture(uKN, q);
    float lod = max(0., log2(aI.w / .21));
    float hc = canopee(p, lod + 1.3).a;
    h += rampe0(f) * (hc * 11. * (1. - .7 * smoothstep(.6, 1.3, length(kn.xy))) + 1.);
    float ro = (1. - f) * (1. - s.g) * smoothstep(-6., 2., d); h += ro * ((textureLod(uBruit, p / 171., lod - 1.).r - .5) * 5. + (textureLod(uBruit, mat2(.8, .6, -.6, .8) * p / 67., lod).a - .5) * 2.2) * (.35 + .65 * smoothstep(.1, .6, length(kn.xy)) );
  }
  h = (h - uMer) * uExag + uMer - aP.z * (aI.w * 2. + 6.) ; vFin = aI.w;
  vP = vec3(p.x, h, p.y); vec3 w = vP; if (uMiroir > .5) w.y = 2. * uMer - w.y; gl_Position = uVP * vec4(w, 1.); }`
    .replace('void main(){', 'float rampe0(float x){ return smoothstep(.12, .75, x); }\n' + G.canopee.replace('TIRER', 'textureLod(uTexB, u, lod)') + '\nvoid main(){');

  /* ce qu'est le sol en un point : couleur, normale, rugosité, lumière propre */
  G.matiere = `
uniform sampler2D uKS, uTexB; uniform float uTexOK;   // forêt, sable meuble, récif, jeunesse ; textures photographiques
` + G.canopee.replace('TIRER', 'texture(uTexB, u, lod)') + `
// finesse lue d'après l'empreinte du pixel au sol (m) : sûr dans les branches, et bien moins cher que le filtrage anisotrope
#define FINE(t) log2(max(pied, .002) * 800. / (t))
#define NB(p, t) textureLod(uBruit, (p) / t, FINE(t))
// une image lue sans que sa répétition se voie : deux tirages décalés, choisis par un bruit lent ; un seul là où il suffit
vec4 libre(sampler2D s, vec2 p, float t, float pied){ vec2 u = p / t; float k = textureLod(uBruit, u * .083, 0.).a * 11., i = floor(k), w = smoothstep(.3, .7, k - i), l = FINE(t); vec4 a = w < 1. ? textureLod(s, u + sin(vec2(3., 7.) * i), l) : vec4(0.), b = w > 0. ? textureLod(s, u + sin(vec2(3., 7.) * (i + 1.)), l) : vec4(0.); return a * (1. - w) + b * w; }
struct Sol { vec2 gd; vec3 alb; vec3 n; float rug; vec3 em; float f; float ao; float trans; };
float lic(vec2 p, vec2 d, float pas, float pied){ float s = 0., l = log2(max(pied, .002) * 800. / 137.); for (int i = -2; i <= 2; i++) s += textureLod(uBruit, (p + d * float(i) * pas) / 137., l).a; return s * .2; }
vec4 canopee2(vec2 p, float pied, out vec2 dec){ float k = textureLod(uBruit, p / 1150., 0.).a * 9., i = floor(k), w = smoothstep(.3, .7, k - i), l = log2(max(pied, .002) * 800. / 104.); vec2 u = p / 104., A = sin(vec2(3., 7.) * i), B = sin(vec2(3., 7.) * (i + 1.)); dec = w > .5 ? B : A; vec4 a = w < 1. ? textureLod(uTexB, u + A, l) : vec4(0.), b = w > 0. ? textureLod(uTexB, u + B, l) : vec4(0.); return a * (1. - w) + b * w; }
vec3 lit(vec3 c){ return c * c * (c * .3 + .7); }
// ce qui ne bouge pas : roche, cendre, sable, corail, herbe, forêt. Cuit une fois par terrain dans deux images, relues au loin
Sol socle(vec3 P, vec4 kn, float pied){ const bool eau = false;
  Sol o; vec2 uv = domUV(P.xz); vec4 S = texture(uKS, uv), V = texture(uKV, uv);
  vec2 g = kn.xy * uExag; float pente = length(g), alt = P.y - uMer; vec2 dir = pente > 1e-3 ? g / pente : vec2(0., 1.);
  float fin = 1. - rampe(3., 22., pied), tres = 1. - rampe(.6, 5., pied);
  vec4 b1 = NB(P.xz, 733.), b2 = libre(uBruit, mat2(.8, .6, -.6, .8) * P.xz, 211., pied), b3 = pied < 14. ? libre(uBruit, P.xz, 53., pied) : vec4(.5), b4 = pied < 4. ? NB(P.xz, 13.) : vec4(.5);
  float jeune = S.a, meuble = S.g, recif = S.b; vec3 c = vec3(.05); float rug = .82, ox = 0., pl = 0.; vec2 gd = vec2(0.); float f = S.r * (alt > .6 ? 1. : 0.), fo = smoothstep(.12, .75, f);
  if (fo < .985 || pente > 1.2){
  // la roche : basalte sombre, oxydes rouges et ocres là où le gaz est passé, strates des coulées dans les falaises
  vec3 roche = mix(vec3(.020, .021, .024), vec3(.052, .048, .046), b1.r * .5 + b2.a * .5);
  vec3 vieille = mix(vec3(.075, .052, .038), vec3(.155, .118, .088), b2.r); vieille = mix(vieille, vec3(.17, .072, .040), rampe(.45, .8, b1.a) * .55);
  float strates = rampe(.55, 1.2, pente), st = strates > 0. ? textureLod(uBruit, vec2(P.y / 34. + b1.r * .55, dot(P.xz, vec2(-dir.y, dir.x)) / 900.), FINE(34.)).a : .5; vieille *= mix(1., .45 + 1.15 * st, strates);
  roche = mix(vieille, roche, jeune);
  ox = jeune * rampe(.5, .85, b1.a + .25 * b2.r - .1) * meuble; roche = mix(roche, vec3(.115, .045, .026), ox * .55);
  // les cendres : grain fin, ravines dans le sens de la pente
  float rav = meuble * jeune > .02 ? lic(P.xz, dir, 9., pied) : .5; vec3 cendre = mix(vec3(.026, .024, .023), vec3(.062, .054, .048), rav * .7 + b2.r * .3); cendre = mix(cendre, vec3(.10, .052, .034), ox * .5);
  // le sable : noir près des laves, clair quand le corail s'y mêle
  float clair = 1. - jeune; vec3 sable = mix(vec3(.035, .034, .036), vec3(.60, .50, .36), clair * rampe(-14., 3., 3. - abs(alt)) ) * (.85 + .3 * b2.a);
  c = roche; gd = (b3.ra - .5) * .85 * fin + (b2.ra - .5) * .55 * (1. - rampe(12., 60., pied)) + (b4.ra - .5) * .5 * tres;
  c = mix(c, cendre, meuble * jeune); gd = mix(gd, dir * 0. + vec2(-dir.y, dir.x) * (rav - .5) * 1.6 * (1. - rampe(8., 40., pied)) * step(.05, pente) + (b4.ra - .5) * .25 * tres, meuble * jeune * .8);
  pl = (1. - jeune) * max(rampe(4.5, 1.2, alt + (b2.r - .5) * 3.) * rampe(.55, .22, pente), meuble * rampe(6., 2., alt)); c = mix(c, sable, pl); gd *= 1. - pl * .7;
  // le corail et les fonds clairs
  if (alt < 1.){ vec2 pw = P.xz + (b1.ra - .5) * 130.; vec4 w2 = NB(mat2(.8, .6, -.6, .8) * pw, 171.), w3 = NB(mat2(.34, -.94, .94, .34) * pw, 47.); vec3 cor = mix(vec3(.30, .25, .15), vec3(.62, .57, .42), rampe(.3, .7, w2.r * .6 + w3.a * .4)); cor = mix(cor, vec3(.15, .115, .085), rampe(.52, .78, w3.r) * .7 * rampe(.35, .65, w2.a)); c = mix(c, cor, recif); c = mix(c, vec3(.62, .56, .41) * (.85 + .3 * w3.a), (1. - recif) * (1. - jeune) * rampe(-60., -4., alt) * .85); }
  if (uTexOK > .5 && jeune > .02 && !eau){ vec3 t1 = pied < 3. ? libre(uTexA, P.xz, 13., pied).rgb : vec3(.46), t2 = libre(uTexA, P.zx + 18., 61., pied).rgb; float co = rampe(.42, .6, b2.r) * (1. - meuble); float ta = mix(t1.r, t1.g, co), tb = mix(t2.r, t2.g, .6); c *= mix(1., (.25 + 1.7 * ta) * (.45 + 1.2 * tb), .9 * mix(1., .4, meuble)); if (pied < .8){ vec2 pt = P.xz / 13.; int q = int(co > .5); float l = FINE(13.); vec2 gt = vec2(textureLod(uTexA, pt + vec2(.006, 0.), l)[q], textureLod(uTexA, pt + vec2(0., .006), l)[q]) - textureLod(uTexA, pt, l)[q]; gd += gt * 2.2 * (1. - rampe(.12, .8, pied)) * (1. - .6 * meuble); } } }
  // l'herbe et les fougères des pentes jeunes ou raides, puis la forêt
  o.trans = 0.; o.ao = 1.;
  float herbe = (1. - jeune) * smoothstep(.02, .3, f + (b2.r - .5) * .25 + .12 * rampe(1.9, .8, pente)) * rampe(2., 7., alt); vec3 vh = mix(vec3(.052, .082, .018), vec3(.115, .118, .036), b1.r * .6 + b3.a * .4);
  c = mix(c, vh, herbe * .92); gd *= 1. - herbe * .4;
  vec3 em = vec3(0.);
  if (fo > .01 && !eau){
    float fc = 1. - rampe(5., 30., pied); float cote = rampe(.55, 1.05, pente); vec2 pc = P.xz; if (cote > .5) pc = abs(dir.x) > abs(dir.y) ? vec2(P.z, P.y * 1.25 + P.x * .3) : vec2(P.x, P.y * 1.25 + P.z * .3); vec2 dc; vec4 cc = canopee2(pc, pied, dc); vec2 gc = vec2(0.); if (fc > .01){ float e = max(.35, pied * .6), l = FINE(104.); vec2 uc = pc / 104. + dc; float h0 = textureLod(uTexB, uc, l).a; gc = clamp((vec2(textureLod(uTexB, uc + vec2(e / 104., 0.), l).a, textureLod(uTexB, uc + vec2(0., e / 104.), l).a) - h0) / e * 11., -2.2, 2.2); }
    vec3 vf = cc.rgb * cc.rgb * (.35 + .65 * cc.rgb); vf = mix(vec3(lum(vf)), vf, .86) * vec3(1.05, .90, .80); float te = b1.r * .55 + b2.a * .45; float t2 = NB(P.zx + (b1.ra - .5) * 90., 143.).r; vf *= mix(vec3(.42, .60, .50), vec3(1.25, 1.05, .66), te); vf = mix(vf, lum(vf) * vec3(1.5, 1.2, .40), rampe(.62, .80, t2) * .40); vf = mix(vf, lum(vf) * vec3(.60, 1.12, .72), rampe(.40, .22, t2) * .45); vf = vf * 1.25 + .003;
    float creux = rampe(.05, .55, cc.a); fo *= 1. - rampe(.15, .5, V.a); float a = fo * mix(1., rampe(.0, .25, cc.a + fo * .35), .7); c = mix(c, vf, a); gd = mix(gd, gc * .85 * fc, a); o.ao = mix(1., mix(.72, .25 + .75 * creux, fc), a); o.trans = a; rug = mix(rug, .62, a); }
  o.alb = c; o.rug = rug; o.em = vec3(0.); o.f = fo; o.gd = gd; return o; }
`;
  /* ce qui bouge : cascades, roche mouillée, lave ; puis la normale */
  G.vif = `
uniform float uLaveOn, uCascOn;
void vif(inout Sol o, vec3 P, vec4 kn, float pied){
  vec2 uv = domUV(P.xz), g = kn.xy * uExag; float pente = length(g), alt = P.y - uMer; vec2 dir = pente > 1e-3 ? g / pente : vec2(0., 1.); vec3 c = o.alb; vec2 gd = o.gd; float rug = o.rug;
  // cascade : l'eau blanche tombe le long de la marche
  if (uCascOn > .5){ float V = texture(uKV, uv).a; if (V > .12){ float u = dot(P.xz, vec2(-dir.y, dir.x)); float n = textureLod(uBruit, vec2(u / 21., (P.y + uTemps * 11.) / 90.), FINE(40.)).a * .6 + textureLod(uBruit, vec2(u / 8., (P.y + uTemps * 15.) / 38.), FINE(20.)).r * .4; float k = rampe(.62, .95, V + (n - .5) * .55); c = mix(c, vec3(.03, .035, .035), rampe(.12, .5, V) * .7); c = mix(c, vec3(.62, .68, .72) * (.55 + .8 * n), k * rampe(.35, .8, pente)); gd *= 1. - k; rug = mix(rug, .3, k); } }
  // le bord de l'eau : roche mouillée, plus sombre et luisante
  if (alt < 5.){ float mouille = rampe(3.4, .3, alt + (NB(mat2(.8, .6, -.6, .8) * P.xz, 211.).r - .5) * 2.) * (1. - o.f); c *= mix(1., .48, mouille); rug = mix(rug, .24, mouille * .75); }
  // la lave et ses fentes : le bord de la coulée se découpe en lobes, son flanc s'arrondit
  if (uLaveOn > .5){ vec4 L = texture(uKL, uv), V = texture(uKV, uv); if (L.x + V.z > .012){ vec4 b2 = libre(uBruit, mat2(.8, .6, -.6, .8) * P.xz, 211., pied), b3 = libre(uBruit, P.xz, 53., pied); vec2 gl = (b3.ra - .5) * 15. + (b2.ra - .5) * 12.; vec2 ul = domUV(P.xz + gl * (1. - rampe(4., 20., pied))); L = texture(uKL, ul); V = texture(uKV, ul); float reste = V.z;
    float hl = L.x; float lv = max(rampe(.22, .55, hl), rampe(.10, .26, reste)); if (lv > .003){ Lave q = lave(P.xz, L, V, pied, reste); vec2 ed = vec2(7., 0.) * uDom.zw; vec2 gb = vec2(texture(uKL, ul + ed.xy).x - hl, texture(uKL, ul + ed.yx * uDom.wz / uDom.zw).x - hl) / 7.; gb *= 2.6 * (1. - rampe(1.5, 3.5, hl));
      c = mix(c, mix(vec3(.013, .013, .016), vec3(.042, .040, .043), b3.a) * q.ton * 1.5, lv); o.em = q.em * lv; gd = mix(gd, q.g + clamp(gb, -1.6, 1.6), lv); rug = mix(rug, q.rug, lv); } } }
  o.alb = c; o.rug = rug; vec3 n = normalize(vec3(-g.x, 1., -g.y)); vec3 t = normalize(cross(vec3(0., 0., 1.), n)), bi = cross(n, t); o.n = normalize(n - t * gd.x - bi * gd.y); }
`;
  /* la cuisson : deux images de la fenêtre où vit l'île (teinte et feuillage ; relief fin, rugosité, creux) */
  R.fsCuire = () => G.tete + G.base + `in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uBruit, uKN, uKV, uTexA; uniform vec4 uDom, uFen; uniform float uExag, uMer, uTexel; vec2 domUV(vec2 p){ return (p - uDom.xy) * uDom.zw; }
` + G.matiere + `
void main(){ vec2 p = uFen.xy + vUv * uFen.zw; vec4 kn = texture(uKN, domUV(p)); Sol s = socle(vec3(p.x, (kn.z - uMer) * uExag + uMer, p.y), kn, uTexel); o0 = vec4(sqrt(clamp(s.alb, 0., 1.)), s.trans); o1 = vec4(clamp(s.gd / 4.4 + .5, 0., 1.), s.rug, s.ao); }`;
  G.cuit = `
uniform sampler2D uCuitA, uCuitB; uniform vec4 uFen;
Sol relire(vec3 P){ vec2 u = (P.xz - uFen.xy) / uFen.zw; vec4 a = texture(uCuitA, u), b = texture(uCuitB, u); Sol o; o.alb = a.rgb * a.rgb; o.trans = a.a; o.f = a.a; o.gd = (b.xy - .5) * 4.4; o.rug = b.z; o.ao = b.a; o.em = vec3(0.); return o; }
`;
  /* le fond vu à travers l'eau : version légère de `matiere` (la mer couvre tout l'écran, elle doit rester bon marché) */
  G.fondMarin = `
struct Fond { vec3 alb, em; };
Fond fondMarin(vec3 P, float pied){ Fond o; vec2 uv = domUV(P.xz); vec4 S = texture(uKS, uv); float alt = P.y - uMer; vec4 b1 = NB(P.xz, 733.); vec2 pw = P.xz + (b1.ra - .5) * 130.; vec4 w2 = NB(mat2(.8, .6, -.6, .8) * pw, 171.), w3 = NB(mat2(.34, -.94, .94, .34) * pw, 47.);
  vec3 roche = mix(vec3(.10, .085, .065), vec3(.028, .028, .030), S.a) * (.6 + .8 * w2.r); vec3 sable = vec3(.62, .56, .41) * (.85 + .3 * w3.a); vec3 c = mix(roche, sable, (1. - S.a) * rampe(-60., -4., alt) * .85);
  vec3 cor = mix(vec3(.30, .25, .15), vec3(.62, .57, .42), rampe(.3, .7, w2.r * .6 + w3.a * .4)); cor = mix(cor, vec3(.15, .115, .085), rampe(.52, .78, w3.r) * .7 * rampe(.35, .65, w2.a)); o.alb = mix(c, cor, S.b); o.em = vec3(0.);
  if (uLaveOn > .5){ vec4 L = texture(uKL, uv), V = texture(uKV, uv); float lv = max(rampe(.22, .55, L.x), rampe(.10, .26, V.z)); if (lv > .003) o.em = lave(P.xz, L, V, pied, V.z).em * lv; } return o; }
`;
  /* sous la surface : l'eau mange le rouge, puis renvoie son bleu ; rais de lumière */
  G.sousEau = `
vec3 immerger(vec3 c, float t, float prof, vec3 d){ vec3 k = mix(vec3(.060, .013, .008), vec3(.0065, .014, .018), uNuit); /* la nuit, seule la lave éclaire : le rouge est gardé (écart voulu, l'eau réelle le verdirait) */ vec3 j = (uSolC * max(uSol.y, .08) / PI + ambiant(vec3(0., 1., 0.))) * exp(min(prof, 0.) * vec3(.09, .025, .014)); float ray = .75 + .5 * texture(uBruit, vec2(atan(d.x, -d.z) * 1.6 + uTemps * .004, d.y * .25)).a * sat(d.y + .6); vec3 b = j * vec3(.010, .085, .125) * (.35 + .9 * sat(.5 + .5 * d.y)) * ray; return c * exp(-k * t) + b * (1. - exp(-k * t * 1.3)); }
`;
  const EN = () => G.tete + G.base + G.ciel + G.brume + G.relief + G.lumiere + G.lave + G.matiere + G.vif + G.sousEau;

  R.fsSol = (loin) => (loin ? G.tete + G.base + G.ciel + G.brume + G.relief + G.lumiere + G.lave + G.matiere + G.vif + G.cuit + G.sousEau : EN()) + `
in vec3 vP; in float vFin; out vec4 o; uniform vec3 uOeil, uAmb; uniform float uPixel, uMiroir, uFeuK, uSousEau; uniform vec4 uCoupe;
void main(){ if (uMiroir > .5 && vP.y < uMer - .3) discard; if (uCoupe.w > .5 && dot(vP.xz, uCoupe.xy) > uCoupe.z) discard;
  vec3 d = vP - uOeil; if (uMiroir > .5) d.y = (2. * uMer - vP.y) - uOeil.y; float t = length(d); d /= t; vec3 dv = d; if (uMiroir > .5) dv.y = -d.y; float pied = t * uPixel / max(.18, abs(d.y) * .6 + .4);
  if (uMiroir < .5 && uSousEau < .5 && uCoupe.w < .5 && vP.y < uMer - 8.){ o = vec4(0., 0., 0., t); return; }   // sous la mer, vu d'au-dessus : la nappe le recouvre et peint son propre fond ; seule la distance sert
  vec2 uv = domUV(vP.xz); vec4 kn = texture(uKN, uv), ko = texture(uKO, uv); ` + (loin ? 'Sol s = relire(vP);' : 'Sol s = socle(vP, kn, pied);') + ` vif(s, vP, kn, pied);
  float nl = dot(s.n, uSol.xyz), ng = dot(normalize(vec3(-kn.x * uExag, 1., -kn.y * uExag)), uSol.xyz); float om = ko.r; float dif = sat(mix(nl, nl * .8 + .2, s.trans * .6)) * om * rampe(-.05, .22, ng + s.trans * .04);
  vec3 h = normalize(uSol.xyz - dv); float a = s.rug * s.rug, nh = sat(dot(s.n, h)), dd = nh * nh * (a * a - 1.) + 1.; float spec = a * a / (PI * dd * dd) * .25 / max(.12, sat(nl) + .1) * (.04 + .96 * pow(1. - sat(dot(h, -dv)), 5.));
  vec3 am = ambiant(s.n) * uAmb, c = s.alb / PI * uSolC * dif + s.alb * am * ko.g * s.ao; c += uSolC * spec * om * sat(nl) * (1. - s.trans * .97);
  c += s.trans * uSolC * om * s.alb * .10 * rampe(-.25, .3, ng) * pow(sat(dot(dv, uSol.xyz)), 3.) * (.4 + s.ao);                                   // feuillage à contre-jour
  if (s.trans < .9 && s.rug < .8){ vec3 r = reflect(dv, s.n); r.y = abs(r.y); c += pano(normalize(r), 5.5).rgb * (.03 + .5 * pow(1. - sat(dot(s.n, -dv)), 5.)) * (1. - s.rug) * ko.g * (1. - .94 * s.trans); }
  // la nuit, la Lune est derrière l'île : le ciel rasant, d'un côté du regard, dessine ses ravines et ses arêtes
  if (uNuit > .01 && uSousEau < .5){ vec2 hv = normalize(dv.xz + 1e-5); vec3 lr = normalize(vec3(-hv.y * -.95 - hv.x * .30, .42, hv.x * -.95 - hv.y * .30)); float r2 = sat(dot(s.n, lr)), bo = pow(1. - sat(dot(s.n, -dv)), 4.) * rampe(-.2, .5, dot(normalize(kn.xy + 1e-5), hv)); c += uNuit * uSolC * (s.alb * .75 + .006) * (r2 * r2 * .72 + bo * .35) * mix(.35, 1., ko.g) * vec3(.80, .95, 1.20); }
  if (uLaveOn > .5) c += lueurLave(vP.xz, s.n, vP.y) * uFeuK * (s.alb * .85 + .0012) * (.4 + .6 * s.ao);
  c += s.em * uFeuK * (vP.y < uMer ? exp((vP.y - uMer) * mix(.25, -.02, uSousEau)) : 1.);
  if (uSousEau > .5){ float pr = uMer - vP.y; if (pr > 0.){ vec2 q = vP.xz / 13.; float cau = pow(1. - abs(texture(uBruit, q + uTemps * .012).r - texture(uBruit, q * 1.13 - uTemps * .014).r) * 2., 9.) * exp(-pr * .06); c = c * exp(-vec3(.30, .045, .028) * pr * .6 * (1. - uNuit)) * (.8 + 1.6 * cau * sat(uSol.y * 2.)); } c = immerger(c, t, uOeil.y - uMer, d); }
  else c = brumer(c, uOeil, dv, t);
  o = vec4(max(c, 0.), uMiroir > .5 ? 1. : t); }`;

  /* la houle longue déplace vraiment les sommets proches ; elle se cambre et casse sur le tombant du récif */
  G.houle = `
vec3 vagues(vec2 P, float t, float calme){ float h = 0., lam = 118.; vec2 d2 = vec2(0.); for (int i = 0; i < 5; i++){ float fi = float(i), k = 6.2831853 / lam, w = sqrt(9.81 * k), a = 2.55 + (fract(sin(fi * 12.9898) * 43758.55) - .5) * (.55 + .34 * fi); vec2 d = vec2(cos(a), sin(a)); float ak = (fi < 3. ? .034 : .050) * uHoule * (fi < 3. ? calme : mix(.55, 1., calme)); float ph = dot(d, P) * k - w * t + fi * 1.913; h += ak / k * sin(ph); d2 += d * ak / k * cos(ph) * .7; lam *= .60; } return vec3(d2.x, h, d2.y); }
// le rouleau : distance au haut-fond (m), rang de vagues qui avance vers lui ; x : hauteur 0..1, y : écume laissée derrière
vec2 rouleau(float d, vec2 P, float t, float pe){ if (d > 95.) return vec2(0.); float e = textureLod(uBruit, P / 520., log2(max(pe, .002) * 1.5)).r * 2.6, u = d / 46. + t * .105 + e, k = fract(u), n = floor(u); float large = smoothstep(.34, .62, textureLod(uBruit, P / 260. + n * .37, log2(max(pe, .002) * 3.)).a); float env = smoothstep(92., 34., d) * smoothstep(-6., 8., d); float crete = smoothstep(0., .16, k) * smoothstep(.46, .16, k); float tr = smoothstep(.10, .20, k) * smoothstep(1., .22, k); return mix(vec2(crete, tr), vec2(.3, .8), smoothstep(8., 30., pe)) * env * large; }
`;
  R.VS_MER = `
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uOeil; uniform float uMer0, uHoule, uTemps; uniform sampler2D uCote, uBruit; uniform vec4 uDom; out vec3 vP; ` + G.houle + `
void main(){ float a = aP.x * 3.14159265, r = aP.y * max(1., abs(uOeil.y - uMer0) * .12); vec2 p = uOeil.xz + vec2(sin(a), cos(a)) * r; float pr = smoothstep(420., 60., r); vec3 w = vec3(p.x, uMer0, p.y);
  if (pr > 0.){ vec2 u = (p - uDom.xy) * uDom.zw; vec4 c = textureLod(uCote, u, 0.); float dom = step(0., min(min(u.x, u.y), min(1. - u.x, 1. - u.y))); float calme = mix(1., mix(.10, 1., c.g) * mix(.2, 1., smoothstep(4., 60., c.b)), dom); vec3 v = vagues(p, uTemps, calme); w += v * pr; w.y += dom * rouleau(c.b, p, uTemps, .1).x * 1.7 * uHoule * mix(.25, 1., c.g) * pr; }
  vP = w; gl_Position = uVP * vec4(w, 1.); }`;
  const EM = () => G.tete + G.base + G.ciel + G.brume + G.relief + G.lumiere + G.lave + `
uniform sampler2D uKS; uniform float uLaveOn;
#define FINE(t) log2(max(pied, .002) * 800. / (t))
#define NB(p, t) textureLod(uBruit, (p) / t, FINE(t))
` + G.sousEau;
  R.fsMer = () => EM() + `
in vec3 vP; out vec4 o; uniform vec3 uOeil, uDx, uDy, uDz, uLune; uniform vec2 uTaille; uniform int uFin; uniform float uSousEau; uniform sampler2D uCache; uniform float uCacheOn; uniform float uPixel, uFeuK, uHoule; uniform sampler2D uReflet; uniform sampler2D uCote; uniform mat4 uVPm; uniform vec4 uFoyers[8]; uniform vec4 uCoupe; uniform vec3 uTurb;
` + G.houle + G.fondMarin + `
vec2 pente(vec2 P, float pied, float calme, out float s2){ vec2 g = vec2(0.); s2 = .0008 + .0014 * uHoule; float lam = 118.; vec2 gau = (texture(uBruit, P / 610. + uTemps * .0012).ra - .5) * 26.;
  for (int i = 0; i < 9; i++){ float fi = float(i), k = 6.2831853 / lam, w = sqrt(9.81 * k), a = 2.55 + (fract(sin(fi * 12.9898) * 43758.55) - .5) * (.55 + .34 * fi); vec2 d = vec2(cos(a), sin(a)); float ak = (fi < 3. ? .034 : .050) * uHoule * (fi < 3. ? calme : mix(.55, 1., calme)); float fade = 1. - smoothstep(.25, 1.1, pied / lam); if (fade < .01){ s2 += .5 * ak * ak; lam *= .60; continue; }
    g += d * ak * cos(dot(d, P + gau * (.35 + .1 * fi)) * k - w * uTemps + fi * 1.913) * fade; s2 += .5 * ak * ak * (1. - fade); lam *= .60; }
  float f1 = 1. - smoothstep(.10, .55, pied / 4.5), f2 = 1. - smoothstep(.10, .6, pied / 1.4), f0 = 1. - smoothstep(.12, .6, pied / 16.); vec2 ga = (texture(uBruit, P / 437. + uTemps * .0005).ra - .5) * 26.; float vent = .55 + .9 * texture(uBruit, P / 1900. + uTemps * .0009).r;
  vec2 n0 = texture(uBruit, mat2(.6, -.8, .8, .6) * (P + ga) / 290. + uTemps * vec2(-.004, .0023)).ra - .5, n1 = texture(uBruit, mat2(.80, .60, -.60, .80) * (P + ga * .6) / 97. + uTemps * vec2(.0075, .0035)).ra - .5, n2 = texture(uBruit, mat2(.93, -.36, .36, .93) * (P.yx + ga * .35) / 31. + uTemps * vec2(-.012, .010) + n1 * .12).ra - .5;
  g += (n0 * .13 * f0 + n1 * .17 * f1 + n2 * .13 * f2) * uHoule * vent * mix(.45, 1., calme); s2 += (.0016 * (1. - f0) + .0026 * (1. - f1) + .0022 * (1. - f2)) * uHoule * uHoule; return g; }
vec3 eclat(vec3 d, vec2 s0, float s2, vec3 L, float rho, vec3 Lc){ if (L.y < -.01) return vec3(0.); vec3 m = normalize(L - d); if (m.y < .02) return vec3(0.); vec2 q = -m.xz / m.y - s0; float S = s2 + rho * rho * .25, F = .02 + .98 * pow(1. - sat(dot(m, -d)), 5.); return Lc * F * exp(-dot(q, q) / (2. * S)) / (6.283 * S) * .25 / max(.06, abs(d.y) + L.y * .5); }
vec3 refleter(vec3 P, vec3 d, vec3 n, float t, float loin){ vec3 r = reflect(d, n); r.y = max(abs(r.y), .002); r = normalize(r); float D = clamp(loin * 1.25 + 14., 16., 2600.); vec4 q = uVPm * vec4(P + r * D, 1.); vec2 u = q.xy / q.w * .5 + .5;
  vec3 ciel = pano(r, 1.5 + 2. * rampe(300., 6000., t)).rgb; if (q.w <= 0.) return ciel; vec4 m = texture(uReflet, clamp(u, .002, .998)); float b = rampe(0., .06, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y)) + .02) * (uFin > 0 ? 1. : mix(.62, 1., uNuit)); return ciel * (1. - m.a * b) + m.rgb * b; }
// la surface vue d'en dessous : la fenêtre de Snell, puis le reflet du bleu
vec3 dessous(vec3 P, vec3 d, float t){ float s2; vec2 s = pente(P.xz, t * uPixel, 1., s2); vec3 n = normalize(vec3(s.x * 1.6, -1., s.y * 1.6)); vec3 r = refract(d, n, 1.333); float F = r == vec3(0.) ? 1. : .03 + .97 * pow(1. - sat(-dot(d, n)), 5.); vec3 c = r == vec3(0.) ? vec3(0.) : pano(normalize(vec3(r.x, max(r.y, .02), r.z)), 1.).rgb; vec3 j = uSolC * max(uSol.y, .06) / PI + ambiant(vec3(0., 1., 0.)); return c * (1. - F) * .8 + j * vec3(.006, .055, .085) * (F + .25); }
void main(){ vec3 P = vP; vec3 d = P - uOeil; float t = length(d); d /= t;
  if (uSousEau > .5){ o = vec4(immerger(dessous(P, d, t), t, uOeil.y - uMer, d), uCacheOn > .5 ? 1. : min(t, 6e4)); return; } if (d.y > -.0002) discard;
  if (uCoupe.w > .5 && dot(P.xz, uCoupe.xy) > uCoupe.z) discard;
  // mer dessinée en petit : ce que le relief cache tout autour n'est pas calculé
  if (uCacheOn > .5){ vec2 q = gl_FragCoord.xy / uTaille, e = 1.2 / uTaille; float m = max(max(texture(uCache, q + e).a, texture(uCache, q - e).a), max(texture(uCache, q + e * vec2(1., -1.)).a, texture(uCache, q + e * vec2(-1., 1.)).a)); if (m < t * .995 - 2.) discard; }
  float pied = t * uPixel / max(-d.y, .02) , pf = t * uPixel; vec2 uv = domUV(P.xz); bool dom = all(greaterThan(uv, vec2(.004))) && all(lessThan(uv, vec2(.996)));
  vec4 kc = dom ? texture(uCote, uv) : vec4(900., 1., 900., 1.); float cote = kc.r; vec4 kn = texture(uKN, uv); float h = dom ? kn.z : -400.; float prof = P.y - h; float recif = dom ? texture(uKS, uv).b : 0.;
  float abri = kc.g; float calme = mix(.10, 1., abri) * mix(.35, 1., rampe(0., 14., prof));
  // le va-et-vient au bord : la nappe monte et redescend
  vec4 b1 = texture(uBruit, P.xz / 96. + .1), b2 = texture(uBruit, P.xz / 27. + uTemps * .004), b3 = texture(uBruit, P.xz / 8.5 - uTemps * .011);
  float ph = uTemps * .55 + b1.r * 7.; float nappe = (.55 * sin(ph) + .25 * sin(ph * 1.7 + 2. * b1.a)) * mix(.25, 1., calme) * (1. - .8 * recif) - .1 * (1. - recif); prof += nappe; float bord = rampe(-.05, .12 + pf * .3, prof); if (bord < .01 && dom) discard;
  float s2; vec2 s = pente(P.xz, mix(pied, pf, .12), calme, s2); float loinK = rampe(0., .10, -d.y); vec3 n = normalize(vec3(-s.x * mix(.35, 1., loinK), 1., -s.y * mix(.35, 1., loinK)));
  float cosv = sat(dot(n, -d)); float F = .02 + .98 * pow(1. - cosv, 5.) / (1. + 9. * sqrt(s2)); F = clamp(F, .02, .92);
  // reflets : trois lectures étirées selon la rugosité
  float et = sqrt(s2) * 1.7; vec3 r0 = refleter(P, d, n, t, cote); vec3 c = r0 * F; if (uFin > 0 && t < 5200.){ vec3 r1 = refleter(P, d, normalize(n + d * vec3(1., 0., 1.) * et), t, cote), r2 = refleter(P, d, normalize(n - d * vec3(1., 0., 1.) * et * .7), t, cote); c = (r0 * .44 + r1 * .28 + r2 * .28) * F; }
  // sous la surface : fond éclairé, eau qui absorbe puis renvoie son bleu
  vec3 rf = refract(d, n, .75); float lp = max(prof, 0.) / max(-rf.y, .3); vec3 ks = vec3(.26, .040, .022) + uTurb * .5, kd = vec3(.30, .045, .028) + uTurb;
  vec3 jour = uSolC * max(uSol.y, 0.) * .9 / PI + ambiant(vec3(0., 1., 0.)) ; vec3 sous = jour * mix(vec3(.0035, .028, .054), vec3(.004, .085, .112), rampe(45., 6., prof)) * (1. + 5. * uTurb.y); vec3 cs = sous * (1. - exp(-ks * lp * .9)) ;
  if (dom && prof < 45.){ vec2 pb = P.xz + rf.xz / max(-rf.y, .3) * prof; vec4 kb = texture(uKN, domUV(pb)); float yb = min(kb.z, uMer - .02), pr2 = uMer - yb; Fond so = fondMarin(vec3(pb.x, yb, pb.y), max(pf, 1.5)); vec4 ko = texture(uKO, domUV(pb));
    float cau = 0.; if (pr2 < 14.){ vec2 q = pb / 13.; cau = pow(1. - abs(texture(uBruit, q + uTemps * .012).r - texture(uBruit, q * 1.13 - uTemps * .014).r) * 2., 9.) * exp(-pr2 * .12) * sat(pr2 * .5) * (1. - rampe(2., 14., pf)); }
    vec3 fo = so.alb * (uSolC * max(uSol.y, 0.) / PI * ko.r * (.8 + 1.5 * cau) + ambiant(vec3(0., 1., 0.)) * ko.g) * exp(-kd * pr2) ; fo += so.em * uFeuK * .7 * exp(-vec3(.22, .34, .4) * pr2) ; cs += fo * exp(-ks * lp); }
  c += cs * (1. - F);
  // la lave éclaire l'eau et l'écume autour d'elle
  vec3 lu = dom ? texture(uLueur, uv).rgb * uFeuK * .5 : vec3(0.); vec3 lv = lu * vec3(1., .55, .4); c += lv * (.012 + .035 * rampe(0., .12, length(s))) * (1. - F); if (uLaveOn > .5 && dom && prof > 1. && prof < 45.){   // la lave qui travaille sous l'eau : une braise diffuse, rougie puis éteinte par la profondeur
    float g = 0.; for (int k = 0; k < 7; k++){ float a = float(k) * 1.0472; vec2 q = P.xz + (k == 6 ? vec2(0.) : vec2(cos(a), sin(a)) * 34.); vec2 u2 = domUV(q); g += rampe(.12, .9, texture(uKL, u2).x) * step(texture(uKN, u2).z, uMer - .5); }
    c += feu(1180.) * uFeuK * g * .12 * exp(-prof / 16.) * (.45 + 1.1 * b2.r) * (1. - .55 * F); }
  // le chemin du Soleil et de la Lune
  float ombre = dom ? texture(uKO, uv).r : 1.; float sc = .30 + 1.5 * rampe(.35, .8, texture(uBruit, (P.xz + (b1.ra - .5) * 40.) / 23. + uTemps * vec2(.009, -.006)).a) * (1. - rampe(.4, 1.8, pf)) + .75 * rampe(.4, 1.8, pf); float nuA = pano(normalize(uSol.xyz + vec3(0., .003, 0.)), 2.).a;
  vec3 ec = eclat(d, s * mix(.35, 1., loinK), s2 + .0009, uSol.xyz, .009, uSolC) * sc * (.25 + .75 * nuA) * mix(.06, .012, uNuit); c += ombre * ec / (1. + ec / max(uSolC * mix(1.3, .30, uNuit), 1e-3));
  // écume : crêtes au large, franges au bord, bouillonnement des foyers
  float dent = b3.g * .55 + b2.g * .45, mous = 0.; float vz = prof; float tr = .5 + .5 * sin(cote / 13. + uTemps * .62 + b1.r * 9.); float exp1 = mix(.12, 1., calme);
  float fr = rampe(4.6, .1, prof) * exp1 * (.30 + .75 * pow(tr, 3.)); fr = max(fr, rampe(.55, .0, prof) * .85 * mix(.4, 1., exp1)); mous = rampe(1. - fr, 1.12 - fr * .55, 1. - dent * .85 + .12 * b2.r);
  float rc = recif * rampe(4.5, .8, prof) * abri; mous = max(mous, rampe(.35, .75, rc * (1.15 - dent * .8) + .3 * tr * rc));
  float mt = rampe(.70, .92, texture(uBruit, P.xz / 260. + uTemps * .004).a) * rampe(.11, .19, length(s)) * calme * uHoule; mous = max(mous, mt * rampe(.42, .10, texture(uBruit, P.xz / 11. + uTemps * .006).g * .6 + texture(uBruit, P.zx / 4.7).a * .4) * .6 * (1. - rampe(500., 2200., t)));
  if (dom && kc.b < 95.){ vec2 ro = rouleau(kc.b, P.xz, uTemps, sqrt(pied * pf)) * mix(.3, 1., abri); float la = .34 * rampe(1.2, 7., pf); /* au loin, l'écume se fond au lieu de se découper en pavés */ mous = max(mous, rampe(.25 - la, .8 + la, ro.y * (1.25 - dent * .9) + ro.x * .55)); c *= 1. - .35 * ro.x * (1. - ro.y); }
  for (int i = 0; i < 8; i++){ vec4 q = uFoyers[i]; if (q.w <= 0.) continue; vec2 e = P.xz - q.xy; float r = length(e) * (.72 + .56 * b1.a); float bou = exp(-r * r / (q.z * q.z)) * q.w; mous = max(mous, rampe(.42, 1.15, bou * (1.55 - dent * 1.25) + bou * .7 * (b2.a - .5))); }
  mous = sat(mous) * mix(1., .55, rampe(1500., 7000., t)); vec3 ce = vec3(.74, .78, .80) * (uSolC * max(uSol.y + .12, 0.) / PI * ombre * 1. + ambiant(vec3(0., 1., 0.)) * .95) + lv * .13; c = mix(c, ce, mous * .88);
  c = brumer(c, uOeil, d, t);
  o = vec4(max(c, 0.), uCacheOn > .5 ? 1. : min(t, 6e4)); }`;

  /* la mer posée en pleine définition à partir de l'image réduite : le maillage garde des bords nets contre le relief */
  R.FS_POSER = `in vec3 vP; out vec4 o; uniform sampler2D uFlot; uniform vec2 uTaille; uniform vec3 uOeil; void main(){ vec4 c = texture(uFlot, gl_FragCoord.xy / uTaille); if (c.a < (distance(vP, uOeil) > 3000. ? .02 : .5)) discard; /* à l'horizon, pas de rangée laissée vide */ o = vec4(c.rgb / c.a, min(distance(vP, uOeil), 6e4)); }`;
  /* la face d'une coupe : couches de coulées, cendres, corail, eau ; conduits et chambre : schéma annoncé, non calculé */
  R.VS_COUPE = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aC; uniform mat4 uVP; uniform float uExag, uMer; out vec3 vP, vC; void main(){ vP = aP; vC = aC; gl_Position = uVP * vec4(aP.x, (aP.y - uMer) * uExag + uMer, aP.z, 1.); }`;
  R.fsCoupe = () => G.tete + G.base + G.ciel + G.brume + `
in vec3 vP, vC; out vec4 o; uniform vec3 uOeil; uniform float uMer, uFeuK; uniform vec2 uNorm; uniform vec4 uConduits[4]; uniform sampler2D uCN;
void main(){ float s = dot(vP.xz, vec2(-uNorm.y, uNorm.x)), y = vP.y; vec3 d = vP - uOeil; float t = length(d); d /= t; vec3 j = uSolC * .16 + ambiant(vec3(uNorm.x, .4, uNorm.y)) * .8; vec3 c, em = vec3(0.);
  float b1 = texture(uBruit, vec2(s, y) / 260.).r, b2 = texture(uBruit, vec2(s, y) / 71.).a;
  if (y > vC.z){ float p = uMer - y; c = vec3(.012, .085, .13) * exp(-p * .008) * (.9 + .2 * b1) * 2.2 * j * 3.; c += j * .05 * smoothstep(2.5, 0., p); }
  else { float pr = vC.z - y; float cou = pr / 11. + b1 * 3.2 + s / 900.; float k = fract(cou), id = h12(vec2(floor(cou), 3.)); vec3 r = mix(vec3(.030, .027, .028), vec3(.17, .095, .060), id * id) * (.65 + .7 * b2); r *= .55 + .45 * smoothstep(0., .18, k); r = mix(r, vec3(.19, .085, .045), smoothstep(.10, .0, k) * .6);
    if (y > vC.y) r = mix(vec3(.10, .085, .07), vec3(.16, .13, .10), b2) * (.8 + .3 * sin(pr * .9 + b1 * 6.)); if (y < vC.x) r = mix(vec3(.040, .042, .050), vec3(.075, .072, .078), b2) * (.7 + .5 * smoothstep(.2, .6, texture(uBruit, vec2(s, y) / 130.).g)); c = r * j * 2.6;
    // schéma : conduits et chambre
    float f = 0.; for (int i = 0; i < 4; i++){ vec4 q = uConduits[i]; if (q.w <= 0.) continue; float sq = dot(q.xy, vec2(-uNorm.y, uNorm.x)); float yc = uMer - 330.; float l = mix(sq, 0., smoothstep(q.z, yc, y)) + (b1 - .5) * 26.; if (y < q.z && y > yc - 20.) f = max(f, q.w * smoothstep(9., 3., abs(s - l))); }
    vec2 ch = vec2(s / 260., (y - uMer + 385.) / 52.) + (vec2(b1, b2) - .5) * .35; if (uConduits[0].w > 0.) f = max(f, smoothstep(1.05, .9, length(ch))); em = texture(uCN, vec2((mix(900., 1330., f * (.55 + .5 * b2)) - 600.) / 1100., .5)).rgb * f * uFeuK * .8; c = mix(c, vec3(.02), f); }
  o = vec4(c + em, t); }`;

  /* ── passes de cuisson ── */
  R.fsPente = () => G.tete + G.base + `in vec2 vUv; out vec4 o; uniform sampler2D uH; uniform vec3 uGrille; float H(ivec2 q){ return texelFetch(uH, clamp(q, ivec2(0), ivec2(uGrille.xy) - 1), 0).r; }
void main(){ ivec2 q = ivec2(gl_FragCoord.xy); float c = H(q), a = H(q + ivec2(1, 0)), b = H(q - ivec2(1, 0)), e = H(q + ivec2(0, 1)), f = H(q - ivec2(0, 1)), a2 = H(q + ivec2(1, 1)), b2 = H(q - ivec2(1, 1)), e2 = H(q + ivec2(-1, 1)), f2 = H(q + ivec2(1, -1));
  vec2 g = vec2(2. * (a - b) + a2 - e2 + f2 - b2, 2. * (e - f) + a2 - f2 + e2 - b2) / (8. * uGrille.z); o = vec4(g, c, (a + b + e + f - 4. * c) / uGrille.z); }`;
  R.fsOmbre = () => G.tete + G.base + `in vec2 vUv; out vec4 o; uniform sampler2D uKN; uniform vec4 uDom; uniform vec3 uL; uniform float uExag, uMer, uPas;
void main(){ float h = max(texture(uKN, vUv).z, uMer) * uExag; vec2 dm = uDom.zw; float om = 1., t = uPas * 1.5; vec2 dir = normalize(uL.xz); float tg = uL.y / max(1e-3, length(uL.xz)); float j = h12(gl_FragCoord.xy);
  t += uPas * j * .7; for (int i = 0; i < 56; i++){ vec2 p = vUv + dir * t * dm; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) break; float hh = texture(uKN, p).z * uExag; om = min(om, .5 + (h + 1.5 + t * tg - hh) / (t * .055 + 3.)); if (om < 0.) break; t *= 1.075; t += uPas * .35; }
  float ao = 0.; for (int a = 0; a < 8; a++){ float an = (float(a) + j) * .7853982; vec2 q = vec2(cos(an), sin(an)); float mx = 0., r = uPas * 1.2; for (int i = 0; i < 6; i++){ float hh = texture(uKN, vUv + q * r * dm).z * uExag; mx = max(mx, (hh - h) / r); r *= 1.9; } ao += 1. - sin(atan(mx)); }
  o = vec4(sat(om), pow(sat(ao / 8.), 1.25), 0., 1.); }`;
  R.fsEmission = () => G.tete + G.base + `uniform sampler2D uBruit;` + G.lave + `in vec2 vUv; out vec4 o; uniform sampler2D uKN; uniform float uMer;
void main(){ vec4 L = texture(uKL, vUv), V = texture(uKV, vUv); float y = texture(uKN, vUv).z - uMer; float lv = max(rampe(.12, .7, L.x), rampe(.05, .3, V.z)); float ouv = max(L.z, V.z * .20), Tc = max(L.y * 1000., 620. + 430. * V.z) + 273.; vec3 e = feu(Tc) * (ouv * .7 + .04) + feu(560. + 380. * ouv + 260. * exp(-L.w * 1.1)) * .5; e *= lv * (y < 0. ? exp(y * .045) * .6 : 1.); o = vec4(e, 1.); }`;
  /* distance à la terre, vue de la mer (m) ; abri : 1 au large, 0 dans un lagon fermé (saut par paliers, Rong et Tan 2006) */
  R.FS_SAUT = `in vec2 vUv; out vec4 o; uniform sampler2D uS, uKN; uniform float uPas, uMer; uniform vec4 uDom; uniform int uQuoi;
void main(){ vec2 e = 1. / vec2(textureSize(uS, 0));
  if (uQuoi == 0){ float h = texture(uKN, vUv).z - uMer; o = vec4(h > 0. ? vUv : vec2(-9.), h > -3.2 ? vUv : vec2(-9.)); return; }
  if (uQuoi == 1){ vec4 b = vec4(-9.); float d1 = 1e9, d2 = 1e9; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec4 s = texture(uS, vUv + vec2(x, y) * uPas * e); vec2 q = s.xy - vUv; float d = dot(q, q); if (s.x > -1. && d < d1){ d1 = d; b.xy = s.xy; } q = s.zw - vUv; d = dot(q, q); if (s.z > -1. && d < d2){ d2 = d; b.zw = s.zw; } } o = b; return; }
  vec4 s = texture(uS, vUv); float L = 1. / uDom.z; float a = s.x > -1. ? length(s.xy - vUv) * L : 2000.;
  // l'abri : combien de directions du large restent libres
  float lib = 0.; for (int k = 0; k < 12; k++){ float an = float(k) * .5235988; vec2 q = vec2(cos(an), sin(an)); float ok = 1.; for (int i = 1; i <= 14; i++){ float hh = texture(uKN, vUv + q * float(i) * float(i) * .0021).z - uMer; if (hh > -1.6){ ok = 0.; break; } } lib += ok; }
  float b = s.z > -1. ? length(s.zw - vUv) * L : 2000.; o = vec4(a, sat(lib / 5.), b, 1.); }`;
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
