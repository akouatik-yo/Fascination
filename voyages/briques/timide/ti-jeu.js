/* Le diable trop timide — ti-jeu.js : la boîte, le petit bonhomme de feutre et son jeu, la manivelle au doigt (contrat JX).
   Repère : centre de la boîte ; dessus à y = +0,11 ; la manivelle sur la face avant, à droite. */
(function (r) {
  'use strict';
  const TI = r.TI = r.TI || {};
  const HAUT = .11, BORD = .135, borne = (v, a, b) => v < a ? a : v > b ? b : v, PI2 = Math.PI * 2;
  let T, S, M, B, doigt = null;

  /* un ressort : c'est lui qui joue la comédie */
  const ressort = (x, k = 120, a = 14) => ({ x, v: 0, but: x, k, a, pas(dt) { for (let i = 0; i < 3; i++) { this.v += ((this.but - this.x) * this.k - this.v * this.a) * dt / 3; this.x += this.v * dt / 3; } return this.x; }, vif() { return Math.abs(this.v) > .002 || Math.abs(this.but - this.x) > .002; } });

  const toile = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  /* feutre et velours : un bord de lumière */
  function feutre(o) {
    const m = new T.MeshStandardMaterial({ roughness: .92, ...o });
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'varying vec3 tiP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntiP=position;');
      s.fragmentShader = 'varying vec3 tiP;\nfloat tiH(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.9+.13*tiH(floor(tiP*900.))+.08*tiH(floor(tiP*260.));').replace('#include <opaque_fragment>', `float tiB=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.5);
outgoingLight+=diffuseColor.rgb*(vec3(1.,.85,.7)*tiB*.9+.06);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'ti-feutre';
    m.userData.jx = 1; return JX.cachable(m);
  }
  const lisse = (o) => { const m = new T.MeshStandardMaterial(o); m.userData.jx = 1; return JX.cachable(m); };

  function construire(J) {
    /* dans la pièce (meuble: false) le guéridon est peint : l'origine est son dessus, la boîte fait 0,46 et se tourne de 12° */
    const G = new T.Group(); J.objet.add(G);
    if (J.options.meuble === false) { const k = .46 / .28; G.scale.setScalar(k); G.position.y = .136 * k; G.rotation.y = (J.options.tourne ?? 12) * Math.PI / 180; }
    const mettre = (geo, mat, p = [0, 0, 0], par = G, s) => { const m = new T.Mesh(geo, mat); m.position.set(...p); if (s) m.scale.set(...(s.length ? s : [s, s, s])); par.add(m); return m; };
    const boule = (r, mat, p, par, s, a = 24, b = 18) => mettre(new T.SphereGeometry(r, a, b), mat, p, par, s);
    const groupe = (par = G, p = [0, 0, 0]) => { const g = new T.Group(); g.position.set(...p); par.add(g); return g; };
    const or = lisse({ color: 0xe8b552, roughness: .25, metalness: .95, emissive: 0x6e4a0c }), noir = lisse({ color: 0x0a0612, roughness: 1 });
    const rouge = feutre({ color: 0xc02836 }), creme = feutre({ color: 0xf6e6c6 }), bleu = feutre({ color: 0x22388a });
    const peau = feutre({ color: 0xf0704e }), velours = feutre({ color: 0x7a1e54 }), jaune = feutre({ color: 0xf2bc48 });
    const iris = lisse({ color: 0xa85a22, roughness: .12, emissive: 0x2a1002 }), blanc = lisse({ color: 0xfffaf0, roughness: .3, emissive: 0x504840 }), pupille = lisse({ color: 0x160d1c, roughness: .08 }), eclat = new T.MeshBasicMaterial({ color: 0xffffff });
    B = { J, G };
    /* la boîte : laque de nuit, étoiles d'or, médaillon à rayons */
    const peinte = (med) => toile(512, 440, (x) => {
      x.fillStyle = '#1c2a6e'; x.fillRect(0, 0, 512, 440); let s = 11; const h = () => (s = s * 16807 % 2147483647) / 2147483647;
      const etoile = (a, b, R) => { x.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = i % 2 ? R * .3 : R; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.fill(); };
      x.fillStyle = '#e9bd5e'; for (let i = 0; i < 38; i++) etoile(h() * 512, h() * 440, 4 + h() * 13);
      x.strokeStyle = '#e9bd5e'; x.lineWidth = 9; x.strokeRect(22, 22, 468, 396); x.lineWidth = 3; x.strokeRect(40, 40, 432, 360);
      if (med) { x.fillStyle = '#a81e34'; x.beginPath(); x.arc(220, 220, 118, 0, 7); x.fill(); x.lineWidth = 8; x.stroke(); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f2dcae' : '#d89a3c'; x.beginPath(); x.moveTo(220, 220); x.arc(220, 220, 100, i * Math.PI / 8, (i + 1) * Math.PI / 8); x.fill(); } x.fillStyle = '#a81e34'; x.beginPath(); x.arc(220, 220, 40, 0, 7); x.fill(); x.fillStyle = '#f2dcae'; etoile(220, 220, 30); }
    });
    const face = (med) => { const t = peinte(med); return lisse({ map: t, emissiveMap: t, emissive: 0x5a5a5a, roughness: .25, metalness: .1, envMapIntensity: 1.2 }); };
    const cote = face(false);
    mettre(new T.PlaneGeometry(.28, .23), face(true), [0, -.005, .13]);
    for (const [x, ry] of [[-.14, -Math.PI / 2], [.14, Math.PI / 2]]) mettre(new T.PlaneGeometry(.26, .23), cote, [x, -.005, 0]).rotation.y = ry;
    mettre(new T.PlaneGeometry(.28, .23), cote, [0, -.005, -.13]).rotation.y = Math.PI;
    mettre(new T.PlaneGeometry(.27, .25), noir, [0, HAUT - .004, 0]).rotation.x = -Math.PI / 2;
    for (const y of [-.12, HAUT]) { for (const z of [-.13, .13]) mettre(new T.BoxGeometry(.294, .016, .016), or, [0, y, z]); for (const x of [-.14, .14]) mettre(new T.BoxGeometry(.016, .016, .26), or, [x, y, 0]); }
    for (const x of [-.14, .14]) for (const z of [-.13, .13]) { mettre(new T.CylinderGeometry(.009, .009, .23, 10), or, [x, -.005, z]); boule(.017, or, [x, -.126, z], G, 1, 12, 8); }
    /* le couvercle, sur sa charnière au fond */
    B.couv = groupe(G, [0, BORD - .012, -.132]);
    mettre(new T.BoxGeometry(.296, .03, .272), cote, [0, .006, .134], B.couv);
    mettre(new T.BoxGeometry(.3, .012, .276), or, [0, -.006, .134], B.couv);
    boule(.015, or, [0, -.004, .276], B.couv, 1, 12, 8);
    mettre(new T.PlaneGeometry(.26, .24), velours, [0, -.013, .134], B.couv).rotation.x = Math.PI / 2;
    /* les yeux dans le noir, au premier coup d'œil */
    B.guet = groupe(G, [0, HAUT + .011, .118]); B.yg = [-1, 1].map((k) => { const g = groupe(B.guet, [k * .024, 0, 0]); boule(.0135, blanc, [0, 0, 0], g, [1, 1, .5]); const p = boule(.0072, pupille, [0, 0, .006], g, [1, 1, .6]); boule(.0025, eclat, [-.002, .003, .012], g); return { g, p }; });
    /* la manivelle */
    B.pivot = [.082, -.048, .146];
    mettre(new T.CylinderGeometry(.018, .018, .02, 20).rotateX(Math.PI / 2), or, [B.pivot[0], B.pivot[1], .136]);
    B.mani = groupe(G, B.pivot);
    mettre(new T.BoxGeometry(.056, .012, .008), or, [.028, 0, .002], B.mani);
    boule(.019, rouge, [.056, 0, .022], B.mani, [1, 1, 1.2]); mettre(new T.CylinderGeometry(.006, .006, .02, 10).rotateX(Math.PI / 2), or, [.056, 0, .008], B.mani);
    /* le tabouret */
    if (J.options.meuble !== false) {
      mettre(new T.CylinderGeometry(.27, .27, .03, 48), lisse({ color: 0x5a2c1a, roughness: .3 }), [0, -.152, 0]);
      mettre(new T.TorusGeometry(.27, .008, 10, 64).rotateX(Math.PI / 2), or, [0, -.14, 0]);
      mettre(new T.CylinderGeometry(.06, .09, .3, 24), lisse({ color: 0x4a2414, roughness: .35 }), [0, -.317, 0]);
    }
    /* le soufflet */
    B.plis = []; for (let i = 0; i < 9; i++) { const p = mettre(new T.TorusGeometry(.052 - (i % 2) * .012, .016, 10, 28).rotateX(Math.PI / 2), i % 2 ? jaune : bleu); B.plis.push(p); }
    /* le bonhomme */
    const C = B.corps = groupe(); const tete = B.tete = groupe(C);
    const col = groupe(C, [0, -.062, 0]); for (let i = 0; i < 12; i++) { const a = i * PI2 / 12; boule(.026, i % 2 ? creme : jaune, [Math.sin(a) * .05, 0, Math.cos(a) * .05], col, [1, .42, 1], 14, 10); }
    boule(.07, peau, [0, .005, 0], tete, [1.08, 1, .98], 36, 28);
    /* capuchon à deux cornes molles, grelots */
    mettre(new T.SphereGeometry(.073, 32, 16, 0, PI2, 0, Math.PI * .36), velours, [0, .006, -.004], tete, [1.1, 1.03, 1]).rotation.x = -.22;
    B.cornes = [-1, 1].map((k) => { const g = groupe(tete, [k * .04, .062, -.006]); const c = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(k * .022, .038, 0), new T.Vector3(k * .056, .044, .004)]);
      for (let i = 0; i < 9; i++) boule(.022 - i * .0019, velours, c.getPoint(i / 8).toArray(), g, 1, 14, 10); boule(.012, or, c.getPoint(1.08).toArray(), g, 1, 14, 10); return g; });
    /* une mèche */
    for (let i = 0; i < 3; i++) boule(.011 - i * .002, jaune, [(i - 1) * .008, .058 - i * .002, .052 + i * .003], tete, [1, 1.5, .8], 12, 8);
    B.yeux = [-1, 1].map((k) => {
      const g = groupe(tete, [k * .026, .012, .06]); boule(.0185, blanc, [0, 0, 0], g, [1, 1.1, .6]); const p = groupe(g, [0, 0, .01]); boule(.0118, iris, [0, 0, -.0012], p, [1, 1, .55]); boule(.0082, pupille, [0, 0, .0016], p, [1, 1, .62]); boule(.0036, eclat, [-.0035, .0042, .0068], p); boule(.0017, eclat, [.0036, -.0034, .0068], p);
      const paup = groupe(g); mettre(new T.SphereGeometry(.0198, 20, 10, 0, PI2, 0, Math.PI / 2), peau, [0, 0, 0], paup, [1.03, 1.13, .68]);
      const s = mettre(new T.TorusGeometry(.015, .0022, 6, 20, Math.PI * .6), velours, [k * .001, .019, .012], g); s.rotation.z = Math.PI * .2;
      return { g, p, paup, s, k };
    });
    boule(.0095, feutre({ color: 0xd8403a }), [0, -.009, .072], tete);
    const rose = (k) => { const m = new T.MeshBasicMaterial({ map: toile(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,40,90,.95)'); g.addColorStop(1, 'rgba(255,40,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, opacity: .2 });
      const p = mettre(new T.PlaneGeometry(.036, .026), m, [k * .045, -.012, .066], tete); p.rotation.y = k * .65; return m; };
    B.roses = [rose(-1), rose(1)];
    const trait = lisse({ color: 0x4a1020, roughness: .6 });
    B.sourire = mettre(new T.TorusGeometry(.019, .0032, 8, 24, Math.PI * .7), trait, [0, -.014, .067], tete); B.sourire.rotation.set(.28, 0, Math.PI * 1.15);
    B.o = mettre(new T.TorusGeometry(.007, .0034, 8, 20), trait, [0, -.031, .065], tete); B.o.rotation.x = .4;
    B.ah = boule(.019, trait, [0, -.031, .058], tete, [1.2, .8, .5]);
    /* les coutures : un point devant au bord du capuchon, sur la collerette et aux moufles */
    const fil = lisse({ color: 0xffe2a0, roughness: .5, emissive: 0x2a1c06 });
    const point = (a, b, par, ep = .0011) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)); const m = mettre(new T.CylinderGeometry(ep, ep, d.length(), 5), fil, a, par); m.position.addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); };
    const bordC = (a) => { const q = Math.PI * .36, v = new T.Vector3(Math.sin(q) * Math.sin(a) * .0748 * 1.1, Math.cos(q) * .0748 * 1.03, Math.sin(q) * Math.cos(a) * .0748); v.applyAxisAngle(new T.Vector3(1, 0, 0), -.22); return [v.x, v.y + .0085, v.z - .004]; };
    for (let i = 0; i < 30; i++) { const a = i * PI2 / 30; point(bordC(a), bordC(a + .12), tete); }
    /* les moufles */
    B.mains = [-1, 1].map((k) => { const g = groupe(); boule(.024, creme, [0, 0, 0], g, [1, .9, .85]); boule(.0105, creme, [-k * .02, .012, .006], g); mettre(new T.TorusGeometry(.014, .006, 8, 18).rotateX(Math.PI / 2), velours, [0, -.02, 0], g); for (let i = -1; i < 2; i++) point([i * .007, .002, .0212], [i * .009, .014, .0176], g);
      const bras = mettre(new T.CylinderGeometry(.009, .012, 1, 10), velours); return { g, bras, k, x: ressort(k * .05), y: ressort(0), z: ressort(.04) }; });
    /* la poussière d'étoiles du bond */
    const n = 70, pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [[1, .8, .3], [1, .45, .5], [.55, .8, 1]][i % 3]).flat(), 3));
    const pm = new T.PointsMaterial({ size: .022, vertexColors: true, transparent: true, depthWrite: false, map: toile(32, 32, (x) => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = i % 2 ? 4 : 15; x.lineTo(16 + Math.cos(q) * d, 16 + Math.sin(q) * d); } x.fill(); }) });
    B.pluie = new T.Points(pg, pm); B.pluie.frustumCulled = false; B.pluie.visible = false; G.add(B.pluie); B.grains = Array.from({ length: n }, () => [0, 0, 0, 0, 0, 0]);
    B.lueur = new T.PointLight(0xffb070, 0, .8, 2); B.lueur.position.set(0, .3, .2); G.add(B.lueur);
    J.ombre = J.ombres(1, G); J.ombre.poser(0, 0, -.136, 0, .25, .9);
    B.h = ressort(-.1, 90, 13); B.couvA = ressort(0, 260, 19); B.paup = ressort(.5, 220, 24); B.tx = ressort(0, 60, 11); B.ty = ressort(0, 60, 11); B.tz = ressort(0, 70, 9); B.ecr = ressort(1, 260, 12); B.rose = ressort(.2, 30, 11); B.corne = ressort(0, 90, 5);
  }

  /* la boîte à musique : exactement la vitesse de la main */
  const musique = (i) => { const f = 523.25 * Math.pow(2, TI.AIR[i] / 12); S.note({ f, d: 1.1, v: .11 }); S.note({ f: f * 2.76, d: .25, v: .025 }); S.note({ f: f * .5, d: .7, v: .025, forme: 'triangle' }); S.bruit({ f: 5200, q: 8, d: .03, v: .02 }); };
  const voix = (L, v = .09) => L.forEach(([f, f2, d, q]) => S.note({ f, f2, d, v, forme: 'triangle', retard: q }));

  function eclater() { B.pluie.visible = true; B.tp = 0; for (const g of B.grains) { const a = Math.random() * PI2, v = .15 + Math.random() * .35; g[0] = 0; g[1] = .18; g[2] = 0; g[3] = Math.cos(a) * v * .8; g[4] = .45 + Math.random() * .55; g[5] = Math.sin(a) * v * .6; } }

  function evenement(e, J) {
    if (e.k === 'note') { if (M.etat !== 'claque') musique(e.x); else S.bruit({ f: 900, q: 5, d: .04, v: .02 }); }
    else if (e.k === 'couine') voix([[700, 950, .08, 0]], .05);
    else if (e.k === 'rire') { voix([[660, 880, .09, 0], [740, 990, .09, .11], [830, 1100, .12, .22]]); B.ecr.v -= 3; B.corne.v += 4; }
    else if (e.k === 'presque') voix([[520, 420, .3, .1]], .06);
    else if (e.k === 'bond') { S.bruit({ f: 300, f2: 2400, d: .25, v: .18 }); voix([[180, 900, .35, 0], [784, 784, .18, .3], [988, 988, .18, .46], [1319, 1319, .6, .62]], .12); eclater(); J.garder(); }
    else if (e.k === 'etat') {
      if (e.x === 'claque') { S.bruit({ f: 420, f2: 90, d: .18, v: .45, type: 'lowpass' }); voix([[900, 500, .14, .05]], .07); B.couvA.v = -14; B.frisson = .6; }
      else if (e.x === 'yeux') { S.note({ f: 180, f2: 240, d: .25, v: .04, forme: 'sawtooth' }); }
      else if (e.x === 'nez') voix([[430, 520, .14, .1]], .05);
      else if (e.x === 'tete') voix([[520, 660, .12, 0], [600, 520, .16, .16]], .06);
      else if (e.x === 'recule') voix([[660, 590, .2, 0], [590, 440, .35, .25]], .07);
      else if (e.x === 'cache') S.bruit({ f: 500, f2: 200, d: .12, v: .18, type: 'lowpass' });
    }
  }

  /* ── le jeu d'acteur : chaque état donne ses intentions, les ressorts font le reste ── */
  function jouer(dt, J) {
    const E = M.etat, t = M.te, k = M.t; let h = -.1, couv = 0, paup = .1, regx = 0, regy = 0, tx = 0, ty = 0, tz = 0, ecr = 1, rose = .22, bouche = 'o', mains = 'bas', guet = false, sourcil = .1;
    const clig = (k % 3.7) < .13 || (k % 9.1) < .11;
    if (E === 'yeux') { guet = true; couv = .17; regx = Math.sin(t * 2.1) > .3 ? 1 : Math.sin(t * 2.1) < -.3 ? -1 : 0; if (M.silence > 1) regx = .9; }
    else if (E === 'nez') { h = .108; paup = .22; regx = t < 1.4 ? Math.sin(t * 4.2) : .6 * Math.sin(k * .6); regy = t > 1.4 ? .2 : 0; mains = 'bord'; sourcil = .35; rose = .3; tz = .06 * Math.sin(k * 1.3); }
    else if (E === 'tete') { h = .165; paup = .18; rose = .75; bouche = 'sourire'; mains = 'bord'; sourcil = .15; ty = -.12; tz = .14 * Math.sin(k * 1.6); tx = .1 * Math.sin(k * .8);
      /* il croise notre regard, et détourne aussitôt le sien */
      if (t % 6.4 > 1.5 && t % 6.4 < 3.2) { regx = .9; regy = -.6; tx = .35; ty = -.22; rose = .95; }
      /* trop ému : il se cache les yeux… et regarde entre ses moufles */
      if (t % 6.4 > 4 && t % 6.4 < 5.9) { mains = 'cache'; rose = 1; ty = -.1; tz = .04; paup = t % 6.4 > 5.1 ? .15 : .9; } }
    else if (E === 'claque') { if (t > 1.3) { guet = t % 1 < .8; couv = .12; paup = .35; regx = Math.sin(t * 9); } }
    else if (E === 'elan') { if (t < .28) { h = .15; ecr = 1.12; paup = .1; rose = .6; } else { h = .06; ecr = .6; paup = .95; B.frisson = .1; } couv = .05; bouche = 'o'; }
    else if (E === 'bond') { h = .285; ecr = t < .18 ? 1.35 : 1; paup = 0; rose = .6; bouche = 'ah'; mains = 'haut'; sourcil = .5; }
    else if (E === 'fier') { h = .25 + .008 * Math.sin(k * 9); paup = t > 1.1 && t < 2.2 ? .92 : .05; rose = .8; bouche = t < .9 ? 'ah' : 'sourire'; mains = t < 1.1 ? 'haut' : t < 2.4 ? 'hanches' : 'coucou'; ty = t > 1.1 && t < 2.2 ? .22 : 0; ecr = t > 1.1 && t < 2.2 ? 1.07 : 1;
      if (t > 2.4 && t < 3) { ty = -.42; paup = .9; h -= .035; mains = 'hanches'; bouche = 'sourire'; } sourcil = .4; tz = Math.sin(k * 5) * .08; }
    else if (E === 'recule') { const q = Math.min(1, t / 2.4); h = .21 - Math.max(0, q - .42) * .53; paup = .35; rose = 1; bouche = 'sourire'; mains = t < 1.9 ? 'coucou' : 'bord'; regx = t > .8 ? .3 : 0; ty = -.18 * Math.max(0, q - .42); tz = .08 * Math.sin(t * 6); h += .012 * Math.abs(Math.sin(t * 7)); }
    else if (E === 'attend') { h = .2 + .006 * Math.sin(k * 2); paup = .1; rose = .6; bouche = 'sourire'; mains = (k % 7) < 2.2 ? 'coucou' : 'bord'; tz = .2 * Math.sin(k * .9); tx = (k % 7) > 4 ? .3 : 0; regx = (k % 7) > 4 ? .7 : 0; if (M.v > .05) { tz = .25 * Math.sin(M.angle * PI2); bouche = (M.note % 2) ? 'ah' : 'sourire'; h += .01 * Math.abs(Math.sin(M.angle * PI2 * 2)); } }
    if ((E === 'nez' || E === 'tete') && M.tremble > 0) { h -= .03; paup = .5; B.frisson = .1; regx = -regx; bouche = 'o'; }
    if (doigt && doigt.tourne && (E === 'nez' || E === 'tete') && M.silence === 0) { tz += .1 * Math.sin(M.angle * PI2); }
    const R = [[B.h, h], [B.couvA, couv], [B.paup, clig && paup < .5 ? 1 : paup], [B.tx, tx], [B.ty, ty], [B.tz, tz], [B.ecr, ecr], [B.rose, rose]];
    B.h.k = E === 'bond' ? 240 : E === 'recule' ? 60 : 90; B.h.a = E === 'bond' ? 8 : 13;
    for (const [s, b] of R) { s.but = b; s.pas(dt); }
    B.corne.but = 0; B.corne.v += -B.h.v * dt * 14; B.corne.pas(dt);
    B.frisson = Math.max(0, (B.frisson || 0) - dt); const fr = B.frisson > 0 ? Math.sin(k * 70) * .004 * Math.min(1, B.frisson * 3) : 0;
    /* le corps et son soufflet */
    const y = B.h.x, vu = y > .02; B.corps.position.set(fr, y, .012); B.tete.rotation.set(B.ty.x, B.tx.x, B.tz.x, 'YXZ'); B.tete.scale.set(1 / Math.sqrt(B.ecr.x), B.ecr.x, 1 / Math.sqrt(B.ecr.x));
    B.tete.position.y = (B.ecr.x - 1) * .07;
    B.corps.visible = vu; const bas = -.02, sommet = y - .078;
    B.plis.forEach((p, i) => { p.visible = vu && sommet > HAUT - .03; p.position.set(fr * i / 9, bas + (sommet - bas) * (i + .5) / 9, .012); p.visible = p.visible && p.position.y > HAUT - .012; p.scale.y = borne((sommet - bas) / 9 / .022, .4, 2.2); });
    /* le couvercle repose sur sa tête quand elle le soulève */
    let A = Math.max(0, B.couvA.x);
    if (vu) for (const [dz, dy] of [[0, .086], [.055, .062]]) A = Math.max(A, Math.atan2(y + dy - BORD, .132 + .012 + dz));
    if (E === 'bond' || E === 'fier' || E === 'attend' || (E === 'recule' && t < 1.6)) A = 1.95; else A = Math.min(A, 1.2);
    if (B.haut === undefined) B.haut = A; B.haut += (A - B.haut) * Math.min(1, dt * (E === 'claque' ? 40 : E === 'bond' ? 30 : 11));
    B.couv.rotation.x = -B.haut + fr;
    /* les yeux */
    for (const o of B.yeux) { o.p.position.set(regx * .006, regy * .005, .0105); o.paup.rotation.x = -.55 + B.paup.x * 2.05; o.s.position.y = .019 + sourcil * .012; o.s.rotation.z = Math.PI * .2 - o.k * sourcil * .35; }
    B.guet.visible = guet && B.haut > .05; for (const o of B.yg) { o.p.position.x = regx * .005; o.g.scale.y = clig ? .12 : 1; }
    B.roses.forEach((m) => { m.opacity = B.rose.x; });
    B.o.visible = bouche === 'o'; B.sourire.visible = bouche === 'sourire'; B.ah.visible = bouche === 'ah';
    B.cornes.forEach((c, i) => { c.rotation.z = (i ? 1 : -1) * B.corne.x; });
    /* les mains */
    for (const m of B.mains) {
      let p = [m.k * .04, y - .1, .03];
      if (mains === 'bord') p = [m.k * .085, HAUT + .03 + (E === 'recule' ? .005 : 0), .128];
      else if (mains === 'haut') p = [m.k * .14, y + .085, .03];
      else if (mains === 'cache') p = [m.k * (m.k > 0 && t % 6.4 > 5.1 ? .062 : .027), y + (m.k > 0 && t % 6.4 > 5.1 ? -.012 : .014), .112];
      else if (mains === 'hanches') p = [m.k * .095, y - .075, .06];
      else if (mains === 'coucou') p = m.k > 0 ? [.125 + Math.sin(k * 11) * .022, y + .035 + Math.abs(Math.cos(k * 11)) * .006, .07] : [-.085, HAUT + .03, .128];
      m.x.but = p[0]; m.y.but = p[1]; m.z.but = p[2]; const X = m.x.pas(dt), Y = m.y.pas(dt), Z = m.z.pas(dt);
      const vis = vu && mains !== 'bas'; m.g.visible = m.bras.visible = vis; m.g.position.set(X + fr, Y, Z); m.g.rotation.z = mains === 'haut' ? -m.k * .5 : mains === 'coucou' && m.k > 0 ? Math.sin(k * 11) * .45 : 0;
      const a = new T.Vector3(m.k * .035, Math.max(HAUT - .02, y - .072), .02), d = new T.Vector3(X, Y - .018, Z).sub(a); m.bras.position.copy(a).addScaledVector(d, .5); m.bras.scale.y = d.length(); m.bras.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    }
    B.lueur.intensity += (((E === 'bond' || E === 'fier' || E === 'attend') ? .18 : 0) - B.lueur.intensity) * Math.min(1, dt * 5);
    B.mani.rotation.z = -M.angle * PI2 + (B.appel > 0 ? Math.sin(k * 14) * .22 * B.appel : 0); B.appel = Math.max(0, (B.appel || 0) - dt * 1.4);
    if (B.pluie.visible) { B.tp += dt; const p = B.pluie.geometry.attributes.position; B.grains.forEach((g, i) => { g[4] -= .8 * dt; g[3] *= .97; g[5] *= .97; g[4] *= .98; g[0] += g[3] * dt; g[1] += g[4] * dt; g[2] += g[5] * dt; p.setXYZ(i, g[0], Math.max(-.13, g[1]), g[2]); }); p.needsUpdate = true; B.pluie.material.opacity = borne(3 - B.tp, 0, 1); if (B.tp > 3) B.pluie.visible = false; }
    return R.some(([s]) => s.vif()) || Math.abs(A - B.haut) > .003 || B.pluie.visible || B.frisson > 0 || B.appel > 0;
  }

  JX.jeu({
    nom: 'timide', objet: { dist: .98, el: -17, champ: 37, cible: [0, .14, 0] },
    preparer(J) {
      T = r.THREE; S = JX.son; M = J.monde = TI.monde(J.lire() || {}); construire(J); doigt = null; J.vivre = 3;
      /* il se souvient : le couvercle est déjà un peu ouvert, ou il nous attend */
      for (let i = 0; i < 90; i++) { M.pas(1 / 30); M.ev.length = 0; jouer(1 / 30, J); }
    },
    reveiller(J) {
      J.vivre = 3; const batt = () => { J.minuteur = r.setTimeout(() => { if (!J.eveil) return; J.vivre = 2.5; if (M.etat === 'cache' && !doigt) B.appel = 1; J.demander(); batt(); }, 3500 + Math.random() * 2500); }; batt();
      if (M.etat === 'attend') voix([[660, 880, .12, .2], [880, 780, .2, .36]]);
    },
    endormir(J) { r.clearTimeout(J.minuteur); doigt = null; },
    etat: () => ({ bonds: M.bonds }),
    pas(dt, J) {
      M.pas(dt); for (const e of M.ev) evenement(e, J); M.ev.length = 0;
      const vif = jouer(dt, J); J.vivre = Math.max(0, J.vivre - dt);
      return vif || !!doigt || J.vivre > 0 || M.v > 0 || M.silence < 16 || !['cache', 'attend'].includes(M.etat);
    },
    bas(p, J) {
      if (doigt) return;
      const c = J.projeter(...B.pivot, B.G), u = J.projeter(B.pivot[0] + .056, B.pivot[1], B.pivot[2], B.G), R = Math.max(70, Math.hypot(u.x - c.x, u.y - c.y) * 3);
      const tourne = Math.hypot(p.x - c.x, p.y - c.y) < R;
      doigt = { id: p.id, c, tourne, a: Math.atan2(p.y - c.y, p.x - c.x), x: p.x, y: p.y, t: performance.now(), d: 0 };
      J.vivre = 2;
    },
    bouge(p, J) {
      if (!doigt || p.id !== doigt.id) return; doigt.d = Math.max(doigt.d, Math.hypot(p.x - doigt.x, p.y - doigt.y));
      if (!doigt.tourne) return;
      const dx = p.x - doigt.c.x, dy = p.y - doigt.c.y; if (Math.hypot(dx, dy) < 12) return;
      const a = Math.atan2(dy, dx); let da = a - doigt.a; da = Math.atan2(Math.sin(da), Math.cos(da)); doigt.a = a;
      /* les deux sens jouent : la main choisit */
      if (Math.abs(da) < 2.2) { M.tourner(Math.abs(da) / PI2); if (da < 0) M.angle += 2 * da / PI2; J.demander(); }
    },
    haut(p, J, annule) {
      if (!doigt || p.id !== doigt.id) return; const d = doigt; doigt = null;
      if (annule || d.d > 14) return;
      const h = J.projeter(0, .12, .13, B.G), c = J.projeter(...B.pivot, B.G);
      if (Math.hypot(p.x - c.x, p.y - c.y) < 40) { B.appel = 1; S.bruit({ f: 2400, q: 6, d: .05, v: .08 }); M.tourner(TI.PAR_NOTE); }
      else { M.toc(p.y < h.y + 40 && performance.now() - d.t < 160); S.bruit({ f: 260, q: 3, d: .08, v: .25, type: 'lowpass' }); }
      J.vivre = 2;
    },
    fermer() { B = null; },
  });
})(typeof window !== 'undefined' ? window : globalThis);
