# Arachnofolies — notes de l'agent I (coquille, interface, fiches, harpe, écoute)

18/12. Fichiers : `index.html`, `ar.css`, `ar-interface.js`, `ar-fiches.js`, `ar-harpe.js`, `ar-ecoute.js`, ce fichier.
Plus d'iframes ni de documents embarqués : une seule page, un seul menu (l'accueil), une seule grammaire de boutons.
Supprimés par rapport au module reçu : les quatre outils d'export (HTML autonome, ZIP, base de repli, `getCleanHTML`/PKZIP),
la copie de 500 Ko dans `localStorage`, le lien externe, les mentions d'outil d'IA, de prénom et de numéro de projet.
Seul contenu gardé en local : les réglages (`arachnofolies:reglages`, quelques octets, sous `try`) et ceux de la régie (brique).

## Ordre de chargement (index.html est la seule liste)

1. Briques voisines : `../regie/etats.js`, `../regie/regie.js` (l'agent du son ajoutera ici `../son/sortie.js`, etc.).
2. Moteur (T) : `ar-outils`, `ar-gl`, `ar-physique`, `ar-orbe`, `ar-soie`, `ar-rosee`, `ar-araignee`, `ar-moteur` (ne démarre rien seul).
3. Nappes et terriers (N) : `ar-nappes`, `ar-terriers` (scènes autonomes hébergées par l'interface dans le canevas `#ar-n`).
4. Espèces et songe (E) : `ar-especes` (ses scènes autonomes ont leur canevas `#ar-e`, qu'E gère), `ar-songe`.
5. Interface (I) : `ar-fiches`, `ar-harpe`, `ar-ecoute`, puis `ar-interface` en dernier : il appelle `MOTEUR.demarrer(#ar-scene)`.

Les globaux en `const` des scripts classiques ne sont pas sur `window` : l'interface les lit par `try { return X }` (objet `G`),
ce qui couvre aussi un script qui aurait échoué en route. `window.ARI_PRET` signale que `ARI` est prêt.

## L'interface (`ARI`)

- **Accueil** = le menu unique (médaillon en haut à gauche pour y revenir) : titre, voyage (durée calculée), atlas, réglages,
  « Masquer les araignées » (accessible avant d'entrer, pour les personnes arachnophobes), régie des scènes, à propos, mosaïque
  des treize scènes (planches à l'encre de l'atlas ; `IMAGES_AR.portraits[id]` les remplace si l'agent suivant en fournit).
- **Scène** : médaillon (planche + nom + latin), trois boutons ronds (son, réglages, plein écran), **dock** des modes de la scène
  (Contempler, Chantier, Écouter, Harpe, Songe, Fiche), **tiroir** du mode au-dessus du dock, légende vivante, toasts.
  Rien ne déborde à 390 px ; en paysage bas (≤ 460 px de haut), dock en ligne ; les feuilles passent en colonne à droite.
- **Chantier** : frise rembobinable (glisser, flèches), repères des étapes, nom de l'étape (toucher = sa fiche, `FICHES.etape(i)`),
  premier fil, lecture, vitesses 0,25 / 1 / 4 / 14×, édition des appuis (`MOTEUR.appuis`).
- **Contempler** : orbes : recadrer, « Entrer dans la rosée » (plongée macro), suivre l'araignée ; scènes N : leurs actions ;
  scènes autonomes d'E : `ESPECES.actions(id)`.
- **Réglages** : rosée (curseur + Sèche, Brume légère, Aube, Après l'averse), vent, heure (aube → nuit), masquer les araignées,
  son, interface discrète, qualité, plein écran → `AR.reglages`, `ROSEE.regler`, `scene.regler` (N), `ESPECES.regler` (E).
  Une scène de nuit met l'heure à la nuit ; une scène de jour reprend l'heure choisie par la personne.
- **Voyage** : brique régie, `ETATS.lireSuite` sur une suite de tableaux (une scène par tableau, `fondu` 5 s en passage au noir,
  `maintien` 66 s, 96 s pour l'épeire en chantier, 150 s pour le songe), rebouclé ; le changement de scène se fait au noir.
  Commandes : Suivant, Quitter ; un toucher fait réapparaître le dock. `?voyage=1` le lance au chargement.
- **Régie des scènes** : `REGIE.creer` (un pad par scène, trois actions : rosée lourde, coup de vent, jour ou nuit), fondus,
  scène B, noir général, MIDI, Prise de la brique (non modifiée).
- Paramètres d'adresse : `?scene=id&mode=chantier`, `?atlas=1`, `?fiche=id`, `?voyage=1`. Clavier : M, A, R, V, S, I, F, 1–6, Échap.
- Points d'accroche : `IMAGES_AR = { fonds: { id: url }, portraits: { id: url }, papier, glandes }` (global ou `window.`),
  `ARI.surSon(f)`, `ARI.activerSon(on)`, `HARPE.brancher(ctx, sortie)`, `FICHES.vignette = id => canvas | url`.

## Les fiches (`FICHES`, format de l'atlas d'Abysses)

Liste filtrable (Tout, Espèces, Notions, À voir chez toi, Orbes, Nappes, Terriers, Chasseuses de nuit, La soie, Les sens,
Les toiles, La vie), recherche sans accents, fiche : planche, latin et famille, taille, où et quand, étiquette de preuve
(documenté / interprété / imaginaire), texte (≤ 120 mots, tutoiement), « En savoir plus », références, « Voir sa toile ».
16 fiches d'espèce (les 13 scènes + néphile dorée, araignée-écorce de Darwin, érigone l'aéronaute — fiches seules) et
14 fiches de notions (sept soies et glandes, naissance d'une toile ronde, spirale collante et rosée, écouter avec les pattes,
plus solide que l'acier ?, stabilimentum, soie collante ou peignée, vol en ballon et fils de la Vierge, mue, vue, venin,
toiles et pluie, elle mange sa toile, idées reçues) + 8 fiches d'étape du chantier.
Planches : dessinées à l'encre par le code (canevas 2D, aléa déterministe, araignée remplacée par un point si masquée).
La planche des glandes utilise `ar-glandes.png` quand elle est là, avec les légendes posées par le code
(`GLANDES_LEGENDES`, positions en fractions de l'image, **à ajuster à l'arrivée de l'image**) ; sinon un schéma.
`ar-papier.png` devient le fond des feuilles (`--ar-papier`) dès qu'elle se charge ; sinon crème uni.

### Références (vérifiables)

- Foelix R. F. (2011). *Biology of Spiders*, 3ᵉ éd. Oxford University Press.
- Eberhard W. G. (2020). *Spider Webs: Behavior, Function, and Evolution*. University of Chicago Press.
- Barth F. G. (2002). *A Spider's World: Senses and Behavior*. Springer.
- Zschokke S. (1993). The influence of the auxiliary spiral on the capture spiral in *Araneus diadematus*. *Bull. Br. Arachnol. Soc.* 9 : 169-173.
- Witt P. N., Scarboro M. B., Daniels R., Peakall D. B., Gause R. L. (1977). Spider web-building in outer space: evaluation of records from the Skylab spider experiment. *J. Arachnol.* 4 : 115-124.
- Herberstein M. E., Craig C. L., Coddington J. A., Elgar M. A. (2000). The functional significance of silk decorations of orb-web spiders: a critical review with empirical evidence. *Biol. Rev.* 75 : 649-669.
- Bruce M. J., Heiling A. M., Herberstein M. E. (2005). Spider signals: are web decorations visible to birds and bees? *Biol. Lett.* 1 : 299-302.
- Eisner T., Nowicki S. (1983). Spider web protection through visual advertisement: role of the stabilimentum. *Science* 219 : 185-187.
- Nessler S. H., Uhl G., Schneider J. M. (2007). Genital damage in the orb-web spider *Argiope bruennichi* increases paternity success. *Behav. Ecol.* 18 : 174-181.
- Mortimer B., Holland C., Windmill J. F. C., Vollrath F. (2015). Unpicking the signal thread of the sector web spider *Zygiella x-notata*. *J. R. Soc. Interface* 12 : 20150633.
- Mortimer B. et al. (2014). The speed of sound in silk: linking material performance to biological function. *Adv. Mater.* 26 : 5179-5183 (onde longitudinale ≈ 3 km/s, transversale quelques centaines de m/s, selon la tension).
- Masters W. M. (1984). Vibrations in the orbwebs of *Nuctenea sclopetaria* (Araneidae). I. Transmission through the web. *Behav. Ecol. Sociobiol.* 15 : 207-215.
- Japyassú H. F., Laland K. N. (2017). Extended spider cognition. *Anim. Cogn.* 20 : 375-395.
- Opell B. D. (1998). Economics of spider orb-webs: the benefits of producing adhesive capture thread and of recycling silk. *Funct. Ecol.* 12 : 613-624.
- Bott R. A., Baumgartner W., Bräunig P., Menzel F., Joel A.-C. (2017). Adhesion enhancement of cribellate capture threads by epicuticular waxes of the insect prey sheds new light on spider web evolution. *Proc. R. Soc. B* 284 : 20170363.
- Zheng Y. et al. (2010). Directional water collection on wetted spider silk. *Nature* 463 : 640-643.
- Han S. I., Astley H. C., Maksuta D. D., Blackledge T. A. (2019). External power amplification drives prey capture in a spider web. *PNAS* 116 : 12060-12065.
- Sahni V. et al. (2012). Cobweb-weaving spiders produce different attachment discs for locomotion and prey capture. *Nat. Commun.* 3 : 1106 (étudié chez *Latrodectus hesperus*).
- Blackledge T. A., Wenzel J. W. (1999). Do stabilimenta in orb webs attract prey or defend spiders? *Behav. Ecol.* 10 : 372-376.
- INPN, Muséum national d'Histoire naturelle (inpn.mnhn.fr) : fiches *Agelena labyrinthica*, *Atypus affinis*.
- Seymour R. S., Hetz S. K. (2011). The diving bell and the spider: the physical gill of *Argyroneta aquatica*. *J. Exp. Biol.* 214 : 2175-2181.
- Schütz D., Taborsky M. (2003). Adaptations to an aquatic life may be responsible for the reversed sexual size dimorphism in the water spider, *Argyroneta aquatica*. *Evol. Ecol. Res.* 5 : 105-117.
- Eberhard W. G. (1977). Aggressive chemical mimicry by a bolas spider. *Science* 198 : 1173-1175.
- Haynes K. F., Gemeno C., Yeargan K. V., Millar J. G., Johnson K. M. (2002). Aggressive chemical mimicry of moth pheromones by a bolas spider: how does this specialist predator attract more than one species of prey? *Chemoecology* 12 : 99-105.
- Blest A. D., Land M. F. (1977). The physiological optics of *Dinopis subrufus* L. Koch: a fish-lens in a spider. *Proc. R. Soc. B* 196 : 197-222.
- Stafstrom J. A., Menda G., Nitzany E. I., Hebets E. A., Hoy R. R. (2020). Ogre-faced, net-casting spiders use auditory cues to detect airborne prey. *Curr. Biol.* 30 : 5033-5039.
- Craig C. L., Weber R. S., Bernard G. D. (1996). Evolution of predator-prey systems: spider foraging plasticity in response to the visual ecology of prey. *Am. Nat.* 147 : 205-229.
- Peers S. (2012). *Golden Spider Silk*. V&A Publishing.
- Agnarsson I., Kuntner M., Blackledge T. A. (2010). Bioprospecting finds the toughest biological material: extraordinary silk from a giant riverine orb spider. *PLoS ONE* 5 : e11234.
- Kuntner M., Agnarsson I. (2010). Web gigantism in Darwin's bark spider, a new species from Madagascar (Araneidae: *Caerostris*). *J. Arachnol.* 38 : 346-356.
- Morley E. L., Robert D. (2018). Electric fields elicit ballooning in spiders. *Curr. Biol.* 28 : 2324-2330.
- Vollrath F., Knight D. P. (2001). Liquid crystalline spinning of spider silk. *Nature* 410 : 541-548.
- Gosline J. M., Guerette P. A., Ortlepp C. S., Savage K. N. (1999). The mechanical design of spider silks: from fibroin sequence to mechanical function. *J. Exp. Biol.* 202 : 3295-3303.
- Edmonds D. T., Vollrath F. (1992). The contribution of atmospheric water vapour to the formation and efficiency of a spider's capture web. *Proc. R. Soc. B* 248 : 145-148.
- Vollrath F., Edmonds D. T. (1989). Modulation of the mechanical properties of spider silk by coating with water. *Nature* 340 : 305-307.
- Elettro H., Neukirch S., Vollrath F., Antkowiak A. (2016). In-drop capillary spooling of spider capture thread inspires hybrid fibers with mixed solid-liquid mechanical properties. *PNAS* 113 : 6143-6147.
- Work R. W. (1977). Dimensions, birefringences, and force-elongation behavior of major and minor ampullate silk fibers from orb-web-spinning spiders — the effects of wetting on these properties. *Text. Res. J.* 47 : 650-662.
- Darwin C. (1839). *Journal of Researches* (voyage du Beagle) : araignées tombées sur le navire au large du Río de la Plata (1832).
- Glick P. A. (1939). The distribution of insects, spiders and mites in the air. *USDA Technical Bulletin* 673.
- Land M. F. (1985). The morphology and optics of spider eyes. In Barth F. G. (éd.), *Neurobiology of Arachnids*. Springer.
- Nagata T. et al. (2012). Depth perception from image defocus in a jumping spider. *Science* 335 : 469-471.
- Chassagnon I. R. et al. (2017). Potent neuroprotection after stroke afforded by a double-knot spider-venom peptide that inhibits acid-sensing ion channel 1a. *PNAS* 114 : 3750-3755.
- Amarpuri G. et al. (2015). Spiders tune glue viscosity to maximize adhesion. *ACS Nano* 9 : 11472-11478.
- Peakall D. B. (1971). Conservation of web proteins in the spider, *Araneus diadematus*. *J. Exp. Zool.* 176 : 257-264.
- Smith R. B., Mommsen T. P. (1984). Pollen feeding in an orb-weaving spider. *Science* 226 : 1330-1332.
- Ortega-Jimenez V. M., Dudley R. (2013). Spiderweb deformation induced by electrostatically charged insects. *Sci. Rep.* 3 : 2108.
- Bellmann H. *Guide des araignées et des opilions d'Europe*. Delachaux et Niestlé.
- World Spider Catalog, Natural History Museum Bern (wsc.nmbe.ch) : noms et familles (argyronète dans les Dictynidae).

Relecture scientifique appliquée le 18/12 (RELECTURE-FICHES.md) : 4 erreurs et 13 imprécisions corrigées (nom de l'agélène, marque de la linyphie, « mordent » et non « piquent », venin sans affirmation absolue, Kevlar « sept à dix fois » partout, ondes dans la soie, tailles d'argiope et d'hyptiote, érigone en laboratoire, pattes arrière qui mesurent l'écart, atype, disques d'attache, stabilimentum ouvert, aire des bolas) ; nuances retenues : argyronète, zygielle, pollen, « moins d'une heure », allongement, supercontraction, mue, rosée en laboratoire, Skylab, affût de l'épeire, pluie. Retiré faute de vérification : l'article de presse sur les idées reçues.

## La harpe (`HARPE`, fusion des deux harpes)

Base « manche 3 » : lutherie hybride (Karplus-Strong + passe-tout de Jaffe et Smith, banc modal inharmonique, sympathie entre
rayons accordés en rapports simples), hauteur tirée de la vraie corde (longueur libre, second doigt qui frette, tension, gouttes,
pied de l'araignée), ré lydien ou libre ; gouttes posées (trois tailles : fine, ronde, lourde, et qui grossissent sous le doigt),
qui pèsent, glissent vers le point bas, passent d'un segment à l'autre, fusionnent, tombent, se font rattraper par un fil plus bas
ou le traversent ; coupure avec annulation et « Réparer » (`world.repairWeb`) ; deux voix de 8 s mémorisées **en coordonnées de la
toile** (un geste rejoué tombe sur le fil qui est là maintenant, ou laisse une ride pointillée s'il n'y a plus rien) ; concert
renouvelable de 5 min en cinq mouvements (aube, gouttes qui glissent, brise, averse avec une goutte qui casse un fil puis
l'annulation, nocturne des constellations de soie) ; constellations : la nuit, seules les ondes allument la soie (`SOIE.segment`,
soie de songe) ; grillon la nuit. De l'autre harpe : la taille de goutte au choix, le journal des dernières notes, les outils.
Son : contexte Web Audio propre, limiteur, petite réverbération ; suit la bascule générale du son (`ARI.surSon`).

## L'écoute (`ECOUTE`, fusion des deux écoutes)

L'esprit isolé (`Esprit.decider`) ne lit que `world.ears.read()` (les huit lectures que le moteur échantillonne à chaque sous-pas)
et sa mémoire. Évènements : insecte qui se débat, goutte qui tombe, brise (type « ensemble » : elle s'agrippe), akène qui casse un
rayon, doigt qui bouge sur un fil ; évènement spontané toutes les 16 à 30 s. Corps : repos, s'agripper, s'immobiliser, se tourner,
partir sur le rayon praticable le plus proche, chercher au toucher (rayon 22 à 34 unités), emmailloter, rapporter, revenir.
Vues : naturel, ralenti (0,3×), instrumenté (ruban des huit traces + tensions + ondes allumées). Écouter au moyeu (huit voix
synthétisées depuis les pattes, clics d'arrivée, stéréo ou mono), loupe de la patte la plus sollicitée, jauges des huit pattes et
décision en clair, lésions (détendre, couper un rayon), terrains (Aube classique, Couloir étroit, Fourche asymétrique),
« Qui a senti le premier ? » (impulsion cachée, vote au toucher sur le cercle des huit secteurs, révélation, score toi / elle / hasard).

## Vérifié (Chromium sans tête, rendu logiciel, planches `arachno/p1/I/cap/`)

390×844 : accueil, atlas, fiches (espèces, notions, glandes), réglages, à propos, épeire (contempler, chantier, harpe avec goutte
lourde, écoute avec insecte, lecture instrumentée, jeu), argiope, zygielle, hyptiote, bolas, songe, agélène, linyphie, théridion,
masquage, voyage (premier tableau, compte à rebours). 844×390 et 1280×800 : accueil, chantier, fiche en colonne, réglages.
Zéro requête réseau, pas de débordement horizontal ; aucune erreur console de mes fichiers (les erreurs vues venaient de fichiers
des autres agents en cours d'écriture, ou de fichiers absents).

## Fragile ou non vérifié

- Le son (harpe, écoute) n'a pas été écouté : analyse et absence d'exception seulement.
- La régie des scènes : seulement ouverte, pas jouée. Le voyage complet (17 min) n'a pas été parcouru jusqu'au bout.
- `MOTEUR.pause` n'existe pas encore : quand une scène N est à l'écran, le moteur est figé et ses couches cachées, mais il dessine.
- Les poids des gouttes de la harpe passent par `node.fy` (remis à zéro par le moteur au premier sous-pas) : l'affaissement
  sous une grosse goutte est faible ; si T expose une charge additive, la brancher.
- Les positions des légendes de la planche des glandes sont à caler sur l'image finale.
