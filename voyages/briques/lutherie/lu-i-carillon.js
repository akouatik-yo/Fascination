/* L'Orchestre impossible · Le Carillon des vents.
   Une couronne suspendue, quatre matières aux quatre côtés de la pièce : on tourne sur soi, on les retrouve. Tout ce qui pend est un vrai pendule, avec son battant ;
   c'est leur choc qui sonne. Mode « Vague » : de 8 à 24 pendules accordés, calculés sur l'horloge du son, qui se déphasent puis se retrouvent.
   Entrées → événements JSON → jouer(evt) → son et image. Seuls les chocs sont notés : une chaise rejoue donc exactement ce qu'on a entendu. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = LU.atelier, PI = Math.PI, DPI = 2 * PI;
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000, lis = (a, b, x) => { const t = born((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const tour = (a) => a - DPI * Math.round(a / DPI), modp = (a, m) => ((a % m) + m) % m;
  /* les quatre côtés : matière, décor, ciel des reflets, degrés, lumière */
  const COTES = [
    { nom: 'La porcelaine', decor: 'toits', ciel: 'atelier', modele: 'porcelaine', degre: 9, jour: 0xffd8b0, brume: 0x8a5a62, gain: 1 },
    { nom: 'Le bois', decor: 'foret', ciel: 'foret', modele: 'lame', o: { matiere: 'bois' }, degre: 1, jour: 0xffe6a0, brume: 0x34401c, gain: .75 },
    { nom: 'Le cuivre', decor: 'etabli', ciel: 'scene', modele: 'tube', degre: 3, jour: 0xffc68c, brume: 0x3a2416, gain: .85 },
    { nom: 'Les coquillages', decor: 'grotte', ciel: 'grotte', modele: 'coquillage', degre: 9, jour: 0xe4f4ff, brume: 0x1e4a52, gain: 1 },
  ];
  const NC = 7, NE = 28, PASA = 10.4 * PI / 180, RC = 2.86, GRAV = 16, INCL = .20, YC = 3.12;

  /* ================================================================ formes propres au carillon */
  const courber = (g, R) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, r = R + p.getZ(i); p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r); } g.computeVertexNormals(); return g; };
  const feuille = (F, L) => { const f = new T3.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(L * .42, L * .30, L, 0); f.quadraticCurveTo(L * .42, -L * .24, 0, 0); return F.extrusion(f, { ep: .03, biseau: .010, courbes: 5, pas: 1 }); };
  const indexer = (g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
  const etoile = (n, R, r, ep) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = i * PI / n, q = i % 2 ? r : R; p.push([Math.sin(a) * q, Math.cos(a) * q]); } const P = [], I = []; P.push(0, ep, 0); for (const q of p) P.push(q[0], 0, -q[1]); for (let i = 0; i < p.length; i++) { const a = 1 + i, b = 1 + (i + 1) % p.length; I.push(0, b, a); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); const h = g.toNonIndexed(); h.computeVertexNormals(); return indexer(h); };
  /** coquille Saint-Jacques : éventail bombé, côtes rayonnantes, sommet en (0, 0, 0), pend vers -y */
  function petoncle() {
    const N = 45, M = 11, P = [], C = [], I = []; const col = (r, k, dos) => { const b = .5 + .5 * Math.sin(r * 26 + 1.5 * Math.sin(r * 9)); return dos ? [.96, .90, .86] : [mel(.98, .86, b * .8 * r + k * .12), mel(.90, .52, b * .75 * r + k * .1), mel(.84, .44, b * .7 * r + k * .1)]; };
    for (const dos of [0, 1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const u = i / N * 2 - 1, r = Math.pow(j / M, .8), a = u * 1.02, co = Math.cos(u * PI * 9), k = .5 + .5 * co, R = .56 * (1 + .035 * co * lis(.5, 1, r)) * (1 - .10 * u * u) * r, bomb = .17 * Math.sin(Math.min(1, r * 1.02) * PI * .80) * (1 - .55 * u * u) + .016 * co * r;
      const oreille = Math.exp(-Math.pow((r - .10) * 9, 2)) * Math.sign(u) * .09 * lis(.3, 1, Math.abs(u)); P.push(Math.sin(a) * R + oreille, -Math.cos(a) * R - .01, dos ? bomb - .022 - .02 * (1 - r) : bomb); C.push(...col(r, 1 - k, dos).map((x) => Math.pow(x, 2.4) * .86)); }
    const n1 = N + 1, demi = (M + 1) * n1; for (const d of [0, 1]) for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = d * demi + j * n1 + i, b = a + 1, c = a + n1, e = c + 1; d ? I.push(a, b, c, b, e, c) : I.push(a, c, b, b, c, e); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  /** turritelle : un cône enroulé, pointe en haut */
  function turritelle() {
    const N = 18, M = 82, P = [], C = [], I = []; for (let j = 0; j <= M; j++) { const v = j / M, y = -v * .98; for (let i = 0; i <= N; i++) { const a = i / N * DPI, s = v * 8.2 - a / DPI, f = modp(s, 1), b = Math.pow(Math.max(0, Math.sin(f * PI)), .6), Rm = .018 + .205 * Math.pow(v, 1.15), R = Rm * (.74 + .30 * b) * (v > .97 ? Math.sqrt(Math.max(0, (1 - v) / .03)) * .5 + .5 : 1), lev = Math.exp(-Math.pow((v - .93) * 12, 2)) * Math.pow(Math.max(0, Math.cos(a - .9)), 3) * .10; P.push(Math.cos(a) * (R + lev), y - lev * .5, Math.sin(a) * (R + lev)); const t = .5 + .5 * Math.sin(f * 12.5 + 2 * Math.sin(a * 5 + v * 30)), o = .55 + .45 * b; C.push(...[mel(.95, .66, t * .8), mel(.84, .36, t * .8), mel(.68, .20, t * .8)].map((x) => Math.pow(x, 2.2) * o)); } }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  /** ormeau : une oreille de nacre creuse, sa spire en haut, sa rangée de trous percés près du bord */
  function ormeau() {
    const N = 60, M = 16, P = [], I = [], trous = [[-.62, .30, .10], [-.70, .06, .095], [-.70, -.18, .085], [-.62, -.40, .075]]; for (const dos of [0, 1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * DPI, r = Math.pow(j / M, .85), o = 1 + .07 * Math.cos(a - .5) + .03 * Math.sin(3 * a) + (r > .95 ? .012 * Math.sin(a * 17) : 0), u = Math.cos(a) * r * o, v = Math.sin(a) * r * o, du = u - .28, dv = v - .52, sp = Math.hypot(du, dv), an = Math.atan2(dv, du); let z = .15 * (1 - r * r) + .020 * Math.sin(sp * 15 - an) * Math.exp(-sp * 1.4) * (1 - r * r * .6); for (const t of trous) { const d = Math.hypot(u - t[0], v - t[1]) / t[2]; z += .03 * Math.exp(-Math.pow(d - 1, 2) * 9) - .07 * Math.exp(-d * d * 2.2); } P.push(u * .27, v * .36 - .37, dos ? z - .025 : z); }
    const n1 = N + 1, demi = (M + 1) * n1; for (const d of [0, 1]) for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = d * demi + j * n1 + i, b = a + 1, c = a + n1, e = c + 1; d ? I.push(a, b, c, b, e, c) : I.push(a, c, b, b, c, e); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  /** le décor bleu de la porcelaine : rinceaux et fleurs à la plume, peints sur une toile */
  function faience() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 1024, 512); g.lineCap = 'round'; const bleu = (a, f) => `rgba(${f ? '24,52,132' : '58,98,178'},${a})`;
    const petale = (x, y, a, l, w, f) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .5, -w, l, 0); g.quadraticCurveTo(l * .5, w, 0, 0); g.fillStyle = bleu(.55, f); g.fill(); g.lineWidth = 1.6; g.strokeStyle = bleu(.9, 1); g.stroke(); g.restore(); };
    for (const y of [40, 58, 420, 436, 484]) { g.fillStyle = bleu(.85, 1); g.fillRect(0, y, 1024, y === 436 || y === 58 ? 3 : 7); } for (let i = 0; i < 64; i++) { g.beginPath(); g.arc(i * 16 + 8, 460, 6, 0, DPI); g.strokeStyle = bleu(.8); g.lineWidth = 2.5; g.stroke(); }
    for (let k = 0; k < 4; k++) { const x0 = k * 256; g.strokeStyle = bleu(.9, 1); g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 60; i++) { const x = x0 + i / 60 * 256, y = 250 + 62 * Math.sin(i / 60 * DPI); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); for (let i = 0; i < 12; i++) { const u = i / 12, x = x0 + u * 256, y = 250 + 62 * Math.sin(u * DPI), s = i % 2 ? 1 : -1; petale(x, y, s * 1.1 + Math.cos(u * DPI) * .8, 40, 11, i % 3 === 0); } for (const [fx, fy, r] of [[x0 + 66, 180, 40], [x0 + 192, 322, 46]]) { for (let i = 0; i < 9; i++) petale(fx, fy, i / 9 * DPI + .2, r, 13, 0); for (let i = 0; i < 7; i++) petale(fx, fy, i / 7 * DPI, r * .55, 8, 1); g.beginPath(); g.arc(fx, fy, 6, 0, DPI); g.fillStyle = '#f6f3ea'; g.fill(); } }
    const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.wrapS = T3.RepeatWrapping; t.anisotropy = 4; return t;
  }
  let _faience = null; const porcelaineTexture = () => (_faience = _faience || faience());
  const profilCloche = [[.0, 0], [.07, 0], [.12, -.02], [.165, -.07], [.185, -.14], [.20, -.24], [.225, -.36], [.275, -.47], [.315, -.525], [.318, -.548], [.300, -.552], [.262, -.48], [.205, -.36], [.18, -.24], [.165, -.13], [.10, -.05], [0, -.035]];
  const tubeCreux = (F) => F.tour([[0, 0], [.088, 0], [.098, -.012], [.098, -.985], [.092, -1], [.080, -1], [.076, -.985], [.076, -.93], [0, -.90]], { seg: 22 });

  /** le ciel des quatre côtés réunis, pour que les reflets tournent avec la pièce */
  let ENV = null; function environnement(rendu) {
    if (ENV) return ENV; const L = 192, H = 96, d = new Uint16Array(L * H * 4), h = T3.DataUtils.toHalfFloat;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const th = ((x + .5) / L - .5) * DPI, el = ((y + .5) / H - .5) * PI, az = modp(Math.atan2(Math.cos(th), Math.sin(th) * -1), DPI), q = az / (PI / 2), k = Math.round(q), e = q - k, k2 = k + (e > 0 ? 1 : -1), w = lis(.30, .5, Math.abs(e)) * .5, a = A.couleurCiel(COTES[modp(k, 4)].ciel, e * 1.9, el), b = w > 0 ? A.couleurCiel(COTES[modp(k2, 4)].ciel, (e - Math.sign(e)) * 1.9, el) : a, j = (y * L + x) * 4; for (let i = 0; i < 3; i++) d[j + i] = h(Math.min(14, a[i] * (1 - w) + b[i] * w + .05)); d[j + 3] = h(1); }
    const t = new T3.DataTexture(d, L, H, T3.RGBAFormat, T3.HalfFloatType); t.mapping = T3.EquirectangularReflectionMapping; t.colorSpace = T3.LinearSRGBColorSpace; t.wrapS = T3.RepeatWrapping; t.minFilter = t.magFilter = T3.LinearFilter; t.needsUpdate = true; const p = new T3.PMREMGenerator(rendu), r = p.fromEquirectangular(t); p.dispose(); t.dispose(); return (ENV = r.texture);
  }

  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, M = A.matieres, F = A.formes; cam.fov = 28; cam.updateProjectionMatrix();
    sc.environment = environnement(ctx.rendu); sc.environmentIntensity = .85; sc.fog = new T3.Fog(0x3a2a20, 9, 24);
    const cle = new T3.DirectionalLight(0xffe0b4, 2.6); cle.position.set(3.2, 9, 6.5); cle.target.position.set(0, 1.8, 0); cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); { const k = cle.shadow.camera; k.left = k.bottom = -4; k.right = k.top = 4; k.near = 2; k.far = 18; } cle.shadow.bias = -.0008; cle.shadow.normalBias = .025; cle.shadow.radius = 3; const contre = new T3.DirectionalLight(0xffd8a8, 1.9); contre.position.set(-4, 5, -5); sc.add(cle, cle.target, contre);

    /* ---------------------------------------------------------------- la pièce féerique : quatre décors fondus en un seul tour */
    const fonds = COTES.map((c) => A.texture('decor-' + c.decor, { bord: true, attente: '#3a2a20' })), uD = { uA: { value: fonds[0] }, uB: { value: fonds[1] }, uXA: { value: new T3.Vector4(1, 1, 0, 0) }, uXB: { value: new T3.Vector4(1, 1, 0, 0) }, uT: { value: 0 }, uLum: { value: .8 }, uReveil: { value: 0 }, uFlou: { value: 1.4 } };
    const fond = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ uniforms: uD, depthTest: false, depthWrite: false, toneMapped: false, fog: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D uA,uB;uniform vec4 uXA,uXB;uniform float uT,uLum,uReveil,uFlou;' + A.glsl.bruit + `
      vec2 mir(vec2 p){return vec2(1.-abs(mod(p.x,2.)-1.),p.y);}
      vec3 lit(sampler2D t,vec2 p,float f){p=mir(p);return (textureLod(t,p,f).rgb*2.+textureLod(t,p+vec2(.0012,.0007)*f,f).rgb+textureLod(t,p-vec2(.0012,-.0007)*f,f).rgb)*.25;}
      void main(){vec2 a=vec2(v.x*uXA.x+uXA.z,v.y*uXA.y+uXA.w),b=vec2(v.x*uXB.x+uXB.z,v.y*uXB.y+uXB.w);
        float n=vn(vec2(v.x*5.+uT*.05,v.y*4.-uT*.04))*.6+vn(vec2(v.x*13.,v.y*9.+uT*.08))*.4;
        float da=abs(a.x-.5)-.5,db=abs(b.x-.5)-.5;float w=smoothstep(-.16,.16,(da-db)*.5+(n-.5)*.34);float mist=1.-abs(2.*w-1.);
        float f=uFlou+mist*1.6+max(0.,min(da,db))*6.;vec3 c=mix(lit(uA,a,f),lit(uB,b,f),w);c=mix(c,(c+vec3(.16,.13,.11))*1.12,mist*.65);
        float ray=atan(v.x-.62,1.25-v.y);c*=1.+.16*(vn(vec2(ray*14.,uT*.11))-.5)*smoothstep(.2,.9,v.y);
        vec2 q=v-.5;c*=uLum*(1.-.42*smoothstep(.2,1.,dot(q,q)*2.2));gl_FragColor=vec4(c*uReveil,1.);
        #include <colorspace_fragment>
      }` })); fond.frustumCulled = false; fond.renderOrder = -1000; sc.add(fond);
    const poudre = A.poussiere(34, [-4.6, .2, -2.5, 4.6, 5, 2.5], 0xffe2b0, 58); sc.add(poudre.points);

    /* ---------------------------------------------------------------- la couronne */
    const C = new T3.Group(), incl = new T3.Group(), R = new T3.Group(); C.position.y = YC; incl.rotation.x = INCL; C.add(incl); incl.add(R); sc.add(C);
    const ombrer = (m, r) => { m.castShadow = true; m.receiveShadow = r !== false; return m; }, laiton = M.laiton({ patine: .28 }), or = M.or({ patine: .12 });
    { const noyer = [F.tour([[2.70, .10], [2.74, .14], [2.98, .14], [3.03, .09], [3.045, 0], [3.03, -.09], [2.98, -.14], [2.74, -.14], [2.70, -.10], [2.70, .10]], { seg: 96 }), F.tour([[0, .02], [1.18, .02], [1.26, .06], [1.30, .12], [1.28, .19], [1.20, .22], [.98, .22], [.96, .17], [0, .17]], { seg: 64 })];
      for (let k = 0; k < 4; k++) { const a = (k + .5) * PI / 2, s = Math.sin(a), c = Math.cos(a); noyer.push(F.tube([[s * 1.22, .11, c * 1.22], [s * 1.6, .17, c * 1.6], [s * 2.15, .13, c * 2.15], [s * 2.75, .02, c * 2.75]], (t) => .115 - .045 * Math.sin(t * PI), { seg: 20, tour: 12 })); }
      R.add(ombrer(new T3.Mesh(F.fusion(noyer), M.noyer({ fil: 'x', ech: .8, teinte: 0xd2ac92, rugosite: .5 }))));
      const L = [F.tour([[2.985, .135], [3.05, .125], [3.07, .10], [3.05, .075], [3.02, .07]], { seg: 96 }), F.tour([[2.985, -.135], [3.05, -.125], [3.07, -.10], [3.05, -.075], [3.02, -.07]], { seg: 96 }), F.tour([[2.69, .11], [2.72, .16], [2.77, .15]], { seg: 80 }), F.tour([[1.24, .195], [1.27, .225], [1.23, .25], [1.17, .235], [1.16, .21]], { seg: 72 }), F.tour([[1.02, .20], [1.04, .235], [1.00, .245], [.965, .235], [.955, .19]], { seg: 64 }), F.pose(F.tour([[0, -.42], [.03, -.40], [.045, -.33], [.02, -.27], [.05, -.22], [.12, -.16], [.20, -.05], [.34, .0], [.36, .03], [0, .03]], { seg: 26 }))];
      R.add(ombrer(new T3.Mesh(F.fusion(L), laiton)));
      const B = [], P = []; for (let k = 0; k < 4; k++) { const b = k * PI / 2, a = b + PI / 4, tourne = (g, q) => F.pose(g, null, [0, q, 0]); B.push(tourne(F.pose(F.tour([[0, -.03], [.20, -.03], [.225, .01], [.205, .055], [.17, .06], [.155, .02]], { seg: 32 }), [0, .03, 3.055], [PI / 2, 0, 0]), b)); for (const s of [-1, 1]) B.push(tourne(F.pose(F.tour([[0, .03], [.03, .02], [.045, 0], [0, 0]], { seg: 12 }), [0, 0, 3.05], [PI / 2, 0, 0]), b + s * .11)); P.push(tourne(F.pose(new T3.SphereGeometry(.165, 24, 14), [0, .03, 3.07], null, [1, 1, .5]), b));
        B.push(tourne(F.pose(F.tour([[.10, .06], [.135, .05], [.14, 0], [.135, -.05], [.10, -.06]], { seg: 24 }), [0, .15, 1.46], [PI / 2, 0, 0]), a), tourne(F.pose(F.tour([[.07, .05], [.10, .04], [.105, 0], [.10, -.04], [.07, -.05]], { seg: 24 }), [0, .05, 2.60], [PI / 2 + .2, 0, 0]), a));
        const tige = []; for (let i = 0; i <= 20; i++) { const u = (i / 20 - .5) * .80; tige.push([Math.sin(a + u) * 3.05, .045 * Math.sin(i / 20 * PI * 4), Math.cos(a + u) * 3.05]); } B.push(F.tube(tige, .009, { seg: 50, tour: 5 }));
        for (let i = 0; i < 12; i++) { const u = i / 12 - .46, L_ = .20 + .05 * Math.sin(i * 1.7), g = F.pose(feuille(F, L_), [u * .80 * 3.05, .045 * Math.sin((u + .5) * PI * 4), .012], [0, 0, i % 2 ? .75 : -.75]); P.push(tourne(courber(g, 3.045), a)); } }
      R.add(ombrer(new T3.Mesh(F.fusion(B), or))); R.add(new T3.Mesh(F.fusion(P), M.nacre({ iris: .6, ech: 1.8 })));
      // la rose : nacre, huit branches d'or, et la graduation
      const rose = new T3.Mesh(F.tour([[0, .215], [.5, .213], [.96, .20]], { seg: 64 }), M.nacre({ iris: .42, ech: 1.1, teinte: 0xe8e2dc })); rose.receiveShadow = true; R.add(rose);
      const G = [F.pose(etoile(4, .90, .15, .055), [0, .213, 0]), F.pose(etoile(4, .60, .15, .045), [0, .211, 0], [0, PI / 4, 0]), F.pose(F.tour([[.30, 0], [.315, .012], [.33, 0]], { seg: 48 }), [0, .213, 0]), F.pose(F.tour([[.76, 0], [.77, .010], [.78, 0]], { seg: 64 }), [0, .206, 0]), F.pose(F.piece('clou', .07), [0, .26, 0])]; for (let i = 0; i < 48; i++) { const a = i / 48 * DPI, l = i % 6 ? .05 : .10; G.push(F.pose(F.pose(new T3.BoxGeometry(.010, .012, l), [0, .206, .86 - l / 2 + .05]), null, [0, a, 0])); }
      R.add(ombrer(new T3.Mesh(F.fusion(G), or))); }
    /* ce qui ne tourne pas : la tige, le cerceau gradué, l'index et son bec */
    { const Z = [F.pose(new T3.TorusGeometry(3.36, .026, 7, 120), null, [PI / 2, 0, 0]), F.pose(F.tour([[0, .24], [.075, .24], [.09, .29], [.05, .36], [.035, .5], [.035, .9], [.06, .96], [.035, 1.02], [.028, 3.2]], { seg: 18 }))]; for (const a of [1.15, -1.15, PI]) Z.push(F.tube([[Math.sin(a) * 3.36, 0, Math.cos(a) * 3.36], [Math.sin(a) * 3.0, .85, Math.cos(a) * 3.0], [Math.sin(a) * 1.5, 1.75, Math.cos(a) * 1.5], [0, 2.1, 0]], .017, { seg: 32, tour: 6 }));
      for (let i = 0; i < 72; i++) { const l = i % 18 ? (i % 6 ? .05 : .09) : .14; Z.push(F.pose(F.pose(new T3.BoxGeometry(.012, l, .012), [0, l / 2, 3.36]), null, [0, i / 72 * DPI, 0])); }
      Z.push(F.pose(F.tour([[0, -.62], [.012, -.60], [.045, -.40], [.055, -.32], [.03, -.24], [.018, -.16], [.03, -.10], [.05, -.04], [.055, .02], [.03, .07], [0, .08]], { seg: 18 }), [0, 0, 3.40])); incl.add(ombrer(new T3.Mesh(F.fusion(Z), laiton)));
      const bille = new T3.Mesh(new T3.SphereGeometry(.085, 20, 14), M.nacre({ iris: .5, ech: 3 })); bille.position.set(0, -.36, 3.42); bille.scale.setScalar(.8); incl.add(bille); }

    /* ---------------------------------------------------------------- ce qui pend : 28 corps et leurs battants */
    const bleu = new T3.MeshStandardMaterial({ map: porcelaineTexture(), color: 0xdad8d6, roughness: .09, metalness: 0, side: T3.DoubleSide, envMapIntensity: 1.1 }), coq = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .05, side: T3.DoubleSide });
    const geoCloche = F.tour(profilCloche, { seg: 30 }); { const p = geoCloche.attributes.position, u = geoCloche.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i), 1 + p.getY(i) / .56); }
    const planche = (l, h, p) => { const f = new T3.Shape(), a = l / 2, b = h / 2, q = .022; f.moveTo(-a + q, -b); f.lineTo(a - q, -b); f.quadraticCurveTo(a, -b, a, -b + q); f.lineTo(a, b - q); f.quadraticCurveTo(a, b, a - q, b); f.lineTo(-a + q, b); f.quadraticCurveTo(-a, b, -a, b - q); f.lineTo(-a, -b + q); f.quadraticCurveTo(-a, -b, -a + q, -b); return F.extrusion(f, { ep: p, biseau: .014, courbes: 2, pas: 2 }); }, lame = F.pose(planche(.27, 1, .085), [0, -.5, 0]), matBois = M.noyer({ fil: 'y', ech: 1.1, teinte: 0xf0b48c, rugosite: .42 }), nacre = M.nacre({ iris: .5, ech: .9, teinte: 0xe6dcd8, rugosite: .16 }); nacre.side = T3.DoubleSide;
    const cuivre = M.cuivre({ patine: .18 }), lots = { cloche: [geoCloche, bleu, 7], lame: [lame, matBois, 7], tube: [tubeCreux(F), cuivre, 7], petoncle: [petoncle(), coq, 3], turritelle: [turritelle(), coq, 2], ormeau: [ormeau(), nacre, 2] }, inst = {};
    const im = (g, m, n, ombre) => { const q = new T3.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(T3.DynamicDrawUsage); q.frustumCulled = false; if (ombre !== false) ombrer(q); return q; };
    for (const n in lots) { inst[n] = im(lots[n][0], lots[n][1], lots[n][2]); sc.add(inst[n]); }
    const crochets = im(F.fusion([F.pose(new T3.TorusGeometry(.055, .014, 5, 12), [0, .03, 0]), F.tour([[0, .0], [.05, -.01], [.065, -.05], [.05, -.075], [0, -.08]], { seg: 12 })]), or, NE, false), anneaux = im(F.fusion([F.pose(new T3.TorusGeometry(.05, .013, 5, 12), [0, -.05, 0], [0, PI / 2, 0]), F.pose(F.tour([[0, .03], [.045, .01], [.05, -.01], [0, -.01]], { seg: 10 }), null, [PI, 0, 0])]), or, NE, false), fils = im(new T3.CylinderGeometry(.009, .009, 1, 5, 1).translate(0, -.5, 0), M.laiton({ patine: .1 }), NE * 2, false), battants = im(F.fusion([new T3.SphereGeometry(1, 14, 9), F.tour([[0, 1.25], [.3, 1.2], [.34, .8]], { seg: 10 })]), M.laiton({ patine: .2 }), NE, false); sc.add(crochets, anneaux, fils, battants);
    const E = []; const FRQ = [1, .94, .87, .80, .75, .69, .64]; const COQ = ['petoncle', 'turritelle', 'ormeau', 'petoncle', 'turritelle', 'ormeau', 'petoncle'], nq = {};
    for (let k = 0; k < NE; k++) { const c = k / NC | 0, i = k % NC, e = { k, c, i, phi: c * PI / 2 + (i - 3) * PASA, bx: 0, bz: 0, vbx: 0, vbz: 0, cx: 0, cz: 0, vcx: 0, vcz: 0, actif: -9, dernier: -9, son: null, tenu: null, eclat: 0 };
      if (c === 0) { const s = 1.30 * (1 - i * .075); Object.assign(e, { lot: 'cloche', j: i, fil: .22, sy: s, sx: s, long: .55 * s, Lb: .22 + .50 * s, gap: .165 * s, rb: .052 * s, Lc: .22 + .60 * s, cloche: 1, r: .32 * s, mb: 4 }); }
      else if (c === 1) { const l = 1.62 * FRQ[i]; Object.assign(e, { lot: 'lame', j: i, fil: .20, sy: l, sx: 1, long: l, Lb: .2 + l * .62, rb: .085, Lc: .2 + l * .60, off: .19, som: .15, r: .14, mb: 2.6 }); }
      else if (c === 2) { const l = 1.72 * FRQ[i]; Object.assign(e, { lot: 'tube', j: i, fil: .20, sy: l, sx: 1, long: l, Lb: .2 + l * .60, rb: .085, Lc: .2 + l * .55, off: .245, som: .20, r: .11, mb: 3 }); }
      else { const n = COQ[i], s = (n === 'turritelle' ? 1.05 : n === 'ormeau' ? 1.12 : 1.15) * (1 - i * .045), h = { petoncle: .58, turritelle: .98, ormeau: .72 }[n] * s, f = [.18, .30, .46, .20, .40, .24, .36][i]; nq[n] = nq[n] || 0; Object.assign(e, { lot: n, j: nq[n]++, fil: f, sy: s, sx: s, long: h, Lb: f + h * .55, rb: .042, Lc: f + h * .5, off: .17, som: .13, r: n === 'turritelle' ? .2 : .27, mb: 1.2, legere: 1 }); }
      e.wb = GRAV / e.Lb; e.wc = GRAV / e.Lc * (e.cloche ? .82 : 1.22); e.degre = COTES[c].degre + i; E.push(e); }
    const halos = []; for (let i = 0; i < 14; i++) { const h = A.lueur(0xffe6b0, .5, 0); h.visible = false; h.userData.v = 0; sc.add(h); halos.push(h); } let nh = 0;
    const eclairer = (x, y, z, f, c) => { const h = halos[nh++ % halos.length]; h.position.set(x, y, z); h.userData.v = .35 + .65 * f; h.userData.t = .35 + .4 * f; h.material.color.setHex(c || 0xffe6b0); };

    /* ---------------------------------------------------------------- la Vague : portique, perles, résonateurs */
    const V = new T3.Group(); V.visible = false; sc.add(V); const NMAX = 24, LV = 2.62, YV = 3.86, LARG = 6.0;
    const perles = im(new T3.SphereGeometry(1, 20, 13), null, NMAX), ecl = new T3.InstancedBufferAttribute(new Float32Array(NMAX), 1), teintes = new T3.InstancedBufferAttribute(new Float32Array(NMAX * 3), 3); ecl.setUsage(T3.DynamicDrawUsage); perles.geometry.setAttribute('aEclat', ecl); perles.geometry.setAttribute('aTeinte', teintes);
    perles.material = new T3.MeshStandardMaterial({ roughness: .07, metalness: 0, envMapIntensity: .9 }); perles.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEclat;attribute vec3 aTeinte;varying float vEc;varying vec3 vTe;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEc=aEclat;vTe=aTeinte;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEc;varying vec3 vTe;').replace('#include <map_fragment>', 'diffuseColor.rgb*=mix(vec3(.55),vTe,.88);').replace('#include <emissivemap_fragment>', 'float nvv=max(dot(normalize(vNormal),normalize(vViewPosition)),0.);totalEmissiveRadiance+=vTe*(.16+.25*pow(1.-nvv,2.)+.18*nvv*nvv+vEc*(.6+1.6*nvv*nvv))+vec3(.5)*vEc*vEc*nvv*nvv*nvv;'); }; perles.material.customProgramCacheKey = () => 'lu-perles'; V.add(perles);
    const filsV = im(new T3.CylinderGeometry(.006, .006, 1, 4, 1).translate(0, -.5, 0), M.laiton({ patine: .1 }), NMAX * 2, false); V.add(filsV);
    const petitTube = F.tour([[0, 0], [.075, 0], [.085, -.01], [.085, -.49], [.066, -.50], [.066, -.05], [0, -.05]], { seg: 16 }), cl24 = F.tour(profilCloche.filter((_, i) => i % 2 === 0), { seg: 20 }); { const p = cl24.attributes.position, u = cl24.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, 1 + p.getY(i) / .56); }
    const resG = [im(F.pose(cl24, [0, 0, 0], [PI, 0, 0], .36), bleu, NMAX), im(planche(.17, .055, .56), M.noyer({ fil: 'z', ech: 1.3, teinte: 0xf0b48c, rugosite: .42 }), NMAX), im(F.pose(petitTube, [0, 0, 0], [PI, 0, 0], [1, .8, 1]), cuivre, NMAX), im(F.pose(petoncle(), [0, .07, .16], [PI / 2, 0, 0], .42), coq, NMAX, false)]; resG.forEach((g) => V.add(g));
    { const L = LARG / 2 + .42, noy = [F.pose(F.pave(2 * L, .20, .30, .05), [0, YV + .10, 0])], la = []; for (const s of [-1, 1]) { la.push(F.pose(F.tour([[0, .10], [.10, .10], [.13, .06], [.13, 0], [.17, -.02], [.17, -.10], [0, -.10]], { seg: 26 }), [s * (L + .03), YV + .10, 0], [0, 0, -s * PI / 2]), F.pose(F.pave(.10, .24, .34, .02), [s * (L - .30), YV + .10, 0]), F.tube([[s * (L - .30), YV + .22, 0], [s * (L - .42), YV + .9, 0], [s * (L - .30), YV + 2.2, 0]], .022, { seg: 20, tour: 8 }), F.pose(new T3.TorusGeometry(.06, .016, 8, 20), [s * (L - .30), YV + .27, 0])); } la.push(F.pose(F.pave(2 * L - .9, .03, .05, .008), [0, YV + .21, .0]));
      V.add(ombrer(new T3.Mesh(F.fusion(noy), M.noyer({ fil: 'x', ech: .6, teinte: 0xd2ac92, rugosite: .48 }))), ombrer(new T3.Mesh(F.fusion(la), laiton))); }
    const temps = new T3.Mesh(new T3.SphereGeometry(.075, 20, 14), M.nacre({ iris: .5, ech: 3 })); V.add(temps); const lueurT = A.lueur(0xffe0a0, .6, .5); V.add(lueurT);
    const barre = ombrer(new T3.Mesh(F.fusion([F.pose(new T3.CylinderGeometry(.035, .035, LARG + .5, 14), null, [0, 0, PI / 2]), F.pose(new T3.SphereGeometry(.07, 14, 10), [LARG / 2 + .27, 0, 0]), F.pose(new T3.SphereGeometry(.07, 14, 10), [-LARG / 2 - .27, 0, 0])]), laiton)); barre.visible = false; V.add(barre);
    let rail = null; const poteaux = im(new T3.CylinderGeometry(.012, .012, 1, 6).translate(0, -.5, 0), laiton, NMAX, false); V.add(poteaux);
    // la traînée : où étaient les perles il y a un instant, lu dans la formule elle-même
    const NTR = 7, gTr = new T3.BufferGeometry(), pTr = new T3.BufferAttribute(new Float32Array(NMAX * NTR * 3), 3).setUsage(T3.DynamicDrawUsage), cTr = new T3.BufferAttribute(new Float32Array(NMAX * NTR * 3), 3), aTr = new T3.BufferAttribute(new Float32Array(NMAX * NTR), 1).setUsage(T3.DynamicDrawUsage); gTr.setAttribute('position', pTr); gTr.setAttribute('teinte', cTr); gTr.setAttribute('aA', aTr);
    const trainee = new T3.Points(gTr, new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { uP: { value: 300 } }, vertexShader: 'attribute float aA;attribute vec3 teinte;varying vec4 vC;uniform float uP;void main(){vC=vec4(teinte,aA);vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=uP*(.35+.65*aA)/max(1.,-q.z);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.)*vC.a;gl_FragColor=vec4(vC.rgb*a*.9,a);\n#include <colorspace_fragment>\n}' })); trainee.frustumCulled = false; trainee.renderOrder = 30; V.add(trainee);

    /* ================================================================ état, son */
    const S = { t: 0, cap: 0, but: 0, w: 0, al: 0, vit: 0, main: 0, ref: null, verrou: false, source: 'doigt', mode: 0, fm: 0, vue: 0, fv: [0, .42], N: 15, T: 48, vent: { x: 0, z: 0, f: 0 }, ventM: { x: 0, z: 0, f: 0 }, demo: null, joue: false, cote: 0, dits: {}, sect: 0, gx: 0, gz: 0, souf: 0, seau: 8, vagues: new Map(), vuT: 0, prefs: false };
    const son = () => LU.son || ctx.son, gam = () => LU.gamme || ctx.gamme, degre = (n) => { const g = gam(); return g && g.degre ? g.degre(n) : 147 * Math.pow(2, n * 2.4 / 12); };
    const horloge = () => { const s = son(), t = s && s.maintenant ? s.maintenant() : 0; return t > 0 ? t : performance.now() / 1000; }, reel = () => { const s = son(); return !!(s && s.maintenant && s.maintenant() > 0); };
    const creerVoix = (c, f, pan, g) => { try { return son().voix(COTES[c].modele, Object.assign({ f, pan, piece: .55, gain: COTES[c].gain * (g || 1) }, COTES[c].o || {})); } catch (e) { return null; } };
    const voixDe = (e) => e.son || (e.son = son() ? creerVoix(e.c, degre(e.degre), (e.i - 3) / 3 * .5) : null);
    let vVent = null; const voixVent = () => { if (!vVent && son()) { try { vVent = son().voix('souffle', { type: 'vent', piece: .3 }); } catch (e) { vVent = null; } } return vVent; };
    const emettre = (e) => { if (S.demo && !e.demo) arreterDemo(); S.joue = true; if (ctx.noter) ctx.noter(e); jouer(e); };
    const vibre = (n) => { try { if (navigator.vibrate && ctx.enMain && ctx.enMain()) navigator.vibrate(n); } catch (e) { /* sans vibreur */ } };

    /* ================================================================ jouer : le seul chemin vers le son et l'image */
    function sonner(e, f, p, quand, freq) { const s = voixDe(e); if (s) { const o = { f: freq || degre(e.degre), force: e.c === 3 ? Math.min(1, f * 1.3) : f, durete: born(.25 + f * .55, 0, 1), position: p == null ? .5 : p }; if (quand != null) o.quand = quand; s.attaque(o); } e.eclat = Math.max(e.eclat, .3 + f * .7); e.dernier = S.t; e.sonne = f; S.chocs = (S.chocs || 0) + 1; }
    function jouer(ev) {
      const ch = ev.chaise || 0; let e;
      switch (ev.type) {
        case 'choc': e = E[ev.i]; if (!e) return; sonner(e, born(ev.f, .02, 1), ev.p, ev.quand); if (ev.x != null || ch) { const k = ch ? .35 + ev.f : 1; e.vbx += ev.x != null ? ev.x : Math.sin(S.t * 7 + e.k) * k; e.vbz += ev.z != null ? ev.z : -k; if (!ch) e.echo = S.t + 1.6; else e.muetJusque = S.t + 2; } if (ev.f > .3) { const l = lieu(e, .8); eclairer(l.x, l.y, l.z, ev.f * .7, [0xdce8ff, 0xffd08a, 0xffa878, 0xffd8d0][e.c]); } break;
        case 'tient': e = E[ev.i]; if (!e) return; e.etouffe = !!ev.on; if (voixDe(e)) e.son.regler({ etouffe: ev.on ? 1 : 0 }); break;
        case 'vent': { const w = ch ? S.ventM : S.vent; w.x = born(ev.x || 0, -1, 1); w.z = born(ev.z || 0, -1, 1); w.f = Math.max(w.f * .5, born(ev.f, 0, 1)); w.t = S.t; break; }
        case 'tourne': if (!ch) { S.but = ev.a; S.vit = ev.v || 0; } break;
        case 'note': { const c = S.mode ? S.sect : S.cote; let b = null, bd = 99; for (const q of E) if (q.c === c) { const d = Math.abs(q.degre - ev.degre) + (S.t - q.dernier < .3 ? .4 : 0); if (d < bd) { bd = d; b = q; } } const f = born(ev.force == null ? .5 : ev.force, .05, 1); sonner(b, f, .5, ev.quand, degre(ev.degre)); b.vbz -= 1 + 2 * f; b.muetJusque = S.t + 2; const l = lieu(b, .8); eclairer(l.x, l.y, l.z, f); break; }
        case 'lache': { const v = vague(ch, ev), q = ev.quand != null ? ev.quand : horloge(); v.t0 = q + .95; v.prep = q; for (const p of v.p) { p.t0 = v.t0; p.A = 1; p.tenu = null; p.dq = null; p.depuis = v.t0 - .01; } break; }
        case 'prend': { const v = S.vagues.get(ch), p = v && v.p[ev.i]; if (p) p.tenu = ev.a; break; }
        case 'rend': { const v = S.vagues.get(ch), p = v && v.p[ev.i]; if (!p) return; const q = ev.quand != null ? ev.quand : horloge(); p.tenu = null; if (ev.famille) { p.A = 1; p.t0 = v.t0; } else if (Math.abs(ev.a) < .12) p.tenu = 0; else { p.A = Math.abs(ev.a); p.t0 = ev.a > 0 ? q : q - P_(v, ev.i) / 2; } p.dq = null; p.depuis = q + .02; break; }
        case 'arrete': S.vagues.delete(ch); break;
        case 'relacher': if (ch) { S.vagues.delete(ch); S.ventM.f = 0; } else { S.vent.f = 0; S.vagues.delete(0); for (const q of E) if (q.etouffe) { q.etouffe = false; if (q.son) q.son.regler({ etouffe: 0 }); q.tenu = null; } } break;
      }
    }

    /* ---- la Vague : tout est formule. L'écart du pendule i au temps h : A cos(2π (h − t0) / Pi), et la durée du cycle T est un multiple entier de chaque période */
    const P_ = (v, i) => v.T / (v.K + i);
    function vague(ch, ev) { const N = born(Math.round(ev.N || S.N), 8, NMAX), T = born(ev.T || S.T, 20, 70); let v = S.vagues.get(ch); if (!v || v.N !== N || v.T !== T) { v = { N, T, K: Math.max(8, Math.round(T / 1.9 - N * .28)), t0: 0, p: [], son: v ? v.son : [] }; for (let i = 0; i < N; i++) v.p.push({ t0: 0, A: 1, tenu: 0, depuis: 0, ecl: 0 }); S.vagues.set(ch, v); } v.c = ev.c == null ? S.sect : ev.c; v.ch = ch; return v; }
    const ecart = (v, i, h) => { const p = v.p[i]; if (p.tenu != null) return p.tenu; if (h < p.t0) { const u = born((h - (v.prep || 0)) / Math.max(.05, p.t0 - (v.prep || 0) - .12), 0, 1), w = u * u * (3 - 2 * u); return mel(p.der || 0, p.A, w); } return p.A * Math.cos(DPI * (h - p.t0) / P_(v, i)); };
    const degV = (v, i) => { const lo = v.c === 1 || v.c === 2 ? 1 : 3, e = Math.min(16, v.N - 1); return Math.round(lo + i * e / (v.N - 1)); };
    /** les passages au plus bas, calculés d'avance et donnés à l'horloge du son */
    function frapperVague(v, h) {
      for (let i = 0; i < v.N; i++) { const p = v.p[i]; if (p.tenu != null || h < p.t0 - .15) continue; const P = P_(v, i), n = Math.ceil((Math.max(h - .02, p.depuis) - p.t0) / P - .25); let q = p.t0 + (n + .25) * P; if (p.dq != null && q <= p.dq + P * .4) q += P; if (q > h + .13) continue; p.dq = q; const tous = (q - v.t0) / v.T, pres = Math.abs(tous - Math.round(tous)) * v.T < .8 ? .55 : 1, f = born((.30 + .10 * Math.sin(i * 2.4 + q * .13)) * Math.pow(p.A, .6) * pres * (v.N > 16 ? .86 : 1), .05, .6), c = v.ch ? v.c : S.sect;
        const s = (v.son[c] = v.son[c] || []); if (!s[i] && son()) s[i] = creerVoix(c, degre(degV(v, i)), (i / (v.N - 1) - .5) * 1.1, .8); if (s[i]) { const o = { f: degre(degV(v, i)), force: f, durete: .32, position: .5 }; if (reel()) o.quand = Math.max(q, h); s[i].attaque(o); } p.flash = q; p.ff = f; S.coups = (S.coups || 0) + 1; }
    }

    /* ================================================================ physique des pendules, à pas fixe */
    const PAS = 1 / 240; let reste = 0; const CH = Math.cos(INCL), SH = Math.sin(INCL);
    const bruit = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; return mel(h(i), h(i + 1), f * f * (3 - 2 * f)); };
    function heurt(e, force, p) { if (S.t < (e.muetJusque || 0) || S.t - e.dernier < .07) return; if (e.actif < S.t) { if ((e.echo || 0) < S.t) return; force *= .42; }   // après un coup voulu, le battant ne fait que répondre tout bas
      if (force < .04) return; const cout = force > .4 ? .5 : 1; if (S.seau < cout) return; S.seau -= cout; if (!S.demo && ctx.noter) ctx.noter({ type: 'choc', i: e.k, f: r3(force), p: r3(p) }); sonner(e, force, p); }
    function physique(h) {
      // le cap : un ressort amorti rejoint la consigne ; il donne une vitesse et une accélération franches
      if (S.source === 'doigt' && !S.main) { S.but += S.vit * h; S.vit *= Math.exp(-h * (Math.abs(S.vit) > 3 ? .42 : 1.1)); if (Math.abs(S.vit) < .55) { const q = Math.round(S.but / (PI / 2)) * PI / 2; S.but += (q - S.but) * (1 - Math.exp(-h * 1.6)); } }
      const wn = S.main ? 26 : S.demo ? 5 : 13; const al = born(wn * wn * (S.but - S.cap) - 2 * wn * S.w, -90, 90); S.w = born(S.w + al * h, -9, 9); const avant = S.cap; S.cap += S.w * h; S.al = al;
      // le bec : la couronne lancée égrène ce qui passe devant lui
      if (Math.abs(S.w) > .75 && !S.mode && S.joue) for (const e of E) { const a = tour(e.phi - avant), b = tour(e.phi - S.cap); if (Math.abs(a) < .5 && a * b <= 0 && a !== b) { if (Math.abs(S.w) > 3.4 && e.i % 2) continue; const f = born(.16 + Math.abs(S.w) * .075, .1, .72), ev = { type: 'choc', i: e.k, f: r3(f), p: .3, x: r3(-Math.sign(S.w) * (.5 + f)), z: -.4 }; if (!S.demo && ctx.noter) ctx.noter(ev); jouer(ev); } }
      const w2 = 17 * Math.tanh(S.w * S.w * RC / 60), at = 11 * Math.tanh(S.al * RC / 40), ve = S.vent, vm = S.ventM;
      for (const e of E) {
        const a = e.phi - S.cap, s = Math.sin(a), c = Math.cos(a), dev = lis(-.1, .75, c);
        // forces d'inertie de la couronne qui tourne (cap croissant : l'ancre va vers la gauche devant)
        let fx = S.gx + w2 * s + at * c, fz = S.gz + w2 * c - at * s, gxc = 0, gzc = 0; const raf = ve.f > .004 || vm.f > .004 ? .35 + 1.1 * bruit(S.t * 2.1 + e.phi * 2.2) * bruit(S.t * 5.3 + e.k * 3.7 + 9) : 0, v = (ve.f + vm.f) * raf * dev; if (v > 0) { const X = ve.f >= vm.f ? ve : vm; gxc = X.x * v * 34; gzc = X.z * v * 34; if (ve.f > .02 && dev > .3) e.actif = S.t + 5; } const souffle = .10 * Math.sin(S.t * .9 + e.phi * 3); fx += souffle * s; fz += souffle * c;
        const am = e.etouffe ? 9 : e.legere ? .55 : .32; let ax = -e.wb * e.bx - am * e.vbx + fx + gxc * .9 / e.mb, az = -e.wb * e.bz - am * e.vbz + fz + gzc * .9 / e.mb;
        if (e.tenu) { ax = (e.tenu.x - e.bx) * 500 - e.vbx * 42; az = (e.tenu.z - e.bz) * 500 - e.vbz * 42; } e.vbx += ax * h; e.vbz += az * h; e.bx += e.vbx * h; e.bz += e.vbz * h;
        e.vcx += (-e.wc * e.cx - .45 * e.vcx + fx + gxc) * h; e.vcz += (-e.wc * e.cz - .45 * e.vcz + fz + gzc) * h; e.cx += e.vcx * h; e.cz += e.vcz * h; { const l2 = e.Lc * .6, lc = Math.hypot(e.cx, e.cz); if (lc > l2) { e.cx *= l2 / lc; e.cz *= l2 / lc; e.vcx *= .5; e.vcz *= .5; } }
        const lim = e.Lb * .6, lb = Math.hypot(e.bx, e.bz); if (lb > lim) { e.bx *= lim / lb; e.bz *= lim / lb; const d = (e.vbx * e.bx + e.vbz * e.bz) / (lim * lim); if (d > 0) { e.vbx -= d * e.bx; e.vbz -= d * e.bz; } }
        // choc du battant et du corps
        const ox = e.cloche ? 0 : -s * e.off, oz = e.cloche ? 0 : -c * e.off; let dx = e.cx + ox - e.bx, dz = e.cz + oz - e.bz; const d = Math.hypot(dx, dz) || 1e-6, pen = e.cloche ? d - e.gap : e.som - d;
        if (pen > 0) { dx /= d; dz /= d; const sg = e.cloche ? 1 : -1, vr = ((e.vcx - e.vbx) * dx + (e.vcz - e.vbz) * dz) * sg; e.cx -= sg * dx * pen; e.cz -= sg * dz * pen; if (vr > 0) { const mb = e.mb, J = 1.55 * vr / (1 / mb + 1) * sg; e.vcx -= J * dx; e.vcz -= J * dz; e.vbx += J / mb * dx; e.vbz += J / mb * dz; if (vr > .22) heurt(e, born(Math.pow(vr / 6.2, .85), 0, .95), e.cloche ? .5 : .58); } }
      }
      // les voisins se cognent
      for (let k = 0; k < NE; k++) { if (k % NC === NC - 1) continue; const e = E[k], g = E[k + 1], ax = (Math.sin(g.phi - S.cap) - Math.sin(e.phi - S.cap)) * RC + g.bx - e.bx, az = (Math.cos(g.phi - S.cap) - Math.cos(e.phi - S.cap)) * RC + g.bz - e.bz, d = Math.hypot(ax, az) || 1e-6, som = Math.min(e.r + g.r, .5); if (d >= som) continue; const nx = ax / d, nz = az / d, p = (som - d) / 2, vr = (e.vbx - g.vbx) * nx + (e.vbz - g.vbz) * nz; e.bx -= nx * p; e.bz -= nz * p; g.bx += nx * p; g.bz += nz * p; if (vr > 0) { const J = vr * .8; e.vbx -= J * nx; e.vbz -= J * nz; g.vbx += J * nx; g.vbz += J * nz; if (vr > .25) { const f = born(Math.pow(vr / 7, .85), 0, .8); heurt(e, f, .8); heurt(g, f * .7, .8); } } }
      for (const v of [ve, vm]) if (S.t - (v.t || -9) > .09) v.f *= Math.exp(-h * 3.2);
    }

    /* ================================================================ les doigts */
    const doigts = new Map(), p3 = new T3.Vector3(), taille = () => (ctx.taille ? ctx.taille() : { l: innerWidth, h: innerHeight });
    const ecran = (x, y, z) => { const t = taille(); p3.set(x, y, z).project(cam); return { x: (p3.x * .5 + .5) * t.l, y: (.5 - p3.y * .5) * t.h }; };
    const ancre = (e) => { const a = e.phi - S.cap, x = Math.sin(a) * RC, z = Math.cos(a) * RC, y = -.14; return [x, C.position.y + y * CH - z * SH, y * SH + z * CH]; };
    const lieu = (e, u) => { const q = ancre(e), l = (e.fil + e.long * (u == null ? .5 : u)) / e.Lb; return { x: q[0] + e.bx * l, y: q[1] - e.fil - e.long * (u == null ? .5 : u), z: q[2] + e.bz * l }; };
    /** corps sous le doigt, parmi ceux qui sont devant */
    function sous(x, y, large) { let b = null, bd = 1e9; for (const e of E) { const c = Math.cos(e.phi - S.cap); if (c < .2) continue; const h = lieu(e, 0), l = lieu(e, 1), p = ecran(h.x, h.y, h.z), q = ecran(l.x, l.y, l.z); const u = born((y - p.y) / Math.max(1, q.y - p.y), 0, 1), dx = Math.abs(x - mel(p.x, q.x, u)), dy = Math.max(0, p.y - y, y - q.y), r = Math.max(large ? 26 : 22, e.r * S.px * 1.25); if (dx > r || dy > (large ? 34 : 18)) continue; const d = dx + dy * .7 + (1 - c) * 30; if (d < bd) { bd = d; b = { e, u }; } } return b; }
    const yCouronne = (x) => { const a = ecran(0, C.position.y - .14 * CH - RC * SH, RC * CH), b = ecran(RC, C.position.y - .14, 0), k = born((x - a.x) / Math.max(1, b.x - a.x), -1, 1); return a.y + (b.y - a.y) * (1 - Math.sqrt(1 - k * k)); };
    const posV = (v, i) => (i / (v.N - 1) - .5) * LARG, longV = (v, i) => { const r = P_(v, i) / P_(v, 0); return LV * r * r; }, AMP = .46;
    function pendule(v, i, a) { const L = longV(v, i), t = a * AMP; return { x: posV(v, i), y: YV - Math.cos(t) * L, z: Math.sin(t) * L, L }; }
    function perleSous(v, x, y) { let b = -1, bd = 1e9; const h = horloge(); for (let i = 0; i < v.N; i++) { const p = pendule(v, i, ecart(v, i, h)), q = ecran(p.x, p.y, p.z), dx = q.x - x, dy = q.y - y, d = S.vue === 1 ? Math.hypot(dx, dy) : Math.hypot(dx, dy * .55); if (d < bd) { bd = d; b = i; } } const pas = LARG / (v.N - 1) * S.px; return bd < Math.max(34, pas * .9) ? b : -1; }
    /** l'élongation qui met la perle i au plus près du doigt */
    function elongation(v, i, x, y) { let m = 0, md = 1e9; for (let k = -26; k <= 26; k++) { const a = k / 20, p = pendule(v, i, a), q = ecran(p.x, p.y, p.z), d = S.vue === 1 ? Math.abs(q.x - x) + .3 * Math.abs(q.y - y) : Math.abs(q.y - y); if (d < md) { md = d; m = a; } } return m; }
    const reculer = (da) => { S.but += da; if (S.source !== 'doigt') S.ref -= da * 180 / PI; };
    function doigt(type, id, x, y, t) {
      if (type === 'bas') {
        if (S.demo) arreterDemo(); S.joue = true; const d = { x, y, x0: x, y0: y, t, t0: t, h0: performance.now(), mode: 'air', bouge: 0, vx: 0, vy: 0 }; doigts.set(id, d);
        if (S.mode) { const v = S.vagues.get(0), i = v ? perleSous(v, x, y) : -1; if (i >= 0) { d.mode = 'perle'; d.i = i; d.arret = v.p[i].tenu != null; emettre({ type: 'prend', i, a: r3(ecart(v, i, horloge())) }); vibre(5); } else d.mode = 'anneau'; }
        else { const s = sous(x, y), yc = yCouronne(x); if (y < yc - 4 || (!s && y < yc + 10)) d.mode = 'anneau'; else if (s) { d.mode = 'corps'; d.e = s.e; d.u = s.u; } }
        if (d.mode === 'anneau') { S.main++; S.vit = 0; } return;
      }
      const d = doigts.get(id); if (!d) return; const dt = Math.max(1, t - d.t) / 1000;
      if (type === 'bouge') {
        const dx = x - d.x, dy = y - d.y, L = Math.hypot(dx, dy); d.bouge = Math.max(d.bouge, Math.hypot(x - d.x0, y - d.y0)); d.vx = mel(d.vx, dx / dt / S.px, .45); d.vy = mel(d.vy, dy / dt / S.px, .45);
        if (d.mode === 'anneau') { const da = -dx / S.px / (S.mode ? 3.4 : 2.7); reculer(da); d.va = mel(d.va || 0, da / dt, .4); d.tv = t; }
        else if (d.mode === 'perle') { const v = S.vagues.get(0); if (v && v.p[d.i] && d.bouge > 8 && (!d.te || t - d.te > 14)) { d.te = t; d.tire = true; emettre({ type: 'prend', i: d.i, a: r3(elongation(v, d.i, x, y)) }); } }
        else {
          if (d.mode === 'corps' && d.bouge > 9) { d.mode = 'air'; if (d.e.tenu) { d.e.tenu = null; emettre({ type: 'tient', i: d.e.k, on: 0 }); } frapper(d.e, d, d.u); d.dernier = d.e; }
          if (d.mode === 'air') { // la main traverse : chaque corps franchi reçoit le coup, et l'air qu'elle pousse
            const n = Math.min(16, Math.ceil(L / 14)); for (let k = 1; k <= n; k++) { const s = sous(d.x + dx * k / n, d.y + dy * k / n, true); if (s && s.e !== d.dernier) { d.dernier = s.e; frapper(s.e, d, s.u); } else if (!s) d.dernier = null; }
            const v = Math.hypot(d.vx, d.vy); if (v > 3 && (!d.tw || t - d.tw > 45)) { d.tw = t; jouer({ type: 'vent', x: r3(born(d.vx / v, -1, 1) * .8), z: r3(-.35 - .5 * Math.max(0, -d.vy / v)), f: r3(born((v - 2) / 26, 0, .85)) }); } }
        }
        d.x = x; d.y = y; d.t = t; return;
      }
      doigts.delete(id); const bref = t - d.t0 < 300 && d.bouge < 12;
      if (d.mode === 'anneau') { S.main = Math.max(0, S.main - 1); if (!S.main && S.source === 'doigt') S.vit = t - (d.tv || 0) < 70 ? born((d.va || 0) * 1.15, -9, 9) : 0; }
      else if (d.mode === 'corps') { if (d.e.tenu) { d.e.tenu = null; emettre({ type: 'tient', i: d.e.k, on: 0 }); } else if (type === 'haut') { const l = lieu(d.e), dir = x - ecran(l.x, l.y, l.z).x || 1; emettre({ type: 'choc', i: d.e.k, f: r3(.52 + .10 * Math.random()), p: r3(d.u), x: r3(-Math.sign(dir) * .5), z: -1.5 }); vibre(7); } }
      else if (d.mode === 'perle') { const v = S.vagues.get(0); if (v && v.p[d.i]) { if (d.tire) emettre({ type: 'rend', i: d.i, a: r3(v.p[d.i].tenu || 0) }); else if (!d.arret && bref) emettre({ type: 'prend', i: d.i, a: 0 }); /* elle attend : un second toucher la rend à la vague */ else emettre({ type: 'rend', i: d.i, a: 1, famille: 1 }); } }
    }
    function frapper(e, d, u) { const v = Math.hypot(d.vx, d.vy), f = born(.14 + v * .032, .12, .85); emettre({ type: 'choc', i: e.k, f: r3(f), p: r3(u), x: r3(born(d.vx * .10, -2.4, 2.4)), z: r3(-.5 - f) }); vibre(4); }

    /* ================================================================ capteurs */
    function capteurs(dt) {
      const K = LU.capteurs || ctx.capteurs; if (!K || !ctx.enMain || !ctx.enMain()) return; const vif = K.cap != null;
      if (vif && !S.verrou) { const abs = !!K.capAbsolu, src = abs ? 'boussole' : 'relatif'; if (S.source !== src) { if (S.ref == null || !abs || !S.refAbs) { S.ref = K.cap - S.but * 180 / PI; S.refAbs = abs; } S.source = src; S.vit = 0; } const c = (K.cap - S.ref) * PI / 180; if (!S.main) S.but += tour(c - S.but); } else if (S.source !== 'doigt') { S.source = 'doigt'; S.vit = 0; }
      const p = K.pente || { x: 0, y: 0 }, k = 1 - Math.exp(-dt * 6); S.gx += (born(p.x, -1, 1) * 5.5 - S.gx) * k; S.gz += (-born(p.y, -1, 1) * 4 - S.gz) * k; if (Math.hypot(p.x, p.y) > .22 && Math.hypot(p.x - (S.px0 || 0), p.y - (S.py0 || 0)) > .1) { S.px0 = p.x; S.py0 = p.y; for (const e of E) if (Math.cos(e.phi - S.cap) > .4) e.actif = S.t + 3; }
      const f = K.souffle || 0; S.souf = mel(S.souf, f, 1 - Math.exp(-dt * 12)); if (S.souf > .05) { S.ts = (S.ts || 0) + dt; if (S.ts > .05) { S.ts = 0; S.joue = true; jouer({ type: 'vent', x: r3(.25 * Math.sin(S.t * 1.3)), z: -1, f: r3(S.souf) }); } }
      if (K.secousse > .25 && S.t - (S.tSec || -9) > .35) { S.tSec = S.t; S.joue = true; for (const e of E) if (Math.cos(e.phi - S.cap) > .3) { e.actif = S.t + 5; e.vcx += (Math.random() - .5) * 7 * K.secousse; e.vcz += (Math.random() - .5) * 7 * K.secousse; } }
    }

    /* ================================================================ la démonstration */
    function partition() {
      const L = [], c = (t, i, f, x) => L.push([t, { type: 'choc', i, f, p: .5, x: x == null ? .5 : x, z: -1.1 }]);
      [[0, 1], [.45, 3], [.9, 4], [1.35, 6], [2.25, 4], [2.7, 3], [3.15, 5]].forEach((q, n) => c(q[0], q[1], .5 + .06 * (n % 3), n % 2 ? .6 : -.6)); L.push([4.2, { type: 'vent', x: .4, z: -.8, f: .55 }], [4.6, { type: 'vent', x: .4, z: -.8, f: .7 }], [5.0, { type: 'vent', x: -.3, z: -.9, f: .5 }]);
      L.push([7.2, { type: 'tourne', a: PI / 2 }]); [[8.8, 7], [8.8, 11], [9.25, 9], [9.7, 10], [10.15, 12], [10.6, 8], [10.6, 13], [11.5, 11], [11.95, 9]].forEach((q) => c(q[0], q[1], .58)); L.push([12.8, { type: 'tourne', a: PI }]); [[14.4, 14], [15, 18], [15.6, 16], [15.6, 19], [16.6, 20], [17.2, 17]].forEach((q) => c(q[0], q[1], .55)); L.push([17.8, { type: 'vent', x: -.4, z: -.8, f: .5 }], [18.2, { type: 'vent', x: .4, z: -.8, f: .5 }], [19.8, { type: 'tourne', a: 1.5 * PI }]);
      for (let i = 0; i < 7; i++) c(21.6 + i * .11, 21 + i, .3 + i * .05, .8); for (let i = 0; i < 7; i++) c(22.9 + i * .10, 27 - i, .5 - i * .03, -.8); L.push([24.4, { type: 'tourne', a: 1.5 * PI + .1, v: 6.4 }], [30.5, { type: 'tourne', a: 0, ici: 1 }], [32, { type: 'fin' }]); return L.sort((a, b) => a[0] - b[0]);
    }
    function demo() { if (S.demo) { arreterDemo(); return false; } S.joue = true; if (S.mode) { jouer({ type: 'lache', N: S.N, T: S.T, c: S.sect }); return true; } S.demo = { L: partition(), i: 0, t0: horloge() + .6 }; S.but = Math.round(S.but / DPI) * DPI; S.demo.a = S.but; S.vit = 0; return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; S.vent.f = 0; S.vit = 0; }
    function avancerDemo() { const D = S.demo; if (!D) return; const h = horloge(); while (D.i < D.L.length && D.L[D.i][0] + D.t0 < h) { const e = Object.assign({ demo: 1 }, D.L[D.i++][1]); if (e.type === 'tourne') e.a = e.ici ? Math.round(S.but / DPI) * DPI : e.a + D.a; jouer(e); } if (D.i >= D.L.length) S.demo = null; }

    /* ================================================================ image */
    const m4 = new T3.Matrix4(), q4 = new T3.Quaternion(), qY = new T3.Quaternion(), u3 = new T3.Vector3(), s3 = new T3.Vector3(), Y = new T3.Vector3(0, 1, 0), pos = new T3.Vector3(), colA = new T3.Color(), colB = new T3.Color(), nulle = new T3.Matrix4().makeScale(0, 0, 0);
    const poserFil = (mesh, i, ax, ay, az, bx, by, bz) => { u3.set(ax - bx, ay - by, az - bz); const l = u3.length() || 1e-6; q4.setFromUnitVectors(Y, u3.multiplyScalar(1 / l)); m4.compose(pos.set(ax, ay, az), q4, s3.set(1, l, 1)); mesh.setMatrixAt(i, m4); };
    function dessinerCouronne(dt) {
      R.rotation.y = -S.cap; for (const e of E) {
        const q = ancre(e), a = e.phi - S.cap, L = e.Lb, dx = e.bx, dz = e.bz, dy = -Math.sqrt(Math.max(.01, L * L - dx * dx - dz * dz)); u3.set(-dx / L, -dy / L, -dz / L); q4.setFromUnitVectors(Y, u3); qY.setFromAxisAngle(Y, a); const kx = q[0] + dx / L * e.fil, ky = q[1] + dy / L * e.fil, kz = q[2] + dz / L * e.fil; q4.multiply(qY); m4.compose(pos.set(kx, ky, kz), q4, s3.set(e.sx, e.sy, e.sx)); inst[e.lot].setMatrixAt(e.j, m4); m4.compose(pos, q4, s3.set(1, 1, 1)); crochets.setMatrixAt(e.k, m4); m4.compose(pos.set(q[0], q[1] + .02, q[2]), qY, s3); anneaux.setMatrixAt(e.k, m4); poserFil(fils, e.k * 2, q[0], q[1] - .06, q[2], kx, ky + .05, kz);
        const ox = e.cloche ? 0 : -Math.sin(a) * e.off, oz = e.cloche ? 0 : -Math.cos(a) * e.off, Lc = e.Lc, cy = -Math.sqrt(Math.max(.01, Lc * Lc - e.cx * e.cx - e.cz * e.cz)), bx = q[0] + ox + e.cx, by = q[1] + cy, bz = q[2] + oz + e.cz; poserFil(fils, e.k * 2 + 1, q[0] + ox * .8, q[1] + .02, q[2] + oz * .8, bx, by, bz); u3.set(q[0] + ox * .8 - bx, q[1] - by, q[2] + oz * .8 - bz).normalize(); q4.setFromUnitVectors(Y, u3); m4.compose(pos.set(bx, by, bz), q4, s3.setScalar(e.rb)); battants.setMatrixAt(e.k, m4); e.eclat *= Math.exp(-dt * 5);
      }
      for (const n in inst) inst[n].instanceMatrix.needsUpdate = true; crochets.instanceMatrix.needsUpdate = anneaux.instanceMatrix.needsUpdate = fils.instanceMatrix.needsUpdate = battants.instanceMatrix.needsUpdate = true;
    }
    let formeV = '';
    function dessinerVague(dt) {
      let v = S.vagues.get(0); if (!v) for (const w of S.vagues.values()) v = w; if (!v) { if (!S.repos || S.repos.N !== S.N || S.repos.T !== S.T) { S.repos = vague('r', {}); S.vagues.delete('r'); S.repos.ch = 0; } v = S.repos; } const h = horloge(), sig = v.N + '/' + v.T, c = v.ch ? v.c : S.sect;
      if (sig !== formeV) { formeV = sig; const P = []; for (let i = 0; i < v.N; i++) { colA.setHSL(modp(.60 - .70 * i / (v.N - 1), 1), .90, .52); teintes.setXYZ(i, colA.r, colA.g, colA.b); for (let k = 0; k < NTR; k++) cTr.setXYZ(i * NTR + k, colA.r, colA.g, colA.b); P.push([posV(v, i), YV - longV(v, i) - .46, 0]); } teintes.needsUpdate = cTr.needsUpdate = true; if (rail) { V.remove(rail); rail.geometry.dispose(); } P.unshift([P[0][0] - .28, P[0][1] - .01, 0]); P.push([P[P.length - 1][0] + .28, P[P.length - 1][1] + .02, 0]); rail = ombrer(new T3.Mesh(F.tube(P, .028, { seg: 80, tour: 8, bouts: true }), laiton)); V.add(rail); }
      const pas = LARG / (v.N - 1), rP = Math.min(.155, pas * .40), k0 = Math.min(1, pas / .26); trainee.material.uniforms.uP.value = rP * 2.6 * S.px * (S.d || 10);
      for (let i = 0; i < NMAX; i++) {
        if (i >= v.N) { perles.setMatrixAt(i, nulle); filsV.setMatrixAt(i * 2, nulle); filsV.setMatrixAt(i * 2 + 1, nulle); poteaux.setMatrixAt(i, nulle); resG.forEach((g) => g.setMatrixAt(i, nulle)); for (let k = 0; k < NTR; k++) aTr.setX(i * NTR + k, 0); continue; }
        const p = v.p[i], a = ecart(v, i, h), q = pendule(v, i, a); if (h >= p.t0 || p.tenu != null) p.der = a; if (p.flash && h >= p.flash) { p.ecl = .55 + p.ff; p.res = 1; p.flash = 0; } p.ecl = (p.ecl || 0) * Math.exp(-dt * 4.2); p.res = (p.res || 0) * Math.exp(-dt * 7); ecl.setX(i, p.ecl + (p.tenu != null && p.tenu !== 0 ? .3 : 0));
        m4.compose(pos.set(q.x, q.y, q.z), q4.identity(), s3.setScalar(rP)); perles.setMatrixAt(i, m4); const e = Math.min(.09, pas * .32); poserFil(filsV, i * 2, q.x - e, YV + .02, 0, q.x, q.y + rP * .8, q.z); poserFil(filsV, i * 2 + 1, q.x + e, YV + .02, 0, q.x, q.y + rP * .8, q.z);
        const yb = YV - q.L - rP - .055 - (c === 0 ? .20 : c === 2 ? .36 : .03) * k0 - p.res * .02; resG.forEach((g, n) => { if (n !== c) { g.setMatrixAt(i, nulle); return; } m4.compose(pos.set(q.x, yb, 0), q4.setFromAxisAngle(u3.set(1, 0, 0), p.res * .06 * Math.sin(h * 40)), s3.setScalar(k0)); g.setMatrixAt(i, m4); }); poserFil(poteaux, i, q.x, yb, 0, q.x, YV - q.L - .46, 0);
        for (let k = 0; k < NTR; k++) { const j = i * NTR + k, w = pendule(v, i, h - k * .032 < p.t0 || p.tenu != null ? a : ecart(v, i, h - k * .032)); pTr.setXYZ(j, w.x, w.y, w.z); aTr.setX(j, (1 - k / NTR) * (.42 + p.ecl * .7)); } }
      for (const g of [perles, filsV, poteaux, ...resG]) g.instanceMatrix.needsUpdate = true; ecl.needsUpdate = pTr.needsUpdate = aTr.needsUpdate = true; resG.forEach((g, n) => { g.visible = n === c; });
      const court = v.t0 > 0 && S.vagues.has(v.ch || 0), u = court ? modp((h - v.t0) / v.T, 1) : 0; temps.position.set(mel(-LARG / 2, LARG / 2, h < v.t0 ? 0 : u) * .92, YV + .275, 0); const r = [1, .5, 1 / 3, 2 / 3, 0].reduce((m, w) => Math.max(m, 1 - Math.min(1, Math.abs(u - w) * v.T / 1.2)), 0); lueurT.position.copy(temps.position); lueurT.material.opacity = .25 + .75 * r; lueurT.scale.setScalar(.45 + .7 * r);
      // la barre qui les rassemble, puis s'efface
      barre.visible = court && h - v.t0 < .4; if (barre.visible) { if (h < v.t0) { const q = pendule(v, 0, ecart(v, 0, h)), k = (.62) / q.L; barre.position.set(0, YV - (YV - q.y) * k, q.z * k - .05); } else barre.position.y -= dt * 4.2, barre.position.z -= dt * 1.5; }
    }
    const kV = [[0, .42], [1.12, .30], [0, .88]];
    let lt = null;
    function cadre() { const t = taille(), petit = t.h < 520, m = S.fm; lt = { l: t.l, h: t.h };
      const a = A.cadrer(cam, t, petit ? [-3.5, -.02, 3.5, 3.95] : [-3.6, -.22, 3.6, 4.25], { haut: petit ? 50 : 66, bas: petit ? 14 : 34, gauche: petit ? 12 : 20, droite: petit ? 76 : 92 }, { incline: .16 }), pA = cam.position.clone(), tA = new T3.Vector3(a.cx, a.cy, 0); S.px = a.px; S.d = a.d; let tB = tA, pB = pA, pxB = a.px;
      if (m > 0) { const b = A.cadrer(cam, t, petit ? [-3.5, .55, 3.5, 4.2] : [-3.6, .1, 3.6, 4.5], { haut: petit ? 50 : 72, bas: petit ? 58 : 76, gauche: petit ? 24 : 40, droite: petit ? 80 : 92 }, { incline: 0 }); const az = S.fv[0], el = S.fv[1], d = b.d * (1 + .12 * Math.sin(el)) * mel(1, .9, Math.abs(az) / 1.2); tB = new T3.Vector3(b.cx * Math.cos(az), mel(b.cy, 2.95, .6), 0); pB = new T3.Vector3(tB.x + Math.sin(az) * Math.cos(el) * d, tB.y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); pxB = b.px; }
      const w = m * m * (3 - 2 * m); cam.position.lerpVectors(pA, pB, w); cam.up.set(0, 1, 0); cam.lookAt(tA.lerp(tB, w)); cam.near = 1; cam.far = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); S.px = mel(a.px, pxB, w); }
    function decorer(dt) {
      uD.uT.value = (uD.uT.value + dt) % 2000; if (S.t > 1.5 || fonds.every((t) => t.image && t.image.width > 1)) uD.uReveil.value = Math.min(1, uD.uReveil.value + dt * 1.5); const q = S.cap / (PI / 2), k = Math.floor(q), f = q - k; uD.uA.value = fonds[modp(k, 4)]; uD.uB.value = fonds[modp(k + 1, 4)];
      const im_ = fonds[0].image, ai = im_ && im_.width > 1 ? im_.width / im_.height : 1.5, a = cam.aspect || 1.6, z = .93; let sx = z, sy = z; if (a > ai) sy = z * ai / a; else sx = z * a / ai; const ecartI = 1.38, bal = Math.sin(uD.uT.value * .07) * .006, y0 = .56 - sy / 2 + (1 - sy) * .0; uD.uXA.value.set(sx, sy, .5 - sx / 2 + f * ecartI + bal, Math.min(1 - sy, y0)); uD.uXB.value.set(sx, sy, .5 - sx / 2 + (f - 1) * ecartI + bal, Math.min(1 - sy, y0));
      const c1 = COTES[modp(k, 4)], c2 = COTES[modp(k + 1, 4)], w = lis(.25, .75, f); cle.color.lerpColors(colA.setHex(c1.jour), colB.setHex(c2.jour), w); sc.fog.color.lerpColors(colA.setHex(c1.brume), colB.setHex(c2.brume), w); contre.color.copy(cle.color); sc.environmentRotation.y = S.cap; uD.uLum.value = mel(.80, .58, S.fm);
      const s = modp(Math.round(q), 4); if (s !== S.cote) { S.cote = s; if (S.joue && !S.dits[s] && ctx.annoncer && (!ctx.enMain || ctx.enMain())) { S.dits[s] = 1; ctx.annoncer(COTES[s].nom); } if (S.source !== 'doigt' && S.joue) vibre(10); } S.sect = s;
    }
    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; capteurs(dt); avancerDemo();
      // un doigt posé sur un corps, sans bouger, l'étouffe et le tient
      for (const d of doigts.values()) if (d.mode === 'corps' && !d.e.tenu && performance.now() - d.h0 > 300 && d.bouge < 9) { d.e.tenu = { x: d.e.bx, z: d.e.bz }; emettre({ type: 'tient', i: d.e.k, on: 1 }); }
      S.seau = Math.min(8, S.seau + dt * 13); reste += dt; let n = 0; while (reste >= PAS && n < 88) { physique(PAS); reste -= PAS; n++; } if (n === 88) reste = 0;
      const h = horloge(); for (const v of S.vagues.values()) frapperVague(v, h);
      S.fm = born(S.fm + (S.mode ? dt : -dt) / 1.1, 0, 1); const c = kV[S.vue], k = 1 - Math.exp(-dt * 2.6); S.fv[0] += (c[0] + .05 * Math.sin(S.t * .13) - S.fv[0]) * k; S.fv[1] += (c[1] + .03 * Math.sin(S.t * .17) - S.fv[1]) * k; const T = taille(); if (!lt || lt.l !== T.l || lt.h !== T.h || S.fm > 0 || S.cad) { S.cad = S.fm > 0; cadre(); }
      const e = S.fm * S.fm * (3 - 2 * S.fm), vu = S.fm < 1; C.position.y = YC + e * 6; C.visible = vu; V.visible = S.fm > 0; V.position.y = -(1 - e) * 5.5; for (const q in inst) inst[q].visible = vu; crochets.visible = anneaux.visible = fils.visible = battants.visible = vu; if (vu) dessinerCouronne(dt); if (S.fm > 0) dessinerVague(dt);
      for (const o of halos) { const v = o.userData.v; if (v > .01) { o.visible = true; o.material.opacity = v * .8; o.scale.setScalar((o.userData.t || .5) * (1.6 - .6 * v)); o.userData.v = v * Math.exp(-dt * 6.5); } else o.visible = false; }
      const vf = S.vent.f, vv = vf > .03 ? voixVent() : vVent; if (vv && (vf > .01 || S.vs)) { S.vs = vf > .01; vv.regler({ souffle: S.vs ? r3(vf * .55) : 0, hauteur: .35 + .3 * vf }); }
      decorer(dt); poudre.maj(dt, vf * 1.4); if (S.t - S.vuT > .25) { S.vuT = S.t; menu(); }
    }

    /* ================================================================ les petits boutons */
    let barreB = null; const B = {};
    if (ctx.racine && document.createElement) {
      barreB = document.createElement('div'); barreB.style.cssText = 'position:absolute;right:98px;bottom:24px;display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:nowrap'; ctx.racine.appendChild(barreB);
      const bouton = (n, texte, f, aria) => { const b = (B[n] = document.createElement('button')); b.type = 'button'; b.className = 'lu-petit'; b.textContent = texte; b.style.minHeight = '44px'; b.style.minWidth = '44px'; b.style.whiteSpace = 'nowrap'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', () => { if (S.demo) arreterDemo(); f(); menu(); }); barreB.appendChild(b); };
      bouton('ici', 'Recentrer', () => { const K = LU.capteurs; S.but = Math.round(S.but / DPI) * DPI; S.vit = 0; if (K && K.cap != null) S.ref = K.cap; });
      bouton('verrou', 'Tenir le cap', () => { S.verrou = !S.verrou; if (S.verrou) { S.source = 'doigt'; S.vit = 0; S.but = Math.round(S.but / (PI / 2)) * PI / 2; } });
      bouton('moins', '−', () => regle(S.N - 1, S.T), 'Une perle de moins'); bouton('nombre', '15', () => regle(S.N >= 24 ? 8 : S.N >= 19 ? 24 : S.N >= 15 ? 19 : S.N >= 11 ? 15 : 11, S.T), 'Nombre de perles'); bouton('plus', '+', () => regle(S.N + 1, S.T), 'Une perle de plus');
      bouton('cycle', '48 s', () => regle(S.N, S.T < 25 ? 32 : S.T < 40 ? 48 : S.T < 60 ? 70 : 20), 'Durée du cycle'); bouton('vue', 'Vue', () => { S.vue = (S.vue + 1) % 3; }, 'Changer de point de vue'); bouton('lache', 'Lâcher ensemble', () => emettre({ type: 'lache', N: S.N, T: S.T, c: S.sect }));
      bouton('mode', 'La vague', () => basculer(S.mode ? 0 : 1));
    }
    function regle(N, T) { S.N = born(N, 8, 24); S.T = T; emettre({ type: 'lache', N: S.N, T: S.T, c: S.sect }); }
    function basculer(m) { S.mode = m; S.vit = 0; S.joue = true; for (const e of E) e.actif = -9; if (m) { emettre({ type: 'lache', N: S.N, T: S.T, c: S.sect }); if (!S.ditV && ctx.annoncer) { S.ditV = 1; ctx.annoncer('Touche une perle : elle attend. Retouche-la : elle repart avec les autres.'); } } else emettre({ type: 'arrete' }); }
    function menu() { if (!barreB) return; const m = !!S.mode, capt = S.source !== 'doigt' || S.verrou, petit = taille().l < 900; const voir = (n, o) => { const d = o ? '' : 'none'; if (B[n].style.display !== d) B[n].style.display = d; }, dire = (n, x) => { if (B[n].textContent !== x) B[n].textContent = x; };
      voir('ici', !m && capt); voir('verrou', !m && capt); dire('verrou', S.verrou ? 'Suivre la boussole' : 'Tenir le cap'); for (const n of ['nombre', 'cycle', 'vue', 'lache']) voir(n, m); voir('moins', m && !petit); voir('plus', m && !petit); dire('nombre', S.N + ' perles'); dire('cycle', S.T + ' s'); dire('vue', ['De face', 'De côté', 'De haut'][S.vue]); dire('lache', petit ? 'Lâcher' : 'Lâcher ensemble'); dire('mode', m ? 'La couronne' : 'La vague'); dire('ici', S.source === 'boussole' ? 'Boussole : la porcelaine ici' : 'Relatif : la porcelaine ici'); }
    cadre(); menu(); dessinerCouronne(0);

    return {
      doigt, jouer, demo, dessiner, taille: cadre,
      etat: () => ({ ref: S.refAbs && S.ref != null ? r3(S.ref) : null, N: S.N, T: S.T, vue: S.vue }),
      poser(e) { if (S.prefs || !e) return; S.prefs = true; if (typeof e.ref === 'number') { S.ref = e.ref; S.refAbs = true; } S.N = born(Math.round(+e.N) || 15, 8, 24); S.T = born(+e.T || 48, 20, 70); S.vue = born(e.vue | 0, 0, 2); },
      quitter() { arreterDemo(); doigts.clear(); S.main = 0; S.vit = 0; for (const e of E) { e.tenu = null; e.actif = -9; } jouer({ type: 'relacher', chaise: 0 }); if (vVent) vVent.regler({ souffle: 0 }); S.mode = 0; },
      debug: { S, E, COTES, ecran, lieu, sous, ecart, pendule, basculer, posV, P_, horloge, yCouronne },
    };
  }

  /** miniature de l'accueil */
  function maquette(T, at) {
    const F = at.formes, g = new T3.Group(), d = new T3.Group(); d.position.y = .74; d.rotation.x = .22; g.add(d); const o = (geo, m, p) => { const q = new T3.Mesh(geo, m); q.castShadow = q.receiveShadow = true; (p || g).add(q); return q; }, L = [], W = [], Cu = [], Bo = [], Po = [], Sh = [];
    o(F.tour([[.52, .025], [.60, .025], [.61, 0], [.60, -.025], [.52, -.025], [.52, .025]], { seg: 32 }), at.matieres.noyer({ ech: 2 }), d); for (let k = 0; k < 4; k++) { const a = (k + .5) * PI / 2; W.push(F.tube([[Math.sin(a) * .2, .02, Math.cos(a) * .2], [Math.sin(a) * .56, 0, Math.cos(a) * .56]], .02, { seg: 3, tour: 5 })); } W.push(F.tour([[0, -.01], [.25, -.01], [.26, .04], [.2, .045]], { seg: 24 })); o(F.fusion(W), at.matieres.noyer({ ech: 2 }), d);
    o(F.tour([[0, .046], [.21, .044]], { seg: 24 }), at.matieres.nacre({ iris: .4, ech: 4 }), d); o(F.pose(etoile(4, .18, .035, .012), [0, .046, 0]), at.matieres.or({}), d);
    L.push(F.pose(new T3.TorusGeometry(.615, .010, 4, 30), [0, .74, 0], [PI / 2 + .22, 0, 0]), F.pose(new T3.CylinderGeometry(.008, .008, .34, 5), [0, .95, 0])); for (let k = 0; k < 20; k++) { const c = k / 5 | 0, i = k % 5, a = c * PI / 2 + (i - 2) * .26, x = Math.sin(a) * .56, z = Math.cos(a) * .56, y = .74 - z * .22 - .03, l = .42 - i * .035; L.push(F.pose(new T3.CylinderGeometry(.004, .004, .06, 3), [x, y - .02, z])); if (c === 0) Po.push(F.pose(new T3.LatheGeometry([[0, 0], [.035, -.01], [.05, -.08], [.075, -.13]].reverse().map((p) => new T3.Vector2(p[0], p[1])), 10), [x, y - .05, z], null, 1.05 - i * .06)); else if (c === 1) Bo.push(F.pose(new T3.BoxGeometry(.055, l, .018), [x, y - .05 - l / 2, z], [0, a, 0])); else if (c === 2) Cu.push(F.pose(new T3.CylinderGeometry(.022, .022, l, 8), [x, y - .05 - l / 2, z])); else Sh.push(F.pose(new T3.SphereGeometry(.05, 8, 6), [x, y - .10 - (i % 2) * .05, z], [0, a, 0], [1, 1.1, .45])); }
    o(F.fusion(L), at.matieres.laiton({})); o(F.fusion(Bo), at.matieres.noyer({ fil: 'y', ech: 3, teinte: 0xf0b48c })); o(F.fusion(Cu), at.matieres.cuivre({ patine: .15 })); o(F.fusion(Po), new T3.MeshStandardMaterial({ color: 0xf0eee6, roughness: .15, side: T3.DoubleSide })); o(F.fusion(Sh), new T3.MeshStandardMaterial({ color: 0xf0c0a8, roughness: .35 })); return g;
  }
  const preparer = [() => porcelaineTexture(), (rendu) => rendu && environnement(rendu)];
  LU.instruments.push({ maquette, preparer, id: 'carillon', nom: 'Le Carillon des vents', geste: 'Tourne sur toi-même : chaque côté de la pièce a son timbre. Souffle, touche, ou fais tourner la couronne.', capteurs: ['mouvement', 'micro'], raisons: { micro: { titre: 'Souffler sur le carillon', raison: 'Le micro sent ton souffle, et le vent fait balancer les battants.', sans: 'Sans lui, balaie les cloches du doigt : la main fait du vent aussi.' } }, creer });
})();
