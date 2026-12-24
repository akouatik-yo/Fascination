/* Voyages — briques/houle · HOULE : le pilote dans la page (worker, tampons rendus, mélange des deux derniers états)
 *
 *   const H = HOULE.creer({ fond, houle?, batteur?, maree?, vent?, dispersion?, deferlement?, qualite?, vitesse?, ...options du noyau })
 *   await H.pret ; H.coeur ('wasm' | 'js') ; H.dansLaPage (vrai si le worker a été refusé)
 *   H.pas(dtReel)            à chaque image (ne bloque jamais ; sert d'horloge au repli dans la page)
 *   H.champs()               → { t, nx, ny, dx, origine, eta, eta0, poids, h, u, v, b, ecume, deferle, mouille } (Float32Array)
 *   H.cretes()               → LAMES (CONTRAT.md § 3) ; H.mesure() → dernières mesures du worker
 *   H.batteur(b) H.toucher(g) H.fond(FOND) H.maree(m) H.vent(v) H.houle(cfg) H.vitesse H.pause(bool) H.redemarrer()
 *   H.fenetre('auto' | { x0, x1, H?, cellule?, qualite? } | null)  (bassin : fenêtre de particules au déferlement) ; H.etatFenetre()
 *   H.poserSolitaire(H, x0)  (bassin) ; H.exporter() → Promise<ETAT> ; H.restaurer(ETAT) ; H.surEvenement(fn) ; H.detruire()
 * Dépend de : houle-wasm.js, houle-repli.js, houle-noyau.js, houle-fond.js, briques/travailleur/travailleur.js.
 * Le worker tourne à son rythme, par tranches fixes de 1/60 s simulée (déterministe) ; s'il prend du retard, la simulation
 * ralentit au lieu de s'emballer (au plus 14 ms de calcul par tour), et il le dit (`retard` dans mesure()).
 * Écrit pour Voyages (dépôt GPL-3.0).
 */
