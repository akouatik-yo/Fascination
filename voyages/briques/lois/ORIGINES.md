# Origine des dessins : jardin et damier

Règle suivie : une découverte connue se cite ; une mise en page composée par un auteur ne se recopie pas.

## Règles des univers
- Jeu de la vie : John Conway, 1970. HighLife : Nathan Thompson, 1994. Brian's Brain et Wireworld : Brian Silverman.
- Les autres univers (Day and Night, Seeds, Star Wars, Diamoeba, Labyrinthe, Corail) sont des notations publiques,
  documentées par LifeWiki (conwaylife.com/wiki).

## Motifs (lo-motifs.js)
- Découvertes connues : chacune est un objet isolé, avec le nom de son découvreur dans le fichier quand il est connu.
  Source des faits et des dessins : LifeWiki et la collection d'exemples de copy.sh/life.
- Sans auteur nommé mais repris de ces collections, comme objets connus : rond-point, dur à cuire, oiseau-tonnerre,
  heptomino B, envahisseur, réplicateur captif (HighLife), tireur de couloir (Labyrinthe).
- Trouvés par notre propre recherche automatique (soupes aléatoires, objets isolés puis mesurés) : les vaisseaux et
  oscillateurs des univers cousins (identifiants hl-, dn-, se-, bb-, sw-, di-, co-) et « Battements du dédale ».
- Périodes, vitesses et durées sont re-mesurées par verif-automates.mjs.

## Wireworld (lo-circuits.js)
- Diode, porte OU, porte OU exclusif : dessins classiques, largement documentés (article « Wireworld » de Wikipédia).
- Porte ET-NON (A sans B) : trouvée par notre recherche automatique.
- Porte ET (A sans (A sans B)) et demi-additionneur : composés ici avec ces portes.
- Additionneur à retenue (montage série) : composé ici avec deux OU exclusif, deux ET-NON et un OU ; bandes, boucle
  de retenue et détour réglés sur la référence, les 256 additions sont vérifiées.
- Ville, carrousel, horloge en boucle : mises en page composées ici.

## Horlogers et tableaux (Conway)
- Canon de Gosper (Bill Gosper, 1970) et mangeur (« fishhook ») : découvertes connues.
- La porte NON reprend le principe classique de deux flux de planeurs qui s'annihilent ; positions et phase
  recherchées et mesurées ici.
- Les dix grands tableaux sont composés ici à partir des motifs ci-dessus.
