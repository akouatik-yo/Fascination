# Le Graveur à deux mains — notes

Atelier de dessin mécanique d'un autre siècle : harmonographe, compas à roues et petit train, table aux deux fils, cuivre et presse, carnet, et « Le bal des machines ». Le contrat entre les fichiers est `CONTRAT.md`, les licences et références `LICENCES.txt`, ce qui doit être reporté ailleurs `A-AJOUTER.md`.

## Ouvrir, assembler, contrôler
- `index.html` (développement, charge les briques voisines) ; `banc-<id>.html` : un banc seul.
- `node construire.mjs` → `graveur-autonome.html` (≈ 2,2 Mo, 1,4 Mo compressés, aucune requête réseau ; ignoré par git). Refuse un fichier absent, oublié ou inutilisé, une référence réseau, un prénom ou un nom d'outil d'IA. `--sortie f.html`, `--tolerant`.
- `node banc.mjs <dossier> [--autonome | --page f.html] [--court] [--sans-bal]` : parcours et captures (390×844, 1280×800, 844×390).
- `node verif-cinematique.mjs`, `node verif-tirage.mjs` : trajectoires et tirage.

## Fichiers
- `gv-noyau.js` œuvre (points recalculés des réglages), passes superposées, gestes à deux manivelles et prises rangées en deux courbes, tracé 2D.
- `gv-cinematique.js` la seule source des trajectoires (fonctions pures).
- `gv-reglages.js` 24 accords de pendules, 24 compositions de roues, 8 trains, 8 montages de cordes ; choisis à l'œil ; rien n'est dessiné à la main.
- `gv-machines*.js`, `gv-matieres.js`, `gv-camera.js` les trois machines en volume.
- `gv-trait.js`, `gv-papier.js` le trait et les papiers ; `gv-cuivre*.js`, `gv-presse.js` le cuivre et la presse.
- `gv-interface.js` la coquille (au repos l'image seule ; au toucher trois actions nommées et six onglets ; panneau « Machine »).
- `gv-deux.js` enregistrer ses poignées, rejouer en boucle, improviser avec l'autre. `gv-comparer.js` deux feuilles à un réglage près.
- `gv-bal.js` six actes, 11 min 50, fondu enchaîné entre les actes ; signature : « La rosace des veilleurs ».
- `gv-carnet.js` pages qui se tournent ; image PNG, SVG, fichier réimportable. `gv-son.js` bruits fabriqués à la volée (accord des pendules en option).

## Choix
Ouverture sur l'harmonographe en plein tracé ; encre sur ivoire ; atelier en fin de jour ; pas de jeux (ni missions, ni défi, ni devinette de réglage).

## Ouverture sans attente
Compas, Fils et Cuivre : nuanceurs compilés sur la future toile (`VGL.preparer`) avant de monter le banc (`choisir`, aussi depuis « graver »). La liste du cuivre est dans `GV.presse.programmes`, `GV.cuivre.programmes`, `GV.papier.programmes` : un nuanceur ajouté au dessin doit y figurer. Reprendre un dessin du carnet sur un atelier jamais ouvert compile encore à la demande.

## Ce qui a été essayé (Chromium sans tête, rendu logiciel)
Le bal en entier en horloge accélérée (deux images à 30 s d'écart par acte, mémoire et objets graphiques stables d'un tour à l'autre) ; deux pointeurs simultanés sur la vraie table aux fils ; rotation pendant le tracé, l'enregistrement, le carnet, la comparaison et le bal ; contexte graphique repris puis rendu sur chaque banc ; export, import et refus d'un fichier étranger.

## Limites
- Jamais essayé sur une tablette : fluidité, chaleur, mémoire réelle, gestes au doigt.
- Le son n'a jamais été écouté.
- Le bal n'a pas été regardé en temps réel.
- Sur les vues « feuille » éloignées, un trait fin et isolé reste plus pâle que de près (encrage de l'ivoire renforcé : 0,82 → 1,75).
- La boutique n'a pas d'entrée pour ce module (texte proposé dans `A-AJOUTER.md`).

Ouverture (essais téléphone) : photos de matières décodées hors du fil, une couche envoyée par image ; en attendant, aplat de la teinte peint par la carte.

Essais téléphone (suite) : téléphone couché, la machine est approchée, onglets et gestes sur une ligne, panneau au tiers ; presse : le décalage de la scène sous le panneau allait à l'envers (corrigé). Fluidité non changée (processeur 4 à 5 ms par image ralenti 4 fois : le frein est la carte).

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : juge de qualité : seuils donnés (avec `cible: 30` seule, il ne descendait que sous 14 images/s) ; descente sous 26 images/s, montée au-delà de 44.

## 28/12 : définition relevée
Facteurs de définition relevés (éco 0,8, moyenne 0,9, plus de baisse en dessous) : Compas 1068 → 1423, Cuivre 1080 → 1414 px. À mesurer.

## Menus communs (ancien → nouveau)
`gv-menu.js` (adaptateur `../menu/depuis-ecrin.js`). Exceptions gardées à l'écran : la carte « à deux mains » (frise), le titre et la barre du bal, les pages Carnet et Comparer.

| ancien | nouveau |
|---|---|
| onglets Pendules, Compas, Fils, Cuivre ; bal | Plan |
| onglet Machine (vues, encres, gestes, accord, dessins, réglages fins, comparer, bal) | gauche « Machine » ; en bas « Dessins » / « Tirage » |
| onglet Carnet | gauche « Carnet » ; les feuilles sont aussi dans « Garder » |
| rangée de gestes | rangée du bas |
| Pause (rangée) | menu du haut |
| son, réglage « Entendre l'accord », aide et crédits | menu du haut, « Réglages » |
| bouton « Montrer les outils » | les deux ronds |

Manette (table aux fils) : un stick par poignée.
