/* La Compagnie du Grenier · gr-temps.js : le jour, la nuit, les saisons. Une seule heure dans tout le grenier.
 *  Une journée dure 6 min ; les saisons se suivent toutes les deux journées. Rangé avec le réseau : M.reglages.{heure, saison, pluie, temps:{fige, jours}}.
 *  Le décor n'est redessiné que par petits pas (deux par seconde au plus à l'aube et au soir, un toutes les trois secondes sinon).
 *  Se branche seul quand la page est ouverte. GR.temps.ouvrir() · .fermer() · .aller(heure) · .saison(nom) · .figer(oui) */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, X = GR.temps = {}, d = G.document;
if (!d) return;
const $ = (id) => d.getElementById(id), el = (t, cl, html, p) => { const e = d.createElement(t); if (cl) e.className = cl; if (html != null) e.innerHTML = html; if (p) p.appendChild(e); return e; };
const borne = (v, a, b) => (v < a ? a : v > b ? b : v), doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); };
const PAR_S = 24 / 360; /* heures de jeu par seconde */
const SAISONS = ['printemps', 'ete', 'automne', 'hiver'], NOMS = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' }, CASES = { printemps: 0, ete: 0, automne: 1, hiver: 3 };

const svg = (s) => '<svg viewBox="0 0 48 48" aria-hidden="true">' + s + '</svg>';
const soleil = '<circle cx="24" cy="24" r="10" fill="#ffd23c"/><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4"/>';
const lune = '<path d="M30 6a18 18 0 1 0 12 28A16 16 0 0 1 30 6z" fill="#ffe9a8"/><circle cx="38" cy="12" r="1.5" fill="#ffe9a8"/>';
const DESSINS = {
  printemps: '<path d="M24 28v16M24 40c-6 0-10-3-11-8 6 0 10 3 11 8z" fill="#77c857"/><g fill="#ff9db1"><circle cx="24" cy="9" r="7"/><circle cx="34" cy="17" r="7"/><circle cx="30" cy="28" r="7"/><circle cx="18" cy="28" r="7"/><circle cx="14" cy="17" r="7"/></g><circle cx="24" cy="19" r="5" fill="#ffd23c"/>',
  ete: soleil,
  automne: '<path d="M24 4l5 10 9-3-3 11 8 3-11 8 1 6-9-4-9 4 1-6-11-8 8-3-3-11 9 3z" fill="#f08a2e"/><path d="M24 20v24"/>',
  hiver: '<path d="M24 4v40M7 14l34 20M41 14L7 34M18 7l6 6 6-6M18 41l6-6 6 6M7 22l7-1-2-7M41 26l-7 1 2 7" stroke="#2f74d0" fill="none"/>'
};

let P, M, R, V, brut, H = 15, affiche = 15, cible = null, vit = 0, tPas = 0, glisse = false, fondu = null, hiver = 0, ouvert = false, tenu = false;
const reg = () => M.reglages;
const etat = () => reg().temps || (reg().temps = { fige: false, jours: 0 });
const h24 = (h) => ((h % 24) + 24) % 24;
const nuitA = (h) => h >= 20 || h < 6;

