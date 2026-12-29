/* Aquarêve · les menus communs (../menu). La palette (#boite) reste le panneau du module ; les autres anciennes commandes vivent
   dans les « coulisses » (jamais affichées) : ici on les actionne et on lit leur état. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU || !engine) return;
  const clic = (id) => $(id).click();
  const corps = document.body;

  MENU.icone('pinceau', '<path d="M9 14L19 3q3-2 2 2L12 16zM9 14c-5 0-2 5-6 7q8 2 9-5"/>');
  MENU.icone('palette', '<path d="M12 3a9 9 0 1 0 0 18c3 0 0-4 3-5s6 1 6-4c0-5-4-9-9-9z"/><path d="M8 9h.1M13 7h.1M17 10h.1M7 14h.1"/>');
  MENU.icone('goutte', 'M12 3q-7 9-7 12a7 7 0 0 0 14 0q0-3-7-12z');
  MENU.icone('pente', 'M3 18L21 9M6 21h14M11 6a3 3 0 1 0 .1 0');
  MENU.icone('page', 'M6 3h9l4 4v14H6zM15 3v4h4M12 10v7M8.500 13.500h7');
  MENU.icone('bouclier', 'M12 3l8 3v6q-1 6-8 9q-7-3-8-9V6z');

  /* ── l'ancienne interface : retirée de l'écran ── */
  stopCountdown(); cClose();
  const coulisses = document.createElement('div');
  coulisses.id = 'aq-coulisses'; coulisses.hidden = true; corps.appendChild(coulisses);
  for (const s of ['#c-cover', '#topbar', '#atelier', '#reveal', '#psy-panel', '#c-panel']) { const n = document.querySelector(s); if (n) coulisses.appendChild(n); }
  /* de la boîte, annuler, pause et sécher passent au menu */
  coulisses.appendChild($('btn-undo').parentNode);
  const croix = document.createElement('button');
  croix.type = 'button'; croix.id = 'aq-pal-x'; croix.setAttribute('aria-label', 'Fermer la palette'); croix.textContent = '×';
  $('ribbon').appendChild(croix);

  /* ── palette et pente : ouvertes depuis la rangée du bas ── */
  let palette = false, pente = false, N = null;
  const rafraichir = () => { if (N) N.rafraichir(); };
  function voirPalette(v) { palette = v; corps.classList.toggle('aq-pal', v); if (!v) fold(); else { $('boite').classList.remove('small'); unveil(); } syncDock(); majDockH(); rafraichir(); }
  function voirPente(v) { pente = v; corps.classList.toggle('aq-pente', v); if (!v) { interruptForTilt(); flatTilt(); $('slope').classList.remove('lit'); } rafraichir(); }
  croix.addEventListener('click', () => voirPalette(false));
  voirPalette(false);

  /* ── où l'on est ── */
  const chutesVues = () => !$('chutes-bg').classList.contains('hidden');
  const comparer = () => CARNET.compare.active;
  const psy = () => Psy.active && !CARNET.active;
  const contemple = () => !!(CARNET.active && CARNET.contemplation && grandTour);
  const regieVue = () => { const v = document.querySelector('#psy-panel .psy-vol[data-vol="regie"]'); return !!v && !v.hidden; };
  const scene = () => (chutesVues() ? 'chutes' : contemple() ? 'contempler' : CARNET.active ? CARNET.active : Psy.active ? (!Psy.show ? 'fxFree' : regieVue() ? 'fxRegie' : 'fx' + Psy.tableau) : 'blank');
  const fermerPanneaux = () => { if (N) N.fermerFeuille(); if (seance.ouvert) seanceFermer(); if (chutesVues()) closeChutes(); if (comparer()) cQuitCompare(false); };
  function aller(id) {
    fermerPanneaux();
    if (id === 'chutes') openChutes();
    else if (id === 'contempler') cContemplate();
    else if (id === 'blank') { choose(id); invite(); }
    else { if (id === 'fxRegie') voirPalette(false); else if (Psy.active) psyVolet('lumiere'); choose(id); }
    rafraichir();
  }

  /* ── des panneaux du module en feuilles : sortis des coulisses, remis en fermant ── */
  let ouverte = null;
  function panneau(id, sel, titre, avant) {
    if (ouverte === id) { N.fermerFeuille(); return; }
    N.fermerFeuille();
    const n = document.querySelector(sel);
    N.feuille({ id, titre, cote: 'gauche', contenu: (h) => { n.classList.add('show'); n.classList.remove('replie'); if (avant) avant(); h.appendChild(n); },
      fermer: () => { ouverte = null; coulisses.appendChild(n); if (sel === '#c-panel') n.classList.remove('show'); } });
    ouverte = id;
  }
  const lumiere = () => panneau('lumiere', '#psy-panel', 'Lumière', () => { if (!Psy.active) { startPsyAtelier(); setPsyCharge('iris'); } psyRegieClavier(); });
  const versions = () => panneau('versions', '#c-panel', 'Deux versions', () => updateCarnetUI());

  /* ── les éléments ── */
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire: () => { faire(); rafraichir(); } }, plus);
  const bascule = (id, nom, icone, lire, ecrire, plus) => Object.assign({ id, nom, icone, type: 'bascule', lire, ecrire: (v) => { ecrire(v); rafraichir(); } }, plus);
  const curseurDe = (id, nom, icone, champ, texte) => ({ id, nom, icone, type: 'curseur', pas: +$(champ).step || 1, min: +$(champ).min, max: +$(champ).max, lire: () => +$(champ).value, ecrire: (v) => { $(champ).value = v; $(champ).dispatchEvent(new Event('input')); }, texte });

  const laPalette = () => bascule('palette', 'Palette', 'palette', () => palette, voirPalette);
  const annuler = () => agir('annuler', 'Annuler', 'annuler', () => clic('btn-undo'), { inactif: () => !engine.undoStack.length });
  const secher = () => bascule('secher', 'Sécher', 'soleil', () => state.drying, () => { clic('btn-dry'); });
  const papiers = [{ id: 'satin', nom: 'Satiné' }, { id: 'fin', nom: 'Grain fin' }, { id: 'torchon', nom: 'Torchon' }];
  const papier = () => ({ id: 'papier', nom: 'Papier', icone: 'page', type: 'choix', choix: papiers, lire: () => state.paper, ecrire: (v) => document.querySelector('#seg-paper [data-v="' + v + '"]').click() });
  const neuve = () => ({ id: 'neuve', nom: 'Feuille neuve', icone: 'page', type: 'groupe', elements: [agir('blanche', 'Prendre une feuille neuve', 'page', () => aller('blank')), papier()] });

  function bas() {
    if (chutesVues()) return [agir('chutes-retour', 'Au tableau', 'fermer', closeChutes)];
    if (seance.ouvert) return [agir('rejouer', 'Rejouer', 'lecture', () => clic('mt-rejouer')), agir('oublier', 'Oublier', 'corbeille', () => clic('mt-vider')), agir('mt-retour', 'Fermer', 'fermer', seanceFermer)];
    if (comparer()) return [
      agir('goutte-b', 'Goutte sur B', 'goutte', () => clic('dropB')), agir('penche-g', 'A à gauche', 'precedent', () => clic('cmp-tilt-l')), agir('penche-d', 'A à droite', 'suivant', () => clic('cmp-tilt-r')),
      curseurDe('zoom-ab', 'Zoom', 'zoomplus', 'zoomAB', (v) => '× ' + v), curseurDe('separateur', 'Séparateur', 'deux', 'cmp-split', (v) => v + ' %'),
      agir('garder-a', 'Garder A', 'coche', () => clic('cmp-a')), agir('garder-b', 'Garder B', 'coche', () => clic('cmp-b')), agir('quitter-ab', 'Quitter', 'fermer', () => clic('cmp-quit'))];
    if (psy()) return [
      { id: 'charge', nom: 'Couleur', icone: 'goutte', type: 'choix', choix: Array.from(document.querySelectorAll('[data-charge]')).map((b) => ({ id: b.dataset.charge, nom: b.textContent })), lire: () => { const b = document.querySelector('[data-charge].on'); return b ? b.dataset.charge : ''; }, ecrire: (v) => setPsyCharge(v) },
      { id: 'effets', nom: 'Effets', icone: 'spectacle', type: 'groupe', elements: Array.from(document.querySelectorAll('#psy-fx [data-fx]')).map((b) => bascule('fx-' + b.dataset.fx, b.textContent, 'spectacle', () => !!Psy.post[b.dataset.fx], () => togglePsyFx(b.dataset.fx))) },
      agir('spectacle', 'Spectacle', 'lecture', () => startPsyShow(), { actif: () => Psy.show }),
      agir('peindre-lumiere', 'Peindre', 'pinceau', () => startPsyAtelier(), { actif: () => !Psy.show }),
      agir('pupitre', 'Pupitre', 'reglages', lumiere), secher(), agir('blanche', 'Feuille blanche', 'page', () => aller('blank'))];
    if (CARNET.active) {
      const p = state.study, encore = !!(p && p.active);
      return [
        agir('peintre', encore ? (p.paused ? 'Au peintre' : 'À moi') : 'Repeindre', encore && !p.paused ? 'pinceau' : 'lecture', () => clic('c-pause-painter')),
        laPalette(), bascule('proteger', 'Protéger', 'bouclier', () => CARNET.protect, () => toggleProtect()), annuler(), secher(),
        bascule('pente', 'Pente', 'pente', () => pente, voirPente), neuve()];
    }
    return [
      { id: 'peindre', nom: 'Peindre', icone: 'pinceau', type: 'outil', lire: () => state.tool === 'brush', ecrire: () => { setTool('brush'); if (state.pigId < 0) selectPig(0); $('toast').classList.remove('show'); toast('Pose le doigt sur la feuille : tu peins.', null, 2200); rafraichir(); } },
      laPalette(), agir('eau', 'Eau claire', 'goutte', () => clic('btn-rinse')), annuler(), secher(), bascule('pente', 'Pente', 'pente', () => pente, voirPente), neuve()];
  }

  const gauche = [
    agir('guide', 'Guide', 'aide', () => showHelp(0)),
    agir('seance', 'Mon tableau', 'triptyque', () => { if (seance.ouvert) seanceFermer(); else { N.fermerFeuille(); clic('act-tableau'); } }, { actif: () => seance.ouvert }),
    agir('versions', 'A / B', 'deux', versions),
    agir('lumiere', 'Lumière', 'spectacle', lumiere),
    { id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', elements: [
      { id: 'finesse', nom: 'Finesse de la grille', icone: 'reglages', type: 'choix', note: 'Pour la prochaine feuille.', choix: [{ id: 'low', nom: 'Fluide' }, { id: 'mid', nom: 'Équilibré' }, { id: 'high', nom: 'Fin' }], lire: () => state.quality, ecrire: (v) => document.querySelector('#seg-qual [data-v="' + v + '"]').click() },
      agir('humecter', 'Humecter les douze godets', 'goutte', () => clic('act-wake')),
      agir('notes', 'Notes, crédits et diagnostic', 'aide', () => { N.fermerFeuille(); openNotes(); })] }
  ];

  /* ── Garder ── */
  const garder = [
    agir('aqm', 'Enregistrer le travail (.aqm)', 'emporter', () => clic('act-save')),
    agir('rouvrir', 'Rouvrir un travail (.aqm)', 'carnet', () => clic('act-open')),
    agir('image', 'Image PNG de la feuille', 'photo', () => clic('act-png')),
    agir('image-effets', 'Image avec les effets de lumière', 'photo', () => clic('showPrint'), { visible: () => Psy.active || !!(CARNET.active || '').match(/^p/) }),
    { id: 'recentes', nom: 'Dernières pages terminées', icone: 'carnet', type: 'choix', visible: () => album.length > 0, choix: () => album.map((x, i) => ({ id: String(i), nom: x.name })), lire: () => '', ecrire: (v) => { $('album').value = v; clic('memo'); } }
  ];

  const pages = () => Array.from(document.querySelectorAll('#c-banner .jump'));
  const enPage = () => !comparer() && !chutesVues() && !!(CARNET.active || (Psy.active && Psy.show));
  const tourner = (d) => ({ faire: () => { if (Psy.active) { if (d > 0) psyNext(); else psyPrev(); } else pages()[d > 0 ? 1 : 0].click(); rafraichir(); }, visible: enPage });
  const photo = () => new Promise((ok) => {
    if (Psy.active || /^p/.test(CARNET.active || '')) { engine.prepareFrame(); engine.renderPsy(Psy.active ? Psy.uniforms() : prism()); $('sheet').toBlob(ok); } else engine.exportPNG(ok);
  });

  const NOMS_COULEUR = () => (state.pigId < 0 ? 'Eau claire' : PIGMENTS[state.pigId].name);
  function couleur(d) {
    if (Psy.active) { const l = Array.from(document.querySelectorAll('[data-charge]')), i = l.findIndex((b) => b.classList.contains('on')); setPsyCharge(l[(i + d + l.length) % l.length].dataset.charge); return; }
    if (state.tool !== 'pipette') setTool('brush');
    selectPig(state.pigId < 0 ? (d > 0 ? 0 : 11) : (state.pigId + d + 12) % 12);
    toast(NOMS_COULEUR(), null, 1200); rafraichir();
  }

  launch('blank');
  const invite = () => captionShow('Pose le doigt sur la feuille : tu peins. Les couleurs sont dans la palette.', 6000);
  invite();
  N = MENU.creer({
    module: 'aquareve', nom: 'Aquarêve', icone: 'pinceau',
    peau: { matiere: 'papier', accent: '#1f5d70', fond: '#f6f0e2', trait: '#2b3b38' },
    vue: {
      zoom: { faire: (f) => { engine.zoom = clamp(engine.zoom * f, 0.94, 7); engine.clampView(); engine.wake(); }, visible: () => !chutesVues() },
      recentrer: { faire: () => { engine.resetView(); engine.wake(); }, visible: () => !chutesVues() },
      photo: { faire: photo, visible: () => !chutesVues() },
      oeil: (cache) => corps.classList.toggle('aq-cache', cache)
    },
    son: { muet: { lire: () => !state.soundOn, ecrire: (v) => { if (state.soundOn === v) clic('btn-sound'); } } },
    temps: {
      pause: { lire: () => state.paused, ecrire: (v) => { if (state.paused !== v) clic('btn-pause'); } },
      vitesse: { choix: [{ id: 20, nom: 'Très lent' }, { id: 60, nom: 'Normal' }, { id: 120, nom: 'Rapide' }], lire: () => +$('psy-speed').value, ecrire: (v) => { $('psy-speed').value = v; $('psy-speed').dispatchEvent(new Event('input')); }, visible: () => Psy.active },
      precedent: tourner(-1), suivant: tourner(1)
    },
    sauver: { elements: garder },
    reglages: [
      bascule('pointe', 'Décaler la pointe au-dessus du doigt', 'pinceau', () => state.offsetOn, () => clic('act-offset')),
      bascule('parole', 'Le peintre parle', 'aide', () => paroleOn, () => clic('act-parole')),
      bascule('riviere', 'Le bruit de la rivière', 'son', () => nature, () => clic('nature')),
      papier()
    ],
    gauche, bas, scene, aller,
    manette: () => (comparer() || chutesVues() || seance.ouvert ? {} : {
      RT: { nom: 'Pression', tenir: (v) => { window.AQ_PRESSION = v; }, lacher: () => { window.AQ_PRESSION = 0; } },
      LB: { nom: 'Couleur précédente', faire: () => couleur(-1) },
      RB: { nom: 'Couleur suivante', faire: () => couleur(1) }
    })
  });

  /* les réglages généraux commandent : main (boîte du côté choisi) et économie (grille fluide) */
  const general = (v) => {
    state.lefty = v.main === 'gauche'; corps.classList.toggle('lefty', state.lefty); refreshTools();
    if (v.qualite === 'eco') { state.quality = 'low'; syncSeg('seg-qual', 'low'); }
  };
  MENU.sur('general', general); general(MENU.general.lire());

  /* les vraies réussites, et l'écran qui change sans passer par le menu */
  let vu = '', faits = {};
  setInterval(() => {
    const p = state.study, s = scene();
    if (CARNET.active && p && p.progress && p.progress() >= 0.99 && !faits[CARNET.active]) { faits[CARNET.active] = 1; MENU.reussir(CARNET.active); }
    const e = [s, comparer(), seance.ouvert, !!(p && p.active), !!(p && p.paused)].join();
    if (e !== vu) { vu = e; if (comparer() || seance.ouvert || chutesVues()) N.fermerFeuille(); rafraichir(); }
  }, 600);
})();
