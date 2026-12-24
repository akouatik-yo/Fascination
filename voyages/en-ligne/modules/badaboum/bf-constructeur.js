/* Badaboum & Fils · chantier libre et constructeur : « On bâtit, puis on regrette ».
   On empile, on élargit, on enlève un poteau ; les couleurs disent qui porte ; « Souffle dessus », puis les charges. */

/* la bourrasque : une charge sans visage, connue aussi du travailleur */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {};
const C = BF.charges = BF.charges || {};
C.souffle = { nom: 'La bourrasque', classe: null, bruit: 0, poussiere: 0, prix: 0, duree: 3, couleur: '#9fd0e8', pose: '', part: '',
  agir(c) { const a = 1.1 * Math.sin(Math.PI * c.u) * c.dt; for (let i = c.w.k0 || 1; i < c.w.n; i++) if (c.w.viv[i]) c.w.pousser(i, a, 0, 0); } };
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (g) {
'use strict';
const BF = g.BF = g.BF || {};
const K = BF.constructeur = {}, borne = (x, a, b) => x < a ? a : x > b ? b : x;
const DEFAUT = { genre: 'immeuble', nom: 'La Raisonnable', etages: 6, tx: 3, tz: 2, noyau: 1, style: 'logements', enseigne: true, hauteur: 30, odette: 8, boulangerie: 0, trous: [] };
const EXEMPLES = [
  ['La Raisonnable', {}],
  ['La Grande Perche', { etages: 12, tx: 2, noyau: null, style: 'bureaux', enseigne: false, odette: 14 }],
  ['La Galette', { etages: 3, tx: 9, tz: 1, noyau: null, style: 'hotel', enseigne: false, boulangerie: 6 }],
  ['La Cheminée', { genre: 'cheminee', hauteur: 35, style: 'bureaux', odette: 30 }],
];
const noyau = (e) => e.noyau == null ? null : borne(e.noyau, 0, e.tx - 1);
K.etat = () => Object.assign({}, DEFAUT, J.lire('batiment', {}));
K.mission = function (e) {
  e = e || K.etat(); const rond = e.genre === 'cheminee';
  const voisins = []; if (e.odette) voisins.push({ id: 'odette', cote: 1, d: e.odette, nom: 'Odette' }); if (e.boulangerie) voisins.push({ id: 'mie', modele: 'boulangerie', cote: -1, d: e.boulangerie, nom: 'La boulangerie' });
  const stock = {}; for (const k of BF.atlasCharges || Object.keys(BF.charges)) stock[k] = 99;
  return { id: 'libre', nom: e.nom || 'Chantier libre', client: 'Client : toi', phrase: '', structure: rond ? 'cheminee' : 'immeuble', params: rond ? { hauteur: e.hauteur } : { nom: e.nom, etages: e.etages, tx: e.tx, tz: e.tz, noyau: noyau(e), enseigne: e.enseigne }, trous: rond ? [] : e.trous, style: e.style, decor: rond ? 'usine' : e.style === 'logements' ? 'banlieue' : 'ville', voisins, stock, prix: 1500, etoiles: [] };
};

if (typeof document === 'undefined') return;
const J = BF.jeu, { el } = J;
BF.ecrans.constructeur = function (racine, a, jet) {
  let e = K.etat(), s = null;
  let S = null, S0 = null, pret = false, retard = 0;
  const hist = [JSON.stringify(e)]; let ih = 0;
  const attente = J.attente('Le camion démarre…');
  const zone = el('div', 'bf-zone', null, racine), calque = el('div', 'bf-calque', null, racine);
  const haut = el('div', 'bf-haut', null, racine);
  J.bouton(haut, 'bf-rond', J.icones.retour, () => J.aller('bureau'), 'Retour');
  const fiche = el('div', 'bf-contrat', '', haut);
  const outils = el('div', 'bf-outils', null, haut);
  const bd = J.bouton(outils, 'bf-rond', J.icones.defaire, () => remonter(-1), 'Annuler'), br = J.bouton(outils, 'bf-rond', J.icones.refaire, () => remonter(1), 'Refaire');
  J.boutonSon(outils);
  const panneau = el('div', 'bf-panneau', null, racine);
  const exemples = el('div', 'bf-exemples', null, racine);
  const actions = el('div', 'bf-actions', null, racine);
  J.bouton(actions, 'bf-gros bf-turquoise', 'Souffle dessus', () => J.aller('tir', { mission: K.mission(e), charges: [{ accroche: 'sol-40', type: 'souffle', t: 0 }], souffle: true, libre: true }));
  J.bouton(actions, 'bf-gros bf-jaune', 'Poser les charges', () => J.aller('prepa', { libre: true }));
  /* les + et les − collés à la bâtisse */
  const plusH = el('div', 'bf-pm bf-pm-h', null, racine), plusL = el('div', 'bf-pm bf-pm-l', null, racine);
  const changer = (q) => { const n = Object.assign({}, e, q); if (n.genre !== 'cheminee' && n.etages * n.tx * n.tz > 96) { J.bulle('« Il n’y a plus de ciment. »', { qui: 'placide', pose: 'regarde' }); return; } e = n; hist.length = ih + 1; hist.push(JSON.stringify(e)); ih++; noter(); };
  const noter = () => { J.garder('batiment', e); J.garder('prep:libre', J.lire('prep:libre', [])); batir(); };
  const remonter = (d) => { const n = ih + d; if (n < 0 || n >= hist.length) return; ih = n; e = JSON.parse(hist[n]); noter(); };
  const haut1 = () => e.genre === 'cheminee' ? changer({ hauteur: borne(e.hauteur + 5, 15, 45) }) : changer({ etages: borne(e.etages + 1, 1, 14), trous: e.trous });
  const bas1 = () => e.genre === 'cheminee' ? changer({ hauteur: borne(e.hauteur - 5, 15, 45) }) : changer({ etages: borne(e.etages - 1, 1, 14), trous: e.trous });
  const large = (d) => changer({ tx: borne(e.tx + d, 1, e.tz > 1 ? 7 : 12), trous: [] });
  J.bouton(plusH, 'bf-rond bf-jaune', '+', haut1, 'Un étage de plus'); J.bouton(plusH, 'bf-rond bf-creme', '−', bas1, 'Un étage de moins');
  J.bouton(plusL, 'bf-rond bf-jaune', '+', () => large(1), 'Une travée de plus'); J.bouton(plusL, 'bf-rond bf-creme', '−', () => large(-1), 'Une travée de moins');

  function dessinerPanneau() {
    panneau.textContent = ''; const rond = e.genre === 'cheminee';
    const b = (texte, actif, f, cls) => J.bouton(panneau, 'bf-choix' + (actif ? ' bf-actif' : '') + (cls ? ' ' + cls : ''), texte, f);
    if (!rond) {
      b(e.tz > 1 ? 'Épais' : 'Mince', false, () => changer({ tz: e.tz > 1 ? 1 : 2, tx: Math.min(e.tx, e.tz > 1 ? 12 : 7), trous: [] }));
      const n = noyau(e); b(n == null ? 'Sans noyau' : 'Noyau ' + String.fromCharCode(65 + n) + String.fromCharCode(66 + n), n != null, () => changer({ noyau: n == null ? 0 : n + 1 >= e.tx ? null : n + 1, trous: [] }));
      b('Enseigne', e.enseigne, () => changer({ enseigne: !e.enseigne }));
      const f = el('div', 'bf-peintures', null, panneau); for (const [st, c] of [['logements', '#f2c879'], ['bureaux', '#dfd6c4'], ['hotel', '#e9a56a']]) { const q = J.bouton(f, 'bf-rond' + (e.style === st ? ' bf-actif' : ''), '', () => changer({ style: st }), 'Façade ' + st); q.style.background = c; }
    }
    const pas = [0, 4, 8, 14, 30];
    b(e.odette ? 'Odette à ' + e.odette + ' m' : 'Sans Odette', !!e.odette, () => { changer({ odette: pas[(pas.indexOf(e.odette) + 1) % pas.length] }); if (!e.odette) J.bulle('Elle viendra quand même.'); });
    b(e.boulangerie ? 'Boulangerie à ' + e.boulangerie + ' m' : 'Sans boulangerie', !!e.boulangerie, () => changer({ boulangerie: [0, 4, 6, 12][([0, 4, 6, 12].indexOf(e.boulangerie) + 1) % 4] }));
    exemples.textContent = ''; for (const [nom, q] of EXEMPLES) J.bouton(exemples, 'bf-exemple' + (e.nom === nom ? ' bf-actif' : ''), nom, () => changer(Object.assign({}, DEFAUT, q, { nom })));
  }
  /* les poteaux qu'on peut enlever (ou remettre) */
  let croix = [];
  function dessinerCalque() {
    for (const c of croix) c.n.remove(); croix = []; if (e.genre === 'cheminee') return;
    const trous = new Set(e.trous);
    for (const acc of S0.accroches) if (acc.genre === 'poteau' || acc.genre === 'noyau') { if (acc.genre === 'noyau') continue; const vide = trous.has(acc.id); const n = el('button', 'bf-poteau' + (vide ? ' bf-vide' : ''), vide ? '+' : '', calque); n.type = 'button'; n.setAttribute('aria-label', (vide ? 'Remettre ' : 'Enlever ') + acc.id); n.addEventListener('click', () => { J.son(vide ? 'pose' : 'petit'); changer({ trous: vide ? e.trous.filter((x) => x !== acc.id) : [...e.trous, acc.id] }); if (!J.lire('dit:poteau', false)) { J.garder('dit:poteau', true); J.bulle('« Maman. Il portait quelque chose. »', { qui: 'placide', pose: 'panique' }); } }); croix.push({ n, acc }); }
  }
  /* les points sont trop serrés pour le doigt : on vise le plus proche (44 × 44), on glisse au besoin, on lâche */
  const visee = el('div', 'bf-visee', null, calque), viseur = el('div', 'bf-viseur', '<span></span>', calque); let vise = null;
  const chercher = (ev) => { const z = S.boite.z1 + .5; let q = null, d = 44; for (const c of croix) { const p = s.ecran(c.acc.x, c.acc.y, z), k = Math.hypot(p.x - ev.clientX, p.y - ev.clientY); if (k < d) { d = k; q = { c, p }; } } vise = q && q.c; viseur.style.display = q ? 'flex' : 'none'; if (q) { viseur.style.transform = `translate(${q.p.x}px, ${q.p.y}px)`; const vide = e.trous.includes(q.c.acc.id); viseur.classList.toggle('bf-vide', vide); viseur.firstChild.textContent = vide ? 'Remettre' : 'Enlever'; } };
  visee.addEventListener('pointerdown', (ev) => { if (!pret) return; visee.setPointerCapture(ev.pointerId); chercher(ev); });
  visee.addEventListener('pointermove', (ev) => { if (visee.hasPointerCapture(ev.pointerId)) chercher(ev); });
  const lacher = (ev) => { const c = vise; vise = null; viseur.style.display = 'none'; if (c && ev.type === 'pointerup') c.n.click(); };
  visee.addEventListener('pointerup', lacher); visee.addEventListener('pointercancel', lacher);
  function suivre() {
    { const z0 = S0.boite.z1 + .5, p = s.ecran(S0.boite.x0, S0.boite.y1, z0), q = s.ecran(S0.boite.x1, 0, z0); Object.assign(visee.style, { display: e.genre === 'cheminee' ? 'none' : 'block', left: p.x - 24 + 'px', top: p.y - 14 + 'px', width: q.x - p.x + 48 + 'px', height: q.y - p.y + 36 + 'px' }); }
    const z = S.boite.z1 + .5; for (const c of croix) { const p = s.ecran(c.acc.x, c.acc.y, z); c.n.style.transform = `translate(${p.x}px, ${p.y}px)`; }
    const toit = s.ecran((S0.boite.x0 + S0.boite.x1) / 2, S0.boite.y1, z), cote = s.ecran(S0.boite.x1, S0.boite.y1 * .45, z);
    plusH.style.left = borne(toit.x, 80, innerWidth - 80) + 'px'; plusH.style.top = borne(toit.y - (J.petit() ? 50 : 62), J.petit() ? 72 : 90, innerHeight - 120) + 'px';
    plusL.style.left = borne(cote.x + 14, 8, panneau.getBoundingClientRect().left - 60) + 'px'; plusL.style.top = cote.y + 'px'; plusL.style.display = e.genre === 'cheminee' ? 'none' : '';
  }
  function cadre() {
    const p = J.petit(), rp = panneau.getBoundingClientRect(), ra = actions.getBoundingClientRect();
    s.libre = null; s.marge({ gauche: p ? 30 : 60, haut: p ? 112 : 160, droite: innerWidth - rp.left + (p ? 58 : 74), bas: innerHeight - ra.top + (p ? 2 : 10) }); s.plan('coupe');
  }
  function batir() {
    const m = K.mission(e); S = J.structure(m); S0 = J.structure(Object.assign({}, m, { trous: [] }));
    if (!S.elements.some((x) => x.genre === 'poteau' || x.genre === 'brique')) { S = S0; e.trous = []; }
    s.coupe(S, [], null, J.decorNeuf(s, m, S0)); J.accessoires(s, m, S0);
    const titre = `<b>${e.nom || 'Chantier libre'}</b><span>${e.genre === 'cheminee' ? e.hauteur + ' m de brique' : e.etages + (e.etages > 1 ? ' étages' : ' étage') + ' · ' + e.tx + (e.tx > 1 ? ' travées' : ' travée')}</span>`, ici = S;
    fiche.innerHTML = titre + '<i>Aplomb regarde…</i>';
    J.analyser('libre:' + JSON.stringify([m.structure, m.params, m.trous]), S).then((an) => { if (!J.vivant(jet) || ici !== S) return; s.analyse(an); const max = an.max; fiche.innerHTML = titre + `<i class="${max > .95 ? 'bf-alerte' : ''}">${max > .95 ? 'Ça craque déjà.' : max > .72 ? 'Ça porte beaucoup.' : 'Ça tient.'}</i>`; });
    dessinerPanneau(); dessinerCalque(); cadre(); s.dessiner(0); suivre(); bd.disabled = ih <= 0; br.disabled = ih >= hist.length - 1;
    /* les charges posées sur une bâtisse qui a changé : on garde celles qui ont encore leur pièce */
    J.garder('prep:libre', J.lire('prep:libre', []).filter((c) => BF.accroche(S, c.accroche)));
  }
  (async () => { await J.peint(); if (!J.vivant(jet)) return; s = J.scene(); J.toile(true); s.libre = null; s.avantRendu = () => { for (const q of s.ville ? s.ville.equipe : []) q.visible = false; }; await J.preparerScene(); if (!J.vivant(jet)) return; dessinerPanneau(); pret = true; batir(); attente.fin(); })().catch((err) => { console.error(err); g.erreurBF = err.stack || String(err); attente.texte('Le camion a calé.'); });
  return { image(dt) { if (!pret) return; retard += dt; if (retard < .031) return; s.dessiner(retard); retard = 0; suivre(); }, taille() { if (pret) { cadre(); s.dessiner(0); } } };
};
})(typeof window !== 'undefined' ? window : globalThis);
