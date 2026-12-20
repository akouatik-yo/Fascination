# Insectes — dessiner une fourmi ou une araignée à une taille et dans une pose

Canvas 2D, sans dépendance. Repère : le corps pointe vers +x avant rotation ; `L` = longueur du corps en pixels ; `phase` = phase de marche (radians).

```js
INSECTES.fourmi(ctx, x, y, L, { angle, phase, espece: 'noire', vue: 'dessus' | 'profil', epines, jabot: '#e8d27a', couleurs: [tête, thorax, gastre, pattes, lustre], ombre: true });
INSECTES.araignee(ctx, x, y, L, { angle, phase, espece: 'epeire', motif: 'croix' | 'bandes' | 'sablier' | 'chevrons' | 'feuille' });
phase = INSECTES.phase(phase, vitessePxParSeconde, L, dt);
const atlas = INSECTES.cuire('fourmi', 40, { espece: 'rouge' }, 8);  atlas.dessiner(ctx, x, y, angle, phase01);   // 8 phases cuites : des centaines de fourmis sans recalcul
INSECTES.planches.charger('graines', 'images/planche-graines.webp', { grille: [5, 5], objets: [...] }, () => …);  INSECTES.planches.objet(ctx, 'graines', 3, x, y, 40, angle);
```
- Fourmi : anatomie de la première Fourmilière (gastre segmenté, pétiole, thorax, tête, yeux, mandibules, antennes coudées, pattes à trois articles, **trépieds alternés**), noir lustré de la fourmi noire (`ESPECES.noire`, choix du commanditaire : anatomie de la manche 0, noir de la manche 1) ; six espèces : noire, jaune, rouge, rousse, coupeuse (épines), légionnaire. Vue de profil ajoutée (nœud du pétiole, pattes visibles).
- Araignée : cinq espèces, abdomen à motif, huit pattes à deux articles, **tétrapodes alternés**, ombre portée.
- Planches : les objets détourés de la Fourmilière (`images/planche-*.webp` + `fo-planches.json` : grille, noms, tailles) ; sans rectangle précis, découpe en grille égale.
- Ce qui reste simple par rapport aux moteurs d'origine : pas de cartes de relief ni de lumière du décor (la Fourmilière éclaire ses fourmis par nuanceur : `fo-sprites.js`, à brancher quand `gl` servira de socle), pas de cinématique inverse 3D ni d'ancrage aux fils (Arachnofolies : `ar-araignee.js`). Les pattes d'araignée sont un dessin plat à affiner.
Démonstration : `insectes-demo.html`.

**Adopteront** : atlas (planches d'espèces des fiches), Fourmilière (cuisson), Arachnofolies, `coupe-de-sol`, livre des biotopes (1 m² par page), lucioles et murmurations (silhouettes), Microcosmes.
