/* La Compagnie du Grenier · la marche des trains. Sans DOM ni three ; pas interne fixe 1/120 s.
   Chaque train suit un « chemin » : une suite de voies mises bout à bout, x croît vers l'avant. Chaque véhicule a son x et sa vitesse,
   liés par des attelages à jeu et à ressort. Réseau protégé : les voies sont découpées en cases d'une douzaine de centimètres ; un train
   n'avance que dans des cases à lui, et toute case voisine (croisement, aiguille, voie trop proche) est gelée avec. Deux trains
   ne peuvent donc jamais se toucher. S'ils se bloquent, l'un des deux recule. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, V = GR.voies, DT = 1 / 120, CASE = 12, hyp = (a, b, c) => c === undefined ? Math.sqrt(a * a + b * b) : Math.sqrt(a * a + b * b + c * c), borne = (v, a, b) => v < a ? a : v > b ? b : v, LARGE = 6.4, JOINT = 18;
GR.trains = GR.trains || {};

/* ───────── la fiche mécanique d'un véhicule ───────── */
const fiches = new Map();
function dansCatalogue(id) { const C = GR.catalogue; if (!C) return null; if (!C._index) { C._index = {}; for (const l of C.locomotives) C._index[l.id] = { loco: l }; for (const w of C.wagons) C._index[w.id] = { wagon: w }; for (const r of C.raretes || []) if (!C._index[r.id]) C._index[r.id] = { rare: r }; } return C._index[id] || null; }
GR.mecanique = function (v) {
  const nm = v.modele && String(v.modele).replace(/^[lw]:/, '').split('+')[0]; if (nm !== v.modele && nm) v = Object.assign({}, v, { modele: nm }); let a = v.assemblage; const c = v.modele && dansCatalogue(v.modele); if (!a && c && c.loco) a = c.loco.assemblage;
  const cle = a ? JSON.stringify(a) : v.modele + '|' + (v.charge === false ? 0 : 1); let f = fiches.get(cle); if (f) return f; const mv = GR.vehicule && ess(() => GR.vehicule(v.modele && !v.assemblage ? v.modele : v));
  const md = mv || GR.modeles && GR.modeles[v.modele], at = a && GR.catalogue ? GR.catalogue.parties.attelage.find(q => q.id === a.attelage) : null, ta = a && GR.catalogue ? GR.catalogue.parties.tampons.find(q => q.id === a.tampons) : null;
  if (a && GR.catalogue) { const k = GR.catalogue.calculer(a); f = { long: longueur(md) || Math.max(11, k.longueur), masse: k.masse, force: k.force, puissance: k.puissance * 60, vmax: k.vmax, adherence: k.adherence, hcg: k.hCG, moteur: true, genre: a.moteur, cremaillere: a.roues === 'dentees', jeu: at ? at.jeu : .4, casse: at ? at.casse : 400, rebond: ta ? ta.rebond : .6 }; }
  else if (c && c.wagon) { const w = c.wagon; f = { long: longueur(md) || w.longueur, masse: w.masse + (v.charge === false ? 0 : Math.max(-15, w.masseCharge || 0)), force: 0, puissance: 0, vmax: 0, adherence: .3, hcg: 2.7 + (w.masseCharge > 60 ? .4 : 0), moteur: false, jeu: .5, casse: 400, rebond: .6 }; }
  else { const mot = c && c.rare && c.rare.genre === 'loco' || /loco/.test(v.modele || ''); f = { long: longueur(md) || 14, masse: mot ? 300 : 100, force: mot ? 120 : 0, puissance: mot ? 4200 : 0, vmax: mot ? 55 : 0, adherence: .32, hcg: 2.9, moteur: !!mot, genre: 'vapeur', jeu: .5, casse: 400, rebond: .6 }; }
  f.haut = md && md.taille && (md.taille[1] || md.taille.h) || 5.4; f.large = 4; f.empattement = borne(md && md.ancrages && md.ancrages.empattement || f.long * .58, 4.5, f.long - 2); fiches.set(cle, f); return f;
};
GR.mecanique.vider = () => fiches.clear();
function ess(fn) { try { return fn(); } catch (e) { return null; } }
function longueur(m) { const a = m && m.ancrages; if (!a || !a.attelageAv || !a.attelageAr) return 0; const x = p => Array.isArray(p) ? p[0] : p.x; const l = x(a.attelageAv) - x(a.attelageAr); return l > 6 && l < 40 ? l : 0; }

/* rôle des objets posés au bord de la voie */
const ROLES = { gare: { arret: 4.5 }, halte: { arret: 2.5 }, frein: { lent: 22 }, elan: { vite: 1 }, huile: { glisse: 1 }, passage: { barriere: 1 }, 'pont-levis': { barre: 1 }, joint: { secoue: 1 }, cremaillere: { dents: 1 } };
const HORS = new Set(['voies']); // familles dont les pièces se posent sur la voie sans la gêner

