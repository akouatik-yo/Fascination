/* Fourmilière (Voyages) — outils communs et CONTRAT DU MOTEUR.
   Scripts classiques (pas de modules ES), concaténés en UN script par construire.mjs : chaque fichier est une IIFE
   qui accroche ce qu'il exporte à l'espace de noms global window.FOU (aucun const/let/class global en double).

   ════════════════════════════════════════════ CONTRAT (v1, 19/12) ════════════════════════════════════════════
   Toute modification ultérieure est signalée dans le carnet de l'agent moteur (CONTRAT-CHANGES.md, hors dépôt).

   0. ORDRE DE CHARGEMENT (index.html, tenu par la coquille)
      fo-images.js (généré : const IMAGES_FO) · fo-outils.js · fo-especes.js · fo-gl.js · fo-sprites.js ·
      fo-colonie.js · fo-nid.js · fo-terrain.js · fo-coupe.js · fo-rendu.js · fo-scenes.js · fo-experiences.js ·
      fo-fiches.js · fo-son.js · fo-interface.js
      Chaque fichier : (function (FOU) { 'use strict'; … })(window.FOU = window.FOU || {});

   1. UNITÉS
      Monde du terrain : millimètres, x vers la droite, y vers le bas (vue de dessus). Temps simulé : secondes.
      Coupe : millimètres, x le long de la coupe, y = profondeur (0 = surface, positif vers le bas).
      Une ouvrière de Lasius niger mesure 4 mm ; un terrain ×1 mesure 900 × 640 mm, ×6 environ 2,2 × 1,6 m de côté
      (la surface est multipliée par « taille »).

   2. CRÉER ET PILOTER
      const inst = FOU.creer({ canvas, overlay }, { scene, qualite, graine, ambiance, vue, pointeurs });
        canvas   : <canvas> plein écran (WebGL 2 ; repli Canvas 2D simplifié si WebGL 2 manque).
        overlay  : facultatif, <canvas> 2D posé dessus, même taille (anneau de suivi, étiquettes) ; sinon tout est
                   dessiné dans le canevas principal.
        scene    : id de FOU.SCENES (défaut 'jardin') ; qualite : 'auto' | 0 | 1 | 2 (défaut 'auto') ;
        graine   : entier (défaut aléatoire) ; ambiance : 'jour' | 'nuit' | 'neon' (défaut 'jour') ;
        vue      : 'terrain' | 'dessus' | 'coupe' | 'duo' (défaut : celle de la scène) ;
        pointeurs: true (défaut) = le moteur écoute lui-même pointerdown/move/up/cancel et wheel sur le canevas
                   (glisser = déplacer, pincer/roulette = zoomer, toucher = outil courant). false = la coquille
                   transmet par inst.pointeur().
      inst.demarrer() / inst.arreter()   boucle interne requestAnimationFrame (pas + dessin ; pause si onglet caché).
      inst.pas(dt) / inst.dessiner()     pour une boucle externe : dt en secondes réelles (le moteur applique la
                                         vitesse, un pas fixe de 1/30 s et un plafond de rattrapage).
      inst.redimensionner()              à appeler si la taille CSS du canevas change (le moteur écoute aussi resize).
      inst.scene(id)                     charge une autre scène (fondu au noir court) ; inst.scene() → id courant.
      inst.vue(v)                        'terrain' (tout le terrain) | 'dessus' (gros plan sur l'entrée du nid) |
                                         'coupe' (le nid en coupe, fourmis de profil) | 'duo' (dessus + coupe ; en
                                         portrait l'un sur l'autre, en paysage côte à côte ; séparation déplaçable).
                                         inst.vue() → vue courante.
      inst.camera.aller(x, y, zoom, duree_s)  zoom = pixels CSS par mm (≈ 0,35 à 60). Dans la vue coupe, x/y sont
                                         en coordonnées de coupe.
      inst.camera.suivre(id | null)      suit une fourmi (de la surface au nid et retour, sans doublon dans le duo).
      inst.camera.etat() → { x, y, zoom, vue, suivi }
      inst.pointeur(type, x, y, id, delta)  type : 'bas' | 'bouge' | 'haut' | 'annule' | 'roue' ; x, y en pixels
                                         CSS relatifs au canevas ; id = pointerId ; delta = deltaY pour 'roue'.
      inst.outil(id)                     outil du toucher (voir 5) ; inst.outil() → id courant.
      inst.regler(cle, val)              voir 6 ; inst.reglage(cle) → valeur.
      inst.action(nom, params)           raccourci de inst.monde.declencher (voir 7).
      inst.etat()                        instantané (voir 8).
      inst.exporter() → objet JSON       état persistant (scène, réglages, colonies résumées, usure du sol).
      inst.importer(obj)                 restaure (tolère un objet d'une autre version : ignore l'inconnu).
      inst.ecranVersMonde(x, y) → { x, y, vue: 'dessus' | 'coupe' } ; inst.mondeVersEcran(x, y, vue) → { x, y }
      inst.photo() → dataURL PNG de l'image courante, sans interface.
      inst.detruire()
      inst.sur(evt, f) → fonction de désabonnement. Évènements :
        'pret'       { } quand l'atlas des fourmis est cuit et la première image dessinée.
        'choix'      { id, espece, nom, role, etat, lieu } quand on touche une fourmi (null si on désélectionne).
        'evenement'  { type, texte, x, y, espece, importance } (texte court, tutoiement, sans jargon ;
                     importance 0 discret, 1 normal, 2 marquant). Types : 'aube', 'crepuscule', 'nuit', 'averse',
                     'fin-averse', 'vol-nuptial', 'raid', 'bivouac', 'proie', 'proie-rentree', 'piste',
                     'rencontre', 'duel', 'alarme', 'pucerons', 'repousse', 'chambre', 'eboulement', 'naissance',
                     'ponte', 'traceur', 'entree-bouchee', 'detour', 'feuille-coupee', 'pont', 'sauvetage'.
        'stats'      inst.etat() environ une fois par seconde.
        'vue'        { vue } quand la vue change (geste ou programme).
        'fin'        { experience, resultat } quand une expérience moteur aboutit (ex. le pont : piste choisie).

   3. SCÈNES : FOU.SCENES[id] (rempli par fo-scenes.js de la coquille ; fo-terrain.js fournit FOU.SCENES_MOTEUR
      avec les mêmes ids, que le moteur utilise pour tout champ absent de FOU.SCENES[id]).
      { nom, latin, fond, fiche, vue, ambiance, outils[], experiences[], reglages[],
        terrain: {
          type: 'europe' | 'tropical' | 'rencontres' | 'pont' | 'frontiere',
          sol: 'jardin' | 'prairie' | 'gravier' | 'tropical'   (clé de IMAGES_FO.sols ; mélange de taches),
          sol2: clé facultative d'un second sol en taches,  l, h : taille ×1 en mm,
          nids: [ { espece, x, y, ouvrieres, couvain, coupe: true (le nid montré en coupe), bivouac: false } ],
                  (x, y en fraction 0..1 du terrain),
          ressources: { graines, miettes, sucre, pucerons, feuilles, proies }   densités 0..1,
          decor: { cailloux, brindilles, feuilles, vegetation, mousse, herbes }   densités 0..1,
          visiteurs: [ 'collembole', 'cloporte', … ],   evenements: [ 'averse', 'proie', 'vol-nuptial', … ],
          periode: [60, 180]   (secondes réelles entre deux évènements tirés au sort)
        },
        coupe: { sol: 'jardin' | 'prairie' | 'tropical', profondeur: mm, largeur: mm } }
      Ids fournis par le moteur : 'jardin' (Lasius niger, rosier), 'prairie' (Lasius flavus et voisines),
      'canopee' (Atta cephalotes), 'bivouac' (Eciton burchellii), 'pont' (double pont de Goss),
      'frontiere' (deux colonies de Lasius niger), 'europe' (grand terrain européen), 'tropiques' (grand terrain
      tropical), 'rencontres' (grand terrain imaginaire : toutes les espèces).

   4. ESPÈCES : FOU.ESPECES[id] (fo-especes.js, moteur)
      { nom, latin, L_mm, vitesse (mm/s), couleurs: { tete, thorax, gastre, pattes, lustre (0..1) },
        regime: [], roles: { role: fraction }, pheromones: [], sprites: { forme, tete, gastre, petiole, epines,
        poils }, castes: { ouvriere: echelle, … }, continent: 'europe' | 'tropiques' | 'monde' }
      Ids : 'lasius-niger', 'lasius-flavus', 'myrmica-rubra', 'formica-rufa', 'atta-cephalotes',
      'eciton-burchellii', 'linepithema-humile'.
      FOU.RENCONTRES[a][b] : 'ignore' | 'evite' | 'fuit' | 'alarme' | 'duel' | 'chasse' | 'vole'.
      FOU.VISITEURS[id] : { nom, latin, L_mm, vitesse, planche, objet, proie: bool } ; ids 'puceron', 'collembole',
      'cloporte', 'carabe', 'coccinelle', 'perce-oreille', 'escargot', 'araignee-loup', 'ver-de-terre',
      'chenille', 'termite', 'limace'.

   5. OUTILS (inst.outil) : 'regarder' (toucher = suivre une fourmi, glisser = se déplacer), 'sucre', 'miel',
      'graines', 'proie', 'feuille', 'brindille', 'caillou', 'bouchon' (boucher / déboucher l'entrée la plus
      proche), 'gomme' (efface les phéromones), 'doigt' (le doigt posé fait peur : alarme), 'pluie' (averse locale),
      'traceur' (goutte de sucre marquée : on suit le sucre de jabot en jabot).

   6. RÉGLAGES (inst.regler) : 'vitesse' (0.25 | 0.5 | 1 | 3 | 10), 'pause' (bool), 'ambiance' ('jour' | 'nuit' |
      'neon'), 'chimie' (bool : calque des phéromones), 'cycle' (bool : journée-nuit-pluie en boucle, défaut vrai),
      'heure' (0..24, quand cycle est faux), 'duree-jour' (minutes réelles par journée, défaut 12),
      'evenements' (bool : évènements tirés au sort), 'taille' (1..6 : surface du terrain ; recrée le terrain),
      'population' (0.25..2 : consigne de population), 'qualite' ('auto' | 0 | 1 | 2), 'partage' (0..1 : séparation
      du duo), 'masquer' (bool : fourmis masquées), 'etiquettes' (bool : anneau et étiquette de suivi).

   7. MONDE (inst.monde, pour fo-experiences.js)
      l, h (mm) ; nids : [ { id, espece, x, y, entrees: [ { x, y, ouverte } ], pop } ]
      poser(type, x, y, opts) → id   types de 5 ('sucre', 'miel', 'graines', 'miettes', 'proie', 'feuille',
                                      'brindille', 'caillou', 'pucerons', 'eau') ; opts.traceur = true pour le sucre
                                      marqué ; opts.angle, opts.taille.
      retirer(id) ; deplacer(id, x, y) ; objets() → [ { id, type, x, y, reste } ]
      boucher(nidId, i, bool) ; effacer(x, y, r) ; pheromone(canal, x, y) → 0..1 (canaux 'piste', 'nid', 'alarme')
      declencher(type, opts) : 'averse', 'fin-averse', 'vol-nuptial', 'raid', 'proie', 'nuit', 'jour', 'eboulement',
                               'sauvetage', 'pont-raccourci', 'pont-reinitialiser'
      compter({ espece, role, lieu }) → n ; fourmi(id) → { id, espece, role, etat, lieu, jabot, traceur, x, y }
      traceur() → { marquees, partages, generations, recit: [ { t, de, a, quantite } ] (anneau de 60) }
      pont → null | { a, b, total, choix: 'a' | 'b' | null, court: 'a' | 'b' }

   8. inst.etat() → { scene, vue, ambiance, t, heure, jour, meteo: 'sec' | 'pluie', ips, qualite,
        especes: { id: { ouvrieres, dehors, couvain: { oeufs, larves, nymphes }, reines, reserve } },
        ressources: { sucre, graines, proies, feuilles }, pistes, suivi: null | { id, espece, nom, role, etat,
        lieu, jabot, traceur, age, charge }, pont, traceur }

   9. IMAGES : IMAGES_FO (fo-images.js, généré par la coquille ; le moteur le lit par typeof et s'en passe s'il
      manque ou si une entrée vaut 'data:,' : des bouchons dessinés tiennent la place).
      { planches: { graines, litiere, mineral, vegetation, couvain, petits, grands, nourritures, coupe, jardin :
          { src: planche entière détourée (WebP avec alpha, fond transparent), grille: [c, r],
            objets: [ { nom, r: [x, y, l, h] } ] } },  r = boîte serrée de l'objet en pixels de src, facultative
            (défaut : la case de la grille) ; à défaut de src commun, objets[i].src (une image par objet).
          Les indices suivent l'ordre des consignes (0 = premier objet).
        sols: { jardin, prairie, gravier, tropical } (raccordables, 1024²),
        coupes: { jardin, prairie, tropical } (portrait), decors: { rosier, prairie, canopee, bivouac, pont },
        gravure }
   ══════════════════════════════════════════════════════════════════════════════════════════════════════════

   Contenu de ce fichier : maths, hasard à graine (mulberry32, domaine public), bruit de valeur et fBm, filtre
   One Euro (Casiez, Roussel, Vogel 2012 ; réécrit), anneau borné, grille de phéromones à tuiles actives,
   émetteur d'évènements, lecture des images.
   Licences : mulberry32 (bryc, domaine public) ; One Euro Filter (BSD-3-Clause, Inria) réécrit. */
