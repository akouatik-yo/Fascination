/* Le refuge vivant — rf-fourrure.js (agent R : la fourrure, v2)
   Le pelage du moteur reçu, repris presque tel quel : corps déformé (même déformation pour la peau et les racines des
   poils), pigment, zones de robe, huit races de poil, lumière faite pour le poil (liseré chaud en contre-jour, voile froid
   de bord, menton plus sombre, lanterne, flaque de projecteur la nuit), sous-poil peint, mèches instanciées (poils de
   garde, sous-poil ondulé, bord effrangé, fondu des mèches rasantes), caresse à deux doigts, inertie du poil.
   Ajouts maison : unités du monde du refuge (rayon 0,25 × taille, d'où uEchelle sur la largeur des mèches), formes
   « cœur » et « vague », élargissement et penche (écrasement, ressorts), hérissé / lissé, purée des fruits (poil
   agglutiné, foncé, brillant, teinte du fruit), lueur de parole, liseré de la créature choisie, teinte du jour doré,
   et la projection sur un champ de métaboules pendant une fusion ou une mitose (uMorph*).
   API : RF.fourrure = { creer(THREE) → fabrique }   (fabrique : voir en bas du fichier)
   Contrat : CONTRAT-RENDU2.md (scratchpad) et en tête de rf-rendu.js. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const TAU = Math.PI * 2;

  /* ── Métaboules (fusion, mitose), partagées par la peau et les mèches ── */
  const MORPH = /* glsl */ `
/* Métaboules (fusion, mitose) : centres et rayons du monde, deux évènements de 6 participants au plus.
   uMorph = (évènement 0|1 ou -1, rang du participant, phase, type 0 fusion | 1 mitose). */
uniform vec4 uMorphC[12];
uniform vec2 uMorphK, uMorphN;
float mbH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float mbBruit(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(mbH(i),mbH(i+vec3(1,0,0)),f.x),mix(mbH(i+vec3(0,1,0)),mbH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(mbH(i+vec3(0,0,1)),mbH(i+vec3(1,0,1)),f.x),mix(mbH(i+vec3(0,1,1)),mbH(i+vec3(1,1,1)),f.x),f.y),f.z); }
// Champ lisse : k·log Σ exp(−(|p−c|−r)/k) ; > 0 dedans. Gradient analytique.
float mbChamp(vec3 p, int e, float k, int nb, out vec3 g){
 float s=0.; g=vec3(0.);
 for(int j=0;j<nb;j++){ vec4 c=uMorphC[e*6+j]; vec3 d=p-c.xyz; float l=max(length(d),1e-4);
  float w=exp(-(l-c.w)/k); s+=w; g+=w*d/l; }
 g=-g/max(s,1e-6);
 return k*log(max(s,1e-12));
}
vec3 mbCentre(){
 int e=int(uMorph.x+.5), nb=int(e==0?uMorphN.x:uMorphN.y);
 vec3 c0=vec3(0.); for(int j=0;j<nb;j++){ c0+=uMorphC[e*6+j].xyz; } return c0/float(max(nb,1));
}
// Projette le point p (monde) sur la surface commune, le long de sa direction propre. Le rayon part du centre du
// participant quand les corps sont séparés, puis du centre de la masse quand ils se fondent : chaque pelage couvre
// alors toute la masse avec sa densité (pas de trous ni de mèches étirées là où un participant éloigné domine).
vec3 mbProjeter(vec3 p){
 int e=int(uMorph.x+.5), soi=int(uMorph.y+.5);
 float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
 vec4 me=uMorphC[e*6+soi];
 vec3 dir=normalize(p-me.xyz+1e-5);
 float w=uMorph.w<.5?smoothstep(.22,.8,uMorph.z):1.-smoothstep(.2,.78,uMorph.z);
 vec3 o=mix(me.xyz,mbCentre(),w);
 float t=max(length(p-o),me.w*.3); vec3 g;
 for(int i=0;i<3;i++){ vec3 q=o+dir*t; float f=mbChamp(q,e,k,nb,g); float dd=dot(g,dir); t=clamp(t+f/max(-dd,.35),me.w*.2,me.w*4.); }
 float bosse=1.+.035*(mbBruit(dir*2.6+vec3(float(soi)*3.7))-.5)*(1.-uMorph.z);
 return o+dir*t*bosse;
}
// Qui montre sa peau et ses poils en ce point de la masse commune : le participant dont la sphère domine, avec une
// frontière bruitée qui s'effrange à mesure que la fusion avance (les pelages se mêlent en mèches et en taches).
float mbDomine(vec3 p){
 int e=int(uMorph.x+.5), soi=int(uMorph.y+.5);
 float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
 float amp=uMorph.w>.5?.12:.1+2.3*uMorph.z*uMorph.z;
 vec3 c0=vec3(0.); for(int j=0;j<nb;j++){ c0+=uMorphC[e*6+j].xyz; } c0/=float(max(nb,1));
 vec3 q=normalize(p-c0+1e-5);
 float mine=-1e9, best=-1e9;
 for(int j=0;j<nb;j++){ vec4 mc=uMorphC[e*6+j];
  float s=-(length(p-mc.xyz)-mc.w)/k+amp*(mbBruit(q*2.3+vec3(float(j)*3.7,1.3,float(j)*1.9))+.5*mbBruit(q*5.1+float(j)*5.3)+.25*mbBruit(q*11.+float(j)*2.1))*3.;
  if(j==soi) mine=s; else best=max(best,s); }
 return mine-best;
}
// Normale de la masse commune (gradient du champ) et poids avec lequel elle remplace celle du corps seul.
vec3 mbNormale(vec3 p){
 int e=int(uMorph.x+.5); float k=max(e==0?uMorphK.x:uMorphK.y,1e-4); int nb=int(e==0?uMorphN.x:uMorphN.y);
 vec3 g; mbChamp(p,e,k,nb,g); return normalize(-g+1e-6);
}
float mbPoids(){ return uMorph.w<.5?smoothstep(.0,.35,uMorph.z):1.-smoothstep(.72,1.,uMorph.z); }
`;

  /* ── Corps : la peau et les racines partagent exactement la même déformation ── */
  const CORPS = /* glsl */ `
uniform float uTime,uShape,uBend,uTwist,uHeight,uStretch,uBud,uReach,uLarge;
uniform vec2 uPenche;
uniform vec4 uForme2;            // goutte, cœur, vague, -
uniform vec4 uContact[2];        // contact d'une voisine : plan local (normale xyz, distance w) ; w > 5 = aucun
// La voisine presse le corps : au-delà du plan, la peau s'aplatit (doucement) et gonfle un peu sur les côtés.
float contactEcart(vec3 p){ float e=-9.; for(int k=0;k<2;k++){ if(uContact[k].w<5.) e=max(e,dot(p,uContact[k].xyz)-uContact[k].w); } return e; }
float surfaceGrain(vec3 n){
 return sin(n.x*4.2+n.z*3.1)*sin(n.y*4.7-n.z*3.4)*.024
       +cos(n.x*6.2+n.y*3.1+n.z*4.8)*.010;
}
vec3 deform(vec3 n,float grain) {
 vec3 p=n*(1.+grain);
 p.x*=1.+uShape*.20+uStretch;
 float lobes=1.-uBud*.73*exp(-n.x*n.x*23.);
 p.yz*=lobes;
 float reach=uReach*smoothstep(-.16,.96,n.y);
 p.x+=reach*.41;
 p.z*=1.-reach*.25;
 p.x*=1.-reach*.23;
 p.y*=uHeight*(.94-uShape*.09);
 p.z*=.96-uShape*.055-uStretch*.28;
 p.xz*=uLarge;
 // goutte : l'arrière s'effile
 p.yz*=1.-uForme2.x*.30*smoothstep(-.2,-1.,n.x);
 // cœur (vu de face) : creux au sommet, deux lobes, pointe en bas
 if(uForme2.y>.001){
  float k=uForme2.y;
  p.y-=k*.26*exp(-n.z*n.z*16.)*smoothstep(.15,.95,n.y);
  p.z*=1.+k*.16*smoothstep(-.4,.7,n.y);
  p.z*=1.-k*.42*smoothstep(-.15,-1.,n.y);
  p.y-=k*.14*smoothstep(-.3,-1.,n.y)*(1.-abs(n.z));
 }
 // vague : une houle court le long du corps
 if(uForme2.z>.001){
  p.y+=uForme2.z*.13*sin(n.x*5.4-uTime*3.1);
  p.z+=uForme2.z*.07*cos(n.x*4.6-uTime*2.4);
 }
 p.y+=uBend*(p.x*p.x*.69-.10);
 p.z+=uBend*(p.x*p.x*.52-.19);
 float a=uTwist*p.x;
 p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
 float h=p.y+.9;
 p.x+=uPenche.x*h*.42; p.z+=uPenche.y*h*.42;
 for(int k=0;k<2;k++){
  vec4 c=uContact[k]; if(c.w>5.) continue;
  float s=dot(p,c.xyz)-c.w, e=.5*(s+sqrt(s*s+.004));
  p-=c.xyz*e*.92; p+=(p-c.xyz*dot(p,c.xyz))*e*.22;
 }
 return p;
}
vec3 normAt(vec3 n){
 vec3 t=normalize(cross(n,abs(n.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.)));
 vec3 b=cross(n,t);
 vec3 s=normalize(n+t*.012), r=normalize(n+b*.012);
 vec3 d=deform(n,surfaceGrain(n));
 return normalize(cross(deform(s,surfaceGrain(s))-d,deform(r,surfaceGrain(r))-d));
}
uniform vec4 uMorph;
#ifdef FUSION
${MORPH}
#endif
`;

  /* ── Robe (zones, races de poil) ── */
  const ROBE = /* glsl */ `
uniform float uFurType,uFurOther,uMarking,uTwoTone,uTwoTexture,uVolute,uVolN;
#ifdef VOLUTES
float vH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vBruit(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(vH(i),vH(i+vec3(1,0,0)),f.x),mix(vH(i+vec3(0,1,0)),vH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(vH(i+vec3(0,0,1)),vH(i+vec3(1,0,1)),f.x),mix(vH(i+vec3(0,1,1)),vH(i+vec3(1,1,1)),f.x),f.y),f.z); }
#endif
// même bruit que la frontière des métaboules (mbDomine) : le fusionné garde les volutes de sa fusion
float gVolJ=1.;
#ifdef VOLUTES
float voluteN(vec3 q,float j){ return vBruit(q*2.3+vec3(j*3.7,1.3,j*1.9))+.5*vBruit(q*5.1+j*5.3)+.25*vBruit(q*11.+j*2.1); }
#endif
float coatZone(vec3 p){
 float field;
 if(uMarking<.5)return 0.;
 #ifdef VOLUTES
 if(uMarking>4.5){ // volutes d'un individu fusionné : la robe du membre dont le bruit l'emporte
  float c=cos(uVolute), s=sin(uVolute); vec3 q=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
  float best=-9.; gVolJ=1.; for(int j=1;float(j)<uVolN;j++){ float v=voluteN(q,float(j)); if(v>best){ best=v; gVolJ=float(j); } }
  return smoothstep(-.035,.035,best-voluteN(q,0.));
 }
 #endif
 if(uMarking<1.5)field=.31-abs(p.x+.18*p.y);
 else if(uMarking<2.5)field=-p.y+.16*sin(p.x*4.+p.z*3.)-.10;
 else if(uMarking<3.5)field=sin(p.x*6.8+p.z*2.7)*cos(p.y*6.1+p.z*5.7)+.21*sin(p.z*8.0)-.16;
 else field=p.x+p.y*.19+p.z*.12;
 return smoothstep(-.075,.075,field);
}
vec3 breed(float style){
 if(style<.5)return vec3(.32,.08,.84);
 if(style<1.5)return vec3(1.,.28,1.);
 if(style<2.5)return vec3(1.59,.23,.78);
 if(style<3.5)return vec3(1.22,1.57,1.23);
 if(style<4.5)return vec3(.90,.48,1.42);
 if(style<5.5)return vec3(1.49,.78,.97);
 if(style<6.5)return vec3(1.78,.09,.93);
 return vec3(1.24,2.0,1.46);
}
`;

  /* ── Pigment et lumière du poil ── */
  const COULEUR = /* glsl */ `
${ROBE}
uniform vec4 uLamp;
uniform vec3 uRoot,uMid,uTip,uOtherColor,uOtherColor2,uWorldView,uTeinteJour,uEnduitC;
uniform float uPattern,uGradient,uNight,uSpot,uEnduit,uSel,uDore;
uniform vec4 uTeinte;
float coatPattern(vec3 p){
 float cloud=sin(p.x*4.9+p.z*2.7+sin(p.y*6.0))*cos(p.z*6.9+p.y*5.7-sin(p.x*4.));
 if(uPattern<.5) return smoothstep(-.8,.85,p.y+p.x*.18);
 if(uPattern<1.5) return 1.-smoothstep(-.29,.88,p.y+cloud*.18);
 if(uPattern<2.5) return smoothstep(-.22,.55,cloud*.75+sin(p.y*8.+p.z*5.)*.26);
 if(uPattern<3.5) return smoothstep(-.40,.64,cloud*.37-p.y*.68+p.x*.23);
 if(uPattern<4.5) return smoothstep(-.25,.5,sin(p.x*17.+p.y*14.+cloud*4.)*cos(p.z*21.-p.x*7.));
 return .5;
}
vec3 pigment(vec3 n,float f,float variation){
 float t=mix(.50,coatPattern(n),uGradient);
 vec3 c=mix(uRoot,uMid,clamp(.08+t*.83+variation*.32+f*.23,0.,1.));
 vec3 main=mix(c,uTip,clamp(f*f*(.40+t*.55+variation*.21)+t*.068,0.,1.));
 float z=coatZone(n)*uTwoTone;
 vec3 other=mix(uOtherColor,uOtherColor2,step(1.5,gVolJ))*(.41+.34*t+.33*f+variation*.12);
 return mix(main,other,z);
}
vec3 furLight(vec3 c,vec3 n,vec3 eye,float depth){
 vec3 L=normalize(vec3(-.57,.82,.39)), R=normalize(vec3(.44,.55,-.71));
 float key=max(0.,dot(n,L));
 float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.3);
 float back=max(0.,dot(n,R));
 float cool=max(0.,dot(n,normalize(vec3(.82,.43,.48))));
 float warmEdge=rim*back*.81*(1.+.4*uDore);
 float weight=mix(.29,.26,uNight)+key*1.08+cool*.20;
 vec3 lit=c*weight*(.71+.29*depth);
 lit+=vec3(.47,.33,.15)*warmEdge*(.42+.58*depth)*(1.+uNight*.28);
 lit+=vec3(.035,.06,.10)*(rim*.36+back*.36)*(.48+uNight*.88)*(.50+depth*.5);
 lit+=c*vec3(.35,.38,.45)*rim*.44;
 if(uNight>.001){
  float lamp=pow(uSpot,1.38);
  float top=max(0.,dot(n,normalize(vec3(-.14,.91,.39))));
  vec3 room=lit*(.35+lamp*.70)+c*top*lamp*.39;
  room+=vec3(.050,.057,.086)*rim*(.37+.22*back);
  room+=vec3(.032,.024,.016)*top*lamp*(.28+depth*.39);
  lit=mix(lit,room,uNight);
 }
 lit+=vec3(.21,.17,.10)*rim*max(n.y+.2,0.)*(.25+depth);
 float chin=smoothstep(-.96,-.14,n.y);
 lit*=mix(vec3(.48,.39,.39),vec3(1.),chin);
 float veil=pow(1.-clamp(dot(n,eye),0.,1.),3.)*(.25+.75*depth)*(1.-.55*uDore);
 lit+=vec3(.049,.084,.128)*veil*max(.0,n.x+.37)*(.55+uNight);
 lit*=uTeinteJour;
 float lantern=max(0.,dot(n,uLamp.xyz)*.72+.28)*uLamp.w;
 lit+=lantern*(vec3(1.,.51,.19)*(.095+.19*veil+.1*depth)+c*vec3(.85,.44,.17));
 // la créature choisie : un liseré clair, discret
 lit+=vec3(1.,.93,.78)*rim*uSel*.22;
 // la toison s'éclaire quand elle parle
 lit+=uTeinte.rgb*uTeinte.a*(.10+.18*rim);
 return lit;
}
// purée des fruits : teinte du fruit, et le poil mouillé fonce
vec3 enduire(vec3 c){
 c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.+.16*uDore),0.);   // jour doré : couleurs un peu plus franches
 return mix(c,uEnduitC*.6,uEnduit*.6)*(1.-.28*uEnduit); }
// Optimisation des mèches : furLight est affine en c (lit = c·A + B) et A, B sont linéaires le long de la mèche ;
// on les calcule aux sommets (exact après interpolation), comme le pigment aux deux bords de la mèche.
void furLightAB(vec3 n,vec3 eye,float depth,out vec3 A,out vec3 B){
 vec3 L=normalize(vec3(-.57,.82,.39)), R=normalize(vec3(.44,.55,-.71));
 float key=max(0.,dot(n,L));
 float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.3);
 float back=max(0.,dot(n,R));
 float cool=max(0.,dot(n,normalize(vec3(.82,.43,.48))));
 float warmEdge=rim*back*.81*(1.+.4*uDore);
 float weight=mix(.29,.26,uNight)+key*1.08+cool*.20;
 A=vec3(weight*(.71+.29*depth))+vec3(.35,.38,.45)*rim*.44;
 B=vec3(.47,.33,.15)*warmEdge*(.42+.58*depth)*(1.+uNight*.28)+vec3(.035,.06,.10)*(rim*.36+back*.36)*(.48+uNight*.88)*(.50+depth*.5);
 if(uNight>.001){
  float lamp=pow(uSpot,1.38);
  float top=max(0.,dot(n,normalize(vec3(-.14,.91,.39))));
  float k=.35+lamp*.70;
  vec3 Ar=A*k+vec3(top*lamp*.39);
  vec3 Br=B*k+vec3(.050,.057,.086)*rim*(.37+.22*back)+vec3(.032,.024,.016)*top*lamp*(.28+depth*.39);
  A=mix(A,Ar,uNight); B=mix(B,Br,uNight);
 }
 B+=vec3(.21,.17,.10)*rim*max(n.y+.2,0.)*(.25+depth);
 vec3 chin=mix(vec3(.48,.39,.39),vec3(1.),smoothstep(-.96,-.14,n.y));
 A*=chin; B*=chin;
 float veil=pow(1.-clamp(dot(n,eye),0.,1.),3.)*(.25+.75*depth)*(1.-.55*uDore);
 B+=vec3(.049,.084,.128)*veil*max(.0,n.x+.37)*(.55+uNight);
 A*=uTeinteJour; B*=uTeinteJour;
 float lantern=max(0.,dot(n,uLamp.xyz)*.72+.28)*uLamp.w;
 B+=lantern*vec3(1.,.51,.19)*(.095+.19*veil+.1*depth); A+=lantern*vec3(.85,.44,.17);
 B+=vec3(1.,.93,.78)*rim*uSel*.22;
 B+=uTeinte.rgb*uTeinte.a*(.10+.18*rim);
}
void pigment2(vec3 n,float f,float v0,out vec3 cA,out vec3 cB){
 float t=mix(.50,coatPattern(n),uGradient), z=coatZone(n)*uTwoTone;
 vec3 oc=mix(uOtherColor,uOtherColor2,step(1.5,gVolJ));
 for(int i=0;i<2;i++){
  float variation=v0+(i==0?-.21:.21);
  vec3 c=mix(uRoot,uMid,clamp(.08+t*.83+variation*.32+f*.23,0.,1.));
  vec3 main=mix(c,uTip,clamp(f*f*(.40+t*.55+variation*.21)+t*.068,0.,1.));
  vec3 other=oc*(.41+.34*t+.33*f+variation*.12);
  vec3 r=enduire(mix(main,other,z));
  if(i==0) cA=r; else cB=r;
 }
}
`;

  const PEAU_VERT = /* glsl */ `
${CORPS}
varying vec3 vRoot,vNormalW,vPw;
uniform float uVelours,uLength;
void main(){
 vec3 n=normalize(position);
 // velours (créatures lointaines au-delà de 12) : la peau prend le volume de la toison absente
 vec3 p=deform(n,surfaceGrain(n)-.021+uVelours*(.03+.08*uLength));
 vRoot=n; vNormalW=normalize(mat3(modelMatrix)*normAt(n));
 vec4 pw=modelMatrix*vec4(p,1.);
 #ifdef FUSION
 if(uMorph.x>-.5){ pw.xyz=mbProjeter(pw.xyz); vNormalW=normalize(mix(vNormalW,mbNormale(pw.xyz),mbPoids())); }
 #endif
 vPw=pw.xyz;
 gl_Position=projectionMatrix*viewMatrix*pw;
}`;
  const PEAU_FRAG = /* glsl */ `
uniform vec4 uMorph;
#ifdef FUSION
${MORPH}
#endif
${COULEUR}
varying vec3 vRoot,vNormalW,vPw;
uniform float uDensity,uVelours;uniform sampler2D uDown;
void main(){
 #ifdef FUSION
 if(uMorph.x>-.5&&mbDomine(vPw)<-.02) discard;
 #endif
 vec3 n=normalize(vRoot), eye=uWorldView;
 vec3 d=vec3(n.x*1.1+n.y*1.82-n.z*.29,n.z*1.4+n.x*.65,n.y*.9+n.z*.82);
 float broad=sin(d.z*21.+cos(d.x*14.)+sin(d.y*11.))*.5+.5;
 float nearField=sin(d.x*130.+sin(d.y*36.)*4.+broad*4.)*cos(d.y*146.+sin(d.z*65.)*2.);
 vec3 axis=normalize(abs(n)+.01);
 vec2 slant=vec2(n.y*1.09+.18*n.x+.095*sin(n.z*5.+n.x*4.),n.x+.22*n.z);
 float nap=mix(texture2D(uDown,slant.yx*1.1).r,texture2D(uDown,(n.zy+vec2(n.x*.22,n.z*.31))*.97).r,axis.x*axis.x);
 float fine=nearField*.028+broad*.098+(nap-.5)*.49;
 vec3 c=pigment(n,.27+fine+uVelours*(.38+nap*.3),.15);
 c*=.92+fine*1.45+(.92-uDensity)*.13;
 c=enduire(c);
 float fade=smoothstep(.03,.38,dot(normalize(vNormalW),eye)+fine*.3);
 // velours : bord effrangé (la silhouette se dissout comme une toison vue de loin)
 if(uVelours>.5) fade=smoothstep(.12,.75,dot(normalize(vNormalW),eye)+(nap-.5)*1.1+fine*.5);
 gl_FragColor=vec4(furLight(c,normalize(vNormalW),eye,.24+uVelours*.3),fade);
 #include <colorspace_fragment>
}`;

  const MECHES_VERT = /* glsl */ `
${CORPS}
${COULEUR}
uniform float uLength,uDensity,uSoftness,uWave,uTuft,uInertia,uDetail,uEchelle,uHerisse;
uniform vec3 uBrushA,uBrushB,uDirA,uDirB,uLocalView;
uniform vec2 uPress;
attribute vec4 aSeed,aGroom,aField;
attribute vec3 aRoot;
varying vec3 vNormalW;
varying vec4 vFiber;
varying vec3 vSheen;
varying vec3 vCA,vCB,vLA,vLB;
void main() {
 vec3 n=aRoot;
 if(aSeed.w>uDensity||dot(n,uLocalView)<-.28){
  gl_Position=vec4(2.,2.,2.,1.);return;
 }
 vec3 p=deform(n,aGroom.w), g=aGroom.xyz;
 // contre une voisine, le poil se tasse (il ne traverse pas l'autre toison)
 float tasse=smoothstep(-.22,.02,contactEcart(p));
 float style=mix(uFurType,uFurOther,coatZone(n)*uTwoTexture);
 vec3 fiber=breed(style);
 float wool=smoothstep(1.,1.65,fiber.y);
 float plush=1.-smoothstep(.0,.48,abs(style-4.));
 float shag=1.-smoothstep(.0,.47,abs(style-5.));
 float silk=1.-smoothstep(.0,.49,abs(style-6.));
 vec3 normal=normalize(vec3(n.x/((1.+uShape*.20+uStretch)*uLarge)-uBend*n.x*n.y*.93,
                    n.y/max(.5,uHeight*(.94-uShape*.09)),n.z/((.96-uShape*.055-uStretch*.28)*uLarge)));
 // fusion, mitose : racine projetée sur la masse commune ; seules les racines du participant qui domine poussent
 vec3 mbDecal=vec3(0.), nF=n, mbN=vec3(0.); float mbW=0.;
 #ifndef FUSION
 const bool mbOn=false;
 #else
 bool mbOn=uMorph.x>-.5;
 if(mbOn){
  vec3 rw=(modelMatrix*vec4(p,1.)).xyz, pr=mbProjeter(rw);
  if(mbDomine(pr)<-.02){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 nw=mbNormale(pr); float wp=mbPoids();
  if(wp>.5&&dot(nw,uWorldView)<-.45){ gl_Position=vec4(2.,2.,2.,1.); return; }   // l'arrière de la masse
  mbDecal=pr-rw; mbN=nw; mbW=wp;
  normal=normalize(mix(normal,normalize(transpose(mat3(modelMatrix))*nw),wp));
  // le poil se couche le long de la masse commune, pas le long du corps d'origine
  nF=normal; g=normalize(g-nF*dot(g,nF)+vec3(1e-5));
 }
 #endif
 float f=uv.x, side=uv.y; float seed=aSeed.x;
 float land=uInertia;
 float flutter=abs(land)>.012?sin(uTime*(2.5+seed*3.)+seed*10.)*land:0.;
 vec3 brush=vec3(0.);
 float flattening=0.;
 if(uPress.x>.016||uPress.y>.016){
  vec3 da=n-uBrushA,db=n-uBrushB;
  float strengthA=exp(-dot(da,da)*8.5)*uPress.x;
  float strengthB=exp(-dot(db,db)*8.5)*uPress.y;
  brush=(uDirA-n*dot(uDirA,n))*strengthA+(uDirB-n*dot(uDirB,n))*strengthB;
  flattening=clamp(strengthA+strengthB,0.,.91);
 }
 float her=clamp(uHerisse,-1.,1.), herP=max(her,0.), lisse=max(-her,0.);
 float waves=aField.x;
 float curl=aField.y;
 float guard=aSeed.y;
 float fly=smoothstep(.86,.99,guard);
 float coat=smoothstep(.03,.65,guard);
 float fringe=smoothstep(.47,1.,fiber.x);
 float tuftPatch=clamp(.60+.40*waves+.26*curl,0.,1.);
 flattening=max(flattening,tasse*.8);
 float len=uLength*(.120+guard*(.218+shag*.16)+aSeed.z*.074+uTuft*tuftPatch*.157);
 len*=(1.+.21*waves+.12*curl)*(.91+.085*coat+.21*fly);
 len*=(1.+.22*herP)*(1.-.30*uEnduit);
 // pendant la fusion, la toison se lisse : poils de garde et mèches volantes raccourcis (pas de mèches folles)
 float mbL=!mbOn?0.:uMorph.w<.5?smoothstep(.25,.55,uMorph.z)*(1.-smoothstep(.8,1.,uMorph.z)):smoothstep(.0,.2,uMorph.z)*(1.-smoothstep(.6,.95,uMorph.z));
 len*=1.-mbL*(.14+.45*fly+.12*guard);
 float stray=sin(seed*843.+waves*6.);
 g+=cross(nF,g)*stray*(.08+.31*fly);
 g=normalize(g+cross(nF,g)*(.26*waves+curl*(.37+shag*.45)+.17*(seed-.5)));
 len*=fiber.x*(.69+.31*smoothstep(-.91,.54,n.y*.65+n.x*.29-n.z*.35));
 len*=1.-.5*tasse;
 vec3 crossFlow=normalize(cross(nF,g));
 float w=(uWave*(.42+guard*.55)+uTuft*.28*waves)+fiber.y*.36;
 vec3 bunch=crossFlow*(curl*.23*uTuft+sin(f*(5.2+fiber.y*4.)+curl*2.+seed*.65)*w*.41+aField.z*uTuft*.48)
           +g*(.40+uSoftness*.60+aField.w*uTuft*.49+silk*.38-plush*.34)+brush*1.76;
 float coil=f*8.6+waves*3.1+curl*2.7;
 bunch+=wool*(g*cos(coil)+crossFlow*sin(coil))*.41;
 bunch*=1.-.55*herP;
 bunch+=g*lisse*.7;
 // purée : les mèches se collent en paquets
 bunch+=(aField.z*crossFlow+aField.w*g)*uEnduit*-.6;
 vec3 lift=normal*(f*(1.-f*(.18+uSoftness*.21+silk*.16-plush*.14))*(1.-.73*flattening)
           +f*f*.07*flutter*(guard+.27));
 lift*=(1.+.7*herP)*(1.-.55*lisse)*(1.-.35*uEnduit)*(1.-.22*mbL);
 bunch+=crossFlow*(.14*stray*coat+.09*sin(f*5.+waves*9.)*fringe)
             +g*(.06*stray-.11*(1.-coat));
 lift+=normal*.094*f*(1.-coat)*(1.-flattening);
 vec3 at=p-normal*.021*(1.-f)+len*(lift+bunch*f*f+crossFlow*land*.25*f*f+g*flutter*.18*f*f);
 vec3 straight=normal*(.91-.58*f-.36*flattening)+bunch*(1.9*f)+crossFlow*w*cos(f*6.+curl*2.)*f*1.1;
 // fusion, mitose : toute la mèche suit sa racine projetée sur la masse commune
 vec4 aw=modelMatrix*vec4(at,1.);
 aw.xyz+=mbDecal;
 vec4 pos=viewMatrix*aw;
 vec2 viewTangent=(viewMatrix*vec4(mat3(modelMatrix)*straight,0.)).xy;
 vec2 widthDir=normalize(vec2(-viewTangent.y,viewTangent.x)+vec2(.0001,.0002));
 float width=fiber.z*(.012+(.038*(1.-guard)))*(.72+seed*.51)*(1.-f*.75);
 width*=(1.+wool*.22-silk*.13)*(1.-.55*fly)*(.94-.24*f*f)*(1.-.49*uDetail)*(1.-.35*uEnduit);
 width*=uEchelle;
 vec3 tangent=normalize(mat3(modelMatrix)*straight);
 vec3 halfVector=normalize(vec3(-.69,.75,.22)+uWorldView);
 float axis=dot(tangent,halfVector);
 float satin=pow(max(0.,1.-axis*axis),14.)*(.23+silk*.64+.21*guard+.14*plush+.8*uEnduit);
 // voile de silhouette : selon la normale de la masse commune pendant une fusion ou une mitose
 vSheen=vec3(satin,fly,mbOn?mix(dot(uLocalView,at),dot(uWorldView,mbN)*1.1,mbW):dot(uLocalView,at));
 pos.xy+=widthDir*side*width;
 vNormalW=normalize(mat3(modelMatrix)*normal);
 vFiber=vec4(f,side,seed,fiber.x);
 pigment2(n,.17+f*.79,(seed-.5)*.89,vCA,vCB);
 furLightAB(vNormalW,uWorldView,f,vLA,vLB);
 gl_Position=projectionMatrix*pos;
}`;
  const MECHES_FRAG = /* glsl */ `
uniform float uNight;
varying vec3 vNormalW;
varying vec4 vFiber;
varying vec3 vSheen;
varying vec3 vCA,vCB,vLA,vLB;
void main(){
 float f=vFiber.x;
 float veil=smoothstep(-.075,.38,vSheen.z);
 if(veil<.018)discard;
 float across=abs(vFiber.y);
 float strand=vFiber.y*(2.5+.85*vFiber.z)+vFiber.z*13.+.26*sin(f*4.+vFiber.z*7.)-vFiber.y*f*.91;
 float strandAA=smoothstep(.12,.74,fwidth(strand));
 float fiber=mix(.5+.5*cos(strand*6.283),.53,strandAA);
 float coverage=(1.-smoothstep(.06,.98,across))*(1.-smoothstep(.59+.19*fiber,1.,f))*(.25+.75*fiber);
 if(coverage<.086) discard;
 vec3 n=vNormalW;
 vec3 c=mix(vCA,vCB,fiber);
 vec3 color=(c*vLA+vLB)*(.80+.27*vFiber.z+.15*fiber);
 color+=vec3(.075,.049,.023)*pow(abs(f),4.)*max(n.y+.14,.0);
 float sparkle=vSheen.x*(.32+.68*fiber)*(.18+.82*f)*max(0.,n.y+.33);
 color+=vec3(.22,.179,.122)*sparkle*(1.-.45*uNight);
 color+=vec3(.18,.16,.11)*vSheen.y*f*(.35+.65*max(n.y,0.));
 gl_FragColor=vec4(color,coverage*veil*.95*mix(.65,1.,smoothstep(.15,.83,vFiber.w)));
 #include <colorspace_fragment>
}`;

  /* ── Décalques au sol : ombres douces (toutes en un appel) et ondes ── */
  const OMBRE_VERT = /* glsl */ `
attribute vec4 aOmbre; attribute vec3 aOmbre2; varying vec2 vP; varying float vA;
void main(){ vP=position.xz; vA=aOmbre2.z;
 float c=cos(aOmbre2.y), s=sin(aOmbre2.y);
 vec2 q=vec2(position.x*aOmbre.w*aOmbre2.x, position.z*aOmbre.w);
 q=vec2(c*q.x-s*q.y, s*q.x+c*q.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(aOmbre.x+q.x,aOmbre.y,aOmbre.z+q.y,1.);
 // le sol low poly s'écarte de decor.hauteur de quelques centimètres : le décalque passe devant (≈ 9 cm vers l'œil)
 gl_Position.z-=.0015*gl_Position.w; }`;
  const OMBRE_FRAG = /* glsl */ `
varying vec2 vP; varying float vA; uniform float uNight;
void main(){ float r=dot(vP,vP); float a=exp(-r*4.8)*vA*(1.-smoothstep(.6,1.,r));
 gl_FragColor=vec4(mix(vec3(.074,.05,.026),vec3(.009,.010,.014),uNight),a);
 #include <colorspace_fragment>
}`;
  const PLAN_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
