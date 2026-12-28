/* La Lettre dans le sirop · la coquille : la cuve occupe tout ; au repos, rien que la cuve.
   Au toucher : les mondes (en bas), et au-dessus quelques gestes (lumière, pause, annuler, tirer une feuille, plus).
   Elle ne connaît que le contrat des bancs (CONTRAT.md). */
(function (SI) {
  'use strict';
  const N = SI.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    pause: P('<path d="M9 5v14M15 5v14"/>'), lecture: P('<path d="M8 5l11 7-11 7z"/>'),
    annuler: P('<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>'),
    lumiere: P('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v3M12 18.5v3M2.500 12h3M18.500 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'),
    plus: P('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    feuille: P('<path d="M6 3h9l4 4v14H6zM15 3v4h4"/><path d="M9 13c2-3 4 2 6-1M9 17h6"/>'),
    departs: P('<path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z"/>'),
    reglages: P('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'),
    remettre: P('<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4"/>'),
    aide: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>'),
    son: P('<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M18.8 6.8a7 7 0 0 1 0 10.4"/>'),
    muet: P('<path d="M4 10v4h4l5 4V6L8 10zM17 9.5l5 5M22 9.5l-5 5"/>'),
    plein: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    spectacle: P('<path d="M20 14.5A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/>'),
    lettre: P('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6"/><path d="M12 8.400V3"/>'),
    deux: P('<circle cx="7" cy="12" r="5"/><circle cx="17" cy="12" r="5"/><circle cx="7" cy="12" r="1.5"/><circle cx="17" cy="12" r="1.5"/>'),
    cuves: P('<path d="M3 8c3-3 4 3 7 0s4 3 7 0 3 1 4 0M3 13c3-3 4 3 7 0s4 3 7 0 3 1 4 0M3 18c3-3 4 3 7 0s4 3 7 0 3 1 4 0"/>'),
    presse: P('<path d="M5 3h14M12 3v6M8 9h8v3H8zM4 17h16M5 17v4M19 17v4M7 14.500h10"/>'),
    livre: P('<path d="M12 6c-2-2-5-2.500-8-2v15c3-.5 6 0 8 2 2-2 5-2.500 8-2V4c-3-.500-6 0-8 2zM12 6v15"/>')
  };
  SI.icones = IC;
  const CUVES = ['sillage', 'rivieres', 'champignons', 'aquarium'];
  const NOMS = {
    lettre: ['La lettre', 'Deux cylindres, une manivelle : l’encre se perd, puis revient.'],
    'deux-lettres': ['Deux lettres', 'Deux cuves jumelles, une seule différence.'],
    sillage: ['L’allée de tourbillons', 'Des filets d’encre rencontrent un galet.'],
    rivieres: ['Deux rivières', 'Deux couches glissent et s’enroulent.'],
    champignons: ['Les champignons d’encre', 'Le lourd tombe, le léger remonte.'],
    aquarium: ['L’aquarium', 'Une goutte, et sa lente floraison.'],
    presse: ['La presse', 'Garder un instant sur du papier.']
  };
  const AIDE = '<p><b>La lettre.</b> Entre deux cylindres, un sirop très épais. Tourne la manivelle : le dessin s’étire jusqu’à disparaître. Tourne dans l’autre sens : il revient. Rien n’est rejoué, c’est le liquide qui retourne sur ses pas.</p><p><b>Les cuves.</b> Quatre courants calculés : un galet, deux rivières, des champignons, des gouttes.</p><p><b>Tirer une feuille</b> pose un papier sur la cuve et garde ce qui s’y trouve à cet instant.</p><p><b>Références.</b> G. I. Taylor, film « Low Reynolds Number Flows », 1967. E. M. Purcell, « Life at low Reynolds number », 1977. Th. von Kármán, 1911. Lord Kelvin et H. von Helmholtz. Lord Rayleigh et G. I. Taylor.</p><p class="e-note">Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Le détail est dans le fichier LICENCES.txt.</p>';

  function bouchon(id, nom, texte) {
    return {
      id, nom, phrase: texte, bouchon: true,
      creer(hote) {
        const d = el('div', 'si-bouchon', '<i></i><b>' + esc(nom) + '</b><p>' + esc(texte) + '</p><small>Cette cuve n’est pas encore remplie.</small>'); hote.appendChild(d);
        return { taille() {}, image() {}, pause() {}, enPause: () => false, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: id }), restaurer() {}, champ: null, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() { d.remove(); } };
      }
    };
  }

  SI.demarrer = function () {
    document.body.classList.add('si-page');
    const scene = el('div', 'si-scene'); document.body.appendChild(scene);
    const bancs = {};
    for (const id in NOMS) bancs[id] = SI.bancs[id] || bouchon(id, NOMS[id][0], NOMS[id][1]);
    const vivants = {};
    let courant = null, E = null, son = null, endormi = false, source = null, dernierCuve = 'sillage';
    let lumiere = 'blanc';
    try { const l = localStorage.getItem('sirop:lumiere'); if (N.LUMIERES.some((x) => x.id === l)) lumiere = l; } catch (e) { /* sans stockage */ }
    const reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const actuel = () => vivants[courant];
    const qualites = [];
    const spectacle = () => !!(SI.spectacle && SI.spectacle.actif());

    const bas = el('div', 'si-bas');
    const outils = el('div', 'si-outils', '', { role: 'toolbar', 'aria-label': 'Outils' });
    const barre = el('div', 'si-barre', '', { role: 'toolbar', 'aria-label': 'Commandes' });
    bas.append(outils, barre);
    const bulle = el('div', 'si-bulle'); bulle.hidden = true;
    let bulleT = 0, btnPause = null, pauseVue = null;

    /* téléphone couché (sirop.css) : onglets en une bande fine en bas, outils et commandes en colonne à droite */
    const couche = () => window.innerHeight <= 480 && window.innerWidth > window.innerHeight;
    const marges = () => (couche() ? { haut: courant === 'presse' ? 6 : 8, bas: 58, droite: courant === 'presse' ? 0 : 104 } : courant === 'presse' ? { haut: 12, bas: 84 } : window.innerHeight < 500 ? { haut: 8, bas: 124 } : { haut: 16, bas: 142 });
    const bouton = (ou, icone, nom, fn, texte, cls) => {
      const b = el('button', 'si-puce' + (cls ? ' ' + cls : ''), icone + (texte ? '<span>' + esc(texte) + '</span>' : ''), { type: 'button', 'aria-label': nom, title: nom });
      b.addEventListener('click', () => fn(b)); ou.appendChild(b); return b;
    };
    function majPause(force) {
      const i = actuel() && actuel().inst;
      if (!btnPause || !i) return;
      const p = !!(i.enPause && i.enPause());
      if (p === pauseVue && !force) return;
      pauseVue = p; btnPause.innerHTML = p ? IC.lecture : IC.pause; btnPause.setAttribute('aria-label', p ? 'Lecture' : 'Pause');
    }
    function eclairer(id) {
      lumiere = id;
      try { localStorage.setItem('sirop:lumiere', id); } catch (e) { /* */ }
      for (const k in vivants) vivants[k].inst.regler('lumiere', id);
      document.body.dataset.lumiere = id;
    }
    function majBarre() {
      const a = actuel(); if (!a) return;
      const i = a.inst;
      barre.innerHTML = ''; outils.innerHTML = ''; btnPause = null;
      bas.hidden = courant === 'presse';
      if (bas.hidden) return;
      if (window.innerHeight >= 500) bouton(barre, IC.lumiere, 'Changer la lumière', changerLumiere);
      btnPause = bouton(barre, IC.pause, 'Pause', () => { i.pause(!i.enPause()); majPause(true); }); majPause(true);
      if (i.annuler) bouton(barre, IC.annuler, 'Annuler le dernier geste', () => i.annuler());
      const presser = bouton(barre, IC.feuille, 'Tirer une feuille de cet instant', () => tirer(), 'Tirer', 'si-tirer'); presser.disabled = !i.champ;
      bouton(barre, IC.plus, 'Plus de commandes', menu);
      const liste = i.outils ? i.outils() : [];
      if (liste.length > 1) liste.forEach((o) => bouton(outils, o.icone || esc(o.nom), o.nom, () => { i.outil(o.id); majBarre(); }, o.icone ? '' : null).setAttribute('aria-pressed', String(!!o.actif)));
    }
    function changerLumiere() {
      const k = (N.LUMIERES.findIndex((x) => x.id === lumiere) + 1) % N.LUMIERES.length;
      eclairer(N.LUMIERES[k].id); E.toast(N.LUMIERES[k].nom);
    }
    function menu() {
      const a = actuel(), i = a.inst, boite = el('div', 'si-menu');
      const item = (icone, nom, fn) => bouton(boite, icone, nom, fn, nom, 'si-item');
      if (window.innerHeight < 500) item(IC.lumiere, 'Changer la lumière', () => { E.fermerFeuille(); changerLumiere(); });
      if (i.prereglages().length) item(IC.departs, 'Départs', () => E.feuille('Départs', N.departs(i, () => { E.fermerFeuille(); majBarre(); })));
      if (i.reglages().length) item(IC.reglages, 'Réglages de cette cuve', () => E.feuille('Réglages de cette cuve', N.panneau(i)));
      if (i.remettre) item(IC.remettre, 'Recommencer ce départ', () => { i.remettre(); E.fermerFeuille(); });
      if (SI.spectacle) item(IC.spectacle, 'Le grand spectacle des encres', () => { E.fermerFeuille(); SI.spectacle.lancer(app); });
      if (son) item(son.actif() ? IC.son : IC.muet, son.actif() ? 'Son : oui' : 'Son : non', () => { son.basculer(); E.fermerFeuille(); });
      item(IC.aide, 'Comment ça marche', () => E.feuille('La Lettre dans le sirop', AIDE));
      if (window.SOCLE && window.SOCLE.plein && window.SOCLE.plein.disponible()) item(IC.plein, 'Plein écran', () => { window.SOCLE.plein.basculer(); E.fermerFeuille(); });
      item(IC.reglages, 'Réglages généraux', () => E.ouvrirReglages());
      E.feuille('Plus', boite);
    }
    function choisirCuve() {
      const boite = el('div', 'si-departs');
      for (const id of CUVES) {
        const b = el('button', 'si-depart si-cuve si-cuve-' + id, '<i></i><span><b>' + esc(NOMS[id][0]) + '</b><small>' + esc(NOMS[id][1]) + '</small></span>', { type: 'button', 'aria-pressed': String(id === courant) });
        b.addEventListener('click', () => { E.fermerFeuille(); ouvrirDoux(id); });
        boite.appendChild(b);
      }
      E.feuille('Les quatre cuves', boite);
    }

    const prets = {}; let voulu = 'lettre';
    function creerBanc(id) {
      const hote = (prets[id] && prets[id].hote) || el('div', 'si-hote'); delete prets[id]; scene.appendChild(hote);
      const v = { hote, inst: null };
      vivants[id] = v;
      const ctx = N.creerCtx({
        son: { jouer: (g2, o) => son && son.jouer(g2, o), continu: (g2, o) => son && son.continu(g2, o) }, marges,
        emettre(type, d) { if (type === 'reglages' && courant === id && v.inst) majBarre(); if (type === 'retour' && son) son.jouer('retour', { force: d && d.qualite }); },
        toast: (t) => { if (!spectacle()) E.toast(t, 3600); },
        feuille: (t, n) => E.feuille(t, n), fermerFeuille: () => E.fermerFeuille(),
        expliquer(texte, px, py) {
          bulle.textContent = texte; bulle.hidden = false;
          const l = Math.min(280, window.innerWidth - 24); bulle.style.width = l + 'px';
          bulle.style.left = Math.max(12, Math.min(window.innerWidth - l - 12, (px == null ? window.innerWidth / 2 : px) - l / 2)) + 'px';
          bulle.style.top = Math.max(12, (py == null ? window.innerHeight * 0.3 : py) - bulle.offsetHeight - 28) + 'px';
          clearTimeout(bulleT); bulleT = setTimeout(() => { bulle.hidden = true; }, 5200);
        }
      });
      ctx.qualite.regler(niveau(), E.echelle()); qualites.push(ctx.qualite);
      try { v.inst = bancs[id].creer(hote, ctx); }
      catch (x) { console.warn(x); hote.innerHTML = ''; v.inst = bouchon(id, NOMS[id][0], 'Cette cuve n’a pas pu s’ouvrir sur cet appareil.').creer(hote); }
      v.inst.regler('lumiere', lumiere);
      return v;
    }
    function tailler() { const a = actuel(); if (a) a.inst.taille(a.hote.clientWidth || window.innerWidth, a.hote.clientHeight || window.innerHeight, window.devicePixelRatio || 1); }
    function ouvrir(id, o) {
      if (!bancs[id]) return null;
      bulle.hidden = true;
      voulu = id;
      if (id === courant) return actuel();
      const avant = actuel();
      /* fondu (spectacle) : l'ancienne image reste à l'écran, figée, le temps que la nouvelle apparaisse dessous */
      if (avant) { avant.inst.actif(false); if (!(o && o.garder)) avant.hote.hidden = true; }
      courant = id;
      if (CUVES.includes(id)) dernierCuve = id;
      const v = vivants[id] || creerBanc(id);
      v.hote.hidden = false; v.hote.style.opacity = ''; v.hote.style.zIndex = ''; v.inst.actif(true); tailler(); majBarre(); majOnglets();
      return v;
    }
    /* au premier passage une cuve met un moment à se remplir : on le dit avant de bloquer */
    function ouvrirDoux(id) {
      voulu = id;
      if (vivants[id] || !bancs[id] || bancs[id].bouchon) return ouvrir(id);
      if (!bancs[id].programmes) { E.toast('La cuve se remplit…', 1800); requestAnimationFrame(() => setTimeout(() => ouvrir(id), 30)); return null; }
      const p = preparation(id, true);
      if (p.fini) return ouvrir(id);
      if (courant) E.toast('La cuve se remplit…', 1800);
      p.promesse.then(() => { if (voulu === id) { ouvrir(id); preparerVoisins(); } });
      return null;
    }
    /* les programmes d'une cuve compilés d'avance (VGL.preparer) : la précédente reste vivante, les voisines au repos */
    function preparation(id, urgent) {
      const def = bancs[id]; let p = prets[id];
      if (p) { if (urgent && p.w) p.w.presser(); return p; }
      p = prets[id] = { hote: el('div', 'si-hote'), w: null, fini: true, promesse: Promise.resolve() };
      try {
        const c = document.createElement('canvas'), gl = window.VGL && window.VGL.preparer && c.getContext('webgl2', def.toile);
        if (gl) {
          p.hote.toilePrete = c; p.fini = false;
          p.w = window.VGL.preparer(gl, def.programmes(), { urgent, calme: () => !document.hidden && !spectacle() });
          p.promesse = p.w.promesse.then(() => window.VGL.apres(gl, 1500)).then(() => { p.fini = true; });
        }
      } catch (e) { console.warn(e); p.fini = true; }
      return p;
    }
    let repos = 0;
    function preparerVoisins() {
      clearTimeout(repos);
      repos = setTimeout(() => {
        const suite = [dernierCuve, 'deux-lettres', 'lettre'].find((x) => bancs[x] && bancs[x].programmes && !vivants[x] && !prets[x]);
        if (suite) preparation(suite, false).promesse.then(preparerVoisins);
      }, 2500);
    }
    /* la presse reçoit le banc en cours : son champ, son titre, son état ; `vivre` le fait avancer hors de vue */
    function sourceDe(id) {
      const v = vivants[id];
      if (!v || !v.inst.champ) return null;
      let t = 0;
      return {
        banc: id, titre: () => (v.inst.titre ? v.inst.titre() : NOMS[id][0]), champ: (o) => v.inst.champ(o), champDiffere: v.inst.champDiffere ? (o) => v.inst.champDiffere(o) : null, etat: () => v.inst.etat(),
        vivre(dt) { t += dt; if (v.inst.vivre) v.inst.vivre(dt); else { v.inst.actif(true); v.inst.image(performance.now() / 1000 + t * 1e-3, dt); } },
        /* les réglages en clair, pour la légende du livre */
        resume: () => v.inst.reglages().filter((r) => r.type === 'curseur' || (r.type === 'choix' && r.cle !== 'encre' && r.cle !== 'regard')).slice(0, 5)
          .map((r) => r.nom.toLowerCase() + ' ' + (r.type === 'curseur' ? N.nombre(r.valeur, r.pas) + (r.unite ? ' ' + r.unite : '') : String(((r.options || []).find((o) => o.id === r.valeur) || {}).nom || r.valeur).toLowerCase())).join(' · ')
      };
    }
    function tirer(o) {
      if (courant !== 'presse') source = sourceDe(courant);
      const v = ouvrir('presse', o);
      if (v && v.inst.poser) v.inst.poser(source);
    }

    const TABS = ['lettre', 'deux-lettres', 'cuves', 'presse', 'livre'];
    const onglet = () => (CUVES.includes(courant) ? 'cuves' : courant);
    const majOnglets = () => E.racine.querySelectorAll('.e-onglet').forEach((b, i) => b.setAttribute('aria-selected', String(TABS[i] === onglet())));
    const onglets = [
      { id: 'lettre', nom: 'La lettre', icone: IC.lettre, action: () => ouvrirDoux('lettre') },
      { id: 'deux-lettres', nom: 'Deux lettres', icone: IC.deux, action: () => ouvrirDoux('deux-lettres') },
      { id: 'cuves', nom: 'Cuves', icone: IC.cuves, action: () => { if (!CUVES.includes(courant)) ouvrirDoux(dernierCuve); choisirCuve(); } },
      { id: 'presse', nom: 'Presse', icone: IC.presse, action: () => tirer() },
      { id: 'livre', nom: 'Livre', icone: IC.livre, action: () => { if (SI.livre) SI.livre.ouvrir(app); else E.feuille('Le petit livre des courants', el('p', '', 'La reliure attend ses premières planches.')); } }
    ];

    /* changer de lieu referme d'abord la feuille ouverte : la liste des cuves ne reste pas par-dessus la Presse ou le Livre */
    for (const o of onglets) { const aller = o.action; o.action = () => { E.fermerFeuille(); aller(); }; }

    let autoNiveau = 'normal', autoEchelle = 1;
    /* un juge par cuve (brique qualite) : d'abord le niveau (grille de calcul), puis la définition ; il remonte. */
    const juges = {};
    function juger() {
      if (!window.QUALITE || E.qualite() !== 'auto' || navigator.webdriver) return;
      const id = courant;
      if (id === 'presse' || id === 'livre') return;
      if (!juges[id]) juges[id] = window.QUALITE.creer({ niveaux: ['eco', 'normal'], cle: 'voyages-sirop-' + id, depart: 'normal', cible: 30, echelleMin: 0.8, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, attenteMontee: 25, prudence: true, surChange: () => appliquerQualite() });
      else juges[id].image();
      const q = juges[id];
      if (q.niveau !== autoNiveau || Math.abs(q.echelle - autoEchelle) > 0.001) appliquerQualite();
    }
    const niveau = () => { const q = E ? E.qualite() : 'auto'; return q === 'haute' ? 'beau' : q === 'eco' ? 'eco' : q === 'moyenne' ? 'normal' : autoNiveau; };
    function appliquerQualite() {
      if (!E) return;
      const q = juges[courant];
      autoNiveau = q ? q.niveau : 'normal'; autoEchelle = q ? q.echelle : 1;
      const echelle = E.qualite() === 'auto' ? autoEchelle * (autoNiveau === 'eco' ? 0.85 : 1) : E.echelle();
      qualites.forEach((q) => q.regler(niveau(), echelle)); tailler();
    }
    E = window.ECRIN.creer({
      hote: document.body, cle: 'sirop', titre: 'La Lettre dans le sirop', peau: 'discrete', delai: 12,
      medaillon: false, plein: false, reglages: false, onglets, qualite: { change: () => appliquerQualite() }
    });
    E.racine.classList.add('si-ecrin');
    E.ui.append(bas);
    E.racine.appendChild(bulle);
    /* interface endormie : le toucher qui la réveille ne doit rien actionner de ce qui était effacé sous le doigt */
    let pose = null, dormait = false;
    window.addEventListener('pointerdown', (e) => { pose = e.target; dormait = E.racine.classList.contains('repos'); }, true);
    window.addEventListener('click', (e) => { if (dormait && e.detail > 0 && pose && !e.target.contains(pose) && !pose.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);

    const app = {
      E, reduit, instance: () => actuel().inst, banc: () => courant, def: (id) => bancs[id], noms: NOMS,
      ouvrir: (id, o) => ouvrir(id, o), tirer, reprise: null, son: { jouer: (g2, o) => son && son.jouer(g2, o), continu: (g2, o) => son && son.continu(g2, o) },
      /* revenir à l'instant d'une planche : la vraie cuve, dans l'état gardé */
      rouvrir(pl) {
        if (!pl || !pl.banc || !pl.etat) return false;
        const v = ouvrir(pl.banc);
        if (!v) return false;
        try { v.inst.restaurer(pl.etat); v.inst.regler('lumiere', lumiere); } catch (e) { console.warn(e); E.toast('Cette planche ne peut pas rouvrir sa cuve.'); return false; }
        app.reprise = pl; majBarre(); E.reveiller();
        E.toast('La cuve, à l’instant de la feuille. Change un détail, puis tire à nouveau.', 4200);
        return true;
      }, toast: (t, ms) => E.toast(t, ms), majBarre: () => majBarre(), lumiere: (id) => (id ? eclairer(id) : lumiere),
      hote: (id) => vivants[id] && vivants[id].hote, instanceDe: (id) => vivants[id] && vivants[id].inst, tailler: () => tailler(),
      endormir(oui) { endormi = !!oui; const a = actuel(); if (a) { a.inst.actif(!oui); a.hote.hidden = !!oui; if (!oui) tailler(); } }
    };
    SI.app = app;
    if (SI.son) son = SI.son.creer(app);
    window.addEventListener('resize', tailler);
    document.body.dataset.lumiere = lumiere;
    ouvrirDoux('lettre');
    let prec = 0;
    function boucle(t) {
      requestAnimationFrame(boucle);
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      if (document.hidden) return;
      if (spectacle()) { try { SI.spectacle.image(); } catch (e) { console.warn(e); } return; }
      if (endormi) return;
      const a = actuel(); if (!a) return;
      try { a.inst.image(t / 1000, dt); } catch (e) { console.warn(e); }
      juger();
      majPause();
    }
    requestAnimationFrame(boucle);
    window.__si = { app, get instance() { return actuel() && actuel().inst; } };
    return app;
  };
})(window.SI);
