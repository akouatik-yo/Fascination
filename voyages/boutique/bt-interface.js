/* Voyages · boutique — l'interface : retour, les menus communs, plan de la boutique. Peu de texte, grandes cibles. */
(function () {
  'use strict';
  const BT = window.BT;
  const { $, el, svg } = BT;
  const I = (BT.interface = { plan: false });
  const IC = {
    fermer: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  };
  BT.icones = IC;

  /* ---------- les menus communs (briques/menu) : deux ronds à la place des boutons peints. Les anciens boutons → NOTES.md ---------- */
  const DESSINS = {
    arriere: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
    porte: '<path d="M6 20.500v-13a6 6 0 0 1 12 0v13M4 20.500h16"/><path d="M14.500 12.500h0" stroke-width="2.800"/>',
    entrer: '<path d="M13 4h5.500v16H13M3.500 12H13m-3.500-4 4 4-4 4"/>',
    lanterne: '<path d="M9 7h6l1.500 10h-9ZM9.500 7a2.500 2.500 0 0 1 5 0M8 20h8M12 10.500v3"/>',
    registre: '<path d="M12 6c-2-1.500-5-2-8-1.500v14c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500v-14c-3-.500-6 0-8 1.500Zm0 0v14"/>',
    maison: '<path d="M3.500 11 12 4l8.500 7M5.500 9.500V20h13V9.500M5.500 14.500h13M12 14.500V20"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.500M9.500 13h0M14.500 13h0" stroke-width="2.800"/>',
  };
  const libre = () => !BT.vue.occupe && !(BT.bloque && BT.bloque()) && !BT.modules.courant;
  /* le nom d'une pièce déjà vue ; sinon ce qu'on en sait : un coin à voir de près, ou une porte */
  const nomLieu = (id) => { const l = BT.vue.donnees.lieux.find((x) => x.id === id); if (l && BT.vue.visites.has(id)) { const n = l.court || l.nom; return n.charAt(0).toUpperCase() + n.slice(1); } return l && l.vue ? 'De près' : 'Porte'; };
  /* la rangée du bas : revenir, entrer, les pièces voisines (toucher = toucher la porte peinte), révéler */
  function bas() {
    const V = BT.vue, M = BT.modules, l = [];
    const a = (id, nom, icone, faire) => l.push({ id, nom, icone, type: 'action', faire });
    if (M.present) {
      a('retour', 'Reculer', 'arriere', () => M.fermerNote());
      if (!M.present.m.futur) a('entrer', 'Entrer', 'entrer', () => { BT.son.eveiller(); M.entrer(); });
      return l;
    }
    if (V.recoin || V.histoire.length) a('retour', 'Retour', 'arriere', () => { if (libre()) V.retour(); });
    const vus = new Set();
    for (const p of V.lieu ? V.actifs().slice().sort((m, n) => m.cx - n.cx) : []) {   // de gauche à droite, comme à l'écran
      const x = p.def.action;
      if (!x || x.type !== 'lieu' || vus.has(x.vers)) continue;
      vus.add(x.vers);
      if (vus.size <= 6) a('vers-' + x.vers.replace(/[^\w-]/g, '-'), nomLieu(x.vers), 'porte', () => { if (libre()) { BT.son.eveiller(); V.activer(p); } });
    }
    a('reveler', 'Révéler', 'lanterne', () => V.reveler());
    return l;
  }
  const gauche = () => {
    const PF = window.PF, l = [];
    const a = (id, nom, icone, faire, plus) => l.push(Object.assign({ id, nom, icone, type: 'action', faire: () => { I.menu.fermerFeuille(); BT.son.eveiller(); faire(); } }, plus));
    if (PF && PF.ui && PF.ui.registre) a('registre', 'Registre', 'registre', () => { if (libre()) PF.ui.registre(); });
    a('carnet', 'Carnet', 'fiches', () => BT.carnet && BT.carnet.ouvrir(), { marque: () => (BT.carnet && BT.carnet.neuf() ? '•' : '') });
    a('pieces', 'La boutique', 'maison', () => { if (!I.ouvrirPlanPeint || !I.ouvrirPlanPeint()) I.ouvrirPlan(); });
    if (BT.domaine) a('manoir', 'Le manoir', 'porte', () => { if (libre()) BT.domaine.ouvrir(); });
    if (window.__VJ) a('essais-auto', 'Essais', 'robot', () => window.postMessage({ vj: 'ouvrir-essais' }, '*')); // le journal d'essai, seulement s'il est installé
    return l;
  };
  const profil = () => { const PF = window.PF; if (PF && PF.ui && PF.ui.profil && libre()) { I.menu.fermerFeuille(); PF.ui.profil(); } };

  const allerScene = (module, scene) => { I.menu.fermerFeuille(); BT.son.eveiller(); BT.modules.ouvrirScene(module, scene); };

  function creerMenu() {
    const MN = window.MENU; if (!MN || !MN.creer) return;
    for (const k in DESSINS) MN.icone(k, DESSINS[k]);
    const V = BT.vue;
    I.menu = MN.creer({
      module: 'boutique', nom: 'La boutique', icone: 'maison', peau: { matiere: 'bois' },
      vue: {
        recentrer: { faire: () => { if (libre()) V.camVers(V.limites({ x: V.W / 2, y: V.H / 2, s: V.base }), 500, 'douce'); }, visible: () => !!(V.cam && !V.recoin && (V.W * V.base > V.vw + 2 || V.H * V.base > V.vh + 2)) },
      },
      son: {
        muet: { lire: () => !BT.son.actif, ecrire: (m) => { if (!!m === !!BT.son.actif) BT.son.basculer(); BT.son.eveiller(); } },
        volume: { lire: () => MN.general.lire().volume, ecrire: (v) => MN.general.ecrire({ volume: v }) },
      },
      gauche, bas, scene: () => V.lieuId,
      /* la page qui porte les modules : elle ouvre elle-même ce qu'on touche au plan */
      coquille: { aller: allerScene, profil, emporter: () => { const PF = window.PF; if (PF && PF.ui) { I.menu.fermerFeuille(); PF.ui.emporter(PF.courant()); } } },
    });
    /* les écrans de la boutique ont leur croix : les ronds s'effacent le temps qu'ils sont là */
    const ecrans = ['#plan', '#carnet', '#carte', '#essais'];
    const voir = () => document.body.classList.toggle('bt-couvert', ecrans.some((s) => { const e = $(s); return !!e && e.classList.contains('visible'); }));
    const obs = new MutationObserver(voir), suivre = (e) => obs.observe(e, { attributes: true, attributeFilter: ['class'] });
    for (const s of ecrans) if ($(s)) suivre($(s));
    new MutationObserver((L) => { for (const m of L) for (const n of m.addedNodes) if (n.id === 'essais') { suivre(n); voir(); } }).observe(document.body, { childList: true });
  }

  I.init = () => {
    creerMenu();
    I.son = true;   // le registre des profils attend ce drapeau avant de se brancher (pf-registre.js)
    BT.surNav = I.majNav;
    BT.bloque = () => I.plan || (BT.carnet && BT.carnet.ouvert) || $('#carte').classList.contains('visible');
    I.majNav(); if (BT.carnet) BT.carnet.pastille();
  };
  I.majNav = () => { if (I.menu && BT.vue.lieu) I.menu.rafraichir(); };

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
    if (typeof window.voyagesBack === 'function' && window.voyagesBack() === true) return true;   // menus : la bulle, puis la feuille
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
