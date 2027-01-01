# Sans couture : un seul lieu où l'on touche à tout
Règle d'architecture du manoir (demande du 02/01/2027, 00 h 16, dans DEMANDE.md). Elle prime sur « l'objet ouvre le module ».

**Le critère.** Le joueur pense « je vais à la paillasse », jamais « j'ouvre le labo ». Une expérience, une merveille et un clin d'œil se touchent de la même façon ; rien ne signale que l'un est « un module ».

## Trois façons d'entrer dans une expérience
| | ce qu'on vit | exemples | attente |
|---|---|---|---|
| **Sur place** | l'expérience vit dans la vue même ; on la touche, elle répond, le décor ne bouge pas | le feu dans l'âtre, le ferrofluide, le blob, les quinze pendules, la toile d'Aquarêve | aucune |
| **On s'approche** | une téléportation de plus, jusqu'au poste de travail ; les objets y sont les vrais, on les prend | la paillasse, l'établi, la table des maladroits, l'orgue | cachée par le déplacement |
| **On traverse** | un objet donne sur une autre image | l'oculaire, une carte, la longue-vue, l'écran d'une borne d'arcade, un bocal | cachée par le geste (on se penche, l'œil s'adapte au noir, la borne s'allume) |

L'écran de chargement (les portes) est un dernier recours : seulement si rien n'est prêt environ 1,5 s après le geste. Jamais pour « sur place ».

## Comment, techniquement
1. **Même caméra.** À chaque poste, une vue d'usage du décor et la vue de l'expérience ont la même position, la même direction et le même champ. L'expérience se dessine SUR l'image du manoir, qui lui sert de fond, de lumière et de reflet. Elle n'affiche plus son propre décor.
2. **Le décor laisse la place.** Dans la vue d'usage, ce que l'expérience anime n'est pas peint dans l'image (ou sort dans un calque à part). Ce qui passe devant est dans un masque. Si l'expérience éclaire, sa lumière est un calque séparé. Modèle déjà fait : la cheminée (vue `foyer-feu` : ambiance, lumière du feu, matière, masque, mesures).
3. **Objet endormi, objet éveillé.** De loin, l'expérience est une version légère et vivante (quelques images par seconde, une boucle, un reflet). De près, la vraie prend le relais exactement au même endroit, dans la même pose.
4. **Préparer sans le dire.** En entrant dans une pièce : préparer l'expérience la plus probable (la plus proche, puis celle qu'on regarde), code et données, sans rien calculer. Pendant la téléportation : la réveiller. On ne bascule qu'à sa première image juste ; d'ici là, le décor reste. Jamais de noir.
5. **Un seul gros calcul à la fois.** Quand l'expérience travaille, le décor se fige sur sa dernière image ; seuls de petits détails continuent. Deux expériences en mémoire au plus : l'éveillée et la prochaine. À mesurer sur la tablette.
6. **Repartir laisse une trace.** On recule, et la pièce garde ce qu'on a fait : le feu plus bas, le ballon resté bleu, la moisissure qui a poussé. Rien n'est « fermé ».
7. **Son continu.** L'ambiance de la pièce passe dessous, elle ne se coupe pas.
8. **Mots.** Dans l'aventure, jamais « module », « entrer », « ouvrir » : le nom du geste (« Regarder dans le microscope ») ou rien du tout. Mêmes deux boutons ronds partout. « Retour » veut dire « reculer d'un pas ». La liste complète reste au menu de démarrage, pour qui veut aller droit au but.

## Ce qui n'est pas gratuit
- Dessiner une expérience dans le décor demande une adaptation pour chacune : retirer son décor, reprendre la caméra, accorder matières et lumière. Cela se fait pièce par pièce, pas 43 d'un coup. En attendant son tour, une expérience passe par « on s'approche » avec sa page actuelle.
- Celles qui ont un dessin très différent ont besoin d'une raison : borne d'arcade, livre, tableau, lanterne magique, théâtre de papier.
- Une image calculée fixe l'angle : au poste de travail, le regard bouge peu. Les expériences où l'on tourne librement autour de l'objet tournent l'OBJET, pas la pièce.

## Ordre
Première preuve : **le feu du salon** (calques déjà prêts). On jette une lettre dans l'âtre sans jamais quitter la pièce. Puis la paillasse de la verrière et son microscope, qui couvrent les deux autres façons. Le mécanisme commun en sortira, pour toutes les pièces.

## Dans chaque pièce : à rendre
Une table « expériences » : objet, façon d'entrer (sur place, on s'approche, on traverse), vue d'usage, ce que l'expérience dessine elle-même, calques fournis, ce qui reste après son passage.