/* global HOULE_NOYAU, HOULE_WASM, HOULE_REPLI, HOULE_FOND_FABRIQUE, TRAVAILLEUR */
/* exported HOULE_TRAVAIL */
// le corps du worker (aussi lancé dans la page en repli) : reçoit des ordres, renvoie des états
// eslint-disable-next-line no-unused-vars
function HOULE_TRAVAIL(poster, horloge) {
  'use strict';
  const maintenant = horloge || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const TRANCHE = 1 / 60;
  let N = null, s = null, cfg = null, fond = null, vitesse = 1, enPause = false, minuterie = 0, arret = false;
  let tReel = 0, dette = 0, dernierEnvoi = -1e9, periodeEnvoi = 1000 / 30, retard = 0, msPas = 0;
  let nEnvois = 0, lamesCache = null, msFenetre = 0, fenetreVoulue = null;
  // ralenti conseillé : la part du temps réel que le calcul peut suivre (1 = temps réel), arrondie à 1, ½, ¼ ou ⅛
  const ralentiConseille = () => { const r = msFenetre > 0 ? 700 / msFenetre : 1; return r >= 1 ? 1 : r >= 0.5 ? 0.5 : r >= 0.25 ? 0.25 : 0.125; };   // en 2D, les crêtes sont recalculées un envoi sur trois (~10 par seconde)
  const reserve = [];   // tampons rendus par la page
  const prendre = (n) => { for (let k = 0; k < reserve.length; k++) if (reserve[k].length === n) return reserve.splice(k, 1)[0]; return new Float32Array(n); };
  const versF32 = (src, n, f) => { const o = prendre(n); for (let i = 0; i < n; i++) o[i] = f ? f(i) : src[i]; return o; };

  function envoyer() {
    if (!s) return;
    const e = s.etat, n = s.n, hs = 1e-6;
    const m = { type: 'etat', t: s.t, nx: cfg.fond.nx, ny: cfg.fond.ny, dx: cfg.fond.dx, origine: cfg.fond.origine || { x: 0, y: 0 },
      eta: versF32(null, n, (i) => (e.h[i] > hs ? e.h[i] + e.b[i] : e.b[i])),
      h: versF32(e.h, n), u: versF32(e.u, n), v: e.v ? versF32(e.v, n) : versF32(null, n, () => 0),
      b: versF32(e.b, n), ecume: versF32(e.ecume, n), deferle: versF32(e.deferle, n), mouille: versF32(e.mouille, n),
      cretes: (nEnvois++ % (s.dim === 2 ? 3 : 1) === 0 || !lamesCache) ? (lamesCache = s.cretes()) : lamesCache, mesure: Object.assign(s.mesure(), { retard, ms: msPas, vitesse }) };
    const tr = [m.eta.buffer, m.h.buffer, m.u.buffer, m.v.buffer, m.b.buffer, m.ecume.buffer, m.deferle.buffer, m.mouille.buffer];
    // fenêtre de particules (bassin) : copies en Float32, transférées
    if (s.fenetreEtat) {
      const F = s.fenetreEtat(true);
      if (F) {
        F.mesure.msParSeconde = msFenetre; F.mesure.ralentiConseille = ralentiConseille();
        m.fenetre = F;
        for (const a of [F.x, F.z, F.u, F.w, F.embrun, F.densite, F.air, F.surface, F.bulles.x, F.bulles.z, F.bulles.r]) tr.push(a.buffer);
      }
    }
    poster(m, tr);
  }

  function tour() {
    minuterie = 0;
    if (arret || !s) return;
    const t = maintenant();
    const dtR = Math.min(0.25, Math.max(0, (t - tReel) / 1000));
    tReel = t;
    if (!enPause) dette += dtR * vitesse;
    const t0 = maintenant();
    let n = 0;
    while (dette >= TRANCHE && maintenant() - t0 < 14) { s.pas(TRANCHE); dette -= TRANCHE; n++; }
    if (n) { msPas = (maintenant() - t0) / n; if (s.fenetreInfo) msFenetre += (msPas * 60 - msFenetre) * 0.2; }   // ms de calcul par seconde simulée
    if (dette > 4 * TRANCHE) { retard = dette; dette = 0; } else retard = 0;   // trop lent : on ralentit
    if (t - dernierEnvoi >= periodeEnvoi - 2) { dernierEnvoi = t; envoyer(); }
    minuterie = setTimeout(tour, Math.max(1, Math.min(periodeEnvoi, 8)));
  }

  function demarrer(m) {
    cfg = m.cfg;
    if (!N) N = HOULE_NOYAU(m.wasm, typeof HOULE_REPLI === 'function' ? HOULE_REPLI : null);
    fond = cfg.fond;
    s = N.creer(cfg);
    if (cfg.batteur) s.batteur(cfg.batteur);
    if (cfg.solitaire) s.poserSolitaire(cfg.solitaire.H, cfg.solitaire.x0);
    vitesse = cfg.vitesse || 1;
    periodeEnvoi = 1000 / (cfg.envois || 30);
    tReel = maintenant(); dette = 0;
    poster({ type: 'pret', coeur: N.coeur, n: s.n });
    envoyer();
    if (!minuterie) minuterie = setTimeout(tour, 1);
  }

  function handle(m) {
    switch (m.type) {
      case 'demarrer': demarrer(m); break;
      case 'rendre': for (const k in m) if (m[k] && m[k].buffer && m[k].length) reserve.push(m[k]); if (reserve.length > 40) reserve.splice(0, reserve.length - 40); break;
      case 'vitesse': vitesse = m.v; break;
      case 'pause': enPause = !!m.v; break;
      case 'batteur': if (s) s.batteur(m.b); break;
      case 'solitaire': if (s) s.poserSolitaire(m.H, m.x0, m.sens); break;
      case 'param': if (s) s.param(m.nom, m.v); break;
      case 'maree': if (s && s.maree) s.maree(m.v); break;
      case 'toucher': if (s && s.toucher) s.toucher(m.g); break;
      case 'tsunami': if (s && s.tsunami) s.tsunami(m.o); break;
      case 'fenetre': fenetreVoulue = m.o; if (s && s.fenetre) { const f = s.fenetre(m.o); msFenetre = 0; poster({ type: 'fenetre', info: f }); } break;
      case 'fond': if (s) { fond = m.fond; s.fond(m.fond.z); } break;
      case 'redemarrer': if (cfg) { s = null; demarrer({ cfg, wasm: m.wasm }); if (fenetreVoulue && s.fenetre) s.fenetre(fenetreVoulue); } break;   // la fenêtre (auto) survit au redémarrage
      case 'exporter': if (s) poster({ type: 'export', id: m.id, etat: s.exporter() }); break;
      case 'restaurer': if (s) { s.restaurer(m.etat); envoyer(); } break;
      case 'pas':   // repli dans la page sans minuterie : avance d'un pas fixe à la demande
        if (s) { s.pas(m.dt); envoyer(); } break;
      default: break;
    }
  }
  return { handle, stop() { arret = true; if (minuterie) clearTimeout(minuterie); } };
}

