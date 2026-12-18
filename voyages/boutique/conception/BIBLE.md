# Bible de la boutique de Voyages

*Document de conception. La source unique est `conception/outils/` : `fabriquer.py` régénère ce fichier, `SCENES.json` et `FILE-boutique.md` à partir des données (`lieux1-3.py`, `modules.py`, `charte.py`). Une correction se fait dans les données, puis on relance `python3 outils/fabriquer.py`.*

En chiffres : 12 lieux, 33 objets de modules (11 livrés, 3 portes, 19 endormis), 401 détails décrits dans les lieux, plus les points des recoins, et 177 images dans la file.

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


## 9. Les lieux, un par un


### 9.1 La rue et la vitrine (`seuil`)

Le trottoir mouillé devant la boutique, au crépuscule, sous une pluie fine.

- **Plaques** : `se-plaque.png` (16:9).
- **Lumière** : Crépuscule bleu froid dehors ; deux taches chaudes : la vitrine (dorée, la plus forte) et le réverbère (jaune vert). Reflets dorés dans les flaques.
- **Son** : Pluie fine sur le zinc, gouttière qui goutte, un tram lointain, une cloche d'église étouffée, la porte qui tinte à l'entrée ; tout s'assourdit quand on entre.
- **Calques** : fond — ciel et toits (plaque) ; plans intermédiaires — façade, vitrines, porte (plaque) ; avant-plan — enseigne qui se balance, réverbère, gouttes de pluie sur l'écran (rare) ; animé — pluie, flaques, fumée des cheminées, flamme du réverbère, reflets des vitrines, nuages qui dérivent.
- **Ce qui bouge** : pluie fine en traits obliques, plus visible dans la lumière de la vitrine et du réverbère (`pluie`) ; anneaux de gouttes dans les flaques, reflet doré qui tremble (`ondulation`) ; fumée de cheminée qui s'étire (`vapeur`) ; seconde fumée (`vapeur`) ; flamme du réverbère (`lueur`) ; reflet qui glisse sur la vitrine (`reflet`) ; la gouttière goutte dans une flaque (`gouttes`) ; nuages qui dérivent, premières étoiles (`ciel`).
- **Navigation** : → `grande-salle` : pousser la porte : clochette, la caméra entre et la chaleur monte (*porte-clochette*).
- **Recoins** : **La vitrine** (`se-recoin-vitrine.png`) ; **La vitrine des automates** (`se-recoin-automates.png`).
- **Modules ici** : Le kaléidoscope de la vitrine *(endormi)*, Les étourneaux de fer-blanc *(endormi)*.

**Détails (26)** — ✋ = réagit au toucher (animation, son) :

