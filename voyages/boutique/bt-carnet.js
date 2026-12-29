/* Voyages · boutique — le carnet des découvertes et le plan de la boutique, avec les images peintes de l'interface.
   Carnet : chaque module ouvert y colle sa vignette dans un cadre, chaque endormi touché y laisse sa silhouette sous un sceau de lune,
   un compteur compte les merveilles (détails touchés), la carte du grenier et la clé étoile y apparaissent quand on les a trouvées.
   Plan : la coupe de la boutique en maison de poupée ; les pièces visitées s'allument, les autres restent dans l'ombre ; on touche une pièce allumée pour y aller. */
(function () {
  'use strict';
  const BT = window.BT, { $, el } = BT;
  const C = (BT.carnet = { ouverts: new Set(BT.stock.lire('modules-ouverts', [])), vu: BT.stock.lire('carnet-vu', 0), ouvert: false });
  const IMG = () => (BT.D && BT.D.images) || 'images/';
  const total = () => C.ouverts.size + BT.vue.endormis.size + BT.vue.merveilles.size + BT.vue.drapeaux.size;

  BT.surModule = ((ancien) => (m, ouvre) => { if (ancien) ancien(m, ouvre); if (ouvre && !m.futur && !C.ouverts.has(m.id)) { C.ouverts.add(m.id); BT.stock.ecrire('modules-ouverts', Array.from(C.ouverts)); C.pastille(); } })(BT.surModule);

  C.neuf = () => total() > C.vu;
  C.pastille = () => { const N = BT.interface && BT.interface.menu; if (N) N.racine.classList.toggle('bt-neuf', C.neuf()); };

  C.ouvrir = () => {
    const V = BT.vue; if (V.occupe || C.ouvert || BT.interface.plan) return; C.ouvert = true;
    const fond = $('#carnet'); fond.textContent = ''; fond.classList.add('visible');
    const large = innerWidth / innerHeight > 1.45, racine = IMG();
    const livre = el('div', 'carnet-livre' + (large ? ' large' : ''), fond);
    livre.style.backgroundImage = large ? `url("${racine}ui/ui-carnet.webp")` : `url("${racine}ui/tx-papier.webp")`;
    const page = el('div', 'carnet-page', livre);
    const tete = el('div', 'carnet-tete', page);
    // les trouvailles : merveilles, carte du grenier, clé étoile
    const mer = el('div', 'carnet-compteur', tete); mer.appendChild(BT.svg('<svg viewBox="0 0 24 24"><path d="M12 2l2.6 6.9L22 10l-5.6 4.8L18 22l-6-3.8L6 22l1.6-7.2L2 10l7.4-1.1z" fill="currentColor"/></svg>', 'ico')); el('b', '', mer, String(V.merveilles.size));
    const carte = el('div', 'carnet-trouvaille' + (V.drapeaux.has('carte-grenier') ? ' ok' : ''), tete); const ci = el('img', '', carte); ci.src = racine + 'ui/ui-carte.webp'; ci.alt = ''; if (V.drapeaux.has('carte-grenier')) el('i', 'croix', carte, '✕');
    const cle = el('div', 'carnet-trouvaille' + (V.drapeaux.has('cle-etoile') ? ' ok' : ''), tete); const ki = el('img', '', cle); ki.src = racine + 'ui/ui-cle-etoile.webp'; ki.alt = '';
    const grille = el('div', 'carnet-grille', page);
    const mods = V.donnees.modules.slice().sort((a, b) => (a.futur ? 1 : 0) - (b.futur ? 1 : 0));
    for (const m of mods) {
      const ouv = C.ouverts.has(m.id), dort = m.futur && V.endormis.has(touche(m)), c = el('div', 'carnet-case' + (ouv ? ' ouvert' : dort ? ' dort' : ' vide'), grille);
      if (m.vignette && (ouv || dort)) { const im = el('img', 'vig', c); im.src = m.vignette; im.alt = m.nom; im.draggable = false; im.addEventListener('error', () => im.remove()); }
      const cadre = el('img', 'cadre', c); cadre.src = racine + 'ui/ui-cadre.webp'; cadre.alt = '';
      if (dort) { const sc = el('img', 'sceau', c); sc.src = racine + 'ui/ui-sceau.webp'; sc.alt = ''; }
      if (!ouv && !dort) el('span', 'inconnu', c, '?');
    }
    const x = el('button', 'bouton b-fermer', livre); x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.appendChild(BT.svg(BT.icones.fermer));
    const fermer = () => { C.ouvert = false; fond.classList.remove('visible'); C.vu = total(); BT.stock.ecrire('carnet-vu', C.vu); C.pastille(); };
    x.addEventListener('click', fermer); fond.addEventListener('click', (e) => { if (e.target === fond) fermer(); });
    C.fermer = fermer; BT.son.jouer('froisse', { niveau: 0.35 });
  };
  // l'id du point d'un futur, pour savoir si son sceau est posé
  const touche = (m) => { for (const l of BT.vue.donnees.lieux) for (const p of l.points) if (p.action && p.action.module === m.id) return p.id; return ''; };

  /* ---------- le plan en maison de poupée ---------- */
  BT.interface.ouvrirPlanPeint = () => {
    const V = BT.vue, I = BT.interface, plan = V.donnees.plan || {}; if (V.occupe || I.plan || C.ouvert) return false;
    if (!Object.keys(plan).length) return false;
    I.plan = true; const fond = $('#plan'); fond.textContent = ''; fond.classList.add('visible'); fond.classList.add('peint');
    const boite = el('div', 'plan-boite peint', fond), defil = el('div', 'plan-defil', boite), maison = el('div', 'plan-maison', defil), racine = IMG();
    const im = el('img', '', maison); im.src = racine + 'ui/ui-plan.webp'; im.alt = ''; im.draggable = false;
    const parent = V.lieu.vue ? V.lieu.parent : V.lieuId;
    for (const l of V.donnees.lieux) {
      if (l.vue || !plan[l.id]) continue; const r = plan[l.id], vu = V.visites.has(l.id), ici = l.id === parent;
      const z = el('button', 'plan-piece' + (vu ? ' vu' : '') + (ici ? ' ici' : ''), maison); z.type = 'button'; z.setAttribute('aria-label', vu ? l.nom : 'Pièce inconnue');
      z.style.left = r[0] * 100 + '%'; z.style.top = r[1] * 100 + '%'; z.style.width = r[2] * 100 + '%'; z.style.height = r[3] * 100 + '%';
      if (vu && !ici) z.addEventListener('click', () => { I.fermerPlan(); V.aller(l.id, { transition: 'fondu' }); });
    }
    const x = el('button', 'bouton b-fermer', boite); x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.appendChild(BT.svg(BT.icones.fermer)); x.addEventListener('click', I.fermerPlan);
    fond.addEventListener('click', (e) => { if (e.target === fond) I.fermerPlan(); }, { once: true });
    // en portrait la maison de poupée est plus large que l'écran : on la fait glisser, centrée sur la pièce où l'on est
    const ici = plan[parent]; if (ici) defil.scrollLeft = (ici[0] + ici[2] / 2) * maison.offsetWidth - defil.clientWidth / 2;
    BT.son.jouer('froisse', { niveau: 0.3 }); return true;
  };
})();
