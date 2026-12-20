# Atlas — fiches illustrées

Le format commun des trois copies actuelles (`abysses-interface`, `ar-fiches`, `fo-fiches`) : liste filtrable avec recherche, fiche avec planche, nom, nom latin, **étiquette de preuve** (documenté · interprété · imaginaire), faits (taille, lieu), texte, « en savoir plus », références, bouton « Voir dans la scène ». Se pose dans une feuille de l'`ecrin`.

```html
<link rel="stylesheet" href="../atlas/atlas.css"><script src="../atlas/atlas.js"></script>
```
```js
const A = ATLAS.creer({
  ecrin: E, titre: 'Atlas', recherche: 'Chercher une fourmi…',
  fiches: [{ id, nom, latin, famille, groupe, preuve: 'doc'|'int'|'ima', preuveTexte?, taille, ou, texte, plus, refs: ['cle'],
             planche: 'url.webp' | canvas | (canvas, w, h, fiche) => {…}, vignette?, scene? }],   // texte : paragraphes séparés par une ligne vide
  refs: { cle: 'Référence complète…' },
  groupes: ['Europe', 'Tropiques'],            // filtres (déduits des fiches par défaut)
  voir: (fiche) => ouvrirScene(fiche.scene), voirTexte: 'Voir dans la scène'
});
A.ouvrir();  A.fiche('id');  A.courante();
```
- La planche peut être dessinée par le code (comme celles d'Arachnofolies et de la Fourmilière : fond photographié + objets détourés + espèce dessinée en direct avec `INSECTES`).
- `ATLAS.PREUVES` : les trois étiquettes et leur phrase.
- Page de démonstration : `atlas-demo.html`.

- Options ajoutées (lot 7, vague 3) : `libelles: { taille, ou }` (renomme les deux faits), `plusTitre` (titre du bloc « en savoir plus »), `faits: [[nom, valeur]]` par fiche, `complement(fiche, racine)` (le module ajoute ses blocs : alerte, liste, bouton), et `atlas-feuille.js/.css` : `ATLAS.hoteDialog(dialog)` fait d'une `<dialog>` l'hôte de l'atlas pour les modules sans écrin (Microcosmes, Cultures, Laboratoire).

**Adopteront** : Arachnofolies et Fourmilière (extraire sans toucher : test d'identité de rendu des fiches), Abysses (vignettes et filtres), puis Microcosmes, Cultures, Laboratoire (fiches aujourd'hui en texte seul, sans image, sans preuve) ; Nimbus, Refuge, Mycélium (texte dans l'aide) ; le livre des biotopes.

## Passe de fidélité
La démonstration utilise de vraies planches : la gravure de fourmi de la Fourmilière, la coupe tropicale, les décors d'Arachnofolies (`images/`). Les fiches d'Arachnofolies dessinent leur planche par le code (parchemin et toile) : `planche` accepte déjà une fonction (canvas, w, h, fiche) pour ce cas.
