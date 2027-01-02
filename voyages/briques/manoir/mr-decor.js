/* Le manoir · la pièce : un rendu de cinéma relu depuis l'endroit où il a été pris. Aucune géométrie sur l'appareil : une seule passe plein écran par point, quel que soit le détail du décor.
   D = new MR.Decor() ; await D.scene(chemin) → scène ; await D.vue(scene, id) → vue prête ; D.tailler(L, H) ; D.garder(C, v, o) ; D.eclairer(C, v, o) ; D.fond(C, v, o).
   garder : remet le panorama (couleur, parts de lumière, ce qui passe devant le sablier) dans deux toiles à la taille de l'écran ; inutile quand la tête n'a pas bougé.
   eclairer, fond : la lumière vivante, multipliée par-dessus ; à l'écran, ou dans la petite image que le verre réfracte.
   La tête bouge de quelques centimètres : chaque point est relu là où son vrai relief l'envoie (carte des distances faite à la construction, voir loin.mjs) ; ce qu'un bord découvre prolonge le décor voisin. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, RAD = MR.RAD, V3 = MR.V3, LARGE = 150 * RAD, HAUT = 84 * RAD, GX = 64, GY = 36;
  const PANO = MR.PANO = `vec2 pano(vec3 d,mat3 b){d=normalize(d*b);return vec2(.5+atan(d.x,d.z)/${LARGE.toFixed(6)},.5-asin(clamp(d.y,-1.,1.))/${HAUT.toFixed(6)});}
`;
  /* la grille : sens du regard et relief, calculés tous les trente points, exacts au vingtième de point entre deux */
  const GRILLE = `uniform vec3 uRd,uRh,uF;uniform vec2 uJit;vec2 grille(){int c=gl_VertexID/6,k=gl_VertexID%6;ivec2 i=ivec2(c%${GX},c/${GX})+ivec2(k==1||k==2||k==4?1:0,k==2||k==4||k==5?1:0);return vec2(i)/vec2(${GX}.,${GY}.);}
vec3 rayon(vec2 u){u=u*2.-1.-uJit;return uF+uRd*u.x+uRh*u.y;}
`;
  const RELIEF = `void relief(vec3 n,mat3 b,vec3 D,out vec2 u,out vec2 g,out float k){u=pano(n,b);g=(pano(n+D*.15,b)-u)/.15;k=dot(n,D);}
`;
  const VS_GARDER = (f) => PANO + GRILLE + RELIEF + `uniform mat3 uBase;uniform vec3 uDelta;out vec2 vA,vG;out float vK,vN;${f ? 'uniform mat3 uBase2;uniform vec3 uDelta2;out vec2 vA2,vG2;out float vK2;' : ''}
void main(){vec2 p=grille();vec3 n=normalize(rayon(p));vN=dot(n,uF);relief(n,uBase,uDelta,vA,vG,vK);${f ? 'relief(n,uBase2,uDelta2,vA2,vG2,vK2);' : ''}gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const FRONT = `uniform float uFo,uT,uMonte;uniform vec2 uRes,uCs;
float front(vec2 f){vec2 p=(f-uCs)/uRes.y;return clamp(length(p*vec2(.62,.8))*.62+(br(f/uRes.y*9.)*.26+br(f/uRes.y*34.)*.13)+ha(floor(f/2.))*.16,0.,1.2);}
`;
  const FS_GARDER = (f) => MR.BRUIT + (f ? FRONT : '') + `in vec2 vA,vG;in float vK,vN;uniform sampler2D uPano,uParts,uLoin,uPres,uDevant;uniform float uBalai;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
