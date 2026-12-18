# Bible de la boutique de Voyages

*Document de conception. La source unique est `conception/outils/` : `fabriquer.py` régénère ce fichier, `SCENES.json` et `FILE-boutique.md` à partir des données (`lieux1-3.py`, `modules.py`, `charte.py`). Une correction se fait dans les données, puis on relance `python3 outils/fabriquer.py`.*

En chiffres : 12 lieux, 33 objets de modules (11 livrés, 3 portes, 19 endormis), {TOTAL_DETAILS} détails décrits dans les lieux, plus les points des recoins, et {N_IMAGES} images dans la file.

## 1. Identité

**Nom de travail : « L'Échoppe aux mille tiroirs ».** On ne l'écrit nulle part dans les images ; le moteur peut l'afficher sur l'écran d'accueil. L'enseigne est une clé entourée d'un croissant de lune, et ce motif revient partout : clé, lune, tiroir.

**L'esprit.** On entre chez un antiquaire qui collectionne les cabinets de curiosités. Il a laissé le magasin de jouets d'à côté déborder chez lui, il abrite des bestioles qu'il ne faut pas mouiller, et un savant un peu fou bricole quelque part derrière les livres. La boutique est mystérieuse mais bienveillante : rien n'y fait peur, tout y fait signe. Il n'y a ni personnage ni scénario, mais on sent partout que quelqu'un vient de sortir : une tasse fume encore, une balançoire bouge, des traces de pas minuscules partent dans la poussière.

**L'époque.** La maison et ses meubles datent de 1890 à 1910 (fonte, gaz, laiton, verre bullé). Les objets, eux, viennent de toutes les époques : une lampe à lave des années 1960, une console à tubes des années 1950, des automates du XVIIIe siècle. Cette accumulation hors du temps est voulue.

**Les matières.** Noyer ciré, laiton patiné, verre ancien bullé, velours bordeaux, papier jauni, fonte, cuir craquelé, pierre de cave, fer-blanc peint. Au labo s'ajoutent bakélite, cuivre et verre de laboratoire.

**La palette.** Ambre et miel (la lumière), vert bouteille (les bois peints, la façade), bordeaux (velours, cachets de cire), bleu nuit (ombres, ménagerie, nuit dehors), avec des touches de turquoise phosphorescent (bocaux, cave, porte, labo). Chaque lieu a sa dominante :

| Lieu | Dominante | Lumières qu'on voit dans le décor |
|---|---|---|
| Rue et vitrine | bleu crépuscule, une vitrine dorée | vitrine, réverbère à gaz, flaques |
| Grande salle | miel et ambre | lustre à bougies, braises, lampe du comptoir, rai bleu de la vitrine |
| Jouets | doré joueur, vert opaline | guirlande d'ampoules anciennes, lampe d'opaline, lune par l'œil-de-bœuf |
| Ménagerie | bleu nuit, taches dorées | bougies, bocaux phosphorescents, lueur sous le chiffon |
| Escalier | puits bleu et or | lune par la trappe, lanterne de la cave |
| Mezzanine | vert banquier et or | lampe verte, lustre d'en bas, fil vert des jointures secrètes |
| Grenier | argent de lune | lucarne, Voie lactée, lampe tempête, étincelles bleues |
| Réserve | pénombre, vert de serre | lampes tempête, porte vitrée de la serre |
| Serre | vert et bleu mouillé | lune voilée, lampe à huile, reflets du bassin |
| Cave | bleu froid, vert phosphore | torches, hublot, champignons, fil d'or au fond |
| Labo | vert acide et or | verrerie, écrans à tubes, arcs électriques, orage par la baie |
| Couloir de la porte | turquoise froid, or chaud au bout | bocaux dans les niches, porte qui respire |

**Le son.** Chaque lieu a sa boucle d'ambiance (voir la section 9), à faible volume et en fondu enchaîné d'un lieu à l'autre. Le tic-tac est le fil conducteur : grave dans la grande salle, il se démultiplie dans l'escalier, s'efface au grenier et dans la cave. Tous les sons d'interaction sont courts, doux et jamais stridents. Les sons nommés dans SCENES.json (`son`) sont des identifiants à produire (synthèse ou banque libre), pas des fichiers existants.

## 2. Deux styles : la boutique peinte et les maquettes

**Toute la boutique est peinte (STYLE_BOUTIQUE, B)** : concept art de film d'animation, illustration riche de livre, touches de pinceau visibles, lumière dorée et ombres bleutées, formes légèrement stylisées. Le style vaut pour les plaques, les recoins, les calques découpés, les objets de modules (endormis et éveillés), les intérieurs des modules « vrais » et l'interface.

