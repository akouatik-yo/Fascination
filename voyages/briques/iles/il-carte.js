/* Les Îles de la casserole · la carte : bathymétrie, relief éclairé, ombres portées, mer vivante, coulées.
   Les hauteurs, les âges, la forêt et le corail viennent du champ calculé ; le grain fin (ravines, houle, écume, nuages)
   est dessiné et suit la plaque. Rien ici ne modifie le champ. */
(function (IL) {
  'use strict';
  const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0.,1.); }`;
  const TETE = `precision highp float; precision highp sampler2D;
uniform sampler2D uA, uB;
uniform vec2 uRes, uOrig, uN, uD, uCentre;
uniform float uCote, uE, uT, uNuit;
uniform vec4 uActif;          // x, z (km), vigueur, altitude (m)
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += a*br(p); p = mat2(1.6,1.2,-1.2,1.6)*p+3.1; a *= .5; } return s/.9375; }
/* bicubique lissée par quatre lectures */
vec4 bic(sampler2D s, vec2 w){
  vec2 x = (w - uOrig)/uCote, i = floor(x), f = x - i, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.-3.*f+3.*f2-f3)/6., w1 = (4.-6.*f2+3.*f3)/6., w3 = f3/6., w2 = 1.-w0-w1-w3;
  vec2 s0 = w0+w1, s1 = w2+w3, p0 = (i-.5+w1/s0)/uN, p1 = (i+1.5+w3/s1)/uN;
  return mix(mix(textureLod(s, p1, 0.), textureLod(s, vec2(p0.x,p1.y), 0.), s0.x), mix(textureLod(s, vec2(p1.x,p0.y), 0.), textureLod(s, p0, 0.), s0.x), s0.y);
}
/* relief complet : champ + grain attaché à la plaque */
float relief(vec2 w, out vec4 a){
  a = bic(uA, w);
  float h = a.x; vec2 p = w - uD;
  float terre = smoothstep(-60., 80., h);
  vec2 q = p + 3.5*vec2(fbm(p/9.), fbm(p/9.+17.));
  float r1 = 1.-abs(2.*br(q/4.6)-1.), r2 = 1.-abs(2.*br(q/2.1+31.)-1.);
  float vieux = smoothstep(.1, 1.6, a.z);
  h -= terre * min(max(h,0.),1400.) * (r1*r1*r1*.20 + r2*r2*.09) * (.3 + .7*vieux);
  h += (fbm(p/2.3)-.5) * mix(130., 90., terre) * smoothstep(3., 60., a.y + 60.*smoothstep(-3000.,-500.,h));
  h += (fbm(p/13.)-.5) * 210. * (1.-terre);
  return h;
}
float hBrut(vec2 w){ vec2 x = ((w-uOrig)/uCote+.5)/uN; return textureLod(uA, x, 0.).x; }
const vec3 L0 = vec3(-.62, .50, -.60);
/* ombres portées : la montagne sur la pente et sur la mer */
float porter(vec2 w, float h, vec2 pixel){
  vec3 L = normalize(L0);
  float y0 = max(h, 0.), ombre = 0., ds = max(uCote, uE*1.5);
  vec2 dirS = normalize(L.xz); float montee = L.y/length(L.xz)*1000./8.;
  float tir = h21(pixel)*.6;
  for(int i=1;i<=18;i++){ float s = ds*(float(i)+tir)*(1.+float(i)*.06); float hh = hBrut(w + dirS*s); ombre = max(ombre, smoothstep(0., 260., hh - y0 - s*montee)); }
  return ombre;
}
`;
  const CORPS = `
