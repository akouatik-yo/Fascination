/* La Compagnie du Grenier · gr-saisons.js : la nature et les toits suivent l'année (le sol, la lumière et la lucarne sont à gr-terrain / gr-rendu).
 *
 *  Se branche seul (GR.etapesRendu). Quand V.saison change, les pièces échangent leur solide DANS LEURS LOTS, en cinq vagues sur 7 s :
 *  aucun appel de dessin de plus ; le décor gardé n'est refait qu'aux vagues. À l'ouverture, l'état est posé d'emblée.
 *  Printemps : fleurs (arbres, buissons, herbe), blé vert tendre · Été : les modèles tels quels · Automne : roux, orange, jaunes, feuilles au sol et sur les toits, blé en bottes
 *  Hiver : arbres dépouillés, neige sur sapins, toits et haies, champ endormi, liseré de glace. Les objets détournés et la montagne gardent leurs couleurs.
 *  GR.saisons.solide(modele, partie|null, saison, graine) → solide ou null (= celui d'été) : sans DOM, essayable sous Node. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, X = GR.saisons = {}, PI = Math.PI, { sin, cos, max, min } = Math;
const rvb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const NEIGE = '#f6f8ff', OMBRE = '#dbe4f6', BOIS = '#8a6a55', ROUX = ['#e8742c', '#f2b12c', '#cf4a2c', '#dd9427', '#f08f33'], ROSE = '#ffa9c6', BLANC = '#fff2f4', TENDRE = '#a9e06a';
const TOITS = /^(maison|chalet|immeuble|boulangerie|cafe|mairie|clocher|ecole|usine|scierie|mine|silo|caserne|atelier|chateau-eau|cabine-aiguillage|halte|marquise|grande-gare|depot|moulin-eau|palissade|phare|camping|porte-ville)$/;

/* ── un solide à part : le sien, recoloré, plus quelques morceaux ── */
const morceaux = () => { const P = [], N = [], C = [], I = [];
  const poly = (pts, col) => { const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, k = P.length / 3, q = rvb(col); for (const p of pts) { P.push(p[0], p[1], p[2]); N.push(nx / l * 127, ny / l * 127, nz / l * 127, 0); C.push(q[0], q[1], q[2], 0); } for (let i = 2; i < pts.length; i++) I.push(k, k + i - 1, k + i); };
  return { poly, P, N, C, I }; };
const unir = (s, e) => { const g = s.geometrie, n = g.position.length / 3, m = e.P.length / 3; if (!m) return s;
  const c2 = (A, B) => { const r = new A.constructor(A.length + B.length); r.set(A); r.set(B, A.length); return r; };
  const ix = e.I.map((i) => i + n), index = new Uint32Array(g.index.length + ix.length); index.set(g.index.subarray(0, g.nPrincipal)); index.set(ix, g.nPrincipal); index.set(g.index.subarray(g.nPrincipal), g.nPrincipal + ix.length);
  return { geometrie: { position: c2(g.position, new Float32Array(e.P)), normale: c2(g.normale, Int8Array.from(e.N)), trait: c2(g.trait, Int8Array.from(e.N)), couleur: c2(g.couleur, Uint8Array.from(e.C)), matiere: c2(g.matiere, new Uint8Array(m * 4)), index, nPrincipal: g.nPrincipal + ix.length, indexTrait: g.indexTrait, nTraitPrincipal: g.nTraitPrincipal }, triangles: s.triangles + ix.length / 3, boite: s.boite }; };
