/* La Compagnie du Grenier · la coquille : ouverture, boucle, sauvegardes, dessins, petites bulles, boutons du haut.
   GR.page = { M, R, V } une fois ouverte. L'atelier (outils et gestes) est dans gr-atelier.js. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, P = GR.page = {}, d = G.document;
const $ = P.$ = (id) => d.getElementById(id);
const el = P.el = (balise, cl, html, parent) => { const e = d.createElement(balise); if (cl) e.className = cl; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const borne = P.borne = (v, a, b) => v < a ? a : v > b ? b : v;
P.hasard = (L) => L[Math.floor(Math.random() * L.length)];

/* ───────── dessins (traits francs, mêmes partout) ───────── */
const D = {
  main: '<path d="M14 40V20a4 4 0 0 1 8 0v10V10a4 4 0 0 1 8 0v20V13a4 4 0 0 1 8 0v20-13a3.5 3.5 0 0 1 7 0v18c0 9-6 14-15 14-8 0-11-3-16-10l-8-11c-2-4 3-7 6-3z" fill="#ffd9a8"/>',
  voie: '<path d="M10 44C10 22 28 30 30 4M24 46C26 30 42 34 44 6" fill="none"/><path d="M8 34l17 4M13 26l16 7M24 19l17 6M29 9l15 3" stroke="#b5622e"/>',
  terrain: '<path d="M4 40c8-18 14-18 20-6 5-10 12-10 20 6z" fill="#77c857"/><path d="M30 6l10 8-9 3-8-6z" fill="#9fb4c4"/><path d="M27 13L14 26" />',
  poser: '<path d="M6 20h36v22H6z" fill="#e0913f"/><path d="M6 20l6-8h24l6 8" fill="#f4b366"/><circle cx="16" cy="12" r="6" fill="#e2463b"/><path d="M24 14l7-10 7 10z" fill="#3f8fd8"/><path d="M19 27h10" />',
  train: '<path d="M6 30h30V20H22V9H8v21z" fill="#e2463b"/><path d="M29 20v-8h6v8" fill="#33465a"/><path d="M36 24l8 6v4H6v-4" fill="#f2c14e"/><circle cx="13" cy="37" r="6" fill="#33465a"/><circle cx="31" cy="37" r="6" fill="#33465a"/><path d="M11 14h7v6h-7z" fill="#bfe6ff"/>',
  gomme: '<path d="M8 32L28 8l14 12-20 22H16z" fill="#ff9db1"/><path d="M8 32l8 10h6l5-6-13-11z" fill="#8fd0ff"/><path d="M16 42h28"/>',
  annuler: '<path d="M18 10L8 20l10 10M9 20h20c9 0 13 6 13 11s-4 11-12 11h-8" fill="none"/>',
  refaire: '<path d="M30 10l10 10-10 10M39 20H19c-9 0-13 6-13 11s4 11 12 11h8" fill="none"/>',
  nimporte: '<path d="M24 3l5 11 11-6-3 12 9 5-10 6 5 12-12-5-5 9-4-10-13 4 7-11-10-8 12-2-2-13 9 7z" fill="#ffd23c"/><path d="M24 17v10M24 33v1" stroke-width="5"/>',
  grue: '<path d="M12 44V8h28M12 8l10 10M12 18L22 8M34 8v18" fill="none"/><path d="M34 26c5 0 6 8 0 8s-5-3-5-3" fill="none"/><path d="M5 44h18" />',
  son: '<path d="M8 19h8l11-9v28l-11-9H8z" fill="#ffd9a8"/><path d="M33 16c5 4 5 12 0 16M38 11c9 7 9 19 0 26" fill="none"/>',
  muet: '<path d="M8 19h8l11-9v28l-11-9H8z" fill="#ffd9a8"/><path d="M32 18l12 12M44 18L32 30"/>',
  plein: '<path d="M8 18V8h10M30 8h10v10M40 30v10H30M18 40H8V30" fill="none"/>',
  menu: '<path d="M9 13h30M9 24h30M9 35h30" fill="none" stroke-width="5"/>',
  carte: '<path d="M8 8h32v32H8z" fill="#fff4da"/><path d="M14 18h14l-4-4M34 30H20l4 4" fill="none"/>',
  boulier: '<path d="M8 6v36M40 6v36M8 14h32M8 24h32M8 34h32" fill="none"/><circle cx="17" cy="14" r="4" fill="#e2463b"/><circle cx="28" cy="24" r="4" fill="#3f8fd8"/><circle cx="21" cy="34" r="4" fill="#f2c14e"/>',
  fermer: '<path d="M13 13l22 22M35 13L13 35" fill="none" stroke-width="5"/>',
  tourner: '<path d="M38 24a14 14 0 1 1-6-11.5" fill="none"/><path d="M31 3l3 11-11 2" fill="none"/>',
  copier: '<path d="M8 8h22v22H8z" fill="#bfe6ff"/><path d="M18 18h22v22H18z" fill="#fff4da"/>',
  ranger: '<path d="M8 20h32v20H8z" fill="#e0913f"/><path d="M24 4v24M16 20l8 9 8-9" fill="none"/>',
  oeil: '<path d="M4 24c10-17 30-17 40 0-10 17-30 17-40 0z" fill="#fff"/><circle cx="24" cy="24" r="7" fill="#33465a"/>',
  sifflet: '<path d="M6 24h22v-8h14v10a12 12 0 0 1-23 5H6z" fill="#f2c14e"/><path d="M28 10V4M36 11l4-6M20 11l-4-6" />',
  frein: '<circle cx="24" cy="24" r="18" fill="#e2463b"/><path d="M15 24h18" stroke="#fff" stroke-width="7"/>',
  monter: '<path d="M4 40c10-4 12-24 20-24s10 20 20 24z" fill="#77c857"/><path d="M24 12V2M18 7l6-6 6 6" fill="none"/>',
  creuser: '<path d="M4 16h10c4 0 4 22 10 22s6-22 10-22h10v28H4z" fill="#c58a52"/><path d="M24 4v18M18 16l6 7 6-7" fill="none"/>',
  lisser: '<path d="M4 34c8-10 14 6 20-4s14-6 20-4v16H4z" fill="#77c857"/><path d="M10 14h28" />',
  aplatir: '<path d="M4 30h40v14H4z" fill="#c58a52"/><path d="M14 6h20v10H14zM24 16v12" fill="#9fb4c4"/>',
  riviere: '<path d="M16 3c-6 14 18 16 8 28-5 6-6 10-4 14h16c-6-10 14-14 2-26-7-7-6-10-4-16z" fill="#4fc0ee"/>',
  lac: '<path d="M5 28c0-12 14-8 20-12s20 2 18 14-16 14-24 10-14-2-14-12z" fill="#4fc0ee"/><path d="M15 30h10M27 24h8" stroke="#fff"/>',
  herbe: '<path d="M4 42h40M10 42L7 22M14 42l4-24M22 42l-1-28M28 42l8-26M36 42l6-18" fill="none" stroke="#3f9b3a" stroke-width="4"/>',
  sable: '<path d="M4 40c8-14 30-14 40 0z" fill="#f5d27a"/><circle cx="16" cy="18" r="2"/><circle cx="26" cy="12" r="2"/><circle cx="34" cy="20" r="2"/>',
  terre: '<path d="M4 40c6-20 34-20 40 0z" fill="#a8693c"/><circle cx="20" cy="32" r="2"/><circle cx="31" cy="34" r="2"/>',
  neige: '<path d="M24 4v40M7 14l34 20M41 14L7 34M18 7l6 6 6-6M18 41l6-6 6 6" fill="none" stroke="#2f74d0"/>',
  champ: '<path d="M4 44h40" /><path d="M11 44V14M24 44V10M37 44V14" stroke="#c99316"/><path d="M11 14l-6 5M11 14l6 5M24 10l-6 5M24 10l6 5M37 14l-6 5M37 14l6 5" stroke="#c99316"/>',
  paves: '<path d="M4 12h18v11H4zM24 12h20v11H24zM4 25h10v11H4zM16 25h18v11H16zM36 25h8v11h-8z" fill="#b7bfc9"/>',
  effacer: '<path d="M10 34L28 12l12 10-18 22z" fill="#ff9db1"/><path d="M10 44h30"/>'
};
P.dessin = (n) => '<svg viewBox="0 0 48 48" aria-hidden="true">' + (D[n] || '') + '</svg>';

