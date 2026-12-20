# Voyage — la barre commune (Suivant / Quitter / progression)

Dupliquée aujourd'hui dans `ar-interface` et `fo-interface`, parente de celles d'Abysses et d'Astéria. Lit une suite de tableaux avec `ETATS.lireSuite` (`../regie/etats.js`), affiche titre du tableau, progression et temps restant, garde l'écran allumé, pose titre et boutons sur l'écran de verrouillage (`mediaSession`), se ferme au retour.

```html
<link rel="stylesheet" href="../voyage/voyage.css"><script src="../regie/etats.js"></script><script src="../voyage/voyage.js"></script>
```
```js
const V = VOYAGE.creer({
  ecrin: E,                                   // facultatif : la barre prend la place du dock (classe .voyage sur .ecrin) ; sinon `hote`
  tableaux: () => [{ id, titre: 'La nuit', sous: 'Les étoiles reviennent', etat: { … }, fondu: 8, maintien: 30, style: 'velours' }],
  regles: reglesDeMelange,                    // règles d'ETATS (voir regie/NOTES.md)
  appliquer: (etat, info) => monde.montrer(etat),   // info : { index, k, local, tableau, t, total, voile }
  surChangement: (tableau, index) => …, surDebut(), surFin(fini), boucle: true, vitesse: 1, dureeTitre: 5200
});
V.demarrer();  V.suivant();  V.pause();  V.arreter();  V.aller(i);  V.enCours();  V.duree();  V.dureeTexte() // « 17 min 00 »
```
Aucun rendu : le module ne fournit que `appliquer(etat)`. Test : `voyage-demo.html` (trois ciels).

**Adopteront** : Arachnofolies (17 min), Fourmilière (25 min), Abysses (« Mon voyage »), Astéria (40 min), puis des voyages de 5 à 10 min pour lave, feu, sable, Microcosmes, Cultures, Laboratoire ; les voyages accélérés du livre des biotopes.
