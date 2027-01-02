/* Les matières : chair humide et translucide, coquille, œil, bois ciré ; la lumière des bougies, et l'objectif (flou de profondeur, halo, grain).
   Distances en millimètres. Aucune dépendance au support : bois() n'est qu'un des sols possibles. */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, K = ES.chair = {}, NB = 40; K.NB = NB;
  const COMMUN = `
precision highp float;
#define PI 3.14159265
uniform sampler2D tEnv;uniform vec3 uSH[9];uniform vec3 uCam;uniform float uEnvK;
uniform vec3 uLP[3];uniform vec3 uLC[3];uniform float uLR[3];
uniform vec4 uOc[10];uniform int uNOc;
uniform sampler2D tOmbre;uniform mat4 uOmbreM;uniform float uOmbreK;
const float CA=.3624;/* cos 1,2 : ouverture ronde */float ouv(float s){return s<=CA?0.:acos(CA/s)/1.2;}
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);}
vec3 env(vec3 d,float lod){vec2 q=vec2(.5+atan(d.z,d.x)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/PI);return textureLod(tEnv,q,lod).rgb*uEnvK;}
vec3 sh(vec3 n){return max(vec3(0.),uSH[0]*.886227+2.*.511664*(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)+2.*.429043*(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)+uSH[6]*(.743125*n.z*n.z-.247708)+.429043*uSH[8]*(n.x*n.x-n.y*n.y))*uEnvK;}
/* ce que les grosses boules (coquilles, corps) cachent du ciel */
float ocSph(vec3 p,vec3 n,vec4 s){vec3 d=s.xyz-p;float l2=max(dot(d,d),s.w*s.w*1.1),l=sqrt(l2);float nl=dot(n,d)/l,h2=l2/(s.w*s.w);return sat(.5+.5*nl)*sat(nl*.5+.62)/h2;}
float ciel(vec3 p,vec3 n,int s0,int s1){float o=1.;for(int i=0;i<10;i++){if(i>=uNOc)break;if(i>=s0&&i<=s1)continue;o*=1.-ocSph(p,n,uOc[i])*.95;}return o;}
/* ombre douce d'une boule sur une lampe */
float omSph(vec3 p,vec3 l,float dl,vec4 s,float ray){vec3 d=s.xyz-p;float t=dot(d,l);if(t<=0.||t>dl)return 1.;float q=sqrt(max(0.,dot(d,d)-t*t));return mix(1.,smoothstep(s.w-ray*t/dl,s.w+ray*t/dl*1.2,q),smoothstep(.72,1.,length(d)/s.w));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ombre0(vec3 p,vec3 n,vec3 l){vec4 q=uOmbreM*vec4(p+n*.7,1.);vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>.998)return 1.;
float a=hash(gl_FragCoord.xy)*6.2832,o=0.;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;vec2 d=m*vec2(cos(float(i)*2.4),sin(float(i)*2.4))*sqrt(f)*uOmbreK;o+=step(s.z-.0012,texture2D(tOmbre,s.xy+d).r);}return o/10.;}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float fres(float c,float f0){return f0+(1.-f0)*pow(1.-c,5.);}
float speculaire(vec3 n,vec3 v,vec3 l,float ro,float f0,float ray){vec3 h=normalize(v+l);float nl=sat(dot(n,l)),nv=max(.04,dot(n,v)),a=min(1.,ro*ro+ray*.35),k=(ro*ro)*.5+.01;return ggx(sat(dot(n,h)),a)*fres(sat(dot(v,h)),f0)*nl/(4.*mix(nl,1.,k)*mix(nv,1.,k)+.001)*min(1.,(ro*ro)/a*(ro*ro)/a*6.+.02);}
`;
  /* l'épine : le corps déformé (vertex) */
  const EPINE = `uniform vec4 uA[${NB}];uniform vec4 uB[${NB}];
void noeud(float u,out vec4 a,out vec4 b){float x=clamp(u,0.,.99999)*${(NB - 1).toFixed(1)};int i=int(x);float t=x-float(i);a=mix(uA[i],uA[i+1],t);b=mix(uB[i],uB[i+1],t);}
void repere(vec4 b,out vec3 T,out vec3 N,out vec3 B){float c=cos(b.x),s=sin(b.x),cp=cos(b.y),sp=sin(b.y);T=vec3(c*cp,sp,s*cp);N=vec3(-c*sp,cp,-s*sp);B=vec3(-s,0.,c);}
`;
  const BOUCHE = `uniform vec4 uBouche;/* sourire, moue, ouverture, échelle */
/* la bouche, en mm sur la face : x = côté, y = hauteur → relief (lèvres charnues, pli) */
vec3 bouche(vec2 p){p/=uBouche.w;float W=mix(2.25,1.2,uBouche.y),z=abs(p.x),r=min(1.,z/W),o=max(0.,1.-r*r),yc=3.9+uBouche.x*(r*r-.45)*1.05-uBouche.y*.25*o;float d=p.y-yc,g=.44*uBouche.z*o;
float gr=1.+.65*uBouche.y;float haut=.66*gr*exp(-pow((d-.74-g*.7)/.60,2.))*exp(-pow((z-.8)/1.2,2.))*(1.-.4*exp(-pow(z/.26,2.)));float bas=.66*gr*exp(-pow((d+.62+g)/.50,2.))*exp(-pow(z/(W*.70),2.));float coin=.30*exp(-pow((z-W-.25)/.35,2.))*exp(-pow((d-.1)/.55,2.));
float so=sqrt(o),l=.05+.13*so+g*.85,pli=smoothstep(1.02,.50,r)*exp(-pow(abs(d)/l,1.5))*(.35+.65*so);return vec3(haut+bas+coin-pli*(.42+.5*uBouche.z),pli,min(1.,(haut+bas)*1.5));}
`;
  const CHAIR_V = `
attribute float aFin;varying vec3 vP,vN,vT;varying vec2 vU;varying float vF,vA;varying vec4 vX;varying vec3 vH,vG;
uniform vec4 uYl;uniform sampler2D tN;uniform float uTemps,uOnde,uRelief;
#ifdef CORPS
${EPINE}
${BOUCHE}
#endif
#ifdef TIGE
uniform vec3 uQ[4];uniform vec4 uTi;uniform vec3 uNb;
vec3 bez(float t){float s=1.-t;return s*s*s*uQ[0]+3.*s*s*t*uQ[1]+3.*s*t*t*uQ[2]+t*t*t*uQ[3];}
vec3 bezd(float t){float s=1.-t;return normalize(3.*s*s*(uQ[1]-uQ[0])+6.*s*t*(uQ[2]-uQ[1])+3.*t*t*(uQ[3]-uQ[2])+1e-5);}
#endif
#ifdef PAUPIERE
uniform mat3 uOeil;uniform vec3 uOc0;uniform vec4 uLid;uniform vec3 uPied;
const float CA=.3624;/* cos 1,2 : ouverture ronde */float ouv(float s){return s<=CA?0.:acos(CA/s)/1.2;}
vec3 lid(float la,float q,float c){float op=ouv(sin(la)),r0=c>0.?uLid.x*op:-uLid.y*op;float ro=c>0.?mix(r0,PI,q):mix(-r0,PI,q)*-1.;
vec3 d=vec3(sin(la)*cos(ro),sin(la)*sin(ro),cos(la));float e=mix(1.005,1.075,max(smoothstep(0.,.07,q),1.-smoothstep(0.,.3,op)))+.018*exp(-pow((q-.10)/.05,2.))*(1.+uLid.w*2.);
float bas=max(0.,dot(d,uPied));e+=.75*bas*bas*bas*bas*smoothstep(.25,.6,q)+.02*sin(la*9.+c)*smoothstep(.1,.3,q);e+=.035*sin(q*34.)*uLid.w*smoothstep(.1,.2,q);return d*e*uLid.z;}
#endif
void main(){vU=uv;vF=aFin;vA=1.;vX=vec4(0.);vH=vec3(0.,1.,0.);vG=vec3(0.,0.,1.);vec3 p,n,t;
#ifdef CORPS
vec4 a,b;noeud(uv.x,a,b);vec3 T,N,B;repere(b,T,N,B);vec3 q=position;
float w=min(uv.y,1.-uv.y),pied=smoothstep(.2,.06,w);float ph=uv.x*52.-uTemps*3.1,ek=uRelief/.55;
q.x+=uOnde*pied*.60*ek*sin(ph);q.y+=uOnde*ek*(pied*.20*max(0.,sin(ph+.8))*smoothstep(.03,.07,w)+(1.-pied)*.10*sin(ph*.5));q.z*=1.+uOnde*pied*.018*sin(ph+1.6);
vec3 loc=vec3(q.x,q.y*a.w,q.z*b.z);p=a.xyz+T*loc.x+N*loc.y+B*loc.z;
n=normalize(T*normal.x/b.w+N*normal.y/a.w+B*normal.z/b.z);t=normalize(T-n*dot(T,n));
float h=textureLod(tN,uv,1.).b;p+=n*(h-.45)*uRelief*smoothstep(.045,.09,w);vF*=mix(a.w,1.,.3);vX=vec4(q,0.);vH=mat3(modelMatrix)*N;vG=mat3(modelMatrix)*B;float fa=smoothstep(.945,.985,uv.x);if(fa>0.)p+=T*bouche(q.zy).x*uBouche.w*fa*smoothstep(-.1,.5,dot(n,T));
#endif
#ifdef TIGE
/* retourné comme un doigt de gant : au-delà du pli, la peau redescend à l'intérieur */
float s=position.x,L=uTi.z;float ss=s;vec3 c=bez(ss);t=bezd(ss);vec3 u=normalize(uNb-t*dot(uNb,t)),v=cross(t,u);
float ev=exp(-s*7.5);float ray=mix(uTi.x,uTi.y,smoothstep(0.,1.,s))*(1.+.75*ev)+.10*uTi.y*sin(s*19.+1.);ray*=1.+uTi.w*.10*sin(s*46.);
vec3 d=u*position.y+v*position.z;p=c+d*ray;n=normalize(d+t*(ev*.9+.05));vF=ray*2.2;vX=vec4(d,s);
#endif
#ifdef PAUPIERE
float la=position.x,q0=position.y,cc=position.z;vec3 pp=lid(la,q0,cc),pa=lid(la+.02,q0,cc),pb=lid(la,q0+.012,cc);if(la>3.1)pa=pp*2.-lid(la-.02,q0,cc);
vec3 nn=cross(pa-pp,pb-pp)*cc;nn=dot(nn,nn)<1e-9?normalize(pp):normalize(nn);p=uOc0+uOeil*pp;n=uOeil*nn;t=normalize(uOeil*(pa-pp)+1e-5);vF=2.9;vX=vec4(cc,q0,la,0.);
#endif
#ifdef MANTEAU
p=position;n=normal;t=normalize(cross(n,vec3(.1,.9,.2)));vX.x=dot(uYl,vec4(position,1.));
#endif
vec4 W=modelMatrix*vec4(p,1.);vP=W.xyz;mat3 M=mat3(modelMatrix);vN=normalize(M*n);vT=normalize(M*t);gl_Position=projectionMatrix*viewMatrix*W;}`;

  const LUMIERE = `
/* la chair : diffusion par couche (le rouge va plus loin que le bleu), lumière qui traverse, film d'eau */
uniform float uMiens,uCorps;
vec3 eclairerChair(vec3 P,vec3 N,vec3 Nd,vec3 Ns,vec3 alb,vec3 sous,float fin,float cav,float ao,float mouille){
vec3 V=normalize(uCam-P);vec3 nr=normalize(mix(Nd,N,.62)),ng=normalize(mix(Nd,N,.34)),nb=normalize(mix(Nd,N,.14));
vec3 dif=vec3(0.),tra=vec3(0.),spe=vec3(0.);float oc=ciel(P,N,int(uMiens)+1,int(uMiens+uCorps))*ao;vec3 tr=exp(-fin*vec3(.34,.60,.86));
float ro=mix(.52,.13,mouille),ro2=mix(.7,.42,mouille);
for(int i=0;i<3;i++){vec3 d=uLP[i]-P;float dl=length(d);vec3 L=d/dl;vec3 E=uLC[i]*(1e4/(dl*dl));
float om=i==0?ombre0(P,N,L):1.;for(int k=0;k<10;k++){if(k>=uNOc)break;if((i==0&&uOc[k].w>9.)||(k>int(uMiens)&&k<=int(uMiens+uCorps)))continue;om*=mix(1.,omSph(P,L,dl,uOc[k],uLR[i]),.9);}
vec3 nl=vec3(dot(nr,L),dot(ng,L),dot(nb,L));vec3 w=vec3(.34,.22,.14);vec3 f=sat3((nl+w)/(1.+w));f*=f*.35+.65;
float oa=mix(om,1.,.0);vec3 doux=vec3(pow(oa,.6),pow(oa,.85),oa);dif+=E*f*doux*mix(vec3(ao),vec3(1.),.45);
float dos=sat(.35-.65*dot(N,L));float vu=pow(sat(dot(V,-normalize(L+N*.3))),3.);tra+=E*tr*(dos*.55+vu*1.1)*mix(om,1.,.35);
spe+=E*om*(speculaire(Ns,V,L,ro,.035,uLR[i]/dl)*3.+speculaire(nr,V,L,ro2,.03,uLR[i]/dl)*.45*mouille);}
vec3 amb=vec3(sh(nr).r,sh(ng).g,sh(nb).b)*oc;vec3 ambT=sh(-N)*tr*mix(oc,1.,.3);
float nv=sat(dot(Ns,V));vec3 R=reflect(-V,Ns);float hor=sat(1.+dot(R,N)*1.3);float rc=oc*hor*hor*mix(.35,1.,cav)*smoothstep(-.35,.12,R.y+P.y*.03);
spe+=env(R,mix(4.5,1.6,mouille))*fres(nv,.035)*rc*mix(.5,1.25,mouille);
vec3 cv=mix(vec3(1.),vec3(.80,.72,.66)+.2*alb,1.-cav);
return alb*(dif/PI+amb/PI)*cv+sous*(tra/PI+ambT/PI)*1.3+spe;}
`;
  const CHAIR_F = `
varying vec3 vP,vN,vT;varying vec2 vU;varying float vF,vA;varying vec4 vX;varying vec3 vH,vG;
uniform sampler2D tN,tP;uniform float uTemps;uniform vec3 uPave,uSillon,uDos,uSous,uBout,uFrange;uniform float uMouille,uForce,uTransp;uniform vec4 uTi;uniform vec4 uVie;
${LUMIERE}
#ifdef CORPS
${BOUCHE}
#endif

void main(){vec3 N=normalize(vN);vec3 V=normalize(uCam-vP);if(dot(N,V)<0.&&!gl_FrontFacing)N=-N;vec3 T=normalize(vT-N*dot(N,vT)),B=cross(N,T);
vec2 u=vU;float ech=1.,f=uForce;
#ifdef TIGE
u=vec2(.3+vX.w*.5,.13+vU.y*.74);f*=.5*(1.-vX.w*.45);
#endif
#ifdef PAUPIERE
u=vec2(.60+vX.y*.22,.35+vX.z*.11);f*=.28*smoothstep(.06,.25,vX.y);
#endif
#ifdef MANTEAU
if(vX.x<1.6)discard;u=vec2(.5+vU.x*.5,.07+vU.y*.03);f*=.35;
#endif
vec4 t=texture2D(tN,u);vec3 pg=texture2D(tP,u).rgb;
#ifdef CORPS
/* le mufle : la carte vue de face, sinon elle se pince */
float sole=smoothstep(.056,.048,min(vU.y,1.-vU.y)),fc=smoothstep(.915,.955,vU.x)*(1.-sole);if(fc>0.){vec2 u2=vec2(.34+vX.z*.0150,.20+vX.y*.0215);vec4 t2=texture2D(tN,u2);t2.xy=mix(vec2(.5),t2.xy,.62);t2.b=mix(.5,t2.b,.8);vec3 bo3=bouche(vX.zy);t2.xy=mix(t2.xy,vec2(.5),bo3.z*.75);t2.b=mix(t2.b,.55,bo3.z*.7);t=mix(t,t2,fc);pg=mix(pg,texture2D(tP,u2).rgb,fc);}
#endif
vec2 m=(t.xy*2.-1.)*f;vec2 m2=(texture2D(tN,u*vec2(5.3,5.1)).xy*2.-1.)*f*.28;
float h=t.b;vec3 Nd=normalize(N+(T*m.x-B*m.y)+(T*m2.x-B*m2.y)*.35);vec3 Ns=normalize(N+(T*m.x-B*m.y)*.95+(T*m2.x-B*m2.y)*.7);
float cav=smoothstep(.06,.62,h);float mou=uMouille;vec3 alb=mix(uSillon,uPave,cav)*(.80+.40*pg.r);float fin=vF;
#ifdef CORPS
float w=min(vU.y,1.-vU.y);w=mix(w,.075+.028*vX.y,smoothstep(.93,.97,vU.x)*(1.-sole));float dos=smoothstep(.26,.46,w)*smoothstep(.45,.75,vU.x);
alb=mix(alb,alb*uDos/uPave*1.1,dos*(.55+.45*pg.g));float fr=smoothstep(.15,.085,w);alb=mix(alb,uFrange*(.86+.28*pg.r),fr*.8);fin*=mix(1.,.42,smoothstep(.13,.07,w));
/* les organes, en profondeur : décalés avec le regard */
vec2 par=vec2(dot(V,T),-dot(V,B))*.022;float org=texture2D(tP,vU+par).b;org=smoothstep(.5,.85,org)*(1.-fr)*(1.-exp(-vF*.25));alb*=mix(vec3(1.),vec3(.80,.72,.72),org*uTransp);
alb*=mix(.94,1.06,pg.g);float ao=smoothstep(.035,.09,w)*.75+.25;
/* la sole : claire, mouillée, les ondes la traversent */
float so=sole;if(so>0.){float on=sin(vU.x*52.-uTemps*3.1+.8*cos(vU.y*50.));on=smoothstep(-.2,.9,on);float mi=smoothstep(.0,.05,min(vU.y,1.-vU.y));alb=mix(alb,uFrange*mix(vec3(.78,.70,.62),vec3(1.02,.98,.9),on*(1.-.6*mi)+.35*mi)*(.9+.3*pg.g),so);ao=mix(ao,.75,so);fin=mix(fin,3.,so);mou=1.;Ns=normalize(Ns+T*cos(vU.x*52.-uTemps*3.1)*.22*so);}fin=mix(fin,5.,smoothstep(.95,.985,vU.x));
/* la bouche : une fente en Y, deux lèvres plus claires */
float bo=smoothstep(.945,.985,vU.x)*(1.-sole);if(bo>0.){vec3 H=normalize(vH),G=normalize(vG);bo*=smoothstep(0.,.45,dot(N,cross(H,G)));vec2 q=vX.zy;vec3 b3=bouche(q);float ep=.06;vec2 gr=vec2(bouche(q+vec2(ep,0.)).x-b3.x,bouche(q+vec2(0.,ep)).x-b3.x)/ep*uBouche.w*bo;vec3 dN=-(G*gr.x+H*gr.y);N=normalize(N+dN);Nd=normalize(Nd+dN);Ns=normalize(Ns+dN);
alb=mix(alb,uFrange*vec3(1.,.90,.85)*(.9+.2*pg.r),b3.z*bo*.6);float fo=b3.y*b3.y*(1.4-.4*b3.y)*bo;alb*=mix(vec3(1.),mix(vec3(.34,.20,.17),vec3(.12,.07,.06),uBouche.z),fo);ao*=1.-.6*fo;alb=mix(alb,uFrange*(.82+.3*pg.r),bo*smoothstep(2.2,.8,vX.y/uBouche.w)*.8);}
#elif defined(TIGE)
alb=mix(mix(uSillon,uPave,cav)*.5+alb*.5,uBout*(.85+.3*pg.r)*(.82+.18*cav),smoothstep(0.,.6,vX.w));float ao=smoothstep(-.05,.10,vX.w)*.5+.5;
/* le nerf sombre au milieu de la tige translucide */
vec3 ax=T;vec3 vp=normalize(V-ax*dot(V,ax));float bord=abs(dot(cross(ax,vp),N));float nerf=exp(-pow(bord/.42,2.))*smoothstep(.02,.35,vX.w);alb*=mix(vec3(1.),vec3(.50,.46,.47),nerf*uTransp*1.3);fin*=sqrt(max(.05,1.-bord*bord))*1.0;
#elif defined(PAUPIERE)
alb=mix(uBout*(.86+.28*pg.r),uBout*vec3(1.02,.86,.82),smoothstep(.16,.02,vX.y));float ao=1.;mou=mix(1.,mou,smoothstep(.03,.14,vX.y));
#else
alb=mix(uFrange,uPave,.5)*(.8+.3*pg.r);float ao=vF>2.9?.35+.09*(vF-3.):.85;
/* le pneumostome */
float ps=length(vec2((vU.x-uVie.z)*3.2,(vU.y-uVie.w)))/uVie.y;alb*=mix(.10,1.,smoothstep(.55,1.05,ps));ao*=smoothstep(.3,1.3,ps)*.8+.2;
#endif
#if defined(TIGE)||defined(PAUPIERE)
const float ks=.55;
#else
const float ks=1.;
#endif
vec3 c=eclairerChair(vP,N,Nd,Ns,alb,uSous*ks,fin,cav,ao,mou);gl_FragColor=vec4(c,1.);}`;

  const COQ_V = `attribute float aFin;varying vec3 vP,vN,vT,vL;varying vec2 vU;varying float vF;void main(){vU=uv;vF=aFin;vL=position;vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;mat3 M=mat3(modelMatrix);vN=normalize(M*normal);vec3 t=vec3(position.y,-position.x,0.);vT=normalize(M*normalize(t+1e-4));gl_Position=projectionMatrix*viewMatrix*W;}`;
  const COQ_F = `
varying vec3 vP,vN,vT,vL;varying vec2 vU;varying float vF;uniform vec4 uYl;uniform sampler2D tA,tCN;uniform vec3 uLevre;uniform float uVernis;uniform vec4 uMoi;
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<-.2)N=-N;vec3 T=normalize(vT-N*dot(N,vT)),B=cross(N,T);
float ze=vU.x;vec3 alb;vec3 tn=vec3(.5,.5,.0);float nacre=0.,us=0.;
if(ze<2.5){vec2 q=ze<1.04?vec2(clamp(ze,.002,.998),vU.y*.498+.001):vec2(clamp((ze-1.1)/.9,.002,.998),.501+vU.y*.498);vec2 gx=dFdx(vU),gy=dFdy(vU);if(dot(gx,gx)+dot(gy,gy)>.02){gx=vec2(0.);gy=vec2(0.);}gx.y*=.5;gy.y*=.5;
alb=textureGrad(tA,q,gx,gy).rgb;alb*=alb*(.72+.28*alb);tn=textureGrad(tCN,q,gx,gy).rgb;us=tn.b;}
else{if(dot(uYl,vec4(vL,1.))<1.4)discard;nacre=1.;vec3 gr=texture2D(tCN,vec2(vU.y*1.7,.2+ze*.03)).rgb;alb=mix(vec3(.62,.50,.42),uLevre*(.55+.6*gr.r)*mix(1.,.72,gr.b),ze>3.99?smoothstep(4.95,4.3,ze):0.);}
vec2 m=(tn.xy*2.-1.)*(nacre>.5?0.:1.);vec3 Nd=normalize(N+T*m.x*1.7+B*m.y*1.5),Nl=normalize(mix(N,Nd,.6));
float ao=vF;float oc=mix(1.,ciel(vP,N,int(uMoi.w),int(uMoi.w)),.8)*ao;alb*=mix(vec3(.55,.42,.36),vec3(1.),smoothstep(.28,.75,ao));
float ro=mix(mix(.42,.24,uVernis),.72,us);vec3 dif=vec3(0.),spe=vec3(0.);
for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 L=d/dl;vec3 E=uLC[i]*(1e4/(dl*dl));float om=i==0?ombre0(vP,N,L):sat(dot(N,L)*4.+.6);
for(int k=0;k<10;k++){if(k>=uNOc)break;if(k==int(uMoi.w)||(i==0&&uOc[k].w>9.))continue;om*=mix(1.,omSph(vP,L,dl,uOc[k],uLR[i]),.85);}
float nl=dot(Nd,L);dif+=E*(sat(nl)+.10*sat(.5-nl)*vec3(1.,.55,.25)*(1.-us*.5))*om*mix(ao,1.,.4);
spe+=E*om*ao*(speculaire(Nd,V,L,ro,.045,uLR[i]/dl)+(1.-us)*uVernis*1.3*speculaire(Nl,V,L,.16,.04,uLR[i]/dl));}
vec3 R=reflect(-V,Nl),R2=reflect(-V,Nd);float nv=sat(dot(Nl,V));float sol=smoothstep(-.5,.15,R.y);
spe+=env(R,mix(2.2,1.0,uVernis))*fres(nv,.04)*(1.-us*.85)*mix(.5,1.2,uVernis)*oc*sol+env(R2,4.2)*fres(nv,.03)*.5*oc*sol;
vec3 c=alb*(dif/PI+sh(Nd)*oc/PI)+spe;
if(nacre>.5){float q=dot(R,N)*3.+vL.z*.15;c+=.035*(.5+.5*cos(vec3(0.,2.1,4.2)+q*4.))*sh(N)*oc;}
gl_FragColor=vec4(c,1.);}`;

  const OEIL_V = `varying vec3 vP,vD;uniform mat3 uGl;uniform vec3 uOc0;uniform float uRg;void main(){vD=position;vec3 d=position;float c=max(0.,d.x);vec3 p=uOc0+uGl*(d*(1.+.05*smoothstep(.75,1.,c)))*uRg;vP=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
  const OEIL_F = `
