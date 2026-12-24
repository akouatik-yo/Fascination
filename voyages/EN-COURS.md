# En cours — atelier des briques de Voyages

À relire à chaque reprise ; tenir sous 12 Ko : ce qui est fini part dans `archives/`, les décisions dans `decisions.md`. Historiques (par grep seulement) : `archives/en-cours-jusqu-au-23-12.md`, `archives/en-cours-23-12-17h.md`, `archives/en-cours-24-12-2h.md`, `archives/en-cours-24-12-10h.md`, `archives/en-cours-24-12-16h.md`.

maj : 24/12/2026 18:05 (Paris)

## 0. EN CE MOMENT (24/12/2026 18:05)
Aucun agent au travail. **La Compagnie du Grenier et Le Blob sont TERMINÉS** (HTML livrés), entrés dans la boutique, parcours de robot 19 et 20.
- **APK v10 livré** (scratchpad `apk10/Voyages-v10.apk`, versionCode 508, même signature que la v9 ; sources au commit 3c67fa2 ; `apk10/assembler.sh` puis `construire-apk.mjs`).
- **En ligne** : `voyages/en-ligne/` au commit ace5bab (sans journal), transmis à Ruth pour fascinations.legeekdesbois.fr. EN LIGNE le 24/12 vers 18 h 15 (Ruth). Protection anti-robot de l'hébergeur : vue depuis cette session, pas avec un vrai Chrome de l'extérieur (211 réponses bonnes, Ruth) ; NE PLUS TESTER LE SITE EN CURL d'ici. Prochaine version : un message clair avec un bouton « Recharger » quand un script ne se charge pas (écran d'attente). APK sur le site (accordé, page /telecharger/) : l'APK global et les 40 modules séparés sont sur la branche publique TEMPORAIRE `apk-temporaire` (1d994c98, dossiers modules/ et page/), transmis à Ruth ; l'APK global est DÉJÀ en ligne (/telecharger/Voyages-v10.apk). Dès qu'elle confirme la mise en ligne : SUPPRIMER cette branche (accord explicite du commanditaire, 24/12 18 h 19) et le lui dire. Pour une mise à jour : réassembler (`apk10/web`), recopier dans `en-ligne/`, CHANGER LE NOM des images modifiées (cache d'un jour), pousser, redonner le hash à Ruth.

**À recueillir** : essais du commanditaire sur la v10 (tablette) et sur l'ordinateur ; mesure 3 du grenier (`train/livr/grenier-mesure-3.html`, cible 50 images/s en mouvement) ; mesure du bourg du Blob ; sons à l'oreille.

**APK par module** : scratchpad `apk40/` (`liste.txt`, `un.sh`, `icones.py`, `page.py`) ; refaire d'abord les fichiers autonomes.

**Petits défauts connus** : Lumière étirée au doigt (1,90 au lieu de 1,78 à 1280×800, corrigée à la souris seulement) ; le grenier : léger scintillement des traverses lointaines en suivant un train (0,4 % pour un seuil de 0,3), voies de défis tous sur la table, panneau de conduite haut au téléphone ; menu du Blob : pas de vrai blob à Saint-Flocon.

**Ensuite, dans cet ordre** (scratchpad `train/IDEES.md`) : le grenier dans le grenier (sa préférée), le réseau qui vit sans toi, la gare de correspondance vers la boutique ; puis les modules restants du catalogue.

