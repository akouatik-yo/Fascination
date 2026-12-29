/* Le refuge vivant — rf-toucher.js (agent I) : le toucher de la scène et le menu radial.

   Principe : tout effet démarre à `pointerdown`, sans attendre `pointerup`. Un menu ne s'ouvre que si l'on garde le doigt
   immobile pendant deux secondes sur la créature (tolérance de 10 px CSS cumulés depuis le point d'appui, 14 pour une
   souris) ; entre 0,7 s et 2 s, un anneau fin se dessine autour du doigt.

   Arbre de décision (une seule créature touchée à la fois) :
     doigt posé sur une créature        elle se tourne vers lui et s'appuie (esprit « pose »), le poil se couche sous le doigt
                                         (une brosse du rendu), ronron qui monte, 6 ms de vibration
       … relevé vite, sans bouger        « tapote » : sursaut, rebond, couinement (12 ms)
       … glissé lentement                caresse (brosse qui suit le doigt, ronron proportionnel à la douceur)
       … glissé vite ou aller-retour     chatouille (elle se tortille, rit)
       … deuxième doigt sur elle         massage
       … immobile 2 s                    menu radial (Désert / Forêt / Le refuge, Carnet, Sa famille, Pelage, Réglages)
     doigt posé sur le fruit             il roule sous le doigt, se lance, se mange, nourrit la bauge (rf-jouet.js)
     doigt posé au sol                   l'appel : une onde, les proches viennent (refuge : tout de suite ; village : au relevé,
                                         sinon le glisser déplace le panorama)
     deux doigts hors d'une créature     pincer / déplacer le panorama

   Dépend de RF.interface (l'état S) et RF.ui, définis par rf-interface.js, qui appelle RF.toucher.lier(canevas). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const maintenant = () => performance.now();

  const TOL = 10, TOL_SOURIS = 14;     // px CSS : au-delà, l'appui n'est plus « immobile »
  const APPUI = 2000, ANNEAU = 700;    // ms
  const T = (RF.toucher = { TOL, APPUI, ANNEAU });
  let S = null, ui = null, cv = null;

  const app = (mod, fn, ...a) => { if (mod && typeof mod[fn] === 'function') { try { return mod[fn](...a); } catch (e) { console.error('[RF] ' + fn, e); } } return undefined; };
  const $ = (s) => document.querySelector(s);
  const reduit = () => !!(RF.etat && RF.etat.racine && RF.etat.racine.reglages.mouvementReduit);
  function vibrer(ms) { if (reduit()) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignoré */ } }

  const P = new Map();                 // pointeurs actifs : id -> enregistrement
  let arme = null;                     // appui long en cours : { id, c, x, y, debut }
  let pince = null, raf = 0, derniereCaresse = 0, derniereChatouille = 0;
  let menu = null;                     // { c, x, y, entrees, survol, ferme: timer }

  // ------------------------------------------------------------------ utilitaires
  // l'heure du geste lui-même ; repli sur l'horloge si le navigateur donne une autre base de temps
  function instant(e) { const n = maintenant(), t = e.timeStamp; return t > 0 && t <= n + 5 && n - t < 10000 ? t : n; }
  function pos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  const creature = (id) => RF.etat.creature(id);
  // Réflexes visuels immédiats du rendu (m.reflexe : dessinés dès l'image suivante, sans attendre la simulation).
  const reflexe = (c, nom, o) => { if (c && S.moteur && typeof S.moteur.reflexe === 'function') { try { S.moteur.reflexe(c.id, nom, o || {}); } catch (e) { /* ignoré */ } } };
  const enRefuge = () => S.vue === 'refuge';

  // Direction (lacet) pour que l'avant de la créature regarde le point (x, z) du monde.
  function lacetVers(c, p) { const dx = p.x - c.x, dz = p.z - c.z; return Math.hypot(dx, dz) < .03 ? null : Math.atan2(-dz, dx); }

  // ------------------------------------------------------------------ appui long : anneau puis menu
  function anneau(k, x, y) {
    const a = $('#rf-anneau'); if (!a) return;
    if (k == null) { a.hidden = true; return; }
    a.hidden = false; a.style.left = x + 'px'; a.style.top = y + 'px';
    const c = a.querySelector('.arc'); if (c) c.style.strokeDashoffset = String(163.4 * (1 - k));
    a.style.opacity = String(clamp(.35 + k * .65));
  }
  function armer(p, c) {
    // la durée se compte depuis l'instant du toucher (e.timeStamp), pas depuis celui où la page l'a traité
    arme = { id: p.id, cid: c.id, x: p.x0, y: p.y0, debut: p.t0, souris: p.souris, vu: maintenant() };
    if (!raf) raf = requestAnimationFrame(tic);
  }
  function desarmer() { arme = null; anneau(null); }
  let secours = maintenant();
  function tic() {
    raf = 0;
    if (!arme) return;
    const n = maintenant(), t = n - arme.debut, saut = n - arme.vu; arme.vu = n;
    // après un gel de la page, le relevé du doigt attend peut-être encore dans la file : on lui laisse un tour avant d'ouvrir le menu
    if (t >= APPUI && saut < 260) { declencher(); return; }
    anneau(t < ANNEAU ? null : (t - ANNEAU) / (APPUI - ANNEAU), arme.x, arme.y);
    raf = requestAnimationFrame(tic);
  }
  // Un minuteur de secours : si l'affichage ne donne plus d'image depuis 400 ms alors que la page répond, le menu s'ouvre tout de même à l'heure.
  // Il tient aussi la créature en place tant que le doigt reste posé (même immobile ou sur le menu).
  setInterval(() => {
    const n = maintenant(), saut = n - secours; secours = n;
    if (arme && saut < 260 && n - arme.debut >= APPUI && n - arme.vu > 400) declencher();
    for (const p of P.values()) if (p.type === 'corps') { const c = creature(p.cid); if (c && RF.esprit) app(RF.esprit, 'toucher', c, 'tiens', {}); }
  }, 150);

  function declencher() {
    const a = arme; if (!a) return;
    const p = P.get(a.id), c = creature(a.cid);
    desarmer();
    if (!p || !c || p.bouge) return;
    // la créature est-elle toujours sous le doigt ? (un réflexe fort a pu l'emporter)
    const ch = app(S.moteur, 'choisir', p.x, p.y);
    if (S.moteur && ch && ch.creature !== c.id) return;
    p.menu = true;
    retirerBrosse(c, p.id);
    c.herisse = Math.max(c.herisse || 0, .3);
    reflexe(c, 'relache'); reflexe(c, 'ondule');
    vibrer(18);
    ui.clic('ouvrir');
    ouvrirMenu(c, p.x, p.y);
  }

  // ------------------------------------------------------------------ le menu radial
  function entreesDe(c) {
    const m = RF.monde, ici = m ? m.village : 'refuge', r = RF.etat.racine;
    const L = [];
    for (const v of ['refuge', 'desert', 'foret']) if (v !== ici) L.push({ id: v, picto: v === 'refuge' ? 'nid' : v, label: v === 'refuge' ? 'Refuge' : v === 'desert' ? 'Désert' : 'Forêt', fait: () => ui.allerA(v) });
    L.push({ id: 'carnet', picto: 'carnet', label: 'Carnet', fait: () => RF.carnet && RF.carnet.ouvrir() });
    const famille = !(ici === 'refuge' && m.creatures.filter((x) => !x._absent).length < 2);
    if (famille) L.push({ id: 'famille', picto: 'famille', label: 'Famille', fait: () => ui.famille(c.id) });
    L.push({ id: 'pelage', picto: 'plume', label: 'Pelage', fait: () => RF.atelier && RF.atelier.ouvrir(c) });
    L.push({ id: 'reglages', picto: 'curseurs', label: 'Réglages', fait: () => ui.reglages() });
    void r;
    return L;
  }
  function ouvrirMenu(c, x, y) {
    fermerMenu(true);
    const boite = $('#rf-menu'); if (!boite) return;
    const W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight;
    const entrees = entreesDe(c);
    const n = entrees.length, R = n > 5 ? 112 : 100;
    const cx = clamp(x, R + 40, Math.max(R + 40, W - R - 40)), cy = clamp(y, R + 56, Math.max(R + 56, H - R - 56));
    boite.innerHTML = '';
    boite.style.left = cx + 'px'; boite.style.top = cy + 'px';
    const centre = ui.el('div', { class: 'menu-centre' }, ui.pastille(c));
    boite.appendChild(centre);
    entrees.forEach((en, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      en.px = cx + Math.cos(a) * R; en.py = cy + Math.sin(a) * R;
      const b = ui.el('button', { class: 'menu-entree', 'data-id': en.id, 'aria-label': en.label, style: `--dx:${Math.cos(a) * R}px;--dy:${Math.sin(a) * R}px;--i:${i}` },
        `${ui.picto(en.picto)}<span class="menu-nom">${en.label}</span>`);
      b.addEventListener('click', (e) => { e.stopPropagation(); choisirEntree(en); });
      boite.appendChild(b);
    });
    boite.hidden = false;
    menu = { c: c.id, x: cx, y: cy, entrees, survol: null, ferme: 0 };
    RF.emit('interface:menu', { ouvert: true });
  }
  function survoler(pt) {
    if (!menu) return;
    let meilleur = null, dmin = 44;
    for (const en of menu.entrees) { const d = Math.hypot(en.px - pt.x, en.py - pt.y); if (d < dmin) { dmin = d; meilleur = en; } }
    if (meilleur === menu.survol) return;
    menu.survol = meilleur;
    for (const b of $('#rf-menu').querySelectorAll('.menu-entree')) b.classList.toggle('survol', !!meilleur && b.dataset.id === meilleur.id);
    if (meilleur) vibrer(4);
  }
  function choisirEntree(en) {
    fermerMenu();
    ui.clic('ouvrir');
    try { en.fait(); } catch (e) { console.error('[RF] menu', e); }
  }
  function fermerMenu(silence) {
    if (!menu) { const b = $('#rf-menu'); if (b) b.hidden = true; return false; }
    clearTimeout(menu.ferme); menu = null;
    const b = $('#rf-menu'); if (b) { b.hidden = true; b.innerHTML = ''; }
    if (!silence) RF.emit('interface:menu', { ouvert: false });
    return true;
  }
  T.fermerMenu = fermerMenu;
  T.menuOuvert = () => !!menu;
  T.ouvrirMenu = ouvrirMenu;
  T.entrees = entreesDe;

  // ------------------------------------------------------------------ brosses (le poil se couche sous le doigt)
  function retirerBrosse(c, id) { if (c && c.brosses) c.brosses = c.brosses.filter((b) => b.id !== id); }
  function poserBrosse(c, p, point, vit, force) {
    if (!c.brosses) c.brosses = [];
    const b = { id: p.id, x: point.x, y: point.y, z: point.z, vx: vit ? vit.vx : 0, vy: vit ? vit.vy : 0, vz: vit ? vit.vz : 0, force };
    const i = c.brosses.findIndex((q) => q.id === p.id);
    if (i >= 0) c.brosses[i] = b; else c.brosses.push(b);
  }

  // ------------------------------------------------------------------ doigt posé : effet immédiat
  function poser(p, c) {
    const pt = p.choix.point || { x: c.x, y: c.y + .3, z: c.z };
    p.point = pt; p.dernierPoint = pt;
    poserBrosse(c, p, pt, null, .55);
    app(RF.esprit, 'toucher', c, 'pose', { lacet: lacetVers(c, pt) });
    reflexe(c, 'appui', { local: p.choix.local });
    RF.emit('enfant:pose', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z } });
    vibrer(6);
    // dessous ou flanc bas : elle se renverse
    const l0 = p.choix.local, l = l0 ? (Array.isArray(l0) ? { x: l0[0], y: l0[1], z: l0[2] } : l0) : null;
    if (l) { const n = Math.hypot(l.x || 0, l.y || 0, l.z || 0); if (n > 0 && (l.y || 0) / n < -.55) { app(RF.esprit, 'toucher', c, 'retourne', {}); reflexe(c, 'retourne'); } }
    if (P.size === 1) armer(p, c);
  }

  function caresser(p, c, pt, dt, dist) {
    const ch = app(S.moteur, 'choisir', pt.x, pt.y);
    const surLui = ch && ch.creature === c.id && ch.point;
    if (!surLui) { retirerBrosse(c, p.id); return; }
    const point = ch.point, avant = p.dernierPoint || point; p.dernierPoint = point;
    const d = Math.max(.001, dt / 1000);
    const vit = { vx: (point.x - avant.x) / d, vy: (point.y - avant.y) / d, vz: (point.z - avant.z) / d };
    const v = dist / d;                                      // px/s
    p.vit = p.vit * .6 + v * .4;
    const force = clamp(1 - p.vit / 700, .2, 1);              // lent = doux
    poserBrosse(c, p, point, vit, force);
    app(RF.esprit, 'toucher', c, 'tiens', {});
    const t = maintenant();
    // inversions de direction (aller-retour) dans la dernière seconde
    const dirx = Math.sign(pt.x - p.px) || 0;
    if (dist > 3 && dirx && p.dirx && dirx !== p.dirx) p.inversions.push(t);
    if (dist > 3 && dirx) p.dirx = dirx;
    p.inversions = p.inversions.filter((u) => t - u < 1200);
    const vif = p.vit > 600 || p.inversions.length >= 3;
    if (vif && t - derniereChatouille > 1500) {
      derniereChatouille = t;
      app(RF.esprit, 'toucher', c, 'chatouille-vite', {});
      reflexe(c, 'chatouille', { force: clamp(p.vit / 900, .4, 1) });
      RF.emit('enfant:chatouille', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z } });
      vibrer(4);
    } else if (!vif && t - derniereCaresse > 280) {
      derniereCaresse = t;
      app(RF.esprit, 'toucher', c, 'caresse', { force, brosses: c.brosses.length });
      RF.emit('enfant:caresse', { acteurs: [c.id], force });
      if (RF.monde && RF.monde.ouverture) RF.monde.ouverture.caresses += .28 * force;
      if (t - (p.pulse || 0) > 350) { p.pulse = t; vibrer(5); }
    }
  }

  // ------------------------------------------------------------------ pointeurs
  function bas(e) {
    if (e.pointerType === 'mouse' && e.button > 0) return;
    if (P.size >= 6) return;
    ui.audio();
    if (menu) { fermerMenu(); return; }                        // un doigt ailleurs referme le menu
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ }
    const pt = pos(e), t = instant(e);
    const choix = (S.moteur && app(S.moteur, 'choisir', pt.x, pt.y)) || null;
    const p = { id: e.pointerId, x0: pt.x, y0: pt.y, x: pt.x, y: pt.y, px: pt.x, py: pt.y, t0: t, tm0: t, tm: t, choix: choix || {}, bouge: false, travel: 0, vit: 0, inversions: [], dirx: 0, souris: e.pointerType === 'mouse', type: 'sol' };
    if (choix && choix.creature) { p.type = 'corps'; p.cid = choix.creature; }
    else if (RF.jouet && RF.jouet.touche(pt.x, pt.y)) p.type = 'fruit';
    else if (choix && (choix.agres || choix.source)) p.type = 'objet';
    P.set(e.pointerId, p);
    // l'aire de jeux : un doigt sur la balançoire la tire, sur la planche il pèse sur un bout
    if (p.type === 'objet' && p.choix.agres && RF.agres && P.size === 1) p.jeu = app(RF.agres, 'saisir', RF.monde, S.decor, p.choix.agres, pt) || null;
    if (P.size === 2) {
      const [a, b] = [...P.values()];
      desarmer();
      if (a.type === 'corps' && b.type === 'corps' && a.cid === b.cid) { const c = creature(a.cid); if (c) app(RF.esprit, 'toucher', c, 'masse', {}); a.masse = b.masse = true; }
      else pince = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
    if (p.type === 'corps') { const c = creature(p.cid); if (c) poser(p, c); }
    else if (p.type === 'fruit') RF.jouet.saisir(p, pt);
    else if (p.type === 'sol' && enRefuge()) appel(p, pt);
  }

  function appel(p, pt) {
    const ch = p.choix;
    p.appele = true;
    if (S.moteur && typeof S.moteur.onde === 'function' && ch && ch.sol) app(S.moteur, 'onde', ch.sol, .9); else ui.onde(pt.x, pt.y);
    if (!ch || !ch.sol) { RF.emit('enfant:appel', { lieu: null }); return; }
    RF.emit('enfant:appel', { lieu: ch.sol });
    vibrer(5);
    for (const c of RF.monde ? RF.monde.creatures : []) if (!c._absent && Math.hypot(c.x - ch.sol.x, c.z - ch.sol.z) < 4) app(RF.esprit, 'toucher', c, 'appel', { lieu: ch.sol });
  }

  function bouge(e) {
    const p = P.get(e.pointerId); if (!p) return;
    const pt = pos(e), tm = instant(e);
    const dx = pt.x - p.x, dy = pt.y - p.y, dt = Math.max(4, tm - p.tm);
    p.px = p.x; p.py = p.y; p.x = pt.x; p.y = pt.y; p.tm = tm;
    const dist = Math.hypot(dx, dy);
    p.travel += dist;
    if (p.menu) { survoler(pt); return; }
    if (P.size >= 2 && pince && !p.masse) {
      const [a, b] = [...P.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (S.vue !== 'refuge') { if (d > 10) app(S.moteur, 'zoomer', pince.d / d); app(S.moteur, 'deplacer', mx - pince.mx, my - pince.my); }
      pince = { d, mx, my }; return;
    }
    const tol = p.souris ? TOL_SOURIS : TOL;
    if (!p.bouge && p.travel > tol) { p.bouge = true; if (arme && arme.id === p.id) desarmer(); }
    if (p.type === 'corps') {
      const c = creature(p.cid); if (!c) return;
      if (p.bouge) caresser(p, c, pt, dt, dist);
      else app(RF.esprit, 'toucher', c, 'tiens', {});
    } else if (p.type === 'fruit') {
      RF.jouet.glisser(p, pt, dt, dist);
    } else if (p.jeu === 'tirer' && p.bouge) {
      app(RF.agres, 'tirer', S.decor, p.choix.agres, (pt.x - p.x0) / 130);
    } else if (p.bouge && !p.appele && S.vue !== 'refuge') {
      app(S.moteur, 'deplacer', dx, dy);
    }
  }

  function haut(e) {
    const p = P.get(e.pointerId); if (!p) return;
    P.delete(e.pointerId);
    if (P.size < 2) pince = null;
    if (p.jeu) app(RF.agres, 'lacher', S.decor, p.choix.agres);
    const enAppui = arme && arme.id === p.id ? arme : null;
    if (enAppui) desarmer();
    try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ignoré */ }
    const annule = e.type === 'pointercancel' || e.type === 'lostpointercapture';
    const duree = instant(e) - p.tm0;
    // la page a gelé et l'appui long s'est joué pendant le gel : on tranche sur la vraie durée du doigt, dans les deux sens
    if (!annule && enAppui && !p.bouge && duree >= APPUI) { arme = enAppui; P.set(p.id, p); declencher(); P.delete(p.id); }
    else if (p.menu && menu && !menu.survol && duree < APPUI - 120) { fermerMenu(); p.menu = false; }
    if (p.menu) {
      if (menu) {
        const en = menu.survol;
        if (en && !annule) choisirEntree(en);
        else { clearTimeout(menu.ferme); menu.ferme = setTimeout(() => fermerMenu(), 8000); }
      }
      return;
    }
    if (p.type === 'corps') {
      const c = creature(p.cid);
      if (c) {
        retirerBrosse(c, p.id);
        c._tenue = Math.min(c._tenue || 0, .15);
        reflexe(c, 'relache');
        if (!annule && !p.bouge && !p.masse && duree < 250) {
          app(RF.esprit, 'toucher', c, 'tapote', {});
          reflexe(c, 'tapote', { local: p.choix.local, force: .8 });
          RF.emit('enfant:tapote', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z } });
          vibrer(12);
          if (S.vue === 'village' || S.vue === 'coupe') ui.suivre(c.id);
        }
      }
    } else if (p.type === 'fruit') {
      RF.jouet.lacher(p, annule);
    } else if (!annule && !p.bouge && duree < 650) {
      if (p.type === 'sol' && !p.appele) appel(p, { x: p.x0, y: p.y0 });
      else if (p.type === 'objet') {
        const ch = p.choix;
        ui.onde(p.x0, p.y0); ui.clic();
        if (ch.source) app(RF.societe, 'action', RF.monde, S.decor, 'secouer', { source: ch.source });
        RF.emit(ch.source ? 'enfant:secouer' : 'enfant:agres', { cible: ch.source || ch.agres });
        // toucher un agrès y appelle quelqu'un (la créature qu'on suit, si elle veut bien)
        if (ch.agres && RF.agres) app(RF.agres, 'appeler', RF.monde, S.decor, ch.agres, S.selection);
      }
    }
  }

  // ------------------------------------------------------------------ branchement
  T.lier = function (canevas) {
    S = RF.interface; ui = RF.ui; cv = canevas;
    cv.addEventListener('pointerdown', bas);
    cv.addEventListener('pointermove', bouge);
    cv.addEventListener('pointerup', haut);
    cv.addEventListener('pointercancel', haut);
    cv.addEventListener('lostpointercapture', (e) => { if (P.has(e.pointerId)) haut(e); });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (S.vue !== 'refuge') app(S.moteur, 'zoomer', Math.exp(e.deltaY * .0012)); }, { passive: false });
    window.addEventListener('blur', T.annuler);
    document.addEventListener('visibilitychange', () => { if (document.hidden) T.annuler(); });
  };
  // Tout lâcher (changement de lieu, onglet caché, perte de focus).
  T.annuler = function () {
    desarmer(); pince = null; fermerMenu(true);
    for (const p of P.values()) { if (p.type === 'corps') { const c = creature(p.cid); if (c) { retirerBrosse(c, p.id); reflexe(c, 'relache'); c._tenue = Math.min(c._tenue || 0, .15); } } else if (p.type === 'fruit' && RF.jouet) RF.jouet.lacher(p, true); }
    P.clear();
  };
  T.actif = () => P.size > 0;
  // Essais : un doigt simulé sans passer par le DOM (banc de tests).
  T._etat = () => ({ arme, menu, pointeurs: P.size });
})();