vec3 fondMarin(float d){
  vec3 c = mix(vec3(.052,.215,.235), vec3(.030,.150,.205), smoothstep(8.,130.,d));
  c = mix(c, vec3(.018,.096,.158), smoothstep(130.,900.,d));
  c = mix(c, vec3(.006,.052,.112), smoothstep(900.,2600.,d));
  c = mix(c, vec3(.003,.022,.062), smoothstep(2600.,4900.,d));
  return c;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - .5*uRes;
  vec2 w = uCentre + px*uE;
  float eps = max(uE*1.1, .55);
  vec4 a; float h = relief(w, a), ombre = porter(w, h, gl_FragCoord.xy);
  vec4 t; float hx = relief(w+vec2(eps,0.), t) - relief(w-vec2(eps,0.), t), hz = relief(w+vec2(0.,eps), t) - relief(w-vec2(0.,eps), t);
  vec4 b = bic(uB, w);
  vec2 p = w - uD;
  vec3 L = normalize(L0);
  vec2 pente = vec2(hx, hz)/(2.*eps*1000.);
  vec3 n = normalize(vec3(-pente.x*9., 1., -pente.y*9.));
  float lum = max(dot(n, L), 0.);
  vec2 dirS = normalize(L.xz);
  float so = 1. - .72*ombre;
  vec3 soleil = vec3(1.30, 1.02, .72), ciel = vec3(.34,.46,.66);
  vec3 col, terre = vec3(0.), eau = vec3(0.);
  float mer = smoothstep(5., -5., h), age = a.z, epx = max(fwidth(a.x), 1.);
  /* ── la terre ── */
  if (mer < 1.) {
  float foret = clamp(b.x,0.,1.);
  float gr = fbm(p/1.3);
  vec3 roc = mix(vec3(.036,.030,.034), vec3(.175,.088,.052), smoothstep(.04,.45,age + (gr-.5)*.25));
  roc = mix(roc, vec3(.34,.215,.11), smoothstep(.8,2.6,age + (fbm(p/6.)-.5)*.9));
  roc *= .78 + .45*gr;
  float cano = fbm(p/.9);
  vec3 vert = mix(vec3(.020,.078,.036), vec3(.150,.235,.062), smoothstep(.34,.7, fbm(p/4.+9.)));
  vert *= .65 + .8*cano;
  float fo = foret * smoothstep(.30,.62, foret*.55 + fbm(p/3.2+4.)*.75 - length(pente)*1.4);
  terre = mix(roc, vert, fo);
  float plage = smoothstep(19., 4., h + (fbm(p/1.7)-.5)*30.);
  terre = mix(terre, mix(vec3(.055,.048,.048), vec3(.52,.43,.28), smoothstep(.25,.9,age)), plage*.85);
  terre = terre*(soleil*lum*so*1.55 + ciel*(.45+.35*n.y));
  }
  /* ── la mer ── */
  if (mer > 0.) {
  float prof = max(-h, 0.);
  eau = fondMarin(prof);
  float relFond = dot(n, L)/max(L.y,.01);
  eau *= mix(1., clamp(.12+.90*relFond, .28, 2.1), smoothstep(10.,400.,prof));
  /* sable et corail vus à travers l'eau claire */
  float clair = exp(-prof/26.);
  vec3 sol = mix(vec3(.10,.085,.07), vec3(.55,.56,.40), smoothstep(.2,.8,age));
  sol = mix(sol, mix(vec3(.34,.38,.24), vec3(.10,.19,.13), smoothstep(.35,.75,fbm(p/1.9))), smoothstep(15.,90.,a.w)*.8);
  eau = mix(eau, sol*.55 + vec3(.008,.27,.29)*.85, clair*.9);
  float lagon = smoothstep(3.,8.,prof)*smoothstep(75.,35.,prof)*smoothstep(10.,80.,a.w + b.z*.4);
  eau = mix(eau, vec3(.045,.46,.43)*(1.+.25*br(p/1.7)), lagon*.6);
  /* courbes de niveau des fonds, très discrètes */
  float cn = abs(fract(a.x/1000.+.5)-.5)*1000.;
  float ep = epx;
  /* hors du champ calculé, la dernière maille se répète : ses courbes y deviendraient des traits droits */
  vec2 dansChamp = (w - uOrig)/uCote/uN, auBord = min(dansChamp, 1. - dansChamp);
  float champ = smoothstep(.005, .07, min(auBord.x, auBord.y));
  eau += vec3(.05,.10,.12) * (1.-smoothstep(0., ep*1.2, cn)) * smoothstep(120.,500.,prof) * .55 * champ;
  /* surface : rides, reflet du soleil bas, ombre portée */
  vec2 q = w*1.0;
  float v1 = br(q/1.7 + vec2(uT*.11, uT*.07)), v2 = br(q/.9 - vec2(uT*.13, -uT*.05)+9.), houle = fbm(w/26. + vec2(uT*.008,0.));
  eau *= .90 + .20*houle;
  /* le soleil ne brille que dans une traînée : ailleurs l'eau garde son bleu */
  vec2 sn = px/uRes.y - vec2(-.5*uRes.x/uRes.y + .06, -.40);
  vec2 so2 = vec2(dot(sn, vec2(.82,.57)), dot(sn, vec2(-.57,.82)));
  float nappe = exp(-so2.x*so2.x*9. - so2.y*so2.y*60.);
  vec2 pl = px + vec2(w.x, w.y)*.6;
  float grain = br(vec2(pl.x/26. + uT*.35, pl.y/5.5)) * .62 + br(vec2(pl.x/11. - uT*.5, pl.y/3.2)) * .48;
  float vagues = smoothstep(.55,.95, grain);
  eau += vec3(1.,.70,.40) * nappe * (.045 + .11*vagues) * so;
  /* reflet du ciel : un peu plus clair et plus bleu par plaques */
  eau += vec3(.004,.016,.034) * smoothstep(.35,.75, fbm(w/61. + vec2(uT*.004, 2.)));
  eau *= mix(1., .55, ombre);
  /* écume : au rivage et sur la barrière */
  float rivage = smoothstep(-46., -3., h) * mer;
  float onde = .5+.5*sin(h*.23 + uT*1.5 + fbm(p/2.)*9.);
  float ecume = rivage * smoothstep(.45,.95, onde*.65 + br(p/.5+uT*.3)*.55) + smoothstep(-13.,-1.,h)*mer*.55;
  /* le brisant : un liseré là où la barrière touche le grand fond */
  float large = smoothstep(.02,.09, length(vec2(hx,hz))/(2.*eps*1000.));
  ecume = max(ecume*.9, smoothstep(40.,160.,a.w)*smoothstep(-16.,-4.,a.x)*large*(.45+.55*fbm(p/1.4+uT*.12))*mer);
  eau = mix(eau, vec3(.86,.90,.86)*(.55+.45*so), clamp(ecume,0.,1.)*.82);
  }
  col = mix(terre, eau, mer);
  /* ── le point chaud et la bouche active ── */
  float r0 = length(w);
  float pouls = .85+.15*sin(uT*1.3);
  col += vec3(1.,.33,.06) * (exp(-r0*r0/900.)*.085*pouls + exp(-r0*r0/70.)*.07) * mix(.45,1.,mer);
  if(uActif.z > 0.){
    vec2 d = w - uActif.xy; float r = length(d);
    float ang = atan(d.y, d.x);
    float aff = smoothstep(-900., 60., uActif.w);
    float bras = 1.-abs(2.*br(vec2(ang*3.4 + fbm(d/6.)*3., r/11. - uT*.05))-1.);
    float fil = smoothstep(.80,.985,bras) * smoothstep(26.,3.,r) * smoothstep(.8,3.,r) * smoothstep(.30,.62,fbm(d/5. - vec2(0.,uT*.12)));
    float crat = smoothstep(3.6,.6, r + (fbm(p*1.3+uT*.25)-.5)*3.2);
    float feu = (fil*1.3 + crat*(1.1+.5*br(d*2.+uT))) * uActif.z;
    vec3 lave = mix(vec3(.95,.16,.02), vec3(1.6,.95,.35), clamp(feu-.55,0.,1.));
    col = mix(col, lave, clamp(feu,0.,1.) * aff * (1.-mer*.6));
    col += vec3(1.,.36,.07) * (exp(-r*r/60.)*.42 + exp(-r*r/400.)*.10) * uActif.z * pouls * mix(.55,1.,aff);
    /* vapeur là où la lave touche l'eau */
    float cote = smoothstep(150.,0.,abs(h)) * smoothstep(30.,8.,r);
    float vap = smoothstep(.45,.85, fbm(w/3.4 - vec2(uT*.22, uT*.10))) * cote * aff;
    col = mix(col, vec3(.98,.84,.74), vap*.7);
    /* panache emporté par le vent (le borné à zéro : au loin en amont, exp(-le/9) déborderait et 0 × infini donne un pixel noir) */
    vec2 e = d - vec2(1.,.35)*0.; float le = max(dot(e, normalize(vec2(1.,.42))), 0.), tr = dot(e, normalize(vec2(-.42,1.)));
    float pan = smoothstep(0.,4.,le) * exp(-le/46.) * exp(-tr*tr/(5.+le*le*.07));
    pan *= smoothstep(.34,.80, fbm(vec2(le/7.-uT*.35, tr/4.5)));
    col = mix(col, mix(vec3(.56,.50,.50), vec3(.95,.62,.42), exp(-le/9.)), clamp(pan*1.6,0.,.85)*aff);
  }
  /* ── nuages : ils s'accrochent aux hauts reliefs et posent leur ombre ── */
  vec2 vent = vec2(uT*.55, uT*.22);
  float nu = 0., nuo = 0.;
  for(int i=0;i<2;i++){
    vec2 wn = w - (i==0 ? vec2(0.) : dirS*11.);
    float haut = smoothstep(350.,1500., hBrut(wn - vec2(10.,4.)));
    vec2 q2 = (wn - vent)/vec2(30.,19.);
    q2 += .8*vec2(fbm(q2*1.3), fbm(q2*1.3+7.));
    float d0 = fbm(q2) + .20*fbm(q2*4.7) + .05*br(q2*19.) + haut*.20;
    if(i==0) nu = d0; else nuo = d0;
  }
  float nuage = smoothstep(.86,1.14,nu);
  col *= 1. - .30*smoothstep(.86,1.10,nuo)*(1.-nuage);
  col = mix(col, mix(vec3(.50,.55,.68), vec3(1.10,.94,.78), smoothstep(.90,1.22,nu)), nuage*.52);
  /* lumière et brume d'horizon, bleutée sur la mer */
  vec2 s = px/uRes.y;
  col = mix(col, vec3(.045,.13,.25), smoothstep(.16,.62, -s.y)*.16);
  col *= 1. - .30*smoothstep(.40,.98, length(s*vec2(uRes.y/uRes.x*.75, .95)));
  col = col/(1.+col*.16); col = pow(clamp(col*1.12,0.,1.), vec3(.4545));
  col += (h21(gl_FragCoord.xy+uT)-.5)/255.;
  o = vec4(col,1.);
}`;
  /* ── la carte en couches (cible flottante) : ce qui ne change qu'avec la plaque est peint dans une couche, bande par bande, au fil des images ;
     à l'écran, la couche glisse avec la plaque et la suivante s'y fond. Seuls la mer, les nuages et le feu se calculent à chaque image. ── */
  const PLACE = `uniform vec2 uL; vec2 place(){ return uCentre + (vec2(gl_FragCoord.x, uL.y - gl_FragCoord.y) - .5*uL)*uE; }