/* la vraie saison de l'appareil (hémisphère nord) : hiver du 21 décembre au 19 mars */
X.saisonDuJour = (date) => { const t = date || new Date(), n = (t.getMonth() + 1) * 100 + t.getDate(); return n >= 1221 || n < 320 ? 'hiver' : n < 621 ? 'printemps' : n < 923 ? 'ete' : 'automne'; };
/* du 20 décembre au 2 janvier, un réseau d'ouverture neuf est en fête : guirlande à la gare, sapin décoré sur la place */
if (GR.modele) GR.modele('noel-arbre', { nom: 'Le sapin de fête', taille: [9, 9, 17], couleurs: ['#2f8a5b', '#e2463b', '#ffd23c'], fabrique(f) {
  f.cylindre(.8, .65, 2.4, { cotes: 6, couleur: '#7a4a2c' });
  for (const [y, r, h] of [[2, 4.4, 5.2], [5.2, 3.5, 4.8], [8.2, 2.6, 4.4]]) f.cylindre(r, 0, h, { y, cotes: 9, couleur: '$1' });
  const L = ['#e2463b', '#ffd23c', '#8fd0f0', '#ff9db1'];
  for (let i = 0; i < 18; i++) { const y = 2.6 + i * .5, a = i * 2.4, r = Math.max(.5, 3.9 - i * .19); f.sphere(.55, { x: Math.cos(a) * r, y, z: Math.sin(a) * r, cotes: 7, etages: 5, couleur: L[i % 4], lueur: 1, trait: false }); }
  f.sphere(.95, { y: 13.2, cotes: 8, etages: 5, couleur: '$3', lueur: 1 });
} });
X.fetes = function (M, date) {
  const t = date || new Date(), n = (t.getMonth() + 1) * 100 + t.getDate(); if (n < 1220 && n > 102) return false;
  const T = M.supports.table, poser = (o) => M.faire({ op: 'objet+', objet: Object.assign({ support: 'table', ry: 0, ech: 1 }, o), sansTrace: true });
  const gare = Object.values(M.objets).find((o) => o.modele === 'grande-gare');
  if (gare && GR.modeles.guirlande) poser({ modele: 'guirlande', x: gare.x, y: gare.y + 7.6, z: gare.z + 8.6, ech: .82 });
  const x = T.x + 66, z = T.z + 1; poser({ modele: 'noel-arbre', x, y: GR.hauteurSol(M, 'table', x, z), z });
  return true;
};

/* ───────── peindre une heure et une saison (une fois) ───────── */
let uPal = null, uHiver = null;
const uniformes = () => { if (uPal) return; V.scene.traverse((o) => { const u = o.material && o.material.uniforms; if (u && u.uPal) { uPal = u.uPal.value; uHiver = u.uHiver; } }); };
function peindre() {
  const h = h24(H); affiche = h; tPas = 0;
  if (!fondu) { brut({ heure: h }); return; }
  const k = doux(fondu.t / fondu.dur), U = V.U;
  brut({ heure: h, saison: fondu.de }); const a = U.uTonJour.value.clone();
  brut({ heure: h, saison: fondu.vers }); U.uTonJour.value.lerpVectors(a, U.uTonJour.value, k);
  if (U.uNuit.value <= .5 && U.uVues) U.uVues.value.set(CASES[fondu.de], CASES[fondu.vers], k);
  if (uPal && fondu.pal1) { uPal.forEach((v, i) => v.lerpVectors(fondu.pal0[i], fondu.pal1[i], k)); if (uHiver) uHiver.value = fondu.h0 + (fondu.h1 - fondu.h0) * k; }
}
/* la saison change en fondu : couleurs du sol, lumière et paysage de la lucarne glissent ensemble */
function changerSaison(nom, dire) {
  const av = V.saison; if (nom === av && !fondu) return;
  uniformes();
  const pal0 = uPal && uPal.map((v) => v.clone()), h0 = uHiver ? uHiver.value : 0;
  reg().saison = nom;
  fondu = { de: fondu ? fondu.vers : av, vers: nom, t: 0, depuis: performance.now(), dur: 7, pal0, h0, pal1: null, h1: 0 };
  brut({ saison: nom });
  if (dire && GR.textes.saisons[nom]) P.toast(GR.textes.saisons[nom], null, 4500);
  marquer();
}

