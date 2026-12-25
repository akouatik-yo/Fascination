# Format des scènes de la boutique

Le moteur lit **SCENES.json** (format `boutique-scenes/1`, défini dans `conception/BIBLE.md` §8) tel quel : `scenes/SCENES.json`, empaqueté par
`node voyages/boutique/empaqueter.mjs` dans `donnees.js` (`window.BT_SCENES`), puis converti au démarrage par `bt-scenes.js` (`BT.adapter`).
fetch et XHR ne marchent pas sur des fichiers locaux : d'où l'empaquetage en script classique.
Les scènes provisoires du premier moteur (`scenes/lieu-*.json`, `modules.json`, `monde.json`) restent atteignables par `index.html?provisoire`.

## Lecture de SCENES.json
- Coordonnées normalisées 0–1 sur la largeur et la hauteur totales du lieu ; monde interne : 1600 × 900 unités par plaque 16:9 jointe.
- **Lieu** : `calques` (image `racineImages + fichier`, `zone`, `parallaxe` → profondeur 1 − parallaxe, `role`, `detourage: additif` → fusion « screen »),
  `animations` (ambiance), `points`, `recoins`, `son.note` (ambiance sonore déduite des mots de la note).
- **Recoin** : devenu une vue à part, `<lieu>/<recoin>` (image 16:9 + ses points). On y entre par un travelling vers la zone `depuis`, on en sort par le retour.
- **Points** : `lien`, `secret` (inerte sans le drapeau `condition`), `secret-declencheur` (pose `drapeau`, gardé en mémoire locale), `recoin`, `detail` (avec `ouvre` : il réagit puis ouvre ce module),
  `module` / `porte` (objet `endormi` / `eveille`, `chiffon`, `appel`, `entree.etapes`, `retour.etapes`, `resteEveille`), `futur` (image de `reaction` un instant, jamais d'ouverture).
  Quand deux zones se chevauchent, la plus petite l'emporte. Cible minimale : 48 px d'écran (la zone est agrandie, pas l'image).
- **Animations d'ambiance** : poussiere, rai, lueur, flamme, ondulation, gouttes, pluie, reflet, ciel, brume, vapeur, scintillement, bulles, yeux, etincelles →
  effets Canvas (bt-ambiance.js, bt-effets2.js). balancier, oscillation, rotation, trajet, rideau, respiration avec `calque` → mouvement du calque (API d'animations du navigateur).
  `tic`, `lueur.seulementReveler` : non faits.
- **`reaction.anim`** d'un détail : appliquée au calque qui recouvre la zone s'il y en a un (etat : il apparaît quelques secondes ; balancier, oscillation, trajet, respiration… : petit mouvement), sinon
  effet sur place ; type inconnu : pulsation + scintillement. `reaction.son` : 116 noms rapportés à ~12 bruits synthétisés (BT.nomSon).
- **Étapes d'entrée / retour** (`bt-etapes.js`) : zoom, dezoom, geste (attend un toucher, un glissé ou une secousse, sinon `attenteMax`), etat, anim, son, teinte, voile, iris, masque (casque),
  plongee / sortie (image `interieur` ou `maquette`, 9 déformations, `passage: peint-maquette`), ouvrir. Un crochet sur mesure (`entree.crochet`) l'emporte s'il est enregistré : `BT.entrees.nom = { entrer(ctx), sortir(ctx) }`.
- **Transitions de lieu** : fondu, travelling, coupe ; escalier, descente, porte-clochette, rideau-perles (travelling + bruit), passage-secret, fondu-vert (fondu teinté).

- **Jouet** (`objet.jouet`) : `{ duree, pieces:[{ src, zone:[x,y,l,h] dans la boîte de l’objet, origine, cles:[images-clés transform/opacity] }], sons:[[ms, nom, niveau, hauteur]], nuages:[[ms, x, y]] }`.
  Au toucher, les pièces remplacent l’image le temps `duree`, puis l’image au repos revient. Sans `cles`, la pièce reste immobile ; `opacite` est son opacité hors images-clés. Une suite de pièces visibles chacune à son tour fait un dessin animé (le petit train du grenier : `conception/train-rendu.js`, `train.py`, `train-scenes.py`). L'étape `zoom` accepte `cible:[x,y]` (dans la boîte de l'objet). Exemples : La Maison Patatras (arrière-boutique) et Badaboum & Fils
  (rayon des jouets), images découpées par `conception/jouets.py`.

## Le mode de calage : `index.html?calage=1`
Sélecteur de lieu (vues de recoin comprises), modes Points / Calques, toucher = choisir, glisser = déplacer, poignées = redimensionner, flèches / ± = ajustement fin.
Les corrections restent dans la mémoire locale et **Exporter** affiche le SCENES.json complet corrigé (copier ou enregistrer). « Remise à zéro » les efface.

## Format interne (scènes provisoires, et cible de l'adaptateur)
`{ depart, lieux:[{ id, nom, largeur, hauteur, fond, calques:[{id,src,x,y,l,h,profondeur,mode,opacite,cache,degrade|couleur|forme,anim,animSrc,etats}], ambiance:[{type,…}], points:[{id,zone:[x,y,l,h],dans,plan,z,condition,action,reaction,entree}], recoins, son }], modules:[{id,nom,chemin,hash,futur}] }`
Actions : `lieu {vers, transition, depuis}`, `recoin {vers}`, `module {module}`, `retour`. Réactions : `son, effet, texte, image, joue, montre, cache, bascule, anim, vibre`.