${f ? 'in vec2 vA2,vG2;in float vK2;uniform sampler2D uPano2,uParts2,uLoin2,uPres2,uDevant2;' : ''}
/* où lire ? on part du relief le plus proche des environs et on corrige trois fois ; au ras d'un bord qui découvre, les deux dernières réponses diffèrent */
vec2 lire(sampler2D L,sampler2D M,vec2 u,vec2 g,float k,out float w){if(dot(g,g)<1e-9){w=texture(L,u).r;return u;}
float a=texture(M,u).r;a=texture(L,u+g*a).r;a*=1.+a*k;float b=texture(L,u+g*a).r;b*=1.+b*k;float c=texture(L,u+g*b).r;c*=1.+c*k;w=min(b,c);float h=max(b,c);vec2 q=u+g*w,p=u+g*h;if(h-w<.04*h||dot(p-q,p-q)<1e-7)return p;
/* découvert : le vrai point (q) est caché derrière le bord, p est déjà du fond. On cherche le bord entre les deux et on prolonge le fond en miroir : aucune couture */
float m=(w+h)*.5;vec2 s=p,f=q;for(int i=0;i<4;i++){vec2 e=(s+f)*.5;if(texture(L,e).r<m)s=e;else f=e;}vec2 r=s+(s-q);return texture(L,r).r<m?r:s;}
float masque(vec2 m){return uBalai>0.&&ha(floor(gl_FragCoord.xy/2.)+1.)<uBalai?m.g:m.r;}
void main(){float w;vec2 u;${f ? `vec2 gr=floor(gl_FragCoord.xy/2.);float e=front(gl_FragCoord.xy),k=uFo*1.36-.08;if(e>=k){u=lire(uLoin2,uPres2,vA2,vG2,vK2,w);/* la scène qui s'en va monte en grains */float f=clamp((k-e+.20)*5.,0.,1.);u+=f*f*vec2(.02*(ha(gr+8.)-.5),-uMonte*.0478*ha(gr+3.));
u=clamp(u,.0008,.9992);o0=vec4(textureLod(uPano2,u,0.).rgb,masque(textureLod(uDevant2,u,0.).rg));o1=vec4(textureLod(uParts2,u,0.).rgb,clamp(vN/max(w,.01)/40.,0.,1.));return;}` : ''}
u=lire(uLoin,uPres,vA,vG,vK,w);vec2 b=smoothstep(vec2(0.),vec2(.004),u)*smoothstep(vec2(0.),vec2(.004),1.-u);u=clamp(u,.0008,.9992);
o0=vec4(textureLod(uPano,u,0.).rgb*(.25+.75*b.x*b.y),masque(textureLod(uDevant,u,0.).rg));o1=vec4(textureLod(uParts,u,0.).rgb,clamp(vN/max(w,.01)/40.,0.,1.));}`;
  /* la lumière vivante ; fond : pour le verre, avec la distance */
  const VS_ECLAIRER = PANO + GRILLE + `uniform mat3 uBase;out vec2 vA;void main(){vec2 p=grille();vA=pano(rayon(p),uBase);gl_Position=vec4(p*2.-1.,0.,1.);}`;
  const FS_ECLAIRER = (fond) => MR.BRUIT + FRONT + `in vec2 vA;uniform sampler2D uA,uB,uZones;uniform vec4 uFlammes;uniform vec3 uMods,uTeinte;uniform float uModule,uGrain;uniform vec2 uDec,uPetit;out vec4 o;
void main(){${fond ? 'vec2 f=(gl_FragCoord.xy-uDec)/uPetit;vec4 a=texture(uA,f),p=texture(uB,f);f*=uRes;' : 'vec2 f=gl_FragCoord.xy;ivec2 i=ivec2(f);vec4 a=texelFetch(uA,i,0),p=texelFetch(uB,i,0);'}vec3 x=a.rgb;
if(uModule>.5){float z=dot(texture(uZones,vA),uFlammes)+1.;/* les bougies font presque toute la lumière chaude : chacune sa zone */x*=p.r*uMods.r*z+p.g*uMods.g*uTeinte+p.b*uMods.b+max(1.-p.r-p.g-p.b,0.);}
/* le front de grains, entre les deux scènes */if(uFo>=0.&&uFo<1.){vec2 gr=floor(f/2.);float e=front(f),k=uFo*1.36-.08,d=abs(k-e),n=ha(gr+floor(uT*14.)),c=smoothstep(.070,0.,d);x+=vec3(1.,.57,.17)*(c*c*.40+c*c*step(.72,n)*1.9)*smoothstep(0.,.06,uFo)*smoothstep(1.,.9,uFo);}
${fond ? '/* ce qui passe devant le sablier sera reposé à pleine définition par-dessus : ici, il ne doit ni trouer le verre ni s\'y refléter de près */o=vec4(x,a.a>.5?40.:p.a*40.);' : `
/* toile mince (six et cinq chiffres binaires) : un grain d'un demi-pas évite les marches */x*=1.+(ha(gl_FragCoord.xy+.5)-.5)*uGrain*vec3(1./64.,1./64.,1./32.);o=vec4(x,1.);`}}`;
  /* un filet de sable qui court au sol */
  const VS_RUISSEAU = `uniform mat4 uVP;uniform vec3 uO,uF;out vec3 vP;out float vD;void main(){int k=gl_VertexID;vec2 c=vec2((k&1)==1?1.:0.,(k&2)==2?1.:0.);vP=vec3(mix(-2.3,0.,c.x),.004,mix(3.2,8.6,c.y));vD=dot(vP-uO,uF);gl_Position=uVP*vec4(vP,1.);}`;
  const FS_RUISSEAU = MR.BRUIT + `in vec3 vP;in float vD;uniform sampler2D uA,uB;uniform float uT,uForce;out vec4 o;
