/*
 * L'Eau — le rendu de l'eau du laboratoire (WebGL 2, lumière linéaire). Global `EAU_LABO_GL`. Script classique ; dépend de la brique `gl`.
 *
 *   EAU_LABO_GL.croisee(champ)  → { cv, dessiner(l, h, vue), sol(px, py), ecran(x, y, z), detruire() } | null
 *       La Mer croisée et le Piano des marées : un maillage projeté depuis l'écran, soulevé par le MÊME champ que les flotteurs (CrossSeaField.sample),
 *       pentes exactes par pixel, clapot filtré à la distance, reflet du ciel (Fresnel), lumière qui traverse les crêtes, moutons là où deux crêtes se rencontrent.
 *   EAU_LABO_GL.goutte(sol)     → même contrat, avec uv(px, py) et ecranUV(u, v) : une cuve de verre d'eau sur une table, relief lu dans le calcul,
 *       caustiques par déformation d'une grille (aire du faisceau au sol, principe d'Evan Wallace), cloisons en relief.
 *   null sans WebGL 2 : les vues gardent leur dessin 2D.
 * Rien n'est simulé ici : le dessin lit le champ.
 */
(function (g) {
  'use strict';
  const V3 = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
  const HASARD = `
uniform sampler2D uBruit;   // bruit cuit une fois (période 16) : r = quatre octaves, g = une seule ; une lecture au lieu de seize tirages
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float br(vec2 p){ return texture(uBruit,p/16.).g; }
float fbm(vec2 p){ return texture(uBruit,p/16.).r; }
vec3 developper(vec3 c){ c = max(c,0.); c = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.), vec3(1./2.2)); }
`;
  const FS_BRUIT = V3 + `in vec2 vUv; out vec4 o;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float b(vec2 p, float m){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 j = mod(i+1.,m); i = mod(i,m); return mix(mix(h(i),h(vec2(j.x,i.y)),f.x),mix(h(vec2(i.x,j.y)),h(j),f.x),f.y); }
void main(){ vec2 p = vUv*16.; o = vec4(b(p,16.)*.5+b(p*2.+3.,32.)*.25+b(p*4.+7.,64.)*.125+b(p*8.+1.,128.)*.0625, b(p+5.,16.), 0., 1.); }`;
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  /* caméra : œil, axes, demi-ouverture (tangentes), décalage du centre ; projection et rayon, côté page */
  function camera(oeil, cible, haut, tan, l, h, dec) {
    const av = norm([cible[0] - oeil[0], cible[1] - oeil[1], cible[2] - oeil[2]]), dr = norm(croix(av, haut)), ht = croix(dr, av);
    const ty = tan, tx = tan * l / h; dec = dec || [0, 0];
    return {
      oeil, av, dr, ht, tx, ty, dec, l, h,
      ecran(x, y, z) { const d = [x - oeil[0], y - oeil[1], z - oeil[2]], w = pt(d, av); if (w < 0.05) return null; return { px: ((pt(d, dr) / w / tx + dec[0]) * 0.5 + 0.5) * l, py: (0.5 - (pt(d, ht) / w / ty + dec[1]) * 0.5) * h, w, e: h / (2 * ty * w) }; },
      sol(px, py, y0) { const a = (px / l * 2 - 1 - dec[0]) * tx, b = (1 - py / h * 2 - dec[1]) * ty, d = [0, 1, 2].map((i) => av[i] + dr[i] * a + ht[i] * b); if (d[1] > -1e-4) return null; const t = ((y0 || 0) - oeil[1]) / d[1]; return { x: oeil[0] + d[0] * t, z: oeil[2] + d[2] * t }; },
      u: { uOeil: oeil, uAv: av, uDr: dr, uHt: ht, uTan: [tx, ty], uDec: dec }
    };
  }
  const CAM = 'uniform vec3 uOeil, uAv, uDr, uHt; uniform vec2 uTan, uDec;\n'
    + 'vec3 rayon(vec2 n){ n -= uDec; return uAv + uDr*n.x*uTan.x + uHt*n.y*uTan.y; }\n'
    + 'vec4 projeter(vec3 p){ vec3 d = p-uOeil; float w = dot(d,uAv); return vec4(dot(d,uDr)/uTan.x + uDec.x*w, dot(d,uHt)/uTan.y + uDec.y*w, w*.998-.05, w); }\n';

  /* ───────────────────────── la mer ───────────────────────── */
  const KS = 0.52, RELIEF = 0.34, RAY = 0.56;   // KS : celui de CrossSeaField.sample ; RELIEF : les hauteurs (m) dans l'unité du plan (~5 m), exagérées 1,5 fois
  const CIEL = `
uniform float uCrep; uniform vec3 uS;
vec3 ciel(vec3 d, float flou, float nuages){
  float h = max(d.y, 0.), a = max(dot(d,uS), 0.);
  vec3 zen = mix(vec3(.050,.135,.32), vec3(.010,.016,.070), uCrep), mil = mix(vec3(.24,.33,.44), vec3(.13,.085,.19), uCrep), hor = mix(vec3(1.05,.58,.27), vec3(.85,.26,.13), uCrep);
  vec3 c = mix(mil, zen, smoothstep(.05,.62,h)); c = mix(hor, c, smoothstep(-.02, .24+flou*.3, h));
  float cote = .5+.5*dot(normalize(d.xz+1e-5), normalize(uS.xz)); c *= mix(.62, 1.12, cote*cote);
  vec3 so = mix(vec3(1.,.72,.40), vec3(1.,.42,.17), uCrep);
  c += so*(pow(a,6.)*.30 + pow(a,60.)*.7*(1.-flou) + pow(a,700.)*2.2*(1.-flou));
  if (nuages > .5){ vec2 q = d.xz/(h+.11); float n = fbm(q*vec2(.55,1.5)+vec2(3.1,0.)), m = smoothstep(.50,.78,n)*smoothstep(.015,.10,h)*smoothstep(.75,.25,h);
    c = mix(c, mix(vec3(.62,.50,.46), vec3(.20,.10,.15), uCrep)*(.55+.5*cote) + so*pow(a,5.)*1.1, m*.72); }
  return c; }
`;
  const CHAMP = `
uniform vec4 uW1, uW2;   // direction (x, z), pulsation, hauteur
uniform vec4 uDigue; uniform vec3 uDigue2; uniform float uT;   // x, z, demi-longueur, angle ; présente, île, —
float passe(vec2 p, vec2 k){
  if (uDigue2.x < .5) return 1.;
  vec2 d = p-uDigue.xy;
  if (uDigue2.y > .5){ float al = dot(d,k), pe = abs(-d.x*k.y+d.y*k.x), r = uDigue.z*.92; return 1.-.88*clamp((r-pe)/.45,0.,1.)*smoothstep(-.1,.5,al); }
  vec2 s = vec2(cos(uDigue.w),sin(uDigue.w)), a = uDigue.xy-s*uDigue.z, sd = 2.*uDigue.z*s; float den = -k.x*sd.y+k.y*sd.x; if (abs(den) < 1e-5) return 1.;
  float t = ((a.x-p.x)*sd.y-(a.y-p.y)*sd.x)/den, u = -((a.x-p.x)*k.y-(a.y-p.y)*k.x)/den;
  return 1.-.88*clamp(min(u+.05,1.05-u)/.16,0.,1.)*exp(-max(t,0.)*.05)*smoothstep(.0,.25,t);
}
// hauteur (m) et pentes d'une houle ; fp : taille du pixel au sol (les vagues plus courtes que lui s'effacent)
vec3 onde(vec4 w, vec2 p, float t, float fp){
  float k = w.z*w.z*${KS}, f = k*dot(p,w.xy)-w.z*t, a = w.w*passe(p,w.xy)*exp(-k*k*fp*fp*.30);
  return vec3(a*(sin(f)+.18*sin(2.*f)), a*k*(cos(f)+.36*cos(2.*f))*w.xy);
}
vec3 mer(vec2 p, float t, float fp){ return onde(uW1,p,t,fp)+onde(uW2,p,t,fp); }
`;
  const VS_MER = V3 + CAM + CHAMP + `uniform vec2 uGrille; uniform vec2 uBande; out vec2 vP; out float vH;
void main(){ int c = gl_VertexID/2, r = gl_InstanceID + (gl_VertexID&1); vec2 n = vec2((float(c)/uGrille.x*2.-1.)*1.18, mix(uBande.x,uBande.y,float(r)/uGrille.y));
  vec3 d = rayon(n); float s = uOeil.y/max(-d.y,1e-4); vec2 p = uOeil.xz+d.xz*s;
  float pas = s*(uBande.y-uBande.x)/uGrille.y*uTan.y/max(-normalize(d).y,.02);   // écart entre deux rangées, au sol
  float h = mer(p,uT,pas*.8).x; vP = p; vH = h; gl_Position = projeter(vec3(p.x,h*${RELIEF},p.y)); }`;
  const FS_MER = V3 + `in vec2 vP; in float vH; out vec4 o;` + CAM + CHAMP + HASARD + CIEL + `
uniform vec4 uFlo[10]; uniform vec3 uTeinte[10]; uniform float uNF, uBrume;
void main(){
  vec2 p = vP; float fp = max(length(dFdx(p)), length(dFdy(p))); fp = min(fp, 40.);
  float dist = length(vec3(p.x,0.,p.y)-uOeil);
  vec3 m = mer(p,uT,fp); vec2 g = m.yz*${RELIEF};
  // le clapot du vent : neuf trains courts, plus vifs sous les risées, qui s'effacent à la distance (leur pente va alors dans la rugosité)
  float ris = .45+.9*fbm(p*.16+uT*vec2(.05,.02)), perdu = 0.; vec2 q = p + .35*vec2(br(p*.9+3.), br(p*.9+11.)) + .09*vec2(br(p*3.7+1.), br(p*3.7+8.));
  for (int i=0;i<9;i++){ float k = 2.6*pow(1.60,float(i)), an = .9+2.1*(h1(vec2(float(i),4.7))-.5); vec2 d = vec2(cos(an),sin(an)); float a = (i<2?.05:.074)*ris; if (k*fp > 3.2){ perdu += a*a*.5; continue; }
    float f = k*dot(q,d)-sqrt(k/${KS})*uT*.8+float(i)*2.4, e = exp(-k*k*fp*fp*.30); g += d*cos(f)*a*e; perdu += a*a*.5*(1.-e*e); }
  { float k1 = uW1.z*uW1.z*${KS}, k2 = uW2.z*uW2.z*${KS}, a1 = uW1.w*k1*${RELIEF}, a2 = uW2.w*k2*${RELIEF}; perdu += .35*(a1*a1*(1.-exp(-k1*k1*fp*fp*.6)) + a2*a2*(1.-exp(-k2*k2*fp*fp*.6))); }
  // anneaux des flotteurs qui viennent de sonner
  for (int i=0;i<10;i++){ if (float(i) >= uNF) break; if (uFlo[i].w < .02) continue; vec2 d = p-uFlo[i].xy; float r = length(d)+1e-4, ag = (1.-uFlo[i].w)*1.6; float env = uFlo[i].w*exp(-pow((r-.5-ag)*2.6,2.)); g += d/r*cos((r-ag)*15.)*.30*env; }
  vec3 P = vec3(p.x, vH*${RELIEF}, p.y), V = normalize(uOeil-P), N = normalize(vec3(-g.x,1.,-g.y));
  float cv = dot(N,V); if (cv < .02){ N = normalize(N+V*(.02-cv)); cv = .02; }
  float rug = sqrt(perdu);
  float F = .02+.98*pow(1.-cv,5.); F = mix(F, F*.62, smoothstep(.0,.25,rug));
  vec3 R = reflect(-V,N); R.y = abs(R.y)+rug*.55; R = normalize(R); vec3 refl = ciel(R, clamp(rug*2.2,0.,.8), 0.);
  // la lumière dans l'eau : sombre dans les creux, vert d'eau là où le soleil traverse une crête mince
  float ht = m.x/max(.2,uW1.w+uW2.w), face = clamp(dot(N.xz,-uS.xz)*1.6+.35,0.,1.), dos = pow(clamp(dot(-V.xz,normalize(uS.xz))*.5+.5,0.,1.),2.);
  float lum = mix(1.,.34,uCrep);
  vec3 prof = mix(vec3(.004,.046,.088), vec3(.008,.080,.112), smoothstep(-.8,.8,ht))*(.45+1.2*lum);   // bleu profond, éclairé par tout le ciel
  vec3 trans = vec3(.020,.225,.215)*pow(clamp(ht*.55+.42,0.,1.),2.)*(.35+.9*dos)*lum*1.1 + vec3(.30,.13,.03)*pow(clamp(ht*.5+.3,0.,1.),5.)*dos*.5;
  vec3 c = (prof+trans*face)*(1.-F) + refl*F;
  // le soleil sur l'eau : éclats serrés de près, colonne large au loin
  { float s2 = .0011+perdu*2.4; vec3 H = normalize(V+uS); float th = (1.-dot(N,H)*dot(N,H))/max(dot(N,H)*dot(N,H),.01); float D = exp(-min(th/s2,40.))/s2; vec3 so = mix(vec3(1.,.74,.42), vec3(1.,.44,.18), uCrep);
    c += so*min(D*.055*(.03+.97*pow(1.-max(dot(H,V),0.),5.)), 7.)*lum; }
  // moutons : l'écume naît où les deux houles s'ajoutent, puis traîne derrière la crête
  float ec = 0., tot = max(.35, uW1.w+uW2.w);
  if (fp < .5 && ht > -.35 && tot > .55){ float se = .66+.40*br(p*.55); for (int i=0;i<4;i++){ float ta = float(i)*.30; float h = mer(p,uT-ta,0.).x; ec += smoothstep(se,1.14,h/tot)*(1.-float(i)*.24)*(i==0?1.:.8); } }
  ec *= smoothstep(.55,.95,tot)*(1.-smoothstep(.15,.5,fp));
  if (uDigue2.x > .5){ vec2 d = p-uDigue.xy; float s; if (uDigue2.y > .5) s = length(d)-uDigue.z*.86; else { vec2 ax = vec2(cos(uDigue.w),sin(uDigue.w)); s = length(d-ax*clamp(dot(d,ax),-uDigue.z,uDigue.z))-.30; }
    ec += smoothstep(.42,.0,s+.14*sin(uT*1.7+p.x*3.)-m.x*.12)*.9; }
  { vec2 a = p*2.3-uT*vec2(.05,.03); a += .8*vec2(br(a*1.7),br(a*1.7+9.)); float n = fbm(a)*.45+fbm(a*3.7+5.)*.33+br(a*15.)*.22; float t = clamp(ec*1.15,0.,1.2); float dent = smoothstep(.80-t*.50, .98-t*.34, n);
    // et la dentelle qui reste des moutons d'avant : de fines veines, à peine blanches
    float v = 1.-smoothstep(0.,.055,abs(fbm(p*1.1+vec2(uT*.03,0.)+.6*br(p*2.7))-.47)); dent = max(dent, v*.34*smoothstep(.45,.7,br(p*.33+2.))*(1.-smoothstep(.02,.09,fp))*(.5+n)*smoothstep(.55,.95,tot)); t = max(t,dent*.8);
    vec3 bl = mix(vec3(.95,.84,.74), vec3(.42,.30,.34), uCrep)*(.42+.5*max(dot(N,uS),0.)+.35*N.y); c = mix(c, bl*.9, dent*clamp(t*1.6,0.,.92)); }
  // les flotteurs : ombre au contact, et leur lumière sur l'eau quand ils sonnent
  for (int i=0;i<10;i++){ if (float(i) >= uNF) break; vec2 d = p-uFlo[i].xy; float r = length(d); c *= 1.-.45*exp(-max(r-.46,0.)*9.); if (uFlo[i].w < .02) continue;
    vec3 L = normalize(vec3(uFlo[i].x,uFlo[i].z+.25,uFlo[i].y)-P); c += uTeinte[i]*(uFlo[i].w*uFlo[i].w)*(.30/(.35+r*r*2.2) + 1.6*pow(max(dot(R,L),0.),26.)*F*3.); }
  // l'air : le lointain prend la couleur de l'horizon
  vec3 dv = -V; c = mix(c, ciel(normalize(vec3(dv.x,.012,dv.z)),.5,0.), 1.-exp(-dist*uBrume));
  o = vec4(developper(c*.62), 1.);
}`;
  const FS_CIEL = V3 + 'in vec2 vUv; out vec4 o;' + CAM + HASARD + CIEL + `
void main(){ vec3 d = normalize(rayon(vUv*2.-1.)); vec3 c = ciel(d,0.,1.); float a = acos(clamp(dot(d,uS),-1.,1.));
  c += mix(vec3(9.,7.2,4.8), vec3(8.,3.2,1.2), uCrep)*smoothstep(.034,.029,a); o = vec4(developper(c*.62)+(h1(gl_FragCoord.xy)-.5)/255., 1.); }`;
  /* la digue de rochers, ou l'îlot */
  const VS_ROC = V3 + CAM + HASARD + `uniform vec4 uDigue; uniform vec3 uDigue2; out vec3 vP; out vec2 vL;
float roc(vec2 q){ vec2 i = floor(q), f = fract(q); float b = 9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = vec2(x,y); vec2 r = c+vec2(h1(i+c),h1(i+c+7.7))*.8-f; b = min(b,dot(r,r)); } return sqrt(b); }
void main(){ int c = gl_VertexID/2, r = gl_InstanceID+(gl_VertexID&1); vec2 n = vec2(float(c)/64., float(r)/40.)*2.-1.; vec3 p;
  if (uDigue2.y > .5){ float R = uDigue.z*1.0; vec2 q = n*R*1.15; float d = length(q)/R; q *= 1.+.10*sin(atan(q.y,q.x)*3.+1.); p = vec3(uDigue.x+q.x, .62*pow(max(0.,1.-d*d),.8)-.10 + .20*(1.-roc(q*3.2))*smoothstep(1.1,.3,d)-.06, uDigue.y+q.y); vL = vec2(d,1.); }
  else { vec2 ax = vec2(cos(uDigue.w),sin(uDigue.w)), tr = vec2(-ax.y,ax.x); float l = uDigue.z+.30, x = n.x*l, bout = clamp((l-abs(x))/.45,0.,1.), z = n.y*.52*sqrt(bout*(2.-bout)); vec2 q = uDigue.xy+ax*x+tr*z;
    float s = abs(n.y); p = vec3(q.x, (.40*(1.-s*s)*bout + .22*(1.-roc(vec2(x,n.y*.5)*3.4)) - .16), q.y); vL = vec2(s,0.); }
  vP = p; gl_Position = projeter(p); }`;
  const FS_ROC = V3 + 'in vec3 vP; in vec2 vL; out vec4 o;' + CAM + HASARD + CIEL + `
void main(){ vec3 N = normalize(cross(dFdx(vP),dFdy(vP))); vec3 V = normalize(uOeil-vP); if (dot(N,V) < 0.) N = -N; if (N.y < 0.) N.y *= -1.;
  float n = fbm(vP.xz*9.), n2 = br(vP.xz*42.); N = normalize(N+.35*vec3(n2-.5,0.,br(vP.zx*42.)-.5));
  vec3 a = mix(vec3(.11,.095,.085), vec3(.30,.27,.235), n*.8+.2*n2); float her = vL.y*smoothstep(.75,.25,vL.x+.3*(n-.5)); a = mix(a, vec3(.075,.115,.035)*(.6+n2*.8), her*.9);
  float mouille = smoothstep(.12,-.02,vP.y+.05*n); a *= mix(1.,.38,mouille);
  vec3 so = mix(vec3(1.,.74,.45), vec3(1.,.44,.20), uCrep)*mix(2.0,.7,uCrep);
  vec3 c = a*(so*max(dot(N,uS),0.) + ciel(vec3(0.,1.,0.),.8,0.)*(.7+.5*N.y) + ciel(normalize(vec3(uS.x,.15,uS.z)),.8,0.)*.35); c += mouille*.25*ciel(reflect(-V,N),.4,0.)*pow(1.-max(dot(N,V),0.),3.);
  if (vP.y < -.06) discard; o = vec4(developper(c*.62),1.); }`;
  /* les flotteurs : des boules de verre soufflé, comme celles des filets de pêche ; elles s'allument quand elles sonnent */
  const VS_FLO = V3 + CAM + `uniform vec4 uFlo[10]; uniform vec3 uTeinte[10]; uniform float uMuet[10]; uniform float uR; out vec3 vC, vW; out vec3 vT; out float vG, vM;
void main(){ vec2 k = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; vec4 f = uFlo[gl_InstanceID]; vC = vec3(f.x,f.z+uR*.30,f.y); vW = vC+(uDr*k.x+uHt*k.y)*uR*2.6; vT = uTeinte[gl_InstanceID]; vG = f.w; vM = uMuet[gl_InstanceID]; gl_Position = projeter(vW); }`;
  const FS_FLO = V3 + 'in vec3 vC, vW, vT; in float vG, vM; out vec4 o; uniform float uR;' + CAM + HASARD + CIEL + `
void main(){ vec3 d = normalize(vW-uOeil), oc = uOeil-vC; float b = dot(oc,d), h = b*b-dot(oc,oc)+uR*uR; float rr = sqrt(max(dot(oc,oc)-b*b,0.))/uR;
  vec3 hal = vT*(vG*vG)*.55*exp(-max(rr-1.,0.)*3.2)*(1.-smoothstep(1.7,2.5,rr));
  float px = fwidth(rr), bord = smoothstep(1.+px,1.-px,rr);
  if (bord <= 0.){ vec3 e = developper(hal*.8); o = vec4(e,0.); return; }
  float t = -b-sqrt(max(h,0.)); vec3 P = uOeil+d*t, N = (P-vC)/uR, V = -d; float cv = clamp(dot(N,V),0.,1.);
  float F = .04+.96*pow(1.-cv,5.); vec3 vert = mix(vec3(.05,.30,.26), vT*.35, .35);
  vec3 De = refract(d,N,.67); vec3 der = ciel(normalize(vec3(De.x,abs(De.y)*.6+.05,De.z)),.5,0.);
  float ep = pow(1.-cv,1.5);                                     // le verre est plus épais au bord : la teinte s'y rassemble
  vec3 c = der*mix(vec3(.62,.82,.76), vert*1.3, ep)*.75 + vert*.18*(1.-uCrep*.6);
  c += pow(max(dot(N,normalize(uS-d)),0.),180.)*vec3(5.,3.6,2.2)*(1.-.5*uCrep) + pow(max(dot(reflect(d,N),normalize(vec3(-.4,.8,-.3))),0.),30.)*.12;
  c += vT*(vG*vG*2.6+.06)*(.35+.9*pow(cv,2.)) ; c += vT*vG*vG*1.6*exp(-dot(P-vC,P-vC)/(uR*uR)*.0);
  c = c*(1.-F)+ciel(normalize(reflect(d,N)*vec3(1.,1.,1.)+vec3(0.,.02,0.)),.1,0.)*F;
  // le cordage de chanvre qui la ceint
  float eq = abs(N.y+.05*sin(atan(N.z,N.x)*3.)), co = smoothstep(.13,.09,eq), me = abs(sin(atan(N.z,N.x)*2.)), cm = smoothstep(.10,.05,me*length(N.xz))*step(N.y,.93); float cc = max(co,cm*.0);
  float tor = .6+.4*sin(atan(N.z,N.x)*46.+N.y*60.); c = mix(c, vec3(.30,.21,.12)*tor*(.35+1.1*max(dot(N,uS),0.)+.4*N.y+.25)*mix(1.2,.5,uCrep)+vT*vG*vG*.6, cc*.95);
  c = mix(c, vec3(dot(c,vec3(.3,.5,.2)))*vec3(.45,.55,.6), vM*.75);
  // sous la flottaison, l'eau la mange
  float s = smoothstep(.02,-.55*uR,P.y-(vC.y-uR*.30)); float al = bord*(1.-.92*s); vec3 e = developper(c*.62);
  o = vec4(e*al+developper(hal*.8)*(1.-al), al); }`;

  const TEINTES = [[1, .42, .16], [1, .58, .18], [1, .74, .26], [.72, .86, .30], [.34, .88, .50], [.26, .82, .86], [.32, .62, 1], [.50, .48, 1], [.78, .44, 1], [1, .42, .68]];

  function contexte(nom, sources, surRetour) {
    if (!g.VGL) return null;
    const cv = document.createElement('canvas');
    // pas d'échantillons multiples : la mer est lissée en une passe, la goutte est un plein écran calculé par pixel
    const C = g.VGL.creer(cv, { alpha: false, antialias: false, preserve: true, depth: false, nom, restaure: () => { monter(); surRetour && surRetour(); } });
    if (!C) return null;
    const P = {};
    function monter() {
      for (const k in sources) P[k] = C.programme(sources[k][0], sources[k][1], nom + ' ' + k);
      const b = C.programme(null, FS_BRUIT, nom + ' bruit'), t = C.cible(512, 512, { format: 'rgba8', repete: true }); if (!b || !t) return;
      C.passe(b, t, {}); const gl = C.gl; gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P.bruit = t;
    }
    monter();
    for (const k in sources) if (!P[k]) { C.garde && C.garde.detruire(); C.toutLiberer(); C.forcerPerte(); return null; }
    let mort = false;
    return { cv, C, P, detruire() { if (mort) return; mort = true; if (C.garde) C.garde.detruire(); C.perdu = true; C.toutLiberer(); try { C.forcerPerte(); } catch (e) { /* rien */ } cv.width = cv.height = 1; },
      // définition : 1 million de pixels au plus ; la qualité automatique (échelle) la baisse encore ; paliers francs pour ne pas réallouer sans cesse
      tailler(l, h, ech) { const k = Math.min(1, Math.sqrt(1.0e6 / Math.max(1, l * h))) * Math.max(0.5, Math.min(1, ech || 1)); const a = Math.max(8, Math.round(l * k / 8) * 8), b = Math.max(8, Math.round(h * k / 8) * 8); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } } };
  }

  function croisee(champ) {
    const X = contexte('mer croisée', { lisse: [null, g.EAU_LISSE.FS], ciel: [null, FS_CIEL], mer: [VS_MER, FS_MER], roc: [VS_ROC, FS_ROC], flo: [VS_FLO, FS_FLO] }, () => { sc = null; }); if (!X) return null;
    const { C, P, cv } = X, gl = C.gl, flo = new Float32Array(40), tei = new Float32Array(30), mu = new Float32Array(10);
    TEINTES.forEach((t, i) => tei.set(t, i * 3));
    let cam = null, sc = null;   // sc : la cible à un échantillon, lissée en une passe à l'écran
    // trois regards : au ras de l'eau (la mer croisée), penché sur les flotteurs (le piano), à la verticale (le damier vu du ciel)
    function viser(l, h) {
      const p = l / h, piano = champ.mode === 'piano';
      if (champ.view === 'top') { const demi = Math.max(6.7 / p, piano ? 4.6 : 5.2), H = demi / 0.42; cam = camera([0, H, 0.001], [0, 0, 0], [0, 0, -1], 0.42, l, h); }
      else if (piano) { const demi = Math.max(6.9, 5.2 * p), D = demi / (0.36 * p), a = 0.60; cam = camera([0, D * Math.sin(a), D * Math.cos(a)], [0, 0, 0], [0, 1, 0], 0.36, l, h, [0, p < 1 ? 0.05 : -0.05]); }
      else { const tan = p < 1 ? 0.56 : 0.44, b = 0.03 * Math.sin(champ.time * 0.31); cam = camera([0, 1.55 + b, 9.5], [0, 1.55 + b - (p < 1 ? 0.13 : 0.11), 8.5], [0.006 * Math.sin(champ.time * 0.23), 1, 0], tan, l, h, [0, 0]); }
      return cam;
    }
    return {
      cv, TEINTES,
      sol(px, py) { return cam ? cam.sol(px, py, 0) : null; }, ecran(x, y, z) { return cam ? cam.ecran(x, y * RELIEF, z) : null; }, rayon: RAY,
      dessiner(l, h, ech) {
        if (C.perdu) return false;
        X.tailler(l, h, ech); viser(l, h);
        const d = champ.dusk, alt = (7.5 - 5.2 * d) * Math.PI / 180, az = champ.mode === 'piano' ? -0.45 : 0.17, verticale = champ.view === 'top' ? 3.2 : champ.mode === 'piano' ? 1.8 : 1, as = Math.min(0.5, alt * verticale);
        const S = [Math.sin(az) * Math.cos(as), Math.sin(as), -Math.cos(az) * Math.cos(as)];
        // le calcul a z vers le bas de l'écran (vue verticale) ; ici aussi : même repère
        const onde = (w) => { const r = w.dirDeg * Math.PI / 180; return [Math.cos(r), Math.sin(r), 2 * Math.PI / Math.max(1.2, w.period), w.amp]; };
        const nf = champ.mode === 'piano' && champ.keysVisible ? champ.floats.length : 0;
        const ordre = champ.floats.slice(0, nf).sort((a, b) => cam.av[2] < -0.05 ? a.z - b.z : 0);
        ordre.forEach((f, i) => { flo[i * 4] = f.x; flo[i * 4 + 1] = f.z; flo[i * 4 + 2] = f.y * RELIEF; flo[i * 4 + 3] = Math.max(0, Math.min(1, f.glow)); tei.set(TEINTES[f.idx], i * 3); mu[i] = f.mutedByDike || (champ.soloIndex >= 0 && champ.soloIndex !== f.idx) ? 1 : 0; });
        const D = champ.dike, U = Object.assign({ uBruit: P.bruit, uT: champ.time % 7200, uCrep: d, uS: S, uW1: onde(champ.w1), uW2: onde(champ.w2), uDigue: [D.x, D.z, D.halfLen, D.angleDeg * Math.PI / 180], uDigue2: [D.enabled ? 1 : 0, champ.layout === 'island' ? 1 : 0, 0], uFlo: flo, uTeinte: tei, uMuet: mu, uNF: nf, uR: RAY, uBrume: champ.view === 'top' ? 0.0004 : champ.mode === 'piano' ? 0.0003 : 0.0055 }, cam.u);
        if (!sc || sc.w !== cv.width || sc.h !== cv.height) { if (sc) C.liberer(sc); sc = C.cible(cv.width, cv.height, { format: 'rgba8', profondeur: true }); }
        gl.disable(gl.BLEND); C.versCible(sc); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
        C.passe(P.ciel, sc, U);
        // (la passe du ciel laisse lié le tableau de sommets vide de `gl` : les grilles se dessinent sans tampon)
        // le haut de la nappe : juste sous l'horizon (ou le haut de l'écran si l'on regarde vers le bas)
        const pente = cam.ht[1], hz = pente > 1e-3 ? -cam.av[1] / (pente * cam.ty) + cam.dec[1] : 9, haut = Math.min(1.12, hz - 0.0035), bas = -1.45, NC = 84, NR = 120;
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); C.versCible(sc);
        C.utiliser(P.mer, Object.assign({ uGrille: [NC, NR], uBande: [bas, haut] }, U)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (NC + 1) * 2, NR);
        if (D.enabled) { C.utiliser(P.roc, U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 130, 40); }
        if (nf) { gl.depthMask(false); C.melange('premult'); C.utiliser(P.flo, U); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nf); gl.disable(gl.BLEND); gl.depthMask(true); }
        gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
        C.passe(P.lisse, null, { u_img: sc, u_px: [1 / cv.width, 1 / cv.height] });   // à l'écran, bords adoucis
        return true;
      },
      detruire: X.detruire, _C: C
    };
  }

  /* ───────────────────────── la cuve de la Goutte retrouvée ───────────────────────── */
  // Repère : la cuve couvre [−ax, ax] × [−az, az], l'eau à y = 0, le fond à −P, le bord à +B. (u, v) du calcul → (x, z), tournés d'un quart en portrait.
  const PROF = 0.17, BORD = 0.075, CLOIS = 0.055;
  const CUB = `
vec4 cub(float v){ vec4 n = vec4(1.,2.,3.,4.)-v, s = n*n*n; float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
vec4 bic(sampler2D s, vec2 uv){ vec2 t = vec2(textureSize(s,0)), px = uv*t-.5, f = fract(px); px -= f; vec4 xc = cub(f.x), yc = cub(f.y), c = px.xxyy+vec2(-.5,1.5).xyxy, w = vec4(xc.xz+xc.yw,yc.xz+yc.yw), o = (c+vec4(xc.yw,yc.yw)/w)/t.xxyy; float sx = w.x/(w.x+w.y), sy = w.z/(w.z+w.w);
  return mix(mix(texture(s,o.yw),texture(s,o.xw),sx), mix(texture(s,o.yz),texture(s,o.xz),sx), sy); }
`;
  const FS_PENTE = V3 + 'in vec2 vUv; out vec4 o; uniform sampler2D uH; uniform vec2 uAx;' + CUB + `
void main(){ vec2 e = .5/vec2(textureSize(uH,0)); vec4 c = bic(uH,vUv); float gx = bic(uH,vUv+vec2(e.x,0.)).r-bic(uH,vUv-vec2(e.x,0.)).r, gy = bic(uH,vUv+vec2(0.,e.y)).r-bic(uH,vUv-vec2(0.,e.y)).r; o = vec4(c.r, gx/(4.*uAx.x*e.x), gy/(4.*uAx.y*e.y), c.g); }`;   // hauteur, pentes, cloison
  const VS_CAUS = V3 + 'uniform sampler2D uN; uniform vec2 uAx, uGr; uniform vec3 uL; out vec2 vA; void main(){ int c = gl_VertexID/2, r = gl_InstanceID+(gl_VertexID&1); vec2 uv = vec2(c,r)/uGr; vec4 s = textureLod(uN,uv,0.); vec2 p = (uv*2.-1.)*uAx;'
    + `vec3 n = normalize(vec3(-s.y,1.,-s.z)), r1 = refract(-uL,n,.7502), r0 = refract(-uL,vec3(0.,1.,0.),.7502); vec2 q = p + (r1.xz/max(.2,-r1.y)-r0.xz/max(.2,-r0.y))*(${PROF}+s.x); vA = p; gl_Position = vec4(q/uAx,0.,1.); }`;
  const FS_CAUS = V3 + 'in vec2 vA; out vec4 o; uniform vec2 uPx; void main(){ vec2 a = dFdx(vA), b = dFdy(vA); float J = abs(a.x*b.y-a.y*b.x)/(uPx.x*uPx.y); o = vec4(min(J,10.),0.,0.,1.); }';
  const FS_CUVE = V3 + 'in vec2 vUv; out vec4 o;' + CAM + HASARD + CUB + `
uniform sampler2D uN, uCaus, uH; uniform vec2 uAx; uniform vec3 uL; uniform float uTourne, uEp;
vec2 versUV(vec2 p){ return p/uAx*.5+.5; }
float rect(vec2 p, vec2 a, float r){ vec2 q = abs(p)-a+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// la pièce : nuit bleue, une grande fenêtre pâle d'un côté, une lampe chaude de l'autre
vec3 piece(vec3 d, float f){ vec3 c = mix(vec3(.010,.016,.026), vec3(.040,.062,.090), smoothstep(-.1,1.,d.y));
  vec2 q = d.xz/max(d.y,.05)-vec2(-.95,-1.10); float b = .05+f*.5; vec2 w = smoothstep(vec2(.75,.55)+b, vec2(.75,.55)-b, abs(q)); float mont = smoothstep(.02,.05+b*.3,abs(q.x))*smoothstep(.02,.05+b*.3,abs(q.y));
  c += vec3(.62,.84,1.05)*w.x*w.y*mix(mont,.9,min(1.,f*3.))*1.25; float l = max(dot(d,uL),0.); return c + vec3(1.,.70,.38)*(pow(l,400.)*22.*(1.-f)+pow(l,30.)*.5*(1.-f)*(1.-f)); }
float dalle(vec2 p){ vec2 g = abs(fract(p/.1)-.5)*.1; float l = min(.05-g.x,.05-g.y); return smoothstep(.0028,.0008,l); }
vec3 fondCuve(vec2 p, vec3 V){
  vec2 uv = versUV(p); float ca = texture(uCaus,uv).r; ca = mix(ca, (texture(uCaus,uv+vec2(.004,0.)).r+texture(uCaus,uv-vec2(.004,0.)).r+texture(uCaus,uv+vec2(0.,.004)).r+texture(uCaus,uv-vec2(0.,.004)).r)*.25, .35);
  vec2 bo = uAx-abs(p); float ao = smoothstep(-.02,.13,min(bo.x,bo.y))*.5+.5;
  // l'ombre des cloisons, portée au fond par la lampe
  vec2 k = uL.xz/uL.y; float om = 0.; for (int i=0;i<3;i++) om = max(om, texture(uH, versUV(p+k*(${PROF}*.75+float(i)*.03))).g*.9); om = smoothstep(.25,.6,om);
  float n = br(p*70.)*.5+br(p*190.)*.5; vec3 a = vec3(.24,.36,.40)*(.88+.16*n); a = mix(a, vec3(.045,.13,.17), dalle(p)*.6);   // porcelaine quadrillée tous les dix centimètres
  return a*(vec3(1.,.88,.70)*(.30*ca+.95*ca*ca*ca/(1.6+ca*ca))*(1.-.70*om)*ao*1.5*(1.1-.35*dot(p,p)) + vec3(.06,.13,.19)*ao);
}
void main(){
  vec3 d = normalize(rayon(vUv*2.-1.)); vec3 c; vec2 ex = uAx+uEp;
  // le bord de la cuve : un verre épais, poli
  float th = (${BORD}-uOeil.y)/d.y; vec3 Hb = uOeil+d*th; float e1 = rect(Hb.xz,ex,.05), i1 = rect(Hb.xz,uAx,.02);
  float tE = (0.-uOeil.y)/d.y; vec3 E = uOeil+d*tE;
  if (e1 >= 0. && rect(E.xz,ex,.05) >= 0.){
  // la table : ardoise satinée
  float tt = (-${PROF}-.03-uOeil.y)/min(d.y,-.02); vec3 T = uOeil+d*tt; float so = rect(T.xz+uL.xz/uL.y*.12, ex, .05);
  { float n = fbm(T.xz*5.)*.6+br(T.xz*60.)*.25+br(T.xz*170.)*.15; vec3 N = normalize(vec3((br(T.xz*22.)-.5)*.05,1.,(br(T.xz*22.+9.)-.5)*.05)); vec3 R = reflect(d,N); float om = smoothstep(-.06,.42,so)*.9+.1; float r = length(T.xz);
    c = vec3(.040,.052,.064)*(.55+.9*n)*(vec3(1.,.80,.56)*1.5*exp(-r*r*.42)*om+vec3(.22,.32,.44)*.7*om) + piece(R,.35)*(.03+.30*pow(1.-max(-d.y,0.),4.))*(.5+n)*om;
    // la lumière qui a traversé l'eau et le verre dore la table au bord de la cuve
    c += vec3(.10,.22,.22)*.30*exp(-abs(rect(T.xz,ex,.05))*11.); }
  } else {
    if (i1 < 0.){
      // par-dessus le bord, on voit l'eau, une cloison, ou la paroi du fond
      vec3 P = Hb; float touche = 0.; vec2 uv = vec2(0.); float yv = ${BORD}; float haut0 = 0.;
      vec2 pr = versUV((uOeil+d*((${CLOIS}*.5-uOeil.y)/d.y)).xz), ec = vec2(6./160.,6./120.); float pres = texture(uH,pr).g+texture(uH,pr+ec).g+texture(uH,pr-ec).g+texture(uH,pr+vec2(ec.x,-ec.y)).g+texture(uH,pr-vec2(ec.x,-ec.y)).g+texture(uH,pr+vec2(ec.x,0.)).g+texture(uH,pr-vec2(ec.x,0.)).g+texture(uH,pr+vec2(0.,ec.y)).g+texture(uH,pr-vec2(0.,ec.y)).g+texture(uH,pr+ec*.5).g+texture(uH,pr-ec*.5).g;
      if (pres > .02) for (int i=0;i<=12;i++){ float y = mix(${CLOIS}, 0., float(i)/12.); vec3 q = uOeil+d*((y-uOeil.y)/d.y); uv = versUV(q.xz); float m = bic(uH,uv).g; if (m > .40){ touche = 1.; P = q; yv = y; haut0 = float(i); break; } }
      vec2 a = abs(E.xz)-uAx;
      if (touche > .5){ // laiton brossé : dessus poli, flancs dans l'ombre
        vec2 e = vec2(1./160.,1./120.)*.9; vec2 g2 = vec2(bic(uH,uv+vec2(e.x,0.)).g-bic(uH,uv-vec2(e.x,0.)).g, bic(uH,uv+vec2(0.,e.y)).g-bic(uH,uv-vec2(0.,e.y)).g); float mm = bic(uH,uv).g;
        vec3 N = haut0 < .5 ? normalize(vec3(-g2.x*1.3*(1.-smoothstep(.45,.95,mm)),1.,-g2.y*1.3*(1.-smoothstep(.45,.95,mm)))) : normalize(vec3(-g2.x,.12,-g2.y)); N = normalize(N+.05*vec3(br(P.xz*vec2(300.,12.))-.5,0.,br(P.xz*vec2(12.,300.))-.5));
        vec3 R = reflect(d,N); vec3 f0 = vec3(.86,.60,.27); c = f0*(piece(R,.22)*1.3+vec3(1.,.72,.42)*.42*max(dot(N,uL),0.)+.035); if (haut0 > .5) c *= .35+.65*yv/${CLOIS}; }
      else if (max(a.x,a.y) > 0.){ // la paroi intérieure, au-dessus de l'eau
        vec3 R = reflect(d, vec3(abs(E.x)-uAx.x>abs(E.z)-uAx.y?-sign(E.x):0.,0.,abs(E.x)-uAx.x>abs(E.z)-uAx.y?0.:-sign(E.z))); c = vec3(.05,.10,.11)+piece(normalize(vec3(R.x,abs(R.y)+.05,R.z)),.3)*.16; c += vec3(.35,.5,.5)*.25*smoothstep(.02,.0,max(a.x,a.y)); }
      else {
        vec2 u2 = versUV(E.xz); vec4 s = texture(uN,u2); vec2 bo = uAx-abs(E.xz); vec2 men = -sign(E.xz)*vec2(exp(-bo.x/.012),exp(-bo.y/.012))*-.55;
        vec2 pe = s.yz+men; { vec2 e = vec2(1.2/160.,1.2/120.); vec2 gm = vec2(texture(uH,u2+vec2(e.x,0.)).g-texture(uH,u2-vec2(e.x,0.)).g, texture(uH,u2+vec2(0.,e.y)).g-texture(uH,u2-vec2(0.,e.y)).g); pe += gm*.7*(1.-smoothstep(.0,.4,s.w)); }
        vec3 N = normalize(vec3(-pe.x,1.,-pe.y)); float cv = max(dot(N,-d),.02), F = .02+.98*pow(1.-cv,5.);
        vec3 r = refract(d,N,.7502); float t = (${PROF}+s.x)/max(-r.y,.2); vec2 q = E.xz+r.xz*t; vec2 qc = clamp(q,-uAx,uAx); float hors = length(q-qc);
        vec3 f = fondCuve(qc,-d)*(1.-.5*smoothstep(0.,.05,hors)); vec3 ab = exp(-vec3(3.1,.62,.42)*(t+${PROF})*1.15);
        f = f*ab + (1.-ab)*vec3(.010,.085,.095);
        // relief lisible même sous une lumière douce : versants tournés vers la lampe un peu plus clairs
        float ver = dot(N.xz, normalize(uL.xz)); f *= 1.+clamp(ver*1.3,-.32,.42);
        vec3 R = reflect(d,N); R.y = abs(R.y)+.01; c = f*(1.-F)+piece(normalize(R),.05)*F*1.5; }
    } else { vec3 Hc = e1 < 0. ? Hb : E; float r = clamp(e1 < 0. ? -e1/uEp : 0.,0.,1.); vec2 n2 = abs(Hc.x)-uAx.x > abs(Hc.z)-uAx.y ? vec2(sign(Hc.x),0.) : vec2(0.,sign(Hc.z)); float bz = (r-.5)*2.; vec3 N = normalize(vec3(n2.x*-bz*.7*abs(bz),1.,n2.y*-bz*.7*abs(bz))); vec3 R = reflect(d,N); float F = .05+.95*pow(1.-max(dot(N,-d),0.),5.);
      c = mix(vec3(.030,.105,.105), vec3(.075,.20,.19), r*(1.-r)*4.)*(.6+.5*exp(-dot(Hc.xz,Hc.xz)*.5)) + piece(R,.12)*(F*2.2+.10); float ar = smoothstep(.26,.0,min(r,1.-r)); c += vec3(.34,.52,.52)*ar*.32; if (e1 >= 0.) c = vec3(.035,.095,.095)+c*.35; }
  }
  vec2 v = vUv-.5; c *= 1.-dot(v,v)*.55; o = vec4(developper(c*.95)+(h1(gl_FragCoord.xy)-.5)/255.,1.); }`;

  function goutte(sol) {
    const nx = sol.nx, nz = sol.nz, don = new Float32Array(nx * nz * 2); let T = null, gain = 0.03, tourne = false, somme = 0, doux = null, cam = null, ax = [0.8, 0.6];
    const X = contexte('goutte', { pente: [null, FS_PENTE], caus: [VS_CAUS, FS_CAUS], cuve: [null, FS_CUVE] }, () => { T = null; }); if (!X) return null;
    const { C, P, cv } = X, gl = C.gl, EP = 0.045;
    function cibles() {
      if (T) return; const a = tourne ? [nz, nx] : [nx, nz];
      T = { h: C.texture(a[0], a[1], { format: 'rg16f' }), n: C.cible(a[0] * 4, a[1] * 4, { format: 'rgba16f' }), c: C.cible(a[0] * 4, a[1] * 4, { format: 'rgba16f' }), a };
      if (!T.n || !T.c) { T = null; throw new Error('cibles'); }
    }
    function viser(l, h) {
      const p = l / h, t = p < 0.9; if (t !== tourne) { tourne = t; if (T) { C.liberer(T.h); C.liberer(T.n); C.liberer(T.c); T = null; } }
      ax = tourne ? [0.6, 0.8] : [0.8, 0.6];
      // légèrement penché : la cuve a une épaisseur, l'eau un reflet
      const tan = 0.26, a = 1.22, dl = (ax[0] + EP + 0.025) / (tan * p), dh = (ax[1] + EP + (tourne ? 0.10 : 0.16)) / tan, D = Math.max(dl + 0.2, dh);
      cam = camera([0, D * Math.sin(a), D * Math.cos(a)], [0, 0, 0], [0, 1, 0], tan, l, h, [0, tourne ? 0.01 : 0.02]); return cam;
    }
    const versXZ = (u, v) => (tourne ? [(v * 2 - 1) * ax[0], (1 - u * 2) * ax[1]] : [(u * 2 - 1) * ax[0], (v * 2 - 1) * ax[1]]);
    return {
      cv, get tourne() { return tourne; },
      uv(px, py) { const s = cam && cam.sol(px, py, 0); if (!s) return null; const a = s.x / ax[0] * 0.5 + 0.5, b = s.z / ax[1] * 0.5 + 0.5, r = tourne ? { u: 1 - b, v: a } : { u: a, v: b }; return r.u < 0 || r.u > 1 || r.v < 0 || r.v > 1 ? null : r; },
      ecranUV(u, v, y) { const q = versXZ(u, v); return cam && cam.ecran(q[0], y || 0, q[1]); },
      dessiner(l, h, ech, dt) {
        if (C.perdu) return false;
        X.tailler(l, h, ech); viser(l, h); cibles();
        // relief : la hauteur du calcul, comprimée en douceur ; le gain suit lentement l'agitation (comme une pupille) pour que les échos restent visibles
        let s2 = 0, n = 0; for (let i = 0; i < nx * nz; i += 7) { s2 += sol.eta[i] * sol.eta[i]; n++; }
        const rms = Math.sqrt(s2 / n), but = 0.0042 / Math.max(0.045, rms); gain += (but - gain) * (1 - Math.exp(-Math.min(0.1, dt || 0.016) * 1.3));
        const w = T.a[0], hh = T.a[1], k = 1 / 0.022, m = sol.wall; let som = w;
        for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const q = tourne ? i * nx + (nx - 1 - j) : j * nx + i, e = sol.eta[q] * gain, o = (j * w + i) * 2; don[o] = Math.asinh(e * k) / k; don[o + 1] = m[q] ? 1 : 0; som = (som * 31 + (m[q] ? o + 1 : 0)) | 0; }
        // dans une cloison, l'eau prend la hauteur de ses voisines (sinon une fausse falaise borde le métal)
        for (let j = 1; j < hh - 1; j++) for (let i = 1; i < w - 1; i++) { const o = (j * w + i) * 2; if (!don[o + 1]) continue; let s = 0, c = 0; for (const d of [2, -2, 2 * w, -2 * w, 4, -4]) if (don[o + d + 1] === 0) { s += don[o + d]; c++; } don[o] = c ? s / c : 0; }
        // le contour des cloisons, adouci (le calcul les tient en carrés) ; refait seulement quand un mur bouge
        if (som !== somme) { somme = som; doux = Float32Array.from({ length: w * hh }, (_, q) => don[q * 2 + 1]); for (let pas = 0; pas < 2; pas++) { const a = doux.slice(); for (let j = 1; j < hh - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i; doux[q] = (a[q - w - 1] + a[q - w + 1] + a[q + w - 1] + a[q + w + 1] + 2 * (a[q - 1] + a[q + 1] + a[q - w] + a[q + w]) + 4 * a[q]) / 16; } } }
        for (let q = 0; q < w * hh; q++) don[q * 2 + 1] = Math.min(1, doux[q] * 1.25);
        C.envoyer(T.h, don);
        const L = norm([0.42, 1, -0.38]);
        C.passe(P.pente, T.n, { uH: T.h, uAx: ax });
        C.versCible(T.c); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); C.melange('add');
        const G = [w * 2, hh * 2]; C.utiliser(P.caus, { uN: T.n, uAx: ax, uGr: G, uL: L, uPx: [2 * ax[0] / T.c.w, 2 * ax[1] / T.c.h] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (G[0] + 1) * 2, G[1]); gl.disable(gl.BLEND);
        C.passe(P.cuve, null, Object.assign({ uBruit: P.bruit, uN: T.n, uCaus: T.c, uH: T.h, uAx: ax, uL: L, uTourne: tourne ? 1 : 0, uEp: EP }, cam.u));
        return true;
      },
      detruire: X.detruire, _C: C
    };
  }

  g.EAU_LABO_GL = { croisee, goutte, TEINTES };
})(typeof window !== 'undefined' ? window : globalThis);
