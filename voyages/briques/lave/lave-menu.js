/* La lampe à lave · les menus communs (../menu). Les réglages et le moteur restent dans lave-page.js (window.LAVE_PAGE).
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const P = window.LAVE_PAGE, MENU = window.MENU;
  if (!P || !MENU) return;
  const { m, r, regler } = P;
  r.allumee = true;   // jamais gardé d'une visite à l'autre : la lampe arrive allumée
  MENU.icone('lv-remuer', '<path d="M4 8c3-3 5 3 8 0s5 3 8 0M4 16c3-3 5 3 8 0s5 3 8 0"/>');
  MENU.icone('lv-chaud', '<path d="M12 21c-3.6 0-6-2.4-6-5.6C6 11 11 9 10.5 3c4 2.5 7.5 7 7.5 12 0 3.6-2.4 6-6 6z"/>');
  MENU.icone('lv-froid', '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>');
  MENU.icone('lv-lire', '<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>');
  MENU.icone('lv-teinte', '<path d="M12 3.5c3.2 4.2 6 7.3 6 10.7a6 6 0 0 1-12 0c0-3.4 2.8-6.5 6-10.7z"/>');
  MENU.icone('lv-lampe', '<path d="M10 2.5h4l1.6 5.5-1 8.5h-5.2l-1-8.5z"/><path d="M9.4 16.5 7.5 21.5h9l-1.9-5"/>');

  const lampe = () => r.scene === 'lampe', lisse = () => r.scene !== 'psyche';
  const outils = () => (window.LAVE.SCENES[r.scene] || {}).outils || ['remuer', 'chauffer', 'refroidir', 'observer'];
  const outil = (id, nom, icone, v) => ({ id, nom, icone, type: 'outil', visible: () => outils().length > 1 && outils().includes(v),
    lire: () => r.outil === v, ecrire: () => regler({ outil: v }) });
  const bas = () => [
    outil('remuer', 'Remuer', 'lv-remuer', 'remuer'), outil('chauffer', 'Chauffer', 'lv-chaud', 'chauffer'),
    outil('refroidir', 'Refroidir', 'lv-froid', 'refroidir'), outil('lire', 'Lire', 'lv-lire', 'observer'),
    { id: 'couleurs', nom: 'Couleurs', icone: 'lv-teinte', type: 'choix', visible: lisse, lire: () => r.palette, ecrire: (v) => regler({ palette: v }),
      choix: () => Object.entries(window.LAVE.PALETTES).map(([id, p]) => ({ id, nom: p.nom })) },
    { id: 'allumee', nom: 'Allumée', icone: 'soleil', type: 'bascule', visible: lisse, lire: () => r.allumee, ecrire: () => { r.allumee = !r.allumee; m.regler({ allumee: r.allumee }); } },
    { id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => m.recommencer() }
  ];

  function comprendre(h) {
    const src = document.getElementById('notes'), d = document.createElement('div');
    for (const x of src.children) if (!x.dataset.pour || x.dataset.pour === r.scene) d.appendChild(x.cloneNode(true));
    h.appendChild(d);
  }

  let secondes = 0, ici = r.scene;
  setInterval(() => { if (document.hidden) return; if (r.scene !== ici) { ici = r.scene; secondes = 0; } else if (!P.enPause()) secondes++; }, 1000);

  const titre = document.querySelector('.titre'), bulle = document.getElementById('bulle');
  const N = P.menu = MENU.creer({
    module: 'lave', nom: 'La lampe à lave', icone: 'lv-lampe',
    peau: { matiere: 'verre', accent: '#ffb36a', fond: '#1a1216', trait: '#f2e9dc' },
    vue: {
      zoom: { faire: (f) => regler({ cadrage: f > 1 ? 'gros' : 'entiere' }), visible: lampe },
      photo: () => m.photo(),
      oeil: (cache) => { titre.hidden = bulle.hidden = cache; }
    },
    son: { muet: { lire: () => !P.sonActif(), ecrire: (v) => P.majSon(!v) } },
    temps: {
      pause: { lire: () => P.enPause(), ecrire: (v) => P.pause(v) },
      vitesse: { choix: [0.25, 0.5, 0.75, 1, 1.5, 2, 3], lire: () => r.vitesse, ecrire: (v) => regler({ vitesse: v }) },
      chrono: () => secondes
    },
    reglages: [
      { id: 'puissance', nom: () => (lampe() ? 'Ampoule' : r.scene === 'boule' ? 'Cœur' : 'Chauffe'), icone: 'lv-chaud', type: 'curseur', min: 0.4, max: 1.6, pas: 0.01, visible: lisse,
        lire: () => r.puissance, ecrire: (v) => regler({ puissance: v }), texte: (v) => (lampe() ? Math.round(35 * v) + ' W' : Math.round(100 * v) + ' %') },
      { id: 'chaleur', nom: 'Voir la chaleur', icone: 'lv-lire', type: 'bascule', visible: lampe, lire: () => r.vue === 'chaleur', ecrire: () => regler({ vue: r.vue === 'chaleur' ? 'cire' : 'chaleur' }) },
      { id: 'particules', nom: 'Particules', icone: 'calculer', type: 'choix', visible: lampe, choix: [{ id: 'fin', nom: '8 000' }, { id: 'leger', nom: '2 500' }], lire: () => r.definition, ecrire: (v) => regler({ definition: v }) },
      { id: 'decor', nom: 'Décor', icone: 'horizon', type: 'bascule', visible: lampe, lire: () => r.decor, ecrire: () => regler({ decor: !r.decor }) }
    ],
    gauche: [{ id: 'comprendre', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Notice', contenu: comprendre }],
    bas,
    scene: () => r.scene, aller: (id) => { N.fermerFeuille(); regler({ scene: id }); }
  });
  P.quandChange = () => N.rafraichir();
})();