void main(){ vUv=uv; vWorld=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); }`;
  const ONDE_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld;
void main(){ vUv=uv; vWorld=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); gl_Position.z-=.0015*gl_Position.w; }`;
  const ONDE_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uAge,uGlow,uNight;
void main(){
 vec2 p=(vUv*2.-1.);
 float r=length(p);
 float line=exp(-pow(abs((r-(.17+uAge*.60))/.065),2.));
 float dot=exp(-r*r*54.)*.42;
 vec3 c=mix(vec3(.33,.20,.062),vec3(.90,.70,.34),uNight);
 gl_FragColor=vec4(c,(line*.64+dot)*uGlow);
 #include <colorspace_fragment>
}`;
  // Sol de secours (aucun décor) : le sol du « refuge » de la reçue, à l'échelle du monde du refuge (× 4).
  const SOL_FRAG = /* glsl */ `
varying vec3 vWorld;
uniform float uNight;
uniform vec3 uWarm,uMoss,uLight;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*43758.5453);}
vec3 studio(vec2 p){
 vec2 v=(p-vec2(0.,-.25))*vec2(.340,.435);
 float pool=exp(-dot(v,v));
 float cove=smoothstep(2.1,7.2,-p.y);
 vec3 ground=mix(vec3(.026,.030,.037),vec3(.017,.020,.026),cove);
 vec3 beam=vec3(.160,.155,.150)*pow(pool,1.42);
 float haze=exp(-p.x*p.x*.108)*cove*.034;
 float grain=hash(floor(p*81.))-.5;
 return max(vec3(.013),ground+beam+vec3(.70,.84,1.)*haze+grain*.004);
}
void main(){
 vec2 p=vWorld.xz*4.;
 float lobe=exp(-dot(p-vec2(-1.3,-1.7),p-vec2(-1.3,-1.7))*.042);
 float pool=exp(-dot(p*vec2(.34,.49),p*vec2(.34,.49))*.75);
 float drift=sin(p.x*.44+p.y*.63+sin(p.y*.82))*.5+.5;
 float textureGrain=hash(floor(p*91.))-.5;
 float mottles=sin(p.x*3.1+sin(p.y*2.7))*sin(p.y*3.9+cos(p.x*2.6))*.022;
 vec3 c=mix(uMoss,uWarm,clamp(.19+drift*.25+lobe*.27+pool*.24,0.,1.));
 c=mix(c,uLight,.20*pool+.14*lobe);
 float dapple=sin(p.x*.9+p.y*.63+sin(p.y*1.5))*.5+.5;
 c=mix(c,uLight,dapple*dapple*dapple*.115*lobe);
 c*=.98+textureGrain*.029+mottles;
 vec2 cell=floor(p*7.0), f=fract(p*7.0)-.5;
 float blade=hash(cell);
 f+=vec2(hash(cell+11.)-.5,hash(cell-13.)-.5)*.49;
 float dash=exp(-dot(f*vec2(9.,24.),f*vec2(9.,24.)));
 c=mix(c,vec3(.18,.16,.085),dash*step(.79,blade)*(.15-.08*pool));
 gl_FragColor=vec4(uNight>.001?mix(c,studio(p),uNight):c,1.);
 #include <colorspace_fragment>
}`;

  /* ── Géométrie des mèches (36 000 racines, 5 sections, 245 guides pour les touffes) ── */
  function graine(s) { let n = s >>> 0; return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; }
  function* racinesMeches(count, seed, T4) {
    const rand = graine(seed), sin = Math.sin, cos = Math.cos;
    const { roots, seeds, grooming, fields } = T4;
    const D = [0, 0, 0];
    const direction = () => { const y = rand() * 2 - 1, a = rand() * TAU, r = Math.sqrt(1 - y * y); D[0] = r * cos(a); D[1] = y; D[2] = r * sin(a); };
    const G = new Float64Array(245 * 9);
    for (let i = 0; i < 245; i++) {
      direction(); const [nx, ny, nz] = D; let tx = 0 * nz - 1 * ny, ty = 1 * nx - 0 * nz, tz = 0 * ny - 0 * nx; const k = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= k; ty *= k; tz *= k;
      G.set([nx, ny, nz, tx, ty, tz, ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx], i * 9);
    }
    for (let i = 0; i < count; i++) {
      if (!(i & 255)) yield;
      const clustered = rand() < 0.48;
      let guard = rand() ** 3.8, x, y, z, ox = 0, oy = 0, oz = 0;
      if (clustered) {
        const g = Math.floor(rand() * 245) * 9;
        const a = rand() * TAU, r = Math.sqrt(rand()) * (0.052 + rand() * 0.064), ca = cos(a) * r, sa = sin(a) * r;
        x = G[g] + G[g + 3] * ca; y = G[g + 1] + G[g + 4] * ca; z = G[g + 2] + G[g + 5] * ca; x += G[g + 6] * sa; y += G[g + 7] * sa; z += G[g + 8] * sa;
        const k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= k; y *= k; z *= k;
        ox = G[g] - x; oy = G[g + 1] - y; oz = G[g + 2] - z;
        guard = 0.17 + guard * 0.83;
      } else { direction(); x = D[0]; y = D[1]; z = D[2]; }
      const i3 = i * 3, i4 = i * 4;
      roots[i3] = x; roots[i3 + 1] = y; roots[i3 + 2] = z;
      let fx = 0.47 + cos(z * 5 + y * 3) * 0.34, fy = -0.72 + sin(x * 5 - z * 4) * 0.35, fz = 0.24 + sin(y * 6 + x * 4) * 0.37;
      const d = -(fx * x + fy * y + fz * z); fx += x * d; fy += y * d; fz += z * d;
      { const k = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1); fx *= k; fy *= k; fz *= k; }
      let cx = y * fz - z * fy, cy = z * fx - x * fz, cz = x * fy - y * fx;
      { const k = 1 / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1); cx *= k; cy *= k; cz *= k; }
      grooming[i4] = fx; grooming[i4 + 1] = fy; grooming[i4 + 2] = fz;
      grooming[i4 + 3] = sin(x * 4.2 + z * 3.1) * sin(y * 4.7 - z * 3.4) * 0.024 + cos(x * 6.2 + y * 3.1 + z * 4.8) * 0.010;
      fields[i4] = sin(x * 8 + y * 6 + z * 8) * cos(z * 8.2 - y * 6.3); fields[i4 + 1] = sin(x * 13 + z * 9) * sin(y * 14 + z * 7);
      fields[i4 + 2] = (ox * cx + oy * cy + oz * cz) * 5; fields[i4 + 3] = (ox * fx + oy * fy + oz * fz) * 5;
      seeds[i4] = rand(); seeds[i4 + 1] = guard; seeds[i4 + 2] = rand(); seeds[i4 + 3] = rand();
    }
  }
  function geometrieMeches(THREE, count, seed) {
    const sections = 5, geo = new THREE.InstancedBufferGeometry();
    const roots = new Float32Array(count * 3), seeds = new Float32Array(count * 4), grooming = new Float32Array(count * 4), fields = new Float32Array(count * 4);
    // les racines se calculent ensuite, par tranches (rf-rendu.js) : geo.userData.remplir est un générateur
    geo.userData.remplir = racinesMeches(count, seed, { roots, seeds, grooming, fields });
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

  // Sous-poil : 38 000 traits peints sur un canevas 512², cuit au chantier (cuire-duvet.mjs → rf-duvet.js) ; peint ici si le fichier manque.
  function sousPoil(THREE, image) {
    if (image) { const t = new THREE.Texture(image); t.flipY = false; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
    const rand = graine(4821), cn = document.createElement('canvas'); cn.width = cn.height = 512;
    const ctx = cn.getContext('2d'); ctx.fillStyle = '#777'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 38000; i++) {
      const x = rand() * 512, y = rand() * 512, l = 3 + rand() * 18, dy = Math.cos(y * 0.096 + x * 0.031) * 3;
      ctx.lineWidth = 0.4 + rand() * 1.3; ctx.strokeStyle = rand() < 0.51 ? '#ffffff66' : '#00000066';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * 0.6, y + dy, x + l, y + dy * 0.6 + rand() * 2); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cn); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  const VARIANTES = [{}, { VOLUTES: 1 }, { VOLUTES: 1, FUSION: 1 }];

  /* ── Fabrique ── */
  function creer(THREE, partages, pretes) {
    partages = partages || {}; pretes = pretes || {};
    const duvet = sousPoil(THREE, pretes.duvet);
    const morphC = partages.uMorphC || { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -100, 0, 0.01)) };
    const morphK = partages.uMorphK || { value: new THREE.Vector2(0.05, 0.05) };
    const morphN = partages.uMorphN || { value: new THREE.Vector2(0, 0) };

    // Une créature dessinée : peau (opaque, alpha-to-coverage) + mèches instanciées (transparentes), uniformes communs.
    function visuel(geoMeches, geoPeau) {
      const v = {
        uLamp: new THREE.Vector4(0, 1, 0, 0), uTime: 0, uBud: 0, uReach: 0, uDown: duvet, uShape: 0.5, uBend: 0, uTwist: 0, uHeight: 1, uStretch: 0,
        uLarge: 1, uPenche: new THREE.Vector2(), uForme2: new THREE.Vector4(), uContact: [new THREE.Vector4(0, 0, 0, 9), new THREE.Vector4(0, 0, 0, 9)],
        uRoot: new THREE.Color(), uMid: new THREE.Color(), uTip: new THREE.Color(), uOtherColor: new THREE.Color(), uOtherColor2: new THREE.Color(),
        uPattern: 0, uGradient: 0, uNight: 0, uSpot: 1, uFurType: 1, uFurOther: 1, uMarking: 0, uTwoTone: 0, uTwoTexture: 0,
        uDetail: 0, uLength: 1, uDensity: 1, uSoftness: 0.7, uWave: 0.3, uTuft: 0.4, uInertia: 0,
        uBrushA: new THREE.Vector3(), uBrushB: new THREE.Vector3(), uLocalView: new THREE.Vector3(), uWorldView: new THREE.Vector3(),
        uDirA: new THREE.Vector3(), uDirB: new THREE.Vector3(), uPress: new THREE.Vector2(),
        uEchelle: 0.25, uHerisse: 0, uEnduit: 0, uEnduitC: new THREE.Color('#b8324a'), uTeinte: new THREE.Vector4(), uSel: 0,
        uTeinteJour: new THREE.Color(1, 1, 1), uMorph: new THREE.Vector4(-1, 0, 0, 0), uVelours: 0, uVolute: 0, uVolN: 0, uDore: 0,
      };
      const uniforms = Object.fromEntries(Object.entries(v).map(([k, value]) => [k, { value }]));
      uniforms.uMorphC = morphC; uniforms.uMorphK = morphK; uniforms.uMorphN = morphN;
      // trois variantes du même code : 0 courante, 1 volutes (individu fusionné), 2 fusion ou mitose en cours. Le code lourd n'est compilé qu'à part.
      const mats = VARIANTES.map((defines) => ({ defines, peau: null, meches: null }));
      const matiere = (k) => { const m = mats[k]; if (!m.peau) {
        m.peau = new THREE.ShaderMaterial({ uniforms, defines: m.defines, vertexShader: PEAU_VERT, fragmentShader: PEAU_FRAG, alphaToCoverage: true });
        m.meches = new THREE.ShaderMaterial({ uniforms, defines: m.defines, vertexShader: MECHES_VERT, fragmentShader: MECHES_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true });
      } return m; };
      const peau = new THREE.Mesh(geoPeau, matiere(0).peau), meches = new THREE.Mesh(geoMeches, matiere(0).meches);
      const groupe = new THREE.Group();
      groupe.add(peau, meches);
      peau.frustumCulled = meches.frustumCulled = false;
      peau.name = 'peau'; meches.name = 'meches';
      return { groupe, peau, meches, u: uniforms, profilVu: null, cle: '', variante: 0, matiere, varier(k) { if (this.variante === k) return; this.variante = k; const m = matiere(k); peau.material = m.peau; meches.material = m.meches; } };
    }

    const moyenne = (a, b) => { try { const x = new THREE.Color(a), y = new THREE.Color(b); return '#' + x.lerp(y, 0.45).getHexString(); } catch (e) { return a; } };
    // Clés de pelage → uniformes (1 pour 1 avec la reçue). Le pelage mêlé d'un fusionné colore la seconde teinte.
    function appliquerProfil(vis, p, pelages) {
      const u = vis.u;
      p = p || {};
      const num = (x, d) => (Number.isFinite(x) ? x : d);
      u.uShape.value = num(p.shape, 0.5); u.uLength.value = num(p.length, 1); u.uDensity.value = num(p.density, 0.9);
      u.uSoftness.value = num(p.softness, 0.7); u.uWave.value = num(p.wave, 0.3); u.uTuft.value = num(p.tuft, 0.4);
      u.uPattern.value = num(p.pattern, 0); u.uGradient.value = num(p.gradient, 0.5);
      u.uFurType.value = num(p.furType, 1); u.uFurOther.value = num(p.furOther, 1);
      let marking = num(p.marking, 0), twoTone = p.twoTone ? 1 : 0, other = p.otherColor || '#e9d8bd';
      if (pelages && pelages.length >= 2 && !p.twoTone) {
        // individu fusionné : les robes des membres en volutes (même frontière que pendant la fusion)
        const q = pelages[1] || {};
        other = moyenne(q.mid || other, q.tip || q.mid || other); twoTone = 1; marking = 5; // volutes : la suite des pelages mêlés de la fusion
        u.uVolN.value = Math.min(6, pelages.length);
        const q2 = pelages[2] || q;
        try { u.uOtherColor2.value.set(moyenne(q2.mid || other, q2.tip || q2.mid || other)); } catch (e) {}
      }
      u.uMarking.value = marking; u.uTwoTone.value = twoTone; u.uTwoTexture.value = p.twoTexture ? 1 : 0;
      if (marking !== 5) { u.uVolN.value = 0; try { u.uOtherColor2.value.set(other); } catch (e) {} }
      try { u.uRoot.value.set(p.root || '#5a3a24'); u.uMid.value.set(p.mid || '#b07a4a'); u.uTip.value.set(p.tip || '#f2d2a0'); u.uOtherColor.value.set(other); }
      catch (e) { /* couleur illisible : on garde la précédente */ }
    }

    return {
      PEAU_VERT, PEAU_FRAG, MECHES_VERT, MECHES_FRAG,
      duvet, visuel, appliquerProfil,
      geometrieMeches: (n, s) => geometrieMeches(THREE, n, s),
      // ombres douces de toutes les créatures en un appel ; instance = (x, y, z, rayon), (étirement, angle, force)
      ombres(max, uNight) {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
        g.setIndex([0, 2, 1, 0, 3, 2]);
        const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
        a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('aOmbre', a); g.setAttribute('aOmbre2', b); g.instanceCount = 0;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uNight }, vertexShader: OMBRE_VERT, fragmentShader: OMBRE_FRAG, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        m.frustumCulled = false; m.renderOrder = 1; m.name = 'ombres';
        return { mesh: m, a, b, g };
      },
      onde(geoPlan) {
        const m = new THREE.Mesh(geoPlan, new THREE.ShaderMaterial({ uniforms: { uAge: { value: 0 }, uGlow: { value: 0 }, uNight: { value: 0 } }, vertexShader: ONDE_VERT, fragmentShader: ONDE_FRAG, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
        m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; m.frustumCulled = false; m.name = 'onde';
        return m;
      },
      sol(uNight) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShaderMaterial({ vertexShader: PLAN_VERT, fragmentShader: SOL_FRAG,
          uniforms: { uNight, uWarm: { value: new THREE.Color('#cbb995') }, uMoss: { value: new THREE.Color('#767b52') }, uLight: { value: new THREE.Color('#f0dfc0') } } }));
        m.rotation.x = -Math.PI / 2; m.name = 'sol-de-secours';
        return m;
      },
    };
  }

  // L'image du sous-poil, décodée à côté avant creer(THREE, partages, { duvet }).
  async function preparer() {
    const P = { duvet: null };
    { try { const b = new Blob([Uint8Array.from(atob(RF.DUVET), (c) => c.charCodeAt(0))], { type: 'image/webp' }); P.duvet = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { P.duvet = null; } }
    return P;
  }
  RF.fourrure = { creer, preparer };
})();