/* ───────── vignettes : les vrais modèles, peints en aplats sur une toile 2D ───────── */
const temp = d.createElement('canvas'), temp2 = d.createElement('canvas'), gardes = new Map();
/* lot : [{ id | solide, couleurs, x, y, z, ry, o }] */
P.peindre = function (cv, lot, o) {
  o = o || {};
  /* les mêmes vignettes reviennent à chaque onglet : on les garde */
  const cle = o.garder === false ? null : cv.width + 'x' + cv.height + JSON.stringify(lot.map(e => [e.id || (e.modele && e.modele.id), e.couleurs, e.x, e.o, e.solide ? e.solide.triangles : 0]));
  const deja = cle && gardes.get(cle); if (deja) { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(deja, 0, 0); return true; } const W = cv.width, H = cv.height, yaw = o.yaw == null ? .65 : o.yaw, pitch = o.pitch == null ? .42 : o.pitch;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), tris = [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const poser = (s, m, coul) => {
    if (!s) return; const g = s.geometrie, p = g.position, n = g.normale, c = g.couleur, I = g.index, N = p.length / 3, Q = new Float32Array(N * 3), L = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = p[i * 3], b = p[i * 3 + 1], e = p[i * 3 + 2], x = m[0] * a + m[1] * b + m[2] * e + m[3], y = m[4] * a + m[5] * b + m[6] * e + m[7], z = m[8] * a + m[9] * b + m[10] * e + m[11];
      const u = x * cy - z * sy, w = x * sy + z * cy; Q[i * 3] = u; Q[i * 3 + 1] = w * sp - y * cp; Q[i * 3 + 2] = w * cp + y * sp;
      const na = n[i * 4] / 127, nb = n[i * 4 + 1] / 127, nc = n[i * 4 + 2] / 127, nx = m[0] * na + m[1] * nb + m[2] * nc, ny = m[4] * na + m[5] * nb + m[6] * nc, nz = m[8] * na + m[9] * nb + m[10] * nc;
      L[i] = -.55 * (nx * cy - nz * sy) + .72 * ny + .42 * (nx * sy + nz * cy);
    }
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], e = I[i + 2], ax = Q[a * 3], ay = Q[a * 3 + 1], bx = Q[b * 3], by = Q[b * 3 + 1], ex = Q[e * 3], ey = Q[e * 3 + 1];
      if ((bx - ax) * (ey - ay) - (by - ay) * (ex - ax) >= 0) continue;
      const l = (L[a] + L[b] + L[e]) / 3, k = l > .55 ? 1.06 : l > .05 ? .9 : .72; let r = c[a * 4], v = c[a * 4 + 1], bl = c[a * 4 + 2]; const t = c[a * 4 + 3];
      if (t) { const h = (coul && coul[t - 1]) || ['#e2463b', '#33465a', '#f2c14e'][t - 1], q = parseInt(h.slice(1), 16), f = r / 128; r = (q >> 16 & 255) * f; v = (q >> 8 & 255) * f; bl = (q & 255) * f; }
      tris.push([Q[a * 3 + 2] + Q[b * 3 + 2] + Q[e * 3 + 2], ax, ay, bx, by, ex, ey, 'rgb(' + Math.min(255, r * k | 0) + ',' + Math.min(255, v * k | 0) + ',' + Math.min(255, bl * k | 0) + ')']);
      x0 = Math.min(x0, ax, bx, ex); x1 = Math.max(x1, ax, bx, ex); y0 = Math.min(y0, ay, by, ey); y1 = Math.max(y1, ay, by, ey);
    }
  };
  for (const e of lot) {
    const md = e.modele || (e.id && GR.modeles && GR.modeles[e.id]), base = GR.matrice({ x: e.x || 0, y: e.y || 0, z: e.z || 0, ry: e.ry || 0 }), coul = e.couleurs || (md && md.couleurs);
    try {
      if (e.solide) { poser(e.solide, base, coul); continue; }
      if (!md) continue; poser(P.solide(md, null, e.o), base, coul);
      for (const k in md.parties || {}) { const q = md.parties[k], s = P.solide(md, k, e.o); for (const po of q.poses || [{}]) poser(s, GR.composer(base, GR.matrice(po)), coul); }
    } catch (err) { console.warn('vignette', e.id, err.message); }
  }
  const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, W, H); if (!tris.length) return false;
  tris.sort((a, b) => a[0] - b[0]);
  const m = o.marge == null ? 5 : o.marge, k = o.ech || Math.min((W - 2 * m) / (x1 - x0 || 1), (H - 2 * m) / (y1 - y0 || 1)), dx = W / 2 - k * (o.centre ? 0 : (x0 + x1) / 2), dy = o.oy != null ? o.oy : (H / 2) - k * (y0 + y1) / 2;
  temp.width = W; temp.height = H; const t = temp.getContext('2d'); t.lineJoin = 'round'; t.lineWidth = .9;
  for (const q of tris) { if (Math.abs((q[3] - q[1]) * (q[6] - q[2]) - (q[4] - q[2]) * (q[5] - q[1])) * k * k < .25) continue; t.fillStyle = t.strokeStyle = q[7]; t.beginPath(); t.moveTo(q[1] * k + dx, q[2] * k + dy); t.lineTo(q[3] * k + dx, q[4] * k + dy); t.lineTo(q[5] * k + dx, q[6] * k + dy); t.closePath(); t.fill(); t.stroke(); }
  /* trait : la silhouette sombre décalée tout autour (1,6 px au plus), composée à part pour ne pas teindre le fond */
  const tr = o.trait || borne(W / 110, 1, 1.7);
  temp2.width = W; temp2.height = H; const u = temp2.getContext('2d');
  for (let i = 0; i < 8; i++) u.drawImage(temp, tr * Math.cos(i * Math.PI / 4), tr * Math.sin(i * Math.PI / 4));
  u.globalCompositeOperation = 'source-in'; u.fillStyle = '#2a1c2e'; u.fillRect(0, 0, W, H); u.globalCompositeOperation = 'source-over'; u.drawImage(temp, 0, 0);
  if (o.fond) o.fond(ctx, k, dx, dy);
  ctx.drawImage(temp2, 0, 0);
  if (cle) { const c = d.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(cv, 0, 0); gardes.set(cle, c); if (gardes.size > 260) gardes.delete(gardes.keys().next().value); }
  return true;
};
/* solide d'un modèle, inscrit au registre ou non */
const libres = new WeakMap();
P.solide = function (md, partie, o) {
  if (md.id && GR.modeles && GR.modeles[md.id] === md) return GR.solide(md.id, partie, o);
  let c = libres.get(md); if (!c) libres.set(md, c = {}); const k = partie || '';
  if (!c[k]) { const f = GR.forme(); (partie ? md.parties[partie] : md).fabrique(f, o || {}); c[k] = f.fin(); }
  return c[k];
};
/* file d'attente : les vignettes se peignent une à une, sans figer */
const file = []; let enCours = false;
function peindreUne() { const t0 = performance.now(); while (file.length && performance.now() - t0 < 12) { const [f, cv] = file.shift(); if (cv && !cv.isConnected) continue; /* la feuille a changé : on ne peint pas pour rien */ try { f(); } catch (e) { console.warn(e); } } if (file.length) setTimeout(peindreUne, 16); else enCours = false; }
P.enAttente = () => file.length;
P.enFile = (f, cv) => { file.push([f, cv]); if (!enCours) { enCours = true; setTimeout(peindreUne, 0); } };

