# La Note qu'on peut ramasser — notes

Le contrat des bancs est dans `CONTRAT.md` (il tranche). Ici : le noyau, la coquille et les flammes.

## Essayer
- `index.html` : la coquille et les bancs présents (bouchon « sur l'établi » pour les autres).
- `banc-<id>.html` : un banc seul. `?manuel` puis `__cy.avancer(secondes)` pour les essais ; `?banc=flammes`, `?f=440`.
- `node construire.mjs [--souple]` : réécrit la liste des bancs dans `index.html` d'après les `banc-*.html`, contrôle,
  écrit `cymatique-autonome.html`. **À relancer dès qu'un fichier change.**
- `node banc.mjs [dossier]` : contrôle (modèle du tube, note et transposition, molette, état, photo, contexte, tiroir,
  empreinte et carnet, concert, console, écoute, son, coquille en trois tailles). Quelques minutes en rendu logiciel.
- `node verif-final.mjs repos | spectacle <de> <a> | tailles | carnet` : contrôle d'assemblage (20 s sans geste après un
  toucher, spectacle accéléré étape par étape, rotation et perte de contexte, empreintes rouvertes, export et import).
- `verif-plaque.mjs`, `verif-cuve.mjs`, `verif-verre.mjs`, `verif-gestes-eau.mjs` : la physique et les gestes des bancs.

## Coquille (`cy-interface.js`, `cymatique.css`)
- La matière occupe tout ; `ctx.marges` dit ce que le pupitre recouvre.
- Molette : échelle logarithmique 20–2500 Hz, courbe de réponse de l'instrument, points aux résonances (les plus
  fortes, espacées), crans doux, élan, toucher pour sauter, chevrons et flèches du clavier.
- L'interface s'efface après 6 s, et tout de suite quand on glisse le doigt sur la matière.
- Ce qu'un verre chante reste sur la molette quand on lâche (« la note ramassée »).
- En ouvrant un instrument, si la note en cours n'y fait presque rien, elle glisse en une seconde vers sa résonance
  (« accordé à cet instrument ») ; sinon on n'y touche pas. Une note réglée par la personne dans un instrument y revient.

## Empreinte et carnet (`cy-carnet.js`, brique `coffre`, clé `cymatique`)
Appui long sur la matière (ou le bouton « Ramasser ») : état et image au même instant, la feuille se soulève et file
dans le carnet. Une planche garde l'instrument, la note, la transposition, la matière, un mot, l'état complet (serré ;
environ 0,5 Mo par planche de la plaque, plaque dessinée comprise) et une image de 2000 px. Toucher une planche : rouvrir,
exporter (2400 px de large au moins, avec légende), retirer. Le carnet entier s'emporte en un fichier.

## Concert (`cy-concert.js`, `cy-salle.js`)
Les mêmes instances que les vues seules, détourées (`ctx.detoure`) et posées sur une seule table de noyer peinte en 2D
(mur, lampe, lueur du feu, ombres), lumière prêtée par `ctx.lumiere`. En portrait : flammes au fond, plaque et cuve au
milieu, verres devant. **La vague** : à chaque note nouvelle (ou quand la note tient, de loin en loin) un cercle court sur
la table, depuis le bord devant soi ou depuis le cristal frotté ; chaque instrument reçoit la note avec le même retard
(`noyau.retard`), fortement ralenti pour être vu : c'est une image, pas la vitesse du son. À l'ouverture le concert choisit,
la note en cours ou, à défaut, celle qui fait réagir les quatre (352 Hz : la rosace de la cuve à 44 Hz, un verre, la
plaque), et **accorde le tube** (longueur rendue en sortant). Les bords de chaque couche détourée sont fondus d'après
l'emprise de l'instrument. Toucher un instrument le rapproche : pleine finesse et gestes ; les autres en finesse réduite.

## Écoute (`cy-ecoute.js`, brique `capteurs`)
Micro (sur demande, jamais relié à la sortie, coupé par « Arrêter » ou quand la page se cache) ou fichier son de
l'appareil. Fourier sur 8192 points, pics interpolés entre 40 et 2500 Hz, cinq composantes suivies d'une image à
l'autre ; niveaux ajustés automatiquement (dit à l'écran) ; silence sous −68 dB. La molette se tait pendant l'écoute.
Sons de la nature fabriqués sur place (pluie, ruisseau, bois frappé, pierres, vent) : bruits filtrés et petits modes
amortis, analysés comme le reste.

## Console et spectacle (`cy-console.js`, briques `voyage` et `regie/etats`)
- Suite à la main : ajouter le moment présent, durées, ordre, arrivée glissée ou franche, notes de la gamme.
- « Enregistrer en direct » : la courbe de la note, les changements d'instrument et de réglages, et les gestes au doigt
  (verser, balayer, frapper, frotter, tirer) sont rejoués : événements de pointeur renvoyés aux mêmes places relatives.
