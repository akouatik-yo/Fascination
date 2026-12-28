/* La Maison Patatras · le jeu : écrans, sauvegarde, son, la toile 3D, et le spectacle (Regarder : un geste, pause, ralenti, vue libre, panne, pichenette).
   MP.ui (outils d'écran), MP.jeu.{ demarrer(), aller(ecran, arg), ecrans, scene(), charger3D(def, m) }. Script classique ; la maison (mp-maison.js) et l'atelier (mp-atelier.js) s'inscrivent dans MP.jeu.ecrans. */
(function (R) {
'use strict';
const FC = R.FC, MP = R.MP, H = 1 / 60, CLE = 'voyages.patatras.';
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

/* ═══ outils d'écran ═══ */
const el = (balise, classe, parent, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
const P = 'fill="none" stroke="#2a1a14" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"';
const R_ = 'stroke="#2a1a14" stroke-width="2.6" stroke-linejoin="round"';
const ICONES = {
  maison: `<path d="M5 15 16 5l11 10v12H5z" fill="#fff0c8" ${R_}/><path d="M13 27v-8h6v8" fill="#b8562f" ${R_}/><path d="M3 16 16 4l13 12" ${P}/>`,
  pause: `<rect x="7" y="6" width="6.5" height="20" rx="2" fill="#2a1a14"/><rect x="18.5" y="6" width="6.5" height="20" rx="2" fill="#2a1a14"/>`,
  lecture: `<path d="M9 5.5 27 16 9 26.5z" fill="#fff0c8" ${R_}/>`,
  tortue: `<path d="M6 21c0-8 4-12 9-12s9 4 9 12z" fill="#7fae5a" ${R_}/><path d="M24 17c3-3 6-2 6 1s-3 4-6 3M8 21v5M21 21v5M6 19l-4 2" ${P}/><path d="M11 13l8 6M19 13l-8 6" ${P} stroke-width="2"/>`,
  encore: `<path d="M25 12A10 10 0 1 0 26 19" ${P} stroke-width="4"/><path d="M27 4v10h-10z" fill="#2a1a14"/>`,
  oeil: `<path d="M3 16c4-6 8-9 13-9s9 3 13 9c-4 6-8 9-13 9S7 22 3 16z" fill="#fff0c8" ${R_}/><circle cx="16" cy="16" r="5" fill="#2a1a14"/><circle cx="18" cy="14" r="1.6" fill="#fff"/>`,
  son: `<path d="M5 12h5l7-6v20l-7-6H5z" fill="#fff0c8" ${R_}/><path d="M21 11c2.5 3 2.5 7 0 10M25 7c5 5 5 13 0 18" ${P}/>`,
  muet: `<path d="M5 12h5l7-6v20l-7-6H5z" fill="#fff0c8" ${R_}/><path d="M21 12l8 8M29 12l-8 8" ${P}/>`,
  annuler: `<path d="M9 12h11c5 0 7 4 7 7s-3 7-8 7h-5" ${P} stroke-width="4"/><path d="M13 4 3 12l10 8z" fill="#2a1a14"/>`,
  refaire: `<path d="M23 12H12c-5 0-7 4-7 7s3 7 8 7h5" ${P} stroke-width="4"/><path d="M19 4l10 8-10 8z" fill="#2a1a14"/>`,
  poubelle: `<path d="M8 10h16l-2 18H10z" fill="#c4553d" ${R_}/><path d="M5 9h22M12 9V5h8v4" ${P}/><path d="M13 15v8M19 15v8" ${P} stroke-width="2.4"/>`,
  doubler: `<rect x="5" y="5" width="16" height="16" rx="3" fill="#e9c46a" ${R_}/><rect x="11" y="11" width="16" height="16" rx="3" fill="#fff0c8" ${R_}/><path d="M19 15v8M15 19h8" ${P}/>`,
  tourner: `<path d="M16 4v24" ${P} stroke-dasharray="4 4"/><path d="M12 8 3 24h9z" fill="#e9c46a" ${R_}/><path d="M20 8l9 16h-9z" fill="#fff0c8" ${R_}/>`,
  ficelle: `<circle cx="16" cy="10" r="6" fill="#c9963f" ${R_}/><circle cx="16" cy="10" r="1.8" fill="#2a1a14"/><path d="M10 10v17M22 10v10" ${P}/><rect x="18" y="20" width="8" height="8" rx="1" fill="#9a5b35" ${R_}/>`,
  drapeau: `<path d="M7 29V4" ${P}/><path d="M7 5c6-3 10 4 19 1v12c-9 3-13-4-19-1z" fill="#d8412f" ${R_}/>`,
  cible: `<circle cx="16" cy="16" r="12" fill="#fff0c8" ${R_}/><circle cx="16" cy="16" r="7" fill="#d8412f" ${R_}/><circle cx="16" cy="16" r="2.4" fill="#fff0c8"/>`,
  carnet: `<path d="M7 4h19v24H7z" fill="#3f7a5c" ${R_}/><path d="M12 4v24" ${P}/><path d="M16 11h6M16 16h6" stroke="#fff0c8" stroke-width="2.6" stroke-linecap="round"/><path d="M4 9h5M4 16h5M4 23h5" ${P} stroke-width="2.4"/>`,
  partager: `<path d="M6 17v10h20V17" ${P}/><path d="M16 21V6M10 11l6-7 6 7" ${P} stroke-width="3.6"/>`,
  ouvrir: `<path d="M3 27V7h9l3 4h14v16z" fill="#c9963f" ${R_}/><path d="M16 15v8M12 19h8" ${P}/>`,
  croix: `<path d="M8 8l16 16M24 8 8 24" ${P} stroke-width="5"/>`,
  plus: `<path d="M16 6v20M6 16h20" ${P} stroke-width="5"/>`, moins: `<path d="M6 16h20" ${P} stroke-width="5"/>`,
  main: `<path d="M12 29c-3-4-7-8-6-10s3-1 5 1V7c0-3 4-3 4 0v8c1-2 4-2 4 0 1-2 4-1 4 1 1-1.5 4-1 4 1v5c0 4-2 5-2 7z" fill="#ffd9ad" ${R_}/>`,
  marteau: `<path d="M13 14 4 27l4 3 9-13z" fill="#b8793f" ${R_}/><path d="M9 7l8-4 12 10-4 5-5-3-3 3-7-6z" fill="#9aa3ab" ${R_}/>`,
  devant: `<path d="M16 4 28 11 16 18 4 11z" fill="#e9c46a" ${R_}/><path d="M16 20v9M11 25l5 5 5-5" ${P}/>`,
  derriere: `<path d="M16 14 28 21 16 28 4 21z" fill="#e9c46a" ${R_}/><path d="M16 12V3M11 7l5-5 5 5" ${P}/>`,
  outils: `<circle cx="8" cy="16" r="3" fill="#2a1a14"/><circle cx="16" cy="16" r="3" fill="#2a1a14"/><circle cx="24" cy="16" r="3" fill="#2a1a14"/>`
};
const icone = (n) => '<svg viewBox="0 0 32 32" aria-hidden="true">' + (ICONES[n] || '') + '</svg>';
function bouton(parent, o) { const b = el('button', 'mp-b ' + (o.classe || ''), parent); b.type = 'button'; if (o.icone) b.innerHTML = icone(o.icone); if (o.texte) el('span', null, b, o.texte); b.setAttribute('aria-label', o.nom || o.texte || o.icone); if (o.nom) b.title = o.nom; if (o.clic) b.addEventListener('click', (ev) => { ev.stopPropagation(); son('clac'); o.clic(ev, b); }); return b; }

/* ═══ sauvegarde ═══ */
const lire = (k, d) => { try { const v = localStorage.getItem(CLE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const garder = (k, v) => { try { localStorage.setItem(CLE + k, JSON.stringify(v)); return true; } catch (e) { return false; } };

/* ═══ son : muet tant que rien n'est touché ═══ */
let sonVoulu = lire('son', true), touche = false;
/* mp-son.js s'il est là, sinon les bruits de Fracas */
const boite = () => MP.son || (FC && FC.son);
function son(nom, p) { if (touche && boite()) try { boite().commande(nom, p); } catch (e) { /* sans son */ } }
function sonEvenement(e, m) { if (touche && boite()) try { boite().evenement(e, m); } catch (e2) { /* sans son */ } }
function sonMachine(quoi, a, b, c) { const S = boite(); if (touche && S && S[quoi]) try { S[quoi](a, b, c); } catch (e) { /* sans son */ } }
function allumerSon() { if (boite()) try { boite().allumer(sonVoulu); } catch (e) { /* sans son */ } }
function premierToucher() { if (touche) return; touche = true; allumerSon(); }
function boutonSon(parent) { return bouton(parent, { icone: sonVoulu ? 'son' : 'muet', nom: 'Son', classe: 'mp-rond', clic: (e, b) => { sonVoulu = !sonVoulu; garder('son', sonVoulu); premierToucher(); allumerSon(); b.innerHTML = icone(sonVoulu ? 'son' : 'muet'); } }); }

/* ═══ écrans ═══ */
const J = MP.jeu = { ecrans: {}, ecran: null, nom: '', s: null, accel: 1 /* pour les essais : le temps de la machine plus vite */ };
/* ce qu'on affiche d'une machine (on ne dit pas « placard » : on dit « Derrière la porte ») */
const TITRES = { placard: ['Derrière la porte', 'Refermer la porte.'] };
J.nomDe = (d) => (TITRES[d.id] || [])[0] || d.nom; J.tacheDe = (d) => (TITRES[d.id] || [])[1] || d.tache;
let racine = null, toile = null;
J.aller = function (nom, arg) {
  if (J.ecran && J.ecran.quitter) J.ecran.quitter();
  racine.innerHTML = ''; racine.className = 'mp-' + nom; J.nom = nom; toile.style.visibility = 'hidden';
  J.ecran = J.ecrans[nom](racine, arg) || {};
};
J.toile = () => toile;
J.racine = () => racine;

/* la scène 3D n'est créée qu'à la première machine */
J.scene = function () {
  if (J.s) return J.s; J.s = MP.scene(toile, {}); J.s.taille(innerWidth, innerHeight);
  /* écran éteint, application en arrière-plan : la carte peut tout reprendre. Three recharge ses ressources ; l'ombre gardée et les cibles sont à refaire. */
  if (R.SOCLE) R.SOCLE.gardeGL(toile, { restaure: () => { J.s.ombreSale = true; J.s.taille(innerWidth, innerHeight); } });
  return J.s;
};

let voileAttente = null;
function attente(on, texte, part) {
  if (!on) { if (voileAttente) voileAttente.remove(); voileAttente = null; R.VOYAGES_PREPARE = null; return; }
  if (!voileAttente) { voileAttente = el('div', 'mp-attente', document.body); const c = el('div', 'mp-attente-carte', voileAttente); const i = el('img', null, c); i.src = MP.imagesJeu['oie-the']; i.alt = ''; el('b', null, c); const b = el('div', 'mp-jauge', c); el('i', null, b); }
  if (texte) voileAttente.querySelector('b').textContent = texte; if (part != null) { voileAttente.querySelector('i').style.width = Math.round(borne(part, 0, 1) * 100) + '%'; R.VOYAGES_PREPARE = { scene: 'patatras', fait: Math.round(part * 100), total: 100 }; }
}
J.attente = attente;

/* refaire une scène sans garder l'ancienne sur la carte : ce qui était dans la scène avant et n'y est plus après (supports, poulies, décor, bêtes) rend sa mémoire.
   Les images des écrans de rendu restent ; une géométrie encore en réserve se renverra d'elle-même à la prochaine apparition. */
function inventaire(s) {
  const G = new Set(), X = new Set(), tex = (v) => { if (v && v.isTexture && !v.isRenderTargetTexture && !v.isDepthTexture) X.add(v); };
  const voir = (x) => { if (x.geometry) G.add(x.geometry); for (const m of [].concat(x.material || [])) { tex(m.map); for (const k in m.uniforms || {}) tex(m.uniforms[k] && m.uniforms[k].value); } };
  s.scene3D.traverse(voir); if (s.voiles) s.voiles.traverse(voir); return { G, X };
}
function refaireScene(s, faire) { const a = inventaire(s); faire(); const b = inventaire(s); for (const g of a.G) if (!b.G.has(g)) g.dispose(); for (const t of a.X) if (!b.X.has(t)) t.dispose(); }
/* prépare l'image d'un monde : modèles un par un, décor, nuanceurs */
J.charger3D = async function (def, m, neuf) {
  const s = J.scene(), lent = !J.pret3D || neuf;
  if (lent) { attente(true, 'L’oie cherche ses lunettes…', 0.05); await new Promise((r) => setTimeout(r, 30)); }
  await s.chauffer(m, (f, t) => { if (lent) attente(true, null, 0.05 + 0.6 * f / t); });
  s.taille(innerWidth, innerHeight); refaireScene(s, () => s.monde(m, def)); if (s.fondDecor && s.fondDecor.pret) await s.fondDecor.pret;
  await s.preparer((f, t) => { if (lent) attente(true, null, 0.7 + 0.3 * f / t); }); J.pret3D = true; attente(false); return s;
};

/* ═══ la machine 13 à réparer : les salles trouées, plus ce qu'on a déjà remis (l'atelier le garde sous « reparer-<salle> ») ═══ */
J.grandeReparation = function () {
  const G = MP.grandes[0], H = MP.grandeAReparer(G);
  H.salles = H.salles.map((q) => { const f = lire('reparer-' + q.machine.id, null); if (!f || !f.pieces) return q; const mm = MP.copie(q.machine); mm.pieces = mm.pieces.concat(f.pieces.filter((p) => MP.pieces[p.piece])); mm.ficelles = mm.ficelles.concat(f.ficelles || []); return Object.assign({}, q, { machine: mm }); });
  return H;
};
/* la salle k, telle que l'atelier la répare : la réserve est commune aux onze salles */
J.salleAReparer = function (k) {
  const G = MP.grandes[0], q = G.salles[k], reste = Object.assign({}, G.reparer.reserve);
  G.salles.forEach((a, i) => { if (i === k) return; const f = lire('reparer-' + a.machine.id, null); for (const p of (f && f.pieces) || []) if (reste[p.piece]) reste[p.piece]--; });
  return Object.assign({}, q.machine, { nom: q.nom, reparer: { manquent: G.reparer.manquent[q.id] || [], reserve: reste, solutions: [] } });
};

/* ═══ le spectacle : une machine qui marche, et ce qu'on en fait ═══ */
J.ecrans.spectacle = function (racine, arg) {
  const grande = arg.grande || null, def = arg.def, retour = arg.retour || (() => J.aller('maison', { piece: def.piece }));
  let margeH = 0, margeB = 0, m = null, s = null, pret = false, mort = false, reste = 0, pause = false, lent = false, libre = null, finT = 0, fini = false, calme = 0, panneVue = null, graine = 1, attenteDepart = 1.3, pichenettes = 0, appel = null, tAction = 0;
  const tournee = arg.tournee || null; /* « Tout regarder » : rien à toucher */
  let g = null, chauffe = null, vueSalle = null; const depuis = arg.depuis, mode13 = arg.mode13 || null; /* 'reparation' | 'sabotage' */ /* la grande chaîne : MP.enchainer conduit, `m` change de salle en salle */
  const total = () => g ? g.total || g.m.machine.etapes.length : E.length, etape = () => g ? (g.etape != null ? g.etape : g.m.etape) : m.etape;
  const E = grande ? new Array(grande.salles.reduce((n, q) => n + ((q.machine.etapes || []).length), 0)).fill(0) : def.etapes || [];
  const haut = el('div', 'mp-haut', racine), perles = el('div', 'mp-perles', haut), bas = el('div', 'mp-bas', racine), couche = el('div', 'mp-couche', racine);
  const anneau = el('div', 'mp-appel', racine), main = el('div', 'mp-main', racine); anneau.hidden = main.hidden = true; main.innerHTML = icone('main');
  E.forEach(() => el('i', null, perles)); if (!E.length || def.sansFin) perles.hidden = true; /* une boucle n'a pas de bout : pas de barre */ if (grande) perles.classList.add('mp-serrees');
  const cartel = el('div', 'mp-cartel', racine), cNom = el('b', null, cartel, J.nomDe(def) || 'Ma machine'), cTache = def.tache ? el('span', null, cartel, J.tacheDe(def)) : null;
  /* la grande chaîne : les onze salles, on reprend à celle qu'on touche */
  const salles = el('div', 'mp-salles', racine); salles.hidden = true;
  if (grande) grande.salles.forEach((q, k) => { const b = el('button', 'mp-salle', salles); b.type = 'button'; el('b', null, b, String(k + 1)); el('span', null, b, q.nom.replace(/^(Le |La |L’)/, '').replace(/^./, (c) => c.toUpperCase())); b.setAttribute('aria-label', 'Reprendre à : ' + q.nom); b.addEventListener('click', (ev) => { ev.stopPropagation(); son('clac'); allerSalle(k); }); });
  function allerSalle(k) { if (!g || !pret) return; if (appel) { appel = null; anneau.hidden = main.hidden = true; } couche.innerHTML = ''; panneVue = null; fini = false; finT = 0; calme = 0; pause = false; bPause.innerHTML = icone('pause'); libre = null; bAuto.hidden = true; if (MP.son) sonMachine('pause', false); g.aller(k); attenteDepart = 0; salle(); }
  bouton(bas, { icone: 'maison', nom: 'Retour', classe: 'mp-rond', clic: () => retour() });
  const bPause = bouton(bas, { icone: 'pause', nom: 'Pause', classe: 'mp-rond mp-gros', clic: () => { pause = !pause; bPause.innerHTML = icone(pause ? 'lecture' : 'pause'); if (MP.son) sonMachine('pause', pause); else if (pause) sonMachine('taire'); } });
  const bLent = bouton(bas, { icone: 'tortue', nom: 'Ralenti', classe: 'mp-rond', clic: () => { lent = !lent; bLent.classList.toggle('mp-actif', lent); } });
  bouton(bas, { icone: 'encore', nom: 'Recommencer', classe: 'mp-rond', clic: () => recommencer() });
  const bAuto = bouton(bas, { icone: 'oeil', texte: 'Suivre', nom: 'Caméra qui suit', classe: 'mp-plaque mp-suivre', clic: () => { libre = null; bAuto.hidden = true; } }); bAuto.hidden = true;
  boutonSon(bas);
  const marque = el('div', 'mp-pichenettes', racine); marque.hidden = true;

  async function monter() {
    pret = false;
    if (grande) { const neuf = MP.enchainer(grande, graine, depuis ? { salle: depuis } : {}); if (g) g.liberer(); g = neuf; chauffe = null; if (depuis && g.i !== depuis) g.aller(depuis, false); m = g.m; }
    else { const neuf = MP.monter(def, graine, { bruit: graine === 1 ? 0 : 1 }); if (m) m.liberer(); m = neuf; } J.m = null; J.g = g;
    s = await J.charger3D(grande ? m.machine : def, m); if (mort) return; s.sansFiger = false; sonMachine('taire'); s.marge({ haut: 0, bas: 0, gauche: 0, droite: 0 }); margeH = margeB = 0; toile.style.visibility = 'visible';
    reste = 0; finT = 0; fini = false; calme = 0; panneVue = null; libre = null; bAuto.hidden = true; couche.innerHTML = ''; attenteDepart = 1.3; if (g) { vueSalle = [s.m, s.niveau, s.plat, s.nBille]; nommer(); if (s.sas) s.sas(null); } pause = false; bPause.innerHTML = icone('pause'); tAction = 0; prevenir(); pret = true; J.m = m;
  }
  /* ce qui lance la machine : on le trouve, il frémit, on le touche */
  function prevenir() {
    appel = null; anneau.hidden = main.hidden = true; const d = m.machine.depart; if (!d || tournee) return;
    let o = m.parId.get(d.objet) || m.objets.find((x) => x.mp && x.mp.piece === d.objet && !x.fixe) || m.objets.find((x) => x.mp && x.mp.piece === d.objet); if (!o) return;
    const lot = o.type === 'mp-domino' ? [o] : m.objets.filter((x) => x === o || x.mp && o.mp && x.mp.piece === o.mp.piece && !x.fixe && !x.mp.decor && Math.hypot(x.x - o.x, x.y - o.y) < 0.8);
    appel = { o, lot: lot.map((x) => ({ x, x0: x.x, y0: x.y })), t: 0, fort: 0, voir: null };
  }
  function partir() {
    for (const q of appel.lot) { q.x.x = q.x.x0 = q.x0; q.x.y = q.x.y0 = q.y0; }
    appel = null; anneau.hidden = main.hidden = true; U_.garder('main-vue', 1);
    if (libre) { const c = libre; s.film.neuf(); Object.assign(s.film.c, { x: c.x, y: c.y, l: c.l, t: c.t }); libre = null; bAuto.hidden = true; }
    if (g) g.lancer(); else m.lancer(); sonMachine('lancer', m);
  }
  function appeler(dt) {
    if (m.lance) { appel = null; anneau.hidden = main.hidden = true; return; } /* partie sans le doigt : plus de rond */
    const a = appel; a.t += dt; a.fort = Math.max(0, a.fort - dt);
    /* d'abord toute la machine, puis on s'approche de ce qui attend le doigt */
    if (a.t > 0.9 && !a.pris) { const c = s.film.c, u = borne((a.t - 0.9) / 1.3, 0, 1), k = u * u * (3 - 2 * u); if (!a.voir) a.voir = { x: c.x, y: c.y, l: c.l, t: c.t }; const l1 = Math.min(a.voir.l, 5.2), v = a.voir; libre = { x: v.x + (a.o.x - v.x) * k, y: v.y + (a.o.y + 0.35 - v.y) * k, z: 0, l: v.l + (l1 - v.l) * k, t: v.t }; }
    const cycle = (a.t % 1.5) / 1.5, bat = a.fort > 0 || cycle < 0.3 ? Math.sin(a.t * 46) * (a.fort > 0 ? 0.05 : 0.028) : 0;
    for (const q of a.lot) { q.x.x = q.x.x0 = q.x0 + bat; q.x.y = q.x.y0 = q.y0 + Math.abs(bat) * 0.3; }
    if (a.t > 1.2) { const e = s.ecran(a.o.x, a.o.y, a.o.z); anneau.hidden = false; anneau.style.left = e.x + 'px'; anneau.style.top = e.y + 'px'; if (!U_.lire('main-vue', 0)) { main.hidden = false; main.style.left = e.x + 'px'; main.style.top = e.y + 'px'; } }
  }
  const surAppel = (px, py) => appel && appel.lot.some((q) => { const e = s.ecran(q.x.x, q.x.y, q.x.z); return Math.hypot(e.x - px, e.y - py) < 80; });
  function recommencer() { graine = graine % 97 + 1; pichenettes = 0; marque.hidden = true; monter(); }
  const U_ = { lire, garder };

  /* ── panne ── */
  /* la grande chaîne change de salle, sous le noir */
  function salle() { m = g.m; J.m = m; refaireScene(s, () => s.monde(m, m.machine)); vueSalle = [s.m, s.niveau, s.plat, s.nBille]; nommer(); sonMachine('lancer', m); tAction = 0; /* le nom de la salle s'affiche à l'entrée, puis s'efface */ }
  function nommer() { const q = grande.salles[g.i]; cNom.textContent = q.nom || m.machine.nom; if (cTache) cTache.textContent = grande.nom; }
  function panne() {
    const P_ = g ? g.panne : m.panne; panneVue = P_.etape; couche.innerHTML = ''; const p = el('div', 'mp-panne', couche); el('h2', null, p, 'PANNE !'); el('p', null, p, P_.indice ? '« ' + P_.indice + ' » n’est pas arrivé.' : 'Quelque chose boude.');
    const r = el('div', 'mp-rangee', p);
    bouton(r, { icone: 'encore', texte: 'Du début', classe: 'mp-plaque mp-grande', clic: () => recommencer() });
    bouton(r, { icone: 'annuler', texte: 'Juste avant', classe: 'mp-plaque mp-grande mp-vert', clic: () => { const k = Math.max(0, panneVue - 1); (g || m).revenir(k); panneVue = null; couche.innerHTML = ''; calme = 0; } });
    if (mode13 === 'reparation' && (MP.grandes[0].reparer.manquent[MP.grandes[0].salles[g.i].id] || []).length) bouton(r, { icone: 'marteau', texte: 'Réparer cette salle', classe: 'mp-plaque mp-grande mp-vert', clic: () => J.aller('atelier', { mode: 'reparer', def: J.salleAReparer(g.i), salle: g.i }) });
    const d = el('div', 'mp-astuce', p); d.innerHTML = icone('main') + '<span>…ou une pichenette sur la pièce.</span>';
    son('non');
  }
  /* « vue » : jusqu'au bout, ou assez longtemps pour les machines sans fin */
  let duree = 0, notee = false;
  function noter() { if (notee || !def.id || arg.essai || grande) return; notee = true; const v = lire('vues', {}); v[def.id] = 1; garder('vues', v); }
  function suivante() { if (!tournee || parti) return; parti = true; J.aller('maison', { voyage: { L: tournee.L, i: tournee.i + 1 } }); }
  let parti = false;
  if (tournee) bouton(bas, { icone: 'lecture', texte: 'Suivante', classe: 'mp-plaque', clic: suivante });
  function fin(reussi) {
    fini = true; couche.innerHTML = ''; if (reussi) noter();
    if (tournee) { const p = el('div', 'mp-carte mp-fin mp-fin-tour', couche); el('p', null, p, reussi ? (def.bravo || 'Et voilà.') : 'Raté. La visite continue.'); if (reussi) son('gagne'); setTimeout(() => { if (!mort) suivante(); }, 2800); return; }
    const p = el('div', 'mp-carte mp-fin' + (reussi ? '' : ' mp-rate'), couche);
    el('h2', null, p, mode13 === 'sabotage' ? (reussi ? 'TROP VITE !' : 'CATASTROPHE !') : reussi ? 'ET VOILÀ !' : 'PRESQUE…'); el('p', null, p, reussi ? (def.bravo || 'Vingt mécanismes. Un geste de deux secondes. Parfait.') : (def.ratees || ['La machine a d’autres projets.'])[graine % (def.ratees || [1]).length]);
    if (pichenettes) el('small', null, p, pichenettes === 1 ? 'Avec une pichenette. La machine s’en souvient.' : 'Avec ' + pichenettes + ' pichenettes. La machine s’en souvient.');
    const r = el('div', 'mp-rangee', p);
    bouton(r, { icone: 'encore', texte: 'Encore', classe: 'mp-plaque', clic: () => recommencer() });
    bouton(r, { icone: 'maison', texte: 'La maison', classe: 'mp-plaque mp-vert', clic: () => retour() });
    bouton(p, { icone: 'croix', nom: 'Fermer', classe: 'mp-rond mp-fermer', clic: () => { couche.innerHTML = ''; } });
    if (reussi && def.id && !arg.essai && !mode13) { const f = lire('faites', {}); f[def.id] = (f[def.id] || 0) + 1; garder('faites', f); son('gagne'); }
  }

  /* ── le doigt : glisser = vue libre ; pincer = zoom ; donner un coup sec sur une pièce = pichenette ── */
  const doigts = new Map(); let geste = null;
  function prendreLibre() { if (appel) appel.pris = true; if (libre) return; const c = s.film.c; libre = { x: c.x, y: c.y, z: c.z * 0.5, l: c.l, t: c.t }; bAuto.hidden = false; }
  function proche(px, py) { let best = null, d = 60; for (const o of m.objets) { if (o.fixe || o.ouvre || o.mort || (o.mp && (o.mp.tenu || o.mp.decor)) || o.laissePasser) continue; const e = s.ecran(o.x, o.y, o.z), k = Math.hypot(e.x - px, e.y - py); if (e.devant && k < d) { d = k; best = o; } } return best; }
  const bas_ = (e) => { if (!pret || e.target !== toile) return; premierToucher(); if (appel && surAppel(e.clientX, e.clientY)) { partir(); return; } if (appel) { appel.fort = 0.5; appel.pris = appel.pris || false; } doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); toile.setPointerCapture(e.pointerId); if (doigts.size === 1) geste = { x: e.clientX, y: e.clientY, t: performance.now(), o: proche(e.clientX, e.clientY), bouge: false }; else geste = null; };
  const bouge_ = (e) => {
    const d = doigts.get(e.pointerId); if (!d || !pret) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], av = Math.hypot(a.x - b.x, a.y - b.y); d.x = e.clientX; d.y = e.clientY; const ap = Math.hypot(a.x - b.x, a.y - b.y); prendreLibre(); libre.l = borne(libre.l * av / Math.max(20, ap), 2.2, 16); libre.x -= dx / innerWidth * libre.l / 2; libre.y += dy / innerWidth * libre.l / 2; return; }
    d.x = e.clientX; d.y = e.clientY; if (geste && !geste.bouge) { if (Math.hypot(e.clientX - geste.x, e.clientY - geste.y) < 10) return; geste.bouge = true; }
    if (geste && geste.o && performance.now() - geste.t < 320) return; /* peut-être une pichenette */
    prendreLibre(); libre.x -= dx / innerWidth * libre.l; libre.y += dy / innerWidth * libre.l;
  };
  const haut_ = (e) => {
    if (!doigts.delete(e.pointerId)) return; const g = geste; geste = null; if (!g || !g.o || doigts.size || !pret) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, l = Math.hypot(dx, dy), duree = performance.now() - g.t;
    if (duree > 320 || l < 14 || !m.lance) return; const k = borne(l / 90, 0.5, 1.5);
    if (m.pichenette(g.o.x, g.o.y, g.o.z, dx / l * k, -dy / l * k, 0)) { pichenettes++; marque.hidden = false; marque.innerHTML = icone('main') + '<b>' + pichenettes + '</b>'; if (panneVue != null) { couche.innerHTML = ''; panneVue = null; } fini = false; calme = 0; son('pose'); }
  };
  const molette = (e) => { if (!pret) return; e.preventDefault(); prendreLibre(); libre.l = borne(libre.l * Math.exp(e.deltaY * 0.0012), 2.2, 16); };
  toile.addEventListener('pointerdown', bas_); toile.addEventListener('pointermove', bouge_); toile.addEventListener('pointerup', haut_); toile.addEventListener('pointercancel', haut_); toile.addEventListener('wheel', molette, { passive: false });

  monter();
  return {
    image(dt) {
      if (!pret) return;
      if (appel) appeler(dt);
      else if (!m.lance && attenteDepart > 0) { attenteDepart -= dt; if (attenteDepart <= 0) { if (g) g.lancer(); else m.lancer(); sonMachine('lancer', m); } }
      const k = pause || appel ? 0 : (lent ? 0.28 : 1) * (libre ? 1 : s.ralenti || 1);
      /* pendant l'action, rien par-dessus : la barre d'étapes et le cartel reviennent à la pause, à la panne, à la fin */
      if (m.lance && !pause && panneVue == null && !fini) tAction += dt; else tAction = 0; racine.classList.toggle('mp-action', tAction > 1.2);
      if (grande) { salles.hidden = !(pause || panneVue != null || fini); if (!salles.hidden) { salles.classList.toggle('mp-en-bas', fini); /* la carte de fin tient le haut */ const L = salles.children; for (let i = 0; i < L.length; i++) L[i].className = 'mp-salle' + (i === g.i ? ' mp-ici' : i < g.i ? ' mp-fait' : ''); } }
      reste += Math.min(dt, 0.1) * k * J.accel; let n = 0;
      while (reste >= H && n++ < 8 * J.accel) { if (g) { g.pas(); if (g.m !== m) salle(); } else m.pas(); for (const e of m.evenements) { s.evenement(e); sonEvenement(e, m); } reste -= H; } if (reste >= H) reste = 0;
      if (g && g.suivant && chauffe !== g.suivant) { chauffe = g.suivant; s.chauffer(g.suivant).catch(() => {}); }
      /* la préparation de la salle suivante rend la main en cours de route : on s'assure que la scène montre toujours la salle présente */
      if (g && vueSalle && s.m !== g.m) { s.m = vueSalle[0]; s.niveau = vueSalle[1]; s.plat = vueSalle[2]; s.nBille = vueSalle[3]; }
      if (m.lance && !pause) { duree += dt; if (def.sansFin && duree > 40) noter(); if (tournee && !fini && (def.sansFin ? duree > 45 : duree > 100 || (m.panne && duree > 6))) suivante(); }
      { /* la carte de panne tient le bas, celle de fin le haut : la caméra cadre ce qui reste */
        const c = couche.firstChild, h = c && !tournee ? c.offsetHeight : 0, vb = h && panneVue != null ? h + 8 : 0, vh = h && fini ? h + 8 : 0, u = Math.min(1, dt * 5);
        if (Math.abs(vb - margeB) > 0.5 || Math.abs(vh - margeH) > 0.5) { margeB += (vb - margeB) * u; margeH += (vh - margeH) * u; s.marge({ haut: margeH, bas: margeB }); }
      }
      const porte = !libre && m.objets.some((o) => o.type === 'mp-battant' && o.mp.ferme);
      if (porte) { const hu = innerHeight - margeH - margeB, l = Math.max(13.2, 7.4 * innerWidth / hu), c = s.film.c, u = Math.min(1, dt * 3); s.ralenti = 1; c.x += (0 - c.x) * u; c.y += (2.85 - c.y) * u; c.l += (l - c.l) * u; s.camera({ x: c.x, y: c.y, z: 0, l: c.l, h: c.l * hu / innerWidth, tangage: 0.012, coupe: true }); }
      else if (!libre) s.suivre(m, pause ? 0.0001 : dt); else { s.ralenti = 1; s.camera({ x: libre.x, y: libre.y, z: libre.z, l: libre.l, h: libre.l * innerHeight / innerWidth, tangage: libre.t, coupe: true }); }
      if (s.sas) s.sas(g ? g.sas : null); s.dessiner(borne(reste / H, 0, 1), pause ? 0.0001 : dt * (lent ? 0.3 : 1)); if (m.lance && !pause) sonMachine('image', m, dt, lent ? 0.3 : s.ralenti || 1);
      if (E.length) { const p = perles.children, k_ = etape(); for (let i = 0; i < p.length; i++) p[i].className = i < k_ ? 'mp-fait' : i === k_ && m.lance ? 'mp-ici' : ''; }
      if (!m.lance || pause || fini) return;
      const enPanne = g ? g.panne : m.panne; if (enPanne && mode13 === 'sabotage') { calme += dt; if (calme > 2.2) fin(false); } else if (enPanne && panneVue == null && !m.reussi && !tournee) panne(); else if (!enPanne && panneVue != null) { couche.innerHTML = ''; panneVue = null; }
      const termine = g ? g.reussi : m.reussi || (!m.but.total && E.length && m.etape >= E.length) || (def.sansFin ? false : !E.length && !m.but.total && !m._agite());
      if (termine) { finT += dt; if (finT > (s.noir ? 9 : tournee ? 4.5 : 6)) fin(true); }
      else if (!E.length && m.but.total) { calme = m._agite() ? 0 : calme + dt; if (calme > 3) fin(false); }
    },
    taille() { if (s) s.taille(innerWidth, innerHeight); },
    quitter() { mort = true; attente(false); if (g) { g.liberer(); g = null; m = null; J.g = null; } toile.removeEventListener('pointerdown', bas_); toile.removeEventListener('pointermove', bouge_); toile.removeEventListener('pointerup', haut_); toile.removeEventListener('pointercancel', haut_); toile.removeEventListener('wheel', molette); if (m) m.liberer(); m = null; sonMachine('taire'); }
  };
};

/* ═══ départ ═══ */
J.demarrer = async function () {
  MP.imagesJeu = MP.imagesJeu || {};
  toile = el('canvas', null, document.body); toile.id = 'mp-toile'; toile.style.visibility = 'hidden';
  racine = el('div', null, document.body); racine.id = 'mp';
  addEventListener('pointerdown', premierToucher, { capture: true });
  addEventListener('resize', () => { if (J.ecran && J.ecran.taille) J.ecran.taille(); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  if (document.fonts) { try { await Promise.all([document.fonts.load('40px Bangers'), document.fonts.load('20px "Lilita One"')]); } catch (e) { /* police de repli */ } }
  await FC.pret;
  J.aller('titre'); J.demarre = true;
  let avant = performance.now();
  const boucle = (t) => { requestAnimationFrame(boucle); const dt = Math.min(0.1, (t - avant) / 1000); avant = t; if (J.ecran && J.ecran.image && !document.hidden) try { J.ecran.image(dt); } catch (e) { console.error(e); } };
  requestAnimationFrame(boucle);
};

MP.ui = { el, icone, bouton, boutonSon, lire, garder, son, sonEvenement, sonMachine, refaireScene, borne };
})(typeof window !== 'undefined' ? window : globalThis);