/* ───────── messages ───────── */
let tToast = 0, tBulle = 0;
P.toast = function (texte, boutons, duree) {
  const t = $('toast'); t.innerHTML = ''; el('span', '', texte, t);
  for (const b of boutons || []) { const e = el('button', 'gros', b[0], t); e.onclick = () => { t.classList.remove('vu'); b[1](); }; }
  t.classList.add('vu'); clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('vu'), duree || (boutons ? 9000 : 3200));
};
P.fermerToast = () => $('toast').classList.remove('vu');
P.bulle = function (x, y, texte, duree) {
  const b = $('bulle'); b.textContent = texte; b.classList.add('vu');
  const w = b.offsetWidth, h = b.offsetHeight; b.style.left = borne(x - w / 2, 8, innerWidth - w - 8) + 'px'; b.style.top = borne(y - h - 34, 8, innerHeight - h - 8) + 'px';
  clearTimeout(tBulle); tBulle = setTimeout(() => b.classList.remove('vu'), duree || 2600);
};
P.onomatopee = function (mot, x, y) {
  const o = el('div', 'ono', mot, $('onos')); o.style.left = borne(x || innerWidth * (.3 + Math.random() * .4), 60, innerWidth - 60) + 'px'; o.style.top = borne(y || innerHeight * (.25 + Math.random() * .2), 50, innerHeight - 90) + 'px';
  setTimeout(() => o.remove(), 1400); while ($('onos').children.length > 3) $('onos').firstChild.remove();
};

