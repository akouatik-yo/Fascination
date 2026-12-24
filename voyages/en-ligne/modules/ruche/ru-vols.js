/* Ruche — les vols et les danses. Aucune explication à l'écran : les abeilles volent et dansent comme les vraies.
   · danse frétillante : course frétillée dont l'angle avec la verticale est l'écart entre la cible et le soleil du jeu (azimut du ciel réel),
     durée ≈ 1 s par km, frétillement à 13 Hz, boucles de retour alternées à gauche et à droite ;
   · danse en rond (cible à moins de 100 m), danse tremblante (le stock déborde), signal stop (coup de tête), débat de l'essaim (danses rivales, quorum) ;
   · dans le paysage : chaque butineuse a son cap, sa vitesse et son errance (jamais de file indienne) ; elle sort en arc, cherche, butine de fleur
     en fleur, file vers les champs lointains et rapetisse avec la distance, rentre chargée de pollen, plus lourde, hésite devant l'entrée et se pose ;
     vols d'orientation en huit face à la ruche, ventileuses abdomen relevé, gardiennes, comète des faux-bourdons l'après-midi ;
   · petites bêtes : bourdon pataud, paon-du-jour qui papillonne et se pose ailes ouvertes, syrphe qui fait du surplace, hirondelle haute en été,
     araignée au bout de son fil, sphinx à la nuit tombée ;
   · Traversée : la nuée vue du dessus, des marionnettes corps + ailes qui battent.
   RUVOLS.creer(S) → { maj(dt, t), dessiner(c, t), dessinerHaut(c, t), danse(d), evt(nom, d), clic(x, y) } ; S est la façade de la scène (ru-scene.js). */
