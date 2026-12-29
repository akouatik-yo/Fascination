/* Le Mycélium · les menus communs (../menu). Les réglages et les lieux restent dans index.html (window.MYC_PAGE).
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const P = window.MYC_PAGE, MENU = window.MENU;
  if (!P || !MENU) return;
  const S = P.S;
  MENU.icone('my-reseau', '<path d="M12 21v-7M12 14 6 9M12 14l6-5M6 9V4M6 9 3 8M18 9V4M18 9l3-1M12 14V7"/>');
  MENU.icone('my-semer', '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2"/>');
  MENU.icone('my-nourrir', '<path d="M12 3.5c3.2 4.2 6 7.3 6 10.7a6 6 0 0 1-12 0c0-3.4 2.8-6.5 6-10.7z"/>');
  MENU.icone('my-tracer', '<path d="M4 20c3-9 9-3 12-10l3-6"/>');
  MENU.icone('my-gratter', '<path d="M4 16 14 6l5 5-9 9H8zM9 11l5 5M12 20h8"/>');
  MENU.icone('my-onde', '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>');
  MENU.icone('my-arroser', '<path d="M6 13a4 4 0 0 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6zM8 17l-1 3M13 17l-1 3M18 17l-1 3"/>');
  MENU.icone('my-coupe', '<ellipse cx="12" cy="12" rx="9" ry="7"/><ellipse cx="12" cy="12" rx="4" ry="3"/>');
  MENU.icone('my-ombrer', '<path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z"/>');

  const L = () => P.LIEUX[S.lieu] || {}, myc = () => L().type === 'myc';
  // les choix que porte le lieu lui-même (la souche : outil et coupe)
  const choixLieu = (nom) => P.ui.cur.find((c) => c.type === 'choice' && c.label === nom);
  const duLieu = (id, nom, icone) => ({ id, nom, icone, type: 'choix', visible: () => !!choixLieu(nom),
    choix: () => ((choixLieu(nom) || {}).options || []).map((o) => ({ id: o.id, nom: o.label })),
    lire: () => (choixLieu(nom) || {}).value, ecrire: (v) => { const c = choixLieu(nom); if (c) { c.set(v); P.rendreUi(); } } });

  const bas = () => (L().outils || []).map((o) => ({ id: o, nom: P.OUTILS[o], icone: 'my-' + o, type: 'outil', lire: () => S.outil === o, ecrire: () => P.outil(o) })).concat([
    duLieu('outil-souche', 'Outil', 'my-tracer'), duLieu('coupe', 'Coupe', 'my-coupe'),
    { id: 'espece', nom: 'Espèce', icone: 'my-reseau', type: 'choix', visible: () => !!L().especes, lire: () => String(S.esp), ecrire: (v) => { S.esp = +v; },
      choix: P.ESPECES.map((e, i) => ({ id: String(i), nom: e[0] + ' (' + e[1] + ')' })) },
    { id: 'spectacle', nom: () => (P.rev && P.rev.spectacle ? 'Arrêter' : 'Spectacle'), icone: 'etoile', type: 'bascule', visible: () => !!L().decor, lire: () => !!(P.rev && P.rev.spectacle), ecrire: () => P.spectacle() },
    { id: 'recommencer', nom: 'Renaissance', icone: 'recommencer', type: 'action', visible: myc, marque: () => (S.fin ? '!' : ''), faire: () => P.renaissance() }
  ]);

  function notice(h) { for (const x of document.getElementById('notes').children) h.appendChild(x.cloneNode(true)); }

  let depuis = performance.now();
  let reglee = S.qual;
  const suivreQualite = (v) => { const q = v.qualite === 'eco' ? 'basse' : v.qualite === 'beau' ? 'haute' : 'auto'; if (q !== reglee) { reglee = q; P.qualite(q); } };

  const N = window.MYC_MENU = MENU.creer({
    module: 'mycelium', nom: 'Le Mycélium', icone: 'my-reseau',
    peau: { matiere: 'verre', accent: '#bee33a', fond: '#08100a', trait: '#eef3e6' },
    vue: {
      photo: () => P.photographier(),
      oeil: (cache) => { for (const id of ['pill', 'hint', 'diag']) document.getElementById(id).hidden = cache; }
    },
    son: { muet: { lire: () => !S.son, ecrire: (v) => P.sonner(!v) } },
    temps: {
      vitesse: { choix: [0.5, 1, 4, 16], lire: () => S.vit, ecrire: (v) => P.vitesse(v), visible: myc },
      chrono: () => (myc() && P.m ? P.m.etat().t : (performance.now() - depuis) / 1000)
    },
    reglages: [
      { id: 'ambiance', nom: 'Ambiance', icone: 'soleil', type: 'choix', visible: myc, lire: () => S.amb, ecrire: (v) => P.ambiance(v),
        choix: [{ id: 'foret', nom: 'Forêt' }, { id: 'naturel', nom: 'Naturel' }, { id: 'reverie', nom: 'Rêverie' }] },
      { id: 'duree', nom: 'Colonisation complète en', icone: 'calculer', type: 'choix', visible: myc, lire: () => String(S.duree), ecrire: (v) => P.duree(+v),
        choix: [{ id: '180', nom: '3 min' }, { id: '600', nom: '10 min' }, { id: '1800', nom: '30 min' }] },
      { id: 'vitre', nom: 'Vitre d’écran (reflet, poussière)', icone: 'horizon', type: 'bascule', lire: () => S.vitre, ecrire: () => P.vitre() }
    ],
    gauche: [
      { id: 'lieu', nom: 'Ce lieu', icone: 'carnet', type: 'feuille', titre: () => L().nom, contenu: (h) => { h.appendChild(P.boiteUi); } },
      { id: 'notice', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Le Mycélium', contenu: notice },
      { id: 'expert', nom: 'Expert', icone: 'calculer', type: 'feuille', titre: 'Expert', elements: [
        { id: 'qualite', nom: 'Qualité graphique', icone: 'calculer', type: 'choix', lire: () => S.qual, ecrire: (v) => P.qualite(v),
          choix: [{ id: 'auto', nom: 'Auto' }, { id: 'haute', nom: 'Haute' }, { id: 'moyenne', nom: 'Moyenne' }, { id: 'basse', nom: 'Basse' }] },
        { id: 'diagnostic', nom: 'Diagnostic (cadence, erreurs)', icone: 'aide', type: 'bascule', lire: () => S.diag, ecrire: () => P.diagnostic() }
      ] }
    ],
    bas,
    scene: () => S.lieu, aller: (id) => { N.fermerFeuille(); if (id !== S.lieu) { P.ouvrir(id); depuis = performance.now(); } }
  });
  suivreQualite(MENU.general.lire()); MENU.sur('general', suivreQualite);
})();
