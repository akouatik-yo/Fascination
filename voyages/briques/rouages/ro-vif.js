/* Le Temps des rouages — métal vif : le même métal que ro-metal.js, calculé pour une tablette (essai du 27/12 : 150 ms par image pour l'ancien).
   La lampe principale reste exacte ; les cinq autres boîtes à lumière et le décor reflété sont peints d'avance dans deux petits cubes, lus en travers du brossage.
   Deux programmes : l'un pour les pièces tout en métal, l'autre pour l'émail, les pierres, le bois et les images. La finition se fait en deux temps : couleurs à la définition du calcul, puis bords et netteté à l'écran.
   RO.vif.preparer(gl, sources, texture des reflets) ; RO.vif.cubes(gl) ; programmes dans RO.vif.P */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const V = RO.vif = { P: {} };
const N = 128, RHO = 2.75; // côté d'une face ; distance moyenne des boîtes, en rayons de studio
/* cube des boîtes de devant (rouge) et du fond (vert), une rugosité par étage : pour le métal poli.
   Table du métal brossé : direction du reflet (octaèdre déplié) × angle des stries ; deux largeurs de brossage (rouge-vert, bleu-alpha). Les deux sont calculés par la formule exacte de ro-metal.js. */
const DEB = 'uniform vec3 uBc[6],uBu[6],uBv[6],uBn[6];uniform float uW[6];', PI = '3.14159265';
const SOMME = `vec2 somme(vec3 R,vec3 T,vec3 B,float ax,float ay){vec2 s=vec2(0.);for(int i=1;i<6;i++){float w=boite(i,vec3(0.),R,T,B,ax,ay);if(i==1||i==5)s.x+=uW[i]*w;else s.y+=uW[i]*w;}return s;}`;
const G = 'float g(float x){float y=x*x;return x/sqrt(sqrt(1.+y*y*1.)+.35*abs(x));}\n';
const FS_CUBE = (BOITE) => `in vec2 v;layout(location=0)out vec4 o;${DEB}uniform mat3 uF;uniform float uK,uA;uniform sampler2D uRe;
${G}${BOITE}${SOMME}
void main(){vec3 d=normalize(uF*vec3(v*2.-1.,1.));if(uK<.5){vec3 T=normalize(cross(vec3(.02,1.,.01),d));o=vec4(somme(d,T,cross(d,T),uA,uA),0.,1.);return;}vec3 r=vec3(0.);for(int j=0;j<16;j++){vec3 e=normalize(uF*vec3(v*2.-1.+(vec2(j%4,j/4)-1.5)*.25*2./128.,1.));vec3 c=textureLod(uRe,vec2(atan(e.x,e.z)/6.2831853+.5,asin(clamp(e.y,-1.,1.))/${PI}+.5),0.).rgb;r+=c*c*(.6+3.4*c);}o=vec4(r/16.,1.);}`;
const FS_TABLE = (BOITE) => `in vec2 v;layout(location=0)out vec4 o;${DEB}uniform float uA;
${G}${BOITE}${SOMME}
void main(){vec2 q=v*2.-1.;vec3 R=vec3(q,1.-abs(q.x)-abs(q.y));if(R.z<0.)R.xy=(1.-abs(R.yx))*vec2(R.x<0.?-1.:1.,R.y<0.?-1.:1.);R=normalize(R);vec3 U=normalize(cross(vec3(0.,1.,1e-3),R)),W=cross(R,U),B=U*cos(uA)+W*sin(uA),T=cross(B,R);o=vec4(somme(R,T,B,.05,.25),somme(R,T,B,.1,.5));}`;
/* force de chaque boîte par rapport à la première de son groupe */
V.poids = (B) => { const d = (a, b) => (b > 1e-6 ? a / b : 0), m = (b) => Math.max(...b.l); return [0, 1, 1, d(m(B[3]), m(B[2])), d(m(B[4]), m(B[2])), d(m(B[5]), m(B[1]))]; };
/* une machine peut déplacer ses lampes : un jeu de textures par éclairage, gardé */
const jeux = new Map(); let dernier = null, cleD = ''; V.pour = (gl, tRe, B) => { const c = B.map((b) => [...b.c, ...b.u, ...b.v].map((x) => x.toFixed(2))).join() + V.poids(B).map((x) => x.toFixed(1)).join(); if (c === cleD) return dernier; if (!jeux.has(c)) { if (jeux.size > 5) for (const [k, t] of jeux) { t.forEach((x) => gl.deleteTexture(x)); jeux.delete(k); break; } jeux.set(c, V.cubes(gl, tRe, B)); } cleD = c; return (dernier = jeux.get(c)); };
V.cubes = (gl, tRe, B) => { const f = gl.createFramebuffer(), t = [], plat = (k) => new Float32Array(B.flatMap((b) => b[k])), nor = new Float32Array(B.flatMap(({ u, v }) => { const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], w = Math.hypot(...q); return q.map((x) => x / w); }));
  const FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(RO.vaoVide);
  const prendre = (fs, nom) => { const p = RO.programme(gl, RO.VS_PLEIN, fs, nom); gl.useProgram(p.p); gl.uniform3fv(p.u.uBc, plat('c')); gl.uniform3fv(p.u.uBu, plat('u')); gl.uniform3fv(p.u.uBv, plat('v')); gl.uniform3fv(p.u.uBn, nor); gl.uniform1fv(p.u.uW, V.poids(B)); return p; };
  let p = prendre(FS_CUBE(V.boite), 'cube'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tRe); gl.uniform1i(p.u.uRe, 0); gl.activeTexture(gl.TEXTURE1);
  for (let k = 0; k < 2; k++) { const c = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, k ? 8 : 6, k ? gl.RGBA16F : gl.RG16F, N, N); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.uniform1f(p.u.uK, k);
    for (let m = 0; m < (k ? 1 : 6); m++) { gl.viewport(0, 0, N >> m, N >> m); gl.uniform1f(p.u.uA, 0.015 * 2 ** m); for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, c, m); gl.uniformMatrix3fv(p.u.uF, false, FACES[i]); gl.drawArrays(gl.TRIANGLES, 0, 3); } } if (k) gl.generateMipmap(gl.TEXTURE_CUBE_MAP); t.push(c); }
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X, null, 0); gl.deleteProgram(p.p); p = prendre(FS_TABLE(V.boite), 'table'); const c = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, c); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, 96, 96, 16); for (const [a, b] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['WRAP_R', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + a], gl[b]); gl.viewport(0, 0, 96, 96);
  for (let z = 0; z < 16; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, c, 0, z); gl.uniform1f(p.u.uA, Math.PI * (z + 0.5) / 16); gl.drawArrays(gl.TRIANGLES, 0, 3); } t.push(c); gl.deleteFramebuffer(f); gl.deleteProgram(p.p); return t; };