varying vec3 vP,vD;uniform mat3 uGl,uOeil;uniform vec3 uOc0;uniform float uRg,uPup,uNoir;uniform vec4 uLid;uniform vec3 uIris,uIris2,uBlanc;uniform sampler2D tP,tN;uniform mat3 uMR;
void main(){vec3 D=normalize(vD),V=normalize(uCam-vP);mat3 G=uMR*uGl;vec3 N=normalize(G*D);vec3 vl=V*G;/* regard dans le repère du globe */
/* la cornée : on voit l'iris à travers, réfracté */
vec3 rf=refract(-vl,D,.75);float pl=.46;float t=(pl-D.x)/min(-.05,rf.x);vec3 h=D+rf*max(0.,t);float ra=length(h.yz);float dedans=step(D.x,2.)*smoothstep(.91,.86,ra)*step(.1,D.x);
float an=atan(h.z,h.y);vec3 fb=texture2D(tP,vec2(an/6.2832*2.+.13,ra*.22+.3)).rgb;float fib=texture2D(tP,vec2(an/6.2832*5.,.5+ra*.03)).r;
float pup=uPup*(1.+.035*sin(an*3.+1.)+.02*sin(an*7.));float q=sat((ra-pup)/(.88-pup));
vec3 ir=mix(uIris2,uIris,smoothstep(0.,.55,q+.25*(fib-.5)))*(.62+.8*fib*fib+.3*(fb.g-.5));ir=mix(ir,uIris2*.9,exp(-pow((q-.30)/.07,2.))*.5);ir*=mix(1.,.16,smoothstep(.6,1.,q));ir*=1.-uNoir*.9;
ir*=smoothstep(-.02,.06,q);ir=mix(ir,vec3(.012,.008,.010),smoothstep(pup+.018,pup-.012,ra));
vec3 bl=uBlanc*(.9+.2*fb.g);float ve=texture2D(tN,vec2(atan(D.z,D.y)*.35,D.x*.35)).b;bl=mix(bl*vec3(.80,.52,.46),bl,smoothstep(.12,.3,ve)*.5+.5);bl=mix(bl,uBlanc*vec3(.55,.42,.34),smoothstep(.0,.45,D.x)*.7+.1);
vec3 alb=mix(bl,ir,dedans);
/* l'ombre et la chaleur des paupières */
vec3 o=transpose(uOeil)*(uGl*D);float el=atan(o.y,o.x),op=ouv(sqrt(max(0.,1.-o.z*o.z)));float dh=uLid.x*op-el,db=el+uLid.y*op;float ombreP=smoothstep(-.05,.42,dh)*.8+.2;ombreP*=smoothstep(-.05,.2,db)*.45+.55;
vec3 dif=vec3(0.),spe=vec3(0.);vec3 Ni=normalize(mix(N,G*vec3(1.,0.,0.),dedans*.6));
for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 L=d/dl;vec3 E=uLC[i]*(1e4/(dl*dl));float nl=dot(Ni,L);
/* la caustique : l'iris s'éclaire à l'opposé de la lampe */
vec3 Ll=L*G;float ca=dedans*(.55+.9*sat(-dot(normalize(vec2(h.y,h.z)+1e-4),normalize(Ll.yz+1e-4))*ra*1.5));dif+=E*(sat((nl+.25)/1.25)*mix(1.,ca*1.5,dedans));
spe+=E*speculaire(N,V,L,.085,.04,uLR[i]/dl*.6)*.9;}
vec3 R=reflect(-V,N);float nv=sat(dot(N,V));
/* la bougie dans l'œil : une grande flamme ronde, une petite */
vec3 l0=normalize(uLP[0]-vP),l1=normalize(uLP[1]-vP);float g0=dot(normalize(N),normalize(l0+V)),g1=dot(R,normalize(mix(l1,-l0,.25)));spe+=vec3(1.,.90,.74)*2.6*smoothstep(.9885,.9925,g0)*(.75+.25*smoothstep(.99,1.,g0));vec3 h2=normalize(l0+V);vec3 dr=normalize(cross(V,vec3(0.,1.,0.)));float g2=dot(N,normalize(h2*1.-dr*sign(dot(h2,dr))*.62-vec3(0.,.55,0.)));spe+=vec3(1.,.80,.55)*.8*smoothstep(.9965,.9985,g2);spe+=env(R,.2)*fres(nv,.045)*1.5;
/* le ménisque de larme au bord de la paupière */
float men=exp(-pow(db/.045,2.));spe+=men*(env(normalize(R+vec3(0.,.5,0.)),1.)*.25+.02);
vec3 c=alb*(dif/PI+sh(N)/PI*1.2)*ombreP+spe*(.35+.65*ombreP)*step(-.06,min(dh,db));gl_FragColor=vec4(c,1.);}`;

  const BOIS_V = `varying vec3 vP,vN;varying vec2 vU;attribute vec3 aTan;void main(){vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*W;}`;
  const BOIS_F = `
