/* La manette virtuelle des ateliers (poser de petites pièces avec précision). Contrat : CONTRAT.md § 1 ; mode d'emploi : NOTES.md.
   Chargée après manette.js et avant le xx-menu.js du module (elle enveloppe MENU.creer pour ajouter son bouton à bas()). */
(function (g) {
'use strict';
const d = g.document, M = g.MANETTE = g.MANETTE || {};
if (!d || M.atelier) return;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const lit = (k, def) => { try { const v = JSON.parse(g.localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } };
const garde = (k, v) => { try { g.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } };
const el = (tag, cls, parent, texte) => { const e = d.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };

const ateliers = [];
let etat = lit('voyages:manette', { on: false, pas: true, fin: false });
const noter = () => garde('voyages:manette', etat);
let racine = null, svg = null, disposer = false, seulementIci = false, choisiMep = null, compte = null, tCompte = 0, axeRot = 0;

const actif = () => ateliers.find((a) => { try { return a.actif(); } catch (e) { return false; } }) || null;
const piece = (a) => { try { return a ? a.choisie() : null; } catch (e) { console.warn(e); return null; } };
M.atelierActif = () => { const a = actif(); return a && piece(a) ? a : null; };
M.atelier = (spec) => { ateliers.push(spec); veiller(); return spec; };
M.rafraichir = () => dessiner();

/* ───────── déplacer ───────── */
const pasDe = (a) => Object.assign({ move: 0.5, fin: 0.1, rot: 15, taille: 0.1 }, a.pas);
const rots = (a) => (a.axes.rot ? [].concat(a.axes.rot) : []);
/* (sx, sy) de l'écran → déplacement au sol, selon la vue ; sy vers le haut éloigne */
function sol(a, sx, sy, droit) {
  const r = a.repere ? a.repere() : { droite: [1, 0], fond: [0, -1] };
  let x = r.droite[0] * sx - r.fond[0] * sy, z = r.droite[1] * sx - r.fond[1] * sy;
  if (droit) { if (Math.abs(x) >= Math.abs(z)) { x = Math.sign(x) * Math.hypot(sx, sy); z = 0; } else { z = Math.sign(z) * Math.hypot(sx, sy); x = 0; } }
  return { dx: x, dz: z };
}
/* geste : { cote: 'g'|'d', sx, sy } unitaire ; q : quantité en unités (déplacement) */
function ordre(a, cote, sx, sy, q, qrot, droit) {
  const o = {}, X = a.axes;
  if (cote === 'g') {
    if (X.prof) { const s = sol(a, X.gd ? sx : 0, sy, droit); o.dx = s.dx * q; o.dz = s.dz * q; }
    else { if (X.gd) o.dx = sx * q; if (X.hb) o.dy = -sy * q; }
  } else {
    if (sy && X.hb) o.dy = -sy * q;
    const L = rots(a); if (sx && L.length) o['dr' + L[axeRot % L.length]] = sx * qrot;
  }
  return o;
}
function bouger(a, o) {
  if (!Object.values(o).some((v) => v)) return false;
  const r = a.bouger(o);
  if (r === 'aimant') M.vibrer && M.vibrer(0.25, 25);
  return r !== false;
}
/* « 3 pas », « 45° » : ce qu'on vient de faire */
function compter(quoi, n, unite) {
  if (!compte || compte.quoi !== quoi || Date.now() - tCompte > 1500) compte = { quoi, n: 0, unite };
  compte.n += n; tCompte = Date.now();
  dessinerAide();
}
function unPas(a, cote, sx, sy) {
  const P = pasDe(a), q = etat.fin ? P.fin : P.move, qr = etat.fin ? Math.max(1, P.rot / 5) : P.rot;
  const o = ordre(a, cote, sx, sy, q, qr, true);
  if (!bouger(a, o)) return;
  if (cote === 'd' && sx && rots(a).length) compter('rot', sx * qr, '°'); else compter(cote + (Math.abs(sx) > Math.abs(sy) ? 'x' : 'y'), sx + sy > 0 ? 1 : -1, 'pas');
}
/* mouvement continu, v ∈ 0..1 */
function glisse(a, cote, sx, sy, v, dt) {
  const vit = (a.vitesse || 2) * (etat.fin ? 0.2 : 1) * v;
  bouger(a, ordre(a, cote, sx, sy, vit * dt, 90 * (etat.fin ? 0.2 : 1) * v * dt, false));
}

/* ───────── les commandes (nommées comme dans la disposition) ───────── */
function faire(a, quoi) {
  if (quoi === 'jeter') { a.jeter(); rendre(); }
  else if (quoi === 'pas') { etat.pas = !etat.pas; noter(); }
  else if (quoi === 'fin') { etat.fin = !etat.fin; noter(); }
  else if (quoi === 'aimant') a.aimant.ecrire(!a.aimant.lire());
  else if (quoi === 'prec') a.voisine(-1);
  else if (quoi === 'suiv') a.voisine(1);
  else if (quoi === 'axe') { axeRot++; }
  else if (quoi === 'disposer') { disposer = true; choisiMep = null; dessiner(); panneau(); return; }
  else a[quoi]();
  dessiner();
}
let bRendre = null;
function rendre() {
  const a = actif(); if (!a || !a.annuler) return;
  if (bRendre) bRendre.remove();
  const b = bRendre = el('button', 'mt-rendre', d.body, 'Rendre la pièce'); b.type = 'button';
  b.onclick = () => { a.annuler(); b.remove(); dessiner(); };
  setTimeout(() => b.remove(), 5000);
}

/* ───────── les éléments et leurs places (centre en fraction d'écran, échelle, opacité, caché) ───────── */
const ELEMENTS = [
  ['croixG', 'Croix : à plat', (a) => a.axes.gd || a.axes.prof],
  ['croixD', 'Croix : haut et rotation', (a) => a.axes.hb || rots(a).length],
  ['taille', 'Taille', (a) => !!a.axes.taille],
  ['valider', 'Valider', (a) => !!a.valider], ['annuler', 'Annuler', (a) => !!a.annuler], ['copier', 'Copier', (a) => !!a.copier], ['jeter', 'Jeter', (a) => !!a.jeter],
  ['pas', 'Libre ou par pas', () => true], ['aimant', 'Aimant', (a) => !!a.aimant], ['fin', 'Fin', () => true],
  ['prec', 'Pièce précédente', (a) => !!a.voisine], ['suiv', 'Pièce suivante', (a) => !!a.voisine],
  ['cadrer', 'Cadrer', (a) => !!a.cadrer], ['poser', 'Poser', (a) => !!a.poser], ['axe', 'Axe de rotation', (a) => rots(a).length > 1],
  ['disposer', 'Disposer', () => true]
];
const P = (x, y, s, o) => ({ x, y, s: s || 1, o: o || 0.92 });
const MODELES = {
  compacte: { croixG: P(0.09, 0.66), croixD: P(0.91, 0.66), taille: P(0.975, 0.36), valider: P(0.77, 0.73), annuler: P(0.77, 0.56), copier: P(0.73, 0.88), jeter: P(0.66, 0.88), pas: P(0.22, 0.88), aimant: P(0.29, 0.88), fin: P(0.36, 0.88), prec: P(0.22, 0.54), suiv: P(0.22, 0.71), cadrer: P(0.43, 0.88), poser: P(0.50, 0.88), axe: P(0.57, 0.88), disposer: P(0.5, 0.12, 0.8, 0.6) },
  large: { croixG: P(0.12, 0.6, 1.35), croixD: P(0.88, 0.6, 1.35), taille: P(0.97, 0.3, 1.2), valider: P(0.73, 0.76, 1.3), annuler: P(0.73, 0.57, 1.2), copier: P(0.69, 0.89, 1.1), jeter: P(0.61, 0.89, 1.1), pas: P(0.27, 0.89, 1.1), aimant: P(0.35, 0.89, 1.1), fin: P(0.43, 0.89, 1.1), prec: P(0.27, 0.57, 1.1), suiv: P(0.27, 0.73, 1.1), cadrer: P(0.51, 0.89, 1.1), poser: P(0.53, 0.77, 1.1), axe: P(0.45, 0.77, 1.1), disposer: P(0.5, 0.12, 0.9, 0.6) },
  unemain: { croixD: P(0.91, 0.45), croixG: P(0.91, 0.74), taille: P(0.79, 0.34), valider: P(0.79, 0.86), annuler: P(0.79, 0.72), copier: P(0.79, 0.59), jeter: P(0.72, 0.59), pas: P(0.72, 0.86), aimant: P(0.65, 0.86), fin: P(0.72, 0.72), prec: P(0.65, 0.72), suiv: P(0.58, 0.72), cadrer: P(0.58, 0.86), poser: P(0.51, 0.86), axe: P(0.65, 0.59), disposer: P(0.5, 0.12, 0.8, 0.6) }
};
const format = () => (Math.min(g.innerWidth, g.innerHeight) < 600 ? 'tel' : 'tab');
function disposition() {
  const a = actif(), F = format(), tout = lit('voyages:manette:places', {});
  const ici = a && tout[F + ':' + a.id];
  seulementIci = !!ici;
  const base = JSON.parse(JSON.stringify(MODELES[F === 'tel' ? 'compacte' : 'large']));
  return Object.assign(base, ici || tout[F] || {});
}
let places = null;
function enregistrer() {
  const a = actif(), F = format(), tout = lit('voyages:manette:places', {});
  if (seulementIci && a) tout[F + ':' + a.id] = places; else { tout[F] = places; if (a) delete tout[F + ':' + a.id]; }
  garde('voyages:manette:places', tout);
}
function gaucher() { for (const k in places) places[k].x = 1 - places[k].x; }

/* ───────── dessiner ───────── */
const FLECHES = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><path d="M50 7l11 15H39zM50 93L39 78h22zM7 50l15-11v22zM93 50L78 61V39z"/><circle class="mt-coeur" cx="50" cy="50" r="12"/></svg>';
function etiquette(a, k) {
  if (k === 'valider') return ['A', 'Valider']; if (k === 'annuler') return ['B', 'Annuler']; if (k === 'copier') return ['X', 'Copier'];
  if (k === 'jeter') return ['', 'Jeter']; if (k === 'pas') return ['', etat.pas ? 'Par pas' : 'Libre']; if (k === 'aimant') return ['', 'Aimant'];
  if (k === 'fin') return ['', 'Fin']; if (k === 'prec') return ['‹', 'Pièce']; if (k === 'suiv') return ['›', 'Pièce'];
  if (k === 'cadrer') return ['', 'Cadrer']; if (k === 'poser') return ['', 'Poser']; if (k === 'axe') { const L = rots(a); return ['', 'Axe ' + L[axeRot % L.length]]; }
  return ['', 'Disposer'];
}
function fabriquer(a, k) {
  const e = el('div', 'mt-el mt-' + k, racine); e.setAttribute('data-mt', k);
  if (k === 'croixG' || k === 'croixD') { e.innerHTML = FLECHES; croix(e, k === 'croixG' ? 'g' : 'd'); }
  else if (k === 'taille') { e.innerHTML = '<i></i><b>+</b><s>−</s>'; reglette(e); }
  else { const b = el('button', 'mt-bouton', e); b.type = 'button'; b.innerHTML = '<b></b><span></span>'; b.addEventListener('click', () => { if (!disposer && actif()) faire(actif(), k); }); }
  mise(e, k);
  return e;
}
function marges() {
  const s = d.documentElement.style, n = (c) => parseFloat(s.getPropertyValue('--mn-' + c)) || 0, m = { h: n('haut'), b: n('bas'), g: n('gauche'), d: n('droite') };
  /* les panneaux de l'atelier lui-même (palette, barre de la pièce) : on reste à côté */
  const a = actif(); for (const q of (a && a.eviter) || []) for (const e of d.querySelectorAll(q)) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.width > g.innerWidth * 0.5) m.b = Math.max(m.b, g.innerHeight - r.top); else if (r.left > g.innerWidth / 2) m.d = Math.max(m.d, g.innerWidth - r.left); else if (r.right < g.innerWidth / 2) m.g = Math.max(m.g, r.right);
  }
  return m;
}
/* à sa place, sans passer sous un menu ouvert ni sur les deux ronds */
function placer(e, k) {
  const p = places[k]; e.style.setProperty('--mt-s', p.s); e.style.opacity = p.c ? (disposer ? 0.28 : 0) : p.o; e.hidden = !!p.c && !disposer;
  const m = marges(), W = g.innerWidth, H = g.innerHeight, serre = W - m.g - m.d < 700 || H - m.b - m.h < 360;
  e.style.setProperty('--mt-u', serre ? '40px' : '');
  /* quand des panneaux prennent la place, la disposition se resserre dans ce qui reste */
  const w = e.offsetWidth / 2, h = e.offsetHeight / 2;
  let x = borne(m.g + p.x * (W - m.g - m.d), m.g + w + 4, W - m.d - w - 4), y = borne(m.h + p.y * (H - m.h - m.b), m.h + h + 4, H - m.b - h - 4);
  const R = 76, gch = d.querySelector('.mn.mn-gaucher'), coins = gch ? [[0, 0], [W, H]] : [[W, 0], [0, H]];
  for (const [cx, cy] of coins) if (Math.abs(x - cx) < R + w && Math.abs(y - cy) < R + h) y = cy ? H - R - h - 2 : R + h + 2;
  e.style.left = x + 'px'; e.style.top = y + 'px';
}
function croix(e, cote) {
  let pid = null, dir = null, depart = 0, dernierPas = 0, image = 0, avant = 0;
  const viser = (ev) => {
    const r = e.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 2 - 1, y = (ev.clientY - r.top) / r.height * 2 - 1, l = Math.hypot(x, y);
    if (l < 0.12) return (dir = null);
    const droit = Math.abs(x) >= Math.abs(y);
    dir = { sx: droit ? Math.sign(x) : 0, sy: droit ? 0 : Math.sign(y), x: x / Math.max(1, l), y: y / Math.max(1, l), v: borne(l, 0.25, 1) };
    e.setAttribute('data-dir', droit ? (x > 0 ? 'droite' : 'gauche') : y > 0 ? 'bas' : 'haut');
    return dir;
  };
  const tour = (t) => {
    image = 0; if (pid == null) return;
    const a = actif(), dt = Math.min(0.05, (t - avant) / 1000); avant = t;
    const tenu = t - depart - 320;
    if (a && dir && tenu > 0) {
      const elan = Math.min(1, 0.3 + tenu / 1400);
      if (etat.pas) { if (t - dernierPas > (340 - 250 * elan) / Math.max(0.5, dir.v)) { dernierPas = t; unPas(a, cote, dir.sx, dir.sy); } }
      else glisse(a, cote, dir.sx ? Math.sign(dir.sx) : 0, dir.sy ? Math.sign(dir.sy) : 0, dir.v * elan, dt);
      dessinerAide();
    }
    image = g.requestAnimationFrame(tour);
  };
  e.addEventListener('pointerdown', (ev) => {
    if (disposer || pid != null) return; pid = ev.pointerId; try { e.setPointerCapture(pid); } catch (x) { /* */ }
    depart = avant = dernierPas = performance.now();
    const a = actif(); if (viser(ev) && a) unPas(a, cote, dir.sx, dir.sy);
    if (!image) image = g.requestAnimationFrame(tour);
  });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerId === pid) viser(ev); });
  const fin = (ev) => { if (ev.pointerId !== pid) return; pid = null; dir = null; e.removeAttribute('data-dir'); };
  e.addEventListener('pointerup', fin); e.addEventListener('pointercancel', fin); e.addEventListener('lostpointercapture', fin);
}
function reglette(e) {
  let pid = null, y0 = 0;
  const tirer = (crans) => {
    const a = actif(); if (!a || !crans) return;
    const P = pasDe(a), q = P.taille * (etat.fin ? 0.2 : 1);
    if (bouger(a, { taille: crans * q })) compter('taille', crans, 'crans');
  };
  e.addEventListener('pointerdown', (ev) => {
    if (disposer || pid != null) return; pid = ev.pointerId; y0 = ev.clientY; try { e.setPointerCapture(pid); } catch (x) { /* */ }
    const r = e.getBoundingClientRect(), y = (ev.clientY - r.top) / r.height; if (y < 0.24) tirer(1); else if (y > 0.76) tirer(-1);
  });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerId !== pid) return; const n = Math.trunc((y0 - ev.clientY) / 16); if (n) { y0 -= n * 16; tirer(n); } });
  const fin = (ev) => { if (ev.pointerId === pid) pid = null; };
  e.addEventListener('pointerup', fin); e.addEventListener('pointercancel', fin);
}