/* ───────── l'horloge ───────── */
function avancer(dt) {
  dt = Math.min(dt || 0, .1); if (!dt) return;
  const T = etat(), avant = H;
  if (cible !== null) { /* on rejoint en filant, toujours vers l'avant */
    const reste = h24(cible - H), pas = vit * dt; if (reste <= pas || reste > 23.99) { H = cible; cible = null; } else H = h24(H + pas); glisse = true;
  } else if (!T.fige && !tenu) H = h24(H + PAR_S * dt);
  if (H < avant - 12) { T.jours = (T.jours || 0) + 1; if (T.jours % 2 === 0) changerSaison(SAISONS[(SAISONS.indexOf(reg().saison) + 1) % 4], true); }
  reg().heure = H;
  /* les averses : le printemps en fin de matinée, l'automne en fin d'après-midi */
  const pluie = (reg().saison === 'printemps' && H >= 10 && H < 11.5) || (reg().saison === 'automne' && H >= 16 && H < 19);
  if (pluie !== !!reg().pluie) reg().pluie = pluie;
  /* faut-il repeindre ? souvent à l'aube et au crépuscule, rarement en plein jour ou en pleine nuit */
  tPas += dt;
  const vif = (H > 5 && H < 9.5) || (H > 17.5 && H < 22), ecart = Math.min(h24(H - affiche), h24(affiche - H));
  let faire = false;
  if (fondu) { fondu.t = (performance.now() - fondu.depuis) / 1000; /* à l'horloge du mur : 7 s même sur un appareil lent */ if (!fondu.pal1 && uPal) { fondu.pal1 = uPal.map((v) => v.clone()); fondu.h1 = uHiver ? uHiver.value : 0; } faire = tPas >= .25 || fondu.t >= fondu.dur; }
  else if (tenu || glisse) faire = tPas >= .09 && ecart > .02;
  else faire = tPas >= .5 && ecart >= (vif ? .03 : .2); /* deux repeints par seconde à l'aube et au soir, un toutes les trois secondes sinon */
  if (faire) { peindre(); V.perdreDecor(); if (fondu && fondu.t >= fondu.dur) fondu = null; if (cible === null) glisse = false; }
  const w = reg().saison === 'hiver' ? 1 : 0; hiver += borne(w - hiver, -dt / 6, dt / 6);
}

