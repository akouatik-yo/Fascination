/* Paillasse & Compagnie · pc-plan.js : la pièce meublée. Données pures (marche dans Node) + une ébauche en volumes de chaque modèle.
 *
 *  PC.PLAN.modeles[id] = { auteur:'D1'|'D2'|'D3', forme, l, h, p (cm), couleurs:[…], tri (budget de triangles), reprise (id du Grenier, ou null), mur, anime }
 *  PC.PLAN.poses = [{ id, modele, x, y, z, ry, ech, v (variante de couleur), lot }]   y = dessous de l'objet (centre pour les cadres de mur)
 *  PC.PLAN.ebauche(f, modele, v) : dessine l'objet, posé à l'origine et tourné vers +z, avec GR.forme(). Verre : forme 'verre…', NE passe PAS par là (voir PC.PLAN.profilVerre).
 *  Un auteur remplace une ébauche en déclarant PC.decor[id] = (f, v) => … dans son fichier : la pièce est pleine dès la première minute, puis s'affine objet par objet.
 *  PC.PLAN.cartes : papiers et objets peints, découpés · .etiquettes : image de chaque flacon · .creatures : bocaux, plante, moisissure du repaire
 *  Rien ici n'est un nombre magique du rendu : on déplace un objet en changeant sa pose, tout suit.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, PI = Math.PI, M = {}, P = [];
const hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* couleurs relevées sur les images de conception (labo-0 à labo-2) */
const LAITON = '#c9973f', CUIVRE = '#b8683c', BOIS = '#b07b45', CLAIR = '#cf9f63', SOMBRE = '#7d5233', EMAIL = '#4f7a63', CREME = '#ded5bb', FONTE = '#35323c', BLANC = '#dedbd0', ENDUIT = '#ddd0b2', FER = '#4f5b60';

/* ═════════ 1. le catalogue : id  auteur  forme  l h p  couleurs  triangles  [reprise du Grenier] ═════════ */
const cat = (auteur, texte) => { for (const ligne of texte.trim().split('\n')) { const [id, forme, dims, c, tri, opt] = ligne.trim().split(/\s+/), [l, h, p] = dims.split('x').map(Number); M[id] = { id, auteur, forme, l, h, p, couleurs: c.split(','), tri: +tri, reprise: opt && opt.startsWith('gr:') ? opt.slice(3) : null, mur: /^cadre/.test(forme), anime: opt === 'anime' }; } };

/* D1 : le bois, la bibliothèque, la première rangée de la galerie (les étagères des murs sont PEINTES) */
cat('D1', `
livres-rang        livres    34x26x20   #a83a2c,#2f6f8a,#c9a24a,#4c6b45,#6a4a7a   260 gr:livres
livres-pile        pile      26x18x20   #a83a2c,#2f6f8a,#c9a24a,#4c6b45   140
livre-ouvert       plat      34x3x24    #efe6cf,#e6d7b0   90
registre           boite     22x30x5    #6a3a2a,#2f4f5a,#7a6a3a   60
rouleaux           fagot     26x20x24   #e6d7b0,#d8c48f,#cfe0d8   160
pot-pharmacie      pot       11x19x11   #ded5bb,#8fb4c0,#c9d8c0,#d8b0a0   220
pot-gres           pot       13x16x13   #a87850,#7f8a80,#8f5f3f   180
boite-fer          boite     14x18x10   #a83a2c,#2f6f8a,#c9a24a,#3f7f78   60
boite-bois         tiroir    22x12x16   #b8743f,#96592f,#d9a066   70
casier-lames       casier    36x26x18   #96592f,#d9a066   380
coquille-nautile   spirale   15x13x7    #e8c8a0,#f0e0c8   240
crane-oiseau       crane     14x9x8     #ece2c8   200
crane-platre       crane     17x24x20   #e6e0d0   380
ardoise            cadre-image    76x56x4 #34433d   60
globe-terrestre    globe     26x36x26   #4f9ac0,#c9a86a   420
sphere-armillaire  anneaux   30x40x30   #d9a63e   520 anime
theodolite         lunette   20x34x20   #d9a63e,#35323c   360
metronome          pyramide  12x22x12   #96592f   140 anime
sablier            sablier   10x20x10   #b8743f,#d9a63e   300 gr:sablier
reveil             cadran    12x13x6    #a83a2c,#d9a63e,#3f7f78   200 gr:reveil
phonographe        pavillon  34x46x34   #d9a63e,#a83a2c   480 gr:phono
radio-bois         radio     40x28x20   #96592f   300 anime
lanterne-magique   lanterne  24x32x34   #35323c,#a83a2c   320
longue-vue         lunette   14x120x60  #d9a63e   420
jumelles           jumelles  16x9x14    #35323c,#96592f   180
loupe-main         loupe     10x2x24    #d9a63e   100
moulage-main       main      14x26x10   #e6e0d0   240
squelette-main     main      16x30x8    #ece2c8   260
maquette-coeur     coeur     16x24x14   #c8503c   240
maquette-molecule  molecule  24x26x24   #c8503c,#35323c   260
maquette-bateau    bateau    44x38x12   #96592f   420
masque-escrime     dome      22x28x20   #5a5f66   200
casque-scaphandre  dome      34x38x34   #c8733f   620
lierre             lierre    40x120x8   #4f8a4a,#6aa55a   420 anime
`);

/* D2 : les paillasses, le sol, le plafond, les plantes ; et la réserve de la cuisine et de l'îlot */
cat('D2', `
faience-ilot       rien      216x92x78  #d6d3c6   900
tiroirs-ilot       tiroirs   206x72x3   #b98249   900
evier              evier     30x14x44   #d6d3c6   260 anime
robinet            col       14x34x18   #d9a63e   260
robinet-gaz        col       8x9x8      #d9a63e   140
bec-laiton         bec       10x18x10   #d9a63e   320
trepied            trepied   14x20x14   #35323c   160
support-noix       support   18x58x14   #35323c,#d9a63e   300
portoir            portoir   28x9x8     #b8743f,#d9a066   180
balance-trebuchet  balance   34x36x18   #d9a63e,#96592f   620 anime
mortier            bol       14x10x14   #d6d3c6,#8f8478   180
creusets           bol       12x9x12    #a89a88,#6a625a   160
pot-outils         gerbe     10x26x10   #8f5f3f,#3f7f78   220
pot-pinceaux       gerbe     9x24x9     #d6d3c6   220
pinces-bois        gerbe     8x18x8     #b8743f   140
entonnoir-email    cone      16x17x16   #3f7f78,#d6d3c6   120
passoire           bol       22x9x22    #3f7f78   160
plateau-email      plat      34x3x24    #d6d3c6,#8fb4c0   50
coupelles          escalier  22x4x8     #d6d3c6   160
eponge             boite     10x4x7     #e6c25a   30
torchon            drap      24x30x3    #a83a2c,#2f6f8a   60 anime
tasse-the          tasse     12x9x9     #8fb4c0   260 anime
theiere            pot       22x17x14   #3f7f78   420 gr:theiere
soucoupe-biscuits  plat      16x4x16    #d6d3c6   160
carnet             plat      18x2x24    #2f4f5a,#a83a2c,#c9a24a   60
feuilles-eparses   feuilles  30x1x24    #efe6cf   40
crayons            fagot     3x2x18     #e6c25a,#a83a2c   60
lunettes-labo      jumelles  18x6x8     #96592f   160
lampe-architecte   lampe     40x62x24   #3f7f78,#a83a2c   380
lampe-petrole      lampe-huile 14x34x14 #d9a63e   300
pile-volta         escalier-rond 10x26x10 #c8733f,#8f9aa0   240
centrifugeuse      machine   26x30x26   #3f7f78   380
agitateur          boite     18x9x20    #ded5bb   160
bouilloire         pot       22x20x18   #c8733f   300
bonbonne-gaz       bonbonne  26x92x26   #3f7f78,#a83a2c   260
extincteur         bonbonne  16x52x16   #a83a2c   240
boite-lames        boite     16x5x20    #96592f,#3f7f78,#a83a2c   50
cloche-support     disque    22x4x22    #7c4a2c   70
tabouret           tabouret  36x62x36   #96592f,#35323c   260 anime
fauteuil           fauteuil  90x96x86   #4f7f5a   900 gr:fauteuil
malle              boite     92x62x54   #3f7f78   420 gr:malle
valises            valises   62x48x45   #d98b3a,#4f8fa8,#b8506a   640 gr:valises
caisse-paille      caisse    56x38x44   #d9a066   260
caisse-fermee      caisse    48x36x40   #b8743f,#d9a066   160
cartons            caisse    60x46x50   #cf9f66   300 gr:cartons
corbeille          corbeille 28x32x28   #96592f   220
panier             corbeille 40x22x32   #d9a066   220
tapis              tapis     250x1x140  #a83a2c,#2f5f78   500
cables             cable     160x2x90   #35323c   300
rouleau-cable      roue      40x40x12   #35323c   260
seau               cone      28x28x28   #8f9aa0   110
balai              balai     12x140x10  #d9a066   100
parapluies         gerbe     26x80x26   #35323c,#a83a2c   260
patere-blouse      blouse    50x120x16  #e6e2d6   360 anime
corde-panier       corde     30x120x24  #d9a066   260 anime
squelette-baleine  baleine   200x54x60  #ece2c8   1900 anime
planetaire         planetes  120x70x120 #d9a63e   1500 anime
herbes-sechees     bouquet   16x34x12   #8fa05a,#a88ab0,#c9a24a   140 anime
guirlande-bulbes   guirlande 180x24x4   #e6c25a   420
fougere-pendue     pendue    56x62x56   #4f8a4a,#6aa55a   640 anime
fougere-pot        plante    52x56x52   #4f8a4a,#5f9a4f   560 anime
monstera           plante-large 60x90x60 #3f7f4a   620 anime
cactus             cactus    12x20x12   #5f9a5f,#7aa86a   160
plante-grasse      rosette   14x12x14   #7fb08a,#9ac0a0   200
orchidee           orchidee  18x44x16   #d88ab0,#f0e0e8   260 anime
plante-carnivore   gerbe     16x26x16   #7aa84a,#c8506a   300 anime
semis              casier    40x9x26    #a87850,#6aa55a   320
citronnier         arbuste   60x130x60  #4f8a4a   900 anime
arrosoir           arrosoir  34x30x16   #3f7f78,#c8733f   220
`);

/* structure et grands meubles : D1 les bâtit ; machines : B, C, E (ici, leur encombrement juste, pour composer) */
cat('D1', `
classeur-vert      classeur  40x125x40  #6f8a78   380
bibliotheque-pivot biblio    110x206x36 #7d5233   1400 anime
porte-battant      porte     86x203x5   #9a6a3c   360
commode-droite     commode   114x78x46   #a8713f   420
echelle-galerie    echelle   50x240x74  #8a5a34   340
rambarde           rampe     100x85x5   #9a6a3c   520
console-bois       equerre   8x62x62    #8a5a34   60
rebord-plantes     plat      28x4x410   #a8713f   60
chaine-poulie      chaine    22x150x12  #35323c   420 anime
`);
cat('D2', `
siege-roulettes    siege     48x86x50   #a85a3c   620 anime
marchepied         marchepied 50x46x44  #b07b45   260
coffre-ouvert      coffre    52x40x40   #b07b45   320
bonbonne-brune     bonbonne  18x44x18   #8a4a2a   200
barre-torchon      barre     64x34x8    #c9973f   200 anime
affiche-roulee     fagot     22x44x22   #e6dcc0   120
globe-petit        globe     18x26x18   #c9a86a   300
`);
cat('machine', `
m-loupe      micro     22x38x26   #4f7a63,#c9973f   9000
m-droit      micro     20x34x26   #c9973f,#35323c   12000
m-inverse    micro     30x45x36   #d8d5c8,#5a5f66   12000
m-meb        console   78x118x70  #d6d0b8,#8f9a94   12000
m-met        colonne   86x205x70  #d6d0b8,#a9b2ad   12000
m-etuve      etuve     110x195x70 #c9ccc4,#e0a848   9000
m-hotte      hotte     90x150x85  #a9b4b2,#a8713f   3000
`);

/* le verre : profils tournés, transparents (CONTRAT § 3.6), réunis en UN lot de verre pour tout le décor */
const V = PC.PLAN_VERRES = { ballon: [9, 24], erlen: [8, 19], becher: [6, 13], flacon: [4, 13], 'flacon-haut': [3.4, 19], bocal: [7, 20], cloche: [13, 26], tube: [1, 12], eprouvette: [2.6, 30], dame: [15, 34], serpentin: [4, 36], cornue: [9, 18] };
for (const k in V) M['v-' + k] = { id: 'v-' + k, auteur: 'C', forme: 'verre-' + k, l: V[k][0] * 2, h: V[k][1], p: V[k][0] * 2, couleurs: ['#ffffff'], tri: 700, reprise: null, mur: false, anime: false };
/* le contour d'un verre : [[rayon, y]…] de bas en haut (échelle 1 = taille du catalogue) */
const profilVerre = (k) => { const [r, h] = V[k], a = []; if (k === 'ballon' || k === 'dame' || k === 'cornue') { a.push([0, 0], [r * .45, 0]); for (let i = 1; i <= 12; i++) { const y = r * 1.9 * i / 12, d = y - r; a.push([Math.max(Math.sqrt(Math.max(0, r * r - d * d)), y > r ? r * .26 : r * .45), y]); } a.push([r * .26, h - .4], [r * .32, h]); } else if (k === 'erlen') a.push([0, 0], [r * .95, 0], [r, .6], [r * .3, h * .72], [r * .3, h - .4], [r * .38, h]); else if (/flacon/.test(k)) a.push([0, 0], [r * .94, 0], [r, .5], [r, h * .62], [r * .42, h * .76], [r * .42, h * .9], [r * .62, h * .92], [r * .62, h]); else if (k === 'bocal') a.push([0, 0], [r * .94, 0], [r, .6], [r, h * .82], [r * .8, h * .9], [r * .86, h]); else if (k === 'cloche') { a.push([r, 0]); for (let i = 0; i <= 8; i++) { const t = i / 8 * PI / 2; a.push([r * Math.cos(t), h - r + r * Math.sin(t)]); } } else a.push([0, 0], [r * .94, 0], [r, .5], [r, h - .5], [r * 1.1, h]); return a; };

