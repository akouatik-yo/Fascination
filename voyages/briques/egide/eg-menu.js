/* Égide · les menus communs (../menu). Les salles et le dessin restent dans index.html (window.EG_PAGE).
   Les salles d'archive (cadre interne) gardent leurs commandes. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const P = window.EG_PAGE, MENU = window.MENU;
  if (!P || !MENU) return;
  MENU.icone('eg-foudre', '<path d="M14 2 5 13h6l-2 9 10-12h-6z"/>');
  MENU.icone('eg-feu', '<path d="M12 21c-3.6 0-6-2.4-6-5.6C6 11 11 9 10.5 3c4 2.5 7.5 7 7.5 12 0 3.6-2.4 6-6 6z"/>');
  MENU.icone('eg-ricochet', '<path d="m3 17 6-8 4 7 8-11"/><path d="M15 5h6v6"/>');
  MENU.icone('eg-gaz', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/>');
  MENU.icone('eg-champ', '<path d="M4 12c0-9 16-9 16 0s-16 9-16 0z"/><path d="M8 12c0-4 8-4 8 0s-8 4-8 0z"/>');
  MENU.icone('eg-cheveux', '<path d="M12 12 4 5M12 12l8-6M12 12l-8 6M12 12l7 8M12 12V3M12 12v9"/>');
  MENU.icone('eg-monte', '<path d="M7 21 11 4M17 21 13 4M9 15l6-2-5-3 4-2"/>');
  MENU.icone('eg-ralenti', '<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9"/>');

  const AUPLAN = MENU.plans && MENU.plans.egide ? MENU.plans.egide.scenes.map((s) => s.id)
    : ['fun', 'ball', 'lab', 'iris', 'a3-2', 'a6-3', 'a6-4', 'a6-5', 'a6-0', 'a1-0', 'a0-0', 'a3-0', 'a6-1', 'a6-2', 'a3-1'];
  const m = () => P.mode;
  let coulisses = false;

  // une action du canevas : agit, puis relit la note et les menus
  const acte = (id, nom, icone, mode, faire, plus) => Object.assign({ id, nom, icone, type: 'action', visible: () => m() === mode, faire: () => { faire(); P.controls(); } }, plus);
  const outil = (id, nom, icone, mode, lire, faire) => ({ id, nom, icone, type: 'outil', visible: () => m() === mode, lire, ecrire: () => { faire(); P.controls(); } });
  const bascule = (id, nom, icone, visible, lire, ecrire) => ({ id, nom, icone, type: 'bascule', visible, lire, ecrire: () => { ecrire(); P.controls(); } });
  const bas = () => (P.cadre ? [] : [
    ...[['frappe', 'Frappe', 'eg-foudre'], ['fournaise', 'Fournaise', 'eg-feu'], ['ricochet', 'Ricochet', 'eg-ricochet']].map(([id, nom, ic], i) => outil(id, nom, ic, 'fun', () => P.style === i, () => { P.style = i; })),
    acte('surcharge', 'Surcharge', 'etoile', 'fun', () => P.overload()),
    acte('recommencer', 'Recommencer', 'recommencer', 'fun', () => P.reset()),
    ...[['etincelle', 'Étincelle', 'eg-foudre'], ['champ', 'Champ', 'eg-champ'], ['chevelure', 'Chevelure', 'eg-cheveux'], ['ascendant', 'Arc qui monte', 'eg-monte']].map(([id, nom, ic], i) => outil(id, nom, ic, 'lab', () => P.lab === i, () => { P.lab = i; })),
    { id: 'gaz', nom: 'Gaz', icone: 'eg-gaz', type: 'choix', visible: () => ['ball', 'iris', 'lab'].includes(m()), lire: () => String(P.gas), ecrire: (v) => { P.gas = +v; P.controls(); },
      choix: P.gases.map((g, i) => ({ id: String(i), nom: g[0] })) },
    acte('eruption', 'Éruption', 'etoile', 'ball', () => { P.impulsion(); P.boom(0.6); }),
    { id: 'petales', nom: 'Pétales', icone: 'eg-cheveux', type: 'choix', visible: () => m() === 'iris', lire: () => String(P.shape), ecrire: (v) => { P.shape = +v; },
      choix: [6, 9, 12, 16].map((n, i) => ({ id: String(i), nom: n + ' pétales' })) },
    acte('impulsion', 'Impulsion', 'etoile', 'iris', () => P.impulsion()),
    { id: 'energie', nom: 'Énergie', icone: 'soleil', type: 'curseur', min: 10, max: 100, pas: 1, visible: () => m() === 'lab', lire: () => Math.round(P.energy * 100), ecrire: (v) => { P.energy = v / 100; }, texte: (v) => Math.round(v) + ' %' },
    bascule('ralenti', 'Ralenti', 'eg-ralenti', () => m() === 'lab', () => P.slow, () => { P.slow = !P.slow; }),
    bascule('oscillo', 'Oscillo', 'calculer', () => m() === 'lab' && innerHeight <= innerWidth * 1.27, () => P.scope, () => { P.scope = !P.scope; }),
    bascule('demo', 'Démonstration', 'lecture', () => m() === 'fun' || m() === 'ball', () => P.auto, () => { P.auto = !P.auto; })
  ]);

  // les coulisses : tout ce qui n'est pas au plan (variantes et premiers jalons)
  function salles(h) {
    const g = document.createElement('div'); g.className = 'eg-grid';
    for (const groupe of P.groups) for (const [id, nom, texte] of groupe.slice(2)) {
      if (AUPLAN.includes(id)) continue;
      const b = document.createElement('button'), i = new Image(), t = document.createElement('strong'), d = document.createElement('span');
      b.type = 'button'; b.setAttribute('data-mn', 'salle:' + id); i.alt = ''; i.src = P.vignette(id); t.textContent = nom; d.textContent = texte;
      b.append(i, t, d); b.onclick = () => { N.fermerFeuille(); P.enter(id); N.rafraichir(); }; g.append(b);
    }
    h.appendChild(g);
  }
  const ouvrirCoulisses = () => { N.feuille({ id: 'coulisses', titre: 'Les coulisses', large: true, contenu: salles, fermer: () => { coulisses = false; } }); coulisses = true; };

  function notice(h) {
    for (const x of document.getElementById('notes').children) h.appendChild(x.cloneNode(true));
    for (const [nom, texte] of P.groups) { const p = document.createElement('p'), b = document.createElement('strong'); b.textContent = nom + '. '; p.append(b, texte); h.appendChild(p); }
  }

  const N = window.EG_MENU = MENU.creer({
    module: 'egide', nom: 'Égide', icone: 'eg-foudre',
    peau: { matiere: 'verre', accent: '#95dcff', fond: '#080c1f', trait: '#f6f5ff' },
    vue: { oeil: (cache) => { document.getElementById('note').hidden = cache; } },
    son: { muet: { lire: () => (P.cadre ? P.muetCadre : !P.sound), ecrire: (v) => { if (P.cadre) P.muetCadre = v; else P.sound = !v; } } },
    temps: {
      pause: { lire: () => P.paused, ecrire: (v) => { P.paused = v; }, visible: () => !P.cadre },
      chrono: () => (P.cadre ? (performance.now() - P.depuis) / 1000 : P.t)
    },
    reglages: [
      { id: 'eclat', nom: 'Éclat des éclairs', icone: 'soleil', type: 'choix', visible: () => !P.cadre, lire: () => String(P.intensity), ecrire: (v) => { P.intensity = +v; },
        choix: [{ id: '0.3', nom: '30 %' }, { id: '0.6', nom: '60 %' }, { id: '1', nom: '100 %' }] }
    ],
    gauche: [{ id: 'notice', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Égide', contenu: notice }],
    bas,
    scene: () => (coulisses || !AUPLAN.includes(P.mode) ? 'coulisses' : P.mode),
    aller: (id) => { N.fermerFeuille(); if (id === 'coulisses') ouvrirCoulisses(); else P.enter(id); N.rafraichir(); }
  });
  P.controls();
})();
