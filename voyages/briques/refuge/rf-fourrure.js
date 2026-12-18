/* Le refuge vivant — rf-fourrure.js (agent R : la fourrure)
   Trois niveaux de détail, une seule lumière (celle du décor) :
     P (près)   : les mèches de l'ancien module (rubans instanciés, 8 types de poil, touffes, frisure, caresse qui
                  couche et oriente le poil sous un ou deux doigts, inertie à la réception), reprises presque telles
                  quelles, éclairées par le soleil et le ciel du village (deux reflets décalés de Kajiya et Kay, liseré
                  doré en contre-jour, ombre propre dans la toison, ombres portées du décor) ; un appel par créature.
     M (milieu) : coquilles (copies gonflées de la peau) où des brins effilés naissent d'une grille 3D tirée au sort,
                  avec touffes, même pigment, même caresse ; TOUTES les créatures M en un seul appel.
     L (loin)   : peau « velours » + quelques coquilles fondues en moyenne ; un seul appel aussi.
   Moments : enduit de purée (poils agglutinés, humides, brillants, couleur des fruits), hérissé / lissé, lueur de la
   toison quand on parle (teinte), pelage mêlé d'un individu fusionné (volutes des pelages de ses membres),
   pendant une fusion ou une mitose chaque participant garde ses poils, projetés sur la masse commune.
   API : RF.fourrure.creer(THREE, U) → fabrique de matériaux (U : uniformes partagés fournis par rf-rendu.js).
   Reprend les nuanceurs de l'ancien module (pigment, zones de robe, races de poil, mèches, duvet). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  /* ── Pigment, robes, races de poil (repris de l'ancien module ; « Taches » mêlées dans la toison) ── */
  const PIGMENT = /* glsl */ `
float rfH13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float rfBruit(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(rfH13(i),rfH13(i+vec3(1,0,0)),f.x),mix(rfH13(i+vec3(0,1,0)),rfH13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(rfH13(i+vec3(0,0,1)),rfH13(i+vec3(1,0,1)),f.x),mix(rfH13(i+vec3(0,1,1)),rfH13(i+vec3(1,1,1)),f.x),f.y),f.z); }
// paramètres de robe de la créature courante (chargés par rfChargerRobe)
vec4 rP1, rP2, rP3; vec3 rRoot, rMid, rTip, rOther, rEnduitC, rTeinte; float rEnduit, rNbPel, rSel, rTeinteF, rDecal;
vec3 rRoot2, rMid2, rTip2, rRoot3, rMid3, rTip3;
void rfChargerRobe(int row){
  rP1=rfT(row,10); rP2=rfT(row,11); rP3=rfT(row,12);
  vec4 a=rfT(row,13); rRoot=a.rgb; rEnduit=a.w; a=rfT(row,14); rMid=a.rgb; rDecal=a.w;
  a=rfT(row,15); rTip=a.rgb; rNbPel=a.w; a=rfT(row,16); rOther=a.rgb; rSel=a.w;
  a=rfT(row,17); rEnduitC=a.rgb; rTeinteF=a.w; rTeinte=rfT(row,18).rgb;
  if(rNbPel>1.5){ rRoot2=rfT(row,24).rgb; rMid2=rfT(row,25).rgb; rTip2=rfT(row,26).rgb;
                  rRoot3=rfT(row,27).rgb; rMid3=rfT(row,28).rgb; rTip3=rfT(row,29).rgb; }
}
float rfZone(vec3 p){
  float m=rP3.z, field;
  if(m<.5) return 0.;
  if(m<1.5) field=.31-abs(p.x+.18*p.y);
  else if(m<2.5) field=-p.y+.16*sin(p.x*4.+p.z*3.)-.10;
  else if(m<3.5){ // taches : bords effrangés, mêlés dans la toison (plus d'aplat de plastique)
    field=sin(p.x*6.8+p.z*2.7)*cos(p.y*6.1+p.z*5.7)+.21*sin(p.z*8.0)-.16;
    field+=(rfBruit(p*14.)-.5)*.55+(rfBruit(p*37.)-.5)*.3;
  }
  else field=p.x+p.y*.19+p.z*.12;
  return smoothstep(-.075,.075,field);
}
vec3 rfRace(float style){
  if(style<.5)return vec3(.32,.08,.84);
  if(style<1.5)return vec3(1.,.28,1.);
  if(style<2.5)return vec3(1.59,.23,.78);
  if(style<3.5)return vec3(1.22,1.57,1.23);
  if(style<4.5)return vec3(.90,.48,1.42);
  if(style<5.5)return vec3(1.49,.78,.97);
  if(style<6.5)return vec3(1.78,.09,.93);
  return vec3(1.24,2.0,1.46);
}
float rfMotif(vec3 p){
  float pat=rP2.w;
  float cloud=sin(p.x*4.9+p.z*2.7+sin(p.y*6.0))*cos(p.z*6.9+p.y*5.7-sin(p.x*4.));
  if(pat<.5) return smoothstep(-.8,.85,p.y+p.x*.18);
  if(pat<1.5) return 1.-smoothstep(-.29,.88,p.y+cloud*.18);
  if(pat<2.5) return smoothstep(-.22,.55,cloud*.75+sin(p.y*8.+p.z*5.)*.26);
  if(pat<3.5) return smoothstep(-.40,.64,cloud*.37-p.y*.68+p.x*.23);
  if(pat<4.5) return smoothstep(-.25,.5,sin(p.x*17.+p.y*14.+cloud*4.)*cos(p.z*21.-p.x*7.));
  return .5;
}
// Volutes d'un pelage mêlé : quel pelage de membre domine en n (0, 1 ou 2), avec un bord doux.
float rfVolute(vec3 q, float j){ return rfBruit(q*2.3+vec3(j*3.7,1.3,j*1.9))+.5*rfBruit(q*5.1+j*5.3); }
vec3 rfVolutes(vec3 n){
  float a=rfVolute(n,0.), b=rfVolute(n,1.), c=rNbPel<2.5?-9.:rfVolute(n,2.);
  vec3 w=exp((vec3(a,b,c)-max(a,max(b,c)))*14.); return w/(w.x+w.y+w.z);
}
vec3 rfPigment(vec3 n,float f,float variation){
  float grad=rP2.z;
  float t=mix(.50,rfMotif(n),grad);
  vec3 ro=rRoot, mi=rMid, ti=rTip;
  if(rNbPel>1.5){ vec3 w=rfVolutes(n); ro=ro*w.x+rRoot2*w.y+rRoot3*w.z; mi=mi*w.x+rMid2*w.y+rMid3*w.z; ti=ti*w.x+rTip2*w.y+rTip3*w.z; }
  vec3 c=mix(ro,mi,clamp(.08+t*.83+variation*.32+f*.23,0.,1.));
  vec3 main=mix(c,ti,clamp(f*f*(.40+t*.55+variation*.21)+t*.068,0.,1.));
  vec3 other=rOther*(.41+.34*t+.33*f+variation*.12);
  float twoTone=mod(rP3.w,2.);
  return mix(main,other,rfZone(n)*twoTone);
}
`;

  /* ── Lumière commune (mêmes uniformes que le soleil et le ciel du décor) ── */
  const LUMIERE = /* glsl */ `
uniform vec3 uSoleilDir, uSoleilCoul, uCielHaut, uCielBas;
uniform float uNuit, uOmbreOn, uExpoFourrure;
uniform highp sampler2DShadow uOmbreCarte;
uniform mat4 uOmbreMat;
uniform vec2 uOmbreTexel;
uniform vec4 uLueurs[4];      // position.xyz, portée
uniform vec3 uLueursCoul[4];
uniform vec4 uBrume;          // couleur.rgb, densité
float rfOmbre(vec3 pw, vec3 nw){
  if(uOmbreOn<.5) return 1.;
  vec4 sc=uOmbreMat*vec4(pw+nw*.02+uSoleilDir*.015,1.);
  vec3 c=sc.xyz/sc.w;
  if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.;
#ifdef RF_LOIN
  return texture(uOmbreCarte,vec3(c.xy,c.z-.002));
#endif
  float s=0.; vec2 t=uOmbreTexel;
  s+=texture(uOmbreCarte,vec3(c.xy,c.z-.0015));
  s+=texture(uOmbreCarte,vec3(c.xy+vec2(t.x,t.y)*1.3,c.z-.0015));
  s+=texture(uOmbreCarte,vec3(c.xy+vec2(-t.x,t.y)*1.3,c.z-.0015));
  s+=texture(uOmbreCarte,vec3(c.xy+vec2(t.x,-t.y)*1.3,c.z-.0015));
  s+=texture(uOmbreCarte,vec3(c.xy+vec2(-t.x,-t.y)*1.3,c.z-.0015));
  return s*.2;
}
vec3 rfLueurs(vec3 pw, vec3 nw){
  vec3 s=vec3(0.);
  for(int i=0;i<4;i++){ vec4 l=uLueurs[i]; if(l.w<=0.) continue; vec3 d=l.xyz-pw; float r=length(d);
    float a=max(0.,1.-r/l.w); s+=uLueursCoul[i]*a*a*(.35+.65*max(dot(nw,d/r),0.)); }
  return s;
}
// alb : albédo linéaire ; N : normale de la toison ; T : direction du poil ; V : vers l'œil ; depth : 0 racine → 1 pointe
// sh : ombre portée ; spec : brillance (enduit, soie)
vec3 rfEclairer(vec3 alb, vec3 N, vec3 T, vec3 V, float depth, vec3 pw, float sh, float spec){
  vec3 L=uSoleilDir;
  // le tirage AgX lave les teintes vives : on rend aux pelages la saturation de l'ancien rendu
  alb=max(mix(vec3(dot(alb,vec3(.2126,.7152,.0722))),alb,1.38),vec3(0.));
  float ndl=dot(N,L);
  float wrap=clamp((ndl+.28)/1.28,0.,1.);
  // le dessous du corps, près du sol, reçoit moins de ciel (le ventre sombre de l'ancien rendu)
  float ventre=mix(.32,1.,smoothstep(-.85,.45,N.y));
  float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.3);
  float self=mix(.26,1.,pow(clamp(depth,0.,1.),.8));            // la toison s'ombre elle-même vers la racine
  vec3 ciel=mix(uCielBas,uCielHaut,clamp(N.y*.5+.5,0.,1.));
  vec3 col=alb*(uSoleilCoul*wrap*wrap*sh*mix(.62,1.,depth)+ciel*self*.75*ventre);
  // deux reflets de Kajiya et Kay : blanc décalé vers la pointe, teinté décalé vers la racine
#ifndef RF_LOIN
  vec3 H=normalize(L+V);
  vec3 T1=normalize(T+N*.10), T2=normalize(T-N*.16);
  float d1=dot(T1,H), d2=dot(T2,H);
  float s1=pow(max(0.,sqrt(max(0.,1.-d1*d1))),110.), s2=pow(max(0.,sqrt(max(0.,1.-d2*d2))),26.);
  float vis=sh*smoothstep(-.25,.35,ndl)*depth;
  col+=uSoleilCoul*vis*(s1*.10*(1.+spec*1.2)+alb*s2*.42*(1.+spec*.6))*(.7+.3*spec);
#endif
  // contre-jour : le soleil traverse les pointes (liseré doré de l'ancien module, désormais lié au vrai soleil)
  float back=pow(clamp(dot(V,-L),0.,1.),2.5);
  vec3 dore=vec3(1.,.70,.38);
  col+=uSoleilCoul*dore*rim*(.10+back*.9)*sh*(.25+.75*depth)*sqrt(max(alb,vec3(.02)))*.55;
  // lustre de bord par le ciel et petite lumière chaude par le dessus (comme avant)
  col+=ciel*alb*rim*.38*ventre;
  col+=uSoleilCoul*vec3(.21,.17,.10)*.25*rim*max(N.y+.2,0.)*(.25+depth)*sh;
  col+=alb*rfLueurs(pw,N)*(.5+.5*depth);
#ifdef RF_LOIN
  { vec3 Hm=normalize(L+V); col+=uSoleilCoul*sh*pow(max(dot(N,Hm),0.),40.)*.25*spec; }
#endif
  return col*uExpoFourrure;
}
vec3 rfBrumer(vec3 c, vec3 pw){
  if(uBrume.w<=0.) return c;
  float d=length(pw-cameraPosition);
  float k=d*uBrume.w;
  return mix(c,uBrume.rgb,1.-exp(-k*k));   // même loi que scene.fog (FogExp2) : la créature et le sol voient la même brume
}
`;

  const ENTETE = '';

  /* ── Peau (P : une créature par appel ; I : toutes les créatures d'un niveau en un appel) ── */
  const PEAU_VERT = /* glsl */ `
#ifdef RF_INST
uniform float uBase;
#else
uniform float uRow;
#endif
uniform float uGonfle;
flat varying int vRow;
varying vec3 vRoot, vNw, vPw;
varying float vAplat;
void main(){
#ifdef RF_INST
  int row=int(uBase+.5)+gl_InstanceID;
#else
  int row=int(uRow+.5);
#endif
  vRow=row;
  rfCharger(row);
  vec3 n=normalize(position);
  vec3 p=rfForme(n,rfGrain(n)-.021+uGonfle*(.18*cPr.y));
  vec3 nl=rfNormale(n);
  vec3 pw=cC+cR*rfRot(cQ,p);
  vec3 nw=normalize(rfRot(cQ,nl));
  vAplat=rfContacts(pw,nw);
  rfProjeter(pw,nw);
  vRoot=n; vNw=nw; vPw=pw;
  gl_Position=projectionMatrix*viewMatrix*vec4(pw,1.);
}`;
  const PEAU_FRAG = /* glsl */ `
uniform sampler2D uDuvet;
flat varying int vRow;
varying vec3 vRoot, vNw, vPw;
varying float vAplat;
float rfVisibleMorph(vec3 pw){
  vec4 m=rfT(vRow,23); if(m.x<-.5) return 1.;
  int e=int(m.x+.5), soi=int(m.y+.5); float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
  float amp=m.w>.5?.12:.1+2.3*m.z*m.z;
  vec3 c0=vec3(0.); for(int j=0;j<6;j++){ if(j>=nb) break; c0+=uMorphC[e*6+j].xyz; } c0/=float(max(nb,1));
  vec3 q=normalize(pw-c0+1e-5);
  float mine=-1e9, best=-1e9;
  for(int j=0;j<6;j++){ if(j>=nb) break; vec4 mc=uMorphC[e*6+j];
    float s=-(length(pw-mc.xyz)-mc.w)/k+amp*(rfBruit(q*2.3+vec3(float(j)*3.7,1.3,float(j)*1.9))+.5*rfBruit(q*5.1+float(j)*5.3))*3.;
    if(j==soi) mine=s; else best=max(best,s); }
  return mine>=best-.02?1.:0.;
}
void main(){
  rfChargerRobe(vRow);
  if(rfVisibleMorph(vPw)<.5) discard;
  vec3 n=normalize(vRoot), N=normalize(vNw), V=normalize(cameraPosition-vPw);
#ifdef RF_LOIN
  vec3 c=rfPigment(n,.2,.15)*.82;
#else
  vec3 d=vec3(n.x*1.1+n.y*1.82-n.z*.29,n.z*1.4+n.x*.65,n.y*.9+n.z*.82);
  float broad=sin(d.z*21.+cos(d.x*14.)+sin(d.y*11.))*.5+.5;
  float nearField=sin(d.x*130.+sin(d.y*36.)*4.+broad*4.)*cos(d.y*146.+sin(d.z*65.)*2.);
  vec3 axis=normalize(abs(n)+.01);
  vec2 slant=vec2(n.y*1.09+.18*n.x+.095*sin(n.z*5.+n.x*4.),n.x+.22*n.z);
  float nap=mix(texture(uDuvet,slant.yx*1.1).r,texture(uDuvet,(n.zy+vec2(n.x*.22,n.z*.31))*.97).r,axis.x*axis.x);
  float fine=nearField*.028+broad*.098+(nap-.5)*.49;
  vec3 c=rfPigment(n,.27+fine,.15);
  c*=.92+fine*1.45+(.92-rP1.z)*.13;
  float fine_=fine;
#endif
  float enduit=rEnduit;
  c=mix(c,rEnduitC*.6,enduit*.6)*(1.-.28*enduit);   // purée : teinte du fruit, et le poil mouillé fonce
  float sh=rfOmbre(vPw,N);
  vec3 T=normalize(cross(N,vec3(0.,0.,1.))+vec3(0.,-.3,0.));
  vec3 col=rfEclairer(c,N,T,V,.24+enduit*.3,vPw,sh,enduit);
  col*=1.-vAplat*.35;
  col+=rTeinte*rTeinteF*.25;
  col=rfBrumer(col,vPw);
  gl_FragColor=vec4(col,1.);
  ${'#include <tonemapping_fragment>'}
  ${'#include <colorspace_fragment>'}
}`;

  /* ── Mèches (niveau P) : l'ancien nuanceur, dans le repère local du corps, puis le monde ── */
  const MECHE_VERT = /* glsl */ `
uniform float uRow;
attribute vec4 aSeed, aGroom, aField;
attribute vec3 aRoot;
flat varying int vRow;
varying vec3 vRoot, vNw, vPw, vTw;
varying vec4 vFiber;
void main(){
  int row=int(uRow+.5); vRow=row;
  rfCharger(row);
  vec4 r1=rfT(row,10), r2=rfT(row,11), r3=rfT(row,12);
  float uShape=r1.x, uLength=r1.y, uDensity=r1.z, uSoftness=r1.w, uWave=r2.x, uTuft=r2.y;
  float uInertia=cRes.w;
  float enduit=rfT(row,13).w;
  float her=cHer;
  float t=uTemps+rfT(row,14).w;
  vec4 bA=rfT(row,19), dA=rfT(row,20), bB=rfT(row,21), dB=rfT(row,22);
  vec3 uBrushA=bA.xyz, uDirA=dA.xyz, uBrushB=bB.xyz, uDirB=dB.xyz; vec2 uPress=vec2(bA.w,dA.w);
  vec3 n=aRoot;
  vec3 localView=rfRotInv(cQ,normalize(cameraPosition-cC));
  if(aSeed.w>uDensity||dot(n,localView)<-.66){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 p=rfForme(n,aGroom.w), g=aGroom.xyz;
  // zones de robe pour le second type de poil
  rP3=r3; float zone=0.; { float m=r3.z; if(m>.5){ float field;
    if(m<1.5) field=.31-abs(n.x+.18*n.y); else if(m<2.5) field=-n.y+.16*sin(n.x*4.+n.z*3.)-.10;
    else if(m<3.5) field=sin(n.x*6.8+n.z*2.7)*cos(n.y*6.1+n.z*5.7)+.21*sin(n.z*8.0)-.16; else field=n.x+n.y*.19+n.z*.12;
    zone=smoothstep(-.075,.075,field); } }
  float style=mix(r3.x,r3.y,zone*step(1.5,r3.w));
  vec3 fiber=rfRace(style);
  float wool=smoothstep(1.,1.65,fiber.y);
  float plush=1.-smoothstep(.0,.48,abs(style-4.));
  float shag=1.-smoothstep(.0,.47,abs(style-5.));
  float silk=1.-smoothstep(.0,.49,abs(style-6.));
  vec3 normal=rfNormale(n);
  float f=uv.x, side=uv.y; float seed=aSeed.x;
  float land=uInertia;
  float flutter=abs(land)>.012?sin(t*(2.5+seed*3.)+seed*10.)*land:0.;
  vec3 brush=vec3(0.);
  float flattening=0.;
  if(uPress.x>.016||uPress.y>.016){
    vec3 da=n-uBrushA,db=n-uBrushB;
    float strengthA=exp(-dot(da,da)*8.5)*uPress.x;
    float strengthB=exp(-dot(db,db)*8.5)*uPress.y;
    brush=(uDirA-n*dot(uDirA,n))*strengthA+(uDirB-n*dot(uDirB,n))*strengthB;
    flattening=clamp(strengthA+strengthB,0.,.91);
  }
  // hérissé (>0) : le poil se dresse ; lissé (<0) : il se couche ; enduit : mèches humides agglutinées
  flattening=clamp(flattening+max(-her,0.)*.55+enduit*.35,0.,.95);
  float waves=aField.x;
  float curl=aField.y;
  float guard=aSeed.y;
  float tuftPatch=clamp(.60+.40*waves+.26*curl,0.,1.);
  float len=uLength*(.120+guard*(.218+shag*.16)+aSeed.z*.074+uTuft*tuftPatch*.157);
  len*=1.+.21*waves+.12*curl;
  len*=1.+max(her,0.)*.18-enduit*.18;
  g=normalize(g+cross(n,g)*(.26*waves+curl*(.37+shag*.45)+.17*(seed-.5)));
  len*=fiber.x*(.69+.31*smoothstep(-.91,.54,n.y*.65+n.x*.29-n.z*.35));
  vec3 crossFlow=normalize(cross(n,g));
  float w=(uWave*(.42+guard*.55)+uTuft*.28*waves)+fiber.y*.36;
  float tufts=uTuft+enduit*1.4;
  vec3 bunch=crossFlow*(curl*.23*tufts+sin(f*(5.2+fiber.y*4.)+curl*2.+seed*.65)*w*.41*(1.-enduit*.7)+aField.z*tufts*.48)
           +g*(.40+uSoftness*.60+aField.w*tufts*.49+silk*.38-plush*.34)*(1.-max(her,0.)*.6)+brush*1.76;
  float coil=f*8.6+waves*3.1+curl*2.7;
  bunch+=wool*(g*cos(coil)+crossFlow*sin(coil))*.41*(1.-enduit*.6);
  vec3 lift=normal*(f*(1.-f*(.18+uSoftness*.21+silk*.16-plush*.14))*(1.-.73*flattening)*(1.+max(her,0.)*.5)
           +f*f*.07*flutter*(guard+.27));
  vec3 at=p-normal*.021*(1.-f)+len*(lift+bunch*f*f+crossFlow*land*.25*f*f+g*flutter*.18*f*f);
  vec3 straight=normal*(.91-.58*f-.36*flattening)+bunch*(1.9*f)+crossFlow*w*cos(f*6.+curl*2.)*f*1.1;
  // vers le monde
  vec3 pw=cC+cR*rfRot(cQ,at);
  vec3 nw=normalize(rfRot(cQ,normal));
  vec3 tw=normalize(rfRot(cQ,straight));
  // contacts et fusion : la racine suit la surface commune, la mèche suit sa racine
  vec3 root=cC+cR*rfRot(cQ,p), rootN=nw, root0=root;
  rfContacts(root,rootN);
  float wSoi=rfProjeter(root,rootN);
  pw+=root-root0;
  if(cMorph.x>-.5){ vec3 off=rfTournerVers(pw-root,nw,rootN); pw=root+off; tw=rfTournerVers(tw,nw,rootN); nw=rootN; }
  vec4 pos=viewMatrix*vec4(pw,1.);
  vec2 viewTangent=(mat3(viewMatrix)*tw).xy;
  vec2 widthDir=normalize(vec2(-viewTangent.y,viewTangent.x)+vec2(.0001,.0002));
  float width=fiber.z*(.012+(.038*(1.-guard)))*(.72+seed*.51)*(1.-f*.75);
  width*=1.+wool*.32-silk*.13;
  width*=1.-enduit*.35;
  pos.xy+=widthDir*side*width*cR;
  vRoot=n; vNw=nw; vPw=pw; vTw=tw;
  vFiber=vec4(f,side,seed,fiber.x);
  gl_Position=projectionMatrix*pos;
}`;
  const MECHE_FRAG = /* glsl */ `
flat varying int vRow;
varying vec3 vRoot, vNw, vPw, vTw;
varying vec4 vFiber;
uniform float uA2C;
float rfVisibleMorph(vec3 pw){
  vec4 m=rfT(vRow,23); if(m.x<-.5) return 1.;
  int e=int(m.x+.5), soi=int(m.y+.5); float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
  float amp=m.w>.5?.12:.1+2.3*m.z*m.z;
  vec3 c0=vec3(0.); for(int j=0;j<6;j++){ if(j>=nb) break; c0+=uMorphC[e*6+j].xyz; } c0/=float(max(nb,1));
  vec3 q=normalize(pw-c0+1e-5);
  float mine=-1e9, best=-1e9;
  for(int j=0;j<6;j++){ if(j>=nb) break; vec4 mc=uMorphC[e*6+j];
    float s=-(length(pw-mc.xyz)-mc.w)/k+amp*(rfBruit(q*2.3+vec3(float(j)*3.7,1.3,float(j)*1.9))+.5*rfBruit(q*5.1+float(j)*5.3))*3.;
    if(j==soi) mine=s; else best=max(best,s); }
  return mine>=best-.35?1.:0.;
}
void main(){
  float f=vFiber.x;
  float across=abs(vFiber.y);
  float strand=vFiber.y*3.6+vFiber.z*13.+.31*sin(f*4.+vFiber.z*7.)+vFiber.y*f*1.43;
  float strandAA=smoothstep(.12,.74,fwidth(strand));
  float fiber=mix(.5+.5*cos(strand*6.283),.53,strandAA);
  float coverage=(1.-smoothstep(.06,.98,across))*(1.-smoothstep(.59+.19*fiber,1.,f))*(.48+.52*fiber);
  if(coverage<.086) discard;
  rfChargerRobe(vRow);
  if(rfVisibleMorph(vPw)<.5) discard;
  vec3 N=normalize(vNw), V=normalize(cameraPosition-vPw), T=normalize(vTw);
  float variation=(vFiber.z-.5)*.89+(fiber-.5)*.42;
  vec3 c=rfPigment(normalize(vRoot),.17+f*.79,variation);
  float enduit=rEnduit;
  c=mix(c,rEnduitC*(.55+.25*vFiber.z),enduit*(.45+.3*f))*(1.-.25*enduit);
  float silk=1.-smoothstep(.0,.49,abs(rP3.x-6.));
  float sh=rfOmbre(vPw,N);
  vec3 color=rfEclairer(c,N,T,V,f,vPw,sh,enduit*1.5+silk*.6)*(.80+.27*vFiber.z+.15*fiber);
  color+=rTeinte*rTeinteF*.3*(.3+f);
  color+=vec3(1.,.9,.7)*rSel*.18*pow(1.-abs(dot(N,V)),2.)*f;
  color=rfBrumer(color,vPw);
  float a=coverage*.91*smoothstep(.12,.68,vFiber.w);
  gl_FragColor=vec4(color,a);
  ${'#include <tonemapping_fragment>'}
  ${'#include <colorspace_fragment>'}
}`;

  /* ── Coquilles (niveaux M et L) : toutes les créatures d'un niveau en un seul appel ── */
  const COQ_VERT = /* glsl */ `
uniform float uBase, uCouches, uEpaisseur;
flat varying int vRow;
varying vec3 vRoot, vNw, vPw, vTw;
varying float vH;
void main(){
  int id=gl_InstanceID, nc=int(uCouches+.5);
  int row=int(uBase+.5)+id/nc, couche=nc-1-(id-(id/nc)*nc);
  vRow=row;
  rfCharger(row);
  vec4 r1=rfT(row,10), r2=rfT(row,11), r3=rfT(row,12);
  float enduit=rfT(row,13).w, her=cHer;
  float h=(float(couche)+1.)/uCouches;
  vec3 n=normalize(position);
  vec3 p=rfForme(n,rfGrain(n)-.021);
  vec3 nl=rfNormale(n);
  vec3 fiber=rfRace(r3.x);
  float len=r1.y*(.27+.10*r2.y)*fiber.x*(.69+.31*smoothstep(-.91,.54,n.y*.65+n.x*.29-n.z*.35));
  len*=1.+max(her,0.)*.2-enduit*.25;
  len*=uEpaisseur;
  // sens du poil : un peignage doux vers l'arrière et le bas, couché par la caresse et la gravité
  vec3 flow=vec3(-.47-cos(n.z*5.+n.y*3.)*.24,-.72+sin(n.x*5.-n.z*4.)*.25,.24*sin(n.y*6.+n.x*4.));
  flow=normalize(flow-n*dot(flow,n)+1e-4);
  vec4 bA=rfT(row,19), dA=rfT(row,20), bB=rfT(row,21), dB=rfT(row,22);
  vec3 brush=vec3(0.);
  if(bA.w>.016){ vec3 da=n-bA.xyz; brush+=(dA.xyz-n*dot(dA.xyz,n))*exp(-dot(da,da)*8.5)*bA.w; }
  if(dA.w>.016){ vec3 db=n-bB.xyz; brush+=(dB.xyz-n*dot(dB.xyz,n))*exp(-dot(db,db)*8.5)*dA.w; }
  float couche_=(.30+r1.w*.5)*(1.-max(her,0.)*.7)+max(-her,0.)*.5+enduit*.3;
  vec3 dirL=normalize(nl+flow*couche_*h*1.6+brush*2.2*h);
  vec3 pl=p+dirL*len*h;
  pl.y-=len*h*h*.25*(1.-max(her,0.));
  vec3 pw=cC+cR*rfRot(cQ,pl);
  vec3 nw=normalize(rfRot(cQ,nl));
  vec3 root=cC+cR*rfRot(cQ,p), rootN=nw, root0=root;
  rfContacts(root,rootN);
  rfProjeter(root,rootN);
  pw+=root-root0;
  if(cMorph.x>-.5){ pw=root+rfTournerVers(pw-root,nw,rootN); nw=rootN; }
  vRoot=normalize(n+flow*couche_*h*.06+brush*.08*h); vNw=nw; vPw=pw; vTw=normalize(rfRot(cQ,dirL)); vH=h;
  gl_Position=projectionMatrix*viewMatrix*vec4(pw,1.);
}`;
  const COQ_FRAG = /* glsl */ `
flat varying int vRow;
varying vec3 vRoot, vNw, vPw, vTw;
varying float vH;
uniform float uFrequence, uVelours, uA2C;
float rfVisibleMorph(vec3 pw){
  vec4 m=rfT(vRow,23); if(m.x<-.5) return 1.;
  int e=int(m.x+.5), soi=int(m.y+.5); float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
  float amp=m.w>.5?.12:.1+2.3*m.z*m.z;
  vec3 c0=vec3(0.); for(int j=0;j<6;j++){ if(j>=nb) break; c0+=uMorphC[e*6+j].xyz; } c0/=float(max(nb,1));
  vec3 q=normalize(pw-c0+1e-5);
  float mine=-1e9, best=-1e9;
  for(int j=0;j<6;j++){ if(j>=nb) break; vec4 mc=uMorphC[e*6+j];
    float s=-(length(pw-mc.xyz)-mc.w)/k+amp*(rfBruit(q*2.3+vec3(float(j)*3.7,1.3,float(j)*1.9))+.5*rfBruit(q*5.1+float(j)*5.3))*3.;
    if(j==soi) mine=s; else best=max(best,s); }
  return mine>=best-.1?1.:0.;
}
float rfIGN(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  rfChargerRobe(vRow);
  vec3 n=normalize(vRoot);
  float h=vH;
  float enduit=rEnduit;
  vec3 fiber=rfRace(rP3.x);
  // touffes (grille grossière) et brins (grille fine), un brin par case, centré à l'écart des bords
  float tuft=rP2.y;
  vec3 qt=n*(7.+fiber.y*2.);
  float tuftH=.42+.58*rfBruit(qt)+tuft*.35*(rfBruit(qt*2.1)-.5);
  // un brin fait environ 2,5 pixels quelle que soit la taille à l'écran (texel 30.x : rayon apparent en pixels)
  float px=rfT(vRow,30).x;
  float freq=(px>1.?clamp(px*.3,14.,60.):uFrequence)*(1.-enduit*.45)/max(fiber.z,.6);
  vec3 q=n*freq; vec3 cell=floor(q); vec3 fr=fract(q)-.5;
  float r1=rfH13(cell), r2=rfH13(cell+17.31), r3=rfH13(cell-9.7);
  vec3 off=vec3(r1,r2,r3)-.5;
  vec3 rel=fr-off*.38;
  float dist=length(rel-n*dot(rel,n));
  float guard=pow(r2,3.8);
  float hr=tuftH*(.62+.38*r1)*(1.+guard*.5);
  float rad=.48*clamp(1.-h/hr,0.,1.);
  float brin=1.-smoothstep(rad-.08,rad+.08,dist);
  // au loin : densité moyenne (velours) au lieu des brins qui scintilleraient
  float fw=length(fwidth(q));
  float moyen=clamp(1.-h/(tuftH*.9),0.,1.); moyen=moyen*moyen*.9;
  float lointain=smoothstep(.9,2.2,fw);
  float a=mix(brin,moyen,max(lointain,uVelours));
  a*=1.-smoothstep(.82,1.,h)*.6;
  // avec le multi-échantillonnage, l'alpha devient une couverture (pas de tri) ; brins nets au milieu, fondu au loin
#ifndef RF_LOIN
  a=smoothstep(.28,.72,a);
  if(uA2C<.5){ if(a<.5) discard; } else if(a<.03) discard;
#else
  if(uA2C>.5){ if(a<.03) discard; }
  else if(a<rfIGN(gl_FragCoord.xy+float(int(h*31.))*7.13)*.98+.01) discard;
#endif
  if(rfVisibleMorph(vPw)<.5) discard;
  vec3 N=normalize(vNw), V=normalize(cameraPosition-vPw), T=normalize(vTw);
  float variation=(r3-.5)*.8;
#ifdef RF_LOIN
  vec3 c=rfPigment(n,.06+h*.3,variation*.4)*(.82+.18*h);   // au loin : la couleur du milieu du poil, pas les pointes claires
#else
  vec3 c=rfPigment(n,.15+h*.74,variation*(1.-lointain*.6));
#endif
  c=mix(c,rEnduitC*(.55+.25*r1),enduit*(.45+.3*h))*(1.-.25*enduit);
  float silk=1.-smoothstep(.0,.49,abs(rP3.x-6.));
  float sh=rfOmbre(vPw,N);
  vec3 col=rfEclairer(c,N,T,V,h,vPw,sh,enduit*1.5+silk*.6)*(.85+.25*r1);
  col+=rTeinte*rTeinteF*.3*(.3+h);
  col+=vec3(1.,.9,.7)*rSel*.2*pow(1.-abs(dot(N,V)),2.)*h;
  col=rfBrumer(col,vPw);
  gl_FragColor=vec4(col,uA2C>.5?clamp(a*1.15,0.,1.):1.);
  ${'#include <tonemapping_fragment>'}
  ${'#include <colorspace_fragment>'}
}`;

  /* ── Ombre portée (passe d'ombre : ellipsoïdes un peu gonflés) et silhouettes à travers la roche ── */
  const OMBRE_VERT = /* glsl */ `
uniform float uBase;
void main(){
  int row=int(uBase+.5)+gl_InstanceID;
  rfCharger(row);
  vec3 n=normalize(position);
  vec3 p=rfForme(n,0.)*(1.+.05*cPr.y);
  vec3 pw=cC+cR*rfRot(cQ,p); vec3 nw=n;
  rfContacts(pw,nw);
  rfProjeter(pw,nw);
  gl_Position=projectionMatrix*viewMatrix*vec4(pw,1.);
}`;
  const OMBRE_FRAG = /* glsl */ `void main(){ gl_FragColor=vec4(1.); }`;
  const SIL_VERT = /* glsl */ `
uniform float uBase;
flat varying int vRow;
varying vec3 vNw, vPw;
void main(){
  int row=int(uBase+.5)+gl_InstanceID; vRow=row;
  if(rfT(row,30).y<.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  rfCharger(row);
  vec3 n=normalize(position);
  vec3 p=rfForme(n,0.)*.84;   // plus petite que le corps : jamais sous le sol, jamais sur sa propre toison
  vec3 pw=cC+cR*rfRot(cQ,p); vec3 nw=normalize(rfRot(cQ,n));
  vNw=nw; vPw=pw;
  gl_Position=projectionMatrix*viewMatrix*vec4(pw,1.);
}`;
  const SIL_FRAG = /* glsl */ `
flat varying int vRow;
varying vec3 vNw, vPw;
uniform float uForce;
void main(){
  vec3 mid=rfT(vRow,14).rgb, tip=rfT(vRow,15).rgb; float sel=rfT(vRow,16).w;
  vec3 V=normalize(cameraPosition-vPw);
  float rim=pow(1.-abs(dot(normalize(vNw),V)),1.5);
  // fantôme discret de la créature dans la terre ou la roche : sa couleur, un liseré, presque pas de remplissage
  vec3 c=mix(mid,tip,.35)*1.1;
  gl_FragColor=vec4(pow(c,vec3(1./2.2)),(.06+.5*rim*rim+.3*sel)*uForce);
}`;

  /* ── Géométrie des mèches (l'ancienne, 6 sections au lieu de 5 pour des courbes plus souples) ── */
  function seeded(seed) { let n = seed >>> 0; return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; }
  function geometrieMeches(THREE, count, seed) {
    const tau = Math.PI * 2;
    const rand = seeded(seed || 73495), sections = 6;
    const roots = new Float32Array(count * 3), seeds = new Float32Array(count * 4);
    const grooming = new Float32Array(count * 4), fields = new Float32Array(count * 4);
    const geo = new THREE.InstancedBufferGeometry();
    const direction = () => { const y = rand() * 2 - 1, a = rand() * tau, r = Math.sqrt(1 - y * y); return new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); };
    const guides = Array.from({ length: 245 }, () => {
      const n = direction(), t = new THREE.Vector3(0, 0, 1).cross(n).normalize(), b = n.clone().cross(t);
      return { n, t, b };
    });
    const root = new THREE.Vector3(), guideOffset = new THREE.Vector3(), flow = new THREE.Vector3(), cross = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const clustered = rand() < 0.48;
      let guard = rand() ** 3.8;
      if (clustered) {
        const { n, t, b } = guides[Math.floor(rand() * guides.length)];
        const a = rand() * tau, r = Math.sqrt(rand()) * (0.052 + rand() * 0.064);
        root.copy(n).addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r).normalize();
        guideOffset.copy(n).sub(root);
        guard = 0.17 + guard * 0.83;
      } else { root.copy(direction()); guideOffset.set(0, 0, 0); }
      const { x, y, z } = root;
      roots.set([x, y, z], i * 3);
      flow.set(0.47 + Math.cos(z * 5 + y * 3) * 0.34, -0.72 + Math.sin(x * 5 - z * 4) * 0.35, 0.24 + Math.sin(y * 6 + x * 4) * 0.37);
      flow.addScaledVector(root, -flow.dot(root)).normalize();
      cross.copy(root).cross(flow).normalize();
      const grain = Math.sin(x * 4.2 + z * 3.1) * Math.sin(y * 4.7 - z * 3.4) * 0.024 + Math.cos(x * 6.2 + y * 3.1 + z * 4.8) * 0.010;
      grooming.set([flow.x, flow.y, flow.z, grain], i * 4);
      fields.set([Math.sin(x * 8 + y * 6 + z * 8) * Math.cos(z * 8.2 - y * 6.3), Math.sin(x * 13 + z * 9) * Math.sin(y * 14 + z * 7),
        guideOffset.dot(cross) * 5, guideOffset.dot(flow) * 5], i * 4);
      // les mèches sont triées par graine de densité : un compte réduit garde un échantillon uniforme
      seeds.set([rand(), guard, rand(), rand()], i * 4);
    }
    const uv = new Float32Array(sections * 4), indices = [];
    for (let k = 0; k < sections; k++) {
      const v = k * 2, f = k / (sections - 1);
      uv.set([f, -1, f, 1], k * 4);
      if (k < sections - 1) indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sections * 6), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(roots, 3));
    geo.setAttribute('aGroom', new THREE.InstancedBufferAttribute(grooming, 4));
    geo.setAttribute('aField', new THREE.InstancedBufferAttribute(fields, 4));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.setIndex(indices); geo.instanceCount = count;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    return geo;
  }

  // Duvet de la peau : l'ancien canevas de 38 000 traits (512²), fait une fois.
  let duvet = null;
  function textureDuvet(THREE) {
    if (duvet) return duvet;
    const rand = seeded(4821), cn = document.createElement('canvas'); cn.width = cn.height = 512;
    const ctx = cn.getContext('2d'); ctx.fillStyle = '#777'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 38000; i++) {
      const x = rand() * 512, y = rand() * 512, l = 3 + rand() * 18, dy = Math.cos(y * 0.096 + x * 0.031) * 3;
      ctx.lineWidth = 0.4 + rand() * 1.3; ctx.strokeStyle = rand() < 0.51 ? '#ffffff66' : '#00000066';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * 0.6, y + dy, x + l, y + dy * 0.6 + rand() * 2); ctx.stroke();
    }
    duvet = new THREE.CanvasTexture(cn); duvet.wrapS = duvet.wrapT = THREE.RepeatWrapping; duvet.colorSpace = THREE.NoColorSpace;
    return duvet;
  }

  function creer(THREE, U) {
    const CORPS = RF.corps.GLSL;
    const pre = ENTETE + CORPS + PIGMENT + LUMIERE;
    const mat = (vert, frag, extra, opts) => {
      const m = new THREE.ShaderMaterial(Object.assign({
        uniforms: Object.assign({}, U, extra || {}),
        vertexShader: pre + vert,
        fragmentShader: pre + frag,
      }, opts || {}));
      return m;
    };
    U.uDuvet = U.uDuvet || { value: textureDuvet(THREE) };
    return {
      peau(inst, loin) {
        const defines = {}; if (inst) defines.RF_INST = 1; if (loin) defines.RF_LOIN = 1;
        return mat(PEAU_VERT, PEAU_FRAG, inst ? { uBase: { value: 0 }, uGonfle: { value: 0 } } : { uRow: { value: 0 }, uGonfle: { value: 0 } }, { defines });
      },
      meches() {
        return mat(MECHE_VERT, MECHE_FRAG, { uRow: { value: 0 }, uA2C: { value: 0 } },
          { side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
      },
      coquilles(couches, frequence, velours, loin) {
        return mat(COQ_VERT, COQ_FRAG, {
          uBase: { value: 0 }, uCouches: { value: couches }, uEpaisseur: { value: 1 },
          uFrequence: { value: frequence || 42 }, uVelours: { value: velours || 0 }, uA2C: { value: U.uA2C ? U.uA2C.value : 1 },
        }, { side: THREE.FrontSide, alphaToCoverage: !!(U.uA2C && U.uA2C.value), defines: loin ? { RF_LOIN: 1 } : {} });
      },
      ombre() { return mat(OMBRE_VERT, OMBRE_FRAG, { uBase: { value: 0 } }); },
      silhouette() {
        return mat(SIL_VERT, SIL_FRAG, { uBase: { value: 0 }, uForce: { value: 1 } }, {
          transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, toneMapped: false,
          stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
          stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp,
        });
      },
      geometrieMeches: (n, seed) => geometrieMeches(THREE, n, seed),
    };
  }

  RF.fourrure = { creer, geometrieMeches, textureDuvet, GLSL: { PIGMENT, LUMIERE } };
})();