varying vec3 vP,vN;varying vec2 vU;uniform sampler2D tB,tBN,tP;uniform float uGlisse;uniform vec3 uTeinte;uniform vec4 uPied[15];uniform int uNPied,uPas;
/* distance au pied de l'escargot (négative dessous) */
float pied(vec2 p){float d=99.;for(int i=0;i<14;i++){if(i+1>=uNPied)break;if((i+1)%uPas==0)continue;vec4 a=uPied[i],b=uPied[i+1];vec2 e=b.xy-a.xy,w=p-a.xy;float t=clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,length(w-e*t)-mix(a.z,b.z,t)+mix(a.w,b.w,t)*2.);}return d;}
BAVE
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);vec2 q=vec2((vP.x+uGlisse)/180.,vU.y/90.);vec3 a=texture2D(tB,q).rgb;a*=a;vec3 n=texture2D(tBN,q).rgb;vec3 T=vec3(1.,0.,0.),B=cross(N,T);vec2 m=n.xy*2.-1.;
vec3 sm=texture2D(tP,q*vec2(1.3,1.1)+.3).rgb;vec3 Nd=normalize(N+T*m.x*.5+B*m.y*.5),Nl=normalize(N+(T*m.x+B*m.y)*.16+vec3(sm.g-.5,0.,sm.b-.5)*.014);
/* poussière : dans les pores et en voile */
float po=smoothstep(.55,.9,sm.b)*.5+.35*(1.-n.b);a=a*uTeinte;float ro=.24+.22*sm.g+.3*(1.-n.b);vec3 P=vP;
float oc=ciel(vP,N,-1,-1);vec3 dif=vec3(0.),spe=vec3(0.),contre=vec3(0.);vec4 bv=vec4(0.);vec3 Nb=Nl;
#ifdef TRACE
bv=bave(vP,V,Nb);a*=mix(1.,.72,bv.x);a=mix(a,vec3(.30,.29,.27),bv.x*(.22+.30*gAge+.25*smoothstep(.5,.9,gBul)));ro=mix(ro,bv.y,bv.x);Nl=normalize(mix(Nl,Nb,bv.x));po*=1.-bv.x;
#endif
a=mix(a,vec3(.16,.135,.11),po*.10);
for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 L=d/dl;vec3 E=uLC[i]*(1e4/(dl*dl));float om=i==0?ombre0(vP,N,L):1.;
for(int k=0;k<10;k++){if(k>=uNOc)break;if(i==0&&uOc[k].w>9.)continue;om*=mix(1.,omSph(vP,L,dl,uOc[k],uLR[i]*1.3)*smoothstep(.9,1.02,length(uOc[k].xyz-vP)/uOc[k].w),.92);}
dif+=E*sat(dot(Nd,L))*om;spe+=E*om*(speculaire(Nl,V,L,ro,.042,uLR[i]/dl)+bv.z*speculaire(Nb,V,L,bv.y*.6,.05,uLR[i]/dl));
float cj=smoothstep(.1,.8,-dot(normalize(V.xz),normalize(L.xz)));contre+=E*om*cj*(speculaire(Nl,V,L,.42,.06,uLR[i]/dl));}
float pd=pied(vP.xz)+max(0.,-vP.y)*1.5;float ctc=smoothstep(-1.5,5.,pd);dif*=mix(.25,1.,smoothstep(-.5,7.,pd));spe*=mix(.02,1.,ctc);oc*=mix(.3,1.,smoothstep(-.5,9.,pd));
vec3 R=reflect(-V,Nl);float nv=sat(dot(Nl,V));float f=fres(nv,.042)*mix(.1,1.,ctc);
float rc=1.;for(int k=0;k<10;k++){if(k>=uNOc)break;rc*=mix(1.,omSph(vP+N*.5,R,1e4,uOc[k],0.)*.0+smoothstep(uOc[k].w*.8,uOc[k].w*1.25,length(cross(uOc[k].xyz-vP,R))+step(dot(uOc[k].xyz-vP,R),0.)*99.),.85);}
spe+=env(R,1.+ro*5.)*f*rc*mix(.9,1.5,bv.x);
#ifdef TRACE
spe+=baveIris(V,Nb,nv)*bv.w*contre*1.2;
#endif
vec3 c=a*(dif/PI+sh(Nd)*oc/PI)+spe;gl_FragColor=vec4(c,1.);}`;

  /* ——— la scène d'un objectif ——— */
  const lumieres = (T) => ({ tEnv: { value: null }, uSH: { value: Array.from({ length: 9 }, () => new T.Vector3()) }, uCam: { value: new T.Vector3() }, uEnvK: { value: 1 }, uLP: { value: [0, 1, 2].map(() => new T.Vector3()) }, uLC: { value: [0, 1, 2].map(() => new T.Vector3()) }, uLR: { value: [4, 4, 4] }, uOc: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uNOc: { value: 0 }, tOmbre: { value: null }, uOmbreM: { value: new T.Matrix4() }, uOmbreK: { value: .004 } });
  K.lumieres = lumieres; K.COMMUN = COMMUN;

  const SC = 24;
  /* l'environnement : image codée (racine, échelle 24) → demi-flottants, et ses harmoniques */
  K.environnement = (T, im, L, tourne = 0) => {
    const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data, o = new Uint16Array(w * h * 4), demi = T.DataUtils.toHalfFloat, s = Array.from({ length: 9 }, () => [0, 0, 0]); let tp = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = (j * w + i) * 4, b = ((h - 1 - j) * w + i) * 4, v = [0, 1, 2].map((k) => (d[a + k] / 255) ** 2 * SC); for (let k = 0; k < 3; k++) o[b + k] = demi(v[k]); o[b + 3] = demi(1);
      const el = (.5 - (j + .5) / h) * Math.PI, az = ((i + .5) / w - .5) * 2 * Math.PI, ce = Math.cos(el), X = Math.cos(az) * ce, Y = Math.sin(el), Z = Math.sin(az) * ce, p = ce; tp += p;
      const f = [.282095, .488603 * Y, .488603 * Z, .488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - Y * Y)];
      for (let n = 0; n < 9; n++) for (let k = 0; k < 3; k++) s[n][k] += f[n] * v[k] * p;
    }
    const t = new T.DataTexture(o, w, h, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    L.tEnv.value = t; s.forEach((v, n) => L.uSH.value[n].set(...v.map((q) => q * 4 * Math.PI / tp))); return t;
  };
  const carte = (T, im, srgb, rep = T.RepeatWrapping) => { const t = new T.Texture(im); t.wrapS = t.wrapT = rep; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  K.carte = carte;

  const couleur = (T, h) => { const c = new T.Color(h); return new T.Vector3(c.r, c.g, c.b); };
  K.couleur = couleur;
  /* chaque matière a son double pour l'ombre : mêmes déformations, aucun calcul de couleur */
  const mat = (T, v, f, u, L, def = {}) => { const m = new T.ShaderMaterial({ vertexShader: 'precision highp float;\n#define PI 3.14159265\n' + v, fragmentShader: COMMUN + f, uniforms: Object.assign(u, L), defines: def, side: T.DoubleSide }); m.userData.ombre = new T.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', uniforms: m.uniforms, defines: def, side: T.DoubleSide, colorWrite: false }); m.addEventListener('dispose', () => m.userData.ombre.dispose()); return m; };
  K.matiere = mat;
  K.chair = (T, L, C, peau, sorte, plus = {}) => mat(T, CHAIR_V, CHAIR_F, Object.assign({ tN: { value: C.peauN }, tP: { value: C.peauP }, uTemps: { value: 0 }, uOnde: { value: 1 }, uRelief: { value: .55 }, uForce: { value: peau.force || 1 }, uMouille: { value: peau.mouille || .85 }, uTransp: { value: peau.transp == null ? .7 : peau.transp }, uVie: { value: new T.Vector4(0, .03, .55, .2) }, uMiens: { value: 0 }, uCorps: { value: 4 }, uYl: { value: new T.Vector4(0, 1, 0, 0) }, uBouche: { value: new T.Vector4(.25, 0, 0, 1) }, uTi: { value: new T.Vector4() } }, Object.fromEntries(['uPave', 'uSillon', 'uDos', 'uSous', 'uBout', 'uFrange'].map((k) => [k, { value: couleur(T, peau[k]) }])), plus), L, { [sorte]: 1 });
  K.coquille = (T, L, C, robe, levre, vernis) => mat(T, COQ_V, COQ_F, { tA: { value: robe }, tCN: { value: C.coqN }, uLevre: { value: couleur(T, levre) }, uVernis: { value: vernis }, uMoi: { value: new T.Vector4(0, 0, 0, -1) }, uYl: { value: new T.Vector4(0, 1, 0, 0) } }, L);
  K.oeil = (T, L, C, o, plus) => mat(T, OEIL_V, OEIL_F, Object.assign({ tP: { value: C.peauP }, tN: { value: C.peauN }, uPup: { value: .5 }, uNoir: { value: o.noir || 0 }, uIris: { value: couleur(T, o.iris) }, uIris2: { value: couleur(T, o.iris2) }, uBlanc: { value: couleur(T, o.blanc) }, uMR: { value: new T.Matrix3() } }, plus), L);
  K.bois = (T, L, C, bave) => mat(T, BOIS_V, BOIS_F.replace('BAVE', bave ? bave.glsl : ''), Object.assign({ tB: { value: C.bois }, tBN: { value: C.boisN }, tP: { value: C.peauP }, uGlisse: { value: 0 }, uTeinte: { value: new T.Vector3(.62, .78, .86) }, uPied: { value: Array.from({ length: 15 }, () => new T.Vector4()) }, uNPied: { value: 0 }, uPas: { value: 6 } }, bave ? bave.uniforms : {}), L, bave ? { TRACE: 1 } : {});

  /* ——— l'objectif : rendu en lumière réelle, flou de profondeur, halo, développement ——— */
  K.objectif = (T, rendu, L) => {
    const pv = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), cam = new T.Camera(); sc.add(quad); quad.frustumCulled = false;
    const U = { tC: { value: null }, tD: { value: null }, tF: { value: null }, tL: { value: null }, uPx: { value: new T.Vector2() }, uNF: { value: new T.Vector2() }, uZ: { value: 300 }, uOuv: { value: 30 }, uMax: { value: 11 }, uSeuil: { value: .55 }, uNb: { value: 44 }, uExpo: { value: 1 }, uT: { value: 0 }, uBal: { value: new T.Vector3(.86, 1, 1.28) } };
    const COC = 'uniform sampler2D tD;uniform vec2 uNF;uniform float uZ,uOuv,uMax;float prof(vec2 q){float d=texture2D(tD,q).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}float coc(float z){return z>uNF.y*.45?uMax:clamp(uOuv*(z-uZ)/z,-uMax,uMax);}';
    const S = (f) => new T.ShaderMaterial({ vertexShader: pv, fragmentShader: 'precision highp float;varying vec2 v;' + f, uniforms: U, depthTest: false, depthWrite: false });
    const moitie = S(COC + 'uniform sampler2D tC;uniform vec2 uPx;void main(){vec3 c=vec3(0.);float w=0.;float c0=coc(prof(v));for(int i=0;i<4;i++){vec2 o=(vec2(mod(float(i),2.),floor(float(i)/2.))-.5)*uPx;vec2 q=v+o;float ci=coc(prof(q));vec3 a=min(texture2D(tC,q).rgb,vec3(mix(7.,2.2,smoothstep(2.5,8.,abs(c0)))));float k=exp(-abs(ci-c0)*.9)/(1.+max(a.r,max(a.g,a.b))*.25);c+=a*k;w+=k;}gl_FragColor=vec4(c/w,c0);}');
    const flou = S('uniform sampler2D tC;uniform vec2 uPx;uniform float uMax;uniform int uNb;void main(){vec4 a=texture2D(tC,v);vec3 s=a.rgb*.03;float w=.03;float cf=abs(a.a);float av=0.;float ja=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.2832;for(int i=1;i<44;i++){if(i>=uNb)break;float f=float(i)/float(uNb),t=float(i)*2.39996+ja*0.;vec2 d=vec2(cos(t),sin(t))*f*uMax;vec4 b=texture2D(tC,v+d*uPx);float r=f*uMax;float cb=b.a>a.a?min(abs(b.a),cf):max(0.,min(abs(b.a),abs(b.a)*1.4-1.));float k=smoothstep(r-1.,r+1.,cb)*f/(1.+.22*max(b.r,max(b.g,b.b)));s+=b.rgb*k;w+=k;if(b.a<-.6)av+=smoothstep(r-1.,r+1.,-b.a)*f*uMax*uMax/(b.a*b.a);}gl_FragColor=vec4(s/w,min(1.,av/(.49*float(uNb)))*1.8);}');
    const halo = S('uniform sampler2D tC;uniform vec2 uPx;uniform float uMax,uSeuil;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<32;i++){float f=sqrt((float(i)+.5)/32.),t=float(i)*2.39996;vec2 d=vec2(cos(t),sin(t))*f*uMax;float k=exp(-f*f*2.);s+=max(vec3(0.),min(texture2D(tC,v+d*uPx).rgb,vec3(7.))-uSeuil)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}');
    const fin = S(COC + `uniform sampler2D tC,tF,tL;uniform vec2 uPx;uniform float uExpo,uT;uniform vec3 uBal;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 dev(vec3 x){x=max(vec3(0.),x);float l=dot(x,vec3(.3,.59,.11));x=mix(x,vec3(l),.06+.25*smoothstep(1.,7.,l));vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;return pow(clamp(a/b,0.,1.),vec3(1./2.2));}