/* fn(slot, r, v, b) → '#rrggbb' ou rien ; un sommet « $n » garde son ton */
const teindre = (s, fn) => { const C = s.geometrie.couleur.slice(); for (let i = 0; i < C.length; i += 4) { const c = fn(C[i + 3], C[i], C[i + 1], C[i + 2]); if (!c) continue; const k = C[i + 3] ? C[i] / 128 : 1, q = rvb(c); for (let j = 0; j < 3; j++) C[i + j] = min(255, q[j] * k); C[i + 3] = 0; } return { geometrie: Object.assign({}, s.geometrie, { couleur: C }), triangles: s.triangles, boite: s.boite }; };
const faces = (s, garde) => { const g = s.geometrie, P = g.position, L = []; let aire = 0; for (let k = 0; k < g.index.length; k += 3) { const t = [0, 1, 2].map((j) => { const i = g.index[k + j] * 3; return [P[i], P[i + 1], P[i + 2]]; }), [a, b, c] = t, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < .05) continue; const nn = n.map((x) => x / l), i0 = g.index[k]; if (!garde(nn, t, g.matiere[i0 * 4 + 1])) continue; aire += l / 2; L.push({ t, n: nn, cumul: aire }); } L.aire = aire; return L; };
/* la neige : les faces tournées vers le ciel, recopiées un doigt au-dessus */
const enneiger = (s, yMin, pente, col) => { const e = morceaux(); for (const f of faces(s, (n, t, lueur) => n[1] > (pente || .45) && min(t[0][1], t[1][1], t[2][1]) >= yMin && !lueur)) e.poly(f.t.map((p) => [p[0] + f.n[0] * .24, p[1] + f.n[1] * .24, p[2] + f.n[2] * .24]), col || NEIGE); return unir(s, e); };
/* des petites choses semées sur les faces choisies : fleurs, feuilles */
const semer = (s, L, n, r, cols, al) => { const e = morceaux(); if (!L.length) return s; for (let i = 0; i < n; i++) { const x = al() * L.aire; let f = L[0]; for (const q of L) if (q.cumul >= x) { f = q; break; } let u = al(), v = al(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const [a, b, c] = f.t, o = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v + f.n[k] * .28), m = f.n, t1 = Math.abs(m[1]) < .9 ? [m[2], 0, -m[0]] : [1, 0, 0], l = Math.hypot(...t1), d = t1.map((q) => q / l), h = [m[1] * d[2] - m[2] * d[1], m[2] * d[0] - m[0] * d[2], m[0] * d[1] - m[1] * d[0]], a0 = al() * PI, ca = cos(a0) * r, sa = sin(a0) * r, p = (ku, kv) => [0, 1, 2].map((k) => o[k] + d[k] * ku + h[k] * kv); e.poly([p(ca, sa), p(-sa, ca), p(-ca, -sa), p(sa, -ca)], cols[i % cols.length]); } return unir(s, e); };
const vide = () => { const f = GR.forme(); f.boite(.1, .1, .1, { y: -3, couleur: BOIS, trait: false }); return f.fin(); };
const forme = (fn) => { const f = GR.forme(); fn(f); return f.fin(); };
/* la ramure nue : mêmes proportions que la touffe, quelques mottes de neige */
const ramure = (h, r, al) => forme((f) => { f.barre([0, -h * .45, 0], [0, h * .35, 0], r * .13, { couleur: BOIS, cotes: 5 }); for (let i = 0; i < 6; i++) { const a = i * 2.4 + al(), y = -h * .25 + i * h * .11, x = cos(a) * r * (.95 - i * .07), z = sin(a) * r * (.95 - i * .07), y1 = y + r * (.45 + al() * .35); f.barre([0, y, 0], [x, y1, z], r * .075, { r2: r * .03, couleur: BOIS, cotes: 4 }); if (i % 2 === 0) f.sphere(r * .2, { x, y: y1 + .2, z, ey: .55, cotes: 5, etages: 3, couleur: NEIGE, trait: false }); else f.barre([x * .55, (y + y1) / 2 + r * .05, z * .55], [x * .5 + z * .35, y1 + r * .2, z * .5 - x * .35], r * .035, { couleur: BOIS, cotes: 4, trait: false }); } f.sphere(r * .24, { y: h * .38, ey: .55, cotes: 5, etages: 3, couleur: NEIGE, trait: false }); });

