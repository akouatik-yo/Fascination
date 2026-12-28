/* Badaboum & Fils · les missions (réglées sur le moteur, d'après MISSIONS.md), le jugement, et le bureau.
   Les données et BF.juger tournent aussi dans Node (essais) ; l'écran seulement dans la page.
   Distances des voisins depuis la façade, en mètres ; « tas » = hauteur maximale de ce qui reste. */
(function (g) {
'use strict';
const BF = g.BF = g.BF || {};
BF.SEUIL_VOISIN = .45;
const T = (l) => l.split(',').map((q) => { const [accroche, type, t, sens] = q.trim().split(/\s+/); return { accroche, type, t: +t, sens }; });
const odette = (cote, d) => ({ id: 'odette', cote, d, nom: 'Odette' });

const LOCALES = [
  { id: 'mimosas', num: 1, chapitre: 1, nom: 'Les Mimosas', client: 'M. Tournevelle', phrase: '« Je veux me garer. J’ai une trottinette. »', structure: 'mimosas', style: 'logements', decor: 'banlieue', vignette: { e: 4, tx: 3 }, prix: 240,
    voisins: [odette(1, 12)], stock: { timide: 4 }, tas: 5.6, demo: T('A0 timide 0,B0 timide 0'),
    etoiles: [{ t: 'Tout par terre' }, { t: '2 charges seulement', ok: (b, c) => c.length <= 2 }, { t: 'Gravats près du pied', ok: (b) => Math.max(b.debord.gauche, b.debord.droite) <= 3.6 }],
    bravo: '« La trottinette tient. De justesse : il l’a garée en travers. »', rates: ['« Il en reste. Beaucoup, même. »', 'Rien coupé, rien tombé. C’est cohérent.'] },
  { id: 'pluvier', num: 2, chapitre: 1, nom: 'La Tour Pluvier', client: 'Mme Pluvier', phrase: '« J’ai hérité d’une tour et d’un trou. Mettez l’une dans l’autre. »', structure: 'pluvier', style: 'bureaux', decor: 'ville', vignette: { e: 8, tx: 2 }, prix: 520,
    voisins: [odette(-1, 5)], stock: { timide: 4, diva: 1 }, tas: 10, zone: [0, 28], zoneMin: .65, demo: T('C0 timide 0,A0 diva 1.2'),
    etoiles: [{ t: 'La tour dans le trou' }, { t: '2 charges seulement', ok: (b, c) => c.length <= 2 }, { t: '8 morceaux sur 10 dedans', ok: (b) => b.dansZone >= .8 }],
    bravo: '« Un trou, une tour : il n’y a plus ni l’un ni l’autre. Madame s’ennuie un peu. »', rates: ['« Elle penche. On va dire que c’était le projet. »', '« Le trou va bien, merci. »'] },
  { id: 'hotel', num: 3, chapitre: 1, nom: 'Grand Hôtel Moderne', client: 'M. Moderne', phrase: '« La boulangerie à gauche, la dame à droite. Vous avez ce qu’il y a entre. »', structure: 'hotel', style: 'hotel', decor: 'ville', vignette: { e: 8, tx: 4, noyau: 2 }, prix: 1010,
    voisins: [{ id: 'mie', modele: 'boulangerie', cote: -1, d: 3, nom: 'La boulangerie' }, odette(1, 2.5)], stock: { timide: 5, costaude: 1, retardataire: 2 }, tas: 10, demo: T('C0 timide 0,D0 timide 0,N0 costaude 0.3 gauche,B0 timide 0.6,A0 timide 1.1,E0 timide 1.1'),
    etoiles: [{ t: 'Tombé, voisins entiers' }, { t: '1 000 F au plus', ok: (b, c, p) => p <= 1000 }, { t: 'Gravats près du pied', ok: (b) => Math.max(b.debord.gauche, b.debord.droite) <= 5 }],
    bravo: '« Odette n’a pas renversé une goutte. Elle a remis un sucre. »', rates: ['« L’ascenseur est toujours là. Il attend quelqu’un. »', '« Il en reste un bon morceau. »'] },
  { id: 'acacias', num: 4, chapitre: 1, nom: 'La barre des Acacias', client: 'La crèche', phrase: '« Bébé vient de s’endormir. On ne vous dira pas combien de temps ça a pris. »', structure: 'immeuble', params: { nom: 'La barre des Acacias', etages: 5, tx: 10, tz: 1, noyau: null, enseigne: false }, style: 'logements', decor: 'banlieue', vignette: { e: 5, tx: 10 }, prix: 1160,
    voisins: [{ id: 'creche', modele: 'boulangerie', cote: 1, d: 8, nom: 'La crèche' }, odette(-1, 7)], stock: { timide: 8, grignoteuse: 1, ronfleuse: 1, diva: 1 }, tas: 6.1, bruitMax: 6, seuil: .15, demo: T('F0 ronfleuse 0,A0 timide 0.3,B0 timide 0.3,D0 timide 0.3,E0 timide 0.3,G0 timide 0.3,H0 timide 0.3,J0 timide 0.3,K0 timide 0.3'),
    etoiles: [{ t: 'Tombé sans réveiller Bébé' }, { t: '900 F au plus', ok: (b, c, p) => p <= 900 }, { t: 'Bruit 5,6 au plus', ok: (b) => b.bruit <= 5.6 }],
    bravo: '« Bébé a souri. C’était peut-être un gaz. »', rates: ['« La barre est toujours là. Bébé aussi. »', '« Un bout debout. On y met la crèche ? »'] },
  { id: 'noix', num: 5, chapitre: 2, nom: 'La noix', client: 'Confrérie du Casse-Noix', phrase: '« Elle fait trois mètres. Nous avons essayé avec les dents. »', structure: 'noix', style: 'bureaux', decor: 'usine', vignette: { fut: 1 }, prix: 410,
    voisins: [odette(1, 25), { id: 'noix', chose: 'noix', cote: 1, d: 15.5, l: 3, h: 3, p: 3, fragile: .3, nom: 'La noix' }, { id: 'voie', chose: 'voie', cote: -1, d: 6, l: 2, h: .6, p: 14, nom: 'La voie' }], stock: { costaude: 1, retardataire: 1, glaciale: 1, timide: 1 }, tas: 9, ouvrir: 'noix', demo: T('h20d costaude 0 droite,h0d retardataire 5'),
    etoiles: [{ t: 'La noix ouverte, voisins entiers' }, { t: 'Odette à peine poudrée', ok: (b) => coup(b, 'odette') < .12 }, { t: 'La voie à peine rayée', ok: (b) => coup(b, 'voie') < .1 }],
    bravo: '« Elle était vide. La Confrérie l’a très bien pris. Un membre pleure. »', rates: ['« La noix va très bien. »', '« Le train de 8 h 12 passera par la cheminée. »'] },
];
/* chapitres 2 à 4, d'après MISSIONS.md : jouables dès que BF.structures.<structure> existe.
   Rien n'est encore réglé sur le moteur : seuils, distances et « pistes » (solutions sur le papier) sont à éprouver.
   « tombé » : bilan.tombe tant que la mission n'a pas son propre « tas ». */
const F = (num, chapitre, structure, nom, client, phrase, o) => Object.assign({ id: structure, structure, num, chapitre, nom, client, phrase, style: 'bureaux', decor: 'ville', voisins: [], stock: {}, essai: true, vignette: { forme: structure }, prix: 0,
  etoiles: [{ t: o.contrat }, { t: o.e2, ok: o.ok2 }, { t: o.e3, ok: o.ok3 }] }, o);
/* mission 16, « la cheffe est là-haut » : une seule heure, tout le reste part au choc ou sur ordre */
function rue() {
  const c = (accroche, type, plus) => Object.assign({ accroche, type, t: 0 }, plus || {});
  return [c('1-A5', 'patronne', { id: 1 }), c('4-fleche', 'patronne', { id: 2, choc: true }),
    c('1-C0', 'timide', { chef: 1 }), c('1-C1', 'timide', { chef: 1 }), c('1-B0', 'timide', { chef: 1, t: .4 }),
    c('4-pied', 'costaude', { chef: 2, sens: 'gauche' }), c('5-C0', 'timide', { chef: 2 }), c('5-C1', 'timide', { chef: 2 }), c('5-B0', 'timide', { chef: 2, t: .4 }),
    c('7-C0', 'retardataire', { choc: true }), c('7-D0', 'retardataire', { choc: true }), c('3-rez-g', 'retardataire', { choc: true }), c('3-rez-d', 'retardataire', { choc: true })];
}
const vois = (id, cote, d, nom, plus) => Object.assign({ id, cote, d, nom }, plus || {});
const SUITE = [
  F(6, 2, 'chateau', 'Le champignon', 'Mlle Tournesol', '« Ils ont soif. Vous avez vingt minutes, ils commencent à se tourner vers la mairie. »', { decor: 'banlieue', prix: 870, contrat: 'L’eau dans le champ, serre et linge au sec', e2: 'Presque toute l’eau au champ', ok2: (b) => b.eauZone >= .9, e3: 'Le linge sans une goutte', ok3: (b) => coup(b, 'odette') < .03,
    essai: false, voisins: [{ id: 'odette', x: -16.5, d: 4, nom: 'Odette' }, { id: 'serre', x: 42, l: 10, h: 4, p: 9, modele: 'serre', nom: 'La serre' }], zoneAbs: { x0: 4, x1: 31 }, stock: { costaude: 1, retardataire: 3, timide: 2, moelleuse: 1, glaciale: 1 }, demo: T('h10d costaude 0 droite,h0d retardataire 4'), naif: T('cuve-d timide 0'),
    gagne: (b) => b.groupes.eau.tombe && b.eauZone >= .6 && coup(b, 'odette') <= .2 && coup(b, 'serre') <= .2 && !(b.mouilles || []).length, debout: (b) => !b.groupes.eau.tombe,
    bravo: '« Les tournesols se sont tournés vers nous. Tous. C’est un peu gênant. »', rates: ['« Linge : deuxième rinçage. Tomates : à l’eau. »', '« Très joli jet. Le champignon, lui, penche. »'] }),
  F(7, 2, 'refroidissement', 'Le grand oui', 'Les mariés', '« On a réservé la prairie. Personne ne nous a parlé de la tour. »', { decor: 'usine', prix: 940, contrat: 'Tombée, la noce à peine poudrée', e2: 'Des confettis sur la mariée', ok2: (b, c) => c.some((q) => q.type === 'farceuse'), e3: 'Odette sans une miette', ok3: (b) => coup(b, 'odette') < .03, poussiereMax: 3, temoin: 'noce',
    essai: false, voisins: [{ id: 'noce', x: -57, l: 8, h: 3, p: 12, modele: 'noce', nom: 'La noce' }, { id: 'odette', x: -54, z: 12, d: 28, nom: 'Odette' }], stock: { timide: 6, glaciale: 2, farceuse: 1 }, demo: T('D0 timide 0,E0 timide 0,F0 timide 0,sol-24 farceuse 0.5'), naif: T('A0 timide 0,B0 timide 0,C0 timide 0,D0 timide 0,E0 timide 0,F0 timide 0'),
    gagne: (b) => !!b.coque && b.groupes.tour.tombe && b.coque.etat !== 'courte' && coup(b, 'noce') <= .2 && ((b.voisins.find((v) => v.id === 'noce') || {}).poussiere || 0) <= 3, debout: (b) => !b.coque || b.coque.etat === 'courte',
    bravo: '« Elle a dit oui. On a dû lui faire répéter. »', rates: ['« La mariée est en beige. Elle dit que c’est voulu. »', '« Une tour plus courte. De sept mètres. C’est un début. »'] }),
  F(8, 2, 'silos', 'Les trois silos', 'M. Picore', '« Trois silos, 480 poules. Elles ont payé leur place. »', { decor: 'banlieue', prix: 300, budget: 300, contrat: 'Les trois par terre, 300 F au plus', e2: 'Une seule charge, 120 F au plus', ok2: (b, c, p) => c.length === 1 && p <= 120, e3: 'Le maïs au premier rang', ok3: (b) => coup(b, 'gradin') > .03,
    voisins: [{ id: 'odette', x: -8.25, d: 3, nom: 'Odette' }, { id: 'gradin', x: 56.75, l: 8, h: 5, p: 16, modele: 'poules', nom: 'Le gradin des poules' }], stock: { timide: 2, gonflable: 1, retardataire: 2, glaciale: 1 }, essai: false, demo: T('P-h0d timide 0'), naif: T('G-h0g retardataire 0,M-h0g retardataire 0'),
    gagne: (b) => ['P', 'M', 'G'].every((k) => b.groupes[k].tombe) && b.groupes.G.dx > 0 && coup(b, 'odette') <= .2, debout: (b) => !['P', 'M', 'G'].some((k) => b.groupes[k].tombe),
    bravo: '« Les poules ont applaudi. Enfin, elles ont mangé. »', rates: ['« Il en reste un. Les poules réclament. »', '« Odette a du maïs jusqu’au premier. »'] }),
  F(9, 3, 'viaduc', 'Le viaduc aux chèvres', 'Mme Tomme', '« Gardez-moi les trois dernières arches. J’y ai une fromagerie. Et des chèvres. Surtout des chèvres. »', { decor: 'montagne', prix: 500, budget: 500, contrat: 'Cinq arches tombées, trois debout', e2: 'Une seule pierre retirée', ok2: (b, c) => c.length === 1, e3: 'Toutes les chèvres sur leur toit', ok3: (b) => coup(b, 'fromagerie') < .05,
    essai: false, voisins: [{ id: 'fromagerie', x: 30, l: 6, h: 5, p: 5, fragile: .4, modele: 'fromagerie', nom: 'La fromagerie' }, { id: 'odette', x: 61.5, d: 4, nom: 'Odette' }], stock: { costaude: 1, timide: 2, retardataire: 1, glaciale: 1 }, demo: T('c5 timide 0'), naif: T('P1 costaude 0'),
    gagne: (b) => !!b.arches && [1, 2, 3, 4, 5].every((k) => b.arches[k - 1]) && ![6, 7, 8].some((k) => b.arches[k - 1]) && coup(b, 'fromagerie') <= .3, debout: (b) => !(b.arches || []).some(Boolean),
    bravo: '« Le fromage a pris un petit goût de pierre. Ça se vend plus cher. »', rates: ['« Fondue. »', '« Les chèvres sont saines, sauves et procédurières. »'] }),
  F(10, 3, 'ponton', 'Le ponton', 'Les Baigneurs frileux', '« Le tablier, entier, à plat, sur l’eau. On y mettra des serviettes. »', { decor: 'port', prix: 930, contrat: 'Un grand morceau de tablier à flot', e2: 'Les 90 mètres entiers', ok2: (b) => !!b.ponton && b.ponton.metres >= 89, e3: 'Pas une vague chez la voisine', ok3: (b) => coup(b, 'odette') < .03,
    essai: false, voisins: [{ id: 'odette', x: -104.5, d: 50, nom: 'Odette' }], stock: { timide: 4, grignoteuse: 1, costaude: 2 }, demo: T('S1 timide 0,S9 timide 0,S2 timide 0.8,S8 timide 0.8,K5 grignoteuse 2'), naif: T('K5 grignoteuse 0'),
    gagne: (b) => !!b.ponton && b.ponton.metres >= 70 && !b.ponton.dessus && b.groupes['pylone-g'].tombe && b.groupes['pylone-d'].tombe && coup(b, 'odette') <= .2, debout: (b) => !b.groupes['pylone-g'].tombe && !b.groupes['pylone-d'].tombe,
    bravo: '« L’eau est à onze degrés. Ils disent qu’elle est bonne. »', rates: ['« Deux toboggans. Interdits aux moins de six ans. »', '« Il est à plat. Au fond. »'] }),
  F(11, 3, 'grue', 'Les clés', 'Le capitaine du port', '« Les clés du conteneur sont dans le conteneur. Oui. Je sais. »', { decor: 'port', prix: 120, contrat: 'Conteneur ouvert, théières entières', e2: 'Une seule charge', ok2: (b, c) => c.length === 1, e3: 'Pas une miette chez Odette', ok3: (b) => coup(b, 'odette') < .03,
    essai: false, voisins: [{ id: 'odette', x: -31, d: 15, nom: 'Odette' }], stock: { timide: 1, jumelle: 1, grignoteuse: 1, glaciale: 1 }, demo: T('tirant timide 0'), naif: T('mat-d grignoteuse 0'),
    gagne: (b) => !!b.objets && b.objets.conteneur.etat === 'ouvert' && b.objets.theieres.etat === 'ferme' && b.nez < 8 && coup(b, 'odette') <= .2, debout: (b) => !b.objets || b.objets.conteneur.etat === 'ferme',
    bravo: '« C’étaient les clés d’un autre conteneur. »', rates: ['« Quatre mille théières. Zéro théière. »', '« Elle hésite encore. »'] }),
  F(12, 3, 'concerto', 'Concerto pour pont et grue', 'Le chef d’orchestre', '« Huit notes, régulières. Et à la fin, un grave. Un très grave. »', { decor: 'fjord', prix: 600, contrat: 'Huit ploufs en mesure, puis la grue', e2: 'Huit ploufs parfaits', ok2: (b) => { const n = (b.notes || []).slice().sort((x, y) => x - y); return n.every((v, i) => !i || Math.abs(v - n[i - 1] - 1.5) <= .2); }, e3: 'Moins de 600 F', ok3: (b, c, p) => p < 600,
    essai: false, duree: 24, figurants: [{ modele: 'orchestre', x: -136 }], voisins: [{ id: 'odette', x: -122, d: 3, nom: 'Odette' }], stock: { patronne: 2, retardataire: 8, grignoteuse: 1, costaude: 1, timide: 3 }, demo: T('P1 grignoteuse 0,grue costaude 9.8 gauche'), naif: T('P1 retardataire 0,P2 retardataire 0,P3 retardataire 0,P4 retardataire 0,P5 retardataire 0,P6 retardataire 0,P7 retardataire 0,P8 retardataire 0,grue costaude 10 gauche'),
    gagne: (b) => { const n = b.notes || []; if (n.length < 8 || n.some((x) => x == null) || b.grave == null) return false; const q = n.slice().sort((x, y) => x - y); for (let k = 1; k < 8; k++) if (Math.abs(q[k] - q[k - 1] - 1.5) > .4) return false; return Math.abs(b.grave - q[7] - 1.5) < .6; }, debout: (b) => (b.notes || []).filter((x) => x != null).length < 4,
    bravo: '« Rappel. Il n’y a plus de pont, mais ils insistent. »', rates: ['« C’était contemporain. »', '« Le grave est venu. Le public était parti. »'] }),
  F(13, 4, 'canard', 'Le canard part', 'La directrice du casino', '« Le casino a fait faillite. Le canard, non. »', { decor: 'casino', prix: 1500, contrat: 'Casino tombé, canard à flot', e2: 'Le canard bien d’aplomb', ok2: (b) => Math.abs(b.groupes.canard.angle) < 6, e3: 'Il prend le large', ok3: (b) => !!b.canard && b.canard.x >= 36,
    essai: false, voisins: [], stock: { timide: 7, glaciale: 1, gonflable: 1, moelleuse: 1, diva: 1 }, demo: T('toit glaciale 0,G0 timide 4,G1 timide 4,F0 timide 4,E0 timide 4.4'), naif: T('B0 timide 0,D0 timide 0,F0 timide 0,C0 timide 0.3,E0 timide 0.3,A0 timide 0.6,G0 timide 0.6'),
    gagne: (b) => !!b.canard && b.groupes.casino.tombe && b.canard.etat === 'flotte' && Math.abs(b.groupes.canard.angle) < 25, debout: (b) => !!b.groupes && !b.groupes.casino.tombe,
    bravo: '« Il a pris vers le large. On n’a rien signé pour le retour. »', rates: ['« Il flotte à l’envers. On va dire qu’il cherche quelque chose. »', '« Il couve. »'] }),
  F(14, 4, 'maire', 'M. le Maire se montre', 'La nouvelle maire', '« Mon prédécesseur s’est fait faire en béton, trente-cinq mètres, se montrant du doigt. J’aimerais qu’il s’excuse. »', { decor: 'ville', prix: 420, contrat: 'À genoux, sans toucher la mairie', e2: 'Il baisse la tête', ok2: (b) => !!(b.maire && b.maire.tete), e3: 'Pas une miette chez Odette', ok3: (b) => coup(b, 'odette') < .03,
    essai: false, voisins: [{ id: 'mairie', x: 27, l: 10, h: 12, p: 12, fragile: .5, modele: 'mairie', nom: 'La mairie' }, { id: 'odette', x: -10.5, d: 4, nom: 'Odette' }], stock: { retardataire: 2, timide: 2, costaude: 1, moelleuse: 1, grignoteuse: 1 }, demo: T('trappe timide 0,T-av retardataire 3,T-ar retardataire 3'), naif: T('cheville-av costaude 0,cheville-ar costaude 0'),
    gagne: (b) => !!b.maire && b.maire.pose === 'genoux' && Math.abs(b.maire.angle) < 25 && coup(b, 'mairie') <= .2, debout: (b) => !!b.maire && b.maire.pose === 'debout',
    bravo: '« Il s’est excusé. Personne ne l’avait jamais vu faire. On le garde comme ça, finalement. »', rates: ['« Il est couché. Il fera sa sieste sur le budget. »', '« Quarante mille maires. C’est quarante mille de trop. »'] }),
  F(15, 4, 'roue', 'La roue libre', 'Le directeur du parc', '« Le stade est à soixante mètres. La roue est à moi. Le stade aussi. Vous me suivez ? »', { decor: 'fete', prix: 600, budget: 600, contrat: 'Roue et stade par terre, 600 F au plus', e2: 'La roue fonce dans le stade', ok2: (b) => !!b.roue && b.roue.arrivee != null /* elle est entrée lancée dans le stade, avant de se coucher */, e3: 'Aucune nacelle perdue', ok3: (b) => !!b.roue && b.roue.nacelles >= 24,
    essai: false, duree: 26, voisins: [{ id: 'odette', x: -31.5, d: 3, nom: 'Odette' }], stock: { jumelle: 1, costaude: 1, gonflable: 1, timide: 2, glaciale: 1 }, demo: T('moyeu timide 0,A-g-roue gonflable 0'), naif: T('A-g costaude 0 gauche'),
    gagne: (b) => !!b.groupes && b.groupes.roue.tombe && b.groupes.stade.tombe && coup(b, 'odette') <= .2, debout: (b) => !!b.groupes && !b.groupes.roue.tombe,
    bravo: '« Match nul. »', rates: ['« Elle s’est arrêtée devant l’entrée. Elle n’avait pas de billet. »', '« Odette demande un deuxième tour. »'] }),
  F(16, 4, 'rue', 'La rue des Soupirs', 'Client anonyme', '« Toute la rue. Une seule touche. Sauf la petite maison au milieu. Elle est très bien, la petite maison. »', { decor: 'ville', prix: 2310, contrat: 'Huit tombés, la petite maison debout', e2: 'Moins de 2 200 F', e3: 'Le linge propre et sec',
    stock: { patronne: 2, timide: 6, retardataire: 5, costaude: 1, jumelle: 1, glaciale: 1 }, ok2: (b, c, p) => p <= 2200, ok3: (b) => coup(b, 'odette') < .03,
    essai: false, duree: 34, voisins: [{ id: 'odette', x: 0, l: 6, h: 6, p: 7, d: 3, nom: 'Odette' }], demo: rue(), naif: T('1-C0 timide 0,1-C1 timide 0,1-B0 timide 0.4'),
    gagne: (b) => !!b.groupes && [1, 2, 3, 4, 5, 6, 7, 8].every((k) => b.groupes['rue' + k] && b.groupes['rue' + k].tombe) && coup(b, 'odette') <= .2, debout: (b) => !b.groupes || [1, 2, 3, 4, 5, 6, 7, 8].filter((k) => b.groupes['rue' + k] && b.groupes['rue' + k].tombe).length < 5,
    bravo: 'Odette sort. Regarde. S’assoit. « Voilà. »', rates: ['« Sept sur huit. Le huitième a demandé ce qui se passait. »', '« La petite maison était très bien. »'] }),
];
/* attente : la structure existe mais n'est pas encore annoncée « prête » par le moteur */
for (const m of SUITE) m.bientot = m.attente || !(BF.structures && BF.structures[m.structure]);
BF.CHAPITRES = ['Tout doit descendre', 'Tout ce qui dépasse', 'L’un après l’autre', 'Folies'];
/* des fichiers missions/*.js, s'il en vient, remplacent les nôtres par identifiant */
const venues = BF.missions || [], par = new Map(LOCALES.concat(SUITE).map((m) => [m.id, m]));
for (const m of venues) if (m && m.id) par.set(m.id, Object.assign({}, par.get(m.id), m));
BF.missions = [...par.values()].sort((a, b) => a.num - b.num);

/* la demande au moteur (temps en ms). Une charge reliée (chef = id d'une Patronne) n'écoute qu'elle, t = délai après son signal ;
   « choc » : au premier choc ; une Patronne sans liens commande tout ce qui est prévu après elle à 50 m de cordon au plus. */
BF.tirs = function (charges, S) {
  const ou = (c) => BF.accroche(S, c.accroche), rang = new Map(charges.map((c, k) => [c.id, k]).filter((q) => q[0] != null)), relie = charges.map((c) => c.chef != null && rang.has(c.chef) ? rang.get(c.chef) : -1);
  const avecLiens = new Set(relie.filter((k) => k >= 0));
  const chef = charges.map((c, i) => { if (relie[i] >= 0) return relie[i]; if (c.type === 'patronne' || c.choc) return -1; let r = -1; charges.forEach((p, k) => { if (p.type === 'patronne' && !p.choc && !avecLiens.has(k) && p.t <= c.t && Math.hypot(ou(p).x - ou(c).x, ou(p).y - ou(c).y) <= 50 && (r < 0 || p.t > charges[r].t)) r = k; }); return r; });
  return charges.map((c, i) => { const q = { accroche: c.accroche, type: c.type, t: chef[i] >= 0 || c.choc ? 'choc' : Math.round(c.t * 1000), sens: c.sens, vers: c.vers }; if (c.type === 'patronne') q.ordres = charges.map((d, k) => k).filter((k) => chef[k] === i).slice(0, 8).map((k) => ({ k, dt: Math.max(0, Math.round((relie[k] >= 0 ? charges[k].t : charges[k].t - c.t) * 1000)) })); return q; });
};
/* appareil modeste : moins de morceaux vivants à la fois (la rue en demande le double d'un immeuble) */
BF.allege = (S, n) => { S.maxVivants = Math.min(S.maxVivants || 520, n * (S.maxVivants > 600 ? 1.6 : 1)); return S; };
function coup(b, id) { const v = (b.voisins || []).find((q) => q.id === id); return v ? v.coup : 0; }
BF.prix = (charges) => charges.reduce((s, c) => s + ((BF.charges[c.type] || {}).prix || 0), 0);
BF.juger = function (m, b, charges) {
  const prix = BF.prix(charges);
  if (!m || !m.rates) return { reussi: b.demolie > .5, etoiles: [], prix, blague: b.demolie < .02 ? 'Rien coupé, rien tombé. C’est cohérent.' : b.demolie > .9 ? '« C’est droit. » (Rien n’est jamais droit.)' : 'Il en reste. C’est une façon de voir.' };
  const tombe = (m.tas != null ? b.hauteurTas <= m.tas : !!b.tombe) && b.demolie > .6;
  const touches = m.voisins.filter((v) => v.id !== m.ouvrir && coup(b, v.id) >= (m.seuil || BF.SEUIL_VOISIN));
  const ouvert = !m.ouvrir || coup(b, m.ouvrir) > .02, dedans = !m.zone || b.dansZone >= m.zoneMin, calme = m.bruitMax == null || b.bruit <= m.bruitMax;
  const honte = !m.gagne && !tombe && b.sens === 'penche';
  const cher = m.budget != null && prix > m.budget, t2 = m.temoin && (b.voisins || []).find((v) => v.id === m.temoin), poudre = m.poussiereMax != null && !!t2 && t2.poussiere > m.poussiereMax;
  /* les structures des chapitres 2 à 4 jugent avec les critères du moteur (essais-structures.mjs) */
  const reussi = m.gagne ? !!m.gagne(b) && !cher && !poudre : tombe && !touches.length && ouvert && dedans && calme && !cher && !poudre;
  let blague;
  if (reussi) blague = m.bravo;
  else if (honte) blague = 'Elle penche. Un car de touristes se gare. « C’est droit. »';
  else if (b.demolie < .03) blague = 'Ça craque. Ça tient. Aplomb consulte sa montre.';
  else if (cher) blague = 'Placide a fait le total. Il s’est assis.';
  else if (m.gagne) blague = m.rates[m.debout && m.debout(b) ? 1 : 0];
  else if (!tombe) blague = m.rates[b.demolie > .6 ? 1 : 0];
  else if (touches.length) blague = touches[0].id === 'odette' ? 'Odette est dans l’encadrement de la fenêtre, avec sa tasse. Voici la facture.' : touches[0].id === 'voie' ? '« Le train de 8 h 12 passera par la cheminée. »' : `${touches[0].nom} a une nouvelle porte. Par le toit.`;
  else if (!calme) blague = `L’immeuble : ${Math.round(b.bruit)}. Bébé : 9. Bébé gagne.`;
  else if (!ouvert) blague = m.rates[0];
  else if (poudre) blague = m.rates[0];
  else blague = '« Le trou va bien, merci. »';
  const etoiles = m.etoiles.map((q, i) => reussi && (i === 0 || (q.ok ? !!q.ok(b, charges, prix) : false)));
  return { reussi, etoiles, honte, tombe, blague, prix, touches: touches.map((v) => v.id), dedans, calme, ouvert };
};

if (typeof document === 'undefined') return;
const J = BF.jeu, { el } = J;

/* ─── les croquis des fiches ─── */
const croquis = (v) => {
  const E = '#241a22', sol = '<path d="M4 76h92" stroke="#241a22" stroke-width="3" stroke-linecap="round"/>';
  const larg = v.e ? Math.max(48, Math.min(13, 80 / v.tx) * v.tx + 12) : v.fut ? 76 : 100;
  const s = (d) => `<svg viewBox="${50 - larg / 2 + (v.fut ? 6 : 0)} 0 ${larg} 82" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><circle cx="84" cy="14" r="8" fill="#ffd23c"/><path d="M-20 70q20-9 38-1 22-12 44-1 26-10 58 2v20h-140z" fill="#a9c566"/><g stroke="${E}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${d}</g>${sol}</svg>`;
  if (v.e) {
    const h = Math.min(8.4, 66 / v.e), l = Math.min(13, 80 / v.tx), w = l * v.tx, x = 50 - w / 2, y = 75 - h * v.e, coul = v.tx > 6 ? '#f2c879' : v.noyau != null ? '#e9a56a' : v.tx < 3 ? '#9fc3cc' : '#f4dc7a';
    let d = `<rect x="${x}" y="${y}" width="${w}" height="${h * v.e}" fill="${coul}"/>`;
    for (let e = 0; e < v.e; e++) for (let i = 0; i < v.tx; i++) d += `<rect x="${x + i * l + l * .22}" y="${y + e * h + h * .22}" width="${l * .56}" height="${h * .55}" fill="#38566b" stroke-width="1.2"/>`;
    if (v.noyau != null) d += `<rect x="${x + (v.noyau + .28) * l}" y="${y - 5}" width="${l * .44}" height="5" fill="#d8ccb4"/>`;
    return s(d + `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="3" fill="#fff3d0"/>`);
  }
  if (v.fut) return s('<path d="M40 76 44 12h12l4 64z" fill="#c85a32"/><path d="M42 30h16M41 46h18M40 62h20" fill="none" stroke-width="1.4"/><path d="M43 12h14v-5H43z" fill="#8a3a24"/><circle cx="78" cy="69" r="7" fill="#b5793c"/><path d="M78 62c-3 4-3 10 0 14" fill="none" stroke-width="1.4"/><path d="M52 6c6-8 14 0 20-5" fill="none" stroke="#9a92a8"/>');
  const F = {
    chateau: '<path d="M43 76l3-38h8l3 38z" fill="#d8ccb4"/><path d="M20 18h60L66 40H34z" fill="#8fb8c8"/><ellipse cx="50" cy="18" rx="30" ry="6" fill="#c8dde4"/>',
    refroidir: '<path d="M24 76c14-24 14-40 8-62h36c-6 22-6 38 8 62z" fill="#d8ccb4"/><path d="M30 76l8-10 8 10 8-10 8 10 8-10" fill="none"/>',
    silos: '<path d="M10 76V52a8 6 0 0 1 16 0v24zM34 76V38a10 7 0 0 1 20 0v38zM62 76V20a13 9 0 0 1 26 0v56z" fill="#b8c4c8"/>',
    viaduc: '<path d="M4 30h92v46H86V54a9 9 0 0 0-18 0v22H58V54a9 9 0 0 0-18 0v22H30V54a9 9 0 0 0-18 0v22H4z" fill="#d8b47a"/>',
    pont: '<path d="M22 76V14h7v62zM71 76V14h7v62z" fill="#c8622e"/><path d="M4 56c10-6 18-28 21-42 8 44 42 44 50 0 3 14 11 36 21 42" fill="none"/><path d="M4 58h92" fill="none" stroke-width="5"/>',
    grue: '<path d="M34 76V14h9v62z" fill="#f2b52a"/><path d="M18 14h76v7H18z" fill="#f2b52a"/><path d="M82 21v24" fill="none"/><path d="M74 45h16v12H74z" fill="#3f9e7c"/><path d="M18 21h10v10H18z" fill="#8a8078"/>',
    dominos: '<path d="M6 46h66v7H6z" fill="#c8622e"/><path d="M12 53v23M26 53v23M40 53v23M54 53v23M68 53v23" fill="none"/><path d="M80 76V12h7v64zM58 14l29-2v7l-29 2z" fill="#f2b52a"/>',
    canard: '<path d="M14 76V46h72v30z" fill="#a05ab8"/><path d="M26 46c-4-14 8-20 24-18 2-10 8-16 16-14 7 2 9 8 8 12l10 3-11 5c4 6 2 10-2 12z" fill="#ffd23c"/><circle cx="64" cy="21" r="1.8" fill="#241a22"/>',
    statue: '<path d="M38 76l6-28-4-20c4-6 16-6 20 0l-4 20 6 28h-9l-3-20-3 20z" fill="#c8bfae"/><circle cx="50" cy="17" r="8" fill="#c8bfae"/><path d="M58 32l22-12" fill="none" stroke-width="5"/>',
    roue: '<circle cx="50" cy="40" r="32" fill="#ffe7b0"/><path d="M50 8v64M18 40h64M27 17l46 46M73 17 27 63" fill="none" stroke-width="1.4"/><path d="M36 76l14-36 14 36" fill="none" stroke-width="4"/>',
    rue: '<path d="M4 76V34h14v42zM22 76V14h6v62zM32 76V50h18v26zM74 76V28h12v48z" fill="#d8ccb4"/><path d="M54 76V64l7-7 7 7v12z" fill="#e2553c"/>',
  };
  return s(F[v.forme] || '');
};

BF.ecrans.bureau = function (racine, chapitre) {
  let ch = chapitre || J.lire('chapitre', 1);
  const fond = el('div', 'bf-fond bf-fond-bureau', null, racine); fond.style.backgroundImage = 'url(' + J.image('bureau') + ')';
  const liege = el('div', 'bf-liege', null, racine), onglets = el('div', 'bf-onglets', null, racine);
  J.bouton(racine, 'bf-rond bf-coin-g', J.icones.retour, () => J.aller('titre'), 'Accueil');
  J.boutonSon(racine).classList.add('bf-coin');
  const libre = J.bouton(racine, 'bf-etiquette bf-turquoise', 'Chantier libre', () => J.aller('constructeur'));
  const voir = J.bouton(racine, 'bf-etiquette bf-creme', 'Juste regarder', () => J.regarder(0));
  const prog = () => J.lire('etoiles', {});
  function remplir() {
    liege.textContent = ''; onglets.textContent = ''; const p = prog();
    BF.CHAPITRES.forEach((nom, i) => { const n = i + 1, got = BF.missions.filter((m) => m.chapitre === n).reduce((s, m) => s + (p[m.id] || []).filter(Boolean).length, 0); J.bouton(onglets, 'bf-onglet' + (n === ch ? ' bf-actif' : ''), `<b>${n}</b><span>${nom}</span>${got ? `<i>★ ${got}</i>` : ''}`, () => { ch = n; J.garder('chapitre', n); remplir(); }, nom); });
    BF.missions.filter((m) => m.chapitre === ch).forEach((m, i) => {
      const et = p[m.id] || [];
      const vue = J.image('vue-' + m.id), c = J.bouton(liege, 'bf-fiche' + (m.bientot ? ' bf-bientot' : ''), `<u></u><em>n° ${m.num}</em><figure>${vue ? `<img alt="" draggable="false" src="${vue}">` : croquis(m.vignette || { e: 4, tx: 3 })}</figure><b>${m.nom}</b><span class="bf-qui">${m.client}</span>${m.bientot ? `<span class="bf-demande">${m.phrase}</span>` : ''}<span class="bf-bas">${m.bientot ? 'En chantier' : `<i class="bf-st">${[0, 1, 2].map((k) => `<s class="${et[k] ? 'bf-oui' : ''}">★</s>`).join('')}</i><i class="bf-px">${m.prix} F</i>`}</span>`, () => {
        if (m.bientot) J.bulle(`<b>${m.client}</b><br>${m.phrase}`, { qui: 'placide', pose: 'regarde', duree: 7000, cls: 'bf-grande' }); else J.aller('prepa', { mission: m });
      }, m.nom);
      c.style.setProperty('--r', [-2.2, 1.4, -1, 2][i % 4] + 'deg'); c.style.animationDelay = i * 60 + 'ms';
    });
    placer();
  }
  /* le liège et les onglets suivent l'image peinte (1600 × 900, remplit l'écran) */
  function placer() {
    const W = innerWidth, H = innerHeight, k = Math.max(W / 1600, H / 900), ox = (W - 1600 * k) / 2, oy = (H - 900 * k) / 2;
    const pose = (n, x0, y0, x1, y1) => Object.assign(n.style, { left: ox + x0 * k + 'px', top: oy + y0 * k + 'px', width: (x1 - x0) * k + 'px', height: (y1 - y0) * k + 'px' });
    pose(liege, 292, 122, 1302, 626);
    onglets.style.left = Math.max(24, ox + 292 * k) + 'px'; onglets.style.width = Math.min(W - 48, 1010 * k) + 'px'; onglets.style.top = Math.min(H - 70, oy + 668 * k) + 'px';
    libre.style.left = Math.max(24, ox + 40 * k) + 'px'; libre.style.top = Math.min(H - 70, oy + 790 * k) + 'px';
    voir.style.right = Math.max(24, ox + 70 * k) + 'px'; voir.style.top = Math.min(H - 70, oy + 790 * k) + 'px';
  }
  remplir();
  return { taille: placer };
};
})(typeof window !== 'undefined' ? window : globalThis);