/* ───────── disposer : déplacer au doigt, pincer ou tirer la poignée, transparence, cacher ───────── */
function mise(e, k) {
  const doigts = new Map(); let l0 = 0, s0 = 1, poignee = false;
  e.addEventListener('pointerdown', (ev) => {
    if (!disposer) return; ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* */ }
    choisiMep = k; doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const r = e.getBoundingClientRect();
    poignee = doigts.size === 1 && ev.clientX > r.right - 26 && ev.clientY > r.bottom - 26;
    if (poignee) { l0 = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)); s0 = places[k].s; }
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; l0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; s0 = places[k].s; }
    for (const q of racine.querySelectorAll('.mt-el')) q.classList.toggle('mt-pris', q === e);
    panneau();
  }, true);
  e.addEventListener('pointermove', (ev) => {
    const p = doigts.get(ev.pointerId); if (!disposer || !p) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY;
    const q = places[k];
    if (doigts.size === 2) { const [a, b] = [...doigts.values()]; q.s = borne(s0 * Math.hypot(a.x - b.x, a.y - b.y) / l0, 0.6, 2.2); }
    else if (poignee) { const r = e.getBoundingClientRect(); q.s = borne(s0 * Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)) / l0, 0.6, 2.2); }
    else { const m = marges(); q.x = borne((e.offsetLeft + dx - m.g) / (g.innerWidth - m.g - m.d), 0, 1); q.y = borne((e.offsetTop + dy - m.h) / (g.innerHeight - m.h - m.b), 0, 1); }
    placer(e, k);
  });
  const fin = (ev) => { if (doigts.delete(ev.pointerId) && !doigts.size) enregistrer(); };
  e.addEventListener('pointerup', fin); e.addEventListener('pointercancel', fin);
}
let pan = null;
function panneau() {
  if (pan) pan.remove(); pan = null; if (!disposer || !racine) return;
  pan = el('div', 'mt-panneau', racine);
  const bt = (texte, f, parent, ici) => { const b = el('button', ici ? 'mt-ici' : '', parent || pan, texte); b.type = 'button'; b.onclick = () => { f(); }; return b; };
  const redire = () => { enregistrer(); for (const e of racine.querySelectorAll('.mt-el')) placer(e, e.getAttribute('data-mt')); panneau(); };
  const q = choisiMep && places[choisiMep];
  el('b', '', pan, q ? (ELEMENTS.find((x) => x[0] === choisiMep) || [])[1] : 'Touche un élément, puis glisse-le');
  if (q) {
    const l = el('div', 'mt-ligne', pan);
    bt('Plus petit', () => { q.s = borne(q.s - 0.1, 0.6, 2.2); redire(); }, l); bt('Plus grand', () => { q.s = borne(q.s + 0.1, 0.6, 2.2); redire(); }, l);
    const r = el('input', '', l); r.type = 'range'; r.min = 0.2; r.max = 1; r.step = 0.05; r.value = q.o; r.setAttribute('aria-label', 'Transparence');
    r.oninput = () => { q.o = +r.value; enregistrer(); const e = racine.querySelector('[data-mt="' + choisiMep + '"]'); if (e) placer(e, choisiMep); };
    if (choisiMep !== 'disposer') bt(q.c ? 'Montrer' : 'Cacher', () => { q.c = !q.c; redire(); }, l);
  }
  const l2 = el('div', 'mt-ligne', pan);
  for (const [k, n] of [['compacte', 'Compacte'], ['large', 'Large'], ['unemain', 'Une main']]) bt(n, () => { places = JSON.parse(JSON.stringify(MODELES[k])); redire(); }, l2);
  bt('Gaucher', () => { gaucher(); redire(); }, l2);
  bt('Remettre', () => { places = JSON.parse(JSON.stringify(MODELES[format() === 'tel' ? 'compacte' : 'large'])); redire(); }, l2);
  bt('Seulement ici', () => { seulementIci = !seulementIci; redire(); }, l2, seulementIci);
  bt('Terminé', () => { disposer = false; choisiMep = null; redire(); dessiner(); }, l2, true);
}