- Imposte en vitrail en rosace au-dessus de la porte — *plaque* · ✋ scintillement, son tintement-verre
- Enseigne de fer forgé en clé et croissant de lune, qui grince au vent — *calque se-enseigne* · ✋ balancier, son grincement
- Petites chouettes sculptées dans les montants de la devanture ; l'une a les yeux ouverts — *plaque* · ✋ clignement, son hulotte
- Sonnette à tirette en laiton avec une poignée en forme de main — *plaque* · ✋ oscillation, son sonnette
- Heurtoir de bronze en forme de poisson qui se mord la queue — *plaque* · ✋ oscillation, son heurtoir
- Paillasson de coco usé, un coin retourné : une clé minuscule dessous — *plaque* · ✋ etat, son cle
- Pancarte de bois accrochée à la porte (le moteur y écrit « Ouvert, même la nuit ») — *plaque* · ✋ oscillation, son bois
- Fumée des cheminées qui s'enroule en spirale de temps en temps — *moteur*
- Une girouette en forme de comète sur le toit — *plaque* · ✋ rotation, son girouette
- Un chat de pierre sur le rebord du toit (statue) — *plaque*
- Bouche d'égout ronde ornée d'une rose des vents — *plaque* · ✋ vapeur, son gargouillis
- Une affiche déchirée sur le mur voisin, illisible, montrant une montgolfière — *plaque*
- Flaques qui reflètent la vitrine dorée et frémissent sous la pluie — *moteur*
- Une bicyclette de livreur ancienne appuyée au mur, panier plein de paquets ficelés — *plaque* · ✋ oscillation, son sonnette-velo
- Boîte aux lettres de fonte en forme de bouche de lion (fermée) — *plaque* · ✋ clignement, son papier
- Pot de géranium sur l'appui de la vitrine, une fleur bleue impossible au milieu des rouges — *plaque*
- Une lanterne de papier oubliée sur le pavé, encore tiède — *plaque* · ✋ lueur, son froissement
- Une silhouette d'étourneau passe parfois devant la lune — *moteur*
- Numéro de rue remplacé par une petite spirale de laiton — *plaque*
- Grille d'aération de cave au ras du trottoir d'où monte une lueur turquoise — *plaque* · ✋ lueur, son bulles
- Gouttière de zinc avec une gargouille minuscule au coude — *plaque* · ✋ gouttes, son goutte
- Train de laiton qui fait le tour de la vitrine — *recoin se-vitrine*
- Œuf de pierre veiné d'or dans un nid de paille, qui se fendille d'un cheveu au toucher — *recoin se-vitrine*
- Chaussure ailée de bronze (clin d'œil mythologique) — *recoin se-vitrine*
- Éléphant mécanique portant une horloge sur son dos — *recoin se-vitrine-d*
- Magicien automate qui soulève son chapeau : rien dessous, puis une étoile — *recoin se-vitrine-d*

### 9.2 La grande salle des curiosités (`grande-salle`)

Le cœur de la boutique : comptoir, cheminée, mur de tiroirs, crocodile au plafond. Tout part d'ici.

- **Plaques** : `gs-plaque-g.png`, `gs-plaque-d.png` (panorama 32:9, deux plaques jointes derrière une colonne).
- **Lumière** : Chaude et dorée : lustre à bougies, lampe à huile du comptoir, braises de la cheminée ; ombres bleu-vert dans les hauteurs et sous les tiroirs ; lueur bleue par le rideau de perles (ménagerie) et verte par la porte dépolie (rien encore). Objets éveillés : la cheminée allumée réchauffe toute la moitié gauche, la lampe à lave teinte le comptoir d'orange.
- **Son** : Grand tic-tac grave de l'horloge, crépitement doux des braises, grincement des chaînes du crocodile, carillon lointain de coucous à l'étage, pluie très étouffée. Chaque tiroir a son grincement.
- **Calques** : fond — deux plaques jointes par une colonne de fonte (32:9) ; plans intermédiaires — découpes : crocodile, lustre, sablier, lampe à lave, soufflet ; avant-plan — la colonne de fonte avec lierre et lanterne (parallaxe forte), une fougère en pot ; animé — braises et flammes, bougies du lustre, poussière dans les rais de la vitrine, balancier de l'horloge, crocodile qui se balance, tiroirs.
- **Ce qui bouge** : lumière bleue de la vitrine (`rai`) ; poussière dorée en suspension (`poussiere`) ; braises (endormi) / grand feu (éveillé) (`lueur`) ; bougies du lustre (`flamme`) ; balancier de l'horloge (`balancier`) ; le crocodile se balance à peine (`balancier`) ; le lustre oscille (`balancier`) ; reflet sur les vitrines bombées (`reflet`) ; lueur bleue derrière le rideau de perles (`lueur`) ; une paire d'yeux dans les poutres (une chouette empaillée ? non : on ne sait pas) (`yeux`).
- **Navigation** : → `seuil` : retour dans la rue par la vitrine (*fondu*) ; → `jouets` : passer sous l'arche des jouets (*travelling*) ; → `escalier` : monter l'escalier en colimaçon (*travelling*) ; → `menagerie` : écarter le rideau de perles : cliquetis, lumière bleue (*rideau-perles*) ; → `reserve` : la porte dépolie derrière le comptoir (*fondu*).
- **Recoins** : **Le mur de tiroirs** (`gs-recoin-tiroirs.png`) ; **Les vitrines bombées** (`gs-recoin-vitrines.png`) ; **Le manteau de la cheminée** (`gs-recoin-cheminee.png`) ; **Le comptoir** (`gs-recoin-comptoir.png`) ; **L'horloge de parquet** (`gs-recoin-horloge.png`).
- **Modules ici** : La lampe à lave du comptoir, La cheminée aux salamandres, Le grand sablier *(diorama)*.

**Détails (44)** — ✋ = réagit au toucher (animation, son) :

- Crocodile naturalisé suspendu par des chaînes ; au toucher il ouvre la gueule et une ampoule s'allume dedans — *calque gs-crocodile* · ✋ etat, son grincement
- Lustre à pampilles : au toucher les pampilles tintent et les bougies vacillent — *calque gs-lustre* · ✋ balancier, son pampilles
- Bille de verre où tourne une galaxie miniature — *recoin gs-tiroirs*
- Tiroir vide d'où l'on entend respirer quelque chose de petit et content — *recoin gs-tiroirs*
- Poignées de tiroirs toutes différentes : main, coquillage, clé, poisson — *recoin gs-tiroirs*
- Plumes de paon qui s'envolent quand on ouvre — *recoin gs-tiroirs*
- Boussole sans aiguille qui indique pourtant toujours le laboratoire caché — *recoin gs-tiroirs*
- Crâne de narval et sa défense en spirale — *recoin gs-vitrines*
- Œil de verre qui suit le doigt — *recoin gs-vitrines*
- Météorite polie où brille une veine verte — *recoin gs-vitrines*
- Ammonite géante en spirale dorée — *recoin gs-vitrines*
- Main de bois articulée qui pianote d'impatience — *recoin gs-vitrines*
- Bateau en bouteille qui tangue tout seul — *recoin gs-cheminee*
- Pendule dont le balancier est une petite lune — *recoin gs-cheminee*
- Cadres vides qui se remplissent un instant d'un paysage au toucher — *recoin gs-cheminee*
- Nautile, chandelier et coupe de marrons chauds — *recoin gs-cheminee*
- Caisse enregistreuse : le tiroir s'ouvre sur des boutons, une dent et un ticket de manège — *recoin gs-comptoir*
- Bocaux de bonbons en forme d'yeux, d'étoiles et de petits os — *recoin gs-comptoir*
- Boîte de cigares pleine de clés (dont une à sept dents : celle de la porte d'en bas ? non) — *recoin gs-comptoir*
- Chat porte-bonheur de céramique qui lève la patte — *recoin gs-comptoir*
- Registre de cuir qui s'entrouvre : pages couvertes de petits dessins d'objets — *recoin gs-comptoir*
- Horloge sans chiffres aux aiguilles de serpent et de flèche ; un hibou de bois sort à chaque heure réelle — *recoin gs-horloge*
- Chenets en salamandres de fonte dont les yeux rougeoient quand le feu est éveillé — *plaque* · ✋ lueur, son aucun
- Globe terrestre ancien sur pied, avec des continents inconnus — *plaque* · ✋ rotation, son globe
- Tapis persan usé où l'on devine un chemin vers la cheminée — *plaque*
- Porte au verre dépoli derrière le comptoir, une ombre passe parfois derrière — *plaque* · ✋ ombre, son pas
- Rideau de perles de verre et de coquillages vers l'alcôve bleue — *plaque* · ✋ oscillation, son perles
- Escalier en colimaçon de fonte ; une marche grince toujours — *plaque*
- Plantes vertes en pots dépareillés, une qui tourne ses feuilles vers toi — *plaque* · ✋ oscillation, son froissement
- Parapluie dans un porte-parapluie en patte d'éléphant de bois (sculpture) — *plaque*
- Planche de papillons au mur ; un manque, son épingle est restée — *plaque*
- Bocal de vers luisants éteint sur une étagère haute — *plaque*
- Une bouée de sauvetage sans nom accrochée au mur — *plaque*
- Une hélice d'avion en bois au-dessus de l'arche — *plaque*
- Une tête de cerf de bois sculpté qui porte une écharpe tricotée — *plaque*
- Pile de cartes géographiques roulées dans un tonneau — *plaque* · ✋ oscillation, son papier
- Une malle de voyage couverte d'étiquettes sans texte, en guise de table — *plaque*
- Un chapeau melon posé sur la caisse — *plaque*
- Fougère au premier plan qui frémit quand on fait glisser la vue — *calque gs-fougere*
- Poussière dorée dans le rai de la vitrine — *moteur*
- Yeux qui clignent tout en haut dans les poutres, une fois de temps en temps — *moteur*
- Sablier, lampe à lave et cheminée : trois objets qui attendent (voir modules) — *plaque*
- Une plume d'autruche dans un vase, qui chatouille le crocodile — *plaque*
- Un téléphone mural à manivelle (sonne parfois, personne au bout : juste la mer) — *plaque* · ✋ oscillation, son telephone
- Une cage à oiseau vide, porte ouverte, une plume dans la mangeoire — *plaque*

### 9.3 Le rayon des jouets extraordinaires (`jouets`)

Étagères jusqu'au plafond, un train qui fait le tour de la pièce en hauteur, un cheval à bascule, des marionnettes, un stand de tir bâché.

- **Plaques** : `jo-plaque.png` (16:9).
- **Lumière** : Dorée et joueuse : guirlande d'ampoules anciennes le long du rail du train, lampe d'opaline verte sur le guéridon, lune bleue par la fenêtre ronde. Plus sombre dans les hauteurs où pendent les marionnettes.
- **Son** : Mécaniques douces : tic-tic de jouets qu'on remonte, petit sifflet du train qui passe, boîte à musique lointaine qui joue faux, un rire d'automate très bref, toupie qui ronronne.
- **Calques** : fond — étagères et murs (plaque) ; plans intermédiaires — cheval à bascule, marionnettes, cerf-volant, maison de poupée ; avant-plan — ballon dirigeable jouet qui flotte, petits soldats au sol ; animé — train qui fait le tour en hauteur, dirigeable, marionnettes qui se balancent, toupie, guirlande qui scintille.
- **Ce qui bouge** : le train fait le tour de la pièce en hauteur (sort à droite, revient à gauche) (`trajet`) ; dirigeable qui flotte en boucle lente (`trajet`) ; marionnettes (`balancier`) ; cerf-volant qui ondule (`oscillation`) ; guirlande d'ampoules (`scintillement`) ; lampe d'opaline (`lueur`) ; poussière dans la lumière de lune (`poussiere`).
- **Navigation** : → `grande-salle` : retour à la grande salle (*travelling*).
- **Recoins** : **L'étagère des jeux** (`jo-recoin-etagere.png`) ; **La maison de poupée** (`jo-recoin-maison.png`) ; **Le champ de bataille du parquet** (`jo-recoin-soldats.png`).
- **Modules ici** : La caisse de fusées *(diorama)*, Le stand de tir forain *(endormi)*, La machine à bulles *(endormi)*.

**Détails (41)** — ✋ = réagit au toucher (animation, son) :

- Train de fer-blanc qui fait le tour de la pièce en hauteur ; au toucher il siffle et accélère — *calque jo-train* · ✋ trajet, son sifflet
- Cheval à bascule pommelé qui se balance au toucher (et hennit doucement) — *calque jo-cheval* · ✋ balancier, son hennissement
- Cerf-volant dragon dont les rubans ondulent — *calque jo-cerf-volant* · ✋ oscillation, son papier
- Squelette, chevalier et sorcière à fils qui dansent au toucher — *calque jo-marionnettes* · ✋ balancier, son grelots
- Dirigeable jouet qui flotte en rond — *calque jo-dirigeable* · ✋ trajet, son helice
- Toupie qui se met à tourner au toucher et trace une spirale — *calque jo-toupie* · ✋ rotation, son toupie
- Vieux jeu de jungle à tambours qui battent tout seuls (hommage, sans nom) — *recoin jo-etagere*
- Singe automate à cymbales — *recoin jo-etagere*
- Diable en boîte qui jaillit — *recoin jo-etagere*
- Robot de fer-blanc à clé qui fait trois pas — *recoin jo-etagere*
- Boule noire de divination qui répond par un dessin (soleil, nuage, point d'interrogation) — *recoin jo-etagere*
- Cube à facettes colorées qui se mélange tout seul — *recoin jo-etagere*
- Maison de poupée dont les lampes s'allument une à une — *recoin jo-maison*
- Dans le salon de la maison, une maquette de la boutique (mise en abyme) — *recoin jo-maison*
- Casseroles de cuivre minuscules qui fument — *recoin jo-maison*
- Petits soldats renversés, un seul debout qui salue — *recoin jo-soldats*
- Dragon de bois articulé qui crache une étincelle — *recoin jo-soldats*
- Billes de verre qui roulent vers le stand de tir — *recoin jo-soldats*
- Poupées de chiffon sans visage alignées, une tourne la tête quand on regarde ailleurs — *plaque*
- Ours en peluche râpé avec un bouton à l'oreille (un seul) — *plaque* · ✋ oscillation, son grognement-doux
- Quilles de bois peintes en petits rois — *plaque*
- Un vélocipède miniature à grande roue — *plaque*
- Un théâtre de marionnettes à gaine, rideau fermé — *plaque* · ✋ rideau, son rires
- Une lanterne magique de laiton à côté de plaques de verre peintes — *plaque*
- Un zootrope sur une étagère : au toucher, un cheval galope dedans — *plaque* · ✋ rotation, son cliquetis
- Une boule de neige minuscule (pas celle du grenier : celle-ci ne contient qu'un bonhomme de neige qui dort) — *plaque*
- Un kazoo, un sifflet à coulisse et une crécelle dans un panier — *plaque* · ✋ oscillation, son crecelle
- Des cerceaux appuyés au mur — *plaque*
- Un tambour de fanfare avec ses baguettes — *plaque* · ✋ oscillation, son tambour
- Une poupée russe ouverte : la dernière manque — *plaque*
- Une fusée de fer-blanc des années 1950 pointée vers la fenêtre ronde — *plaque*
- Un robot géant en carton, sa tête est une boîte à chaussures — *plaque*
- Une boîte de jeu de l'oie en spirale (sans écritures) — *plaque*
- Un pantin de bois articulé qui fait le grand écart quand on tire sa ficelle — *plaque* · ✋ oscillation, son bois
- Des masques de carnaval en papier mâché (lion, lune, oiseau) — *plaque*
- Un circuit de billes en bois en zigzag le long du mur — *plaque* · ✋ trajet, son billes
- Une malle aux déguisements entrouverte : une queue de sirène en sequins dépasse — *plaque*
- Un ballon de cuir ancien lacé — *plaque*
- Une guirlande d'ampoules anciennes qui suit le rail du train — *plaque*
- Fenêtre ronde : la lune, et parfois un cerf-volant passe dehors — *plaque* · ✋ trajet, son vent
- Caisse étoilée et boîte d'allumettes géante (voir modules) — *plaque*
- Stand de tir forain sous sa bâche rayée (voir modules) — *plaque*
- Poussière bleutée dans la lumière de la fenêtre ronde — *moteur*

### 9.4 L'alcôve des bestioles et de la magie (`menagerie`)

Une alcôve bleu nuit derrière le rideau de perles : cages, terrariums, bocaux, accessoires de magicien, plafond étoilé peint.

- **Plaques** : `me-plaque.png` (16:9).
- **Lumière** : Bleu nuit, la seule pièce froide de la boutique : bougies dorées, phosphorescence turquoise des bocaux, lueur dorée sous le chiffon de la cage, plafond étoilé dont les étoiles scintillent à peine.
- **Son** : Petits bruits de bêtes invisibles : grattements, un pépiement, un ronron, un plouf dans un bocal ; carillon à vent de coquillages ; bougies qui grésillent ; parfois un « coucou » chuchoté dans une cage vide.
- **Calques** : fond — voûte étoilée et étagères (plaque) ; plans intermédiaires — cage du refuge, terrarium, fourmilière, boule de cristal, plante carnivore ; avant-plan — rideau de velours qui ondule (gauche et droite) ; animé — étoiles du plafond, bougies, yeux dans l'ombre des étagères, bulles des bocaux, fumée dans la boule de cristal, chiffon qui frémit.
- **Ce qui bouge** : étoiles peintes du plafond qui scintillent une à une (`ciel`) ; bougies (`flamme`) ; yeux qui clignent dans les cages du haut (`yeux`) ; bulles dans un bocal phosphorescent (`bulles`) ; boule de cristal (`lueur`) ; le rideau respire (`rideau`) ; la caisse grillagée tressaute de temps en temps (`oscillation`).
- **Navigation** : → `grande-salle` : retour par le rideau de perles (*rideau-perles*).
- **Recoins** : **L'étagère des bocaux** (`me-recoin-bocaux.png`) ; **La table de magie** (`me-recoin-magie.png`) ; **Les petites cages** (`me-recoin-cages.png`).
- **Modules ici** : Le terrarium à la toile, La cage sous le chiffon *(diorama)*, La fourmilière sous son drap *(endormi)*.

**Détails (40)** — ✋ = réagit au toucher (animation, son) :

- Plante carnivore qui se tourne vers ton doigt et claque de la mâchoire (pour rire) — *calque me-plante* · ✋ etat, son claquement
- Chapeau haut-de-forme : un foulard rouge en sort sans fin, puis un bouquet de fleurs de papier — *calque me-chapeau* · ✋ etat, son magie
- Caisse grillagée qui tressaute ; étiquette : « Ne pas mouiller. Ne jamais nourrir après minuit. » (texte posé par le moteur) — *calque me-caisse* · ✋ oscillation, son grattements
- Boule de cristal où la brume dessine un instant la silhouette d'un objet de la boutique pas encore trouvé — *calque me-boule* · ✋ lueur, son carillon
- Lourd rideau de velours qui ondule quand on fait glisser la vue — *calque me-rideau*
- Plume qui rougeoie comme une braise (on dit : de phénix) — *recoin me-bocaux*
- Mandragore qui pousse un petit cri puis ronfle — *recoin me-bocaux*
- Œuf tacheté qui toque de l'intérieur — *recoin me-bocaux*
- Graines bleues qui flottent vers le haut du bocal — *recoin me-bocaux*
- Mousse lumineuse qui s'éteint quand on la touche, et se rallume ailleurs — *recoin me-bocaux*
- Liquide turquoise phosphorescent plein de bulles — *recoin me-bocaux*
- Trois gobelets et une balle rouge qui se mélangent — *recoin me-magie*
- Anneaux chinois qui s'enlacent — *recoin me-magie*
- Cartes en éventail aux dos en spirale ; une se retourne : une lune — *recoin me-magie*
- Colombe d'origami qui s'envole — *recoin me-magie*
- Boîte à double fond (le fond est un ciel) — *recoin me-magie*
- Cage vide à la porte ouverte et traces de pas minuscules qui partent vers le rideau — *recoin me-cages*
- Balançoire minuscule qui bouge encore — *recoin me-cages*
- Nid tricoté en laine — *recoin me-cages*
- Plafond voûté peint de constellations dorées ; une constellation dessine une cage — *plaque* · ✋ scintillement, son aucun
- Carillon à vent de coquillages pendu à l'entrée — *plaque* · ✋ oscillation, son carillon-coquillages
- Bocal phosphorescent turquoise où montent des bulles — *plaque*
- Une cage à pagode ; un petit miroir dedans reflète un œil qui n'est pas le tien — *plaque* · ✋ regard, son aucun
- Panneau de bois en forme d'œil au-dessus des étagères (il cligne au toucher) — *plaque* · ✋ clignement, son aucun
- Bougies dans des chandeliers en forme de griffes — *plaque*
- Livres de magie empilés sous la table, un ruban de soie marque une page — *plaque*
- Squelette d'un petit animal imaginaire monté sous cloche (six pattes, ailes) — *plaque*
- Pot de terre étiqueté vierge où une plante sifflote — *plaque* · ✋ oscillation, son sifflotement
- Une lanterne de bronze en forme de poisson-lune — *plaque*
- Une longue-vue miniature pour observer les bestioles minuscules — *plaque*
- Des gants de fauconnier usés sur un clou — *plaque*
- Un aquarium vide aux algues séchées et à la rocaille en château — *plaque*
- Un balai de sorcière appuyé au mur, qui se soulève d'un pouce au toucher — *plaque* · ✋ oscillation, son vent
- Une baguette dans un étui de velours qui projette trois étincelles au toucher — *plaque* · ✋ etincelles, son magie
- Une bouteille de « larmes de licorne » nacrée (étiquette vierge) — *plaque*
- Un tapis de prière… pour chats (petit, rond, élimé) — *plaque*
- Grande toile de soie argentée dans le coin du plafond (voir le terrarium) — *plaque*
- Une clochette de bronze suspendue au-dessus des cages — *plaque*
- Une malle de voyage avec des trous d'aération en forme d'étoile — *plaque*
- Trois paires d'yeux qui clignent dans l'ombre des cages du haut — *moteur*
- Ronron très doux qui vient de sous le chiffon de la cage (voir modules) — *moteur*
- Fourmilière couverte d'un tissu noir sur le comptoir bas (voir modules) — *plaque*
- Grand terrarium à la toile perlée sur la table de gauche (voir modules) — *plaque*

### 9.5 L'escalier et le palier des horloges (`escalier`)

Un escalier de fonte en colimaçon : en haut la mezzanine puis la trappe du grenier, en bas la porte de la cave. Les murs sont couverts d'horloges.

- **Plaques** : `es-plaque.png` (16:9).
- **Lumière** : Un puits de lumière : lune bleue par la trappe du haut, dorée de la mezzanine, une lanterne près de la porte de cave ; reflets sur les dizaines de cadrans de verre.
- **Son** : Une forêt de tic-tac décalés qui, une fois par minute, tombent tous ensemble pendant une seconde (puis repartent) ; coucous à chaque heure réelle ; la marche qui grince ; courant d'air de la cave.
- **Calques** : fond — murs d'horloges (plaque) ; plans intermédiaires — escalier, balanciers, petit mannequin de bois ; avant-plan — rampe de fonte en très gros plan (parallaxe) ; animé — balanciers, aiguilles, coucous, ressort qui descend les marches, lumière de lune.
- **Ce qui bouge** : lune par la trappe (`rai`) ; poussière bleue (`poussiere`) ; trois balanciers décalés (`balancier`) ; aiguilles de plusieurs horloges qui avancent par pas (`tic`) ; lanterne de la porte de cave (`lueur`) ; reflets qui passent sur les cadrans (`reflet`).
- **Navigation** : → `grande-salle` : redescendre dans la grande salle (*travelling*) ; → `mezzanine` : monter à la mezzanine (*escalier*) ; → `grenier` : grimper par la trappe au grenier (*escalier*) ; → `cave` : ouvrir la porte cloutée et descendre à la cave (*descente*).
- **Recoins** : **Le mur des horloges** (`es-recoin-horloges.png`).
- **Modules ici** : Le petit mannequin de bois *(endormi)*.

**Détails (22)** — ✋ = réagit au toucher (animation, son) :

- Coucou de bois sculpté : un oiseau de bois sort au toucher et à chaque heure réelle — *calque es-coucou* · ✋ sprite, son coucou
- Trois balanciers soleil, lune, étoile, décalés — *calque es-balanciers*
- Ressort de laiton qui descend les marches une à une au toucher (clin d'œil) — *calque es-ressort* · ✋ trajet, son ressort
- Horloge dont les aiguilles tournent à l'envers — *recoin es-horloges*
- Montre molle qui coule sur le rebord (hommage à un peintre) — *recoin es-horloges*
- Horloge à eau qui glougloute — *recoin es-horloges*
- Horloge marine de laiton — *recoin es-horloges*
- Horloge dans un ventre de poisson — *recoin es-horloges*
- Une fois par minute, tous les tic-tac tombent ensemble pendant une seconde — *moteur*
- Portemanteau : un manteau a les poches pleines de marrons ; une écharpe trop longue descend jusqu'à la cave — *plaque* · ✋ oscillation, son tissu
- Un chapeau de magicien oublié sur le portemanteau, d'où dépasse une oreille de lapin en feutre — *plaque*
- Fenêtre ronde à vitrail en forme de roue d'engrenage — *plaque* · ✋ scintillement, son aucun
- Tapis d'escalier rouge tenu par des tringles de laiton, une tringle manque — *plaque*
- La marche qui grince (la cinquième) — *plaque* · ✋ aucun, son grincement
- Lanterne près de la porte de cave, un papillon de nuit de papier tourne autour — *plaque*
- Porte de cave cloutée, un judas en forme de poisson — *plaque*
- Dessins à la craie sur le mur près de la porte de cave : flèches, une spirale, une petite porte ronde — *plaque*
- Un parapluie retourné pendu au plafond, plein de petites horloges qui y sont tombées — *plaque*
- Une horloge-coucou d'où sort une grenouille de bois au lieu d'un oiseau — *plaque*
- Un baromètre en forme de maison suisse — *plaque*
- Une clé de remontage énorme accrochée à un clou — *plaque* · ✋ rotation, son cliquetis
- Trappe du grenier ouverte : une échelle de corde pend — *plaque* · ✋ oscillation, son corde
- Petit mannequin de bois assis sur la troisième marche (voir modules) — *plaque*

### 9.6 La mezzanine des livres et des sons (`mezzanine`)

Une galerie à balustrade au-dessus de la grande salle : bibliothèques jusqu'au plafond, gramophone, petit théâtre, harmonographe, grimoire enchaîné. Une des bibliothèques n'est pas tout à fait comme les autres.

- **Plaques** : `mz-plaque.png` (16:9).
- **Lumière** : Lampe de banquier verte et lampes à huile ; la lumière dorée du lustre de la grande salle monte par-dessus la balustrade ; reflets sur les dos des livres dorés ; derrière la bibliothèque secrète, une fine lueur verte filtre par les jointures (seulement avec « révéler »).
- **Son** : Pages qui tournent toutes seules, un craquement de reliure, un 78 tours très lointain, le brouhaha doux de la grande salle en bas (tic-tac, braises), un accord de harpe éolienne quand on passe près de la balustrade.
- **Calques** : fond — rayonnages (plaque) ; plans intermédiaires — gramophone, théâtre, harmonographe, grimoire, bibliothèque pivotante ; avant-plan — balustrade et lustre de la grande salle (parallaxe inverse : plus bas et plus lent) ; animé — pages qui volettent, plume qui écrit, lueur verte des jointures, poussière dans la lampe.
- **Ce qui bouge** : poussière dans la lampe verte (`poussiere`) ; lampe de banquier (`lueur`) ; fil de lumière verte aux jointures de la bibliothèque secrète (`lueur`) ; un livre s'envole d'une étagère et va se ranger ailleurs (`trajet`) ; le lustre de la grande salle, en contrebas (`lueur`).
- **Navigation** : → `escalier` : redescendre (*escalier*) ; → `labo` : tirer le livre rouge : la bibliothèque pivote (seulement une fois le livre trouvé) (*passage-secret*).
- **Recoins** : **Les rayonnages** (`mz-recoin-rayonnages.png`) ; **Par-dessus la balustrade** (`mz-recoin-balustrade.png`) ; **La bibliothèque étroite** (`mz-recoin-livre-rouge.png`).
- **Modules ici** : Le gramophone à pavillon, Le petit théâtre aux mille feux (porte de Lumière) *(diorama)*, L'harmonographe (porte de Sillage), Les instruments sous le drap *(endormi)*, Le grimoire des mètres carrés *(endormi)*.

**Détails (40)** — ✋ = réagit au toucher (animation, son) :

- Bibliothèque étroite qui pivote quand on tire le livre rouge (passage secret) — *calque mz-bibliotheque* · ✋ pivot, son mecanisme
- Livre rouge à spirale de laiton, traces de doigts dans la poussière — *recoin mz-bibliotheque*
- Livre qui respire en dormant — *recoin mz-rayonnages*
- Plume qui écrit seule de petits dessins — *recoin mz-rayonnages*
- Livre fermé par une ceinture et un cadenas, qui gronde — *recoin mz-rayonnages*
- Astrolabe de laiton — *recoin mz-rayonnages*
- Crâne de cristal où passe un arc-en-ciel — *recoin mz-rayonnages*
- Herbier débordant de fleurs séchées ; une fleur se rouvre au toucher — *recoin mz-rayonnages*
- Lunettes rondes oubliées : à travers elles, les livres ont des titres dessinés — *recoin mz-rayonnages*
- Lustre presque à portée de main ; souffler fait vaciller les bougies — *recoin mz-balustrade*
- Étoile peinte sur le dos du crocodile, visible seulement d'en haut — *recoin mz-balustrade*
- Un livre s'envole parfois et va se ranger ailleurs — *calque mz-livres-volants*
- Échelle sur rail qui glisse au toucher d'un bout à l'autre — *plaque* · ✋ trajet, son roulettes
- Fauteuil club de cuir craquelé, un plaid écossais et une tasse de thé encore fumante — *plaque* · ✋ vapeur, son aucun
- Lampe de banquier verte qu'on peut éteindre et rallumer — *plaque* · ✋ lueur, son interrupteur
- Partitions éparses sur le tapis ; une s'envole quand on passe — *plaque* · ✋ trajet, son papier
- Globe céleste de carton bleu étoilé — *plaque*
- Une mappemonde roulée qui se déroule toute seule au toucher — *plaque* · ✋ etat, son papier
- Un buste de plâtre coiffé d'un casque de scaphandrier miniature — *plaque*
- Une harpe éolienne dans l'encadrement de la balustrade, qui sonne au passage — *plaque* · ✋ aucun, son harpe-eolienne
- Pile de livres qui sert de pied à une table bancale — *plaque*
- Un marque-page en forme de queue de renard dépasse d'un livre — *plaque*
- Une lettre cachetée de cire coincée entre deux livres (jamais ouverte) — *plaque*
- Une loupe de lecture sur pied, qui grossit le motif du tapis en forêt — *plaque*
- Un métronome de bois qui se met en marche au toucher — *plaque* · ✋ balancier, son metronome
- Une boîte à musique en forme de petit piano — *plaque*
- Des cornets acoustiques anciens pendus à une patère — *plaque*
- Un diapason géant de laiton (qui vibre quand on le touche) — *plaque* · ✋ oscillation, son diapason
- Un violon sans cordes dans une vitrine, cordes de lumière au toucher — *plaque* · ✋ scintillement, son violon
- Une flûte de pan en bambou — *plaque*
- Disques de 78 tours rangés dans des pochettes de papier kraft sans inscription — *plaque*
- Un chat de bronze endormi sur une pile de livres (statue) — *plaque*
- Une horloge de table qui tourne au rythme du gramophone quand il joue — *plaque*
- Une toile d'araignée sur le lustre de la grande salle, visible d'ici — *plaque*
- Un sablier de lecture (trois minutes) posé sur l'accoudoir — *plaque* · ✋ rotation, son sable
- Tapis vert usé jusqu'à la corde devant le pupitre — *plaque*
- Fine lueur verte aux jointures de la bibliothèque étroite (avec « révéler ») — *moteur*
- Gramophone à pavillon, petit théâtre de papier, harmonographe, grimoire enchaîné, forme sous un drap (voir modules) — *plaque*
- Une boîte de bonbons à la menthe ouverte dans le fauteuil — *plaque*
- Un éventail de plumes de paon fermé — *plaque*
- Une carte du ciel épinglée au bout d'un rayonnage (sans écritures) — *plaque*

### 9.7 Le grenier-observatoire (`grenier`)

Sous la charpente, une grande lucarne ouverte sur la nuit étoilée : télescope, table de météo, machine à étincelles, drap tendu pour les ombres, malles.

- **Plaques** : `gr-plaque.png` (16:9).
- **Lumière** : Nuit : grand rectangle de lumière de lune bleu argent par la lucarne, Voie lactée ; lampe tempête dorée sur la table de météo ; étincelles bleues de la machine ; reflets sur le laiton du télescope.
- **Son** : Vent sur les tuiles, charpente qui craque, girouette du toit qui grince, chouette lointaine, un crépitement électrique faible (la machine à étincelles), et le silence profond du ciel quand on approche de la lucarne.
- **Calques** : fond — ciel étoilé derrière la lucarne (procédural, sous la plaque percée) puis charpente (plaque) ; plans intermédiaires — télescope, table de météo, machine à étincelles, système solaire suspendu, drap tendu ; avant-plan — poutre et toile d'araignée en avant-plan ; animé — étoiles qui scintillent, étoiles filantes, système solaire qui tourne, anémomètre, toile qui frémit, lampe.
- **Ce qui bouge** : ciel vivant dans la lucarne (sous la plaque) (`ciel`) ; lune par la lucarne (`rai`) ; les planètes tournent lentement (le moteur peut animer chaque planète si la découpe les sépare ; sinon une rotation douce du tout) (`rotation`) ; anémomètre qui tourne par rafales (`rotation`) ; lampe tempête (`lueur`) ; rosée de la toile (`scintillement`) ; poussière dans la lune (`poussiere`).
- **Navigation** : → `escalier` : redescendre par la trappe (*escalier*).
- **Recoins** : **La table de météo** (`gr-recoin-table.png`) ; **La malle aux souvenirs** (`gr-recoin-malle.png`) ; **Par la lucarne** (`gr-recoin-lucarne.png`).
- **Modules ici** : La boule à neige de la table de météo, La machine à étincelles et ses jouets (porte d'Égide) *(diorama)*, Le télescope de la lucarne, Le drap des ombres *(endormi)*, Le miroir des perspectives *(endormi)*.

**Détails (41)** — ✋ = réagit au toucher (animation, son) :

- Système solaire mécanique : au toucher il accélère et le soleil s'allume — *calque gr-orrery* · ✋ rotation, son engrenages
- Anémomètre qui tourne par rafales — *calque gr-anemometre*
- Grande toile perlée de rosée dans l'angle (vide : sa locataire est en bas, dans le terrarium) — *calque gr-toile*
- Baromètre dont l'aiguille tremble avant l'orage — *recoin gr-table*
- Verre de foudre (fulgurite) où court une étincelle — *recoin gr-table*
- Carnet de croquis de nuages ; les nuages dessinés bougent — *recoin gr-table*
- Flocons de neige sous verre qui ne fondent jamais — *recoin gr-table*
- Hygromètre à cheveu — *recoin gr-table*
- Cape de velours bleu nuit brodée d'étoiles — *recoin gr-malle*
- Casque et lunettes d'aviateur — *recoin gr-malle*
- Carte au trésor sans mots, une croix rouge vers la cave — *recoin gr-malle*
- Masque de plongée de cuivre (cousin du scaphandre de la cave) — *recoin gr-malle*
- Lettres ficelées jamais envoyées — *recoin gr-malle*
- Girouette-comète qui tourne vers la boutique — *recoin gr-lucarne*
- Toits et cheminées de la vieille ville sous la lune — *recoin gr-lucarne*
- Étoiles filantes dans la lucarne (rares : un vœu ?) — *moteur*
- Voie lactée qui scintille — *moteur*
- Mannequin de couture habillé d'une veste à boutons de laiton et d'un nœud papillon — *plaque* · ✋ oscillation, son tissu
- Hamac entre deux poutres où dort un livre ouvert — *plaque* · ✋ balancier, son corde
- Nids d'hirondelles vides sous la poutre — *plaque*
- Cerceaux et un vieux monocycle — *plaque*
- Lampe tempête sur la table, flamme qui danse — *plaque*
- Malles empilées couvertes d'étiquettes de voyage vierges — *plaque*
- Un fauteuil à bascule qui se balance seul quand le vent souffle — *plaque* · ✋ balancier, son grincement
- Une lunette de pirate en laiton abandonnée sur un tabouret — *plaque*
- Un globe lunaire de plâtre, cratères en relief — *plaque* · ✋ rotation, son aucun
- Une montgolfière miniature de papier suspendue à la charpente — *plaque* · ✋ oscillation, son aucun
- Des pots de confiture d'étoiles (paillettes dorées) — *plaque*
- Un vieux poste de radio à lampes, il capte des sons de l'espace au toucher — *plaque* · ✋ lueur, son radio-espace
- Une échelle qui monte vers rien (une trappe peinte au plafond) — *plaque*
- Des cartes postales de planètes punaisées (sans écritures) — *plaque*
- Une machine à écrire couverte d'une housse — *plaque*
- Un parapluie troué par où passent les étoiles — *plaque*
- Une caisse de bougies de toutes les couleurs — *plaque*
- Un cadran solaire posé à l'intérieur, absurde la nuit — *plaque*
- Des patins à roulettes de fer accrochés à un clou — *plaque*
- Un coffre de marin à corde tressée — *plaque*
- Une poutre gravée de petites marques de taille (sans chiffres) — *plaque*
- Des couvertures en patchwork pliées — *plaque*
- Une toile d'araignée sur le télescope : quelqu'un ne l'a pas utilisé depuis longtemps — *plaque*
- Télescope, boule à neige, machine à étincelles, drap tendu, miroir cylindrique (voir modules) — *plaque*
- Chouette lointaine dehors, deux fois — *moteur*

### 9.8 L'arrière-boutique (`reserve`)

Caisses clouées, meubles sous des draps, établi de restaurateur, un énorme coffret scellé ; au fond, la porte vitrée de la serre.

- **Plaques** : `re-plaque.png` (16:9).
- **Lumière** : Pénombre : deux lampes tempête dorées, lueur verte et bleue de la serre derrière la porte vitrée, rai de lune par une lucarne grillagée.
- **Son** : Bois qui travaille, paille qui craque, une caisse qui gratte de l'intérieur, le monte-charge qui cliquette, pluie sur la verrière de la serre au fond.
- **Calques** : fond — porte de la serre et étagères (plaque) ; plans intermédiaires — caisses, draps, coffret ; avant-plan — caisse qui bouge, drap qui flotte au premier plan ; animé — drap qui ondule comme un fantôme timide, caisse qui tressaute, lampes, poussière.
- **Ce qui bouge** : lueur de la serre (`lueur`) ; lampe tempête (`lueur`) ; le drap respire (`rideau`) ; la caisse tressaute (`oscillation`) ; poussière dans le rai de lune (`poussiere`).
- **Navigation** : → `grande-salle` : retour derrière le comptoir (*fondu*) ; → `serre` : pousser la porte vitrée de la serre (*fondu-vert*).
- **Recoins** : **L'établi du restaurateur** (`re-recoin-etabli.png`) ; **Les caisses arrivées** (`re-recoin-caisses.png`).
- **Modules ici** : Le coffret du petit chimiste *(endormi)*.

**Détails (21)** — ✋ = réagit au toucher (animation, son) :

- Fauteuil sous un drap qui ondule comme un fantôme timide ; au toucher il se soulève et retombe — *calque re-drap* · ✋ rideau, son souffle
- Caisse percée de trous qui tressaute et gratte — *calque re-caisse* · ✋ oscillation, son grattements
- Oiseau automate démonté dont les engrenages se remettent en place — *recoin re-etabli*
- Pots de feuille d'or et pinceaux fins — *recoin re-etabli*
- Corne de narval et hélice de laiton dans la paille — *recoin re-caisses*
- Bocal emballé qui chuchote — *recoin re-caisses*
- Monte-charge à grille de fer : au toucher il monte d'un étage et redescend vide — *plaque* · ✋ trajet, son monte-charge
- Malle-cabine debout, entrouverte : des cintres qui se balancent — *plaque* · ✋ balancier, son cintres
- Escabeau peint de toutes les couleurs — *plaque*
- Tonneau de pommes ; une pomme roule au toucher — *plaque* · ✋ trajet, son roule
- Étagères de métal pleines de boîtes numérotées par des dessins (lune, clé, poisson) — *plaque*
- Un balai et une pelle, et un petit tas de poussière d'or — *plaque*
- Des cordes enroulées et une poulie au plafond — *plaque*
- Lampes tempête dorées — *plaque*
- Un vieux coffre-fort à cadran sans chiffres (fermé, il cliquette) — *plaque* · ✋ rotation, son coffre-fort
- Une silhouette sous un drap qui ressemble à une girafe (c'est un portemanteau) — *plaque*
- Des tableaux retournés contre le mur, un cadre doré dépasse — *plaque*
- Un miroir couvert d'un drap ; au toucher le drap glisse : la pièce s'y reflète… sans toi — *plaque* · ✋ etat, son aucun
- Une affiche de cirque roulée (dessin d'éléphant seulement) — *plaque*
- Une lucarne grillagée par où entre un rai de lune — *plaque*
- Porte vitrée de la serre embuée, une main de buée dessinée dessus — *plaque* · ✋ scintillement, son aucun
- Coffret géant scellé de cire (voir modules) — *plaque*

### 9.9 La serre de l'arrière-cour (`serre`)

Une verrière victorienne de nuit, sous la pluie : fougères géantes, bassin aux nénuphars, chevalet de peintre, lanterne de lucioles éteinte.

- **Plaques** : `sr-plaque.png` (16:9).
- **Lumière** : Nuit verte et bleue : lune voilée par le toit de verre, reflets mouillés, une petite lampe à huile sur la table de rempotage ; reflets de l'eau du bassin sur les feuilles.
- **Son** : Pluie sur la verrière (le son le plus enveloppant de la boutique), gouttes qui tombent des feuilles dans le bassin, grenouille lointaine dehors, craquement de la fonte.
- **Calques** : fond — verrière et ciel (plaque) ; plans intermédiaires — bassin, chevalet, lanterne ; avant-plan — grandes feuilles au premier plan (parallaxe forte, gauche et droite) ; animé — pluie sur les vitres, gouttes, ondes du bassin, brume au sol, reflets d'eau sur les feuilles, feuilles qui bougent.
- **Ce qui bouge** : gouttes qui ruissellent sur les vitres (`pluie`) ; ondes du bassin et reflets (`ondulation`) ; brume au sol (`brume`) ; feuilles qui bougent (`oscillation`) ; gouttes qui tombent des feuilles dans le bassin (`gouttes`) ; lampe à huile (`lueur`).
- **Navigation** : → `reserve` : retour dans l'arrière-boutique (*fondu*).
- **Recoins** : **Le bassin** (`sr-recoin-bassin.png`) ; **La table de rempotage** (`sr-recoin-pots.png`).
- **Modules ici** : Le chevalet du martin-pêcheur, La lanterne des lucioles *(endormi)*.

**Détails (22)** — ✋ = réagit au toucher (animation, son) :

- Grandes feuilles au premier plan qui s'écartent quand on fait glisser la vue — *calque sr-feuilles-g*
- Lotus qui s'ouvre sur une lueur — *recoin sr-bassin*
- Bateau de papier qui fait le tour du bassin — *recoin sr-bassin*
- Billes de verre au fond de l'eau — *recoin sr-bassin*
- Plante en spirale qui suit le doigt — *recoin sr-pots*
- Pousse qui grandit d'un coup sous sa cloche — *recoin sr-pots*
- Sachets de graines sans mots, dessins de fleurs impossibles — *recoin sr-pots*
- Orchidée qui ressemble à un petit singe (elle existe vraiment) — *plaque*
- Arrosoir de cuivre qui verse une goutte au toucher — *plaque* · ✋ gouttes, son goutte
- Vitres embuées où apparaît un dessin d'étoile au toucher — *plaque* · ✋ scintillement, son aucun
- Une liane qui se déroule lentement du toit — *plaque* · ✋ oscillation, son aucun
- Un épouvantail miniature en paille dans un pot — *plaque*
- Une ruche de verre vide en forme de cloche — *plaque*
- Une fontaine murale en tête de lion qui crachote — *plaque* · ✋ gouttes, son glouglou
- Un banc de fonte couvert de mousse — *plaque*
- Allées de briques mouillées où brille la lune — *plaque*
- Un nichoir en forme de petite boutique (la même, en miniature) — *plaque*
- Une citrouille énorme, plus grosse qu'un enfant — *plaque*
- Un tuyau d'arrosage enroulé comme un serpent endormi — *plaque*
- Un cadran solaire couvert de lierre — *plaque*
- Brume au sol qui ondule quand on fait glisser la vue — *moteur*
- Pluie qui ruisselle sur la verrière — *moteur*
- Chevalet du martin-pêcheur et lanterne de lucioles (voir modules) — *plaque*

### 9.10 La cave voûtée (`cave`)

Pierre, tonneaux, bouteilles poussiéreuses, un grand hublot de laiton sur une eau noire, un long bassin de pierre, des champignons qui luisent.

- **Plaques** : `ca-plaque.png` (16:9).
- **Lumière** : Froide et humide : torches dorées, lueur bleue du hublot qui ondule sur la voûte, champignons phosphorescents verts, fil de lumière dorée tout au fond de l'escalier (la porte).
- **Son** : Gouttes qui tombent avec écho, eau lourde contre le hublot (sourde), torches qui claquent, chaudière qui craque en refroidissant, chant de baleine très lointain derrière le hublot (rare).
- **Calques** : fond — voûte et hublot (plaque) ; eau du hublot animée par le moteur (caustiques, particules) ; plans intermédiaires — scaphandre, tonneau aux champignons, bassin ; avant-plan — casier de bouteilles en avant-plan ; animé — caustiques bleues sur la voûte, torches, gouttes, particules dans le hublot, luminescence des champignons, ondes du bassin.
- **Ce qui bouge** : reflets d'eau bleus qui dansent sur la voûte (`ondulation`) ; particules et bulles derrière le hublot (`bulles`) ; torches (`flamme`) ; goutte de la voûte (`gouttes`) ; bassin de pierre (`ondulation`) ; fil de lumière dorée au fond de l'escalier (`lueur`).
- **Navigation** : → `escalier` : remonter (*escalier*) ; → `passage` : descendre l'escalier étroit vers la lueur dorée (*descente*).
- **Recoins** : **Le hublot** (`ca-recoin-hublot.png`) ; **Les tonneaux** (`ca-recoin-tonneaux.png`) ; **La chaudière** (`ca-recoin-chaudiere.png`).
- **Modules ici** : Le scaphandre devant le hublot, Le tonneau aux champignons *(endormi)*, Le bassin à vagues *(endormi)*.

**Détails (41)** — ✋ = réagit au toucher (animation, son) :

- Casier de bouteilles au premier plan ; une contient un message roulé — *calque ca-bouteilles*
- Lueur bleue qui passe derrière le hublot et s'arrête un instant devant toi — *recoin ca-hublot*
- Buée où l'on dessine du doigt — *recoin ca-hublot*
- Étoile de mer de bronze fixée au cadre du hublot — *recoin ca-hublot*
- Coffret à la croix rouge (celle de la carte du grenier), qui contient une clé en forme d'étoile — *recoin ca-tonneaux*
- Bouteille au message : un dessin de la porte ronde — *recoin ca-tonneaux*
- Pioche oubliée — *recoin ca-tonneaux*
- Chaudière qui soupire de vapeur — *recoin ca-chaudiere*
- Manomètres sans chiffres aux aiguilles qui sautent — *recoin ca-chaudiere*
- Seau de charbon et pelle — *recoin ca-chaudiere*
- Reflets d'eau bleus qui dansent sur la voûte — *moteur*
- Gouttes qui tombent avec écho — *moteur*
- Chant de baleine très lointain derrière le hublot (rare) — *moteur*
- Torches dans des anneaux de fer — *plaque* · ✋ flamme, son torche
- Toile d'araignée géante en coin de voûte, perlée — *plaque* · ✋ scintillement, son aucun
- Tuyaux de cuivre qui gargouillent au toucher — *plaque* · ✋ vapeur, son gargouillis
- Une ancre rouillée appuyée au mur — *plaque*
- Des jarres de terre scellées à la cire — *plaque*
- Des fromages ronds qui vieillissent sur une planche (une souris de bois sculpté en garde un) — *plaque*
- Une pompe à bras de fonte qui grince et crache un peu d'eau — *plaque* · ✋ gouttes, son pompe
- Une grille d'où monte une lueur turquoise (la même que dans la rue) — *plaque*
- Des marques de crue sur le mur, un petit dessin de poisson à chaque niveau — *plaque*
- Une lanterne de mineur suspendue — *plaque*
- Des sacs de pommes de terre qui germent de longues pousses blanches — *plaque*
- Un tableau noir avec des comptes de bouteilles (traits et dessins seulement) — *plaque*
- Une barque miniature sur le bassin de pierre — *plaque*
- Des racines qui percent la voûte — *plaque*
- Une chaîne qui pend du plafond ; on la tire : une cloche lointaine — *plaque* · ✋ oscillation, son cloche-lointaine
- Des pas mouillés qui vont du bassin au hublot — *plaque*
- Une bouée de liège accrochée — *plaque*
- Une malle de plongée ouverte : palmes de cuir, poids de plomb — *plaque*
- Un vieux puits couvert d'une planche, on entend la mer dedans — *plaque* · ✋ aucun, son mer
- Champignons phosphorescents qui s'allument quand on approche — *plaque*
- Un phonographe à cylindre cassé, couvert de mousse — *plaque*
- Des tessons de faïence bleue incrustés dans le mur, formant une vague — *plaque*
- Un banc de pierre couvert de mousse — *plaque*
- Des rails de wagonnet qui se perdent sous un mur — *plaque*
- Un rat de bois sculpté dans une poutre (le seul « rat » de la cave) — *plaque*
- Un vieux vélo de bois sans pédales — *plaque*
- Une lanterne sourde posée sur une marche — *plaque*
- Fil de lumière dorée tout au fond de l'escalier étroit — *plaque*
- Scaphandre devant le hublot, tonneau aux champignons, bassin de pierre (voir modules) — *plaque*

### 9.11 Le laboratoire caché (`labo`)

Derrière la bibliothèque pivotante, une salle ronde de tour : verrerie qui bouillonne, écrans à tubes, microscopes sous cloches, coin de cinéma de série Z.

- **Plaques** : `la-plaque.png` (16:9).
- **Lumière** : Vert et turquoise phosphorescents (bocaux, écrans) mêlés à la lumière dorée d'une lampe à huile ; éclairs blancs des bobines ; lune bleue par la baie. Quand on tire la grosse manette, tout clignote et vire au blanc une seconde.
- **Son** : Bouillonnements, ronflement électrique, bips des écrans, crépitement des bobines, orage lointain par la baie, une radio des années 50 qui grésille ; un rire de savant fou très bref et comique quand on tire la grosse manette.
- **Calques** : fond — baie en ogive et ciel d'orage (plaque), éclairs lointains ; plans intermédiaires — paillasse, écrans, microscopes, coin cinéma ; avant-plan — un bocal lumineux en avant-plan ; animé — bulles et vapeur de la verrerie, écrans qui scintillent, arcs électriques, éclairs dans la baie, squelette qui oscille, lueurs.
- **Ce qui bouge** : bouillonnement de la verrerie (`bulles`) ; vapeur verte (`vapeur`) ; écrans ronds qui tracent des courbes (`scintillement`) ; arc entre les sphères (`etincelles`) ; orage lointain par la baie (`ciel`) ; le squelette se dandine (`balancier`) ; halo vert de la paillasse (`lueur`) ; bocal à l'ampoule (`lueur`).
- **Navigation** : → `mezzanine` : redescendre le passage secret (*passage-secret*).
- **Recoins** : **La paillasse** (`la-recoin-paillasse.png`) ; **La console** (`la-recoin-console.png`) ; **L'étagère des spécimens** (`la-recoin-etagere.png`).
- **Modules ici** : Le flacon noir sous l'aimant *(endormi)*, Les microscopes sous cloches *(endormi)*, L'étagère des cultures *(endormi)*, Le coin du blob *(endormi)*, La cloche aux cristaux *(endormi)*.

**Détails (42)** — ✋ = réagit au toucher (animation, son) :

- Squelette au melon et à l'écharpe qui se dandine et claque des dents au toucher — *calque la-squelette* · ✋ balancier, son claquement-dents
- Bocal vert où flotte une ampoule allumée, qui grésille — *calque la-bocal* · ✋ lueur, son gresillement
- Arc électrique entre deux sphères, au toucher il zigzague — *calque la-arc* · ✋ etincelles, son arc
- Mélange qui fait un pouf de fumée rose en cœur — *recoin la-paillasse*
- Alambic de cuivre qui goutte un liquide doré — *recoin la-paillasse*
- Bec à flamme bleue — *recoin la-paillasse*
- Carnet de croquis de molécules et d'engrenages — *recoin la-paillasse*
- Lunettes de protection en cuir — *recoin la-paillasse*
- Grosse manette à poignée rouge : tout s'allume, petit rire de savant — *recoin la-console*
- Écrans ronds qui tracent des courbes — *recoin la-console*
- Voyants qui jouent une mélodie — *recoin la-console*
- Rubans perforés qui sortent tout seuls — *recoin la-console*
- Tentacule rose qui fait coucou — *recoin la-etagere*
- Méduse séchée qui s'illumine — *recoin la-etagere*
- Fleur de cristal — *recoin la-etagere*
- Cerveau de corail — *recoin la-etagere*
- Œufs en spirale — *recoin la-etagere*
- Éclairs dans la baie en ogive, orage lointain — *moteur*
- Écrans qui scintillent, verrerie qui bouillonne — *moteur*
- Tableau noir couvert de schémas sans lettres ; une craie dessine toute seule une spirale — *plaque* · ✋ sprite, son craie
- Bobine électrique haute comme un enfant — *plaque*
- Câble au plafond qui se balance avec une ampoule au bout — *plaque* · ✋ balancier, son aucun
- Une blouse blanche brûlée aux manches, pendue à un clou — *plaque*
- Un fauteuil de dentiste ancien transformé en fauteuil de pilotage — *plaque*
- Une horloge « atomique » faite d'un réveil et d'une passoire — *plaque*
- Un aspirateur rétro relié à un casque à antennes — *plaque*
- Une cage de Faraday où dort un réveil de fer-blanc — *plaque*
- Des lunettes à triple loupe sur le front d'un buste de plâtre — *plaque*
- Un robot de laboratoire inachevé, une seule main, qui tient une tasse — *plaque*
- Une pile de revues de science sans titres — *plaque*
- Une machine à coudre reliée à un éclair en bocal — *plaque*
- Un gros bouton rouge sous un couvercle (le moteur écrit « Ne pas appuyer ») ; on appuie : un drapeau « Bravo » sort — *plaque* · ✋ etat, son klaxon
- Des gants de caoutchouc jaunes qui sèchent sur une pince à linge — *plaque*
- Une plante grimpante qui pousse dans un tube de verre en spirale — *plaque*
- Un mobile de molécules en boules de bois — *plaque*
- Un portemanteau en forme de main — *plaque*
- Une seringue géante de décoration pleine d'eau colorée — *plaque*
- Un trou noir dans un bocal (une bille très noire qui avale la lumière autour) — *plaque* · ✋ lueur, son aucun
- Baie en ogive : la lune et, une fois, une soucoupe volante qui passe — *plaque* · ✋ trajet, son theremine
- Une radio des années 50 qui grésille une vieille chanson au toucher — *plaque* · ✋ lueur, son radio
- Une soucoupe volante en maquette pendue à un fil au-dessus du coin cinéma — *plaque*
- Des boîtes de films rondes empilées — *plaque*
- Microscopes, boîtes de cultures, aimant et liquide noir, cloche aux cristaux, coin cinéma du blob (voir modules) — *plaque*

### 9.12 Le couloir de la porte ronde (`passage`)

Sous la cave, un couloir de pierre très ancien éclairé de bocaux phosphorescents, qui finit sur une porte ronde scellée par sept serrures.

- **Plaques** : `pa-plaque.png` (16:9).
- **Lumière** : Bocaux bleu-vert le long du couloir et, au bout, le doré chaud qui passe par les jointures de la porte et pulse lentement comme une respiration : la seule lumière chaude du lieu, elle attire.
- **Son** : Silence presque total, gouttes lointaines, et derrière la porte un son étouffé qui change à chaque visite (vent dans des arbres, rumeur de marché, mer, mécanismes, musique de fête foraine) ; un battement lent quand on touche la porte.
- **Calques** : fond — porte et fond du couloir (plaque) ; plans intermédiaires — lueurs dorées des jointures (calque lumineux) ; avant-plan — racines (plaque) et poussière ; animé — lumière dorée qui respire, bocaux qui pulsent, poussière dorée devant la porte, racines qui frémissent.
- **Ce qui bouge** : la lumière de la porte respire (`respiration`) ; poussière dorée devant la porte (`poussiere`) ; bocaux phosphorescents (`lueur`).
- **Navigation** : → `cave` : remonter à la cave (*escalier*).
- **Recoins** : **Les sept serrures** (`pa-recoin-serrures.png`).

**Détails (21)** — ✋ = réagit au toucher (animation, son) :

- Sept serrures : étoile, lune, goutte, flamme, feuille, spirale, œil — *recoin pa-serrures*
- Poignée en main ouverte : on y pose la sienne, un battement lent répond — *recoin pa-serrures*
- Trou de serrure par lequel on entend un son différent à chaque visite — *recoin pa-serrures*
- Rosace d'engrenages qui tournera d'un cran à chaque serrure ouverte (plus tard) — *recoin pa-serrures*
- Lumière dorée qui respire par les jointures — *moteur*
- Poussière dorée devant la porte — *moteur*
- Empreintes de pas qui s'arrêtent devant la porte (et une petite paire qui semble en sortir) — *plaque*
- Paillasson usé jusqu'à la trame, un motif de spirale encore visible — *plaque*
- Racines qui percent la voûte et frémissent quand la porte respire — *plaque* · ✋ oscillation, son aucun
- Bocaux phosphorescents dans des niches, chacun d'une teinte un peu différente — *plaque* · ✋ lueur, son carillon
- Une niche vide où l'on devine qu'un bocal manque — *plaque*
- Sept petits dessins gravés dans la pierre qui répètent les serrures — *plaque*
- Une vieille chaise de bois devant la porte, comme pour attendre — *plaque*
- Une lanterne éteinte accrochée à côté de la porte — *plaque*
- Une clé rouillée, trop grande, qui n'entre dans aucune serrure — *plaque*
- Une ficelle tendue au ras du sol qui part sous la porte — *plaque* · ✋ oscillation, son aucun
- Des gouttes qui tombent d'une racine — *plaque*
- Le couloir est un peu plus long au retour qu'à l'aller (le moteur rallonge le travelling) — *plaque*
- Un cadran solaire gravé au mur, dont l'ombre bouge alors qu'il n'y a pas de soleil — *plaque*
- Des toiles d'araignée dorées par la lumière de la porte — *plaque*
- Une pierre du mur qui sonne creux — *plaque* · ✋ aucun, son creux

## 10. Mise en scène des modules

Chaque entrée commence par un léger zoom vers l'objet et finit par l'ouverture plein écran ; chaque retour refait le chemin à l'envers et laisse l'objet **éveillé** (allumé, ouvert, en marche) pour la suite de la visite. Les étapes exactes sont dans SCENES.json (`entree.etapes`, `retour.etapes`). Un geste (secouer, tourner, frotter, glisser) n'est jamais obligatoire : au bout de 2,5 s ou au toucher, l'animation se fait seule.


### 10.1 Les onze modules livrés et les trois portes


#### La lampe à lave du comptoir → `lave` (grande-salle)

- **Objet** : Une lampe à lave des années 1960 en verre fuselé sur socle de métal cuivré, posée sur le comptoir près de la caisse, avec une molette d'interrupteur.
- **Style** : Peinte (B) : le module est une matière réelle et lumineuse, la maquette n'apporterait rien.
- **Endormi / éveillé** : `mo-lave-endormi` / `mo-lave-eveille` ; intérieur `mo-lave-interieur`.
- **Appel** : Toutes les 25 à 40 s, une petite goutte de cire se détache du tas, monte de quelques millimètres et retombe ; reflet qui glisse sur le verre.
- **Entrée** : On tourne la molette (clic). Une lueur rouge-orange monte du socle, le comptoir puis toute la salle se teintent d'orange, la musique de salle baisse. La cire ondule, une grosse bulle se détache et monte ; la caméra la suit et plonge dans le verre (ondulation de lentille), fondu sur l'intérieur de la cire, puis le module.
- **Retour** : On ressort par le haut du verre (dézoom avec ondulation inverse). La lampe reste allumée tant qu'on est dans la boutique et réchauffe le comptoir.

#### La cheminée aux salamandres → `feu` (grande-salle)

- **Objet** : L'âtre de la grande cheminée de pierre, ses chenets en salamandres de fonte et le soufflet de cuir posé contre le chambranle.
- **Style** : Peinte (B) : les flammes doivent rester vraies et chaudes, comme le module.
- **Endormi / éveillé** : `mo-feu-endormi` / `mo-feu-eveille` ; intérieur `mo-feu-interieur`.
- **Appel** : Une braise s'avive, une étincelle monte et s'éteint ; un fil de fumée.
- **Entrée** : On touche le soufflet : il se gonfle et souffle trois fois (trois bouffées synchronisées au son). À chaque souffle les braises rougissent davantage, puis les flammes jaillissent ; les yeux des salamandres de fonte s'allument en rouge. La caméra avance dans l'âtre, les flammes montent de bas en haut jusqu'à envahir le cadre (voile de feu), puis le module.
- **Retour** : La caméra recule hors des flammes. Le feu reste flambant et fait vaciller une lumière orangée sur toute la moitié gauche de la salle.

#### Le grand sablier → `sable` (grande-salle) — diorama

- **Objet** : Un sablier haut comme un enfant sur un piédestal de marbre, monture de laiton et de bois sombre pivotante ; dans le bulbe du bas, le sable forme un petit désert de dunes en maquette.
- **Style** : Diorama (D) : le bulbe du bas contient un erg miniature ; on y plonge comme dans une maquette, et l'Archipel suspendu y flotte en petits rochers de liège.
- **Endormi / éveillé** : `mo-sable-endormi` / `mo-sable-eveille` ; maquette `mo-sable-maquette` (D) ; intérieur `mo-sable-interieur` (D).
- **Appel** : Un grain unique tombe parfois du col en scintillant, et une ride de dune se déplace dans le bulbe.
- **Entrée** : On fait pivoter le sablier (glisser vers le bas, ou toucher) : il tourne d'un demi-tour sur son axe de laiton, le sable commence à couler. La caméra suit le filet doré vers le bas, traverse le verre (reflet courbe) et on passe du peint à la maquette : l'erg miniature (D) apparaît, mise au point qui glisse du verre aux dunes, puis on descend à hauteur de dune et le module s'ouvre.
- **Retour** : On remonte le long du filet ; le sablier coule doucement tant qu'on reste, au rythme du temps passé dans le module.

#### La caisse de fusées → `artifice` (jouets) — diorama

- **Objet** : Une caisse de bois peinte d'étoiles posée sur un tabouret, avec une boîte d'allumettes géante. Sous son couvercle, une maquette d'étang de nuit avec ponton, village et rampes de lancement miniatures.
- **Style** : Diorama (D) : la caisse s'ouvre comme un théâtre de poche sur l'étang et la baie en maquette ; les feux partent de ce petit monde.
- **Endormi / éveillé** : `mo-artifice-endormi` / `mo-artifice-eveille` ; maquette `mo-artifice-maquette` (D) ; intérieur `mo-artifice-interieur` (D).
- **Appel** : La mèche crépite d'une seule étincelle ; une lueur dorée filtre sous le couvercle.
- **Entrée** : On frotte l'allumette (glisser) : flamme. La mèche crépite et court, le couvercle saute et s'ouvre sur l'étang en maquette (passage du peint au diorama). Une fusée part en sifflant ; la caméra la suit vers le haut, à travers le ciel de papier de la maquette qui devient vraie nuit, explosion en bouquet qui remplit l'écran, puis le module.
- **Retour** : Les étincelles retombent et deviennent la poussière dorée du rayon ; la caisse reste ouverte, un fil de fumée s'en échappe.

#### La boule à neige de la table de météo → `nimbus` (grenier)

- **Objet** : Une grosse boule à neige ancienne sur socle de bois tourné cerclé de laiton : dedans, des collines et, en suspension, un petit nuage d'orage.
- **Style** : Peinte (B) : le module est un ciel vrai et immense ; on veut l'échelle du réel dès la traversée du verre.
- **Endormi / éveillé** : `mo-nimbus-endormi` / `mo-nimbus-eveille` ; intérieur `mo-nimbus-interieur`.
- **Appel** : Toutes les 30 s, un minuscule éclair silencieux dans la boule, puis un grondement très faible.
- **Entrée** : On secoue : toucher, ou vraie secousse de l'appareil (accéléromètre). La neige tourbillonne, le nuage grossit et gronde. La caméra traverse le verre (reflet courbe qui s'étire), on se retrouve sous le nuage devenu immense ; un éclair blanc, et le module.
- **Retour** : On ressort par le verre ; la neige retombe lentement dans la boule.

#### La machine à étincelles et ses jouets (porte d'Égide) → `nimbus#egide` (grenier) — diorama

- **Objet** : Une machine électrostatique à deux disques de verre et sa manivelle, sur l'établi, entourée de neuf jouets de fer-blanc (canard, réveil, grille-pain, tirelire, robot, diable en boîte…) qui attendent l'orage.
- **Style** : Diorama (D) : la cour aux éclairs d'Égide est une nuit de ferrailleurs avec des jouets ; une maquette de tôle et de fer-blanc est son vestibule naturel.
- **Endormi / éveillé** : `mo-egide-endormi` / `mo-egide-eveille` ; maquette `mo-egide-maquette` (D) ; intérieur `mo-egide-interieur` (D).
- **Appel** : Une petite étincelle bleue claque entre les sphères ; le robot de fer-blanc tourne la tête.
- **Entrée** : On tourne la manivelle (geste circulaire, ou toucher) : les disques accélèrent en ronronnant, les étincelles grandissent, les jouets tremblent ; un arc éclatant jaillit entre les sphères, flash blanc-bleu. Dans le flash, l'établi devient la cour de ferraille en maquette (D) ; tonnerre, la caméra descend au ras du plancher mouillé, et l'espace Égide de Nimbus s'ouvre directement.
- **Retour** : Crépitement ; on remonte de la maquette à l'établi. Les jouets fument un peu, et l'un d'eux a changé de place.

#### Le télescope de la lucarne → `asteria` (grenier)

- **Objet** : Une grande lunette astronomique de laiton sur trépied de bois, devant la lucarne, capuchon de cuir sur l'objectif.
- **Style** : Peinte (B) : on va vers le vrai ciel.
- **Endormi / éveillé** : `mo-asteria-endormi` / `mo-asteria-eveille` ; intérieur `mo-asteria-interieur`.
- **Appel** : Une étoile filante traverse la lucarne et se reflète en éclair sur le laiton du tube.
- **Entrée** : On ôte le capuchon : il tombe et roule sur le plancher. Le tube se lève lentement vers le ciel. La caméra va à l'oculaire : un iris circulaire se referme sur l'oculaire, et dans ce rond les étoiles se rapprochent (zoom stellaire), puis le module.
- **Retour** : L'iris s'ouvre depuis l'oculaire ; la lunette reste pointée vers le ciel.

#### Le gramophone à pavillon → `resonance` (mezzanine)

- **Objet** : Un gramophone ancien à grand pavillon de laiton en fleur, sur un guéridon, disque noir et bras à aiguille relevé.
- **Style** : Peinte (B) : le module est son et lumière à l'échelle d'une salle.
- **Endormi / éveillé** : `mo-resonance-endormi` / `mo-resonance-eveille` ; intérieur `mo-resonance-interieur`.
- **Appel** : Le pavillon exhale de temps en temps un très léger anneau doré et trois notes grésillantes.
- **Entrée** : On pose le bras : le disque tourne, une musique de 78 tours grésille et monte, des anneaux dorés sortent du pavillon et passent sur la caméra. La caméra entre dans le pavillon ; sa spirale devient un tunnel doré et vert, au bout la salle de Résonance (espace Écouter).
- **Retour** : On ressort du pavillon à reculons ; le disque continue à tourner en silence.

#### Le petit théâtre aux mille feux (porte de Lumière) → `resonance#lumiere` (mezzanine) — diorama

- **Objet** : Un théâtre de papier ancien, rideau rouge, rampe de minuscules ampoules, sur une console de bois à manettes de laiton (un jeu d'orgue).
- **Style** : Diorama (D) : une scène de concert en maquette (projecteurs miniatures, foule de carton, écran du fond) ; la porte vers le studio Lumière est un théâtre-jouet.
- **Endormi / éveillé** : `mo-lumiere-endormi` / `mo-lumiere-eveille` ; maquette `mo-lumiere-maquette` (D) ; intérieur `mo-lumiere-interieur` (D).
- **Appel** : Un minuscule projecteur balaie le rideau d'un faisceau rose néon, puis s'éteint.
- **Entrée** : On pousse les manettes : elles montent une à une avec un clic, la rampe s'allume, le rideau se colore, puis s'ouvre ; des faisceaux balaient. On plonge dans la scène qui passe du papier peint à la maquette (D) et grandit jusqu'à ce que le cadre de scène devienne le bord de l'écran, puis l'espace Éclairer de Résonance.
- **Retour** : Le rideau se referme devant nous pendant qu'on recule.

#### L'harmonographe (porte de Sillage) → `resonance#sillage` (mezzanine)

- **Objet** : Un harmonographe de bois et de laiton : deux pendules qui font tracer à une plume des rosaces sur une feuille.
- **Style** : Peinte (B) : les visions sont abstraites et lumineuses.
- **Endormi / éveillé** : `mo-sillage-endormi` / `mo-sillage-eveille` ; intérieur `mo-sillage-interieur`.
- **Appel** : Un pendule frémit tout seul et la plume tremble au-dessus de la feuille.
- **Entrée** : On lâche les pendules : ils oscillent, la plume trace en encre dorée une rosace qui se met à luire et à danser. La caméra plonge vers la feuille, la rosace remplit l'écran et s'anime : on est dans les visions (identité de Sillage, vert sombre et doré).
- **Retour** : La rosace se fige et redevient encre sur papier ; les pendules ralentissent.

#### Le scaphandre devant le hublot → `abysses` (cave)

- **Objet** : Un casque de scaphandrier de cuivre et de laiton posé sur un portant de bois devant le grand hublot.
- **Style** : Peinte (B) : l'abîme doit être profond et vrai.
- **Endormi / éveillé** : `mo-abysses-endormi` / `mo-abysses-eveille` ; intérieur `mo-abysses-interieur`.
- **Appel** : Une lueur bleue de poisson-lanterne passe derrière le hublot du mur ; quelques bulles montent.
- **Entrée** : Le casque se lève et vient vers nous : on « met » le casque. Le cadre se rétrécit en hublot rond de laiton (vignette, buée sur les bords, souffle de respiration). On traverse le hublot du mur : eau, bulles qui montent, descente dans le bleu qui s'assombrit, puis le module.
- **Retour** : Remontée, bulles ; on ôte le casque (le masque s'élargit) et il retourne sur son portant.

#### Le chevalet du martin-pêcheur → `aquareve` (serre)

- **Objet** : Au bord du bassin, un chevalet de peintre, une boîte d'aquarelle, un bocal d'eau à pinceaux et, perché dessus, un martin-pêcheur automate de bois peint.
- **Style** : Peinte (B) : le module est lui-même une aquarelle ; la maquette casserait la matière du papier.
- **Endormi / éveillé** : `mo-aquareve-endormi` / `mo-aquareve-eveille` ; intérieur `mo-aquareve-interieur`.
- **Appel** : Le martin-pêcheur tourne la tête vers toi ; un reflet bleu passe sur ses plumes de bois.
- **Entrée** : Le martin-pêcheur plonge dans le bocal : éclaboussure, une goutte de bleu s'épanouit en volutes. La caméra entre dans les volutes de pigment qui se posent sur la page : le module s'ouvre sur sa première page.
- **Retour** : Les couleurs se rétractent en une goutte ; le martin-pêcheur ressort, s'ébroue et se perche à nouveau.

#### Le terrarium à la toile → `arachnofolies` (menagerie)

- **Objet** : Un grand terrarium de verre à monture de laiton, jardin de mousses et de fougères, une toile parfaite perlée de rosée. Aucune araignée visible dans la boutique.
- **Style** : Peinte (B) : on y entre par une goutte de rosée, à l'échelle macro, pas par une maquette.
- **Endormi / éveillé** : `mo-arachnofolies-endormi` / `mo-arachnofolies-eveille` ; intérieur `mo-arachnofolies-interieur`.
- **Appel** : Une goutte de rosée glisse le long d'un fil et la toile vibre légèrement (note de harpe très douce).
- **Entrée** : On touche la toile : elle vibre comme une harpe (une note), la rosée scintille. La caméra suit un fil de soie argenté jusqu'à une goutte qui grossit jusqu'à remplir l'écran ; à travers elle comme une lentille, le monde de la toile, puis le module.
- **Retour** : On ressort de la goutte, qui retombe d'un fil à l'autre.

#### La cage sous le chiffon → `refuge` (menagerie) — diorama

- **Objet** : Une cage à dôme de laiton recouverte d'un chiffon de velours bordeaux, sur l'étagère du milieu. Dessous, une maquette en coupe des deux villages (grès du désert, terriers de la forêt) et du Refuge.
- **Style** : Diorama (D) : le refuge est un petit monde habité ; sous le chiffon, la cage abrite les villages en maquette, comme une maison de poupée vivante.
- **Endormi / éveillé** : `mo-refuge-endormi` / `mo-refuge-eveille` ; maquette `mo-refuge-maquette` (D) ; intérieur `mo-refuge-interieur` (D).
- **Appel** : Le chiffon frémit, un petit bruit doux (gazouillis, ronron) ; la lueur dorée pulse dessous.
- **Entrée** : On soulève le chiffon (glisser vers le haut, ou toucher) : le velours glisse et se soulève, une lumière dorée chaude jaillit, on découvre les villages en maquette (passage du peint au diorama, mise au point qui glisse des barreaux aux maisons). La caméra passe entre deux barreaux et descend dans le village, puis le module.
- **Retour** : On remonte hors de la cage ; le chiffon retombe doucement, mais un coin reste relevé : on les a visités.

### 10.2 Les dix-neuf modules futurs, endormis

Tous portent le même signe discret : au toucher, après leur petite réaction, le sceau de cire à la lune endormie (`ui-sceau`) apparaît une seconde au-dessus de l'objet, avec un « chut » doux. Aucun ne s'ouvre. *(D)* = sa future entrée passera par une maquette.

| Module | Lieu | Objet endormi | Réaction au toucher | Entrée prévue plus tard |
|---|---|---|---|---|
| `futur:ferrofluide` | labo | **Le flacon noir sous l'aimant** — Un flacon de verre ancien scellé à la cire rouge, plein d'un liquide noir brillant comme du pétrole, posé sous un gros aimant en fer à cheval rouge et argent suspendu à une potence de laiton. | Le liquide se hérisse un instant en piquants vers l'aimant, puis s'affaisse ; petit son métallique. | On approche l'aimant du doigt, les piquants suivent, la caméra plonge entre les pointes. |
| `futur:microscopes` | labo | **Les microscopes sous cloches** — Trois microscopes anciens sous des cloches de verre poussiéreuses sur une table : un microscope droit de laiton, un microscope inversé noir et chrome, et un gros appareil à colonne des années 1950 avec un petit écran rond éteint. | La lampe d'un microscope clignote et l'écran rond du gros appareil s'allume en grisé flou, puis s'éteint. | On ôte une cloche, on se penche à l'oculaire : la lumière de la platine monte et on tombe dans une goutte d'eau. |
| `futur:chimiste` | reserve | **Le coffret du petit chimiste** — Un énorme coffret de bois verni cerclé de laiton, fermé et scellé de trois cachets de cire, avec des poignées de cuir, posé sur de la paille dans une caisse ouverte ; on devine aux interstices des fioles colorées. | Le couvercle se soulève d'un cheveu, une bouffée de fumée colorée s'échappe, « pop ». | On brise les cachets : le coffret se déplie en dizaines de tiroirs et d'étagères comme un escalier de verrerie. |
| `futur:moisissures` | labo | **L'étagère des cultures** — Une étagère de laboratoire avec des piles de boîtes de Petri en verre aux taches de moisissures colorées (bleues, vertes, orange, blanches veloutées), sous une lampe éteinte et un voile de gaze. | Une colonie grandit d'un cran en accéléré, puis se fige. | On allume la lampe chauffante : les jours défilent en accéléré, on plonge dans une boîte. |
| `futur:arcade` | jouets | **Le stand de tir forain** — Un stand de tir de fête foraine ancien en bois peint, couvert d'une bâche rayée rouge et crème, sous laquelle on devine des rangées de cibles de fer-blanc (canards, étoiles, pipes) et une petite carabine à bouchon posée devant. | La bâche se soulève d'un coin, un canard de fer-blanc bascule (clac) puis se relève. | On tire la bâche : le stand est une maquette de réactions en chaîne (dominos, billes, quilles) où l'on entre. *(D)* |
| `futur:mycelium` | cave | **Le tonneau aux champignons** — Un vieux tonneau debout couvert de champignons de toutes formes (petits chapeaux bruns, coraux blancs, champignons phosphorescents verts), recouvert d'une cloche de verre ébréchée, fils blancs de mycélium visibles sur le bois. | Les fils blancs luisent un instant comme un réseau qui s'allume, de proche en proche. | La lumière court dans les fils et nous entraîne sous l'écorce, dans le réseau. |
| `futur:fourmiliere` | menagerie | **La fourmilière sous son drap** — Une fourmilière d'observation ancienne entre deux plaques de verre dans un cadre de bois, recouverte d'un tissu noir dont un coin laisse voir des galeries dans la terre, posée sur un comptoir. | On soulève un coin du drap : galeries vides, un grain de sucre qui roule. | Le drap s'ôte : la fourmilière est une maquette en coupe (D) où l'on descend de chambre en chambre, puis vue de dessus. *(D)* |
| `futur:instruments` | mezzanine | **Les instruments sous le drap** — Une forme haute recouverte d'un drap blanc près d'une balustrade, d'où dépassent un pavillon de cuivre, une antenne de métal, une manivelle et des cordes. | Une note étrange (comme un thérémine) quand on approche le doigt ; le drap vibre. | Le drap s'envole : un orchestre d'instruments impossibles qui jouent quand on penche, secoue ou souffle sur l'appareil. |
| `futur:biotope` | mezzanine | **Le grimoire des mètres carrés** — Un énorme grimoire ancien relié de cuir vert mousse, fermé par un fermoir de laiton en forme de feuille et une chaîne fixée à un pupitre sculpté, des brins d'herbe et une petite fougère qui dépassent d'entre les pages. | Une page se soulève et une petite fougère pousse hors du livre puis se rétracte ; chant d'oiseau lointain. | Le grimoire s'ouvre : chaque page est un mètre carré en maquette pop-up (D) qu'on suit au fil des saisons. *(D)* |
| `futur:marche` | escalier | **Le petit mannequin de bois** — Un petit mannequin d'artiste articulé en bois clair, assis tout tassé sur une marche d'escalier, tête penchée, comme endormi, de minuscules traces de pas dessinées dans la poussière autour. | Il relève la tête, essaie de se lever, retombe assis. | Il se lève et nous guide dans une maquette de piste (D) où des générations de petits marcheurs apprennent à marcher. *(D)* |
| `futur:ombres` | grenier | **Le drap des ombres** — Un drap blanc tendu sur une corde à linge dans un grenier, avec derrière lui une lanterne éteinte posée sur une malle, et des silhouettes de papier noir découpé (lapin, oiseau, château, dragon) pincées sur la corde. | La lanterne s'allume un instant et une ombre de lapin bondit sur le drap. | Le drap devient un théâtre d'ombres en papier découpé (D) dans lequel on entre. *(D)* |
| `futur:perspectives` | grenier | **Le miroir des perspectives** — Un miroir cylindrique d'anamorphose en métal poli posé sur une feuille couverte de traînées de couleurs déformées, à côté d'une petite maquette de chambre trapézoïdale en bois. | Dans le miroir, l'image déformée se redresse un instant en papillon. | On entre dans le miroir : couloirs d'illusions, chambre où l'on rétrécit et grandit. |
| `futur:kaleidoscope` | seuil | **Le kaléidoscope de la vitrine** — Un grand kaléidoscope ancien de laiton et de cuir sur un trépied, pointé vers le haut, avec à côté un éclat de verre coloré posé sur un coussin de velours. | Le vitrail de l'imposte scintille et un reflet coloré tourne sur la vitrine. | On pose l'éclat dans le kaléidoscope et on regarde : il devient le vitrail d'une cathédrale qui s'élève autour de nous. |
| `futur:lucioles` | serre | **La lanterne des lucioles** — Une lanterne-bocal de verre ancien suspendue à un crochet de fonte, couvercle de liège percé de trous, éteinte, avec quelques brins d'herbe à l'intérieur. | Une seule lueur s'allume dedans, clignote trois fois, s'éteint. | On ôte le bouchon : les lueurs s'échappent et la serre devient une prairie de nuit. |
| `futur:vagues` | cave | **Le bassin à vagues** — L'extrémité d'un long bassin de pierre où se trouve une maquette de côte en plâtre peint (falaise, plage, petit port, phare minuscule), et à l'autre bout une pale de bois sur une manivelle. | Une petite vague part de la pale et vient lécher la maquette. | On tourne la manivelle : la caméra plonge au ras de l'eau de la maquette (D), on sculpte les fonds. *(D)* |
| `futur:bulles` | jouets | **La machine à bulles** — Une machine à bulles de cuivre et de laiton sur un guéridon, soufflet à pédale, roue à anneaux de toutes tailles, flacon d'eau savonneuse irisée, éteinte. | Une seule bulle irisée s'échappe, monte et éclate au plafond. | La machine souffle une bulle géante qui nous enveloppe. |
| `futur:blob` | labo | **Le coin du blob** — Un téléviseur des années 1950 éteint à écran bombé posé à côté d'un projecteur de cinéma et d'un bocal de laboratoire contenant une gelée rose translucide, couvercle tenu par des sangles et deux bandes adhésives en croix. | La gelée palpite et se colle à la paroi ; la télé grésille. | Le projecteur s'allume : on entre dans le décor en carton d'un film de série Z (D), maquette de ville et soucoupes à ficelles. *(D)* |
| `futur:cristallisation` | labo | **La cloche aux cristaux** — Une cloche de verre posée sur une coupelle de porcelaine où ont poussé des cristaux translucides bleus et violets en aiguilles et en cubes, une petite lampe éteinte dessous. | Un cristal pousse en tintant. | On chauffe la coupelle : la caméra devient minuscule et voit pousser des falaises de cristal. |
| `futur:murmurations` | seuil | **Les étourneaux de fer-blanc** — Une rangée de sept étourneaux de fer-blanc peint, sombres aux reflets irisés, posés sur une tige de métal comme sur une gouttière, chacun sur un petit pivot. | Les sept oiseaux de fer-blanc pivotent tous ensemble (clic), et deux ou trois silhouettes s'envolent dans le ciel. | On souffle dans l'appeau : un nuage d'étourneaux se lève au-dessus des toits. |

## 11. Index des images

177 images : 167 en STYLE_BOUTIQUE, 10 en STYLE_DIORAMA. Dossier final dans l'application : `voyages/boutique/images/<dossier>/<nom>.webp`.

| Dossier | Fichier | Cadrage | Style | Usage |
|---|---|---|---|---|
| seuil | `se-plaque.png` | plaque | B | plaque de fond 1/1 |
| seuil | `se-enseigne.png` | objet | B | calque balancier |
| seuil | `se-reverbere.png` | portrait | B | calque avant-plan |
| seuil | `se-recoin-vitrine.png` | recoin | B | recoin « La vitrine » |
| seuil | `se-recoin-automates.png` | recoin | B | recoin « La vitrine des automates » |
| grande-salle | `gs-plaque-g.png` | plaque | B | plaque de fond 1/2 |
| grande-salle | `gs-plaque-d.png` | plaque | B | plaque de fond 2/2 |
| grande-salle | `gs-crocodile.png` | objet | B | calque balancier |
| grande-salle | `gs-lustre.png` | objet | B | calque balancier |
| grande-salle | `gs-colonne.png` | portrait | B | calque avant-plan |
| grande-salle | `gs-fougere.png` | objet | B | calque avant-plan |
| grande-salle | `gs-balancier.png` | objet | B | calque balancier |
| grande-salle | `gs-tiroir-ouvert.png` | objet | B | calque etat |
| grande-salle | `gs-recoin-tiroirs.png` | recoin | B | recoin « Le mur de tiroirs » |
| grande-salle | `gs-recoin-vitrines.png` | recoin | B | recoin « Les vitrines bombées » |
| grande-salle | `gs-recoin-cheminee.png` | recoin | B | recoin « Le manteau de la cheminée » |
| grande-salle | `gs-recoin-comptoir.png` | recoin | B | recoin « Le comptoir » |
| grande-salle | `gs-recoin-horloge.png` | recoin | B | recoin « L'horloge de parquet » |
| jouets | `jo-plaque.png` | plaque | B | plaque de fond 1/1 |
| jouets | `jo-train.png` | objet | B | calque trajet |
| jouets | `jo-cheval.png` | objet | B | calque balancier |
| jouets | `jo-cerf-volant.png` | objet | B | calque oscillation |
| jouets | `jo-marionnettes.png` | objet | B | calque balancier |
| jouets | `jo-dirigeable.png` | objet | B | calque trajet |
| jouets | `jo-toupie.png` | objet | B | calque rotation |
| jouets | `jo-recoin-etagere.png` | recoin | B | recoin « L'étagère des jeux » |
| jouets | `jo-recoin-maison.png` | recoin | B | recoin « La maison de poupée » |
| jouets | `jo-recoin-soldats.png` | recoin | B | recoin « Le champ de bataille du parquet » |
| menagerie | `me-plaque.png` | plaque | B | plaque de fond 1/1 |
| menagerie | `me-rideau.png` | portrait | B | calque rideau |
| menagerie | `me-plante.png` | objet | B | calque etat |
| menagerie | `me-chapeau.png` | objet | B | calque etat |
| menagerie | `me-caisse.png` | objet | B | calque oscillation |
| menagerie | `me-boule.png` | lumineux | B | calque lueur |
| menagerie | `me-recoin-bocaux.png` | recoin | B | recoin « L'étagère des bocaux » |
| menagerie | `me-recoin-magie.png` | recoin | B | recoin « La table de magie » |
| menagerie | `me-recoin-cages.png` | recoin | B | recoin « Les petites cages » |
| escalier | `es-plaque.png` | plaque | B | plaque de fond 1/1 |
| escalier | `es-balanciers.png` | objet | B | calque balancier |
| escalier | `es-coucou.png` | objet | B | calque sprite |
| escalier | `es-ressort.png` | objet | B | calque trajet |
| escalier | `es-rampe.png` | portrait | B | calque avant-plan |
| escalier | `es-recoin-horloges.png` | recoin | B | recoin « Le mur des horloges » |
| mezzanine | `mz-plaque.png` | plaque | B | plaque de fond 1/1 |
| mezzanine | `mz-bibliotheque.png` | portrait | B | calque pivot |
| mezzanine | `mz-passage.png` | portrait | B | calque derriere |
| mezzanine | `mz-livres-volants.png` | objet | B | calque sprite |
| mezzanine | `mz-recoin-rayonnages.png` | recoin | B | recoin « Les rayonnages » |
| mezzanine | `mz-recoin-balustrade.png` | recoin | B | recoin « Par-dessus la balustrade » |
| mezzanine | `mz-recoin-livre-rouge.png` | recoin | B | recoin « La bibliothèque étroite » |
| grenier | `gr-plaque.png` | plaque | B | plaque de fond 1/1 |
| grenier | `gr-orrery.png` | objet | B | calque rotation |
| grenier | `gr-anemometre.png` | objet | B | calque rotation |
| grenier | `gr-toile.png` | objet | B | calque avant-plan |
| grenier | `gr-recoin-table.png` | recoin | B | recoin « La table de météo » |
| grenier | `gr-recoin-malle.png` | recoin | B | recoin « La malle aux souvenirs » |
| grenier | `gr-recoin-lucarne.png` | recoin | B | recoin « Par la lucarne » |
| reserve | `re-plaque.png` | plaque | B | plaque de fond 1/1 |
| reserve | `re-drap.png` | objet | B | calque rideau |
| reserve | `re-caisse.png` | objet | B | calque oscillation |
| reserve | `re-recoin-etabli.png` | recoin | B | recoin « L'établi du restaurateur » |
| reserve | `re-recoin-caisses.png` | recoin | B | recoin « Les caisses arrivées » |
| serre | `sr-plaque.png` | plaque | B | plaque de fond 1/1 |
| serre | `sr-feuilles-g.png` | portrait | B | calque avant-plan |
| serre | `sr-feuilles-d.png` | portrait | B | calque avant-plan |
| serre | `sr-recoin-bassin.png` | recoin | B | recoin « Le bassin » |
| serre | `sr-recoin-pots.png` | recoin | B | recoin « La table de rempotage » |
| cave | `ca-plaque.png` | plaque | B | plaque de fond 1/1 |
| cave | `ca-bouteilles.png` | objet | B | calque avant-plan |
| cave | `ca-recoin-hublot.png` | recoin | B | recoin « Le hublot » |
| cave | `ca-recoin-tonneaux.png` | recoin | B | recoin « Les tonneaux » |
| cave | `ca-recoin-chaudiere.png` | recoin | B | recoin « La chaudière » |
| labo | `la-plaque.png` | plaque | B | plaque de fond 1/1 |
| labo | `la-squelette.png` | objet | B | calque balancier |
| labo | `la-bocal.png` | objet | B | calque avant-plan |
| labo | `la-arc.png` | lumineux | B | calque sprite |
| labo | `la-recoin-paillasse.png` | recoin | B | recoin « La paillasse » |
| labo | `la-recoin-console.png` | recoin | B | recoin « La console » |
| labo | `la-recoin-etagere.png` | recoin | B | recoin « L'étagère des spécimens » |
| passage | `pa-plaque.png` | plaque | B | plaque de fond 1/1 |
| passage | `pa-lueur.png` | lumineux | B | calque lueur |
| passage | `pa-recoin-serrures.png` | recoin | B | recoin « Les sept serrures » |
| modules | `mo-lave-endormi.png` | objet | B | La lampe à lave du comptoir — endormi |
| modules | `mo-lave-eveille.png` | objet | B | La lampe à lave du comptoir — eveille |
| modules | `mo-lave-interieur.png` | interieur | B | La lampe à lave du comptoir — interieur |
| modules | `mo-feu-endormi.png` | objet | B | La cheminée aux salamandres — endormi |
| modules | `mo-feu-eveille.png` | lumineux | B | La cheminée aux salamandres — eveille |
| modules | `mo-feu-interieur.png` | interieur | B | La cheminée aux salamandres — interieur |
| modules | `mo-sable-endormi.png` | portrait | B | Le grand sablier — endormi |
| modules | `mo-sable-eveille.png` | portrait | B | Le grand sablier — eveille |
| modules | `mo-sable-maquette.png` | maquette | D | Le grand sablier — maquette |
| modules | `mo-sable-interieur.png` | interieur | D | Le grand sablier — interieur |
| modules | `mo-artifice-endormi.png` | objet | B | La caisse de fusées — endormi |
| modules | `mo-artifice-eveille.png` | objet | B | La caisse de fusées — eveille |
| modules | `mo-artifice-maquette.png` | maquette | D | La caisse de fusées — maquette |
| modules | `mo-artifice-interieur.png` | interieur | D | La caisse de fusées — interieur |
| modules | `mo-nimbus-endormi.png` | objet | B | La boule à neige de la table de météo — endormi |
| modules | `mo-nimbus-eveille.png` | objet | B | La boule à neige de la table de météo — eveille |
| modules | `mo-nimbus-interieur.png` | interieur | B | La boule à neige de la table de météo — interieur |
| modules | `mo-egide-endormi.png` | objet | B | La machine à étincelles et ses jouets (porte d'Égide) — endormi |
| modules | `mo-egide-eveille.png` | objet | B | La machine à étincelles et ses jouets (porte d'Égide) — eveille |
| modules | `mo-egide-maquette.png` | maquette | D | La machine à étincelles et ses jouets (porte d'Égide) — maquette |
| modules | `mo-egide-interieur.png` | interieur | D | La machine à étincelles et ses jouets (porte d'Égide) — interieur |
| modules | `mo-asteria-endormi.png` | portrait | B | Le télescope de la lucarne — endormi |
| modules | `mo-asteria-eveille.png` | portrait | B | Le télescope de la lucarne — eveille |
| modules | `mo-asteria-interieur.png` | interieur | B | Le télescope de la lucarne — interieur |
| modules | `mo-resonance-endormi.png` | objet | B | Le gramophone à pavillon — endormi |
| modules | `mo-resonance-eveille.png` | objet | B | Le gramophone à pavillon — eveille |
| modules | `mo-resonance-interieur.png` | interieur | B | Le gramophone à pavillon — interieur |
| modules | `mo-lumiere-endormi.png` | objet | B | Le petit théâtre aux mille feux (porte de Lumière) — endormi |
| modules | `mo-lumiere-eveille.png` | objet | B | Le petit théâtre aux mille feux (porte de Lumière) — eveille |
| modules | `mo-lumiere-maquette.png` | maquette | D | Le petit théâtre aux mille feux (porte de Lumière) — maquette |
| modules | `mo-lumiere-interieur.png` | interieur | D | Le petit théâtre aux mille feux (porte de Lumière) — interieur |
| modules | `mo-sillage-endormi.png` | objet | B | L'harmonographe (porte de Sillage) — endormi |
| modules | `mo-sillage-eveille.png` | objet | B | L'harmonographe (porte de Sillage) — eveille |
| modules | `mo-sillage-interieur.png` | interieur | B | L'harmonographe (porte de Sillage) — interieur |
| modules | `mo-abysses-endormi.png` | objet | B | Le scaphandre devant le hublot — endormi |
| modules | `mo-abysses-eveille.png` | objet | B | Le scaphandre devant le hublot — eveille |
| modules | `mo-abysses-interieur.png` | interieur | B | Le scaphandre devant le hublot — interieur |
| modules | `mo-aquareve-endormi.png` | objet | B | Le chevalet du martin-pêcheur — endormi |
| modules | `mo-aquareve-eveille.png` | objet | B | Le chevalet du martin-pêcheur — eveille |
| modules | `mo-aquareve-interieur.png` | interieur | B | Le chevalet du martin-pêcheur — interieur |
| modules | `mo-arachnofolies-endormi.png` | objet | B | Le terrarium à la toile — endormi |
| modules | `mo-arachnofolies-eveille.png` | objet | B | Le terrarium à la toile — eveille |
| modules | `mo-arachnofolies-interieur.png` | interieur | B | Le terrarium à la toile — interieur |
| modules | `mo-refuge-endormi.png` | objet | B | La cage sous le chiffon — endormi |
| modules | `mo-refuge-chiffon.png` | objet | B | La cage sous le chiffon — chiffon |
| modules | `mo-refuge-eveille.png` | objet | B | La cage sous le chiffon — eveille |
| modules | `mo-refuge-maquette.png` | maquette | D | La cage sous le chiffon — maquette |
| modules | `mo-refuge-interieur.png` | interieur | D | La cage sous le chiffon — interieur |
| modules | `fu-ferrofluide-endormi.png` | objet | B | Le flacon noir sous l'aimant — endormi |
| modules | `fu-ferrofluide-reaction.png` | objet | B | Le flacon noir sous l'aimant — réaction |
| modules | `fu-microscopes-endormi.png` | objet | B | Les microscopes sous cloches — endormi |
| modules | `fu-chimiste-endormi.png` | objet | B | Le coffret du petit chimiste — endormi |
| modules | `fu-chimiste-reaction.png` | objet | B | Le coffret du petit chimiste — réaction |
| modules | `fu-moisissures-endormi.png` | objet | B | L'étagère des cultures — endormi |
| modules | `fu-moisissures-reaction.png` | objet | B | L'étagère des cultures — réaction |
| modules | `fu-arcade-endormi.png` | objet | B | Le stand de tir forain — endormi |
| modules | `fu-arcade-reaction.png` | objet | B | Le stand de tir forain — réaction |
| modules | `fu-mycelium-endormi.png` | objet | B | Le tonneau aux champignons — endormi |
| modules | `fu-mycelium-reaction.png` | objet | B | Le tonneau aux champignons — réaction |
| modules | `fu-fourmiliere-endormi.png` | objet | B | La fourmilière sous son drap — endormi |
| modules | `fu-fourmiliere-reaction.png` | objet | B | La fourmilière sous son drap — réaction |
| modules | `fu-instruments-endormi.png` | objet | B | Les instruments sous le drap — endormi |
| modules | `fu-biotope-endormi.png` | objet | B | Le grimoire des mètres carrés — endormi |
| modules | `fu-biotope-reaction.png` | objet | B | Le grimoire des mètres carrés — réaction |
| modules | `fu-marche-endormi.png` | objet | B | Le petit mannequin de bois — endormi |
| modules | `fu-marche-reaction.png` | objet | B | Le petit mannequin de bois — réaction |
| modules | `fu-ombres-endormi.png` | objet | B | Le drap des ombres — endormi |
| modules | `fu-ombres-reaction.png` | objet | B | Le drap des ombres — réaction |
| modules | `fu-perspectives-endormi.png` | objet | B | Le miroir des perspectives — endormi |
| modules | `fu-perspectives-reaction.png` | objet | B | Le miroir des perspectives — réaction |
| modules | `fu-kaleidoscope-endormi.png` | objet | B | Le kaléidoscope de la vitrine — endormi |
| modules | `fu-lucioles-endormi.png` | objet | B | La lanterne des lucioles — endormi |
| modules | `fu-lucioles-reaction.png` | objet | B | La lanterne des lucioles — réaction |
| modules | `fu-vagues-endormi.png` | objet | B | Le bassin à vagues — endormi |
| modules | `fu-vagues-reaction.png` | objet | B | Le bassin à vagues — réaction |
| modules | `fu-bulles-endormi.png` | objet | B | La machine à bulles — endormi |
| modules | `fu-bulles-reaction.png` | objet | B | La machine à bulles — réaction |
| modules | `fu-blob-endormi.png` | objet | B | Le coin du blob — endormi |
| modules | `fu-blob-reaction.png` | objet | B | Le coin du blob — réaction |
| modules | `fu-cristallisation-endormi.png` | objet | B | La cloche aux cristaux — endormi |
| modules | `fu-cristallisation-reaction.png` | objet | B | La cloche aux cristaux — réaction |
| modules | `fu-murmurations-endormi.png` | objet | B | Les étourneaux de fer-blanc — endormi |
| ui | `ui-plan.png` | interieur | B | plan de la boutique (on y allume les pièces visitées) |
| ui | `ui-carnet.png` | recoin | B | fond du carnet des découvertes |
| ui | `ui-lanterne.png` | objet | B | bouton « révéler » |
| ui | `ui-carte.png` | objet | B | bouton du plan |
| ui | `ui-carnet-ferme.png` | objet | B | bouton du carnet |
| ui | `ui-main.png` | objet | B | bouton retour (pivotée par le moteur pour les flèches) |
| ui | `ui-sceau.png` | objet | B | sceau des modules endormis (apparaît au toucher d'un module futur) |
| ui | `ui-cadre.png` | objet | B | cadre des vignettes du carnet |
| ui | `ui-cle-etoile.png` | objet | B | clé trouvée dans la cave (première des sept serrures) |
| ui | `ui-icone.png` | icone | B | icône de l'application (à recadrer en rond et carré) |
| ui | `tx-papier.png` | texture | B | pages du carnet, bulles |
| ui | `tx-velours.png` | texture | B | fond des panneaux (plan, carnet) |
| ui | `tx-noyer.png` | texture | B | cadres et barres |
