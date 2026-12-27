# Le phare aux trois ombres

Globale `PH`, scripts classiques, hors ligne, WebGL 2, paysage. Une page reçue a donné l'idée et le calcul du volume ; l'image est refaite. Contrat : `CONTRAT.md`. La troisième ombre et la fin du film sont une surprise : ne les décrire nulle part dans le dépôt.

## Construire
```
node construire.mjs                      # phare-autonome.html
node ../attente/autonomes.mjs phare      # pose l'écran d'attente (à relancer après chaque construire)
```
`index.html` ne suffit pas en `file://` (images refusées par WebGL). Boutique : `futur:ombres` ouvert par `notes.json` (`ouvre`).

## Fichiers
| fichier | rôle |
|---|---|
| `ph-base.js` | WebGL 2, matrices, boucle à pas fixe, doigts, passage d'une vue à l'autre |
| `ph-lumiere.js` | le faisceau, les ombres portées, la mémoire de lumière, la finition |
| `ph-mer.js`, `ph-ile.js`, `ph-bateau.js` | mer et caméra ; île, jetée, objets, chat ; voilier |
| `ph-volume.js`, `ph-lanterne.js` | le volume (calcul pur) et la chambre des ombres, dessin au doigt |
| `ph-film.js` | le film (environ cinq minutes, sans paroles) ; tout se déduit de l'heure du film |
| `ph-guide.js` | `PH.barre` (voilier mené d'ailleurs) et la passe à la lumière |
| `ph-carte.js` | la carte postale (PNG, `SOCLE.exporter` s'il existe) |
| `ph-sons.js` | sons calculés par `../son/moteur-son.js`, muet au départ, aucun bruit continu |
| `ph-coquille.js` | boutons, ouverture, « Longue mémoire », « Mesurer » (six situations, 80 s) |

## À savoir
- La pièce retirée dans la lanterne ouvre la passe : en redescendant, petite tempête ; le voilier va vers l'eau où la lumière insiste (plus d'une demi-seconde). Il touche, recule, attend : aucun échec.
- Un toucher pendant le film rend la main ; « Reprendre le film » repart deux secondes plus tôt.
- Le film emploie l'île d'origine, même si un dessin est construit ; le dessin revient ensuite.
- Essais : `window.PH_CAPTURE=true`, `PH.demarrer(toile,{capture:true})`, `PH.pas(1/60)`, `PH.peindre()`, `PH.film.lancer(0)` puis `PH.film.aller(t)`.

## Restes
Menus, textes et aide reportés. Vitesse, sons à l'oreille et gestes à vérifier sur la tablette et le téléphone (ici : rendu logiciel).
