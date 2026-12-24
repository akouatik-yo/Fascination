/*
 * L'Eau — les lieux (agent D). Global `EAU_LIEUX`. Script classique, aucune dépendance, aucune requête.
 *
 * Données seulement (format LIEU de CONTRAT.md § 4) : la recette du fond est une liste de primitives (CONTRAT § 1),
 * que l'outil `FOND.construire` pose ; rien n'est dessiné ici. Les fonds sont SIMPLIFIÉS et INSPIRÉS de descriptions
 * publiées : aucun n'est un relevé. Chaque fiche le dit (fiche.avertissement).
 *
 * Repère (CONTRAT § 0) : x le long du rivage (vers la droite quand on regarde la mer), y de la terre (0) vers le large,
 * altitudes positives vers le haut, 0 = niveau moyen. Houle `dir` : 0 = droit vers la terre, positif = vers x croissant.
 * Vent `dir` : d'où il vient, 0 = de la terre (vent de terre : lisse la face, arrache les embruns de la crête).
 *
 * Extensions au contrat (journal en tête de CONTRAT.md) : `lat`/`lng` dans `ciel` (arrondis à 0,1°, lieux publics, pour
 * la brique `ciel`) ; `maree.periode` (s, marée accélérée) ; `niveau` (niveau initial, mascaret) ; `evenements` ;
 * `profil1D` (bassin : la coupe, sans primitives) ; `fiche.avertissement`, `fiche.preuve`, `fiche.faits` ;
 * `legende` (voyage) ; `reperes` ; `fond[i].mat` selon CONTRAT.
 *
 * API : EAU_LIEUX.liste(espace?) · .lieu(id) · .bassins · .fond1D(lieu) · .faits(lieu) · .verifier() · .MAT
 * Il ne reste que les sept bassins du canal : les lieux de plage ont été retirés du module.
 */
