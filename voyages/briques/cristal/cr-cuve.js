/* Le Cristal · le banc « cuve » : la cuve d'eau surfondue et la chaufferette (CR.bancs.cuve).
   La boucle, les gestes et l'état ; la simulation est dans cr-cuve-sim.js, les rendus dans cr-cuve-rendu.js et cr-poche.js.
   Gestes directs : toucher l'eau pose un germe (glisser l'oriente), toucher la glace la sonde, garder le doigt posé la
   réchauffe. Tout le reste est dans le tiroir. */
(function (CR) {
  'use strict';

  const CADENCE = 220;                        // pas de calcul par seconde à la vitesse 1
  const MATIERES = {
    glace: { nom: 'Glace · six branches', j: 6, delta: 0.055, K: 2.6 },
    modele: { nom: 'Matériau modèle · quatre branches', j: 4, delta: 0.06, K: 2.4 },
  };
  /* le premier cristal, cuit d'avance (cuve-depart.mjs) : place en parts de la grille, orientation, pas déjà faits */
  const DEPART = { u: 0.3, v: 0.71, ori: 0.21, pas: 1700 };
  const virgule = (x, d) => x.toFixed(d === undefined ? 1 : d).replace('.', ',').replace('-', '−');

  function creer(hote, ctx) {
    const N = CR.noyau;
    const toile = N.toile(hote, { budget: 1.2e6, dprMax: 2 });
    const canvas = toile.canvas;
    canvas.classList.add('cr-cuve-toile');
    let C = null, poche = null;
    const bacs = [];                          // la cuve, et sa jumelle « côte à côte »
    const textures = { bois: null, foret: null };
    const reg = { scene: 'cuve', surfusion: 6, vitesse: 1, matiere: 'glace', auto: true, outil: 'germe' };
    let L = 0, Hh = 0, dpr = 1, dim = null, zones = null, actif = true, pause = false, mort = false, muet = false, doux = false, retailler = false;
    let thermique = false, uTherm = 0, temps = 0, acc = 0, rattrapage = 0;
    let msPas = 2, tMes = 0, calme = 0, fonte = 0, sansToucher = 0, rappelFort = 0, journalGarde = null, pasGarde = 0;
    const doigts = new Map();
    const germeVu = [0, 0, 0, 0], sondeVue = [0, 0, 0, 0];
    let sonde = null; const lues = [];

    const etiquette = N.el('div', 'cr-etiquette cr-cuve-etiquette'); etiquette.hidden = true; hote.appendChild(etiquette);
    const echelle = N.el('div', 'cr-etiquette cr-cuve-echelle'); echelle.hidden = true; hote.appendChild(echelle);
    const noms = [0, 1].map(() => { const e = N.el('div', 'cr-etiquette cr-cuve-nom'); e.hidden = true; hote.appendChild(e); return e; });

    /* ── la grille : côté court, côté long ── */
    const COURT = ctx.qualite.niveau === 'eco' ? 256 : 320;
    const LONG = Math.round(COURT * 1.6);
    const DEMI_A = 1, DEMI_B = LONG / COURT;
    const matiereDe = (k) => (reg.matiere === 'deux' ? (k ? 'modele' : 'glace') : reg.matiere);
    const T0 = () => 1 - MATIERES.glace.K * (0.45 + (reg.surfusion - 2) * 0.0425);
    const enDegres = (T) => (T - 1) / (1 - T0()) * reg.surfusion;
    const nb = () => (reg.matiere === 'deux' ? 2 : 1);
    const sim0 = () => bacs[0].sim;

    function regle(sim, k) {
      const p = sim.p, m = MATIERES[matiereDe(k)];
      p.symetrie = m.j; p.delta = m.delta; p.K = m.K; p.eps = 0.008; p.dt = 0.00021; p.bruit = 0.035;
      p.bain = T0(); p.rappel = 0.25; p.rappelSol = 3.2; p.fonte = 0.05;
    }
    function bac(k) {
      if (bacs[k]) return bacs[k];
      const sim = CR.cuveSim.creer(C, { l: COURT, h: LONG });
      const vue = CR.cuveRendu.creer(C, sim, textures);
      regle(sim, k); sim.vider(T0());
      return (bacs[k] = { sim, vue, sale: true, solide: 0, avant: 0 });
    }
    const tous = () => bacs.slice(0, nb());
    const salir = () => bacs.forEach((b) => { b.sale = true; });
    /* un geste vaut pour les deux cuves : mêmes germes, mêmes doigts, aux mêmes instants */
    function semer(e) { tous().forEach((b) => b.sim.evenement(Object.assign({}, e))); calme = 0; }
    const germe = (u, v, ori) => ({ germe: true, x: COURT * u, y: LONG * v, r: 2.8, ori });

    /* tout revider et rejouer les mêmes gestes aux mêmes instants (autre matière, état retrouvé) */
    function rejouer(cible, journal) {
      const ev = (journal || sim0().evenements).slice();
      for (let k = 0; k < nb(); k++) {
        const b = bac(k);
        regle(b.sim, k); b.sim.vider(T0());
        for (const e of ev) b.sim.evenements.push(Object.assign({}, e));
        b.sale = true; b.solide = b.avant = 0;
      }
      rattrapage = cible; acc = 0; calme = 0; fonte = 0;
    }
    function neuf() {
      tous().forEach((b, k) => { regle(b.sim, k); b.sim.vider(T0()); b.sale = true; b.solide = b.avant = 0; });
      acc = 0; rattrapage = 0; fonte = 0; calme = 0; sonde = null;
      ctx.son.jouer('eau', { force: 0.5 });
      ctx.emettre('reglages');
    }

    /* le premier cristal : lu tout cuit ; sans l'image, il pousse vite sous nos yeux */
    function premier() {
      const b = bacs[0];
      const e = germe(DEPART.u, DEPART.v, DEPART.ori); e.s = 0;
      lues.push(N.image('cuve-depart').then(async (im) => {
        await N.compiles();
        if (mort || !C || C.perdu || b.sim.pas > 0 || b.sim.evenements.length) return;
        b.sim.evenements.push(e);
        if (!im) { rattrapage = DEPART.pas; return; }
        const t = C.texture(0, 0, { source: im });
        b.sim.cuit(t, DEPART.pas, DEPART.ori);
        b.sim.curseur = 1;
        C.liberer(t);
        b.sale = true;
      }));
    }

    /* ── taille, zones, caméras ── */
    const marges = () => (ctx.marges ? ctx.marges() : { haut: 0, bas: 0 });
    function zone(z, w, hp, mg, k) {
      // z : rectangle en px CSS (x, y depuis le bas, l, h) et ses marges propres
      const paysage = z.l > (z.h - mg.haut - mg.bas) * 1.02;
      const demi = paysage ? [DEMI_B, DEMI_A] : [DEMI_A, DEMI_B];
      const M = paysage ? [0, 1 / (2 * DEMI_B), -1 / (2 * DEMI_A), 0] : [1 / (2 * DEMI_A), 0, 0, 1 / (2 * DEMI_B)];
      const pts = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        pts.push([sx * (demi[0] + 0.075), sy * (demi[1] + 0.075), 0.15]);
        pts.push([sx * (demi[0] + 0.075), sy * (demi[1] + 0.075), -0.47]);
      }
      const rect = { x: Math.round(z.x * k), y: Math.round(z.y * k), l: Math.round(z.l * k), h: Math.round(z.h * k) };
      const cam = CR.cuveRendu.camera(w, hp, mg, k, pts, 0.21, rect);
      return {
        cam, demi, M, paysage, rect, css: z,
        /* monde → cases de la grille */
        enCase: (x, y) => [(M[0] * x + M[2] * y + 0.5) * COURT, (M[1] * x + M[3] * y + 0.5) * LONG],
        angle: (a) => (paysage ? a + Math.PI / 2 : a),
      };
    }
    function disposer(w, hp, k, mg) {
      const l = w / k, h = hp / k;
      if (nb() === 1) return [zone({ x: 0, y: 0, l, h }, w, hp, mg, k)];
      if (l > h * 1.05) return [
        zone({ x: 0, y: 0, l: l / 2, h }, w, hp, { haut: mg.haut + 18, bas: mg.bas }, k),
        zone({ x: l / 2, y: 0, l: l / 2, h }, w, hp, { haut: mg.haut + 18, bas: mg.bas }, k)];
      const mi = Math.round(mg.bas + (h - mg.haut - mg.bas) / 2);
      return [
        zone({ x: 0, y: mi, l, h: h - mi }, w, hp, { haut: mg.haut + 16, bas: 2 }, k),
        zone({ x: 0, y: 0, l, h: mi }, w, hp, { haut: 18, bas: mg.bas }, k)];
    }
    function taille(l, h, d) {
      L = l; Hh = h; dpr = d || 1;
      dim = toile.tailler(l, h, dpr, ctx.qualite.echelle);
      zones = null;
      if (poche) poche.taille(dim, marges());
    }
    function placer() {
      zones = disposer(dim.w, dim.h, dim.k, marges());
      noms.forEach((e, k) => {
        e.hidden = !(reg.matiere === 'deux' && reg.scene === 'cuve');
        if (e.hidden) return;
        const z = zones[k], a = z.cam.voir([0, z.demi[1] + 0.09, 0.15]);
        e.textContent = MATIERES[matiereDe(k)].nom;
        e.style.left = (a[0] / dim.k) + 'px'; e.style.top = Math.max(2, a[1] / dim.k - 19) + 'px';
      });
      placerEchelle();
    }

    function uniformes(z, w, hp, th, k) {
      const c = z.cam;
      return {
        uRes: [w, hp], uCentre: c.centre, uFoc: c.foc, uT: temps * (doux || ctx.reduit ? 0.3 : 1), uTherm: th, uMat: matiereDe(k) === 'glace' ? 0 : 1,
        uOeil: c.oeil, uDroite: c.droite, uHaut: c.haut, uAvant: c.avant,
        uDemi: z.demi, uM: z.M, uGerme: germeVu, uSonde: sondeVue, uBain: T0(),
      };
    }
    function peindre(cible, zs, w, hp, th) {
      tous().forEach((b, k) => {
        const r = zs[k].rect;
        b.vue.dessiner(cible, uniformes(zs[k], w, hp, th, k), nb() > 1 ? [r.x, r.y, r.l, r.h] : null);
      });
    }

    /* ── une image ── */
    function avancer(dt) {
      const bs = tous(), s = bs[0].sim;
      if (reg.auto && !fonte && ((bs[0].solide > 0.3 && calme > 6 && sansToucher > 35) || (bs[0].solide > 0.55 && sansToucher > 75))) { fonte = 0.001; ctx.emettre('reglages'); }
      if (fonte > 0) {
        // l'eau se réchauffe doucement : la glace fond, puis de l'eau neuve et surfondue, deux germes
        fonte += dt;
        bs.forEach((b) => { b.sim.p.bain = 1.5; b.sim.p.rappel = 0.9; b.sim.p.rappelSol = 0; b.sim.p.fonte = 0.0035; });
        if ((bs[0].solide < 0.015 && fonte > 3) || fonte > 30) {
          neuf();
          const r = N.alea((temps * 1000) | 0);
          semer(germe(0.2 + 0.25 * r(), 0.6 + 0.2 * r(), r() * 3.14)); semer(germe(0.55 + 0.25 * r(), 0.2 + 0.2 * r(), r() * 3.14));
          sansToucher = 20;
        }
      } else bs.forEach((b) => { b.sim.p.bain = T0(); b.sim.p.rappel = rappelFort > 0 ? 3 : 0.25; b.sim.p.rappelSol = 3.2; b.sim.p.fonte = 0.05; });
      rappelFort = Math.max(0, rappelFort - dt);
      // quand plus rien ne pousse, seule la chaleur diffuse : quelques pas suffisent
      const cad = calme > 9 && !fonte && !doigts.size ? 30 : CADENCE;
      acc += Math.min(dt, 0.34) * cad * reg.vitesse;
      const plafond = Math.max(4, Math.ceil(cad * reg.vitesse * 0.34));
      let n = Math.min(plafond, Math.floor(acc));
      acc = Math.min(acc - n, plafond);
      if (rattrapage > s.pas) n = Math.min(Math.max(n, Math.max(24, Math.ceil(40 / msPas))), rattrapage - s.pas);
      if (!s.evenements.length) { n = 0; acc = 0; }
      if (n > 0) bs.forEach((b) => { b.sim.avancer(n); b.sale = true; });
    }

    function image(t, dt) {
      if (!actif || !C || C.perdu || !dim) return;
      // la définition ne change qu'ici, avant tout dessin
      if (retailler) { retailler = false; taille(L, Hh, dpr); }
      temps += dt; sansToucher += dt;
      if (poche && reg.scene === 'poche') { poche.image(pause ? 0 : dt, temps, muet); return; }
      gestesContinus(dt);
      if (!pause) avancer(dt);
      else tous().forEach((b) => { if (b.sim.curseur < b.sim.evenements.length) { b.sim.avancer(1); b.sale = true; } });
      tous().forEach((b) => { if (b.sale) { b.vue.majRelief(); b.sale = false; } });
      if ((tMes += dt) > 0.6) {
        let v = 0, L = tous();
        L.forEach((b) => { b.mesure = b.mesure || b.sim.mesurerBientot(); });
        if (L.every((b) => b.mesure)) {   // sinon la carte n'a pas encore répondu : on repasse à l'image suivante
        L.forEach((b) => { const m = b.mesure; b.mesure = null; b.solide = m.solide; v = Math.max(v, Math.abs(m.solide - b.avant) / tMes); b.avant = m.solide; });
        calme = v < 0.002 ? calme + tMes : 0;
        ctx.son.continu('front', Math.min(1, v * 14));
        tMes = 0;
        }
      }
      uTherm += ((thermique ? 1 : 0) - uTherm) * Math.min(1, dt * 7);
      if (Math.abs(uTherm - (thermique ? 1 : 0)) < 0.01) uTherm = thermique ? 1 : 0;
      majSonde(dt);
      if (!zones) placer();
      if (!muet) peindre(null, zones, dim.w, dim.h, uTherm);
    }

    function placerEchelle() {
      echelle.hidden = !(thermique && reg.scene === 'cuve');
      if (echelle.hidden) return;
      echelle.style.bottom = (marges().bas + 4) + 'px';
      echelle.innerHTML = '<span>' + virgule(enDegres(T0()), 0) + ' °C<small>l’eau au loin</small></span><i></i><span>0 °C<small>là où elle gèle</small></span>';
    }

    /* ── sonde ── */
    function majSonde(dt) {
      if (!sonde) { sondeVue[3] = Math.max(0, sondeVue[3] - dt * 3); if (!sondeVue[3]) etiquette.hidden = true; return; }
      const z = zones && zones[Math.min(sonde.k, zones.length - 1)];
      if (!z) return;
      sonde.age += dt; sonde.relu -= dt;
      if (sonde.relu <= 0) {
        sonde.relu = 0.3;
        const c = z.enCase(sonde.x, sonde.y), m = bacs[Math.min(sonde.k, nb() - 1)].sim.sonder(c[0], c[1]);
        const solide = m.phi > 0.5, mat = matiereDe(sonde.k), j = MATIERES[mat].j;
        const pas = 360 / j, deg = ((((m.ori * 180 / Math.PI) - (z.paysage ? 90 : 0)) % pas) + pas) % pas;
        const nom = solide ? (mat === 'glace' ? 'Glace' : 'Cristal') : (m.T > 0.8 ? 'Eau réchauffée' : 'Eau surfondue');
        sondeVue[2] = solide ? m.ori - (z.paysage ? Math.PI / 2 : 0) : 0;
        etiquette.innerHTML = '<b>' + nom + ' · ' + virgule(enDegres(Math.min(m.T, 1.02))) + ' °C</b>' + (solide ? '<small>axe du grain à ' + Math.round(deg) + '°</small>' : '<small>sous 0 °C, encore liquide</small>');
      }
      sondeVue[0] = sonde.x; sondeVue[1] = sonde.y; sondeVue[3] = sonde.age > 5 ? Math.max(0, 6 - sonde.age) : 1;
      etiquette.hidden = sondeVue[3] <= 0;
      const e = z.cam.voir([sonde.x, sonde.y, 0]);
      etiquette.style.left = Math.max(90, Math.min(L - 90, e[0] / dim.k)) + 'px';
      etiquette.style.top = Math.max(marges().haut + 4, e[1] / dim.k - 66) + 'px';
      if (sonde.age > 6) sonde = null;
    }

    /* ── gestes ── */
    const lieu = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    function viser(p, k) {
      if (k === undefined) k = nb() > 1 && zones.length > 1 ? zones.findIndex((z) => p[0] >= z.css.x && p[0] < z.css.x + z.css.l && Hh - p[1] >= z.css.y && Hh - p[1] < z.css.y + z.css.h) : 0;
      if (k < 0) k = 0;
      return { k, z: zones[k], m: zones[k].cam.viser(p[0] * dim.k, p[1] * dim.k, 0) };
    }
    const dansCuve = (z, m) => Math.abs(m[0]) < z.demi[0] - 0.02 && Math.abs(m[1]) < z.demi[1] - 0.02;
    function bas(ev) {
      sansToucher = 0; if (fonte > 0) { fonte = 0; ctx.emettre('reglages'); }
      const p = lieu(ev);
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
      if (poche && reg.scene === 'poche') { poche.bas(ev.pointerId, p, ev.timeStamp); return; }
      if (!zones) return;
      const v = viser(p), z = v.z, m = v.m;
      if (!dansCuve(z, m)) return;
      const d = { p0: p, k: v.k, m, m0: m, t0: ev.timeStamp, tenu: 0, ori: 0, mode: reg.outil };
      if (reg.outil === 'germe') {
        const c = z.enCase(m[0], m[1]);
        if (bacs[Math.min(v.k, nb() - 1)].sim.sonder(c[0], c[1]).phi > 0.5) d.mode = 'sonde';
        else {
          const r = N.alea(((c[0] | 0) * 7919 + (c[1] | 0) * 104729) | 0);
          d.ori = r() * Math.PI; germeVu[0] = m[0]; germeVu[1] = m[1]; germeVu[2] = d.ori; germeVu[3] = 1; d.pose = true;
        }
      }
      if (d.mode === 'sonde') sonde = { x: m[0], y: m[1], k: v.k, age: 0, relu: 0 };
      doigts.set(ev.pointerId, d);
    }
    function bouge(ev) {
      const p = lieu(ev);
      if (poche && reg.scene === 'poche') { poche.bouge(ev.pointerId, p); return; }
      const d = doigts.get(ev.pointerId);
      if (!d || !zones) return;
      sansToucher = 0;
      d.m = viser(p, d.k).m;
      if (d.pose && Math.hypot(p[0] - d.p0[0], p[1] - d.p0[1]) > 12) {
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
      if (d.pose) {
        germeVu[3] = 0;
        if (!annule && zones) {
          const z = zones[d.k] || zones[0], c = z.enCase(d.m0[0], d.m0[1]);
          semer({ germe: true, x: c[0], y: c[1], r: 2.8, ori: z.angle(d.ori) });
          rappelFort = 0;
          ctx.son.jouer('germe', { force: 0.8, pan: d.m0[0] / z.demi[0], hauteur: 0.6 });
          ctx.vibrer(8);
          ctx.emettre('action');
        }
      }
    }
    function gestesContinus(dt) {
      for (const d of doigts.values()) {
        d.tenu += dt;
        // le doigt qui reste posé est tiède : il fait fondre
        if (d.pose && !d.tourne && d.tenu > 0.55) { d.pose = false; d.mode = 'chaud'; germeVu[3] = 0; ctx.vibrer(12); }
        if (d.mode !== 'chaud' && d.mode !== 'froid') continue;
        const z = zones && (zones[d.k] || zones[0]);
        if (!z) continue;
        const c = z.enCase(d.m[0], d.m[1]);
        semer({ x: c[0], y: c[1], r: 20, chaleur: (d.mode === 'chaud' ? 2.6 : -1.8) * Math.min(dt, 0.1) });
        sondeVue[0] = d.m[0]; sondeVue[1] = d.m[1]; sondeVue[2] = 0; sondeVue[3] = 0.8;
        salir();
      }
    }
    canvas.addEventListener('pointerdown', bas);
    canvas.addEventListener('pointermove', bouge);
    canvas.addEventListener('pointerup', (e) => fin(e, false));
    canvas.addEventListener('pointercancel', (e) => fin(e, true));

    /* ── passage cuve ↔ chaufferette ── */
    let pocheT = null;
    function aller(scene) {
      /* la première fois, la chaufferette compile ses programmes à l'écart : la cuve reste vivante en attendant */
      if (scene === 'poche' && !poche && CR.poche && CR.poche.programmes && window.VGL.preparer && C && !C.perdu) {
        if (!pocheT) pocheT = window.VGL.preparer(C.gl, CR.poche.programmes(), { urgent: true }).promesse.then(() => { if (!mort && pocheVoulue) entrer('poche'); });
        pocheVoulue = true; return;
      }
      pocheVoulue = false; entrer(scene);
    }
    let pocheVoulue = false;
    function entrer(scene) {
      reg.scene = scene;
      doigts.clear(); germeVu[3] = 0; sonde = null; sondeVue[3] = 0; etiquette.hidden = true;
      thermique = false; uTherm = 0; echelle.hidden = true; noms.forEach((e) => { e.hidden = true; });
      ctx.son.continu('front', 0);
      if (scene === 'poche') {
        if (!poche && CR.poche) { poche = CR.poche.creer({ C, hote, ctx, textures, toile }); if (dim) poche.taille(dim, marges()); }
        if (poche) poche.actif(true); else reg.scene = 'cuve';
      } else if (poche) poche.actif(false);
      zones = null;
      ctx.emettre('reglages'); ctx.emettre('neuf');
    }
    function matiere(v) {
      if (v === reg.matiere) return;
      const pas = Math.max(sim0().pas, rattrapage), journal = sim0().evenements.slice();
      reg.matiere = v;
      for (let k = 0; k < nb(); k++) bac(k);
      // la comparaison repart de l'eau neuve : on voit les deux architectures naître ensemble
      rejouer(v === 'deux' ? Math.min(pas, 700) : pas, journal);
      zones = null;
    }

    /* ── le montage ── */
    function monter() { bacs.length = 0; for (let k = 0; k < nb(); k++) bac(k); }
    function charger() {
      for (const [cle, nom, rep] of [['bois', 'cuve-chene', true], ['foret', 'vitre-foret', false]]) {
        lues.push(N.image(nom).then((im) => {
          if (!im || mort || !C || C.perdu) return;
          textures[cle] = C.texture(0, 0, { source: im, repete: rep, mip: true });
          salir();
        }));
      }
    }
    C = N.differer(VGL.creer(canvas, {
      nom: 'cr-cuve', depth: false,
      perdu() { bacs.length = 0; textures.bois = textures.foret = null; if (poche) poche.perdu(); },
      restaure() {
        monter(); charger(); if (journalGarde) rejouer(pasGarde, journalGarde);
        if (poche) poche.restaure();
        zones = null;
      },
    }));
    canvas.addEventListener('webglcontextlost', () => { if (bacs[0]) { journalGarde = sim0().evenements.slice(); pasGarde = sim0().pas; } });
    const oublierQualite = ctx.qualite.ecouter ? ctx.qualite.ecouter(() => { retailler = true; }) : null;
    if (!C) { hote.textContent = 'La cuve a besoin de WebGL 2.'; return { taille() {}, image() {}, actif() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: 'cuve' }), restaurer() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() {} }; }
    monter(); charger(); premier();

    /* ── plaque et photo ── */
    function plaque() {
      if (poche && reg.scene === 'poche') return poche.plaque();
      const s = sim0(), d = s.lireTout(), n = COURT;
      let meilleur = 0, y0 = 0;
      const rang = new Float32Array(LONG);
      for (let y = 0; y < LONG; y++) for (let x = 0; x < COURT; x++) if (d[(y * COURT + x) * 4] > 0.5) rang[y]++;
      for (let y = 0; y + n <= LONG; y += 4) { let t = 0; for (let k = 0; k < n; k++) t += rang[y + k]; if (t > meilleur) { meilleur = t; y0 = y; } }
      if (!meilleur) return null;
      const ep = new Float32Array(n * n), or = new Float32Array(n * n), ag = new Float32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const c = ((y0 + n - 1 - y) * COURT + x) * 4, i = y * n + x;
        if (d[c] <= 0.5) continue;
        const age = d[c + 3] < 0 ? 0 : d[c + 3] / Math.max(1, s.pas);
        ep[i] = Math.max(0.05, d[c] * (0.95 - 0.55 * age));
        or[i] = ((d[c + 2] % Math.PI) + Math.PI) % Math.PI / Math.PI;
        ag[i] = age;
      }
      return N.plaqueCreer({ type: 'cuve', nom: reg.matiere === 'modele' ? 'Cristaux à quatre branches' : 'Glace de la cuve', graine: s.pas, l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: instance.etat() });
    }
    function photo(largeur) {
      if (poche && reg.scene === 'poche') return poche.photo(largeur);
      const w = Math.max(64, Math.round(largeur || 1600)), hp = Math.max(64, Math.round(w * Hh / Math.max(1, L)));
      const cible = C.cible(w, hp, { format: 'rgba8' });
      tous().forEach((b) => b.vue.majRelief());
      const zs = disposer(w, hp, w / Math.max(1, L), { haut: 0, bas: 0 });
      const g = germeVu[3], s = sondeVue[3]; germeVu[3] = 0; sondeVue[3] = 0;
      peindre(cible, zs, w, hp, uTherm);
      germeVu[3] = g; sondeVue[3] = s;
      const px = C.lire(cible); C.liberer(cible);
      return Promise.resolve(CR.cuveRendu.enCanevas(px, w, hp));
    }

    const objet = () => ({ cle: 'objet', nom: 'Sur le rebord', type: 'choix', valeur: reg.scene, options: [{ id: 'cuve', nom: 'La cuve' }, { id: 'poche', nom: 'La chaufferette' }], groupe: 'matiere' });
    const enPause = () => ({ cle: 'pause', nom: 'Arrêter le temps', type: 'bascule', valeur: pause, groupe: 'temps' });

    const instance = {
      taille, image, pretes: () => Promise.all(lues),
      actif(oui) { actif = !!oui; if (!oui) { ctx.son.continu('front', 0); doigts.clear(); germeVu[3] = 0; } if (poche && reg.scene === 'poche') poche.actif(oui); },
      doux(oui) { doux = !!oui; },
      recommencer() { if (poche && reg.scene === 'poche') poche.recommencer(); else neuf(); },
      reglages() {
        if (reg.scene === 'poche' && poche) return [objet()].concat(poche.reglages(), [enPause()]);
        return [
          objet(),
          { cle: 'outil', nom: 'Le doigt', type: 'choix', valeur: reg.outil, options: [{ id: 'germe', nom: 'Germe et sonde' }, { id: 'sonde', nom: 'Sonde seule' }, { id: 'chaud', nom: 'Chauffer' }, { id: 'froid', nom: 'Refroidir' }], groupe: 'outil' },
          { cle: 'matiere', nom: 'La matière', type: 'choix', valeur: reg.matiere, options: [{ id: 'glace', nom: 'Glace (six)' }, { id: 'modele', nom: 'Modèle (quatre)' }, { id: 'deux', nom: 'Côte à côte' }], groupe: 'matiere' },
          { cle: 'surfusion', nom: 'Surfusion', type: 'curseur', min: 2, max: 10, pas: 0.5, valeur: reg.surfusion, unite: '°C sous 0', groupe: 'matiere' },
          { cle: 'vitesse', nom: 'Le temps', type: 'curseur', min: 0.25, max: 3, pas: 0.25, valeur: reg.vitesse, unite: '×', groupe: 'temps' },
          enPause(),
          { cle: 'auto', nom: 'Fondre et recommencer seul', type: 'bascule', valeur: reg.auto, groupe: 'temps' },
        ];
      },
      regler(cle, v) {
        if (cle === 'objet') { if (v !== reg.scene) aller(v); return; }
        if (cle === 'pause') { pause = !!v; return; }
        if (reg.scene === 'poche' && poche) { poche.regler(cle, v); ctx.emettre('reglages'); return; }
        if (cle === 'matiere') matiere(v);
        else if (cle === 'outil') { reg.outil = v; doigts.clear(); germeVu[3] = 0; }
        else if (cle === 'surfusion') { reg.surfusion = +v; rappelFort = 1.5; calme = 0; placerEchelle(); }
        else if (cle === 'vitesse') reg.vitesse = +v;
        else if (cle === 'auto') reg.auto = !!v;
        salir();
      },
      prereglages: () => [
        { id: 'trois', nom: 'Trois germes', phrase: 'Trois orientations : regarde leurs fronts se rencontrer.' },
        { id: 'un', nom: 'Un seul cristal', phrase: 'Au milieu de la cuve, il a toute la place.' },
        { id: 'deux', nom: 'Six et quatre côte à côte', phrase: 'Les mêmes germes, deux matières, deux architectures.' },
        { id: 'chaufferette', nom: 'La chaufferette', phrase: 'Un autre liquide qui attendait de geler.' },
      ],
      appliquer(id) {
        if (id === 'chaufferette') { aller('poche'); return; }
        if (reg.scene !== 'cuve' || pocheVoulue) aller('cuve');
        const m = id === 'deux' ? 'deux' : 'glace';
        if (m !== reg.matiere) { reg.matiere = m; for (let k = 0; k < nb(); k++) bac(k); zones = null; }
        neuf();
        const g = id === 'un' ? [[0.5, 0.52, 0.2]] : [[0.28, 0.74, 0.21], [0.72, 0.5, 0.78], [0.33, 0.22, 0.52]];
        for (const [u, v, a] of g) semer(germe(u, v, a));
      },
      declencher() { if (poche && reg.scene === 'poche') poche.declencher(); },
      ouvrirSur(cible) {
        if (cible === 'chaufferette') aller('poche');
        else if (reg.scene !== 'cuve' || pocheVoulue) aller('cuve');
      },
      /* une seule commande à l'écran : avec la plaque et le tiroir de la coquille, cela fait trois */
      actions() {
        if (reg.scene === 'poche' && poche) return poche.actions();
        return [{ id: 'thermique', nom: 'Chaleur', actif: thermique }];
      },
      action(id) {
        if (id === 'poche') aller('poche');
        else if (id === 'cuve') aller('cuve');
        else if (id === 'neuf') instance.recommencer();
        else if (reg.scene === 'poche' && poche) poche.action(id);
        else if (id === 'thermique') { thermique = !thermique; placerEchelle(); }
        ctx.emettre('reglages');
      },
      legende() {
        if (reg.scene === 'poche' && poche) return poche.legende();
        if (thermique) return { titre: 'La chaleur qui s’échappe', texte: 'Geler rend de la chaleur : le front tiédit l’eau autour de lui ; la glace déjà prise, elle, se refroidit.' };
        if (reg.matiere === 'deux') return { titre: 'Mêmes germes, deux matières', texte: 'La forme des branches vient de la façon dont les molécules s’empilent : six directions, ou quatre.' };
        return { titre: 'Eau sous zéro, encore liquide', texte: 'Touche pour poser un germe, glisse pour l’orienter ; garde le doigt posé, il réchauffe.' };
      },
      etat() {
        const ev = bacs[0] ? sim0().evenements : [];
        const r2 = (x) => Math.round(x * 100) / 100;
        return {
          v: 1, banc: 'cuve', reg: Object.assign({}, reg), thermique, pas: Math.max(bacs[0] ? sim0().pas : 0, rattrapage),
          journal: ev.map((e) => (e.germe ? [e.s, r2(e.x), r2(e.y), e.r, r2(e.ori)] : [e.s, r2(e.x), r2(e.y), e.r, null, Math.round(e.chaleur * 1e4) / 1e4])),
          poche: poche ? poche.etat() : undefined,
        };
      },
      restaurer(e) {
        if (!e || !bacs[0]) return;
        const sc = (e.reg && e.reg.scene) || 'cuve';
        if (e.reg) Object.assign(reg, e.reg, { scene: reg.scene });
        for (let k = 0; k < nb(); k++) bac(k);
        if (e.journal) {
          const ev = e.journal.map((j) => (j[4] !== null ? { s: j[0], germe: true, x: j[1], y: j[2], r: j[3], ori: j[4] } : { s: j[0], x: j[1], y: j[2], r: j[3], chaleur: j[5] }));
          rejouer(Math.min(e.pas || 0, 20000), ev);
        }
        aller(sc);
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
        canvas.remove(); etiquette.remove(); echelle.remove(); noms.forEach((n) => n.remove());
      },
      /* pour les contrôles : calculer sans peindre, n pas d'un coup, et laisser « le temps passer sans toucher » */
      muet(oui) { muet = !!oui; },
      attendre(s) { sansToucher += s; if (poche) poche.attendre(s); },
      forcer(n) {
        if (poche && reg.scene === 'poche') { poche.forcer(n); return; }
        while (n > 0) { const k = Math.min(n, 100); tous().forEach((b) => b.sim.avancer(k)); n -= k; }
        salir();
      },
      /* le départ à cuire : l'image que cuve-depart.mjs écrit dans images/ */
      cuire() {
        const b = bacs[0];
        regle(b.sim, 0); b.sim.vider(T0()); b.sim.evenement(germe(DEPART.u, DEPART.v, DEPART.ori));
        for (let n = 0; n < DEPART.pas; n += 100) b.sim.avancer(Math.min(100, DEPART.pas - n));
        const d = b.sim.lireTout(), c = document.createElement('canvas'); c.width = COURT; c.height = LONG;
        const g = c.getContext('2d'), im = g.createImageData(COURT, LONG);
        for (let i = 0; i < COURT * LONG; i++) {
          const s = i * 4, phi = d[s];
          im.data[s] = Math.round(phi * 255);
          im.data[s + 1] = Math.round(Math.max(0, Math.min(1, (d[s + 1] + 1.2) / 2.4)) * 255);
          im.data[s + 2] = phi >= 0.5 && d[s + 3] >= 0 ? Math.round(d[s + 3] / DEPART.pas * 255) : 0;
          im.data[s + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        b.sale = true;
        return c.toDataURL('image/png');
      },
      mesures: () => ({ scene: reg.scene, pas: bacs[0] ? sim0().pas : 0, fonte: fonte > 0, matiere: reg.matiere, solide: bacs[0] ? sim0().mesurer().solide : 0, solide2: nb() > 1 ? bacs[1].sim.mesurer().solide : undefined, poche: poche ? poche.mesures() : null }),
    };
    return instance;
  }

  CR.bancs.cuve = { id: 'cuve', nom: 'La cuve', phrase: 'Une eau sous zéro qui attend son germe, et la chaufferette qui attend son clic.', creer };
})(window.CR);