const cache = new Map();
X.solide = (modele, partie, saison, graine) => {
  if (saison === 'ete' || !GR.modeles[modele]) return null;
  const v = (graine >>> 0) % 5, cle = modele + '|' + (partie || '') + '|' + saison + '|' + v; if (cache.has(cle)) return cache.get(cle);
  const base = () => GR.solide(modele, partie), al = GR.hasard(17 + v * 31 + modele.length), P = saison === 'printemps', A = saison === 'automne', H = saison === 'hiver', part = partie ? partie.replace(/_\d+$/, '') : '';
  const roux = ROUX[v], roux2 = ROUX[(v + 2) % 5], fleur = v % 2 ? [BLANC, '#ffd9e6'] : [ROSE, '#ff86b0'];
  const haut = (s) => faces(s, (n) => n[1] > -.25);
  let s = null;
  if (modele === 'arbre-eponge' || modele === 'pommier') {
    if (part === 'cime') { if (H) s = ramure(modele === 'pommier' ? 7 : 6, modele === 'pommier' ? 4.2 : 3, al);
      else if (A) s = teindre(base(), (slot, r) => (slot === 1 ? (r < 120 ? roux2 : r > 138 ? '#f4bb34' : roux) : null));
      else { s = teindre(base(), (slot, r) => (slot === 1 ? (r < 120 ? (v % 2 ? TENDRE : '#f47cab') : r > 138 ? (v % 2 ? '#ffffff' : '#ffc4d8') : (v % 2 ? '#fbe6ee' : '#ff9cc2')) : modele === 'pommier' && slot === 2 ? BLANC : null)); s = semer(s, haut(s), modele === 'pommier' ? 34 : 22, .55, v % 2 ? [ROSE, '#ff86b0'] : [BLANC, '#ffe3ee'], al); } }
    else if (part === 'pomme' && (H || P)) s = vide();
    else if (part === 'feuilles') s = H ? vide() : teindre(base(), () => (A ? roux : fleur[0])); }
  else if (modele === 'saule' && part === 'branches') {
    if (H) s = forme((f) => { for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2, x = cos(a), z = sin(a), r = 4.4 + (i % 3) * .6; f.tube([[0, 0, 0], [x * r * .6, 2 - (i % 2), z * r * .6], [x * r, -1, z * r], [x * (r + .4), -5 - (i % 3), z * (r + .4)]], .34, { r2: .09, couleur: i % 2 ? BOIS : '#b59a72', cotes: 4, trait: false }); } for (let i = 0; i < 4; i++) f.sphere(.9, { x: cos(i * 1.7) * 2.2, y: 2, z: sin(i * 1.7) * 2.2, ey: .45, cotes: 6, etages: 3, couleur: NEIGE, trait: false }); });
    else s = teindre(base(), () => (A ? (al() < .5 ? '#e7b93a' : '#d9a22c') : '#b8e27a')); }
  else if (modele === 'sapin') {
    if (H && part === 'cime') s = unir(teindre(base(), () => '#3f7f68'), (() => { const e = morceaux(); for (const [y, r, h] of [[0, 3, 4], [2.5, 2.4, 3.6], [4.8, 1.8, 3.2]]) { const y0 = y + h * .42, r0 = r * .6; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = (i + 1) / 8 * PI * 2, p = (t, rr, yy) => [sin(t) * rr, yy, cos(t) * rr]; e.poly([p(a, r0, y0 - (i % 2) * .5), p(b, r0, y0 - ((i + 1) % 2) * .5), [0, y + h + .2, 0]], i % 3 ? NEIGE : OMBRE); } } return e; })()); }
  else if (modele === 'buisson' && !part) { if (H) s = enneiger(teindre(base(), (slot) => (slot === 1 ? '#6d8a6a' : slot === 3 ? NEIGE : null)), .9, .3); else if (A) s = teindre(base(), (slot) => (slot === 1 ? roux : slot === 3 ? '#c9472c' : null)); else { s = teindre(base(), (slot) => (slot === 1 ? TENDRE : null)); s = semer(s, haut(s), 14, .4, fleur, al); } }
  else if (modele === 'fleurs') { if (part === 'fleur') s = H ? vide() : A ? teindre(base(), (slot) => (slot === 1 ? roux : null)) : null; else if (H) s = enneiger(base(), 0, .3); else if (A) s = teindre(base(), () => '#a58c45'); }
  else if (modele === 'champ-ble') {
    if (part === 'rang') { if (P) s = teindre(base(), (slot, r, g) => (slot === 1 ? TENDRE : slot === 2 ? '#c4ec84' : null));
      else { const rang = +partie.split('_')[1] || 0; s = forme((f) => { for (let i = 0; i < 7; i++) f.cylindre(.5, .38, H ? .45 : .7, { x: -7.2 + i * 2.4 + (al() - .5), z: (al() - .5) * .8, cotes: 4, couleur: H ? '#cbb892' : '#e2b64c', trait: false }); if (H) for (let i = 0; i < 2; i++) f.sphere(1.6, { x: -4 + i * 8 + al() * 2, ey: .18, cotes: 6, etages: 3, couleur: NEIGE, trait: false }); else if (rang % 2 === 0) for (const x of [-4.2, 3.6]) { const bx = x + al() * 1.4; f.cylindre(1.7, 1.7, 2.6, { x: bx, y: 1.7, axe: 'x', cotes: 9, couleur: '#f0c24a' }); f.cylindre(1.75, 1.75, .35, { x: bx, y: 1.7, axe: 'x', cotes: 9, couleur: '#b5812c', trait: false }); } }); } }
    else if (!part) s = H ? enneiger(teindre(base(), () => '#b9a68a'), 0, .5, OMBRE) : teindre(base(), () => (P ? '#8fa552' : '#b08a3e')); }
  else if (modele === 'potager' && !part) { if (H) s = enneiger(base(), .5, .4); else if (A) s = teindre(base(), (slot) => (slot === 2 ? '#b98c3a' : null)); }
  else if ((modele === 'mare' || modele === 'assiette-lac') && !part) { if (H) { const e = morceaux(), y = modele === 'mare' ? .86 : 2.34, R = modele === 'mare' ? 8.1 : 11.7, n = 22; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2, ra = R * (.72 + al() * .14), rb = R * (.72 + al() * .14), p = (t, r) => [sin(t) * r, y, cos(t) * r]; e.poly([p(a, ra), p(a, R), p(b, R), p(b, rb)], i % 3 ? '#e4f6ff' : '#c4e8fa'); } s = unir(base(), e); } }
  else if (TOITS.test(modele) && !part) {
    if (H) s = enneiger(base(), modele === 'camping' || modele === 'palissade' ? 2 : 3.6);
    else if (A) { const b = base(), L = faces(b, (n, t, lueur) => n[1] > .45 && min(t[0][1], t[1][1], t[2][1]) > 3.6 && !lueur); s = L.length ? semer(b, L, min(16, 4 + L.aire / 14 | 0), .55, [roux, roux2, '#f4bb34'], al) : null; } }
  cache.set(cle, s); return s;
};

