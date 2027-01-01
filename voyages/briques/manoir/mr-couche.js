/* Le manoir · la couche du sablier : lui seul se calcule en direct, dans son rectangle, en petit ; les images successives, décalées d'une fraction de point, se recomposent à la définition de l'écran.
   K = new MR.Couche() ; K.tailler(l, h, L, H) ; K.avancer(C, S, peindreFond, o) ; K.poser(C, devant, grain) ; K.oublier().
   Deux tranches possibles : d'abord la petite image (décor vu au travers, laiton, sable), à l'image suivante le verre et la recomposition. Entre deux, la couche est reposée à sa place exacte (le plan qui passe par l'axe du sablier), donc le regard ne saccade jamais.
   La couche porte sa couverture : hors du sablier, le décor reste celui de l'écran, net ; et ce qui passe devant (rambardes, lustres) est rendu par un masque lissé à pleine définition. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, { V3, borne } = MR;
  const Y = `vec3 versY(vec3 x){return vec3(dot(x,vec3(.25,.5,.25)),.5*(x.r-x.b)+.5,dot(x,vec3(-.25,.5,-.25))+.5);}vec3 deY(vec3 y){y.yz-=.5;float t=y.x-y.z;return vec3(t+y.y,y.x+y.z,t-y.y);}
`;
  const FS_RENDRE = MR.CODE + 'uniform sampler2D uS;out vec4 o;void main(){o=vec4(coder(texelFetch(uS,ivec2(gl_FragCoord.xy),0).rgb),1.);}';
  /* bornes des couleurs voisines (et de la couverture) */
  const FS_BORNES = Y + `uniform sampler2D uS;uniform ivec2 uMax;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 m=vec4(0.),q=vec4(0.),lo=vec4(9.),hi=vec4(-9.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 c=texelFetch(uS,clamp(i+ivec2(x,y),ivec2(0),uMax),0);c.rgb=versY(c.rgb);m+=c;q+=c*c;lo=min(lo,c);hi=max(hi,c);}
m/=9.;vec4 g=max(sqrt(max(q/9.-m*m,0.))*2.,vec4(.006));a=max(m-g,lo-g*.25);b=min(m+g,hi+g*.25);a.a=lo.a;b.a=hi.a;}`;
  /* l'image d'avant, remise à sa place et tenue entre les bornes, plus un peu de l'image neuve */
  const FS_SUIVRE = MR.BRUIT + Y + `in vec2 vUv;uniform sampler2D uS,uBas,uHaut,uH,uOp;uniform vec4 uT,uL;uniform vec2 uJ;uniform mat4 uAv;uniform float uN,uBouge,uAxe,uG;out vec4 o;
void main(){vec2 p=vUv*uT.xy+uJ,f=fract(p)-.5,av=vUv,d=vec2(0.);ivec2 i=clamp(ivec2(floor(p)),ivec2(0),ivec2(uT.xy)-1);vec4 A=vec4(0.);float n=uN;
if(uN>.5){if(uBouge<.5)A=texelFetch(uH,ivec2(gl_FragCoord.xy),0);else{float D=texelFetch(uOp,i,0).a;if(D>uAxe+2.6)D=uAxe;/* le verre : à la distance de son axe */vec4 q=uAv*vec4((vUv*2.-1.)*D,D,1.);av=q.xy/q.w*.5+.5;d=abs(av-vUv)*uL.xy;
if(any(lessThan(av,vec2(0.)))||any(greaterThan(av,vec2(1.))))n=0.;else{/* relue en courbe (cinq prises) : déplacée cent fois, elle reste nette */vec2 P=av*uL.xy,C=floor(P-.5)+.5,t=P-C,t2=t*t,t3=t2*t,w0=t2-.5*(t3+t),w1=1.5*t3-2.5*t2+1.,w3=.5*(t3-t2),w2=1.-w0-w1-w3,w12=w1+w2,c12=(C+w2/w12)*uL.zw,c0=(C-1.)*uL.zw,c3=(C+2.)*uL.zw;
A=texture(uH,c12)*(w12.x*w12.y)+texture(uH,vec2(c0.x,c12.y))*(w0.x*w12.y)+texture(uH,vec2(c3.x,c12.y))*(w3.x*w12.y)+texture(uH,vec2(c12.x,c0.y))*(w12.x*w0.y)+texture(uH,vec2(c12.x,c3.y))*(w12.x*w3.y);A=clamp(A/(w12.x*w12.y+(w0.x+w3.x)*w12.y+w12.x*(w0.y+w3.y)),0.,1.);}}}
n=min(n,mix(uN,5.,smoothstep(1.,6.,max(d.x,d.y))));vec4 H=vec4(versY(A.rgb),A.a),K=clamp(H,texture(uBas,p*uT.zw),texture(uHaut,p*uT.zw));n*=1.-.75*smoothstep(.03,.30,length(K-H));
vec2 q=sign(f)*smoothstep(.2,.8,abs(f));vec4 s=texture(uS,(p-f+mix(f,q,.3+.7*smoothstep(.5,5.,n)))*uT.zw);s.rgb=versY(s.rgb);
vec2 e=f*uL.xy*uT.zw;float dn=max(exp(-1.1*dot(e,e)),.06),al=dn/(n+dn);if(n<.5)al=max(al,1.-n*2.);vec4 r=mix(K,s,al);r.rgb=deY(r.rgb);o=clamp(r+(ha(gl_FragCoord.xy+uG*17.)-.5)/255.*step(.002,r.a),0.,1.);}`;
  /* reposée sur l'image finie */
  const VS_POSER = `uniform vec4 uRect;uniform vec3 uRd,uRh,uF,uO;uniform mat4 uVPh;uniform float uAxe;out vec3 vQ;void main(){vec2 c=vec2((gl_VertexID&1)==1?uRect.z:uRect.x,(gl_VertexID&2)==2?uRect.w:uRect.y);vec2 p=c*2.-1.;vQ=(uVPh*vec4(uO+(uF+uRd*p.x+uRh*p.y)*uAxe,1.)).xyw;gl_Position=vec4(p,0.,1.);}`;
  const FS_POSER = MR.BRUIT + MR.CODE + `in vec3 vQ;uniform sampler2D uH,uA;uniform float uGrain,uNet,uVif;uniform vec2 uPas;out vec4 o;void main(){vec2 c=gl_FragCoord.xy*uPas-.5;vec4 e=uNet>.5?texelFetch(uH,ivec2(gl_FragCoord.xy),0):texture(uH,vQ.xy/vQ.z*.5+.5);if(e.a<.004)discard;if(uVif>0.){/* le piqué du laiton et des grains, adouci par la recomposition */vec2 u=uNet>.5?gl_FragCoord.xy*uPas:vQ.xy/vQ.z*.5+.5;vec4 s=texture(uH,u+vec2(uPas.x,0.))+texture(uH,u-vec2(uPas.x,0.))+texture(uH,u+vec2(0.,uPas.y))+texture(uH,u-vec2(0.,uPas.y));if(s.a>3.9)e.rgb=clamp(e.rgb+(e.rgb-s.rgb*.25)*uVif,e.rgb*.6,e.rgb*1.5);}float a=e.a*(1.-texelFetch(uA,ivec2(gl_FragCoord.xy),0).a);
/* le sablier ne s'assombrit pas vers les bords de l'écran */o=vec4(decoder(min(e.rgb/e.a,1.))*a/(1.-.34*dot(c,c))*(1.+(ha(gl_FragCoord.xy+.5)-.5)*uGrain*vec3(1./64.,1./64.,1./32.)),a);}`;
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  /* volume du sablier : anneaux [hauteur, rayon] de ce qui tourne (repère du verre) et de ce qui reste (sol = 0) */
  const TOURNE = [[-6.8, 1.9], [-6.3, 2.2], [-4.5, 3.1], [-1.5, 1.4], [1.5, 1.4], [4.5, 3.1], [6.3, 2.2], [6.8, 1.9]], RESTE = [[0, 3.45], [1, 3.5], [3.5, 3.5], [5.5, 2.3], [7.1, 1.6]];

  MR.VIF = .7;
  MR.Couche = class {
    constructor() { this.pRendre = MR.programme('laiton et sable codés', null, FS_RENDRE); this.pBornes = MR.programme('bornes', null, FS_BORNES); this.pSuivre = MR.programme('recomposition', null, FS_SUIVRE); this.pPoser = MR.programme('couche posée', VS_POSER, FS_POSER); this.n = 0; this.reunies = 0; this.k = 0; this.attente = null; this.pose = null; }
    jeter() { const gl = MR.gl; for (const n of ['op', 'co', 'bo']) if (this[n]) { this[n].jeter(); this[n] = null; } for (const h of this.hist || []) h.jeter(); this.hist = null; if (this.pr) gl.deleteRenderbuffer(this.pr); this.pr = null; this.l = 0; this.oublier(); }
    oublier() { this.reunies = 0; this.attente = null; this.pose = null; }
    tailler(l, h, L, H) {
      if (this.l === l && this.h === h && this.L === L && this.H === H) return; const gl = MR.gl; this.jeter(); this.pr = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.pr); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, l, h);
      const o8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; this.op = MR.reunir(l, h, [MR.texture(l, h, MR.sait.hdr)], this.pr); this.co = MR.reunir(l, h, [MR.texture(l, h, o8)], this.pr); this.bo = MR.reunir(l, h, [MR.texture(l, h, o8), MR.texture(l, h, o8)]); this.hist = [0, 1].map(() => MR.reunir(L, H, [MR.texture(L, H, o8)])); Object.assign(this, { l, h, L, H });
    }
    /* rectangle du sablier, en part de l'écran (0 à 1, y vers le haut) ; nul s'il est hors de vue */
    rectangle(C, S) {
      let a = 9, b = 9, c = -9, d = -9; const M = S.M, voir = (x, y, z) => { const p = C.ecran([x, y, z]); if (p[2] < .1) { a = b = 0; c = d = 1; return; } a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); };
      for (let i = 0; i < 16; i++) { const t = i / 16 * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t); for (const [y, r] of RESTE) voir(u * r, y, v * r); for (const [y, r] of TOURNE) { const X = u * r, Z = v * r; voir(M[0] * X + M[4] * y + M[8] * Z + M[12], M[1] * X + M[5] * y + M[9] * Z + M[13], M[2] * X + M[6] * y + M[10] * Z + M[14]); } }
      const mx = .004 + 4 / this.l, my = .006 + 4 / this.h; a = borne(a - mx, 0, 1); c = borne(c + mx, 0, 1); b = borne(b - my, 0, 1); d = borne(d + my, 0, 1); return c - a < .002 || d - b < .002 ? null : [a, b, c, d];
    }
    ciseaux(r, l, h) { const gl = MR.gl, x = Math.floor(r[0] * l), y = Math.floor(r[1] * h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.ceil(r[2] * l) - x, Math.ceil(r[3] * h) - y); }
    /* o : { tranches, verre, sable, monture, grains, recomposition } ; fond(c) peint le décor vu au travers */
    avancer(C, S, fond, o) {
      if (this.attente) { const a = this.attente; this.attente = null; this.finir(a, S, o); return; }
      const r = this.rectangle(C, S); this.rect = r; if (!r) return; this.n = this.n % 32 + 1; const jx = o.recomposition ? halton(this.n, 2) - .5 : 0, jy = o.recomposition ? halton(this.n, 3) - .5 : 0, VP = C.VP.slice();
      /* décalage : ajouté après la projection (x + décalage · w) */ for (let c = 0; c < 4; c++) { VP[c * 4] += 2 * jx / this.l * VP[c * 4 + 3]; VP[c * 4 + 1] += 2 * jy / this.h * VP[c * 4 + 3]; }
      const c = { ...C, VP, net: C.VP, l: this.l, h: this.h, H: this.h, jx, jy, rect: r, M: S.M.slice(), occupe: S.occupe, biais: Math.log2(this.l / this.L) }; this.ouvrir(c, S, fond, o); if (o.tranches > 1 && !S.occupe && this.reunies) this.attente = c; else this.finir(c, S, o);
    }
    ouvrir(c, S, fond, o) {
      const gl = MR.gl; this.op.viser(); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.stencilMask(255); gl.clearColor(0, 0, 0, 40); gl.clearDepth(1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); this.ciseaux(c.rect, this.l, this.h);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); fond(c);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); if (o.monture) S.laiton(c); if (o.sable) S.sable(c); gl.disable(gl.STENCIL_TEST);
      if (o.verre) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); S.dos(c); if (o.grains) S.pluie(c, null); gl.depthMask(true); gl.disable(gl.BLEND); }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    }
    finir(c, S, o) {
      const gl = MR.gl, { l, h, L, H } = this; this.co.viser(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.ciseaux(c.rect, l, h);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); this.pRendre.utiliser().tex('uS', 0, this.op.t); MR.plein(); gl.disable(gl.STENCIL_TEST);
      if (o.verre) { c.op = this.op.t; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); S.verre(c); gl.disable(gl.BLEND); }
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_STENCIL_ATTACHMENT]);
      this.bo.viser(); this.pBornes.utiliser().tex('uS', 0, this.co.t); gl.uniform2i(this.pBornes.u('uMax'), l - 1, h - 1); MR.plein(); gl.disable(gl.SCISSOR_TEST);
      /* matrice « point de maintenant → écran d'avant » ; pendant le retournement, tout le sablier tourne d'un bloc */
      const p = this.pose, k = this.k ^ 1, A = new Float32Array([...c.d.map((x) => x * c.tx), 0, ...c.h3.map((x) => x * c.ty), 0, ...c.f, 0, ...c.o, 1]); let av = A, bouge = 0, n = o.recomposition && p ? this.reunies : 0;
      if (p) { let R = A; if (c.occupe || p.occupe) { const M = c.M, I = new Float32Array([M[0], M[4], M[8], 0, M[1], M[5], M[9], 0, M[2], M[6], M[10], 0, 0, 0, 0, 1]), t = [M[12], M[13], M[14]]; I[12] = -(I[0] * t[0] + I[4] * t[1] + I[8] * t[2]); I[13] = -(I[1] * t[0] + I[5] * t[1] + I[9] * t[2]); I[14] = -(I[2] * t[0] + I[6] * t[1] + I[10] * t[2]); R = MR.mul(p.M, MR.mul(I, A)); bouge = 1; n = Math.min(n, 3); } if (p.pose !== c.pose) bouge = 1; av = MR.mul(p.VP, R); }
      const t = this.hist[k]; t.viser(); gl.clear(gl.COLOR_BUFFER_BIT); this.ciseaux(c.rect, L, H); this.pSuivre.utiliser().tex('uS', 0, this.co.t).tex('uBas', 1, this.bo.ts[0]).tex('uHaut', 2, this.bo.ts[1]).tex('uH', 3, this.hist[this.k].t).tex('uOp', 4, this.op.t).f('uT', l, h, 1 / l, 1 / h).f('uL', L, H, 1 / L, 1 / H).f('uJ', c.jx, c.jy).m4('uAv', av).f('uN', Math.min(n, 12)).f('uBouge', bouge).f('uAxe', this.axe(c)).f('uG', this.n); MR.plein(); gl.disable(gl.SCISSOR_TEST);
      this.k = k; this.reunies++; this.pose = { VP: c.net, M: c.M, occupe: c.occupe, pose: c.pose, rect: c.rect };
    }
    axe(C) { return Math.max(.5, V3.dot(V3.moins([0, MR.COL, 0], C.o), C.f)); }
    get distances() { return this.op.t; }
    /* mélange (UN, UN − ALPHA) */
    poser(C, devant, grain) {
      const p = this.pose, r = this.rect; if (!p || !r) return; const gl = MR.gl, m = .01; this.pPoser.utiliser().f('uRect', Math.max(0, r[0] - m), Math.max(0, r[1] - m), Math.min(1, r[2] + m), Math.min(1, r[3] + m)).v('uRd', C.d.map((x) => x * C.tx)).v('uRh', C.h3.map((x) => x * C.ty)).v('uF', C.f).v('uO', C.o).m4('uVPh', p.VP).f('uAxe', this.axe(C)).f('uNet', p.pose === C.pose ? 1 : 0).f('uGrain', grain).f('uVif', grain ? MR.VIF : 0).f('uPas', 1 / this.L, 1 / this.H).tex('uH', 0, this.hist[this.k].t).tex('uA', 1, devant); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
