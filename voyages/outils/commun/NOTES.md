# Outils communs

## `construire-commun.mjs` — page autonome à partir d'un `index.html`
```
node voyages/outils/commun/construire-commun.mjs voyages/briques/<module> [--index index.html] [--sortie fichier.html] [--sans-controle-mots]
```
Ou en module : `import { assembler } from '../../outils/commun/construire-commun.mjs'; const { html, octets, scripts, avertissements } = assembler({ dossier, index, sortie });`
- inline des `<script src>` (ordre de la page, un fichier n'est inséré qu'une fois, `</script` échappé), des `<link rel=stylesheet>` (les `url(…)` locales deviennent des data URI), des `<img>`/`<source>`/icônes locales ;
- `../socle/polices.css` est remplacé automatiquement par `polices-inline.css` (les polices du socle) ;
- contrôles qui font échouer la construction : fichier cité introuvable, syntaxe d'un script invalide, référence réseau (`http://`, `https://`, `//`), mot interdit (noms d'outils ou de modèles d'IA) ;
- **Chaque module peut l'adopter à son rythme** : tant qu'il garde son `construire.mjs`, rien ne change. Les modules à images en `*-images.js` (déjà des scripts) ne demandent rien de plus. Ce que l'outil ne fait pas : les contrôles propres à chaque module (prénoms, vocabulaire de concours, génération d'images, miniatures) restent dans son `construire.mjs`, qui peut appeler `assembler` puis ajouter les siens.
- Essayé sur `briques/voyage/voyage-demo.html` (5 scripts, 182 Ko, 0 requête).

## `banc-duree.mjs` — fuites sur une page qui tourne longtemps (navigateur piloté)
```
node voyages/outils/commun/banc-duree.mjs voyages/briques/lave/index.html --secs 120 --pas 10 [--carte 1] [--clic "#bouton"] [--sortie bilan.json]
```
Relève toutes les `--pas` secondes (après une chauffe de 8 s) : tas JavaScript après ramasse-miettes, éléments du DOM, textures / tampons / cibles / programmes WebGL vivants (créés moins supprimés), téléversements de textures par seconde. Verdict « SUSPECT » si le tas ou le DOM croît de plus de 10 %, ou si un objet GL ne cesse de monter ; code de sortie 1. Reprend `croise/moteurs/out/soak.mjs` sans chemins codés.

## `banc-duree-page.js` — simulation à pas fixe, dans la page
`BANC.lancer({ pas, image, indicateurs, heures, dt, releveChaque, limites, surLigne, surFin })` : simule des heures en tranches de 12 ms, relève tous les `releveChaque` secondes simulées le temps médian et p99 d'un pas et d'une image, le tas et les indicateurs du module ; verdict sur la croissance du tas et le p99. Page d'essai : `banc-duree-page.html`. Reprend `fourmiliere/banc-duree.html`, qui pourra l'utiliser.

## verif-doigt.cjs
`node voyages/outils/commun/verif-doigt.cjs <chemin absolu d'un module autonome>` : éveille l'interface par un vrai toucher, puis vérifie que chaque bouton visible est bien sous le doigt à son centre, onglet par onglet, à deux tailles. Écrit après l'Aquarium (une poignée effacée couvrait les onglets, invisible aux tests qui cliquent par `.click()`). « COUVERTS » est normal pour une liste qui défile ou l'arrière d'une feuille ouverte.

## verif-scintille.cjs
`node voyages/outils/commun/verif-scintille.cjs [--sortie dossier] [--temps 1,4] [--paliers 0,2] patatras:cuisine badaboum:immeuble@pied fracas:canard jeu-patatras:cuisine lutherie:orage` : rejoue une scène à pas fixe de 1/60 s et cherche les points de l'image qui font A-B-A-B sur 24 images. Écrit le 24/12 après le scintillement de La Maison Patatras (en allégé, la matrice de l'ombre changeait une image sur deux sans sa carte : 29 % de l'image, invisible aux contrôles faits au palier 0). **Toujours l'exécuter aux paliers bas** : c'est là que tourne la tablette. « général » compte les va-et-vient de la lumière d'ensemble : 0 attendu. En marche, un détail fin qui défile donne quelques points isolés ; ce sont les plages qui comptent.

## verif-clignote.cjs
`node voyages/outils/commun/verif-clignote.cjs --frein 5 --duree 40 module/index.html "Juste regarder"` : même question pour les éléments de la page (affichés puis cachés plus de 3 fois en une seconde), processeur bridé.
