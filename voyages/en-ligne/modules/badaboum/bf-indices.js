/* Badaboum & Fils · les conseils du pigeon, sous la blague d'un devis raté. Trois par mission, du plus vague au plus clair ;
   aucun ne donne toute la solution. D'après les « D'abord », « Pourquoi » et « Solutions » de MISSIONS.md. */
(function (g) {
'use strict';
const BF = g.BF = g.BF || {};
BF.indices = {
  mimosas: ['En bas, ça porte tout. En haut, presque rien.', 'Commence au rez : plus il y a d’étages au-dessus, plus ça écrase.', 'Au rez, deux poteaux voisins font l’affaire. Pas besoin des quatre.'],
  pluvier: ['Elle tombe du côté où on la fragilise. Le trou est d’un seul côté.', 'Un pied coupé, elle penche et reste là. Il faut aussi la faire lever de l’autre bord.', 'Le pied côté trou d’abord. La Diva à l’opposé, une bonne seconde après : plus tôt, elle boude.'],
  hotel: ['L’ascenseur n’a aucune envie de partir.', 'Pour tomber droit : le milieu d’abord, les bords ensuite. Pas tout ensemble.', 'Autour du noyau, puis le noyau (il lui faut la Costaude), puis les bords, un peu plus tard.'],
  acacias: ['Tout d’un coup, c’est fort. Bébé a l’oreille fine.', 'Étale les départs dans le temps. Ou trouve quelqu’un qui couvre le bruit.', 'La Ronfleuse au milieu, les autres juste après. Quelques travées laissées debout céderont seules.'],
  noix: ['La cheminée est bien plus longue que le chemin jusqu’à la noix.', 'Rien n’oblige à la couper au pied. Elle peut tomber en deux fois.', 'La Costaude à mi-hauteur, côté noix. La souche, quelques secondes plus tard.'],
  chateau: ['Là-haut, l’eau est en deux moitiés. En vider une, c’est pencher de l’autre.', 'La tête doit arriver dans le champ : ni au pied, ni dans la serre. Raccourcis l’arbre.', 'La Costaude à mi-fût, côté champ. Le bas, quelques secondes après.'],
  refroidissement: ['Tous les pieds d’un coup : elle s’assoit. Une coque ne tombe pas, elle se froisse.', 'N’enlève des jambes que d’un côté : celui où la noce n’est pas.', 'La moitié des files, à l’opposé de la noce. Contre la poussière, quelqu’un a des confettis.'],
  silos: ['Le gros fait semblant de ne pas t’entendre. Commence ailleurs.', 'Un petit peut en renverser un grand, s’il tombe du bon côté.', 'Une seule charge suffit, sur le petit. Reste à choisir de quel côté lui retirer le pied.'],
  viaduc: ['Les arches s’épaulent. Et une chute, ça prend de l’élan.', 'Commence près de ce que tu veux garder, pas à l’autre bout.', 'Une seule pierre suffit : une clé d’arche contre la grosse pile. Compte les arches à faire tomber.'],
  ponton: ['Tout est tendu. On ne casse pas : on lâche, dans le bon ordre.', 'Le tablier doit descendre à plat. Ce qu’on fait à gauche, fais-le à droite, en même temps.', 'Les suspentes des deux bouts d’abord. Le câble en dernier, quand le tablier est presque à l’eau.'],
  grue: ['Une grue ne tient pas, elle hésite. Qu’est-ce qui l’équilibre ?', 'Ronger le mât la couche sur les théières. Regarde plutôt là-haut.', 'Derrière la flèche, du béton fait contrepoids. Et si elle le perdait ?'],
  concerto: ['Le public écoute l’arrivée dans l’eau, pas le départ.', 'Un plouf toutes les 1,5 s. Quelqu’un avec des dents bat très bien la mesure. Sinon, deux cheffes.', 'La grue est lente à tomber : lance-la avant le dernier plouf.'],
  canard: ['Le canard ne veut pas descendre. Il veut partir, vers l’eau.', 'Il lui faut un toit en pente. Et quelque chose qui glisse.', 'Givre d’abord le toit. Attends, puis fais descendre le côté du bassin.'],
  maire: ['Couper les chevilles, c’est tout de son long. On voulait des genoux.', 'Son ventre le tire en avant. Allège-le, ou glisse quelque chose dessous.', 'Vide son sac d’abord. Puis, plus haut que les chevilles, les deux jambes ensemble.'],
  roue: ['Tu n’as pas de quoi démolir un stade. Tu as une roue.', 'Un seul appui coupé, ça dépend lequel. Sinon elle retourne voir Odette.', 'Lâche-la bien droit par le milieu, et qu’on la pousse depuis le côté d’Odette.'],
  rue: ['Une seule charge a une heure. Les autres partent au choc (l’éclair) ou sur ordre d’une Patronne.', 'La grue, poussée bêtement, tombe chez la petite maison. Il faut un ordre qui passe par-dessus.', 'Une Patronne fait partir l’immeuble. L’autre, perchée près de la grue, attend le choc et commande la suite.'],
};
})(typeof window !== 'undefined' ? window : globalThis);
