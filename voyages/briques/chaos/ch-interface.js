/* Le Tisserand du chaos · la coquille : le monde occupe tout ; au repos il reste seul.
   Au toucher : trois familles en bas, les bancs de la famille juste au-dessus, puis les commandes du banc.
   Elle ne connaît que le contrat des bancs (CONTRAT.md) : boucle unique, un seul banc éveillé. */
(function (CH) {
  'use strict';
  const N = CH.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    fils: P('<path d="M3 17C9 3 13 3 12 12s3 9 9-5"/><path d="M3 12c8-10 8 16 18 0"/>'),
    feuille: P('<path d="M5 8l14-4v12L5 20z"/><circle cx="10" cy="11" r=".8"/><circle cx="14" cy="13" r=".8"/><circle cx="12" cy="8" r=".8"/>'),
    etoffes: P('<path d="M4 7c4-3 5 3 8 0s5-2 8 0M4 12c4-3 5 3 8 0s5-2 8 0M4 17c4-3 5 3 8 0s5-2 8 0"/>')
  };
  const FAMILLES = [
    { id: 'fils', nom: 'Les fils', bancs: ['deux-fils', 'voliere', 'dentelle'] },
    { id: 'feuille', nom: 'La feuille', bancs: ['traversees', 'couplage'] },
    { id: 'etoffes', nom: 'Les étoffes', bancs: ['tailleur', 'turing'] }
  ];
  const BANCS = {
    'deux-fils': ['Deux fils', 'Deux départs presque pareils, deux histoires.'],
    voliere: ['La volière', 'Des équations courtes, des sculptures de fil.'],
    dentelle: ['La dentelle', 'Une règle répétée des millions de fois.'],
    traversees: ['Les traversées', 'Une feuille garde la trace de chaque passage.'],
    couplage: ['Le couplage', 'Les passages du fil fécondent l’étoffe.'],
    tailleur: ['Le tailleur', 'Deux substances brodent seules une étoffe.'],
    turing: ['Deux cuves', 'Le même départ : une seule se couvre de motifs.']
  };
  const COURTS = { 'deux-fils': 'Deux fils', voliere: 'Volière', dentelle: 'Dentelle', traversees: 'Traversées', couplage: 'Couplage', tailleur: 'Tailleur', turing: 'Deux cuves' };
  const AIDE = '<p><b>Les fils</b> : chaque trait suit une règle de trois équations. Rien n’est dessiné à l’avance.</p><p><b>Les étoffes</b> : deux substances se mélangent, se transforment et s’étalent. Les motifs naissent de là. Caresse l’étoffe, efface, regarde repousser. Deux doigts pour t’approcher.</p><p><b>La feuille</b> : une plaque posée dans le volume garde un point à chaque passage. Le couplage fait tomber ces points dans l’étoffe.</p><p class="e-note">Touche l’écran pour faire revenir les commandes.</p>';
  const CREDITS = '<p><b>Réaction-diffusion</b> : P. Gray et S. K. Scott, 1983-1984 ; carte des régimes : J. E. Pearson, 1993 ; convention du laplacien à neuf points : Karl Sims.</p><p><b>Attracteurs</b> : E. Lorenz, 1963 ; O. Rössler, 1976 ; R. Thomas, 1999.</p><p class="e-note">Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Le détail est dans LICENCES.txt.</p>';

  function bouchon(id) {
    return {
      id, nom: BANCS[id][0], phrase: BANCS[id][1],
      creer(hote) {
        const d = el('div', 'ch-bouchon', '<i></i><b>' + esc(BANCS[id][0]) + '</b><p>' + esc(BANCS[id][1]) + '</p><p><small>Bientôt sur le métier.</small></p>'); hote.appendChild(d);
        return { bouchon: true, taille() {}, image() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: id }), restaurer() {}, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() { d.remove(); } };
      }
    };
  }

  const NIVEAUX = { eco: 'eco', moyenne: 'normal', haute: 'beau' };
  CH.demarrer = function (o) {
    o = o || {};
    document.body.classList.add('ch-page');
    const scene = el('div', 'ch-scene'); document.body.appendChild(scene);
    const vus = {}; let id = null, courant = null, E = null, legendeT = 0;
    /* la qualité : un seul juge (brique `qualite`), qui baisse et remonte sur la durée réelle des images */
    let juge = null;
    function juger(v) {
      if (juge) { juge.mode(v === 'auto' ? 'auto' : NIVEAUX[v]); ctx.qualite.regler(juge.niveau, juge.echelle); }
      else ctx.qualite.regler(NIVEAUX[v] || 'normal', v === 'eco' ? 0.7 : 1);
    }
    const existe = (b) => !!CH.bancs[b];
    /* le son : coupé tant que la personne ne l'allume pas */
    const son = CH.son ? CH.son.creer() : null;
    let carnet = null, spectacle = null, choixOutil = false, gele = false;
    const ctx = N.creerCtx({
      marges: () => ({ haut: 64, bas: window.innerHeight < 500 ? 122 : 134 }),
      son: son || undefined,
      emettre(type) { if (spectacle && spectacle.enCours()) return; if (type === 'reglages' || type === 'neuf') { commandes(); if (type === 'neuf') legende(); } },
      toast: (t) => { if (E && !(spectacle && spectacle.enCours())) E.toast(t); },
      feuille: (t, n) => (E ? E.feuille(t, n) : null),
      fermerFeuille: () => E && E.fermerFeuille()
    });
    if (window.QUALITE) juge = window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-chaos', depart: 'auto', cible: 30, echelleMin: 0.72, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, surChange: (niveau, q) => ctx.qualite.regler(niveau, q.echelle) });
    E = window.ECRIN.creer({
      hote: document.body, cle: 'chaos', titre: 'Le Tisserand du chaos', peau: 'discrete', delai: o.delai || 9, medaillon: false,
      qualite: { defaut: 'auto', change: (v) => juger(v) },
      son: son ? { defaut: false, change: (v) => son.actif(v), aide: 'Des notes nées des calculs. Coupé au départ.' } : undefined,
      outils: [{ id: 'voyage', icone: 'voyage', titre: 'Le défilé des matières', action: () => spectacle && spectacle.demarrer() }, { id: 'carnet', icone: 'coffre', titre: 'Le carnet', action: () => carnet && carnet.ouvrir() }],
      cbCache: () => son && son.suspendre(), cbVisible: () => son && son.reprendre(),
      onglets: FAMILLES.map((f) => ({ id: f.id, nom: f.nom, icone: IC[f.id], action: () => ouvrir(vus['f:' + f.id] || f.bancs.find(existe) || f.bancs[0]) })),
      doux: () => apaiser(),
      aide: { html: AIDE }, credits: { html: CREDITS }
    });
    E.racine.classList.add('ch-ecrin');
    Object.defineProperty(ctx, 'reduit', { configurable: true, get: () => !!(E && E.doux()) });
    /* mouvement réduit : les vues ne tournent plus, rien ne dérive, pas de voyage de caméra ni d'arrivée en vol */
    function apaiser() {
      const calme = ctx.reduit;
      document.body.classList.toggle('ch-doux', calme);
      Object.values(vus).forEach((v) => v && v.inst && apaiserUn(v.inst, calme));
    }
    function apaiserUn(i, calme) {
      try {
        const cles = (i.reglages() || []).map((r) => r.cle);
        if (cles.includes('tourne')) i.regler('tourne', !calme);
        if (calme && cles.includes('derive')) i.regler('derive', false);
        if (calme && cles.includes('voyage')) i.regler('voyage', 'libre');
        if (calme && i._ && i._.regard) i._.regard.aller({}, 0.01);
      } catch (e) { console.warn('mouvement doux : ' + e.message); }
    }
    document.body.classList.toggle('ch-doux', ctx.reduit);
    const app = { E, ctx, instance: () => courant && courant.inst, hote: () => courant && courant.hote, banc: () => id, ouvrir: (b) => ouvrir(b, true), relire: () => { choixOutil = false; commandes(); legende(); }, scene };
    carnet = CH.carnet ? CH.carnet(E, app) : null;
    spectacle = CH.spectacle ? CH.spectacle(app) : null;
    /* au repos, les étiquettes posées par les bancs s'effacent avec le reste */
    new MutationObserver(() => document.body.classList.toggle('ch-repos', E.racine.classList.contains('repos'))).observe(E.racine, { attributes: true, attributeFilter: ['class'] });
    if (son && E.son()) { const premier = () => { son.actif(E.son()); window.removeEventListener('pointerdown', premier); }; window.addEventListener('pointerdown', premier); }
    const bas = el('div', 'ch-bas'), rang = el('nav', 'ch-rang', '', { 'aria-label': 'Commandes' }), leg = el('div', 'ch-legende', '', { 'aria-live': 'polite' });
    bas.append(leg, rang); E.ui.append(bas);
    const bouton = (parent, html, fn, attrs) => { const b = el('button', 'ch-puce', html, Object.assign({ type: 'button' }, attrs)); b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(b); }); parent.appendChild(b); return b; };

    function legende() {
      if (spectacle && spectacle.enCours()) return;
      const i = courant && courant.inst, l = i && i.legende ? i.legende() : i && !i.bouchon ? { titre: BANCS[id][0], texte: BANCS[id][1] } : null;
      leg.innerHTML = l ? '<b>' + esc(l.titre) + '</b><span>' + esc(l.texte) + '</span>' : '';
      clearTimeout(legendeT); leg.hidden = !l; leg.classList.add('visible');
      legendeT = setTimeout(() => { leg.classList.remove('visible'); legendeT = setTimeout(() => { leg.hidden = true; }, 700); }, 3000);
    }
    const famille = () => FAMILLES.find((x) => x.bancs.includes(id));
    /* la feuille des expériences : les bancs de la famille, et ce que celui-ci propose en plus */
    function experiences() {
      const boite = el('div', 'ch-liste'), i = courant.inst;
      const ligne = (titre, phrase, presse, fn) => { const b = bouton(boite, '<b>' + esc(titre) + '</b>' + (phrase ? '<small>' + esc(phrase) + '</small>' : ''), () => { E.fermerFeuille(); fn(); }, { 'aria-pressed': String(presse) }); b.className = 'ch-ligne'; };
      famille().bancs.forEach((b) => ligne(BANCS[b][0], BANCS[b][1], b === id, () => ouvrir(b)));
      (i.actions ? i.actions() : []).forEach((a) => ligne(a.nom, a.phrase || '', !!a.actif, () => { i.action(a.id); commandes(); legende(); }));
      if (spectacle) ligne('Le défilé des matières', 'Douze minutes à regarder, sans rien faire.', false, () => spectacle.demarrer());
      E.feuille(famille().nom, boite);
    }
    function reglages() {
      const i = courant.inst, R = i.reglages(), boite = el('div', 'ch-regler');
      for (const [titre, groupes] of [['La matière', ['matiere']], ['Les règles', ['loi', 'temps', 'outil', 'avance']]]) {
        if (!R.some((r) => groupes.includes(r.groupe || 'avance'))) continue;
        boite.appendChild(el('h3', '', titre)); boite.appendChild(N.panneau(i, groupes));
      }
      E.feuille('Régler', boite);
    }
    function commandes() {
      rang.innerHTML = '';
      const i = courant && courant.inst; if (!i) return;
      const outils = !i.bouchon && i.outils ? i.outils() : [];
      if (choixOutil && outils.length) {
        outils.forEach((t) => bouton(rang, (t.icone || '') + '<span>' + esc(t.nom) + '</span>', () => { i.outil(t.id); choixOutil = false; commandes(); }, { 'aria-pressed': String(!!t.actif), 'aria-label': t.nom }));
        rang.classList.add('ch-choix-outil'); return;
      }
      rang.classList.remove('ch-choix-outil');
      bouton(rang, '<span>' + esc(COURTS[id]) + '</span><i>▾</i>', experiences, { 'aria-label': 'Changer d’expérience' }).classList.add('ch-banc');
      if (i.bouchon) return;
      const t = outils.find((x) => x.actif);
      if (t) bouton(rang, t.icone || esc(t.nom), () => { choixOutil = true; commandes(); }, { 'aria-label': 'Outil : ' + t.nom, title: t.nom }).classList.add('ch-outil');
      const mode = (i.actions ? i.actions() : []).find((a) => a.actif);
      if (i.revoir && i.recommencer) bouton(rang, '↻', () => { i.recommencer(); ctx.toast('Deux étoffes unies : regarde les motifs naître.'); }, { 'aria-label': i.revoir, title: i.revoir }).classList.add('ch-pause');
      if (mode) bouton(rang, '✕ ' + esc(mode.court || (mode.id === 'plat' ? 'À plat' : mode.nom)), () => { i.action(mode.id); commandes(); legende(); }, { 'aria-pressed': 'true' });
      else if (i.prereglages().length) bouton(rang, 'Départs', () => E.feuille('Départs', N.departs(i, () => { E.fermerFeuille(); commandes(); legende(); })));
      if (i.reglages().length) bouton(rang, 'Régler', reglages);
      if (i.pause) { const b = bouton(rang, i.enPause() ? '▶' : '❚❚', () => { i.pause(!i.enPause()); commandes(); }); b.setAttribute('aria-label', i.enPause() ? 'Reprendre' : 'Pause'); b.classList.add('ch-pause'); }
    }
    function marquer() {
      const f = famille();
      E.racine.querySelectorAll('.e-onglet').forEach((b, k) => b.setAttribute('aria-selected', String(FAMILLES[k] === f)));
      vus['f:' + f.id] = id;
    }
    function tailler(v) { v.inst.taille(v.hote.clientWidth, v.hote.clientHeight, window.devicePixelRatio || 1); v.l = v.hote.clientWidth; v.h = v.hote.clientHeight; }
    /* ── ouvrir sans geler : les programmes du métier se compilent d'abord (VGL.preparer), pendant que le précédent reste vivant ── */
    const prets = {}; let voulu = null;
    function preparation(b, urgent) {
      const def = CH.bancs[b]; let p = prets[b];
      if (p) { if (urgent && p.w) p.w.presser(); return p; }
      p = prets[b] = { hote: el('div', 'ch-hote'), w: null, fini: true, promesse: Promise.resolve() }; p.hote.dataset.banc = b;
      try {
        if (def && def.programmes && window.VGL && window.VGL.preparer) {
          let gl;
          if (def.partagee) gl = N.partage().gl;
          else { const c = document.createElement('canvas'); gl = c.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false }); if (gl) p.hote.toilePrete = c; }
          if (gl) {
            p.fini = false; p.w = window.VGL.preparer(gl, def.programmes(), { urgent, calme: () => !document.hidden && !(spectacle && spectacle.enCours()) });
            p.promesse = p.w.promesse.then(() => window.VGL.apres(gl, 1500)).then(() => { p.fini = true; });
          }
        }
      } catch (e) { console.warn(e); p.fini = true; }
      return p;
    }
    let repos = 0;
    function preparerVoisins() {
      clearTimeout(repos);
      repos = setTimeout(() => {
        const f = famille(); if (!f || voulu !== id) return;
        const suite = [...f.bancs, ...FAMILLES.map((x) => vus['f:' + x.id] || x.bancs[0])].find((b) => existe(b) && !vus[b] && !prets[b]);
        if (suite) preparation(suite, false).promesse.then(preparerVoisins);
      }, 2500);
    }
    function montrer() {
      if (courant) courant.hote.hidden = false;
      tailler(courant); if (ctx.reduit && !courant.apaise) apaiserUn(courant.inst, true); courant.apaise = true; marquer(); commandes(); legende(); preparerVoisins();
    }
    function ouvrir(nouveau, deSuite) {   // deSuite : le défilé et le carnet se servent de l’instance aussitôt
      if (nouveau === voulu && (!deSuite || id === nouveau)) return;
      E.fermerFeuille(); choixOutil = false; voulu = nouveau;
      const installer = () => {
        if (voulu !== nouveau) return;
        if (courant) { courant.inst.actif(false); courant.hote.hidden = true; son && son.silence(); }
        id = nouveau;
        if (!vus[id]) {
          let hote = (prets[id] || {}).hote || el('div', 'ch-hote'); hote.dataset.banc = id; scene.appendChild(hote); delete prets[id];
          let inst;
          try { inst = (CH.bancs[id] || bouchon(id)).creer(hote, ctx); }
          catch (e) { console.error(e); hote.innerHTML = ''; inst = bouchon(id).creer(hote, ctx); ctx.toast('Cette expérience n’a pas pu s’ouvrir sur cet appareil.'); }
          vus[id] = { hote, inst };
        }
        courant = vus[id]; courant.hote.hidden = false; courant.inst.actif(true); montrer();
      };
      if (nouveau === id) { installer(); return; }
      if (vus[nouveau] || deSuite) { installer(); return; }
      const p = preparation(nouveau, true);
      if (p.fini) installer(); else { if (courant) ctx.toast('On monte le métier…'); p.promesse.then(installer); }
    }
    window.addEventListener('resize', () => courant && tailler(courant));
    let prec = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      if (!document.hidden && courant && !gele) { courant.inst.image(t / 1000, dt); if (juge && !(spectacle && spectacle.enCours())) juge.image(); }
      requestAnimationFrame(boucle);
    }
    /* toucher le monde fait revenir les commandes (géré par l'écrin) */
    const depart = (location.hash.slice(1) in BANCS && location.hash.slice(1)) || (existe('deux-fils') ? 'deux-fils' : 'tailleur');
    ouvrir(depart);
    requestAnimationFrame(boucle);
    juger(E.qualite());
    window.__ch = { ouvrir, ctx, E, carnet, spectacle, /* essais : arrêter le dessin, ou dessiner une seule image */ geler(o) { gele = !!o; }, dessiner(dt) { if (courant) courant.inst.image(performance.now() / 1000, dt || 0.016); }, get juge() { return juge; }, get id() { return id; }, get instance() { return courant && courant.inst; } };
  };
})(window.CH);
