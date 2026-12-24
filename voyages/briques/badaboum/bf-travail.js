/* Badaboum & Fils · le tournage : monte la structure, tire les charges, enregistre le film ; et le travailleur.
   film.images[k] = Float32Array (7 par morceau : x,y,z,qx,qy,qz,qw), autant de morceaux que nés à cette image.
   BF.lire(film, t, sortie) rend les poses interpolées ; un morceau n'existe que de .ne à .mort. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {};
const PAS = 1 / 30;
const q4 = (ry, rz) => rz ? [0, 0, Math.sin(rz / 2), Math.cos(rz / 2)] : ry ? [0, Math.sin(ry / 2), 0, Math.cos(ry / 2)] : [0, 0, 0, 1];
function monter(S, o) {
  const w = BF.monde(S.maxVivants ? Object.assign({}, o, { maxVivants: S.maxVivants }) : o), ix = new Map([['sol', 0]]), voisins = [];
  for (const v of o.voisins || []) { const l = v.l || 7, h = v.h || 6, p = v.p || 7; const i = w.fixer({ x: v.x, y: h / 2, z: v.z || 0, taille: [l, h, p], matiere: 'brique', genre: 'voisin' }); voisins.push({ id: v.id, i, fragile: v.fragile == null ? .5 : v.fragile, l, h, p, x: v.x, z: v.z || 0, coup: 0, jt: 0 }); }
  for (const v of S.fixes || []) { const i = w.fixer({ x: v.x, y: v.y == null ? v.h / 2 : v.y, z: v.z || 0, q: v.rz ? [0, 0, Math.sin(v.rz / 2), Math.cos(v.rz / 2)] : undefined, taille: [v.l, v.h, v.p], matiere: v.matiere || 'pierre', genre: v.genre || 'mur' }); ix.set(v.id, i); }
  const groupes = []; const gde = (e) => { const g = e.groupe || 'bat'; let k = groupes.indexOf(g); if (k < 0) { k = groupes.push(g) - 1; const o2 = (S.groupes || {})[g] || {}; w.GR.push(Object.assign({ i: k, id: g, nInitial: 0 }, o2, { fut: !!(o2.fut || (S.trame && S.trame.rond)) })); } if (e.genre !== 'facade') w.GR[k].nInitial++; return k; };
  w.k0 = w.n;
  for (const e of S.elements) ix.set(e.id, w.corps({ x: e.x, y: e.y, z: e.z, q: e.q || q4(e.ry, e.rz), taille: [e.l, e.h, e.p], matiere: e.matiere, genre: e.genre, gi: gde(e), groupe: e.groupe, element: e.id, forme: e.forme, plein: e.plein, force: e.force, classe: e.classe, contenu: e.contenu, insecable: e.insecable, flotte: e.flotte, poids: e.poids, solide: e.solide, region: [0, 1, 0, 1, 0, 1], cassures: 0, etage: e.etage, travee: e.travee, ne: 0, y0: e.y, x0: e.x }));
  for (const d of S.noeuds) { const a = ix.get(d.a), b = ix.get(d.b); if (a == null || b == null) throw new Error('noeud sans élément : ' + d.a + ' ' + d.b); const m = w.infos[d.a === 'sol' ? b : a].matiere, mb = w.infos[b].matiere, mat = BF.matieres[m === 'acier' || mb === 'acier' ? 'acier' : m]; w.lien(a, b, { x: d.x, y: d.y, z: d.z, n: d.n, t: d.t, b1: d.b1, b2: d.b2, mat, matiere: m, force: d.force, fM: d.fM, dl: d.dl, da: d.da, capM: d.capM, capT: d.capT, capV: d.capV, capN: d.capN }); }
  w.voisins = voisins; if (!w.GR.length) w.GR.push({ i: 0, id: 'bat', nInitial: 1 });
  for (const c of S.filins || []) { const a = ix.get(c.a), b = ix.get(c.b); w.filin({ id: c.id, a, b, ax: c.ax, ay: c.ay, az: c.az, bx: c.bx, by: c.by, bz: c.bz, L: c.L, cap: c.cap, genre: c.genre }); }
  return { w, ix };
}
/* mise en charge douce : le poids s'installe, rien ne casse */
function charger(w) { for (let k = 0; k < 70; k++) { w.gravite = Math.min(1, (k + 1) / 30); w.pas({ repos: true }); } w.gravite = 1; for (let i = 1; i < w.n; i++) for (let c = 0; c < 6; c++) w.S[i * 12 + c] = 0; w.t = 0; w.ip = 0; w.evenements.length = 0; }

BF.analyse = function (S) {
  const { w, ix } = monter(S, {}); charger(w); const r = {}, inv = new Map([...ix].map(([a, b]) => [b, a]));
  for (const e of S.elements) r[e.id] = 0;
  for (let k = 0; k < w.nj; k++) { const u = w.usure(k); for (const i of [w.JA[k], w.JB[k]]) { const id = inv.get(i); if (!id || id === 'sol') continue; const g = w.infos[i].genre, m = g === 'poteau' || g === 'noyau' || g === 'brique' ? (u.comp ? u.N : 0) : g === 'dalle' ? .5 * Math.min(1, u.M) : .05; if (m > r[id]) r[id] = m; } } /* un poteau : ce qu'il porte ; un plancher : comme il plie ; une façade ne porte rien */
  for (const k in r) r[k] = Math.min(1, +r[k].toFixed(3));
  return { charge: r, max: Math.max(...Object.values(r)) };
};

