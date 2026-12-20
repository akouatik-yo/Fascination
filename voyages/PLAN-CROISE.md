# Plan d'amélioration croisée de Voyages (20/12/2026)

**État au 20/12/2026 20:44 : vagues 0 à 3 réalisées** (voir `decisions.md` et `BRIQUES.md` § Plan croisé). Écarts : la fumée du Laboratoire garde la fumée d'origine (moitié moins dense), jugée plus belle que la brique ; `travailleur` créée mais pas encore adoptée ; `tirage`, `ciel` et `goutte` non adoptés dans les modules de référence faute de mesure d'identité au pixel ; Nimbus garde son propre régulateur de qualité.

Synthèse de trois relevés en lecture seule (visuel, interface, moteurs) sur les 17 modules, la boutique et les briques communes, mesurés en rendu logiciel à 390×844 (rien sur tablette, rien d'écouté). Rapports complets et planches comparatives : scratchpad `croise/{visuel,interface,moteurs}/` (hors dépôt).

## Le constat
- Depuis Abysses (18/12), aucun module ne reprend quoi que ce soit des autres : Arachnofolies, Refuge, Microcosmes, Cultures, Laboratoire, Mycélium, Hérisson et Fourmilière n'ont rien donné ni rien reçu.
- Le socle est refait dans chaque module : 21 fichiers recréent leurs programmes WebGL, 12 régulateurs de qualité divergent, le halo est copié dans 10 fichiers, la fin d'image (AgX/ACES) dans 6 à 9 modules, la Lune réelle 4 fois, Astronomy Engine 5 fois, le Wake Lock 11 fois (6 modules n'en ont pas) ; 181 Ko de code strictement identique entre modules.
- L'interface existe en sept familles qui ne se parlent pas ; Microcosmes, Cultures, Laboratoire et Refuge sont les plus pauvres (pas de plein écran, pas de réglages, fiches de texte nu).

## À ne pas toucher (références)
La lave, les nébuleuses d'Astéria, le Mycélium, les méduses d'Abysses, la rosée et les toiles d'Arachnofolies, les ciels de Nimbus. Toute brique commune y est adoptée seulement à rendu identique (comparaison pixel), ou pas du tout.

## Vague 0 — défauts réels, à faire en premier (effort S à M, gain immédiat sur l'APK)
1. **Exports dans l'APK** : l'application Android ne reçoit pas les téléchargements (`<a download>`) ; photos, tableaux, sauvegardes partent probablement dans le vide (déduit du code, à confirmer sur appareil). Fonction commune `exporter()` + pont Java (partage Android).
2. **Languette de retour de la boutique** : sa zone d'appui recouvre des commandes (onglet « Éclairer » de Résonance, Foudre/Son/Photo de Nimbus, Son d'Artifice et de la Lave). Zone réduite à la languette ; contrat `voyagesBack()` pour que le retour Android ferme d'abord les panneaux.
3. **Perte de contexte WebGL** : 9 modules sur 17 risquent l'écran noir au retour dans l'application (sable, nimbus, résonance, aquarêve, arachnofolies, cultures, laboratoire, hérisson, fourmilière).
4. **Plein écran, écran allumé, interface qui s'efface** : manquent à Arachnofolies (voyage de 17 min sans Wake Lock), Fourmilière (25 min), Microcosmes, Cultures, Laboratoire, Refuge, Hérisson.
5. **Registre et lisibilité** : vouvoiement restant (feu, sable, lave, Mycélium, Hérisson, Résonance), mentions « voir NOTES.md » et jargon à l'écran ; textes à 9,5-10 px à remonter (≥ 12 px) ; polices système absentes d'Android → polices libres embarquées une fois pour toute l'application.
6. **APK** : réassembler `app/www` (Mycélium, Hérisson, Fourmilière absents), retirer la 5e copie d'Astronomy Engine (−117 Ko).

