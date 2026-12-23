/* Le Cristal · le banc « cuve » : la cuve d'eau surfondue et la chaufferette (CR.bancs.cuve).
   La boucle, les gestes et l'état ; la simulation est dans cr-cuve-sim.js, les rendus dans cr-cuve-rendu.js et cr-poche.js. */
(function (CR) {
  'use strict';

  const K_LAT = 1.6, RAPPEL = 1.5, CADENCE = 200;      // pas de calcul par seconde à la vitesse 1
  const icone = (d) => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const ICONES = {
    sonde: icone('M10 4a2 2 0 0 1 4 0v9.3a4 4 0 1 1-4 0zM12 9v7'),
    germe: icone('M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6l-2-1.6M12 6l2-1.6M12 18l-2 1.6M12 18l2 1.6'),
    chaud: icone('M12 21c-4 0-6-2.6-6-5.6 0-4 4-5.4 4-9.9 3 1.6 4 4 3.6 6.4 1-.4 1.8-1.4 1.9-2.6C17.3 11 18 13 18 15.4 18 18.400 16 21 12 21z'),
    froid: icone('M12 3v18M3 12h18M6 6l12 12M18 6L6 18'),
  };
  const virgule = (x, d) => x.toFixed(d === undefined ? 1 : d).replace('.', ',').replace('-', '−');

  function creer(hote, ctx) {
    const N = CR.noyau;
    const toile = N.toile(hote, { budget: 1.5e6, dprMax: 2 });
    const canvas = toile.canvas;
    canvas.classList.add('cr-cuve-toile');
    let C = null, sim = null, vue = null, poche = null;
    const textures = { bois: null, ardoise: null };
    const reg = { scene: 'cuve', surfusion: 6, vitesse: 1, matiere: 'glace', auto: true };
    let L = 0, Hh = 0, dpr = 1, dim = null, cam = null, actif = true, pause = false, mort = false;
    let outil = 'germe', thermique = false, uTherm = 0, temps = 0, acc = 0, rattrapage = 0, sale = true;
    let msPas = 0, mesure = { solide: 0, T: 0 }, tMesure = 0, calme = 0, fonte = 0, solideAvant = 0, sansToucher = 0, rappelFort = 0;
    const doigts = new Map();
    let retailler = false, doux = false, muet = false;
    const germeVu = [0, 0, 0, 0], sondeVue = [0, 0, 0, 0];
    let sonde = null;

    const etiquette = N.el('div', 'cr-etiquette cr-cuve-etiquette'); etiquette.hidden = true; hote.appendChild(etiquette);
    const echelle = N.el('div', 'cr-etiquette cr-cuve-echelle'); echelle.hidden = true; hote.appendChild(echelle);

    /* ── dimensions de la grille : côté court, côté long ── */
    const COURT = ctx.qualite.niveau === 'eco' ? 208 : 256;
    const LONG = Math.round(COURT * 1.6);
    const DEMI_A = 1, DEMI_B = LONG / COURT;
    const T0 = () => 1 - K_LAT * (0.45 + (reg.surfusion - 2) * 0.044);
    const enDegres = (T) => (T - 1) / (1 - T0()) * reg.surfusion;
    const paysage = () => L > Hh * 1.05;
    const demi = () => (paysage() ? [DEMI_B, DEMI_A] : [DEMI_A, DEMI_B]);
    const matriceM = () => (paysage() ? [0, 1 / (2 * DEMI_B), -1 / (2 * DEMI_A), 0] : [1 / (2 * DEMI_A), 0, 0, 1 / (2 * DEMI_B)]);
    /* monde ↔ cases (la grille suit la cuve quand l'écran tourne) */
    const enCase = (x, y) => { const m = matriceM(); return [(m[0] * x + m[2] * y + 0.5) * COURT, (m[1] * x + m[3] * y + 0.5) * LONG]; };
    const angleGrille = (a) => (paysage() ? a + Math.PI / 2 : a);

    function regleSim() {
      const p = sim.p;
      p.symetrie = reg.matiere === 'glace' ? 6 : 4;
      p.delta = reg.matiere === 'glace' ? 0.042 : 0.052;
      p.K = K_LAT; p.bain = T0(); p.fonte = 0.05;
      p.rappel = RAPPEL;
    }

    function monter() {
      sim = CR.cuveSim.creer(C, { l: COURT, h: LONG });
      vue = CR.cuveRendu.creer(C, sim, textures);
      regleSim();
    }

    /* un premier cristal est déjà pris contre la paroi : la cuve n'arrive jamais vide */
    function ouverture() {
      sim.vider(T0());
      sim.evenement({ germe: true, x: COURT * 0.27, y: LONG * 0.74, r: 3, ori: 0.21 });
      sim.avancer(1500);
      sale = true;
    }

    function calibrer() {
      sim.avancer(2); sim.sonder(1, 1);
      const t0 = performance.now();
      sim.avancer(8); sim.sonder(1, 1);
      msPas = Math.max(0.05, (performance.now() - t0) / 8);
    }

    function neuf() {
      sim.vider(T0()); regleSim(); acc = 0; rattrapage = 0; fonte = 0; calme = 0; solideAvant = 0; sale = true; sonde = null;
      ctx.son.jouer('eau', { force: 0.5 });
      ctx.emettre('reglages');
    }
    /* mêmes gestes aux mêmes instants : autre matière, autre architecture */
    function rejouer(cible, journal) {
      const ev = journal || sim.evenements.slice();
      sim.vider(T0()); regleSim();
      for (const e of ev) sim.evenements.push(e);
      rattrapage = cible; sale = true;
    }

    /* ── taille ── */
    function taille(l, h, d) {
      L = l; Hh = h; dpr = d || 1;
      dim = toile.tailler(l, h, dpr, ctx.qualite.echelle);
      cam = null;
      if (poche) poche.taille(dim, marges());
      sale = true;
    }
    const marges = () => (ctx.marges ? ctx.marges() : { haut: 0, bas: 0 });
    function camera(w, hp, mg, k) {
      const [a, b] = demi();
      const pts = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        pts.push([sx * (a + 0.085), sy * (b + 0.085), 0.15]);
        pts.push([sx * (a + 0.085), sy * (b + 0.085), -0.54]);
      }
      return CR.cuveRendu.camera(w, hp, mg, k, pts, 0.21);
    }

    function uniformes(c, w, hp, th) {
      const lent = doux || ctx.reduit ? 0.2 : 1;
      const az = 2.3 + 0.75 * Math.sin(temps * 0.14 * lent) + 0.2 * Math.sin(temps * 0.051 * lent), el = 0.42;
      return {
        uRes: [w, hp], uCentre: c.centre, uFoc: c.foc, uT: temps, uTherm: th, uMat: reg.matiere === 'glace' ? 0 : 1,
        uOeil: c.oeil, uDroite: c.droite, uHaut: c.haut, uAvant: c.avant,
        uLampe: [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)],
        uDemi: demi(), uM: matriceM(), uGerme: germeVu, uSonde: sondeVue, uBain: T0(),
      };
    }

    /* ── une image ── */
    function avancer(dt) {
      if (reg.auto && mesure.solide > 0.42 && calme > 6 && sansToucher > 40 && !fonte) fonte = 1;
      if (fonte > 0) {
        // la cuve se réchauffe doucement, fond, puis repart surfondue
        sim.p.bain = 1.9; sim.p.rappel = 2.2; sim.p.fonte = 0.012;
        fonte += dt;
        if (mesure.solide < 0.004 && fonte > 2) { neuf(); const r = N.alea((temps * 1000) | 0); for (let i = 0; i < 2; i++) sim.evenement({ germe: true, x: COURT * (0.2 + 0.6 * r()), y: LONG * (0.2 + 0.6 * r()), r: 3, ori: r() * 3.14 }); }
      } else {
        sim.p.bain = T0();
        sim.p.rappel = rappelFort > 0 ? 3 : RAPPEL;
        sim.p.fonte = 0.05;
      }
      rappelFort = Math.max(0, rappelFort - dt);
      // quand plus rien ne pousse, seule la chaleur diffuse : quelques pas suffisent
      const cad = calme > 9 && !fonte && !doigts.size ? 30 : CADENCE;
      acc += Math.min(dt, 0.34) * cad * reg.vitesse;
      // jamais plus de travail en une image qu'un tiers de seconde de croissance
      const plafond = Math.max(4, Math.ceil(CADENCE * reg.vitesse * 0.34));
      let n = Math.min(plafond, Math.floor(acc));
      acc = Math.min(acc - n, plafond);
      if (rattrapage > sim.pas) n = Math.min(Math.max(n, Math.max(24, Math.ceil(40 / msPas))), rattrapage - sim.pas);
      // eau neuve et rien à faire croître : inutile de calculer
      if (!sim.evenements.length) { n = 0; acc = 0; }
      if (n > 0) { sim.avancer(n); sale = true; }
      return n;
    }

    function image(t, dt) {
      if (!actif || !C || C.perdu || !dim) return;
      // la définition ne change qu'ici, avant tout dessin
      if (retailler) { retailler = false; taille(L, Hh, dpr); }
      temps += dt; sansToucher += dt;
      if (poche && reg.scene === 'poche') { poche.image(pause ? 0 : dt, temps, muet); return; }
      gestesContinus(dt);
      if (!pause) avancer(dt);
      else if (sim.curseur < sim.evenements.length) { sim.avancer(1); sale = true; }
      if (sale) { vue.majRelief(); sale = false; }
      if ((tMesure += dt) > 0.6) {
        mesure = sim.mesurer();
        const v = Math.max(0, mesure.solide - solideAvant) / tMesure;
        solideAvant = mesure.solide;
        calme = v < 0.0015 ? calme + tMesure : 0;
        ctx.son.continu('front', Math.min(1, v * 14));
        tMesure = 0;
      }
      uTherm += ((thermique ? 1 : 0) - uTherm) * Math.min(1, dt * 7);
      if (Math.abs(uTherm - (thermique ? 1 : 0)) < 0.01) uTherm = thermique ? 1 : 0;
      majSonde(dt);
      if (!cam) { cam = camera(dim.w, dim.h, marges(), dim.k); placerEchelle(); }
      if (!muet) vue.dessiner(null, uniformes(cam, dim.w, dim.h, uTherm));
    }

    function placerEchelle() {
      echelle.hidden = !(thermique && reg.scene === 'cuve');
      if (echelle.hidden) return;
      echelle.style.bottom = (marges().bas + 10) + 'px';
      echelle.innerHTML = '<span>' + virgule(enDegres(T0()), 0) + ' °C<small>l’eau au départ</small></span><i></i><span>0 °C<small>au front qui gèle</small></span>';
    }

    /* ── sonde ── */
    function majSonde(dt) {
      if (!sonde) { sondeVue[3] = Math.max(0, sondeVue[3] - dt * 3); if (!sondeVue[3]) etiquette.hidden = true; return; }
      sonde.age += dt; sonde.relu -= dt;
      if (sonde.relu <= 0) {
        sonde.relu = 0.3;
        const c = enCase(sonde.x, sonde.y), m = sim.sonder(c[0], c[1]);
        const solide = m.phi > 0.5, j = reg.matiere === 'glace' ? 6 : 4;
        const pas = 360 / j, deg = ((((m.ori * 180 / Math.PI) - (paysage() ? 90 : 0)) % pas) + pas) % pas;
        const nom = solide ? (reg.matiere === 'glace' ? 'Glace' : 'Cristal') : (m.T > 0.85 ? 'Eau réchauffée' : 'Eau surfondue');
        sondeVue[2] = solide ? m.ori - (paysage() ? Math.PI / 2 : 0) : 0;
        etiquette.innerHTML = '<b>' + nom + ' · ' + virgule(enDegres(Math.min(m.T, 1.02))) + ' °C</b>' + (solide ? '<small>axe du grain à ' + Math.round(deg) + '°</small>' : '<small>sous 0 °C, encore liquide</small>');
      }
      sondeVue[0] = sonde.x; sondeVue[1] = sonde.y; sondeVue[3] = sonde.age > 5 ? Math.max(0, 6 - sonde.age) : 1;
      etiquette.hidden = sondeVue[3] <= 0;
      if (cam) {
        const e = cam.voir([sonde.x, sonde.y, 0]);
        etiquette.style.left = Math.max(84, Math.min(L - 84, e[0] / dim.k)) + 'px';
        etiquette.style.top = Math.max(marges().haut + 8, e[1] / dim.k - 66) + 'px';
      }
      if (sonde.age > 6) sonde = null;
    }

    /* ── gestes ── */
    const lieu = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const monde = (p) => cam.viser(p[0] * dim.k, p[1] * dim.k, 0);
    const dansCuve = (m) => { const [a, b] = demi(); return Math.abs(m[0]) < a - 0.02 && Math.abs(m[1]) < b - 0.02; };
    function bas(ev) {
      sansToucher = 0; fonte = 0;
      const p = lieu(ev);
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
      if (poche && reg.scene === 'poche') { poche.bas(ev.pointerId, p, ev.timeStamp); return; }
      if (!cam) return;
      const m = monde(p);
      if (!dansCuve(m)) return;
      const d = { p, p0: p, m, m0: m, t0: ev.timeStamp, ori: null, mode: outil };
      if (outil === 'germe') {
        const c = enCase(m[0], m[1]);
        if (sim.sonder(c[0], c[1]).phi > 0.5) d.mode = 'sonde';
        else {
          const r = N.alea(((c[0] | 0) * 7919 + (c[1] | 0) * 104729) | 0);
          d.ori = r() * Math.PI; germeVu[0] = m[0]; germeVu[1] = m[1]; germeVu[2] = d.ori; germeVu[3] = 1; d.ghost = true;
        }
      }
      if (d.mode === 'sonde') sonde = { x: m[0], y: m[1], age: 0, relu: 0 };
      doigts.set(ev.pointerId, d);
    }
    function bouge(ev) {
      const p = lieu(ev);
      if (poche && reg.scene === 'poche') { poche.bouge(ev.pointerId, p); return; }
      const d = doigts.get(ev.pointerId);
      if (!d || !cam) return;
      sansToucher = 0;
      d.p = p; d.m = monde(p);
      if (d.ghost && Math.hypot(p[0] - d.p0[0], p[1] - d.p0[1]) > 12) {
        d.ori = Math.atan2(d.m[1] - d.m0[1], d.m[0] - d.m0[0]);
        germeVu[2] = d.ori; d.tourne = true;
      }
      if (d.mode === 'sonde' && sonde) { sonde.x = d.m[0]; sonde.y = d.m[1]; sonde.age = 0; if (sonde.relu > 0.1) sonde.relu = 0.1; }
    }
    function fin(ev, annule) {
      if (poche && reg.scene === 'poche') { poche.haut(ev.pointerId, annule); return; }
      const d = doigts.get(ev.pointerId);
      if (!d) return;
      doigts.delete(ev.pointerId);
      if (d.ghost) {
        germeVu[3] = 0;
        if (!annule) {
          const c = enCase(d.m0[0], d.m0[1]);
          sim.evenement({ germe: true, x: c[0], y: c[1], r: 3, ori: angleGrille(d.ori) });
          rappelFort = 0; calme = 0;
          ctx.son.jouer('germe', { force: 0.8, pan: d.m0[0] / demi()[0], hauteur: 0.6 });
          ctx.vibrer(8);
          ctx.emettre('action');
        }
      }
    }
    function gestesContinus(dt) {
      for (const d of doigts.values()) {
        if (d.mode !== 'chaud' && d.mode !== 'froid') continue;
        const c = enCase(d.m[0], d.m[1]);
        sim.evenement({ x: c[0], y: c[1], r: 16, chaleur: (d.mode === 'chaud' ? 2.4 : -1.6) * Math.min(dt, 0.1) });
        sondeVue[0] = d.m[0]; sondeVue[1] = d.m[1]; sondeVue[2] = 0; sondeVue[3] = 0.8;
        sale = true; calme = 0;
      }
    }
    canvas.addEventListener('pointerdown', bas);
    canvas.addEventListener('pointermove', bouge);
    canvas.addEventListener('pointerup', (e) => fin(e, false));
    canvas.addEventListener('pointercancel', (e) => fin(e, true));

    /* ── passage cuve ↔ chaufferette ── */
    function aller(scene) {
      reg.scene = scene;
      doigts.clear(); germeVu[3] = 0; sonde = null; sondeVue[3] = 0; etiquette.hidden = true;
      thermique = false; uTherm = 0; echelle.hidden = true; sale = true;
      ctx.son.continu('front', 0);
      if (scene === 'poche') {
        if (!poche && CR.poche) { poche = CR.poche.creer({ C, hote, ctx, textures, toile }); if (dim) poche.taille(dim, marges()); }
        if (poche) poche.actif(true); else reg.scene = 'cuve';
      } else if (poche) poche.actif(false);
      cam = null;
      ctx.emettre('reglages'); ctx.emettre('neuf');
    }

    /* ── le montage ── */
    function contexte() {
      C = VGL.creer(canvas, {
        nom: 'cr-cuve', depth: false,
        perdu() { sim = null; vue = null; textures.bois = textures.ardoise = null; if (poche) poche.perdu(); },
        restaure() {
          const journal = journalGarde, cible = pasGarde;
          monter(); charger(); if (journal) rejouer(cible, journal);
          if (poche) poche.restaure();
        },
      });
    }
    let journalGarde = null, pasGarde = 0;
    canvas.addEventListener('webglcontextlost', () => { if (sim) { journalGarde = sim.evenements.slice(); pasGarde = sim.pas; } });

    function charger() {
      for (const [cle, nom] of [['bois', 'cuve-bois'], ['ardoise', 'cuve-ardoise']]) {
        N.image(nom).then((im) => {
          if (!im || mort || !C || C.perdu) return;
          textures[cle] = C.texture(0, 0, { source: im, repete: true, mip: true });
          sale = true;
        });
      }
    }

    const oublierQualite = ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { retailler = true; }) : null;
    contexte();
    if (!C) { hote.textContent = 'La cuve a besoin de WebGL 2.'; return { taille() {}, image() {}, actif() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: 'cuve' }), restaurer() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() {} }; }
    monter(); charger(); calibrer(); ouverture();

    /* ── plaque et photo ── */
    function plaque() {
      if (poche && reg.scene === 'poche') return poche.plaque();
      const d = sim.lireTout(), n = COURT;
      // le carré de la cuve qui porte le plus de glace
      let meilleur = 0, y0 = 0;
      const rang = new Float32Array(LONG);
      for (let y = 0; y < LONG; y++) for (let x = 0; x < COURT; x++) if (d[(y * COURT + x) * 4] > 0.5) rang[y]++;
      for (let y = 0; y + n <= LONG; y += 4) { let s = 0; for (let k = 0; k < n; k++) s += rang[y + k]; if (s > meilleur) { meilleur = s; y0 = y; } }
      if (!meilleur) return null;
      const ep = new Float32Array(n * n), or = new Float32Array(n * n), ag = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const s = ((y0 + n - 1 - y) * COURT + x) * 4, i = y * n + x;
        if (d[s] <= 0.5) continue;
        const age = d[s + 3] < 0 ? 0 : d[s + 3] / Math.max(1, sim.pas);
        ep[i] = Math.max(0.05, d[s] * (0.95 - 0.55 * age));
        or[i] = ((d[s + 2] % Math.PI) + Math.PI) % Math.PI / Math.PI;
        ag[i] = age;
      }
      return N.plaqueCreer({ type: 'cuve', nom: reg.matiere === 'glace' ? 'Glace de la cuve' : 'Cristaux à quatre branches', graine: sim.pas, l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: instance.etat() });
    }

    function photo(largeur) {
      if (poche && reg.scene === 'poche') return poche.photo(largeur);
      const w = Math.max(64, Math.round(largeur || 1600)), hp = Math.max(64, Math.round(w * Hh / Math.max(1, L)));
      const cible = C.cible(w, hp, { format: 'rgba8' });
      vue.majRelief();
      const c = camera(w, hp, { haut: 0, bas: 0 }, w / Math.max(1, L));
      const g = germeVu[3], s = sondeVue[3]; germeVu[3] = 0; sondeVue[3] = 0;
      vue.dessiner(cible, uniformes(c, w, hp, uTherm));
      germeVu[3] = g; sondeVue[3] = s;
      const px = C.lire(cible); C.liberer(cible);
      return Promise.resolve(CR.cuveRendu.enCanevas(px, w, hp));
    }

    const instance = {
      taille, image,
      actif(oui) { actif = !!oui; if (!oui) { ctx.son.continu('front', 0); doigts.clear(); germeVu[3] = 0; } if (poche && reg.scene === 'poche') poche.actif(oui); },
      pause(oui) { pause = !!oui; },
      doux(oui) { doux = !!oui; },
      enPause: () => pause,
      recommencer() { if (poche && reg.scene === 'poche') poche.recommencer(); else neuf(); },
      reglages() {
        if (reg.scene === 'poche' && poche) return poche.reglages();
        return [
          { cle: 'surfusion', nom: 'Surfusion', type: 'curseur', min: 2, max: 10, pas: 0.5, valeur: reg.surfusion, unite: '°C sous 0', groupe: 'matiere' },
          { cle: 'matiere', nom: 'La matière', type: 'choix', valeur: reg.matiere, options: [{ id: 'glace', nom: 'Glace (six branches)' }, { id: 'modele', nom: 'Modèle (quatre branches)' }], groupe: 'matiere' },
          { cle: 'vitesse', nom: 'Le temps', type: 'curseur', min: 0.25, max: 3, pas: 0.25, valeur: reg.vitesse, unite: '×', groupe: 'temps' },
          { cle: 'auto', nom: 'Fondre et recommencer seul', type: 'bascule', valeur: reg.auto, groupe: 'temps' },
        ];
      },
      regler(cle, v) {
        if (reg.scene === 'poche' && poche) { poche.regler(cle, v); return; }
        if (cle === 'matiere') { if (v === reg.matiere) return; reg.matiere = v; rejouer(sim.pas); }
        else if (cle === 'surfusion') { reg.surfusion = +v; rappelFort = 1.5; placerEchelle(); sim.p.bain = T0(); }
        else if (cle === 'vitesse') reg.vitesse = +v;
        else if (cle === 'auto') reg.auto = !!v;
        sale = true;
      },
      prereglages: () => [
        { id: 'trois', nom: 'Trois germes', phrase: 'Trois cristaux, trois orientations : regarde leurs fronts se rencontrer.' },
        { id: 'un', nom: 'Un seul cristal', phrase: 'Au milieu de la cuve, il a toute la place.' },
        { id: 'quatre', nom: 'Quatre branches', phrase: 'Les mêmes germes dans un matériau cubique.' },
        { id: 'chaufferette', nom: 'La chaufferette', phrase: 'Un autre liquide qui attendait de geler.' },
      ],
      appliquer(id) {
        if (id === 'chaufferette') { aller('poche'); return; }
        if (reg.scene !== 'cuve') aller('cuve');
        reg.matiere = id === 'quatre' ? 'modele' : 'glace';
        neuf();
        const g = id === 'un' ? [[0.5, 0.52, 0.2]] : [[0.28, 0.73, 0.21], [0.72, 0.5, 0.78], [0.33, 0.22, 0.52]];
        for (const [u, v, a] of g) sim.evenement({ germe: true, x: COURT * u, y: LONG * v, r: 3, ori: a });
      },
      ouvrirSur(cible) {
        if (cible === 'chaufferette') aller('poche');
        else if (reg.scene !== 'cuve') aller('cuve');
      },
      actions() {
        if (reg.scene === 'poche' && poche) return poche.actions().concat([{ id: 'cuve', nom: 'La cuve' }]);
        return [{ id: 'thermique', nom: 'Chaleur', actif: thermique }, { id: 'neuf', nom: 'Eau neuve' }, { id: 'poche', nom: 'Chaufferette' }];
      },
      action(id) {
        if (id === 'poche') aller('poche');
        else if (id === 'cuve') aller('cuve');
        else if (reg.scene === 'poche' && poche) poche.action(id);
        else if (id === 'thermique') { thermique = !thermique; placerEchelle(); }
        else if (id === 'neuf') neuf();
        ctx.emettre('reglages');
      },
      outils() {
        if (reg.scene === 'poche') return [];
        return [['sonde', 'Sonder'], ['germe', 'Germe'], ['chaud', 'Chauffer'], ['froid', 'Refroidir']].map(([id, nom]) => ({ id, nom, icone: ICONES[id], actif: outil === id }));
      },
      outil(id) { outil = id; doigts.clear(); germeVu[3] = 0; },
      legende() {
        if (reg.scene === 'poche' && poche) return poche.legende();
        if (thermique) return { titre: 'La chaleur qui s’échappe', texte: 'Geler rend de la chaleur : le front tiédit l’eau autour de lui, et cela le freine.' };
        return { titre: 'Eau sous zéro, encore liquide', texte: 'Touche l’eau pour poser un germe ; glisse avant de lâcher pour l’orienter.' };
      },
      etat() {
        const ev = sim ? sim.evenements : [];
        const r2 = (x) => Math.round(x * 100) / 100;
        return {
          v: 1, banc: 'cuve', reg: Object.assign({}, reg), outil, thermique, pas: Math.max(sim ? sim.pas : 0, rattrapage),
          journal: ev.map((e) => (e.germe ? [e.s, r2(e.x), r2(e.y), e.r, r2(e.ori)] : [e.s, r2(e.x), r2(e.y), e.r, null, Math.round(e.chaleur * 1e4) / 1e4])),
          poche: poche ? poche.etat() : undefined,
        };
      },
      restaurer(e) {
        if (!e || !sim) return;
        if (e.reg) Object.assign(reg, e.reg);
        if (e.outil) outil = e.outil;
        if (e.journal) {
          const ev = e.journal.map((j) => (j[4] !== null ? { s: j[0], germe: true, x: j[1], y: j[2], r: j[3], ori: j[4] } : { s: j[0], x: j[1], y: j[2], r: j[3], chaleur: j[5] }));
          rejouer(Math.min(e.pas || 0, 20000), ev);
        }
        const sc = reg.scene; reg.scene = 'cuve'; aller(sc);
        if (poche && e.poche) poche.restaurer(e.poche);
        if (e.thermique !== undefined) { thermique = !!e.thermique; placerEchelle(); }
      },
      photo,
      plaque,
      detruire() {
        mort = true; actif = false;
        if (oublierQualite) oublierQualite();
        ctx.son.continu('front', 0); ctx.son.continu('crepite', 0);
        if (poche) poche.detruire();
        if (C) C.toutLiberer();
        canvas.remove(); etiquette.remove(); echelle.remove();
      },
      /* pour les contrôles : calculer sans peindre ; n pas de calcul d'un coup */
      muet(oui) { muet = !!oui; },
      forcer(n) { if (poche && reg.scene === 'poche') { poche.forcer(n); return; } while (n > 0) { const k = Math.min(n, 100); sim.avancer(k); n -= k; } sale = true; },
      mesures: () => ({ scene: reg.scene, pas: sim ? sim.pas : 0, msPas, solide: sim ? sim.mesurer().solide : 0, poche: poche ? poche.mesures() : null }),
    };
    return instance;
  }

  CR.bancs.cuve = { id: 'cuve', nom: 'La cuve', phrase: 'Une eau sous zéro qui attend son germe, et la chaufferette qui attend son clic.', creer };
})(window.CR);