/* ───────── l'aide visuelle : trait jusqu'au sol, ombre, valeur ───────── */
function dessinerAide() {
  const a = actif(), p = piece(a);
  if (!svg || !a || !p || !a.projeter) { if (svg) svg.style.display = 'none'; return; }
  const haut = a.projeter(p.x, p.y, p.z), bas = a.projeter(p.x, p.sol || 0, p.z);
  if (!haut || !bas) { svg.style.display = 'none'; return; }
  svg.style.display = 'block';
  const texte = compte && Date.now() - tCompte < 1500 ? Math.abs(Math.round(compte.n * 10) / 10) + (compte.unite === '°' ? '°' : ' ' + (compte.unite === 'crans' && Math.abs(compte.n) < 2 ? 'cran' : compte.unite)) : '';
  svg.innerHTML = '<ellipse cx="' + bas[0] + '" cy="' + bas[1] + '" rx="16" ry="6"/>' + '<line x1="' + haut[0] + '" y1="' + haut[1] + '" x2="' + bas[0] + '" y2="' + bas[1] + '"/>' +
    (texte ? '<text x="' + (haut[0] + 18) + '" y="' + (haut[1] - 16) + '">' + texte + '</text>' : '');
}

/* ───────── montrer ou cacher ───────── */
let signature = '';
const aMontrer = () => { const a = actif(); if (!a || !etat.on || d.documentElement.classList.contains('mt-manette')) return null; if (d.querySelector('.mn .mn-feuille')) return null; return disposer || piece(a) ? a : null; };
function dessiner() {
  const a = aMontrer();
  if (d.body) d.body.classList.toggle('mt-ouverte', !!a);
  if (!a) { if (racine) { racine.remove(); racine = null; svg = null; pan = null; signature = ''; disposer = false; } return; }
  const liste = ELEMENTS.filter((x) => x[2](a)).map((x) => x[0]), sig = a.id + ':' + liste.join() + ':' + format();
  if (!racine || sig !== signature) {
    if (racine) racine.remove();
    signature = sig; pan = null;
    racine = el('div', 'mt-manettes', d.body); racine.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'wheel', 'click']) racine.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    svg = d.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'mt-repere'); racine.appendChild(svg);
    places = disposition();
    for (const k of liste) fabriquer(a, k);
    /* la peau du module */
    const mn = d.querySelector('.mn'); if (mn) for (const k of ['accent', 'fond', 'trait', 'sur']) { const v = mn.style.getPropertyValue('--mn-' + k); if (v) racine.style.setProperty('--mn-' + k, v); }
  }
  if (disposer && !pan) panneau();
  racine.classList.toggle('mt-mep', disposer);
  for (const e of racine.querySelectorAll('.mt-el')) {
    const k = e.getAttribute('data-mt'), b = e.querySelector('.mt-bouton');
    if (b) {
      const [t, n] = etiquette(a, k); b.firstChild.textContent = t; b.lastChild.textContent = n; b.setAttribute('aria-label', n);
      b.classList.toggle('mt-actif', (k === 'fin' && etat.fin) || (k === 'pas' && etat.pas) || (k === 'aimant' && !!a.aimant.lire()));
    }
    placer(e, k);
  }
  dessinerAide();
}
let horloge = 0;
function veiller() {
  const veut = etat.on && ateliers.length && !d.hidden;
  if (veut && !horloge) horloge = g.setInterval(dessiner, 250);
  if (!veut && horloge) { g.clearInterval(horloge); horloge = 0; }
}
d.addEventListener('visibilitychange', veiller);
g.addEventListener('resize', () => { signature = ''; dessiner(); });
M.virtuelle = { montrer: (v) => { etat.on = !!v; noter(); veiller(); dessiner(); }, on: () => etat.on };

