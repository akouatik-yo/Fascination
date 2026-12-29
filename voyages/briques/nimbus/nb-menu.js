/* Nimbus · les menus communs (../menu). Les moteurs (nimbus-ciel, -scene, -foudre) restent maîtres de leur état ; ici on le lit
   et on l'actionne. Les longues pages (nuages, pluie, fiches, expert) attendent dans #nbCoulisses et passent dans les
   feuilles. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU || !MENU.creer) return;

  /* ── les dessins du module ── */
  const D = {
    nbnuage: 'M7.5 18.5H17a4.5 4.5 0 0 0 .3-9A6 6 0 0 0 5.8 11 3.8 3.8 0 0 0 7.5 18.5Z',
    nbpluie: 'M7 14h10a4 4 0 0 0 .2-8A5.5 5.5 0 0 0 6.6 7.2 3.4 3.4 0 0 0 7 14ZM8 17l-1 3M13 17l-1 3M18 17l-1 3',
    nbeclair: 'M13.5 2.5 5 13.5h6l-1 8 9-11.5h-6z',
    nbboussole: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM15.5 8.5l-2.2 4.8-4.8 2.2 2.2-4.8z',
    nbmoments: 'M3 17h18M7 17a5 5 0 0 1 10 0M12 5v4M5 9l2 2M19 9l-2 2M7 21h10',
    nbvoyage: 'M5 19a2 2 0 1 0 0-.1ZM19 5a2 2 0 1 0 0-.1ZM7 19h8a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h8',
    nbciel: 'M9 6 3 12l6 6M3 12h13a5 5 0 0 0 5-5',
    nbindice: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3Z',
    nbforme: 'M4 12h13M12 6l6 6-6 6',
    nbgaz: 'M10 3h4M10.5 3v6L5 18.5A1.8 1.8 0 0 0 6.6 21h10.8a1.8 1.8 0 0 0 1.6-2.5L13.5 9V3M8 15h8',
    nbfeu: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.3 2 1.3 3 2.5 3C9.5 9 11 6 12 3Z',
    nbricochet: 'M3 7l6 10 5-12 7 14M17 19h4v-4',
    nbdemo: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM10 8.5l5.5 3.5-5.5 3.5z',
    nbpetales: 'M12 12c-3-2-3-7 0-9 3 2 3 7 0 9ZM12 12c2-3 7-3 9 0-2 3-7 3-9 0ZM12 12c3 2 3 7 0 9-3-2-3-7 0-9ZM12 12c-2 3-7 3-9 0 2-3 7-3 9 0Z',
    nbchamp: 'M5 12h14M5 12C8 5 16 5 19 12M5 12c3 7 11 7 14 0M3 12h2M19 12h2',
    nbchevelure: 'M12 21V9M12 9C9 9 6 7 5 3M12 9c3 0 6-2 7-6M12 12c-3 0-6 1-8 4M12 12c3 0 6 1 8 4',
    nbarc: 'M7 21 9 4M17 21 15 4M8 14l3-2 2 2 3-2M8.5 8l3-1.5 1.5 1.5 2.5-1',
    nbenergie: 'M5 19a9 9 0 1 1 14 0M12 13l4-4M12 13v.1',
    nboscillo: 'M3 4h18v16H3zM5 12h3l2-5 3 10 2-5h4',
    nbpalette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.4.2-2.8 1.8-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10ZM7.5 11v.1M10 7.5v.1M15 7.5v.1',
    nbauto: 'M19 8a8 8 0 0 0-14 1M5 4v5h5M5 16a8 8 0 0 0 14-1M19 20v-5h-5'
  };
  for (const k in D) MENU.icone(k, '<path d="' + D[k] + '"/>');

  const el = (id) => document.getElementById(id);
  const ciel = () => !salle;
  const archiveAPI = () => { try { return salle && salle.indexOf('-') > 0 && archive && archive.contentWindow.nimbusSalle || null; } catch (e) { return null; } };
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);

  /* ── les scènes ── */
  let N = null;
  function aller(id) {
    if (N) N.fermerFeuille();
    if (id === 'eclipse') id = 'eclipse_soleil';
    if (SALLES.some((s) => s[0] === id)) ouvrirSalle(id);
    else if (PRESETS.some((p) => p.id === id)) pickScene(id);
    if (N) N.rafraichir();
  }
  const scene = () => salle || (app.activePreset === 'eclipse_soleil' ? 'eclipse' : app.activePreset || 'libre');

  /* ── les pages sorties des coulisses, et remises en fermant ── */
  let ouverte = null;
  function page(nom, titre, avant) {
    if (ouverte === nom) { N.fermerFeuille(); return; }
    N.fermerFeuille();
    const n = el('nb-' + nom);
    if (avant) avant();
    N.feuille({ id: nom, titre, cote: 'gauche', contenu: (h) => h.appendChild(n),
      fermer: () => { ouverte = null; el('nbCoulisses').appendChild(n); placer(); } });
    ouverte = nom;
  }
  /* les fiches des dix genres : les textes du catalogue des nuages, et un bouton pour les voir */
  for (const g of CLOUD_GENERA) {
    const d = document.createElement('div'); d.className = 'nb-fiche';
    d.innerHTML = '<b></b> <span class="preset-tag"></span><p></p><button type="button" class="action-btn">Voir dans le ciel</button>';
    d.querySelector('b').textContent = g.name + ' (' + g.id + ')';
    d.querySelector('span').textContent = g.alt;
    d.querySelector('p').textContent = g.desc;
    const b = d.querySelector('button'); b.setAttribute('data-mn', 'voir:' + g.id);
    b.addEventListener('click', () => { if (app.sky[g.tier] !== g.id) selectGenus(g.id); N.fermerFeuille(); });
    el('nbGenres').appendChild(d);
  }

  const gauche = [
    agir('fiches', 'Fiches', 'fiches', () => page('fiches', 'Les nuages')),
    agir('nuages', 'Nuages', 'nbnuage', () => page('nuages', 'Nuages', () => { renderCloudUI(); }), { visible: ciel }),
    agir('pluie', 'Pluie', 'nbpluie', () => page('pluie', 'Précipitations', () => { renderPrecipUI(); }), { visible: ciel }),
    agir('expert', 'Expert', 'expert', () => page('expert', 'Expert', () => {
      if (!app.compareSaved) el('btnCompare').textContent = hasCloudCover() ? 'Comparer avec un ciel clair' : 'Comparer avec un ciel nuageux';
      renderEphemerisCard();
    }), { visible: ciel })
  ];

  /* ── la rangée du bas, selon l'écran ── */
  function viser(ou) {
    if (ou === 'soleil' || ou === 'lune') {
      const a = getAstro(app.hour), s = ou === 'soleil', alt = s ? a.sunAlt : a.moonAlt;
      aimAt(s ? a.sunAz : a.moonAz, clamp(alt * RAD + 2, 12, 72));
      if (alt < (s ? -0.04 : -0.02)) showToast((s ? 'Le Soleil' : 'La Lune') + ' est actuellement sous l’horizon.');
    } else aimAt(+ou, +ou === 0 ? 12.5 : Math.max(4, app.pitch));
    app.freeView = true;
  }
  const regarder = () => ({ id: 'regarder', nom: 'Regarder', icone: 'nbboussole', type: 'choix',
    choix: [{ id: '0', nom: 'Au nord' }, { id: '90', nom: 'À l’est' }, { id: '180', nom: 'Au sud' }, { id: '270', nom: 'À l’ouest' }, { id: 'soleil', nom: 'Le Soleil' }, { id: 'lune', nom: 'La Lune' }],
    lire: () => ['0', '90', '180', '270'].find((c) => Math.abs(shortAngleDiff(app.yaw, +c)) < 4) || '', ecrire: viser });
  const orage = () => ({ id: 'foudre', nom: 'Foudre', icone: 'nbeclair', type: 'bascule', lire: () => stormOn, ecrire: foudre });
  const moment = (m) => { jumpToMoment(m.h, m.aim); showToast(m.lbl, null, 3200); };
  function bas() {
    if (salle) {
      const retour = agir('le-ciel', 'Le ciel', 'nbciel', () => fermerSalle());
      if (salle.indexOf('-') < 0) return [retour].concat(FOUDRE.commandes());
      const a = archiveAPI();
      return [retour,
        agir('palette', 'Palette', 'nbpalette', () => a.palette.suivante(), { visible: () => !!(a && a.palette.dispo()) }),
        { id: 'auto', nom: 'Automatique', icone: 'nbdemo', type: 'bascule', lire: () => !!(a && a.auto.lire()), ecrire: (v) => a.auto.ecrire(v), visible: () => !!(a && a.auto.dispo()) }];
    }
    if (trip) return [agir('fin-voyage', 'Fin du voyage', 'fermer', () => stopTrip()), regarder(), orage()];
    if (app.devinable) return [
      agir('indice', () => app.indice || 'Un indice', 'nbindice', donnerIndice),
      agir('forme', 'Forme suivante', 'nbforme', formeSuivante),
      agir('autre-ciel', 'Autre ciel', 'hasard', autreCiel),
      regarder()];
    return [orage(), regarder(),
      { id: 'moments', nom: 'Moments du jour', icone: 'nbmoments', type: 'choix', visible: () => momentsDuJour().length > 0,
        choix: () => momentsDuJour().map((m, i) => ({ id: i, nom: m.lbl })), lire: () => -1, ecrire: (i) => { const m = momentsDuJour()[i]; if (m) moment(m); } },
      { id: 'voyage', nom: 'Grand voyage', icone: 'nbvoyage', type: 'choix', choix: [{ id: 'grand', nom: 'Du matin à la nuit' }, { id: 'traversee', nom: 'Traversée électrique' }],
        lire: () => '', ecrire: (v) => (v === 'grand' ? grandVoyage() : traversee()) },
      agir('retablir', 'Rétablir', 'reprendre', toggleComparison, { visible: () => !!app.compareSaved })];
  }

  /* ── le temps ── */
  let secondes = 0, ici = '';
  setInterval(() => { if (document.hidden) return; const s = scene(); if (s !== ici) { ici = s; secondes = 0; } else if (app.playing || salle) secondes++; }, 1000);
  const VITESSES = [{ id: 1, nom: '1× · temps réel' }, { id: 12, nom: '12× · 24 h en 2 h' }, { id: 60, nom: '60× · 24 h en 24 min' }, { id: 300, nom: '300× · 24 h en 4 min 48' }, { id: 900, nom: '900× · 24 h en 1 min 36' }];
  const chapitre = (sens) => {
    if (trip) return etape(sens);
    const l = momentsDuJour(); if (!l.length) return;
    const m = sens > 0 ? l.find((x) => x.h > app.hour + 0.02) || l[0] : l.slice().reverse().find((x) => x.h < app.hour - 0.02) || l[l.length - 1];
    moment(m);
  };
  const temps = {
    pause: { visible: ciel, lire: () => !app.playing, ecrire: (v) => setPlaying(!v) },
    vitesse: {
      visible: () => ciel() || FOUDRE.ralenti.dispo(),
      choix: () => (salle ? [{ id: 1, nom: 'Normal' }, { id: 0.25, nom: 'Ralenti' }] : VITESSES),
      lire: () => (salle ? (FOUDRE.ralenti.lire() ? 0.25 : 1) : app.speed),
      ecrire: (v) => { if (salle) FOUDRE.ralenti.ecrire(v < 1); else { app.speed = v; setPlaying(true); } }
    },
    avancer: { visible: ciel, faire: () => jumpToMoment(app.hour + 1) },
    reculer: { visible: ciel, faire: () => jumpToMoment(app.hour - 1) },
    suivant: { visible: ciel, faire: () => chapitre(1) },
    precedent: { visible: ciel, faire: () => chapitre(-1) },
    chrono: () => secondes,
    heure: () => (salle ? '' : fmtHour(app.hour))
  };

  /* ── réglages du module ── */
  const images = () => { const m = MENU.general.lire().qualite; return m === 'eco' ? 'low' : m === 'beau' ? 'high' : app.qualite || 'auto'; };
  const reglages = [
    { id: 'exposition', nom: 'Correction d’exposition', type: 'curseur', min: -2, max: 1.5, pas: 0.1, visible: ciel, lire: () => app.ev || 0, ecrire: (v) => { app.ev = v; },
      texte: (v) => (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' EV' },
    { id: 'eclats', nom: 'Éclats lumineux', type: 'curseur', min: 0.1, max: 1, pas: 0.05, lire: () => masterFlash, ecrire: (v) => { masterFlash = v; reglerSalles(); }, texte: (v) => Math.round(v * 100) + ' %' },
    { id: 'couleurs', nom: 'Rendu des couleurs', type: 'choix', visible: () => ciel() && renderer instanceof SkyRenderer,
      choix: [{ id: 0, nom: 'Naturel' }, { id: 1, nom: 'Film · ACES' }, { id: 2, nom: 'Film · AgX' }], lire: () => app.look || 0, ecrire: (v) => { app.look = v; } },
    { id: 'qualite', nom: 'Qualité et fluidité', type: 'choix', visible: ciel,
      choix: [{ id: 'auto', nom: 'Auto' }, { id: 'low', nom: 'Fluide' }, { id: 'med', nom: 'Équilibré' }, { id: 'high', nom: 'Photo' }],
      lire: () => app.qualite || 'auto', ecrire: (v) => { app.qualite = v; renderer.setQuality(v); } }
  ];

  N = MENU.creer({
    module: 'nimbus', nom: 'Nimbus', icone: 'nbnuage',
    peau: { matiere: 'verre', accent: '#93f1d9', fond: '#0d1a2b', trait: '#f2f8ff' },
    vue: {
      zoom: { visible: ciel, faire: (f) => { app.fov = clamp(app.fov / f, app.fovMin || 38, 76); app.freeView = true; } },
      recentrer: { visible: ciel, faire: () => {
        app.yawVel = app.pitchVel = 0; app.freeView = false;
        const p = PRESETS.find((x) => x.id === app.activePreset);
        app.fov = (p && p.fov) || 58;
        if (dream) { frameCumulus(); app.fov = innerWidth < innerHeight ? 75 : 51; aimAt(270, 19); }
        else if (!p || p.id === 'nuages') frameCumulus();
        else aimAt(p.yaw, p.pitch);
      } },
      photo: { visible: ciel, faire: () => { app.capture = true; } },
      oeil: (cache) => { document.body.classList.toggle('nb-cache', cache); }
    },
    son: { muet: { lire: () => !audio.enabled, ecrire: (v) => sonner(!v) }, volume: { lire: () => audio.volume, ecrire: (v) => audio.setVolume(v) } },
    temps, reglages, gauche, bas, scene, aller
  });
  MENU.sur('general', () => renderer.setQuality(images()));
  if (MENU.general.lire().qualite !== 'auto') renderer.setQuality(images());

  /* ── la frise des 24 heures suit la rangée du haut ; la salle d'archive laisse leur place aux menus ── */
  function placer() {
    if (!N) return;
    const R = N.racine, cache = R.classList.contains('mn-cache');
    const frise = N.ouvert.haut && !salle && !cache && !R.querySelector('.mn-feuille');
    el('nbFrise').hidden = !frise;
    document.body.classList.toggle('nb-frise', frise);
    if (archive) {
      try {
        const s = archive.contentDocument.documentElement.style, b = N.ouvert.bas && !cache;
        if (b) s.setProperty('--nb-bas', (parseInt(document.documentElement.style.getPropertyValue('--mn-bas'), 10) || 66) + 4 + 'px'); else s.removeProperty('--nb-bas');
        s.setProperty('--nb-marge', (b ? 90 : 70) + 'px');
      } catch (e) { /* pas encore chargée */ }
    }
  }
  new MutationObserver(placer).observe(N.racine, { childList: true, attributes: true, attributeFilter: ['class'] });
  for (const e of ['ouvrir', 'fermer', 'scene', 'action']) MENU.sur(e, () => setTimeout(placer, 0));
  setInterval(() => { if (N.ouvert.haut || N.ouvert.bas) placer(); }, 500);
  placer();
})();
