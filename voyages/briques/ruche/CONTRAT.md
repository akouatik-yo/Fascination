# Ruche — contrat entre le récit (`ru-recit.js`) et le moteur

Référence commune. L'agent R (récit) écrit `ru-recit.js` ; l'agent M (moteur) code contre ce contrat et ne modifie jamais `ru-recit.js` ni ce fichier. Tout écart est consigné en bas (« Journal des écarts »), daté.

## 1. Principes
- `ru-recit.js` est un script classique qui pose `window.RU_RECIT = { … }`. **Données seulement, aucune fonction.**
- Les coûts et valeurs numériques du récit sont **indicatifs**. Le moteur les cale sans toucher au récit : table `RU_EQUILIBRE` dans ses propres fichiers (`{ ameliorations: { id: { cout: ×k } }, fleurs: … , global: … }`).
- Tous les identifiants sont en `kebab-case` ASCII. Un identifiant cité (dans `debloquer`, `achat`, `choix`, `evenement`, `fin`, `recolore`, `marges`, `jalon`) existe forcément dans le fichier (vérifié par le contrôle de R).

## 2. Les textes
```
TEXTE := 'chaîne'
       | ['variante', 'variante', …]          // tirage, jamais la même deux fois de suite
       | { t: TEXTE, voix?, si?: COND, jeu?: 1 }
voix  := 'recit' (défaut) | 'marge' (le Vieux, italique) | 'carnet' (carnet de l'apiculteur)
       | 'nouvelles' (autres ruches) | 'dehors' (faux-bourdons expulsés) | 'nous' (faux-bourdons démasqués, acte 3)
jeu: 1 marque un jeu de mots abeille/miel (quota : 2 par acte, contrôlé par R).
```
Gabarits remplacés par le moteur : `{jour}` `{n}` (nombre lié à l'événement) `{pct}` (part de survie due aux faux-bourdons) `{duree}` (absence, en mots) `{clics}` `{j}` (jour d'un fait passé, voir § 6) `{champs}` `{heures}` (heures de froid) `{fb}` (faux-bourdons vivants).
Chaque message fait **une ou deux phrases**. Le moteur n'ajoute pas de ponctuation. Espaces insécables : le moteur remplace l'espace ordinaire devant `; : ! ? »` et après `«` par une espace fine insécable.

## 3. Conditions (COND)
```
{ jour: [op, n] } { acte: n } { saison: ['printemps'|'ete'|'automne'|'hiver', …] }
{ nectar|miel|cire|pop|fb|froid|clics|champs|etape|distance|chants|reine: [op, n] }   // op : '>=' '<=' '>' '<' '=='
   pop = ouvrières ; fb = faux-bourdons ; reine = santé 0..1 ; froid = heures de froid ; etape = étape de l'acte 3 (0..5)
{ drapeau: [nom, valeur] }      { achat: 'id' }   { achats: ['id', n] }   { vu: 'id' }  (jalon, événement ou choix déjà passé)
{ finVue: 'id' }  { finsVues: [op, n] }   { partie: [op, n] }  (numéro de partie, 1 = première)
{ hasard: p }  { tout: [COND] }  { un: [COND] }  { non: COND }
```

## 4. Effets (EFFET)
```
{ ajouter: { nectar|miel|cire|pop|fb|froid: n } }    // n négatif possible ; |n| < 1 = fraction du stock (miel: -0.1 = −10 %)
{ fixer: { froid: n } }                                // impose une valeur d'état (froid au jalon 1, remise à 0 à l'hiver tiède)
{ sequence: 'nom' }                                    // affiche l'élément suivant de sequences[nom] (s'il existe et que son `si` est vrai ; sinon rien)
{ revelations: true }                                  // joue, dans l'ordre, les revelations[] dont `quand` est vrai (ou absent)
{ fin: 'auto' }                                        // prend la première fin de fins[] dont `quand` est vrai (la secrète est en tête)
{ mod: { cle, mul?, add?, fixe? } }                    // modificateur permanent (voir § 5)
{ mod: { cle, mul, jours: n } }                        // modificateur temporaire (n jours de ruche)
{ drapeau: { nom: valeur } }   { debloquer: ['id-amelioration'|'id-fleur'] }
{ acte: n }  { saison: 'hiver' }  { scene: SCENE }  { peindre: PEINTURE }  { son: SON }
{ danse: { genre: DANSE, champ?: 'id-champ' } }      { evenement: 'id' }  { choix: 'id' }
{ clic: CLIC }  { curseur: 'garde' }  { catalogue: true }
{ essaimage: { abeilles: 0.5, stock: 0.4, bonus: { cle: mul } } }
{ tuer: { pop|fb: fraction } }  { reine: delta }  { reineMeurt: true }  { nouvelleReine: true }
{ etape: 1 }  (avance d'une étape à l'acte 3)    { fin: 'id' }   { jalon: 'id' }  (déclenche un jalon)
{ vieux: 'dedans'|'dehors'|'mort' }   { compteur: { nom: delta } }  (compteurs libres, lisibles par COND : { compteur: [nom, op, n] })
SCENE    := 'prairie' 'automne' 'hiver-tiede' 'traversee-1'…'traversee-5' 'siege' 'chambre-froide' 'serre' 'cratere' 'epilogue'
PEINTURE := 'printemps' 'ete' 'automne' 'delave' 'faux-printemps' 'gel' 'pluie' 'canicule' 'neige' 'ruines' 'champ' 'printemps-final'
SON      := 'chant-reine' 'stop' 'frelon' 'pluie' 'silence' 'essaim' 'pliage' 'vent'
DANSE    := 'fretillante' 'ronde' 'tremblante' 'stop' 'debat'
CLIC     := 'butiner' 'sortie' 'frisson' 'voler' 'ventiler' 'attente'
```