float ruisseau(vec2 p){float s=p.x-(.55*sin(p.y*.72+.6)+.22*sin(p.y*1.9+uT*.05)-1.15),l=.020+.022*br(vec2(p.y*1.7,uT*.07))+.02*smoothstep(4.,1.5,p.y);float d=abs(s)/l,g=ha(floor(p*vec2(150.,110.)+vec2(0.,-uT*26.)));return smoothstep(1.35,.55,d+.55*(g-.5))*smoothstep(3.2,3.45,p.y)*smoothstep(8.6,6.8,p.y);}
void main(){float f=ruisseau(vP.xz)*uForce;if(f<.003)discard;ivec2 i=ivec2(gl_FragCoord.xy);if(vD>texelFetch(uB,i,0).a*40.+.06*vD+.1)discard;vec3 x=texelFetch(uA,i,0).rgb;float g=ha(floor(vP.xz*vec2(170.,120.)+vec2(0.,-uT*26.)));
o=vec4(vec3(.95,.58,.17)*(.35+1.2*dot(x,vec3(.4))+.55*g*g)*f*.9+vec3(1.,.75,.35)*f*step(.985,g)*1.6,f*.9);}`;
  /* à l'ouverture d'une vue, trois petites images : distances décodées, relief le plus proche des environs, zones des bougies */
  const FS_DECODE = 'uniform sampler2D uS;out vec4 o;void main(){vec2 c=floor(texelFetch(uS,ivec2(gl_FragCoord.xy),0).rg*255.+.5);float q=(c.r*16.+floor(c.g/16.))/4095.;o=vec4(max(q*q*2.,.011));}';
  const FS_PRES = 'uniform sampler2D uS;uniform int uK,uR;out vec4 o;void main(){ivec2 m=textureSize(uS,0)-1,i=ivec2(gl_FragCoord.xy)*uK;float a=0.;for(int y=-uR;y<uK+uR;y++)for(int x=-uR;x<uK+uR;x++)a=max(a,texelFetch(uS,clamp(i+ivec2(x,y),ivec2(0),m),0).r);o=vec4(a);}';
  const FS_ZONES = `in vec2 vUv;uniform sampler2D uLoin;uniform sampler3D uVol;uniform mat3 uBase;uniform vec3 uC,uZm,uZt;out vec4 o;void main(){float a=(vUv.x-.5)*${LARGE.toFixed(6)},b=(.5-vUv.y)*${HAUT.toFixed(6)};vec3 d=uBase*vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));o=texture(uVol,(uC+d/texture(uLoin,vUv).r-uZm)*uZt);}`;

  MR.Decor = class {
    constructor() {
      const P = MR.programme; this.pGarder = P('décor gardé', VS_GARDER(0), FS_GARDER(0)); this.pFondu = P('décor en fondu', VS_GARDER(1), FS_GARDER(1)); this.pEclairer = P('lumière du décor', VS_ECLAIRER, FS_ECLAIRER(0)); this.pFond = P('fond du verre', VS_ECLAIRER, FS_ECLAIRER(1)); this.pRuisseau = P('ruisseau', VS_RUISSEAU, FS_RUISSEAU);
      this.pDecode = P('distances', null, FS_DECODE); this.pPres = P('proches', null, FS_PRES); this.pZones = P('zones', null, FS_ZONES); this.scenes = new Map(); this.T = null; this.cle = '';
    }
    async scene(chemin) {
      if (this.scenes.has(chemin)) return this.scenes.get(chemin);
      const pr = (async () => {
        const [lieux, env] = await Promise.all([MR.json(chemin + '/lieux.json'), MR.bitmap(chemin + '/env.webp')]), S = { chemin, lieux, vues: new Map() };
        S.env = await MR.televerser(env, { mips: true, tour: true, doux: true }); if (env.close) env.close(); await this.zones(S);
        for (const v of lieux.vues) S.vues.set(v.id, { id: v.id, scene: S, pos: v.pos, az: v.az * RAD, el: v.el * RAD, B: MR.base(v.az * RAD, v.el * RAD) });
        for (const v of S.vues.values()) v.b3 = new Float32Array([...v.B.d, ...v.B.h, ...v.B.f]); return S;
      })();
      this.scenes.set(chemin, pr); pr.then((s) => this.scenes.set(chemin, s), () => this.scenes.delete(chemin)); return pr;
    }
    /* quelle bougie éclaire quel endroit : volume de quatre familles de tremblement */
    async zones(S) {
      const gl = MR.gl, [X, Y, Z] = [28, 26, 28], m = [-11, -1, -11], t = [22, 27, 22], d = new Uint8Array(X * Y * Z * 4), F = S.lieux.flammes.filter((f) => f.g !== 'lampe').map((f, i) => [f.p[0], f.p[1], f.p[2], (i * 7 + (i >> 2)) % 4]); S.zm = m; S.zt = t.map((v) => 1 / v);
      for (let k = 0, o = 0; k < Z; k++) { if (!(k % 4)) await MR.creneau();   // (par tranches : des centaines de milliers de distances)
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o += 4) { const p0 = m[0] + (i + .5) / X * t[0], p1 = m[1] + (j + .5) / Y * t[1], p2 = m[2] + (k + .5) / Z * t[2], w = [0, 0, 0, 0]; let s = 1e-6; for (const f of F) { const a = p0 - f[0], b = p1 - f[1], c = p2 - f[2], q = a * a + b * b + c * c + .35, v = 1 / (q * q); w[f[3]] += v; s += v; } for (let c = 0; c < 4; c++) d[o + c] = 255 * w[c] / s; } }
      S.zones = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, S.zones); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, X, Y, Z, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    }
    /* charge une vue ; doux = par petites bandes, sans gêner l'image en cours */
    vue(S, id, doux) {
      const v = S.vues.get(id); if (!v) return Promise.reject(new Error('vue inconnue : ' + id)); v.vu = performance.now();
      if (!v.charge) v.charge = (async () => {
        const b = S.chemin + '/' + id, noms = ['.webp', '-parts.webp', '-devant.webp', '-loin.webp'], opts = [{}, { brut: true }, { deux: true }, { brut: true }], T = [];
        /* une image à la fois : décodée hors du fil principal, envoyée par bandes, rendue aussitôt */
        let lg = 0, ht = 0;
        for (let i = 0; i < 4; i++) { if (doux) await MR.creneau(); const im = await MR.bitmap(b + noms[i]); T.push(await MR.televerser(im, { ...opts[i], doux })); lg = im.naturalWidth || im.width; ht = im.naturalHeight || im.height; if (im.close) im.close(); }
        [v.pano, v.parts, v.devant] = T; await this.preparer(S, v, T[3], lg, ht, doux); v.prete = true; return v;
      })().catch((e) => { v.charge = null; throw e; });
      return v.charge;
    }
    async preparer(S, v, brut, l, h, doux) {
      /* trois petits calculs sur la carte graphique, chacun à son image quand c'est en cachette ; l'état du contexte est reposé à chaque fois */
      const suite = async () => { if (doux) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); await MR.creneau(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); } };
      if (doux) await MR.creneau();
      const gl = MR.gl, r = MR.sait.demi ? [gl.R16F, gl.RED, gl.HALF_FLOAT] : [gl.R8, gl.RED, gl.UNSIGNED_BYTE], K = 8, a = MR.cible(l, h, r), q = MR.cible(Math.ceil(l / K), Math.ceil(h / K), r, { filtre: gl.NEAREST }), b = MR.cible(q.l, q.h, r), z = MR.cible(512, 287, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      a.viser(); this.pDecode.utiliser().tex('uS', 0, brut); MR.plein(); await suite(); q.viser(); this.pPres.utiliser().i('uK', K).i('uR', 0).tex('uS', 0, a.t); MR.plein(); b.viser(); this.pPres.i('uK', 1).i('uR', 3).tex('uS', 0, q.t); MR.plein(); await suite();
      z.viser(); this.pZones.utiliser().m3('uBase', v.b3).v('uC', v.pos).v('uZm', S.zm).v('uZt', S.zt).tex('uLoin', 0, a.t).tex('uVol', 1, S.zones, gl.TEXTURE_3D); MR.plein();
      v.loin = a.t; v.pres = b.t; v.zones = z.t; for (const c of [a, b, z]) gl.deleteFramebuffer(c.fb); q.jeter(); gl.deleteTexture(brut); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    oublier(v) { const gl = MR.gl; if (!v.prete) return; for (const k of ['pano', 'parts', 'devant', 'loin', 'pres', 'zones', 'ancien']) if (v[k]) { gl.deleteTexture(v[k]); v[k] = null; } v.prete = false; v.charge = null; }
    tailler(L, H) { const gl = MR.gl; if (this.T && this.T.l === L && this.T.h === H) return; if (this.T) this.T.jeter(); this.T = MR.reunir(L, H, [MR.texture(L, H, [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE]), MR.texture(L, H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE])]); this.cle = ''; }
    regard(P, C) { return P.v('uRd', C.d.map((x) => x * C.tx)).v('uRh', C.h3.map((x) => x * C.ty)).v('uF', C.f); }
    grille() { const gl = MR.gl; gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLES, 0, GX * GY * 6); }
    /* o : { de: vue quittée, p: part du fondu, monte, balai } ; renvoie vrai si la toile a été refaite */
    garder(C, v, o) {
      const gl = MR.gl, f = !!o.de, cle = f || o.balai > 0 ? '' : v.scene.chemin + v.id + C.pose; if (cle && cle === this.cle && !o.forcer) return false; this.cle = cle;
      const P = this.regard((f ? this.pFondu : this.pGarder).utiliser(), C).f('uJit', 0, 0).f('uBalai', o.balai || 0).m3('uBase', v.b3).v('uDelta', V3.moins(C.o, v.pos)).tex('uPano', 0, v.pano).tex('uParts', 1, v.parts).tex('uLoin', 2, v.loin).tex('uPres', 3, v.pres).tex('uDevant', 4, v.devant);
      if (f) this.fondu(P, C, o).m3('uBase2', o.de.b3).v('uDelta2', V3.moins(C.o, o.de.pos)).tex('uPano2', 5, o.de.pano).tex('uParts2', 6, o.de.parts).tex('uLoin2', 7, o.de.loin).tex('uPres2', 8, o.de.pres).tex('uDevant2', 9, o.de.devant);
      this.T.viser(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); this.grille(); return true;
    }
    fondu(P, C, o) { return P.f('uFo', o.de ? o.p : -1).f('uT', C.t % 600).f('uMonte', o.monte || 0).f('uRes', this.T.l, this.T.h).f('uCs', C.cs[0] * this.T.l, C.cs[1] * this.T.h); }
    lumiere(P, C, v, o) { return this.regard(P, C).m3('uBase', v.b3).v('uFlammes', o.flammes).v('uMods', o.mods).v('uTeinte', o.teinte || [1, 1, 1]).f('uModule', o.module ? 1 : 0).tex('uA', 0, this.T.ts[0]).tex('uB', 1, this.T.ts[1]).tex('uZones', 2, v.zones); }
    eclairer(C, v, o) { this.fondu(this.lumiere(this.pEclairer.utiliser(), C, v, o), C, o).f('uJit', 0, 0).f('uGrain', o.grain ? 1 : 0); this.grille(); }
    /* la même chose, en petit et décalée d'une fraction de point (C : contexte de la petite image) ; alpha = distance */
    fond(C, v, o) { this.fondu(this.lumiere(this.pFond.utiliser(), C, v, o), C, o).f('uJit', 2 * C.jx / C.l, 2 * C.jy / C.h).f('uDec', C.jx, C.jy).f('uPetit', C.l, C.h); this.grille(); }
    /* mélange (UN, UN − ALPHA) déjà posé */
    ruisseau(C, force) { const gl = MR.gl; this.pRuisseau.utiliser().m4('uVP', C.VP).v('uO', C.o).v('uF', C.f).f('uT', C.t % 600).f('uForce', force).tex('uA', 0, this.T.ts[0]).tex('uB', 1, this.T.ts[1]); gl.bindVertexArray(MR.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