/* où une charge peut se poser : une accroche de la structure, ou 'toit+4', 'sol-6' (mètres depuis le milieu) */
BF.accroche = function (S, id) {
  const a = S.accroches.find((q) => q.id === id); if (a) return a; if (S.nomToit && /^toit/.test(id)) { const b = S.accroches.find((q) => q.id === 'toit'); if (b && id === 'toit') return b; }
  const m = /^(toit|sol)\s*([+\-−]?\s*[\d.,]+)?$/.exec(id); if (!m) return null;
  const x = (S.boite.x0 + S.boite.x1) / 2 + (m[2] ? parseFloat(m[2].replace('−', '-').replace(',', '.').replace(/\s/g, '')) : 0);
  return { id, element: null, elements: [], x, y: m[1] === 'toit' ? S.boite.y1 : .5, z: 0, etage: m[1] === 'toit' ? 99 : 0, travee: -9, genre: m[1], classe: null };
};
/* bruit d'une dissipation d'énergie (J) en 0,3 s, échelle 0..10 où doubler ajoute 1 ; 8 = un immeuble de 8 niveaux d'un coup */
const E0 = 1e5, bruitDe = (E) => E > E0 ? Math.log2(E / E0) : 0;

/* tournage par tranches : const T = BF.tournage(o); while (T.avancer(12)) … ; T.film */
BF.tournage = function (o) {
  let S = o.structure; if (!S.elements) S = BF.structures[S.id].batir(S.params);
  const { w } = monter(S, o), rnd = BF.hasard((o.graine || 1) * 7919 + 13); charger(w);
  const k0 = w.k0, duree = o.duree || S.duree || 18, H0 = S.boite.y1, milieu = (S.boite.x0 + S.boite.x1) / 2;
  const film = { pas: PAS, n: 0, nb: 0, images: [], morceaux: [], evenements: [], charges: [], bruits: [], duree: 0, fini: false, boite: S.boite, voisins: (o.voisins || []).slice(), zone: o.zone || null, bilan: null };
  const partis = [], silences = [], cris = [];
  const actes = (o.charges || []).map((c, k) => {
    const d = BF.charges[c.type]; if (!d) throw new Error('charge inconnue : ' + c.type); const a = BF.accroche(S, c.accroche); if (!a) throw new Error('accroche inconnue : ' + c.accroche);
    const demande = c.t === 'choc' ? 1e9 : (c.t || 0) / 1000; let t = demande; if (d.retard) t += d.retard[0] + (d.retard[1] - d.retard[0]) * rnd();
    const g = c.sens === 'gauche' ? -1 : c.sens === 'droite' ? 1 : c.sens; return { k, d, a, t, demande, type: c.type, vers: c.vers, ordres: c.ordres, sens: g || a.sens || (a.x >= milieu ? 1 : -1), etat: {}, fait: false, debut: false };
  });
  for (const A of actes) for (const q of A.ordres || []) { const B = actes.find((z) => z.k === q.k); if (B) { B.attend = true; B.t = 1e9; B.demande = 1e9; } } /* reliées à une Patronne : elles n'écoutent qu'elle */
  const trierActes = () => actes.sort((a, b) => a.t - b.t || a.k - b.k); trierActes();
  { const q = actes.find((A) => A.a.genre === 'brique' && BF.charges[A.type].classe); for (const g of w.GR) if (g.fut && g.sensFut == null) g.sensFut = q ? q.sens : 0; }
  const corpsDe = (id) => { const r = []; for (let i = k0; i < w.n; i++) if (w.viv[i] && w.infos[i].element === id) r.push(i); return r; };
  const file = (a) => { const r = []; for (const id of a.elements) for (const i of corpsDe(id)) if (w.gen[i] < 2) r.push(i); return r; };
  const scene = () => RC;
  function contexte(A) {
    const a = A.a, c = { w, A, S, accroches: S.accroches, partis, x: a.x, y: a.y, z: a.z, sens: A.sens, etat: A.etat, dt: w.DT, rnd, u: 0, t: 0, i: [], file, autre: A.vers ? BF.accroche(S, A.vers) : null };
    c.maj = () => { c.i = file(A.a); if (!A.debut && c.i.length) { const i = c.i[0]; c.x = w.P[i * 3]; c.y = w.P[i * 3 + 1]; } c.t = w.t; };
    c.autour = (r) => { const L = []; for (let i = k0; i < w.n; i++) if (w.viv[i]) { const dx = w.P[i * 3] - c.x, dy = w.P[i * 3 + 1] - c.y; if (dx * dx + dy * dy < r * r) L.push(i); } return L; };
    c.dessus = (dx) => { const L = []; for (let i = k0; i < w.n; i++) if (w.viv[i] && Math.abs(w.P[i * 3] - c.x) < dx && w.P[i * 3 + 1] > c.y + .5) L.push(i); return L; };
    c.lacher = (i) => { for (const k of w.liensDe(i)) w.couperLien(k); };
    c.souffler = (i, v) => { const x = w.P[i * 3] - c.x, z = w.P[i * 3 + 2], d = Math.hypot(x, z) || 1; w.pousser(i, x / d * v * .5, v * .2, (z > 0 ? 1 : -1) * v); w.S[i * 12 + 3] += (rnd() - .3) * 2; };
    c.classe = (i) => { const g = w.infos[i].genre; return w.infos[i].classe || (g === 'noyau' || g === 'brique' ? 'M' : 'S'); };
    c.tranche = (i, max) => ({ S: 1, M: 2, L: 3 })[c.classe(i)] <= ({ S: 1, M: 2, L: 3 })[max];
    c.couper = (i, v) => { if (w.viv[i]) { suspendre(); w.broyer(i, 'charge', v); if (w.viv[i]) c.lacher(i); } };
    c.elan = (v, m) => { const L = c.dessus(4.5); let M = 0; for (const i of L) M += w.masse[i]; const d = Math.min(v, v * m / (M || 1)); for (const i of L) w.pousser(i, c.sens * d, 0, 0); };
    c.dire = (quoi) => w.ev('dit', c.x, c.y, c.z, .5, { charge: A.type, ordre: A.k, quoi });
    c.refuser = (raison) => { A.refus = raison; w.ev('refus', c.x, c.y, c.z, .5, { charge: A.type, ordre: A.k, raison }); };
    c.finir = (raison) => { A.fait = true; c.dire(raison); };
    c.bruit = (b) => cris.push({ t: w.t, b, x: c.x }); c.silence = (d, db, r) => { const z = { t0: w.t, t1: w.t + d + .06, db }; silences.push(z); A.silence = z; };
    c.scene = scene(); c.enseveli = () => { for (let i = k0; i < w.n; i++) if (w.viv[i] && w.gen[i] && Math.abs(w.P[i * 3] - c.x) < 2 && w.P[i * 3 + 1] > c.y && w.P[i * 3 + 1] < c.y + 3) return true; return false; };
    c.commander = () => { for (const q of A.ordres || []) { const B = actes.find((z) => z.k === q.k); if (B && !B.debut) { B.t = w.t + (q.dt || 0) / 1000; B.commande = true; } } trierActes(); };
    /* givre : compression intacte ; traction, flexion et choc au dixième ; rupture nette */
    c.givrer = () => { for (const i of c.i) w.GR[w.gi[i]].gele = true; const L = { b: [], k: [] }; for (const i of c.i) { L.b.push([i, w.fragil[i]]); w.infos[i].givre = w.t; if (A.a.genre !== 'cuve' && A.a.genre !== 'toit') for (const k of w.liensDe(i)) if (!L.k.some((q) => q[0] === k)) { const q = k * 64; L.k.push([k, w.J[q + 50], w.J[q + 52], w.J[q + 53], w.J[q + 54], w.J[q + 56], w.J[q + 57]]); } } return L; };
    c.regler = (L, g) => { const f = 1 - .92 * g, d = 1 - .8 * g; for (const [i, b] of L.b) w.fragil[i] = b * f; for (const q of L.k) { const z = q[0] * 64; w.J[z + 50] = q[1] * f; w.J[z + 52] = q[2] * f; w.J[z + 53] = q[3] * f; w.J[z + 54] = q[4] * f; w.J[z + 56] = q[5] * d; w.J[z + 57] = q[6] * d; } };
    return c;
  }
  let calme = 0, bruitMax = 0, poudreC = 0, dortOk = false; const x0 = [], y0 = [];
  for (let i = k0; i < w.n; i++) { x0[i] = w.P[i * 3]; y0[i] = w.P[i * 3 + 1]; }
  /* un choc chez le voisin : quantité de mouvement reçue en un pas (N·s) */
  w.surContact = (a, b, F, x, y, z) => { for (const v of w.voisins) if (v.i === a || v.i === b) { const f = F * w.DT / 7e4 * (.6 + v.fragile); if (f < .004) continue; if (f > v.coup) v.coup = f; if (w.t > (v.te || -1)) { v.te = w.t + .1; w.ev('touche-voisin', x, y, z, Math.min(1, f), { voisin: v.id }); } } };
  const connus = []; let vus = 0;
  /* les règles de théâtre de la structure (S.regles : données ; BF.regles[type] : le geste), une fois par pas */
  const regles = (S.regles || []).map((q) => ({ q, etat: {} })), RC = regles.length || Object.keys(S.groupes || {}).length ? BF.scene2 && BF.scene2(w, S, film, k0) : null;
  for (const g of w.GR) if (g.dort) w.endormir(g.i);
  film.filins = w.FI.map((f) => ({ id: f.id, genre: f.genre || 'cable', a: f.a >= k0 ? f.a - k0 : -1, b: f.b >= k0 ? f.b - k0 : -1, la: f.a >= k0 ? f.la : [w.P[f.a * 3] + f.la[0], w.P[f.a * 3 + 1] + f.la[1], w.P[f.a * 3 + 2] + f.la[2]], lb: f.b >= k0 ? f.lb : [w.P[f.b * 3] + f.lb[0], w.P[f.b * 3 + 1] + f.lb[1], w.P[f.b * 3 + 2] + f.lb[2]], L: f.L, fin: null }));
  film.eau = S.eau || null; film.fixes = S.fixes || [];
  function noter() { for (let k = 0; k < film.filins.length; k++) if (film.filins[k].fin == null && !w.FI[k].v) film.filins[k].fin = w.FI[k].fin == null ? w.t : w.FI[k].fin;
    const m = w.n - k0; for (let k = film.morceaux.length; k < m; k++) { const f = w.infos[k0 + k]; film.morceaux.push({ element: f.element, genre: f.genre, forme: f.forme || 'boite', matiere: f.matiere, taille: f.taille.map((v) => +v.toFixed(3)), region: f.region.map((v) => +v.toFixed(4)), cassures: f.cassures, etage: f.etage, travee: f.travee, ne: f.ne, mort: null, parent: f.parent == null ? -1 : f.parent - k0 }); }
    for (let k = 0; k < m; k++) { const f = w.infos[k0 + k], q = film.morceaux[k]; if (q.mort == null && f.mort != null) q.mort = f.mort; if (f.givre != null) q.givre = f.givre; }
    const T = new Float32Array(m * 7); for (let k = 0; k < m; k++) { const i = k0 + k; T[k * 7] = w.P[i * 3]; T[k * 7 + 1] = w.P[i * 3 + 1]; T[k * 7 + 2] = w.P[i * 3 + 2]; T[k * 7 + 3] = w.Q[i * 4]; T[k * 7 + 4] = w.Q[i * 4 + 1]; T[k * 7 + 5] = w.Q[i * 4 + 2]; T[k * 7 + 6] = w.Q[i * 4 + 3]; }
    film.images.push(T); film.n = m; film.nb = film.images.length; film.duree = (film.nb - 1) * PAS;
  }
  function trier() { /* au plus huit événements nombreux par pas : les plus forts */
    const L = w.evenements, par = {}; for (const e of L) (par[e.type] = par[e.type] || []).push(e);
    for (const t in par) { let g = par[t]; if (t === 'poussiere' || t === 'debris' || t === 'choc') { g.sort((a, b) => b.force - a.force); g = g.slice(0, 8); } for (const e of g) film.evenements.push(e); } L.length = 0;
  }
  /* le suspens : tout est coupé, rien n'a encore bougé (0,5 s), puis le bâtiment comprend */
  let suspens = -1; const SUSP = o.suspens != null ? o.suspens : S.suspens != null ? S.suspens : .5;
  function suspendre() { if (suspens < 0 && SUSP && w.vitesseMax() < .4) suspens = w.t; }
  const En = []; /* énergie mécanique, pour le bruit */
  function ecouter() {
    let E = 0; for (let i = k0; i < w.n; i++) if (w.viv[i] && w.IM[i]) { const s = i * 12; E += w.masse[i] * (BF.g * w.P[i * 3 + 1] + .5 * (w.S[s] ** 2 + w.S[s + 1] ** 2 + w.S[s + 2] ** 2)); } else if (w.viv[i]) E += w.masse[i] * BF.g * w.P[i * 3 + 1];
    En.push(E); const t = w.t, D = En.length > 18 ? En[En.length - 19] - E : 0; let q = 0; const b = bruitDe(D); if (b > 0) q += 2 ** b;
    for (const p of partis) if (t - p.t < .3) q += 2 ** p.bruit; for (const p of cris) if (t - p.t < .3) q += 2 ** p.b;
    let r = q > 1 ? Math.max(0, Math.log2(q) - (S.sourdine || 0)) : 0; if (RC && RC.tapage && r > 4 - RC.tapage) r += RC.tapage; for (const z of silences) if (t >= z.t0 && t < z.t1) r = Math.max(0, r - z.db); if (r > bruitMax) bruitMax = r; return r;
  }
  noter(); film.bruits.push(0); let pas = 0, fixe = 0;
  const secoue = (A) => { if (RC && A.a.groupe && RC.frappe[A.a.groupe] != null) return true; const L = file(A.a); if (!A.a.elements.length) { for (let i = k0; i < w.n; i++) if (w.viv[i] && w.gen[i] && Math.hypot(w.P[i * 3] - A.a.x, w.P[i * 3 + 1] - A.a.y) < 1.2) return true; return false; } if (L.length < A.a.elements.length) return true; for (const i of L) { const s = i * 12; if (w.gen[i] || w.Jc[i] > 6e5 || w.S[s] ** 2 + w.S[s + 1] ** 2 + w.S[s + 2] ** 2 > .36) return true; } return false; };
  let agite = false;
  /* un poteau encore debout au milieu d'un tas ne le reste pas : quand un bâtiment est descendu sous les deux cinquièmes, ses derniers poteaux cèdent un à un */
  const Y0 = new Map(); for (let i = k0; i < w.n; i++) if (w.infos[i].genre === 'poteau' || w.infos[i].genre === 'dalle') { const g = w.gi[i], q = Y0.get(g) || { m: 0, y: 0, p: 0 }; q.m += w.masse[i]; q.y += w.masse[i] * w.P[i * 3 + 1]; if (w.infos[i].genre === 'poteau') q.p++; Y0.set(g, q); } for (const [g, q] of Y0) if (!q.p || w.GR[g].id === 'rue3') Y0.delete(g); else q.y /= q.m;
  const essais = new Map();
  function tasser() { for (const [g, q] of Y0) { let m = 0, y = 0, b = -1, h = 1.6, f = -1, hf = 2.6, d = -1, hd = 2.8, nc = 0, d2 = -1, h2 = 2.3; for (let i = k0; i < w.n; i++) { if (!w.viv[i] || w.gi[i] !== g) continue; if (w.infos[i].genre === 'dalle') { const r = Math.abs(w.R[i * 9 + 4]); if (r < .87 && w.H[i * 3] * w.H[i * 3 + 2] > .8 && w.P[i * 3 + 1] > h2 && w.IM[i] + w.fige[i]) { h2 = w.P[i * 3 + 1]; d2 = i; } if (r < .45) { nc++; if (w.gen[i] < 2 && w.P[i * 3 + 1] > hd && w.IM[i] + w.fige[i]) { hd = w.P[i * 3 + 1]; d = i; } } } if (w.infos[i].genre === 'facade' && w.IM[i] + w.fige[i] && w.P[i * 3 + 1] > hf && Math.abs(w.R[i * 9 + 4]) > .55 && w.H[i * 3 + 1] > .9) { hf = w.P[i * 3 + 1]; f = i; } if ((w.infos[i].genre !== 'poteau' && w.infos[i].genre !== 'dalle')) continue; m += w.masse[i]; y += w.masse[i] * w.P[i * 3 + 1]; if (w.infos[i].genre === 'poteau' && w.gen[i] < 2 && w.IM[i] + w.fige[i] && Math.abs(w.R[i * 9 + 4]) > .7 && w.P[i * 3 + 1] > h && !w.dort[i]) { h = w.P[i * 3 + 1]; b = i; } } if (m && nc > 2 && y / m < .6 * q.y && d >= 0) { /* couché sur le flanc : ses planchers, debout comme des livres, tombent l'un après l'autre */ w.reveiller(d); for (const l of w.liensDe(d)) w.couperLien(l); w.S[d * 12 + 5] += (w.rnd() - .5) * 1.5; w.fendre(d, null, null, false); }
    if (m && y / m < .36 * q.y && d2 >= 0 && w.viv[d2] && pas % 12 === 11) { w.reveiller(d2); if (Math.hypot(w.S[d2 * 12], w.S[d2 * 12 + 1]) < 1.5) { /* une dalle appuyée comme une carte : on la couche ; si elle résiste, elle s'effrite */ for (const l of w.liensDe(d2)) w.couperLien(l); const a = d2 * 9, n = d2 * 12, k = (w.R[a + 4] < 0 ? -1 : 1) * 1.6, z = essais.get(d2) || 0; essais.set(d2, z + 1); w.S[n + 3] += -w.R[a + 7] * k; w.S[n + 5] += w.R[a + 1] * k; if (z > 5) { w.miettes(d2, 1); w.retirer(d2); } } }
    if (m && y / m < .4 * q.y) { if (b >= 0) { w.reveiller(b); w.broyer(b); } if (f >= 0) { w.reveiller(f); if (!w.fendre(f, 1, .5, false)) for (const l of w.liensDe(f)) w.couperLien(l); } } } }
  function unPas() {
    const t = w.t;
    for (const A of actes.slice()) {
      if (A.fait) continue; let choc = false; if (t < A.t - 1e-9) { if (A.d.choc && agite && !A.debut && !A.attend && secoue(A)) { choc = true; A.t = t; } else continue; }
      if (A.type === 'costaude' && A.a.genre === 'dalle' && !A.traverse) { /* elle passe au travers et part un étage plus bas */
        const e = Math.max(0, A.a.etage - 1), x = A.a.x, trou = S.accroches.find((q) => q.genre === 'dalle' && q.etage === e && q.travee === A.a.travee); if (trou && A.a.etage > 0) for (const i of file(trou)) if (Math.abs(w.P[i * 3] - x) < 3) w.fendre(i, null, .5, false);
        let b = null, bd = 3.01; for (const q of S.accroches) if (q.etage === e && q.genre !== 'dalle') { const d = (q.x - x) * A.sens; if (d >= 0 && d < bd) { bd = d; b = q; } } w.ev('dit', x, A.a.y, A.a.z, .5, { charge: A.type, ordre: A.k, quoi: 'traverse', vers: b && b.id }); A.traverse = true; A.t = t + .4; if (b) A.a = b; A.c = null; agite = true; continue; }
      const c = A.c || (A.c = contexte(A)); const p = !A.debut; c.maj();
      if (p) { agite = true; A.debut = true; A.t0 = t; A.parti = t; const non = !A.commande && A.d.peut && A.d.peut(c); if (non) { c.refuser(non); A.fait = true; continue; }
        partis.push({ t, bruit: A.d.bruit, x: c.x, y: c.y, k: A.k }); poudreC += A.d.poussiere; w.ev('charge', c.x, c.y, c.z, A.d.bruit / 10, { charge: A.type, accroche: A.a.id, ordre: A.k, choc: choc || undefined }); }
      c.u = A.d.duree ? Math.min(1, (t - A.t0) / A.d.duree) : 1; A.d.agir(c, p); if (c.u >= 1) A.fait = true;
    }
    if (suspens >= 0) { const q = (t - suspens) / SUSP; w.gravite = q < 1 ? .06 + .94 * Math.max(0, (q - .7) / .3) ** 2 : 1; }
    if (agite && RC) { RC.pas(regles, actes); }
    if (!agite) { w.t += w.DT; w.ip++; } else { if (Y0.size && pas % 6 === 5) tasser(); w.pas(); }
    const reste = actes.some((A) => !A.fait && A.t < 1e8 && !(A.debut && (A.type === 'glaciale' || A.type === 'moelleuse'))); w.sommeil = agite;
    trier(); const b = ecouter(); pas++; if (pas % 2 === 0) { noter(); film.bruits.push(+b.toFixed(2)); }
    /* fin : plus rien ne bouge depuis une seconde et demie */
    if (!reste && agite && pas % 6 === 0) { let nb = 0; for (let i = k0; i < w.n; i++) if (w.viv[i] && w.IM[i]) { const s = i * 12, v = Math.abs(w.S[s]) + Math.abs(w.S[s + 1]) + Math.abs(w.S[s + 2]); if (v > .35) nb++; else if (v > (fixe > 60 || w.ip - (w.dernierDegat || 0) > 100 ? .16 : .05) && w.taille[w.comp[i]] > 6) nb += 3; } if (RC && RC.occupe) nb += 3; fixe = nb < 3 ? fixe + 6 : 0; calme = nb < 3 && w.ip - (w.dernierDegat || 0) > 45 ? calme + 6 : 0; if (fixe > (S.maxVivants ? 150 : 480)) calme = 91; }
    return !(calme > 90 || w.t >= duree || (!agite && !reste));
  }
  const demi = (i) => { const r = i * 9, H = w.H, k = i * 3; return [0, 3, 6].map((q) => Math.abs(w.R[r + q]) * H[k] + Math.abs(w.R[r + q + 1]) * H[k + 1] + Math.abs(w.R[r + q + 2]) * H[k + 2]); };
  function finir() {
    noter(); film.bruits.push(0);
    let mt = 0, md = 0, hors = 0, haut = 0, cime = 0, dx = 0; const z = o.zone, B = S.boite, deb = { gauche: 0, droite: 0, avant: 0, arriere: 0 }, hauts = [], larg = { gauche: [], droite: [], avant: [], arriere: [] }, parComp = new Map();
    for (let i = k0; i < w.n; i++) if (w.viv[i]) {
      let r = i; while (w.infos[r].parent != null) r = w.infos[r].parent; const m = w.masse[i], x = w.P[i * 3], y = w.P[i * 3 + 1], zz = w.P[i * 3 + 2], d = demi(i); mt += m; if (Math.hypot(x - x0[r], y - y0[r]) > 1.2 || w.gen[i]) md += m; dx += m * (x - x0[r]);
      if (y + d[1] > cime) cime = y + d[1]; hauts.push([y + d[1], m]); larg.gauche.push([B.x0 - (x - d[0]), m]); larg.droite.push([x + d[0] - B.x1, m]); larg.avant.push([zz + d[2] - B.z1, m]); larg.arriere.push([B.z0 - (zz - d[2]), m]);
      if (z && (x < z.x0 || x > z.x1 || (z.z0 != null && (zz < z.z0 || zz > z.z1)))) hors += m;
      const c = w.comp[i]; let q = parComp.get(c); if (!q) parComp.set(c, q = { n: 0, ux: 0, uy: 0 }); q.n++; if (['poteau', 'noyau', 'brique', 'facade'].includes(w.infos[i].genre)) { q.ux += w.R[i * 9 + 1]; q.uy += w.R[i * 9 + 4]; }
    }
    { let q = 0; for (const [y, m] of hauts.sort((a, b) => b[0] - a[0])) { q += m; if (q > .012 * mt) { haut = y; break; } } } /* un panneau resté dressé ne compte pas */
    /* débord : là où s'arrête le tas, éclats isolés (1 % de la masse) mis à part */
    for (const k in larg) { const L = larg[k].sort((a, b) => b[0] - a[0]); let q = 0; for (const [v, m] of L) { q += m; if (q > .01 * mt) { deb[k] = Math.max(0, v); break; } } }
    let g = null; for (const q of parComp.values()) if (!g || q.n > g.n) g = q; const angle = g && g.n > 12 ? Math.atan2(g.ux, g.uy) * 180 / Math.PI : 0;
    dx /= mt; const demolie = md / mt, tombe = haut <= .42 * H0, debout = haut > .5 * H0;
    const sens = debout ? (Math.abs(angle) > 2.5 || demolie > .3 ? 'penche' : 'debout') : Math.abs(dx) < .09 * H0 ? 'droit' : dx < 0 ? 'gauche' : 'droite', f2 = (v) => +v.toFixed(2);
    /* poussière à la fenêtre : 6 pour un immeuble de 1 300 t tombé droit, +1 devant et −2 derrière s'il se couche, −1 tous les 20 m */
    const P0 = demolie < .02 ? 0 : 6 + .7 * Math.log2(Math.max(.03, mt * demolie / 1.3e6)), pa = (x) => { const c = Math.max(-1, Math.min(1, dx / (.35 * H0))) * Math.sign(x - milieu), k = c > 0 ? c : 2 * c; return Math.max(0, Math.min(10, P0 + k + poudreC - Math.max(0, Math.abs(x - milieu) - (B.x1 - B.x0) / 2 - 3) / 20 - (RC && RC.scores.garde || 0))); };
    film.charges = resume(); const groupes = RC ? RC.bilan() : null;
    film.bilan = { groupes, ...(RC && RC.scores), tombe, demolie: +demolie.toFixed(3), sens, angle: +angle.toFixed(1), derive: f2(dx), hauteurTas: f2(haut), cime: f2(cime), debord: Object.fromEntries(Object.entries(deb).map(([k, v]) => [k, f2(v)])), horsZone: +(hors / mt).toFixed(3), dansZone: z ? +(1 - hors / mt).toFixed(3) : null, bruit: +bruitMax.toFixed(1), poussiere: +Math.max(0, Math.min(10, P0 + poudreC)).toFixed(1), duree: f2(w.t), prix: actes.reduce((s, A) => s + A.d.prix, 0), pieces: w.vivants,
      refus: actes.filter((A) => A.refus).map((A) => ({ ordre: A.k, type: A.type, raison: A.refus })), voisins: w.voisins.map((v) => ({ id: v.id, coup: +Math.min(1, v.coup).toFixed(3), poussiere: +pa(v.x).toFixed(1), etat: v.coup > .5 ? 'casse' : v.coup > .2 ? 'cabosse' : v.coup > 0 ? 'effleure' : 'intact' })) };
    film.evenements.push({ t: +w.t.toFixed(3), type: 'calme', x: 0, y: 0, z: 0, force: 0 }); film.fini = true;
  }
  const resume = () => actes.slice().sort((a, b) => a.k - b.k).map((a) => ({ ordre: a.k, accroche: a.a.id, type: a.type, demande: a.demande > 1e8 ? 'choc' : a.demande, t: a.parti == null ? (a.t > 1e8 ? null : +a.t.toFixed(3)) : +a.parti.toFixed(3), x: a.a.x, y: a.a.y, z: a.a.z, sens: a.sens, refus: a.refus || null }));
  film.charges = resume();
  let vuI = 0, vuE = 0, r0 = 0; const morts = [];
  return { film, monde: w, S,
    /* avance d'au plus ms millisecondes (0 : jusqu'au bout) ; rend faux quand c'est fini */
    avancer(ms) { const h = G.performance || Date, t0 = ms ? h.now() : 0; if (film.fini) return false; for (;;) { if (!unPas()) { finir(); return false; } if (ms && h.now() - t0 >= ms) return true; } },
    /* ce qui est nouveau depuis le dernier appel, pour un envoi par tranches */
    tranche() { const mo = []; for (let k = 0; k < r0; k++) if (film.morceaux[k].mort != null && !morts[k]) { morts[k] = 1; mo.push([k, film.morceaux[k].mort]); }
      const r = { images: film.images.slice(vuI), bruits: film.bruits.slice(vuI), morceaux: film.morceaux.slice(r0), morts: mo, evenements: film.evenements.slice(vuE), n: film.n, fini: film.fini, bilan: film.bilan, charges: film.charges, filins: film.filins, eau: film.eau, fixes: film.fixes }; vuI = film.images.length; vuE = film.evenements.length; r0 = film.morceaux.length; return r; } };
};

