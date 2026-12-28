# L’Eau : notes
Les 140 pas de mise en mouvement de la côte sont faits par tranches de 12 ms avant la première image (chauffer).
Quai, barque, amarre et bouées sont dessinés par séries (une par forme : `poser` puis `dessinerSerie`) : 21 appels de dessin par image au lieu de 148.
La toile de la côte n'est plus conservée d'une image à l'autre (pas de preserveDrawingBuffer) : pour la lire, dessiner juste avant, comme `photo` et `miniature`.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : juge de qualité : seuils donnés (avec `cible: 30` seule, il ne descendait que sous 14 images/s) ; descente sous 26 images/s, montée au-delà de 44.
- 28/12 : plus de lissage à plusieurs échantillons. Côte et mer croisée : bords adoucis en une passe (`eau-lisse.js`) ; cuve à ondes et goutte : plein écran calculé, rien à lisser (image identique). Quai : un fond de joint sous les planches (leurs chants cassaient en tirets). Non mesuré sur tablette.

## 28/12 au soir : la côte moins chère, à image égale
- La scène opaque n'est plus peinte deux fois par image : une fois, puis copiée pour la réfraction. Ciel peint en dernier ; grain de roche et dentelle d'écume calculés seulement là où ils comptent. Avant/après à même état : identique au point près (un point sur un million à 1 niveau près). Sur tablette et téléphone, la première visite part d'« éco ». Gain en images par seconde non mesuré sur tablette.
