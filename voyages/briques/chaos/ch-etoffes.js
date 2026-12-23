/* Le Tisserand du chaos · les étoffes : un champ calculé (réaction-diffusion) devient une matière en relief.
   Le champ n'est que LU : aucune matière n'écrit dans la simulation, aucun motif n'est ajouté.
   CH.matieres.etoffe.creer(gl) → r ; r.dessiner(champ, o) ; r.restaurer() ; r.detruire().
     champ : { tex (RGBA32F, valeurs en tore), l, h, canal: 0|1, bas, haut }   (bas/haut : valeurs qui font le creux et la crête)
     o : { cible, vue: [w, h], centre: [x, y] (cellules), zoom (px par cellule), style, t, incline (0..0,6) }
   CH.matieres.etoffe.styles → [{ id, nom, phrase }]. */
(function (CH) {
  'use strict';
  const N = CH.noyau;
  const STYLES = [
    { id: 'velours', nom: 'Peau veloutée', phrase: 'un pelage ras, chaud, qui accroche la lumière sur ses bords' },
    { id: 'email', nom: 'Émail nacré', phrase: 'des cloisons d’or, de la nacre et un fond d’émail profond' },
    { id: 'soie', nom: 'Soie brochée', phrase: 'des fils d’or tissés dans une soie de nuit' },
    { id: 'marin', nom: 'Organisme marin', phrase: 'une chair translucide qui luit là où elle change' }
  ];

  /* copie du champ dans une texture filtrable : r = valeur normalisée, g = activité (ce qui vient de changer) */
  const FS_COPIE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uS, uAvant; uniform int uCanal; uniform vec2 uBornes; uniform float uFrais;
out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(uS, p, 0); float v = (s[uCanal] - uBornes.x) / (uBornes.y - uBornes.x);
  vec4 a = texelFetch(uAvant, p, 0);
  float act = uFrais > .5 ? 0. : max(a.g * .93, clamp(abs(v - a.r) * 9., 0., 1.));
  o = vec4(v, act, 0., 1.);
}`;

  const FS_VUE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uD;                 // champ filtrable, en tore, avec mipmaps
uniform vec2 uN, uVue, uCentre; uniform float uZoom, uT, uIncline; uniform int uStyle; uniform vec2 uCoin;
out vec4 o;

float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
/* bruit sans motif répété visible, à trois octaves ; s'efface quand il deviendrait plus fin qu'un pixel */
float grain(vec2 p, float taille){ float net = clamp(taille * uZoom / 2.5 - .4, 0., 1.); return mix(.5, bruit(p / taille) * .65 + bruit(p / taille * 2.7 + 17.) * .35, net); }

/* lecture bicubique (B-spline) en quatre lectures linéaires : surfaces lisses même de très près */
vec2 champ(vec2 c){
  vec2 st = c - .5, i = floor(st), f = st - i, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.-f)*(1.-f)*(1.-f)/6., w1 = (3.*f3 - 6.*f2 + 4.)/6., w3 = f3/6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - 1. + w1/g0 + .5) / uN, h1 = (i + 1. + w3/g1 + .5) / uN;
  return (textureLod(uD, h0, 0.).rg * g0.x + textureLod(uD, vec2(h1.x, h0.y), 0.).rg * g1.x) * g0.y
       + (textureLod(uD, vec2(h0.x, h1.y), 0.).rg * g0.x + textureLod(uD, h1, 0.).rg * g1.x) * g1.y;
}
float flou(vec2 c, float n){ return textureLod(uD, c / uN, n).r; }
/* flou sans carreaux (quatre lectures décalées) pour ce qui se voit en couleur */
float doux(vec2 c, float n){ float d = exp2(n) * .55;
  return .25*(flou(c + vec2(d, d*.4), n) + flou(c + vec2(-d*.4, d), n) + flou(c + vec2(-d, -d*.4), n) + flou(c + vec2(d*.4, -d), n)); }
/* le relief, à partir de la valeur lue : un dôme, plat au sommet */
float dome(float v){ float s = clamp((v - .12) / .76, 0., 1.); return 1. - (1.-s)*(1.-s); }
float relief(){ return uStyle == 0 ? 2.6 : uStyle == 1 ? 1.5 : uStyle == 2 ? .8 : 3.0; }   // en cellules
float hauteur(vec2 c){ return dome(mix(textureLod(uD, c / uN, 0.).r, flou(c, 1.6), .45)); }

/* studio : ciel sombre, une grande fenêtre douce à gauche, un liseré froid à droite */
vec3 studio(vec3 r){
  vec3 c = mix(vec3(.012,.014,.022), vec3(.16,.17,.22), smoothstep(-.3, 1., r.z));
  float k = dot(r, normalize(vec3(-.55, -.62, .56)));
  c += vec3(2.6, 2.25, 1.85) * smoothstep(.86, .985, k) + vec3(.5,.42,.34) * pow(max(k,0.), 6.);
  c += vec3(.35, .6, 1.1) * smoothstep(.8, .99, dot(r, normalize(vec3(.8, .35, .34))));
  c += vec3(.5, .5, .55) * smoothstep(.93, .99, dot(r, normalize(vec3(.1, .75, .65))));
  return c;
}
/* plis larges du tissu (ils ne touchent que la lumière) */
vec2 plis(vec2 q){
  float a = q.x*5.1 + q.y*2.3 + 1.7*sin(q.y*3.1), b = q.y*4.3 - q.x*3.7 + 1.3*sin(q.x*4.2 + 1.);
  return vec2(cos(a)*.10 - cos(b)*.07, cos(a)*.05 + cos(b)*.085);
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03)) / (x*(2.43*x+.59)+.14), 0., 1.); }

void main(){
  /* caméra légèrement penchée : un rayon par pixel jusqu'au tissu */
  vec2 e = vec2(gl_FragCoord.x - uCoin.x - .5*uVue.x, .5*uVue.y - (gl_FragCoord.y - uCoin.y));   // y vers le bas
  float D = 1.45 * max(uVue.x, uVue.y), ci = cos(uIncline), si = sin(uIncline);
  vec3 oeil = vec3(0., D*si, D*ci), but = vec3(e.x, e.y*ci, -e.y*si), dir = normalize(but - oeil);
  float A = relief() * uZoom;
  float t1 = (A - oeil.z) / dir.z, t0 = -oeil.z / dir.z;
  vec2 c1 = uCentre + (oeil + dir*t1).xy / uZoom, c0 = uCentre + (oeil + dir*t0).xy / uZoom;
  float s = 0., sAv = 0., dAv = 1.; vec2 c = c0;
  const int NP = 10;
  for (int i = 0; i <= NP; i++){
    s = float(i)/float(NP);
    float d = (1. - s) - hauteur(mix(c1, c0, s));
    if (d < 0.){ s = mix(sAv, s, dAv / (dAv - d)); break; }
    sAv = s; dAv = d;
  }
  c = mix(c1, c0, s);
  vec3 V = -dir;

  /* lectures au point touché */
  const float E = .7;
  vec2 m = champ(c);
  float xp = champ(c + vec2(E,0)).r, xm = champ(c - vec2(E,0)).r, yp = champ(c + vec2(0,E)).r, ym = champ(c - vec2(0,E)).r;
  vec2 gv = vec2(xp - xm, yp - ym) / (2.*E);
  float v = m.r, act = m.g, H = dome(v);
  vec2 gH = vec2(dome(xp) - dome(xm), dome(yp) - dome(ym)) / (2.*E);
  float large = doux(c, 3.0), bord = doux(c, 1.6);
  float ao = clamp(1. - 1.5*max(0., dome(mix(large, bord, .5)) - H), .12, 1.);
  float fil = (v - .5) / max(length(gv), .02);      // distance signée (en cellules) à la lisière du motif
  float px = 1. / uZoom;                              // taille d'un pixel, en cellules
  vec2 q = e / max(uVue.x, uVue.y);
  vec3 L = normalize(vec3(-.55, -.62, .56));
  /* ombre portée : le voisin vers la lumière dépasse-t-il ? */
  float ombre = 1.;
  for (int i = 1; i <= 3; i++){
    float d = float(i)*1.5;
    float h = hauteur(c + L.xy/length(L.xy)*d);
    ombre = min(ombre, 1. - clamp((h - H - d*(L.z/length(L.xy))/relief()) * 2.2, 0., 1.));
  }
  vec3 nb = vec3(-gH * relief(), 1.);
  vec2 pl = plis(q);
  vec3 col = vec3(0.);

  if (uStyle == 0){ /* ── peau veloutée ── */
    float poil = grain(c, .55), poil2 = grain(c + 31., .2), tache = grain(c, 7.);
    vec3 n = normalize(nb + vec3(-pl*2.2, 0.) + vec3(poil - .5, poil2 - .5, 0.)*.7);
    float raie = smoothstep(-.9, 1.1, fil + (poil - .5)*1.5);      // lisière effilochée, poil après poil
    vec3 fond = mix(vec3(.31,.125,.028), vec3(.55,.28,.075), smoothstep(.0,.5,large + (tache-.5)*.5));
    fond = mix(fond, vec3(.66,.47,.25), smoothstep(.3,.04, bord)*.55);
    fond *= .82 + .36*grain(c + 71., 2.2);
    vec3 motif = mix(vec3(.012,.004,.003), vec3(.075,.020,.008), smoothstep(.75, 1.15, v + (poil-.5)*.3));
    vec3 alb = mix(fond, motif, raie) * (.72 + .56*poil2);
    float dif = max((dot(n, L) + .35) / 1.35, 0.);
    float nv = max(dot(n, V), 0.), velours = pow(1. - nv, 2.2);
    col = alb * (dif*ombre*vec3(1.9,1.6,1.3) + vec3(.16,.14,.2)*ao) * ao;
    vec3 teinteBord = mix(vec3(1.,.72,.40), vec3(.55,.28,.16), raie);
    col += teinteBord * velours * (.55 + .9*max(dot(n, L), 0.)) * ao * (.5 + poil);
    col += teinteBord * pow(max(dot(n, normalize(L + V)), 0.), 7.) * .12 * (.4 + 1.2*poil) * ombre;
    col += vec3(.45,.07,.02) * (1. - ao) * .12;
  }
  else if (uStyle == 1){ /* ── émail nacré, cloisons d'or ── */
    float ondule = grain(c, 6.), fin = grain(c + 9., .9);
    float demi = max(.46, 1.2*px);                              // demi-largeur de la cloison d'or
    float aa = max(px*.9, .04);
    float dedans = smoothstep(-aa, aa, fil);
    float cloison = 1. - smoothstep(demi - aa, demi + aa, abs(fil));
    /* l'émail est bombé : la lumière glisse sur chaque galon */
    float bombe = smoothstep(demi*.6, demi + 3.4, abs(fil));
    vec2 nx = gv / max(length(gv), 1e-4);
    float pente = (1. - bombe) * (fil > 0. ? -1. : 1.) * 1.05;
    vec3 n = normalize(vec3(nx*pente - gH*.35 + ((vec2(grain(c,13.), grain(c+40.,13.)) - .5)*.22 - pl*1.4)*dedans, 1.) + vec3(-pl*.18, 0.));
    vec3 R = reflect(-V, n);
    float nv = max(dot(n, V), 0.);
    /* nacre : la couleur dépend de l'angle (pente et place à l'écran), en larges nappes */
    float ph = dot(n.xy, vec2(.62, .48)) + q.x*1.05 - q.y*.8 + large*.55 + (grain(c, 46.) - .5)*.9 + uT*.012;
    float t3 = fract(ph) * 3.;
    vec3 bleu = vec3(.015,.085,.50), vert = vec3(.010,.42,.27), rose = vec3(.62,.045,.27);
    vec3 iris = t3 < 1. ? mix(bleu, vert, smoothstep(0.,1.,t3)) : t3 < 2. ? mix(vert, rose, smoothstep(0.,1.,t3-1.)) : mix(rose, bleu, smoothstep(0.,1.,t3-2.));
    float orient = dot(n, normalize(vec3(-.35, -.45, .82)));
    vec3 nacre = iris * (.55 + 1.0*smoothstep(.55, 1., orient)) + vec3(.75,.72,.70) * pow(max(orient, 0.), 9.) * .42;
    nacre += iris.gbr * pow(1. - nv, 1.6) * .9;
    nacre *= .93 + .14*fin;
    float prof = smoothstep(.0, .55, large);
    vec3 fond = mix(vec3(.001,.004,.016), vec3(.000,.026,.038), 1. - prof) * (.8 + .5*fin);
    fond += vec3(.0,.06,.085) * pow(max(dot(R, normalize(vec3(.3,.4,.86))),0.), 5.) * (1. - prof*.5);
    fond += vec3(.9,.65,.25) * step(.985, hash(floor(c*5.))) * clamp(uZoom/9. - .5, 0., 1.) * pow(max(dot(R,L),0.), 3.) * 1.4;
    vec3 alb = mix(fond, nacre * (.55 + .5*max(dot(n,L),0.)*ombre) * (.5 + .5*bombe), dedans);
    float F = .04 + .96*pow(1. - nv, 5.);
    col = alb + studio(R) * (F + mix(.02, .09, dedans)) * mix(vec3(.3), .35 + iris*1.8, dedans);

    /* fil d'or arrondi */
    float u = clamp(fil / demi, -1., 1.);
    vec3 no = normalize(vec3(nx * -u * 1.3, sqrt(max(0., 1. - u*u)) + .25) + vec3((vec2(grain(c,.3), grain(c+5.,.3)) - .5)*.28, 0.));
    vec3 Ro = reflect(-V, no);
    vec3 or = vec3(1.,.66,.27) * (studio(Ro)*1.05 + vec3(.16,.11,.06) + vec3(.5,.35,.15)*max(dot(no,L),0.));
    or *= mix(.55, 1., sqrt(max(0., 1. - u*u)));
    col = mix(col, or, cloison);
    col *= 1. - .35*(1. - cloison) * (1. - smoothstep(demi, demi + .7, abs(fil)));
  }
  else if (uStyle == 2){ /* ── soie brochée ── */
    const float PAS = .62;                                         // un fil de chaîne tous les PAS cellules
    float nette = clamp(uZoom*PAS/3.2 - .45, 0., 1.);
    vec2 w = c / PAS; w += .10*vec2(bruit(w*.11), bruit(w*.11+7.));
    vec2 id = floor(w), f = fract(w);
    /* le métier ne voit que les croisements : le motif est décidé fil par fil */
    vec2 centre = mix(c, (id + .5)*PAS, nette);
    float vf = champ(centre).r;
    float broche = smoothstep(.40, .60, mix(v, vf, nette));
    float armure = mod(id.x + 2.*id.y, 5.) < 1. ? 1. : 0.;          // satin de 5 pour le fond
    float armureOr = mod(id.x - id.y, 4.) < 1. ? 1. : 0.;           // sergé léger pour le broché
    float chaine = broche > .5 ? armureOr : 1. - armure;            // 1 : le fil vertical passe dessus
    float travers = chaine > .5 ? f.x - .5 : f.y - .5;
    float long_ = chaine > .5 ? fract((w.y + mod(id.x*2.,5.))/5.) : fract((w.x + mod(id.y,4.))/4.);
    float rond = sqrt(max(0., 1. - 3.4*travers*travers));
    vec3 T = chaine > .5 ? vec3(0.,1.,0.) : vec3(1.,0.,0.);
    T = normalize(T + vec3(0., 0., (long_ - .5) * .7 * nette));
    vec3 n = normalize(nb*vec3(.8,.8,1.) + vec3(-pl*3.2, 0.));
    n = normalize(n + (chaine > .5 ? vec3(1.,0.,0.) : vec3(0.,1.,0.)) * travers * 1.3 * nette);
    T = normalize(T - n*dot(n,T));
    float brin = .75 + .5*bruit(vec2((chaine > .5 ? w.x : w.y)*3.7, (chaine > .5 ? w.y : w.x)*.13));
    brin = mix(1., brin, nette);
    vec3 H2 = normalize(L + V), Hb = normalize(normalize(vec3(.8,.3,.5)) + V);
    float th = dot(T, H2), tl = dot(T, L);
    float ani = pow(max(0., 1. - th*th), 22.), ani2 = pow(max(0., 1. - pow(abs(dot(T, Hb)),2.)), 14.);
    float dif = max(dot(n, L), 0.);
    vec3 soie = mix(vec3(.002,.004,.028), vec3(.022,.002,.030), smoothstep(-.6,.7, sin(q.x*3. + q.y*4.)));
    vec3 orA = mix(vec3(.80,.47,.13), vec3(.95,.74,.38), smoothstep(.7, 1.1, vf));
    vec3 alb = mix(soie, orA*.42, broche) * brin;
    vec3 lustre = mix(vec3(.030,.050,.30), orA*1.15, broche);
    col = alb * (dif*ombre*1.6 + .28) + lustre * (ani*1.1*dif*ombre + ani2*.3*max(dot(n, normalize(vec3(.8,.3,.5))),0.)) * brin;
    col += lustre * pow(1. - max(dot(n,V),0.), 3.) * .35;
    /* de larges moires de lumière courent sur les plis */
    col += lustre * pow(max(0., dot(normalize(vec3(-pl*4., 1.)), H2)), 30.) * mix(1.6, .5, broche);
    col *= mix(1., .35 + .65*rond, nette) * mix(1., ao, .6);
    col *= 1. - .3*nette*(1. - smoothstep(.0, .12, long_)*smoothstep(1., .88, long_));
    /* liseré tissé autour du broché */
    col = mix(col, col*.35, (1. - smoothstep(.25, .9, abs(fil))) * .7);
    col += vec3(1.,.9,.7) * step(.992, hash(id)) * broche * ani * 2.2;
  }
  else if (uStyle == 4){ /* ── relevé : la valeur seule, en fausses couleurs, à plat ── */
    float x = clamp(champ(uCentre + e/uZoom).r, 0., 1.);
    vec3 c = x < .5 ? mix(vec3(.02,.03,.10), vec3(.12,.55,.62), x*2.) : mix(vec3(.12,.55,.62), vec3(1.,.93,.72), x*2. - 1.);
    o = vec4(c, 1.); return;
  }
  else { /* ── organisme marin ── */
    float peau = grain(c, 1.3), pore = grain(c + 13., .42);
    vec3 n = normalize(nb + vec3(-pl*.6, 0.) + vec3(peau - .5, pore - .5, 0.)*.28);
    float nv = max(dot(n, V), 0.), F = pow(1. - nv, 2.6);
    float corps = smoothstep(.22, .72, v);
    float coeur = smoothstep(.55, 1.05, mix(v, bord, .5));
    vec3 eau = mix(vec3(.001,.006,.016), vec3(.004,.030,.055), smoothstep(.0,.5,large));
    eau += vec3(.0,.10,.14) * doux(c + vec2(3.,4.), 3.) * .35;
    vec3 chair = mix(vec3(.006,.055,.12), vec3(.022,.22,.27), corps);
    chair = mix(chair, vec3(.50,.08,.27), smoothstep(.35,.95, grain(c, 34.) + large*.8 - .3));
    chair = mix(chair, vec3(.20,.10,.55), smoothstep(.55,.85, grain(c + 90., 47.)));
    vec3 lum = chair * (.35 + max(dot(n, L), 0.)*ombre*.8) * (.45 + .55*ao);
    /* alvéoles sous la peau, aux dimensions de la maille du calcul */
    vec2 al = c/2.6 + (vec2(bruit(c*.21), bruit(c*.21 + 9.)) - .5)*1.4, ic = floor(al), fc = fract(al); float d1 = 9., d2 = 9.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(i, j); float d = length(g + vec2(hash(ic+g), hash(ic+g+5.)) - fc); if (d < d1){ d2 = d1; d1 = d; } else d2 = min(d2, d); }
    float paroi = (1. - smoothstep(.02, .22, d2 - d1)) * clamp(uZoom/4. - .6, 0., 1.);
    lum *= 1. - .22*(1. - smoothstep(.1,.6,d1))*corps*clamp(uZoom/4. - .6, 0., 1.);
    lum += vec3(.25,.75,.85) * paroi * corps * (.10 + .25*(1. - coeur));
    lum += chair * (1. - H) * corps * 2.4;                                   // la lumière traverse les bords minces
    lum += vec3(.10,.75,.85) * F * corps * 1.15;                              // liseré de méduse
    lum += mix(vec3(1.,.42,.55), vec3(1.,.82,.5), peau) * coeur * coeur * (.22 + .5*pore);
    lum += vec3(.30,.95,.70) * act * act * .8 * (.3 + corps);                 // ce qui vient de changer s'allume
    vec2 cg = floor(c*.9), fg = fract(c*.9) - .5 - (vec2(hash(cg), hash(cg+3.)) - .5)*.6;
    float perle = smoothstep(.20, .05, length(fg)) * step(.78, hash(cg+11.));
    lum += vec3(.6,1.,.95) * perle * corps * (1. - coeur) * 1.3 * clamp(uZoom/3. - .5, 0., 1.);
    col = mix(eau, lum, corps);
    col += vec3(.05,.35,.55) * smoothstep(.02, .42, bord) * (1. - corps) * .45;   // halo dans l'eau
    col += studio(reflect(-V, n)) * (.02 + .5*F) * corps * .45;
    col += vec3(1.,.95,.9) * pow(max(dot(n, normalize(L+V)),0.), 90.) * corps * ombre * .9;
  }

  col *= 1. - .55*dot(q - vec2(-.08,-.1), q - vec2(-.08,-.1));
  col *= 1.08 - .25*q.y*.6 - .2*q.x*.5;
  col = pow(aces(col * .92), vec3(1./2.2));
  col += (hash(gl_FragCoord.xy + fract(uT)) - .5) / 255.;
  o = vec4(col, 1.);
}`;

  const programmesEtoffe = () => [[null, FS_COPIE, 'etoffe-copie'], [null, FS_VUE, 'etoffe-vue']];
  CH.matieres.etoffe = {
    programmes: programmesEtoffe,
    styles: STYLES,
    creer(gl) {
      const C = N.vgl(gl);
      let PC, PV, D = null, frais = true, cle = '';
      function monter() { PC = C.programme(null, FS_COPIE, 'etoffe-copie'); PV = C.programme(null, FS_VUE, 'etoffe-vue'); D = null; cle = ''; }
      function paire(l, h) {
        const faire = () => {
          const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
          const niveaux = Math.floor(Math.log2(Math.max(l, h))) + 1;
          gl.texStorage2D(gl.TEXTURE_2D, niveaux, gl.RGBA16F, l, h);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
          const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          return { tex, f };
        };
        return { l, h, a: faire(), b: faire() };
      }
      function liberer() { if (!D) return; for (const x of [D.a, D.b]) { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.f); } D = null; }
      const lier = (P, nom, unite, tex) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(gl.getUniformLocation(P.p || P, nom), unite); };
      const loc = new Map();
      const U = (P, n) => { let m = loc.get(P); if (!m) loc.set(P, (m = {})); return n in m ? m[n] : (m[n] = gl.getUniformLocation(P.p || P, n)); };
      monter();
      return {
        /* le champ a changé : on recopie (et l'activité se mesure sur cette différence) */
        lire(champ) {
          if (!D || D.l !== champ.l || D.h !== champ.h) { liberer(); D = paire(champ.l, champ.h); frais = true; }
          const k = champ.canal + ':' + champ.bas + ':' + champ.haut; if (k !== cle) { cle = k; frais = true; }
          gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
          gl.useProgram(PC.p || PC); gl.bindVertexArray(null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, D.b.f); gl.viewport(0, 0, champ.l, champ.h);
          lier(PC, 'uS', 0, champ.tex); lier(PC, 'uAvant', 1, D.a.tex);
          gl.uniform1i(U(PC, 'uCanal'), champ.canal); gl.uniform2f(U(PC, 'uBornes'), champ.bas, champ.haut); gl.uniform1f(U(PC, 'uFrais'), frais ? 1 : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindTexture(gl.TEXTURE_2D, D.b.tex); gl.generateMipmap(gl.TEXTURE_2D);
          const x = D.a; D.a = D.b; D.b = x; frais = false;
        },
        oublier() { frais = true; },
        dessiner(champ, o) {
          if (!D) this.lire(champ);
          gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
          gl.useProgram(PV.p || PV); gl.bindVertexArray(null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); const coin = o.coin || [0, 0]; gl.viewport(coin[0], coin[1], o.vue[0], o.vue[1]);
          lier(PV, 'uD', 0, D.a.tex);
          gl.uniform2f(U(PV, 'uN'), D.l, D.h); gl.uniform2f(U(PV, 'uCoin'), coin[0], coin[1]); gl.uniform2f(U(PV, 'uVue'), o.vue[0], o.vue[1]); gl.uniform2f(U(PV, 'uCentre'), o.centre[0], o.centre[1]);
          gl.uniform1f(U(PV, 'uZoom'), o.zoom); gl.uniform1f(U(PV, 'uT'), o.t || 0); gl.uniform1f(U(PV, 'uIncline'), o.incline == null ? 0.32 : o.incline);
          gl.uniform1i(U(PV, 'uStyle'), o.style === 'releve' ? 4 : Math.max(0, STYLES.findIndex((s) => s.id === o.style)));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        restaurer() { loc.clear(); monter(); },
        detruire() { liberer(); loc.clear(); }
      };
    }
  };
})(window.CH);
