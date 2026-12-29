/* Fracas — fc-cinema.js : la séance. Les solutions des niveaux et les salles d'Armageddon s'enchaînent sans qu'on touche à rien,
 *  la caméra suit l'action ; un toucher et la scène en cours est à toi. */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  if (typeof document === 'undefined' || !FC.jeu || !FC.ui) return;
  const J = FC.jeu, { el, bouton, lire, garder } = FC.ui;
  const DT = 1 / 60;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /* les tirs filmés des huit salles (trouvés par essais, rejoués tels quels) */
  const SPECTACLE = FC.spectacle = {
    'arm-banquet': [{ munition: 'scie', plateau: 13.1, inclinaison: 7.5, puissance: 0.531, attendre: 0.5 }, { munition: 'rafale', plateau: 25.2, inclinaison: 4.6, puissance: 0.765, attendre: 1.6 }, { munition: 'vortex', plateau: -15.4, inclinaison: 4.7, puissance: 0.643, attendre: 1.6 }, { munition: 'rafale', plateau: -11.9, inclinaison: 8.2, puissance: 0.745, attendre: 1.6 }],
    'arm-docks': [{ munition: 'bombe', plateau: -7.8, inclinaison: 9.4, puissance: 0.549, attendre: 0.5 }, { munition: 'enclume', plateau: -16.9, inclinaison: 7.3, puissance: 0.59, attendre: 1.6 }, { munition: 'scie', plateau: 0, inclinaison: 24.7, puissance: 0.6, attendre: 1.6 }, { munition: 'enclume', plateau: 11.5, inclinaison: 12.1, puissance: 0.695, attendre: 1.6 }],
    'arm-radio': [{ munition: 'foudre', plateau: 8, inclinaison: 5, puissance: 0.787, attendre: 0.5 }, { munition: 'vortex', plateau: 26.6, inclinaison: 3.8, puissance: 0.583, attendre: 1.6 }, { munition: 'scie', plateau: -15.4, inclinaison: 7.5, puissance: 0.519, attendre: 1.6 }, { munition: 'bombe', plateau: -23.1, inclinaison: 8.7, puissance: 0.655, attendre: 1.6 }],
    'arm-glaces': [{ munition: 'bombe', plateau: -10, inclinaison: 7.2, puissance: 0.612, attendre: 0.5 }, { munition: 'bombe', plateau: 2, inclinaison: 10.2, puissance: 0.796, attendre: 1.6 }, { munition: 'vortex', plateau: -14.7, inclinaison: 10.9, puissance: 0.74, attendre: 1.6 }, { munition: 'braise', plateau: -22.4, inclinaison: -2.7, puissance: 0.598, attendre: 1.6 }],
    'arm-conserves': [{ munition: 'vortex', plateau: -12.2, inclinaison: 5.6, puissance: 0.536, attendre: 0.5 }, { munition: 'scie', plateau: 17.7, inclinaison: -0.9, puissance: 0.754, attendre: 1.6 }, { munition: 'bombe', plateau: 6.8, inclinaison: 5.1, puissance: 0.77, attendre: 1.6 }, { munition: 'braise', plateau: 12.2, inclinaison: 3.9, puissance: 0.624, attendre: 1.6 }],
    'arm-cyclone': [{ munition: 'scie', plateau: 5.4, inclinaison: 1.3, puissance: 0.701, attendre: 0.5 }, { munition: 'vortex', plateau: -22.3, inclinaison: 5.7, puissance: 0.793, attendre: 1.6 }, { munition: 'souffle', plateau: -14.1, inclinaison: 2.3, puissance: 0.626, attendre: 1.6 }, { munition: 'souffle', plateau: 10.3, inclinaison: 4.7, puissance: 0.599, attendre: 1.6 }],
    'arm-tours': [{ munition: 'braise', plateau: 0, inclinaison: 8.3, puissance: 0.677, attendre: 0.5 }, { munition: 'enclume', plateau: -18.1, inclinaison: 4.1, puissance: 0.66, attendre: 1.6 }, { munition: 'scie', plateau: 2.9, inclinaison: -0.6, puissance: 0.552, attendre: 1.6 }, { munition: 'bombe', plateau: 13.4, inclinaison: 4.8, puissance: 0.763, attendre: 1.6 }],
    'arm-inventaire': [{ munition: 'rafale', plateau: 0.9, inclinaison: 12, puissance: 0.754, attendre: 0.5 }, { munition: 'vortex', plateau: 15, inclinaison: 12.5, puissance: 0.55, attendre: 1.6 }, { munition: 'bombe', plateau: 1.1, inclinaison: 8.4, puissance: 0.775, attendre: 1.6 }, { munition: 'rafale', plateau: 2.1, inclinaison: 3.8, puissance: 0.694, attendre: 1.6 }],
  };

  /* ───── le programme ───── */
  const trouves = () => { const p = lire('progression', {}); return (p && p.etoiles) || {}; };
  function melanger(l) { for (let i = l.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; }
  function programme(tout) {
    const eu = trouves();
    const salles = melanger((FC.armageddon || []).filter((n) => SPECTACLE[n.id]).map((n) => ({ genre: 'salle', n, tirs: SPECTACLE[n.id] })));
    const enigmes = melanger((FC.niveaux || []).filter((n) => (n.solutions || []).length && (tout || eu[n.id] > 0))
      .map((n) => ({ genre: 'enigme', n, tirs: n.solutions[(Math.random() * n.solutions.length) | 0].tirs })));
    const l = [];
    while (salles.length || enigmes.length) { if (salles.length) l.push(salles.shift()); if (enigmes.length) l.push(enigmes.shift()); if (enigmes.length > salles.length) l.push(enigmes.shift()); }
    return l;
  }

  /* ───── la séance ───── */
  let cine = null, enveloppe = false, cameraDorigine = null, retraitDorigine = null;
  function envelopper() {
    if (enveloppe) return; enveloppe = true;
    cameraDorigine = J.s.camera;
    // pendant la séance, seul le cinéma cadre (le jeu garde le droit de lire la caméra)
    J.s.camera = function (p) { return cine && p ? cameraDorigine.call(this) : cameraDorigine.apply(this, arguments); };
    const ev = J.s.evenement;
    J.s.evenement = function (e) { if (cine) regarder(e); return ev.apply(this, arguments); };
    retraitDorigine = J.M.retrait;
    J.M.retrait = function (v) { return retraitDorigine.call(J.M, cine ? 1 : v); };
    const decouvre = J.C.decouvre;
    J.C.decouvre = function () { return cine ? false : decouvre.apply(this, arguments); };
  }
  function regarder(e) {
    if (e.type === 'explose') { cine.chocs.push({ x: e.x, y: e.y, z: e.z, p: 60, t: 1.6 }); if (!cine.ralenti && e.force > .6) { cine.ralenti = 1.3; cine.pauseRalenti = 9; J.M.surRalenti(true); } }
    else if (e.type === 'casse') cine.chocs.push({ x: e.x, y: e.y, z: e.z, p: 4 + 20 * (e.force || 0), t: .9 });
    else if (e.type === 'feu' || e.type === 'vapeur' || e.type === 'arc') cine.chocs.push({ x: e.x, y: e.y, z: e.z, p: 4, t: .7 });
  }

  /* le déroulé des tirs est réglé sur le temps du monde, pas sur celui de l'écran : la chaîne se rejoue comme aux essais */
  function brancher(sc) {
    const m = J.m, pas = m.pas;
    const d = { i: 0, k: 0, vus: new Set(), fini: 0, apres: 0 };
    sc.d = d;
    m.strict = true;
    m.pas = function () {
      const r = pas.apply(this, arguments);
      for (const e of this.evenements) d.vus.add(e.type + (e.id ? ':' + e.id : ''));
      if (cine && cine.scene === sc) tic(this, sc);
      return r;
    };
  }
  function tic(m, sc) {
    const d = sc.d, t = sc.tirs[d.i];
    if (!t || m.but.gagne || m.but.rate) {
      d.apres += DT;
      const horloge = m.minuteur > 0 && !m.but.gagne && !m.but.rate;   // à minuteur : on attend la sonnerie
      if ((m.but.gagne && d.apres > 3.5) || (!horloge && ((m.calme && d.apres > 2) || d.apres > 12)) || d.apres > 100) d.fini = 1;
      return;
    }
    const w = t.attendre;
    d.k++;
    if (w && typeof w === 'object') {
      const cle = w.evenement + (w.id ? ':' + w.id : '');
      if (!d.vus.has(cle) && d.k < 60 * (w.max || 25)) return;
      if (w.puis && (d.puis = (d.puis || 0) + 1) < w.puis * 60) return;
    } else if (typeof w === 'number') { if (d.k < w * 60) return; }
    else if (d.i && !(d.k > 20 && (m.calme || d.k > 60 * 30))) return;
    d.vus.clear(); d.k = 0; d.puis = 0; d.i++;
    J.M.valeurs.plateau = t.plateau; J.M.valeurs.inclinaison = t.inclinaison; J.M.valeurs.puissance = t.puissance;
    if (m.tirer(t)) J.M.tirer();
  }

  /* la caméra : le barycentre de ce qui bouge, brûle ou explose ; on serre quand l'action est groupée */
  function filmer(dt) {
    const s = J.s, m = J.m, b = s.vueBase; if (!m || !b) return;
    let p = 0, x = 0, y = 0, xx = 0, yy = 0;
    const poser = (px, py, q) => { px = borne(px, -6.5, 6.5); py = borne(py, 0, 6); p += q; x += px * q; y += py * q; xx += px * px * q; yy += py * py * q; };
    for (const o of m.objets) {
      if (o.temoin || o.y < -1 || Math.abs(o.x) > 7 || o.y > 9) continue;
      const v = o.fixe ? 0 : Math.hypot(o.vx || 0, o.vy || 0, o.vz || 0);
      if (o.projectile && v > 1) poser(o.x, o.y, 18);
      else if (v > .5 && !o.debris) poser(o.x, o.y, v * Math.min(3, .4 + (o.masse || 1) * .3));
      if (o.feu > .3 && !o.fixe) poser(o.x, o.y + .4, 1.5);
    }
    for (let i = cine.chocs.length - 1; i >= 0; i--) { const c = cine.chocs[i]; c.t -= dt; if (c.t <= 0) cine.chocs.splice(i, 1); else poser(c.x, c.y, c.p * c.t); }
        let cx = b.x, cy = b.y, l = b.l * 1.02;
    if (p > 3) {
      const mx = x / p, my = y / p, et = Math.sqrt(Math.max(0, xx / p - mx * mx) + Math.max(0, yy / p - my * my));
      l = borne(4.2 + et * 3.2, b.l * .52, b.l);
      cx = borne(mx, b.x - (b.l - l) / 2, b.x + (b.l - l) / 2);
      cy = my + .35;
    } else if (cine.depuis < 1.8) { l = b.l * (.82 + .1 * cine.depuis); cy = b.y - .2; }
    const h = b.h * l / b.l, vu = l * innerHeight / Math.max(1, innerWidth);     // la hauteur réellement à l'écran
    const bas = vu / 2 - 1.5;
    cy = borne(cy, bas, Math.max(bas, (b.haut || 3) + .7 - vu / 2));
    cine.t += dt;
    cameraDorigine.call(s, { x: cx, y: cy, l, h, zoom: 1, lacet: .075 * Math.sin(cine.t * .23), tangage: b.tangage + .035 * Math.sin(cine.t * .17 + 1) });
  }

  async function jouerScene() {
    const c = cine; if (!c) return;
    const sc = c.liste[c.i % c.liste.length];
    c.scene = null; c.suspendu = false; c.chocs.length = 0; clearTimeout(c.depart); J.pause(false);
    c.titre.textContent = sc.n.nom; c.genre.textContent = sc.genre === 'salle' ? 'Armageddon' : 'La solution';
    c.ecran.classList.remove('fc-vu'); void c.ecran.offsetWidth; c.ecran.classList.add('fc-vu');
    const copie = Object.assign({}, sc.n, { sansJuge: true, fin: () => true });
    await J.charger(copie);
    if (cine !== c) return;
    J.M.visible(false); J.s.marge({ haut: 0, bas: 0, gauche: 0, droite: 0 });
    brancher(sc); c.scene = sc; c.depuis = 0;
    // le temps de regarder la scène avant le premier coup : le monde attend, les tirs tombent alors comme aux essais
    J.pause(true); clearTimeout(c.depart); c.depart = setTimeout(() => { if (cine === c && !c.suspendu) J.pause(false); }, 1600);
  }
  function aller(d) { if (!cine) return; cine.i = (cine.i + d + cine.liste.length) % cine.liste.length; jouerScene(); }
  function suivante() { aller(1); }
  /* la pause des menus : ni le monde, ni la caméra, ni le compte de la scène n'avancent */
  function pause(b) { if (!cine) return; cine.suspendu = !!b; J.pause(!!b); }

  function cesser() {
    const c = cine; if (!c) return null; cine = null;
    clearInterval(c.horloge); clearTimeout(c.depart); J.pause(false);
    if (c.ralenti) J.M.surRalenti(false);
    c.ecran.remove(); document.body.classList.remove('fc-cine');
    J.M.visible(true); J.M.taille(innerWidth, innerHeight);
    return c;
  }
  /* un toucher : la scène en cours, à neuf, et c'est au joueur */
  function prendre() {
    const c = cesser(); if (!c) return;
    const sc = c.liste[c.i % c.liste.length];
    if (sc.genre === 'salle') FC.entrerArmageddon(sc.n);
    else J.charger(FC.niveaux.indexOf(sc.n));
  }

  function lancer(tout) {
    cesser(); envelopper();
    const liste = programme(tout);
    if (!liste.length) return;
    document.body.classList.add('fc-cine');
    const ecran = el('div', 'fc-cinema', null, document.body);
    el('i', 'fc-bande', null, ecran); el('i', 'fc-bande fc-bas', null, ecran);
    const carton = el('div', 'fc-carton', null, ecran);
    cine = { liste, i: 0, scene: null, chocs: [], t: 0, ralenti: 0, pauseRalenti: 0, ecran, genre: el('small', null, '', carton), titre: el('b', null, '', carton), depuis: 0 };
    el('p', 'fc-prendre', 'Touche l’écran : la scène est à toi', ecran);
    ecran.addEventListener('click', () => prendre());
    let avant = performance.now();
    cine.horloge = setInterval(() => {
      const t = performance.now(), dt = Math.min(.3, (t - avant) / 1000); avant = t;
      if (!cine || document.hidden || !cine.scene || cine.suspendu) return;
      if (cine.ralenti) { cine.ralenti -= dt; if (cine.ralenti <= 0) { cine.ralenti = 0; J.M.surRalenti(false); } }
      filmer(dt);
      cine.depuis += dt;
      if (cine.scene.d.fini || cine.depuis > 100) { cine.scene = null; if (g.MENU && g.MENU.reussir) g.MENU.reussir('cinema'); suivante(); }
    }, 100);
    jouerScene();
  }

  function ouvrir() {
    const w = FC.ui.livre('Cinéma', 'fc-seance');
    el('p', 'fc-sous', 'Les plus belles chaînes s’enchaînent toutes seules. Touche l’écran quand l’envie de casser te reprend.', w.b);
    let tout = false;
    const n = (FC.niveaux || []).filter((x) => trouves()[x.id] > 0).length;
    el('p', 'fc-sous', n ? 'Au programme : Armageddon et tes ' + n + ' énigme' + (n > 1 ? 's' : '') + ' résolue' + (n > 1 ? 's' : '') + '.' : 'Au programme : Armageddon. Les énigmes y entrent quand tu les as résolues.', w.b);
    const coche = el('label', 'fc-coche', null, w.b), c = el('input', null, null, coche); c.type = 'checkbox';
    el('span', null, 'Montrer aussi les solutions pas encore trouvées (ça dévoile tout)', coche);
    c.onchange = () => { tout = c.checked; };
    const a = el('div', 'fc-actions', null, w.b);
    bouton(a, 'fc-large fc-fort', '▶ Que la séance commence', () => { w.fermer(); lancer(tout); });
  }
  const quitter = () => { if (cesser()) J.charger(lire('progression', {}).courant || 0); };
  FC.cinema = { ouvrir, lancer, prendre, cesser, aller, pause, quitter, suspendu: () => !!(cine && cine.suspendu), actif: () => !!cine, etat: () => cine && { i: cine.i, scene: cine.scene && cine.scene.n.id, tirs: cine.scene && cine.scene.d.i, n: cine.liste.length } };
  (FC.modes = FC.modes || []).push({ id: 'cinema', nom: 'Cinéma', phrase: 'Les plus belles chaînes, sans lever le petit doigt.', ouvrir });
})(typeof window !== 'undefined' ? window : globalThis);