(function (root) {
  'use strict';

  const MAT = { sable: 0, roche: 1, corail: 2, galets: 3, vase: 4, herbier: 5, beton: 6, sableMobile: 7 };
  const D2R = Math.PI / 180;

  // ───────────────────────── outils d'écriture des recettes ─────────────────────────
  // Les profils sont écrits « depuis le large » (x = distance au bord du large), comme dans les descriptions ;
  // le contrat compte y depuis la terre : y = L − x.
  const depuisLarge = (L, pts) => pts.map(([x, z]) => [Math.round((L - x) * 100) / 100, z]).sort((a, b) => a[0] - b[0]);
  const Y = (L, x) => L - x;

  // caméra en fractions de la grille : [fx, fy, hauteur m] → mètres. `focale` : équivalent 24×36 mm.
  function cameras(g, liste) {
    const Lx = g.nx * g.dx, Ly = g.ny * g.dx;
    return liste.map(c => ({
      id: c.id, nom: c.nom, focale: c.focale || 28,
      pos: [Math.round(c.de[0] * Lx), Math.round(c.de[1] * Ly), c.de[2]],
      cible: [Math.round(c.vers[0] * Lx), Math.round(c.vers[1] * Ly), c.vers[2]]
    }));
  }

  // ───────────────────────── les bassins (le long canal de profil) ─────────────────────────
  // ny = 1, i le long du canal, batteur à gauche (x = 0). Pas de primitives : la coupe est donnée directement
  // (`profil1D`, points [x, z], x = distance au batteur) ; `EAU_LIEUX.fond1D` en fait un FOND.
  function bassin(id, nom, nomCourt, profil, extra) {
    const dx = 0.05, nx = 2000;
    return Object.assign({
      id, nom, nomCourt, pays: 'laboratoire', espace: 'bassin',
      grille: { nx, ny: 1, dx, origine: { x: 0, y: 0 } },
      fond: [{ type: 'profil', lisse: false, points: profil, mat: MAT.beton }], profil1D: { points: profil, mat: MAT.beton, mur: false },
      houle: null,
      maree: { marnage: 0, phase: 0 }, vent: { vitesse: 0, dir: 0 },
      clarte: 1, eau: { teinte: '#1a8fb0', turbidite: 0 },
      heure: { conseillee: '14:00', doree: false }, ciel: { nuages: 0 },
      decor: 'eau-decor-hall-canal',
      cameras: [],
      vie: [], reperes: ['regle'], legende: nom
    }, extra);
  }
  const FICHE_B = (texte, curieux, sources) => ({ texte, pourLesCurieux: curieux, sources, danger: 'Aucun : c\'est un canal de laboratoire, à l\'échelle d\'un petit port.', avertissement: 'Canal numérique de 100 m, profondeur de 2,5 m ; les courbes sont celles du modèle, comparées à des lois publiées.', preuve: 'doc' });
  const SRC_LAB = ['Synolakis, C. E. (1987), The runup of solitary waves, Journal of Fluid Mechanics 185', 'Dean et Dalrymple (1991), Water Wave Mechanics for Engineers and Scientists'];

  function bassins() {
    return [
      bassin('bassin-plat', 'Le bassin, fond plat', 'Fond plat',
        [[0, -2.5], [88, -2.5], [100, -1.2]],
        { batteurDefaut: { type: 'solitaire', H: 0.5 }, profondeur: 2.5, legende: 'L\'onde solitaire de Russell avance sans se déformer.',
          fiche: FICHE_B('En 1834, John Scott Russell suit à cheval une onde qui avance sans se déformer dans un canal. Lance l\'onde solitaire : sa forme reste la même sur toute la longueur.', 'Une onde solitaire est un équilibre entre le raidissement (la crête va plus vite que le pied) et la dispersion (les vagues courtes vont moins vite que les longues). Sa forme est η = H sech²(√(3H/4h³)·(x − ct)) avec c = √(g(h + H)).', ['Russell, J. S. (1844), Report on Waves, British Association', 'Boussinesq, J. (1872), Théorie des ondes et des remous qui se propagent le long d\'un canal rectangulaire horizontal, J. Math. Pures Appl.']) }),
      bassin('bassin-plongeante', 'Le bassin, la vague plongeante (1 pour 15)', 'Plongeante',
        [[0, -2.5], [45, -2.5], [82.5, 0], [100, 1.17]],
        { batteurDefaut: { type: 'solitaire', H: 1.1 }, profondeur: 2.5, legende: 'La lèvre se jette en avant et enferme une poche d\'air.',
          fiche: FICHE_B('Une onde haute (1,1 m sur 2,5 m d\'eau) arrive sur une pente de 1 pour 15. Le pied ralentit, la crête continue : la face se redresse, la lèvre se jette, enferme une poche d\'air, retombe en gerbe et laisse des bulles. La caméra passe au ralenti, comme celles des laboratoires.', 'Pour une onde solitaire, le type de déferlement dépend du paramètre S₀ = 1,521·s/√(H/h) (s : pente) : plongeant entre 0,025 et 0,3, déversant en dessous, gonflant au-dessus. Ici S₀ ≈ 0,15. La lèvre est calculée par une fenêtre de particules (méthode FLIP) cousue au canal.', ['Grilli, S. T., Svendsen, I. A. et Subramanya, R. (1997), Breaking criterion and characteristics for solitary waves on slopes, Journal of Waterway, Port, Coastal, and Ocean Engineering 123', 'Zhu, Y. et Bridson, R. (2005), Animating sand as a fluid, ACM SIGGRAPH'].concat(SRC_LAB)) }),
      bassin('bassin-pente-20', 'Le bassin, plage douce (1 pour 20)', 'Plage 1:20',
        [[0, -2.5], [40, -2.5], [90, 0], [100, 0.5]],
        { batteurDefaut: { type: 'solitaire', H: 0.06 }, profondeur: 2.5, legende: 'La vague gonfle sur la pente, puis monte sur la plage.',
          fiche: FICHE_B('Une pente douce : la vague gonfle en approchant, puis monte sur la plage. Regarde la hauteur monter quand l\'eau devient moins profonde.', 'Quand la profondeur h diminue lentement, la hauteur de l\'onde croît comme h^(−1/4) (loi de Green). Pour une onde solitaire qui ne déferle pas, la montée maximale R sur une pente de cotangente cot β vérifie R/d = 2,831·√(cot β)·(H/d)^1,25 (Synolakis, 1987).', SRC_LAB) }),
      bassin('bassin-pente-50', 'Le bassin, plage très douce (1 pour 50)', 'Plage 1:50',
        [[0, -2.0], [20, -2.0], [100, -0.4]],
        { batteurDefaut: { type: 'houle', H: 0.4, T: 6 }, profondeur: 2.0, legende: 'Sur une pente très douce, la vague déferle en s\'éboulant (déversant).',
          fiche: FICHE_B('Une pente très douce : la vague s\'éboule petit à petit en écume, sans enroulement.', 'Le nombre d\'Iribarren ξ = tan β / √(H/L₀) est petit (inférieur à 0,5) : déferlement déversant. Pour 0,5 < ξ < 3,3, il est plongeant ; au-delà, gonflant (Battjes, 1974).', ['Battjes, J. A. (1974), Surf similarity'].concat(SRC_LAB)) }),
      bassin('bassin-pente-5', 'Le bassin, plage raide (1 pour 5)', 'Plage 1:5',
        [[0, -2.5], [60, -2.5], [72.5, 0], [80, 1.5], [100, 5.5]],
        { batteurDefaut: { type: 'houle', H: 0.5, T: 5 }, profondeur: 2.5, legende: 'Sur une pente raide, la vague se soulève et se brise contre la plage.',
          fiche: FICHE_B('Une pente raide : la vague ne déferle presque pas, elle se soulève et se brise contre la plage en gerbe.', 'ξ est grand (supérieur à 3,3) : déferlement gonflant ou frontal. Une grande partie de l\'énergie est réfléchie vers le large.', ['Battjes, J. A. (1974), Surf similarity'].concat(SRC_LAB)) }),
      bassin('bassin-marche', 'Le bassin, récif en marche', 'Récif en marche',
        [[0, -3.5], [50, -3.5], [52, -0.8], [85, -0.8], [87, 2.5], [100, 4]],
        { batteurDefaut: { type: 'houle', H: 0.6, T: 7 }, profondeur: 3.5, legende: 'Une marche brutale : la vague plonge. C\'est Teahupoʻo en coupe.',
          fiche: FICHE_B('Une marche brutale : le fond passe de 3,5 m à moins d\'un mètre sur deux mètres. La vague plonge, avec une lèvre épaisse. C\'est Teahupoʻo vu de côté.', 'Une marche laisse très peu de distance pour que la vague s\'adapte : elle devient trop haute pour la profondeur d\'un coup. Dans l\'onglet Lieux, le même profil est coupé dans le fond de Teahupoʻo.', ['Scarfe et al. (2003), The science of surfing waves and surfing breaks, a review'].concat(SRC_LAB)) }),
      bassin('bassin-barre', 'Le bassin, barre de sable', 'Barre',
        [[0, -3], [45, -3], [60, -1.2], [70, -1.2], [80, -3], [92, -1], [100, 1.5]],
        { batteurDefaut: { type: 'houle', H: 0.5, T: 6 }, profondeur: 3, legende: 'La barre fait casser la vague, puis elle se reforme dans le creux.',
          fiche: FICHE_B('Une barre de sable au large : la vague casse dessus, puis se reforme dans le creux derrière, avant de casser encore plus près du bord.', 'C\'est la forme du fond des plages des Landes. Entre la barre et le rivage, la vague peut se reformer parce que l\'eau y est de nouveau assez profonde.', SRC_LAB) }),
      bassin('bassin-digue', 'Le bassin, mur vertical', 'Mur',
        [[0, -2.5], [85, -2.5], [85.1, 4], [100, 4]],
        { batteurDefaut: { type: 'houle', H: 0.3, T: 5 }, profondeur: 2.5, mur: true, legende: 'Le mur renvoie la vague : on voit un clapotis.',
          fiche: FICHE_B('Un mur vertical renvoie la vague vers le large : le mouvement de l\'eau y est un va-et-vient sur place, un clapotis.', 'La houle réfléchie se superpose à la houle incidente et forme une onde stationnaire, avec des ventres (le plus de mouvement) et des nœuds tous les quarts de longueur d\'onde.', SRC_LAB) })
    ];
  }

  // ───────────────────────── registre ─────────────────────────
  const LIEUX = bassins();
  const PAR_ID = {};
  LIEUX.forEach(l => { PAR_ID[l.id] = l; });

  // Les caméras du bassin dépendent de la grille : repères le long du canal (x en m), l'œil à 1 m devant la vitre.
  LIEUX.filter(l => l.espace === 'bassin').forEach(l => {
    const Lx = l.grille.nx * l.grille.dx;
    l.cameras = [
      { id: 'suivi', nom: 'Suit l\'onde', pos: [0, -9, 0.5], cible: [0, 0, 0.5], focale: 35 },
      { id: 'ensemble', nom: 'Tout le canal', pos: [Lx / 2, -60, 0.8], cible: [Lx / 2, 0, 0.5], focale: 28 },
      { id: 'plage', nom: 'Sur la plage', pos: [Lx * 0.85, -8, 0.5], cible: [Lx * 0.85, 0, 0.5], focale: 40 }
    ];
  });

  // Zone à cadrer en vue du ciel (y, m depuis la terre) : là où ça casse, avec un peu de marge ; calée par banc-lieux.mjs.
  // Facultative : la vue du ciel peut s'en servir pour garder le déferlement à l'écran (sinon elle suit les crêtes cassées).
  function liste(espace) { return LIEUX.filter(l => !espace || l.espace === espace); }
  function lieu(id) { return PAR_ID[id] || null; }

  // La recette → un FOND. Prend `FOND` (houle-fond.js) ; sans lui, rend null (les essais sous Node le fournissent).
  function fond(l, F) {
    F = F || root.FOND;
    if (typeof l === 'string') l = PAR_ID[l];
    if (!l) return null;
    if (l.espace === 'bassin') return fond1D(l);
    if (!F || !F.creer || !F.construire) return null;
    const g = l.grille;
    const f = F.construire(F.creer({ nx: g.nx, ny: g.ny, dx: g.dx, origine: g.origine, z0: -10 }), l.fond);
    if (typeof l.niveau === 'number') f.niveau = l.niveau;
    f.nom = l.nom;
    return f;
  }

  // Le bassin : FOND à ny = 1 pris sur la coupe `profil1D` (interpolation linéaire), mur figé si demandé.
  function fond1D(l) {
    if (typeof l === 'string') l = PAR_ID[l];
    const g = l.grille, pts = l.profil1D.points;
    const z = new Float32Array(g.nx), mat = new Uint8Array(g.nx), fige = new Uint8Array(g.nx);
    let k = 0;
    for (let i = 0; i < g.nx; i++) {
      const x = (i + 0.5) * g.dx;
      while (k < pts.length - 2 && x > pts[k + 1][0]) k++;
      const a = pts[k], b = pts[k + 1], t = Math.min(1, Math.max(0, (x - a[0]) / Math.max(1e-9, b[0] - a[0])));
      z[i] = a[1] + (b[1] - a[1]) * t;
      mat[i] = l.profil1D.mat;
      if (l.profil1D.mur && z[i] > 0.5) fige[i] = 1;
    }
    return { nx: g.nx, ny: 1, dx: g.dx, origine: { x: 0, y: 0 }, z, mat, niveau: 0, fige, nom: l.nom };
  }

  function nombre(x, d) { return String(Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).replace('.', ','); }

  // Les faits chiffrés d'une fiche, tirés des données (aucune valeur écrite deux fois).
  function faits(l) {
    if (typeof l === 'string') l = PAR_ID[l];
    const g = l.grille, out = [];
    out.push(['Domaine', nombre(g.nx * g.dx, 0) + ' m × ' + nombre(g.ny * g.dx, 0) + ' m']);
    if (l.houle) out.push(['Houle', 'creux ' + nombre(l.houle.Hs, 1) + ' m, période ' + nombre(l.houle.Tp, 0) + ' s']);
    if (l.houle) out.push(['Longueur d\'onde au large', nombre(9.81 * l.houle.Tp * l.houle.Tp / (2 * Math.PI), 0) + ' m']);
    if (l.maree && l.maree.marnage) out.push(['Marée', nombre(l.maree.marnage, 1) + ' m (de creux à creux)']);
    if (l.clarte != null) out.push(['Clarté de l\'eau', l.clarte >= 0.9 ? 'cristalline' : l.clarte >= 0.5 ? 'claire' : l.clarte >= 0.3 ? 'verte' : 'trouble']);
    if (l.heure) out.push(['Lumière conseillée', l.heure.conseillee.replace(':', ' h ')]);
    return out;
  }

  // Contrôle des données (essais sous Node et page de démonstration) : rend la liste des défauts, vide si tout va bien.
  function verifier() {
    const defauts = [];
    const TYPES = ['plan', 'profil', 'marche', 'gauss', 'crete', 'barre', 'canyon', 'chenal', 'digue', 'recif', 'bruit'];
    LIEUX.forEach(l => {
      const p = l.id + ' : ';
      ['id', 'nom', 'nomCourt', 'pays', 'espace', 'grille', 'fond', 'maree', 'vent', 'cameras', 'fiche', 'heure', 'decor', 'clarte', 'eau'].forEach(k => { if (l[k] == null) defauts.push(p + 'manque ' + k); });
      const g = l.grille; if (!g) return;
      if (g.nx * g.ny > 60000 && l.espace !== 'bassin') defauts.push(p + 'plus de 60 000 cases (' + g.nx * g.ny + ')');
      if (l.espace === 'bassin' && g.nx > 8000) defauts.push(p + 'bassin de plus de 8 000 cases');
      l.fond.forEach((q, i) => {
        if (TYPES.indexOf(q.type) < 0) defauts.push(p + 'primitive ' + i + ' inconnue : ' + q.type);
        const W = g.nx * g.dx, H = g.ny * g.dx;
        const pts = q.points || (q.x1 != null ? [[q.x1, q.y1], [q.x2, q.y2]] : null) || (q.x != null ? [[q.x, q.y]] : null);
        if (pts && q.type !== 'profil') pts.forEach(pt => { if (pt[0] < -50 || pt[0] > W + 50 || pt[1] < -50 || pt[1] > H + 50) defauts.push(p + 'primitive ' + i + ' hors de la grille : ' + pt); });
        if (q.type === 'profil') {
          for (let k = 1; k < q.points.length; k++) if (!(q.points[k][0] > q.points[k - 1][0])) defauts.push(p + 'profil non croissant en y à ' + k);
          if (q.points[0][0] !== 0 || q.points[q.points.length - 1][0] < H - 1e-6) defauts.push(p + 'le profil ne couvre pas [0, ' + H + ']');
        }
      });
      if (l.espace !== 'bassin') {
        const f = l.fiche;
        if (!f.texte || !f.danger || !f.sources || !f.sources.length || !f.avertissement) defauts.push(p + 'fiche incomplète');
        if (f.danger && f.danger.split('\n').length > 1) defauts.push(p + 'danger sur plusieurs lignes');
        if (!l.houle) defauts.push(p + 'houle absente');
        if (l.echelle && !l.reperes) defauts.push(p + 'échelle sans repères');
      }
      l.cameras.forEach(c => { if (c.pos.length !== 3 || c.cible.length !== 3 || !(c.focale > 0)) defauts.push(p + 'caméra ' + c.id + ' mal formée'); });
    });
    return defauts;
  }

  const API = {
    MAT, liste, lieu, fond, fond1D, faits, verifier,
    bassins: LIEUX.filter(l => l.espace === 'bassin').map(l => l.id),
    lieux: LIEUX
  };
  root.EAU_LIEUX = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