/* ═════════ 2. les poses ═════════ */
let n = 0; const pose = (modele, x, y, z, o) => { if (!M[modele]) throw new Error('modèle inconnu : ' + modele); P.push(Object.assign({ id: 'd' + (n++), modele, x, y, z, ry: 0, ech: 1, v: n % 5, lot: 'labo' }, o)); };
const lot = (nom, fn) => { const a = P.length; fn(); for (let i = a; i < P.length; i++) P[i].lot = nom; };

/* — étagères : un rayon se remplit tout seul, par thème, de gauche à droite, sans jamais laisser plus de 7 cm de vide — */
const THEMES = {
  livres: ['livres-rang', 'livres-rang', 'livres-rang', 'livres-pile', 'registre', 'registre', 'rouleaux', 'reveil'],
  pharmacie: ['pot-pharmacie', 'v-flacon', 'pot-pharmacie', 'v-flacon-haut', 'pot-gres', 'boite-fer', 'v-bocal', 'boite-bois'],
  curieux: ['crane-platre', 'maquette-coeur', 'maquette-molecule', 'moulage-main', 'crane-oiseau', 'casque-scaphandre', 'squelette-main', 'v-cloche', 'maquette-bateau', 'masque-escrime', 'sablier'],
};
let graine = 3; const rayon = (theme, a, b, y, hLibre, ou) => { const al = hasard(graine++ * 97), T = THEMES[theme]; let t = a, i = (al() * T.length) | 0; while (t < b - 5) { let m = null, e = 1; for (let k = 0; k < T.length && !m; k++) { const c = M[T[(i + k) % T.length]]; e = Math.min(1, (hLibre - 2) / c.h); if (e < .6) continue; if (t + c.l * e <= b) { m = c; i += k + 1; } } if (!m) break; const w = m.l * e, [x, z, ry] = ou(t + w / 2, m.p * e); pose(m.id, x, y, z, { ry: ry + (/livres|casier|grain|registre/.test(m.id) ? 0 : (al() - .5) * .5), ech: +(e * (.92 + al() * .08)).toFixed(3), v: (al() * 5) | 0 }); t += w + .8 + al() * 3; } };

/* — la structure, en vraie 3D — */
lot('structure', () => { for (let i = 0; i < 5; i++) pose('rambarde', -220 + i * 100 - 5, 230, -187, { ech: 1 }); for (let i = 0; i < 5; i++) pose('rambarde', 227, 230, -136 + i * 100, { ry: PI / 2 }); for (const x of [-248, -150, 34, 192]) pose('console-bois', x, 158, -224, { ry: 0 }); for (const z of [-126, 6, 108, 230]) pose('console-bois', 264, 158, z, { ry: -PI / 2 });
  pose('echelle-galerie', 194, 0, -149); pose('porte-battant', 262, 0, 108, { ry: .35 }); pose('bibliotheque-pivot', 281, 0, -63, { ry: -PI / 2 }); pose('rebord-plantes', -286, 84, 25); });

/* — première rangée devant les murs peints : ce qui donne la profondeur, à la galerie — */
lot('galerie', () => { ['globe-terrestre', 'v-dame', 'caisse-fermee', 'sphere-armillaire', 'livres-pile', 'v-bocal', 'fougere-pot', 'longue-vue', 'lanterne-magique', 'rouleaux', 'v-ballon', 'crane-platre'].forEach((m, i) => pose(m, -206 + i * 36, 230, -206 - (i % 2) * 7, { ry: (i * .7) % 1 - .5, ech: m === 'longue-vue' ? .7 : m === 'v-dame' ? .8 : .9 }));
  ['malle', 'v-dame', 'casque-scaphandre', 'reveil', 'caisse-paille', 'maquette-bateau', 'v-cloche', 'livres-pile', 'theodolite', 'fougere-pot', 'valises', 'metronome'].forEach((m, i) => pose(m, 250, 230, -128 + i * 34, { ry: -PI / 2 + (i * .6) % .5, ech: m === 'malle' || m === 'valises' ? .7 : .9 }));
  for (let i = 0; i < 6; i++) pose('herbes-sechees', -140 + i * 28, 184, -186, { v: i }); for (const [x, e, v] of [[-240, 1, 0], [-196, .8, 1], [-96, .7, 0]]) pose('fougere-pendue', x, 158 + v * 14, -178, { ech: e, v }); pose('lierre', -226, 140, -182, { v: 1 }); pose('lierre', 222, 148, 24, { ry: -PI / 2, ech: .8 }); });

lot('plafond', () => { pose('squelette-baleine', 212, 372, 70, { ry: -1.2, ech: .8 }); pose('planetaire', 128, 338, -150, { ech: .7 }); pose('chaine-poulie', 44, 238, -72); pose('corde-panier', 156, 250, -120, { ech: .7 }); pose('fougere-pendue', -232, 176, -60); pose('fougere-pendue', -226, 186, 60, { v: 1, ech: .9 }); pose('fougere-pendue', -238, 168, 190); pose('guirlande-bulbes', 40, 330, 130, { ech: 1.2 }); });

lot('verriere', () => { const T = ['monstera', 'fougere-pot', 'orchidee', 'cactus', 'fougere-pot', 'plante-grasse', 'semis', 'fougere-pot', 'orchidee', 'plante-carnivore', 'cactus', 'fougere-pot', 'v-bocal', 'plante-grasse']; T.forEach((m, i) => pose(m, -285, 88, -172 + i * 30, { ry: i * 1.3, v: i, ech: m === 'monstera' ? .75 : m === 'fougere-pot' ? .72 : 1.15 })); for (const [z, y, e] of [[-178, 100, 1], [-178, 30, 1], [-184, 190, .9], [-60, 176, .8], [60, 186, .7], [170, 178, .8]]) pose('lierre', -292, y, z, { ry: PI / 2 - .3, ech: e, v: z & 1 }); pose('citronnier', -262, 0, -92, { ech: .8 }); pose('arrosoir', -256, 0, -20, { ry: 1 }); pose('monstera', -262, 0, 262, { v: 1 }); });

lot('fond', () => { pose('m-meb', -197, 0, -216); pose('m-met', -115, 0, -216); pose('m-etuve', 99, 0, -223); pose('classeur-vert', -268, 0, -236); pose('fougere-pot', -268, 125, -236, { ech: .5 }); pose('ardoise', -32, 150, -254, { ech: 1.52 }); pose('siege-roulettes', -150, 0, -140, { ry: 2.7 }); pose('bonbonne-brune', -16, 0, -214); pose('bonbonne-gaz', -36, 0, -240, { ech: .8 }); pose('caisse-fermee', 176, 0, -236, { ech: .7 }); pose('valises', 176, 26, -236, { ech: .55 }); pose('boite-fer', 70, 195, -224, { ech: .7 }); pose('livres-pile', -222, 118, -222, { ech: .7 }); pose('tasse-the', -168, 77, -192); pose('radio-bois', -88, 77, -204, { ech: .6 }); pose('carnet', -140, 77, -190, { ry: .3 }); pose('panier', -40, 0, -150); pose('corbeille', -232, 0, -160); pose('cables', -96, 0, -130, { ech: .8 }); });

lot('droite', () => { pose('m-hotte', 257, 0, -180, { ry: -PI / 2 }); pose('v-erlen', 250, 90, -196, { v: 1 }); pose('v-ballon', 246, 90, -176, { v: 3, ech: .7 }); pose('support-noix', 252, 90, -160, { ry: -PI / 2, ech: .8 });
  /* la bibliothèque qui pivote : ses rayons vivent en 3D */
  ['pharmacie', 'livres', 'curieux', 'livres'].forEach((t, k) => rayon(t, -114, -12, 74 + k * 32, 29, (u, p) => [283 - Math.min(p, 24) * .2, u, -PI / 2])); ['v-bocal', 'v-flacon', 'v-bocal', 'boite-bois'].forEach((m, i) => pose(m, 280, 206, -100 + i * 24, { v: i, ech: .55 }));
  pose('affiche-roulee', 268, 0, 2, { ech: .9 }); pose('commode-droite', 276, 0, 224, { ry: -PI / 2 }); pose('phonographe', 276, 78, 196, { ry: -PI / 2, ech: .7 }); pose('globe-petit', 274, 78, 262); pose('livres-pile', 276, 78, 232, { ech: .6 }); pose('patere-blouse', 290, 72, 122, { ry: -PI / 2 }); pose('parapluies', 280, 0, 118); pose('extincteur', 286, 0, -126); pose('cartons', 232, 0, 262, { ry: 1.8, ech: .7 }); });

/* — la table de chêne : le bord libre est à droite (x > −165) — */
lot('optique', () => { pose('m-droit', -196, 82, 96, { ry: 1.15 }); pose('m-loupe', -172, 82, 58, { ry: .7 }); pose('m-inverse', -208, 82, 178, { ry: 1.3 });
  for (const [m, x, z, o] of [['casier-lames', -206, 56, { ry: .5, ech: .8 }], ['boite-lames', -176, 82, { ry: .4 }], ['boite-lames', -176, 82.01, { ry: .8, v: 1 }], ['livre-ouvert', -152, 98, { ry: .5, ech: .8 }], ['v-flacon-haut', -228, 66, { v: 0 }], ['v-flacon', -230, 80, { v: 1 }], ['v-flacon', -222, 46, { v: 3 }], ['v-erlen', -228, 108, { v: 2 }], ['v-tube', -226, 126, { v: 4 }], ['v-tube', -223, 129, { v: 1 }], ['portoir', -226, 128, { ry: 1.2 }], ['fougere-pot', -222, 146, { ech: .5 }], ['loupe-main', -160, 140, { ry: .8 }], ['pot-pinceaux', -232, 160, {}], ['crayons', -152, 128, { ry: 1 }], ['feuilles-eparses', -178, 134, { ry: .4 }], ['v-flacon', -152, 52, { ech: .6, v: 5 }], ['v-flacon', -148, 60, { ech: .6, v: 2 }], ['jumelles', -164, 160, { ry: .6 }], ['tasse-the', -156, 186, {}], ['coquille-nautile', -226, 212, {}], ['crane-oiseau', -206, 220, { ry: .8 }]]) pose(m, x, m === 'boite-lames' && z > 82 ? 87 : 82, z, o);
  pose('tabouret', -118, 0, 96); pose('tabouret', -122, 0, 170, { ry: .6 }); pose('caisse-fermee', -212, 0, 76, { ry: PI / 2 }); pose('rouleaux', -210, 0, 134, { ry: 1.3 }); pose('panier', -206, 0, 196, { ry: 1.5 }); });

/* — l'îlot, dans son repère (x′ le long, z′ vers l'œil), tourné de −.35. Libre : x′ −55…55, z′ −22…39 — */
const RI = -.35, ci = Math.cos(RI), si = Math.sin(RI), I = (m, x, y, z, o) => pose(m, x * ci + z * si, y, -x * si + z * ci, Object.assign({}, o, { ry: RI + ((o && o.ry) || 0) }));
lot('ilot', () => { I('faience-ilot', 0, 0, 0); I('tiroirs-ilot', 0, 12, 36); I('barre-torchon', 109, 46, 0, { ry: PI / 2 });
  I('v-flacon-haut', -101, 92, -30, { v: 0 }); I('v-erlen', -86, 92, -28, { v: 1 }); I('v-flacon', -73, 92, -31, { v: 3 }); I('v-ballon', -92, 100, -10, { v: 2, ech: .8 }); I('cloche-support', -92, 92, -10, { ech: .6 }); I('portoir', -80, 92, 8, { ry: .2 }); for (let i = 0; i < 5; i++) I('v-tube', -90 + i * 4.6, 93, 9 - i * .9, { v: i }); I('mortier', -100, 92, 16); I('coffre-ouvert', -98, 92, 32, { ech: .34 }); I('eponge', -78, 92, 28, { ry: .4 });
  I('bec-laiton', 66, 92, -10); I('v-flacon-haut', 74, 92, -32, { v: 5 }); I('v-flacon', 84, 92, -30, { v: 5 }); I('v-flacon', 93, 92, -32, { v: 3 }); I('v-flacon-haut', 102, 92, -29, { v: 2 }); I('v-becher', 84, 92, -12, { v: 5 }); I('tasse-the', 96, 92, 6); I('pot-outils', 102, 92, -14, { ech: .9 }); I('balance-trebuchet', 82, 92, 18, { ry: -.3, ech: .72 }); I('coupelles', 70, 92, 30, { ry: .2 }); I('crayons', 92, 92, 33, { ry: 1 }); I('carnet', 100, 92, 24, { ry: -.3 }); I('support-noix', -64, 92, -28, { ech: .9 });
  I('v-serpentin', 58, 92, -32, { ech: .8 }); });

