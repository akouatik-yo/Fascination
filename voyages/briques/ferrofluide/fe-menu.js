/* Le Hérisson liquide · les menus communs (../menu). Les réglages et le moteur restent dans index.html (constantes globales de son script).
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU) return;
  MENU.icone('fe-goutte', '<path d="M3 19c4 0 5-2 6.5-7L12 4l2.5 8c1.5 5 2.5 7 6.5 7z"/>');
  MENU.icone('fe-aimant', '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>');
  MENU.icone('fe-tourner', '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5V8h-4.5"/><circle cx="12" cy="12" r="2"/>');
  MENU.icone('fe-ballet', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>');
  MENU.icone('fe-inverse', '<path d="M5 12h14M12 5v14"/><path d="M5 20h14"/>');
  MENU.icone('fe-champ', '<path d="M4 12c0-9 16-9 16 0s-16 9-16 0z"/><path d="M8 12c0-4 8-4 8 0s-8 4-8 0z"/><path d="M2 12h20"/>');
  MENU.icone('fe-calme', '<path d="M3 9c3-2 6 2 9 0s6 2 9 0M3 15h18"/>');
  MENU.icone('fe-epingle', '<path d="M9 3h6l-1 6 3 4H7l3-4z"/><path d="M12 13v8"/>');

  // scènes : les identifiants du plan, et le nom que porte chacune dans SCENES
  const NOMS = { calme: 'Mer calme', pointe: 'Première pointe', foret: 'Forêt de pointes', dipole: 'Dipôle + / −',
    couronne: 'Couronne', herisson: 'Hérisson géant', damier: 'Damier + / −', ballet: 'Tempête (ballet)' };
  let scene = 'calme';
  function aller(id) {
    const s = SCENES.find((x) => x[0] === NOMS[id]);
    if (!s) return;
    N.fermerFeuille(); if (P.camera) setCameraMode(false);
    s[1](); scene = id; showHint('Scène : ' + s[0]); N.rafraichir();
  }

  const curseur = (id, nom, icone, min, max, texte) => ({ id, nom, icone, type: 'curseur', min, max, pas: 1,
    lire: () => CURSEURS[id], ecrire: (v) => regler(id, v), texte });
  const trois = (a, b, c) => (v) => (v < 33 ? a : v < 66 ? b : c);
  const pourcent = (v) => Math.round(v) + ' %';

  const bas = () => [
    { id: 'aimant', nom: 'Aimant', icone: 'fe-aimant', type: 'outil', lire: () => !P.camera, ecrire: () => setCameraMode(false) },
    { id: 'camera', nom: 'Tourner', icone: 'fe-tourner', type: 'outil', lire: () => P.camera, ecrire: () => setCameraMode(true) },
    { id: 'spectacle', nom: 'Ballet', icone: 'fe-ballet', type: 'bascule', lire: () => P.mode === 'ballet', ecrire: () => setMode(P.mode === 'ballet' ? 'table' : 'ballet') },
    { id: 'choreo', nom: 'Danses', icone: 'etoile', type: 'choix', visible: () => P.mode === 'ballet', lire: () => P.choreo, ecrire: choisirChoreo,
      choix: () => [{ id: 'auto', nom: 'Toutes à la suite' }].concat(CHOREOS.map((c) => ({ id: c.id, nom: c.name }))) },
    { id: 'polarite', nom: 'Inverser', icone: 'fe-inverse', type: 'bascule', lire: () => P.polarity < 0, ecrire: () => inverser(P.polarity > 0) },
    { id: 'champ', nom: 'Champ', icone: 'fe-champ', type: 'bascule', lire: () => P.showField, ecrire: () => voirChamp(!P.showField) },
    { id: 'apaiser', nom: 'Apaiser', icone: 'fe-calme', type: 'action', faire: apaiser },
    { id: 'epingles', nom: 'Retirer', icone: 'fe-epingle', type: 'action', visible: () => pinned.length > 0, faire: retirerEpingles }
  ];

  function notice(h) { for (const x of document.getElementById('notes').children) h.appendChild(x.cloneNode(true)); }

  const N = window.FE_MENU = MENU.creer({
    module: 'ferrofluide', nom: 'Le Hérisson liquide', icone: 'fe-goutte',
    peau: { matiere: 'verre', accent: '#7fd8ff', fond: '#0d0f12', trait: '#eef1f4' },
    vue: {
      zoom: (f) => { P.cameraUsed = true; cam.dist = clamp(cam.dist / f, 1.15, 6.5); lastUserAction = performance.now(); },
      recentrer: () => { P.cameraUsed = false; cam.az = 0.65; cadrerCamera(); },
      photo: photographier,
      oeil: (cache) => { document.getElementById('hint').hidden = cache; document.getElementById('markers').hidden = cache; }
    },
    son: { muet: { lire: () => !P.sound, ecrire: (v) => mettreSon(!v) } },
    reglages: [
      curseur('intensite', 'Force des aimants', 'fe-aimant', 0, 160, pourcent),
      curseur('distance', 'Distance des aimants', 'fe-champ', 0, 100, trois('proche', 'moyenne', 'lointaine')),
      { id: 'lumiere', nom: 'Lumière', icone: 'soleil', type: 'choix', lire: () => String(P.preset), ecrire: (v) => eclairer(+v),
        choix: [['4', 'Le labo, la nuit'], ['5', 'Le labo, au matin'], ['0', 'Studio noir'], ['1', 'Néon irisé'], ['2', 'Atelier doré'], ['3', 'Aube polaire']].map(([id, nom]) => ({ id, nom })) },
      { id: 'inclinaison', nom: 'Inclinaison (capteur)', icone: 'horizon', type: 'bascule', lire: () => inclinaison, ecrire: () => incliner(!inclinaison) }
    ],
    gauche: [
      { id: 'notice', nom: 'Notice', icone: 'aide', type: 'feuille', titre: 'Le Hérisson liquide', contenu: notice },
      { id: 'expert', nom: 'Expert', icone: 'calculer', type: 'feuille', titre: 'Expert', elements: [
        curseur('volume', 'Volume de liquide', 'fe-goutte', 55, 150, pourcent),
        curseur('espacement', 'Espacement des pointes', 'fe-champ', 0, 100, trois('fin', 'moyen', 'large')),
        curseur('viscosite', 'Viscosité', 'fe-calme', 0, 100, trois('très fluide', 'fluide', 'épais')),
        { id: 'qualite', nom: 'Qualité', icone: 'calculer', type: 'choix', lire: () => qualityMode, ecrire: choisirQualite,
          choix: [{ id: 'eco', nom: 'Éco' }, { id: 'auto', nom: 'Automatique' }, { id: 'ultra', nom: 'Ultra' }] }
      ] }
    ],
    bas,
    // vraie manette : le stick droit fait le tour de la coupelle, les gâchettes approchent ou éloignent
    manette: () => ({ stickD: { nom: 'Tourner autour', bouger: (x, y, dt) => { P.cameraUsed = true; cam.az -= x * dt * 1.8; cam.pol = clamp(cam.pol - y * dt * 1.2, 0.14, 1.45); lastUserAction = performance.now(); } } }),
    scene: () => scene, aller
  });
  // beauté ou économie, réglé pour toute l'application
  let reglee = 'auto';
  const suivreQualite = (v) => { const q = v.qualite === 'eco' ? 'eco' : v.qualite === 'beau' ? 'ultra' : 'auto'; if (q !== reglee) { reglee = q; choisirQualite(q); } };
  suivreQualite(MENU.general.lire()); MENU.sur('general', suivreQualite);
})();