(function (g) {
  'use strict';
  let sourceWorker = null;
  function source() {
    if (sourceWorker) return sourceWorker;
    const fab = [HOULE_NOYAU, HOULE_TRAVAIL];
    if (typeof HOULE_REPLI === 'function') fab.push(HOULE_REPLI);
    if (typeof HOULE_FOND_FABRIQUE === 'function') fab.push(HOULE_FOND_FABRIQUE);
    sourceWorker = TRAVAILLEUR.source({ fabriques: fab,
      amorce: (typeof HOULE_FOND_FABRIQUE === 'function' ? 'HOULE_FOND_FABRIQUE(self);\n' : '') +
        'const T = HOULE_TRAVAIL((m, tr) => postMessage(m, tr || []));\nonmessage = (e) => T.handle(e.data);' });
    return sourceWorker;
  }
  const copieFond = (f) => ({ nx: f.nx, ny: f.ny, dx: f.dx, origine: f.origine || { x: 0, y: 0 }, niveau: f.niveau || 0,
    z: Float32Array.from(f.z), mat: f.mat ? Uint8Array.from(f.mat) : new Uint8Array(f.nx * f.ny), fige: f.fige ? Uint8Array.from(f.fige) : null });

  function creer(cfg) {
    const ecouteurs = [];
    let infoFenetre = null, dernier = null, avant = null, arrive = 0, pretOk, coeur = '?', mes = {}, exports = new Map(), idExport = 1;
    const mel = TRAVAILLEUR.melange({ ecart: 1 / 30 });
    const pret = new Promise((r) => { pretOk = r; });
    const c = Object.assign({}, cfg, { fond: copieFond(cfg.fond) });
    function recevoir(m) {
      if (m.type === 'pret') { coeur = m.coeur; pretOk(coeur); return; }
      if (m.type === 'export') { const f = exports.get(m.id); if (f) { exports.delete(m.id); f(m.etat); } return; }
      if (m.type === 'evenement') { ecouteurs.forEach((f) => f(m.e)); return; }
      if (m.type === 'fenetre') { infoFenetre = m.info; return; }
      if (m.type !== 'etat') return;
      const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (avant) rendre(avant);
      avant = dernier; dernier = m; arrive = t;
      mel.recevoir(t);
      mes = m.mesure;
    }
    const run = TRAVAILLEUR.coureur(recevoir, {
      source: source(),
      repli: (rec) => { const T = HOULE_TRAVAIL((m) => rec(m)); return { handle: T.handle, stop: T.stop }; },
      sans: cfg.sansWorker,
    });
    function rendre(m) {
      const champs = ['eta', 'h', 'u', 'v', 'b', 'ecume', 'deferle', 'mouille'], r = { type: 'rendre' }, tr = [];
      for (const k of champs) if (m[k] && m[k].buffer) { r[k] = m[k]; tr.push(m[k].buffer); }
      if (!run.dansLaPage) run.envoyer(r, tr);
    }
    run.demarrer({ type: 'demarrer', cfg: c, wasm: typeof HOULE_WASM === 'string' ? HOULE_WASM : null });

    const H = {
      pret,
      get coeur() { return coeur; },
      get dansLaPage() { return run.dansLaPage; },
      pas() { /* le worker a sa propre horloge ; le repli dans la page aussi (minuterie) */ },
      champs() {
        if (!dernier) return null;
        const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const p = avant ? Math.min(1, (t - arrive) / 1000 / Math.max(1e-3, mel.ecart)) : 1;
        return { t: dernier.t, nx: dernier.nx, ny: dernier.ny, dx: dernier.dx, origine: dernier.origine, eta: dernier.eta, eta0: avant ? avant.eta : dernier.eta,
          poids: p, h: dernier.h, u: dernier.u, v: dernier.v, b: dernier.b, ecume: dernier.ecume, deferle: dernier.deferle, mouille: dernier.mouille };
      },
      cretes() { return dernier ? dernier.cretes : []; },
      mesure() { return mes; },
      batteur(b) { run.envoyer({ type: 'batteur', b }); },
      poserSolitaire(Hs, x0, sens) { run.envoyer({ type: 'solitaire', H: Hs, x0, sens }); },
      toucher(geste) { run.envoyer({ type: 'toucher', g: geste }); },
      tsunami(o) { run.envoyer({ type: 'tsunami', o }); },
      fenetre(o) { run.envoyer({ type: 'fenetre', o: o === undefined ? 'auto' : o }); },
      etatFenetre() { return dernier && dernier.fenetre ? dernier.fenetre : null; },
      get infoFenetre() { return infoFenetre; },
      fond(f) { run.envoyer({ type: 'fond', fond: copieFond(f) }); },
      maree(m) { run.envoyer({ type: 'maree', v: m }); },
      param(nom, v) { run.envoyer({ type: 'param', nom, v }); },
      set vitesse(v) { run.envoyer({ type: 'vitesse', v }); },
      pause(b) { run.envoyer({ type: 'pause', v: !!b }); },
      redemarrer() { run.envoyer({ type: 'redemarrer', wasm: typeof HOULE_WASM === 'string' ? HOULE_WASM : null }); },
      exporter() { const id = idExport++; return new Promise((r) => { exports.set(id, r); run.envoyer({ type: 'exporter', id }); }); },
      restaurer(e) { run.envoyer({ type: 'restaurer', etat: e }); },
      surEvenement(f) { ecouteurs.push(f); },
      detruire() { run.detruire(); },
    };
    return H;
  }

  /* vitesses dans le bassin (modèle de Green-Naghdi) : u uniforme sur la verticale, w linéaire en z */
  function orbites(ch, x, z) {
    const n = ch.nx, dx = ch.dx, fi = Math.max(1, Math.min(n - 2, x / dx - 0.5)), i = Math.floor(fi), t = fi - i;
    const lerp = (a) => a[i] + (a[i + 1] - a[i]) * t;
    const u = lerp(ch.u), b = lerp(ch.b);
    const ux = (ch.u[i + 1] - ch.u[i - 1]) / (2 * dx), bx = (ch.b[i + 1] - ch.b[i - 1]) / (2 * dx);
    return { u, w: -(z - b) * ux - u * bx };
  }

  g.HOULE = { creer, orbites, source };
})(typeof window !== 'undefined' ? window : globalThis);
