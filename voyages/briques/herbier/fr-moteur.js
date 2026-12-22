/* L'Herbier de l'infini — fr-moteur.js : FR.creerMoteur(canvas, options) → M (voir CONTRAT.md).
   Assemble l'orbite (fr-orbite), le calcul des images-clés (fr-gl), la couleur (fr-couleur), l'affichage (fr-reprojection),
   le pilote et le voyage. Ordonnance le calcul des clés : orbite (travailleur) → pré-passe 1/8 (itérations utiles, lue sans
   attente) → calcul par bandes, dans un budget par image qui s'ajuste au temps réel des images → coloration → affichage en
   fondu. L'affichage ne calcule jamais la fractale. */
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
    try { K = FR.gl.creer(gl); R = FR.reproj.creer(gl); } catch (e) {
      console.error(e); setTimeout(() => opts.surErreur && opts.surErreur('Le calcul sur la carte graphique a échoué.'), 0);
      return moteurVide(String(e));
    }

    // ---------- état ----------
    const reglages = { matiere: opts.matiere || 'herbier', phase: 0, phaseAnimee: false, couleurs: null, densite: 1,
      relief: null, filigrane: null, qualite: opts.qualite || 'auto', vitesse: 1, miroir: 0, drost: false, hud: false };
    let qual = reglages.qualite === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'normal' : 'beau') : reglages.qualite;
    let couleurEtat = FR.couleur.etat(reglages.matiere);
    let couleurVoyage = null;                 // le voyage impose sa couleur (mélanges) tant qu'il tourne
    let W = 2, H = 2, dpr = 1;
    let vue = versInterne(VUE_M);
    let raccord = null;                       // { c0x, c0y, lr, li } pendant un raccord Mandelbrot ⇄ Julia
    let juliaC = { x: '-0.7269', y: '0.1889' };
    let mode = 'explorer';
    const cles = [];                          // toutes les clés vivantes
    const parId = new Map();
    let idSuivant = 1, budget = QUAL[qual].budget, dtLisse = 1 / 60, dernier = 0, horlogeVirtuelle = false, tVirtuel = 0;
    const stats = { msImage: 16.7, ips: 60, msCle: 0, clesEnAvance: 0, profondeur: 0, iterations: 0, precision: 'perturbation', octets: 0 };
    let pretResolu, premiere = false;
    const pret = new Promise((ok) => (pretResolu = ok));
    let anim = null;                          // vol en cours (allerA, zoom animé)
    let derniereVue = 0, derniersStats = 0, actifGestes = true, detruit = false;
    let vive = null, opacite = 1;                          // clé « vive » (Julia dont c bouge : recalculée à chaque image)
    let cStable = 0;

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
    function dimensionner() {
      const r = canvas.getBoundingClientRect(), cw = Math.max(1, r.width || canvas.clientWidth || 390), ch = Math.max(1, r.height || canvas.clientHeight || 844);
      dpr = Math.min(g.devicePixelRatio || 1, QUAL[qual].dpr);
      const k = Math.min(dpr, Math.sqrt(2.4e6 / (cw * ch)));
      const nw = Math.max(2, Math.round(cw * k)), nh = Math.max(2, Math.round(ch * k));
      if (nw !== W || nh !== H) { W = canvas.width = nw; H = canvas.height = nh; vue.W = W; vue.H = H; }
    }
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
    function prepasse(k, synchrone) {
      const w = Math.max(12, Math.round(k.W / 8)), h = Math.max(12, Math.round(k.H / 8));
      k.pre = K.cle({ fam: k.fam, W: w, H: h, px: k.px * k.W / w, angle: k.angle, orb: k.orb, orbB: k.orbB,
        maxIt: Math.min(k.orb.len > 2 ? Math.max(k.orb.len, k.guess) : k.guess * 2, k.guess * 2), nBase: 0, nAdd: k.fam === 'J' ? 1 : 0, couleur: false });
      K.avancer(k.pre, h);
      if (synchrone) { finirPrepasse(k, K.lireBrut(k.pre)); return; }
      k.lecture = K.lireBrutPlusTard(k.pre); k.etat = 'lecture';
    }
    function finirPrepasse(k, f) {
      const s = FR.gl.stats(f, 3);
      k.stats = s;
      const plafond = k.pre.maxIt;
      K.liberer(k.pre); k.pre = null; k.lecture = null;
      let maxIt = Math.round(Math.max(400, s.n995 * 2.5, s.nMax * 1.3));
      // trop de points au plafond : l'orbite et la pré-passe étaient trop courtes, on recommence plus long
      if (s.interieur > 0.002 && s.nMax > plafond * 0.6 && k.guess < 120000 && !k.relance) {
        k.guess = Math.round(k.guess * 3); k.relance = (k.relance || 0) + 1; k.etat = 'attente'; return;
      }
      if (s.interieur > 0 && maxIt < plafond) maxIt = Math.max(maxIt, Math.min(plafond, Math.round(s.nMax * 2)));
      if (k.orb.len < maxIt && !k.orb.echappe) maxIt = Math.min(maxIt, Math.max(k.orb.len - 1, 400));
      k.maxIt = maxIt;
      k.nBase = Math.max(0, Math.floor(s.nMin) - 16);
      k.cout = ((1 - s.interieur) * (s.nMed * 1.4 + 20) + s.interieur * maxIt) || 100;
      k.gk = K.cle({ fam: k.fam, W: k.W, H: k.H, px: k.px, angle: k.angle, orb: k.orb, orbB: k.orbB, maxIt, nBase: k.nBase,
        nAdd: k.fam === 'J' ? 1 : 0, dens: k.dens });
      k.gk.dens = k.dens;
      k.etat = 'calcul'; k.tCalcul = maintenant();
    }
    function colorer(k) {
      K.colorer(k.gk, { densite: reglages.densite, relief: reglages.relief != null ? reglages.relief : 0.65, filigrane: reglages.filigrane != null ? reglages.filigrane : 0.55 });
      k.tc = k.gk.tc; k.etat = 'pret'; k.tPret = maintenant();
      stats.msCle = stats.msCle ? stats.msCle * 0.7 + (k.tPret - k.cree) * 0.3 : k.tPret - k.cree;
      stats.iterations = k.maxIt;
      // les orbites ne servent plus (la clé est calculée) ; on garde l'orbite A pour la sonification
      k.orbNotes = k.orb; k.orb = null; k.orbB = null;
    }
    function recolorerTout() { for (const k of cles) if (k.etat === 'pret' && k.gk) K.colorer(k.gk, { densite: reglages.densite, relief: reglages.relief != null ? reglages.relief : 0.65, filigrane: reglages.filigrane != null ? reglages.filigrane : 0.55 }); }

    // une étape du travail de calcul, dans un budget d'itérations × pixels
    function travailler(budgetIt, forcer) {
      const file = cles.filter((k) => k.etat !== 'pret').sort((a, b) => a.prio - b.prio);
      let orbitesEnCours = file.filter((k) => k.etat === 'orbite').length;
      for (const k of file) {
        if (k.etat === 'attente' && (orbitesEnCours < 3 || forcer)) { lancerOrbites(k, forcer); orbitesEnCours++; }
        if (k.etat === 'orbiteOk') prepasse(k, forcer);
        if (k.etat === 'lecture') { const f = k.lecture.pret(); if (f) finirPrepasse(k, f); }
        if (k.etat === 'calcul' && budgetIt > 0) {
          if (forcer) { K.avancer(k.gk, k.H); colorer(k); continue; }
          const lignes = Math.max(1, Math.floor(budgetIt / (k.W * k.cout)));
          budgetIt -= lignes * k.W * k.cout;
          if (K.avancer(k.gk, lignes)) colorer(k);
        }
      }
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
      const p = pv(vue), d = densCle();
      // une clé prête ou en cours qui couvre l'écran avec assez de finesse ?
      for (const k of cles) {
        if (k.raison !== 'explore' && k.raison !== 'voyage') continue;
        if (k.fam !== vue.fam || (k.fam === 'J' && k.cid !== cId(vue.c))) continue;
        const q = p / k.px;                       // px de clé par px d'écran
        if (q < 0.9 * (k.etat === 'pret' ? 1 : 1) || q > 4 * d) continue;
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
      const d = 0.3;
      const k = demanderCle({ fam: vue.fam, x: vue.x, y: vue.y, b: vue.b, c: vue.c ? { x: vue.c.x, y: vue.c.y } : null, angle: vue.angle,
        px: p / d, W: Math.ceil(W * 1.5 * d), H: Math.ceil(H * 1.5 * d), raison: 'explore', ebauche: true, prio: -2.5e9, dens: d });
      if (forcer) terminer([k]);
      return k;
    }
    // Julia dont c bouge : une clé vive, calculée entière à chaque image, à densité réduite
    function cleVive() {
      const d = Math.min(1, Math.sqrt(budget * 1.0 / (W * H * 220)));
      const dd = Math.max(0.35, Math.min(1, d));
      const p = pv(vue), w = Math.ceil(W * 1.06 * dd), h = Math.ceil(H * 1.06 * dd);
      const cx = Number(vue.c.x), cy = Number(vue.c.y), vx = hp().nombre(vue.x, vue.b), vy = hp().nombre(vue.y, vue.b);
      const it = 600;
      const orbA = FR.orbite.double('J', vx, vy, cx, cy, it), orbB = FR.orbite.double('M', cx, cy, 0, 0, it);
      const k = { fam: 'J', x: vue.x, y: vue.y, b: vue.b, c: { x: vue.c.x, y: vue.c.y }, cid: cId(vue.c), px: p / dd, angle: vue.angle,
        W: w, H: h, raison: 'vive', vive: true, prio: -3e9, etat: 'calcul', dens: dd, num: idSuivant++, cree: maintenant() };
      k.id = 'vive' + k.num;
      k.orb = orbA; k.orbB = orbB; k.maxIt = it; k.nBase = 0;
      k.gk = K.cle({ fam: 'J', W: w, H: h, px: k.px, angle: k.angle, orb: orbA, orbB, maxIt: it, nBase: 0, nAdd: 1, dens: dd });
      k.gk.dens = dd;
      K.avancer(k.gk, h); colorer(k); k.fondu = 1; k.vu = maintenant();
      if (vive) oublier(vive);
      vive = k; cles.push(k); parId.set(k.id, k);
    }

    // ---------- couches affichées ----------
    function couches() {
      const v = vueAffichee();
      const cand = cles.filter((k) => compatible(k, v) && FR.reproj.touche(k, v));
      for (const k of cand) k.pxVue = pxDansVue(k, v);
      cand.sort((a, b) => b.pxVue - a.pxVue || a.num - b.num);    // de la plus grossière à la plus fine
      const p = pv(v);
      // on retire les trop fines (plus de 6× la densité utile : elles n'ajoutent rien à l'œil)
      let liste = cand.filter((k) => p / k.pxVue < 6 * densCle() || k === vive);
      // tout ce qui est sous une clé pleinement opaque qui couvre l'écran est caché
      let base = 0;
      for (let i = liste.length - 1; i >= 0; i--) if ((liste[i].fondu >= 1) && FR.reproj.couvre(liste[i], v, 4)) { base = i; break; }
      liste = liste.slice(base);
      if (liste.length > FR.reproj.NC) liste = [liste[0]].concat(liste.slice(-(FR.reproj.NC - 1)));   // la base et les plus fines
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
      if (document.hidden && !horlogeVirtuelle) { dernier = 0; return; }
      const now = horlogeVirtuelle ? tVirtuel : t;
      let dt = dernier ? Math.min(0.1, (now - dernier) / 1000) : 1 / 60;
      dernier = now;
      if (!horlogeVirtuelle) {
        dtLisse += (dt - dtLisse) * 0.08;
        // budget de calcul : il baisse dès que les images ralentissent, remonte doucement sinon
        if (dt > 1 / 40) budget *= 0.85; else if (dtLisse < 1 / 52) budget *= 1.04;
        budget = Math.max(1.5e5, Math.min(4e8, budget));
      }
      avancer(dt);
      dessiner();
    }
    function avancer(dt) {
      if (mode === 'voyage' && voyage) voyage.avancer(dt);
      else if (anim) anim(dt);
      if (reglages.phaseAnimee) reglages.phase = (reglages.phase + dt * 0.01) % 1;
      reBits(vue);
      if (mode === 'voyage' && voyage) { voyage.planifier(); if (!vue.vive && voyage.opacite > 0) ebauche(); }
      else if (vue.fam === 'J' && maintenant() - cStable < 250) cleVive();
      else planExploration();
      if (!horlogeVirtuelle) travailler(budget, false);
      // ménage : clés inutiles depuis 3 s (hors voyage à venir), ou mémoire au-delà du plafond
      const now = maintenant(), plafond = 150e6;
      for (const k of cles.slice()) {
        if (k === vive) continue;
        const vieux = now - Math.max(k.vu || 0, k.tPret || k.cree) > 3000;
        if (k.raison === 'voyage' ? voyage && voyage.perimee(k) : (vieux && k.etat === 'pret')) oublier(k);
      }
      const age = (k) => Math.max(k.vu || 0, k.tPret || 0, k.cree || 0);   // une clé neuve, pas encore affichée, est jeune
      while (K.octets > plafond) {
        const v = cles.filter((k) => k.etat === 'pret' && k !== vive && !(now - (k.vu || -1e9) < 100) && !(k.raison === 'voyage' && voyage && voyage.aVenir(k))).sort((a, b) => age(a) - age(b))[0];
        if (!v || now - age(v) < 500) break; oublier(v);
      }
    }
    function dessiner() {
      const now = maintenant();
      if (opacite <= 0 && mode === 'voyage') { if (now - derniersStats > 500) { derniersStats = now; emettre('stats', stats); } return; }
      const L = couches();
      const liste = [];
      for (const k of L) {
        if (!k.vuPremier) k.vuPremier = now;
        k.vu = now;
        k.fondu = k.vive ? 1 : Math.min(1, (now - k.vuPremier) / 350) * (k.fonduForce == null ? 1 : k.fonduForce);
        liste.push({ cle: k, fondu: k.fondu });
      }
      // jamais de trou : si aucune couche pleinement opaque ne couvre l'écran, la plus fine qui le couvre s'affiche entière
      const va = vueAffichee();
      if (!liste.some((c) => c.fondu >= 1 && FR.reproj.couvre(c.cle, va, 0))) {
        for (let i = liste.length - 1; i >= 0; i--) if (FR.reproj.couvre(liste[i].cle, va, 0)) { liste[i].fondu = 1; liste[i].cle.fondu = 1; liste[i].cle.vuPremier = now - 400; break; }
      }
      const e = Object.assign({}, couleurVoyage || couleurEtat);
      e.phase = (e.phase || 0) + reglages.phase;
      R.dessiner(vueAffichee(), liste, e, { miroir: reglages.miroir, eclat: voyage && mode === 'voyage' ? voyage.eclat : 1 });
      if (!premiere && liste.length) { premiere = true; pretResolu(); }
      // statistiques
      stats.msImage = dtLisse * 1000; stats.ips = 1 / dtLisse; stats.profondeur = Math.log10(vue.h); stats.octets = K.octets;
      stats.couches = liste.length;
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
        hudEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;font:11px/1.35 ui-monospace,monospace;color:#e8f0ea;background:rgba(0,0,0,.45);padding:4px 7px;border-radius:6px;pointer-events:none;white-space:pre';
        document.body.appendChild(hudEl);
      }
      hudEl.style.display = reglages.hud ? '' : 'none';
      hudEl.textContent = `image ${stats.msImage.toFixed(1)} ms · ${stats.ips.toFixed(0)} i/s\nclé ${Math.round(stats.msCle)} ms · ${stats.couches} couches · ${(stats.octets / 1048576).toFixed(0)} Mo\nprofondeur 1e${stats.profondeur.toFixed(1)} · itérations ${stats.iterations}\n${W}×${H} · budget ${(budget / 1e6).toFixed(1)} M`;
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
    function versExplore() { if (mode !== 'explorer') { if (voyage) voyage.quitter(); mode = 'explorer'; couleurVoyage = null; raccord = null; vue.vive = false; emettre('mode', { mode }); } }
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
      get virtuel() { return horlogeVirtuelle; }, terminer, versInterne, versExterne, juliaC: () => juliaC, cleVive
    };
    const voyage = FR.voyage ? FR.voyage.creer(I) : null;

    // ---------- API ----------
    const M = {
      pret, get mode() { return mode; }, get reglages() { return Object.assign({}, reglages); }, stats,
      voyage: voyage ? {
        demarrer(o) { anim = null; mode = 'voyage'; voyage.demarrer((o && o.a) || 0); emettre('mode', { mode }); },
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
        if ('qualite' in o) { qual = o.qualite === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'normal' : 'beau') : o.qualite; dimensionner(); }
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
      sur(n, f) { (ecouteurs[n] = ecouteurs[n] || []).push(f); },
      hors(n, f) { ecouteurs[n] = (ecouteurs[n] || []).filter((x) => x !== f); },
      detruire() { detruit = true; for (const k of cles.slice()) oublier(k); if (hudEl) hudEl.remove(); },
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
        get raccord() { return raccord; }, couches, terminer, rendreHorsEcran, get budget() { return budget; }, set budget(v) { budget = v; }, get voyage() { return voyage; }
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

    if (opts.voyage !== false && voyage) M.voyage.demarrer({ a: 0 });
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