/* ── le sol de la table : des fleurs au printemps, des feuilles en automne, au pied des arbres surtout ── */
const tapisDe = (M, saison) => { const T = M.supports.table, al = GR.hasard(saison === 'printemps' ? 41 : 97), moities = [morceaux(), morceaux()];
  const voies = []; if (GR.voies) for (const id in M.voies) { const c = GR.voies.courbe(M, id), e = {}; for (let s = 0; s < c.longueur; s += 3) { c.en(s, e); voies.push([e.x, e.z]); } }
  const pris = []; const arbres = []; for (const id in M.objets) { const o = M.objets[id], m = GR.modeles[o.modele]; if (!m || o.support !== 'table') continue; if (/^(arbre-eponge|pommier|saule)$/.test(o.modele)) arbres.push(o); else if (!/^hab-|voyageurs/.test(o.modele)) pris.push([o.x, o.z, min(16, max(m.taille[0], m.taille[2]) * .55)]); }
  const libre = (x, z) => { if (Math.abs(x - T.x) > T.l / 2 - 3 || Math.abs(z - T.z) > T.p / 2 - 3) return false; if (M._relief && M._relief.eau('table', x, z) !== null) return false; for (const [a, b] of voies) if ((a - x) ** 2 + (b - z) ** 2 < 16) return false; for (const [a, b, r] of pris) if ((a - x) ** 2 + (b - z) ** 2 < r * r) return false; return true; };
  const pose = (x, z, r, col) => { if (!libre(x, z)) return; const y = GR.hauteurSol(M, 'table', x, z) + (saison === 'printemps' ? .75 : .42), a = al() * PI, e = moities[x < T.x ? 0 : 1], p = (k) => { const t = a + k * PI / 2; return [x + cos(t) * r, y + (al() - .5) * .18, z - sin(t) * r]; }; e.poly([p(0), p(1), p(2), p(3)], col); if (saison === 'printemps') e.poly([[x - .24, y + .05, z], [x, y + .05, z + .24], [x + .24, y + .05, z], [x, y + .05, z - .24]], '#ffd23c'); };
  if (saison === 'printemps') { const C = [BLANC, ROSE, '#ffe35a', '#c9a6ff', BLANC]; for (let i = 0; i < 140; i++) { const x = T.x + (al() - .5) * T.l, z = T.z + (al() - .5) * T.p, col = C[i % C.length]; for (let k = 0; k < 3; k++) pose(x + (al() - .5) * 7, z + (al() - .5) * 7, .65 + al() * .35, col); } }
  else { for (const o of arbres) for (let i = 0; i < 26; i++) { const a = al() * PI * 2, r = 1 + al() * al() * 11; pose(o.x + cos(a) * r, o.z + sin(a) * r, .6 + al() * .35, ROUX[i % 5]); } for (let i = 0; i < 130; i++) pose(T.x + (al() - .5) * T.l, T.z + (al() - .5) * T.p, .5 + al() * .35, ROUX[i % 5]); }
  return moities.map((e) => (e.P.length ? unir({ geometrie: { position: new Float32Array(0), normale: new Int8Array(0), trait: new Int8Array(0), couleur: new Uint8Array(0), matiere: new Uint8Array(0), index: new Uint32Array(0), nPrincipal: 0, indexTrait: new Uint32Array(0), nTraitPrincipal: 0 }, triangles: 0, boite: { min: [-120, 0, -65], max: [120, 100, 65] } }, e) : null)); };

