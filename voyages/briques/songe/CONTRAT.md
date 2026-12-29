# Songe : le rendu néon commun (onirique, un peu psychédélique)

**Ce n'est pas un filtre.** Quand le néon s'allume, c'est le module qui se dessine autrement : fond noir, décors peints retirés, objets redessinés en lumière avec leurs vraies formes et leurs vraies couleurs. La brique n'ajoute que ce qui doit être pareil partout : halo, traînées, couleurs qui coulent dans le noir, quelques étoiles, onde de lumière sous le doigt.

## Brancher un module
1. `<script src="../songe/songe.js"></script>` AVANT tous les autres scripts (elle passe après le module à chaque image).
2. Dans `MENU.creer` : `vue: { neon: { natif: (oui) => …, regles: { … }, visible } }`. Le bouton Néon apparaît seul, la photo prend l'image finie.
   Un module qui fait déjà tout lui-même garde `neon: { lire, ecrire }`.
3. `natif(true)` bascule les matières du module sur leur version de nuit (un uniforme `uNeon` dans ses nuanceurs), `natif(false)` les rend exactement comme avant.

## La version de nuit, dans le module
- **Corps** : presque noirs, juste un liseré (Fresnel) et un souffle de leur couleur.
- **Arêtes, traits, contours géométriques** : des tubes, dans la couleur vive de l'objet (`tube()`), un peu plus épais que de jour. Les gris et les blancs deviennent cyan ou violets.
- **Fonds, ciels, photos** : noir, ou nébuleuse et étoiles très sombres. Jamais l'image d'origine assombrie.
- **Terrains** : courbes de niveau et quadrillage fin. **Eau** : lignes de courant cyan. **Fumée** : voile violet mince. **Lampes, fenêtres, feu** : pleine lumière. **Oiseaux, grains, particules** : points de lumière teintés.
- **Vie** : une onde de clarté traverse lentement la scène, les couleurs dérivent avec elle. Jamais de clignotement.
- Lointain : s'éteint vers le noir. Le sujet reste ce qui brille le plus.
Modèle : Le Grenier (`../grenier/gr-rendu.js` : `tube`, `derive`, `onde`, `corps` ; `gr-terrain.js` pour le sol et l'eau).

## Réglages (`regles`)
`couleurs` trois teintes du fond · `liquide` force du fond (0 = noir pur) · `halo` · `trainee` 0,8 à 0,96 · `direct` lumière du module · `noir` seuil sous lequel rien ne rayonne · `sujet` · `onde` ondulation des bords · `contours` appoint de contours lus dans l'image (0 au départ ; au plus 0,3, jamais à la place d'une vraie version de nuit) avec `seuil`, `vif`, `teinte`, `trait`.

## Garanties
- Une seule toile en plus, sans toucher ; la définition baisse seule si l'appareil peine ; éteint, la brique ne coûte rien.
- « Mouvements réduits » arrête les courants. Le néon est toujours éteint à l'ouverture d'un module.
