# Attente (écrans de chargement) — branchée le 24/12, portes le 01/01

## Les portes (mode actuel)
Une porte fermée sur fond noir ; la lumière filtre dessous puis autour selon l'avancement VRAI ; prête, elle s'ouvre seule (plus de toucher), on traverse la lumière, fondu vers le module vivant. Affichée 1,2 s au moins ; tout prêt en moins de 0,3 s : ouverture abrégée. Un toucher pendant le chargement : la porte tremble, un rai. « Moins de mouvement » : simple fondu. Rien n'atteint le blanc pur.
- Quelle porte : `portes.json` (listes par ordre de préférence ; les portes à venir y sont déjà). `"mode": "image"` rend l'ancien écran partout, `"images": [modules]` pour quelques-uns.
- Fichiers : `portes/<id>/{fermee,lueur,ouvre,monde}.webp` + `portes/fiches.json`, TIRÉS de `../manoir/portes/` : après chaque nouveau calcul, `python3 -I voyages/briques/attente/outils/portes.py` (réduit aux plafonds écrits en tête, ne supprime rien), puis `autonomes.mjs` et l'application. Seules `fermee` et `lueur` sont demandées d'abord ; `ouvre` et `monde` après, et l'on s'en passe s'ils manquent.
- Essais : `VOYAGES_ATTENTE.porte` = `{ id, etat, avancement(), charge() }`. Attention, `requestAnimationFrame` est retenu pendant l'attente : dans Playwright, `waitForFunction(…, { polling: 50 })`.
- À savoir : la porte ne se sert pas de `F.image` (le rideau de secours de `paillasse` ne se dessine plus) ; l'essai `attente` du journal attend encore un écran qui reste (`attend: false` désormais).

## L'image et le coureur (ancien mode)
Une image foisonnante par module, un coureur qui avance sur la piste selon l'avancement VRAI, « Touche pour entrer » quand c'est prêt. L'image ne part jamais seule. Règles d'usage : `../../EN-COURS.md`, section 9.

