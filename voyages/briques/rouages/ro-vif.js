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
const jeux = new Map(); let dernier = null, cleD = ''; const vues = new Float64Array(72); V.pour = (gl, tRe, B) => { let mem = dernier !== null; for (let i = 0, o = 0; i < 6; i++) { const b = B[i]; for (let q = 0; q < 3; q++, o += 4) { if (vues[o] !== b.c[q] || vues[o + 1] !== b.u[q] || vues[o + 2] !== b.v[q] || vues[o + 3] !== b.l[q]) { mem = false; vues[o] = b.c[q]; vues[o + 1] = b.u[q]; vues[o + 2] = b.v[q]; vues[o + 3] = b.l[q]; } } } if (mem) return dernier; const c = B.map((b) => [...b.c, ...b.u, ...b.v].map((x) => x.toFixed(2))).join() + V.poids(B).map((x) => x.toFixed(1)).join(); if (c === cleD) return dernier; if (!jeux.has(c)) { if (jeux.size > 5) for (const [k, t] of jeux) { t.forEach((x) => gl.deleteTexture(x)); jeux.delete(k); break; } jeux.set(c, V.cubes(gl, tRe, B)); } cleD = c; return (dernier = jeux.get(c)); };
V.cubes = (gl, tRe, B) => { const f = gl.createFramebuffer(), t = [], plat = (k) => new Float32Array(B.flatMap((b) => b[k])), nor = new Float32Array(B.flatMap(({ u, v }) => { const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], w = Math.hypot(...q); return q.map((x) => x / w); }));
  const FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(RO.vaoVide);
  const prendre = (fs, nom) => { const p = RO.programme(gl, RO.VS_PLEIN, fs, nom); gl.useProgram(p.p); gl.uniform3fv(p.u.uBc, plat('c')); gl.uniform3fv(p.u.uBu, plat('u')); gl.uniform3fv(p.u.uBv, plat('v')); gl.uniform3fv(p.u.uBn, nor); gl.uniform1fv(p.u.uW, V.poids(B)); return p; };
  let p = prendre(FS_CUBE(V.boite), 'cube'); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tRe); gl.uniform1i(p.u.uRe, 0); gl.activeTexture(gl.TEXTURE1);
  for (let k = 0; k < 2; k++) { const c = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, k ? 8 : 6, k ? gl.RGBA16F : gl.RG16F, N, N); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.uniform1f(p.u.uK, k);
    for (let m = 0; m < (k ? 1 : 6); m++) { gl.viewport(0, 0, N >> m, N >> m); gl.uniform1f(p.u.uA, 0.015 * 2 ** m); for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, c, m); gl.uniformMatrix3fv(p.u.uF, false, FACES[i]); gl.drawArrays(gl.TRIANGLES, 0, 3); } } if (k) gl.generateMipmap(gl.TEXTURE_CUBE_MAP); t.push(c); }
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X, null, 0); gl.deleteProgram(p.p); p = prendre(FS_TABLE(V.boite), 'table'); const c = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, c); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, 96, 96, 16); for (const [a, b] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['WRAP_R', 'REPEAT']]) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + a], gl[b]); gl.viewport(0, 0, 96, 96);
  for (let z = 0; z < 16; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, c, 0, z); { const q = 1 - 2 * (z + 0.5) / 16; gl.uniform1f(p.u.uA, Math.atan2(1 - Math.abs(q), q)); } gl.drawArrays(gl.TRIANGLES, 0, 3); } t.push(c); gl.deleteFramebuffer(f); gl.deleteProgram(p.p); return t; };
/* Nuanceur du métal. Tout ce qui est direction, couleur ou mesure en rayons de studio tient en demi-précision (f1 à f4) : la carte de la tablette en calcule deux à la fois.
   Restent en pleine précision : les places dans la scène, les coordonnées de texture, la variance des hauteurs. H() ne fait rien en marche ; l'essai « demi » y arrondit vraiment, pour juger l'image. */
