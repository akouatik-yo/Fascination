/* Sillage — galerie : registre des 52 visions et de leurs fiches, familles, variations (palettes et aspects), correspondance
   identifiant → fabrique, et barre de galerie (précédent/suivant, favoris, voyage automatique, boucle, clavier, analyse). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { elem, useEffect, useRef, useState } = interne;
  // depuis sillage-icones.js
  const {
    IconeAudioLines,
    IconeChevronLeft,
    IconeChevronRight,
    IconeCompass,
    IconeHeart,
    IconeLayoutGrid,
    IconePiano,
    IconeRepeat,
    IconeX,
  } = interne;
  // depuis sillage-visions-observatoire.js
  const { USINES_OBSERVATOIRE } = interne;
  // depuis sillage-visions-spectacles.js
  const { USINES_SPECTACLES } = interne;
  // depuis sillage-visions-prodiges.js
  const { USINES_PRODIGES } = interne;
  // depuis sillage-visions-voyages.js
  const { USINES_VOYAGES } = interne;

  const VISIONS = [
    {
      id: "meters",
      name: "VU & crêtes",
      eyebrow: "Niveau",
      family: "classic",
      number: "01",
      hint: "Aiguilles VU intégrées, crêtes tenues 2 s, sonie K pondérée.",
      reveals: "La pression du son et sa marge avant la limite.",
      driver: "RMS L/R, crête échantillon, sonie momentanée 400 ms et court terme 3 s (pondération K).",
      contrastCue: "À niveau égal, les aiguilles bougent pareil : seul l’écart crête/RMS trahit les attaques.",
    },
    {
      id: "scope",
      name: "Oscilloscope",
      eyebrow: "Onde",
      family: "classic",
      number: "02",
      hint: "Déclenchement sur la période détectée : une note tenue reste immobile.",
      reveals: "Le dessin de la membrane, cycle par cycle.",
      driver: "Forme d’onde L/R, déclenchement calé sur la hauteur (McLeod) ou le passage par zéro.",
      contrastCue: "Une matière harmonique se fige en motif ; une matière bruitée grésille sans forme.",
    },
    {
      id: "spectrum",
      name: "Spectre",
      eyebrow: "Matière",
      family: "classic",
      number: "03",
      hint: "96 bandes logarithmiques, crêtes suspendues, pic dominant nommé.",
      reveals: "Ce qui compose le son à cet instant.",
      driver: "FFT 2048 points, lissage tiers d’octave, centre spectral, pic dominant.",
      contrastCue: "Des dents isolées = partiels ; un plateau = bruit large.",
    },
    {
      id: "spectrogram",
      name: "Spectrogramme",
      eyebrow: "Mémoire",
      family: "classic",
      number: "04",
      hint: "12 secondes exactes, axe de fréquence logarithmique.",
      reveals: "Les résonances (traits horizontaux) et les attaques (traits verticaux).",
      driver: "Historique spectral 96 bandes à 30 i/s, reconstruit depuis l’analyse après un saut.",
      contrastCue: "A en colonnes verticales, B en couches horizontales : même niveau, autre écriture.",
    },
    {
      id: "stereo",
      name: "Stéréo",
      eyebrow: "Espace",
      family: "classic",
      number: "05",
      hint: "Goniomètre M/S, corrélation, largeur.",
      reveals: "Où le son se tient entre les deux enceintes.",
      driver: "Échantillons L/R projetés en mid/side, corrélation de phase.",
      contrastCue: "Une ligne verticale reste mono ; un nuage rond est diffus.",
    },
    {
      id: "milkdrop",
      name: "MilkDrop",
      eyebrow: "Moteur invité",
      family: "classic",
      number: "06",
      hint: "Butterchurn, sept presets, fondu entre presets.",
      reveals: "Une interprétation libre, réactive aux basses et aux attaques.",
      driver: "Spectre et forme d’onde temps réel envoyés au moteur Butterchurn (WebGL 2).",
      contrastCue: "Les presets réagissent surtout aux graves : un passage pulsé secoue la géométrie.",
    },
    {
      id: "sediment",
      name: "Sédiment",
      eyebrow: "Mémoire en relief",
      family: "invention",
      number: "I",
      hint: "Relief des dernières secondes, érodé par le silence.",
      reveals: "Comment le spectre récent se dépose et s’efface.",
      driver: "Historique spectral × temps, attaques en poussière.",
      contrastCue: "A dresse des crêtes isolées ; B un relief lisse et continu.",
    },
    {
      id: "constellation",
      name: "Constellation",
      eyebrow: "Timbres voisins",
      family: "invention",
      number: "II",
      hint: "Les instants au timbre proche se rapprochent.",
      reveals: "Les retours de timbre dans les secondes récentes.",
      driver: "Centre spectral, planéité, équilibre des bandes, hauteur.",
      contrastCue: "A et B tombent dans deux régions distinctes de la carte.",
    },
    {
      id: "remanence",
      name: "Rémanence",
      eyebrow: "Impact / résonance",
      family: "invention",
      number: "III",
      hint: "Lumière brève pour l’impact, retrait lent pour la résonance.",
      reveals: "La différence entre une frappe et une tenue.",
      driver: "Attaques, planéité, hauteur.",
      contrastCue: "A lance des ondes vives ; B laisse des halos lents.",
    },
    {
      id: "attente",
      name: "L’attente",
      eyebrow: "Question : quand ?",
      family: "question",
      number: "A",
      hint: "Une aiguille parcourt la mesure attendue ; chaque attaque se pose en avance, à l’heure ou en retard.",
      reveals: "L’instant où l’oreille attend le prochain battement — et l’écart quand il arrive tôt, tard ou jamais.",
      driver:
        "Tempo et phase (grille de battements de l’analyse ou suivi en direct par intervalles), attaques détectées.",
      contrastCue:
        "A dépose ses attaques en rayons serrés au zénith ; B ne remplit pas les rendez-vous : cercles vides.",
    },
    {
      id: "vide",
      name: "Le vide",
      eyebrow: "Question : entre ?",
      family: "question",
      number: "B",
      hint: "Le son n’est qu’un fil ; les pauses deviennent des formes lumineuses.",
      reveals: "La forme des silences : hésitations courtes et serrées d’une parole, coupures nettes d’une musique.",
      driver:
        "Plancher de bruit adaptatif, silences absolus et creux relatifs (−24 dB sous le niveau local), durée et profondeur.",
      contrastCue: "A laisse des galets réguliers entre les attaques ; B n’ouvre presque aucune clairière.",
    },
    {
      id: "largeur",
      name: "La largeur",
      eyebrow: "Question : où ?",
      family: "question",
      number: "C",
      hint: "Un vaisseau tourne : son épaisseur vient du commun (mid), son envergure de la différence (side).",
      reveals:
        "Ce que les deux canaux partagent et ce qui les distingue, bande par bande — une source mono devient une lame.",
      driver: "Spectres mid (L+R) et side (L−R) sur 32 bandes, corrélation de phase.",
      contrastCue: "Une source centrée reste lame ; une prise large ouvre des ailes dans les aigus.",
    },
    {
      id: "grain",
      name: "Le grain",
      eyebrow: "Question : de quoi ?",
      family: "question",
      number: "D",
      hint: "Un plateau de sable : la pluie le crible, la note tenue y dessine des figures de Chladni, le frottement le fait vibrer.",
      reveals: "La matière d’un son continu : granuleuse, rugueuse ou résonnante.",
      driver:
        "Planéité spectrale (bruit), rugosité d’enveloppe 15–150 Hz, hauteur et clarté (résonance), micro-attaques.",
      contrastCue: "A crible la surface de cratères ; B l’organise en lignes nodales.",
    },
    {
      id: "etats",
      name: "Les changements",
      eyebrow: "Question : par où ?",
      family: "question",
      number: "E",
      hint: "Chaque île est un état sonore ; un voyageur glisse, bifurque ou revient.",
      reveals: "Les états traversés : passages progressifs, bifurcations franches, retours à un état déjà entendu.",
      driver:
        "Regroupement des fenêtres de 0,5 s (MFCC Meyda, sonie, planéité, attaques, hauteur), transitions comptées.",
      contrastCue: "A et B habitent deux îles différentes, même à volume égal.",
    },
    {
      id: "vitesses",
      name: "Les vitesses",
      eyebrow: "Question : à quel rythme ?",
      family: "question",
      number: "F",
      hint: "Pose longue : l’ambiance trace une rivière lente, la syllabe une étincelle.",
      reveals: "Dans la même image, ce qui change en un clin d’œil et ce qui dérive sur plusieurs secondes.",
      driver: "Trois moyennes du timbre (50 ms, 0,6 s, 6 s) et leurs vitesses de changement.",
      contrastCue: "A crépite d’étincelles au-dessus de la rivière ; B fait seulement dériver la rivière.",
    },
    {
      id: "champ",
      name: "Le champ",
      eyebrow: "Spectacle · courants",
      family: "spectacle",
      number: "S1",
      hint: "Des milliers de graines portées par un vent fait du son.",
      reveals:
        "La direction et la turbulence du son : un flux régulier porte tout dans le même sens, un choc disperse tout.",
      driver:
        "Champ de bruit simplex 2D, vitesse par l’énergie, éclatement radial à chaque attaque, couleur par bande de fréquence.",
      contrastCue: "A ouvre une déchirure dans le flux ; B ne fait qu’onduler le courant.",
    },
    {
      id: "cathedrale",
      name: "La cathédrale",
      eyebrow: "Spectacle · architecture",
      family: "spectacle",
      number: "S2",
      hint: "Le spectrogramme devient nef, rosace ou voûte, dressé autour d’un point de fuite.",
      reveals:
        "L’architecture d’un son : ce qui le soutient (les piliers graves) et ce qui le dore (les aigus en vitrail).",
      driver: "Historique spectral projeté en perspective, symétrie miroir, trois architectures selon la présélection.",
      contrastCue: "A dresse des piliers isolés ; B bâtit une voûte continue.",
    },
    {
      id: "planetes",
      name: "Les planètes",
      eyebrow: "Spectacle · orbites",
      family: "spectacle",
      number: "S3",
      hint: "Chaque bande de fréquence est un astre ; les harmoniques s’attirent.",
      reveals:
        "Les rapports entre partiels : deux astres reliés forment un intervalle, un astre solitaire est du bruit.",
      driver:
        "Niveaux par bande (rayon), vitesse angulaire par indice, liens dessinés quand les fréquences sont dans un rapport simple.",
      contrastCue: "A fait s’aligner des astres ; B laisse une poussière sans liens.",
    },
    {
      id: "volcan",
      name: "Le volcan",
      eyebrow: "Spectacle · chaleur",
      family: "spectacle",
      number: "S4",
      hint: "Le spectre en relief thermique, qui entre en éruption sur les attaques.",
      reveals: "Où la chaleur du son s’accumule et comment elle se décharge.",
      driver:
        "Maillage temps × fréquence en relief isométrique, teinte par l’énergie, fissures lumineuses à chaque attaque.",
      contrastCue: "A ouvre des fissures vives ; B enfle lentement sans jamais rompre.",
    },
    {
      id: "lac",
      name: "Le lac",
      eyebrow: "Spectacle · reflets",
      family: "spectacle",
      number: "S5",
      hint: "La silhouette du spectre se reflète dans l’eau ; les attaques y tombent en gouttes.",
      reveals: "La pureté d’un son : un miroir immobile est calme, une eau hachée est riche en transitoires.",
      driver: "Profil spectral dessiné comme une montagne, reflet déformé, ondes circulaires posées par les attaques.",
      contrastCue: "A disloque le reflet en cercles ; B laisse une glace noire.",
    },
    {
      id: "aurore",
      name: "L’aurore",
      eyebrow: "Spectacle · rideaux",
      family: "spectacle",
      number: "S6",
      hint: "Des rideaux de lumière ondulent au-dessus d’un ciel d’étoiles.",
      reveals: "La respiration lente d’une ambiance, ses montées et ses retombées.",
      driver:
        "Rideaux verticaux dont la hauteur suit les bandes lissées, dérive par bruit simplex, étoiles permanentes pour le silence.",
      contrastCue: "A soulève un rideau brusquement ; B ne fait que le faire respirer.",
    },
    {
      id: "fresque",
      name: "La fresque",
      eyebrow: "Spectacle · tissage",
      family: "spectacle",
      number: "S7",
      hint: "Chaque fréquence est un fil, le temps les tisse en une étoffe qui défile.",
      reveals: "La trame d’un morceau : les fils continus sont des tenues, les ruptures sont des reprises de tissage.",
      driver: "Un fil par bande (32 fils), couleur par hauteur dominante, trame verticale, défilement lié au temps.",
      contrastCue: "A coupe les fils net ; B les fait onduler sans interruption.",
    },
    {
      id: "eclat",
      name: "L’éclat",
      eyebrow: "Spectacle · fracture",
      family: "spectacle",
      number: "S8",
      hint: "Une surface se fend sous le son, puis se recolle lentement.",
      reveals: "La violence d’une attaque et le temps qu’il faut à la matière pour se refermer.",
      driver:
        "Secteurs radiaux par bande, fissures posées à chaque attaque (angle = bande dominante), guérison exponentielle.",
      contrastCue: "A fend la surface de part en part ; B ne raye rien.",
    },
    {
      id: "souffle",
      name: "Le souffle",
      eyebrow: "Spectacle · respiration",
      family: "spectacle",
      number: "S9",
      hint: "Des anneaux de fumée montent du centre, gonflés par le souffle du son.",
      reveals: "Le rythme respirant d’un son : ce qui est soufflé, ce qui est crié, ce qui s’éteint.",
      driver: "Anneaux émis sur les crêtes d’énergie, déformés par bruit simplex, halo central par la sonie.",
      contrastCue: "A souffle par bouffées ; B exhale un long filet.",
    },
    {
      id: "portrait",
      name: "Le portrait",
      eyebrow: "Spectacle · signature",
      family: "spectacle",
      number: "S10",
      hint: "Vingt-quatre secondes pliées en une fleur : l’angle est le temps, le rayon est le timbre.",
      reveals:
        "La signature d’un enregistrement : une boucle refermée, une spirale qui grandit, une corolle irrégulière.",
      driver:
        "Historique en coordonnées polaires : angle = temps, rayon = centroïde spectral, épaisseur = planéité, éclat = niveau.",
      contrastCue: "A et B n’ouvrent pas le même rayon : le portrait les sépare à l’œil.",
    },
  ];
  VISIONS.push(
    {
      id: "bmeters",
      name: "VU & crêtes",
      eyebrow: "Niveau",
      family: "echo",
      hint: "La pression du son, canal par canal. Les aiguilles intègrent, les crêtes retiennent leur dernier sommet.",
      number: "01",
      reveals:
        "La pression du son, canal par canal. Les aiguilles intègrent, les crêtes retiennent leur dernier sommet.",
      driver: "Niveau",
      contrastCue:
        "La pression du son, canal par canal. Les aiguilles intègrent, les crêtes retiennent leur dernier sommet.",
    },
    {
      id: "bscope",
      name: "Oscilloscope",
      eyebrow: "Onde",
      family: "echo",
      hint: "Le dessin instantané de la membrane. Un impact se replie vite ; une note tenue déroule ses cycles.",
      number: "02",
      reveals: "Le dessin instantané de la membrane. Un impact se replie vite ; une note tenue déroule ses cycles.",
      driver: "Onde",
      contrastCue: "Le dessin instantané de la membrane. Un impact se replie vite ; une note tenue déroule ses cycles.",
    },
    {
      id: "bspectrum",
      name: "Spectre",
      eyebrow: "Matière",
      family: "echo",
      hint: "Ce qui compose le son à cet instant. Graves à gauche, aigus à droite, énergie en lumière.",
      number: "03",
      reveals: "Ce qui compose le son à cet instant. Graves à gauche, aigus à droite, énergie en lumière.",
      driver: "Matière",
      contrastCue: "Ce qui compose le son à cet instant. Graves à gauche, aigus à droite, énergie en lumière.",
    },
    {
      id: "bspectrogram",
      name: "Spectrogramme",
      eyebrow: "Mémoire",
      family: "echo",
      hint: "Chaque colonne est le présent, puis glisse vers le passé. Les traînées horizontales sont des résonances.",
      number: "04",
      reveals:
        "Chaque colonne est le présent, puis glisse vers le passé. Les traînées horizontales sont des résonances.",
      driver: "Mémoire",
      contrastCue:
        "Chaque colonne est le présent, puis glisse vers le passé. Les traînées horizontales sont des résonances.",
    },
    {
      id: "bstereo",
      name: "Stéréo",
      eyebrow: "Espace",
      family: "echo",
      hint: "La largeur d’un son. Une ligne verticale est un centre parfait ; un nuage large occupe la pièce.",
      number: "05",
      reveals: "La largeur d’un son. Une ligne verticale est un centre parfait ; un nuage large occupe la pièce.",
      driver: "Espace",
      contrastCue: "La largeur d’un son. Une ligne verticale est un centre parfait ; un nuage large occupe la pièce.",
    },
    {
      id: "bsediment",
      name: "Sédiment",
      eyebrow: "Invention",
      family: "echo",
      hint: "Le relief des dernières secondes. Chaque crête est un instant ; l’énergie haute laisse un pli, le silence l’efface.",
      number: "I",
      reveals:
        "Le relief des dernières secondes. Chaque crête est un instant ; l’énergie haute laisse un pli, le silence l’efface.",
      driver: "Invention",
      contrastCue:
        "Le relief des dernières secondes. Chaque crête est un instant ; l’énergie haute laisse un pli, le silence l’efface.",
    },
    {
      id: "bconstellation",
      name: "Constellation",
      eyebrow: "Invention",
      family: "echo",
      hint: "Des instants au timbre proche se rapprochent. Un motif qui revient retrouve presque sa place.",
      number: "II",
      reveals: "Des instants au timbre proche se rapprochent. Un motif qui revient retrouve presque sa place.",
      driver: "Invention",
      contrastCue: "Des instants au timbre proche se rapprochent. Un motif qui revient retrouve presque sa place.",
    },
    {
      id: "bremanence",
      name: "Rémanence",
      eyebrow: "Invention",
      family: "echo",
      hint: "L’impact projette une lumière brève. La résonance, elle, revient par ondes lentes avant de se retirer.",
      number: "III",
      reveals: "L’impact projette une lumière brève. La résonance, elle, revient par ondes lentes avant de se retirer.",
      driver: "Invention",
      contrastCue:
        "L’impact projette une lumière brève. La résonance, elle, revient par ondes lentes avant de se retirer.",
    },
    {
      id: "battente",
      name: "Attente",
      eyebrow: "Le prochain temps",
      family: "echo",
      hint: "Révèle quand l’oreille se trompe : la grille montre le battement attendu, l’écart dessiné montre ce qui arrive trop tôt, trop tard, ou pas du tout. Piloté par la pulsation estimée, les attaques réelles et leur écart au tempo.",
      number: "IV",
      reveals:
        "Révèle quand l’oreille se trompe : la grille montre le battement attendu, l’écart dessiné montre ce qui arrive trop tôt, trop tard, ou pas du tout. Piloté par la pulsation estimée, les attaques réelles et leur écart au tempo.",
      driver: "Le prochain temps",
      contrastCue:
        "Révèle quand l’oreille se trompe : la grille montre le battement attendu, l’écart dessiné montre ce qui arrive trop tôt, trop tard, ou pas du tout. Piloté par la pulsation estimée, les attaques réelles et leur écart au tempo.",
    },
    {
      id: "bvide",
      name: "Le vide",
      eyebrow: "Les pauses",
      family: "echo",
      hint: "Révèle comment un silence est découpé : la matière est plongée dans l’ombre, les pauses deviennent une lumière de plus en plus dense. Piloté par le seuil de silence, la durée des respirations et leur succession.",
      number: "V",
      reveals:
        "Révèle comment un silence est découpé : la matière est plongée dans l’ombre, les pauses deviennent une lumière de plus en plus dense. Piloté par le seuil de silence, la durée des respirations et leur succession.",
      driver: "Les pauses",
      contrastCue:
        "Révèle comment un silence est découpé : la matière est plongée dans l’ombre, les pauses deviennent une lumière de plus en plus dense. Piloté par le seuil de silence, la durée des respirations et leur succession.",
    },
    {
      id: "blargeur",
      name: "Le volume",
      eyebrow: "L’espace partagé",
      family: "echo",
      hint: "Révèle ce que les canaux ont en commun et ce qui les sépare : un noyau commun, une cage de différences. Piloté par la corrélation L/R, l’énergie moyen/côté et la largeur instantanée.",
      number: "VI",
      reveals:
        "Révèle ce que les canaux ont en commun et ce qui les sépare : un noyau commun, une cage de différences. Piloté par la corrélation L/R, l’énergie moyen/côté et la largeur instantanée.",
      driver: "L’espace partagé",
      contrastCue:
        "Révèle ce que les canaux ont en commun et ce qui les sépare : un noyau commun, une cage de différences. Piloté par la corrélation L/R, l’énergie moyen/côté et la largeur instantanée.",
    },
    {
      id: "bgrain",
      name: "Le grain",
      eyebrow: "La matière",
      family: "echo",
      hint: "Révèle la texture d’un son continu : poussière, fibre, strie ou cristal. Piloté par la planéité spectrale, le taux de passages par zéro, l’étalement du centroïde et les micro-accidents.",
      number: "VII",
      reveals:
        "Révèle la texture d’un son continu : poussière, fibre, strie ou cristal. Piloté par la planéité spectrale, le taux de passages par zéro, l’étalement du centroïde et les micro-accidents.",
      driver: "La matière",
      contrastCue:
        "Révèle la texture d’un son continu : poussière, fibre, strie ou cristal. Piloté par la planéité spectrale, le taux de passages par zéro, l’étalement du centroïde et les micro-accidents.",
    },
    {
      id: "bchangements",
      name: "Les états",
      eyebrow: "Les transitions",
      family: "echo",
      hint: "Révèle par quels états timbraux l’écoute passe et quand elle revient : chaque retour rallume un état déjà connu. Piloté par le timbre MFCC, la distance entre états et le temps passé dans chacun.",
      number: "VIII",
      reveals:
        "Révèle par quels états timbraux l’écoute passe et quand elle revient : chaque retour rallume un état déjà connu. Piloté par le timbre MFCC, la distance entre états et le temps passé dans chacun.",
      driver: "Les transitions",
      contrastCue:
        "Révèle par quels états timbraux l’écoute passe et quand elle revient : chaque retour rallume un état déjà connu. Piloté par le timbre MFCC, la distance entre états et le temps passé dans chacun.",
    },
    {
      id: "bvitesses",
      name: "Les échelles",
      eyebrow: "Les vitesses",
      family: "echo",
      hint: "Révèle ce qui bouge vite et ce qui bouge lentement, ensemble : la trame se lit sur trois temps (40 ms, 800 ms, 12 s) reliés par le même instant. Piloté par le signal décimé à trois vitesses et sa dérivée.",
      number: "IX",
      reveals:
        "Révèle ce qui bouge vite et ce qui bouge lentement, ensemble : la trame se lit sur trois temps (40 ms, 800 ms, 12 s) reliés par le même instant. Piloté par le signal décimé à trois vitesses et sa dérivée.",
      driver: "Les vitesses",
      contrastCue:
        "Révèle ce qui bouge vite et ce qui bouge lentement, ensemble : la trame se lit sur trois temps (40 ms, 800 ms, 12 s) reliés par le même instant. Piloté par le signal décimé à trois vitesses et sa dérivée.",
    },
    {
      id: "bvoile",
      name: "Voile boréal",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Quelle forme prend la nappe de fréquences quand on la laisse onduler ? Des rideaux qui se gonflent avec chaque bande du spectre.",
      number: "P1",
      reveals:
        "Quelle forme prend la nappe de fréquences quand on la laisse onduler ? Des rideaux qui se gonflent avec chaque bande du spectre.",
      driver: "Prodige",
      contrastCue:
        "Quelle forme prend la nappe de fréquences quand on la laisse onduler ? Des rideaux qui se gonflent avec chaque bande du spectre.",
    },
    {
      id: "blissajous",
      name: "Lissajous 3D",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Que dessine la gauche face à la droite quand on leur donne de la profondeur ? Un ruban qui tourne et garde la trace de ses instants.",
      number: "P2",
      reveals:
        "Que dessine la gauche face à la droite quand on leur donne de la profondeur ? Un ruban qui tourne et garde la trace de ses instants.",
      driver: "Prodige",
      contrastCue:
        "Que dessine la gauche face à la droite quand on leur donne de la profondeur ? Un ruban qui tourne et garde la trace de ses instants.",
    },
    {
      id: "bencre",
      name: "Encre",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Où va l’énergie quand elle circule ? Des particules poussées par un champ de bruit ; les attaques font éclater une goutte.",
      number: "P3",
      reveals:
        "Où va l’énergie quand elle circule ? Des particules poussées par un champ de bruit ; les attaques font éclater une goutte.",
      driver: "Prodige",
      contrastCue:
        "Où va l’énergie quand elle circule ? Des particules poussées par un champ de bruit ; les attaques font éclater une goutte.",
    },
    {
      id: "bmandala",
      name: "Mandala",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Et si le signal se répétait en miroir ? La forme d’onde et le spectre tournent en symétrie autour d’un centre.",
      number: "P4",
      reveals:
        "Et si le signal se répétait en miroir ? La forme d’onde et le spectre tournent en symétrie autour d’un centre.",
      driver: "Prodige",
      contrastCue:
        "Et si le signal se répétait en miroir ? La forme d’onde et le spectre tournent en symétrie autour d’un centre.",
    },
    {
      id: "bmurmure",
      name: "Murmure",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Comment une nuée réagit-elle à un coup ? Des oiseaux numériques se regroupent et se dispersent au rythme des attaques.",
      number: "P5",
      reveals:
        "Comment une nuée réagit-elle à un coup ? Des oiseaux numériques se regroupent et se dispersent au rythme des attaques.",
      driver: "Prodige",
      contrastCue:
        "Comment une nuée réagit-elle à un coup ? Des oiseaux numériques se regroupent et se dispersent au rythme des attaques.",
    },
    {
      id: "beclairs",
      name: "Éclairs",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Quand le son frappe fort, où part la décharge ? Des éclairs ramifiés naissent des crêtes et s’éteignent avec leur énergie.",
      number: "P6",
      reveals:
        "Quand le son frappe fort, où part la décharge ? Des éclairs ramifiés naissent des crêtes et s’éteignent avec leur énergie.",
      driver: "Prodige",
      contrastCue:
        "Quand le son frappe fort, où part la décharge ? Des éclairs ramifiés naissent des crêtes et s’éteignent avec leur énergie.",
    },
    {
      id: "bsphere",
      name: "Sphère harmonique",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Quelles fréquences gonflent un astre ? La surface d’une sphère se bosse selon le spectre, et se lisse dans le silence.",
      number: "P7",
      reveals:
        "Quelles fréquences gonflent un astre ? La surface d’une sphère se bosse selon le spectre, et se lisse dans le silence.",
      driver: "Prodige",
      contrastCue:
        "Quelles fréquences gonflent un astre ? La surface d’une sphère se bosse selon le spectre, et se lisse dans le silence.",
    },
    {
      id: "bondes",
      name: "Ondes",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Que devient un son dans un étang ? Chaque attaque lance une ondelette ; leurs interférences dessinent le paysage.",
      number: "P8",
      reveals:
        "Que devient un son dans un étang ? Chaque attaque lance une ondelette ; leurs interférences dessinent le paysage.",
      driver: "Prodige",
      contrastCue:
        "Que devient un son dans un étang ? Chaque attaque lance une ondelette ; leurs interférences dessinent le paysage.",
    },
    {
      id: "bjulia",
      name: "Julia",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "À quoi ressemble la complexité d’un son ? Un fractal dont la constante bouge avec le niveau et les basses.",
      number: "P9",
      reveals:
        "À quoi ressemble la complexité d’un son ? Un fractal dont la constante bouge avec le niveau et les basses.",
      driver: "Prodige",
      contrastCue:
        "À quoi ressemble la complexité d’un son ? Un fractal dont la constante bouge avec le niveau et les basses.",
    },
    {
      id: "bspirale",
      name: "Spirale polaire",
      eyebrow: "Prodige",
      family: "wonder",
      hint: "Le spectrogramme enroulé sur lui-même : le passé s’éloigne du centre en spirale et les notes rayonnent.",
      number: "P10",
      reveals:
        "Le spectrogramme enroulé sur lui-même : le passé s’éloigne du centre en spirale et les notes rayonnent.",
      driver: "Prodige",
      contrastCue:
        "Le spectrogramme enroulé sur lui-même : le passé s’éloigne du centre en spirale et les notes rayonnent.",
    },
    {
      id: "nacre",
      name: "Nacre",
      hint: "Des filaments de verre se nouent sous la pression des basses. Les aigus en allument les perles.",
      driver: "Des filaments de verre se nouent sous la pression des basses. Les aigus en allument les perles.",
      contrastCue: "Des filaments de verre se nouent sous la pression des basses. Les aigus en allument les perles.",
      reveals: "Des filaments de verre se nouent sous la pression des basses. Les aigus en allument les perles.",
      family: "voyage",
      number: "V1",
      eyebrow: "Voyage",
    },
    {
      id: "exode",
      name: "Exode",
      hint: "Les fréquences sculptent un paysage. Les attaques se propagent vers vous comme des vagues.",
      driver: "Les fréquences sculptent un paysage. Les attaques se propagent vers vous comme des vagues.",
      contrastCue: "Les fréquences sculptent un paysage. Les attaques se propagent vers vous comme des vagues.",
      reveals: "Les fréquences sculptent un paysage. Les attaques se propagent vers vous comme des vagues.",
      family: "voyage",
      number: "V2",
      eyebrow: "Voyage",
    },
    {
      id: "iris",
      name: "Iris",
      hint: "Les harmoniques brodent une rosace. La couleur suit la brillance du son et les frappes ouvrent la pupille.",
      driver:
        "Les harmoniques brodent une rosace. La couleur suit la brillance du son et les frappes ouvrent la pupille.",
      contrastCue:
        "Les harmoniques brodent une rosace. La couleur suit la brillance du son et les frappes ouvrent la pupille.",
      reveals:
        "Les harmoniques brodent une rosace. La couleur suit la brillance du son et les frappes ouvrent la pupille.",
      family: "voyage",
      number: "V3",
      eyebrow: "Voyage",
    },
  );
  const ASPECT_NEUTRE = {
    hue: 0,
    saturate: 1,
    contrast: 1,
    brightness: 1,
    speed: 1,
    density: 1,
    amplitude: 1,
    symmetry: 6,
  };
  const creerAspect = (i, f, l = {}) => ({
    ...ASPECT_NEUTRE,
    ...l,
    id: i,
    name: f,
  });
  const ASPECTS_STANDARD = [
    creerAspect("natif", "Natif"),
    creerAspect("glacier", "Glacier", {
      hue: 200,
      saturate: 0.9,
    }),
    creerAspect("braise", "Braise", {
      hue: -12,
      saturate: 1.35,
      contrast: 1.12,
      speed: 0.7,
    }),
    creerAspect("acide", "Acide", {
      hue: 110,
      saturate: 1.5,
      speed: 1.6,
    }),
    creerAspect("lune", "Lune", {
      saturate: 0.15,
      contrast: 0.9,
      speed: 0.4,
      brightness: 0.92,
    }),
  ];
  const ASPECTS_PAR_VISION = {
    meters: ASPECTS_STANDARD,
    scope: ASPECTS_STANDARD,
    spectrum: ASPECTS_STANDARD,
    spectrogram: ASPECTS_STANDARD,
    stereo: ASPECTS_STANDARD,
    sediment: ASPECTS_STANDARD,
    constellation: ASPECTS_STANDARD,
    remanence: ASPECTS_STANDARD,
    attente: ASPECTS_STANDARD,
    vide: ASPECTS_STANDARD,
    largeur: ASPECTS_STANDARD,
    grain: ASPECTS_STANDARD,
    changements: ASPECTS_STANDARD,
    vitesses: ASPECTS_STANDARD,
    voile: [
      creerAspect("rideau", "Rideau fin", {
        density: 0.5,
        amplitude: 0.6,
      }),
      creerAspect("tempete", "Tempête boréale", {
        density: 1.6,
        amplitude: 1.8,
        speed: 1.2,
      }),
      creerAspect("veille", "Veille", {
        speed: 0.35,
        amplitude: 0.5,
        saturate: 0.6,
        brightness: 0.9,
      }),
      creerAspect("neon", "Néon", {
        hue: 120,
        saturate: 1.6,
        density: 1.2,
      }),
    ],
    lissajous: [
      creerAspect("ruban", "Ruban", {
        amplitude: 1,
      }),
      creerAspect("vrille", "Vrille", {
        amplitude: 1.5,
        speed: 1.5,
      }),
      creerAspect("soie", "Fil de soie", {
        amplitude: 0.6,
        saturate: 0.7,
      }),
      creerAspect("plasma", "Plasma", {
        hue: 300,
        saturate: 1.5,
        contrast: 1.2,
      }),
    ],
    encre: [
      creerAspect("goutte", "Goutte", {
        density: 0.6,
      }),
      creerAspect("ocean", "Océan d’encre", {
        density: 1.6,
        hue: 200,
      }),
      creerAspect("lavis", "Lavis", {
        density: 1,
        saturate: 0.5,
        speed: 0.5,
      }),
      creerAspect("lait", "Encre de lait", {
        hue: 40,
        density: 1.2,
      }),
    ],
    mandala: [
      creerAspect("rosace", "Rosace", {
        symmetry: 6,
      }),
      creerAspect("octo", "Octogone", {
        symmetry: 8,
      }),
      creerAspect("douze", "Douze pétales", {
        symmetry: 12,
        amplitude: 1.3,
      }),
      creerAspect("croix", "Croix boréale", {
        symmetry: 4,
        hue: 180,
      }),
    ],
    murmure: [
      creerAspect("volee", "Volée", {
        density: 1,
      }),
      creerAspect("nuee", "Nuée dense", {
        density: 1.8,
      }),
      creerAspect("maree", "Lente marée", {
        density: 0.6,
        speed: 0.5,
      }),
      creerAspect("etincelle", "Étincelle", {
        amplitude: 2,
        hue: 330,
      }),
    ],
    eclairs: [
      creerAspect("orage", "Orage", {
        density: 1.5,
        amplitude: 1.3,
      }),
      creerAspect("veillee", "Veillée", {
        density: 0.5,
        amplitude: 0.8,
        saturate: 0.6,
      }),
      creerAspect("tesla", "Tesla", {
        hue: 200,
        saturate: 1.6,
        contrast: 1.2,
        density: 1.2,
      }),
      creerAspect("lointain", "Tempête lointaine", {
        speed: 0.6,
        amplitude: 1.8,
      }),
    ],
    sphere: [
      creerAspect("planete", "Planète", {
        symmetry: 6,
      }),
      creerAspect("oursin", "Oursin", {
        symmetry: 16,
        amplitude: 1.6,
      }),
      creerAspect("bille", "Bille calme", {
        amplitude: 0.4,
        speed: 0.5,
      }),
      creerAspect("bulle", "Bulle acide", {
        hue: 110,
        saturate: 1.6,
        symmetry: 10,
      }),
    ],
    ondes: [
      creerAspect("etang", "Étang", {
        density: 1,
      }),
      creerAspect("pluie", "Pluie d’eau", {
        density: 2.2,
        amplitude: 0.8,
      }),
      creerAspect("gong", "Gong", {
        amplitude: 1.8,
        speed: 0.6,
      }),
      creerAspect("lagon", "Lagon", {
        hue: 170,
        saturate: 1.3,
      }),
    ],
    julia: [
      creerAspect("ciel", "Ciel", {
        amplitude: 1,
        density: 1,
      }),
      creerAspect("dentelle", "Dentelle", {
        density: 1.8,
      }),
      creerAspect("brume", "Brume", {
        amplitude: 0.6,
        speed: 0.6,
        saturate: 0.6,
      }),
      creerAspect("feu", "Feu", {
        hue: -20,
        saturate: 1.6,
        density: 1.3,
      }),
    ],
    spirale: [
      creerAspect("ruban", "Ruban", {
        amplitude: 1,
      }),
      creerAspect("nacre", "Nacre", {
        hue: 200,
        saturate: 0.8,
      }),
      creerAspect("braise", "Braise", {
        hue: -15,
        saturate: 1.5,
        speed: 1.3,
      }),
      creerAspect("cadran", "Cadran", {
        amplitude: 1.8,
        saturate: 0.5,
        contrast: 1.2,
      }),
    ],
  };
  function filtreAspect(i) {
    return `hue-rotate(${i.hue}deg) saturate(${i.saturate}) contrast(${i.contrast}) brightness(${i.brightness})`;
  }
  // Identifiant de la vision → fabrique, assemblé depuis les quatre familles
  const USINES_VISIONS = { ...USINES_OBSERVATOIRE, ...USINES_SPECTACLES, ...USINES_PRODIGES, ...USINES_VOYAGES };
  const SIGNAUX_VISION = {
    meters: "RMS L/R · crêtes tenues",
    scope: "forme d’onde L/R · amplitude",
    spectrum: "magnitude FFT · centre spectral",
    spectrogram: "FFT glissante · densité spectrale",
    stereo: "cohérence L/R · largeur",
    milkdrop: "signal temps réel · moteur WebGL",
    sediment: "spectre × temps · énergie",
    constellation: "timbres projetés · récurrences",
    remanence: "attaques · harmoniques · traînée",
    attente: "tempo · phase · écart des attaques",
    vide: "pauses absolues et relatives",
    largeur: "spectres mid / side · 32 bandes",
    grain: "planéité · rugosité · clarté de hauteur",
    etats: "MFCC · sonie · attaques → états",
    vitesses: "timbre à 50 ms · 0,6 s · 6 s",
    champ: "champ de bruit simplex · énergie · attaques",
    cathedrale: "historique spectral projeté",
    planetes: "bandes · rapports harmoniques",
    volcan: "relief spectral · fissures",
    lac: "profil spectral · ondes d’attaque",
    aurore: "bandes lissées · dérive lente",
    fresque: "fils de fréquence · trame",
    eclat: "secteurs · fractures · guérison",
    souffle: "crêtes d’énergie · sonie",
    portrait: "temps plié · centroïde · planéité",
  };
  const FAMILLES = {
    voyage: "Voyages",
    spectacle: "Spectacles",
    wonder: "Prodiges",
    invention: "Inventions",
    classic: "Classiques",
    question: "Questions",
    echo: "Variantes",
  };
  const VISIONS_ORDONNEES = Object.keys(FAMILLES).flatMap((i) => VISIONS.filter((f) => f.family === i));
  function BarreGalerie({
    active: i,
    onChange: f,
    engine: l,
    keys: s,
    setKeys: m,
    info: r,
    setInfo: b,
    auto: h,
    setAuto: v,
  }) {
    const [p, A] = useState(false);
    const [u, c] = useState(false);
    const [o, g] = useState(() => {
      try {
        return JSON.parse(localStorage.getItem("sill.fav") || "[]");
      } catch {
        return [];
      }
    });
    const y = VISIONS_ORDONNEES.findIndex((D) => D.id === i);
    const E = VISIONS_ORDONNEES[y];
    const N = useRef(null);
    function L(D) {
      f(VISIONS_ORDONNEES[(y + D + VISIONS_ORDONNEES.length) % VISIONS_ORDONNEES.length].id);
    }
    useEffect(() => {
      if (p) {
        N.current?.showModal();
      } else {
        N.current?.close();
      }
    }, [p]);
    useEffect(() => {
      if (l) {
        l.repeat = h || u;
      }
    }, [h, u, l]);
    useEffect(() => {
      if (!h || !l) {
        return;
      }
      let D = 0;
      let O = setInterval(() => {
        if (!document.hidden && (!!l.getState().isPlaying || !!l.isMic() || !!l.keysLive()) && ++D >= 24) {
          let R = o.length > 1 ? VISIONS_ORDONNEES.filter((_) => o.includes(_.id)) : VISIONS_ORDONNEES.slice(0, 26);
          f(R[(R.findIndex((_) => _.id === i) + 1) % R.length].id);
          D = 0;
        }
      }, 1000);
      return () => clearInterval(O);
    }, [h, i, l, o]);
    function M(D) {
      let O = o.includes(D) ? o.filter((R) => R !== D) : [...o, D];
      g(O);
      try {
        localStorage.setItem("sill.fav", JSON.stringify(O));
      } catch {}
    }
    return elem(
      "div",
      {
        className: "controls",
      },
      elem(
        "button",
        {
          className: "catalog",
          onClick: () => A(true),
          "aria-label": "Galerie",
        },
        elem(IconeLayoutGrid, null),
        " ",
        elem("span", null, "Galerie · ", VISIONS_ORDONNEES.length),
      ),
      elem(
        "button",
        {
          onClick: () => L(-1),
          "aria-label": "Vue précédente",
        },
        elem(IconeChevronLeft, null),
      ),
      elem(
        "button",
        {
          className: "current",
          onClick: () => A(true),
        },
        elem("small", null, FAMILLES[E.family]),
        E.name,
      ),
      elem(
        "button",
        {
          onClick: () => L(1),
          "aria-label": "Vue suivante",
        },
        elem(IconeChevronRight, null),
      ),
      elem(
        "button",
        {
          "aria-pressed": o.includes(i),
          "aria-label": "Favori",
          onClick: () => M(i),
        },
        elem(IconeHeart, {
          fill: o.includes(i) ? "currentColor" : "none",
        }),
      ),
      elem("i", null),
      elem(
        "button",
        {
          "aria-label": "Voyage automatique",
          title: "Changer de vue toutes les 24 s et boucler la source",
          "aria-pressed": h,
          onClick: () => {
            if (!h && l && !s && !l.isMic() && !l.getState().isPlaying) {
              l.toggle();
            }
            v(!h);
          },
        },
        elem(IconeCompass, null),
        elem("span", null, "Voyage auto"),
      ),
      elem(
        "button",
        {
          "aria-label": "Boucle",
          "aria-pressed": u || h,
          disabled: h,
          onClick: () => c(!u),
        },
        elem(IconeRepeat, null),
      ),
      elem(
        "button",
        {
          "aria-label": "Clavier",
          "aria-pressed": s,
          onClick: () => m(!s),
        },
        elem(IconePiano, null),
        elem("span", null, "Clavier"),
      ),
      elem(
        "button",
        {
          "aria-label": "Analyse",
          "aria-pressed": r,
          onClick: () => b(!r),
        },
        elem(IconeAudioLines, null),
        elem("span", null, "Analyse"),
      ),
      elem(
        "dialog",
        {
          ref: N,
          onClose: () => A(false),
          onClick: (D) => {
            if (D.target === N.current) {
              A(false);
            }
          },
        },
        elem(
          "article",
          null,
          elem(
            "header",
            null,
            elem("h2", null, "Galerie sonore"),
            elem(
              "button",
              {
                "aria-label": "Fermer",
                onClick: () => A(false),
              },
              elem(IconeX, null),
            ),
          ),
          elem(
            "p",
            null,
            "Le voyage automatique change de vue toutes les 24 secondes. Choisis au moins deux favoris pour créer ton parcours.",
          ),
          Object.entries(FAMILLES).map(([D, O]) =>
            elem(
              "section",
              {
                key: D,
              },
              elem("h3", null, O),
              elem(
                "div",
                {
                  className: "tiles",
                },
                VISIONS_ORDONNEES.filter((R) => R.family === D).map((R) =>
                  elem(
                    "div",
                    {
                      "data-on": R.id === i,
                      key: R.id,
                    },
                    elem(
                      "button",
                      {
                        onClick: () => {
                          f(R.id);
                          A(false);
                        },
                        "data-v": R.id,
                      },
                      elem("strong", null, R.name),
                      elem("small", null, R.hint),
                    ),
                    elem(
                      "button",
                      {
                        "aria-label": "Favori " + R.name,
                        onClick: () => M(R.id),
                      },
                      elem(IconeHeart, {
                        fill: o.includes(R.id) ? "#ffb785" : "none",
                      }),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
  const PALETTE_AMBRE = ["#f6ead6", "#ffb27b", "#c9834f", "#5c3a2c"];
  const PALETTE_MENTHE = ["#e8fff5", "#9ce6ca", "#4c9e87", "#1d4437"];
  const PALETTE_NUIT = ["#e8ecff", "#9fb6e8", "#5468a8", "#1b2444"];
  const PALETTE_BRAISE = ["#fff1dd", "#ff866d", "#c34a34", "#4d1d16"];
  const PALETTE_GLACE = ["#f4fbff", "#a8d8ea", "#5e93b8", "#1e3c52"];
  const PALETTE_OR = ["#fff6e0", "#f2d59f", "#c9a24a", "#4c3a12"];
  const PALETTE_VIOLET = ["#f6ecff", "#c6a6e8", "#8659b8", "#2c1c44"];
  const PALETTE_GRIS = ["#e9e9e2", "#8d948a", "#454b45", "#12160f"];
  const creerPreset = (i, f, l, s = 1, m = 1, r = 1, b = 0.5, h = 0) => ({
    id: i,
    name: f,
    colors: l,
    gain: s,
    speed: m,
    density: r,
    texture: b,
    mode: h,
  });
  const PRESETS_PAR_VISION = {
    meters: [
      creerPreset("aube", "Aube", PALETTE_AMBRE),
      creerPreset("studio", "Studio", PALETTE_GRIS, 0.85, 0.8, 0.7, 0.25),
      creerPreset("fusee", "Fusée", PALETTE_BRAISE, 1.3, 1.35, 1.2, 0.85),
    ],
    scope: [
      creerPreset("oscillo", "Oscillo", PALETTE_MENTHE),
      creerPreset("ambre", "Ambre", PALETTE_OR, 1.15, 1, 1, 0.2),
      creerPreset("fumee", "Fumée", PALETTE_VIOLET, 0.8, 1, 1, 0.95),
    ],
    spectrum: [
      creerPreset("voile", "Voile", PALETTE_AMBRE),
      creerPreset("jardin", "Jardin", PALETTE_MENTHE, 1.1, 1, 1.15, 0.3),
      creerPreset("verre", "Verre", PALETTE_GLACE, 0.9, 1, 0.8, 0.9),
    ],
    spectrogram: [
      creerPreset("braise", "Braise", PALETTE_BRAISE, 1),
      creerPreset("encre", "Encre", PALETTE_GRIS, 0.75, 1, 1, 0.2),
      creerPreset("aigue", "Aigue", PALETTE_GLACE, 1.25, 1, 1, 0.9),
    ],
    stereo: [
      creerPreset("nebuleuse", "Nébuleuse", PALETTE_VIOLET),
      creerPreset("sel", "Sel", PALETTE_GRIS, 1, 1, 1, 0.2),
      creerPreset("cuivre", "Cuivre", PALETTE_OR, 1.1, 1, 1.2, 0.8),
    ],
    milkdrop: [
      creerPreset("solaire", "Solaire", PALETTE_OR, 1.15, 1, 1, 0.5, 0),
      creerPreset("abysse", "Abysse", PALETTE_NUIT, 0.9, 1, 1, 0.5, 1),
      creerPreset("neon", "Néon", PALETTE_VIOLET, 1.3, 1, 1, 0.5, 2),
    ],
    sediment: [
      creerPreset("dune", "Dune", PALETTE_OR),
      creerPreset("falaise", "Falaise", PALETTE_AMBRE, 1.15, 1, 1.2, 0.7),
      creerPreset("glace", "Glace", PALETTE_GLACE, 0.85, 1, 0.8, 0.25),
    ],
    constellation: [
      creerPreset("nuit", "Nuit", PALETTE_NUIT),
      creerPreset("pollen", "Pollen", PALETTE_MENTHE, 1.1, 1, 1.3, 0.6),
      creerPreset("braise", "Braise", PALETTE_BRAISE, 1.2, 1, 0.9, 0.4),
    ],
    remanence: [
      creerPreset("or", "Or", PALETTE_OR),
      creerPreset("vapeur", "Vapeur", PALETTE_GLACE, 0.85, 1, 1, 0.2),
      creerPreset("rouge", "Rouge", PALETTE_BRAISE, 1.25, 1, 1.1, 0.7),
    ],
    attente: [
      creerPreset("horloge", "Horloge", PALETTE_OR, 1, 1, 1, 0.5),
      creerPreset("atre", "Âtre", PALETTE_BRAISE, 1.15, 1, 1.25, 0.7),
      creerPreset("marbre", "Marbre", PALETTE_GRIS, 0.9, 1, 0.7, 0.2),
    ],
    vide: [
      creerPreset("papier", "Papier", PALETTE_GRIS, 1, 1, 1, 0.2),
      creerPreset("nuit", "Nuit", PALETTE_NUIT, 1.1, 1, 1.15, 0.6),
      creerPreset("ivoire", "Ivoire", PALETTE_OR, 0.95, 1, 0.8, 0.35),
    ],
    largeur: [
      creerPreset("acier", "Acier", PALETTE_GLACE),
      creerPreset("cendre", "Cendre", PALETTE_AMBRE, 1, 1, 1, 0.35),
      creerPreset("sang", "Sang", PALETTE_BRAISE, 1.15, 1, 1.15, 0.8),
    ],
    grain: [
      creerPreset("sable", "Sable", PALETTE_OR),
      creerPreset("graphite", "Graphite", PALETTE_GRIS, 1, 1, 1, 0.2),
      creerPreset("neige", "Neige", PALETTE_GLACE, 1.1, 1, 1.25, 0.9),
    ],
    etats: [
      creerPreset("archipel", "Archipel", PALETTE_MENTHE),
      creerPreset("lave", "Lave", PALETTE_BRAISE, 1.1, 1, 1, 0.6),
      creerPreset("nuit", "Nuit", PALETTE_NUIT, 0.95, 1, 1.2, 0.35),
    ],
    vitesses: [
      creerPreset("pose", "Pose longue", PALETTE_GLACE),
      creerPreset("encre", "Encre", PALETTE_VIOLET, 1, 1, 1, 0.25),
      creerPreset("or", "Or", PALETTE_OR, 1.15, 1, 1, 0.85),
    ],
    champ: [
      creerPreset("sève", "Sève", PALETTE_MENTHE, 1, 1, 1, 0.5, 0),
      creerPreset("orage", "Orage", PALETTE_NUIT, 1.35, 1.8, 1.35, 0.85, 1),
      creerPreset("lave", "Lave", PALETTE_BRAISE, 1.2, 1.25, 1.1, 0.65, 2),
      creerPreset("cendre", "Cendre", PALETTE_GRIS, 0.8, 0.55, 0.65, 0.25, 0),
    ],
    cathedrale: [
      creerPreset("nef", "Nef", PALETTE_OR, 1, 1, 1, 0.5, 0),
      creerPreset("rosace", "Rosace", PALETTE_VIOLET, 1.15, 1, 1, 0.5, 1),
      creerPreset("vitrail", "Vitrail", PALETTE_GLACE, 1.25, 1, 1.2, 0.75, 2),
      creerPreset("crypte", "Crypte", PALETTE_GRIS, 0.85, 1, 0.8, 0.25, 0),
    ],
    planetes: [
      creerPreset("système", "Système", PALETTE_GLACE, 1, 1, 1, 0.5, 0),
      creerPreset("binaire", "Binaire", PALETTE_VIOLET, 1.1, 1, 1, 0.5, 1),
      creerPreset("anneaux", "Anneaux", PALETTE_OR, 1.2, 0.85, 1.15, 0.7, 2),
      creerPreset("poussière", "Poussière", PALETTE_GRIS, 0.9, 1.2, 1.3, 0.3, 0),
    ],
    volcan: [
      creerPreset("magma", "Magma", PALETTE_BRAISE, 1, 1, 1, 0.5, 0),
      creerPreset("cendre", "Cendre", PALETTE_GRIS, 0.85, 1, 1, 0.25, 1),
      creerPreset("néon", "Néon", PALETTE_VIOLET, 1.25, 1.15, 1.15, 0.85, 2),
      creerPreset("solfatare", "Solfatare", PALETTE_OR, 1.1, 1, 1, 0.6, 0),
    ],
    lac: [
      creerPreset("lac noir", "Lac noir", PALETTE_NUIT, 1, 1, 1, 0.5, 0),
      creerPreset("mercure", "Mercure", PALETTE_GLACE, 1.15, 1, 1, 0.75, 1),
      creerPreset("givre", "Givre", PALETTE_MENTHE, 0.9, 1, 1, 0.2, 2),
      creerPreset("pétrole", "Pétrole", PALETTE_VIOLET, 1.1, 1, 1.15, 0.6, 0),
    ],
    aurore: [
      creerPreset("aurore", "Aurore", PALETTE_MENTHE, 1, 1, 1, 0.5, 0),
      creerPreset("onde", "Onde", PALETTE_GLACE, 1.1, 1.35, 1.15, 0.7, 1),
      creerPreset("cristal", "Cristal", PALETTE_VIOLET, 1.25, 1, 1, 0.35, 2),
      creerPreset("soufre", "Soufre", PALETTE_OR, 1.1, 0.85, 1.25, 0.85, 0),
    ],
    fresque: [
      creerPreset("métier", "Métier", PALETTE_AMBRE, 1, 1, 1, 0.5, 0),
      creerPreset("ruban", "Ruban", PALETTE_BRAISE, 1.15, 1.25, 1.1, 0.75, 1),
      creerPreset("moire", "Moiré", PALETTE_VIOLET, 1, 1, 1.35, 0.35, 2),
      creerPreset("lin", "Lin", PALETTE_GRIS, 0.85, 1, 0.85, 0.2, 0),
    ],
    eclat: [
      creerPreset("verre", "Verre", PALETTE_GLACE, 1, 1, 1, 0.5, 0),
      creerPreset("obsidienne", "Obsidienne", PALETTE_GRIS, 1.1, 1, 1, 0.2, 1),
      creerPreset("grenat", "Grenat", PALETTE_BRAISE, 1.25, 1.15, 1.15, 0.85, 2),
      creerPreset("cristal", "Cristal", PALETTE_VIOLET, 1.1, 1, 1, 0.6, 0),
    ],
    souffle: [
      creerPreset("fumée", "Fumée", PALETTE_GRIS, 1, 1, 1, 0.5, 0),
      creerPreset("bulle", "Bulle", PALETTE_GLACE, 1.15, 1.25, 1.15, 0.75, 1),
      creerPreset("vapeur", "Vapeur", PALETTE_MENTHE, 0.95, 1, 1, 0.25, 2),
      creerPreset("ambre", "Ambre", PALETTE_OR, 1.15, 0.85, 1.25, 0.6, 0),
    ],
    portrait: [
      creerPreset("radar", "Radar", PALETTE_MENTHE, 1, 1, 1, 0.5, 0),
      creerPreset("spirale", "Spirale", PALETTE_OR, 1.15, 1.35, 1.15, 0.75, 1),
      creerPreset("corolle", "Corolle", PALETTE_VIOLET, 1.25, 1, 1.3, 0.4, 2),
      creerPreset("marée", "Marée", PALETTE_GLACE, 1, 0.75, 1.1, 0.25, 0),
    ],
  };
  for (const i of Object.keys(PRESETS_PAR_VISION)) {
    const f = PRESETS_PAR_VISION[i];
    if (f.every((l) => l.mode === 0)) {
      f.forEach((l, s) => {
        l.mode = s % 3;
      });
    }
  }
  function trouverPreset(i, f) {
    const l = PRESETS_PAR_VISION[i] ?? [];
    return l.find((s) => s.id === f) ?? l[0];
  }
  PRESETS_PAR_VISION.bmeters = ASPECTS_PAR_VISION.meters.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bscope = ASPECTS_PAR_VISION.scope.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bspectrum = ASPECTS_PAR_VISION.spectrum.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bspectrogram = ASPECTS_PAR_VISION.spectrogram.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bstereo = ASPECTS_PAR_VISION.stereo.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bsediment = ASPECTS_PAR_VISION.sediment.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bconstellation = ASPECTS_PAR_VISION.constellation.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bremanence = ASPECTS_PAR_VISION.remanence.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.battente = ASPECTS_PAR_VISION.attente.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bvide = ASPECTS_PAR_VISION.vide.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.blargeur = ASPECTS_PAR_VISION.largeur.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bgrain = ASPECTS_PAR_VISION.grain.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bchangements = ASPECTS_PAR_VISION.changements.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bvitesses = ASPECTS_PAR_VISION.vitesses.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bvoile = ASPECTS_PAR_VISION.voile.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.blissajous = ASPECTS_PAR_VISION.lissajous.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bencre = ASPECTS_PAR_VISION.encre.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bmandala = ASPECTS_PAR_VISION.mandala.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bmurmure = ASPECTS_PAR_VISION.murmure.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.beclairs = ASPECTS_PAR_VISION.eclairs.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bsphere = ASPECTS_PAR_VISION.sphere.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bondes = ASPECTS_PAR_VISION.ondes.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bjulia = ASPECTS_PAR_VISION.julia.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.bspirale = ASPECTS_PAR_VISION.spirale.map((i) => ({
    ...creerPreset(i.id, i.name, PALETTE_MENTHE),
    look: i,
  }));
  PRESETS_PAR_VISION.nacre = [
    creerPreset("opal", "Opaline", PALETTE_MENTHE),
    creerPreset("indigo", "Ultraviolet", PALETTE_VIOLET, 1.15, 1.28, 1, 0.5, 0),
    creerPreset("feu", "Incandescence", PALETTE_BRAISE, 1, 0.72, 1, 0.5, 0),
    creerPreset("glace", "Banquise", PALETTE_GLACE, 1, 0.48, 1, 0.5, 0),
  ];
  PRESETS_PAR_VISION.exode = [
    creerPreset("opal", "Opaline", PALETTE_MENTHE),
    creerPreset("indigo", "Ultraviolet", PALETTE_VIOLET, 1.15, 1.28, 1, 0.5, 0),
    creerPreset("feu", "Incandescence", PALETTE_BRAISE, 1, 0.72, 1, 0.5, 0),
    creerPreset("glace", "Banquise", PALETTE_GLACE, 1, 0.48, 1, 0.5, 0),
  ];
  PRESETS_PAR_VISION.iris = [
    creerPreset("opal", "Opaline", PALETTE_MENTHE),
    creerPreset("indigo", "Ultraviolet", PALETTE_VIOLET, 1.15, 1.28, 1, 0.5, 0),
    creerPreset("feu", "Incandescence", PALETTE_BRAISE, 1, 0.72, 1, 0.5, 0),
    creerPreset("glace", "Banquise", PALETTE_GLACE, 1, 0.48, 1, 0.5, 0),
  ];

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, {
    BarreGalerie,
    FAMILLES,
    PRESETS_PAR_VISION,
    SIGNAUX_VISION,
    USINES_VISIONS,
    VISIONS,
    filtreAspect,
    trouverPreset,
  });
})((window.Sillage = window.Sillage || {}));
