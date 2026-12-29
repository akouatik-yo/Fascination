/* Astéria · les menus communs (../menu). Le moteur et les panneaux sont ceux de asteria-interface.js ; ici leur place.
   Tableau « ancien → nouveau » : NOTES.md. */
'use strict';
(function () {
  const MENU = window.MENU;
  if (!MENU || !MENU.creer) return;
  const D = {
    asastre: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM4 16c-3-1 0-4 8-6s11-1 8 2',
    asfusee: 'M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2ZM9 15l-3 5M15 15l3 5M12 17v5M12 8v.1',
    asetapes: 'M5 6h.1M5 12h.1M5 18h.1M9 6h11M9 12h11M9 18h11',
    asreglage: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
    asorbite: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM19 6v.1',
    asnoms: 'M4 5h9l7 7-7 7H4ZM8 12v.1',
    assonde: 'M9 9h6v6H9ZM2 10h4v4H2ZM18 10h4v4h-4ZM6 12h3M15 12h3M12 9V4',
    ascarnet: 'M5 4h13v16H5zM9 4v16M12 9h3M12 13h3'
  };
  for (const k in D) MENU.icone(k, '<path d="' + D[k] + '"/>');

  let N = null;
  const sortie = () => etat.sortie, moteur = () => etat.moteur;
  const enVoyage = () => !!sortie()?.travel;
  const solaire = () => sortie()?.telemetry?.solar;
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const pret = () => !!(sortie() && moteur()) && (!window.VOYAGES_PREPARE || VOYAGES_PREPARE.fait >= VOYAGES_PREPARE.total);

  /* ── le voyage et les lieux ── */
  const partir = () => {
    const s = sortie();
    if (etat.reprise && etat.reprise < DUREE_VOYAGE) { moteur().seek(etat.reprise); if (!s.playing) moteur().play(); } else moteur().start();
  };
  const explorer = () => { etat.reprise = sortie().time; moteur().free(); };
  const allerEscale = (t) => { moteur().seek(t); if (!sortie().playing) moteur().play(); };
  let attente = 0;
  function aller(id) {
    clearTimeout(attente);
    if (!pret()) { attente = setTimeout(() => aller(id), 300); return; }
    N.fermerFeuille();
    if (id === 'voyage') { if (!enVoyage()) partir(); }
    else { if (enVoyage()) etat.reprise = sortie().time; moteur().go(id); }
  }
  function pas(d) {
    if (!sortie()) return;
    if (enVoyage()) return allerEscale(DEBUTS_ESCALES[Math.max(0, Math.min(ITINERAIRE.length - 1, escaleA(sortie().time) + d))]);
    let r = DESTINATIONS.findIndex((x) => x.id === sortie().id);
    if (r < 0) r = DESTINATIONS.findIndex((x) => x.id === destination(sortie().id).parent);
    moteur().go(DESTINATIONS[(r + d + DESTINATIONS.length) % DESTINATIONS.length].id);
  }
  /* un astre d'une fiche : son système d'abord, puis lui, dès que la scène est là */
  function visiter(scene, faire) {
    aller(scene);
    let essais = 60;
    const attendre = () => {
      if (sortie()?.id === scene && !sortie().travel && sortie().blend === 0) faire();
      else if (--essais) setTimeout(attendre, 300);
    };
    setTimeout(attendre, 300);
  }

  /* ── les feuilles dessinées par le moteur d'interface, redessinées avec l'état ── */
  let vive = null;
  function page(id, titre, arbre, cote, large) {
    if (vive && vive.id === id) return N.fermerFeuille();
    N.fermerFeuille();
    const hote = document.createElement('div');
    hote.className = 'as-feuille';
    const moi = { id, maj: () => sortie() && rendre(arbre(), hote) };
    moi.maj();
    N.feuille({ id, titre, cote: cote || 'droite', large, contenu: hote, fermer: () => { if (vive === moi) vive = null; } });
    vive = moi;
  }
  const instruments = () => sortie() && page('instruments', 'Instruments', () => h('div', { children: h(PanneauInstruments, { s: sortie(), api: moteur() }) }));
  window.ASTERIA_INSTRUMENTS = instruments;

  const escales = () => page('escales', 'Les escales du voyage', () => h('div', {
    children: [
      h('div', { className: 'as-frise', children: [
        h('span', { className: 'chiffres', children: minutesSecondes(sortie().time) }),
        h('input', { 'aria-label': 'Position dans le voyage', type: 'range', min: '0', max: DUREE_VOYAGE, step: '.2', value: sortie().time, onChange: (e) => moteur().seek(+e.target.value) }),
        h('span', { className: 'chiffres', children: '40:00' }),
      ] }),
      h('p', { className: 'note', children: 'Du cosmos à la Terre : ' + ITINERAIRE.length + ' escales. Touche une escale pour y aller.' }),
      h('div', { className: 'as-escales', children: ITINERAIRE.map((id, k) => h(Puce, {
        actif: sortie().id === id, onClick: () => allerEscale(DEBUTS_ESCALES[k]), 'data-mn': 'escale:' + id, key: id,
        children: minutesSecondes(DEBUTS_ESCALES[k]) + '  ' + destination(id).title,
      })) }),
      h('p', {}),
      h(Puce, { large: true, onClick: () => { etat.reprise = 0; N.fermerFeuille(); moteur().start(); }, children: 'Repartir du début', 'data-mn': 'repartir' }),
    ],
  }));

  /* ── les fiches des astres : les textes du catalogue des systèmes et des familles d'étoiles ── */
  function fiches() {
    const carte = (cle, nom, sous, texte, traits, faire) => h('div', { className: 'as-carte', key: cle, children: [
      h('b', { children: nom }), h('small', { children: sous }), h('p', { children: texte }),
      traits && h('small', { children: traits.join(' · ') }),
      h(Puce, { onClick: faire, children: 'Y aller', 'data-mn': 'astre:' + cle }),
    ] });
    const km = (a) => (a.radiusKm ? Math.round(a.radiusKm).toLocaleString('fr-FR') + ' km de rayon' : '');
    const systeme = (id) => {
      const s = SYSTEMES[id], l = [s.star];
      for (const p of s.planets) l.push(p, ...(p.moons || []));
      return [h('h3', { children: s.name }), h('div', { className: 'as-cartes', children: l.map((a) =>
        carte(a.id, a.name || 'Le Soleil', km(a), a.description, a.features, () => visiter(id, () => moteur().cmd('selectBody', a.id)))) })];
    };
    page('fiches', 'Les fiches des astres', () => h('div', { children: [
      ...systeme('solar'),
      h('h3', { children: 'Les familles d’étoiles' }),
      h('div', { className: 'as-cartes', children: FAMILLES_STELLAIRES.map((f, k) =>
        carte('famille-' + f.id, f.name, f.temperatureK.toLocaleString('fr-FR') + ' K', f.description, f.features, () => visiter('stars', () => moteur().cmd('profile', k)))) }),
      ...systeme('fiction'),
    ] }), 'gauche', true);
  }

  const atelier = () => {
    if (vive && vive.id === 'atelier') return N.fermerFeuille();
    if (sortie()?.id !== 'fabrique' || enVoyage()) aller('fabrique');
    page('atelier', 'Créateur de systèmes', () => {
      const t = sortie().telemetry;
      return h('div', { children: t.fabrique
        ? [h('p', { className: 'note', children: 'Touche une image pour ajouter l’astre, « − » pour le retirer.' }), h(PanneauFabrique, { s: t, A: moteur().cmd })]
        : h('p', { children: 'La Fabrique se prépare…' }) });
    }, 'gauche');
  };
  const carnet = () => page('carnet', 'Carnet de bord', () => h('div', { children: [
    h(AideAsteria, {}),
    h('p', { className: 'note chiffres', children: 'Rendu : ' + sortie().telemetry.fps + ' i/s · définition ×' + sortie().telemetry.dpr.toFixed(2) }),
    h('h3', { children: 'Sources' }),
    h(SourcesAsteria, {}),
  ] }), 'gauche', true);

  function bas() {
    if (!sortie()) return [];
    const s = solaire(), t = sortie().telemetry, l = [];
    if (enVoyage()) l.push(agir('explorer', 'Explorer ici', 'asfusee', explorer), agir('escales', 'Escales', 'asetapes', escales));
    else l.push(agir('voyage', etat.reprise && etat.reprise < DUREE_VOYAGE ? 'Reprendre' : 'Voyage 40 min', 'asfusee', partir));
    l.push(agir('instruments', 'Instruments', 'asreglage', instruments));
    if (s && !enVoyage()) {
      if (s.view === 'body') l.push(agir('systeme', 'Vue système', 'asorbite', () => moteur().cmd('systemView', true)));
      l.push({ id: 'noms', nom: 'Noms', icone: 'asnoms', type: 'bascule', lire: () => !!solaire()?.noms, ecrire: (v) => moteur().cmd('noms', v) });
      if (s.missions !== undefined) l.push({ id: 'missions', nom: 'Sondes', icone: 'assonde', type: 'bascule', lire: () => !!solaire()?.missions, ecrire: (v) => moteur().cmd('missions', v) });
    }
    if (t.fabrique) l.push(agir('hasard', 'Au hasard', 'neon', () => moteur().cmd('hasard', true)));
    return l;
  }

  const reglerOption = (cle, v) => {
    etat.reglages = { ...etat.reglages, [cle]: v };
    ecrireReglages(etat.reglages);
    moteur()[cle === 'eclats' ? 'eclats' : 'exposer'](v);
  };

  /* un cran de zoom, au milieu de la scène : le même geste que la molette */
  const zoom = (f) => {
    const c = document.querySelector('#stage canvas');
    if (c && moteur()) moteur().pince(Math.log(f) / 0.9, { rapport: f, x: c.clientWidth / 2, y: c.clientHeight / 2, molette: true });
  };
  const recentrable = () => !!sortie() && !enVoyage() && (!!solaire() || !!CREDITS_PHOTOS[sortie().id] || !!sortie().telemetry.nebulaGallery);

  N = MENU.creer({
    module: 'asteria', nom: 'Astéria', icone: 'asastre',
    peau: { matiere: 'laiton', accent: '#e6c27a', fond: '#0b1219', trait: '#f4ead2' },
    vue: {
      zoom,
      recentrer: { faire: () => moteur().cmd(solaire() ? 'systemView' : 'reset', true), visible: recentrable },
      photo: () => moteur() && moteur().photo(),
      oeil: (cache) => { etat.contemplation = cache; redessiner(); },
    },
    son: { muet: { lire: () => !sortie()?.sound, ecrire: (v) => { if (sortie() && v === sortie().sound) moteur().sound(); } } },
    temps: {
      pause: { lire: () => sortie()?.playing === false, ecrire: (v) => { if (sortie() && v === sortie().playing) moteur().play(); } },
      suivant: () => pas(1),
      precedent: () => pas(-1),
      avancer: { faire: () => moteur().seek(sortie().time + 30), visible: enVoyage },
      reculer: { faire: () => moteur().seek(sortie().time - 30), visible: enVoyage },
      vitesse: { choix: [1, 2, 4, 8], visible: enVoyage, lire: () => sortie()?.speed || 1, ecrire: (v) => {
        /* le moteur fait tourner 1, 2, 4, 8 */
        const l = [1, 2, 4, 8];
        for (let k = (l.indexOf(v) - l.indexOf(sortie().speed) + 4) % 4; k > 0; k--) moteur().rate();
      } },
      chrono: () => (enVoyage() ? sortie().time : depuis()),
      heure: () => (enVoyage() ? '/ 40:00' : solaire() ? new Date(solaire().dateISO).toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : ''),
    },
    reglages: [
      { id: 'cadre', nom: 'Cadre de laiton', type: 'bascule', visible: () => window.innerHeight >= 500, lire: () => etat.reglages.cadre !== false, ecrire: (v) => { etat.reglages = { ...etat.reglages, cadre: v }; ecrireReglages(etat.reglages); redessiner(); setTimeout(placer, 60); } },
      { id: 'luminosite', nom: 'Luminosité de l’image', type: 'curseur', min: 0.5, max: 1.8, pas: 0.02, lire: () => etat.reglages.luminosite ?? 1, ecrire: (v) => reglerOption('luminosite', v), texte: (x) => Math.round(x * 100) + ' %' },
      { id: 'eclats', nom: 'Éclats lumineux', type: 'choix', choix: [{ id: 0, nom: 'Normaux' }, { id: 1, nom: 'Limités' }], lire: () => (etat.reglages.eclats ? 1 : 0), ecrire: (v) => reglerOption('eclats', v), note: 'Limités : les blancs francs et les sauts de lumière sont adoucis.' },
    ],
    gauche: [
      agir('fiches', 'Fiches', 'fiches', fiches),
      agir('atelier', 'Atelier', 'atelier', atelier),
      agir('carnet', 'Carnet', 'ascarnet', carnet),
    ],
    bas,
    /* la manette : le stick tourne autour de l'astre ; les gâchettes gardent leur zoom commun */
    manette: () => ({
      stickG: { nom: 'Tourner autour', bouger: (x, y, dt) => { if (moteur() && (x || y)) moteur().glisse(x * dt * 420, y * dt * 420); } },
      ...(sortie()?.id === 'lightspeed' ? { RT: { nom: 'Accélérer', tenir: (v) => moteur().cmd('holdAccelerate', v > 0.15) } } : {}),
    }),
    scene: () => (!sortie() ? null : enVoyage() ? 'voyage' : sortie().id),
    aller,
  });

  /* le titre dans l'écran du cadre : il se décale à droite du menu du bas, ou s'efface s'il n'a plus la place */
  function placer() {
    const m = document.querySelector('main.encadre'), r = document.querySelector('.mn .mn-bas');
    let recul = 0, serre = false;
    if (m) {
      const v = (n) => parseFloat(m.style.getPropertyValue(n)) || 0, q = r && !r.hidden && MENU.courant && MENU.courant.ouvert.bas ? r.getBoundingClientRect() : null;
      if (q && q.width && q.top < window.innerHeight - v('--eb') && q.bottom > window.innerHeight - v('--eb') - v('--eh')) recul = q.right + 10;
      serre = window.innerWidth - v('--ed') - Math.max(v('--eg'), recul) < 190;
    }
    const d = document.documentElement;
    d.style.setProperty('--as-recul', Math.round(recul) + 'px');
    d.classList.toggle('as-serre', serre);
  }
  for (const ev of ['ouvrir', 'fermer']) MENU.sur(ev, () => setTimeout(placer, 450));
  window.addEventListener('resize', () => setTimeout(placer, 100));

  /* le temps passé dans le lieu */
  let ici = '', arrivee = Date.now();
  const depuis = () => (Date.now() - arrivee) / 1000;

  /* à chaque état du moteur (8 fois par seconde au plus) : les menus et la feuille ouverte suivent */
  let vu = '';
  window.ASTERIA_APRES = () => {
    const s = sortie(); if (!s) return;
    if (s.id !== ici) { ici = s.id; arrivee = Date.now(); }
    if (vive) vive.maj();
    placer();
    const sig = [s.id, s.travel, s.playing, s.sound, s.speed, solaire()?.view].join();
    if (sig !== vu) { vu = sig; N.rafraichir(); }
  };
  /* toucher la scène pendant la contemplation ramène les boutons */
  window.ASTERIA_REVENIR = () => { etat.contemplation = false; redessiner(); N.montrer && N.montrer(); };

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'SELECT', 'BUTTON'].includes(e.target.tagName) || !moteur()) return;
    if (e.key.toLowerCase() === 'z') N.actionner('oeil');
    else if (e.key === 'ArrowRight') pas(1);
    else if (e.key === 'ArrowLeft') pas(-1);
    else if (e.code === 'Space') { e.preventDefault(); moteur().play(); }
  });
  /* « Images » et « Mouvement » des réglages généraux */
  let qualite, calme;
  function generaux(v) {
    if (!moteur()) return void setTimeout(() => generaux(MENU.general.lire()), 300);
    if (v.qualite !== qualite) { if (qualite !== undefined || v.qualite !== 'auto') moteur().quality(v.qualite === 'eco' ? 'tablet' : v.qualite === 'beau' ? 'high' : 'auto'); qualite = v.qualite; }
    if (v.calme !== calme) { if (calme !== undefined || v.calme) moteur().mouvementReduit(v.calme || matchMedia('(prefers-reduced-motion: reduce)').matches); calme = v.calme; }
  }
  generaux(MENU.general.lire());
  MENU.sur('general', generaux);
  window.ASTERIA_APRES();
})();