lot('sol', () => { pose('tapis', -52, 0, 104, { ry: -.3, ech: .86 }); pose('coffre-ouvert', 134, 0, 62, { ry: -.45, ech: .9 }); pose('marchepied', 176, 0, 26, { ry: -.5 }); pose('caisse-paille', 226, 0, 236, { ry: .3, ech: 1.1 }); pose('caisse-paille', 176, 0, 262, { ry: -.2 }); pose('cables', 190, 0, 150, { ry: .4, ech: .7 }); pose('rouleau-cable', 206, 0, 172, { ry: 1.2, ech: .8 }); pose('livres-pile', -92, 0, 236, { ry: .7 }); pose('livres-pile', -108, 0, 222, { ry: 1.3, v: 2, ech: .8 }); pose('fauteuil', 60, 0, 262, { ry: 2.9, ech: .9 }); pose('seau', 196, 0, -92); pose('balai', 206, 0, -100); pose('feuilles-eparses', 96, 0, 132, { ry: 1 }); pose('corbeille', 148, 0, 24); });

/* ═════════ 2 bis. la pièce : ce que GR.PIECE attend, les vues, l'enveloppe ═════════ */
const X = 300, Z0 = -260, Z1 = 300, BAS = 226, FX = 148, K = .755, FY = 564, GAL = 230 /* plancher de la galerie */;
const plafond = (x) => (x < FX ? BAS + (x + X) * K : FY - (x - FX) * K), xPente = (y) => -X + (y - BAS) / K;
const piece = () => { const S = {}, sup = (id, nom, y, x, z, l, p, ry) => { S[id] = { id, nom, y, x, z, l, p, ry: ry || 0, relief: null, epaisseur: 3, dessous: 0, forme: 'rect' }; }; sup('sol', 'le plancher', 0, 0, 20, 600, 560); sup('ilot', 'la paillasse', 92, 0, 0, 216, 78, RI); sup('chene', 'la table de chêne', 82, -190, 135, 100, 190); sup('pupitre', 'le pupitre', 77, -155, -216, 160, 70); sup('rebord', 'le rebord des plantes', 88, -286, 25, 28, 410);
  const n = Math.hypot(.40, .80, .22), D = [], plein = (qui, x0, x1, y0, y1, z0, z1) => D.push({ qui, x0, x1, y0, y1, z0, z1 }); plein('îlot', -112, 112, 0, 91, -60, 60); plein('table', -240, -140, 0, 81, 40, 230); plein('console', -236, -74, 0, 120, -252, -180); plein('étuve', 44, 154, 0, 195, -258, -188); plein('hotte', 215, 300, 0, 150, -225, -135); plein('bibliothèque', 262, 300, 0, 206, -118, -8); plein('galerie', -270, 300, 218, 230, -260, -186); plein('galerie', 226, 300, 218, 230, -186, 300);
  const P_ = { supports: S, solides: D, bornes: { x0: -X, x1: X, z0: Z0, z1: Z1, bas: BAS, haut: FY, xPlat: -100, pente: K }, soleil: [-.40 / n, .80 / n, .22 / n], lucarne: { z0: -180, z1: 300, y0: 236, y1: 420, carreaux: [7, 3], x: xPente }, plafond,
    dans(id, x, z, marge) { const s = S[id]; let a = x - s.x, b = z - s.z; if (s.ry) { const c = Math.cos(s.ry), q = Math.sin(s.ry), t = a * c - b * q; b = a * q + b * c; a = t; } const m = marge || 0; return Math.abs(a) <= s.l / 2 - m && Math.abs(b) <= s.p / 2 - m; },
    support(x, y, z) { let r = null; for (const id in S) if (S[id].y <= y + .5 && (!r || S[id].y > S[r].y) && P_.dans(id, x, z)) r = id; return r; },
    libre(x0, x1, y0, y1, z0, z1) { for (const d of D) if (x1 > d.x0 && x0 < d.x1 && y1 > d.y0 && y0 < d.y1 && z1 > d.z0 && z0 < d.z1) return d; return null; } }; return P_; };
const vue = (x, y, z, dist, az, el, champ) => ({ x, y, z, dist, az, el, champ });
const VUES = { piece: vue(33, 176, 2, 330, -.10, .075, 66), ouverture: vue(-12, 125, 0, 84, -.04, .02, 74), paillasse: vue(0, 108, 0, 104, -.35, .20, 46), optique: vue(-168, 110, 84, 92, -.12, .10, 52), meb: vue(-200, 108, -215, 150, .05, .10, 50), met: vue(-118, 118, -215, 150, .05, .10, 50), etuve: vue(99, 100, -190, 172, .50, .14, 60), clayette: vue(99, 104, -200, 78, .1, .30, 40), etagere: vue(262, 108, -63, 235, -1.5, .06, 52), galerie: vue(120, 296, -240, 250, .15, -.02, 50), cuisine: vue(690, 104, -90, 210, .2, .16, 46) };
/* les images peintes, 1248 × 832. Chaque morceau : contour en cm (dans le plan du mur) ; l'UV se calcule par px(u, v) : pixel de l'image, origine en haut à gauche.
   fond   : y = 0 au pixel 796, plancher de la galerie (y 230) au pixel 425 ; x = −300 au pixel 60 (le poteau), x = 300 au pixel 1074 (joint d'étagère) ; 4,8 % de resserrement en largeur
   droit  : y = 0 au pixel 790, galerie au pixel 388 ; z = −260 au pixel 139, z = 300 au pixel 1118 ; le mur nu tombe sur la porte. Aucune déformation
   Contour du fond : le bas entier ; le haut suit le bord INTÉRIEUR des chevrons peints, donc ni verrière, ni ciel blanc, ni chevrons (3D) */
const IMG = [1248, 832], MURS = {
  fond: { image: 'mur-fond', plan: 'z', a: Z0 + .8, x0: -X, x1: X, y0: 0, y1: FY, z: Z0, px: (x, y) => [60 + (x + X) * 1.69, 796 - y * 1.613], morceaux: [[[-X, 0], [X, 0], [X, 230], [-X, 230]], [[-226, 230], [X, 230], [X, 409], [185, 493], [112, 493]]] },
  droit: { image: 'mur-droit', plan: 'x', a: X - .8, x: X, z0: Z0, z1: Z1, y0: 0, y1: 393, px: (z, y) => [139 + (z - Z0) * 1.748, 790 - y * 1.748], morceaux: [[[Z0, 0], [12, 0], [12, 393], [Z0, 393]], [[102, 0], [Z1, 0], [Z1, 393], [102, 393]], [[12, 205], [102, 205], [102, 393], [12, 393]]] },
  /* cuisine : mur z −130, x 500…840 ; bas de la crédence (pixel 590) sur le plan de travail, y 90 */
  cuisine: { image: 'mur-cuisine', plan: 'z', a: -130, px: (x, y) => [(x - 500) * 3.67, 590 - (y - 90) * 3.67], morceaux: [[[500, 24], [840, 24], [840, 250], [500, 250]]] },
  /* dehors : une grande toile à x −700, horizon (pixel 474) à y 150 ; le ciel s'étire au-dessus. Vraie parallaxe quand on bouge */
  dehors: { image: 'verriere', plan: 'x', a: -700, z: [-2700, 900], miroir: true /* répétée en miroir vers le fond */, px: (z, y) => [(z + 1500) / 1.923, Math.max(2, 474 - (y - 150) / 1.923)], morceaux: [[[-2700, -538], [900, -538], [900, 1050], [-2700, 1050]]], ciel: 2600 } };
/* le repaire (mètres, origine au pied de l'établi) : le mur entre les deux arêtes peintes (pixels 95 et 1155) est droit, les deux bords se plient vers l'œil de 55° */
const REPAIRE = { image: 'mur-repaire', vue: { x: 0, y: 1.42, z: -.5, dist: 3.0, az: 0, el: .05, champ: 47 }, z: -1.5, pxParM: 212, bas: 832, droit: [95, 1155], pli: .96, px: (x, y) => [625 + x * 212, 832 - y * 212] };
/* l'enveloppe : sol, murs unis (derrière les peintures), toit, verrière, charpente, galerie, couloir. D1 la reprend. */
const enveloppe = (f) => { const G = R.GR, q = (p, c, m) => f.face(p, { couleur: c, motif: m, trait: false }), P0 = '#a9744a', L = (y) => xPente(y);
  q([[-X, 0, Z1], [X, 0, Z1], [X, 0, Z0], [-X, 0, Z0]], '#c8935c', 'plancher');
  q([[-X, 0, Z0], [X, 0, Z0], [X, plafond(X), Z0], [FX, FY, Z0], [-X, BAS, Z0]], ENDUIT); q([[X, 0, Z0], [X, 0, 12], [X, plafond(X), 12], [X, plafond(X), Z0]], ENDUIT); q([[X, 0, 102], [X, 0, Z1], [X, plafond(X), Z1], [X, plafond(X), 102]], ENDUIT); q([[X, 205, 12], [X, 205, 102], [X, plafond(X), 102], [X, plafond(X), 12]], ENDUIT);
  /* toit de droite, et le bois autour de la partie vitrée à gauche */ q([[FX, FY, Z1], [FX, FY, Z0], [X, plafond(X), Z0], [X, plafond(X), Z1]], P0, 'boisz'); const pan = (y0, y1, z0, z1) => q([[L(y0), y0, z1], [L(y0), y0, z0], [L(y1), y1, z0], [L(y1), y1, z1]], P0, 'boisz'); pan(420, FY, Z0, Z1); pan(BAS, 420, Z0, -180); pan(BAS, 236, -180, Z1); /* dessous des bois, vu de l'extérieur : rien */
  /* allège et montants ; les ouvertures restent VIDES : on voit la toile « dehors » */ q([[-X, 0, Z1], [-X, 0, Z0], [-X, 88, Z0], [-X, 88, Z1]], ENDUIT); q([[-X, 88, -180], [-X, 88, Z0], [-X, BAS, Z0], [-X, BAS, -180]], ENDUIT); 
  const pe = Math.atan(K), lp = Math.hypot(420 - 236, L(420) - L(236)), xm = (L(236) + L(420)) / 2; for (let i = 0; i <= 7; i++) { const z = -180 + i * 480 / 7; f.boite(lp + 6, 4, i % 7 ? 3 : 8, { x: xm, y: 328, z, rz: pe, centre: true, couleur: FER }); f.boite(4, BAS - 88, i % 7 ? 3 : 10, { x: -X, y: 88, z, couleur: FER }); } for (let j = 0; j <= 3; j++) { const y = 236 + j * 184 / 3; f.boite(4, 4, 480, { x: L(y), y: y - 2, z: 60, rz: pe, couleur: FER }); } for (const y of [88, 134, 180, 222]) f.boite(4, 4, 480, { x: -X, y, z: 60, couleur: FER });
  /* charpente. Contre le mur du fond, deux larges planches cachent les chevrons peints et ferment le haut du pignon */
  const PO = '#8a5a34'; f.prisme([[-X, 190], [-226, 231], [-226, 232], [112, 495], [148, 495], [148, FY - 2], [-X, BAS - 2]], 9, { z: Z0 + 5, couleur: PO, motif: 'boisx' }); f.prisme([[148, 495], [185, 495], [X, 409], [X, plafond(X) - 2], [148, FY - 2]], 9, { z: Z0 + 5, couleur: PO, motif: 'boisx' });
  for (const z of [-180, -70, 130, 296]) { const e = { cotes: 4, couleur: PO }; f.barre([-X + 4, BAS - 4, z], [FX, FY - 8, z], 8, e); f.barre([FX, FY - 8, z], [X - 2, plafond(X) - 8, z], 8, e); if (z === -180) continue; f.boite(X - L(412) - 4, 17, 15, { x: (X + L(412)) / 2, y: 403, z, couleur: PO, motif: 'boisx' }); if (z > 0) f.boite(15, 140, 15, { x: FX, y: 416, z, couleur: PO, motif: 'boisy' }); for (const s of [-1, 1]) f.barre([FX + s * 24, 418, z], [FX + s * 112, FY - 16 - 112 * K, z], 5, e); f.boite(17, 15, 17, { x: FX, y: 402, z, couleur: FER }); }
  f.boite(12, 12, 560, { x: FX, y: FY - 16, z: 20, couleur: PO, motif: 'boisz' }); f.boite(12, 12, 560, { x: L(436) + 12, y: 418, z: 20, couleur: PO, motif: 'boisz' }); f.boite(10, 56, 560, { x: X - 5, y: 392, z: 20, couleur: PO, motif: 'boisz' }); f.boite(10, BAS, 14, { x: -X + 6, z: -184, couleur: PO, motif: 'boisy' });
  /* galerie : la rive tombe sur la poutre peinte (y 210 à 230) */ f.boite(570, 11, 74, { x: 15, y: 219, z: -223, couleur: BOIS, motif: 'boisx' }); f.boite(74, 11, 486, { x: 263, y: 219, z: 57, couleur: BOIS, motif: 'boisz' }); f.boite(570, 20, 6, { x: 15, y: 210.5, z: -186, couleur: PO, motif: 'boisx' }); f.boite(6, 20, 486, { x: 226, y: 210.5, z: 57, couleur: PO, motif: 'boisz' }); for (let i = 0; i < 9; i++) f.boite(6, 8, 72, { x: -240 + i * 60, y: 211, z: -223, couleur: PO, trait: false }); for (let i = 0; i < 8; i++) f.boite(72, 8, 6, { x: 263, y: 211, z: -150 + i * 60, couleur: PO, trait: false });
  /* table de chêne */ f.boite(100, 6, 190, { x: -190, y: 76, z: 135, couleur: '#b98249', motif: 'boisz', biseau: .7 }); f.boite(88, 10, 178, { x: -190, y: 66, z: 135, couleur: '#a8713f', motif: 'boisz' }); for (const x of [-233, -147]) for (const z of [47, 223]) f.boite(9, 70, 9, { x, z, couleur: '#a8713f', motif: 'boisy' });
  /* plinthe, chambranle, couloir */ f.boite(600, 9, 1.6, { z: Z0 + 1, couleur: SOMBRE }); for (const z of [6, 108]) f.boite(5, 214, 12, { x: X - 2, z, couleur: '#8a5a34', motif: 'boisy' }); f.boite(6, 12, 116, { x: X - 2, y: 205, z: 57, couleur: '#8a5a34', motif: 'boisz' });
  q([[X, 0, 102], [500, 0, 102], [500, 0, 12], [X, 0, 12]], '#c08a58', 'plancher'); q([[X, 0, 12], [500, 0, 12], [500, 205, 12], [X, 205, 12]], '#e0c08a'); q([[500, 0, 12], [500, 0, 102], [500, 205, 102], [500, 205, 12]], '#e8b873'); q([[500, 0, 102], [X, 0, 102], [X, 205, 102], [500, 205, 102]], '#d8b47c'); f.boite(4, 190, 66, { x: 497, z: 57, couleur: '#9a6a3c', motif: 'boisy' }); };