## Vague 1 — briques communes (à faire avant les 12 modules à venir)
Chacune est d'abord adoptée par les modules récents, puis par les anciens seulement là où il y a un gain visible.
| Brique | Contenu (meilleure source) | Modules à venir qui en ont besoin |
|---|---|---|
| `ecrin` | coquille d'interface : dock, tiroirs, médaillon, plein écran, veille, interface qui s'efface, réglages « Qualité » unifiés, trois peaux (discrète, cadre peint, vitrée) ; d'après Arachnofolies, Fourmilière, Aquarêve | tous |
| `gl` | socle WebGL (programmes, cibles, garde de contexte, veille) ; d'après la Fourmilière | tous ceux en WebGL |
| `tirage` | halo en pyramide + fin d'image AgX de Nimbus ; adoption en A/B seulement | lucioles, kaléidoscope, cristaux, bulles |
| `qualite` | régulateur qui baisse ET remonte, mesuré sur le temps d'image | tous |
| `ciel` | ciel de Nimbus, Lune réelle, éphémérides uniques | murmurations, biotopes, lucioles |
| `capteurs` | micro, inclinaison, mouvement, pression, MIDI (caméra à décider) | instruments, bulles (souffle), vagues |
| `atlas` + `coffre` + `voyage` | fiches illustrées (3 copies aujourd'hui), sauvegarde et « mes créations », barre de voyage | biotopes, blob, marche |
| `compositeur` et `bac` | sortis d'Artifice (déjà réutilisés par 3 modules) ; mode surface 2D | vagues, bulles, arcade, blob |
| `ondes` / `surface-eau` | solveur d'ondes GPU (inexistant), nappe du Hérisson, reflets d'Artifice | bassin à vagues, bulles |
| `goutte` | rosée réfractante d'Arachnofolies | bulles, kaléidoscope, cristaux |
| `insectes` | fourmis et planches d'insectes de la Fourmilière, araignée d'Arachnofolies | biotopes, lucioles, marche |
| `flamme`, `fumee` | flamme du Feu, fumée en bouffées d'Artifice | laboratoire, arcade, blob |
| `coupe-de-sol` | terriers d'Arachnofolies (Atype) | biotopes, fourmilière |
| `capture` | enregistrement vidéo (MediaRecorder, absent partout) | éditeur de films du blob |
| `banque-images` | index des images générées réutilisables, à consulter avant toute commande | tous |
| outils | banc de durée commun avant chaque livraison, un seul `construire.mjs`, chargeur d'images unique | tous |

## Vague 2 — reprises visuelles (classées gain ÷ effort)
1. Arachnofolies : proies dessinées à la main → fourmis et planche d'insectes de la Fourmilière (S-M).
2. Refuge : vignettes d'accueil plates → vrai rendu ou images du module (S).
3. Fourmilière : bords des chambres en dents de scie → terrier d'Atype (M).
4. Laboratoire : flamme du bec Bunsen plate → flamme procédurale du Feu, couleurs de flamme gardées (M).
5. Laboratoire : fumées laiteuses → fumée en bouffées éclairée d'Artifice (M).
6. Fourmilière : sol net en zoom (texture à plusieurs échelles) + relief en lumière rasante de Sable (règle aussi le terrain plat vu de loin) (M).
7. Fourmilière : fourmi moins métallique de près (contre-jour de l'araignée) ; gravure reteintée en noir (S).
8. Dunes : voile beige → ciel de Nimbus (M, risque moyen, avant/après).
9. Mer de Nimbus : houle et reflets brisés d'Artifice (M, après essai sur tablette).
10. Forêt du Refuge : sol habillé des planches litière et végétation de la Fourmilière (M).

## Vague 3 — finitions de l'expérience
- Fiches de Microcosmes, Cultures, Laboratoire au format Arachnofolies/Fourmilière (planche, références) (M).
- Sortie son commune dans lave, feu, sable, Nimbus, Astéria, Mycélium, Hérisson (S chacun, à écouter).
- Photo dans Astéria, Arachnofolies, Laboratoire ; `mediaSession` pour les voyages (S).
- Régulateur de qualité commun d'abord sur Mycélium, Laboratoire, Sable, Lave, Feu (qui baissent sans remonter).
- Brique `travailleur/` pour supprimer les copies de Lave, Sable, Artifice ; brique `aquarelle/` réellement branchée sur Aquarêve.

## Organisation proposée
- Vague 0 : 2 agents en parallèle (APK et boutique ; modules), vérification sur l'APK par le commanditaire.
- Vague 1 : 3 agents (gl+tirage+qualite ; ecrin+atlas+coffre+voyage ; ciel+capteurs+ondes+goutte), le modèle le plus fort seulement pour `tirage` et `ondes`.
- Vague 2 : 2 agents (le plus fort pour 1, 6, 7, 8), avant/après obligatoires.
- Vague 3 : 1 à 2 agents.
- Règle durable (20/12) : à chaque nouveau module, les apports croisés sont réalisés, pas seulement listés.
