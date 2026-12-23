# Plan de correction après les 12 parcours sur téléphone (proposé le 23/12/2026 18:08, VALIDÉ le 23/12 à 18 h 30)

Appareil : Android 11, WebView Chrome 159, Mali-G57 MC2, 8 cœurs, 8 Go, écran 90 Hz, 944×423 en paysage, **textures de 4096 au plus** (comme la tablette), compilation parallèle absente. APK v7. Parcours 1 à 5 en portrait (cadrages ignorés), 6 à 12 en paysage. Parcours 6 et 8 arrêtés avant la fin (bac à sable, Feu, Résonance et La Note non mesurés). Aucun plantage, aucune perte de contexte.

## Constats
1. **Auberge noire** (certain) : la lumière cuite de trois pièces est une image de plus de 4096 de haut (vestibule 6840, photographe 4590, voyageurs 4230) ; elle est refusée par le téléphone ET la tablette. Le masque et les miroirs, sous la limite, s'affichent. Ici la limite est plus haute : nos contrôles ne le voyaient pas.
2. **Gels d'ouverture** : surtout des calculs de préparation sur le fil principal, pas la compilation. Profils faits ici : Artifice (bruit de Perlin, 3,2 s), Fourmilière (cuisson des sprites, 4,5 s), Sirop (repère de la cuve), Kaléidoscope (pièces reposées par la physique), Graveur (matières), Sable et Nimbus (bruit du ciel), Auberge (montage), Arachnofolies (physique). La compilation domine dans Refuge (3,5 s sur 5,9) et Nimbus (2,4 s) ; Cristal et Abysses en partie.
3. **Boutique** : 0,6 à 1 s à la première visite de chaque pièce, 0,7 à 1,5 s à chaque retour de module. Non reproduit ici ; cause probable : décodage des décors de 3344×1882.
4. **Baisser la qualité ne change rien** dans L'Eau, le Kaléidoscope, le Mycélium et L'île : le frein est le calcul (processeur), pas l'image. Refuge et Tisserand y répondent.
5. **Relectures bloquantes de la carte graphique** au repos : Îles (casserole), Sirop (presse, livre), Aquarium des lois.
6. **Son** : 0 trou compté par le navigateur dans tous les modules, même au bouquet final (40 voix). La mesure « manque » du robot est faussée par les sauts d'horloge d'un tampon long : à refaire. Retard entre geste et son : 0,2 à 0,4 s. Sans signal pendant l'étape du son : Cristal, Kaléidoscope, Ruche, Mycélium, Sillage, Microcosmes, Laboratoire, Cultures (panne ou module muet tant qu'on n'agit pas : à vérifier).
7. **Paysage** : onglet « ‹ » posé sur les titres et les menus ; accueils trop hauts (Arachnofolies, Fourmilière, Microcosmes) ; panneaux qui cachent la scène (Fourmilière, harpe, Mycélium) ; oculaires minuscules (Microcosmes) ; toile de fond trop petite au village du Refuge ; coupelle du Hérisson coupée.
8. **Le robot** : fausses alertes « aucune image » sur les menus ; mauvais canevas mesuré (Tisserand, Mycélium) ; bandeau qui cache les boutons ; « J'ai vu un défaut » et « Arrêter » se sont déclenchés seuls : aucun doigt n’a touché l’écran (dit par le commanditaire), les touchers du robot tombent sur son propre bandeau ; Aquarêve bloqué par « Quitter cette feuille ? ».

## Vagues
- **1. Ce qui est cassé** (2 Sonnet) : Auberge (atlas replié sous 4096), sons muets, village du Refuge, écran blanc d'« Un hiver » en pause, onglet de retour, robot ; contrôle commun nouveau : simuler la limite de 4096.
- **2. Les attentes** (3 Sonnet, 1 Opus) : préparer d'avance à la construction ou dans un travailleur ; compilation étalée ; décors de la boutique décodés d'avance.
- **3. La fluidité** (2 Opus, 2 Sonnet) : calcul du Kaléidoscope, de L'Eau, des Îles, de la Fourmilière, d'Arachnofolies, du Tisserand, de Sillage et Résonance, de Nimbus ; relectures sans attente.
- **4. Le paysage de téléphone** (3 Sonnet) : accueils, panneaux repliables, oculaires, barres.
- Non traité ici : portrait, réserves de beauté, nouveaux modules.

**Terminé le 23/12/2026 23:11** : quatre vagues faites, APK v8 construit. Résultats à juger sur la tablette.
