/* Le Cristal · le banc « jardin » : le bismuth qui se construit dans son creuset, et le verre au bout du fil.
   Une seule toile, deux dessins ; le temps de chacun avance à pas bornés, quel que soit le rythme de l'écran. */
(function (CR) {
  'use strict';
  const borne = (v, a, b) => (v < a ? a : v > b ? b : v), doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const IC = {
    lampe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6h5.4c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3z"/></svg>',
    chaud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3c1 3.500 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.700 2.200C10.500 8 11 5 12 3z"/></svg>',
    semer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"><path d="M12 3l7 6-3 10H8L5 9z M5 9h14M12 3l-3 6 3 10 3-10z"/></svg>'
  };
  const N_FIN = 48, T_POUSSE = 56, T_VIDE = 5;       // marches, puis secondes à vitesse 1
  const VUES = { bismuth: { az: 0.06, el: 0.46, zoom: 1 }, pres: { az: 0.20, el: 0.74, zoom: 0.36 }, verre: { az: 0.12, el: 0.20, zoom: 1 }, trois: { az: 0.0, el: 0.31, zoom: 1 } };
  /* trois verres : en rang si l'écran est large, serrés en triangle s'il est haut */
  const RANG = [[-2.35, 0.1], [0, 0.35], [2.35, 0.1]], TRIANGLE = [[-1.12, 0.75], [1.12, 0.35], [-0.05, -1.62]], ORDRE = ['alun', 'cuivre', 'sel'];

  function creer(hote, ctx) {
    const V = window.VGL, toile = CR.noyau.toile(hote, { budget: 1.5e6, dprMax: 1.6 }), canvas = toile.canvas;
    let C = CR.noyau.differer(V.creer(canvas, { alpha: false, antialias: false, depth: false, preserve: true /* au repos, une image sur trois seulement est redessinée : la coquille doit pouvoir copier la toile à tout moment */, nom: 'cristal jardin', perdu() { rb = rj = null; }, restaure() { naitre(); } }));
    if (!C) { hote.appendChild(CR.noyau.el('p', 'cr-etiquette', 'Cette vue demande WebGL 2.')); }
    let mort = false;
    const lues = Promise.all([CR.noyau.image('vitre-foret'), CR.noyau.image('jardin-bois')]).then(([a, b]) => { foret = a; bois = b; const R = rj || rb; if (R && C && !C.perdu) R.images(a, b); });
    let rb = null, rj = null, foret = null, bois = null, L = 390, H = 844, D = 1, w = 2, h = 2, eveille = true, enPause = false, change = true;
    let mode = 'bismuth', trois = false, pres = false, soir = false, outil = 'lampe', vitesse = 1, expo = 1, flou = 1;
    let amas = null, T = 0, T0 = 0, phase = 'refroid', tp = 0, graine = 3, verres = {}, sel = 'cuivre';
    let az = 0, el = 0, zoom = 1, azC = 0, elC = 0, zoomC = 1, calme = 9, temps = 0, douxM = !!ctx.reduit;
    const lampe = { x: 0.35, y: 0.6, f: 0, fc: 0 };
    const niveau = () => (ctx.qualite && ctx.qualite.niveau === 'eco' ? 'eco' : 'normal');
    function naitre() { if (!C) return; if (mode === 'verre') { rj = new CR.jardinRendu.Rendu(C, niveau()); rj.images(foret, bois); } else { rb = new CR.bismuthRendu.Rendu(C, niveau()); rb.images(foret, bois); } change = true; }
    function lacher() { if (C && !C.perdu && (rb || rj)) C.toutLiberer(); rb = rj = null; change = true; }
    const cadrer = (net) => { const v = VUES[mode === 'verre' ? (trois ? 'trois' : 'verre') : pres ? 'pres' : 'bismuth']; azC = v.az; elC = v.el; zoomC = v.zoom; if (net) { az = azC; el = elC; zoom = zoomC; } };
    /* le dessin du moment ; la première fois il se monte à l'écart (table des couleurs, cristaux, programmes), sans figer l'image : null en attendant */
    let chantier = null;
    function rendu() {
      if (!C || C.perdu) return null; const R = mode === 'verre' ? rj : rb; if (R) return R.enAttente ? null : R;
      if (!chantier) chantier = (async () => {
        const N = CR.noyau, m = mode; await lues;
        if (m === 'verre') await N.parTranches((function* () { for (const x of trois ? ORDRE : [sel]) { unVerre(x); yield; } })()); else await N.parTranches(CR.bismuth.filmPeuAPeu());
        if (mort || !C || C.perdu || rb || rj || m !== mode) return;
        N.ecart = true; try { naitre(); } finally { N.ecart = false; }
        const R2 = rb || rj; R2.enAttente = true; await N.compiles(); R2.enAttente = false; change = true;
      })().catch((e) => console.error(e)).finally(() => { chantier = null; });
      return null;
    }
    const GRAINES = { cuivre: 2, alun: 3, sel: 4 };
    const unVerre = (x) => verres[x] || (verres[x] = (() => { const v = new CR.jardinCroissance.Verre(x, GRAINES[x]); v.avancer(x === 'sel' ? 4 : 5.5); return v; })()), verre = () => unVerre(sel);
    const rangs = () => (L > H * 1.15 ? RANG : TRIANGLE), poses = () => (trois ? ORDRE.map((x, i) => ({ sel: x, verre: unVerre(x), x: rangs()[i][0], z: rangs()[i][1] })) : [{ sel, verre: verre(), x: 0, z: 0 }]);

    /* le bismuth : pousse → vidange → refroidit → (longtemps après) refond */
    function departBismuth(n, p) { amas = new CR.bismuth.Amas(graine); amas.avancer(n); phase = p; tp = 0; if (p === 'refroid') { T = 14; T0 = 0; tp = 14 - T_VIDE; } else { T = 0; T0 = 1e6; } }
    departBismuth(N_FIN, 'refroid');
    const niveauBain = () => (phase === 'pousse' ? 0.36 - 0.24 * Math.min(1, amas.n / N_FIN) : phase === 'vide' ? 0.12 - 0.22 * doux(0, T_VIDE, tp) : phase === 'refroid' ? -0.10 : -0.10 + 0.46 * doux(0, 9, tp));
    function vivreBismuth(dt) {
      const p = dt * vitesse; tp += p; T += p;
      if (phase === 'pousse') { amas.enfonce = 0; amas.avancer(Math.min(1.5, p * N_FIN / T_POUSSE)); if (amas.n >= N_FIN) { phase = 'vide'; tp = 0; T0 = T; ctx.son.jouer('metal', { force: 0.4 }); ctx.emettre('reglages'); } }
      else if (phase === 'vide') { if (tp > T_VIDE) { phase = 'refroid'; tp = 0; } }
      else if (phase === 'refroid') { if (tp > 200 && calme > 60 && !douxM) refondre(); }
      else if (phase === 'fond') { amas.enfonce = 2.6 * doux(1, 11, tp); if (tp > 11) { graine = (graine * 16807 + 11) % 2147483647; departBismuth(1.2, 'pousse'); ctx.emettre('reglages'); } }
    }
    function refondre() { if (phase === 'fond') return; phase = 'fond'; tp = 0; ctx.emettre('reglages'); }

    const tenus = new Map();
    /* l'œil */
    function vue() {
      const m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, a = L / H, dec = [0, (m.bas - m.haut) / H * 0.7];
      if (mode === 'verre') {
        const fov = 0.52, large = trois ? (a > 1.15 ? 7.4 : 4.35) : 2.9, haut = trois ? 4.3 : 3.7, d = zoom * Math.max(haut / (2 * Math.tan(fov / 2)), large / (2 * Math.tan(fov / 2) * a) + (trois ? 0.6 : 0)), c = trois ? [0, 0.95, 0] : [0, 1.16 - 0.1 * doux(0.9, 0.5, zoom), 0];
        return { vue: { oeil: oeil(c, d), cible: c, fov, decalage: dec, foyer: d - (trois ? 0.9 : 0.35) }, d };
      }
      const fov = 0.60, d = zoom * Math.max(6.4 / (2 * Math.tan(fov / 2)), 4.65 / (2 * Math.tan(fov / 2) * a)), k = doux(0.95, 0.5, zoom), c = [0.05 * k, 0.42 + 0.62 * k, 0.05 + 0.15 * k];
      return { vue: { oeil: oeil(c, d), cible: c, fov, decalage: dec, foyer: d - 1.1 + 0.5 * k }, d };
    }
    const oeil = (c, d) => [c[0] + d * Math.cos(el) * Math.sin(az), c[1] + d * Math.sin(el), c[2] + d * Math.cos(el) * Math.cos(az)];
    function options(dt) {
      const v = vue(), bouge = calme < 0.6; lampe.f += (lampe.fc - lampe.f) * 0.12;
      const vie = douxM ? 0 : temps, lx = lampe.fc > 0.5 ? lampe.x : 0.25 + 0.55 * Math.sin(vie * 0.23), ly = lampe.fc > 0.5 ? lampe.y : 0.55 + 0.25 * Math.sin(vie * 0.31 + 1);
      const f = 0.35 + 0.65 * lampe.f, coul = soir ? [1.0, 0.72, 0.42] : [1.0, 0.86, 0.68], base = { vue: v.vue, soir, expo: expo * (soir ? 1.45 : 0.95), repos: repos(), t: temps,
        alpha: borne(1 - Math.exp(-(dt || 0.033) / (bouge || (mode !== 'verre' && phase === 'fond') ? 0.09 : mode !== 'verre' && phase === 'pousse' ? 0.20 : 0.32)), 0.05, 0.6) };
      if (mode === 'verre') return Object.assign(base, { verres: poses(), flou: trois ? 3 : 3.3, expo: expo * (soir ? 1.7 : 1), pupille: 0.045 * flou * zoom, lampe: [lx * 2.4, 0.5 + ly * 2.2, 1.9, 0], lampeC: coul.map((c) => c * 9 * f) });
      const r = v.vue, dx = Math.cos(az) * lx * 1.5, dz = -Math.sin(az) * lx * 1.5, b = [dx + Math.sin(az) * 0.55, 0.55 + ly * 0.9, dz + Math.cos(az) * 0.55], n = Math.hypot(...b);
      return Object.assign(base, { amas, bain: { y: niveauBain(), r: CR.bismuth.CREUSET, fige: phase === 'refroid' ? doux(2, 16, tp) : phase === 'fond' ? 1 - doux(0, 4, tp) : 0, bord: 0.5 }, temps: [phase === 'pousse' ? 0 : T, phase === 'pousse' ? 1e5 : T0, T_VIDE, 2.2], oxyde: phase === 'fond' ? 1 - doux(0, 8, tp) : 1,
        pupille: 0.055 * flou * zoom, lampe: [b[0] / n, b[1] / n, b[2] / n, 0.984], lampeC: coul.map((c) => c * 6.5 * f) });
    }
    /* rien ne bouge plus : on garde l'image (voir la « suite » du rendu) */
    const repos = () => calme > 2.2 && !tenus.size && Math.abs(azC - az) + Math.abs(elC - el) + Math.abs(zoomC - zoom) < 1e-3 && lampe.f < 0.03 && (mode === 'verre' ? !chute : enPause || (phase === 'refroid' && tp > 18));
    let chute = false;
    function mesurer() { const k = toile.tailler(L, H, D, ctx.qualite ? ctx.qualite.echelle : 1); w = k.w; h = k.h; change = false; }
    function image(t, dt) {
      if (!eveille || !C || C.perdu) return; const R = rendu(); if (!R || !R.programmesSains) return; if (change) mesurer(); const q = R.niveau === 'eco' ? 0.75 : 1; R.taille(Math.round(w * q), Math.round(h * q));   // éco : calculé plus petit, agrandi au tirage
      dt = Math.min(0.5, dt || 0); temps += dt; calme += dt;
      if (!enPause) { if (mode === 'verre') { chute = false; for (const q of poses()) { q.verre.avancer(Math.min(0.12, dt * vitesse / 32)); if (q.verre.tomber(dt)) chute = true; } } else vivreBismuth(dt); }
      const k = 1 - Math.exp(-dt * 5);
      az += (azC - az) * k; el += (elC - el) * k; zoom += (zoomC - zoom) * k; R.dessiner(options(dt));
    }

    /* les gestes : un doigt porte la lampe et tourne la pièce ; deux doigts approchent */
    let ecart = 0, appui = null;
    const poser = (e) => { const r = canvas.getBoundingClientRect(); lampe.x = (e.clientX - r.left) / r.width * 2 - 1; lampe.y = 1 - (e.clientY - r.top) / r.height; };
    const bas = (e) => { tenus.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } poser(e); if (tenus.size === 1) appui = [e.clientX, e.clientY, e.timeStamp]; else appui = null; lampe.fc = 1; calme = 0; if (tenus.size === 2) { const p = [...tenus.values()]; ecart = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); } };
    const va = (e) => {
      const a = tenus.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; tenus.set(e.pointerId, [e.clientX, e.clientY]); calme = 0; poser(e);
      if (tenus.size === 1) { azC -= dx / Math.min(L, H) * 2.4; elC = borne(elC + dy / Math.min(L, H) * 1.8, mode === 'verre' ? 0.03 : 0.27, mode === 'verre' ? 0.75 : 1.25); if (mode === 'verre') azC = borne(azC, -0.75, 0.75); if (outil === 'chaud') chauffer(0.04); }
      else if (tenus.size === 2) { const p = [...tenus.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (ecart > 10 && d > 10) zoomC = borne(zoomC * ecart / d, 0.3, 1.35); ecart = d; }
    };
    const fin = (e) => {
      if (!tenus.delete(e.pointerId)) return; if (appui && e.type === 'pointerup' && !tenus.size && Math.hypot(e.clientX - appui[0], e.clientY - appui[1]) < 12 && e.timeStamp - appui[2] < 450) toucher(e); if (!tenus.size) lampe.fc = 0; calme = 0; };
    const roue = (e) => { e.preventDefault(); zoomC = borne(zoomC * Math.exp(e.deltaY * 0.001), 0.3, 1.35); calme = 0; };
    /* un toucher bref : semer, ou aller voir un verre de près */
    function rayon(e) {
      const q = canvas.getBoundingClientRect(), v = vue().vue, c = CR.bismuthRendu.camera(Object.assign({ aspect: L / H }, v)), u = ((e.clientX - q.left) / q.width * 2 - 1 - c.ch[2]) * c.ch[0], w = (1 - (e.clientY - q.top) / q.height * 2 - c.ch[3]) * c.ch[1], d = [0, 1, 2].map((i) => c.avant[i] + c.droite[i] * u + c.haut[i] * w), n = Math.hypot(...d);
      return { o: c.oeil, d: d.map((x) => x / n) };
    }
    function toucher(e) {
      const y = rayon(e);
      if (mode === 'verre') {
        let mieux = null; for (const q of poses()) { const ox = y.o[0] - q.x, oz = y.o[2] - q.z, a = y.d[0] ** 2 + y.d[2] ** 2, b = ox * y.d[0] + oz * y.d[2], D = b * b - a * (ox * ox + oz * oz - 1); if (D <= 0) continue; const t = -b / a, h = y.o[1] + y.d[1] * t; if (h > 0 && h < 2.7 && (!mieux || t < mieux.t)) mieux = { q, t, x: ox + y.d[0] * t, z: oz + y.d[2] * t, h }; }
        if (!mieux) return;
        if (outil === 'semer') { if (mieux.h > mieux.q.verre.niveau + 0.12) { ctx.toast('Touche dans l’eau pour y laisser tomber un germe.'); return; } mieux.q.verre.semer(mieux.x, mieux.h, mieux.z); ctx.son.jouer('eau', { force: 0.35 }); setTimeout(() => { if (C) ctx.son.jouer('verre', { force: 0.25 }); }, 1500); ctx.emettre('action'); }
        else if (trois && outil === 'lampe') { sel = mieux.q.sel; trois = false; if (rj) rj.neuf = true; cadrer(true); zoom = 1.5; ctx.son.jouer('verre', { force: 0.3 }); ctx.emettre('reglages'); }
      } else if (outil === 'semer') {
        if (phase !== 'pousse') { ctx.toast(phase === 'refroid' ? 'Le métal a figé. Fais-le refondre pour semer.' : 'Encore un instant.'); return; }
        const t = (niveauBain() - y.o[1]) / y.d[1]; if (t > 0 && amas.semer(y.o[0] + y.d[0] * t, y.o[2] + y.d[2] * t)) { ctx.son.jouer('metal', { force: 0.25 }); ctx.emettre('action'); } else ctx.toast('Il n’y a plus de place pour un germe ici.');
      }
    }
    function chauffer(x) { if (mode === 'verre') { const v = verre(); v.T = borne(v.T + x * 12, 8, 45); ctx.emettre('reglages'); } }
    canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', va); canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin); canvas.addEventListener('wheel', roue, { passive: false });
    const oubli = ctx.qualite && ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { change = true; const R = rb || rj; if (R && R.niveau !== niveau()) lacher(); }) : null;

    function aller(m) { if (m === mode) return; mode = m; lacher(); pres = false; if (m !== 'verre' && outil === 'chaud') outil = 'lampe'; change = true; cadrer(true); ctx.emettre('reglages'); }
    cadrer(true);

    const DEPARTS = [
      { id: 'naissance', nom: 'Bain de métal', phrase: 'Le bismuth fondu refroidit. Les premières marches sortent.' }, { id: 'argent', nom: 'Sorti du bain', phrase: 'Le métal est nu, argenté. Regarde les couleurs venir.' },
      { id: 'arcenciel', nom: 'Escaliers arc-en-ciel', phrase: 'Chaque teinte est une épaisseur d’oxyde.' },
      { id: 'trois', nom: 'Trois verres', phrase: 'Le cuivre, l’alun, le sel : trois façons de se ranger.' }, { id: 'cuivre', nom: 'Sulfate de cuivre', phrase: 'Un germe bleu au bout d’un fil, en quelques jours.' }, { id: 'alun', nom: 'Alun', phrase: 'Une double pyramide transparente.' }, { id: 'sel', nom: 'Sel de cuisine', phrase: 'Des cubes creusés en escalier, quand l’eau part vite.' }];
    const inst = {
      taille(l, ht, d) { L = l; H = ht; D = d; change = true; if (!w || w < 3) mesurer(); },
      image, pretes: () => { rendu(); return chantier; }, actif(o) { eveille = !!o; }, pause(o) { enPause = !!o; }, enPause: () => enPause, doux(o) { douxM = !!o; },
      recommencer() { if (mode === 'verre') { GRAINES[sel] = GRAINES[sel] % 900 + 1; (verres[sel] = new CR.jardinCroissance.Verre(sel, GRAINES[sel])).avancer(0.4); } else refondre(); ctx.emettre('action'); },
      reglages: () => [{ cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 0.25, max: 4, pas: 0.25, valeur: vitesse, unite: '×', groupe: 'temps' }]
        .concat(mode === 'verre' ? [{ cle: 'sel', nom: 'Dans le verre', type: 'choix', options: [{ id: 'cuivre', nom: 'Sulfate de cuivre' }, { id: 'alun', nom: 'Alun' }, { id: 'sel', nom: 'Sel' }], valeur: sel, groupe: 'matiere' }, { cle: 'T', nom: 'Température de l’eau', type: 'curseur', min: 8, max: 45, pas: 1, valeur: Math.round(verre().T), unite: '°C', groupe: 'matiere' }, { cle: 'evap', nom: 'Évaporation', type: 'curseur', min: 0, max: 3, pas: 0.1, valeur: verre().evap, unite: '×', groupe: 'matiere' }] : [])
        .concat([{ cle: 'expo', nom: 'Clarté', type: 'curseur', min: 0.5, max: 2, pas: 0.05, valeur: expo, groupe: 'lumiere' }, { cle: 'flou', nom: 'Flou de profondeur', type: 'curseur', min: 0, max: 3, pas: 0.1, valeur: flou, groupe: 'lumiere' }]),
      regler(c, v) { if (c === 'vitesse') vitesse = +v; else if (c === 'expo') expo = +v; else if (c === 'flou') flou = +v; else if (c === 'sel' && CR.jardinCroissance.SELS[v]) { sel = v; trois = false; ctx.emettre('reglages'); } else if (c === 'T') verre().T = +v; else if (c === 'evap') verre().evap = +v; },
      prereglages: () => DEPARTS,
      appliquer(id) {
        if (id === 'cuivre' || id === 'alun' || id === 'sel') { sel = id; trois = false; aller('verre'); cadrer(true); if (rj) rj.neuf = true; ctx.emettre('reglages'); return; }
        if (id === 'trois') { trois = true; aller('verre'); cadrer(true); if (rj) rj.neuf = true; ctx.emettre('reglages'); return; }
        aller('bismuth'); if (id === 'naissance') departBismuth(9, 'pousse'); else { departBismuth(N_FIN, 'refroid'); T = id === 'argent' ? 0.5 : 90; tp = Math.max(0, T - T_VIDE); } ctx.emettre('reglages');
      },
      actions: () => (mode === 'verre' ? [{ id: 'bismuth', nom: 'Bismuth' }, { id: 'trois', nom: 'Les trois', actif: trois }] : [{ id: 'verre', nom: 'Les verres' }]).concat([{ id: 'pres', nom: 'De près', actif: pres }, { id: 'soir', nom: 'Le soir', actif: soir }]),
      action(id) {
        if (id === 'soir') { soir = !soir; const R = rb || rj; if (R) R.neuf = true; } else if (id === 'pres') { pres = !pres; if (mode === 'verre') zoomC = pres ? 0.5 : 1; else cadrer(false); }
        else if (id === 'trois') { trois = !trois; pres = false; cadrer(true); if (rj) rj.neuf = true; } else if (id === 'verre') { trois = true; aller('verre'); } else aller(id); calme = 0; ctx.emettre('reglages');
      },
      outils: () => [{ id: 'lampe', nom: 'Lampe', icone: IC.lampe, actif: outil === 'lampe' }, { id: 'semer', nom: 'Semer', icone: IC.semer, actif: outil === 'semer' }].concat(mode === 'verre' ? [{ id: 'chaud', nom: 'Réchauffer', icone: IC.chaud, actif: outil === 'chaud' }] : []), outil(id) { outil = id; },
      legende() {
        if (mode === 'verre' && trois) return { titre: 'Trois verres au fil', texte: 'La même eau qui s’en va, trois formes. Chacune répète la façon dont ses atomes se rangent. Touche un verre pour t’approcher.' };
        if (mode === 'verre' && sel === 'sel') return { titre: 'Le sel, jour ' + Math.floor(verre().jour + 1), texte: 'Quand l’eau part vite, les arêtes du cube sont mieux nourries que le milieu : il se creuse en escalier.' };
        if (mode === 'verre') { const v = verre(); return { titre: v.S.nom + ', jour ' + Math.floor(v.jour + 1), texte: 'L’eau s’évapore, le cristal prend ce qu’elle ne peut plus garder. Sa forme répète celle de ses atomes.' }; }
        return phase === 'pousse' ? { titre: 'Le bismuth se construit', texte: 'Les arêtes avancent plus vite que les faces : il se forme un escalier. En vrai, tout cela se passe caché sous le métal liquide.' }
          : { titre: 'Des couleurs sans peinture', texte: 'Une peau d’oxyde de quelques dizaines de millionièmes de millimètre trie la lumière. Plus elle épaissit, plus la teinte change.' };
      },
      ouvrirSur(cible, d) { if (cible === 'jardin') { trois = true; aller('verre'); cadrer(true); } else if (cible === 'bismuth') aller('bismuth'); if (d && d.etat) inst.restaurer(d.etat); },
      etat: () => ({ v: 1, banc: 'jardin', mode, trois, pres, soir, vitesse, expo, flou, sel, bismuth: Object.assign(amas.etat(), { phase, tp, T, T0 }), verre: verre().etat(), verres: Object.keys(verres).filter((x) => x !== sel).map((x) => verres[x].etat()), oeil: [azC, elC, zoomC] }),
      restaurer(e) {
        if (!e) return; if (e.verre) { sel = e.verre.sel || sel; verres[sel] = CR.jardinCroissance.Verre.de(e.verre); } for (const v of e.verres || []) if (CR.jardinCroissance.SELS[v.sel]) verres[v.sel] = CR.jardinCroissance.Verre.de(v); if ('trois' in e) trois = !!e.trois; if (e.mode) aller(e.mode); if (rj || rb) (rj || rb).neuf = true; if ('soir' in e) soir = !!e.soir; if ('pres' in e) pres = !!e.pres; for (const [k, f] of [['vitesse', (v) => { vitesse = v; }], ['expo', (v) => { expo = v; }], ['flou', (v) => { flou = v; }]]) if (typeof e[k] === 'number') f(e[k]);
        if (e.bismuth) { graine = e.bismuth.graine; amas = CR.bismuth.Amas.de(e.bismuth); phase = e.bismuth.phase || 'refroid'; tp = e.bismuth.tp || 0; T = e.bismuth.T || 0; T0 = e.bismuth.T0 || 0; }
        if (e.oeil) { [azC, elC, zoomC] = e.oeil; az = azC; el = elC; zoom = zoomC; } ctx.emettre('reglages');
      },
      /* la pièce en épaisseur, issue du calcul : la grande trémie vue de face, ou le cristal du fil traversé de part en part */
      plaque() {
        const n = 256, ep = new Float32Array(n * n), or = new Float32Array(n * n), ag = new Float32Array(n * n);
        if (mode === 'bismuth') {
          const c = amas.cristaux[0], R = Math.max(...[0, 1, 4, 5].map((f) => amas.bord(c, f, 99))) * 1.06, Z = amas.bord(c, 2, 99);
          amas.barres((b) => {
            if (b[0] !== 0 || b[1] % 6 !== 2) return; const s = b[2], A = [[1, 0], [0, 1], [-1, 0], [0, -1]][s], B = [-A[1], A[0]];
            const xs = [A[0] * b[4] + B[0] * b[6], A[0] * b[5] + B[0] * b[7]], ys = [A[1] * b[4] + B[1] * b[6], A[1] * b[5] + B[1] * b[7]], px = (v) => borne(Math.round((v / R * 0.5 + 0.5) * n), 0, n), z = b[8] / Z;
            for (let j = px(Math.min(...ys)); j < px(Math.max(...ys)); j++) for (let i = px(Math.min(...xs)); i < px(Math.max(...xs)); i++) { const k = j * n + i; if (z > ep[k]) { ep[k] = z; or[k] = s & 1 ? 0.5 : 0; ag[k] = borne(b[11], 0, 1); } }
          });
          return CR.noyau.plaqueCreer({ type: 'bismuth', nom: 'Escaliers de bismuth', graine, l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: inst.etat() });
        }
        const J = CR.jardinCroissance, v = verre(), F = J.FMAX + 4, P = new Float32Array(J.CMAX * F * 4), nb = v.plans(P), R = v.cristaux[0].t * 2.1, y0 = P[J.FMAX * 4 + 1]; let max = 1e-3;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i / n * 2 - 1) * R, y = y0 + (1 - j / n * 2) * R; let s = 0; for (let c = 0; c < nb; c++) { if (P[(c * F + J.FMAX) * 4 + 1] < 0.55) continue; let a = -9, z = 9; for (let f = 0; f < v.hab.length; f++) { const k = (c * F + f) * 4, h = P[k + 3] - P[k] * x - P[k + 1] * y, d = P[k + 2]; if (Math.abs(d) < 1e-6) { if (h < 0) a = 99; } else if (d < 0) a = Math.max(a, h / d); else z = Math.min(z, h / d); } if (z > a) { s += z - a; or[j * n + i] = (c * 0.37) % 1; ag[j * n + i] = Math.min(1, (z - a) / R); } } ep[j * n + i] = s; if (s > max) max = s; }
        for (let k = 0; k < ep.length; k++) ep[k] /= max;
        return CR.noyau.plaqueCreer({ type: sel === 'sel' ? 'sel' : sel, nom: v.S.nom, graine: GRAINES[sel], l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: inst.etat() });
      },
      photo(largeur) {
        const R = rendu(), s = document.createElement('canvas'), l = Math.min(largeur || 1600, 2600), ht = Math.round(l * H / L); s.width = l; s.height = ht; if (!R) return Promise.resolve(s);
        canvas.width = l; canvas.height = ht; R.taille(l, ht); const o = options(); o.repos = false; o.exact = true; R.neuf = true; for (let i = 0; i < (l < 1000 ? 12 : 32); i++) { o.alpha = 1 / (i + 1); R.dessiner(o); }
        s.getContext('2d').drawImage(canvas, 0, 0); change = true; mesurer(); R.taille(w, h); const p = options(); p.repos = false; p.exact = true; for (let i = 0; i < 6; i++) { p.alpha = 1 / (i + 1); R.dessiner(p); } return Promise.resolve(s);
      },
      detruire() { mort = true; if (oubli) oubli(); eveille = false; if (C) { C.toutLiberer(); const x = C.gl.getExtension('WEBGL_lose_context'); if (C.garde && C.garde.arreter) C.garde.arreter(); if (x) x.loseContext(); } canvas.remove(); C = null; }
    };
    return inst;
  }
  CR.bancs.jardin = { id: 'jardin', nom: 'Le jardin de cristaux', phrase: 'Du bismuth en escaliers, et des cristaux qui poussent au bout d’un fil.', creer };
})(window.CR);
