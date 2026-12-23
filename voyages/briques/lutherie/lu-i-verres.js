/* La Lutherie impossible · Les Verres mouillés.
   Sept verres sur un même socle, reliés par des tuyaux : on frotte leur bord, on penche pour faire passer l'eau de l'un à l'autre, et la note change avec le niveau.
   Entrées → événements JSON → jouer(evt) → état (volumes, teintes, vibration, ballottement) → son et dessin. L'eau est comptée : ce qui quitte un verre arrive dans l'autre. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = LU.atelier, PI = Math.PI;
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000, lis = (a, b, x) => { const t = born((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const N = 7, NT = 48, ANG = 40, ANN = 9, PREMIER = 5;
  const RAY = [.56, .53, .50, .47, .44, .41, .38], BORD = [2.74, 3.14, 3.46, 3.64, 3.42, 3.06, 2.62], NIV = [.70, .60, .72, .56, .68, .58, .66];
  // ce que chaque eau absorbe (rouge, vert, bleu) : du lagon au couchant ; voisines, elles se mêlent sans se salir
  const TEINTES = [[2.6, .42, .55], [2.9, .95, .28], [2.2, 1.75, .25], [1.15, 2.1, .38], [.34, 2.2, .85], [.16, 1.45, 1.75], [.12, .72, 2.5]];
  /* la coupe : rayon intérieur (0..1) selon la hauteur (0..1) */
  const PRO = [[0, .06], [.03, .34], [.10, .56], [.22, .755], [.38, .885], [.56, .955], [.78, .99], [1, 1]];
  const TAB = new Float32Array(NT + 1), VOL = new Float32Array(NT + 1);
  { const pente = PRO.map((p, i) => { const a = PRO[Math.max(0, i - 1)], b = PRO[Math.min(PRO.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); for (let k = 0; k <= NT; k++) { const h = k / NT; let i = 0; while (i < PRO.length - 2 && h > PRO[i + 1][0]) i++; const [x0, y0] = PRO[i], [x1, y1] = PRO[i + 1], d = x1 - x0, t = (h - x0) / d, t2 = t * t, t3 = t2 * t; TAB[k] = (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * d * Math.min(pente[i], 6) + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * d * Math.min(pente[i + 1], 6); if (k) TAB[k] = Math.max(TAB[k], TAB[k - 1]); } for (let k = 1; k <= NT; k++) VOL[k] = VOL[k - 1] + PI * (TAB[k] * TAB[k] + TAB[k - 1] * TAB[k - 1]) / 2 / NT; }
  const lire = (T, h) => { const x = born(h, 0, 1) * NT, i = Math.min(NT - 1, x | 0); return mel(T[i], T[i + 1], x - i); };
  const niveauDe = (v) => { if (v <= 0) return 0; if (v >= VOL[NT]) return 1; let a = 0, b = NT; while (b - a > 1) { const m = (a + b) >> 1; VOL[m] < v ? (a = m) : (b = m); } return (a + (v - VOL[a]) / (VOL[b] - VOL[a])) / NT; };

  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, M = A.matieres, F = A.formes;
    const lum = A.lumieres(ctx, 'grotte', { ombre: 4.4, cible: [0, 1.4, 0] }); lum.cle.shadow.autoUpdate = false; lum.cle.shadow.needsUpdate = true;
    const decor = A.decor(ctx, 'grotte', { zoom: 1.02, x: .5, y: .5, flou: 1.3, lumiere: .8 }), brume = A.poussiere(26, [-4.5, .2, -2, 4.5, 4.5, 1.5], 0xbff4ff, 60); sc.add(brume.points);
    const pivot = new T3.Group(), O = new T3.Group(); pivot.position.y = .16; O.position.y = -.16; pivot.add(O); sc.add(pivot);
    const laiton = M.laiton({ patine: .3 }), ombrer = (m, r) => { m.castShadow = true; m.receiveShadow = r !== false; return m; };

    /* ================================================================ le socle de noyer, ses nacres, ses pieds */
    const profil = F.contour([[-2.72, .22], [-2.66, .40], [-2.44, .56], [-2.0, .74], [-1.55, .78], [-1.15, .66], [-.80, .50], [-.45, .44], [0, .43], [.45, .44], [.80, .50], [1.15, .66], [1.55, .78], [2.0, .74], [2.44, .56], [2.66, .40], [2.72, .22], [2.5, .205], [1.2, .20], [0, .18], [-1.2, .20], [-2.5, .205]]);
    const corps = F.extrusion(profil, { ep: 1.12, biseau: .055, pas: 4 });
    const panneau = F.contour([[-2.42, .29], [-2.36, .42], [-1.98, .62], [-1.55, .66], [-1.12, .54], [-.86, .40], [-.92, .30], [-1.4, .27], [-2.0, .27]]); const p2 = F.contour([[2.42, .29], [2.36, .42], [1.98, .62], [1.55, .66], [1.12, .54], [.86, .40], [.92, .30], [1.4, .27], [2.0, .27]]);
    const semelle = F.pose(F.pave(5.66, .12, 1.34, .045), [0, .19, 0]), socle = ombrer(new T3.Mesh(F.fusion([corps, semelle]), M.noyer({ fil: 'x', ech: .5, teinte: 0xd8b8a4, rugosite: .56 }))); O.add(socle);
    const creuxP = ombrer(new T3.Mesh(F.fusion([F.pose(F.extrusion(panneau, { ep: .03, biseau: .01 }), [0, 0, .562]), F.pose(F.extrusion(p2, { ep: .03, biseau: .01 }), [0, 0, .562])]), M.noyer({ fil: 'x', ech: .8, teinte: 0x8a6a58, rugosite: .5 })), true); O.add(creuxP);
    const feuilleG = (x, y, a, L) => { const g = new T3.SphereGeometry(1, 16, 8, 0, 2 * PI, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), h = p.getY(i); const q = (u + 1) / 2, w = Math.pow(Math.max(0, Math.sin(PI * Math.pow(q, .8))), .9); p.setXYZ(i, q * L, v * w * L * .27 / Math.max(.25, Math.sqrt(Math.max(1e-4, 1 - u * u))) * Math.sqrt(Math.max(0, 1 - u * u)) + Math.sin(q * PI) * L * .05, h * .022); } g.index.array.reverse(); g.computeVertexNormals(); return F.pose(g, [x, y, .578], [0, 0, a]); };
    const LN = [], TG = []; for (const s of [-1, 1]) { const C = [[-1.02, .37], [-1.25, .40], [-1.5, .47], [-1.78, .48], [-2.05, .42], [-2.26, .36]].map((p) => [p[0] * -s, p[1], .583]); TG.push(F.tube(C, (t) => .012 * (1 - .4 * t), { seg: 40, tour: 6 }), F.pose(new T3.SphereGeometry(.026, 12, 8), C[0])); [[0.10, .8, .20], [.24, -.7, .24], [.40, .75, .27], [.55, -.72, .27], [.70, .7, .26], [.84, -.7, .22], [.98, .1, .22]].forEach(([t, d, L]) => { const i = t * 5, k = Math.min(4, i | 0), f = i - k, x = mel(C[k][0], C[k + 1][0], f), y = mel(C[k][1], C[k + 1][1], f), a = Math.atan2(C[k + 1][1] - C[k][1], C[k + 1][0] - C[k][0]); LN.push(feuilleG(x, y, a + d * .9, L * .9)); }); }
    const nac = new T3.Mesh(F.fusion(LN), M.nacre({ iris: .55, ech: 2 })); nac.material.side = T3.DoubleSide; O.add(nac); O.add(new T3.Mesh(F.fusion(TG), M.or({ patine: .1 })));
    const pieds = []; for (const x of [-2.45, 2.45]) for (const z of [-.45, .45]) pieds.push(F.pose(F.piece('pied', .20), [x, .005, z])); O.add(ombrer(new T3.Mesh(F.fusion(pieds), laiton)));

    /* ================================================================ les verres */
    const xs = []; { let x = -3.92; RAY.forEach((r, i) => { x += r; xs.push(x); x += r + .205; }); }
    const eps = .02, uSoleil = [.45, .72, .50];
    const V = RAY.map((R, i) => {
      const H = R * 2.12, y0 = BORD[i] - H, g = new T3.Group(); g.position.set(xs[i], y0, 0); O.add(g);
      const uOnde = { value: new T3.Vector4(0, 0, 0, H) }, ext = [], int = [], pts = []; for (let k = 0; k <= 26; k++) { const h = k / 26; int.push([lire(TAB, h) * R, h * H]); }
      ext.push([.055, -.05]); for (let k = 1; k <= 26; k++) { const h = k / 26; ext.push([lire(TAB, h) * R + eps + .012 * (1 - h), h * H - .035 * (1 - h) * (1 - h)]); }
      for (const p of ext) pts.push(p); for (let a = 1; a < 6; a++) { const t = a / 6 * PI; pts.push([R + eps / 2 + Math.cos(t) * eps / 2, H + Math.sin(t) * eps * .6]); }
      const coupe = A.creux(F.tour(pts, { seg: 64, doux: true }), decor, 'grotte', { taille: [Math.round(9 + R * 12), H * .04, H * .50], soleil: uSoleil, uniformes: { uOnde } }, 20 + i); g.add(coupe);
      // le pied : un balustre de verre plein, une bague de laiton
      const pied = new T3.Mesh(F.tour([[.052, -.40], [.052, -.34], [.060, -.30], [.092, -.245], [.098, -.205], [.075, -.16], [.050, -.125], [.055, -.095], [.082, -.065], [.105, -.035], [.115, -.012], [.09, .0]], { lisse: 40, seg: 28 }), A.verre(decor, 'grotte', { plein: true, soleil: uSoleil })); pied.renderOrder = 18; g.add(pied);
      const bag = ombrer(new T3.Mesh(F.fusion([F.pose(F.piece('bague', .092), [0, -.43, 0], null, [1, 1.5, 1]), F.tour([[.05, -.37], [.088, -.37], [.088, -.49], [.05, -.49]], { seg: 28 })]), laiton)); g.add(bag);
      return { i, R, H, y0, g, uOnde, coupe, vol: 0, niv: 0, volV: 0, abs: new T3.Vector3(...TEINTES[i]), en: 0, frot: 0, ang: 0, sens: 0, phase: i, gx: 0, gz: 0, vx: 0, vz: 0, haut: 0, frotteurs: new Map(), jet: 0, son: null, son2: null, sale: true, fVide: 440, f: 440, force: 0, onde: new T3.Vector4(0, 0, 9, 0) };
    });
    const depart = NIV.map((n) => lire(VOL, n)); V.forEach((v, i) => { v.vol = depart[i]; });

    /* ---- l'eau dans les verres : la paroi mouillée (coupée au niveau) et la surface */
    const eauVS = 'varying vec3 vO,vP,vN,vNv;varying vec4 vC;varying float vR;attribute float aR;void main(){vO=position;vR=aR;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vNv=normalMatrix*normal;gl_Position=vC=projectionMatrix*viewMatrix*w;}';
    const eauFS = 'varying vec3 vO,vP,vN,vNv;varying vec4 vC;varying float vR;uniform sampler2D uFond;uniform vec4 uCadre,uPlan,uVib,uOndeG;uniform vec3 uAbs,uTaille;uniform float uT;' + A.glsl.ciel + `
      vec3 fond(vec2 s,float l){return textureLod(uFond,clamp(s,.002,.998)*uCadre.xy+uCadre.zw,l).rgb;}
      float hauteur(vec2 p){float r=length(p)/uTaille.x;float th=atan(p.y,p.x);float a=uVib.x;float m=cos(2.*(th-uVib.y));float b=smoothstep(.15,1.,r);float h=a*m*b*b*cos(uVib.z)*.9;h+=a*b*b*abs(m)*sin(r*27.-uVib.z*2.)*.42+a*b*b*b*sin(th*16.+uVib.z)*cos(r*36.)*.22*abs(m);
        h+=.0016*sin(p.x*13.+uT*1.3)*sin(p.y*11.-uT*1.1);float d=length(p-uOndeG.xy);h+=uOndeG.w*exp(-uOndeG.z*2.2)*sin(d*44.-uOndeG.z*15.)*exp(-pow((d-uOndeG.z*.42)*5.,2.))*.03;return h;}`;
    const eauPlus = { uFond: decor.u.uFond, uCadre: decor.u.uCadre, uCiel: { value: A.ciel('grotte') } };
    for (const v of V) {
      const u = (v.u = Object.assign({ uPlan: { value: new T3.Vector4(0, 1, 0, 0) }, uVib: { value: new T3.Vector4() }, uOndeG: { value: v.onde }, uAbs: { value: v.abs }, uTaille: { value: new T3.Vector3(v.R, v.H, 1 / v.R) }, uT: { value: 0 } }, eauPlus));
      const p = []; for (let k = 0; k <= 30; k++) { const h = Math.pow(k / 30, 1.5); p.push([lire(TAB, h) * v.R - .003 * Math.min(1, k), h * v.H + .002]); } const gP = F.tour([[0, .002], ...p], { seg: 56, doux: true }); gP.setAttribute('aR', new T3.BufferAttribute(new Float32Array(gP.attributes.position.count), 1));
      const paroi = new T3.Mesh(gP, new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, side: T3.FrontSide, vertexShader: eauVS, fragmentShader: eauFS + `void main(){float dh=uPlan.w+uPlan.x*vO.x+uPlan.z*vO.z-vO.y;dh+=hauteur(vO.xz)*.8;if(dh<-.008)discard;vec3 Nn=normalize(vN),W=normalize(cameraPosition-vP),Nv=normalize(vNv);float nv=clamp(dot(Nn,W),0.,1.);vec2 s=vC.xy/vC.w*.5+.5;
        float r=length(vO.xz);float path=(.25+1.9*nv)*max(r,.12);vec2 dv=-Nv.xy*vec2(.13,.10)*(.6+.8*(1.-nv));vec3 b=fond(s+dv,2.2)*1.3+fond(s+dv*1.8,4.)*.5+vec3(.16,.17,.18);path=.45+.75*path;vec3 T=exp(-uAbs*path*1.35);vec3 lueur=exp(-uAbs*1.25);vec3 c=b*T;c+=lueur*(.05+.10*smoothstep(.0,.9,vO.y/uTaille.y));
        float fnd=1.-smoothstep(0.,.42,vO.y/uTaille.y);c+=lueur*fnd*(.10+.75*pow(max(0.,sin(atan(vO.z,vO.x)*3.+vO.y*14.+uT*.5)*.5+.5),6.));   /* la lumière se rassemble au fond */
        c+=exp(-uAbs*.7)*smoothstep(.020,-.004,dh)*.36;c+=lueur*pow(1.-nv,3.)*.25;c*=1.+uVib.x*6.*(.5+.5*sin(vO.y*70.-uVib.z*2.));gl_FragColor=vec4(min(c,vec3(5.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); paroi.renderOrder = 21 + v.i; v.g.add(paroi); v.paroi = paroi;
      // la surface : un disque dont le bord suit la coupe, recalculé à chaque image
      const gS = new T3.BufferGeometry(), nv = (ANN + 1) * (ANG + 1), P = new Float32Array(nv * 3), NN = new Float32Array(nv * 3), aR = new Float32Array(nv), I = []; for (let a = 0; a <= ANN; a++) for (let b = 0; b <= ANG; b++) { const k = a * (ANG + 1) + b; aR[k] = a / ANN; NN[k * 3 + 1] = 1; if (a < ANN && b < ANG) I.push(k, k + 1, k + ANG + 1, k + 1, k + ANG + 2, k + ANG + 1); }
      gS.setAttribute('position', (v.aP = new T3.BufferAttribute(P, 3).setUsage(T3.DynamicDrawUsage))); gS.setAttribute('normal', new T3.BufferAttribute(NN, 3)); gS.setAttribute('aR', new T3.BufferAttribute(aR, 1)); gS.setIndex(I);
      const surf = new T3.Mesh(gS, new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, side: T3.DoubleSide, vertexShader: eauVS, fragmentShader: eauFS + `void main(){vec2 p=vO.xz;float e=.006;float h0=hauteur(p),hx=hauteur(p+vec2(e,0.)),hz=hauteur(p+vec2(0.,e));vec3 Nn=normalize(vec3(-uPlan.x-(hx-h0)/e*.55,1.,-uPlan.z-(hz-h0)/e*.55));vec3 W=normalize(cameraPosition-vP);float nv=clamp(dot(Nn,W),0.,1.);float Fr=.02+.98*pow(1.-nv,5.);vec2 s=vC.xy/vC.w*.5+.5;
        vec3 Rf=reflect(-W,Nn);vec3 lueur=exp(-uAbs*.95),T=exp(-uAbs*(.75+.75*(1.-vR*vR)));vec3 c=(fond(s-Nn.xz*vec2(.12,-.10)+vec2(0.,-.05),2.5)*.9+vec3(.17))*T;
        float cau=clamp((h0-hauteur(p+Nn.xz*.05))*60.+.5,0.,1.5);c+=lueur*pow(cau,3.)*.26;vec3 rc=min(ciel(Rf),vec3(2.4));c+=rc*Fr*mix(vec3(.62),lueur,.35);vec3 H=normalize(W+normalize(vec3(.45,.72,.50)));c+=pow(max(dot(Nn,H),0.),260.)*7.;c+=exp(-uAbs*.6)*smoothstep(.93,1.,vR)*.30;   /* le ménisque accroche la lumière */
        gl_FragColor=vec4(min(c,vec3(6.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); surf.renderOrder = 22 + v.i; surf.frustumCulled = false; v.g.add(surf); v.surf = surf;
    }

    /* ---- le bord mouillé : un anneau qui garde la trace du doigt */
    const MB = 48, trace = new Uint8Array(MB * N * 4), tTrace = new T3.DataTexture(trace, MB, N, T3.RGBAFormat); tTrace.wrapS = T3.RepeatWrapping; tTrace.magFilter = T3.LinearFilter; tTrace.minFilter = T3.LinearFilter; const film = V.map(() => new Float32Array(MB)), chaud = V.map(() => new Float32Array(MB));
    V.forEach((v) => { const m = new T3.Mesh(new T3.TorusGeometry(v.R + eps / 2, .021, 10, 96), new T3.ShaderMaterial({ uniforms: { uTr: { value: tTrace }, uL: { value: (v.i + .5) / N }, uCiel: eauPlus.uCiel, uAbs: { value: v.abs }, uOnde: v.uOnde, uT: v.u.uT }, transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: 'varying vec3 vN,vP;varying float vA,vS;uniform vec4 uOnde;void main(){vA=atan(-position.y,position.x);vS=normal.z;vec3 p=position;float d=uOnde.x*cos(2.*(-atan(p.y,p.x)*-1.-uOnde.y))*cos(uOnde.z);p.xy*=1.+d;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vN,vP;varying float vA,vS;uniform sampler2D uTr;uniform float uL,uT;uniform vec3 uAbs;' + A.glsl.ciel + `void main(){vec4 t=texture2D(uTr,vec2(vA*.15915494,uL));vec3 n=normalize(vN),W=normalize(cameraPosition-vP);n=normalize(n+vec3(sin(vA*61.),sin(vA*47.+1.),sin(vA*53.))*.12*t.r);float nv=clamp(dot(n,W),0.,1.);float Fr=.05+.95*pow(1.-nv,4.);vec3 H=normalize(W+normalize(vec3(.45,.72,.50)));float sp=pow(max(dot(n,H),0.),mix(60.,220.,t.r));
        vec3 c=ciel(reflect(-W,n))*(Fr*(.55+1.3*t.r)+.10)+sp*(.9+5.*t.r)+exp(-uAbs*.4)*vec3(1.,1.,1.)*t.g*(1.3+.5*vS)*(.55+.45*sin(uT*31.+vA*8.));float a=clamp(.16+Fr*.5+t.r*.25+t.g*.5,0.,1.);gl_FragColor=vec4(min(c,vec3(6.)),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.rotation.x = -PI / 2; m.position.y = v.H + .004; m.renderOrder = 32 + v.i; v.g.add(m); });

    /* ================================================================ le réservoir et les tuyaux */
    const absDome = new T3.Vector3(2.4, .5, .5), uTuy = Object.assign({ uAbs: { value: absDome }, uT: { value: 0 }, uFlux: { value: 0 } }, eauPlus);
    const yD = .52, RD = .50, dome = new T3.Group(); dome.position.set(0, yD, .02); O.add(dome);
    const pd = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * PI / 2; pd.push([Math.cos(a) * RD, Math.sin(a) * RD * .86]); }
    dome.add(ombrer(new T3.Mesh(F.fusion([F.tour([[.40, -.10], [.64, -.10], [.66, -.07], [.66, -.03], [.62, -.005], [.62, .02], [.59, .045], [.55, .05], [.54, .075], [.50, .08], [.40, .08]], { seg: 64 }), F.pose(F.tour([[.10, .10], [.23, .10], [.25, .08], [.25, .03], [.22, .0], [.20, -.02], [.10, -.02]], { seg: 40 }), [0, RD * .86 - .02, 0])]), laiton)));
    const vDome = A.creux(F.tour(pd, { seg: 56, doux: true }), decor, 'grotte', { soleil: uSoleil }, 14); dome.add(vDome);
    const liquide = (g, ordre) => { const m = new T3.Mesh(g, new T3.ShaderMaterial({ uniforms: uTuy, transparent: true, depthWrite: true, vertexShader: 'varying vec3 vN,vP,vNv;varying vec4 vC;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vNv=normalMatrix*normal;gl_Position=vC=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vN,vP,vNv;varying vec4 vC;varying vec2 vU;uniform sampler2D uFond;uniform vec4 uCadre;uniform vec3 uAbs;uniform float uT,uFlux;' + A.glsl.bruit + A.glsl.ciel + `void main(){vec3 n=normalize(vN),W=normalize(cameraPosition-vP),Nv=normalize(vNv);float nv=clamp(dot(n,W),0.,1.);vec2 s=vC.xy/vC.w*.5+.5;vec3 b=textureLod(uFond,clamp(s-Nv.xy*.10,.002,.998)*uCadre.xy+uCadre.zw,2.).rgb*1.3;vec3 l=exp(-uAbs*.5);
        float bul=smoothstep(.80,.92,vn(vec2(vU.x*17.-uT*uFlux*7.,vU.y*7.)))*min(1.,abs(uFlux)*3.)+smoothstep(.86,.95,vn(vec2(vP.x*26.,vP.y*26.-uT*.5)))*.35;vec3 c=(b+.12)*exp(-uAbs*(.35+.65*nv))+l*(.03+.05*nv)+l*bul*.8+min(ciel(reflect(-W,n)),vec3(2.))*(.02+.4*pow(1.-nv,5.))+l*pow(1.-nv,3.)*.4;gl_FragColor=vec4(min(c,vec3(5.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.renderOrder = ordre; return m; };
    { const q = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * .80; q.push([Math.cos(a) * RD * .965, Math.sin(a) * RD * .83]); } q.push([.345, Math.sin(.80) * RD * .83 + .004], [0, Math.sin(.80) * RD * .83 + .004]); dome.add(liquide(F.tour(q, { seg: 48 }), 15)); const mD = dome.children[dome.children.length - 1].material; mD.uniforms = Object.assign({}, uTuy, { uAbs: { value: new T3.Vector3(3.3, .62, .72) } }); }
    const yB = [.92, 1.12, 1.30, 0, 1.30, 1.12, .92], xE = [-.50, -.22, -.09, .02, .13, .26, .50], tuyaux = [], liq = [], bagT = [];
    V.forEach((v, i) => {
      const x = xs[i], ys = v.y0 - .47, z = [-.02, -.16, .10, 0, .10, -.16, -.02][i], xe = xE[i], yb = yB[i], r = .16, P = [[x, ys, 0], [x, ys - .06, 0]]; const s = Math.sign(xe - x);
      if (i === 3) P.push([x, 1.56, 0], [x - .03, 1.46, 0], [x - .13, 1.38, 0], [xe + .12, 1.32, 0], [xe + .02, 1.24, 0], [xe, 1.10, 0], [xe, .92, 0]);
      else { P.push([x, yb + r * 1.7, z * .3], [x, yb + r, z * .6], [x + s * r * .30, yb + r * .30, z * .8], [x + s * r, yb, z], [x + s * (r + .15), yb, z]); if (i === 0 || i === 6) P.push([mel(x, xe, .5), yb, z], [xe - s * .28, yb - .0, z], [xe - s * .10, yb - .07, z], [xe + s * .02, yb - .20, z]); else P.push([mel(x, xe, .6), yb, z], [xe - s * r * 1.3, yb, z], [xe - s * r * .30, yb - r * .30, z * .8], [xe, yb - r, z * .5], [xe, .92, z * .3]); }
      tuyaux.push(F.tube(P, .066, { seg: 70, tour: 14, tension: .3 })); liq.push(F.tube(P, .044, { seg: 60, tour: 10, tension: .3 })); v.tube = P;
      if (i !== 3 && i !== 0 && i !== 6) bagT.push(F.pose(F.piece('bague', .083), [xe, .93, z * .3], null, [1, 1.1, 1])); if (i === 0 || i === 6) { bagT.push(F.pose(F.piece('bague', .09), [xe + s * .005, yb - .16, z], [0, 0, s * .5], [1, 1.1, 1])); const xc = -s * 1.62; bagT.push(F.pose(F.piece('bague', .092), [xc, yb, z], [0, 0, PI / 2], [1, 1.3, 1]), F.pose(F.tour([[0, 0], [.13, 0], [.135, .02], [.12, .045], [.06, .06], [.045, .09], [.045, .16], [.06, .19], [0, .19]], { seg: 28 }), [xc, .735, z])); }
    });
    O.add(liquide(F.fusion(liq), 16)); const gT = F.fusion(tuyaux), vT = new T3.Mesh(gT, A.verre(decor, 'grotte', { soleil: uSoleil })); vT.renderOrder = 17; O.add(vT); O.add(ombrer(new T3.Mesh(F.fusion(bagT), laiton)));

    /* ---- le rocher : ombre de contact, et la lumière colorée que chaque verre y pose */
    const sol = A.solOmbre(14, 8, .5); sol.position.y = .002; sc.add(sol); const om = A.ombreContact(3.7, 1.5, .8); sc.add(om); const om2 = A.ombreContact(3.05, .95, .85); om2.position.y = .006; sc.add(om2);
    const taches = V.map((v) => { const m = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ uniforms: { uC: { value: new T3.Color() }, uF: { value: .4 }, uT: v.u.uT, uG: { value: v.i * 3.7 } }, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform vec3 uC;uniform float uF,uT,uG;' + A.glsl.bruit + 'void main(){float r=length(v);vec2 p=v*2.6+uG;float t=uT*.35;float a=vn(p+vec2(t,-t*.7)),b=vn(p*1.7-vec2(t*.8,t)+a*1.4);float w=pow(1.-abs(2.*b-1.),7.)+.6*pow(1.-abs(2.*a-1.),9.);float d=smoothstep(1.,.1,r);float an=exp(-pow((r-.62)*7.,2.));gl_FragColor=vec4(uC*uF*d*(w*.9+an*.35+.14),1.);\n#include <colorspace_fragment>\n}' })); m.rotation.x = -PI / 2; m.scale.set(v.R * 1.75, v.R * 1.0, 1); m.position.set(xs[v.i] * .93 - .35, .012 + v.i * .0004, .98 + .10 * Math.sin(v.i * 2.3)); m.renderOrder = -880; sc.add(m); return m; });

    /* ---- gouttes et filet d'eau */
    const NG = 90, gou = new T3.InstancedMesh(new T3.SphereGeometry(1, 10, 8), A.verre(decor, 'grotte', { plein: true, soleil: uSoleil, teinte: 0xe8fbff, force: 1.9 }), NG), G = []; gou.frustumCulled = false; gou.renderOrder = 45; sc.add(gou); for (let i = 0; i < NG; i++) G.push({ v: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: .02, c: null }); let ng = 0; const mat4 = new T3.Matrix4();
    const goutte = (x, y, z, vx, vy, vz, r, c) => { const g = G[ng++ % NG]; g.v = 1; g.x = x; g.y = y; g.z = z; g.vx = vx; g.vy = vy; g.vz = vz; g.r = r; g.c = c || null; };
    const SF = 44, TF = 9, gF = new T3.BufferGeometry(), fP = new Float32Array((SF + 1) * TF * 3), fN = new Float32Array((SF + 1) * TF * 3), fI = []; for (let i = 0; i < SF; i++) for (let j = 0; j < TF - 1; j++) { const a = i * TF + j; fI.push(a, a + TF, a + 1, a + TF, a + TF + 1, a + 1); }
    gF.setAttribute('position', new T3.BufferAttribute(fP, 3).setUsage(T3.DynamicDrawUsage)); gF.setAttribute('normal', new T3.BufferAttribute(fN, 3).setUsage(T3.DynamicDrawUsage)); gF.setAttribute('uv', new T3.BufferAttribute(new Float32Array((SF + 1) * TF * 2).map((_, i) => (i & 1 ? ((i >> 1) % TF) / (TF - 1) : ((i >> 1) / TF | 0) / SF * 3)), 2)); gF.setIndex(fI);
    const filet = liquide(gF, 46); filet.material = filet.material.clone(); filet.material.uniforms = Object.assign({}, uTuy, { uAbs: { value: new T3.Vector3(1, 1, 1) }, uFlux: { value: 1.4 } }); filet.frustumCulled = false; filet.visible = false; sc.add(filet);

    const feux = V.map((v) => { const h = A.lueur(0xffffff, .5, 0); h.renderOrder = 40 + v.i; v.g.add(h); return h; });   // la perle de lumière qui suit le doigt

    /* ================================================================ état, gamme, son */
    const S = { t: 0, a: 0, aD: 0, vaD: 0, az: 0, pentes: new Map(), verses: new Map(), bases: new Map(), but: null, kBut: 2.6, accorde: 0, flux: 0, demo: null, vue: { px: 140 }, mouille: 1, indice: 0, joue: false, filets: [] };
    const gam = () => LU.gamme || ctx.gamme, degre = (n) => { const g = gam(); return g && g.degre ? g.degre(n) : 147 * Math.pow(2, n * 2.4 / 12); }, juste = (f) => { const g = gam(); return g && g.juste && !g.libre ? g.juste(f) : f; }, son = () => LU.son || ctx.son;
    const EAU = () => (son() && son().eau) || { frequence: (f, n) => f / Math.sqrt(1 + 2.2 * n * n * n * n) };
    const accorder = () => { V.forEach((v, i) => { v.fVide = degre(PREMIER + i) * Math.sqrt(1 + 2.2 * Math.pow(NIV[i], 4)); v.sale = true; }); }; accorder(); if (gam() && gam().surChangement) gam().surChangement(accorder);
    const voixDe = (v) => { if (!v.son && son()) { try { v.son = son().voix('verre', { f: v.f, taille: 1 - v.i / (N - 1), pan: (v.i / (N - 1) - .5) * .9, piece: .5 }); } catch (e) { v.son = null; } } return v.son; };
    let voixEau = null; const eauSon = () => { if (!voixEau && son()) { try { voixEau = son().voix('eau', {}); } catch (e) { voixEau = null; } } return voixEau; };
    const hautOf = (v) => v.y0 + v.H;
    /** la voix suit l'état du verre */
    function maj(v, quand) {
      const libre = EAU().frequence(v.fVide, v.niv), f = v.fixe && S.t < v.fixe.fin ? v.fixe.f : juste(libre); v.f = f; const s = v.son; if (!s) return; const o = { f, frotte: r3(v.cible), pression: r3(v.press == null ? .5 : v.press), angle: v.ang, eau: v.niv }; if (quand != null) o.quand = quand; s.regler(o); v.sale = false;
      if (v.jet > .25 && !v.son2) { try { v.son2 = son().voix('verre', { f: f * 2, taille: .2, gain: .55 }); } catch (e) { /* une voix de moins */ } } if (v.son2) v.son2.regler({ f: f * 2, frotte: v.jet > .25 ? born(v.jet * .8, 0, .8) : 0, angle: v.ang });
    }

    /* ================================================================ jouer : le seul chemin vers le son et l'image */
    const cliche = () => ({ v: V.map((v) => v.vol), a: V.map((v) => [v.abs.x, v.abs.y, v.abs.z]) }), ORIGINE = { v: depart, a: TEINTES };
    function jouer(e) {
      const ch = e.chaise || 0, v = V[e.v];
      // une boucle qui déplace l'eau la rend à la fin de son tour, sinon la phrase changerait à chaque passage
      if (ch && (e.type === 'pente' || e.type === 'verse') && !S.bases.has(ch)) S.bases.set(ch, cliche());
      switch (e.type) {
        case 'frotte': if (!v) return; if (e.fin) v.frotteurs.delete(ch + ':' + (e.d || 0)); else { if (!voixDe(v)) { /* muet : l'image suffit */ } v.frotteurs.set(ch + ':' + (e.d || 0), { f: born(e.f, 0, 1), a: e.a, p: e.p == null ? .5 : e.p, t: S.t, m: e.m == null ? 1 : e.m }); if (e.f > .02) v.angC = e.a; }
          doser(v); maj(v, e.quand); break;
        case 'tinte': { if (!v) return; const s = voixDe(v); maj(v); if (s) s.attaque(e.quand != null ? { force: e.f, quand: e.quand } : { force: e.f }); v.en = Math.max(v.en, .22 + e.f * .4); v.angC = e.a == null ? v.angC || 0 : e.a; v.ang = v.angC || 0; v.onde.set(Math.cos(v.ang) * v.R * .7, Math.sin(v.ang) * v.R * .7, 0, .5 + e.f); break; }
        case 'goutte': { if (!v) return; const s = eauSon(); if (s) s.attaque({ force: e.f || .4, quand: e.quand }); v.onde.set(e.x || 0, e.z || 0, 0, .9); for (let k = 0; k < 5; k++) { const a = k * 1.26 + S.t; goutte(xs[v.i] + (e.x || 0), v.y0 + v.niv * v.H + .02, e.z || 0, Math.cos(a) * .35, .9 + .4 * Math.sin(k * 7), Math.sin(a) * .3, .012 + .008 * (k % 3) / 2, v); } break; }
        case 'pente': if (e.fin) S.pentes.delete(ch + (e.o || '')); else S.pentes.set(ch + (e.o || ''), { x: born(e.x, -1, 1), y: born(e.y || 0, -1, 1), d: e.o === 'd' }); break;
        case 'verse': if (e.fin) S.verses.delete(ch + ':' + (e.d || 0)); else S.verses.set(ch + ':' + (e.d || 0), { de: e.de, vers: e.vers == null ? -1 : e.vers, x: e.x, y: e.y, t0: (S.verses.get(ch + ':' + (e.d || 0)) || { t0: S.t }).t0 }); break;
        case 'accorde': S.accorde = 1; S.but = ORIGINE; S.kBut = 2.6; break;
        case 'note': { const f = degre(e.degre); let m = null, md = 99; for (const w of V) { const occupe = (w.fixe && S.t < w.fixe.fin ? .6 : 0), d = Math.abs(Math.log2(f / juste(EAU().frequence(w.fVide, w.niv)))) + occupe; if (d < md) { md = d; m = w; } } const du = e.duree || .6, fo = born(e.force == null ? .5 : e.force, .05, 1); m.fixe = { f, fin: S.t + du + 1.2 }; const cl = ch + ':n' + e.degre; m.frotteurs.set(cl, { f: .35 + .6 * fo, a: m.ang, p: .5, t: S.t, m: 1, auto: 1, fin: S.t + du }); voixDe(m); doser(m); maj(m, e.quand); if (du < .35 && m.son) m.son.attaque({ force: fo * .6, quand: e.quand }); break; }
        case 'relacher': for (const w of V) { for (const k of [...w.frotteurs.keys()]) if (k.startsWith(ch + ':')) w.frotteurs.delete(k); if (!w.frotteurs.size) w.fixe = null; doser(w); maj(w); } for (const k of [...S.pentes.keys()]) if (k.startsWith(String(ch))) S.pentes.delete(k); for (const k of [...S.verses.keys()]) if (k.startsWith(ch + ':')) S.verses.delete(k); if (ch && S.bases.has(ch)) { S.but = S.bases.get(ch); S.kBut = 7; S.accorde = 1; S.bases.delete(ch); } break;
      }
    }
    function doser(v) { let f = 0, p = .5, m = 1; for (const q of v.frotteurs.values()) if (q.f > f) { f = q.f; p = q.p; m = q.m; } v.cible = f; v.press = p; v.mouil = m; v.sale = true; }
    /** verse q (volume) de i vers j ; la couleur voyage avec l'eau */
    function passer(i, j, q) { const a = V[i], b = V[j], ka = Math.pow(a.R, 3), kb = Math.pow(b.R, 3); q = Math.min(q, (a.vol - .004) * ka, (VOL[NT] * .945 - b.vol) * kb); if (q <= 0) return 0; a.vol -= q / ka; const nb = b.vol * kb + q, t = q / nb; b.abs.lerp(a.abs, t); b.vol = nb / kb; a.sale = b.sale = true; return q; }

    /* ================================================================ les doigts */
    const doigts = new Map(), ray = new T3.Vector3(), p3 = new T3.Vector3(), inv = new T3.Matrix4();
    const taille = () => (ctx.taille ? ctx.taille() : { l: innerWidth, h: innerHeight });
    const ecran = (x, y, z) => { const t = taille(); p3.set(x, y - .16, z).applyMatrix4(pivot.matrixWorld).project(cam); return { x: (p3.x * .5 + .5) * t.l, y: (.5 - p3.y * .5) * t.h }; };
    /** où le doigt touche le plan y = h du socle, en coordonnées du socle */
    function surPlan(x, y, h) { const t = taille(); ray.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam); inv.copy(pivot.matrixWorld).invert(); const o = p3.copy(cam.position).applyMatrix4(inv); const d = ray.applyMatrix4(inv).sub(o), k = (h - .16 - o.y) / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k }; }
    /** le bord le plus proche : { v, a (angle), d (écart en pixels) } */
    function bordProche(x, y, max) { let m = null; for (const v of V) { const p = surPlan(x, y, hautOf(v)), dx = p.x - xs[v.i], a = Math.atan2(p.z, dx), q = ecran(xs[v.i] + Math.cos(a) * v.R, hautOf(v), Math.sin(a) * v.R), d = Math.hypot(q.x - x, q.y - y), c = ecran(xs[v.i], hautOf(v), 0), dedans = Math.hypot(p.z, dx) < v.R, e = dedans ? Math.min(d, max * .8) : d; if (e < max && (!m || e < m.d)) m = { v, a, d: e, cx: c.x }; } return m; }
    const verreSous = (x, y, large) => { for (const v of V) { const h = ecran(xs[v.i], hautOf(v), 0), b = ecran(xs[v.i], v.y0 - .1, 0), r = v.R * S.vue.px * (large || 1.02); if (Math.abs(x - h.x) < r && y > h.y - r * .35 && y < b.y + 8) return v; } return null; };
    const emettre = (e) => { if (S.demo && !e.demo) arreterDemo(); if (ctx.noter) ctx.noter(e); jouer(e); };
    const vibre = (n) => { try { if (navigator.vibrate && ctx.enMain && ctx.enMain()) navigator.vibrate(n); } catch (e) { /* sans vibreur */ } };
    const tol = () => Math.max(24, .20 * S.vue.px);
    function doigt(type, id, x, y, t) {
      if (type === 'bas') {
        if (S.demo) arreterDemo(); S.joue = true; const d = { id, x, y, x0: x, y0: y, t, t0: t, v: 0, mode: null, bouge: 0, mou: 1, k: id % 10 }; doigts.set(id, d); const b = bordProche(x, y, tol()), v = verreSous(x, y);
        if (b) { d.mode = 'bord'; d.g = b.v; d.a = b.a; for (const q of b.v.frotteurs.values()) q.t = S.t; }
        else if (v) { d.mode = 'coupe'; d.g = v; }
        else { const e = ecran(0, .3, .5), l = 2.9 * S.vue.px; if (y > e.y - .75 * S.vue.px && Math.abs(x - e.x) < l + 20) { d.mode = 'socle'; emettre({ type: 'pente', o: 'd', x: 0, y: 0 }); } else d.mode = 'vide'; }
        return;
      }
      const d = doigts.get(id); if (!d) return; const dt = Math.max(1, t - d.t) / 1000;
      if (type === 'bouge') {
        const dx = x - d.x, dy = y - d.y, L = Math.hypot(dx, dy); d.bouge = Math.max(d.bouge, Math.hypot(x - d.x0, y - d.y0)); d.v = mel(d.v, L / dt / S.vue.px, .4);
        if (d.mode === 'bord' || d.mode === 'vide') {
          const b = bordProche(x, y, tol() * (d.mode === 'bord' ? 1.35 : 1));
          if (!b) { if (d.g && d.frotte) { emettre({ type: 'frotte', v: d.g.i, d: d.k, fin: 1 }); d.frotte = false; } d.g = null; d.mode = 'vide'; }
          else { if (d.g !== b.v) { if (d.g && d.frotte) emettre({ type: 'frotte', v: d.g.i, d: d.k, fin: 1 }); d.g = b.v; d.frotte = false; d.tv = 0; } d.mode = 'bord'; d.a = b.a;
            if (d.bouge > 5) { const f = born(1 - Math.exp(-d.v / 1.7), 0, 1); d.tm = S.t; d.mou = Math.max(.25, d.mou - L / S.vue.px * .006); if (!d.tv || t - d.tv > 12) { d.tv = t; d.frotte = true; emettre({ type: 'frotte', v: b.v.i, d: d.k, a: r3(b.a), f: r3(f * .92 + (d.v > 7 ? .08 : 0)), p: r3(.42 + .3 * (1 - b.d / tol())), m: r3(d.mou) }); } if (d.mou < .3 && !S.dit && ctx.annoncer) { S.dit = 1; ctx.annoncer('Ton doigt sèche. Trempe-le dans l’eau, il chantera mieux.'); } } }
        } else if (d.mode === 'coupe') { if (d.bouge > 16) { d.mode = 'verse'; d.hors = false; } }
        else if (d.mode === 'socle') { if (!d.tv || t - d.tv > 12) { d.tv = t; emettre({ type: 'pente', o: 'd', x: r3(born((x - d.x0) / (2.6 * S.vue.px), -1, 1)), y: r3(born((d.y0 - y) / (3 * S.vue.px), -.6, .6)) }); } }
        if (d.mode === 'verse' && (!d.tv || t - d.tv > 12)) { d.tv = t; const v = verreSous(x, y, 1.15), h = ecran(xs[d.g.i], hautOf(d.g), 0); if (v !== d.g || y < h.y - 20) d.hors = true; const p = surZ(x, y); emettre({ type: 'verse', d: d.k, de: d.g.i, vers: v && v !== d.g ? v.i : -1, x: r3(p.x), y: r3(p.y) }); }
        d.x = x; d.y = y; d.t = t; return;
      }
      doigts.delete(id); const bref = t - d.t0 < 280 && d.bouge < 12;
      if (d.frotte && d.g) emettre({ type: 'frotte', v: d.g.i, d: d.k, fin: 1 });
      if (type === 'annule') { /* rien d'autre à dire */ }
      else if (d.mode === 'bord' && bref && d.g) { emettre({ type: 'tinte', v: d.g.i, a: r3(d.a), f: .45 }); vibre(6); }
      else if (d.mode === 'coupe' && bref) { const v = d.g, p = surPlan(d.x, d.y, v.y0 + v.niv * v.H), dx = p.x - xs[v.i], r = Math.hypot(dx, p.z); if (r < v.R * .92 && v.niv > .05) { S.mouille = 1; for (const q of doigts.values()) q.mou = 1; emettre({ type: 'goutte', v: v.i, x: r3(dx), z: r3(p.z), f: .45 }); } else emettre({ type: 'tinte', v: v.i, a: r3(Math.atan2(1, dx / v.R)), f: .55 }); vibre(6); }
      if (d.mode === 'verse') emettre({ type: 'verse', d: d.k, fin: 1 }); if (d.mode === 'socle') emettre({ type: 'pente', o: 'd', fin: 1 });
    }
    const surZ = (x, y) => { const t = taille(); ray.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam).sub(cam.position); const k = (.25 - cam.position.z) / ray.z; return { x: cam.position.x + ray.x * k, y: cam.position.y + ray.y * k }; };

    /* ================================================================ capteurs */
    const cap = { on: false, t: 0, x: 0, y: 0, s: 0 };
    function capteurs(dt) {
      const K = LU.capteurs || ctx.capteurs; if (!K || !ctx.enMain || !ctx.enMain()) { if (cap.on) { cap.on = false; emettre({ type: 'pente', o: 'c', fin: 1 }); } if (cap.s) { cap.s = 0; emettre({ type: 'frotte', v: 3, d: 's', fin: 1 }); } return; }
      const p = K.pente || { x: 0, y: 0 }; cap.t += dt; if (cap.t > .04) { const a = Math.abs(p.x - cap.x) + Math.abs(p.y - cap.y); if (a > .004) { cap.t = 0; cap.x = p.x; cap.y = p.y; cap.on = true; emettre({ type: 'pente', o: 'c', x: r3(p.x), y: r3(p.y) }); } }
      // souffler sur les verres : ils murmurent ensemble
      const f = K.souffle || 0; if (f > .06 || cap.s > .03) { cap.s = mel(cap.s, f, 1 - Math.exp(-dt * 10)); cap.ts = (cap.ts || 0) + dt; if (cap.ts > .05) { cap.ts = 0; for (const v of V) if (v.i % 2 === 0) emettre(cap.s > .04 ? { type: 'frotte', v: v.i, d: 's', a: r3(S.t * .8 + v.i), f: r3(cap.s * .4), p: .3 } : { type: 'frotte', v: v.i, d: 's', fin: 1 }); if (cap.s <= .04) cap.s = 0; } }
    }

    /* ================================================================ la démonstration */
    function partition() {
      const L = [], q = .62, tenir = (t, v, d, f, sens) => { const n = Math.ceil(d * q / .045); for (let i = 0; i <= n; i++) { const k = i / n, e = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4 + .15); L.push([t * q + k * d * q, i === n ? { type: 'frotte', v, d: 'm' + v, fin: 1 } : { type: 'frotte', v, d: 'm' + v, a: r3((sens || 1) * (k * d * q * 5.2) + v), f: r3(f * e), p: .5 }]); } };
      [[0, 2, 2.2, .6], [2, 3, 1.2, .55], [3, 5, 2.4, .66], [5, 4, 1.2, .5], [6, 2, 2.6, .6], [8, 0, 3.4, .6], [8.2, 3, 1.4, .45], [9.5, 4, 1.2, .5], [10.5, 5, 1.2, .55], [11.5, 6, 2.6, .7], [13.6, 5, 1.2, .5], [14.6, 3, 3, .6], [14.7, 0, 3.2, .5]].forEach((a) => tenir(a[0], a[1], a[2], a[3], a[1] % 2 ? -1 : 1));
      [[17.8, 5], [18.2, 6], [18.6, 3], [19.2, 5]].forEach((a, i) => L.push([a[0] * q, { type: 'tinte', v: a[1], a: i, f: .34 }]));
      tenir(20, 1, 6.5, .62); tenir(20.2, 3, 6.4, .5, -1); for (let i = 0; i <= 60; i++) { const k = i / 60; L.push([(21.5 + k * 9) * q, i === 60 ? { type: 'pente', o: 'm', fin: 1 } : { type: 'pente', o: 'm', d: 1, x: r3(.62 * Math.sin(k * PI) * Math.sin(k * 2 * PI + .0)), y: 0 }]); }
      tenir(27, 2, 4, .6); tenir(28.2, 5, 4, .55, -1); tenir(33, 0, 5, .6); tenir(33.6, 2, 5, .5, -1); tenir(34.4, 4, 5, .5); tenir(35.2, 6, 4.6, .6, -1); L.push([41 * q, { type: 'accorde' }]); [[43, 0], [43.3, 2], [43.6, 4], [44, 6]].forEach((a) => L.push([a[0] * q, { type: 'tinte', v: a[1], a: 1, f: .4 }]));
      return L.sort((a, b) => a[0] - b[0]);
    }
    const horloge = () => { const s = son(), t = s && s.maintenant ? s.maintenant() : 0; return t > 0 ? t : performance.now() / 1000; };
    function demo() { if (S.demo) { arreterDemo(); return false; } S.demo = { L: partition(), i: 0, t0: horloge() + .15 }; return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; jouer({ type: 'relacher', chaise: 0 }); }
    function avancerDemo() { const D = S.demo; if (!D) return; const h = horloge(), reel = son() && son().maintenant && son().maintenant() > 0; while (D.i < D.L.length && D.L[D.i][0] + D.t0 < h + .05) { const [t, e] = D.L[D.i++], x = Object.assign({ demo: 1 }, e); if (reel && e.type !== 'pente') x.quand = Math.max(h, D.t0 + t); jouer(x); } if (D.i >= D.L.length) S.demo = null; }

    /* ================================================================ physique, à pas fixe */
    const PAS = 1 / 120; let reste = 0;
    function physique(h) {
      let px = 0, py = 0, dx = 0; for (const q of S.pentes.values()) { px += q.x; py += q.y; if (q.d) dx += q.x; } if (S.demo) for (const [k, q] of S.pentes) if (k === '0m') dx += q.x;
      px = born(px, -1, 1); py = born(py, -1, 1); S.vaD += ((dx * .24 - S.aD) * 90 - S.vaD * 13) * h; S.aD += S.vaD * h; S.a = mel(S.a, px, 1 - Math.exp(-h * 9)); S.az = mel(S.az, py, 1 - Math.exp(-h * 9));
      const gx = S.a * .46, gz = S.az * .26;
      // les vannes ne s'ouvrent que si l'on penche franchement
      const pousse = Math.abs(S.a) > .13 ? (S.a - Math.sign(S.a) * .13) * .105 : 0; let flux = 0; if (pousse) { const s = pousse > 0 ? 1 : -1; for (let k = 0; k < N - 1; k++) { const i = s > 0 ? N - 2 - k : k + 1, j = i + s; flux += passer(i, j, Math.abs(pousse) * h * (.55 + .45 * V[i].niv)) * s; } }
      if (S.accorde) { S.accorde += h; let d = 0; V.forEach((v, i) => { const e = S.but.v[i] - v.vol; v.vol += e * (1 - Math.exp(-h * S.kBut)); d = Math.max(d, Math.abs(e)); const c = S.but.a[i], k = 1 - Math.exp(-h * S.kBut); v.abs.x += (c[0] - v.abs.x) * k; v.abs.y += (c[1] - v.abs.y) * k; v.abs.z += (c[2] - v.abs.z) * k; v.sale = true; }); flux += .0009; if (d < .004 || S.accorde > 5) { V.forEach((v, i) => { v.vol = S.but.v[i]; v.abs.set(...S.but.a[i]); }); S.accorde = 0; } }
      for (const q of S.verses.values()) { q.debit = mel(q.debit || 0, q.vers >= 0 ? 1 : 0, 1 - Math.exp(-h * 7)); if (q.vers >= 0 && S.t - q.t0 > .12) { q.passe = passer(q.de, q.vers, .052 * h * q.debit); if (q.passe > 0) { V[q.vers].agite = Math.min(1, (V[q.vers].agite || 0) + h * 3); V[q.de].agite = Math.min(1, (V[q.de].agite || 0) + h); } } }
      S.flux = mel(S.flux, flux / h * 14, 1 - Math.exp(-h * 5)); S.xFlux = (S.xFlux || 0) + S.flux * h;
      for (const v of V) {
        v.niv = niveauDe(v.vol); const w2 = 95 / v.R * .55, am = 3.2; const kx = (gx - v.gx) * w2 - v.vx * am, kz = (gz - v.gz) * w2 - v.vz * am; v.vx += kx * h; v.vz += kz * h; v.gx += v.vx * h; v.gz += v.vz * h;
        for (const [k, q] of v.frotteurs) { if (q.auto) { q.a += h * 5.4; v.angC = q.a; if (S.t > q.fin) { v.frotteurs.delete(k); doser(v); maj(v); } } }
        const c = v.cible || 0; v.en += (c - v.en) * (1 - Math.exp(-h * (c > v.en ? 3.4 : 1.15))); v.jet = born(v.jet + ((c > .95 && v.en > .7) ? h * .75 : -h * 1.4), 0, 1); v.phase += h * (34 + v.i * 4); if (v.phase > 6283.185) v.phase -= 6283.185; v.onde.z += h;
        if (v.angC != null) { let d = v.angC - v.ang; d -= 2 * PI * Math.round(d / (2 * PI)); v.ang += d * (1 - Math.exp(-h * 14)); } v.agite = (v.agite || 0) * Math.exp(-h * 1.6);
        const T = film[v.i], C = chaud[v.i]; for (let k = 0; k < MB; k++) { T[k] *= 1 - h * .11; C[k] *= 1 - h * 5.5; }
        for (const q of v.frotteurs.values()) { if (q.a == null) continue; const k0 = ((q.a / (2 * PI)) % 1 + 1) % 1 * MB; for (let u = -3; u <= 3; u++) { const k = ((Math.round(k0) + u) % MB + MB) % MB, e = Math.exp(-u * u * .28); T[k] = Math.min(1, T[k] + e * h * 9 * q.m); C[k] = Math.min(1, C[k] + e * h * 16 * (.25 + q.f)); } }
        // le geste caché : à toute vitesse, l'eau se met à danser aux quatre ventres
        if (v.jet > .3 && Math.random() < h * 46 * v.jet) { const k = (Math.random() * 4) | 0, a = v.ang + k * PI / 2 + (Math.random() - .5) * .4, r = v.R * .82; goutte(xs[v.i] + Math.cos(a) * r, v.y0 + v.niv * v.H + .01, Math.sin(a) * r, -Math.cos(a) * .25 * Math.random(), 1.3 + 1.7 * Math.random() * v.jet, -Math.sin(a) * .25 * Math.random(), .009 + .012 * Math.random(), v); }
      }
      for (const g of G) if (g.v) { g.vy -= 6.2 * h; g.x += g.vx * h; g.y += g.vy * h; g.z += g.vz * h; if (g.vy < 0) { const s = g.c ? g.c.y0 + g.c.niv * g.c.H : 0; if (g.y < s) { g.v = 0; if (g.c && g.c.onde.z > .12) g.c.onde.set(g.x - xs[g.c.i], g.z, 0, .35); } } if (g.y < -.5) g.v = 0; }
    }

    /* ================================================================ image */
    const tmp = new T3.Vector3(), cE = [];
    function poserEau(v) {
      const y0 = v.niv * v.H, P = v.aP.array, R = v.R, H = v.H, m = Math.max(0, H * .985 - y0) / R, gn = Math.hypot(v.gx, v.gz), k = gn > m ? m / gn : 1, gx = v.gx * k, gz = v.gz * k; v.u.uPlan.value.set(gx, 1, gz, y0);
      for (let b = 0; b <= ANG; b++) { const th = b / ANG * 2 * PI, c = Math.cos(th), s = Math.sin(th), g = gx * c + gz * s; let lo = 0, hi = R; for (let i = 0; i < 11; i++) { const r = (lo + hi) / 2, y = (y0 + g * r) / H; (y > 0 && lire(TAB, y) * R > r) ? (lo = r) : (hi = r); } const r1 = Math.max(0, lo - .003); for (let a = 0; a <= ANN; a++) { const q = a / ANN, r = r1 * Math.sqrt(q) * (.35 + .65 * Math.sqrt(q)), j = (a * (ANG + 1) + b) * 3; P[j] = c * r; P[j + 1] = y0 + g * r + (a === ANN ? .008 : 0); P[j + 2] = s * r; } } v.aP.needsUpdate = true;
      v.paroi.visible = v.surf.visible = v.niv > .015; const a = v.en * v.en * .55 + v.en * .25 + v.agite * .3; v.u.uVib.value.set(a * .045, v.ang, v.phase, v.jet); v.u.uT.value = S.t % 1000; v.uOnde.value.set(v.en * v.en * .020, v.ang, v.phase * .5, H);
    }
    function poserFilet() {
      let q = null; for (const w of S.verses.values()) q = w; if (!q) { filet.visible = false; S.filet = 0; return 0; } S.filet = Math.min(1, (S.filet || 0) + .09); const a = V[q.de], ya = a.y0 + a.niv * a.H, C = [[xs[a.i], ya - .02], [mel(xs[a.i], q.x, .12), mel(ya, Math.max(q.y, hautOf(a) + .12), .55)], [mel(xs[a.i], q.x, .35), Math.max(q.y, hautOf(a) + .18)], [q.x, Math.max(q.y, ya)]]; const vb = q.vers >= 0 ? V[q.vers] : null; if (vb) { const yb = vb.y0 + vb.niv * vb.H; C[3] = [q.x, Math.max(q.y, hautOf(vb) + .10)]; C.push([mel(q.x, xs[vb.i], .6), hautOf(vb) - .05], [xs[vb.i], yb]); } else C.push([q.x + .02 * Math.sin(S.t * 9), Math.max(q.y, ya) - .10]);
      const n = C.length - 1, lim = S.filet; let X0 = 0, Y0 = 0; for (let i = 0; i <= SF; i++) { const t = i / SF * lim, u = t * n, k = Math.min(n - 1, u | 0), f = u - k, g = (d) => { const p0 = C[Math.max(0, k - 1)][d], p1 = C[k][d], p2 = C[k + 1][d], p3_ = C[Math.min(n, k + 2)][d]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3_) * f * f + (3 * p1 - p0 - 3 * p2 + p3_) * f * f * f); }; const x = g(0), y = g(1); let tx = x - X0, ty = y - Y0; if (!i) { tx = 0; ty = 1; } const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; X0 = x; Y0 = y; const goutteBout = vb ? 0 : lis(.8, 1, t / lim), r = (.030 + .010 * Math.sin(t * 34 - S.t * 16) * (.4 + .6 * t) + .045 * goutteBout) * Math.min(1, (1 - t / lim) * 14 + (vb ? .4 : .05)) * lis(0, .08, t + .03); for (let j = 0; j < TF; j++) { const an = j / (TF - 1) * 2 * PI, c = Math.cos(an), s = Math.sin(an), m = (i * TF + j) * 3; fN[m] = -ty * c; fN[m + 1] = tx * c; fN[m + 2] = s; fP[m] = x - ty * c * r; fP[m + 1] = y + tx * c * r; fP[m + 2] = .10 + s * r; } }
      gF.attributes.position.needsUpdate = gF.attributes.normal.needsUpdate = true; filet.material.uniforms.uAbs.value.copy(a.abs).multiplyScalar(1.7); filet.visible = true; if (vb && q.passe > 0 && Math.random() < .25) goutte(xs[vb.i], vb.y0 + vb.niv * vb.H + .02, .05, (Math.random() - .5) * .6, .6 + Math.random() * .6, (Math.random() - .5) * .4, .010, vb); return vb && q.passe > 0 ? q.debit : 0;
    }
    let lt = null;
    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; S.indice += dt; capteurs(dt); avancerDemo();
      for (const d of doigts.values()) if (d.mode === 'bord' && d.frotte && S.t - (d.tm || 0) > .085) { d.frotte = false; d.v = 0; emettre({ type: 'frotte', v: d.g.i, d: d.k, a: r3(d.a), f: 0 }); }
      reste += dt; let n = 0; while (reste >= PAS && n < 44) { physique(PAS); reste -= PAS; n++; } if (n === 44) reste = 0;
      for (const v of V) if (v.son && (v.sale || v.cible > 0 || v.jet > 0 || (v.fixe && S.t > v.fixe.fin))) { if (v.fixe && S.t > v.fixe.fin) v.fixe = null; maj(v); } else if (v.sale) { v.f = juste(EAU().frequence(v.fVide, v.niv)); }
      pivot.rotation.z = -S.aD; pivot.position.y = .16 + Math.abs(S.aD) * .55; pivot.updateMatrixWorld(true); const q = Math.abs(S.aD); if (Math.abs(q - (S.qO || 0)) > .004) { S.qO = q; lum.cle.shadow.needsUpdate = true; } S.tO = (S.tO || 0) + dt; if (S.tO > .7 && S.tO < 1.2) { lum.cle.shadow.needsUpdate = true; S.tO = 2; }
      for (const v of V) { poserEau(v); for (let k = 0; k < MB; k++) { const j = (v.i * MB + k) * 4; trace[j] = film[v.i][k] * 255; trace[j + 1] = chaud[v.i][k] * 255; trace[j + 3] = 255; } { let f = 0, a0 = v.ang; for (const q of v.frotteurs.values()) if (q.f > f && q.a != null) { f = q.f; a0 = q.a; } v.feu = mel(v.feu || 0, f, Math.min(1, dt * (f > (v.feu || 0) ? 14 : 5))); if (f > .02) v.aFeu = a0; const h = feux[v.i]; h.visible = v.feu > .02; if (h.visible) { h.position.set(Math.cos(v.aFeu) * v.R, v.H + .02, Math.sin(v.aFeu) * v.R); h.material.opacity = v.feu * .85; h.scale.setScalar(.34 + .22 * v.feu + .03 * Math.sin(S.t * 40)); h.material.color.setRGB(.45 + .55 * Math.exp(-v.abs.x * .5), .45 + .55 * Math.exp(-v.abs.y * .5), .45 + .55 * Math.exp(-v.abs.z * .5)); } } const l = Math.min(1, v.niv * 1.6), c = taches[v.i].material.uniforms.uC.value; c.setRGB(Math.exp(-v.abs.x * .7), Math.exp(-v.abs.y * .7), Math.exp(-v.abs.z * .7)); taches[v.i].material.uniforms.uF.value = l * (.42 + .06 * Math.sin(S.t * 1.7 + v.i) + v.en * .22); } tTrace.needsUpdate = true;
      const deb = poserFilet(), es = deb || Math.abs(S.flux) > .02 ? eauSon() : voixEau; if (es) { const d = born(deb * .7 + Math.min(.5, Math.abs(S.flux) * 1.2), 0, 1); if (d > .01 || S.dEau > .01) es.regler({ debit: r3(d), hauteur: .5 }); S.dEau = d; }
      uTuy.uT.value = S.t % 1000; uTuy.uFlux.value = born(S.flux * 2, -1.5, 1.5); absDome.lerp(tmp.copy(V[2].abs).add(V[3].abs).add(V[4].abs).multiplyScalar(1 / 3).lerp(tmp.clone().set(2.3, .5, .5), .7), Math.min(1, dt));
      for (let i = 0; i < NG; i++) { const g = G[i], r = g.v ? g.r : 0; mat4.makeScale(r * .9, r * (1 + Math.min(.8, Math.abs(g.vy) * .25)), r * .9).setPosition(g.x, g.y, g.z); gou.setMatrixAt(i, mat4); } gou.instanceMatrix.needsUpdate = true;
      const K = LU.capteurs, p = (K && (!ctx.enMain || ctx.enMain()) && K.pente) || { x: 0, y: 0 }; decor.maj(dt, p.x, p.y); brume.maj(dt, 0);
      // l'invitation : un reflet fait le tour d'un bord tant qu'on n'a rien touché
      if (!S.joue && !S.demo && S.indice > 2.5) { const v = V[3], a = S.t * 2.6, k0 = ((a / (2 * PI)) % 1) * MB; for (let u = -2; u <= 2; u++) { const k = ((Math.round(k0) + u) % MB + MB) % MB; chaud[3][k] = Math.max(chaud[3][k], .75 * Math.exp(-u * u * .4)); film[3][k] = Math.max(film[3][k], .7); } }
      const T = taille(); if (!lt || lt.l !== T.l || lt.h !== T.h) { lt = { l: T.l, h: T.h }; cadre(); }
      if (bouton) { const h = S.accorde || !V.some((v, i) => Math.abs(v.vol - depart[i]) > .05); if (bouton.hidden !== !!h) bouton.hidden = !!h; }
    }
    function cadre() { const t = taille(), petit = t.h < 520; S.vue = A.cadrer(cam, t, [-4.05, petit ? -.02 : -.25, 4.08, petit ? 3.72 : 3.95], { haut: petit ? 58 : 70, bas: petit ? 8 : 26, gauche: petit ? 20 : 16 }, { incline: .30, ancreX: .5 }); cam.updateMatrixWorld(true); }
    let bouton = null; if (ctx.racine && document.createElement) { bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'lu-petit'; bouton.textContent = 'Réaccorder les verres'; bouton.hidden = true; bouton.style.cssText = 'position:absolute;right:100px;bottom:26px;min-height:44px'; bouton.addEventListener('click', () => emettre({ type: 'accorde' })); ctx.racine.appendChild(bouton); }
    cadre(); for (const v of V) { v.niv = niveauDe(v.vol); v.cible = 0; v.f = juste(EAU().frequence(v.fVide, v.niv)); poserEau(v); }

    return {
      doigt, jouer, demo, dessiner, taille: cadre,
      etat: () => ({ v: V.map((v) => r3(v.vol)), a: V.map((v) => [r3(v.abs.x), r3(v.abs.y), r3(v.abs.z)]) }),
      poser(e) { if (e && e.v) V.forEach((v, i) => { v.vol = born(+e.v[i] || 0, 0, VOL[NT]); v.niv = niveauDe(v.vol); if (e.a && e.a[i]) v.abs.set(...e.a[i]); v.sale = true; }); },
      quitter() { arreterDemo(); doigts.clear(); jouer({ type: 'relacher', chaise: 0 }); },
      debug: { S, V, xs, ecran, doigts, hautOf, total: () => V.reduce((s, v) => s + v.vol * Math.pow(v.R, 3), 0) },
    };
  }
  /** miniature de l'accueil */
  function maquette(T, at) {
    const F = at.formes, g = new T3.Group(), d = new T3.Group(); d.scale.setScalar(.185); d.position.y = .0; g.add(d); const o = (geo, m) => { const q = new T3.Mesh(geo, m); q.castShadow = q.receiveShadow = true; d.add(q); return q; }, G = [], B = [], xs = []; let x = -3.92; RAY.forEach((r) => { x += r; xs.push(x); x += r + .205; });
    o(F.extrusion(F.contour([[-2.72, .16], [-2.6, .42], [-2.0, .74], [-1.5, .77], [-.9, .52], [0, .43], [.9, .52], [1.5, .77], [2.0, .74], [2.6, .42], [2.72, .16], [0, .13]]), { ep: 1.2, biseau: .04, courbes: 3, pas: 1 }), at.matieres.noyer({ ech: .5 }));
    RAY.forEach((R, i) => { const H = R * 2.12, y = BORD[i] - H, p = [], q = [], n = niveauDe(lire(VOL, NIV[i])); for (let k = 0; k <= 7; k++) { const h = k / 7; p.push([lire(TAB, h) * R + .02, h * H]); q.push([lire(TAB, h * n) * R - .01, h * n * H]); } q.push([0, n * H + .001]); G.push(F.pose(F.tour(p, { seg: 14, doux: true }), [xs[i], y, 0]), F.tube([[xs[i], y + .02, 0], [xs[i], y - .4, 0], [xs[i], [.92, 1.12, 1.30, 1.5, 1.30, 1.12, .92][i], 0], [xs[i] * .45, [.92, 1.12, 1.30, 1.36, 1.30, 1.12, .92][i], 0], [xs[i] * .06, .95, 0]], .065, { seg: 12, tour: 5, tension: .12 })); B.push(F.pose(F.tour([[.09, -.05], [.09, .05]], { seg: 10 }), [xs[i], y - .42, 0]));
      const e = d.add(new T3.Mesh(F.pose(F.tour(q, { seg: 14, doux: true }), [xs[i], y, 0]), new T3.MeshStandardMaterial({ color: new T3.Color(...TEINTES[i].map((a) => Math.exp(-a * 1.1))), emissive: new T3.Color(...TEINTES[i].map((a) => Math.exp(-a * 1.4))), emissiveIntensity: .35, roughness: .08 }))); void e; });
    B.push(F.tour([[.62, .42], [.66, .46], [.62, .54], [.5, .58]], { seg: 24 })); o(F.fusion(B), at.matieres.laiton({ patine: .2 })); d.add(new T3.Mesh(F.pose(new T3.SphereGeometry(.5, 18, 8, 0, 2 * PI, 0, PI / 2), [0, .54, 0]), new T3.MeshStandardMaterial({ color: 0x1a8a8a, roughness: .06, metalness: .1 })));
    const v = new T3.Mesh(F.fusion(G), new T3.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: .26, roughness: .04, metalness: .2, side: T3.DoubleSide, depthWrite: false })); v.renderOrder = 5; d.add(v); return g;
  }
  const preparer = [() => A.ciel('grotte'), (rendu) => rendu && A.environnement(rendu, 'grotte')];
  LU.instruments.push({ maquette, preparer, id: 'verres', nom: 'Les Verres mouillés', geste: 'Fais tourner ton doigt sur le bord d’un verre. Penche le socle : l’eau voyage, les notes aussi.', capteurs: ['mouvement', 'micro'], creer });
})();