const FS = () => `in vec3 vP,vL;in mediump vec3 vN;in vec3 vT;in mediump float vU;flat in ivec2 vM;flat in mediump vec4 vF;flat in mediump vec3 vX,vY;flat in vec3 vS;in mediump vec2 vC;layout(location=0)out mediump vec4 o;
#ifdef TEMPS
in vec3 vA;flat in float vI;layout(location=1)out vec4 mv;uniform float uPx;${globalThis.TEMPS.GLSL}#define PX uPx
#define BI log2(uPx)
#else
#define PX 1.
#define BI 0.
#endif
#ifdef SANS_LAMPE
#define LAMPE .1
#else
#define LAMPE boite(0,pc,R,T,B,ax,ay)
#endif
#define f1 mediump float
#define f2 mediump vec2
#define f3 mediump vec3
#define f4 mediump vec4
uniform vec3 uO,uAv;uniform f3 uBc[6],uBu[6],uBv[6],uBn[6],uBl[6];uniform f2 uBi;uniform mat4 uVL;uniform highp sampler2DShadow uOm;uniform highp sampler2D uHa;uniform vec4 uZo;uniform vec3 uHz;uniform mediump sampler2DArray uTu,uIm;uniform mediump samplerCube uCb,uCe;uniform mediump sampler3D uTa;uniform vec4 uFo;uniform float uE,uTx,uOt,uHt;uniform f1 uW3;uniform f3 uLd,uDv,uDf,uD3;uniform vec4 uSt;uniform f1 uCh;
#ifdef DEMI
float H(float x){return unpackHalf2x16(packHalf2x16(vec2(x,0.))).x;}vec2 H(vec2 x){return unpackHalf2x16(packHalf2x16(x));}vec3 H(vec3 x){return vec3(H(x.xy),H(x.z));}
#else
#define H(x) (x)
#endif
f4 g(f4 x){x=clamp(x,-15.,15.);f4 y=x*x;return x*inversesqrt(sqrt(1.+y*y)+.35*abs(x));}
/* une boîte à lumière vue dans le reflet R depuis p (en rayons de studio), étalée de ax le long du brossage T et de ay en travers B */
f1 boite(int i,f3 p,f3 R,f3 T,f3 B,f1 ax,f1 ay){f3 c=H(uBc[i]-p),n=uBn[i];f1 d=dot(R,n),k=dot(c,n);if(k<0.){d=-d;k=-k;n=-n;}f1 dv=d+ay*.5;if(dv<-.25)return 0.;d=1./max(d,.06);f1 t=min(k*d,20.);f3 q=H(R*t-c),b=B-R*(dot(B,n)*d),a=T-R*(dot(T,n)*d),U=uBu[i],W=uBv[i];f1 at=smoothstep(-.25,.3,dv);
#ifdef METAL
if(ay>1.7*ax){/* métal brossé : on juge dans l'axe des stries, ce qui donne les éventails de lumière */f1 lb=length(b),la=length(a);f3 eb=b/lb,ea=normalize(a/la-eb*(dot(a,eb)/la)+1e-3);f1 hb=(abs(dot(U,eb))+abs(dot(W,eb)))*.85,ha=(abs(dot(U,ea))+abs(dot(W,ea)))*.85,x=dot(q,eb),y=dot(q,ea);lb=1./(lb*2.*ay*t+.04*hb);la=1./(la*2.*ax*t+.04*ha);f4 w=g(vec4((hb-x)*lb,(hb+x)*lb,(ha-y)*la,(ha+y)*la));return at*.25*(w.x+w.y)*(w.z+w.w);}
#endif
f2 iu=i==0?uBi:vec2(1./dot(U,U),1./dot(W,W)),l=vec2(ay,ax)*(2.*t);f1 u=dot(q,U)*iu.x,v=dot(q,W)*iu.y,su=1./(length(vec2(dot(b,U),dot(a,U))*l)*iu.x+.035),sv=1./(length(vec2(dot(b,W),dot(a,W))*l)*iu.y+.035);f4 w=g(vec4((1.-u)*su,(1.+u)*su,(1.-v)*sv,(1.+v)*sv));return .25*(w.x+w.y)*(w.z+w.w)*at*(1.15-.3*min(1.,u*u+v*v));}
/* direction vue du centre du studio : le reflet part d'un point, les boîtes sont proches */
f3 loin(f3 p,f3 R){f1 b=dot(p,R);return p+R*(sqrt(max(b*b+${(RHO * RHO).toFixed(3)}-dot(p,p),.04))-b);}
/* angle à bon marché : de -2 à 2 sur un tour, juste aux quatre quarts */
f1 quart(f2 e){f1 q=1.-e.x/(abs(e.x)+abs(e.y)+1e-4);return e.y<0.?-q:q;}
void main(){f3 V=H(normalize(uO-vP)),Ng=H(normalize(vN)),N=Ng;if(dot(N,V)<-.02&&abs(vN.z)>.99)N=-N;int ma=vM.x,fi=vM.y;f3 F0=vF.rgb;
#ifdef PLAT
o=vec4(F0*(.1+.4*abs(N.z)),0.);mv=mouvement(vA,vI,dot(vP-uO,uAv));return;
#endif
f1 ru=vF.a,us=clamp(vU,-1.,1.);vec3 dx=dFdx(vL)*PX,dy=dFdy(vL)*PX;f1 px=min(length(abs(dx)+abs(dy)),50.);f3 T,dN=vec3(0.);f1 ax,ay,strie=0.;vec2 uv;float w;bool ac=ma==4||ma==7;
if(fi==1){float r=length(vL.xy)+1e-4;f2 e=vec2(-vL.y,vL.x)/r;T=vX*e.x+vY*e.y+vec3(1e-3);w=r*${(1 / 34).toFixed(6)};uv=vec2(quart(vec2(e.y,-e.x)),w);ax=ru*.2;ay=ru*1.75;}
else if(fi==2){T=normalize(vT+vec3(1e-3,0.,0.));if(abs(T.z)<.9){w=(abs(vN.z)>.7?dot(vL.xy,vec2(-.6,.8)):abs(vL.z)+vL.y*.37)*${(1 / 34).toFixed(6)};uv=vec2(dot(vL,vec3(.31,.2,.12)*${(1 / 90).toFixed(6)}),w);}else{w=dot(vP,cross(N,T))*${(1 / 34).toFixed(6)};uv=vec2(dot(vP,T)*${(1 / 90).toFixed(6)},w);}ax=ru*.4;ay=ru*1.6;}
else if(fi==9){w=length(vT)*14.;T=vT;uv=vec2(dot(normalize(vT),vec3(.31,.2,.12))*.6,w);ax=ru*.24;ay=ru*1.8;}
else if(fi==3){T=normalize(vT+vec3(1e-3,0.,0.));f2 d=normalize(vec2(dot(T,vX),dot(T,vY))+1e-3),n2=vec2(-d.y,d.x);float l=uE*.052,s=dot(vL.xy,n2)/l;f1 fd=.3+.7*smoothstep(l/5.,l/13.,px),k=fract(s)-.5,an=.35+k*1.1*fd;f2 h=n2*cos(an)+d*sin(an);T=vX*h.x+vY*h.y;dN=(vX*vC.x+vY*vC.y)*(.22*smoothstep(.25,1.,px));w=dot(vL.xy,d)*${(1 / 30).toFixed(6)};uv=vec2(s*.12,w-l*(.55*k+.35*k*k)*${(1 / 30).toFixed(6)});ax=ru*.5;ay=ru*1.9;}
else if(fi==4){float l=max(uE*.03,px*14.);vec2 q=vL.xy/l,c=floor(q);f2 fq=q-c,b=vec2(0.);f1 best=-1e3,bo=1.;int cx=int(c.x)&1;/* neuf disques possibles, le plus haut couché l'emporte ; numéros comptés depuis la case, pour rester petits */for(int j=0;j<9;j++){f2 e=vec2(j%3,j/3)-1.;f1 m=float((cx+j%3+1)&1);f2 f=fq-e-vec2(.5,.5+.5*m);f1 k=dot(f,f),h=e.y*3.+m*1.5+e.x*.01;if(k<.52&&h>best){best=h;b=f;bo=k;}}b+=1e-3;f2 e=normalize(vec2(-b.y,b.x));T=vX*e.x+vY*e.y;uv=vec2(quart(b)*.471,length(b)*.7);w=(vL.x+vL.y)*${(1 / 60).toFixed(6)};ax=ru*1.5;ay=ru*2.2;F0*=1.-.22*smoothstep(.40,.52,bo);}
else if(fi==5){float r=length(vL.xy)+1e-4;f2 e=vL.xy/r;T=vX*e.x+vY*e.y;uv=vec2(r*${(1 / 120).toFixed(6)},quart(e)*2.);w=(vL.x+vL.y)*${(1 / 90).toFixed(6)};ax=ru*.45;ay=ru*1.6;}
else{f1 k=fi==6?.42:fi==7?.3:0.;bool pl=k==0.;T=pl?vT+vec3(1e-3,0.,0.):vX;ax=ay=pl?ru*.55:max(k,ru);uv=(pl?vL.xy+vL.zz*.7:vL.xy)*(pl?${(1 / 46).toFixed(6)}:fi==6?${(1 / 26).toFixed(6)}:.025);w=uv.y;}
#ifndef METAL
if(ma>=16)T=vX;
#endif
T=normalize(T);f3 B=cross(N,T);
#ifdef METAL
uv+=vS.x*vec2(.37,.61);bool raye=fi==9||(fi>=1&&fi<=5);
#ifdef SANS_STRIES
N=N+dN;
#else
{float gw=max(abs(dFdx(w)),abs(dFdy(w)))*PX;f1 lg=log2(gw*620.+1e-6),oc0=-clamp(lg,-6.,1.3),of=floor(oc0),fo=oc0-of,tu=raye?0.:3.,xl=max(0.,lg-1.3),e0=exp2(of);f2 kx=max(vec2(1.),floor(exp2(vec2(of,of+1.)*.55)+.5));
#ifdef COURT
 f1 s=0.;/* pièce noyée dans le flou : ses stries y sont perdues */
#else
 f1 s=mix(textureLod(uTu,vec3(uv*vec2(kx.x,e0)+of*.37,tu),xl).r,textureLod(uTu,vec3(uv*vec2(kx.y,e0*2.)+(of+1.)*.37,tu),max(0.,.73-fo)+xl).r,fo)-.5;s=raye?s*3.4+(textureLod(uTu,vec3((vL.xy*.022+vL.zz*.02)*(raye?e0:1.),3.),xl).r-.5)*1.5:s*1.4;s=clamp(s,-1.,1.)*(1.-.7*smoothstep(.7,2.6,px));strie=s;
#endif
 f3 vi=textureLod(uTu,vec3(vL.xy*${(1 / 150).toFixed(6)}+vS.x*.7+vL.z*.01,1.),1.5).rgb;f2 on=textureLod(uTu,vec3(vL.xy*${(1 / 210).toFixed(6)}+vS.x*1.3+vL.z*.013,1.),4.2).rg;
 N=N+dN+(vX*(on.r-.13)+vY*(on.g-.075)*1.6)*(ac?.16:.34)+B*(s*(fi==0?.01:.12-.072*max(0.,us)));
 f1 ta=clamp((vi.r-.12)*2.6,0.,1.);F0*=(1.+((ma==4?.35:.8)*(.22*ta-.14)))*(1.+s*(fi==0?.06:.34));ay*=1.3-.3*ta;ax*=1.5-.5*ta;
 if(ma==1)F0*=mix(.55,1.12,ta);else if(ma==3){f3 g3=textureLod(uTu,vec3(uv*1.7,2.),max(0.,log2(gw*870.))).rgb;F0=mix(F0,g3*vec3(.35,.75,.5),.75);ax=ay=.33+.2*g3.g;}
 else if(ma==5){f1 nv=max(0.,dot(normalize(N),V));F0=mix(vec3(.05,.018,.12),F0,smoothstep(.25,.9,nv+.15*(vi.g-.3)));F0=mix(F0,vec3(.01,.07,.19),.3*ta);}
 if(us>0.){F0+=(F0*.35+.05)*us;ax=mix(ax,.20,us);ay=mix(ay,.26,us);}else{F0*=1.+vec3(.64,.73,.80)*us;ax*=1.-us*.8;ay*=1.-us*.8;}}
#endif
if(fi==8){f2 q=vec2(atan(vN.z,dot(vN,cross(T,vec3(0.,0.,1.))))*3.2,dot(vL.xy,normalize(vec2(.02,1.)))/(vS.y*.016));f2 c=floor(q);q.x+=.5*mod(c.y,2.);f2 f=fract(q)-.5;f1 h=1.-smoothstep(.2,.62,length(f*vec2(1.,1.2)));N=normalize(N)+(T*f.y+cross(N,T)*f.x)*(.5*step(px,vS.y*.006));F0*=.5+1.1*h;ax=ay=.26;}
#endif
N=H(normalize(N));{f1 dn=min(.35,.45*PX*length(fwidth(vN)));dn*=dn;ax=sqrt(ax*ax+dn);ay=sqrt(ay*ay+dn);}
f1 nv=max(dot(N,V),.02);f3 R=N*(2.*dot(N,V))-V;R=H(normalize(R+N*(max(0.,-dot(R,Ng))*1.1)));B=normalize(cross(N,T));T=cross(B,N);
/* ce qui passe au-dessus (deux largeurs), puis le long du reflet (deux distances) : quatre prises dans la carte des hauteurs, comptées ensemble */
f3 pc=H((vP-uSt.xyz)/uSt.w);f1 oc=1.,br=0.;
#ifndef SANS_OCCLUSION
{f3 Na=normalize(Ng+vec3(0.,0.,.55));float e=uE*.02,l0=log2(max(1.,e*uHt)),ez=e*uHz.y,z0=(vP.z-uHz.x)*uHz.y;vec2 ex=e*uZo.zw,h0=(vP.xy-uZo.xy)*uZo.zw+.5;f3 a=Ng*.12;
 vec2 m0=textureLod(uHa,h0+Na.xy*ex*.7,max(0.,l0-.4)).rg,m1=textureLod(uHa,h0+Na.xy*ex*5.,l0+2.3).rg,m2=textureLod(uHa,h0+(a.xy+R.xy*1.3)*ex,max(0.,l0-1.+ay*2.)).rg,m3=textureLod(uHa,h0+(a.xy+R.xy*6.)*ex,l0+.5+ay*3.).rg;
 vec4 mx=vec4(m0.x,m1.x,m2.x,m3.x),va=max(vec4(m0.y,m1.y,m2.y,m3.y)-mx*mx,0.);f4 k=(mx-z0-vec4(Na.z*.7,Na.z*5.,a.z+R.z*1.3,a.z+R.z*6.)*ez)/(sqrt(va)+1.4*uHz.y);k=clamp(k*.6993-.0839,0.,1.);k=k*k*(3.-2.*k);oc=(1.-.5*k.x)*(1.-.55*k.y);if(Ng.z<-.3)oc*=.45;br=max(k.z,k.w*.93);}
#endif
f1 om=smoothstep(-.12,.22,dot(Ng,uLd));
#ifndef SANS_OMBRE
if(om>0.){vec3 s=mat3(uVL)*(vP+Ng*(uTx*1.6))*.5+uVL[3].xyz*.5+.5;f2 bo=abs(s.xy-.5);if(max(bo.x,bo.y)<.498){s.z-=.0008;vec2 e=vec2(1.9,.76)/uOt;
#ifdef COURT
om*=texture(uOm,s);}}
#else
om*=.25*(texture(uOm,s+vec3(e,0.))+texture(uOm,s+vec3(-e.y,e.x,0.))+texture(uOm,s-vec3(e,0.))+texture(uOm,s+vec3(e.y,-e.x,0.)));}}
#endif
#endif
f1 nl=max(0.,dot(N,uLd));
f1 pf=clamp((uHz.x+1./uHz.y-vP.z)/(uE*.8),0.,1.),fa=1.-.67*smoothstep(.25,1.3,length(pc.xy-vec2(-.22,.16))),kp=fa*(1.-.42*pf);f3 cle=uBl[0]*(.36*kp);
/* les cinq autres boîtes : une seule prise, dans la table si le métal est brossé, dans le cube s'il est poli */
f3 Rl=normalize(loin(pc,R));f2 b5;
#ifdef SANS_TABLE
b5=vec2(.1);f3 fd=vec3(.5);
#else
#ifdef METAL
if(ay>1.7*ax){f3 U=vec3(Rl.z,0.,-Rl.x),W=cross(Rl,U);f3 al=abs(Rl);f2 q=Rl.xy/(al.x+al.y+al.z);if(Rl.z<0.)q=(1.-abs(q.yx))*vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.);f1 u=dot(B,U),v=dot(B,W);if(v<0.)u=-u;f4 t=texture(uTa,vec3(q*.5+.5,.5-.5*u/(abs(u)+abs(v)+1e-4)));b5=max(mix(t.rg,t.ba,clamp((ay-.25)*4.,-.3,1.3)),vec2(0.));}else
#endif
b5=textureLod(uCb,Rl,max(0.,log2(max(ax,ay)*66.))).rg;
f3 fd=b5.y*mix(uDf,uD3,smoothstep(-.4,.4,Rl.x));
#ifdef METAL
/* loin du centre (fond de la cathédrale, grandes roues des bords), les deux longues boîtes froides sont trop proches pour la table : calcul exact */
{f1 k=smoothstep(.25,.45,max(-pc.z,length(pc.xy)-.8));if(k>0.)fd=mix(fd,uDf*boite(2,pc,R,T,B,ax,ay)+uD3*(uW3*boite(3,pc,R,T,B,ax,ay)),k);}
#endif
#endif
f1 a5=(1.-br)*mix(1.,oc,.45);f3 tk=ac?mix(vec3(1.),vec3(.98,1.12,1.42),uCh):vec3(1.),tf=(ac?vec3(1.25,.98,.66):vec3(1.))*(1.-vec3(.2,.3,.45)*pf*uCh);
f3 sp=tk*uBl[0]*(LAMPE*(om*.88+.12)*(1.-.45*br)*kp)+a5*(tk*uDv*(b5.x*(1.-.25*pf))+tf*fd*mix(1.,oc,.35*pf));
f3 en=textureLod(uCe,R,min(6.,1.6+ax*8.+ay*3.5)).rgb*.95;en=mix(vec3(dot(en,vec3(.4,.45,.15))),en,.72);f3 voisin=vec3(.075,.036,.011)*(.3+.7*oc)*(1.+2.*en);en=mix(en*.62,voisin,br*.8)*(.35+.65*oc);
f1 ras=pf*(.35+.65*oc)*(.35+.65*smoothstep(.15,.95,abs(pc.x)));f3 rz=mix(vec3(.62,.46,.28),vec3(.36,.38,.44),smoothstep(-.5,.7,pc.x))*(ras*(.45+.55*abs(N.x))*(1.-uCh));
f3 col;f1 fr=1.-nv;fr*=fr*fr*fr*fr;
#ifdef METAL
{f3 Fr=F0+(1.-F0)*(fr*.8),di=cle*(nl*om*(fi==6?.05:.004))+vec3(.004)*oc;col=Fr*(sp+en*.9+di+rz*(.6+.42*strie));}
#else
if(false){}
//AUTRE
#endif
if(fi==0||fi==2)col*=1.-.72*smoothstep(.3,1.3,px/vS.z)*(1.-smoothstep(.35,.85,abs(vN.z)));float zz=dot(vP-uO,uAv);f1 coc=(zz-uFo.x)/max(zz,1e-3);coc=clamp(sign(coc)*max(0.,abs(coc)-.10)*uFo.y,-1.,1.);col=min(col,vec3(40.));o=vec4(col/(1.+max(col.r,max(col.g,col.b))),coc);
#ifdef TEMPS
mv=mouvement(vA,vI,zz);
#endif
}`;
/* finition en deux temps */
const FS_COMPO = (DEC) => DEC + `in vec2 v;out vec4 o;uniform sampler2D s,f;uniform float rm,ec;uniform vec2 t;
vec3 ton1(vec3 x){vec3 a=x*(x*2.51+.03),b=x*(x*2.43+.59)+.14;return clamp(a/b,0.,1.);}
vec3 ton(vec3 x){x*=ec;float m=max(x.r,max(x.g,x.b))+1e-5;return mix(ton1(x),x/m*ton1(vec3(m)).r,.72);}
#ifdef TEMPS
/* une pièce trop rapide pour l'historique, ou qui glisse devant une autre, garde des contours en escalier : on les lisse ici, et seulement là */
uniform sampler2D mv;vec3 P(vec2 q){return ton(D(texture(s,q)).rgb);}
vec3 lisser(vec3 M){const vec3 w=vec3(.3,.55,.15);vec3 NO=P(v+t*vec2(-1.,1.)),NE=P(v+t),SO=P(v-t),SE=P(v+t*vec2(1.,-1.));float m=sqrt(dot(M,w)),n=sqrt(dot(NO,w)),q=sqrt(dot(NE,w)),p=sqrt(dot(SO,w)),r=sqrt(dot(SE,w)),mi=min(m,min(min(n,q),min(p,r))),ma=max(m,max(max(n,q),max(p,r)));if(ma-mi<max(.04,ma*.12))return M;
vec2 d=vec2(-((n+q)-(p+r)),(n+p)-(q+r));d=clamp(d/(min(abs(d.x),abs(d.y))+max((n+q+p+r)*.03,.006)),-8.,8.)*t;vec3 A=.5*(P(v-d/6.)+P(v+d/6.)),B=A*.5+.25*(P(v-d*.5)+P(v+d*.5));float l=sqrt(dot(B,w));return l<mi||l>ma?A:B;}
#endif
void main(){vec4 a=texture(s,v);vec3 c=ton(D(a).rgb);
#ifdef TEMPS
{ivec2 i=ivec2(gl_FragCoord.xy),e=textureSize(mv,0)-1;vec3 m=texelFetch(mv,i,0).xyz;vec2 g=vec2(0.);float k=fract(m.z);for(int j=0;j<4;j++){vec3 q=texelFetch(mv,clamp(i+ivec2((j&1)*2-1,(j&2)-1),ivec2(0),e),0).xyz;k=min(k,fract(q.z));g=max(g,abs(q.xy-m.xy));}if(k<.5||max(g.x*float(e.x),g.y*float(e.y))>.2)c=lisser(c);}
#endif
if(rm>0.){vec2 e=t*1.6;vec4 b=(texture(f,v+e)+texture(f,v-e)+texture(f,v+vec2(e.x,-e.y))+texture(f,v+vec2(-e.x,e.y)))*.25;float k=smoothstep(.45,1.6,max(max(a.a,0.),b.a)*rm);if(k>0.)c=mix(c,ton(b.rgb),k);}
vec2 q=v-.5;c*=1.-.45*smoothstep(.3,1.,length(q*vec2(1.15,1.)));c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.5);o=vec4(c,1.);}`;
const FS_NET = `in vec2 v;out vec4 o;uniform sampler2D s;uniform float uG;uniform vec2 t;
void main(){vec3 M=texture(s,v).rgb,NO=texture(s,v+t*vec2(-.8,.8)).rgb,NE=texture(s,v+t*.8).rgb,SO=texture(s,v-t*.8).rgb,SE=texture(s,v+t*vec2(.8,-.8)).rgb;const vec3 w=vec3(.3,.55,.15);float m=dot(M,w),n=dot(NO,w),q1=dot(NE,w),p=dot(SO,w),r=dot(SE,w),mi=min(m,min(min(n,q1),min(p,r))),ma=max(m,max(max(n,q1),max(p,r)));vec3 c;
if(ma-mi>max(.06,ma*.14)){vec2 d=vec2(-((n+q1)-(p+r)),(n+p)-(q1+r));float x=1./(min(abs(d.x),abs(d.y))+max((n+q1+p+r)*.03,.006));d=clamp(d*x,-5.,5.)*t;vec3 A=.5*(texture(s,v-d/6.).rgb+texture(s,v+d/6.).rgb),B=A*.5+.25*(texture(s,v-d*.5).rgb+texture(s,v+d*.5).rgb);float l=dot(B,w);c=l<mi||l>ma?A:B;c+=(c-(NO+NE+SO+SE)*.25)*.18;}else c=M+(M-(NO+NE+SO+SE)*.25)*.75;
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uG)*43758.5453)-.5)*.010;o=vec4(c,1.);}`;
/* après la remontée temporelle les bords sont déjà lisses : un peu de netteté et le grain */
const FS_POLI = `in vec2 v;out mediump vec4 o;uniform mediump sampler2D s;uniform float uG;uniform mediump float uK;uniform vec2 t;
void main(){mediump vec3 M=texture(s,v).rgb,A=texture(s,v+t*vec2(-1.,0.)).rgb,B=texture(s,v+t*vec2(1.,0.)).rgb,C=texture(s,v+t*vec2(0.,-1.)).rgb,E=texture(s,v+t*vec2(0.,1.)).rgb,lo=min(min(A,B),min(C,E)),hi=max(max(A,B),max(C,E)),c=M+(M-(A+B+C+E)*.25)*uK;c=clamp(c,min(M,lo)-.02,max(M,hi)+.02);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uG)*43758.5453)-.5)*.010;o=vec4(c,1.);}`;
V.preparer = (gl, X) => { const S = X.SOURCES, F = S.FS_METAL, coupe = (a, b) => F.slice(F.indexOf(a), F.indexOf(b)), boite = coupe('/* une boîte à lumière vue', 'vec3 reflets(vec3 R');
  /* émail, pierres, bois, images : la même recette que l'original, les boîtes du fond et les reflets larges lus dans le cube */
  let autre = coupe('else{vec2 l3=normalize', 'if(ma==12){col=') + 'if(ma==12)col=(sp+en*.5)*(.04+.96*fr);'; const change = (a, b) => { if (!autre.includes(a)) throw new Error('vif : ' + a.slice(0, 40)); autre = autre.split(a).join(b); };
  change('for(int i=0;i<3;i++)sg+=uBl[i]*boite(i,vP,R,T,B,.34,.34)*(i==0?om:oc);', 'if(gold>.01){vec2 b3=textureLod(uCb,Rl,4.5).rg;sg=uBl[0]*(boite(0,vP,R,T,B,.34,.34)*om)+(uDv*b3.x+mix(uDf,uD3,smoothstep(-.4,.4,Rl.x))*b3.y)*oc;}');
  change('w1=boite(5,vP,Rv,vX,vY,.12,.12),w2=boite(3,vP,Rv,vX,vY,.2,.2)+boite(2,vP,Rv,vX,vY,.2,.2);', 'w1=0.,w2=0.;{vec2 b3=textureLod(uCb,loin(pc,Rv),3.7).rg;w1=min(1.,b3.x*4.5);w2=b3.y;}');
  const place = (a, b) => { if (!autre.includes(a)) throw new Error('vif : ' + a.slice(0, 40)); autre = autre.split(a).join(b); }; place(',vP,', ',pc,'); place('uBc[2]-vP', 'uBc[2]-pc');
  /* images et émaux : l'étage de texture est choisi pour l'écran, pas pour le calcul réduit */
  place('texture(uIm,vec3(q,float(ma-16)))', 'texture(uIm,vec3(q,float(ma-16)),BI)'); place('texture(uTu,vec3(vL.xy/vS.y*1.1,9.))', 'texture(uTu,vec3(vL.xy/vS.y*1.1,9.),BI)'); place('texture(uTu,vec3(vec2(vL.x+vL.y*.03,vL.y*3.)/uE*.9,10.))', 'texture(uTu,vec3(vec2(vL.x+vL.y*.03,vL.y*3.)/uE*.9,10.),BI)'); place('dFdx(vL.xy)/vS.y*.8,dFdy(vL.xy)/vS.y*.8', 'dx.xy/vS.y*.8,dy.xy/vS.y*.8');
  V.boite = boite; const demi = V.demi ? '#define DEMI\n' : '', src = demi + FS().replace('//AUTRE', () => autre.replace(/float /g, 'f1 ').replace(/vec3 /g, 'f3 ')); V.src = src;
  const vs = '#define VIF\n' + S.VS_METAL, t = '#define TEMPS\n', m = '#define METAL\n', deux = (d) => [RO.lancer(gl, t + vs, t + m + d + src, 'métal vif, temps'), RO.lancer(gl, t + vs, t + d + src, 'émail vif, temps')], P = V.P;
  for (const [n, f] of [['metal', () => RO.programme(gl, vs, m + src, 'métal vif')], ['autre', () => RO.programme(gl, vs, src, 'émail vif')], ['compo', () => RO.programme(gl, RO.VS_PLEIN, FS_COMPO(S.DEC), 'compo')], ['net', () => RO.programme(gl, RO.VS_PLEIN, FS_NET, 'net')]]) RO.paresseux(P, n, f);
  /* essais : le même métal, une partie en moins (SANS_OMBRE, SANS_OCCLUSION, SANS_STRIES, SANS_LAMPE, SANS_TABLE, PLAT) */
  const variantes = {}; V.variante = (d) => variantes[d] || (variantes[d] = (() => { const [a, b] = deux('#define ' + d + '\n'); return { metalT: a(), autreT: b() }; })());
  if (globalThis.TEMPS) { const [a, b] = deux(''), c = RO.lancer(gl, RO.VS_PLEIN, t + FS_COMPO(S.DEC), 'compo, temps'), k = RO.lancer(gl, t + vs, t + m + '#define COURT\n' + src, 'métal vif, court'), e = RO.lancer(gl, RO.VS_PLEIN, FS_POLI, 'poli'); return () => { P.metalT = a(); P.autreT = b(); P.compoT = c(); P.poli = e(); P.court = k(); }; } return () => {}; };
}
