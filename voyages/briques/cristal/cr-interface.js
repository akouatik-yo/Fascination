/* Le Cristal · la coquille : la matière occupe tout ; au repos elle reste seule. En bas, les lieux (la cabane et les six
   expériences) ; au-dessus, les gestes du moment ; le reste dans un tiroir. Elle ne connaît que le contrat (CONTRAT.md) :
   boucle unique, un seul banc éveillé, l'image quittée s'efface par-dessus la suivante. */
(function (CR) {
  'use strict';
  const N = CR.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const LIEUX = [
    { id: 'rebord', nom: 'Cabane', titre: 'La cabane', phrase: 'Touche un objet pour y plonger. Fais glisser pour regarder.', icone: P('<path d="M3 11l9-7 9 7M5 10v10h14V10M9 20v-6h6v6"/>') },
    { id: 'flocon', nom: 'Flocon', titre: 'Le flocon', phrase: 'Un flocon pousse. Chaque couche garde la trace de l’air traversé.', icone: P('<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>') },
    { id: 'vitre', nom: 'Vitre', titre: 'La vitre', phrase: 'Le givre gagne la fenêtre.', icone: P('<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3v18M4 12h16M6 19c2-1 3-3 3-6M18 5c-2 1-3 3-3 5"/>') },
    { id: 'cuve', nom: 'Cuve', titre: 'La cuve', phrase: 'Une eau plus froide que la glace, et toujours liquide.', icone: P('<path d="M4 5h16l-1.5 15h-13zM5 10c3 1.6 5-1.6 8 0s4 .4 6-.6"/>') },
    { id: 'pierre', nom: 'Pierres', titre: 'Les pierres', phrase: 'Un caillou fermé. Que cache-t-il ?', icone: P('<path d="M12 2l5 8-2 11H9L7 10zM7 10l5 2 5-2M12 12v9"/>') },
    { id: 'jardin', nom: 'Jardin', titre: 'Le jardin de cristaux', phrase: 'Des verres, un fil, un germe.', icone: P('<path d="M7 21h10l1-9H6zM12 3v12M9.5 15l2.5-3 2.5 3-2.5 2z"/>') },
    { id: 'lanterne', nom: 'Lanterne', titre: 'La lanterne', phrase: 'Tes plaques de verre, sur le mur.', icone: P('<path d="M5 9h9v9H5zM14 11l6-3v11l-6-3M8 9V5h3v4M4 21h12"/>') }
  ];
  const LIEU = Object.fromEntries(LIEUX.map((x) => [x.id, x]));
  const IC = {
    regler: P('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    plaque: P('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M12 8.5v8M8.5 10.5l7 4M15.500 10.5l-7 4"/>'),
    pause: P('<path d="M9 6v12M15 6v12"/>'), lire: P('<path d="M8 5l11 7-11 7z"/>')
  };
  const AIDE = '<p>Tout est posé près de la même fenêtre. Touche un objet du rebord pour y entrer ; l’onglet « Cabane » te ramène.</p><p>Dans chaque expérience, agis directement sur la matière. Le bouton à curseurs ouvre les réglages et les départs.</p><p><b>En plaque</b> garde la pièce du moment dans ton cabinet ; la lanterne la projette au mur.</p><p class="e-note">Touche l’écran pour faire revenir les commandes.</p>';
  const CREDITS = '<p><b>Croissance du flocon</b> : automate de C. A. Reiter, 2005 ; adaptation snowflake-grower (© Olivier Giulieri, licence MIT). <b>Champ de phase</b> : R. Kobayashi, 1993. <b>Cristaux de neige</b> : U. Nakaya, K. G. Libbrecht.</p><p class="e-note">Images de la cabane composées pour ce module. Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Le détail est dans LICENCES.txt.</p>';

  function bouchon(id) {
    const d0 = LIEU[id];
    return {
      id, nom: d0.titre, phrase: d0.phrase,
      creer(hote) {
        const d = el('div', 'cr-bouchon', '<i></i><b>' + esc(d0.titre) + '</b><p>' + esc(d0.phrase) + '</p><p>Bientôt sur le rebord.</p>'); hote.appendChild(d);
        return { bouchon: true, taille() {}, image() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: id }), restaurer() {}, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() { d.remove(); } };
      }
    };
  }

  const NIVEAUX = { eco: ['eco', 0.6], moyenne: ['normal', 0.8], haute: ['beau', 1] };
  /* Le juge automatique. La durée d'une image ne mesure pas la charge (un écran peut plafonner à 30 images par seconde) :
     on chronomètre le calcul, et l'on ne retient la durée d'image que lorsqu'elle tombe sous 22 images par seconde. */
  function juge(regler) {
    const PALIERS = [['eco', 0.6], ['eco', 0.75], ['normal', 0.85], ['normal', 1], ['beau', 1]];
    let k = 3, calc = [], dur = [], depuis = 0, bonnes = 0, calme = 2;
    return {
      mesurer(dt, ms) {
        if (dt > 0.45) return;                                   // retour d'onglet, longue préparation
        if (calme > 0) { calme -= dt; return; }
        calc.push(ms); dur.push(dt * 1000); depuis += dt;
        if (depuis < 4 || calc.length < 12) return;
        const med = (t) => t.slice().sort((a, b) => a - b)[t.length >> 1];
        const c = med(calc), d = med(dur);
        calc = []; dur = []; depuis = 0;
        if ((c > 24 || d > 46) && k > 0) { k--; bonnes = 0; calme = 3; regler(...PALIERS[k]); }
        else if (c < 7 && d < 36) { if (++bonnes >= 4 && k < PALIERS.length - 1) { k++; bonnes = 0; calme = 3; regler(...PALIERS[k]); } }
        else bonnes = 0;
      },
      remettre() { calc = []; dur = []; depuis = 0; calme = 2; },
      courant: () => PALIERS[k]
    };
  }

  CR.demarrer = function (o) {
    o = o || {};
    document.body.classList.add('cr-page');
    const scene = el('div', 'cr-scene'); document.body.appendChild(scene);
    const vus = {}, dernieresCibles = { vitre: 'fenetre' };
    let rang = null, id = null, courant = null, E = null, legendeT = 0, demande = null, occupe = false, gele = false, choixOutil = false, mode = 'auto', venuDuRebord = false;
    const son = CR.son ? CR.son.creer() : null;
    const ctx = N.creerCtx({
      marges: () => ({ haut: 60, bas: id === 'rebord' ? 76 : Math.max(122, rang ? 84 + rang.offsetHeight : 0) }),
      son: son || undefined,
      aller: (vers, cible, donnees) => aller(vers, cible, donnees),
      emettre(type) { if (type === 'reglages' || type === 'neuf') { commandes(); if (type === 'neuf') legende(); } },
      toast: (t) => E && E.toast(t),
      feuille: (t, n) => (E ? E.feuille(t, n) : null),
      fermerFeuille: () => E && E.fermerFeuille()
    });
    /* réservé au rebord : les objets qui ouvrent une feuille et non un lieu */
    ctx.action = (a) => { if (a === 'plaques') cabinet(); else if (a === 'atlas') atlas(); };
    const J = juge((n, e) => { if (mode === 'auto') ctx.qualite.regler(n, e); });
    function juger(v) { mode = v; if (v === 'auto') ctx.qualite.regler(...J.courant()); else ctx.qualite.regler(...(NIVEAUX[v] || NIVEAUX.moyenne)); J.remettre(); }
    const cabinet = () => CR.plaques && CR.plaques.ouvrirCabinet(ctx);
    const atlas = () => CR.fiches && CR.fiches.ouvrir(ctx, id);

    E = window.ECRIN.creer({
      hote: document.body, cle: 'cristal', titre: 'Le Cristal', peau: 'discrete', delai: o.delai || 9, medaillon: false,
      qualite: { defaut: 'auto', change: (v) => juger(v) },
      son: son ? { defaut: false, change: (v) => son.actif(v), aide: 'Tintements, souffle, craquements. Coupé au départ.' } : undefined,
      outils: [{ id: 'plaques', icone: IC.plaque, titre: 'Le cabinet des plaques', action: cabinet }, { id: 'atlas', icone: 'livre', titre: 'Petit atlas', action: atlas }],
      cbCache: () => son && son.suspendre(), cbVisible: () => { son && son.reprendre(); J.remettre(); },
      onglets: LIEUX.map((x) => ({ id: x.id, nom: x.nom, icone: x.icone, action: () => { if (courant && courant.inst.annuler) courant.inst.annuler(); aller(x.id); } })),
      doux: () => apaiser(),
      aide: { html: AIDE + '<h3>Crédits</h3>' + CREDITS }
    });
    E.racine.classList.add('cr-ecrin');
    Object.defineProperty(ctx, 'reduit', { configurable: true, get: () => !!(E && E.doux()) });
    function apaiser() {
      document.body.classList.toggle('cr-doux', ctx.reduit);
      Object.values(vus).forEach((v) => { if (v && v.inst.doux) v.inst.doux(ctx.reduit); });
    }
    document.body.classList.toggle('cr-doux', ctx.reduit);
    new MutationObserver(() => document.body.classList.toggle('cr-repos', E.racine.classList.contains('repos'))).observe(E.racine, { attributes: true, attributeFilter: ['class'] });
    if (son && E.son()) { const premier = () => { son.actif(E.son()); window.removeEventListener('pointerdown', premier); }; window.addEventListener('pointerdown', premier); }

    const bas = el('div', 'cr-bas'); rang = el('nav', 'cr-rang', '', { 'aria-label': 'Commandes' });
    const leg = el('div', 'cr-legende', '', { 'aria-live': 'polite' });
    bas.append(rang); E.ui.append(bas); bas.prepend(leg);
    const bouton = (parent, html, fn, attrs) => { const b = el('button', 'cr-puce', html, Object.assign({ type: 'button' }, attrs)); b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(b); }); parent.appendChild(b); return b; };
    const essayer = (f, d) => { try { return f(); } catch (e) { console.error(e); return d; } };

    function legende(titreLibre) {
      const i = courant && courant.inst; if (!i) return;
      const d = LIEU[id];
      let l = (i.legende && essayer(() => i.legende(), null)) || { titre: d.titre, texte: d.phrase };
      if (typeof titreLibre === 'string') l = { titre: titreLibre, texte: l.texte };   // à l'ouverture : le titre du module
      leg.classList.toggle('cr-en-haut', id === 'rebord');
      leg.innerHTML = '<b>' + esc(l.titre) + '</b><span>' + esc(l.texte) + '</span>';
      clearTimeout(legendeT); leg.hidden = false; leg.classList.add('cr-visible');
      legendeT = setTimeout(() => { leg.classList.remove('cr-visible'); legendeT = setTimeout(() => { leg.hidden = true; }, 900); }, 4200);
    }
    async function enPlaque() {
      const i = courant.inst;
      let p = null;
      try { p = await i.plaque(); } catch (e) { console.error(e); }
      if (!p || !CR.plaques) { E.toast('Rien à garder pour le moment.'); return; }
      if (i.etat && !p.etat) { const et = essayer(() => i.etat(), null); if (et && JSON.stringify(et).length < 600000) p.etat = et; }
      CR.plaques.ajouter(p); ctx.son.jouer('plaque', { force: 0.6 });
      E.toast('Gardé en plaque : ' + p.nom);
    }
    async function photo() {
      const i = courant.inst;
      try {
        const c = await i.photo(Math.min(2400, Math.round(window.innerWidth * Math.max(2, window.devicePixelRatio || 1))));
        if (c && window.SOCLE && SOCLE.exporter) await SOCLE.exporter(c, 'cristal-' + id + '.png');
      } catch (e) { console.error(e); E.toast('La photo n’a pas pu être faite.'); }
    }
    function tiroir() {
      const i = courant.inst, boite = el('div', 'cr-tiroir'), haut = el('div', 'cr-tiroir-rang'); boite.appendChild(haut);
      const puis = (f) => () => { E.fermerFeuille(); f(); commandes(); };
      if (i.plaque && CR.plaques) bouton(haut, 'En plaque', puis(enPlaque));
      bouton(haut, 'Photo', puis(photo));
      if (i.recommencer) bouton(haut, 'Recommencer', puis(() => i.recommencer()));
      if (i.prereglages && i.prereglages().length) { boite.appendChild(el('h3', '', 'Départs')); boite.appendChild(N.departs(i, () => { E.fermerFeuille(); commandes(); legende(); })); }
      if (i.reglages && i.reglages().length) { boite.appendChild(el('h3', '', 'Réglages')); boite.appendChild(N.panneau(i)); }
      E.feuille(LIEU[id].titre, boite);
    }
    function commandes() {
      rang.innerHTML = ''; rang.classList.remove('cr-choix-outil');
      const i = courant && courant.inst; if (!i || i.bouchon || id === 'rebord') return;
      const outils = (i.outils && essayer(() => i.outils(), [])) || [];
      if (choixOutil && outils.length) {
        outils.forEach((t) => bouton(rang, (t.icone || '') + '<span>' + esc(t.nom) + '</span>', () => { i.outil(t.id); choixOutil = false; commandes(); }, { 'aria-pressed': String(!!t.actif), 'aria-label': t.nom }));
        rang.classList.add('cr-choix-outil'); return;
      }
      ((i.actions && essayer(() => i.actions(), [])) || []).forEach((a) => bouton(rang, esc(a.nom), () => { i.action(a.id); commandes(); }, { 'aria-pressed': String(!!a.actif) }));
      const t = outils.find((x) => x.actif) || outils[0];
      if (t) bouton(rang, t.icone || esc(t.nom), () => { choixOutil = true; commandes(); }, { 'aria-label': 'Outil : ' + t.nom, title: t.nom }).classList.add('cr-ronde');
      if (i.plaque && CR.plaques) bouton(rang, IC.plaque, enPlaque, { 'aria-label': 'En plaque', title: 'En plaque' }).classList.add('cr-ronde');
      bouton(rang, IC.regler, tiroir, { 'aria-label': 'Réglages et départs', title: 'Réglages et départs' }).classList.add('cr-ronde');
      if (i.pause) { const p = i.enPause(); bouton(rang, p ? IC.lire : IC.pause, () => { i.pause(!i.enPause()); commandes(); }, { 'aria-label': p ? 'Reprendre' : 'Pause' }).classList.add('cr-ronde'); }
    }
    function marquer(vise) { E.racine.querySelectorAll('.e-onglet').forEach((b, k) => { b.setAttribute('aria-selected', String(LIEUX[k].id === (vise || id))); b.classList.toggle('cr-attend', LIEUX[k].id === vise); }); }
    function tailler(v) { essayer(() => v.inst.taille(v.hote.clientWidth, v.hote.clientHeight, window.devicePixelRatio || 1)); v.l = v.hote.clientWidth; v.h = v.hote.clientHeight; }

    function monter(nouveau) {
      if (vus[nouveau]) return vus[nouveau];
      const hote = el('div', 'cr-hote'); hote.dataset.banc = nouveau; scene.appendChild(hote);
      let inst;
      try { inst = (CR.bancs[nouveau] || bouchon(nouveau)).creer(hote, ctx); }
      catch (e) { console.error(e); hote.innerHTML = ''; inst = bouchon(nouveau).creer(hote, ctx); if (E) E.toast('Cette expérience n’a pas pu s’ouvrir sur cet appareil.'); }
      if (ctx.reduit && inst.doux) essayer(() => inst.doux(true));
      return (vus[nouveau] = { hote, inst });
    }
    /* Un lieu jamais vu se prépare à l'écart, caché mais à sa taille, pendant que le lieu présent continue de vivre : ses programmes
       (un par un), ses images et ses longs calculs (`inst.pretes()`), puis quelques images pour rien, le temps que tout soit sur la carte.
       Sert aux onglets, au rebord et à « Un hiver ». */
    let enChantier = 0;
    const chantiers = {}, uneImage = () => new Promise((ok) => { let vu = false; const f = () => { if (!vu) { vu = true; ok(); } }; requestAnimationFrame(f); setTimeout(f, 150); });
    function apprete(nouveau) {
      if (chantiers[nouveau]) return chantiers[nouveau];
      return (chantiers[nouveau] = (async () => {
        enChantier++; await uneImage(); N.ecart = true;
        let v; try { v = monter(nouveau); v.hote.style.visibility = 'hidden'; tailler(v); } finally { N.ecart = false; }
        const i = v.inst; await N.compiles();
        if (i.pretes) { try { await Promise.race([i.pretes(), new Promise((ok) => setTimeout(ok, 9000))]); } catch (e) { console.warn(e); } await N.compiles(); }
        const gls = () => [...v.hote.querySelectorAll('canvas')].map((c) => { try { return c.getContext('webgl2'); } catch (e) { return null; } }).filter(Boolean);
        N.ecart = true;   // un programme demandé à la première image attend lui aussi son tour
        for (let n = 0; n < 5; n++) { await uneImage(); N.ecart = true; essayer(() => i.image(performance.now() / 1000, 0.016)); N.ecart = false; await N.compiles(); for (const g of gls()) await window.VGL.apres(g, 1500); }
        if (courant !== v) essayer(() => i.actif && i.actif(false));
        v.prete = true; return v;
      })().finally(() => { enChantier--; J.remettre(); }));
    }
    function changer(d) {
      const avant = id;
      E.fermerFeuille(); choixOutil = false;
      if (courant) {
        if (avant === 'rebord' && courant.inst.memoriser) courant.inst.memoriser();
        essayer(() => courant.inst.actif && courant.inst.actif(false));
        son && son.silence();
      }
      id = d.id;
      courant = monter(id); clearTimeout(courant.partT); courant.hote.classList.remove('cr-quitte', 'cr-part'); courant.hote.hidden = false; courant.hote.style.visibility = '';
      essayer(() => courant.inst.actif && courant.inst.actif(true));
      tailler(courant);
      if (d.cible) dernieresCibles[id] = d.cible;
      venuDuRebord = avant === 'rebord' && id !== 'rebord';
      const i = courant.inst;
      if (id === 'rebord') { if (avant && i.ouvrirSur) essayer(() => i.ouvrirSur('retour', { banc: avant, cible: dernieresCibles[avant] || avant })); }
      else if (i.ouvrirSur && d.cible) essayer(() => i.ouvrirSur(d.cible, d.donnees));
      if (d.donnees && d.donnees.etat && i.restaurer) essayer(() => i.restaurer(d.donnees.etat));
      marquer(); commandes(); legende(avant ? undefined : 'Le Cristal'); J.remettre();
      /* une seconde rangée de gestes a mangé de la place : le banc se recadre (on est encore sous le voile) */
      if (id !== 'rebord' && rang.offsetHeight > 50) tailler(courant);
    }
    function aller(vers, cible, donnees) {
      if (!LIEU[vers]) return;
      if (vers === id) { const i = courant.inst; if (cible && i.ouvrirSur) { essayer(() => i.ouvrirSur(cible, donnees)); commandes(); } return; }
      demande = { id: vers, cible, donnees };
    }
    /* le lieu quitté reste vivant jusqu'à ce que l'autre soit prêt ; sa dernière image s'efface alors par-dessus lui */
    async function passer(d) {
      occupe = true;
      const pret = vus[d.id] && (!chantiers[d.id] || vus[d.id].prete);
      if (!pret) { marquer(d.id); try { await apprete(d.id); } catch (e) { console.error(e); } }
      const avant = courant;
      avant.hote.classList.remove('cr-part'); avant.hote.classList.add('cr-quitte');
      try { changer(d); } catch (e) { console.error(e); }
      /* deux images dessous avant qu'elle parte : le nouveau lieu est déjà peint */
      let n = 0;
      const lever = () => {
        if (++n < 3) { requestAnimationFrame(lever); return; }
        avant.hote.classList.add('cr-part'); occupe = false;
        avant.partT = setTimeout(() => { avant.hote.classList.remove('cr-quitte', 'cr-part'); if (courant !== avant) avant.hote.hidden = true; }, 950);
      };
      requestAnimationFrame(lever);
    }

    window.addEventListener('resize', () => courant && tailler(courant));
    let prec = 0, tourImage = false;
    function boucle(t) {
      requestAnimationFrame(boucle);
      if (enChantier && courant && (tourImage = !tourImage)) return;   // un autre lieu se prépare : une image sur deux, la carte lui est laissée
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      if (document.hidden || !courant || gele) return;
      const t0 = performance.now();
      try { courant.inst.image(t / 1000, dt); } catch (e) { if (!courant.faute) { courant.faute = true; console.error(e); } }
      if (mode === 'auto' && !occupe && !enChantier) J.mesurer(dt, performance.now() - t0);
      if (demande && !occupe) { const d = demande; demande = null; passer(d); }
    }
    /* retour d'Android : d'un objet, on revient à la cabane par le même chemin */
    if (window.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => {
      if (E.racine.querySelector('.e-feuille.ouvert')) return false;
      if (venuDuRebord && id !== 'rebord') { aller('rebord'); return true; }
      return false;
    });

    CR.plaques && CR.plaques.charger();
    const h = location.hash.slice(1);
    const premier = LIEU[h] ? h : 'flocon';
    apprete(premier).then(() => changer({ id: premier }));
    requestAnimationFrame(boucle);
    juger(E.qualite());
    if (CR.spectacle) essayer(() => CR.spectacle.brancher({ E, ctx, aller, apprete, id: () => id, instance: () => courant && courant.inst, occupe: () => occupe || !!demande }));
    window.__cr = {
      aller, ctx, E, get id() { return id; }, get instance() { return courant && courant.inst; }, get occupe() { return occupe || !!demande; },
      geler(v) { gele = !!v; }, dessiner(dt) { if (courant) courant.inst.image(performance.now() / 1000, dt || 0.016); if (demande && !occupe) { const d = demande; demande = null; passer(d); } },
      cabinet, atlas
    };
  };
})(window.CR);