/* au-delà du champ calculé : le grand fond, jamais la dernière maille étirée */
float dansLe(vec2 w){ vec2 d = (w - uOrig)/uCote/uN; d = min(d, 1. - d); return smoothstep(.004, .05, min(d.x, d.y)); }
`;
  const C_RELIEF = `#version 300 es
` + TETE + PLACE + `
void main(){ vec2 w = place(); vec4 a; float k = dansLe(w), h = relief(w, a); o = vec4(mix(-4700. + 260.*fbm((w-uD)/13.), h, k), porter(w, h, gl_FragCoord.xy)*k, 0., 1.); }`;
  const C_TEINTE = `#version 300 es
` + TETE.replace('out vec4 o;', 'layout(location=0) out vec4 o; layout(location=1) out vec4 o2;') + PLACE + `
uniform sampler2D uH; float hEn(vec2 d){ return texelFetch(uH, ivec2(clamp(gl_FragCoord.xy + d, vec2(0.), uL - 1.)), 0).x; }
float hA(vec2 d, float k){ float i = floor(k); return mix(hEn(d*i), hEn(d*(i+1.)), k - i); }
vec3 fondMarin(float d){
  vec3 c = mix(vec3(.052,.215,.235), vec3(.030,.150,.205), smoothstep(8.,130.,d));
  c = mix(c, vec3(.018,.096,.158), smoothstep(130.,900.,d));
  c = mix(c, vec3(.006,.052,.112), smoothstep(900.,2600.,d));
  c = mix(c, vec3(.003,.022,.062), smoothstep(2600.,4900.,d));
  return c;
}
void main(){ vec2 w = place(); float eps = max(uE*1.1, .55), dedans = dansLe(w); vec4 a = bic(uA, w), b = bic(uB, w)*dedans; a.x = mix(-4700., a.x, dedans); a.yzw *= dedans; vec2 cuit = texelFetch(uH, ivec2(gl_FragCoord.xy), 0).xy; float h = cuit.x, ombre = cuit.y;
  float kp = eps/uE, hx = hA(vec2(1.,0.), kp) - hA(vec2(-1.,0.), kp), hz = hA(vec2(0.,-1.), kp) - hA(vec2(0.,1.), kp);
  vec2 p = w - uD; vec3 L = normalize(L0); vec2 pente = vec2(hx, hz)/(2.*eps*1000.); vec3 n = normalize(vec3(-pente.x*9., 1., -pente.y*9.)); float lum = max(dot(n, L), 0.), so = 1. - .72*ombre;
  vec3 soleil = vec3(1.30, 1.02, .72), ciel = vec3(.34,.46,.66), terre = vec3(0.), eau = vec3(0.); float mer = smoothstep(5., -5., h), age = a.z, epx = max(fwidth(a.x), 1.), brise = 0.;
  /* ── la terre ── */
  if (mer < 1.) {
  float foret = clamp(b.x,0.,1.);
  float gr = fbm(p/1.3);
  vec3 roc = mix(vec3(.036,.030,.034), vec3(.175,.088,.052), smoothstep(.04,.45,age + (gr-.5)*.25));
  roc = mix(roc, vec3(.34,.215,.11), smoothstep(.8,2.6,age + (fbm(p/6.)-.5)*.9));
  roc *= .78 + .45*gr;
  float cano = fbm(p/.9);
  vec3 vert = mix(vec3(.020,.078,.036), vec3(.150,.235,.062), smoothstep(.34,.7, fbm(p/4.+9.)));
  vert *= .65 + .8*cano;
  float fo = foret * smoothstep(.30,.62, foret*.55 + fbm(p/3.2+4.)*.75 - length(pente)*1.4);
  terre = mix(roc, vert, fo);
  float plage = smoothstep(19., 4., h + (fbm(p/1.7)-.5)*30.);
  terre = mix(terre, mix(vec3(.055,.048,.048), vec3(.52,.43,.28), smoothstep(.25,.9,age)), plage*.85);
  terre = terre*(soleil*lum*so*1.55 + ciel*(.45+.35*n.y));
  }
  if (mer > 0.) {
  float prof = max(-h, 0.);
  eau = fondMarin(prof);
  float relFond = dot(n, L)/max(L.y,.01);
  eau *= mix(1., clamp(.12+.90*relFond, .28, 2.1), smoothstep(10.,400.,prof));
  /* sable et corail vus à travers l'eau claire */
  float clair = exp(-prof/26.);
  vec3 sol = mix(vec3(.10,.085,.07), vec3(.55,.56,.40), smoothstep(.2,.8,age));
  sol = mix(sol, mix(vec3(.34,.38,.24), vec3(.10,.19,.13), smoothstep(.35,.75,fbm(p/1.9))), smoothstep(15.,90.,a.w)*.8);
  eau = mix(eau, sol*.55 + vec3(.008,.27,.29)*.85, clair*.9);
  float lagon = smoothstep(3.,8.,prof)*smoothstep(75.,35.,prof)*smoothstep(10.,80.,a.w + b.z*.4);
  eau = mix(eau, vec3(.045,.46,.43)*(1.+.25*br(p/1.7)), lagon*.6);
  /* courbes de niveau des fonds, très discrètes */
  float cn = abs(fract(a.x/1000.+.5)-.5)*1000.;
  float ep = epx;
  /* hors du champ calculé, la dernière maille se répète : ses courbes y deviendraient des traits droits */
  vec2 dansChamp = (w - uOrig)/uCote/uN, auBord = min(dansChamp, 1. - dansChamp);
  float champ = smoothstep(.005, .07, min(auBord.x, auBord.y));
  eau += vec3(.05,.10,.12) * (1.-smoothstep(0., ep*1.2, cn)) * smoothstep(120.,500.,prof) * .55 * champ;
  float large = smoothstep(.02,.09, length(vec2(hx,hz))/(2.*eps*1000.)); brise = smoothstep(40.,160.,a.w)*smoothstep(-16.,-4.,a.x)*large; }
  o = vec4(mix(terre, eau, mer), h); o2 = vec4(ombre, brise, mer, smoothstep(350.,1500., a.x)); }`;
  /* les couches vues de l'écran : la large dessous, puis la fine d'avant, puis la fine nouvelle */
  const COUCHES = `uniform sampler2D uS0, uS1, uS2, uF0, uF1, uF2; uniform vec4 uP0, uP1, uP2; uniform vec4 uG0, uG1, uG2;   // P : centre dans le repère de la plaque, km par point, présence ; G : taille, liseré
