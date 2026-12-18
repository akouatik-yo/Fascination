// Abysses — WebGL : compilation (shader, program, attribs), cibles de rendu (makeTarget, freeTarget), nuanceurs communs
// (FSH, PSRD = psrdnoise 2-D, tissus VS_T/FS_T, points VS_P/FS_P, plein écran VS_Q), lumières vivantes (lights, giveLight, lightField),
// halo (FS_B), brume des faisceaux (pHaze, mistPass), composition finale (FS_C, bindBackdrop), programmes pT pP pB pC,
// définition adaptative et cibles (DPR, rs, rsCap, RSMIN, T, resize).
// Dépend de : abysses-amorce.js (gl, canvas), abysses-outils.js. Lit à l'exécution l'état de abysses-etat.js (quality, cam, velocity…).
'use strict';

function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('Shader : '+gl.getShaderInfoLog(s));return s;}
function program(vs,fs,attr){const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs.replace(/smoothstep\(/g,'sst(')));   // sst : smoothstep défini aussi pour des bornes inversées
  attr.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Programme : '+gl.getProgramInfoLog(p));
  const u={};return {p,loc:n=>(n in u)?u[n]:(u[n]=gl.getUniformLocation(p,n))};}
function attribs(n){for(let i=0;i<6;i++){if(i<n)gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i);}}
const depthExtension=gl.getExtension('WEBGL_depth_texture');
function makeTarget(w,h,depth){
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  let z=null,rb=null;
 if(depth&&depthExtension){
  z=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,z);
  for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_SHORT,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteTexture(z);z=null}
 }
 if(depth&&!z){rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
  return {tex,fb,rb,w,h,z};
}
function freeTarget(t){if(!t)return;gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.fb);if(t.rb)gl.deleteRenderbuffer(t.rb);if(t.z)gl.deleteTexture(t.z);}
const FSH=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
float sst(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.0,1.0); return t*t*(3.0-2.0*t); }
`;
// psrdnoise (c) Stefan Gustavson and Ian McEwan, ver. 2021-12-02, published under the MIT license:
// https://github.com/stegu/psrdnoise/   — version 2-D « min », reproduite sans modification.
const PSRD=`
float psrdnoise(vec2 x, vec2 period, float alpha, out vec2 gradient)
{
  vec2 uv = vec2(x.x+x.y*0.5, x.y);
  vec2 i0 = floor(uv), f0 = fract(uv);
  float cmp = step(f0.y, f0.x);
  vec2 o1 = vec2(cmp, 1.0-cmp);
  vec2 i1 = i0 + o1, i2 = i0 + 1.0;
  vec2 v0 = vec2(i0.x - i0.y*0.5, i0.y);
  vec2 v1 = vec2(v0.x + o1.x - o1.y*0.5, v0.y + o1.y);
  vec2 v2 = vec2(v0.x + 0.5, v0.y + 1.0);
  vec2 x0 = x - v0, x1 = x - v1, x2 = x - v2;
  vec3 iu, iv, xw, yw;
  if(any(greaterThan(period, vec2(0.0)))) {
    xw = vec3(v0.x, v1.x, v2.x);
    yw = vec3(v0.y, v1.y, v2.y);
    if(period.x > 0.0)
    xw = mod(vec3(v0.x, v1.x, v2.x), period.x);
    if(period.y > 0.0)
      yw = mod(vec3(v0.y, v1.y, v2.y), period.y);
    iu = floor(xw + 0.5*yw + 0.5); iv = floor(yw + 0.5);
  } else {
    iu = vec3(i0.x, i1.x, i2.x); iv = vec3(i0.y, i1.y, i2.y);
  }
  vec3 hash = mod(iu, 289.0);
  hash = mod((hash*51.0 + 2.0)*hash + iv, 289.0);
  hash = mod((hash*34.0 + 10.0)*hash, 289.0);
  vec3 psi = hash*0.07482 + alpha;
  vec3 gx = cos(psi); vec3 gy = sin(psi);
  vec2 g0 = vec2(gx.x, gy.x);
  vec2 g1 = vec2(gx.y, gy.y);
  vec2 g2 = vec2(gx.z, gy.z);
  vec3 w = 0.8 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2));
  w = max(w, 0.0); vec3 w2 = w*w; vec3 w4 = w2*w2;
  vec3 gdotx = vec3(dot(g0, x0), dot(g1, x1), dot(g2, x2));
  float n = dot(w4, gdotx);
  vec3 w3 = w2*w; vec3 dw = -8.0*w3*gdotx;
  vec2 dn0 = w4.x*g0 + dw.x*x0;
  vec2 dn1 = w4.y*g1 + dw.y*x1;
  vec2 dn2 = w4.z*g2 + dw.z*x2;
  gradient = 10.9*(dn0 + dn1 + dn2);
  return 10.9*n;
}
`;
// — Tissus : un seul programme pour tous les maillages (gel translucide, parties opaques, rubans) —
const VS_T=`
attribute vec3 aPos; attribute vec3 aNrm; attribute float aEmis; attribute vec2 aUv; attribute vec3 aCol; attribute float aOpa;
uniform mat4 uVP;
varying vec3 vPos; varying vec3 vNrm; varying vec2 vUv; varying vec3 vCol; varying float vOpa; varying float vEmis;
void main(){ vPos=aPos; vNrm=aNrm; vUv=aUv; vCol=aCol; vOpa=aOpa; vEmis=aEmis; gl_Position=uVP*vec4(aPos,1.0); }
`;
const FS_T=FSH+`
varying vec3 vPos; varying vec3 vNrm; varying vec2 vUv; varying vec3 vCol; varying float vOpa; varying float vEmis;
uniform vec3 uCam; uniform vec3 uLampPos[2]; uniform vec3 uLampCol[2]; uniform vec3 uLampDir;
uniform vec4 uBio[4]; uniform vec3 uBioCol[4];
uniform vec3 uEmisCol; uniform vec4 uGel; uniform vec4 uPat; uniform vec3 uAbs;
uniform float uTime; uniform float uEmisOnly;uniform float uReach,uVisibility;
`+PSRD+`
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 spectrum(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }
// Projecteur : atténuation géométrique + absorption de l'eau sur l'aller-retour (le rouge s'éteint le premier)
vec3 lampAt(vec3 lp, vec3 lc, float dCam, out vec3 L){
  L=lp-vPos; float dl=length(L); L/=dl;
  return lc*exp(-uAbs*(dl+dCam)*uReach)/(1.0+0.041*dl*dl*uReach*uReach);
}
// Diffusion : surface opaque classique, ou gel éclairé des deux côtés avec lobe de contre-jour
float wrapDiff(float ndl, float tr, vec3 Vv, vec3 L){
  return mix(max(ndl,0.0),0.3+0.7*abs(ndl),tr)+tr*1.6*pow(max(dot(-Vv,L),0.0),4.0);
}
void main(){
  vec3 Vv=uCam-vPos; float dCam=length(Vv); Vv/=dCam;
  vec3 N=normalize(vNrm);
  float nv=dot(N,Vv);
  float inner=step(nv,0.0);
  vec3 Nf=N*(1.0-2.0*inner);
  float andv=abs(nv);
  vec3 alb=vCol; float opa=vOpa; float tex=1.0; float em=1.0; float cut=1.0; vec3 irid=vec3(0.0);
  float lod=clamp(2.5/dCam,0.0,1.0);
  vec2 g;
  int pt=int(uPat.x+0.5);
  if(pt==1){
    // Ombrelle d'Atolla : fibres radiaires, muscle coronal annulaire, découpe des lappets
    float n=psrdnoise(vec2(vUv.x*44.0,vUv.y*10.0),vec2(44.0,0.0),0.3*uTime,g);
    float fr=0.5+0.5*sin(vUv.x*6.28318*176.0+2.5*n);
    float fc=0.5+0.5*sin(vUv.y*260.0+2.0*n);
    float ring=uPat.w*smoothstep(0.55,0.6,vUv.y)*(1.0-smoothstep(0.78,0.83,vUv.y));
    float fib=mix(fr,fc,ring);
    float zone=smoothstep(0.40,0.52,vUv.y);
    tex=1.0+0.22*n+uPat.z*lod*zone*(fib-0.45)*1.5;
    float t=clamp((vUv.y-uPat.y)/(1.0-uPat.y),0.0,1.0);
    float a=abs(fract(vUv.x*44.0)-0.5)*2.0;
    float w=0.97*sqrt(1.0-0.9*t*t);
    cut=mix(1.0,smoothstep(w+0.06,w-0.06,a),step(0.001,t));
    em=0.25+0.75*pow(a,1.5);
  } else if(pt==2){
    // Rangée de peignes : palettes ciliées, onde métachronale, irisation (lumière des projecteurs uniquement)
    float p=vUv.y*uPat.y; float id=floor(p); float f=fract(p);
    float bar=mix(0.55,smoothstep(0.08,0.3,f)*smoothstep(0.95,0.6,f),lod);
    float across=smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x);
    float ph=id*0.085-uPat.w+0.15*sin(id*0.7+uTime*0.6);
    float beat=pow(0.5+0.5*sin(6.28318*ph),2.0);
    irid=spectrum(fract(ph+andv*0.8+vUv.x*0.25))*bar*across*(0.12+1.7*beat)*uPat.z;
    tex=0.6*bar*across;
  } else if(pt==4){
    // Corps de Beroe : canaux méridiens et diverticules ; c'est ce réseau qui porte la bioluminescence
    float du=abs(fract(vUv.x*8.0)-0.5);
    float along=smoothstep(0.03,0.09,vUv.y)*smoothstep(0.95,0.85,vUv.y);
    float canal=smoothstep(0.06,0.015,du)*along;
    float n=psrdnoise(vec2(vUv.x*32.0,vUv.y*17.0),vec2(32.0,0.0),0.0,g);
    float veins=smoothstep(0.16,0.02,abs(n))*smoothstep(0.02,0.12,du)*(1.0-smoothstep(0.3,0.5,du))*along;
    float net=canal+0.7*veins*lod;
    tex=0.55+2.2*net*uPat.z;
    em=0.04+net;
  } else if(pt==5){
    // Œil : pupille sombre, iris bleu pâle
    float r=vUv.y;
    alb=mix(alb,vec3(0.42,0.6,0.85),smoothstep(0.15,0.2,r)*smoothstep(0.52,0.42,r));
    alb=mix(alb,vec3(0.01,0.015,0.03),smoothstep(0.2,0.15,r));
  } else if(pt==6){
    // Photophore à paupière : l'ouverture (uPat.y) découvre le disque lumineux
    em=smoothstep(uPat.y+0.02,uPat.y-0.12,vUv.y);
  } else if(pt==7){
    // Verrues de Pelagia : petits dômes serrés, sur un gel mauve déjà translucide
    float a=vUv.x*6.28318;
    vec2 cell=vec2(a*uPat.y,vUv.y*uPat.y*0.5);
    vec2 id=floor(cell),f=fract(cell)-0.5;
    float d=length(f);
    float wart=smoothstep(0.34,0.12,d);
    tex=0.9+0.55*wart;
    alb=mix(alb,vec3(0.92,0.6,0.72),wart*0.5);
    em=0.03+0.35*wart;
  } else if(pt==8){
    // Canaux radiaires et gonades : c'est là que se concentre la lumière de beaucoup de méduses profondes
    float a=vUv.x*6.28318;
    float nca=uPat.y;
    float canal=smoothstep(0.09,0.015,abs(sin(a*nca*0.5)));
    float ring=exp(-pow(abs(vUv.y-uPat.z)/0.07,2.0));
    float inner=smoothstep(0.55,0.35,vUv.y);
    tex=0.82+1.6*canal*inner;
    alb=mix(alb,vec3(0.95,0.45,0.35),canal*inner*0.35);
    em=0.04+canal*inner*0.9+ring*0.5;
  } else if(pt==9){
    // Réticulum de Deepstaria : réseau de mailles gastrovascularies très fin, feuille presque transparente
    float n=psrdnoise(vUv*vec2(13.0,11.0),vec2(13.0,0.0),0.0,g);
    float mesh=smoothstep(0.22,0.02,abs(n));
    tex=0.55+2.4*mesh*lod;
    em=0.02+mesh*0.55;
  } else if(pt==10){
    // Roche hydrothermale : surface rugueuse, dépôts minéraux, fentes chaudes
    float n=psrdnoise(vUv*vec2(24.0,15.0),vec2(24.0,0.0),0.0,g);
    float n2=psrdnoise(vUv*vec2(7.0,5.0)+13.0,vec2(7.0,0.0),0.0,g);
    float crack=smoothstep(0.06,0.0,abs(n));
    alb*=0.7+0.55*n2;
    tex=0.8+0.5*n;
    em=0.0;
    alb=mix(alb,vec3(0.35,0.22,0.12),crack*0.55*uPat.z);
    em+=crack*uPat.y;
  } else if(pt==11){
    // Frange d'un bras oral : plis serrés, bord ondulé, minceur du gel
    float ridge=0.5+0.5*sin(vUv.y*uPat.y+1.7*sin(vUv.x*9.0));
    tex=0.8+0.5*ridge;
    float frEdge=smoothstep(0.0,0.16,vUv.x)*smoothstep(1.0,0.84,vUv.x);
    cut=mix(0.35,1.0,frEdge);
    em=0.04+0.25*ridge;
  } else if(pt==12){
    // Halitrephes : irisation des canaux sous le projecteur, sans bioluminescence inventee
    float a=vUv.x*6.28318;
    float spoke=pow(max(0.0,cos(a*uPat.y*0.5)),18.0);
    float ring=exp(-pow(abs(vUv.y-0.58)/0.22,2.0));
    irid=spectrum(fract(a/6.28318+vUv.y*0.32+andv*0.38))*spoke*ring*uPat.z;
    tex=0.78+0.45*spoke*ring;
    em=0.0;
  } else if(pt==13){
    // Veines en spirale des meduses imaginaires : motif emissif, calme et regulier
    float a=vUv.x*6.28318;
    float spiral=abs(fract(a*2.0+vUv.y*uPat.y)-0.5);
    float vein=1.0-smoothstep(0.035,0.13,spiral);
    float pulseGlow=0.55+0.45*sin(uTime*1.1+vUv.y*7.0+a*2.0);
    tex=0.72+vein*0.75;
    em=0.06+vein*pulseGlow;
  } else if(pt==14){
    // Rosace de la cloche fictive : anneaux concentriques et petales lents
    float a=vUv.x*6.28318;
    float petals=0.5+0.5*cos(a*uPat.y+sin(vUv.y*8.0-uTime*0.18));
    float band=exp(-pow(abs(vUv.y-0.72)/0.11,2.0));
    irid=spectrum(fract(petals+vUv.y*0.45+uTime*0.025))*band*0.55;
    tex=0.76+0.38*petals*band;
    em=0.10+0.58*petals*band;
  }
  float seam=0.; float bead=0.; float glint=0.;
  float u=vUv.x, v=vUv.y;
  if(pt==17){
   float stripe=sin(u*6.283*14.+4.*sin(13.*v+uTime*.22));
   float scale=cos(379.*v+stripe*2.9);
   float node=pow(.5+.5*scale,5.)*pow(.5+.5*stripe,3.);
   alb=mix(vec3(.017,.077,.16),vec3(.21,.56,.63),.36+.32*stripe+.28*node);
   seam=.57*node;
   em=.08+.49*node+.24*pow(.5+.5*stripe,6.);
   irid=spectrum(fract(u*.73+v+.34*andv+.08*uTime))*.29;
  }
  if(pt==18||pt==19){
   float warp=u+.016*sin(v*5.2+uTime*1.2+u*17.);
   float bar=pow(.5+.5*cos(172.8*warp+v*9.),11.);
   float vein=pow(.5+.5*sin(warp*526.+v*29.+2.*sin(31.*warp)),4.);
   float edge=pow(v,11.);
   float wave=.5+.5*sin(u*24.-uTime*1.45+v*8.);
   alb=mix(alb,vec3(.13,.96,.78),wave*.43);
   seam=bar*.48+vein*.12+.6*edge;
   em=.12+.34*vein+bar*wave+edge*.87;
   opa*=.54+.62*bar+.42*wave;
   irid=spectrum(fract(warp*.99+v*.49+.17*andv-uTime*.073))*(.15+.34*wave+.66*edge);
  }
  if(pt==7||pt==8||pt==9||pt==12||pt==13||pt==14||pt==16){
    float a=6.2831853*u;
    float n=psrdnoise(vec2(u*46.,v*9.),vec2(46.,0.),uTime*.08,g);
    float m=psrdnoise(vec2(u*89.,v*39.),vec2(89.,0.),0.,g);
    float phase=a*min(uPat.y,48.)+.37*n+.14*sin(v*15.+a*4.);
    float ribs=pow(max(0.,cos(phase)),17.);
    float lace=pow(max(0.,cos(phase*3.+1.4*m)),7.);
    float ring=exp(-abs(v-.969)*93.);
    float lobe=.47+.12*cos(a*4.+.25*n);
    float fold=exp(-abs(v-lobe)*40.);
    seam=(.68*ribs+.22*lace+.3*fold)*smoothstep(.01,.38,v)+ring;
    bead=smoothstep(.56,.87,m)*smoothstep(.18,.8,v);
    glint=pow(.5+.5*cos(18.*v-2.*uTime+a*3.),4.);
    tex*=.84+.13*n+.18*m+.2*fold+.12*cos(phase);
    opa=clamp(opa*(.7+seam*.94+.22*n)+.19*bead+.19*pow(1.-andv,2.),.025,.93);
    alb=mix(alb,vec3(.99,.48,.28),fold*.34);
    em=em*.38+seam*(.4+glint*.92)+bead*.9;
    if(pt==12)irid+=vec3(.95,.37,.09)*ribs+vec3(.88,.14,.57)*fold;
    if(pt==16){em=.07+.7*seam+.2*glint;opa*=.6;}
  }
  if(pt==11){
    float fray=psrdnoise(vUv*vec2(4.,24.),vec2(0.),uTime*.19,g);
    float braid=sin(41.*v+7.*u+fray*1.5+uTime*.67);
    float scallop=.39+.09*braid+.06*fray;
    cut=smoothstep(scallop,scallop-.05,abs(u-.5));
    tex=.95+.40*braid+.16*fray;
    seam=smoothstep(scallop-.09,scallop,abs(u-.5))+.26*pow(max(0.,braid),6.);
    em=.1+seam;
  }
  if(pt==3){
    float n=psrdnoise(vec2(u*88.,v*42.),vec2(88.,0.),0.,g);
    tex*=.93+.26*n;
    alb*=vec3(1.17,.92,.9);
  }
  if(pt==5){
    float iris=smoothstep(.20,.25,v)*smoothstep(.48,.36,v);
    alb=mix(vec3(.008,.015,.022),vec3(.23,.82,1.)*(.72+.24*sin(u*201.)),iris);
    tex=1.2;
  }

  // Micro-relief organique : de légères ondes de surface, pas une coque de plastique lisse
  if(opa<0.92&&dCam<6.5){
    vec2 mg; float mn=psrdnoise(vUv*vec2(uGel.z*14.0+6.0,9.0)+vec2(uTime*0.02,0.0),vec2(0.0),0.0,mg);
    Nf=normalize(Nf+N*(mn*0.10));
  }
  vec3 emc=uEmisCol*(vEmis*em)*exp(-uAbs*dCam*0.6)*cut;
  if(pt==9){opa=clamp(opa*1.72,0.,.93);tex*=1.53;} float alpha=opa*cut;
  if(uEmisOnly>0.5){ gl_FragColor=vec4(emc,alpha)*uVisibility*smoothstep(.072,.255,dCam); return; }
  // ── Matière gélatineuse : l'essentiel de l'effet vient d'ici ──
  vec3 L; float tr=1.0-opa;
  vec3 a0=lampAt(uLampPos[0],uLampCol[0],dCam,L); float ndl0=dot(Nf,L);
  a0*=(.13+.87*smoothstep(.86,.99,dot(-L,uLampDir)));
  vec3 a1=lampAt(uLampPos[1],uLampCol[1],dCam,L); float ndl1=dot(Nf,L);
  a1*=(.13+.87*smoothstep(.86,.99,dot(-L,uLampDir)));
  // diffusion des deux faces : un gel n'a pas d'ombre franche
  vec3 diff=a0*(0.28+0.72*abs(ndl0))+a1*(0.28+0.72*abs(ndl1));
  // contre-jour : la lumière traverse l'animal et révèle ses canaux
  float back=pow(max(dot(-Vv,normalize(uLampPos[1]-vPos)),0.0),2.2);
  float edge=pow(max(1.0-andv,0.0),max(1.0,uGel.x*0.8));
  float fres=pow(max(1.0-andv,0.0),3.0);
  // lumière émise par l'animal : elle éclaire de l'intérieur les tissus voisins
  vec3 bio=vec3(0.0);
  for(int i=0;i<4;i++){
    vec3 Lb=uBio[i].xyz-vPos; float d2=dot(Lb,Lb);
    float nb=abs(dot(Nf,Lb))*inversesqrt(d2+0.0001);
    bio+=uBioCol[i]*(0.3+0.7*nb)/(1.0+uBio[i].w*d2);
  }
  // teinte du gel : légèrement plus dense vu de biais, plus clair de face
  vec3 gelTint=mix(vec3(0.92,0.98,1.0),vec3(0.72,0.9,1.0),edge*0.6);
  vec3 col=alb*tex*gelTint*(diff*(0.79+0.85*edge)+bio*1.7);
  // la lumière arrière illumine le bord : c'est ce qui donne l'impression de chair translucide
  col+=alb*tex*a1*back*(0.35+0.65*edge)*vec3(0.55,0.8,0.75)*uGel.y*0.6;
  // ambiance bleue très faible : une silhouette existe même en pénombre
  col+=alb*vec3(0.012,0.026,0.038)*(0.35+0.65*edge);
  // franges : le bord du gel disperse la lumière
  col+=pow(fres,1.4)*vec3(0.20,0.42,0.55)*uGel.y*(0.01+0.9*max(a0.r+a1.r,0.0));
  // reflet humide : large et faible + petit et net, jamais de plastique
  vec3 H0=normalize(normalize(uLampPos[0]-vPos)+Vv);
  vec3 H1=normalize(normalize(uLampPos[1]-vPos)+Vv);
  float s0=max(dot(Nf,H0),0.0), s1=max(dot(Nf,H1),0.0);
  col+=(a0*(pow(s0,7.0)*0.05+pow(s0,90.0)*0.20)+a1*(pow(s1,7.0)*0.04+pow(s1,90.0)*0.14))*uGel.w;
  // arcs-en-ciel des peignes et irisations de la membrane
  col+=irid*(0.55+0.45*edge)*(0.0+1.4*clamp((a0.r+a1.r)*0.65,0.0,1.0));
  // absorption de l'eau sur le trajet : le rouge meurt le premier, le bleu persiste
  col*=exp(-uAbs*dCam*.32*uReach);
    vec3 rimLight=vec3(.24,.76,1.)*pow(1.-min(andv,1.),2.)*(.14+.86*max(Nf.y,0.));
  col+=rimLight*min(1.,uLampCol[0].g)*1.25;
  col+=vec3(.61,.84,1.)*(seam*.97+bead*.84)*min(1.5,a0.b+a1.b);
  if(pt==5){col+=vec3(1.)*pow(s0,35.)*.85*a0.b;}
  if(pt==3){col+=vec3(.39,.051,.014)*max(0.,Nf.y+.33)*min(1.,uLampCol[0].r);}
  if(pt==13||pt==14||pt==16)emc=mix(emc,emc.brg,.28+.26*sin(v*9.+uTime*.9));
  if(pt==5){
    float light=min(1.,a0.b*1.68);
    float ring=smoothstep(.22,.255,v)*smoothstep(.43,.34,v);
    float fibres=.5+.3*sin(207.35*u+sin(25.*v))+.19*cos(408.*u);
    vec3 shine=vec3(.45,.87,1.)*pow(max(0.,dot(Nf,normalize(Vv+vec3(-.25,.36,0.)))),130.);
    col=(vec3(.003,.012,.021)+vec3(.12,.49,.59)*fibres*ring*(.67+.55*Nf.y)+.066*pow(max(Nf.y,0.),2.)+shine)*light;
  }

  col=max(col,0.0);
  gl_FragColor=vec4(col*alpha+emc,alpha)*uVisibility*smoothstep(.072,.255,dCam);
}
`;
// — Particules : neige marine (éclairée, avec flou de mise au point) et points lumineux (émissifs) —
const VS_P=`
attribute vec3 aPos;attribute vec4 aCol;attribute float aSize;
uniform mat4 uVP;uniform vec3 uCam,uLampPos[2],uLampCol[2],uLampDir,uAbs,uVel;
uniform float uPx,uFocus,uMaxPt,uEmissive,spin;
uniform vec4 rad[3],hue[3],echo;
varying vec4 vC;varying vec4 vPS;
float lobe(vec3 q){return smoothstep(.897,.992,dot(normalize(q),uLampDir));}
void main(){
 vec4 cp=uVP*vec4(aPos,1.);gl_Position=cp;float d=max(cp.w,.04);
 float s=abs(aSize)*2.*uPx/d;
 float blur=abs(1./d-1./uFocus)*uPx*.008;
 float dia=clamp(s+blur,1.8,uMaxPt);
 float a=pow(min(s/dia,1.),1.16)*smoothstep(.16,.56,d);
 vec3 c=aCol.rgb*aCol.a;
 vec2 line=vec2(0.);
 if(uEmissive>.5){c*=exp(-uAbs*d*.67);a*=1.-smoothstep(10.,23.,d);}
 else{
  float lit=(lobe(aPos-uLampPos[0])+lobe(aPos-uLampPos[1]))*.48;
  c*=vec3(.119,.213,.325)+uLampCol[0]*vec3(1.04,1.22,1.36)*(lit+.032)*exp(-d*.11);
  for(int j=0;j<3;j++){
   vec3 delta=aPos-rad[j].xyz;
   c+=hue[j].rgb*rad[j].w*.56/(.54+dot(delta,delta));
  }
  if(echo.w<13.)c+=vec3(.16,.54,.67)*exp(-6.*abs(length(aPos-echo.xyz)-echo.w));
  a*=1.-smoothstep(7.,11.,length(aPos-uCam));
  vec4 v=uVP*vec4(uVel,0.);
  line=(v.xy-cp.xy*v.w/d)*vec2(1.,-1.)*uPx*.006/(d*dia);
  line.x+=spin*(1.+cp.x*cp.x/(d*d))*uPx*.008/dia;
  line/=max(1.,length(line)/1.6);
 }
 float stre=length(line);vPS=vec4(line,min(1.,blur/(s+1.)),aSize);
 gl_PointSize=min(uMaxPt,dia*(1.+stre));
 if(aCol.r<0.)c=aCol.rgb;
 vC=vec4(c,a*min(1.,20./dia)/(1.+stre*.46));
}`;
const FS_P=FSH+`
varying vec4 vC;varying vec4 vPS;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float l=length(vPS.xy);
 vec2 n=vPS.xy/(l+.0001);p=p*(1.+l)-n*l*dot(p,n);
 float q=dot(p,p);if(q>1.)discard;
 float light=mix(exp(-q*3.35),.41*smoothstep(1.,.51,q),vPS.z);
 if(vPS.w<0.){
  float s=length(p+vec2(.34,.57));
  light=.68*exp(-abs(q-.64)*11.)+1.7*exp(-s*s*46.)+.48*exp(-26.*length(p-vec2(.42,.54)));
 }
 if(vC.r<0.){
   float m=vC.a*exp(-q*2.7)*smoothstep(1.,.51,q);
   gl_FragColor=vec4(vec3(.018,.021,.029)*m,m);
 }else gl_FragColor=vec4(vC.rgb*vC.a*light,0.);
}`;
const VS_Q=`attribute vec2 aP; varying vec2 vUv; void main(){ vUv=aP*0.5+0.5; gl_Position=vec4(aP,0.0,1.0); }`;
// Trois organismes proches et l'écho mettent les reliefs et les flocons en lumière.
let festival=0,ringOrigin=[0,0,0],swarmForce=0;
const bioP=f32(12),bioL=f32(12);
function lights(){
 bioP.fill(0);bioL.fill(0);
 let score=[];
 for(let a of cast){
  if(!a.draw||!a.data||a.data.doc===reflect)continue;
  const e=a.data.fiction?.86:.33;
  const flux=(e*(.54+.34*sin(a.t*1.3)+.82*(a.glow||0))+((a.flashT>0||a.flash>.5||a.burst>.3)?1.44:0))*a.vis;
  score.push({a,flux,weight:flux/(1+v3.dist(a.pos,cam.P))})
 }
 score.sort((a,b)=>b.weight-a.weight);
 for(let i=0;i<Math.min(3,score.length);i++){
  let {a,flux}=score[i];
  bioP.set([...a.pos,flux],4*i);bioL.set([...a.data.glow,Math.max(.66,Math.min(1.7,a.pickR))],4*i)
 }
}
function giveLight(l){
 gl.uniform4fv(l('rad'),bioP);gl.uniform4fv(l('hue'),bioL);
 gl.uniform4f(l('echo'),...ringOrigin,Math.min(100,(time-ringStart)*4.7));
}
const lightField=`
uniform vec4 rad[3],hue[3],echo;
float beamAt(vec3 p,vec3 source,vec3 aim){
 vec3 l=normalize(p-source);
 float cosA=dot(l,aim);
 return .25*smoothstep(.815,.992,cosA)+.75*smoothstep(.93,.996,cosA);
}
vec3 sparkLight(vec3 p){
 vec3 s=vec3(0.);
 for(int i=0;i<3;i++){
  vec3 q=p-rad[i].xyz;
  s+=hue[i].rgb*rad[i].w*hue[i].w/(.75+2.6*dot(q,q));
 }
 if(echo.w<27.){
  float w=length(p-echo.xyz)-echo.w;
  s+=vec3(.08,.44,.51)*exp(-6.*abs(w))*(1.-smoothstep(6.,26.,echo.w));
 }
 return s;
}
`;
const FS_B=FSH+`
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uOff; uniform float uGain;
vec3 highlight(vec2 a){
 vec3 c=texture2D(uTex,vUv+uOff*a).rgb;
 return c*(uGain<0.?smoothstep(.19,.89,max(c.r,max(c.g,c.b))):uGain);
}
void main(){
 vec3 g=highlight(vec2(-1.,1.))+highlight(vec2(1.,-1.))+highlight(vec2(1.))+highlight(vec2(-1.));
 gl_FragColor=vec4(g*.25,1.);
}`;
// Intégration de la rétrodiffusion vers la caméra sur une grille à résolution réduite.
const pHaze=program(VS_Q,FSH+`
varying vec2 vUv;
uniform sampler2D depthTex,noiseTex;
uniform vec3 F,R,U,eye,D,L[2];uniform float lit,t,hasDepth;
`+lightField+`
void main(){
 vec2 uv=2.*vUv-1.;
 vec3 ray=F+R*uv.x+U*uv.y;
 float s=texture2D(depthTex,vUv).r;
 float limit=mix(15.,min(15.,.065/(1.-s*(1.-.065/105.))),hasDepth);
 vec3 sum=vec3(0.);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int n=0;n<11;n++){
  float u=(float(n)+.5+.54*(jitter-.5))/11.;
  float d=.32+14.2*u*u;
  vec3 p=eye+ray*d;
  float rho=.55+.89*texture2D(noiseTex,p.xy*.119+p.z*vec2(.041,.15)+vec2(.006*t,-.012*t)).r;
  float l0=beamAt(p,L[0],D),l1=beamAt(p,L[1],D);
  vec3 c=(vec3(.071,.146,.168)*l0+vec3(.042,.122,.184)*l1)*lit;
  float atten=(1.-smoothstep(limit-.7,limit+.25,d))*rho*exp(-.21*d)*u;
  sum+=atten*(c/(.63+.123*d*d)+sparkLight(p)*.129);
 }
 gl_FragColor=vec4(sum*1.73,1.);
}`,['aP']);
function mistPass(){
 let l=pHaze.loc;gl.useProgram(pHaze.p);attribs(1);giveLight(l);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.scene.z||stoneTex);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,stoneTex);
 gl.uniform1i(l('noiseTex'),1);gl.uniform1i(l('depthTex'),0);
 gl.uniform1f(l('hasDepth'),T.scene.z?1:0);gl.uniform1f(l('t'),time);gl.uniform1f(l('lit'),lampEff);
 gl.uniform3fv(l('eye'),cam.P);gl.uniform3fv(l('F'),cam.F);
 gl.uniform3fv(l('R'),v3.mul(cam.R,cam.aspect*cam.tanH));gl.uniform3fv(l('U'),v3.mul(cam.U,cam.tanH));
 gl.uniform3fv(l('D'),lampAim);gl.uniform3fv(l('L'),lampPos);blit(T.emis)
}
const FS_C=FSH+`
varying vec2 vUv;
uniform sampler2D uScene,uBloom,haze,field;
uniform float uTime,uAspect,uLamp,uGain,uTan,uScatter,swim;
uniform vec2 uTexel,uBeam;
void main(){
 vec2 xy=(vUv*2.-1.)*vec2(uAspect,1.);float t=uTime;
 vec2 r=xy*vec2(.24,.23);
 vec2 w=texture2D(field,r+vec2(.013,-.009)*t).rg-.5;
 vec2 f=texture2D(field,r*.34+vec2(-.008,.016)*t).gb-.5;
 vec2 uv=vUv+vec2(1./uAspect,1.)*(w*.00131+f*.0021)*uScatter*(.88+.34*swim);
 vec3 c=texture2D(uScene,uv).rgb;
 vec3 glow=texture2D(uBloom,uv).rgb;
 vec2 px=uTexel*2.6;
 vec3 volume=texture2D(haze,uv).rgb*.4+
   .15*(texture2D(haze,uv+px).rgb+texture2D(haze,uv-px).rgb+texture2D(haze,uv+vec2(-px.x,px.y)).rgb+texture2D(haze,uv+vec2(px.x,-px.y)).rgb);
 c=c*1.045+(glow*uGain+volume*uScatter)*max(vec3(0.),1.-c);
 c*=1.-.46*dot(vUv-.5,vUv-.5);
 c+=.006*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
 gl_FragColor=vec4(max(c,0.),1.);
}`;
function bindBackdrop(){
 gl.uniform1f(pC.loc('uGain'),bloom*.27);gl.uniform1f(pC.loc('swim'),v3.len(velocity));
 gl.uniform1f(pC.loc('uTan'),cam.tanH);gl.uniform1f(pC.loc('uScatter'),scatter);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,T.emis.tex);gl.uniform1i(pC.loc('haze'),2);
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,stoneTex);gl.uniform1i(pC.loc('field'),3);
}
function cheapPass(){return quality==='eco'||rs<.77}
let pT,pP,pB,pC;
try{
  pT=program(VS_T,FS_T,['aPos','aNrm','aEmis','aUv','aCol','aOpa']);
  pP=program(VS_P,FS_P,['aPos','aCol','aSize']);
  pB=program(VS_Q,FS_B,['aP']);
  pC=program(VS_Q,FS_C,['aP']);
}catch(e){console.error(e);fallback();window.stop();}
const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const MAXPT=Math.min(96,(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)||[1,64])[1]);
const ABS=[0.061,0.029,0.021];           // absorption de l'eau par unité (1 unité = 10 cm), rouge ≫ bleu
// Cibles de rendu, résolution adaptative
const DPR=Math.min(window.devicePixelRatio||1,2);
let rs=Math.min(DPR,1.25), rsCap=Math.min(DPR,1.5); const RSMIN=0.52;
const T={scene:null,emis:null,b:[]};
function resize(){
  const cw=canvas.clientWidth||innerWidth, ch=canvas.clientHeight||innerHeight;
  const budget=quality==='auto'?2200000:quality==='eco'?580000:4500000;
  const scale=Math.min(rs,Math.sqrt(budget/(cw*ch)));const w=Math.max(64,Math.round(cw*scale)), h=Math.max(64,Math.round(ch*scale));
  if(T.scene&&T.scene.w===w&&T.scene.h===h)return;
  canvas.width=w;canvas.height=h;
  freeTarget(T.scene);freeTarget(T.emis);T.b.forEach(freeTarget);T.b=[];
  T.scene=makeTarget(w,h,true);
  let bx=cheapPass()?5:3,bw=Math.max(32,w/bx|0),bh=Math.max(32,h/bx|0);
  T.emis=makeTarget(bw,bh,false);
  for(let i=0;i<4;i++){bw=Math.max(8,bw>>1);bh=Math.max(8,bh>>1);T.b.push(makeTarget(bw,bh,false));}
  cam.aspect=w/h;
}