## 1. La Compagnie du Grenier (`briques/grenier/`, globale `GR`) : première version JOUABLE EN HTML CE SOIR
Tout est dans le scratchpad `train/` (DEMANDE, CHOIX, COMMUN, BRIEF-1, C, E, F, G, N, P, Q, IDEES) ; interfaces : `CONTRAT.md` (« Ajouts » compris) ; conception : `PAPIER.md`.
- **Finis et validés** : papier, 99 véhicules, 172 pièces, réseau d'ouverture, rendu et relief, effets, sons (« parfaits »), annonce de gare (« on garde »), écran d'attente, six images du commanditaire (`images/`, `gr-images.js` en est fabriqué par `images-en-js.mjs`, non commité).
- **Mesure sur sa tablette (16 h 02) : 24 à 38 images/s**, « je n'ai plus de mots ». Cible 45.
- **En cours** : A moteur, voies, trains, crashs (Opus, 17 h 20) ; B fluidité et nouvelle page de mesure (Opus, 17 h 10) ; E page et outils (Sonnet, 18 h 15) ; Q cartes « Quand… alors… » (vers 17 h) ; P habitants et chat (vers 17 h) ; G défis, banc d'essai, carnet, cachettes (vers 17 h 15).
- **Ensuite** : livrer la page de mesure de B (une capture à lui demander) ; reprendre `tunnel-botte` (ressemble à un chapeau) ; assembler (`construire.mjs`, puis `node ../attente/autonomes.mjs grenier`) ; relecteur neuf au doigt ; HTML ce soir. Dire ce qui manque.
- **Après, dans cet ordre (`train/IDEES.md`)** : LE GRENIER DANS LE GRENIER (zoom sans fin dans une maquette du grenier, sa préférée), le réseau qui vit sans toi, la gare de correspondance vers la boutique.
- L'indicatif de la SNCF n'est PAS repris (protégé, dépôt public) : indicatif original, et « Ton indicatif » (fichier de l'appareil, réglage à mettre dans le menu par E).

### 2. Le Blob (`briques/blob/`, globale `BL`) : relecture en cours
- Tout est fait : à nourrir, labyrinthe, trains (gélatine et vrai blob), Panique à Saint-Flocon (partie, « Au secours ! », bande-annonce, affiche, sons), écran d'attente. 160 parties automatiques sur 160 (`essais-jeu.mjs --profil= --debut=`).
- **Z (Sonnet, 16 h 50)** : relecteur neuf (scratchpad `blob/BRIEF-RELECTURE.md`) : parcours au doigt, rythme de la partie (6 à 10 min), éclat de l'affiche, écran d'attente posé.
- **Ensuite** : le regarder moi-même, livrer le HTML complet, boutique (`futur:blob` dans `boutique/scenes/notes.json`, puis `empaqueter.mjs`), parcours 19, `BRIQUES.md`.
- À dire à la livraison : pas de bascule « vrai blob » à Saint-Flocon ; sons jamais écoutés ; bourg jamais mesuré sur sa tablette (`blob-mesure-bourg.html` livré à 14 h 35, sans réponse). Consistance de la gélatine VALIDÉE : ne plus y toucher.

### 3. Réglé cet après-midi
- **Scintillement** de Patatras et Badaboum : confirmé réglé sur sa tablette (HTML de 15 h 15). La v9 installée garde l'ancien code.
- Boutique : bruit continu (pluie, vent, mer, souffle) retiré du moteur (`bt-son.js`) ; il reste un bourdon grave très discret.
- Images : il peut en faire générer lui-même (Gemini, six déjà reçues, quatre encore proposées) ; Codex épuisé jusqu'au 26/12 à 23 h. Si besoin : les deux écrans d'attente en plus grand (reçus en 1344 × 756).

## 1. La v9 (livrée le 24/12 à 10 h 05) : on attend ses essais complets
APK v9 : versionCode 445, 251 Mo, 38 modules, journal et robot (18 parcours). Détail des nouveautés et des points à surveiller : `archives/en-cours-24-12-16h.md`. Premier essai très enthousiaste ; journal rangé dans le scratchpad `journal/recus/tab-v9/`. Rien d'autre n'est vérifié sur appareil réel.
- Quand les rapports du robot arrivent : les ranger là, puis `texte.py` et `table.py` ; ils REMPLACENT ceux de la v8. Regarder d'abord « avec ou sans flou », « ce que le journal coûte », « attente ». Regrouper les corrections par MODULE, en vagues.
- Parcours : 1 Îles et Herbier, 2 Cristal et Sirop, 3 Auberge Tisserand Lois, 4 Kaléidoscope Eau Ruche, 5 Maladroits, 6 boutique et Refuge, 7 Feu et Artifice, 8 Abysses Astéria Nimbus, 9 Résonance et La Note, 10 bêtes et Aquarêve, 11 Microcosmes Laboratoire Cultures, 12 Mycélium Hérisson Lumière, 13 Lave Sable Graveur Sillage, 14 Orchestre, 15 Fracas, 16 Cherche et trouve, 17 Patatras, 18 Badaboum.
- En réserve : dix devinettes pour chacun des deux derniers tableaux (`briques/cherche/a-venir/`) ; connexion Codex ouverte jusqu'au dimanche 27/12 à minuit, puis `codex logout`.

## 2. À corriger (connu)
3. **Attentes longues** : Refuge, villages (4 à 6 s estimées, première fois), Pierres et Jardin du Cristal. Acceptées par le commanditaire si l'écran d'attente est beau.
4. **Fluidité non gagnée** : La Terre et L'île (Îles), Cuves du Sirop, Graveur, Abysses (neige et faune à passer sur la carte), Lave, Mycélium ; L'Eau peu. Suspect commun : le flou des menus.
5. **Îles** : « le trajet dessiné change la route de la plaque » échoue (ancien). **Nimbus**, salles de la foudre : trait nu tracé en carrés. **Sillage** : gel d'une seconde au changement de vue, non reproduit.
6. **Sons** : seuls Artifice et Les maladroits emploient le moteur commun ; le navigateur n'a compté aucune coupure sur le téléphone. Pas de son de fond : Cristal (coupé d'origine), Laboratoire, colonie du Mycélium, accueils de Microcosmes et Cultures.
7. **Téléphone** : languette de retour qui mord une carte dans Cultures, Laboratoire, Microcosmes, Résonance ; Herbier, motif placé bas (choix de composition, son avis attendu).
8. `verif-limites.cjs` ne finit pas sur Microcosmes (navigateur fermé en route) ; brique `gl`, `taille()` : une toile cachée grandit jusqu'au budget de pixels (sans danger, à nettoyer).
9. **Beauté** : Astéria (Soleil au dernier zoom), tube du Kaléidoscope, dessins très fins du Graveur, arbres du Mycélium, passage orange plat d'« Un hiver », pyrite trop lisse, romanesco sombre, plongée de l'Herbier trop rapide au début. Détail : `RESERVES.md`.