(function (g) {
  'use strict';
  const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
  const al = (a, b) => a + Math.random() * (b - a);
  // indices des planches (voir NOTES.md)
  const DES = { marche: [0, 1, 2, 3], fretG: 4, fretD: 5, virageG: 6, virageD: 7, arc: 8, trembleA: 9, trembleB: 10, stopA: 11, stopB: 12, troph: 13, toilette: 15, cire: 16, venti: [17, 18], garde: [19, 20], alveole: 21, morte: 22, corps: 23, ailes: 24, jeune: 28, usee: 29, pollen: 26 };
  const VOL = { battement: [0, 1, 2, 3], pollen: [4, 5, 6, 7], decolle: [8, 9], pose: [10, 11], stationnaire: [12, 13], virageG: 14, virageD: 15, eau: 16, chute: 18, plane: 19, dessus: [20, 21, 22, 23], face: 26, dos: 27 };
  const FB = { marche: [0, 1], vol: [2, 3, 4, 5], repos: 6, comete: 10, vieux: 11 };
  // planche « voisins » : une espèce par rangée de dix
  const BOURDON = 0, PAON = 10, SYRPHE = 20, OSMIE = 30, ARAIGNEE = 40, HIRONDELLE = 50;

  function creer(S) {
    const E = () => RU.etat, P = RUSP;
    const L = { abeilles: [], bestioles: [], fleurs: [], gouttes: [], t: 0, danse: null, rayon: { ouvert: false, k: 0 }, evts: [], pollen: [] };
    const entree = () => ({ x: S.hive.ex, y: S.hive.ey });

    /* ───────── fleurs du pré (positions stables, hors de la fleur-bouton et du pied de la ruche) ───────── */
    function majFleurs() {
      const e = E(); if (!e || !S.W) return; const fl = (RU.donnees.fleurs || []).filter((f) => f.nectar > 0 || f.id === 'plastique');
      const jr = (((e.jour - 1) % 360) + 360) % 360; const ouvertes = fl.filter((f) => f.fenetre && jr >= f.fenetre[0] - e.sigma && jr <= f.fenetre[1] - e.sigma);
      const vol3 = /^(traversee|cratere)/.test(e.scene || '');
      const cible = vol3 ? 0 : e.saison === 'hiver' && e.acte >= 2 ? Math.min(3, ouvertes.length) : Math.min(16, Math.max(e.flore > 0.1 ? 5 : 1, ouvertes.length) + (e.flore > 0.6 ? 6 : 0));
      while (L.fleurs.length > cible) L.fleurs.splice((Math.random() * L.fleurs.length) | 0, 1);
      let essais = 0;
      while (L.fleurs.length < cible && essais++ < 60 && (ouvertes.length || fl.length)) {
        const f = ouvertes.length ? ouvertes[(Math.random() * ouvertes.length) | 0] : fl[0];
        const z = Math.random() ** 0.8, x = S.W * al(0.04, 0.96), y = S.H * (0.62 + z * 0.3);
        if (S.zoneFleur(x, y, 18) || (Math.abs(x - S.hive.x) < S.hive.h * 0.7 && y < S.hive.y + 12) || (x > S.rosette.x - 44 && y > S.rosette.y - 44)) continue;
        L.fleurs.push({ x, y, idx: S.indexFleur(f), h: (14 + z * 16), ph: Math.random() * 9 });
      }
      L.fleurs.sort((a, b) => a.y - b.y);
    }
    const hautFleur = (f) => ({ x: f.x, y: f.y - f.h * S.ech(f.y) * 0.8 });

    /* ───────── butineuses : cap, errance, butinage de fleur en fleur, champs lointains, retour chargé ───────── */
    function choisirBut(a, pres) {
      if (L.cibleDanse && L.t - L.cibleDanse.t < 60 && Math.random() < (a.rec ? 1 : 0.45)) {
        const p = S.vers(L.cibleDanse.az + al(-6, 6), L.cibleDanse.dist * al(0.85, 1.15)); return { x: p.x + al(-18, 18), y: p.y + al(-6, 6), loin: p.y < S.H * 0.66 };
      }
      if (L.fleurs.length && Math.random() < 0.75) {
        let f;
        if (pres) { const proches = L.fleurs.filter((q) => q !== a.fleur && Math.hypot(q.x - a.x, q.y - a.y) < S.W * 0.28); f = proches.length ? proches[(Math.random() * proches.length) | 0] : null; }
        if (!f) f = L.fleurs[(Math.random() * L.fleurs.length) | 0];
        const p = hautFleur(f); return { x: p.x, y: p.y, fleur: f };
      }
      // un champ au loin, vers l'horizon : on ne la voit plus, puis elle revient
      return { x: S.W * al(0.05, 0.95), y: S.H * al(0.56, 0.63), loin: true };
    }
    function nouvelleButineuse(rec) {
      const h = entree();
      const a = { type: 'but', x: h.x + al(-5, 5), y: h.y + al(-2, 2), vx: al(-25, 25), vy: al(-45, -20), etat: 'sort', visites: 1 + ((Math.random() * 3) | 0), phase: Math.random() * 9, v: al(46, 70), tour: al(2.2, 3.6), wph: Math.random() * 9, h: al(17, 21), pollen: false, rec: !!rec, t: 0, a: 1 };
      a.but = choisirBut(a, false); if (rec) a.v *= 1.25; return a;
    }
    function piloter(a, tx, ty, v, dt, err) {
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1, freine = cl(d / 50, 0.3, 1);
      const w = Math.sin(L.t * 1.7 + a.wph) * 0.9 + Math.sin(L.t * 4.1 + a.wph * 2) * 0.45;
      const ang = Math.atan2(dy, dx) + w * (err == null ? cl(d / 220, 0.12, 0.65) : err);
      const ech = S.ech(a.y), sx = Math.cos(ang) * v * freine * ech, sy = Math.sin(ang) * v * freine * ech, k = 1 - Math.exp(-dt * a.tour);
      a.vx += (sx - a.vx) * k; a.vy += (sy - a.vy) * k; a.x += a.vx * dt; a.y += a.vy * dt + Math.sin(L.t * 9 + a.phase) * 0.12;
      return d;
    }
    function majButineuse(a, dt, e) {
      a.t += dt; a.phase += dt * 32; const vent = S.meteo === 'vent' ? 0.7 : 1;
      // le soir, la pluie : tout le monde rentre (celles des champs lointains reviennent avant la nuit noire)
      if (!L.jour && (a.etat === 'sort' || a.etat === 'butine')) { a.pollen = a.etat === 'butine'; a.etat = 'ret'; a.v *= 1.2; }
      if (!L.jour && a.etat === 'loin') a.tt = Math.min(a.tt, 0.5);
      if (a.etat === 'sort') {
        const d = piloter(a, a.but.x, a.but.y, a.v * vent, dt);
        if (a.but.loin) a.a = cl(d / 40, 0, 1);
        if (d < 5) { if (a.but.loin) { a.etat = 'loin'; a.tt = al(4, 10); } else { a.etat = 'butine'; a.fleur = a.but.fleur; a.tt = al(0.9, 2.4); a.ox = a.x; a.oy = a.y; } }
      } else if (a.etat === 'butine') {
        a.tt -= dt; const f = a.fleur ? hautFleur(a.fleur) : a.but;
        a.x += (f.x + Math.sin(L.t * 2.7 + a.wph) * 2.5 - a.x) * Math.min(1, dt * 6); a.y += (f.y - 2 + Math.cos(L.t * 2.1 + a.wph) * 1.6 - a.y) * Math.min(1, dt * 6); a.vx *= 0.9; a.vy *= 0.9;
        if (a.tt <= 0) { if (--a.visites > 0) { a.but = choisirBut(a, true); a.etat = 'sort'; a.v *= 0.92; a.vy = -18; } else { a.etat = 'ret'; a.pollen = true; a.v *= 0.82; a.vy = -25; } }
      } else if (a.etat === 'loin') {
        a.a = 0; a.tt -= dt; if (a.tt <= 0) { a.etat = 'ret'; a.pollen = true; a.v *= 0.85; a.x = a.but.x + al(-10, 10); a.y = a.but.y; a.vx = 0; a.vy = 0; }
      } else if (a.etat === 'ret') {
        a.a = Math.min(1, a.a + dt * 1.5); const h = entree(); const d = piloter(a, h.x - 4, h.y - 6, a.v * vent, dt, cl(d0(a, h) / 300, 0.06, 0.4));
        if (d < 18) { a.etat = 'hesite'; a.tt = al(0.5, 1.5); }
      } else if (a.etat === 'hesite') {
        // l'hésitation devant la planche d'envol : un petit balancement de gauche à droite, puis on se pose
        a.tt -= dt; const h = entree(); a.x += (h.x - 6 + Math.sin(L.t * 7 + a.wph) * 7 - a.x) * Math.min(1, dt * 5); a.y += (h.y - 7 + Math.sin(L.t * 3 + a.wph) * 2 - a.y) * Math.min(1, dt * 5); a.vx = Math.cos(L.t * 7 + a.wph);
        if (a.tt <= 0) { a.etat = 'pose'; a.tt = 0.35; }
      } else if (a.etat === 'pose') {
        a.tt -= dt; const h = entree(); a.x += (h.x - a.x) * Math.min(1, dt * 9); a.y += (h.y - a.y) * Math.min(1, dt * 9); a.a = cl(a.tt / 0.35, 0, 1); if (a.tt <= 0) a.mort = true;
      }
    }
    const d0 = (a, h) => Math.hypot(h.x - a.x, h.y - a.y);
    function nouvelleOrientation() {
      const h = entree(); return { type: 'orient', cx: h.x + al(-16, 4), cy: h.y - al(14, 26), r: 4, rMax: al(14, 30), th: al(0, TAU), w: al(2.2, 3.4), phase: Math.random() * 9, vie: al(5, 9), h: 15, x: h.x, y: h.y };
    }

    /* ───────── fenêtre du rayon : danseuses ───────── */
    function demarrerDanse(d) {
      const sol = RU.soleil(); const th = (((d.az - sol.az) % 360) + 540) % 360 - 180;  // écart à la verticale, degrés, + = à droite
      const D = { genre: d.genre, theta: th * Math.PI / 180, run: cl(d.dist * 1.0, 0.7, 3.6), t: 0, fin: Math.min(d.duree || 8, 12), champ: d.champ, az: d.az, dist: d.dist, fleur: d.fleur };
      if (d.genre === 'debat') D.fin = 30;
      L.danse = D; L.rayon.ouvert = true; L.rayon.dernier = L.t;
      L.suiveuses = []; const nb = d.genre === 'fretillante' ? 4 : d.genre === 'ronde' ? 3 : 2; for (let i = 0; i < nb; i++) L.suiveuses.push({ a: Math.random() * TAU, r: al(15, 24), v: al(-0.6, 0.6), phase: Math.random() * 9 });
      if (d.genre === 'debat') D.riv = [{ th: -1.15 }, { th: 1.05 }];
      if (d.genre === 'stop') { D.stop = { t: 0 }; if (g.RU) RU.emettre('son', 'stop'); }
    }
    function finDanse() {
      const D = L.danse; if (!D) return;
      if ((D.genre === 'fretillante' || D.genre === 'debat') && D.az != null) {   // les recrues partent vers la cible, chacune à sa façon
        const n = !L.jour ? 0 : D.genre === 'debat' ? 6 : 4; L.cibleDanse = { az: D.az, dist: D.dist, t: L.t };   // la nuit, on danse dans le noir et personne ne sort
        for (let i = 0; i < n; i++) { const a = nouvelleButineuse(true); a.t = -i * al(0.4, 1.1); a.etat = 'attend'; L.abeilles.push(a); }
      }
      L.danse = null; L.dernDanse = L.t;
    }
    // position d'une danseuse (repère de la fenêtre : origine au centre, y vers le bas, 0 = verticale vers le haut)
    function posDanse(D, t) {
      const fy = 13;   // fréquence du frétillement
      if (D.genre === 'ronde') { const k = Math.floor(t / 1.6), s = k % 2 ? -1 : 1, ph = (t % 1.6) / 1.6; const a = s * ph * TAU; return { x: Math.sin(a) * 15, y: -Math.cos(a) * 15 + 2, cap: a + (s > 0 ? Math.PI / 2 : -Math.PI / 2), spr: DES.arc, secoue: 0 }; }
      if (D.genre === 'tremblante') { const x = Math.sin(t * 0.7) * 26 + Math.sin(t * 2.1) * 6, y = Math.cos(t * 0.5) * 18; return { x, y, cap: Math.sin(t * 0.6) * 0.9, spr: Math.floor(t * 9) % 2 ? DES.trembleA : DES.trembleB, secoue: 1.3 }; }
      // frétillante : cycle = course (run) + retour en demi-boucle alternée
      const run = D.run, ret = 1.25, cyc = run + ret, k = Math.floor(t / cyc), tt = t - k * cyc, sens = k % 2 ? -1 : 1;
      const dx = Math.sin(D.theta), dy = -Math.cos(D.theta), px = Math.cos(D.theta), py = Math.sin(D.theta);
      const L0 = 16 + Math.min(run, 2.2) * 5, dep = { x: -dx * L0 * 0.5, y: -dy * L0 * 0.5 };
      if (tt < run) { const u = tt / run; const fr = Math.sin(t * TAU * fy) * 1.6; return { x: dep.x + dx * L0 * u + px * fr, y: dep.y + dy * L0 * u + py * fr, cap: D.theta + fr * 0.08, spr: Math.floor(t * fy * 2) % 2 ? DES.fretG : DES.fretD, secoue: 0, fret: true }; }
      const u = (tt - run) / ret, a = sens * u * Math.PI, rr = L0 / 2, cx = dep.x + dx * L0 / 2, cy = dep.y + dy * L0 / 2;
      const ca = Math.cos(a), sa = Math.sin(a), x = cx + (dx * ca - dy * sa) * rr, y = cy + (dx * sa + dy * ca) * rr;
      const tx = -(dx * sa + dy * ca) * sens, ty = (dx * ca - dy * sa) * sens;
      return { x, y, cap: Math.atan2(ty, tx) + Math.PI / 2, spr: sens > 0 ? DES.virageD : DES.virageG, secoue: 0 };
    }

    /* ───────── API ───────── */
    function danse(d) { demarrerDanse(d); }
    function evt(nom) {
      const h = entree();
      if (nom === 'frelon') L.bestioles.push({ type: 'frelon', x: S.W + 20, y: h.y - 40, t: 0, vie: 10, h: 26, wph: Math.random() * 9 });
      else if (nom === 'humain') L.bestioles.push({ type: 'humain', x: S.W + 30, y: h.y + 4, t: 0, vie: 10, h: 46 });
      else if (nom === 'essaimage') {
        const dest = { x: S.arbre.x + S.arbre.r * 0.55, y: S.arbre.y + S.arbre.r * 0.55 };
        for (let i = 0; i < 30; i++) { const a = nouvelleButineuse(false); a.type = 'essaim'; a.dest = dest; a.t = -al(0, 3); a.tour = al(1.6, 2.6); L.abeilles.push(a); }
        L.evts.push({ type: 'grappe', t: 0, x: dest.x, y: dest.y });
      } else if (nom === 'poser') L.cibleDanse = null;
    }
    function clic(x, y) { L.pointes = L.pointes || []; L.pointes.push({ x, y, t: 0 }); if (Math.random() < 0.5) for (let i = 0; i < 3; i++) L.pollen.push({ x, y, vx: al(-30, 30), vy: al(-50, -10), t: 0, v: al(0.8, 1.4) }); }

    function maj(dt, t) {
      L.t += dt; const e = E(); if (!e) return;
      const sol = RU.soleil(), N = e.pop;
      if (!L.fleurs.length && S.W) majFleurs();
      L.fleursT = (L.fleursT || 0) - dt; if (L.fleursT <= 0) { L.fleursT = 4; majFleurs(); }
      L.vol3 = /^(traversee|cratere)/.test(e.scene || '');
      const jour = sol.alt > (sol.az > 180 ? 0 : 1) && S.meteo !== 'pluie', attente = e.choixEnCours && e.choixEnCours.mode === 'attente';
      L.jour = jour && !attente;
      // la dernière sortie part assez tôt pour rentrer avant la nuit : plus de départ quand le soleil du soir descend sous 9°
      const depart = jour && !(sol.az > 180 && sol.alt < 9);
      const cibleN = L.vol3 || attente ? 0 : !depart || N < 1 ? 0 : Math.round(cl(Math.sqrt(N) * 0.35, 0, 26) * (e.flore > 0.1 ? 1 : 0.2) * (S.meteo === 'vent' ? 0.7 : 1));
      const nb = L.abeilles.filter((a) => a.type === 'but' && !a.rec).length;
      if (nb < cibleN && Math.random() < dt * 1.6) L.abeilles.push(nouvelleButineuse(false));
      const no = L.abeilles.filter((a) => a.type === 'orient').length;
      if (depart && !L.vol3 && e.nes > 0 && no < Math.min(4, 1 + N / 2000) && Math.random() < dt * 0.5) L.abeilles.push(nouvelleOrientation());
      for (const a of L.abeilles) {
        if (a.type === 'but') { if (a.etat === 'attend') { a.t += dt; a.a = 0; if (a.t >= 0) { a.etat = 'sort'; a.a = 1; const h = entree(); a.x = h.x; a.y = h.y; } continue; } majButineuse(a, dt, e); }
        else if (a.type === 'essaim') {
          a.t += dt; a.phase += dt * 32; if (a.t < 0) { a.a = 0; continue; } a.a = 1;
          // l'essaim tourbillonne autour de la branche avant de s'y accrocher
          const r = Math.max(6, 60 - a.t * 6), tx = a.dest.x + Math.cos(L.t * 1.3 + a.wph) * r, ty = a.dest.y + Math.sin(L.t * 1.7 + a.wph) * r * 0.5;
          piloter(a, tx, ty, 70, dt, 0.5); if (a.t > 10) { a.a = cl((12 - a.t) / 2, 0, 1); if (a.t > 12) a.mort = true; }
        } else if (a.type === 'orient') {
          a.vie -= dt; a.th += a.w * dt; a.r = Math.min(a.rMax, a.r + 3.5 * dt); a.x = a.cx + Math.sin(a.th) * a.r; a.y = a.cy + Math.sin(a.th * 2) * a.r * 0.32; if (a.vie <= 0) a.mort = true;
        }
      }
      L.abeilles = L.abeilles.filter((a) => !a.mort);
      // bêtes
      for (const b of L.bestioles) majBete(b, dt, e, sol);
      L.bestioles = L.bestioles.filter((b) => !b.mort);
      L.ambT = (L.ambT || 3) - dt; if (L.ambT <= 0) { L.ambT = al(5, 12); ambiante(sol, e); }
      for (const ev of L.evts) ev.t += dt; L.evts = L.evts.filter((ev) => ev.t < 40);
      // fenêtre du rayon : elle se déplie à l'ouverture, se replie quand plus personne ne danse
      const D = L.danse;
      if (D) { D.t += dt; if (D.genre === 'stop') { D.stop.t += dt; if (D.stop.t > 3.5) finDanse(); } else if (D.t > D.fin) finDanse(); }
      if (L.rayon.ouvert && !D && L.t - (L.dernDanse || 0) > 40 && !(e.drapeaux && e.drapeaux.danse)) L.rayon.ouvert = false;
      L.rayon.k = cl(L.rayon.k + (L.rayon.ouvert ? dt / 0.7 : -dt / 0.5), 0, 1);
      // pluie
      if (S.meteo === 'pluie') { L.gouttesT = (L.gouttesT || 0) + dt * 40; while (L.gouttesT >= 1) { L.gouttesT--; if (L.gouttes.length < 70) L.gouttes.push({ x: Math.random() * S.W, y: -al(0, 30), v: al(260, 420) }); } }
      else if (L.gouttes.length) { L.gouttesT = (L.gouttesT || 0) - dt * 40; while (L.gouttesT <= -1) { L.gouttesT++; L.gouttes.pop(); } }
      for (const p of L.gouttes) { p.y += p.v * dt; p.x -= 40 * dt; if (p.y > S.H * 0.95) { p.y = -4; p.x = Math.random() * S.W + 20; } }
      if (L.pointes) { for (const p of L.pointes) p.t += dt; L.pointes = L.pointes.filter((p) => p.t < 0.6); }
      for (const p of L.pollen) { p.t += dt; p.vy += 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } L.pollen = L.pollen.filter((p) => p.t < p.v);
    }

    /* ───────── petites bêtes ───────── */
    function ambiante(sol, e) {
      if (L.vol3 || S.meteo === 'pluie') return;
      const nbA = L.bestioles.filter((b) => b.type === 'ambiant').length; if (nbA > 2) return;
      if (sol.alt < -2) { if (Math.random() < 0.35 && !L.bestioles.some((b) => b.espece === 'sphinx')) L.bestioles.push({ type: 'ambiant', espece: 'sphinx', planche: 'menaces', base: 50, h: 22, x: -20, y: S.H * al(0.5, 0.62), vx: al(20, 30), vy: 0, ph: Math.random() * 9, t: 0 }); return; }
      const hiver = e.saison === 'hiver', ete = e.saison === 'ete', r = Math.random(), cote = Math.random() < 0.5, sens = cote ? 1 : -1, x = cote ? -24 : S.W + 24;
      let esp;
      if (hiver) esp = r < 0.6 ? 'araignee' : 'bourdon';
      else if (ete && r < 0.18) esp = 'hirondelle';
      else esp = r < 0.3 ? 'bourdon' : r < 0.58 ? 'paon' : r < 0.82 ? 'syrphe' : r < 0.92 ? 'osmie' : 'araignee';
      if (esp === 'araignee') { if (L.bestioles.some((b) => b.espece === 'araignee')) return; L.bestioles.push({ type: 'ambiant', espece: 'araignee', x: S.arbre.x + S.arbre.r * al(-0.4, 0.5), y0: S.arbre.y + S.arbre.r * 0.4, fil: 0, t: 0, vie: al(16, 26), h: 13, ph: Math.random() * 9 }); return; }
      const base = { bourdon: BOURDON, paon: PAON, syrphe: SYRPHE, osmie: OSMIE, hirondelle: HIRONDELLE }[esp];
      const b = { type: 'ambiant', espece: esp, planche: 'voisins', base, x, y: S.H * al(0.56, 0.86), vx: sens * al(18, 34), vy: 0, ph: Math.random() * 9, t: 0, h: { bourdon: 22, paon: 24, syrphe: 15, osmie: 16, hirondelle: 26 }[esp] };
      if (esp === 'hirondelle') { b.y = S.H * al(0.12, 0.3); b.vx = sens * al(110, 160); }
      L.bestioles.push(b);
    }
    function majBete(b, dt, e, sol) {
      b.t += dt; const h = entree();
      if (b.type === 'frelon') {
        // le frelon fait du surplace devant l'entrée, en guettant les rentrées
        const tx = h.x + 18, ty = h.y - 24; if (b.t < 4) { b.x = lerp(b.x, tx, Math.min(1, dt * 0.9)); b.y = lerp(b.y, ty, Math.min(1, dt * 0.9)); } else if (b.t < 7.5) { b.x = tx + Math.sin(b.t * 2.3 + b.wph) * 9; b.y = ty + Math.sin(b.t * 3.1) * 4; } else { b.x += 90 * dt; b.y -= 30 * dt; } if (b.t > b.vie) b.mort = true; return;
      }
      if (b.type === 'humain') { const tx = h.x + 30; if (b.t < 3) b.x = lerp(S.W + 30, tx, b.t / 3); else if (b.t < 7) b.x = tx; else b.x = lerp(tx, S.W + 30, (b.t - 7) / 3); if (b.t > b.vie) b.mort = true; return; }
      switch (b.espece) {
        case 'araignee': b.fil = b.t < 3 ? b.t / 3 : b.t > b.vie - 3 ? (b.vie - b.t) / 3 : 1 + Math.sin(b.t * 0.8 + b.ph) * 0.08; b.y = b.y0 + b.fil * S.H * 0.09; b.x += Math.sin(b.t * 0.6) * 0.05; if (b.t > b.vie) b.mort = true; return;
        case 'paon': {
          // vol papillonnant, saccadé ; parfois il se pose sur une fleur, ailes ouvertes, et les referme lentement
          if (b.pose) { b.pose -= dt; if (b.pose <= 0) { b.pose = 0; b.vy = -30; } return; }
          b.vy += (Math.sin(b.t * 5 + b.ph) * 90 + al(-60, 60)) * dt; b.vy *= 0.94; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.t > 3 && !b.aPose && L.fleurs.length && Math.random() < dt * 0.25) { const f = L.fleurs[(Math.random() * L.fleurs.length) | 0]; const p = hautFleur(f); b.x = lerp(b.x, p.x, 0.3); b.cible = p; }
          if (b.cible) { b.x += (b.cible.x - b.x) * dt * 1.5; b.y += (b.cible.y - b.y) * dt * 1.5; if (Math.hypot(b.cible.x - b.x, b.cible.y - b.y) < 4) { b.pose = al(3, 6); b.aPose = true; b.cible = null; } }
          break;
        }
        case 'syrphe': {
          // surplace immobile, puis un trait vif ailleurs
          b.etape = (b.etape || 0) - dt; if (b.etape <= 0) { b.vol = !b.vol; b.etape = b.vol ? al(0.25, 0.5) : al(0.8, 2); if (b.vol) { b.vx = (b.x < S.W * 0.2 ? 1 : b.x > S.W * 0.8 ? -1 : Math.random() < 0.5 ? -1 : 1) * al(120, 200); b.vy = al(-60, 60); } }
          if (b.vol) { b.x += b.vx * dt; b.y += b.vy * dt; } else { b.x += Math.sin(b.t * 30) * 0.15; }
          if (b.t > 22) { b.vx = b.x < S.W / 2 ? -160 : 160; b.vol = true; b.etape = 9; }
          break;
        }
        case 'hirondelle': b.x += b.vx * dt; b.y += Math.sin(b.t * 2.2 + b.ph) * 50 * dt; break;
        case 'sphinx': b.x += b.vx * dt; b.y += Math.sin(b.t * 3 + b.ph) * 14 * dt; if (Math.abs(b.x - h.x) < 40) b.vx *= 0.995; break;
        default: b.x += b.vx * dt * (0.8 + 0.4 * Math.sin(b.t * 0.9 + b.ph)); b.y += Math.sin(b.t * 2 + b.ph) * 12 * dt;
      }
      b.y = cl(b.y, S.H * 0.08, S.H * 0.95); if (b.x < -40 || b.x > S.W + 40) b.mort = true; if (b.t > 40) b.mort = true;
      if (S.zoneFleur(b.x, b.y, 4) && b.espece !== 'hirondelle') b.y -= 60 * dt;
    }

    /* ───────── dessin ───────── */
    function dessinerBut(c, a) {
      if (a.a <= 0.02) return;
      const flip = (a.vx || 1) < 0, f = Math.floor(a.phase) % 4, ech = S.ech(a.y);
      let sp = a.pollen ? VOL.pollen[f] : VOL.battement[f], rot = cl((a.vy || 0) / 60, -1, 1) * 0.35 * (flip ? -1 : 1);
      if (a.etat === 'butine' || a.etat === 'hesite' || a.etat === 'pose') { sp = VOL.stationnaire[Math.floor(a.phase * 0.5) % 2]; rot = 0; }
      else if (Math.abs(a.vy || 0) > Math.abs(a.vx || 0) * 1.6 && a.vy < 0) sp = VOL.decolle[f % 2];
      P.dessiner(c, 'vol', sp, a.x, a.y, a.h * ech, { flip, rot, alpha: a.a });
    }
    // marionnette vue du dessus : les ailes battent (leur envergure apparente oscille), le corps par-dessus
    function marionnette(c, x, y, h, rot, ph, alpha) {
      const b = Math.abs(Math.sin(ph)); P.dessiner(c, 'dessus', DES.ailes, x, y - h * 0.1, h * 0.62, { rot, ech: [0.55 + 0.45 * b, 1], alpha: (alpha || 1) * 0.8 }); P.dessiner(c, 'dessus', DES.corps, x, y, h, { rot, alpha });
    }
    function dessinerBete(c, b) {
      const ech = S.ech(b.y);
      if (b.type === 'frelon') { P.dessiner(c, 'menaces', Math.floor(L.t * 22) % 4, b.x, b.y, b.h * ech, { flip: b.t > 7.5 }); return; }
      if (b.type === 'humain') { P.dessiner(c, 'structures', b.t < 3 || b.t > 7 ? 22 : 21, b.x, b.y, b.h, { ancre: 'bas' }); return; }
      if (b.espece === 'araignee') { c.strokeStyle = 'rgba(245,240,225,.75)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(b.x, b.y0); c.lineTo(b.x, b.y - 3); c.stroke(); P.dessiner(c, 'voisins', ARAIGNEE + 5, b.x, b.y, b.h * ech, { rot: Math.sin(b.t * 1.3) * 0.15 }); return; }
      if (b.espece === 'sphinx') { P.dessiner(c, 'menaces', 50 + (Math.floor(L.t * 16 + b.ph) % 4), b.x, b.y, b.h * ech, { flip: b.vx < 0 }); return; }
      if (b.espece === 'paon' && b.pose) { const ouvre = Math.sin(L.t * 1.6 + b.ph) > -0.2; P.dessiner(c, 'voisins', PAON + (ouvre ? 5 : 4), b.x, b.y, b.h * ech * 0.9, {}); return; }
      if (b.espece === 'syrphe' && !b.vol) { P.dessiner(c, 'voisins', SYRPHE + 5, b.x, b.y, b.h * ech, { rot: Math.sin(L.t * 3) * 0.05 }); return; }
      const vit = b.espece === 'paon' ? 7 : b.espece === 'hirondelle' ? 6 : 16, fr = Math.floor(L.t * vit + b.ph) % 4;
      P.dessiner(c, 'voisins', b.base + fr, b.x, b.y, b.h * ech, { flip: b.vx < 0 });
    }
    function dessiner(c, t) {
      const e = E(); if (!e) return;
      if (L.vol3) dessinerNuee(c, e);
      for (const ev of L.evts) if (ev.type === 'grappe' && ev.t > 6) P.dessiner(c, 'ruche', 5, ev.x, ev.y, 38, { alpha: cl((ev.t - 6) / 3, 0, 1) * cl((40 - ev.t) / 6, 0, 1) });
      // fleurs et bêtes dans l'ordre de la profondeur (le plus loin d'abord)
      const objets = L.fleurs.map((f) => ({ y: f.y, f })).concat(L.bestioles.map((b) => ({ y: b.y, b })));
      objets.sort((a, b) => a.y - b.y);
      for (const o of objets) {
        if (o.f) { const f = o.f, sw = Math.sin(L.t * 1.3 + f.ph) * 0.05 * (S.meteo === 'vent' ? 3 : 1), hf = f.h * S.ech(f.y); S.pied(c, f.x, f.y, hf * 0.5, hf, L.t); P.dessiner(c, 'fleurs', f.idx, f.x, f.y, hf, { ancre: 'bas', rot: sw }); S.touffe(c, f.x, f.y + hf * 0.05, hf * 0.45, hf * 0.32, 5, L.t, Math.floor(f.ph * 10)); }
        else dessinerBete(c, o.b);
      }
      dessinerEntree(c, e);
      const abs = L.abeilles.slice().sort((a, b) => a.y - b.y);
      for (const a of abs) {
        if (a.type === 'orient') P.dessiner(c, 'vol', Math.floor(L.t * 3 + a.phase) % 3 ? VOL.dos : VOL.stationnaire[Math.floor(L.t * 14) % 2], a.x, a.y, a.h * S.ech(a.y), { flip: Math.cos(a.th) < 0 });
        else dessinerBut(c, a);
      }
      // comète des faux-bourdons, l'après-midi : une traînée qui monte loin vers le lieu de rassemblement
      const hS = RU.soleil().heure; if (e.fb > 0 && hS > 14 && hS < 17 && !L.vol3) { const u = (hS - 14) / 3, k = Math.sin(u * Math.PI); P.dessiner(c, 'fb', FB.comete, S.hive.ex + k * (S.W * 0.2) + 10, S.hive.ey - 20 - k * S.H * 0.3, 40 * (1 - u * 0.4), { alpha: 0.95 * Math.min(1, k * 3), flip: u > 0.5 }); }
      if (L.gouttes.length) { c.strokeStyle = 'rgba(80,110,150,.42)'; c.lineWidth = 1; c.beginPath(); for (const p of L.gouttes) { c.moveTo(p.x, p.y); c.lineTo(p.x - 3, p.y - 9); } c.stroke(); }
      if (L.pointes) for (const p of L.pointes) { c.strokeStyle = 'rgba(217,154,43,' + (0.6 - p.t) + ')'; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x, p.y, 4 + p.t * 40, 0, TAU); c.stroke(); }
      for (const p of L.pollen) { c.fillStyle = 'rgba(236,182,40,' + (1 - p.t / p.v) + ')'; c.beginPath(); c.arc(p.x, p.y, 1.6, 0, TAU); c.fill(); }
    }
    function dessinerNuee(c, e) {
      // la nuée en vol, vue du dessus : chacune son orbite lente autour d'un centre qui dérive ; cap vers l'horizon
      const n = Math.round(cl(Math.sqrt(e.pop) * 0.3, 8, 36)), t = L.t, cx = S.W * (0.5 + Math.sin(t * 0.13) * 0.12), cy = S.H * (0.4 + Math.sin(t * 0.21) * 0.03);
      const liste = [];
      for (let i = 0; i < n; i++) { const h = i * 2.399, r = 10 + (i % 7) * 9; const x = cx + Math.cos(h + t * (0.22 + (i % 3) * 0.05)) * r * 2.1 + Math.sin(t * 0.7 + i) * 6, y = cy + Math.sin(h * 1.7 + t * 0.35) * r * 0.7 + Math.sin(t * 1.3 + i) * 3; liste.push({ x, y, i }); }
      liste.sort((a, b) => a.y - b.y);
      for (const q of liste) marionnette(c, q.x, q.y, 13 + (q.y - cy) * 0.05, Math.sin(t * 0.8 + q.i) * 0.22, t * 48 + q.i, 1);
    }
    function dessinerEntree(c, e) {
      const h = S.hive, k = h.h / 100, n = e.curseurGarde ? Math.round(e.garde / 0.15 * 3) : 0, gard = e.achats && (e.achats.gardienne || 0) > 0 ? Math.max(1, n) : 0;
      if (L.vol3 || e.scene === 'serre') return;
      for (let i = 0; i < Math.min(3, gard); i++) P.dessiner(c, 'dessus', DES.garde[i % 2], h.ex - 14 * k + i * 12 * k, h.ey + 5 * k, 12 * k, { rot: Math.PI });
      const chaud = S.meteo === 'canicule' || (e.achats && (e.achats.ventilation || 0) > 0 && RU.soleil().alt > 20) || (RU.soleil().alt < -4 && e.nectar > 1 && e.pop > 200);   // la nuit, on ventile encore pour sécher le nectar du jour
      if (chaud) for (let i = 0; i < 2; i++) P.dessiner(c, 'dessus', DES.venti[Math.floor(L.t * 8 + i) % 2], h.ex + 8 * k + i * 11 * k, h.ey + 6 * k, 12 * k, { rot: Math.PI });
      if (e.vieux === 'dehors') P.dessiner(c, 'fb', FB.vieux, h.ex - 30 * k, h.ey + 10 * k, 22 * k, { ancre: 'bas' });
    }
    // au-dessus de la teinte du jour : la fenêtre du rayon, l'intérieur de la ruche, toujours dans sa lumière chaude
    // nuits de juin et de juillet : quelques vers luisants dans l'herbe, une lueur verte qui respire (au-dessus de la teinte de nuit)
    function lucioles(c, e, alt) {
      const d = (((e.jour - 1) % 360) + 360) % 360, k = cl((-alt - 5) / 5, 0, 1); if (k <= 0 || d < 80 || d > 160 || e.saison === 'hiver' || L.vol3 || S.meteo === 'pluie') return;
      for (let i = 0; i < 7; i++) {
        const u = (i * 0.618 + 0.13) % 1, x = S.W * (0.05 + 0.9 * u) + Math.sin(L.t * 0.21 + i * 2) * 5, y = S.H * (0.66 + 0.26 * ((i * 0.377 + 0.2) % 1)) + Math.sin(L.t * 0.33 + i) * 2; if (S.zoneFleur(x, y, 6)) continue;
        const a = k * cl(0.25 + 0.9 * Math.sin(L.t * (0.5 + 0.13 * (i % 3)) + i * 1.9), 0, 1), r = 9 * S.ech(y); if (a < 0.03) continue; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(232,255,150,' + 0.95 * a + ')'); gr.addColorStop(0.18, 'rgba(196,240,96,' + 0.6 * a + ')'); gr.addColorStop(1, 'rgba(160,220,80,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    function dessinerHaut(c) {
      const e = E(); if (!e) return; lucioles(c, e, RU.soleil().alt); const R = S.rayon, k = L.rayon.k; if (k <= 0.001 || !R) return;
      const ease = 1 - (1 - k) ** 3, cx = R.x + R.w / 2;
      c.save(); c.translate(cx, R.y); c.scale(1, ease); c.rotate((1 - ease) * -0.08); c.translate(-cx, -R.y); c.globalAlpha = Math.min(1, k * 1.6);
      // halo de cire chaude derrière le cadre
      const gl = c.createRadialGradient(cx, R.y + R.h / 2, 4, cx, R.y + R.h / 2, R.w * 0.75); gl.addColorStop(0, 'rgba(255,196,90,.38)'); gl.addColorStop(1, 'rgba(255,196,90,0)'); c.fillStyle = gl; c.fillRect(R.x - R.w * 0.3, R.y - R.h * 0.3, R.w * 1.6, R.h * 1.6);
      c.shadowColor = 'rgba(60,40,10,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 3; P.dessiner(c, 'ruche', 8, cx, R.y + R.h / 2, R.h, { largeur: R.w }); c.shadowColor = 'transparent';
      // l'intérieur : alvéoles en papier, une lumière qui vient du haut
      const ix = R.x + R.w * 0.085, iy = R.y + R.h * 0.11, iw = R.w * 0.83, ih = R.h * 0.78;
      c.beginPath(); c.rect(ix, iy, iw, ih); c.clip();
      const lum = c.createLinearGradient(0, iy, 0, iy + ih); lum.addColorStop(0, 'rgba(70,38,8,.22)'); lum.addColorStop(1, 'rgba(60,30,6,.48)'); c.fillStyle = lum; c.fillRect(ix, iy, iw, ih);
      c.translate(ix + iw / 2, iy + ih / 2);
      const D = L.danse, ech = R.h / 116;
      if (D) {
        if (D.genre === 'debat') {
          D.riv.forEach((r2, i) => { const Dx = { genre: 'fretillante', theta: r2.th, run: 1.6 + i * 0.6 }; const q = posDanse(Dx, D.t + i * 0.9); const ox = (i ? 22 : -22) * ech; danseuse(c, q, ox, 0, 0.9 * ech); const nb = 2 + Math.floor((D.t / D.fin) * 4 * (i ? 1.2 : 0.8)); for (let j = 0; j < nb; j++) { const a = j / nb * TAU + L.t * (i ? -0.5 : 0.5); P.dessiner(c, 'dessus', DES.marche[Math.floor(L.t * 6 + j) % 4], ox + Math.cos(a) * 17 * ech, Math.sin(a) * 17 * ech, 12 * ech, { rot: a + Math.PI }); } });
        } else {
          const q = posDanse(D, D.t); danseuse(c, q, 0, 0, ech);
          // les suiveuses, antennes tournées vers la danseuse
          (L.suiveuses || []).forEach((s) => { s.a += s.v * 0.02; const x = q.x * ech + Math.cos(s.a) * s.r * ech, y = q.y * ech + Math.sin(s.a) * s.r * ech; const dx = q.x * ech - x, dy = q.y * ech - y; P.dessiner(c, 'dessus', DES.marche[Math.floor(L.t * 6 + s.phase) % 4], cl(x, -iw / 2 + 8, iw / 2 - 8), cl(y, -ih / 2 + 8, ih / 2 - 8), 15 * ech, { rot: Math.atan2(dy, dx) + Math.PI / 2 }); });
          if (D.genre === 'stop') { const s = D.stop, u = cl(s.t / 1.2, 0, 1); const sx = lerp(-40, q.x - 8, u) * ech, sy = lerp(10, q.y, u) * ech; P.dessiner(c, 'dessus', u < 1 ? DES.marche[Math.floor(L.t * 8) % 4] : DES.stopA, sx, sy, 13 * ech, { rot: Math.PI / 2 + (u < 1 ? 0 : -0.3) }); if (u >= 1 && s.t < 1.5) { c.strokeStyle = 'rgba(200,69,44,.7)'; c.beginPath(); c.arc(q.x * ech, q.y * ech, (12 + (s.t - 1.2) * 60) * ech, 0, TAU); c.stroke(); } }
        }
      } else {
        // sans danse : quelques abeilles qui vont et viennent sur le rayon, une qui fait sa toilette, une qui bâtit
        for (let i = 0; i < 4; i++) { const a = L.t * 0.3 * (i % 2 ? 1 : -1) + i * 1.7, x = Math.cos(a) * 28 * ech, y = Math.sin(a * 1.3) * 20 * ech; P.dessiner(c, 'dessus', i === 3 ? DES.toilette : i === 2 ? DES.cire : DES.marche[Math.floor(L.t * 4 + i) % 4], x, y, 15 * ech, { rot: i >= 2 ? Math.sin(L.t * 0.4 + i) * 0.3 : a + Math.PI / 2 }); }
      }
      if (e.vieux === 'dedans') P.dessiner(c, 'fb', FB.vieux, -iw / 2 + 14 * ech, ih / 2 - 4, 20 * ech, { ancre: 'bas' });
      c.restore();
    }
    function danseuse(c, q, ox, oy, k) {
      const j = q.secoue ? Math.sin(L.t * 70) * q.secoue : 0;
      c.save(); c.shadowColor = 'rgba(255,236,190,.75)'; c.shadowBlur = 5; P.dessiner(c, 'dessus', q.spr, ox + (q.x + j) * k, oy + q.y * k, 31 * k, { rot: q.cap }); c.restore();
    }
    return { maj, dessiner, dessinerHaut, danse, evt, clic, L };
  }
  g.RUVOLS = { creer };
})(window);
