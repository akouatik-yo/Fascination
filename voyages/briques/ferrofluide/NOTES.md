# Le Hérisson liquide (ferrofluide) — notes de l'atelier

Reçu le 19/12/2026 (fusion faite par un autre outil), repris directement par l'atelier, sans sous-agent.

## Ce qui a changé
- Décor : la coupelle est posée sur l'établi du labo caché de la boutique (plateau en chêne généré) ; deux éclairages « Le labo, la nuit » (par défaut) et « Le labo, au matin » utilisent des panoramas générés comme carte de reflets (pseudo-HDR : les lampes et la fenêtre brillent sur les pointes). Les trois studios d'origine restent.
- Interface : panneau à onglets (Champ, Scènes, Lumière, Options) avec la bascule Table / Ballet ; replié par défaut en portrait (toucher l'onglet ouvert le replie) ; tutoiement ; aide réécrite ; mentions techniques (WebGL2, README) retirées.
- Dans l'application (iframe) : titre et bouton plein écran masqués ; le bouton retour de la boutique est en haut à gauche (`retour` dans `boutique/scenes/notes.json`, lu par `bt-scenes.js`).
- Caméra : en portrait, vue plus plongeante et plus reculée pour garder la coupelle à l'écran (tant que la caméra n'a pas été manipulée).
- Veille : l'aimant fantôme démarre après 2,5 s et dépasse le seuil, donc le hérisson pousse tout seul à l'ouverture.
- Scènes ajoutées : Couronne, Hérisson géant, Damier + / −.
- Fichier reçu : script Cloudflare parasite retiré.

## Physique (bilan honnête)
Modèle hybride : équation d'onde amortie + hauteur cible fonction du champ total (dôme, puis réseau hexagonal de pointes au-delà d'un seuil, amplitude en racine de l'écart au seuil, creux compensateurs). Pas de calcul magnétique 3D ni de conservation exacte du volume.

## Construire
`node construire.mjs` → `ferrofluide-autonome.html` (images intégrées, hors ligne, environ 1 Mo).

## Fragile / non vérifié
- Rien d'essayé sur tablette ; son non écouté ; capteur d'inclinaison non essayé.
- Éclairage du matin : le liquide paraît très chromé (plus miroir que noir).
- En portrait étroit, le bord de la coupelle reste un peu coupé sur les côtés.

Paysage de téléphone (hauteur ≤ 480) : commandes en colonne à droite, caméra un peu reculée (cadrerCamera) : coupelle entière. Le volet ouvert couvre encore le bord droit de la coupelle.

## Fluidité (28/12)
Lissage à plusieurs échantillons remplacé par des bords adoucis en une passe (FXAA maison, cible 1 échantillon), flou des panneaux remplacé par un fond plus opaque. Aspect comparé avant/après en rendu logiciel ; rien de mesuré sur tablette depuis.

## Menus communs (29/12)
L'ancienne interface (titre, pastille d'état, boutons du haut, panneau à onglets, aide) est retirée ; `fe-menu.js` porte tout. Aucune exception conservée.

| Ancien | Nouveau |
|---|---|
| La Table / Le Ballet | bas « Ballet » (bascule) ; chorégraphies : bas « Danses » |
| Onglet Champ : intensité, distance | Réglages (haut droite) |
| Onglet Champ : volume, espacement, viscosité ; Qualité | Expert (et « Images » de Général pour la qualité) |
| Onglet Scènes | Plan |
| Onglet Lumière ; Inclinaison | Réglages |
| Voir le champ ; Polarité inverse ; Apaiser ; Retirer les épingles | bas « Champ », « Inverser », « Apaiser », « Retirer » (s'il y a des épingles) |
| Mode caméra | bas « Aimant » / « Tourner » |
| Son (deux boutons), Photo, Plein écran, Masquer | rangée du haut (s'ajoutent zoom et recentrer) |
| Aide « ? » | gauche « Notice » (paragraphe des onglets réécrit) |
| Effacement après 30 s | celui des deux ronds |
