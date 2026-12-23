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
  function avancer(S, secondes, relever) { const n = Math.round(secondes / S.PAS); for (let i = 0; i < n; i++) { S.pas(); if (S.nt > 60000) relever(); } relever(); }

  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 2.4e6, dprMax: 2 }), canvas = toile.canvas;
    const gl = N.gl(canvas);
    if (!gl) { canvas.remove(); hote.appendChild(N.el('p', 'cr-etiquette', 'Cette expérience a besoin de WebGL 2.')); return { taille() {}, image() {}, actif() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: 'vitre' }), restaurer() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() {} }; }
    let R = CR.vitreRendu.creer(gl), S = null, K = null, perdu = false, detruit = false, pause = false, eveille = true;
    CR.vitreRendu.pret().then(() => { neufFond = true; }); let neufFond = false;
    const v = { cx: 0, cy: 0, z: 1, l: 1, h: 1, W: 1, Hp: 1, k: 1, cadree: false };
    const g = { outil: 'doigt', vitesse: 1, mise: 0.5, jour: 0.5, jourAuto: true, filtres: 0, filtresVoulu: false, a: 0.35, b: 0.35 + Math.PI / 2, lumiere: 0.9, tourne: true, depart: 'aube' };
    const pol = { x: 0, y: 0, r: 300, dep: false };
    let acc = 0, dernierToucher = 0, temps = 0, tirer = 1, chaleur = null, journal = [];
    const doigts = new Map();

    const garde = (window.SOCLE && window.SOCLE.gardeGL) ? window.SOCLE.gardeGL(canvas, {
      perdu() { perdu = true; },
      restaure() { perdu = false; R = CR.vitreRendu.creer(gl); const e = api.etat(); K = null; reconstruire(e); }
    }) : null;

    function couche() { if (K) K.liberer(); const niv = ctx.qualite.niveau, m = niv === 'eco' ? 0.62 : niv === 'beau' ? 1 : 0.85; const kd = Math.max(v.W, v.Hp) / 2048 * 1.25; K = R.couche(S, borne(kd, 0.5, m)); }
    function neuve(depart, graine, p) {
      const d = DEPARTS[depart] || DEPARTS.aube, D = S ? { l: S.L, h: S.H } : dimensions(v.l, v.h);
      g.depart = DEPARTS[depart] ? depart : 'aube'; journal = [];
      const o = Object.assign({ condense: 0 }, d.p, p);
      if (!S) S = CR.vitreSim.creer({ l: D.l, h: D.h, graine, p: o }); else { Object.assign(S.p, o); S.neuf(graine); }
      if (!K) couche();
      if (d.buee) embuer(d.buee);
      avancer(S, d.avance, K.relever);
      pol.x = S.L * 0.5; pol.y = S.H * 0.68; pol.r = Math.min(S.L, S.H) * 0.27;
    }
    function embuer(q) { for (let j = 0; j < S.bh; j++) for (let i = 0; i < S.bl; i++) { const x = i / S.bl, y = j / S.bh, b = Math.sin(x * 9 + S.graine) * Math.sin(y * 7 + x * 3); S.w[j * S.bl + i] = q * borne(0.55 + 0.45 * b + 0.3 * y, 0, 1.1); } S.buee = true; S.avaitBuee = true; }
    function reconstruire(e) {                         // même graine, mêmes gestes aux mêmes instants
      const d = DEPARTS[e.depart] || DEPARTS.aube; g.depart = e.depart; Object.assign(S.p, { condense: 0 }, d.p, e.p || {}); S.neuf(e.graine); if (!K) couche(); if (d.buee) embuer(d.buee);
      const J = e.journal || []; journal = J.slice(); let i = 0; const fin = Math.min(e.n || 0, 30 * 900);
      while (S.n < fin) { while (i < J.length && J[i][0] <= S.n) jouer(J[i++]); S.pas(); if (S.nt > 60000 || S.contacts.length > 400) K.relever(); }
      K.relever();
    }
    function jouer(e) { const [, q, a, b, c, d, r, f] = e; if (q === 'd') S.doigt(a, b, c, d, r, f); else if (q === 's') S.souffler(a, b, r, f); else if (q === 'g') S.semer(a, b); else if (q === 'c') S.chauffer(a, b, r, f); }
    function geste(q, a, b, c, d, r, f) { const e = [S.n, q, Math.round(a), Math.round(b), Math.round(c), Math.round(d), Math.round(r), +(+f).toFixed(3)]; if (journal.length < 20000) journal.push(e); jouer(e); }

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
      dernierToucher = temps; const p = monde(e), d = { id: e.pointerId, x: p[0], y: p[1], ax: p[0], ay: p[1], x0: p[0], y0: p[1], sx: e.clientX, sy: e.clientY, t: e.timeStamp, tenu: 0, bouge: false, mode: g.outil };
      if (g.filtresVoulu) { const r = Math.hypot(p[0] - pol.x, p[1] - pol.y); if (Math.abs(r - pol.r) < 26 * parCss()) { d.mode = 'tourner'; d.an = Math.atan2(p[1] - pol.y, p[0] - pol.x); } else if (r < pol.r && g.outil === 'regarder') { d.mode = 'filtre'; } }
      if (d.mode === 'germe') { geste('g', p[0], p[1], 0, 0, 0, 0); ctx.son.jouer('germe', { force: 0.6, pan: p[0] / S.L * 2 - 1 }); ctx.emettre('action'); }
      if (d.mode === 'doigt') ctx.son.jouer('touche', { force: 0.4 });
      doigts.set(e.pointerId, d);
      const L = [...doigts.values()].filter((q) => q.mode === 'regarder'); pince = L.length === 2 ? { d: Math.hypot(L[0].sx - L[1].sx, L[0].sy - L[1].sy), z: v.z } : null;
    }
    function glisse(e) {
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
    function haut(e) { const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId); pince = null; dernierToucher = temps; if (d.mode === 'doigt') { d.fini = true; if (!d.servi) appuyer(d); ctx.emettre('action'); } if (!doigts.size) { ctx.son.continu('essuie', 0); ctx.son.continu('souffle', 0); } }
    function zoomer(z, x, y) { const b = canvas.getBoundingClientRect(), s = v.W / b.width, c = cam(), px = (x - b.left) * s, py = (y - b.top) * s, wx = c[0] + px / v.k, wy = c[1] + py / v.k; v.z = borne(z, 1, 7); v.k = kmin() * v.z; v.cx = wx - (px - v.W / 2) / v.k; v.cy = wy - (py - v.Hp / 2) / v.k; cadrer(); }
    function roue(e) { e.preventDefault(); zoomer(v.z * Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }
    canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', glisse); canvas.addEventListener('pointerup', haut); canvas.addEventListener('pointercancel', haut); canvas.addEventListener('wheel', roue, { passive: false });

    /* un pas de calcul sous le doigt : posé et immobile il souffle, en mouvement il essuie et fait fondre */
    function appuyer(d) {
      const r = 13 * parCss(), pas = Math.hypot(d.x - d.ax, d.y - d.ay); d.servi = true;
      if (pas < 0.35 * parCss()) d.tenu += S.PAS; else d.tenu = Math.max(0, d.tenu - S.PAS * 4);
      geste('d', d.ax, d.ay, d.x, d.y, r, d.bouge ? 2.4 : 0.8); d.ax = d.x; d.ay = d.y;
      if (d.tenu > 0.28) { geste('s', d.x, d.y, 0, 0, (34 + 46 * Math.min(1, (d.tenu - 0.28) / 1.6)) * parCss(), 1); d.souffle = true; } else d.souffle = false;
    }

    /* ── la vie propre : l'aube monte, le poêle respire, un filet d'air tiède rouvre une clairière de temps en temps ── */
    function vivre() {
      if (temps - dernierToucher < 25 || g.filtresVoulu) { chaleur = null; return; }
      if (!chaleur) { if (S.vives.length > 260 || (S.n % 1500) !== 0) return; const a = S.n * 0.61; chaleur = { x: S.L * (0.5 + 0.3 * Math.sin(a)), y: S.H * (0.45 + 0.28 * Math.cos(a * 1.7)), t: 0, d: a * 3 }; }
      const c = chaleur; c.t += S.PAS; c.x += Math.cos(c.d) * 1.1; c.y += Math.sin(c.d) * 1.1; c.d += 0.006;
      if (c.t > 9) { chaleur = null; return; }
      geste('c', c.x, c.y, 0, 0, 130, 0.075 * Math.sin(Math.PI * c.t / 9));
      if (S.n % 3 === 0) geste('s', c.x, c.y, 0, 0, 150, 0.12);
    }

    const poele = () => 0.85 + 0.10 * Math.sin(temps * 2.1) + 0.06 * Math.sin(temps * 5.3 + 1) + 0.05 * Math.sin(temps * 11.7);
    function vueCourante(o) { return Object.assign({ cam: cam(), k: v.k, l: v.W, h: v.Hp, jour: g.jour, mise: g.mise, poele: poele(), t: temps, soleil: S.L > S.H ? 0.5 : 0.43, pol: g.filtres > 0.003 ? { x: pol.x, y: pol.y, r: pol.r, force: g.filtres, a: g.a, b: g.b, lum: g.lumiere } : null }, o); }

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
          acc = Math.min(acc + dt * g.vitesse, 0.6 * Math.max(1, g.vitesse)); const t0 = performance.now(), budget = Math.max(9, dt * 250); let n = 0;   // au plus un quart du temps écoulé
          while (acc >= S.PAS && (n < 2 || performance.now() - t0 < budget)) { acc -= S.PAS; n++; for (const d of doigts.values()) if (d.mode === 'doigt') appuyer(d); vivre(); S.pas(); }
          if (g.jourAuto) g.jour = Math.min(1, g.jour + dt * g.vitesse * 0.0016);
        } else for (const d of doigts.values()) if (d.mode === 'doigt') { d.ax = d.x; d.ay = d.y; }
        let es = 0, so = 0; for (const d of doigts.values()) { if (d.mode !== 'doigt') continue; if (d.souffle) so = 1; else if (d.bouge) es = 1; } if (doigts.size) { ctx.son.continu('essuie', es * 0.6); ctx.son.continu('souffle', so * 0.7); }
        g.filtres += ((g.filtresVoulu ? 1 : 0) - g.filtres) * Math.min(1, dt * 4); if (g.filtresVoulu && g.tourne && !ctx.reduit) { g.a += dt * 0.09; g.b += dt * 0.09; }
        K.relever(); R.dessiner(K, vueCourante());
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
      actions: () => [{ id: 'filtres', nom: 'Filtres polarisants', actif: g.filtresVoulu }, { id: 'neuve', nom: 'Vitre neuve' }],
      action(id) { if (id === 'filtres') { g.filtresVoulu = !g.filtresVoulu; const c = [v.cx, v.cy]; if (g.filtresVoulu) { pol.r = Math.min(v.W, v.Hp) / v.k * 0.40; pol.x = borne(c[0], pol.r * 0.7, S.L - pol.r * 0.7); pol.y = borne(c[1] + v.Hp / v.k * 0.12, 0, S.H); } ctx.emettre('reglages'); } else if (id === 'neuve') api.recommencer(); },
      outils: () => [{ id: 'regarder', nom: 'Regarder', icone: ICONES.regarder, actif: g.outil === 'regarder' }, { id: 'doigt', nom: 'Souffler, essuyer', icone: ICONES.doigt, actif: g.outil === 'doigt' }, { id: 'germe', nom: 'Poser un germe', icone: ICONES.germe, actif: g.outil === 'germe' }],
      outil(id) { g.outil = id; ctx.emettre('reglages'); },
      legende() {
        if (g.filtresVoulu) return { titre: 'Entre deux filtres', texte: 'La glace dédouble la lumière selon son orientation et son épaisseur. Fais tourner la bague : des grains s’éteignent, d’autres s’allument.' };
        return { titre: 'La vitre', texte: 'Pose le doigt et garde-le : ton souffle fait fondre le givre et couvre le verre de buée. Puis regarde la glace revenir.' };
      },
      etat: () => ({ v: 1, banc: 'vitre', graine: S.graine, depart: g.depart, p: Object.assign({}, S.p), n: S.n, journal: journal.slice(), jour: g.jour, vue: [v.cx / S.L, v.cy / S.H, v.z] }),
      restaurer(e) { if (!e || !S) return; if (e.graine != null) reconstruire(Object.assign({ depart: 'aube', n: DEPARTS.aube.avance * 30 }, e)); if (e.jour != null) g.jour = e.jour; if (e.vue) { v.cx = e.vue[0] * S.L; v.cy = e.vue[1] * S.H; v.z = e.vue[2]; } cadrer(); },
      async photo(largeur) {
        const l = Math.min(largeur || 1600, 4096), h = Math.round(l * v.Hp / v.W), c = document.createElement('canvas'); c.width = l; c.height = h;
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        K.relever(); R.dessiner(K, vueCourante({ cible: f, l, h, k: v.k * l / v.W })); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        const d = new Uint8Array(l * h * 4); gl.readPixels(0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
        const x = c.getContext('2d'), im = x.createImageData(l, h); for (let j = 0; j < h; j++) im.data.set(d.subarray((h - 1 - j) * l * 4, (h - j) * l * 4), j * l * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c;
      },
      plaque() { const c = S.carte(512); return N.plaqueCreer({ type: 'givre', nom: 'Givre de la vitre', graine: S.graine, l: 512, h: 512, epaisseur: c.ep, orientation: c.or, age: c.age, etat: api.etat() }); },
      doux(o) { ctx.reduit = !!o; },
      ouvrirSur() {},
      detruire() { detruit = true; if (K) K.liberer(); if (garde) garde.detruire(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); canvas.remove(); },
      /* pour les essais et les jumelles */
      _: { get S() { return S; }, get K() { return K; }, R, v, g, pol, neuve, cadrer, geste, avancer: (s) => { avancer(S, s, K.relever); } }
    };
    return api;
  }
  CR.bancs.vitre = { id: 'vitre', nom: 'La vitre', phrase: 'Le givre gagne la fenêtre ; ton souffle y laisse sa trace.', creer };

  /* ── la vue réduite du rebord : même calcul, même dessin, sur une petite vitre ── */
  CR.vitreVignette = function (l, h) {
    const canvas = document.createElement('canvas'); canvas.width = Math.round(l); canvas.height = Math.round(h);
    const gl = N.gl(canvas, { preserveDrawingBuffer: true }); if (!gl) throw new Error('WebGL 2 manque');
    let R, S, K, acc = 0, t0 = 0, perdu = false, change = true;
    const U = 1280, a = l / h; S = CR.vitreSim.creer({ l: a > 1 ? U : U * a, h: a > 1 ? U / a : U, graine: 20260, p: { froid: 0.6, humide: 0.62, poussiere: 0.4 } });
    const monter = () => { R = CR.vitreRendu.creer(gl); K = R.couche(S, borne(Math.max(canvas.width / S.L, canvas.height / S.H) * 1.3, 0.3, 1)); };
    monter(); avancer(S, 14, K.relever);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; });
    canvas.addEventListener('webglcontextrestored', () => { perdu = false; monter(); S.neuf(20260); avancer(S, 30, K.relever); });
    CR.vitreRendu.pret().then(() => { change = true; });
    const V = {
      canvas,
      image(t, dt) {
        if (perdu) return false;
        t0 += dt || 0.12; acc = Math.min(acc + (dt || 0.12), 0.2); let n = 0; const d = performance.now();
        while (acc >= S.PAS && performance.now() - d < 2.5) { acc -= S.PAS; S.pas(); n++; }
        /* la petite vitre se rouvre d'elle-même : un filet d'air tiède, puis le givre revient */
        const c = t0 % 75; if (t0 > 60 && c < 7) { S.chauffer(S.L * (0.5 + 0.28 * Math.sin(t0 * 0.02)), S.H * 0.45, 120, 0.05); }
        K.relever(); R.dessiner(K, { cam: [0, 0], k: canvas.width / S.L, l: canvas.width, h: canvas.height, jour: 0.45 + 0.5 * Math.min(1, t0 / 400), mise: 0.6, poele: 0.5, t: t0, champ: Math.min(0.94, 0.94 * (S.H / S.L) * 16 / 9), parallaxe: 1, sansGouttes: true });
        return change || n > 0;
      },
      taille(l2, h2) { l2 = Math.round(l2); h2 = Math.round(h2); if (canvas.width !== l2 || canvas.height !== h2) { canvas.width = l2; canvas.height = h2; } },
      detruire() { K.liberer(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
    V.image(0, 0.12);
    return V;
  };
})(window.CR);
