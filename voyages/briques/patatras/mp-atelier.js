/* La Maison Patatras · l'atelier : on pose, on tourne, on règle, on noue, on essaie, on corrige. Sert aussi à Réparer, Saboter, Copier et aux trois petites leçons.
   MP.jeu.ecrans : accueilAtelier, mesMachines, atelier ({ mode:'libre'|'reparer'|'saboter'|'copie'|'lecon', montage?, def?, lecon?, doc? }).
   Le document = { cle, nom, montage, decor, pieces, ficelles, depart, but, base?, vis (ids qu'on ne touche pas), stock? }. Tout changement refait le monde (MP.monter) sans le lancer. */
(function () {
'use strict';
const R = globalThis, MP = R.MP, FC = R.FC, J = MP.jeu, U = MP.ui, el = U.el, bouton = U.bouton, icone = U.icone, borne = U.borne, H = 1 / 60, RAD = Math.PI / 180;
const copie = (o) => JSON.parse(JSON.stringify(o)), arr = (v, p) => Math.round(v / (p || 0.05)) * (p || 0.05), net = (v) => +v.toFixed(3);

/* ═══ le bac ═══ */
const FAMILLES = [
  { id: 'rouler', nom: 'Rouler', vu: 'dominos', p: ['bille', 'dominos', 'gouttiere', 'boule', 'quilles', 'entonnoir', 'zigzag', 'spirale', 'wagonnet', 'chariot', 'tapis', 'panier', 'boulon'] },
  { id: 'frapper', nom: 'Frapper', vu: 'botte', p: ['botte', 'perchoir', 'trappe', 'catapulte', 'boite-ressort', 'tremplin', 'arbalete', 'reveil', 'marteau', 'balancier'] },
  { id: 'peser', nom: 'Peser', vu: 'bascule', p: ['bascule', 'poids', 'seau', 'sablier', 'colonne-sable', 'cage', 'godet', 'roue-poches', 'plateau', 'equerre', 'ciseaux', 'ecran'] },
  { id: 'aimants', nom: 'Aimants', vu: 'grue-aimant', p: ['grue-aimant', 'fleau-aimant', 'aimant-cache', 'electroaimant', 'boussole', 'outil', 'interrupteur-couteau'] },
  { id: 'eau', nom: 'Eau', vu: 'robinet', p: ['robinet', 'cuve-siphon', 'roue-aubes', 'bouilloire'] },
  { id: 'souffler', nom: 'Vent et feu', vu: 'ventilateur', p: ['moulinet', 'soufflet', 'ventilateur', 'voilier', 'ballon', 'montgolfiere', 'parapluie', 'bougie', 'eteignoir'] },
  { id: 'tourner', nom: 'Roues', vu: 'engrenages', p: ['engrenages', 'ascenseur', 'bielle', 'regulateur', 'roue-crans', 'croix'] },
  { id: 'sonner', nom: 'Sonner', vu: 'cloche', p: ['cloche', 'cloche-note', 'oreille', 'coucou', 'metronome', 'phonographe', 'verre', 'carillon', 'reveils', 'cymbale', 'grosse-caisse', 'corne', 'sonometre', 'edredon', 'dormeur'] },
  { id: 'tenir', nom: 'Tenir, cuisiner', vu: 'etagere', p: ['etagere', 'cale', 'table', 'grille-pain', 'beurrage'] }
];
/* les pièces faites sur mesure pour une machine ne vont pas dans le bac */
const SUR_MESURE = /^(sur-mesure|machine)$/;
const NOMS = { 'colonne-sable': 'Colonne', 'fleau-aimant': 'Fléau', 'aimant-cache': 'Aimant caché', electroaimant: 'Électro', 'interrupteur-couteau': 'Couteau élec.', regulateur: 'Régulateur', 'roue-crans': 'Compteur', croix: 'Croix', 'cloche-note': 'Do ré mi', oreille: 'Oreille', verre: 'Verre', carillon: 'Carillon', reveils: 'Réveils', 'grosse-caisse': 'Caisse', corne: 'Corne', sonometre: 'Sonomètre', dormeur: 'Dormeur', montgolfiere: 'Ballon chaud', ecran: 'Écran', bielle: 'Bielle', outil: 'Outil',  bille: 'Bille', boule: 'Boule', dominos: 'Dominos', perchoir: 'Perchoir', spirale: 'Toboggan', 'roue-poches': 'Roue à poches', beurrage: 'Beurrage', 'grue-aimant': 'Aimant', 'cuve-siphon': 'Siphon', voilier: 'Voilier', chariot: 'Chariot', godet: 'Godet', seau: 'Seau', sablier: 'Sac de sable', arbalete: 'Ventouse', poids: 'Poids', gouttiere: 'Gouttière', etagere: 'Étagère', cale: 'Cale', table: 'Table', 'boite-ressort': 'Boîte à ressort', botte: 'Botte', moulinet: 'Moulinet', ascenseur: 'Ascenseur', wagonnet: 'Wagonnet', tapis: 'Tapis' };
/* les pièces que le moteur ajoute après coup se rangent toutes seules */
const PAR_GENRE = { eau: 'eau', vent: 'souffler', fluide: 'souffler', son: 'sonner', decor: 'tenir', levier: 'peser', roue: 'tourner', ressort: 'frapper', roule: 'rouler', cuisine: 'tenir' };
const rangees = () => { const vu = new Set(FAMILLES.flatMap((f) => f.p)), L = FAMILLES.map((f) => Object.assign({}, f, { p: f.p.filter((p) => MP.pieces[p]) })), neuf = { lumiere: { id: 'lumiere', nom: 'Lumière', vu: 'loupe', p: [] } }, autres = { id: 'plus', nom: 'Trouvailles', vu: 'trouvaille', p: [] };
  for (const p in MP.pieces) { const g = MP.pieces[p].famille; if (vu.has(p) || SUR_MESURE.test(g)) continue; (neuf[g] || L.find((f) => f.id === PAR_GENRE[g]) || autres).p.push(p); }
  return L.concat(Object.values(neuf), [autres]).filter((f) => f.p.length); };
const PIECES_LIEU = { 'mur-papier': 'Papier peint', 'mur-atelier': 'Établi', cuisine: 'Cuisine', salon: 'Salon', entree: 'Entrée', chambre: 'Chambre', bain: 'Salle de bains', bibliotheque: 'Bibliothèque', grenier: 'Grenier', cave: 'Cave', jardin: 'Jardin', observatoire: 'Observatoire', porte: 'Le placard' };
const lieuxPour = (montage) => Object.keys(PIECES_LIEU).filter((d) => montage === 'porte' ? d === 'porte' : d !== 'porte' && (montage === 'mur' || !d.startsWith('mur')) && (d === 'mur-papier' || MP.decors[d]));
const nomDe = (p) => NOMS[p] || (MP.pieces[p] && MP.pieces[p].nom) || p;
const REG = { longueur: 'longueur', pente: 'pente', n: 'nombre', courbe: 'virage', croissance: 'grossit', etages: 'paliers', largeur: 'largeur', tours: 'tours', rayon: 'rayon', penche: 'bascule', masse: 'poids', seuil: 'plein à', course: 'descente', douceur: 'lenteur', gouttes: 'contenance', duree: 'durée', ecart: 'écart', chute: 'chute', angle: 'armé à', billes: 'billes', bras: 'bras', force: 'force', px: 'pédale', py: 'pédale haut', arret: 'arrêt', ressort: 'rebond', allure: 'allure', hesite: 'hésite', dose: 'dose', debit: 'débit', jet: 'jet', souffle: 'souffle', ix: 'bouton', iy: 'bouton haut', vitesse: 'vitesse', sortie: 'sortie', hauteur: 'hauteur', portee: 'portée', sens: 'sens', l: 'largeur', h: 'hauteur', p: 'épaisseur', profondeur: 'profondeur', lache: 'lâche', rebours: 'retour', lenteur: 'lenteur' };

/* des vignettes dessinées à l'encre pour ce que la planche peinte n'a pas */
const I = 'stroke="#241611" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"', bois = 'fill="#b9793f" ' + I, lait = 'fill="#e3ad3f" ' + I, fer = 'fill="#8e9aa6" ' + I, rouge = 'fill="#c94a36" ' + I, vert = 'fill="#4f8560" ' + I, trait = 'fill="none" ' + I;
const DESSINS = {
  bille: `<circle cx="32" cy="36" r="17" ${fer}/><path d="M23 31c2-6 8-9 13-8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M6 55h52" ${trait}/>`,
  zigzag: `<path d="M8 12l40 8v5L8 17zM56 28l-40 9v5l40-9zM8 45l40 8v5L8 50z" ${bois}/><circle cx="16" cy="9" r="6" ${fer}/>`,
  trappe: `<path d="M12 14h8v22h-8zM44 14h8v22h-8z" ${bois}/><path d="M20 34l24 14-3 5-24-14z" ${lait}/><circle cx="36" cy="36" r="8" ${fer}/>`,
  perchoir: `<path d="M6 40l52 10v6L6 46z" ${bois}/><circle cx="25" cy="34" r="10" ${fer}/><path d="M37 26h6v22h-6z" ${rouge}/>`,
  panier: `<path d="M10 30h44l-6 26H16z" fill="#d7a25a" ${I}/><path d="M14 40h36M17 49h30M22 31l3 24M32 31v24M42 31l-3 24" ${trait} stroke-width="2"/><path d="M18 30c0-20 28-20 28 0" ${trait}/>`,
  poids: `<path d="M22 24h20l8 30H14z" fill="#4c4a50" ${I}/><circle cx="32" cy="17" r="8" ${trait} stroke-width="5"/><text x="32" y="46" text-anchor="middle" font-size="14" font-family="Bangers" fill="#f4e6c4">KG</text>`,
  godet: `<path d="M10 16v36h44V36h-7v9H17V16z" ${lait}/><circle cx="26" cy="38" r="8" ${fer}/><circle cx="41" cy="38" r="8" ${fer}/>`,
  'roue-poches': `<circle cx="32" cy="32" r="24" ${lait}/><path d="M32 8v48M8 32h48" ${trait}/><circle cx="42" cy="21" r="7" ${fer}/><circle cx="32" cy="32" r="5" ${bois}/>`,
  plateau: `<path d="M8 34h48v10H8z" ${lait}/><path d="M50 20h7v24h-7z" ${lait}/><circle cx="24" cy="27" r="7" ${fer}/><circle cx="39" cy="27" r="7" ${fer}/><path d="M20 46v12M44 46v12M32 46l-4 3 8 3-8 3 4 3" ${trait}/>`,
  equerre: `<path d="M14 12h10v32h30v10H14z" ${lait}/><circle cx="19" cy="49" r="4" fill="#241611"/><path d="M19 14c14 0 22 3 33 3" ${trait} stroke-dasharray="4 4"/>`,
  eteignoir: `<path d="M16 46L32 10l16 36z" ${lait}/><ellipse cx="32" cy="46" rx="16" ry="5" ${lait}/><circle cx="32" cy="8" r="4" ${fer}/><path d="M28 62v-8h8v8" fill="#f2e7c9" ${I}/>`,
  tremplin: `<path d="M8 34h48v8H8z" ${rouge}/><path d="M14 42l-4 16M50 42l4 16M24 42l4 7-8 4 8 5M40 42l-4 7 8 4-8 5" ${trait}/><circle cx="32" cy="18" r="8" ${fer}/>`,
  voilier: `<path d="M30 6v36M33 8l22 30H33zM27 14L11 38h16z" fill="#f4ecd8" ${I}/><path d="M10 42h44l-8 10H18z" ${bois}/><circle cx="20" cy="56" r="6" ${lait}/><circle cx="44" cy="56" r="6" ${lait}/>`,
  wagonnet: `<path d="M12 22h40l-5 22H17z" ${vert}/><path d="M18 22c2-8 10-8 12-2 4-8 14-6 15 2z" fill="#f7f1e2" ${I}/><circle cx="21" cy="49" r="6" ${lait}/><circle cx="43" cy="49" r="6" ${lait}/><path d="M4 58h56" ${trait}/>`,
  tapis: `<rect x="6" y="26" width="52" height="18" rx="9" fill="#3b332f" ${I}/><circle cx="15" cy="35" r="5" ${lait}/><circle cx="49" cy="35" r="5" ${lait}/><path d="M20 19h20l-6-6M40 19l-6 6" ${trait}/>`,
  cloche: `<path d="M32 8c-14 0-12 20-18 34h36c-6-14-4-34-18-34z" ${lait}/><path d="M10 42h44v7H10z" ${lait}/><circle cx="32" cy="55" r="6" ${fer}/><path d="M7 24l-4-4M57 24l4-4M8 34H2M56 34h6" ${trait}/>`,
  table: `<path d="M4 22h56v9H4z" ${bois}/><path d="M10 31h7l-2 27h-7zM47 31h7l2 27h-7z" ${bois}/>`,
  etagere: `<path d="M4 24h56v9H4z" ${bois}/><path d="M12 33v18l14-18M52 33v18L38 33" ${lait}/>`,
  cale: `<path d="M10 50l44-24v24z" ${bois}/><path d="M22 47l18-10M30 49l20-8" ${trait} stroke-width="2"/>`,
  trouvaille: `<path d="M27 8h10l1 8 7 3 7-5 7 7-5 7 3 7 1 0v10l-8 1-3 7 5 7-7 7-7-5-7 3-1 8H20l-1-8-7-3" fill="none" stroke="none"/><circle cx="32" cy="32" r="18" ${lait}/><path d="M32 6v10M32 48v10M6 32h10M48 32h10M14 14l7 7M43 43l7 7M50 14l-7 7M21 43l-7 7" ${trait} stroke-width="6"/><circle cx="32" cy="32" r="7" ${bois}/>`
};
const cuivre = 'fill="#c8743a" ' + I, creme = 'fill="#f6ecd2" ' + I;
Object.assign(DESSINS, {
  loupe: `<path d="M36 36l18 18" ${trait} stroke-width="9"/><circle cx="26" cy="26" r="19" ${lait}/><circle cx="26" cy="26" r="13" fill="#cfe9ee" ${I}/><path d="M19 22c2-4 5-6 9-6" fill="none" stroke="#fff" stroke-width="3"/>`,
  miroir: `<ellipse cx="32" cy="24" rx="17" ry="21" ${lait}/><ellipse cx="32" cy="24" rx="11" ry="15" fill="#cfe9ee" ${I}/><path d="M32 45v10M20 58h24" ${trait}/><path d="M27 18l8-6M28 28l11-9" fill="none" stroke="#fff" stroke-width="3"/>`,
  marguerite: `<path d="M32 36v24M32 50l12-6" ${trait}/><path d="M32 4l5 14 14-6-7 13 14 5-14 5 7 12-14-5-5 13-5-13-14 5 7-12-14-5 14-5-7-13 14 6z" ${creme}/><circle cx="32" cy="30" r="8" ${lait}/>`,
  telescope: `<path d="M8 36l36-24 10 14-38 20z" ${lait}/><path d="M30 34L18 60M34 34l12 26" ${trait}/>`,
  boulon: `<path d="M18 14h28v14H18z" ${fer}/><path d="M24 28h16v28H24z" ${fer}/><path d="M24 36l16 4M24 44l16 4" ${trait}/>`,
  boussole: `<circle cx="32" cy="32" r="24" ${lait}/><circle cx="32" cy="32" r="18" ${creme}/><path d="M32 16l6 16H26z" ${rouge}/><path d="M32 48l-6-16h12z" ${fer}/>`,
  'interrupteur-couteau': `<path d="M8 44h48v10H8z" ${bois}/><path d="M16 44V32h8v12M40 44V32h8v12" ${lait}/><path d="M20 36L46 14" ${trait} stroke-width="7"/><circle cx="47" cy="13" r="7" ${rouge}/>`,
  electroaimant: `<path d="M18 8h28v12H18z" ${fer}/><path d="M16 20h32v24H16z" ${cuivre}/><path d="M16 28h32M16 36h32" ${trait}/><path d="M22 44h20v8H22z" ${fer}/><path d="M26 58v4M38 58v4M32 57v6" ${trait}/>`,
  'aimant-cache': `<path d="M6 50h52" ${trait}/><path d="M18 14v18c0 18 28 18 28 0V14H36v18c0 6-8 6-8 0V14z" ${rouge}/><path d="M18 14h10v8H18zM36 14h10v8H36z" ${fer}/>`,
  outil: `<path d="M14 20c-8 8-2 20 9 18l20 20 8-8-20-20c2-11-10-17-18-9l9 9-8 8z" ${fer}/>`,
  regulateur: `<path d="M32 10v46M20 56h24" ${trait} stroke-width="6"/><path d="M32 14L14 34M32 14l18 20" ${trait}/><circle cx="13" cy="36" r="9" ${lait}/><circle cx="51" cy="36" r="9" ${lait}/>`,
  'roue-crans': `<circle cx="32" cy="32" r="20" ${lait}/><path d="M32 4l5 9H27zM32 60l-5-9h10zM4 32l9-5v10zM60 32l-9 5V27z" ${lait}/><text x="32" y="40" text-anchor="middle" font-size="22" font-family="Bangers" fill="#241611">4</text>`,
  croix: `<path d="M24 6h16v18h18v16H40v18H24V40H6V24h18z" ${lait}/><circle cx="32" cy="32" r="7" ${bois}/>`,
  bielle: `<circle cx="18" cy="40" r="14" ${lait}/><path d="M22 34L52 20" ${trait} stroke-width="7"/><path d="M46 10h14v22H46z" ${fer}/><circle cx="22" cy="34" r="4" fill="#241611"/>`,
  montgolfiere: `<path d="M32 4C16 4 8 16 12 28c3 10 14 14 16 20h8c2-6 13-10 16-20C56 16 48 4 32 4z" ${rouge}/><path d="M32 4c-10 10-10 30-4 44M32 4c10 10 10 30 4 44" ${trait}/><path d="M26 52h12v10H26z" ${bois}/>`,
  ecran: `<path d="M14 10l30 8v34L14 44z" ${creme}/><path d="M44 18v40M36 58h18" ${trait}/>`,
  'cloche-note': `<path d="M26 8c-11 0-10 17-15 30h30c-5-13-4-30-15-30z" ${lait}/><circle cx="26" cy="46" r="5" ${fer}/><path d="M48 50V22l12 4" ${trait}/><circle cx="43" cy="50" r="6" fill="#241611"/>`,
  oreille: `<path d="M40 56c-10 4-12-6-14-12-4-6-12-10-10-24C20 4 48 4 48 24c0 10-8 12-8 20 0 6 4 8 0 12z" ${lait}/><path d="M26 22c2-10 16-8 14 2-2 6-8 6-8 14" ${trait}/>`,
  coucou: `<path d="M8 28L32 6l24 22" ${vert}/><path d="M14 26h36v32H14z" ${bois}/><circle cx="32" cy="38" r="9" ${creme}/><path d="M32 32v6h5" ${trait}/>`,
  metronome: `<path d="M20 58l6-50h12l6 50z" ${bois}/><path d="M32 46L44 12" ${trait}/><path d="M37 22h9v9h-9z" ${lait}/>`,
  phonographe: `<path d="M10 40h34v18H10z" ${bois}/><path d="M26 40c0-14 10-16 16-30l18 18c-14 4-16 10-26 16z" ${lait}/>`,
  verre: `<path d="M16 8h32c0 20-6 28-16 28S16 28 16 8z" fill="#cfe9ee" ${I}/><path d="M32 36v18M20 56h24" ${trait}/><path d="M18 18h28" ${trait}/>`,
  carillon: `<path d="M6 16l52 26" ${trait}/><path d="M14 22c-7 0-6 10-9 16h18c-3-6-2-16-9-16zM32 31c-7 0-6 10-9 16h18c-3-6-2-16-9-16zM50 40c-7 0-6 10-9 16h18c-3-6-2-16-9-16z" ${lait}/>`,
  cymbale: `<ellipse cx="22" cy="26" rx="10" ry="22" ${lait}/><ellipse cx="42" cy="26" rx="10" ry="22" ${lait}/><path d="M22 48v12M42 48v12" ${trait}/>`,
  'grosse-caisse': `<circle cx="30" cy="34" r="24" ${rouge}/><circle cx="30" cy="34" r="17" ${creme}/><path d="M44 10l14 8" ${trait}/><circle cx="59" cy="19" r="5" ${lait}/>`,
  corne: `<path d="M8 28h14l30-18v44L22 36H8z" ${cuivre}/><path d="M14 36v16" ${trait}/>`,
  sonometre: `<path d="M8 18h48v34H8z" ${bois}/><path d="M14 42a18 18 0 0 1 36 0z" ${creme}/><path d="M32 42l12-14" ${rouge}/>`,
  edredon: `<path d="M6 26c8-8 16 2 26-3s20-4 26 2l-2 24c-16 6-32 6-48 0z" ${rouge}/><path d="M22 24l2 29M42 23l-2 31M7 38c16 5 34 5 50 0" ${trait} stroke-width="2"/>`
});
const ALIAS_V = { moulin: 'moulinet', helice: 'ventilateur', 'siphon-verre': 'cuve-siphon', chasse: 'seau', 'roue-chasse': 'roue-aubes', rigole: 'gouttiere', 'seau-flottant': 'seau', 'chariot-voile': 'chariot', 'tasse-bascule': 'bascule', coupelle: 'bascule', 'bougie-eteinte': 'bougie', 'ballon-noir': 'ballon', 'pare-pluie': 'parapluie', forge: 'soufflet', manivelle: 'engrenages', 'colonne-sable': 'sablier', 'fleau-aimant': 'grue-aimant', reveils: 'reveil', 'ballon-chaud': 'ballon' };
const vignette = (p) => p === 'dormeur' ? '<img src="' + MP.imagesJeu['oie-dort'] + '" alt="" draggable="false">' : (p = ALIAS_V[p] || p, MP.imagesJeu['p-' + p]) ? '<img src="' + MP.imagesJeu['p-' + p] + '" alt="" draggable="false">' : '<svg viewBox="0 0 64 64">' + (DESSINS[p] || DESSINS.trouvaille) + '</svg>';

/* ═══ ce que l'atelier sait de chaque pièce ═══ */
/* le geste qui la fait partir : [partie, geste, élan] */
const DEPARTS = { bille: ['bille', 'pousser', 0.8], dominos: ['1', 'pousser', 1], boule: ['boule', 'pousser', 0.8], perchoir: ['taquet', 'armer'], balancier: ['bras', 'lacher'], marteau: ['marteau', 'pousser', 1.2], wagonnet: ['wagonnet', 'pousser', 1.6], chariot: ['chariot', 'lacher'], trappe: ['volet', 'lacher'], botte: ['botte', 'armer'], catapulte: ['cuillere', 'armer'], 'boite-ressort': ['tete', 'armer'], arbalete: ['tete', 'armer'], poids: ['poids', 'lacher'], seau: ['seau', 'lacher'], cage: ['cage', 'lacher'], eteignoir: ['eteignoir', 'lacher'], reveil: ['reveil', 'sonner'], 'colonne-sable': ['bonde', 'tirer'], bielle: ['volant', 'tourne'], robinet: ['robinet', 'marche'], ventilateur: ['ventilateur', 'marche'] };
const APPUI = { dominos: 1, quilles: 1, catapulte: 1, botte: 1, marteau: 1, panier: 1, reveil: 1, bougie: 1, soufflet: 1, 'grille-pain': 1, perchoir: 1, boule: 1, ventilateur: 1, bascule: 1, 'boite-ressort': 1 };
const reglagesDe = (p) => { const f = MP.pieces[p.piece], r = {}; for (const g of f.reglages || []) r[g.id] = p[g.id] !== undefined ? p[g.id] : g.val; return r; };
const sens = (p) => Math.cos((p.ry || 0) * RAD) < 0 ? -1 : 1;
const fabrique = (p, montage) => { const r = reglagesDe(p); return MP.pieces[p.piece].fabrique(Object.assign(r, p), { montage }); };
/* repère de la pièce → monde */
const monde = (p, v) => { const a = (p.ry || 0) * RAD, c = Math.cos(a), s = Math.sin(a); return [p.x + v[0] * c + (v[2] || 0) * s, p.y + v[1], (p.z || 0) - v[0] * s + (v[2] || 0) * c]; };
/* par où ça entre, par où ça sort (pour l'aimantation) */
function ports(p, montage) {
  if (p.piece === 'gouttiere') { const r = reglagesDe(p); return { entree: monde(p, [0, 0, 0]), sortie: monde(p, [r.longueur * Math.cos(r.pente * RAD), -r.longueur * Math.sin(r.pente * RAD), 0]) }; }
  if (p.piece === 'zigzag' || p.piece === 'spirale') { const f = fabrique(p, montage); return { entree: monde(p, [0, 0, 0]), sortie: monde(p, [f.sortie[0], f.sortie[1], 0]) }; }
  if (p.piece === 'entonnoir') { const f = fabrique(p, montage); return { entree: monde(p, [0, f.haut + 0.1, 0]), sortie: monde(p, [0, -0.05, 0]) }; }
  return null;
}
/* le dessus de ce qui porte */
function dessus(q) { const r = reglagesDe(q); if (q.piece === 'etagere') return { y: q.y, x: q.x, z: q.z || 0, l: r.longueur }; if (q.piece === 'table') return { y: q.y + r.hauteur, x: q.x, z: q.z || 0, l: r.longueur }; if (q.piece === 'cale') return { y: q.y + r.h, x: q.x, z: q.z || 0, l: r.l }; return null; }

/* ═══ les trois petites leçons ═══ */
MP.lecons = [
  { id: 'ding', nom: 'Ding !', phrase: 'La bille veut voir la cloche.', montage: 'mur', montre: 'gouttiere',
    pieces: [{ id: 'depart', piece: 'gouttiere', x: -4.6, y: 3.9, longueur: 1.6, pente: 10, butee: 1 }, { id: 'bille', piece: 'bille', x: -4.3, y: 3.86 }, { id: 'fin', piece: 'cloche', x: 2.4, y: 1.2 }],
    stock: { gouttiere: 2 }, but: 'cloche', depart: 'bille', indices: ['Prends une gouttière et pose-la sous la bille.', 'Elle tombe avant la cloche ? Il lui manque de la route.'], question: 'Et sans la deuxième gouttière ?',
    solution: [{ id: 's1', piece: 'gouttiere', x: -3.02, y: 3.48, longueur: 2, pente: 12 }, { id: 's2', piece: 'gouttiere', x: -1.07, y: 2.93, longueur: 2, pente: 12 }] },
  { id: 'ficelle', nom: 'La ficelle', phrase: 'La trappe n’attend qu’un coup sec.', montage: 'mur', montre: 'ficelle',
    pieces: [{ id: 'fonte', piece: 'poids', x: -3.2, y: 2.6, masse: 5 }, { id: 'trappe', piece: 'trappe', x: -0.6, y: 3.6 }, { id: 'route', piece: 'gouttiere', x: -0.9, y: 2.7, longueur: 3.2, pente: 14 }, { id: 'fin', piece: 'cloche', x: 2.75, y: 1.6 }],
    stock: {}, but: 'cloche', depart: 'fonte', indices: ['La ficelle : touche le poids, puis le bout de la trappe.', 'Le poids tombe, la ficelle tire, la trappe s’ouvre.'], question: 'Et si le poids était tout léger ?',
    solution: [{ ficelle: { de: 'fonte.anneau', vers: 'trappe.verrou', par: [[-3.2, 4.8, 0], [-0.4, 4.8, 0]] } }] },
  { id: 'patience', nom: 'Patience', phrase: 'Le seau attend une inondation.', montage: 'mur', montre: 'seau',
    pieces: [{ id: 'eau', piece: 'robinet', x: -2.6, y: 4.6, dose: 6, debit: 30 }, { id: 'seau', piece: 'seau', x: -2.6, y: 2.6, seuil: 1, gouttes: 200, course: 1.1 }, { id: 'trappe', piece: 'trappe', x: -0.6, y: 3.7 }, { id: 'route', piece: 'gouttiere', x: -0.9, y: 2.8, longueur: 3.2, pente: 14 }, { id: 'fin', piece: 'cloche', x: 2.75, y: 1.7 }],
    ficelles: [{ id: 'f1', de: 'seau.anse', vers: 'trappe.verrou', par: [[-2.6, 5.4, 0], [-0.4, 5.4, 0]], mou: 0.03 }],
    stock: {}, regle: 'seau', but: 'cloche', depart: 'eau', indices: ['Touche le seau : « plein à » dit quand il descend.', 'Moins d’eau à attendre, moins d’attente.'], question: 'Jusqu’où peux-tu le faire partir tôt ?',
    solution: [{ regler: 'seau', seuil: 0.6 }] }
];

/* ═══ sauvegarde ═══ */
const mes = () => U.lire('machines', []);
function sauver(doc, nom) { const L = mes(); doc.nom = nom || doc.nom; if (!doc.cle) doc.cle = 'm' + Date.now().toString(36); const d = copie(doc); delete d.base; const i = L.findIndex((x) => x.cle === doc.cle), e = { cle: doc.cle, nom: doc.nom, date: Date.now(), doc: d, base: doc.base ? doc.base.id : null }; if (i >= 0) L[i] = e; else L.unshift(e); return U.garder('machines', L.slice(0, 60)); }
function relire(e) { const d = copie(e.doc); if (e.base) d.base = MP.machines.find((x) => x.id === e.base) || null; return d; }
function exporter(doc) {
  const d = copie(doc), base = d.base ? d.base.id : null; delete d.base; const texte = JSON.stringify({ patatras: 1, base, doc: d }, null, 1), nom = 'patatras-' + (doc.nom || 'machine').normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() + '.json';
  try { const f = new File([texte], nom, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: doc.nom }).catch(() => {}); return; } } catch (e) { /* sinon on télécharge */ }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' })); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function importer(texte) { const o = JSON.parse(texte); if (!o || !o.patatras || !o.doc || !Array.isArray(o.doc.pieces) || o.doc.pieces.some((p) => !MP.pieces[p.piece])) throw new Error('fichier'); const d = o.doc; d.cle = null; if (o.base) d.base = MP.machines.find((x) => x.id === o.base) || null; return d; }

/* ═══ l'accueil de l'atelier et mes machines ═══ */
const LIEUX = [{ montage: 'libre', decor: 'cuisine', nom: 'Par terre', phrase: 'Dans la cuisine, en profondeur.', image: 'amb-cuisine' }, { montage: 'mur', decor: 'mur-papier', nom: 'Au mur', phrase: 'À plat. Le plus facile.', image: 'amb-mur', facile: 1 }, { montage: 'porte', decor: 'porte', nom: 'Derrière la porte', phrase: 'Un placard à secrets.', image: 'amb-porte' }];
J.ecrans.accueilAtelier = function (racine) {
  const page = el('div', 'mp-page', racine);
  const tete = el('header', 'mp-tete', page); bouton(tete, { icone: 'maison', nom: 'La maison', classe: 'mp-rond', clic: () => J.aller('maison') }); el('h1', null, tete, 'L’Atelier'); bouton(tete, { icone: 'carnet', texte: 'Mes machines', classe: 'mp-plaque', clic: () => J.aller('mesMachines') });
  const g = el('div', 'mp-lieux', page);
  for (const l of [LIEUX[1], LIEUX[0], LIEUX[2]]) { const c = el('button', 'mp-lieu', g); c.type = 'button'; const i = el('img', null, c); i.src = MP.imagesJeu[l.image]; i.alt = ''; el('b', null, c, l.nom); el('span', null, c, l.phrase); if (l.facile) el('em', null, c, 'Commence ici'); c.addEventListener('click', () => { U.son('clac'); J.aller('atelier', { mode: 'libre', montage: l.montage }); }); }
  const b = el('div', 'mp-lecons', page); el('h2', null, b, 'Trois petites leçons');
  const faites = U.lire('lecons', {});
  MP.lecons.forEach((q, i) => { const c = el('button', 'mp-lecon', b); c.type = 'button'; el('i', null, c, faites[q.id] ? '★' : String(i + 1)); el('b', null, c, q.nom); el('span', null, c, q.phrase); c.addEventListener('click', () => { U.son('clac'); J.aller('atelier', { mode: 'lecon', lecon: q }); }); });
};
J.ecrans.mesMachines = function (racine) {
  const page = el('div', 'mp-page', racine), tete = el('header', 'mp-tete', page);
  bouton(tete, { icone: 'maison', nom: 'La maison', classe: 'mp-rond', clic: () => J.aller('maison') }); el('h1', null, tete, 'Mes machines');
  const f = el('input', null, page); f.type = 'file'; f.accept = '.json,application/json'; f.hidden = true;
  f.addEventListener('change', () => { const x = f.files[0]; if (!x) return; x.text().then((t) => { const d = importer(t); sauver(d); J.aller('mesMachines'); }).catch(() => { note.textContent = 'Ce fichier n’est pas une machine. L’oie l’a vérifié deux fois.'; }); });
  bouton(tete, { icone: 'ouvrir', texte: 'Ouvrir un fichier', classe: 'mp-plaque', clic: () => f.click() });
  bouton(tete, { icone: 'marteau', texte: 'Nouvelle', classe: 'mp-plaque mp-vert', clic: () => J.aller('accueilAtelier') });
  const note = el('p', 'mp-note', page), g = el('div', 'mp-liste', page), L = mes();
  if (!L.length) note.textContent = 'Rien pour l’instant. L’inventeur aussi a commencé par une bille.';
  for (const e of L) { const c = el('article', 'mp-fiche-m', g); el('b', null, c, e.nom || 'Sans nom'); el('span', null, c, e.doc.pieces.length + ' pièces · ' + ({ libre: 'par terre', mur: 'au mur', porte: 'derrière la porte' }[e.doc.montage])); const r = el('div', 'mp-rangee', c);
    bouton(r, { icone: 'lecture', nom: 'Regarder', classe: 'mp-rond mp-vert', clic: () => J.aller('atelier', { mode: 'libre', doc: relire(e), essai: true }) });
    bouton(r, { icone: 'marteau', nom: 'Modifier', classe: 'mp-rond', clic: () => J.aller('atelier', { mode: 'libre', doc: relire(e) }) });
    bouton(r, { icone: 'partager', nom: 'Partager', classe: 'mp-rond', clic: () => exporter(relire(e)) });
    let sur = false; bouton(r, { icone: 'poubelle', nom: 'Jeter', classe: 'mp-rond mp-rouge', clic: (ev, btn) => { if (!sur) { sur = true; btn.classList.add('mp-sur'); note.textContent = 'Touche encore la poubelle pour jeter « ' + e.nom + ' ».'; return; } U.garder('machines', mes().filter((x) => x.cle !== e.cle)); J.aller('mesMachines'); } }); }
};

/* ═══ l'atelier ═══ */
J.ecrans.atelier = function (racine, arg) {
  const mode = arg.mode || 'libre', lecon = arg.lecon || null;
  let doc, stock = null; const vis = new Set();
  if (arg.doc) doc = arg.doc;
  else if (mode === 'libre') { const l = LIEUX.find((q) => q.montage === (arg.montage || 'mur')), d = U.lire('brouillon-' + l.montage, null); doc = d || { cle: null, nom: 'Ma machine', montage: l.montage, decor: l.decor, pieces: [], ficelles: [], depart: null, but: null }; if (d && d.baseId) doc.base = MP.machines.find((x) => x.id === d.baseId) || null; }
  else if (mode === 'lecon') { doc = { cle: null, nom: lecon.nom, montage: lecon.montage, decor: 'mur-papier', pieces: copie(lecon.pieces), ficelles: copie(lecon.ficelles || []), depart: lecon.depart, but: lecon.but }; doc.pieces.forEach((p) => vis.add(p.id)); doc.ficelles.forEach((f) => vis.add(f.id)); stock = Object.assign({}, lecon.stock); }
  else { const def = mode === 'reparer' ? MP.aReparer(arg.def) : MP.copie(arg.def); doc = { cle: null, nom: arg.def.nom + (mode === 'copie' ? ' (copie)' : ''), montage: def.montage || 'libre', decor: def.decor, base: arg.def, pieces: copie(def.pieces), ficelles: copie(def.ficelles || []), depart: null, but: null };
    if (mode === 'reparer') { doc.pieces.forEach((p) => vis.add(p.id)); doc.ficelles.forEach((f) => vis.add(f.id)); stock = Object.assign({}, arg.def.reparer.reserve); const d = U.lire('reparer-' + arg.def.id, null); if (d && d.pieces) { doc.pieces = doc.pieces.concat(d.pieces.filter((p) => MP.pieces[p.piece] && !vis.has(p.id))); doc.ficelles = doc.ficelles.concat(d.ficelles.filter((f) => !vis.has(f.id))); } } }
  /* les traces dans la poussière : ce qui a été ôté. Posée près de sa trace, une pièce s'y remet toute seule (les autres places restent libres). */
  const manques = mode === 'reparer' ? arg.def.pieces.filter((p) => arg.def.reparer.manquent.indexOf(p.id) >= 0) : [];
  const plat = doc.montage !== 'libre', enPiste = mode === 'libre' && !doc.base;

  let reprise = null; /* le monde de la dernière panne : on corrige, puis on repart juste avant */
  let s = null, m = null, pret = false, mort = false, sel = null, selF = null, outil = null, famille = 0, essai = null, fantome = null, fantomeDans = 0.5, trace = [], croix = null, snap = null, nouveau = 1, sale = false;
  const annules = [], refaits = [], cam = { x: 0, y: 2.6, l: 11.6 };
  let vueDef = null;

  /* ── le monde d'après le document ── */
  const existe = (nom) => doc.pieces.some((p) => p.id === String(nom).split('.')[0]);
  function departDe() {
    if (doc.base) { const d = doc.base.depart; if (!d) return null; if (existe(d.objet) || (doc.base.objets || []).some((o) => o.id === d.objet)) return d; }
    let p = doc.depart && doc.pieces.find((q) => q.id === doc.depart && DEPARTS[q.piece]);
    if (!p) for (const k of Object.keys(DEPARTS)) { p = doc.pieces.find((q) => q.piece === k); if (p) break; }
    if (!p) return null; const d = DEPARTS[p.piece], a = (p.ry || 0) * RAD; return { objet: p.id + '.' + d[0], geste: d[1], dx: Math.cos(a) * (d[2] || 1), dy: 0, dz: -Math.sin(a) * (d[2] || 1), force: 1, piece: p.id };
  }
  function construire() {
    const L = doc.ficelles.filter((f) => existe(f.de) && (Array.isArray(f.vers) || existe(f.vers))), dep = departDe(), o = Object.assign({}, doc.base || { id: 'atelier-' + doc.montage, nom: doc.nom, montage: doc.montage, decor: doc.decor, tache: '' }, { pieces: copie(doc.pieces), ficelles: copie(L), depart: dep, vue: vueDef });
    if (!dep) delete o.depart;
    /* deux clous invisibles, derrière le mur : le décor garde la même taille quoi qu'on pose */
    if (!doc.base) o.objets = [-5.9, 5.9].map((x, i) => ({ id: 'repere' + i, type: 'mp-piton', x, y: 5.6, z: -3, centre: true, fixe: true, fantome: true, mp: { decor: 1 } }));
    return o;
  }
  let refaitA = 0, coute = 80; /* pendant un tracé ou une poignée, on ne refait le monde que si la machine suit */
  function refaire() {
    let neuf; const t0 = performance.now();
    try { neuf = MP.monter(construire(), 1, { photos: !!(essai && essai.film) }); } catch (e) { console.warn(e.message); dire('Celle-là ne veut pas aller là.'); if (annules.length > 1) { annules.pop(); reprendre(annules[annules.length - 1]); neuf = MP.monter(construire(), 1, { photos: false }); } else return; }
    const v = m; m = neuf; J.m = m; monde3D(neuf); if (v) v.liberer(); camera(); refaitA = performance.now(); coute = refaitA - t0;
  }
  /* le décor peint ne change pas d'un geste à l'autre : on le garde (le refaire coûte plus que tout le reste) */
  let decorVu = null;
  function monde3D(w) { if (s.pattes) s.pattes.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); /* les supports sont refaits à neuf : on rend leur mémoire */ const garde = s.decor, cle = w.machine.decor + '|' + w.machine.montage; if (decorVu === cle && s.fondDecor) s.decor = () => {}; try { s.monde(w, w.machine); } finally { s.decor = garde; } decorVu = cle; }
  const etat = () => JSON.stringify({ pieces: doc.pieces, ficelles: doc.ficelles, depart: doc.depart, but: doc.but, stock });
  function reprendre(t) { const o = JSON.parse(t); doc.pieces = o.pieces; doc.ficelles = o.ficelles; doc.depart = o.depart; doc.but = o.but; stock = o.stock; }
  function noter() { const t = etat(); if (annules[annules.length - 1] === t) return; annules.push(t); if (annules.length > 80) annules.shift(); refaits.length = 0; majBarre(); }
  function brouillon() { if (mode === 'libre') { const d = copie(Object.assign({}, doc, { base: null, baseId: doc.base ? doc.base.id : null })); U.garder('brouillon-' + doc.montage, d); if (doc.cle) sauver(doc); } else if (mode === 'copie' && annules.length > 1) sauver(doc); else if (mode === 'reparer') U.garder('reparer-' + arg.def.id, { pieces: doc.pieces.filter((p) => !vis.has(p.id)), ficelles: doc.ficelles.filter((f) => !vis.has(f.id)) }); } /* une copie se garde toute seule dès le premier changement */
  function change() { noter(); refaire(); brouillon(); majBac(); majPanneau(); fantome = null; fantomeDans = 0.45; trace = []; croix = null; }
  function annuler() { if (annules.length < 2) return; refaits.push(annules.pop()); reprendre(annules[annules.length - 1]); sel = selF = null; refaire(); brouillon(); majBac(); majPanneau(); majBarre(); fantome = null; fantomeDans = 0.4; }
  function retablir() { if (!refaits.length) return; const t = refaits.pop(); annules.push(t); reprendre(t); sel = selF = null; refaire(); brouillon(); majBac(); majPanneau(); majBarre(); fantome = null; fantomeDans = 0.4; }

  /* ── caméra ── */
  const marges = () => { const petit = innerHeight < 520; return essai ? { gauche: 0, droite: 0, haut: 0, bas: 0 } : { gauche: petit ? 176 : 232, droite: 0, haut: petit ? 56 : 78, bas: petit ? 8 : 96 }; };
  function camera() { const g = marges(), lu = innerWidth - g.gauche - g.droite, hu = innerHeight - g.haut - g.bas; s.marge(g); s.camera({ x: cam.x, y: cam.y, z: 0, l: cam.l, h: cam.l * hu / lu, lacet: 0, tangage: plat ? 0.012 : 0.1, zoom: 1, coupe: true }); }
  /* écran → monde, sur un plan z = c (ou y = c) */
  function sur(px, py, z) { const r = s.rayon(px, py), t = (z - r.o.z) / (r.d.z || -1e-6); return [r.o.x + r.d.x * t, r.o.y + r.d.y * t, z]; }
  function auSol(px, py, y) { const r = s.rayon(px, py); if (r.d.y > -0.02) return null; const t = (y - r.o.y) / r.d.y; return [r.o.x + r.d.x * t, y, r.o.z + r.d.z * t]; }
  const ec = (v) => s.ecran(v[0], v[1], v[2]);

  /* ── aimantation douce ── */
  function aimanter(p) {
    snap = null;
    const trou = manques.find((q) => q.piece === p.piece && (q.id === p.id || !doc.pieces.some((x) => x !== p && x.id === q.id)) && Math.hypot(p.x - q.x, p.y - q.y) < 0.6);
    if (trou) { if (p.id !== trou.id && !doc.pieces.some((x) => x !== p && x.id === trou.id)) { if (sel === p.id) sel = trou.id; p.id = trou.id; } Object.assign(p, copie(trou), { id: p.id }); snap = [p.x, p.y, p.z || 0]; return; }
    p.x = arr(p.x); p.y = arr(p.y); const autres = doc.pieces.filter((q) => q.id !== p.id && q.sous !== p.id);
    if (p.piece === 'bille' || p.piece === 'boule') { for (const q of autres) if (q.piece === 'gouttiere') { const r = reglagesDe(q), d = (p.x - q.x) * sens(q), L = r.longueur * Math.cos(r.pente * RAD); if (d > -0.1 && d < L) { const y = q.y - d * Math.tan(r.pente * RAD) + 0.02; if (Math.abs(p.y - y) < 0.55) { p.y = net(y); p.z = q.z || 0; if (d < 0.2) p.x = net(q.x + 0.2 * sens(q)); snap = [p.x, p.y, p.z || 0]; return; } } } }
    const moi = ports(p, doc.montage);
    if (moi) for (const q of autres) { const lui = ports(q, doc.montage); if (!lui) continue; for (const [a, b, dy] of [[moi.entree, lui.sortie, -0.14], [moi.sortie, lui.entree, 0.14]]) { const ex = a[0] - b[0], ey = a[1] - (b[1] + dy); if (Math.hypot(ex, ey) < 0.32) { p.x = net(p.x - ex); p.y = net(p.y - ey); p.z = q.z || 0; snap = [b[0], b[1], b[2]]; return; } } }
    if (p.piece === 'etagere' || p.piece === 'table') { if (p.y < 0.2 || p.piece === 'table') p.y = p.piece === 'table' ? 0 : p.y; return; }
    for (const q of autres) { const d = dessus(q); if (d && Math.abs(p.x - d.x) < d.l / 2 + 0.05 && Math.abs(p.y - d.y) < 0.28 && (plat || Math.abs((p.z || 0) - d.z) < 0.6)) { p.y = net(d.y); if (!plat) p.z = d.z; snap = [p.x, p.y, p.z || 0]; return; } }
    if (p.y < 0.35) p.y = 0;
  }
  /* au mur, ce qui doit tenir debout reçoit son étagère */
  function appuyer(p) {
    const k = doc.pieces.findIndex((q) => q.sous === p.id), sup = k >= 0 ? doc.pieces[k] : null;
    const porte = p.y < 0.05 || !APPUI[p.piece] || doc.pieces.some((q) => { if (q.sous === p.id || q.id === p.id) return false; const d = dessus(q); if (d && Math.abs(p.x - d.x) < d.l / 2 + 0.05 && Math.abs(p.y - d.y) < 0.06) return true; return q.piece === 'gouttiere' && (p.piece === 'boule' || p.piece === 'perchoir') && p.x > Math.min(q.x, ports(q, doc.montage).sortie[0]) - 0.1 && p.x < Math.max(q.x, ports(q, doc.montage).sortie[0]) + 0.1 && Math.abs(p.y - q.y) < 0.5; });
    if (porte) { if (sup) doc.pieces.splice(k, 1); return; }
    const r = reglagesDe(p), l = p.piece === 'dominos' ? Math.min(6, (r.n - 1) * 0.27 + 0.5) : p.piece === 'quilles' ? r.n * 0.34 + 0.3 : p.piece === 'bascule' ? 0.7 : p.piece === 'catapulte' ? 1.8 : 1, cx = p.piece === 'dominos' ? p.x + sens(p) * (r.n - 1) * 0.135 : p.piece === 'quilles' ? p.x + sens(p) * (r.n - 1) * 0.17 : p.x;
    const e = { id: sup ? sup.id : 'sup-' + p.id, piece: 'etagere', x: net(cx), y: p.y, z: p.z || 0, longueur: net(Math.max(0.6, l)), profondeur: plat ? 0.5 : 0.8, sous: p.id };
    if (sup) doc.pieces[k] = e; else doc.pieces.unshift(e);
  }

  /* ── poser ── */
  const libreId = (nom) => { const q = manques.find((x) => x.piece === nom && !doc.pieces.some((p) => p.id === x.id)); if (q) return q.id; let i = 1; const b = nom.replace(/[^a-z]/g, ''); while (doc.pieces.some((p) => p.id === b + i)) i++; return b + i; };
  const reste = (nom) => stock ? (stock[nom] || 0) - doc.pieces.filter((p) => !vis.has(p.id) && !p.sous && p.piece === nom).length : Infinity;
  function posable(nom) { const f = MP.pieces[nom]; return f && !(plat && f.montage === 'libre'); }
  function creer(nom, px, py) {
    if (!posable(nom) || reste(nom) <= 0) { dire('Plus de « ' + nomDe(nom) + ' » en réserve.'); return null; }
    let w = sur(px, py, 0); if (!plat && w[1] < 0.02) { const g = auSol(px, py, 0); if (g) w = [g[0], 0, borne(g[2], -2, 2.5)]; }
    const p = { id: libreId(nom), piece: nom, x: borne(w[0], -7, 7), y: borne(w[1], 0, 6.5), z: plat ? 0 : net(w[2]) };
    if (nom === 'dominos') p.n = 6; if (nom === 'gouttiere') { p.longueur = 2; p.pente = 12; }
    const f = MP.pieces[nom], fab = f.fabrique(Object.assign(reglagesDe(p), p), { montage: doc.montage }); if (nom === 'entonnoir' && fab.haut) p.y = Math.max(0, p.y - fab.haut / 2);
    aimanter(p); doc.pieces.push(p); return p;
  }
  function enlever(p) { doc.pieces = doc.pieces.filter((q) => q !== p && q.sous !== p.id && q.id !== p.id); doc.ficelles = doc.ficelles.filter((f) => String(f.de).split('.')[0] !== p.id && String(f.vers).split('.')[0] !== p.id); if (doc.depart === p.id) doc.depart = null; if (sel === p.id) sel = null; }
  const piece = (id) => doc.pieces.find((p) => p.id === id);

  /* ── où est quoi à l'écran ── */
  const COINS = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]];
  function boite(id) {
    let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9;
    for (const o of m.objets) { if (!o.mp || o.mp.piece !== id) continue; const t = o.taille || [0.3, 0.3, 0.3], qx = o.qx, qy = o.qy, qz = o.qz, qw = o.qw;
      for (const c of COINS) { const vx = c[0] * t[0] / 2, vy = c[1] * t[1] / 2, vz = c[2] * t[2] / 2, tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx), e = s.ecran(o.x + vx + qw * tx + qy * tz - qz * ty, o.y + vy + qw * ty + qz * tx - qx * tz, o.z + vz + qw * tz + qx * ty - qy * tx); x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); y0 = Math.min(y0, e.y); y1 = Math.max(y1, e.y); } }
    return x0 > x1 ? null : { x0, y0, x1, y1 };
  }
  function pieceSous(px, py) {
    let best = null, score = 1e12;
    for (const p of doc.pieces) { if (p.sous) continue; const b = boite(p.id); if (!b) continue; const dx = Math.max(b.x0 - px, 0, px - b.x1), dy = Math.max(b.y0 - py, 0, py - b.y1), d = Math.hypot(dx, dy); if (d > 22) continue; const sc = d * 4000 + (b.x1 - b.x0) * (b.y1 - b.y0) - (p.id === sel ? 3000 : 0) + (vis.has(p.id) ? 500 : 0); if (sc < score) { score = sc; best = p; } }
    return best;
  }
  function ficelleSous(px, py) {
    for (const f of doc.ficelles) { const l = m.liens.find((x) => x.id === f.id); if (!l) continue; const pts = [[l.ax, l.ay, l.az], ...(f.par || []), [l.bx, l.by, l.bz]].map(ec);
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, t = borne(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(px - a.x - dx * t, py - a.y - dy * t) < 16) return f; } }
    return null;
  }
  /* les attaches des ficelles : 'piece.nom' → point du monde */
  function attaches() { const L = []; for (const p of doc.pieces) { if (p.sous) continue; const f = fabrique(p, doc.montage); for (const k in f.attaches || {}) { const a = f.attaches[k]; L.push({ nom: p.id + '.' + k, piece: p.id, v: monde(p, a.en) }); } } return L; }

  /* ── les poignées : une ou deux, sur la pièce ── */
  function poignees(p) {
    const r = reglagesDe(p), g = MP.pieces[p.piece].reglages || [], def = (id) => g.find((x) => x.id === id), set = (id, v) => { const d = def(id); if (d) p[id] = net(borne(Math.round(v / d.pas) * d.pas, d.min, d.max)); };
    const P = [], k = sens(p), a = (v) => monde(p, v);
    if (p.piece === 'gouttiere') P.push({ v: a([r.longueur * Math.cos(r.pente * RAD), -r.longueur * Math.sin(r.pente * RAD), 0]), tire: (w) => { const dx = w[0] - p.x, dy = w[1] - p.y; if (Math.abs(dx) > 0.3) p.ry = dx < 0 ? 180 : 0; set('longueur', Math.hypot(dx, dy)); set('pente', Math.atan2(-dy, Math.abs(dx)) / RAD); } });
    else if (p.piece === 'dominos') { P.push({ sol: !plat, v: a([(r.n - 1) * 0.27, 0.62, 0]), tire: (w) => { const dx = w[0] - p.x, dz = plat ? 0 : w[2] - (p.z || 0), l = Math.hypot(dx, dz); if (l < 0.15) return; p.ry = plat ? (dx < 0 ? 180 : 0) : Math.round(Math.atan2(-dz, dx) / RAD / 5) * 5; set('n', l / 0.27 + 1); } }); if (!plat) P.push({ v: a([(r.n - 1) * 0.135, 1.15, 0]), glisse: (dx) => set('courbe', (r.courbe || 0) + dx * 0.6), nom: '↶' }); }
    else if (p.piece === 'balancier') P.push({ v: a([-r.longueur * Math.sin(r.angle * RAD), -r.longueur * Math.cos(r.angle * RAD), 0]), tire: (w) => { const dx = (w[0] - p.x) * k, dy = w[1] - p.y; set('longueur', Math.hypot(dx, dy)); set('angle', Math.atan2(-dx, -dy) / RAD); } });
    else if (p.piece === 'entonnoir') P.push({ v: a([r.largeur / 2, fabrique(p, doc.montage).haut, 0]), tire: (w) => set('largeur', Math.abs(w[0] - p.x) * 2) });
    else if (def('longueur') && p.piece !== 'ciseaux') { const l = r.longueur, centre = /etagere|table|tapis/.test(p.piece); P.push({ v: a([centre ? l / 2 : l, p.piece === 'table' ? r.hauteur : 0.1, 0]), tire: (w) => set('longueur', Math.abs(w[0] - p.x) * (centre ? 2 : 1)) }); if (p.piece === 'chariot' || p.piece === 'wagonnet') P.push({ v: a([l / 2, -0.35, 0]), glisse: (dx, dy) => set('pente', r.pente + dy * 0.12), nom: '∠' }); }
    else if (def('course')) P.push({ v: a([0, -r.course, 0]), tire: (w) => set('course', p.y - w[1]) });
    else { const n = g.filter((x) => x.id !== 'px' && x.id !== 'py').slice(0, 2); n.forEach((d, i) => P.push({ v: a(i ? [-0.55, 0.45, 0] : [0.6, 0.75, 0]), nom: i ? '↕' : '↔', glisse: (dx, dy) => set(d.id, reglagesDe(p)[d.id] + (i ? -dy : dx) / 110 * (d.max - d.min) / 2) })); if (def('px')) P.push({ v: a([r.px, r.py + 0.1, 0]), tire: (w) => { set('px', (w[0] - p.x) * k); set('py', w[1] - p.y); }, nom: 'pédale' }); }
    return P;
  }

  /* ── ficelle : d'un bout à l'autre par des poulies ── */
  function nouer(de, vers) {
    const L = attaches(), A = L.find((x) => x.nom === de), B = L.find((x) => x.nom === vers); if (!A || !B) return null;
    const bas = /dessous|fond/.test(de), h = bas ? Math.max(0.12, Math.min(A.v[1], B.v[1]) - 0.3) : Math.min(6.4, Math.max(A.v[1], B.v[1]) + 1.1);
    const par = Math.abs(A.v[0] - B.v[0]) < 0.4 ? [[net(A.v[0]), net(h), net(A.v[2])]] : [[net(A.v[0]), net(h), net(A.v[2])], [net(B.v[0]), net(h), net(B.v[2])]];
    const o = mode === 'reparer' && (arg.def.ficelles || []).find((x) => x.de === de && x.vers === vers && !doc.ficelles.some((y) => y.id === x.id));
    let i = 1; while (doc.ficelles.some((f) => f.id === 'f' + i)) i++; const f = o ? copie(o) : { id: 'f' + i, de, vers, par, mou: 0.04 }; doc.ficelles.push(f); return f;
  }

  /* ═══ l'habillage ═══ */
  const toile = J.toile(), calque = el('canvas', 'mp-calque', racine), cx = calque.getContext('2d');
  const barre = el('div', 'mp-barre-atelier', racine), bac = el('div', 'mp-bac', racine), panneau = el('div', 'mp-panneau', racine), bulle = el('div', 'mp-bulle', racine), bas = el('div', 'mp-bas-atelier', racine), couche = el('div', 'mp-couche', racine);
  panneau.hidden = true; bulle.hidden = true;
  let tBulle = 0; function dire(t, d) { bulle.textContent = t; bulle.hidden = false; bulle.style.animation = 'none'; void bulle.offsetWidth; bulle.style.animation = ''; tBulle = d || 3.5; }
  const retour = () => J.aller(mode === 'lecon' ? 'accueilAtelier' : mode === 'libre' ? 'accueilAtelier' : 'maison', mode === 'lecon' || mode === 'libre' ? undefined : { piece: arg.def.piece });
  bouton(barre, { icone: 'maison', nom: 'Retour', classe: 'mp-rond', clic: retour });
  const bAn = bouton(barre, { icone: 'annuler', nom: 'Annuler', classe: 'mp-rond', clic: annuler }), bRe = bouton(barre, { icone: 'refaire', nom: 'Refaire', classe: 'mp-rond', clic: retablir });
  const bFic = bouton(barre, { icone: 'ficelle', texte: 'Ficelle', classe: 'mp-plaque', clic: () => { outil = outil && outil.t === 'ficelle' ? null : { t: 'ficelle', de: null }; sel = selF = null; majPanneau(); majOutil(); if (outil && attaches().length < 2) dire('Pose d’abord deux choses à relier : un seau, un poids, une trappe, une cloche…', 6); } });
  if (mode === 'libre' && !doc.base && doc.montage !== 'porte') bouton(barre, { icone: 'ouvrir', texte: 'Le lieu', classe: 'mp-plaque', clic: () => menuLieu() });
  let bBut = null, bSauve = null; if (mode !== 'lecon') { if (!doc.base) bBut = bouton(barre, { icone: 'cible', texte: 'Le but', classe: 'mp-plaque', clic: () => menuBut() }); bSauve = bouton(barre, { icone: 'carnet', texte: 'Garder', classe: 'mp-plaque', clic: () => menuGarder() }); }
  const bVider = mode === 'libre' ? bouton(barre, { icone: 'poubelle', nom: 'Tout enlever', classe: 'mp-rond mp-vider', clic: () => { if (!doc.pieces.length) return; doc.pieces = []; doc.ficelles = []; doc.depart = null; doc.but = null; doc.base = null; doc.cle = null; doc.nom = 'Ma machine'; sel = selF = null; change(); dire('Table rase. La flèche « annuler » la rend.'); } }) : null;
  if (mode === 'reparer') bouton(barre, { icone: 'poubelle', nom: 'Reprendre à zéro', classe: 'mp-rond mp-vider', clic: () => { doc.pieces = doc.pieces.filter((p) => vis.has(p.id)); doc.ficelles = doc.ficelles.filter((f) => vis.has(f.id)); sel = selF = null; change(); } });
  const bEssai = bouton(bas, { icone: 'lecture', texte: mode === 'saboter' ? 'La catastrophe' : 'Essayer', classe: 'mp-plaque mp-grande mp-vert mp-essayer', clic: () => essayer() });
  const bReprise = bouton(bas, { icone: 'annuler', texte: 'Juste avant', nom: 'Reprendre juste avant la panne', classe: 'mp-plaque mp-grande mp-reprise', clic: () => essayer(true) }); bReprise.hidden = true;
  const oublier = () => { if (reprise) { reprise.w.liberer(); reprise = null; } bReprise.hidden = true; };
  function majBarre() { bAn.disabled = annules.length < 2; bRe.disabled = !refaits.length; }
  function majOutil() { bFic.classList.toggle('mp-actif', !!outil && outil.t === 'ficelle'); bac.querySelectorAll('.mp-item').forEach((b) => b.classList.toggle('mp-actif', !!outil && outil.t === 'pose' && b.dataset.p === outil.p)); if (outil && outil.t === 'ficelle') dire('Ce qui tire d’abord. Ce qui est tiré ensuite.', 9); else if (outil && outil.t === 'pose') dire(outil.p === 'dominos' ? 'Trace la file avec ton doigt.' : 'Touche la scène pour la poser.', 6); }

  /* ── le bac ── */
  const onglets = el('div', 'mp-familles', bac), grille = el('div', 'mp-items', bac);
  const familles = () => stock ? [{ nom: 'La réserve', vu: 'cale', p: Object.keys(stock) }] : rangees();
  function majBac() {
    const F = familles(); famille = Math.min(famille, F.length - 1); onglets.style.gridTemplateColumns = 'repeat(' + Math.min(innerHeight < 520 ? 4 : 5, F.length > 5 ? Math.ceil(F.length / 2) : F.length) + ', 1fr)';
    onglets.innerHTML = ''; if (!stock) F.forEach((f, i) => { const b = el('button', 'mp-famille' + (i === famille ? ' mp-actif' : ''), onglets); b.type = 'button'; b.innerHTML = vignette(f.vu); b.title = f.nom; b.setAttribute('aria-label', f.nom); b.addEventListener('click', () => { famille = i; grille.scrollTop = 0; majBac(); U.son('page'); }); });
    const haut = grille.scrollTop; grille.innerHTML = ''; el('b', 'mp-famille-nom', grille, F[famille].nom);
    if (stock && !F[0].p.length) el('p', 'mp-vide', grille, mode === 'lecon' && lecon.montre === 'ficelle' ? 'Ici, il ne manque qu’une ficelle.' : 'Rien à poser. Règle ce qui est là.');
    for (const p of F[famille].p) { if (!posable(p)) continue; const b = el('button', 'mp-item', grille); b.type = 'button'; b.dataset.p = p; b.innerHTML = vignette(p); el('span', null, b, nomDe(p)); if (stock) { const n = reste(p); el('i', null, b, '×' + Math.max(0, n)); b.disabled = n <= 0; } if (outil && outil.p === p) b.classList.add('mp-actif'); prise(b, p); }
    grille.scrollTop = haut;
  }
  /* tirer une pièce hors du bac, ou la toucher puis toucher la scène */
  function prise(b, nom) {
    b.addEventListener('pointerdown', (e) => {
      if (b.disabled || essai) return; const x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let p = null, fini = false;
      const bouger = (ev) => { if (ev.pointerId !== id) return; const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (!p) { const dehors = ev.clientX > bac.getBoundingClientRect().right + 4; if (!(dehors || Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2)) return; if (!pret) return; p = creer(nom, ev.clientX, ev.clientY); if (!p) return finir(); sel = p.id; selF = null; outil = null; majOutil(); refaire(); majPanneau(); commencerDrag(p, ev.clientX, ev.clientY, true); }
        deplacer(ev.clientX, ev.clientY); };
      const finir = () => { fini = true; removeEventListener('pointermove', bouger); removeEventListener('pointerup', lacher); removeEventListener('pointercancel', annule); };
      const lacher = (ev) => { if (ev.pointerId !== id) return; finir(); if (p) { if (ev.clientX < bac.getBoundingClientRect().right) { enlever(p); drag = null; change(); } else lacherDrag(); return; } if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 12) { U.son('prise'); if (outil && outil.p === nom) { const g = marges(); poser(nom, (g.gauche + innerWidth) / 2, innerHeight * 0.55); outil = null; majOutil(); } else { outil = { t: 'pose', p: nom }; sel = selF = null; majPanneau(); majOutil(); } } };
      const annule = (ev) => { if (ev.pointerId !== id) return; finir(); if (p) { enlever(p); drag = null; change(); } };
      addEventListener('pointermove', bouger); addEventListener('pointerup', lacher); addEventListener('pointercancel', annule);
    });
  }
  function poser(nom, px, py) { const p = creer(nom, px, py); if (!p) return; appuyer(p); sel = p.id; selF = null; U.son('pose'); change(); }

  /* ── déplacer : l'image suit, le monde est refait au lâcher ── */
  let drag = null;
  function commencerDrag(p, px, py, neuf) {
    const w = sur(px, py, p.z || 0), lot = m.objets.filter((o) => o.mp && (o.mp.piece === p.id || o.mp.piece === 'sup-' + p.id)).map((o) => ({ o, x: o.x, y: o.y, z: o.z }));
    drag = { p, ox: neuf ? 0 : p.x - w[0], oy: neuf ? 0 : p.y - w[1], x0: p.x, y0: p.y, z0: p.z || 0, lot, bouge: false };
  }
  function deplacer(px, py) {
    if (!drag) return; const p = drag.p; let w = sur(px, py, drag.z0);
    p.x = net(borne(w[0] + drag.ox, -7.5, 7.5)); p.y = net(borne(w[1] + drag.oy, 0, 6.8));
    if (!plat) { p.z = drag.z0; if (w[1] + drag.oy < -0.05) { const g = auSol(px, py, 0); if (g) { p.z = net(borne(g[2], -2, 2.6)); p.x = net(borne(g[0] + drag.ox, -7.5, 7.5)); p.y = 0; } } }
    aimanter(p); drag.bouge = true;
    for (const q of drag.lot) { q.o.x = q.o.x0 = q.x + p.x - drag.x0; q.o.y = q.o.y0 = q.y + p.y - drag.y0; q.o.z = q.o.z0 = q.z + (p.z || 0) - drag.z0; }
  }
  function lacherDrag() { if (!drag) return; const d = drag; drag = null; snap = null; if (!d.bouge) return; aimanter(d.p); appuyer(d.p); U.son('pose'); change(); }

  /* ── le doigt sur la scène ── */
  const doigts = new Map(); let g = null;
  function down(e) {
    if (!pret) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { toile.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
    if (doigts.size > 1) { if (drag) lacherDrag(); g = { t: 'pince' }; return; }
    const px = e.clientX, py = e.clientY; g = { t: 'vue', x: px, y: py, bouge: false };
    if (essai) return;
    if (outil && outil.t === 'ficelle') { let best = null, d = 34; for (const a of attaches()) { const v = ec(a.v), k = Math.hypot(v.x - px, v.y - py); if (k < d && a.piece !== (outil.de || '').split('.')[0]) { d = k; best = a; } } if (best) g.t = 'attache', g.a = best; return; }
    if (outil && outil.t === 'pose') {
      if (outil.p === 'dominos') { const p = creer('dominos', px, py); if (p) { p.n = 2; appuyer(p); sel = p.id; refaire(); g = { t: 'file', p, x: px, y: py, pts: [] }; } return; }
      g.t = 'poser'; return; }
    const p0 = sel && piece(sel);
    if (p0 && !vis.has(sel)) { for (const h of poignees(p0)) { const v = ec(h.v); if (Math.hypot(v.x - px, v.y - py) < 30) { g = { t: 'poignee', h: h.nom || '', i: poignees(p0).findIndex((q) => Math.hypot(ec(q.v).x - px, ec(q.v).y - py) < 30), x: px, y: py, p: p0 }; return; } } }
    if (selF) { const f = doc.ficelles.find((x) => x.id === selF); if (f) for (let i = 0; i < (f.par || []).length; i++) { const v = ec(f.par[i]); if (Math.hypot(v.x - px, v.y - py) < 30) { g = { t: 'poulie', f, i, x: px, y: py }; return; } } }
    const p = pieceSous(px, py);
    if (p) { g = { t: 'piece', p, x: px, y: py, bouge: false }; return; }
    const f = ficelleSous(px, py); if (f) g = { t: 'fil', f, x: px, y: py };
  }
  function move(e) {
    const d = doigts.get(e.pointerId); if (!d || !g) return; const px = e.clientX, py = e.clientY, dx = px - d.x, dy = py - d.y, mpp = cam.l / (innerWidth - marges().gauche);
    if (g.t === 'pince') { if (doigts.size < 2) return; const [a, b] = [...doigts.values()], av = Math.hypot(a.x - b.x, a.y - b.y); d.x = px; d.y = py; const ap = Math.hypot(a.x - b.x, a.y - b.y); cam.l = borne(cam.l * av / Math.max(20, ap), 3, 17); cam.x = borne(cam.x - dx * mpp / 2, -6, 6); cam.y = borne(cam.y + dy * mpp / 2, 0.3, 5.5); camera(); return; }
    d.x = px; d.y = py; if (g.x != null && !g.bouge && Math.hypot(px - g.x, py - g.y) > 8) { g.bouge = true; if (g.t === 'piece') { sel = g.p.id; selF = null; majPanneau(); if (vis.has(sel)) { dire('Celle-là est vissée au mur.'); g.t = 'vue'; } else commencerDrag(g.p, g.x, g.y); } }
    if (!g.bouge) return;
    if (g.t === 'piece') deplacer(px, py);
    else if (g.t === 'vue' || g.t === 'fil') { cam.x = borne(cam.x - dx * mpp, -6, 6); cam.y = borne(cam.y + dy * mpp, 0.3, 5.5); camera(); }
    else if (g.t === 'poignee') { const h = poignees(g.p)[g.i]; if (!h) return; if (h.glisse) { g.ax = (g.ax || 0) + dx; g.ay = (g.ay || 0) + dy; if (Math.abs(g.ax) + Math.abs(g.ay) > 14) { h.glisse(g.ax, g.ay); g.ax = g.ay = 0; g.sale = true; } } else { const w = h.sol ? auSol(px, py, g.p.y + 0.62) || sur(px, py, g.p.z || 0) : sur(px, py, g.p.z || 0), av = JSON.stringify(g.p); h.tire(w); if (av !== JSON.stringify(g.p)) g.sale = true; } if (g.sale) sale = g; }
    else if (g.t === 'poulie') { const w = sur(px, py, g.f.par[g.i][2] || 0); g.f.par[g.i] = [arr(w[0], 0.1), arr(borne(w[1], 0.15, 6.6), 0.1), g.f.par[g.i][2] || 0]; g.sale = true; sale = g; }
    else if (g.t === 'file') { const p = g.p; let w = plat ? sur(px, py, 0) : auSol(px, py, p.y + 0.3) || sur(px, py, p.z || 0); g.pts.push(w); const x = w[0] - p.x, z = plat ? 0 : w[2] - p.z, l = Math.hypot(x, z); if (l < 0.2) return; let ry = plat ? (x < 0 ? 180 : 0) : Math.atan2(-z, x) / RAD, courbe = 0;
        if (!plat && g.pts.length > 5) { const q = g.pts[g.pts.length >> 1], a1 = Math.atan2(-(q[2] - p.z), q[0] - p.x) / RAD; let ec_ = a1 - ry; while (ec_ > 180) ec_ -= 360; while (ec_ < -180) ec_ += 360; if (Math.abs(ec_) > 6 && Math.abs(ec_) < 80) { ry += ec_ * 2; courbe = -ec_ * 4; } }
        const n = borne(Math.round(l / 0.27) + 1, 2, 30); courbe = borne(Math.round(courbe / 15) * 15, -180, 180); ry = Math.round(ry / 5) * 5; if (n !== p.n || ry !== p.ry || courbe !== (p.courbe || 0)) { p.n = n; p.ry = ry; p.courbe = courbe; appuyer(p); g.sale = true; sale = g; } }
  }
  function up(e) {
    if (!doigts.delete(e.pointerId)) return; const q = g; if (!q) return; if (q.t === 'pince') { if (!doigts.size) g = null; return; } g = null; const px = e.clientX, py = e.clientY;
    if (essai) return;
    if (q.t === 'attache') { if (!outil.de) { outil.de = q.a.nom; U.son('prise'); dire('Et maintenant, ce qui est tiré.', 9); } else { const f = nouer(outil.de, q.a.nom); outil = null; majOutil(); if (f) { selF = f.id; sel = null; change(); dire('Nouée. Tire une poulie pour la déplacer.'); } } }
    else if (q.t === 'poser') { if (!q.bouge) { poser(outil.p, px, py); outil = null; majOutil(); } }
    else if (q.t === 'file') { sale = false; outil = null; majOutil(); if (q.p.n <= 2 && !q.pts.length) q.p.n = 6; appuyer(q.p); U.son('pose'); change(); }
    else if (q.t === 'poignee') { sale = false; if (q.bouge) { appuyer(q.p); change(); } }
    else if (q.t === 'poulie') { sale = false; if (q.bouge) change(); }
    else if (q.t === 'piece') { if (drag && px < bac.getBoundingClientRect().right && !stock) { const p = drag.p; drag = null; snap = null; enlever(p); change(); dire('Rangée dans le bac.'); } else if (drag) lacherDrag(); else { sel = q.p.id; selF = null; if (DEPARTS[q.p.piece] === undefined) { /* rien */ } U.son('cran', { v: 0.5 }); majPanneau(); if (vis.has(sel) && !(lecon && lecon.regle === sel)) dire(nomDe(q.p.piece) + ' : vissée. ' + (MP.pieces[q.p.piece].sens || '')); } }
    else if (q.t === 'fil') { if (!q.bouge) { selF = q.f.id; sel = null; majPanneau(); } }
    else if (q.t === 'vue' && !q.bouge) { sel = selF = null; if (outil && outil.t === 'ficelle') { outil = null; majOutil(); bulle.hidden = true; } majPanneau(); }
  }
  const molette = (e) => { if (!pret) return; e.preventDefault(); cam.l = borne(cam.l * Math.exp(e.deltaY * 0.0012), 3, 17); camera(); };
  const touches = (e) => { if (e.target.tagName === 'INPUT') return; if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? retablir() : annuler(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') retablir(); else if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !vis.has(sel)) { enlever(piece(sel)); change(); } };
  toile.addEventListener('pointerdown', down); toile.addEventListener('pointermove', move); toile.addEventListener('pointerup', up); toile.addEventListener('pointercancel', up); toile.addEventListener('wheel', molette, { passive: false }); addEventListener('keydown', touches);

  /* ── la fiche de la pièce choisie ── */
  function majPanneau() {
    panneau.innerHTML = ''; const p = sel && piece(sel), f = selF && doc.ficelles.find((x) => x.id === selF);
    if (essai || (!p && !f) || (p && vis.has(p.id) && !(lecon && lecon.regle === p.id))) { panneau.hidden = true; return; } panneau.hidden = false;
    if (f) { el('b', null, panneau, 'Ficelle'); const r = el('div', 'mp-outils', panneau); if (!vis.has(f.id)) bouton(r, { icone: 'poubelle', nom: 'Défaire', classe: 'mp-rond mp-rouge', clic: () => { doc.ficelles = doc.ficelles.filter((x) => x !== f); selF = null; change(); } }); bouton(r, { icone: 'croix', nom: 'Fermer', classe: 'mp-rond', clic: () => { selF = null; majPanneau(); } }); return; }
    el('b', null, panneau, nomDe(p.piece));
    const regs = (MP.pieces[p.piece].reglages || []).filter((x) => x.id !== 'px' && x.id !== 'py' && x.id !== 'sens' && x.id !== 'sortie' && x.id !== 'croissance' && !(plat && x.id === 'courbe') && (!vis.has(p.id) || x.id === 'seuil')).slice(0, 2);
    for (const d of regs) { const l = el('div', 'mp-reglage', panneau); el('span', null, l, REG[d.id] || d.nom); const change1 = (k) => { const v = reglagesDe(p)[d.id]; const n = net(borne(Math.round((v + k * d.pas) / d.pas) * d.pas, d.min, d.max)); if (n === v) return; p[d.id] = n; appuyer(p); change(); }; bouton(l, { icone: 'moins', nom: (REG[d.id] || d.nom) + ' moins', classe: 'mp-mini', clic: () => change1(-1) }); const v = reglagesDe(p)[d.id]; el('i', null, l, d.id === 'seuil' && d.max <= 1 ? Math.round(v * 100) + ' %' : String(+v.toFixed(2)).replace('.', ',')); bouton(l, { icone: 'plus', nom: (REG[d.id] || d.nom) + ' plus', classe: 'mp-mini', clic: () => change1(1) }); }
    if (vis.has(p.id)) return;
    const r = el('div', 'mp-outils', panneau);
    bouton(r, { icone: 'tourner', nom: 'Tourner', classe: 'mp-rond', clic: () => { p.ry = plat ? (sens(p) > 0 ? 180 : 0) : ((p.ry || 0) + 45) % 360; aimanter(p); appuyer(p); change(); } });
    if (!stock || reste(p.piece) > 0) bouton(r, { icone: 'doubler', nom: 'Dupliquer', classe: 'mp-rond', clic: () => { const q = copie(p); q.id = libreId(p.piece); q.x = net(p.x + 0.7 * sens(p)); q.y = net(Math.min(6.5, p.y + 0.35)); doc.pieces.push(q); aimanter(q); appuyer(q); sel = q.id; change(); } });
    if (!plat) { bouton(r, { icone: 'devant', nom: 'Vers moi', classe: 'mp-rond', clic: () => { p.z = net(Math.min(2.6, (p.z || 0) + 0.3)); appuyer(p); change(); } }); bouton(r, { icone: 'derriere', nom: 'Au fond', classe: 'mp-rond', clic: () => { p.z = net(Math.max(-2, (p.z || 0) - 0.3)); appuyer(p); change(); } }); }
    if (DEPARTS[p.piece] && !doc.base) { const d = departDe(); bouton(r, { icone: 'drapeau', nom: 'Ça commence ici', classe: 'mp-rond' + (d && d.piece === p.id ? ' mp-actif' : ''), clic: () => { doc.depart = p.id; change(); } }); }
    bouton(r, { icone: 'poubelle', nom: 'Jeter', classe: 'mp-rond mp-rouge', clic: () => { enlever(p); change(); } });
  }

  /* ── les menus : se ferment en touchant à côté ── */
  function menu(titre) { couche.innerHTML = ''; const fond = el('div', 'mp-voile', couche), c = el('div', 'mp-carte', fond); el('h2', null, c, titre); fond.addEventListener('click', (e) => { if (e.target === fond) couche.innerHTML = ''; }); return c; }
  const BUTS = [['', 'Rien, juste voir', 'bille'], ['cloche', 'Sonner la cloche', 'cloche'], ['quilles', 'Renverser les quilles', 'quilles'], ['panier', 'Remplir le panier', 'panier']];
  function menuBut() {
    const c = menu('Le but de ta machine'), r = el('div', 'mp-buts', c);
    for (const [k, nom, v] of BUTS) { const b = el('button', 'mp-item' + ((doc.but || '') === k ? ' mp-actif' : ''), r); b.type = 'button'; b.innerHTML = vignette(v); el('span', null, b, nom); b.addEventListener('click', () => { couche.innerHTML = ''; const a = piece('fin'); if (a) enlever(a); doc.but = k || null; if (k) { const p = { id: 'fin', piece: k, x: net(borne(cam.x + cam.l * 0.3, -5, 5.5)), y: k === 'cloche' ? 1 : 0, z: 0 }; if (k === 'quilles') p.n = 2; aimanter(p); doc.pieces.push(p); appuyer(p); sel = 'fin'; } change(); dire(k ? 'Pose le but où tu veux. Amène quelque chose jusqu’à lui.' : 'Pas de but. L’art pour l’art.'); }); }
  }
  function menuLieu() {
    const c = menu('Dans quelle pièce ?'), r = el('div', 'mp-pieces-lieu', c);
    for (const d of lieuxPour(doc.montage)) { const b = el('button', 'mp-onglet mp-b' + (doc.decor === d ? ' mp-actif' : ''), r, PIECES_LIEU[d]); b.type = 'button'; b.addEventListener('click', async () => { couche.innerHTML = ''; if (doc.decor === d) return; doc.decor = d; pret = false; J.attente(true, 'On déménage…', 0.5); await new Promise((q) => setTimeout(q, 40)); if (mort) return; refaire(); if (s.fondDecor && s.fondDecor.pret) await s.fondDecor.pret; J.attente(false); pret = true; brouillon(); }); }
  }
  function menuGarder() {
    const c = menu('Garder la machine'), i = el('input', null, c); i.type = 'text'; i.maxLength = 30; i.value = doc.nom === 'Ma machine' ? '' : doc.nom; i.placeholder = 'Son petit nom'; i.setAttribute('aria-label', 'Nom de la machine');
    const r = el('div', 'mp-rangee', c);
    bouton(r, { icone: 'carnet', texte: 'Garder', classe: 'mp-plaque mp-vert', clic: () => { const ok = sauver(doc, i.value.trim() || 'Ma machine'); brouillon(); couche.innerHTML = ''; dire(ok ? '« ' + doc.nom + ' » est dans tes machines.' : 'La mémoire est fermée : partage-la en fichier.'); } });
    bouton(r, { icone: 'partager', texte: 'Fichier', nom: 'Partager en fichier', classe: 'mp-plaque', clic: () => { doc.nom = i.value.trim() || doc.nom; exporter(doc); couche.innerHTML = ''; } });
  }

  /* ═══ essayer ═══ */
  function essayer(juste) {
    if (!pret || essai) return; if (!juste) oublier(); const d = departDe(); if (!d && !(doc.base && !doc.base.depart)) { dire('Il faut quelque chose qui démarre : une bille, des dominos…', 4); famille = 0; majBac(); bac.classList.remove('mp-secoue'); void bac.offsetWidth; bac.classList.add('mp-secoue'); return; }
    sel = selF = null; outil = null; majOutil(); majPanneau(); couche.innerHTML = ''; bulle.hidden = true;
    essai = { t: 0, lance: false, calme: 0, dernier: null, fini: false, film: !!(doc.base && doc.base.etapes), traces: new Map(), acc: 0, n: 0, sauf: { x: cam.x, y: cam.y, l: cam.l }, reussi: false };
    racine.classList.add('mp-essai'); fantome = null; trace = []; croix = null;
    if (!essai.film) { let x0 = 9, x1 = -9, y1 = 1.6; for (const o of m.objets) { if (!o.mp || !o.mp.piece) continue; const t = o.taille || [0.5, 0.5, 0.5], r = Math.max(t[0], t[2]) / 2; x0 = Math.min(x0, o.x - r); x1 = Math.max(x1, o.x + r); y1 = Math.max(y1, o.y + t[1] / 2); }
      x0 -= 0.7; x1 += 0.7; cam.x = (x0 + x1) / 2; cam.l = borne(Math.max(x1 - x0, (y1 + 1.1) * innerWidth / innerHeight), 5.5, 15); cam.y = Math.max(cam.l * innerHeight / innerWidth / 2 - 0.55, (y1 - 0.3) / 2); }
    let suite = null; if (juste && reprise) try { suite = MP.reprendre(construire(), reprise.w, reprise.etape); } catch (x) { console.warn(x.message); }
    if (suite) { const v = m; m = suite; J.m = m; monde3D(m); if (v) v.liberer(); camera(); oublier(); essai.lance = true; essai.t = 0.6; } else { oublier(); refaire(); }
    U.son('levier');
    const bar = el('div', 'mp-bas mp-bas-essai', couche); bouton(bar, { icone: 'marteau', texte: 'Corriger', classe: 'mp-plaque mp-grande', clic: () => finEssai() }); bouton(bar, { icone: 'encore', texte: 'Encore', classe: 'mp-plaque mp-grande', clic: () => { finEssai(true); essayer(); } });
    bouton(bar, { icone: 'tortue', nom: 'Ralenti', classe: 'mp-rond', clic: (e, b) => { if (essai) { essai.lent = !essai.lent; b.classList.toggle('mp-actif', essai.lent); } } });
  }
  function finEssai(silence) {
    if (!essai) return; U.sonMachine('taire'); const e = essai; essai = null; if (!silence && e.film && e.etapePanne > 0 && !(doc.base && doc.base.sansFin)) { reprise = { w: m, etape: e.etapePanne - 1 }; m = null; bReprise.hidden = false; } couche.innerHTML = ''; racine.classList.remove('mp-essai'); cam.x = e.sauf.x; cam.y = e.sauf.y; cam.l = e.sauf.l;
    trace = [...e.traces.values()].filter((t) => t.long > 0.4); if (!e.reussi && e.dernier) croix = e.dernier; refaire(); majPanneau(); if (!silence && croix) dire('La croix : c’est là que ça s’est arrêté.', 5);
  }
  /* ce qui bouge laisse des points ; le dernier à bouger dit où ça s'arrête */
  function suivreTraces(w, T) {
    let vmax = 0.35, o1 = null;
    for (const o of w.objets) { if (o.fixe || o.mort || o.debris || (o.mp && (o.mp.tenu || o.mp.decor))) continue; const v = Math.hypot(o.vx, o.vy, o.vz); if (v > vmax) { vmax = v; o1 = o; }
      if (o.type !== 'mp-bille' && o.type !== 'mp-boule' && o.type !== 'mp-wagonnet' && o.type !== 'mp-chariot') continue; let t = T.get(o.id); if (!t) T.set(o.id, t = { p: [[o.x, o.y, o.z]], long: 0 }); const a = t.p[t.p.length - 1], d = Math.hypot(o.x - a[0], o.y - a[1], o.z - a[2]); if (d > 0.14 && o.y > -0.4 && t.p.length < 220) { t.p.push([o.x, o.y, o.z]); t.long += d; } }
    return o1;
  }
  const reussite = (w) => {
    if (doc.base) return w.reussi || (!w.but.total && (w.machine.etapes || []).length > 0 && w.etape >= w.machine.etapes.length);
    if (doc.but === 'cloche') return w.evenements.some((e) => e.type === 'sonne' && String(e.id || '').indexOf('fin.') === 0);
    if (doc.but === 'quilles') return w.objets.some((o) => String(o.id).indexOf('fin.') === 0 && 1 - 2 * (o.qx * o.qx + o.qz * o.qz) < 0.6);
    if (doc.but === 'panier') { const p = w.parId.get('fin.panier'); return !!p && w.objets.some((o) => (o.type === 'mp-bille' || o.type === 'mp-boule') && Math.abs(o.x - p.x) < 0.33 && Math.abs(o.z - p.z) < 0.3 && o.y < p.y + 0.2 && o.y > p.y - 0.25); }
    return false;
  };
  function verdict(ok) {
    const e = essai; e.fini = true; e.reussi = ok; const b0 = couche.querySelector('.mp-bas-essai'); if (b0) b0.hidden = true; const c = el('div', 'mp-carte mp-fin mp-verdict' + (ok ? '' : ' mp-rate'), couche);
    const sab = mode === 'saboter';
    el('h2', null, c, sab ? (ok ? 'RATÉ !' : 'CATASTROPHE !') : ok ? 'ÇA MARCHE !' : e.panne ? 'PANNE !' : 'ET PUIS… RIEN.');
    const panne = e.panne ? '« ' + e.panne + ' » n’est pas arrivé.' : null;
    el('p', null, c, sab ? (ok ? 'Elle marche encore. Vexant.' : 'Beau travail. L’oie prend des notes.') : ok ? (lecon ? lecon.question : mode === 'reparer' ? (doc.base.bravo || 'Réparée.') : 'Un geste de deux secondes, remplacé par une œuvre.') : panne || (lecon ? lecon.indices[1] : 'Regarde la croix : il manque de la route après.'));
    const r = el('div', 'mp-rangee', c);
    bouton(r, { icone: 'marteau', texte: ok && !sab ? 'Continuer' : 'Corriger', classe: 'mp-plaque' + (ok ? '' : ' mp-vert'), clic: () => finEssai() });
    if (ok && mode === 'libre') bouton(r, { icone: 'carnet', texte: 'Garder', classe: 'mp-plaque mp-vert', clic: () => { finEssai(true); menuGarder(); } });
    if (ok && lecon) { const i = MP.lecons.indexOf(lecon), suite = MP.lecons[i + 1]; const f = U.lire('lecons', {}); f[lecon.id] = 1; U.garder('lecons', f); bouton(r, { icone: 'lecture', texte: suite ? 'La suivante' : 'À toi', classe: 'mp-plaque mp-vert', clic: () => suite ? J.aller('atelier', { mode: 'lecon', lecon: suite }) : J.aller('accueilAtelier') }); }
    U.son(ok !== sab ? 'gagne' : 'perdu');
  }

  /* ═══ l'image ═══ */
  function pasFantome() {
    if (!fantome) return; const t0 = performance.now(), f = fantome;
    while (performance.now() - t0 < 5 && f.n < 420) { f.w.pas(); f.n++; if (f.n % 3 === 0) suivreTraces(f.w, f.traces); if (f.n % 30 === 0 && f.n > 60) { f.calme = f.w._agite() ? 0 : f.calme + 1; if (f.calme > 2) f.n = 420; } }
    if (f.n >= 420) { trace = [...f.traces.values()].filter((t) => t.long > 0.35); f.w.liberer(); fantome = null; }
  }
  function lancerFantome() { if (fantome) { fantome.w.liberer(); fantome = null; } if (!departDe() || mode === 'reparer' || mode === 'saboter' || mode === 'lecon') return; try { const w = MP.monter(construire(), 1, { photos: false }); w.lancer(); fantome = { w, n: 0, calme: 0, traces: new Map() }; } catch (e) { /* pas de fantôme */ } }
  function dessinerCalque(dt) {
    const W = innerWidth, Ht = innerHeight, d = Math.min(2, devicePixelRatio || 1); if (calque.width !== Math.round(W * d) || calque.height !== Math.round(Ht * d)) { calque.width = Math.round(W * d); calque.height = Math.round(Ht * d); } cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, W, Ht); if (!pret) return;
    const rond = (x, y, r, fond, bord, l) => { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = fond; cx.fill(); cx.lineWidth = l || 3; cx.strokeStyle = bord || '#241611'; cx.stroke(); };
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (essai) return;
    /* la trajectoire prévue, en pointillés */
    for (const t of trace) { cx.beginPath(); t.p.forEach((p, i) => { const v = ec(p); i ? cx.lineTo(v.x, v.y) : cx.moveTo(v.x, v.y); }); cx.setLineDash([0.1, 13]); cx.lineWidth = 9; cx.strokeStyle = 'rgba(36,22,17,.75)'; cx.stroke(); cx.lineWidth = 5; cx.strokeStyle = '#fff6da'; cx.stroke(); cx.setLineDash([]); const v = ec(t.p[t.p.length - 1]); rond(v.x, v.y, 7, 'rgba(255,246,218,.5)'); }
    if (croix) { const v = ec(croix); for (const [c, l] of [['#241611', 11], ['#e0442f', 6]]) { cx.strokeStyle = c; cx.lineWidth = l; cx.beginPath(); cx.moveTo(v.x - 13, v.y - 13); cx.lineTo(v.x + 13, v.y + 13); cx.moveTo(v.x + 13, v.y - 13); cx.lineTo(v.x - 13, v.y + 13); cx.stroke(); } }
    const dep = departDe(); if (dep) { const q = piece(dep.objet.split('.')[0]), b = q && boite(q.id); if (b) { const x = (b.x0 + Math.min(b.x1, b.x0 + 40)) / 2, y = Math.max(70, b.y0 - 8) + Math.sin(performance.now() / 260) * 3; cx.lineWidth = 4; cx.strokeStyle = '#241611'; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, y - 34); cx.stroke(); cx.beginPath(); cx.moveTo(x, y - 34); cx.lineTo(x + 26, y - 27); cx.lineTo(x, y - 18); cx.closePath(); cx.fillStyle = '#e0442f'; cx.fill(); cx.stroke(); } }
    if (piece('fin')) { const b = boite('fin'); if (b) { const x = (b.x0 + b.x1) / 2, y = b.y0 - 16 + Math.sin(performance.now() / 300) * 3; cx.font = '24px Bangers, sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 6; cx.strokeStyle = '#241611'; cx.strokeText('LE BUT', x, y); cx.fillStyle = '#ffd23c'; cx.fillText('LE BUT', x, y); } }
    if (outil && outil.t === 'ficelle') for (const a of attaches()) { if (outil.de && a.piece === outil.de.split('.')[0]) continue; const v = ec(a.v); rond(v.x, v.y, 13, 'rgba(255,210,60,.92)'); rond(v.x, v.y, 4, '#241611'); }
    if (outil && outil.de) { const a = attaches().find((x) => x.nom === outil.de); if (a) { const v = ec(a.v); rond(v.x, v.y, 17, '#e0442f'); cx.fillStyle = '#fff'; cx.font = '18px Bangers'; cx.textAlign = 'center'; cx.fillText('1', v.x, v.y + 6); } }
    const p = sel && piece(sel);
    if (p && !(g && g.t === 'file')) { const b = boite(p.id); if (b) { cx.setLineDash([11, 9]); cx.lineWidth = 5; cx.strokeStyle = '#241611'; cx.strokeRect(b.x0 - 7, b.y0 - 7, b.x1 - b.x0 + 14, b.y1 - b.y0 + 14); cx.lineWidth = 2.5; cx.strokeStyle = vis.has(p.id) ? '#ffd23c' : '#fff6da'; cx.strokeRect(b.x0 - 7, b.y0 - 7, b.x1 - b.x0 + 14, b.y1 - b.y0 + 14); cx.setLineDash([]); }
      if (!drag && (!vis.has(p.id))) for (const h of poignees(p)) { const v = ec(h.v); rond(v.x, v.y, 17, '#ffd23c'); rond(v.x, v.y, 6, '#b8562f', '#241611', 2); if (h.nom) { cx.font = '16px "Lilita One"'; cx.textAlign = 'center'; cx.lineWidth = 4; cx.strokeStyle = '#241611'; cx.strokeText(h.nom, v.x, v.y - 22); cx.fillStyle = '#fff6da'; cx.fillText(h.nom, v.x, v.y - 22); } } }
    if (selF) { const f = doc.ficelles.find((x) => x.id === selF); if (f && !vis.has(f.id)) for (const q of f.par || []) { const v = ec(q); rond(v.x, v.y, 18, 'rgba(255,210,60,.85)'); rond(v.x, v.y, 5, '#241611'); } }
    if (snap && drag) { const v = ec(snap), r = 16 + Math.sin(performance.now() / 90) * 3; cx.strokeStyle = '#241611'; cx.fillStyle = '#ffd23c'; cx.lineWidth = 3; cx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, k = i % 2 ? r * 0.42 : r; cx.lineTo(v.x + Math.cos(a) * k, v.y + Math.sin(a) * k); } cx.closePath(); cx.fill(); cx.stroke(); }
    /* la main qui montre, dans les leçons et sur la table vide */
    if (lecon && doc.pieces.length === lecon.pieces.length && doc.ficelles.length === (lecon.ficelles || []).length && !outil && !sel && !drag && !trace.length) {
      let a = null, b = null; if (lecon.montre === 'gouttiere') { const it = bac.querySelector('[data-p="gouttiere"]'); if (it) { const q = it.getBoundingClientRect(); a = { x: q.left + q.width / 2, y: q.top + q.height / 2 }; b = ec([-3, 3.4, 0]); } } else if (lecon.montre === 'ficelle') { const q = bFic.getBoundingClientRect(); a = { x: q.left + 30, y: q.bottom + 10 }; b = ec([-3.2, 2.95, 0]); } else { a = ec([-1.6, 1.6, 0]); b = ec([-2.6, 2.85, 0]); }
      if (a && b) { const k = (performance.now() / 1700) % 1, u = k < 0.75 ? Math.pow(k / 0.75, 2) * (3 - 2 * k / 0.75) : 1, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u; rond(x, y, 16, 'rgba(255,217,173,.95)'); rond(x, y, 26 + (u === 1 ? (k - 0.75) * 60 : 0), 'rgba(0,0,0,0)', '#fff6da', 3); } }
  }

  /* ═══ départ ═══ */
  (async function () {
    await FC.pret; if (mort) return;
    if (doc.base && doc.base.pieces) { const w = MP.monter(MP.copie(doc.base), 1, { photos: false }), L = MP.largeur(doc.base, w); w.liberer(); cam.x = (L.x0 + L.x1) / 2; cam.l = borne(Math.max(L.x1 - L.x0 + 1.4, (L.y1 + 1) * (innerWidth - marges().gauche) / (innerHeight - marges().haut)), 8, 17); cam.y = L.y1 / 2; }
    else { const petit = innerHeight < 520; cam.x = 0; cam.y = plat ? 2.5 : 1.9; cam.l = petit ? 13 : 11.2; }
    vueDef = { x: cam.x, y: cam.y, z: 0, l: cam.l, h: cam.l * (innerHeight) / innerWidth, lacet: 0, tangage: plat ? 0.012 : 0.1 };
    MP.roles['atelier-libre'] = { oie: { x: -7.4, y: 0, z: 0.4, ry: 40, taille: 0.85, siege: 1, table: [-1.18, 0.34], fond: 'the' } }; MP.roles['atelier-mur'] = { oie: null }; MP.roles['atelier-porte'] = { oie: { x: 7.6, y: -0.6, z: 1, ry: -38, taille: 0.9, fond: 'debout' } };
    s = J.scene(); s.sansFiger = true; s.marge(marges());
    const w = MP.monter(construire(), 1, { photos: false }); await J.charger3D(w.machine, w); if (mort) { w.liberer(); return; }
    m = w; J.m = m; camera(); toile.style.visibility = 'visible'; pret = true; noter(); majBac(); majBarre(); fantomeDans = 0.6;
    if (lecon) dire(lecon.indices[0], 12);
    else if (mode === 'reparer') dire('Il manque des pièces. Essaie d’abord : tu verras où.', 8);
    else if (mode === 'saboter') menuSabotage();
    else if (!doc.pieces.length) dire('Prends des dominos, trace une file, puis « Essayer ».', 9);
    if (arg.essai) essayer();
  })();
  function menuSabotage() {
    const c = menu('Saboter'); el('p', null, c, 'Une seule petite chose.'); const r = el('div', 'mp-promesses', c);
    (arg.def.saboter || []).forEach((q, i) => { const b = el('button', 'mp-promesse', r, '« ' + q.promesse + ' »'); b.type = 'button'; b.addEventListener('click', () => { couche.innerHTML = ''; const v = MP.sabotee(arg.def, i); doc.pieces = copie(v.pieces); sel = q.deplacer; change(); dire('C’est fait. Lance la catastrophe.', 8); }); });
    bouton(c, { icone: 'main', texte: 'Je déplace moi-même', classe: 'mp-plaque', clic: () => { couche.innerHTML = ''; dire('Déplace ce que tu veux, puis lance.', 7); } });
  }

  return {
    image(dt) {
      if (!pret) return;
      if (tBulle > 0) { tBulle -= dt; if (tBulle <= 0) bulle.hidden = true; }
      if (sale && performance.now() - refaitA > Math.min(700, Math.max(130, coute * 2.5))) { const q = sale; sale = false; const garderSel = sel; refaire(); sel = garderSel; if (q.sale) q.sale = false; fantome = null; fantomeDans = 0.5; trace = []; if (q.t === 'poignee') majPanneau(); }
      if (essai) {
        const e = essai; e.t += dt; if (!e.lance && e.t > 0.5) { m.lancer(); e.lance = true; U.sonMachine('lancer', m); }
        e.acc += Math.min(dt, 0.1) * (e.lent ? 0.28 : e.film ? s.ralenti || 1 : 1); let n = 0, ok = false;
        while (e.acc >= H && n++ < 8) { m.pas(); for (const ev of m.evenements) { s.evenement(ev); U.sonEvenement(ev, m); } if (e.lance) { e.n++; if (e.n % 3 === 0) { const o = suivreTraces(m, e.traces); if (o) e.dernier = [o.x, o.y, o.z]; } if (!e.fini && reussite(m)) ok = true; } e.acc -= H; } if (e.acc >= H) e.acc = 0;
        if (e.film) s.suivre(m, dt); else { s.ralenti = 1; camera(); }
        if (e.lance) U.sonMachine('image', m, dt, e.lent ? 0.3 : e.film ? s.ralenti || 1 : 1);
        s.dessiner(borne(e.acc / H, 0, 1), dt * (e.lent ? 0.3 : 1));
        if (e.lance && !e.fini) {
          if (ok) e.gagne = e.gagne || 0.001;
          if (!e.gagne && e.t > (e.film ? 120 : 30)) verdict(false); /* une bille peut rouler sans fin : on tranche */
          else if (e.gagne) { e.gagne += dt; if (e.gagne > (e.film ? 4.5 : 1.6)) verdict(true); }
          else if (m.panne && e.film) { e.calme += dt; if (e.calme > 2.2) { e.panne = m.panne.indice; e.etapePanne = m.panne.etape; e.dernier = [m.panne.x, m.panne.y, m.panne.z]; verdict(false); } }
          else if (e.t > 1.6) { e.calme = m._agite() ? 0 : e.calme + dt; if (e.calme > (e.film ? 8 : 1.8)) { if (doc.but || doc.base) verdict(false); else { e.fini = true; croix = null; e.reussi = true; dire('Terminé. Ajoute-lui un but, ou rallonge-la.', 5); } } }
        }
      } else {
        if (fantomeDans > 0) { fantomeDans -= dt; if (fantomeDans <= 0) lancerFantome(); } pasFantome();
        s.dessiner(1, dt);
      }
      dessinerCalque(dt);
    },
    taille() { if (s) { s.taille(innerWidth, innerHeight); camera(); } },
    quitter() { mort = true; J.attente(false); brouillon(); oublier(); toile.removeEventListener('pointerdown', down); toile.removeEventListener('pointermove', move); toile.removeEventListener('pointerup', up); toile.removeEventListener('pointercancel', up); toile.removeEventListener('wheel', molette); removeEventListener('keydown', touches); if (fantome) fantome.w.liberer(); if (m) m.liberer(); m = null; fantome = null; if (s) { s.sansFiger = false; s.marge({ haut: 0, bas: 0, gauche: 0, droite: 0 }); } U.sonMachine('taire'); },
    /* pour les essais */
    A: { get doc() { return doc; }, get m() { return m; }, get essai() { return essai; }, get pret() { return pret; }, poser, essayer, finEssai, annuler, retablir, ecran: (v) => ec(v), nouer: (a, b) => { const f = nouer(a, b); if (f) change(); return f; }, choisir: (id) => { sel = id; selF = null; majPanneau(); }, ajouter: (p) => { doc.pieces.push(p); change(); }, change }
  };
};
MP.atelierOutils = { DEPARTS, FAMILLES, vignette, importer, ports };
})();
