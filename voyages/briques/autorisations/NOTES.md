# Autorisations (brique `autorisations`, global `AUTORISATIONS`)

Règle : chaque autorisation est demandée au moment où elle sert pour la première fois, seule, après une carte qui dit
pourquoi (« Autoriser le micro » ou « Jouer sans »), puis seulement la fenêtre de l'appareil.

| Fichier | Rôle |
|---|---|
| `autorisations.js`, `.css` | la carte, la demande, le témoin « ouvert, toucher pour couper », la coupure en arrière-plan |

## API
```js
AUTORISATIONS.demander({ quoi: 'micro'|'camera', module, titre, raison, sans, encore }) → 'accordee'|'refusee'|'sans'|'absente'
AUTORISATIONS.ouvrir({ …, contraintes, face, surCoupure(raison) }) → { etat, flux }   // le flux est suivi (témoin, coupure)
AUTORISATIONS.etat(quoi)  .suivre(flux, quoi, surCoupure)  .couper(quoi?)  .fermer()  .ouverte  .bouton(parent, options, f)
```
- Déjà accordée : aucune carte. Ce que l'appareil accorde sans question (inclinaison, vibration) : `'accordee'`, sans carte.
- « Jouer sans » ou refus : on n'insiste plus (mémoire `voyages.autorisations.*`) ; seul un appel avec `encore: true`
  (un toucher explicite sur un bouton) remontre la carte.
- Refus définitif (Android ne montre plus sa fenêtre) : la carte propose « Ouvrir les réglages de l'appareil », « Réessayer »
  ou « Jouer sans ». Il faut pour cela le pont natif `VoyagesAutorisations` (`etat(quoi)`, `reglages()`), ajouté dans
  `outils/app/android/…/MainActivity.java`.
- Préfère `ouvrir` à `demander` : un seul `getUserMedia`, et le témoin suit le flux. Arrêter soi-même les pistes suffit,
  le témoin s'efface seul.
- Une seule demande à la fois (file) : micro et caméra ne sont jamais demandés ensemble.
- Le retour d'Android ferme la carte chez les modules qui chargent `socle/retour.js` ; ailleurs, appeler `fermer()`.

## Côté application
- La chaîne du micro est confirmée sur l'appareil (souffle sur le Feu). La caméra passe par le même chemin :
  permission `CAMERA` au manifeste, `MainActivity.java`, et `camera *` dans l'attribut `allow` de l'iframe des modules
  (`boutique/bt-modules.js`, sans quoi la caméra est refusée sans question). APK non reconstruit : caméra, pont et
  réglages restent à essayer sur la tablette.

## À brancher (pas encore fait), un module à la fois
Dans chaque page : `<link rel="stylesheet" href="../autorisations/autorisations.css">` et
`<script src="../autorisations/autorisations.js"></script>` (après `socle/retour.js`, avant le code du module), puis
vérifier que le `construire.mjs` du module les embarque. Le témoin se place en haut au centre : si un titre ou un bouton
s'y trouve, déplacer `.au-temoins` dans la feuille du module.

Partout où un `getUserMedia` est remplacé : `const r = await AUTORISATIONS.ouvrir({…}); if (!r.flux) → repli existant ;`
puis `r.flux` prend la place du flux. `encore: true` quand l'appel vient d'un toucher sur le bouton du micro (c'est le
cas partout ci-dessous).

| Module | Endroit à modifier | `surCoupure` | Titre · raison · sans |
|---|---|---|---|
| Feu | `feu/feu-son.js`, `Souffle.prototype.demarrer` (ligne ~113 `getUserMedia`) ; le bouton « Souffler au micro » est dans `feu/feu-page.js` (~l. 62-67) | `this.arreter()` puis, côté page, `micActif = false; montrerCtx()` (comme `quandMicro(false, …)` de `feu-moteur.js`) | **Ton souffle sur les braises** · « Pour que la flamme se couche quand tu souffles, il faut que j'entende ton souffle. » · « Sans micro : le geste « Souffler » au doigt fait la même chose. » |
| Sable | `sable/sable-son.js`, `Souffle.prototype.demarrer` (~l. 182) ; bouton dans `sable/sable-page.js` (~l. 73-79) | `arreterMicro(); montrerCtx()` | **Ton souffle sur le sable** · « Pour qu'une rafale soulève le sable quand tu souffles, il faut que je l'entende. » · « Sans micro : glisse avec l'outil « Souffler ». » |
| Aquarêve | `aquareve/aq-prisme.js`, `psyMusiqueSource`, branche `src === 'micro'` (~l. 422-425) | `psyMusiqueArreter()` | **La pièce en lumière** · « Pour que la lumière suive ce qui sonne autour de toi, il faut que je l'écoute. » · « Sans micro : la musique de l'appareil ou un fichier. » |
| Résonance | `resonance/resonance-moteur.js`, `startMic` (~l. 465-470) ; appelé par `resonance-espaces.js` (~l. 185, « la salle »). Sans flux : lever une erreur, le message de repli existe déjà | `this.stopMic()` et repasser l'état à « en pause » | **La salle devient la source** · « Pour que le spectacle réagisse à ce qui se joue dans la pièce, il faut que je l'entende. » · « Sans micro : un morceau, le clavier ou la démonstration. » |
| Sillage | `resonance/sillage-moteur.js`, `startMic` (~l. 615-622) ; appelé par `sillage-application.js` (~l. 316, bouton « Écouter au micro » et touche M) ; puis refaire `briques/sillage/index.html` avec `resonance/construire.mjs` | `this.stopMic()` et l'état « en pause » | **Le monde comme source** · « Pour peindre ce que tu chantes ou ce qui joue près de toi, il faut que je l'entende. » · « Sans micro : un fichier ou la démonstration. » |
| Brique `capteurs` | `capteurs/capteurs.js`, `micro(o).demarrer` (~l. 30) : si `window.AUTORISATIONS`, passer par `ouvrir(Object.assign({ quoi: 'micro', contraintes, surCoupure: arreter }, o.autorisation))` ; `arreter()` inchangé. Ajouter les deux balises à `capteurs-banc.html` | `arreter()` | Sans `o.autorisation` : **Le micro** · « Pour que ce jeu réponde à ta voix ou à ton souffle, il faut qu'il les entende. » · « Sans micro, tout se fait au doigt. » |
| La Note | `cymatique/cy-ecoute.js`, `ecouterMicro` (~l. 121) : ajouter `autorisation: { … }` à `CAPTEURS.micro({…})` ; balises dans `cymatique/index.html` | `CY` : repasser par `arreter()` de l'écoute | **Ta voix dans l'eau** · « Pour que ta note dessine sa figure dans la cuve, il faut que je l'entende. » · « Sans micro : la molette, ou une musique de l'appareil. » |

L'Orchestre impossible est déjà branché (`briques/lutherie/lu-capteurs.js`, textes par instrument dans `lu-coquille.js`).

`aquareve/aq-sources.js` contient une copie assemblée d’Aquarêve : le refaire avec `aquareve/construire.mjs` après le
branchement. La Grimace (`lutherie/lu-visage.js`) appelle `ouvrir` elle-même (640 × 480).
