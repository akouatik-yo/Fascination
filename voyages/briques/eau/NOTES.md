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

## Menus communs (eau-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Onglets Regarder, Façonner, Mesurer | Rangée du bas (une feuille chacun ; absent si vide) |
| Onglet Écouter | « Écouter » en bas quand le lieu a des réglages de son ; son dans le menu du haut |
| Onglet Lieux : espaces, rivages, bassins, vues | Plan (quatre bassins ajoutés) |
| Lieux : expériences guidées | « Guidées », à gauche |
| Écouter : le voyage, légendes courtes | « Voyage », à gauche, et au plan |
| Fiches pour les curieux, la fiche d’ici | « Atlas » et « Fiche d’ici », à gauche |
| Mes fonds, Garder mon fond | « Garder » (les boutons du panneau y mènent) ; export et import du terrain restent dans Façonner |
| Ronds son et photo, pause de la côte et du bassin | Menu du haut |
| Qualité, mouvement doux, taille du texte | Réglages généraux |
| Aide, crédits | Réglages |
