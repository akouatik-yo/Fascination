# Fracas en chapitres (demandé le 26/12/2026 14:32) — prime sur CONTRAT.md et NIVEAUX.md en cas d'écart
## Ses remarques, après y avoir joué
1. « Les petits points censés montrer le trajet du projectile ne sont justes que si on vise au centre, plus on vise sur les côtés, plus ils sont faux. »
2. « Tout semble flou et très basse définition. »
3. « La partie choix des munitions est trop petite et manque de détails et de choix de munitions. Vu leur nombre, un menu déroulant serait sans doute plus approprié. »
4. Les niveaux casse-tête lui plaisent beaucoup : 25 de plus sur le même modèle.
5. **Armageddon tel qu'il l'avait voulu** : niveaux « beaucoup, beaucoup plus remplis », munitions ILLIMITÉES, vider le plateau LE PLUS VITE possible, avec des armes « réelles » en mode cartoon : bazooka, grenades, mitrailleuse, lance-flammes, lance-foudre, lance-éclairs, laser… Les huit salles actuelles « sont super » mais deviennent des niveaux ordinaires, placés en avant-dernier de chaque chapitre.
6. **Niveaux d'agilité** : l'ancienne mécanique, le canon qui va et vient tout seul sur un rail de gauche à droite de l'écran, sans arrêt, et la plateforme qui porte les pièces que le joueur fait tourner. Les anciens étaient trop simples, vides et redondants : garder les bons, embellis, et en créer d'autres.
7. **Chapitres** : un décor et dix niveaux chacun, en alternant casse-tête et agilité, un Armageddon à la fin ; chaque chapitre apporte de nouveaux blocs, mécanismes et munitions.

8. **Armageddon aussi sur rail automatique** (26/12/2026 14:37) : l'arme va et vient toute seule de gauche à droite, comme en agilité ; pas de visée libre. Plateforme tournante, munitions illimitées, chrono.

## Structure retenue : 8 chapitres de 10 = 80 niveaux
Par chapitre : 5 casse-tête (15 existants + 25 nouveaux = 40), 3 agilité (24), 1 grande salle (les 8 anciennes « Armageddon »), 1 Armageddon (8 nouveaux). Ordre type : casse-tête, agilité, casse-tête, casse-tête, agilité, casse-tête, agilité, casse-tête, salle, ARMAGEDDON. Un chapitre s'ouvre quand 6 niveaux du précédent sont réussis ; un réglage ouvre tout (temps des essais : TOUT OUVERT).

## Constats faits avant de commencer
- Trajet : le calcul est EXACT (écart nul avec la vraie boule à 0, 8, 16, 24, 32 et −24 degrés). Mais `fc-machine.js` ne montre que les 3 premiers mètres d'un vol d'une quinzaine : la rangée de points file tout droit vers le haut de l'écran, alors que la boule s'écarte ensuite. Il faut montrer TOUT le vol jusqu'au premier contact, avec la profondeur lisible (points qui rapetissent, passage derrière les objets) et une marque au point d'impact.
- Flou : la toile est bornée à 1,3 million de points (écran de la tablette : 2,0), puis lissée, puis réduite jusqu'à 0,70 par le palier. À l'arrêt, rien ne justifie de réduire : rendre à la pleine définition quand rien ne bouge (le joueur vise, réfléchit), réduire seulement pendant les grandes casses. Traits d'encre trop épais et charbonneux, qui mangent les détails. Décors peints à vérifier à l'échelle réelle.