/* ───────── son : muet au départ ───────── */
let ac = null; P.son = false;
function ctxSon() { if (!P.son) return null; if (!ac) { const C = G.AudioContext || G.webkitAudioContext; if (!C) return null; ac = new C(); } if (ac.state === 'suspended') ac.resume(); return ac; }
P.jouer = function (quoi) {
  if (P.S) { if (P.son && P.S.jouer) P.S.jouer(quoi === 'joint' ? 'clic' : quoi); return; }
  const a = ctxSon(); if (!a) return; const t = a.currentTime, g = a.createGain(); g.connect(a.destination);
  const note = (f, type, deb, dur, vol, fin) => { const o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + deb); if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + deb + dur); v.gain.setValueAtTime(0, t + deb); v.gain.linearRampToValueAtTime(vol, t + deb + .03); v.gain.setTargetAtTime(0, t + deb + dur * .7, dur * .15); o.connect(v); v.connect(g); o.start(t + deb); o.stop(t + deb + dur + .4); };
  if (quoi === 'sifflet') { note(620, 'triangle', 0, .25, .09); note(780, 'triangle', 0, .25, .06); note(620, 'triangle', .32, .5, .09); note(780, 'triangle', .32, .5, .06); }
  else if (quoi === 'cloche') { note(1180, 'sine', 0, .5, .07); note(1760, 'sine', 0, .3, .03); }
  else if (quoi === 'choc') note(180, 'square', 0, .2, .07, 60);
  else if (quoi === 'pose') note(520, 'sine', 0, .09, .08, 780);
  else if (quoi === 'joint') note(140, 'triangle', 0, .04, .03, 90);
};

