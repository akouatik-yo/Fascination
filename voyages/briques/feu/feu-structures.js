/* Voyages — briques/feu · les structures : des pièces de vraies matières que l'on assemble, qui sèchent, s'allument, se creusent, plient, cassent et s'effondrent.
   FEU_STRUCT.creer(moteur, réglages) → S (voir l'API). Sans moteur (moteur = null), le même calcul tourne seul, sans image : c'est lui qui vérifie les épreuves.
   Unités : mètres (x = 0 au milieu, y = 0 au sol, y vers le HAUT), degrés Celsius, secondes, kilos. Corps rigides 2D : planck (MIT, voir LICENCE-planck-MIT.txt).
   Le temps du feu est accéléré : une seconde ici vaut ACC secondes d'incendie (le bois charbonne à 0,8 mm par minute : une planche mettrait vingt minutes).
   Trois champs sur une petite grille, calculés ici et non lus sur la carte graphique, pour que la même construction brûle toujours pareil :
   le panache (la chaleur monte, s'étale sous ce qui la bloque), le rayonnement (dans tous les sens, arrêté par les écrans), l'air frais (que le feu mange et qui revient par les ouvertures). */
(function (racine) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), pli3 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ACC = 45, HP = 1 / 60, HT = 1 / 30, NX = 126, NY = 54, MAXSEG = 24, MAXP = 260, MAXC = 32;

  /* les matières. all : allumage (°C) · rho : kg/m³ · pc : MJ/kg · beta : charbonnage (mm/min) · tau : lenteur de la surface à chauffer (s) · cond : conduction le long (acier)
     sig : résistance (MPa) · char : part qui reste en charbon · fumee, teinte, suie : ce qu'on voit · tex : tuile de matieres.webp · tuile : sa taille (m) */
  const MAT = {
    pin: { nom: 'pin', all: 300, rho: 500, pc: 17, beta: 0.8, tau: 3.4, sig: 11, char: 0.22, fumee: 0.35, teinte: [0.3, 0.27, 0.24], suie: 0.5, tex: 0, tuile: 0.55, etinc: 1.2 },
    chene: { nom: 'chêne', all: 330, rho: 750, pc: 18, beta: 0.5, tau: 5, sig: 16, char: 0.28, fumee: 0.25, teinte: [0.3, 0.27, 0.24], suie: 0.4, tex: 1, tuile: 0.6, etinc: 0.5 },
    contreplaque: { nom: 'contreplaqué', all: 290, rho: 550, pc: 17, beta: 1, tau: 2.4, sig: 9, char: 0.18, fumee: 0.6, teinte: [0.2, 0.18, 0.16], suie: 0.7, tex: 2, tuile: 0.9, etinc: 0.6 },
    paille: { nom: 'paille', all: 220, rho: 90, pc: 15, beta: 24, tau: 0.5, sig: 0.6, char: 0.08, fumee: 0.9, teinte: [0.62, 0.6, 0.55], suie: 0.3, tex: 3, tuile: 0.5, etinc: 2.5 },
    carton: { nom: 'carton', all: 230, rho: 140, pc: 16, beta: 7, tau: 0.6, sig: 3, char: 0.1, fumee: 0.5, teinte: [0.35, 0.32, 0.28], suie: 0.5, tex: 4, tuile: 0.35, etinc: 1 },
    tissu: { nom: 'toile', all: 235, rho: 300, pc: 17, beta: 2.2, tau: 0.2, sig: 12, char: 0.06, fumee: 0.5, teinte: [0.4, 0.38, 0.35], suie: 0.4, tex: 5, tuile: 0.3, etinc: 1.4 },
    corde: { nom: 'corde', all: 230, rho: 700, pc: 17, beta: 3, tau: 0.5, sig: 60, char: 0.1, fumee: 0.4, teinte: [0.5, 0.48, 0.45], suie: 0.3, tex: 6, tuile: 0.35, etinc: 1 },
    plastique: { nom: 'plastique', all: 350, rho: 950, pc: 40, beta: 2, tau: 0.9, sig: 20, char: 0, fond: 170, fumee: 6, teinte: [0.012, 0.011, 0.01], suie: 2.5, tex: 9, teinteP: [0.35, 0.55, 0.8], tuile: 1, etinc: 0 },
    mouille: { nom: 'bois mouillé', all: 300, rho: 800, pc: 15, beta: 0.75, tau: 3.6, sig: 9, char: 0.22, eau: 0.6, fumee: 0.8, teinte: [0.72, 0.73, 0.75], suie: 0.3, tex: 0, teinteP: [0.62, 0.55, 0.5], tuile: 0.55, etinc: 0.6 },
    herbe: { nom: 'herbe sèche', all: 210, rho: 40, pc: 15, beta: 60, tau: 0.15, sig: 0.3, char: 0.03, fumee: 0.8, teinte: [0.6, 0.58, 0.54], suie: 0.2, tex: 3, tuile: 0.4, etinc: 1.5 },
    feuillage: { nom: 'résineux', all: 260, rho: 14, pc: 19, beta: 60, tau: 0.45, sig: 50, char: 0.3, eau: 0.12, fumee: 1.6, teinte: [0.4, 0.38, 0.35], suie: 1, tex: 1, tuile: 0.6, etinc: 4 },
    feuillu: { nom: 'feuillu vert', all: 300, rho: 14, pc: 16, beta: 34, tau: 0.9, sig: 60, char: 0.4, eau: 0.75, fumee: 2.4, teinte: [0.75, 0.75, 0.74], suie: 0.3, tex: 1, tuile: 0.6, etinc: 1 },
    brique: { nom: 'brique', rho: 1800, tau: 14, sig: 12, tex: 7, tuile: 0.8, plein: 1 },
    pierre: { nom: 'pierre', rho: 2500, tau: 20, sig: 14, tex: 8, tuile: 1.1, plein: 1 },
    platre: { nom: 'plâtre', rho: 900, tau: 4, sig: 7, eau: 1.35, cede: 620, tex: 9, tuile: 1.2, plein: 1 },
    acier: { nom: 'acier', rho: 7800, tau: 2.6, sig: 160, cond: 7, mou: [300, 620], tex: 10, tuile: 0.7, plein: 1 },
    laine: { nom: 'laine de roche', rho: 60, tau: 0.8, sig: 1.5, isole: 1, tex: 11, tuile: 0.5, plein: 1 },
  };
  const CLES = Object.keys(MAT);
  /* les types de pièces : épaisseur, profondeur (m), matière d'office, forme, écran (1 : arrête la chaleur et l'air), collision */
  const TYPES = {
    poutre: { nom: 'poutre', e: 0.12, prof: 0.12, mat: 'pin', l: 1.6, forme: 0 }, planche: { nom: 'planche', e: 0.035, prof: 0.2, mat: 'pin', l: 1.4, forme: 0 },
    rondin: { nom: 'rondin', e: 0.16, prof: 0.16, mat: 'chene', l: 1.4, forme: 1 }, panneau: { nom: 'panneau', e: 0.03, prof: 1.2, mat: 'contreplaque', l: 1.2, forme: 0, ecran: 1 },
    botte: { nom: 'botte de paille', e: 0.4, prof: 0.5, mat: 'paille', l: 0.8, forme: 2, ecran: 0.6 }, mur: { nom: 'mur', e: 0.2, prof: 1.2, mat: 'brique', l: 1.6, forme: 0, ecran: 1 },
    plaque: { nom: 'plaque', e: 0.05, prof: 1.2, mat: 'platre', l: 1.2, forme: 0, ecran: 1 }, toile: { nom: 'toile', e: 0.9, mince: 0.004, prof: 0.012, mat: 'tissu', l: 1.4, forme: 3, ecran: 0.25 },
    bidon: { nom: 'bidon', e: 0.42, prof: 0.42, mat: 'acier', l: 0.62, forme: 4, ecran: 1 }, bac: { nom: 'bac d’huile', e: 0.22, prof: 0.4, mat: 'acier', l: 0.6, forme: 5, ecran: 1 },
    arbre: { nom: 'arbre', e: 0.8, prof: 0.8, mat: 'feuillage', l: 2.4, forme: 6, ecran: 0.12 }, touffe: { nom: 'herbe', e: 0.18, prof: 0.4, mat: 'herbe', l: 0.5, forme: 6, ecran: 0 },
  };

  function hasard(g) { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function creer(m, reglages) {
    const P = racine.planck || (typeof require === 'function' ? require('./planck.min.js') : null);
    if (!P) throw new Error('feu-structures : planck.min.js manque');
    const V = P.Vec2, opt = Object.assign({ graine: 7, rythme: 0, vent: 0, humidite: 0, oxygene: 21, etincelles: 1, flamme: 0, usure: 1, contrejour: 0, contact: 1 }, reglages || {});
    let vue = m ? m.vue : { W: opt.W || 1333, H: opt.H || 800, sol: (opt.H || 800) * (opt.sol || 0.8), metre: (opt.H || 800) / (opt.metres || 5), scene: 'atelier' };
    const HM = opt.metres || Math.round(vue.H / vue.metre), D = HM / 52, X0 = -NX * D / 2;   // la grille : 2,4 hauteurs d'écran de large, la même sur tous les appareils
    const rythme = opt.rythme || Math.max(1, Math.pow(HM / 5, 0.72)), GR = HM / 5, ECHF = Math.pow(GR, 1.05);   // GR : grandeur de la scène (1 l'atelier, environ 7 le géant)
    if (!opt.flamme) opt.flamme = GR > 3 ? 0.72 : 1;
    let cadre = null, alea = hasard(opt.graine);
    const px = (x) => (cadre ? cadre.x : vue.W / 2) + x * ech(), py = (y) => (cadre ? cadre.y : vue.sol) - y * ech(), ech = () => (cadre ? cadre.metre : vue.metre), mx = (X) => (X - (cadre ? cadre.x : vue.W / 2)) / ech(), my = (Y) => ((cadre ? cadre.y : vue.sol) - Y) / ech();

    /* ───────── l'état ───────── */
    let monde, sol, pieces = [], joints = [], cordes = [], sources = [], uid = 0, actif = false, t = 0, reste = 0, tick = 0, exclu = new Set(), aCasser = [], forces = new Map(), etatMax = null, dernierFeu = 0, energie = 0, feuVu = false, finDite = false, vues = 1;
    const G = NX * NY, H = new Float32Array(G), H2 = new Float32Array(G), RA = new Float32Array(G), RA2 = new Float32Array(G), O2 = new Float32Array(G), O22 = new Float32Array(G), OUV = new Float32Array(G), ECR = new Float32Array(G), DEP = new Float32Array(G), rayons = new Float32Array(G * 8);
    const NB = 256, braise = new Float32Array(NB), cendre = new Float32Array(NB), db = (NX * D) / NB;
    const ecoute = {}, dire = (k, ...a) => { const l = ecoute[k]; if (l) for (const f of l.slice()) { try { f(...a); } catch (e) { console.warn('structures, ' + k + ' : ' + (e && e.message || e)); } } };
    const son = (n, a) => { if (m && m.sonner) m.sonner(n, a); };

    function neuf() {
      monde = new P.World({ gravity: V(0, -9.81), allowSleep: true });
      sol = monde.createBody({ type: 'static' }); sol.createFixture({ shape: new P.Box(HM * 4, 1, V(0, -1)), friction: 0.8 }); sol.piece = null;
      monde.on('post-solve', (c, imp) => {
        const wm = c.getWorldManifold(null); if (!wm) return; const n = wm.normal, a = c.getFixtureA().getBody().piece, b = c.getFixtureB().getBody().piece;
        for (let k = 0; k < imp.normalImpulses.length && k < wm.pointCount; k++) { const f = imp.normalImpulses[k] / HP; if (!f) continue; const q = wm.points[k]; if (a) charge(a, q.x, q.y, -n.x * f, -n.y * f, 0); if (b) charge(b, q.x, q.y, n.x * f, n.y * f, 0); }
        const I = Math.max(...imp.normalImpulses); if (I > 0) { const p = a || b, q = wm.points[0], w = p.corps.getMass(); if (I / w > 2.2 && t - (p.choc || -9) > 0.35) { p.choc = t; chocs.push([p, q.x, q.y, I / w, w]); } }
      });
      pieces = []; joints = []; cordes = []; sources = []; exclu = new Set(); aCasser = []; H.fill(0); RA.fill(0); O2.fill(1); OUV.fill(1); rayons.fill(1); ECR.fill(0); braise.fill(0); cendre.fill(0); t = reste = tick = 0; energie = 0; feuVu = finDite = false; alea = hasard(opt.graine); uid = 0;
    }
    const chocs = [];

    /* ───────── les pièces ───────── */
    // local : x le long de la pièce, origine au milieu d'origine ; s0 : abscisse du premier morceau restant ; n morceaux de longueur dl
    function creerPiece(o) {
      const T = TYPES[o.type] || TYPES.poutre, mat = MAT[o.mat] ? o.mat : T.mat, Mt = MAT[mat], L = o.l || T.l * GR, e = o.e || T.e * GR, prof = o.prof || T.prof * GR;
      const n = clamp(Math.round(L / Math.max(0.13 * GR, L / MAXSEG)), 2, MAXSEG);
      const p = { id: o.id || ++uid, type: o.type || 'poutre', mat, M: Mt, T, L, e, prof, n, dl: L / n, s0: -L / 2, x: o.x || 0, y: o.y || 0, a: o.angle || 0, fixe: !!o.fixe, plan: o.plan || 0, nom: o.nom, teinte: o.teinte || Mt.teinteP || null, bouts: 0, pli: 0, naissance: t, graine: alea(), force: o.force || 1, donnees: o.donnees || null, mince: o.mince || (o.face ? 0.03 * GR : T.mince ? T.mince * GR : 0) };
      uid = Math.max(uid, p.id);
      const f = (v) => new Float32Array(n).fill(v), h = (Mt.eau || 0) + (Mt.all ? (o.humidite == null ? opt.humidite : o.humidite) : 0);
      p.Ta = f(20); p.Tb = f(20); p.Tc = f(20); p.eau = f(h); p.film = f(0); p.bois = f(1); p.char = f(0); p.feu = f(0); p.couv = f(0); p.noir = f(0); p.res = f(1); p.mom = f(0); p.axe = f(0); p.Fn = f(0); p.Ft = f(0); p.C = f(0); p.sable = 0; p.cendre = f(0); p.ct = f(0);
      for (let i = 0; i < n; i++) p.res[i] = 0.86 + 0.28 * alea();
      p.eau0 = h;
      if (p.type === 'bidon' || p.type === 'bac') { p.liquide = o.liquide == null ? 1 : o.liquide; p.pression = 0; p.Tl = 20; p.feuL = 0; }
      corpsDe(p); pieces.push(p); vues = 1; return p;
    }
    const collision = (p) => p.type !== 'touffe' && p.type !== 'arbre';
    function corpsDe(p, pose) {
      p.corps = monde.createBody({ type: p.fixe || p.type === 'arbre' || p.type === 'touffe' ? 'static' : 'dynamic', position: pose ? pose.p : V(p.x, p.y), angle: pose ? pose.a : p.a, linearDamping: 0.05, angularDamping: 0.25 });
      p.corps.piece = p;
      const avant = p.corps.shouldCollide; p.corps.shouldCollide = function (o) { const q = o.piece; if (!collision(p) || (q && !collision(q))) return false; if (q && (exclu.has(p.id < q.id ? p.id * 65536 + q.id : q.id * 65536 + p.id))) return false; return avant.call(this, o); };
      volume(p);
    }
    function volume(p) {
      const c = p.corps; for (let f = c.getFixtureList(); f;) { const g = f.getNext(); c.destroyFixture(f); f = g; }
      let k = 0, mas = 0; for (let i = 0; i < p.n; i++) { const r = Math.min(1, p.bois[i] + 2.1 * p.char[i]); k += r; mas += (p.M.all ? r : 1) + 0.6 * p.film[i]; }
      k /= p.n; mas /= p.n; p.ep = p.M.all ? k : 1; const h = Math.max(0.12 * p.e, p.e * (p.mince ? 0.4 + 0.6 * p.ep : p.ep)) / 2, l = (p.n * p.dl) / 2;
      p.fix = c.createFixture({ shape: new P.Box(Math.max(l, 0.01 * GR), Math.max(h, 0.008 * GR), V(p.s0 + l, 0), 0), density: (p.M.rho * mas * p.e) / (2 * Math.max(h, 0.008 * GR)) * p.prof, friction: p.M.all ? 0.62 : 0.7, restitution: 0.05 });
      p.fix.piece = p;
    }
    const cle = (a, b) => (a.id < b.id ? a.id * 65536 + b.id : b.id * 65536 + a.id);
    // deux pièces qui se croisent au départ (contreventement, assemblage à mi-bois) ne se repoussent pas
    function coins(p) { const c = p.corps, l = p.n * p.dl, h = p.e / 2 * 0.86; return [[p.s0, -h], [p.s0 + l, -h], [p.s0 + l, h], [p.s0, h]].map(([x, y]) => c.getWorldPoint(V(x, y))); }
    function croise(A, B) { for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4], nx = b.y - a.y, ny = a.x - b.x; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of A) { const d = q.x * nx + q.y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const q of B) { const d = q.x * nx + q.y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; }
    function croisements() { const Q = pieces.map(coins), B = Q.map((q) => [Math.min(...q.map((c) => c.x)), Math.max(...q.map((c) => c.x)), Math.min(...q.map((c) => c.y)), Math.max(...q.map((c) => c.y))]); for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) { if (B[i][1] < B[j][0] || B[j][1] < B[i][0] || B[i][3] < B[j][2] || B[j][3] < B[i][2]) continue; if (croise(Q[i], Q[j])) exclu.add(cle(pieces[i], pieces[j])); } }

    /* ───────── les liens : clou (rigide), axe (tourne), corde (tire, brûle) ───────── */
    function lier(a, b, x, y, o) {
      o = o || {}; if (a && typeof a !== 'object') a = trouver(a); if (b && typeof b !== 'object') b = trouver(b);
      const j = { id: ++uid, a: a || null, b: b || null, x, y, type: o.type || 'clou', force: o.force || 1, x2: o.x2, y2: o.y2 };
      if (j.type === 'corde') return corde(j, o);
      const A = a ? a.corps : sol, B = b ? b.corps : sol; if (A === B) return null;
      j.sa = a ? a.corps.getLocalPoint(V(x, y)).x : 0; j.sb = b ? b.corps.getLocalPoint(V(x, y)).x : 0;
      j.j = monde.createJoint(j.type === 'axe' ? new P.RevoluteJoint({ collideConnected: false }, A, B, V(x, y)) : new P.WeldJoint({ collideConnected: false }, A, B, V(x, y)));
      joints.push(j); return j;
    }
    function rompre(j, pourquoi) { const i = joints.indexOf(j); if (i >= 0) joints.splice(i, 1); if (j.j) { const A = j.j.getBodyA(), B = j.j.getBodyB(); monde.destroyJoint(j.j); A.setAwake(true); B.setAwake(true); j.j = null; } if (pourquoi) dire('lien', j, pourquoi); }
    function corde(j, o) {
      const A = j.a ? j.a.corps : sol, B = j.b ? j.b.corps : sol, pa = V(j.x, j.y), pb = V(j.x2, j.y2); j.la = A.getLocalPoint(pa); j.lb = B.getLocalPoint(pb); j.sa = j.la.x; j.sb = j.lb.x;
      const L = Math.hypot(j.x - j.x2, j.y - j.y2); j.L = o.longueur || L * 1.01; j.n = clamp(Math.round(j.L / (0.12 * GR)), 4, 40); j.T = new Float32Array(j.n).fill(20); j.feu = new Float32Array(j.n); j.reste = new Float32Array(j.n).fill(1); j.eau = new Float32Array(j.n).fill(o.humidite || 0); j.lente = o.meche ? 1 : 0;
      if (A !== B) j.j = monde.createJoint(new P.RopeJoint({ collideConnected: true, maxLength: j.L, localAnchorA: j.la, localAnchorB: j.lb }, A, B));
      cordes.push(j); return j;
    }
    // les points d'une corde : droite quand elle tire, en chaînette (parabole) quand elle a du mou
    function points(j) {
      const a = (j.a ? j.a.corps : sol).getWorldPoint(j.la), b = (j.b ? j.b.corps : sol).getWorldPoint(j.lb), d = Math.hypot(a.x - b.x, a.y - b.y), fl = Math.sqrt(Math.max(0, (j.L * j.L - d * d) * 0.375)) * 0.5, r = [];
      for (let i = 0; i <= j.n; i++) { const u = i / j.n; r.push([a.x + (b.x - a.x) * u, Math.max(0.01, a.y + (b.y - a.y) * u - fl * 4 * u * (1 - u))]); } return r;
    }

    /* ───────── efforts : dans chaque pièce, le moment de flexion et l'effort dans l'axe, à partir des appuis, des liens et du poids ───────── */
    function charge(p, x, y, fx, fy, couple) {
      const c = p.corps, q = c.getLocalPoint(V(x, y)), f = c.getLocalVector(V(fx, fy)), i = clamp(((q.x - p.s0) / p.dl) | 0, 0, p.n - 1);
      p.Fn[i] += f.y; p.Ft[i] += f.x; p.C[i] += couple; p.charge = 1;
    }
    function efforts(pas) {
      const inv = 1 / HP;
      for (const j of joints) { if (!j.j) continue; const f = j.j.getReactionForce(inv), c = j.j.getReactionTorque(inv), q = j.j.getAnchorB(); j.f = Math.hypot(f.x, f.y); if (j.b) charge(j.b, q.x, q.y, f.x, f.y, c); if (j.a) charge(j.a, q.x, q.y, -f.x, -f.y, -c); }
      for (const j of cordes) { if (!j.j || !j.j.m_u) continue; const f = j.j.getReactionForce(inv); j.f = Math.hypot(f.x, f.y); if (!j.f) continue; const qa = j.j.getAnchorA(), qb = j.j.getAnchorB(); if (j.b) charge(j.b, qb.x, qb.y, f.x, f.y, 0); if (j.a) charge(j.a, qa.x, qa.y, -f.x, -f.y, 0); }
      for (const p of pieces) {
        if (p.fixe || !p.corps.isAwake() && !p.chauffe) { p.Fn.fill(0); p.Ft.fill(0); p.C.fill(0); continue; }
        // poids réparti, puis ce qui reste d'accélération d'ensemble (d'Alembert) : la somme est nulle, il ne reste que les efforts internes
        const w = p.corps.getMass() / p.n, g = p.corps.getLocalVector(V(0, -9.81)), n = p.n, dl = p.dl, mil = (n - 1) / 2; let F = 0, C = 0, N = 0;
        for (let i = 0; i < n; i++) { const fn = p.Fn[i] + w * g.y; F += fn; C += fn * (i - mil) * dl + p.C[i]; N += p.Ft[i] + w * g.x; }
        let I = 0; for (let i = 0; i < n; i++) I += (i - mil) * (i - mil); I *= dl * dl; const al = I > 0 ? C / I : 0, af = F / n, an = N / n; let Vt = 0, M = 0, Nx = 0; const k = 0.12;
        for (let i = 0; i < n; i++) { const fn = p.Fn[i] + w * g.y - af - al * (i - mil) * dl; M += Vt * dl; Vt += fn; const Mi = M + 0.25 * fn * dl; M += p.C[i] * 0; Nx += p.Ft[i] + w * g.x - an; p.mom[i] += (Mi - p.mom[i]) * k; p.axe[i] += (Nx - p.axe[i]) * k; }
        p.Fn.fill(0); p.Ft.fill(0); p.C.fill(0);
      }
    }
    // ce qu'un morceau peut encore porter (le bois sain seulement : le charbon protège, il ne porte pas)
    function tenue(p, i) {
      const Mt = p.M, h = p.e * (Mt.all ? Math.max(0, (p.bois[i] - 0.18) / 0.82) : p.bois[i]), T = 0.5 * p.Tc[i] + 0.25 * (p.Ta[i] + p.Tb[i]); let s = Mt.sig * 1e6 * p.res[i] * p.force * ECHF;
      if (Mt.mou) s *= 1 - 0.95 * pli3(Mt.mou[0], Mt.mou[1], T); else if (Mt.all) s *= 1 - 0.45 * pli3(90, 300, p.Tc[i]);
      if (Mt.fond) s *= 1 - 0.97 * pli3(Mt.fond * 0.6, Mt.fond * 1.3, T);
      return { M: (s * p.prof * h * h) / 6, N: s * 0.7 * p.prof * h };
    }
    function ruptures() {
      for (const p of pieces.slice()) {
        if (p.fixe || p.mort || p.type === 'bidon' || p.type === 'bac' || !collision(p)) continue;
        if (p.chauffe && !p.corps.isAwake()) p.corps.setAwake(true);   // une pièce endormie ne rend plus ses efforts
        let pire = 0, ou = -1; const lim = p.charniere == null ? -1 : p.charniere;
        for (let i = 0; i < p.n; i++) { if (i === lim) continue; const k = tenue(p, i), f = Math.abs(p.mom[i]), c = Math.max(0, -p.axe[i]), u = (f + c * p.e * 0.06) / (k.M + 1e-6) + Math.abs(p.axe[i]) / (k.N + 1e-6); if (u > pire) { pire = u; ou = i; } }
        p.usure = pire;
        // elle plie avant de céder : la flèche grandit avec la part de résistance déjà consommée
        const but = p.M.sig && p.n > 2 ? clamp(pli3(0.12, 1, pire), 0, 1) * p.n * p.dl * (p.M.mou || p.M.fond ? 0.16 : 0.07) : 0; const sens = p.corps.getWorldVector(V(0, 1)).y >= 0 ? 1 : -1;
        if (but > Math.abs(p.pli)) p.pli += (sens * but - p.pli) * 0.05;
        if (pire > 1 && p.n >= 3 && t - p.naissance > 0.25) { if (p.M.mou) plier(p, clamp(ou, 1, p.n - 1)); else casser(p, clamp(ou + (alea() < 0.5 ? 0 : 1), 1, p.n - 1), 'charge'); }
      }
    }
    const CHAMPS = ['Ta', 'Tb', 'Tc', 'eau', 'film', 'bois', 'char', 'feu', 'couv', 'noir', 'res', 'mom', 'axe', 'Fn', 'Ft', 'C', 'cendre', 'ct'];
    function scinder(p, i) {
      if (pieces.length >= MAXP) return null;
      const c = p.corps, pose = { p: c.getPosition().clone(), a: c.getAngle() }, w = c.getAngularVelocity(), R = [], liens = joints.filter((j) => j.a === p || j.b === p), cs = cordes.filter((j) => j.a === p || j.b === p);
      const vit = [0, 1].map((k) => c.getLinearVelocityFromLocalPoint(V(p.s0 + (k ? (i + p.n) / 2 : i / 2) * p.dl, 0)).clone());
      const defs = liens.map((j) => { const q = j.j.getAnchorA().clone(); return [j, q]; });
      for (const [j] of defs) { monde.destroyJoint(j.j); j.j = null; } for (const j of cs) if (j.j) { monde.destroyJoint(j.j); j.j = null; }
      monde.destroyBody(c);
      [[0, i], [i, p.n]].forEach(([a, b], k) => {
        const q = Object.assign({}, p, { id: ++uid, n: b - a, s0: p.s0 + a * p.dl, bouts: k ? 1 | (p.bouts & 2) : 2 | (p.bouts & 1), pli: 0, naissance: t, parent: p.id, charniere: null, racine: p.racine || p.id });
        for (const ch of CHAMPS) q[ch] = p[ch].slice(a, b);
        q.mom.fill(0); q.axe.fill(0); corpsDe(q, pose); q.corps.setAngularVelocity(w); q.corps.setLinearVelocity(vit[k]);
        for (const e of exclu) { const x = Math.floor(e / 65536), y = e % 65536; if (x === p.id) exclu.add(cle(q, { id: y })); else if (y === p.id) exclu.add(cle(q, { id: x })); }
        R.push(q); pieces.push(q);
      });
      exclu.add(cle(R[0], R[1])); pieces.splice(pieces.indexOf(p), 1); p.mort = 1;
      const cote = (s) => (s < p.s0 + i * p.dl ? R[0] : R[1]);
      for (const [j, q] of defs) { if (j.a === p) j.a = cote(j.sa); if (j.b === p) j.b = cote(j.sb); const A = j.a ? j.a.corps : sol, B = j.b ? j.b.corps : sol; j.j = monde.createJoint(j.type === 'axe' ? new P.RevoluteJoint({}, A, B, q) : new P.WeldJoint({}, A, B, q)); }
      for (const j of cs) { if (j.a === p) j.a = cote(j.sa); if (j.b === p) j.b = cote(j.sb); const A = j.a ? j.a.corps : sol, B = j.b ? j.b.corps : sol; if (j.reste.every((v) => v > 0) && A !== B) j.j = monde.createJoint(new P.RopeJoint({ collideConnected: true, maxLength: j.L, localAnchorA: j.la, localAnchorB: j.lb }, A, B)); }
      return R;
    }
    function casser(p, i, pourquoi) {
      const q = p.corps.getWorldPoint(V(p.s0 + i * p.dl, 0)).clone(), chaud = Math.max(p.feu[i - 1], p.feu[i], p.char[i] * 0.6), R = scinder(p, i); if (!R) return null;
      const j = 0.35 * (alea() - 0.5); R[0].corps.applyAngularImpulse(j * R[0].corps.getInertia() * 0.6, true); R[1].corps.applyAngularImpulse(-j * R[1].corps.getInertia() * 0.6, true);
      gerbe(q.x, q.y, 20 + 120 * chaud, 170, chaud, p.e); son('eclat'); dire('casse', { piece: p, morceaux: R, x: q.x, y: q.y, pourquoi, chaud }); return R;
    }
    // l'acier chaud ne casse pas : il plie, une charnière raide se forme à l'endroit le plus mou
    function plier(p, i) { const q = p.corps.getWorldPoint(V(p.s0 + i * p.dl, 0)).clone(), R = scinder(p, i); if (!R) return; const j = { id: ++uid, a: R[0], b: R[1], x: q.x, y: q.y, type: 'charniere', force: 99, sa: p.s0 + i * p.dl, sb: p.s0 + i * p.dl }; j.j = monde.createJoint(new P.RevoluteJoint({ enableMotor: true, motorSpeed: 0, maxMotorTorque: tenue(p, i).M * 0.55 + 1 }, R[0].corps, R[1].corps, q)); joints.push(j); R[0].charniere = i - 1; R[1].charniere = 0; R[0].bouts &= 1; R[1].bouts &= 2; R[0].pli = R[1].pli = 0; dire('plie', { piece: p, morceaux: R, x: q.x, y: q.y }); }
    function oter(p) { for (const j of joints.filter((q) => q.a === p || q.b === p)) rompre(j, 'brule'); for (const j of cordes) if (j.a === p || j.b === p) { if (j.j) { monde.destroyJoint(j.j); j.j = null; } const c = (j.a === p ? j.la : j.lb), w = p.corps.getWorldPoint(c).clone(); if (j.a === p) { j.a = null; j.la = V(w.x, 0.02); } if (j.b === p) { j.b = null; j.lb = V(w.x, 0.02); } } monde.destroyBody(p.corps); const i = pieces.indexOf(p); if (i >= 0) pieces.splice(i, 1); p.mort = 1; }

    /* ───────── la chaleur ───────── */
    const caseDe = (x, y) => { const i = ((x - X0) / D) | 0, j = (y / D) | 0; return i < 0 || i >= NX || j >= NY ? -1 : (j < 0 ? 0 : j) * NX + i; };
    function ecrans() {
      ECR.fill(0);
      for (const p of pieces) {
        const k = p.T.ecran == null ? (p.M.plein ? 1 : 0) : p.T.ecran; if (!k) continue;
        const c = p.corps, pas = D * 0.45, nl = Math.max(1, Math.ceil((p.n * p.dl) / pas)), ne = Math.max(1, Math.ceil(p.e / pas));
        for (let i = 0; i <= nl; i++) { const u = i / nl * p.n, s = clamp(u | 0, 0, p.n - 1), r = p.M.all ? p.bois[s] + 0.6 * p.char[s] : p.bois[s]; if (r < 0.25) continue; for (let j = 0; j < ne; j++) { const q = c.getWorldPoint(V(p.s0 + u * p.dl, ((j + 0.5) / ne - 0.5) * p.e)), g = caseDe(q.x, q.y); if (g >= 0) ECR[g] = Math.max(ECR[g], k); } }
      }
    }
    const DIRS = [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [2, 1], [-2, 1], [0, -1]];
    // l'ouverture : dans combien de directions voit-on dehors ? (une direction par pas de calcul)
    function ouverture(d) {
      const [dx, dy] = DIRS[d], k = d * G;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { let v = 1, x = i, y = j; for (let s = 0; s < 14; s++) { x += dx; y += dy; if (x < 0 || x >= NX || y >= NY) break; if (y < 0) { v *= 0.5; break; } v *= 1 - ECR[y * NX + x]; if (v < 0.05) break; } rayons[k + j * NX + i] = v; }
      if (d === 7) for (let g = 0; g < G; g++) { let s = 0; for (let q = 0; q < 8; q++) s += rayons[q * G + g]; OUV[g] = s / 8; }
    }
    function champs() {
      const v = clamp(opt.vent, -1, 1), g0 = v * 0.34, ox = clamp((opt.oxygene - 12) / 9, 0, 1.9);
      // le panache : chaque case pousse sa chaleur vers le haut ; ce qui est bouché s'étale à côté, puis redescend un peu
      H2.fill(0);
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const g = j * NX + i, h = (H[g] + DEP[g]) * 0.952; if (h < 1e-4) continue;
        const up = j + 1 < NY ? 1 - ECR[g + NX] : 1, lat = 0.1 + Math.abs(g0) * 0.5, gauche = i ? 1 - ECR[g - 1] : 0, droite = i < NX - 1 ? 1 - ECR[g + 1] : 0;
        let m0 = h * 0.8 * up, l = h * (lat * 0.5 + 0.42 * (1 - up)) * gauche * (1 - g0 * 1.6), r = h * (lat * 0.5 + 0.42 * (1 - up)) * droite * (1 + g0 * 1.6), rs = Math.max(0, h - m0 - l - r);
        if (j + 1 < NY) { const s = g + NX, a = i ? 0.11 - g0 * 0.35 : 0, b = i < NX - 1 ? 0.11 + g0 * 0.35 : 0, ka = Math.max(0, a), kb = Math.max(0, b); H2[s] += m0 * (1 - ka - kb); if (i) H2[s - 1] += m0 * ka; if (i < NX - 1) H2[s + 1] += m0 * kb; }
        if (i) H2[g - 1] += l; if (i < NX - 1) H2[g + 1] += r;
        if (up < 0.5 && j && ECR[g - NX] < 0.5) { H2[g - NX] += rs * 0.3; rs *= 0.7; }   // sous un plafond, la couche chaude descend
        H2[g] += rs * (1 - 0.25 * ECR[g]);
      }
      H.set(H2);
      // le rayonnement : une diffusion amortie, que les écrans arrêtent
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const g = j * NX + i; let s = 0; if (i) s += RA[g - 1]; if (i < NX - 1) s += RA[g + 1]; if (j) s += RA[g - NX]; else s += RA[g] * 0.6; if (j < NY - 1) s += RA[g + NX]; RA2[g] = (s * 0.2492 * (1 - 0.94 * ECR[g])) + DEP[g] * 0.085; }
        RA.set(RA2);
      }
      // l'air : mangé par le feu, rendu par les ouvertures
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
          const g = j * NX + i, c = O2[g], e = 1 - ECR[g]; let d = 0; d += i ? (O2[g - 1] - c) * (1 - ECR[g - 1]) : ox - c; d += i < NX - 1 ? (O2[g + 1] - c) * (1 - ECR[g + 1]) : ox - c; d += j ? (O2[g - NX] - c) * (1 - ECR[g - NX]) : 0; d += j < NY - 1 ? (O2[g + NX] - c) * (1 - ECR[g + NX]) : ox - c;
          const w = OUV[g]; O22[g] = clamp(c + 0.23 * d * e + (ox - c) * 0.1 * w * w - DEP[g] * 0.035, 0, 2);
        }
        O2.set(O22);
      }
    }
    const gaz = (g) => (g < 0 ? 0 : 1 - Math.exp(-H[g] * 0.62)), ray = (g) => (g < 0 ? 0 : 1 - Math.exp(-RA[g] * 0.75));
    const expo = (g) => (g < 0 ? 20 : 20 + 1010 * (1 - (1 - gaz(g)) * (1 - 0.8 * ray(g))));   // la température « vue » par une surface

    function bruler(dt) {
      const ac = dt * ACC * rythme, dr = dt * rythme; let nf = 0, P0 = 0; DEP.fill(0);
      for (let i = sources.length - 1; i >= 0; i--) { const s = sources[i]; s.t += dt; if (s.t > s.duree) { sources.splice(i, 1); continue; } const r = Math.max(1, Math.round(s.r / D)), c = caseDe(s.x, s.y); if (c < 0) continue; const ci = c % NX, cj = (c / NX) | 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = ci + a, y = cj + b; if (x < 0 || x >= NX || y < 0 || y >= NY || a * a + b * b > r * r) continue; DEP[y * NX + x] += s.p / (1 + 0.4 * (a * a + b * b)); } }
      // les braises au sol : elles chauffent ce qui les touche, s'usent, laissent de la cendre
      for (let b = 0; b < NB; b++) { const q = braise[b]; if (q < 0.004) { braise[b] = 0; continue; } const g = caseDe(X0 + (b + 0.5) * db, 0); if (g >= 0) DEP[g] += Math.min(1, q) * 0.24; const u = q * 0.0055 * dt * Math.pow(rythme, 0.25) * (0.4 + 0.6 * (g < 0 ? 1 : Math.min(1.3, O2[g]))); braise[b] = q - u; cendre[b] = Math.min(4, cendre[b] + u * 1.1); }
      // le contact : la flamme passe d'une pièce à celle qui la touche, comme elle court le long d'une seule (vite en montant, lentement à plat)
      const hc = 0.3 * GR, feux = new Map();
      if (opt.contact) for (const p of pieces) if (p.vif && p.M.all) { const c = p.corps; for (let i = 0; i < p.n; i++) if (p.feu[i] > 0.35) { const w = c.getWorldPoint(V(p.s0 + (i + 0.5) * p.dl, 0)), k = Math.floor(w.x / hc) * 4096 + Math.floor(w.y / hc); let l = feux.get(k); if (!l) feux.set(k, (l = [])); l.push({ p, i, x: w.x, y: w.y, f: p.feu[i] }); } }
      if (opt.contact) for (const j of cordes) if (j.vif) { const Q = points(j), bout = { e: 0.05 * GR, dl: j.L / j.n }; for (let i = 0; i < j.n; i++) if (j.feu[i] > 0.35 && j.reste[i] > 0) { const x = (Q[i][0] + Q[i + 1][0]) / 2, y = (Q[i][1] + Q[i + 1][1]) / 2, k = Math.floor(x / hc) * 4096 + Math.floor(y / hc); let l = feux.get(k); if (!l) feux.set(k, (l = [])); l.push({ p: null, c: bout, i: -9, x, y, f: 1 }); } }
      // (un mur, une plaque entre les deux arrêtent la flamme)
      const murs = feux.size ? pieces.filter((q) => q.M.plein) : [];
      const coupe = (p, x1, y1, x2, y2) => murs.some((q) => { if (q === p) return false; for (let u = 0.15; u < 0.9; u += 0.17) { const l = q.corps.getLocalPoint(V(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u)); if (Math.abs(l.y) <= q.e / 2 + 0.01 * GR && l.x >= q.s0 && l.x <= q.s0 + q.n * q.dl) return true; } return false; });
      const voisin = (p, i, x, y) => {
        let v = 0; const ix = Math.floor(x / hc), iy = Math.floor(y / hc);
        for (let a = opt.vent > 0.3 ? -3 : -1; a <= (opt.vent < -0.3 ? 3 : 1); a++) for (let b = -1; b <= 1; b++) { const l = feux.get((ix + a) * 4096 + iy + b); if (!l) continue; for (const q of l) { if (q.p === p && Math.abs(q.i - i) !== 1) continue; const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy); const o = q.p || q.c, vent = Math.max(0, opt.vent * dx) / (d + 1e-6); if (d > 0.3 * (p.e + o.e) + 0.5 * (p.dl + o.dl) + (0.06 + 0.6 * vent) * GR) continue; /* le vent porte la flamme un peu plus loin */ const mont = dy / (d + 1e-6), k = q.f * (mont > 0.35 ? 0.95 : mont < -0.35 ? 0.14 : 0.55); if (k > v && !coupe(p, x, y, q.x, q.y)) v = k; } }
        return v;
      };
      for (const p of pieces) {
        const Mt = p.M, c = p.corps, n = p.n, off = p.e * 0.5 * (p.type === 'arbre' ? 0.3 : 1) + D * 1.05; let vif = false, chaud = false; const e = p.mince || p.e, ca = Math.cos(c.getAngle()), sa = Math.sin(c.getAngle()), o = c.getPosition();
        for (let i = 0; i < n; i++) {
          const s = p.s0 + (i + 0.5) * p.dl, x = o.x + ca * s, y = o.y + sa * s, g0 = caseDe(x, y), ga = caseDe(x - sa * off, y + ca * off), gb = caseDe(x + sa * off, y - ca * off);
          let Xa = expo(ga), Xb = expo(gb); const Xo = g0 < 0 ? 20 : 0.86 * expo(g0); Xa = Math.max(Xa, Xo * (Mt.plein ? 0 : 1)); Xb = Math.max(Xb, Xo * (Mt.plein ? 0 : 1));
          if (Mt.isole) { Xa = 20 + (Xa - 20) * 0.9; }
          const cv = p.couv[i]; if (cv > 0) { Xa = 20 + (Xa - 20) * (1 - 0.85 * cv); Xb = 20 + (Xb - 20) * (1 - 0.85 * cv); p.couv[i] = Math.max(0, cv - dt * (p.sable ? 0.004 : 0.016 + 0.03 * pli3(150, 700, Math.max(Xa, Xb)))); }
          if (Mt.cond) { const h = Math.max(Xa, Xb), b = Math.min(Xa, Xb); Xa = Xb = 0.86 * h + 0.14 * b; }   // l'acier est chaud partout à la fois
          const f = p.feu[i], o2 = g0 < 0 ? 1 : Math.max(O2[g0], ga < 0 ? 0 : O2[ga] * 0.9, gb < 0 ? 0 : O2[gb] * 0.9);
          // la surface en feu se nourrit elle-même ; sous une croûte de charbon épaisse, de moins en moins (une grosse bûche seule s'éteint)
          if (f > 0.02 && Mt.all) { const cr = clamp((p.char[i] * e * 1000) / (26 * GR), 0, 1), soi = Mt.all + (240 - 440 * cr) * Math.min(1, o2) * f; Xa = Math.max(Xa, soi); Xb = Math.max(Xb, soi); }
          // … et à ce qu'elle touche, au bout d'un moment qui dépend de la matière
          if (feux.size && Mt.all && f < 0.2 && p.film[i] < 0.05 && p.eau[i] < 0.2 && cv < 0.4) { const k = voisin(p, i, x, y); p.ct[i] = Math.max(0, p.ct[i] + dr * (k ? k / Mt.tau ** 0.5 : -0.06)); if (p.ct[i] > 0.55) { Xa = Math.max(Xa, Mt.all + 150); Xb = Math.max(Xb, Mt.all + 150); } }
          const ch = Math.max(Xa, Xb), film = p.film[i];
          let kt = dt / (Mt.tau * (Mt.all ? clamp(Math.pow(e / (0.05 * GR), 0.35), 0.5, 1.7) : 1)); kt = 1 - Math.exp(-kt);
          let Ta = p.Ta[i], Tb = p.Tb[i], Tc = p.Tc[i];
          Ta += (Xa - Ta) * kt; Tb += (Xb - Tb) * kt;
          // l'eau : tant qu'il en reste, la surface ne passe pas 100 °C ; elle part en vapeur, d'autant plus vite que ça chauffe
          const w = p.eau[i] + film;
          if (w > 0.004) { const T1 = Math.max(Ta, Tb); if (T1 > 100) { const part = Math.min(w, dt * (Math.max(Xa, Xb) - 100) * (p.M.cede ? 0.00006 : 0.00009) * (0.12 / Math.max(0.03, Math.min(e / GR, 0.4))) ** 0.5); let r = part; const a = Math.min(film, r); p.film[i] -= a; r -= a; p.eau[i] -= r; p.vap = (p.vap || 0) + part; const lim = 100 + 60 * (1 - Math.min(1, w * 3)); Ta = Math.min(Ta, lim + (Ta - lim) * 0.3 * (w < 0.15 ? 1 : 0)); Tb = Math.min(Tb, lim + (Tb - lim) * 0.3 * (w < 0.15 ? 1 : 0)); } else if (film > 0) p.film[i] = Math.max(0, film - dt * 0.004); }
          const kc = 1 - Math.exp(-dt / (Mt.tau * 3 * Math.max(0.35, Math.min(2.5, e / (0.05 * GR))) * (Mt.cond ? 0.25 : 1) * (Mt.isole ? 12 : 1))); Tc += ((Ta + Tb) * 0.5 - Tc) * kc; if (Mt.plein && !Mt.cond) { Tb += (Tc - Tb) * kc * 0.4; Ta += (Tc - Ta) * kc * 0.4; }
          // la flamme court le long de la pièce : vite en montant, lentement à plat, à peine en descendant
          if (Mt.all && w < 0.05 && cv < 0.4) for (let k = i - 1; k <= i + 1; k += 2) if (k >= 0 && k < n && p.feu[k] > 0.35 && f < 0.2) { const mont = (i - k) * sa, v = dr * (mont > 0.35 ? 0.34 : mont < -0.35 ? 0.045 : 0.11) / Mt.tau ** 0.5 * (0.15 * GR / p.dl) * p.feu[k]; Tb += Math.max(0, Mt.all + 130 - Tb) * v; }
          p.Ta[i] = Ta; p.Tb[i] = Tb; p.Tc[i] = Tc;
          const Ts = Math.max(Ta, Tb); if (Ts > 60) chaud = true;
          p.noir[i] = Math.min(1, p.noir[i] + dr * 0.10 * pli3(150, 420, Ts));
          if (Mt.all) {
            const bo = p.bois[i], reste = bo + p.char[i];
            const but = bo + p.char[i] * 0.5 > 0.01 ? pli3(Mt.all - 25, Mt.all + 90, Ts) * pli3(0.12, 0.85, o2) * Math.min(1.35, 0.35 + 0.65 * o2) * (1 - cv) * (w > 0.3 ? 0 : 1 - w * 2.6) : 0;
            const nv = f + (but - f) * (1 - Math.exp(-dt * (but > f ? 1.5 / Mt.tau ** 0.5 : 2.2))); if (f < 0.12 && nv >= 0.12 && !p.pris) { p.pris = 1; dire('allume', p, x, y); }
            p.feu[i] = nv < 0.003 ? 0 : nv;
            if (nv > 0.01) {
              vif = true; nf++; feuVu = true; dernierFeu = t;
              const fin = 1 / (1 + (p.char[i] * e * 1000) / (60 * GR)), dm = Math.min(bo, ((2 * Mt.beta * GR) / (e * 1000)) * (ac / 60) * nv * fin / Math.pow(GR, 1)) * opt.usure * (p.type === 'botte' ? 0.3 : 1);
              p.bois[i] = bo - dm; p.char[i] += dm * Mt.char;
              const I = dm / dt * Mt.rho * e * Mt.pc / rythme; p.debit = p.debit || new Float32Array(MAXSEG); p.debit[i] = I;   // MW par m² de longueur et de profondeur
              // le charbon finit en braise, puis en cendre
              const dc = Math.min(p.char[i], opt.usure * dr * 0.03 * p.char[i] * (0.25 + 0.75 * o2) * (bo < 0.12 ? 2.4 : 0.5) * pli3(380, 700, Ts + 200 * nv) * Math.min(3, 0.08 * GR / e + 0.4)); p.char[i] -= dc; p.cendre[i] = Math.min(1, p.cendre[i] + dc * 4); if (alea() < dt * 0.5 * nv) poserBraise(x, dc * e * p.dl * 9 / (GR * GR) + 0.004);
              const dep = (Math.pow(I / 10, 0.7) * 0.46 + 0.14 * p.char[i] + (bo < 0.1 ? 0.1 : 0)) * (p.dl / D) * Math.min(1.3, Math.sqrt(p.prof / (0.12 * GR)));
              if (g0 >= 0) { P0 += dep; if (p.type === 'arbre') { DEP[g0] += dep * 0.4; if (ga >= 0) DEP[ga] += dep * 0.3; if (gb >= 0) DEP[gb] += dep * 0.3; } else if (ECR[g0] > 0.5) { const k = Xa > Xb ? 0.75 : 0.25; if (ga >= 0) DEP[ga] += dep * k; if (gb >= 0) DEP[gb] += dep * (1 - k); } else DEP[g0] += dep; }
            } else if (p.debit) p.debit[i] = 0;
            if (Mt.fond && Ts > Mt.fond) { p.pli += (p.corps.getWorldVector(V(0, 1)).y >= 0 ? 1 : -1) * dt * 0.02 * GR; const lm = p.n * p.dl * 0.13; p.pli = clamp(p.pli, -lm, lm); if (nv > 0.2 && alea() < dt * 1.6) goutte(x, y); }
          } else if (Mt.cede && p.eau[i] <= 0.01 && Ts > Mt.cede) { p.bois[i] = Math.max(0, p.bois[i] - dt * 0.03 * pli3(Mt.cede, Mt.cede + 250, Ts)); }
        }
        if (Mt.cond) { const k = Math.min(0.45, dt * Mt.cond * (0.06 * GR / p.dl) ** 2 * 6); for (let i = 1; i < n; i++) { const d = (p.Tc[i - 1] - p.Tc[i]) * k; p.Tc[i - 1] -= d; p.Tc[i] += d; } for (let i = 0; i < n; i++) { p.Ta[i] += (p.Tc[i] - p.Ta[i]) * 0.1; p.Tb[i] += (p.Tc[i] - p.Tb[i]) * 0.1; } }
        if (p.type === 'arbre' || p.type === 'touffe') { for (let i = 1; i < n; i++) { const a = p.feu[i - 1], b = p.feu[i]; if (a > 0.3) p.Tb[i] += (520 - p.Tb[i]) * dt * 1.6 * (p.eau[i] < 0.2 ? 1 : 0.15); if (b > 0.3) p.Tb[i - 1] += (480 - p.Tb[i - 1]) * dt * 0.7 * (p.eau[i - 1] < 0.2 ? 1 : 0.15); } }
        if (p.liquide != null) liquides(p, dt);
        if (p.pris && !vif && p.pris < 2) { p.pris = 2; dire('eteint', p); } else if (vif && p.pris === 2) p.pris = 1;
        p.vif = vif; p.chauffe = chaud;
      }
      puissance += (P0 - puissance) * 0.1; energie += P0 * dt; enFeu = nf;
    }
    let puissance = 0, enFeu = 0;
    function poserBraise(x, q) { const b = ((x - X0) / db) | 0; if (b < 0 || b >= NB) return; for (let k = -1; k <= 1; k++) if (b + k >= 0 && b + k < NB) braise[b + k] = Math.min(2.2, braise[b + k] + q * (k ? 0.25 : 0.5)); }
    const gouttes = [];
    function goutte(x, y) { if (gouttes.length < 24) gouttes.push({ x, y, v: 0 }); }

    /* bidon fermé : le liquide bout, la pression monte, il éclate ; bac d'huile : il s'enflamme à 340 °C, et l'eau dessus fait une boule de feu */
    function liquides(p, dt) {
      let T = 0; for (let i = 0; i < p.n; i++) T += (p.Ta[i] + p.Tb[i] + p.Tc[i]) / 3 / p.n; p.Tl += (T - p.Tl) * (1 - Math.exp(-dt / (4 / rythme ** 0.5)));
      const q = p.corps.getWorldPoint(V(p.s0 + p.n * p.dl / 2, 0));
      if (p.type === 'bac') {
        const g = caseDe(q.x, q.y + p.e * 0.5 + D), cv = p.couv[0], but = p.liquide > 0.02 && (p.Tl > 340 || (p.feuL > 0.1 && cv < 0.5) || expo(g) > 520) && cv < 0.6 ? Math.min(1.2, g < 0 ? 1 : O2[g]) : 0;
        p.feuL += (but - p.feuL) * (1 - Math.exp(-dt * (but > p.feuL ? 1.2 : 4))); if (p.feuL > 0.05) { p.liquide -= dt * 0.012 * p.feuL; feuVu = true; dernierFeu = t; p.Tl = Math.max(p.Tl, 330); if (g >= 0) DEP[g] += 1.5 * p.feuL; p.vif = true; }
      } else if (p.liquide > 0) {
        p.pression = pli3(80, 200, p.Tl); if (p.pression > 0.4 && !p.siffle) { p.siffle = 1; dire('siffle', p, q.x, q.y); }
        if (p.pression >= 1) { p.liquide = 0; explosion(q.x, q.y, 1.4); dire('explosion', { x: q.x, y: q.y, piece: p }); oter(p); }
      }
    }
    function explosion(x, y, f) {
      const R = 1.5 * GR * Math.sqrt(f);
      sources.push({ x, y: y + 0.1 * GR, r: 0.45 * GR, p: 1.8 * f, duree: 0.7, t: 0 });
      for (const p of pieces) { const c = p.corps; if (!c.isDynamic()) continue; const w = c.getWorldCenter(), dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy); if (d > R * 1.4) continue; const k = f * 9 * Math.sqrt(GR) * (1 - d / (R * 1.4)) ** 1.5, mm = Math.min(c.getMass(), 90 * GR ** 3); c.applyLinearImpulse(V((dx / (d + 0.05)) * k * mm, (dy / (d + 0.05) * 0.8 + 0.5) * k * mm), c.getWorldPoint(V((alea() - 0.5) * p.dl * p.n * 0.4, 0)), true); }
      for (const j of joints.slice()) { const w = j.j ? j.j.getAnchorA() : null; if (w && Math.hypot(w.x - x, w.y - y) < R * 0.75 && j.type !== 'charniere') rompre(j, 'souffle'); }
      if (m) { const X = px(x), Y = py(y), M = ech() * GR; m.bouffee({ x: X, y: Y, r: 0.55 * M * Math.sqrt(f), gaz: 6, chaleur: 1.4, gonfle: 26, duree: 0.17, suie: 3, fumee: 4 }); m.bouffee({ x: X, y: Y, r: 0.3 * M, gaz: 3, chaleur: 1.1, suie: 3, fumee: 8, duree: 0.9, dy: -0.6 * M }); m.eclair(X, Y, 1.3 * M * Math.sqrt(f), 2, [1, 0.78, 0.48], 0.8); m.eclats(X, Y, 260, 460, 0, -0.3, 1); son('petard'); }
    }

    /* ───────── usure : morceaux disparus, pièces raccourcies, liens brûlés ───────── */
    function user() {
      for (const p of pieces.slice()) {
        if (!p.M.all && !p.M.cede) continue; if (p.mort) continue; let i0 = 0, i1 = p.n; const vide = (i) => p.bois[i] + (p.M.all ? p.char[i] : 0) < (p.M.all ? 0.2 : 0.12);
        while (i0 < i1 && vide(i0)) i0++; while (i1 > i0 && vide(i1 - 1)) i1--;
        if (i1 - i0 < 1 || (p.M.all && i1 - i0 === 1 && p.bois[i0] < 0.35 && p.n > 1) ) { emietter(p, 0, p.n); oter(p); dire('cendres', p); continue; }
        let trou = -1; for (let i = i0 + 1; i < i1 - 1; i++) if (vide(i)) { trou = i; break; }
        if (trou > 0 && collision(p) && !p.fixe) { emietter(p, trou, trou + 1); casser(p, trou, 'brule'); continue; }
        if (i0 || i1 < p.n) {
          if (i0) emietter(p, 0, i0); if (i1 < p.n) emietter(p, i1, p.n);
          for (const ch of CHAMPS) p[ch] = p[ch].slice(i0, i1); p.s0 += i0 * p.dl; p.n = i1 - i0; if (i0) p.bouts |= 1; if (i1 !== i0 + p.n || i1) p.bouts |= i1 < p.n + i0 ? 2 : 0; volume(p); p.corps.setAwake(true);
        }
        let k = 0; for (let i = 0; i < p.n; i++) k += Math.min(1, p.bois[i] + 2.1 * p.char[i]); if (p.M.all && p.ep - k / p.n > 0.16) { volume(p); p.corps.setAwake(true); }
      }
      for (const j of joints.slice()) {
        if (!j.j) continue; const u = (p, s) => { if (!p) return 1; const i = Math.floor((s - p.s0) / p.dl); if (i < 0 || i >= p.n) return i === -1 || i === p.n ? 0.2 : 0; return p.M.all ? p.bois[i] : p.bois[i] * (p.M.mou ? 1 - 0.8 * pli3(500, 850, p.Tc[i]) : 1); };
        const k = Math.min(u(j.a, j.sa), u(j.b, j.sb)); j.tenue = k; if (j.type === 'charniere') continue;
        const lim = j.force * 9000 * GR ** 2.6 * k * k; j.fm = (j.fm || 0) * 0.7 + (j.f || 0) * 0.3;   // un assemblage tient d'abord par le bois qui l'entoure
        if (k < 0.36 || j.fm > lim) { const q = j.j.getAnchorA().clone(); gerbe(q.x, q.y, 14, 120, k < 0.6 ? 0.6 : 0, 0.05 * GR); rompre(j, k < 0.36 ? 'brule' : 'force'); }
      }
    }
    function emietter(p, a, b) { for (let i = a; i < b; i++) { const q = p.corps.getWorldPoint(V(p.s0 + (i + 0.5) * p.dl, 0)), k = (p.e * p.dl) / (GR * GR); if (p.M.all) { poserBraise(q.x, 0.16 + 20 * k * (0.3 + p.char[i])); cendre[clamp(((q.x - X0) / db) | 0, 0, NB - 1)] += 0.8 * k; gerbe(q.x, q.y, 10, 90, 0.7, p.e * 0.5); } } }

    function brulerCordes(dt) {
      for (const j of cordes) {
        const Q = points(j); let coupe = -1, vif = false; const bT = j.T.slice();
        for (let i = 0; i < j.n; i++) {
          const x = (Q[i][0] + Q[i + 1][0]) / 2, y = (Q[i][1] + Q[i + 1][1]) / 2; let X = expo(caseDe(x, y)), tau = 0.5, T = j.T[i];
          // le feu court le long de la corde : vite dans la corde vive, à pas comptés dans la mèche lente
          for (const k of [i - 1, i + 1]) if (k >= 0 && k < j.n && j.feu[k] > 0.4 && j.reste[k] > 0 && X < 420) { X = 420; tau = (j.lente ? 3 : 0.7) / (k < i && Q[i][1] > Q[k][1] + 0.02 ? 1.6 : 1) / Math.sqrt(rythme); }
          T += (X - T) * (1 - Math.exp(-dt / tau));
          if (j.eau[i] > 0) { if (T > 100) { j.eau[i] -= dt * (T - 100) * 0.002; T = 100; } }
          const f = j.reste[i] > 0 && T > 230 && j.eau[i] <= 0 ? 1 : 0; j.feu[i] += (f - j.feu[i]) * (1 - Math.exp(-dt * 3)); if (j.feu[i] > 0.05 && j.reste[i] > 0) { vif = true; feuVu = true; dernierFeu = t; T = Math.max(T, 330); j.reste[i] -= dt * (j.lente ? 0.2 : 0.42) * j.feu[i] * Math.sqrt(rythme); const g = caseDe(x, y); if (g >= 0) DEP[g] += 0.1 * j.feu[i]; }
          bT[i] = T; if (j.reste[i] <= 0) { j.reste[i] = 0; if (j.j) coupe = i; }
        }
        j.T = bT; j.vif = vif;
        if (coupe >= 0) { const q = Q[coupe]; const A = j.j.getBodyA(), B = j.j.getBodyB(); monde.destroyJoint(j.j); j.j = null; A.setAwake(true); B.setAwake(true); gerbe(q[0], q[1], 12, 90, 0.7, 0.03 * GR); son('eclat'); dire('corde', j, q[0], q[1]); }
      }
      for (let i = cordes.length - 1; i >= 0; i--) if (!cordes[i].j && !cordes[i].libre) { const j = cordes[i]; j.fin = (j.fin || 0) + dt; if (j.fin > 6 && !j.vif) cordes.splice(i, 1); }
    }

    /* ───────── éteindre ───────── */
    function eau(x, y, r, litres) {
      let bu = 0, sif = 0; const l = litres == null ? 1 : litres;
      for (const p of pieces) {
        for (let i = 0; i < p.n; i++) {
          const q = p.corps.getWorldPoint(V(p.s0 + (i + 0.5) * p.dl, 0)), dx = Math.abs(q.x - x), dy = q.y - y; const large = r + p.e * 0.4; let k = Math.hypot(dx, dy) < large ? 1 - Math.hypot(dx, dy) / large * 0.6 : dy < 0 && dx < r * 0.8 && dy > -r * 5 ? 0.22 * (1 + dy / (r * 5)) : 0; if (k <= 0) continue;   // ce qui n'est pas bu ruisselle sur ce qui est dessous
          if (p.type === 'bac' && p.feuL > 0.3 && p.liquide > 0.05) { bouleHuile(p); return { bouleDeFeu: true }; }
          k *= l * 1.05 / (GR * GR); const T = Math.max(p.Ta[i], p.Tb[i]); sif = Math.max(sif, (T - 100) / 700 * k); p.film[i] = Math.min(1, p.film[i] + k); if (T > 100) { const c = Math.min(1, k * 2.6); p.Ta[i] += (95 - p.Ta[i]) * c; p.Tb[i] += (95 - p.Tb[i]) * c; p.Tc[i] += (95 - p.Tc[i]) * c * 0.35; if (p.type !== 'bidon') p.film[i] = Math.max(0, p.film[i] - c * (T - 100) * 0.0006); if (p.M.cede && T > 500) p.res[i] *= 0.6; }
          p.feu[i] *= Math.max(0, 1 - k * 2.4); if (p.liquide != null) p.Tl += (60 - p.Tl) * Math.min(1, k * 0.3); bu += k;
        }
      }
      for (const j of cordes) points(j).forEach((q, i) => { if (i < j.n && Math.hypot(q[0] - x, q[1] - y) < r) { j.eau[i] = Math.min(0.5, j.eau[i] + 0.2 * l); j.T[i] = Math.min(j.T[i], 90); j.feu[i] = 0; } });
      const rc = Math.ceil(r / D), c = caseDe(x, Math.max(0, y)); if (c >= 0) for (let b = -rc; b <= rc; b++) for (let a = -rc; a <= rc; a++) { const X = c % NX + a, Y = ((c / NX) | 0) + b; if (X < 0 || Y < 0 || X >= NX || Y >= NY || a * a + b * b > rc * rc) continue; const g = Y * NX + X, f = Math.exp(-1.6 * l / (GR * GR)); H[g] *= f; RA[g] *= f; }
      if (y < r * 5) for (let b = 0; b < NB; b++) { const X = X0 + (b + 0.5) * db; if (Math.abs(X - x) < r) { sif = Math.max(sif, braise[b] * 0.3); braise[b] *= Math.exp(-0.8 * l * (y < r ? 1 : 0.35) / (GR * GR)); } }
      if (m) { const X = px(x), Y = py(y), M = ech(); m.bouffee({ x: X, y: Y, r: r * M, froid: 10, vapeur: 0.4 + 2.2 * clamp(sif, 0, 1), duree: 0.28, vy: -0.8 * M * GR, prise: 0.15 }); if (sif > 0.08) { m.bouffee({ x: X, y: Y - r * M * 0.4, r: r * M * 0.8, fumee: 5 * clamp(sif, 0.1, 1), teinte: [0.82, 0.83, 0.85], duree: 0.6, vy: -0.7 * M * GR, prise: 0.2 }); son('eau'); } }
      return { bu, vapeur: sif };
    }
    function bouleHuile(p) { const q = p.corps.getWorldPoint(V(p.s0 + p.n * p.dl / 2, p.e / 2)); p.liquide -= 0.3; sources.push({ x: q.x, y: q.y + 0.5 * GR, r: 0.6 * GR, p: 2, duree: 1.3, t: 0 }); if (m) { const X = px(q.x), Y = py(q.y), M = ech() * GR; m.bouffee({ x: X, y: Y - 0.3 * M, r: 0.4 * M, gaz: 6, chaleur: 1.3, suie: 2, gonfle: 14, duree: 0.35, vy: -3.2 * M, prise: 1 }); m.bouffee({ x: X, y: Y - 0.5 * M, r: 0.35 * M, gaz: 5, chaleur: 1.1, suie: 2, fumee: 3, duree: 0.9, vy: -2.4 * M, prise: 0.8 }); m.eclair(X, Y - 0.8 * M, 1.4 * M, 1.6, [1, 0.72, 0.4], 0.9); son('essence'); } dire('boule', p, q.x, q.y); }
    function couvrir(x, y, r, q, sable) {
      for (const p of pieces) for (let i = 0; i < p.n; i++) { const w = p.corps.getWorldPoint(V(p.s0 + (i + 0.5) * p.dl, 0)), d = Math.hypot(w.x - x, w.y - y); if (d > r + p.e * 0.4) continue; const k = q * (1 - 0.6 * d / (r + p.e * 0.4)); p.couv[i] = Math.min(1, p.couv[i] + k); if (sable) p.sable = 1; else { p.sable = 0; p.film[i] = Math.min(0.5, p.film[i] + k * 0.12); } p.Ta[i] += (90 - p.Ta[i]) * k * 0.4; p.Tb[i] += (90 - p.Tb[i]) * k * 0.4; }
      if (y < r * 1.5) for (let b = 0; b < NB; b++) if (Math.abs(X0 + (b + 0.5) * db - x) < r) braise[b] *= 1 - 0.8 * Math.min(1, q);
      if (m) m.bouffee({ x: px(x), y: py(y), r: r * ech(), froid: 9 * q, vapeur: sable ? 0 : 0.5, fumee: sable ? 1.2 : 0, teinte: [0.5, 0.42, 0.3], duree: 0.3 });
    }

    /* ───────── le pas ───────── */
    function gerbe(x, y, n, v, chaud, r) { if (!m || !opt.etincelles) return; if (chaud > 0.15) { m.eclats(px(x), py(y), n * opt.etincelles, v, 0, -0.6, 0.9, null, 1.2); m.bouffee({ x: px(x), y: py(y), r: Math.max(r, 0.1 * GR) * ech() * 1.6, gaz: 1.4 * chaud, chaleur: 0.8, duree: 0.35, fumee: 1 }); } }
    function pasPhysique() {
      monde.step(HP, 8, 4); efforts();
      if (chocs.length) { for (const [p, x, y, v, w] of chocs) { if (p.mort) continue; const f = Math.max(...p.feu), c = Math.max(...p.char); if (f > 0.1 || c > 0.1) gerbe(x, y, clamp(v * 9 * Math.cbrt(w / GR ** 3), 8, 160), 120 + v * 22, Math.max(f, c * 0.5), p.e); if (y < 0.12 * GR && c > 0.05) poserBraise(x, 0.12 * c * v * 0.3); if (v > 3) dire('choc', { piece: p, x, y, v, masse: w }); } chocs.length = 0; }
      for (let i = gouttes.length - 1; i >= 0; i--) { const g = gouttes[i]; g.v += 9.81 * HP; g.y -= g.v * HP; if (g.y < 0.02) { gouttes.splice(i, 1); poserBraise(g.x, 0.12); continue; } }
    }
    function pas(dt) {
      if (!actif) return; reste += dt; let k = 0;
      while (reste >= HP - 1e-9 && k++ < 24) {
        reste -= HP; t += HP; tick++; pasPhysique();
        if (tick % 2 === 0) { if (tick % 4 === 0) ecrans(); ouverture((tick >> 1) & 7); bruler(HT); brulerCordes(HT); champs(); if (tick % 6 === 0) { ruptures(); user(); } if (tick % 60 === 0) constater(); }
      }
      if (k >= 24) reste = 0;
    }
    function constater() { if (feuVu && !finDite && t - dernierFeu > 3 && !sources.length) { let b = 0; for (let i = 0; i < NB; i++) b += braise[i]; if (b < 6 * 1) { finDite = true; dire('fini', etat()); } } }
    function etat() {
      let w = 0, w0 = 0, T = 0, haut = 0, fl = 0; for (const p of pieces) { for (let i = 0; i < p.n; i++) { if (p.M.all) w += p.bois[i] * p.e * p.dl * p.prof * p.M.rho; T = Math.max(T, p.Ta[i], p.Tb[i]); const q = p.corps.getWorldPoint(V(p.s0 + (i + 0.5) * p.dl, 0)); haut = Math.max(haut, q.y); } }
      for (let j = NY - 1; j >= 0 && !fl; j--) for (let i = 0; i < NX; i++) if (gaz(j * NX + i) > 0.42) { fl = (j + 1) * D; break; }
      return { t, pieces: pieces.length, enFeu, puissance, energie, bois: w, bois0: masse0, brule: masse0 ? 1 - w / masse0 : 0, Tmax: Math.round(T), hauteur: haut, flamme: fl, actif, fini: finDite, braises: braise.reduce((a, b) => a + b, 0) };
    }
    let masse0 = 0;
    function demarrer() { if (!actif) { croisements(); actif = true; masse0 = 0; for (const p of pieces) if (p.M.all) masse0 += p.e * p.L * p.prof * p.M.rho; } }

    /* ───────── sauver, relire ───────── */
    const r3 = (v) => Math.round(v * 1000) / 1000;
    function sauver() {
      const ids = new Map(); pieces.forEach((p, i) => ids.set(p, i));
      const O = { v: 1, h: HM, p: pieces.map((p) => { const o = [p.type, p.mat, r3(p.corps.getPosition().x), r3(p.corps.getPosition().y), r3(p.L), r3(p.e), r3(p.corps.getAngle())], s = {}; if (p.fixe) s.f = 1; if (p.plan) s.z = p.plan; if (Math.abs(p.prof - p.T.prof * GR) > 1e-4) s.p = r3(p.prof); const h = r3(p.eau0 - (p.M.eau || 0)); if (h) s.h = h; if (p.nom) s.n = p.nom; if (p.force !== 1) s.r = p.force; if (p.liquide != null && p.liquide !== 1) s.q = r3(p.liquide); if (p.teinte && p.teinte !== p.M.teinteP) s.c = p.teinte; if (p.donnees) s.d = p.donnees; if (Object.keys(s).length) o.push(s); return o; }), l: joints.map((j) => { const q = j.j.getAnchorA(), o = [j.a ? ids.get(j.a) : -1, j.b ? ids.get(j.b) : -1, r3(q.x), r3(q.y), j.type === 'axe' ? 1 : 0]; if (j.force !== 1) o.push(j.force); return o; }) };
      if (cordes.length) O.c = cordes.map((j) => { const Q = points(j), a = Q[0], b = Q[Q.length - 1]; return [j.a ? ids.get(j.a) : -1, j.b ? ids.get(j.b) : -1, r3(a[0]), r3(a[1]), r3(b[0]), r3(b[1]), r3(j.L), j.lente, r3(j.eau[0])]; }); return O;
    }
    function charger(O, dx, dy) {
      const T = typeof O === 'string' ? JSON.parse(O) : O; const k = T.h ? HM / T.h : 1; dx = dx || 0; dy = dy || 0; const base = [];
      for (const [type, mat, x, y, l, e, a, s] of T.p) { const o = s || {}; base.push(creerPiece({ type, mat, x: x * k + dx, y: y * k + dy, l: l * k, e: e * k, angle: a, fixe: !!o.f, plan: o.z, prof: o.p && o.p * k, humidite: o.h, nom: o.n, force: o.r, liquide: o.q, teinte: o.c, donnees: o.d })); }
      for (const [a, b, x, y, ty, f] of T.l || []) lier(base[a], base[b], x * k + dx, y * k + dy, { type: ty ? 'axe' : 'clou', force: f }); for (const c of T.c || []) lier(base[c[0]], base[c[1]], c[2] * k + dx, c[3] * k + dy, { type: 'corde', x2: c[4] * k + dx, y2: c[5] * k + dy, longueur: c[6] * k, meche: c[7], humidite: c[8] }); return base;
    }
    const trouver = (id) => pieces.find((p) => p.id === id || p.nom === id) || null;
    neuf();

    const S = {
      piece: creerPiece, lier, trouver, demarrer, sauver, charger, etat, eau, explosion,
      oter: (p) => { p = typeof p === 'object' ? p : trouver(p); if (p && !p.mort) { oter(p); vues = 1; } }, delier: (j) => { if (j.type === 'corde') { if (j.j) monde.destroyJoint(j.j); const i = cordes.indexOf(j); if (i >= 0) cordes.splice(i, 1); } else rompre(j, null); },
      vider() { neuf(); actif = false; vues = 1; },
      placer(p, x, y, a) { p.corps.setTransform(V(x, y), a == null ? p.corps.getAngle() : a); p.x = x; p.y = y; p.corps.setAwake(true); vues = 1; },
      fixer(p, v) { p.fixe = v !== false; p.corps.setType(p.fixe ? 'static' : 'dynamic'); p.corps.setAwake(true); },
      arreter() { actif = false; }, get actif() { return actif; }, get temps() { return t; }, get pieces() { return pieces; }, get joints() { return joints; }, get cordes() { return cordes; }, get monde() { return monde; }, get grandeur() { return GR; },
      allumer(x, y, r, o) { demarrer(); o = o || {}; const s = { x, y, r: r || 0.12 * GR, p: (o.puissance || 1) * 0.9, duree: o.duree || 4, t: 0 }; sources.push(s); return s; }, sources: () => sources,
      mousse: (x, y, r, q) => couvrir(x, y, r, q == null ? 0.5 : q, false), sable: (x, y, r, q) => couvrir(x, y, r, q == null ? 0.7 : q, true), etouffer: (x, y, r, q) => couvrir(x, y, r, q == null ? 1 : q, true),
      casser: (p, i) => casser(p, clamp(i == null ? p.n >> 1 : i, 1, p.n - 1), 'main'),
      regler(o) { for (const k of ['vent', 'humidite', 'oxygene', 'etincelles', 'graine', 'flamme', 'usure', 'contrejour']) if (o[k] != null) opt[k] = o[k]; if (o.vue) S.thermique(o.vue === 'thermique'); },
      reglages: () => Object.assign({}, opt, { rythme }), cadrer(c) { cadre = c || null; vues = 1; },
      calculer(s, jusqua) { demarrer(); for (let k = 0; k < Math.round(s / HP); k++) { pas(HP + 1e-9); if (jusqua && k % 6 === 0 && jusqua(S)) break; } return etat(); },
      lirePiece(p) { p = typeof p === 'object' ? p : trouver(p); if (!p || p.mort) return null; let T = 0, b = 0, f = 0, w = 0; for (let i = 0; i < p.n; i++) { T = Math.max(T, p.Ta[i], p.Tb[i]); b += p.bois[i]; f = Math.max(f, p.feu[i]); w = Math.max(w, p.eau[i] + p.film[i]); } const q = p.corps.getWorldPoint(V(p.s0 + p.n * p.dl / 2, 0)); return { id: p.id, x: q.x, y: q.y, angle: p.corps.getAngle(), T: Math.round(T), bois: b / p.n * (p.n * p.dl / p.L), feu: f, eau: w, usure: p.usure || 0, longueur: p.n * p.dl }; },
      chaleurEn: (x, y) => Math.round(expo(caseDe(x, y))), airEn: (x, y) => { const g = caseDe(x, y); return g < 0 ? 1 : O2[g]; }, braiseEn: (x) => braise[clamp(((x - X0) / db) | 0, 0, NB - 1)], poserBraise,
      toucher(x, y, marge) { let b = null, bd = 1e9; for (const p of pieces) { const q = p.corps.getLocalPoint(V(x, y)), l = p.n * p.dl / 2, d = Math.hypot(Math.max(0, Math.abs(q.x - p.s0 - l) - l), Math.max(0, Math.abs(q.y) - p.e / 2)); if (d <= (marge || 0) && d <= bd) { bd = d; b = p; } } return b; },
      lance(x, y, angle, vitesse, r, litres) { let vx = Math.cos(angle) * vitesse, vy = Math.sin(angle) * vitesse, X = x, Y = y; const tr = [[X, Y]]; for (let k = 0; k < 240; k++) { vy -= 9.81 * 0.02; X += vx * 0.02; Y += vy * 0.02; if (k % 3 === 0) tr.push([X, Y]); if (Y <= 0 || S.toucher(X, Y, 0)) break; } tr.push([X, Y]); const res = litres ? eau(X, Math.max(0, Y), r || 0.18 * GR, litres) : null; return { trajet: tr, x: X, y: Y, effet: res }; },
      sur(k, f) { (ecoute[k] = ecoute[k] || []).push(f); return () => { const l = ecoute[k], i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }; },
      versEcran: (x, y) => [px(x), py(y)], versMonde: (X, Y) => [mx(X), my(Y)], pas,
      _: { H, RA, O2, ECR, OUV, DEP, braise, cendre, NX, NY, NB, D, X0, db, points, gouttes, ech, px, py, GR, get t() { return t; }, set vues(v) { vues = v; }, get vues() { return vues; }, get vue() { return vue; }, set vue(v) { vue = v; }, get opt() { return opt; } },
      detruire() { off.forEach((f) => f()); if (rendu) rendu.detruire(); if (m) { m.emetteurs('struct', null); m.murs('struct', null); } }, thermique(v) { if (rendu) rendu.thermique(v); },
    };
    const off = []; let rendu = null;
    if (m) { rendu = racine.FEU_STRUCT_RENDU ? racine.FEU_STRUCT_RENDU(S, m, { MAXC, MAXP, MAXSEG, CLES }) : null; off.push(m.sur('pas', (dt) => { pas(dt); if (rendu) rendu.pas(dt); }), m.sur('taille', () => { vue = m.vue; vues = 1; }),
      // les outils du moteur agissent aussi sur les pièces
      m.sur('impact', (k, X, Y) => { if (!pieces.length || opt.outils === false) return; const x = mx(X), y = my(Y); if (k === 'eau') eau(x, y, 0.35 * GR, 3 * GR * GR); else if (k === 'essence') S.allumer(x, y, 0.3 * GR, { duree: 3, puissance: 1.5 }); else if (k === 'petard') { demarrer(); explosion(x, y, 0.35); } else if (k === 'comete' || k === 'lycopode') S.allumer(x, y, 0.2 * GR, { duree: 1.5 }); })); }
    return S;
  }
  const API = { creer, MAT, TYPES, ACC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; racine.FEU_STRUCT = API;
})(typeof window !== 'undefined' ? window : globalThis);
