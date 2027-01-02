/* Le manoir · la visite : regard lent, tête qui balance, lumière vivante, déplacements en grains, sablier qu'on retourne.
   MANOIR.ouvrir(hote, { scene, reve, vue }) → promesse ; .aller(vue) ; .retourner() ; .regarder(az, el) en degrés autour du centre de la vue ; .lampe(oui) ; .fermer().
   scene, reve : dossiers du contrat § 4 (ex. 'scenes/hall', 'scenes/hall-reve').
   sorties : [{ vers, nom, pos (repère appareil), de, classe }] : des cercles qui mènent hors de la scène ; on les touche, surSortie(vers) est appelé. Essais : .pause(oui), .pas(dt, n), .options, .etat(). */
(function (racine) {
  'use strict';
  const MR = racine.MR, { V3, RAD, borne, lisse, bruit1 } = MR, MANOIR = racine.MANOIR = racine.MANOIR || {};
  /* champ horizontal (demi-angle, degrés) et regard d'arrivée des quatre premières vues (les suivantes les portent dans lieux.json : champ, arrivee) ; l'entrée embrasse presque tout le sablier, comme l'image cible */
  const CHAMPS = { entree: [48, 0, 6], galerie: [43, 0, 0], pied: [47, 0, 0], seuil: [43, 0, 1] };
  const ETIQUETTES = { entree: 'Vers l’entrée', galerie: 'Monter à la galerie', pied: 'Au pied du sablier', seuil: 'Reculer sur le seuil' };
  const lieu = (id, S = E && E.scene) => (S && S.lieux.vues.find((v) => v.id === id)) || {}, cadre = (id) => { const l = lieu(id); return (!(E && E.sans) && CHAMPS[id]) || [(E && E.o.champs && E.o.champs[id]) || l.champ || T.champ, ...(l.arrivee || [0, 0])]; };
  const ICONE = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 3h16M8 29h16M10 4c0 7 5 8 5 12s-5 5-5 12M22 4c0 7-5 8-5 12s5 5 5 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12 9.5h8c-1 2.500-4 3.600-4 6.500 0-2.900-3-4-4-6.500zM11.500 27c.5-3 3-4.500 4.500-5.500 1.500 1 4 2.500 4.500 5.500z" fill="currentColor"/></svg>';
  /* ---- nuanceurs d'image ---- */
  const TON = MR.BRUIT + `vec3 ton(vec3 c){float m=max(c.r,max(c.g,c.b));if(m>.75){float k=.75+.25*(1.-exp(-(m-.75)/.45));c*=k/m;c=mix(c,vec3(k),.32*smoothstep(1.2,5.,m));}return c;}
vec3 ecr(vec3 c){return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
`;
  const FS_COMPOSE = TON + 'in vec2 vUv;uniform sampler2D uS,uB,uQ;uniform vec2 uPas;uniform float uT,uNet,uProf;out vec4 o;void main(){vec4 s=texture(uS,vUv);vec3 x=s.rgb;if(uNet>0.){vec3 v=texture(uS,vUv+vec2(uPas.x,0.)).rgb+texture(uS,vUv-vec2(uPas.x,0.)).rgb+texture(uS,vUv+vec2(0.,uPas.y)).rgb+texture(uS,vUv-vec2(0.,uPas.y)).rgb;x=max(x+(x-v*.25)*uNet*smoothstep(1.5,.6,max(x.r,x.g)),x*.6);}x+=texture(uB,vUv).rgb;vec2 q=vUv-.5;x*=1.-.34*dot(q,q);o=vec4(ecr(ton(x))+(ha(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.,uProf>.5?texelFetch(uQ,ivec2(gl_FragCoord.xy),0).a:1.);}';
  const FS_BAS = 'in vec2 vUv;uniform sampler2D uS;uniform vec2 uPas;uniform float uSeuil;out vec4 o;vec3 l(vec2 d){vec3 c=texture(uS,vUv+d*uPas).rgb;if(uSeuil>0.){float m=max(c.r,max(c.g,c.b));c=min(c,vec3(6.))*(smoothstep(.62,1.5,m)*.75+.02);}return c;}void main(){o=vec4((l(vec2(0.))*2.+l(vec2(-1.))+l(vec2(1.,-1.))+l(vec2(-1.,1.))+l(vec2(1.)))/6.,1.);}';
  const FS_HAUT = 'in vec2 vUv;uniform sampler2D uS,uA;uniform vec2 uPas;uniform float uF;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(uS,vUv+d*uPas).rgb*2.+texture(uS,vUv+vec2(i==0?2.:i==1?-2.:0.,i==2?2.:i==3?-2.:0.)*uPas).rgb;}o=vec4(c/12.*uF+texture(uA,vUv).rgb,1.);}';
  /* fondu en grains d'une vue à l'autre ; l'ancienne avance d'un mètre vers le cercle touché, selon sa vraie profondeur */
  const FS_GRAINS = MR.BRUIT + `in vec2 vUv;uniform sampler2D uS,uB;uniform vec2 uR,uFoyer;uniform float uP,uT,uH;out vec4 o;void main(){vec2 u=vUv;vec2 gf=gl_FragCoord.xy/uH/1.5,g=floor(gf);float rond=smoothstep(.62,.25,length(gf-g-.5-.25*(vec2(ha(g+5.),ha(g+7.))-.5)));float e=br(u*uR/uH/90.)*.45+br(u*uR/uH/22.)*.2+ha(g)*.2+u.y*.15;float k=smoothstep(e-.03,e+.03,uP*1.1-.05),f=clamp((uP*1.25-e)*4.,0.,1.);
float av=smoothstep(0.,1.,uP*.5+.5*uP*uP);float d=max(texture(uS,uFoyer+(u-uFoyer)*.9).a*40.,1.6);vec2 q=uFoyer+(u-uFoyer)*(d-min(av,d*.6))/d;q.y+=f*f*.05*ha(g+3.);
vec3 x=mix(texture(uS,clamp(q,.001,.999)).rgb,texture(uB,vUv).rgb,k);float s=(1.-smoothstep(0.,.09,abs(uP*1.1-.05-e)))*step(.35,ha(g+floor(uT*12.)))*step(.001,uP)*step(uP,.999);o=vec4(x+s*rond*vec3(1.,.74,.30)*1.05,1.);}`;

  const T = MANOIR.reglages = { champ: 39, cadence: 30, points: 2.0e6, vitesse: 25, tau: .5, palier: 2 };
  /* qualité : définition du calcul du sablier, et nombre d'images pour le refaire. Le décor, lui, reste toujours à pleine définition */
  const PALIERS = MANOIR.paliers = [[.8, 1], [.67, 1], [.67, 2], [.56, 2], [.47, 2]];
  let E = null;
  MANOIR.options = { sablier: true, verre: true, sable: true, monture: true, grains: true, recomposition: true, flammes: true, poussiere: true, module: true, halo: true, filet: true, reserve: true };

  MANOIR.ouvrir = async (hote, o = {}) => {
    if (E) MANOIR.fermer();
    const e = E = { hote, vivant: true, t: 0, regard: { az: 0, el: 0, baz: 0, bel: 0, vaz: 0, vel: 0 }, tete: [0, 0, 0], lampe: 1, blampe: 1, pointeur: null, cercles: [], reve: false, fenetres: [], cadence: 33, calcul: 0, niv: T.palier, tenue: null, poses: 0 };
    hote.classList.add('mr-hote'); hote.innerHTML = `<canvas class="mr-toile" aria-label="Le hall du manoir" tabindex="0"></canvas><div class="mr-cercles"></div><div class="mr-voile"><i></i><span>Le sable se pose…</span></div><button class="mr-tourner" type="button" aria-label="Retourner le sablier" aria-pressed="false">${ICONE}</button><button class="mr-mesurer" type="button">Mesurer</button>`;
    const toile = e.toile = hote.querySelector('.mr-toile'), voile = hote.querySelector('.mr-voile'); e.pts = hote.querySelector('.mr-cercles');
    const gl = MR.ouvrirGL(toile); if (!gl) { voile.querySelector('span').textContent = 'Cet appareil ne sait pas dessiner le manoir (WebGL 2 absent).'; throw new Error('WebGL 2 absent'); }
    toile.addEventListener('webglcontextlost', (x) => { x.preventDefault(); e.perdu = true; });
    toile.addEventListener('webglcontextrestored', () => { const v = e.vue && e.vue.id; MANOIR.ouvrir(hote, { ...o, vue: v }); });
    e.decor = new MR.Decor(); e.vivants = new MR.Vivant(); e.pCompose = MR.programme('composition', null, FS_COMPOSE); e.pBas = MR.programme('halo bas', null, FS_BAS); e.pHaut = MR.programme('halo haut', null, FS_HAUT); e.pFondu = MR.programme('fondu', null, FS_GRAINS);
    e.sablier = new MR.Sablier(); e.couche = new MR.Couche(); e.o = o; e.noir = MR.texture(1, 1, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], gl.NEAREST, new Uint8Array([0, 0, 0, 255]));
    const nom = o.vue || 'entree'; [e.scene] = await Promise.all([e.decor.scene(o.scene || 'scenes/hall'), MR.programmesPrets()]); if (E !== e) return; e.sans = !e.scene.lieux.sablier; if (e.sans) { toile.setAttribute('aria-label', o.titre || 'Une pièce du manoir'); hote.querySelector('.mr-tourner').hidden = !o.reve; }   // une pièce sans sablier : rien à poser au milieu
    e.vue = await e.decor.vue(e.scene, e.scene.vues.has(nom) ? nom : [...e.scene.vues.keys()][0]); if (E !== e) return; tailler(); arriver(); poserCercles(); ecouter(); voile.classList.add('parti');
    const ro = new ResizeObserver(tailler); ro.observe(hote); e.fenetres.push(() => ro.disconnect());
    e.avant = 0; lancer(e); MR.laisser(1000); if (!o.seul) precharger(); return MANOIR;
  };
  MANOIR.fermer = () => { const e = E; if (!e) return; e.vivant = false; e.fenetres.forEach((f) => f()); E = null; const x = MR.gl && MR.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); e.hote.innerHTML = ''; };
  MANOIR.etat = () => E && ({ vue: E.vue && E.vue.id, reve: E.reve, az: E.regard.az / RAD, el: E.regard.el / RAD, occupe: !!(E.trans || E.sablier.occupe || E.charge), L: E.L, H: E.H, l: E.couche.l, h: E.couche.h, palier: E.niv, toutes: E.scene && [...E.scene.vues.keys()], cercles: E.cercles.map((c) => ({ vers: c.vers, x: c.sx, y: c.sy, dehors: c.dehors })), pretes: E.scene && [...E.scene.vues.values()].filter((v) => v.prete).map((v) => v.id), reveUtilisable: !!E.sceneReve, cadence: E.cadence, calcul: E.calcul, sable: { source: E.sablier.frac, cone: E.sablier.tasR ? E.sablier.tasR.centre() : null } });

  /* ---- tailles : au plus deux millions de points ; seul le sablier est calculé plus petit que l'écran ---- */
  const tailler = () => {
    const e = E; if (!e) return; const w = e.hote.clientWidth || 1, h = e.hote.clientHeight || 1, k = Math.min(racine.devicePixelRatio || 1, Math.max(1, Math.sqrt(T.points / (w * h)))), L = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), q = PALIERS[e.niv][0]; e.k = L / w; e.w = w; e.hh = h;
    if (e.L !== L || e.H !== H) { e.toile.width = L; e.toile.height = H; e.L = L; e.H = H; for (const n of ['anc', 'neuf', 'sc']) if (e[n]) { e[n].jeter(); e[n] = null; } for (const c of e.hal || []) c.jeter(); e.sc = MR.cible(L, H, MR.sait.mince); e.hal = []; for (let i = 0, a = L, c = H; i < 5; i++) { a = Math.max(2, a >> 1); c = Math.max(2, c >> 1); e.hal.push(MR.cible(a, c, MR.sait.mince)); } }
    e.decor.tailler(L, H); e.couche.tailler(Math.max(8, Math.round(L * q)), Math.max(8, Math.round(H * q)), L, H);
    cadrer();
  };
  const cadrer = MANOIR.cadrer = () => { const e = E, a = e.w / e.hh, c = T.force ? T.force : e.vue ? cadre(e.vue.id)[0] : T.champ; e.ty = Math.min(Math.tan(c * RAD) / a, .6); e.tx = e.ty * a; if (e.vue) borner();
  };
  MANOIR.palier = (i) => { if (E) { E.niv = borne(i, 0, PALIERS.length - 1); tailler(); } };

  /* ---- regard ---- */
  const dansLeRendu = (v, az, el) => { const B = MR.base(v.az + az, v.el + el); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const d = V3.unite(V3.plus(V3.plus(B.f, B.d, x * E.tx * 1.01), B.h, y * E.ty * 1.01)), a = Math.atan2(V3.dot(d, v.B.d), V3.dot(d, v.B.f)), b = Math.asin(borne(V3.dot(d, v.B.h), -1, 1)); if (Math.abs(a) > 74.4 * RAD || Math.abs(b) > 41.5 * RAD) return false; } return true; };
  const arriver = () => { const e = E, c = cadre(e.vue.id); cadrer(); Object.assign(e.regard, { baz: c[1] * RAD, bel: c[2] * RAD, vaz: 0, vel: 0 }); borner(); e.regard.az = e.regard.baz; e.regard.el = e.regard.bel; e.tete = [0, 0, 0]; };
  const borner = () => { const r = E.regard, v = E.vue; r.baz = borne(r.baz, -34 * RAD, 34 * RAD); r.bel = borne(r.bel, -14 * RAD, 20 * RAD); if (dansLeRendu(v, r.baz, r.bel)) return; let a = 0, b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; dansLeRendu(v, r.baz, r.bel * c) ? a = c : b = c; } if (a > 0) { r.bel *= a; return; } a = 0; b = 1; for (let i = 0; i < 9; i++) { const c = (a + b) / 2; dansLeRendu(v, r.baz * c, 0) ? a = c : b = c; } r.baz *= a; r.bel = 0; };
  MANOIR.regarder = (az, el) => { if (!E) return; E.regard.baz = az * RAD; E.regard.bel = el * RAD; borner(); };
  MANOIR.tourner = (daz, del) => { if (!E) return; E.regard.baz += daz * RAD; E.regard.bel += del * RAD; borner(); };
  const avancerRegard = (dt) => {
    const r = E.regard, m = T.vitesse * RAD, k = 1 - Math.exp(-dt / .14); let va = (r.baz - r.az) / T.tau, ve = (r.bel - r.el) / T.tau; const n = Math.hypot(va, ve); if (n > m) { va *= m / n; ve *= m / n; } r.vaz += (va - r.vaz) * k; r.vel += (ve - r.vel) * k; r.az += r.vaz * dt; r.el += r.vel * dt;
    /* la tête : souffle lent, et elle accompagne le regard ; 5 cm au plus, pour que rien de ce qu'un bord découvre ne se remarque */
    const t = E.t, p = E.pointeur, c = E.calme ? 0 : 1, bx = c * (.030 * Math.sin(t * .31) + .012 * Math.sin(t * .83 + 1)) + .055 * Math.sin(r.az * 1.5) + (p && p.souris ? p.nx * .028 : 0), by = c * (.014 * Math.sin(t * .47 + 2) + .006 * Math.sin(t * 1.13)) + .03 * Math.sin(r.el * 1.5) + (p && p.souris ? p.ny * .014 : 0), bz = c * .016 * Math.sin(t * .23 + 4), q = 1 - Math.exp(-dt / .7), T3 = E.tete, a = .6 * (E.o.tete && E.vue ? E.o.tete(E.vue.id) : 1) /* option : la tête se calme dans les vues très proches */; T3[0] += (bx * a - T3[0]) * q; T3[1] += (by * a - T3[1]) * q; T3[2] += (bz * a - T3[2]) * q; const l = V3.long(T3); if (l > .05) for (let i = 0; i < 3; i++) T3[i] *= .05 / l;
  };
  const contexte = MANOIR.contexte = (v) => {
    const e = E, r = e.regard, b = MR.base(v.az + r.az, 0); let o = e.tetePose || V3.plus(V3.plus(V3.plus(v.pos, b.d, e.tete[0]), [0, 1, 0], e.tete[1]), b.f, e.tete[2]), az = r.az, el = r.el; const q = e.tenue;
    /* moins d'un dixième de point de mouvement : la pose d'avant tient, et rien de ce qui n'a pas bougé ne se recalcule */
    if (q && q.v === v && q.tx === e.tx && q.ty === e.ty && Math.abs(q.az - az) < 1e-4 && Math.abs(q.el - el) < 1e-4 && V3.long(V3.moins(q.o, o)) < 6e-4) ({ o, az, el } = q); else e.tenue = { v, o, az, el, tx: e.tx, ty: e.ty, n: ++e.poses };
    const B = MR.base(v.az + az, v.el + el), P = MR.perspective(e.tx, e.ty, .06, 60), VP = MR.mul(P, MR.vue(B, o));
    const C = { VP, o, d: B.d, h3: B.h, f: B.f, t: e.t, tx: e.tx, ty: e.ty, L: e.L, Hc: e.H, l: e.L, h: e.H, H: e.H, px: 2 * e.ty / e.H, pose: e.tenue.n, envM: 0, envA: e.scene.env, envB: e.scene.env };
    C.ecran = (p) => { const x = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], y = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [x / w * .5 + .5, y / w * .5 + .5, w]; };
    const s = C.ecran([0, MR.COL, 0]); C.cs = s[2] > 0 ? s : [.5, .5]; C.plan = V3.dot(V3.moins([0, o[1], 0], o), B.f) - 2.6; return C;
  };

  /* ---- une image ---- */
  const souffler = MANOIR.souffler = () => { const e = E, t = e.t, S = e.sablier, fl = [0, 1, 2, 3].map((i) => .13 * bruit1(t * 1.9 + i * 31) + .07 * bruit1(t * 6.3 + i * 17) - .10 * Math.max(0, bruit1(t * .7 + i * 53) - .6)), resp = 1 + .07 * Math.sin(t * .9) + .05 * bruit1(t * 2.1 + 90); return { flammes: fl, mods: [1, resp * (.62 + .38 * S.flux), e.lampe * (1 + .015 * bruit1(t * 9))] }; };
  const halo = MANOIR.halo = (source, H, L, Ho) => {
    const e = E, gl = MR.gl; if (!MANOIR.options.halo) { H[0].viser(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; } gl.disable(gl.BLEND);
    for (let i = 0; i < H.length; i++) { const s = i ? H[i - 1] : { t: source, l: L, h: Ho }; H[i].viser(); e.pBas.utiliser().f('uPas', .75 / s.l * (i ? 1 : 1.2), .75 / s.h * (i ? 1 : 1.2)).f('uSeuil', i ? 0 : 1).tex('uS', 0, s.t); MR.plein(); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = H.length - 2; i >= 1; i--) { H[i].viser(); e.pHaut.utiliser().f('uPas', .6 / H[i + 1].l, .6 / H[i + 1].h).f('uF', .85).tex('uS', 0, H[i + 1].t).tex('uA', 1, e.noir); MR.plein(); } gl.disable(gl.BLEND);
    H[0].viser(); e.pHaut.utiliser().f('uPas', .6 / H[1].l, .6 / H[1].h).f('uF', .16).tex('uS', 0, H[1].t).tex('uA', 1, e.noir); MR.plein();
  };
  const dessiner = (v, cible) => {
    if (MANOIR.options.ancien && MR.Ancien) return (E.C = MR.Ancien.dessiner(E, v, cible));
    const e = E, gl = MR.gl, O = e.sans ? { ...MANOIR.options, sablier: false } : MANOIR.options, C = contexte(v), S = e.sablier, K = e.couche, D = e.decor, autre = e.passage, m = e.reve ? 1 : -1, monte = e.reve ? 1 : -1; e.C = C; if (autre) { C.envA = autre.de.env; C.envB = e.scene.env; C.envM = autre.p; }
    /* une expérience logée dans la pièce (brique raccord) : o.lumiere() module la part « sable » (le feu d'un âtre), o.dessiner(C, v) la peint dans la vue */
    const vie = souffler(), L = e.o.lumiere && e.o.lumiere(); if (L) { if (L.force !== undefined) { vie.mods[1] = L.force; vie.teinte = L.teinte; } if (L.mult) { vie.mods[0] *= L.mult[0]; vie.mods[1] *= L.mult[1]; } }   // (mult : [part bougies, part sable], options)
    const op = { ...vie, de: autre ? autre.vue : null, p: autre ? autre.p : 0, monte: -m, balai: O.sablier ? S.balai : 0, module: O.module, grain: MR.sait.mince === MR.sait.hdr ? 0 : 1, forcer: !O.reserve }, vF = autre && autre.p < .5 ? autre.vue : v, fF = autre ? Math.abs(1 - 2 * lisse(.2, .8, autre.p)) : 1, ruisseau = !O.filet ? 0 : autre ? (e.reve ? 1 - autre.p : autre.p) : e.reve ? 0 : 1;
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    /* 1. le décor remis devant l'œil (seulement s'il a bougé) */
    D.garder(C, v, op); const T2 = D.T.ts;
    /* 2. le sablier, en petit, dans son rectangle */
    const derriere = (c) => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); if (O.flammes) e.vivants.flammes(c, vF, O.sablier ? 1 : 0, e.lampe, fF); if (O.poussiere) e.vivants.poussiere(c, v, O.sablier ? 1 : 0, monte); gl.disable(gl.BLEND); };
    if (O.sablier) K.avancer(C, S, (c) => { D.fond(c, v, op); derriere(c); }, { tranches: PALIERS[e.niv][1], verre: O.verre, sable: O.sable, monture: O.monture, grains: O.grains, recomposition: O.recomposition });
    /* 3. la lumière, en vraies valeurs : décor éclairé, flammes, sablier posé, grains, flammes de devant */
    e.sc.viser(); gl.disable(gl.BLEND); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); D.eclairer(C, v, op); if (e.o.dessiner) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); e.o.dessiner(C, v); gl.disable(gl.BLEND); } derriere(C); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (ruisseau > .01 && !e.sans) D.ruisseau(C, ruisseau);   // le filet de sable est celui du hall : rien à poser dans une pièce sans sablier
    if (O.sablier) { K.poser(C, T2[0], op.grain); gl.blendFunc(gl.ONE, gl.ONE); if (O.grains && K.pose) S.pluie(C, { op: K.distances, devant: T2[0] }); if (O.flammes) e.vivants.flammes(C, vF, 2, e.lampe, fF * .9); if (O.poussiere) e.vivants.poussiere(C, v, 2, monte); } gl.disable(gl.BLEND);
    /* 4. le halo des choses claires, puis l'écran */
    halo(e.sc.t, e.hal, e.L, e.H); if (cible) cible.viser(); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); }
    e.pCompose.utiliser().tex('uS', 0, e.sc.t).tex('uB', 1, e.hal[0].t).tex('uQ', 2, T2[1]).f('uPas', 1 / e.L, 1 / e.H).f('uT', e.t % 600).f('uNet', .28).f('uProf', cible ? 1 : 0); MR.plein();
    if (cible && O.sablier && K.pose) { gl.colorMask(false, false, false, true); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, Math.min(1, K.axe(C) / 40)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA); K.poser(C, T2[0], 0); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); }
    return C;
  };
  const cercles = (C, force) => {
    const e = E, gl = MR.gl; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    for (const c of e.cercles) {
      let [x, y, w] = C.ecran(c.pos); if (w <= .05) { x = x > .5 ? -.2 : 1.2; y = -.1; } const mx = 46 / e.w, my = 40 / e.hh, bas = 96 / e.hh, pied = Math.max(40, (e.o.marges && e.o.marges.bas) || 0) / e.hh /* des boutons de la page hôte en bas au centre */, coin = 132 / e.w, X = borne(x, mx, 1 - mx), Y = borne(y, X < coin || X > 1 - coin ? bas : pied, 1 - my); /* jamais sous les deux boutons du bas */ c.dehors = X !== x || Y !== y; c.X = X; c.Y = Y;
    }
    /* hors du cadre, deux cercles ne se posent jamais au même endroit du bord : le second remonte */
    e.cercles.forEach((c, i) => { if (c.dehors) for (let n = 0; n < 5 && e.cercles.some((d, j) => d !== c && (!d.dehors || j < i) && Math.hypot((c.X - d.X) * e.w, (c.Y - d.Y) * e.hh) < 76); n++) c.Y = Math.min(1 - 40 / e.hh, c.Y + 78 / e.hh); });
    /* option espaceCercles (points) : quand la page hôte prend le bas de l'écran, les noms posés côte à côte s'étagent */
    const esp = e.o.espaceCercles; if (esp) e.cercles.forEach((c, i) => { for (let n = 0; n < 6 && e.cercles.some((d, j) => j < i && Math.abs(c.X - d.X) * e.w < esp && Math.abs(c.Y - d.Y) * e.hh < 56); n++) c.Y = Math.min(1 - 40 / e.hh, c.Y + 58 / e.hh); });
    for (const c of e.cercles) {
      const { X, Y } = c, D = V3.long(V3.moins(c.pos, C.o)), r0 = c.dehors ? 17 : borne(.42 / D / e.ty / 2 * e.hh, 15, 64); c.sx = X * e.w; c.sy = (1 - Y) * e.hh; const q = e.pointeur, d = q ? Math.hypot(q.x - c.sx, q.y - c.sy) : 1e9, but = c.b === document.activeElement ? 1 : 1 - lisse(r0 * 1.1, r0 * 1.1 + 110, d); c.p += (but - c.p) * .14;
      const r = r0 * (1 + .45 * c.p), pente = c.dehors ? .8 : borne(Math.abs(c.pos[1] - C.o[1]) / D * 1.1, .34, .9); c.b.style.transform = `translate(${c.sx.toFixed(1)}px,${c.sy.toFixed(1)}px)`; c.b.style.setProperty('--r', Math.max(24, r).toFixed(0) + 'px'); c.b.classList.toggle('gauche', X > .8); c.b.classList.toggle('dehors', c.dehors); c.b.classList.toggle('droite', X < .2); c.b.firstChild.style.opacity = c.dehors ? .66 : ''; /* au bord de l'image, l'étiquette reste lisible : on ne voit pas où l'on ira */
      e.vivants.cercle(C, { x: X * e.L, y: Y * e.H, r: r * e.k, a: pente, p: c.p, f: force * (c.dehors ? .75 : 1) });
    }
    gl.disable(gl.BLEND);
  };
  const image = () => {
    const e = E, gl = MR.gl, tr = e.trans; let C;
    /* option couvert : quand la page hôte recouvre tout l'écran (on est entré dans un objet), le décor ne se recalcule plus */
    if (e.o.couvert && e.C && !tr && e.o.couvert()) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); if (e.o.apres) e.o.apres(e.C); return; }
    if (tr) {
      if (!e.neuf) e.neuf = MR.cible(e.L, e.H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], { prof: true }); C = dessiner(e.vue, e.neuf); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, e.L, e.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      e.pFondu.utiliser().tex('uS', 0, e.anc.t).tex('uB', 1, e.neuf.t).f('uR', e.L, e.H).f('uFoyer', tr.foyer[0], tr.foyer[1]).f('uP', tr.p).f('uT', e.t % 600).f('uH', e.k); MR.plein();
    } else C = dessiner(e.vue, null);
    if (!(e.o.sansCercles && e.o.sansCercles())) cercles(C, (tr ? lisse(.7, 1, tr.p) : 1) * (e.sablier.occupe ? .25 : 1));   // option : pendant qu'on joue, ni sable ni boutons
    if (e.o.apres) e.o.apres(C);   // option : par-dessus l'image finie (un objet dans lequel on entre)
  };
  const avancer = (dt) => {
    const e = E; e.t += dt; avancerRegard(dt); e.lampe += (e.blampe - e.lampe) * (1 - Math.exp(-dt / (e.blampe ? .12 : .28))); if (MANOIR.options.sablier) e.sablier.avancer(dt);
    if (e.trans) { e.trans.p += dt / .9; if (e.trans.p >= 1) { e.trans = null; const f = e.ensuite; e.ensuite = null; if (f) f(); } }
    if (e.passage) { e.passage.p = borne((e.sablier.part - .16) / .56, 0, 1); if (e.passage.p >= 1) { e.passage = null; precharger(); } }
  };
  /* qualité : la vraie cadence (images finies par seconde, sur 2,5 s), jamais la durée d'un appel. Elle descend dès que ça traîne ; elle remonte si la puce rend chaque image avant la moitié du temps, et deux fois moins vite après un échec */
  const juger = (h, dt) => {
    const e = E, q = e.juge || (e.juge = { t: h, n: 0, libre: 0, bon: 0, attente: 12, depuis: 0 }); if (MANOIR.fixe || e.sonde || MANOIR.options.ancien || e.trans || e.sablier.occupe || e.charge || e.prech) { q.t = h; q.n = q.libre = 0; return; } q.n++; q.depuis += dt; const d = (h - q.t) / 1000; if (d < 2.5) return;
    const ips = q.n / d, aise = q.libre / q.n; q.t = h; q.n = q.libre = 0; e.ips = ips; const vise = T.cadence || 30;
    if (ips < vise * .84) { q.lent = (q.lent || 0) + 1; q.bon = 0; if (q.lent > 1 && e.niv < PALIERS.length - 1) { if (q.monte && q.depuis < 40) q.attente = Math.min(300, q.attente * 2); q.lent = 0; q.monte = false; q.depuis = 0; MANOIR.palier(e.niv + 1); } return; } q.lent = 0;
    if (ips > vise * .95 && aise > .85) { q.bon += d; if (q.bon > q.attente && e.niv > 0) { q.bon = 0; q.monte = true; q.depuis = 0; MANOIR.palier(e.niv - 1); } } else q.bon = 0;
  };
  /* chaque visite a sa boucle : après une perte du contexte, l'ancienne s'arrête */
  const lancer = (e) => { const b = (h) => { if (E !== e || !e.vivant) return; requestAnimationFrame(b); boucle(h); }; requestAnimationFrame(b); };
  const boucle = (h) => {
    const e = E; if (e.perdu || e.manuel || document.hidden) { e.avant = 0; return; } const gl = MR.gl;
    if (e.borne) { const s = gl.getSyncParameter(e.borne, gl.SYNC_STATUS) === gl.SIGNALED; if (s || h - e.avant > 24) { if (s && h - e.avant < 24 && e.juge) e.juge.libre++; gl.deleteSync(e.borne); e.borne = null; } }
    if (e.avant && T.cadence && h - e.avant < 1000 / T.cadence - 5) return; const dt = e.avant ? Math.min(.1, (h - e.avant) / 1000) : 1 / 30; if (e.avant) { e.cadence += ((h - e.avant) - e.cadence) * .06; juger(h, dt); } e.avant = h;
    const c0 = performance.now(); avancer(dt); if (e.o.avant) e.o.avant(dt); if (e.sonde) e.sonde(image, performance.now() - c0); else { image(); if (!e.borne) { e.borne = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } } e.calcul += (performance.now() - c0 - e.calcul) * .1;
  };
  MANOIR.interne = () => E;
  MANOIR.pause = (oui) => { if (E) E.manuel = oui; };
  MANOIR.pas = (dt, n = 1) => { for (let i = 0; i < n; i++) { avancer(dt); if (E.o.avant) E.o.avant(dt); } image(); };
  MANOIR.poser = (tete) => { E.tetePose = tete ? V3.plus(E.vue.pos, tete) : null; };
  MANOIR.sonder = (f) => { if (E) { E.sonde = f; E.avant = 0; } };
  MANOIR.viserTout = () => { const r = E.regard; r.az = r.baz; r.el = r.bel; r.vaz = r.vel = 0; };

  /* ---- déplacements ---- */
  const poserCercles = () => { const e = E; e.pts.textContent = ''; /* un cercle peut dire d'où il se voit (de : une vue ou plusieurs) ; sans rien, de partout */ const ici = (c) => !c.de || [].concat(c.de).includes(e.vue.id), sorties = (e.o.sorties || []).filter(ici).map((s) => ({ vers: s.vers, pos: s.pos, etiquette: s.nom, classe: s.classe, sortie: true })); e.cercles = (e.scene.lieux.cercles || []).filter((c) => c.vers !== e.vue.id && e.scene.vues.has(c.vers) && ici(c)).concat(sorties).map((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mr-cercle' + (c.sortie ? ' mr-sortie ' + (c.classe || '') : ''); b.style.transform = 'translate(-300px,-300px)'; const s = document.createElement('span'); s.textContent = c.etiquette || (!e.sans && ETIQUETTES[c.vers]) || lieu(c.vers).nom || c.vers; b.append(s); b.onclick = (x) => { x.stopPropagation(); if (!c.sortie) MANOIR.aller(c.vers); else if (e.o.surSortie) e.o.surSortie(c.vers); }; e.pts.append(b); return { ...c, b, p: 0, sx: 0, sy: 0 }; }); };
  /* au plus quatre vues en mémoire (une fait environ 60 Mo) : celle d'ici, ses voisines, et la même en rêve */
  const precharger = async () => {
    const e = E; if (!e || e.prech) return; e.prech = true; const ici = e.vue;   // (chaque morceau attend son créneau : MR.creneau)
    try {
      if (e.o.reve && !e.sceneReve && !e.sansReve) { try { e.sceneReve = await e.decor.scene(e.o.reve); } catch (x) { e.sansReve = true; } }
      const autre = e.reve ? e.sceneReelle : e.sceneReve, file = []; if (autre && autre.vues.has(e.vue.id)) file.push([autre, e.vue.id]); for (const c of e.cercles) if (!c.sortie) file.push([e.scene, c.vers]);
      for (const [s, id] of file.slice(0, 3)) { if (E !== e) return; await e.decor.vue(s, id, true).catch(() => { if (s === e.sceneReve) s.vues.delete(id); }); }
      const garder = new Set([e.vue, ...file.slice(0, 3).map(([s, id]) => s.vues.get(id))]); for (const s of [e.scene, autre]) if (s) for (const v of s.vues.values()) if (v.prete && !garder.has(v) && !(e.passage && e.passage.vue === v)) e.decor.oublier(v);
    } finally { e.prech = false; if (E === e && e.vue !== ici) setTimeout(precharger, 1000); }   // on a bougé entre-temps : les voisines d'ici
  };
  /* ce qu'on demande se charge au plus vite ; ce qui se préparait passe devant aussi */
  MANOIR.aller = (id) => MR.presser(() => aller(id)).then((r) => { if (r) MR.laisser(1900); return r; });   // (le fondu, puis une seconde tranquille)
  const aller = async (id) => {
    const e = E; if (!e || e.trans || e.sablier.occupe || e.charge || id === e.vue.id) return false; e.charge = true; let v; try { v = await e.decor.vue(e.scene, id, true); } catch (x) { return false; } finally { e.charge = false; } if (E !== e || e.sablier.occupe) return false;
    const gl = MR.gl; if (!e.anc) e.anc = MR.cible(e.L, e.H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], { prof: true }); const C = dessiner(e.vue, e.anc); e.couche.oublier(); const c = e.cercles.find((x) => !x.sortie && x.vers === id), f = c ? C.ecran(c.pos) : [.5, .5, 1]; e.trans = { p: 0, foyer: f[2] > 0 ? [borne(f[0], 0, 1), borne(f[1], 0, 1)] : [.5, .2] };
    e.vue = v; arriver(); poserCercles(); majBouton(); if (!e.o.seul) setTimeout(precharger, 1000); return true;
  };
  /* d'une pièce à l'autre sans rouvrir (même contexte, mêmes programmes) : la nouvelle se charge pendant qu'on regarde encore l'ancienne, puis fond en grains.
     charger(scene, vue) → prépare en cachette ; changer(o) → o : les options d'une pièce (comme ouvrir), plus retoucher(lieux) et grains (faux : sans fondu).
     oublier(gardees) : rend la mémoire des pièces qui ne sont ni celle d'ici, ni dans la liste (deux pièces au plus). */
  MANOIR.charger = async (chemin, vue) => {   // (en cachette, ou pressé par MR.presser quand on y va)
    const e = E; if (!e) return null; const S = await e.decor.scene(chemin); if (E !== e) return null;
    const v = await e.decor.vue(S, S.vues.has(vue) ? vue : [...S.vues.keys()][0], true); return [S, v];
  };
  MANOIR.oublier = (gardees = []) => {
    const e = E; if (!e) return; const gl = MR.gl, garder = new Set([e.scene && e.scene.chemin, ...gardees]); if (e.sceneReve) garder.add(e.sceneReve.chemin); if (e.sceneReelle) garder.add(e.sceneReelle.chemin);
    for (const [chemin, S] of [...e.decor.scenes]) {
      if (!S.vues || (e.passage && e.passage.de === S)) continue;
      if (garder.has(chemin)) {   // l'autre pièce gardée : sa dernière vue suffit (on y revient par là)
        if (S !== e.scene && S !== e.sceneReve && S !== e.sceneReelle) for (const v of [...S.vues.values()].filter((v) => v.prete).sort((a, b) => b.vu - a.vu).slice(1)) { if (v.origine) { if (v.teint) gl.deleteTexture(v.teint); v.pano = v.origine; v.origine = v.teint = null; v.cle = ''; } e.decor.oublier(v); }
        continue;
      }
      for (const v of S.vues.values()) { if (v.origine) { if (v.teint) gl.deleteTexture(v.teint); v.pano = v.origine; v.origine = v.teint = null; v.cle = ''; } e.decor.oublier(v); }   // (une expérience a pu teinter la vue)
      gl.deleteTexture(S.env); if (S.zones) gl.deleteTexture(S.zones); e.decor.scenes.delete(chemin);
    }
  };
  /* une pièce sans sablier peut n'avoir qu'une partie de ses vues en rêve : le bouton n'y paraît que là (et reste, pour revenir au réel) */
  const majBouton = () => { const e = E; if (e && e.sans) e.hote.querySelector('.mr-tourner').hidden = !(e.reve || (e.o.reve && e.revesVues && e.revesVues.has(e.vue.id))); };
  /* sans sablier à retourner, une simple bascule : le même rythme de grains, et le sablier du hall reste comme il était */
  const bascule = () => ({ reve: false, balai: 0, flux: 1, part: 0, get occupe() { return this.part > 0 && this.part < 1; }, avancer(dt) { if (this.occupe) this.part = Math.min(1, this.part + dt / 2); }, retourner() { if (this.occupe) return false; this.reve = !this.reve; this.part = 1e-4; return true; } });
  MANOIR.changer = (o) => MR.presser(() => changer(o)).then((r) => { MR.laisser(1900); return r; });
  const changer = async (o) => {
    const e = E; if (!e || e.sablier.occupe) return false; for (let i = 0; i < 200 && (e.trans || e.charge); i++) await new Promise((ok) => setTimeout(ok, 30)); if (E !== e) return false;
    const H = e.sablierHall || (e.sablierHall = e.sablier); e.charge = true; let r; try { r = await MANOIR.charger(H.reve && o.reve && /hall$/.test(o.scene) ? o.reve : o.scene, o.vue); } finally { e.charge = false; } if (E !== e || !r) return false;
    const [S, v] = r, gl = MR.gl;
    if (o.grains !== false && e.vue.prete) { if (!e.anc) e.anc = MR.cible(e.L, e.H, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], { prof: true }); dessiner(e.vue, e.anc); e.trans = { p: 0, foyer: [.5, .45] }; } else e.trans = null;
    if (o.retoucher) o.retoucher(S.lieux);
    e.couche.oublier(); e.o = o; e.calme = o.calme || !!(racine.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches); e.scene = S; e.sceneReve = e.sceneReelle = null; e.sansReve = false; e.sans = !S.lieux.sablier; e.sablier = e.sans ? bascule() : H; e.reve = e.sablier.reve; e.revesVues = null; e.passage = null;
    e.toile.setAttribute('aria-label', o.titre || (e.sans ? 'Une pièce du manoir' : 'Le hall du manoir')); e.hote.querySelector('.mr-tourner').hidden = e.sans;
    const b = e.hote.querySelector('.mr-tourner'); b.setAttribute('aria-pressed', e.reve); b.setAttribute('aria-label', e.reve ? 'Revenir au réel' : 'Retourner le sablier');
    e.vue = v; e.decor.cle = ''; arriver(); poserCercles(); if (!o.seul) setTimeout(precharger, 1000);
    if (e.sans && o.reve) e.decor.scene(o.reve).then((R) => { if (E !== e || e.o !== o) return; e.sceneReve = R; e.revesVues = new Set(R.vues.keys()); majBouton(); }).catch(() => { e.sansReve = true; });
    return true;
  };
  MANOIR.retourner = () => MR.presser(() => retourner()).then((r) => { MR.laisser(3000); return r; });
  const retourner = async () => {
    const e = E; if (e && e.trans) { e.ensuite = MANOIR.retourner; return true; } if (!e || e.sablier.occupe || e.charge) return false; let s = e.reve ? e.sceneReelle : e.sceneReve; if (!s && !e.reve && e.o.reve && !e.sansReve) { e.charge = true; try { s = e.sceneReve = await e.decor.scene(e.o.reve); } catch (x) { e.sansReve = true; } finally { e.charge = false; } }
    let v = null; if (s && s.vues.has(e.vue.id)) { e.charge = true; try { v = await e.decor.vue(s, e.vue.id, true); } catch (x) { v = null; } finally { e.charge = false; } } if (E !== e || !e.sablier.retourner()) return false;
    e.reve = e.sablier.reve; if (v) { e.passage = { de: e.scene, vue: e.vue, p: 0 }; if (e.reve) e.sceneReelle = e.scene; e.scene = s; e.vue = v; poserCercles(); } const b = e.hote.querySelector('.mr-tourner'); b.setAttribute('aria-pressed', e.reve); b.setAttribute('aria-label', e.reve ? 'Revenir au réel' : 'Retourner le sablier'); majBouton(); return true;
  };
  MANOIR.lampe = (oui) => { if (E) E.blampe = (oui === undefined ? E.blampe < .5 : oui) ? 1 : 0; };
  /* ce qu'on touche dans la pièce (lieux.json, touches, et les zones que l'hôte ajoute : o.plus) : le plus proche du doigt, pas de la caméra */
  const toucher = (x, y) => {
    const e = E, C = e.C, nx = x / e.w * 2 - 1, ny = 1 - y / e.hh * 2, d = V3.unite(V3.plus(V3.plus(C.f, C.d, nx * e.tx), C.h3, ny * e.ty)), plus = (e.o.plus && e.o.plus()) || []; let m = null, z = null;   // z : la meilleure zone ajoutée sous le doigt
    const voir = (t, ajoutee) => { if (t.de && !t.de.includes(e.vue.id)) return; const q = V3.moins(t.centre, C.o), k = V3.dot(q, d); if (k <= 0) return; const s = V3.long(V3.moins(q, d.map((v) => v * k))) / (t.rayon + k * .02); if (s >= 1) return; if (!m || s < m.s) m = { t, s, ajoutee }; if (ajoutee && (!z || s < z.s)) z = { t, s }; };
    for (const t of e.scene.lieux.touches || []) voir(t); for (const t of plus) voir(t, true);
    if (!m) return null;
    if (!m.ajoutee) { if (/^lampe/.test(m.t.id)) MANOIR.lampe(); e.hote.dispatchEvent(new CustomEvent('manoir-touche', { detail: m.t })); }
    if (e.o.plus) e.hote.dispatchEvent(new CustomEvent('manoir-vitrine', { detail: { t: m.t, zone: z && z.t, x, y } }));
    return m.t;
  };

  const ecouter = () => {
    const e = E, c = e.toile, sur = (q, n, f, o) => { q.addEventListener(n, f, o); e.fenetres.push(() => q.removeEventListener(n, f, o)); }; e.calme = e.o.calme || (racine.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches); let pris = null;
    const ou = (x) => { const b = e.hote.getBoundingClientRect(); return { x: x.clientX - b.left, y: x.clientY - b.top }; };
    sur(c, 'pointerdown', (x) => { const p = ou(x); pris = { id: x.pointerId, x: p.x, y: p.y, x0: p.x, y0: p.y, t: performance.now() }; c.setPointerCapture(x.pointerId); });
    sur(e.hote, 'pointermove', (x) => { const p = ou(x); e.pointeur = { x: p.x, y: p.y, nx: p.x / e.w * 2 - 1, ny: 1 - p.y / e.hh * 2, souris: x.pointerType === 'mouse' }; if (!pris || pris.id !== x.pointerId) return; const k = 2 * Math.atan(e.tx) / e.w; e.regard.baz -= (p.x - pris.x) * k * 1.15; e.regard.bel += (p.y - pris.y) * k * 1.15; pris.x = p.x; pris.y = p.y; borner(); });
    const lacher = (x) => { if (!pris || pris.id !== x.pointerId) return; const p = ou(x); if (x.type === 'pointerup' && Math.hypot(p.x - pris.x0, p.y - pris.y0) < 9 && performance.now() - pris.t < 450) toucher(p.x, p.y); pris = null; if (x.pointerType !== 'mouse') e.pointeur = null; };
    sur(c, 'pointerup', lacher); sur(c, 'pointercancel', lacher); sur(e.hote, 'pointerleave', () => { e.pointeur = null; }); sur(c, 'keydown', (x) => { const k = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[x.key]; if (k) { MANOIR.tourner(...k); x.preventDefault(); } });
    e.hote.querySelector('.mr-tourner').onclick = () => MANOIR.retourner(); const m = e.hote.querySelector('.mr-mesurer'); if (MR.banc) m.onclick = () => MR.banc(e.hote); else m.remove();
  };
})(typeof window !== 'undefined' ? window : globalThis);