/* ---------- travailleur ----------
   BF.travail(o, { tranche(film), fin(film), erreur(e) }) → { film, arreter() }. Le film se remplit pendant qu'on le lit.
   Les sources sont reprises des fonctions elles-mêmes (page autonome comprise) ; sans Worker, on avance par tranches de 10 ms. */
const SUITE = ';self.onmessage=function(e){try{if(e.data.echauffe){BF.echauffer();return;}var T=BF.tournage(e.data),b=T.S.boite,d=true;while(d){d=T.avancer(120);var r=T.tranche();r.boite=b;self.postMessage(r,r.images.map(function(x){return x.buffer}));}}catch(x){self.postMessage({erreur:String(x&&x.stack||x)});}};';
let enReserve = null, nbSources = 0;
const creer = () => { nbSources = BF.sources.length; return new Worker(URL.createObjectURL(new Blob(['var BF={};self.BF=BF;' + BF.sources.map((f) => '(' + f + ')(self);').join('\n') + SUITE], { type: 'text/javascript' }))); };
const prendre = () => { const f = enReserve && nbSources === BF.sources.length ? enReserve : creer(); enReserve = null; return f; };
/* une petite démolition à blanc : le moteur du navigateur compile tout avant le vrai tir (un cinquième de temps gagné) */
BF.echauffer = () => { BF.simuler({ structure: { id: 'immeuble', params: { etages: 3, tx: 3, tz: 1, noyau: 1 } }, charges: [['A0', 'timide'], ['B0', 'costaude'], ['C0', 'timide'], ['D0', 'timide']].map(([accroche, type]) => ({ accroche, type, t: 0 })), voisins: [{ id: 'v', x: 10, l: 3, h: 3, p: 4 }], duree: 5 }); };
/* à appeler en entrant dans la préparation : le prochain BF.travail prendra ce travailleur déjà chaud */
BF.prechauffer = () => { if (enReserve || typeof Worker === 'undefined' || !BF.sources) return; try { enReserve = creer(); enReserve.postMessage({ echauffe: true }); } catch (e) { enReserve = null; } };
BF.travail = function (o, sur) {
  sur = sur || {}; const film = { pas: PAS, n: 0, nb: 0, images: [], morceaux: [], evenements: [], charges: [], bruits: [], duree: 0, fini: false, boite: null, voisins: (o.voisins || []).slice(), zone: o.zone || null, bilan: null };
  let fil = null, stop = false;
  const recevoir = (r) => { if (stop) return; for (const [k, t] of r.morts) film.morceaux[k].mort = t; film.images.push(...r.images); film.bruits.push(...r.bruits); film.morceaux.push(...r.morceaux); film.evenements.push(...r.evenements); film.n = r.n; film.nb = film.images.length; film.duree = Math.max(0, film.nb - 1) * PAS; film.charges = r.charges; film.filins = r.filins; film.eau = r.eau; film.fixes = r.fixes; if (r.boite) film.boite = r.boite; if (r.fini) { film.bilan = r.bilan; film.fini = true; if (fil) fil.terminate(); } if (sur.tranche) sur.tranche(film); if (r.fini && sur.fin) sur.fin(film); };
  const ici = () => { const T = BF.tournage(o); film.boite = T.S.boite; const f = () => { if (stop) return; T.avancer(10); recevoir(T.tranche()); if (!T.film.fini) setTimeout(f, 4); }; f(); };
  try {
    if (typeof Worker === 'undefined' || !BF.sources || o.sansFil) throw 0;
    fil = prendre(); fil.onmessage = (e) => { if (e.data.erreur) { if (sur.erreur) sur.erreur(e.data.erreur); return; } recevoir(e.data); }; fil.onerror = (e) => { if (film.nb || stop) return; fil.terminate(); fil = null; ici(); }; fil.postMessage(o);
  } catch (e) { ici(); }
  return { film, arreter() { stop = true; if (fil) fil.terminate(); } };
};

