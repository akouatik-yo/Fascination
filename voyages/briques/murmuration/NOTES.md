# La Murmuration

Globale `MU`, scripts classiques, hors ligne, WebGL 2, paysage. Base : une page reçue, gardée et améliorée. Contrat : `CONTRAT.md`.

## Construire
```
node construire.mjs                          # murmuration-autonome.html
node ../attente/autonomes.mjs murmuration    # pose l'écran d'attente (à relancer après chaque construire)
```
`index.html` ne suffit pas en `file://` (images refusées par WebGL). Boutique : `futur:murmurations` ouvert par `notes.json` (`ouvre`).

## Fichiers
| Fichier | Rôle |
|---|---|
| `mu-moteur.js` | la page reçue (three r170, simulation, musée, laboratoire, néon), retouches marquées `/* MU */` |
| `mu-soie.js` | la nuée lointaine du marais |
| `mu-etourneau.js` | l'étourneau en volume |
| `mu-verger.js`, `mu-pre.js` | verger de juin (imitateurs, épouvantail), pré d'automne |
| `mu-sons.js` | sons calculés (muet au départ) |
| `mu-vol.js` | « Voler avec eux » et le passage au-dessus de la rive (toutes les 1 à 2 minutes sans toucher) |
| `mu-journee.js` | « Une journée » (4 min 10 environ, un toucher rend la main) |
| `mu-faucon.js` | silhouette du pèlerin, cadrage et ralenti du piqué ; trous dans la nuée (faucon, doigt), faits à l'image par `mu-soie.js` (`MU.TROUS`) |
| `mu-mesure.js` | « Mesurer » (page autonome seulement, absent d’`index.html`) : pré, marais, vol, réglages coupés un à un, environ 50 s, une capture |

## À savoir
- En vol, les voisins proches sont une escorte de 24 étourneaux de `mu-etourneau.js` ; les oiseaux du moteur à moins de 3,2 m sont masqués (`MU.tropPres`). La pose n'est pas raccordée oiseau par oiseau.
- Le passage sur la rive déplace l'œil sous la nuée : le paysage étant à l'infini, on la voit venir à soi.
- Le faucon peint par `mu-faucon.js` est volontairement grand (lisible sur tablette).
- Verger : deux touchers à moins de 450 ms (heure de l'événement) = envol ; on change de cadrage par « Approcher » / « Reculer » ou en pinçant.

## Fluidité (27/12)
- Définition ajustée à la cadence (`../qualite`, un juge par lieu, de 1 à 0,68 ; `MU.definition(f)` l'impose).
- Tout se prépare avant la première image (`MU.pret`) ou avant d'afficher un lieu (`MU.preparer`) : images décodées hors du fil, nuanceurs compilés ensemble, une texture par image. Un maillage ajouté au chargement pousse sa texture dans `MU.attendues`.
- Pré : herbe peinte d'avant en arrière, fond peint en dernier, troisième détail d'étourneau sous 58 points (`ecrire(o, 2)`).
- Sons fabriqués au premier allumage.

## Restes
Menus, textes et aide reportés ; à 844 × 390 le titre passe sous la barre des lieux. Vitesse réelle à mesurer sur la tablette.

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## 28/12 : définition relevée
Plancher 0,75 (1484 px) au lieu de 0,68 ; montée moins exigeante (queue lente 34,5 ms). À mesurer.
