/* Voyages — briques/houle · HOULE_NOYAU : le noyau de houle, synchrone, sans DOM (worker, page ou Node)
 *
 *   const N = HOULE_NOYAU(HOULE_WASM, HOULE_REPLI);   // module en base64 (houle-wasm.js) et repli wasm2js (houle-repli.js)
 *   N.coeur                                           // 'wasm' ou 'js'
 *   const s = N.creer({ fond, ... })                  // fond.ny === 1 : bassin 1D (canal) ; voir CONTRAT.md § 2
 *   s.pas(dt)  s.etat  s.cretes()  s.mesure()  s.batteur(b)  s.exporter()  s.restaurer(e)
 *   N.celerite(k, h, alpha) N.nombreDOnde(omega, h, alpha)   // relation de dispersion du modèle (Green-Naghdi, α)
 *   N.solitaire(H, d)                                  // { kappa, c } de l'onde solitaire exacte du modèle (α = 1)
 *
 * Chaque instance a son propre module (sa mémoire) : plusieurs simulations peuvent vivre ensemble.
 * Aucune dépendance. Écrit pour Voyages (dépôt GPL-3.0).
 */
/* exported HOULE_NOYAU */
// eslint-disable-next-line no-unused-vars
function HOULE_NOYAU(wasmB64, repli) {
  'use strict';
  const G = 9.81;
  const P = { g: 0, alpha: 1, gammaI: 2, gammaF: 3, hDisp: 4, hSec: 5, kpEps: 6, cfl: 7, dispersion: 8, deferlement: 9, manning: 10,
    niveau: 11, bordG: 12, bordD: 13, relaxL: 14, absL: 15, relaxTaux: 16, temps: 17, ecumeVie: 18, ecumeGain: 19, hRun: 20,
    limiteur: 21, termesFond: 22, dtMax: 23, sechage: 24, ordre: 25, vMax: 26, penteMax: 27, batteurBord: 28, relaxExp: 29 };
  const ST = { sousPas: 0, dt: 1, runup: 2, runupMax: 3, rivageX: 4, volume: 5, energieDef: 6, vMax: 7, nbDef: 8 };
  const GEN = { rien: 0, composantes: 1, solitaire: 2, ondeN: 3, impulsion: 4 };
  const MATIERES = [
    { nom: 'sable', manning: 0.022, repos: 32 }, { nom: 'roche', manning: 0.035, repos: 70 }, { nom: 'corail', manning: 0.04, repos: 75 },
    { nom: 'galets', manning: 0.03, repos: 38 }, { nom: 'vase', manning: 0.02, repos: 15 }, { nom: 'herbier', manning: 0.045, repos: 30 },
    { nom: 'béton', manning: 0.013, repos: 90 }, { nom: 'sable mobile', manning: 0.022, repos: 30 }];

  /* ── le module : wasm s'il se compile, sinon le repli produit par wasm2js (mêmes calculs) ── */
  let module = null, coeur = 'js';
  try {
    if (wasmB64 && typeof WebAssembly === 'object') {
      const bin = typeof atob === 'function' ? atob(wasmB64) : Buffer.from(wasmB64, 'base64').toString('binary');
      const octets = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
      module = new WebAssembly.Module(octets);
      coeur = 'wasm';
    }
  } catch (e) { module = null; coeur = 'js'; }
  if (!module && typeof repli !== 'function') throw new Error('houle : ni WebAssembly ni repli');
  const instancier = () => (module ? new WebAssembly.Instance(module, {}).exports : repli());

  /* relation de dispersion linéaire du modèle : ω² = g h k² (1 + (α−1)(kh)²/3) / (1 + α(kh)²/3) */
  function omega(k, h, alpha) {
    const a = alpha === undefined ? 1.159 : alpha, kh2 = (k * h) * (k * h);
    return Math.sqrt(G * h * k * k * (1 + (a - 1) * kh2 / 3) / (1 + a * kh2 / 3));
  }
  function nombreDOnde(w, h, alpha) {
    let k = w / Math.sqrt(G * h);
    for (let it = 0; it < 60; it++) {
      const f = omega(k, h, alpha) - w, d = (omega(k * 1.000001, h, alpha) - omega(k, h, alpha)) / (k * 0.000001);
      const k2 = k - f / d;
      if (!(k2 > 0)) { k *= 0.5; continue; }
      if (Math.abs(k2 - k) < 1e-13 * k) { k = k2; break; }
      k = k2;
    }
    return k;
  }
  const celerite = (k, h, alpha) => omega(k, h, alpha) / k;
  /* onde solitaire exacte de Green-Naghdi (Serre) : ζ = H sech²(κ(x − ct)), c = √(g(d + H)), κ = √(3H / (4d²(d + H))) */
  const solitaire = (H, d) => ({ kappa: Math.sqrt(3 * H / (4 * d * d * (d + H))), c: Math.sqrt(G * (d + H)) });

  /* famille de déferlement par le nombre d'Iribarren calculé avec la hauteur locale au déferlement (ξ_b, Battjes 1974) :
   * déversant sous 0,4, plongeant de 0,4 à 2, frontal (gonflant) au-delà */
  const rad = (d) => ((d || 0) * Math.PI) / 180;
  const famillePour = (xib) => (xib < 0.4 ? 'deversant' : xib < 2 ? 'plongeant' : 'gonflant');

  /* ── un générateur pseudo-aléatoire déterministe (Mulberry32, comme le reçu) ── */
  function hasard(graine) {
    let a = graine >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ═════════════ bassin 1D ═════════════ */
  function creer1D(cfg) {
    const X = instancier();
    const f = cfg.fond;
    const n = f.nx, dx = f.dx;
    if (!X.h1_init(n, dx)) throw new Error('houle : mémoire insuffisante');
    let vues = null, pP = 0, pS = 0;
    const lier = () => {
      const buf = X.memory.buffer;
      const v = (k) => new Float64Array(buf, X.h1_ptr(k), n);
      vues = { b: v(0), h: v(1), q: v(2), u: v(3), ecume: v(4), deferle: v(5), mouille: v(6), etaMax: v(7), manning: v(8), masque: v(9), dzdt: v(10), age: v(11) };
      pP = new Float64Array(buf, X.param_ptr(), 32);
      pS = new Float64Array(buf, X.stat_ptr(), 16);
    };
    lier();
    const param = (nom, val) => { if (val !== undefined) X.houle_param(P[nom], val, 1); return X.houle_param(P[nom], 0, 0); };
    // paramètres : défauts du C, puis ceux de cfg ; échelles réglées sur la profondeur de référence
    const zmin = f.z.reduce((a, b) => Math.min(a, b), Infinity);
    const niveau = (f.niveau || 0) + (cfg.maree || 0);
    const href = Math.max(0.01, niveau - zmin);
    param('niveau', niveau);
    param('kpEps', cfg.kpEps !== undefined ? cfg.kpEps : 1e-4 * href);
    param('hDisp', cfg.hDisp !== undefined ? cfg.hDisp : 0.04 * href);
    param('hRun', cfg.hRun !== undefined ? cfg.hRun : 1e-4 * href);
    param('hSec', 1e-6 * Math.max(1, href));
    param('relaxTaux', 12 * Math.sqrt(G / href));
    param('dtMax', cfg.dtMax || 0.05);
    param('dispersion', cfg.dispersion === false ? 0 : 1);
    param('deferlement', cfg.deferlement === false ? 0 : 1);
    if (cfg.alpha !== undefined) param('alpha', cfg.alpha);
    if (cfg.gammaI !== undefined) param('gammaI', cfg.gammaI);
    if (cfg.gammaF !== undefined) param('gammaF', cfg.gammaF);
    if (cfg.cfl !== undefined) param('cfl', cfg.cfl);
    if (cfg.limiteur !== undefined) param('limiteur', cfg.limiteur);
    if (cfg.ordre !== undefined) param('ordre', cfg.ordre);
    if (cfg.termesFond !== undefined) param('termesFond', cfg.termesFond ? 1 : 0);
    param('ecumeVie', cfg.ecumeVie || Math.max(3, 4 * Math.sqrt(href)));
    // zone du batteur (relaxation) : par défaut 5 profondeurs, au plus 15 % du canal ; 0 = batteur au bord seul (moins fidèle)
    // (une zone plus courte que 4 profondeurs affaiblit l'onde lancée : on la rallonge, sauf 0 = batteur au bord demandé)
    { const d0 = Math.max(0.05, niveau - f.z[0]), zb = cfg.zoneBatteur;
      param('relaxL', zb === 0 ? 0 : Math.min(0.15 * n * dx, Math.max(zb || 0, (zb ? 4 : 5) * d0))); }
    param('absL', cfg.zoneAbsorbante || 0);
    for (let i = 0; i < n; i++) {
      vues.b[i] = f.z[i];
      const m = f.mat ? f.mat[i] : 0;
      vues.manning[i] = cfg.manning !== undefined ? cfg.manning : (MATIERES[m] || MATIERES[0]).manning * (cfg.frottement === undefined ? 1 : cfg.frottement);
    }
    X.h1_repos();
    const alpha = param('alpha');
    let hBatteur = Math.max(0.01, niveau - f.z[0]);
    let batteurCfg = null;

    function batteur(b) {
      batteurCfg = b ? Object.assign({}, b) : null;
      const t0 = param('temps');
      const L = param('relaxL');
      const d = hBatteur;
      if (!b) { X.gen_regler(GEN.rien, 0, 0, 0, 0, 0, d, 1, t0, 1, 0); return; }
      if (b.type === 'houle' || b.type === 'groupe') {
        const comps = [];
        if (b.type === 'houle' && (b.regularite === undefined || b.regularite >= 1)) {
          const w = 2 * Math.PI / b.T;
          comps.push([b.H / 2, nombreDOnde(w, d, alpha), w, 0]);
        } else {
          // spectre JONSWAP (γ = 3,3) sur 64 composantes ; groupe focalisé : phases calées sur (xFoyer, tFoyer) (NewWave)
          const r = hasard(b.graine || 7), wp = 2 * Math.PI / b.T, nc = 64, comp = [];
          let somme = 0;
          for (let j = 0; j < nc; j++) {
            const w = wp * (0.6 + 1.6 * (j + 0.5) / nc), sig = w <= wp ? 0.07 : 0.09;
            const S = Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * Math.pow(3.3, Math.exp(-Math.pow(w - wp, 2) / (2 * sig * sig * wp * wp)));
            comp.push([S, w]); somme += S;
          }
          for (const [S, w] of comp) {
            const k = nombreDOnde(w, d, alpha);
            let a, ph;
            if (b.type === 'groupe') { a = (b.H / 2) * S / somme * 2; ph = -(k * (b.xFoyer || 0)) + w * ((b.tFoyer || 20)); }
            else { a = b.H / 2 * Math.sqrt(2 * S / somme) * 0.7071; ph = 2 * Math.PI * r(); }
            comps.push([a, k, w, ph]);
          }
          if (b.type === 'houle' && b.regularite > 0) {
            // mélange : une part de houle régulière
            const w = wp; comps.forEach((c) => { c[0] *= Math.sqrt(1 - b.regularite); });
            comps.push([b.H / 2 * Math.sqrt(b.regularite), nombreDOnde(w, d, alpha), w, 0]);
          }
        }
        comps.slice(0, 96).forEach((c, i) => X.gen_comp(i, c[0], c[1], c[2], c[3]));
        X.gen_regler(GEN.composantes, Math.min(96, comps.length), b.H, 0, 0, 0, d, 1, t0, 1, b.rampe !== undefined ? b.rampe : 2 * b.T);
      } else if (b.type === 'solitaire' || b.type === 'onde-N') {
        const s = solitaire(b.H, d);
        const x0 = -(4 / s.kappa);   // commence derrière le batteur : entre par le bord (et la zone de relaxation s'il y en a une)
        X.gen_regler(b.type === 'solitaire' ? GEN.solitaire : GEN.ondeN, 0, b.H, x0, s.c, s.kappa, d, b.retrait === false ? 1 : -1, t0, 1, 0);
      } else if (b.type === 'impulsion') {
        const c = Math.sqrt(G * d), l = 0.35 * c * (b.duree || 2);
        X.gen_regler(GEN.impulsion, 0, b.H, -3 * l, c, 0, d, 1, t0, b.duree || 2, 0);
      } else if (b.type === 'soulevement') {
        X.gen_regler(GEN.rien, 0, 0, 0, 0, 0, d, 1, t0, 1, 0);
        X.sou_regler(b.x - b.largeur / 2, b.x + b.largeur / 2, b.bord || b.largeur * 0.1, b.hauteur, b.duree || 1);
      }
    }

    /* conditions initiales : onde solitaire posée dans le canal (bancs d'essai, « l'onde de Russell ») */
    function poserSolitaire(H, x0, sens) {
      const v = vues, sg = sens === -1 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const d = niveau - v.b[i];
        if (d <= 0) continue;
        const s = solitaire(H, d);
        const x = (i + 0.5) * dx;
        const z = H / Math.pow(Math.cosh(s.kappa * (x - x0)), 2);
        v.h[i] = d + z;
        v.q[i] = sg * s.c * z;   // u = c ζ / (d + ζ) → q = c ζ
      }
    }
    function poserMarche(x0, z1, z2) {   // ressaut (barrage rompu, mascaret) : surface à z1 avant x0, à z2 après, eau immobile
      const v = vues;
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * dx; v.h[i] = Math.max(0, (x < x0 ? z1 : z2) - v.b[i]); v.q[i] = 0; }
    }

    /* crêtes (LAMES, CONTRAT § 3) : en 1D, une crête est un sommet local de la surface entre deux creux */
    let lames = [], prochainId = 1;
    function cretes() {
      const v = vues, out = [];
      const eta = (i) => v.h[i] + v.b[i];
      const seuil = 0.02 * href;
      const L0 = (T) => G * T * T / (2 * Math.PI);
      const T = batteurCfg && batteurCfg.T ? batteurCfg.T : 2 * Math.PI * Math.sqrt(href / G) * 4;
      for (let i = 2; i < n - 2; i++) {
        if (v.h[i] <= param('hRun')) break;
        const e = eta(i);
        if (!(e >= eta(i - 1) && e > eta(i + 1) && e - niveau > seuil)) continue;
        // creux devant (vers la droite, la plage) et derrière : H = crête − moyenne des deux creux les plus proches
        let a = i, c = i;
        while (a > 0 && eta(a - 1) <= eta(a)) a--;
        while (c < n - 1 && v.h[c + 1] > param('hRun') && eta(c + 1) <= eta(c)) c++;
        const H = e - Math.min(eta(a), eta(c));
        if (H < seuil) continue;
        const d = Math.max(1e-3, niveau - v.b[i]);
        const j1 = Math.min(n - 1, i + Math.max(2, Math.round(d / dx)));
        const beta = Math.atan2(v.b[j1] - v.b[i], (j1 - i) * dx);
        const xi = Math.tan(Math.max(1e-4, beta)) / Math.sqrt(Math.max(1e-6, H / L0(T)));
        let def = 0, age = 0, energie = 0;
        for (let k = a; k <= c; k++) if (v.deferle[k] > 0.5) { def = 1; age = Math.max(age, v.age[k]); energie += v.dzdt[k] * v.h[k] * G * dx; }
        const famille = !def ? (H / d > 0.6 ? 'gonflant' : 'sage') : famillePour(xi);
        // identité : la lame la plus proche de l'envoi précédent
        let id = 0, best = 3 * dx + Math.sqrt(G * d) * 0.5, avant = null;
        for (const l of lames) { const dd = Math.abs(l.points[0].x - (i + 0.5) * dx); if (dd < best) { best = dd; id = l.id; avant = l; } }
        if (!id) id = prochainId++;
        // la famille se décide au début du déferlement et ne change plus (le ressaut qui suit garde son nom d'origine)
        const fam = def ? (avant && avant.age >= 0 ? avant.famille : famille) : (famille === 'gonflant' ? 'gonflant' : 'sage');
        const xiGarde = def && avant && avant.age >= 0 ? avant.xi : xi;
        out.push({ id, famille: fam, xi: xiGarde, age: def ? age : -1,
          points: [{ x: (i + 0.5) * dx, y: 0, dirX: v.u[i] >= 0 ? 1 : -1, dirY: 0, H, h: d, beta, c: Math.sqrt(G * (d + H)), age: def ? age : -1, peel: 0, energie }] });
      }
      lames = out;
      return out;
    }

    function mesure() {
      return { t: param('temps'), volume: pS[ST.volume], runup: pS[ST.runup], runupMax: pS[ST.runupMax], rivageX: pS[ST.rivageX],
        energieDeferlement: pS[ST.energieDef], vMax: pS[ST.vMax], deferlants: pS[ST.nbDef], sousPas: pS[ST.sousPas], coeur };
    }

    const champsNoms = ['b', 'h', 'q', 'ecume', 'deferle', 'mouille', 'etaMax', 'age'];
    function exporter() {
      X.etat_lire();
      const eb = new Float64Array(X.memory.buffer, X.etat_ptr(), 64 + 4 * 96).slice();
      const t = {};
      champsNoms.forEach((k) => { t[k] = vues[k].slice(); });
      return { type: 'houle-1d', n, dx, params: pP.slice(), scal: eb, tab: t, batteur: batteurCfg };
    }
    function restaurer(e) {
      if (e.n !== n) throw new Error('houle : état d’une autre grille');
      pP.set(e.params);
      new Float64Array(X.memory.buffer, X.etat_ptr(), 64 + 4 * 96).set(e.scal);
      X.etat_ecrire();
      champsNoms.forEach((k) => vues[k].set(e.tab[k]));
      batteurCfg = e.batteur;
      for (let i = 0; i < n; i++) vues.u[i] = vues.h[i] > 1e-6 ? vues.q[i] / vues.h[i] : 0;
    }

    /* ── fenêtre de particules (FLIP 2D) au déferlement : CONTRAT § 2 ter ── */
    let fen = null;
    /* 'auto' (ou { auto: true, qualite }) : la fenêtre se place d'elle-même devant chaque vague qui arrive, là où elle va
     * casser (hauteur prévue par la loi de Green jusqu'à H = 0,8 h), et s'ouvre avant que la crête n'y entre */
    let fenAuto = null, tAuto = 0, fenOuverte = 0, fenVu = 0;
    function fenetre(o) {
      if (!o) { if (X.f2_fin) X.f2_fin(); fen = null; fenAuto = null; return null; }
      if (typeof X.f2_init !== 'function') return null;   // repli JS : pas de fenêtre (les profils dessinent la lame)
      if (o === 'auto' || o.auto) {
        fenAuto = o === 'auto' ? {} : Object.assign({}, o); tAuto = -1;
        if (X.f2_fin) X.f2_fin(); fen = null;
        surveiller(true);
        return fen || { auto: true, enAttente: true };
      }
      return placer(o);
    }
    /* prévision du déferlement de la crête la plus haute qui avance vers la plage.
     * Houle : loi de Green jusqu'à H = 0,78 h. Onde isolée (solitaire, onde en N, impulsion, soulèvement) : elle casse bien
     * plus près du bord, H_b/h_b = 0,841 exp(6,421 S0), S0 = 1,521 s / √(H/h) (Grilli, Svendsen et Subramanya 1997). */
    function prevoir() {
      const v = vues, ls = cretes().filter((l) => l.points[0].dirX > 0);
      let best = null;
      // une vague encore entière (profondeur au moins 1,5 H), pas la langue d'eau qui remonte la plage
      for (const l of ls) { const p = l.points[0]; if (p.H > 0.03 * href && p.h > 1.5 * p.H && (!best || p.H > best.H)) best = p; }
      if (!best) return null;
      let rivage = n - 1;
      for (let i = Math.floor(best.x / dx); i < n; i++) if (niveau - v.b[i] <= 0) { rivage = i; break; }
      const xr = (rivage + 0.5) * dx;
      const isolee = !batteurCfg || ['solitaire', 'onde-N', 'impulsion', 'soulevement'].includes(batteurCfg.type);
      let kap = 0.78;
      if (isolee) {
        // pente moyenne entre la profondeur H et le rivage
        let ia = rivage; while (ia > 0 && niveau - v.b[ia] < best.H) ia--;
        const pente = Math.max(1e-3, best.H / Math.max(dx, xr - (ia + 0.5) * dx));
        const S0 = 1.521 * pente / Math.sqrt(Math.max(1e-4, best.H / best.h));
        kap = S0 < 0.37 ? Math.min(3, 0.841 * Math.exp(6.421 * S0)) : 3;   // au-delà de 0,37 : elle ne casse pas, elle monte (nappe)
      }
      let hb = isolee ? best.H * Math.pow(best.h, 0.25) : Math.pow(best.H * Math.pow(best.h, 0.25) / kap, 0.8);
      if (isolee) { // H(h) = H_c (h_c/h)^¼ = κ h  →  h^(5/4) = H_c h_c^¼ / κ
        hb = Math.pow(best.H * Math.pow(best.h, 0.25) / kap, 0.8);
      }
      if (hb > best.h) hb = best.h;
      let ib = -1;
      for (let i = Math.max(0, Math.floor(best.x / dx)); i < n; i++) if (niveau - v.b[i] <= hb) { ib = i; break; }
      if (ib < 0) return null;
      return { xc: best.x, Hc: best.H, hc: best.h, c: best.c, xb: (ib + 0.5) * dx, hb, Hb: kap * hb, xr, isolee };
    }
    function surveiller(force) {
      if (!fenAuto) return;
      const t = param('temps');
      if (!force && t - tAuto < 0.2) return;
      tAuto = t;
      const pr = prevoir();
      // la vague a fini de monter et de redescendre, aucune autre n'arrive : on ferme (le canal repart à vitesse normale)
      if (fen && t - fenVu > (fenAuto.garde || 7)) { X.f2_fin(); fen = null; }
      if (!pr) return;
      if (fen && pr.xb > fen.x0 && pr.xb < fen.x1) fenVu = t;
      // déjà ouverte et la casse prévue tombe dedans : on garde (houle régulière : toutes les vagues cassent au même endroit)
      if (fen && pr.xb > fen.x0 + 0.15 * (fen.x1 - fen.x0) && pr.xb < fen.x1) return;
      if (fen && (t - fenOuverte < 4 || pr.Hc < 0.5 * (fen.Hc || 0))) return;   // laisser finir la vague en cours ; ignorer les petites
      const v = vues, xr = pr.xr;
      // début : là où la face commence à se redresser (profondeur ~ 2 h_b, au plus celle de la crête), avec de l'eau devant la couture
      const dDeb = Math.min(pr.hc, Math.max(2 * pr.hb, 0.8 * pr.Hc));
      let ia = Math.floor(pr.xb / dx); while (ia > 0 && niveau - v.b[ia] < dDeb) ia--;
      let x0 = (ia + 0.5) * dx - pr.hb;
      // fin : le rivage plus la nappe qui remonte (au moins 40 % de la partie mouillée de la fenêtre)
      let x1 = Math.min(n * dx - dx, xr + Math.max(0.5 * (xr - x0), 4 * pr.Hc));
      if (x1 - x0 < Math.max(4 * pr.Hc, 2 * href)) x0 = x1 - Math.max(4 * pr.Hc, 2 * href);
      x0 = Math.max(param('relaxL') + dx, x0);
      if (x0 - pr.xc > pr.c * 2.5) return;          // la crête est encore loin : on attend
      if (pr.xc > x0 - 2 * pr.hc) x0 = Math.max(param('relaxL') + dx, pr.xc - 2 * pr.hc);   // déjà entrée : on la prend avec de l'eau derrière
      placer(Object.assign({ qualite: 'moyenne' }, fenAuto, { x0, x1, H: Math.max(pr.Hc, 0.6 * pr.Hb) }));
      if (fen) fen.Hc = pr.Hc;
      fenOuverte = t; fenVu = t;
    }
    function placer(o) {
      const qual = { haute: 14, moyenne: 10, eco: 7 }[o.qualite || 'moyenne'] || 10;
      const v = vues;
      let x0, x1, H = o.H;
      if (!H) { // hauteur de vague : batteur, sinon la plus haute crête vue
        H = batteurCfg && batteurCfg.H ? batteurCfg.H : 0;
        for (let i = 0; i < n; i++) if (v.h[i] > 1e-4) H = Math.max(H, v.h[i] + v.b[i] - niveau);
        H = Math.max(H, 0.05 * href);
      }
      let rivage = n - 1;
      for (let i = Math.floor(param('relaxL') / dx); i < n; i++) if (niveau - v.b[i] <= 0) { rivage = i; break; }
      const xr = (rivage + 0.5) * dx;
      if (o.x0 !== undefined) { x0 = o.x0; x1 = o.x1; }
      else {
        // du fond de 2,2 H (la vague y est encore entière) jusqu'au-delà du rivage, de quoi laisser monter la nappe
        let ia = rivage; while (ia > 0 && niveau - v.b[ia] < 1.8 * H) ia--;
        x0 = (ia + 0.5) * dx; x1 = Math.min(n * dx, xr + Math.max(0.5 * H / Math.max(0.01, (niveau - v.b[ia]) / Math.max(dx, xr - x0)), 0.25 * (xr - x0)));
        const lmax = o.longueurMax || 14 * 2.2 * H;   // au plus ~30 hauteurs de vague : au-delà, trop de particules
        if (x1 - x0 > lmax) x0 = x1 - lmax;
        x0 = Math.max(x0, param('relaxL') + dx);
      }
      let zmin = Infinity; for (let i = Math.floor(x0 / dx); i < Math.min(n, Math.ceil(x1 / dx)); i++) zmin = Math.min(zmin, v.b[i]);
      const z0 = zmin - 0.02 * href, z1 = niveau + (o.hauteur || 2.2 * H);
      const cases = o.cases || 30000;   // budget de cases de la grille
      let hc = o.cellule || Math.max(H / qual, Math.sqrt((x1 - x0) * (z1 - z0) / cases));   // 7 à 14 cases dans la hauteur de la vague (qualité)
      const np = X.f2_init(x0, x1, z0, z1, hc, o.particules || 80000);
      if (X.memory.buffer !== vues.h.buffer) lier();
      if (!np) { fen = null; return null; }
      X.f2_param(o.flip === undefined ? 0.95 : o.flip, o.iterations || 50, o.derive === undefined ? 0.5 : o.derive, o.separation === undefined ? 2 : o.separation);
      fen = { x0, x1, z0, z1, cellule: hc, nx: X.f2_info(0), nz: X.f2_info(1), H };
      return fen;
    }
    function fenetreEtat(copie) {
      if (!fen || !X.f2_info || !X.f2_info(8)) return null;
      const buf = X.memory.buffer, np = X.f2_info(5), nq = X.f2_info(6), nx = X.f2_info(0), nz = X.f2_info(1);
      const F64 = (k, m) => new Float64Array(buf, X.f2_ptr(k), m), U8 = (k, m) => new Uint8Array(buf, X.f2_ptr(k), m);
      const conv = (a) => (copie ? Float32Array.from(a) : a);
      const st = F64(11, 8);
      return { x0: fen.x0, z0: fen.z0, x1: fen.x1, z1: fen.z1, cellule: fen.cellule, nx, nz, t: X.f2_info(7), n: np,
        x: conv(F64(0, np)), z: conv(F64(1, np)), u: conv(F64(2, np)), w: conv(F64(3, np)), embrun: copie ? U8(4, np).slice() : U8(4, np),
        densite: conv(F64(5, nx * nz)), air: copie ? U8(6, nx * nz).slice() : U8(6, nx * nz), surface: conv(F64(7, nx)),
        bulles: { n: nq, x: conv(F64(8, nq)), z: conv(F64(9, nq)), r: conv(F64(10, nq)) },
        mesure: { particules: st[1], bulles: st[2], casesEau: st[3], pocheAir: st[4], sousPas: st[5], vMax: st[6], embruns: st[7] } };
    }

    const s = {
      dim: 1, n, dx, niveau, href, coeur, fenetre, fenetreEtat,
      get fenetreInfo() { return fen; },
      get etat() { return vues; },
      get t() { return param('temps'); },
      pas(dt) { const k = X.h1_pas(dt); if (X.memory.buffer !== vues.h.buffer) lier(); if (fenAuto) { surveiller(false); if (X.memory.buffer !== vues.h.buffer) lier(); } return k; },
      get fenetreAuto() { return !!fenAuto; },
      eta(out) { const o = out || new Float64Array(n); for (let i = 0; i < n; i++) o[i] = vues.h[i] > param('hSec') ? vues.h[i] + vues.b[i] : NaN; return o; },
      param, batteur, poserSolitaire, poserMarche, cretes, mesure, exporter, restaurer,
      remettreMax() { X.h1_ralentir(); },
      // tsunami (CONTRAT § 2) : au bassin, le fond se soulève sur 2 × rayon autour de x (retrait : il s'affaisse d'abord côté plage)
      tsunami(o) {
        const r = o.rayon || 5, hgt = o.soulevement || 0.1;
        if (o.retrait) { X.sou_regler(o.x, o.x + r, r * 0.2, -hgt * 0.6, o.duree || 1); }
        batteur({ type: 'soulevement', x: o.retrait ? o.x - r / 2 : o.x, largeur: o.retrait ? r : 2 * r, hauteur: hgt, duree: o.duree || 1, bord: r * 0.2 });
      },
      repos() { X.h1_repos(); },
      // ajouter un fond (soulèvement, glissement) ou le remplacer : z en mètres, même grille
      fond(z) { for (let i = 0; i < n; i++) vues.b[i] = z[i]; X.h1_repos(); },
    };
    return s;
  }

  /* ═════════════ côte et plage 2D ═════════════
   * Le pas est celui du solveur reçu porté en C (r2_flux, r2_bords : HLL, Audusse, estran, Manning), avec l'écume née du
   * seul déferlement (∂η/∂t > γ √(g h)) ; le batteur est ici une houle à composantes (spectre JONSWAP, étalement en direction)
   * calculée en JS et passée aux éponges du large et des côtés. Saint-Venant seul (pas encore de dispersion en 2D). */
  const R = { G: 0, DX: 1, DZ: 2, HALFW: 3, HALFD: 4, ETA0: 5, MANNING: 6, TEMPS: 7, SINA: 8, FORCAGE: 9, HOULE: 10, DECAY: 11, DECAY_SEC: 12, COSA: 13, CELLAREA: 14, ECUME_DEFERLE: 15, GAMMA_I: 16, GAMMA_F: 17, COTES: 18, HCOTE: 19 };
  const RS = { VOL: 0, MAXSPD: 1, BREAKE: 2, BREAKCX: 3, SWASHE: 4, SWASHCX: 5, RECE: 6, RECCX: 7, CLIP: 8, FLUXBORD: 9 };
  function creer2Dbrut(cfg) {
    const X = instancier(), f = cfg.fond, nx = f.nx, ny = f.ny, n = nx * ny, dx = f.dx;
    if (!X.r2_init(nx, ny)) throw new Error('houle : mémoire insuffisante');
    const buf = X.memory.buffer;
    const f64 = (k) => new Float64Array(buf, X.r2_ptr(k), n), f32 = (k) => new Float32Array(buf, X.r2_ptr(k), n);
    const E = { b: f64(0), h: f64(1), q: f64(2), qv: f64(3), u: f64(4), v: f64(5), eta: f64(6), mat: f32(10), mouille: f32(11), ecume: f32(12), deferle: f32(14), etaMax: f32(15) };
    const runup = new Float32Array(buf, X.r2_ptr(16), nx), cibleL = new Float64Array(buf, X.r2_ptr(17), nx), cibleC = new Float64Array(buf, X.r2_ptr(18), ny * 16);
    const PP = new Float64Array(buf, X.r2_param_ptr(), 20), SS = new Float64Array(buf, X.r2_stat_ptr(), 10);
    const ordre2 = cfg.ordre !== 1;
    let niveau = (f.niveau || 0) + (cfg.maree || 0), t = 0, comps = [], dirMoy = 0, Tp = 10, Href = 1, cfl = cfg.cfl || 0.42;
    const zmin = f.z.reduce((a, b) => Math.min(a, b), Infinity);
    const yLarge = ny * dx;
    PP[R.G] = G; PP[R.DX] = dx; PP[R.DZ] = dx; PP[R.HALFW] = nx * dx / 2; PP[R.HALFD] = ny * dx / 2; PP[R.CELLAREA] = dx * dx;
    PP[R.MANNING] = cfg.manning !== undefined ? cfg.manning : 0.022; PP[R.COTES] = cfg.cotes === 'recu' ? 0 : 1; PP[R.HCOTE] = 0.5 * Math.max(0.5, (f.niveau || 0) - f.z.reduce((a, b) => Math.min(a, b), Infinity)); PP[R.ECUME_DEFERLE] = cfg.ecumeDeferlement === false ? 0 : 1;
    if (cfg.gammaI) PP[R.GAMMA_I] = cfg.gammaI;
    if (cfg.gammaF) PP[R.GAMMA_F] = cfg.gammaF;
    let fondLocal = null;
    function poserFond(z, mat) {
      for (let i = 0; i < n; i++) { E.b[i] = z[i]; if (mat) E.mat[i] = mat[i] === 4 || mat[i] === 0 || mat[i] === 7 ? 0 : 1; }
    }
    function repos() {
      PP[R.ETA0] = niveau;
      for (let i = 0; i < n; i++) { const h = Math.max(0, niveau - E.b[i]); E.h[i] = h; E.q[i] = 0; E.qv[i] = 0; E.u[i] = 0; E.v[i] = 0; E.eta[i] = E.b[i] + h; E.ecume[i] = 0; E.deferle[i] = 0; E.mouille[i] = h > 0.0045 ? 1 : 0; E.etaMax[i] = E.eta[i]; }
      runup.fill(1e9);
    }
    poserFond(f.z, f.mat);
    repos();
    if (typeof FOND === 'object' && FOND && FOND.copier) fondLocal = FOND.copier({ nx, ny, dx, origine: f.origine || { x: 0, y: 0 }, z: f.z, mat: f.mat || new Uint8Array(n), niveau, fige: f.fige || null, primitives: [] });

    /* houle : composantes (amplitude, pulsation, direction, phase) ; Saint-Venant : k = ω / √(g h) au large */
    function houle(h) {
      comps = []; table = null;
      if (!h || !(h.Hs > 0)) return;
      Tp = h.Tp || 10; Href = h.Hs; dirMoy = rad(h.dir || 0);
      const r = hasard(h.graine || 11), reg = h.regularite === undefined ? 0.6 : h.regularite, et = rad(h.etalement === undefined ? 12 : h.etalement);
      const wp = 2 * Math.PI / Tp, a0 = h.Hs / 2;
      if (reg >= 1) { comps.push([a0, wp, dirMoy, 0]); return; }
      const nc = 24, sp = [];
      let somme = 0;
      for (let j = 0; j < nc; j++) {
        const w = wp * (0.75 + 0.9 * (j + 0.5) / nc), sig = w <= wp ? 0.07 : 0.09;
        const S = Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * Math.pow(3.3, Math.exp(-Math.pow(w - wp, 2) / (2 * sig * sig * wp * wp)));
        sp.push([S, w]); somme += S;
      }
      // une part régulière (les séries de belles vagues) et une part irrégulière étalée en direction
      comps.push([a0 * Math.sqrt(reg), wp, dirMoy, 0]);
      for (const [S, w] of sp) comps.push([a0 * Math.sqrt((1 - reg) * S / somme * 2) * 0.7071, w, dirMoy + et * (2 * r() - 1), 2 * Math.PI * r()]);
    }
    /* cibles du batteur : cos(k·x′ − ωt + φ) = cos A cos ωt + sin A sin ωt, avec A fixe par point et par composante (table) */
    let table = null;
    function cibles(tt) {
      const pts = [];
      if (!table) {
        const yS = (ny - 4) * dx;
        for (let i = 0; i < nx; i++) pts.push([(i + 0.5) * dx, yS, i]);
        if (PP[R.COTES] > 0.5) { for (let j = 2; j < ny - 1; j++) for (let c = 0; c < 2; c++) for (let kk = 0; kk < 8; kk++) { const i = c === 0 ? kk : nx - 1 - kk; pts.push([(i + 0.5) * dx, (j + 0.5) * dx, nx + (j * 2 + c) * 8 + kk]); } }
        else for (let j = 2; j < ny - 1; j++) for (let kk = 0; kk < 4; kk++) for (let c = 0; c < 2; c++) { const i = c === 0 ? kk : nx - 1 - kk; pts.push([(i + 0.5) * dx, (j + 0.5) * dx, nx + j * 8 + c * 4 + kk]); }
        const nc = comps.length, hL = Math.max(0.5, niveau - zmin), cel = Math.sqrt(G * hL);
        const ca = new Float64Array(pts.length * nc), sa = new Float64Array(pts.length * nc), dest = new Int32Array(pts.length);
        pts.forEach(([x, y, d], p) => { dest[p] = d; comps.forEach(([a, w, th, ph], q) => { const A = (w / cel) * (x * Math.sin(th) - (y - yLarge) * Math.cos(th)) + ph; ca[p * nc + q] = a * Math.cos(A); sa[p * nc + q] = a * Math.sin(A); }); });
        table = { ca, sa, dest, nc, np: pts.length };
      }
      const { ca, sa, dest, nc, np } = table, cw = new Float64Array(nc), sw = new Float64Array(nc);
      comps.forEach(([, w], q) => { cw[q] = Math.cos(w * tt); sw[q] = Math.sin(w * tt); });
      const ramp = Math.min(1, tt / Math.max(4, Tp)), rr = ramp * ramp * (3 - 2 * ramp);
      for (let p = 0; p < np; p++) {
        let e = 0; const o = p * nc;
        for (let q = 0; q < nc; q++) e += ca[o + q] * cw[q] + sa[o + q] * sw[q];
        const d = dest[p];
        if (d < nx) cibleL[d] = e * rr; else cibleC[d - nx] = e * rr;
      }
    }
    houle(cfg.houle);

    let tsu = null;
    function tsunamiPas(dt) {
      tsu.ecoule += dt;
      const p = Math.min(1, tsu.ecoule / tsu.duree), fct = p * p * (3 - 2 * p), df = fct - tsu.fait;
      tsu.fait = fct;
      if (df > 0) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = (i + 0.5) * dx, y = (j + 0.5) * dx, r2 = ((x - tsu.x) ** 2 + (y - tsu.y) ** 2) / (tsu.rayon * tsu.rayon);
        if (r2 > 9) continue;
        const k = j * nx + i;
        if (E.h[k] < 0.5) continue;
        let forme = Math.exp(-r2);
        if (tsu.retrait) forme *= Math.tanh(((y - tsu.y) / tsu.rayon) * 1.15) * 1.55;
        E.b[k] += tsu.soulevement * forme * df; E.eta[k] = E.b[k] + E.h[k];
      }
      if (p >= 1) tsu = null;
    }

    function sousPas(dt) {
      if (tsu) tsunamiPas(dt);
      PP[R.ETA0] = niveau;
      if (ordre2) X.r2_pas2(dt); else X.r2_flux(dt);
      PP[R.DECAY] = Math.exp(-dt / (cfg.ecumeVie || 9)); PP[R.DECAY_SEC] = Math.exp(-dt * 0.65);
      const force = comps.length > 0;
      PP[R.FORCAGE] = force ? 1 : 0; PP[R.HOULE] = force ? 1 : 0;
      PP[R.SINA] = Math.sin(dirMoy); PP[R.COSA] = Math.cos(dirMoy);
      if (force) cibles(t);
      X.r2_bords(dt);
      t += dt;
    }
    function pas(dt) {
      let reste = dt, k = 0;
      while (reste > 1e-9 && k < 64) { let d = Math.min(X.r2_dtcfl(cfl), 0.25, reste); if (reste - d < 0.2 * d) d = reste; sousPas(d); reste -= d; k++; }
      return k;
    }

    function toucher(g) {
      const i0 = Math.max(0, Math.floor(g.x / dx - (g.rayon || 2 * dx) / dx - 1)), i1 = Math.min(nx - 1, Math.ceil(g.x / dx + (g.rayon || 2 * dx) / dx + 1));
      const j0 = Math.max(0, Math.floor(g.y / dx - (g.rayon || 2 * dx) / dx - 1)), j1 = Math.min(ny - 1, Math.ceil(g.y / dx + (g.rayon || 2 * dx) / dx + 1));
      const r = g.rayon || 2 * dx, fo = g.force === undefined ? 1 : g.force;
      if (g.outil === 'goutte' || g.outil === 'pousser' || g.outil === 'vague') {
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const k = j * nx + i; if (E.h[k] <= 1e-3) continue;
          const d2 = (((i + 0.5) * dx - g.x) ** 2 + ((j + 0.5) * dx - g.y) ** 2) / (r * r);
          if (g.outil === 'goutte') { const dz = -0.3 * fo * Math.min(1, E.h[k]) * (1 - 2 * d2) * Math.exp(-2 * d2); E.h[k] = Math.max(0, E.h[k] + dz); }
          else { const w = Math.exp(-2 * d2) * fo, c = Math.sqrt(G * E.h[k]); E.q[k] += (g.dx || 0) * w * E.h[k] * 0.5; E.qv[k] += (g.dy === undefined ? -c * 0.2 : g.dy) * w * E.h[k] * 0.5; }
          E.eta[k] = E.b[k] + E.h[k];
        }
        return;
      }
      if (!fondLocal) return;
      fondLocal.z.set(E.b);
      const rect = FOND.pinceau(fondLocal, { outil: g.outil, x: g.x, y: g.y, rayon: r, force: fo, cible: g.cible });
      if (!rect) return;
      for (let j = rect.j0 - 2; j <= rect.j1 + 2; j++) for (let i = rect.i0 - 2; i <= rect.i1 + 2; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i, nb = fondLocal.z[k];
        if (nb === E.b[k]) continue;
        if (g.enMouvement) { E.b[k] = nb; E.eta[k] = nb + E.h[k]; }   // l'eau portée par le fond monte avec lui (onde levée)
        else { E.b[k] = nb; const h = Math.max(0, Math.max(niveau, E.eta[k]) - nb); E.h[k] = Math.max(0, niveau - nb) > 0 ? Math.max(0, niveau - nb) : 0; E.eta[k] = nb + E.h[k]; void h; }
      }
    }

    /* ── crêtes (LAMES) ── */
    let lames = [], tPrec = 0, idSuiv = 1;
    const ech = (a, x, y) => {   // valeur bilinéaire au point (x, y) en mètres
      const fi = Math.max(0, Math.min(nx - 1.001, x / dx - 0.5)), fj = Math.max(0, Math.min(ny - 1.001, y / dx - 0.5));
      const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, ty = fj - j, k = j * nx + i;
      return a[k] * (1 - tx) * (1 - ty) + a[k + 1] * tx * (1 - ty) + a[k + nx] * (1 - tx) * ty + a[k + nx + 1] * tx * ty;
    };
    function cretes() {
      const dtc = Math.max(1e-3, t - tPrec); tPrec = t;
      const seuil = Math.max(0.05, 0.15 * Href), L0 = G * Tp * Tp / (2 * Math.PI);
      const cand = new Uint8Array(n), dirs = new Float32Array(2 * n);
      for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) {
        const k = j * nx + i, h = E.h[k];
        if (h < 0.1 || E.eta[k] - niveau < seuil) continue;
        let ux = E.u[k], uy = E.v[k], m = Math.hypot(ux, uy);
        if (m < 0.02) { ux = Math.sin(dirMoy); uy = -Math.cos(dirMoy); m = 1; }
        ux /= m; uy /= m;
        const x = (i + 0.5) * dx, y = (j + 0.5) * dx, e = E.eta[k];
        if (ech(E.eta, x + ux * dx, y + uy * dx) > e || ech(E.eta, x - ux * dx, y - uy * dx) > e || ech(E.eta, x + 2 * ux * dx, y + 2 * uy * dx) > e || ech(E.eta, x - 2 * ux * dx, y - 2 * uy * dx) > e) continue;
        cand[k] = 1; dirs[2 * k] = ux; dirs[2 * k + 1] = uy;
      }
      // composantes connexes (8 voisines), ordonnées le long de la crête
      const vu = new Uint8Array(n), segs = [];
      for (let k0 = 0; k0 < n; k0++) {
        if (!cand[k0] || vu[k0]) continue;
        const pile = [k0], pts = []; vu[k0] = 1;
        while (pile.length) {
          const k = pile.pop(); pts.push(k);
          const i = k % nx, j = (k - i) / nx;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = (j + dj) * nx + i + di; if (q >= 0 && q < n && cand[q] && !vu[q]) { vu[q] = 1; pile.push(q); } }
        }
        if (pts.length >= 3) segs.push(pts);
      }
      const sortie = [];
      for (const pts of segs) {
        let mx_ = 0, my_ = 0; for (const k of pts) { mx_ += dirs[2 * k]; my_ += dirs[2 * k + 1]; }
        const mm = Math.hypot(mx_, my_) || 1, dX = mx_ / mm, dY = my_ / mm, tX = -dY, tY = dX;
        const P = pts.map((k) => { const i = k % nx, j = (k - i) / nx; const x = (i + 0.5) * dx, y = (j + 0.5) * dx; return { k, x, y, s: x * tX + y * tY }; }).sort((a, b) => a.s - b.s);
        const pas_ = Math.max(1, Math.ceil(P.length / 128));
        const points = [];
        let enDef = 0, Emax = 0;
        for (let q = 0; q < P.length; q += pas_) {
          const p = P[q], k = p.k, e = E.eta[k], hh = Math.max(0.05, niveau - E.b[k]);
          let creux = e; for (let st = 1; st < 30; st++) { const v = ech(E.eta, p.x + dirs[2 * k] * st * dx, p.y + dirs[2 * k + 1] * st * dx); if (v < creux) creux = v; else if (v > creux + 0.02) break; }
          const H = Math.max(0, e - creux), D = Math.max(2 * dx, hh);
          const beta = Math.atan2(ech(E.b, p.x + dirs[2 * k] * D, p.y + dirs[2 * k + 1] * D) - E.b[k], D);
          const def = E.deferle[k] > 0.25 ? 1 : 0; enDef += def;
          const energie = def * 1025 * G * H * H * Math.sqrt(G * (hh + H)) / 8;
          Emax = Math.max(Emax, energie);
          points.push({ x: p.x, y: p.y, dirX: dirs[2 * k], dirY: dirs[2 * k + 1], H, h: hh, beta, c: Math.sqrt(G * (hh + H)), age: def ? 0 : -1, peel: 0, energie, s: p.s, def });
        }
        const Hm = points.reduce((a, p) => Math.max(a, p.H / p.h), 0);
        if (!enDef && Hm < 0.45) continue;   // ni cassée ni sur le point de casser
        sortie.push({ points, enDef, Emax, dX, dY, cx: points.reduce((a, p) => a + p.x, 0) / points.length, cy: points.reduce((a, p) => a + p.y, 0) / points.length });
      }
      sortie.sort((a, b) => b.Emax - a.Emax || b.points.length - a.points.length);
      const out = [];
      for (const sg of sortie.slice(0, 8)) {
        let avant = null, best = 4 * dx + 12 * dtc;
        for (const l of lames) { const d = Math.hypot(l.cx - sg.cx, l.cy - sg.cy); if (d < best) { best = d; avant = l; } }
        const id = avant ? avant.id : idSuiv++;
        // âges par point : celui du point le plus proche dans la lame précédente, plus le temps écoulé
        for (const p of sg.points) {
          let pa = null, bd = 3 * dx + 10 * dtc;
          if (avant) for (const q of avant.points) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; pa = q; } }
          if (p.def) p.age = pa && pa.age >= 0 ? pa.age + dtc : 0;
          else p.age = -Math.max(0, Math.min(1.5, 1.5 * (0.78 - p.H / p.h) / 0.78));
        }
        // le point de déferlement : position (le long de la crête) de la frontière entre cassé et sage ; le « peel » est sa vitesse
        let sb = null;
        for (let q = 1; q < sg.points.length; q++) if (sg.points[q].def !== sg.points[q - 1].def) { sb = 0.5 * (sg.points[q].s + sg.points[q - 1].s); break; }
        /* « peel » : la crête avance à c, normale à elle-même ; le point de déferlement suit l'isobathe de casse, qui fait
         * l'angle α avec la crête : il court le long de la crête à c / tan α (Walker 1974 ; Hutt, Black et Mead 2001).
         * α est lu sur la pente du fond au point de déferlement ; le sens va vers la partie encore sage. */
        let peel = 0;
        if (sb !== null) {
          let q0 = 1; while (q0 < sg.points.length && sg.points[q0].def === sg.points[q0 - 1].def) q0++;
          const pa = sg.points[q0 - 1], pb2 = sg.points[Math.min(q0, sg.points.length - 1)];
          const xm = 0.5 * (pa.x + pb2.x), ym = 0.5 * (pa.y + pb2.y), e2 = 2 * dx;
          const gx = (ech(E.b, xm + e2, ym) - ech(E.b, xm - e2, ym)) / (2 * e2), gy = (ech(E.b, xm, ym + e2) - ech(E.b, xm, ym - e2)) / (2 * e2);
          const gm = Math.hypot(gx, gy);
          if (gm > 1e-4) {
            const tX = -sg.dY, tY = sg.dX;                             // tangente de la crête (sens du tableau)
            const isoX = -gy / gm, isoY = gx / gm;                     // tangente de l'isobathe
            const sinA = Math.abs(tX * isoY - tY * isoX), cosA = Math.abs(tX * isoX + tY * isoY);
            const tanA = Math.max(Math.tan((5 * Math.PI) / 180), sinA / Math.max(1e-6, cosA));
            const cb = Math.sqrt(G * Math.max(0.1, (pa.h + pb2.h) / 2 + (pa.H + pb2.H) / 2));
            peel = Math.min(8 * cb, cb / tanA) * (pb2.def ? -1 : 1);   // vers la partie sage
          }
        }
        sg.points.forEach((p) => { p.peel = peel; });
        const age = sg.points.reduce((a, p) => Math.max(a, p.age), -2);
        const ib = sg.points.reduce((a, p, q) => (p.energie > sg.points[a].energie ? q : a), 0), pb = sg.points[ib];
        const xi = Math.tan(Math.max(1e-4, pb.beta)) / Math.sqrt(Math.max(1e-6, pb.H / L0));
        let famille = avant && avant.age >= 0 && age >= 0 ? avant.famille : (age >= 0 ? famillePour(xi) : (pb.H / pb.h > 0.6 ? 'gonflant' : 'sage'));
        if (age > 4 && pb.H / pb.h < 0.5) famille = 'ressaut';
        out.push({ id, famille, xi: avant && avant.age >= 0 && age >= 0 ? avant.xi : xi, age, cx: sg.cx, cy: sg.cy, sb,
          points: sg.points.map((p) => ({ x: (f.origine ? f.origine.x : 0) + p.x, y: (f.origine ? f.origine.y : 0) + p.y, dirX: p.dirX, dirY: p.dirY, H: p.H, h: p.h, beta: p.beta, c: p.c, age: p.age, peel: p.peel, energie: p.energie })) });
      }
      lames = out.map((l) => Object.assign({}, l, { points: l.points.map((p) => Object.assign({}, p, { x: p.x - (f.origine ? f.origine.x : 0), y: p.y - (f.origine ? f.origine.y : 0) })) }));
      return out.map(({ cx, cy, sb, ...l }) => (void cx, void cy, void sb, l));
    }

    function mesure() {
      return { t, volume: SS[RS.VOL] * dx * dx, energieDeferlement: SS[RS.BREAKE], ressac: SS[RS.SWASHE], galets: SS[RS.RECE], vMax: SS[RS.MAXSPD], coeur,
        runup: Float32Array.from(runup, (z) => (z > 1e8 ? NaN : z + ny * dx / 2)) };   // par colonne i : y le plus proche de la terre atteint par l'eau (m)
    }
    const champs64 = ['b', 'h', 'q', 'qv', 'u', 'v', 'eta'], champs32 = ['mat', 'mouille', 'ecume', 'deferle', 'etaMax'];
    return {
      dim: 2, n, nx, ny, dx, coeur,
      get etat() { return E; },
      get t() { return t; },
      get niveau() { return niveau; },
      pas, cretes, mesure, toucher, houle, repos,
      batteur(b) { if (!b) { houle(null); return; } if (b.type === 'houle') houle({ Hs: b.H, Tp: b.T, dir: b.dir || 0, regularite: b.regularite === undefined ? 1 : b.regularite, etalement: b.etalement }); },
      maree(m) { const nv = (f.niveau || 0) + m, d = nv - niveau; niveau = nv; table = null; for (let k = 0; k < n; k++) { if (E.h[k] > 1e-6 || E.b[k] < niveau) { E.h[k] = Math.max(0, E.h[k] + d); E.eta[k] = E.b[k] + E.h[k]; } } },
      fond(z) { poserFond(z); repos(); },
      tsunami(o) { tsu = { x: o.x, y: o.y, rayon: o.rayon || 20 * dx, soulevement: o.soulevement || 1, retrait: !!o.retrait, duree: o.duree || 2, ecoule: 0, fait: 0 }; },
      param(nom, v) { if (nom === 'manning' && v !== undefined) PP[R.MANNING] = v; if (nom === 'cfl' && v !== undefined) cfl = v; return nom === 'temps' ? t : undefined; },
      eta(out) { const o = out || new Float64Array(n); for (let i = 0; i < n; i++) o[i] = E.h[i] > 1e-6 ? E.eta[i] : NaN; return o; },
      exporter() { const tb = {}; champs64.concat(champs32).forEach((k) => { tb[k] = E[k].slice(); }); return { type: 'houle-2d', n, t, niveau, comps: JSON.parse(JSON.stringify(comps)), dirMoy, Tp, Href, tab: tb, runup: runup.slice() }; },
      restaurer(e) { if (e.n !== n) throw new Error('houle : état d’une autre grille'); table = null; champs64.concat(champs32).forEach((k) => E[k].set(e.tab[k])); runup.set(e.runup); t = e.t; niveau = e.niveau; comps = e.comps; dirMoy = e.dirMoy; Tp = e.Tp; Href = e.Href; },
    };
  }

  /* plage : le domaine simulé déborde de la vue de chaque côté (`marge`, en m ; 20 % de la largeur par défaut, 0 pour aucune) ;
   * les bandes où l'on force la houle et les crêtes qui s'y courbent restent hors de la vue. Tout ce qui sort est recadré
   * sur le fond donné (mêmes nx, ny, mêmes coordonnées). */
  function creer2D(cfg) {
    const f = cfg.fond, nx = f.nx, ny = f.ny, dx = f.dx;
    const m = Math.round((cfg.marge !== undefined ? cfg.marge : 0.2 * nx * dx) / dx);
    if (m <= 0) return creer2Dbrut(cfg);
    const NX = nx + 2 * m, z = new Float32Array(NX * ny), mat = new Uint8Array(NX * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) { const s0 = j * nx + Math.max(0, Math.min(nx - 1, i - m)); z[j * NX + i] = f.z[s0]; mat[j * NX + i] = f.mat ? f.mat[s0] : 0; }
    const ox = (f.origine ? f.origine.x : 0), dX = m * dx;
    const I = creer2Dbrut(Object.assign({}, cfg, { fond: Object.assign({}, f, { nx: NX, z, mat, fige: null, origine: { x: ox - dX, y: f.origine ? f.origine.y : 0 } }) }));
    const n = nx * ny;
    let cache = null, tCache = -1;
    const rogner = (a) => { const o = new a.constructor(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) o[j * nx + i] = a[j * NX + i + m]; return o; };
    const etat = () => { if (tCache !== I.t || !cache) { const E = I.etat; cache = {}; for (const k in E) cache[k] = rogner(E[k]); tCache = I.t; } return cache; };
    const decale = (g) => Object.assign({}, g, g.x !== undefined ? { x: g.x + dX } : {});
    return {
      dim: 2, n, nx, ny, dx, marge: m, get coeur() { return I.coeur; },
      get etat() { return etat(); },
      get t() { return I.t; }, get niveau() { return I.niveau; },
      pas: (dt) => I.pas(dt),
      cretes() {
        return I.cretes().map((l) => Object.assign({}, l, { points: l.points.map((p) => Object.assign({}, p, { x: p.x - dX })).filter((p) => p.x >= ox && p.x <= ox + nx * dx) })).filter((l) => l.points.length >= 2);
      },
      mesure() { const r = I.mesure(); r.runup = r.runup.slice(m, m + nx); return r; },
      toucher: (g) => I.toucher(decale(g)), tsunami: (o) => I.tsunami(decale(o)),
      houle: (h) => I.houle(h), batteur: (b) => I.batteur(b), maree: (v) => I.maree(v), repos: () => I.repos(), param: (a, b) => I.param(a, b),
      fond(zz) { const Z = new Float32Array(NX * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) Z[j * NX + i] = zz[j * nx + Math.max(0, Math.min(nx - 1, i - m))]; I.fond(Z); cache = null; },
      eta(out) { const e = I.eta(), o = out || new Float64Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) o[j * nx + i] = e[j * NX + i + m]; return o; },
      exporter: () => I.exporter(), restaurer(e) { I.restaurer(e); cache = null; },
    };
  }

  function creer(cfg) {
    if (cfg.fond && cfg.fond.ny === 1) return creer1D(cfg);
    return creer2D(cfg);
  }

  return { coeur, creer, celerite, nombreDOnde, omega, solitaire, famillePour, MATIERES };
}
if (typeof module !== 'undefined') module.exports = HOULE_NOYAU;