## 3. Modules
- **Dans l'APK v7** (23/12, 14 h 47, versionCode 360, commit d9f8467, 156 Mo), 32 pages : Lave, Feu, Sable, Feux d'artifice, Nimbus, Astéria, Résonance, Abysses, Aquarêve, Arachnofolies, Refuge vivant (Nouk et Lumi), Ruche, L'Eau, Cathédrale de poche (`kaleidoscope`), Herbier de l'infini (Fractales, `herbier`), Graveur, La Note (`cymatique`), Aquarium des lois (`lois`), Tisserand (`chaos`), Auberge, Îles, Sirop, Le Cristal, Mycélium, Hérisson liquide (`ferrofluide`), Fourmilière, Microcosmes, Cultures, Laboratoire, et les versions d'origine Égide, Lumière, Sillage.
- **Les maladroits** (`briques/maladroits/`), 33e : recréé de zéro et livré en HTML le 23/12 à 17 h 20 ; cinq espaces (table, atelier, salon, cousines, cinéma) ; réveillé dans la boutique par le petit mannequin (`futur:marche`), parcours ajouté au robot. Dans l’APK v8. Essayé en HTML par le commanditaire le 23/12 : « vraiment génial », le module le plus drôle à ses yeux ; rien à corriger de signalé. Non vérifié : fluidité et son réels, vent du salon muet, accordéon en fratrie, apprentissage local d'un obstacle lointain.
- Chaque module a son `NOTES.md`. Boutique : `boutique/`, décor gelé.
- Encore endormis dans la boutique : forêt (`livre`), Phare aux trois ombres (`ombres`), lucioles, bulles, murmurations ; blob en cours. Prévus sans objet : train miniature, pendule aux vrais rouages ; voir les briques de La Maison Patatras pour leur mécanique. La Machine à réactions en chaîne est faite (La Maison Patatras).

## 4. Construire et contrôler
- APK avec journal et robot, depuis le dernier COMMIT : scratchpad `apk9/faire.sh <versionCode> <sortie.apk>` (1 min ; versionCode = nombre de commits de la branche ; il copie aussi les fichiers d'images non commités ; clé d'essai `/root/.voyages-cle/`, jamais lue ni affichée). Puis `apk9/ouvrir.cjs <modules>` (toutes les pages) et `apk9/coeur.cjs`. Seulement quand le commanditaire le demande.
- Contrôles (`outils/commun/`) : `verif-son.cjs <www> <modules>`, `verif-app.cjs`, `verif-doigt.cjs <fichier autonome>`, `verif-cadence.cjs 33.4 <module>`, `verif-eclair.cjs <module>` ; parcours du robot : `VOYAGES_WWW=<www> SORTIE=<dossier> node briques/journal/verif-essais.mjs blanc 2 3` ou `jouer 6 0.5` (avec `QUESTIONS=1`).
- Navigateurs : agents par scratchpad `decembre/pw.sh` (3 places), mes contrôles par `decembre/pwk.sh` (1 place).

