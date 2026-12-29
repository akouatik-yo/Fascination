/* Le sable · les menus communs (../menu). Les réglages et le moteur restent dans sable-page.js (window.SABLE_PAGE).
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const P = window.SABLE_PAGE, MENU = window.MENU;
  if (!P || !MENU) return;
  const { m, r, regler, dire, AIDE, SCENES } = P;
  MENU.icone('sa-pousser', '<path d="M3.5 9.5h12"/><path d="M9.5 9.5V4.5"/><path d="M6 16.5l3.5-3 3.5 3"/><path d="M9.5 13.5v7"/><path d="M17 7l3 2.5-3 2.5"/>');
  MENU.icone('sa-arroser', '<path d="M6.5 12.5a3.5 3.5 0 0 1 .6-6.95A5 5 0 0 1 16.6 6a3.25 3.25 0 0 1 .4 6.5z"/><path d="M8 15.5l-1 3M12 15.5l-1 3M16 15.5l-1 3M10 20l-.5 1.5M14 20l-.5 1.5"/>');
  MENU.icone('sa-sculpter', '<path d="M9.5 13.5V5a1.5 1.5 0 0 1 3 0v6"/><path d="M12.5 10.5v-1a1.5 1.5 0 0 1 3 0v2M15.5 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4 15.2a1.5 1.5 0 0 1 2.4-1.8l3.1 2.6"/>');
  MENU.icone('sa-digue', '<path d="M2.5 19.5h19"/><path d="M4 19.5c2-6 4.5-9 8-9s6 3 8 9"/><path d="M8.5 13.5l1 1.5M12 11.5v2M15.5 13.5l-1 1.5"/>');
  MENU.icone('sa-mouiller', '<path d="M12 3.5c3.2 4.2 5.5 7.3 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2.9 2.3-6 5.5-10.2z"/><path d="M9.3 14.5a2.8 2.8 0 0 0 2.4 2.6"/>');
  MENU.icone('sa-souffler', '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 13h15a3 3 0 1 1-3 3"/><path d="M3 17h7"/>');
  MENU.icone('sa-filet', '<path d="M12 2.5v6M12 11v2.5M12 16v1"/><path d="M5 21.5c2.2-3 4.4-4 7-4s4.8 1 7 4"/>');
  MENU.icone('sa-breche', '<path d="M3 8.5h8l-2 4h4l-2 4"/><path d="M15 8.5h6"/><path d="M11 16.5v4M9 18.5v2.5M13 19v2"/>');
  MENU.icone('sa-micro', '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"/>');
  MENU.icone('sa-avalanche', '<path d="M3 20.5h18"/><path d="M4 20c2.5-7 5-11 8-11 1.6 0 2.6 1.2 3.4 3"/><path d="M15 11.5l2 3.5 2.5-1 1 3.5"/>');

  const dunes = () => r.scene === 'dunes';
  const NOMS = { pousser: 'Pousser', arroser: 'Arroser', sculpter: 'Sculpter', digue: 'Digue', mouiller: 'Mouiller', souffler: 'Souffler', filet: 'Filet' };
  const bas = () => {
    const l = SCENES[r.scene].outils.map((id) => ({ id, nom: NOMS[id], icone: 'sa-' + id, type: 'outil', lire: () => r.outil === id, ecrire: () => { regler({ outil: id }); dire(AIDE[id], 2600); } }));
    if (r.outil === 'souffler') l.push({ id: 'micro', nom: 'Au micro', icone: 'sa-micro', type: 'bascule', lire: () => P.microActif(), ecrire: () => P.micro() });
    l.push({ id: 'avalanche', nom: dunes() ? 'Avalanche' : 'Basculer', icone: 'sa-avalanche', type: 'action', faire: () => P.avalanche() });
    l.push({ id: 'nouveau', nom: 'Nouveau', icone: 'recommencer', type: 'action', faire: () => { m.regler({ nouveau: true }); dire('Un nouveau paysage se forme…', 2200); } });
    return l;
  };
  const choix = (id, nom, icone, cle, liste, plus) => Object.assign({ id, nom, icone, type: 'choix', choix: liste.map(([v, n]) => ({ id: v, nom: n })), lire: () => r[cle], ecrire: (v) => regler({ [cle]: v }) }, plus);
  const curseur = (id, nom, icone, cle) => ({ id, nom, icone, type: 'curseur', min: 0, max: 2, pas: 0.05, texte: (v) => Math.round(v * 100) + ' %', lire: () => r[cle], ecrire: (v) => regler({ [cle]: v }) });

  function notice(h) {
    const d = document.createElement('div');
    const ajout = (t) => { if (!t) return; const p = document.createElement('p'); p.className = 'note'; p.textContent = t; d.appendChild(p); };
    ajout(SCENES[r.scene].note);
    const C = m.ciel && m.ciel(); ajout(C ? P.ciel(C) : '');
    for (const x of document.getElementById('notes').children) if (x.textContent.trim()) d.appendChild(x.cloneNode(true));
    h.appendChild(d);
  }

  let secondes = 0, ici = r.scene;
  setInterval(() => { if (document.hidden) return; if (r.scene !== ici) { ici = r.scene; secondes = 0; } else if (!r.pause) secondes++; }, 1000);

  const titre = document.querySelector('.titre'), bulle = document.getElementById('bulle');
  const N = P.menu = MENU.creer({
    module: 'sable', nom: 'Le sable', icone: 'sa-filet',
    peau: { matiere: 'verre', accent: '#f0b66e', fond: '#221612', trait: '#f6ecdf' },
    vue: { photo: () => m.photo(), oeil: (cache) => { titre.hidden = bulle.hidden = cache; } },
    son: { muet: { lire: () => !P.sonActif(), ecrire: (v) => P.majSon(!v) } },
    temps: { pause: { lire: () => !!r.pause, ecrire: (v) => regler({ pause: v }) }, chrono: () => secondes },
    reglages: [
      choix('vent', 'Vent', 'sa-souffler', 'vent', [[0, 'calme'], [1, 'brise'], [2, 'vent']]),
      choix('debit', 'Filet', 'sa-filet', 'debit', [[0, 'arrêt'], [0.6, 'fin'], [1, 'moyen'], [1.6, 'large']]),
      choix('pluie', 'Pluie', 'sa-arroser', 'pluie', [['arret', 'non'], ['lente', 'lente'], ['moyenne', 'moy.'], ['averse', 'averse'], ['auto', 'auto']], { visible: () => !dunes() }),
      choix('lumiere', 'Lumière', 'soleil', 'lumiere', [['reelle', 'à l’heure'], ['couchant', 'couchant'], ['rasante', 'rasante'], ['lune', 'lune']], { visible: dunes }),
      choix('lunea', 'La Lune et les planètes', 'soleil', 'lunea', [['reelle', 'réelle'], ['origine', 'd’origine']], { visible: () => !dunes() }),
      { id: 'auto', nom: 'Le filet se promène seul', icone: 'sa-filet', type: 'bascule', lire: () => !!r.auto, ecrire: () => regler({ auto: !r.auto }) },
      curseur('halo', 'Halo', 'soleil', 'halo'), curseur('poussiere', 'Poussière', 'sa-souffler', 'poussiere'), curseur('profondeur', 'Flou du lointain', 'horizon', 'profondeur'),
      { id: 'eclats', nom: 'Éclats du quartz', icone: 'surprise', type: 'bascule', lire: () => r.eclats > 0, ecrire: () => regler({ eclats: r.eclats > 0 ? 0 : 1 }) }
    ],
    gauche: [{ id: 'notice', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Notice', contenu: notice }],
    bas,
    scene: () => r.scene, aller: (id) => { N.fermerFeuille(); P.aller(id); }
  });
  addEventListener('pointerdown', (e) => { if (MENU.dansMenu && MENU.dansMenu(e.target)) P.eveiller(); }, { passive: true });
  P.quandChange = () => N.rafraichir();
})();
