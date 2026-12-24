/* La Compagnie du Grenier — textes (données seules). Tutoiement, court, jamais de reproche. */
(function (racine) {
'use strict';
var GR = racine.GR = racine.GR || {};
var T = GR.textes = {};

T.titre = 'La Compagnie du Grenier';
T.accueil = ['Le grenier est à toi.', 'Regarde-les rouler. Ou touche à quelque chose.'];

/* Étage 1 : six gros outils. [id, dessin, nom, bulle] */
T.outils = [
 ['main','main','La main','Touche, pousse, regarde, conduis.'],
 ['voie','crayon à rails','La voie','Dessine au doigt, je lisse.'],
 ['terrain','pelle','Le terrain','Monte, creuse, fais couler, peins.'],
 ['poser','caisse à jouets','Les pièces','Choisis, glisse, pose.'],
 ['train','locomotive','Les trains','Choisis-en un ou monte le tien.'],
 ['gomme','gomme','La gomme','Efface. Tu peux toujours annuler.']
];
T.etages = [
 { id:1, nom:'Je joue',  dessin:'main',     bulle:'Tout marche tout seul.' },
 { id:2, nom:'Je règle', dessin:'carte',    bulle:'Quand… alors…' },
 { id:3, nom:'Je dirige', dessin:'boulier', bulle:'Conditions, compteurs, horaires.' }
];
T.interrupteurs = { protege:'Réseau protégé', nimporte:'N\'importe quoi !', annuler:'Annuler', refaire:'Refaire', remettre:'La grue' };

T.cartes = { quand:'Quand', alors:'Alors', si:'Seulement si', relie:'Touche la pièce que tu veux brancher.',
 attente:'Touche d\'abord un truc qui peut déclencher.', essayer:'Essayer', retirer:'Retirer la carte',
 badge:'Cette pièce obéit à une carte. Touche pour voir.' };

/* Refus de tracé (A choisit la clé, une phrase prise au hasard) */
T.refus = {
 tropSerre:['Trop serré ! Le train aurait le tournis.','Même un ver de terre ne passerait pas là.','Élargis un peu, les roues te remercient.'],
 pente:['Trop raide : même l\'escargot renonce.','Ça grimpe trop. Fais un détour ou une hélice.'],
 court:['Trois millimètres de voie ? Très ambitieux.','Trace un peu plus long.'],
 horsPiece:['Le grenier s\'arrête là. Le monde aussi.','Plus loin, c\'est le grand vide (et le jardin).'],
 obstacle:['Il y a un meuble au milieu. Il ne bougera pas.','Ça traverserait la malle. La malle proteste.'],
 hauteur:['Pas assez haut pour passer dessus. Monte encore.','On ne passe pas entre deux étages, on passe au-dessus.'],
 tropDePieces:['Le grenier déborde ! Range une pièce avant.']
};

T.onomatopees = {
 deraille:['PATATRAS','BADABOUM','OUPS','CRAC-BOUM'], choc:['BONK','PAF','BOÏNG','TCHAK'],
 plouf:['PLOUF','SPLAF'], envol:['YAHOU','FIOUUU'], atterrit:['POUF','BOUM doux'], sifflet:['TUT TUUUT','PIIIP'],
 joint:['clac-clac'], vapeur:['tchouf tchouf','pschhh'], decroche:['cling'], cloche:['ding ding'], gelee:['SPLOTCH'],
 chat:['miaou','mrrr','FFFT'], carton:['FRRRTCH'], canon:['BAOUM'], ressort:['DZOÏNG']
};
/* Ce qu'on entend (pour le son, vague 2) */
T.bruits = {
 roulement:'grondement doux, plus aigu quand ça va vite', joints:'clac-clac calé sur les roues', vapeur:'4 souffles par tour de roue',
 electrique:'sifflement qui monte', diesel:'ronron grave', frein:'crissement court', gare:'cloche puis brouhaha',
 tunnel:'écho', pont:'bois qui craque ou métal qui sonne selon le pont', pluie:'gouttes sur la lucarne', nuit:'grillons et horloge lointaine'
};

/* Le chat du grenier */
T.chat = {
 nom:'Le chat',
 humeurs:[
  ['dort','Il dort en boule. Le sifflet fait frémir une oreille.','chat-dort'],
  ['guette','Allongé, la queue bat. Il suit un train des yeux.','guette'],
  ['joue','Fesses en l\'air : il va donner un coup de patte.','patte'],
  ['curieux','Il renifle une pièce neuve, puis s\'assoit dessus.','assis'],
  ['vexe','Tu l\'as arrosé. Il te tourne le dos, dignement.','boude'],
  ['ronron','Il monte dans le panier à chat et fait un tour.','wagon']
 ],
 gestes:['traverse la table sans rien toucher (presque)','pousse un wagon du bout de la patte','s\'assoit sur la voie','met sa queue en travers d\'un tunnel','bâille','attrape la fumée','dort dans la boîte à chaussures','renverse une tasse et te regarde'],
 distraire:['un fil déroulé par La Chaussette','le bouton de la sardine (une sardine en carton)','un rayon de la lampe de poche','le bruit de la boîte à musique','une caresse (trois petits frottements)','un carton vide, évidemment'],
 regle:'Il ne casse jamais en mode protégé : la grue ou un frottement le ramène au calme.',
 phrases:['Le chat a jugé cette voie.','Le chat approuve. Personne ne sait pourquoi.','Le chat réclame la place du tunnel.','Le chat ronronne. La Compagnie respire.']
};

/* Le petit peuple : envies, croissance. Jamais de reproche : une envie non comblée attend, sourit ou change. */
T.peuple = {
 envies:[
  ['train','Un train qui passe','passe près de chez eux'],
  ['gare','Une gare à portée','quai à moins de 40'],
  ['pain','Du pain chaud','boulangerie et wagon à pain'],
  ['ombre','De l\'ombre','deux arbres à côté'],
  ['eau','De l\'eau','rivière, mare ou fontaine proche'],
  ['lumiere','De la lumière le soir','lampe ou guirlande'],
  ['musique','De la musique','lames, phono ou fanfare'],
  ['visite','Des voisins','une autre gare reliée']
 ],
 stades:[
  { a:0, nom:'Hameau', don:'2 maisons' }, { a:3, nom:'Village', don:'voyageurs en plus, un clocher s\'installe' },
  { a:6, nom:'Bourg', don:'une terrasse, une fête le soir' }, { a:10, nom:'Petite ville', don:'la fanfare et un train du dimanche' }
 ],
 pensees:['Un train ! Un train !','Un jour, j\'irai jusqu\'à la malle.','Ça sent bon le pain, ici.','Le pont est très beau. Et un peu penché.','J\'ai vu passer une baignoire. Si, si.','Il manque peut-être un banc.','On est bien, là.','Encore un tour ?','Mon wagon préféré, c\'est le rouge.','Le chat m\'a salué. Je suis flattée.'],
 apresCrash:['Rien de cassé ! On recommence ?','J\'ai volé ! C\'était formidable.','Mon chapeau est sur le toit. Il y est très bien.']
};

/* Banc d'essai : on choisit, on mesure, on compare. */
T.banc = {
 titre:'Le banc d\'essai',
 mesures:['vitesse (cm/s)','distance de freinage (cm)','plus forte pente montée (%)','nombre de wagons tirés','vitesse avant de verser en courbe (cm/s)'],
 pistes:['ligne droite de 100','courbe rayon 14','courbe rayon 40','côte à 6 %','pente mouillée','boucle'],
 questions:['Qu\'est-ce qui fait tenir en courbe ?','Deux fois plus vite : combien de freinage en plus ?','Des petites ou des grandes roues pour grimper ?','Un wagon plein devant ou derrière, ça change ?']
};

/* Carnet : 25 découvertes. [id, titre, texte, comment on l'obtient] */
T.carnet = [
 ['fer','Ça roule tout seul','Une roue en acier sur un rail en acier frotte très peu : un train poussé roule longtemps.','laisser rouler sans moteur 30 cm'],
 ['coniques','Des roues en cône','Les vraies roues sont un peu coniques : elles se recentrent seules et prennent les courbes sans différentiel.','une courbe au ralenti'],
 ['boudin','Le boudin de secours','Le rebord intérieur des roues ne sert presque que de garde-fou.','premier déraillement'],
 ['devers','La voie penche','En courbe, le rail extérieur est relevé : le train se sent poussé moins fort dehors.','courbe prise vite'],
 ['clotho','La courbe douce','On n\'entre pas d\'un coup dans un virage : la courbure grandit peu à peu.','tracer une grande courbe'],
 ['carre','Deux fois plus vite…','… et il faut environ quatre fois plus de place pour s\'arrêter (à freinage égal).','banc : freinage'],
 ['adherence','Ça patine !','L\'adhérence compte : des roues mouillées ou des feuilles font glisser la loco.','rail huilé ou pluie'],
 ['sable','Un peu de sable','Les vraies locos versent du sable devant les roues pour mieux accrocher.','côte avec patinage'],
 ['masse','Le poids qui compte','Seul le poids posé sur les roues motrices aide à tirer.','assembler deux locos différentes'],
 ['roues','Petites ou grandes','Sur une vapeur à entraînement direct, les petites roues tirent fort, les grandes vont vite.','changer de roues au banc'],
 ['joints','Clac-clac','Le métal se dilate au chaud : on laisse un petit jeu entre les rails, d\'où le bruit.','passer 20 joints'],
 ['cantons','Chacun son bout','On découpe la voie en cantons : un seul train par canton, et pas de collision.','deux trains protégés'],
 ['cremaillere','Des dents sous le train','Pour les pentes très raides, une roue dentée s\'engrène sur une crémaillère.','grimper avec des roues dentées'],
 ['boucle','La tête en bas','En haut d\'une boucle, il faut assez de vitesse pour rester collé. Les vraies montagnes russes l\'étirent en goutte d\'eau.','réussir la boucle'],
 ['versement','Haut et serré','Plus le train est haut et la courbe serrée, plus il se couche tôt. La vitesse compte au carré.','verser en mode N\'importe quoi'],
 ['jeu','Un wagon après l\'autre','Le petit jeu des attelages aide à démarrer un train lourd : les wagons partent l\'un après l\'autre.','démarrer 6 wagons à la chaîne molle'],
 ['frein','Freins prudents','Les freins à air se serrent si l\'air s\'échappe : en panne, le train s\'arrête.','décrocher des wagons en roulant'],
 ['tirage','La vapeur aide le feu','La vapeur rejetée par la cheminée aspire l\'air du foyer : plus on travaille, mieux ça brûle.','loco vapeur en pleine côte'],
 ['quatre','Quatre tchouf','Une loco à vapeur à deux cylindres souffle quatre fois par tour de roue.','écouter au ralenti'],
 ['heure','L\'heure commune','Les chemins de fer ont aidé à mettre les villes à la même heure.','poser une grande gare et une horloge'],
 ['recup','Rendre l\'énergie','En freinant, un train électrique peut renvoyer du courant.','freiner une loco électrique en descente'],
 ['penduler','Le train qui penche exprès','Certains trains inclinent leurs voitures dans les courbes pour le confort.','voiture haute en courbe'],
 ['doppler','Le sifflet qui descend','Le son d\'un sifflet paraît plus aigu quand il approche, plus grave quand il s\'éloigne.','vue « monter à bord » et sifflet'],
 ['ballast','Le lit de cailloux','Le ballast répartit le poids et laisse filer l\'eau.','poser un remblai'],
 ['arche','La force de l\'arche','Dans une arche de pierre, les pierres se serrent entre elles : elles aiment être comprimées.','faire passer un train lourd sur une arche'],
 ['triangles','Le secret des triangles','Un triangle ne se déforme pas : les ponts en treillis en sont pleins.','pont en treillis'],
 ['aiguille','Les lames qui bougent','Un aiguillage guide les roues avec deux lames mobiles ; le « cœur » est là où les rails se croisent.','changer une aiguille 10 fois'],
 ['tunnel','Le piston','Dans un tunnel serré, le train pousse l\'air devant lui comme un piston.','sortir vite d\'un tunnel']
];

/* Clins d'œil à nos autres modules : petits objets à trouver ou poser. */
T.clins = [
 ['saint-flocon','Une enseigne « LAIT » sur une façade et un blob rose collé à une vitre.'],
 ['patatras','L\'oie sceptique et la tache de thé d\'un inventeur absent.'],
 ['fracas','Un domino géant qui sert de tour de garde.'],
 ['cymatique','Une plaque de sable qui dessine des figures quand le train passe.'],
 ['ferrofluide','Un bocal noir qui fait des pics près de l\'aimant.'],
 ['ruche','Une abeille qui suit le wagon-jardin.'],
 ['fourmiliere','Des fourmis qui portent un sucre le long du rail.'],
 ['aquareve','La théière et sa rivière, bleue et calme.'],
 ['lutherie','Les lames du xylophone, accordées comme à l\'atelier.'],
 ['nimbus','Le nuage en coton, qui pleut quand on le chatouille.']
];
T.saisons = { printemps:'Des pétales tombent par la lucarne.', ete:'Lumière dorée, poussière qui danse.', automne:'Feuilles sur la voie : ça patine un peu.', hiver:'Il neige à la fenêtre, puis sur les trains.' };

if (typeof module !== 'undefined' && module.exports) module.exports = GR;
})(typeof globalThis !== 'undefined' ? globalThis : this);
