/* Le manoir · la pièce : un rendu de cinéma projeté, depuis l'endroit où il a été pris, sur la vraie géométrie (decor.glb).
   D = new MR.Decor() ; await D.scene(chemin) → scène ; await D.vue(scene, id) → vue prête (textures + carte des distances) ; D.dessiner(C, scene, vue, o).
   La tête bouge de quelques centimètres : ce qui était caché derrière un bord est complété en reflétant le décor visible juste à côté (jamais étiré). */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, RAD = MR.RAD, LARGE = 150 * RAD, HAUT = 84 * RAD;
  const PANO = `uniform vec3 uC;uniform mat3 uBase;vec2 pano(vec3 d){d=normalize(d*uBase);return vec2(.5+atan(d.x,d.z)/${LARGE.toFixed(6)},.5-asin(clamp(d.y,-1.,1.))/${HAUT.toFixed(6)});}
`;
  const VS = `layout(location=0)in vec3 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);}`;
  const FS = MR.BRUIT + PANO + `in vec3 vP;uniform sampler2D uPano,uParts,uLoin;uniform sampler3D uZones;uniform vec3 uO,uF,uDelta,uZm,uZt;uniform vec4 uFlammes;uniform vec3 uMods;uniform float uT,uFo,uSens,uMonte,uModule,uFilet;uniform vec2 uRes,uCs;uniform float uBalai;out vec4 o;
/* fondu en grains, parti du sablier */
float front(vec2 f){vec2 p=(f-uCs)/uRes.y;return clamp(length(p*vec2(.62,.8))*.62+(br(f/uRes.y*9.)*.26+br(f/uRes.y*34.)*.13)+ha(floor(f/2.))*.16,0.,1.2);}
/* un filet de sable qui court au sol */
float ruisseau(vec2 p){float a=p.y*.55+uT*.0;float s=p.x-(.55*sin(p.y*.72+.6)+.22*sin(p.y*1.9+uT*.05)-1.15),l=.020+.022*br(vec2(p.y*1.7,uT*.07))+.02*smoothstep(4.,1.5,p.y);float d=abs(s)/l,g=ha(floor(p*vec2(150.,110.)+vec2(0.,-uT*26.)));return smoothstep(1.35,.55,d+.55*(g-.5))*smoothstep(3.2,3.45,p.y)*smoothstep(8.6,6.8,p.y);}
void main(){vec3 d=vP-uC;float e=0.,k=0.;vec2 gr=floor(gl_FragCoord.xy/2.);
/* le sablier pivote : ce qui est dans son passage lui cède la place (l'image reste la même, portée par ce qu'il y a derrière) */
if(uBalai>0.){vec3 q=vP-vec3(0.,6.8,0.);if(dot(q,q)<50.&&abs(dot(q,vec3(.866,0.,-.5)))<3.1&&ha(gr+1.)<uBalai)discard;}
if(uFo>=0.){e=front(gl_FragCoord.xy);k=uFo*1.36-.08;if(uSens<.5?e<k:e>=k)discard;if(uSens<.5){float f=clamp((k-e+.20)*5.,0.,1.);d.y+=uMonte*f*f*length(d)*.07*ha(gr+3.);d.xz*=1.+f*f*.05*(ha(gr+8.)-.5);}}
vec2 u=pano(d);float l=length(d);
/* caché depuis l'endroit du rendu ? on cherche, du côté où la tête est allée, le premier point visible, et on reflète au-delà */
float m=length(uDelta);vec2 pr=texture(uLoin,u).rg;vec2 b=smoothstep(vec2(0.),vec2(.004),u)*smoothstep(vec2(0.),vec2(.004),1.-u);vec3 x=texture(uPano,clamp(u,.0008,.9992)).rgb;
if(m>.002&&uBalai<.5&&l>pr.r*1.02+.04){float a=l*.90,c=l*.975-.02,vis=smoothstep(a,c,pr.r);if(vis<.99){vec4 s=vec4(0.);
/* le voisinage immédiat : au ras des bords */for(int i=0;i<4;i++){vec2 q=u+(i<2?vec2(i==0?1.:-1.,0.):vec2(0.,i==2?1.:-1.))*vec2(1.5/2048.,1.5/1147.);s+=vec4(texture(uPano,q).rgb,1.)*smoothstep(a,c,texture(uLoin,q).r)*.8;}
/* plus loin : de l'autre côté du bord, là où la tête est allée */float w=m*max(l-pr.r,0.)/pr.r+.006*l;vec3 dd=uDelta/m;for(int i=1;i<=8;i++){float k=float(i)/8.;vec2 q=pano(d+dd*w*k*2.1);s+=vec4(texture(uPano,q).rgb,1.)*smoothstep(a,c,texture(uLoin,q).r)*exp(-k*2.);}
if(s.a>.02)x=mix(x,mix(s.rgb/s.a,x,vis),smoothstep(.002,.010,m)*smoothstep(.02,.12,s.a));}}
x*=.25+.75*b.x*b.y;
if(uModule>.5){vec3 p=texture(uParts,u).rgb;float z=dot(texture(uZones,(vP-uZm)*uZt),uFlammes)+1.;/* les bougies font presque toute la lumière chaude : chacune sa zone */
float nuit=max(1.-p.r-p.g-p.b,0.);vec3 a=vec3(p.r*uMods.r*z,p.g*uMods.g,p.b*uMods.b);x*=a.r+a.g+a.b+nuit;}
if(uFilet>.5&&vP.y<.12&&vP.z>0.){float f=ruisseau(vP.xz);if(f>.003){float g=ha(floor(vP.xz*vec2(170.,120.)+vec2(0.,-uT*26.)));x=mix(x,vec3(.95,.58,.17)*(.35+1.2*dot(x,vec3(.4))+.55*g*g),f*.9);x+=vec3(1.,.75,.35)*f*step(.985,g)*1.6;}}
if(uFo>=0.&&uFo<1.){float a=abs(k-e),n=ha(gr+floor(uT*14.)),c=smoothstep(.070,0.,a);x+=vec3(1.,.57,.17)*(c*c*.40+c*c*step(.72,n)*1.9)*smoothstep(0.,.06,uFo)*smoothstep(1.,.9,uFo);}
o=vec4(x,dot(vP-uO,uF));}`;
  /* distances depuis l'endroit du rendu : six faces, puis remises dans l'image du panorama avec le plus proche des voisins */
  const FS_LOIN = `in vec3 vP;uniform vec3 uC;out vec4 o;void main(){o=vec4(length(vP-uC));}`;
  const FS_CARTE = `in vec2 vUv;uniform sampler2D uFace;uniform mat3 uFB;uniform vec2 uPas;out vec4 o;float l(vec2 u){float a=(u.x-.5)*${LARGE.toFixed(6)},b=(.5-u.y)*${HAUT.toFixed(6)};vec3 d=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b))*uFB;if(d.z<=.01||max(abs(d.x),abs(d.y))>d.z)return 99.;return textureLod(uFace,d.xy/d.z*.5+.5,0.).r;}
void main(){float c=l(vUv),m=c;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)m=min(m,l(vUv+vec2(i,j)*uPas));o=vec4(m,c,0.,1.);}`;

  MR.Decor = class {
    constructor() { this.p = MR.programme('décor', VS, FS); this.pLoin = MR.programme('distances', VS, FS_LOIN); this.pCarte = MR.programme('carte', null, FS_CARTE); this.scenes = new Map(); }
    async scene(chemin) {
      if (this.scenes.has(chemin)) return this.scenes.get(chemin);
      const pr = (async () => {
        const gl = MR.gl, [lieux, oct, env] = await Promise.all([MR.json(chemin + '/lieux.json'), MR.octets(chemin + '/decor.glb'), MR.image(chemin + '/env.webp')]), G = MR.glb(oct), S = { chemin, lieux, vues: new Map(), triangles: G.ind.length / 3 };
        S.maille = MR.maillage({ p: [0, 3, G.pos] }, G.ind); S.env = await MR.televerser(env, { mips: true, tour: true }); this.zones(S);
        for (const v of lieux.vues) S.vues.set(v.id, { id: v.id, pos: v.pos, az: v.az * RAD, el: v.el * RAD, B: MR.base(v.az * RAD, v.el * RAD) });
        return S;
      })();
      this.scenes.set(chemin, pr); pr.then((s) => this.scenes.set(chemin, s), () => this.scenes.delete(chemin)); return pr;
    }
    /* quelle bougie éclaire quel endroit : volume de quatre familles de tremblement */
    zones(S) {
      const gl = MR.gl, [X, Y, Z] = [28, 26, 28], m = [-11, -1, -11], t = [22, 27, 22], d = new Uint8Array(X * Y * Z * 4), F = S.lieux.flammes.filter((f) => f.g !== 'lampe').map((f, i) => [f.p[0], f.p[1], f.p[2], (i * 7 + (i >> 2)) % 4]); S.zm = m; S.zt = t.map((v) => 1 / v);
      for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o += 4) { const p = [m[0] + (i + .5) / X * t[0], m[1] + (j + .5) / Y * t[1], m[2] + (k + .5) / Z * t[2]], w = [0, 0, 0, 0]; let s = 1e-6; for (const f of F) { const a = p[0] - f[0], b = p[1] - f[1], c = p[2] - f[2], q = a * a + b * b + c * c + .35, v = 1 / (q * q); w[f[3]] += v; s += v; } for (let c = 0; c < 4; c++) d[o + c] = 255 * w[c] / s; }
      S.zones = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, S.zones); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, X, Y, Z, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    }
    /* charge une vue ; doux = par petites bandes, sans gêner l'image en cours */
    vue(S, id, doux) {
      const v = S.vues.get(id); if (!v) return Promise.reject(new Error('vue inconnue : ' + id)); v.vu = performance.now();
      if (!v.charge) v.charge = (async () => { const [a, b] = await Promise.all([MR.image(S.chemin + '/' + id + '.webp'), MR.image(S.chemin + '/' + id + '-parts.webp')]); v.pano = await MR.televerser(a, { doux }); v.parts = await MR.televerser(b, { brut: true, doux }); this.distances(S, v); v.prete = true; return v; })().catch((e) => { v.charge = null; throw e; });
      return v.charge;
    }
    oublier(v) { const gl = MR.gl; if (!v.prete) return; for (const k of ['pano', 'parts', 'loin']) gl.deleteTexture(v[k]); v.prete = false; v.charge = null; }
    base3(B) { return new Float32Array([...B.d, ...B.h, ...B.f]); }
    distances(S, v) {
      const gl = MR.gl, n = Math.min(2048, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)), L = 2048, H = 1147, f = MR.cible(n, n, MR.sait.flottant ? [gl.R32F, gl.RED, gl.FLOAT] : MR.sait.hdr, { prof: true, filtre: gl.NEAREST }), c = MR.cible(L, H, MR.sait.flottant ? [gl.RG16F, gl.RG, gl.HALF_FLOAT] : MR.sait.hdr), proj = MR.perspective(1, 1, .05, 60), { d, h, f: a } = v.B, moins = (x) => x.map((y) => -y);
      c.viser(); gl.clearColor(99, 99, 99, 99); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LESS); gl.depthMask(true);
      /* cinq faces (devant, côtés, dessus, dessous), dans le repère incliné de la vue */
      for (const [x, y, z, l] of [[d, h, a, [1, 0, 0, 0, 1, 0, 0, 0, 1]], [moins(a), h, d, [0, 0, -1, 0, 1, 0, 1, 0, 0]], [a, h, moins(d), [0, 0, 1, 0, 1, 0, -1, 0, 0]], [d, moins(a), h, [1, 0, 0, 0, 0, -1, 0, 1, 0]], [d, a, moins(h), [1, 0, 0, 0, 0, 1, 0, -1, 0]]]) {
        f.viser(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clearColor(99, 99, 99, 99); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.pLoin.utiliser().v('uC', v.pos).m4('uVP', MR.mul(proj, MR.vue({ d: x, h: y, f: z }, v.pos))); S.maille.dessiner();
        c.viser(); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE); this.pCarte.utiliser().m3('uFB', new Float32Array(l)).f('uPas', 1 / L, 1 / H).tex('uFace', 0, f.t); MR.plein();
      }
      gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); v.loin = c.t; gl.deleteFramebuffer(c.fb); f.jeter(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    /* o : { fondu (-1 = aucun), sens (0 : s'en va, 1 : arrive), monte, flammes[4], mods[3], module } */
    dessiner(C, S, v, o) {
      const gl = MR.gl, P = this.p.utiliser(); P.m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).v('uC', v.pos).v('uDelta', MR.V3.moins(C.o, v.pos)).m3('uBase', this.base3(v.B)).f('uT', C.t % 600).f('uRes', C.l, C.h).f('uCs', C.cs[0] * C.l, C.cs[1] * C.h).f('uFo', o.fondu).f('uSens', o.sens).f('uMonte', o.monte).f('uModule', o.module ? 1 : 0).f('uBalai', o.balai || 0).f('uFilet', o.filet ? 1 : 0).v('uFlammes', o.flammes).v('uMods', o.mods).v('uZm', S.zm).v('uZt', S.zt);
      P.tex('uPano', 0, v.pano).tex('uParts', 1, v.parts).tex('uLoin', 2, v.loin).tex('uZones', 3, S.zones, gl.TEXTURE_3D); S.maille.dessiner();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