## 5. Attendu du commanditaire
- Parcours 1 à 18 sur la v9 (tablette avec questions, téléphone), avis sur les cinq nouveaux modules et sur les sons.
- Choix sur `prefers-reduced-motion` (posé il y a longtemps ; Astéria et Nimbus le suivent déjà).
- Rangement de ses dépôts publics, après quoi : transmettre le portage WebAssembly à l'auteur de `@cesarvenzac/lava` (sous MIT, à décider).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.
- Prochains modules (il en a « plein »).

## 6. Idées et pistes pour plus tard
- **Chantier d'harmonisation des interfaces (à venir)** : interfaces ÉVOLUTIVES dans tous les modules, simples au départ, plus riches pour qui approfondit (demande du 24/12). Modèle à écrire dans `briques/grenier/PAPIER.md`, section des trois étages.
- **Ruche, retours de premier essai (21/12, à traiter plus tard, après d'autres essais du commanditaire)** : la ruche a l'air de flotter (ancrer au sol ou à une branche, ombre portée) ; le cycle jour/nuit passe trop vite à l'écran : les abeilles n'ont pas le temps d'aller de la ruche à la fleur (découpler l'horloge visuelle du calendrier du jeu, ou rallonger les vols). Le reste lui plaît (« très joli »). Hélios : captures jugées splendides.
- **Deux modules demandés pour plus tard (21/12)** : un **train miniature** et une **pendule dont les rouages fonctionnent réellement** ; deux choses fascinantes à regarder plus de dix minutes.
- **Carnet d'atelier du commanditaire (reçu le 20/12)** : 41 modules souhaités dans l'application, 124 prompts (74 originaux, 50 reconstitués), 668 idées. Index et prompts au scratchpad `duels/` (INDEX.md, prompts/, idees.csv ; l'original reste chez le commanditaire). À chaque module reçu : l'agent d'analyse lit ses prompts pour comparer l'intention aux résultats et compléter. Nouveaux pour l'atelier (absents de la boutique) : Le Soleil vivant, La Machine à réactions en chaîne (abandonnée, prompts gardés), et les huit machines de décembre : La Lettre dans le sirop (écoulements), L'Herbier de l'infini (fractales), L'Auberge des témoins incompatibles (illusions), L'Aquarium des lois minuscules (jeu de la vie, Lenia), Le Graveur à deux mains (harmonographe), Le Tisserand du chaos (attracteurs et motifs de Turing), La Note qu'on peut ramasser (cymatiques), Les Îles de la casserole (convection, points chauds). La boutique devra leur faire une place (porte mystérieuse, objets endormis à ajouter).
- **Hérisson liquide** : le nom est validé et on peut en jouer ; idée du commanditaire : un vrai hérisson de ferrofluide qui se matérialise depuis une flaque, « en mode Terminator », dans l'application (boutique ou module).
- **Astéria, reportées** : apports A4 (transition « en hublot ») pour un futur menu commun de Voyages ; B5 (ciel de Nimbus pour l'éclipse vue du sol) ; C12 (son des pulsars, transit d'une planète, fusion de deux trous noirs) ; élagage d'Astronomy Engine (−116 Ko possibles par brique).
- **Nimbus, reportées** : B8 compositeur d'orage, B9 bac à sable de la foudre, C10 relier les orages d'Égide au ciel, A4–A8 ; autres expériences C11 (rayon vert, gloire, bobine Tesla, orage volcanique lié à la lave).
- **Éclipses de Nimbus** : sobres ; zoomer davantage si le commanditaire le souhaite.
- **Collision d'Astéria** : rose de la fusion peut-être à éteindre plus vite en fin de frise.
- **Sources ouvertes (inventaire)** : advection MacCormack dans le feu, chemin WebGPU pour les briques lourdes, son en AudioWorklet, halo double Kawase à comparer — seulement si les mesures sur tablette le justifient ; chaîne APK vieillissante (affaire de Fascinations).
- **Feu** : images de bois, de pierre et de bûches des archives du lot 2, désormais utilisables (en partie remplacées par des textures générées).
- **Intégration future** : réunir les modules dans une application Voyages commune (menu, transitions, briques partagées : bac à sable, compositeur, lumière commune, éphémérides).

## 7. Fichiers de référence
- `MANIERE-DE-TRAVAILLER.md` (méthode, à relire), `RESERVES.md`, `decisions.md`, `CREDITS.md`, `BRIQUES.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md` : par grep, jamais en entier.
- Scratchpad : `INDEX.md` (court).
