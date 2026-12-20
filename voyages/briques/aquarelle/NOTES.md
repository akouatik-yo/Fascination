# L’aquarelle — notes (brique générique)

Une **feuille d’aquarelle vivante** en WebGL 2, réutilisable par n’importe quel module : script classique, aucune dépendance, aucune étape de construction, marche en file://. Un seul global : `AQUARELLE`.

| Fichier | Rôle | Taille |
|---|---|---|
| `aquarelle.js` | nuanceurs, douze pigments (Kubelka-Munk), moteur, API d’hôte (feuille, trait, goutte, lavis par masque, pente, sel, vaporisateur, gomme de réserve, partitions minutées, sauvegarde, PNG) | ≈ 96 Ko |
| `aquarelle-banc.html` | banc : une feuille plein écran, les outils au doigt, une partition de démonstration | 6 Ko |

Tirée du moteur d’**Aquarêve** (`../aquareve/aq-moteur.js`, `aq-nuanceurs.js`, `aq-pigments.js`) : même physique, mêmes pigments, débarrassée de tout ce qui appartient au module (état de l’atelier, carnet, protection des gestes du visiteur, post-traitement Prisme). **Depuis le 20/12 (vague 3), Aquarêve n’a plus sa copie** : `aq-moteur.js` déclare `class Engine extends AQUARELLE.Moteur`, `aq-pigments.js` lit les pigments dans `AQUARELLE.pigments`, `aq-nuanceurs.js` ne garde que `FS_PSY` (le post-traitement du Prisme, qui reste propre à Aquarêve). Rendu vérifié identique au pixel (voir `../aquareve/NOTES.md`). Une correction du moteur se fait ici, une seule fois.

## Ce que simule la feuille

Grille MAC (vitesses aux faces), pression hydrostatique et relief du papier, tension de surface, succion méniscale, bord sec qui attire l’eau (auréoles, « fleurs »), advection conservative ; pigment en **trois couches** — mobile (dans l’eau), déposée fraîche, liée (sèche, résiste au retrait) — rendues en **Kubelka-Munk** sur un papier coton éclairé en lumière rasante, avec le film d’eau qui brille quand on penche. Granulation (outremer, céruléum), floculation, pigments tachants (phtalo, quinacridone). Trois papiers procéduraux : satiné, grain fin, torchon.

Outils de matière (ajoutés pour Aquarêve, dans le moteur) :
- **Sel** : chaque grain agit en six temps pendant que le lavis sèche (cristal qui grandit), boit l’eau en étoile et chasse le pigment mobile vers ses bords. Il suit le temps simulé (s’arrête en pause). Sans effet sur un papier sec ou détrempé : il faut le moment « humide mat ».
- **Vaporisateur** : une pluie de 14 à 24 gouttes fines autour du point, quelques grosses.
- **Gomme de réserve** : une pellicule de latex (canal alpha de l’eau) ; l’eau ne pénètre plus le papier dessous, la couleur reste en surface ; `frotterGomme()` retire la pellicule et toute la couleur posée dessus : le blanc du papier revient. Rendu : pellicule crème un peu brillante en léger relief.

## API