float ou(vec2 p, vec4 P, vec4 G, out vec2 u){ vec2 q = (p - P.xy)/P.z; u = vec2(q.x, -q.y)/G.xy + .5; vec2 d = (.5 - abs(u - .5))*G.xy; return P.w*smoothstep(1., G.z, min(d.x, d.y)); }
`;
  const C_LENT = `#version 300 es
` + TETE + COUCHES + `
void main(){ vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - .5*uRes, w = uCentre + px*uE, dirS = normalize(L0.xz), vent = vec2(uT*.55, uT*.22); float nu[2];
  for (int i = 0; i < 2; i++){ vec2 wn = w - (i == 0 ? vec2(0.) : dirS*11.), u; vec2 p = wn - vec2(10.,4.) - uD; float haut = 0., k = ou(p, uP0, uG0, u); haut = textureLod(uF0, u, 0.).a*k; k = ou(p, uP1, uG1, u); haut = mix(haut, textureLod(uF1, u, 0.).a, k); k = ou(p, uP2, uG2, u); haut = mix(haut, textureLod(uF2, u, 0.).a, k);
    vec2 q2 = (wn - vent)/vec2(30.,19.); q2 += .8*vec2(fbm(q2*1.3), fbm(q2*1.3+7.)); nu[i] = fbm(q2) + .20*fbm(q2*4.7) + .05*br(q2*19.) + haut*.20; }
  o = vec4(nu[0], nu[1], fbm(w/26. + vec2(uT*.008,0.)), fbm(w/61. + vec2(uT*.004, 2.))); }`;
  const C_VIVE = `#version 300 es
