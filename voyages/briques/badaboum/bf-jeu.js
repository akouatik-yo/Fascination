/* Badaboum & Fils · le socle : écrans, boutons, sauvegarde, sons, scène partagée, titre, tir, spectacle et devis.
   BF.jeu.aller(nom, arg) ; BF.ecrans[nom](racine, arg) → { quitter(), image(dt), taille() }. */
(function (g) {
'use strict';
const BF = g.BF = g.BF || {};
if (typeof document === 'undefined') return;
const J = BF.jeu = {}, E = BF.ecrans = BF.ecrans || {};
BF.missions = BF.missions || [];
const borne = J.borne = (x, a, b) => x < a ? a : x > b ? b : x;

/* ─── le dom ─── */
const el = J.el = (tag, cls, html, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; if (parent) parent.appendChild(n); return n; };
J.bouton = (parent, cls, html, f, titre) => { const b = el('button', 'bf-btn ' + (cls || ''), html, parent); b.type = 'button'; if (titre) { b.setAttribute('aria-label', titre); b.title = titre; } b.addEventListener('click', (e) => { e.stopPropagation(); J.son('clic'); f(e); }); return b; };
const svg = (d, vb) => `<svg viewBox="${vb || '0 0 24 24'}" aria-hidden="true">${d}</svg>`;
J.icones = {
  retour: svg('<path d="M10 5 3 12l7 7M4 12h11a5 5 0 0 1 5 5v2" fill="none" stroke-width="3.2"/>'),
  defaire: svg('<path d="M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-4" fill="none" stroke-width="3"/>'),
  refaire: svg('<path d="m16 4 5 5-5 5M20 9H10a6 6 0 0 0 0 12h4" fill="none" stroke-width="3"/>'),
  gomme: svg('<path d="m4 15 9-10 7 6-8 9H8zM9 10l7 6M12 20h9" fill="none" stroke-width="2.6"/>'),
  son: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke-width="2.2"/>'),
  muet: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m16 9 6 6m0-6-6 6" fill="none" stroke-width="2.6"/>'),
  jouer: svg('<path d="M7 4v16l13-8z" stroke-width="2"/>'),
  pause: svg('<path d="M7 5v14M16 5v14" fill="none" stroke-width="4.5"/>'),
  revoir: svg('<path d="M5 12a7 7 0 1 0 2.5-5.4M8 2 7 7.200l5 .8" fill="none" stroke-width="3"/>'),
  ralenti: svg('<path d="M3 17h15c3 0 3-6 0-6l-1-4M19 11l2-4M15 17a6 6 0 0 0-12 0M9 17a3 3 0 0 1 0-6" fill="none" stroke-width="2.4"/>'),
  auto: svg('<path d="M3 7h12v10H3zM15 10.500l6-3v9l-6-3" fill="none" stroke-width="2.4"/><circle cx="9" cy="12" r="2.200"/>'),
  large: svg('<path d="M3 21h18M8 21V4h8v17M10 8h1m2 0h1m-4 4h1m2 0h1m-4 4h1m2 0h1" fill="none" stroke-width="2.2"/>'),
  pied: svg('<path d="M3 21h18M6 21 9 3h6l3 18M9.500 12h5" fill="none" stroke-width="2.2"/>'),
  voisin: svg('<path d="m4 11 8-7 8 7M6 10v10h12V10M10 20v-5h4v5" fill="none" stroke-width="2.4"/>'),
  ciel: svg('<path d="M12 3 3 8l9 5 9-5zM3 13l9 5 9-5" fill="none" stroke-width="2.4"/>'),
  dedans: svg('<path d="M4 4h16v16H4zM4 4l5 5h6l5-5M9 9v6l-5 5M15 9v6l5 5M9 15h6" fill="none" stroke-width="2"/>'),
  oreille: svg('<path d="M7 9a5 5 0 0 1 10 0c0 4-4 4-4 8a3 3 0 0 1-5 2M10 10a2 2 0 0 1 4 0" fill="none" stroke-width="2.6"/>'),
};

/* ─── la sauvegarde ─── */
J.lire = (k, d) => { try { const v = localStorage.getItem('badaboum:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
J.garder = (k, v) => { try { localStorage.setItem('badaboum:' + k, JSON.stringify(v)); } catch (e) { /* stockage refusé : on joue quand même */ } };

/* ─── les sons : muets tant que rien n'est touché ─── */
let moteur = null, muet = J.lire('muet', false);
const RECETTES = {
  'bf-clic': { duree: .09, variantes: 3, faire(c, s, i, o) { o.ton(0, .06, 'triangle', 640 + i * 60, 300, .5, .002, s); o.bruit(o.blanc, 0, .03, 'bandpass', 2600, 1800, 2, .4, .001, s); } },
  'bf-pose': { duree: .28, variantes: 3, faire(c, s, i, o) { o.ton(0, .2, 'sine', 300 + i * 40, 120, .7, .002, s); o.bruit(o.blanc, .02, .08, 'bandpass', 1600, 900, 3, .5, .002, s); } },
  'bf-tic': { duree: .2, variantes: 1, faire(c, s, i, o) { o.ton(0, .16, 'square', 520, 510, .25, .002, s); } },
  'bf-sifflet': { duree: .34, variantes: 2, faire(c, s, i, o) { const q = o.ton(0, .3, 'sine', 2350 + i * 30, 2420, .5, .015, s); o.lfo(q.source.frequency, 34, 130, 0, .3); o.bruit(o.blanc, 0, .3, 'bandpass', 2400, 2500, 9, .25, .02, s); } },
  'bf-levier': { duree: .4, variantes: 1, faire(c, s, i, o) { o.bruit(o.blanc, 0, .12, 'bandpass', 900, 2400, 4, .6, .005, s); o.ton(.1, .28, 'sine', 160, 55, .9, .003, s); } },
  'bf-boum': { duree: 1.4, variantes: 3, faire(c, s, i, o) { o.ton(0, .55, 'sine', 130 - i * 14, 34, .9, .004, s); o.bruit(o.brun, 0, 1.3, 'lowpass', 1600, 130, .6, 1, .004, s); o.bruit(o.blanc, 0, .12, 'bandpass', 2400, 900, .7, .4, .002, s); } },
  'bf-petit': { duree: .4, variantes: 3, faire(c, s, i, o) { o.ton(0, .14, 'triangle', 420 + i * 50, 120, .6, .002, s); o.bruit(o.blanc, 0, .25, 'bandpass', 3200, 800, 1.2, .5, .002, s); } },
  'bf-choc': { duree: .8, variantes: 4, faire(c, s, i, o) { o.ton(0, .28, 'sine', 90 - i * 8, 38, .8, .004, s); o.bruit(o.brun, 0, .7, 'lowpass', 900 + i * 200, 100, .7, .9, .005, s); } },
  'bf-gronde': { duree: 3.2, variantes: 2, faire(c, s, i, o) { o.bruit(o.brun, 0, 3.1, 'lowpass', 420, 90, .8, 1, .5, s); o.bruit(o.rose, .1, 2.6, 'bandpass', 700, 250, .7, .35, .6, s); } },
  'bf-verre': { duree: .7, variantes: 3, faire(c, s, i, o) { for (let k = 0; k < 9; k++) { const t = o.alea() * .35; o.ton(t, .12, 'sine', 2400 + o.alea() * 4200, null, .12, .001, s); } } },
  'bf-tampon': { duree: .3, variantes: 1, faire(c, s, i, o) { o.ton(0, .2, 'sine', 150, 60, 1, .002, s); o.bruit(o.blanc, 0, .07, 'lowpass', 2000, 500, .7, .6, .001, s); } },
  'bf-diva': { duree: 1.1, variantes: 2, faire(c, s, i, o) { const q = o.ton(0, 1, 'sine', 880, 990, .45, .08, s); o.lfo(q.source.frequency, 6, 28, 0, 1); o.ton(0, .9, 'triangle', 1320, 1485, .12, .1, s); } },
  'bf-rate': { duree: .9, variantes: 1, faire(c, s, i, o) { o.ton(0, .3, 'sawtooth', 220, 205, .25, .02, s); o.ton(.32, .55, 'sawtooth', 185, 130, .25, .02, s); } },
  'bf-bravo': { duree: 1.2, variantes: 1, faire(c, s, i, o) { [523, 659, 784, 1046].forEach((f, k) => o.ton(k * .13, .5, 'triangle', f, f, .35, .01, s)); } },
};
J.son = function (nom, p) {
  if (muet) return; if (!moteur) { if (!g.MOTEUR_SON || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : true)) return; try { moteur = g.MOTEUR_SON.page({ voix: 14, latence: .08 }); moteur.allumer(true); moteur.fabriquer(RECETTES).catch(() => {}); } catch (e) { return; } }
  moteur.jouer('bf-' + nom, p);
};
J.muet = (v) => { if (v != null) { muet = v; J.garder('muet', v); if (moteur) moteur.allumer(!v); } return muet; };
J.boutonSon = (parent) => { const b = J.bouton(parent, 'bf-rond', muet ? J.icones.muet : J.icones.son, () => { J.muet(!muet); b.innerHTML = muet ? J.icones.muet : J.icones.son; if (!muet) J.son('clic'); }, 'Son'); return b; };

/* ─── la scène partagée ─── */
let scene = null, toile = null, sceneRate = false;
J.scene = function () {
  if (scene || sceneRate) return scene;
  toile = el('canvas'); toile.id = 'bf-toile'; document.body.prepend(toile);
  const q = /[?&]q=(\d)/.exec(location.search), modeste = (navigator.deviceMemory || 8) <= 2;
  try { scene = BF.scene(toile, { qualite: q ? +q[1] : modeste ? 0 : 1, garder: /[?&]garder/.test(location.search) }); } catch (e) { sceneRate = e.stack || String(e); console.error(sceneRate); return null; }
  scene.taille(innerWidth, innerHeight); return scene;
};
J.toile = (v) => { if (toile) toile.style.display = v ? 'block' : 'none'; return toile; };
/* attend les images, compile sans figer */
J.preparerScene = async () => { const s = J.scene(); if (!s) throw new Error('pas de dessin possible'); g.VOYAGES_PREPARE = { scene: 'Badaboum & Fils', fait: 0, total: 3 }; try { await s.imagesPretes(); await s.preparer((n) => { g.VOYAGES_PREPARE = { scene: 'Badaboum & Fils', fait: n, total: 3 }; }); } finally { g.VOYAGES_PREPARE = null; } };
/* qui porte quoi : le calcul se fait à côté, l'écran ne se fige pas */
const analyses = new Map();
J.analyser = function (cle, S) {
  if (analyses.has(cle)) return analyses.get(cle);
  const p = new Promise((ok) => {
    const ici = () => setTimeout(() => ok(BF.analyse(S)), 30);
    try {
      const url = URL.createObjectURL(new Blob(['var BF={};self.BF=BF;' + BF.sources.map((f) => '(' + f + ')(self);').join('\n') + ';self.onmessage=function(e){self.postMessage(BF.analyse(e.data));};'], { type: 'text/javascript' }));
      const w = new Worker(url), fin = () => { w.terminate(); URL.revokeObjectURL(url); }; w.onmessage = (e) => { fin(); ok(e.data); }; w.onerror = () => { fin(); ici(); }; w.postMessage(S);
    } catch (e) { ici(); }
  });
  analyses.set(cle, p); if (analyses.size > 40) analyses.delete(analyses.keys().next().value); return p;
};

/* ─── les écrans ─── */
let courant = null, nomCourant = '', jeton = 0;
J.aller = function (nom, arg) {
  if (courant) { try { courant.ecran.quitter && courant.ecran.quitter(); } catch (e) { console.error(e); } courant.racine.remove(); }
  jeton++; const racine = el('div', 'bf-ecran bf-e-' + nom, null, document.body); nomCourant = nom; courant = { racine, ecran: {} };
  if (scene) { scene.libre = null; scene.avantRendu = null; }
  J.toile(false); courant.ecran = E[nom](racine, arg, jeton) || {};
};
J.vivant = (j) => j === jeton;
J.ecran = () => nomCourant;
J.courant = () => courant && courant.ecran;
J.petit = () => innerHeight < 500;
J.image = (nom) => (BF.imagesJeu && BF.imagesJeu[nom]) || '';
J.tete = (qui, pose, cls, parent) => { const i = el('img', 'bf-tete ' + (cls || ''), null, parent); i.src = J.image(qui + '-' + pose); i.alt = ''; i.draggable = false; return i; };
/* une bulle de BD qui passe */
J.bulle = function (texte, o) {
  o = o || {}; const p = courant.racine; for (const q of p.querySelectorAll('.bf-bulle')) q.remove();
  const b = el('div', 'bf-bulle' + (o.cls ? ' ' + o.cls : ''), null, p); if (o.qui) J.tete(o.qui, o.pose || 'regarde', 'bf-bulle-tete', b); el('span', null, texte, b);
  setTimeout(() => b.remove(), o.duree || 3200); b.addEventListener('pointerdown', () => b.remove()); return b;
};
J.attente = function (texte) { const a = el('div', 'bf-attente', null, courant.racine); J.tete('pigeon', 'regarde', 'bf-attente-tete', a); const t = el('b', null, texte, a); return { texte: (x) => { t.textContent = x; }, fin: () => a.remove() }; };

/* les charges : vignette découpée dans la planche peinte du rendu */
const vignettes = new Map(); let planche = null, plancheP = null;
J.chargerPlanche = () => plancheP || (plancheP = new Promise((ok) => { const src = BF.images && BF.images.charges; if (!src) return ok(null); const i = new Image(); i.onload = () => { planche = i; ok(i); }; i.onerror = () => ok(null); i.src = src; }));
J.vignette = function (type) {
  if (vignettes.has(type)) return vignettes.get(type);
  const ia = (BF.atlasCharges || []).indexOf(type); if (!planche || ia < 0) return '';
  const w = planche.width / 4, h = planche.height / 3, c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), k = Math.min(160 / w, 160 / h); x.drawImage(planche, (ia % 4) * w, (ia / 4 | 0) * h, w, h, 80 - w * k / 2, 80 - h * k / 2, w * k, h * k);
  const u = c.toDataURL(); vignettes.set(type, u); return u;
};
J.nom = (type) => BF.charges[type].nom.replace(/^La /, '');

/* ─── l'écran titre ─── */
E.titre = function (racine) {
  const fond = el('div', 'bf-fond', null, racine); fond.style.backgroundImage = 'url(' + J.image('titre') + ')';
  const col = el('div', 'bf-enseigne', null, racine);
  el('h1', null, '<span>Badaboum</span><span>&amp; Fils</span>', col);
  el('p', 'bf-slogan', 'Tout doit descendre.', col);
  const p = el('div', 'bf-portes', null, col);
  J.bouton(p, 'bf-gros bf-jaune', 'Au boulot', () => J.aller('bureau'));
  J.bouton(p, 'bf-gros bf-turquoise', 'Chantier libre', () => J.aller('constructeur'));
  J.bouton(p, 'bf-gros bf-creme', 'Juste regarder', () => J.regarder(0));
  J.boutonSon(racine).classList.add('bf-coin');
  /* personne ne touche à rien : les chantiers passent tout seuls */
  let veille = 0;
  const attendre = () => { clearTimeout(veille); veille = setTimeout(() => { if (!document.hidden) J.regarder(0); else attendre(); }, 22000); };
  racine.addEventListener('pointerdown', attendre); attendre();
  return { quitter() { clearTimeout(veille); } };
};

/* ─── « Juste regarder » : les chantiers passent tout seuls ─── */
J.regarder = function (rang) {
  const l = BF.missions.filter((m) => m.demo); if (!l.length) return J.aller('titre'); const m = l[((rang % l.length) + l.length) % l.length];
  J.aller('tir', { mission: m, charges: m.demo.map((c) => Object.assign({}, c)), regarder: rang });
};

/* ─── le tir : le pigeon siffle trois fois pendant que le film se calcule ─── */
J.structure = function (m) {
  const S = BF.structures[m.structure].batir(m.params || {}); S.style = m.style || 'bureaux';
  if (m.trous && m.trous.length) { const hors = new Set(), acc = new Set(m.trous); for (const a of S.accroches) if (acc.has(a.id)) for (const e of a.elements) hors.add(e); S.elements = S.elements.filter((e) => !hors.has(e.id)); S.noeuds = S.noeuds.filter((n) => !hors.has(n.a) && !hors.has(n.b)); S.accroches = S.accroches.filter((a) => !acc.has(a.id)); }
  return S;
};
/* voisins : distances depuis la façade ; côté 1 à droite, −1 à gauche */
J.voisins = function (m, S) {
  const b = S.boite; return (m.voisins || []).map((v) => { const l = v.l || 7, h = v.h || 6, p = v.p || 7; return { id: v.id, modele: v.modele || (v.id === 'odette' ? 'odette' : null), x: v.cote > 0 ? b.x1 + v.d + l / 2 : b.x0 - v.d - l / 2, z: 0, l, h, p, fragile: v.fragile == null ? .6 : v.fragile, d: v.d, cote: v.cote, nom: v.nom, chose: v.chose }; });
};
J.decor = (m, S) => ({ decor: m.decor || 'ville', voisins: J.voisins(m, S).filter((v) => v.modele).map((v) => ({ id: v.id, modele: v.modele, x: v.x, z: 0 })) });
/* le même décor ne se rebâtit pas deux fois */
J.decorNeuf = (s, m, S) => { const d = J.decor(m, S), k = JSON.stringify([d, S.boite]); if (s.ville && s._cleDecor === k) return undefined; s._cleDecor = k; return d; };
J.zone = (m, S) => m.zone ? { x0: S.boite.x0 + m.zone[0] * (S.boite.x1 - S.boite.x0), x1: S.boite.x1 + m.zone[1] } : null;
/* la demande au moteur : temps en ms ; la Patronne commande tout ce qui est prévu après elle */
J.tirs = function (charges) {
  return charges.map((c) => { const q = { accroche: c.accroche, type: c.type, t: Math.round(c.t * 1000), sens: c.sens, vers: c.vers }; if (c.type === 'patronne') q.ordres = charges.map((d, k) => ({ d, k })).filter((x) => x.d.type !== 'patronne' && x.d.t >= c.t).slice(0, 8).map((x) => ({ k: x.k, dt: Math.round((x.d.t - c.t) * 1000) })); return q; });
};
/* les objets qui ne sont pas des maisons (la noix, la voie) : de petits maillages à nous */
J.accessoires = function (s, m, S) {
  if (s.gAccessoires) { s.scene3D.remove(s.gAccessoires); s.gAccessoires = null; }
  const T = g.THREE, mat = BF.encre; if (!T || !mat || !m) return; const gr = new T.Group();
  /* BF.fondre cuit la couleur dans les sommets : sans lui la pièce sort blanche */
  const cuit = (geo, coul, matiere, x, y, z, ry) => { const n = new T.Mesh(geo, mat(coul, matiere)); n.position.set(x, y, z); n.rotation.y = ry || 0; const h = new T.Group(); h.add(n); return BF.fondre(h); };
  for (const v of J.voisins(m, S)) {
    if (v.chose === 'noix') { const q = new T.Group(); q.position.set(v.x, 0, v.z); q.add(cuit(new T.BoxGeometry(3.4, .8, 3.4), '#b81f3a', 5, 0, .4, 0)); const moities = [-1, 1].map((sg) => { const n = new T.Group(); n.add(cuit(new T.SphereGeometry(1.45, 18, 14, sg < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), '#b5793c', 1, 0, 0, 0), cuit(new T.TorusGeometry(1.44, .09, 8, 30), '#8a5528', 1, 0, 0, 0, Math.PI / 2)); n.position.y = 2.15; q.add(n); return n; }); q.userData.ouvrir = (k) => moities.forEach((n, i) => { const sg = i ? 1 : -1; n.position.x = sg * k * 1.2; n.position.y = 2.15 - k * .5; n.rotation.z = -sg * k * 1.1; }); gr.add(q); }
    if (v.chose === 'voie') { for (const dx of [-.6, .6]) gr.add(cuit(new T.BoxGeometry(.16, .22, 16), '#5b6a78', 0, v.x + dx, .25, v.z)); for (let z = -7.5; z <= 7.5; z += 1.2) gr.add(cuit(new T.BoxGeometry(2, .16, .4), '#7a5232', 1, v.x, .08, v.z + z)); }
  }
  /* le trou où la bâtisse doit finir : creusé au sol, bordé de rubalise et de deux fanions */
  const z = J.zone(m, S); if (z) { const x0 = Math.max(z.x0, S.boite.x1 + .6), x1 = z.x1, l = x1 - x0, pz = Math.max(5, S.boite.z1 + 1); gr.add(cuit(new T.BoxGeometry(l, .08, pz * 2), '#6a4630', 1, x0 + l / 2, .04, 0)); for (const zz of [-pz, pz]) for (let i = 0; i < l / 1.6; i++) gr.add(cuit(new T.BoxGeometry(Math.min(1.6, l - i * 1.6), .16, .5), i % 2 ? '#2a2028' : '#f2c21c', 0, x0 + i * 1.6 + Math.min(.8, (l - i * 1.6) / 2), .1, zz)); for (const x of [x0 + .2, x1 - .2]) { gr.add(cuit(new T.BoxGeometry(.18, 3.2, .18), '#3a4450', 0, x, 1.6, pz)); gr.add(cuit(new T.BoxGeometry(1.5, .9, .08), '#e2352c', 0, x + .8, 2.7, pz)); } }
  s.gAccessoires = gr; s.scene3D.add(gr);
};

E.tir = function (racine, a, jet) {
  const m = a.mission, s = J.scene(); J.toile(true);
  const S = a.S || J.structure(m), charges = a.charges;
  const voile = el('div', 'bf-compte', null, racine), chiffre = el('b', null, '', voile), sous = el('span', null, 'Aplomb vérifie que c’est vide.', voile), oiseau = J.tete('pigeon', 'regarde', 'bf-vol', racine);
  let travail = null, film = null, pret = false, fini = false; const minut = [];
  const plus = (f, ms) => minut.push(setTimeout(() => { if (J.vivant(jet)) f(); }, ms));
  /* le spectacle commence dès que le film a de l'avance : la suite se calcule pendant qu'on regarde */
  const passer = () => { if (fini || !pret || !film || !(film.fini || (!a.souffle && a.regarder == null && film.duree >= 2.5))) return; fini = true; J.aller('spectacle', { mission: m, S, film, travail, charges, regarder: a.regarder, libre: a.libre, souffle: a.souffle }); };
  (async () => {
    await J.preparerScene(); if (!J.vivant(jet)) return;
    s.coupe(S, charges.filter((c) => c.type !== 'souffle'), null, J.decorNeuf(s, m, S)); J.accessoires(s, m, S); J.cadrer(s, S, m, { x0: 40, y0: 40, x1: innerWidth - 40, y1: innerHeight - 40 });
    travail = BF.travail({ structure: S, charges: J.tirs(charges), voisins: J.voisins(m, S).map((v) => ({ id: v.id, x: v.x, z: 0, l: v.l, h: v.h, p: v.p, fragile: v.fragile })), zone: J.zone(m, S), graine: a.graine || 3 }, {
      tranche: (f) => { if (J.vivant(jet) && pret) { film = f; passer(); } if (J.vivant(jet)) sous.textContent = f.fini ? 'C’est vide.' : 'Aplomb vérifie que c’est vide' + '.'.repeat(1 + (f.nb >> 4) % 3); }, fin: (f) => { if (J.vivant(jet)) { film = f; passer(); } }, erreur: (e) => { console.error(e); if (J.vivant(jet)) { sous.textContent = 'Le camion a calé. Reviens au bureau.'; J.bouton(voile, 'bf-jaune', 'Retour', () => J.aller('bureau')); } } });
    film = travail.film;
    const court = a.regarder != null || a.souffle, d = court ? 250 : 640; J.son('levier');
    ['3', '2', '1'].forEach((n, i) => plus(() => { chiffre.textContent = n; chiffre.classList.remove('bf-pan'); void chiffre.offsetWidth; chiffre.classList.add('bf-pan'); J.son(court ? 'tic' : 'sifflet'); }, i * d));
    plus(() => { pret = true; chiffre.textContent = a.souffle ? 'Pfff…' : 'On descend.'; chiffre.classList.add('bf-mot'); passer(); }, 3 * d + 100);
  })().catch((e) => { console.error(e); sous.textContent = 'Le camion a calé.'; J.bouton(voile, 'bf-jaune', 'Retour', () => J.aller('bureau')); });
  J.bouton(racine, 'bf-rond bf-coin-g', J.icones.retour, () => J.retourPrepa(a), 'Retour');
  return { quitter() { minut.forEach(clearTimeout); if (!fini && travail) travail.arreter(); oiseau.remove(); }, image(dt) { if (s && s.S === S && !s.leFilm) s.dessiner(dt); }, taille() { J.cadrer(s, S, m, { x0: 40, y0: 40, x1: innerWidth - 40, y1: innerHeight - 40 }); } };
};
J.retourPrepa = (a) => { if (a.regarder != null) J.aller('titre'); else if (a.souffle) J.aller('constructeur'); else J.aller('prepa', a.libre ? { libre: true } : { mission: a.mission }); };

/* cadre la vue en coupe dans le rectangle libre (px) : une caméra droite, longue focale */
J.cadrer = function (s, S, m, r) {
  if (!s) return; const L = innerWidth, H = innerHeight, b = S.boite, fov = 20, t = Math.tan(fov * Math.PI / 360);
  const rond = S.trame && S.trame.rond, x0 = b.x0 - (rond ? 9 : 2.5), x1 = b.x1 + (m && m.zone ? 14 : rond ? 9 : 2.5), y0 = -1.2, y1 = b.y1 + 1;
  const k = Math.min((r.x1 - r.x0) / (x1 - x0), (r.y1 - r.y0) / (y1 - y0)), d = H / (2 * t * k);
  const cx = (x0 + x1) / 2 - ((r.x0 + r.x1) / 2 - L / 2) / k, cy = (y0 + y1) / 2 + ((r.y0 + r.y1) / 2 - H / 2) / k;
  s.libre = { pos: [cx, cy + d * .035, b.z1 + d], but: [cx, cy, b.z1], fov }; s.plan('coupe'); s._echelle = k;
};

/* ─── le spectacle : cinq caméras, ralenti, avant et arrière au doigt ─── */
const CAMERAS = [['auto', 'Au choix du chef'], ['large', 'De loin'], ['pied', 'Au pied'], ['voisin', 'Chez la voisine'], ['ciel', 'Du ciel'], ['dedans', 'Dedans']];
E.spectacle = function (racine, a, jet) {
  const m = a.mission, s = J.scene(), S = a.S, film = a.film; J.toile(true); s.libre = null;
  if (a.souffle) { film.charges = []; film.evenements = film.evenements.filter((e) => e.type !== 'charge'); }
  let annonce = false, t = 0, joue = false, lent = false, cam = 'auto', pret = false, ie = 0, devisMontre = false, plan = '', dernierChoc = -9, grondé = false;
  const attente = J.attente('La poussière se prépare…'); racine.classList.add('bf-attend');
  const haut = el('div', 'bf-haut', null, racine);
  J.bouton(haut, 'bf-rond', J.icones.retour, () => J.retourPrepa(a), 'Retour');
  el('div', 'bf-titre-chantier', m.nom, haut);
  J.boutonSon(haut);
  const cams = el('div', 'bf-cameras', null, racine), bcam = {};
  for (const [id, nom] of CAMERAS) bcam[id] = J.bouton(cams, 'bf-rond' + (id === cam ? ' bf-actif' : ''), J.icones[id], () => { cam = id; for (const k in bcam) bcam[k].classList.toggle('bf-actif', k === id); }, nom);
  const bas = el('div', 'bf-magneto', null, racine);
  const bj = J.bouton(bas, 'bf-rond bf-jaune', J.icones.pause, () => { if (t >= s.duree - .05) { rembobiner(); joue = true; } else joue = !joue; maj(); }, 'Lecture, pause');
  J.bouton(bas, 'bf-rond', J.icones.revoir, () => { rembobiner(); joue = true; maj(); }, 'Revoir');
  const br = J.bouton(bas, 'bf-rond', J.icones.ralenti, () => { lent = !lent; br.classList.toggle('bf-actif', lent); }, 'Ralenti');
  const barre = el('div', 'bf-barre', null, bas), piste = el('div', 'bf-piste', null, barre), jauge = el('i', null, null, piste), curseur = el('em', null, null, piste);
  const bd = J.bouton(bas, 'bf-devis-btn bf-jaune', a.regarder != null ? 'Chantier suivant' : a.souffle ? 'Verdict' : 'Le devis', () => { if (a.regarder != null) J.regarder(a.regarder + 1); else montrerDevis(); });
  const maj = () => { bj.innerHTML = joue ? J.icones.pause : J.icones.jouer; };
  const rembobiner = () => { t = 0; ie = 0; grondé = false; dernierChoc = -9; racine.classList.remove('bf-au-devis'); const q = racine.querySelector('.bf-devis'); if (q) q.remove(); };
  const placer = (nt) => { const av = t; t = borne(nt, 0, s.duree); if (t < av) { ie = 0; const ev = film.evenements; while (ie < ev.length && ev[ie].t <= t) ie++; grondé = false; dernierChoc = t - 1; } };
  /* le doigt : la barre, ou n'importe où sur le spectacle (vers la droite : on avance) */
  let prise = null;
  const surBarre = (e) => { const r = piste.getBoundingClientRect(); placer((e.clientX - r.left) / r.width * s.duree); };
  barre.addEventListener('pointerdown', (e) => { e.preventDefault(); prise = { barre: true, joue }; joue = false; barre.setPointerCapture(e.pointerId); surBarre(e); maj(); });
  barre.addEventListener('pointermove', (e) => { if (prise && prise.barre) surBarre(e); });
  barre.addEventListener('pointerup', () => { if (prise) joue = prise.joue && t < s.duree; prise = null; maj(); });
  const glisse = el('div', 'bf-glisse', null, racine); racine.insertBefore(glisse, haut);
  glisse.addEventListener('pointerdown', (e) => { prise = { x: e.clientX, t, joue, bouge: false }; glisse.setPointerCapture(e.pointerId); });
  glisse.addEventListener('pointermove', (e) => { if (!prise || prise.barre) return; const dx = e.clientX - prise.x; if (!prise.bouge && Math.abs(dx) < 14) return; prise.bouge = true; joue = false; placer(prise.t + dx / innerWidth * Math.max(6, s.duree * .9)); maj(); });
  glisse.addEventListener('pointerup', () => { if (prise && !prise.barre) { if (!prise.bouge) joue = !joue && t < s.duree; else joue = false; } prise = null; maj(); });
  const SONS = { glaciale: 'petit', timide: 'petit', grignoteuse: 'petit', diva: 'diva', costaude: 'boum', retardataire: 'boum' };
  function bruiter(de, a2) {
    const ev = film.evenements; let n = 0;
    while (ie < ev.length && ev[ie].t <= a2) { const e = ev[ie++]; if (e.t < de - .1 || n > 4) continue;
      if (e.type === 'charge') { J.son(SONS[e.charge] || 'petit', { gain: .9 }); if (e.charge === 'diva') J.son('boum'); n++; } else if (e.type === 'choc' && e.force > .25 && e.t - dernierChoc > .16) { dernierChoc = e.t; J.son('choc', { gain: borne(e.force, .25, 1), vitesse: lent ? .6 : 1 }); n++; if (e.force > .5) J.son('verre', { gain: e.force * .5 }); if (!grondé) { grondé = true; J.son('gronde', { gain: .8 }); } } else if (e.type === 'touche-voisin') { J.son('verre', { gain: .8 }); n++; } }
  }
  function director() {
    if (cam !== 'auto') return cam; const t1 = s.eclairs && s.eclairs.length ? s.eclairs[0].t : 0, tv = s.tVoisin;
    if (t < t1 + .9) return 'large'; if (t < t1 + 3.3 && S.boite.y1 > 14) return 'pied'; if (tv < 1e8 && t > tv - .6 && t < tv + 2.2 && s.ville.voisins.some((q) => q.v.x > 0)) return 'voisin'; const f = film.bilan ? film.bilan.duree : 1e9; if (t > f - 1.2 && t < f + 1.6 && f > 6) return 'ciel'; return 'large';
  }
  function montrerDevis() { if (!film.bilan) return; joue = t < s.duree; maj(); racine.classList.add('bf-au-devis'); if (!racine.querySelector('.bf-devis')) { devisMontre = true; J.devis(racine, a, () => { devisMontre = true; rembobiner(); joue = true; maj(); }); } }
  (async () => {
    await J.preparerScene(); if (!J.vivant(jet)) return;
    film.structure = S; s.film(film, J.decorNeuf(s, m, S)); J.accessoires(s, m, S);
    while (s.avancer(14) < 1 && s.disponible < 3) { await new Promise((r) => requestAnimationFrame(r)); if (!J.vivant(jet)) return; }
    await s.imagesPretes(); await s.preparer(); if (!J.vivant(jet)) return;
    attente.fin(); racine.classList.remove('bf-attend'); s.plan('large'); pret = true; joue = true; maj();
  })().catch((e) => { console.error(e); attente.texte('Le projecteur a calé.'); });
  J._lecture = () => ({ t, duree: s.duree, pret, joue, voir(x) { joue = false; placer(x); maj(); }, camera(c) { cam = c; }, devis: montrerDevis });
  return {
    quitter() { J._lecture = null; if (!film.fini && a.travail) a.travail.arreter(); },
    image(dt) {
      if (!pret) return; const av = t, complet = s.avancer(6) >= 1 && film.fini !== false, limite = complet ? s.duree : Math.max(0, Math.min(s.duree, s.disponible - .05));
      if (joue) { t = Math.max(t, Math.min(limite, t + dt * (lent ? .25 : 1))); bruiter(av, t); if (t >= s.duree) { joue = false; maj(); }
        /* le devis arrive quand tout est tombé ; la poussière retombe derrière */
        const fin = film.bilan ? Math.min(s.duree, film.bilan.duree + 3) : 1e9; if (t >= fin && !annonce) { annonce = true; if (a.regarder != null) setTimeout(() => { if (J.vivant(jet)) J.regarder(a.regarder + 1); }, 2500); else if (!devisMontre) { devisMontre = true; if (!racine.querySelector('.bf-devis')) { racine.classList.add('bf-au-devis'); J.devis(racine, a, () => { rembobiner(); joue = true; maj(); }); } } } }
      const p = director(); if (p !== plan) { plan = p; s.plan(p, false); }
      if (s.gAccessoires) for (const q of s.gAccessoires.children) if (q.userData.ouvrir) { if (q.userData.tc == null || q.userData.tc >= 1e9) { const e = film.evenements.find((e) => e.type === 'touche-voisin' && e.voisin === 'noix' && e.force > .03); q.userData.tc = e ? e.t : 1e9; } q.userData.ouvrir(borne((t - q.userData.tc) / .35, 0, 1)); }
      s.a(t); s.dessiner(dt); if (p === 'ciel') for (const q of s.ville.equipe) q.visible = false; const k = s.duree ? t / s.duree : 0; jauge.style.width = k * 100 + '%'; curseur.style.left = k * 100 + '%';
      bd.classList.toggle('bf-vu', t > Math.min(s.duree - .2, 5));
    },
    taille() {},
  };
};

/* ─── le devis : on tamponne après ─── */
const RESERVES = ['Balayage : non compris. Vraiment non compris.', 'Émotion du fils : 12 F.', 'Une vitre (la nôtre).', 'Silence : hors taxe.', 'Un volet, retrouvé à 400 m : rendu.', 'Déplacement du camion (deux pannes) : offert.'];
J.devis = function (racine, a, revoir) {
  const m = a.mission, film = a.film, b = film.bilan, v = BF.juger(m, b, a.charges);
  const voile = el('div', 'bf-devis', null, racine), f = el('div', 'bf-feuille', null, voile);
  /* un toucher à côté range le devis (le bouton le ressort) */
  voile.addEventListener('pointerdown', (e) => { if (e.target !== voile) return; voile.remove(); racine.classList.remove('bf-au-devis'); });
  el('header', null, '<b>Badaboum &amp; Fils</b><i>Tout doit descendre</i>', f);
  if (a.souffle) {
    el('p', 'bf-client', m.nom, f);
    const tient = b.demolie < .05; el('div', 'bf-tampon bf-seul ' + (tient ? 'bf-ok' : 'bf-ko'), tient ? 'Tient<small>pour l’instant</small>' : 'Ne tient pas', f);
    el('p', 'bf-blague', tient ? '« On peut poser les charges. » Aplomb tamponne.' : '« C’était gratuit. » Aplomb note que le vent suffit.', f);
    const bs = el('div', 'bf-boutons', null, f); if (tient) J.bouton(bs, 'bf-jaune', 'Poser les charges', () => J.aller('prepa', { libre: true })); J.bouton(bs, 'bf-turquoise', 'Rebâtir', () => J.aller('constructeur')); J.bouton(bs, 'bf-creme', 'Revoir', () => { voile.remove(); revoir(); });
    J.son('tampon'); return;
  }
  el('p', 'bf-client', (m.client || 'Client : toi') + ' · ' + m.nom, f);
  const t = el('table', null, null, f), compte = new Map(); for (const c of a.charges) compte.set(c.type, (compte.get(c.type) || 0) + 1);
  for (const [type, n] of compte) el('tr', null, `<td>${n} × ${BF.charges[type].nom}</td><td>${n * BF.charges[type].prix} F</td>`, t);
  for (const q of J.voisins(m, a.S).filter((q) => q.modele === 'odette')) { const et = (b.voisins.find((x) => x.id === q.id) || {}).coup || 0; el('tr', null, `<td>Voisine, ${q.d} m</td><td>${et <= 0 ? 'pas une miette' : et < BF.SEUIL_VOISIN ? 'poudrée' : 'à rembourser'}</td>`, t); }
  if (m.bruitMax != null) el('tr', null, `<td>Bruit (${m.bruitMax} au plus)</td><td>${b.bruit.toFixed(1)}</td>`, t);
  if (m.zone) el('tr', null, `<td>Arrivé dans le trou</td><td>${Math.round((b.dansZone || 0) * 100)} %</td>`, t);
  el('tr', 'bf-petit', `<td>${RESERVES[(a.charges.length + Math.round(b.duree)) % RESERVES.length]}</td><td></td>`, t);
  el('tr', 'bf-total', `<td>Total</td><td>${v.prix} F</td>`, t);
  if (!a.libre) {
    const prog = J.lire('etoiles', {}); const avant = prog[m.id] || [false, false, false];
    if (v.reussi) { prog[m.id] = avant.map((x, i) => x || v.etoiles[i]); J.garder('etoiles', prog); J.garder('echecs:' + m.id, 0); } else J.garder('echecs:' + m.id, J.lire('echecs:' + m.id, 0) + 1);
    const e = el('ul', 'bf-etoiles', null, f); m.etoiles.forEach((q, i) => el('li', v.etoiles[i] ? 'bf-oui' : (prog[m.id] || avant)[i] ? 'bf-deja' : '', `<b>★</b><span>${q.t}</span>`, e));
  }
  el('div', 'bf-tampon ' + (v.reussi ? 'bf-ok' : 'bf-ko'), a.libre ? (b.demolie > .5 ? 'Descendu' : 'Debout') : v.reussi ? 'Réussi' : v.honte ? 'La honte' : 'Raté', f);
  el('p', 'bf-blague', v.blague, f);
  const bs = el('div', 'bf-boutons', null, voile);
  J.bouton(bs, 'bf-jaune bf-encore', 'Encore, en changeant un détail', () => J.retourPrepa(a));
  J.bouton(bs, 'bf-creme', 'Revoir', () => { voile.remove(); revoir(); });
  if (a.libre) J.bouton(bs, 'bf-turquoise', 'Rebâtir', () => J.aller('constructeur'));
  else { const l = BF.missions.filter((q) => !q.bientot), i = l.indexOf(m), suiv = l[i + 1]; if (v.reussi && suiv) J.bouton(bs, 'bf-turquoise', 'Chantier suivant', () => J.aller('prepa', { mission: suiv })); else J.bouton(bs, 'bf-turquoise', 'Le bureau', () => J.aller('bureau', m.chapitre)); }
  const qui = el('div', 'bf-temoins', null, voile); J.tete('solange', v.reussi ? 'joie' : v.honte ? 'regarde' : b.poussiere > 7 ? 'poussiere' : 'panique', null, qui); J.tete('placide', v.reussi ? 'joie' : 'panique', null, qui); J.tete('pigeon', v.reussi ? 'fiere' : 'regarde', v.honte ? 'bf-penche' : '', qui);
  J.son('tampon'); setTimeout(() => J.son(v.reussi ? 'bravo' : 'rate'), 350);
};

/* ─── démarrage et boucle ─── */
J.demarrer = function () {
  let av = performance.now();
  const tour = (n) => { const dt = Math.min(.1, Math.max(0, (n - av) / 1000)); av = n; try { if (courant && courant.ecran.image) courant.ecran.image(dt); } catch (e) { console.error(e); g.erreurBF = e.stack || String(e); } requestAnimationFrame(tour); };
  addEventListener('resize', () => { if (scene) scene.taille(innerWidth, innerHeight); if (courant && courant.ecran.taille) courant.ecran.taille(); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  g.VOYAGES_PREPARE = null;
  const h = location.hash.slice(1); J.aller(h && E[h] && h !== 'tir' && h !== 'spectacle' ? h : 'titre'); requestAnimationFrame(tour);
};
})(typeof window !== 'undefined' ? window : globalThis);
