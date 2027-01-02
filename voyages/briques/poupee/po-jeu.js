/* Poupée · la maison de poupée à l'écran : jeu `poupee` de la brique `jouer` (JX). three sert de contexte ; les nuanceurs sont les nôtres.
   Hôte : PO.hote = { vues: { salon: { champ, pano, loin } … }, avatar, surEffet(nom, val, prof), surSortie() } avant JX.ouvrir('poupee', …) ; PO.effet(nom, val) : ce qui arrive dans la vraie pièce. */
(function (r) {
  'use strict';
  const PO = r.PO, JX = r.JX, K = PO.K, RAD = Math.PI / 180, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (t) => t * t * (3 - 2 * t);
  let G = null;
  PO.hote = PO.hote || {};

  /* ---- nuanceurs : profondeur logarithmique (cinq niveaux emboîtés) et coordonnées relatives à l'œil ---- */
  const PROJ = `uniform float uS,uYaw;uniform vec3 uRel;uniform vec4 uProj;varying float vW;
vec4 projeter(vec3 p){vec3 v=p*uS+uRel;float c=cos(uYaw),s=sin(uYaw);v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);float w=-v.z;vW=w;return vec4((v.x-uProj.z*w)/uProj.x,(v.y-uProj.w*w)/uProj.y,0.,w);}
`;
  const PROF = 'varying float vW;void prof(){gl_FragDepth=clamp(log2(max(vW,1e-7)/1e-7)/30.,0.,1.);}\n';
  const VS = PROJ + `attribute vec3 normal2,couleur;attribute vec2 lueur;uniform float uJig,uT;uniform vec3 uOeil;varying vec3 vC,vN,vL;varying float vE;
void main(){vec4 q=modelMatrix*vec4(position,1.);if(lueur.y>0.)q.y+=abs(sin(uT*26.+lueur.y*7.3))*uJig*.07*step(.3,fract(lueur.y*.61));vL=q.xyz;vN=mat3(modelMatrix)*normal2;vC=couleur;vE=lueur.x;gl_Position=projeter(q.xyz);}`;
  const FS = PROF + `uniform vec4 uLum;uniform vec3 uB[4];uniform vec3 uOeil,uTein;uniform float uT;varying vec3 vC,vN,vL;varying float vE;
void main(){prof();vec3 n=normalize(vN),v=normalize(uOeil-vL);if(dot(n,v)<0.)n=-n;
vec3 l=vec3(.30,.29,.43)+vec3(.10,.08,.06)*n.y+vec3(.42,.32,.22)*max(dot(n,vec3(-.35,.55,.76)),0.);
for(int i=0;i<4;i++){vec3 d=uB[i]-vL;float q=dot(d,d),k=uLum[i]*(1.+.07*sin(uT*(9.+float(i)*2.3))+.05*sin(uT*23.+float(i)));l+=uTein*k*(i==1?1.25:.9)*max(dot(n,d*inversesqrt(q+.001))*.75+.25,0.)/(1.+q*.55);}
vec3 h=normalize(v+normalize(vec3(-.2,.6,.75)));vec3 c=vC*l+pow(max(dot(n,h),0.),24.)*.10*(vC+.1);c=mix(c,vC*1.12,vE);c=c/(1.+max(c-.75,0.)*.6);gl_FragColor=vec4(c,1.);}`;
  const VS_L = PROJ + `attribute vec3 centre,teinte;attribute vec3 plus;uniform vec4 uLum;uniform float uT,uBleu;varying vec2 vQ;varying vec3 vC;
void main(){float t=centre.x*13.+centre.y*7.,g=plus.y,k=1.;if(g>-.5){int i=int(g+.5);k=(i==0?uLum.x:i==1?uLum.y:i==2?uLum.z:uLum.w)*(1.+.16*sin(uT*11.+t)+.1*sin(uT*27.+t));}
vec3 c=(modelMatrix*vec4(centre,1.)).xyz;if(plus.z>0.)c+=vec3(sin(uT*.31+t),sin(uT*.23+t*1.7),0.)*.03;vec4 q=projeter(c);q.xy+=position.xy*plus.x*uS*(k>0.?1.:0.)/uProj.xy*vec2(1.,g>-.5&&plus.x<.1?1.7:1.);vQ=position.xy;vC=teinte*k;if(uBleu>0.&&g>-.5&&g<.5)vC=mix(vC,vC.bgr*vec3(.9,1.,1.25),uBleu);gl_Position=q;}`;
  const FS_L = PROF + `varying vec2 vQ;varying vec3 vC;void main(){prof();float d=length(vQ),a=max(0.,1.-d);a=a*a*(1.5-.5*a);gl_FragColor=vec4(vC*a,1.);}`;
  const VS_P = PROJ + `attribute vec2 uv2;attribute float flou;varying vec2 vU;varying float vF,vY;varying vec3 vL;void main(){vec4 q=modelMatrix*vec4(position,1.);vL=q.xyz;vU=uv2;vF=flou;gl_Position=projeter(q.xyz);vY=gl_Position.y/max(gl_Position.w,1e-7);}`;
  const FS_P = PROF + `uniform sampler2D uPano;uniform vec3 uOeil;uniform vec4 uCase;uniform float uZ,uClair;varying vec2 vU;varying float vF,vY;varying vec3 vL;
void main(){float t=(uZ-uOeil.z)/(vL.z-uOeil.z);if(t>1.001)discard;vec2 p=mix(uOeil,vL,t).xy;if(abs(p.x-uCase.x)>uCase.z||abs(p.y-uCase.y)>uCase.w)discard;
/* la boîte à vues : tout le panorama compte comme posé sur l'ouverture ; entre ses propres points, son relief trie */
float q=clamp(t,0.,1.);gl_FragDepth=clamp(log2(max(vW*q*(1.-.004*q),1e-7)/1e-7)/30.,0.,1.);
float b=clamp(abs(vF-.4)*2.2-.25,0.,1.3)+smoothstep(.6,1.15,abs(vY))*1.6;vec3 c=texture2D(uPano,vU,b).rgb;vec2 e=(p-uCase.xy)/uCase.zw;c*=uClair*(1.12-.22*dot(e,e));c=pow(c,vec3(.9));gl_FragColor=vec4(c,1.);}`;
  /* l'œil : immense, doux, derrière la fenêtre */
  const VS_O = PROJ + `varying vec2 vP;void main(){vec4 q=modelMatrix*vec4(position,1.);vP=(q.xy-vec2(0.,1.82))*1.22;vP.x=-vP.x;gl_Position=projeter(q.xyz);}`;
  const FS_O = PROF + `uniform float uT,uCligne;uniform vec2 uVise;uniform vec3 uIris;varying vec2 vP;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){prof();vec2 p=vP;float L=2.35,x=p.x/L,q=max(0.,1.-x*x),o=1.-uCligne;
float haut=mix(-.42,1.28,o)*q+.02*x,bas=-.92*q*(.92+.08*o)+.06*x*x;
vec3 peau=vec3(.86,.60,.47)*(1.-.10*length(p)/3.)+.05*(br(p*9.)-.5);{vec2 g=floor(p*8.),f=fract(p*8.)-vec2(.3+.4*h(g+3.),.3+.4*h(g+7.));peau*=1.-.16*step(.8,h(g))*smoothstep(.17,.07,length(f))*smoothstep(1.9,.6,abs(p.y+1.2));}
peau=mix(peau,vec3(.80,.42,.38),.35*exp(-dot(p-vec2(-1.9,-1.35),p-vec2(-1.9,-1.35))*1.6)+.35*exp(-dot(p-vec2(1.9,-1.35),p-vec2(1.9,-1.35))*1.6));
peau*=1.-.28*exp(-pow((p.y-(haut+.34*q+.05))*6.,2.))*q;peau*=1.-.16*exp(-pow((p.y-(bas-.3))*5.,2.))*q;
float sy=p.y-(1.98+.42*(1.-x*x*.9)+o*.1);float so=smoothstep(.26,.1,abs(sy+(br(vec2(p.x*22.,p.y*3.))-.5)*.16))*smoothstep(1.25,.9,abs(x));peau=mix(peau,vec3(.33,.19,.11),so*.9);
vec3 c=peau;float dedans=smoothstep(0.,.05,haut-p.y)*smoothstep(0.,.05,p.y-bas)*step(abs(x),1.);
if(dedans>0.){vec3 s=vec3(.97,.94,.90)*(1.-.22*x*x*x*x);s*=1.-.30*exp(-(haut-p.y)*3.2);s=mix(s,vec3(.93,.66,.62),smoothstep(.75,1.05,abs(x))*.5);
 vec2 d=p-uVise-vec2(0.,.08);float rr=length(d),a=atan(d.y,d.x);if(rr<1.02){float fib=br(vec2(a*24.,rr*3.))*.6+br(vec2(a*55.,rr*9.))*.4;vec3 i=mix(uIris*1.5,uIris*.55,smoothstep(.3,.95,rr))*(.65+.7*fib);i=mix(i,vec3(.85,.58,.2),smoothstep(.62,.38,rr)*.65);i*=1.-.65*smoothstep(.84,1.,rr);
  i=mix(i,vec3(.03,.02,.04),smoothstep(.46,.42,rr+.012*sin(uT*.8)));s=mix(s,i,smoothstep(1.02,.97,rr));}
 /* les reflets : la fenêtre de la maison et ses bougies */
 vec2 g=d-vec2(-.34,.36);float f=step(max(abs(g.x)*1.4,abs(g.y)),.21)*step(.02,abs(g.x))*step(.02,abs(g.y));s=mix(s,vec3(1.,.98,.93),f*.9);
 for(int k=0;k<5;k++){vec2 b=d-vec2(.18+.13*float(k),-.34+.05*sin(float(k)*2.));s+=vec3(1.,.7,.3)*exp(-dot(b,b)*500.)*(.8+.2*sin(uT*9.+float(k)*3.));}
 c=mix(c,s,dedans);}
float bord=exp(-pow((p.y-haut)*13.,2.))*step(abs(x),1.02);c=mix(c,vec3(.22,.10,.08),bord*.85);c=mix(c,vec3(.55,.28,.24),exp(-pow((p.y-bas)*16.,2.))*step(abs(x),1.)*.55);
float cx=p.x*7.5+ (p.y-haut)*(-x*5.);float cil=smoothstep(.34,.08,abs(fract(cx)-.5))*step(haut-.02,p.y)*smoothstep(.34*q+.1,0.,p.y-haut)*step(abs(x),.98);c=mix(c,vec3(.14,.07,.06),cil*.95);
float v=1.-.2*dot(p/4.,p/4.);gl_FragColor=vec4(c*v*vec3(1.02,.96,.94),1.);}`;

  /* ---- des tableaux aux maillages ---- */
  function maille(T, lot, mat) {
    const g = new T.BufferGeometry(), a = (n, d, t) => g.setAttribute(n, new T.Float32BufferAttribute(d, t));
    a('position', lot.p, 3); a('normal2', lot.n, 3); a('couleur', lot.c, 3); a('lueur', lot.e, 2); const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }
  function halos(T, liste, mat) {
    const n = liste.length, pos = new Float32Array(n * 12), c = new Float32Array(n * 12), t = new Float32Array(n * 12), p = new Float32Array(n * 12), idx = [], coins = [-1, -1, 1, -1, 1, 1, -1, 1];
    liste.forEach((l, i) => { for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * 3; pos.set([coins[k * 2], coins[k * 2 + 1], 0], o); c.set([l[0], l[1], l[2]], o); t.set([l[4], l[5], l[6]], o); p.set([l[3], l[7], l[8]], o); } const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); for (const [nom, d] of [['position', pos], ['centre', c], ['teinte', t], ['plus', p]]) g.setAttribute(nom, new T.BufferAttribute(d, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }

  /* ---- une vraie pièce du manoir, en boîte à vues : son panorama posé sur ses propres distances, le relief tassé dans la profondeur de la case ---- */
  const image = (s) => new Promise((ok) => { if (!s) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  async function vraiePiece(g, c, v) {
    const T = r.THREE, [pano, loin] = await Promise.all([image(v.pano), image(v.loin)]); if (!pano || !loin || G !== g) return;
    const petit = document.createElement('canvas'); petit.width = 1536; petit.height = 861; petit.getContext('2d').drawImage(pano, 0, 0, 1536, 861);
    const tl = document.createElement('canvas'); tl.width = loin.naturalWidth; tl.height = loin.naturalHeight; const xl = tl.getContext('2d', { willReadFrequently: true }); xl.drawImage(loin, 0, 0); const px = xl.getImageData(0, 0, tl.width, tl.height).data;
    /* le centre du panorama est là où se tient l'œil devant la case ; les directions sont resserrées pour que tout le champ de la vue tienne dans l'ouverture */
    const NX = 96, NY = 56, LARGE = 150, HAUT = 84, Ez = 4 / .577, resserre = Math.min(1, .6 / Math.tan(v.champ * RAD)), pos = [], uv = [], flou = [], idx = [], q = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const az = -66 + 132 * i / NX, el = 40 - 80 * j / NY, a = az * RAD, e = el * RAD, U = .5 + az / LARGE, V = .5 - el / HAUT;
      const o = (Math.min(tl.height - 1, (V * tl.height) | 0) * tl.width + Math.min(tl.width - 1, (U * tl.width) | 0)) * 4, code = Math.max(1, (px[o] * 16 + (px[o + 1] >> 4))) / 4095, d = 1 / (2 * code * code);
      q.push(1 - 1 / (1 + Math.max(0, d - 1.2) / 4)); uv.push(U, V);
    }
    /* un peu d'adoucissement : les bords de relief ne s'étirent pas en lames */
    for (let pas = 0; pas < 2; pas++) { const s = q.slice(); for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) { const k = j * (NX + 1) + i; q[k] = (s[k] * 4 + s[k - 1] + s[k + 1] + s[k - NX - 1] + s[k + NX + 1]) / 8; } }
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i, a = (-66 + 132 * i / NX) * RAD, e = (40 - 80 * j / NY) * RAD, X = Math.tan(a) * resserre, Y = Math.tan(e) / Math.cos(a) * resserre, n = Math.hypot(X, Y, 1), dx = X / n, dy = Y / n, dz = -1 / n, r0 = Ez / -dz, r1 = (Ez + 4.9) / -dz, d = r0 + .04 + (r1 - r0 - .04) * q[k];
      pos.push(c.x + dx * d * K, c.y + (2.25 + dy * d) * K, c.z + (Ez + dz * d) * K); flou.push(q[k]);
      if (i < NX && j < NY) idx.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
    }
    /* en petit (les niveaux d'en dessous), une grille trois fois plus lâche suffit */
    const lache = []; for (let j = 0; j < NY; j += 4) for (let i = 0; i < NX; i += 4) { const a = j * (NX + 1) + i, b = (j + 4) * (NX + 1) + i; lache.push(a, b, a + 4, a + 4, b, b + 4); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv2', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('flou', new T.Float32BufferAttribute(flou, 1)); geo.setIndex(idx);
    const tex = new T.Texture(petit); tex.flipY = false; tex.anisotropy = 4; tex.needsUpdate = true;
    const mat = g.matiere(VS_P, FS_P, { uPano: { value: tex }, uCase: { value: new T.Vector4(c.x, c.y + 2.25 * K, .5, 2.25 * K) }, uZ: { value: c.z }, uClair: { value: 1.08 } });
    const m = new T.Mesh(geo, mat); m.frustumCulled = false; const g2 = new T.BufferGeometry(); for (const n of ['position', 'uv2', 'flou']) g2.setAttribute(n, geo.getAttribute(n)); g2.setIndex(lache);
    const petitM = new T.Mesh(g2, mat); petitM.frustumCulled = false; petitM.visible = false; g.opaque.add(m, petitM); g.textures.push(tex); g.vraies[c.id] = { c, mat, fin: m, loin: petitM };
  }

  /* ---- la scène ---- */
  function construire(g) {
    const T = r.THREE, U = g.U = { uS: { value: 1 }, uYaw: { value: 0 }, uRel: { value: new T.Vector3() }, uProj: { value: new T.Vector4(1, 1, 0, 0) }, uOeil: { value: new T.Vector3() }, uLum: { value: new T.Vector4(1, 1, 1, 1) }, uT: { value: 0 }, uJig: { value: 0 }, uBleu: { value: 0 }, uTein: { value: new T.Vector3(1.05, .68, .34) }, uB: { value: PO.BOUGIES.map((p) => new T.Vector3(p[0], p[1] + .3, p[2] + .15)) }, uCligne: { value: 0 }, uVise: { value: new T.Vector2() }, uIris: { value: new T.Vector3(.36, .42, .26) } };
    g.matiere = (vs, fs, u, o) => { const m = new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, u), vertexShader: vs, fragmentShader: fs, side: T.DoubleSide }, o)); g.matieres.push(m); return m; };
    g.opaque = new T.Scene(); g.lueurs = new T.Scene(); g.dos = new T.Scene(); g.camera = new T.Camera();
    const mat = g.matiere(VS, FS), halo = g.matiere(VS_L, FS_L, {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    const groupe = (faire, o = {}) => { const S = new PO.Lot(), L = []; faire(S, L); const a = maille(T, S, o.mat || mat), G1 = new T.Group(); G1.add(a); g.opaque.add(G1); let h = null; if (L.length) { h = halos(T, L, halo); const H = new T.Group(); H.add(h); g.lueurs.add(H); G1.h = H; } return G1; };
    groupe((S, L) => { PO.salleDeJeu(S, L); PO.maison(S, L); for (const c of PO.CASES) { if (c.sorte === 'volume') PO.petitePiece(S, L, c); if (c.sorte !== 'jeu') PO.rebord(S, L, c); }
      const h = PO.case('hall'); S.dans(h.x, h.y, h.z + .012, 1, 0, (q) => { q.objet(); const v = .08; q.tour(0, .045, 0, [[0, 0], [.052, .012], [.056, .055], [.008, .11], [0, .11]], 0xe8a83c, .75, 14, 1, v); q.tour(0, .045, 0, [[0, .108], [.008, .11], [.034, .15], [0, .152]], 0xffc860, .9, 14, 1, v); q.boite(0, .11, .006, .005, .09, .004, 0xffe0a0, 1);
        for (const s of [-1, 1]) { const pr = [[.062, 0], [.066, .055], [.009, .115], [.066, .175], [.062, .23]]; for (let i = 0; i < 4; i++) { const [a0, y0] = pr[i], [a1, y1] = pr[i + 1]; q.quad([s * a0, .04 + y0, .008], [s * (a0 + .006), .04 + y0, .008], [s * (a1 + .006), .04 + y1, .008], [s * a1, .04 + y1, .008], 0xbfe0ff, .6); } q.boite(s * .082, .155, 0, .008, .24, .008, 0xd9a648, .45); }
        for (const y of [.032, .278]) q.boite(0, y, 0, .19, .018, .012, 0xd9a648, .35); q.fixe(); });
      L.push([h.x, h.y + .15, h.z + .02, .17, .35, .2, .04, -1, 0]); });
    g.lustre = groupe(PO.lustre); g.lustre.position.z = g.lustre.h.position.z = -1.9;
    g.rideaux = []; for (const x of [-3.9, -2.86, 2.86, 3.9]) { const R = groupe((S) => PO.rideau(S)); R.position.x = x; if (x === -2.86 || x === 3.9) R.scale.x = -1; g.rideaux.push(R); }
    g.train = groupe(PO.train);
    g.lampe = groupe(PO.habitants.lampe); const pp = PO.habitants.portePos(); g.porte = groupe(PO.habitants.porte); g.porte.position.set(...pp);
    const av = g.avatar, PERSO = g.perso = [-2.2, 0, -1.9];
    g.corps = groupe((S) => PO.corps(S, av)); g.corps.position.set(...PERSO); g.corps.rotation.y = -.25;
    g.tete = groupe((S) => PO.tete(S, av)); g.tete.position.set(PERSO[0], 1.05, PERSO[2]); g.tete.scale.setScalar(1.12); g.tete.rotation.order = 'YXZ';
    g.chat = groupe(PO.chat); g.chat.position.set(-1.05, .02, -2.35); g.chat.rotation.y = .5;
    g.chaussette = groupe(PO.chaussette); g.chaussette.position.set(1.62, 2.7, -3.27);
    /* le mur de devant et l'œil : à part, dessinés seulement quand on se retourne */
    { const S = new PO.Lot(); PO.murFenetre(S); g.dos.add(maille(T, S, mat)); const o = new T.Mesh(new T.PlaneGeometry(16, 10), g.matiere(VS_O, FS_O)); o.position.set(0, 2.25, .6); o.frustumCulled = false; g.dos.add(o); }
    for (const [id, v] of Object.entries(PO.hote.vues || {})) { const c = PO.case(id); if (c) vraiePiece(g, c, v); }
  }

  /* ---- la caméra : le rectangle du cadrage reste exactement sur l'écran quand l'œil bouge (une fenêtre) ; se retourner : l'œil entre et pivote ---- */
  function camera(g) {
    const f = g.visite.f, a = g.visite.a, tx = .577, D = f.w / tx, hx = g.tx + Math.sin(g.t * .43) * .06, hy = g.ty + Math.sin(g.t * .31) * .04;
    const ox = borne(hx, -1.2, 1.2) * f.w * .24, oy = borne(hy, -1, 1) * f.w * .16;
    let e = [f.cx + ox, f.cy + oy, f.z + D], t = [tx, tx / a], s = [-ox / D, -oy / D], yaw = 0; const k = lisse(g.dos_);
    if (k > 0) {
      const c = g.visite.ou === 'salle' || g.visite.ou === 'facade' ? null : PO.case(g.visite.ou), S = c ? K : 1, o = c ? [c.x, c.y, c.z] : [0, 0, 0];
      const E = [o[0] + (-1.35 + g.tx * .35) * S, o[1] + (1.36 + g.ty * .25) * S, o[2] - 3.36 * S];
      e = e.map((v, i) => v + (E[i] - v) * k); const vx = .95; t = [t[0] + (vx - t[0]) * k, t[1] + (vx / a - t[1]) * k]; s = [s[0] * (1 - k), s[1] * (1 - k) - .05 * k]; yaw = Math.PI * k;
    }
    g.cam = { e, t, s, yaw };
  }
  /* un point (repère courant) sur l'écran, en points de la page */
  function ecran(g, p) { const { e, t, s, yaw } = g.cam, c = Math.cos(yaw), n = Math.sin(yaw), x = p[0] - e[0], z = p[2] - e[2], vx = c * x + n * z, vz = -n * x + c * z, w = -vz; return w <= 0 ? null : [((vx - s[0] * w) / t[0] / w + 1) / 2 * g.J.L, (1 - (p[1] - e[1] - s[1] * w) / t[1] / w) / 2 * g.J.H, w]; }
  const niveau = (i) => { const q = Math.pow(K, i), m = (1 - q) / (1 - K), J = PO.JEU; return { s: q, o: [J.x * m, J.y * m, J.z * m] }; };

  function dessiner(J) {
    const g = G, R = J.rendu, U = g.U, V = g.visite, E = g.etat;
    camera(g); const { e, t, s, yaw } = g.cam;
    U.uYaw.value = yaw; U.uProj.value.set(t[0], t[1], s[0], s[1]); U.uT.value = g.t % 600;
    R.autoClear = false; R.setClearColor(0x0c0a1c, 1); R.clear();
    const poser = (i, N) => {
      const d = V.prof + i, va = PO.variante(d);
      U.uS.value = N.s; U.uRel.value.set(N.o[0] - e[0], N.o[1] - e[1], N.o[2] - e[2]); U.uOeil.value.set((e[0] - N.o[0]) / N.s, (e[1] - N.o[1]) / N.s, (e[2] - N.o[2]) / N.s);
      U.uLum.value.set(E.lire('b0', d), E.lire('b1', d), E.lire('b2', d), E.lire('b3', d)); U.uJig.value = E.lire('secousse', d); U.uBleu.value = 0;
      const lu = E.lire('lustre', d) * (va === 'rosace' ? -1 : 1); g.lustre.rotation.y = g.lustre.h.rotation.y = lu;
      const ri = E.lire('rideau', d); g.rideaux.forEach((q, k) => { q.scale.x = (k === 1 || k === 3 ? -1 : 1) * (1 + ri * 1.55); });
      /* le train suit sa voie : fond, côté est, retour par l'ouest */
      const u = (E.lire('train', d) % 1) * 15.4, X = 3.72; let p, cap;
      if (E.tchou <= 0 && u === 0) { p = [1.9, -4.72]; cap = 0; } else { const q = (u + 5.6) % 15.4; if (q < 7.44) { p = [-X + q, -4.72]; cap = 0; } else if (q < 11.42) { p = [X, -4.72 + (q - 7.44)]; cap = -Math.PI / 2; } else { p = [-X, -.74 - (q - 11.42)]; cap = Math.PI / 2; } }
      g.train.position.set(p[0], 3.02, p[1]); g.train.h.position.copy(g.train.position); g.train.rotation.y = g.train.h.rotation.y = cap; if (i === 0) g.trainPos = [p[0], 3.2, p[1]];
      /* le personnage : nos gestes, en retard ; quelques étages plus bas, il se retourne à peine */
      g.tete.rotation.set(g.suit[1] * .4 - .03, -g.suit[0] * .55 + (va === 'regard' ? 1.25 : 0), -g.suit[0] * .3); g.tete.position.x = g.perso[0] + g.suit[0] * .1; g.tete.position.z = g.perso[2] - g.suit[2] * .12;
      g.chat.visible = va === 'chat'; g.chaussette.visible = va === 'chaussette';
      g.lampe.visible = g.lampe.h.visible = i > 0 || g.lampeOn; g.porte.rotation.y = i > 0 ? -1.9 : -1.9 * g.porteOuv;
      U.uBleu.value = va === 'bleue' ? .9 : 0;
      /* les vraies pièces : fines devant, lâches dans les petites maisons ; rien hors de l'écran */
      for (const q of Object.values(g.vraies)) {
        const c = q.c, a = ecran(g, [(c.x - .5) * N.s + N.o[0], (c.y + 4.5 * K) * N.s + N.o[1], c.z * N.s + N.o[2]]), b = ecran(g, [(c.x + .5) * N.s + N.o[0], c.y * N.s + N.o[1], c.z * N.s + N.o[2]]);
        const la = g.dos_ > 0 || !a || !b || (b[0] > -40 && a[0] < g.J.L + 40 && b[1] > -40 && a[1] < g.J.H + 40), gros = !a || !b || b[0] - a[0] > 70;
        q.fin.visible = la && gros; q.loin.visible = la && !gros;
      }
      for (const m of g.matieres) m.uniformsNeedUpdate = true;
    };
    const N = []; let vu = 4; for (let i = 0; i <= 4; i++) { const n = niveau(i), px = 8 * n.s / (2 * V.f.w * (1 + g.dos_ * 2)) * J.L; if (px < 3) { vu = i - 1; break; } N.push(n); }
    if (g.dos_ >= 1) N.length = 1;
    for (let i = 0; i < N.length; i++) { poser(i, N[i]); R.render(g.opaque, g.camera); }
    for (let i = 0; i < N.length; i++) { poser(i, N[i]); R.render(g.lueurs, g.camera); }
    if (g.dos_ > .35) {
      const c = V.ou === 'salle' || V.ou === 'facade' ? null : PO.case(V.ou), n = c ? { s: K, o: [c.x, c.y, c.z] } : { s: 1, o: [0, 0, 0] };
      if (c) R.clearDepth();
      poser(0, n); U.uJig.value = 0; U.uVise.value.set(g.vise[0], g.vise[1]); R.render(g.dos, g.camera);
    }
    g.vuNiveaux = N.length;
  }

  /* ---- les sons ---- */
  const S = {
    note: (f, d, v, forme, f2) => JX.son.note({ f, f2, d, v, forme }), bruit: (o) => JX.son.bruit(o),
    tinte: (n = 5) => { for (let i = 0; i < n; i++) setTimeout(() => G && S.note([1568, 1760, 2093, 2349, 2637][(i * 3 + n) % 5], .5, .045, 'sine'), i * 65); },
    souffle: () => S.bruit({ f: 900, q: .7, d: .35, v: .18, type: 'bandpass', f2: 300, attaque: .04 }), allume: () => { S.bruit({ f: 3000, q: 1, d: .12, v: .08, type: 'highpass' }); S.note(660, .25, .05, 'triangle', 990); },
    sifflet: () => { S.note(880, .5, .07, 'triangle', 930); S.note(1108, .5, .05, 'triangle', 1170); for (let i = 0; i < 22; i++) setTimeout(() => G && S.bruit({ f: 1500, q: 2, d: .07, v: .05, type: 'bandpass' }), 500 + i * 260); },
    bois: (f = 180) => S.note(f, .09, .12, 'triangle', f * .6), pas: () => { for (let i = 0; i < 4; i++) setTimeout(() => G && S.bois(150 + i * 22), i * 240); }, glisse: () => S.bruit({ f: 500, q: .8, d: .8, v: .06, type: 'lowpass', attaque: .2 }),
  };

  /* ---- le doigt ---- */
  /* ce qui se trouve sous le doigt : distance à l'écran pour les petites choses, rectangle pour les cases */
  function trouver(g, x, y) {
    const pres = (p, ray, min) => { const q = ecran(g, p); if (!q) return false; const rr = Math.max(min, ray / q[2] / g.cam.t[0] * g.J.L / 2); return Math.hypot(q[0] - x, q[1] - y) < rr; };
    const dansRect = (x0, y0, x1, y1, z) => { const a = ecran(g, [x0, y1, z]), b = ecran(g, [x1, y0, z]); return a && b && x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1]; };
    const V = g.visite, loin = V.ou === 'salle' || V.ou === 'facade';
    if (loin) { const n = niveau(1); for (const i of [0, 2]) { const b = PO.BOUGIES[i]; if (pres([b[0] * n.s + n.o[0], (b[1] + .25) * n.s + n.o[1], b[2] * n.s + n.o[2]], .25 * K, 11)) return { quoi: 'bougie', i, niv: 1 }; } }
    for (let i = 0; i < 4; i++) { const b = PO.BOUGIES[i]; if (pres([b[0], b[1] + .2, b[2]], i === 1 ? .6 : .3, 26)) return { quoi: i === 1 ? 'lustre' : 'bougie', i, niv: 0 }; }
    if (pres(g.trainPos, .45, 26)) return { quoi: 'train', niv: 0 };
    if (pres([g.perso[0], 1.0, g.perso[2]], .28, 22)) return { quoi: 'perso', niv: 0 };
    for (const c of PO.CASES) if (dansRect(c.x - .5, c.y, c.x + .5, c.y + 4.5 * K, c.z)) return { quoi: 'case', c };
    for (const sx of [-1, 1]) if (dansRect(sx * 3.38 - .55, .75, sx * 3.38 + .55, 3.65, -4.9)) return { quoi: 'rideau' };
    if (dansRect(-2.85, 0, 2.85, 3.9, PO.ZM)) return { quoi: 'maison' };
    return null;
  }
  function effet(g, nom, val, prof) { if (!g.etat.effet(nom, val, prof)) return; g.J.garder(); }
  function toucher(g, x, y) {
    const V = g.visite;
    if (g.dos_ > .5 || g.veutDos) { g.cligne = 1e-3; S.bois(90); return; }
    const h = trouver(g, x, y); if (!h) { S.note(1200 + Math.random() * 500, .15, .025, 'sine'); return; }
    const prof = V.prof + (h.niv || 0);
    if (h.quoi === 'bougie') { effet(g, 'bougie', { i: h.i }, prof); g.etat.v['b' + h.i] ? S.allume() : S.souffle(); }
    else if (h.quoi === 'lustre') { effet(g, 'lustre', 3.2, prof); S.tinte(7); }
    else if (h.quoi === 'train') { if (g.etat.tchou <= 0) { effet(g, 'train', 1, prof); S.sifflet(); } }
    else if (h.quoi === 'rideau') { effet(g, 'rideau', undefined, prof); S.glisse(); }
    else if (h.quoi === 'perso') { V.aller('jeu', 3.4); S.tinte(3); }
    else if (h.quoi === 'maison') { V.aller('facade'); S.bois(); }
    else if (h.quoi === 'case') {
      const c = h.c;
      if (V.ou === c.id) { /* on est déjà devant : les habitants répondent */
        if (c.id === 'chambre') { g.lampeForce = !g.lampeOn; g.lampeOn = g.lampeForce; S.bois(700); } else if (c.id === 'cuisine') { g.porteForce = g.porteOuv < .5 ? 1 : 0; S.bois(130); } else if (c.id === 'hall' || c.id === 'galerie') S.pas(); else { effet(g, 'secousse', 1, prof + 1); S.tinte(4); } }
      else { V.aller(c.id === 'jeu' ? 'jeu' : c.id, c.id === 'jeu' ? 2.8 : undefined); S.bois(260); if (c.id === 'hall') S.pas(); g.lampeForce = g.porteForce = undefined; }
    }
  }

  /* ---- la vie de chaque image ---- */
  function pas(dt, J) {
    const g = G, V = g.visite; g.t += dt; V.aspect(J.L / J.H);
    const avantProf = V.prof;
    /* doigt posé sur la petite salle (ou sur le petit personnage) : la descente, d'un seul mouvement, tant qu'on le garde */
    if (g.appui && !g.appui.bouge && !g.appui.long && performance.now() - g.appui.ms > 340) { g.appui.long = true; if (g.appui.plonge) { V.plonger(true); g.veutDos = false; S.glisse(); } }
    V.pas(dt); if (V.prof > avantProf) S.tinte(3);
    /* la tête : le doigt, l'inclinaison de l'appareil, et un lent retour */
    if (g.inc) { const v = g.inc.valeur(); if (v.actif && !g.appui) { g.bx = v.x * 1.3; g.by = v.y * 1.1; } }
    if (!g.appui) { g.bx *= Math.exp(-dt / 5); g.by *= Math.exp(-dt / 5); }
    g.tx += (g.bx - g.tx) * (1 - Math.exp(-dt / .18)); g.ty += (g.by - g.ty) * (1 - Math.exp(-dt / .18));
    /* il se penche quand on s'approche : nul aux deux bouts de la descente, sinon le rebouclage se verrait */
    g.suit = g.retard.pas(dt, g.tx, g.ty, Math.max(0, Math.sin(Math.PI * borne(V.u(), 0, 1))));
    g.dos_ = borne(g.dos_ + (g.veutDos ? dt : -dt) / 1.5, 0, 1);
    g.etat.pas(dt);
    g.vise[0] += (-g.tx * .35 + Math.sin(g.t * .7) * .05 - g.vise[0]) * .08; g.vise[1] += (g.ty * .22 + Math.sin(g.t * .47) * .03 - g.vise[1]) * .08;
    if (g.cligne > 0) { g.cligne += dt / .42; if (g.cligne >= 1) g.cligne = 0; } else if (g.dos_ >= 1 && (g.prochain -= dt) < 0) { g.cligne = 1e-3; g.prochain = 4 + Math.random() * 4; }
    g.U.uCligne.value = g.cligne > 0 ? Math.sin(Math.PI * g.cligne) : 0;
    /* les habitants */
    const devant = (id) => { const p = PO.piece(id, V.a); return V.f.w < .95 && Math.abs(V.f.cx - p.cx) < .35 && Math.abs(V.f.cy - p.cy) < .35; };
    const lampe = g.lampeForce ?? !devant('chambre'); if (lampe !== g.lampeOn) { g.lampeOn = lampe; S.bois(lampe ? 900 : 600); }
    const porte = g.porteForce ?? (devant('cuisine') ? 0 : 1), avant = g.porteOuv; g.porteOuv += borne(porte - g.porteOuv, -dt * 1.6, dt * 1.6); if (avant > .01 && g.porteOuv <= .01) S.bois(110);
    const hall = devant('hall') || devant('galerie'); if (hall && (g.marche -= dt) < 0) { S.pas(); g.marche = 7 + Math.random() * 6; }
    boutons(g);
    return true;
  }
  function boutons(g) {
    const V = g.visite, peut = !V.tr && !V.plonge && V.vit < .01 && (V.ou === 'salle' ? V.prof > 0 && V.u() < .15 : V.ou !== 'facade');
    const cle = (peut || g.veutDos) + '|' + g.veutDos; if (cle === g.cleB) return; g.cleB = cle; g.bDos.hidden = !(peut || g.veutDos); g.bDos.setAttribute('aria-pressed', String(g.veutDos)); g.bDos.setAttribute('aria-label', g.veutDos ? 'Regarder de nouveau la petite pièce' : 'Se retourner vers la fenêtre');
  }
  PO.reculer = () => { const g = G; if (!g) return; if (g.veutDos) { g.veutDos = false; return; } if (!g.visite.reculer() && PO.hote.surSortie) PO.hote.surSortie(); else S.bois(200); };
  PO.retourner = (oui) => { const g = G; if (!g) return; g.veutDos = oui === undefined ? !g.veutDos : oui; if (g.veutDos) { S.glisse(); S.tinte(3); g.prochain = 2.2; } };
  PO.effet = (nom, val) => { if (G) { G.etat.effet(nom, val, 0, true); G.J.demander(); } };

  const bouton = (cote, svg, nom, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'po-rond'; b.setAttribute('aria-label', nom); b.innerHTML = `<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
    b.style.cssText = `position:absolute;bottom:14px;${cote}:14px;width:54px;height:54px;border-radius:50%;border:1.5px solid #d9a648;background:rgba(22,16,40,.72);color:#ffdf9a;display:grid;place-items:center;padding:0;cursor:pointer;z-index:2`; b.addEventListener('click', () => { JX.son.eveiller(); f(); }); return b; };

  JX.jeu({
    nom: 'poupee',
    objet: { dist: 5, el: -4, champ: 30, cible: [0, 2, 0] },
    preparer(J) {
      const ancien = J.lire() || {};
      const g = G = { J, matieres: [], textures: [], vraies: {}, t: 0, tx: 0, ty: 0, bx: 0, by: 0, suit: [0, 0, 0], dos_: 0, veutDos: false, cligne: 0, prochain: 3, vise: [0, 0], lampeOn: true, porteOuv: 1, marche: 1, trainPos: [1.9, 3.2, -4.72], appui: null, allers: [] };
      g.avatar = PO.hote.avatar || profil() || { coiffe: 'c-bonnet', habit: 'h-salopette' };
      g.visite = new PO.Visite(J.L / J.H); g.visite.profMax = ancien.profMax || 0; g.etat = new PO.Etat(ancien.v); g.retard = new PO.Retard(.5);
      g.etat.ecoutes.push((nom, val, prof) => { if (PO.hote.surEffet) PO.hote.surEffet(nom, val, prof); });
      construire(g);
      /* on se penche : la petite maison prend la place de la grande en un fondu, le temps de s'approcher */
      J.toile.style.opacity = '0'; J.toile.style.transition = 'opacity .9s ease'; requestAnimationFrame(() => requestAnimationFrame(() => { J.toile.style.opacity = '1'; }));
      g.visite.aller('facade', 2.2);
      g.bRec = bouton('left', '<path d="M19 7 10 16l9 9"/>', 'Reculer', () => PO.reculer());
      g.bDos = bouton('right', '<path d="M8 13a9 8 0 0 1 17 3c0 4-3 7-8 7M8 13V6M8 13h7"/>', 'Se retourner vers la fenêtre', () => PO.retourner()); g.bDos.hidden = true;
      J.hote.append(g.bRec, g.bDos);
      g.voile = document.createElement('div'); g.voile.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 72% 72% at 50% 48%,transparent 62%,rgba(8,4,18,.55));z-index:1'; J.hote.append(g.voile);
      /* secouer l'appareil */
      g.secoue = (ev) => { const a = ev.acceleration; if (a && Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 13 && G.etat.v.secousse < .2) { effet(G, 'secousse', 1, G.visite.prof); S.tinte(9); } };
      r.addEventListener('devicemotion', g.secoue);
    },
    reveiller() {}, endormir() { if (G) { G.appui = null; G.visite.plonger(false); } },
    pas, dessiner,
    etat() { return { v: G.etat.garder(), profMax: G.visite.profMax }; },
    bas(p, J) {
      const g = G; if (g.appui) return;
      const h = g.dos_ > .5 ? null : trouver(g, p.x, p.y), a0 = ecran(g, [PO.JEU.x - .5, PO.JEU.y + 4.5 * K, PO.JEU.z]), a1 = ecran(g, [PO.JEU.x + .5, PO.JEU.y, PO.JEU.z]);
      g.appui = { id: p.id, x: p.x, y: p.y, ms: performance.now(), plonge: g.dos_ < .5 && ((h && h.quoi === 'perso') || (a0 && a1 && p.x >= a0[0] && p.x <= a1[0] && p.y >= a0[1] && p.y <= a1[1])), bx: g.bx, by: g.by, bouge: false, long: false, sens: 0, lx: p.x, revers: [] };
      if (!g.inc && r.INCLINAISON) { g.inc = r.INCLINAISON.creer({}); g.inc.capteur(true); }
    },
    bouge(p, J) {
      const g = G, a = g.appui; if (!a || a.id !== p.id) return; const dx = p.x - a.x, dy = p.y - a.y; if (Math.hypot(dx, dy) > 12) a.bouge = true; if (!a.bouge || (a.long && a.plonge)) return;
      g.bx = borne(a.bx - dx / (J.L * .25), -1.2, 1.2); g.by = borne(a.by + dy / (J.H * .3), -1, 1);
      /* va-et-vient : on secoue la maison */
      const s = Math.sign(p.x - a.lx); if (Math.abs(p.x - a.lx) > 18) { if (a.sens && s !== a.sens) { a.revers.push(g.t); a.revers = a.revers.filter((t) => g.t - t < 1.2); if (a.revers.length >= 3) { effet(g, 'secousse', 1, g.visite.prof); S.tinte(9); a.revers = []; } } a.sens = s; a.lx = p.x; }
      /* un grand geste de côté : on se retourne */
      if (Math.abs(dx) > J.L * .55 && !a.revers.length && !g.bDos.hidden && !a.retourne) { a.retourne = true; PO.retourner(); }
    },
    haut(p, J, annule) {
      const g = G, a = g.appui; if (!a || a.id !== p.id) return; g.appui = null;
      if (a.long && a.plonge) { g.visite.plonger(false); return; }
      if (!annule && !a.bouge) toucher(g, p.x, p.y);
    },
    fermer() {
      const g = G; if (!g) return; r.removeEventListener('devicemotion', g.secoue); if (g.inc) g.inc.detruire(); g.bRec.remove(); g.bDos.remove(); g.voile.remove();
      for (const s of [g.opaque, g.lueurs, g.dos]) s.traverse((m) => m.geometry && m.geometry.dispose()); g.matieres.forEach((m) => m.dispose()); g.textures.forEach((t) => t.dispose()); G = null;
    },
  });
  /* le portrait du visiteur courant, s'il y en a un */
  function profil() { try { const P = r.PF; if (!P || !P.liste) return null; const id = P.courant(), p = P.liste().find((x) => x.id === (id && id.id || id)); return p && p.avatar; } catch (e) { return null; } }
  /* pour les essais */
  PO.essai = { g: () => G, trouver: (x, y) => trouver(G, x, y), ecran: (p) => ecran(G, p), toucher: (x, y) => toucher(G, x, y), dessiner: () => dessiner(G.J), pas: (dt, n = 1) => { for (let i = 0; i < n; i++) pas(dt, G.J); dessiner(G.J); G.J.rendu.render(G.J.scene, G.J.cam); } };
})(window);