/* ── le branchement ── */
const hacher = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
X.brancher = (V, M) => {
  let saison = 'ete', aSemer = 0, vagues = [], t0 = 0; const horloge = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, poses = [null, null];
  /* échange le solide d'une pièce posée (lots fixes et parties mobiles), sans rien déplacer */
  const changer = (id, s) => { const o = M.objets[id], d = o && GR.modeles[o.modele]; if (!d) return; const g = hacher(id);
    for (const lot of V.lots.values()) { const E = lot.contenu.get(id); if (!E) continue; const n = X.solide(o.modele, null, s, g) || GR.solide(o.modele, null, o.options); if (E.solide !== n) { E.solide = n; lot.sale = true; } break; }
    const Mo = V.mobile; for (const nom in d.parties || {}) (d.parties[nom].poses || [{}]).forEach((q, i) => { const E = Mo.ex.get(id + '|' + nom + i); if (!E) return; const n = X.solide(o.modele, nom, s, g) || GR.solide(o.modele, nom, o.options); if (E.solide !== n) { E.solide = n; Mo.sale = true; } }); };
  const sol = (s) => { const lots = [...V.lots.keys()].filter((k) => k.startsWith('obj:table')).sort(); poses.forEach((l, i) => { if (l) { l.oter('saisons:sol' + i); poses[i] = null; } }); if (!lots.length || (s !== 'printemps' && s !== 'automne')) return; tapisDe(M, s).forEach((solide, i) => { if (!solide) return; const lot = V.lots.get(lots[i % lots.length]); lot.mettre('saisons:sol' + i, { solide, m: GR.matrice({}) }); poses[i] = lot; }); };
  const aller = (s, dEmblee) => { saison = s; const ids = Object.keys(M.objets).filter((id) => /arbre|pommier|saule|sapin|buisson|fleurs|champ|potager|mare|assiette/.test(M.objets[id].modele) || TOITS.test(M.objets[id].modele));
    if (dEmblee) { vagues = []; for (const id of ids) changer(id, s); sol(s); return; }
    vagues = [[], [], [], [], []]; for (const id of ids) vagues[hacher(id) % 5].push(() => changer(id, s)); vagues[2].push(() => sol(s)); t0 = horloge(); let k = 0; vagues = vagues.map((l) => ({ a: .8 + 1.35 * k++, l })); };
  V.chaqueImage.push(() => { if (V.saison !== saison) aller(V.saison, !V.pret); if (aSemer && horloge() > aSemer) { aSemer = 0; sol(saison); } while (vagues.length && horloge() - t0 >= vagues[0].a) for (const f of vagues.shift().l) f(); });
  /* une pièce posée ou changée en cours d'année arrive habillée */
  V.suiveurs.push((op) => { if ((op.op === 'objet+' || op.op === 'objet=') && saison !== 'ete') changer(op.id, saison); });
  /* une voie, un coup de relief : les fleurs et les feuilles se rangent quand le geste est fini */
  V.suiveurs.push((op) => { if (/^(voie|relief|eau|objet)/.test(op.op) && (saison === 'printemps' || saison === 'automne')) aSemer = horloge() + 1.5; });
  if (V.saison !== saison) aller(V.saison, true);
  X.etat = () => ({ saison, reste: vagues.length });
};
(GR.etapesRendu = GR.etapesRendu || []).push({ nom: 'La saison', rang: 55, fn: (V, M) => X.brancher(V, M) });
if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