- Spectacle d'environ 12 min en quatre actes et un final : graves et grains ; rythmes et eau ; verres et ondes
  lumineuses (le tube s'allonge pour répondre au cristal) ; « le sable et le feu », un dialogue ; final au concert. Au
  premier acte, un cœur se trace sur la tôle, l'outil le découpe et la plaque trouve sa note.
- Pendant le spectacle le son reste, puisqu'on l'a lancé ; le bouton du son du téléphone le coupe.

## Tube de flammes (`cy-flammes.js`)
Acoustique à une dimension en régime permanent (formule en tête de fichier), pertes aux parois α = 0,0005·√f,
réflexion 0,92 (fermé), −0,9 (ouvert, correction de bout 2,4 cm), 0,04 (feutré). Plage 70–900 Hz (transposée au-delà).
Le feu est un rideau continu : un cône bleu par trou, puis des langues qui s'élargissent et fondent dans les ventres.
**Approximations** : membrane imposée en vitesse ; la hauteur des flammes est une convention d'affichage
(proportionnelle à la pression efficace puis bornée ; creux appuyés ; « débit fort » inverse l'effet) ; chaque langue
respire un peu d'elle-même ; la montée et la décroissance visibles sont un lissage ; le gaz qui va et vient dans la
coupe est montré au ralenti et agrandi.
Gestes : tirer le bouton de laiton change la longueur ; glisser dans les flammes les couche ; toucher dit nœud ou ventre.

## La cuve et les verres (`cy-cuve*.js`, `cy-verre*.js`)
**Cuve** : ondes de Faraday. Modes propres exacts du bassin, seuil de Mathieu, non-linéarités du troisième ordre (Zhang et Viñals 1997),
formules en tête de `cy-cuve-solveur.js`. Le calcul tourne dans un Worker ; l'image fond deux états successifs.
- **Les germes, dit franchement** : sauf « Laisser faire l'eau » et « Juste sous le seuil », chaque préréglage sème dans l'eau, à faible
  hauteur (22 %, 45 % à l'ouverture), une figure stable que ce même calcul avait trouvée en 60 s (`fabriquer-germes.mjs` →
  `cy-cuve-germes.js`). La figure est amorcée, l'eau fait le reste. Sans germe, elle met dix à quarante secondes à s'ordonner.
- Conventions d'affichage : vue au stroboscope, la phase s'attarde aux crêtes ; relief ×1,2 (réglage nommé) ; secousse donnée en multiples du seuil ;
  crêtes un peu éclaircies et creux assombris (diffusion figurée) ; l'amortissement qui borne les crêtes trop raides est choisi, pas mesuré.
- Plusieurs notes (micro, musique) : cinq voix, chaque bande d'ondes suit la sienne. Les couplages entre voix sont approchés. Avec plusieurs voix,
  l'agitation de départ est huit fois plus forte, pour que l'eau réponde en deux ou trois secondes.
- `instance.plage` couvre une octave et suit le registre : la relire à chaque usage.

**Verres** : hauteur par la formule de French (1983), rides capillaires forcées à f, couronnes de Faraday à f/2 au bord.
- Résonance aux sons venus d'ailleurs élargie (Q ramené de 1900 à 45), sinon aucun verre ne répondrait à la molette. Vibration très grossie (réglage nommé).
- Le verre au repos n'est pas redessiné. S'il chante, un rayon par pixel, décalé et fondu d'une image à l'autre ; au repos, une dernière image plus fine.
- L'ombre et les caustiques se calculent par tranches de photons : une version grossière, puis la fine, sans à-coup.

**En salle** (`ctx.detoure`, ou `ctx.salle`) : fond transparent, ombre comprise, lumière de `ctx.lumiere` ; `emprise()` donne les contours.
Essais : `verif-cuve.mjs`, `verif-verre.mjs`, `verif-gestes-eau.mjs`.

## Reprise d'une visite à l'autre
Réglages de chaque instrument, volume et son coupé (`localStorage`). Pas la note (on rouvre sur une figure qui se forme),
ni les gestes passagers (outil, loupe), ni la plaque dessinée (elle vit dans le carnet). « Revenir aux réglages d'origine »
dans le tiroir.

## Reste à faire
Essais sur appareil (cadence, surtout au concert avec ses quatre contextes graphiques ; son écouté ; micro ; partage
Android) ; écoute réelle des sons de la nature et des timbres ; rejeu de gestes essayé sur le tube seulement ;
loin de ses régimes (au concert, réglé à la main) la cuve ne montre que de petites rides. Aucun jeu (décision du 22/12).
- [23/12] Loin des résonances, des rides de vie sont ajoutées au dessin seulement (`uVie` dans la passe de hauteur) : ronds depuis la paroi et rosace qui tourne, effacées dès que la figure calculée apparaît.

Paysage de téléphone (hauteur ≤ 480, fin de cymatique.css) : pupitre sur un rang, gestes en colonne à droite.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 (v13) : un juge de finesse par instrument (`voyages-cymatique-<banc>`), plancher de définition 0,72 (concert 0,6) : les flammes et le concert ne tirent plus les verres en « éco » (816×490). Flammes : rectangle des langues arrêté à la plus haute (image identique au pixel). Non mesuré sur tablette.

## Menus communs (`cy-menu.js`) : ancien → nouveau
La molette, la fréquence et ses deux flèches restent à l'écran (c'est l'instrument).

| Ancien | Nouveau |
|---|---|
| Onglets d'instruments | bas « Instruments » et plan |
| Marche / arrêt | haut : lecture / pause |
| Bouton du son, volume | haut : son |
| Commandes à portée (Balayer, Verser, Frapper, Loupe, Vue, Voir l'onde, Doigt invisible, Tous ensemble) | bas |
| Ramasser | bas, et « Garder ce moment » |
| Carnet d'empreintes (bouton rond) | gauche « Carnet » ; les planches aussi dans « Garder » |
| Tiroir : réglages et préréglages de l'instrument | gauche « Instrument » |
| Le spectacle, Console | gauche « Spectacle », « Console » |
| Micro, musique, nature | gauche « Écouter » |
| Photographier, plein écran | haut |
| Finesse de l'image | Général |
| Comment jouer, réglages d'origine | Réglages |

Manette : stick droit = la note.
