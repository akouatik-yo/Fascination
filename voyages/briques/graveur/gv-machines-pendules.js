/* Le Graveur à deux mains — l'harmonographe (GV.bancs.pendules). Ce qu'on voit bouger est ce qui dessine : les pendules, les
   bielles, le plateau et la plume sont placés à chaque image par GV.cine.pendules.lire, qui donne aussi les points du trait. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), melange = (a, b, k) => a + (b - a) * k, doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };
  const Z = { feuille: 222.6, bras: [254, 266, 191] };                    // hauteurs : papier, puis les bielles des trois pendules

  /* ═════════ la construction ═════════ */
  function construire(A) {
    const { Maille, X, pieces: P } = GV.machines, { visse, molette } = P, K = GV.cine.MONTAGE, B = {}, axe = (i) => [K.A, K.B, K.C][i];
    /* — la table — */
    let m = P.colonne(P.meuble(new Maille()));
    // les paliers à couteau des trois pendules
    for (let i = 0; i < 3; i++) { const p = axe(i), a = i === 1 ? TAU / 4 : 0; m.dans(X.tourZ(a, [p[0], p[1], 0]), () => {
      m.boite(0, 0, -12.2, 52, 31, 5.2, 'brosse', { biseau: 1.4, r: 9 }); m.boite(0, 0, -7.2, 34, 8.5, .5, 'noir', { biseau: .1, r: 8 });
      for (const s of [-1, 1]) { m.dans(X.repere([0, s * 19, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => { m.dalle([[13, -7.5, 1, 0], [12, -1, .97, .2], [8.5, 5, .8, .6], [4, 8.6, .45, .9], [0, 9.6, 0, 1], [-4, 8.6, -.45, .9], [-8.5, 5, -.8, .6], [-12, -1, -.97, .2], [-13, -7.5, -1, 0], [-13, -7.6, 0, -1], [13, -7.6, 0, -1]], [[1, -3], [0, -2], [0, 2], [1, 3]], 'laiton', { creux: false }); }); for (const q of [-1, 1]) visse(m, q * 42, s * 21, -7.2, 3.1); } });
      // dessous : la platine d'où sort la tige
      m.dans(X.tourZ(a, [p[0], p[1], 0]), () => { m.boite(0, 0, -53.5, 50, 26, 3.6, 'brosse', { biseau: 1, r: 8 }); m.boite(0, 0, -53.9, 36, 9, .5, 'noir', { biseau: .1, r: 8 }); }); }
    P.encrier(m); B.table = A.ajouter('table', m, { fixe: true, ciel: true });

    /* — le plateau : tout ce qui tourne avec la feuille — */
    m = P.plateau(new Maille());
    m.dans(X.tourZ(-TAU / 4), () => { m.dalle([[134, 0, 1, 0], [131, 5, .8, .6], [126, 7.4, .2, .98], [112, 6.4, 0, 1], [24, 9.5, 0, 1], [24, -9.5, 0, -1], [112, -6.4, 0, -1], [126, -7.4, .2, -.98], [131, -5, .8, -.6]], [[1, 196], [0, 197], [0, 201.5], [1, 202.5]], 'laiton', { creux: false }); m.tige([K.levier, 0, 183], [K.levier, 0, 204.6], 3.1, 'acier', 14); molette(m, [K.levier, 0, 183.4], [0, 0, -1], 6.4, 6, 'laiton'); });
    B.plateau = A.ajouter('plateau', m, { ciel: true });
    B.feuille = A.ajouter('feuille', P.feuille(new Maille()), { vif: true });

    /* — les trois pendules : origine au couteau — */
    B.pendule = []; B.poids = []; B.bielle = [];
    for (let i = 0; i < 3; i++) {
      const zb = Z.bras[i], haut = zb + 24; m = new Maille();
      m.tour([[0, -904], [3, -904], [4.6, -900], [4.6, -14]], 20, 'gradue', { creux: false }); m.tour([[4.6, -15], [9, -13], [10.5, -10], [10.5, 8], [9, 11], [6.5, 14], [6, 20], [4.8, 24], [4.4, haut - 3], [6.4, haut - 1], [7.4, haut + 2], [7, haut + 5], [4.4, haut + 7.6], [4, haut + 9], [6.2, haut + 11.5], [7.6, haut + 15.5], [6.4, haut + 19.6], [3, haut + 22.4], [0, haut + 23]], 26, 'laiton');
      m.tige([0, -26, 0], [0, 26, 0], 3.6, 'acier', 16); m.boite(0, 0, -6, 7, 13, 12, 'laiton', { biseau: 1.6 });
      m.tour([[4.4, zb - 7], [7.6, zb - 7], [7.6, zb - 5.2], [4.4, zb - 5.2]], 22, 'laiton', { creux: false });
      m.tour([[0, -912], [4, -911], [6.4, -908], [6.4, -903], [4.6, -900]], 20, 'laiton');
      B.pendule.push(A.ajouter('pendule' + i, m));
      m = new Maille();
      const G = 1.36, gros = (q) => q.map(([r, z]) => [r > 9 ? r * G : r, z * G]); let zv;       // les beaux gros poids
      if (i < 2) { m.tour(gros([[6, -48], [30, -48], [34, -46.4], [35.6, -43], [35.6, -39], [38.6, -36.5], [41.4, -33], [41.4, -27], [40.2, -26], [40.2, -24.6], [41.4, -23.6], [41.4, 21], [40.2, 22], [40.2, 23.4], [41.4, 24.4], [41.4, 30], [38.8, 34.5], [31, 39], [19, 43], [13.4, 47], [12, 51], [13.6, 53], [13.6, 57], [12, 59], [9.1, 60], [5, 60]]), 88, 'laiton'); zv = 74.8; }
      else { for (let k = 0; k < 4; k++) { const z = -31 + k * 15.4; m.tour(gros([[6, z], [44, z], [46.6, z + 1.6], [47.4, z + 4], [47.4, z + 10], [46.6, z + 12.6], [44, z + 14.2], [6, z + 14.2]]), 88, k % 2 ? 'brosse' : 'laiton', { creux: false }); } m.tour(gros([[9.1, 30], [16, 30.6], [17, 33], [12, 38], [11, 44], [13, 46], [13, 51], [11, 53], [5, 54]]), 48, 'laiton'); m.tour(gros([[5, -42], [12, -41], [15, -37], [15, -33], [18, -31]]), 48, 'laiton'); zv = 66; }
      molette(m, [0, -17, zv], [0, -1, 0], 8.6, 12, 'laiton'); m.tige([0, -9, zv], [0, -19, zv], 3.2, 'acier', 12);
      B.poids.push(A.ajouter('poids' + i, m));
      // la bielle : de l'œil du pendule (origine) vers l'autre bout, le long de x
      B.bielle.push(A.ajouter('bielle' + i, P.bielle(new Maille(), [K.bielleX, K.bielleY, K.bielleP][i], i === 2 ? 'laiton' : 'noyer', true)));
    }

    B.moyeu = A.ajouter('moyeu', P.moyeu(new Maille(), Z.bras[0] - Z.feuille)); B.plume = A.ajouter('plume', P.plume(new Maille(), Z.bras[0] - Z.feuille), { double: true }); B.decor = GV.machines.decor(A); return B;                 // le décor en dernier : ce qui est devant le cache déjà
  }

  /* ═════════ le banc ═════════ */
  const ICO = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  function creer(hote, ctx) {
    ctx = ctx || {}; const cv = ctx.toile || document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; hote.appendChild(cv);
    const C = GV.cine, K = C.MONTAGE, { X } = GV.machines, dire = (nom, d) => { if (ctx.evenement && pret) ctx.evenement(nom, d); }, N = ctx.noyau || GV.noyau;
    let pret = false, A, B, tr = null, l = 1, h = 1, dpr = 1, e, flux, p, t = 0, tv = 0, cadence = 1.6, pause = false, phase = 'trace', tPhase = 0, lit = null, points = [], total = 0, id = null, outil = { largeur: .32, couleur: '#1d2a5a' }, support = { rendu: 'ivoire', largeur: 240, hauteur: 240 }, mort = false, actif = true, avant = null, leveV = 0, nomOeuvre = '', seul = true;
    const mains = new Map(), plumeV = [0, 0];
    const vues = {
      feuille: (r) => ({ c: [0, -4, 222], az: 0, el: 1.30, d: GV.camera.cadrer(268, 270, r, .46), f: .46 }),
      machine: (r, K) => ({ c: [0, 60, r > 1.1 ? -225 : -290], az: .075, el: .26, d: (GV.camera.cadrer(r > 1 ? 1060 : 930, r > 1 ? 1300 : 1330, r, .52) + (r > 1 ? 260 : 170)) * (K.h <= 480 && K.l > K.h ? .76 : 1), f: .52 }),   // téléphone couché : on s'approche
      dessous: (r) => ({ c: [-120, 120, -560], az: .52, el: -.10, d: GV.camera.cadrer(900, 820, r, .62) + 120, f: .62 }),
      table: (r) => ({ c: [0, 60, 120], az: -.52, el: .46, d: GV.camera.cadrer(820, 560, r, .5) + 80, f: .5 }),
      poids: (r) => ({ c: [-250, 130, -590], az: -1.02, el: .10, d: GV.camera.cadrer(560, 620, r, .5) + 160, f: .5 }),
      plume: (r) => ({ c: [plumeV[0] * .8 + 6, plumeV[1] * .8, 232], az: -.62, el: .52, d: GV.camera.cadrer(150, 150, r, .42), f: .42 }),
    };
    const cam = GV.camera.creer(vues, { marges: ctx.marges });
    const TRAJET = [{ vue: 'machine', duree: 8, reste: 9 }, { vue: 'feuille', duree: 7, reste: 17 }, { vue: 'plume', duree: 7, reste: 17 }, { vue: 'table', duree: 7, reste: 15 }, { vue: 'poids', duree: 10, reste: 21 }, { vue: 'dessous', duree: 8, reste: 17 }];

    function preparer() { tr = (GV.trait || N.traitSimple).creer(GV.trait ? A.C : A.gl, { taille: tailleTrait(), support, outil }); }
    const tailleTrait = () => (ctx.qualite && (ctx.qualite.niveau === 'eco' || ctx.qualite.niveau === 'moyenne') ? 2048 : Math.min(l, h) * dpr > 1300 ? 4096 : 2048);
    A = GV.machines.Atelier(cv, { restaure() { if (GV.trait && GV.trait.oublier) GV.trait.oublier(A.C); preparer(); const q = N.joindre ? N.joindre(points) : points[0]; if (q && q.length) tr.ajouter(q); } });
    if (!A) { hote.textContent = 'Cet appareil ne sait pas afficher la machine (WebGL 2 absent).'; return vide(); }
    B = construire(A); cam.vue = 'machine'; if (!ctx.reduit) { cam.aller('machine', 0); cam.flaner(TRAJET); cam.trajet = TRAJET.slice(); } else cam.aller('machine', 0);

    /* ── la feuille et l'état ── */
    // recommence : part : fraction du dessin déjà faite ; doucement : la feuille s'en va, une autre arrive
    function commencer(q, o) {
      o = o || {}; const base = Object.assign(C.pendules.defaut(), q); base.f = base.f.slice(); base.a = base.a.slice(); base.p = base.p.slice(); base.d = base.d.slice(); base.gestes = (base.gestes || []).slice();
      if (o.doucement && lit) { avant = { x: lit.x.slice(), angle: lit.angle, plume: lit.plume.slice() }; phase = 'change'; tPhase = 0; suite = { base, o }; pause = false; return; }
      p = base; e = C.pendules.creer(p); t = 0; points = []; total = 0; flux = C.flux('pendules', p, { etat: e, duree: p.duree || C.pendules.duree(p) });
      if (!tr) preparer(); else { tr.effacer(); tr.regler({ support, outil }); }
      phase = 'trace'; if (o.jusqua || o.part) { t = o.jusqua || o.part * flux.duree; poser(flux.avancer(t)); } lit = C.pendules.lire(e, t, lit); dire('etat');
    }
    let suite = null;
    const poser = (q) => { if (!q.length) return; tr.ajouter(q); points.push(q); total += q.length; };
    const oeuvre = () => { const q = N.joindre(points); const o = N.oeuvre({ machine: 'pendules', nom: nomOeuvre, parametres: Object.assign({}, p, { duree: flux.duree, gestes: e.gestes.slice() }), points: q, outil: Object.assign({}, outil), support: Object.assign({}, support) }); if (t < flux.duree) o.jusqua = t; return o; };

    /* ── une image ── */
    function image(temps, dt) {
      if (mort || !actif || A.C.perdu) return; dt = Math.min(dt || 0, .1); tv += dt;
      if (phase === 'trace') {
        if (!pause || mains.size) { const pas = dt * cadence, t1 = Math.min(flux.duree, t + pas); mener(t1, pas, dt); poser(flux.avancer(t1)); t = t1; if (flux.fini) finir(); }
        lit = C.pendules.lire(e, t, lit);
      } else {
        tPhase += dt; // l'ancien dessin s'en va, les mains invisibles remontent les poids, puis on lâche
        if (phase === 'repos') { lit = C.pendules.lire(e, (t += dt * cadence), lit); if (tPhase > 9 && seul && cam.promenade) enchainer(); }
        else if (phase === 'change') {
          const D = 2.6, n = suite.vers || (suite.vers = C.pendules.creer(suite.base)), pre = Math.min(0, tPhase - D) * cadence, q = C.pendules.lire(n, pre, suite.q || (suite.q = undefined)), u = doux((tPhase - .3) / (D - .5));
          const x = [0, 1, 2].map((i) => melange(avant.x[i], q.x[i], u)); lit = { x, v: [0, 0, 0], leve: true, papier: [0, 0], angle: melange(avant.angle, q.angle, u), plume: C.croiser(K.A[0] + x[0], K.A[1], K.bielleX, K.B[0], K.B[1] + x[1], K.bielleY, -1) || q.plume };
          if (tPhase > 1.1 && !suite.net) { suite.net = true; tr.effacer(); tr.regler({ support, outil }); }
          if (tPhase >= D) { const s = suite; suite = null; commencer(s.base, Object.assign({}, s.o, { doucement: false })); }
        }
      }
      leveV += ((lit.leve || phase !== 'trace' ? 1 : 0) - leveV) * (1 - Math.exp(-dt * 7)); const kp = 1 - Math.exp(-dt * 1.4); plumeV[0] += (lit.plume[0] - plumeV[0]) * kp; plumeV[1] += (lit.plume[1] - plumeV[1]) * kp;
      placer(); cam.avancer(dt); son(dt);
      const k = echelle(), W = Math.max(2, Math.round(l * k)), H = Math.max(2, Math.round(h * k)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      rendre(W, H, null);
    }
    const enHaute = () => { const q = ctx.qualite || {}; return q.niveau === 'haute' || (q.niveau === 'auto' && (q.echelle || 1) > .9); };
    const echelle = () => { const q = ctx.qualite || {}, bud = q.niveau === 'eco' ? 7e5 : q.niveau === 'moyenne' ? 1.2e6 : 1.9e6; return Math.min(dpr, 2, Math.sqrt(bud / (l * h))) * (q.echelle || 1); };
    function rendre(W, H, sortie, r) {
      const c = cam.courante, u = borne((c.d - 420) / 1500, 0, 1), s = u * u * (3 - 2 * u); A.ombreRayon = melange(300, 1180, s); A.ombreCentre = [melange(c.c[0] * .5, 0, s), melange(c.c[1] * .5, 90, s), melange(borne(c.c[2], -700, 230), -260, s)]; A.rayons = melange(.12, 1, s); A.expo = cam.vue === 'feuille' ? 1.1 : 1.25;
      A.lierFeuille(tr.texture()); A.haute = enHaute(); A.rendre(cam, tv, W, H, sortie, r);
    }
    // les pièces à leur place : tout vient de lit, l'état du mécanisme
    function placer() {
      const x = lit.x, P = lit.plume, ang = lit.angle;
      for (let i = 0; i < 3; i++) {
        const a = [K.A, K.B, K.C][i], zb = Z.bras[i], s = x[i] / Math.hypot(x[i], zb), c = zb / Math.hypot(x[i], zb), L = borne(C.longueurDe(e.o[i].f), K.longueurMin, K.longueurMax); // l'axe de balancement est x, ou y pour celui du fond
        const M = i === 1 ? X.repere([a[0], a[1], 0], [0, c, -s], [-1, 0, 0], [0, s, c]) : X.repere([a[0], a[1], 0], [c, 0, -s], [0, 1, 0], [s, 0, c]); B.pendule[i].M = M; B.poids[i].M = X.mul(M, X.pos([0, 0, -L]));
        const de = i === 1 ? [a[0], a[1] + x[1]] : [a[0] + x[i], a[1]], ver = i === 2 ? [K.levier * Math.sin(ang - e.tour), -K.levier * Math.cos(ang - e.tour)] : P; B.bielle[i].M = X.tourZ(Math.atan2(ver[1] - de[1], ver[0] - de[0]), [de[0], de[1], zb]);
        const ch = saisi(i) ? 1 : 0; B.poids[i].chaud += (ch - B.poids[i].chaud) * .2;
      }
      B.plateau.M = X.tourZ(ang - e.tour); let ds = 0, dz = 0; if (phase === 'change') { const q = tPhase < 1.1 ? doux(tPhase / 1.1) : 1 - doux((tPhase - 1.1) / 1.2); ds = q * q * 900; dz = Math.sin(Math.min(1, q * 1.4) * Math.PI / 2) * 46; }
      B.feuille.M = X.mul(X.pos([ds, -ds * .35, Z.feuille - .9 + dz]), X.tourZ(ang + ds * .0011)); B.plume.M = X.pos([P[0], P[1], Z.feuille + .15 + leveV * 9]); B.moyeu.M = X.pos([P[0], P[1], Z.feuille]);
    }
    function finir() { phase = 'repos'; tPhase = 0; dire('oeuvre', oeuvre()); dire('etat'); }
    function enchainer() { const L = (GV.reglages && GV.reglages.pendules) || []; if (!L.length) return commencer(p, { doucement: true }); const i = L.findIndex((q) => q.id === id); appliquer(L[(i + 1) % L.length].id); }
    function son(dt) { const s = ctx.son; if (!s || !s.frotter || pause) return; const v = Math.hypot(lit.v[0], lit.v[1]); if (phase === 'trace' && !lit.leve) s.frotter('plume', borne(v / 420, 0, 1), borne(lit.plume[0] / 160, -1, 1)); s.frotter('balancier', borne(v / 700, 0, 1)); }

    /* ── les mains ── */
    const saisi = (i) => { for (const m of mains.values()) if (m.axes && m.axes.includes(i)) return true; return false; };
    const lieu = (i, haut) => { const M = haut ? B.pendule[i].M : B.poids[i].M; return X.point(M, [0, 0, haut ? Z.bras[i] + 24 : 0]); };
    function viser(x, y) { // ce que le doigt touche : un poids, le haut d'un pendule, la plume
      let q = null, meilleur = 1; const essai = (s, r, d) => { const k = Math.hypot(s[0] - x, s[1] - y) / r; if (k < meilleur) { meilleur = k; q = d; } };
      for (let i = 0; i < 3; i++) { const a = cam.ecran(lieu(i)), b = cam.ecran(lieu(i, true)), k = l && cam.P[5] * h / 2; if (a[3] > 0) essai(a, Math.max(38, 58 * k / a[3]), { genre: 'poids', i }); if (b[3] > 0) essai(b, Math.max(26, 26 * k / b[3]), { genre: 'haut', i }); }
      const c = cam.ecran([lit.plume[0], lit.plume[1], Z.feuille + 22]); if (c[3] > 0) essai(c, 44, { genre: 'plume' }); return q;
    }
    function bas(ev) {
      const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; try { cv.setPointerCapture(ev.pointerId); } catch (_) { /* sans importance */ }
      const v = phase === 'trace' ? viser(x, y) : null, m = { x, y, x0: x, y0: y, t0: ev.timeStamp, cible: v, axes: null, mode: v ? 'attend' : 'camera' };
      if (cam.promenade) { cam.figer(); dire('etat'); }
      if (v && v.genre === 'plume') prendre(m, [0, 1]); mains.set(ev.pointerId, m);
    }
    function prendre(m, axes) { m.axes = axes; m.mode = 'tire'; m.x1 = m.x; m.y1 = m.y; m.de = axes.map((i) => lit.x[i]); m.pos = m.de.slice(); m.vit = axes.map(() => 0); m.p0 = lit.plume.slice(); for (const i of axes) e.gestes.push({ t, axe: i, type: 'tenir' }); pause = false; dire('etat'); }
    function bouge(ev) {
      const m = mains.get(ev.pointerId); if (!m) return; const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, dx = x - m.x, dy = y - m.y; m.x = x; m.y = y;
      if (m.mode === 'camera') { const c = [...mains.values()].filter((q) => q.mode === 'camera'); if (c.length === 1) { if (cam.vue === 'feuille') cam.glisser(dx, dy); else cam.tourner(dx / l * 3.2, dy / h * 2.4); } else if (c.length === 2) { const o = c[0] === m ? c[1] : c[0], a = Math.hypot(x - o.x, y - o.y), b = Math.hypot(x - dx - o.x, y - dy - o.y); if (b > 8) cam.zoomer(a / b); cam.glisser(dx / 2, dy / 2); } }
      else if (m.mode === 'attend' && Math.hypot(x - m.x0, y - m.y0) > 7) { // le long de la tige : on accorde ; en travers : on écarte
        const i = m.cible.i, a = cam.ecran(lieu(i)), b = cam.ecran(X.point(B.pendule[i].M, [0, 0, 0])), u = [a[0] - b[0], a[1] - b[1]], n = Math.hypot(...u) || 1, le = Math.abs((x - m.x0) * u[0] + (y - m.y0) * u[1]) / n, tr2 = Math.abs((x - m.x0) * u[1] - (y - m.y0) * u[0]) / n;
        if (m.cible.genre === 'poids' && le > tr2 * 1.5) { m.mode = 'accorde'; m.L0 = C.longueurDe(e.o[i].f); m.n = n; m.x1 = x; m.y1 = y; m.u = [u[0] / n, u[1] / n]; } else prendre(m, [i]);
      } else if (m.mode === 'accorde') { const i = m.cible.i, L = borne(m.L0 + ((x - m.x1) * m.u[0] + (y - m.y1) * m.u[1]) / m.n * m.L0, K.longueurMin, K.longueurMax); m.f = C.frequenceDe(L); }
    }
    // pendant qu'un poids est tenu, chaque image ajoute un « mener » avant de lire les points qui y conduisent
    function mener(t1, pas, dt) {
      for (const m of mains.values()) {
        if (m.mode === 'accorde' && m.f) { const i = m.cible.i; if (Math.abs(e.o[i].f - m.f) > 1e-5) { e.gestes.push({ t, axe: i, type: 'accorder', f: +m.f.toFixed(6) }); p = p; annoncer(i, m.f); } continue; }
        if (m.mode !== 'tire' || t1 <= t) continue; let but;
        if (m.cible.genre === 'plume') { const a = cam.surPlan(m.x1, m.y1, Z.feuille), b = cam.surPlan(m.x, m.y, Z.feuille); if (!a || !b) continue; const P = [m.p0[0] + b[0] - a[0], m.p0[1] + b[1] - a[1]]; but = [P[0] - K.A[0] - Math.sqrt(Math.max(1, K.bielleX ** 2 - (P[1] - K.A[1]) ** 2)), P[1] - K.B[1] + Math.sqrt(Math.max(1, K.bielleY ** 2 - (P[0] - K.B[0]) ** 2))]; }
        else { const i = m.cible.i, haut = m.cible.genre === 'haut', L = haut ? 1 : -C.longueurDe(e.o[i].f) / Z.bras[i], q = lieu(i, haut), d = i === 1 ? [0, 60, 0] : [60, 0, 0], a = cam.ecran(q), b = cam.ecran([q[0] + d[0], q[1] + d[1], q[2]]); let s = [b[0] - a[0], b[1] - a[1]]; const plein = 60 * cam.P[5] * h / 2 / a[3];
          if (Math.hypot(...s) < plein * .45) s = [plein * .75 * (s[0] < 0 ? -1 : 1), -plein * .35]; // il balance vers toi ou vers le fond : on tire de côté
          const n = s[0] * s[0] + s[1] * s[1]; but = [m.de[0] + ((m.x - m.x1) * s[0] + (m.y - m.y1) * s[1]) / n * 60 / L]; }
        const k = 1 - Math.exp(-dt * 16); m.axes.forEach((i, j) => { const lim = i === 2 ? K.leverMax : K.amplitudeMax, x = m.pos[j] + (borne(but[j], -lim, lim) - m.pos[j]) * k; m.vit[j] += ((x - m.pos[j]) / pas - m.vit[j]) * .35; m.pos[j] = x; e.gestes.push({ t: t1, axe: i, type: 'mener', x: +x.toFixed(4) }); });
      }
    }
    let dernierTap = { t: 0, i: -1 };
    function haut(ev) {
      const m = mains.get(ev.pointerId); if (!m) return; mains.delete(ev.pointerId);
      if (m.mode === 'tire') m.axes.forEach((i, j) => { const w = TAU * e.o[i].f, lim = i === 2 ? K.leverMax : K.amplitudeMax, vm = w * Math.sqrt(Math.max(0, lim * lim - m.pos[j] * m.pos[j])); if (phase === 'trace') e.gestes.push({ t, axe: i, type: 'lacher', x: +m.pos[j].toFixed(4), v: +borne(ev.type === 'pointercancel' ? 0 : m.vit[j], -vm, vm).toFixed(3) }); if (ctx.son && ctx.son.coup) ctx.son.coup('poids', .5); });
      else if (m.mode === 'accorde') dire('etat');
      else if (m.mode === 'attend' && ev.timeStamp - m.t0 < 320 && m.cible) { const n = ev.timeStamp, i = m.cible.i; if (n - dernierTap.t < 380 && dernierTap.i === i) { bloquer(i); dernierTap.t = 0; } else dernierTap = { t: n, i }; }
      else if (m.mode === 'camera' && ev.timeStamp - m.t0 < 260 && Math.hypot(m.x - m.x0, m.y - m.y0) < 8) { const n = ev.timeStamp; if (n - dernierTap.t < 380 && dernierTap.i === -2) { cam.recentrer(); dernierTap.t = 0; } else dernierTap = { t: n, i: -2 }; }
      dire('etat');
    }
    const NOMS = ['le pendule de gauche', 'le pendule du fond', 'le pendule de la feuille'];
    function bloquer(i) { const o = e.o[i]; if (phase !== 'trace' || o.tenu) return; const b = !o.bloque; e.gestes.push({ t, axe: i, type: b ? 'bloquer' : 'liberer' }); C.pendules.lire(e, t, lit); dire('dire', b ? 'Tu bloques ' + NOMS[i] + '.' : 'Tu libères ' + NOMS[i] + '.'); dire('etat'); }
    function annoncer(i, f) { const L = Math.round(C.longueurDe(f)) / 10, R = GV.reglages; let q = ''; if (i < 2 && R && R.lireAccord) { const a = R.lireAccord({ f: i ? [e.o[0].f, f] : [f, e.o[1].f] }), n = R.intervalles.find((x) => x.id === a.id); if (Math.abs(a.desaccord) < 3) q = ' · ' + n.nom + (Math.abs(a.desaccord) < .02 ? ' juste' : ', à ' + a.desaccord.toFixed(2).replace('.', ',') + ' %'); } dire('dire', 'Tige de ' + L.toFixed(1).replace('.', ',') + ' cm' + q); }
    const molette = (ev) => { ev.preventDefault(); cam.zoomer(Math.exp(-ev.deltaY * .0012)); };
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut); cv.addEventListener('wheel', molette, { passive: false });

    /* ── le contrat ── */
    const RENDUS = () => { const R = N.RENDUS || {}; return Object.keys(R).map((k) => ({ id: k, nom: R[k].nom })); };
    function habiller(rendu) { support = Object.assign({}, support, { rendu }); }
    function appliquer(q) {
      const L = (GV.reglages && GV.reglages.pendules) || [], r = typeof q === 'string' ? L.find((x) => x.id === q) : q; if (!r) return; id = r.id; nomOeuvre = r.nom || ''; if (r.outil) outil = Object.assign({}, outil, r.outil); if (r.rendu) habiller(r.rendu); commencer(r.parametres, { doucement: !!lit }); dire('dire', r.nom + (r.phrase ? ' · ' + r.phrase : '')); dire('etat');
    }
    const INTER = () => ((GV.reglages && GV.reglages.intervalles) || []).map((x) => ({ id: x.id, nom: x.nom }));
    const accord = () => (GV.reglages && GV.reglages.lireAccord ? GV.reglages.lireAccord({ f: [e.o[0].f, e.o[1].f] }) : { id: '', desaccord: 0 });
    const accorder = (f) => { if (phase !== 'trace') return; for (const i of [0, 1]) if (Math.abs(f[i] - e.o[i].f) > 1e-7) e.gestes.push({ t, axe: i, type: 'accorder', f: f[i] }); C.pendules.lire(e, t, lit); };
    const depart = (k, i, v) => { const q = Object.assign({}, p, { gestes: [], f: e.o.map((o) => o.f), d: e.o.map((o) => o.d) }); q[k] = p[k].slice(); q[k][i] = v; commencer(q, { doucement: true }); };
    const inst = {
      taille(a, b, c) { l = Math.max(2, a); h = Math.max(2, b); dpr = c || 1; cam.taille(l, h); cam.marges = ctx.marges || cam.marges; },
      image, oeuvre: () => (total ? oeuvre() : null),
      charger(o, q) { q = q || {}; if (o.outil) outil = Object.assign({}, outil, o.outil); if (o.support) support = Object.assign({}, support, o.support); nomOeuvre = o.nom || ''; commencer(o.parametres, { jusqua: q.fini ? 1e9 : o.jusqua || 0, part: o.jusqua ? 0 : q.part || 0 }); if (q.fini) { t = flux.duree; phase = 'repos'; tPhase = -1e9; } },
      actions: () => [
        { id: 'pause', nom: pause ? 'Reprendre' : 'Pause', icone: ICO(pause ? '<path d="M7 5l12 7-12 7z"/>' : '<path d="M8 5v14M16 5v14"/>'), actif: pause, principal: true },
        { id: 'plume', nom: e && e.leve ? 'Poser la plume' : 'Lever la plume', icone: ICO('<path d="M5 19l3-8 9-7-6 10-4 3zM5 19l4-4"/>'), actif: !!(e && e.leve) },
        { id: 'nouvelle', nom: 'Nouvelle feuille', icone: ICO('<path d="M6 3h9l4 4v14H6zM15 3v4h4M12.5 11v6M9.5 14h6"/>') },
        { id: 'vitesse', nom: 'Cadence ×' + String(cadence).replace('.', ','), icone: ICO('<path d="M4 17a8.5 8.5 0 1 1 16 0M12 14l4-5"/>') },
        { id: 'promenade', nom: 'Se promener', icone: ICO('<path d="M3 12s3.5-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>'), actif: cam.promenade },
      ],
      agir(a) {
        if (a === 'pause') pause = !pause; else if (a === 'plume' && phase === 'trace') { e.gestes.push({ t, type: 'plume', leve: !e.leve }); C.pendules.lire(e, t, lit); } else if (a === 'nouvelle') commencer(Object.assign({}, p, { gestes: [], f: e.o.map((o) => o.f), d: e.o.map((o) => o.d) }), { doucement: true });
        else if (a === 'vitesse') { const V = [1, 1.6, 3, 6, 15]; cadence = V[(V.indexOf(cadence) + 1) % V.length]; } else if (a === 'promenade') { if (cam.promenade) cam.figer(); else cam.flaner(TRAJET); } dire('etat');
      },
      vues: () => [{ id: 'feuille', nom: 'La feuille' }, { id: 'machine', nom: 'La machine' }, { id: 'dessous', nom: 'Sous la table' }, { id: 'plume', nom: 'La pointe' }],
      vue(v) { if (v) { cam.aller(v, ctx.reduit ? 0 : 2); dire('etat'); } return cam.promenade ? '' : cam.vue; },
      prereglages: () => ((GV.reglages && GV.reglages.pendules) || []).map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase })), appliquer,
      reglages() {
        if (!e) return []; const a = accord(), cur = (cle, nom, min, max, pas, valeur, unite, groupe, aide) => ({ cle, nom, type: 'curseur', min, max, pas, valeur, unite, groupe, aide });
        return [
          { cle: 'intervalle', nom: 'Intervalle', type: 'choix', options: INTER(), valeur: a.id, groupe: 'Accord', aide: 'Le rapport entre les deux pendules, comme deux notes.' },
          cur('desaccord', 'Désaccord', -1.5, 1.5, .01, +a.desaccord.toFixed(3), '%', 'Accord', 'Un rien suffit pour que la figure se mette à tourner.'),
          cur('ax', 'Élan du pendule de gauche', 0, 95, 1, Math.round(p.a[0]), 'mm', 'Départ'), cur('ay', 'Élan du pendule du fond', 0, 95, 1, Math.round(p.a[1]), 'mm', 'Départ'), cur('phase', 'Décalage du lâcher', 0, 360, 1, Math.round(((p.p[1] - p.p[0]) * 360 / TAU % 360 + 360) % 360), '°', 'Départ', 'Les deux poids ne sont pas lâchés au même instant.'),
          { cle: 'plateau', nom: 'La feuille balance aussi', type: 'bascule', valeur: !!p.plateau, groupe: 'Feuille' }, cur('ap', 'Élan de la feuille', 0, 85, 1, Math.round(p.a[2]), 'mm', 'Feuille'), cur('fp', 'Cadence de la feuille', .55, 1.75, .001, +e.o[2].f.toFixed(4), 'Hz', 'Feuille'),
          cur('frottement', 'Frottement', 0, .04, .0005, +e.o[0].d.toFixed(4), '/s', 'Mouvement', 'Sans frottement, le dessin ne se resserre plus.'), cur('cadence', 'Cadence', .5, 15, .1, cadence, '×', 'Mouvement'),
          ...[0, 1, 2].map((i) => ({ cle: 'bloque' + i, nom: 'Bloquer ' + NOMS[i], type: 'bascule', valeur: e.o[i].bloque, groupe: 'Mouvement' })),
          { cle: 'rendu', nom: 'Papier et encre', type: 'choix', options: RENDUS(), valeur: support.rendu, groupe: 'Trait' }, cur('largeur', 'Largeur de la pointe', .15, .9, .01, outil.largeur, 'mm', 'Trait'),
        ];
      },
      regler(c, v) {
        const R = GV.reglages; if (!e) return;
        if (c === 'intervalle' || c === 'desaccord') { const a = accord(), q = R.accorder({ f: [e.o[0].f, e.o[1].f, e.o[2].f] }, c === 'intervalle' ? v : a.id, c === 'desaccord' ? +v : Math.abs(a.desaccord) > 1.5 ? .12 : a.desaccord); accorder(q.f); }
        else if (c === 'ax') depart('a', 0, +v); else if (c === 'ay') depart('a', 1, +v); else if (c === 'ap') depart('a', 2, +v); else if (c === 'phase') depart('p', 1, p.p[0] + v / 360 * TAU);
        else if (c === 'fp') e.gestes.push({ t, axe: 2, type: 'accorder', f: +v }); else if (c === 'frottement') { for (const i of [0, 1, 2]) e.gestes.push({ t, axe: i, type: 'amortir', d: +v }); }
        else if (c === 'plateau') { const a = p.a.slice(); if (v && !a[2]) a[2] = 34; commencer(Object.assign({}, p, { plateau: !!v, a, gestes: [] }), { doucement: true }); }
        else if (c === 'cadence') cadence = +v; else if (c.startsWith('bloque')) { const i = +c.slice(6); if (e.o[i].bloque !== !!v) bloquer(i); }
        else if (c === 'rendu') { habiller(v); if (N.RENDUS && N.RENDUS[v]) outil = Object.assign({}, outil, { couleur: N.RENDUS[v].encre }); tr.regler({ support, outil }); } else if (c === 'largeur') { outil = Object.assign({}, outil, { largeur: +v }); tr.regler({ outil }); }
        if (phase === 'trace') lit = C.pendules.lire(e, t, lit);
      },
      etat: () => ({ v: 1, id, parametres: JSON.parse(JSON.stringify(Object.assign({}, p, { gestes: e.gestes }))), t, cadence, pause, outil, support, nom: nomOeuvre, vue: cam.promenade ? 'promenade' : cam.vue === 'libre' ? 'machine' : cam.vue }),
      restaurer(s) { if (!s || !s.parametres) return; id = s.id; cadence = s.cadence || cadence; pause = !!s.pause; nomOeuvre = s.nom || ''; outil = Object.assign({}, outil, s.outil); support = Object.assign({}, support, s.support); commencer(s.parametres, { jusqua: s.t }); if (s.vue === 'promenade') cam.flaner(TRAJET); else if (s.vue) cam.aller(s.vue, 0); },
      actif(o) { actif = !!o; if (!o) mains.clear(); },
      async photo(la) { // la vue présente, en grand ; vue « feuille » : le dessin seul par tr.photo
        if (cam.vue === 'feuille' && !cam.promenade && tr.photo) return tr.photo(la || 3000);
        const W = Math.min(la || 2400, A.C.caps.maxTexture, 4096), H = Math.round(W * h / l), K2 = A.C.cible(W, H, { format: 'rgba8' }); rendre(W, H, K2, { photo: true }); const px = A.C.lire(K2), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); A.C.liberer(K2); return c;
      },
      detruire() { mort = true; if (tr && tr.detruire) tr.detruire(); A.detruire(); cv.remove(); },
      // pour les contrôles
      _: { A, B, cam, get lit() { return lit; }, get t() { return t; }, get e() { return e; }, get points() { return N.joindre(points); }, viser, lieu, set seul(v) { seul = v; } },
    };
    inst.taille(hote.clientWidth || 390, hote.clientHeight || 844, globalThis.devicePixelRatio || 1);
    // à l'ouverture, la machine dessine déjà
    const O = (GV.reglages && GV.reglages.ouverture) || {}, r0 = ((GV.reglages && GV.reglages.pendules) || []).find((x) => x.id === O.id); if (r0) { id = r0.id; nomOeuvre = r0.nom; outil = Object.assign({}, outil, r0.outil); habiller(r0.rendu || 'ivoire'); commencer(r0.parametres, { part: O.part || .3 }); } else commencer(C.pendules.defaut(), { part: .3 });
    cam.avancer(0); pret = true; return inst;
  }
  function vide() { const f = () => {}; return { taille: f, image: f, regler: f, reglages: () => [], prereglages: () => [], appliquer: f, etat: () => null, restaurer: f, actif: f, photo: () => Promise.resolve(document.createElement('canvas')), detruire: f }; }
  (GV.bancs = GV.bancs || {}).pendules = { id: 'pendules', nom: 'L’harmonographe', phrase: 'Trois pendules de laiton balancent sous la table et dessinent au-dessus.', creer };
})();
