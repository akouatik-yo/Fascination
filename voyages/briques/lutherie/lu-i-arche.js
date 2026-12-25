/* La Lutherie impossible · L'Arche invisible.
   Un arbre-harpe tend onze cordes, six à sa branche, cinq entre deux mains de laiton ; ailleurs, les cordes se tendent entre tes doigts.
   Entrées (doigt, capteurs) → événements JSON → jouer(evt) → état des cordes → son (LU.son) et dessin. Rien d'autre ne sonne ni ne bouge. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const T3 = window.THREE, A = LU.atelier;
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000;
  const MODES = 12, PTS = 44, MAXI = 26, NOEUDS = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4], LIBRES = 8;
  const XS = [-1.90, -1.53, -1.16, -.79, -.42, -.05], PREMIER = -2;       // degré de la première corde

  /* ================================================================ les mains : une paume et cinq doigts articulés */
  function lesMains(mat, mat2, sc) {
    const F = A.formes, base = LU.modeles.paume.bases, mats = [], M4 = new T3.Matrix4(), SYM = new T3.Matrix4().makeScale(-1, 1, 1);
    const char = F.tour([[0, -.5], [.66, -.5], [.80, -.44], [.84, -.34], [1, -.30], [1, .30], [.84, .34], [.80, .44], [.66, .5], [0, .5]], { seg: 11 });
    // pouce, index, majeur, annulaire, auriculaire : [base, écart, longueurs, grosseur, pli]
    const D = [[4, .92, [.250, .235, .235], .108, .26], [0, .37, [.330, .225, .195], .097, .44], [1, .09, [.355, .245, .205], .100, .34], [2, -.19, [.335, .235, .200], .096, .30], [3, -.47, [.285, .200, .180], .087, .24]];
    const parts = { phalange: [], bout: [], char: [] };
    const faire = (haut) => {
      const g = new T3.Group(), pa = new T3.Mesh(F.sculpte('paume'), mat); pa.castShadow = pa.receiveShadow = true; g.add(pa);
      const doigts = D.map(([b, ecart, L, gr, pli]) => {
        const f = new T3.Group(); f.position.set(...base[b]); f.rotation.z = -ecart; if (b === 4) f.rotation.y = -.5; g.add(f); const os = []; let p = f;
        for (let k = 0; k < 3; k++) {
          const n = new T3.Object3D(); if (k) n.position.y = L[k - 1]; p.add(n); const s = gr * (1 - .09 * k), m = new T3.Object3D(); m.scale.set(s / .285, L[k] / (k === 2 ? 1 : 1.0), s / .285); n.add(m); parts[k === 2 ? 'bout' : 'phalange'].push(m);
          const c = new T3.Object3D(); c.rotation.z = Math.PI / 2; c.scale.set(s * .70, s * 1.72, s * .70); n.add(c); parts.char.push(c); os.push(n); p = n;
        }
        const bout = new T3.Object3D(); bout.position.y = L[2] * .97; p.add(bout); return { os, bout, pli, tire: 0, vit: 0, val: 0 };
      });
      g.rotation.y = Math.PI; const ext = new T3.Group(); ext.add(g); if (haut) ext.scale.y = -1; sc.add(ext);
      // le poignet : manchon tourné
      const m = new T3.Mesh(F.tour([[.05, -.20], [.098, -.20], [.108, -.185], [.108, -.15], [.095, -.135], [.092, -.06], [.104, -.045], [.112, -.02], [.104, .005], [.06, .01]], { seg: 28 }), mat2); m.castShadow = true; g.add(m);
      return { groupe: ext, doigts, plier(dt) { for (const d of doigts) { d.vit += (d.tire * 26 - d.vit * 9 - d.val * 160) * dt; d.val = born(d.val + d.vit * dt, -.25, .3); const q = d.pli + d.val; d.os[0].rotation.x = q * .5; d.os[1].rotation.x = q * 1.1; d.os[2].rotation.x = q * .9; } } };
    };
    const mains = [faire(true), faire(false)], inst = Object.entries(parts).map(([n, L]) => { const m = new T3.InstancedMesh(n === 'char' ? char : F.sculpte(n), n === 'char' ? mat2 : mat, L.length); m.castShadow = n !== 'char'; m.receiveShadow = true; m.frustumCulled = false; sc.add(m); return [m, L]; });
    // une main est le miroir de l'autre ; les os étant symétriques, on les retourne pour garder leurs faces du bon côté
    mains.poser = () => { for (const [m, L] of inst) { L.forEach((o, i) => { M4.copy(o.matrixWorld); if (M4.determinant() < 0) M4.multiply(SYM); m.setMatrixAt(i, M4); }); m.instanceMatrix.needsUpdate = true; } };
    return mains;
  }

  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, M = A.matieres, F = A.formes, mod = LU.modeles.arbre;
    const lum = A.lumieres(ctx, 'foret', { ombre: 3.9, cible: [-1.2, 2.3, 0] }); lum.cle.shadow.autoUpdate = false; lum.cle.shadow.needsUpdate = true;
    const decor = A.decor(ctx, 'foret', { zoom: 1.04, y: .47, x: .5, lumiere: .86, flou: 1.7 }), lucioles = A.poussiere(46, [-4.5, .3, -3, 6, 5, 1.6], 0xffcf7a, 90); sc.add(lucioles.points);
    const uFlex = { value: new T3.Vector3() }, flexion = { dec: 'uniform vec3 uFlex;', pos: '\n#ifdef CLE\n{float q=aK.z;transformed+=uFlex*q*q;}\n#endif\n' };

    /* ---- l'arbre */
    const arbre = new T3.Group(); sc.add(arbre);
    const tronc = new T3.Mesh(F.sculpte('arbre'), M.racine({ vertex: flexion, uniformes: { uFlex }, id: 'flex' })); tronc.receiveShadow = true; arbre.add(tronc);
    /* l'ombre du tronc vient d'une silhouette bien plus légère, invisible à l'écran */
    const troncOmbre = new T3.Mesh(F.sculpte('arbreOmbre'), new T3.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); troncOmbre.castShadow = true; troncOmbre.onBeforeShadow = () => { troncOmbre.geometry.setDrawRange(0, Infinity); }; troncOmbre.onBeforeRender = () => { troncOmbre.geometry.setDrawRange(0, 0); }; arbre.add(troncOmbre);
    const mousse = new T3.Mesh(F.sculpte('mousse'), M.mousse({ cle: true })); mousse.receiveShadow = true; arbre.add(mousse);
    const laiton = M.laiton({ cle: true, patine: .55 }), laitonSimple = M.laiton({ patine: .35 });
    const flexNacre = { dec: 'uniform vec3 uFlex;', pos: '\n{float q=clamp((position.y-1.2)/3.6*.42+max(0.,position.x+2.6)/3.7*.58,0.,1.);transformed+=uFlex*q*q;}\n' };
    const nacre = new T3.Mesh(F.sculpte('nacre'), M.nacre({ vertex: flexNacre, uniformes: { uFlex }, id: 'flexn', iris: .5 })); nacre.receiveShadow = true; nacre.material.side = T3.DoubleSide; arbre.add(nacre);
    const tiges = new T3.Mesh(F.fusion(LU.modeles.nacre.tiges.map((t) => F.tube(t, (q) => .013 * (1 - .55 * q), { seg: 70, tour: 6 }))), M.or({ vertex: flexNacre, uniformes: { uFlex }, id: 'flexn' })); arbre.add(tiges);
    const sol = A.solOmbre(16, 7, .62); sol.position.y = .012; sc.add(sol); const o1 = A.ombreContact(2.5, 1.25, .95); o1.position.set(-2.6, .006, .05); const o2 = A.ombreContact(2.6, .8, .85); o2.position.set(-.4, .008, 0); sc.add(o1, o2);

    /* ---- les rameaux et leurs feuilles, qui bougent au vent */
    const feuille = (() => { const g = new T3.PlaneGeometry(1, 1, 8, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .5, y = p.getY(i); p.setXYZ(i, x, y * .82, -.55 * x * x * .5 + Math.abs(y) * .32); } g.computeVertexNormals(); return g; })();
    const mFeuille = new T3.MeshStandardMaterial({ map: A.texture('lu-feuille', { bord: true }), alphaTest: .5, side: T3.DoubleSide, roughness: .5, emissive: 0x4a6a10, emissiveIntensity: .35 }); mFeuille.emissiveMap = mFeuille.map;
    const LF = []; mod.rameaux.forEach(([p, d], r) => { const P = new T3.Vector3(...p), D = new T3.Vector3(...d), n = [7, 5, 5][r], L = [.30, .30, .22][r], pts = []; for (let i = 0; i < 5; i++) pts.push(P.clone().addScaledVector(D, L * i / 4).add(new T3.Vector3(.05 * Math.sin(i * 1.7), .03 * i, .04 * Math.sin(i * 2.3)))); const tw = new T3.Mesh(F.tube(pts, (q) => .026 * (1 - .75 * q), { seg: 16, tour: 7 }), M.noyer({ ech: 2 })); tw.castShadow = true; arbre.add(tw);
      for (let i = 0; i < n; i++) { const c = pts[Math.min(4, 1 + ((i * 4 / n) | 0) + (i === n - 1 ? 1 : 0))], cote = i % 2 ? 1 : -1; LF.push({ p: c.clone(), e: [.34, .30, .27][r] * (.75 + .5 * ((i * .618) % 1)), a: Math.atan2(D.y, D.x) + (i === n - 1 ? 0 : cote * (.65 + .3 * ((i * .37) % 1))), i: i * 1.7 + r * 3, x: -.35 + .5 * ((i * .73) % 1), y: cote * .3 }); } });
    const feuilles = new T3.InstancedMesh(feuille, mFeuille, LF.length); feuilles.castShadow = true; feuilles.frustumCulled = false; arbre.add(feuilles); const mat4 = new T3.Matrix4(), quat = new T3.Quaternion(), eul = new T3.Euler(), v3 = new T3.Vector3(), e3 = new T3.Vector3();

    /* ---- les deux mains et leurs bras à compas */
    const mains = lesMains(laiton, laitonSimple, sc), REPOS = [new T3.Vector3(1.02, 3.96, .10), new T3.Vector3(1.0, .80, .10)]; mains.forEach((m, i) => { m.groupe.position.copy(REPOS[i]); m.plier(0); });
    const barre = (a, b, l) => { const L = a.distanceTo(b), s = new T3.Shape(), r = l / 2; s.absarc(0, 0, r, Math.PI / 2, 1.5 * Math.PI); s.lineTo(L, -r); s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2); const g = F.extrusion(s, { ep: .035, biseau: .008 }), m = new T3.Mesh(g, laitonSimple); m.position.copy(a); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); m.castShadow = m.receiveShadow = true; return m; };
    const char = F.piece('charniere', 1), disque = (p, r) => { const m = new T3.Mesh(char, laitonSimple); m.rotation.x = Math.PI / 2; m.scale.setScalar(r); m.position.copy(p); m.castShadow = m.receiveShadow = true; return m; };
    const brasH = new T3.Group(), brasB = new T3.Group(); sc.add(brasH, brasB);
    { const a = new T3.Vector3(.10, 4.33, .27), b = new T3.Vector3(1.0, 4.07, .17), n = new T3.Vector3(.06, .10, 0); brasH.add(disque(a, .125), disque(b, .105), barre(a.clone().add(n), b.clone().add(n.clone().multiplyScalar(.7)), .06), barre(a.clone().sub(n).setZ(.25), b.clone().sub(n.clone().multiplyScalar(.7)).setZ(.15), .06)); }
    { const a = new T3.Vector3(.36, .50, .24), b = new T3.Vector3(.99, .70, .17), k = new T3.Vector3(.80, .44, .20); brasB.add(disque(a, .12), disque(b, .10), barre(a.clone().add(new T3.Vector3(-.02, .05, 0)), b.clone().add(new T3.Vector3(0, .04, 0)), .055), barre(a.clone().add(new T3.Vector3(.03, -.05, -.02)), k, .05), barre(k, b.clone().add(new T3.Vector3(.03, -.05, -.03)), .05), disque(k, .045)); }

    /* ================================================================ les cordes */
    const interp = (T, x) => { const X = mod.xs, i = born((x - X[0]) / .1, 0, X.length - 1.001), k = i | 0; return mel(T[k], T[k + 1], i - k); };
    const tl = (x) => { let b = 0, d = 9; mod.axe.forEach((p, i) => { const e = Math.abs(p[0] - x) + (p[1] < 3.8 ? 5 : 0); if (e < d) { d = e; b = i; } }); return b * 5 / 169; };
    const cordes = [], parId = new Map();
    function corde(id, a, b, o) {
      const c = Object.assign({ id, a: new T3.Vector3(...a), b: new T3.Vector3(...b), pa: new T3.Vector3(), pb: new T3.Vector3(), am: new Float32Array(MODES), ph: new Float32Array(MODES), et: new Map(), chev: null, tire: null, ray: .011, eclat: 0, nait: 1, fv: 7, f: 220, sale: true, voix: null, energie: 0, timbre: 'soie' }, o); for (let n = 0; n < MODES; n++) c.ph[n] = 0;
      cordes.push(c); parId.set(id, c); return c;
    }
    XS.forEach((x, i) => corde(i, [x, interp(mod.sous, x) - .055, .02], [x + .035, interp(mod.sur, x + .035) + .075, .03], { rang: PREMIER + i, ray: .0165 - i * .0012, fv: 5.2 + i * .55, tl: tl(x), timbre: i < 2 ? 'grave' : 'soie' }));
    for (let i = 0; i < 5; i++) corde(6 + i, [0, 0, 0], [0, 0, 0], { rang: PREMIER + 6 + i, ray: .0098 - i * .0007, fv: 8.6 + i * .7, doigt: i, timbre: 'soie' });
    // les attaches et les perles (chevalets mobiles)
    const attache = F.fusion([F.pose(F.piece('clou', .05, 18), [0, 0, 0]), F.pose(F.tour([[.010, -.03], [.022, -.02], [.022, .02], [.010, .03]], { seg: 14 }), [0, .035, 0])]);
    const clous = new T3.InstancedMesh(attache, laitonSimple, XS.length * 2); clous.frustumCulled = false; sc.add(clous);
    const perles = new T3.InstancedMesh(F.fusion([new T3.SphereGeometry(.062, 20, 13), F.pose(F.piece('bague', .034, 12), [0, .058, 0], null, [1, .8, 1]), F.pose(F.piece('bague', .034, 12), [0, -.058, 0], null, [1, .8, 1])]), M.nacre({ ech: 2.4, iris: .55, rugosite: .14 }), XS.length + LIBRES); perles.frustumCulled = false; sc.add(perles);
    const PARK = .055, posPerle = (c) => (c.chev == null ? 1 - PARK : c.chev);

    /* ---- dessin : un ruban qui porte un cylindre éclairé, et un voile lumineux là où la corde passe */
    const nS = MAXI, nv = nS * PTS * 2, gC = new T3.BufferGeometry(), aP = new Float32Array(nv * 3), aU = new Float32Array(nv * 4), aE = new Float32Array(nv * 4), ix = [];
    for (let s = 0; s < nS; s++) for (let i = 0; i < PTS - 1; i++) { const k = (s * PTS + i) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const bP = new T3.BufferAttribute(aP, 3).setUsage(T3.DynamicDrawUsage), bU = new T3.BufferAttribute(aU, 4).setUsage(T3.DynamicDrawUsage), bE = new T3.BufferAttribute(aE, 4).setUsage(T3.DynamicDrawUsage); gC.setAttribute('position', bP); gC.setAttribute('aU', bU); gC.setAttribute('aE', bE); gC.setIndex(ix);
    const gV = new T3.BufferGeometry(), aV = new Float32Array(nv * 3), aW = new Float32Array(nv * 4), bV = new T3.BufferAttribute(aV, 3).setUsage(T3.DynamicDrawUsage), bW = new T3.BufferAttribute(aW, 4).setUsage(T3.DynamicDrawUsage); gV.setAttribute('position', bV); gV.setAttribute('aU', bW); gV.setIndex(ix);
    const uC = { uCiel: { value: A.ciel('foret') }, uPx: { value: .01 } };
    const mCorde = new T3.ShaderMaterial({ uniforms: uC, transparent: true, depthWrite: false, side: T3.DoubleSide, vertexShader: 'attribute vec4 aU,aE;varying vec4 vU,vE;varying vec3 vP;void main(){vU=aU;vE=aE;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // aU : côté -1..1, position le long (unités), demi-largeur en pixels, présence ; aE : perpendiculaire (xy), éclat, filé
      fragmentShader: 'varying vec4 vU,vE;varying vec3 vP;' + A.glsl.ciel + `void main(){float s=clamp(vU.x*(1.+1.2/vU.z),-1.,1.);float bord=clamp((1.-abs(vU.x))*vU.z*1.15+.12,0.,1.);float z=sqrt(max(0.,1.-s*s));vec3 N=normalize(vec3(vE.xy*s,z+.05));
        float tour=vE.w>.5?sin(vU.y*430.+s*1.6):0.;vec3 t=vec3(-vE.y,vE.x,0.);N=normalize(N+t*tour*.45);vec3 V=normalize(cameraPosition-vP);vec3 R=reflect(-V,N);vec3 c=vE.w>.5?vec3(1.,.56,.22):vec3(1.,.74,.36);
        vec3 L=normalize(vec3(.38,.76,.52));float d=max(dot(N,L),0.);vec3 H=normalize(L+V);vec3 col=c*(.16+.55*d)+ciel(R)*c*.42+pow(max(dot(N,H),0.),60.)*1.6*vec3(1.,.93,.8);
        col*=.8;col+=vec3(1.,.56,.17)*(.30+vE.z*2.2)*(.30+.70*z);col=min(col,vec3(6.));float a=bord*vU.w;gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const mVoile = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, vertexShader: 'attribute vec4 aU;varying vec4 vU;void main(){vU=aU;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // aU : côté, part de l'enveloppe dans la largeur, force, chaleur
      fragmentShader: 'varying vec4 vU;void main(){float s=abs(vU.x),q=s/max(vU.y,.001);float ruban=q<1.?.30/sqrt(max(1.04-q*q,.06))*smoothstep(1.,.86,q):0.;float halo=exp(-s*s*5.5)*(1.-s*s);vec3 c=mix(vec3(1.,.50,.14),vec3(1.,.70,.30),ruban)*(ruban*.30+halo*.26)*vU.z;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' });
    const rubans = new T3.Mesh(gC, mCorde), voiles = new T3.Mesh(gV, mVoile); rubans.frustumCulled = voiles.frustumCulled = false; rubans.renderOrder = 20; voiles.renderOrder = 19; sc.add(rubans, voiles);
    const halos = []; for (let i = 0; i < LIBRES * 2 + 14; i++) { const h = A.lueur(0xffc46a, .5, 0); sc.add(h); halos.push(h); }
    const perlesOr = new T3.InstancedMesh(new T3.SphereGeometry(.036, 12, 9), M.or({ patine: 0 }), LIBRES * 2 + 2); perlesOr.frustumCulled = false; sc.add(perlesOr);
    const eclats = []; for (let i = 0; i < 14; i++) { const h = A.lueur(0xffe2a8, .2, 0); sc.add(h); eclats.push({ s: h, v: 0, vy: 0, vx: 0 }); } let nE = 0;
    const eclat = (x, y, f, n) => { for (let i = 0; i < (n || 1); i++) { const e = eclats[nE++ % eclats.length]; e.s.position.set(x, y, .12); e.v = 1; e.t = .16 + .3 * f; e.vx = Math.sin(nE * 2.4) * .5 * f; e.vy = Math.cos(nE * 1.7) * .4 * f + .15; } };

    /* ================================================================ état commun et capture des entrées */
    const S = { t: 0, flex: 0, vflex: 0, main: new T3.Vector2(), vmain: new T3.Vector2(), tireMain: new Map(), vent: new Map(), rafale: 0, archets: new Map(), vue: { px: 134 }, visible: 0, attente: null, dejaTendu: false, demo: null, indice: 0 };
    const gam = () => LU.gamme || ctx.gamme, degre = (n) => { const g = gam(); return g && g.degre ? g.degre(n) : 147 * Math.pow(2, n * 2.4 / 12); }, juste = (f) => { const g = gam(); return g && g.juste && !g.libre ? g.juste(f) : f; };
    const son = () => LU.son || ctx.son, voixDe = (c) => { if (!c.voix && son()) { try { c.voix = son().voix('corde', { f: c.f, timbre: c.timbre }); } catch (e) { c.voix = null; } } return c.voix; };
    const longueur = (c) => Math.hypot(c.pb.x - c.pa.x, c.pb.y - c.pa.y);
    const frequence = (c) => { const plie = 1 + S.main.y * .05 + S.main.x * .035; return (c.libre ? born(juste(born(415 / Math.max(.2, longueur(c)), 70, 1800)), 60, 2000) : degre(c.rang)) * plie; };

    /** excite les modes : pincement en p, force f, harmonique h (0 : corde entière) */
    function exciter(c, p, f, h) {
      const q = born(p, .04, .96), A0 = (.035 + .11 * f) * Math.min(1, .45 + longueur(c) * .22), k = 2 / (Math.PI * Math.PI * q * (1 - q)); c.eclat = Math.min(1.2, c.eclat + .35 + f * .7);
      for (let n = 1; n <= MODES; n++) { const v = h ? (n % h ? 0 : A0 * .7 * k * .25 * h * Math.sin(n * Math.PI / h * .5) / (n * n / (h * h))) : A0 * k * Math.sin(n * Math.PI * q) / (n * n); c.am[n - 1] = c.am[n - 1] * .25 + v; c.ph[n - 1] = 0; }
      if (!h) c.am[0] = Math.sign(c.am[0]) * Math.min(Math.abs(c.am[0]), .19); S.vflex -= f * .05;
    }
    const point = (c, p, v) => v.lerpVectors(c.pa, c.pb, p);

    /* ================================================================ jouer : le seul chemin vers le son et l'image */
    const cle = (e) => e.chaise || 0, trouver = (e) => (typeof e.c === 'number' ? parId.get(e.c) : parId.get(cle(e) + e.c) || parId.get('0' + e.c));   // une chaise joue aussi sur les cordes que tu avais tendues avant elle
    function etatDe(c, ch) { let s = c.et.get(ch); if (!s) c.et.set(ch, (s = { archet: 0, pression: .4, pos: .12, touche: null, etouffe: 0 })); return s; }
    function jouer(e) {
      const ch = cle(e); let c;
      switch (e.type) {
        case 'pince': { c = trouver(e); if (!c) return; if (c.chev != null && e.h) e = Object.assign({}, e, { h: 0 }); const v = voixDe(c); maj(c); if (v) { const o = { force: born(e.f, .03, 1), position: born(e.p, .02, .98), ongle: e.o == null ? .3 : e.o }; if (e.quand != null) o.quand = e.quand; if (e.fr) o.f = e.fr; if (e.h) v.regler({ touche: { position: e.n || 1 / e.h, force: .75 }, quand: e.quand }); v.attaque(o); if (e.h) c.finTouche = S.t + .14; } exciter(c, e.p, e.f, e.h); point(c, e.p, v3); eclat(v3.x, v3.y, e.f, e.h ? 4 : 1); if (c.doigt != null) for (const m of mains) m.doigts[c.doigt].vit += 2.4 * e.f; c.tire = null; break; }
        case 'tire': c = trouver(e); if (c) { c.tire = e.fin ? null : { p: e.p, d: e.d }; if (e.fin && e.rend) exciter(c, e.p, .05, 0); } break;
        case 'touche': c = trouver(e); if (c) { const s = etatDe(c, ch); s.touche = e.fin ? null : { position: e.p, force: e.f == null ? .5 : e.f }; c.sale = true; if (!e.fin && !c.et.get(ch).archet) c.frein = { p: e.p, f: e.f == null ? .5 : e.f }; else c.frein = null; } break;
        case 'frotte': c = trouver(e); if (c) { const s = etatDe(c, ch); s.archet = e.fin ? 0 : born(e.v, -1, 1); s.pos = e.p; s.pression = e.a == null ? .45 : e.a; c.sale = true; } break;
        case 'vent': if (e.fin) S.vent.delete(ch + (e.o || '')); else S.vent.set(ch + (e.o || ''), { x: e.x, y: e.y, f: born(e.f, 0, 1), tout: e.x == null }); S.sale = true; break;
        case 'archet': if (e.fin) S.archets.delete(ch); else S.archets.set(ch, { x: e.x, v: e.v, p: e.p }); S.sale = true; break;
        case 'secousse': cordes.forEach((q, i) => { if (q.nait > .5) { exciter(q, .22, e.f * .5, 0); const v = voixDe(q); maj(q); if (v) v.attaque({ force: e.f * .5, position: .22, ongle: .1, quand: (e.quand || (son().maintenant ? son().maintenant() : 0)) + i * .016 }); } }); S.vflex -= e.f; break;
        case 'tend': { const id = ch + e.c; c = parId.get(id); if (!c) { const mien = cordes.filter((q) => q.libre && q.ch === ch); if (mien.length >= LIBRES) retirer(mien[0]); if (cordes.length >= MAXI) return; c = corde(id, [...e.a, .10], [...e.b, .10], { libre: true, ch, nom: e.c, nait: .02, ray: .010, fv: 8, timbre: 'soie' }); c.pa.copy(c.a); c.pb.copy(c.b); eclat(e.a[0], e.a[1], .5, 2); eclat(e.b[0], e.b[1], .5, 2); }
          const l0 = c.long || 0; c.a.set(e.a[0], e.a[1], .10); c.b.set(e.b[0], e.b[1], .10); c.pa.copy(c.a); c.pb.copy(c.b); const L = (c.long = longueur(c)); c.ray = mel(.0065, .013, born(L / 3.5, 0, 1)); c.fv = born(11 / Math.max(.6, L), 4.5, 12); c.sale = true; maj(c); if (L > .35 && l0 > .1) { const d = Math.abs(L - l0); if (d > .002) c.eclat = Math.min(.8, c.eclat + d * .8); } if (!e.fin && L > .5 && !c.chante) { c.chante = true; const v = voixDe(c); if (v) v.attaque({ force: .38, position: .31, ongle: .1, quand: e.quand }); exciter(c, .31, .38, 0); } if (e.fin && L < .3) retirer(c); break; }
        case 'ote': c = trouver(e); if (c && c.libre) retirer(c); break;
        case 'chevalet': c = trouver(e); if (c) { c.chev = e.p == null ? null : born(e.p, .06, .94); c.sale = true; maj(c); point(c, posPerle(c), v3); if (e.cran) eclat(v3.x, v3.y, .3, 2); } break;
        case 'main': if (e.fin) S.tireMain.delete(ch); else S.tireMain.set(ch, { x: e.x, y: e.y }); break;
        case 'note': { const n = cordes.filter((q) => !q.libre).length; let r = e.degre - PREMIER; const hors = r < 0 || r >= n; r = hors ? (r < 0 ? 0 : n - 1) : r; jouer({ type: 'pince', c: r, p: .24 + .1 * Math.sin(e.degre), f: born(e.force == null ? .5 : e.force, .05, 1), chaise: e.chaise, quand: e.quand, fr: hors ? degre(e.degre) : undefined }); break; }
        case 'relacher': for (const q of cordes.slice()) { q.et.delete(ch); q.sale = true; if (q.libre && q.ch === ch && ch) retirer(q); } for (const k of [...S.vent.keys()]) if (String(k).startsWith(String(ch))) S.vent.delete(k); S.archets.delete(ch); S.tireMain.delete(ch); S.sale = true; if (!ch) for (const q of cordes) { q.tire = null; q.frein = null; } break;
      }
    }
    function retirer(c) { const v = c.voix; if (v) { try { v.regler({ archet: 0, vent: 0 }); v.lacher(.5); const l = v; setTimeout(() => l.oublier && l.oublier(), 900); } catch (e) { /* voix déjà rendue */ } } c.voix = null; c.meurt = true; parId.delete(c.id); eclat(c.pa.x, c.pa.y, .6, 3); eclat(c.pb.x, c.pb.y, .6, 3); }
    /** met la voix au diapason de l'état de la corde */
    function maj(c) {
      c.f = frequence(c); const v = c.voix; if (!v || c.meurt) return; let archet = 0, pos = .12, pr = .4, touche = null, vent = 0;
      for (const s of c.et.values()) { if (Math.abs(s.archet) > Math.abs(archet)) { archet = s.archet; pos = s.pos; pr = s.pression; } if (s.touche) touche = s.touche; }
      const mx = (c.pa.x + c.pb.x) / 2, my = (c.pa.y + c.pb.y) / 2; for (const w of S.vent.values()) vent = Math.max(vent, w.tout ? w.f * (.75 + .25 * Math.sin(c.fv * 9)) : w.f * Math.exp(-(Math.pow(w.x - mx, 2) + Math.pow((w.y - my) * .5, 2)) / 1.1));
      const rg = rangEcran(c); for (const a of S.archets.values()) { const d = (a.x * .5 + .5) * (S.nVis - 1) - rg, w = Math.exp(-d * d * 1.3) * a.v; if (Math.abs(w) > Math.abs(archet) && Math.abs(w) > .03) { archet = w; pos = a.p; pr = .42; } }
      if (!touche && c.finTouche && S.t < c.finTouche) touche = undefined; c.archet = archet; c.vent = vent; const o = { f: c.f, archet, position: pos, pression: pr, vent, chevalet: c.chev }; if (touche !== undefined) o.touche = touche; v.regler(o); c.sale = false;
    }
    let ordre = []; const rangEcran = (c) => ordre.indexOf(c);
    const reclasser = () => { ordre = cordes.filter((c) => !c.meurt).sort((a, b) => a.pa.x + a.pb.x - b.pa.x - b.pb.x); S.nVis = ordre.length; }; reclasser();

    /* ================================================================ les doigts */
    const doigts = new Map(); let nu = 0; const w3 = new T3.Vector3();
    const plan = (x, y) => { const t = taille(); w3.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam).sub(cam.position); const k = (.05 - cam.position.z) / w3.z; return { x: cam.position.x + w3.x * k, y: cam.position.y + w3.y * k }; };
    const taille = () => (ctx.taille ? ctx.taille() : { l: innerWidth, h: innerHeight });
    const emettre = (e) => { if (S.demo && !e.demo) arreterDemo(); if (ctx.noter) ctx.noter(e); jouer(e); };
    const nomDe = (c) => (c.libre ? c.nom : c.id);
    /** corde la plus proche : { c, p, d (unités), s (signé) } */
    function proche(x, y, max, saufLibre) { let m = null; for (const c of cordes) { if (c.meurt || (c.libre && c.ch !== 0) || saufLibre === c) continue; const ax = c.pa.x, ay = c.pa.y, bx = c.pb.x - ax, by = c.pb.y - ay, L2 = bx * bx + by * by; if (L2 < .01) continue; const p = ((x - ax) * bx + (y - ay) * by) / L2; if (p < -.01 || p > 1.01) continue; const s = ((x - ax) * by - (y - ay) * bx) / Math.sqrt(L2); if (Math.abs(s) < max && (!m || Math.abs(s) < m.d)) m = { c, p: born(p, .02, .98), d: Math.abs(s), s }; } return m; }
    function croisees(x0, y0, x1, y1) { const L = []; for (const c of cordes) { if (c.meurt || (c.libre && c.ch !== 0)) continue; const ax = c.pa.x, ay = c.pa.y, bx = c.pb.x - ax, by = c.pb.y - ay, dx = x1 - x0, dy = y1 - y0, D = dx * by - dy * bx; if (Math.abs(D) < 1e-9) continue; const t = ((ax - x0) * by - (ay - y0) * bx) / D, p = ((ax - x0) * dy - (ay - y0) * dx) / D; if (t > 0 && t <= 1 && p > .01 && p < .99) L.push({ c, p, t }); } return L.sort((a, b) => a.t - b.t); }
    const noeud = (p) => { let k = null; for (const n of NOEUDS) if (Math.abs(p - n) < .028) k = n; return k; }, rangH = (n) => (n === .5 ? 2 : n === .25 || n === .75 ? 4 : 3);
    const libreDe = (x) => x > 1.75;
    const vibre = (ms) => { try { if (navigator.vibrate && ctx.enMain && ctx.enMain()) navigator.vibrate(ms); } catch (e) { /* sans vibreur */ } };
    function pincer(c, p, f, o) { const n = o && o.h ? o.h : 0; emettre({ type: 'pince', c: nomDe(c), p: r3(p), f: r3(born(f, .04, 1)), o: r3(o && o.o != null ? o.o : .25), ...(n ? { h: n, n: r3(o.n) } : {}) }); vibre(4 + f * 8); }

    function doigt(type, id, x, y, t) {
      const w = plan(x, y), px = 1 / S.vue.px; if (S.demo && type === 'bas') arreterDemo();
      if (type === 'bas') {
        const d = { id, x: w.x, y: w.y, x0: w.x, y0: w.y, t0: t, t, v: 0, mode: 'vide', bouge: 0 }; doigts.set(id, d); S.indice = Math.min(S.indice, 0);
        // une perle ? un bout de corde ? la main ?
        let bp = null, bd = 27 * px; for (const c of cordes) { if (c.meurt || c.doigt != null || (c.libre && c.ch)) continue; if (c.libre && c.chev == null) continue; point(c, posPerle(c), v3); const e = Math.hypot(v3.x - w.x, v3.y - w.y); if (e < bd) { bd = e; bp = c; } }
        if (bp) { d.mode = 'perle'; d.c = bp; return; }
        bd = 30 * px; let bb = null; for (const c of cordes) if (c.libre && !c.meurt && c.ch === 0) for (const q of ['a', 'b']) { const e = Math.hypot(c[q].x - w.x, c[q].y - w.y); if (e < bd && ![...doigts.values()].some((z) => z !== d && z.mode === 'bout' && z.c === c && z.q === q)) { bd = e; bb = [c, q]; } }
        if (bb) { d.mode = 'bout'; d.c = bb[0]; d.q = bb[1]; return; }
        if (Math.hypot(w.x - 1.05, w.y - 3.72) < .36 || Math.hypot(w.x - 1.03, w.y - 1.05) < .34) { d.mode = 'main'; emettre({ type: 'main', x: 0, y: 0 }); return; }
        const m = proche(w.x, w.y, Math.max(13 * px, .085));
        /* la corde chante au contact, pas au lever du doigt : c'était le « tout petit retard ». Un doigt qui reste l'étouffe ensuite (dessiner). */
        if (m) { d.mode = 'corde'; d.c = m.c; d.p = m.p; d.s0 = m.s; d.cote = 0; d.sonne = 1; d.pose = S.t + .28; const k = noeud(m.p); pincer(m.c, m.p, .40, k ? { h: rangH(k), n: k, o: .5 } : { o: .2 }); return; }
        // deux doigts dans le vide : une corde se tend entre eux
        const autre = [...doigts.values()].filter((z) => z !== d && (z.mode === 'vide' || (z.mode === 'bout' && z.q === 'b')) && !z.croise).pop();
        if (autre && (libreDe(w.x) || libreDe(autre.x) || autre.mode === 'bout')) { tendre(autre, d); return; }
        return;
      }
      const d = doigts.get(id); if (!d) return; const dt = Math.max(1, t - d.t) / 1000, X = d.x, Y = d.y;
      if (type === 'bouge') {
        const v = Math.hypot(w.x - X, w.y - Y) / dt; d.v = mel(d.v, v, .45); d.x = w.x; d.y = w.y; d.t = t; d.bouge = Math.max(d.bouge, Math.hypot(w.x - d.x0, w.y - d.y0));
        if (d.mode === 'corde') corder(d, X, Y, dt, px);
        else if (d.mode === 'vide' || d.mode === 'balaye') {
          const L = croisees(X, Y, w.x, w.y);
          for (const k of L) {
            d.croise = true; if (d.v < .75 && L.length === 1) { d.mode = 'corde'; d.c = k.c; d.p = k.p; d.s0 = 0; d.cote = 0; d.x0 = w.x; d.y0 = w.y; emettre({ type: 'touche', c: nomDe(k.c), p: r3(k.p), f: .3 }); finVent(d); return; }
            d.mode = 'balaye'; pincer(k.c, k.p, .16 + .62 * (1 - Math.exp(-d.v / 7)), { o: born(d.v / 14, .1, .8) });
          }
          if (d.mode === 'vide' && d.bouge > .12) { const f = born((d.v - .8) / 9, 0, 1); d.vent = mel(d.vent || 0, f, .3); if (!d.tv || t - d.tv > 33) { d.tv = t; if (d.vent > .02) { d.souffle = true; emettre({ type: 'vent', o: 'd' + (id % 10), x: r3(w.x), y: r3(w.y), f: r3(d.vent) }); } } }
        } else if (d.mode === 'bout') { if (!d.tv || t - d.tv > 15) { d.tv = t; bouger(d); } }
        else if (d.mode === 'perle') { const c = d.c, bx = c.pb.x - c.pa.x, by = c.pb.y - c.pa.y, p = ((w.x - c.pa.x) * bx + (w.y - c.pa.y) * by) / (bx * bx + by * by); if (!d.pris && Math.abs(p - posPerle(c)) * Math.hypot(bx, by) < 8 * px) return; d.pris = true; let q = born(p, .08, .93), cran = false; if (p > .90) q = null; else for (const n of NOEUDS) if (Math.abs(q - n) < .022) { q = n; cran = true; } if (q !== d.q0 && (!d.tv || t - d.tv > 22 || q == null)) { d.tv = t; emettre({ type: 'chevalet', c: nomDe(c), p: q == null ? null : r3(q), ...(cran && d.cran !== q ? { cran: 1 } : {}) }); if (cran && d.cran !== q) vibre(8); d.cran = cran ? q : null; d.q0 = q; } }
        else if (d.mode === 'main') { if (!d.tv || t - d.tv > 22) { d.tv = t; emettre({ type: 'main', x: r3(born((w.x - d.x0) / .9, -1, 1)), y: r3(born((w.y - d.y0) / .9, -1, 1)) }); } }
        return;
      }
      // haut, annule
      doigts.delete(id); const bref = t - d.t0 < 260 && d.bouge < 12 * px;
      if (d.mode === 'corde') {
        const c = d.c, n = nomDe(c); if (d.frotte) emettre({ type: 'frotte', c: n, p: r3(d.p), v: 0, fin: 1 }); emettre({ type: 'touche', c: n, p: r3(d.p), fin: 1 });
        if (type === 'annule') { if (c.tire) emettre({ type: 'tire', c: n, p: r3(d.p), fin: 1, rend: 1 }); }
        else if (c.tire && Math.abs(c.tire.d) > 5 * px) pincer(c, d.p, .12 + .85 * born(Math.abs(c.tire.d) / .42, 0, 1), { o: .15 });
        else if (bref && !d.frotte) { if (!d.sonne) { const k = noeud(d.p); pincer(c, d.p, .40, k ? { h: rangH(k), n: k, o: .5 } : { o: .2 }); } } else if (c.tire) emettre({ type: 'tire', c: n, p: r3(d.p), fin: 1 });
      } else if (d.mode === 'perle') { if (bref && !d.pris) { const c = d.c; emettre({ type: 'chevalet', c: nomDe(c), p: c.chev == null ? .5 : null, cran: 1 }); pincer(c, .25, .4, {}); } }
      else if (d.mode === 'bout') { bouger(d, true); if (!S.dejaTendu) { S.dejaTendu = true; } }
      else if (d.mode === 'main') { emettre({ type: 'main', x: 0, y: 0, fin: 1 }); }
      else if (d.mode === 'vide') {
        finVent(d);
        if (type === 'haut' && bref && libreDe(d.x)) { const q = S.attente; if (q && S.t - q.t < 7 && Math.hypot(q.x - d.x, q.y - d.y) > .4) { S.attente = null; const c = 'u' + nu++; emettre({ type: 'tend', c, a: [r3(q.x), r3(q.y)], b: [r3(q.x), r3(q.y)] }); emettre({ type: 'tend', c, a: [r3(q.x), r3(q.y)], b: [r3(d.x), r3(d.y)] }); emettre({ type: 'tend', c, a: [r3(q.x), r3(q.y)], b: [r3(d.x), r3(d.y)], fin: 1 }); S.dejaTendu = true; } else { S.attente = { x: d.x, y: d.y, t: S.t }; if (ctx.annoncer && !S.dejaTendu) ctx.annoncer('Une luciole attend. Touche ailleurs : la corde se tend jusqu’à elle.'); } }
      } else finVent(d);
    }
    function finVent(d) { if (d.souffle) { emettre({ type: 'vent', o: 'd' + (d.id % 10), fin: 1 }); d.souffle = false; } }
    function tendre(a, b) { finVent(a); const c = 'u' + nu++, l = a.mode === 'bout' ? a.c[a.q] : null, ax = l ? l.x : a.x, ay = l ? l.y : a.y; emettre({ type: 'tend', c, a: [r3(ax), r3(ay)], b: [r3(b.x), r3(b.y)] }); const k = parId.get('0' + c); if (!k) return; if (a.mode !== 'bout') { a.mode = 'bout'; a.c = k; a.q = 'a'; } b.mode = 'bout'; b.c = k; b.q = 'b'; b.suit = null; if (l) { a.aussi = (a.aussi || []).concat([[k, 'a']]); } S.dejaTendu = true; vibre(12); }
    function bouger(d, fin) { const L = [[d.c, d.q]].concat(d.aussi || []); for (const [c, q] of L) { if (!c || c.meurt) continue; const a = q === 'a' ? [r3(d.x), r3(d.y)] : [r3(c.a.x), r3(c.a.y)], b = q === 'b' ? [r3(d.x), r3(d.y)] : [r3(c.b.x), r3(c.b.y)]; const tenu = [...doigts.values()].some((z) => z !== d && z.mode === 'bout' && z.c === c); emettre({ type: 'tend', c: c.nom, a, b, ...(fin && !tenu ? { fin: 1 } : {}) });
        // écarter les doigts frotte la corde qu'ils tiennent
        const v = fin ? 0 : born(d.v / 4, 0, .55); if (!fin && v > .06) { emettre({ type: 'frotte', c: c.nom, p: .13, v: r3(v), a: .35 }); c.frotteJusqua = S.t + .12; c.frotteDe = 1; } else if (fin && c.frotteDe) { emettre({ type: 'frotte', c: c.nom, p: .13, v: 0, fin: 1 }); c.frotteDe = 0; } } }
    /** un doigt posé sur une corde : la tirer de côté, la frotter dans sa longueur, l'effleurer */
    function corder(d, X, Y, dt, px) {
      const c = d.c, n = nomDe(c); if (c.meurt) { d.mode = 'balaye'; return; } const ax = c.pa.x, ay = c.pa.y, bx = c.pb.x - ax, by = c.pb.y - ay, L = Math.hypot(bx, by), p = born(((d.x - ax) * bx + (d.y - ay) * by) / (L * L), .02, .98), s = ((d.x - ax) * by - (d.y - ay) * bx) / L, le = ((d.x - X) * bx + (d.y - Y) * by) / L, tr = Math.abs(((d.x - X) * by - (d.y - Y) * bx) / L), lon = Math.abs(p - (d.pd == null ? (d.pd = d.p) : d.pd)) * L, ec = s - d.s0;
      if (!d.frotte && lon > 13 * px && lon > Math.abs(ec) * 1.25) { d.frotte = true; if (c.tire) emettre({ type: 'tire', c: n, p: r3(p), fin: 1 }); emettre({ type: 'touche', c: n, p: r3(p), fin: 1 }); }
      if (d.frotte) {
        if (Math.abs(ec) > Math.max(30 * px, .22)) { emettre({ type: 'frotte', c: n, p: r3(d.p), v: 0, fin: 1 }); d.frotte = false; d.mode = 'balaye'; pincer(c, p, .35, {}); return; }
        d.p = p; const v = born(le / dt / 4.2, -1, 1); d.vf = mel(d.vf || 0, v, .35); d.tf = S.t; if (!d.tv || d.t - d.tv > 20) { d.tv = d.t; emettre({ type: 'frotte', c: n, p: r3(born(.07 + .30 * Math.abs(p - .5) * .6, .06, .3)), v: r3(Math.sign(d.vf || 1) * born(Math.abs(d.vf) * 1.15 + .04, 0, 1)), a: r3(.38 + .25 * Math.min(1, Math.abs(ec) / .15)) }); } return;
      }
      d.p = p; const seuil = mel(.46, .055, born((d.v - .6) / 3.4, 0, 1));
      if (Math.abs(ec) > seuil) { emettre({ type: 'touche', c: n, p: r3(p), fin: 1 }); pincer(c, p, born(.2 + Math.max(Math.abs(ec) / .5, .6 * (1 - Math.exp(-d.v / 6))), 0, 1), { o: born(d.v / 12, .1, .8) }); d.mode = 'balaye'; d.croise = true; return; }
      /* la corde vient de sonner : un doigt qui tremble un peu ne l'étouffe pas */
      if (Math.abs(ec) > (d.sonne && !d.leve ? 9 : 3) * px && (!d.tv || d.t - d.tv > 20)) { d.pose = 0; d.tv = d.t; if (!d.leve) { d.leve = true; emettre({ type: 'touche', c: n, p: r3(p), f: .6 }); } emettre({ type: 'tire', c: n, p: r3(p), d: r3(ec) }); }
    }

    /* ================================================================ capteurs → événements */
    const cap = { archet: false, x: 0, v: 0, tv: 0, vent: 0, ts: -9 };
    function capteurs(dt) {
      const K = LU.capteurs || ctx.capteurs; if (!K || !ctx.enMain || !ctx.enMain()) { if (cap.archet) { cap.archet = false; emettre({ type: 'archet', fin: 1 }); } if (cap.vent) { cap.vent = 0; emettre({ type: 'vent', o: 's', fin: 1 }); } return; }
      const p = K.pente || { x: 0, y: 0 }, r = Math.min(260, Math.abs((K.rotation && K.rotation.vitesse) || 0)), d = Math.abs(p.x) > .07 ? p.x - Math.sign(p.x) * .07 : 0, va = Math.abs(d - cap.x) / Math.max(dt, .001);
      cap.x = mel(cap.x, d, 1 - Math.exp(-dt * 14)); const vit = born(Math.abs(cap.x) * .75 + r / 420 + va * .03, 0, 1), force = Math.abs(cap.x) < .015 ? 0 : vit; cap.v = mel(cap.v, force, 1 - Math.exp(-dt * (force > cap.v ? 16 : 4)));
      if (cap.v > .03) { if (S.t - cap.tv > .033) { cap.tv = S.t; cap.archet = true; emettre({ type: 'archet', x: r3(born(cap.x * 1.25, -1, 1)), v: r3(cap.v * Math.sign(cap.x || 1)), p: r3(born(.13 - (p.y || 0) * .08, .05, .3)) }); } } else if (cap.archet) { cap.archet = false; emettre({ type: 'archet', fin: 1 }); }
      const f = K.souffle || 0; if (f > .04 || cap.vent > .02) { cap.vent = mel(cap.vent, f, 1 - Math.exp(-dt * 12)); if (S.t - (cap.tw || 0) > .033) { cap.tw = S.t; if (cap.vent > .025) emettre({ type: 'vent', o: 's', f: r3(cap.vent) }); else { cap.vent = 0; emettre({ type: 'vent', o: 's', fin: 1 }); } } }
      if ((K.secousse || 0) > .55 && S.t - cap.ts > .6) { cap.ts = S.t; emettre({ type: 'secousse', f: r3(born(K.secousse, .3, 1)) }); }
    }

    /* ================================================================ la démonstration : une petite pièce jouée par les mêmes événements */
    function partition() {
      const L = [], q = .42, n = (t, c, f, p, o) => L.push([t * q, Object.assign({ type: 'pince', c, p: p || .27, f: f || .45, o: .2 }, o)]);
      [[0, 0, .5], [1, 3, .34], [2, 5, .38], [3, 7, .5], [4, 6, .32], [5, 5, .3], [6, 3, .36], [7, 5, .3], [8, 1, .5], [9, 4, .34], [10, 6, .4], [11, 8, .55], [12, 7, .36], [13, 6, .3], [14, 4, .34], [15, 6, .3]].forEach((a) => n(a[0], a[1], a[2]));
      n(16, 0, .5); n(16.06, 5, .3); n(17, 7, .4, .5, { h: 2, n: .5 }); n(18, 8, .4, .5, { h: 2, n: .5 }); n(19.5, 5, .36, .5, { h: 2, n: .5 }); n(21, 3, .36, .333, { h: 3, n: .333 });
      // une corde se tend dans le vide
      const A0 = [2.35, 1.5], B0 = [2.5, 1.7], B1 = [4.0, 3.9]; for (let i = 0; i <= 26; i++) { const k = i / 26, e = k * k * (3 - 2 * k); L.push([(22 + k * 5) * q, { type: 'tend', c: 'd0', a: A0, b: [r3(mel(B0[0], B1[0], e)), r3(mel(B0[1], B1[1], e))], ...(i === 26 ? { fin: 1 } : {}) }]); L.push([(22 + k * 5) * q + .005, i === 26 ? { type: 'frotte', c: 'd0', p: .13, v: 0, fin: 1 } : { type: 'frotte', c: 'd0', p: .13, v: r3(.12 + .3 * Math.sin(k * 3.14)), a: .4 }]); }
      n(24, 1, .4); n(25, 4, .3); n(26, 6, .34); n(28, 0, .5); n(28.5, 'd0', .5, .3); n(29.5, 'd0', .4, .5, { h: 2, n: .5 }); n(30.5, 6, .3); n(31.5, 'd0', .45, .3);
      for (let i = 0; i <= 40; i++) { const k = i / 40; L.push([(32 + k * 14) * q, i === 40 ? { type: 'vent', o: 'd', fin: 1 } : { type: 'vent', o: 'd', f: r3(.62 * Math.pow(Math.sin(k * 3.1416), 1.4)) }]); }
      n(34, 5, .3); n(36, 7, .34); n(38, 8, .3); n(40, 6, .3); [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((c, i) => n(47 + i * .17, c, .28 + i * .03, .3)); n(50, 0, .5); n(50.1, 5, .34); n(50.2, 'd0', .4, .3); n(53, 'd0', .34, .5, { h: 2, n: .5 }); L.push([66 * q, { type: 'ote', c: 'd0' }]);
      return L.sort((a, b) => a[0] - b[0]);
    }
    const horloge = () => { const s = son(); const t = s && s.maintenant ? s.maintenant() : 0; return t > 0 ? t : performance.now() / 1000; };
    function demo() { if (S.demo) { arreterDemo(); return false; } S.demo = { L: partition(), i: 0, t0: horloge() + .15 }; return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; jouer({ type: 'relacher', chaise: 0 }); jouer({ type: 'ote', c: 'd0' }); }
    function avancerDemo() { const D = S.demo; if (!D) return; const h = horloge(), reel = son() && son().maintenant && son().maintenant() > 0; while (D && D.i < D.L.length && D.L[D.i][0] + D.t0 < h + .06) { const [t, e] = D.L[D.i++]; const x = Object.assign({ demo: 1 }, e); if (reel) x.quand = Math.max(h, D.t0 + t); jouer(x); } if (D.i >= D.L.length) S.demo = null; }

    /* ================================================================ image */
    const env = new Float32Array(PTS), dep = new Float32Array(PTS), sinT = []; for (let n = 1; n <= MODES; n++) { const s = new Float32Array(PTS); for (let i = 0; i < PTS; i++) s[i] = Math.sin(n * Math.PI * i / (PTS - 1)); sinT.push(s); }
    const PAS = 1 / 120; let reste = 0, lt = null;
    function physique(h) {
      // l'arche fléchit : ressort amorti, chargé par ce qui tire
      let ch = 0, tx = 0, ty = 0; for (const c of cordes) if (c.tire && !c.libre) ch += Math.abs(c.tire.d) * .9; for (const m of S.tireMain.values()) { tx += m.x; ty += m.y; } tx = born(tx, -1, 1); ty = born(ty, -1, 1);
      S.vflex += ((-ch - S.flex) * 190 - S.vflex * 5.5) * h; S.flex = born(S.flex + S.vflex * h, -1.2, 1.2);
      S.vmain.x += ((tx - S.main.x) * 240 - S.vmain.x * 9) * h; S.vmain.y += ((ty - S.main.y) * 240 - S.vmain.y * 9) * h; S.main.x += S.vmain.x * h; S.main.y += S.vmain.y * h;
      for (const c of cordes) {
        const doux = c.chev != null ? 1.5 : 1; let en = 0; const ar = Math.abs(c.archet || 0), ve = c.vent || 0, L = longueur(c);
        for (let n = 0; n < MODES; n++) {
          let tau = 1 / ((.55 + .16 * n * n * .35 + .1 * c.fv * .2) * doux); if (c.frein) { const s = Math.sin((n + 1) * Math.PI * c.frein.p); tau = 1 / (1 / tau + 26 * c.frein.f * s * s); } if (c.etouffe) tau = Math.min(tau, .05);
          let a = c.am[n] * Math.exp(-h / tau); const cible = (ar * .085 / ((n + 1) * (n + 1)) * (n & 1 ? -1 : 1) + (ve > .01 ? ve * .055 * Math.exp(-Math.pow(n - ve * 3.4, 2) * .9) : 0)) * Math.min(1, .4 + L * .2);
          if (cible) { const s = a < 0 ? -1 : 1, m = Math.abs(a), k = Math.abs(cible); if (m < k) a = s * (m + (k - m) * (1 - Math.exp(-h * 7))); } c.am[n] = a; en += a * a; c.ph[n] += h * 6.28318 * c.fv * (n + 1) * (1 + .0012 * n * n); if (c.ph[n] > 62831.8) c.ph[n] -= 62831.8;
        }
        c.energie = Math.sqrt(en); c.eclat *= Math.exp(-h * 2.1); if (c.meurt) c.nait -= h * 3; else c.nait = Math.min(1, c.nait + h * 3.5);
      }
      for (const m of mains) for (const d of m.doigts) d.tire = 0; for (const c of cordes) if (c.doigt != null && c.tire) for (const m of mains) m.doigts[c.doigt].tire = Math.abs(c.tire.d) * 1.6; for (const m of mains) m.plier(h);
      S.rafale *= Math.exp(-h * 1.4); let v = 0; for (const w of S.vent.values()) v = Math.max(v, w.f); S.rafale = Math.max(S.rafale, v);
    }
    const FLEX = new T3.Vector3(-.05, -.34, .02), dF = new T3.Vector3();
    function placer() {
      dF.copy(FLEX).multiplyScalar(-S.flex); dF.x += S.main.x * .26; dF.y += S.main.y * .20; uFlex.value.copy(dF);
      mains[0].groupe.position.copy(REPOS[0]).add(dF); mains[1].groupe.position.copy(REPOS[1]); mains[1].groupe.position.x += S.main.x * .05; mains[1].groupe.position.y -= S.main.y * .05; mains[0].groupe.rotation.z = -S.main.x * .12; brasH.position.copy(dF).multiplyScalar(.86); brasB.position.set(S.main.x * .04, -S.main.y * .04, 0);
      for (const m of mains) m.groupe.updateMatrixWorld(true); mains.poser();
      cordes.forEach((c) => { if (c.doigt != null) { mains[0].doigts[c.doigt].bout.getWorldPosition(c.pa); mains[1].doigts[c.doigt].bout.getWorldPosition(c.pb); } else { c.pa.copy(c.a); if (c.tl) c.pa.addScaledVector(dF, c.tl * c.tl); c.pb.copy(c.b); } });
      let k = 0; XS.forEach((x, i) => { const c = cordes[i]; eul.set(Math.PI, 0, 0); mat4.compose(v3.copy(c.pa).setY(c.pa.y + .05), quat.setFromEuler(eul), e3.set(1, 1, 1)); clous.setMatrixAt(k++, mat4); eul.set(0, 0, 0); mat4.compose(v3.copy(c.pb).setY(c.pb.y - .05), quat.setFromEuler(eul), e3); clous.setMatrixAt(k++, mat4); }); clous.instanceMatrix.needsUpdate = true;
    }
    function dessinerCordes() {
      const px = 1 / S.vue.px; let k = 0, iP = 0, h = 0, iO = 0; uC.uPx.value = px;
      for (let s = 0; s < nS; s++) {
        const c = cordes[s]; const base = s * PTS * 2;
        if (!c || c.nait <= 0) { for (let i = 0; i < PTS * 2; i++) { const j = (base + i) * 3; aP[j] = aP[j + 1] = aV[j] = aV[j + 1] = 0; aP[j + 2] = aV[j + 2] = -50; } continue; }
        const ax = c.pa.x, ay = c.pa.y, az = c.pa.z, bx = c.pb.x - ax, by = c.pb.y - ay, bz = c.pb.z - az, L = Math.hypot(bx, by) || 1, nx = by / L, ny = -bx / L, visL = c.nait, demi = Math.max(c.ray, 1.0 * px) + .6 * px; env.fill(0); dep.fill(0);
        const q = c.chev;
        for (let n = 0; n < MODES; n++) { const a = c.am[n]; if (Math.abs(a) < 1e-5) continue; const w = a * Math.cos(c.ph[n]), S0 = sinT[n]; for (let i = 0; i < PTS; i++) { let s1; if (q == null) s1 = S0[i]; else { const t = i / (PTS - 1); s1 = t < q ? Math.sin((n + 1) * Math.PI * t / q) * .9 : Math.sin((n + 1) * Math.PI * (t - q) / (1 - q)) * .9; } dep[i] += w * s1; env[i] += a * a * s1 * s1; } }
        const T = c.tire, eg = born(c.eclat * .55 + c.energie * 3.2, 0, 1.4), larg = born(L * .5, .3, 1);
        for (let i = 0; i < PTS; i++) {
          const t = i / (PTS - 1); let d = dep[i]; if (T) { const p = T.p; d += T.d * (t < p ? t / p : (1 - t) / (1 - p)); } const x = ax + bx * t + nx * d, y = ay + by * t + ny * d, z = az + bz * t, e = Math.sqrt(env[i]), W = e + .05 + .05 * eg, j = (base + i * 2) * 3, m = (base + i * 2) * 4;
          aP[j] = x - nx * demi; aP[j + 1] = y - ny * demi; aP[j + 2] = z; aP[j + 3] = x + nx * demi; aP[j + 4] = y + ny * demi; aP[j + 5] = z;
          aU[m] = -1; aU[m + 4] = 1; aU[m + 1] = aU[m + 5] = t * L; aU[m + 2] = aU[m + 6] = demi * S.vue.px; aU[m + 3] = aU[m + 7] = visL; aE[m] = aE[m + 4] = nx; aE[m + 1] = aE[m + 5] = ny; aE[m + 2] = aE[m + 6] = eg * .6 + Math.min(.5, Math.abs(d) * 1.5); aE[m + 3] = aE[m + 7] = c.timbre === 'grave' ? 1 : 0;
          const xe = T ? x : ax + bx * t, ye = T ? y : ay + by * t; aV[j] = xe - nx * W; aV[j + 1] = ye - ny * W; aV[j + 2] = z - .01; aV[j + 3] = xe + nx * W; aV[j + 4] = ye + ny * W; aV[j + 5] = z - .01; aW[m] = -1; aW[m + 4] = 1; aW[m + 1] = aW[m + 5] = e / W; aW[m + 2] = aW[m + 6] = (.16 + eg * .75) * visL * larg; aW[m + 3] = aW[m + 7] = eg;
        }
        if (c.libre) { for (const v of [c.pa, c.pb]) { const p = halos[h++]; if (p) { p.position.copy(v).setZ(v.z + .05); p.material.opacity = (.55 + .25 * Math.sin(S.t * 3 + v.x * 5) + eg * .3) * c.nait; p.scale.setScalar(.42 + .18 * eg); } if (iO < perlesOr.count) { mat4.makeScale(c.nait, c.nait, c.nait).setPosition(v.x, v.y, v.z); perlesOr.setMatrixAt(iO++, mat4); } } }
        if (c.doigt == null && (!c.libre || c.chev != null) && iP < perles.count) { point(c, posPerle(c), v3); quat.setFromAxisAngle(e3.set(0, 0, 1), Math.atan2(-bx, by) + Math.PI); mat4.compose(v3.setZ(v3.z + .012), quat, e3.setScalar(c.nait)); perles.setMatrixAt(iP++, mat4); }
      }
      if (S.attente) { const q = S.attente, a = S.t - q.t; if (a > 7) S.attente = null; else { const p = halos[h++]; if (p) { p.position.set(q.x, q.y, .15); p.material.opacity = .75 * born((7 - a) * 2, 0, 1) * (.8 + .2 * Math.sin(S.t * 5)); p.scale.setScalar(.6); } mat4.makeTranslation(q.x, q.y, .10); perlesOr.setMatrixAt(iO++, mat4); } }
      // un doigt posé sur une corde en révèle les nœuds : moitié, tiers, quarts
      for (const d of doigts.values()) { if (d.mode !== 'corde' || !d.c || d.c.meurt || d.frotte) continue; d.vu = Math.min(1, (d.vu || 0) + .06); for (const n of NOEUDS) { const p = halos[h++]; if (!p) break; point(d.c, n, v3); p.position.set(v3.x, v3.y, .16); const pres = Math.abs(d.p - n) < .03; p.material.opacity = d.vu * (pres ? 1 : .8); p.scale.setScalar(pres ? .62 : .36); } }
      // l'archet de lumière que pousse la pente
      for (const a of S.archets.values()) { const c = ordre[Math.round(born((a.x * .5 + .5) * (S.nVis - 1), 0, S.nVis - 1))]; if (!c) continue; for (let i = 0; i < 3; i++) { const p = halos[h++]; if (!p) break; point(c, born(a.p + .32 * i + .08 * Math.sin(S.t * 4 + i), .05, .95), v3); p.position.set(v3.x, v3.y, .16); p.material.opacity = .5 * Math.abs(a.v); p.scale.setScalar(.5); } }
      h = indice(h); mat4.makeScale(0, 0, 0); while (iO < perlesOr.count) perlesOr.setMatrixAt(iO++, mat4); while (iP < perles.count) perles.setMatrixAt(iP++, mat4); for (; h < halos.length; h++) halos[h].material.opacity = 0; for (const p of halos) p.visible = p.material.opacity > .01;
      perles.instanceMatrix.needsUpdate = perlesOr.instanceMatrix.needsUpdate = bP.needsUpdate = bU.needsUpdate = bE.needsUpdate = bV.needsUpdate = bW.needsUpdate = true;
    }
    /** l'invitation : deux lucioles s'écartent dans le vide, tant qu'on n'a jamais tendu de corde */
    function indice(h) { if (S.dejaTendu || S.demo || S.attente || S.indice < 3.2) return h; const t = ((S.indice - 3.2) % 5.2) / 5.2, e = born(t * 2.1, 0, 1), k = e * e * (3 - 2 * e), a = born(t * 9, 0, 1) * born((1 - t) * 5, 0, 1), cx = born((1.9 + S.vue.droite - 88 / S.vue.px) / 2, 2.3, 4.2), cy = 2.9; for (let i = 0; i < 9 && h < halos.length; i++) { const u = i / 8 - .5, p = halos[h++], bout = i === 0 || i === 8; p.position.set(cx + u * mel(.3, 1.7, k), cy + u * mel(.2, 1.1, k), .1); p.material.opacity = a * (bout ? .85 : .16); p.scale.setScalar(bout ? .55 : .22); } return h; }

    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; S.indice += dt; const ici = !ctx.enMain || ctx.enMain(); if (ici) capteurs(dt); avancerDemo();
      // un doigt resté posé sur une corde qui vient de sonner l'effleure : étouffée, ou harmonique sur un nœud
      for (const d of doigts.values()) if (d.mode === 'corde' && d.pose && S.t > d.pose) { d.pose = 0; if (!d.frotte && !d.c.meurt) emettre({ type: 'touche', c: nomDe(d.c), p: r3(noeud(d.p) || d.p), f: .45 }); }
      // un doigt immobile n'entretient plus l'archet
      for (const d of doigts.values()) if (d.mode === 'corde' && d.frotte && S.t - (d.tf || 0) > .09) { d.vf = 0; d.tf = S.t + 9; emettre({ type: 'frotte', c: nomDe(d.c), p: r3(born(d.p, .06, .3)), v: 0 }); }
      for (const c of cordes) if (c.frotteDe && S.t > c.frotteJusqua) { c.frotteDe = 0; emettre({ type: 'frotte', c: c.nom, p: .13, v: 0, fin: 1 }); }
      reste += dt; let n = 0; while (reste >= PAS && n < 44) { physique(PAS); reste -= PAS; n++; } if (n === 44) reste = 0;
      placer(); for (let i = cordes.length - 1; i >= 0; i--) if (cordes[i].meurt && cordes[i].nait <= 0) cordes.splice(i, 1); reclasser();
      const plie = Math.abs(S.main.x) + Math.abs(S.main.y) > .004; for (const c of cordes) if (c.voix && (c.sale || S.sale || plie || S.plie || S.archets.size || (c.finTouche && S.t > c.finTouche))) { if (c.finTouche && S.t > c.finTouche) c.finTouche = 0; maj(c); } S.plie = plie; S.sale = S.vent.size > 0;
      { const q = Math.abs(S.flex) + Math.abs(S.main.x) + Math.abs(S.main.y); S.tOmbre = (S.tOmbre || 0) + dt; if ((Math.abs(q - (S.qOmbre || 0)) > .012 && S.tOmbre > .09) || S.tOmbre > .5) { lum.cle.shadow.needsUpdate = true; S.qOmbre = q; S.tOmbre = 0; } }
      dessinerCordes(); const K = LU.capteurs, p = (K && ici && K.pente) || { x: 0, y: 0 }; decor.maj(dt, p.x, p.y); lucioles.maj(dt, S.rafale);
      for (let i = 0; i < LF.length; i++) { const f = LF[i], v = S.rafale, a = Math.sin(S.t * (1.1 + (f.i % .7)) + f.i) * (.05 + .22 * v) + Math.sin(S.t * 7.3 + f.i * 2) * .10 * v - S.vflex * .05; eul.set(f.x + a * .6, f.y + a, f.a + a * .8, 'ZYX'); const q = born((f.p.y - 1.2) / 3.6 * .42 + Math.max(0, f.p.x + 2.6) / 3.7 * .58, 0, 1); mat4.compose(v3.copy(f.p).addScaledVector(dF, q * q), quat.setFromEuler(eul), e3.setScalar(f.e)); feuilles.setMatrixAt(i, mat4); } feuilles.instanceMatrix.needsUpdate = true;
      for (const e of eclats) { if (e.v > .01) { e.v *= Math.exp(-dt * 5.5); e.s.position.x += e.vx * dt; e.s.position.y += e.vy * dt; e.s.material.opacity = e.v; e.s.scale.setScalar(e.t * (.6 + .6 * (1 - e.v))); e.s.visible = true; } else e.s.visible = false; }
      const T = taille(); if (!lt || lt.l !== T.l || lt.h !== T.h) { lt = { l: T.l, h: T.h }; cadre(); }
      if (S.pan) S.pan(p);
    }
    function cadre() { const t = taille(), petit = t.h < 520; S.vue = A.cadrer(cam, t, [-3.98, -.10, 1.75, petit ? 5.05 : 5.38], { haut: petit ? 40 : 62, bas: petit ? 4 : 12, gauche: petit ? 26 : 8 }, { incline: .13, ancreX: petit ? .12 : 0 }); cam.updateMatrixWorld(true); }
    cadre(); placer(); dessinerCordes();
    sc.traverse((o) => { if (o.isMesh && o.castShadow == null) o.castShadow = false; });

    /* ---- petit bouton : défaire les cordes tendues */
    let bouton = null; if (ctx.racine && document.createElement) { bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'lu-petit'; bouton.textContent = 'Défaire mes cordes'; bouton.hidden = true; bouton.style.cssText = 'position:absolute;right:100px;bottom:26px;min-height:44px'; bouton.addEventListener('click', () => { for (const c of cordes.slice()) if (c.libre && c.ch === 0) emettre({ type: 'ote', c: c.nom }); bouton.hidden = true; }); ctx.racine.appendChild(bouton); }
    const suivi = () => { if (bouton) { const h = !cordes.some((c) => c.libre && c.ch === 0 && !c.meurt && c.nom !== 'd0'); if (bouton.hidden !== h) bouton.hidden = h; } };

    return {
      doigt, jouer, demo, dessiner(dt) { dessiner(dt); suivi(); }, taille: cadre,
      etat: () => ({ cordes: cordes.filter((c) => c.libre && c.ch === 0 && !c.meurt).map((c) => [c.nom, r3(c.a.x), r3(c.a.y), r3(c.b.x), r3(c.b.y), c.chev]), chevalets: cordes.filter((c) => !c.libre).map((c) => c.chev) }),
      poser(e) { for (const c of cordes.slice()) if (c.libre && c.ch === 0) retirer(c); (e && e.cordes || []).forEach((q) => { const n = +String(q[0]).slice(1); if (n >= nu) nu = n + 1; jouer({ type: 'tend', c: q[0], a: [q[1], q[2]], b: [q[3], q[4]], fin: 1 }); if (q[5] != null) jouer({ type: 'chevalet', c: q[0], p: q[5] }); }); (e && e.chevalets || []).forEach((p, i) => jouer({ type: 'chevalet', c: i, p })); },
      quitter() { arreterDemo(); doigts.clear(); jouer({ type: 'relacher', chaise: 0 }); },
      debug: { S, cordes, doigts, mains, plan, decor, ecran(x, y, z) { const t = taille(); v3.set(x, y, z || 0).project(cam); return { x: (v3.x * .5 + .5) * t.l, y: (.5 - v3.y * .5) * t.h }; } },
    };
  }
  /** miniature de l'accueil : le même arbre, simplifié, ses cordes et ses deux petites mains */
  function maquette(T, at) {
    const F = at.formes, g = new T3.Group(), d = new T3.Group(), mod = LU.modeles.arbre; d.scale.setScalar(.205); d.position.set(.21, -.012, 0); g.add(d); const o = (m) => { m.castShadow = m.receiveShadow = true; d.add(m); return m; };
    o(new T3.Mesh(F.sculpte('arbreMini'), at.matieres.racine({ mousse: false }))); const lit = (Y, x) => { const i = born((x - mod.xs[0]) / .1, 0, mod.xs.length - 1.001), k = i | 0; return mel(Y[k], Y[k + 1], i - k); };
    const main_ = (y, s) => { const L = [F.pose(new T3.SphereGeometry(1, 10, 8), [1.0, y + s * .28, .05], null, [.17, .27, .07]), F.tube([[1.0, y - s * .2, .05], [1.0, y + s * .1, .05]], .10, { seg: 2, tour: 8, bouts: true })], T_ = [[-.69, .50], [-.44, .90], [-.17, 1.06], [.13, 1.05], [.42, .94]]; T_.forEach(([x, h], i) => L.push(F.tube([[1 + (i ? x * .36 : -.12), y + s * (i ? .42 : .24), .05], [1 + x * .78, y + s * (h * .78 + .02), 0], [1 + x, y + s * h, .06]], (t) => .062 * (1 - .4 * t), { seg: 5, tour: 6, bouts: true }))); return [L, T_.map(([x, h]) => [1 + x, y + s * h, .06])]; };
    const [A1, a] = main_(3.96, -1), [B1, b] = main_(.80, 1); o(new T3.Mesh(F.fusion(A1.concat(B1)), at.matieres.laiton({ patine: .3 })));
    const c = XS.map((x) => [[x, lit(mod.sous, x), 0], [x + .035, lit(mod.sur, x + .035), 0]]).concat(a.map((p, i) => [p, b[i]])).map(([p, q]) => F.tube([p, q], .021, { seg: 1, tour: 5 })); const m = new T3.Mesh(F.fusion(c), new T3.MeshStandardMaterial({ color: 0xffc870, emissive: 0xff9a30, emissiveIntensity: .8, roughness: .3, metalness: .4 })); d.add(m);
    return g;
  }
  /** étapes de préparation (facultatives) : à appeler une par image avant creer, pour ne jamais figer */
  const preparer = [() => A.ciel('foret'), (rendu) => rendu && A.environnement(rendu, 'foret'), () => A.formes.sculpte('arbre'), () => A.formes.sculpte('mousse'), () => { for (const n of ['nacre', 'paume', 'phalange', 'bout']) A.formes.sculpte(n); }];
  LU.instruments.push({ maquette, preparer, id: 'arche', nom: 'L’Arche invisible', geste: typeof window !== 'undefined' && !window.VoyagesAndroid && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Balaie les cordes. Dans le vide, clique, puis clique ailleurs : une corde se tend entre les deux.' : 'Balaie les cordes. Dans le vide, pose deux doigts : une corde se tend entre eux.', capteurs: ['mouvement', 'micro'], creer });
})();
