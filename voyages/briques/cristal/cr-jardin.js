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
  const N_FIN = 36, T_POUSSE = 46, T_VIDE = 5;       // marches, puis secondes à vitesse 1
  const VUES = { bismuth: { az: 0.10, el: 0.66, zoom: 1 }, pres: { az: 0.34, el: 0.78, zoom: 0.47 }, verre: { az: 0.12, el: 0.16, zoom: 1 } };

  function creer(hote, ctx) {
    const V = window.VGL, toile = CR.noyau.toile(hote, { budget: 1.5e6, dprMax: 1.6 }), canvas = toile.canvas;
    let C = V.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'cristal jardin', perdu() { rb = rj = null; }, restaure() { naitre(); } });
    if (!C) { hote.appendChild(CR.noyau.el('p', 'cr-etiquette', 'Cette vue demande WebGL 2.')); }
    let rb = null, rj = null, foret = null, bois = null, L = 390, H = 844, D = 1, w = 2, h = 2, eveille = true, enPause = false, change = true;
    let mode = 'bismuth', pres = false, soir = false, outil = 'lampe', vitesse = 1, expo = 1, flou = 1;
    let amas = null, T = 0, T0 = 0, phase = 'refroid', tp = 0, graine = 7, verres = {}, sel = 'cuivre', gV = 2;
    let az = 0, el = 0, zoom = 1, azC = 0, elC = 0, zoomC = 1, calme = 9, temps = 0, douxM = !!ctx.reduit;
    const lampe = { x: 0.35, y: 0.6, f: 0, fc: 0 };
    function naitre() { if (!C) return; if (mode === 'verre') { rj = new CR.jardinRendu.Rendu(C); rj.images(foret, bois); } else rb = new CR.bismuthRendu.Rendu(C); change = true; }
    const cadrer = (net) => { const v = VUES[mode === 'verre' ? 'verre' : pres ? 'pres' : 'bismuth']; azC = v.az; elC = v.el; zoomC = v.zoom; if (net) { az = azC; el = elC; zoom = zoomC; } };
    const rendu = () => { if (!C || C.perdu) return null; if (mode === 'verre') { if (!rj) naitre(); return rj; } if (!rb) naitre(); return rb; };
    const verre = () => verres[sel] || (verres[sel] = (() => { const v = new CR.jardinCroissance.Verre(sel, gV); v.avancer(sel === 'sel' ? 3 : 5.5); return v; })());

    /* le bismuth : pousse → vidange → refroidit → (longtemps après) refond */
    function departBismuth(n, p) { amas = new CR.bismuth.Amas(graine); amas.avancer(n); phase = p; tp = 0; if (p === 'refroid') { T = 14; T0 = 0; tp = 14 - T_VIDE; } else { T = 0; T0 = 1e6; } }
    departBismuth(N_FIN, 'refroid');
    const niveauBain = () => (phase === 'pousse' ? 0.36 - 0.24 * amas.n / N_FIN : phase === 'vide' ? 0.12 - 0.22 * doux(0, T_VIDE, tp) : phase === 'refroid' ? -0.10 : -0.10 + 0.46 * doux(0, 9, tp));
    function vivreBismuth(dt) {
      const p = dt * vitesse; tp += p; T += p;
      if (phase === 'pousse') { amas.enfonce = 0; amas.avancer(Math.min(1.5, p * N_FIN / T_POUSSE)); if (amas.n >= N_FIN) { phase = 'vide'; tp = 0; T0 = T; ctx.son.jouer('metal', { force: 0.4 }); ctx.emettre('reglages'); } }
      else if (phase === 'vide') { if (tp > T_VIDE) { phase = 'refroid'; tp = 0; } }
      else if (phase === 'refroid') { if (tp > 170 && calme > 40 && !douxM) refondre(); }
      else if (phase === 'fond') { amas.enfonce = 2.6 * doux(1, 11, tp); if (tp > 11) { graine = (graine * 16807 + 11) % 2147483647; departBismuth(1.2, 'pousse'); ctx.emettre('reglages'); } }
    }
    function refondre() { if (phase === 'fond') return; phase = 'fond'; tp = 0; ctx.emettre('reglages'); }

    /* l'œil */
    function vue() {
      const m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, a = L / H, dec = [0, (m.bas - m.haut) / H * 0.7];
      if (mode === 'verre') { const fov = 0.52, d = zoom * Math.max(3.55 / (2 * Math.tan(fov / 2)), 2.75 / (2 * Math.tan(fov / 2) * a)), c = [0, 1.18, 0]; return { vue: { oeil: oeil(c, d), cible: c, fov, decalage: dec, foyer: d - 0.5 }, d }; }
      const fov = 0.55, d = zoom * Math.max(5.4 / (2 * Math.tan(fov / 2)), 3.7 / (2 * Math.tan(fov / 2) * a)), k = doux(0.95, 0.5, zoom), c = [0.05 * k, 0.32 + 0.30 * k, 0.1 + 0.25 * k];
      return { vue: { oeil: oeil(c, d), cible: c, fov, decalage: dec, foyer: d - 0.9 }, d };
    }
    const oeil = (c, d) => [c[0] + d * Math.cos(el) * Math.sin(az), c[1] + d * Math.sin(el), c[2] + d * Math.cos(el) * Math.cos(az)];
    function options() {
      const v = vue(), bouge = calme < 0.6; lampe.f += (lampe.fc - lampe.f) * 0.12;
      const vie = douxM ? 0 : temps, lx = lampe.fc > 0.5 ? lampe.x : 0.25 + 0.55 * Math.sin(vie * 0.23), ly = lampe.fc > 0.5 ? lampe.y : 0.55 + 0.25 * Math.sin(vie * 0.31 + 1);
      const f = 0.35 + 0.65 * lampe.f, coul = soir ? [1.0, 0.72, 0.42] : [1.0, 0.86, 0.68], base = { vue: v.vue, soir, expo: expo * (soir ? 1.45 : 0.95), alpha: bouge || (mode !== 'verre' && phase === 'fond') ? 0.34 : mode !== 'verre' && phase === 'pousse' ? 0.16 : 0.11, t: temps };
      if (mode === 'verre') return Object.assign(base, { verre: verre(), expo: expo * (soir ? 1.7 : 1), pupille: 0.045 * flou * zoom, lampe: [lx * 2.4, 0.5 + ly * 2.2, 1.9, 0], lampeC: coul.map((c) => c * 9 * f) });
      const r = v.vue, dx = Math.cos(az) * lx * 1.5, dz = -Math.sin(az) * lx * 1.5, b = [dx + Math.sin(az) * 0.55, 0.55 + ly * 0.9, dz + Math.cos(az) * 0.55], n = Math.hypot(...b);
      return Object.assign(base, { amas, bain: { y: niveauBain(), r: 3.3, fige: phase === 'refroid' ? doux(2, 16, tp) : phase === 'fond' ? 1 - doux(0, 4, tp) : 0, bord: 0.5 }, temps: [phase === 'pousse' ? 0 : T, phase === 'pousse' ? 1e5 : T0, T_VIDE, 1.5], oxyde: phase === 'fond' ? 1 - doux(0, 8, tp) : 1,
        pupille: 0.055 * flou * zoom, lampe: [b[0] / n, b[1] / n, b[2] / n, 0.984], lampeC: coul.map((c) => c * 6.5 * f) });
    }
    function mesurer() { const k = toile.tailler(L, H, D, ctx.qualite ? ctx.qualite.echelle : 1); w = k.w; h = k.h; change = false; }
    function image(t, dt) {
      if (!eveille || !C || C.perdu) return; const R = rendu(); if (!R || !R.programmesSains) return; if (change) mesurer(); R.taille(w, h);
      dt = Math.min(0.5, dt || 0); temps += dt; calme += dt;
      if (!enPause) { if (mode === 'verre') verre().avancer(Math.min(0.12, dt * vitesse / 32)); else vivreBismuth(dt); }
      const k = 1 - Math.exp(-dt * 5), vie = douxM || calme < 3 ? 0 : 1; if (vie && !tenus.size) { azC += Math.cos(temps * 0.11) * 0.010 * dt; }
      az += (azC - az) * k; el += (elC - el) * k; zoom += (zoomC - zoom) * k; R.dessiner(options());
    }

    /* les gestes : un doigt porte la lampe et tourne la pièce ; deux doigts approchent */
    const tenus = new Map(); let ecart = 0;
    const poser = (e) => { const r = canvas.getBoundingClientRect(); lampe.x = (e.clientX - r.left) / r.width * 2 - 1; lampe.y = 1 - (e.clientY - r.top) / r.height; };
    const bas = (e) => { tenus.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } poser(e); lampe.fc = 1; calme = 0; if (tenus.size === 2) { const p = [...tenus.values()]; ecart = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); } };
    const va = (e) => {
      const a = tenus.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; tenus.set(e.pointerId, [e.clientX, e.clientY]); calme = 0; poser(e);
      if (tenus.size === 1) { azC -= dx / Math.min(L, H) * 2.4; elC = borne(elC + dy / Math.min(L, H) * 1.8, mode === 'verre' ? 0.03 : 0.24, mode === 'verre' ? 0.75 : 1.25); if (mode === 'verre') azC = borne(azC, -0.75, 0.75); if (outil === 'chaud') chauffer(0.04); }
      else if (tenus.size === 2) { const p = [...tenus.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (ecart > 10 && d > 10) zoomC = borne(zoomC * ecart / d, 0.3, 1.35); ecart = d; }
    };
    const fin = (e) => { if (!tenus.delete(e.pointerId)) return; if (!tenus.size) lampe.fc = 0; calme = 0; };
    const roue = (e) => { e.preventDefault(); zoomC = borne(zoomC * Math.exp(e.deltaY * 0.001), 0.3, 1.35); calme = 0; };
    function chauffer(x) { if (mode === 'verre') { const v = verre(); v.T = borne(v.T + x * 12, 8, 45); ctx.emettre('reglages'); } }
    canvas.addEventListener('pointerdown', bas); canvas.addEventListener('pointermove', va); canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin); canvas.addEventListener('wheel', roue, { passive: false });
    const oubli = ctx.qualite && ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { change = true; }) : null;
    Promise.all([CR.noyau.image('vitre-foret'), CR.noyau.image('jardin-bois')]).then(([a, b]) => { foret = a; bois = b; if (rj && C && !C.perdu) rj.images(a, b); });

    function aller(m) { if (m === mode) return; mode = m; if (C && !C.perdu) { const vieux = m === 'verre' ? rb : rj; if (vieux) { C.toutLiberer(); rb = rj = null; } } pres = false; change = true; cadrer(true); ctx.emettre('reglages'); }
    cadrer(true);

    const DEPARTS = [
      { id: 'naissance', nom: 'Bain de métal', phrase: 'Le bismuth fondu refroidit. Les premières marches sortent.' }, { id: 'argent', nom: 'Sorti du bain', phrase: 'Le métal est nu, argenté. Regarde les couleurs venir.' },
      { id: 'arcenciel', nom: 'Escaliers arc-en-ciel', phrase: 'Chaque teinte est une épaisseur d’oxyde.' },
      { id: 'cuivre', nom: 'Sulfate de cuivre', phrase: 'Un germe bleu au bout d’un fil, en quelques jours.' }, { id: 'alun', nom: 'Alun', phrase: 'Une double pyramide transparente.' }, { id: 'sel', nom: 'Sel de cuisine', phrase: 'Un cube, parce que ses atomes sont rangés en cube.' }];
    const inst = {
      taille(l, ht, d) { L = l; H = ht; D = d; change = true; if (!w || w < 3) mesurer(); },
      image, actif(o) { eveille = !!o; }, pause(o) { enPause = !!o; }, enPause: () => enPause, doux(o) { douxM = !!o; },
      recommencer() { if (mode === 'verre') { delete verres[sel]; gV = gV % 900 + 1; const v = (verres[sel] = new CR.jardinCroissance.Verre(sel, gV)); v.avancer(0.4); } else refondre(); ctx.emettre('action'); },
      reglages: () => [{ cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 0.25, max: 4, pas: 0.25, valeur: vitesse, unite: '×', groupe: 'temps' }]
        .concat(mode === 'verre' ? [{ cle: 'sel', nom: 'Dans le verre', type: 'choix', options: [{ id: 'cuivre', nom: 'Sulfate de cuivre' }, { id: 'alun', nom: 'Alun' }, { id: 'sel', nom: 'Sel' }], valeur: sel, groupe: 'matiere' }, { cle: 'T', nom: 'Température de l’eau', type: 'curseur', min: 8, max: 45, pas: 1, valeur: Math.round(verre().T), unite: '°C', groupe: 'matiere' }, { cle: 'evap', nom: 'Évaporation', type: 'curseur', min: 0, max: 3, pas: 0.1, valeur: verre().evap, unite: '×', groupe: 'matiere' }] : [])
        .concat([{ cle: 'expo', nom: 'Clarté', type: 'curseur', min: 0.5, max: 2, pas: 0.05, valeur: expo, groupe: 'lumiere' }, { cle: 'flou', nom: 'Flou de profondeur', type: 'curseur', min: 0, max: 3, pas: 0.1, valeur: flou, groupe: 'lumiere' }]),
      regler(c, v) { if (c === 'vitesse') vitesse = +v; else if (c === 'expo') expo = +v; else if (c === 'flou') flou = +v; else if (c === 'sel' && CR.jardinCroissance.SELS[v]) { sel = v; ctx.emettre('reglages'); } else if (c === 'T') verre().T = +v; else if (c === 'evap') verre().evap = +v; },
      prereglages: () => DEPARTS,
      appliquer(id) {
        if (id === 'cuivre' || id === 'alun' || id === 'sel') { sel = id; aller('verre'); ctx.emettre('reglages'); return; }
        aller('bismuth'); if (id === 'naissance') departBismuth(8.5, 'pousse'); else { departBismuth(N_FIN, 'refroid'); T = id === 'argent' ? 0.5 : 90; tp = Math.max(0, T - T_VIDE); } ctx.emettre('reglages');
      },
      actions: () => [{ id: 'bismuth', nom: 'Bismuth', actif: mode === 'bismuth' }, { id: 'verre', nom: 'Verre', actif: mode === 'verre' }, { id: 'pres', nom: 'De près', actif: pres }, { id: 'soir', nom: 'Le soir', actif: soir }],
      action(id) { if (id === 'soir') soir = !soir; else if (id === 'pres') { pres = !pres; if (mode === 'verre') { zoomC = pres ? 0.5 : 1; } else cadrer(false); } else aller(id); calme = 0; ctx.emettre('reglages'); },
      outils: () => [{ id: 'lampe', nom: 'Lampe', icone: IC.lampe, actif: outil === 'lampe' }].concat(mode === 'verre' ? [{ id: 'chaud', nom: 'Réchauffer', icone: IC.chaud, actif: outil === 'chaud' }] : []), outil(id) { outil = id; },
      legende() {
        if (mode === 'verre') { const v = verre(); return { titre: v.S.nom + ', jour ' + Math.floor(v.jour + 1), texte: 'L’eau s’évapore, le cristal prend ce qu’elle ne peut plus garder. Sa forme répète celle de ses atomes.' }; }
        return phase === 'pousse' ? { titre: 'Le bismuth se construit', texte: 'Les arêtes avancent plus vite que les faces : il se forme un escalier. En vrai, tout cela se passe caché sous le métal liquide.' }
          : { titre: 'Des couleurs sans peinture', texte: 'Une peau d’oxyde de quelques dizaines de millionièmes de millimètre trie la lumière. Plus elle épaissit, plus la teinte change.' };
      },
      ouvrirSur(cible, d) { if (cible === 'jardin') aller('verre'); else if (cible === 'bismuth') aller('bismuth'); if (d && d.etat) inst.restaurer(d.etat); },
      etat: () => ({ v: 1, banc: 'jardin', mode, pres, soir, vitesse, expo, flou, sel, bismuth: Object.assign(amas.etat(), { phase, tp, T, T0 }), verre: verre().etat(), oeil: [azC, elC, zoomC] }),
      restaurer(e) {
        if (!e) return; if (e.verre) { sel = e.verre.sel || sel; verres[sel] = CR.jardinCroissance.Verre.de(e.verre); } if (e.mode) aller(e.mode); if ('soir' in e) soir = !!e.soir; if ('pres' in e) pres = !!e.pres; for (const [k, f] of [['vitesse', (v) => { vitesse = v; }], ['expo', (v) => { expo = v; }], ['flou', (v) => { flou = v; }]]) if (typeof e[k] === 'number') f(e[k]);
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
        const v = verre(), P = new Float32Array(CR.jardinCroissance.CMAX * CR.jardinCroissance.FMAX * 4), B = new Float32Array(CR.jardinCroissance.CMAX * 4), nb = v.plans(P, B), R = v.cristaux[0].t * 2.1, y0 = B[1], F = CR.jardinCroissance.FMAX; let max = 1e-3;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i / n * 2 - 1) * R, y = y0 + (1 - j / n * 2) * R; let s = 0; for (let c = 0; c < nb; c++) { if (B[c * 4 + 1] < 0.4) continue; let a = -9, z = 9; for (let f = 0; f < v.hab.length; f++) { const k = (c * F + f) * 4, h = P[k + 3] - P[k] * x - P[k + 1] * y, d = P[k + 2]; if (Math.abs(d) < 1e-6) { if (h < 0) a = 99; } else if (d < 0) a = Math.max(a, h / d); else z = Math.min(z, h / d); } if (z > a) { s += z - a; or[j * n + i] = (c * 0.37) % 1; ag[j * n + i] = Math.min(1, (z - a) / R); } } ep[j * n + i] = s; if (s > max) max = s; }
        for (let k = 0; k < ep.length; k++) ep[k] /= max;
        return CR.noyau.plaqueCreer({ type: sel === 'sel' ? 'sel' : sel, nom: v.S.nom, graine: gV, l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: inst.etat() });
      },
      photo(largeur) {
        const R = rendu(), s = document.createElement('canvas'), l = Math.min(largeur || 1600, 2600), ht = Math.round(l * H / L); s.width = l; s.height = ht; if (!R) return Promise.resolve(s);
        canvas.width = l; canvas.height = ht; R.taille(l, ht); const o = options(); R.neuf = true; for (let i = 0; i < 32; i++) { o.alpha = 1 / (i + 1); R.dessiner(o); }
        s.getContext('2d').drawImage(canvas, 0, 0); change = true; mesurer(); R.taille(w, h); const p = options(); for (let i = 0; i < 6; i++) { p.alpha = 1 / (i + 1); R.dessiner(p); } return Promise.resolve(s);
      },
      detruire() { if (oubli) oubli(); eveille = false; if (C) { C.toutLiberer(); const x = C.gl.getExtension('WEBGL_lose_context'); if (C.garde && C.garde.arreter) C.garde.arreter(); if (x) x.loseContext(); } canvas.remove(); C = null; }
    };
    return inst;
  }
  CR.bancs.jardin = { id: 'jardin', nom: 'Le jardin de cristaux', phrase: 'Du bismuth en escaliers, et des cristaux qui poussent au bout d’un fil.', creer };
})(window.CR);