/* ═════════ 3. l'ébauche : une forme juste par famille, à remplacer ═════════ */
const ebauche = (f, id, v) => { const m = M[id], c = (i) => m.couleurs[(i || 0) % m.couleurs.length], c0 = m.couleurs[(v || 0) % m.couleurs.length], { l, h, p } = m, al = hasard((v || 0) * 31 + id.length * 7), G = R.GR, ton = (a, k) => G.ton(a, k); f.lisse(true); const cyl = (r1, r2, H, o) => f.cylindre(r1, r2, H, Object.assign({ cotes: 14 }, o)), bt = (L, H, D, o) => f.boite(L, H, D, Object.assign({ biseau: Math.min(L, H, D) * .06 }, o));
  switch (m.forme) {
    case 'rien': bt(216, 5, 78, { y: 87, couleur: BLANC, biseau: .5 }); f.boite(208, 80, 70, { y: 7, couleur: BOIS, motif: 'boisy' }); f.boite(200, 7, 62, { couleur: '#6a4630' }); /* bout droit en faïence */ f.boite(2, 87, 78, { x: 107.2, couleur: BLANC }); for (let i = 1; i < 14; i++) f.boite(.45, .3, 78, { x: -108 + i * 15.4, y: 91.9, couleur: '#aeb0a6', trait: false }); for (let i = 1; i < 5; i++) f.boite(216, .3, .45, { y: 91.9, z: -39 + i * 15.6, couleur: '#aeb0a6', trait: false }); for (let j = 1; j < 6; j++) f.boite(.3, .4, 78, { x: 108.2, y: j * 15, couleur: '#aeb0a6', trait: false }); for (let j = 1; j < 5; j++) f.boite(.3, 87, .4, { x: 108.2, z: -39 + j * 15.6, couleur: '#aeb0a6', trait: false }); f.boite(217, 4.4, 1.4, { y: 87.2, z: 39, couleur: '#a8713f', motif: 'boisx' }); break;
    case 'livres': { let x = -l / 2; const L = ['#a83a2c', '#2f6f8a', '#c9a24a', '#4c6b45', '#6a4a7a', '#d8c48f', '#8f4a5a']; while (x < l / 2 - 2) { const e = Math.min(l / 2 - x, 2.6 + al() * 3.2), k = h * (.72 + al() * .28), q = L[al() * 7 | 0]; f.boite(e - .3, k, p - al() * 3, { x: x + e / 2, couleur: q }); f.boite(e - .2, 1.2, .3, { x: x + e / 2, y: k * .72, z: p / 2, couleur: ton(q, .45), trait: false, menu: true }); x += e; } break; }
    case 'pile': { let y = 0; const L = ['#a83a2c', '#2f6f8a', '#c9a24a', '#4c6b45', '#6a4a7a']; for (let i = 0; i < 5; i++) { const e = h / 5 * (.8 + al() * .4); bt(l * (.8 + al() * .2), e, p * (.8 + al() * .2), { y, ry: (al() - .5) * .4, couleur: L[(i + (v | 0)) % 5] }); y += e; } break; }
    case 'plat': bt(l, h, p, { couleur: c0 }); bt(l * .86, .5, p * .8, { y: h, couleur: ton(c0, .3), trait: false }); break;
    case 'feuilles': for (let i = 0; i < 4; i++) f.boite(15, .3, 20, { x: (al() - .5) * 14, y: i * .3, z: (al() - .5) * 8, ry: al() * 2, couleur: ton(c0, -al() * .12) }); break;
    case 'boite': bt(l, h, p, { couleur: c0 }); bt(l * 1.02, h * .16, p * 1.03, { y: h * .84, couleur: ton(c0, -.18), trait: false }); f.boite(l * .5, h * .3, .4, { y: h * .3, z: p / 2, couleur: '#efe6cf', trait: false, menu: true }); break;
    case 'tiroir': bt(l, h, p, { couleur: c0, motif: 'boisx' }); f.sphere(1, { y: h / 2, z: p / 2 + .6, couleur: LAITON, brille: 1, cotes: 8 }); break;
    case 'casier': { bt(l, h, p, { couleur: c0, motif: 'boisx' }); const a = Math.max(2, Math.round(l / 9)), b = Math.max(1, Math.round(h / 8)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { f.boite(l / a - 1.2, h / b - 1.2, .8, { x: -l / 2 + (i + .5) * l / a, y: (j + .1) * h / b, z: p / 2 + .2, couleur: ton(c0, .16), trait: false }); f.boite(1.4, 1, .8, { x: -l / 2 + (i + .5) * l / a, y: (j + .45) * h / b, z: p / 2 + .8, couleur: LAITON, trait: false, menu: true }); } break; }
    case 'pot': f.tour([[l * .36, 0], [l * .5, h * .25], [l * .46, h * .68], [l * .3, h * .78], [l * .36, h * .82]], { couleur: c0, brille: .5, cotes: 16 }); f.tour([[l * .38, h * .82], [l * .36, h * .9], [l * .08, h * .95], [l * .09, h], [0, h]], { couleur: ton(c0, -.2), cotes: 16 }); f.boite(l * .5, h * .24, .5, { y: h * .32, z: l * .47, couleur: '#efe6cf', trait: false, menu: true }); if (/theiere|bouill/.test(id)) { f.tube([[l * .4, h * .3, 0], [l * .62, h * .55, 0], [l * .7, h * .8, 0]], 1.5, { couleur: c0, cotes: 8 }); f.tore(h * .28, .9, { x: -l * .5, y: h * .45, axe: 'z', couleur: ton(c0, -.2), cotes: 12, tube: 6 }); } break;
    case 'bol': f.tour([[l * .2, 0], [l * .26, h * .1], [l * .46, h * .7], [l * .5, h], [l * .43, h], [l * .3, h * .4], [0, h * .3]], { couleur: c0, cotes: 16, brille: .3 }); if (id === 'mortier') f.barre([0, h * .4, 0], [l * .55, h * 1.6, 0], 1.3, { r2: .8, couleur: ton(c0, -.1) }); break;
    case 'cone': f.tour([[l * .1, 0], [l * .12, h * .4], [l * .5, h], [l * .45, h], [l * .06, h * .42]], { couleur: c0, cotes: 16, brille: .4 }); break;
    case 'spirale': { const L = []; for (let i = 0; i <= 26; i++) { const a = i * .62, r = l * .44 * Math.pow(i / 26, .9); L.push([Math.cos(a) * r, h * .5 + Math.sin(a) * r, 0]); } f.tube(L, l * .13, { couleur: c0, cotes: 8, brille: .3 }); break; }
    case 'crane': f.sphere(l * .42, { y: h * .62, z: -p * .05, ey: h / l * .75, couleur: c0, cotes: 14 }); bt(l * .5, h * .34, p * .5, { y: h * .06, z: p * .12, couleur: ton(c0, -.06) }); for (const s of [-1, 1]) f.sphere(l * .11, { x: s * l * .18, y: h * .56, z: p * .36, couleur: '#4a4038', cotes: 8, trait: false }); break;
    case 'cadre-insectes': case 'cadre-plante': case 'cadre-image': { const e = m.forme === 'cadre-image' && h > 40 ? 1.4 : 2.4; f.boite(l, h, 2, { y: -h / 2, couleur: c0, biseau: .4 }); f.boite(l - e * 2, h - e * 2, .6, { y: -h / 2 + e, z: 1, couleur: id === 'ardoise' ? '#34433d' : id === 'carte-ciel' ? '#24405a' : '#e6dcc0', trait: false }); if (m.forme === 'cadre-insectes') for (let i = 0; i < 12; i++) for (const s of [-1, 1]) f.boite(l * .07, h * .1, .4, { x: ((i % 4) - 1.5) * l * .2 + s * l * .035, y: ((i / 4 | 0) - 1) * h * .26 - h * .05, z: 1.6, rz: s * .5, couleur: ['#2f6f8a', '#c9a24a', '#3f8f5f', '#a83a2c'][(i + (v | 0)) % 4], trait: false }); else if (m.forme === 'cadre-plante') { f.barre([0, -h * .34, 1.7], [0, h * .34, 1.7], .5, { couleur: '#4c6b45', trait: false }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) f.barre([0, -h * .2 + i * h * .09, 1.7], [s * l * .26 * (1 - i * .1), -h * .1 + i * h * .09, 1.7], .9, { r2: .2, couleur: '#5f8a4f', trait: false }); } else if (id === 'ardoise') { const t = (L) => f.tube(L.map((q) => [q[0] * l * .5, q[1] * h * .5, 1.8]), .32, { couleur: '#e6e8dc', cotes: 4, trait: false }), hex = (x, y, r) => t([0, 1, 2, 3, 4, 5, 6].map((i) => [x + Math.cos(i * PI / 3) * r * h / l, y + Math.sin(i * PI / 3) * r])); hex(-.72, .5, .26); hex(-.5, .5, .26); hex(-.61, .1, .26); hex(-.72, -.55, .22); t([[-.2, .75], [.02, .1], [-.42, .1], [-.2, .75]]); t([[-.36, -.7], [-.2, -.2], [-.04, -.35], [.1, -.7]]); for (let k = 0; k < 3; k++) t([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = i * PI / 4, x = Math.cos(a) * .22, y = Math.sin(a) * .12, b = k * 1.05; return [.42 + (x * Math.cos(b) - y * Math.sin(b)) * h / l * 1.6, .45 + (x * Math.sin(b) + y * Math.cos(b)) * 1.6]; })); t([[.2, -.7], [.5, -.05], [.62, -.7], [.2, -.7]]); t([[.7, -.7], [.7, .1], [.95, -.7]]); f.boite(l * .5, 1.6, 4, { y: -h / 2 - 1, z: 2, couleur: SOMBRE }); } else { const q = ['#c8503c', '#4c6b45', '#2f6f8a', '#8d62a8', '#e8e2d0'][(v | 0) % 5]; f.cylindre(l * .2, l * .2, .5, { axe: 'z', y: h * .1, z: 1.6, couleur: q, trait: false, cotes: 16 }); f.boite(l * .5, 1.2, .4, { y: -h * .25, z: 1.6, couleur: '#8f8068', trait: false }); f.boite(l * .36, 1.2, .4, { y: -h * .32, z: 1.6, couleur: '#8f8068', trait: false }); } break; }
    case 'globe': cyl(l * .3, l * .2, 3, { couleur: SOMBRE }); f.barre([0, 3, 0], [0, h - l * .9, 0], 1, { couleur: LAITON }); f.sphere(l * .42, { y: h - l * .46, couleur: c0, cotes: 18, brille: .4 }); f.tore(l * .47, .7, { y: h - l * .46, axe: 'z', arc: [.3, 3.4], couleur: LAITON }); break;
    case 'anneaux': cyl(l * .28, l * .18, 3, { couleur: SOMBRE }); f.barre([0, 3, 0], [0, h * .3, 0], .9, { couleur: LAITON }); for (const [a, b] of [[0, 0], [.6, 0], [0, 1.2], [1.1, .7]]) f.tore(l * .44, .6, { y: h * .62, rx: a, rz: b, couleur: LAITON, brille: .8, cotes: 24 }); f.sphere(3, { y: h * .62, couleur: '#4f9ac0', cotes: 10 }); break;
    case 'lunette': for (let i = 0; i < 3; i++) { const a = i * 2.09; f.barre([0, h * .6, 0], [Math.cos(a) * l * .5 * (h > 60 ? 2.4 : 1), 0, Math.sin(a) * l * .5 * (h > 60 ? 2.4 : 1)], h > 60 ? 1.6 : .8, { couleur: h > 60 ? BOIS : FONTE }); } f.groupe({ y: h * .72, rx: -.35 }, () => { const k = h > 60 ? 1 : .4; cyl(3.4 * k, 4.6 * k, 34 * k, { axe: 'z', z: 14 * k, couleur: LAITON, brille: .8 }); cyl(2.6 * k, 2.6 * k, 26 * k, { axe: 'z', z: -14 * k, couleur: ton(LAITON, -.2), brille: .8 }); }); break;
    case 'cadran': { const r = Math.min(l, h) / 2; f.cylindre(r, r, p, { axe: 'z', y: h - r, couleur: c0, cotes: 24, brille: .4 }); f.cylindre(r * .84, r * .84, .5, { axe: 'z', y: h - r, z: p / 2 + .1, couleur: '#efe9d6', cotes: 24, trait: false }); f.barre([0, h - r, p / 2 + .5], [r * .4, h - r * .5, p / 2 + .5], r * .05, { couleur: '#a83a2c', trait: false }); for (let i = 0; i < 12; i++) { const a = i * PI / 6; f.boite(r * .05, r * .14, .3, { x: Math.sin(a) * r * .7, y: h - r + Math.cos(a) * r * .7, z: p / 2 + .4, rz: -a, centre: true, couleur: '#4a4038', trait: false, menu: true }); } if (h > l * 1.4) bt(l * .5, h - l, p * .7, { couleur: BOIS }); break; }
    case 'pyramide': f.lisse(false); f.boite(l, h, p, { l2: l * .4, p2: p * .4, couleur: c0, motif: 'boisy' }); f.barre([0, h * .2, p * .45], [l * .3, h * .95, p * .3], .4, { couleur: LAITON }); break;
    case 'sablier': for (const y of [0, h - 1.6]) cyl(l / 2, l / 2, 1.6, { y, couleur: c0 }); for (let i = 0; i < 3; i++) { const a = i * 2.09; f.barre([Math.cos(a) * l * .42, 1, Math.sin(a) * l * .42], [Math.cos(a) * l * .42, h - 1, Math.sin(a) * l * .42], .5, { couleur: c0 }); } f.tour([[l * .3, 1.6], [l * .3, h * .22], [.5, h * .42], [0, h * .42]], { couleur: '#e6c88a', cotes: 12, trait: false }); break;
    case 'pavillon': bt(l * .8, h * .26, p * .7, { couleur: BOIS, motif: 'boisx' }); f.barre([0, h * .26, -6], [0, h * .6, -8], 1.2, { couleur: LAITON }); f.tour([[1.4, 0], [3, h * .16], [6, h * .28], [l * .5, h * .44], [l * .46, h * .44], [2, h * .2]], { y: h * .54, z: -6, rx: 1.1, couleur: c0, brille: .7, cotes: 18 }); break;
    case 'radio': bt(l, h, p, { couleur: c0, motif: 'boisx' }); f.boite(l * .5, h * .6, .6, { x: -l * .18, y: h * .2, z: p / 2, couleur: '#c9a86a', trait: false, motif: 'rayures' }); f.cylindre(h * .17, h * .17, 1, { axe: 'z', x: l * .28, y: h * .62, z: p / 2, couleur: '#8fe08a', lueur: 1, cotes: 16 }); for (const x of [.2, .36]) f.cylindre(2, 2, 2, { axe: 'z', x: l * x, y: h * .22, z: p / 2 + .6, couleur: CREME }); break;
    case 'lanterne': bt(l, h * .7, p * .6, { couleur: c0 }); cyl(l * .2, l * .2, h * .3, { y: h * .7, couleur: ton(c0, -.1) }); cyl(l * .24, l * .24, p * .4, { axe: 'z', y: h * .36, z: p * .45, couleur: LAITON, brille: .8 }); break;
    case 'jumelles': for (const s of [-1, 1]) cyl(l * .2, l * .16, p, { axe: 'z', x: s * l * .24, y: h * .5, couleur: c0 }); bt(l * .2, h * .3, p * .4, { y: h * .4, couleur: LAITON }); break;
    case 'loupe': f.tore(l * .45, .8, { y: 1, z: -l * .5, couleur: LAITON, brille: .9 }); f.barre([0, 1, 0], [0, 1, p * .6], .9, { couleur: SOMBRE }); break;
    case 'machine': bt(l, h * .4, p, { couleur: ton(c0, -.1) }); bt(l * .8, h * .45, p * .5, { y: h * .4, z: -p * .15, couleur: c0 }); cyl(h * .16, h * .16, l * 1.04, { axe: 'x', y: h * .9, z: -p * .15, couleur: FONTE }); for (let i = 0; i < 10; i++) f.cylindre(1, 1, 1, { x: ((i % 5) - 2) * l * .15, y: h * .4, z: p * (.2 + (i > 4 ? .16 : 0)), couleur: CREME, cotes: 8, trait: false, menu: true }); f.roue && f.sphere(1.6, { x: l * .56, y: h * .9, z: -p * .15, couleur: LAITON }); break;
    case 'main': bt(l * .7, h * .45, p * .6, { couleur: c0 }); for (let i = 0; i < 4; i++) f.barre([(i - 1.5) * l * .17, h * .42, 0], [(i - 1.5) * l * .2, h * (.88 + (i % 3) * .05), 0], l * .07, { couleur: c0 }); f.barre([l * .3, h * .2, 0], [l * .56, h * .5, 0], l * .08, { couleur: c0 }); break;
    case 'coeur': f.sphere(l * .46, { y: h * .4, ey: 1.2, couleur: c0, cotes: 14, brille: .4 }); for (const [x, q] of [[-3, '#2f6f8a'], [2, '#c8503c'], [5, '#e08a6a']]) f.tube([[x, h * .6, 0], [x * 1.3, h * .85, 0], [x * 1.9, h, 0]], 1.6, { couleur: q, cotes: 8 }); cyl(l * .3, l * .4, 2, { couleur: SOMBRE }); break;
    case 'molecule': { const L = []; for (let i = 0; i < 7; i++) L.push([(al() - .5) * l * .8, 4 + al() * (h - 8), (al() - .5) * p * .8]); L.forEach((q, i) => { f.sphere(2.6 + al() * 1.4, { x: q[0], y: q[1], z: q[2], couleur: ['#c8503c', '#35323c', '#d6d3c6', '#2f6f8a'][i % 4], cotes: 10, brille: .5 }); if (i) f.barre(L[i - 1], q, .6, { couleur: '#a8a698' }); }); f.barre([0, 0, 0], L[0], .6, { couleur: LAITON }); cyl(l * .3, l * .3, 1.4, { couleur: SOMBRE }); break; }
    case 'bateau': f.prisme([[-l / 2, 8], [-l * .36, 2], [l * .34, 2], [l / 2, 10]], p * .6, { couleur: c0 }); for (const x of [-.18, .12]) { f.barre([l * x, 6, 0], [l * x, h, 0], .6, { couleur: SOMBRE }); f.tole([[l * x - 8, 14], [l * x + 9, 14], [l * x + 6, h - 4], [l * x - 6, h - 4]], .5, { z: 1, couleur: '#efe6cf' }); } break;
    case 'dome': f.sphere(l * .46, { y: h * .54, ey: h / l * .95, couleur: c0, cotes: 18, brille: .6 }); cyl(l * .5, l * .42, h * .2, { couleur: ton(c0, -.15), brille: .4 }); f.cylindre(l * .2, l * .2, 2, { axe: 'z', y: h * .56, z: p * .42, couleur: '#3a4a50', cotes: 16 }); f.tore(l * .22, 1, { axe: 'z', y: h * .56, z: p * .46, couleur: LAITON }); break;
    case 'rampe': f.boite(l, 5, 6, { y: 80, couleur: c0, motif: 'boisx', biseau: .8 }); f.boite(l, 4, 4, { y: 7, couleur: c0, motif: 'boisx' }); f.boite(7, 86, 7, { x: -l / 2 + 3, couleur: ton(c0, -.08), biseau: .8 }); f.sphere(4, { x: -l / 2 + 3, y: 89, couleur: ton(c0, -.08), cotes: 10 }); for (let i = 1; i < 8; i++) f.tour([[1.5, 10], [1.5, 26], [2.6, 34], [1.3, 40], [1.3, 60], [2.2, 66], [1.5, 72], [1.5, 80]], { x: -l / 2 + 3 + i * l / 8, couleur: c0, cotes: 8 }); break;
    case 'echelle': for (const s of [-1, 1]) f.barre([s * l * .42, 0, p * .5], [s * l * .42, h, -p * .3], 2.2, { couleur: c0, cotes: 4 }); for (let i = 1; i < h / 24; i++) { const t = i * 24 / h; f.boite(l * .82, 2.4, 6, { y: t * h, z: p * (.5 - .8 * t), couleur: ton(c0, -.1) }); } break;
    case 'lierre': f.tube([[0, h, 0], [4, h * .7, 2], [-3, h * .4, 1], [2, 0, 2]], .7, { couleur: '#5a4a32', cotes: 5 }); for (let i = 0; i < 40; i++) f.sphere(3.4, { x: Math.sin(i * 2.4) * l * (.12 + .3 * al()), y: al() * h, z: 1 + al() * p, ez: .3, ey: .8, rx: al(), ry: al() * 2, couleur: c(i), cotes: 5, etages: 3, souple: .35 }); break;
    case 'evier': bt(l, 2, p, { y: h - 1, couleur: ton(c0, -.06) }); f.boite(l - 5, 1, p - 5, { y: h + .2, couleur: '#8f9a98', trait: false }); break;
    case 'col': f.barre([0, 0, 0], [0, h * .7, 0], l * .1, { couleur: c0, brille: .8 }); f.tube([[0, h * .66, 0], [0, h * .95, 0], [0, h, p * .35], [0, h * .85, p * .6], [0, h * .7, p * .62]], l * .09, { couleur: c0, brille: .8, cotes: 10 }); for (const s of [-1, 1]) f.sphere(l * .13, { x: s * l * .4, y: h * .2, couleur: CREME, cotes: 8 }); f.barre([-l * .4, h * .2, 0], [l * .4, h * .2, 0], l * .06, { couleur: c0 }); break;
    case 'bec': cyl(l * .5, l * .42, 2, { couleur: FONTE }); cyl(l * .12, l * .12, h, { couleur: c0, brille: .9 }); cyl(l * .2, l * .2, 3, { y: 4, couleur: ton(c0, -.2), brille: .8 }); f.tube([[0, 3, 0], [-6, 2, 0], [-14, 1, -4], [-20, 1, -14]], .8, { couleur: '#c8506a', cotes: 8 }); break;
    case 'trepied': f.tore(l * .45, .5, { y: h, couleur: c0 }); for (let i = 0; i < 3; i++) { const a = i * 2.09; f.barre([Math.cos(a) * l * .45, h, Math.sin(a) * l * .45], [Math.cos(a) * l * .55, 0, Math.sin(a) * l * .55], .4, { couleur: c0 }); } break;
    case 'support': bt(l, 2, p, { couleur: c0 }); f.barre([-l * .3, 2, -p * .2], [-l * .3, h, -p * .2], .6, { couleur: '#a8b0b4' }); f.barre([-l * .3, h * .62, -p * .2], [l * .24, h * .62, 0], .5, { couleur: LAITON }); f.sphere(1.6, { x: -l * .3, y: h * .62, z: -p * .2, couleur: LAITON }); break;
    case 'portoir': for (const y of [0, h - 1.4]) bt(l, 1.4, p, { y, couleur: c0, motif: 'boisx' }); for (const s of [-1, 1]) f.boite(1.6, h, p, { x: s * l * .48, couleur: c0 }); break;
    case 'balance': bt(l * .7, 3, p * .7, { couleur: c(1), motif: 'boisx' }); f.barre([0, 3, 0], [0, h, 0], 1.1, { couleur: LAITON, brille: .9 }); f.barre([-l * .46, h * .86, 0], [l * .46, h * .92, 0], .7, { couleur: LAITON, brille: .9 }); for (const s of [-1, 1]) { f.cylindre(l * .17, l * .14, 1, { x: s * l * .46, y: h * .3 + s * 1, couleur: LAITON, cotes: 16, brille: .9 }); for (const q of [-1, 1]) f.barre([s * l * .46, h * .88, 0], [s * l * .46 + q * l * .15, h * .33, 0], .15, { couleur: LAITON, trait: false }); } break;
    case 'escalier': for (let i = 0; i < 6; i++) { const r = p * (.5 - i * .06); cyl(r, r, h * (1 - i * .13), { x: -l / 2 + r + i * l / 6.2, couleur: c0, brille: .7 }); } break;
    case 'escalier-rond': for (let i = 0; i < 12; i++) cyl(l * .4, l * .4, h / 13, { y: i * h / 13, couleur: c(i), brille: .6 }); for (let i = 0; i < 3; i++) { const a = i * 2.09; f.barre([Math.cos(a) * l * .46, 0, Math.sin(a) * l * .46], [Math.cos(a) * l * .46, h, Math.sin(a) * l * .46], .5, { couleur: BOIS }); } break;
    case 'gerbe': f.tour([[l * .34, 0], [l * .44, h * .4], [l * .4, h * .42], [l * .3, 1]], { couleur: c0, cotes: 14, brille: .3 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; f.barre([0, h * .2, 0], [Math.cos(a) * l * .5, h * (.8 + al() * .2), Math.sin(a) * l * .4], .5, { r2: .8, couleur: [BOIS, LAITON, '#a83a2c', '#8f9aa0'][i % 4] }); } break;
    case 'drap': f.lisse(false); f.boite(l, h, 1.6, { couleur: c0, motif: 'rayures', souple: .15, l2: l * .7 }); break;
    case 'tasse': cyl(p * .7, p * .7, 1, { couleur: c0 }); f.tour([[p * .28, 1], [p * .42, h * .5], [p * .46, h], [p * .4, h], [p * .3, h * .5], [0, h * .8]], { couleur: c0, cotes: 16, brille: .5 }); f.cylindre(p * .4, p * .4, .4, { y: h * .84, couleur: '#8f5a2f', trait: false }); f.tore(h * .26, .7, { x: p * .52, y: h * .55, axe: 'z', couleur: c0 }); break;
    case 'fagot': for (let i = 0; i < Math.min(9, 3 + l / 4); i++) cyl(Math.min(l, h) * .13 + .4, Math.min(l, h) * .13 + .4, p, { axe: 'z', x: (al() - .5) * l * .7, y: h * .14 + (i % 3) * h * .26, couleur: c(i) }); break;
    case 'lampe': cyl(p * .4, p * .36, 2.4, { couleur: c0 }); f.barre([0, 2, 0], [-l * .3, h * .55, 0], .8, { couleur: LAITON }); f.barre([-l * .3, h * .55, 0], [l * .25, h * .92, 0], .8, { couleur: LAITON }); f.tour([[7, 0], [3, 8], [2, 11]], { x: l * .3, y: h * .72, rz: .5, couleur: c0, cotes: 16, brille: .4 }); f.sphere(2.6, { x: l * .3 + .5, y: h * .74, couleur: '#fff2b8', lueur: 1, cotes: 8 }); break;
    case 'lampe-huile': f.tour([[l * .4, 0], [l * .2, 3], [l * .42, h * .24], [l * .2, h * .36]], { couleur: c0, cotes: 14, brille: .8 }); f.sphere(1.6, { y: h * .46, ey: 1.8, couleur: '#ffd07a', lueur: 1, cotes: 8 }); f.tore(l * .34, .5, { y: h * .7, axe: 'z', arc: [0, PI], couleur: c0 }); break;
    case 'bonbonne': f.tour([[l * .44, 0], [l * .5, 3], [l * .5, h * .72], [l * .3, h * .86], [l * .14, h * .9], [l * .14, h * .96]], { couleur: c0, cotes: 18, brille: .5 }); cyl(l * .2, l * .2, h * .05, { y: h * .94, couleur: LAITON }); cyl(l * .51, l * .51, h * .05, { y: h * .5, couleur: ton(c0, .4), trait: false }); break;
    case 'disque': cyl(l / 2, l / 2, h, { couleur: c0 }); break;
    case 'tabouret': cyl(l * .5, l * .5, 4, { y: h - 4, couleur: c(0), cotes: 20 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78; f.barre([Math.cos(a) * l * .32, h - 4, Math.sin(a) * l * .32], [Math.cos(a) * l * .5, 0, Math.sin(a) * l * .5], 1.4, { couleur: c(1) }); } f.tore(l * .42, .8, { y: h * .35, couleur: c(1) }); break;
    case 'fauteuil': bt(l, 26, p * .8, { y: 8, couleur: c0, biseau: 4 }); bt(l * .9, 62, 18, { y: 34, z: -p * .36, rx: -.14, couleur: c0, biseau: 6 }); for (const s of [-1, 1]) bt(16, 34, p * .76, { x: s * l * .4, y: 24, couleur: c0, biseau: 6 }); bt(l * .58, 11, p * .6, { y: 34, couleur: ton(c0, .16), biseau: 4 }); bt(28, 24, 8, { x: -8, y: 44, z: -12, rx: -.3, couleur: '#d98b3a', motif: 'carreaux', biseau: 3 }); break;
    case 'commode': bt(l, h - 6, p, { y: 4, couleur: c0 }); bt(l * 1.03, 3, p * 1.06, { y: h - 3, couleur: CLAIR }); for (let i = 0; i < 6; i++) { bt(l * .45, 22, 2, { x: (i % 2 ? 1 : -1) * l * .24, y: 9 + (i >> 1) * 25, z: p / 2, couleur: ton(c0, .18) }); f.sphere(1.8, { x: (i % 2 ? 1 : -1) * l * .24, y: 20 + (i >> 1) * 25, z: p / 2 + 2, couleur: LAITON, cotes: 8 }); } break;
    case 'valises': for (let i = 0; i < 3; i++) { bt(l - i * 6, 15, p - i * 3, { y: i * 16, ry: (i - 1) * .06, couleur: c(i), biseau: 1.4 }); for (const s of [-1, 1]) f.boite(4, 15.4, p - i * 3 + .6, { x: s * l * .28, y: i * 16, couleur: ton(c(i), -.35), trait: false }); } break;
    case 'caisse': for (const s of [-1, 1]) { f.boite(l, h, 2.4, { z: s * p / 2, couleur: c0, motif: 'boisx' }); f.boite(2.4, h, p, { x: s * l / 2, couleur: ton(c0, -.1), motif: 'boisz' }); for (const q of [-1, 1]) f.boite(6, h, 1, { x: q * l * .42, z: s * (p / 2 + 1.4), couleur: ton(c0, -.16) }); } if (/paille/.test(id)) for (let i = 0; i < 26; i++) f.barre([(al() - .5) * l * .8, h * .7, (al() - .5) * p * .8], [(al() - .5) * l * 1.1, h * (.9 + al() * .4), (al() - .5) * p], .4, { couleur: '#e0c06a', cotes: 3 }); else f.boite(l, 2.4, p, { y: h, couleur: ton(c0, .1), motif: 'boisx' }); break;
    case 'corbeille': f.tour([[l * .36, 0], [l * .5, h], [l * .46, h], [l * .33, 2], [0, 2]], { couleur: c0, cotes: 16 }); for (let k = 1; k < 4; k++) f.tore(l * (.36 + k * .035) + .3, .6, { y: h * k / 4, couleur: ton(c0, -.18), cotes: 16, tube: 4, trait: false }); for (let i = 0; i < 5; i++) f.sphere(l * .13, { x: (al() - .5) * l * .5, y: h * .86, z: (al() - .5) * l * .5, couleur: '#efe6cf', bosses: .5, cotes: 7 }); break;
    case 'tapis': f.boite(l, h, p, { couleur: '#d8c48f', trait: false }); f.boite(l - 8, .3, p - 8, { y: h, couleur: c(1), trait: false }); f.boite(l - 34, .3, p - 34, { y: h + .2, couleur: c(0), trait: false }); if (l > 100) { for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) f.boite(13, .3, 13, { x: -86 + i * 34.4, y: h + .5, z: (j - 1) * 32, ry: PI / 4, couleur: (i + j) % 2 ? '#d9a63e' : '#d8c48f', trait: false }); for (let i = 0; i < 18; i++) for (const s of [-1, 1]) f.boite(5, .3, 5, { x: -l / 2 + 12 + i * 13.3, y: h + .4, z: s * (p / 2 - 10.5), ry: PI / 4, couleur: '#d9a63e', trait: false }); } break;
    case 'cable': for (let k = 0; k < 2; k++) { const L = []; for (let i = 0; i <= 9; i++) L.push([-l / 2 + i * l / 9, 1, Math.sin(i * 1.3 + k * 2) * p * .35]); f.tube(L, 1, { couleur: k ? '#a83a2c' : c0, cotes: 6 }); } break;
    case 'roue': f.cylindre(l * .5, l * .5, 2, { axe: 'z', y: l / 2, z: -p / 2, couleur: BOIS, cotes: 20 }); f.cylindre(l * .5, l * .5, 2, { axe: 'z', y: l / 2, z: p / 2, couleur: BOIS, cotes: 20 }); f.cylindre(l * .38, l * .38, p, { axe: 'z', y: l / 2, couleur: c0, cotes: 18 }); break;
    case 'balai': f.barre([0, 12, 0], [2, h, -6], 1.2, { couleur: c0 }); f.boite(l * 2, 14, 6, { l2: l, p2: 4, couleur: '#d8b45a' }); break;
    case 'blouse': f.boite(3, 6, 6, { y: h - 4, z: -4, couleur: LAITON }); f.lisse(false); f.boite(l, h * .9, p * .6, { l2: l * .6, p2: p * .4, couleur: c0, souple: .08 }); for (const s of [-1, 1]) f.barre([s * l * .28, h * .84, 0], [s * l * .46, h * .3, 2], 4.6, { couleur: ton(c0, -.06) }); f.boite(1, h * .8, .6, { z: p * .32, y: 4, couleur: '#a8a698', trait: false }); f.boite(9, 10, .8, { x: l * .2, y: h * .3, z: p * .3, couleur: ton(c0, -.08) }); break;
    case 'corde': f.barre([-l * .3, h * .24, 0], [-l * .3, h, 0], .6, { couleur: '#c9a86a', cotes: 5 }); f.barre([l * .3, -60, 0], [l * .3, h, 0], .6, { couleur: '#c9a86a', cotes: 5 }); f.tour([[l * .3, 0], [l * .46, h * .16], [l * .4, h * .16], [l * .26, 1]], { x: -l * .3, couleur: c0, cotes: 14 }); f.sphere(5, { x: -l * .3, y: h * .15, couleur: '#a83a2c', cotes: 8 }); break;
    case 'baleine': { const L = []; for (let i = 0; i <= 14; i++) L.push([-l / 2 + i * l / 14, h * .62 + Math.sin(i * .24) * 8, 0]); f.tube(L, 2.6, { couleur: c0, cotes: 8 }); for (let i = 0; i < 12; i++) { const x = -l * .22 + i * 9, r = 20 - Math.abs(i - 4) * 1.6; for (const s of [-1, 1]) f.tube([[x, h * .66, 0], [x - 2, h * .5, s * r], [x - 5, h * .12, s * r * .8]], 1, { couleur: c0, cotes: 5 }); } f.prisme([[0, 0], [46, 6], [50, 16], [20, 22], [0, 18]], 16, { x: -l / 2 - 40, y: h * .4, couleur: c0 }); for (const s of [-1, 1]) f.tube([[-l / 2, h * .4, s * 7], [-l / 2 - 26, h * .24, s * 11], [-l / 2 - 46, h * .4, s * 3]], 1.6, { couleur: c0, cotes: 6 }); for (const s of [-1, 1]) f.barre([l / 2, h * .66, 0], [l / 2 + 22, h * .74, s * 18], 2, { r2: .8, couleur: c0 }); for (const x of [-60, 50]) f.barre([x, h * .7, 0], [x, 150, 0], .3, { couleur: FONTE, cotes: 4 }); break; }
    case 'planetes': f.barre([0, h * .5, 0], [0, 130, 0], .8, { couleur: LAITON, cotes: 6 }); f.sphere(11, { y: h * .4, couleur: '#f0c24a', lueur: .9, cotes: 18 }); [[20, 2.4, '#a8a698'], [28, 3.6, '#e0b070'], [37, 3.8, '#4f9ac0'], [45, 3, '#c8503c'], [54, 7, '#d8a878'], [60, 5.6, '#d8c48f']].forEach(([r, k, q], i) => { const a = i * 1.7; f.tore(r, .35, { y: h * .4 - 4 + i, couleur: LAITON, cotes: 40, tube: 5, trait: false }); f.sphere(k, { x: Math.cos(a) * r, y: h * .4 - 4 + i, z: Math.sin(a) * r, couleur: q, cotes: 12 }); if (i === 5) f.tore(9, .8, { x: Math.cos(a) * r, y: h * .4 + 1, z: Math.sin(a) * r, rx: .4, couleur: CREME, cotes: 18 }); }); break;
    case 'bouquet': f.barre([0, h * .8, 0], [0, h * 1.1, 0], .3, { couleur: '#c9a86a', cotes: 4 }); for (let i = 0; i < 9; i++) { const a = i * 2.4; f.barre([0, h * .82, 0], [Math.cos(a) * l * .4, al() * h * .2, Math.sin(a) * p * .4], .5, { r2: 1.6, couleur: i % 3 ? c0 : ton(c0, .25), cotes: 5, souple: .2 }); } break;
    case 'guirlande': { const L = []; for (let i = 0; i <= 12; i++) { const t = i / 12; L.push([-l / 2 + t * l, h - h * 3 * t * (1 - t), 0]); } f.tube(L, .4, { couleur: FONTE, cotes: 4, trait: false }); for (let i = 1; i < 12; i++) f.sphere(2.2, { x: L[i][0], y: L[i][1] - 3, couleur: '#ffe09a', lueur: 1, ey: 1.3, cotes: 8 }); break; }
    case 'pendue': case 'plante': { const y0 = m.forme === 'pendue' ? h * .5 : 0, r = m.forme === 'pendue' ? 9 : 12; f.tour([[r * .7, 0], [r, r * 1.2], [r * .9, r * 1.2], [0, r]], { y: y0, couleur: v ? '#c8733f' : '#b5623c', cotes: 16 }); if (m.forme === 'pendue') for (let i = 0; i < 3; i++) f.barre([Math.cos(i * 2.09) * r, y0 + r, Math.sin(i * 2.09) * r], [0, h * 1.25, 0], .3, { couleur: '#c9a86a', cotes: 4 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, R1 = l * .5 * (.6 + al() * .4), ht = y0 + r * 1.2, up = m.forme === 'pendue' ? 7 : h * .34, L = [[0, ht, 0], [Math.cos(a) * R1 * .5, ht + up, Math.sin(a) * R1 * .5], [Math.cos(a) * R1, m.forme === 'pendue' ? ht - 12 * (.4 + al()) : ht + up * .5, Math.sin(a) * R1]]; f.tube(L, .4, { couleur: '#4c6b45', cotes: 3, trait: false }); for (let k = 1; k <= 5; k++) { const t = k / 5, q = t < .5 ? [0, 1, t * 2] : [1, 2, t * 2 - 1], A = L[q[0]], B = L[q[1]]; f.sphere(3.4 - t * 1.6, { x: A[0] + (B[0] - A[0]) * q[2], y: A[1] + (B[1] - A[1]) * q[2], z: A[2] + (B[2] - A[2]) * q[2], ex: 1.5, ey: .3, ry: -a, couleur: i % 2 ? c(0) : c(1), cotes: 5, etages: 3, souple: .4 }); } } break; }
    case 'plante-large': case 'arbuste': cyl(l * .2, l * .26, h * .24, { couleur: '#b5623c', cotes: 16 }); f.barre([0, h * .2, 0], [2, h * .6, 0], 2, { r2: 1.2, couleur: SOMBRE }); for (let i = 0; i < (m.forme === 'arbuste' ? 9 : 11); i++) { const a = i * 2.4, r = l * .34, y = h * (.5 + .45 * al()); if (m.forme === 'arbuste') { f.sphere(l * .19, { x: Math.cos(a) * r, y, z: Math.sin(a) * r, bosses: .3, couleur: i % 2 ? c0 : ton(c0, .16), cotes: 9, etages: 6, souple: .25 }); if (i % 2) f.sphere(3.4, { x: Math.cos(a) * r * 1.4, y: y - 5, z: Math.sin(a) * r * 1.4, couleur: '#e6c83a', cotes: 8 }); } else { f.barre([0, h * .4, 0], [Math.cos(a) * r, y, Math.sin(a) * r], .7, { couleur: '#4c6b45' }); f.sphere(l * .2, { x: Math.cos(a) * r * 1.3, y, z: Math.sin(a) * r * 1.3, ey: .12, rz: .4, couleur: i % 2 ? c0 : ton(c0, .14), cotes: 9, etages: 4, souple: .3 }); } } break;
    case 'cactus': cyl(l * .42, l * .5, h * .34, { couleur: '#b5623c' }); f.sphere(l * .34, { y: h * .6, ey: 1.5, couleur: c0, cotes: 10, bosses: .1 }); f.sphere(l * .1, { y: h, couleur: '#e8709a', cotes: 6 }); break;
    case 'rosette': cyl(l * .36, l * .42, h * .5, { couleur: '#8fb4c0' }); for (let i = 0; i < 10; i++) f.sphere(l * .15, { x: Math.cos(i * 2.4) * l * .06 * Math.sqrt(i) * 1.6, y: h * .62 + (10 - i) * .3, z: Math.sin(i * 2.4) * l * .06 * Math.sqrt(i) * 1.6, ey: .5, couleur: ton(c0, i * .02), cotes: 7, etages: 4 }); break;
    case 'orchidee': cyl(l * .28, l * .34, h * .22, { couleur: BLANC }); f.tube([[0, h * .2, 0], [2, h * .6, 0], [8, h * .92, 2], [14, h * .84, 3]], .5, { couleur: '#5f8a4f', cotes: 5 }); for (let i = 0; i < 5; i++) f.sphere(3, { x: 4 + i * 2.6, y: h * (.78 + Math.sin(i) * .08), z: 2, ez: .4, couleur: c(i), cotes: 7, souple: .3 }); for (let i = 0; i < 4; i++) f.sphere(7, { x: Math.cos(i * 1.6) * 6, y: h * .24, z: Math.sin(i * 1.6) * 5, ey: .2, ez: .5, ry: i, couleur: '#4f8a4a', cotes: 7 }); break;
    case 'arrosoir': cyl(l * .24, l * .24, h * .66, { couleur: c0, cotes: 16, brille: .4 }); f.barre([l * .2, h * .2, 0], [l * .62, h * .8, 0], 1.6, { r2: 1, couleur: c0 }); f.cylindre(3.4, 1.6, 2.6, { x: l * .64, y: h * .8, rz: -.6, couleur: c0 }); f.tore(h * .3, 1, { x: -l * .16, y: h * .62, axe: 'z', arc: [.6, 3.6], couleur: c0 }); break;
    /* encombrements des machines (B, E et D les remplacent) */
    case 'micro': bt(l, 3, p, { couleur: FONTE, biseau: 1 }); bt(l * .25, h * .72, p * .22, { y: 3, z: -p * .32, couleur: c0, biseau: .8 }); cyl(l * .14, l * .14, h * .5, { y: h * .5, z: p * .06, couleur: c0, brille: .7, cotes: 24 }); bt(l * .8, 1.4, p * .56, { y: h * .36, couleur: FONTE }); cyl(l * .2, l * .2, 3, { y: h * .5, z: p * .06, couleur: c(1), cotes: 24, brille: .7 }); f.cylindre(3.4, 3.4, l * .56, { axe: 'x', y: h * .26, z: -p * .32, couleur: LAITON, cotes: 20, brille: .8 }); break;
    case 'console': bt(l, 72, p, { couleur: ton(c0, -.05), biseau: 2 }); bt(l + 3, 5, p + 4, { y: 72, couleur: c0, biseau: 1.4 }); f.prisme([[-22, 0], [24, 0], [24, 8], [8, 14], [2, 42], [-22, 42]], l - 8, { axe: 'x', y: 77, z: -6, couleur: c0 }); /* écran vert penché */ f.groupe({ y: 107, z: 3.6, rx: -.21 }, () => { bt(42, 30, 2, { centre: true, couleur: '#b9b49c', biseau: 3 }); f.boite(33, 22, 1, { centre: true, z: 1.4, couleur: '#6fd48c', lueur: 1, biseau: 2 }); f.tube([[-14, -4, 2.2], [-6, 5, 2.2], [0, -5, 2.2], [7, 6, 2.2], [14, -3, 2.2]], .5, { couleur: '#d8ffe0', trait: false }); }); for (let i = 0; i < 18; i++) f.cylindre(i % 6 === 5 ? 2.4 : 1.2, i % 6 === 5 ? 2.4 : 1.2, 1.4, { x: -26 + (i % 6) * 10, y: 87 - (i / 6 | 0) * 1.8, z: 8 + (i / 6 | 0) * 4.4, couleur: ['#c8503c', '#d9b45a', FONTE][i % 3], cotes: 10, trait: i % 6 === 5 }); f.boite(l * .42, 50, 1, { x: -l * .22, y: 10, z: p / 2, couleur: ton(c0, -.1) }); break;
    case 'colonne': bt(l, 72, p, { couleur: ton(c0, -.05), biseau: 2 }); bt(l + 3, 5, p + 4, { y: 72, couleur: c0, biseau: 1.4 }); f.tour([[19, 0], [19, 6], [13, 9], [13, 22], [17, 24], [17, 34], [13, 36], [13, 50], [16, 52], [16, 62], [12, 64], [12, 78], [15, 80], [15, 98], [13, 104], [13, 118], [9, 123], [5, 124], [5, 128]], { x: -16, y: 77, z: -8, couleur: c(1), cotes: 28, brille: .5 }); for (const [y, r] of [[96, 5], [118, 4], [140, 5]]) for (const s of [-1, 1]) f.cylindre(r, r, 9, { axe: 'x', x: -16 + s * 20, y, z: -4, couleur: '#8f9a94', cotes: 16, brille: .5 }); f.cylindre(9, 9, 2, { axe: 'z', x: -16, y: 88, z: 10, couleur: '#7fd08a', lueur: 1, cotes: 18 }); f.tube([[-16, 203, -8], [-30, 206, -14], [-40, 190, -20], [-42, 120, -26]], 2, { couleur: FONTE, cotes: 8 }); f.groupe({ x: 24, y: 78, z: 6, rx: -.12 }, () => { bt(34, 24, 8, { y: 6, couleur: '#3a4246', biseau: 1.4 }); f.boite(29, 18, .6, { y: 9, z: 4, couleur: '#4f6f78', trait: false }); f.boite(10, 7, 6, { couleur: '#3a4246' }); }); for (let i = 0; i < 8; i++) f.cylindre(1.2, 1.2, 1.2, { x: 6 + i * 4.4, y: 77, z: 28, couleur: i % 3 ? CREME : '#c8503c', cotes: 8, trait: false }); f.boite(l * .3, 40, 1, { x: l * .3, y: 20, z: p / 2, couleur: ton(c0, -.1) }); break;
    case 'etuve': bt(l, h, p, { couleur: c0, biseau: 3 }); f.boite(l - 8, 13, 1, { y: h - 17, z: p / 2, couleur: '#59636a', trait: false }); for (let i = 0; i < 4; i++) f.cylindre(2.6, 2.6, 2, { axe: 'z', x: l * .1 + i * 9, y: h - 10.5, z: p / 2 + .6, couleur: i ? CREME : '#c8503c', cotes: 12 }); f.boite(24, 7, .6, { x: -l * .28, y: h - 14, z: p / 2 + .8, couleur: '#e8a24a', lueur: 1, trait: false }); for (const s of [-1, 1]) f.groupe({ x: s * l * .24, z: p / 2 }, () => { f.boite(l * .47, 146, 4, { y: 26, z: 1, couleur: ton(c0, -.04), biseau: 1 }); f.boite(l * .35, 126, 1, { y: 36, z: 3, couleur: '#e8b45c', lueur: .98, trait: false }); for (let k = 0; k < 5; k++) { f.boite(l * .35, 1.6, 2, { y: 40 + k * 25, z: 3.6, couleur: '#a8906a' }); for (let i = 0; i < 4; i++) f.cylindre(4.4, 4.4, 2.6, { x: -13.5 + i * 9, y: 41.6 + k * 25 + (i + k) % 2 * 2.8, z: 3.4, couleur: ['#d8b070', '#6f9e5a', '#e07a3a', '#e6d8b0', '#a85a6a', '#5a8f86'][(i * 2 + k) % 6], cotes: 12 }); } f.boite(2, 40, 3, { x: -s * l * .2, y: 80, z: 4.4, couleur: '#8f9a94', biseau: .5 }); }); for (let i = 0; i < 6; i++) f.boite(l * .5, 1, .5, { x: l * .18, y: 8 + i * 2.4, z: p / 2, couleur: '#8f9590', trait: false }); break;
    case 'hotte': f.boite(l, 74, p, { couleur: c(1), motif: 'boisy', biseau: .6 }); for (const x of [-.25, .25]) { f.boite(l * .46, 52, 1.4, { x: x * l, y: 12, z: p / 2, couleur: ton(c(1), .1), motif: 'boisy' }); f.sphere(1.6, { x: x * l * .4, y: 40, z: p / 2 + 2, couleur: LAITON, cotes: 8 }); } f.boite(l + 3, 5, p + 3, { y: 74, couleur: CREME }); for (const s of [-1, 1]) for (const q of [-1, 1]) f.boite(3, 62, 3, { x: s * (l / 2 - 2), y: 79, z: q * (p / 2 - 2), couleur: '#8f9a94' }); f.boite(l, 62, 1.4, { y: 79, z: -p / 2 + 1, couleur: '#c8d0ca', trait: false }); f.boite(l, 3, 3, { y: 112, z: p / 2 - 1, couleur: '#8f9a94' }); f.boite(l + 4, 4, p + 4, { y: 139, couleur: '#8f9a94' }); f.lisse(false); f.boite(l + 2, 26, p + 2, { y: 143, l2: 26, p2: 26, couleur: c0 }); f.lisse(true); f.cylindre(12, 12, 62, { y: 168, couleur: '#8f9a94', cotes: 18, brille: .4 }); break;
    case 'tiroirs': for (let i = 0; i < 5; i++) { const x = -l / 2 + (i + .5) * l / 5, g = i === 1 || i === 2; for (let j = 0; j < (g ? 2 : 4); j++) { const H = g ? (j ? 17 : 52) : 17, y = g ? (j ? 54 : 0) : j * 18; f.boite(l / 5 - 3, H - 1, 1.8, { x, y, couleur: c0, motif: g && !j ? 'boisy' : 'boisx', biseau: .5 }); if (g && !j) f.sphere(1.5, { x: x + (i === 1 ? 14 : -14), y: 30, z: 2, couleur: LAITON, cotes: 8, brille: .8 }); else f.cylindre(4.4, 4.4, 2.4, { x, y: y + H * .42, z: 1, axe: 'z', arc: [PI, PI * 2], couleur: LAITON, brille: .9, cotes: 12 }); } } break;
    case 'classeur': bt(l, h, p, { couleur: c0, biseau: .8 }); for (let i = 0; i < 4; i++) { f.boite(l - 5, h / 4 - 4, 1, { y: 2 + i * h / 4, z: p / 2, couleur: ton(c0, .1), biseau: .3 }); f.boite(10, 2, 2, { y: 10 + i * h / 4, z: p / 2 + 1, couleur: LAITON, brille: .8 }); f.boite(12, 5, .6, { y: 18 + i * h / 4, z: p / 2 + .8, couleur: '#e6dcc0', trait: false }); } break;
    case 'biblio': f.boite(l, 66, p, { couleur: c0, motif: 'boisx' }); for (const s of [-1, 1]) { f.boite(l * .44, 54, 1.4, { x: s * l * .235, y: 6, z: p / 2, couleur: ton(c0, .14), motif: 'boisy', biseau: .5 }); f.sphere(1.6, { x: s * 5, y: 36, z: p / 2 + 2, couleur: LAITON, cotes: 8 }); f.boite(4, h - 66, p - 8, { x: s * (l / 2 - 2), y: 66, z: -4, couleur: c0, motif: 'boisy' }); } f.boite(l, h - 66, 1.6, { y: 66, z: -p / 2 + .8, couleur: ton(c0, -.3), motif: 'boisy', trait: false }); for (let i = 0; i < 5; i++) f.boite(l - 5, 2.6, p - 8, { y: 69 + i * 32 + (i === 4 ? 3 : 0), z: -4, couleur: ton(c0, .08), motif: 'boisx' }); f.boite(l + 8, 6, p + 2, { y: h - 6, couleur: ton(c0, .06), motif: 'boisx', biseau: 1.4 }); f.boite(l + 4, 5, p + 3, { y: 65, couleur: ton(c0, .06), motif: 'boisx', biseau: 1 }); break;
    case 'porte': f.boite(l, h, 4.4, { couleur: c0, motif: 'boisy', biseau: .4 }); for (const [y, H] of [[14, 74], [104, 84]]) for (const s of [-1, 1]) for (const z of [-1, 1]) f.boite(l * .34, H, .8, { x: s * l * .22, y, z: z * 2.4, couleur: ton(c0, -.1), biseau: .3 }); for (const z of [-1, 1]) f.sphere(3, { x: -l * .4, y: 98, z: z * 5, couleur: LAITON, brille: .9, cotes: 12 }); break;
    case 'equerre': f.barre([0, 0, -p / 2 + 2], [0, h, p / 2 - 4], 4.4, { couleur: c0, cotes: 4 }); f.boite(8, h, 5, { z: -p / 2, couleur: c0 }); break;
    case 'chaine': for (let i = 0; i < 26; i++) f.tore(1.9, .55, { y: 12 + i * 5.2, axe: i % 2 ? 'z' : 'x', couleur: c0, cotes: 8, tube: 5, trait: i % 2 === 0 }); f.tore(5, 1.4, { y: 4, axe: 'z', arc: [2.4, 6.6], couleur: LAITON }); f.cylindre(11, 11, 5, { axe: 'z', y: h, couleur: SOMBRE, cotes: 20 }); f.cylindre(3, 3, 8, { axe: 'z', y: h, couleur: LAITON, cotes: 12 }); break;
    case 'siege': for (let i = 0; i < 5; i++) { const a = i * PI * .4; f.barre([0, 9, 0], [Math.cos(a) * 24, 5, Math.sin(a) * 24], 1.6, { couleur: FONTE }); f.sphere(2.6, { x: Math.cos(a) * 24, y: 2.6, z: Math.sin(a) * 24, couleur: FONTE, cotes: 8 }); } cyl(2.4, 2.4, 36, { y: 8, couleur: '#8f9a94' }); bt(44, 7, 42, { y: 44, couleur: c0, biseau: 3 }); f.barre([0, 46, -19], [0, 66, -23], 1.8, { couleur: FONTE }); bt(38, 26, 6, { y: 62, z: -23, rx: -.1, couleur: c0, biseau: 2.6 }); break;
    case 'marchepied': f.boite(l, 4, 24, { y: h - 4, z: -8, couleur: c0, motif: 'boisx', biseau: .6 }); f.boite(l, 4, 20, { y: h * .46, z: 14, couleur: c0, motif: 'boisx', biseau: .6 }); for (const s of [-1, 1]) { f.barre([s * l * .42, 0, -20], [s * l * .4, h - 4, -10], 2.4, { cotes: 4, couleur: ton(c0, -.12) }); f.barre([s * l * .42, 0, 22], [s * l * .4, h - 4, -4], 2.4, { cotes: 4, couleur: ton(c0, -.12) }); } break;
    case 'coffre': f.boite(l, h * .62, p, { couleur: c0, motif: 'boisx', biseau: .6 }); f.boite(l - 5, 1, p - 5, { y: h * .62, couleur: '#5a3a24', trait: false }); f.boite(l, p, 4, { y: h * .62, z: -p / 2, rx: -.35, couleur: ton(c0, .08), motif: 'boisx', biseau: .5 }); for (let i = 0; i < 5; i++) f.sphere(5, { x: -14 + i * 7, y: h * .64, z: (i % 2) * 8 - 4, bosses: .5, couleur: '#d8c8a4', cotes: 7 }); f.boite(7, 6, 1, { y: h * .4, z: p / 2, couleur: LAITON }); break;
    case 'barre': cyl(1.1, 1.1, l, { axe: 'x', y: h - 4, z: 6, couleur: c0, brille: .9 }); for (const s of [-1, 1]) f.barre([s * l * .46, h - 4, 0], [s * l * .46, h - 4, 6], 1.4, { couleur: c0 }); f.lisse(false); f.boite(20, 27, 3, { x: -8, y: h - 30, z: 6, couleur: '#e6dfcc', souple: .1 }); break;
    default: bt(l, h, p, { couleur: c0 }); } };

for (const q of P) if (/^m-|^ardoise|^classeur/.test(q.modele)) q.v = 0;

/* ═════════ 4. les cartes : images détourées (images/planches.json), découpées et posées ═════════
   { planche, objet, x, y, z, ry, h (cm ; la largeur suit l'image), pose, lot, gag }  y = bas de la carte.
   pose : 'mur' punaisée à plat · 'debout' posée au fond, contre quelque chose · 'pend' accrochée par le haut. Elles sont peintes vues d'un peu haut : jamais au milieu, jamais tournées vers l'œil, toujours de face sur leur mur.
   Ôtent de la pièce leurs doubles en volume (REMPLACES). */
const REMPLACES = new Set(['patere-blouse', 'parapluies']); for (let i = P.length - 1; i >= 0; i--) if (REMPLACES.has(P[i].modele)) P.splice(i, 1);
const CARTES = [], carte = (planche, objet, x, y, z, ry, h, pose, lot, gag) => CARTES.push({ id: 'c' + CARTES.length, planche, objet, x, y, z, ry, h, pose, lot, gag: gag || null }), D_ = -PI / 2;
/* traces, dans le labo */
carte('traces', 'blouse', 172, 88, -258.4, 0, 100, 'pend', 'fond', 'gag:blouse'); carte('traces', 'parapluie', 296, 0, 152, D_, 82, 'debout', 'droite'); carte('traces', 'chapeau', 296, 78, 178, D_, 15, 'debout', 'droite'); carte('traces', 'cle', 294.8, 120, 6, D_, 13, 'pend', 'droite'); carte('traces', 'echarpe', 276, 92, -7.2, 0, 44, 'pend', 'droite');
carte('traces', 'lunettes', 213.6, 112, -146, D_, 9, 'pend', 'droite', 'gag:lunettes'); carte('traces', 'gants', 213.6, 50, -206, D_, 21, 'pend', 'droite'); carte('traces', 'livres', 294, 206, -52, D_, 17, 'debout', 'droite');
carte('traces', 'crane', -298, 88, -128, PI / 2, 21, 'debout', 'verriere'); carte('traces', 'cactus', -176, 119, -243, 0, 19, 'debout', 'fond'); carte('traces', 'pomme', -254, 125, -246, 0, 8, 'debout', 'fond'); carte('traces', 'lampe', -88, 77, -247, 0, 46, 'debout', 'fond'); carte('traces', 'montre', -146, 77, -247, 0, 12, 'debout', 'fond');
carte('traces', 'craies', -76, 106, -247, 0, 9, 'debout', 'fond', 'gag:ardoise'); carte('traces', 'eponge', -6, 106, -247, 0, 6.5, 'debout', 'fond', 'gag:ardoise'); carte('traces', 'crayon', -48, 106, -247.4, 0, 8, 'debout', 'fond');
carte('traces', 'fougere', -196, 230, -252, 0, 40, 'debout', 'galerie'); carte('traces', 'reveil', -298, 88, -166, PI / 2, 15, 'debout', 'verriere');
/* papiers : sur ce que les murs peints n'ont pas, meubles, étuve, couloir */
carte('affiches', 'cercles', 74, 150, -183.4, 0, 15, 'mur', 'fond'); carte('affiches', 'brulee', 282, 148, -7.4, 0, 21, 'mur', 'droite'); carte('affiches', 'ballon', 288, 176, -7.4, 0, 18, 'mur', 'droite'); carte('affiches', 'plage', -268, 96, -215.2, 0, 11, 'mur', 'fond'); carte('affiches', 'ruban', -268, 60, -215.2, 0, 17, 'mur', 'fond'); carte('affiches', 'fusee', -183, 40, -180.4, 0, 21, 'mur', 'fond'); carte('affiches', 'diatomees', -108, 18, -180.4, 0, 26, 'mur', 'fond');
carte('affiches', 'chauve-souris', 332, 108, 12.6, 0, 46, 'mur', 'couloir'); carte('affiches', 'ciel', 380, 108, 12.6, 0, 46, 'mur', 'couloir'); carte('affiches', 'lune', 428, 108, 12.6, 0, 46, 'mur', 'couloir'); carte('traces', 'pantoufles', 352, 0, 16, 0, 12, 'debout', 'couloir', 'gag:couloir'); carte('affiches', 'volcan', 340, 100, 101.4, PI, 50, 'mur', 'couloir'); carte('affiches', 'meduse', 400, 100, 101.4, PI, 50, 'mur', 'couloir');
/* cuisine (x 500 à 840, mur du fond z −130) */
carte('traces', 'croissant', 548, 90, -124, 0, 10, 'debout', 'cuisine', 'gag:cuisine'); carte('traces', 'tasse', 580, 90, -124, 0, 11, 'debout', 'cuisine'); carte('traces', 'radio', 806, 90, -124, 0, 22, 'debout', 'cuisine', 'gag:radio'); carte('traces', 'orchidee', 664, 90, -124, 0, 34, 'debout', 'cuisine');
['chien', 'monstre', 'montagne', 'calendrier', 'microscope', 'scarabee', 'papillon', 'fleur-coupe', 'fougere', 'prisme'].forEach((o, i) => carte('affiches', o, 838.6, 104 + (i % 2) * 46, -96 + (i >> 1) * 52, D_, i < 4 ? 26 : 40, 'mur', 'cuisine'));
/* à plat sur la table de chêne : ces deux-là sont dessinés vraiment de dessus */
CARTES.push({ id: 'c-buvard', planche: 'affiches', objet: 'buvard', x: -154, y: 82.3, z: 122, ry: .5, h: 22, pose: 'plat', lot: 'optique', gag: null }, { id: 'c-enveloppe', planche: 'affiches', objet: 'enveloppe', x: -158, y: 82.3, z: 198, ry: 1.2, h: 12, pose: 'plat', lot: 'optique', gag: null });
carte('traces', 'carnet', -234, 119, -243, 0, 14, 'debout', 'fond');

/* étiquettes : ce que porte chaque flacon, pot ou bocal (jamais de mot). Bande courbe collée à la paroi, h 5,5 cm, tournée vers l'œil au repos */
const ETIQUETTES = {
  experiences: { glace_chaude: 'flocon', pluie_or: 'cristal', indicateurs_ph: 'fleur', cuivre_ammoniac: 'vague', sang_pharaon: 'racine', tests_flamme: 'flamme', arbre_argent: 'feuille', horloge_iode: 'lune', bleu_bouteille: 'goutte', luminol: 'etoile', fluorescence: 'soleil', reaction_oscillante: 'oeil' },
  cuisine: { eau: 'goutte', citron: 'citron', chou_rouge: 'chou', oeuf: 'oeuf', sucre: 'sucre', bicarbonate: 'sel' },
  melangeur: { 'larme-de-lune': 'lune', 'poudre-de-tonnerre': 'eclair', 'jus-de-nuit': 'etoile', 'ecailles-de-dragon': 'serpent', 'rire-en-flacon': 'bouche', 'sable-chatouille': 'sel', 'gelee-d-echo': 'coquillage', 'moustache-de-comete': 'soleil', 'sirop-de-lundi': 'nuage', 'poivre-d-orage': 'explosion', 'bulle-ancienne': 'bulle', 'encre-peureuse': 'tentacule', 'confiture-de-volcan': 'volcan', 'plume-de-fantome': 'plume', 'vis-sans-fin': 'copeaux', 'chaussette-gauche': 'champignon' },
  /* au décor : sur les pots et flacons posés, par rang de pose */
  decor: ['feuille', 'goutte', 'cristal', 'soleil', 'fleur', 'lune', 'flocon', 'plume', 'racine', 'etoile', 'sel', 'coquillage'], danger: 'crane' };

/* le repaire (mètres) : bocaux de VERRE en volume, une créature dedans ; la plante et la moisissure changent d'attitude */
const bocal = (objet, x, y, z, h, teinte) => ({ id: 'obj:' + objet, objet, x, y, z, h, r: h * .36, teinte, carte: h * .62, dy: h * .1 });
const CREATURES = {
  bocaux: [bocal('oeil-poisson', -1.95, 1.62, -1.05, .30, [.80, .97, .86]), bocal('poulpe', -1.62, 1.62, -1.10, .34, [.86, .95, .98]), bocal('cornichon', 1.52, 1.42, -1.10, .36, [.88, .98, .76]), bocal('cerveau', 1.90, 1.42, -1.05, .32, [.97, .88, .95]), bocal('meduse', 1.56, 2.00, -1.10, .38, [.80, .92, .99]), bocal('patate', 1.94, 2.00, -1.05, .32, [.97, .93, .80])],
  plante: { id: 'obj:plante', x: 1.18, y: .88, z: -.24, h: .52, repos: 'plante-reveillee', attitudes: { arrivee: 'plante-dort', reveil: 'plante-baille', effleuree: 'plante-surprise', touchee: 'plante-vexee', insiste: 'plante-dos', arrosee: 'plante-rit', raisin: 'plante-mache', repue: 'plante-amoureuse', fumee: 'plante-eternue', menace: 'plante-dents', refuse: 'plante-non' },
    suite: { 'plante-baille': ['plante-reveillee', 1.6], 'plante-surprise': ['plante-reveillee', 1.2], 'plante-vexee': ['plante-reveillee', 9], 'plante-dos': ['plante-vexee', 14], 'plante-rit': ['plante-reveillee', 3], 'plante-mache': ['plante-amoureuse', 2.4], 'plante-amoureuse': ['plante-reveillee', 6], 'plante-eternue': ['plante-vexee', .9], 'plante-dents': ['plante-reveillee', 2], 'plante-non': ['plante-vexee', 1.4] }, sommeil: 45 },
  moisi: { id: 'obj:echecs', x: -1.12, y: .88, z: -.24, h: .27, repos: 'moisi-reflechit', echiquier: { x: -1.12, y: .88, z: .02, cote: .34 }, attitudes: { joue: 'moisi-joue', gagne: 'moisi-triomphe', perd: 'moisi-furieuse', attend: 'moisi-dort', renverse: 'moisi-renverse' }, suite: { 'moisi-joue': ['moisi-reflechit', 1.1], 'moisi-triomphe': ['moisi-reflechit', 4], 'moisi-furieuse': ['moisi-renverse', 1.8], 'moisi-renverse': ['moisi-reflechit', 2.6] }, sommeil: 30 } };
PC.PLAN = { modeles: M, poses: P, verres: V, profilVerre, themes: THEMES, ebauche, piece, vues: VUES, murs: MURS, repaire: REPAIRE, taillePeinture: IMG, cartes: CARTES, etiquettes: ETIQUETTES, creatures: CREATURES, enveloppe, ilot: { ry: RI, versMonde: (x, z) => [x * ci + z * si, -x * si + z * ci] },
  /* teintes des liquides de décor : absorption par cm [r, v, b] */
  liquides: [[.02, .13, .19], [.02, .06, .28], [.17, .05, .02], [.03, .15, .06], [.13, .02, .10], null] };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
