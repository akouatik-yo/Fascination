/* Remontée temporelle — brique autonome (aucune dépendance) : la scène est calculée petite, décalée à chaque image d'une fraction de point, et les images s'accumulent à la définition de l'écran.
   Chaque point apporte son vrai mouvement et le numéro de sa pièce : l'historique suit la pièce, et il est jeté là où une autre pièce vient d'apparaître.
     const T = TEMPS.creer(gl);
     T.tailler(l, h, L, H)      tailles du calcul et de l'image accumulée ; renvoie vrai si l'historique repart de zéro
     T.decaler(P)               ajoute à la matrice de projection (colonnes, déjà remplie) le décalage de cette image ; à appeler une fois par image. T.jx, T.jy : le décalage, en points du calcul
     T.mv                       texture RGBA16F à poser en sortie 1 du dessin : xy = déplacement en fraction d'écran depuis l'image d'avant (SANS décalage), z = numéro de la pièce (entier, 0 à 255) + confiance (0 à 0,875, par huitièmes : 0 = ne rien garder de l'image d'avant), w = profondeur (plus petit = plus proche)
     T.suivre(couleur)          couleur = texture l × h, déjà passée à l'écran (valeurs de 0 à 1) ; renvoie la texture L × H accumulée
     T.oublier()                changement de scène ; T.jeter()
   Dans le nuanceur de la scène : TEMPS.GLSL (vec4 mouvement(vec3 avant, float piece, float prof)) ; avant = xyw de la position d'avant à l'écran, passée par sommet ; T.poser(programme) règle uTeA. */