void main(){vec3 n=texture2D(tC,v).rgb;vec4 f=vec4(0.);for(int i=0;i<4;i++)f+=.25*texture2D(tF,v+(vec2(mod(float(i),2.),floor(float(i)/2.))*2.-1.)*uPx*1.1);float c=max(abs(coc(prof(v))),f.a);vec3 a=mix(n,f.rgb,smoothstep(.9,2.5,c));a+=texture2D(tL,v).rgb*.16;
vec2 e=v-.5;a*=1.-dot(e,e)*.85;a=dev(a*uExpo*1.35*uBal);a+=(h1(gl_FragCoord.xy+fract(uT)*61.)-.5)*.022;gl_FragColor=vec4(a,1.);}`);
    let A = null, B, C, H, H2;
    const cible = (w, h, o) => new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }, o));
    const o = { U, quad: fin, msaa: 4,
      tailler(w, h) { o.oter(); A = cible(w, h, { depthBuffer: true, samples: o.msaa }); A.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); const a = w >> 1, b = h >> 1; B = cible(a, b, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); C = cible(a, b); H = cible(a >> 2, b >> 2); H2 = cible(a >> 2, b >> 2); o.w = w; o.h = h; },
      passe(m, vers) { quad.material = m; rendu.setRenderTarget(vers); rendu.render(sc, cam); },
      rendre(scene, c, vers = null) {
        L.uCam.value.setFromMatrixPosition(c.matrixWorld); U.uNF.value.set(c.near, c.far); rendu.setRenderTarget(A); rendu.setClearColor(0, 1); rendu.clear(); rendu.render(scene, c);
        U.tC.value = A.texture; U.tD.value = A.depthTexture; U.uPx.value.set(1 / o.w, 1 / o.h); o.passe(moitie, B); U.tC.value = B.texture; U.uPx.value.set(2 / o.w, 2 / o.h); o.passe(flou, C); const m = U.uMax.value; U.tC.value = C.texture; U.uMax.value = 9; U.uSeuil.value = .55; o.passe(halo, H2); U.tC.value = H2.texture; U.uPx.value.set(8 / o.w, 8 / o.h); U.uMax.value = 5; U.uSeuil.value = 0; o.passe(halo, H); U.uMax.value = m;
        U.tC.value = A.texture; U.tF.value = C.texture; U.tL.value = H.texture; U.uPx.value.set(1 / o.w, 1 / o.h); rendu.setRenderTarget(vers); },
      oter() { for (const x of [A, B, C, H, H2]) if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } A = B = C = H = null; } };
    return o;
  };
  /* l'ombre portée de la bougie principale */
  K.ombre = (T, rendu, L, n = 1024) => {
    const R = new T.WebGLRenderTarget(n, n, { depthBuffer: true }); R.depthTexture = new T.DepthTexture(n, n, T.UnsignedIntType); R.depthTexture.minFilter = R.depthTexture.magFilter = T.NearestFilter; const c = new T.PerspectiveCamera(30, 1, 50, 900), v = new T.Vector3(); L.tOmbre.value = R.depthTexture;
    return { rendre(scene, centre, ray, cacher) { const p = L.uLP.value[0], d = p.distanceTo(centre); c.position.copy(p); c.fov = 2 * Math.atan(ray / d) * 57.3; c.near = Math.max(10, d - ray * 1.6); c.far = d + ray * 1.6; c.updateProjectionMatrix(); c.lookAt(centre); c.updateMatrixWorld(); const vu = cacher.map((o) => o.visible); cacher.forEach((o) => { o.visible = false; }); const t = L.tOmbre.value; L.tOmbre.value = null; const ch = []; scene.traverseVisible((m) => { if (m.isMesh && m.material.userData.ombre) { ch.push([m, m.material]); m.material = m.material.userData.ombre; } }); rendu.setRenderTarget(R); rendu.clear(); rendu.render(scene, c); ch.forEach(([m, a]) => { m.material = a; }); rendu.setRenderTarget(null); L.tOmbre.value = t; cacher.forEach((o, i) => { o.visible = vu[i]; }); L.uOmbreM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); L.uOmbreK.value = L.uLR.value[0] * .35 / ray / 2; }, oter() { R.depthTexture.dispose(); R.dispose(); } };
  };
  /* le fond déjà flou, peint sur une grande boule */
  K.fond = (T, t) => { const m = new T.Mesh(new T.SphereGeometry(3800, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: t }, k: { value: 1 }, az: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz,1.);}', fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float k,az;void main(){vec3 q=normalize(d);vec3 c=textureLod(t,vec2(fract(.5+(atan(q.z,q.x)+az)/6.2831853),.5+asin(q.y)/3.14159265),0.).rgb;gl_FragColor=vec4(c*c*5.*k,1.);}` })); m.renderOrder = -5; m.frustumCulled = false; return m; };
})(typeof window !== 'undefined' ? window : globalThis);