BF.simuler = function (o, surTranche) { const T = BF.tournage(o); if (surTranche) while (T.avancer(80)) surTranche(T.film); else T.avancer(0); if (surTranche) surTranche(T.film); return T.film; };

/* poses à l'instant t : sortie[k*8 .. +7] = x,y,z,qx,qy,qz,qw, présent (0/1). Rend le nombre de morceaux à parcourir. */
BF.lire = function (film, t, sortie) {
  const f = Math.max(0, Math.min(film.nb - 1, t / film.pas)), i = Math.min(film.nb - 2 < 0 ? 0 : film.nb - 2, Math.floor(f)), u = f - i, A = film.images[i], B = film.images[Math.min(i + 1, film.nb - 1)], na = A.length / 7, nb = B.length / 7;
  for (let k = 0; k < nb; k++) {
    const m = film.morceaux[k], o = k * 8, p = k * 7, la = m.ne <= t + 1e-6 && (m.mort == null || m.mort > t + 1e-6) ? 1 : 0; sortie[o + 7] = la; if (!la) continue;
    if (k >= na) { for (let c = 0; c < 7; c++) sortie[o + c] = B[p + c]; continue; }
    for (let c = 0; c < 3; c++) sortie[o + c] = A[p + c] + (B[p + c] - A[p + c]) * u;
    let d = A[p + 3] * B[p + 3] + A[p + 4] * B[p + 4] + A[p + 5] * B[p + 5] + A[p + 6] * B[p + 6]; const s = d < 0 ? -1 : 1; let l = 0; for (let c = 3; c < 7; c++) { const v = A[p + c] + (s * B[p + c] - A[p + c]) * u; sortie[o + c] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let c = 3; c < 7; c++) sortie[o + c] *= l;
  }
  return nb;
};
/* filins à l'instant t : segs[k*8 .. +7] = x,y,z, x,y,z, mou (longueur restante en mètres), présent. poses = sortie de BF.lire. */
BF.lireFilins = function (film, t, poses, segs) {
  const F = film.filins || [], pt = (k, l, o) => { if (k < 0) { segs[o] = l[0]; segs[o + 1] = l[1]; segs[o + 2] = l[2]; return true; } const p = k * 8, x = poses[p + 3], y = poses[p + 4], z = poses[p + 5], w = poses[p + 6], tx = 2 * (y * l[2] - z * l[1]), ty = 2 * (z * l[0] - x * l[2]), tz = 2 * (x * l[1] - y * l[0]); segs[o] = poses[p] + l[0] + w * tx + y * tz - z * ty; segs[o + 1] = poses[p + 1] + l[1] + w * ty + z * tx - x * tz; segs[o + 2] = poses[p + 2] + l[2] + w * tz + x * ty - y * tx; return !!poses[p + 7]; };
  for (let k = 0; k < F.length; k++) { const f = F[k], o = k * 8, a = pt(f.a, f.la, o), b = pt(f.b, f.lb, o + 3); segs[o + 6] = Math.max(0, f.L - Math.hypot(segs[o] - segs[o + 3], segs[o + 1] - segs[o + 4], segs[o + 2] - segs[o + 5])); segs[o + 7] = a && b && (f.fin == null || f.fin > t) ? 1 : 0; } return F.length;
};
/* film <-> fichier : { entete (JSON), donnees (Float32Array) } */
BF.emballer = function (film) { let n = 0; for (const T of film.images) n += T.length; const D = new Float32Array(n), nbs = []; let q = 0; for (const T of film.images) { D.set(T, q); q += T.length; nbs.push(T.length / 7); } const e = Object.assign({}, film, { images: null, parImage: nbs }); return { entete: e, donnees: D }; };
BF.deballer = function (entete, tampon) { const D = tampon instanceof Float32Array ? tampon : new Float32Array(tampon), f = Object.assign({}, entete); f.images = []; let q = 0; for (const n of entete.parImage) { f.images.push(D.subarray(q, q + n * 7)); q += n * 7; } return f; };
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);
