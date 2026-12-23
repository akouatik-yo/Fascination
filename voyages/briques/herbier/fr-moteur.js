/* L'Herbier de l'infini — fr-moteur.js : FR.creerMoteur(canvas, options) → M (voir CONTRAT.md).
   Assemble l'orbite (fr-orbite), le calcul des images-clés (fr-gl), la couleur (fr-couleur), l'affichage (fr-reprojection),
   le pilote et le voyage. Ordonnance le calcul des clés : orbite (travailleur) → pré-passe 1/8 (itérations utiles, lue sans
   attente) → calcul par bandes → coloration → affichage en fondu. L'affichage ne calcule jamais la fractale.
   Cadence : le temps d'AFFICHAGE se mesure pendant de courtes pauses du calcul ; le temps de CALCUL est ce qui dépasse. Le calcul
   reçoit une part de temps réglée sur cette différence, jamais moins que ce qu'il faut aux ébauches du voyage. Un affichage
   lent fait baisser la définition (brique qualite), il ne coupe jamais le calcul. */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const hp = () => FR.hp;

  const QUAL = {                     // densité des clés (px de clé par px d'écran) et densité de pixels maximale de l'écran
    eco: { dens: 1.15, dpr: 1, budget: 1.6e6 },
    normal: { dens: 1.4, dpr: 1.5, budget: 2.4e6 },
    beau: { dens: 1.7, dpr: 2, budget: 2.4e6 }
  };
  const VUE_M = { fam: 'M', cx: '-0.62', cy: '0', h: 3.1, angle: 0, c: null };
  const VUE_J = { fam: 'J', cx: '0', cy: '0', h: 3.3, angle: 0 };

  function creerMoteur(canvas, opts) {
    opts = opts || {};
    const ecouteurs = {};
    const emettre = (n, d) => { for (const f of ecouteurs[n] || []) { try { f(d); } catch (e) { console.error(e); } } };
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false,
      preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
    if (!gl) {
      const msg = 'Cet appareil n\u2019offre pas WebGL 2 : la fractale ne peut pas être calculée ici.';
      setTimeout(() => opts.surErreur && opts.surErreur(msg), 0);
      return moteurVide(msg);
    }
    let K, R;
    let carte = '';
    try { const x = gl.getExtension('WEBGL_debug_renderer_info'); carte = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) { /* nom caché */ }
    const tactile = matchMedia('(pointer: coarse)').matches, memoireGo = navigator.deviceMemory || (tactile ? 4 : 8);
    let PX_MAX = !tactile ? 16e6 : memoireGo <= 3 ? 4e6 : 5e6;       // pixels d'une clé (mémoire de la carte graphique)
    try { K = FR.gl.creer(gl); R = FR.reproj.creer(gl); } catch (e) {
      console.error(e); setTimeout(() => opts.surErreur && opts.surErreur('Le calcul sur la carte graphique a échoué.'), 0);
      return moteurVide(String(e));
    }

    // ---------- état ----------
    const reglages = { matiere: opts.matiere || 'herbier', phase: 0, phaseAnimee: false, couleurs: null, densite: 1,
      relief: null, filigrane: null, qualite: opts.qualite || 'auto', vitesse: 1, miroir: 0, drost: false, hud: false };
    let qual = reglages.qualite === 'auto' ? (tactile ? 'normal' : 'beau') : reglages.qualite;
    let couleurEtat = FR.couleur.etat(reglages.matiere);
    let couleurVoyage = null;                 // le voyage impose sa couleur (mélanges) tant qu'il tourne
    let W = 2, H = 2, dpr = 1;
    let vue = versInterne(VUE_M);
    let raccord = null;                       // { c0x, c0y, lr, li } pendant un raccord Mandelbrot ⇄ Julia
    let juliaC = { x: '-0.7269', y: '0.1889' };
    let mode = 'explorer';
    const cles = [];                          // toutes les clés vivantes
    const parId = new Map();
    let idSuivant = 1, dtLisse = 1 / 60, dernier = 0, horlogeVirtuelle = false, tVirtuel = 0;
    const stats = { msImage: 16.7, ips: 60, msCle: 0, clesEnAvance: 0, profondeur: 0, iterations: 0, precision: 'perturbation', octets: 0 };
    let pretResolu, premiere = false;
    const pret = new Promise((ok) => (pretResolu = ok));
    let anim = null;                          // vol en cours (allerA, zoom animé)
    let derniereVue = 0, derniersStats = 0, actifGestes = true, detruit = false;
    let vive = null, opacite = 1;                          // clé « vive » (Julia dont c bouge : recalculée à chaque image)
    let densVive = 0.6, densVoulue = 0.6, cStable = 0, perdu = false, pertes = 0;

    function versInterne(v) {
      const chiffres = (s) => { const m = /\.(\d+)/.exec(String(s)); return m ? m[1].length : 0; };
      const b = Math.max(hp().bits(v.h), Math.ceil(Math.max(chiffres(v.cx), chiffres(v.cy)) * 3.33) + 8);
      const o = { fam: v.fam || 'M', b, x: hp().lire(v.cx, b), y: hp().lire(v.cy, b), h: v.h, angle: v.angle || 0, W, H };
      if (o.fam === 'J') {
        const c = v.c || [juliaC.x, juliaC.y];
        o.c = { x: String(c[0]), y: String(c[1]) };
      }
      return o;
    }
    function versExterne(v) {
      const ch = hp().chiffres(v.h * 1e-3);
      return { fam: v.fam, cx: hp().texte(v.x, v.b, ch), cy: hp().texte(v.y, v.b, ch), h: v.h, angle: v.angle,
        c: v.fam === 'J' && v.c ? [v.c.x, v.c.y] : null, matiere: reglages.matiere, phase: reglages.phase };
    }
    function reBits(v) {                      // la précision suit la profondeur
      const b = hp().bits(v.h);
      if (b > v.b) { v.x = hp().changer(v.x, v.b, b); v.y = hp().changer(v.y, v.b, b); v.b = b; }   // jamais moins : le centre garde ses chiffres
    }
    const pv = (v) => v.h / Math.min(W, H);   // taille d'un pixel d'écran dans le plan
    const cId = (c) => (c ? c.x + ',' + c.y : '');

    // ---------- taille ----------
    // définition : jugée sur le temps d'affichage seul (pas sur le calcul), par la brique commune
    let juge = null, defInutile = false, aRedimensionner = false, affAvant = [];
    function creerJuge() {
      if (juge) juge.detruire(); juge = null; affAvant = [];
      if (!g.QUALITE || opts.juge === false) return;
      juge = g.QUALITE.creer({ niveaux: [qual], cle: 'voyages-herbier-' + qual, echelleMin: 0.5, pasEchelle: 0.76, intervalle: 2, attenteMontee: 45, confirmations: 5,
        seuils: { med: 0.0245, lent: 0.045 },
        surChange(n, i) {
          aRedimensionner = true;
          if (i.raison !== 'lent') { affAvant = []; return; }
          affAvant.push(cad.aff);
          // deux crans plus bas (moitié moins de pixels) sans rien gagner : la lenteur ne vient pas des pixels, on rend la définition
          if (affAvant.length > 2 && cad.aff > 0.8 * affAvant[affAvant.length - 3]) { defInutile = true; juge.oublier(); juge.mode(qual); }
          cad.sales = 3; cad.sonde = -1e9;
        } });
    }
    const echelle = () => (juge ? juge.echelle : 1);
    function dimensionner() {
      const r = canvas.getBoundingClientRect(), cw = Math.max(1, r.width || canvas.clientWidth || 390), ch = Math.max(1, r.height || canvas.clientHeight || 844);
      dpr = Math.min(g.devicePixelRatio || 1, QUAL[qual].dpr);
      const k = Math.min(dpr, Math.sqrt(2.4e6 / (cw * ch))) * echelle();
      const nw = Math.max(2, Math.round(cw * k)), nh = Math.max(2, Math.round(ch * k));
      if (nw !== W || nh !== H) { W = canvas.width = nw; H = canvas.height = nh; vue.W = W; vue.H = H; }
    }
    // cadence (ms, et « pas » = pixels × itérations)
    const cad = { aff: 0, calc: 0, parImage: QUAL[qual].budget, debit: 0, sales: 0, mesures: [], repos: 0, pause: 3, prochainePause: 0,
      sT: 0, sW: 0, sMax: 0, n: 0, fenetres: 0, travail: 0, coutEsquisse: 0, coutPx: 0, plancher: 0, cadenceMs: 0, affSeul: 0, gpu: 0, sonde: -1e9, nVive: 0, capacite: 0, avance: 0, urgent: true, calme: false, secours: 0, dernierSecours: 0 };
    creerJuge();
    dimensionner();
    if (g.ResizeObserver) new ResizeObserver(() => dimensionner()).observe(canvas);
    else g.addEventListener('resize', dimensionner);

    // ---------- clés ----------
    // spec : { fam, x, y, b (centre BigInt), c ({x,y} chaînes, Julia), px, angle, W, H, prio, raison, id?, vive?, maxIt? }
    function guessIt(h) { return Math.round(Math.min(60000, Math.max(500, 350 + 260 * Math.log10(Math.max(4 / h, 1))))); }
    function demanderCle(spec) {
      if (spec.id && parId.has(spec.id)) { const k = parId.get(spec.id); k.prio = spec.prio != null ? spec.prio : k.prio; return k; }
      const k = Object.assign({ etat: 'attente', fondu: 0, vu: 0, cree: maintenant() }, spec);
      k.num = idSuivant++;
      if (!k.id) k.id = 'k' + k.num;
      k.cid = cId(k.c);
      k.dens = k.dens || densCle();
      k.guess = k.maxIt || guessIt(k.px * Math.min(k.W, k.H));
      cles.push(k); parId.set(k.id, k);
      return k;
    }
    function oublier(k) {
      if (k.gk) K.liberer(k.gk); if (k.pre) K.liberer(k.pre);
      k.gk = k.pre = null; k.etat = 'abandon';
      const i = cles.indexOf(k); if (i >= 0) cles.splice(i, 1);
      parId.delete(k.id);
    }
    const densCle = () => QUAL[qual].dens * (mode === 'voyage' && voyage ? voyage.facteur : 1);
    const reglerCouleur = () => ({ densite: reglages.densite, relief: reglages.relief != null ? reglages.relief : 0.65, filigrane: reglages.filigrane != null ? reglages.filigrane : 0.55 });

    function lancerOrbites(k, synchrone) {
      k.etat = 'orbite';
      const b = k.b, len = Math.round(k.guess * 2);
      const reqA = k.fam === 'J'
        ? { fam: 'J', cx: k.x, cy: k.y, cr: hp().lire(k.c.x, b), ci: hp().lire(k.c.y, b), b, maxIt: len, synchrone }
        : { fam: 'M', cx: k.x, cy: k.y, b, maxIt: len, synchrone };
      const ps = [FR.orbite.calculer(reqA)];
      if (k.fam === 'J') ps.push(FR.orbite.calculer({ fam: 'M', cx: hp().lire(k.c.x, b), cy: hp().lire(k.c.y, b), b, maxIt: len, synchrone }));
      const t0 = maintenant();
      return Promise.all(ps).then(([a, bb]) => {
        if (k.etat === 'abandon') return;
        k.orb = a; k.orbB = bb || a; k.etat = 'orbiteOk'; k.msOrbite = maintenant() - t0;
      });
    }
    const c0De = (k) => (k.fam === 'M' ? [hp().nombre(k.x, k.b), hp().nombre(k.y, k.b)] : [Number(k.c.x), Number(k.c.y)]);
    const z0De = (k) => (k.fam === 'J' ? [hp().nombre(k.x, k.b), hp().nombre(k.y, k.b)] : null);
    function prepasse(k, synchrone) {
      const cote = synchrone || !cad.capacite || cad.capacite > 1e9 ? 220 : 120;      // relevé plus petit sur un appareil lent (il coûte cher en profondeur)
      const q = Math.min(1 / 8, cote / Math.sqrt((k.preW || k.W) * (k.preH || k.H)));
      const w = Math.max(12, Math.round((k.preW || k.W) * q)), h = Math.max(12, Math.round((k.preH || k.H) * q));
      k.pre = K.cle({ fam: k.fam, c0: c0De(k), z0: z0De(k), W: w, H: h, px: k.px * k.W / w, angle: k.angle, orb: k.orb, orbB: k.orbB,
        maxIt: Math.min(k.orb.len > 2 ? Math.max(k.orb.len, k.guess) : k.guess * 2, k.guess * 2), nBase: 0, nAdd: k.fam === 'J' ? 1 : 0, couleur: false });
      if (synchrone) { K.avancer(k.pre, h); finirPrepasse(k, K.lireBrut(k.pre)); return; }
      k.etat = 'prepasse';
    }
    function finirPrepasse(k, f) {
      const s = FR.gl.stats(f, 3);
      k.stats = s;
      const plafond = k.pre.maxIt, noir = Math.max(0, s.interieur - FR.gl.gratuits(k.pre));     // intérieur qui coûte
      K.liberer(k.pre); k.pre = null; k.lecture = null;
      let maxIt = Math.round(Math.max(400, s.n995 * 2.5, s.nMax * 1.3));
      // trop de points au plafond : l'orbite et la pré-passe étaient trop courtes, on recommence plus long
      if (s.interieur > 0.002 && s.nMax > plafond * 0.6 && k.guess < 120000 && !k.relance) {
        k.guess = Math.round(k.guess * 3); k.relance = (k.relance || 0) + 1; k.etat = 'attente'; return;
      }
      if (s.interieur > 0 && maxIt < plafond) maxIt = Math.max(maxIt, Math.min(plafond, Math.round(s.nMax * 2)));
      if (k.orb.len < maxIt && !k.orb.echappe) maxIt = Math.min(maxIt, Math.max(k.orb.len - 1, 400));
      // le relevé et l'orbite d'une ébauche servent aussi à la clé fine de la même octave
      const nBase = Math.max(0, Math.floor(s.nMin) - 16), cout = ((1 - s.interieur) * (s.nMed * 1.4 + 20) + noir * maxIt) || 100;
      // une ébauche n'attend pas les derniers retardataires (l'intérieur noir coûte maxIt à chaque pixel)
      if (k.esquisse) k.prepa = { stats: s, maxIt, nBase, cout, orb: k.orb, orbB: k.orbB };
      if (k.esquisse) {
        const court = Math.min(maxIt, Math.round(Math.max(150, s.n995 * 1.5)));
        ouvrir(k, court, nBase, (1 - s.interieur) * (s.nMed * 1.4 + 20) + noir * court || 100);
      } else ouvrir(k, maxIt, nBase, cout);
    }
    let refusVus = 0;
    function ouvrir(k, maxIt, nBase, cout) {
      if (FR.gl.direct({ c0: 1, px: k.px })) cout *= 0.5;      // z² + c direct : moitié moins cher
      k.maxIt = maxIt; k.nBase = nBase; k.cout = cout;
      k.gk = K.cle({ fam: k.fam, c0: c0De(k), z0: z0De(k), W: k.W, H: k.H, px: k.px, angle: k.angle, orb: k.orb, orbB: k.orbB, maxIt, nBase: k.nBase,
        nAdd: k.fam === 'J' ? 1 : 0, dens: k.dens, directe: k.raison === 'voyage', U: k.raison === 'voyage' ? reglerCouleur() : null });
      k.gk.dens = k.dens;
      if (k.gk.refusee) {        // surface refusée par la carte graphique : la clé est abandonnée, les suivantes seront plus petites (elles seront redemandées)
        refusVus++; PX_MAX = Math.max(5e5, Math.min(PX_MAX, k.W * k.H) * 0.6); oublier(k); return;
      }
      k.etat = 'calcul'; k.tCalcul = maintenant();
    }
    function colorer(k) {
      K.colorer(k.gk, reglerCouleur());
      if (k.raison === 'voyage') { K.alleger(k.gk); if (voyage) voyage.cleFinie(k); }
      if (k.esquisse) cad.coutPx = k.cout;
      if (k.esquisse) cad.coutEsquisse = cad.coutEsquisse ? cad.coutEsquisse * 0.7 + k.W * k.H * k.cout * 0.3 : k.W * k.H * k.cout;
      if (!k.vive) clesFinies++;
      k.tc = k.gk.tc; k.etat = 'pret'; k.tPret = maintenant();
      stats.msCle = stats.msCle ? stats.msCle * 0.7 + (k.tPret - k.cree) * 0.3 : k.tPret - k.cree;
      stats.iterations = k.maxIt;
      // les orbites ne servent plus (la clé est calculée) ; on garde l'orbite A pour la sonification
      k.orbNotes = k.orb; k.orb = null; k.orbB = null;
    }
    // une clé allégée (voyage) ne se recolore plus : elle reste dessous, « figee », le temps que la nouvelle arrive
    function recolorerTout() { for (const k of cles) if (k.etat === 'pret' && k.gk) { if (k.gk.t0) K.colorer(k.gk, reglerCouleur()); else k.figee = true; } }

    // chronomètre des étapes (diagnostic) : la plus longue attente de chacune, et ce que fait la clé la plus pressée
    const NOMS = { attente: 'attend son tour', orbite: 'orbite', orbiteOk: 'orbite reçue', prepasse: 'relevé', lecture: 'lecture du relevé (clôture GL)', calcul: 'calcul de la clé', pret: 'prête' };
    const etapes = { orbite: 0, lecture: 0, calcul: 0 };
    let clesFinies = 0;
    function chronometrer(file) {
      const now = maintenant();
      for (const k of file) {
        if (k.etatVu !== k.etat) { k.etatVu = k.etat; k.depuis = now; }
        else if (k.etat in etapes) etapes[k.etat] = Math.max(etapes[k.etat], now - k.depuis);
      }
      if (file[0]) { etape.k = file[0]; etape.quand = now; } else etape.k = null;
    }
    const etape = { k: null };
    function etapeTexte() {
      const k = etape.k; if (!k) return 'rien en attente, tout est prêt';
      const part = k.etat === 'calcul' && k.gk ? ' ' + Math.round(100 * k.gk.lignes / k.gk.H) + ' %' : '';
      return `${k.esquisse || k.ebauche ? 'ébauche' : 'clé fine'} : ${NOMS[k.etat] || k.etat}${part}, depuis ${((maintenant() - (k.depuis || maintenant())) / 1000).toFixed(1)} s`;
    }

    // une étape du travail de calcul, dans un budget d'itérations × pixels ; renvoie ce qui a été dépensé
    function travailler(budgetIt) {
      const total = budgetIt, file = cles.filter((k) => k.etat !== 'pret').sort((a, b) => a.prio - b.prio);
      chronometrer(file);
      let orbitesEnCours = file.filter((k) => k.etat === 'orbite').length;
      const bandes = (gk, cout, H) => {
        const n = Math.min(H - gk.lignes, Math.max(1, Math.floor(budgetIt / (gk.W * cout))));
        budgetIt -= n * gk.W * cout;
        return K.avancer(gk, n);
      };
      for (const k of file) {
        if (k.etat === 'attente') {
          const mere = k.mere && parId.get(k.mere);
          if (mere && mere.prepa) { const q = mere.prepa; k.orb = q.orb; k.orbB = q.orbB; k.stats = q.stats; if (budgetIt > 0) ouvrir(k, q.maxIt, q.nBase, q.cout); }
          else if (!mere && orbitesEnCours < 3) { lancerOrbites(k, false); orbitesEnCours++; }
        }
        if (k.etat === 'orbiteOk') prepasse(k, false);
        if (k.etat === 'prepasse' && budgetIt > 0 && bandes(k.pre, cad.coutPx ? cad.coutPx * 1.2 : k.guess * 0.4, k.pre.H)) { k.lecture = K.lireBrutPlusTard(k.pre); k.etat = 'lecture'; continue; }
        if (k.etat === 'lecture') { const f = k.lecture.pret(); if (f) finirPrepasse(k, f); }
        if (k.etat === 'calcul' && budgetIt > 0 && bandes(k.gk, k.cout, k.H)) colorer(k);
      }
      return total - budgetIt;
    }
    // termine tout de suite les clés demandées (essais, horloge virtuelle, photo)
    async function terminer(liste) {
      for (let tour = 0; tour < 8; tour++) {
        const reste = liste.filter((k) => k.etat !== 'pret' && k.etat !== 'abandon');
        if (!reste.length) return;
        for (const k of reste) {
          if (k.etat === 'attente') await lancerOrbites(k, true);
          if (k.etat === 'orbite') await new Promise((ok) => { const t = setInterval(() => { if (k.etat !== 'orbite') { clearInterval(t); ok(); } }, 5); });
          if (k.etat === 'orbiteOk') prepasse(k, true);
          if (k.etat === 'prepasse') { K.avancer(k.pre, k.pre.H); finirPrepasse(k, K.lireBrut(k.pre)); }
          if (k.etat === 'lecture') finirPrepasse(k, K.lireBrut(k.pre));
          if (k.etat === 'calcul') { K.avancer(k.gk, k.H); colorer(k); }
        }
      }
    }

    // ---------- clé d'exploration ----------
    function compatible(k, v) {
      if (k.etat !== 'pret' || k.vive && k !== vive) return false;
      if (k.fam === v.fam) return k.fam === 'M' || k.cid === cId(v.c);
      return !!(raccord && v.raccord && (k.fam === 'M' || k.cid === raccord.cid));
    }
    function planExploration() {
      if (vue.fam === 'J' && vive && vive.cid === cId(vue.c) && maintenant() - cStable < 250) return;
      const p = pv(vue), d = Math.min(densCle(), Math.sqrt(PX_MAX / (W * H * 1.69)));
      // une clé prête ou en cours qui couvre l'écran avec assez de finesse ?
      for (const k of cles) {
        if (k.figee || k.esquisse || (k.raison !== 'explore' && k.raison !== 'voyage')) continue;
        if (k.fam !== vue.fam || (k.fam === 'J' && k.cid !== cId(vue.c))) continue;
        const q = p / k.px;                       // px de clé par px d'écran
        if (q < Math.min(0.9, d * 0.95) || q > 4 * d) continue;
        if (FR.reproj.couvre(k, vue, 0)) { k.vu = maintenant(); return; }
      }
      // sinon : d'abord une ébauche rapide si rien ne couvre l'écran, puis la clé fine
      const couvert = cles.some((k) => k.etat === 'pret' && compatible(k, vue) && p / k.px > 0.35 && FR.reproj.couvre(k, vue, 0));
      // les clés en attente demandées pour des vues dépassées ne servent plus : la nouvelle les remplace
      for (const k of cles.slice()) if (k.raison === 'explore' && k.etat !== 'pret' && !(k.ebauche && !couvert && FR.reproj.couvre(k, vue, 0))) oublier(k);
      const marge = 1.3;
      const base = { fam: vue.fam, x: vue.x, y: vue.y, b: vue.b, c: vue.c ? { x: vue.c.x, y: vue.c.y } : null, angle: vue.angle,
        raison: 'explore', prio: -1e9 + (idSuivant) };
      if (!couvert) demanderCle(Object.assign({}, base, { px: p / 0.5, W: Math.ceil(W * marge * 0.5), H: Math.ceil(H * marge * 0.5), prio: -2e9, dens: 0.5, ebauche: true }));
      demanderCle(Object.assign({}, base, { px: p / d, W: Math.ceil(W * marge * d), H: Math.ceil(H * marge * d), dens: d }));
    }
    // ébauche : si rien de prêt ne couvre l'écran (ouverture, saut), une clé grossière passe avant tout le reste
    function ebauche(forcer) {
      const p = pv(vue);
      if (cles.some((k) => compatible(k, vue) && p / k.px > 0.22 && FR.reproj.couvre(k, vue, 0))) return null;
      const deja = cles.find((k) => k.ebauche && k.etat !== 'pret' && k.fam === vue.fam && FR.reproj.couvre(k, vue, 0));
      if (deja) return deja;
      const d = forcer ? 0.5 : 0.3, m = forcer ? 2.2 : 1.5;
      const k = demanderCle({ fam: vue.fam, x: vue.x, y: vue.y, b: vue.b, c: vue.c ? { x: vue.c.x, y: vue.c.y } : null, angle: vue.angle,
        px: p / d, W: Math.ceil(W * m * d), H: Math.ceil(H * m * d), raison: 'explore', ebauche: true, prio: -2.5e9, dens: d });
      if (forcer) return terminer([k]);
      return k;
    }
    // Julia dont c bouge : une clé vive, calculée entière à chaque image, à densité réduite
    function cleVive() {
      const vise = horlogeVirtuelle ? 1 : densVoulue;
      if (!vive || Math.abs(vise / vive.dens - 1) > 0.12) densVive = Math.max(0.2, Math.round(vise * 20) / 20);
      const dd = densVive;
      const p = pv(vue), w = Math.ceil(W * 1.06 * dd), h = Math.ceil(H * 1.06 * dd);
      const cx = Number(vue.c.x), cy = Number(vue.c.y), vx = hp().nombre(vue.x, vue.b), vy = hp().nombre(vue.y, vue.b);
      const it = 600;
      const orbA = FR.orbite.double('J', vx, vy, cx, cy, it), orbB = FR.orbite.double('M', cx, cy, 0, 0, it);
      const spec = { fam: 'J', c0: [cx, cy], z0: [vx, vy], W: w, H: h, px: p / dd, angle: vue.angle, orb: orbA, orbB, maxIt: it, nBase: 0, nAdd: 1, dens: dd };
      if (!vive || vive.W !== w || vive.H !== h) {
        if (vive) oublier(vive);
        vive = { fam: 'J', raison: 'vive', vive: true, prio: -3e9, W: w, H: h, num: idSuivant++, cree: maintenant() };
        vive.id = 'vive' + vive.num; vive.gk = K.cle(spec);
        cles.push(vive); parId.set(vive.id, vive);
      } else K.reprendre(vive.gk, spec);
      const k = Object.assign(vive, { x: vue.x, y: vue.y, b: vue.b, c: { x: vue.c.x, y: vue.c.y }, cid: cId(vue.c), px: p / dd, angle: vue.angle,
        dens: dd, maxIt: it, orb: orbA, orbB, etat: 'calcul' });
      K.avancer(k.gk, h); colorer(k); k.fondu = 1; k.vu = maintenant();
    }

    // ---------- couches affichées ----------
    function couches() {
      const v = vueAffichee();
      const cand = cles.filter((k) => compatible(k, v) && FR.reproj.touche(k, v));
      for (const k of cand) k.pxVue = pxDansVue(k, v);
      cand.sort((a, b) => (b.figee ? 1 : 0) - (a.figee ? 1 : 0) || b.pxVue - a.pxVue || a.num - b.num);    // de la plus grossière à la plus fine
      const p = pv(v);
      // on retire les trop fines (plus de 6× la densité utile : elles n'ajoutent rien à l'œil)
      let liste = cand.filter((k) => p / k.pxVue < 6 * densCle() || k === vive);
      // tout ce qui est sous une clé pleinement opaque qui couvre l'écran est caché
      let base = 0;
      // (une clé moins fine que ce qu'on voit déjà n'a pas besoin de fondu : en reculant, elle prend le relais tout de suite, sinon une
      // clé bien trop grosse, donc floue et sombre, servirait de fond)
      for (let i = liste.length - 1; i >= 0; i--) if ((liste[i].fondu >= 1 || (pxFin && liste[i].pxVue > pxFin * 1.02)) && FR.reproj.couvre(liste[i], v, 4)) { base = i; break; }
      liste = liste.slice(base);
      // une ébauche n'ajoute rien par-dessus une clé fine presque aussi détaillée qui couvre l'écran
      if (liste.length > 1 && !liste[0].esquisse && liste[0].fondu >= 1) liste = liste.filter((k) => !k.esquisse || k.pxVue < liste[0].pxVue * 0.6);
      // trop de couches : on ôte les plus fines tant que la précédente suffit déjà à l'écran, sinon celle qui suit la base
      while (liste.length > FR.reproj.NC) { if (p / liste[liste.length - 2].pxVue >= 1) liste.pop(); else liste.splice(1, 1); }
      return liste;
    }
    function pxDansVue(k, v) {
      if (k.fam === v.fam || !v.raccord) return k.px;
      const l = Math.hypot(v.raccord.lr, v.raccord.li);
      return v.fam === 'M' ? k.px / l : k.px * l;
    }
    function vueAffichee() { const v = Object.assign({}, vue, { W, H }); if (raccord) v.raccord = raccord; return v; }

    // ---------- boucle ----------
    function maintenant() { return horlogeVirtuelle ? tVirtuel : performance.now(); }
    function image(t) {
      if (detruit) return;
      if (!horlogeVirtuelle) g.requestAnimationFrame(image);
      if (perdu && !horlogeVirtuelle) { dernier = dernierM = 0; return; }   // (pas de test de document.hidden : une page cachée ne reçoit pas d'image)
      // l'heure donnée à l'image peut manquer ou rester figée dans certaines vues intégrées : la montre de la page fait foi
      const montre = performance.now(), parMontre = dernierM ? montre - dernierM : 0; dernierM = montre;
      const now = horlogeVirtuelle ? tVirtuel : t;
      let brut = dernier ? now - dernier : 0;
      if (!horlogeVirtuelle && parMontre && (!(brut > 0) || Math.abs(brut - parMontre) > 250)) { brut = parMontre; if (++horlogeFausse === 5) console.warn('horloge des images figée : montre de la page'); }
      // le voyage suit la montre, pas le nombre d'images : à 300 ms par image, il avance aussi vite
      const dt = brut ? Math.min(0.5, Math.max(0, brut / 1000)) : 1 / 60;
      dernier = now;
      if (!horlogeVirtuelle) {
        dtLisse += (Math.min(dt, 0.5) - dtLisse) * 0.08;
        cadencer(brut);
      }
      if (aRedimensionner) { aRedimensionner = false; dimensionner(); }
      try { avancer(dt); } catch (e) { incident(e); }
      dessiner();
      if (aSonder) { aSonder = false; sonder(); dernier = dernierM = 0; }   // l'image de la sonde ne compte pas
    }
    let aSonder = false;
    let incidents = 0, dernierM = 0, horlogeFausse = 0;
    function incident(e) { if (incidents++ < 3) console.error(e); stats.incident = String((e && e.message) || e).slice(0, 80); }

    // Le temps écoulé depuis l'image précédente paie ce qu'elle a envoyé : affichage seul (après deux images sans calcul),
    // ou affichage + calcul. La différence des deux donne le temps de calcul, donc le débit réel de l'appareil.
    const mediane = (a) => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
    function cadencer(ms) {
      const now = maintenant();
      if (!(ms > 0) || ms > 1500) return;
      if (cad.travail === 0) {
        if (++cad.repos >= 3) {
          if (cad.sales > 0) { cad.sales--; if (!cad.sales) cad.mesures.length = 0; }
          cad.mesures.push(ms); if (cad.mesures.length > 7) cad.mesures.shift();
          cad.aff = mediane(cad.mesures);
        }
      } else {
        cad.repos = 0;
        cad.sT += ms; cad.sW += cad.travail; cad.sMax = Math.max(cad.sMax, ms); cad.n++;
        if (cad.n >= 10 || (cad.n >= 3 && cad.sT > 500)) finirFenetre();
      }
      const enVive = !!vive && now - vive.vu < 200;
      if (!enVive) { cad.affSeul = cad.aff; 
        if (juge && opacite >= 1 && cad.aff && !cad.sales && reglages.qualite === 'auto') {
          if (cad.aff > 22 && cad.travail === 0 && now - cad.sonde > 6000) aSonder = true;
          // images espacées mais dessin rapide : l'écran est bridé, la définition reste (0,02 : ni lent ni rapide)
          juge.mesurer(cad.aff > 22 && cad.gpu && cad.gpu < 11 ? 0.02 : cad.aff / 1000);
        }
      }
      else if (++cad.nVive % 8 === 0) {      // Julia mouvante : sa finesse suit le temps qu'elle prend en plus de l'affichage
        const but = Math.max(34, (cad.affSeul || 16.7) * 1.25 + 6);
        if (cad.aff > but * 1.12) densVoulue = Math.max(0.2, densVoulue * Math.max(0.7, Math.sqrt(but / cad.aff))); else if (cad.aff < but * 0.85) densVoulue = Math.min(1, densVoulue * 1.08);
      }
      if (cad.pause > 0) cad.pause--;
      else if (now > cad.prochainePause) { cad.pause = cad.aff > 80 ? 3 : 5; cad.prochainePause = now + Math.max(2200, cad.aff * 14); }
    }
    // Un écran bridé (30 images par seconde, vue intégrée) ressemble à un écran lent. La sonde dessine deux images de suite et attend
    // la carte graphique : son temps dit si baisser la définition servirait à quelque chose.
    function sonder() {
      cad.sonde = maintenant();
      try {
        const px = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t0 = performance.now(); dessiner(); dessiner(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        cad.gpu = (performance.now() - t0) / 2;
      } catch (e) { incident(e); }
    }
    function finirFenetre() {
      // moyenne sans l'image la plus lente (un à-coup du système n'est pas une mesure)
      const m = cad.n > 4 ? (cad.sT - cad.sMax) / (cad.n - 1) : cad.sT / cad.n, w = cad.sW / cad.n, aff = cad.aff || Math.min(m, 16.7);
      const x = Math.max(0, m - aff);
      cad.calc = cad.calc ? cad.calc * 0.6 + x * 0.4 : x;
      if (x > 2) cad.debit = cad.debit ? cad.debit * 0.6 + (w / x) * 0.4 : w / x;
      // part de temps du calcul : discrète quand tout est prêt d'avance, franche quand il manque quelque chose
      const manque = cad.urgent && cad.avance < 1;
      const part = aff < 20 ? (manque ? 22 : cad.urgent ? 14 : cad.calme ? 2.5 : 10) : Math.max(manque ? 22 : 8, aff * (manque ? 0.9 : cad.urgent ? 0.5 : cad.calme ? 0.2 : 0.45));
      if (x > part * 1.25) cad.parImage *= Math.max(0.4, part / x);
      else if (x < part * 0.75 && w > cad.parImage * 0.7) cad.parImage *= x < part * 0.3 ? 1.5 : 1.2;
      // avance minimale garantie : de quoi finir un peu plus d'une ébauche par seconde, quel que soit le temps d'affichage ;
      // si l'appareil n'y arrive pas dans ce temps-là, ce sont les ébauches qui s'allègent (fr-voyage), pas la cadence qui s'effondre
      cad.plancher = (cad.coutEsquisse ? cad.coutEsquisse * 1.3 : 4e7) * Math.min(0.5, (aff + part) / 1000);
      if (cad.debit) cad.plancher = Math.min(cad.plancher, cad.debit * Math.max(25, aff * 0.7));
      cad.parImage = Math.max(cad.plancher, Math.min(4e8, cad.parImage));
      cad.cadenceMs = m; cad.fenetres++;
      // ce que l'appareil peut calculer par seconde s'il s'y met (le calcul courant peut être au repos)
      const p = aff < 20 ? 14 : Math.max(10, aff * 0.5);
      cad.capacite = Math.max(cad.parImage / m, cad.debit * p / (aff + p)) * 1000;
      cad.sT = cad.sW = cad.sMax = cad.n = 0;
    }

    function avancer(dt) {
      if (mode === 'voyage' && voyage) voyage.avancer(dt);
      else if (anim) anim(dt);
      if (reglages.phaseAnimee) reglages.phase = (reglages.phase + dt * 0.01) % 1;
      reBits(vue);
      if (mode === 'voyage' && voyage) { voyage.planifier(); if (!vue.vive && voyage.opacite > 0) { ebauche(); secourir(); } }
      else if (vue.fam === 'J' && maintenant() - cStable < 250) cleVive();
      else planExploration();
      if (!horlogeVirtuelle) {
        cad.avance = mode === 'voyage' ? voyage.avance : 2; cad.urgent = cad.avance < 3; cad.calme = mode === 'voyage' && voyage.avanceFine > 1.5 && voyage.facteur > 0.97;
        cad.travail = cad.pause > 0 ? 0 : travailler(cad.parImage);
        if (vive && vive.vu >= maintenant() - 1) cad.travail = 0;   // la clé vive fait partie de l'affichage
      }
      // ménage : clés inutiles depuis 3 s (hors voyage à venir), ou mémoire au-delà du plafond
      const now = maintenant(), plafond = 150e6;
      for (const k of cles.slice()) {
        if (k === vive) continue;
        const vieux = now - Math.max(k.vu || 0, k.tPret || k.cree) > 3000;
        if (k.affichee === numImage) continue;             // ce qui est à l'écran y reste, même en retard
        if (k.raison === 'voyage' && mode === 'voyage' ? voyage && voyage.perimee(k) : (vieux && k.etat === 'pret')) oublier(k);
      }
      const age = (k) => Math.max(k.vu || 0, k.tPret || 0, k.cree || 0);   // une clé neuve, pas encore affichée, est jeune
      while (K.octets > plafond) {
        const v = cles.filter((k) => k.etat === 'pret' && k !== vive && !(now - (k.vu || -1e9) < 100) && !(mode === 'voyage' && k.raison === 'voyage' && voyage && voyage.aVenir(k))).sort((a, b) => age(a) - age(b))[0];
        if (!v || now - age(v) < 500) break; oublier(v);
      }
    }
    // Dernier filet : si plus rien d'utilisable n'arrive depuis 3 s, on calcule une ébauche d'un coup, par le chemin de la première image
    let pxFin = 0, nettete = 1, depuisVide = 0, enSecours = false, numImage = 0;
    function secourir() {
      const now = maintenant();
      if (horlogeVirtuelle || voyage.enPause || voyage.avance > 0.05) { depuisVide = 0; return; }
      if (!depuisVide) depuisVide = now;
      if (enSecours || now - depuisVide < (cad.secours > 1 ? 1200 : 3000)) return;
      const sp = voyage.specSecours(); if (!sp) return;
      depuisVide = 0; enSecours = true; cad.secours++;
      if (cad.secours === 1) emettre('avis', { texte: 'L\u2019appareil calcule lentement : l\u2019image sera plus douce, le voyage continue.' });
      const k = demanderCle(sp);
      terminer([k]).catch(incident).then(() => { enSecours = false; });
    }

    // Trois mesures pour le diagnostic : départ de la plongée, grossissement de la couche la moins fine à l'écran (px d'écran par
    // px de clé, définition comprise), part d'écran sans donnée calculée (couche du fond prolongée).
    const mes = { h0: 0, t0: 0, depart: null, gros: 0, grosMax: 0, n: 0, nOk: 0, vide: 0, videMax: 0 };
    let derniereMesure = 0;
    function mesurerCouches(liste, va) {
      const now = maintenant();
      if (mode !== 'voyage' || !voyage || voyage.enPause || opacite < 1) return;
      if (!mes.t0) { mes.t0 = now; mes.h0 = vue.h; }
      if (mes.depart == null && Math.abs(Math.log2(vue.h / mes.h0)) > 0.04) mes.depart = (now - mes.t0) / 1000;
      const P = liste.map((c) => ({ p: FR.reproj.placement(c.cle, va), m: Math.min(c.cle.W, c.cle.H), k: c.cle, f: c.fondu })), pas = pv(va);
      let gros = 0, vide = 0, n = 0;
      for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
        const fx = (i / 8 - 0.5) * (W - 2), fy = (j / 8 - 0.5) * (H - 2); let mieux = 0;
        for (const { p, m, k, f } of P) {
          const u = p.A[0] * fx + p.A[2] * fy + p.B[0], v = p.A[1] * fx + p.A[3] * fy + p.B[1], b = Math.min(Math.min(u, 1 - u) * k.W, Math.min(v, 1 - v) * k.H) / m;
          if (b >= 0 && f > 0.5) mieux = Math.max(mieux, pas / k.pxVue);
        }
        n++; if (mieux) gros = Math.max(gros, 1 / (mieux * echelle())); else vide++;
      }
      mes.gros = gros; mes.grosMax = Math.max(mes.grosMax, gros); mes.n++; if (gros <= 2) mes.nOk++;
      mes.vide = vide / n; mes.videMax = Math.max(mes.videMax, mes.vide);
    }

    function dessiner() {
      const now = maintenant();
      if (opacite <= 0 && mode === 'voyage') { if (now - derniersStats > 500) { derniersStats = now; emettre('stats', stats); } return; }
      const L = couches();
      const liste = [];
      numImage++;
      for (const k of L) {
        k.affichee = numImage;
        if (!k.vuPremier) { k.vuPremier = now; k.dureeFondu = mode === 'voyage' && !horlogeVirtuelle && now - k.tPret < 400 ? 900 : 350;   // arrivée en retard : le détail monte doucement
          if (pxFin && k.pxVue > pxFin * 1.02) k.vuPremier = now - 1000; }   // moins fine que ce qu'on voit (recul) : elle est dessous, elle entoure sans fondu
        k.vu = now;
        k.fondu = k.vive ? 1 : Math.min(1, (now - k.vuPremier) / (k.dureeFondu || 350)) * (k.fonduForce == null ? 1 : k.fonduForce);
        liste.push({ cle: k, fondu: k.fondu });
      }
      // jamais de trou : si aucune couche pleinement opaque ne couvre l'écran, la plus fine qui le couvre s'affiche entière
      const va = vueAffichee();
      if (!liste.some((c) => c.fondu >= 1 && FR.reproj.couvre(c.cle, va, 0))) {
        for (let i = liste.length - 1; i >= 0; i--) if (FR.reproj.couvre(liste[i].cle, va, 0)) { liste[i].fondu = 1; liste[i].cle.fondu = 1; liste[i].cle.vuPremier = now - 400; break; }
      }
      // finesse réelle de la couche la plus détaillée qui couvre l'écran (px de clé par px d'écran) : le voyage s'y fie pour son allure
      nettete = 0; for (const c of liste) if (c.fondu > 0.5 && FR.reproj.couvre(c.cle, va, 0)) nettete = Math.max(nettete, pv(va) / c.cle.pxVue);
      if (now - derniereMesure > 250) { derniereMesure = now; mesurerCouches(liste, va); }
      if (!liste.length) return;                    // rien à montrer : l'image précédente reste à l'écran, jamais un aplat noir
      const e = Object.assign({}, couleurVoyage || couleurEtat);
      e.phase = (e.phase || 0) + reglages.phase;
      R.dessiner(vueAffichee(), liste, e, { miroir: reglages.miroir, eclat: voyage && mode === 'voyage' ? voyage.eclat : 1 });
      if (!premiere && liste.length) { premiere = true; pretResolu(); }
      pxFin = 0; for (const c of liste) if (c.fondu >= 1) pxFin = c.cle.pxVue;
      // statistiques
      stats.msImage = dtLisse * 1000; stats.ips = 1 / dtLisse; stats.profondeur = Math.log10(vue.h); stats.octets = K.octets;
      stats.couches = liste.length; stats.nettete = nettete;
      stats.msAffichage = cad.aff; stats.msCalcul = cad.calc; stats.debit = cad.debit; stats.definition = W + '×' + H; stats.echelle = echelle(); stats.carte = carte;
      stats.clesEnAvance = voyage && mode === 'voyage' ? voyage.avance : 0;
      if (now - derniereVue > 100) { derniereVue = now; emettre('vue', versExterne(vue)); }
      if (now - derniersStats > 500) { derniersStats = now; emettre('stats', stats); notes(); }
      if (reglages.hud) hud();
    }

    // ---------- notes tirées de l'orbite (sonification) ----------
    let indiceNote = 0, prochaineNote = 0;
    const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    function notes() {
      const now = maintenant();
      if (now < prochaineNote) return;
      const base = cles.filter((k) => k.orbNotes && compatible(k, vue)).sort((a, b) => a.px - b.px)[0];
      if (!base) return;
      const o = base.orbNotes, n = o.len;
      if (n < 4) return;
      const i = (indiceNote++ * 7) % (n - 1) + 1, x = o.Z[2 * i], y = o.Z[2 * i + 1];
      const r = Math.hypot(x, y), a = Math.atan2(y, x);
      const deg = GAMME[Math.floor(((a / (2 * Math.PI)) + 0.5) * GAMME.length) % GAMME.length];
      const al = voyage && mode === 'voyage' ? voyage.allure : { houle: 0.5, intensite: 0 };
      emettre('note', { midi: 50 + deg + (r < 0.5 ? 12 : 0), force: Math.min(1, 0.35 + r * 0.3) * (0.6 + 0.4 * al.houle), duree: 1.6 + 1.6 * (1 - al.houle),
        pan: Math.max(-1, Math.min(1, x / 2)), source: 'orbite' });
      prochaineNote = now + (mode === 'voyage' ? 900 + 900 * (1 - al.houle) : 1600);
    }

    // ---------- relevé technique (HUD) ----------
    let hudEl = null;
    function hud() {
      if (!hudEl) {
        hudEl = document.createElement('div');
        hudEl.style.cssText = 'position:fixed;left:8px;top:max(76px,18vh);z-index:50;font:13px/1.45 ui-monospace,monospace;color:#e8f0ea;background:rgba(0,0,0,.72);padding:8px 11px;border-radius:8px;pointer-events:none;white-space:pre-wrap;max-width:calc(100vw - 38px)';
        document.body.appendChild(hudEl);
      }
      hudEl.style.display = reglages.hud ? '' : 'none';
      const now = maintenant(); if (now - dernierHud < 400) return; dernierHud = now;
      const o = releve(), v = o.voyage;
      hudEl.textContent = `Diagnostic\naffichage ${o.msAffichage} ms (dont dessin ${o.gpuMs}) · ${o.ips} images/s\ncalcul ${o.msCalcul} ms par image · débit ${o.debitM} M/s\n` +
        `définition ${o.definition} (${o.echelle} %)${o.definitionInutile ? ' · baisse sans effet' : ''}\n` +
        (v ? `voyage ${v.t} s, ${v.marche} · ${o.clesFinies} clés finies\navance ${v.avance} s · fine ${v.avanceFine} s · allure ${v.allure} %\ndétail ${v.detail} % · netteté ${o.nettete}\n` : '') +
        `profondeur 1e${o.profondeur} · ${o.iterations} itérations\n${o.couches} couches · ${o.cles} clés · ${o.mo} Mo\nplongée partie en ${o.depart} · couche la moins fine ×${o.gros} (max ×${o.grosMax}, ≤ 2 : ${o.grosOk} % du temps)\nécran sans donnée : ${o.vide} % (max ${o.videMax} %)\nétape : ${o.etape}\norbites : ${o.orbites}\nrelevés : ${o.releves}\nattentes max : ${o.attentes}\nrepli : ${o.replis}\n${o.carte}\n${o.ecran}`;
    }
    let dernierHud = 0;
    function replis() {
      const l = [FR.orbite.repli, K.repli, cad.secours ? 'secours ×' + cad.secours : '', pertes ? 'contexte repris ×' + pertes : '', horlogeFausse > 4 ? 'horloge des images fausse' : '', refusVus ? 'mémoire graphique refusée' : '', document.hidden ? 'page dite cachée' : '', stats.incident ? 'incident : ' + stats.incident : ''].filter(Boolean);
      return l.join(', ') || 'aucun';
    }
    function releve() {
      const nav = /(Chrome|Firefox|Version)\/(\d+)/.exec(navigator.userAgent || '');
      return { msAffichage: +cad.aff.toFixed(1), msCalcul: +cad.calc.toFixed(1), ips: Math.round(1 / dtLisse), debitM: Math.round(cad.debit / 1000), parImageM: +(cad.parImage / 1e6).toFixed(2), plancherM: +(cad.plancher / 1e6).toFixed(2),
        definition: W + '×' + H, echelle: Math.round(100 * echelle()), definitionInutile: defInutile, nettete: +nettete.toFixed(2),
        etape: etapeTexte(), clesFinies, depart: mes.depart == null ? '… (pas encore)' : mes.depart.toFixed(1) + ' s', gros: mes.gros.toFixed(1), grosMax: mes.grosMax.toFixed(1), grosOk: mes.n ? Math.round(100 * mes.nOk / mes.n) : 0, vide: (100 * mes.vide).toFixed(0), videMax: (100 * mes.videMax).toFixed(0),
        gpuMs: +cad.gpu.toFixed(1),
        orbites: (({ travailleur, page, etat }) => `${travailleur} par le travailleur (${etat}), ${page} dans la page`)(FR.orbite.releve),
        releves: `${K.relevesTampon()} par clôture GL, ${K.relevesDirects()} directs`, attentes: `orbite ${(etapes.orbite / 1000).toFixed(1)} s, clôture ${(etapes.lecture / 1000).toFixed(1)} s, calcul ${(etapes.calcul / 1000).toFixed(1)} s`,
        voyage: mode === 'voyage' && voyage ? { t: voyage.etat(true).t.toFixed(1), marche: voyage.enPause ? 'EN PAUSE' : 'en marche', avance: +voyage.avance.toFixed(1), avanceFine: +voyage.avanceFine.toFixed(1), allure: Math.round(100 * voyage.g), detail: Math.round(100 * voyage.facteur) } : null,
        profondeur: Math.log10(vue.h).toFixed(1), iterations: stats.iterations, couches: stats.couches, cles: cles.length, mo: Math.round(K.octets / 1048576),
        replis: replis(), carte: carte || 'carte inconnue', ecran: `écran ${g.innerWidth}×${g.innerHeight} ×${(g.devicePixelRatio || 1).toFixed(2)}${nav ? ' · ' + nav[1] + ' ' + nav[2] : ''}` };
    }

    // ---------- gestes ----------
    const doigts = new Map();
    let geste = null, dernierToucher = 0, dernierToucherXY = null;
    const kpx = () => W / Math.max(1, canvas.getBoundingClientRect().width || W);
    function deplacerPx(dx, dy) {                 // dx, dy en px du canevas, y vers le bas (écran)
      const p = pv(vue), c = Math.cos(vue.angle), s = Math.sin(vue.angle);
      const ux = -dx * p, uy = dy * p;            // le contenu suit le doigt
      vue.x = hp().ajouter(vue.x, vue.b, c * ux - s * uy);
      vue.y = hp().ajouter(vue.y, vue.b, s * ux + c * uy);
    }
    function zoomerPx(f, x, y) {                  // f > 1 : plonger ; x, y px du canevas (origine en haut à gauche)
      const fx = x - W / 2, fy = H / 2 - y, p = pv(vue), c = Math.cos(vue.angle), s = Math.sin(vue.angle);
      const ox = (c * fx - s * fy) * p, oy = (s * fx + c * fy) * p;
      const nh = Math.min(vue.fam === 'M' ? 6 : 6.5, Math.max(1e-300, vue.h / f)), k = 1 - nh / vue.h;
      vue.x = hp().ajouter(vue.x, vue.b, ox * k); vue.y = hp().ajouter(vue.y, vue.b, oy * k);
      vue.h = nh; reBits(vue);
    }
    function tournerPx(a, x, y) {
      const fx = x - W / 2, fy = H / 2 - y, p = pv(vue);
      const c = Math.cos(vue.angle), s = Math.sin(vue.angle);
      const ox = (c * fx - s * fy) * p, oy = (s * fx + c * fy) * p;     // point fixe
      const ca = Math.cos(-a), sa = Math.sin(-a);
      const nx = ca * ox - sa * oy, ny = sa * ox + ca * oy;
      vue.x = hp().ajouter(vue.x, vue.b, ox - nx); vue.y = hp().ajouter(vue.y, vue.b, oy - ny);
      vue.angle -= a;
    }
    function versExplore() { if (mode !== 'explorer') { if (voyage) voyage.quitter(); mode = 'explorer'; for (const k of cles.slice()) if (k.raison === 'voyage' && k.etat !== 'pret') oublier(k); couleurVoyage = null; raccord = null; vue.vive = false; emettre('mode', { mode }); } }
    function pos(e) { const r = canvas.getBoundingClientRect(), k = kpx(); return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; }
    function bas(e) {
      if (!actifGestes) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* pointeur synthétique */ }
      doigts.set(e.pointerId, pos(e));
      anim = null;
      geste = { n: doigts.size, depart: maintenant(), bouge: 0 };
      if (doigts.size === 2 && mode === 'voyage') { M.voyage.arreter(); }
      e.preventDefault();
    }
    function bouge(e) {
      if (!doigts.has(e.pointerId) || !actifGestes) return;
      const a = doigts.get(e.pointerId), b = pos(e);
      if (doigts.size === 1) {
        geste.bouge += Math.hypot(b.x - a.x, b.y - a.y);
        if (mode === 'voyage' && voyage) voyage.devier((b.x - a.x) / Math.min(W, H), (b.y - a.y) / Math.min(W, H));
        else deplacerPx(b.x - a.x, b.y - a.y);
      } else if (doigts.size === 2) {
        const [i0, i1] = [...doigts.keys()], p0 = doigts.get(i0), p1 = doigts.get(i1);
        const q0 = e.pointerId === i0 ? b : p0, q1 = e.pointerId === i1 ? b : p1;
        const m0 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }, m1 = { x: (q0.x + q1.x) / 2, y: (q0.y + q1.y) / 2 };
        const d0 = Math.hypot(p1.x - p0.x, p1.y - p0.y), d1 = Math.hypot(q1.x - q0.x, q1.y - q0.y);
        const a0 = Math.atan2(p1.y - p0.y, p1.x - p0.x), a1 = Math.atan2(q1.y - q0.y, q1.x - q0.x);
        versExplore();
        deplacerPx(m1.x - m0.x, m1.y - m0.y);
        if (d0 > 4 && d1 > 4) zoomerPx(d1 / d0, m1.x, m1.y);
        tournerPx(a1 - a0, m1.x, m1.y);
        geste.bouge += 10;
      }
      doigts.set(e.pointerId, b);
      e.preventDefault();
    }
    function haut(e) {
      if (!doigts.has(e.pointerId)) return;
      const p = doigts.get(e.pointerId), n = doigts.size;
      doigts.delete(e.pointerId);
      if (geste && n === 1 && geste.bouge < 12 && maintenant() - geste.depart < 300 && mode !== 'voyage') {
        const now = maintenant();
        if (now - dernierToucher < 320 && dernierToucherXY && Math.hypot(p.x - dernierToucherXY.x, p.y - dernierToucherXY.y) < 40 * kpx()) {
          zoomAnime(4, p.x, p.y, 0.7); dernierToucher = 0;
        } else { dernierToucher = now; dernierToucherXY = p; }
      }
      if (doigts.size === 0) { geste = null; if (mode === 'voyage' && voyage) voyage.lacher(); }
    }
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', bas);
    canvas.addEventListener('pointermove', bouge);
    canvas.addEventListener('pointerup', haut);
    canvas.addEventListener('pointercancel', haut);
    canvas.addEventListener('wheel', (e) => { if (!actifGestes) return; versExplore(); const p = pos(e); zoomerPx(Math.exp(-e.deltaY * 0.0015), p.x, p.y); e.preventDefault(); }, { passive: false });

    function zoomAnime(f, x, y, duree) {
      versExplore();
      let t = 0, fait = 0;
      anim = (dt) => {
        t += dt; const u = Math.min(1, t / duree), e = u * u * (3 - 2 * u), cible = Math.log(f) * e;
        zoomerPx(Math.exp(cible - fait), x, y); fait = cible;
        if (u >= 1) anim = null;
      };
    }

    // vol vers une vue : la cible reste à l'écran (centre(h) = b + (a − b)·(h − hb)/(ha − hb)), remontée d'abord si loin
    function allerA(cible, o) {
      o = o || {};
      versExplore();
      const dest = versInterne(cible);
      if (dest.fam !== vue.fam || (dest.fam === 'J' && cId(dest.c) !== cId(vue.c))) {
        // autre famille ou autre c : on bascule tout de suite (la vue entière d'abord), puis on vole
        vue = versInterne(dest.fam === 'M' ? VUE_M : Object.assign({}, VUE_J, { c: [dest.c.x, dest.c.y] }));
        if (dest.fam === 'J') juliaC = { x: dest.c.x, y: dest.c.y };
      }
      if (cible.matiere) M.regler({ matiere: cible.matiere, phase: cible.phase || 0 });
      const b = Math.max(dest.b, vue.b);
      const ax = hp().changer(vue.x, vue.b, b), ay = hp().changer(vue.y, vue.b, b);
      const bx = hp().changer(dest.x, dest.b, b), by = hp().changer(dest.y, dest.b, b);
      const dist = Math.hypot(hp().nombre(ax - bx, b), hp().nombre(ay - by, b));
      const ha = vue.h, hb = dest.h, hm = Math.max(ha, hb, Math.min(6, dist * 1.6));
      const la = Math.log(ha), lm = Math.log(hm), lb = Math.log(hb), aa = vue.angle, ab = dest.angle || 0;
      const total = Math.abs(lm - la) + Math.abs(lm - lb) || 1;
      const duree = o.duree || Math.min(14, 1.2 + total * 0.16);
      let t = 0;
      const mix = (A, B, f) => B + ((A - B) * BigInt(Math.round(f * 2 ** 40)) >> 40n);
      return new Promise((ok) => {
        anim = (dt) => {
          t += dt;
          const u = Math.min(1, t / duree), e = u * u * (3 - 2 * u), s = e * total;
          let h, x, y;
          if (s < Math.abs(lm - la)) {                       // remontée : le départ reste à l'écran
            h = Math.exp(la + (lm - la) * (s / Math.abs(lm - la || 1)));
            const f = hm > ha ? (h - ha) / (hm - ha) : 0;     // 0 → départ, 1 → mi-chemin
            const mx = (ax + bx) / 2n, my = (ay + by) / 2n;
            x = mix(mx, ax, f); y = mix(my, ay, f);
          } else {                                           // plongée : la cible reste à l'écran
            const s2 = s - Math.abs(lm - la);
            h = Math.exp(lm + (lb - lm) * (s2 / Math.abs(lm - lb || 1)));
            const mx = (ax + bx) / 2n, my = (ay + by) / 2n;
            const sx = hm > ha ? mx : ax, sy = hm > ha ? my : ay;
            const f = hm > hb ? (h - hb) / (hm - hb) : 0;
            x = mix(sx, bx, f); y = mix(sy, by, f);
          }
          vue.x = x; vue.y = y; vue.b = b; vue.h = h; vue.angle = aa + (ab - aa) * e; reBits(vue);
          if (u >= 1) { anim = null; ok(); }
        };
      });
    }

    // ---------- photo, vignette, instantané ----------
    function rendreHorsEcran(v, w, h, densite) {
      const vi = versInterne(v); vi.W = w; vi.H = h;
      const p = vi.h / Math.min(w, h), d = densite || 1;
      const k = demanderCle({ fam: vi.fam, x: vi.x, y: vi.y, b: vi.b, c: vi.c, angle: vi.angle, px: p / d,
        W: Math.ceil(w * d), H: Math.ceil(h * d), raison: 'photo', prio: -5e9, dens: d });
      return terminer([k]).then(() => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        const e = Object.assign({}, v.matiere ? FR.couleur.etat(v.matiere) : (couleurVoyage || couleurEtat)); e.phase = (e.phase || 0) + (v.phase != null ? v.phase : reglages.phase);
        R.dessiner(Object.assign({}, vi, { W: w, H: h }), [{ cle: k, fondu: 1 }], e, { cible: fb, miroir: reglages.miroir, feather: 1e-4 });
        const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
        oublier(k);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const cx = c.getContext('2d'), id = cx.createImageData(w, h);
        for (let y = 0; y < h; y++) id.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
        cx.putImageData(id, 0, 0);
        return c;
      });
    }

    // points de la frontière (distance estimée < 1,5 px), en px CSS : les scènes de l'interface naissent le long des filaments
    function filaments() {
      const r = canvas.getBoundingClientRect(), cw = r.width || W, ch = r.height || H, w = 96, h = Math.max(24, Math.round(96 * H / W));
      const v = versExterne(vue);
      return M.calculerCle({ fam: v.fam, cx: v.cx, cy: v.cy, h: v.h * Math.min(w, h) / Math.min(w, h), angle: v.angle, c: v.c, largeur: w, hauteur: h }).then((k) => {
        const f = k.brut(); k.liberer();
        const pts = [];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const q = j * w + i; if (f.n[q] < 0 || f.de[q] > 1.5) continue;
          pts.push((i + 0.5) / w * cw, (1 - (j + 0.5) / h) * ch, Math.min(1, 1.5 - f.de[q]));
        }
        return new Float32Array(pts);
      });
    }

    // ---------- voyage ----------
    const I = {                                   // ce que voit le voyage
      get vue() { return vue; }, set vue(v) { vue = v; vue.W = W; vue.H = H; },
      get raccord() { return raccord; }, set raccord(r) { raccord = r; },
      set couleur(e) { couleurVoyage = e; },
      set opacite(o) { if (o !== opacite) { opacite = o; canvas.style.opacity = o >= 1 ? '' : String(o); } },
      instantane: () => M.instantane(Math.round(W / 2), Math.round(H / 2)),
      filaments,
      get W() { return W; }, get H() { return H; }, pv, densCle, demanderCle, oublier, cles, maintenant, emettre, reglages,
      get virtuel() { return horlogeVirtuelle; }, get nettete() { return nettete; }, get PX_MAX() { return PX_MAX; }, cad, cle: (id) => parId.get(id), terminer, versInterne, versExterne, juliaC: () => juliaC, cleVive
    };
    const voyage = FR.voyage ? FR.voyage.creer(I) : null;

    // ---------- contexte graphique repris par le système ----------
    const garde = g.SOCLE && g.SOCLE.gardeGL ? g.SOCLE.gardeGL(canvas, {
      perdu() { perdu = true; pertes++; },
      restaure() {
        for (const k of cles) k.etat = 'abandon';
        cles.length = 0; parId.clear(); vive = null;
        try { K = FR.gl.creer(gl); R = FR.reproj.creer(gl); } catch (e) { incident(e); emettre('avis', { texte: 'Le calcul sur la carte graphique a échoué : ferme et rouvre l\u2019application.' }); return; }
        perdu = false; dernier = 0; enSecours = false;
        Promise.resolve(ebauche(true)).then(() => dessiner());
      }
    }) : null;

    // ---------- API ----------
    const M = {
      pret, get mode() { return mode; }, get reglages() { return Object.assign({}, reglages); }, stats,
      voyage: voyage ? {
        demarrer(o) { anim = null; mode = 'voyage'; for (const k of cles.slice()) if (k.figee && k.affichee !== numImage) oublier(k); voyage.demarrer((o && o.a) || 0); emettre('mode', { mode }); },
        pause() { voyage.pause(true); }, reprendre() { voyage.pause(false); }, basculer() { voyage.pause(!voyage.enPause); },
        arreter() { versExplore(); }, moduler(e) { voyage.moduler(e); },
        get etat() { return voyage.etat(mode === 'voyage'); }, get CHAPITRES() { return voyage.CHAPITRES; }
      } : { demarrer() {}, pause() {}, reprendre() {}, basculer() {}, arreter() {}, moduler() {}, etat: { enCours: false }, CHAPITRES: [] },
      explorer() { versExplore(); },
      vue() { return versExterne(vue); },
      allerA, remonter(o) { return allerA(vue.fam === 'M' ? VUE_M : Object.assign({}, VUE_J, { c: [vue.c.x, vue.c.y] }), o); },
      zoomer(f, x, y) { versExplore(); const k = kpx(); zoomAnime(f, x == null ? W / 2 : x * k, y == null ? H / 2 : y * k, 0.45); },
      deplacer(dx, dy) { versExplore(); const k = kpx(); deplacerPx(dx * k, dy * k); },
      tourner(a) { versExplore(); tournerPx(a, W / 2, H / 2); },
      famille(f) { versExplore(); vue = versInterne(f === 'J' ? Object.assign({}, VUE_J, { c: [juliaC.x, juliaC.y] }) : VUE_M); },
      julia(c) {
        versExplore();
        juliaC = { x: String(c[0]), y: String(c[1]) };
        if (vue.fam !== 'J') vue = versInterne(Object.assign({}, VUE_J, { c: [juliaC.x, juliaC.y] }));
        else vue.c = { x: juliaC.x, y: juliaC.y };
        cStable = maintenant();
      },
      gestes(a) { actifGestes = a !== false; if (!actifGestes) doigts.clear(); },
      surprendre() { return surprendre(); },
      regler(o) {
        let recolorer = false;
        for (const k in o) {
          if (!(k in reglages)) continue;
          if ((k === 'densite' || k === 'relief' || k === 'filigrane') && o[k] !== reglages[k]) recolorer = true;
          reglages[k] = o[k];
        }
        if ('matiere' in o || 'couleurs' in o) couleurEtat = FR.couleur.etat(reglages.matiere, reglages.couleurs);
        if ('qualite' in o) { qual = o.qualite === 'auto' ? (tactile ? 'normal' : 'beau') : o.qualite; creerJuge(); defInutile = false; cad.sales = 3; dimensionner(); }
        if (recolorer) recolorerTout();
        if (hudEl && !reglages.hud) hudEl.style.display = 'none';
      },
      vignette(v, w, h) { return rendreHorsEcran(v, Math.round(w), Math.round(h), 1); },
      photo(o) {
        const w = Math.min((o && o.largeur) || 2400, gl.getParameter(gl.MAX_TEXTURE_SIZE) / 2), h = Math.round(w * H / W);
        return rendreHorsEcran(versExterne(vue), Math.round(w), h, 1).then((c) => new Promise((ok) => c.toBlob(ok, 'image/png')));
      },
      instantane(w, h) {
        w = w || W; h = h || H;
        dessiner();
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(canvas, 0, 0, w, h);
        return c;
      },
      calculerCle(s) {
        const v = versInterne({ fam: s.fam, cx: s.cx, cy: s.cy, h: s.h, angle: s.angle, c: s.c });
        const w = s.largeur || W, hh = s.hauteur || H;
        const k = demanderCle({ fam: v.fam, x: v.x, y: v.y, b: v.b, c: v.c, angle: v.angle, px: s.h / Math.min(w, hh), W: w, H: hh,
          raison: 'essai', prio: -4e9, maxIt: s.maxIt });
        return terminer([k]).then(() => ({ texture: k.tc, largeur: w, hauteur: hh, stats: Object.assign({ ms: k.tPret - k.cree }, k.stats),
          brut: () => K.lireBrut(k.gk), cle: k, liberer: () => oublier(k) }));
      },
      diagnostic: releve,
      sur(n, f) { (ecouteurs[n] = ecouteurs[n] || []).push(f); },
      hors(n, f) { ecouteurs[n] = (ecouteurs[n] || []).filter((x) => x !== f); },
      detruire() { detruit = true; if (garde) garde.detruire(); if (juge) juge.detruire(); for (const k of cles.slice()) oublier(k); if (hudEl) hudEl.remove(); },
      // essais (banc) : horloge virtuelle, pas à pas, calcul forcé de tout ce qui est demandé
      _essai: {
        horloge(v) { horlogeVirtuelle = !!v; tVirtuel = performance.now(); dernier = 0; },
        async pas(dt, sansCalcul) {
          tVirtuel += dt * 1000;
          avancer(dt);
          if (!sansCalcul) await terminer(cles.filter((k) => k.etat !== 'pret' && (k.raison !== 'voyage' || (voyage && voyage.necessaire(k)))));
          dernier = tVirtuel;
          dessiner();
        },
        mesurerAffichage(n) {                     // temps de l'affichage seul (synchronisé), en ms par image
          const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const t0 = performance.now();
          for (let i = 0; i < (n || 10); i++) { dessiner(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
          return (performance.now() - t0) / (n || 10);
        },
        get opacite() { return opacite; },
        get K() { return K; }, get cles() { return cles; }, get vue() { return vue; }, set vue(v) { vue = versInterne(v); },
        get raccord() { return raccord; }, couches, terminer, rendreHorsEcran, get budget() { return cad.parImage; }, cad, garde, get voyage() { return voyage; }
      }
    };

    async function surprendre() {
      versExplore();
      // pilote : quelques pas de ×4 dans des champs 128×128 calculés sur le GPU, puis un vol jusqu'au point choisi
      let v = versExterne(vue), pas = 5 + Math.floor(Math.random() * 12);   // de ×1 000 à ×4 milliards
      const hasard = Math.random;
      for (let i = 0; i < pas; i++) {
        const r = await M.calculerCle({ fam: v.fam, cx: v.cx, cy: v.cy, h: v.h, angle: 0, c: v.c, largeur: 128, hauteur: 128 });
        const f = r.brut(); f.W = 128; f.H = 128;
        const b = FR.pilote.choisir(f, { R: 16, hasard, alea: 0.25 });
        r.liberer();
        if (!b) break;
        const vi = versInterne(v), p = v.h / 128;
        vi.x = hp().ajouter(vi.x, vi.b, (b.x + 0.5 - 64) * p); vi.y = hp().ajouter(vi.y, vi.b, (b.y + 0.5 - 64) * p);
        vi.h = v.h / 4; reBits(vi);
        v = versExterne(vi);
      }
      return allerA(v);
    }

    // à l'ouverture, on entre dans le voyage au moment où la graine se met à grossir (les 5 premières secondes ne servent qu'à la boucle)
    if (opts.voyage !== false && voyage) M.voyage.demarrer({ a: opts.depart == null ? 5 : opts.depart });
    ebauche(true);                                // la première image : une ébauche calculée tout de suite (< 0,2 s)
    g.requestAnimationFrame(image);
    return M;
  }

  function moteurVide(msg) {
    const rien = () => {}, p = () => Promise.resolve(null);
    return { pret: Promise.resolve(), mode: 'explorer', reglages: {}, stats: {}, erreur: msg,
      voyage: { demarrer: rien, pause: rien, reprendre: rien, basculer: rien, arreter: rien, moduler: rien, etat: { enCours: false }, CHAPITRES: [] },
      explorer: rien, vue: () => null, allerA: p, remonter: p, zoomer: rien, deplacer: rien, tourner: rien, famille: rien, julia: rien,
      gestes: rien, surprendre: p, regler: rien, vignette: p, photo: p, instantane: () => document.createElement('canvas'), calculerCle: p,
      sur: rien, hors: rien, detruire: rien };
  }

  FR.creerMoteur = creerMoteur;
})(window);
