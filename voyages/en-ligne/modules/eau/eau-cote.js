/* L'Eau — « La côte » : la maquette du reçu (solveur en eau peu profonde de Saint-Venant, rendu WebGL2) dans la coque commune.
   Un bloc de côte aux bords coupés net : on y fait la houle, on y déclenche un tsunami miniature, on sculpte le fond (pinceaux et formes prêtes),
   on compare deux fonds (A / B), on trace une coupe. Les gestes, les panneaux et les textes sont ceux du module commun (tutoiement, écrin, coffre, atlas).
   Reprend : eau-cote-solveur.js (HLL, estran, dispersion courte), eau-cote-rendu.js + eau-cote-shaders.js (réfraction, Beer-Lambert, caustiques, écume).
   Sera branchée sur le noyau de houle (briques/houle) quand il sera livré : l'interface `panneau / lieux / etat` ne change pas. */
(function (g) {
  'use strict';
  const fr = (v, n) => (+v).toFixed(n == null ? 1 : n).replace('.', ',');
  const bornes = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = (a, b, x) => { const t = bornes((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ───────────────────────── formes prêtes ─────────────────────────
  // Chacune renvoie f(x, z, b) → nouveau fond, posée au point touché. La mer est du côté z > 0, la terre du côté z < 0.
  const FORMES = {
    banc: { nom: 'Banc de sable', aide: 'Un dos de sable sous l’eau : la houle s’y lève et déferle.', f: (x0, z0) => (x, z, b) => b + 1.15 * Math.exp(-(((x - x0) / 6.5) ** 2) - (((z - z0) / 2.1) ** 2)) },
    recif: { nom: 'Récif', aide: 'Une barre de roche en croissant, juste sous la surface.', f: (x0, z0) => (x, z, b) => {
      const R = 9, cz = z0 - 5.5, r = Math.hypot(x - x0, z - cz); let da = Math.atan2(z - cz, x - x0) - Math.PI / 2; if (da < -Math.PI) da += 2 * Math.PI;
      const k = Math.exp(-(((r - R) / 1.25) ** 2)) * (1 - sm(0.6, 1.15, Math.abs(da)));
      return b < -0.38 ? b + (-0.38 - b) * k : b; } },
    canyon: { nom: 'Canyon', aide: 'Un sillon profond vers le large : l’énergie se concentre sur ses bords.', f: (x0, z0) => (x, z, b) => b - 1.7 * Math.exp(-(((x - x0) / 2.6) ** 2)) * sm(z0 - 2, z0 + 2, z) * (1 - sm(z0 + 15, z0 + 21, z)) },
    chenal: { nom: 'Chenal', aide: 'Une brèche étroite dans le fond : le courant s’y engouffre.', f: (x0, z0) => (x, z, b) => b - 0.95 * Math.exp(-(((x - x0) / 1.7) ** 2)) * Math.exp(-(((z - z0) / 6) ** 4)) },
    digue: { nom: 'Digue', aide: 'Un mur posé sur le fond : il arrête et renvoie les vagues.', f: null }
  };

  const AUTRES_RIVAGES = [['default', 'Fond d’origine', 'La plage, le cap et la baie du quai.'], ['dunes', 'Dunes', 'Une longue plage douce.'], ['bay_port', 'Baie et port', 'Une baie abritée avec un môle.'], ['rocky_reef', 'Récif', 'Une barrière de roche devant la plage.']];

  function creer(ctx) {
    const { hote, E, EAU } = ctx, ui = EAU.ui, h = ui.h, esc = ui.esc;
    const canvas = h('canvas', 'eau-cv', '', { 'aria-label': 'Maquette de côte : la mer, la plage, un cap rocheux et un quai' });
    hote.appendChild(canvas);
    const etiquettes = h('div', 'eau-etiquettes', '', { 'aria-hidden': 'true' }); hote.appendChild(etiquettes);
    // le pas du solveur reçu passe en wasm (briques/houle/houle-recu.js) : mêmes résultats au bit, environ 6 fois plus vite ; l'écume ne naît plus que du déferlement
    const neuf = (nx, nz, w, d) => { const s = new ShallowWaterSolver(nx, nz, w, d); if (g.HOULE_RECU) { try { s.__acc = HOULE_RECU.accelerer(s, { ecumeDeferlement: true }); } catch (x) { console.warn(x); } } return s; };
    const solver = neuf(128, 96, 64.0, 48.0);
    // la mer est déjà en mouvement à l'ouverture : ces 140 pas sont faits par tranches, avant la première image de la maquette
    let chauffe = 140;
    function chauffer(ms) { const t0 = performance.now(); while (chauffe > 0 && performance.now() - t0 < ms) { solver.stepFixed(0.025); chauffe--; } return chauffe > 0; }
    let renderer = new CoastalRenderer(canvas, solver);
    renderer.clarte = 0.9;
    const filtX = TRAVAILLEUR.unEuro(1.4, 0.14, 1.0), filtZ = TRAVAILLEUR.unEuro(1.4, 0.14, 1.0);
    const son = (typeof SurfAudioEngine === 'function') ? new SurfAudioEngine() : null;
    let enSon = false;

    const S = {
      onglet: null, doigt: 'eau', outil: 'raise', rayon: 4.2, dynamique: false, forme: null, pause: false, lent: false, etiq: true,
      coupeArm: false, coupeVue: false, regimeLong: true, retrait: false, luSoleil: 0, maree: 0
    };
    const buoyEls = solver.buoys.map((b) => { const el = h('div', 'buoy-tag eau-bouee', esc(b.label)); el.style.background = b.color; el.style.left = el.style.top = '0'; etiquettes.appendChild(el); return el; });
    const affiche = (el, oui) => { if (el._vu !== oui) { el._vu = oui; el.style.display = oui ? 'block' : 'none'; } };

    // La qualité commune (écrin ou brique qualite) règle la définition de l'image
    function qualite(q) { renderer.quality = q.niveau === 'eco' ? 'eco' : 'high'; renderer.echelle = q.echelle || 1; renderer.resize(); }
    function lumiere() { const s = ctx.lumiere(); renderer.sunElevationDeg = s.alt; renderer.sunAzimuthDeg = s.az; S.luSoleil = s; if (S.majSoleil) S.majSoleil(); }
    lumiere();
    const portrait = () => innerHeight > innerWidth * 1.1;
    const cam = (n) => { renderer.setCameraPreset(n); if (portrait() && renderer._camAnim) renderer._camAnim.to = Object.assign({}, renderer._camAnim.to, { dist: renderer._camAnim.to.dist * 1.3 }); };
    if (portrait()) { renderer.camDist = 52; }

    // ── contexte graphique : perte (Android reprend le GPU en arrière-plan) et retour ──
    let garde = null, enPerte = false;
    if (g.SOCLE && SOCLE.gardeGL) garde = SOCLE.gardeGL(canvas, {
      perdu() { enPerte = true; },
      restaure() { const c = renderer; renderer = new CoastalRenderer(canvas, solver); renderer.clarte = c.clarte; renderer.exag = c.exag; renderer.maquette = c.maquette; renderer.showContours = c.showContours; renderer.mysteryMode = c.mysteryMode;
        renderer.camTarget = c.camTarget; renderer.camYaw = c.camYaw; renderer.camPitch = c.camPitch; renderer.camDist = c.camDist; lumiere(); qualite({ niveau: renderer.quality === 'eco' ? 'eco' : 'normal', echelle: c.echelle }); enPerte = false; }
    });

    // ───────────────────────── gestes ─────────────────────────
    const doigts = new Map(); let pincement = null, bouee = null, trace = false;
    const mode = () => (S.onglet === 'faconner' ? 'fond' : S.coupeArm ? 'coupe' : S.doigt === 'cadre' ? 'cadre' : 'eau');
    function boueeProche(x, y) {
      if (renderer.mysteryMode || !S.etiq) return null;
      for (const b of solver.buoys) { const st = solver.sampleState(b.x, b.z); const sp = renderer.worldToScreen(b.x, Math.max(st.b, st.eta) * renderer.exag + 0.9, b.z); if (sp && Math.hypot(sp.x - x, sp.y - y) < 30) return b; }
      return null;
    }
    const tt = () => performance.now() * 0.001;
    function poserForme(hit) {
      const nom = S.forme; if (!nom) return;
      if (nom === 'digue') { const x0 = bornes(hit.x - 6, -30, 30), x1 = bornes(hit.x + 6, -30, 30); solver.addBreakwater(x0, hit.z, x1, hit.z, 1.0, 1.25); if (S.dynamique) { /* la digue est posée sur la mer en repos */ } }
      else solver.appliquerForme(FORMES[nom].f(hit.x, hit.z), !S.dynamique);
      renderer.rebuildStaticInstances(); E.toast(FORMES[nom].nom + ' posé' + (nom === 'recif' || nom === 'digue' ? '' : '') + '.');
    }
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId); E.reveiller && E.reveiller();
      const orbite = e.pointerType === 'mouse' && (e.button === 2 || e.button === 1 || e.altKey);
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY, w: null, orbite });
      if (doigts.size === 2) { const p = [...doigts.values()]; pincement = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y); return; }
      if (orbite) return;
      const m = mode();
      if (m === 'eau' || m === 'cadre') { const b = boueeProche(e.clientX, e.clientY); if (b) { bouee = b; return; } }
      if (m === 'cadre') return;
      const hit = renderer.screenToWorldWater(e.clientX, e.clientY); if (!hit) return;
      if (m === 'fond') {
        if (S.forme) { poserForme(hit); return; }
        filtX.reset(); filtZ.reset(); const x = filtX.filtre(hit.x, tt()), z = filtZ.filtre(hit.z, tt());
        solver.pushUndo(); renderer.brushPos = [x, z, S.rayon]; solver.sculpt(x, z, S.rayon, S.outil, 0.14, !S.dynamique); renderer.rebuildStaticInstances();
      } else if (m === 'eau') { solver.disturbWater(hit.x, hit.z, 2.2, 0.24, 0, 0); son && enSon && son.triggerSplash && son.triggerSplash(0.5); doigts.get(e.pointerId).w = hit; }
      else if (m === 'coupe') { trace = true; renderer.showSlice = true; renderer.sliceA = [hit.x, hit.z]; renderer.sliceB = [hit.x, hit.z]; S.coupeVue = true; }
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId);
      if (!p) { if (mode() === 'fond' && !S.forme && e.pointerType !== 'touch') { const hit = renderer.screenToWorldWater(e.clientX, e.clientY); renderer.brushPos = hit ? [hit.x, hit.z, S.rayon] : [0, 0, 0]; } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (doigts.size >= 2) {
        const q = [...doigts.values()], dd = Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y);
        if (pincement !== null) renderer.camDist = bornes(renderer.camDist * (pincement / Math.max(10, dd)), 8, 92);
        pincement = dd; renderer.camYaw -= dx * 0.004; renderer.camPitch = bornes(renderer.camPitch + dy * 0.004, 0.08, 1.52); return;
      }
      if (p.orbite) { renderer.camYaw -= dx * 0.0065; renderer.camPitch = bornes(renderer.camPitch + dy * 0.0055, 0.08, 1.52); return; }
      if (bouee) { const hit = renderer.screenToWorldWater(e.clientX, e.clientY); if (hit) { bouee.x = bornes(hit.x, -solver.halfW + 1, solver.halfW - 1); bouee.z = bornes(hit.z, -solver.halfD + 1, solver.halfD - 1); } return; }
      const m = mode();
      if (m === 'cadre') { renderer.camYaw -= dx * 0.0065; renderer.camPitch = bornes(renderer.camPitch + dy * 0.0055, 0.08, 1.52); }
      else if (m === 'eau') { const hit = renderer.screenToWorldWater(e.clientX, e.clientY); if (hit) { const lw = p.w || hit; solver.disturbWater(hit.x, hit.z, 2.0, 0.14, bornes((hit.x - lw.x) * 2.2, -3, 3), bornes((hit.z - lw.z) * 2.2, -3, 3)); p.w = hit; } }
      else if (m === 'fond' && !S.forme) { const hit = renderer.screenToWorldWater(e.clientX, e.clientY); if (hit) { const x = filtX.filtre(hit.x, tt()), z = filtZ.filtre(hit.z, tt()); renderer.brushPos = [x, z, S.rayon]; solver.sculpt(x, z, S.rayon, S.outil, 0.095, !S.dynamique); } }
      else if (m === 'coupe' && trace) { const hit = renderer.screenToWorldWater(e.clientX, e.clientY); if (hit) renderer.sliceB = [hit.x, hit.z]; }
    });
    const fin = (e) => { if (mode() === 'fond' && doigts.has(e.pointerId)) renderer.rebuildStaticInstances(); doigts.delete(e.pointerId); if (doigts.size < 2) pincement = null; if (!doigts.size) { bouee = null; trace = false; } };
    canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); renderer.camDist = bornes(renderer.camDist * (1 + e.deltaY * 0.001), 8, 92); }, { passive: false });

    // ───────────────────────── comparaison A / B (même vague, deux fois) ─────────────────────────
    const DUREE_AB = 16.0, PAS_AB = 0.025;
    const AB = { A: null, B: null, t: 0, etat: 'Garde d’abord un essai A avec le fond actuel.' };
    function essai(snap, reg) {
      const sim = neuf(solver.nx, solver.nz, solver.width, solver.depth);
      sim.importBathymetry(snap); sim.eta0 = solver.eta0; sim.setSeed(reg.seed); sim.regime = reg.regime; sim.waveEnabled = reg.waveEnabled; sim.waveDirDeg = reg.waveDirDeg;
      sim.wavePeriod = reg.wavePeriod; sim.waveAmplitude = reg.waveAmplitude; sim.waveRegularity = reg.waveRegularity; sim.buoys = solver.buoys.map((b) => ({ ...b }));
      sim.resetWaterToRest(); if (reg.impulsion) sim.triggerImpulse(reg.waveDirDeg, 0.56);
      const trace = [], temps = [], n = Math.round(DUREE_AB / PAS_AB);
      for (let k = 0; k < n; k++) { sim.stepFixed(PAS_AB); if (k % 4 === 0) { temps.push((k + 1) * PAS_AB); trace.push(sim.buoys.map((b) => sim.sampleState(b.x, b.z).eta)); } }
      return { bathy: snap, reg, trace, temps, runup: new Float32Array(sim.currentRunup) };
    }
    const reglages = () => ({ seed: solver.seed, regime: solver.regime, waveEnabled: solver.waveEnabled, waveDirDeg: solver.waveDirDeg, wavePeriod: solver.wavePeriod, waveAmplitude: solver.waveAmplitude, waveRegularity: solver.waveRegularity, impulsion: !solver.waveEnabled });
    const arrivee = (t, i, seuil = 0.015) => { for (let k = 0; k < t.trace.length; k++) if (Math.abs(t.trace[k][i]) > seuil) return t.temps[k]; return null; };
    const crete = (t, i) => t.trace.reduce((m, r) => Math.max(m, Math.abs(r[i])), 0);

    // ───────────────────────── panneaux ─────────────────────────
    const lecture = { coupe: null, ab: null };
    function dessinerCoupe(cv) {
      const w = cv.width, hh = cv.height, c = cv.getContext('2d'); c.clearRect(0, 0, w, hh);
      const s = solver.sampleCrossSection(renderer.sliceA[0], renderer.sliceA[1], renderer.sliceB[0], renderer.sliceB[1], 96), pts = s.points;
      const pg = 30, pd = 8, ph = 10, pb = 18, pw = w - pg - pd, hh2 = hh - ph - pb, y0 = -3, y1 = 2;
      const X = (t) => pg + t * pw, Y = (y) => ph + ((y1 - y) / (y1 - y0)) * hh2;
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(pg, Y(0)); c.lineTo(w - pd, Y(0)); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(60,190,190,.42)'; c.beginPath(); c.moveTo(X(pts[0].t), Y(pts[0].eta)); pts.forEach((p) => c.lineTo(X(p.t), Y(p.eta))); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(X(pts[i].t), Y(pts[i].b)); c.closePath(); c.fill();
      c.strokeStyle = '#7fe3dc'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, i) => { i ? c.lineTo(X(p.t), Y(p.eta)) : c.moveTo(X(p.t), Y(p.eta)); }); c.stroke();
      c.fillStyle = 'rgba(190,160,120,.75)'; c.beginPath(); c.moveTo(X(pts[0].t), Y(y0)); pts.forEach((p) => c.lineTo(X(p.t), Y(p.b))); c.lineTo(X(pts[pts.length - 1].t), Y(y0)); c.closePath(); c.fill();
      c.strokeStyle = '#e6cfa6'; c.lineWidth = 1.6; c.beginPath(); pts.forEach((p, i) => { i ? c.lineTo(X(p.t), Y(p.b)) : c.moveTo(X(p.t), Y(p.b)); }); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '12px system-ui,sans-serif'; c.fillText('+2 m', 2, ph + 10); c.fillText('0', 12, Y(0) + 4); c.fillText('−3 m', 2, hh - pb - 2); c.fillText('0 m', pg, hh - 4); c.fillText(fr(s.length, 1) + ' m', w - 52, hh - 4);
      return 'Longueur ' + fr(s.length, 1) + ' m · t = ' + fr(solver.time, 1) + ' s';
    }
    function dessinerAB(cv) {
      const w = cv.width, hh = cv.height, c = cv.getContext('2d'); c.clearRect(0, 0, w, hh);
      const pg = 40, pd = 8, ph = 8, pb = 18, pw = w - pg - pd, hh2 = hh - ph - pb, mid = ph + hh2 / 2, max = 0.45;
      const X = (t) => pg + (t / DUREE_AB) * pw, Y = (e) => mid - bornes(e / max, -1, 1) * hh2 * 0.44;
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(pg, mid); c.lineTo(w - pd, mid); c.stroke();
      const courbes = (t, plein) => { if (!t) return; for (let b = 0; b < 3; b++) { c.save(); c.strokeStyle = solver.buoys[b].color; c.lineWidth = plein ? 2 : (AB.B ? 1.4 : 2); if (!plein && AB.B) c.setLineDash([4, 3]); c.globalAlpha = !plein && AB.B ? 0.7 : 1; c.beginPath(); t.temps.forEach((tm, i) => { i ? c.lineTo(X(tm), Y(t.trace[i][b])) : c.moveTo(X(tm), Y(t.trace[i][b])); }); c.stroke(); c.restore(); } };
      courbes(AB.A, false); courbes(AB.B, true);
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(X(AB.t), ph); c.lineTo(X(AB.t), hh - pb); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '12px system-ui,sans-serif'; c.fillText('+0,4 m', 2, ph + 10); c.fillText('0', 24, mid + 4); c.fillText('−0,4 m', 2, hh - pb - 2); c.fillText('0 s', pg, hh - 4); c.fillText(DUREE_AB + ' s', w - 34, hh - 4);
    }
    function resumeAB() {
      let t = '';
      for (let b = 0; b < 3; b++) { const n = solver.buoys[b].label; const a = AB.A && arrivee(AB.A, b), bb = AB.B && arrivee(AB.B, b); t += n + ' — ' + (AB.A ? 'A : ' + (a ? fr(a) + ' s' : '—') + ', ' + fr(crete(AB.A, b), 2) + ' m' : '') + (AB.B ? ' · B : ' + (bb ? fr(bb) + ' s' : '—') + ', ' + fr(crete(AB.B, b), 2) + ' m' : '') + '\n'; }
      return t.trim();
    }

    function sliderHoule(racine) {
      const s = ui.sect('Houle', 'La mer arrive du large, en bas de l’image.');
      const syn = {};
      s.appendChild(ui.puces([['calm', 'Calme'], ['oblique', 'Oblique'], ['storm', 'Tempête'], ['rest', 'Lac au repos']], null, (p) => {
        if (p === 'calm') Object.assign(solver, { waveEnabled: true, waveDirDeg: 14, wavePeriod: 5.6, waveAmplitude: 0.13, waveRegularity: 0.9, regime: 'short' });
        else if (p === 'oblique') Object.assign(solver, { waveEnabled: true, waveDirDeg: 22, wavePeriod: 5.2, waveAmplitude: 0.24, waveRegularity: 0.85, regime: 'long' });
        else if (p === 'storm') Object.assign(solver, { waveEnabled: true, waveDirDeg: 18, wavePeriod: 4.2, waveAmplitude: 0.39, waveRegularity: 0.5, regime: 'short' });
        else { solver.waveEnabled = false; solver.resetWaterToRest(); }
        syn.maj && syn.maj();
      }));
      const r1 = ui.rang({ nom: 'Direction', min: -35, max: 35, pas: 1, val: solver.waveDirDeg, fmt: (v) => (v > 0 ? '+' : '') + Math.round(v) + '°', change: (v) => { solver.waveDirDeg = v; } });
      const r2 = ui.rang({ nom: 'Période', min: 2.5, max: 9, pas: 0.1, val: solver.wavePeriod, fmt: (v) => fr(v) + ' s', change: (v) => { solver.wavePeriod = v; } });
      const r3 = ui.rang({ nom: 'Hauteur', min: 0.03, max: 0.5, pas: 0.01, val: solver.waveAmplitude, fmt: (v) => fr(v, 2) + ' m', change: (v) => { solver.waveAmplitude = v; solver.waveEnabled = true; } });
      const r4 = ui.rang({ nom: 'Régularité', min: 0, max: 1, pas: 0.05, val: solver.waveRegularity, fmt: (v) => Math.round(v * 100) + ' %', change: (v) => { solver.waveRegularity = v; } });
      syn.maj = () => { r1.maj(solver.waveDirDeg); r2.maj(solver.wavePeriod); r3.maj(solver.waveAmplitude); r4.maj(solver.waveRegularity); };
      s.append(r1, r2, r3, r4);
      s.appendChild(ui.boutons([['Envoyer une vague', () => { solver.triggerImpulse(solver.waveDirDeg, 0.56); if (S.pause) S.pause = false; }], ['Mer calme', () => { solver.waveEnabled = false; solver.resetWaterToRest(); syn.maj(); }]]));
      racine.appendChild(s);
    }

    function panneau(onglet, racine) {
      if (onglet === 'regarder') {
        const v = ui.sect('Caméra');
        v.appendChild(ui.puces([['libre', 'Libre'], ['dessus', 'Dessus'], ['ras', 'Ras de l’eau'], ['cap', 'Cap'], ['quai', 'Quai']], null, (c) => cam(c)));
        v.appendChild(ui.note('Un doigt agit sur l’eau, deux doigts déplacent la vue (pince pour approcher). Souris : clic droit pour tourner, molette pour zoomer.'));
        v.appendChild(ui.puces([['eau', 'Mon doigt agit sur l’eau'], ['cadre', 'Mon doigt déplace la vue']], S.doigt, (m) => { S.doigt = m; }));
        racine.appendChild(v);
        const l = ui.sect('Lumière');
        const lect = ui.lecture(null, ''); S.majSoleil = () => { const s = S.luSoleil; lect.textContent = s.doree ? 'Heure dorée : le Soleil est bas, la lumière rase l’eau.' : s.reel ? (s.nuit ? 'Il fait nuit dehors : la maquette garde un Soleil bas pour rester visible.' : 'Le Soleil est à ' + Math.round(s.alt) + '° au-dessus de l’horizon, comme dehors en ce moment.') : 'Lumière fixe.'; }; S.majSoleil();
        l.appendChild(ui.puces([['reel', 'Heure réelle'], ['doree', 'Heure dorée']], EAU.lumiere.mode, (m) => { EAU.lumiere.regler(m); lumiere(); }));
        l.appendChild(lect);
        l.appendChild(ui.rang({ nom: 'Clarté de l’eau', min: 0, max: 1, pas: 0.05, val: renderer.clarte, fmt: (x) => (x > 0.8 ? 'limpide' : x > 0.4 ? 'claire' : 'chargée'), change: (x) => { renderer.clarte = x; } }));
        l.appendChild(ui.rang({ nom: 'Marée', min: -0.4, max: 0.4, pas: 0.02, val: solver.eta0, fmt: (x) => (x > 0.03 ? 'haute' : x < -0.03 ? 'basse' : 'moyenne') + ' (' + (x > 0 ? '+' : '') + fr(x, 2) + ' m)', change: (x) => solver.reglerMaree(x) }));
        racine.appendChild(l);
        sliderHoule(racine);
        const t = ui.sect('Tsunami', 'Une montée du niveau de l’eau au large, qui avance sans se casser puis s’enfonce dans les terres.');
        const re = ui.bascule('La mer se retire d’abord', S.retrait, (x) => { S.retrait = x; }, 'Comme au bord de l’océan Indien en 2004.');
        t.appendChild(re); t.appendChild(ui.boutons([['Déclencher un tsunami', () => { tsunami(); E.tiroir(null); }, true], ['Lire la fiche', () => EAU.atlas && EAU.atlas.fiche('tsunami')]]));
        racine.appendChild(t);
        const a = ui.sect('Affichage');
        a.appendChild(ui.rang({ nom: 'Relief ×', min: 1, max: 3, pas: 0.1, val: renderer.exag, fmt: (x) => '×' + fr(x), change: (x) => { renderer.exag = x; renderer.rebuildStaticInstances(); } }));
        a.appendChild(ui.bascule('Lignes de niveau', renderer.showContours, (x) => { renderer.showContours = x; }, 'Les courbes de profondeur, comme sur une carte marine.'));
        a.appendChild(ui.boutons([[S.pause ? 'Reprendre' : 'Pause', (b) => { S.pause = !S.pause; b.textContent = S.pause ? 'Reprendre' : 'Pause'; }], [S.lent ? 'Vitesse normale' : 'Ralenti', (b) => { S.lent = !S.lent; b.textContent = S.lent ? 'Vitesse normale' : 'Ralenti'; }]]));
        racine.appendChild(a);
      } else if (onglet === 'faconner') {
        const p = ui.sect('Pinceaux', 'Touche la mer et glisse : le fond monte ou descend sous ton doigt. Creuse là où tu veux voir la vague se lever.');
        p.appendChild(ui.puces([['raise', 'Relever'], ['lower', 'Creuser'], ['flatten', 'Aplanir'], ['smooth', 'Lisser']], S.forme ? null : S.outil, (o) => { S.outil = o; S.forme = null; fp.choisir(null); }));
        p.appendChild(ui.rang({ nom: 'Taille', min: 1.5, max: 9, pas: 0.5, val: S.rayon, fmt: (x) => fr(x) + ' m', change: (x) => { S.rayon = x; } }));
        p.appendChild(ui.bascule('L’eau suit le fond', S.dynamique, (x) => { S.dynamique = x; if (!x) solver._syncSurfaceAfterRestSculpt(); }, 'Au repos : la mer reste plate pendant que tu modèles. Activé : l’eau est vraiment poussée et fait des vagues.'));
        racine.appendChild(p);
        const f = ui.sect('Formes prêtes', 'Choisis une forme, puis touche la mer pour la poser.');
        const fp = ui.puces(Object.keys(FORMES).map((k) => [k, FORMES[k].nom]), S.forme, (k) => { S.forme = k; E.toast(FORMES[k].aide, 4200); }); f.appendChild(fp);
        racine.appendChild(f);
        const u = ui.sect();
        u.appendChild(ui.boutons([['Annuler', () => { solver.undo() && renderer.rebuildStaticInstances(); }], ['Rétablir', () => { solver.redo() && renderer.rebuildStaticInstances(); }], ['Fond d’origine', () => { solver.resetTerrainAndWater(); solver.hasRunupA = false; solver.hasRunupB = false; renderer.rebuildStaticInstances(); E.toast('Le fond d’origine est revenu.'); }]]));
        racine.appendChild(u);
        const m = ui.sect('Mon fond', 'Garde ton fond de mer pour le retrouver plus tard.');
        m.appendChild(ui.boutons([['Garder mon fond', () => garder(), true], ['Mes fonds', () => liste()], ['Exporter', () => exporter()], ['Importer', () => importer()]]));
        racine.appendChild(m);
      } else if (onglet === 'mesurer') {
        const b = ui.sect('Bouées', 'Trois bouées mesurent la hauteur de l’eau. Déplace-les avec le doigt.');
        b.appendChild(ui.bascule('Montrer les bouées', S.etiq, (x) => { S.etiq = x; etiquettes.style.display = x ? '' : 'none'; }));
        b.appendChild(ui.bascule('Fond mystère', renderer.mysteryMode, (x) => { renderer.mysteryMode = x; etiquettes.style.display = S.etiq && !x ? '' : 'none'; }, 'Cache le fond : devine sa forme d’après les vagues.'));
        racine.appendChild(b);
        const c = ui.sect('Coupe', 'Trace une ligne sur la mer : tu vois le fond et la surface en coupe, au même instant.');
        const cv = h('canvas', 'eau-coupe', '', { width: 640, height: 220, 'aria-label': 'Coupe verticale du fond et de la surface' }); const cap = ui.lecture(null, '');
        c.appendChild(ui.bascule('Tracer une coupe', S.coupeArm, (x) => { S.coupeArm = x; renderer.showSlice = x || S.coupeVue; if (x) E.toast('Glisse ton doigt sur la mer.'); }));
        c.append(cv, cap); c.appendChild(ui.boutons([['Effacer la coupe', () => { S.coupeVue = false; renderer.showSlice = false; }]]));
        lecture.coupe = () => { if (S.coupeVue) cap.textContent = dessinerCoupe(cv); else { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cap.textContent = 'Aucune coupe tracée.'; } };
        racine.appendChild(c);
        const ab = ui.sect('Deux fonds, une même vague', 'Garde un essai, change le fond (ou ajoute le récif caché), puis lance le second : on compare au bit près.');
        const cvab = h('canvas', 'eau-coupe', '', { width: 640, height: 220, 'aria-label': 'Comparaison des trois bouées, essai A et essai B' }); const st = ui.lecture(null, AB.etat), res = h('pre', 'eau-lecture', '');
        const tps = ui.rang({ nom: 'Instant', min: 0, max: DUREE_AB, pas: 0.1, val: AB.t, fmt: (x) => fr(x) + ' s', change: (x) => { AB.t = x; lecture.ab(); } });
        lecture.ab = () => { dessinerAB(cvab); res.textContent = resumeAB(); st.textContent = AB.etat; };
        const calc = (msg, fn) => { st.textContent = msg; setTimeout(() => { fn(); lecture.ab(); }, 30); };
        ab.append(st, cvab, tps, res);
        ab.appendChild(ui.boutons([
          ['Garder l’essai A', () => calc('Calcul de l’essai A (16 s de vague)…', () => { AB.A = essai(solver.exportBathymetry(), reglages()); solver.maxRunupA.set(AB.A.runup); solver.hasRunupA = true; AB.B = null; solver.hasRunupB = false; AB.etat = 'Essai A gardé (trait en tirets). Change le fond, puis lance B.'; })],
          ['Ajouter le récif caché', () => { solver.applySubmergedReef(1.0); renderer.rebuildStaticInstances(); AB.etat = 'Un récif est posé juste sous la surface (−0,35 m) : invisible, mais la houle le sent.'; lecture.ab(); }],
          ['Lancer l’essai B', () => { if (!AB.A) { AB.etat = 'Garde d’abord un essai A.'; lecture.ab(); return; } calc('Calcul de l’essai B (même vague, même hasard)…', () => { AB.B = essai(solver.exportBathymetry(), AB.A.reg); solver.maxRunupB.set(AB.B.runup); solver.hasRunupB = true; let m = 0; AB.A.trace.forEach((r, i) => r.forEach((v, b) => { m = Math.max(m, Math.abs(v - AB.B.trace[i][b])); })); AB.etat = m < 1e-6 ? 'Résultats identiques : le fond n’a pas changé.' : 'A (tirets) et B (trait plein). Écart maximal aux bouées : ' + fr(m, 3) + ' m.'; }); }, true],
          ['Contrôle A = A', () => calc('Contrôle…', () => { const s = solver.exportBathymetry(), r = reglages(), x = essai(s, r), y = essai(s, r); let m = 0; x.trace.forEach((q, i) => q.forEach((v, b) => { m = Math.max(m, Math.abs(v - y.trace[i][b])); })); AB.etat = 'Deux essais identiques : écart ' + (m === 0 ? 'nul, au bit près.' : m.toExponential(1) + ' m.'); })]
        ]));
        lecture.ab(); racine.appendChild(ab);
        const v = ui.sect('Vérifier la physique');
        const sortie = h('pre', 'eau-lecture', '');
        v.appendChild(ui.boutons([['Lancer les vérifications', () => { sortie.textContent = 'Calcul…'; setTimeout(() => { sortie.textContent = verifications(); }, 30); }]])); v.appendChild(sortie);
        racine.appendChild(v);
      }
    }

    function verifications() {
      const L = [];
      const s1 = neuf(128, 96, 64, 48); s1.waveEnabled = false; s1.resetWaterToRest(); for (let k = 0; k < 100; k++) s1.stepFixed(0.025);
      let e1 = 0; for (let i = 0; i < s1.N; i++) if (s1.h[i] > 1e-6) e1 = Math.max(e1, Math.abs(s1.eta[i]));
      L.push('1. Lac au repos : écart ' + e1.toExponential(1) + ' m — ' + (e1 < 1e-12 ? 'bon' : 'à revoir'));
      const s2 = neuf(128, 96, 64, 48), H = 1.8; s2.buildFlatBasin(H); s2.waveEnabled = false; s2.manning = 0;
      for (let j = 0; j < s2.nz; j++) { const z = s2.cellToWorldZ(j), bump = 0.06 * Math.exp(-((z - 8) ** 2) / 3.2); for (let i = 0; i < s2.nx; i++) { const id = j * s2.nx + i; s2.h[id] = H + bump; s2.eta[id] = s2.b[id] + s2.h[id]; } }
      for (let k = 0; k < 80; k++) s2.stepFixed(0.025);
      let bz = 8, ba = -1; for (let j = 10; j < s2.nz - 10; j++) { const z = s2.cellToWorldZ(j); if (z < 7 && s2.eta[j * s2.nx + 64] > ba) { ba = s2.eta[j * s2.nx + 64]; bz = z; } }
      L.push('2. Vitesse de l’onde (1,8 m de fond) : ' + fr(Math.abs(8 - bz) / 2, 2) + ' m/s mesurés pour ' + fr(Math.sqrt(9.81 * H), 2) + ' m/s attendus');
      const s3 = neuf(128, 96, 64, 48); s3.buildFlatBasin(1.5); s3.waveEnabled = false; s3.addBreakwater(-32, 0, 32, 0, 1.4, 2.0); s3.resetWaterToRest();
      for (let j = 0; j < s3.nz; j++) { const z = s3.cellToWorldZ(j); if (z > 3) { const bu = 0.12 * Math.exp(-((z - 8) ** 2) / 2.2); for (let i = 0; i < s3.nx; i++) { const id = j * s3.nx + i; s3.h[id] += bu; s3.eta[id] = s3.b[id] + s3.h[id]; } } }
      for (let k = 0; k < 100; k++) s3.stepFixed(0.025);
      let fuite = 0; for (let j = 0; j < s3.nz; j++) if (s3.cellToWorldZ(j) < -3) for (let i = 20; i < 108; i++) fuite = Math.max(fuite, Math.abs(s3.eta[j * s3.nx + i]));
      L.push('3. Digue étanche : fuite ' + fuite.toExponential(1) + ' m — ' + (fuite < 1e-6 ? 'bon' : 'à revoir'));
      const snap = neuf(128, 96, 64, 48).exportBathymetry(), r = reglages(), a1 = essai(snap, r), a2 = essai(snap, r); let dAA = 0;
      a1.trace.forEach((q, i) => q.forEach((v, b) => { dAA = Math.max(dAA, Math.abs(v - a2.trace[i][b])); }));
      L.push('4. Même vague, même fond, deux fois : écart ' + dAA.toExponential(1) + ' m — ' + (dAA === 0 ? 'bon' : 'à revoir'));
      const sR = neuf(128, 96, 64, 48); sR.applySubmergedReef(1.0); const rB = essai(sR.exportBathymetry(), r); let dAB = 0; a1.trace.forEach((q, i) => { dAB = Math.max(dAB, Math.abs(q[0] - rB.trace[i][0])); });
      L.push('5. Le récif caché change la houle à la bouée 1 de ' + fr(dAB, 3) + ' m — ' + (dAB > 0.02 ? 'bon' : 'faible'));
      return L.join('\n');
    }

    function tsunami() {
      solver.waveEnabled = false; solver.regime = 'long'; solver.resetWaterToRest(); solver.pushUndo();
      solver.triggerTsunami({ uplift: 0.72, duration: 1.5, withdraw: S.retrait }); S.pause = false;
      cam('libre');
    }

    // ── Mon fond : coffre, export, import ──
    const miniature = () => { try { renderer.render(0); return canvas.toDataURL('image/jpeg', 0.6); } catch (x) { return null; } };
    const donneesFond = () => ({ b: Array.from(solver.b, (v) => Math.round(v * 1000) / 1000), mat: Array.from(solver.mat, (v) => Math.round(v * 100) / 100), eta0: solver.eta0 });
    function restaurerFond(o) { solver.pushUndo(); for (let i = 0; i < solver.N; i++) { solver.b[i] = Number(o.b[i]) || 0; if (o.mat && o.mat[i] !== undefined) solver.mat[i] = Number(o.mat[i]) || 0; } solver._syncSurfaceAfterRestSculpt(); solver.kelpClusters = solver._generateKelpSites(); solver.pebbleSites = solver._generatePebbleSites(); renderer.rebuildStaticInstances(); }
    async function garder() { if (!EAU.coffre) { E.toast('La sauvegarde n’est pas disponible ici.'); return; } try { await EAU.coffre.sauver(null, donneesFond(), { nom: 'Mon fond du ' + new Date().toLocaleDateString('fr-FR'), vignette: miniature() }); E.toast('Fond gardé dans « Mes fonds ».'); } catch (x) { E.toast('Le fond n’a pas pu être gardé.'); } }
    function liste() { EAU.coffre ? EAU.coffre.ouvrirListe(E, { capturer: () => ({ donnees: donneesFond(), nom: 'Mon fond', vignette: miniature() }), ouvrir: (c) => { restaurerFond(c.donnees); E.fermerFeuille(); E.toast('Fond rétabli.'); } }) : E.toast('La sauvegarde n’est pas disponible ici.'); }
    async function exporter() { try { await SOCLE.exporter(solver.serializeTerrainJSON(), 'fond-eau.json'); E.toast('Fond exporté.'); } catch (x) { E.toast('Export impossible.'); } }
    function importer() {
      const i = h('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return; try { solver.loadTerrainJSON(await f.text()); renderer.rebuildStaticInstances(); E.toast('Fond importé.'); } catch (x) { E.toast('Ce fichier n’est pas un fond de L’Eau.'); } }; i.click();
    }

    // ───────────────────────── instance ─────────────────────────
    let tCoupe = 0, tLum = 0, diag = 0;
    const lieux = AUTRES_RIVAGES.map(([id, nom, note]) => ({ id, nom, note, groupe: 'Trois rivages, la même mer', actif: id === 'default' }));
    return {
      titreLieux: 'Autres rivages',
      lieux,
      ouvrirLieu(id) { chauffe = 0; solver.buildCoastPreset(id === 'default' ? 'default' : id); solver.resetWaterToRest(); solver.captureInitialVolume(); solver.hasRunupA = solver.hasRunupB = false; renderer.rebuildStaticInstances(); E.toast(AUTRES_RIVAGES.find((r) => r[0] === id)[1] + '.'); },
      onglet(id) { S.onglet = id; renderer.decalageCible = id && innerHeight > innerWidth ? 0.42 : id ? 0.16 : 0; renderer.sculptMode = id === 'faconner'; if (id !== 'faconner') renderer.brushPos[2] = 0; renderer.showSlice = S.coupeArm || S.coupeVue; if (id === 'mesurer') lecture.coupe && lecture.coupe(); },
      panneau,
      qualite, lumiere,
      tsunami() { tsunami(); },
      // ce que le voyage et les expériences guidées appellent
      evenement(id) { if (id === 'tsunami') tsunami(); },
      camera(id) { cam({ libre: 'libre', plage: 'libre', dessus: 'dessus', ras: 'ras', cap: 'cap', quai: 'quai' }[id] || 'libre'); },
      maree01(k) { solver.reglerMaree((k - 0.5) * 0.7); },
      heure(m) { EAU.lumiere.regler(m === 'doree' ? 'doree' : 'reel'); lumiere(); },
      facteurHoule(f) { solver.waveEnabled = true; solver.waveAmplitude = bornes(0.2 * f, 0.03, 0.5); },
      facteurVent() {}, rayons() {},
      appliquer(a) {
        if (a.camera) this.camera(a.camera);
        else if (a.houle) { solver.waveEnabled = true; if (a.houle.Tp) solver.wavePeriod = bornes(a.houle.Tp, 2.5, 9); solver.waveAmplitude = 0.24; }
        else if (a.forme && FORMES[a.forme]) { solver.appliquerForme(FORMES[a.forme].f((a.x - 0.5) * 64, (a.y - 0.5) * 48), true); renderer.rebuildStaticInstances(); }
        else if (a.aplatir) { solver.pushUndo(); for (let k = 0; k < 4; k++) solver.sculpt((a.aplatir.x - 0.5) * 64, (a.aplatir.y - 0.5) * 48, a.aplatir.rayon, 'flatten', 0.6, true); renderer.rebuildStaticInstances(); }
        else if (a.evenement) this.evenement(a.evenement);
      },
      lire() { return null },
      fiche: () => 'houle-cote',
      photo: () => { chauffer(Infinity); renderer.render(0); return canvas; },
      etat: donneesFond, restaurer: restaurerFond,
      son(actif) { enSon = actif; if (son) { son.setEnabled(actif).catch && son.setEnabled(actif).catch(() => {}); } },
      image(dt) {
        if (enPerte) return;
        if (chauffe > 0 && chauffer(12)) return;
        if (!S.pause) solver.step(dt * (S.lent ? 0.35 : 1));
        renderer.render(dt);
        if (son && enSon) son.update(solver, dt, renderer.camYaw);
        if (S.etiq && !renderer.mysteryMode) {
          for (let i = 0; i < solver.buoys.length; i++) {
            const b = solver.buoys[i], st = solver.sampleState(b.x, b.z), sp = renderer.worldToScreen(b.x, Math.max(st.b, st.eta) * renderer.exag + 1.85, b.z), el = buoyEls[i];
            if (sp && sp.x > -20 && sp.x < innerWidth + 20 && sp.y > -20 && sp.y < innerHeight + 20) { affiche(el, true); el.style.transform = 'translate(' + sp.x + 'px,' + sp.y + 'px) translate(-50%,-100%)'; } else affiche(el, false);   // déplacée sans refaire la mise en page
          }
        }
        tCoupe += dt; if (tCoupe > 0.2) { tCoupe = 0; if (S.onglet === 'mesurer' && lecture.coupe) lecture.coupe(); }
        tLum += dt; if (tLum > 30) { tLum = 0; lumiere(); }
      },
      detruire() { garde && garde.detruire(); try { son && son.setEnabled(false); } catch (x) { /* rien */ } renderer.liberer(); canvas.remove(); etiquettes.remove(); },
      _solver: solver, _coeur: () => (solver.__acc && solver.__acc.coeur) || 'js', _renderer: () => renderer, _etat: S
    };
  }

  (window.EAU_ESPACES = window.EAU_ESPACES || []).push({
    id: 'cote', nom: 'La côte', court: 'Côte', resume: 'Une maquette de côte : sculpte le fond, essaie la houle et le tsunami.',
    icone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18l5-7 3 4 4-6 6 9z"/><path d="M2 21c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.4 5-.6" opacity=".6"/></svg>',
    creer
  });
})(typeof window !== 'undefined' ? window : globalThis);
