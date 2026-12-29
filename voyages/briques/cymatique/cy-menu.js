/* La Note qu'on peut ramasser · les menus communs (../menu). La molette et la lecture de la note restent à l'écran : c'est
   l'instrument lui-même. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const CY = window.CY, MENU = window.MENU;
  if (!CY || !CY.app || !MENU) return;
  const app = CY.app, noyau = CY.noyau, racine = document.getElementById('cy-app');
  MENU.icone('note', '<path d="M10 17V5l8-1.5v11"/><circle cx="7.500" cy="17" r="2.500"/><circle cx="15.500" cy="14.500" r="2.500"/>');
  MENU.icone('balayer', '<path d="M19 4l-8 8M8.5 11.5l4 4-3 4.500c-2.500-.5-4.500-2.500-5.500-5z"/>');
  MENU.icone('verser', '<path d="M5 8l9-4 3 7-9 4zM17 11c2 1 2 3 1 4M17 19v1M14 18v1"/>');
  MENU.icone('frapper', '<path d="M5 19l8-8M12 6l6 6 2-2-6-6zM4 8l3 1M7 4l1 3"/>');
  MENU.icone('micro', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11c0 4 2.500 6 6 6s6-2 6-6M12 17v4M9 21h6"/>');
  MENU.icone('nature', '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-15 14zM5 19c3-5 6-7 10-9"/>');
  MENU.icone('suites', '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="17" r="2"/>');

  const DESSINS = { plaque: 'atelier', cuve: 'recentrer', verre: 'surprise', flammes: 'spectacle', concert: 'son' };
  const GESTES = { balayer: 'balayer', verser: 'verser', frapper: 'frapper', loupe: 'zoomplus', onde: 'coude', vue: 'angles', auto: 'guider', ensemble: 'recentrer' };
  const voyage = () => !!(app.console && app.console.voyage);
  let N = null;
  const rafraichir = () => { if (N) N.rafraichir(); };

  /* les commandes à portée de l'instrument, telles qu'il les déclare */
  function reglagesDirects() {
    const inst = app.instance;
    try { return inst ? inst.reglages().filter((r) => r.acces === 'direct').slice(0, 4) : []; } catch (e) { console.error(e); return []; }
  }
  const relire = (cle) => { const r = reglagesDirects().find((x) => x.cle === cle); return r ? r.valeur : undefined; };
  const poser = (cle, v) => { app.instance.regler(cle, v); noyau.geste(); if (app.reglagesOuverts) app.tiroir(true); app.molette.resonances(); rafraichir(); };
  function elements(r) {
    const base = { id: 'cy-' + r.cle, nom: r.nom, icone: GESTES[r.cle] || 'outils' };
    const opts = () => (r.options || []).map((o) => (typeof o === 'string' ? { id: o, nom: o } : o));
    /* le geste de la plaque : un bouton par geste, un seul actif */
    if (r.cle === 'outil') return opts().map((o) => ({ id: 'cy-' + o.id, nom: o.nom, icone: GESTES[o.id] || 'outils', type: 'outil', lire: () => relire('outil') === o.id, ecrire: () => poser('outil', o.id) }));
    if (r.type === 'action') return [Object.assign(base, { type: 'action', faire: () => poser(r.cle, true) })];
    if (r.type === 'bascule') return [Object.assign(base, { type: 'bascule', lire: () => !!relire(r.cle), ecrire: () => poser(r.cle, !relire(r.cle)) })];
    if (r.type === 'choix') return [Object.assign(base, { type: 'choix', choix: opts, lire: () => relire(r.cle), ecrire: (v) => poser(r.cle, v) })];
    return [Object.assign(base, { type: 'curseur', min: r.min, max: r.max, pas: r.pas || 'any', lire: () => relire(r.cle), ecrire: (v) => poser(r.cle, v) })];
  }

  function aller(id) {
    if (voyage()) app.console.arreter();
    if (app.console && app.console.ouvert) app.console.fermer();
    if (app.carnet && app.carnet.ouvert) app.carnet.fermer();
    if (N) N.fermerFeuille();
    /* le premier instrument se prépare encore : on attend qu'il soit là */
    const faire = () => { if (!app.courant) return setTimeout(faire, 150); app.choisir(id); setTimeout(rafraichir, 0); };
    faire();
  }
  const instruments = { id: 'lieux', nom: 'Instruments', icone: 'lieux', type: 'choix',
    choix: app.instruments.map((i) => ({ id: i.id, nom: i.nom, icone: DESSINS[i.id] })), lire: () => app.courant, ecrire: aller };

  async function ramasser() {
    const r = app.carnet && await app.carnet.ramasser();
    if (r && r.id) MENU.reussir(r.banc || app.courant);
    return r;
  }
  function bas() {
    if (voyage()) return [{ id: 'arreter', nom: 'Arrêter', icone: 'fermer', type: 'action', faire: () => { app.console.arreter(); rafraichir(); } }, instruments];
    const l = [instruments];
    for (const r of reglagesDirects()) l.push(...elements(r));
    if (app.carnet && app.instance && !app.instance.bouchon) l.push({ id: 'ramasser', nom: 'Ramasser', icone: 'prise', type: 'action', faire: ramasser });
    return l;
  }

  /* les réglages de l'instrument : la feuille reçoit le panneau que la coquille tient à jour */
  CY.surTiroir = (oui, noeud, info) => {
    if (!N) return;
    if (!oui) { if (noeud.isConnected) N.fermerFeuille(); return; }
    if (noeud.isConnected) return;
    N.fermerFeuille();
    N.feuille({ id: 'instrument', titre: info.titre, cote: 'gauche', contenu: (h) => { h.appendChild(noeud); }, fermer: () => { app.fermeReglages(); noeud.remove(); } });
  };
  const ecoute = app.ecoute, E = (id, nom, icone, faire) => ({ id, nom, icone, type: 'action', faire });
  const gauche = () => [
    app.carnet && E('carnet', 'Carnet', 'carnet', () => { N.fermerFeuille(); if (app.carnet.ouvert) app.carnet.fermer(); else { if (app.console) app.console.fermer(); app.carnet.ouvrir(); } }),
    E('instrument', 'Instrument', 'outils', () => { if (app.reglagesOuverts) N.fermerFeuille(); else app.tiroir(true); }),
    app.console && E('spectacle', 'Spectacle', 'spectacle', () => { N.fermerFeuille(); app.console.spectacle(1); rafraichir(); }),
    app.console && E('console', 'Console', 'suites', () => { N.fermerFeuille(); if (app.console.ouvert) app.console.fermer(); else { if (app.carnet) app.carnet.fermer(); app.console.ouvrir(); } }),
    ecoute && { id: 'ecouter', nom: 'Écouter', icone: 'micro', type: 'groupe', elements: [
      E('micro', 'Le micro', 'micro', () => ecoute.micro()), E('musique', 'Une musique de l’appareil', 'son', () => ecoute.choisir())]
      .concat(Object.keys(ecoute.NATURE || {}).map((id) => E('nature-' + id, ecoute.NATURE[id], 'nature', () => ecoute.nature(id)))) }
  ].filter(Boolean);

  const AIDE = '<p>Fais glisser la molette pour changer de note. Les points de laiton marquent les résonances de l’instrument : la molette s’y arrête toute seule.</p>'
    + '<p>Chaque instrument a ses limites. Quand la note en sort, il l’entend une ou plusieurs octaves plus haut ou plus bas, et c’est écrit sous la fréquence.</p>';
  const coffre = app.carnet && app.carnet.coffre;

  N = MENU.creer({
    module: 'cymatique', nom: 'La Note qu’on peut ramasser', icone: 'note',
    peau: { matiere: 'laiton', accent: '#e9b96a', fond: '#171115', trait: '#f2e6cf' },
    vue: {
      photo: () => app.instance && app.instance.photo(2400),
      oeil: (cache) => racine.classList.toggle('cy-cache', cache)
    },
    son: {
      muet: { lire: () => CY.son.muet, ecrire: (v) => { CY.son.regler({ muet: v }); if (!v) noyau.geste(); } },
      volume: { lire: () => app.volume() / 100, ecrire: (v) => app.volume(Math.round(v * 100)) }
    },
    temps: { pause: { visible: () => !voyage(), lire: () => !noyau.molette.active, ecrire: (v) => { noyau.regler({ active: !v }); noyau.geste(); app.taperNote(); } } },
    sauver: coffre ? {
      liste: async () => (await coffre.liste()).filter((c) => c.id !== 'auto').map((c) => ({ id: c.id, nom: c.nom, date: c.modifie, vignette: c.vignette })),
      enregistrer: ramasser,
      ouvrir: async (id) => { const c = await coffre.lire(id); if (c && c.donnees) { if (voyage()) app.console.arreter(); await app.carnet.rouvrir(c.donnees); rafraichir(); } },
      supprimer: (id) => coffre.supprimer(id)
    } : undefined,
    reglages: [
      { id: 'aide', nom: 'Comment jouer', icone: 'aide', type: 'feuille', titre: 'Comment jouer', contenu: (h) => { const d = document.createElement('div'); d.innerHTML = AIDE; h.appendChild(d); } },
      { id: 'oublier', nom: 'Réglages d’origine', icone: 'recommencer', type: 'action', faire: () => app.oublier() }
    ],
    manette: () => ({ stickD: { nom: 'La note', bouger: (x, y, dt) => { if (Math.abs(x) > 0.05) app.molette.aller(noyau.note.freq * Math.pow(2, x * dt)); } } }),
    gauche, bas,
    scene: () => app.courant, aller
  });
  CY.surChange = () => setTimeout(rafraichir, 0);
})();