/* ───────── l'hiver : deux bonshommes, une chaufferette pour le chat, le chasse-neige devant le premier train ───────── */
let choses = null, tGerbe = 0;
function preparerChoses() {
  const Mo = V.mobile, faire = (cle, fn) => { const f = GR.forme(); fn(f); const os = Mo.os(); Mo.mettre(cle, { solide: f.fin(), os }); return os; };
  choses = { bonshommes: [], chauffe: null, lame: [] };
  for (let i = 0; i < 3; i++) choses.bonshommes.push({ os: faire('temps:bonhomme' + i, (f) => { f.sphere(2.6, { y: 2.3, couleur: '#f6faff', cotes: 10, etages: 7 }); f.sphere(1.8, { y: 5.8, couleur: '#f6faff', cotes: 10, etages: 6 }); f.cylindre(.35, 0, 1.6, { x: 0, y: 5.9, z: 2.2, axe: 'z', cotes: 6, couleur: '#f08a2e' }); for (const s of [-.6, .6]) f.sphere(.22, { x: s, y: 6.4, z: 1.65, couleur: '#2a2030', cotes: 6, etages: 4, trait: false }); f.cylindre(1.7, 1.7, .25, { y: 7.2, cotes: 10, couleur: '#33465a' }); f.cylindre(1.1, 1, 1.7, { y: 7.4, cotes: 10, couleur: '#33465a' }); f.tore(1.6, .35, { y: 4.4, couleur: ['#e2463b', '#3f8fd8', '#77c857'][i], cotes: 12, tube: 5 }); }), p: null, i });
  choses.chauffe = faire('temps:chauffe', (f) => { f.boite(9, 5, 5, { couleur: '#c4664a', biseau: .6 }); f.boite(6, 2.6, .3, { y: 1.1, z: 2.55, couleur: '#ffb24a', lueur: 1, trait: false }); f.boite(10, .7, 6, { y: 5, couleur: '#4a3038' }); f.cylindre(.8, .8, 4, { x: 3, y: 5.6, cotes: 8, couleur: '#4a3038' }); });
  try { const md = GR.vehicule && GR.vehicule({ modele: 'chasse-neige' }); if (md) { const poser = (s, m) => { if (!s) return; const os = Mo.os(); Mo.mettre('temps:lame' + choses.lame.length, { solide: s, couleurs: md.couleurs, defaut: md.couleurs, os }); choses.lame.push({ os, m }); }; poser(P.solide(md), null); for (const k in md.parties || {}) for (const po of md.parties[k].poses || [{}]) poser(P.solide(md, k), GR.matrice(po)); choses.long = (md.taille && md.taille[0]) || 12; } } catch (e) { console.warn('chasse-neige', e.message); }
}
function placerBonshommes() {
  const T = M.supports.table, libre = (x, z) => { for (const id in M.voies) { const q = GR.voies.courbe(M, id).proche(x, T.y + 1, z), p = GR.voies.courbe(M, id).en(q.s, {}); if (Math.hypot(p.x - x, p.z - z) < 7 && Math.abs(p.y - T.y) < 14) return false; } for (const id in M.objets) { const o = M.objets[id]; if (Math.hypot(o.x - x, o.z - z) < 10) return false; } return !(M._relief && M._relief.eau && M._relief.eau('table', x, z) != null); };
  const h = GR.hasard(29); for (const b of choses.bonshommes) { b.p = null; for (let i = 0; i < 60; i++) { const x = T.x + (h() - .5) * T.l * .85, z = T.z + h() * T.p * .42; if (libre(x, z)) { b.p = { x, y: GR.hauteurSol(M, 'table', x, z), z, ry: (h() - .5) * 1.4 }; break; } } }
}
const q2m = (x, y, z, q, av) => { const X_ = q[0], Y = q[1], Z = q[2], W = q[3], m = [1 - 2 * (Y * Y + Z * Z), 2 * (X_ * Y - W * Z), 2 * (X_ * Z + W * Y), 0, 2 * (X_ * Y + W * Z), 1 - 2 * (X_ * X_ + Z * Z), 2 * (Y * Z - W * X_), 0, 2 * (X_ * Z - W * Y), 2 * (Y * Z + W * X_), 1 - 2 * (X_ * X_ + Y * Y), 0]; m[3] = x + m[0] * av; m[7] = y + m[4] * av; m[11] = z + m[8] * av; return m; };
function dessinerChoses(dt) {
  if (hiver <= 0 && !choses) return; const Mo = V.mobile; if (!choses) preparerChoses();
  if (hiver <= 0) { for (const b of choses.bonshommes) { Mo.cacher(b.os); b.p = null; } Mo.cacher(choses.chauffe); for (const l of choses.lame) Mo.cacher(l.os); return; }
  const k = doux(hiver);
  if (!choses.bonshommes.some((b) => b.p)) placerBonshommes();
  for (const b of choses.bonshommes) if (b.p) Mo.poser(b.os, GR.matrice({ x: b.p.x, y: b.p.y, z: b.p.z, ry: b.p.ry, ech: .05 + .95 * k })); else Mo.cacher(b.os);
  Mo.poser(choses.chauffe, GR.matrice({ x: -74, y: 14, z: -199, ry: .35, ech: .05 + .95 * k }));
  /* le chasse-neige ouvre la route au premier train qui roule sur ses rails */
  let tr = null, id = null; for (const i in R.trains) { const v = R.trains[i].vehicules[0]; if (v && v.etat === 'rail') { tr = R.trains[i]; id = i; break; } }
  if (!tr || !choses.lame.length || k < .5) { for (const l of choses.lame) Mo.cacher(l.os); return; }
  const v = tr.vehicules[0], g = V.gabarit && V.trains && V.trains.get(id), dl = g && g.vehicules[0] && g.vehicules[0].d, av = ((dl && dl.taille && dl.taille[0]) || 14) / 2 + choses.long / 2 + .4, base = q2m(v.x, v.y, v.z, v.q || [0, 0, 0, 1], av);
  for (const l of choses.lame) Mo.poser(l.os, l.m ? GR.composer(base, l.m) : base);
  tGerbe -= dt;
  if (tGerbe <= 0 && Math.abs(tr.v) > 4 && V.effets) { tGerbe = .12; const nez = q2m(v.x, v.y, v.z, v.q || [0, 0, 0, 1], av + choses.long / 2); for (const s of [-1, 1]) V.effets.emettre('neige', { x: nez[3] + nez[2] * s * 3, y: nez[7] + 5, z: nez[11] + nez[10] * s * 3 }); }
}

