# Arachnofolies — toiles non orbiculaires (agent N)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/arachnofolies/<fichier>` les rend.

Fichiers : `ar-nappes.js` (outils `ARN`, scènes `NAPPES.Agelene`, `NAPPES.Linyphie`, base `NAPPES.Nappe`),
`ar-terriers.js` (`TERRIERS.Atype`, `TERRIERS.Theridion`, `TERRIERS.Argyronete`), `banc-nappes.html` (banc autonome).
Ordre : `ar-nappes.js` puis `ar-terriers.js`, après le moteur (rien n'en dépend, sauf `ARAIGNEE.masquee()` lu s'il existe).
Tout est enfermé dans des IIFE : seuls `ARN`, `NAPPES`, `TERRIERS` sont globaux.

## Pourquoi des scènes autonomes (et pas le moteur orbiculaire)

Le moteur (contrat de T, v1) a une caméra quasi orthographique faite pour une toile verticale dans le plan z ≈ 0.
Une nappe horizontale vue en perspective rasante, un tube qui s'enfonce dans la bruyère, un terrier en coupe ou une
cloche sous l'eau demandent une vraie caméra 3D. Chaque scène a donc sa caméra en orbite (`ARN.Camera`, millimètres
réels, y vers le haut), son canevas 2D et sa boucle ; le rendu de la soie reprend les principes du moteur : fils sous
le pixel (couverture alpha), éclat de cylindre de type Kajiya-Kay (cône de diffusion + diffusion avant en contre-jour),
palette argent → or à l'aube, argent bleuté la nuit ; rosée en perles réfractives (image renversée, bord sombre,
point du soleil) qui scintillent quand le fil bouge.

## Interface d'une scène (celle qu'utilisent le banc et l'hôte de l'interface `#ar-n`)