` + TETE + COUCHES + `uniform sampler2D uLent;
void main(){ vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - .5*uRes, w = uCentre + px*uE, p = w - uD, u;
  vec4 S = vec4(.004,.030,.076,-4700.), F = vec4(0.,0.,1.,0.); float k = ou(p, uP0, uG0, u); if (k > 0.){ S = mix(S, textureLod(uS0, u, 0.), k); F = mix(F, textureLod(uF0, u, 0.), k); }
  k = ou(p, uP1, uG1, u); if (k > 0.){ S = mix(S, textureLod(uS1, u, 0.), k); F = mix(F, textureLod(uF1, u, 0.), k); } k = ou(p, uP2, uG2, u); if (k > 0.){ S = mix(S, textureLod(uS2, u, 0.), k); F = mix(F, textureLod(uF2, u, 0.), k); }
  vec3 col = S.rgb; float h = S.a, ombre = F.r, mer = F.b, so = 1. - .72*ombre; vec4 lent = textureLod(uLent, gl_FragCoord.xy/uRes, 0.);
  if (mer > .002){ vec3 eau = col*(.90 + .20*lent.z);
    vec2 sn = px/uRes.y - vec2(-.5*uRes.x/uRes.y + .06, -.40), so2 = vec2(dot(sn, vec2(.82,.57)), dot(sn, vec2(-.57,.82))); float nappe = exp(-so2.x*so2.x*9. - so2.y*so2.y*60.);
    if (nappe > .004){ vec2 pl = px + w*.6; float grain = br(vec2(pl.x/26. + uT*.35, pl.y/5.5))*.62 + br(vec2(pl.x/11. - uT*.5, pl.y/3.2))*.48; eau += vec3(1.,.70,.40)*nappe*(.045 + .11*smoothstep(.55,.95, grain))*so; }
    eau += vec3(.004,.016,.034)*smoothstep(.35,.75, lent.w); eau *= mix(1., .55, ombre);
    if (h > -46. || F.g > .004){ float rivage = smoothstep(-46., -3., h)*mer, onde = .5+.5*sin(h*.23 + uT*1.5 + fbm(p/2.)*9.), ecume = rivage*smoothstep(.45,.95, onde*.65 + br(p/.5+uT*.3)*.55) + smoothstep(-13.,-1.,h)*mer*.55;
      ecume = max(ecume*.9, F.g*(.45+.55*fbm(p/1.4+uT*.12))*mer); eau = mix(eau, vec3(.86,.90,.86)*(.55+.45*so), clamp(ecume,0.,1.)*.82); }
    col = mix(col, eau, mer); }
  float r0 = length(w), pouls = .85+.15*sin(uT*1.3); if (r0 < 120.) col += vec3(1.,.33,.06)*(exp(-r0*r0/900.)*.085*pouls + exp(-r0*r0/70.)*.07)*mix(.45,1.,mer);
  if (uActif.z > 0. && length(w - uActif.xy) < 260.){
    vec2 d = w - uActif.xy; float r = length(d);
    float ang = atan(d.y, d.x);
    float aff = smoothstep(-900., 60., uActif.w);
    float bras = 1.-abs(2.*br(vec2(ang*3.4 + fbm(d/6.)*3., r/11. - uT*.05))-1.);
    float fil = smoothstep(.80,.985,bras) * smoothstep(26.,3.,r) * smoothstep(.8,3.,r) * smoothstep(.30,.62,fbm(d/5. - vec2(0.,uT*.12)));
    float crat = smoothstep(3.6,.6, r + (fbm(p*1.3+uT*.25)-.5)*3.2);
    float feu = (fil*1.3 + crat*(1.1+.5*br(d*2.+uT))) * uActif.z;
    vec3 lave = mix(vec3(.95,.16,.02), vec3(1.6,.95,.35), clamp(feu-.55,0.,1.));
    col = mix(col, lave, clamp(feu,0.,1.) * aff * (1.-mer*.6));
    col += vec3(1.,.36,.07) * (exp(-r*r/60.)*.42 + exp(-r*r/400.)*.10) * uActif.z * pouls * mix(.55,1.,aff);
    /* vapeur là où la lave touche l'eau */
    float cote = smoothstep(150.,0.,abs(h)) * smoothstep(30.,8.,r);
    float vap = smoothstep(.45,.85, fbm(w/3.4 - vec2(uT*.22, uT*.10))) * cote * aff;
    col = mix(col, vec3(.98,.84,.74), vap*.7);
    /* panache emporté par le vent (le borné à zéro : au loin en amont, exp(-le/9) déborderait et 0 × infini donne un pixel noir) */
    vec2 e = d - vec2(1.,.35)*0.; float le = max(dot(e, normalize(vec2(1.,.42))), 0.), tr = dot(e, normalize(vec2(-.42,1.)));
    float pan = smoothstep(0.,4.,le) * exp(-le/46.) * exp(-tr*tr/(5.+le*le*.07));
    pan *= smoothstep(.34,.80, fbm(vec2(le/7.-uT*.35, tr/4.5)));
    col = mix(col, mix(vec3(.56,.50,.50), vec3(.95,.62,.42), exp(-le/9.)), clamp(pan*1.6,0.,.85)*aff);
  }
  float nuage = smoothstep(.86,1.14, lent.x); col *= 1. - .30*smoothstep(.86,1.10, lent.y)*(1.-nuage); col = mix(col, mix(vec3(.50,.55,.68), vec3(1.10,.94,.78), smoothstep(.90,1.22, lent.x)), nuage*.52);
  vec2 s = px/uRes.y; col = mix(col, vec3(.045,.13,.25), smoothstep(.16,.62, -s.y)*.16); col *= 1. - .30*smoothstep(.40,.98, length(s*vec2(uRes.y/uRes.x*.75, .95)));
  col = col/(1.+col*.16); col = pow(clamp(col*1.12,0.,1.), vec3(.4545)); col += (h21(gl_FragCoord.xy+uT)-.5)/255.; o = vec4(col,1.); }`;

  const EN_COUCHES = [['relief', C_RELIEF, 'carte relief'], ['teinte', C_TEINTE, 'carte teinte'], ['lent', C_LENT, 'carte nuages'], ['vive', C_VIVE, 'carte']];
  const FS1 = `#version 300 es