**Le diorama (STYLE_DIORAMA, D)** sert uniquement de *vestibule* à certains modules. C'est une maquette artisanale photographiée de près, en matériaux réels miniatures, avec une légère profondeur de champ. On le réserve aux modules dont le monde est déjà, par nature, **un petit monde construit** : villages, décor de film, jouets, maquette de côte, théâtre. Ainsi la maquette ne trahit pas le module, elle l'annonce.

| Module | Diorama ? | Pourquoi |
|---|---|---|
| Refuge vivant | **oui** | Les villages de grès et les terriers sont un petit monde habité : sous le chiffon, la cage abrite une maquette en coupe, comme une maison de poupée vivante. |
| Feux d'artifice | **oui** | L'étang et la baie, en maquette dans la caisse de fusées, forment un théâtre de poche d'où partent les feux. |
| Sable | **oui** | Le bulbe du sablier contient un erg miniature ; l'Archipel suspendu y flotte en rochers de liège. |
| Égide (porte de Nimbus) | **oui** | La cour aux éclairs est une nuit de ferrailleurs avec des jouets de fer-blanc : la maquette de tôle en est le vestibule naturel. |
| Lumière (porte de Résonance) | **oui** | Le théâtre-jouet s'ouvre sur une scène de concert en maquette (projecteurs miniatures, foule de carton). |
| Lave, Feu | non | Matière réelle et lumineuse (cire, flamme) : une maquette l'affadirait. |
| Nimbus, Astéria | non | Le ciel vrai et immense : il faut l'échelle du réel dès qu'on traverse le verre ou l'oculaire. |
| Abysses | non | Profondeur et noir vrais. |
| Résonance, Sillage | non | Son et lumière, visions abstraites. |
| Aquarêve | non | Le module est déjà une aquarelle : la matière du papier doit rester. |
| Arachnofolies | non | On y entre en macro, par une goutte de rosée, pas par une maquette. |
| *Futurs* | 7 sur 19 | Fourmilière en coupe, blob et son décor de série Z, théâtre d'ombres, pages-biotopes du grimoire (pop-up), stand de tir à réactions en chaîne, bassin à vagues et sa maquette de côte, petits marcheurs. Leurs images de maquette seront faites avec le module. |

**Comment le diorama s'intègre à la boutique peinte.** Une maquette n'est jamais posée nue dans le décor : elle habite toujours **un contenant peint** qui la cadre et justifie le changement de matière. Ce contenant peut être une cage (refuge), le bulbe d'un sablier (sable), une caisse au couvercle-théâtre (feux d'artifice), un établi devenu cour de ferraille (Égide) ou un cadre de scène (Lumière). Pour les futurs, ce seront une vitrine, une cloche, un tiroir, des pages de livre ou une bâche. Dans la boutique, ce qu'on voit à l'intérieur du contenant reste **peint** (image `mo-…-eveille`, style B) ; la maquette photographiée n'apparaît que pendant la transition.

**Le passage du peint à la maquette** (étape `plongee` avec `passage: "peint-maquette"`) :
1. **Approche peinte.** Zoom vers le contenant, qui s'éveille (chiffon soulevé, couvercle ouvert, sablier retourné).
2. **Seuil de verre.** Au moment où la caméra franchit le verre, les barreaux ou le cadre de scène, un reflet lumineux balaie l'écran pendant 0,2 à 0,3 s. Sous ce voile, l'image peinte et la photo de la maquette (`mo-…-maquette`, D) se fondent l'une dans l'autre. Le cadrage est identique (même centre, mêmes proportions), si bien que l'œil croit voir la même chose « devenir vraie ».
3. **Mise au point.** Sur la photo, le moteur simule une mise au point qui glisse, du flou au net, de l'avant (verre, barreaux) vers le cœur de la maquette ; un léger effet de maquette (flou en haut et en bas) accentue la miniature.
4. **Descente.** Fondu vers `mo-…-interieur` (D), une vue à hauteur de maquette, puis lent zoom et ouverture du module.
5. **Retour.** Le chemin inverse s'arrête sur l'objet peint éveillé, et la maquette ne reste jamais à l'écran.

Le contraste est voulu : la boutique est un tableau, et les maquettes sont des trésors « vrais » qu'on découvre en se penchant. Pour que les deux tiennent ensemble, il faut les mêmes lumières chaudes (lampes, lanternes miniatures dans les maquettes) et la même palette.

