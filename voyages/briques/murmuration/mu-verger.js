/* Le verger de juin : décor peint en couches, cerises posées par le code, troupe d'étourneaux (mu-etourneau.js).
   Unités : le décimètre. Deux mondes : l'arbre (cadrages « verger » et « arbre ») et la branche (gros plan, autour de x = 1000). */
(function () {
  'use strict';
  const MU = window.MU, ET = window.MUEtourneau;
  if (!MU || !ET) return;
  // points relevés sur les images peintes (pixels de cerisier.webp et branche.webp)
  const BOIS = [[627,657],[452,579],[695,749],[1046,622],[790,184],[870,632],[513,623],[640,235],[830,693],[911,681],[433,417],[1277,534],[588,754],[857,545],[369,382],[869,460],[556,594],[461,450],[1044,351],[666,715],[598,376],[469,389],[1051,571],[815,476],[360,346],[825,579],[381,596],[550,731],[928,409],[335,572],[530,491],[694,236],[308,372],[238,735],[857,733],[675,269],[960,638],[560,554],[356,252],[803,734],[1245,502],[601,618],[277,759],[577,507],[1116,536],[888,366],[633,338],[1141,667],[825,614],[284,590],[1096,645],[471,344],[1355,535],[591,318],[484,756],[837,658],[260,354],[220,576],[641,191],[610,271],[649,304],[871,126],[1209,526],[822,521],[863,500],[461,484]];
  const FEUILLES = [[1095,408],[779,434],[888,776],[1066,775],[533,261],[104,544],[1357,759],[1277,314],[315,698],[826,16],[1131,173],[671,413],[631,131],[607,80],[986,506],[758,792],[166,777],[177,261],[92,826],[1123,281],[821,342],[966,722],[594,461],[94,744],[757,85],[1417,267],[295,282],[1027,291],[1000,400],[1314,233],[1019,859],[1261,663],[1469,579],[171,625],[345,193],[1324,455],[253,653],[642,546],[252,516],[1177,310],[1393,465],[182,211],[1115,338],[243,240],[1235,807],[1205,143],[528,433],[268,188],[1278,731],[955,109],[526,66],[715,618],[930,308],[1246,451],[924,60]];
  const BRANCHE = [[100,180,333],[150,124,343],[200,74,395],[250,234,309],[300,248,306],[350,251,306],[400,251,308],[450,249,300],[500,245,296],[550,240,290],[600,238,283],[650,238,278],[700,237,274],[750,236,272],[800,235,270],[850,233,264],[900,228,258],[950,221,250],[1000,206,241],[1050,209,233],[1100,201,227],[1150,202,224],[1200,200,225],[1250,191,216],[1300,139,220],[1350,114,237],[1400,194,204],[1450,177,185]];
  const P = {                       // découpes de objets.webp [x, y, l, h]
    cerise: [70,16,135,228], noire: [323,17,136,226], paire: [545,25,190,210], trois: [794,23,201,217], entamee: [1326,14,148,230],
    queue: [342,284,114,197], herbe: [1029,765,230,246], pavot: [516,778,230,233], marguerite: [789,787,211,224],
    plume: [46,774,173,235], plumeb: [293,780,140,231], feuille: [1061,527,170,224], panier: [532,521,207,226], cageot: [778,561,239,171], disque: [1310,762,194,246] };
  const D = 140, PI = Math.PI;
  const lerp = (a, b, k) => a + (b - a) * k, doux = k => { k = Math.min(1, Math.max(0, k)); return k*k*(3-2*k); };
  let T, H = MU.hasard(616), pret = null, M, temps = 0, cadrage = 'verger', voulu = 'verger', fondu = 0, calme = 0;
  const vue = { h: 70, x: 0, y: 0 }, CADRES = { verger: { h: 70, x: 0, y: 0 }, arbre: { h: 45, x: 0, y: -2.5 } };
  const epouv = { a: 0, va: 0, hy: 0, vh: 0 };
  const entre = (a, b) => a + H() * (b - a);
  const TS = 52/1024, TB = -29, ARBRE = (ix, iy) => [(ix - 768) * TS, TB + (1024 - iy) * TS];
  const BR = (ix, iy) => [1000 + (ix - 768) * 17/1536, -.9 - (iy - 300) * 17/1536];
  const EPX = -43, EPY = -31, EPS = 27/1312;

  const VS = `varying vec2 v; uniform vec4 decoupe; void main(){ v = decoupe.xy + vec2(uv.x, 1.-uv.y)*decoupe.zw; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
  const FS = `uniform sampler2D map; uniform vec3 teinte; uniform float coupe; varying vec2 v;
    void main(){ vec4 t = texture2D(map, v); if(t.a < coupe) discard; gl_FragColor = vec4(t.rgb*teinte, coupe > 0. ? smoothstep(.2,.8,t.a) : 1.); }`;
  const tex = img => { const t = new T.Texture(img); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; };
  function couche(sc, map, l, h, x, y, z, { coupe = .4, teinte = [1,1,1], d = D, cx = 0 } = {}) {
    const m = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: map }, decoupe: { value: new T.Vector4(0,0,1,1) },
      teinte: { value: new T.Vector3(...teinte) }, coupe: { value: coupe } } });
    m.alphaToCoverage = coupe > 0;
    const o = new T.Mesh(new T.PlaneGeometry(l, h), m), k = (d - z) / d;
    o.position.set(cx + (x - cx)*k, y*k, z); o.scale.set(k, k, 1); o.frustumCulled = false; sc.add(o);
    return o;
  }
  // lot de vignettes (cerises, herbes, plumes) : un seul tracé, réécrit à chaque image
  function lot(sc, map, max, ordre) {
    const pos = new Float32Array(max*12), uv = new Float32Array(max*8), al = new Float32Array(max*4), idx = new Uint16Array(max*6);
    for (let i = 0; i < max; i++) idx.set([0,1,2,2,1,3].map(k => i*4 + k), i*6);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('al', new T.BufferAttribute(al, 1));
    g.setIndex(new T.BufferAttribute(idx, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { map: { value: map } },
      vertexShader: `attribute float al; varying vec2 v; varying float a; void main(){ v=uv; a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying float a; void main(){ vec4 t = map_(v); if(t.a*a<.02) discard; gl_FragColor=vec4(t.rgb, t.a*a); }`.replace('map_(v)', 'texture2D(map, v)') });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre; sc.add(o);
    let n = 0;
    return {
      debut() { n = 0; },
      // (x,y,z) : le point d'ancrage ; ax, ay : sa place dans la vignette (0..1, ay depuis le haut)
      met(p, x, y, z, h, angle = 0, a = 1, ax = .5, ay = .5, miroir = 1) {
        if (n >= max) return;
        const l = h * p[2] / p[3], c = Math.cos(angle), s = Math.sin(angle);
        for (let j = 0; j < 4; j++) {
          const u = j & 1, w = j >> 1, dx = (u - ax) * l * miroir, dy = (ay - w) * h;
          pos.set([x + dx*c - dy*s, y + dx*s + dy*c, z], (n*4+j)*3);
          uv.set([(p[0] + u*p[2]) / 1536, (p[1] + w*p[3]) / 1024], (n*4+j)*2); al[n*4+j] = a;
        }
        n++;
      },
      fin() { g.setDrawRange(0, n*6); for (const k of ['position','uv','al']) g.attributes[k].needsUpdate = true; }
    };
  }

  function construire(I) {
    T = MU.T;
    const t = {}; for (const k in I) t[k] = tex(I[k]);
    const arbre = { sc: new T.Scene(), cam: new T.PerspectiveCamera(28, 1.6, 1, 600), perchoirs: [], oiseaux: [] };
    const branche = { sc: new T.Scene(), cam: new T.PerspectiveCamera(28, 1.6, 1, 200), perchoirs: [], oiseaux: [] };
    M = { t, arbre, branche, chutes: [], plumes: [] };
    arbre.cam.position.set(0, 0, D); branche.cam.position.set(1000, 0, 15.24);
    for (const m of [arbre, branche]) {
      m.troupe = ET.creer(T, t.etourneau, 140); m.troupe.maillages.forEach(x => m.sc.add(x));
      const u = m.troupe.uniforms; u.soleil.value.set(-.65, .65, .5); u.lumiere.value.set(1.16, 1.11, .98); u.ciel.value.set(.78, .9, .92);
    }
    // --- le verger
    M.fond = couche(arbre.sc, t.verger, 1.78, 1, 0, 0, -60, { coupe: 0 });
    M.ombre = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 v; void main(){ float d=length(v); gl_FragColor=vec4(.03,.08,.0,.55*(1.-smoothstep(.15,1.,d))); }` }));
    M.ombre.scale.set(58, 9, 1); M.ombre.position.set(0, -28.5, -3); M.ombre.renderOrder = -1; arbre.sc.add(M.ombre);
    M.tronc = couche(arbre.sc, t.cerisier, 1536*TS, 52, 0, TB + 26, -.8);
    M.feuilles = couche(arbre.sc, t.feuillage, 1536*TS, 52, 0, TB + 26, 2.1, { teinte: [1.04,1.04,.98] });
    M.x0 = M.tronc.position.x; M.x1 = M.feuilles.position.x; M.secoue = 0;
    arbre.troupe.uniforms.lisere.value = .55;
    // la silhouette de l'arbre : rien n'est posé ni pendu hors de ce qui est peint
    const toile = document.createElement('canvas'); toile.width = 768; toile.height = 512;
    const cx2 = toile.getContext('2d'); cx2.drawImage(I.cerisier, 0, 0, 768, 512);
    const alpha = cx2.getImageData(0, 0, 768, 512).data;
    const plein = (ix, iy) => { const u = Math.round(ix/2), v = Math.round(iy/2); return u > 1 && v > 1 && u < 766 && v < 510 && alpha[(v*768 + u)*4 + 3] > 200; };
    const peint = (wx, wy) => { const ix = wx/TS + 768, iy = 1024 - (wy - TB)/TS; return plein(ix, iy) && (plein(ix - 9, iy) || plein(ix + 9, iy)); };
    const corps = couche(arbre.sc, t.epouvantail, 1199*EPS, 27, EPX, EPY + 13.5, 1);
    const chapeau = couche(arbre.sc, t.chapeau, 1199*EPS, 160*EPS, EPX, EPY + 27 - 80*EPS, 1.2);
    M.corps = corps; M.chapeau = chapeau;
    M.lotA = lot(arbre.sc, t.objets, 340, 2); M.lotB = lot(branche.sc, t.objets, 90, 2);
    // --- la branche
    M.flou = couche(branche.sc, t.flou, 1.78, 1, 1000, 0, -8, { coupe: 0, d: 15.24, cx: 1000 });
    const [bx, by] = BR(768, 387);
    couche(branche.sc, t.branche, 17, 17*774/1536, bx, by, -.35, { d: 15.24, cx: 1000 });

    // --- perchoirs et cerises
    const perchoir = (m, x, y, z, bois) => { const p = { x, y, z, bois, pris: null, sens: H() < .5 ? 1 : -1, c: null }; m.perchoirs.push(p); return p; };
    for (const [list, bois] of [[BOIS, true], [FEUILLES, false]]) for (const [ix, iy] of list) {
      const [x, y] = ARBRE(ix, iy), p = perchoir(arbre, x, y, H() < .62 ? entre(.5, 1.1) : entre(2.9, 3.4), bois);
      const cs = [1, -1].map(k => p.sens*k).find(k => peint(x + k*.85, y + .1) && peint(x + k*.85, y - .9));
      if (cs && H() < .8) p.c = { sens: cs, a: 1, type: H() < .45 ? 'paire' : H() < .5 ? 'trois' : H() < .6 ? 'noire' : 'cerise', retour: 0 };
    }
    // en haut et sur les bords : quelques oiseaux découpés sur le ciel
    const cimes = [];
    for (let ix = 90; ix < 1470; ix += 105) for (let iy = 8; iy < 640; iy += 4) if (plein(ix, iy + 6) && plein(ix - 6, iy + 14) && plein(ix + 6, iy + 14)) {
      const [x, y] = ARBRE(ix, iy + 8), p = perchoir(arbre, x, y, 3.1, false); p.cime = true; cimes.push(p); break; }
    M.decor = [];
    for (let i = 0; i < 90; i++) { const [ix, iy] = FEUILLES[Math.floor(H()*FEUILLES.length)], [x, y] = ARBRE(ix + entre(-45, 45), iy + entre(-20, 40));
      if (!peint(x, y) || !peint(x, y - 1)) continue;
      M.decor.push({ x, y, z: H() < .5 ? -.3 : 2.4, h: entre(1.2, 1.6), type: ['paire','trois','cerise','noire','paire'][i % 5], a: entre(-.2, .2), g: H()*9 }); }
    // la branche : places relevées sur le dessus du bois
    const dessus = ix => { let i = 0; while (i < BRANCHE.length - 2 && BRANCHE[i+1][0] < ix) i++; const a = BRANCHE[i], b = BRANCHE[i+1], k = (ix - a[0])/(b[0] - a[0]); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
    for (const [ix, sens] of [[330, 1], [495, -1], [665, 1], [850, -1], [1010, 1], [1180, -1]]) {
      const [h, bas] = dessus(ix), [x, y] = BR(ix, h + 5), p = perchoir(branche, x, y, 0, true);
      p.sens = sens; p.bas = bas;
      p.c = { a: 1, type: sens > 0 ? 'paire' : 'cerise', retour: 0 };
    }
    // --- la troupe
    const oiseau = (m, taille, v) => { const b = { m, taille, o: { x: 0, y: 0, z: 0, taille, var: v, lacet: 0 }, etat: 'absent', t: 0, dur: 1, g: H(), geste: 'pose', p: null, porte: null }; m.oiseaux.push(b); return b; };
    for (let i = 0; i < 92; i++) {
      const b = oiseau(arbre, entre(1.4, 1.62), i & 1); b.taille = b.o.taille;
      if (i < 62) { const p = i < cimes.length ? cimes[i] : libre(arbre); if (p) percher(b, p); if (i < cimes.length) { b.o.var = 0; b.o.taille = b.taille = 1.75; } }
      else if (i < 74) auSol(b);
      else { b.etat = 'absent'; b.t = 0; b.dur = .5 + Math.floor((i-74)/4)*2.2 + H()*.6; }
    }
    for (let i = 0; i < 6; i++) if (i !== 3) { const b = oiseau(branche, 1, [0,1,1,0,0,1][i]); percher(b, branche.perchoirs[i]); b.dur = entre(.5, 4); }
    M.chapeautes = [[378,124,0],[604,24,1],[834,124,1]].map(([ix, iy, v], i) => { const b = { m: arbre, o: { x: 0, y: 0, z: 1.6, taille: 1.8, var: v, lacet: i === 2 ? .3 : PI - .3 }, g: H(), t: H()*5, ix, iy, etat: 'chapeau', dur: 0, chant: 0 }; return b; });
    [M.arbre.oiseaux, M.branche.oiseaux, M.chapeautes].forEach((l, k) => l.forEach((b, n) => { b.num = [0, 200, 300][k] + n; }));
  }

  const tourner = (o, but, k) => { const d = Math.atan2(Math.sin(but - o.lacet), Math.cos(but - o.lacet)); o.lacet += d*Math.min(1, k); };
  // des places éloignées d'au moins une envergure et demie
  function places(n, rx, ry, rz, ecart) {
    const l = [];
    for (let k = 0; l.length < n && k < 60000; k++) {
      const p = [entre(-1, 1), entre(-1, 1), entre(-1, 1)]; if (p[0]*p[0] + p[1]*p[1] + p[2]*p[2] > 1) continue;
      p[0] *= rx; p[1] *= ry; p[2] *= rz; const e = k > 30000 ? ecart*.8 : ecart;
      if (l.every(q => Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]) > e)) l.push(p);
    }
    while (l.length < n) l.push([entre(-rx, rx), entre(-ry, ry), entre(-rz, rz)]);
    return l;
  }
  // chaque oiseau a son numéro : le bec suit le son s'il existe
  const resteSon = n => (MU.sons && MU.sons.reste && MU.sons.reste(n)) || 0;
  const becSon = b => { if (resteSon(b.num) > 0 && MU.sons.enveloppe) b.o.bec = MU.sons.enveloppe(b.num); };
  const libre = (m, pres) => {
    let best = null, bv = 1e9;
    for (let k = 0; k < 14; k++) { const p = m.perchoirs[Math.floor(H()*m.perchoirs.length)]; if (p.pris) continue;
      const v = pres ? Math.hypot(p.x - pres.o.x, p.y - pres.o.y) + H()*14 : H(); if (v < bv) { bv = v; best = p; } }
    return best;
  };
  const cap = (sens, g) => sens > 0 ? -(.12 + g*.6) : PI + (.12 + g*.6);
  function percher(b, p) {
    b.etat = 'perche'; b.p = p; p.pris = b; b.t = 0; b.geste = 'pose'; b.dur = entre(1, 5);
    Object.assign(b.o, { x: p.x, y: p.y, z: p.z, prise: true, lacet: cap(p.sens, b.g), tangage: 0, sombre: p.cime ? .45 : 0 });
  }
  function auSol(b) {
    b.etat = 'sol'; b.p = null; b.t = 0; b.geste = 'picore'; b.dur = entre(1, 3);
    Object.assign(b.o, { x: entre(-20, 44), y: entre(-33, -29), z: entre(3, 6), prise: false, sombre: 0, lacet: cap(H() < .5 ? 1 : -1, b.g) });
  }
  const lacher = b => { if (b.p) { b.p.pris = null; b.p = null; } b.porte = null; };
  function voler(b, cible, delai = 0, vite = 1) {
    const a = [b.o.x, b.o.y, b.o.z], c = [cible.x, cible.y, cible.z];
    lacher(b); if (cible.perchoir) { cible.perchoir.pris = b; b.p = cible.perchoir; }
    const d = Math.hypot(c[0]-a[0], c[1]-a[1]), e = b.m === M.branche ? .12 : 1;
    b.etat = 'vol'; b.t = -delai; b.a = a; b.c = c; b.cible = cible;
    b.k = [(a[0]+c[0])/2 + entre(-6, 6)*e, Math.max(a[1], c[1]) + (3 + d*.18)*e + entre(0, 4)*e, (a[2]+c[2])/2 + entre(0, 5)*e];
    b.dur = Math.max(.75, (b.m === M.branche ? d*.16 + .5 : d/24 + .45)) / vite;
    b.o.lacet = c[0] >= a[0] ? -.15 : PI + .15; b.o.prise = false;
  }
  const versPerchoir = p => ({ x: p.x, y: p.y, z: p.z, perchoir: p });
  function repartir(b, delai = 0) { const p = libre(b.m, H() < .7 ? b : null); if (p) voler(b, versPerchoir(p), delai); else { b.dur = b.t + 2; } }
  // bout du bec dans le monde, pour la cerise emportée
  function bec(o) {
    let x = .97, y = 1.65;
    const tourne = (cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy; x = cx + dx*c - dy*s; y = cy + dx*s + dy*c; };
    tourne(.286, 1.31, -(o.tt || 0)); tourne(-.086, .57, -(o.ct || 0)); y -= (o.acc || 0)*.24;
    return [o.x + Math.cos(o.lacet)*x*o.taille, o.y + y*o.taille, o.z - Math.sin(o.lacet)*x*o.taille];
  }
  const tombe = (m, type, p, h) => { if (M.chutes.length < 40) M.chutes.push({ m, type, x: p[0], y: p[1], z: p[2], h, vy: 0, vx: entre(-1, 1)*h*.6, a: 0, va: entre(-4, 4), t: 0 }); };
  const plumer = (m, x, y, z, h) => { if (M.plumes.length < 14) M.plumes.push({ m, x, y, z, h, t: 0, g: H()*9, type: H() < .5 ? 'plume' : 'plumeb' }); };

  function animer(b, dt) {
    const o = b.o; b.t += dt;
    const loin = b.m === M.arbre;
    if (b.etat === 'perche') {
      const p = b.p;
      o.x = p.x; o.y = p.y; o.z = p.z;
      if (b.geste === 'cueille') {                      // tirer la cerise sous la branche, puis la manger
        ET.poser(o, 'attente', 0, b.g);
        const k = doux(b.t/.45) * (1 - doux((b.t - .75)/.4)), tire = b.t > .5 && b.t < .8 ? Math.sin(b.t*38)*.09 : 0;
        o.tl = 0; o.ct = .9*k + tire; o.tt = 1.2*k; o.acc = .5*k; o.bec = b.t > .3 && b.t < .55 ? .5 : .12;
        if (b.t > .75 && p.c && p.c.a > .9 && !b.porte) { b.porte = p.c.type === 'noire' ? 'noire' : 'cerise'; p.c.a = 0; p.c.retour = entre(20, 45); MU.dire('cerise', { x: o.x }); }
        if (b.porte && b.t > 1.3) { o.tt = -.25 + .18*Math.sin(b.t*15); o.bec = .2 + .2*Math.sin(b.t*22); }
        if (b.porte && b.t > b.dur - .5 && !b.lache) { b.lache = true; if (b.g + H() < .7) tombe(b.m, H() < .5 ? 'entamee' : b.porte, bec(o), (loin ? 1.5 : .55)); b.porte = null; }
      } else ET.poser(o, b.geste, b.t, b.g);
      o.prise = true; o.lacet = b.lacet != null ? b.lacet : cap(b.geste === 'cueille' && p.c && p.c.sens ? p.c.sens : p.sens, b.g);
      if (b.t > b.dur) suivant(b);
    } else if (b.etat === 'sol') {
      ET.poser(o, b.geste, b.t, b.g); o.prise = false;
      if (b.geste === 'marche') o.x += Math.cos(o.lacet) * 2.3 * dt;
      if (b.t > b.dur) {
        b.t = 0; b.g = H();
        if (H() < .1) repartir(b);
        else { b.geste = ['picore','picore','marche','marche','pose'][Math.floor(H()*5)]; b.dur = entre(.8, 2.6);
          if (b.geste === 'marche' && (H() < .3 || o.x > 46 || o.x < -22)) o.lacet = cap(o.x > 12 ? -1 : 1, H()); }
      }
    } else if (b.etat === 'vol') {
      if (b.t < 0) { ET.poser(o, 'attente', temps, b.g); o.acc = .5; return; }
      const u = Math.min(1, b.t / b.dur), e = u*u*(3 - 2*u)*.6 + u*.4, v = 1 - e;
      const px = o.x, py = o.y;
      o.x = v*v*b.a[0] + 2*v*e*b.k[0] + e*e*b.c[0]; o.y = v*v*b.a[1] + 2*v*e*b.k[1] + e*e*b.c[1]; o.z = v*v*b.a[2] + 2*v*e*b.k[2] + e*e*b.c[2];
      const reste = b.dur - b.t; o.taille = lerp(o.taille, b.taille, Math.min(1, dt*2.5)); o.sombre = (o.sombre || 0) * Math.exp(-dt*1.2);
      if (reste < .42) ET.poser(o, 'atterrit', 1 - reste/.42, b.g);
      else if (b.t < .28) ET.poser(o, 'envol', b.t, b.g);
      else ET.poser(o, 'vol', b.t, b.g);
      const dx = o.x - px, dy = o.y - py, dz = b.k[2] - b.a[2];
      if (reste > .3) { tourner(o, Math.atan2(-((b.c[2] - b.a[2])*.3), dx || .01), dt*12); o.tangage = Math.max(-.5, Math.min(.6, Math.atan2(dy, Math.abs(dx) + .02)*.6)); }
      else { tourner(o, b.c[0] >= b.a[0] ? -.3 : PI + .3, dt*9); o.tangage = .1; }
      o.roulis = reste > .42 ? .42*Math.cos(o.lacet) : 0;
      if (u >= 1) {
        if (b.cible.perchoir) { percher(b, b.cible.perchoir); b.lacet = null; MU.dire('pose', { x: b.o.x }); voisins(b); }
        else if (b.cible.sol) { const z = o.z; auSol(b); Object.assign(o, { x: b.cible.x, y: b.cible.y, z }); }
        else if (b.cible.nuage) { b.etat = 'nuage'; b.t = 0; }
        else { b.etat = 'absent'; b.t = 0; b.dur = entre(3, 7); }
      }
    } else if (b.etat === 'jaillit') {
      if (b.t < 0) { ET.poser(o, 'attente', temps, b.g); o.acc = .7; return; }
      const f = Math.exp(-dt*1.5); b.v[0] *= f; b.v[1] *= f; b.v[2] *= f;
      o.x += b.v[0]*dt; o.y += b.v[1]*dt; o.z += b.v[2]*dt;
      ET.poser(o, b.t < .28 ? 'envol' : 'vol', b.t, b.g); o.prise = false; o.sombre = Math.min(1, b.t*2.5);
      o.lacet = Math.atan2(-b.v[2], b.v[0]); o.tangage = Math.max(-.35, Math.min(.75, Math.atan2(b.v[1], Math.hypot(b.v[0], b.v[2]) + 3)));
      o.roulis = .42*Math.cos(o.lacet);
      if (b.t > 1.25) { b.etat = 'nuage'; b.t = 0; }
    } else if (b.etat === 'nuage') {
      // chacun sa place dans un grand volume qui vire d'un seul mouvement
      const n = b.n, ar = cadrage === 'arbre', w = temps*.8, k0 = ar ? .72 : 1;
      const cx = (ar ? 12 : 20) + Math.sin(w)*13, cy = (ar ? 12 : 19) + Math.sin(temps*1.3)*2.5, cz = -8 + Math.cos(w)*10;
      const z = Math.max(-52, cz + n.s[2]*k0), pr = (D - z)/D;
      const x = (cx + n.s[0]*k0)*pr, y = (cy + n.s[1]*k0 + Math.sin(temps*2.3 + n.f)*.5)*pr;
      const k = Math.min(1, dt*1.9), dx = (x - o.x)*k, dy = (y - o.y)*k, dz = (z - o.z)*k;
      o.x += dx; o.y += dy; o.z += dz; o.sombre = 1;
      ET.poser(o, 'vol', temps, b.g); o.taille = lerp(o.taille, b.taille*.66, k);
      tourner(o, Math.atan2(-dz, dx), dt*7); o.tangage = Math.max(-.35, Math.min(.45, Math.atan2(dy, Math.hypot(dx, dz) + .02)*.6));
      o.roulis = .42*Math.cos(o.lacet);
      if (b.t > n.dur) { const p = libre(M.arbre); if (p) voler(b, versPerchoir(p), 0, .8); else if (H() < .5) voler(b, { x: entre(-20, 44), y: entre(-33, -29), z: entre(3, 6), sol: true }); else b.t = n.dur - .5; }
    } else if (b.etat === 'absent' && b.t > b.dur) {
      const p = libre(b.m);
      if (p) { const cote = H() < .5 ? -1 : 1, br = b.m === M.branche;
        Object.assign(o, br ? { x: 1000 + cote*11, y: entre(1, 4), z: entre(0, 1) } : { x: cote*entre(60, 85), y: entre(8, 34), z: entre(0, 6) });
        voler(b, versPerchoir(p), 0, br ? 1.2 : .8); }
      else b.t = 0;
    }
  }
  function suivant(b) {
    const p = b.p, r = H(), dur = (a, c) => { b.t = 0; b.dur = entre(a, c); };
    b.lache = false; b.porte = null; b.g = H(); b.lacet = null;
    if (b.geste === 'cueille') { b.geste = 'pose'; return dur(1, 3); }
    if (p.c && p.c.a > .9 && r < (b.m === M.branche ? .24 : .42)) { b.geste = 'cueille'; b.t = 0; b.dur = entre(2.2, 3.2); return; }
    if (r < .56) { b.geste = 'pose'; return dur(1.2, 4.5); }
    if (r < .68) { b.geste = 'toilette'; return dur(1.5, 3); }
    if (r < .72) { b.geste = 'chant'; MU.dire('chant', { i: b.num, quoi: 'gazouillis' }); return dur(2, 3.5); }
    if (r < .92 || b.m === M.branche) { if (b.m === M.branche && r > .8) { p.sens *= -1; b.geste = 'pose'; return dur(1, 3); } return repartir(b); }
    voler(b, { x: entre(-20, 44), y: entre(-33, -29), z: entre(3, 6), sol: true });
  }
  function voisins(b) {                                 // se poser trop près : dispute
    for (const v of b.m.oiseaux) {
      if (v === b || v.etat !== 'perche' || v.geste === 'cueille') continue;
      const d = Math.abs(v.o.x - b.o.x), loin = b.m === M.arbre;
      if (d < (loin ? 3.6 : 2.6) && Math.abs(v.o.y - b.o.y) < (loin ? 2 : .7) && H() < .7) {
        for (const [a, c] of [[b, v], [v, b]]) { a.geste = 'dispute'; a.t = 0; a.dur = entre(.9, 1.6); a.lacet = c.o.x > a.o.x ? -.15 : PI + .15; }
        plumer(b.m, (b.o.x + v.o.x)/2, b.o.y + 1.5, b.o.z + .4, loin ? 1.3 : .5); return;
      }
    }
  }
  function clap() {
    if (!M) return;
    let n = 0; calme = 0;
    M.centre = 20; M.secoue = 1;
    const libres = places(M.arbre.oiseaux.length, 40, 15, 42, 7);
    // les plus à droite partent vers les places de droite : peu de croisements
    const rangs = M.arbre.oiseaux.slice().sort((a, b) => a.o.x - b.o.x); libres.sort((a, b) => a[0] - b[0]);
    for (const b of M.arbre.oiseaux) {
      if (b.etat === 'absent' || b.etat === 'nuage' || b.etat === 'jaillit') continue;
      b.n = { s: libres[rangs.indexOf(b)], f: H()*6.3, dur: 3.2 + (n % 6)*1.15 + H()*.4 };
      lacher(b);
      const a = Math.atan2(b.o.y + 6, b.o.x*.7) + entre(-.6, .6), v = entre(16, 44);
      b.v = [Math.cos(a)*v + entre(-6, 6), Math.abs(Math.sin(a))*v*.6 + entre(2, 18), entre(-1, 7)];
      b.etat = 'jaillit'; b.t = -H()*.45;
      if (n++ % 9 === 0) plumer(M.arbre, b.o.x, b.o.y, 3, 1.5);
    }
    const garnis = M.arbre.perchoirs.filter(p => p.c && p.c.a > .9);
    for (let i = 0; i < 3 && garnis.length; i++) { const p = garnis.splice(Math.floor(H()*garnis.length), 1)[0]; p.c.a = 0; p.c.retour = entre(20, 40);
      tombe(M.arbre, 'cerise', [p.x + p.c.sens*.85, p.y - .6, 3], 1.9); }
    for (const b of M.branche.oiseaux) if (b.etat === 'perche') { const c = b.o.x < 1000 ? -1 : 1; voler(b, { x: 1000 + c*13, y: entre(2, 5), z: entre(0, 1.5) }, H()*.25); plumer(M.branche, b.a[0], b.a[1] + 1, .5, .55); n++; }
    for (const h of M.chapeautes) h.emoi = 1.2;
    MU.dire('clap', {}); MU.dire('envol', { n, x: M.centre });
  }

  function chapeautes(dt) {
    const c = Math.cos(epouv.a), s = Math.sin(epouv.a);
    for (const b of M.chapeautes) {
      b.t += dt; const o = b.o, lx = (b.ix - 599.5) * EPS, ly = (1312 - b.iy) * EPS;
      const secoue = Math.min(1, Math.abs(epouv.va)*1.6 + (b.emoi || 0));
      b.emoi = Math.max(0, (b.emoi || 0) - dt);
      if (b.chant > 0) { b.chant -= dt; b.tc += dt; ET.poser(o, 'chant', b.tc, b.g); becSon(b); } else ET.poser(o, 'attente', b.t, b.g);
      const saut = secoue > .35 ? (secoue - .35) * (1.5 + Math.sin(b.t*9 + b.g*6)) : 0;
      if (secoue > .12) { o.aile = Math.min(1, secoue*1.6); o.bat = .3 + .8*Math.cos(b.t*34 + b.g*7); o.lag = .4*Math.sin(b.t*34 + b.g*7); }
      o.x = EPX + lx*c - ly*s; o.y = EPY + lx*s + ly*c + saut*2.4 + (b.ix !== 604 ? epouv.hy : epouv.hy); o.prise = saut < .1;
      o.tangage = epouv.a * Math.cos(o.lacet);
    }
  }
  function pas(dt) {
    if (!M) return;
    dt = Math.min(.05, dt); temps += dt; calme += dt;
    if (voulu !== cadrage) {
      const coupe = voulu === 'branche' || cadrage === 'branche';
      if (coupe) { fondu = Math.min(1, fondu + dt*4); if (fondu >= 1) { cadrage = voulu; if (cadrage !== 'branche') Object.assign(vue, CADRES[cadrage]); } } else cadrage = voulu;
    } else fondu = Math.max(0, fondu - dt*3);
    if (cadrage !== 'branche') { const c = CADRES[cadrage], k = 1 - Math.exp(-dt*2.6); vue.h = lerp(vue.h, c.h, k); vue.x = lerp(vue.x, c.x, k); vue.y = lerp(vue.y, c.y, k); }
    for (const m of [M.arbre, M.branche]) for (const b of m.oiseaux) { animer(b, dt); if (b.geste === 'chant' && (b.etat === 'perche' || b.etat === 'sol')) becSon(b); }
    M.secoue *= Math.exp(-dt*1.6);                    // les feuilles tremblent encore
    M.tronc.position.x = M.x0 + Math.sin(temps*31)*.16*M.secoue; M.feuilles.position.x = M.x1 + Math.sin(temps*38 + 2)*.45*M.secoue;
    M.feuilles.position.y = (TB + 26)*(D - 2.1)/D + Math.sin(temps*27)*.25*M.secoue;
    // l'épouvantail : un ressort
    epouv.va += (-38*epouv.a - 2.4*epouv.va) * dt; epouv.a += epouv.va*dt;
    epouv.vh += (-160*epouv.hy - 7*epouv.vh) * dt; epouv.hy += epouv.vh*dt;
    chapeautes(dt);
    // les cerises repoussent doucement quand personne ne regarde
    for (const m of [M.arbre, M.branche]) for (const p of m.perchoirs) if (p.c && p.c.a < 1) {
      const cache = (m === M.branche) !== (cadrage === 'branche') || calme > 15;
      if (p.c.retour > 0) p.c.retour -= dt; else if (cache && !(p.pris && p.pris.geste === 'cueille')) p.c.a = Math.min(1, p.c.a + dt*.12);
    }
    for (let i = M.chutes.length; i--;) { const c = M.chutes[i], g = c.m === M.arbre ? 40 : 18; c.t += dt; c.vy -= g*dt; c.x += c.vx*dt; c.y += c.vy*dt; c.a += c.va*dt; if (c.y < (c.m === M.arbre ? -31 : -6)) M.chutes.splice(i, 1); }
    for (let i = M.plumes.length; i--;) { const c = M.plumes[i]; c.t += dt; c.y -= c.h*(.9 + .5*Math.sin(c.t*4 + c.g))*dt; c.x += Math.sin(c.t*2.4 + c.g)*c.h*1.6*dt; if (c.t > 6) M.plumes.splice(i, 1); }
  }

  function cadrer(largeur, hauteur) {
    const asp = largeur / hauteur, a = M.arbre.cam, b = M.branche.cam;
    const respire = Math.sin(temps*.13);
    a.aspect = asp; a.zoom = 70 / vue.h;
    // le cadre se resserre par la projection : l'appareil ne bouge pas, les oiseaux restent sur leurs branches
    a.setViewOffset(largeur, hauteur, vue.x / 70 * hauteur * a.zoom, -vue.y / 70 * hauteur * a.zoom, largeur, hauteur);
    a.position.x = respire*.5; a.updateMatrixWorld(); a.updateProjectionMatrix();
    b.aspect = asp; b.position.x = 1000 + respire*.07; b.updateMatrixWorld(); b.updateProjectionMatrix();
    // fonds : couvrir juste le champ du plan large
    const fa = Math.max(70*200/D*1.03, 70*asp*200/D*1.03/1.78); M.fond.scale.set(fa, fa, 1);
    const fb = Math.max(7.6*23.3/15.24*1.04, 7.6*asp*23.3/15.24*1.04/1.78); M.flou.scale.set(fb, fb, 1);
  }
  function ecrire(m, hauteur, champ) {
    m.troupe.debut();
    for (const b of m.oiseaux) if (b.etat !== 'absent') m.troupe.ecrire(b.o, b.o.taille*2.1/champ*hauteur < 85);
    if (m === M.arbre) for (const b of M.chapeautes) m.troupe.ecrire(b.o, b.o.taille*2.1/champ*hauteur < 85);
    m.troupe.fin();
  }
  function vignettes() {
    const A = M.lotA, B = M.lotB; A.debut(); B.debut();
    const vent = x => Math.sin(temps*1.3 + x*.21)*.05;
    for (const d of M.decor) A.met(P[d.type], d.x, d.y, d.z, d.h, d.a + vent(d.x + d.g), 1, .5, .06);
    for (const [m, L, h] of [[M.arbre, A, 1.6], [M.branche, B, .92]]) for (const p of m.perchoirs) if (p.c) {
      const o = p.pris && p.pris.etat === 'perche' ? p.pris.o : null;
      const br = m === M.branche, sens = p.c.sens || p.sens;
      const x = p.x + sens * (br ? .72 : .85), y = p.y + (br ? .03 : .2), z = p.z + (br ? .42 : .7);
      const tire = o && p.pris.geste === 'cueille' && p.pris.t > .45 && !p.pris.porte ? Math.sin(p.pris.t*38)*.16 : 0;
      if (p.c.a > .02) L.met(P[p.c.type], x, y, z, h*(.55 + .45*p.c.a), vent(x) + tire, p.c.a, .5, .06);
      if (p.c.a < .5) L.met(P.queue, x, y, z, h*.8, vent(x), 1 - p.c.a*2, .7, .06);
    }
    for (const m of [M.arbre, M.branche]) for (const b of m.oiseaux) if (b.porte) { const q = bec(b.o), L = m === M.arbre ? A : B, h = m === M.arbre ? 1.5 : .55; L.met(P[b.porte], q[0], q[1], q[2] + .1, h, 0, 1, .5, .78); }
    for (const c of M.chutes) (c.m === M.arbre ? A : B).met(P[c.type], c.x, c.y, c.z, c.h, c.a, 1, .5, .75);
    for (const c of M.plumes) (c.m === M.arbre ? A : B).met(P[c.type], c.x, c.y, c.z, c.h, Math.sin(c.t*3 + c.g)*1.1 + 1.2, Math.min(1, (6 - c.t)));
    // herbes et fleurs au pied : elles cachent les pattes
    const G = MU.hasard(5);
    for (let i = 0; i < 46; i++) {
      const x = -58 + i*2.6 + G()*5, z = 6.5 + G()*2, y = -38.5 + G()*3.5, h = 3 + G()*G()*8, q = G();
      A.met(q < .88 ? P.herbe : q < .94 ? P.marguerite : P.pavot, x, y, z, q < .88 ? h : 2 + G()*1.5, vent(x)*.8, 1, .5, 1, G() < .5 ? 1 : -1);
    }
    for (let i = 0; i < 11; i++) { const x = -8 + i*1.35 + G()*1.6; A.met(P.herbe, x, -31.2 + G()*1.6, 1.5, 2.2 + G()*G()*4.5, vent(i), 1, .5, 1, G() < .5 ? 1 : -1); }
    for (let i = 0; i < 4; i++) A.met(P.herbe, EPX - 3 + i*2, -32 + G(), 2.5, 3 + G()*3, vent(i), 1, .5, 1, i & 1 ? 1 : -1);
    // quelques bouquets que personne n'a encore trouvés
    for (const [ix, type, h] of [[410,'paire',.9],[585,'trois',1],[765,'paire',.85],[930,'cerise',.9],[1100,'trois',.9],[1320,'paire',.8]]) {
      let i = 0; while (i < BRANCHE.length - 2 && BRANCHE[i+1][0] < ix) i++;
      const q = BR(ix, (BRANCHE[i][2] + BRANCHE[i+1][2])/2 - 8); B.met(P[type], q[0], q[1], -.2, h, vent(ix), 1, .5, .06);
    }
    A.met(P.panier, 13, -31.5, 4, 6.5, 0, 1, .5, 1);
    A.fin(); B.fin();
  }
  let voile = null;
  function rendre(r) {
    if (!M || !M.pret) return;
    const l = MU.largeur || innerWidth, h = MU.hauteur || innerHeight;
    cadrer(l, h);
    const br = cadrage === 'branche', m = br ? M.branche : M.arbre;
    vignettes(); ecrire(m, h, br ? 7.6 : vue.h);
    r.setRenderTarget(null); r.setScissorTest(false); r.autoClear = true; r.setClearColor(0x9cc4e8, 1);
    r.render(m.sc, m.cam);
    if (fondu > .01) {
      if (!voile) { const sc = new T.Scene(), mat = new T.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { a: { value: 0 } },
          vertexShader: `void main(){ gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: `uniform float a; void main(){ gl_FragColor=vec4(.86,.9,.72,a); }` });
        const q = new T.Mesh(new T.PlaneGeometry(2, 2), mat); q.frustumCulled = false; sc.add(q); voile = { sc, mat }; }
      voile.mat.uniforms.a.value = fondu; r.autoClear = false; r.render(voile.sc, m.cam); r.autoClear = true;
    }
  }

  /* Les doigts : un oiseau chante ; deux touchers rapides ou un glissé vif = on tape dans les mains ;
     l'épouvantail se secoue ; pincer (ou les boutons Approcher / Reculer) change de cadrage. */
  const doigts = new Map(); let dernier = -1e9, ecart = 0;
  const SUITE = ['verger', 'arbre', 'branche'];
  const pas_de_cadre = k => { voulu = SUITE[Math.max(0, Math.min(2, SUITE.indexOf(voulu) + k))]; boutons(); };
  const barre = document.createElement('div'), bPres = document.createElement('button'), bLoin = document.createElement('button');
  barre.id = 'vergerbarre'; bPres.id = 'approcher'; bPres.textContent = 'Approcher'; bLoin.id = 'reculer'; bLoin.textContent = 'Reculer';
  barre.style.cssText = 'position:fixed;left:0;right:0;bottom:max(16px,env(safe-area-inset-bottom));display:none;justify-content:center;gap:10px;z-index:6;pointer-events:none';
  bPres.style.pointerEvents = bLoin.style.pointerEvents = 'auto';
  bPres.onclick = () => { calme = 0; pas_de_cadre(1); }; bLoin.onclick = () => { calme = 0; pas_de_cadre(-1); };
  barre.append(bLoin, bPres); MU.coulisses.append(barre);   // commandes des menus (mu-menu.js)
  function boutons() { bLoin.style.display = voulu === 'verger' ? 'none' : ''; bPres.style.display = voulu === 'branche' ? 'none' : ''; }
  const envergure = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const horloge = () => temps;
  function viser(x, y) {
    const br = cadrage === 'branche', m = br ? M.branche : M.arbre, l = MU.largeur || innerWidth, h = MU.hauteur || innerHeight, v = new T.Vector3();
    let best = null, bd = 1e9;
    for (const b of br ? m.oiseaux : m.oiseaux.concat(M.chapeautes)) {
      if (b.etat === 'absent') continue;
      v.set(b.o.x, b.o.y + b.o.taille*.9, b.o.z).project(m.cam);
      const d = Math.hypot((v.x+1)*l/2 - x, (1-v.y)*h/2 - y);
      if (d < bd) { bd = d; best = b; }
    }
    return bd < Math.max(36, (best ? best.o.taille : 1)*1.2/(br ? 7.6 : vue.h)*h) ? best : null;
  }
  function surEpouvantail(x, y) {
    if (cadrage === 'branche') return false;
    const l = MU.largeur || innerWidth, h = MU.hauteur || innerHeight, v = new T.Vector3(EPX, EPY + 18, 1).project(M.arbre.cam);
    return Math.abs((v.x+1)*l/2 - x) < 12/vue.h*h && Math.abs((1-v.y)*h/2 - y) < 13/vue.h*h;
  }
  function doigt(type, x, y, id = 0, heure) {
    if (!M) return;
    calme = 0;
    const l = MU.largeur || innerWidth;
    if (type === 'bas') {
      doigts.set(id, { x, y, x0: x, y0: y, tt: performance.now(), ep: surEpouvantail(x, y), fait: false });
      if (doigts.size === 2) { for (const d of doigts.values()) d.fait = true; ecart = envergure(); dernier = -1e9; }
      return;
    }
    const d = doigts.get(id); if (!d) return;
    const now = performance.now(), dx = x - d.x, dt = Math.max(8, now - d.tt);
    if (type === 'bouge') {
      if (doigts.size === 2) {                        // on pince : écarter approche, serrer recule
        d.x = x; d.y = y;
        const e = envergure();
        if (ecart && (e > ecart*1.3 || e < ecart*.77)) { pas_de_cadre(e > ecart ? 1 : -1); ecart = 0; }
        return;
      }
      if (d.ep && !d.fait) { epouv.va -= Math.max(-.5, Math.min(.5, dx*.012)); epouv.vh += Math.min(3, Math.abs(dx)*.03); }
      else if (!d.ep && !d.fait && Math.hypot(x - d.x0, y - d.y0) > l*.12 && Math.hypot(dx, y - d.y)/dt > l/900) { d.fait = true; clap(); }
      d.x = x; d.y = y; d.tt = now; return;
    }
    doigts.delete(id);
    if (d.fait || Math.hypot(x - d.x0, y - d.y0) > 18) return;
    /* l'heure du toucher lui-même, pas celle de l'image : deux touchers rapprochés restent rapprochés quand ça rame */
    const h0 = heure ?? now;
    if (h0 - dernier < 450) { dernier = -1e9; return clap(); }
    dernier = h0;
    if (d.ep) { epouv.va += (H() < .5 ? -1 : 1)*.9; epouv.vh += 3; }
    const b = viser(x, y);
    if (b) {
      const quoi = ['sifflet','telephone','porte','chat','tondeuse'][Math.floor(H()*5)];
      MU.dire('chant', { i: b.num, quoi });
      const dur = resteSon(b.num) || 3;
      if (b.etat === 'chapeau') { b.chant = dur; b.tc = 0; } else if (b.etat === 'perche' || b.etat === 'sol') { b.geste = 'chant'; b.t = 0; b.dur = dur; b.porte = null; }
    }
  }

  function charger() {
    const noms = ['etourneau','verger','flou','cerisier','feuillage','branche','objets','epouvantail','chapeau'];
    return pret || (pret = Promise.all(noms.map(n => MU.image('images/' + n + '.webp'))).then(imgs => { construire(Object.fromEntries(noms.map((n, i) => [n, imgs[i]]))); return MU.preparer([[M.arbre.sc, M.arbre.cam], [M.branche.sc, M.branche.cam]]).then(() => { M.pret = true; return M; }); }));
  }
  MU.lieux.verger = {
    titre: 'Le verger',
    cadrage: () => voulu, approcher: pas_de_cadre,
    entrer() { charger(); calme = 0; barre.style.display = 'flex'; boutons(); }, sortir() { doigts.clear(); barre.style.display = 'none'; },
    pas, rendre, doigt,
    film(s) { for (let i = 0; i < s*30; i++) pas(1/30); rendre(MU.rendu); },
    charger, clap, cadrer(nom, net) { voulu = nom; boutons(); if (net) { cadrage = nom; fondu = 0; if (CADRES[nom]) Object.assign(vue, CADRES[nom]); } },
    etat: () => ({ M, temps, cadrage, epouv })
  };
})();