GR.marche = function (M, opt) {
  opt = opt || {}; const rnd = GR.hasard(opt.graine || 1), R = { t: 0, trains: {}, points: {}, debris: [], aiguilles: {}, leves: {}, M }, liste = [], ecouteurs = []; let reste = 0, sale = true, pasN = 0;
  const dire = e => { e.t = R.t; for (let i = 0; i < ecouteurs.length; i++) ecouteurs[i](e); }; R.dire = dire;
  R.ecouter = fn => { ecouteurs.push(fn); return () => { const i = ecouteurs.indexOf(fn); if (i >= 0) ecouteurs.splice(i, 1); }; };
  R._ = { rnd, liste };
  const protege = () => M.reglages.protege !== false;

  /* ───────── le réseau découpé en cases ───────── */
  const res = R.reseau = { voies: {}, version: 0 };
  function refaireReseau() {
    sale = false; const ancien = res.voies, W = {}; res.version++;
    for (const id in M.voies) { const v = M.voies[id], c = V.courbe(M, id), n = Math.max(1, Math.round(c.longueur / CASE)); let q = ancien[id]; if (!q || q.c !== c) { q = { id, c, v, n, d: c.longueur / n, L: c.longueur }; q.lim = limites(c, v); } q.v = v; q.conf = Array.from({ length: q.n }, () => []); q.own = new Int16Array(q.n); q.ox = new Float32Array(q.n); q.corps = new Uint8Array(q.n); q.points = []; q.croise = new Uint8Array(q.n); q.special = !!(v.n || v.genre === 'ascenseur'); q.crem = v.style === 'cremaillere' || !!v.crem; q.canon = v.genre === 'canon'; W[id] = q; }
    res.voies = W;
    // cases voisines : échantillons tous les 3 cm dans une grille
    const H = new Map(), PAS = 3, e = {}, T = LARGE; let P = [];
    for (const id in W) { const q = W[id], n = Math.max(1, Math.round(q.L / PAS)); for (let i = 0; i <= n; i++) { const s = i * q.L / n; if (q.canon && s > q.v.cache + 6) break; q.c.en(s, e); const p = { q, k: Math.min(q.n - 1, s / q.d | 0), x: e.x, y: e.y, z: e.z, tx: e.tx, tz: e.tz }, h = (Math.floor(e.x / T) * 73856093) ^ (Math.floor(e.z / T) * 19349663); let l = H.get(h); if (!l) H.set(h, l = []); l.push(p); P.push(p); } }
    const vu = new Set(); let nq = 0; for (const id in W) W[id].rang = nq++;
    for (const p of P) { const a = Math.floor(p.x / T), b = Math.floor(p.z / T); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = H.get((i * 73856093) ^ (j * 19349663)); if (l) for (const o of l) { if (o.q === p.q && (p.q.v.n || Math.abs(o.k - p.k) < 2)) continue; if (Math.abs(o.y - p.y) > 6.8) continue; const dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > T * T) continue; const cle = ((p.q.rang * 4096 + p.k) * 16777216) + o.q.rang * 4096 + o.k; if (vu.has(cle)) continue; vu.add(cle); p.q.conf[p.k].push(o.q, o.k); if (Math.abs(p.tx * o.tx + p.tz * o.tz) < .97) p.q.croise[p.k] = 1; } } }
    // impasses : (voie, sens) d'où l'on ne peut que revenir sur ses pas
    { const m = res.mort = {}, L = []; for (const id in W) for (const e of [1, -1]) L.push([id, e]); for (let tour = 0, change = true; change && tour < 60; tour++) { change = false; for (const [id, e] of L) { if (m[id + e]) continue; let issue = false; for (let k = 1; k < 5 && !issue; k++) { const s = V.suivante(M, id, e, k); if (!s) break; if (W[s.voie] && !m[s.voie + s.sens]) issue = true; if (!s.branche) break; } if (!issue) { m[id + e] = true; change = true; } } } }
    // un sens unique est-il possible partout ? (sinon — raquette, corde en travers — on finit toujours par se croiser : moins de trains à la fois)
    { const o = {}, voisins = {}; for (const n of Object.values(M.noeuds)) if (n.genre !== 'croix' && n.voies.length > 1) for (let i = 1; i < n.voies.length; i++) { const a = n.voies[0], b = n.voies[i], p = a.bout === b.bout ? -1 : 1; (voisins[a.id] = voisins[a.id] || []).push([b.id, p]); (voisins[b.id] = voisins[b.id] || []).push([a.id, p]); } res.tordu = false; for (const id in W) if (!o[id]) { o[id] = 1; const P = [id]; while (P.length) { const u = P.pop(); for (const [w, p] of voisins[u] || []) if (!o[w]) { o[w] = o[u] * p; P.push(w); } else if (o[w] !== o[u] * p) res.tordu = true; } } }
    // points du bord de voie
    R.points = {}; const r = {}; for (const id in M.objets) { const o = M.objets[id], C = GR.catalogue && pieceDe(o.modele), role = ROLES[o.modele]; if (o.lie) continue; if (!role && !(C && C.quand && C.quand.length)) continue; let m = null; const S = M.supports[o.support], y = (o.y !== undefined && o.y !== null ? o.y : S ? S.y : 0) + 1, port = role && role.arret ? 14 : 9;
      if (o.voie && W[o.voie]) m = { id: o.voie, s: o.s, d: 0 }; else for (const w in W) { W[w].c.proche(o.x, y, o.z, r); if (r.d < port + 6 && (!m || r.d < m.d)) { const g = W[w].c.en(r.s, {}); if (hyp(g.x - o.x, g.z - o.z) < port && Math.abs(g.y - y) < 16) m = { id: w, s: r.s, d: r.d }; } }
      if (m) { const p = R.points[id] = { objet: id, modele: o.modele, voie: m.id, s: m.s, role: role || null, ferme: false, n: 0 }; W[m.id].points.push(p); if (o.modele === 'cremaillere') W[m.id].crem = true; } }
    for (const id in W) W[id].points.sort((a, b) => a.s - b.s);
    for (const v in W) if (M.voies[v].genre === 'gare') { const p = R.points['voie:' + v] = { objet: null, modele: 'gare', voie: v, s: W[v].L / 2, role: ROLES.gare, ferme: false, n: 0 }; W[v].points.push(p); }
  }
  function pieceDe(id) { const C = GR.catalogue; if (!C._pieces) { C._pieces = {}; for (const p of C.pieces) C._pieces[p.id] = p; } return C._pieces[id]; }
  function limites(c, v) { // vitesse sage tous les 4 cm
    const n = Math.ceil(c.longueur / 4) + 1, l = new Float32Array(n), e = {}; for (let i = 0; i < n; i++) { let k = 0; for (let j = -1; j <= 1; j++) { c.en(i * 4 + j * 3, e); k = Math.max(k, Math.abs(e.courbure)); } l[i] = Math.min(v.vitesseMax || 400, Math.sqrt(.27 * GR.G / Math.max(k, 1e-5))); if (v.n) l[i] = v.vitesseMax || 400; if (v.genre === 'canon') l[i] = 400; } return l; }

  /* ───────── le chemin ───────── */
  const seg = (voie, sens, x0) => { const q = res.voies[voie]; return { voie, sens, x0, L: q.L, q }; };
  function segEn(T, x) { const C = T.chemin; let i = T.ici || 0; if (i >= C.length) i = C.length - 1; while (i < C.length - 1 && x > C[i].x0 + C[i].L) i++; while (i > 0 && x < C[i].x0) i--; T.ici = i; return C[i]; }
  const sDe = (g, x) => g.sens > 0 ? x - g.x0 : g.x0 + g.L - x;
  function choisir(T, g, sens, sec) { // la branche à prendre au bout de ce tronçon ; T choisit s'il est protégé et que personne n'a fixé l'aiguille
    const s = V.suivante(M, g.voie, sens); if (!s || !res.voies[s.voie]) return null; if (!s.branche) return s; const n = M.noeuds[s.noeud]; if (n.fixe || !protege() || T.main) return s;
    const nb = n.voies.length - 1, k0 = 1 + (rnd() * nb | 0); let mieux = null, mc = 1e9; for (let i = 0; i < nb; i++) { const k = 1 + (k0 - 1 + i) % nb, q = V.suivante(M, g.voie, sens, k), w = res.voies[q.voie]; if (!w) continue; let c = 0; for (let j = 0; j < w.n; j++) if (w.own[j] && w.own[j] !== T.num) { c = 5; break; } if (T.evite === q.voie) c += 20; if (res.mort[q.voie + q.sens]) c += liste.length > 2 ? w.L < T.longueur + 8 ? 14 : 7 : 2.5 * rnd(); const fl = -(w.flux || 0) * q.sens; if (fl > 0) c += 4 * fl; c += (T.vues && T.vues[q.voie] || 0) * 1.3; if (c < mc) { mc = c; mieux = q; } }
    return mieux || s; }
  function etendre(T, dir) { const C = T.chemin; if (dir > 0) { const g = C[C.length - 1], s = choisir(T, g, g.sens); if (!s) return false; C.push(seg(s.voie, s.sens, g.x0 + g.L)); C[C.length - 1].par = s; } else { const g = C[0], s = choisir(T, g, -g.sens); if (!s) return false; const n = seg(s.voie, -s.sens, 0); n.x0 = g.x0 - n.L; g.parA = s; C.unshift(n); T.ici = (T.ici || 0) + 1; } return true; }
  function oublier(T, xa, xb) { const C = T.chemin; while (C.length > 1 && C[0].x0 + C[0].L < xa) { C.shift(); if (T.ici) T.ici--; } while (C.length > 1 && C[C.length - 1].x0 > xb) C.pop(); }

  /* ───────── cases : prendre, rendre ───────── */
  function libreCase(T, q, k, x) { // null si libre, sinon le numéro de qui la tient (T.num = lui-même, sa propre queue)
    const o = q.own[k]; if (o && (o !== T.num || q.corps[k] && Math.abs(q.ox[k] - x) > 20)) return o; const c = q.conf[k]; for (let i = 0; i < c.length; i += 2) { const w = c[i], j = c[i + 1], p = w.own[j]; if (p && (p !== T.num || w.corps[j] && Math.abs(w.ox[j] - x) > 20)) return p; } return 0; }
  function prendre(T, q, k, x, corps) { q.own[k] = T.num; q.ox[k] = x; q.corps[k] = corps ? 1 : 0; T.cases.push(q, k); }
  function rendre(T) { const c = T.cases; for (let i = 0; i < c.length; i += 2) if (c[i].own[c[i + 1]] === T.num) { c[i].own[c[i + 1]] = 0; c[i].corps[c[i + 1]] = 0; } c.length = 0; }
  function cases(T, xa, xb, fn) { // parcourt les cases du chemin entre xa et xb (dans l'ordre de marche dir)
    const C = T.chemin, d = xb >= xa ? 1 : -1; let i = 0; if (d > 0) { while (i < C.length - 1 && C[i].x0 + C[i].L <= xa) i++; } else { i = C.length - 1; while (i > 0 && C[i].x0 >= xa) i--; }
    for (; i >= 0 && i < C.length; i += d) { const g = C[i], q = g.q, n = q.n, dd = q.d, a = d > 0 ? Math.max(0, Math.floor((xa - g.x0) / dd)) : Math.min(n - 1, Math.floor((xa - g.x0) / dd)); for (let j = a; j >= 0 && j < n; j += d) { const x1 = g.x0 + j * dd; if (d > 0 ? x1 > xb : x1 + dd < xb) return; const k = g.sens > 0 ? j : n - 1 - j, nb = C.length; if (fn(q, k, x1 + dd / 2, x1, x1 + dd, g) === false) return; if (d < 0) i += C.length - nb; } } }
  const avant = T => { const n = T.veh.length; for (let i = 0; i < n; i++) if (T.veh[i].etat === 'rail') return T.veh[i].x + T.veh[i].f.long / 2; return T.veh[0].x; }, arriere = T => { for (let i = T.veh.length - 1; i >= 0; i--) if (T.veh[i].etat === 'rail') return T.veh[i].x - T.veh[i].f.long / 2; return T.veh[0].x; };
  const tete = T => T.dir > 0 ? avant(T) : arriere(T), queue = T => T.dir > 0 ? arriere(T) : avant(T);

  /* ───────── l'œil du conducteur : 20 fois par seconde ───────── */
  const REGARD = 34;
  function regarder(T) {
    const d = T.dir, xt = tete(T), xq = queue(T), v = Math.abs(T.v), prot = protege(); T.a0 = T.crampe ? v > 145 ? 360 : 90 : 45;
    oublier(T, Math.min(xt, xq) - 90, Math.max(xt, xq) + 1100);
    let intrus = false; rendre(T); cases(T, xq, xt, (q, k, x, xa, xb) => { if (!prot || !q.own[k] || q.own[k] === T.num) prendre(T, q, k, x, true); else if (xt > xa && xt < xb) intrus = true; });
    T.fin = 0; let bord0 = null, but = 1e9, qui = 0, fin = false, vlim = 1e9; const voir = Math.max(v * v / (2 * T.a0) + REGARD + v * .3, T.feu ? T.feu : 0), C = T.chemin;
    // le chemin doit exister devant
    for (let n = 0; n < 30; n++) { const g = d > 0 ? C[C.length - 1] : C[0], b = d > 0 ? g.x0 + g.L : g.x0; if ((b - xt) * d > voir + 60) break; if (!etendre(T, d)) { but = b - d * 2.5; bord0 = but; fin = true; break; } }
    // réserver case après case ; on ne s'arrête ni sur un croisement ni dans une pièce spéciale
    let limite = but, sur = null, dernSeg = null, barre = null; const vise = xt + d * voir;
    let decide = false; const juge = (l, o) => { decide = true; limite = l; if (o) qui = o; return false; }; cases(T, xt, vise + d * 900, (q, k, x, xa, xb, g) => {
      const bord = d > 0 ? xa : xb, bout = d > 0 ? xb : xa; if ((bord - xt) * d <= 0) { dernSeg = g; return; }
      if (g !== dernSeg) { const pr = dernSeg; dernSeg = g; if (pr && pr.q.v.genre === 'ascenseur') { const l = R.leves[pr.voie]; if (Math.abs((l ? l.h : 0) - (pr.sens * d > 0 ? pr.q.v.leve : 0)) > .05) { barre = 'ascenseur'; return juge(sur === null ? bord : sur); } } if (q.canon && !(T.feu && !pr) && pr && !canonPret(T, q, g.sens * d)) { but = sur === null ? bord : sur; fin = true; T.fin = 1; return juge(but); } if (pr && pr.q.canon && !T.feu) { barre = 'canon'; T.auFond = pr; return juge(bord); } if (pr && prot) { // nouvelle voie : personne ne doit y venir en face
          const o = enFace(T, g.voie, g.sens * d); if (o) return juge(sur === null ? bord : sur, o); if (q.v.genre === 'ascenseur' && !ascenseurPret(T, q, g.sens * d)) { barre = 'ascenseur'; T.fin = T.longueur > q.L - 3 ? 1 : 0; fin = !!T.fin; but = sur === null ? bord : sur; return juge(but); } } }
      const nul = !!(q.croise[k] || q.special && q.v.genre !== 'ascenseur'); if (nul) { if (sur === null) sur = bord; if (C.length < 40 && g === (d > 0 ? C[C.length - 1] : C[0]) && !etendre(T, d)) { fin = true; but = sur; } } else { sur = null; if ((bord - vise) * d > 0) return juge(fin ? but : 1e9); }
      const o = prot ? libreCase(T, q, k, x) : 0; if (o) return juge(sur === null ? bord : sur, o);
      for (let i = 0; i < q.points.length; i++) { const p = q.points[i]; if (p.role && p.role.barre && p.leve && Math.abs(p.s - (k + .5) * q.d) <= q.d) { barre = p.objet; return juge(sur === null ? bord : sur); } }
      prendre(T, q, k, x, false);
    });
    if (!decide) limite = fin ? but : sur === null ? 1e9 : sur;
    if (fin && (limite === but || Math.abs(limite) > 1e8)) { T.fin = 1; limite = but; } T.limite = Math.abs(limite) > 1e8 ? 1e9 : intrus ? -1 : (limite - xt) * d - (limite === bord0 ? 0 : 2); T.qui = qui; T.barre = barre;
    // vitesse des courbes : sous le train et devant
    const L = Math.abs(xt - xq); for (let u = -L; u <= v * v / (2 * T.a0) + 8; u += 4) { const x = xt + d * u, g = segEn2(T, x); if (!g) break; const s = sDe(g, x), l = g.q.lim[borne(Math.round(s / 4), 0, g.q.lim.length - 1)], m = u > 0 ? Math.sqrt(l * l + 2 * T.a0 * .8 * u) : l; if (m < vlim) vlim = m; } T.courbe = vlim;
    // gares, freins, élans
    T.gare = 1e9; T.lent = 1e9; const cen = (xt + xq) / 2; let elan = 0, tracte = 0; for (const g of C) { if ((g.x0 + g.L - xt) * d < -L - 30 && d > 0 || d < 0 && (g.x0 - xt) * d < -L - 30) continue; const q = g.q; if (prot && q.v.elan && segCouvre(g, xt, xq)) elan = Math.max(elan, q.v.elan); if (q.canon && segCouvre(g, xt, xq) && !T.feu) elan = Math.max(elan, 80); if (q.v.tracte && segCouvre(g, xt, xq)) { tracte = q.v.tracte; elan = Math.max(elan, tracte); } for (const p of q.points) { if (!p.role) continue; const x = g.sens > 0 ? g.x0 + p.s : g.x0 + g.L - p.s, m = (x - cen) * d, h = (x - xt) * d; if (p.role.arret && !deja(T, p) && m > -3 && m < voir + L) { if (m < T.gare) { T.gare = m; T.garePt = p; } } if (p.role.lent && h < 30 && h > -L - 4) T.lent = Math.min(T.lent, p.role.lent); if (p.role.vite && h < 2 && h > -L) elan = Math.max(elan, prot ? 105 : 215); } }
    T.elan = elan; T.tracte = tracte; if (tracte) { T.lent = Math.min(T.lent, tracte); T.courbe = Math.max(T.courbe, tracte); } if (elan) T.gare = 1e9; T.crampe = false; for (const g of C) if (g.q.special && g.q.v.n && segCouvre(g, xt + d * 90, xq)) T.crampe = true;
  }
  /* un quai déjà servi ne compte plus tant qu'on ne s'en est pas éloigné : on retient son nom (les points du réseau sont refaits à chaque retouche) et le chemin parcouru depuis */
  const cleQuai = p => p.objet || p.voie, deja = (T, p) => { const u = T.quais[cleQuai(p)]; return u !== undefined && T.parcouru - u < 34 + T.longueur * .5; };
  const segCouvre = (g, a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); return g.x0 < hi && g.x0 + g.L > lo; };
  function segEn2(T, x) { for (const g of T.chemin) if (x >= g.x0 && x <= g.x0 + g.L) return g; return null; }
  function enFace(T, voie, sens) { const q = res.voies[voie]; for (const U of liste) { if (U === T || U.hors) continue; const xt = tete(U), xq = queue(U); for (const g of U.chemin) if (g.voie === voie && g.sens * U.dir === -sens && segCouvre(g, xt, xq)) return U.num; } return 0; }
  /* le canon : on n'y entre que par l'arrière, vide, et si le train entier tient sur la voie d'arrivée */
  function canonPret(T, q, sens) { if (sens < 0 || protege() && !apresVol(T, q)) return false; for (let k = 0; k < q.n; k++) if (q.own[k] && q.own[k] !== T.num) return false; return true; }
  function apresVol(T, q) { const p = q.v.paire && M.voies[q.v.paire]; if (!p) return false; if (!protege()) return true; let l = 0, id = p.id, se = 1; const besoin = T.longueur + 26, vus = new Set(); for (let i = 0; i < 24 && l < besoin; i++) { const s = V.suivante(M, id, se); if (!s || !res.voies[s.voie] || res.voies[s.voie].canon) return false; id = s.voie; se = s.sens; if (vus.has(id)) return res.voies[id].L >= T.longueur + 10 || l >= T.longueur + 10; vus.add(id); l += res.voies[id].L; } return l >= besoin; }
  function tirer(T) { // la rame est au fond : place libre à l'arrivée ? alors mèche, puis feu
    const g = T.auFond, v = g.q.v, vol = res.voies[v.paire]; if (!vol) return; T.feu = vol.L + T.longueur + 60; const veh = T.veh; regarder(T); const libre = !protege() || T.limite >= Math.min(vol.L + T.longueur + 8, T.feu) ; if (!libre) { T.feu = 0; regarder(T); return; }
    const juste = vol.v.saut.v, V0 = protege() ? vol.v.elan : juste * (.76 + rnd() * .48); for (const w of veh) if (w.etat === 'rail') { w.v = V0 * T.dir; w.vole = false; } T.v = V0 * T.dir; T.meche = 0; T.auFond = null; const o = M.objets[v.objet] || { x: 0, y: 0, z: 0 }; dire({ genre: 'canon', phase: 'feu', x: o.x, y: o.y + 9, z: o.z, force: 1, ids: [v.objet, T.id, v.id] }); dire({ genre: 'envol', pourquoi: 'canon', x: o.x, y: o.y + 9, z: o.z, force: 1, ids: [T.id] }); }
  R.tirer = function (id) { const o = M.objets[id], v = M.voies[id] || o && M.voies[o.lie]; if (!v || v.genre !== 'canon') return false; for (const T of liste) if (T.auFond && T.auFond.voie === v.id) { T.ordre = true; return true; } return false; };
  function ascenseurPret(T, q, sens) { const l = R.leves[q.id] || (R.leves[q.id] = { h: 0, cible: 0 }); const bas = sens > 0; if (T.longueur > q.L - 3) return false; for (let k = 0; k < q.n; k++) if (q.own[k] && q.own[k] !== T.num) return false; l.cible = bas ? 0 : q.v.leve; return Math.abs(l.h - l.cible) < .05; }

  /* ───────── décider : arrêts, blocages, demi-tours ───────── */
  function decider(T) {
    if (T.rhabiller && !T.chemin.some(g => drole(g.q) && segCouvre(g, avant(T), arriere(T)))) { rhabiller(T); return; }
    regarder(T); const dt = .05, v = Math.abs(T.v), prot = protege();
    if (T.pause > 0) { T.pause -= dt; if (T.pause <= 0) { if (T.apresPause) { const f = T.apresPause; T.apresPause = null; f(); } } }
    const w0 = T.veh[0], loin = !T.borne || hyp(w0.x3 - T.borne[0], w0.y3 - T.borne[1], w0.z3 - T.borne[2]) > 26; if (loin) { T.borne = [w0.x3, w0.y3, w0.z3]; T.gigote = false; } if (T.pause > 0 && T.arret === 'gare' && !loin) { /* à quai : le temps ne compte pas, mais ne s'efface pas */ } else if (loin || T.main || T.consigne === 0 || T.monte || T.barre) T.immobile = 0; else if (prot && (T.immobile = (T.immobile || 0) + dt) > 62 + T.patience) { // vraiment coincé : demi-tour s'il y a la place, sinon la grue l'emmène ailleurs, sinon au garage
      T.immobile = 52; if (!T.gigote && derriereLibre(T)) { T.gigote = true; demiTour(T, 'recule'); return; } T.gigote = false; const s0 = T.t.sens; T.patience = 1 + rnd() * 6; const vs = Object.keys(res.voies), v = vs[rnd() * vs.length | 0]; if (placer(T, v, rnd() * res.voies[v].L, rnd() < .5 ? 1 : -1)) grutier(T); else { T.boite = 25 + rnd() * 20; dire({ genre: 'grue', x: T.veh[0].x3, y: T.veh[0].y3, z: T.veh[0].z3, force: 1, garage: true, ids: [T.id] }); } void s0; return; }
    const g0 = segEn(T, (tete(T) + queue(T)) / 2); if (g0.q.v.genre === 'ascenseur' && !T.monte && v < 1 && couvert(T, g0)) { const l = R.leves[g0.voie]; if (l && T.ascFait !== g0) { T.monte = g0; l.cible = l.h < g0.q.v.leve / 2 ? g0.q.v.leve : 0; dire({ genre: 'ascenseur', ids: [g0.voie, T.id], x: 0, y: 0, z: 0, force: 1 }); } } if (T.monte) { const l = R.leves[T.monte.voie]; if (!l || Math.abs(l.h - l.cible) < .05) { T.ascFait = T.monte; T.monte = null; if (l && (l.h > 1) !== (T.monteSens > 0)) { /* la sortie est du bon côté */ } } }
    if (T.auFond && T.barre === 'canon' && v < 4 && T.limite < 3) { const vo = T.auFond.q.v; T.immobile = 0; if (!T.meche) { if (!vo.reglages || !vo.reglages.attend || T.ordre) { T.meche = 1.25; T.ordre = false; T.arret = 'canon'; const o = M.objets[vo.objet]; if (GR.decor && GR.decor.declencher && o) GR.decor.declencher(vo.objet); dire({ genre: 'canon', phase: 'meche', x: o ? o.x : 0, y: o ? o.y + 9 : 0, z: o ? o.z : 0, force: .5, ids: [vo.objet, T.id, vo.id] }); } } else if ((T.meche -= dt) <= 0) { tirer(T); if (T.auFond) T.meche = .5; else T.arret = null; } return; }
    if (T.feu) { let dedans = false; for (const g of T.chemin) if ((g.q.canon || g.q.v.genre === 'vol') && segCouvre(g, tete(T), queue(T))) dedans = true; if (!dedans) { T.feu = 0; dire({ genre: 'atterrit', pourquoi: 'canon', x: T.veh[0].x3, y: T.veh[0].y3, z: T.veh[0].z3, force: .6, ids: [T.id] }); } }
    if (T.ascFait && !segCouvre(T.ascFait, tete(T), queue(T))) T.ascFait = null;
    const ici = liste.length; // arrivée en gare
    if (T.gare < 1.2 && v < 3 && !(T.pause > 0) && T.garePt) { const p = T.garePt; T.quais[cleQuai(p)] = T.parcouru; T.gare = 1e9; T.pause = p.role.arret * (.8 + .5 * rnd()); T.arret = 'gare'; T.arrets++; const e = pointXYZ(p); dire({ genre: 'gare', x: e.x, y: e.y, z: e.z, force: 1, ids: [p.objet || p.voie, T.id] }); T.apresPause = () => { T.arret = null; dire({ genre: 'depart', x: e.x, y: e.y, z: e.z, force: 1, ids: [p.objet || p.voie, T.id] }); }; }
    if (T.main || T.pause > 0 || T.monte || !prot) { T.attente = 0; if (!prot && T.fin && !T.main && v < 2 && T.limite < 4 && !(T.pause > 0)) demiTour(T, 'bout'); return; }
    if (T.recule) { if (!(T.conseil > R.t) || v > 6) T.recule = false; else if (v < 1.5 && derriereLibre(T)) { T.recule = false; T.patience = rnd() * 2; demiTour(T, 'recule'); return; } }
    if (T.limite < 4 && v < 1.5) { T.attente += dt; if (T.fin) { if (T.attente > .8) demiTour(T, 'bout'); return; } } else { if (v > 4) { T.attente = 0; T.evite = null; if (T.arret && T.arret !== 'gare' && T.arret !== 'pause' && !(T.pause > 0)) T.arret = null; } return; }
    if (T.barre) { return; }
    T.arret = 'attente'; const U = T.qui && liste.find(u => u.num === T.qui);
    if (T.attente < 1.2 + T.patience || !U) { if (!U && T.attente > 4) demiTour(T, 'coince'); return; }
    // d'abord une autre branche, si l'aiguille est encore devant
    if (!T.essai || R.t - T.essai > 3) { T.essai = R.t; if (autreBranche(T)) return; }
    if (U !== T && U.pause > 0 && !U.main) return;
    // suivre la file de ceux qui s'attendent
    const vus = new Set([T.num]); let W = U, cycle = W === T, gare = false; for (let i = 0; i < liste.length && !cycle; i++) { if (vus.has(W.num)) { cycle = true; break; } vus.add(W.num); if (Math.abs(W.v) > 2 || W.pause > 0 && !W.main) { gare = true; break; } if (W.main || W.consigne === 0) { cycle = true; break; } if (!W.qui) break; W = liste.find(u => u.num === W.qui) || W; }
    if (gare && T.attente < 14) return; if (!cycle && T.attente < 6) return;
    if (!(T.conseil > R.t)) conseil(T);
  }
  /* nez à nez : on compte, de chaque côté, qui devrait reculer pour faire de la place (celui de devant, celui qui le suit…). La file la moins chère recule en entier, sa queue d'abord ; les autres attendent sans bouger. Peu à peu, tout le monde tourne dans le même sens */
  function conseil(T) {
    const par = n => liste.find(u => u.num === n), suite = []; let W = T; while (W && !suite.includes(W)) { suite.push(W); W = W.qui ? par(W.qui) : null; } const tour = W ? suite.slice(suite.indexOf(W)) : suite.slice(-1).concat(suite.length > 1 ? suite.slice(-2, -1) : []);
    let mieux = null, mc = 1e9; for (const u of tour) { const file = [u]; let c = 0, x = u; for (;;) { c += 100 + x.longueur * .4 + (x.aRecule > R.t - 45 ? 160 : 0) + (x.main || x.consigne === 0 ? 1e5 : 0) - 90 * (segEn(x, x.veh[0].x).q.flux || 0) * -segEn(x, x.veh[0].x).sens * x.dir; const b = quiDerriere(x); if (b === 0) break; const B = b > 0 && par(b); if (!B || file.includes(B) || B !== u && tour.includes(B)) { c += 1e4; break; } if (!suit(B, x)) c += B.limite > 25 || Math.abs(B.v) > 3 ? 40 : 600; file.push(B); x = B; } c += rnd() * 25; if (c < mc) { mc = c; mieux = file; } }
    const fin = R.t + 22; for (const u of tour) { u.recule = false; u.conseil = fin; } if (mieux && mc < 9e3) for (const u of mieux) { u.conseil = fin; if (u === mieux[0] || Math.abs(u.v) < 3) { u.recule = true; u.aRecule = R.t; } } }
  const bout3 = (T, d) => T.vue.vehicules[(d > 0) === (T.dir > 0) ? 0 : T.veh.length - 1];
  function suit(B, X) { const r = bout3(X, -1), f = bout3(B, 1), q = bout3(B, -1); return hyp(r.x - f.x, r.z - f.z) < hyp(r.x - q.x, r.z - q.z); } // B est-il tourné vers la queue de X ?
  const couvert = (T, g) => { const a = tete(T), b = queue(T); return Math.min(a, b) >= g.x0 - .5 && Math.max(a, b) <= g.x0 + g.L + .5; };
  function autreBranche(T) { // si le nœud suivant est une aiguille prise par la pointe et pas encore atteint
    const d = T.dir, C = T.chemin, xt = tete(T), i0 = C.findIndex(g => xt >= g.x0 - .01 && xt <= g.x0 + g.L + .01); if (i0 < 0) return false; const j = i0 + d; if (!C[j]) return false; const s = V.suivante(M, C[i0].voie, C[i0].sens * d); if (!s || !s.branche || M.noeuds[s.noeud].fixe) return false; const anc = C[j].voie; if (d > 0) C.splice(j); else { C.splice(0, j + 1); T.ici = 0; } T.evite = anc; const ok = etendre(T, d); if (!ok) return false; const nv = d > 0 ? C[C.length - 1] : C[0]; if (nv.voie === anc) return false; T.attente = 0; return true; }
  function quiDerriere(T) { const d = -T.dir, xq = queue(T), C = T.chemin; let fin = false, qui = 0, l = 0; for (let n = 0; n < 6; n++) { const g = d > 0 ? C[C.length - 1] : C[0], b = d > 0 ? g.x0 + g.L : g.x0; if ((b - xq) * d > 40) break; if (!etendre(T, d)) { fin = true; break; } } cases(T, xq, xq + d * 40, (q, k, x) => { if (q.own[k] === T.num && q.corps[k] && Math.abs(q.ox[k] - x) < 20) return; const o = libreCase(T, q, k, x); if (o) { qui = o; return false; } l++; }); return l >= 2 ? 0 : qui && qui !== T.num ? qui : fin ? -1 : qui ? -1 : 0; }
  const derriereLibre = T => quiDerriere(T) === 0;
  function demiTour(T, pourquoi) { T.dir = -T.dir; T.attente = 0; T.pause = pourquoi === 'bout' ? .7 : .5; T.arret = pourquoi; T.evite = null; T.essai = R.t; T.tours++; const C = T.chemin; // au-delà de la nouvelle tête, le chemin se rechoisit
    const xt = tete(T), xq = queue(T); oublier(T, Math.min(xt, xq) - 1, Math.max(xt, xq) + 1); T.apresPause = () => { T.arret = null; }; const e = T.veh[T.dir > 0 ? 0 : T.veh.length - 1]; dire({ genre: 'demi-tour', pourquoi, x: e.x3 || 0, y: e.y3 || 0, z: e.z3 || 0, force: 1, ids: [T.id] }); }
  function pointXYZ(p) { const q = res.voies[p.voie]; return q ? q.c.en(p.s, {}) : { x: 0, y: 0, z: 0 }; }

  /* ───────── poser un train sur la voie ───────── */
  let num = 1;
  function creer(t) {
    const veh = (t.vehicules && t.vehicules.length ? t.vehicules : [{ modele: 'loco' }]).map((d, i) => ({ id: t.id + ':' + i, i, f: GR.mecanique(d), x: 0, v: 0, tension: 0, lie: i > 0, etat: 'rail', roulis: 0, vr: 0, saut: 0, vs: 0, roues: 0, joint: 0, x3: 0, y3: 0, z3: 0, d }));
    const T = { id: t.id, t, num: num++, veh, chemin: [], dir: 1, v: 0, cases: [], pause: 0, attente: 0, patience: rnd() * 2, limite: 1e9, courbe: 1e9, gare: 1e9, lent: 1e9, elan: 0, arrets: 0, tours: 0, parcouru: 0, quais: {}, vues: {}, main: t.conduite === 'main', manette: 0, frein: 0, consigne: t.consigne, phase: rnd() * 6 | 0, hors: true, effort: 0 };
    mesurer(T); const vv = R.trains[t.id] = { id: t.id, s: 0, v: 0, voie: null, sens: 1, vapeur: 0, effort: 0, arret: null, patine: false, vehicules: veh.map(v => ({ id: v.id, x: 0, y: -500, z: 0, q: [0, 0, 0, 1], roues: 0, etat: 'range', penche: 0, tension: 0 })) }; T.vue = vv; liste.push(T); return T;
  }
  function mesurer(T) { let l = 0, m = 0, f = 0, vm = 0, p = 0, nm = 0; T.veh.forEach((v, i) => { l += v.f.long + (i ? ecart(T, i) : 0); m += v.f.masse; if (v.f.moteur) { f += v.f.force; p += v.f.puissance; vm = Math.max(vm, v.f.vmax); nm++; } }); T.longueur = l; T.masse = m; T.force = f; T.puissance = p; T.vmax = vm || 0; T.moteurs = nm; }
  const ecart = (T, i) => (GR.vehicule ? .2 : .9) + .3 * T.veh[i - 1].f.jeu; // espace entre deux caisses, attelage au repos
  function etaler(T, x) { let u = x; T.veh.forEach((v, i) => { u -= i ? T.veh[i - 1].f.long / 2 + ecart(T, i) + v.f.long / 2 : v.f.long / 2; v.x = u; v.v = 0; v.etat = 'rail'; v.roulis = v.vr = v.saut = v.vs = 0; v.lie = i > 0; v.joint = Math.floor(u / JOINT); }); T.v = 0; }
  function essayer(T, voie, s, sens) { // avant du train en s, dans le sens donné ; faux si ça ne tient pas ou si c'est pris
    const q = res.voies[voie]; if (!q || q.v.n || q.canon || q.v.genre === 'ascenseur') return false; T.chemin = [seg(voie, sens, 0)]; T.ici = 0; const x = sens > 0 ? s : q.L - s; etaler(T, x); for (let n = 0; n < 40 && T.chemin[0].x0 > arriere(T) - 2; n++) if (!etendre(T, -1)) return false; if (avant(T) > q.L - 1) return false;
    return tient(T); }
  function tient(T) { // la place est-elle libre, d'un bout à l'autre ? alors on la prend
    let ok = true; const vues = new Map(); cases(T, arriere(T) - 1, avant(T) + 1, (w, k, u) => { if (w.v.n || w.canon || w.v.genre === 'ascenseur') ok = false; if (libreCase(T, w, k, u)) ok = false; const c = w.rang * 4096 + k; if (vues.has(c) && Math.abs(vues.get(c) - u) > 6) ok = false; vues.set(c, u); for (let i = 0; ok && i < w.conf[k].length; i += 2) { const c2 = w.conf[k][i].rang * 4096 + w.conf[k][i + 1]; if (vues.has(c2) && Math.abs(vues.get(c2) - u) > 26) ok = false; } return ok; }); if (!ok) return false;
    T.hors = false; rendre(T); cases(T, arriere(T) - 1, avant(T) + 1, (w, k, u) => prendre(T, w, k, u, true)); return true; }
  function placer(T, voie, s, sens) {
    sens = sens || 1; rendre(T); if (sale) refaireReseau(); let plein = T.longueur + 14, total = 0, nb = 1; for (const U of liste) if (U !== T && !U.hors) { plein += U.longueur + 14; nb++; } for (const id in res.voies) total += res.voies[id].L; if (protege() && plein > Math.max(total * (nb > 3 ? res.tordu ? .42 : .5 : nb > 2 ? .6 : .75), T.longueur + 15)) { T.hors = true; T.chemin = []; T.arret = 'boite'; T.pleine = true; return false; } T.pleine = false; const L = Object.keys(res.voies).sort((a, b) => (b === voie) - (a === voie) || res.voies[b].L - res.voies[a].L);
    for (const id of L) { const q = res.voies[id], s0 = id === voie && s !== undefined && s !== null ? s : sens > 0 ? Math.min(q.L - 2, T.longueur + 4) : Math.max(2, q.L - T.longueur - 4), n = Math.ceil(q.L / 8); for (let i = 0; i <= n; i++) for (const e of i ? [1, -1] : [1]) for (const k of i % 6 === 5 || i === n ? [sens, -sens] : [sens]) { let w = s0 + e * i * 8; if (q.v.ferme || q.v.debut && q.v.debut === q.v.fin) w = (w % q.L + q.L) % q.L; if (w < 0 || w > q.L) continue; if (essayer(T, id, w, k)) { T.pause = T.pause || .3; T.immobile = 0; T.arret = null; T.dir = 1; return true; } } }
    T.hors = true; T.chemin = []; T.arret = 'boite'; return false; }
  /* la petite grue : emporte un train d'une pose à l'autre, en arc */
  function grutier(T, duree) { T.grue = duree || 1.5; T.grueD = T.grue; T.fige = true; for (let i = 0; i < T.veh.length; i++) { const o = T.vue.vehicules[i]; T.veh[i].de = o.y < -100 || T.duGarage ? 'haut' : { x: o.x, y: o.y, z: o.z, q: o.q.slice() }; } const w = T.vue.vehicules[0]; dire({ genre: 'grue', x: w.x, y: w.y, z: w.z, force: 1, ids: [T.id] }); }

  /* après une retouche des voies : chaque train garde sa place si ses rails existent encore */
  function recaler(T, vieux) {
    if (T.hors) return; const lo = arriere(T) - 1, hi = avant(T) + 1, C = T.chemin; let ok = true; for (const g of C) if (g.x0 < hi && g.x0 + g.L > lo && (!res.voies[g.voie] || res.voies[g.voie].c !== g.q.c)) ok = false;
    if (ok) { T.chemin = C.filter(g => g.x0 < hi && g.x0 + g.L > lo); for (const g of T.chemin) g.q = res.voies[g.voie]; T.ici = 0; for (let i = 1; i < T.chemin.length; i++) { const a = T.chemin[i - 1], b = T.chemin[i]; if (!lies(a, b)) ok = false; } if (ok) return; }
    // retrouver sa place d'après le terrain : la queue d'abord, puis de proche en proche
    const ps = []; for (let x = lo + 1.5; x < hi; x += 4) { const e = {}; if (poseXYZ(T, x, e)) ps.push([x, e.x, e.y, e.z, e.tx, e.tz, e.ty]); } const suite = []; const r = {}, f = {}; for (const p of ps) { let m = null; for (const id in res.voies) { const q = res.voies[id]; q.c.proche(p[1], p[2], p[3], r); if (r.d < 1.2 && (!m || r.d < m.d - .05)) { q.c.en(r.s, f); const c = f.tx * p[4] + f.tz * p[5] + f.ty * p[6]; if (Math.abs(c) > .9) m = { id, s: r.s, d: r.d, sens: c > 0 ? 1 : -1 }; } } if (!m) { suite.length = 0; break; } const der = suite[suite.length - 1]; if (!der || der.voie !== m.id || der.sens !== m.sens) suite.push({ voie: m.id, sens: m.sens, x: p[0], s: m.s }); }
    if (suite.length) { const q = res.voies[suite[0].voie], x0 = suite[0].sens > 0 ? suite[0].x - suite[0].s : suite[0].x - (q.L - suite[0].s); const N = [seg(suite[0].voie, suite[0].sens, x0)]; let bon = true; for (let i = 1; i < suite.length && bon; i++) { const a = N[N.length - 1], b = suite[i]; let t = null; const n = noeudDe(a); for (let k = 1; k < 5 && !t; k++) { const w = V.suivante(M, a.voie, a.sens, k); if (w && w.voie === b.voie && w.sens === b.sens) t = w; } if (!t) bon = false; else N.push(seg(b.voie, b.sens, a.x0 + a.L)); } if (bon) { const C0 = T.chemin; T.chemin = N; T.ici = 0; let g = 0; while (T.chemin[0].x0 > arriere(T) && g++ < 9 && etendre(T, -1)); while (T.chemin[T.chemin.length - 1].x0 + T.chemin[T.chemin.length - 1].L < avant(T) && g++ < 18 && etendre(T, 1)); const a = T.chemin[0], b = T.chemin[T.chemin.length - 1]; if (a.x0 <= arriere(T) + .5 && b.x0 + b.L >= avant(T) - .5) return; } }
    T.hors = true; T.chemin = [];
  }
  function noeudDe(g) { const v = M.voies[g.voie]; return v && (g.sens > 0 ? v.fin : v.debut); }
  function lies(a, b) { for (let k = 1; k < 5; k++) { const w = V.suivante(M, a.voie, a.sens, k); if (w && w.voie === b.voie && w.sens === b.sens) return true; } return false; }
  function poseXYZ(T, x, e) { const g = segEn(T, x); if (!g) return false; g.q.c.en(borne(sDe(g, x), 0, g.L), e); if (g.sens < 0) { e.tx = -e.tx; e.ty = -e.ty; e.tz = -e.tz; e.courbure = -e.courbure; } const l = R.leves[g.voie]; if (l) e.y += l.h; e.g = g; const dep = x < g.x0 ? x - g.x0 : x > g.x0 + g.L ? x - g.x0 - g.L : 0; if (dep) { e.x += e.tx * dep; e.y += e.ty * dep; e.z += e.tz * dep; } return true; }
  R._.poseXYZ = poseXYZ; R._.segEn = segEn; R._.placer = placer; R._.grutier = grutier; R._.etaler = etaler; R._.avant = avant; R._.arriere = arriere; R._.protege = protege; R._.ecart = ecart;

  /* ───────── un pas de physique ───────── */
  const eA = {}, eB = {};
  /* la garde : R.gardes = boules { x, y, z, r } qu'aucun train ne doit traverser (le chat) ; rend la distance libre devant la tête */
  const eG = {};
  function garde(T, d) {
    const G = R.gardes; if (!G || !G.length || T.grue > 0) return 1e9; const v = Math.abs(T.v), voir = v * v / 140 + 30, x0 = tete(T), w0 = T.veh[d > 0 ? 0 : T.veh.length - 1];
    let pres = false; for (const q of G) if (Math.abs(q.x - (w0.x3 || 0)) < voir + 40 && Math.abs(q.z - (w0.z3 || 0)) < voir + 40) { pres = true; break; } if (!pres) return 1e9;
    for (let n = 0; n < 6; n++) { const C = T.chemin, g = d > 0 ? C[C.length - 1] : C[0], b = d > 0 ? g.x0 + g.L : g.x0; if ((b - x0) * d > voir || !etendre(T, d)) break; }
    for (let s = 0; s <= voir; s += 2.5) { if (!poseXYZ(T, x0 + d * s, eG)) break; for (const q of G) { const dx = q.x - eG.x, dz = q.z - eG.z, l = q.r + 3.6; if (dx * dx + dz * dz < l * l && q.y + q.r > eG.y + .5 && q.y - q.r < eG.y + 9) return Math.max(0, s - 2.5); } }
    return 1e9;
  }
  function pousser(T) {
    if (T.hors) return; const V0 = T.veh, n = V0.length, prot = protege(), Gp = GR.G; if (T.fige) return;
    // vitesse voulue
    let vis, roueLibre = false; const cons = T.consigne === undefined || T.consigne === null ? .6 : T.consigne, vm = T.vmax || 40; let force = 0, frein = 0; const v = T.v, d = T.dir;
    if (T.main) { const m = T.manette, dm = m < 0 ? -1 : 1; if (Math.abs(v) < 2 && m && dm !== d && !T.fige) { T.dir = dm; } vis = (prot ? Math.abs(m) * vm * 1.15 : Math.abs(m) * vm * 1.5 + m * m * 45) * (m * d >= 0 ? 1 : 0); if (T.frein) vis *= 1 - T.frein; }
    else vis = cons * vm * (prot ? 1 : 1.6) + (prot ? 0 : cons * cons * 25);
    if (!T.moteurs || T.cassee) { vis = 0; if (!prot) roueLibre = true; }
    if (T.pause > 0 && !T.main || T.monte) vis = 0;
    if (prot || !T.main) { if (prot) { vis = Math.min(vis, T.courbe); if (T.limite < 1e8) vis = Math.min(vis, Math.sqrt(2 * T.a0 * Math.max(0, T.limite - Math.abs(T.fait)))); if (T.elan) vis = Math.max(vis, Math.min(T.elan, T.limite < 1e8 ? Math.sqrt(2 * T.a0 * Math.max(0, T.limite - Math.abs(T.fait))) : T.elan)); } vis = Math.min(vis, T.lent); if (!T.main && T.gare < 1e8) vis = Math.min(vis, Math.max(T.gare - Math.abs(T.fait) > .3 ? 3 : 0, Math.sqrt(2 * 26 * Math.max(0, T.gare - Math.abs(T.fait))))); }
    if (!prot && T.elan) vis = T.tracte ? Math.min(T.tracte, T.limite < 1e8 ? Math.sqrt(2 * T.a0 * Math.max(0, T.limite - Math.abs(T.fait))) : 1e9) : Math.max(vis, T.elan); if (T.feu && !prot) { vis = Math.max(vis, Math.abs(v)); }
    const libre = garde(T, d); if (libre < 1e8) vis = Math.min(vis, Math.sqrt(140 * libre)); T.vue.garde = libre < 3;
    const vd = v * d; let a = borne((vis - vd) * 5, prot ? -420 : -110, prot ? 55 : 80); if (T.main && !T.frein && a < 0 && !prot && T.manette * d >= 0) a = Math.max(a, -6); if (roueLibre && a < 0) a = Math.max(a, -9); // en roue libre
    if ((prot || T.barre === 'canon' || T.tracte) && T.limite < 1e8 && vd > .5) { const D = T.limite - Math.abs(T.fait), b = D <= .2 ? 420 : vd * vd / (2 * D); if (b > T.a0 * .75) a = Math.min(a, -b * 1.12); if (D <= 0) for (let i = 0; i < n; i++) V0[i].v *= .8; }
    if (libre < 1e8) { const va = v * d; if (libre <= .6) { for (let i = 0; i < n; i++) if (V0[i].v * d > 0) V0[i].v = 0; a = Math.min(a, -60); } else if (va > .5) { const b = va * va / (2 * libre); if (b > 50) a = Math.min(a, -b * 1.15); } }
    let effort = 0, patine = false;
    if (a > 0 && T.moteurs) { // traction : puissance, adhérence ; un coup de pouce caché si le réseau est protégé
      const boost = prot ? 1 : 2.6, besoin = T.masse * (a / Gp + .012) + T.poids; let dispo = 0; for (let i = 0; i < n; i++) { const w = V0[i]; if (!w.f.moteur || w.etat !== 'rail') { w.tr = 0; continue; } const adh = w.f.adherence * w.f.masse * (T.huile ? .25 : 1) * (T.crem || w.f.cremaillere ? 4 : 1), fm = Math.min(w.f.force * 1.7, w.f.puissance / Math.max(12, Math.abs(v))) * boost; if (fm > adh * 1.02 && besoin > adh && Math.abs(v) < 14) patine = true; w.tr = Math.min(fm, adh * (prot ? 1.15 : 1.9)); dispo += w.tr; }
      const k = dispo > 0 ? borne(besoin / dispo, 0, 1) : 0; effort = k; for (let i = 0; i < n; i++) if (V0[i].f.moteur && V0[i].etat === 'rail') V0[i].fo = V0[i].tr * k * d * Gp; else V0[i].fo = 0;
      if (prot && besoin > dispo) { const plus = (besoin - dispo) / T.masse * Gp * d; T.peine = 1; for (let i = 0; i < n; i++) V0[i].fo += plus * V0[i].f.masse; } else T.peine = 0;
      if (T.elan) { const p = borne((T.elan - vd) * 6, 0, 420) * d; for (let i = 0; i < n; i++) V0[i].fo = p * V0[i].f.masse + V0[i].f.masse * Gp * V0[i].pente; }
    } else { // freinage réparti
      const b = -a, f = b; for (let i = 0; i < n; i++) V0[i].fo = 0; frein = f; effort = -Math.min(1, b / 120); }
    // forces par véhicule
    let poids = 0; for (let i = 0; i < n; i++) { const w = V0[i]; if (w.etat !== 'rail') { w.a = 0; continue; } let f = w.fo / w.f.masse - Gp * w.pente; poids += w.f.masse * w.pente * d; const res = Gp * .009 + Math.abs(w.kap) * w.v * w.v * .02 + .0006 * w.v * w.v; let fr = res; if (frein) fr += frein + (prot ? Math.max(0, -Gp * w.pente * d) : 0); w.fr = fr; w.a = f; } T.poids = poids;
    // attelages : jeu puis ressort (étiré ou comprimé), amortis
    let casse = -1; for (let i = 1; i < n; i++) { const p = V0[i - 1], q = V0[i]; if (p.etat !== 'rail' || q.etat !== 'rail') { q.tension = 0; continue; } const rep = (p.f.long + q.f.long) / 2 + ecart(T, i), jeu = Math.min(.8, q.f.jeu * .5), e = p.x - q.x - rep, vr = p.v - q.v, mu = p.f.masse * q.f.masse / (p.f.masse + q.f.masse); let f = 0; if (e > jeu && q.lie) f = (e - jeu) * 1300 * mu + vr * 22 * mu; else if (e < -jeu) f = (e + jeu) * 1700 * mu + vr * 26 * mu; else if (q.lie) f = vr * 1.6 * mu; if (e < -1.4) f += (e + 1.4) * 9000 * mu; const lim = 2600 * mu; f = borne(f, -lim * 3, lim); q.tension = f / (mu * 1300); if (!prot && q.lie && f > q.f.casse * Gp * 1.4) casse = i; p.a -= f / p.f.masse; q.a += f / q.f.masse; }
    if (casse > 0) { V0[casse].lie = false; const w = V0[casse]; dire({ genre: 'decroche', x: w.x3, y: w.y3, z: w.z3, force: .5, ids: [w.id] }); }
    let sv = 0, sm = 0; for (let i = 0; i < n; i++) { const w = V0[i]; if (w.etat !== 'rail') continue; let nv = w.v + w.a * DT; const df = w.fr * DT; nv = nv > df ? nv - df : nv < -df ? nv + df : 0; w.v = nv; if (libre <= .6 && nv * d > 0) nv = w.v = 0; w.x += nv * DT; w.roues += nv * DT; sv += nv * w.f.masse; sm += w.f.masse; } T.v = sm ? sv / sm : 0; T.fait += T.v * DT; T.parcouru += Math.abs(T.v) * DT; T.effort = effort; T.patine = patine;
  }
  /* suivre la voie : pente, courbure, roulis, joints, points du bord de voie */
  function sentir(T, dt) {
    if (T.hors) return; const n = T.veh.length, Gp = GR.G, prot = protege(); T.huile = false; T.crem = false;
    for (let i = 0; i < n; i++) { const w = T.veh[i]; if (w.etat !== 'rail') continue; const g = segEn(T, w.x), s = borne(sDe(g, w.x), 0, g.L), Tb = g.q.c.T, k = Math.min(g.q.c.m - 1, Math.round(s / g.q.c.ds)) * V.NC, sg = g.sens; w.pente = Tb[k + 4] * sg; w.kap = Tb[k + 9]; w.dev = Tb[k + 10]; w.ny = Tb[k + 7]; if (g.q.crem) T.crem = true; if (g.q.canon) { w.pente = 0; w.kap = 0; w.dev = 0; w.ny = 1; } else if (g.q.v.tracte) w.pente = 0;
      // roulis : on penche vers l'extérieur de la courbe, on revient en se balançant
      const la = (w.v * w.v * w.kap * sg - Gp * Math.sin(w.dev) * sg), m = la / Gp, cible = borne(m * .55, -.22, .22); w.lat = m; let ra = (cible - w.roulis) * 190 - w.vr * 7; const bas = Math.abs(m) * w.f.hcg / 1.2; if (!prot && !g.q.v.n && bas > 1) { ra = Math.sign(m) * (bas - 1) * 60 + Math.sign(m) * 6 - w.vr * 1.5; } w.vr += ra * dt; w.roulis += w.vr * dt; if (prot) w.roulis = borne(w.roulis, -.3, .3);
      w.vs += (-w.saut * 900 - w.vs * 18) * dt; w.saut += w.vs * dt;
      const j = Math.floor(w.x / JOINT); if (j !== w.joint) { w.joint = j; const f = Math.min(1, Math.abs(w.v) / 70); w.vs += 3.2 * f; w.vr += (rnd() - .5) * .5 * f; if (ecouteurs.length) dire({ genre: 'joint', x: w.x3, y: w.y3, z: w.z3, force: f, ids: [T.id, w.id] }); }
      const P = g.q.points; if (P.length) { const s0 = w.s0; if (w.g0 === g && s0 !== undefined) for (let q = 0; q < P.length; q++) { const p = P[q]; if ((s0 < p.s) !== (s < p.s)) { p.n++; if (p.role && p.role.glisse) T.huile = true; if (p.role && p.role.secoue) { w.vs += 9; w.vr += .8; } dire({ genre: 'capteur', x: w.x3, y: w.y3, z: w.z3, force: Math.min(1, Math.abs(w.v) / 80), ids: [p.objet, T.id], rang: i, tete: T.dir > 0 ? i === 0 : i === n - 1, queue: T.dir > 0 ? i === n - 1 : i === 0, sens: Math.sign(w.v) }); } } w.s0 = s; w.g0 = g; } else w.g0 = null;
      if (g !== w.gA) { if (i === (T.dir > 0 ? 0 : n - 1)) { const a = w.gA; w.gA = g; T.vues[g.voie] = (T.vues[g.voie] || 0) * .8 + 1; g.q.flux = (g.q.flux || 0) * .65 + .35 * g.sens * T.dir; for (const u in T.vues) if (u !== g.voie) T.vues[u] *= .85; const s2 = a && (T.dir > 0 ? g.par : a.parA); if (s2 && s2.branche && M.noeuds[s2.noeud]) { const an = R.aiguilles[s2.noeud]; R.aiguilles[s2.noeud] = s2.branche; if (an !== s2.branche) dire({ genre: 'aiguille', x: w.x3, y: w.y3, z: w.z3, force: .6, ids: [s2.noeud, T.id] }); } } else w.gA = g; }
    }
  }
  /* la pose dessinée : deux essieux sur la courbe */
  function poser(T, extra) {
    const vv = T.vue; vv.v = T.v * T.dir; vv.effort = T.effort; vv.patine = T.patine; vv.arret = T.arret; vv.pleine = !!T.pleine; vv.sensMarche = T.dir; vv.vapeur = borne(.12 + Math.max(0, T.effort) * .9, 0, 1) * (T.moteurs ? 1 : 0); vv.hors = T.hors; vv.consigne = T.consigne; vv.longueur = T.longueur;
    if (T.hors) { for (let i = 0; i < T.veh.length; i++) if (T.veh[i].etat === 'rail') vv.vehicules[i].etat = 'range'; return; }
    { const g = segEn(T, T.veh[0].x); vv.voie = g.voie; vv.s = borne(sDe(g, T.veh[0].x), 0, g.L); vv.sens = g.sens; }
    for (let i = 0; i < T.veh.length; i++) { const w = T.veh[i], o = vv.vehicules[i]; o.etat = w.etat; if (w.etat !== 'rail') continue; const x = w.x + w.v * extra, h = w.f.empattement / 2; const gs = segEn(T, x), vg = gs.q.v, partic = gs.q.canon || vg.genre === 'vol' || vg.tracte; o.ech = 1; o.pendu = 0; if (partic) { if (!particulier(T, w, o, gs, x, h)) { o.etat = 'range'; w.x3 = o.x = eA.x; w.y3 = o.y = eA.y; w.z3 = o.z = eA.z; continue; } } else { poseXYZ(T, x + h, eA); poseXYZ(T, x - h, eB); if (gs.q.special && gs.q.v.genre === 'canon') void 0; }
      let X = eA.x - eB.x, Y = eA.y - eB.y, Z = eA.z - eB.z, l = hyp(X, Y, Z) || 1; X /= l; Y /= l; Z /= l; let ux = eA.nx + eB.nx, uy = eA.ny + eB.ny, uz = eA.nz + eB.nz; const p = ux * X + uy * Y + uz * Z; ux -= p * X; uy -= p * Y; uz -= p * Z; l = hyp(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      let bx = Y * uz - Z * uy, by = Z * ux - X * uz, bz = X * uy - Y * ux; const r = -w.roulis; if (r) { const c = Math.cos(r), s = Math.sin(r), a = ux * c + bx * s, b = uy * c + by * s, d = uz * c + bz * s; bx = bx * c - ux * s; by = by * c - uy * s; bz = bz * c - uz * s; ux = a; uy = b; uz = d; }
      const cote = Math.abs(w.roulis) > .05 ? -Math.sign(w.roulis) * 1.2 * (Math.abs(w.roulis) - .05) : 0; const sa = w.saut; // au-delà d'un petit balancement, il pivote sur le rail extérieur
      o.x = (eA.x + eB.x) / 2 + ux * sa; o.y = (eA.y + eB.y) / 2 + uy * sa + Math.abs(cote); o.z = (eA.z + eB.z) / 2 + uz * sa; quat(X, Y, Z, ux, uy, uz, bx, by, bz, o.q); o.roues = w.roues; o.penche = w.roulis; o.tension = w.tension; o.lie = w.lie; if (T.grue > 0 && w.de) { const u = 1 - (T.grue / T.grueD), e = borne(u * 1.5 - i / T.veh.length * .5, 0, 1), k = e * e * (3 - 2 * e), a = w.de === 'haut' ? { x: o.x, y: o.y + 42, z: o.z, q: o.q.slice() } : w.de, dq = a.q[0] * o.q[0] + a.q[1] * o.q[1] + a.q[2] * o.q[2] + a.q[3] * o.q[3] < 0 ? -1 : 1; o.etat = 'grue'; o.x = a.x + (o.x - a.x) * k; o.z = a.z + (o.z - a.z) * k; o.y = a.y + (o.y - a.y) * k + Math.sin(Math.PI * e) * 16; let l = 0; for (let c = 0; c < 4; c++) { o.q[c] = a.q[c] * dq * (1 - k) + o.q[c] * k; l += o.q[c] * o.q[c]; } l = Math.sqrt(l) || 1; for (let c = 0; c < 4; c++) o.q[c] /= l; } w.x3 = o.x; w.y3 = o.y; w.z3 = o.z; }
  }
  /* dans le canon, à sa sortie, sous le câble : la pose ne suit pas tout droit la voie. Rend faux si le véhicule est caché. */
  function particulier(T, w, o, g, x, h) {
    const q = g.q, s = sDe(g, x), sg = g.sens, d = (e, u) => { q.c.en(borne(u, 0, g.L), e); if (sg < 0) { e.tx = -e.tx; e.ty = -e.ty; e.tz = -e.tz; } return e; }, droit = (e, u0, k) => { d(e, u0); const du = k * sg; e.x += e.tx * du; e.y += e.ty * du; e.z += e.tz * du; };
    if (q.canon) { const de = q.v.cache; if (s > de + 9) { d(eA, de); eB.x = eA.x; return false; } for (const [e, u] of [[eA, s + sg * h], [eB, s - sg * h]]) if (u > de) droit(e, de - .5, u - de + .5); else if (u < 0) poseXYZ(T, x + (e === eA ? h : -h), e); else d(e, u); o.ech = borne(1 - (s - de + 4) / 13, .25, 1); return true; } // il s'y engouffre
    if (q.v.genre === 'vol') { if (s < 1) { d(eA, 0); return false; } for (const [e, u] of [[eA, s + sg * h], [eB, s - sg * h]]) if (u < 0) droit(e, 0, u); else if (u > g.L) poseXYZ(T, x + (e === eA ? h : -h), e); else d(e, u); o.ech = borne(.35 + s / 16, .35, 1); return true; }
    for (const [e, u] of [[eA, x + h], [eB, x - h]]) poseXYZ(T, u, e); const m = borne(Math.min(s - 4, g.L - 4 - s) / 14, 0, 1), y = d({}, s).y, b = m * m * (3 - 2 * m); eA.y += (y - eA.y) * b; eB.y += (y - eB.y) * b; o.pendu = b; { const K = q.v.cable, n = K.length - 1; let md = 1e9; const px = (eA.x + eB.x) / 2, pz = (eA.z + eB.z) / 2; for (let k = 0; k < n; k++) { const X = K[k + 1][0] - K[k][0], Z = K[k + 1][2] - K[k][2], u = borne(((px - K[k][0]) * X + (pz - K[k][2]) * Z) / (X * X + Z * Z || 1), 0, 1), dx = K[k][0] + X * u - px, dz = K[k][2] + Z * u - pz, dd = dx * dx + dz * dz; if (dd < md) { md = dd; o.cableY = K[k][1] + (K[k + 1][1] - K[k][1]) * u; } } } if (b > .2) { const c = Math.sin(R.t * 2.1 + w.i * 1.3 + T.num) * .07 * b; w.roulis += (c - w.roulis) * .12; } return true; } // suspendu : la caisse reste à plat et se balance
  function quat(a, b, c, d, e, f, g, h, i, q) { // colonnes X (avant), Y (haut), Z (droite)
    const t = a + e + i; let s; if (t > 0) { s = Math.sqrt(t + 1) * 2; q[3] = s / 4; q[0] = (f - h) / s; q[1] = (g - c) / s; q[2] = (b - d) / s; } else if (a > e && a > i) { s = Math.sqrt(1 + a - e - i) * 2; q[3] = (f - h) / s; q[0] = s / 4; q[1] = (d + b) / s; q[2] = (g + c) / s; } else if (e > i) { s = Math.sqrt(1 + e - a - i) * 2; q[3] = (g - c) / s; q[0] = (d + b) / s; q[1] = s / 4; q[2] = (h + f) / s; } else { s = Math.sqrt(1 + i - a - e) * 2; q[3] = (b - d) / s; q[0] = (g + c) / s; q[1] = (h + f) / s; q[2] = s / 4; } }

  /* ───────── la boucle ───────── */
  function pas1() {
    if (sale) { refaireReseau(); for (const T of liste) recaler(T); for (const T of liste) if (!T.hors) { rendre(T); cases(T, arriere(T) - 1, avant(T) + 1, (w, k, u) => prendre(T, w, k, u, true)); } }
    R.t += DT; pasN++;
    for (const id in R.leves) { const l = R.leves[id]; if (!M.voies[id]) { delete R.leves[id]; continue; } const d = l.cible - l.h; l.h += borne(d, -14 * DT, 14 * DT); }
    for (let i = 0; i < liste.length; i++) { const T = liste[i]; if (T.grue > 0 && (T.grue -= DT) <= 0) { T.fige = false; T.grue = 0; } if (T.hors) { if (T.boite > 0) T.boite -= DT; else if (!T.fige && (pasN + T.num * 7) % 180 === 0 && placer(T, T.t.voie, T.t.s, T.t.sens)) { T.duGarage = true; grutier(T); T.duGarage = false; } continue; } if ((pasN + T.phase) % 6 === 0 && !T.fige && (!T.cassee || T.veh.some(w => w.etat === 'rail'))) { T.fait = 0; decider(T); } }
    for (let i = 0; i < liste.length; i++) { sentir(liste[i], DT); pousser(liste[i]); }
    if (R.crash) R.crash.pas(DT, pasN);
    if (pasN % 12 === 0) for (const id in R.points) { const p = R.points[id]; if (p.role && p.role.barriere) { const q = res.voies[p.voie], k = Math.min(q.n - 1, p.s / q.d | 0), f = !!(q.own[k] || k && q.own[k - 1] || k < q.n - 1 && q.own[k + 1]); if (f !== p.ferme) { p.ferme = f; const e = pointXYZ(p); dire({ genre: 'barriere', x: e.x, y: e.y, z: e.z, force: f ? 1 : 0, ferme: f, ids: [p.objet] }); } } if (p.role && p.role.barre) { const o = M.objets[p.objet]; p.leve = !!(o && o.etat && (o.etat === 'leve' || o.etat.leve)); } }
  }
  R.pas = function (dt) { reste += borne(dt, 0, .35); let n = 0; while (reste >= DT) { pas1(); reste -= DT; if (++n > 44) { reste = 0; break; } } for (let i = 0; i < liste.length; i++) poser(liste[i], protege() || Math.abs(liste[i].v) < 300 ? reste : 0); if (R.crash) R.crash.poser(); return n; };

  /* ───────── les commandes ───────── */
  const trouver = id => liste.find(T => T.id === id);
  R._.trouver = trouver; R._.rendre = rendre; R._.demiTour = demiTour;
  R.conduire = function (id, o) { const T = trouver(id); if (!T) return false; if (o.auto) { T.main = false; T.manette = 0; T.frein = 0; if (o.consigne !== undefined) T.consigne = o.consigne; return true; } if (o.manette !== undefined || o.frein !== undefined) { T.main = true; T.arret = null; if (o.manette !== undefined) T.manette = borne(o.manette, -1, 1); if (o.frein !== undefined) T.frein = borne(+o.frein, 0, 1); T.pause = 0; if (T.apresPause) { T.apresPause = null; } } if (o.sifflet) { const w = T.veh[0]; dire({ genre: 'sifflet', x: w.x3, y: w.y3 + 5, z: w.z3, force: 1, ids: [id] }); } return true; };
  R.arreter = (id, duree) => { const T = trouver(id); if (T) { T.pause = duree || 3; T.arret = 'pause'; T.apresPause = () => { T.arret = null; }; } };
  R.retourner = id => { const T = trouver(id); if (T) demiTour(T, 'main'); };
  R.pousser = function (idV, imp) { const [t, i] = String(idV).split(':'), T = trouver(t), w = T && T.veh[+i || 0]; if (!w) return false; if (w.etat === 'rail') { const g = w, e = {}; poseXYZ(T, w.x, e); const f = Array.isArray(imp) ? imp : [imp.x || 0, imp.y || 0, imp.z || 0], a = f[0] * e.tx + f[1] * e.ty + f[2] * e.tz, lx = e.ty * e.nz - e.tz * e.ny, lz = e.tx * e.ny - e.ty * e.nx, b = f[0] * lx + f[2] * lz; w.v += a / w.f.masse * (protege() ? .3 : 1); w.vr += borne(-b / w.f.masse * .05, -3, 3); if (!protege() && Math.abs(b) / w.f.masse > 45 && R.crash) R.crash.derailler(T, w, 'pousse', f); void g; } else if (R.crash) R.crash.pousser(w, imp); return true; };
  R.remettre = function (id) { if (R.crash) return R.crash.remettre(id); for (const T of liste) if (!id || T.id === id) if (T.hors) placer(T, T.t.voie, T.t.s, T.t.sens); return true; };
  const drole = q => q.canon || !!q.v.n || q.v.genre === 'ascenseur';
  /* changer les wagons d'un train en marche : même place, même allure, et R.trains[id] reste le même objet */
  function rhabiller(T) { T.rhabiller = false; if (!M.trains[T.id]) return; const i = liste.indexOf(T), x = avant(T), vue = T.vue, C0 = T.chemin.slice(); if (R.crash) R.crash.oublier(T); rendre(T); const N = creer(M.trains[T.id]); liste.pop(); liste[i] = N; for (const k in vue) delete vue[k]; Object.assign(vue, N.vue); N.vue = vue; R.trains[T.id] = vue;
    for (const k of ['dir', 'vues', 'quais', 'parcouru', 'pause', 'arret', 'main', 'manette', 'frein', 'consigne', 'arrets', 'tours', 'apresPause', 'patience', 'limite', 'courbe', 'a0', 'fait']) N[k] = T[k]; N.chemin = C0; N.ici = 0; etaler(N, x); let bon = true; for (let n = 0; n < 40 && N.chemin[0].x0 > arriere(N) - 2; n++) if (!etendre(N, -1)) { bon = false; break; }
    if (!bon) { const de = N.chemin[0].x0 + 1 - arriere(N); let ok = true; for (let n = 0; n < 40 && N.chemin[N.chemin.length - 1].x0 + N.chemin[N.chemin.length - 1].L < avant(N) + de + 1; n++) if (!etendre(N, 1)) { ok = false; break; } if (ok) { etaler(N, avant(N) + de); bon = true; } } // trop long vers l'arrière : on glisse vers l'avant
    if (bon && tient(N)) { for (const w of N.veh) w.v = T.v; N.v = T.v; } else { const g = C0.find(g => x >= g.x0 && x <= g.x0 + g.L) || C0[0]; N.pause = 0; N.apresPause = null; if (placer(N, g.voie, borne(sDe(g, x), 0, g.L), g.sens)) grutier(N); } sentir(N, 0); poser(N, 0); }
  R.photo = function () { for (const T of liste) if (!T.hors && M.trains[T.id]) { let g = segEn(T, avant(T)), s = sDe(g, avant(T)); if (drole(g.q)) { const C = T.chemin, i = C.indexOf(g); let m = null; for (let k = 1; k < C.length && !m; k++) for (const j of [i - k, i + k]) if (!m && C[j] && !drole(C[j].q)) m = [C[j], j < i ? 1 : 0]; if (!m) m = [seg(Object.keys(res.voies).find(k => !drole(res.voies[k])) || g.voie, 1, 0), 1]; g = m[0]; s = (m[1] ? g.sens > 0 : g.sens < 0) ? g.L - 2 : 2; } M.trains[T.id].voie = g.voie; M.trains[T.id].s = borne(s, 0, g.L); M.trains[T.id].sens = g.sens; } };
  M.avantEnregistrer = R.photo;
  R.occupe = (voie, s) => { const q = res.voies[voie]; if (!q) return null; const o = q.own[Math.min(q.n - 1, s / q.d | 0)]; if (!o) return null; const T = liste.find(u => u.num === o); return T ? T.id : null; };

  /* ───────── suivre le monde ───────── */
  R.debrancher = M.ecouter(function (op) {
    switch (op.op) {
      case 'voie+': case 'voie-': case 'noeud+': case 'noeud-': case 'noeud=': case 'objet+': case 'objet-': case 'objet=': case 'relief': sale = op.op === 'relief' ? sale : true; break;
      case 'voie=': if (op.champs.pts || op.champs.debut !== undefined || op.champs.fin !== undefined || op.champs.vitesseMax !== undefined || op.champs.genre) sale = true; break;
      case 'train+': { const T = creer(op.train); placer(T, op.train.voie, op.train.s, op.train.sens); poser(T, 0); break; }
      case 'train-': { const i = liste.findIndex(T => T.id === op.id); if (i >= 0) { if (R.crash) R.crash.oublier(liste[i]); rendre(liste[i]); liste.splice(i, 1); } delete R.trains[op.id]; break; }
      case 'train=': { const T = trouver(op.id), c = op.champs; if (!T) break; if (c.consigne !== undefined) T.consigne = c.consigne; if (c.conduite) T.main = c.conduite === 'main'; if (c.vehicules && c.voie === undefined && !T.hors && !T.cassee) { if (T.chemin.some(g => drole(g.q) && segCouvre(g, avant(T), arriere(T)))) T.rhabiller = true; else rhabiller(T); } else if (c.vehicules || c.voie !== undefined) { const g = T.hors ? null : segEn(T, avant(T)), v = c.voie !== undefined ? c.voie : g ? g.voie : op.train.voie, s = c.voie !== undefined ? c.s : g ? sDe(g, avant(T)) : op.train.s, se = c.sens || (g ? g.sens : 1); if (R.crash) R.crash.oublier(T); rendre(T); liste.splice(liste.indexOf(T), 1); const N = creer(op.train); N.vues = T.vues; placer(N, v, s, se); poser(N, 0); } break; }
      case 'reglage': if (op.champs.protege === true && R.crash) R.crash.remettre(); break;
    }
  });
  refaireReseau(); for (const id in M.trains) { const T = creer(M.trains[id]), t = M.trains[id]; placer(T, t.voie, t.s, t.sens); } for (const T of liste) { sentir(T, 0); poser(T, 0); }
  if (GR.crash) R.crash = GR.crash(M, R, { graine: opt.graine || 1 });
  return R;
};
})(globalThis);
