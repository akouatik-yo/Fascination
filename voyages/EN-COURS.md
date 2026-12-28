# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`, `archives/en-cours-24-12-10h.md`, `archives/en-cours-24-12-16h.md`, `archives/en-cours-24-12-18h.md`, `archives/en-cours-25-12-18h.md`, `archives/en-cours-27-12-2h.md`.

maj : 27/12/2026 02:30 (Paris)

## 0. EN CE MOMENT (28/12/2026 14:45) — v12 : fluidité faite, à mesurer ; GRAND MÉNAGE à faire par moi seule, après son GO
**1. Le grand ménage** : plan complet, liste de ce qu'on garde et méthode dans le scratchpad `menage/PLAN.md`. À faire SANS AGENT (sa demande). Il donnera le « go » après le compactage. Tous les agents sont terminés ; les prochains partent avec un contexte neuf (ne pas rappeler les anciens identifiants).
**2. Mesures attendues sur sa tablette** (il les fait pendant le ménage) : `v12/rouages/Le-Temps-des-rouages-4.html`, `v12/fracas2/Fracas-banc-2.html`, `v12/phare2/Phare-banc-2.html`, `v12/lucioles/Les-Lucioles-3.html` (scratchpad), une capture par page ; lui demander aussi s'il voit traînées ou scintillements (rouages, phare). Mesures précédentes : `v12/mesures/MESURES.md`. Objectif : 30 images par seconde en dégradant le moins possible.
| module | mesuré le 27/12 au soir | fait depuis (commité) |
|---|---|---|
| murmuration | 30 à 60 : atteint | |
| lucioles | 41 à 60, longue pose 13 | longue pose refaite (`02d5f42`) |
| rouages | 14 à 48, définition 0,5 | recomposition au fil des images `ro-temps.js` (`bc6357e`) |
| phare | 30 à définition 0,5 | bords au fil des images, mer allégée (`09a92ea`, `795c6e4`) |
| Fracas | 15 à 20 | envois et triangles divisés par trois à cinq, niveau 32 (`0afc58d`) |
**3. Ensuite** : lire les mesures, dernières retouches, puis **APK v12 à sa demande** (avec Le Temps des rouages), par le scratchpad `apk11/faire.sh`. Une v12 à blanc servira aussi à vérifier le ménage.
**Dépouillement de la v11** : scratchpad `journal/v11-lecture/PLAN.md` ; traité, sauf les arrêts d'ouverture à remesurer (Astéria, Paillasse) et ce qui est reporté (menus, textes).
**À remesurer par le robot de la v12** : Mycélium (délai de 30 s : défaut du journal, corrigé), Astéria et Paillasse (arrêts), sons de murmuration, lucioles, phare et rouages (jamais jugés).
**Surprise du phare** : écrite seulement dans le scratchpad `phare/CHOIX.md` ; ne pas la dire ni l'écrire dans le dépôt avant qu'il l'ait vue.
**Terminés, essais ou avis attendus** : bulles (`BU`), Astéria et Fabrique (`CHANTIER-SYSTEME.md` ; ne pas réduire les textures, ne pas toucher au grand Voyage, à reconstruire avec lui), Fracas en chapitres (`CHANTIER-CHAPITRES.md`), Paillasse & Compagnie. La Terre sous cloche (`briques/terre/`) : page seule pour une autre application à lui, licences à contrôler avant diffusion (Köppen-Geiger, Mapzen).
**REPORTÉ, NE RIEN TRAITER : menus, interfaces, textes, pédagogie, tutoriels** : travail collectif à venir, à son signal (`REMARQUES-MENUS.md`). Public : tous les âges, application gratuite ; relecture scientifique avant diffusion.
**Pas d'APK, de mise en ligne ni de branche sans sa demande.** Livrée : v11 (27/12). En ligne : v10, https://fascinations.legeekdesbois.fr et `/telecharger/`, servis par Ruth (session_01MS9d5LYojDE5EKb9LL25hk). Geste laissé au commanditaire : supprimer la branche `apk-temporaire`. Codex fermé : une connexion demande un code au commanditaire.
**Idées gardées** : `IDEES.md`.

## 1. À corriger (connu)
- **Fluidité non gagnée** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses (neige et faune à passer sur la carte), Lave, Mycélium ; L'Eau peu. Suspect commun : le flou des menus. Méthode : `MANIERE` § 5.
- **Îles** : « le trajet dessiné change la route de la plaque » échoue (ancien). **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
- **Sons** : seuls Artifice et Les maladroits emploient le moteur commun `briques/son/`. Cristal coupé d'origine.
- **Téléphone** : languette de retour qui mord une carte dans Résonance ; note de la boutique trop haute pour les microscopes (chantier des interfaces).
- **Beauté** : tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début.
- **Rouages** : stries adoucies et petits éclats au bord des dents sur ce qui tourne vite. **Phare** : si l'eau montre bandes ou points noirs sur sa tablette, retirer les `mediump` de `ph-mer.js`.
- Le reste : `RESERVES.md`.

## 2. Ne plus y toucher, et particularités
- **Blob** : consistance de la gélatine VALIDÉE ; aucune forme en colonne nulle part. **Grenier** : relancer `essais-moteur`, `-cartes`, `-vie`, `-defis.mjs` après toute retouche du moteur ; l'indicatif de gare est original, « on garde ». **Astéria** : `CHANTIER-SYSTEME.md`. **Fracas** : `CHANTIER-CHAPITRES.md`.
- **Paillasse & Compagnie** remplace Microcosmes, Laboratoire et Cultures dans la boutique, mais lit leurs fichiers à la construction : ne pas supprimer ces dossiers.
- **Bibliothèque d'images** : en construction (scratchpad `bibliotheque/`), adresse à inscrire ici.

## 3. Modules
Liste et accroches : `boutique/scenes/notes.json` et `modules.json` ; décor gelé. Chaque module a son `NOTES.md`. 41 modules dans la v11 ; Le Temps des rouages s'ajoute dans la v12.

## 4. Construire et contrôler
- **APK** (journal et robot compris), depuis le dernier COMMIT : scratchpad `apk11/faire.sh <versionCode> <sortie.apk>`, versionCode = `git rev-list --count HEAD`. Il emploie l'arbre de travail `apk7/wt` et copie les fichiers d'images fabriqués et non suivis.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <page autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>`, `verif-limites.cjs`.
- Robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`). Parcours : `briques/journal/essais-parcours.js`. Rapports reçus : scratchpad `journal/`.
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Mesures des quatre pages (section 0), avis sur les sons (rouages, murmuration, lucioles, phare).
- Choix sur `prefers-reduced-motion` (Astéria et Nimbus le suivent déjà).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.

## 6. Fichiers de référence
`MANIERE-DE-TRAVAILLER.md` (à relire). Par recherche, jamais en entier : `BRIQUES.md` (détail dans `archives/`), `decisions.md`, `CREDITS.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md`, `RESERVES.md`, `IDEES.md`. Documents d'avant le ménage : `git show 805586b:voyages/<chemin>`.