/* ───────── le panneau ───────── */
const texteHeure = (h) => { const m = Math.floor((h % 1) * 6) * 10; return Math.floor(h) + ' h ' + (m < 10 ? '00' : m); };
let vu = '';
function marquer() {
  if (!M) return; const h = h24(H), n = nuitA(h), cle = (n ? 'n' : 'j') + reg().saison + etat().fige + Math.floor(h * 6);
  if (cle === vu) return; vu = cle;
  const b = $('ciel-btn'); if (b) b.innerHTML = svg(n ? lune : soleil);
  if (!ouvert) return;
  $('tp-heure').textContent = texteHeure(h); $('tp-astre').innerHTML = svg(n ? lune : soleil); if (!tenu) $('tp-regle').value = h;
  for (const s of $('tp-saisons').children) s.classList.toggle('actif', s.dataset.s === reg().saison);
  $('tp-figer').textContent = etat().fige ? 'Figé : laisser filer' : 'Le temps file : figer';
  $('tp-figer').classList.toggle('actif', !!etat().fige);
}
X.ouvrir = () => { if (!M) return; ouvert = true; $('temps').classList.add('vu'); d.body.classList.add('au-ciel'); vu = ''; marquer(); };
X.fermer = () => { if (!ouvert) return false; ouvert = false; $('temps').classList.remove('vu'); d.body.classList.remove('au-ciel'); return true; };
X.aller = (h) => { cible = h24(h); vit = Math.max(2, h24(cible - H) / 4); };
X.saison = (n) => { etat().jours = 0; changerSaison(n, true); P.salir(); };
X.figer = (o) => { etat().fige = !!o; vu = ''; marquer(); P.salir(); };
/* tout de suite, sans fondu : essais et captures */
X.sauter = (h, n) => { cible = null; fondu = null; if (n) { reg().saison = n; brut({ saison: n }); hiver = n === 'hiver' ? 1 : 0; etat().jours = 0; } H = h24(h); reg().heure = H; peindre(); V.perdreDecor(); vu = ''; marquer(); };
X.etat = () => ({ H, affiche, fondu: !!fondu, hiver, saison: M && reg().saison });

