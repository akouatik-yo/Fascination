# Profils — notes du noyau

Le contrat (`CONTRAT.md`) fait foi ; ici, ce que le code fait réellement et ce qu'il faut savoir pour s'en servir.

## API précisée (boutique)
- `await PF.pret` puis `PF.liste()` (synchrone, profils non jetés, chaque fiche `{ id, nom, signe, avatar, cree, vuLe, courant, resume: { part, medailles, temps, decouvertes } }`), `PF.courant()`, `PF.corbeille()` (avec `jete` et `reste` en jours).
- `signe: false` : le « Visiteur » créé en silence ; `modifier` avec un nom le signe.
- `PF.unSeul()` : vrai sans IndexedDB (ni création, ni échange, ni fichier à accueillir).
- `creer`, `entrer` (la boutique se recharge si le profil change), `modifier`, `jeter(id, nomRecopie)` → `false` si le nom ne correspond pas, `reprendre`. Les refus lèvent une `Error` dont le message se montre tel quel.
- `bilan(id)` → `{ id, total, modules, medailles, journal }` ; les dates sont des millisecondes ; `journal.quoi` : `arrivee`, `module` (première visite), `medaille`, `record`, `complet`.
- `creations(id)` : ce que rend chaque liste, plus `module` et `profil`. `rouvrir(c)` : profil courant seulement (sinon `false`) ; émet `window` « pf-rouvrir » (l'interface se referme) puis ouvre le module, qui reçoit `S.demande = c.cle` (à rendre stable et propre au module) et, en complément facultatif, `S.complement = c.ouvrir`.
- `emporter(id)` → `{ ok, nom, taille, gros }` ; `peser(id)` → `{ taille, gros }` (avertir au-delà de 50 Mo, avant d'emporter) ; `fichier(id)` → `Blob` ; `accueillir(File | Blob | texte)` → `{ id, nom }`.
- `note(cle, id?)` / `noter(cle, valeur, id?)` : petites données gardées avec le profil et emportées (disposition du cabinet).
- `surChange(fn)` ; `PF.definitions` (rempli après `await PF.charger()`, fait par `bilan` et `creations`).

## Pour les listes (`modules/<id>.js`, `<id>` = dossier du module)
- Le fil n'évince rien : une entrée par découverte, médaille et record (la meilleure valeur selon `sens`) ; les compteurs sont à part.
- `S.espionner(objet, 'methode', apres)` : `apres(retour, arguments, objet)` après l'appel d'origine ; si le retour est une promesse, `apres(valeur, …)` quand elle est tenue.
- `S.touche(selecteur, fn)` : `fn(element, evenement)` au clic (capture). `S.stock(prefixe, fn)` : `fn(cle, valeur)` à chaque écriture de `localStorage`.
- `deja(S, lire)` et `creations(lire, coffre)` tournent dans la boutique. `lire(cle)` rend le JSON ou le texte, `null` sinon ; `lire('coffre:module/id')` rend la fiche du coffre (IndexedDB), et `deja` reçoit aussi `coffre` en troisième argument.
- `coffre` : `await coffre.liste('module')` → résumés `{ id, module, nom, vignette, cree, modifie, taille }`, `await coffre.lire('module', id)` → avec `donnees` ; `coffre.creer({ cle })` imite COFFRE (`liste`, `lire(id)`) ; `await coffre.base('voyages-musiques')` → `{ magasin: [[cle, valeur]] }`. Pour le profil visité, ce sont bien les siennes : ne pas utiliser `window.COFFRE` ni `localStorage` directement.

## Rangement
| Où | Quoi |
|---|---|
| `localStorage` | les clés du profil courant, noms d'origine ; `voyages.profils.courant`, `.fil`, `.compteurs` (par profil), `.demande`, `.echange` (témoin indicatif), `.secours` (sans IndexedDB seulement) |
| `voyages-profils` / `profils` | les fiches |
| `voyages-profils` / `cles` | la photo des clés de chaque profil (celle du courant date de son arrivée : la vérité est dans `localStorage`) |
| `voyages-profils` / `suivi` | découvertes, médailles, records, temps, visites, journal, notes |
| `voyages-profils` / `etat` | `courant`, `echange` (le témoin qui fait foi), `secours` |

### L'échange
1. Une seule transaction (durabilité stricte) : photo des clés du sortant + témoin `{de, vers}`. 2. `localStorage` : ôter les clés de profil, poser la marque, poser celles de l'entrant. 3. Une transaction : `courant = vers`, témoin effacé. Une coupure n'importe où : au lancement, le témoin fait reposer l'entrant (sinon le sortant) depuis les photos, puis la boutique se recharge. Des clés inconnues des deux photos sont d'abord mises de côté (`etat/secours`, cinq dernières). `localStorage` en retard sur le disque (marque différente de la base, sans témoin) : la photo du profil courant est reposée.

## Recensement : clés `localStorage`
Règle : **tout est au profil, sauf la liste de l'appareil** (`APPAREIL` dans `pf-noyau.js`). Une clé nouvelle ou oubliée suit donc son profil.

### Appareil
| Clés | Module |
|---|---|
| `voyages.profils.*` | profils |
| `voyages-journal:*` (`essais`, `serie`, `export`, `pastille`, `arret`, `questions`) | journal d'essai |
| `voyages.autorisations.*` | autorisations |
| `<module>:qualite:<appareil>`, `<module>:qualite2:<appareil>` | brique qualité (eau, îles, kaléidoscope, lucioles, ondes…) |
| `ro-finesse*` | rouages |
| `bulles-mesure`, `bulles-mesures`, `murmuration-mesures`, `lucioles-mesures`, `voyages-grenier-mesures3`, `phare-banc2` | bancs |
| `pc-etalon` | paillasse (étalonnage) |
| `voyages-attente`, `bt.calage` | essais, mise au point |
| `voyages.grenier.vg3.*` | grenier : vignettes des défis, refabriquées à la demande |

### Profil
| Clés | Module |
|---|---|
| `bt.son`, `bt.lieux`, `bt.dernier`, `bt.modules-ouverts`, `bt.carnet-vu`, `bt.eveilles`, `bt.drapeaux`, `bt.merveilles`, `bt.endormis` | boutique |
| `coffre:*` (repli sans IndexedDB), `ecrin:*`, `<module>:regie`, `voyages.vibrations`, `voyages.echantillons` | briques communes |
| `<cle>:auto`, `<cle>:liste`, `<cle>:<nom>`, `<cle>:p:<nom>` (`voyages-artifice-bac`, `voyages-bac`, compositeur) | bac à sable, compositeur |
| `voyages-abysses:route` | abysses |
| `aquareve:parole` | aquarêve |
| `arachnofolies:reglages` | arachnofolies |
| `voyages-artifice-2`, `voyages-artifice-regie` | artifice |
| `asteria.reglages` | astéria |
| `auberge:carnet` | auberge |
| `badaboum:*` | badaboum |
| `voyages-blob` | blob |
| `cherche.v1` | cherche et trouve |
| `voyages-cymatique:reglages` | cymatique |
| `voyages-eau:*` (hors qualité) | eau |
| `orage.sound`, `orage.reduceFlash` | égide |
| `voyages-feu`, `voyages-lave`, `voyages-sable` | feu, lave, sable |
| `fourmiliere:reglages`, `fourmiliere:colonie:*` | fourmilière |
| `voyages.fracas.*`, `fracas:progres` | fracas |
| `voyages.grenier.*` (hors vignettes), `jeu:reglage` | grenier |
| `herbier.*` | herbier |
| `voyages-kaleidoscope-bain`, `voyages-kaleidoscope-muet` | kaléidoscope |
| `voyages.lutherie.*` | lutherie |
| `lumiere-studio-v3-seule*` | lumière |
| `maladroits.v1` | maladroits |
| clés du `store` de mycélium | mycélium |
| `paillasse.etuve.boites` | paillasse |
| `voyages.patatras.*` | patatras |
| `phare.dessins` et mémoire du phare | phare |
| `refuge-vivant.v4`, `nouk-lumi.branches.v3` | refuge |
| `res.*`, `sill.fav`, `sillage.*`, `lumiere-studio-v4`, `lumiere-studio-v3` | résonance |
| `sillage-seul.*` | sillage |
| `ro-etabli-*`, `ro-reparer` et autres clés des rouages | rouages |
| `sirop:lumiere`, `sirop:volute`, `sirop:legendes` | sirop |

`sessionStorage` (laboratoire, paillasse) ne survit pas à la séance : hors sujet.

## Recensement : bases IndexedDB
| Base | Contenu | Classe |
|---|---|---|
| `voyages-coffre` | créations (brique coffre) | profil |
| `voyages-musiques` | musiques gardées par le compositeur | profil |
| `voyages.grenier.sons` | « ton indicatif » | profil |
| `resonance-v1` | bibliothèque sonore de Résonance (sa liste est dans `res.*`) | profil |
| `voyages-journal`, `voyages-essais` | journal et robot | appareil |
| `voyages-profils` | les profils | appareil |

Le premier profil (`p1`) garde les noms nus ; les autres suffixent `@<id>` (`pf-garde.js`, liste `BASES`). **Une nouvelle base de créations doit y être ajoutée**, sinon elle est commune à tous et absente du fichier à emporter.

## Essais
`node voyages/briques/profils/essais-profils.mjs` (ou `coupures`, `divers`, `fichier`, `suivi`, `meurtre`) : coupure à chaque étape de l'échange et de sa reprise, stockage plein, base refusée ou absente, disque au milieu ou en retard, suppression et retour, fichier abîmé ou futur, aller-retour identique, navigateur tué en plein échange.
Créations et `deja` essayés avec de vraies sauvegardes faites dans les modules : cristal, graveur, eau, îles, lois, kaléidoscope, fracas, rouages, badaboum, grenier, refuge, auberge, artifice. Les autres listes ne sont vérifiées que par lecture ou à vide.

## Limites connues
- `localStorage` n'arrive sur le disque qu'avec quelques secondes de retard : une application tuée net perd ces dernières écritures, avec ou sans profils.
- La purge après 30 jours suit l'horloge de l'appareil : une horloge avancée d'un mois purge à tort.
- Une série du robot interrompue (témoin `voyages-journal:essais`) empêche de changer de profil tant qu'elle n'est pas finie ou abandonnée.
- Dans l'application, le fichier passe au pont Java en base64 : au-delà de quelques centaines de Mo il peut manquer de mémoire (avertissement à 50 Mo).
