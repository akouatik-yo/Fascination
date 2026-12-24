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

## Branché (24/12)
Feu, Sable, Aquarêve, Résonance (salle et atelier Sillage), Sillage (`briques/sillage/index.html`, code minifié retouché à la
main : `resonance/construire.mjs` ne le refait PAS), La Note et la brique `capteurs`. Titre, raison et « sans » de chaque module
sont au point d'appel de `AUTORISATIONS.ouvrir` (La Note : `cy-ecoute.js`). Le témoin est déplacé dans la feuille d'Aquarêve,
La Note, Résonance et Sillage. Essai avec un micro fabriqué et avec refus ; pas encore sur appareil.

L'Orchestre impossible est déjà branché (`briques/lutherie/lu-capteurs.js`, textes par instrument dans `lu-coquille.js`).

La Grimace (`lutherie/lu-visage.js`) appelle `ouvrir` elle-même (640 × 480).
