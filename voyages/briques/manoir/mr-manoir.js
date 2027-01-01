/* Le manoir · la visite : regard lent, tête qui balance, lumière vivante, déplacements en grains, sablier qu'on retourne.
   MANOIR.ouvrir(hote, { scene, reve, vue }) → promesse ; .aller(vue) ; .retourner() ; .regarder(az, el) en degrés autour du centre de la vue ; .lampe(oui) ; .fermer().
   scene, reve : dossiers du contrat § 4 (ex. 'scenes/hall', 'scenes/hall-reve'). Essais : .pause(oui), .pas(dt, n), .options, .etat(). */
(function (racine) {
  'use strict';
  const MR = racine.MR, { V3, RAD, borne, lisse, bruit1 } = MR, MANOIR = racine.MANOIR = racine.MANOIR || {};
  /* champ horizontal (demi-angle, degrés) et regard d'arrivée de chaque vue : l'entrée embrasse presque tout le sablier, comme l'image cible */
  const CHAMPS = { entree: [48, 0, 6], galerie: [43, 0, 0], pied: [47, 0, 0], seuil: [43, 0, 1] };
  const ETIQUETTES = { entree: 'Vers l’entrée', galerie: 'Monter à la galerie', pied: 'Au pied du sablier', seuil: 'Reculer sur le seuil' };
  const ICONE = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3h16M8 29h16M10 4c0 7 5 8 5 12s-5 5-5 12M22 4c0 7-5 8-5 12s5 5 5 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 9.5h8c-1 2.500-4 3.600-4 6.500 0-2.900-3-4-4-6.500zM11.500 27c.5-3 3-4.500 4.500-5.500 1.500 1 4 2.500 4.500 5.500z" fill="currentColor"/></svg>';
  /* ---- nuanceurs d'image ---- */
  const TON = MR.BRUIT + `vec3 ton(vec3 c){float m=max(c.r,max(c.g,c.b));if(m>.75){float k=.75+.25*(1.-exp(-(m-.75)/.45));c*=k/m;c=mix(c,vec3(k),.32*smoothstep(1.2,5.,m));}return c;}
vec3 ecr(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
`;
  const FS_COMPOSE = TON + 'in vec2 vUv;uniform sampler2D uS,uB;uniform vec2 uPas;uniform float uT,uNet;out vec4 o;void main(){vec4 s=texture(uS,vUv);vec3 x=s.rgb;if(uNet>0.){vec3 v=texture(uS,vUv+vec2(uPas.x,0.)).rgb+texture(uS,vUv-vec2(uPas.x,0.)).rgb+texture(uS,vUv+vec2(0.,uPas.y)).rgb+texture(uS,vUv-vec2(0.,uPas.y)).rgb;x=max(x+(x-v*.25)*uNet*smoothstep(1.5,.6,max(x.r,x.g)),x*.6);}x+=texture(uB,vUv).rgb;vec2 q=vUv-.5;x*=1.-.34*dot(q,q);o=vec4(ecr(ton(x))+(ha(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.,clamp(s.a/40.,0.,1.));}';
  const FS_BAS = 'in vec2 vUv;uniform sampler2D uS;uniform vec2 uPas;uniform float uSeuil;out vec4 o;vec3 l(vec2 d){vec3 c=texture(uS,vUv+d*uPas).rgb;if(uSeuil>0.){float m=max(c.r,max(c.g,c.b));c=min(c,vec3(6.))*(smoothstep(.62,1.5,m)*.75+.02);}return c;}void main(){o=vec4((l(vec2(0.))*2.+l(vec2(-1.))+l(vec2(1.,-1.))+l(vec2(-1.,1.))+l(vec2(1.)))/6.,1.);}';
  const FS_HAUT = 'in vec2 vUv;uniform sampler2D uS,uA;uniform vec2 uPas;uniform float uF;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(uS,vUv+d*uPas).rgb*2.+texture(uS,vUv+vec2(i==0?2.:i==1?-2.:0.,i==2?2.:i==3?-2.:0.)*uPas).rgb;}o=vec4(c/12.*uF+texture(uA,vUv).rgb,1.);}';
  /* fondu en grains d'une vue à l'autre ; l'ancienne avance d'un mètre vers le cercle touché, selon sa vraie profondeur */
  const FS_GRAINS = MR.BRUIT + `in vec2 vUv;uniform sampler2D uS,uB;uniform vec2 uR,uFoyer;uniform float uP,uT,uH;out vec4 o;void main(){vec2 u=vUv;vec2 gf=gl_FragCoord.xy/uH/1.5,g=floor(gf);float rond=smoothstep(.62,.25,length(gf-g-.5-.25*(vec2(ha(g+5.),ha(g+7.))-.5)));float e=br(u*uR/uH/90.)*.45+br(u*uR/uH/22.)*.2+ha(g)*.2+u.y*.15;float k=smoothstep(e-.03,e+.03,uP*1.1-.05),f=clamp((uP*1.25-e)*4.,0.,1.);
float av=smoothstep(0.,1.,uP*.5+.5*uP*uP)*1.;float d=max(texture(uS,uFoyer+(u-uFoyer)*.9).a*40.,1.6);vec2 q=uFoyer+(u-uFoyer)*(d-min(av,d*.6))/d;q.y+=f*f*.05*ha(g+3.);vec2 w=vUv;w=uFoyer+(w-uFoyer)*(1.-.0*(1.-uP));
vec3 x=mix(texture(uS,clamp(q,.001,.999)).rgb,texture(uB,w).rgb,k);float s=(1.-smoothstep(0.,.09,abs(uP*1.1-.05-e)))*step(.35,ha(g+floor(uT*12.)))*step(.001,uP)*step(uP,.999);o=vec4(x+s*rond*vec3(1.,.74,.30)*1.05,1.);}`;

  const T = MANOIR.reglages = { champ: 39, cadence: 30, points: 2.0e6, echelle: 1, vitesse: 25, tau: .5 };
  let E = null;
  MANOIR.options = { sablier: true, flammes: true, poussiere: true, module: true, halo: true, filet: true };

  MANOIR.ouvrir = async (hote, o = {}) => {
    if (E) MANOIR.fermer();
    const e = E = { hote, vivant: true, t: 0, regard: { az: 0, el: 0, baz: 0, bel: 0, vaz: 0, vel: 0 }, tete: [0, 0, 0], lampe: 1, blampe: 1, pointeur: null, cercles: [], reve: false, fenetres: [], cadence: 0, calcul: 0, ech: 1 };
    hote.classList.add('mr-hote'); hote.innerHTML = `<canvas class="mr-toile" aria-label="Le hall du manoir" tabindex="0"></canvas><div class="mr-cercles"></div><div class="mr-voile"><i></i><span>Le sable se pose…</span></div><button class="mr-tourner" type="button" aria-label="Retourner le sablier" aria-pressed="false">${ICONE}</button><button class="mr-mesurer" type="button">Mesurer</button>`;
    const toile = e.toile = hote.querySelector('.mr-toile'), voile = hote.querySelector('.mr-voile'); e.pts = hote.querySelector('.mr-cercles');
    const gl = MR.ouvrirGL(toile); if (!gl) { voile.querySelector('span').textContent = 'Cet appareil ne sait pas dessiner le manoir (WebGL 2 absent).'; throw new Error('WebGL 2 absent'); }
    toile.addEventListener('webglcontextlost', (x) => { x.preventDefault(); e.perdu = true; });
    toile.addEventListener('webglcontextrestored', () => { const v = e.vue && e.vue.id; MANOIR.ouvrir(hote, { ...o, vue: v }); });
    e.decor = new MR.Decor(); e.vivants = new MR.Vivant(); e.pCompose = MR.programme('composition', null, FS_COMPOSE); e.pBas = MR.programme('halo bas', null, FS_BAS); e.pHaut = MR.programme('halo haut', null, FS_HAUT); e.pFondu = MR.programme('fondu', null, FS_GRAINS);
    e.sablier = new MR.Sablier(); e.o = o;
    const nom = o.vue || 'entree'; [e.scene] = await Promise.all([e.decor.scene(o.scene || 'scenes/hall'), MR.programmesPrets()]); if (E !== e) return;
    e.vue = await e.decor.vue(e.scene, e.scene.vues.has(nom) ? nom : [...e.scene.vues.keys()][0]); if (E !== e) return; tailler(); arriver(); poserCercles(); ecouter(); voile.classList.add('parti');
    const ro = new ResizeObserver(tailler); ro.observe(hote); e.fenetres.push(() => ro.disconnect());
    e.avant = 0; requestAnimationFrame(boucle); if (!o.seul) precharger(); return MANOIR;
  };
  MANOIR.fermer = () => { const e = E; if (!e) return; e.vivant = false; e.fenetres.forEach((f) => f()); E = null; const x = MR.gl && MR.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); e.hote.innerHTML = ''; };
  MANOIR.etat = () => E && ({ vue: E.vue && E.vue.id, reve: E.reve, az: E.regard.az / RAD, el: E.regard.el / RAD, occupe: !!(E.trans || E.sablier.occupe || E.charge), L: E.L, H: E.H, l: E.l, h: E.h, toutes: E.scene && [...E.scene.vues.keys()], cercles: E.cercles.map((c) => ({ vers: c.vers, x: c.sx, y: c.sy, dehors: c.dehors })), pretes: E.scene && [...E.scene.vues.values()].filter((v) => v.prete).map((v) => v.id), reveUtilisable: !!E.sceneReve, cadence: E.cadence, calcul: E.calcul, sable: { source: E.sablier.frac, cone: E.sablier.tasR.centre() } });

  /* ---- tailles : au plus deux millions de points ; la scène peut être calculée plus petite que l'écran ---- */
  const tailler = () => {
    const e = E; if (!e) return; const w = e.hote.clientWidth || 1, h = e.hote.clientHeight || 1, k = Math.min(racine.devicePixelRatio || 1, Math.max(1, Math.sqrt(T.points / (w * h)))), L = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), q = T.echelle * e.ech, l = Math.max(2, Math.round(L * q)), b = Math.max(2, Math.round(H * q)); e.k = L / w; e.w = w; e.hh = h;
    if (e.L !== L || e.H !== H) { e.toile.width = L; e.toile.height = H; e.L = L; e.H = H; for (const n of ['anc', 'neuf']) if (e[n]) { e[n].jeter(); e[n] = null; } }
    if (e.l !== l || e.h !== b) { const gl = MR.gl; e.l = l; e.h = b; [e.ms, e.sc, ...(e.hal || [])].forEach((c) => c && c.jeter()); e.ms = MR.sait.ech ? MR.cible(l, b, MR.sait.hdr, { ech: MR.sait.ech, prof: true }) : null; if (e.ms && !e.ms.bon) { e.ms.jeter(); e.ms = null; MR.sait.ech = 0; } e.sc = MR.cible(l, b, MR.sait.hdr, { prof: !e.ms }); e.hal = []; for (let i = 0, a = l, c = b; i < 5; i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); e.hal.push(MR.cible(a, c, MR.sait.mince)); } }
    cadrer();
  };
  const cadrer = MANOIR.cadrer = () => { const e = E, a = e.w / e.hh, c = T.force ? T.force : e.vue ? e.vue.champ || (CHAMPS[e.vue.id] || [T.champ])[0] : T.champ; e.ty = Math.min(Math.tan(c * RAD) / a, .6); e.tx = e.ty * a; if (e.vue) borner();
  };
  MANOIR.echelle = (q) => { if (E) { T.echelle = q; tailler(); } };

  /* ---- regard ---- */
  const dansLeRendu = (v, az, el) => { const B = MR.base(v.az + az, v.el + el); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const d = V3.unite(V3.plus(V3.plus(B.f, B.d, x * E.tx * 1.01), B.h, y * E.ty * 1.01)), a = Math.atan2(V3.dot(d, v.B.d), V3.dot(d, v.B.f)), b = Math.asin(borne(V3.dot(d, v.B.h), -1, 1)); if (Math.abs(a) > 74.4 * RAD || Math.abs(b) > 41.5 * RAD) return false; } return true; };
  const arriver = () => { const e = E, c = CHAMPS[e.vue.id] || [0, 0, 0]; cadrer(); Object.assign(e.regard, { baz: c[1] * RAD, bel: c[2] * RAD, vaz: 0, vel: 0 }); borner(); e.regard.az = e.regard.baz; e.regard.el = e.regard.bel; e.tete = [0, 0, 0]; };
  const borner = () => { const r = E.regard, v = E.vue; r.baz = borne(r.baz, -34 * RAD, 34 * RAD); r.bel = borne(r.bel, -14 * RAD, 20 * RAD); if (dansLeRendu(v, r.baz, r.bel)) return; let a = 0, b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; dansLeRendu(v, r.baz, r.bel * c) ? a = c : b = c; } if (a > 0) { r.bel *= a; return; } a = 0; b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; dansLeRendu(v, r.baz * c, 0) ? a = c : b = c; } r.baz *= a; r.bel = 0; };
  MANOIR.regarder = (az, el) => { if (!E) return; E.regard.baz = az * RAD; E.regard.bel = el * RAD; borner(); };
  MANOIR.tourner = (daz, del) => { if (!E) return; E.regard.baz += daz * RAD; E.regard.bel += del * RAD; borner(); };
  const avancerRegard = (dt) => {
    const r = E.regard, m = T.vitesse * RAD, k = 1 - Math.exp(-dt / .14); let va = (r.baz - r.az) / T.tau, ve = (r.bel - r.el) / T.tau; const n = Math.hypot(va, ve); if (n > m) { va *= m / n; ve *= m / n; } r.vaz += (va - r.vaz) * k; r.vel += (ve - r.vel) * k; r.az += r.vaz * dt; r.el += r.vel * dt;
    /* la tête : souffle lent, et elle accompagne le regard ; 10 cm au plus */
    const t = E.t, p = E.pointeur, c = E.calme ? 0 : 1, bx = c * (.030 * Math.sin(t * .31) + .012 * Math.sin(t * .83 + 1)) + .055 * Math.sin(r.az * 1.5) + (p && p.souris ? p.nx * .028 : 0), by = c * (.014 * Math.sin(t * .47 + 2) + .006 * Math.sin(t * 1.13)) + .03 * Math.sin(r.el * 1.5) + (p && p.souris ? p.ny * .014 : 0), bz = c * .016 * Math.sin(t * .23 + 4), q = 1 - Math.exp(-dt / .7), T3 = E.tete; T3[0] += (bx - T3[0]) * q; T3[1] += (by - T3[1]) * q; T3[2] += (bz - T3[2]) * q; const l = V3.long(T3); if (l > .1) for (let i = 0; i < 3; i++) T3[i] *= .1 / l;
  };
  const contexte = (v) => {
    const e = E, r = e.regard, B = MR.base(v.az + r.az, v.el + r.el), b = MR.base(v.az + r.az, 0), o = e.tetePose || V3.plus(V3.plus(V3.plus(v.pos, b.d, e.tete[0]), [0, 1, 0], e.tete[1]), b.f, e.tete[2]), P = MR.perspective(e.tx, e.ty, .06, 60), VP = MR.mul(P, MR.vue(B, o));
    const C = { VP, o, d: B.d, h3: B.h, f: B.f, t: e.t, tx: e.tx, ty: e.ty, L: e.L, Hc: e.H, l: e.l, h: e.h, H: e.h, px: 2 * e.ty / e.h, envM: 0, envA: e.scene.env, envB: e.scene.env };
    C.ecran = (p) => { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [x / w * .5 + .5, y / w * .5 + .5, w]; };
    const s = C.ecran([0, MR.COL, 0]); C.cs = s[2] > 0 ? s : [.5, .5]; C.plan = V3.dot(V3.moins([0, o[1], 0], o), B.f) - 2.6; return C;
  };

  /* ---- une image ---- */
  const dessiner = (v, cible) => {
    const e = E, gl = MR.gl, O = MANOIR.options, C = contexte(v), S = e.sablier, autre = e.passage; e.C = C;
    if (autre) { C.envA = autre.de.env; C.envB = e.scene.env; C.envM = autre.p; }
    const t = e.t, fl = [0, 1, 2, 3].map((i) => .13 * bruit1(t * 1.9 + i * 31) + .07 * bruit1(t * 6.3 + i * 17) - .10 * Math.max(0, bruit1(t * .7 + i * 53) - .6)), resp = 1 + .07 * Math.sin(t * .9) + .05 * bruit1(t * 2.1 + 90);
    const mods = [1, resp * (.62 + .38 * S.flux), e.lampe * (1 + .015 * bruit1(t * 9))], op = { fondu: -1, sens: 1, monte: 0, flammes: fl, mods, module: O.module, filet: O.filet && !e.reve, balai: O.sablier ? S.balai : 0 };
    /* 1. la scène */
    const A = e.ms || e.sc; A.viser(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 40); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (autre) { const m = e.reve ? 1 : -1; e.decor.dessiner(C, autre.de, autre.vue, { ...op, fondu: autre.p, sens: 0, monte: -m, filet: !e.reve ? false : O.filet }); e.decor.dessiner(C, e.scene, v, { ...op, fondu: autre.p, sens: 1, monte: -m }); } else e.decor.dessiner(C, e.scene, v, op);
    if (O.sablier) S.opaques(C);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
    if (O.sablier) S.arriere(C);
    const cote = O.sablier ? 1 : 0, scF = autre && autre.p < .5 ? autre.de : e.scene, fF = autre ? Math.abs(1 - 2 * lisse(.2, .8, autre.p)) : 1;
    if (O.flammes) e.vivants.flammes(C, scF, cote, e.lampe, fF); if (O.poussiere) e.vivants.poussiere(C, cote, e.reve ? 1 : -1);
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (e.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, e.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, e.sc.fb); gl.blitFramebuffer(0, 0, e.l, e.h, 0, 0, e.l, e.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    /* 2. le halo des choses claires */
    gl.disable(gl.DEPTH_TEST); const H = e.hal;
    if (O.halo) { for (let i = 0; i < H.length; i++) { const s = i ? H[i - 1] : e.sc; H[i].viser(); e.pBas.utiliser().f('uPas', .75 / s.l * (i ? 1 : 1.2), .75 / s.h * (i ? 1 : 1.2)).f('uSeuil', i ? 0 : 1).tex('uS', 0, s.t); MR.plein(); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = H.length - 2; i >= 1; i--) { H[i].viser(); e.pHaut.utiliser().f('uPas', .6 / H[i + 1].l, .6 / H[i + 1].h).f('uF', .85).tex('uS', 0, H[i + 1].t).tex('uA', 1, e.noir || (e.noir = MR.texture(1, 1, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], gl.NEAREST, new Uint8Array([0, 0, 0, 255])))); MR.plein(); } gl.disable(gl.BLEND);
      H[0].viser(); e.pHaut.utiliser().f('uPas', .6 / H[1].l, .6 / H[1].h).f('uF', .16).tex('uS', 0, H[1].t).tex('uA', 1, e.noir); MR.plein(); } else { H[0].viser(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    C.scene = e.sc.t; C.halo = H[0].t;
    /* 3. l'écran : la scène, puis le verre qui la réfracte, puis ce qui passe devant */
    if (cible) cible.viser(); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); } gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    e.pCompose.utiliser().tex('uS', 0, e.sc.t).tex('uB', 1, H[0].t).f('uPas', 1 / e.l, 1 / e.h).f('uT', t % 600).f('uNet', .28); MR.plein();
    if (O.sablier) { gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); S.verre(C); gl.disable(gl.DEPTH_TEST); }
    C.H = e.H; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    if (cote) { if (O.flammes) e.vivants.flammes(C, scF, 2, e.lampe, fF * .9); if (O.poussiere) e.vivants.poussiere(C, 2, e.reve ? 1 : -1); }
    gl.disable(gl.BLEND); return C;
  };
  const cercles = (C, force) => {
    const e = E, gl = MR.gl; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    for (const c of e.cercles) {
      let [x, y, w] = C.ecran(c.pos); if (w <= .05) { x = x > .5 ? -.2 : 1.2; y = -.1; } const mx = 46 / e.w, my = 40 / e.hh, bas = 96 / e.hh, coin = 132 / e.w, X = borne(x, mx, 1 - mx), Y = borne(y, X < coin || X > 1 - coin || y < my ? bas : my, 1 - my); /* jamais sous les deux boutons du bas */ c.dehors = X !== x || Y !== y;
      const D = V3.long(V3.moins(c.pos, C.o)), r0 = c.dehors ? 17 : borne(.42 / D / e.ty / 2 * e.hh, 15, 64); c.sx = X * e.w; c.sy = (1 - Y) * e.hh; const q = e.pointeur, d = q ? Math.hypot(q.x - c.sx, q.y - c.sy) : 1e9, but = c.b === document.activeElement ? 1 : 1 - lisse(r0 * 1.1, r0 * 1.1 + 110, d); c.p += (but - c.p) * .14;
      const r = r0 * (1 + .45 * c.p), pente = c.dehors ? .8 : borne(Math.abs(c.pos[1] - C.o[1]) / D * 1.1, .34, .9); c.b.style.transform = `translate(${c.sx.toFixed(1)}px,${c.sy.toFixed(1)}px)`; c.b.style.setProperty('--r', Math.max(24, r).toFixed(0) + 'px'); c.b.classList.toggle('gauche', X > .8); c.b.classList.toggle('droite', X < .2);
      e.vivants.cercle(C, { x: X * e.L, y: Y * e.H, r: r * e.k, a: pente, p: c.p, f: force * (c.dehors ? .75 : 1) });
    }
    gl.disable(gl.BLEND);
  };
  const image = () => {
    const e = E, gl = MR.gl, tr = e.trans; let C;
    if (tr) {
      if (!e.neuf) e.neuf = MR.cible(e.L, e.H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], { prof: true }); C = dessiner(e.vue, e.neuf); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      e.pFondu.utiliser().tex('uS', 0, e.anc.t).tex('uB', 1, e.neuf.t).f('uR', e.L, e.H).f('uFoyer', tr.foyer[0], tr.foyer[1]).f('uP', tr.p).f('uT', e.t % 600).f('uH', e.k); MR.plein();
    } else C = dessiner(e.vue, null);
    cercles(C, (tr ? lisse(.7, 1, tr.p) : 1) * (e.sablier.occupe ? .25 : 1));
  };
  const avancer = (dt) => {
    const e = E; e.t += dt; avancerRegard(dt); e.lampe += (e.blampe - e.lampe) * (1 - Math.exp(-dt / (e.blampe ? .12 : .28))); if (MANOIR.options.sablier) e.sablier.avancer(dt);
    if (e.trans) { e.trans.p += dt / .9; if (e.trans.p >= 1) { e.trans = null; const f = e.ensuite; e.ensuite = null; if (f) f(); } }
    if (e.passage) { e.passage.p = borne((e.sablier.part - .16) / .56, 0, 1); if (e.passage.p >= 1) { e.passage = null; precharger(); } }
  };
  const boucle = (h) => {
    const e = E; if (!e || !e.vivant) return; requestAnimationFrame(boucle); if (e.perdu || e.manuel || document.hidden) { e.avant = 0; return; }
    if (e.avant && T.cadence && h - e.avant < 1000 / T.cadence - 5) return; const dt = e.avant ? Math.min(.1, (h - e.avant) / 1000) : 1 / 30; if (e.avant) e.cadence += ((h - e.avant) - e.cadence) * .06; e.avant = h;
    const c0 = performance.now(); avancer(dt); if (e.sonde) e.sonde(image); else image(); e.calcul += (performance.now() - c0 - e.calcul) * .1;
    /* la beauté d'abord ; mais si l'appareil tombe sous 22 images par seconde, la scène seule est calculée un peu plus petite */
    if (!e.sonde && !MANOIR.fixe) { e.lent = e.cadence > 46 ? (e.lent || 0) + dt : 0; if (e.lent > 3 && e.ech > .7) { e.ech = Math.max(.7, e.ech - .12); e.lent = -4; tailler(); } }
  };
  MANOIR.pause = (oui) => { if (E) E.manuel = oui; };
  MANOIR.pas = (dt, n = 1) => { for (let i = 0; i < n; i++) avancer(dt); image(); };
  MANOIR.poser = (tete) => { E.tetePose = tete ? V3.plus(E.vue.pos, tete) : null; };
  MANOIR.sonder = (f) => { if (E) { E.sonde = f; E.avant = 0; } };
  MANOIR.viserTout = () => { const r = E.regard; r.az = r.baz; r.el = r.bel; r.vaz = r.vel = 0; };

  /* ---- déplacements ---- */
  const poserCercles = () => { const e = E; e.pts.textContent = ''; e.cercles = (e.scene.lieux.cercles || []).filter((c) => c.vers !== e.vue.id && e.scene.vues.has(c.vers)).map((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mr-cercle'; b.style.transform = 'translate(-300px,-300px)'; const s = document.createElement('span'); s.textContent = c.etiquette || ETIQUETTES[c.vers] || c.vers; b.append(s); b.onclick = (x) => { x.stopPropagation(); MANOIR.aller(c.vers); }; e.pts.append(b); return { ...c, b, p: 0, sx: 0, sy: 0 }; }); };
  /* au plus quatre vues en mémoire (une fait environ 60 Mo) : celle d'ici, ses voisines, et la même en rêve */
  const precharger = async () => {
    const e = E; if (!e || e.prech) return; e.prech = true;
    try {
      if (e.o.reve && !e.sceneReve && !e.sansReve) { try { e.sceneReve = await e.decor.scene(e.o.reve); } catch (x) { e.sansReve = true; } }
      const autre = e.reve ? e.sceneReelle : e.sceneReve, file = []; if (autre && autre.vues.has(e.vue.id)) file.push([autre, e.vue.id]); for (const c of e.cercles) file.push([e.scene, c.vers]);
      for (const [s, id] of file.slice(0, 3)) { if (E !== e) return; await e.decor.vue(s, id, true).catch(() => { if (s === e.sceneReve) s.vues.delete(id); }); }
      const garder = new Set([e.vue, ...file.slice(0, 3).map(([s, id]) => s.vues.get(id))]); for (const s of [e.scene, autre]) if (s) for (const v of s.vues.values()) if (v.prete && !garder.has(v) && !(e.passage && e.passage.vue === v)) e.decor.oublier(v);
    } finally { e.prech = false; }
  };
  MANOIR.aller = async (id) => {
    const e = E; if (!e || e.trans || e.sablier.occupe || e.charge || id === e.vue.id) return false; e.charge = true; let v; try { v = await e.decor.vue(e.scene, id, true); } catch (x) { return false; } finally { e.charge = false; } if (E !== e || e.sablier.occupe) return false;
    const gl = MR.gl; if (!e.anc) e.anc = MR.cible(e.L, e.H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], { prof: true }); const C = dessiner(e.vue, e.anc), c = e.cercles.find((x) => x.vers === id), f = c ? C.ecran(c.pos) : [.5, .5, 1]; e.trans = { p: 0, foyer: f[2] > 0 ? [borne(f[0], 0, 1), borne(f[1], 0, 1)] : [.5, .2] };
    e.vue = v; arriver(); poserCercles(); if (!e.o.seul) setTimeout(precharger, 1000); return true;
  };
  MANOIR.retourner = async () => {
    const e = E; if (e && e.trans) { e.ensuite = MANOIR.retourner; return true; } if (!e || e.sablier.occupe || e.charge) return false; let s = e.reve ? e.sceneReelle : e.sceneReve; if (!s && !e.reve && e.o.reve && !e.sansReve) { e.charge = true; try { s = e.sceneReve = await e.decor.scene(e.o.reve); } catch (x) { e.sansReve = true; } finally { e.charge = false; } }
    let v = null; if (s && s.vues.has(e.vue.id)) { e.charge = true; try { v = await e.decor.vue(s, e.vue.id, true); } catch (x) { v = null; } finally { e.charge = false; } } if (E !== e || !e.sablier.retourner()) return false;
    e.reve = e.sablier.reve; if (v) { e.passage = { de: e.scene, vue: e.vue, p: 0 }; if (e.reve) e.sceneReelle = e.scene; e.scene = s; e.vue = v; poserCercles(); } const b = e.hote.querySelector('.mr-tourner'); b.setAttribute('aria-pressed', e.reve); b.setAttribute('aria-label', e.reve ? 'Revenir au réel' : 'Retourner le sablier'); return true;
  };
  MANOIR.lampe = (oui) => { if (E) E.blampe = (oui === undefined ? E.blampe < .5 : oui) ? 1 : 0; };
  /* ce qu'on touche dans la pièce (lieux.json, touches) */
  const toucher = (x, y) => { const e = E, C = e.C, nx = x / e.w * 2 - 1, ny = 1 - y / e.hh * 2, d = V3.unite(V3.plus(V3.plus(C.f, C.d, nx * e.tx), C.h3, ny * e.ty)); let m = null; for (const t of e.scene.lieux.touches || []) { const q = V3.moins(t.centre, C.o), k = V3.dot(q, d), l = V3.long(V3.moins(q, d.map((v) => v * k))); if (k > 0 && l < t.rayon + k * .02 && (!m || k < m.k)) m = { t, k }; } if (!m) return null; if (/^lampe/.test(m.t.id)) MANOIR.lampe(); e.hote.dispatchEvent(new CustomEvent('manoir-touche', { detail: m.t })); return m.t; };

  const ecouter = () => {
    const e = E, c = e.toile, sur = (q, n, f, o) => { q.addEventListener(n, f, o); e.fenetres.push(() => q.removeEventListener(n, f, o)); }; e.calme = racine.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches; let pris = null;
    const ou = (x) => { const b = e.hote.getBoundingClientRect(); return { x: x.clientX - b.left, y: x.clientY - b.top }; };
    sur(c, 'pointerdown', (x) => { const p = ou(x); pris = { id: x.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, t: performance.now() }; c.setPointerCapture(x.pointerId); });
    sur(e.hote, 'pointermove', (x) => { const p = ou(x); e.pointeur = { x: p.x, y: p.y, nx: p.x / e.w * 2 - 1, ny: 1 - p.y / e.hh * 2, souris: x.pointerType === 'mouse' }; if (!pris || pris.id !== x.pointerId) return; const k = 2 * Math.atan(e.tx) / e.w; e.regard.baz -= (p.x - pris.x) * k * 1.15; e.regard.bel += (p.y - pris.y) * k * 1.15; pris.x = p.x; pris.y = p.y; borner(); });
    const lacher = (x) => { if (!pris || pris.id !== x.pointerId) return; const p = ou(x); if (x.type === 'pointerup' && Math.hypot(p.x - pris.x0, p.y - pris.y0) < 9 && performance.now() - pris.t < 450) toucher(p.x, p.y); pris = null; if (x.pointerType !== 'mouse') e.pointeur = null; };
    sur(c, 'pointerup', lacher); sur(c, 'pointercancel', lacher); sur(e.hote, 'pointerleave', () => { e.pointeur = null; }); sur(c, 'keydown', (x) => { const k = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[x.key]; if (k) { MANOIR.tourner(...k); x.preventDefault(); } });
    e.hote.querySelector('.mr-tourner').onclick = () => MANOIR.retourner(); const m = e.hote.querySelector('.mr-mesurer'); if (MR.banc) m.onclick = () => MR.banc(e.hote); else m.remove();
  };
})(typeof window !== 'undefined' ? window : globalThis);
