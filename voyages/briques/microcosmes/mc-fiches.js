/* Microcosmes — mc-fiches.js : les fiches (format de la brique atlas : planche illustrée, étiquette de preuve, références, « voir dans la scène »).
   Une fiche par sujet du catalogue (ESPECES_REF : 48 sujets) plus la pointe tunnel de « Au-delà des microscopes ». Le contenu est celui de
   l'ancienne fenêtre de texte (la notice du sujet, comment ça marche, tes trouvailles, le coin des grands), mis en page et illustré.
   La planche est dessinée ici, comme dans l'oculaire : l'image de la lame (ou le vivant sur son fond d'eau) dans le champ rond, la barre d'échelle.
   MC.atlas = { ouvrir(groupe?), fiche(cle), courante() } — créé à la première demande. Global MC. */
(function () {
  'use strict';
  const MC = (window.MC = window.MC || {});
  const GROUPES = { stereo: 'Loupe', droit: 'Lames', inverse: 'Cultures', meb: 'Surfaces', met: 'Coupes', modele: 'Modèles' };
  const ORDRE_GROUPES = ['Lames', 'Loupe', 'Cultures', 'Surfaces', 'Coupes', 'Modèles'];

  // Références : des ouvrages et des articles où l'on trouve ces sujets (titre, éditeur).
  const REFS = {
    cellule: 'Molecular Biology of the Cell, W. W. Norton (biologie de la cellule : noyau, mitochondrie, division, cytosquelette).',
    histo: 'Histology: A Text and Atlas, Wolters Kluwer (les tissus vus au microscope : sang, muscle, vaisseaux, peau).',
    plantes: 'Biology of Plants, W. H. Freeman (cellules végétales, stomates, chloroplastes, bois, pollen).',
    protistes: 'Free-Living Freshwater Protozoa: A Colour Guide, CRC Press (protistes d’eau douce : paramécie, euglène, vorticelle, stentor).',
    invertebres: 'Invertebrates, Sinauer Associates (rotifères, tardigrades, daphnies, nématodes).',
    diatomees: 'The Diatoms: Biology and Morphology of the Genera, Cambridge University Press.',
    bacteries: 'Bergey’s Manual of Systematic Bacteriology, Springer (bactéries lactiques, levures et ferments).',
    optique: 'Fundamentals of Light Microscopy and Electronic Imaging, Wiley (loupe, champ clair, contraste de phase, fluorescence).',
    meb: 'Scanning Electron Microscopy and X-ray Microanalysis, Springer (le microscope électronique à balayage).',
    met: 'Transmission Electron Microscopy: A Textbook for Materials Science, Springer (le microscope électronique à transmission).',
    biomimetisme: 'Biomimetics: Nature-Based Innovation, CRC Press (gecko, lotus, peau de requin, ailes de morpho).',
    gecko: 'Evidence for van der Waals adhesion in gecko setae, Proceedings of the National Academy of Sciences 99 (2002).',
    lotus: 'Purity of the sacred lotus, or escape from contamination in biological surfaces, Planta 202 (1997).',
    photonique: 'Photonic structures in biology, Nature 424 (2003).',
    quantique: 'Introduction to Quantum Mechanics, Cambridge University Press (l’atome d’hydrogène, l’effet tunnel).',
    cern: 'Documentation publique du CERN sur le Grand collisionneur de hadrons et ses détecteurs (home.cern).',
    stm: 'Le microscope à effet tunnel : prix Nobel de physique 1986 (nobelprize.org).'
  };
  const REFS_DE = {
    elodee: ['plantes', 'optique'], oignon: ['plantes', 'optique'], stomates: ['plantes', 'optique'], spirogyre: ['plantes', 'protistes'], chloroplaste: ['plantes', 'met'], bois: ['plantes', 'meb'], pollen: ['plantes', 'meb'], etamine: ['plantes', 'optique'],
    paramecie: ['protistes', 'optique'], euglene: ['protistes', 'cellule'], volvox: ['protistes', 'plantes'], vorticelle: ['protistes'], amibe: ['protistes', 'cellule'], stentor: ['protistes'],
    rotifere: ['invertebres', 'optique'], tardigrade: ['invertebres'], daphnie: ['invertebres', 'optique'], nematode: ['invertebres'],
    'sang-grenouille': ['histo', 'cellule'], muscle: ['histo', 'met'], mitochondrie: ['cellule', 'met'],
    fibroblastes: ['cellule', 'histo'], neurones: ['cellule', 'histo'], cardiomyocytes: ['histo', 'cellule'], macrophages: ['cellule', 'histo'], cicatrisation: ['histo', 'cellule'], adipocytes: ['histo', 'cellule'], organoide: ['cellule', 'histo'], mitose: ['cellule'], vaisseaux: ['histo', 'cellule'],
    levures: ['bacteries', 'cellule'], yaourt: ['bacteries', 'optique'],
    gecko: ['gecko', 'biomimetisme', 'meb'], lotus: ['lotus', 'biomimetisme', 'meb'], requin: ['biomimetisme', 'meb'], morpho: ['photonique', 'meb'], mouche: ['meb', 'invertebres'], 'tete-mouche': ['invertebres', 'optique'], 'aile-papillon': ['photonique', 'optique'],
    diatomee: ['diatomees', 'meb'], radiolaire: ['meb', 'protistes'], coccolithophore: ['meb', 'protistes'], nacre: ['meb', 'biomimetisme'],
    sable: ['optique'], sel: ['optique'], plume: ['optique', 'biomimetisme'],
    hydrogene: ['quantique'], collision: ['cern'], tunnel: ['stm', 'quantique']
  };
  const TUNNEL = { nom: 'Pointe tunnel', court: 'Une pointe métallique, terminée par un seul atome, effleure une surface sans la toucher. Des électrons « sautent » le vide qui les sépare (c’est l’effet tunnel) : le courant mesuré dit si un atome se trouve juste dessous. En la promenant, on dessine la surface atome par atome.', appareil: 'modele', w_um: 0.002 };


  // Relecture pour les néophytes : le texte principal de chaque fiche, sans jargon non expliqué (le terme savant reste entre parenthèses, expliqué).
  // Ces phrases remplacent celles du catalogue d'espèces (brique echantillon) dans la fiche uniquement ; la scène garde ses propres textes.
  const CLAIR = {
    elodee: { plus: 'Regarde les grains verts : ce sont les chloroplastes, les petites usines à lumière de la plante. Ils circulent le long des parois, à 3 ou 9 µm par seconde : on appelle ce courant la cyclose.' },
    oignon: { court: 'La couleur vient de la vacuole, la grande poche qui remplit la cellule. Observe le contenu se retirer quand l’eau quitte la cellule.',
      notice: 'Des cellules allongées dont la vacuole est colorée en pourpre. Quand on ajoute du sel, la cellule perd son eau et son contenu se décolle de la paroi : c’est la plasmolyse, un choc osmotique (l’eau passe vers le côté le plus salé).',
      plus: 'La couleur vient de la grande vacuole de chaque cellule (des pigments appelés anthocyanes). Dans l’eau salée, elle rétrécit : c’est la plasmolyse.', colo: 'Couleur naturelle de la vacuole, due aux pigments anthocyanes.' },
    paramecie: { court: 'Ses cils, de minuscules poils qui rament, la propulsent. Repère la vacuole claire qui se remplit puis se vide pour évacuer l’excès d’eau.',
      notice: 'Un être d’une seule cellule, couvert de cils, presque visible à l’œil nu. Il nage en tournant en hélice et se débarrasse de l’eau qui entre sans cesse grâce à deux poches qui se vident à tour de rôle (les vésicules contractiles).' },
    stomates: { court: 'Deux cellules de garde entourent chaque pore. En se gonflant d’eau (on dit qu’elles sont turgescentes) ou en s’en vidant, elles ouvrent ou ferment le pore et règlent les échanges de gaz de la feuille.',
      notice: 'Les petits pores de la feuille, par où entrent le CO₂ et sortent l’oxygène et la vapeur d’eau (la transpiration).' },
    tardigrade: { notice: 'Un minuscule animal à huit pattes, l’« ourson d’eau » (un panarthropode : un cousin lointain des insectes et des araignées). Privé d’eau, il se met en veille complète (la cryptobiose) et peut survivre des années. Il se nourrit en perçant ses proies puis en aspirant leur contenu avec une pompe musclée placée au début de sa gorge (le bulbe pharyngien).' },
    spirogyre: { notice: 'De longs filaments formés de cellules en cylindres. Chaque cellule contient un ruban vert enroulé en spirale (le chloroplaste), parsemé de petits points où se fabrique l’amidon, la réserve de sucre de la plante.' },
    'sang-grenouille': { court: 'Le centre violet est un noyau. Les globules rouges humains adultes, eux, n’en ont plus. Le sang est étalé en couche fine et fixé (c’est un frottis).',
      notice: 'Contrairement à ceux de l’humain, les globules rouges des amphibiens (grenouilles, tritons) gardent un noyau, bien visible au centre.',
      plus: 'Les globules rouges de grenouille ont un noyau (ceux de l’humain n’en ont plus).', colo: 'Colorant dit May-Grünwald-Giemsa : noyaux violets, intérieur des cellules rose orangé.' },
    volvox: { court: 'Les petites sphères sont des colonies filles. À la surface, des cellules à fouets (les flagelles) coopèrent pour faire tourner la colonie.',
      notice: 'Une boule creuse formée de milliers de cellules, chacune munie de deux fouets. Leurs battements coordonnés font rouler la colonie dans l’eau.' },
    euglene: { court: 'Observe la tache rouge près du fouet (le flagelle). Elle aide l’euglène à repérer d’où vient la lumière.',
      notice: 'Une cellule qui fait la photosynthèse comme une plante, mais qui peut aussi se nourrir comme un animal (on dit qu’elle est mixotrophe). Elle nage vers la lumière grâce à une tache rouge sensible à la lumière, colorée par des carotènes (le pigment des carottes).' },
    daphnie: { court: 'Observe le cœur près du dos, puis compare sa cadence à celle des appendices (les antennes et les pattes). Le gros point noir est l’œil composé, fait de nombreuses petites facettes.',
      notice: 'Un petit crustacé d’eau douce, la « puce d’eau », qui dérive avec le plancton (les êtres minuscules en suspension). Transparente, elle laisse voir son cœur, dans le dos, et son grand œil, mobile.' },
    fibroblastes: { notice: 'Des cellules du tissu qui relie et soutient le corps. Elles fabriquent le collagène, la « colle » de la peau. Ici, elles s’étalent au fond d’une boîte de culture.' },
    yaourt: { court: 'Distingue les bâtonnets et les chaînettes de petites boules (les coques). Le frémissement des particules n’est pas une nage active : c’est l’agitation de l’eau qui les bouscule.',
      notice: 'Une bactérie qui fait cailler le lait. Elle se divise à 30 °C, en formant des paires de petites boules ovales (des coques).',
      plus: 'Les bâtonnets et les chaînettes sont des ferments lactiques, des bactéries du lait. Ils tremblent mais ne nagent pas.' },
    neurones: { court: 'D’un corps cellulaire à l’autre, suis les prolongements. Les éclats verts illustrent l’activité des cellules, invisible sans cette coloration.',
      notice: 'Chaque neurone étend des prolongements dont la pointe (le cône de croissance) explore autour d’elle, guidée par de fines fibres internes, et finit par se brancher sur les cellules voisines.' },
    cardiomyocytes: { notice: 'Un tapis de cellules de cœur, obtenues à partir de cellules souches (des cellules capables de devenir presque n’importe quel tissu), qui battent en rythme : environ 60 battements par minute à 37 °C.' },
    levures: { notice: 'Des organismes d’une seule cellule, ovales, d’environ 5 µm (5 millièmes de millimètre), qui se multiplient en poussant un bourgeon à l’une de leurs extrémités.' },
    macrophages: { court: 'Le bord mobile entoure une particule. Celle-ci entre dans un petit compartiment interne (le phagosome) où elle sera digérée.',
      notice: 'Des cellules du système immunitaire qui traquent les particules étrangères et les englobent, ici au fond de la boîte de culture.' },
    cicatrisation: { notice: 'Une couche de cellules qui comble une blessure en avançant, menée par des cellules « leaders » en première ligne.' },
    adipocytes: { court: 'Les petites boules rondes dévient la lumière : ce sont des gouttelettes de graisse. Change la mise au point pour les séparer.',
      notice: 'Une cellule allongée qui, en se transformant en cellule de graisse, se remplit de gouttelettes brillantes (des triglycérides, la graisse de réserve).' },
    organoide: { notice: 'Une structure en trois dimensions, faite de cellules d’intestin qui s’organisent d’elles-mêmes et reproduisent les creux (les cryptes) de la paroi intestinale.' },
    mitose: { notice: 'Le film accéléré d’une cellule qui se prépare, puis se divise en deux : c’est le cycle cellulaire. Elle appartient à une lignée célèbre (HeLa), issue en 1951 de cellules prélevées sur Henrietta Lacks, une patiente américaine qui n’a jamais su qu’elles serviraient à la science du monde entier ; on lui doit beaucoup, et son histoire a fait évoluer les règles sur le consentement.' },
    gecko: { court: 'Chaque soie (un poil très fin) se ramifie en extrémités aplaties, les spatules. Le grand nombre de contacts contribue à l’adhérence.' },
    diatomee: { court: 'Suis une rangée de pores du centre au bord. La coque ajourée, ou frustule, est faite de silice (la matière du verre).' },
    morpho: { court: 'Les écailles se chevauchent comme des tuiles. Leurs lamelles fines ne renvoient que certaines couleurs, c’est-à-dire certaines longueurs d’onde de la lumière.',
      notice: 'Des stries garnies de fines lamelles régulièrement espacées : elles renvoient surtout le bleu par interférences (les ondes de lumière se renforcent ou s’annulent), sans aucun pigment.' },
    lotus: { notice: 'Une double rugosité, à l’échelle du micromètre puis du nanomètre, emprisonne un coussin d’air sous les gouttes : elles roulent et emportent la saleté (c’est l’effet lotus, autonettoyant ; les physiciens parlent d’état de Cassie-Baxter).' },
    pollen: { court: 'Les épines sortent de l’exine, la paroi externe du grain. Repère les perforations entre deux pointes.',
      notice: 'Une coque très résistante (en sporopollénine, l’une des matières les plus solides du vivant) hérissée de pointes qui s’accrochent aux poils des insectes pollinisateurs.' },
    requin: { notice: 'Des écailles en forme de petites dents (les écailles placoïdes), profilées pour guider les micro-tourbillons de l’eau qui frotte le long de la peau (la couche limite).' },
    radiolaire: { notice: 'Un squelette minéral sphérique aux formes géométriques étonnantes, fabriqué par un organisme d’une seule cellule du plancton marin.' },
    mouche: { court: 'Chaque facette est une unité visuelle, l’ommatidie. Cherche les poils entre les facettes.',
      notice: 'Un pavage parfait en demi-sphère : chaque facette de la cornée est entourée d’un petit poil sensible au toucher.' },
    coccolithophore: { court: 'Les petites plaques de calcaire se recouvrent autour d’une cellule. Observe les éléments qui rayonnent sur chaque disque.',
      notice: 'Une algue microscopique du plancton, habillée de petites rosettes de calcite (un calcaire). Elle joue un rôle majeur dans le cycle mondial du carbone.' },
    bois: { court: 'Les ponctuations laissent passer l’eau d’un tube (une trachéide) à l’autre. Cherche le disque central et son réseau de fibres.',
      notice: 'De minuscules soupapes qui empêchent les bulles d’air de se propager dans les tubes qui conduisent la sève (le xylème).' },
    nacre: { notice: 'Un matériau naturel jusqu’à 3 000 fois plus résistant à la rupture que le calcaire pur, parce que ses couches détournent les fissures.' },
    chloroplaste: { court: 'Les piles sombres sont des grana, là où la lumière est captée. Suis les membranes qui relient deux piles et ouvre la reconstitution de la photosynthèse.', colo: 'Sels de plomb et d’uranium : ils arrêtent les électrons et font ressortir les structures.' },
    muscle: { court: 'Mesure l’intervalle entre deux stries Z, les traits sombres réguliers. Lors du raccourcissement, les filaments glissent les uns sur les autres.', colo: 'Sels de plomb et d’uranium : ils arrêtent les électrons et font ressortir les structures.' },
    mitochondrie: { court: 'Les crêtes sont des replis de la membrane interne. Elles augmentent la surface qui produit l’ATP, la « monnaie d’énergie » de la cellule.',
      notice: 'La centrale d’énergie de la cellule : sur les replis de sa membrane interne (les crêtes), une chaîne de réactions pompe des protons pour fabriquer l’ATP, la monnaie d’énergie de la cellule.', colo: 'Sels de plomb et d’uranium : ils arrêtent les électrons et font ressortir les structures.' },
    hydrogene: { court: 'Chaque point figure un endroit où l’on pourrait trouver l’électron. Plus le nuage est dense, plus l’électron a de chances de s’y trouver.' },
    collision: { court: 'Les particules électriques laissent des trajectoires courbées par le champ magnétique. Les segments droits évoquent des particules sans charge électrique.' },
    amibe: { indice: 'L’amibe avance en poussant des « faux pieds » (les pseudopodes) : son intérieur coule de l’arrière vers l’avant, à 1 ou 2 µm par seconde' }
  };
  // Les disciplines du catalogue, dites en mots de tous les jours
  const DOMAINES = { Protistologie: 'Êtres unicellulaires', Phycologie: 'Algues', 'Micro-faune': 'Petits animaux', Hématologie: 'Sang', Palynologie: 'Pollen', Micropaléontologie: 'Plancton à squelette', Entomologie: 'Insectes', Biominéralisation: 'Matières du vivant', 'Photonique naturelle': 'Couleurs sans pigment', Biomécanique: 'Mouvement des vivants', Océanographie: 'Océans', 'Anatomie du bois': 'Bois', 'Microbiologie laitière': 'Microbes du lait', Neurobiologie: 'Cerveau', 'Ingénierie tissulaire': 'Tissus en culture', 'Mycologie cellulaire': 'Champignons', Immunologie: 'Défenses du corps', 'Biologie épithéliale': 'Tissus de revêtement', Métabolisme: 'Énergie du corps', 'Médecine régénérative': 'Médecine du futur', 'Oncologie cellulaire': 'Cellules en division', 'Biologie vasculaire': 'Vaisseaux', Bioénergétique: 'Énergie de la cellule' };

  let inst = null, courante = null;

  const fmtLong = (um) => { try { if (window.MCOPT && MCOPT.physique && MCOPT.physique.texteLongueur) return MCOPT.physique.texteLongueur(um); } catch (e) { /* rien */ } return um >= 1000 ? (um / 1000).toPrecision(2) + ' mm' : um >= 1 ? um.toPrecision(2) + ' µm' : (um * 1000).toPrecision(2) + ' nm'; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const charger = (url) => (window.MCIMAGES ? MCIMAGES.charger(url, () => null) : Promise.resolve(null));

  // ---------- la planche ----------
  function aleaGraine(n) { let f = n >>> 0; return () => { f += 1831565813; let l = f; l = Math.imul(l ^ (l >>> 15), l | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; }
  function couvrir(g, im, cx, cy, d) {
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return;
    const k = Math.max(d / iw, d / ih), sw = d / k, sh = d / k; g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, cx - d / 2, cy - d / 2, d, d);
  }
  function modele(g, W, H, cle) {
    const R = aleaGraine(7), cx = W / 2, cy = H / 2, S = Math.min(W, H);
    g.fillStyle = '#05050c'; g.fillRect(0, 0, W, H);
    if (cle === 'hydrogene') { // le nuage de l'électron : des tirages au sort de la position possible, plus denses près du noyau
      for (let i = 0; i < 3200; i++) { const r = -Math.log(1 - R()) * 0.09 * S, a = R() * 6.2832, b = Math.acos(1 - 2 * R()), x = cx + r * Math.sin(b) * Math.cos(a), y = cy + r * Math.cos(b) * 0.9; g.fillStyle = 'rgba(' + (150 + R() * 80 | 0) + ',' + (130 + R() * 60 | 0) + ',255,' + (0.25 + R() * 0.5).toFixed(2) + ')'; g.fillRect(x, y, 1.6 * S / 390, 1.6 * S / 390); }
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.04); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, S * 0.04, 0, 6.2832); g.fill();
    } else if (cle === 'collision') { // deux faisceaux qui se rencontrent et la gerbe de particules
      for (let i = 0; i < 70; i++) { const a = R() * 6.2832, L = S * (0.15 + R() * 0.38), c = i % 3 ? '120,200,255' : '255,200,120'; g.strokeStyle = 'rgba(' + c + ',' + (0.25 + R() * 0.5).toFixed(2) + ')'; g.lineWidth = (1 + R() * 1.6) * S / 390; g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy, t = a; const n = 14; for (let k = 0; k < n; k++) { t += (R() - 0.5) * 0.16 + 0.03; x += Math.cos(t) * L / n; y += Math.sin(t) * L / n; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2 * S / 390; g.beginPath(); g.moveTo(0, cy); g.lineTo(W, cy); g.stroke();
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.12); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(120,180,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, S * 0.12, 0, 6.2832); g.fill();
    } else { // tunnel : un réseau d'atomes, la pointe au-dessus, le courant qui passe
      const n = 9, e = S * 0.085, y0 = cy + S * 0.14; for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * e + (j % 2) * e / 2, y = y0 + j * e * 0.55, gr = g.createRadialGradient(x - 2, y - 2, 1, x, y, e * 0.42); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#8a5a2a'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, e * 0.4, 0, 6.2832); g.fill(); }
      g.fillStyle = '#b8bec8'; g.beginPath(); g.moveTo(cx - S * 0.05, cy - S * 0.36); g.lineTo(cx + S * 0.05, cy - S * 0.36); g.lineTo(cx + S * 0.008, cy + S * 0.03); g.lineTo(cx - S * 0.008, cy + S * 0.03); g.closePath(); g.fill();
      const gr = g.createLinearGradient(cx, cy + S * 0.03, cx, y0 - e * 0.4); gr.addColorStop(0, 'rgba(120,200,255,.9)'); gr.addColorStop(1, 'rgba(120,200,255,0)'); g.fillStyle = gr; g.fillRect(cx - 3, cy + S * 0.03, 6, y0 - e * 0.4 - cy - S * 0.03);
    }
  }
  function planche(cle, sp) {
    return function (c, W, H) {
      const g = c.getContext('2d'), s = W / 390, app = sp.appareil, def = MC.appareils && MC.appareils[app === 'modele' ? 'audela' : app], coul = (def && def.couleurs) || ['#3a2c1b', '#17120c', '#f3e3b8'];
      if (app === 'modele') { modele(g, W, H, cle); return; }
      const fond = () => { const gr = g.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H / 2, Math.max(W, H) * 0.75); gr.addColorStop(0, coul[0]); gr.addColorStop(1, coul[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
      fond();
      const vivant = !sp.image && sp.vivant, urlFond = vivant ? (cle === 'levures' ? 'images/lames/fond-eau.webp' : 'images/lames/fond-eau.webp') : sp.image;
      const urlSprite = vivant ? 'images/vivants/vi-' + cle + '.webp' : null;
      Promise.all([charger(urlFond), urlSprite ? charger(urlSprite) : Promise.resolve(null)]).then((r) => {
        const im = r[0], spr = r[1], Rr = Math.min(W, H) * 0.46, cx = W / 2, cy = H / 2;
        fond(); g.save(); g.beginPath(); g.arc(cx, cy, Rr, 0, 6.2832); g.clip();
        if (im) couvrir(g, im, cx, cy, Rr * 2); else { g.fillStyle = '#6d7a6b'; g.fillRect(0, 0, W, H); }
        if (spr && (spr.naturalWidth || spr.width)) { const w = Rr * (sp.vivant.taille_um > 1000 ? 1.3 : 1.15), h = w * (spr.naturalHeight || spr.height) / (spr.naturalWidth || spr.width); g.drawImage(spr, cx - w / 2, cy - h / 2, w, h); }
        // ombre douce sur le bord du champ, comme dans l'oculaire
        const vg = g.createRadialGradient(cx, cy, Rr * 0.72, cx, cy, Rr); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(cx - Rr, cy - Rr, 2 * Rr, 2 * Rr);
        g.restore();
        // anneau de laiton
        const an = g.createLinearGradient(cx - Rr, cy - Rr, cx + Rr, cy + Rr); an.addColorStop(0, '#e8c876'); an.addColorStop(0.5, '#8d6a2a'); an.addColorStop(1, '#d8b25c'); g.strokeStyle = an; g.lineWidth = 5 * s; g.beginPath(); g.arc(cx, cy, Rr + 2.5 * s, 0, 6.2832); g.stroke();
        // barre d'échelle : la vraie taille du champ
        if (sp.w_um && c.parentNode && c.parentNode.className === 'atl-planche') {
          let um = sp.w_um * 0.22; try { if (MCOPT.physique.ronde) um = MCOPT.physique.ronde(um); } catch (e) { /* rien */ }
          const L = um / sp.w_um * (Rr * 2), x0 = cx - L / 2, y0 = cy + Rr * 0.8;
          g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2 * s; g.strokeRect(x0, y0, L, 4 * s); g.fillRect(x0, y0, L, 4 * s);
          g.font = '600 ' + Math.round(12 * s) + 'px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.lineJoin = 'round'; const t = fmtLong(um); g.strokeText(t, cx, y0 - 5 * s); g.fillText(t, cx, y0 - 5 * s);
        }
      });
    };
  }

  // ---------- les fiches ----------
  function fichesDe() {
    const REF = window.ESPECES_REF || { ESPECES: {}, ATLAS: [] }, T = (window.MCSCENES && MCSCENES.textes) || { PLUS: {}, FAITS: {}, COLO: {} };
    const out = [];
    const cles = Object.keys(REF.ESPECES).concat(['tunnel']);
    cles.forEach((cle) => {
      const sp = cle === 'tunnel' ? TUNNEL : REF.ESPECES[cle], at = REF.ATLAS.filter((a) => a.espece === cle)[0] || null, modele = sp.appareil === 'modele';
      const app = MC.appareils && MC.appareils[modele ? 'audela' : sp.appareil];
      const v = sp.vivant, faits = [], cl = CLAIR[cle] || {};
      let taille = null;
      if (v && v.taille_um) taille = 'environ ' + fmtLong(v.taille_um);
      if (v && v.vitesse_um_s) faits.push(['Vitesse', v.vitesse_um_s >= 1000 ? 'environ ' + (v.vitesse_um_s / 1000).toPrecision(2).replace(/\.0$/, '') + ' mm par seconde' : 'environ ' + v.vitesse_um_s + ' µm par seconde']);
      if (!modele && sp.w_um) faits.push(['Champ de l’image', fmtLong(sp.w_um)]);
      if (at && at.echelle) faits.push(['Échelle', at.echelle]);
      if (app) faits.push(['Appareil', app.nom]);
      const colo = cl.colo || (T.COLO && T.COLO[cle]); if (colo) faits.push(['Coloration', colo.replace(/\.$/, '')]);
      const plus = [cl.plus || (T.PLUS && T.PLUS[cle])].filter(Boolean).join('\n\n');
      out.push({
        id: cle, nom: sp.nom, latin: sp.latin || (at && at.sujet) || '', famille: at && (DOMAINES[at.domaine] || at.domaine) || '', groupe: GROUPES[sp.appareil] || 'Lames', scene: cle,
        preuve: modele ? 'int' : 'doc',
        preuveTexte: modele ? 'Ce sont des modèles calculés, imaginés mais justes : pas des photos. Les points de l’hydrogène sont des tirages au sort de la position possible d’un électron, jamais une trajectoire.'
          : 'Les tailles, la structure et le mode de vie décrits ici s’appuient sur des ouvrages de biologie et de microscopie. L’image est une illustration créée pour l’application, pas un cliché de laboratoire.',
        taille, faits, texte: [cl.court || sp.court, cl.notice || (at && at.notice)].filter(Boolean).join('\n\n'), plus: plus || null,
        indice: cl.indice || (T.FAITS && T.FAITS[cle] ? T.FAITS[cle][0] : null), refs: REFS_DE[cle] || ['optique'], planche: planche(cle, sp), sp
      });
    });
    out.forEach((f) => { f.vignette = f.planche; });
    return out;
  }

  // les blocs qui dépendent du poste en cours : comment ça marche, tes trouvailles, le coin des grands
  function complement(f, racine) {
    const E = MC.etat || {}, enCours = E.scene && (E.scene.espece === f.id || (E.scene.modele && E.scene.id === f.id));
    let h = '';
    if (f.indice) h += '<h4>À chercher dans la scène</h4><p>' + esc(f.indice) + '.</p>';
    if (enCours) {
      const I = MC.instance && MC.instance(), l = I && I.lecture ? I.lecture() : null;
      if (I && I.aideAppareil) h += '<h4>Comment ça marche</h4><p>' + esc(I.aideAppareil()) + '</p>';
      const tr = Object.values(E.trouvailles || {});
      if (tr.length) h += '<h4>Tes trouvailles</h4>' + tr.map((q) => '<p>' + esc(q.titre + ' — ' + q.texte) + '</p>').join('');
      if (l && l.grands && l.grands.length) h += '<h4>Le coin des grands</h4><dl class="atl-grands">' + l.grands.map((x) => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>';
    }
    const bloc = document.createElement('div'); bloc.innerHTML = h; while (bloc.firstChild) racine.appendChild(bloc.firstChild);
  }

  function creer() {
    const dialog = document.getElementById('fiche');
    const E = ATLAS.hoteDialog(dialog);
    const A = ATLAS.creer({
      ecrin: E, titre: 'Atlas de Microcosmes', recherche: 'Chercher un sujet…', fiches: fichesDe(), refs: REFS,
      groupes: ORDRE_GROUPES, complement, voirTexte: 'Voir dans la scène', voir: (f) => MC.voir(f.id)
    });
    return { A, E };
  }
  const atlas = () => (inst = inst || creer());
  MC.atlas = {
    ouvrir(groupe) { const a = atlas(); a.A.ouvrir(groupe === undefined ? '' : groupe); },
    fiche(cle) { const a = atlas(); if (a.A.fiches.some((f) => f.id === cle)) { courante = cle; a.A.fiche(cle); } else a.A.ouvrir(''); },
    ouverte() { return !!(inst && inst.E.ouverte()); },
    fermer() { if (inst) inst.E.fermerFeuille(); }
  };
  // « Voir dans la scène » : ouvre le bon appareil et charge le sujet
  MC.voir = function (cle) {
    const REF = window.ESPECES_REF, sp = cle === 'tunnel' ? TUNNEL : REF && REF.ESPECES[cle]; if (!sp) return;
    const app = sp.appareil === 'modele' ? 'audela' : sp.appareil, E = MC.etat;
    if (document.getElementById('poste').hidden || E.app !== app) { if (window.MCSON) MCSON.init(); MC.entrer(app); }
    const id = app === 'audela' ? cle : ((E.liste.filter((x) => x.espece === cle)[0] || {}).id);
    if (id) MC.chargerScene(id);
  };
})();