```js
const F = AQUARELLE.creer(canvas, { grille: 384, annulations: 3, pixels: 1480000, pasParImage: 2, exportMax: 1920,
                                    suspendu: () => false, surGeste: cmd => {} });
F.feuille({ aspect, grille, papier: 'grain' | 'satin' | 'torchon', graine })      // nouvelle feuille (aspect = celui du canvas par défaut)
F.trait([[u, v], …], charge, { largeur: .014, eau: .45, pigment: .78, sorte: 0 /*rond*/ | 1 /*plat*/ | 2 /*fin*/ | 3 /*brosse sèche*/, effile, delai, pas })
F.goutte(u, v, r, { eau, pigment, charge, delai })                                // pipette ; r en fraction du petit côté
F.souleve(u0, v0, u1, v1, r, force, delai)                                         // doigt, éponge : absorbe et soulève le pigment mobile
F.masque((g, fmt) => { … }, flou)                                                  // dessin canvas 2D en 0-1 (y vers le bas), blanc = peint
F.lavis(masque | dessin, charge, { eau: .05, densite: .94, bandes: 18, sens: 0 | 1 | 2, duree: 4400, delai, flou })
F.pente(x, y)   F.secher(mul)                                                      // pente visée (suivie en douceur), vitesse de séchage
F.sel(u, v, { rayon, force })   F.vaporiser(u, v, { rayon, eau, charge, pigment })
F.gomme(u0, v0, u1, v1, { rayon })   F.frotterGomme()
F.avancer(dt, rendre = true)                                                       // à appeler à chaque image
F.partition([{ nom, charge, dessin(g, fmt), eau, densite, flou, duree, pente: [x, y], apres(F) }, …], { surPasse(q, i), fin })
  // → { update(dt), progress(), active } : une suite de lavis minutés (la séance d’un peintre)
F.sonde()   F.point(u, v)   F.retenir()   F.annuler()   F.sauver(meta) → Promise<Blob>   F.charger(blob)   F.png(cb)   F.redimensionner()
F.format() → { W, H, rx, ry, portrait }                                             // cercle vrai : ellipse(cx, cy, r·rx, r·ry)
AQUARELLE.charge('cobalt' | [pigment, part, …] | Float32Array(12), k)              // vecteur de douze parts
AQUARELLE.ENCRES   AQUARELLE.PIGMENTS   AQUARELLE.melangeCss(vecteur, force)       // couleur d’un mélange sans moteur (Kubelka-Munk)
AQUARELLE.Moteur                                                                    // la classe du moteur, pour aller plus loin
```

Coordonnées : `(u, v)` de 0 à 1, `v` vers le bas. Indices des pigments : 0 outremer, 1 phtalo, 2 céruléum, 3 citron, 4 jaune indien, 5 ocre jaune, 6 Sienne brûlée, 7 ombre brûlée, 8 rouge de cadmium, 9 rose quinacridone, 10 vert émeraude, 11 blanc de titane.

**Composer dans le format réel** : les positions peuvent rester relatives à la feuille (bandes de ciel, d’eau), mais les formes rondes doivent passer par `format()` (`rx`, `ry`), sinon un soleil devient un ovale en portrait.

**Coût** : une grille de 384 sur le grand côté tient 60 i/s sur un ordinateur portable récent ; sur tablette, 336 ; sur téléphone d’entrée de gamme, 240 et `pasParImage: 1`.

## Pistes d’usage

- **Abysses** : nuage d’encre d’un céphalopode (gouttes de noir dans l’eau, pente qui oscille), fiches d’espèces « peintes » par une partition.
- **Nimbus** : ciel lavé, nuages soulevés à l’éponge.
- **Résonance** (« Éclairer ») : peinture qui réagit à la musique — gouttes sur les temps forts, pente qui suit le grave.
- **Feux d’artifice** : une gerbe qui laisse sa trace en aquarelle sur une feuille de fond.

## Licences

psrdnoise2 (Stefan Gustavson, Ian McEwan, 2021) : MIT — texte complet dans `../aquareve/LICENCES.txt`. Méthode d’écoulement adaptée de Wet Edge (lambentLogic, MIT). Modèle à couches et Kubelka-Munk : Curtis et coll., SIGGRAPH 1997.

## Crochets d'hôte (version 1.1)
Une classe fille peut surcharger ces méthodes (par défaut, elles lisent les options du constructeur, et la feuille de la brique se comporte comme avant) : `_maxPix()`, `_pasParImage()`, `_exportMax()`, `_protege()` (la gomme de repères d'un hôte), `_surGeste(cmd)`, `_surInstantane(snap)` et `_surRestauration(snap)` (données de l'hôte rangées dans chaque photographie d'annulation), `_avantRestauration()`, `halted()`. `AQUARELLE.pigments` : `PIGMENTS, PIG_CSS, PIG_CSS_DARK, KM_MATS, PROP, s2l, l2s, kmReflect, fitK, mixCss, STEP_HZ, SIM_RATE, DT_SIM` pour un hôte qui dessine lui-même ses godets. Exemple complet : `../aquareve/aq-moteur.js`.
