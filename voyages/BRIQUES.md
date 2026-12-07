# Briques — catalogue des techniques réutilisables

Ce que les lots de Voyages apportent de réutilisable, et où cela servirait. Les comparaisons avec Fascinations sont faites sur la branche `app-unique` (7baeae4, FKR 1.3.0). Coûts mesurés dans Chromium sans tête avec rendu GPU logiciel (SwiftShader) sauf mention : ils classent les briques entre elles, ils ne prédisent pas une tablette.

## Lot 1 — lampe à lave (`briques/lave/`)

### 1. Fluide de particules SPH en 3D, en worker
- **Ce qu'elle fait** : une matière visqueuse en particules (relaxation de double densité, Clavet et al. 2005) avec température par particule, poussée d'Archimède, tension de surface (Akinci et al. 2013), cols qui s'amincissent puis cèdent en perles, gouttes qui se pressent et ne fusionnent qu'après un temps de drainage, courants lents du milieu.
- **Coût** : tout sur le processeur, dans un worker. 8 000 particules : ~0,8 × le temps réel sur un cœur de la machine d'essai ; 2 527 : temps réel. Pas de coût GPU.
- **Fichier** : `briques/lave/lave-noyau.js` (`LAVE_NOYAU().loopOf`). **Licence** : MIT (César Venzac), avis dans `LICENCE-lava-MIT.txt`.
- **Où la réutiliser** : `s-lave.js` (remplacer la cire 2D de la scène Lampe par celle-ci, en gardant Bénard et Soleil, qui y sont bien faits). Les autres fluides de Fascinations (`s-feu.js`, `s-flux.js`, `s-eau.js`) sont des grilles sur GPU, mieux adaptées à leur sujet : **Fascinations a déjà mieux pour les fluides continus**. Ce SPH ne vaut que pour une matière en gouttes qui se séparent et se recollent (cire, peut-être des gouttes d'huile dans `s-bulles.js`).

### 2. Lancer de rayons dans un champ 3D (texture 3D 8 bits), éclairé par en dessous
- **Ce qu'elle fait** : rend une densité 3D comme une matière translucide : surface trouvée par marche le long du rayon, normale par gradient, lumière qui traverse la matière (dessous illuminés, dessus dans l'ombre, bords minces qui s'allument), plis assombris, peau satinée, brume en profondeur. Champ envoyé 20 fois par seconde, deux champs mélangés à l'affichage.
- **Coût** : GPU, proportionnel aux pixels de l'image de cire (jusqu'à 80 pas × 2 lectures + ~30 lectures d'ombrage) ; 57 000 pixels pour la lampe entière à 390 × 844 et densité de pixels 1. La profondeur de champ ajoute jusqu'à 90 lectures par pixel.
- **Fichier** : `briques/lave/lave-rendu.js` (passes `CIRE` et `NET`). **Licence** : MIT (César Venzac).
- **Où la réutiliser** : `s-quantique.js` (orbitales de l'hydrogène : |ψ|² en vrai volume, au lieu d'une coupe) ; `s-abysses.js` (corps translucides des méduses, s'ils passent un jour en volume) ; `s-ciel.js` (nuages en volume). Fascinations n'a aucune texture 3D aujourd'hui.

### 3. Worker fabriqué depuis la source d'une fonction, avec repli dans la page
- **Ce qu'elle fait** : `new Worker(URL.createObjectURL(new Blob([fn.toString() + amorce])))` : la même fonction tourne dans un worker ou, s'il est refusé, dans la page par tranches de quelques millisecondes. Marche en file:// (vérifié dans Chromium), sans fichier séparé ni étape de construction. Les champs reviennent par transfert de tampons (sans copie).
- **Coût** : nul ; libère le fil principal pour le rendu.
- **Fichier** : `briques/lave/lave-moteur.js` (`coureur`). **Licence** : idée et structure MIT (César Venzac), réécrites.
- **Où la réutiliser** : les machines dont la simulation tourne au processeur et freine l'affichage : `s-fourmis.js`, `s-murmu.js`, `s-sable3d.js`, `s-myce.js`, `s-myce-reseau.js`, `s-blob.js`. Aucune machine de Fascinations n'utilise de worker aujourd'hui.

### 4. État chaud pré-calculé (démarrer « vivant »)
- **Ce qu'elle fait** : un état de simulation déjà en régime, compressé (positions et températures en 16 bits, gzip, base64), décompressé au démarrage par `DecompressionStream`. La lampe s'ouvre en pleine convection au lieu d'une à deux heures de chauffe (minutes en accéléré).
- **Coût** : 92 Ko pour 8 000 particules, 31 Ko pour 2 527 ; quelques millisecondes à décompresser.
- **Fichier** : `briques/lave/lave-chaud.js`, lecture dans `lave-noyau.js` (`unzip`, `unpackLamp` ; `pack` pour en fabriquer). **Licence** : MIT.
- **Où la réutiliser** : partout où le régime établi est ce qu'on veut montrer et met longtemps à venir : `s-lave.js` (Bénard déjà en rouleaux), `s-myce-ronds.js` (prairie avec ses ronds déjà formés), `s-sable3d.js` (dunes formées), `s-fourmis.js` (pistes établies), `s-galaxie.js` (collision déjà engagée), `s-rd.js` (motifs déjà installés). Rien d'équivalent dans Fascinations.

### 5. Mélanger les deux derniers états d'une simulation lente
- **Ce qu'elle fait** : la simulation envoie des états à son rythme ; l'affichage glisse de l'avant-dernier au dernier sur la durée mesurée entre eux. Sur un appareil lent, le phénomène **ralentit** au lieu de saccader.
- **Coût** : deux textures au lieu d'une.
- **Fichier** : `briques/lave/lave-moteur.js` (réception des champs, `blend`). **Licence** : MIT.
- **Où la réutiliser** : avec la brique 3, pour `s-murmu.js`, `s-fourmis.js`, `s-sable3d.js`.

### 6. Surfaces de révolution résolues par pixel (lampe et pièce sans maillage)
- **Ce qu'elle fait** : pour chaque pixel, la face avant d'un objet tourné (profil r(y)) vu d'un œil à une hauteur donnée, en 4 itérations de point fixe : bords elliptiques vus d'au-dessus ou d'en dessous, normale exacte, bord adouci d'un pixel ; plusieurs solides triés par profondeur. Métal brossé avec environnement réduit, verre avec Fresnel et liseré, table vernie avec reflet.
- **Coût** : GPU, une passe plein écran (~3 solides × 5 évaluations du profil par pixel dans la bande de la lampe, rien ailleurs).
- **Fichier** : `briques/lave/lave-rendu.js` (passe `LAMPE`, `front`, `lampAt`). **Licence** : écrite pour Voyages (dépôt GPL-3.0).
- **Où la réutiliser** : `s-sable.js` (le sablier : verre en double cône), `s-cymatiques.js` (tube de Rubens), `s-bulles.js` (anneaux et caténoïde), `s-pendules.js` (billes), `s-kaleido.js` (le tube). `s-lave.js` a déjà une version frontale plus simple (`FS_LAMP_HDR`, cônes droits, fentes d'aération éclairées — une bonne idée que cette brique n'a pas).

### 7. Le doigt filtré « One Euro »
- **Ce qu'elle fait** : un passe-bas dont la coupure monte avec la vitesse (Casiez, Roussel, Vogel 2012) : le doigt immobile ne tremble plus, le geste rapide ne traîne pas. Ici : remuer, chauffer, refroidir la cire, lire sa température.
- **Coût** : négligeable. **Fichier** : `briques/lave/lave-moteur.js` (`unEuro`). **Licence** : algorithme publié, réécriture.
- **Où la réutiliser** : `s-harpe.js` (pincer), `s-flux.js` (remuer), `s-sable.js` (verser), `s-moire.js` (glisser un transparent), `s-kaleido.js` (tourner le tube). Fascinations n'a pas de filtre de ce genre ; le shell transmet les positions brutes.

### 8. Vue « chaleur » : une grandeur invisible en couche désignée
- **Ce qu'elle fait** : les particules elles-mêmes, colorées par température (bleu froid → couleur chaude de la cire), à la place de la cire ; présentée comme telle dans l'interface. Conforme à la règle du brief de rendu sur les grandeurs invisibles.
- **Fichier** : `briques/lave/lave-rendu.js` (`DOTS_*`). **Licence** : MIT.
- **Où la réutiliser** : `s-lave.js` (la scène Lampe n'a pas de vue température ; Bénard en a une).

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **Développement de l'image** (halo, courbe filmique, vignettage, grain) : `FKR.cabine` (`app/js/fkrendu.js`) est la chaîne commune, plus complète (courbe de Lottes avec passage au blanc, saturation dans OkLab, vignetage cos⁴, éclairage du décor par ses lumières) que les passes `DOWN`/`UP`/`FILM` reprises ici. Pour une intégration, passer par `FKR.cabine`.
- **Résolution adaptative et repli** : le régulateur de `shell.js` (densité de pixels baissée d'un palier et mémorisée par machine) et `FKR.veille` (repli 2D mémorisé sous un seuil de cadence) couvrent mieux l'application que la baisse « tôt, au plus deux fois » de cette brique (utile seulement pour la page autonome). La baisse continue à la hausse et à la baisse de la V4 n'est pas reprise : elle change la netteté en pleine contemplation.
- **Couleurs et palettes** : `FKR.couleur` / `FKR.palette` (couleurs physiques, rampes OkLab) ; les palettes de la lampe sont des choix d'objet, pas de la physique.
- **Son** : `bruits.js` (bruits blanc, rose, brun…) et `fk-son.js` font mieux que l'ambiance de quelques lignes reprise de la V5.
- **Lampe à lave scientifique** : `s-lave.js` garde ce que la brique n'a pas : cellules de Bénard (nombre de Rayleigh) et granulation du Soleil.
