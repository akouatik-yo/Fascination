# Brique `remarques` — commenter en jouant, à la voix ou par écrit

Demande du 01/01/2027, 22 h 04 (mot pour mot dans `../../manoir/DEMANDE.md`). Sert d'abord à la maquette du domaine, puis à toute l'application (elle remplacera la pastille du journal d'essai). Elle ne dépend d'aucune autre brique : `REMARQUES.installer(options)`.

## 1. Le bouton orange
Rond, 60 px, en haut à gauche (marges de sécurité comprises), au-dessus de tout, toujours là. Un seul doigt, trois gestes :
| geste | effet |
|---|---|
| toucher bref (moins de 0,5 s) | ouvre le menu |
| doigt posé, immobile | un anneau se remplit ; à **1 s** le bouton se décolle (petite vibration, il grossit) ; à **2 s**, s'il n'a pas bougé, l'**enregistrement** part : anneau rouge, secondes, niveau de la voix qui bouge ; il s'arrête au lever du doigt, ou à **20 s** (les cinq dernières se voient) |
| doigt posé 1 s, puis **glissé** (plus de 14 px) | le bouton suit le doigt et devient un viseur creux, plus large que le doigt ; le nom de ce qui est visé s'affiche au-dessus en direct. Au lever : le repère reste à l'écran, le bouton rentre chez lui, et une petite carte propose **Parler** (toucher pour commencer, toucher pour finir, 20 s au plus), **Écrire**, **Annuler**. Relâcher sur le coin de départ annule |
Lever le doigt entre 0,5 et 2 s sans avoir bougé : rien, sinon une bulle d'aide la première fois. Un doigt qui glisse avant 1 s ne fait rien. Pendant ces gestes, la scène ne reçoit rien ; ni menu contextuel, ni sélection, ni loupe d'Android (`touch-action: none`, `contextmenu`, capture du pointeur ; `pointercancel` = fin propre, la voix déjà prise est gardée).
À la fin : « Gardé · 7 s » et une miniature, avec Annuler pendant 4 s. Un enregistrement de moins de 0,6 s ou muet est signalé, pas jeté en silence.

## 2. Le micro
`getUserMedia` + `MediaRecorder` (opus mono, 24 à 32 kbit/s ; sinon ce que l'appareil accepte). Le flux s'ouvre dès 1 s, pour être prêt à 2 s ; il est fermé après chaque note : aucune écoute en dehors. Première fois : l'autorisation coupe le geste (dans une page claude.ai, elle recharge même la page) ; l'expliquer AVANT, par une petite carte « Autoriser le micro », proposée à la première note vocale et dans le menu. Refusé ou absent (application Claude, fichier ouvert hors navigateur) : le dire en une phrase simple, puis proposer l'enregistreur du téléphone (`<input type=file accept="audio/*" capture>`) ou l'écrit. Jamais de bouton mort.

## 3. L'image
Prise au moment où le doigt se pose (voix) ou se lève (viseur), sans les habillages de la brique. `options.capturer()` rend un canevas ; par défaut : canevas visibles de la page, images, et textes visibles redessinés à leur place. WebGL : lire juste après un dessin, jamais noir. 1280 px au plus en largeur, JPEG 0,8 (WebP si possible). Pour un point visé, un repère orange est dessiné dans une SECONDE petite image recadrée autour du point (480 px), la grande reste intacte avec les coordonnées dans les données.

## 4. Le journal
Chaque remarque : `{ id, n, t (ISO), ou: options.ou() (lieu, vue, regard, module…), version, ecran, genre: 'voix'|'ecrit', texte, audio (Blob), duree, image, visee: { x, y (0 à 1), ...options.viser(x, y) (nom, lieu, point 3D) }, detail }`. IndexedDB `vy-remarques`, écriture aussitôt, reprise après rechargement ; sans IndexedDB, en mémoire, et le dire.
Menu (toucher bref) : Écrire une note ; la liste (miniature, lieu, heure, réécouter, corriger le texte, supprimer avec retour possible) ; **Enregistrer le fichier** (les nouvelles remarques, ou toutes) ; les entrées ajoutées par l'hôte (`options.menu`) ; l'aide des trois gestes en trois dessins simples ; le micro.
Une pastille compte les remarques pas encore sorties. **À dix, le fichier se fait tout seul** ; si l'appareil exige un geste, un bandeau « 10 remarques : enregistrer le fichier » avec un seul bouton. Une remarque n'est marquée « sortie » qu'après un enregistrement réussi, et reste dans le journal jusqu'à suppression.

## 5. Le fichier
`remarques-AAAAMMJJ-HHMM.html`, autonome et lisible : pour chacune, image (et détail), lieu, heure, texte, lecteur audio ; puis les données complètes dans `<script type="application/json" id="donnees">` (audio et images en base64, `<` écrit `\u003c`), et `options.joindre()` (déplacements de modules…). Moins de 5 Mo pour dix remarques.
Sorties, dans l'ordre : `window.VoyagesAndroid.enregistrer(b64, nom, type)` ; `claude.use('downloads')` puis `save({ filename, data })` ; `<a download>`. Sur appareil, aussi « Partager » (`navigator.share` avec fichier) si c'est possible. Lecture et transcription : `../../outils/remarques.py`.

## 6. Envoi direct (page claude.ai seulement)
Si `claude.use('db')` répond, le menu propose **Envoyer à l'atelier** : jamais automatique, toujours à sa demande. Une remarque par document, collection `remarques`, identifiant au hasard ; images par `assets` (identifiants dans le document) ; audio en base64 dans le document (il est petit). Refus ou échec : le dire, le fichier reste possible. Ne jamais attendre ces réponses pour afficher la page.

## 7. Règles
Français, tutoiement, phrases courtes. Aucun appel réseau. Aucun nom de personne. Marche au doigt, à la souris ; téléphone, tablette, portrait. N'arrête jamais le jeu, sauf pendant qu'on écrit (`options.pause(oui)`).
