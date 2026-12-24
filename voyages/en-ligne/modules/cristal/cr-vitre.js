/* Le Cristal · la vitre : le banc (gestes, vie propre, réglages, filtres) et la vue réduite du rebord (CR.vitreVignette).
   Le calcul est dans cr-vitre-sim.js, le dessin dans cr-vitre-rendu.js. */
(function (CR) {
  'use strict';
  const N = CR.noyau, borne = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ICONES = {
    regarder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    doigt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 21v-4l-3.5-4a1.6 1.6 0 0 1 2.4-2.1L10 13V5a1.7 1.7 0 0 1 3.4 0v6l4 .9a2 2 0 0 1 1.6 2.3L18 21"/></svg>',
    germe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 7l-2.5-2M12 7l2.5-2M12 17l-2.5 2M12 17l2.5 2"/></svg>'
  };
  const DEPARTS = {
    aube: { nom: 'L’aube', phrase: 'Le givre gagne depuis le bord ; le milieu est encore clair.', p: { froid: 0.6, humide: 0.62, poussiere: 0.5 }, avance: 20, jour: 0.5 },
    'grand-froid': { nom: 'Grand froid', phrase: 'Des lances longues et des fougères serrées.', p: { froid: 1, humide: 0.8, poussiere: 0.45 }, avance: 11, jour: 0.22 },
    'vitre-propre': { nom: 'Vitre propre', phrase: 'Presque pas de poussière : tout part du cadre.', p: { froid: 0.55, humide: 0.7, poussiere: 0 }, avance: 18, jour: 0.7 },
    redoux: { nom: 'Redoux', phrase: 'L’air est humide, le froid faiblit : buée, gouttes et givre rare.', p: { froid: 0.2, humide: 0.45, poussiere: 0.35, condense: 1 }, avance: 34, jour: 0.95, buee: 0.9 }
  };

  function dimensions(l, h) { const a = borne(l / h, 0.75, 1.65); return a < 1 ? { l: 2048 * a, h: 2048 } : { l: 2048, h: 2048 / a }; }
  /* avance rapide d'une vitre ; relever() vide les tracés au fur et à mesure */
  function* avancer(S, secondes, relever) { const n = Math.round(secondes / S.PAS); for (let i = 0; i < n; i++) { S.pas(); if (S.nt > 60000) relever(); yield; } relever(); }
  /* la même, dans un travailleur, puis posée sur la vitre K de la page ; sans travailleur, par tranches. valable() : la demande tient encore */
  async function vieillir(S, K, o, valable) {
    const r = await CR.vitreAvance({ l: S.L, h: S.H, graine: o.graine, p: Object.assign({}, S.p, o.p), buee: o.buee, secondes: o.secondes });
    await N.compiles(); if (!valable()) return false;
    if (r) { S.coller(r.copie); for (const t of r.traits) { S.traits = t; S.nt = t.length / 12; K().relever(); } K().relever(); return true; }
    Object.assign(S.p, o.p); S.neuf(o.graine); if (o.buee) S.embuer(o.buee);
    await N.parTranches(avancer(S, o.secondes, () => K().relever())); return valable();
  }
  /* les bêtes de la clairière (case de la planche, taille, allure) : x, y sont des positions dans l'image du paysage */
  const PASSANTS = [
    { c: 4, h: 0.086, v: 0.027, y: 0.915, pas: 5.2, b: 0.012, nom: 'renard' }, { c: 7, h: 0.062, v: 0.085, y: 0.925, pas: 6.5, b: 0.30, nom: 'lievre' }, { c: 3, h: 0.150, v: 0.026, y: 0.890, pas: 3.6, b: 0.010, nom: 'biche', suite: { c: 11, h: 0.085, d: 0.085 } },
    { c: 9, h: 0.050, v: 0.110, y: 0.60, pas: 7, b: 0.35, nom: 'mesange' }, { c: 10, h: 0.100, v: 0.020, y: 0.905, pas: 4.4, b: 0.010, nom: 'sanglier' }, { c: 8, h: 0.085, v: 0.055, y: 0.50, pas: 2.2, b: 0.10, nom: 'chouette' }
  ];
  function creerFaune(alea) {
    let cerf = null, passe = null, attente = 16, vu = 0, liste = [], file = [];
    return {
      placer(x) { cerf = { x, y: 0.882, h: 0.165, pose: 1, avant: 1, m: 1, t: 0 }; vu = 0; },
      get cerf() { return cerf; }, get decouvert() { return vu > 0; },
      /* degage : ce qu'on voit du cerf à travers la vitre (0 givre, 1 verre net) */
      vivre(dt, degage) {
        const L = []; let nouveau = false;
        if (cerf) {
          cerf.t += dt; cerf.m = Math.min(1, cerf.m + dt * 1.6); const aller = (p) => { if (cerf.pose !== p) { cerf.avant = cerf.pose; cerf.pose = p; cerf.m = 0; cerf.t = 0; } };
          if (degage > 0.62) { cerf.libre = (cerf.libre || 0) + dt; if (cerf.libre > 1.1 && cerf.pose === 1 && (!vu || cerf.t > 14)) { aller(2); if (!vu) { vu = 1; nouveau = true; } } } else cerf.libre = 0;
          if (cerf.pose === 2 && cerf.t > 9) aller(0); if (cerf.pose === 0 && cerf.t > 7) aller(1); if (cerf.pose === 1 && cerf.t > 40) aller(0);
          const k = cerf.m * cerf.m * (3 - 2 * cerf.m); if (k < 1) L.push({ c: cerf.avant, x: cerf.x, y: cerf.y, h: cerf.h, a: 1 - k * k, lum: 0.55 }); L.push({ c: cerf.pose, x: cerf.x, y: cerf.y, h: cerf.h, a: k, lum: 0.55 });
        }
        attente -= dt;
        if (!passe && attente <= 0) { if (!file.length) file = PASSANTS.slice().sort(() => alea() - 0.5); const p = file.pop(); passe = { p, g: alea() < 0.5, t: 0 }; }
        if (passe) { const p = passe.p; passe.t += dt; const a = passe.t * p.v, x = passe.g ? 1.08 - a : a - 0.08, saut = Math.abs(Math.sin(passe.t * p.pas)) * p.b * p.h, un = (c, h, x2) => L.push({ c, x: x2, y: p.y - saut, h, g: passe.g, a: 1, lum: 0.52 });
          if (L.length < 3) un(p.c, p.h, x); if (p.suite && L.length < 3) un(p.suite.c, p.suite.h, x + (passe.g ? 1 : -1) * p.suite.d); if (a > 1.3) { passe = null; attente = 22 + 34 * alea(); } }
        liste = L; return nouveau;
      },
      get liste() { return liste; }
    };
  }

  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 2.4e6, dprMax: 2 }), canvas = toile.canvas;
    const gl = N.gl(canvas);
    if (!gl) { canvas.remove(); hote.appendChild(N.el('p', 'cr-etiquette', 'Cette expérience a besoin de WebGL 2.')); return { taille() {}, image() {}, actif() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: 'vitre' }), restaurer() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() {} }; }
    let R = CR.vitreRendu.creer(gl), S = null, K = null, perdu = false, detruit = false, pause = false, eveille = true;
    CR.vitreRendu.pret().then(() => { neufFond = true; }); let neufFond = false;
    const v = { cx: 0, cy: 0, z: 1, l: 1, h: 1, W: 1, Hp: 1, k: 1, cadree: false };
    const g = { outil: 'doigt', vitesse: 1, mise: 0.5, jour: 0.5, jourAuto: true, filtres: 0, filtresVoulu: false, a: 0.35, b: 0.35 + Math.PI / 2, lumiere: 0.9, tourne: true, depart: 'aube' };
    const pol = { x: 0, y: 0, r: 300, dep: false };
    let acc = 0, dernierToucher = 0, temps = 0, chaleur = null, repos = 0, J = null, midi = 0, neige = 0.4;
    const alea = N.alea((Math.random() * 1e9) | 0), faune = creerFaune(alea), finesse = () => { const niv = ctx.qualite.niveau, m = niv === 'eco' ? 0.62 : niv === 'beau' ? 1 : 0.85; return borne(Math.max(v.W, v.Hp) / 2048 * 1.25, 0.5, m); };
    const doigts = new Map();
    let demande = 0, mure = Promise.resolve();

    const garde = (window.SOCLE && window.SOCLE.gardeGL) ? window.SOCLE.gardeGL(canvas, {
      perdu() { perdu = true; },
      restaure() { perdu = false; R = CR.vitreRendu.creer(gl); K = null; couche(); K.rebatir(); if (J) J.remonter(); }
    }) : null;

    function couche() { if (K) K.liberer(); K = R.couche(S, finesse()); }
    function neuve(depart, graine, p) {
      const d = DEPARTS[depart] || DEPARTS.aube, D = S ? { l: S.L, h: S.H } : dimensions(v.l, v.h);
      g.depart = DEPARTS[depart] ? depart : 'aube'; seule(); repos = 0; chaleur = null;
      const o = Object.assign({ condense: 0 }, d.p, p);
      if (!S) S = CR.vitreSim.creer({ l: D.l, h: D.h, graine, p: o });
      if (!K) couche();
      /* le givre se calcule à l'écart ; en attendant, la vitre présente continue de vivre */
      const n = ++demande;
      mure = vieillir(S, () => K, { graine, p: o, buee: d.buee, secondes: d.avance }, () => n === demande && !detruit && !perdu).then((ok) => {
        if (!ok) return; cacherCerf(); pol.x = S.L * 0.5; pol.y = S.H * 0.68; pol.r = Math.min(S.L, S.H) * 0.27; ctx.emettre('reglages');
      });
    }
    /* le cerf broute derrière un coin de vitre toujours pris par le givre, dans le premier cadrage */
    function cacherCerf() { const o = vueCourante({ cam: [-MARGE, -MARGE], k: v.Hp / (S.H + 2 * MARGE) }), port = S.L < S.H, f = R.cadre(S, port ? o : vueCourante({ cam: [0, 0], k: v.W / S.L })), y = (0.882 - 0.09 - f.vy) / f.sy, a = port ? 130 : S.L * 0.12, b = port ? 760 : S.L * 0.86; let x = a, mieux = -1;
      /* là où le givre du premier cadrage est le plus serré */
      for (let u = a; u < b; u += 20) { let n = 0; for (let j = -6; j <= 6; j++) for (let i = -7; i <= 7; i++) { const k = ((y + j * 14) / 8 | 0) * S.gl + ((u + i * 13) / 8 | 0); n += Math.min(0.35, S.part[k] || 0); } n *= 0.9 + 0.2 * h01(S.graine + u); if (n > mieux) { mieux = n; x = u; } }
      faune.placer(f.vx + x * f.sx); }
    const h01 = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    function vueDuCerf() { const c = faune.cerf; if (!c) return 0; const f = R.cadre(S, vueCourante()), x = (c.x - f.vx) / f.sx, y = (c.y - c.h * 0.6 - f.vy) / f.sy, T = J ? J.S : S; let n = 0, s2 = 0; for (let j = -5; j <= 5; j++) for (let i = -4; i <= 4; i++) { const a = x + i * 14, b = y + j * 14; if (a < 0 || b < 0 || a >= S.L || b >= S.H) continue; n++; const k = (b / 8 | 0) * T.gl + (a / 8 | 0), w = T.w[(b / 4 | 0) * T.bl + (a / 4 | 0)]; if (T.part[k] < 0.10 && w < 0.12) s2++; } return n > 40 ? s2 / n : 0; }
    function geste(q, a, b, c, d, r, f, bout) { const T = J ? J.S : S; if (q === 'd') T.doigt(a, b, c, d, r, f, bout); else if (q === 's') T.souffler(a, b, r, f); else if (q === 'g') T.semer(a, b); else if (q === 'c') T.chauffer(a, b, r, f); }
    function seule() { if (J) { J.detruire(); J = null; } }
    function jumeler() { J = CR.vitreJumelles({ S, K: () => K, R: () => R, finesse: K.k, hote, ctx, alea }); }

    /* ── cadrage : la vitre couvre l'écran, le cadre de bois affleure ── */
    const MARGE = 46;
    function kmin() { return Math.max(v.W / (S.L + 2 * MARGE), v.Hp / (S.H + 2 * MARGE)); }
    function cadrer() {
      const k0 = kmin(); v.z = borne(v.z, 1, 7); v.k = k0 * v.z; const dl = v.W / v.k / 2, dh = v.Hp / v.k / 2;
      v.cx = borne(v.cx, -MARGE + dl, S.L + MARGE - dl); v.cy = borne(v.cy, -MARGE + dh, S.H + MARGE - dh);
    }
    const cam = () => [v.cx - v.W / v.k / 2, v.cy - v.Hp / v.k / 2];
    const monde = (e) => { const b = canvas.getBoundingClientRect(), c = cam(), s = v.W / b.width; return [c[0] + (e.clientX - b.left) * s / v.k, c[1] + (e.clientY - b.top) * s / v.k]; };
    const parCss = () => v.W / v.l / v.k;              // u par px CSS

    /* ── gestes ── */
    let pince = null;
    function bas(e) {
      if (e.button > 0) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      dernierToucher = temps; const bx = canvas.getBoundingClientRect(), ex = (e.clientX - bx.left) / bx.width * v.l;
      if (J && !J.superpose && J.bas(e.pointerId, ex, J.volet * v.l)) return;
      const p = monde(e), d = { id: e.pointerId, x: p[0], y: p[1], ax: p[0], ay: p[1], x0: p[0], y0: p[1], sx: e.clientX, sy: e.clientY, t: e.timeStamp, tenu: 0, bouge: false, mode: g.outil };
      if (g.filtresVoulu) { const r = Math.hypot(p[0] - pol.x, p[1] - pol.y); if (Math.abs(r - pol.r) < 26 * parCss()) { d.mode = 'tourner'; d.an = Math.atan2(p[1] - pol.y, p[0] - pol.x); } else if (r < pol.r && g.outil === 'regarder') { d.mode = 'filtre'; } }
      if (J && J.enquete) d.mode = J.enquete.phase === 'cherche' ? 'designe' : 'regarder';
      if (d.mode === 'germe') { geste('g', p[0], p[1], 0, 0, 0, 0); ctx.son.jouer('germe', { force: 0.6, pan: p[0] / S.L * 2 - 1 }); ctx.emettre('action'); }
      if (d.mode === 'doigt') ctx.son.jouer('touche', { force: 0.4 });
      doigts.set(e.pointerId, d);
      const L = [...doigts.values()].filter((q) => q.mode === 'regarder'); pince = L.length === 2 ? { d: Math.hypot(L[0].sx - L[1].sx, L[0].sy - L[1].sy), z: v.z } : null;
    }
    function glisse(e) {
      if (J && J.tient) { const b = canvas.getBoundingClientRect(); if (J.glisse(e.pointerId, (e.clientX - b.left) / b.width * v.l, v.l)) { dernierToucher = temps; return; } }
      const d = doigts.get(e.pointerId); if (!d) return; dernierToucher = temps;
      const L = [...doigts.values()].filter((q) => q.mode === 'regarder');
      if (d.mode === 'regarder') {
        const u = parCss(), n = L.length; v.cx -= (e.clientX - d.sx) * u / n; v.cy -= (e.clientY - d.sy) * u / n; d.sx = e.clientX; d.sy = e.clientY;
        if (pince && n === 2) { const m = [(L[0].sx + L[1].sx) / 2, (L[0].sy + L[1].sy) / 2]; zoomer(pince.z * Math.hypot(L[0].sx - L[1].sx, L[0].sy - L[1].sy) / Math.max(20, pince.d), m[0], m[1]); }
        cadrer(); return;
      }
      const p = monde(e);
      if (d.mode === 'filtre') { pol.x = borne(pol.x + p[0] - d.x, 0, S.L); pol.y = borne(pol.y + p[1] - d.y, 0, S.H); }
      if (d.mode === 'tourner') { const a = Math.atan2(p[1] - pol.y, p[0] - pol.x); g.a += a - d.an; g.b += a - d.an; d.an = a; g.tourne = false; }
      d.x = p[0]; d.y = p[1]; if (Math.hypot(p[0] - d.x0, p[1] - d.y0) > 9 * parCss()) d.bouge = true;
    }
    function haut(e) { if (J && J.haut(e.pointerId)) return; const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); pince = null; dernierToucher = temps; if (d.mode === 'designe' && !d.bouge && e.type === 'pointerup' && J) { J.designer(d.x, d.y); if (J.enquete && J.enquete.mien) ctx.vibrer(12); } if (d.mode === 'doigt') { d.fini = true; appuyer(d, 2); ctx.emettre('action'); } if (!doigts.size) { ctx.son.continu('essuie', 0); ctx.son.continu('souffle', 0); } }
    function zoomer(z, x, y) { const b = canvas.getBoundingClientRect(), s = v.W / b.width, c = cam(), px = (x - b.left) * s, py = (y - b.top) * s, wx = c[0] + px / v.k, wy = c[1] + py / v.k; v.z = borne(z, 1, 7); v.k = kmin() * v.z; v.cx = wx - (px - v.W / 2) / v.k; v.cy = wy - (py - v.Hp / 2) / v.k; cadrer(); }
    function roue(e) { e.preventDefault(); zoomer(v.z * Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }
    canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', glisse); canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut); canvas.addEventListener('wheel', roue, { passive: false });

    /* un pas de calcul sous le doigt : posé et immobile il souffle, en mouvement il essuie et fait fondre */
    function appuyer(d, bout) {
      const r = (Math.min(v.l, v.h) > 700 ? 21 : 17) * parCss(), pas = Math.hypot(d.x - d.ax, d.y - d.ay);
      if (pas < 0.35 * parCss()) d.tenu += S.PAS; else d.tenu = Math.max(0, d.tenu - S.PAS * 4);
      geste('d', d.ax, d.ay, d.x, d.y, r, d.bouge ? 3.6 : 0.9, bout || (d.servi ? 0 : 1)); d.servi = true; d.ax = d.x; d.ay = d.y; if (bout) return;
      if (d.tenu > 0.28) { geste('s', d.x, d.y, 0, 0, (38 + 46 * Math.min(1, (d.tenu - 0.28) / 1.6)) * parCss(), 1); d.souffle = true; } else d.souffle = false;
    }

    /* ── la vie propre : au bout d'une minute et demie sans toucher, un filet d'air tiède ou un souffle rouvre une clairière,
       puis le givre revient par ses bords. Rien ne s'interrompt : c'est le même calcul qui continue. ── */
    function vivre() {
      if (J || g.filtresVoulu || temps - dernierToucher < 90) { chaleur = null; return; }
      if (!chaleur) {
        if (temps - repos < 42 || S.vives.length > 1000 || S.couverture() < 0.4) return;
        repos = temps; const c = cam(), l = v.W / v.k, h = v.Hp / v.k, a = alea(), b = alea();
        chaleur = { x: borne(c[0] + l * (0.2 + 0.6 * a), 60, S.L - 60), y: borne(c[1] + h * (0.22 + 0.56 * b), 60, S.H - 60), t: 0, d: a * 6.28, souffle: alea() < 0.45, r: 90 + 90 * alea() };
      }
      const c = chaleur; c.t += S.PAS; repos = temps;
      if (c.souffle) { if (c.t > 2.6) { chaleur = null; return; } geste('s', c.x, c.y, 0, 0, c.r * 0.8, 0.9 * Math.sin(Math.PI * c.t / 2.6)); return; }
      if (c.t > 11) { chaleur = null; return; }
      c.x += Math.cos(c.d) * 0.9; c.y += Math.sin(c.d) * 0.9; c.d += 0.006;
      geste('c', c.x, c.y, 0, 0, c.r, 0.080 * Math.sin(Math.PI * c.t / 11)); if (S.n % 3 === 0) geste('s', c.x, c.y, 0, 0, c.r * 1.1, 0.10);
    }
    /* le jour se lève, puis des nuages passent : la lumière ne se fige pas */
    function lumiere(dt) { if (!g.jourAuto) return; if (!midi) { g.jour = Math.min(1, g.jour + dt * g.vitesse * 0.0016); if (g.jour >= 1) midi = temps; } else g.jour += (0.80 + 0.20 * Math.cos((temps - midi) / 67) - g.jour) * Math.min(1, dt * 0.2); }

    const poele = () => 0.85 + 0.10 * Math.sin(temps * 2.1) + 0.06 * Math.sin(temps * 5.3 + 1) + 0.05 * Math.sin(temps * 11.7);
    function vueCourante(o) { return Object.assign({ cam: cam(), k: v.k, l: v.W, h: v.Hp, jour: g.jour, mise: g.mise, poele: poele(), t: temps, soleil: S.L > S.H ? 0.5 : 0.43, betes: faune.liste, neige: neige, pol: g.filtres > 0.003 ? { x: pol.x, y: pol.y, r: pol.r, force: g.filtres, a: g.a, b: g.b, lum: g.lumiere } : null }, o); }

    const api = {
      taille(l, h, dpr) {
        v.l = l; v.h = h; const t = toile.tailler(l, h, dpr, ctx.qualite.echelle); v.W = t.w; v.Hp = t.h;
        if (!S) { neuve('aube', 1 + (Math.random() * 1e6 | 0)); }
        if (!v.cadree) { v.cx = l < h ? 0 : S.L / 2; v.cy = l < h ? S.H / 2 : S.H * 0.6; v.cadree = true; }
        cadrer(); if (neufFond) neufFond = false;
      },
      image(t, dt) {
        if (!S || perdu || detruit || !eveille) return;
        dt = Math.min(dt, 0.5); temps += dt;
        if (!pause) {
          const rythme = g.vitesse * (J ? J.hate : 1); acc = Math.min(acc + dt * rythme, 0.6 * Math.max(1, rythme)); const t0 = performance.now(), budget = Math.max(9, dt * 250); let n = 0;   // au plus un quart du temps écoulé
          while (acc >= S.PAS && (n < 2 || performance.now() - t0 < budget)) { acc -= S.PAS; if (J && J.fige) continue; n++; for (const d of doigts.values()) if (d.mode === 'doigt') appuyer(d); vivre(); if (!J || J.premierePasse()) S.pas(); if (J) J.pas(); if (S.nt > 60000) K.relever(); if (J && J.S.nt > 60000) J.relever(); }
          lumiere(dt); if (S.n % 1800 === 0) S.tasser();
        } else for (const d of doigts.values()) if (d.mode === 'doigt') { d.ax = d.x; d.ay = d.y; }
        let es = 0, so = 0; for (const d of doigts.values()) { if (d.mode !== 'doigt') continue; if (d.souffle) so = 1; else if (d.bouge) es = 1; } if (doigts.size) { ctx.son.continu('essuie', es * 0.6); ctx.son.continu('souffle', so * 0.7); }
        g.filtres += ((g.filtresVoulu ? 1 : 0) - g.filtres) * Math.min(1, dt * 4); if (g.filtresVoulu && g.tourne && !ctx.reduit) { g.a += dt * 0.09; g.b += dt * 0.09; }
        neige = borne(0.34 + 0.30 * Math.sin(temps / 41) + 0.16 * Math.sin(temps / 13.7), 0, 0.72); if (faune.vivre(pause ? 0 : dt, vueDuCerf())) { ctx.son.jouer('tinte', { force: 0.25 }); ctx.emettre('reglages'); }
        const o = vueCourante(); K.relever(); if (J) J.relever(); if (!J || J.volet > 0) K.viser(o, dt);
        if (J) { J.dessiner(o, dt, K); J.poser(v.l, v.h, (x, y) => [(x - o.cam[0]) * v.k * v.l / v.W, (y - o.cam[1]) * v.k * v.l / v.W], ctx.marges()); } else R.dessiner(K, o);
      },
      actif(o) { eveille = !!o; if (!o) { doigts.clear(); ctx.son.continu('essuie', 0); ctx.son.continu('souffle', 0); } },
      pause(o) { pause = !!o; }, enPause: () => pause,
      recommencer() { neuve(g.depart, (Math.random() * 1e6 | 0) + 1); ctx.emettre('neuf'); },
      regler(cle, x) {
        if (cle === 'froid' || cle === 'humide' || cle === 'poussiere') { S.p[cle] = x / 100; if (cle === 'humide') S.humidifier(); }
        else if (cle === 'vitesse') g.vitesse = x; else if (cle === 'mise') g.mise = 1 - x / 100;
        else if (cle === 'jour') { g.jour = x / 100; g.jourAuto = false; }
        else if (cle === 'croise') { g.b = g.a + x * Math.PI / 180; } else if (cle === 'lumiere') g.lumiere = x / 100; else if (cle === 'tourne') g.tourne = !!x;
        else if (cle === 'rayon') pol.r = x;
      },
      reglages() {
        const L = [
          { cle: 'froid', nom: 'Froid du dehors', type: 'curseur', min: 0, max: 100, pas: 1, valeur: Math.round(S.p.froid * 100), unite: '%', groupe: 'air' },
          { cle: 'humide', nom: 'Humidité de la pièce', type: 'curseur', min: 10, max: 100, pas: 1, valeur: Math.round(S.p.humide * 100), unite: '%', groupe: 'air' },
          { cle: 'poussiere', nom: 'Poussières et rayures (vitre neuve)', type: 'curseur', min: 0, max: 100, pas: 1, valeur: Math.round(S.p.poussiere * 100), unite: '%', groupe: 'air' },
          { cle: 'vitesse', nom: 'Le temps passe', type: 'choix', valeur: g.vitesse, options: [{ id: 0.4, nom: 'Lent' }, { id: 1, nom: 'Normal' }, { id: 3, nom: 'Vite' }, { id: 8, nom: 'Très vite' }], groupe: 'temps' },
          { cle: 'jour', nom: 'Lever du jour', type: 'curseur', min: 0, max: 100, pas: 1, valeur: Math.round(g.jour * 100), unite: '%', groupe: 'lumiere' },
          { cle: 'mise', nom: 'Netteté de la forêt', type: 'curseur', min: 0, max: 100, pas: 1, valeur: Math.round((1 - g.mise) * 100), unite: '%', groupe: 'lumiere' }
        ];
        if (g.filtresVoulu) L.push(
          { cle: 'croise', nom: 'Angle entre les deux filtres', type: 'curseur', min: 0, max: 90, pas: 1, valeur: Math.round((g.b - g.a) * 180 / Math.PI), unite: '°', groupe: 'lumiere' },
          { cle: 'lumiere', nom: 'Lampe derrière les filtres', type: 'curseur', min: 20, max: 160, pas: 1, valeur: Math.round(g.lumiere * 100), unite: '%', groupe: 'lumiere' },
          { cle: 'tourne', nom: 'Les filtres tournent seuls', type: 'bascule', valeur: g.tourne, groupe: 'lumiere' });
        return L;
      },
      prereglages: () => Object.keys(DEPARTS).map((id) => ({ id, nom: DEPARTS[id].nom, phrase: DEPARTS[id].phrase })),
      appliquer(id) { if (!DEPARTS[id]) return; neuve(id, (Math.random() * 1e6 | 0) + 1); g.jour = DEPARTS[id].jour; g.jourAuto = true; ctx.emettre('neuf'); },
      actions: () => (J ? [{ id: 'jumelles', nom: 'Jumelles', actif: true }, { id: 'superposer', nom: 'Superposer', actif: J.superpose }, { id: 'enquete', nom: J.enquete && J.enquete.phase === 'fini' ? 'Autre souffle' : 'Où ai-je soufflé ?', actif: !!J.enquete }, { id: 'neuve', nom: 'Vitre neuve' }] : [{ id: 'filtres', nom: 'Filtres polarisants', actif: g.filtresVoulu }, { id: 'jumelles', nom: 'Jumelles', actif: false }, { id: 'neuve', nom: 'Vitre neuve' }]),
      action(id) {
        if (id === 'jumelles') { if (J) seule(); else { g.filtresVoulu = false; jumeler(); } ctx.emettre('reglages'); return; }
        if (id === 'superposer') { if (J) J.superposer(); ctx.emettre('reglages'); return; }
        if (id === 'enquete') { if (J) { if (J.enquete && J.enquete.phase !== 'fini') { J.recopier(); ctx.emettre('reglages'); } else { const c = cam(); J.enqueter([Math.max(0, c[0]), Math.max(0, c[1]) + v.Hp / v.k * 0.08, Math.min(S.L, c[0] + v.W / v.k), Math.min(S.H, c[1] + v.Hp / v.k * 0.86)]); } } return; }
        if (id === 'filtres') { g.filtresVoulu = !g.filtresVoulu; const c = [v.cx, v.cy]; if (g.filtresVoulu) { pol.r = Math.min(v.W, v.Hp) / v.k * 0.40; pol.x = borne(c[0], pol.r * 0.7, S.L - pol.r * 0.7); pol.y = borne(c[1] + v.Hp / v.k * 0.12, 0, S.H); } ctx.emettre('reglages'); } else if (id === 'neuve') api.recommencer(); },
      outils: () => [{ id: 'regarder', nom: 'Regarder', icone: ICONES.regarder, actif: g.outil === 'regarder' }, { id: 'doigt', nom: 'Souffler, essuyer', icone: ICONES.doigt, actif: g.outil === 'doigt' }, { id: 'germe', nom: 'Poser un germe', icone: ICONES.germe, actif: g.outil === 'germe' }],
      outil(id) { g.outil = id; ctx.emettre('reglages'); },
      legende() {
        if (g.filtresVoulu) return { titre: 'Entre deux filtres', texte: 'La glace dédouble la lumière selon son orientation et son épaisseur. Fais tourner la bague : des grains s’éteignent, d’autres s’allument. L’épaisseur du givre est grossie ici : la vraie est trop mince pour tant de couleurs.' };
        if (J) return J.legende();
        if (faune.decouvert) return { titre: 'Un cerf !', texte: 'Il était là depuis le début, derrière le givre. Il t’a vu.' };
        return { titre: 'La vitre', texte: 'Pose le doigt et garde-le : ton souffle fait fondre le givre et couvre le verre de buée. Puis regarde la glace revenir.' };
      },
      etat: () => ({ v: 1, banc: 'vitre', graine: S.graine, depart: g.depart, givre: S.figer(), jour: g.jour, vue: [v.cx / S.L, v.cy / S.H, v.z] }),
      pretes: () => Promise.all([mure, CR.vitreRendu.pret()]),
      restaurer(e) { if (!e || !S) return; demande++; if (DEPARTS[e.depart]) g.depart = e.depart; if (e.givre) { seule(); if (e.givre.L !== S.L || e.givre.H !== S.H) { S = CR.vitreSim.creer({ l: e.givre.L, h: e.givre.H }); if (S.L !== e.givre.L || S.H !== e.givre.H) return; couche(); } S.reprendre(e.givre); K.rebatir(); repos = temps; } else if (e.graine != null) neuve(e.depart, e.graine); if (e.jour != null) g.jour = e.jour; if (e.vue) { v.cx = e.vue[0] * S.L; v.cy = e.vue[1] * S.H; v.z = e.vue[2]; } cadrer(); },
      async photo(largeur) {
        const l = Math.min(largeur || 1600, 4096), h = Math.round(l * v.Hp / v.W), c = document.createElement('canvas'); c.width = l; c.height = h;
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        K.relever(); const vp = vueCourante({ cible: f, l, h, k: v.k * l / v.W, cam: cam() }); if (J) J.dessiner(vp, 0, K); else R.dessiner(K, vp); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        const d = new Uint8Array(l * h * 4); gl.readPixels(0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
        const x = c.getContext('2d'), im = x.createImageData(l, h); for (let j = 0; j < h; j++) im.data.set(d.subarray((h - 1 - j) * l * 4, (h - j) * l * 4), j * l * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c;
      },
      plaque() { const c = S.carte(448); return N.plaqueCreer({ type: 'givre', nom: 'Givre de la vitre', graine: S.graine, l: 448, h: 448, epaisseur: c.ep, orientation: c.or, age: c.age, etat: api.etat() }); },
      doux(o) { ctx.reduit = !!o; },
      ouvrirSur() {},
      detruire() { detruit = true; seule(); if (K) K.liberer(); if (garde) garde.detruire(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); canvas.remove(); },
      /* pour les essais et les jumelles */
      _: { get S() { return S; }, get K() { return K; }, get J() { return J; }, faune, vueCourante, vueDuCerf, get R() { return R; }, toucher() { dernierToucher = temps; repos = 0; chaleur = null; }, v, g, pol, neuve, cadrer, geste, avancer: (s) => { for (const x of avancer(S, s, K.relever)) void x; } }
    };
    return api;
  }
  CR.bancs.vitre = { id: 'vitre', nom: 'La vitre', phrase: 'Le givre gagne la fenêtre ; ton souffle y laisse sa trace.', creer };

  /* ── la vue réduite du rebord : même calcul, même dessin, sur une petite vitre ── */
  CR.vitreVignette = function (l, h) {
    const canvas = document.createElement('canvas'); canvas.width = Math.round(l); canvas.height = Math.round(h);
    const gl = N.gl(canvas, { preserveDrawingBuffer: true }); if (!gl) throw new Error('WebGL 2 manque');
    let R, S, K, acc = 0, t0 = 0, perdu = false, change = true; const faune = creerFaune(N.alea(77));
    const U = 1280, a = l / h; S = CR.vitreSim.creer({ l: a > 1 ? U : U * a, h: a > 1 ? U / a : U, graine: 20260, p: { froid: 0.6, humide: 0.62, poussiere: 0.4 } });
    const monter = () => { R = CR.vitreRendu.creer(gl); K = R.couche(S, borne(Math.max(canvas.width / S.L, canvas.height / S.H) * 1.3, 0.3, 1)); };
    monter(); let pret = false;
    const mure = vieillir(S, () => K, { graine: 20260, p: {}, secondes: 14 }, () => !perdu).then(() => { pret = change = true; });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; });
    canvas.addEventListener('webglcontextrestored', () => { perdu = false; monter(); K.rebatir(); });
    CR.vitreRendu.pret().then(() => { change = true; });
    const V = {
      canvas, pretes: () => Promise.all([mure, CR.vitreRendu.pret()]),
      image(t, dt) {
        if (perdu || !pret) return false;
        t0 += dt || 0.12; acc = Math.min(acc + (dt || 0.12), 0.2); let n = 0; const d = performance.now();
        while (acc >= S.PAS && performance.now() - d < 2.5) { acc -= S.PAS; S.pas(); n++; }
        /* la petite vitre se rouvre d'elle-même : un filet d'air tiède, puis le givre revient */
        const c = t0 % 75; if (t0 > 60 && c < 7) { S.chauffer(S.L * (0.5 + 0.28 * Math.sin(t0 * 0.02)), S.H * 0.45, 120, 0.05); }
        faune.vivre(dt || 0.12, 0); K.relever(); R.dessiner(K, { cam: [0, 0], k: canvas.width / S.L, l: canvas.width, h: canvas.height, betes: faune.liste, neige: 0.3, jour: 0.45 + 0.5 * Math.min(1, t0 / 400), mise: 0.6, poele: 0.5, t: t0, champ: Math.min(0.94, 0.94 * (S.H / S.L) * 16 / 9), parallaxe: 1, sansGouttes: true });
        return change || n > 0;
      },
      taille(l2, h2) { l2 = Math.round(l2); h2 = Math.round(h2); if (canvas.width !== l2 || canvas.height !== h2) { canvas.width = l2; canvas.height = h2; } },
      detruire() { K.liberer(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
    return V;
  };
})(window.CR);