**Point d'attention (image d'essai `cage-B`).** La boule de poils qu'on y voit a **des yeux**. Or les créatures du Refuge n'ont ni yeux ni bouche (NOTES du module). Toutes les consignes de la file excluent donc tout animal visible : sous le chiffon, on ne montre que la lueur et la maquette vide, et les habitants n'apparaissent que dans le module.

## 3. Plan et graphe de navigation

```
                           [Grenier-observatoire]
                                    │ trappe
 [Labo caché] ═══secret═══ [Mezzanine des livres et des sons]
                                    │ escalier
 [Rue et vitrine] ── porte ── [Grande salle] ── colimaçon ── [Escalier et horloges]
                         │          │          │                     │ porte cloutée
                  arche  │  comptoir│  rideau  │               [Cave voûtée]
                 [Jouets]   [Réserve]  [Ménagerie]                   │ escalier étroit
                               │ porte vitrée                  [Couloir de la porte ronde]
                            [Serre]                                  ╳ porte mystérieuse (fermée)
```

- **Le centre** est la grande salle : on y revient toujours. Sur le plan, chaque pièce visitée s'allume et un toucher y ramène.
- **Flèches et portes.** Un lien est un point chaud sur une ouverture visible : arche, porte, escalier ou rideau. L'indice (`fleche`) est discret : une flèche de laiton (`ui-main`) qui s'estompe, ou la porte elle-même qui s'éclaire un instant.
- **Recoins.** Ce sont des zooms animés sur une vue rapprochée (images `*-recoin-*`). On en sort par un dézoom (geste de pincement, bouton retour ou toucher hors de l'image).
- **Le passage secret** mène de la mezzanine au labo. Le livre rouge dépasse de la bibliothèque étroite ; avec « révéler », un fil vert luit aux jointures. Il suffit de zoomer sur le recoin « bibliothèque étroite » et de tirer le livre : la bibliothèque pivote en 3D sur son axe (le calque `mz-bibliotheque` tourne, `mz-passage` apparaît derrière), et un travelling monte l'escalier vert. Le drapeau `livre-rouge` reste ensuite acquis : le labo apparaît sur le plan et la bibliothèque reste entrouverte. Après trois visites de la mezzanine sans découverte, le livre luit tout seul.
- **Le petit jeu de piste**, discret et facultatif : la carte au trésor de la malle du grenier montre une croix rouge. Dans la cave, le recoin « tonneaux » cache le coffret à la croix, qui contient la clé étoile (drapeau `cle-etoile`, rangée dans le carnet). Devant la porte ronde, la serrure en étoile s'allume : la première des sept.

| Transition | Effet |
|---|---|
| `travelling` | glissement latéral avec parallaxe, comme si l'on marchait |
| `fondu` | fondu par le noir chaud (0,4 s) |
| `porte-clochette` | la porte s'ouvre vers l'intérieur, clochette, bouffée de lumière dorée |
| `rideau-perles` | les perles s'écartent au premier plan (cliquetis), passage au bleu |
| `escalier` | travelling vertical en spirale (rotation légère) |
| `descente` | travelling vers le bas, la lumière baisse, l'écho monte |
| `passage-secret` | pivot de la bibliothèque, puis montée verte |
| `fondu-vert` | porte vitrée embuée, buée qui s'efface |

## 4. Navigation et interface pour les enfants

**Le principe d'écran.** Chaque lieu est une **vue large** : 16:9, ou 32:9 pour la grande salle.
- **En portrait**, la plaque occupe toute la hauteur et on la fait glisser au doigt, avec de l'inertie et un rebond doux aux bords. Au premier passage, l'image dérive lentement de quelques pour cent pour montrer qu'elle glisse, et deux chevrons de laiton battent aux bords tant qu'on n'a pas glissé.
- **En paysage**, sur téléphone comme sur tablette, la plaque 16:9 est cadrée entière, en remplissage avec une perte de quelques pour cent au besoin en 4:3. La grande salle 32:9 reste à faire glisser.
- **La parallaxe.** Chaque calque a un coefficient (`parallaxe`) : 1 pour le fond, plus pour l'avant-plan (1,1 à 1,3), moins pour un lointain. On l'applique au glissement et, très légèrement, à l'inclinaison de l'appareil (quelques pixels).
- **Zones sûres.** Aucun point chaud dans les 8 % du haut (barre système), ni dans les 12 % du bas en portrait (barre de geste). La plus petite cible fait 56 px CSS : une zone trop petite est agrandie par le moteur, l'image ne change pas.

**Comment on sait où toucher.**
- **Scintillement d'indice.** Toutes les 6 à 10 s, un point chaud au hasard parmi ceux qui sont visibles et jamais touchés reçoit une petite pluie de poussière dorée de 0,8 s. Les objets de modules ont leur propre **appel** (voir la section 10), plus visible.
- **Le bouton « révéler »** (lanterne, `ui-lanterne`, en bas à droite). Pendant 3 s, la pièce s'assombrit un peu et chaque point chaud s'entoure d'un halo doré qui respire : blanc pour les liens, or pour les détails, plus fort pour les modules, lune bleutée pour les endormis.
- **Le retour visuel au toucher** est immédiat (anneau doré sous le doigt), même pour un toucher dans le vide.
- **Le texte reste rare.** Les « bulles » des recoins sont facultatives et très courtes, au tutoiement. Le moteur peut les montrer en petite étiquette de papier (`tx-papier`) ou ne rien afficher. Rien n'est jamais indispensable à lire.

**Les boutons**, tous en laiton peint et d'au moins 56 px :
- **Retour** (`ui-main`, en haut à gauche) : sortir d'un recoin, revenir au lieu précédent. Il est relayé par le bouton retour d'Android.
- **Plan** (`ui-carte`) : la coupe de la boutique façon maison de poupée (`ui-plan`), où les pièces visitées s'allument ; le labo et le couloir n'apparaissent qu'une fois découverts.
- **Carnet** (`ui-carnet-ferme` → `ui-carnet`) : chaque module ouvert y colle sa vignette (l'image `mo-…-endormi` dans le cadre `ui-cadre`), chaque endormi touché y laisse sa silhouette sous un sceau de lune, et un compteur de « merveilles trouvées » rassemble les détails touchés. La clé étoile y apparaît aussi. Tout est gardé dans le stockage local de l'appareil.
- **Révéler** (`ui-lanterne`).

**Mémoire de visite.** Les objets de modules visités restent éveillés : la lampe allumée, le feu qui flambe, le chiffon relevé d'un coin. Le dernier lieu visité est retenu : au redémarrage, on retrouve la boutique là où on l'a laissée, mais le premier lancement commence toujours dans la rue.

## 5. La vie du décor

- **Il se passe toujours quelque chose, mais peu à la fois.** Dans chaque lieu, 2 ou 3 animations continues et lentes (poussière, flammes, pluie, balanciers) et 1 événement rare toutes les 15 à 40 s (une étoile filante, un train qui passe, des yeux qui clignent, un livre qui s'envole). Les appels des modules s'intercalent sans jamais se chevaucher.
- **La lumière est vivante.** Les sources diégétiques vacillent (`lueur` avec `vacillement`) et éclairent faiblement les alentours : halos en fusion additive par-dessus la plaque. Un objet éveillé change la teinte du lieu (feu, lampe à lave).
- **Les calques découpés** (`role` : `balancier`, `oscillation`, `rotation`, `trajet`, `rideau`, `etat`, `sprite`, `pivot`, `avant-plan`) sont des images séparées, animées par transformations GPU seulement.
- **Les animations procédurales** (pluie, poussière, bulles, vapeur, lucioles, étoiles, caustiques, yeux) sont dessinées par le moteur sur une couche Canvas au-dessus des plaques, sans image dédiée.
- **Sobriété.** Seul le lieu courant s'anime ; on prépare les plaques du lieu suivant au survol d'un lien. Sous `prefers-reduced-motion`, les animations continues sont divisées par trois et les événements rares supprimés, mais les réactions au toucher restent.

## 6. La porte mystérieuse

Au bout du couloir sous la cave se dresse une **porte ronde** massive, de bois presque noir cerclé de cuivre verdi, couverte de symboles abstraits et d'engrenages. **Sept serrures** de laiton y sont disposées en cercle autour d'une rosace : étoile, croissant de lune, goutte, flamme, feuille, spirale, œil. Une lumière dorée filtre par les jointures et par chaque trou de serrure ; elle **respire** lentement. C'est la seule lumière chaude du lieu, et elle attire.

- **Ses signes**, semés dès maintenant :
  - le fil d'or au fond de l'escalier de la cave ;
  - les dessins à la craie près de la porte de cave (une petite porte ronde) ;
  - le message dans la bouteille ;
  - la clé à sept dents de la boîte de cigares (fausse piste) ;
  - les empreintes qui s'arrêtent devant la porte, dont une petite paire qui semble en sortir ;
  - le son derrière la porte, qui change à chaque visite (forêt, marché, mer, mécanismes, fête foraine) : un avant-goût des futures pièces.
- **Au toucher**, la poignée en main ouverte répond par un battement lent. Le trou de serrure fait entendre « l'autre côté ». La serrure en étoile s'allume si l'on a trouvé la clé étoile.
- **Plus tard (extension).** Chaque nouvelle série d'expériences apporte une clé, cachée dans la boutique. Quand la clé d'une serrure est trouvée, la rosace tourne d'un cran. La porte s'ouvre dès que la première série existe (inutile d'attendre les sept), sur un nouveau lieu : jardin d'hiver, gare miniature, observatoire, atelier de l'horloger… Techniquement, il suffit d'ajouter des lieux dans `porteMysterieuse.derriere` et une variante « porte ouverte » de la plaque `pa-plaque`. Le moteur ne présuppose rien d'autre.

## 7. Stratégie d'images

Les règles détaillées sont en tête de `FILE-boutique.md`. En résumé :
- **Une plaque de fond par lieu**, en 16:9 (le générateur rend environ 1664 × 936). La grande salle, cœur de la boutique, en a deux, jointes derrière une colonne de fonte en avant-plan (calque `gs-colonne`), ce qui donne un panorama 32:9. Les meubles sont peints dans la plaque ; on y laisse des **espaces calmes** là où le moteur pose les objets de modules.
- **Les éléments vivants ou changeants sont détourés à part** : objets de modules endormis et éveillés, balanciers, crocodile, train, rideaux, avant-plans. Ils sont faits sur fond blanc pur (détourage) ou, pour les lumières, sur fond noir pur (fusion additive, sans détourage).
- **Les recoins** sont des vues rapprochées en 16:9 : c'est là que se trouve le gros des détails, nets même sur tablette.
- **Les intérieurs** sont les images de la plongée dans chaque module ; pour les modules en diorama, une **maquette** et un **intérieur** en style D.
- **Pas de variante jour et nuit.** La boutique vit dans un soir éternel ; c'est le moteur qui change l'ambiance (teintes, objets éveillés).
- **Résolution.** En portrait sur téléphone, la plaque est agrandie environ 2,7 fois. L'agent des images agrandit les plaques et recoins 2 fois (bon rééchantillonnage, accentuation légère) avant le WebP à q 80. Le style peint le supporte bien, et les détails importants sont dans les recoins et les calques.
- **Pas de doublons.** Les vignettes du carnet réutilisent les objets de modules ; les plaques ne contiennent pas les objets de modules (ils sont superposés), et une même image ne sert jamais deux fois sous deux noms.

## 8. Format SCENES.json

Un seul fichier JSON, lisible par le moteur et par un humain. Toutes les **coordonnées** sont normalisées de 0 à 1 sur la largeur et la hauteur **totales du lieu** (les plaques jointes comptent ensemble), et toute `zone` s'écrit `[x, y, largeur, hauteur]` depuis le coin haut gauche. Elles sont **provisoires** et seront recalées sur les images réelles : un mode de calage du moteur (toucher, puis afficher les coordonnées) est recommandé.

```
{
 "format": "boutique-scenes/1",
 "racineImages": "images/",            // chemins d'images relatifs à cette racine, en .webp
 "depart": "seuil",
 "drapeaux": ["livre-rouge", "cle-etoile"],   // états de découverte gardés localement
 "lieux": [ {
   "id": "grande-salle", "nom": "…", "largeur": 2,   // nombre de plaques 16:9 jointes
   "lumiere": "…", "son": {"ambiance": "grande-salle", "note": "…"},
   "calques": [ {"id","fichier","zone","parallaxe","role","detourage"} ],
      // role : fond | avant-plan | balancier | oscillation | rotation | trajet | rideau | etat | sprite | pivot | derriere | lueur
      // detourage : fond-blanc (à détourer) | additif (fond noir, fusion « lighter »)
   "points": [ … ],          // points chauds, voir ci-dessous
   "animations": [ {"type","zone", …paramètres, "calque"?, "note"} ],
   "recoins": [ {"id","nom","fichier","depuis":zone, "points":[…]} ]
 } ],
 "modules": { "lave": {"ouvre":"lave","lieu":"grande-salle","nom":"…","diorama":false}, "futur:blob": {…} },
 "porteMysterieuse": {"lieu":"passage","serrures":[…],"ouvertes":[],"derriere":[]},
 "interface": {"plan":"ui/ui-plan.webp", …}, "planBoutique": {"grenier":zone, …}
}
```

**Points chauds** (`points[]`) — quand deux zones se chevauchent, la plus petite l'emporte (un module posé sur une table gagne sur le recoin de la table) :
- `lien` : `{cible, zone, fleche (gauche|droite|haut|bas|porte), transition}`.
- `secret` : un lien avec `condition` (le drapeau qu'il faut avoir) ; tant qu'il manque, le point est inerte.
- `recoin` : `{cible: id du recoin, zone}`, zoom animé de `zone` vers l'image du recoin.
- `detail` : `{zone, reaction: {anim, son?}, note|bulle}`. `anim` reprend un type d'animation appliqué sur place (ou au calque de même zone). `bulle` est un texte facultatif très court.
- `secret-declencheur` (dans un recoin) : pose un `drapeau`.
- `module` / `porte` : `{module, ouvre, zone, objet: {endormi, eveille, chiffon?}, images: {interieur, maquette?}, diorama, appel: {anim, periode, note}, entree: {crochet, etapes[]}, retour: {etapes[]}, resteEveille}`.
  - `ouvre` : `lave`, `nimbus#egide`, `resonance#lumiere`, `resonance#sillage`…
  - `crochet` : le nom de la transition sur mesure ; sans crochet, les `etapes` génériques suffisent.
- `futur` : `{module: "futur:<id>", zone, objet: {endormi, reaction?}, reaction: {anim, retour (s), note}, sceau, diorama, entreeFuture}`. Pas d'ouverture.

**Étapes d'entrée et de retour**, jouées dans l'ordre :

| Étape | Paramètres | Effet |
|---|---|---|
| `zoom` | `echelle`, `duree` | la caméra s'approche de l'objet |
| `dezoom` | `duree` | retour au cadrage du lieu |
| `geste` | `type` (secouer, tourner, frotter, glisser-haut, glisser-bas), `attenteMax` | invite à un geste ; sans geste ni toucher, l'étape se fait seule après `attenteMax` |
| `etat` | `eveille` / `endormi`, `duree` | fondu entre images de l'objet |
| `anim` | `type`, `calque?`, `duree`, … | animation locale (rotation, trajet, bulles, ondes, flocons, trace, respiration, sprite) |
| `son` | identifiant | son court |
| `teinte` | `couleur`, `force`, `duree` | teinte toute la pièce (lumière de l'objet) |
| `voile` | `couleur`, `duree` | éclair plein écran |
| `iris` | `sens` (ferme/ouvre), `duree` | masque circulaire |
| `masque` | `forme` (casque…), `sens?`, `duree` | cadre en forme d'objet (hublot de casque) |
| `plongee` | `image` (interieur/maquette), `deformation?` (verre, chaleur, tunnel, iris, eau, encre, goutte, mise-au-point, cadre-scene), `passage?` (peint-maquette), `duree` | zoom fondu dans l'image donnée, avec la déformation de la matière traversée |
| `sortie` | mêmes clés | plongée à l'envers |
| `ouvrir` | `true` | ouvre le module plein écran |

**Types d'animation** (`animations[].type` et `reaction.anim`) :
- **Particules et lumière** : `poussiere`, `rai`, `flamme`, `lueur` (rayon, couleur, vacillement, respiration), `scintillement`, `etincelles`, `bulles`, `vapeur`, `pluie`, `gouttes`, `ondulation` (gouttes, caustiques), `brume`, `ciel` (étoiles, filantes, nuages, éclairs), `flocons`, `lucioles`, `yeux` (paires, période), `reflet`, `ondes`, `trace`.
- **Mouvements de calques** : `balancier` (pivot, amplitude en degrés, période), `oscillation` (axe, amplitude, période, salves), `rotation` (pivot, vitesse en degrés par seconde), `trajet` (chemin de points, période), `respiration`, `rideau`, `tic` (aiguilles par pas).
- **Changements d'état** : `etat` (image alternative), `sprite` (feuille d'images ou petite séquence), `pivot` (rotation 3D d'un calque, bibliothèque), `clignement`, `regard` (suit le doigt).
- **Autres** : `zoom` (petit zoom dans un recoin), `aucun` (son seul).

Un type inconnu du moteur se replie sur une petite pulsation de l'objet et un scintillement : on peut enrichir le vocabulaire sans casser les scènes.