const FS = (BOITE) => `in vec3 vP,vN,vT,vL;in float vU;flat in ivec2 vM;flat in vec3 vX,vY;flat in vec3 vS;in vec2 vC;layout(location=0)out vec4 o;
uniform vec3 uO,uAv;uniform vec4 uMa[20];uniform vec3 uBc[6],uBu[6],uBv[6],uBn[6],uBl[6];uniform mat4 uVL;uniform highp sampler2DShadow uOm;uniform highp sampler2D uHa;uniform vec4 uZo;uniform vec3 uHz;uniform mediump sampler2DArray uTu,uIm;uniform mediump samplerCube uCb,uCe;uniform mediump sampler3D uTa;uniform vec4 uFo;uniform float uE,uTx,uOt,uHt,uW3;uniform vec3 uLd,uDv,uDf,uD3;uniform vec4 uSt;uniform float uCh;
#define mp mediump
float g(float x){float y=x*x;return x/sqrt(sqrt(1.+y*y*1.)+.35*abs(x));}
mp float cache(vec3 p,float lod){vec2 m=textureLod(uHa,(p.xy-uZo.xy)*uZo.zw+.5,max(0.,lod)).rg;float z=(p.z-uHz.x)*uHz.y,v=max(m.y-m.x*m.x,0.);return smoothstep(.12,1.55,(m.x-z)/(sqrt(v)+1.4*uHz.y));}
mp float ombre(vec3 p,vec3 n){vec3 s=(uVL*vec4(p+n*uTx*1.6,1.)).xyz*.5+.5;if(any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998))))return 1.;s.z-=.0008;float e=1.9/uOt;return .25*(texture(uOm,s+vec3(e,e*.4,0.))+texture(uOm,s+vec3(-e*.4,e,0.))+texture(uOm,s+vec3(-e,-e*.4,0.))+texture(uOm,s+vec3(e*.4,-e,0.)));}
${BOITE}
/* direction vue du centre du studio : le reflet part d'un point, les boîtes sont proches */
vec3 loin(vec3 p,vec3 R){float b=dot(p,R);return p+R*(sqrt(max(b*b+${(RHO * RHO).toFixed(3)}-dot(p,p),.04))-b);}
void main(){vec3 V=normalize(uO-vP),Ng=normalize(vN),N=Ng;if(dot(N,V)<-.02&&abs(vN.z)>.99)N=-N;int ma=vM.x,fi=vM.y;vec4 M=uMa[ma];mp vec3 F0=M.rgb;mp float ru=M.a,us=clamp(vU,-1.,1.);vec3 dx=dFdx(vL),dy=dFdy(vL);float px=length(abs(dx)+abs(dy)),r=length(vL.xy)+1e-4;vec3 T;mp float ax,ay,strie=0.;vec2 uv;float w;
#ifndef METAL
bool metal=ma<8||ma==15;
#endif
if(fi==1){vec2 e=vec2(-vL.y,vL.x)/r;T=vX*e.x+vY*e.y+vec3(1e-5);w=r/34.;uv=vec2(atan(vL.y,vL.x)*.6366,w);ax=ru*.2;ay=ru*1.75;}
else if(fi==2){T=normalize(vT+vec3(1e-5,0.,0.));vec3 b=cross(N,T);w=dot(vP,b)/34.;uv=vec2(dot(vP,T)/90.,w);if(abs(T.z)<.9){w=abs(vN.z)>.7?dot(vL.xy,vec2(-.6,.8))/34.:(abs(vL.z)+vL.y*.37)/34.;uv=vec2(dot(vL,vec3(.31,.2,.12))/90.,w);}ax=ru*.4;ay=ru*1.6;}
else if(fi==9){w=length(vT)*14.;T=vT;uv=vec2(dot(normalize(vT),vec3(.31,.2,.12))*.6,w);ax=ru*.24;ay=ru*1.8;}
else if(fi==3){T=normalize(vT+vec3(1e-5,0.,0.));vec2 d=normalize(vec2(dot(T,vX),dot(T,vY))+1e-5),n2=vec2(-d.y,d.x);float l=uE*.052,fd=.3+.7*smoothstep(l/5.,l/13.,px),s=dot(vL.xy,n2)/l,k=fract(s)-.5;float an=.35+k*1.1*fd;vec2 h=n2*cos(an)+d*sin(an);T=vX*h.x+vY*h.y;N=normalize(N+(vX*vC.x+vY*vC.y)*.22*smoothstep(.25,1.,px));w=dot(vL.xy,d)/30.;uv=vec2(s*.12,w-l*(.55*k+.35*k*k)/30.);ax=ru*.5;ay=ru*1.9;}
else if(fi==4){float l=max(uE*.03,px*14.);vec2 q=vL.xy/l,c=floor(q),b=vec2(0.);float best=-1.,bo=1.;for(int j=0;j<9;j++){vec2 e=c+vec2(j%3,j/3)-1.;vec2 f=q-e-vec2(.5,.5+.5*mod(e.x,2.));float k=dot(f,f);float h=e.y*3.+mod(e.x,2.)*1.5+e.x*.01;if(k<.52&&h>best){best=h;b=f;bo=k;}}b+=1e-4;vec2 e=normalize(vec2(-b.y,b.x));T=vX*e.x+vY*e.y;uv=vec2(atan(b.y,b.x)*.3,length(b)*.7);w=(vL.x+vL.y)/60.;ax=ru*1.5;ay=ru*2.2;F0*=1.-.22*smoothstep(.40,.52,bo);}
else if(fi==5){vec2 e=vL.xy/r;T=vX*e.x+vY*e.y;uv=vec2(r/120.,atan(vL.y,vL.x)*1.2732);w=(vL.x+vL.y)/90.;ax=ru*.45;ay=ru*1.6;}
else if(fi==6){T=vX;ax=ay=max(.42,ru);uv=vL.xy/26.;w=uv.y;}
else if(fi==7){T=vX;ax=ay=max(.3,ru);uv=vL.xy/40.;w=uv.y;}
else{T=vT+vec3(1e-5,0.,0.);ax=ay=ru*.55;uv=(vL.xy+vL.zz*.7)/46.;w=uv.y;}
#ifndef METAL
if(ma>=16)T=vX;
#endif
T=normalize(T);uv+=vS.x*vec2(.37,.61);bool raye=(fi>=1&&fi<=5)||fi==9;
#ifndef METAL
if(metal)
#endif
{float gw=max(abs(dFdx(w)),abs(dFdy(w)));float lg=log2(gw*620.+1e-6),oc0=-clamp(lg,-6.,1.3),of=floor(oc0),fo=oc0-of,tu=raye?0.:3.,xl=max(0.,lg-1.3);vec2 k0=vec2(max(1.,floor(exp2(of*.55)+.5)),exp2(of)),k1=vec2(max(1.,floor(exp2((of+1.)*.55)+.5)),k0.y*2.);
 mp float s=mix(textureLod(uTu,vec3(uv*k0+of*.37,tu),xl).r,textureLod(uTu,vec3(uv*k1+(of+1.)*.37,tu),max(0.,.73-fo)+xl).r,fo)-.5;s=raye?s*3.4+(textureLod(uTu,vec3(vL.xy*k0.y*.022+vL.zz*.02,3.),xl).r-.5)*1.5:s*1.4;s=clamp(s,-1.,1.)*(1.-.7*smoothstep(.7,2.6,px));strie=s;
 mp vec3 vi=textureLod(uTu,vec3(vL.xy/150.+vS.x*.7+vL.z*.01,1.),1.5).rgb;mp vec2 on=textureLod(uTu,vec3(vL.xy/210.+vS.x*1.3+vL.z*.013,1.),4.2).rg;bool ac=ma==4||ma==7;
 N=normalize(N+(vX*(on.r-.13)+vY*(on.g-.075)*1.6)*(ac?.16:.34));vec3 B=cross(N,T);N=normalize(N+B*s*(fi==0?.01:.12*(1.-.6*max(0.,us))));
 mp float ta=clamp((vi.r-.12)*2.6,0.,1.);F0*=mix(1.,.86+.22*ta,ma==4?.35:.8);F0*=1.+s*(fi==0?.06:.34);ay*=1.+.25*(1.-ta)*1.2;ax*=1.+(1.-ta)*.5;
 if(ma==1)F0*=mix(.55,1.12,ta);else if(ma==3){mp vec3 g3=textureLod(uTu,vec3(uv*1.7,2.),max(0.,log2(gw*870.))).rgb;F0=mix(F0,g3*vec3(.35,.75,.5),.75);ax=ay=.33+.2*g3.g;}
 else if(ma==5){mp float nv=max(0.,dot(N,V));F0=mix(vec3(.05,.018,.12),F0,smoothstep(.25,.9,nv+.15*(vi.g-.3)));F0=mix(F0,vec3(.01,.07,.19),.3*ta);}
 if(us>0.){F0=mix(F0,F0*1.35+.05,us);ax=mix(ax,.20,us);ay=mix(ay,.26,us);}else{F0*=mix(vec3(1.),vec3(.36,.27,.20),-us);ax*=1.-us*.8;ay*=1.-us*.8;}}
#ifndef METAL
if(fi==8){vec2 q=vec2(atan(vN.z,dot(vN,cross(T,vec3(0.,0.,1.))))*3.2,dot(vL.xy,normalize(vec2(.02,1.)))/(vS.y*.016));vec2 c=floor(q);q.x+=.5*mod(c.y,2.);vec2 f=fract(q)-.5;float h=1.-smoothstep(.2,.62,length(f*vec2(1.,1.2)));N=normalize(N+(T*f.y+cross(N,T)*f.x)*.5*step(px,vS.y*.006));F0*=.5+1.1*h;ax=ay=.26;}
#endif
{float dn=min(.35,.45*length(fwidth(vN)));ax=sqrt(ax*ax+dn*dn);ay=sqrt(ay*ay+dn*dn);}
float nv=max(dot(N,V),.02);vec3 R=reflect(-V,N);R=normalize(R+N*max(0.,-dot(R,Ng))*1.1);vec3 B=normalize(cross(N,T));T=cross(B,N);
float e=uE*.02;vec3 Na=normalize(Ng+vec3(0.,0.,.55));float l0=log2(max(1.,e*uHt));
mp float oc=(1.-.5*cache(vP+Na*e*.7,l0-.4))*(1.-.55*cache(vP+Na*e*5.,l0+2.3));if(Ng.z<-.3)oc*=.45;
mp float br=max(cache(vP+Ng*e*.12+R*e*1.3,l0-1.+ay*2.),cache(vP+Ng*e*.12+R*e*6.,l0+.5+ay*3.)*.93);
mp float om=smoothstep(-.12,.22,dot(Ng,uLd));if(om>0.)om*=ombre(vP,Ng);mp float nl=max(0.,dot(N,uLd));
mp float pf=clamp((uHz.x+1./uHz.y-vP.z)/(uE*.8),0.,1.),fa=mix(.33,1.,1.-smoothstep(.25,1.3,length((vP.xy-uSt.xy)/uSt.w-vec2(-.22,.16)))),kp=fa*(1.-.42*pf);mp vec3 cle=uBl[0]*.36*kp;
/* les cinq autres boîtes : une seule prise, dans la table si le métal est brossé, dans le cube s'il est poli */
vec3 pc=(vP-uSt.xyz)/uSt.w,Rl=normalize(loin(pc,R));mp vec2 b5;if(ay>1.7*ax){vec3 U=normalize(cross(vec3(0.,1.,1e-3),Rl)),W=cross(Rl,U);vec2 q=Rl.xy/(abs(Rl.x)+abs(Rl.y)+abs(Rl.z));if(Rl.z<0.)q=(1.-abs(q.yx))*vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.);mp vec4 t=texture(uTa,vec3(q*.5+.5,atan(dot(B,W),dot(B,U)+1e-6)*.31830989));b5=mix(t.rg,t.ba,clamp((ay-.25)*4.,-.3,1.3));b5=max(b5,vec2(0.));}else b5=textureLod(uCb,Rl,max(0.,log2(max(ax,ay)*66.))).rg;
/* loin du centre (fond de la cathédrale, grandes roues des bords), les deux longues boîtes froides sont trop proches pour la table : calcul exact */
mp vec3 fd=b5.y*mix(uDf,uD3,smoothstep(-.4,.4,Rl.x));{float k=smoothstep(.25,.45,max(-pc.z,length(pc.xy)-.8));if(k>0.)fd=mix(fd,uDf*boite(2,vP,R,T,B,ax,ay)+uD3*(uW3*boite(3,vP,R,T,B,ax,ay)),k);}
bool ac=ma==4||ma==7;mp float a5=(1.-br)*mix(1.,oc,.45);mp vec3 tk=ac?mix(vec3(1.),vec3(.98,1.12,1.42),uCh):vec3(1.),tf=(ac?vec3(1.25,.98,.66):vec3(1.))*(1.-vec3(.2,.3,.45)*pf*uCh);
mp vec3 sp=tk*uBl[0]*(boite(0,vP,R,T,B,ax,ay)*mix(om,1.,.12)*(1.-.45*br)*kp)+a5*(tk*uDv*b5.x*(1.-.25*pf)+tf*fd*mix(1.,oc,.35*pf));
mp float lr=1.6+ax*8.+ay*3.5;mp vec3 en=textureLod(uCe,R,min(6.,lr)).rgb*.95;en=mix(vec3(dot(en,vec3(.4,.45,.15))),en,.72);mp vec3 voisin=vec3(.075,.036,.011)*(.3+.7*oc)*(1.+2.*en);en=mix(en*.62,voisin,br*.8)*mix(.35,1.,oc);
mp float cx=(vP.x-uSt.x)/uSt.w,ras=pf*(.35+.65*oc)*(.35+.65*smoothstep(.15,.95,abs(cx)));mp vec3 rz=mix(vec3(.62,.46,.28),vec3(.36,.38,.44),smoothstep(-.5,.7,cx))*ras*(.45+.55*abs(N.x))*(1.-uCh);
mp vec3 col;mp float f1=1.-nv,fr=f1*f1*f1*f1*f1;
#ifndef METAL
if(metal)
#endif
{mp vec3 Fr=F0+(1.-F0)*fr*.8,di=cle*(nl*om*(fi==6?.05:.004))+vec3(.004)*oc;col=Fr*(sp+en*.9+di+rz*.6*(1.+strie*.7));}
#ifndef METAL
//AUTRE
#endif
if(fi==0||fi==2)col*=1.-.72*smoothstep(.3,1.3,px/vS.z)*(1.-smoothstep(.35,.85,abs(vN.z)));float zz=dot(vP-uO,uAv);float coc=(zz-uFo.x)/max(zz,1e-3);coc=clamp(sign(coc)*max(0.,abs(coc)-.10)*uFo.y,-1.,1.);col=min(col,vec3(40.));o=vec4(col/(1.+max(col.r,max(col.g,col.b))),coc);}`;
/* finition en deux temps */
const FS_COMPO = (DEC) => DEC + `in vec2 v;out vec4 o;uniform sampler2D s,f;uniform float rm,ec;uniform vec2 t;
vec3 ton1(vec3 x){vec3 a=x*(x*2.51+.03),b=x*(x*2.43+.59)+.14;return clamp(a/b,0.,1.);}
vec3 ton(vec3 x){x*=ec;float m=max(x.r,max(x.g,x.b))+1e-5;return mix(ton1(x),x/m*ton1(vec3(m)).r,.72);}
void main(){vec4 a=texture(s,v);vec3 c=ton(D(a).rgb);if(rm>0.){vec2 e=t*1.6;vec4 b=(texture(f,v+e)+texture(f,v-e)+texture(f,v+vec2(e.x,-e.y))+texture(f,v+vec2(-e.x,e.y)))*.25;float k=smoothstep(.45,1.6,max(max(a.a,0.),b.a)*rm);if(k>0.)c=mix(c,ton(b.rgb),k);}
vec2 q=v-.5;c*=1.-.45*smoothstep(.3,1.,length(q*vec2(1.15,1.)));c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.5);o=vec4(c,1.);}`;
const FS_NET = `in vec2 v;out vec4 o;uniform sampler2D s;uniform float uG;uniform vec2 t;
void main(){vec3 M=texture(s,v).rgb,NO=texture(s,v+t*vec2(-.8,.8)).rgb,NE=texture(s,v+t*.8).rgb,SO=texture(s,v-t*.8).rgb,SE=texture(s,v+t*vec2(.8,-.8)).rgb;const vec3 w=vec3(.3,.55,.15);float m=dot(M,w),n=dot(NO,w),q1=dot(NE,w),p=dot(SO,w),r=dot(SE,w),mi=min(m,min(min(n,q1),min(p,r))),ma=max(m,max(max(n,q1),max(p,r)));vec3 c;
if(ma-mi>max(.06,ma*.14)){vec2 d=vec2(-((n+q1)-(p+r)),(n+p)-(q1+r));float x=1./(min(abs(d.x),abs(d.y))+max((n+q1+p+r)*.03,.006));d=clamp(d*x,-5.,5.)*t;vec3 A=.5*(texture(s,v-d/6.).rgb+texture(s,v+d/6.).rgb),B=A*.5+.25*(texture(s,v-d*.5).rgb+texture(s,v+d*.5).rgb);float l=dot(B,w);c=l<mi||l>ma?A:B;c+=(c-(NO+NE+SO+SE)*.25)*.18;}else c=M+(M-(NO+NE+SO+SE)*.25)*.75;
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uG)*43758.5453)-.5)*.010;o=vec4(c,1.);}`;
V.preparer = (gl, X) => { const S = X.SOURCES, F = S.FS_METAL, coupe = (a, b) => F.slice(F.indexOf(a), F.indexOf(b)), boite = coupe('/* une boîte à lumière vue', 'vec3 reflets(vec3 R');
  /* émail, pierres, bois, images : la même recette que l'original, les boîtes du fond et les reflets larges lus dans le cube */
  let autre = coupe('else{vec2 l3=normalize', 'if(ma==12){col=') + 'if(ma==12)col=(sp+en*.5)*(.04+.96*fr);'; const change = (a, b) => { if (!autre.includes(a)) throw new Error('vif : ' + a.slice(0, 40)); autre = autre.split(a).join(b); };
  change('for(int i=0;i<3;i++)sg+=uBl[i]*boite(i,vP,R,T,B,.34,.34)*(i==0?om:oc);', 'if(gold>.01){vec2 b3=textureLod(uCb,Rl,4.5).rg;sg=uBl[0]*(boite(0,vP,R,T,B,.34,.34)*om)+(uDv*b3.x+mix(uDf,uD3,smoothstep(-.4,.4,Rl.x))*b3.y)*oc;}');
  change('w1=boite(5,vP,Rv,vX,vY,.12,.12),w2=boite(3,vP,Rv,vX,vY,.2,.2)+boite(2,vP,Rv,vX,vY,.2,.2);', 'w1=0.,w2=0.;{vec2 b3=textureLod(uCb,loin(pc,Rv),3.7).rg;w1=min(1.,b3.x*4.5);w2=b3.y;}');
  V.boite = boite; const src = FS(boite).replace('//AUTRE', () => autre); V.src = src;
  V.P.metal = RO.programme(gl, S.VS_METAL, '#define METAL\n' + src, 'métal vif'); V.P.autre = RO.programme(gl, S.VS_METAL, src, 'émail vif'); V.P.compo = RO.programme(gl, RO.VS_PLEIN, FS_COMPO(S.DEC), 'compo'); V.P.net = RO.programme(gl, RO.VS_PLEIN, FS_NET, 'net'); };
}
