/* Le pré d'automne, un matin de novembre : la troupe avance en roulant, sonde l'herbe, les derniers rangs
   repassent devant par petites vagues. Unités : le décimètre ; le sol est y = 0, l'appareil à 8 dm regarde droit devant. */
(function () {
  'use strict';
  const MU = window.MU, ET = window.MUEtourneau;
  if (!MU || !ET) return;
  const HC = 8, F = 1.635 /* hauteur d'écran → focale */, N = 190, PI = Math.PI;
  const lerp = (a, b, k) => a + (b - a) * k, doux = k => { k = Math.min(1, Math.max(0, k)); return k*k*(3-2*k); };
  const VERTES = [[1125,7,268,262],[849,320,264,229],[579,38,246,225],[306,563,182,261]], DOREES = [[855,89,244,173],[289,9,268,260],[15,287,256,262],[1128,333,261,211]],
    TREFLE = [[587,684,205,116],[836,601,263,208]], FEUILLE = [547,891,270,178];
  let T, M = null, pret = null, H = MU.hasard(1107), temps = 0;
  const entre = (a, b) => a + H()*(b - a);
  const ecran = { l: 1280, h: 800, asp: 1.6, vh: .43, u0: 0, v0: 0, fu: 1, fv: 1 };
  const demi = d => d * ecran.asp * .306;               // demi-largeur visible à la profondeur d

  function mesurer() {
    const l = MU.largeur || innerWidth, h = MU.hauteur || innerHeight, a = l/h, I = 1672/941;
    Object.assign(ecran, { l, h, asp: a });
    if (a < I) { ecran.fu = a/I; ecran.u0 = (1 - ecran.fu)*.8; ecran.fv = 1; ecran.v0 = 0; }
    else { ecran.fv = I/a; ecran.v0 = (1 - ecran.fv)*.55; ecran.fu = 1; ecran.u0 = 0; }
    ecran.vh = (.43 - ecran.v0)/ecran.fv;
  }
  // point du sol sous un point de l'écran (fractions)
  const sol = (sx, sy) => { const d = Math.min(150, HC*F/Math.max(.02, sy - ecran.vh)); return [(sx - .5)*ecran.asp*d/F, -d]; };
  const flaque = () => { const su = u => (u - ecran.u0)/ecran.fu, sv = v => (v - ecran.v0)/ecran.fv;
    const [x, z] = sol(su(.68), sv(.715)), [x2] = sol(su(.86), sv(.715)), [, z1] = sol(.5, sv(.645)), [, z2] = sol(.5, sv(.79));
    return { x, z, rx: (x2 - x)*.95, rz: Math.abs(z1 - z2)*.5 }; };

  function lot(sc, map, max, { largeur = 1402, hauteur = 1122, ordre = 1, frag } = {}) {
    const pos = new Float32Array(max*12), uv = new Float32Array(max*8), al = new Float32Array(max*4), idx = new Uint16Array(max*6);
    for (let i = 0; i < max; i++) idx.set([0,1,2,2,1,3].map(k => i*4 + k), i*6);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('al', new T.BufferAttribute(al, 1));
    g.setIndex(new T.BufferAttribute(idx, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { map: { value: map } },
      vertexShader: `attribute float al; varying vec2 v; varying float a; void main(){ v=uv; a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: frag || `uniform sampler2D map; varying vec2 v; varying float a; void main(){ vec4 t=texture2D(map,v); if(t.a*a<.02) discard; gl_FragColor=vec4(t.rgb,t.a*a); }` });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ordre; sc.add(o);
    let n = 0;
    const quad = (pts, u0, v0, u1, v1, a) => { if (n >= max) return;
      pos.set(pts, n*12); uv.set([u0,v1, u1,v1, u0,v0, u1,v0], n*8); al.fill(a, n*4, n*4+4); n++; };
    return {
      debut() { n = 0; },
      debout(p, x, y, z, h, angle = 0, a = 1) {        // ancrée par le bas
        const w = h*p[2]/p[3]/2, c = Math.cos(angle), s = Math.sin(angle), P = (dx, dy) => [x + dx*c - dy*s, y + dx*s + dy*c, z];
        quad([...P(-w,0), ...P(w,0), ...P(-w,h), ...P(w,h)], p[0]/largeur, p[1]/hauteur, (p[0]+p[2])/largeur, (p[1]+p[3])/hauteur, a);
      },
      plat(x, z, rx, rz, a) { quad([x-rx,.03,z+rz, x+rx,.03,z+rz, x-rx,.03,z-rz, x+rx,.03,z-rz], 0, 0, 1, 1, a); },
      fin() { g.setDrawRange(0, n*6); for (const k of ['position','uv','al']) g.attributes[k].needsUpdate = true; }
    };
  }

  function construire(I) {
    T = MU.T; mesurer();
    const tex = img => { const t = new T.Texture(img); t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; };
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(34, 1.6, 2, 600);
    cam.position.set(0, HC, 0);
    M = { sc, cam, oiseaux: [], dir: 1, cq: -.15, vague: 1, dispute: 2, alerte: 9, curieux: 2.5, touffes: null };
    const fond = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false,
      uniforms: { map: { value: tex(I.pre) }, c: { value: new T.Vector4(0, 0, 1, 1) } },
      vertexShader: `varying vec2 v; uniform vec4 c; void main(){ v=c.xy+vec2(uv.x,1.-uv.y)*c.zw; gl_Position=vec4(position.xy,.999999,1.); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; void main(){ gl_FragColor=texture2D(map,v); }` }));
    fond.frustumCulled = false; fond.renderOrder = 5; sc.add(fond); M.fond = fond;
    M.troupe = ET.creer(T, tex(I.etourneau), 220); M.troupe.maillages.forEach(m => { m.renderOrder = .5; sc.add(m); });
    const u = M.troupe.uniforms; u.soleil.value.set(.75, .5, .35); u.lumiere.value.set(1.2, 1.05, .88); u.ciel.value.set(.74, .82, 1);
    u.eclat.value = 1; u.brume.value.set(.78, .72, .68); u.brumeL.value = .38; u.lisere.value = .7;
    const touffes = tex(I.touffes);
    // herbes : posées une fois pour toutes
    const herbe = lot(sc, touffes, 1500, { ordre: 0, frag: `uniform sampler2D map; varying vec2 v; varying float a;
      void main(){ vec4 t=texture2D(map,v); if(t.a<.4) discard; vec3 c=t.rgb*vec3(.72,.82,.55); c=mix(c,vec3(.45,.48,.3),1.-a); gl_FragColor=vec4(c,smoothstep(.2,.8,t.a)); }` });
    const mh = sc.children[sc.children.length-1].material; mh.transparent = false; mh.depthWrite = true; mh.alphaToCoverage = true;
    M.herbe = herbe; M.maillages = { herbe: sc.children[sc.children.length-1], fond }; planter();
    M.ombres = lot(sc, null, 260, { ordre: 1, frag: `varying vec2 v; varying float a; void main(){ float d=length(v*2.-1.); gl_FragColor=vec4(.02,.05,.02,a*(1.-smoothstep(.2,1.,d))); }` });
    M.maillages.ombres = sc.children[sc.children.length-1];
    const toile = document.createElement('canvas'); toile.width = 96; toile.height = 96;
    const c = toile.getContext('2d'); c.lineCap = 'round';
    for (const [w, col] of [[11, '#8a4a3c'], [8, '#c47a66'], [2.5, '#e3a48f']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(48, 8); c.bezierCurveTo(20, 30, 78, 52, 44, 86); c.stroke(); }
    M.vers = lot(sc, tex(toile), 24, { largeur: 96, hauteur: 96, ordre: 3 });
    for (let i = 0; i < N; i++) {
      const b = { num: 1000 + i, o: { x: 0, y: 0, z: 0, var: 2, taille: entre(1, 1.14), lacet: 0 }, etat: 'sol', t: H()*3, dur: entre(.5, 3), g: H(), geste: 'picore', ver: 0, fuite: 0, biais: entre(-.85, .85) };
      placer(b, M.cq + entre(-.8, .8)); M.oiseaux.push(b);
    }
    M.curieuxO = { num: 1900, o: { x: 0, y: 3, z: -15, var: 2, taille: 1.15, lacet: 0 }, etat: 'absent', t: 0, g: .4 };
  }
  function planter() {
    const h = M.herbe, G = MU.hasard(31), f = flaque(); h.debut();
    const dans = (x, z) => ((x - f.x)/(f.rx*1.05))**2 + ((z - f.z)/(f.rz*1.05))**2 < 1;
    const brins = [];
    for (let i = 0; i < 850; i++) { const d = 25 + 85*Math.pow(G(), 1.6), x = (G()*2 - 1)*d*.72, z = -d; if (!dans(x, z)) brins.push([x, z, d, G()]); }
    brins.sort((a, b) => a[1] - b[1]);          // l'ordre des tirages ne change pas
    const tas = [];
    for (const [x, z, d, q] of brins) {
      const liste = q < .9 ? VERTES : q < .95 ? DOREES : q < .985 ? TREFLE : [FEUILLE];
      tas.push([liste[Math.floor(G()*liste.length)], x, -.12, z, (q < .9 ? .45 : .6) + G()*G()*.7, (G() - .5)*.2, 1 - doux((d - 45)/80)*.6]);
    }
    // au tout premier plan, là où vient le curieux
    for (let i = 0; i < 46; i++) { const d = 14 + G()*1.2, x = (i/45*2 - 1)*d*.72 + (G() - .5); h.debout(VERTES[i % 4], x, HC - (1.06 - ecran.vh)*d/F - .2, -d, .9 + G()*G()*1.5, (G() - .5)*.3, 1); }
    // du plus proche au plus lointain : ce qui est caché n'est plus peint (même image, la profondeur décide)
    for (let i = tas.length - 1; i >= 0; i--) h.debout(...tas[i]);
    h.fin(); M.asp = ecran.asp;
  }
  // q : place en largeur, -1..1 à l'écran ; la profondeur est tirée au sort, hors de la flaque
  function lieu(q, d) {
    const f = flaque();
    for (let k = 0; k < 6; k++) {
      const dd = d != null && k === 0 ? d : 29 + 76*Math.pow(H(), 1.15), x = q*demi(dd), z = -dd;
      if (((x - f.x)/f.rx)**2 + ((z - f.z)/f.rz)**2 > 1) return [x, z];
    }
    return [f.x - f.rx*1.1, f.z];
  }
  function placer(b, q) { const [x, z] = lieu(q); b.o.x = x; b.o.z = z; b.o.y = 0; cap(b); }
  // chaque oiseau a son numéro : le bec suit le son s'il existe
  const resteSon = n => (MU.sons && MU.sons.reste && MU.sons.reste(n)) || 0;
  const becSon = b => { if (resteSon(b.num) > 0 && MU.sons.enveloppe) b.o.bec = MU.sons.enveloppe(b.num); };
  const cap = b => { b.o.lacet = (M.dir > 0 ? 0 : PI) + b.biais - .15*M.dir; };
  const rang = b => b.o.x / demi(-b.o.z) * M.dir;

  function voler(b, x, z, delai, haut) {
    const d = Math.hypot(x - b.o.x, z - b.o.z);
    b.etat = 'vol'; b.t = -delai; b.a = [b.o.x, b.o.z]; b.c = [x, z]; b.h = haut != null ? haut : 3.5 + d*.13 + entre(0, 2.5);
    b.dur = .8 + d/34 + entre(0, .3); b.nuage = null;
  }
  const tourner = (o, but, k) => { const d = Math.atan2(Math.sin(but - o.lacet), Math.cos(but - o.lacet)); o.lacet += d*Math.min(1, k); };
  function places(n, rx, ry, rz, ecart) {
    const l = [];
    for (let k = 0; l.length < n && k < 80000; k++) {
      const p = [entre(-1, 1), entre(-1, 1), entre(-1, 1)]; if (p[0]*p[0] + p[1]*p[1] + p[2]*p[2] > 1) continue;
      p[0] *= rx; p[1] *= ry; p[2] *= rz; const e = k > 40000 ? ecart*.8 : ecart;
      if (l.every(q => Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]) > e)) l.push(p);
    }
    while (l.length < n) l.push([entre(-rx, rx), entre(-ry, ry), entre(-rz, rz)]);
    return l;
  }
  function envolGeneral(x0, z0, soir) {
    let n = 0;
    const libres = places(M.oiseaux.length, 48, 9, 48, 6.6), rangs = M.oiseaux.slice().sort((a, b) => a.o.x - b.o.x);
    libres.sort((a, b) => a[0] - b[0]);
    for (const b of M.oiseaux) {
      if (b.etat === 'nuage' || b.etat === 'jaillit') continue;
      const d = Math.hypot(b.o.x - x0, (b.o.z - z0)*.6);
      b.etat = 'jaillit'; b.t = -(d/34 + H()*.18); b.vx = entre(-8, 8) + (b.o.x - x0)*.3; b.vy = entre(9, 17); b.vz = entre(-6, 4);
      b.taille = b.taille || b.o.taille;
      b.n = { s: libres[rangs.indexOf(b)], f: H()*6.3, dur: (soir ? 11 : 4) + H()*.5 + (n % 7)*.45 }; n++;
    }
    M.soir = !!soir; M.cx = soir ? 18 : x0*.5;
    MU.dire('clap', {}); MU.dire('envol', { n, x: x0 });
    if (soir) MU.dire('soir', { x: x0 });
  }
  function animer(b, dt) {
    const o = b.o; b.t += dt;
    if (b.etat === 'sol') {
      if (b.fuite > 0) {                              // on s'écarte en marchant
        b.fuite -= dt; ET.poser(o, 'marche', temps*1.7, b.g); o.x += Math.cos(o.lacet)*5*dt; o.z -= Math.sin(o.lacet)*5*dt;
        if (b.fuite <= 0) cap(b); return;
      }
      if (b.ver > 0) {                                // un ver luisant au bec
        b.ver -= dt; ET.poser(o, 'alerte', 1, b.g); o.tt = -.1 + .25*Math.sin(temps*16); o.bec = .12; o.tl *= .3; return;
      }
      ET.poser(o, b.geste, b.t, b.g); o.sombre = 0; if (b.geste === 'chant') becSon(b);
      const v = b.geste === 'marche' ? 1.6 : b.geste === 'picore' ? .55 : 0;
      o.x += Math.cos(o.lacet)*v*dt; o.z -= Math.sin(o.lacet)*v*dt;
      if (b.geste === 'picore') { o.ampl = .45; o.marche = b.t*7 + b.g*6; }
      const f = M.f, ex = (o.x - f.x)/f.rx, ez = (o.z - f.z)/f.rz, e = ex*ex + ez*ez;
      if (e < 1) { const k = 1/Math.sqrt(e || 1); o.x += (ex*k*f.rx - ex*f.rx)*Math.min(1, dt*4); o.z += (ez*k*f.rz - ez*f.rz)*Math.min(1, dt*4); }
      if (b.t > b.dur) {
        if (b.geste === 'picore' && H() < .08) b.ver = entre(1.1, 2);
        b.t = 0; b.g = H(); const r = H();
        b.geste = r < .52 ? 'marche' : r < .95 ? 'picore' : 'pose'; b.dur = entre(.7, 2.4); cap(b);
        if (e >= 1 && e < 1.5 && H() < .5) { b.geste = 'picore'; o.lacet = Math.atan2(-(f.z - o.z), f.x - o.x); }   // boire au bord
      }
    } else if (b.etat === 'vol') {
      if (b.t < 0) { ET.poser(o, 'attente', temps, b.g); o.acc = doux(1 + b.t*4); return; }
      const u = Math.min(1, b.t/b.dur), e = u*u*(3 - 2*u)*.5 + u*.5, reste = b.dur - b.t;
      o.x = lerp(b.a[0], b.c[0], e); o.z = lerp(b.a[1], b.c[1], e); o.y = Math.sin(PI*e)*b.h;
      if (reste < .42) ET.poser(o, 'atterrit', 1 - Math.max(0, reste)/.42, b.g); else if (b.t < .28) ET.poser(o, 'envol', b.t, b.g); else ET.poser(o, 'vol', b.t, b.g);
      o.lacet = Math.atan2(-(b.c[1] - b.a[1]), b.c[0] - b.a[0]); o.tangage = Math.cos(PI*e)*.35; o.roulis = reste > .42 ? .42*Math.cos(o.lacet) : 0;
      o.sombre = Math.min(.5, o.y*.07);
      if (u >= 1) { b.etat = 'sol'; b.t = 0; b.geste = H() < .6 ? 'picore' : 'marche'; b.dur = entre(.6, 2); o.y = 0; o.tangage = 0; o.sombre = 0; cap(b); }
    } else if (b.etat === 'jaillit') {
      if (b.t < 0) { ET.poser(o, 'alerte', temps, b.g); return; }
      const k = Math.exp(-dt*.9); b.vx *= k; b.vy *= k; b.vz *= k; o.x += b.vx*dt; o.y += b.vy*dt; o.z += b.vz*dt;
      ET.poser(o, b.t < .26 ? 'envol' : 'vol', b.t, b.g); o.lacet = Math.atan2(-b.vz, b.vx); o.tangage = Math.min(.7, Math.atan2(b.vy, Math.hypot(b.vx, b.vz) + 4)); o.roulis = .42*Math.cos(o.lacet); o.sombre = Math.min(.7, b.t);
      if (b.t > 1.1) { b.etat = 'nuage'; b.t = 0; }
    } else if (b.etat === 'nuage') {
      const n = b.n, w = temps*.7;
      const x = M.cx*.4 + Math.sin(w)*16 + n.s[0], y = 12.5 + Math.sin(temps*.85)*2 + n.s[1] + Math.sin(temps*2.3 + n.f)*.5, z = -88 + Math.cos(w)*12 + n.s[2];
      const k = Math.min(1, dt*1.7), dx = (x - o.x)*k, dy = (y - o.y)*k, dz = (z - o.z)*k;
      o.x += dx; o.y += dy; o.z += dz;
      ET.poser(o, 'vol', temps, b.g); o.taille = lerp(o.taille, b.taille*.85, k);
      tourner(o, Math.atan2(-dz, dx), dt*7); o.sombre = .7; o.tangage = Math.max(-.35, Math.min(.45, Math.atan2(dy, Math.hypot(dx, dz) + .02)*.6)); o.roulis = .28*Math.cos(o.lacet);
      if (b.t > n.dur) { if (M.soir) M.soir = false; const [tx, tz] = lieu(Math.max(-1, Math.min(1, M.cq + entre(-.65, .65)))); voler(b, tx, tz, 0, 2); b.a = [o.x, o.z]; b.y0 = o.y; b.etat = 'retour'; b.dur = 1.6 + H()*.8; }
    } else if (b.etat === 'retour') {
      const u = Math.min(1, b.t/b.dur), e = u*u*(3 - 2*u); o.taille = lerp(o.taille, b.taille, Math.min(1, dt*3)); o.roulis = 0; o.tangage = 0;
      o.x = lerp(b.a[0], b.c[0], e); o.z = lerp(b.a[1], b.c[1], e); o.y = b.y0*(1 - e)*(1 - e*.4);
      if (b.dur - b.t < .42) ET.poser(o, 'atterrit', 1 - Math.max(0, b.dur - b.t)/.42, b.g); else ET.poser(o, 'vol', b.t, b.g);
      o.lacet = b.c[0] > b.a[0] ? -.2 : PI + .2; o.sombre = .7*(1 - u);
      if (u >= 1) { b.etat = 'sol'; b.t = 0; b.geste = 'picore'; b.dur = entre(.6, 2); o.y = 0; cap(b); }
    }
  }
  function curieux(dt) {
    const b = M.curieuxO, o = b.o; b.t += dt;
    if (b.etat === 'absent') {
      if ((M.curieux -= dt) < 0) { b.etat = 'la'; b.t = 0; b.cote = H() < .5 ? -1 : 1; b.but = b.cote*demi(15)*entre(.25, .55); }
      return;
    }
    const y = HC - (.97 - ecran.vh)*15/F, depart = b.cote*(demi(15) + 2.5), t = b.t;
    o.z = -15; o.y = y;
    if (t < 3) { ET.poser(o, 'marche', t, b.g); o.x = lerp(depart, b.but, t/3); o.lacet = b.cote > 0 ? PI + .15 : -.15; }
    else if (t < 8.5) {                               // il s'arrête et te regarde de côté
      ET.poser(o, 'alerte', t - 3, b.g); o.x = b.but;
      const k = doux((t - 3)/.5); o.lacet = b.cote > 0 ? PI + .15 + .5*k : -.15 - .5*k;
      o.tl = (b.cote > 0 ? .55 : -.55)*doux((t - 3.6)/.15) - (b.cote > 0 ? .9 : -.9)*doux((t - 6)/.12)*(1 - doux((t - 7.2)/.12));
      o.tt = -.15 + .2*doux((t - 6)/.2);
    } else { ET.poser(o, 'marche', t, b.g); o.x = lerp(b.but, depart, (t - 8.5)/3); o.lacet = b.cote > 0 ? -.15 : PI + .15; }
    if (t > 11.5) { b.etat = 'absent'; M.curieux = entre(14, 26); }
  }

  function ecarter(dt) {
    const l = M.oiseaux.filter(b => b.etat === 'sol').sort((a, b) => a.o.x - b.o.x), k = Math.min(1, dt*3);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i].o, b = l[j].o, dx = b.x - a.x; if (dx > 4) break;
      const dz = b.z - a.z, d = Math.hypot(dx, dz), mini = -a.z < 55 ? 4 : 2.6;
      if (d < mini && d > .01) { const p = (mini - d)/d*.5*k; a.x -= dx*p; a.z -= dz*p; b.x += dx*p; b.z += dz*p; }
    }
  }
  function pas(dt) {
    if (!M) return;
    dt = Math.min(.05, dt); temps += dt; M.f = M.f && M.asp === ecran.asp ? M.f : flaque();
    let libres = 0, avant = -9, somme = 0;
    for (const b of M.oiseaux) if (b.etat === 'sol') { libres++; const r = rang(b); somme += r; if (r > avant) avant = r; }
    // les derniers rangs repassent devant, par petites vagues
    if ((M.vague -= dt) < 0 && libres > N*.6) {
      M.vague = entre(1.1, 1.9);
      const queue = M.oiseaux.filter(b => b.etat === 'sol' && b.fuite <= 0).sort((a, b) => rang(a) - rang(b)).slice(0, 7 + Math.floor(H()*6));
      for (const b of queue) { const q = Math.min(1.15, avant - .12 + entre(0, .42))*M.dir, [x, z] = lieu(q, Math.max(27, -b.o.z + entre(-9, 9))); voler(b, x, z, H()*.5); }
      if (somme/libres > .28 || avant > 1.12) { M.dir *= -1; for (const b of M.oiseaux) if (b.etat === 'sol') b.dur = b.t + H()*1.5; }
    }
    M.cq = somme/(libres || 1)*M.dir;
    if ((M.dispute -= dt) < 0) {
      M.dispute = entre(.7, 2.2);
      const a = M.oiseaux[Math.floor(H()*N)];
      if (a.etat === 'sol' && a.geste !== 'chant') for (const b of M.oiseaux) if (b !== a && b.etat === 'sol' && b.geste !== 'chant' && Math.hypot(a.o.x - b.o.x, a.o.z - b.o.z) < 4.5) {
        for (const [p, q] of [[a, b], [b, a]]) { p.geste = 'dispute'; p.t = 0; p.dur = entre(.8, 1.4); p.o.lacet = q.o.x > p.o.x ? -.2 : PI + .2; }
        break;
      }
    }
    if ((M.alerte -= dt) < 0) {                       // toutes les têtes se dressent ensemble
      M.alerte = entre(10, 17);
      for (const b of M.oiseaux) if (b.etat === 'sol' && b.geste !== 'chant') { b.geste = 'alerte'; b.t = -H()*.2; b.dur = entre(.9, 1.3); b.ver = 0; }
    }
    for (const b of M.oiseaux) animer(b, dt);
    ecarter(dt);
    curieux(dt);
  }

  function rendre(r) {
    if (!M || !M.pret) return;
    mesurer();
    const c = M.cam;
    c.aspect = ecran.asp; c.setViewOffset(ecran.l, ecran.h, 0, ecran.h*(.5 - ecran.vh), ecran.l, ecran.h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    M.fond.material.uniforms.c.value.set(ecran.u0, ecran.v0, ecran.fu, ecran.fv);
    if (M.asp !== ecran.asp) { planter(); M.f = flaque(); }
    const O = M.ombres, V = M.vers; O.debut(); V.debut(); M.troupe.debut();
    const tout = b => {
      const o = b.o, px = o.taille*2.1*F*ecran.h/-o.z;
      M.troupe.ecrire(o, px < 58 ? 2 : px < 95 ? 1 : 0);
      if (o.y < 6 && o.y > -.1 && o.z < -16) { const k = 1 - Math.max(0, o.y)/6; O.plat(o.x + .1 - o.y*.5, o.z, 1.25*o.taille, .85*o.taille, .55*k); }
      if (b.ver > 0) { const bx = .97, by = 1.66; V.debout([0,0,96,96], o.x + Math.cos(o.lacet)*bx*o.taille, o.y + by*o.taille - .6, o.z - Math.sin(o.lacet)*bx*o.taille + .25, .75, Math.sin(temps*11 + b.g*9)*.3); }
    };
    for (const b of M.oiseaux) tout(b);
    if (M.curieuxO.etat !== 'absent') tout(M.curieuxO);
    M.troupe.fin(); O.fin(); V.fin();
    r.setRenderTarget(null); r.setScissorTest(false); r.autoClear = true; r.render(M.sc, c);
  }

  const doigts = new Map(); let dernier = -9, attente = null;
  function doigt(type, x, y, id = 0, heure) {
    if (!M) return;
    if (type === 'bas') { doigts.set(id, { x, y }); return; }
    const d = doigts.get(id);
    if (type === 'bouge' || !d) return;
    doigts.delete(id);
    if (Math.hypot(x - d.x, y - d.y) > 24) return;
    const sx = x/ecran.l, sy = y/ecran.h, ciel = sy < ecran.vh + .03, now = heure ?? performance.now();
    const [gx, gz] = sol(sx, Math.max(sy, ecran.vh + .12));
    if (attente) { clearTimeout(attente); attente = null; }
    if (now - dernier < 450) { dernier = -1e9; return envolGeneral(gx, gz, ciel); }
    dernier = now;
    if (ciel) { attente = setTimeout(() => { attente = null; envolGeneral((sx - .5)*60, -90, true); }, 470); return; }
    // un oiseau proche touché chante au lieu de s'écarter
    let ami = null, bd = 1e9; const v = new T.Vector3();
    for (const b of M.oiseaux) {
      if (b.etat !== 'sol' || -b.o.z > 60) continue;
      v.set(b.o.x, b.o.y + b.o.taille, b.o.z).project(M.cam);
      const l = Math.hypot((v.x+1)*ecran.l/2 - x, (1-v.y)*ecran.h/2 - y), rayon = Math.max(28, b.o.taille*1.1*F*ecran.h/-b.o.z);
      if (l < rayon && l < bd) { bd = l; ami = b; }
    }
    if (ami) {
      MU.dire('chant', { i: ami.num, quoi: ['sifflet','telephone','porte','chat','tondeuse'][Math.floor(H()*5)] });
      ami.geste = 'chant'; ami.t = 0; ami.dur = resteSon(ami.num) || 3; ami.fuite = 0; ami.ver = 0;
      return;
    }
    for (const b of M.oiseaux) {
      const dx = b.o.x - gx, dz = b.o.z - gz, l = Math.hypot(dx, dz);
      if (b.etat === 'sol' && l < 9) { b.fuite = 1.2 + H()*.7; b.ver = 0; b.o.lacet = Math.atan2(-dz, dx || .1) + entre(-.3, .3); }
    }
  }
  function charger() {
    const noms = ['etourneau','pre','touffes'];
    return pret || (pret = Promise.all(noms.map(n => MU.image('images/' + n + '.webp'))).then(im => { construire(Object.fromEntries(noms.map((n, i) => [n, im[i]]))); return MU.preparer([[M.sc, M.cam]]).then(() => { M.pret = true; return M; }); }));
  }
  MU.lieux.pre = {
    titre: "Le pré d'automne",
    entrer() { charger(); }, sortir() { doigts.clear(); if (attente) clearTimeout(attente); attente = null; },
    pas, rendre, doigt,
    film(s) { for (let i = 0; i < s*30; i++) pas(1/30); rendre(MU.rendu); },
    charger, envol: (x = 0, z = -45, soir) => envolGeneral(x, z, soir),
    etat: () => ({ M, temps })
  };
})();
