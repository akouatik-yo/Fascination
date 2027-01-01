/* Le manoir · les petites vies : flammes des bougies et de la lampe (avec leur halo), poussière dorée, cercles de sable des déplacements. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {};
  const QUAD = 'vec2 coin(){int i=gl_VertexID%6;return vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);}\n';
  /* le décor n'a pas de géométrie : chaque flamme, chaque poussière compare sa distance à la carte du panorama. Devant le verre, la lumière s'ajoute telle qu'on la voit (et non telle que la pellicule la compte) : uDevant */
  const RELIEF = MR.PANO + `uniform mat3 uBase;uniform vec3 uC;uniform sampler2D uLoin;
`;
  /* cote : 0 tout, 1 derrière le verre, 2 devant (les flammes devant le verre sont peintes après lui) */
  const VS_FLAMME = QUAD + RELIEF + `layout(location=0)in vec4 aF;layout(location=1)in vec2 aG;uniform mat4 uVP;uniform vec3 uO,uD,uF;uniform float uPlan,uCote,uT,uLampe;out vec2 vQ,vU;out float vG,vI,vL,vPr;void main(){vec2 c=coin();float d=dot(aF.xyz-uO,uF);float s=aF.w*(aG.x>.5?1.5:1.);vQ=c*5.;vG=aG.y;vL=aG.x;vI=aG.x>.5?uLampe:1.;
vec3 p=aF.xyz+uD*c.x*s*5.+vec3(0.,1.,0.)*c.y*s*5.;vec4 w=uVP*vec4(p,1.);/* rapprochée pour ne pas couper le halo sur le mur */vec3 v=normalize(uO-aF.xyz),r=p+v*min(.45,d*.3)-uC;vU=pano(p-uC,uBase);vPr=1./max(length(r),.05);bool devant=d<uPlan;if(d<.1||(uCote>1.5&&!devant)||(uCote>.5&&uCote<1.5&&devant))w=vec4(2.,2.,2.,1.);gl_Position=w;}`;
  const FS_FLAMME = MR.BRUIT + `in vec2 vQ,vU;in float vG,vI,vL,vPr;uniform sampler2D uLoin;uniform float uT,uEcran,uDevant;out vec4 o;void main(){if(textureLod(uLoin,vU,0.).r>vPr*1.01)discard;float t=uT*(.8+.5*fract(vG*7.3))+vG*50.;vec2 q=vQ;float y=q.y+.5;/* 0 au pied, 1 à la pointe (en tailles) */
float tr=(br(vec2(t*1.7,vG*9.))-.5),h=1.+.22*(br(vec2(t*2.9,vG*5.+2.))-.5);float yy=y/h;q.x-=tr*.34*yy*yy+.05*sin(t*7.)*yy*yy*yy;
float w=.235*pow(max(yy,0.),.42)*pow(max(1.-yy,0.),.62)*1.55;float d=abs(q.x)/max(w,.001);float f=yy>0.&&yy<1.?smoothstep(1.,.45,d):0.;
float coeur=f*smoothstep(0.,.35,yy);vec3 x=mix(vec3(1.,.36,.05),vec3(1.,.80,.42),smoothstep(.15,.95,f)*smoothstep(1.05,.35,yy))*coeur*2.6;x+=vec3(.10,.22,.75)*f*smoothstep(.34,.05,yy)*.5;
float r=length(vec2(vQ.x,vQ.y-.05));float ha_=exp(-r*1.25)*.30+exp(-r*3.2)*.42;ha_*=smoothstep(5.,2.6,r)*(.9+.35*tr);if(vL>.5){x=vec3(0.);ha_*=.55;}x+=vec3(1.,.47,.13)*ha_;x*=vI*uEcran;o=vec4(uDevant>.5?pow(x,vec3(2.2)):x,0.);}`;
  const VS_POUSSIERE = MR.BRUIT + RELIEF + `uniform mat4 uVP;uniform vec3 uO,uF;uniform float uPlan,uCote,uT,uHp,uMonte,uDevant;out vec3 vC;out float vFl;void main(){float i=float(gl_VertexID);vec4 h=vec4(ha(vec2(i,2.1)),ha(vec2(i,6.7)),ha(vec2(i,8.9)),ha(vec2(i*.41,4.7)));
float pres=step(h.w,.42);vec3 p=pres>.5?uO+(h.xyz-.5)*vec3(7.,5.,7.):vec3((h.x-.5)*16.,h.y*17.,(h.z-.5)*16.);vec3 e=vec3(sin(uT*.07+h.y*40.)+.5*sin(uT*.19+h.z*30.),0.,cos(uT*.06+h.x*40.)+.5*cos(uT*.17+h.y*20.))*.55;p+=e;float H=pres>.5?5.:17.,b=pres>.5?uO.y-2.5:0.;p.y=b+mod(p.y-b+uMonte*uT*(.03+.05*h.w)+.15*sin(uT*.3+h.x*9.),H);
vec4 w=uVP*vec4(p,1.);float d=dot(p-uO,uF);bool devant=d<uPlan;if(d<.35||(uCote>1.5&&!devant)||(uCote>.5&&uCote<1.5&&devant))w=vec4(2.,2.,2.,1.);gl_Position=w;
/* nette vers 5 m, ronde et pâle de tout près */float fl=abs(1./d-1./5.)*.030,ta=.005+.004*h.x;float m=(ta/d+fl)*uHp*1.6;vFl=clamp(fl*d/ta,0.,8.);gl_PointSize=clamp(m,1.4,60.);float s=.5+.5*sin(uT*(.5+1.5*h.y)+h.z*40.);
float ax=length(p.xz);float dore=exp(-ax*.33)*1.1+.18;vC=mix(vec3(1.,.62,.24),vec3(.55,.72,.9),step(.86,h.y)*.7)*dore*(.18+s*s*s)*min(1.,(m*m)/2.)/(1.+vFl*vFl*1.3)*.8*smoothstep(.35,.9,d);if(uDevant>.5)vC=pow(vC,vec3(2.2));else if(textureLod(uLoin,pano(p-uC,uBase),0.).r*length(p-uC)>1.01)gl_Position=vec4(2.,2.,2.,1.);}`;
  const FS_POUSSIERE = `in vec3 vC;in float vFl;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);float a=mix(smoothstep(1.,0.,r),smoothstep(1.,.78,r)*(.75+.35*r),clamp(vFl*.5,0.,1.));o=vec4(vC*a,0.);}`;
  /* cercle de sable : anneau de grains pâles, vu couché au sol ; c = centre (points du canevas, y vers le haut), r = rayon, a = aplatissement, p = approche du doigt, f = force */
  const VS_CERCLE = QUAD + `uniform vec4 uCe;uniform vec2 uR;out vec2 vQ;void main(){vec2 c=coin()*1.9;vQ=c;vec2 p=uCe.xy+c*vec2(uCe.z,uCe.z*uCe.w);gl_Position=vec4(p*uR*2.-1.,0.,1.);}`;
  const FS_CERCLE = MR.BRUIT + `in vec2 vQ;uniform float uT,uP,uForce,uRay;out vec4 o;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x),n=br(vec2(a*3.2+uT*.25,r*3.))*.5+br(vec2(a*9.-uT*.4,r*7.+3.))*.5;
float e=max(1.6/uRay,.018);vec2 g=floor(vec2(a*(9.+uRay*.22)+uT*(.55+.6*uP)+floor(r/e)*1.7,r/e));float h=ha(g),an=exp(-pow((r-.86-.10*(n-.5))/(.105+.05*uP),2.)),c=exp(-r*r*(5.-2.*uP))*(.16+.5*uP),d=exp(-pow((r-.52)/.05,2.))*.18;
float gr=smoothstep(.30,.95,h)*(.55+.45*sin(uT*2.+h*40.));float v=an*(.28+1.05*gr)+c*(.5+.6*gr)+d*gr+exp(-abs(r-.86)*4.5)*.13;v*=smoothstep(1.85,1.2,r);vec3 x=mix(vec3(1.,.70,.34),vec3(1.,.93,.76),clamp(an*gr+.25,0.,1.));o=vec4(x*v*uForce*(.85+.35*uP),0.);}`;
  MR.Vivant = class {
    constructor() { this.pFlamme = MR.programme('flammes', VS_FLAMME, FS_FLAMME); this.pPoussiere = MR.programme('poussière', VS_POUSSIERE, FS_POUSSIERE); this.pCercle = MR.programme('cercles de sable', VS_CERCLE, FS_CERCLE); }
    flammesDe(S) { if (S.mFlammes) return S.mFlammes; const F = S.lieux.flammes, a = new Float32Array(F.length * 4), b = new Float32Array(F.length * 2), h = MR.hasard(3); F.forEach((f, i) => { a.set([...f.p, f.t], i * 4); b.set([f.g === 'lampe' ? 1 : 0, h()], i * 2); }); S.nF = F.length; return (S.mFlammes = MR.maillage({ f: [0, 4, a, 1], g: [1, 2, b, 1] })); }
    relief(P, v, cote) { return P.m3('uBase', v.b3).v('uC', v.pos).tex('uLoin', 0, v.loin).f('uDevant', cote === 2 ? 1 : 0); }
    flammes(C, v, cote, lampe, force = 1) { const S = v.scene; const gl = MR.gl, M = this.flammesDe(S); if (!S.nF) return; const P = this.relief(this.pFlamme.utiliser(), v, cote); P.m4('uVP', C.VP).v('uO', C.o).v('uD', C.d).v('uF', C.f).f('uPlan', C.plan).f('uCote', cote).f('uT', C.t % 600).f('uLampe', lampe).f('uEcran', force); gl.bindVertexArray(M.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, S.nF); }
    poussiere(C, v, cote, monte, force = 1) { const gl = MR.gl, P = this.relief(this.pPoussiere.utiliser(), v, cote); P.m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).f('uPlan', C.plan).f('uCote', cote).f('uT', C.t % 3600).f('uHp', C.H / C.ty / 2).f('uMonte', monte); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.POINTS, 0, Math.round(1100 * force)); }
    cercle(C, c) { const gl = MR.gl, P = this.pCercle.utiliser(); P.f('uCe', c.x, c.y, c.r, c.a).f('uR', 1 / C.L, 1 / C.Hc).f('uT', C.t % 600).f('uP', c.p).f('uForce', c.f).f('uRay', c.r); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, 6); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