'use strict';
{
const TEMPS = (globalThis.TEMPS = globalThis.TEMPS || {});
TEMPS.GLSL = 'uniform vec4 uTeA;vec4 mouvement(highp vec3 a,float id,float z){return vec4(gl_FragCoord.xy*uTeA.xy-uTeA.zw-(a.xy/a.z*.5+.5),id,z);}\n';
const VS = '#version 300 es\nout vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0.,1.);}';
const TETE = `#version 300 es
precision highp float;in vec2 v;
#define f1 mediump float
#define f3 mediump vec3
f3 Y(f3 x){return vec3(dot(x,vec3(.25,.5,.25)),.5*(x.r-x.b)+.5,dot(x,vec3(-.25,.5,-.25))+.5);}
f3 Z(f3 y){y.yz-=.5;f1 t=y.x-y.z;return vec3(t+y.y,y.x+y.z,t-y.y);}
`;
/* 1. à la taille du calcul : mouvement du voisin le plus proche de l'œil, confiance (même pièce au même endroit une image plus tôt ?), bornes des couleurs voisines. c = image, m = mouvements, a = mouvements d'avant */
const FS_VOISINS = TETE + `layout(location=0)out vec4 o;layout(location=1)out mediump vec4 L0;layout(location=2)out mediump vec4 L1;uniform mediump sampler2D c;uniform sampler2D m,a;uniform vec4 uT;
void main(){ivec2 i=ivec2(gl_FragCoord.xy),mx=ivec2(uT.xy)-1;f3 m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);vec4 mv=vec4(0.,0.,0.,1e9);float mc=0.,va=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(i+ivec2(x,y),ivec2(0),mx);f3 k=Y(texelFetch(c,q,0).rgb);vec4 g=texelFetch(m,q,0);m1+=k;m2+=k*k;lo=min(lo,k);hi=max(hi,k);if(g.w<mv.w)mv=g;va=max(va,max(abs(g.x),abs(g.y)));}
vec4 ce=texelFetch(m,i,0);mc=floor(ce.z);if(floor(mv.z)==mc)mv=ce;/* le voisin ne compte qu'au bord d'une autre pièce : ailleurs, le mouvement exact du point */
m1/=9.;f3 g=max(sqrt(max(m2/9.-m1*m1,0.))*2.,vec3(.006));L0=vec4(max(m1-g,lo-g*.25),1.);L1=vec4(min(m1+g,hi+g*.25),1.);
vec2 av=(v-mv.xy)*uT.xy;ivec2 j=ivec2(floor(av));float ok=0.,vm=0.,id=floor(mv.z);for(int k=0;k<5;k++){ivec2 e=k==0?ivec2(0):ivec2((k&1)*2-1,(k&2)-1);vec3 r=texelFetch(a,clamp(j+e,ivec2(0),mx),0).xyz;float w=floor(r.z);if(w==id||w==mc)ok=1.;vm=max(vm,max(abs(r.x),abs(r.y)));}
float fixe=max(va,vm)*uT.x<.25?1.:0.;o=vec4(mv.xy,max(ok,fixe)*min(1.,fract(mv.z)*8./7.),fixe*.8);/* w : ici rien ne bouge, ni maintenant ni juste avant : les traits plus fins qu'un point du calcul (aiguilles, graduations, étoiles) ne sont vus qu'une image sur deux ou trois, il ne faut pas que leurs voisins les effacent */}`;
/* 2. à la taille de l'écran : l'image d'avant déplacée, ramenée entre les bornes, plus un peu de l'image neuve. h = historique (alpha : nombre d'images déjà réunies / uN) */
const FS = TETE + `out vec4 o;uniform mediump sampler2D c,a,b,h;uniform sampler2D m;uniform vec4 uT,uL;uniform vec2 uJ;uniform float uN,uV,uG;
void main(){vec2 p=v*uT.xy+uJ,f=fract(p)-.5;ivec2 i=clamp(ivec2(floor(p)),ivec2(0),ivec2(uT.xy)-1);vec4 mv=texelFetch(m,i,0);{vec2 l=texture(m,p*uT.zw).xy,e=abs(l-mv.xy)*uL.xy;if(max(e.x,e.y)<.6)mv.xy=l;}/* une roue qui tourne : la vitesse change d'un point à l'autre */vec2 av=v-mv.xy,d=abs(mv.xy)*uL.xy;mediump vec4 A=vec4(0.);
if(mv.z>0.&&all(greaterThan(av,vec2(0.)))&&all(lessThan(av,vec2(1.)))){
 if(max(d.x,d.y)<.04)A=texelFetch(h,ivec2(gl_FragCoord.xy),0);/* rien n'a bougé : le même point */
 else{/* relu en courbe (Catmull-Rom, cinq prises) : un historique déplacé cent fois reste net */
  vec2 P=av*uL.xy,C=floor(P-.5)+.5,t=P-C,t2=t*t,t3=t2*t,w0=t2-.5*(t3+t),w1=1.5*t3-2.5*t2+1.,w3=.5*(t3-t2),w2=1.-w0-w1-w3,w12=w1+w2,c12=(C+w2/w12)*uL.zw,c0=(C-1.)*uL.zw,c3=(C+2.)*uL.zw;mediump vec4 M=texture(h,c12);
  A=M*(w12.x*w12.y)+texture(h,vec2(c0.x,c12.y))*(w0.x*w12.y)+texture(h,vec2(c3.x,c12.y))*(w3.x*w12.y)+texture(h,vec2(c12.x,c0.y))*(w12.x*w0.y)+texture(h,vec2(c12.x,c3.y))*(w12.x*w3.y);A/=w12.x*w12.y+(w0.x+w3.x)*w12.y+w12.x*(w0.y+w3.y);A.a=M.a;}}
f1 n=min(A.a*uN,mix(uN,5.,smoothstep(1.,6.,max(d.x,d.y))))*uV*mv.z;/* relire un historique déplacé l'adoucit un peu à chaque fois : plus ça bouge, moins on en garde */f3 H=Y(max(A.rgb,0.)),K;if(mv.w<.01&&max(d.x,d.y)<.5)n=min(n,5.);/* immobile, mais quelque chose vient de passer à côté : les bornes restent strictes une dizaine d'images */
K=mix(clamp(H,texture(a,p*uT.zw).rgb,texture(b,p*uT.zw).rgb),H,mv.w*smoothstep(6.,10.,n));n*=1.-.75*smoothstep(.02,.25,length(K-H));
/* l'image neuve : le point calculé le plus proche si l'historique est fourni, un fondu entre voisins s'il est jeune */
vec2 q=sign(f)*smoothstep(.2,.8,abs(f));f3 s=texture(c,(p-f+mix(f,q,.3+.7*smoothstep(.5,5.,n)))*uT.zw).rgb;
vec2 e=f*uL.xy*uT.zw;f1 dn=max(exp(-1.1*dot(e,e)),.06),al=dn/(n+dn);if(n<.5)al=max(al,1.-n*2.);
f3 r=mix(Z(K),s,al);r+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uG)*43758.5453)-.5)/255.;o=vec4(r,min(n+dn,uN)/uN);}`;
TEMPS.SOURCES = { voisins: FS_VOISINS, suivre: FS };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
TEMPS.creer = (gl) => {
  const faire = (fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('temps ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join()); const u = {}; for (const n of ['c', 'm', 'a', 'b', 'h', 'uT', 'uL', 'uJ', 'uN', 'uV', 'uG']) u[n] = gl.getUniformLocation(p, n); return { p, u }; };
  const texture = (l, h, filtre, format) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format || gl.RGBA16F, l, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filtre); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const prog = faire(FS), vois = faire(FS_VOISINS), vao = gl.createVertexArray(), T = { jx: 0, jy: 0, n: 0, NM: 14 }; let mvs = [], hs = [], fs = [], vs = [], fv = null, k = 0, vide = true; const relier = (ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  T.jeter = () => { mvs.concat(hs, vs).forEach((t) => gl.deleteTexture(t)); fs.forEach((f) => gl.deleteFramebuffer(f)); if (fv) gl.deleteFramebuffer(fv); mvs = []; hs = []; fs = []; vs = []; fv = null; T.l = 0; };
  T.oublier = () => { vide = true; };
  T.tailler = (l, h, L, H) => { if (T.l === l && T.h === h && T.L === L && T.H === H) return false; const memeH = T.L === L && T.H === H && hs.length; if (!memeH) { T.jeter(); hs = [0, 1].map(() => texture(L, H, gl.LINEAR, gl.RGBA8)); fs = hs.map((t) => relier([t])); } mvs.concat(vs).forEach((t) => gl.deleteTexture(t)); if (fv) gl.deleteFramebuffer(fv); mvs = [0, 1].map(() => texture(l, h, gl.NEAREST)); vs = [gl.RGBA16F, gl.RGBA8, gl.RGBA8].map((f) => texture(l, h, gl.LINEAR, f)); fv = relier(vs); Object.assign(T, { l, h, L, H }); vide = true; T.mv = mvs[k]; return true; };
  T.decaler = (P) => { T.n = (T.n % 32) + 1; T.jx = halton(T.n, 2) - 0.5; T.jy = halton(T.n, 3) - 0.5; if (T.fixe) T.jx = T.jy = 0; T.ajouter(P); k ^= 1; T.mv = mvs[k]; return T; };
  T.ajouter = (P) => { P[8] -= T.jx * 2 / T.l; P[9] -= T.jy * 2 / T.h; }; // le même décalage, pour une autre matrice de projection de la même image
  const v4 = new Float32Array(4); T.poser = (p) => { v4[0] = 1 / T.l; v4[1] = 1 / T.h; v4[2] = T.jx / T.l; v4[3] = T.jy / T.h; gl.uniform4fv(p.u.uTeA, v4); };
  const passe = (p, f, l, h, T4) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, l, h); gl.useProgram(p.p); T4.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], i); }); gl.uniform4f(p.u.uT, T.l, T.h, 1 / T.l, 1 / T.h); };
  T.suivre = (couleur) => { const u = prog.u; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vao);
    passe(vois, fv, T.l, T.h, [['c', couleur], ['m', mvs[k]], ['a', mvs[k ^ 1]]]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    passe(prog, fs[k], T.L, T.H, [['c', couleur], ['m', vs[0]], ['a', vs[1]], ['b', vs[2]], ['h', hs[k ^ 1]]]); gl.uniform4f(u.uL, T.L, T.H, 1 / T.L, 1 / T.H); gl.uniform2f(u.uJ, T.jx, T.jy); gl.uniform1f(u.uN, T.NM); gl.uniform1f(u.uV, vide ? 0 : 1); gl.uniform1f(u.uG, T.n * 1.37); vide = false; gl.drawArrays(gl.TRIANGLES, 0, 3); return hs[k]; };
  return T; };
}
