# Travailleur — la simulation lente dans un worker, mélangée à l'affichage, et le doigt filtré

Brique extraite le 20/12 (vague 3 du plan croisé) des copies de `lave/lave-moteur.js` et `sable/sable-moteur.js`. Un seul fichier, sans dépendance : `travailleur.js` (global `TRAVAILLEUR`). Démonstration : `travailleur-demo.html` (réaction-diffusion à environ 11 états par seconde, mélangée à 60 images par seconde ; le doigt brut en rouge, filtré en vert ; `?sans=worker` force le repli dans la page ; `?sec` coupe le mélange).

```js
const f = TRAVAILLEUR.unEuro(2.4, 0.42, 1);  f.filtre(x, tSecondes);  f.f(x, tMillisecondes);  f.reset();
const src = TRAVAILLEUR.source({ fabriques: [LAVE_NOYAU], amorce: 'const N = LAVE_NOYAU(); const B = N.loopOf((s) => postMessage(s, [...])); onmessage = (e) => B.handle(e.data);' });
const run = TRAVAILLEUR.coureur(recevoir, { source: src, repli: (rec) => LAVE_NOYAU().loopOf(rec, 6) });   // run.demarrer(m) · run.envoyer(m, transferts) · run.regler(m) · run.dansLaPage · run.detruire()
const mel = TRAVAILLEUR.melange({ ecart: 1 / 20, min: 0.02, max: 0.5, lissage: 1 });   // lave : lissage 1 ; sable : min 1/120, max 0.25, lissage 0.3, ecart 1/30
const slot = mel.recevoir(performance.now());  /* écrire le nouvel état dans l'emplacement `slot` */   mel.poids(now) → blend (part de l'emplacement 1) ; mel.ecart ; mel.vers(now)
const flux = TRAVAILLEUR.flux(run, { tampons: ['h', 'a', 'b'], accepte: (img) => img.gen === gen });  flux.recevoir(img) ; const img = flux.prendre() ; flux.rendre(img) ; flux.liberer()
```
Garanties : `unEuro` est identique bit à bit à celui de lave et de sable (essai sur 5 000 points aléatoires) ; le repli dans la page rejoue le dernier `demarrer` ; si le worker se tait avant son premier message (fichier ouvert hors serveur, erreur de script), la simulation passe dans la page sans erreur visible. Mesuré : démonstration en 390×844, 0 erreur, 0 requête réseau, 60 états reçus et 58 tampons rendus au worker en 4 s (donc plus d'allocation par message) ; repli : 59 et 57.

## Plan d'adoption, fichier par fichier (rien n'est adopté dans cette vague)
Chaque remplacement doit garder la sortie identique ; vérifier par une capture avant/après à graine fixe.

**briques/lave/lave-moteur.js**
- l. 78-93 `unEuro` : supprimer, utiliser `TRAVAILLEUR.unEuro` (l. 319 `fx`, `fy` ; l. 547 l'export `window.LAVE.unEuro` reste, en renvoyant celui de la brique).
- l. 96-120 `coureur` : remplacer par `TRAVAILLEUR.coureur(recevoir, { source: TRAVAILLEUR.source({ fabriques: [window.LAVE_NOYAU], amorce: <ligne 107 inchangée> }), repli: (rec) => window.LAVE_NOYAU().loopOf(rec, 6) })`. L'appelant utilise `demarrer`, `regler`, `dansLaPage`, `detruire` : tous présents.
- l. 138, 159-172, 269 : `recent`, `arrive`, `ecart`, `champs` et `vers` deviennent `const mel = TRAVAILLEUR.melange()` ; `const slot = mel.recevoir(t)` à l'arrivée d'un champ ; `blend: mel.poids(now)` (l. 277) ; la condition de boucle l. 313 lit `mel.arrive` et `mel.ecart`.
- Tampon rendu (corrige les dents de scie de 8 à 38 Mo toutes les 10 s relevées par le rapport moteurs) : le noyau `lave-noyau.js` (`loopOf`, l. 1317) alloue aujourd'hui un champ neuf par message ; lui faire réutiliser les tableaux rendus (`{ type: 'rendre', wax, heat, colonne }`), côté page `flux.rendre` après `rendu.upload`. À faire en dernier, avec la mesure du tas sur 100 s.

**briques/sable/sable-moteur.js**
- l. 41-55 `unEuro` : supprimer (l. 700 `fx`, `fz`, l. 1120 export).
- l. 57-83 `coureur` : même remplacement ; `source: TRAVAILLEUR.source({ fabriques: [NOYAU, window.SABLE_SUSPENDU], amorce: 'const B = SABLE_NOYAU().boucle((m, tr) => postMessage(m, tr), 0); onmessage = (e) => B.handle(e.data);' })` (garder la ligne actuelle, notamment le cas où `SABLE_SUSPENDU` est absent) ; `repli: (rec) => NOYAU().boucle(rec, 8)`. `envoyer(m, transferts)` existe déjà.
- l. 503-530 et 1008 : `arrivee`, `ecart` (secondes, lissage 0,3) deviennent `TRAVAILLEUR.melange({ ecart: 1 / 30, min: 1 / 120, max: 0.25, lissage: 0.3 })` (les dates sont en millisecondes dans la brique : `performance.now()` au lieu de `performance.now() / 1000`) ; `attente`, `precedente`, `derniere` et `rendre` (l. 509-533) deviennent `TRAVAILLEUR.flux(run, { tampons: ['h','a','b','g','hp','ap','bp','poses','bassin','profil'], accepte: (img) => img.kind === 'image' && img.gen === gen })`. Attention : sable ne rend un tampon que si `img.g` existe ; passer `accepte` en conséquence et garder la copie CPU (`hCPU`) avant le rendu.

**briques/artifice** : aucune copie de `unEuro` ni de `coureur` n'existe dans les sources actuelles d'Artifice (ni dans `compositeur/`, `bac/`) : leur doigt n'est pas filtré et la simulation est dans la page. Les 54 Ko de lignes communes relevés entre artifice et sable viennent d'autres blocs (halo, AgX, éphémérides), pas de cette brique. Candidats si on les veut : filtrer le doigt du bac (`bac-a-sable.js`) et du compositeur avec `TRAVAILLEUR.unEuro`.

**Autres copies du doigt filtré** (même formule, autre signature) à remplacer ensuite, une par une, en adaptant l'appel :
| Fichier | Copie | Signature actuelle |
|---|---|---|
| `microcosmes/mc-pieces.js` l. 36 | `unEuro(minCut, beta)` (exportée dans `MCP`) | fonction `(v, tMs)` → `unEuro(...).f` |
| `nimbus/nimbus-ciel.js` l. 5676 | `unEuro(fc, beta, dc)` | `.f(v, tMs)` : identique à `.f` de la brique |
| `asteria/asteria-coeur.js` l. 30 | `unEuro(fc, beta, dc)` | `.f(v, tMs)` : identique |
| `fourmiliere/fo-outils.js` l. 181 (et copies `insectes/src`, `coupe-de-sol/src`) | classe `OneEuro` | `.filtre(v, dt)` (dt, pas la date) : adapter l'appelant |
| `arachnofolies/ar-outils.js` l. 53 (et `insectes/src/ar-outils.js`) | classe `OneEuroFilter` | à lire avant |
| `resonance/resonance-espaces.js` l. 8, `resonance/lumiere-interface.js` l. 579 | `UnEuro({...})` | `.filtrer(x, tSecondes)` |
| `pilotage/suivi.js` l. 31 | classe `OneEuro` | `.f(v, tSecondes)` : la brique `pilotage` pourrait réexporter celle-ci |
Les copies de la Fourmilière et d'Arachnofolies sont dans des fichiers que l'assembleur recopie dans `coupe-de-sol/src` et `insectes/src` : ne les toucher qu'avec une régénération de ces copies.

Ordre conseillé : 1. sable et lave (les deux sources) en une seule passe, avec avant/après ; 2. microcosmes, nimbus, asteria (changement d'une ligne) ; 3. fourmiliere, arachnofolies, resonance, pilotage (signatures à adapter) ; 4. tampon rendu de lave. Nouveaux usages prévus : murmurations, apprentissage de la marche, bulles (rapport moteurs, section 5).

**Limites** : pas de WASM ici (lave charge `LAVE_WASM` dans la source du worker : l'amorce de lave le garde) ; `melange` suppose deux emplacements de texture ; le pilotage du worker n'a pas de reprise après plantage en cours de route (comme avant).
