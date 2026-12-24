/* La Lutherie impossible · l'atelier (LU.atelier) : lumière, décors, matières et outils de forme communs aux dix instruments.
   Tout est décrit dans « Ajouts » de CONTRAT.md. Dépend de THREE, LU.images (facultatif : couleur unie en attendant), LU.modeles (formes sculptées). */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = (LU.atelier = {});
  const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = born((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------------------------------------------------------------- images : une seule fois chacune, jamais bloquant */
  const textures = {}, attentes = [];
  A.texture = function (nom, o) {
    o = o || {}; const cle = nom + (o.donnees ? ':d' : ''); if (textures[cle]) return textures[cle];
    const t = (textures[cle] = new T3.Texture()); t.colorSpace = o.donnees ? T3.NoColorSpace : T3.SRGBColorSpace; t.wrapS = t.wrapT = o.bord ? T3.ClampToEdgeWrapping : T3.RepeatWrapping;
    t.anisotropy = o.aniso || 4; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter;
    const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = o.attente || (o.donnees ? '#8080a0' : '#6a4a30'); g.fillRect(0, 0, 1, 1); t.image = c; t.needsUpdate = true;
    const url = LU.images && LU.images[nom]; if (!url) return t;
    attentes.push(new Promise((ok) => {
      const im = new Image(); const fin = () => ok(); setTimeout(fin, 8000);
      im.onload = () => { const poser = (s) => { t.dispose(); t.image = s; t.needsUpdate = true; if (t.surPret) t.surPret(s); fin(); }; if (im.decode) im.decode().then(() => poser(im), () => poser(im)); else poser(im); };
      im.onerror = fin; im.src = url;
    }));
    return t;
  };
  /** promesse : toutes les images demandées jusqu'ici sont là (ou abandonnées au bout de 8 s) */
  A.pret = () => Promise.all(attentes.slice()).then(() => true);

  /* ---------------------------------------------------------------- la lumière : un petit ciel calculé par décor, d'où viennent les reflets */
  // 12 × 6 couleurs moyennes de chaque décor, relevées à la fabrication ; puis des fenêtres et des soleils francs, pour que le laiton ait quelque chose à refléter
  const GRILLES = {
    foret: '2f3212 2f280a 434117 5b5919 626020 897a36 aa9248 96823c 4f4b16 5a5129 1d1b08 4d491a 34360f 413c0f 474a23 454625 4d4a2f 6f643c 8e7b4a 57502e 58523b 73703a 211e07 322e0c 403d16 3e360e 5e5123 575036 5b542f 756942 4a4a2f 605b3b 6b632e 424010 292508 20250e 59550f 6f6923 4c441d 484113 494021 574f38 786e5a 554a35 2e2b0d 35320c 434119 4f4c1e 31280d 413515 4c3d10 503d1e 503d21 5f472e 755a41 6a5443 3e3124 382e16 3a301b 2b260a 2f2219 292412 191604 211906 231a07 201608 20130b 22140d 20150d 22180d 191107 180f06',
    grotte: '21180c 273128 0e504e 124947 124442 1c3734 283e3f 58656a b29d8c bea895 4c4730 62352d 45211c 39392f 134346 0c3a3b 2c3f3c 7f8e97 97a7b6 b5c2ce d6d2d3 ccc8cd 71706b 312f2a 493c2e 4c6662 134a4d 235756 717364 476d77 396c84 5586a2 769db8 b4b3b4 a9b0b7 303f38 6e4e31 727f68 477e73 0f7977 269891 14a1ab 129aa6 269aa5 499ea8 7e9591 32403c 1e2d29 2c271f 4c4638 2a4540 404537 302b25 3a3538 39353b 4f4950 7c6661 8c7b6c 564d47 212a29 2c322a 2b3730 3e3b2e 3b2e20 211c17 1c1919 1a191b 2a2527 2e2523 433327 1e1816 241f1d',
    atelier: '3a2412 4a2c14 5c3818 6b4520 7a5228 8a6234 96703e 8a6234 6b4520 5c3818 4a2c14 3a2412 3a2412 4c2e16 5e3a1a 704a24 86602e a07a40 b08a4c a07a40 86602e 5e3a1a 4c2e16 3a2412 382210 482a14 58361a 684422 7a5228 90683a 9a7444 90683a 7a5228 58361a 482a14 382210 2e1c0e 3e2412 4c2e16 5a3a1c 684422 7a5228 826038 7a5228 684422 4c2e16 3e2412 2e1c0e 24160a 301c0e 3c2412 482c16 54361a 60401e 684824 60401e 54361a 3c2412 301c0e 24160a 180e06 20120a 28180c 301e10 382412 402a16 463018 402a16 382412 28180c 20120a 180e06',
    nuit: '060a18 080c1c 0a1022 0c142a 0e1832 101c3a 101c3a 0e1832 0c142a 0a1022 080c1c 060a18 060a18 080e20 0b1228 0e1832 12203e 162850 162850 12203e 0e1832 0b1228 080e20 060a18 060a16 080c1c 0a1024 0d162e 101c38 142444 142444 101c38 0d162e 0a1024 080c1c 060a16 05080f 070a16 090e1e 0b1226 0d162c 101a34 101a34 0d162c 0b1226 090e1e 070a16 05080f 04060c 05080f 070a14 080c1a 0a0f1f 0b1124 0b1124 0a0f1f 080c1a 070a14 05080f 04060c 030408 04050a 05060d 060810 070914 080b18 080b18 070914 060810 05060d 04050a 030408',
    scene: '1a0a0c 260e10 341214 3e1618 2a1428 1c1434 1c1434 2a1428 3e1618 341214 260e10 1a0a0c 200c0c 341210 4a1a14 5a2218 38183a 20184a 20184a 38183a 5a2218 4a1a14 341210 200c0c 241010 44200e 64380f 6c3c18 42203a 241a4c 241a4c 42203a 6c3c18 64380f 44200e 241010 200e0a 3a1c0c 583010 5a3214 3c2020 281a30 281a30 3c2020 5a3214 583010 3a1c0c 200e0a 1a0c06 2e160a 442410 4c2a12 4c2a14 4a2a18 4a2a18 4c2a14 4c2a12 442410 2e160a 1a0c06 100804 1c0e06 2a160a 30180c 321a0c 341c0e 341c0e 321a0c 30180c 2a160a 1c0e06 100804',
  };
  // fenêtres : [azimut (0 = devant la caméra, derrière l'objet ; π = derrière le joueur), élévation, demi-largeur, demi-hauteur, r, v, b, puissance]
  const FENETRES = {
    foret: [[.5, .75, .22, .28, 1, .86, .55, 13], [2.35, .75, .34, .30, 1, .90, .70, 7], [-2.2, .35, .16, .55, .75, .95, .75, 3.6], [-1.35, .15, .10, .7, .8, 1, .6, 2.5], [3.14, .30, .75, .30, 1, .84, .58, 1.7], [3.14, -.55, 1.2, .25, .75, .55, .3, .55]],
    grotte: [[.42, .38, .42, .22, 1, .95, .86, 8], [2.2, .85, .36, .28, 1, .93, .82, 6.5], [-2.25, .45, .14, .5, .45, .95, 1, 4.5], [-1.2, -.05, .5, .16, .2, .95, .95, 2.2], [3.14, .32, .7, .28, 1, .86, .84, 1.5], [3.14, -.55, 1.2, .25, .3, .55, .6, .5]],
    atelier: [[.35, .55, .30, .36, 1, .82, .52, 9], [2.3, .7, .3, .3, 1, .86, .62, 6], [-2.2, .4, .14, .5, 1, .7, .4, 3.5]],
    nuit: [[.3, .9, .2, .2, .65, .75, 1, 8], [2.3, .7, .3, .3, .6, .7, 1, 4], [-2.2, .3, .12, .6, .5, .6, 1, 3], [-1.0, .0, .1, .5, .7, .4, 1, 2]],
    scene: [[2.2, .8, .22, .22, 1, .8, .5, 11], [-2.2, .8, .22, .22, 1, .75, .45, 9], [0, .9, .5, .1, 1, .7, .4, 4], [3.0, -.2, .8, .06, 1, .6, .3, 3]],
  };
  A.couleurCiel = function (nom, az, el) {   // linéaire
    const g = A._g[nom] || (A._g[nom] = GRILLES[nom].split(' ').map((h) => [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16)))));
    const a = Math.abs(az), derriere = lisse(1.4, 2.6, a), u = born((.5 + (a > Math.PI / 2 ? Math.sign(az) * (Math.PI - a) : az) / 3.3) * 12 - .5, 0, 10.999), v = born((.5 - el / 2.2) * 6 - .5, 0, 4.999);
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, c = [0, 0, 0];
    for (let k = 0; k < 3; k++) c[k] = ((g[j * 12 + i][k] * (1 - fu) + g[j * 12 + i + 1][k] * fu) * (1 - fv) + (g[j * 12 + 12 + i][k] * (1 - fu) + g[j * 12 + 13 + i][k] * fu) * fv) * (1.5 - .75 * derriere);
    for (const f of FENETRES[nom]) {
      let da = Math.abs(az - f[0]); if (da > Math.PI) da = 2 * Math.PI - da; const de = Math.abs(el - f[1]); if (da > f[2] * 2.2 || de > f[3] * 2.2) continue;
      const w = f[7] * lisse(1.25, .85, da / f[2]) * lisse(1.25, .85, de / f[3]) + .05 * f[7] * lisse(2.2, 1, da / f[2]) * lisse(2.2, 1, de / f[3]); c[0] += f[4] * w; c[1] += f[5] * w; c[2] += f[6] * w;
    }
    return c;
  };
  A._g = {}; const cielsBruts = {}, ciels = new WeakMap();
  /** le ciel en texture équirectangulaire (pour les nuanceurs de verre et d'eau) */
  A.ciel = function (nom) {
    if (cielsBruts[nom]) return cielsBruts[nom]; const L = 256, H = 128, d = new Uint16Array(L * H * 4), h = T3.DataUtils.toHalfFloat;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const th = ((x + .5) / L - .5) * 2 * Math.PI, el = ((y + .5) / H - .5) * Math.PI, dz = Math.sin(th), dx = Math.cos(th), c = A.couleurCiel(nom, Math.atan2(dx, -dz), el), k = (y * L + x) * 4; d[k] = h(c[0]); d[k + 1] = h(c[1]); d[k + 2] = h(c[2]); d[k + 3] = h(1); }
    const t = (cielsBruts[nom] = new T3.DataTexture(d, L, H, T3.RGBAFormat, T3.HalfFloatType)); t.mapping = T3.EquirectangularReflectionMapping; t.colorSpace = T3.LinearSRGBColorSpace; t.wrapS = T3.RepeatWrapping; t.minFilter = t.magFilter = T3.LinearFilter; t.needsUpdate = true; return t;
  };
  /** environnement préfiltré à donner à scene.environment */
  A.environnement = function (rendu, nom) {
    let m = ciels.get(rendu); if (!m) ciels.set(rendu, (m = {})); if (m[nom]) return m[nom];
    const p = new T3.PMREMGenerator(rendu), r = p.fromEquirectangular(A.ciel(nom)); p.dispose(); return (m[nom] = r.texture);
  };
  /** soleil, contre-jour, environnement. Renvoie { cle, contre } ; o : { ombre: demi-largeur de la zone ombrée, cible: [x,y,z] } */
  A.lumieres = function (ctx, nom, o) {
    o = o || {}; const sc = ctx.scene, R = { foret: [[3.4, 7.4, 3.0], 0xffd596, 3.3, [2.6, 4.6, -5], 0xffd98a, 2.4, .62], grotte: [[4.2, 7, 4.4], 0xffecd2, 2.7, [-5, 3.4, -3.4], 0x5ce6ee, 1.7, 1.0], atelier: [[3.5, 7, 5], 0xffd9a0, 3, [-4, 4, -4], 0xffa860, 1.2, 1], nuit: [[3, 8, 4], 0xaebcff, 1.8, [-4, 3, -4], 0xb070ff, 1.6, 1], scene: [[3.5, 7, 6], 0xffd6a0, 3.2, [-4, 5, -3], 0xff9a60, 1.6, 1] }[nom];
    sc.environment = A.environnement(ctx.rendu, nom); sc.environmentIntensity = R[6];
    const c = o.cible || [0, 1, 0], e = o.ombre || 4, cle = new T3.DirectionalLight(R[1], R[2]); cle.position.set(c[0] + R[0][0], c[1] + R[0][1], c[2] + R[0][2]); cle.target.position.set(c[0], c[1], c[2]);
    cle.castShadow = true; cle.shadow.mapSize.set(o.carte || 2048, o.carte || 2048); const k = cle.shadow.camera; k.left = k.bottom = -e; k.right = k.top = e; k.near = 1; k.far = 20; cle.shadow.bias = -.0006; cle.shadow.normalBias = .018; cle.shadow.radius = 3;
    const contre = new T3.DirectionalLight(R[4], R[5]); contre.position.set(c[0] + R[3][0], c[1] + R[3][1], c[2] + R[3][2]); contre.target.position.set(c[0], c[1], c[2]);
    sc.add(cle, cle.target, contre, contre.target); return { cle, contre };
  };

  /* ---------------------------------------------------------------- le décor peint, plein cadre, qui respire */
  const BRUIT = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}';
  A.glsl = { bruit: BRUIT, ciel: 'uniform sampler2D uCiel;vec3 ciel(vec3 d){d=normalize(d);return texture2D(uCiel,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5)).rgb;}' };
  /** pose le décor. Renvoie { maj(dt, px, py), mesh, u } ; u.uFond et u.uCadre servent à tout ce qui réfracte (voir A.verre) */
  A.decor = function (ctx, nom, o) {
    o = Object.assign({ zoom: 1.06, x: .5, y: .5, flou: .7, lumiere: 1, ombre: .32 }, o); const t = A.texture('decor-' + nom, { bord: true, attente: { foret: '#3a3a1c', grotte: '#2a5a5c' }[nom] || '#2a1c12' });
    const u = { uFond: { value: t }, uCadre: { value: new T3.Vector4(1, 1, 0, 0) }, uT: { value: 0 }, uFlou: { value: o.flou }, uLum: { value: o.lumiere }, uOmbre: { value: o.ombre }, uReveil: { value: 0 } };
    const m = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, defines: { ['D_' + nom]: 1 },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D uFond;uniform vec4 uCadre;uniform float uT,uFlou,uLum,uOmbre,uReveil;' + BRUIT + `void main(){vec2 p=v*uCadre.xy+uCadre.zw;vec2 q=p;float ec=1.;
#ifdef D_foret
        float haut=smoothstep(.55,1.,p.y);q+=haut*vec2(sin(uT*.6+p.y*9.)*.0016,sin(uT*.8+p.x*13.)*.0011);
        float eau=smoothstep(.27,.33,p.y)*smoothstep(.48,.40,p.y)*smoothstep(.30,.42,p.x)*smoothstep(.72,.62,p.x);q.y+=eau*.003*sin(p.y*260.-uT*3.+sin(p.x*40.)*2.);
        float ray=atan(p.x-.62,1.12-p.y);ec+=.20*(vn(vec2(ray*15.,uT*.13))-.45)*smoothstep(.30,.8,p.y);ec+=eau*.5*max(0.,vn(vec2(p.x*90.,p.y*160.-uT*1.6))-.62);
#endif
#ifdef D_grotte
        float mer=smoothstep(.33,.37,p.y)*smoothstep(.605,.57,p.y)*smoothstep(.12,.2,p.x);q+=mer*vec2(.0022*sin(p.y*210.+uT*1.7),.0016*sin(p.y*150.-uT*2.1+p.x*30.));
        ec+=mer*.55*max(0.,vn(vec2(p.x*70.+uT*.7,p.y*190.-uT*1.3))-.6)*smoothstep(.45,.75,p.x)*2.;
        float voute=smoothstep(.55,.75,p.y)*smoothstep(.62,.35,p.x);q+=voute*vec2(sin(uT*.9+p.y*24.),cos(uT*.7+p.x*22.))*.0016;ec+=voute*.45*(vn(p*vec2(16.,22.)+vec2(uT*.35,-uT*.22))-.5);
#endif
        float fl=uFlou;
#ifdef D_foret
fl=mix(.2,uFlou,smoothstep(.27,.40,p.y));
#endif
vec3 c=(textureLod(uFond,q,fl).rgb*2.+textureLod(uFond,q+vec2(.0016,.001)*fl,fl).rgb+textureLod(uFond,q-vec2(.0016,-.001)*fl,fl).rgb)*.25*ec*uLum;vec2 w=v-.5;c*=1.-uOmbre*smoothstep(.25,.95,dot(w,w)*2.2);c*=mix(.0,1.,uReveil);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
    m.frustumCulled = false; m.renderOrder = -1000; ctx.scene.add(m); let px = 0, py = 0, pret = false; const fin = () => { pret = true; }; t.surPret = fin; if (t.image && t.image.width > 1) fin(); setTimeout(fin, 1500);
    return { mesh: m, u, maj(dt, x, y) {
      u.uT.value = (u.uT.value + dt) % 2000; if (pret) u.uReveil.value = Math.min(1, u.uReveil.value + dt * 1.6); const k = 1 - Math.exp(-dt * 4); px += ((x || 0) - px) * k; py += ((y || 0) - py) * k;
      const im = t.image, ai = im && im.width > 1 ? im.width / im.height : 1.506, a = ctx.camera.aspect || 1.6, z = 1 / o.zoom; let sx = z, sy = z; if (a > ai) sy = z * ai / a; else sx = z * a / ai;
      u.uCadre.value.set(sx, sy, born(o.x - sx / 2 + px * .02 + Math.sin(u.uT.value * .07) * .004, 0, 1 - sx), born((o.y - .5) + .5 - sy / 2 + py * .012, 0, 1 - sy)); } };
  };

  /* ---------------------------------------------------------------- matières : habillage calculé au point de l'objet (aucune coordonnée à déplier) */
  const VS_DEC = `varying vec3 vPo;varying vec3 vNo;varying vec3 vAx;varying vec3 vAy;varying vec3 vAz;varying vec3 vPv;
#ifdef BRIN
attribute vec3 aBrin;varying vec3 vBrin;
#endif
#ifdef CLE
attribute vec4 aK;varying vec4 vK;
#endif
`, VS_POS = `vPo=position;vNo=normal;{mat3 mm=normalMatrix;
#ifdef USE_INSTANCING
mm=mm*mat3(instanceMatrix);vPo+=instanceMatrix[3].xyz*.37;
#endif
vAx=mm[0];vAy=mm[1];vAz=mm[2];}
#ifdef BRIN
vBrin=aBrin*vec3(16.,1.,1.);
#endif
#ifdef CLE
vK=aK;
#endif
`;
  const FS_DEC = `varying vec3 vPo;varying vec3 vNo;varying vec3 vAx;varying vec3 vAy;varying vec3 vAz;varying vec3 vPv;uniform float uEch,uRelief,uPatine,uIris;uniform sampler2D uC,uN,uMet,uMoC,uMoN;uniform vec3 uTeinte;
#ifdef BRIN
varying vec3 vBrin;
#endif
#ifdef CLE
varying vec4 vK;
#endif
vec3 perturbe(vec3 N,vec2 uv,vec2 nm){vec3 q0=dFdx(vPv),q1=dFdy(vPv);vec2 s0=dFdx(uv),s1=dFdy(uv);vec3 a=cross(q1,N),b=cross(N,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));float k=d<=1e-20?0.:inversesqrt(d);return (T*nm.x+B*nm.y)*k*(gl_FrontFacing?1.:-1.);}
vec3 mDelta;vec3 mC;float mR;float mAO;float mMousse;
void matiere(vec3 Nv){mDelta=vec3(0.);mAO=1.;mMousse=0.;
#ifdef CLE
mAO=vK.x;
#endif
#ifdef BRIN
  vec2 w2=vBrin.zy*vBrin.zy;w2=w2*w2+1e-6;w2/=w2.x+w2.y;vec2 u1=vBrin.xy*uEch,u2=vec2(vBrin.x,vBrin.z)*uEch+.37;
  vec3 n1=texture2D(uN,u1).xyz,n2=texture2D(uN,u2).xyz;mC=texture2D(uC,u1).rgb*w2.x+texture2D(uC,u2).rgb*w2.y;mR=n1.z*w2.x+n2.z*w2.y;
  mDelta=(perturbe(Nv,u1,n1.xy*2.-1.)*w2.x+perturbe(Nv,u2,n2.xy*2.-1.)*w2.y)*uRelief;
#endif
#ifdef OBJET
  vec3 P=vPo,Q=vNo,X=vAx,Y=vAy,Z=vAz;
  #if FIL==1
  P=P.yxz;Q=Q.yxz;X=vAy;Y=vAx;
  #endif
  #if FIL==2
  P=P.zyx;Q=Q.zyx;X=vAz;Z=vAx;
  #endif
  vec3 w=abs(normalize(Q));w=w*w*w*w;w/=w.x+w.y+w.z;P*=uEch;
  vec2 ux=vec2(P.y*BOUT,P.z),uy=vec2(P.x,P.z)+.31,uz=vec2(P.x,P.y)+.73;
  vec3 nx=texture2D(uN,ux).xyz,ny=texture2D(uN,uy).xyz,nz=texture2D(uN,uz).xyz;
  mC=texture2D(uC,ux).rgb*w.x*vec3(OMBOUT)+texture2D(uC,uy).rgb*w.y+texture2D(uC,uz).rgb*w.z;mR=nx.z*w.x+ny.z*w.y+nz.z*w.z;
  nx.xy=nx.xy*2.-1.;ny.xy=ny.xy*2.-1.;nz.xy=nz.xy*2.-1.;
  mDelta=normalize(Y)*(nx.x*w.x+nz.y*w.z)+normalize(Z)*(nx.y*w.x+ny.y*w.y)+normalize(X)*(ny.x*w.y+nz.x*w.z);mDelta*=uRelief;
#ifdef CLE
  mC*=.35+.65*mAO;
#endif
#endif
#ifdef METAL
  vec3 wm=abs(normalize(vNo));wm=wm*wm*wm*wm;wm/=wm.x+wm.y+wm.z;vec3 Pm=vPo*uEch;vec3 me=texture2D(uMet,Pm.zy).rgb*wm.x+texture2D(uMet,Pm.xz+.3).rgb*wm.y+texture2D(uMet,Pm.xy+.6).rgb*wm.z;
  mC=vec3(1.)-vec3(.16,.20,.26)*smoothstep(.35,.75,me.r);mR=(me.r-.5)*.30+me.g*.16;mR+=(1.-mAO)*.25;
  float pa=uPatine*clamp(me.b*.9+(1.-mAO)*.85+smoothstep(.55,.85,me.r)*.25,0.,1.);mC=mix(mC,vec3(.34,.30,.26),pa*.75);mMousse=pa;
#endif
#ifdef NACRE
  vec3 Pn=vPo*uEch;vec3 ne=texture2D(uMet,Pn.xy+Pn.z*.6).rgb;float c0=abs(dot(normalize(Nv),normalize(vPv)));float ph=ne.r*2.6+(1.-c0)*1.7+ne.g*.5+vPo.x*.35;
  vec3 ir=.5+.5*cos(6.2832*(ph+vec3(0.,.33,.62)));mC=mix(vec3(.74,.71,.68),ir*.95+.06,uIris*(.5+.7*ne.g));mC*=.72+.5*ne.b;mR=(ne.b-.5)*.2;mDelta=(normalize(vAx)*(ne.g-.5)+normalize(vAy)*(ne.r-.5))*.35;
#endif
#if defined(CLE) && defined(MOUSSE)
  {vec2 um=vPo.xz*1.9+vPo.y*.7;vec3 mc=texture2D(uMoC,um).rgb,mn=texture2D(uMoN,um).xyz;float mo=smoothstep(.25,.6,vK.y+(mc.g-.35)*.9);mMousse=mo*step(.02,vK.y);mC=mix(mC,mc*vec3(.62,.60,.50),mMousse);mR=mix(mR,.96,mMousse);mDelta=mix(mDelta,(normalize(vAx)*(mn.x*2.-1.)+normalize(vAz)*(mn.y*2.-1.))*.9,mMousse);}
#endif
}
`;
  const base = { mousse: null };
  function habiller(mat, d) {
    const def = d.def || {}, u = { uEch: { value: d.ech || 1 }, uRelief: { value: d.relief == null ? 1 : d.relief }, uPatine: { value: d.patine || 0 }, uIris: { value: d.iris || 0 }, uTeinte: { value: new T3.Color(d.teinte == null ? 0xffffff : d.teinte) }, uC: { value: d.c || null }, uN: { value: d.n || null }, uMet: { value: d.met || null }, uMoC: { value: null }, uMoN: { value: null } };
    if (def.MOUSSE) { u.uMoC.value = A.texture('lu-mousse-c'); u.uMoN.value = A.texture('lu-mousse-n', { donnees: true }); }
    mat.defines = Object.assign(mat.defines || {}, def); mat.userData.u = u; const plus = d.vertex || null; if (d.uniformes) Object.assign(u, d.uniformes);
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS_DEC + (plus ? plus.dec : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VS_POS + (plus ? plus.pos : '')).replace('#include <project_vertex>', '#include <project_vertex>\nvPv=mvPosition.xyz;');
      let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS_DEC).replace('#include <map_fragment>', 'matiere(normalize(vNormal)*(gl_FrontFacing?1.:-1.));diffuseColor.rgb*=mC*uTeinte;diffuseColor.rgb*=mix(1.,mAO,' + (d.fonce == null ? '.45' : d.fonce.toFixed(2)) + ');');
      f = f.replace('#include <roughnessmap_fragment>', d.met ? 'float roughnessFactor=clamp(roughness+mR,.05,1.);' : 'float roughnessFactor=clamp(roughness*2.*mR,.05,1.);').replace('#include <metalnessmap_fragment>', def.METAL ? 'float metalnessFactor=metalness*(1.-mMousse*.55);roughnessFactor=mix(roughnessFactor,.72,mMousse*.8);' : 'float metalnessFactor=metalness;');
      f = f.replace('#include <normal_fragment_maps>', 'normal=normalize(normal+mDelta);').replace('#include <aomap_fragment>', (def.METAL ? 'reflectedLight.indirectSpecular*=1.45;' : '') + 'reflectedLight.indirectDiffuse*=mAO;reflectedLight.indirectSpecular*=mAO*mAO;reflectedLight.directSpecular*=mix(mAO,1.,.35);' + (d.fragment || ''));
      s.fragmentShader = f;
    };
    mat.customProgramCacheKey = () => 'lu' + JSON.stringify(def) + (d.fonce || '') + (d.met ? 'm' : '') + (d.cle || ''); return mat;
  }
  A.habiller = habiller;
  const paire = (n) => ({ c: A.texture(n + '-c'), n: A.texture(n + '-n', { donnees: true }) });
  const std = (o) => new T3.MeshStandardMaterial(o);
  const FIL = { x: 0, y: 1, z: 2 };
  // o commun : { teinte, ech (répétitions par unité), relief, fil:'x'|'y'|'z' (sens du bois), rugosite, cle (géométrie sculptée : occlusion par sommet), vertex:{dec,pos}, uniformes }
  const bois = (nom, d) => (o) => { o = o || {}; return habiller(std({ roughness: o.rugosite || d.r }), Object.assign(paire(nom), { ech: o.ech || d.e, relief: o.relief == null ? d.b : o.relief, teinte: o.teinte, vertex: o.vertex, uniformes: o.uniformes, cle: o.id, def: Object.assign({ OBJET: 1, FIL: FIL[o.fil || 'x'], BOUT: d.bout || '1.', OMBOUT: d.omb || '1.' }, o.cle ? { CLE: 1 } : {}) })); };
  A.matieres = {
    noyer: bois('lu-noyer', { r: .40, e: .55, b: .8, bout: '.12', omb: '.62' }),
    pierre: bois('lu-pierre', { r: .50, e: .8, b: .9 }), os: bois('lu-os', { r: .40, e: 1.4, b: .5 }), cuir: bois('lu-cuir', { r: .52, e: 1.3, b: 1.1 }), mousse: bois('lu-mousse', { r: .5, e: 2.2, b: 1.2 }),
    /** bois sculpté de LU.atelier.formes.sculpte('arbre') : le fil suit chaque brin, la mousse gagne les creux du bas */
    racine: (o) => { o = o || {}; return habiller(std({ roughness: o.rugosite || .47 }), Object.assign(paire('lu-racine'), { ech: o.ech || .85, relief: o.relief == null ? 1.05 : o.relief, teinte: o.teinte, fonce: .62, vertex: o.vertex, uniformes: o.uniformes, cle: o.id, def: Object.assign({ BRIN: 1, CLE: 1 }, o.mousse === false ? {} : { MOUSSE: 1 }) })); },
    metal: (couleur, r, o) => { o = o || {}; return habiller(std({ color: couleur, metalness: 1, roughness: o.rugosite || r }), { met: A.texture('lu-metal', { donnees: true }), ech: o.ech || .7, patine: o.patine || 0, teinte: o.teinte, vertex: o.vertex, uniformes: o.uniformes, cle: o.id, fonce: .55, def: Object.assign({ METAL: 1 }, o.cle ? { CLE: 1 } : {}) }); },
    laiton: (o) => A.matieres.metal(0xe2ab55, .24, Object.assign({ patine: .22 }, o)), or: (o) => A.matieres.metal(0xf4bc62, .20, Object.assign({ patine: .10 }, o)), cuivre: (o) => A.matieres.metal(0xd9825a, .28, Object.assign({ patine: .45 }, o)), acier: (o) => A.matieres.metal(0xc4c8cc, .20, Object.assign({ patine: .05 }, o)), argent: (o) => A.matieres.metal(0xe9e4da, .16, Object.assign({ patine: .12 }, o)),
    nacre: (o) => { o = o || {}; return habiller(std({ roughness: o.rugosite || .22, metalness: .18 }), { met: A.texture('lu-nacre', { donnees: true }), ech: o.ech || 1.3, iris: o.iris == null ? .42 : o.iris, teinte: o.teinte, vertex: o.vertex, uniformes: o.uniformes, cle: o.id, def: { NACRE: 1 } }); },
  };
  /** verre : o = { plein (tige, boule : tout le fond s'y renverse), teinte, taille:[facettes, hauteur basse, hauteur haute] (cristal taillé), lueur: uniforme partagé } ; decor = retour de A.decor. À dessiner deux fois si creux (A.creux) */
  A.verre = function (decor, nomCiel, o) {
    o = o || {}; const u = { uFond: decor.u.uFond, uCadre: decor.u.uCadre, uCiel: { value: A.ciel(nomCiel) }, uTeinte: { value: new T3.Color(o.teinte == null ? 0xf2fbff : o.teinte) }, uTaille: { value: new T3.Vector3(...(o.taille || [0, 0, 0])) }, uSoleil: { value: new T3.Vector3(...(o.soleil || [.42, .74, .52])).normalize() }, uForce: { value: o.force || 1 } };
    return new T3.ShaderMaterial({ uniforms: Object.assign(u, o.uniformes), transparent: true, depthWrite: !!o.plein, side: o.plein ? T3.FrontSide : o.dedans ? T3.BackSide : T3.FrontSide, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, premultipliedAlpha: true, defines: Object.assign(o.plein ? { PLEIN: 1 } : {}, o.taille ? { TAILLE: 1 } : {}, o.uniformes && o.uniformes.uOnde ? { ONDE: 1 } : {}),
      // uOnde = (amplitude, angle du ventre, phase, hauteur du bord) : le bord s'ovalise pour de bon (mode à quatre ventres)
      vertexShader: `varying vec3 vN,vP,vO,vNv;varying vec4 vC;
#ifdef ONDE
uniform vec4 uOnde;
#endif
void main(){vO=position;vec3 p=position,n=normal;mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
#ifdef ONDE
float th=atan(p.z,p.x),k=clamp(p.y/uOnde.w,0.,1.);float d=uOnde.x*k*k*cos(2.*(th-uOnde.y))*cos(uOnde.z);p.xz*=1.+d;
#endif
vec4 w=m*vec4(p,1.);vP=w.xyz;vN=mat3(m)*n;vNv=mat3(viewMatrix)*vN;gl_Position=vC=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: 'varying vec3 vN,vP,vO,vNv;varying vec4 vC;uniform sampler2D uFond;uniform vec4 uCadre;uniform vec3 uTeinte,uTaille,uSoleil;uniform float uForce;' + A.glsl.ciel + `
      vec3 fond(vec2 s,float l){return textureLod(uFond,clamp(s,.002,.998)*uCadre.xy+uCadre.zw,l).rgb;}
      void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),Nv=normalize(vNv);float dedans=1.;if(!gl_FrontFacing){N=-N;Nv=-Nv;dedans=.55;}float gr=0.;
      #ifdef TAILLE
        float h=(vO.y-uTaille.y)/(uTaille.z-uTaille.y);if(h>0.&&h<1.){float th=atan(vO.z,vO.x)*.15915494*uTaille.x;float a1=abs(fract(th+h*1.6)-.5),a2=abs(fract(th-h*1.6)-.5);float e=smoothstep(0.,.10,h)*smoothstep(1.,.93,h);
          float s1=(fract(th+h*1.6)-.5),s2=(fract(th-h*1.6)-.5);float g1=smoothstep(.16,.0,a1),g2=smoothstep(.16,.0,a2);vec3 tg=normalize(cross(vec3(0.,1.,0.),N)+1e-5);N=normalize(N+tg*(sign(s1)*g1+sign(s2)*g2)*.42*e+vec3(0.,1.,0.)*(sign(s1)*g1-sign(s2)*g2)*.30*e);gr=(g1+g2)*e;}
      #endif
        float nv=clamp(abs(dot(N,V)),0.,1.);float F=.045+.955*pow(1.-nv,5.);vec3 R=reflect(-V,N);vec3 re=ciel(R);vec3 H=normalize(V+normalize(uSoleil));float sp=pow(max(dot(N,H),0.),420.)*26.+pow(max(dot(N,H),0.),50.)*.35;
        vec2 s=vC.xy/vC.w*.5+.5;
      #ifdef PLEIN
        vec3 T=refract(-V,N,.68);vec2 dv=-Nv.xy*(.10+.16*(1.-nv));dv.x*=.7;vec3 tr=fond(s+dv,1.5)*1.25+ciel(T)*.16;float br=pow(1.-nv,2.2);tr*=mix(vec3(1.),uTeinte*.42,br);vec3 c=tr*uTeinte*(1.-F)+re*F+sp;c+=ciel(reflect(T,-N))*.10*br;gl_FragColor=vec4(c*uForce,1.);
      #else
        float ep=pow(1.-nv,3.2);float al=clamp(.03+ep*.55+gr*.10,0.,.92);vec3 T=refract(-V,N,.66);vec3 ct=ciel(T);ct=mix(vec3(dot(ct,vec3(.3,.5,.2))),ct,.35);vec3 br=mix(fond(s-Nv.xy*vec2(.05,.08),2.),min(ct,vec3(1.6)),.30)*uTeinte*(.62+.2*gr);re=mix(vec3(dot(re,vec3(.3,.5,.2))),re,.55);vec3 c=br*al+min(re,vec3(5.))*(min(F,.5)*.85+gr*.012)*dedans+sp*dedans*(1.+gr*.3);gl_FragColor=vec4(c*uForce,clamp(al+F*.35,0.,1.));
      #endif
        gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(9.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  };
  /** objet creux : l'intérieur puis l'extérieur, dans l'ordre. ordre = renderOrder de base */
  A.creux = function (geo, decor, ciel, o, ordre) { const g = new T3.Group(), a = new T3.Mesh(geo, A.verre(decor, ciel, Object.assign({}, o, { dedans: true }))), b = new T3.Mesh(geo, A.verre(decor, ciel, o)); a.renderOrder = ordre || 10; b.renderOrder = (ordre || 10) + 4; g.add(a, b); g.dedans = a; g.dehors = b; return g; };

  /* ---------------------------------------------------------------- formes */
  const F = (A.formes = {});
  const vec = (p) => (p.isVector3 ? p : new T3.Vector3(p[0], p[1], p[2] || 0));
  /** profil [[rayon, hauteur]…] → tour ; o : { seg, lisse: points intermédiaires d'une courbe douce } */
  F.tour = function (profil, o) {
    o = o || {}; let p = profil.map((q) => new T3.Vector2(Math.max(q[0], 0), q[1]));
    if (o.lisse) p = new T3.SplineCurve(p).getPoints(o.lisse).map((q) => new T3.Vector2(Math.max(q.x, 0), q.y));
    else if (!o.doux) { const L = []; p.forEach((q, i) => { L.push(q); const a = p[i - 1], b = p[i + 1]; if (a && b) { const u = Math.atan2(q.y - a.y, q.x - a.x), v = Math.atan2(b.y - q.y, b.x - q.x); let d = Math.abs(u - v); if (d > Math.PI) d = 2 * Math.PI - d; if (d > .55) L.push(q.clone()); } }); p = L; }   // arête vive : point doublé
    let sens = 0; for (let i = 1; i < p.length; i++) sens += (p[i].x + p[i - 1].x) * (p[i].y - p[i - 1].y); if (sens < 0) p.reverse();   // la face reste dehors, quel que soit l'ordre des points
    return new T3.LatheGeometry(p, o.seg || 40);
  };
  /** tube de rayon variable le long de points : r = nombre, ou f(t 0..1). o : { seg, tour, ferme, tension, bouts } */
  F.tube = function (points, r, o) {
    o = Object.assign({ seg: 64, tour: 10 }, o); const c = new T3.CatmullRomCurve3(points.map(vec), !!o.ferme, 'catmullrom', o.tension == null ? .5 : o.tension), n = o.seg, m = o.tour, fr = c.computeFrenetFrames(n, !!o.ferme), P = [], N = [], U = [], I = [], L = c.getLength();
    for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), R = typeof r === 'function' ? r(t) : r; for (let j = 0; j <= m; j++) { const a = (j / m) * 2 * Math.PI, x = -Math.cos(a), y = Math.sin(a), nx = x * fr.normals[i].x + y * fr.binormals[i].x, ny = x * fr.normals[i].y + y * fr.binormals[i].y, nz = x * fr.normals[i].z + y * fr.binormals[i].z; P.push(p.x + R * nx, p.y + R * ny, p.z + R * nz); N.push(nx, ny, nz); U.push(t * L, j / m); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    if (o.bouts) [0, n].forEach((i) => { const k = P.length / 3, p = c.getPointAt(i / n), s = i ? 1 : -1, t = fr.tangents[i]; P.push(p.x, p.y, p.z); N.push(t.x * s, t.y * s, t.z * s); U.push(0, 0); for (let j = 0; j <= m; j++) { const q = (i * (m + 1) + j) * 3; P.push(P[q], P[q + 1], P[q + 2]); N.push(t.x * s, t.y * s, t.z * s); U.push(0, 0); } for (let j = 0; j < m; j++) i ? I.push(k, k + 1 + j + 1, k + 1 + j) : I.push(k, k + 1 + j, k + 2 + j); });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  };
  /** contour (THREE.Shape ou [[x, y]…]) → pièce épaisse à arêtes cassées, centrée en z. o : { ep, biseau, courbes } */
  F.extrusion = function (forme, o) { o = Object.assign({ ep: .2, biseau: .02, courbes: 10 }, o); const s = Array.isArray(forme) ? new T3.Shape(forme.map((p) => new T3.Vector2(p[0], p[1]))) : forme, g = new T3.ExtrudeGeometry(s, { depth: Math.max(.001, o.ep - 2 * o.biseau), bevelEnabled: o.biseau > 0, bevelSize: o.biseau, bevelThickness: o.biseau, bevelOffset: -o.biseau, bevelSegments: o.pas || 3, curveSegments: o.courbes }); g.translate(0, 0, -o.ep / 2 + o.biseau); return g; };
  /** contour lissé passant par des points (fermé d'office) → THREE.Shape */
  F.contour = function (pts, ouvert) { const c = new T3.CatmullRomCurve3(pts.map((p) => new T3.Vector3(p[0], p[1], 0)), !ouvert, 'centripetal'); return new T3.Shape(c.getPoints(pts.length * 8).map((p) => new T3.Vector2(p.x, p.y))); };
  /** pavé à arêtes arrondies */
  F.pave = function (l, h, p, r) { r = Math.min(r || .03, l / 2, h / 2, p / 2); const s = new T3.Shape(), a = l / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI); return F.extrusion(s, { ep: p, biseau: r * .55, courbes: 5 }); };
  /** réunit des géométries (position, normale, uv), chacune déjà placée */
  F.fusion = function (L) { const P = [], N = [], U = [], I = []; let k = 0; for (const g of L) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + k); else for (let i = 0; i < p.count; i++) I.push(i + k); k += p.count; } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  /** place une géométrie : F.pose(geo, [x,y,z], [rx,ry,rz], échelle) */
  F.pose = function (g, p, r, e) { const m = new T3.Matrix4().compose(vec(p || [0, 0, 0]), new T3.Quaternion().setFromEuler(new T3.Euler(...(r || [0, 0, 0]))), Array.isArray(e) ? vec(e) : new T3.Vector3(e || 1, e || 1, e || 1)); return g.applyMatrix4(m); };
  /** petite pièce tournée : vis à tête bombée, molette, bouton. nom : 'clou' | 'molette' | 'bague' | 'pied' | 'charniere' ; rayon ~ r, axe y */
  F.piece = function (nom, r, seg) { const p = { clou: [[0, .55], [.45, .5], [.85, .25], [1, 0], [.9, -.05], [0, -.05]], molette: [[0, .9], [.25, .88], [.32, .7], [.42, .66], [.6, .66], [.68, .55], [.70, .42], [.95, .40], [1, .3], [1, 0], [.95, -.08], [0, -.08]], bague: [[.80, .5], [.94, .5], [1, .42], [1, .30], [.94, .24], [.94, -.24], [1, -.30], [1, -.42], [.94, -.5], [.80, -.5]], pied: [[0, 0], [.95, 0], [1, .08], [1, .22], [.9, .30], [.74, .36], [.70, .46], [.84, .56], [.86, .66], [.8, .72], [0, .72]], charniere: [[0, .5], [.22, .5], [.28, .42], [.34, .36], [.5, .36], [.56, .28], [.60, .30], [.80, .30], [.86, .22], [.98, .20], [1, .12], [1, -.12], [.96, -.2], [0, -.2]] }[nom]; return F.tour(p.map((q) => [q[0] * r, q[1] * r]), { seg: seg || 36 }); };
  /** forme sculptée hors ligne (LU.modeles) : arbre, nacre, mousse, paume, phalange, bout. Attributs aBrin et aK pour A.matieres.racine */
  const sculptes = {}, oct = (b) => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
  F.sculpte = function (nom) {
    if (sculptes[nom]) return sculptes[nom]; const m = LU.modeles[nom], g = new T3.BufferGeometry(), q = new Uint16Array(oct(m.p)), o = new Int16Array(oct(m.o)), P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = q[i * 3 + k] * m.pas[k] + m.lo[k]; let x = o[i * 2] / 32767, y = o[i * 2 + 1] / 32767; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(a)) * (y >= 0 ? 1 : -1); } const l = 1 / Math.hypot(x, y, z); N[i * 3] = x * l; N[i * 3 + 1] = y * l; N[i * 3 + 2] = z * l; }
    g.setAttribute('position', new T3.BufferAttribute(P, 3)); g.setAttribute('normal', new T3.BufferAttribute(N, 3)); if (m.c) g.setAttribute('aBrin', new T3.BufferAttribute(new Int16Array(oct(m.c)), 3, true)); if (m.k) g.setAttribute('aK', new T3.BufferAttribute(new Uint8Array(oct(m.k)), 4, true)); if (m.u) g.setAttribute('uv', new T3.BufferAttribute(new Uint16Array(oct(m.u)), 2, true));
    g.setIndex(new T3.BufferAttribute(m.n < 65536 ? new Uint16Array(oct(m.i)) : new Uint32Array(oct(m.i)), 1)); g.computeBoundingSphere(); return (sculptes[nom] = g);
  };

  /* ---------------------------------------------------------------- ombres, lueurs, poussière */
  const toile = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T3.CanvasTexture(c); t.colorSpace = T3.NoColorSpace; return t; };
  let tOmbre, tLueur;
  const degrade = (e, f) => (g, n) => { const d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2), k = (y * n + x) * 4, v = (f ? f(r) : Math.pow(Math.max(0, 1 - r), e)) * 255; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = v; } g.putImageData(d, 0, 0); };
  /** tache d'ombre au sol (demi-axes rx, rz) */
  A.ombreContact = function (rx, rz, force) { tOmbre = tOmbre || toile(128, (g, n) => degrade(0, (r) => { const t = born((1 - r) / .72, 0, 1); return t * t * (3 - 2 * t); })(g, n)); const m = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.MeshBasicMaterial({ color: 0x0a0604, map: tOmbre, transparent: true, opacity: force || .6, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.scale.set(rx, rz, 1); m.position.y = .004; m.renderOrder = -900; return m; };
  /** sol invisible qui ne reçoit que l'ombre portée */
  A.solOmbre = function (l, p, force) { const m = new T3.Mesh(new T3.PlaneGeometry(l, p), new T3.ShadowMaterial({ opacity: force || .5, color: 0x080402 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.renderOrder = -890; m.material.depthWrite = false; return m; };
  /** halo additif face à la caméra */
  A.lueur = function (couleur, taille, force) { tLueur = tLueur || toile(128, degrade(2.6)); const s = new T3.Sprite(new T3.SpriteMaterial({ map: tLueur, color: couleur, transparent: true, opacity: force == null ? 1 : force, blending: T3.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(taille || .5); s.renderOrder = 60; return s; };
  /** lucioles ou poussière dans une boîte [x0,y0,z0,x1,y1,z1]. Renvoie { points, maj(dt) } */
  A.poussiere = function (n, b, couleur, taille) {
    const P = new Float32Array(n * 3), S = new Float32Array(n), g = new T3.BufferGeometry(); let s = 1234; const h = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { P[i * 3] = b[0] + h() * (b[3] - b[0]); P[i * 3 + 1] = b[1] + h() * (b[4] - b[1]); P[i * 3 + 2] = b[2] + h() * (b[5] - b[2]); S[i] = h(); }
    g.setAttribute('position', new T3.BufferAttribute(P, 3)); g.setAttribute('aS', new T3.BufferAttribute(S, 1)); const u = { uT: { value: 0 }, uC: { value: new T3.Color(couleur || 0xffd890) }, uP: { value: taille || 60 }, uVent: { value: 0 } };
    const p = new T3.Points(g, new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, vertexShader: 'attribute float aS;uniform float uT,uP,uVent;varying float vA;void main(){vec3 p=position;float a=aS*6.283;p+=vec3(sin(uT*(.21+aS*.2)+a)*.35+uVent*sin(uT*.9+a),sin(uT*(.3+aS*.17)+a*2.)*.28,cos(uT*.2+a*3.)*.25);vA=pow(.5+.5*sin(uT*(.7+aS*1.6)+a*7.),3.);vec4 q=modelViewMatrix*vec4(p,1.);gl_PointSize=min(40.,uP*(.4+aS*aS)/max(-q.z,.5));gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 uC;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.5)*vA;gl_FragColor=vec4(uC*a,a);\n#include <colorspace_fragment>\n}' }));
    p.frustumCulled = false; p.renderOrder = 40; return { points: p, u, maj(dt, vent) { u.uT.value = (u.uT.value + dt) % 4000; u.uVent.value += ((vent || 0) - u.uVent.value) * Math.min(1, dt * 2); } };
  };
  /** cadre la caméra : tient la boîte [x0,y0,x1,y1] (plan z = 0) dans l'écran moins les marges en pixels CSS {haut, bas, gauche, droite} ; o : { incline: rad, ancreX: 0 gauche .. 1 droite } */
  A.cadrer = function (camera, taille, b, marges, o) {
    o = Object.assign({ incline: 0, ancreX: .5 }, o); const l = taille.l, h = taille.h, M = Object.assign({ haut: 66, bas: 14, gauche: 16, droite: 88 }, marges), lu = l - M.gauche - M.droite, hu = h - M.haut - M.bas, e = Math.min(lu / (b[2] - b[0]), hu / (b[3] - b[1]));   // pixels par unité
    const H = h / e, d = H / 2 / Math.tan((camera.fov * Math.PI) / 360), jeu = lu / e - (b[2] - b[0]), cx = b[0] - jeu * o.ancreX - M.gauche / e + l / e / 2, cy = b[1] - (hu / e - (b[3] - b[1])) * .35 - M.bas / e + H / 2;
    camera.position.set(cx, cy + Math.sin(o.incline) * d, Math.cos(o.incline) * d); camera.lookAt(cx, cy, 0); camera.near = Math.max(.1, d - 8); camera.far = d + 14; camera.updateProjectionMatrix(); return { px: e, d, cx, cy, gauche: cx - l / e / 2, droite: cx + l / e / 2, bas: cy - H / 2, haut: cy + H / 2 };
  };
})();
