# Échecs et dames — la table au tiroir (`EC`, préfixe `ec-`)

- **Pour la pièce** : charger `three`, `jouer/jx-son.js`, `jouer/jx-jouer.js`, puis `echecs.js` ; ensuite
  `JX.ouvrir('echecs', hote, { pose, vue, decor })`. `EC.basculer()` retourne le tiroir.
- **Repère et cotes** : origine au centre du dessus du plateau ; X du Réveil (gauche) vers le Sommeil (droite), Z vers le joueur.
  Cases de 8 cm, boîte de 70 cm, épaisse de 4,5 cm : la table de la pièce est donc à y = −0,045, et doit rester dégagée
  sur 50 cm autour du centre (les pièces prises s'y assoient, à x = ±0,39 et ±0,46).
  Le plateau et son tiroir sont dessinés par la brique : à retirer de l'image peinte (vue d'usage).
- **Point de vue** : contre la machine on est assis derrière son camp ; à deux, de côté. On tourne en glissant le doigt
  sur la table (hors d'une pièce) ou par le menu. C'est le dessus du plateau qui pivote (la boîte et son tiroir restent) :
  la pièce peut donc garder sa vue peinte, prise depuis le grand côté +Z, assez haute (élévation −50 à −55).
  La caméra ne bouge que pour la page seule (`table: true`).
- **Tour** : les petites bougies des coins du camp qui joue sont allumées ; les mots n'apparaissent qu'aux événements.
- **Nouks** (`ec-nouks.js`) : de vrais nouks, sans yeux, sans bouche, sans membres. Une peau duveteuse et 1500 longs poils
  instanciés (deux appels en tout). Tout se dit par la forme, le poil et le mouvement. La dame : le petit, d'une seconde
  teinte, blotti sur le grand, avec une couronne de fil d'or (Réveil) ou une fleur (Sommeil).
- **Pièces d'échecs** : sculptées en haute définition par `blender/pieces.py` (Blender), cartes cuites sur des maillages légers
  (environ 91 000 triangles pour les trente-deux). Refaire : `python3 blender/motifs.py DOSSIER`, `pieces.py DOSSIER` dans
  Blender, puis `python3 blender/assembler.py DOSSIER ec-cartes.js`.
- **La fin** : si le Réveil gagne, sonneries, tartines qui sautent, vapeur, lumière du matin ; si le Sommeil gagne, les bougies
  baissent, des plumes tombent, tout le monde s'affaisse et la lampe s'éteint en dernier.
- `table: true` (page seule) ajoute le guéridon, la bougie, le bouquet.
- **Règles** : échecs complets (chess.js) ; dames « internationales » sur 8 × 8 (brésiliennes) : même plateau,
  prise en arrière, dame volante, prise majoritaire obligatoire ; nulle après vingt coups de dames seules ou trois fois la même position.
- **Adversaire** dans un worker (Garbochess pour les échecs, quatre forces ; `ec-dames.js`, trois forces).
- Traces (`localStorage` `jx.echecs`) : les deux parties, le jeu posé, la force, le camp.
- `node construire.mjs` ; `node essais.mjs` (perft et cent parties par jeu, quelques minutes).