(function fabrique(FOU) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
  const angleDiff = (a, b) => { let d = (b - a + Math.PI) % TAU; if (d < 0) d += TAU; return d - Math.PI; };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // hachage entier → [0,1)
  function hash2(x, y, s) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function bruit2(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm2(x, y, s, oct) {
    let v = 0, amp = 0.5, f = 1, n = 0;
    for (let i = 0; i < (oct || 4); i++) { v += amp * bruit2(x * f, y * f, s + i * 17); n += amp; amp *= 0.5; f *= 2.03; }
    return v / n;
  }

  // ---------- One Euro Filter (lissage de caméra) ----------
  function OneEuro(minCutoff, beta, dCutoff) {
    this.minCutoff = minCutoff || 1.4; this.beta = beta || 0.02; this.dCutoff = dCutoff || 1;
    this.x = null; this.dx = 0;
  }
  OneEuro.prototype.alpha = function (cut, dt) { const r = TAU * cut * dt; return r / (r + 1); };
  OneEuro.prototype.filtre = function (v, dt) {
    if (this.x === null || !(dt > 0)) { this.x = v; this.dx = 0; return v; }
    const d = (v - this.x) / dt;
    this.dx = lerp(this.dx, d, this.alpha(this.dCutoff, dt));
    const cut = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x = lerp(this.x, v, this.alpha(cut, dt));
    return this.x;
  };
  OneEuro.prototype.raz = function () { this.x = null; this.dx = 0; };

  // ---------- Anneau borné (journaux, récits) ----------
  function Anneau(n) { this.n = n; this.t = new Array(n); this.i = 0; this.len = 0; }
  Anneau.prototype.pousser = function (v) { this.t[this.i] = v; this.i = (this.i + 1) % this.n; if (this.len < this.n) this.len++; };
  Anneau.prototype.liste = function () {
    const out = []; for (let k = 0; k < this.len; k++) out.push(this.t[(this.i - this.len + k + this.n) % this.n]); return out;
  };
  Anneau.prototype.vider = function () { this.i = 0; this.len = 0; };

  // ---------- Grille de phéromones à tuiles actives ----------
  // Une grille de W×H cellules (Float32, un tableau par canal), découpée en tuiles de 32×32. Seules les tuiles
  // « actives » (un dépôt récent ou une valeur au-dessus du seuil) sont évaporées, diffusées et marquées sales pour
  // l'envoi au GPU. Coût proportionnel à l'activité, pas à la surface.
  const TUILE = 32;
  function Grille(W, H, canaux, cell) {
    this.W = W; this.H = H; this.cell = cell; this.nc = canaux;
    this.TX = Math.ceil(W / TUILE); this.TY = Math.ceil(H / TUILE);
    this.c = []; for (let k = 0; k < canaux; k++) this.c.push(new Float32Array(W * H));
    this.tmp = new Float32Array(TUILE * TUILE);
    this.actif = new Uint8Array(this.TX * this.TY);   // tuile à examiner
    this.actifC = new Uint8Array(this.TX * this.TY * canaux);   // compte à rebours par tuile et par canal
    this.sale = new Uint8Array(this.TX * this.TY);
    this.listeActives = new Int32Array(this.TX * this.TY); this.nActives = 0;
    this.evap = new Float32Array(canaux).fill(0.02); this.diff = new Float32Array(canaux).fill(0.05);
  }
  Grille.prototype.indice = function (x, y) {
    const i = (x / this.cell) | 0, j = (y / this.cell) | 0;
    if (i < 0 || j < 0 || i >= this.W || j >= this.H) return -1; return j * this.W + i;
  };
  Grille.prototype.lire = function (k, x, y) { const n = this.indice(x, y); return n < 0 ? 0 : this.c[k][n]; };
  Grille.prototype.deposer = function (k, x, y, q, max) {
    const i = (x / this.cell) | 0, j = (y / this.cell) | 0;
    if (i < 0 || j < 0 || i >= this.W || j >= this.H) return;
    const n = j * this.W + i, a = this.c[k];
    a[n] = Math.min(max || 1, a[n] + q);
    const t = ((j / TUILE) | 0) * this.TX + ((i / TUILE) | 0);
    this.actifC[t * this.nc + k] = 255; this.actif[t] = 1; this.sale[t] = 1;
  };
  Grille.prototype.effacer = function (x, y, r) {
    const i0 = Math.max(0, ((x - r) / this.cell) | 0), i1 = Math.min(this.W - 1, ((x + r) / this.cell) | 0);
    const j0 = Math.max(0, ((y - r) / this.cell) | 0), j1 = Math.min(this.H - 1, ((y + r) / this.cell) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * this.cell - x, dy = (j + 0.5) * this.cell - y;
      if (dx * dx + dy * dy > r * r) continue;
      for (let k = 0; k < this.nc; k++) this.c[k][j * this.W + i] = 0;
      this.sale[((j / TUILE) | 0) * this.TX + ((i / TUILE) | 0)] = 1;
    }
  };
  Grille.prototype.vider = function () { for (const a of this.c) a.fill(0); this.actif.fill(0); this.actifC.fill(0); this.sale.fill(1); };
  // un pas d'évaporation et de diffusion sur les couples (tuile, canal) actifs ; dt en secondes
  Grille.prototype.pas = function (dt) {
    const W = this.W, H = this.H, tmp = this.tmp, nc = this.nc, AC = this.actifC;
    this.nActives = 0;
    for (let t = 0; t < this.actif.length; t++) {
      if (!this.actif[t]) continue;
      const tx = t % this.TX, ty = (t / this.TX) | 0;
      const i0 = tx * TUILE, j0 = ty * TUILE, i1 = Math.min(W, i0 + TUILE), j1 = Math.min(H, j0 + TUILE);
      let vivant = 0;
      for (let k = 0; k < nc; k++) {
        const q = t * nc + k; if (!AC[q]) continue;
        vivant = 1;
        const a = this.c[k], ev = Math.exp(-this.evap[k] * dt), df = Math.min(0.2, this.diff[k] * dt);
        for (let j = j0; j < j1; j++) {
          const row = j * W, tr = (j - j0) * TUILE - i0;
          for (let i = i0; i < i1; i++) {
            const n = row + i, v = a[n];
            const l = i > 0 ? a[n - 1] : v, r = i < W - 1 ? a[n + 1] : v;
            const u = j > 0 ? a[n - W] : v, d = j < H - 1 ? a[n + W] : v;
            tmp[tr + i] = (v + df * (l + r + u + d - 4 * v)) * ev;
          }
        }
        let maxv = 0;
        for (let j = j0; j < j1; j++) {
          const row = j * W, tr = (j - j0) * TUILE - i0;
          for (let i = i0; i < i1; i++) { let v = tmp[tr + i]; if (v < 0.002) v = 0; a[row + i] = v; if (v > maxv) maxv = v; }
        }
        if (maxv < 0.004) AC[q] = AC[q] > 64 ? AC[q] - 64 : 0;
        else if (AC[q] < 200) AC[q] = 200;
        if (maxv > 0.01) { // la diffusion déborde : on réveille le même canal des tuiles voisines
          if (tx > 0 && !AC[q - nc]) { AC[q - nc] = 64; this.actif[t - 1] = 1; }
          if (tx < this.TX - 1 && !AC[q + nc]) { AC[q + nc] = 64; this.actif[t + 1] = 1; }
          if (ty > 0 && !AC[q - this.TX * nc]) { AC[q - this.TX * nc] = 64; this.actif[t - this.TX] = 1; }
          if (ty < this.TY - 1 && !AC[q + this.TX * nc]) { AC[q + this.TX * nc] = 64; this.actif[t + this.TX] = 1; }
        }
      }
      if (vivant) { this.sale[t] = 1; this.nActives++; }
      else this.actif[t] = 0;
    }
    return this.nActives;
  };

  // ---------- Émetteur d'évènements ----------
  function Emetteur() { this.l = {}; }
  Emetteur.prototype.sur = function (e, f) {
    (this.l[e] = this.l[e] || []).push(f);
    return () => { const a = this.l[e]; if (!a) return; const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); };
  };
  Emetteur.prototype.emettre = function (e, d) {
    const a = this.l[e]; if (!a) return;
    for (let i = 0; i < a.length; i++) { try { a[i](d); } catch (err) { console.warn('[fourmilière]', e, err); } }
  };

  // ---------- Images (IMAGES_FO, facultatif) ----------
  function images() { try { return (typeof IMAGES_FO !== 'undefined' && IMAGES_FO) ? IMAGES_FO : null; } catch (e) { return null; } }
  function srcValide(s) { return typeof s === 'string' && s.length > 8 && s !== 'data:,'; }
  const cacheImg = {};
  function chargerImage(src, f) {
    if (!srcValide(src)) { f(null); return; }
    if (cacheImg[src]) { const c = cacheImg[src]; if (c.ok) f(c.img); else c.att.push(f); return; }
    const img = new Image(); const ent = { img, ok: false, att: [f] }; cacheImg[src] = ent;
    img.onload = () => { ent.ok = true; ent.att.forEach(g => g(img)); ent.att = []; };
    img.onerror = () => { ent.ok = true; ent.img = null; ent.att.forEach(g => g(null)); ent.att = []; };
    img.src = src;
  }

  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }

  FOU.outils = {
    TAU, clamp, lerp, lisse, angleDiff, mulberry32, hash2, bruit2, fbm2, OneEuro, Anneau, Grille, TUILE,
    Emetteur, images, srcValide, chargerImage, hex
  };
  (FOU.fabriques || (FOU.fabriques = {})).outils = fabrique;
})(window.FOU = window.FOU || {});
