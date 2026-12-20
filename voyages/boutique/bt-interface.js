/* Voyages · boutique — l'interface : retour, « révéler », plan de la boutique, son. Peu de texte, grandes cibles. */
(function () {
  'use strict';
  const BT = window.BT;
  const { $, el, svg } = BT;
  const I = (BT.interface = { plan: false });
  const IC = {
    retour: '<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    oeil: '<svg viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>',
    plan: '<svg viewBox="0 0 24 24"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Zm0 0v14m6-12v14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    son: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    muet: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    fermer: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  };
  BT.icones = IC;

  I.init = () => {
    const bar = $('#interface'), img = (f) => { const i = document.createElement('img'); i.alt = ''; i.draggable = false; i.src = ((BT.D && BT.D.images) || 'images/') + 'ui/' + f; i.className = 'peint'; return i; };
    // un bouton : l'image peinte de la conception quand elle existe (sinon le pictogramme), toujours dans un rond de verre d'au moins 56 px
    const b = (classe, icone, label, clic, peinte) => {
      const x = el('button', 'bouton ' + classe, bar); x.type = 'button'; x.setAttribute('aria-label', label);
      const ico = svg(icone); x.appendChild(ico);
      if (peinte) { const i = img(peinte); i.addEventListener('load', () => { ico.remove(); x.appendChild(i); }); }
      x.addEventListener('click', (e) => { e.stopPropagation(); BT.son.eveiller(); clic(x); }); return x;
    };
    I.retour = b('b-retour', IC.retour, 'Retour', () => BT.vue.retour(), 'ui-main.webp');
    I.reveler = b('b-reveler', IC.oeil, 'Révéler les objets', () => BT.vue.reveler(), 'ui-lanterne.webp');
    I.planBtn = b('b-plan', IC.plan, 'Plan de la boutique', () => { if (!BT.interface.ouvrirPlanPeint || !BT.interface.ouvrirPlanPeint()) I.ouvrirPlan(); }, 'ui-carte.webp');
    I.carnetBtn = b('b-carnet', IC.plan, 'Carnet', () => BT.carnet && BT.carnet.ouvrir(), 'ui-carnet-ferme.webp');
    I.son = b('b-son', BT.son.actif ? IC.son : IC.muet, 'Son', (x) => { const on = BT.son.basculer(); x.replaceChildren(svg(on ? IC.son : IC.muet)); x.classList.toggle('coupe', !on); });
    I.son.classList.toggle('coupe', !BT.son.actif);
    BT.surNav = I.majNav;
    BT.bloque = () => I.plan || (BT.carnet && BT.carnet.ouvert) || $('#carte').classList.contains('visible');
    I.majNav(); if (BT.carnet) BT.carnet.pastille();
  };
  I.majNav = () => { const V = BT.vue; I.retour.classList.toggle('visible', !!(V.recoin || V.histoire.length || BT.modules.present)); };

  /* le plan : un schéma des lieux déjà visités, reliés par leurs portes ; on touche un lieu pour y aller */
  I.ouvrirPlan = () => {
    const V = BT.vue; if (V.occupe || I.plan) return; I.plan = true;
    const fond = $('#plan'); fond.textContent = ''; fond.classList.add('visible');
    const lieux = V.donnees.lieux.filter((l) => !l.vue && (V.visites.has(l.id) || !V.donnees.plan)), W = 100, H = 100, plan = V.donnees.plan || {};
    const boite = el('div', 'plan-boite', fond), titre = el('h2', '', boite, 'La boutique');
    const zone = el('div', 'plan-zone', boite);
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'plan-svg'); zone.appendChild(s);
    // les pièces visitées s'allument ; position : le rectangle de la coupe de la boutique (planBoutique), sinon une grille
    const pos = (l, i) => (plan[l.id] ? [(plan[l.id][0] + plan[l.id][2] / 2) * 90 + 5, (plan[l.id][1] + plan[l.id][3] / 2) * 90 + 5] : l.plan ? [l.plan.x, l.plan.y] : [20 + (i % 3) * 30, 25 + Math.floor(i / 3) * 30]);
    const P = new Map(lieux.map((l, i) => [l.id, pos(l, i)]));
    for (const l of lieux) for (const p of l.points || []) if (p.action && p.action.type === 'lieu' && P.has(p.action.vers) && l.id < p.action.vers) {
      const a = P.get(l.id), b = P.get(p.action.vers), ln = document.createElementNS(ns, 'line'); ln.setAttribute('x1', a[0]); ln.setAttribute('y1', a[1]); ln.setAttribute('x2', b[0]); ln.setAttribute('y2', b[1]); ln.setAttribute('class', 'plan-lien'); s.appendChild(ln);
    }
    const parent = V.lieu.vue ? V.lieu.parent : V.lieuId;
    for (const l of lieux) {
      const [x, y] = P.get(l.id), vu = V.visites.has(l.id), ici = l.id === parent;
      const g = document.createElementNS(ns, 'g'); g.setAttribute('class', 'plan-noeud' + (vu ? ' vu' : '') + (ici ? ' ici' : '')); g.setAttribute('transform', `translate(${x} ${y})`);
      const c = document.createElementNS(ns, 'circle'); c.setAttribute('r', 7.5); g.appendChild(c);
      const t = document.createElementNS(ns, 'text'); t.setAttribute('y', 13.5); t.textContent = vu ? (l.court || l.nom) : '?'; g.appendChild(t);
      if (ici) { const p = document.createElementNS(ns, 'circle'); p.setAttribute('r', 2.6); p.setAttribute('class', 'ici-point'); g.appendChild(p); }
      if (vu && !ici) g.addEventListener('click', () => { I.fermerPlan(); V.aller(l.id, { transition: 'fondu' }); });
      s.appendChild(g);
    }
    const x = el('button', 'bouton b-fermer', boite); x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.appendChild(svg(IC.fermer)); x.addEventListener('click', I.fermerPlan);
    fond.addEventListener('click', (e) => { if (e.target === fond) I.fermerPlan(); }, { once: true });
    BT.son.jouer('tic', { niveau: 0.3 });
  };
  I.fermerPlan = () => { I.plan = false; $('#plan').classList.remove('visible', 'peint'); };

  /* le retour d'Android (et la touche Échap) : un seul point d'entrée, appelé par l'application */
  window.voyagesRetour = () => {
    if (BT.modules.retourAndroid()) return true;
    if (BT.essais && BT.essais.ouvert) { BT.essais.fermer(); return true; }
    if (BT.modules.present) { BT.modules.fermerNote(); return true; }
    if (BT.carnet && BT.carnet.ouvert) { BT.carnet.fermer(); return true; }
    if (I.plan) { I.fermerPlan(); return true; }
    const c = $('#carte'); if (c.classList.contains('visible')) { c.classList.remove('visible'); return true; }
    const V = BT.vue; if (V.occupe) return true;
    if (V.recoin || V.histoire.length) { V.retour(); return true; }
    return false;
  };
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !BT.modules.courant) window.voyagesRetour(); });
})();