## 5. Clés de modificateurs (`mod.cle`)
`mClic` `mBut` `pertesHumain` (pertes lors des visites de l'humain) `mTrans` `mCire` `mMielMax` `mielMax` `places` `ponteMax` `mPonte` `vieEte` `vieHiver` `morts` `defense` `frelons` `pertesHiver` `consoHiver` `coutFB` `froidClic` `froidPerte` `coutEtape` `pertesVol` `orientation` `maladies` `meteo` `chants` `sortie` `reineSante` `reinePlancher` `dansesSecretes` (fréquence des danses d'éclaireuses qui mènent aux champs secrets) `prod` (production globale).
`mul` multiplie, `add` ajoute, `fixe` impose. Pour une amélioration répétable, l'effet s'applique à chaque achat.

## 6. Structure de `RU_RECIT`
```js
window.RU_RECIT = {
  version: 1,
  ecrans: { ouverture: { titre, accroche, bouton }, fin: { accroche, bouton }, printemps: { accroche, bouton } },
  interface: { compteurs: { nectar, miel, cire, distance, froid }, etat: {…}, onglets: {…}, boutons: {…}, clic: { butiner, sortie, … } },
  pools: { cle: [TEXTE] },                // tirages ; une entrée peut porter { t, actes: [1,2], si }
  sequences: { cle: [TEXTE] },            // lues dans l'ordre (le moteur avance d'un cran à chaque occasion)
  jalons: [ { id, acte, pct, titre, quand?: COND, textes: [TEXTE], effets: [EFFET], gm: GM } ],   // sans `quand` : jamais automatique (déclenché par { jalon } ou RU.sauter)
  choix: [ { id, pct?, majeur?, quand?: COND, texte: TEXTE, mode?: 'cartes'|'attente', attente?: s,
             options: [ { id, libelle, sousTitre, declencheur?: 'clic'|'attente', effets: [EFFET], suite: [TEXTE] } ] } ],
             // mode 'attente' (99 %) : pas de cartes ; un clic sur la fleur choisit l'option 'clic', `attente` secondes sans clic choisissent l'option 'attente'
  evenements: [ { id, actes, poids, quand?: COND, intervalle?: [min, max], unique?: bool, textes: [TEXTE], pool?: 'cle', effets?: [EFFET], choix?: 'id-choix' } ],
             // poids 0 : jamais tiré au hasard, seulement par { evenement: id }. `pool` : le texte est tiré de pools[cle] au lieu de `textes`.
             // Un événement affiche UN texte de `textes` (tirage sans répétition) ; avec `enchainer: true`, il les affiche tous, dans l'ordre (comme les jalons).
  ameliorations: [ { id, nom, groupe, cout: { miel?, cire? }, raison?, max?, quand?: COND, effets: [EFFET], desc: TEXTE, cache?: bool } ],
  fleurs: [ { id, nom, fenetre: [debut, fin], nectar, pollen, cout, froid?, gel?, catalogue?: false, secret?: true, effet?: EFFET, desc: TEXTE, sprite } ],
             // froid : heures de froid requises pour fleurir (sinon la fleur ne vient pas) ; gel : multiplicateur du risque de gel ;
             // catalogue: false = absente du catalogue (débloquée par un héritage ou un champ secret) ; effet : actif pendant la floraison
  marges: { 'id-jalon-evenement-ou-etape': TEXTE },     // affichées juste après le texte de l'élément du même id, si le Vieux est arrivé (vu a1-fauxbourdons)
  margesZone: { id: TEXTE },                           // remplacent marges[id] quand le drapeau `zone` vaut 'oui' (héritage de la fin secrète)
  revelations: [ { id, quand?: COND, textes: [TEXTE], recolore: 'id' } ],
  fins: [ { id, nom, quand: COND, scenes: [TEXTE], epilogue: [TEXTE], variantes: { cle: TEXTE }, heritage: { id, nom, desc, effets },
            accueil: { gardes: TEXTE, expulses: TEXTE }, carnet: { silhouette: TEXTE } } ],
  etapes: { traversee: [ { id, nom, cout, scene, peindre, textes: [TEXTE], choix?: 'id' } ], siege: [ { id, nom, froid, textes, choix? } ] },
  cache: { bug: { 7: TEXTE, 30: TEXTE, 100: TEXTE }, carnetTouches: 20, carnet: [TEXTE], reclamations: { n: TEXTE },
           champs: [ { id, angle, distance, fleur, texte: TEXTE } ] }
};
```
- **GM** (instantané d'un jalon pour le god mode et la reprise) : `{ jour, acte, saison, pop, fb, reine, nectar, miel, cire, froid, etape, achats: { id: n }, drapeaux: { … }, vus: ['id'] }`.
- **Jours** : jour 1 = 1er mars ; année de 360 jours (printemps 1–90, été 91–180, automne 181–270, hiver 271–360) ; le compteur continue au-delà de 360 (l'hiver qui dure). `fenetre` des fleurs : jours de l'année, négatifs = février.
- **`{j}` dans les variantes** : le moteur garde le jour de chaque choix (`jours.planSocial`, etc.) et remplace `{j}` par le jour du choix lié au texte.

## 6 bis. Pools et séquences : qui les lit, quand
- `naissance` (premières naissances, puis rarement), `mort` (pic de décès ; filtrer par `actes`), `burnout` (fatigue > 1, une fois par minute au plus), `frelonRepousse` / `frelonDegats` (via événements), `nouvelles` (via événement), `ambiance1` / `ambiance2` / `ambiance3t` (Traversée) / `ambiance3s` (Siège) : remplissage du journal quand rien ne s'est passé depuis ~25 s, `sortieOk` / `sortieRate` (résultat d'un clic « sortie », une ligne par 15 s au plus), `frisson` (via événement `froid-vrai`), `horsLigne` (retour d'absence > 2 min), `reprise` (après effondrement ; `{jour}` = jour du jalon de reprise), `printemps` (début d'une partie > 1, avant l'accueil de la fin précédente).
- **Pas de répétition visible** : chaque pool se tire sans remise (mémoire persistée avec la partie) ; un pool d'ambiance épuisé se tait, il ne recommence pas (le silence vaut mieux qu'une redite). Rythme conseillé : une ligne d'ambiance au plus toutes les 45 s sans autre message ; `sortieOk`/`sortieRate` une fois par minute au plus (le reste du retour est visuel) ; `mort` une fois toutes les 2 min au plus. Les pools de morts, de naissances et de frelons peuvent recommencer après épuisement (tirage sans répétition immédiate).
- `sequences` : `carnet`, `silences`, `dehors`, `village`, avancées par les événements du même nom (effet `sequence`). Chaque élément peut porter `si` : l'élément attend que sa condition soit vraie.
- Ordre de la fin : choix `derniere-fleur` → suite → jalon `a3-revelations` (révélations, puis `fin: 'auto'`) → `scenes` de la fin → `epilogue` + une ligne de `variantes` par drapeau présent (`danse`, `fauxBourdons`, `voie`) → écran de fin → nouvelle partie : `pools.printemps`, puis `fins[derniereFin].accueil[gardes|expulses]` selon le drapeau `fauxBourdons` de la partie précédente.
- Héritages : les `effets` de chaque héritage gagné s'appliquent au jour 1 de chaque partie suivante (dont `{ drapeau: { zone: 'oui' } }`).

## 7. Drapeaux posés par le récit
`danse` : `suivie` | `ignoree` (choix de 1 %) · `fauxBourdons` : `gardes` | `expulses` (25 %) · `voie` : `partir` | `rester` (50 %) · `fleur` : `cueillie` | `epargnee` (99 %) · `reineNuee` : `reine` | `nuee` · `pilleuses` : `accueillies` | `refoulees` · `sirop` : `accepte` | `refuse` · `vieux` : `dedans` | `dehors` | `mort` · `zone` : `oui` (posé par l'héritage de la fin secrète).
Le moteur garde en persistance (printemps suivant) : `finsVues`, `derniereFin`, les drapeaux `danse` et `fauxBourdons` de la dernière partie, `champs` trouvés, héritages, `partie`.

## 8. API publique du moteur (`window.RU`)
`RU.etat` (lecture seule) · `RU.on(evt, fn)` : `jalon` `choix` `achat` `mort` `saison` `acte` `danse` `fin` `message` · `RU.dire(TEXTE, voix)` · `RU.evaluer(COND)` · `RU.appliquer(EFFET | [EFFET])` · `RU.sauter(idJalon)` · `RU.sauver()` · `RU.exporter()` · `RU.importer(txt)` · `RU.nouvellePartie()`.
Le god mode (`ru-dieu.js`) n'utilise que cette API.

## Journal des écarts
- 20/12 (R), v1.1 : ajouts `fixer`, `sequence`, `revelations`, `fin: 'auto'`, `ajouter.froid`, champs `pool` et `enchainer` des événements, `declencheur` des options, jalons sans `quand`, `margesZone`, champs `gel` `catalogue` `secret` des fleurs, clé `pertesHumain`, § 6 bis. Clés de `marges` : identifiants de jalons, d'événements ou d'étapes.
- 20/12 (R) : version initiale. Par rapport à CONCEPTION § 12 : `sequences`, `interface`, `ecrans.printemps`, `compteur`, `vieux`, `reineMeurt`, `nouvelleReine`, `jalon`, clé `dansesSecretes`, `mode: 'attente'` pour le choix de 99 %. La porte (choix de 1 %) est remplacée par le choix `danse` (CHOIX 5).