/* ───────── les réseaux gardés ───────── */
const CLE = 'voyages.grenier.';
const lire = (k) => { try { return JSON.parse(localStorage.getItem(CLE + k)); } catch (e) { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(CLE + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
P.reseaux = () => lire('liste') || [];
let courant = null, sale = false, tSauve = 0, gele = false;
P.sauver = function () {
  if (!courant || !P.M || gele) return; clearTimeout(tSauve); tSauve = 0;
  const L = P.reseaux(); let r = L.find(q => q.id === courant); if (!r) L.push(r = { id: courant }); r.nom = P.M.nom; r.date = Date.now();
  if (ecrire('r.' + courant, P.M.enregistrer())) { ecrire('liste', L); ecrire('courant', courant); sale = false; }
  else P.toast('La mémoire de l’appareil est pleine : efface un ancien réseau.');
};
P.salir = () => { sale = true; if (!tSauve) tSauve = setTimeout(P.sauver, 2500); };
P.changerReseau = function (id) { P.sauver(); gele = true; ecrire('courant', id); G.location.reload(); };
P.nouveauReseau = function (donnees) {
  const id = 'r' + Date.now().toString(36), n = P.reseaux().length + 1, L = P.reseaux();
  if (donnees) { donnees.nom = donnees.nom || 'Réseau ' + n; if (!ecrire('r.' + id, donnees)) return P.toast('Plus de place pour ce réseau.'); L.push({ id, nom: donnees.nom, date: Date.now() }); ecrire('liste', L); }
  P.changerReseau(id);
};
P.oublier = function (id) { ecrire('liste', P.reseaux().filter(q => q.id !== id)); try { localStorage.removeItem(CLE + 'r.' + id); } catch (e) { /* */ } };

/* un trait de relief entier : par GR.relief s'il sait le faire, sinon par la commande du monde */
P.coup = function (c) { const M = P.M, T = M._relief; try { if (T && T.coup) return T.coup(c); return M.faire(Object.assign({ op: 'relief' }, c)); } catch (e) { console.warn('relief', c.genre, e.message); } };

/* ───────── le réseau d'ouverture, par tranches ───────── */
function etapesOuverture(M) {
  const O = GR.catalogue.ouverture, T = M.supports.table, etapes = [], ids = {}, muet = (op) => { op.sansTrace = true; const r = M.faire(op); if (!r.ok) console.warn('ouverture', op.op, r.raison); return r; };
  const coup = (c) => () => P.coup({ support: 'table', genre: c.genre, trait: c.trait.map(p => [T.x + p[0], T.z + p[1]]), rayon: c.rayon, force: c.force, sansTrace: true });
  for (const c of O.reliefAvant || []) etapes.push(coup(c));
  for (const v of O.voies) etapes.push(() => { const r = GR.voies.tracer(M, v.pts.map(p => ({ x: T.x + p[0], z: T.z + p[1], y: T.y, support: 'table' })), { ferme: true }); if (r.ok) { const q = muet({ op: 'voie+', trace: r, style: v.style }); ids[v.id] = q.id; } else console.warn('ouverture', v.id, r.raison); });
  for (const c of O.relief) etapes.push(coup(c));
  etapes.push(() => { for (const o of O.objets) { if (/^(tunnel-portail|treteau|arche)$/.test(o[0])) continue; /* le rendu les pose tout seul le long des voies */ const x = T.x + o[1], z = T.z + o[2]; muet({ op: 'objet+', objet: { modele: o[0], support: 'table', x, y: GR.hauteurSol(M, 'table', x, z), z, ry: o[3] || 0, ech: 1 } }); } });
  etapes.push(() => { for (const id of O.cartes || []) { const ex = GR.catalogue.cartesExemples.find(c => c.id === id); if (ex && GR.cartes) muet({ op: 'carte+', carte: GR.cartes.depuis(ex, {}) }); } });
  etapes.push(() => { for (const t of O.trains) { const voie = ids[t.voie]; if (!voie) continue; const loco = GR.catalogue.locomotives.find(l => l.id === t.loco); muet({ op: 'train+', train: { nom: loco.nom, vehicules: [P.vehiculeLoco(loco)].concat(t.wagons.map(P.vehiculeWagon)), voie, s: P.longueurTrain(t.wagons.length) + 4, sens: 1, consigne: t.consigne, conduite: 'auto' } }); } });
  return etapes;
}
P.vehiculeLoco = (l) => ({ assemblage: Object.assign({}, l.assemblage), couleurs: l.couleurs.slice(), numero: l.numero, loco: l.id });
P.vehiculeWagon = (id) => ({ modele: id });
P.longueurTrain = (n) => 14 + n * 16;

/* ───────── ouverture ───────── */
P.ouvrir = function () {
  courant = lire('courant'); let donnees = courant && lire('r.' + courant);
  const neuf = !donnees; if (!courant) courant = 'r' + Date.now().toString(36);
  let M, R, V; const etapes = [];
  etapes.push(() => { M = P.M = GR.monde(donnees || undefined); if (neuf) M.nom = P.reseaux().length ? 'Réseau ' + (P.reseaux().length + 1) : 'Mon grenier';
    /* un grenier neuf s'ouvre dans la saison du jour, à 15 h, posée avant le premier dessin */
    if ((neuf || !donnees.reglages) && GR.temps && GR.temps.saisonDuJour) { M.reglages.saison = GR.temps.saisonDuJour(); M.reglages.heure = 15; } });
  etapes.push(() => { if (GR.relief && M._relief === undefined) M._relief = GR.relief(M); });
  etapes.push(() => { if (neuf) etapes.splice(etapes.indexOf(marque) + 1, 0, ...etapesOuverture(M), () => { if (GR.temps && GR.temps.fetes) GR.temps.fetes(M); }); });
  const marque = () => {}; etapes.push(marque);
  etapes.push(async () => { const c = GR.crashPret; if (c) await Promise.race([typeof c === 'function' ? c() : c, new Promise(ok => setTimeout(ok, 6000))]); });
  etapes.push(() => { R = P.R = GR.marche(M, { graine: 7 }); if (GR.decor && GR.decor.brancher) GR.decor.brancher(R, M); });
  etapes.push(async () => { V = P.V = GR.rendu($('gr-toile'), M, R, { qualite: P.qualite() }); V.taille(innerWidth, innerHeight); if (V.preparer) await V.preparer((f) => { $('voile-barre').style.width = Math.round(70 + 30 * f) + '%'; }); if (V.camera.vue) V.camera.vue('ouverture', 0); });
  etapes.push(() => { if (GR.sons) P.S = GR.sons(R, M, V); });
  etapes.push(() => { if (GR.atelier) GR.atelier.brancher(); brancher(); });
  /* la liste grandit en route : on la rejoue jusqu'au bout */
  let i = 0; const avance = async () => {
    G.VOYAGES_PREPARE = { scene: 'grenier', fait: i, total: etapes.length }; $('voile-barre').style.width = Math.round(100 * i / etapes.length) + '%';
    if (i >= etapes.length) { G.VOYAGES_PREPARE = null; demarrer(neuf); return; }
    try { await etapes[i](); } catch (e) { console.error(e); P.erreur = e; if (!P.V && i >= etapes.length - 3) { $('voile-texte').textContent = 'Le grenier a coincé : ' + e.message; G.VOYAGES_PREPARE = null; return; } }
    i++; setTimeout(avance, 16);
  };
  avance();
};
P.qualite = () => { const q = /[?&]q=(eco|normal|beau)/.exec(G.location.search); return q ? q[1] : 'normal'; };

let dernier = 0, anim = 0;
function image(t) {
  anim = requestAnimationFrame(image); const dt = dernier ? Math.min(.1, Math.max(0, (t - dernier) / 1000)) : 1 / 60; dernier = t;
  try { if (!P.fige) P.R.pas(dt); if (GR.atelier) GR.atelier.image(dt); if (P.S) P.S.pas(dt); if (!$('depot').classList.contains('vu') && !$('df-liste')) P.V.dessiner(dt); /* le dépôt (ou la liste des défis) couvre tout : on ne peint pas le grenier derrière */ } catch (e) { if (!P.erreur) console.error(e); P.erreur = e; }
}
const marcher = () => { if (!anim && !d.hidden && P.V) { dernier = 0; anim = requestAnimationFrame(image); } };
const stopper = () => { cancelAnimationFrame(anim); anim = 0; };
function demarrer(neuf) {
  $('voile').classList.add('parti'); setTimeout(() => $('voile').remove(), 900);
  setTimeout(() => { if (GR.voies.chauffer) GR.voies.chauffer(); }, 1500);
  marcher(); P.ouvert = true;
  if (neuf) { P.sauver(); P.toast(GR.textes.accueil.join(' '), null, 5200); }
}
function brancher() {
  const M = P.M, R = P.R;
  M.ecouter(P.salir);
  d.addEventListener('visibilitychange', () => { if (d.hidden) { P.sauver(); stopper(); if (ac) ac.suspend(); if (P.S && P.son) P.S.muet(true); } else { marcher(); if (P.S && P.son) P.S.muet(false); } });
  G.addEventListener('pagehide', P.sauver);
  setInterval(() => { if (!d.hidden && P.ouvert) P.sauver(); }, 30000);
  let tr = 0; G.addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(() => P.V.taille(innerWidth, innerHeight), 100); });
  const derniers = {};
  if (R.ecouter) R.ecouter((e) => {
    const t = performance.now(), bref = (k, ms) => { if (t - (derniers[k] || 0) < ms) return false; derniers[k] = t; return true; };
    const ono = GR.textes.onomatopees, p = P.V.projeter && e.x != null ? P.V.projeter(e.x, e.y, e.z) : null;
    if (P.S) { if (ono[e.genre] && e.genre !== 'sifflet' && e.genre !== 'joint' && bref(e.genre, 900)) { if (!GR.effets) P.onomatopee(P.hasard(ono[e.genre]), p && p.x, p && p.y); if (e.genre === 'deraille') $('grue').classList.add('appel'); } }
    else if (e.genre === 'sifflet') P.jouer('sifflet');
    else if (e.genre === 'gare') P.jouer('cloche');
    else if (e.genre === 'joint') { if (bref('joint', 120)) P.jouer('joint'); }
    else if (ono[e.genre] && bref(e.genre, 900)) { P.jouer('choc'); P.onomatopee(P.hasard(ono[e.genre]), p && p.x, p && p.y); if (e.genre === 'deraille') $('grue').classList.add('appel'); }
  });
  if (G.SOCLE) {
    if (SOCLE.veille) SOCLE.veille.garder();
    if (SOCLE.effacer) SOCLE.effacer({ cible: d.body, delai: 14, classe: 'repos', garder: () => !!(GR.atelier && GR.atelier.occupe()) });
  }
  haut();
  let essais = 0; const ranger = () => { const b = $('dc-btn'); if (!b) return false; const large = innerWidth >= 1000, H = $('haut'); if (large && b.parentNode !== H) H.insertBefore(b, $('annuler')); else if (!large && b.parentNode === H) d.body.appendChild(b); return true; };
  const guette = setInterval(() => { if (ranger() || ++essais > 30) clearInterval(guette); }, 300);
  G.addEventListener('resize', ranger);
}

/* ───────── barre du haut ───────── */
/* la grue relève tout le monde et rend la main aux mécaniciens */
function remettre() { P.R.remettre(); for (const id in P.M.trains) P.R.conduire(id, { auto: true }); }
function haut() {
  const M = P.M, T = GR.textes;
  const E = $('etages'); E.innerHTML = '';
  T.etages.forEach((e, i) => { const b = el('button', i ? 'cran gris' : 'cran actif', '<b>' + e.nom + '</b>' + (i ? '<i>demain</i>' : ''), E); b.onclick = () => P.bulle(innerWidth / 2, 110, i ? '« ' + e.nom + ' » ouvre demain : ' + e.bulle : e.bulle); });
  const bouton = (id, dessin, texte, f) => { const b = $(id); b.innerHTML = P.dessin(dessin) + (texte ? '<span>' + texte + '</span>' : ''); b.onclick = f; return b; };
  bouton('annuler', 'annuler', '', () => { const r = M.defaire(); if (!r.ok) P.toast(r.raison); });
  bouton('refaire', 'refaire', '', () => { const r = M.refaire(); if (!r.ok) P.toast('Rien à refaire.'); });
  bouton('grue', 'grue', '', () => { remettre(); $('grue').classList.remove('appel'); P.toast('La petite grue remet tout le monde sur les rails.'); });
  const folie = () => {
    const f = !M.reglages.protege; d.body.classList.toggle('folie', f);
    const b = $('folie'); b.innerHTML = P.dessin('nimporte') + '<span>' + (f ? 'Tout est permis !' : 'N’importe quoi') + '</span>'; b.setAttribute('aria-pressed', f);
  };
  $('folie').onclick = () => {
    M.faire({ op: 'reglage', champs: { protege: !M.reglages.protege }, sansTrace: true }); folie();
    if (M.reglages.protege) { remettre(); $('grue').classList.remove('appel'); P.toast('Retour au calme : le réseau est protégé.'); }
    else P.toast('N’importe quoi ! Pousse la manette à fond, coupe les virages. La grue répare tout.', null, 4500);
  };
  folie();
  const son = () => { $('son').innerHTML = P.dessin(P.son ? 'son' : 'muet'); };
  $('son').onclick = () => { P.son = !P.son; son(); if (P.S) P.S.muet(!P.son); if (P.son) P.jouer('sifflet'); }; son();
  if (G.SOCLE && SOCLE.plein && SOCLE.plein.disponible()) { bouton('plein', 'plein', '', () => SOCLE.plein.basculer()); } else $('plein').hidden = true;
  bouton('menu', 'menu', '', menu);
  if (G.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(() => { if (GR.atelier && GR.atelier.retour()) return true; return false; });
}
function menu() {
  const A = GR.atelier; A.ouvrirFeuille('Mes réseaux', (f) => {
    const M = P.M, L = P.el('div', 'lignes', '', f);
    for (const r of P.reseaux().sort((a, b) => b.date - a.date)) {
      const l = el('div', 'ligne', '', L), ici = r.id === courant;
      const b = el('button', 'gros' + (ici ? ' actif' : ''), r.nom + (ici ? ' (ici)' : ''), l); b.onclick = () => ici ? A.fermerFeuille() : P.changerReseau(r.id);
      if (!ici) { const x = el('button', 'rond', P.dessin('gomme'), l); x.title = 'Effacer ce réseau'; let sur = false; x.onclick = () => { if (!sur) { sur = true; x.classList.add('danger'); P.toast('Touche encore pour effacer « ' + r.nom + ' ».'); return; } P.oublier(r.id); l.remove(); }; }
    }
    const a = el('div', 'actions', '', f);
    el('button', 'gros', 'Repartir du réseau d’ouverture', a).onclick = () => P.nouveauReseau(null);
    el('button', 'gros', 'Grenier vide', a).onclick = () => P.nouveauReseau({ version: 1, nom: 'Grenier vide ' + (P.reseaux().length + 1) });
    el('button', 'gros', 'Exporter', a).onclick = () => { P.sauver(); const j = JSON.stringify(M.enregistrer()); if (G.SOCLE && SOCLE.exporter) SOCLE.exporter(j, 'grenier-' + M.nom.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.json', 'application/json'); };
    const lab = el('label', 'gros', 'Reprendre un fichier', a), inp = el('input', '', null, lab); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true;
    inp.onchange = () => { const fi = inp.files[0]; if (!fi) return; const rd = new FileReader(); rd.onload = () => { let j = null; try { j = JSON.parse(rd.result); } catch (e) { /* */ } if (!j || !j.voies) return P.toast('Ce fichier n’est pas un réseau du grenier.'); P.nouveauReseau(j); }; rd.readAsText(fi); };
  });
}
})(typeof window !== 'undefined' ? window : globalThis);