## Fichiers
- `attente.js` (la brique, `window.VOYAGES_ATTENTE`), `attente.css` (mise dans l'ombre de l'écran), `pistes.json` (données : `decors` = piste, arrivée, vie du décor, en pixels de l'original 1672×941 ; `modules` = décor, coureur, taille, façon d'avancer), `coureurs.json` (taille d'une pose), `inserer.mjs` (pose l'écran en tête d'une page), `autonomes.mjs`, `outils/preparer.py`.
- Images : voir plus bas.

## Comment c'est posé
- Application : `outils/app/assembler-app.mjs` met la brique en tête de la boutique et de chaque module, et passe leurs `<script>` en `type="voyages/apres"` : ils partent après la première image peinte (préchargés pendant ce temps). Pour eux la page « se lit encore » (`readyState`, `DOMContentLoaded`, `load` rejoués) : rien à changer dans un module. Les sources `briques/<module>/index.html` ne sont PAS touchées. `VOYAGES_SANS_ATTENTE=1` assemble sans.
- Fichiers autonomes : `node voyages/briques/attente/autonomes.mjs <module …>` APRÈS chaque `construire.mjs` (sans nom : les modules de la boutique) ; `--retirer` enlève. Égide, Lumière, Sillage n'ont pas de fichier `-autonome.html` : non touchés.
- Coût à l'ouverture : la première image passe avant les scripts, qui partent donc un instant plus tard ; l'image fine (×2) n'est décodée qu'une fois le module ouvert (ou après 1,5 s d'attente).
- Dans la boutique, le module dit « image posée » (`{voyages:'attente'}`) et `bt-modules.js` montre son cadre sans attendre la fin du chargement.
- `cherche` : son fichier autonome n'a PAS l'écran (chantier en cours par ailleurs) : lancer `autonomes.mjs cherche` une fois construit.
- Couper pour un essai : `?sans-attente` dans l'adresse, ou `localStorage['voyages-attente']='non'` (déjà fait dans `outils/commun/verif-*.cjs`). Le robot du journal entre seul (`VOYAGES_ATTENTE.passer()`).

## Ce que fait l'écran
- Avancement : poids des scripts (0,05 → 0,70), démarrage du module (0,75), `VOYAGES_PREPARE` s’il est annoncé (0,75 → 0,95) ; pour les modules à longue préparation (`scenes`) : scripts → 0,35, préparation 0,40 → 0,95, puis images chargées et trois images calmes. Jamais de recul. Filets : 7 s sans annonce, 15 s sans progrès, 45 s en tout.
- Le coureur est animé par le compositeur (il court même quand un script bloque) ; à l'arrêt il s'échauffe, regarde en arrière, bâille.
- Toucher avant la fin : bulle « J'y vais dès que c'est prêt ! », puis entrée seule. Après : on entre. Le module prêt derrière est en pause (images d'animation retenues) et muet (contextes audio suspendus), et ne reçoit aucun des touchers.
- Longs changements de lieu (`scenes` : Cristal, Îles, Refuge) : si `VOYAGES_PREPARE` reste inachevé plus de 0,9 s, l'écran revient, « Touche pour continuer ».

## Ajouter ou changer un décor, un coureur
1. `python3 -I outils/preparer.py <dossier des originaux> --decors <nom> [--planches co-4]` (les rangées des planches sont listées en tête du script).
2. Une entrée `decors.<nom>` dans `pistes.json` : `piste` = [x, haut, bas] de gauche à droite, `fin`, `arrivee`, `sol` (hauteur des pieds entre haut et bas), `anim`, `vie`.
3. Au besoin l'entrée `modules.<module>` (`remplacant` sert tant que le sien manque). Un module sans entrée n'a pas d'écran.
Patatras (l’oie, mode `rampe` : elle marche sans se presser) et Badaboum (le pigeon inspecteur) : `preparer.py <images du module> --decors <m>` puis `--marcheurs <m>` (six poses composées à partir d’un personnage debout ; réglages dans `MARCHEURS`).
Égide prend Nimbus ; Lumière et Sillage prennent Résonance.

## Grenier (petit train) et Blob
- Originaux 1344×756 : les agrandir d'abord en `at-grenier.png` / `at-blob.png` 1672×941, puis `preparer.py <ce dossier> --decors grenier blob`.
- Coureurs : `python3 -I outils/coureurs_dessines.py <dossier de raretes.jpg>` (théière-locomotive : roues et bielles redessinées, un tour en six poses ; gelée : entièrement dessinée par le code).
- Ajouts à la brique : mode `rail` (suit toute la pente, ni saut ni demi-tour), `baille` (ce que dit le coureur à l'arrêt), vies `veille` (ampoules sans clignotement), `respire` (le chat), grains `astres`.

## Images : PRÊTES (34 décors) — pour « cherche et trouve » et les devinettes
- `images/at-<nom>.webp` : 3344×1882 (×2, Lanczos + accentuation légère, q 74) : 34 modules et boutique compris, plus `at-essai-{abysses,boutique,fourmiliere}`. MÊME géométrie que les originaux 1672×941 : les positions en 0..1 restent valables. Les employer tels quels, sans copie (`../attente/images/…`). La piste du bas est parcourue par le coureur : pas d'objet à chercher dessus.
- `images/petit/at-<nom>.webp` : 836×470, pour l'affichage immédiat ; peut servir de vignette.
- Coureurs détourés : `images/co/<module>.webp`, six poses en bande. Planches d'origine `images/co-1…3.webp` (non chargées par l'application).

## Longues préparations (25/12)
Passé 45 s, l'écran reste tant que `VOYAGES_PREPARE` atteint un nouveau plus haut (0,2 % au moins) toutes les 15 s ; un changement de `scene` ou de `total` repart de zéro. Un avancement immobile sort à 15 s, un avancement qui tremble sur place à 45 s, et quatre minutes au plus dans tous les cas. Sans annonce : 7 s, comme avant. Les fichiers autonomes des autres modules gardent l'ancienne version jusqu'au prochain `autonomes.mjs`.
