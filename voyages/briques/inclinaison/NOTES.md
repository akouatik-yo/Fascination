# L'inclinaison — notes (brique générique, apport A2 d'Aquarêve)

Pencher une surface : **au capteur d'orientation** de la tablette, ou **au doigt** sur un petit disque à bille (le repli quand le capteur manque, est refusé, ou sur ordinateur). Une seule valeur en sort, une pente `{ x, y }` dans le disque unité (x vers la droite de l'écran, y vers le haut), déjà tournée selon l'orientation de l'écran. Script classique, aucune dépendance, aucune requête réseau, marche en file:// (global `INCLINAISON`).

Tirée de la pente d'Aquarêve (`aq-atelier.js`, qui l'emploie désormais) ; pensée pour le sable (ruissellement, Archipel suspendu), la lave (pencher la lampe), Abysses (assiette du bathyscaphe).

| Fichier | Rôle |
|---|---|
| `inclinaison.js` | la brique (6 Ko) |
| `inclinaison-banc.html` | banc : un plateau où quatorze gouttes roulent selon la pente, le disque, Capteur, À plat, Gouttes ; `window.__inc` |

## API

```js
const inc = INCLINAISON.creer({
  disque,            // facultatif : l'élément du disque au doigt (glisser = pencher, double appui = à plat)
  bille,             // facultatif : l'élément déplacé dans le disque (sinon l'hôte dessine lui-même avec inc.valeur())
  amplitude: 28,     // degrés de capteur pour une pente pleine (1)
  zoneMorte: 0.04,   // sous cette pente, le capteur rend 0 (la main tremble)
  course: 0.38,      // rayon utile du disque, en fraction de sa largeur
  attente: 1000,     // ms sans aucune mesure → « absent »
  surChange(x, y, source),   // 'doigt' | 'capteur' | 'code'
  surCapteur(etat),          // 'attente' | 'actif' | 'absent' | 'refuse' | 'arrete' | 'recalibre'
  surDebutDoigt(),           // le doigt prend le disque : l'hôte interrompt ce qui penchait à sa place
});
inc.capteur(true | false) → Promise<bool>   // demande l'accès (iOS : permission, donc à appeler dans un geste), calibre sur la position du moment
inc.calibrer()      // la position actuelle devient le plat (capteur)
inc.aPlat()         // pente nulle ; recalibre si le capteur est actif
inc.regler(x, y)    // pente imposée par le code (un spectacle, une étude) ; source 'code'
inc.valeur() → { x, y, source, capteur, actif, doigt }
inc.majBille()  inc.detruire()
INCLINAISON.depuisOrientation(beta, gamma, angleEcran, ref, amplitude) → { x, y, gx, gy }   // calcul pur
```

**Calcul** (celui d'Aquarêve) : composantes de la gravité dans le plan de l'appareil, `gx = sin γ · cos β`, `gy = −sin β`, comparées à la référence prise au calibrage, divisées par `sin(amplitude)`, puis tournées selon `screen.orientation.angle` (0, 90, 180, 270 ; `window.orientation` en repli) ; zone morte, puis bornage au disque unité. Le capteur qui se tait plus d'une seconde après l'activation est déclaré absent (et coupé). Toucher le disque coupe le capteur (le doigt reprend la main).

**Ce que l'hôte garde** : le lissage (Aquarêve amortit la pente vers la cible en 1/6 s, 1/26 s quand le doigt tient la bille : `inc.valeur().doigt`), les messages, le bouton du capteur. La brique ne dessine que la bille si on la lui confie.

## Vérifié (Chromium sans tête, 390 × 844 et 1280 × 800)

- Doigt : glisser la bille vers le haut à droite → `{ 0,87 ; 0,50 }` source `doigt` (1280).
- Capteur simulé (évènements `deviceorientation`, permission simulée) : calibrage à β 10°, γ 0° → `{ 0 ; 0 }` ; γ 14° → `{ 0,51 ; 0 }` ; β −4° → `{ 0 ; 0,52 }` ; « À plat » recalibre → `{ 0 ; 0 }` ; journal `attente, actif, recalibre, arrete`.
- Sans aucune mesure : `attente`, puis `absent` après 1 s. Sans geste de l'utilisateur, Chromium refuse la permission (`refuse`) : c'est attendu, le bouton de l'hôte la demande dans un geste.
- Rotation de l'écran (γ 14°, angles 0, 90, 180, 270) : `(0,52 ; 0)`, `(0 ; 0,52)`, `(−0,52 ; 0)`, `(0 ; −0,52)`.
- Aquarêve : disque, À plat, Capteur, double appui, comme avant (voir ses notes) ; zéro erreur console, zéro requête réseau, pas de débordement.

**Pas vérifié** : un vrai capteur de tablette (iPad, Android), la permission iOS réelle.
