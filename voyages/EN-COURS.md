# En cours, idées et choses à faire — atelier des briques de Voyages

À relire à chaque réveil de session et après chaque compactage. À tenir à jour au fil de l'eau, au plus tard avant chaque compactage.
Historique détaillé des décisions : `voyages/decisions.md`. État court : `voyages/etat.md`.

maj : 18/12/2026 23:44 (Paris)

## 1. En cours maintenant
- **19/12 17 h 50 : Laboratoire commité**, aucun agent en cours ; en attente du choix du commanditaire (passe effets, passe moisissures, APK). Avant : (scratchpad `chimie/`, BRIEF.md) : A coquille/décors/gestes = a041b0a1ae170783b ; B moteur des réactions (Opus) = a875410e9ac8cab82 ; C chimie/expériences = a077263a2557c88ef. Ensuite si quota : passe photoréalisme des moisissures ; APK sur demande.
- **19/12 14 h 15 : module Cultures commité** (1ba60d3), en attente de l'avis du commanditaire sur une passe de plus aux moisissures ; agents A et B terminés. Avant : (scratchpad `moisissures/`, BRIEF.md) : A moisissures + coquille = ac23028fb1914e2f0, B cellules + bactéries + pont = ae9737beeada367f9. Ensuite : le petit chimiste (prochain module), puis APK sur demande. Budget annoncé : 12 % hebdomadaires.
- **19/12 13 h 25 : Microcosmes livré** (sources ; autonome 20,6 Mo non poussé). Aucun agent en cours. APK à reconstruire seulement sur demande.
- **19/12 12 h 10** : M (reprise) = présentation des modules dans la boutique (zoom, note manuscrite, bouton Entrer) ; **Microcosmes** reçu (scratchpad `microcosmes/`), analyse faite (PLAN.md) ; réalisation : agent 1 appareils = a36630177f61be4cf, agent 2 échantillons et images = aa3c049abdafcbec7 (brief BRIEF-REAL.md). Les modules microscopes, chimiste et cultures devront interagir (brique d'échange `echantillon`).
- **Lot 7** (17/12 soir) : Lumière, Sillage, Résonance (fusion des deux). Analyse faite (`lot7/PLAN.md` au scratchpad). Choix : un seul module `briques/resonance`, identité de Sillage, Observatoire, plan complet d'une traite. Étape P0 (découpage à rendu identique) lancée le 18/12 vers 0 h 20 : agents L (Lumière), S (Sillage), R (coquille), G (briques génériques `regie/` et `son/`) ; brief `lot7/BRIEF-P0.md`. P0 terminée et commitée (609796c ; autonome 4,9 Mo non poussé). Second temps : agents 1, 2, 4 terminés et commités (7afa3b1) ; agent 3 relancé vers 2 h 35 pour l'intégration finale (demandes des agents 1 et 2). Images en attente du quota (3 h 41) : FILE-agent1 (23 photos d'appareils), FILE-agent2 (fonds espace, orage), FILE-agent3 (6 pochettes) dans le scratchpad `codex/images/lot7b/` ; outils d'intégration : `lot7/p2/1/outils/detourer.py` + `ecrire-images.js`, `lot7/p2/2/outils/integrer-fonds.sh`. Lancement initial du second temps le 18/12 vers 1 h 10 : agent 1 scène de Lumière (Opus élevé), 2 visions (Opus élevé), 3 coquille et interface (Opus moyen), 4 compositeur et feux (Opus moyen) ; brief `lot7/BRIEF-P2.md` (copie dans `voyages/file-images/lot7/`). 25 images du lot 7 générées (25 générations). Pilotage en direct et éditeur de spectacle à rendre génériques.
- **Lot 7 livré** (560b0f4, 18/12 4 h 15) : Résonance autonome 9,8 Mo poussé et envoyé, feux d'artifice envoyés, planches envoyées. 40 images générées à 3 h 42 (lot 7 + Abysses).
- **Abysses livrée** (e1c71ab, 18/12 vers 7 h 55) : autonome 9,1 Mo poussé et envoyé avec les planches.
- **Arachnofolies livré** (18/12 16 h) : autonome 5,5 Mo poussé.
- **Aquarêve livré** (18/12 13 h 30) : autonome 2,27 Mo poussé ; briques `aquarelle/` et `inclinaison/`.
- 18/12 16 h : Aquarêve et Arachnofolies livrés ; aucun agent en cours. Attendre les retours du commanditaire (exploration en profondeur des deux modules) et le prochain module.
- **Refuge vivant livré** (18/12 23 h 25) : autonome 8,2 Mo poussé (553b024) ; aucun agent en cours.
- 18/12 23 h 45 : Refuge vivant livré, premiers essais du commanditaire très positifs ; aucun agent en cours. Attendre ses retours et le prochain module.
- **La boutique** (18/12 23 h 50, mission importante) : écrin point and click de l'application + APK. Agents en cours : C conception (Opus élevé) = a4bb6e2b69b1e5d0a ; M moteur, sertissage, chaîne APK (Sonnet élevé) = afd7c2138bbddf75d. Briefs : scratchpad `boutique/` (MISSION, COMMUN, BRIEF-CONCEPTION, BRIEF-MOTEUR). Style choisi : B (peint) pour la boutique, D (diorama) pour certaines entrées de modules. C terminé (19/12 0 h 20) : BIBLE.md, FILE-boutique.md (177 images), SCENES.json dans `boutique/conception/` (source : `conception/outils/fabriquer.py`). Agent G images (Sonnet élevé) = a5ae05c9b2611f502, lancé à 0 h 25. M terminé (0 h 35), commité f4de1d7 : moteur `voyages/boutique/` (lit SCENES.json, mode `?calage=1`), portes nimbus#egide / resonance#lumiere / #sillage, `voyages/outils/app/assembler-app.mjs` (127 → 54 Mo sans doublons), `construire-apk.mjs` (app.voyages.boutique, minSdk 26, APK 37 Mo d'essai). Reste à M : carnet et clé étoile, porte à 7 serrures, flèches, pluie, crochets par module, calage sur vraies images. Générations Codex le 19/12 : 14 essais + 180 de G (177 embarquées, commit 2530edc, 59 Mo WebP). APK v1 livré à 4 h (0f5d36a ; `voyages/app/dist/voyages.apk`, 96 Mo ; signer : `VOYAGES_KEYSTORE=/root/.voyages-cle/voyages-essai.p12 VOYAGES_KEYSTORE_PASS_FILE=/root/.voyages-cle/mdp node voyages/outils/app/construire-apk.mjs` après `assembler-app.mjs`). APK v2 livré à 4 h 05 (vague 3 de K faite). Aucun agent en cours : attendre les essais du commanditaire. Vague 2 lancée à 3 h 25 : M (finitions moteur, images, carnet, clé, 7 serrures, icône, mémoire, APK) et K (calage et vie dans SCENES.json) = a9ce3d432b852deee ; brief `boutique/BRIEF-V2.md`. Suite prévue : je valide la bible et la file, puis agent G images (Sonnet, génération de toute la file en une fois + post-traitement), agent A animation des décors (Sonnet), M branche les scènes et assemble ; je signe l'APK avec la clé d'essai (hors dépôt, /root/.voyages-cle/). Budget Claude : rester sous les 22 % hebdomadaires restants.
- **Connexion Codex** ouverte jusqu'au 20/12 vers 18 h 55, puis `codex logout`.

## 2. Modules — état
| Module | Dossier | État | Reste |
|---|---|---|---|
| Lampe à lave | `briques/lave` | jugée « magnifique » sur tablette ; cœur SPH en WebAssembly SIMD (×2) ; Wake Lock, gestes, photo | sentir le geste rapide (un peu plus doux) ; proposer le portage WASM à l'auteur de lava plus tard |
| Feu | `briques/feu` | Foyer, Front, Boule ; textures générées (pierre, briques, sole, écorce, lisière) | non essayé sur tablette ; son non écouté |
| Sable | `briques/sable` | Dunes (lumière à l'heure, relief de l'erg généré), Archipel suspendu (mer de nuages, bronze, Lune réelle, planètes) | non essayé sur tablette |
| Feux d'artifice | `briques/artifice` | magasin 127 pièces, bac à sable et compositeur génériques, décors étang et baie, sable de plage, Lune et planètes réelles | non essayé sur tablette ; son non écouté ; quelques halos légers au final |
| Nimbus (lot 5) | `briques/nimbus` | 38 entrées, interface unique, lumière commune, tonnerre à distance, images générées, trame corrigée, planètes, éclipses | essai tablette annoncé par le commanditaire (fusion des 10 orages confirmée) |
| Résonance (lot 7) | `briques/resonance` | un seul module son et lumière (Écouter, Éclairer, Jouer), 7 lieux, 37 visions + Observatoire, régie et compositeur génériques branchés, Fusion sur l'écran de scène | non essayé sur tablette ; son non écouté ; Orbites fige ~3 s à l'ouverture ; MilkDrop et régie plein écran lents en grand format (rendu logiciel) |
| Régie, Son (génériques) | `briques/regie`, `briques/son` | pads, A/B, Prise, clavier, MIDI ; analyse musicale, 12 musiques, sortie commune | MIDI réel non essayé ; son non écouté |
| Abysses | `briques/abysses` | Traversée 27 escales (descente, noir habité, saumure, baleine, éponges, fosse), Exploration 10 sites, atlas 47 fiches, lumière WebGL 2, régie des songes, Mon voyage | non essayé sur tablette ; son non écouté ; nouvelles fiches de poissons pauvres (silhouettes grises) ; bractées du siphonophore un peu blanches en 1280 |
| Arachnofolies | `briques/arachnofolies` | 13 scènes, toile réaliste et rosée, nappes et terriers, atlas de 38 fiches relues, harpe, écoute, songe d'Iris, voyage par la régie | non essayé sur tablette ; son non écouté ; voyage de 17 min joué sur 6 tableaux ; feuilles dessinées de Deinopis simples |
| Aquarêve | `briques/aquareve` | 27 pages peintes en direct, Prisme (lumière, régie, musique), motifs, Mon tableau, peintre qui parle, rivière | non essayé sur tablette ; son non écouté ; capteur et MIDI non essayés |
| Refuge vivant | `briques/refuge` | deux villages 3D en coupe (grès, terriers) + Refuge ; fourrure 3 niveaux ; fusion N → 1 + N − 1 petits ; société, rites, découvertes ; langue écoutée seulement ; interface enfant | non essayé sur tablette ; son non écouté ; festin (rebonds, roulade) jamais vu en image ; écran noir une fois en 1280 (non reproduit) ; création d'un village ~5 s en rendu logiciel |
| Microcosmes | `briques/microcosmes` + `briques/echantillon` | 6 postes (loupe, droit, inversé, MEB, MET, Au-delà), optique physique unique, pièces manipulables, vivants à vraie vitesse + ralenti, fluo réelle, 47 scènes, 90 notices | non essayé sur tablette ; son non écouté ; cultures fixes (futur module cultures) ; pas de voyage automatique ni de carnet |
| Astéria II (lot 6) | `briques/asteria` | livré : 29 destinations, interface unique, cadres et instruments générés, cartes de Nyx, nébuleuses préservées, 14,6 Mo | non essayé sur tablette ; son non écouté ; tirage commun adopté par aucune scène |

## 3. Attendu du commanditaire
- Essais sur tablette (tous les modules ; Nimbus en priorité) et retours.
- Choix sur `prefers-reduced-motion` (posé il y a longtemps ; Astéria et Nimbus le suivent déjà).
- Rangement de ses dépôts publics, après quoi : transmettre le portage WebAssembly à l'auteur de `@cesarvenzac/lava` (sous MIT, à décider).
- Ancienne clé de signature de l'APK présente sur la vieille branche publique `ccr-ba505dc0-e427km` (déclarée compromise et remplacée) : à traiter par lui ou Kurt, pas par l'atelier.
- Prochains modules (il en a « plein »).

## 4. Idées et pistes pour plus tard
- **Astéria, reportées** : apports A4 (transition « en hublot ») pour un futur menu commun de Voyages ; B5 (ciel de Nimbus pour l'éclipse vue du sol) ; C12 (son des pulsars, transit d'une planète, fusion de deux trous noirs) ; élagage d'Astronomy Engine (−116 Ko possibles par brique).
- **Nimbus, reportées** : B8 compositeur d'orage, B9 bac à sable de la foudre, C10 relier les orages d'Égide au ciel, A4–A8 ; autres expériences C11 (rayon vert, gloire, bobine Tesla, orage volcanique lié à la lave).
- **Éclipses de Nimbus** : sobres ; zoomer davantage si le commanditaire le souhaite.
- **Collision d'Astéria** : rose de la fusion peut-être à éteindre plus vite en fin de frise.
- **Sources ouvertes (inventaire)** : advection MacCormack dans le feu, chemin WebGPU pour les briques lourdes, son en AudioWorklet, halo double Kawase à comparer — seulement si les mesures sur tablette le justifient ; chaîne APK vieillissante (affaire de Fascinations).
- **Feu** : images de bois, de pierre et de bûches des archives du lot 2, désormais utilisables (en partie remplacées par des textures générées).
- **Intégration future** : réunir les modules dans une application Voyages commune (menu, transitions, briques partagées : bac à sable, compositeur, lumière commune, éphémérides).

## 5. Fichiers de référence
- `voyages/CREDITS.md`, `BRIQUES.md`, `SOURCES-OUVERTES.md`, `IMAGES-GENEREES.md`, `file-images/`.
- Document de présentation (visions, modules, briques) : artefact « Voyages et Fascinations : visions, modules et briques » (claude.ai).
- Outils d'assemblage : `voyages/outils/assembler.js <dossier>` pour artifice, feu, sable (vérifié : redonne artifice et sable octet pour octet ; pour le feu, seuls les commentaires de nom de fichier diffèrent) ; nimbus et asteria : `construire.mjs` ; lave : `construire-wasm.sh`.