function panneau() {
  const style = el('style', '', '#temps{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:7;width:min(440px,calc(100vw - 20px));display:none;flex-direction:column;gap:6px;background:#fff4daf2;border:2.5px solid #2a1c2e;border-radius:18px;padding:8px 10px}#temps.vu{display:flex}'
    + '.tp-r{display:flex;gap:6px;align-items:center}#tp-heure{font-weight:800;min-width:74px;font-size:17px}#tp-regle{-webkit-appearance:none;appearance:none;flex:1;height:44px;background:none;touch-action:none;min-width:0}'
    + '#tp-regle::-webkit-slider-runnable-track{height:16px;border-radius:9px;border:2.5px solid #2a1c2e;background:linear-gradient(90deg,#283066,#283066 20%,#ffc79a 28%,#8fd0ff 40%,#8fd0ff 66%,#ff9e64 80%,#283066 90%)}'
    + '#tp-regle::-webkit-slider-thumb{-webkit-appearance:none;width:36px;height:36px;border-radius:50%;background:#ffd23c;border:3px solid #2a1c2e;margin-top:-13px}'
    + '#tp-saisons button{flex:1;flex-direction:column;gap:0;font-size:11px;height:54px}#tp-saisons svg{width:28px;height:28px}#tp-figer{flex:1;padding:0 8px;font-size:13px}'
    + 'body.au-ciel #brosses,body.au-ciel #caisse,body.conduit #temps,body.plein-ecran #temps{display:none}'
    + '@media (max-height:460px){#temps{bottom:70px;gap:4px;padding:6px 8px}#tp-saisons button{height:46px}#tp-saisons svg{width:22px;height:22px}}', d.head);
  void style;
  const p = el('div', '', '<div class="tp-r"><span id="tp-astre"></span><b id="tp-heure"></b><input type="range" id="tp-regle" min="0" max="23.9" step="0.1" aria-label="L’heure"><button class="rond" id="tp-fermer" aria-label="Fermer">' + P.dessin('fermer') + '</button></div><div class="tp-r" id="tp-saisons"></div><div class="tp-r"><button id="tp-figer"></button></div>', d.body); p.id = 'temps';
  for (const s of SAISONS) { const b = el('button', '', svg(DESSINS[s]) + '<span>' + NOMS[s] + '</span>', $('tp-saisons')); b.dataset.s = s; b.onclick = () => { X.saison(s); vu = ''; marquer(); }; }
  const r = $('tp-regle');
  r.addEventListener('pointerdown', () => { tenu = true; });
  r.oninput = () => { cible = null; H = +r.value; reg().heure = H; vu = ''; marquer(); };
  const lacher = () => { if (tenu) { tenu = false; glisse = true; P.salir(); } };
  r.addEventListener('pointerup', lacher); r.addEventListener('pointercancel', lacher); r.addEventListener('change', () => { lacher(); P.salir(); });
  $('tp-fermer').onclick = X.fermer; $('tp-figer').onclick = () => X.figer(!etat().fige);
  if (G.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(X.fermer);
  /* le cadran : dans la barre s'il y a la place, sinon dans le menu */
  const b = el('button', '', '', null); b.id = 'ciel-btn'; b.setAttribute('aria-label', 'Le ciel : heure et saison'); b.onclick = () => (ouvert ? X.fermer() : X.ouvrir());
  const ranger = () => { if (innerWidth >= 1000) { if (!b.parentNode) $('haut').insertBefore(b, $('son')); } else b.remove(); vu = ''; marquer(); };
  ranger(); G.addEventListener('resize', ranger);
  const A = GR.atelier, feuille = A.ouvrirFeuille;
  A.ouvrirFeuille = (titre, remplir) => feuille(titre, (f) => { remplir(f); if (titre === 'Mes réseaux') { const q = el('button', 'gros', svg(nuitA(h24(H)) ? lune : soleil) + 'Le ciel : ' + texteHeure(h24(H)) + ', ' + NOMS[reg().saison].toLowerCase(), null); q.style.width = '100%'; q.style.marginBottom = '8px'; q.onclick = () => { A.fermerFeuille(); X.ouvrir(); }; f.insertBefore(q, f.firstChild); } });
  /* toucher la lucarne ouvre la même chose */
  let dep = null; const toile = $('gr-toile');
  toile.addEventListener('pointerdown', (e) => { dep = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
  toile.addEventListener('pointerup', (e) => { if (!dep || A.outil !== 'main' || e.timeStamp - dep.t > 450 || Math.hypot(e.clientX - dep.x, e.clientY - dep.y) > 10) return; dep = null; if (surLucarne(e.clientX, e.clientY)) X.ouvrir(); });
}
function surLucarne(px, py) {
  const Pc = GR.PIECE, W = Pc.lucarne, B = Pc.bornes, c = toile_(), r = V.rayon(px - c.left, py - c.top), o = r.o, v = r.d, den = v.x - v.y / B.pente; if (Math.abs(den) < 1e-6) return false;
  const t = (-B.x1 + (o.y - B.bas) / B.pente - o.x) / den, y = o.y + v.y * t, z = o.z + v.z * t; return t > 0 && y > W.y0 - 4 && y < W.y1 + 4 && z > W.z0 - 4 && z < W.z1 + 4;
}
const toile_ = () => $('gr-toile').getBoundingClientRect();

/* ───────── branchement ───────── */
X.brancher = function () {
  P = GR.page; M = P.M; R = P.R; V = P.V;
  H = h24(reg().heure == null ? 15 : reg().heure); affiche = H; etat(); hiver = reg().saison === 'hiver' ? 1 : 0;
  brut = V.regler.bind(V); uniformes();
  /* une carte, une annulation ou un autre module demande une heure ou une saison : on la rejoint en fondu, jamais d'un coup */
  V.regler = (o) => {
    if (o.saison && o.saison !== V.saison && !fondu) { changerSaison(o.saison, false); }
    if (o.heure != null) { const e = Math.min(h24(o.heure - H), h24(H - o.heure)); if (e > .05) { X.aller(o.heure); reg().heure = H; } }
  };
  brut({ heure: H, saison: reg().saison });
  panneau();
  V.chaqueImage.push((dt) => { if (P.fige) return; avancer(dt); dessinerChoses(dt); marquer(); });
};
const guette = setInterval(() => { const p = GR.page; if (p && p.ouvert && p.M && p.R && p.V && p.V.regler && GR.atelier) { clearInterval(guette); try { X.brancher(); } catch (e) { console.error(e); X.erreur = e; } } }, 200);
})(typeof window !== 'undefined' ? window : globalThis);
