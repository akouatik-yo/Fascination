/* L'Auberge · la coquille : une seule boucle, les pièces (bancs) gardées en mémoire, une barre de commandes communes.
   Elle ne connaît que le contrat des bancs (CONTRAT.md). Une pièce absente affiche un écriteau. */
(function (AU) {
  'use strict';
  const N = AU.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    porte: P('<path d="M5 21V4h14v17M3 21h18M15 12h.01"/>'),
    reveler: P('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    cadres: P('<rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/>'),
    outils: P('<path d="M14.5 6.5a4 4 0 0 0-5 5L3 18l3 3 6.5-6.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>'),
    reglages: P('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'),
    encore: P('<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>'),
    image: P('<path d="M12 3v11M7.5 10l4.5 4.5 4.5-4.5M5 20h14"/>'),
    pipette: P('<path d="M4 20l1-4 9-9 3 3-9 9zM13 6l2-2a2.1 2.1 0 0 1 3 3l-2 2"/>'),
    regle: P('<path d="M3 16l13-13 5 5L8 21zM8 11l2 2M11 8l2 2M14 5l2 2"/>'),
    gabarit: P('<circle cx="12" cy="12" r="8"/><path d="M12 9v6M9 12h6M18 18l3 3"/>'),
    valider: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    pourquoi: P('<path d="M9 8.6a3.1 3.1 0 1 1 4.3 2.9c-.9.4-1.3 1-1.3 2v.5M12 18h.01"/>')
  };
  AU.icones = IC;
  const PIECES = [['voyageurs', 'La chambre des deux voyageurs'], ['photographe', 'Le monde du photographe'], ['escalier', 'L’escalier que personne ne descend'], ['masque', 'Le masque dans la niche'], ['miroir', 'La table aux miroirs'], ['galerie', 'La galerie'], ['oubli', 'La galerie qui oublie'], ['silhouettes', 'Le théâtre des points'], ['atelier', 'L’atelier des mirages']];
  const nomDe = (id) => (id === 'vestibule' ? 'Le vestibule' : (PIECES.find((p) => p[0] === id) || [id, id])[1]);
  const AIDE = '<p>Ici, on doute de ses yeux, puis on démonte le tour soi-même. Chaque pièce se manipule au doigt.</p><p><b>Révéler</b> retire ce qui trompe sans toucher à ce qu’on compare. Les instruments (pipette, règle, gabarit) lisent ce qui est vraiment dessiné.</p><p>Aucun effet fort ne démarre tout seul : il est annoncé, et s’arrête d’un toucher.</p>';
  const CREDITS = '<p>Dessins et calculs originaux. Les phénomènes viennent de chercheurs : A. Kitaoka (dérive périphérique), E. Adelson (échiquier sous l’ombre), R. Gregory et P. Heard (mur du café), H. Ebbinghaus, F. Müller-Lyer, M. Ponzo, M. White, T. Cornsweet, G. Kanizsa, M.-E. Chevreul.</p>';

  /* sans vestibule en trois dimensions (absent ou refusé par l'appareil), l'entrée reste praticable */
  const entreeSimple = {
    id: 'vestibule', nom: 'Le vestibule', phrase: '',
    creer(hote, ctx) {
      const d = el('div', 'au-entree', '<h1>L’Auberge des témoins incompatibles</h1><p>Choisis une porte.</p>');
      for (const [id, nom] of PIECES) { const b = el('button', 'au-porte', IC.porte + '<span>' + esc(nom) + '</span>', { type: 'button' }); b.onclick = () => ctx.aller(id); d.appendChild(b); }
      hote.appendChild(d);
      return { taille() {}, image() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({}), restaurer() {}, actif() {}, photo: () => Promise.resolve(null), detruire() { d.remove(); } };
    }
  };
  const travaux = (id) => ({
    id, nom: nomDe(id),
    creer(hote, ctx) {
      const d = el('div', 'au-entree', '<h1>' + esc(nomDe(id)) + '</h1><p>L’aubergiste n’a pas fini de meubler cette pièce.</p>');
      const b = el('button', 'au-porte', IC.porte + '<span>Revenir à l’entrée</span>', { type: 'button' }); b.onclick = () => ctx.aller('vestibule'); d.appendChild(b); hote.appendChild(d);
      return Object.assign(entreeSimple.creer(el('div'), ctx), { detruire() { d.remove(); } });
    }
  });

  AU.demarrer = function (options) {
    options = options || {};
    const G = window;
    const scene = el('div', 'au-scene'); document.body.appendChild(scene);
    const pieces = {}; let courant = null, E = null, bas = null, titre = null, retour = null, haut = 58, hbas = 96;
    const marges = () => ({ haut, bas: AU.bal && AU.bal.actif ? (courant && courant.id === 'vestibule' ? 12 : 92) : courant && courant.id === 'vestibule' ? 12 : hbas, gauche: 0, droite: 0 });
    let tiroir = false, zone = null, ligne = null, inviter = null, accueil = null, app = null, fige = 0;
    const ctx = N.creerCtx({
      marges,
      son: { jouer(g, o) { AU.son && AU.son.jouer(g, o); } },
      toast: (t) => E.toast(t),
      feuille: (t, n) => E.feuille(t, n),
      annonce: (a) => N.annonce(zone || document.body, a),
      fermerFeuille: () => E.fermerFeuille(),
      aller: (id, etat) => aller(id, etat),
      emettre(type) { if (type === 'reglages' || type === 'decouvert' || type === 'action') barre(); }
    });
    const tailler = (p) => p.inst.taille(p.hote.clientWidth, p.hote.clientHeight, G.devicePixelRatio || 1);

    function creer(id) {
      const hote = el('div', 'au-hote'); scene.appendChild(hote);
      let def = AU.bancs[id] || (id === 'vestibule' ? entreeSimple : travaux(id)), inst;
      try { inst = def.creer(hote, ctx); } catch (e) { console.error(e); hote.textContent = ''; inst = (id === 'vestibule' ? entreeSimple : travaux(id)).creer(hote, ctx); }
      return { id, hote, inst };
    }
    function aller(id, etat) {
      if (courant && courant.id === id) { if (etat) courant.inst.restaurer(etat); return; }
      N.finAnnonce(); E.fermerFeuille();
      if (courant) { courant.inst.actif(false); courant.hote.hidden = true; ctx.son.jouer('porte'); }
      let p = pieces[id];
      const neuve = !p;
      if (neuve) p = pieces[id] = creer(id);
      tiroir = false; courant = p; p.hote.hidden = false; p.inst.actif(true);
      if (ctx.reduit && p.inst.doux) p.inst.doux(true);
      if (etat) p.inst.restaurer(etat);
      titre.textContent = id === 'vestibule' ? '' : nomDe(id);
      retour.hidden = id === 'vestibule';
      barre(); tailler(p);
      try { history.replaceState(null, '', '#' + id); } catch (e) { /* page en file:// */ }
    }

    // l'image de la pièce, telle qu'on la voit, rangée sur l'appareil
    let enImage = false;
    async function emporter(inst) {
      if (enImage) return; enImage = true;
      try { const c = await inst.photo(2000); if (c) await G.SOCLE.exporter(c, 'auberge-' + courant.id + '.png', 'image/png'); }
      catch (e) { console.error(e); } finally { enImage = false; }
    }
    function barre() {
      if (!courant || !bas) return;
      const inst = courant.inst;
      ligne.innerHTML = ''; bas.querySelectorAll('.au-base').forEach((e) => e.remove());
      if (inviter) { inviter.hidden = !(AU.bal && window.VOYAGE); accueil.hidden = courant.id !== 'vestibule'; }
      if (courant.id === 'vestibule') return;
      const base = el('div', 'au-rang au-base'); bas.appendChild(base);
      const bouton = (r, html, fn, o) => {
        o = o || {};
        const b = el('button', 'au-puce' + (o.cls ? ' ' + o.cls : ''), html, { type: 'button' });
        if (o.presse != null) b.setAttribute('aria-pressed', String(!!o.presse));
        if (o.aide) b.setAttribute('aria-label', o.aide);
        b.onclick = () => { fn(); barre(); }; r.appendChild(b); return b;
      };
      const actions = inst.actions ? inst.actions() : [], vues = inst.vues ? inst.vues() : [];
      const fleche = (id) => actions.find((a) => a.id === id);
      const ranges = actions.filter((a) => a.tiroir), autres = actions.filter((a) => !a.tiroir && a.id !== 'avant' && a.id !== 'apres');
      const departs = inst.prereglages && inst.prereglages().length, reglages = inst.reglages && inst.reglages().length;
      const l = inst.legende && inst.legende();
      const action = (r, a) => bouton(r, (IC[a.icone || a.id] || '') + '<span>' + esc(a.nom) + '</span>', () => { inst.agir(a.id); }, { presse: a.vif ? null : a.actif, cls: a.vif ? 'au-fort' : '' });
      const commun = (r, noms) => {
        if (reglages) bouton(r, IC.reglages + (noms ? '<span>Réglages</span>' : ''), () => E.feuille('Réglages', N.panneau(inst, () => barre())), { aide: 'Réglages de la pièce' });
        if (inst.photo && G.SOCLE && G.SOCLE.exporter) bouton(r, IC.image + (noms ? '<span>Image</span>' : ''), () => emporter(inst), { aide: 'Garder une image de la pièce' });
        if (inst.recommencer) bouton(r, IC.encore + (noms ? '<span>Recommencer</span>' : ''), () => inst.recommencer(), { aide: 'Recommencer' });
      };
      const pourquoi = (r) => { if (l) bouton(r, IC.pourquoi + '<span>Pourquoi ?</span>', () => E.feuille(l.titre, el('p', '', esc(l.texte))), { cls: 'au-pourquoi', aide: 'Pourquoi ?' }); };
      const voirDeparts = () => E.feuille(courant.id === 'galerie' ? 'Les tableaux' : 'Départs', N.departs(inst, () => { E.fermerFeuille(); barre(); }));
      const reveler = () => { if (inst.reveler) bouton(base, IC.reveler + '<span>Révéler</span>', () => { tiroir = false; inst.reveler(!inst.revele()); }, { presse: inst.revele(), cls: 'au-reveler' }); };

      if (ranges.length) {
        /* au repos : précédent, tous, instruments, révéler, suivant */
        const av = fleche('avant'), ap = fleche('apres');
        if (av) bouton(base, av.nom, () => { tiroir = false; inst.agir('avant'); }, { aide: av.aide, cls: 'au-fleche' });
        if (departs) bouton(base, IC.cadres + '<span>Tous</span>', voirDeparts, { aide: courant.id === 'galerie' ? 'Tous les tableaux' : 'Départs' });
        bouton(base, IC.outils + '<span>Instruments</span>', () => { tiroir = !tiroir; }, { presse: tiroir, aide: 'Instruments' });
        reveler();
        if (ap) bouton(base, ap.nom, () => { tiroir = false; inst.agir('apres'); }, { aide: ap.aide, cls: 'au-fleche' });
        if (tiroir) { ranges.forEach((a) => { const b = action(ligne, a); b.addEventListener('click', () => { tiroir = false; barre(); }); }); commun(ligne, false); }
        else { autres.forEach((a) => action(ligne, a)); pourquoi(ligne); }
      } else {
        vues.forEach((v) => bouton(ligne, esc(v.nom), () => inst.vue(v.id), { presse: v.actif }));
        autres.forEach((a) => action(ligne, a));
        reveler();
        if (departs) bouton(base, IC.cadres + '<span>Départs</span>', voirDeparts);
        commun(base, false); pourquoi(ligne);
      }
      const h = bas.offsetHeight + 12;
      if (Math.abs(h - hbas) > 6) { hbas = h; tailler(courant); }
    }

    E = G.ECRIN.creer({
      hote: document.body, cle: 'auberge', titre: 'L’Auberge', peau: 'cadre', medaillon: false, delai: 30, effacer: options.effacer,
      qualite: { defaut: 'auto', change: (v, e) => ctx.qualite.regler(v === 'eco' ? 'eco' : v === 'haute' ? 'beau' : 'normal', e) },
      son: { defaut: true, change: (a) => AU.son && AU.son.muet(!a) },
      doux: (v) => mouvement(v),
      aide: { html: AIDE }, credits: { html: CREDITS }
    });
    ctx.reduit = !!E.doux(); AU.son && AU.son.muet(!E.son());
    function mouvement(v) { ctx.reduit = !!v; N.finAnnonce(); Object.values(pieces).forEach((p) => p.inst.doux && p.inst.doux(!!v)); if (courant) { courant.inst.actif(false); courant.inst.actif(true); barre(); } }
    /* une seule bascule pour le mouvement : celle de l'écrin, sous son vrai nom ici */
    new MutationObserver(() => {
      for (const s of E.racine.querySelectorAll('.e-rang > span:first-child')) if (s.firstChild && s.firstChild.textContent === 'Mouvement doux') s.innerHTML = 'Sans mouvement<small>Rien ne bouge sans ton doigt.</small>';
    }).observe(E.racine, { childList: true, subtree: true });
    /* le cadre peint de l'écrin n'a pas de place ici : les pièces vont jusqu'au bord */
    E.racine.querySelector('.e-cadre').hidden = true;
    const tete = E.ui.querySelector('.e-tete');
    retour = el('button', 'au-puce au-retour', IC.porte + '<span>Entrée</span>', { type: 'button', 'aria-label': 'Revenir au vestibule' });
    retour.onclick = () => aller('vestibule');
    titre = el('div', 'au-titre');
    tete.prepend(retour, titre);
    bas = el('div', 'au-bas'); E.ui.appendChild(bas);
    zone = el('div', 'au-zone'); ligne = el('div', 'au-rang au-contexte'); zone.appendChild(ligne); bas.appendChild(zone);
    if (G.SOCLE && G.SOCLE.retour) G.SOCLE.retour.ajouter(() => { if (courant && courant.id !== 'vestibule') { aller('vestibule'); return true; } return false; });

    /* le bal : on l'ouvre depuis le vestibule ; il conduit les pièces par leur contrat */
    app = { ctx, ecrin: E, aller, get instance() { return courant.inst; }, get id() { return courant.id; }, fermerAnnonce: () => N.finAnnonce(), recadrer: () => { if (courant) { barre(); tailler(courant); } } };
    inviter = el('button', 'au-puce au-fort au-inviter', IC.reveler + '<span>Le bal des apparences</span>', { type: 'button' });
    inviter.onclick = () => AU.bal.proposer(app);
    /* écran étroit : quatre portes sur huit sont hors du cadre ; la liste les nomme toutes */
    accueil = el('div', 'au-accueil');
    const toutes = el('button', 'au-puce au-toutes', IC.porte + '<span>Les pièces</span>', { type: 'button' });
    toutes.onclick = () => {
      const d = el('div', 'au-liste-pieces');
      for (const [id, nom] of PIECES) { const b = el('button', 'au-puce', IC.porte + '<span>' + esc(nom) + '</span>', { type: 'button' }); b.onclick = () => { E.fermerFeuille(); aller(id); }; d.appendChild(b); }
      E.feuille('Les pièces de l’auberge', d);
    };
    accueil.appendChild(toutes); accueil.appendChild(inviter); E.ui.appendChild(accueil); barre();

    G.addEventListener('resize', () => { if (courant) { barre(); tailler(courant); } });
    let prec = 0, fautes = 0;
    function boucle(t) {
      const dt = prec ? Math.min(0.5, (t - prec) / 1000) : 0.016; prec = t;
      /* bal suspendu : le temps des pièces s'arrête, les gestes restent */
      const arret = AU.bal && AU.bal.suspendu;
      if (arret) fige = fige || t; else fige = 0;
      if (courant && !document.hidden) { try { courant.inst.image((arret ? fige : t) / 1000, arret ? 0 : dt); } catch (e) { if (fautes++ < 5) console.error(e); } }
      requestAnimationFrame(boucle);
    }
    const voulu = (location.hash || '').slice(1);
    aller(voulu && (voulu === 'vestibule' || PIECES.some((p) => p[0] === voulu)) ? voulu : (AU.bancs.vestibule ? 'vestibule' : (options.depart || 'vestibule')));
    requestAnimationFrame(boucle);
    G.__au = { ctx, aller, get instance() { return courant.inst; }, ecrin: E, app };
    return G.__au;
  };
})(window.AU);
