/* La Note qu'on peut ramasser — l'eau de la cuve, rendu (WebGL 2, lumière linéaire HDR).
   Champs reçus du calcul (enveloppes complexes) → relief à la phase vue → normales → caustiques (photons réfractés par la surface, aire du faisceau
   au sol ; les plis s'additionnent) → table, bassin de laiton, eau : réfraction du fond, absorption, reflets de Fresnel, ménisque au bord.
   CY.CUVE_RENDU(C, T) ; C : contexte VGL, T : TIRAGE. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}), D = CY.DECOR;
  const V3 = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';

  /* les champs du calcul, posés sur une grille droite (B-spline cubique en 4 lectures bilinéaires) */
  const FS_POSER = V3 + `in vec2 vUv; layout(location=0) out vec4 oA; layout(location=1) out vec4 oZ;
uniform sampler2D uA, uZ; uniform vec2 uTa; uniform float uForme, uExt; uniform vec2 uAx;
vec4 cub(float v){ vec4 n = vec4(1.,2.,3.,4.)-v, s = n*n*n; float x=s.x, y=s.y-4.*s.x, z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
void lire(vec2 px, out vec4 a, out float z){
  px -= .5; vec2 f = fract(px); px -= f; vec4 xc = cub(f.x), yc = cub(f.y); vec4 c = px.xxyy + vec2(-.5,1.5).xyxy;
  vec4 s = vec4(xc.xz+xc.yw, yc.xz+yc.yw), o = (c + vec4(xc.yw,yc.yw)/s)/uTa.xxyy; float sx = s.x/(s.x+s.y), sy = s.z/(s.z+s.w);
  a = mix(mix(texture(uA,o.yw),texture(uA,o.xw),sx), mix(texture(uA,o.yz),texture(uA,o.xz),sx), sy);
  z = mix(mix(texture(uZ,o.yw).r,texture(uZ,o.xw).r,sx), mix(texture(uZ,o.yz).r,texture(uZ,o.xz).r,sx), sy);
}
void main(){ vec2 p = (vUv*2.-1.)*uExt; vec2 px;
  if (uForme < .5){ float r = min(length(p),1.); px = vec2(fract(atan(p.y,p.x)/6.2831853)*uTa.x + .5, 3.5 + r*(uTa.y-4.)); }
  else px = (clamp(p/uAx,-1.,1.)*.5+.5)*(uTa-1.)+.5;
  float z; vec4 a; lire(px,a,z); oA = a; oZ = vec4(z,0.,0.,1.); }`;
  /* hauteur à la phase vue ; entre deux états du calcul on fond l'un dans l'autre */
  const FS_HAUT = V3 + `in vec2 vUv; out vec4 o; uniform sampler2D uA0,uA1,uZ0,uZ1; uniform float uK, uPh, uGain;
uniform vec4 uVie; uniform float uExt, uForme; uniform vec2 uAx;   // uVie : (force, nombre d'onde, branches, temps)
/* loin des résonances : rides faibles et vivantes (le ménisque renvoie des ronds depuis la paroi, quelques trains d'ondes se croisent
   en rosace qui tourne lentement). Effet ajouté au dessin seulement : le calcul de l'eau n'en sait rien. */
float rides(vec2 p){
  float k = uVie.y, T = uVie.w, n = uVie.z, r = length(p);
  float d = uForme < .5 ? 1. - r : min(uAx.x - abs(p.x), uAx.y - abs(p.y));
  float th = atan(p.y, p.x + 1e-6);
  float bord = sin(k * d - uPh) * (.55 + .45 * cos(n * th + .21 * T)) * (.35 + .65 * exp(-2.2 * max(d, 0.)));
  float q = 0.;
  for (int j = 0; j < 7; j++) { if (float(j) >= n) break;
    float an = 3.14159265 * float(j) / n + .045 * T;
    q += cos(k * 1.18 * dot(p, vec2(cos(an), sin(an))) - .55 * T + .4 * sin(.23 * T)); }
  q *= (1.5 / sqrt(n)) * (.8 + .2 * cos(uPh));
  float houle = sin(k * .43 * r - .9 * T);
  return uVie.x * smoothstep(0., .09, d) * (.031 * bord + .050 * q + .010 * houle) / k;
}
void main(){ vec4 a = mix(texture(uA0,vUv),texture(uA1,vUv),uK); float z = mix(texture(uZ0,vUv).r,texture(uZ1,vUv).r,uK);
  float c=cos(uPh), s=sin(uPh), c2=cos(2.*uPh), s2=sin(2.*uPh);
  o = vec4(uGain*(2.*(a.x*c-a.y*s) + 2.*(a.z*c2-a.w*s2) + z) + (uVie.x > .001 ? rides((vUv*2.-1.)*uExt) : 0.), length(a.xy)*2., 0., 1.); }`;
  const FS_PENTE = V3 + `in vec2 vUv; out vec4 o; uniform sampler2D uH; uniform float uPas;
void main(){ ivec2 i = ivec2(gl_FragCoord.xy), m = textureSize(uH,0)-1;
  #define H(x,y) texelFetch(uH,clamp(i+ivec2(x,y),ivec2(0),m),0).r
  // Scharr 3×3 : pente sans direction privilégiée
  float a=H(-1,-1),b=H(0,-1),c=H(1,-1),d=H(-1,0),e=H(1,0),f=H(-1,1),g=H(0,1),h=H(1,1);
  vec2 G = vec2(3.*(c-a)+10.*(e-d)+3.*(h-f), 3.*(f-a)+10.*(g-b)+3.*(h-c))/(32.*uPas);
  o = vec4(texelFetch(uH,i,0).rg.x, G, texelFetch(uH,i,0).g); }`;

  /* sommets : grille (u, v) → point du bassin */
  const SOL = `
uniform float uForme, uExt, uH; uniform vec2 uAx;
vec2 point(vec2 g){ if (uForme < .5){ float a = g.x*6.2831853; return g.y*vec2(cos(a),sin(a)); } return (g*2.-1.)*uAx; }
vec4 surf(sampler2D s, vec2 p){ return textureLod(s, p/uExt*.5+.5, 0.); }
`;
  const VS_CAUS = V3 + `layout(location=0) in vec2 aG; uniform sampler2D uN; uniform vec3 uL; uniform float uEta;` + SOL + `
out vec2 vA; void main(){ vec2 p = point(aG); vec4 s = surf(uN,p); vec3 n = normalize(vec3(-s.y,1.,-s.z));
  vec3 r = refract(-uL, n, uEta); vec3 r0 = refract(-uL, vec3(0.,1.,0.), uEta);
  vec2 q = p + r.xz*((uH+s.x)/max(.2,-r.y)); vA = p; gl_Position = vec4(q/uExt,0.,1.); }`;
  const FS_CAUS = V3 + `in vec2 vA; out vec4 o; uniform float uPx; uniform vec4 uMasque;
void main(){ vec2 a = dFdx(vA), b = dFdy(vA); float J = abs(a.x*b.y-a.y*b.x)/(uPx*uPx); o = vec4(min(J,14.))*uMasque; }`;

  const VS_EAU = V3 + `layout(location=0) in vec2 aG; uniform sampler2D uN; uniform mat4 uVP; uniform float uRelief;` + SOL + `
out vec3 vP; void main(){ vec2 p = point(aG); vP = vec3(p.x, surf(uN,p).x*uRelief, p.y); gl_Position = uVP*vec4(vP,1.); }`;
  const FS_EAU = V3 + `in vec3 vP; out vec4 o; uniform sampler2D uN, uCaus, uSol; uniform vec3 uOeil, uTeinte; uniform float uRelief, uMetal, uFond, uBord, uMenis, uIris, uT, uCrete;` + SOL + D.GLSL_CARTE + `
uniform vec3 uFA, uFB, uFC; uniform float uFMetal;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float br(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float sdf(vec2 p){ if (uForme<.5) return length(p)-1.; vec2 q=abs(p)-uAx; return length(max(q,0.))+min(max(q.x,q.y),0.); }
// distance horizontale jusqu'au mur le long de d
float mur(vec2 p, vec2 d){ if (uForme<.5){ float a=dot(d,d), b=dot(p,d), c=dot(p,p)-1.; return (-b+sqrt(max(b*b-a*c,0.)))/max(a,1e-6); }
  vec2 t = (sign(d)*uAx-p)/(sign(d)*max(abs(d),1e-5)); return min(t.x,t.y); }
vec3 abs2(vec3 c){ return c*1.1+vec3(.004,.012,.014); }
vec3 caus(vec2 p){ return texture(uCaus, p/uExt*.5+.5).rgb; }
vec3 fond(vec2 p, vec3 dir, vec3 Ns){
  float r = -sdf(p);
  vec4 so = texture(uSol, p*.46+.5); float m = so.x;
  vec3 alb = mix(uFA,uFB,smoothstep(.0,1.,length(p)*.9+.25*(m-.5)));
  vec3 L = refract(-uL, vec3(0.,1.,0.), .75);
  // le fond est martelé : de petites facettes qui prennent la lumière
  vec2 g = so.yz*uFC.x;
  vec3 n = normalize(vec3(-g.x,1.,-g.y));
  float ao = smoothstep(-.02,.22,r)*.55+.45;
  vec3 ca = caus(p);
  vec3 c = alb*(uCle*3.0*ca*ca/(.75+ca*.25)*max(dot(n,-L),0.) + (uCa*uCa+uCb*uCb)*uAnneau*.006*ao + vec3(.02,.03,.05)*uAmb*ao);
  // métal : reflet brillant de la lampe à travers l'eau
  vec3 h = normalize(-L - dir); float sp = pow(max(dot(n,h),0.), 60.)*8. + pow(max(dot(n,h),0.), 12.)*.8;
  c += uFMetal*alb*uCle*ca*sp;
  c += mix(uCle,vec3(1.),.6)*min(max(ca-1.5,0.),6.)*vec3(.040,.062,.060)*(1.-uFMetal);
  // paillettes prises dans l'émail
  if (uFC.y > 0.) c += so.w*vec3(1.,.72,.32)*(uCle*ca*6. + .004*uAnneau);
  return c;
}
void main(){
  vec2 p = vP.xz; vec4 s = texture(uN, p/uExt*.5+.5); vec3 V = normalize(uOeil-vP); float dist = length(uOeil-vP);
  float w = -sdf(p);
  // le ménisque : l'eau monte un peu contre le mur
  vec2 e = vec2(.004,0.); vec2 nm = normalize(vec2(sdf(p+e.xy)-sdf(p-e.xy), sdf(p+e.yx)-sdf(p-e.yx))+1e-6);
  vec2 g = s.yz*mix(1.,uRelief,.6) + nm*uMenis*exp(-w/.022);
  vec3 N = normalize(vec3(-g.x,1.,-g.y)); if (dot(N,V) < .02) N = normalize(N + V*(.02-dot(N,V)));
  float flou = clamp(length(fwidth(N))*.8, .0, .5) + .006;
  float cv = dot(N,V);
  vec3 R = reflect(-V,N); vec3 refl;
  { // reflet : le ciel du cabinet, ou le bord intérieur du bassin
    float t = mur(p, R.xz); float y = R.y*t; refl = ciel(normalize(vec3(R.x,abs(R.y)+.004,R.z)), flou);
    float k = smoothstep(uBord+.02, uBord-.02, y);
    refl = mix(refl, vec3(.55,.32,.11)*(.10*uCle+.05*(uCa+uCb)*uAnneau*.04)*(.35+.65*smoothstep(0.,uBord,y)), k*.85); }
  if (uMetal > .5){
    vec3 f = vec3(.80,.79,.78); f = f+(1.-f)*pow(1.-cv,5.);
    o = vec4(refl*f + f*.012*uCle, 1.); return; }
  float F = fresnel(cv,.021);
  vec3 r = refract(-V,N,.7502);
  vec3 c = vec3(0.); float T;
  { float tb = (uH+vP.y)/max(-r.y,.06), tm = mur(p,r.xz);
    if (tb < tm){ c = fond(p+r.xz*tb, r, N); T = tb; }
    else { vec3 q = vP+r*tm; float y = clamp(1.+(q.y)/uH,0.,1.); // la paroi, sous l'eau
      vec2 u = q.xz; c = vec3(.30,.16,.06)*(.05*(uCa+uCb)*uAnneau*.035 + uCle*.10*y) + .16*uCle*vec3(.6,.36,.14)*caus(u*.93).g*(1.-y)*.9; T = tm; } }
  // l'eau absorbe un peu le rouge ; la lumière diffusée la remplit à peine
  vec3 abso = exp(-uTeinte*(T+uH*.8)); c = c*abso + (1.-abso)*vec3(.010,.030,.040)*(uCle*.9+uAmb*.3);
  // crêtes claires, creux calmes : la lumière se diffuse un peu dans l'eau soulevée
  float crete = clamp(s.x/uCrete,-1.,1.); c *= 1.+.22*min(crete,0.); c += max(crete,0.)*max(crete,0.)*abs2(uFA+uFB)*(uCle*.55+vec3(.25,.30,.34)*uAmb*.4);
  // l'effet optique : une peau d'huile invisible, épaisse de quelques longueurs d'onde (interférences, réglable, nul par défaut)
  if (uIris > 0.){ float ep = 340.+260.*br(p*1.7+uT*.02)+420.*s.x*30.; vec3 ph = 12.566*1.34*ep*sqrt(1.-(1.-cv*cv)*.56)/vec3(640.,540.,450.); refl *= mix(vec3(1.), 1.+.9*cos(ph), uIris)*(1.+2.2*uIris); }
  o = vec4(c*(1.-F) + refl*F, 1.); }`;

  /* le bassin : une section promenée le long du contour */
  const VS_BASSIN = V3 + `layout(location=0) in vec4 aC; layout(location=1) in vec4 aS; uniform mat4 uVP;
out vec3 vP, vN; out float vI; void main(){ vP = vec3(aC.x+aC.z*aS.x, aS.y, aC.y+aC.w*aS.x); vN = vec3(aC.z*aS.z, aS.w, aC.w*aS.z); vI = aS.x; gl_Position = uVP*vec4(vP,1.); }`;
  const FS_BASSIN = V3 + `in vec3 vP, vN; in float vI; out vec4 o; uniform vec3 uOeil; uniform float uH, uBord; uniform sampler2D uCaus; uniform float uExt;` + D.GLSL_CARTE + `
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float br(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){ vec3 V = normalize(uOeil-vP), N = normalize(vN);
  float az = atan(vP.z,vP.x);
  // laiton martelé dehors, poli sur la lèvre
  float dehors = smoothstep(.055,.075,vI);
  vec2 q = vec2(az*13., vP.y*15.); q += .35*vec2(sin(q.y*1.3),cos(q.x*.9)); vec2 g = vec2(sin(q.x*2.+sin(q.y*1.7)*1.2)*.5, cos(q.y*2.1+sin(q.x*1.3)*1.4)*.5)*.35;
  vec3 T = normalize(vec3(-N.z,0.,N.x)+1e-5); N = normalize(N + (T*g.x+vec3(0.,1.,0.)*g.y)*.40*dehors + .02*(br(vec2(az*300.,vI*400.))-.5));
  if (dot(N,V)<.03) N = normalize(N+V*(.03-dot(N,V)));
  vec3 R = reflect(-V,N); float cv = max(dot(N,V),0.);
  vec3 f0 = mix(vec3(.93,.66,.27), vec3(.62,.37,.15), dehors*.6);
  vec3 F = f0+(1.-f0)*pow(1.-cv,5.);
  float r = mix(.07,.34,dehors);
  float sol = smoothstep(-.05,-.5,R.y);                         // vers la table : sombre et chaud
  float ao = mix(1., .30+.70*smoothstep(-uH-.05,uBord,vP.y), dehors);
  float dedans = step(vI,.004);
  vec3 env = mix(ciel(normalize(vec3(R.x,max(R.y,.0),R.z)), r), vec3(.035,.016,.008)*uCle, sol);
  if (dedans > .5){ ao = .35+.65*smoothstep(0.,uBord,vP.y); env = mix(env, vec3(.09,.10,.12)*uCle, .25); }
  vec3 c = env*F*ao + f0*uCle*.10*max(dot(N,uL),0.)*ao;
  o = vec4(c,1.); }`;

  /* le fond, cuit une fois : grain, pente du martelage, paillettes prises dans l'émail */
  const FS_SOL = V3 + `in vec2 vUv; out vec4 o;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float br(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 p = (vUv-.5)/.46, e = vec2(.012,0.); float f = 9.; o.x = br(p*7.)*.5+br(p*17.)*.3+br(p*43.)*.2;
  o.yz = vec2(br((p+e.xy)*f)-br((p-e.xy)*f), br((p+e.yx)*f)-br((p-e.yx)*f)); vec2 q = p*95., i = floor(q); float k = h1(i+3.7); o.w = 0.;
  if (k > .996){ vec2 o2 = vec2(h1(i+1.3),h1(i+8.1))*.6+.2; o.w = smoothstep(.24,.05,length(fract(q)-o2))*(.3+.9*pow(abs(h1(i+5.)),6.)); } }`;
  const VS_LOIN = '#version 300 es\nout vec2 vUv; void main(){ vec2 p = gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.); vUv = p*.5+.5; gl_Position = vec4(p,1.,1.); }';
  const FS_TABLE = V3 + `in vec2 vUv; out vec4 o; uniform vec3 uOeil,uAv,uX,uY; uniform vec2 uDec; uniform float uSolY, uForme, uHaut, uDet; uniform vec2 uAx;` + D.GLSL_CARTE + D.GLSL_TABLE + `
float sdf(vec2 p){ if (uForme<.5) return length(p)-1.; vec2 q=abs(p)-uAx; return length(max(q,0.))+min(max(q.x,q.y),0.); }
void main(){ vec2 n = vUv*2.-1.-uDec; vec3 d = normalize(uAv + uX*n.x + uY*n.y); vec3 c = vec3(0.); if (uDet > .5) c = vec3(0.);
  // le mur du fond, à peine visible
  if (d.z < -.01){ float tm = (-9.-uOeil.z)/d.z; vec3 m = uOeil+d*tm; c = lointain(normalize(m))*.8; }
  if (d.y < -.001){ float t = (uSolY-uOeil.y)/d.y; vec3 p = uOeil+d*t; float s = sdf(p.xz);
    float om = 1.; for (int i=0;i<4;i++){ float h = uHaut*(float(i)+.6)/4.; om = min(om, smoothstep(-.03-.05*h,.06+.35*h, sdf(p.xz+uL.xz/uL.y*h)-.06)); }
    float ao = mix(.12,1.,smoothstep(.02,.55,s));
    if (uDet > .5){ o = vec4(0.,0.,0., clamp(1.-om*ao,0.,1.)*.80*smoothstep(1.5,.35,s)); return; }  // détourée : il ne reste que l'ombre
    vec3 k = table(p, -d, t, om, ao); float b = smoothstep(-3.85,-3.75,p.z); c = mix(c, k, b); }
  o = uDet > .5 ? vec4(0.) : vec4(c,1.); }`;
  // image détourée : la couleur développée, l'opacité de la scène (prémultipliée ; le halo déborde et s'ajoute)
  const FS_DETOUR = V3 + 'in vec2 vUv; out vec4 o; uniform sampler2D uT, uS; void main(){ vec3 c = texture(uT,vUv).rgb; float a = clamp(texture(uS,vUv).a,0.,1.); vec2 b = min(vUv,1.-vUv); float bord = smoothstep(0.,.14,min(b.x,b.y)); o = vec4(c*mix(bord,1.,a), a); }';

  const FONDS = {
    email: { nom: 'Émail de nuit', a: [0.006, 0.072, 0.118], b: [0.003, 0.027, 0.070], c: [0.03, 0.004, 0], metal: 0, teinte: [0.80, 0.14, 0.09] },
    or: { nom: 'Feuille d’or', a: [0.125, 0.056, 0.0105], b: [0.070, 0.026, 0.0045], c: [0.30, 0, 0], metal: 0.55, teinte: [0.35, 0.12, 0.16] },
    nacre: { nom: 'Porcelaine', a: [0.52, 0.56, 0.54], b: [0.40, 0.47, 0.50], c: [0.03, 0, 0], metal: 0, teinte: [1.15, 0.30, 0.16] },
    laque: { nom: 'Laque noire', a: [0.004, 0.004, 0.006], b: [0.002, 0.002, 0.003], c: [0.02, 0, 0], metal: 0, teinte: [0.4, 0.15, 0.1] },
  };

  const lesProgrammes = (C) => ({ poser: C.programme(null, FS_POSER, 'poser'), haut: C.programme(null, FS_HAUT, 'hauteur'), pente: C.programme(null, FS_PENTE, 'pente'), caus: C.programme(VS_CAUS, FS_CAUS, 'caustiques'), eau: C.programme(VS_EAU, FS_EAU, 'eau'), bassin: C.programme(VS_BASSIN, FS_BASSIN, 'bassin'), table: C.programme(VS_LOIN, FS_TABLE, 'table'), sol: C.programme(null, FS_SOL, 'fond du bassin'), detour: C.programme(null, FS_DETOUR, 'détourage'), carte: C.programme(null, D.FS_CARTE, 'carte du ciel') });
  function RENDU(C, T) {
    const gl = C.gl; let P = {}, tir = null, S = 512, tA = null, tZ = null, champs = null, haut = null, pente = null, cau = null, ms = null, bois = null;
    let ldr = null, solT = null, cE = null, cB = null, cL = null, gE = null, gB = null, forme = '', ax = [1, 1], recu = 0, W = 0, H = 0, echant = 4, dispersion = true, nvx = 0;
    const EXT = 1.0;
    const ext = () => (forme === 'disque' ? 1.0 : Math.max(ax[0], ax[1]));
    function programmes() {
      P = lesProgrammes(C);
      cE = D.carteCiel(C, P.carte); cB = D.carteCiel(C, P.carte); cL = D.carteCiel(C, P.carte);
      tir = T.creer(C, { niveaux: 6 }); bois = D.textureImage(C, 'cuve-noyer');
      gE = grille(224, 120); forme = '';
    }
    // grille indexée (u, v)
    function grille(nu, nv) {
      const v = new Float32Array((nu + 1) * (nv + 1) * 2), id = new Uint32Array(nu * nv * 6); let k = 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { v[k++] = i / nu; v[k++] = j / nv; }
      k = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; id[k++] = a; id[k++] = b; id[k++] = c; id[k++] = b; id[k++] = d; id[k++] = c; }
      return maillage([[v, 2]], id);
    }
    function maillage(att, id) {
      const vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
      att.forEach(([d, n], i) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
      const e = gl.createBuffer(); bufs.push(e); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { n: id.length, tirer() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, id.length, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); }, liberer() { bufs.forEach((b) => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); } };
    }
    const BORD = 0.085;
    function bassin(h) {
      if (gB) gB.liberer();
      // contour : (x, z, nx, nz)
      const c = [];
      if (forme === 'disque') for (let i = 0; i <= 160; i++) { const a = i / 160 * 2 * Math.PI; c.push([Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a)]); }
      else { const [X, Y] = ax, coins = [[X, -Y, -90], [X, Y, 0], [-X, Y, 90], [-X, -Y, 180]]; for (let q = 0; q <= 4; q++) { const [x, y, a0] = coins[q % 4]; for (let i = 0; i <= 10; i++) { const a = (a0 + i * 9) * Math.PI / 180; c.push([x, y, Math.cos(a), Math.sin(a)]); if (q === 4) break; } } }
      // profil : (écart, hauteur, normale écart, normale hauteur)
      const p = [], B = BORD, e = 0.052; p.push([0, -h, -1, 0], [0, B - 0.02, -1, 0]);
      for (let i = 0; i <= 10; i++) { const a = Math.PI - i / 10 * Math.PI; p.push([e / 2 + Math.cos(a) * e / 2, B - 0.02 + Math.sin(a) * 0.026, Math.cos(a), Math.sin(a) * 1.0]); }
      p.push([e + 0.002, B - 0.035, 1, -0.1], [e + 0.012, B - 0.06, 0.95, 0.3], [e + 0.03, -h * 0.5, 0.98, 0.12], [e + 0.026, -h - 0.02, 0.98, -0.2], [e + 0.05, -h - 0.045, 0.7, 0.7], [e + 0.06, -h - 0.075, 1, 0]);
      const nc = c.length, np = p.length, A = new Float32Array(nc * np * 4), S2 = new Float32Array(nc * np * 4), id = []; let k = 0;
      for (let i = 0; i < nc; i++) for (let j = 0; j < np; j++) { A.set(c[i], k); S2.set(p[j], k); k += 4; }
      for (let i = 0; i < nc - 1; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + 1, d = a + np, f = d + 1; id.push(a, d, b, b, d, f); }
      gB = maillage([[A, 4], [S2, 4]], new Uint32Array(id)); gB.h = h;
    }
    function lib(o) { if (o) C.liberer(o); return null; }
    function definition(s) { if (s === S && haut) return; S = s; haut = lib(haut); pente = lib(pente); cau = lib(cau); if (champs) { champs.forEach((c) => { gl.deleteFramebuffer(c.f); C.liberer(c.a); C.liberer(c.z); }); champs = null; } }
    function cibles() {
      if (haut) return;
      haut = C.cible(S, S, { format: 'rgba32f', filtre: 'proche' }); pente = C.cible(S, S, { format: 'rgba16f' }); cau = C.cible(S, S, { format: 'rgba16f' });
      champs = [0, 1].map(() => { const a = C.texture(S, S, { format: 'rgba16f' }), z = C.texture(S, S, { format: 'rgba16f' }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, z.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { a, z, f }; });
      recu = 0;
    }
    programmes();

    return {
      FONDS, BORD,
      get recu() { return recu; },
      definition, dispersion(v) { dispersion = v; }, echantillons(n) { if (n !== echant) { echant = n; if (ms) { ms.liberer(); ms = null; } } },
      // un nouvel état du calcul : { A, Z, lx, ly, forme, ax, ay }
      recevoir(e) {
        if (C.perdu) return;
        cibles();
        if (e.forme !== forme || (e.ax && (e.ax !== ax[0]))) { forme = e.forme; ax = [e.ax || 1, e.ay || 1]; if (gB) { gB.liberer(); gB = null; } recu = 0; }
        if (!tA || tA.w !== e.lx || tA.h !== e.ly) { tA = lib(tA); tZ = lib(tZ); const o = { repete: true }; tA = C.texture(e.lx, e.ly, Object.assign({ format: 'rgba16f' }, o)); tZ = C.texture(e.lx, e.ly, Object.assign({ format: 'r16f' }, o)); for (const t of [tA, tZ]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (forme !== 'disque') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); } }
        C.envoyer(tA, e.A); C.envoyer(tZ, e.Z);
        champs.reverse(); // champs[1] : le plus récent
        const c = champs[1]; gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        C.utiliser(P.poser, { uA: tA, uZ: tZ, uTa: [e.lx, e.ly], uForme: forme === 'disque' ? 0 : 1, uExt: ext(), uAx: ax }); C.plein(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        recu++; if (recu === 1) { const d = champs[0]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); C.utiliser(P.poser, { uA: tA, uZ: tZ, uTa: [e.lx, e.ly], uForme: forme === 'disque' ? 0 : 1, uExt: ext(), uAx: ax }); C.plein(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      },
      /* v : { cam, w, h, phase, melange, prof (H/R), lum, fond, relief, gain, metal, iris, expo, t, menisque } → dessine à l'écran (canvas déjà à la bonne taille) */
      dessiner(v) {
        if (C.perdu || !recu) return; cibles();
        const { cam } = v, f = FONDS[v.fond] || FONDS.email, L = D.uniformesLumiere(v.lum), F = forme === 'disque' ? 0 : 1, E = ext();
        C.passe(P.haut, haut, { uA0: champs[0].a, uA1: champs[1].a, uZ0: champs[0].z, uZ1: champs[1].z, uK: v.melange, uPh: v.phase, uGain: v.relief || 1, uVie: v.vie || [0, 1, 3, 0], uExt: E, uForme: F, uAx: ax });
        C.passe(P.pente, pente, { uH: haut, uPas: 2 * E / S });
        cE.cuire(v.lum, { uEclat: 0, uAnneau: v.lum.anneau * (v.metal ? 0.012 : 0.012), uDoux: v.metal ? 1.1 : v.detoure ? 11 : 58, uVoute: v.metal ? 0.045 : v.detoure ? 0.35 : 2.2, uFeu: (v.lum.feu || [0, 0, 0]).map((x) => x * (v.metal ? 0.6 : 3.4)), uFen: v.lum.fen.map((x) => x * (v.metal ? 2.4 : 4.2)), uBougies: v.lum.bougies * 4 }, 0.004, true); cB.cuire(v.lum, { uAnneau: v.lum.anneau * 0.13, uEclat: 0.03 }, 0.006, true); cL.cuire(v.lum, { uAnneau: v.lum.anneau * 0.02, uEclat: 0.3 }, 0.035, false);
        if (!solT) { solT = C.cible(1024, 1024, { format: 'rgba16f' }); C.passe(P.sol, solT, {}); }
        // caustiques
        gl.bindFramebuffer(gl.FRAMEBUFFER, cau.f); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
        if (!v.metal) {
          C.melange('add'); const etas = dispersion ? [[0.7530, [1, 0, 0, 0]], [0.7502, [0, 1, 0, 0]], [0.7465, [0, 0, 1, 0]]] : [[0.7502, [1, 1, 1, 0]]];
          for (const [eta, m] of etas) { C.utiliser(P.caus, { uN: pente, uL: v.lum.L, uEta: eta, uForme: F, uExt: E, uH: v.prof, uAx: ax, uPx: 2 * E / S, uMasque: m }); gE.tirer(); }
          gl.disable(gl.BLEND);
        }
        if (!ms || ms.w !== v.w || ms.h !== v.h) { if (ms) ms.liberer(); ms = D.cibleMS(C, v.w, v.h, echant); tir.taille(v.w, v.h); }
        if (!gB || Math.abs(gB.h - v.prof) > 1e-4) bassin(v.prof);
        ms.lier(); gl.clearColor(0, 0, 0, v.detoure ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        const solY = -v.prof - 0.075;
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
        C.utiliser(P.bassin, Object.assign({ uVP: cam.VP, uOeil: cam.oeil, uH: v.prof, uBord: BORD, uCaus: cau, uExt: E }, L, { uAnneau: v.lum.anneau * 0.12, uCarte: cB.t })); gB.tirer();
        C.utiliser(P.eau, Object.assign({ uVP: cam.VP, uOeil: cam.oeil, uN: pente, uCaus: cau, uSol: solT, uRelief: 1, uMetal: v.metal ? 1 : 0, uFA: f.a, uFB: f.b, uFC: f.c, uFMetal: f.metal, uTeinte: f.teinte, uForme: F, uExt: E, uH: v.prof, uAx: ax, uBord: BORD, uMenis: v.metal ? -0.9 : 0.75, uCrete: v.crete || 0.03, uIris: v.iris || 0, uT: v.t || 0 }, L, { uCarte: cE.t })); gE.tirer();
        C.utiliser(P.table, Object.assign({ uOeil: cam.oeil, uAv: cam.av, uX: cam.uX, uY: cam.uY, uDec: cam.dec, uSolY: solY, uForme: F, uAx: ax, uHaut: v.prof + 0.16, uDet: v.detoure ? 1 : 0, uBois: bois }, L, { uAnneau: v.lum.anneau * 0.14, uCarte: cB.t, uLoin: cL.t })); C.plein();
        gl.disable(gl.DEPTH_TEST); ms.resoudre();
        const t = { courbe: 'aces', expo: v.expo || 1.5, halo: v.detoure ? 0.12 : 0.22, vignette: v.detoure ? 0 : 0.7, grain: v.detoure ? 0 : 1.2 / 255, t: v.t || 0 };
        if (!v.detoure) { tir.composer(ms.tex, null, t); return; }
        if (!ldr || ldr.w !== v.w || ldr.h !== v.h) { if (ldr) C.liberer(ldr); ldr = C.cible(v.w, v.h, { format: 'rgba8' }); }
        tir.composer(ms.tex, ldr, t); C.passe(P.detour, null, { uT: ldr, uS: ms.tex });
      },
      lireHauteur() { return C.lire(haut); }, get S() { return S; },
      restaurer() { ldr = solT = null; haut = pente = cau = ms = tA = tZ = gB = champs = null; programmes(); recu = 0; },
      liberer() { if (gB) gB.liberer(); if (gE) gE.liberer(); if (ms) ms.liberer(); C.toutLiberer(); },
    };
  }
  CY.CUVE_RENDU = RENDU; RENDU.programmes = lesProgrammes;
})();
