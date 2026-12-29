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
let etat = lit('voyages:manette', { on: false, pas: true, fin: false, aimant: false, vu: false });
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
let guides = [], tGuides = 0;
/* l'aimant, pour tous les ateliers : le bord ou l'alignement d'une voisine à moins d'un demi-pas, sinon la grille ; tout passe par bouger() */
function aimanter(a, cote) {
  const p = etat.aimant && piece(a); if (!p) return;
  const P = pasDe(a), q = etat.fin ? P.fin : P.move, o = {};
  if (cote === 'd') {
    const L = rots(a), pas = etat.fin ? Math.max(1, P.rot / 5) : P.rot;
    for (const k of L) { const r = p['r' + k]; if (typeof r !== 'number') continue; const d = Math.round(r / pas) * pas - r; if (Math.abs(d) > 0.01) o['dr' + k] = d; }
  } else {
    const V = a.voisins ? a.voisins() || [] : [], autre = a.axes.prof ? 'z' : 'y', pris = [];
    for (const [k, t, k2, t2] of [['x', 'l', autre, 'p'], [autre, 'p', 'x', 'l']]) {
      if (!(k === 'x' ? a.axes.gd : a.axes.prof || a.axes.hb)) continue;
      let cible = null, ecart = q / 2 + 1e-6;
      for (const v of V) {
        const moi = p[t] || 0, lui = v[t] || 0;
        if (Math.abs(v[k2] - p[k2]) > ((p[t2] || 0) + (v[t2] || 0)) / 2 + 6 * q) continue;
        for (const c of [v[k], v[k] - (moi + lui) / 2, v[k] + (moi + lui) / 2]) if (Math.abs(c - p[k]) < ecart) { ecart = Math.abs(c - p[k]); cible = { c, v }; }
      }
      const c = cible ? cible.c : Math.round(p[k] / q) * q;
      if (Math.abs(c - p[k]) > 0.005) o['d' + k] = c - p[k];
      if (cible) pris.push([k, c, cible.v]);
    }
    guides = pris.map(([k, c, v]) => { const moi = Object.assign({}, p, { [k]: c }), lui = Object.assign({}, v, { [k]: c }); return [[moi.x, moi.y, moi.z], [lui.x, lui.y, lui.z]]; });
    tGuides = Date.now();
  }
  if (Object.keys(o).length && bouger(a, o) && M.vibrer) M.vibrer(0.25, 25);
  dessinerAide();
}
function unPas(a, cote, sx, sy) {
  const P = pasDe(a), q = etat.fin ? P.fin : P.move, qr = etat.fin ? Math.max(1, P.rot / 5) : P.rot;
  const o = ordre(a, cote, sx, sy, q, qr, true);
  if (!bouger(a, o)) return;
  aimanter(a, cote);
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
  else if (quoi === 'aimant') { etat.aimant = !etat.aimant; noter(); if (a.aimant) a.aimant.ecrire(etat.aimant); if (etat.aimant) aimanter(a, 'g'); }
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
  ['pas', 'Libre ou par pas', () => true], ['aimant', 'Aimant', () => true], ['fin', 'Fin', () => true],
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
/* une croix ne dessine que les directions que l'atelier sait faire */
function fleches(a, cote) {
  const X = a.axes, plein = (t) => '<path d="' + t + '"/>', trait = (t) => '<path class="mt-trait" d="' + t + '"/>';
  let s = '';
  if (cote === 'g') {
    if (X.gd) s += plein('M7 50l15-11v22zM93 50L78 61V39z');
    /* la profondeur : une petite flèche au loin, une grosse tout près, et les bords d'un chemin qui fuit */
    if (X.prof) s += plein('M50 11l6 9H44z') + plein('M50 95L31 74h38z') + trait('M36 68l7-42M64 68l-7-42');
    else if (X.hb) s += plein('M50 7l11 15H39zM50 93L39 78h22z');
  } else {
    if (X.hb) s += plein('M50 7l11 15H39zM50 93L39 78h22z') + trait('M50 22v12M50 78V66');
    if (rots(a).length) s += trait('M22 33C10 41 10 59 22 67M78 33c12 8 12 26 0 34') + plein('M30 72l-15 1 7-13zM70 72l15 1-7-13z');
  }
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/>' + s + '<circle class="mt-coeur" cx="50" cy="50" r="10"/></svg>';
}
const DESSINS = {
  valider: 'M5 13l4 4L19 7', annuler: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', copier: 'M9 9h11v11H9zM5 15H4V4h11v1',
  jeter: 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  pas: 'M3 20h5v-5h5v-5h5V5h3', libre: 'M3 16c4-10 7 4 10-4s5-6 8-3',
  aimant: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  fin: 'M3.500 8.500h17v7h-17zM7 8.500v3.500M10.300 8.500v2.300M13.700 8.500v2.300M17 8.500v3.500',
  prec: 'M15 5l-7 7 7 7', suiv: 'M9 5l7 7-7 7',
  cadrer: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  poser: 'M12 3v11M7 10l5 5 5-5M4 20h16', axe: 'M19 12a7 7 0 1 1-3-5.700M16 2v5h-5',
  disposer: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3'
};
const dessin = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + DESSINS[k] + '"/></svg>';
function etiquette(a, k) {
  const L = { valider: 'A', annuler: 'B', copier: 'X' };
  if (k === 'pas') return ['', etat.pas ? 'Par pas' : 'Libre', etat.pas ? 'pas' : 'libre'];
  if (k === 'axe') { const R = rots(a); return ['', 'Axe ' + R[axeRot % R.length], 'axe']; }
  const n = { valider: 'Valider', annuler: 'Annuler', copier: 'Copier', jeter: 'Jeter', aimant: 'Aimant', fin: 'Fin', prec: 'Pièce avant', suiv: 'Pièce après', cadrer: 'Cadrer', poser: 'Poser', disposer: 'Disposer' };
  return [L[k] || '', n[k], k];
}
function fabriquer(a, k) {
  const e = el('div', 'mt-el mt-' + k, racine); e.setAttribute('data-mt', k);
  if (k === 'croixG' || k === 'croixD') { e.innerHTML = fleches(a, k === 'croixG' ? 'g' : 'd'); croix(e, k === 'croixG' ? 'g' : 'd'); }
  else if (k === 'taille') { e.innerHTML = '<i></i><b>+</b><s>−</s>'; reglette(e); }
  else {
    const b = el('button', 'mt-bouton', e); b.type = 'button'; b.innerHTML = '<b></b><span></span>'; el('em', 'mt-nom', e);
    /* maintenir montre le nom, sans agir */
    let t = 0, long = false;
    b.addEventListener('pointerdown', () => { long = false; t = setTimeout(() => { long = true; e.classList.add('mt-dit'); }, 350); });
    const lever = () => { clearTimeout(t); setTimeout(() => e.classList.remove('mt-dit'), 900); };
    b.addEventListener('pointerup', lever); b.addEventListener('pointercancel', lever);
    b.addEventListener('click', () => { if (!long && !disposer && actif()) faire(actif(), k); long = false; });
  }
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
  const fin = (ev) => { if (ev.pointerId !== pid) return; pid = null; dir = null; e.removeAttribute('data-dir'); const a = actif(); if (a) aimanter(a, cote); };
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
  let fond = '';
  if (etat.aimant) {
    const P = pasDe(a), q = etat.fin ? P.fin : P.move, prof = a.axes.prof, y0 = p.sol || 0;
    const pt = (u, v) => (prof ? a.projeter(u, y0, v) : a.projeter(u, v, p.z));
    const cx = Math.round(p.x / q) * q, cv = Math.round((prof ? p.z : p.y) / q) * q, o = pt(cx, cv), o1 = pt(cx + q, cv);
    const g1 = o && o1 ? Math.hypot(o1[0] - o[0], o1[1] - o[1]) : 20, m = g1 < 12 ? Math.ceil(12 / Math.max(1, g1)) : 1, r = q * m;
    let t = '';
    for (let i = -3; i <= 3; i++) for (const [A, B] of [[pt(cx + i * r, cv - 3 * r), pt(cx + i * r, cv + 3 * r)], [pt(cx - 3 * r, cv + i * r), pt(cx + 3 * r, cv + i * r)]]) if (A && B) t += 'M' + A[0] + ' ' + A[1] + 'L' + B[0] + ' ' + B[1];
    fond += '<path class="mt-grille" d="' + t + '"/>';
    if (Date.now() - tGuides < 1500) for (const [u, v] of guides) { const A = a.projeter(...u), B = a.projeter(...v); if (A && B) fond += '<line class="mt-guide" x1="' + A[0] + '" y1="' + A[1] + '" x2="' + B[0] + '" y2="' + B[1] + '"/>'; }
  }
  svg.innerHTML = fond + '<ellipse cx="' + bas[0] + '" cy="' + bas[1] + '" rx="16" ry="6"/>' + '<line x1="' + haut[0] + '" y1="' + haut[1] + '" x2="' + bas[0] + '" y2="' + bas[1] + '"/>' +
    (texte ? '<text x="' + (haut[0] + 18) + '" y="' + (haut[1] - 16) + '">' + texte + '</text>' : '');
}

/* ───────── montrer ou cacher ───────── */
let signature = '', finNoms = 0;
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
  /* les noms : en disposant, et les quinze premières secondes de la première fois */
  if (!etat.vu) { etat.vu = true; noter(); finNoms = Date.now() + 15000; }
  racine.classList.toggle('mt-noms', disposer || Date.now() < finNoms);
  for (const e of racine.querySelectorAll('.mt-el')) {
    const k = e.getAttribute('data-mt'), b = e.querySelector('.mt-bouton');
    if (b) {
      const [t, n, ic] = etiquette(a, k); b.firstChild.textContent = t; if (b._ic !== ic) { b._ic = ic; b.lastChild.innerHTML = dessin(ic); } e.querySelector('.mt-nom').textContent = n; b.setAttribute('aria-label', n);
      b.classList.toggle('mt-actif', (k === 'fin' && etat.fin) || (k === 'pas' && etat.pas) || (k === 'aimant' && etat.aimant));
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
let avaitG = false, avaitD = false;
M.atelierManette = (a, c) => {
  if (racine) dessiner();
  if (c.presse('A') && a.valider) a.valider();
  if (c.presse('B')) { if (a.annuler) a.annuler(); else c.revenir(); }
  if (c.presse('X') && a.copier) a.copier();
  if (c.presse('LB') && a.voisine) a.voisine(-1);
  if (c.presse('RB') && a.voisine) a.voisine(1);
  if (c.presse('Y') && a.poser) a.poser();
  const fin = etat.fin; etat.fin = fin || c.v.LT > 0.3;
  const gauche = !!(c.g[0] || c.g[1]), droite = c.v.RT <= 0.12 && !!(c.d[0] || c.d[1]);
  if (avaitG && !gauche) aimanter(a, 'g');
  if (avaitD && !droite) aimanter(a, 'd');
  avaitG = gauche; avaitD = droite;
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
