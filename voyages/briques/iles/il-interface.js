/* Les Îles de la casserole · la coquille : le monde occupe tout.
   Au repos, le monde seul. Au toucher : les cinq mondes, une ligne d'état, et la barre du banc (départs, réglages, pause, outils).
   Elle ne connaît que le contrat des bancs (CONTRAT.md). */
(function (IL) {
  'use strict';
  const N = IL.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    ile: P('<path d="M2 18c3 2 6-1 10 0s7 2 10 0M5 15l5-8 3 4 2-2 4 6M10 7c-1-2 1-3 0-5"/>'),
    temps: P('<path d="M7 3h10M7 21h10M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9"/>'),
    archipel: P('<path d="M3 17c1-3 4-3 5 0zM10 12c1-4 5-4 6 0zM17 7c.6-2 3-2 4 0zM4 21l16-4"/>'),
    terre: P('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v4.5M21 12h-4.5"/>'),
    casserole: P('<path d="M4 9h16l-2 10H6zM2 9h2M20 9h2M9 16c-2-3 2-3 0-5M15 16c2-3-2-3 0-5"/>'),
    benard: P('<path d="M3 5h18M3 19h18M8 9a3 3 0 1 0 .1 0M16 15a3 3 0 1 0 .1 0"/>'),
    orgues: P('<path d="M4 21V9l3-2 3 2v12M10 21V5l3-2 3 2v16M16 21v-9l2-1 2 1v9M2 21h20"/>'),
    pause: P('<path d="M9 5v14M15 5v14"/>'), lecture: P('<path d="M8 5l11 7-11 7z"/>'),
    departs: P('<path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z"/>'),
    reglages: P('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'),
    plus: P('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    photo: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    carnet: P('<path d="M5 5a2 2 0 0 1 2-2h12v16H7a2 2 0 0 0-2 2zM5 19V5M9 8h6M9 12h4"/>'),
    son: P('<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M18.8 6.8a7 7 0 0 1 0 10.4"/>'),
    muet: P('<path d="M4 10v4h4l5 4V6L8 10zM17 9.5l5 5M22 9.5l-5 5"/>'),
    aide: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>'),
    plein: P('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
    voyage: P('<path d="M4 19c4-9 12-3 16-14"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="5" r="2"/>')
  };
  IL.icones = IC;
  const DOCK = ['ile', 'temps', 'archipel', 'terre', 'casserole'];
  const TOUS = DOCK.concat(['benard', 'orgues']);
  const COURTS = { ile: 'L’île', temps: 'Temps', archipel: 'Archipel', terre: 'La Terre', casserole: 'Casserole', benard: 'Deux plaques', orgues: 'Les orgues' };
  const AIDE = '<p>La même chaleur qui fait tourner l’eau d’une casserole fait naître des îles. Ici on change d’échelle : de la main à la planète, de la seconde au million d’années.</p>' +
    '<p><b>L’île</b> : la lave entre dans la mer. <b>Le temps</b> : la même île vieillit. <b>Archipel</b> : une plaque glisse sur un point chaud, et tu peux dessiner son voyage. <b>La Terre</b> en coupe, puis <b>la casserole</b>.</p>' +
    '<p>Ce sont des <b>modèles séparés et simplifiés</b>. Le manteau de la Terre est solide : il se déforme très lentement, il ne coule pas comme de l’eau.</p>';
  const CREDITS = '<p>Plaque et point chaud : J. Tuzo Wilson (1963), W. Jason Morgan (1971). Atolls : Charles Darwin (1842).</p><p>Terre : « Blue Marble Next Generation with Topography and Bathymetry », juillet 2004, R. Stöckli, NASA Earth Observatory ; relief « Topography », J. Allen, données GEBCO. Lune : d’après Solar System Scope (CC BY 4.0).</p><p>Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Le détail est dans le fichier LICENCES.txt.</p>';

  function bouchon(id, texte) {
    return {
      id, nom: COURTS[id], phrase: texte, bouchon: true,
      creer(hote) {
        const d = el('div', 'il-bouchon', '<i></i><b>' + esc(COURTS[id]) + '</b><p>' + esc(texte) + '</p>'); hote.appendChild(d);
        return { taille() {}, image() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: id }), restaurer() {}, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), detruire() { d.remove(); } };
      }
    };
  }

  IL.demarrer = function (o) {
    o = o || {};
    document.body.classList.add('il-page');
    const scene = el('div', 'il-scene'); document.body.appendChild(scene);
    /* en attendant les programmes : la même scène, photographiée une fois (l'ouverture de « L'île »), puis fondue dans la vivante */
    let affiche = null;
    if (!o.banc || o.banc === 'ile') { affiche = el('img', 'il-affiche', null, { alt: '' }); affiche.src = window.innerWidth > window.innerHeight ? 'images/il-affiche-large.webp' : 'images/il-affiche-haut.webp'; scene.appendChild(affiche); }
    const bancs = {};
    for (const id of TOUS) bancs[id] = IL.bancs[id] || bouchon(id, 'Ce monde n’est pas encore là.');
    const vivants = {};
    let courant = null, E = null, son = null, barreSale = false;
    const juges = {}, chantiers = {};   // un juge de qualité et une préparation par monde
    let visee = null, toucheT = 0, quitter = null, calmeT = 0, frein = { attend: false, n: 0 };
    const qualites = [];
    const actuel = () => vivants[courant];
    let enVoyage = false, ordre = [];
    const gardes = {};          // état des bancs refermés pour ménager la carte graphique
    const marges = () => (enVoyage ? { haut: 0, bas: 0 } : window.innerHeight < 500 ? { haut: 40, bas: 120 } : { haut: 54, bas: 140 });

    /* le toucher qui réveille l'interface ne doit rien actionner de ce qui était effacé sous le doigt */
    let pose = null, dormait = false, retenir = false;
    window.addEventListener('pointerdown', (e) => { toucheT = performance.now(); retenir = false; pose = e.target; dormait = !!(E && E.racine.classList.contains('repos')); }, true);
    window.addEventListener('click', (e) => { if (e.detail > 0 && (retenir || (dormait && pose && !e.target.contains(pose) && !pose.contains(e.target)))) { retenir = false; e.stopPropagation(); e.preventDefault(); } }, true);
    window.addEventListener('pointermove', (e) => { if (e.buttons) toucheT = performance.now(); if (e.clientX === 0 && e.clientY === 0) e.stopImmediatePropagation(); }, true);

    const haut = el('div', 'il-haut'), legende = el('div', 'il-legende', '', { 'aria-live': 'off' });
    haut.appendChild(legende);
    const bas = el('div', 'il-bas');
    const outils = el('div', 'il-barre il-outils', '', { role: 'toolbar', 'aria-label': 'Outils' });
    const barre = el('div', 'il-barre', '', { role: 'toolbar', 'aria-label': 'Commandes' });
    bas.append(outils, barre);
    function bouton(ou, icone, nom, fn, texte, cls) {
      const b = el('button', 'il-puce' + (cls ? ' ' + cls : ''), (icone || '') + (texte ? '<span>' + esc(texte) + '</span>' : ''), { type: 'button', 'aria-label': nom, title: nom });
      b.addEventListener('click', () => fn(b)); ou.appendChild(b); return b;
    }
    function reglages() {
      const i = actuel().inst, boite = el('div');
      const groupes = [['principal', null], ['temps', 'Le temps'], ['vue', 'La vue'], ['avance', 'Pour aller plus loin']];
      for (const [g, titre] of groupes) {
        if (!(i.reglages() || []).some((r) => (r.groupe || 'avance') === g)) continue;
        if (titre) boite.appendChild(el('h3', 'il-titre', titre));
        boite.appendChild(N.panneau(i, [g]));
      }
      E.feuille('Réglages', boite);
    }
    function departs() {
      const i = actuel().inst;
      E.feuille('Départs', N.departs(i, () => { E.fermerFeuille(); barreSale = true; }));
    }
    function majBarre() {
      const a = actuel(); if (!a) return;
      const i = a.inst;
      barreSale = false; barre.innerHTML = ''; outils.innerHTML = '';
      if (i.prereglages().length) bouton(barre, IC.departs, 'Départs', departs, 'Départs');
      if (i.reglages().length) bouton(barre, IC.reglages, 'Réglages', reglages, 'Réglages');
      if (i.pause) {
        const p = i.enPause();
        bouton(barre, p ? IC.lecture : IC.pause, p ? 'Lecture' : 'Pause', () => { i.pause(!i.enPause()); majBarre(); });
        a.pausePeinte = p;
      }
      if (IL.spectacle) bouton(barre, IC.voyage, 'Le grand voyage des îles', () => IL.spectacle.lancer(app), window.innerWidth > 600 ? 'Voyage' : '');
      bouton(barre, IC.plus, 'Plus', menu, window.innerWidth > 500 ? 'Plus' : '');
      for (const t of i.outils ? i.outils() : []) {
        bouton(outils, t.icone, t.nom, () => { i.outil(t.id); majBarre(); }, t.actif ? t.nom : '').setAttribute('aria-pressed', String(!!t.actif));
      }
    }
    function menu() {
      const i = actuel().inst, boite = el('div', 'il-menu');
      const item = (icone, nom, fn) => bouton(boite, icone, nom, fn, nom, 'il-item');
      if (IL.spectacle) item(IC.voyage, 'Le grand voyage des îles', () => { E.fermerFeuille(); IL.spectacle.lancer(app); });
      for (const id of ['benard', 'orgues']) if (IL.bancs[id]) item(IC[id], COURTS[id], () => { E.fermerFeuille(); demander(id); });
      if (IL.fiches) item(IC.carnet, 'Ce que tu regardes', () => IL.fiches.ouvrir(app));
      item(IC.aide, 'Comment ça marche, crédits', () => E.feuille('Les Îles de la casserole', AIDE + CREDITS));
      if (IL.carnet) item(IC.carnet, 'Carnet : garder, rouvrir', () => { E.fermerFeuille(); IL.carnet.ouvrir(app); });
      item(IC.photo, 'Photo', async () => {
        E.fermerFeuille();
        const c = await actuel().inst.photo(2000);
        const ok = window.SOCLE && window.SOCLE.exporter ? await window.SOCLE.exporter(c, 'iles-' + courant + '.png') : false;
        E.toast(ok ? 'Photo enregistrée.' : 'La photo n’a pas pu être enregistrée.');
      });
      if (son) item(son.actif() ? IC.son : IC.muet, son.actif() ? 'Son : oui' : 'Son : non', () => { son.basculer(); E.fermerFeuille(); E.toast(son.actif() ? 'Mer, souffle et roche : une ambiance inventée.' : 'Silence.'); });
      if (window.SOCLE && window.SOCLE.plein && window.SOCLE.plein.disponible()) item(IC.plein, 'Plein écran', () => { window.SOCLE.plein.basculer(); E.fermerFeuille(); });
      item(IC.reglages, 'Qualité et affichage', () => E.ouvrirReglages());
      E.feuille('Plus', boite);
    }

    /* première visite d'un écran tactile : les mondes les plus lourds commencent léger et montent s'ils le peuvent (le contraire saccade, puis tombe plus bas) */
    function departDe(id) { try { return navigator.maxTouchPoints > 0 && (id === 'ile' || id === 'casserole') && !localStorage.getItem('voyages-iles-' + id + ':qualite:' + window.QUALITE.signatureAppareil()) ? 'eco' : undefined; } catch (e) { return undefined; } }
    function creerBanc(id) {
      const ch = chantiers[id], hote = ch ? ch.hote : el('div', 'il-hote'); delete chantiers[id]; hote.hidden = false; scene.appendChild(hote);
      const v = { hote, inst: null, pausePeinte: null };
      vivants[id] = v;
      const ctx = N.creerCtx({
        son: { jouer: (g, x) => son && son.jouer(g, x), ambiance: (g, f) => son && son.ambiance(g, f) }, marges,
        emettre(type) { if (type === 'reglages' || type === 'neuf') { if (courant === id) barreSale = true; } },
        repos: () => !!(E && E.racine.classList.contains('repos')),
        toast: (t) => E.toast(t, 3600), feuille: (t, n) => { retenir = true; return E.feuille(t, n); }, fermerFeuille: () => E.fermerFeuille(),
        aller: (autre) => demander(autre)
      });
      if (window.QUALITE && !juges[id]) juges[id] = window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-iles-' + id, depart: departDe(id), cible: 30, seuils: { med: 0.038 / 1.9, lent: 0.062 / 1.6, medHaut: 0.0225 / 1.9, lentHaut: 0.036 / 1.9 }, attenteMontee: 25, prudence: true, surChange: () => appliquerQualite() });
      ctx.qualite.regler(niveau(id), echelle(id)); ctx.qualite.id = id;
      qualites.push(ctx.qualite); v.qualite = ctx.qualite;
      try { v.inst = bancs[id].creer(hote, ctx); }
      catch (x) { console.error(x); hote.innerHTML = ''; v.inst = bouchon(id, 'Ce monde n’a pas pu s’ouvrir sur cet appareil.').creer(hote); }
      if (gardes[id]) { try { v.inst.restaurer(gardes[id]); } catch (x) { console.warn(x); } delete gardes[id]; }
      return v;
    }
    /* au plus quatre mondes ouverts : sur une tablette, chaque monde tient sa part de la carte graphique */
    function menager() {
      while (ordre.length > ((navigator.deviceMemory || 4) >= 4 ? 5 : 4)) {
        const id = ordre.shift(), v = vivants[id];
        if (!v || id === courant) continue;
        delete vivants[id];
        const partir = (e) => { if (e && !vivants[id]) gardes[id] = e; try { v.inst.detruire(); } catch (x) { console.warn(x); } v.hote.remove(); };
        try { if (v.inst.etatBientot) v.inst.etatBientot().then(partir, () => partir(null)); else partir(v.inst.etat()); } catch (x) { console.warn(x); partir(null); }
        const i = qualites.indexOf(v.qualite); if (i >= 0) qualites.splice(i, 1);
      }
    }
    const tailler = () => { const a = actuel(); if (a) a.inst.taille(a.hote.clientWidth || window.innerWidth, a.hote.clientHeight || window.innerHeight, window.devicePixelRatio || 1); };
    /* ── préparer un monde sans l'ouvrir : ses programmes (VGL.preparer) et ses longs calculs (le travailleur) ── */
    const calme = () => !document.hidden && !visee && !quitter && performance.now() - toucheT > 1500;
    function appreter(id, presse) {
      if (!bancs[id] || vivants[id]) return Promise.resolve();
      let c = chantiers[id];
      if (!c) {
        const def = bancs[id], hote = el('div', 'il-hote'), att = []; hote.hidden = true; scene.appendChild(hote);
        c = chantiers[id] = { hote, fini: false, job: null, total: 1, donnees: 1 };
        try {
          const l = def.programmes && window.VGL && window.VGL.preparer ? def.programmes(niveau(id)) : null;
          if (l) {
            const toile = document.createElement('canvas'); hote.appendChild(toile);
            const gl = toile.getContext('webgl2', def.contexte || { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
            if (gl) { hote.toilePrete = toile; c.total += l.length; c.job = window.VGL.preparer(gl, l, { urgent: !!presse, calme, lot: courant ? 12000 : 24000 }); att.push(c.job.promesse); } else toile.remove();
          }
          if (def.donnees) { c.donnees = 0; att.push(Promise.resolve(def.donnees(niveau(id))).then(() => { c.donnees = 1; })); }
        } catch (x) { console.warn(x); }
        c.promesse = Promise.all(att).catch((x) => console.warn(x)).then(() => { c.fini = true; });
      }
      if (presse && c.job) c.job.presser();
      return c.promesse;
    }
    /* l'avancement vrai du monde attendu (window.VOYAGES_PREPARE = { scene, fait, total }) ; après 0,4 s, trois souffles de vapeur montent au-dessus de son onglet */
    const souffle = el('div', 'il-souffle', '<i></i><i></i><i></i>', { 'aria-hidden': 'true' }); document.body.appendChild(souffle); let attenteT = 0, attenteId = null;
    function suivreAttente(t) {
      const c = visee && chantiers[visee];
      if (visee !== attenteId) { attenteId = visee; attenteT = t; }
      if (c) window.VOYAGES_PREPARE = { scene: visee, fait: c.fini ? c.total : c.donnees + (c.job ? c.total - 1 - c.job.liste.length : 0), total: c.total }; else if (window.VOYAGES_PREPARE) window.VOYAGES_PREPARE.fait = window.VOYAGES_PREPARE.total;
      const oui = !!c && !enVoyage && t - attenteT > 400; if (oui !== souffle.classList.contains('la')) souffle.classList.toggle('la', oui);
      if (oui) { const b = E.racine.querySelectorAll('.e-onglet')[DOCK.indexOf(visee)], r = b && b.getBoundingClientRect(); souffle.style.left = (r && r.width ? r.left + r.width / 2 : window.innerWidth / 2) + 'px'; souffle.style.top = (r && r.width ? r.top : window.innerHeight - 70) + 'px'; }
    }
    /* un toucher sur un onglet : le monde présent reste vivant pendant que l'autre se prépare */
    function demander(id) {
      if (!bancs[id] || (id === courant && !visee)) return actuel();
      visee = id; majOnglets();
      if (vivants[id] || id === courant) return ouvrir(id);
      const entrer = () => { if (visee === id) ouvrir(id); };
      appreter(id, true).then(() => requestAnimationFrame(entrer));
      return actuel();
    }
    function ouvrir(id) {
      visee = null;
      if (!bancs[id]) return actuel();
      if (id === courant) { majOnglets(); return actuel(); }
      if (quitter) quitter();
      const avant = actuel();
      if (avant || affiche) {
        if (avant) avant.inst.actif(false); const partir = avant ? () => { avant.hote.hidden = true; } : () => { affiche.remove(); affiche = null; };
        if (enVoyage) partir();
        else {   // son image reste dessous, jusqu'à ce que la nouvelle soit vraiment dessinée
          const min = setTimeout(() => quitter && quitter.montrer(), 5000);
          quitter = () => { clearTimeout(min); quitter = null; partir(); const v = actuel(); if (v) { v.hote.style.transition = v.hote.style.opacity = ''; } };
          quitter.images = 0; quitter.montrer = () => { clearTimeout(min); const v = actuel(), q = quitter; if (!v || !q || q.va) return; q.va = true; v.hote.style.transition = 'opacity .45s ease'; v.hote.style.opacity = 1; setTimeout(() => { if (quitter === q) q(); }, 520); };
        }
      }
      courant = id; calmeT = performance.now(); frein = { attend: false, n: 0 };
      const v = vivants[id] || creerBanc(id);
      v.hote.hidden = false; scene.appendChild(v.hote); v.hote.style.opacity = quitter ? 0 : ''; v.inst.actif(true); tailler(); majBarre(); majOnglets();
      ordre = ordre.filter((x) => x !== id); ordre.push(id); menager();
      return v;
    }
    const majOnglets = () => E.racine.querySelectorAll('.e-onglet').forEach((b, i) => b.setAttribute('aria-selected', String(DOCK[i] === (visee || courant))));
    const auto = (id) => juges[id] || { niveau: 'normal', echelle: 1 };
    const niveau = (id) => { const q = E ? E.qualite() : 'auto'; return q === 'haute' ? 'beau' : q === 'eco' ? 'eco' : q === 'moyenne' ? 'normal' : auto(id).niveau; };
    const echelle = (id) => (!E || E.qualite() === 'auto' ? Math.max(0.65, auto(id).echelle * (auto(id).niveau === 'eco' ? 0.8 : 1)) : E.echelle());
    function appliquerQualite() { if (!E) return; qualites.forEach((q) => q.regler(niveau(q.id), echelle(q.id))); tailler(); }

    E = window.ECRIN.creer({
      hote: document.body, cle: 'iles', titre: 'Les Îles de la casserole', peau: 'discrete', delai: 14,
      medaillon: false, plein: false, reglages: false,
      onglets: DOCK.map((id) => ({ id, nom: COURTS[id], icone: IC[id], action: () => demander(id) })),
      qualite: { change: () => appliquerQualite() }
    });
    E.racine.classList.add('il-ecrin');
    E.ui.append(haut, bas);
    if (IL.son) son = IL.son.creer();
    const app = {
      E, banc: () => courant, def: (id) => bancs[id], instance: () => actuel().inst, ouvrir, appreter, majBarre, toast: (t, ms) => E.toast(t, ms), son,
      spectacle(oui) { enVoyage = !!oui; tailler(); majBarre(); },
      reduit: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    };
    window.addEventListener('resize', tailler);
    const premier = o.banc || (IL.bancs.ile ? 'ile' : 'archipel');
    appreter(premier, true).then(() => {
      if (!courant && !visee) ouvrir(premier); E.racine.classList.add('repos');
      /* le reste se prépare au repos, du plus proche au plus lointain, un programme à la fois */
      setTimeout(async () => {
        if (IL.bancs.archipel && IL.bancs.archipel.donnees) await IL.bancs.archipel.donnees();
        const f = bancs[premier].tard, h = vivants[premier] && vivants[premier].hote.querySelector('canvas'), gl = f && h && h.getContext('webgl2');
        if (gl) await window.VGL.preparer(gl, f(), { calme }).promesse;
        for (const id of DOCK) await appreter(id);
        if (IL.terrain && IL.terrain.cuits) { const r = await N.travail('reliefs', { monts: [8, 9, 10] }); if (r) Object.assign(IL.terrain.cuits.mont, r.mont); }
      }, 3500);
    });
    /* à l'ouverture : le monde seul */
    E.racine.classList.add('repos');
    let tourImage = false, majT = 0, prec = 0, jugeT = 0, erreurs = 0;
    function boucle(t) {
      requestAnimationFrame(boucle);
      const dt = N.ecoule(t, prec); prec = t;
      if (document.hidden) return; suivreAttente(t);
      const a = actuel(); if (!a) return;
      const f = frein.n < 5 || (quitter && !quitter.va) ? frein : null; if (f && f.attend) return;
      if (visee && (tourImage = !tourImage)) return;   // un autre monde se prépare : une image sur deux, la carte lui est laissée
      try { a.inst.image(t / 1000, dt); erreurs = 0; }
      catch (e) { if (!erreurs++) console.error(e); if (erreurs === 8) E.toast('Ce monde ne s’affiche pas bien sur cet appareil.', 6000); }
      if (f) {   // à l'ouverture, ou tant que la toile est invisible, rien ne retient les images : on attend la carte après chaque image, sinon la file s'allonge sans fin
        const c = a.hote.querySelector('canvas'), gl = c && c.getContext('webgl2'); f.attend = true; const q = quitter;
        (gl && window.VGL && window.VGL.apres ? window.VGL.apres(gl, 3000) : Promise.resolve()).then(() => { f.attend = false; f.n++; if (q && quitter === q && !q.va && ++q.images === 2) q.montrer(); });
      }
      /* la qualité ne se juge que sur des images ordinaires : ni ouverture, ni compilation en cours */
      if (juges[courant]) { if (quitter || visee || t - calmeT < 3000 || (window.VGL && window.VGL.enTravail && window.VGL.enTravail())) jugeT = 0; else { if (jugeT) juges[courant].mesurer((t - jugeT) / 1000); jugeT = t; } }
      if (son) son.suivre();
      if (t - majT > 250) {
        majT = t;
        const txt = a.inst.legende ? a.inst.legende() : '';
        if (legende.textContent !== txt) legende.textContent = txt;
        legende.hidden = !txt;
        if (barreSale || (a.inst.pause && a.inst.enPause() !== a.pausePeinte)) majBarre();
      }
    }
    requestAnimationFrame(boucle);
    document.addEventListener('visibilitychange', () => { if (son) (document.hidden ? son.suspendre() : son.reprendre()); });
    window.__il = { app, ouvrir, demander, ecrin: E, get banc() { return courant; }, get instance() { const a = actuel(); return a ? a.inst : null; }, get prets() { return Object.keys(chantiers).filter((k) => chantiers[k].fini); }, juges };
    return window.__il;
  };
})(window.IL);
