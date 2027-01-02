/* La moulure vue de très près : bois ciré, rainure, poussière, clous de laiton, boutons perdus ; et la trace de bave, qui raconte tout le chemin.
   La trace se pose sur n'importe quel sol : bave.glsl ne demande que la position, et la position des couloirs (ES.couloir). */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, K = ES.chair, D = ES.decor = {};
  /* le chemin de chacun : couloir et méandres, en mm, fonction du seul chemin parcouru s (mm) → le même calcul place l'escargot et sa trace */
  D.COULOIRS = [[30, 0.3], [-31, 2.1], [0, 4.4], [-60, 1.2], [54, 5.1]];
  D.couloir = (i, s) => { const [z, p] = D.COULOIRS[i]; return z + 5.5 * Math.sin(s * .0061 + p) + 3 * Math.sin(s * .0173 + p * 2.7) + 1.1 * Math.sin(s * .047 + p * 5); };
  D.cap = (i, s) => Math.atan((D.couloir(i, s + 3) - D.couloir(i, s - 3)) / 6);
  const NS = 128;
  /* la trace dans le nuanceur du sol : couloirs, âge (texture NS × 5), cartes de bave */
  D.bave = (T, C) => {
    const d = new Float32Array(NS * 5 * 4), t = new T.DataTexture(d, NS, 5, T.RGBAFormat, T.FloatType); t.needsUpdate = true;
    return { ages: d, tex: t, uniforms: { tBa: { value: C.baveN }, tBp: { value: C.baveP }, tAge: { value: t }, uCo: { value: D.COULOIRS.map(([z, p]) => new T.Vector2(z, p)) }, uFen: { value: new T.Vector2(-400, 800) }, uLarge: { value: [1, 1, 1, 1, 1] }, uDec: { value: [0, 0, 0, 0, 0] } }, glsl: `
uniform sampler2D tBa,tBp,tAge;uniform vec2 uCo[5];uniform vec2 uFen;uniform float uLarge[5];uniform float uDec[5];float gEp=0.,gIr=0.,gAge=0.,gBul=0.;
float coul(int i,float s){float p=uCo[i].y;return uCo[i].x+5.5*sin(s*.0061+p)+3.*sin(s*.0173+p*2.7)+1.1*sin(s*.047+p*5.);}
/* → (présence, rugosité, éclat, irisation) ; change la normale */
vec4 bave(vec3 P,vec3 V,inout vec3 N){if(N.y<.6)return vec4(0.);vec4 o=vec4(0.);
for(int i=0;i<5;i++){float la=uLarge[i];if(la<=0.)continue;float s=P.x+uGlisse+uDec[i];float dz=P.z-coul(i,s);if(abs(dz)>la*1.25)continue;
float fx=(P.x-uFen.x)/uFen.y;vec2 a0=texelFetch(tAge,ivec2(clamp(int(fx*${NS}.),0,${NS - 1}),i),0).rg,a1=texelFetch(tAge,ivec2(clamp(int(fx*${NS}.)+1,0,${NS - 1}),i),0).rg;vec2 ag=mix(a0,a1,fract(fx*${NS}.));if(ag.y<.01)continue;
vec2 q=vec2(s/130.+float(i)*.37,.5+dz/(la*2.3));float ras=sat(V.y*2.2);vec2 dx=vec2(length(dFdx(P.xz)),length(dFdy(P.xz)));float lod=log2(max(1.,max(dx.x,dx.y)*7.9));vec3 n=textureLod(tBa,q,lod).rgb,p=textureLod(tBp,q,lod*.8).rgb;float ep=textureLod(tBa,q,lod+2.2).b;float vieux=ag.x;/* 0 fraîche … 1 trois jours */
float ma=p.r-.5+.05*sin(s*.11+float(i));float pre=smoothstep(-.02*lod,.035+.05*lod,ma)*ag.y;
/* en séchant : elle se craquelle, puis des écailles manquent, d'abord au milieu */
float ec=smoothstep(.04,.30,fract(p.g*1.3333))*.0+smoothstep(.05,.35,p.g);float sec=smoothstep(.05,.5,vieux);pre*=mix(1.,ec,sec*.85);float manque=texture2D(tBp,q*vec2(.43,.9)+.21).b;pre*=1.-smoothstep(.62-.34*vieux,.74-.30*vieux,manque)*sec*(.55+.45*vieux)*(1.-smoothstep(.35,.0,ma)*.5);
float vif=pre*(1.-o.x);vec2 m=(n.xy*2.-1.)*mix(.75,1.05,sec);vec3 N2=normalize(N+vec3(m.x,0.,m.y)+sec*.10*vec3(p.g-.5,0.,p.b-.5));N=normalize(mix(N,normalize(mix(vec3(0.,1.,0.),N2,.35+.65*ras)),pre));
o.x=max(o.x,pre*mix(.95,.62,vieux));o.y=mix(.07+.05*p.b,.20+.14*p.b,sec);o.z=mix(3.2,1.2,vieux);o.w=pre*mix(.5,1.,sec)*(1.-.4*vieux);gEp=.9+1.1*ep+.5*textureLod(tBp,q,lod+2.).b;gAge=vieux;gBul=n.b;}return o;}
/* lame mince : les couleurs glissent avec l'angle du regard, et seulement dans le reflet */
vec3 baveIris(vec3 V,vec3 N,float nv){float ct=sqrt(1.-(1.-nv*nv)/1.96);vec3 f=.5+.5*cos(gEp*ct*vec3(11.,13.2,16.)+vec3(0.,.6,1.3));return mix(vec3(.5),f,.26);}
` };
  };
  /* les âges : pour chaque coureur, quand est-il passé là ? passe(i, sMetres) → âge en ms, ou −1 */
  D.NS = NS;

  /* profil de la moulure : [z, y] ; le dessus est à y = 0 */
  const PROFIL = (() => { const p = [[-96, 0], [-60, 0], [-20, 0], [20, 0], [68.2, 0], [69, -.25], [69.6, -1.3], [70.2, -2.1], [70.9, -2.3], [71.6, -2.1], [72.2, -1.3], [72.8, -.25], [73.6, 0], [80, 0]]; for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([80 + 9 * Math.sin(a), -9 + 9 * Math.cos(a)]); } p.push([89, -15], [84, -17]); for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push([84 - 30 * Math.sin(a), -47 + 30 * Math.cos(a) * 1]); } p.push([54, -70], [60, -74], [60, -84], [52, -90], [52, -700]); return p; })();
  D.moulure = (T, demi = 620) => {
    const pos = [], nor = [], uv = [], ix = [], n = PROFIL.length; let l = 0;
    const N = (i) => { const a = PROFIL[Math.max(0, i - 1)], b = PROFIL[Math.min(n - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y); return [-y / d, x / d]; };
    for (let i = 0; i < n; i++) { if (i) l += Math.hypot(PROFIL[i][0] - PROFIL[i - 1][0], PROFIL[i][1] - PROFIL[i - 1][1]); const [nz, ny] = N(i); for (const x of [-demi, demi]) { pos.push(x, PROFIL[i][1], PROFIL[i][0]); nor.push(0, ny, nz); uv.push(0, l); } }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  };
  /* matière des petits objets : couleur, rugosité, métal ; grain par la carte des stries */
  D.solide = (T, L, C, o) => K.matiere(T, `varying vec3 vP,vN;varying vec3 vL;
#ifdef SEMIS
attribute vec3 aC;varying vec3 vC;
#endif
void main(){vL=position;vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef SEMIS
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;vC=aC;
#endif
vec4 W=modelMatrix*p;vP=W.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*W;}`, `varying vec3 vP,vN,vL;uniform vec3 uC;uniform float uRo,uMe,uNacre,uGrain;uniform sampler2D tCN;
#ifdef SEMIS
varying vec3 vC;
#endif
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 g=texture2D(tCN,vL.xz*.021+vL.y*.05).rgb;vec3 Nd=normalize(N+vec3(g.x-.5,0.,g.y-.5)*uGrain);vec3 c=uC*(.8+.4*g.r);
#ifdef SEMIS
c=vC;
#endif
float us=g.b*uGrain;c*=1.-us*.5;float ro=uRo+us*.25;vec3 F0=mix(vec3(.045),c,uMe);float oc=ciel(vP,N,-1,-1)*mix(.45,1.,smoothstep(-.2,3.,vP.y));vec3 dif=vec3(0.),spe=vec3(0.);
for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 L=d/dl;vec3 E=uLC[i]*(1e4/(dl*dl));float om=i==0?ombre0(vP,N,L):1.;for(int k=0;k<10;k++){if(k>=uNOc)break;if(i==0&&uOc[k].w>9.)continue;om*=mix(1.,omSph(vP,L,dl,uOc[k],uLR[i]),.9);}
dif+=E*(sat(dot(Nd,L))+uNacre*.2)*om;spe+=E*om*F0/.045*speculaire(Nd,V,L,ro,.045,uLR[i]/dl);}
vec3 R=reflect(-V,Nd);float nv=sat(dot(Nd,V));vec3 f=F0+(1.-F0)*pow(1.-nv,5.);spe+=env(R,1.+ro*6.)*f*oc;
if(uNacre>0.)spe+=uNacre*.16*(.5+.5*cos(vec3(0.,2.1,4.2)+nv*9.+g.r*5.+vL.x*.25))*(sh(N)*oc+dif*.3);
gl_FragColor=vec4(c*(1.-uMe)*(dif/PI+sh(Nd)*oc/PI)+spe,1.);}`, { uC: { value: K.couleur(T, o.c) }, uRo: { value: o.ro }, uMe: { value: o.me || 0 }, uNacre: { value: o.nacre || 0 }, uGrain: { value: o.grain == null ? .5 : o.grain }, tCN: { value: C.coqN } }, L, o.semis ? { SEMIS: 1 } : {});
  /* la toile du dossard : trame, chaîne, bord effiloché */
  D.toile = (T, L, c) => K.matiere(T, 'varying vec3 vP,vN;varying vec2 vU;void main(){vU=uv;vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*W;}', `varying vec3 vP,vN;varying vec2 vU;uniform vec3 uC;void main(){vec2 q=vU*vec2(30.,26.);vec2 c=floor(q),f=fract(q)-.5;float h1=hash(vec2(c.x,3.)),h2=hash(vec2(7.,c.y));
float b=min(min(vU.x,1.-vU.x)*30.,min(vU.y,1.-vU.y)*26.);float eff=b<2.?1.:0.;/* au bord, un fil sur deux dépasse */
bool dx=min(vU.x,1.-vU.x)*30.<1.2+1.2*h2,dy=min(vU.y,1.-vU.y)*26.<1.2+1.2*h1;float lo=1.-smoothstep(.22,.6,max(length(dFdx(q)),length(dFdy(q))));if(lo>.5){if(dx&&abs(f.y)>.26)discard;if(dy&&abs(f.x)>.26)discard;if(dx&&dy)discard;}
float dessus=mod(c.x+c.y,2.);if(dx)dessus=1.;if(dy)dessus=0.;/* 1 : la trame (fil horizontal) passe dessus */
float t=dessus>.5?f.y:f.x,l=dessus>.5?f.x:f.y;float ro=sqrt(max(0.,1.-t*t*3.9));float ht=mix(.62,ro*(1.-l*l*1.6),lo);
vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;vec3 dU=dFdx(vP)*dFdy(vU.y)-dFdy(vP)*dFdx(vU.y);vec3 T=normalize(dU+1e-5),B=cross(N,T);
float tors=.5+.5*sin((l*9.+t*7.)*1.6);vec3 n=normalize(N+(dessus>.5?B*t+T*l*.6:T*t+B*l*.6)*1.5*lo);vec3 a=uC*(.45+.62*ht)*(.84+.2*(dessus>.5?h2:h1))*(.9+.16*tors);a*=.9+.2*hash(c+.5);
float oc=ciel(vP,N,-1,-1);vec3 o=vec3(0.);for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 L=d/dl;float om=i==0?ombre0(vP,N,L):1.;o+=uLC[i]*(1e4/(dl*dl))*om*(a*sat((dot(n,L)+.25)/1.25)/PI+.10*a*pow(1.-sat(dot(n,V)),3.)*sat(dot(n,L)+.3));}o+=a*sh(n)*oc/PI;gl_FragColor=vec4(o,1.);}`, { uC: { value: K.couleur(T, c) } }, L);
  /* le fil des coutures, et le bouton qu'on y coud en pariant */
  D.couture = (T, L, C, points, c, ray = .15) => { const pos = [], nor = [], ix = []; for (const p of points) { const g = new T.TubeGeometry(new T.CatmullRomCurve3(p.map((v) => new T.Vector3(...v))), p.length > 5 ? 26 : 8, ray, p.length > 5 ? 4 : 6), d = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); ix.push(...Array.from(g.index.array, (i) => i + d)); g.dispose(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return new T.Mesh(g, D.solide(T, L, C, { c, ro: .7, grain: .2 })); };
  /* les bougies du fond, telles qu'un long objectif les voit : des pastilles de lumière */
  D.bougies = (T) => { const n = 13, g = new T.PlaneGeometry(2, 2), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 v;varying float f;uniform float t;void main(){v=position.xy;f=float(gl_InstanceID);vec4 c=viewMatrix*modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float r=length(instanceMatrix[0].xyz);c.xyz*=1.-46./length(c.xyz);gl_Position=projectionMatrix*(c+vec4(position.xy*r,0.,0.));}', fragmentShader: 'varying vec2 v;varying float f;uniform float k,t;void main(){float r=length(v);float d=smoothstep(1.,.80,r)*(.72+.28*smoothstep(.4,.9,r));float w=1.+.10*sin(t*6.+f*2.)+.06*sin(t*11.3+f*5.);gl_FragColor=vec4(vec3(1.,.47,.15)*d*k*w*(.5+.5*fract(f*.618)),1.);}' }), o = new T.InstancedMesh(g, m, n), M = new T.Matrix4();
    for (let i = 0; i < n; i++) { const r = 3.5 + 4.5 * ((i * .618) % 1); o.setMatrixAt(i, M.makeScale(r, r, r).setPosition(-430 + Math.floor(i / 3) * 205 + 26 * Math.sin(i * 4), 66 + 30 * ((i * .37) % 1), -93)); } o.frustumCulled = false; o.renderOrder = 3; return o; };
  /* un clou de laiton à grosse tête, un bouton perdu */
  D.clou = (T, L, C) => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; p.push(new T.Vector2(Math.sin(a) * 8.5, 3.6 * Math.cos(a) + .7)); } p.push(new T.Vector2(8.7, .3), new T.Vector2(8.3, -.2)); return new T.Mesh(new T.LatheGeometry(p, 48), D.solide(T, L, C, { c: '#b98a3c', ro: .24, me: 1, grain: .7 })); };
  D.bouton = (T, L, C, o = {}, fin = 24) => {
    const s = new T.Shape(); s.absarc(0, 0, 9, 0, Math.PI * 2, false); for (let i = 0; i < 4; i++) { const h = new T.Path(), a = i * Math.PI / 2 + .785; h.absarc(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 1.05, 0, Math.PI * 2, true); s.holes.push(h); }
    const g = new T.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelSize: .7, bevelThickness: .6, bevelSegments: fin > 20 ? 3 : 2, curveSegments: fin }).rotateX(-Math.PI / 2).translate(0, .6, 0), m = D.solide(T, L, C, Object.assign({ c: '#cfc3b4', ro: .22, nacre: 1, grain: .5 }, o)), G = new T.Group();
    G.add(new T.Mesh(g, m), new T.Mesh(new T.TorusGeometry(7.6, .75, 8, fin * 2).rotateX(Math.PI / 2).translate(0, 2.3, 0), m)); return G;
  };
  /* une goutte d'eau : elle prend la couleur du bois, le ciel de la pièce et les bougies */
  D._eau = (T, L) => K.matiere(T, 'varying vec3 vP,vN;varying vec3 vL;void main(){vL=position;vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;vN=normalize(mat3(modelMatrix)*(position/vec3(1.)));gl_Position=projectionMatrix*viewMatrix*W;}', `varying vec3 vP,vN,vL;uniform float uPose;void main(){if(uPose>.5&&vL.y<0.)discard;vec3 V=normalize(uCam-vP),N=normalize(vN),R=reflect(-V,N),F=refract(-V,N,.75);float nv=sat(dot(N,V));vec3 bas=F.y<0.?vec3(.085,.034,.016)*(.5+1.6*pow(sat(dot(F,-normalize(uLP[0]-vP))*.5+.5),6.))*sh(vec3(0.,1.,0.))*2.:env(F,2.)*.7;vec3 c=bas*(1.-fres(nv,.02))+env(R,.3)*fres(nv,.03)*1.4;for(int i=0;i<3;i++){vec3 d=uLP[i]-vP;float dl=length(d);vec3 l=d/dl;c+=uLC[i]*(1e4/(dl*dl))*speculaire(N,V,l,.07,.04,uLR[i]/dl*.5);/* la lumière rassemblée au fond */c+=uLC[i]*(1e4/(dl*dl))*.05*pow(sat(dot(F,-l)),24.)*vec3(1.,.8,.6);}gl_FragColor=vec4(c,1.);}`, { uPose: { value: 0 } }, L);
  D.goutte = (T, L) => { const o = new T.Mesh(new T.SphereGeometry(1, 32, 22), D._eau(T, L)); o.frustumCulled = false; return o; };
  /* départ et arrivée : deux épingles à tête de verre, un fil, des fanions de toile */
  D.arche = (T, L, C) => {
    const G = new T.Group(), H = 104, laiton = D.solide(T, L, C, { c: '#c9a860', ro: .2, me: 1, grain: .1 }), fil = []; for (const [z, c] of [[-84, '#a3262a'], [76, '#26507a']]) { const p = new T.Mesh(new T.CylinderGeometry(.55, .55, H, 12), laiton); p.position.set(0, H / 2, z); const t = new T.Mesh(new T.SphereGeometry(3, 28, 20), D.solide(T, L, C, { c, ro: .06, grain: 0 })); t.position.set(0, H + 1.5, z); G.add(p, t); }
    const pt = (q) => [Math.sin(q * 5) * .6, H - 4 - 17 * Math.sin(q * Math.PI), -84 + 160 * q]; for (let i = 0; i <= 16; i++) fil.push(pt(i / 16)); G.add(D.couture(T, L, C, [fil], '#d8c9a4', .28));
    ['#a8402f', '#d8c9a4', '#3e5f86', '#c79a3a', '#5d7a52', '#8a3a52', '#d8c9a4', '#a8402f'].forEach((c, i) => { const q = (i + .75) / 8.5, a = pt(q - .042), b = pt(q + .042), g = new T.PlaneGeometry(1, 1, 8, 10), P = g.attributes.position, U = g.attributes.uv; for (let k = 0; k < P.count; k++) { const x = U.getX(k), y = 1 - U.getY(k), l = .5 + (x - .5) * (1 - y * .96); P.setXYZ(k, mix3(a, b, l, 0) + 1.6 * y * Math.sin(x * 4 + i) + .4, mix3(a, b, l, 1) - 17 * y, mix3(a, b, l, 2)); } g.computeVertexNormals(); const m = new T.Mesh(g, D.toile(T, L, c)); G.add(m); });
    G.traverse((m) => { m.frustumCulled = false; }); return G;
  };
  const mix3 = (a, b, t, i) => a[i] + (b[i] - a[i]) * t;
  /* poussière : grains et fibres, toujours les mêmes au même endroit (période 600 mm) */
  D.poussiere = (T, L, C, n = 260) => {
    let g = 12345; const h = () => { g = (g * 16807) % 2147483647; return g / 2147483647; }, M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    const a = new T.InstancedMesh(new T.OctahedronGeometry(.18, 0), D.solide(T, L, C, { c: '#fff', ro: .8, grain: 0, semis: true }), n), col = new Float32Array(n * 3), TE = [[.42, .36, .28], [.20, .15, .10], [.5, .46, .40], [.10, .13, .22], [.35, .12, .07]];
    for (let i = 0; i < n; i++) { const t = .35 + 1.5 * h() ** 4, bord = h() < .3; q.setFromEuler(e.set(h() * 6, h() * 6, h() * 6)); M.compose(new T.Vector3((i / n + h() * .01) * 600 - 300, .06 * t, bord ? -95 + h() * 9 : -90 + h() * 165), q, new T.Vector3(t, t * (.4 + h() * .5), t * (.5 + h()))); a.setMatrixAt(i, M); const c = TE[Math.floor(h() * 5)]; col.set(c, i * 3); }
    a.geometry.setAttribute('aC', new T.InstancedBufferAttribute(col, 3)); a.frustumCulled = false; const G = new T.Group(); G.add(a); const fils = [];
    for (let i = 0; i < 14; i++) { const p = [], x = h() * 600 - 300, z = h() * 150 - 80; let d = h() * 6, X = x, Z = z; const c = (h() - .5) * .5; for (let k = 0; k < 7; k++) { p.push(new T.Vector3(X, .07 + .5 * Math.max(0, Math.sin(k * 1.3 + i)) * h(), Z)); X += Math.cos(d) * 1.5; Z += Math.sin(d) * 1.5; d += c + (h() - .5) * .5; } fils.push(p.map((v) => v.toArray())); }
    const m = D.couture(T, L, C, fils, '#9a958c', .045); m.frustumCulled = false; G.add(m);
    return G;
  };
  /* le mur derrière : papier peint bleu nuit à semis d'or, hors de la profondeur de champ */
  D.mur = (T, L) => K.matiere(T, 'varying vec3 vP;void main(){vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;gl_Position=projectionMatrix*viewMatrix*W;}', `varying vec3 vP;uniform float uGlisse,uDoux;void main(){vec2 p=vec2(vP.x+uGlisse,vP.y+20.)/58.;vec2 i=floor(p),f=fract(p)-.5;float od=mod(i.x+i.y,2.);float an=atan(f.y,f.x),ra=length(f);float et=(1.-.45*uDoux)*smoothstep(.03+.09*uDoux,-.03-.09*uDoux,ra-(.17+.10*cos(an*(od>.5?5.:8.)))*(od>.5?1.:.55));float ray=.9+.1*sin((vP.x+uGlisse)*.9);vec3 a=mix(vec3(.030,.045,.125)*ray,vec3(.22,.145,.06),et);vec3 N=vec3(0.,0.,1.),V=normalize(uCam-vP);vec3 c=vec3(0.);for(int k=0;k<3;k++){vec3 d=uLP[k]-vP;float dl=length(d);vec3 l=d/dl;float om=1.;for(int q=0;q<10;q++){if(q>=uNOc)break;om*=mix(1.,omSph(vP,l,dl,uOc[q],uLR[k]*2.),.8);}c+=uLC[k]*(1e4/(dl*dl+22000.))*2.*om*(a*sat(dot(N,l))/PI+et*.25*speculaire(N,V,l,.55,.5,.05));}c+=a*sh(N)/PI*1.2+et*env(reflect(-V,N),4.)*.14;c*=mix(.35,1.,smoothstep(0.,60.,vP.y));gl_FragColor=vec4(c,1.);}`, { uGlisse: { value: 0 }, uDoux: { value: 0 } }, L);
})(typeof window !== 'undefined' ? window : globalThis);