/* le bouton « Manette » de la rangée du bas */
if (g.MENU) {
  g.MENU.icone('mt-manette', '<path d="M7 7.5h10a5 5 0 0 1 4.9 6l-.6 3a2 2 0 0 1-3.4 1L15.500 15h-7l-2.400 2.500a2 2 0 0 1-3.400-1l-.6-3A5 5 0 0 1 7 7.500zM7 9.500v4M5 11.500h4M15.500 10.500v.200M17.500 12.500v.200"/>');
  const creer = g.MENU.creer;
  g.MENU.creer = function (cfg) {
    const avant = cfg.bas;
    cfg.bas = () => {
      const l = (typeof avant === 'function' ? avant() : avant) || [];
      return actif() ? l.concat({ id: 'manette', nom: 'Manette', icone: 'mt-manette', type: 'bascule', lire: () => etat.on, ecrire: M.virtuelle.montrer }) : l;
    };
    return creer.apply(this, arguments);
  };
}

/* ───────── la vraie manette dans un atelier (appelée par manette.js, une fois par image) ───────── */
let repete = 0, prochain = 0;
M.atelierManette = (a, c) => {
  if (racine) dessiner();
  if (c.presse('A') && a.valider) a.valider();
  if (c.presse('B')) { if (a.annuler) a.annuler(); else c.revenir(); }
  if (c.presse('X') && a.copier) a.copier();
  if (c.presse('LB') && a.voisine) a.voisine(-1);
  if (c.presse('RB') && a.voisine) a.voisine(1);
  if (c.presse('Y') && a.poser) a.poser();
  const fin = etat.fin; etat.fin = fin || c.v.LT > 0.3;
  for (const [k, sx, sy] of [['gauche', -1, 0], ['droite', 1, 0], ['haut', 0, -1], ['bas', 0, 1]]) if (c.presse(k)) unPas(a, 'g', sx, sy);
  const [gx, gy] = c.g;
  if (gx || gy) {
    if (a.axes.prof) { const s = sol(a, a.axes.gd ? gx : 0, gy, false), q = (a.vitesse || 2) * (etat.fin ? 0.2 : 1) * c.dt; bouger(a, { dx: s.dx * q, dz: s.dz * q }); }
    else glisse(a, 'g', gx, gy, 1, c.dt);
  }
  if (c.v.RT > 0.12) c.vue(c.d, c.dt);
  else { c.vue([0, 0], c.dt); const [x, y] = c.d; if (x || y) glisse(a, 'd', Math.abs(x) > Math.abs(y) ? x : 0, Math.abs(x) > Math.abs(y) ? 0 : y, 1, c.dt); }
  etat.fin = fin;
};
})(typeof window !== 'undefined' ? window : globalThis);
