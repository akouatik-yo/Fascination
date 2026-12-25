/* Voyages — briques/blob · le dessin de la gélatine, WebGL2 nu, en espace écran.
 * Chaque grain (ou fil entre deux grains) est un disque bombé ; les bombés sont fondus par un maximum lissé
 * (somme d'exponentielles) : une seule peau continue, devant et derrière, sans bille ni maillage.
 * Même chose vue depuis la lumière : profondeur traversée, ombre rosée et caustiques vraies (rayons réfractés projetés).
 * r = BL.gelRendu(gl, {qualite}) ; r.recevoir(etat) ; r.dessiner({camera, fond, profondeur, lumieres, couleur, …}) */
(function (G) {
  "use strict";
  const BL = G.BL = G.BL || {};
  /* absorption par cm (R, V, B), part de lumière diffusée, teinte des bords */
  BL.GELS = {
    framboise: { nom: "Framboise", sigma: [0.105, 1.85, 0.72], lait: [0.060, 0.007, 0.030], pastille: "#e5206a" },
    citron: { nom: "Citron", sigma: [0.045, 0.23, 2.40], lait: [0.050, 0.036, 0.004], pastille: "#f2c21b" },
    serieZ: { nom: "Vert de série Z", sigma: [1.35, 0.085, 0.95], lait: [0.008, 0.052, 0.014], pastille: "#35d15a" },
    cola: { nom: "Cola", sigma: [0.42, 1.10, 2.30], lait: [0.030, 0.012, 0.004], pastille: "#7a3412" },
    myrtille: { nom: "Myrtille", sigma: [0.85, 1.35, 0.17], lait: [0.014, 0.008, 0.052], pastille: "#4a3fc4" },
  };
  const TETE = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n";
  const V_PLEIN = TETE + "out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}";
  /* un grain ou un fil : quad face à l'œil, autour d'un segment A-B en espace caméra */
  const V_GRAIN = TETE + `
uniform sampler2D uA,uB;uniform float uMix,uE,uGros,uFil,uPersp;uniform mat4 uV,uP;uniform vec2 uTexel;
layout(location=0) in uvec2 ab;out vec2 q;flat out vec3 A,B;flat out vec2 rr;flat out float vol,force;
vec4 lire(uint i){ivec2 t=ivec2(int(i)&127,int(i)>>7);return mix(texelFetch(uA,t,0),texelFetch(uB,t,0),uMix);}
void main(){vec4 a=lire(ab.x),b=lire(ab.y);A=(uV*vec4(a.xyz,1.)).xyz;B=(uV*vec4(b.xyz,1.)).xyz;
 force=1.;bool fil=ab.x!=ab.y;float L=distance(a.xyz,b.xyz),R;
 if(fil){float r=uE*.60*sqrt(clamp(uE/max(L,.01),.06,1.));rr=r*mix(vec2(1.),vec2(1.75),smoothstep(vec2(3.),vec2(9.),vec2(a.w,b.w)));vol=0.;force=2.6;if(uFil<.5)rr*=0.;}
 else{float r=uE*mix(.82,1.62,smoothstep(1.,8.,a.w));rr=vec2(r);vol=uE*uE*uE*3./(3.1416*r*r);force=mix(2.6,1.,smoothstep(1.,8.,a.w));}
 vec2 g=vec2(uGros*uTexel*(uPersp>.5?-min(A.z,B.z):1.));R=max(rr.x,rr.y)+g.x;
 vec2 c=vec2(float((gl_VertexID&1)*2-1),float((gl_VertexID>>1)*2-1));
 vec2 d=B.xy-A.xy;float l=length(d);vec2 u=l>1e-4?d/l:vec2(1.,0.);vec3 m=c.x<0.?A:B;
 m.xy+=R*(u*c.x+vec2(-u.y,u.x)*c.y);q=m.xy;gl_Position=uP*vec4(m.xy,m.z,1.);if(R<=g.x+1e-5)gl_Position=vec4(2.,2.,2.,1.);}`;
  const F_GRAIN = `in vec2 q;flat in vec3 A,B;flat in vec2 rr;flat in float vol,force;
void prof(float gros,out float r2,out float zc,out float h){vec2 d=B.xy-A.xy;float t=clamp(dot(q-A.xy,d)/max(dot(d,d),1e-8),0.,1.);vec2 c=mix(A.xy,B.xy,t);
 /* le fil s'amincit en son milieu */ float R=mix(rr.x,rr.y,t)*(vol>0.?1.:1.-.34*sin(3.1416*t))+gros;r2=dot(q-c,q-c)/(R*R);zc=-mix(A.z,B.z,t);h=R*sqrt(max(0.,1.-r2));}`;
  const F_MAX = TETE + F_GRAIN + "uniform float uG;out vec2 o;void main(){float r,z,h;prof(uG*1.,r,z,h);if(r>=1.)discard;o=vec2(-(z-h),z+h);}";
  const F_SOMME = TETE + F_GRAIN + `uniform sampler2D uZ;uniform float uK,uRap;out vec4 o;void main(){float r,z,h;prof(0.,r,z,h);if(r>=1.)discard;
 vec2 m=texelFetch(uZ,ivec2(gl_FragCoord.xy*uRap),0).xy;float w=(1.-r)*(1.-r);
 vec2 s=exp(clamp(uK*(vec2(-(z-h),z+h)-m),-24.,1.)+8.5);o=vec4(w*s,w*force,vol*w);}`;
  const F_RESOUDRE = TETE + `in vec2 v;uniform sampler2D uS,uZ;uniform float uK,uRap,uC0;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(uS,p,0);
 if(s.z<.02){o=vec4(0.);return;}vec2 m=texelFetch(uZ,ivec2(gl_FragCoord.xy*uRap),0).xy+(log(max(s.xy,vec2(1e-7)))-8.5)/uK;
 float a=-m.x,b=max(m.y,-m.x+.01),c=(a+b)*.5,k=1.-clamp((s.z-uC0*.8)/2.1,0.,1.);k=sqrt(max(0.,1.-k*k));o=vec4(c-(c-a)*k,c+(b-c)*k,min(s.z,1.9*uC0),s.w);}`;
  /* flou qui respecte les sauts de profondeur, plus large dans la masse que sur les fils */
  const F_FLOU = TETE + `in vec2 v;uniform sampler2D uS;uniform vec2 uD;uniform ivec4 uR;uniform float uE,uPx,uPersp,uF,uLa;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),mn=uR.xy,mx=uR.zw;vec4 c=texelFetch(uS,p,0);
 bool vide=c.z<.05;float px=uPx/(uPersp>.5?max(c.x,1.):1.);ivec2 g=ivec2(max(2.,px*uLa));float ep=max(c.w,max(max(texelFetch(uS,clamp(p+ivec2(g.x,0),mn,mx),0).w,texelFetch(uS,clamp(p-ivec2(g.x,0),mn,mx),0).w),max(texelFetch(uS,clamp(p+ivec2(0,g.y),mn,mx),0).w,texelFetch(uS,clamp(p-ivec2(0,g.y),mn,mx),0).w)));
 /* le contour est lissé avec le reste : pas de petites dents, un grain par dent */float sg=max(vide?1.5:.7,uF*clamp(px*1.25*smoothstep(.3,3.4,ep/uE),.7,15.));vec4 s=vec4(c.xy,1.,1.);if(vide)s=vec4(0.);float pas=max(1.,sg*.42);float Z=c.z,ZW=1.;
 vec2 S=s.xy;float W=vide?0.:1.;for(int i=1;i<=6;i++){float w=exp(-.5*pow(float(i)*pas/sg,2.));for(int k=-1;k<=1;k+=2){vec4 t=texelFetch(uS,clamp(p+ivec2(uD*float(k*i)*pas+.5*sign(uD)*float(k)),mn,mx),0);Z+=t.z*w;ZW+=w;if(t.z<.05)continue;
 float d=vide?0.:abs(t.x-c.x)/(uE*1.4);float ww=w*exp(-min(d*d,20.))*min(1.,t.z*2.);S+=t.xy*ww;W+=ww;}}
 o=W>0.?vec4(S/W,Z/ZW,c.w):vec4(0.);}`;
  const F_NORMALE = TETE + `in vec2 v;uniform sampler2D uS;uniform mat4 uPI;uniform ivec4 uR;uniform float uE,uRef,uPersp;layout(location=0) out vec4 o;layout(location=1) out vec4 N;
vec3 ray(vec2 u){vec4 h=uPI*vec4(u*2.-1.,uPersp>.5?-1.:0.,1.);vec3 p=h.xyz/h.w;return p;}
vec3 pt(vec2 u,float w){vec3 p=ray(u);return uPersp>.5?p/-p.z*w:vec3(p.xy,-w);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uS,0)-1;vec2 t=1./vec2(m+1);vec4 c=texelFetch(uS,p,0);if(c.x<.01){o=vec4(0.);N=vec4(0.);return;}
 t*=2.;vec4 a=texelFetch(uS,clamp(p-ivec2(2,0),uR.xy,uR.zw),0),b=texelFetch(uS,clamp(p+ivec2(2,0),uR.xy,uR.zw),0),e=texelFetch(uS,clamp(p-ivec2(0,2),uR.xy,uR.zw),0),f=texelFetch(uS,clamp(p+ivec2(0,2),uR.xy,uR.zw),0);vec3 n[2];
 for(int k=0;k<2;k++){float w0=c[k],s=1.3*uE;vec3 P=pt(v,w0),x1=pt(v+vec2(t.x,0.),b[k])-P,x0=P-pt(v-vec2(t.x,0.),a[k]),y1=pt(v+vec2(0.,t.y),f[k])-P,y0=P-pt(v-vec2(0.,t.y),e[k]);
  bool X1=b.x<.01||abs(b[k]-w0)>s,X0=a.x<.01||abs(a[k]-w0)>s,Y1=f.x<.01||abs(f[k]-w0)>s,Y0=e.x<.01||abs(e[k]-w0)>s;
  vec3 X=X1&&!X0?x0:X0&&!X1?x1:X1&&X0?vec3(1.,0.,0.):(x0+x1)*.5,Y=Y1&&!Y0?y0:Y0&&!Y1?y1:Y0&&Y1?vec3(0.,1.,0.):(y0+y1)*.5;n[k]=normalize(cross(X,Y));}
 o=vec4(c.xy-uRef,c.zw);N=vec4(n[0].xy,n[1].xy);}`;
  const COMMUN = `uniform vec3 uSig;uniform mat4 uLV;uniform vec3 uLB;/* demi-largeur, demi-hauteur, - */uniform vec3 uLum,uLC;
vec3 versLum(vec3 p){vec3 l=(uLV*vec4(p,1.)).xyz;return vec3(l.xy/uLB.xy*.5+.5,-l.z);}`;
  /* caustique : chaque texel de la carte de lumière est un rayon, réfracté par la peau, posé sur la table */
  const V_RAYON = TETE + `uniform sampler2D uL,uNo;uniform int uN;uniform float uSol,uC0,uLRef;` + COMMUN + `uniform mat4 uLI;out vec3 vC;
vec4 l(vec2 u){return textureLod(uL,u,0.);}
void main(){ivec2 c=ivec2(gl_VertexID%uN,gl_VertexID/uN);vec2 u=(vec2(c)+.5)/float(uN);vec4 s=l(u);vec2 g=u;vC=vec3(1.);
 if(s.z>uC0){vec2 q=textureLod(uNo,u,0.).xy;q*=.92;vec3 n=vec3(q,sqrt(max(.05,1.-dot(q,q))));vec3 r=refract(vec3(0.,0.,-1.),n,.74);
 vec3 P=vec3((u*2.-1.)*uLB.xy,-s.x-uLRef),W=(uLI*vec4(P,1.)).xyz,D=mat3(uLI)*r;float t=max(0.,(W.y-uSol)/max(.15,-D.y));vec3 H=W+D*t;g=versLum(H).xy;
 float ep=min(s.w,s.y-s.x);float F=pow(1.-clamp(n.z,0.,1.),4.);vC=exp(-uSig*ep*.30)*(1.-.8*F)*.97;}
 gl_Position=vec4(g*2.-1.,0.,1.);gl_PointSize=3.;}`;
  const F_RAYON = TETE + "in vec3 vC;out vec4 o;void main(){vec2 p=abs(gl_FragCoord.xy-gl_FragCoord.xy+gl_PointCoord*3.-1.5);vec2 w=max(vec2(0.),1.-p*.6667);o=vec4(vC*w.x*w.y*.36,1.);}";
  const F_ADOUCIR = TETE + `in vec2 v;uniform sampler2D uS,uL;uniform vec2 uD;out vec4 o;void main(){vec3 s=vec3(0.);float W=0.;float r=1.;for(int i=-4;i<=4;i++){float w=exp(-float(i*i)*.12);s+=texture(uS,v+uD*float(i)*r).rgb*w;W+=w;}o=vec4(s/W,1.);}`;
  /* le décor, éclairé à travers la gelée */
  const F_FOND = TETE + `in vec2 v;uniform sampler2D uF,uPr,uL,uCa;uniform mat4 uPI,uVI;uniform float uC0,uPart,uLRef;uniform vec4 uReg;out vec4 o;` + COMMUN + `
void main(){vec3 c=texture(uF,v).rgb;float d=texture(uPr,v).r;vec4 h=uPI*vec4(v*2.-1.,d*2.-1.,1.);vec3 P=(uVI*vec4(h.xyz/h.w,1.)).xyz,l=versLum(P);
 vec2 b=smoothstep(vec2(0.),vec2(.06),l.xy)*smoothstep(vec2(0.),vec2(.06),1.-l.xy);float dedans=b.x*b.y;
 if(dedans>0.&&d<1.){vec4 s=texture(uL,l.xy);vec3 k=texture(uCa,l.xy).rgb;float dev=s.z>uC0?smoothstep(-.1,.35,l.z-s.x-uLRef):1.;
 float ao=clamp(textureLod(uL,l.xy,0.).w*.09,0.,.35);float om=1.-dot(k,vec3(.4,.3,.3));vec3 f=mix(vec3(1.),k,uPart)-ao*(1.-k)*.5;f*=mix(vec3(1.),vec3(1.)/(1.+uSig*.55),clamp(om,0.,1.));vec2 g=smoothstep(vec2(0.),vec2(18.),min(gl_FragCoord.xy-uReg.xy,uReg.zw-gl_FragCoord.xy));c*=mix(vec3(1.),max(f,0.),dev*dedans*g.x*g.y);}o=vec4(c,1.);}`;
  const F_MIP = TETE + "in vec2 v;uniform sampler2D uS;uniform vec2 uT;out vec4 o;void main(){o=vec4(texture(uS,gl_FragCoord.xy*uT).rgb,1.);}";
  /* la mise en ton : 1 = pellicule douce (la table) ; 2 = couleurs peintes telles quelles (le bourg), la gelée seule s'arrondit dans les clairs */
  const TON = `uniform float uExpo,uTon;vec3 ton(vec3 x){x*=uExpo;x=max(x,vec3(0.));/* pellicule douce : garde la couleur dans les clairs */float m=max(max(x.r,x.g),x.b)+1e-5;vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);float k=(m*(2.51*m+.03))/(m*(2.43*m+.59)+.14);vec3 b=x/m*k;b=mix(b,vec3(k),smoothstep(.75,1.,k)*.45);vec3 c=mix(a,b,.55);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 cadre(vec3 c,vec2 v){vec2 p=v-.5;c*=1.-.32*dot(p,p)*1.6;return c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;}
vec3 srvb(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
vec3 peint(vec3 x){x=max(x,vec3(0.));float m=max(max(x.r,x.g),x.b)+1e-5,k=m<.62?m:.62+.38*(1.-exp(-(m-.62)/.38));vec3 b=x/m*k;return srvb(mix(b,vec3(k),smoothstep(.8,1.,k)*.4));}`;
  /* hors de la bête : la scène telle quelle. uLis : 1 = lisser toutes les arêtes, 2 = seulement celles des choses qui bougent (marquées dans l'alpha) */
  const F_TON = TETE + `in vec2 v;uniform sampler2D uF;uniform float uLis;out vec4 o;` + TON + `
float lu(vec3 c){return sqrt(dot(min(c,vec3(1.)),vec3(.3,.59,.11)));}
void main(){vec2 t=1./vec2(textureSize(uF,0));vec4 c4=textureLod(uF,v,0.);vec3 c=c4.rgb;bool f=uLis>.5;if(uLis>1.5){float a=textureLod(uF,v+t*.5,0.).a+textureLod(uF,v-t*.5,0.).a;f=a>.02&&a<1.98;}
 if(f){float m=lu(c),a=lu(textureLod(uF,v+vec2(-t.x,-t.y),0.).rgb),b=lu(textureLod(uF,v+vec2(t.x,-t.y),0.).rgb),d=lu(textureLod(uF,v+vec2(-t.x,t.y),0.).rgb),e=lu(textureLod(uF,v+t,0.).rgb);float mi=min(m,min(min(a,b),min(d,e))),ma=max(m,max(max(a,b),max(d,e)));
  if(ma-mi>max(.035,ma*.10)){vec2 q=vec2(-((a+b)-(d+e)),(a+d)-(b+e));float r=1./(min(abs(q.x),abs(q.y))+max((a+b+d+e)*.03,.008));q=clamp(q*r,-6.,6.)*t;vec3 A=.5*(textureLod(uF,v+q*(-1./6.),0.).rgb+textureLod(uF,v+q*(1./6.),0.).rgb),B=A*.5+.25*(textureLod(uF,v-q*.5,0.).rgb+textureLod(uF,v+q*.5,0.).rgb);float l=lu(B);c=l<mi||l>ma?A:B;}}
 o=vec4(uTon>1.5?srvb(c):uTon>.5?cadre(ton(c),v):c,1.);}`;
  /* environnement : grandes boîtes à lumière chaudes, contre-jour turquoise, pénombre brune (l'atelier de la boutique) */
  const ENV = `float boite(vec3 r,vec3 n,vec3 u,vec2 t,float f){float k=dot(r,n);if(k<=.02)return 0.;vec3 w=cross(n,u);vec2 p=vec2(dot(r,u),dot(r,w))/k;vec2 d=smoothstep(t+f,t-f,abs(p));return d.x*d.y;}
vec3 env(vec3 r,float f){float h=r.y*.5+.5;vec3 c=mix(vec3(.055,.030,.022),vec3(.20,.135,.10),h)*uAmb;
 vec3 n=normalize(vec3(-.40,.74,-.54)),u=normalize(cross(vec3(0.,1.,0.),n));vec2 q=vec2(dot(r,u),dot(r,cross(n,u)))/max(dot(r,n),.05);
 float w=boite(r,n,u,vec2(.50,.36),f);w*=1.-.9*(smoothstep(.035+f,.015,abs(q.x))+smoothstep(.035+f,.015,abs(q.y-.02))*(1.-smoothstep(.035+f,.015,abs(q.x))));c+=w*vec3(9.,8.1,6.9)*uFen;
 c+=boite(r,normalize(vec3(.93,.22,-.32)),vec3(0.,1.,0.),vec2(.62,.16),f*2.)*vec3(.25,1.5,1.7)*uFen;
 c+=boite(r,normalize(vec3(-.80,.30,.52)),vec3(0.,1.,0.),vec2(.30,.30),f*3.)*vec3(2.8,1.5,.75)*uFen;return c;}`;
  const F_FINAL = TETE + `in vec2 v;uniform sampler2D uF,uPr,uG,uN,uL,uCa;uniform mat4 uP,uPI,uVI;uniform float uDim,uRef,uLRef,uC0,uE,uIor,uTr,uAmb,uFen,uT,uVoir,uClair;uniform vec3 uLait;uniform vec4 uCach[4];uniform vec4 uCachF;uniform int uNb;uniform vec4 uLa[6];uniform vec3 uLaC[6];out vec4 o;` + COMMUN + TON + ENV + `
float lin(float d){vec4 h=uPI*vec4(0.,0.,d*2.-1.,1.);return -h.z/h.w;}
vec2 proj(vec3 p){vec4 h=uP*vec4(p,1.);vec2 u=clamp(h.xy/max(h.w,1e-3)*.5+.5,-.9,1.9);u=abs(u);return clamp(1.-abs(1.-u),.001,.999);}/* hors de l'image : on la replie */
vec3 ray(vec2 u){vec4 h=uPI*vec4(u*2.-1.,-1.,1.);vec3 p=h.xyz/h.w;return p/-p.z;}
vec3 dep(vec2 q){return vec3(q,sqrt(max(0.,1.-dot(q,q))));}
void main(){vec3 fond=textureLod(uF,v,0.).rgb;vec4 g=texture(uG,v);g.xy+=uRef;float ws=lin(texture(uPr,v).r);float aa=max(fwidth(g.z),1e-3);float al=smoothstep(uC0-aa*.8,uC0+aa*.8,g.z);
 vec4 nn=texture(uN,v),fn=fwidth(nn);vec2 fw=fn.xy;float saut=max(smoothstep(.40,1.1,fwidth(g.x)/uE),.8*smoothstep(.16,.45,fw.x+fw.y));/* un pli : la peau saute d'un bord à l'autre, rien à refléter là */vec3 c=fond;if(al>.003&&g.z>.1&&g.x<ws+.02){
 float zf=g.x,zb=max(g.y,g.x+.01);vec3 R0=ray(v),V=normalize(R0),P=R0*zf,n,nb;n=normalize(dep(nn.xy));nb=-normalize(dep(nn.zw));if(dot(n,V)>-.02)n=normalize(n-V*(dot(n,V)+.03));
 vec3 T=refract(V,n,1./uIor);float L=max(.02,min(g.w*1.15+.05,(zb-zf)));vec3 Pe=P+T*L;vec2 u=clamp(proj(Pe),.001,.999);float wd=lin(texture(uPr,u).r);
 vec3 tr,vu;if(wd<zf){u=v;wd=ws;}bool obj=wd<-Pe.z+.02;float libre=smoothstep(.03,.7,wd+Pe.z);
 if(obj){L=clamp((wd-zf)/max(-T.z,.3),0.,L);u=clamp(proj(P+T*L),.001,.999);float w2=lin(texture(uPr,u).r);if(w2<zf)u=v;}
 else{vec3 ni=nb;if(dot(ni,T)>0.)ni=-ni;vec3 T2=refract(T,ni,uIor);if(dot(T2,T2)<.1)T2=normalize(T+n*.0+vec3(0.,.001,0.));float ds=clamp(wd-(-Pe.z),0.,5.);u=clamp(proj(Pe+T2*ds/max(.35,-T2.z)),.001,.999);if(lin(texture(uPr,u).r)<zf)u=v;}
 /* là où la peau tord très vite le décor, on en lit une version floutée : pas de pixels qui grésillent */
 float tord=(length(fn.xy)*(L+max(0.,wd+Pe.z))*.4+length(fn.zw)*max(0.,min(5.,wd+Pe.z))*.6)*uP[1][1]*.5*float(textureSize(uF,0).y)/zf+saut*14.;
 vu=textureLod(uF,u,clamp(max(L*(obj?.16:.30),log2(1.+tord*1.4)),0.,6.)).rgb;float Lo=L+.42*(1.-exp(-L*2.5))*uDim;tr=exp(-uSig*Lo*uTr*(obj?uClair:1.));
 /* lumière diffusée : cinq pas le long du regard, chacun éclairé à travers ce que la lumière a déjà traversé */
 vec3 S=vec3(0.);float ds=L/5.,j=.5;for(int i=0;i<5;i++){float s=(float(i)+j)*ds;vec3 q=(uVI*vec4(P+T*s,1.)).xyz,l=versLum(q);vec4 k=texture(uL,l.xy);float dl=k.z>uC0?clamp(l.z-k.x-uLRef,0.,k.w*1.2+.1):0.;
  vec3 I=uLC*exp(-uSig*dl*uTr*.8)*(.55+.45*exp(-dl*.35));float bas=min(s,L-s);I+=uAmb*vec3(.50,.40,.36)*exp(-uSig*bas*uTr*.7);
  for(int m=0;m<uNb;m++){vec3 d=uLa[m].xyz-q;float r2=dot(d,d);I+=uLaC[m]*exp(-uSig*uTr*.35*min(L,2.))/(1.+r2/(uLa[m].w*uLa[m].w));}
  S+=I*exp(-uSig*s*uTr);}
 S*=uLait*uTr*ds;
 vec3 nw=mat3(uVI)*n,Rw=reflect(mat3(uVI)*V,nw);float co=clamp(-dot(V,n),0.,1.),F=.028+.972*pow(1.-co,5.);F=min(F,.75);float bord=smoothstep(uC0,uC0+.9,g.z);F*=mix(.35,1.,bord)*(1.-.85*saut);vec3 re=min(env(Rw,.010+min(.35,1.6*(fw.x+fw.y))),vec3(7.));
 /* le reflet du dos, vu à travers la matière : la profondeur mouillée */
 vec3 ni=nb;if(dot(ni,T)>0.)ni=-ni;vec3 Ri=mat3(uVI)*reflect(T,ni);float Fi=.06+.6*pow(1.-clamp(-dot(T,ni),0.,1.),3.);vec3 ri=min(env(normalize(Ri+nw*.35),.10),vec3(4.))*libre*Fi*exp(-uSig*L*uTr*1.5);
 vec3 cg=vu*tr*(1.-F)+S+ri*.55*(1.-.8*saut)+re*F;c=uTon>1.5?mix(srvb(fond),peint(cg),al*uVoir):mix(fond,cg,al*uVoir);}else if(uTon>1.5){c=srvb(c);/* cachée par une maison : sa silhouette se devine au travers, comme un verre rose posé sur la façade */
  if(al>.003&&g.z>.1&&g.x>=ws+.02&&uCachF.x+uCachF.y+uCachF.z+uCachF.w>0.){vec3 P=ray(v)*g.x,W=(uVI*vec4(P,1.)).xyz;float k=0.;for(int i=0;i<4;i++){float d=distance(W,uCach[i].xyz)/max(uCach[i].w,.1);k=max(k,uCachF[i]*(1.-smoothstep(1.,1.35,d)));}
   if(k>0.){vec3 nw=mat3(uVI)*normalize(dep(nn.xy));float L=clamp(min(g.w*1.15,g.y-g.x),.3*uDim,2.2*uDim),h=.55+.45*nw.y;vec3 t=exp(-uSig*L*.62),q=fond*t*1.15+uLait*L*(uAmb*vec3(.62,.50,.46)+uLC*.42)*h;float r=smoothstep(uC0*.9,uC0*1.25,g.z);r=al*(1.-r);/* bord : un filet clair d'un point ou deux */
    c=mix(c,peint(q),al*k*.9);c+=r*k*vec3(.20,.13,.13);}}}
 if(uTon>1.5)c=c;else if(uTon>.5)c=cadre(ton(c),v);o=vec4(c,1.);}`;
  /* bulles prises dans la masse : anneau et éclat, éteints par ce qui les couvre */
  const V_BULLE = TETE + `layout(location=0) in vec4 b;uniform mat4 uV,uP;uniform float uE;out vec2 q;out float w;flat out float r;out vec2 v;void main(){vec2 c=vec2(float((gl_VertexID&1)*2-1),float((gl_VertexID>>1)*2-1));vec4 p=uV*vec4(b.xyz,1.);w=-p.z;r=b.w;p.xy+=c*b.w*1.15;q=c*1.15;gl_Position=b.w>0.?uP*p:vec4(2.,2.,2.,1.);v=gl_Position.xy/gl_Position.w*.5+.5;}`;
  const F_BULLE = TETE + `in vec2 q;in float w;flat in float r;in vec2 v;uniform sampler2D uG,uPr;uniform mat4 uPI;uniform float uC0,uTr,uTon,uRef;out vec4 o;` + COMMUN + `
void main(){float d=length(q),a=fwidth(d);if(d>1.)discard;vec4 g=texture(uG,v);g.xy+=uRef;vec4 h=uPI*vec4(0.,0.,texture(uPr,v).r*2.-1.,1.);if(g.z<uC0||w<g.x+.01||w>g.y||w>-h.z/h.w)discard;float pr=(w-g.x);vec3 t=exp(-uSig*pr*uTr);
 float an=smoothstep(.62,.93,d)*smoothstep(1.,.96-a,d),ec=smoothstep(.30+a,.18,length(q-vec2(-.36,.42))),bas=smoothstep(.45,.0,length(q-vec2(.25,-.5)))*.5;
 vec3 l=t*(an*.34+bas*.55+ec*2.6)*uLC*.55;o=vec4(l*(1.-smoothstep(0.,1.,0.)),an*.30);if(uTon>.5)o.rgb=pow(clamp(o.rgb*.8,0.,1.),vec3(.7));}`;

  const mat = { inv(m) { const a = m, o = new Float32Array(16), b = []; const s = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6]], c = [a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]];
    const d = 1 / (s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0]);
    b.push(a[5] * c[5] - a[6] * c[4] + a[7] * c[3], -a[1] * c[5] + a[2] * c[4] - a[3] * c[3], a[13] * s[5] - a[14] * s[4] + a[15] * s[3], -a[9] * s[5] + a[10] * s[4] - a[11] * s[3], -a[4] * c[5] + a[6] * c[2] - a[7] * c[1], a[0] * c[5] - a[2] * c[2] + a[3] * c[1], -a[12] * s[5] + a[14] * s[2] - a[15] * s[1], a[8] * s[5] - a[10] * s[2] + a[11] * s[1], a[4] * c[4] - a[5] * c[2] + a[7] * c[0], -a[0] * c[4] + a[1] * c[2] - a[3] * c[0], a[12] * s[4] - a[13] * s[2] + a[15] * s[0], -a[8] * s[4] + a[9] * s[2] - a[11] * s[0], -a[4] * c[3] + a[5] * c[1] - a[6] * c[0], a[0] * c[3] - a[1] * c[1] + a[2] * c[0], -a[12] * s[3] + a[13] * s[1] - a[14] * s[0], a[8] * s[3] - a[9] * s[1] + a[10] * s[0]);
    for (let i = 0; i < 16; i++) o[i] = b[i] * d; return o; } };

  BL.gelRendu = function (ctx, opt = {}) {
    const gl = ctx.getContext && !ctx.texImage2D ? ctx.getContext() : ctx; const flot = gl.getExtension("EXT_color_buffer_float"); if (!flot) gl.getExtension("EXT_color_buffer_half_float"); gl.getExtension("OES_texture_float_linear");
    const par = gl.getExtension("KHR_parallel_shader_compile");
    const Q = { division: 2, lumiere: 256, fils: true, ...(opt.reglages || {}) };
    /* économie : cadre = tout borner au rectangle de la bête ; leger = couleurs en 32 bits par point ; rythme = la vue de la lumière une image sur n. `sans` : passes coupées (banc de mesure) */
    const r = { qualite: opt.qualite === undefined ? 1 : opt.qualite, pret: false, mesures: {}, eco: { cadre: true, leger: true, rythme: 2 }, sans: {}, bilan: null };
    const progs = {}, sources = { max: [V_GRAIN, F_MAX], somme: [V_GRAIN, F_SOMME], resoudre: [V_PLEIN, F_RESOUDRE], flou: [V_PLEIN, F_FLOU], normale: [V_PLEIN, F_NORMALE], rayon: [V_RAYON, F_RAYON], adoucir: [V_PLEIN, F_ADOUCIR], fond: [V_PLEIN, F_FOND], final: [V_PLEIN, F_FINAL], ton: [V_PLEIN, F_TON], mip: [V_PLEIN, F_MIP], bulle: [V_BULLE, F_BULLE] };
    for (const k in sources) { const p = gl.createProgram(); [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => { const s = gl.createShader(t); gl.shaderSource(s, sources[k][i]); gl.compileShader(s); gl.attachShader(p, s); }); gl.linkProgram(p); progs[k] = { p, u: null }; }
    const preparer = () => { if (r.pret) return true; const l = Object.values(progs); if (par) for (const q of l) if (!gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)) return false;
      /* sans compilation parallèle, chaque question attend le pilote : un programme par appel, pas tous dans la même image */
      for (const k in progs) { const q = progs[k]; if (q.u) continue; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { const e = gl.getAttachedShaders(q.p).map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(q.p); throw new Error("nuanceur " + k + " : " + e); } q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = gl.getUniformLocation(q.p, a.name); } if (!par) break; } return (r.pret = Object.values(progs).every((q) => q.u)); };
    r.preparer = preparer;
    const cible = (l, h, fi, mips) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, fi, l, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, l, h }; };
    const oter = (c) => { if (c) { if (c.niveaux) c.niveaux.slice(1).forEach((f) => gl.deleteFramebuffer(f)); gl.deleteTexture(c.t); if (c.t2) gl.deleteTexture(c.t2); gl.deleteFramebuffer(c.f); } };
    const brut = (l, h) => { const c = cible(l, h, flot ? gl.RGBA32F : gl.RGBA16F); gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return c; };
    const double = (l, h) => { const a = cible(l, h, gl.RGBA16F), b = cible(l, h, gl.RGBA16F); gl.deleteFramebuffer(b.f); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b.t, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); a.t2 = b.t; return a; };
    const etats = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 128, 64); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; });
    const vPts = gl.createVertexArray(), bPts = gl.createBuffer(), vFil = gl.createVertexArray(), bFil = gl.createBuffer(), vBul = gl.createVertexArray(), bBul = gl.createBuffer(), vVide = gl.createVertexArray();
    { const a = new Uint32Array(8192 * 2); for (let i = 0; i < 8192; i++) a[2 * i] = a[2 * i + 1] = i; gl.bindVertexArray(vPts); gl.bindBuffer(gl.ARRAY_BUFFER, bPts); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 0, 0); gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(vFil); gl.bindBuffer(gl.ARRAY_BUFFER, bFil); gl.bufferData(gl.ARRAY_BUFFER, 4096 * 8, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 0, 0); gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(vBul); gl.bindBuffer(gl.ARRAY_BUFFER, bBul); gl.bufferData(gl.ARRAY_BUFFER, 96 * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null); }
    let n = 0, nf = 0, nb = 0, e = 0.42, dernier = 0, ecart = 1 / 60, courant = null, vus = 0; let tampon = new Float32Array(128 * 64 * 4), avant = new Float32Array(128 * 64 * 4), nAvant = 0; const mult = new Float32Array(96 * 4);
    /* au repos, rien ne frétille : chaque grain dessiné rejoint le grain calculé d'autant plus vite qu'il en est loin (un tremblement de moins de 0,3 mm s'éteint en 0,15 s,
       un geste ou un grand tremblement passe tel quel). Le calcul, lui, n'est pas touché : la gelée garde sa consistance. */
    const calme = new Float32Array(128 * 64 * 4); let nCalme = 0, tCalme = 0;
    const apaiser = (s, now) => { const P = s.points; if (!s.calme) { nCalme = 0; return P; } const t = s.temps !== undefined ? s.temps : now / 1000, dt = Math.min(0.1, Math.max(0.004, t - tCalme)); tCalme = t; const k0 = 1 - Math.exp(-dt / 0.16);
      for (let i = 0; i < P.length; i += 4) { if (i < nCalme) { const dx = P[i] - calme[i], dy = P[i + 1] - calme[i + 1], dz = P[i + 2] - calme[i + 2], u = Math.min(1, Math.max(0, (Math.sqrt(dx * dx + dy * dy + dz * dz) - 0.03) / 0.22)), k = k0 + (1 - k0) * u * u * (3 - 2 * u); calme[i] += dx * k; calme[i + 1] += dy * k; calme[i + 2] += dz * k; } else { calme[i] = P[i]; calme[i + 1] = P[i + 1]; calme[i + 2] = P[i + 2]; } calme[i + 3] = P[i + 3]; }
      nCalme = P.length; return calme.subarray(0, P.length); };
    r.recevoir = (s, now = performance.now()) => { etats.reverse(); [tampon, avant] = [avant, tampon]; nAvant = vus ? n : 0; n = s.n; e = s.e; tampon.set(apaiser(s, now)); gl.bindTexture(gl.TEXTURE_2D, etats[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 64, gl.RGBA, gl.FLOAT, tampon); if (!vus++) { gl.bindTexture(gl.TEXTURE_2D, etats[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 64, gl.RGBA, gl.FLOAT, tampon); }
      nf = Math.min(4096, s.fils.length / 2); gl.bindBuffer(gl.ARRAY_BUFFER, bFil); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint32Array(s.fils.buffer, 0, nf * 2)); nb = s.bulles.length / 4; mult.set(s.bulles); gl.bindBuffer(gl.ARRAY_BUFFER, bBul); gl.bufferSubData(gl.ARRAY_BUFFER, 0, mult); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      ecart += (Math.min(0.2, Math.max(0.004, (now - dernier) / 1000)) - ecart) * 0.2; dernier = now; courant = s; };
    r.melange = (now = performance.now()) => Math.min(1, Math.max(0, (now - dernier) / 1000 / ecart));
    let T = {}, tl = 0, th = 0, td = 0, tleg = null, fondVu = null, regAvant = null, image = 0, Lu = null;
    const leger = () => flot && r.eco.leger, MIPS = 5;
    const tailler = (l, h, d) => { if (l === tl && h === th && d === td && tleg === leger()) return; Object.values(T).forEach(oter); tl = l; th = h; td = d; tleg = leger(); fondVu = regAvant = null; const rz = d > 2.05 ? 2 : 4, a = Math.ceil(l / d), b = Math.ceil(h / d), H = gl.RGBA16F;
      T = { z: cible(Math.ceil(a / rz), Math.ceil(b / rz), gl.RG16F), s: cible(a, b, H), a: brut(a, b), b: brut(a, b), g: double(a, b), fond: cible(l, h, tleg ? gl.R11F_G11F_B10F : H, MIPS) };
      T.fond.niveaux = [T.fond.f]; for (let k = 1; k < MIPS; k++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.fond.t, k); T.fond.niveaux.push(f); } };
    const N = Q.lumiere, Lz = cible(N / 4, N / 4, gl.RG16F), Ls = cible(N, N, gl.RGBA16F), La = brut(N, N), Lb = brut(N, N), Lg = double(N, N), Ca = cible(N, N, gl.RGBA16F), Cb = cible(N, N, gl.RGBA16F);
    let P = null; const sur = (k, c) => { P = progs[k]; gl.useProgram(P.p); if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.l, c.h); } };
    const f1 = (k, v) => gl.uniform1f(P.u[k], v), f2 = (k, a, b) => gl.uniform2f(P.u[k], a, b), f3 = (k, v) => gl.uniform3fv(P.u[k], v), m4 = (k, v) => gl.uniformMatrix4fv(P.u[k], false, v), tx = (k, u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[k], u); };
    const chrono = (nom) => { if (!r.mesurer) return; if (nom) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.finish(); } const t = performance.now(); if (nom) r.mesures[nom] = +(t - r.t0).toFixed(1); r.t0 = t; };
    const plein = () => { gl.bindVertexArray(vVide); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    /* le contenu d'avant ne sert plus : la puce n'a pas à le relire */
    const jeter = (c) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, c.t2 ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]); };
    const ciseau = (q) => { if (q) { gl.enable(gl.SCISSOR_TEST); gl.scissor(q[0], q[1], q[2] - q[0], q[3] - q[1]); } else gl.disable(gl.SCISSOR_TEST); };
    /* comptes : points remplis, octets écrits, octets lus (estimés) */
    const aire = (q) => Math.max(0, q[2] - q[0]) * Math.max(0, q[3] - q[1]), noter = (nom, px, e, l) => { if (r.bilan) { const b = r.bilan[nom] || (r.bilan[nom] = [0, 0, 0]); b[0] += px; b[1] += px * e; b[2] += px * l; } }; r.noter = noter;
    const C0 = 0.85;
    /* une vue de la peau : maximum grossier, somme d'exponentielles, résolution, lissage. q : rectangle utile (points de la cible) */
    const peau = (V, Pm, persp, z, s, a, b, g, px, mel, PI, ref, q, nom) => { const K = 1 / (0.40 * e), rz = Math.max(2, Math.min(4, Math.round(s.l / z.l))), qz = [Math.floor(q[0] / rz), Math.floor(q[1] / rz), Math.min(z.l, Math.ceil(q[2] / rz)), Math.min(z.h, Math.ceil(q[3] / rz))], aq = aire(q);
      if (r.bilan) { const c = (2 * 1.6 * e * px / (persp ? Math.max(1, ref) : 1) + 1) ** 2 * (n + nf); noter(nom, c / rz / rz, 0, 0); noter(nom, aire(qz), 4, 4); noter(nom, c, 0, 0); noter(nom, aq, 8, 8); noter(nom, aq, 16, 8); noter(nom, aq * 4, 16, 16); noter(nom, aq, 16, 16); /* fondu dans la mémoire de la puce : seules les textures passent par la mémoire vive */ }
      const grains = () => { tx("uA", 0, etats[0]); tx("uB", 1, etats[1]); f1("uMix", mel); f1("uE", e); f1("uFil", 1); f1("uPersp", persp ? 1 : 0); m4("uV", V); m4("uP", Pm); gl.bindVertexArray(vPts); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); if (nf) { gl.bindVertexArray(vFil); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nf); } };
      jeter(z); ciseau(qz); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); sur("max", z); gl.clearColor(-1000, -1000, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); f1("uGros", rz + 1); f2("uTexel", 1 / px, 1 / px); f1("uG", (persp ? Math.max(1, ref) : 1) * (rz + 1) / px); grains();
      jeter(s); ciseau(q); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); sur("somme", s); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); f1("uGros", 0); f2("uTexel", 0, 0); f1("uK", K); f1("uRap", 1 / rz); tx("uZ", 2, z.t); grains(); gl.disable(gl.BLEND);
      const R4 = () => gl.uniform4i(P.u.uR, q[0], q[1], q[2] - 1, q[3] - 1);
      jeter(a); sur("resoudre", a); tx("uS", 0, s.t); tx("uZ", 1, z.t); f1("uK", K); f1("uRap", 1 / rz); f1("uC0", C0); plein();
      for (let i = 0; i < 2; i++) for (const [de, vers, x, y] of [[a, b, 1, 0], [b, a, 0, 1]]) { jeter(vers); sur("flou", vers); tx("uS", 0, de.t); f1("uF", i ? 0.36 : 1); f1("uLa", r.large === undefined ? 1.9 : r.large); f2("uD", x, y); f1("uE", e); f1("uPx", px * e); f1("uPersp", persp ? 1 : 0); R4(); plein(); }
      jeter(g); sur("normale", g); tx("uS", 0, a.t); m4("uPI", PI); f1("uE", e); f1("uRef", ref); f1("uPersp", persp ? 1 : 0); R4(); plein(); ciseau(null); };
    const repere = (dir, c, dl) => { const z = dir.map((v) => -v), l = Math.hypot(...z); z.forEach((v, i) => { z[i] = v / l; }); let x = Math.abs(z[1]) > 0.99 ? [1, 0, 0] : [z[2], 0, -z[0]]; const lx = Math.hypot(...x); x = x.map((v) => v / lx); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], o = [c[0] + z[0] * dl, c[1] + z[1] * dl, c[2] + z[2] * dl]; const d = (a) => -(a[0] * o[0] + a[1] * o[1] + a[2] * o[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); };
    /* où est la bête à l'écran, et où tombe son ombre : [x0, y0, x1, y1] en points de l'image */
    const cadres = (V, Pm, L, H, dir, sol) => { const m = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) m[c * 4 + l] = Pm[l] * V[c * 4] + Pm[4 + l] * V[c * 4 + 1] + Pm[8 + l] * V[c * 4 + 2] + Pm[12 + l] * V[c * 4 + 3];
      const B = [1e9, 1e9, -1e9, -1e9], O = [1e9, 1e9, -1e9, -1e9]; let wm = 1e9; const mettre = (q, x, y, z) => { const w = Math.max(0.05, m[3] * x + m[7] * y + m[11] * z + m[15]), X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; if (w < wm) wm = w; if (X < q[0]) q[0] = X; if (X > q[2]) q[2] = X; if (Y < q[1]) q[1] = Y; if (Y > q[3]) q[3] = Y; };
      const k = Math.max(0.3, -dir[1]); for (const [t, nb_] of [[tampon, n], [avant, nAvant]]) for (let i = 0; i < nb_ * 4; i += 4) { mettre(B, t[i], t[i + 1], t[i + 2]); if (!(i & 12)) { const h = Math.max(0, t[i + 1] - sol) / k; mettre(O, t[i] + dir[0] * h, sol, t[i + 2] + dir[2] * h); } }
      const px = Pm[5] * H / 2 / wm, f = (q, g) => [Math.max(0, Math.floor((q[0] * 0.5 + 0.5) * L - g)), Math.max(0, Math.floor((q[1] * 0.5 + 0.5) * H - g)), Math.min(L, Math.ceil((q[2] * 0.5 + 0.5) * L + g)), Math.min(H, Math.ceil((q[3] * 0.5 + 0.5) * H + g))]; const b = f(B, px * 1.7 * e + 14), o = f(O, px * (1.7 * e + 0.45 * Math.max(0, courant.stats[7] - sol)) + 34);
      return { bete: b, eclaire: [Math.min(b[0], o[0]), Math.min(b[1], o[1]), Math.max(b[2], o[2]), Math.max(b[3], o[3])] }; };
    /* camera : {vue, proj} (colonnes) ; fond, profondeur : textures de la scène ; largeur, hauteur ; cible : tampon d'image ;
       decor : numéro qui change quand le fond a changé partout (absent : toujours) ; lissage : voir F_TON ; ton : 1 ou 2 */
    r.dessiner = (o) => {
      if (!preparer() || !courant || !n) return false; const L = o.largeur, H = o.hauteur, div = o.division || (r.qualite >= 1 ? 2 : r.qualite >= 0.5 ? 2.5 : 3.2); tailler(L, H, div);
      const V = Float32Array.from(o.camera.vue), Pm = Float32Array.from(o.camera.proj), VI = mat.inv(V), PI = mat.inv(Pm), gel = typeof o.couleur === "object" ? o.couleur : BL.GELS[o.couleur || "framboise"], ech = o.echelle || 1, sigma = gel.sigma.map((v) => v / ech), lait = gel.lait.map((v) => v / ech), mel = o.melange === undefined ? r.melange() : o.melange;
      const lum = Object.assign({ dir: [0.46, -0.74, 0.50], couleur: [2.6, 2.35, 2.05], ambiance: 1, fenetre: 1, lampes: [] }, o.lumieres), ton = o.lineaire ? 0 : o.ton || 1, expo = o.exposition || 0.9;
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (let i = 0; i < 6; i++) if (gl.bindSampler) gl.bindSampler(i, null);
      /* lumière : boîte carrée serrée sur la masse ; gardée d'une image à l'autre quand on ne la redessine pas */
      const st = courant.stats, lref = 24 * ech, tour = image++; chrono();
      if (!Lu || (!r.sans.lumiere && (tour % (r.eco.rythme || 1) === 0 || (o.melange !== undefined && !r.eco.strict)))) { const dem = o.etendue || 9.5 * ech, cL = o.centreLumiere || [st[4], 1.5 * ech, st[6]], LV = repere(lum.dir, cL, lref); Lu = { dem, LV, LI: mat.inv(LV), LP: new Float32Array([1 / dem, 0, 0, 0, 0, 1 / dem, 0, 0, 0, 0, -1 / (30 * ech), 0, 0, 0, -1, 1]), neuve: true }; peau(LV, Lu.LP, false, Lz, Ls, La, Lb, Lg, N / (2 * dem), mel, mat.inv(Lu.LP), lref, [0, 0, N, N], "peau vue de la lumière"); chrono("peau vue de la lumière"); }
      const { LV, LI, dem } = Lu, commun = () => { f3("uSig", sigma); if (P.u.uLV) m4("uLV", LV); if (P.u.uLB) f3("uLB", [dem, dem, 1]); if (P.u.uLum) f3("uLum", lum.dir); if (P.u.uLC) f3("uLC", lum.couleur); };
      if (Lu.neuve) { Lu.neuve = false; if (!r.sans.caustiques || !Lu.vu) { jeter(Ca); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); sur("rayon", Ca); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); commun(); tx("uL", 0, Lg.t); gl.uniform1i(P.u.uN, N); tx("uNo", 1, Lg.t2); f1("uLRef", lref); f1("uSol", o.sol || 0); f1("uC0", C0); m4("uLI", LI); gl.bindVertexArray(vVide); gl.drawArrays(gl.POINTS, 0, N * N); gl.disable(gl.BLEND);
        jeter(Cb); sur("adoucir", Cb); tx("uS", 0, Ca.t); f2("uD", 1.1 / N, 0); plein(); jeter(Ca); sur("adoucir", Ca); tx("uS", 0, Cb.t); f2("uD", 0, 1.1 / N); plein(); noter("caustiques", N * N * 9, 0, 0); noter("caustiques", N * N, 8, 16); noter("caustiques", N * N * 2, 8, 8); } chrono("caustiques"); }
      const ref = -(V[2] * st[4] + V[6] * st[5] + V[10] * st[6] + V[14]), tout = [0, 0, L, H], Cd = r.eco.cadre ? cadres(V, Pm, L, H, lum.dir, o.sol || 0) : { bete: tout, eclaire: tout }, bete = Cd.bete, rien = aire(bete) < 1, G = T.g, sx = G.l / L, sy = G.h / H;
      if (!rien && !r.sans.peau) { peau(V, Pm, true, T.z, T.s, T.a, T.b, T.g, Pm[5] * T.g.h / 2, mel, PI, ref, [Math.floor(bete[0] * sx), Math.floor(bete[1] * sy), Math.min(G.l, Math.ceil(bete[2] * sx)), Math.min(G.h, Math.ceil(bete[3] * sy))], "peau vue de l'œil"); chrono("peau vue de l'œil"); }
      /* le décor éclairé à travers elle : seulement là où tombent l'ombre et la bête, plus la région de l'image d'avant ; partout si le décor a changé */
      const neuf = o.decor === undefined || o.decor !== fondVu, premier = fondVu === null; fondVu = o.decor === undefined ? -1 : o.decor; let reg = Cd.eclaire.slice(); const zone = regAvant; regAvant = Cd.eclaire; if (zone) reg = [Math.min(reg[0], zone[0]), Math.min(reg[1], zone[1]), Math.max(reg[2], zone[2]), Math.max(reg[3], zone[3])];
      const grande = premier || !r.eco.cadre || (neuf && !o.bouge) ? tout : neuf ? [Math.max(0, reg[0] - 60), Math.max(0, reg[1] - 60), Math.min(L, reg[2] + 60), Math.min(H, reg[3] + 60)] : reg;
      if (!r.sans.decor || premier) { if (grande === tout) jeter(T.fond); ciseau(grande); sur("fond", T.fond); commun(); tx("uF", 0, o.fond); tx("uPr", 1, o.profondeur); tx("uL", 2, Lg.t); tx("uCa", 3, Ca.t); m4("uPI", PI); m4("uVI", VI); f1("uC0", C0); f1("uLRef", lref); f1("uPart", o.part === undefined ? 0.74 : o.part); gl.uniform4f(P.u.uReg, ...(r.eco.cadre ? Cd.eclaire.map((q, i) => (i < 2 ? (q <= 0 ? -99 : q) : q >= (i === 2 ? L : H) ? 1e5 : q)) : [-99, -99, 1e5, 1e5])); plein(); noter("décor éclairé", aire(grande), tleg ? 4 : 8, 4 + (o.octetsFond || 4) + 16);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.fond.t); sur("mip"); gl.uniform1i(P.u.uS, 0); for (let k = 1; k < MIPS; k++) { const w = Math.max(1, L >> k), h = Math.max(1, H >> k), q = [Math.floor(grande[0] * w / L), Math.floor(grande[1] * h / H), Math.min(w, Math.ceil(grande[2] * w / L)), Math.min(h, Math.ceil(grande[3] * h / H))]; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, k - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, k - 1); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fond.niveaux[k]); gl.viewport(0, 0, w, h); ciseau(q); f2("uT", 1 / w, 1 / h); plein(); noter("décor éclairé", aire(q), tleg ? 4 : 8, tleg ? 16 : 32); }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, MIPS - 1); chrono("décor éclairé"); }
      /* composition : la scène telle quelle, le décor éclairé, puis la bête */
      const ox = o.x || 0, oy = o.y || 0, ec = (q) => ciseau([q[0] + ox, q[1] + oy, q[2] + ox, q[3] + oy]); gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(ox, oy, L, H);
      const etendre = (t, q, lis) => { ec(q); tx("uF", 0, t); f1("uLis", lis); f1("uExpo", expo); f1("uTon", ton); plein(); noter("composition", aire(q), 4, tleg ? 4 : 8); };
      if (r.eco.cadre) { sur("ton"); const E = Cd.eclaire, lis = o.lissage || 0; if (aire(E) > 0.6 * L * H) etendre(o.fond, tout, lis); else for (const q of [[0, 0, L, E[1]], [0, E[3], L, H], [0, E[1], E[0], E[3]], [E[2], E[1], L, E[3]]]) if (aire(q)) etendre(o.fond, q, lis); etendre(T.fond.t, E, lis ? 1 : 0); }
      if (!rien && !r.sans.composition) { sur("final"); ec(bete); commun(); tx("uF", 0, T.fond.t); tx("uPr", 1, o.profondeur); tx("uG", 2, T.g.t); tx("uL", 3, Lg.t); m4("uP", Pm); m4("uPI", PI); m4("uVI", VI); tx("uN", 4, T.g.t2); f1("uRef", ref); f1("uLRef", lref); f1("uC0", C0); f1("uE", e); f1("uIor", 1.36); f1("uDim", ech); f1("uTr", 1); f1("uAmb", lum.ambiance); f1("uFen", lum.fenetre); f1("uExpo", expo); f1("uTon", ton); f3("uLait", lait); f1("uClair", o.clarte || 1); { const q = o.caches || [], a = new Float32Array(16), f = [0, 0, 0, 0]; q.slice(0, 4).forEach((w, i) => { a.set([w.x, w.y, w.z, w.r], i * 4); f[i] = w.f; }); if (P.u["uCach[0]"]) gl.uniform4fv(P.u["uCach[0]"], a); if (P.u.uCachF) gl.uniform4fv(P.u.uCachF, f); } f1("uVoir", o.opacite === undefined ? 1 : o.opacite);
        const la = lum.lampes.slice(0, 6); gl.uniform1i(P.u.uNb, la.length); if (la.length) { gl.uniform4fv(P.u["uLa[0]"], la.flatMap((q) => [...q.pos, q.portee || 4])); gl.uniform3fv(P.u["uLaC[0]"], la.flatMap((q) => q.couleur)); } plein(); noter("composition", aire(bete), 4, 12 + 16 / (div * div));
        if (nb && !(o.opacite < 0.6)) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); sur("bulle"); commun(); tx("uG", 0, T.g.t); tx("uPr", 1, o.profondeur); m4("uV", V); m4("uP", Pm); m4("uPI", PI); f1("uRef", ref); f1("uC0", C0); f1("uTr", 1); f1("uTon", o.lineaire ? 0 : 1); gl.bindVertexArray(vBul); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nb); gl.disable(gl.BLEND); } }
      ciseau(null); r.cadre = Cd; if (r.mesurer) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); r.mesures["composition et bulles"] = +(performance.now() - r.t0).toFixed(1); }
      gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0); return true; };
    r.etat = () => courant; r.triangles = () => 2 * ((n + nf) * 4 + nb); r.textures = () => ({ peau: T.g && T.g.t, lumiere: Lg.t, caustique: Ca.t });
    r.detruire = () => { Object.values(T).concat([Lz, Ls, La, Lb, Lg, Ca, Cb]).forEach(oter); etats.forEach((t) => gl.deleteTexture(t)); Object.values(progs).forEach((q) => gl.deleteProgram(q.p)); [bPts, bFil, bBul].forEach((b) => gl.deleteBuffer(b)); };
    return r;
  };
})(typeof self !== "undefined" ? self : globalThis);