`new C({ fond, graine, reglages: { rosee, vent, nuit, masquer, qualite }, auto })`
- `redim(w, h, dpr)`, `pas(dt)`, `dessiner(ctx)` (dessine tout, fond compris ; une image ratée est signalée une fois
  dans la console et n'interrompt pas la scène), `pointeur('down'|'move'|'up'|'cancel', id, x, y)`, `roue(dy)`.
- Gestes : glisser = tourner la vue (bornes par scène), pincer / molette = rapprocher (jamais de gros plan imposé),
  toucher bref = action du mode courant (déposer une proie, effleurer un fil).
- `actions` : `[{ id, nom }]` pour le dock ; `action(id)` ; `mode` (mode courant).
- `regler(cle, valeur)` : `rosee` 0..1, `vent` 0..1, `nuit` (booléen ou 0..1), `masquer` ; `qualite` est lue à la
  construction (0, 1, 2 ou facteur 0,5..1,5 de l'interface).
- `statut()` : légende vivante (« À l'affût à l'entrée du tube… ») ; `nom`, `latin` ; `detruire()`.
- `fond` : image (URL, data URL ou élément) du décor ; sans image, fond provisoire dessiné.
- `auto` (défaut vrai) : les proies arrivent seules de temps en temps.
- `surEvenement(d)` (facultatif) et évènement `arachno:n` sur `document` : `{ scene, nom }` avec `nom` parmi
  `arrivee`, `chute`, `course`, `morsure`, `ressort` (théridion), `bulle` (argyronète) — pour le son et la régie.

## Les cinq scènes (formes et comportements)

- **Agélène à labyrinthe** (décor `ar-agelene.png`) : nappe de 2 600 fibres éclairées + 12 000 fibres de feutre
  (densité croissante vers l'entonnoir, orientation radiale vers lui), légère concavité en hamac et capuchon autour
  de l'entrée ; entonnoir = vrai tube de soie (pavillon évasé qui se resserre à ~17 mm, plonge dans la bruyère, sortie
  arrière ouverte, débris collés) ; 90 amarres vers les rameaux ; labyrinthe de ~330 fils d'interception au-dessus.
  Membrane vibrante (équation des ondes amortie sur grille) : la proie se débat, la vibration atteint les pattes avant ;
  l'araignée se tourne, jaillit (300 mm/s, haltes brèves), mord, rentre à reculons dans le tube avec la proie, mange au
  fond, revient. Nuit : elle guette hors du tube, sur la nappe. Modes : Insecte (mouche), Criquet, Effleurer.
- **Linyphie triangulaire** (décor `ar-linyphie.png`) : nappe légèrement bombée, festonnée entre les herbes, fouillis
  de rabattage au-dessus, fils sous la nappe ; rosée lourde par défaut (9 000 micro-perles, colliers réguliers sur les
  fils) ; nappes voisines perlées dans la prairie floue, brume qui dérive. L'araignée est dessous, tête en bas ; elle
  court sous la nappe, mord à travers, tire la proie à travers (un trou se forme), mange au centre puis reprise le trou.
- **Atype** (décor portrait `ar-atype-coupe.png`) : coupe du talus (horizons ondulés, grains, radicelles, cailloux irréguliers
  ombrés) ; terrier oblique tapissé de soie (~19 cm, on voit la paroi de soie du fond) et chaussette couchée sur le sol,
  appuyée au bout contre la base d'une touffe, fermée, couverte de grains. Une proie (carabe, fourmi, cloporte) marche sur la chaussette :
  l'atype accourt dessous, la transperce de ses chélicères à travers la soie, découpe une fente, la tire dedans, recoud,
  descend manger dans la chambre du fond. On devine sa silhouette à travers la chaussette.
- **Théridion des maisons** (décor `ar-theridion.png`) : fouillis 3D sous une poutre autour d'une retraite (feuille
  morte roulée), 24 fils à ressort jusqu'au sol, gluants sur leur dernier centimètre. Une fourmi en touche un : il se
  décroche et la soulève ; l'araignée descend, lui jette de la soie gluante (peigne des pattes IV), mord, la hisse,
  mange suspendue ; le fil est retendu ensuite. Poussière dans le rai de lumière de la lucarne.
- **Argyronète** (décor `ar-argyronete.png`) : sous l'eau, surface en miroir, rais de lumière, myriophylles ; cloche
  d'air : dôme aplati et irrégulier, miroir d'argent (réflexion totale), ménisque doux, nappe de soie tissée dessus,
  amarrée aux tiges ; l'araignée y pend dos en bas ; pellicule d'air argentée sur l'abdomen quand elle nage. L'araignée monte à la surface, en rapporte une bulle entre ses pattes
  arrière et son abdomen argenté, la lâche sous la nappe : la cloche gonfle. Une aselle ou une larve frôle un fil
  d'amarrage : elle sort, la saisit, la mange au sec dans la cloche.

Araignées : squelette commun `ARN.Araignee` (céphalothorax et abdomen ellipsoïdes, 8 pattes fémur-tibia-métatarse
en cinématique inverse, marche en tétrapode alterné), morphologies réelles en mm (`ARN.MORPHOS` : agélène et ses
longues filières, linyphie et son folium, atype et ses chélicères, théridion globuleux, argyronète et son manteau d'air).
Taille réelle dans chaque scène ; « Masquer les araignées » (réglage de la scène ou `ARAIGNEE.masquee()` du moteur)
les remplace par une petite lueur, les toiles restent.

## Décors

Branchés par l'assemblage : `IMAGES_AR.fonds[id]` (ar-images.js, depuis `images/ar-*.webp`), passé par l'hôte en `fond`.
Le banc lit `images/ar-<id>.webp` (`?img=<dossier>&ext=png` pour d'autres fichiers ; `ar-atype-coupe` pour l'atype).
- Agélène, linyphie, argyronète : photo en « cover » derrière la scène (point d'intérêt `IMAGES_AR.focus[id]` s'il existe).
  Les éléments provisoires qui doubleraient la photo disparaissent (végétation lointaine, fond vaseux, rais de lumière
  dessinés) ; restent nets les appuis (rameaux, herbes, tiges). Soleil de la linyphie en haut à droite, comme sur la photo.
- Atype : photo **ancrée dans le plan de coupe** (`ARN.fondPlan`), calée sur ar-atype-coupe : `imageCoupe = { largeur: 340,
  sol: 0.255, x0: -12, pente: 0.13 }` (ligne du sol à 25,5 % de la hauteur, montant vers la droite) ; avec la photo,
  l'herbe et la mousse dessinées sont retirées (la chaussette s'appuie sur l'herbe de la photo).
- Théridion : photo ancrée sur le plan du mur (`imagePoutre = { largeur: 1000, cx: -8, dessous: 0.135, pente: 0.16 }`) :
  sa poutre remplace la poutre dessinée, et les amarres du fouillis suivent le dessous de cette poutre (en pente).

## Banc

`banc-nappes.html?scene=agelene|linyphie|atype|theridion|argyronete&img=<dossier>&nuit=1&masquer=1&rosee=0.6&q=0|1|2&auto=0`
(`window.BANC.scene` pour les essais). Planches : `arachno/p1/N/`.

## Fragile / à surveiller

- Rendu logiciel (Playwright) : agélène ≈ 8 ms par image, linyphie ≈ 17 ms, terriers 2–10 ms ; la qualité 0 réduit
  les fibres. Le feutre de la nappe et le tube de l'agélène sont mis en cache (redessinés quand la vue change, ou quand
  la nappe vibre fort) ; la forme au repos des fibres et des perles est précalculée.
- Les fonds provisoires ne sont pas des décors : à revoir avec les images (cadrage de la coupe de l'atype surtout,
  la ligne du sol doit tomber sur celle de l'image).
- Les proies sont des silhouettes 2D orientées (vues de dessus, aplaties de profil dans la coupe de l'atype).
