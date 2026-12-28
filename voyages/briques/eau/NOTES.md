# L’Eau : notes
Les 140 pas de mise en mouvement de la côte sont faits par tranches de 12 ms avant la première image (chauffer).
Quai, barque, amarre et bouées sont dessinés par séries (une par forme : `poser` puis `dessinerSerie`) : 21 appels de dessin par image au lieu de 148.
La toile de la côte n'est plus conservée d'une image à l'autre (pas de preserveDrawingBuffer) : pour la lire, dessiner juste avant, comme `photo` et `miniature`.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : juge de qualité : seuils donnés (avec `cible: 30` seule, il ne descendait que sous 14 images/s) ; descente sous 26 images/s, montée au-delà de 44.
