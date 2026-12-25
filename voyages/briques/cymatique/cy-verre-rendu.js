/* La Note qu'on peut ramasser — les verres, rendu (WebGL 2, lumière linéaire HDR).
   Chaque verre est un volume : champ de distance de son profil (texture r, y), tourné autour de l'axe, facetté s'il est taillé, déformé par la vibration
   à quatre lobes. Le rayon de l'œil est suivi à travers cristal, eau et air (réfraction, réflexion totale, absorption, dispersion), le cabinet étant lu
   dans une carte du ciel HDR. L'ombre et les caustiques sur la table viennent de la même marche, faite cette fois depuis la lampe.
   CY.VERRE_RENDU(C, TIRAGE). */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {}), D = CY.DECOR;
  const V3 = '#version 300 es\nprecision highp float; precision highp sampler2D; precision highp int;\n';

  /* le ciel du cabinet, cuit en projection équirectangulaire avec ses flous (mipmaps) */
  const GLSL_CARTE = `
uniform sampler2D uCarte, uLoin;
vec3 lointain(vec3 d){ return textureLod(uLoin, vec2(atan(d.x,d.z)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5), 0.).rgb; }
vec3 carte(vec3 d, float flou){ return textureLod(uCarte, vec2(atan(d.x,d.z)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5), max(0.,log2(flou*170.))).rgb; }
`;
  const VERRE = `
uniform sampler2D uSdf; uniform vec4 uG; /* Rb, y0, Ht, haut */ uniform vec4 uE; /* niveau y, rayon intérieur, facettes, fond du calice */
uniform vec4 uV; /* amplitude visible, cos 2θ0, sin 2θ0, phase */
float poids(float y){ float a = clamp((y-uE.w+.25)/(uG.w-uE.w+.25),0.,1.); return a*sqrt(a); }
vec2 champ(float r, float y){ return textureLod(uSdf, vec2(r/uG.x, (y-uG.y)/(uG.z-uG.y)), 0.).xy; }
float dist(vec3 p, float dedans){
  float r2 = dot(p.xz,p.xz), r = sqrt(r2);
  if (uV.x > 0. && p.y > uE.w-.3){ float c2 = (uV.y*(p.x*p.x-p.z*p.z) + uV.z*2.*p.x*p.z)/max(r2,1e-5); r -= uV.x*poids(p.y)*c2*r*1.2; }
  if (uE.z > 0. && dedans < .5){ // la taille : des plans coupés dans la matière, sur la jambe et le bas du calice
    float w = uE.z > 8. ? smoothstep(uE.w-.95,uE.w-.75,p.y)*(1.-smoothstep(uE.w+.62,uE.w+.74,p.y)) : smoothstep(.30,.45,p.y)*(1.-smoothstep(uE.w-.10,uE.w+.12,p.y));
    if (w > 0.){ float s = 6.2831853/uE.z, a = atan(p.z,p.x), m = mod(a,s)-s*.5; r = mix(r, r*cos(m)/cos(s*.5)*(1.+.004), w);
      if (uE.z > 8. && p.y > uE.w-.12){ // pointes de diamant : deux familles de tailles croisées
        float v = p.y*5.2, u = a*uE.z/3.14159265*.5; vec2 q = abs(fract(vec2(u+v*.5,u-v*.5))-.5); float g = max(0.,.5-min(q.x,q.y)*2.6); r += .030*g*smoothstep(uE.w-.12,uE.w+.02,p.y)*(1.-smoothstep(uE.w+.56,uE.w+.66,p.y)); } } }
  return champ(r,p.y).x;
}
vec3 normale(vec3 p, float ded){ const vec2 e = vec2(1.,-1.)*.0055; return normalize(e.xyy*dist(p+e.xyy,ded)+e.yyx*dist(p+e.yyx,ded)+e.yxy*dist(p+e.yxy,ded)+e.xxx*dist(p+e.xxx,ded)); }
/* surface du liquide : rides forcées (cos 2θ) et couronnes striées de Faraday au bord */
uniform sampler2D uC, uB; uniform vec4 uR; /* amplitude forcée, amplitude couronnes, nombre de stries, portée/R */ uniform float uPlat, uFin;
float haut(vec2 q){
  float r = length(q)/max(uE.y,.02), a = atan(q.y,q.x); if (r > 1.) r = 1.;
  vec2 C = texture(uC, vec2(r*.998+.001,.5)).xy; float c2 = cos(2.*a)*uV.y+sin(2.*a)*uV.z;
  float h = uR.x*uFin*(C.x*cos(uV.w)-C.y*sin(uV.w))*c2;
  vec2 B = texture(uB, vec2(a/6.2831853,.5)).xy; float ph = uV.w*.5;
  float prof = exp(-(1.-r)/uR.w); h += uR.y*(B.x*cos(ph)-B.y*sin(ph))*cos(a*uR.z)*prof;
  return h;
}
vec3 nEau(vec2 q){ float e = max(.0035,.006*uE.y); float x = haut(q+vec2(e,0.))-haut(q-vec2(e,0.)), z = haut(q+vec2(0.,e))-haut(q-vec2(0.,e));
  float w = uE.y-length(q); vec2 n = -normalize(q+1e-5); vec2 g = vec2(x,z)/(2.*e)*uPlat - n*.62*exp(-max(w,0.)/.045);
  return normalize(vec3(-g.x,1.,-g.y)); }
struct Sortie { vec3 o, d, T, L; float touche; };
float fr(float c, float n1, float n2){ float f = (n1-n2)/(n1+n2); f *= f; float x = 1.-clamp(c,0.,1.), x2 = x*x; return f+(1.-f)*x2*x2*x; }
#ifdef VUE
vec3 reflet(vec3 d, float f){ if (d.y < -.02){ vec3 c = carte(vec3(d.x,-d.y*.6,d.z), .35); return vec3(.012,.006,.004)*uCle + c*.03; } return carte(d,f); }
#endif
Sortie suivre(vec3 o, vec3 d, int pas, int etapes, float ng){
  Sortie S; S.T = vec3(1.); S.L = vec3(0.); S.touche = 0.;
  // cylindre englobant
  float a = dot(d.xz,d.xz), b = dot(o.xz,d.xz), c = dot(o.xz,o.xz)-uG.x*uG.x, q = b*b-a*c, t0 = 0.;
  vec2 ty = (vec2(0.,uG.z)-o.y)/d.y; if (ty.x > ty.y) ty = ty.yx;
  if (q < 0.){ S.o = o; S.d = d; return S; } float sq = sqrt(q); t0 = max(max((-b-sq)/a, ty.x),0.); float t1 = min((-b+sq)/a, ty.y); if (t0 >= t1){ S.o = o; S.d = d; return S; }
  o += d*(t0+.0005); float med = 1.;                                    // indice du milieu courant
  for (int e=0;e<etapes;e++){
    float t = 0., v = 1e3, plan = 1e3; bool verre = med > 1.4, sorti = false; float sg = verre ? -1. : 1.;
    if (!verre && abs(d.y) > 1e-4 && uE.y > .02){ float tp = (uE.x-o.y)/d.y; if (tp > .002){ vec3 p = o+d*tp; if (length(p.xz) < uE.y+.004) plan = tp; } }
    float ded = 0.;
    for (int i=0;i<pas;i++){ vec3 p = o+d*t; v = sg*dist(p,0.); if (v < .0005) break; t += max(v*.88,.0008); if (t > plan) break;
      if (p.y > uG.z || p.y < -.02 || dot(p.xz,p.xz) > uG.x*uG.x*1.02){ sorti = true; break; } }
    if (sorti && !verre) break;
    vec3 n; float n2; bool surf = plan < t;
    if (surf){ t = plan; o += d*t; n = nEau(o.xz); if (d.y > 0.) n = -n; n2 = med > 1.2 ? 1. : 1.333; if (dot(n,d) > -.01) n = normalize(n-d*(dot(n,d)+.02)); }
    else { o += d*t; n = normale(o,0.)*sg; if (dot(n,d) > 0.) n = -n; }
    S.T *= exp(-t*(verre ? vec3(.10,.055,.075) : med > 1.2 ? uEauT : vec3(0.)));
    if (!surf){ if (verre){ vec3 p = o - n*.02; float r = length(p.xz); vec2 k = champ(r, p.y); n2 = (k.y > .5 && p.y < uE.x && r < uE.y+.2) ? 1.333 : 1.; } else n2 = ng; }
    float cs = -dot(n,d), F = fr(cs, med, n2); vec3 R = reflect(d,n), rr = refract(d,n,med/n2);
    S.touche = 1.;
    if (dot(rr,rr) < .1){ d = R; o += n*.0025; continue; }              // réflexion totale
#ifdef VUE
    if (e < uRef || surf) S.L += S.T*F*min(reflet(R,.010+.03*float(e*e)),vec3(18.))*(surf ? uBrille : 1.);
#endif
    S.T *= 1.-F; d = rr; o -= n*.0025; med = n2;
  }
  S.o = o; S.d = d; return S;
}
`;
  // l'enveloppe : le profil lui-même, un peu gonflé (on ne calcule que les pixels du verre)
  const VS_VERRE = V3 + `layout(location=0) in vec4 aP; uniform mat4 uVP; uniform vec4 uG, uE, uV; uniform vec3 uPos; out vec3 vP;
void main(){ float w = clamp((aP.y-uE.w+.25)/(uG.w-uE.w+.25),0.,1.); float r = aP.x < 1e-4 ? 0. : (aP.x + uV.x*1.3*w*sqrt(w)*aP.x)*1.013;
  vP = vec3(aP.z*r, aP.y, aP.w*r)+uPos; gl_Position = uVP*vec4(vP,1.); }`;
  const FS_VERRE = V3 + `#define VUE
in vec3 vP; out vec4 o; uniform vec3 uOeil, uPos, uEauT, uCle; uniform int uPas, uEtapes, uRef; uniform float uBrille, uFinesse, uDet; uniform vec2 uJit; uniform int uPlus; uniform float uDisp;` + GLSL_CARTE + `
uniform vec3 uL; uniform mat4 uVP; uniform sampler2D uArr; uniform vec4 uAutres[3]; uniform int uNA; uniform sampler2D uBois, uOmb[4]; uniform vec4 uOmbR[4]; uniform vec2 uOmbT[4];
` + VERRE + `
@@TABLE@@
// un autre verre, derrière : son image déjà faite, prise là où le rayon le rencontre
vec3 loin(vec3 p, vec3 d, float f){
  for (int i=0;i<uNA;i++){ vec4 u = uAutres[i]; vec2 o = p.xz-u.xy; float a = dot(d.xz,d.xz), b = dot(o,d.xz), q = b*b-a*(dot(o,o)-u.z*u.z);
    if (q > 0.){ float t = -b/a; if (t > .05){ vec3 w = p+d*t; if (w.y > 0. && w.y < u.w){ vec4 k = uVP*vec4(w,1.); vec2 s = k.xy/k.w*.5+.5; if (min(s.x,s.y)>.002 && max(s.x,s.y)<.998) return texture(uArr,s).rgb; } } } }
  return fond(p,d,f); }
// rend la couleur et l'opacité ; détouré : ce qui traverse presque droit laisse voir la pièce derrière, ce qui est dévié (eau, jambe) lit le cabinet
vec4 voir4(vec3 oo, vec3 d, Sortie S);
vec3 voir(vec3 oo, vec3 d, Sortie S){
  vec3 c = S.L, w = S.o+uPos, dev = S.d-d; float fl = .006+.02*length(dev);
  if (uDisp > .5 && dot(dev,dev) > .004){ vec3 a = loin(w,normalize(S.d-dev*.030),fl), b = loin(w,S.d,fl), e = loin(w,normalize(S.d+dev*.036),fl); return c+S.T*vec3(a.r,b.g,e.b); }
  return c+S.T*loin(w,S.d,fl); }
vec4 voir4(vec3 oo, vec3 d, Sortie S){
  if (uDet < .5) return vec4(voir(oo,d,S),1.);
  vec3 dev = S.d-d; float droit = 1.-smoothstep(.04,.30,length(dev)); vec3 e = normalize(vec3(S.d.x,abs(S.d.y)*(S.d.y<0.?.5:1.)+.02,S.d.z));
  vec3 f = S.d.y < -.03 ? uCle*vec3(.040,.022,.014)+carte(e,.35)*.10 : carte(e,.02)*.8;
  return vec4(S.L+S.T*(1.-droit)*f, 1.-dot(S.T,vec3(.3333))*droit); }
void main(){ vec3 d = normalize(vP-uOeil), oo = uOeil-uPos, dx = dFdx(d), dy = dFdy(d); d = normalize(d+dx*uJit.x+dy*uJit.y);
  Sortie S = suivre(oo,d,uPas,uEtapes,1.545);
  // écartement des rayons voisins : là où le cristal courbe trop fort pour un seul rayon par pixel, on en suit d'autres dans le même pixel
  float et = length(fwidth(S.d)) + .5*length(fwidth(S.T)) + abs(dFdx(S.touche)) + abs(dFdy(S.touche));
  float n = S.touche, m = 1.; vec4 c = n > .5 ? voir4(oo,d,S) : vec4(0.);
  if (et > uFinesse){ for (int i=0;i<uPlus;i++){ vec2 j = i==0?vec2(.32,-.14):i==1?vec2(-.30,-.28):i==2?vec2(.10,.36):vec2(-.36,.16); vec3 q = normalize(d+dx*j.x+dy*j.y);
    Sortie Q = suivre(oo,q,uPas,uEtapes,1.545); if (Q.touche > .5){ c += min(voir4(oo,q,Q),vec4(12.)); n += 1.; } m += 1.; } }
  if (n < .5) discard;
  o = uDet > .5 ? c/m : vec4(c.rgb/n,1.); }`;
  // la table et son fond, communs au verre (à travers) et à la scène (directement)
  const TABLE = `
vec2 versOmbre(vec2 p, vec4 r, vec2 t){ vec2 q = p-r.xy; return vec2(dot(q,t),dot(q,vec2(-t.y,t.x)))/r.zw; }
vec3 lampe(vec2 p){ vec3 k = vec3(1.);
  { vec2 q = versOmbre(p,uOmbR[0],uOmbT[0]); if (max(abs(q.x),abs(q.y))<1.) k *= texture(uOmb[0],q*.5+.5).rgb; }
  { vec2 q = versOmbre(p,uOmbR[1],uOmbT[1]); if (max(abs(q.x),abs(q.y))<1.) k *= texture(uOmb[1],q*.5+.5).rgb; }
  { vec2 q = versOmbre(p,uOmbR[2],uOmbT[2]); if (max(abs(q.x),abs(q.y))<1.) k *= texture(uOmb[2],q*.5+.5).rgb; }
  { vec2 q = versOmbre(p,uOmbR[3],uOmbT[3]); if (max(abs(q.x),abs(q.y))<1.) k *= texture(uOmb[3],q*.5+.5).rgb; }
  return k; }
vec3 fond(vec3 p, vec3 d, float f){
  if (d.y < -.001){ float t = -p.y/d.y; vec3 q = p+d*t; if (q.z > -3.9 && t < 60.){
    float r2 = dot(q.xz,q.xz), att = 1./(1.+.075*r2+.0018*r2*r2);
    vec3 b = pow(textureLod(uBois,q.xz*.30+.13,clamp(log2(t*.35+f*30.),0.,5.)).rgb,vec3(2.2))*vec3(.36,.31,.29);
    vec3 k = lampe(q.xz); vec3 c = b*(uCle*3.4*uL.y*k*att+vec3(.010,.011,.016));
    float F = fr(-d.y,1.,1.45); vec3 R = vec3(d.x,-d.y,d.z); c += carte(R,.10)*F*.55*(.35+.65*att) + uCle*F*(k-1.)*step(vec3(1.),k)*.05;
    return c*smoothstep(14.,5.,length(q.xz)); } }
  if (d.z > -.01) return carte(d,f);
  vec3 m = p+d*((-10.-p.z)/d.z); return lointain(normalize(m-vec3(0.,1.1,0.)))*.75; }
`;
  const FS_SCENE = V3 + 'in vec2 vUv; out vec4 o; uniform vec3 uOeil,uAv,uX,uY,uL,uCle; uniform vec2 uDec; uniform float uDet; uniform sampler2D uBois, uOmb[4]; uniform vec4 uOmbR[4]; uniform vec2 uOmbT[4];' + GLSL_CARTE + 'float fr(float c,float n1,float n2){ float f=(n1-n2)/(n1+n2); f*=f; float x=1.-clamp(c,0.,1.),x2=x*x; return f+(1.-f)*x2*x2*x; }' + TABLE + `
void main(){ vec2 n = vUv*2.-1.-uDec; vec3 d = normalize(uAv+uX*n.x+uY*n.y); if (uDet > .5){ o = vec4(0.); if (d.y < -.001){ vec3 q = uOeil-d*(uOeil.y/d.y); vec3 k = lampe(q.xz); float b = smoothstep(5.,3.,length(q.xz-vec2(.4,0.)));   // détourés : l'ombre, et la lumière que le verre concentre
    o = vec4(uCle*max(k-1.,0.)*vec3(.075,.045,.028), clamp(1.-dot(min(k,1.),vec3(.3333)),0.,1.)*.62)*b; } return; }
  o = vec4(fond(uOeil,d,.004),1.); }`;
  /* photons : une grille régulière posée sur la table, remontée vers la lampe, puis suivie à travers le verre ; quatre photons par texel là où rien ne dévie */
  const VS_PHOTON = V3 + `uniform vec3 uL, uEauT; uniform vec4 uZone; uniform vec2 uAxe; uniform float uN; uniform int uNb;` + VERRE + `
out vec3 vT; void main(){ vec2 g = (vec2(float(gl_VertexID%uNb),float(gl_VertexID/uNb))+.5)/float(uNb)*2.-1.; vec2 q = uZone.xy + uAxe*g.x*uZone.z + vec2(-uAxe.y,uAxe.x)*g.y*uZone.w; // repère du verre
  vec3 o = vec3(q.x,0.,q.y)+uL*(uG.z*1.15/uL.y); Sortie S = suivre(o,-uL,34,8,uN); vec2 e = q; vT = vec3(.25);
  if (S.touche > .5){ if (S.d.y < -.05) e = S.o.xz+S.d.xz*(-S.o.y/S.d.y); else e = vec2(50.); vT = S.T*.25; }
  vec2 r = e-uZone.xy; gl_PointSize = 1.; gl_Position = vec4(dot(r,uAxe)/uZone.z, dot(r,vec2(-uAxe.y,uAxe.x))/uZone.w, 0., 1.); if (e.x > 40.) gl_Position = vec4(3.,3.,3.,1.); }`;
  const FS_PHOTON = V3 + `in vec3 vT; out vec4 o; uniform vec4 uMasque; void main(){ o = vec4(vT,1.)*uMasque; }`;
  const FS_FLOU = V3 + 'in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uD; void main(){ o = texture(uT,vUv)*.4 + (texture(uT,vUv+uD)+texture(uT,vUv-uD))*.24 + (texture(uT,vUv+uD*2.2)+texture(uT,vUv-uD*2.2))*.06; }';
  /* adoucit les bords (d'après FXAA, T. Lottes 2009) : les silhouettes naissent dans le nuanceur, l'antialiasing matériel ne les voit pas */
  const FS_NET = V3 + `in vec2 vUv; out vec4 o; uniform sampler2D uT, uS; uniform float uDet; uniform vec2 uPx;
float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 m = texture(uT,vUv).rgb; if (uDet > .5){ vec2 b = min(vUv,1.-vUv); float bord = smoothstep(0.,.14,min(b.x,b.y)); m *= mix(bord,1.,clamp(texture(uS,vUv).a,0.,1.)); } float M = lu(m), opa = uDet > .5 ? clamp(texture(uS,vUv).a,0.,1.) : 1., a = lu(texture(uT,vUv+vec2(-1.,-1.)*uPx).rgb), b = lu(texture(uT,vUv+vec2(1.,-1.)*uPx).rgb), c = lu(texture(uT,vUv+vec2(-1.,1.)*uPx).rgb), d = lu(texture(uT,vUv+vec2(1.,1.)*uPx).rgb);
  float mi = min(M,min(min(a,b),min(c,d))), ma = max(M,max(max(a,b),max(c,d))); if (ma-mi < max(.025,ma*.10)){ o = vec4(m,opa); return; }
  vec2 D = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float r = max((a+b+c+d)*.03,.008), k = 1./(min(abs(D.x),abs(D.y))+r); D = clamp(D*k,-7.,7.)*uPx;
  vec3 A = .5*(texture(uT,vUv+D*(1./3.-.5)).rgb+texture(uT,vUv+D*(2./3.-.5)).rgb), B = A*.5+.25*(texture(uT,vUv-D*.5).rgb+texture(uT,vUv+D*.5).rgb); float L = lu(B); o = vec4(L<mi||L>ma?A:B,opa); }`;

  const lesProgrammes = (C) => ({ carte: C.programme(null, D.FS_CARTE, 'carte'), verre: C.programme(VS_VERRE, FS_VERRE.replace('@@TABLE@@', TABLE), 'verre'), scene: C.programme(null, FS_SCENE, 'scène'), photon: C.programme(VS_PHOTON, FS_PHOTON, 'photons'), flou: C.programme(null, FS_FLOU, 'flou'), net: C.programme(null, FS_NET, 'bords nets'), fondre: C.programme(null, V3 + 'in vec2 vUv; out vec4 o; uniform sampler2D uT, uP; uniform float uK; void main(){ ivec2 i = ivec2(gl_FragCoord.xy); o = mix(texelFetch(uP,i,0), min(texelFetch(uT,i,0),vec4(24.)), uK); }', 'fondu'), copie: C.programme(null, V3 + 'in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); }', 'reprise') });
  function RENDU(C, T) {
    const gl = C.gl; let P = {}, tir = null, carte = null, loin_ = null, net = null, ldr = null, tmp = null, bois = null, ms = null, vaoVide = null, carteCle = '', echant = 4;
    const TO = 256; let derniere = null, expoVu = 1, passe_ = null, lien = false, tic = 0, fond_ = null, arr_ = null, cleAvant = '', garde = -1, affine = false, stables = 0; const copier = (a, b) => C.passe(P.copie, b, { uT: a }); let verres = [];
    function monter() {
      P = lesProgrammes(C);
      tir = T.creer(C, { niveaux: 6 }); bois = D.textureImage(C, 'cuve-noyer'); vaoVide = gl.createVertexArray(); carte = loin_ = ldr = tmp = fond_ = arr_ = passe_ = derniere = null; lien = false; cleAvant = ''; garde = -1; affine = false; carteCle = ''; ms = null;
    }
    // la carte du ciel, avec mipmaps
    function cuire(lum) {
      const k = JSON.stringify(lum); if (k === carteCle && carte) return false; carteCle = k;
      if (!carte) { carte = C.cible(1024, 512, { format: 'rgba16f' }); gl.bindTexture(gl.TEXTURE_2D, carte.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      if (!loin_) { loin_ = C.cible(1024, 512, { format: 'rgba16f' }); gl.bindTexture(gl.TEXTURE_2D, loin_.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
      C.passe(P.carte, loin_, Object.assign({ uFlou: 0.032 }, D.uniformesLumiere(lum), { uBandes: 0, uAnneau: lum.anneau * 0.06, uEclat: 0.35 })); C.passe(P.carte, carte, Object.assign({ uFlou: 0.004 }, D.uniformesLumiere(lum))); gl.bindTexture(gl.TEXTURE_2D, carte.t); gl.generateMipmap(gl.TEXTURE_2D); return true;
    }
    function preparer(vs) {
      verres = vs.map((v) => {
        const g = v.G, o = { v, sdf: C.texture(g.W, g.H, { format: 'rgba16f', donnees: g.T }), c: C.texture(512, 1, { format: 'rgba16f', donnees: v.R ? v.R.t : new Float32Array(2048) }), b: C.texture(v.NB, 1, { format: 'rgba16f', donnees: v.B, repete: true }), omb: blanche(), acc: C.cible(TO, TO, { format: 'rgba16f' }), cleO: '', enveloppe: enveloppe(v) };
        gl.bindTexture(gl.TEXTURE_2D, o.b.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return o;
      });
    }
    function blanche() { const c = C.cible(TO, TO, { format: 'rgba16f' }); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return c; }
    function enveloppe(v) {
      const n = 28, g = v.G, pts = [[0, -0.004], [v.V.dehors[1][0] + 0.03, -0.004]]; for (let i = 2; i < v.V.dehors.length; i++) { const p = v.V.dehors; const a = p[i - 1], b = p[Math.min(p.length - 1, i + 1)]; pts.push([p[i][0] + 0.022 + (v.V.facettes ? 0.02 : 0), p[i][1] + (b[1] - a[1] < 0.12 ? 0.02 : 0)]); } pts.push([g.bord + 0.022, g.haut + 0.025], [0, g.haut + 0.025]);
      const m = pts.length, d = new Float32Array(m * (n + 1) * 4), id = []; let k = 0; const e = 1 / Math.cos(Math.PI / n);
      for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; for (const p of pts) { d[k++] = p[0] * e; d[k++] = p[1]; d[k++] = Math.cos(a); d[k++] = Math.sin(a); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, f = c + 1; id.push(a, b, c, b, f, c); }
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(id), gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { n: id.length, tirer() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, id.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); } };
    }
    // le rectangle d'écran (origine en bas) qui contient les verres en mouvement, ou qui viennent de s'arrêter
    function rectangle(liste, VP, w, h) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const o of liste) { if (!o.vif) continue; const g = o.v.G;
        for (let k = 0; k < 16; k++) for (const y of [-0.01, g.haut * 1.03]) { const a = k / 8 * Math.PI, p = [o.v.px + Math.cos(a) * g.Rb * 1.1, y, o.v.pz + Math.sin(a) * g.Rb * 1.1],
          W = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; if (W <= 0.01) return null;
          const x = ((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / W * 0.5 + 0.5) * w, z = ((VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / W * 0.5 + 0.5) * h;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, z); y1 = Math.max(y1, z); } }
      if (x1 < x0) return null;
      const a = Math.max(0, Math.floor(x0) - 6), b = Math.max(0, Math.floor(y0) - 6);
      return [a, b, Math.max(1, Math.min(w, Math.ceil(x1) + 6) - a), Math.max(1, Math.min(h, Math.ceil(y1) + 6) - b)];
    }
    // uniformes d'un verre
    function uV(o, s) {
      const v = o.v, g = v.G, U = 0.05, k = v.R; const x = v.x * s.grossi * 0.10 * (v.vueK == null ? 1 : v.vueK), ri = v.ri;
      return { uSdf: o.sdf, uG: [g.Rb, g.y0, g.Ht, g.haut], uE: [v.niveau > 0.01 ? v.y : -9, ri, v.V.facettes, g.fondY], uV: [Math.abs(Math.cos(s.phase)) * x, Math.cos(2 * v.theta) * Math.sign(Math.cos(s.phase) || 1), Math.sin(2 * v.theta) * Math.sign(Math.cos(s.phase) || 1), s.phase],
        uC: o.c, uB: o.b, uR: [v.x * 0.0007 * s.grossi * Math.sign(Math.cos(s.phase) || 1), 0.0036 * s.grossi, k ? Math.round(k.kb * ri * U) : 60, 0.20], uPlat: 1, uFin: k ? Math.max(0, Math.min(1, (s.pxU || 200) * k.lambda / U / 3.2 - 0.7)) : 0, uEauT: s.teinte };
    }
    function zone(o, L) { const g = o.v.G, l = Math.hypot(L[0], L[2]) || 1e-3, ax = [-L[0] / l, -L[2] / l], long = g.haut * l / L[1]; const h = (long + 2 * g.Rb) / 2 + 0.25; return { c: [ax[0] * (long / 2 + 0.05), ax[1] * (long / 2 + 0.05)], h, w: g.Rb * 1.75, ax }; }
    /* Les photons d'un verre : jamais tous à la fois. D'abord une passe grossière (un photon par texel), puis la passe fine (quatre, et trois couleurs),
       découpées en tranches de quelques dizaines de milliers ; l'ancienne ombre reste en place jusqu'à ce que la nouvelle soit entière. */
    let version = 0;
    function photons(o, s, disp, budget) {
      const L = s.lum.L, z = zone(o, L), cle = [o.v.niveau.toFixed(3), L.map((x) => x.toFixed(3)), s.teinte.map((x) => x.toFixed(2)), disp].join(); if (!o.z) o.z = z;
      if (!o.travail) {
        if (cle === o.cleO && o.fin) return budget; const fin = cle === o.cleO && o.gros;
        o.travail = { cle, z, fin, n: fin ? 512 : 256, i: 0, passes: fin && disp ? [[1.535, [4, 0, 0, 0]], [1.545, [0, 4, 0, 0]], [1.560, [0, 0, 4, 0]]] : [[1.545, [4, 4, 4, 0]]], u: Object.assign({ uL: L.slice(), uAxe: z.ax, uZone: [z.c[0], z.c[1], z.h, z.w] }, uV(o, Object.assign({}, s, { grossi: 0 })), { uPlat: 0 }) };
        gl.bindFramebuffer(gl.FRAMEBUFFER, o.acc.f); gl.viewport(0, 0, TO, TO); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      const t = o.travail, total = t.n * t.n; gl.bindFramebuffer(gl.FRAMEBUFFER, o.acc.f); gl.viewport(0, 0, TO, TO); gl.disable(gl.DEPTH_TEST); C.melange('add'); gl.bindVertexArray(vaoVide);
      while (budget > 0 && t.i < total * t.passes.length) {
        const p = Math.floor(t.i / total), d = t.i % total, n = Math.min(budget, total - d), e = 1 / (t.n * t.n / (TO * TO));
        C.utiliser(P.photon, Object.assign({}, t.u, { uN: t.passes[p][0], uNb: t.n, uMasque: t.passes[p][1].map((x) => x * e) })); gl.drawArrays(gl.POINTS, d, n); t.i += n; budget -= n;
      }
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
      if (t.i >= total * t.passes.length) {
        if (!tmp) tmp = C.cible(TO, TO, { format: 'rgba16f' }); const l = t.fin ? 1.3 : 1.7;
        C.passe(P.flou, tmp, { uT: o.acc, uD: [l / TO, 0] }); C.passe(P.flou, o.omb, { uT: tmp, uD: [0, l / TO] });
        o.z = t.z; o.cleO = t.cle; o.gros = true; o.fin = t.fin; o.travail = null; version++;
      }
      return budget;
    }
    monter();
    return {
      preparer, echantillons(n) { if (n !== echant) { echant = n; if (ms) { ms.liberer(); ms = null; } } },
      /* s : { cam, w, h, lum, phase, grossi, pas, etapes, reflets, dispersion, teinte, expo, t } */
      /* Ce qui ne bouge pas n'est pas recalculé : si rien ne vibre et que l'œil est immobile, l'image reste ; sinon la table et les verres au repos,
         du plus lointain jusqu'au premier qui chante, sont repris d'une image gardée. Rend false si rien n'a été dessiné. */
      dessiner(s) {
        if (C.perdu || !verres.length || !P.verre) return false; cuire(s.lum);
        for (const o of verres) { if (o.v.neuf && o.v.R) { C.envoyer(o.c, o.v.R.t); o.v.neuf = false; } o.vif = o.v.x > 0.035; if (o.vif || o.actif) { C.envoyer(o.b, o.v.B); o.actif = o.vif; } }
        for (const o of verres) if (!o.z) o.z = zone(o, s.lum.L);
        let bud = s.photons || 32768; if (s.tout) for (const o of verres) while (photons(o, s, s.dispersion, 1e9) < 1e9) { /* tout de suite : photo */ } else for (const o of verres) if (bud > 0) bud = photons(o, s, s.dispersion, bud);
        const det = s.detoure ? 1 : 0, { cam } = s, L = s.lum, ordre = verres.slice().sort((a, b) => ((b.v.px - cam.oeil[0]) ** 2 + (b.v.pz - cam.oeil[2]) ** 2) - ((a.v.px - cam.oeil[0]) ** 2 + (a.v.pz - cam.oeil[2]) ** 2));
        const cle = [s.w, s.h, version, det, s.pas, s.etapes, s.brille.toFixed(3), carteCle, s.teinte.map((x) => x.toFixed(3)), Array.from(cam.VP, (x) => x.toFixed(4)), verres.map((o) => o.v.niveau.toFixed(4) + (o.vif ? 'v' : '') + o.v.px.toFixed(3))].join();
        const calme = cle === cleAvant; cleAvant = cle; if (!calme) garde = -1;
        const vif = ordre.findIndex((o) => o.vif || (o.vuVif && !o.vif)); for (const o of verres) o.vuVif = o.vif;
        // l'œil s'arrête, rien ne vibre : une dernière image à plusieurs rayons par pixel, puis plus rien
        const pose = calme && vif < 0 && !s.tout; const finir = () => { tir.composer(derniere, ldr, { courbe: 'aces', expo: s.expo || 1, halo: det ? 0.14 : 0.30, vignette: det ? 0 : 0.6, grain: det ? 0 : 1.2 / 255, t: s.t || 0 }); C.passe(P.net, null, { uT: ldr, uS: derniere, uDet: det, uPx: [1 / s.w, 1 / s.h] }); expoVu = s.expo; return true; };
        // seule la force de la lumière a changé (le feu vacille) : on redéveloppe la même image
        if (pose && affine) { if (Math.abs(s.expo - expoVu) < 0.008 || !derniere) return false; return finir(); } affine = pose;
        const plus = pose || s.tout ? s.pose : s.plus, finesse = pose || s.tout ? 0.16 : s.finesse;
        if (!ms || ms.w !== s.w || ms.h !== s.h) { if (ms) ms.liberer(); ms = D.cibleMS(C, s.w, s.h, echant); tir.taille(s.w, s.h); if (fond_) C.liberer(fond_); fond_ = C.cible(s.w, s.h, { format: 'rgba16f' }); if (arr_) { C.liberer(arr_); arr_ = null; } garde = -1; }
        const R4 = new Float32Array(16), T4 = new Float32Array(8); verres.forEach((o, i) => { R4.set([o.v.px + o.z.c[0], o.v.pz + o.z.c[1], o.z.h, o.z.w], i * 4); T4.set(o.z.ax, i * 2); });
        const lier = (Pr, u) => { let n = C.utiliser(Pr, u); // tableaux : hors de la table simple de la brique
          for (let i = 0; i < 4; i++) { const o = verres[Math.min(i, verres.length - 1)]; gl.activeTexture(gl.TEXTURE0 + n + i); gl.bindTexture(gl.TEXTURE_2D, o.omb.t); } gl.uniform1iv(Pr.u.uOmb, [n, n + 1, n + 2, n + 3]); gl.uniform4fv(Pr.u.uOmbR, R4); gl.uniform2fv(Pr.u.uOmbT, T4); };
        const com = { uCarte: carte, uLoin: loin_, uBois: bois, uL: L.L, uCle: L.cle, uOeil: cam.oeil };
        ms.lier(); gl.clearColor(0, 0, 0, det ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
        // l'œil immobile, un verre qui chante : un rayon par pixel, décalé à chaque image, fondu avec les précédentes (le ralenti est lent : rien ne traîne)
        const suite = calme && !pose && !s.tout; tic++; const van = (n, b) => { let f = 1, r = 0; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - 0.5; }, jit = suite ? [van(1 + tic % 8, 2) * 0.9, van(1 + tic % 8, 3) * 0.9] : [0, 0];
        let debut = 0; const seuil = calme && vif > -1 ? vif : -1;                 // jusqu'où garder
        /* Rien n'a changé que la vibration : on ne refait que le rectangle des verres qui bougent ; hors de lui, la cible (et le fondu) gardent
           l'image d'avant. Seulement après deux images entières de suite, et avec un échantillon (la cible multiple est vidée après usage). */
        const meme = suite && seuil > -1 && garde === vif && ms.echantillons === 1; stables = meme ? stables + 1 : 0; const coupe = stables > 9 && rectangle(ordre, cam.VP, s.w, s.h);
        if (stables === 10 && passe_ && lien) C.passe(P.copie, passe_, { uT: passe_ });   // les deux mémoires du fondu égales : rien ne papillonne hors du rectangle
        if (coupe) { gl.enable(gl.SCISSOR_TEST); gl.scissor(coupe[0], coupe[1], coupe[2], coupe[3]); }
        if (garde >= 0 && garde === vif) { C.utiliser(P.copie, { uT: fond_ }); C.plein(); debut = garde; }
        else { garde = -1; lier(P.scene, Object.assign({ uAv: cam.av, uX: cam.uX, uY: cam.uY, uDec: cam.dec, uDet: det }, com)); C.plein(); }
        for (let io = debut; io < ordre.length; io++) {
          const o = ordre[io], A = new Float32Array(12); let na = 0;
          if (garde < 0 && io === seuil) { ms.resoudre(true); copier(ms.tex, fond_); garde = seuil; ms.lier(); }
          if (!det) for (let j = 0; j < io && na < 3; j++) { const q = ordre[io - 1 - j].v; if (Math.abs(q.px) + Math.abs(q.pz) < 5) A.set([q.px, q.pz, q.G.Rb, q.G.Ht], na++ * 4); }
          let arr = ms.arriere; if (na) { if (io === debut && garde === io) arr = fond_; else if (ms.echantillons > 1) { ms.resoudre(true); ms.lier(); } else { if (!arr_) arr_ = C.cible(s.w, s.h, { format: 'rgba16f' }); if (coupe) gl.disable(gl.SCISSOR_TEST); copier(ms.tex, arr_); if (coupe) gl.enable(gl.SCISSOR_TEST); arr = arr_; ms.lier(); } }
          gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
          lier(P.verre, Object.assign({ uVP: cam.VP, uPos: [o.v.px, 0, o.v.pz], uPas: s.pas, uEtapes: s.etapes, uRef: s.reflets, uDet: det, uJit: jit, uBrille: s.brille || 1, uPlus: plus || 0, uFinesse: finesse || 0.3, uDisp: s.dispersion ? 1 : 0, uArr: arr || bois, uNA: arr ? na : 0 }, com, uV(o, s)));
          if (P.verre.u.uAutres) gl.uniform4fv(P.verre.u.uAutres, A); if (det) C.melange('premult'); o.enveloppe.tirer(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
        }
        ms.resoudre(); let vue = ms.tex;
        if (suite) {
          if (!passe_ || passe_.w !== s.w || passe_.h !== s.h) { if (passe_) C.liberer(passe_); passe_ = C.double(s.w, s.h, { format: 'rgba16f' }); lien = false; }
          C.passe(P.fondre, passe_, { uT: ms.tex, uP: passe_, uK: lien ? 0.26 : 1 }); vue = passe_.lire; lien = true;
        } else lien = false;
        gl.disable(gl.SCISSOR_TEST);
        if (!ldr || ldr.w !== s.w || ldr.h !== s.h) { if (ldr) C.liberer(ldr); ldr = C.cible(s.w, s.h, { format: 'rgba8' }); }
        derniere = vue; finir(); return true;
      },
      oublier() { affine = false; cleAvant = ''; },
      restaurer() { monter(); }, liberer() { if (ms) ms.liberer(); C.toutLiberer(); },
    };
  }
  CY.VERRE_RENDU = RENDU; RENDU.programmes = lesProgrammes;
})();