` + TETE + CORPS;

  function creer(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 indisponible');
    let prog, U, vao, tA, tB, tl = 0, th = 0, dA, dB, P = {}, couches = [null, null, null], enCuisson = null, tampon = null, lent = null, debutFondu = -9;
    const geo = { x0: 0, z0: 0, l: 2, h: 2, cote: 1.5 };
    const C = IL.noyau.vgl(gl);
    const deux = C.caps.cible32 && C.caps.cible16;
    function monter() {
      couches = [null, null, null]; enCuisson = tampon = lent = null;
      if (deux) for (const [k, fs, nom] of EN_COUCHES) { P[k] = C.programme(VS, fs, nom); if (!P[k] && !gl.isContextLost()) throw new Error('carte : programme refusé'); }
      else { const X = C.programme(VS, FS1, 'carte'); if (!X && !gl.isContextLost()) throw new Error('carte : programme refusé'); prog = X && X.p; U = X ? X.u : {}; }
      vao = gl.createVertexArray(); tl = 0;
      const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); return t; };
      tA = tex(); tB = tex();
    }
    monter();
    /* une couche : teinte et altitude (S), ombre, brisant, mer et hauts sommets (F) */
    const reserve = [];
    function toile(w, h, garder) {
      const i = garder ? reserve.findIndex((c) => c.w === w && c.h === h) : -1; if (i >= 0) return reserve.splice(i, 1)[0];
      const c = { w, h, S: C.texture(w, h, { format: 'rgba16f' }), F: C.texture(w, h, { format: 'rgba8' }), f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.S.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, c.F.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); return c;
    }
    function jeter(c) { C.liberer(c.S); C.liberer(c.F); gl.deleteFramebuffer(c.f); }
    return {
      gl, monter,
      /* charge le champ (mètres ; âges déduits de ne et an), en entier ou rangée par rangée (j0 à j1) */
      charger(c, j0, j1) {
        const n = c.l * c.h; j0 = j0 || 0; j1 = j1 == null ? c.h : j1;
        if (!dA || dA.length !== n * 4) { dA = new Float32Array(n * 4); dB = new Float32Array(n * 4); }
        for (let k = j0 * c.l; k < j1 * c.l; k++) {
          const q = k * 4;
          dA[q] = c.fond[k] + c.roche[k] + c.sable[k] + c.recif[k] + c.lave[k];
          dA[q + 1] = c.roche[k]; dA[q + 2] = c.roche[k] > 1 ? (c.an - c.ne[k]) / 1e6 : 0; dA[q + 3] = c.recif[k];
          dB[q] = c.foret[k]; dB[q + 1] = c.chaleur[k]; dB[q + 2] = c.sable[k];
        }
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        for (const [t, d] of [[tA, dA], [tB, dB]]) {
          gl.bindTexture(gl.TEXTURE_2D, t);
          if (tl !== c.l || th !== c.h) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, c.l, c.h, 0, gl.RGBA, gl.FLOAT, null);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, j0, c.l, j1 - j0, gl.RGBA, gl.FLOAT, d.subarray(j0 * c.l * 4, j1 * c.l * 4));
        }
        tl = c.l; th = c.h; Object.assign(geo, { x0: c.x0 / 1000, z0: c.z0 / 1000, l: c.l, h: c.h, cote: c.cote / 1000 });
      },
      deux, get libre() { return !enCuisson; }, get large() { return couches[0]; }, get fine() { return couches[2]; },
      fondu: (t) => (t < debutFondu ? 1 : Math.min(1, (t - debutFondu) / 0.7)),
      /* une couche à peindre avec le champ présent : v = { x, z, e, dx, dz, w, h (points), large (vrai : la couche du dessous) } ; puis etape() jusqu'à ce qu'elle rende vrai */
      peindre(v) { const n = v.w * v.h / 1.45e6; enCuisson = Object.assign({ i: 0, r: Math.max(1, Math.ceil(n * 7)), t: Math.max(1, Math.ceil(n * 4)) }, v); },
      etape(t, tout) {
        const v = enCuisson; if (!v) return true;
        if (!tampon || tampon.w < v.w || tampon.h < v.h) { if (tampon) C.liberer(tampon); tampon = C.cible(v.w, v.h, { format: 'rg32f', filtre: 'proche' }); }
        if (!v.c) v.c = toile(v.w, v.h, v.large ? 0 : 1);
        do {
          const rel = v.i < v.r, i = rel ? v.i : v.i - v.r, n = rel ? v.r : v.t, y0 = Math.floor(v.h * i / n), y1 = Math.floor(v.h * (i + 1) / n), p = rel ? P.relief : P.teinte;
          gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, rel ? tampon.f : v.c.f); gl.viewport(0, 0, v.w, v.h); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, v.w, y1 - y0);
          C.utiliser(p, { uA: tA, uB: tB, uH: tampon, uOrig: [geo.x0, geo.z0], uN: [geo.l, geo.h], uCote: geo.cote, uD: [v.dx, v.dz], uCentre: [v.x, v.z], uE: v.e, uL: [v.w, v.h], uRes: [v.w, v.h] });
          gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); v.i++;
        } while (tout && v.i < v.r + v.t);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (v.i < v.r + v.t) return false;
        const c = v.c; Object.assign(c, { px: v.x - v.dx, pz: v.z - v.dz, e: v.e, t }); enCuisson = null;
        if (v.large) { if (couches[0]) jeter(couches[0]); couches[0] = c; } else { if (couches[1]) reserve.push(couches[1]); couches[1] = couches[2]; couches[2] = c; debutFondu = tout ? t - 9 : t; if (tout && couches[1]) { reserve.push(couches[1]); couches[1] = null; } }
        while (reserve.length > 1) jeter(reserve.shift());
        return true;
      },
      /* oublie les couches (autre histoire, autre monde) */
      oublier() { enCuisson = null; for (let i = 0; i < 3; i++) { if (couches[i]) jeter(couches[i]); couches[i] = null; } },
      /* s = { x, z (km au centre), e (km par pixel du canvas), t, dx, dz, actif:[x,z,vigueur,alt] } */
      dessiner(s) {
        const W = canvas.width, H = canvas.height; gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        if (!deux) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(prog);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.uniform1i(U.uB, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.uniform1i(U.uA, 0);
          gl.uniform2f(U.uRes, W, H); gl.uniform2f(U.uOrig, geo.x0, geo.z0); gl.uniform2f(U.uN, geo.l, geo.h); gl.uniform1f(U.uCote, geo.cote); gl.uniform2f(U.uD, s.dx, s.dz); gl.uniform2f(U.uCentre, s.x, s.z); gl.uniform1f(U.uE, s.e); gl.uniform1f(U.uT, s.t % 4000); gl.uniform4fv(U.uActif, s.actif || [0, 0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3); return;
        }
        const lw = Math.ceil(W / 3), lh = Math.ceil(H / 3); if (!lent || lent.w !== lw || lent.h !== lh) { if (lent) C.liberer(lent); lent = C.cible(lw, lh, { format: 'rgba16f' }); }
        const u = { uD: [s.dx, s.dz], uCentre: [s.x, s.z], uT: s.t % 4000, uActif: s.actif || [0, 0, 0, 0] }, k = Math.min(1, Math.max(0, s.t < debutFondu ? 1 : (s.t - debutFondu) / 0.7)), vide = couches.find((c) => c);
        couches.forEach((c, i) => { const q = c || vide; if (!q) return; u['uS' + i] = q.S; u['uF' + i] = q.F; u['uP' + i] = [q.px, q.pz, q.e, c ? (i === 2 ? (couches[1] ? k * k * (3 - 2 * k) : 1) : 1) : 0]; u['uG' + i] = [q.w, q.h, 9, 0]; });
        if (!vide) { u.uP0 = u.uP1 = u.uP2 = [0, 0, 1, 0]; u.uG0 = u.uG1 = u.uG2 = [1, 1, 9, 0]; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, lent.f); gl.viewport(0, 0, lw, lh); C.utiliser(P.lent, Object.assign({}, u, { uRes: [lw, lh], uE: s.e * W / lw })); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); C.utiliser(P.vive, Object.assign(u, { uRes: [W, H], uE: s.e, uLent: lent })); gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      detruire() { C.toutLiberer(); if (prog) gl.deleteProgram(prog); gl.deleteTexture(tA); gl.deleteTexture(tB); gl.deleteVertexArray(vao); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }
  IL.carte = { creer, programmes: () => EN_COUCHES.map((x) => [VS, x[1], x[2]]) };
})(window.IL);
