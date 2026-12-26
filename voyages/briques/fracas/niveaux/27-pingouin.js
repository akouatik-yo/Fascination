/* chapitres 5 : les blocs de la banquise */
(function () {
  var T = FC.types, B = function (x, y, z, l, h, p) { return { f: 'boite', x: x, y: y, z: z, t: [l, h, p] }; };
  T['banc-glace'] = { nom: 'banquise', matiere: 'pierre', forme: 'boite', taille: [2.6, .3, 1.3], fixe: true, solidite: Infinity, frottement: .04 };
  T['brique-neige'] = { nom: 'bloc de neige', matiere: 'neige', forme: 'boite', taille: [.62, .46, .55], solidite: 22 };
  T.stalactite = { nom: 'stalactite', matiere: 'glace', forme: 'cylindre', taille: [.34, 1, .34], masse: 5, solidite: 14 };
  T['luge-pingouin'] = { nom: 'pingouin sur sa luge', matiere: 'bois', forme: 'boite', taille: [.8, .6, .6], masse: 4, solidite: Infinity, frottement: .03, ignifuge: true };
  T.traineau = { nom: 'traîneau du courrier', matiere: 'metal', forme: 'boite', taille: [.8, .42, .6], masse: 4, solidite: Infinity, frottement: .04, ignifuge: true };
  T['cale-rouge'] = { nom: 'cale', matiere: 'bois', forme: 'boite', taille: [.2, .34, .9], masse: 2.5, solidite: 200, frottement: 2.2 };
  T['trou-eau'] = { nom: 'trou dans la banquise', matiere: 'pierre', forme: 'bac', taille: [2, .5, 1.4], paroi: .08, contenu: { eau: .98 }, litres: 90, masseContenu: 30, fixe: true, solidite: Infinity };
})();
FC.niveaux.push({
  id: 'pingouin', numero: 27, nom: 'Le pingouin en retard', decor: 'banquise', vue: { tangage: .24 }, mur: true,
  phrase: 'Le pingouin a une réunion. Le pont est levé. La luge, elle, ne sait pas freiner.',
  munitions: { boule: 2, bombe: 1 },
  objets: [
    { id: 'pied', type: 'pilier-brique', x: -4.4, z: -1, taille: [.3, 1.7, 1] },
    { id: 'pente', type: 'banc-glace', x: -2.8, y: 1.4, z: -1, rz: -9, taille: [3.4, .22, 1.2] },
    { id: 'cale', type: 'cale-rouge', x: -1.9, y: 1.53, z: -1, rz: -9, taille: [.2, .34, .9] },
    { id: 'luge', type: 'luge-pingouin', x: -2.45, y: 1.64, z: -1, rz: -9 },
    { id: 'pont', type: 'banc-glace', x: -.94, y: 1.2, z: -1, rz: 84, taille: [2.1, .14, 1.1], fixe: false, masse: 7 },
    { id: 'potence', type: 'potence', x: -2.0, y: 4.0, z: -1 },
    { id: 'quai', type: 'banc-glace', x: 2.4, y: .72, z: -1, taille: [2.6, .22, 1.2] },
    { id: 'butee', type: 'socle', x: 3.95, z: -1, taille: [.3, 1.5, 1.2], fixe: true },
    { id: 'mare', type: 'trou-eau', x: .1, z: -1 },
    { id: 'ig', type: 'brique-neige', x: 3.3, y: .94, z: -1.4, fixe: true },
    { id: 'c1', type: 'bonhomme-neige', x: 4.9, z: -.8, fixe: true },
    { id: 'c2', type: 'brique-neige', x: -5.3, z: -1.6, fixe: true },
    { id: 'c3', type: 'brique-neige', x: -5.3, y: .46, z: -1.6, fixe: true },
    { id: 'c4', type: 'pingouin', x: 5.3, z: -2.2, fixe: true }
  ],
  liens: [
    { id: 'gond', type: 'charniere', a: 'pont', pa: [-.5, 0, 0], axe: 'z', min: -84, max: 2 },
    { id: 'corde', type: 'corde', a: 'pont', b: 'potence', pa: [.46, 0, 0], pb: [.3, 0, 0] },
    { id: 'clou', type: 'soudure', a: 'cale', b: 'pente', resistance: 6 }
  ],
  buts: [{ type: 'atteindre', objet: 'luge', zone: { x0: 1.2, y0: .8 }, tenir: .8, texte: 'Le pingouin sur le quai' }],
  epargner: [{ objet: 'luge', plonge: 'mare' }, { objet: 'luge', de: ['tombe'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { sans: 'bombe', texte: 'Sans réveiller la banquise' }],
  evident: ['luge', 'cale'],
  echecs: { plouf: 'Le pingouin est dans l’eau. Il ne se plaint pas. Il est juste en retard.' },
  blagues: ['Il arrivera au printemps. Mais lequel ?'], bravo: 'Pile à l’heure. La réunion est annulée.',
  solutions: [
    { nom: 'Le pont, puis la cale', tirs: [{ munition: 'boule', plateau: -6.4, inclinaison: 26.8, puissance: .7 }, { munition: 'boule', plateau: -7.9, inclinaison: 15.7, puissance: .5 }] },
    { nom: 'Le pont, puis le coup de pouce', tirs: [{ munition: 'boule', plateau: -6.4, inclinaison: 26.8, puissance: .7 }, { munition: 'bombe', plateau: -13.6, inclinaison: 13.8, puissance: .6 }] }
  ]
});
