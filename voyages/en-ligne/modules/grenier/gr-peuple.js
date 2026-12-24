/* La Compagnie du Grenier · gr-peuple.js : le petit peuple en carton, ses envies, ses vingt scènes, et dix clins d'œil. Simulation sans DOM, déterministe (GR.hasard).
 *  GR.peuple(M, R, V|null, { graine, depart, max }) → P : .pas(dt) · .toucher(x,y,z) → { qui, texte } | { clin, texte } | null · .envies · .stades · .gens · .stats
 *  Au rendu, P se crée tout seul (GR.etapesRendu) et s'appelle à chaque image : V.peuple. Figurines : V.cartons (un appel, partagé) ; bulles, chapeaux, parachutes, lanternes, clins : os du lot mobile de V.
 *  GR.vie : outils partagés avec gr-chat.js (grille des obstacles, chemin, véhicules).
 */
(function (R0) {
'use strict';
const GR = R0.GR = R0.GR || {}, PI = Math.PI, sin = Math.sin, cos = Math.cos, hyp = Math.hypot, abs = Math.abs, min = Math.min, max = Math.max;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const vie = GR.vie = {};

/* ═════════ le sol : grille de 3 cm (rails, meubles posés, eau) ═════════ */
const PAS = 3, LIBRE = 0, RAIL = 1, PLEIN = 2, EAU = 3;
const taille = (id) => { const m = GR.modeles && GR.modeles[id]; if (m && m.taille) return [m.taille[0], m.taille[2]]; const C = GR.catalogue, c = C && C.pieces && (Array.isArray(C.pieces) ? C.pieces.find((q) => q.id === id) : C.pieces[id]); return c && c.taille ? [c.taille[0], c.taille[1]] : [6, 6]; };
const PLAT = /^(chat|hab-|confettis|dalle|frein|elan|huile|lames|xylo|passage|paves|champ)/;
vie.grille = (M) => {
  const G = {}; let sale = true;
  if (M.ecouter) M.ecouter((op) => { if (/^(voie|objet|relief|eau|zone|lot|fin)/.test(op.op)) sale = true; });
  const faire = (id) => { const S = M.supports[id], x0 = S.x - S.l / 2, z0 = S.z - S.p / 2, nx = Math.ceil(S.l / PAS), nz = Math.ceil(S.p / PAS), c = new Uint8Array(nx * nz), g = { id, S, x0, z0, nx, nz, c };
    const T = M._relief; if (T && T.eau) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (T.eau(id, x0 + (i + .5) * PAS, z0 + (j + .5) * PAS) != null) c[j * nx + i] = EAU;
    const zone = (x, z, r, v) => { for (let j = Math.floor((z - r - z0) / PAS); j <= (z + r - z0) / PAS; j++) for (let i = Math.floor((x - r - x0) / PAS); i <= (x + r - x0) / PAS; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && hyp(x0 + (i + .5) * PAS - x, z0 + (j + .5) * PAS - z) <= r + 1) c[j * nx + i] = v; };
    for (const k in M.objets) { const o = M.objets[k]; if ((o.support || 'sol') !== id || PLAT.test(o.modele)) continue; const [l, p] = taille(o.modele), e = o.ech || 1, a = o.ry || 0, ca = cos(a), sa = sin(a), L = l * e / 2, P = p * e / 2, r = hyp(L, P);
      for (let j = Math.max(0, Math.floor((o.z - r - z0) / PAS)); j < nz && j <= (o.z + r - z0) / PAS; j++) for (let i = Math.max(0, Math.floor((o.x - r - x0) / PAS)); i < nx && i <= (o.x + r - x0) / PAS; i++) { const dx = x0 + (i + .5) * PAS - o.x, dz = z0 + (j + .5) * PAS - o.z; if (abs(ca * dx - sa * dz) < L && abs(sa * dx + ca * dz) < P) c[j * nx + i] = PLEIN; } }
    const s = {}; for (const k in M.voies) { const cb = GR.voies.courbe(M, k); if (!cb) continue; for (let u = 0; u <= cb.longueur; u += 2) { cb.en(u, s); if (s.x < x0 || s.z < z0 || s.x > x0 + S.l || s.z > z0 + S.p) continue; const h = GR.hauteurSol(M, id, s.x, s.z); if (s.y - h < 9 && s.y - h > -9) zone(s.x, s.z, 3.6, RAIL); } }
    return g; };
  const prendre = (id) => { if (sale) { for (const k in G) delete G[k]; sale = false; } if (!M.supports[id]) return null; return G[id] || (G[id] = faire(id)); };
  const caseDe = (g, x, z) => borne((z - g.z0) / PAS | 0, 0, g.nz - 1) * g.nx + borne((x - g.x0) / PAS | 0, 0, g.nx - 1);
  const type = (id, x, z) => { const g = prendre(id); return g ? g.c[caseDe(g, x, z)] : LIBRE; };
  /* une place dégagée de rayon r, la plus proche de (x,z) */
  const place = (id, x, z, r, marge) => { const g = prendre(id); if (!g) return null; const m = marge == null ? r : marge, ok = (a, b) => { if (abs(a - g.S.x) > g.S.l / 2 - m || abs(b - g.S.z) > g.S.p / 2 - m) return false; for (let u = -r; u <= r; u += PAS) for (let v = -r; v <= r; v += PAS) if (g.c[caseDe(g, a + u, b + v)] !== LIBRE) return false; return true; };
    for (let d = 0; d < 110; d += PAS) { const n = Math.max(1, Math.round(d * 2 * PI / 6)); for (let k = 0; k < n; k++) { const a = x + cos(k / n * 2 * PI) * d, b = z + sin(k / n * 2 * PI) * d; if (ok(a, b)) return { x: a, z: b }; } } return null; };
  /* A* sur la grille ; départ et arrivée toujours atteignables (6 cm autour) */
  const cout = new Float32Array(9000), vient = new Int32Array(9000), tas = [];
  const chemin = (id, x0, z0, x1, z1, poidsPlein) => { const g = prendre(id); if (!g || g.nx * g.nz > 9000) return [{ x: x1, z: z1 }]; const nx = g.nx, a = caseDe(g, x0, z0), b = caseDe(g, x1, z1); cout.fill(1e9, 0, nx * g.nz); tas.length = 0;
    const pousse = (f, k) => { let i = tas.length; tas.push([f, k]); while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= f) break; tas[i] = tas[p]; i = p; } tas[i] = [f, k]; };
    const tire = () => { const haut = tas[0], der = tas.pop(); if (tas.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[c][0] >= der[0]) break; tas[i] = tas[c]; i = c; } tas[i] = der; } return haut[1]; };
    const bi = b % nx, bj = b / nx | 0, pp = poidsPlein || 30; cout[a] = 0; vient[a] = -1; pousse(0, a); let n = 0;
    while (tas.length && n++ < 9000) { const k = tire(); if (k === b) break; const i = k % nx, j = k / nx | 0; for (let d = 0; d < 8; d++) { const di = [1, -1, 0, 0, 1, 1, -1, -1][d], dj = [0, 0, 1, -1, 1, -1, 1, -1][d], u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= nx || v >= g.nz) continue; const q = v * nx + u, t = g.c[q], c = cout[k] + (d < 4 ? 1 : 1.414) * (t === PLEIN ? pp : t === EAU ? 14 : t === RAIL ? 6 : 1); if (c < cout[q]) { cout[q] = c; vient[q] = k; pousse(c + hyp(u - bi, v - bj), q); } } }
    if (cout[b] >= 1e9) return [{ x: x1, z: z1 }]; const L = []; for (let k = vient[b]; k >= 0 && vient[k] >= 0; k = vient[k]) L.push({ x: g.x0 + (k % nx + .5) * PAS, z: g.z0 + ((k / nx | 0) + .5) * PAS }); L.reverse(); L.push({ x: x1, z: z1 }); return L; };
  return { type, place, chemin, prendre, salir: () => { sale = true; } };
};
/* petits accessoires : peu de facettes (le budget est partagé) */
vie.sobre = (f) => { const cap = (v, m) => Math.min(v || m, m), O = (o, x) => Object.assign({}, o, { trait: false }, x), s = f.sphere, c = f.cylindre, t = f.tore, b = f.boite, fa = f.face;
  f.sphere = (r, o) => s(r, O(o, { cotes: cap(o && o.cotes, 5), etages: cap(o && o.etages, 3) })); f.cylindre = (x, y, h, o) => c(x, y, h, O(o, { cotes: cap(o && o.cotes, 6) })); f.tore = (R_, r, o) => t(R_, r, O(o, { cotes: cap(o && o.cotes, 7), tube: 3 })); f.boite = (l, h, p, o) => b(l, h, p, O(o, { biseau: 0 })); f.face = (P, o) => fa(P, O(o)); return f; };
/* les véhicules du moment : position, avant (ux,uz), demi-longueur, vitesse */
const longs = new WeakMap();
const demiL = (fiche) => { if (!fiche) return 8; let l = longs.get(fiche); if (l) return l; l = 8; try { const m = GR.vehicule && GR.vehicule(fiche), an = m && (typeof m === 'string' ? GR.modeles[m] : m).ancrages; if (an && an.attelageAv) { const av = an.attelageAv, ar = an.attelageAr; l = abs((av[0] != null ? av[0] : av) - (ar[0] != null ? ar[0] : ar)) / 2 || 8; } } catch (e) { /* */ } longs.set(fiche, l); return l; };
vie.vehicules = (M, R, L) => { let n = 0; for (const id in R.trains) { const t = R.trains[id]; if (!t.vehicules) continue; const F = M.trains[id] && M.trains[id].vehicules; for (let i = 0; i < t.vehicules.length; i++) { const v = t.vehicules[i]; if (v.etat === 'range') continue; const w = L[n] || (L[n] = {}), q = v.q || [0, 0, 0, 1]; w.x = v.x; w.y = v.y; w.z = v.z; const ux = 1 - 2 * (q[1] * q[1] + q[2] * q[2]), uz = 2 * (q[0] * q[2] - q[3] * q[1]), l = hyp(ux, uz) || 1; w.ux = ux / l; w.uz = uz / l; w.d = demiL(F && F[i]); w.v = abs(t.v || 0); w.arret = t.arret; w.train = id; w.rang = i; w.fiche = F && F[i]; n++; } } L.length = n; return L; };

/* ═════════ les vingt scènes et les envies ═════════ */
const SCENES = [ /* qui, geste, bulle, phrase */
  [['boulangere', 'facteur'], 'echange', 'pain', 'Un pain contre une lettre : marché conclu.'], [['mariee', 'ballons'], 'danse', 'musique', 'La mariée a trouvé un cavalier gonflé.'],
  [['chef-gare', 'controleuse'], 'salut', 'train', 'Il est l’heure. Laquelle ? La bonne.'], [['pecheur', 'scaphandrier'], 'salut', 'eau', 'Tu as vu la mer ? J’ai une assiette.'],
  [['peintre', 'sculptrice'], 'rire', 'coeur', 'C’est très beau. C’est à l’envers.'], [['astronome', 'ecoliere'], 'salut', 'lumiere', 'Là-haut, c’est une ampoule. Oui, mais laquelle ?'],
  [['magicien', 'jumeaux'], 'rire', 'coeur', 'Il n’y avait qu’un jumeau. Et hop.'], [['contrebassiste', 'cuisinier'], 'danse', 'musique', 'Un air à la louche.'],
  [['explorateur', 'alpiniste'], 'ronde', 'visite', 'Le sommet de la malle reste à conquérir.'], [['fermiere-oie', 'cycliste'], 'poursuite', 'train', 'L’oie veut le vélo.'],
  [['ramoneur', 'bonhomme-neige'], 'poursuite', 'eau', 'Pas la suie, pas la suie !'], [['souris-diplomate', 'chien-imper'], 'echange', 'pain', 'Accord : un tiers de fromage, deux tiers d’os.'],
  [['lectrice', 'fantome'], 'salut', 'ombre', 'Elle tourne la page. Qui a tourné la page ?'], [['papillons', 'astronome'], 'poursuite', 'lumiere', 'Il attrapait des étoiles.'],
  [['garde-barriere', 'chien-imper'], 'salut', 'train', 'On attend le train, sous l’imperméable.'], [['mecanicien', 'sculptrice'], 'echange', 'visite', 'Une clé de douze contre un ciseau.'],
  [['dame-valises', 'explorateur'], 'ronde', 'gare', 'Vous portez ? Toutes les valises ?'], [['ecoliere', 'jumeaux', 'magicien'], 'ronde', 'musique', 'Une ronde à trois et demi.'],
  [['boulangere', 'cuisinier', 'pecheur'], 'rire', 'pain', 'Le poisson est trop cuit. Personne ne l’a pêché.'], [['chef-gare', 'fantome', 'controleuse'], 'salut', 'gare', 'Un billet valide. Et aucun voyageur.']];
const ENVIES = ['train', 'gare', 'pain', 'ombre', 'eau', 'lumiere', 'musique', 'visite'];
const VEUT = { train: null, gare: /gare|halte/, pain: /boulang|cafe/, ombre: /arbre|sapin|saule|pommier/, eau: /mare|lac|fontaine|moulin|assiette/, lumiere: /lampad|guirlande|lanterne|phare|lampe/, musique: /xylo|phono|fanfare|chef|boite-musique|kiosque/, visite: /gare|halte/ };

GR.peuple = (M, R, V, opt) => {
  opt = opt || {}; const hasard = GR.hasard(opt.graine || 11), entre = (a, b) => a + (b - a) * hasard(), choix = (L) => L[hasard() * L.length | 0];
  const G = vie.grille(M), veh = [], sauve = M.reglages && M.reglages.village;
  const P = { gens: [], envies: ENVIES, stades: ((GR.textes && GR.textes.peuple.stades) || []).slice(), stade: 0, comblees: (sauve && sauve.comblees) || 0, t: 0, scenes: SCENES, stats: { montees: 0, descentes: 0, scenes: 0, chapeaux: 0, sauts: 0, parachutes: 0, attentesMax: 0, maisons: 0 }, g: G };
  P.stade = P.stades.filter((s) => s.a <= P.comblees).length - 1;
  let reste = 0, prochEnvie = 4, prochScene = opt.scene || 12, lent = 0, scene = null;
  const bulles = [], chapeaux = [];
  const NOMS = ['dame-valises', 'fantome', 'souris-diplomate', 'scaphandrier', 'bonhomme-neige', 'chef-gare', 'boulangere', 'facteur', 'controleuse', 'ecoliere', 'peintre', 'lectrice', 'pecheur', 'magicien', 'contrebassiste', 'mariee', 'astronome', 'jumeaux', 'cuisinier', 'cycliste', 'fermiere-oie', 'sculptrice', 'ramoneur', 'ballons', 'explorateur', 'alpiniste', 'chien-imper', 'mecanicien', 'garde-barriere', 'papillons'];

  /* ── les lieux, lus dans le monde ── */
  let lieux = [], quais = [], vu = -1;
  const monde = () => { const L = [], Q = []; for (const k in M.objets) { const o = M.objets[k], sup = o.support || 'sol', a = o.ry || 0, [l, p] = taille(o.modele), pt = (x, z) => ({ id: k, m: o.modele, sup, x: o.x + cos(a) * x + sin(a) * z, z: o.z - sin(a) * x + cos(a) * z });
      if (/^(gare|halte|grande-gare)$/.test(o.modele)) { for (const dx of o.modele === 'halte' ? [2] : [-9, 0, 9]) { const q = pt(dx, o.modele === 'grande-gare' ? p / 2 + 1 : o.modele === 'halte' ? .6 : -4.6); q.y = o.y + (o.modele === 'gare' ? 1.65 : o.modele === 'halte' ? 1.5 : .8); q.quai = true; Q.push(q); } }
      else if (/maison|chalet|immeuble|boulang|cafe|mairie|ecole|clocher|camping|cabane|mare|lac|fontaine|fleurs|pommier|saule|marche|kiosque/.test(o.modele) && !/^hab-/.test(o.modele)) L.push(pt(0, p / 2 + 3.5)); }
    lieux = L; quais = Q; };
  const unLieu = (sup) => { const L = lieux.filter((q) => q.sup === sup); if (L.length && hasard() < .9) { const q = choix(L); return { sup, x: q.x + entre(-4, 4), z: q.z + entre(-1.5, 3), m: q.m }; } const S = M.supports[sup], q = G.place(sup, S.x + entre(-.4, .4) * S.l, S.z + entre(-.4, .4) * S.p, 3); return q ? { sup, x: q.x, z: q.z } : { sup, x: S.x, z: S.z }; };
  const sol = (sup, x, z) => { const h = GR.hauteurSol(M, sup, x, z); return h === h ? h : M.supports[sup].y; };

  /* ── les gens ── */
  const naitre = (qui, ou) => { if (P.gens.length >= (opt.max || 60)) return null; const k = P.gens.length, o = ou || unLieu('table'), q = { k, cle: 'peu' + k, qui, nom: qui, sup: o.sup, x: o.x, z: o.z, y: 0, dy: 0, rz: 0, etat: 'repos', attend: entre(0, 6), h: /jumeaux|chien|souris|fantome/.test(qui) ? 3.3 : entre(3.7, 4.3), allure: entre(3.6, 5.6), u: hasard(), route: [], ir: 0, bloque: 0, saute: 0, envie: null, maison: { sup: o.sup, x: o.x, z: o.z }, train: null }; q.y = sol(q.sup, q.x, q.z); P.gens.push(q); return q; };
  const aller = (q, but, puis) => { if (G.type(q.sup, but.x, but.z) === RAIL && puis !== 'quai') { const p = G.place(q.sup, but.x, but.z, 3); if (p) but = p; } q.but = but; q.puis = puis || 'repos'; q.route = G.chemin(q.sup, q.x, q.z, but.x, but.z); q.ir = 0; q.etat = 'marche'; q.duree = 0; };
  const versQuai = (q) => { const L = quais.filter((a) => a.sup === q.sup); if (!L.length) return false; const a = choix(L); q.quai = a; aller(q, { x: a.x + entre(-2, 2), z: a.z + entre(-.6, .6) }, 'quai'); return true; };
  const decider = (q) => {
    if (nuit() && hasard() < .8 && q.qui !== 'fantome' && q.qui !== 'astronome') return aller(q, q.maison, 'dedans');
    if (q.qui === 'scaphandrier' || q.envie === 'eau') { const e = lieux.filter((a) => /mare|lac|fontaine|moulin/.test(a.m) && a.sup === q.sup); if (e.length && hasard() < .8) { const a = choix(e); return aller(q, { x: a.x, z: a.z }); } }
    if (q.qui === 'souris-diplomate' && P.chat && P.chat.surTable && P.chat.surTable()) { const c = P.chat.position; return aller(q, { x: c.x + entre(12, 18), z: c.z + entre(8, 14) }, 'nego'); }
    q.glisse = M.reglages && M.reglages.saison === 'hiver' && hasard() < .3 ? entre(.5, 1.1) : 0;
    const r = hasard(); if (r < (q.qui === 'dame-valises' || q.qui === 'fantome' ? .75 : .34) && versQuai(q)) return; aller(q, unLieu(q.sup)); };

  const nuit = () => { const h = M.reglages && M.reglages.heure != null ? M.reglages.heure : 15; return h >= 21 || h < 6; };
  const bulle = (q, genre, d) => { if (bulles.some((b) => b.q === q)) return; const meme = bulles.filter((b) => b.genre === genre); if (meme.length >= (genre === 'coeur' ? 2 : 1)) bulles.splice(bulles.indexOf(meme[0]), 1); if (bulles.length >= 6) bulles.shift(); bulles.push({ q, genre, t: 0, d: d || 5 }); };

  /* ── un pas de carton : on n'avance que pendant le bond ── */
  const BOND = .36, AIR = .7;
  const bondir = (q, dt, presse) => { const b = q.route[q.ir]; if (!b) return true; const dx = b.x - q.x, dz = b.z - q.z, d = hyp(dx, dz);
    /* l'hiver, on prend parfois son élan pour une glissade */
    if (q.glisse > 0 && M.reglages && M.reglages.saison === 'hiver') { q.glisse -= dt; const v = q.allure * 2.2 * dt; q.dy = 0; q.rz = .3; if (d <= v) { q.x = b.x; q.z = b.z; q.ir++; return q.ir >= q.route.length; } q.x += dx / d * v; q.z += dz / d * v; return false; }
    const uAv = q.u; q.u = (q.u + dt / (BOND * (presse ? .7 : 1))) % 1; if (q.u < uAv) q.pied = !q.pied;
    if (q.u < AIR) { const v = q.allure * (presse ? 1.9 : 1) / AIR * dt; q.dy = sin(PI * q.u / AIR) * (presse ? 1.3 : .8); q.rz = (q.pied ? .13 : -.13) * sin(PI * q.u / AIR);
      if (d <= v) { q.x = b.x; q.z = b.z; q.ir++; return q.ir >= q.route.length; } q.x += dx / d * v; q.z += dz / d * v; } else { q.dy = 0; q.rz = 0; }
    return false; };
  const danger = (x, z, y, marge) => { for (const v of veh) { const dx = x - v.x, dz = z - v.z; if (abs(y - v.y) < 9 && hyp(dx, dz) < v.d + marge + v.v * 1.6) { if (v.v < .5 && abs(dx * v.uz - dz * v.ux) > 4) continue; return v; } } return null; };
  const marcher = (q, dt) => {
    q.duree += dt; let presse = G.type(q.sup, q.x, q.z) === RAIL || q.presse;
    const b = q.route[q.ir];
    if (b && G.type(q.sup, b.x, b.z) === RAIL && G.type(q.sup, q.x, q.z) !== RAIL) { let libre = true; for (let j = q.ir; j < q.route.length && j < q.ir + 5 && libre; j++) { const c = q.route[j]; if (G.type(q.sup, c.x, c.z) !== RAIL) break; if (danger(c.x, c.z, q.y, 6)) libre = false; }
      if (!libre) { q.bloque += dt; q.dy = 0; q.rz = 0; P.stats.attentesMax = max(P.stats.attentesMax, q.bloque); if (q.bloque > 18) { q.bloque = 0; q.presse = false; q.etat = 'repos'; q.attend = entre(1, 4); } return false; } }
    if (b) for (const v of veh) { if (v.v >= 1 || abs(q.y - v.y) > 7) continue; const d = hyp(b.x - q.x, b.z - q.z) || 1, k = min(1, 1.6 / d), dx = q.x + (b.x - q.x) * k - v.x, dz = q.z + (b.z - q.z) * k - v.z; if (abs(dx * v.ux + dz * v.uz) < v.d + 3.2 && abs(dz * v.ux - dx * v.uz) < 2.6 && abs(dz * v.ux - dx * v.uz) < abs((q.z - v.z) * v.ux - (q.x - v.x) * v.uz)) { q.dy = 0; q.rz = 0; if ((q.bloque += dt) > 8) { q.bloque = 0; q.presse = false; q.etat = 'repos'; q.attend = entre(1, 4); } return false; } }
    q.bloque = 0;
    return bondir(q, dt, presse); };

  /* ── monter, descendre ── */
  const places = {};
  const wagonLibre = (train) => { const W = veh.filter((v) => v.train === train && v.rang > 0); if (!W.length) return null; const vy = W.filter((v) => v.fiche && /voyag|tasse|lit|salon|imper|restau/.test(v.fiche.modele || '')), L = vy.length ? vy : W; let mieux = null; for (const v of L) { const c = train + ':' + v.rang; if ((places[c] || 0) < 2 && (!mieux || (places[c] || 0) < (places[train + ':' + mieux.rang] || 0))) mieux = v; } return mieux; };
  const vehDe = (train, rang) => { for (const v of veh) if (v.train === train && v.rang === rang) return v; return null; };
  const monter = (q, v) => { const c = v.train + ':' + v.rang; q.siege = places[c] ? 1 : -1; places[c] = (places[c] || 0) + 1; q.etat = 'monte'; q.train = v.train; q.rang = v.rang; q.de = [q.x, q.y, q.z]; q.tb = 0; q.depuis = q.quai ? q.quai.id : null; P.stats.montees++; };
  const quitter = (q) => { const c = q.train + ':' + q.rang; if (places[c]) places[c]--; q.train = null; };
  const descendre = (q, a, v) => { q.de = [v.x, v.y + 4, v.z]; quitter(q); q.quai = a; q.sup = a.sup; q.x = a.x + entre(-2, 2); q.z = a.z; q.tb = 0; q.etat = 'descend'; P.stats.descentes++; };

  /* ── une image à pas fixe ── */
  const un = (q, dt) => {
    if (q.saute > 0) q.saute -= dt;
    switch (q.etat) {
      case 'repos': q.dy = 0; q.rz = sin(P.t * 1.1 + q.k * 2.4) * .04; if ((q.attend -= dt) <= 0) { q.attend = entre(2, 11); decider(q); } break;
      case 'marche': if (q.puis === 'quai') { let v = null; for (const w of veh) if (w.arret === 'gare' && hyp(w.x - q.x, w.z - q.z) < 34) { q.presse = true; if (hyp(w.x - q.x, w.z - q.z) < 15) v = w; } if (v && q.qui !== 'dame-valises') { const w = wagonLibre(v.train); if (w && hyp(w.x - q.x, w.z - q.z) < 45) { q.presse = false; monter(q, w); break; } } }
        if (marcher(q, dt)) { q.dy = 0; q.rz = 0; q.presse = false; q.etat = q.puis === 'quai' ? 'quai' : q.puis === 'dedans' ? 'dedans' : q.puis === 'scene' ? 'scene' : 'repos'; q.attend = q.puis === 'nego' ? 7 : entre(3, 12); q.ta = 0; if (q.puis === 'nego') { q.saute = 1; bulle(q, 'visite', 5); } } else if (q.duree > 70) { q.etat = 'repos'; q.attend = 1; } break;
      case 'quai': { q.ta += dt; q.dy = 0; q.rz = sin(P.t * 2 + q.k) * .06;
        for (const v of veh) { if (v.arret !== 'gare' || hyp(v.x - q.x, v.z - q.z) > 26) continue;
          if (q.qui === 'dame-valises') { /* toujours d'un cheveu */ q.cible = { x: v.x, z: v.z, train: v.train }; q.etat = 'rate'; q.tb = 0; break; }
          const w = wagonLibre(v.train); if (w && hyp(w.x - q.x, w.z - q.z) < 70) { monter(q, w); break; } }
        if (q.etat === 'quai' && q.ta > 45) { q.etat = 'repos'; q.attend = 0; } break; }
      case 'rate': { q.tb += dt; const c = q.cible, dx = c.x - q.x, dz = c.z - q.z, d = hyp(dx, dz), parti = !veh.some((v) => v.train === c.train && v.arret === 'gare');
        if (parti || q.tb > 12) { q.etat = 'repos'; q.attend = 2.5; q.saute = 1.2; bulle(q, 'train', 3); break; }
        if (d > 6 && q.tb > 1.2) { q.route = [{ x: q.x + dx / d * (d - 5.5), z: q.z + dz / d * (d - 5.5) }]; q.ir = 0; if (!danger(q.route[0].x, q.route[0].z, q.y, 2) || G.type(q.sup, q.route[0].x, q.route[0].z) !== RAIL) bondir(q, dt, true); } else q.dy = 0; break; }
      case 'monte': { const v = vehDe(q.train, q.rang); if (!v) { quitter(q); q.etat = 'repos'; break; } q.tb += dt / .7; const u = min(1, q.tb); q.x = q.de[0] + (v.x - q.de[0]) * u; q.z = q.de[2] + (v.z - q.de[2]) * u; q.y = q.de[1] + (v.y + 3 - q.de[1]) * u + sin(PI * u) * 4; q.dy = 0; if (u >= 1) { q.etat = 'abord'; q.ta = 0; q.parti = false; } break; }
      case 'abord': { const v = vehDe(q.train, q.rang); if (!v) { quitter(q); q.etat = 'repos'; q.x = q.maison.x; q.z = q.maison.z; q.sup = q.maison.sup; break; } q.ta += dt; q.x = v.x + v.ux * q.siege * 3.2; q.z = v.z + v.uz * q.siege * 3.2; q.y = v.y + 2.4; q.ux = v.ux; q.uz = v.uz;
        if (v.arret !== 'gare') q.parti = true;
        if (q.parti && v.arret === 'gare' && q.ta > (q.qui === 'fantome' ? 40 : 9)) { const a = quais.find((a) => hyp(a.x - v.x, a.z - v.z) < 24 && (a.id !== q.depuis || q.ta > 45)); if (a) descendre(q, a, v); }
        else if (q.ta > 150 && v.v < 8 && quais.length) { descendre(q, choix(quais), v); } break; }
      case 'descend': { q.tb += dt / .8; const u = min(1, q.tb), y1 = q.quai.y; q.y = q.de[1] + (y1 - q.de[1]) * u + sin(PI * u) * 4; q.px = q.de[0] + (q.x - q.de[0]) * u; q.pz = q.de[2] + (q.z - q.de[2]) * u; if (u >= 1) { q.etat = 'repos'; q.attend = entre(1, 3); q.saute = 1; if (q.envie === 'visite') comble(q); } break; }
      case 'dedans': if (!nuit()) { q.etat = 'repos'; q.attend = entre(0, 8); } else if ((q.attend -= dt) < -40) { q.attend = 0; if (hasard() < .2) q.etat = 'repos'; } break;
      case 'para': { q.tb += dt; q.y -= dt * 7; q.x += sin(q.tb * 2 + q.k) * dt * 2.5; const h = sol(q.sup, q.x, q.z); if (q.y <= h) { q.y = h; q.etat = 'bravo'; q.tb = 0; } break; }
      case 'bravo': q.tb += dt; q.saute = .3; if (q.tb > 4) { q.etat = 'repos'; q.attend = 1; } break;
      case 'scene': q.ta = (q.ta || 0) + dt; if (!scene) { q.etat = 'repos'; q.attend = 1; } break;
    }
    /* le sol sous les pieds, et le train qui arrive : on saute de côté */
    if (q.etat === 'repos' || q.etat === 'marche' || q.etat === 'quai' || q.etat === 'rate' || q.etat === 'scene' || q.etat === 'bravo') {
      const quai = q.quai && hyp(q.x - q.quai.x, q.z - q.quai.z) < 5; q.y = quai ? q.quai.y : sol(q.sup, q.x, q.z);
      for (const v of veh) { const dx = q.x - v.x, dz = q.z - v.z; if (abs(dx) > 26 || abs(dz) > 26 || abs(q.y - v.y) > 7) continue; const a = dx * v.ux + dz * v.uz, l = dx * -v.uz + dz * v.ux;
        if (abs(a) < v.d + 3 + v.v * .2 && abs(l) < (v.v < 1 ? 2.3 : 4.1)) { const s = l < 0 ? -1 : 1; const e = v.v < 1 ? 3 : 4.5; q.x += -v.uz * (s * e - l); q.z += v.ux * (s * e - l); q.saute = .5; q.dy = 1.6; P.stats.sauts++; }
        if (v.v > 30 && hyp(dx, dz) < 11 && !(q.decoiffe > P.t)) { q.decoiffe = P.t + 50; q.saute = .8; P.stats.chapeaux++; if (chapeaux.length < 3) chapeaux.push({ q, x: q.x, y: q.y + q.h, z: q.z, vx: v.ux * 6 + entre(-3, 3), vy: 14, vz: v.uz * 6 + entre(-3, 3), t: 0 }); } } }
    if (q.qui === 'bonhomme-neige' && q.etat !== 'para' && q.etat !== 'abord') { let chaud = null; if (!(q.fui > P.t)) for (const v of veh) if (v.v > 1 && v.rang === 0 && hyp(v.x - q.x, v.z - q.z) < 18) chaud = v; if (chaud && q.etat !== 'marche') { const p = G.place(q.sup, q.x * 2 - chaud.x, q.z * 2 - chaud.z, 3); if (p) { q.presse = true; q.fui = P.t + 20; aller(q, p); } } }
  };

  const comble = (q) => { if (!q.envie) return; q.envie = null; bulle(q, 'coeur', 3); q.saute = 1.5; for (let i = bulles.length - 1; i >= 0; i--) if (bulles[i].q === q && bulles[i].genre !== 'coeur') bulles.splice(i, 1); if (!bulles.some((b) => b.q === q)) bulle(q, 'coeur', 3); P.comblees++; croitre(); };
  const croitre = () => { let s = 0; for (let i = 0; i < P.stades.length; i++) if (P.comblees >= P.stades[i].a) s = i; const monte = s > P.stade; if (monte) P.stade = s;
    if (M.faire) M.faire({ op: 'reglage', champs: { village: { comblees: P.comblees, stade: P.stade } }, sansTrace: true });
    if (!monte) return; const g = quais[0] || lieux[0] || { x: 0, z: 0 }, p = G.place('table', g.x, g.z, 9); const modele = ['maison', 'maison', 'cafe', 'maison'][s] || 'maison';
    if (p && opt.batir !== false) { const r = M.faire({ op: 'objet+', objet: { modele, support: 'table', x: p.x, y: sol('table', p.x, p.z), z: p.z, ry: entre(-.4, .4), ech: 1 }, sansTrace: true }); if (r.ok) P.stats.maisons++; G.salir(); monde(); }
    for (let i = 0; i < 4; i++) { const n = naitre(NOMS[P.gens.length % NOMS.length], p ? { sup: 'table', x: p.x + entre(-7, 7), z: p.z + entre(7, 10) } : null); if (n) n.saute = 3; }
    P.nouveau = { t: P.t, nom: P.stades[s].nom }; };

  const combleeMaintenant = (q) => { const e = q.envie; if (e === 'train') return veh.some((v) => v.v > 3 && hyp(v.x - q.x, v.z - q.z) < 24); if (e === 'visite') return quais.length > 3 && q.etat === 'abord';
    const re = VEUT[e], R2 = e === 'gare' ? 34 : e === 'ombre' ? 18 : 24; if (e === 'gare') return quais.some((a) => hyp(a.x - q.x, a.z - q.z) < R2); let n = 0; for (const k in M.objets) { const o = M.objets[k]; if (re.test(o.modele) && hyp(o.x - q.x, o.z - q.z) < R2 && ++n >= (e === 'ombre' ? 2 : 1)) return true; } return false; };

  /* ── les scènes à deux ou trois ── */
  const libres = (q) => q.etat === 'repos' || (q.etat === 'marche' && q.puis !== 'dedans' && !q.envie);
  const jouer = () => { const L = SCENES.filter((s) => s !== P.derniere && s[0].every((n) => P.gens.some((q) => q.qui === n && libres(q)))); if (!L.length) return false; const s = choix(L), A = s[0].map((n) => P.gens.find((q) => q.qui === n && libres(q))), a = A[0], p = G.place(a.sup, a.x, a.z, 6); if (!p) return false;
    scene = { s, A, t: 0, c: p }; P.derniere = s; A.forEach((q, i) => { q.quai = null; aller(q, { x: p.x + (i - (A.length - 1) / 2) * 5, z: p.z + (i === 2 ? 3 : 0) }, 'scene'); }); return true; };
  const tenir = (dt) => { const S = scene, A = S.A; if (A.some((q) => q.etat !== 'scene' && !(q.etat === 'marche' && q.puis === 'scene'))) { scene = null; return; }
    if (A.some((q) => q.etat === 'marche')) { if ((S.att = (S.att || 0) + dt) > 40) scene = null; return; }
    if (!S.t) { P.stats.scenes++; P.parole = { q: A[0], texte: S.s[3], t: P.t }; } S.t += dt; const g = S.s[1], t = S.t;
    A.forEach((q, i) => { const c = S.c, k = (i - (A.length - 1) / 2);
      if (g === 'salut') q.rz = -k * max(0, sin(t * 2.4 - i * 1.4)) * .45; else if (g === 'danse') { q.dy = abs(sin(t * 5 + i * PI / 2)) * 1.4; q.rz = sin(t * 5 + i * PI) * .2; } else if (g === 'rire') { q.dy = max(0, sin(t * 9 + i * 2)) * .5 * (sin(t * 1.3 + i) > 0 ? 1 : 0); q.rz = sin(t * 9 + i) * .08; }
      else if (g === 'echange') { const u = max(0, sin(t * 1.6)); q.x = c.x + k * (5 - 2.2 * u); q.dy = u > .95 ? .6 : 0; } else { const a = t * (g === 'poursuite' ? 2.1 : 1.1) - i * (g === 'poursuite' ? .9 : 2 * PI / A.length), r = g === 'poursuite' ? 6 : 4; q.x = c.x + cos(a) * r; q.z = c.z + sin(a) * r * .7; q.dy = abs(sin(t * 8 + i)) * .9; } });
    if (t > 1 && !S.b) { S.b = 1; bulle(A[0], S.s[2], 6); } if (t > 4 && S.b === 1) { S.b = 2; bulle(A[A.length - 1], 'coeur', 3); }
    if (t > 10) { A.forEach((q) => { q.etat = 'repos'; q.attend = entre(1, 4); }); scene = null; } };

  const pasFixe = (dt) => {
    P.t += dt; vie.vehicules(M, R, veh);
    if (P.t - vu > 2 || vu < 0) { vu = P.t; monde(); }
    for (const q of P.gens) un(q, dt);
    if (scene) tenir(dt); else if ((prochScene -= dt) <= 0) prochScene = jouer() ? entre(25, 55) : 4;
    if ((prochEnvie -= dt) <= 0) { prochEnvie = entre(20, 40); const L = P.gens.filter((q) => !q.envie && q.etat === 'repos'); if (L.length) { const q = choix(L); q.envie = choix(ENVIES); q.te = P.t; bulle(q, q.envie, 8); } }
    if ((lent -= dt) <= 0) { lent = 1; for (const q of P.gens) if (q.envie && q.etat !== 'dedans' && P.t - q.te > 4) { if (combleeMaintenant(q)) comble(q); else if (P.t - q.te > 60) q.envie = null; else if (hasard() < .06) bulle(q, q.envie, 4); } }
    for (let i = bulles.length - 1; i >= 0; i--) if ((bulles[i].t += dt) > bulles[i].d) bulles.splice(i, 1);
    for (let i = chapeaux.length - 1; i >= 0; i--) { const c = chapeaux[i]; c.t += dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.vy -= 22 * dt; const h = sol(c.q.sup, c.x, c.z) + .4; if (c.y < h) { c.y = h; c.vx *= .9; c.vz *= .9; c.vy = 0; } if (c.t > 4) { const u = min(1, (c.t - 4) / .8); c.x += (c.q.x - c.x) * u * .2; c.z += (c.q.z - c.z) * u * .2; c.y += (c.q.y + c.q.h - c.y) * u * .2; if (c.t > 4.8) chapeaux.splice(i, 1); } }
  };

  /* ── les catastrophes ── */
  if (R.ecouter) R.ecouter((e) => { if (e.genre !== 'deraille' && e.genre !== 'choc') return; const ids = e.ids || [];
    if (e.genre === 'deraille') { let n = 0; for (const q of P.gens) if (q.train && ids.some((i) => String(i).split(':')[0] === q.train)) { quitter(q); q.etat = 'para'; q.sup = 'table'; q.x = borne(e.x + entre(-18, 18), -115, 115); q.z = borne(e.z + entre(-18, 18), -60, 60); q.y = max(e.y || 76, sol('table', q.x, q.z)) + entre(20, 34); q.tb = 0; q.quai = null; n++; P.stats.parachutes++; }
      for (const q of P.gens) if (libres(q) && hyp(q.x - e.x, q.z - e.z) < 45) { q.etat = 'bravo'; q.tb = -2.5; } P.parole = { q: P.gens.find((q) => q.etat === 'para') || P.gens[0], texte: choix(GR.textes.peuple.apresCrash), t: P.t }; } });

  /* ═════════ les dix clins d'œil ═════════ */
  const CLINS = P.clins = [['saint-flocon', 'table', 100, -59], ['patatras', 'commode', 0, 30], ['fracas', 'table', -113, -58], ['cymatique', 'table', 112, 58], ['ferrofluide', 'table', -113, 57], ['ruche', 'table', 30, 40], ['fourmiliere', 'table', -40, 61], ['aquareve', 'table', 4, 58], ['lutherie', 'malle', 0, 0], ['nimbus', 'table', -108, -10]]
    .map(([id, sup, x, z]) => { const S = M.supports[sup] || M.supports.table, c = { id, sup, x: S.x + x, z: S.z + z, y: 0, texte: ((GR.textes && GR.textes.clins.find((q) => q[0] === id)) || [])[1] || '', trouve: false, a: 0 }; c.y = sol(S.id, c.x, c.z); return c; });

  P.toucher = (x, y, z) => { for (const q of P.gens) if (q.etat !== 'dedans' && hyp(q.x - x, q.z - z) < 3.4 && abs(q.y + 2 - y) < 6) { q.saute = 1.6; const pensee = q.envie ? (GR.textes.peuple.envies.find((e) => e[0] === q.envie) || [])[1] : choix(GR.textes.peuple.pensees); bulle(q, q.envie || 'coeur', 3); return { qui: q.qui, texte: pensee }; }
    for (const c of P.clins) if (hyp(c.x - x, c.z - z) < 5.5 && abs(c.y - y) < 9) { c.trouve = true; c.a = 4; return { clin: c.id, texte: c.texte }; } return null; };

  /* ── au départ : les figurines posées seules (hab-…) prennent vie, puis le village se peuple ── */
  monde();
  const pris = []; for (const k in M.objets) { const o = M.objets[k], m = /^hab-(.+)$/.exec(o.modele); if (m) { const q = naitre(m[1], { sup: o.support || 'table', x: o.x, z: o.z }); if (q) pris.push(k); } }
  const n0 = (opt.depart || 22) + P.stade * 4; for (let i = 0; P.gens.length < n0 && i < 90; i++) { const nom = NOMS[i % NOMS.length]; if (i < NOMS.length && P.gens.some((q) => q.qui === nom)) continue; naitre(nom); }

  P.pas = (dt) => { reste = min(reste + dt, .2); let n = 0; while (reste >= 1 / 30) { pasFixe(1 / 30); reste -= 1 / 30; n++; } for (const c of P.clins) if (c.a > 0) c.a -= dt; if (V && n) dessin(dt); };

  /* ═════════ le dessin (rien de tout cela en Node) ═════════ */
  let objets = null, tour = 0;
  const preparer = () => { const Mo = V.mobile; objets = { bulles: {}, chapeaux: [], paras: [], lanternes: [], clins: [] };
    const os = (cle, fab) => { const f = vie.sobre(GR.forme()); fab(f); const o = Mo.os(); Mo.mettre(cle, { solide: f.fin(), os: o }); Mo.cacher(o); return o; };
    const sans = { trait: false, lueur: 1 }, av = (o) => Object.assign({}, sans, o);
    const fond = (f) => { f.cylindre(2.5, 2.5, .3, { axe: 'z', cotes: 8, couleur: '#fffdf4', lueur: .75 }); f.face([[-.7, -2.2, 0], [0, -3.7, 0], [.7, -2.2, 0]], av({ couleur: '#fffdf4' })); };
    const coeur = (f, c, e, x, y) => { f.sphere(.55 * e, av({ x: x - .48 * e, y: y + .35 * e, z: .3, ez: .4, cotes: 8, etages: 4, couleur: c })); f.sphere(.55 * e, av({ x: x + .48 * e, y: y + .35 * e, z: .3, ez: .4, cotes: 8, etages: 4, couleur: c })); f.face([[x - .98 * e, y + .15 * e, .4], [x, y - 1.1 * e, .4], [x + .98 * e, y + .15 * e, .4]], av({ couleur: c })); };
    const b = (f, l, h, x, y, c) => f.boite(l, h, .2, av({ x, y, z: .25, couleur: c }));
    const ICONES = { coeur: (f) => coeur(f, '#e8456a', 1.35, 0, 0),
      train: (f) => { b(f, 2.6, 1.2, 0, -.5, '#d8483a'); b(f, 1, 1.1, .7, .6, '#3f6fb0'); b(f, .5, .9, -.8, .7, '#2f2a3a'); for (const x of [-.8, .8]) f.cylindre(.45, .45, .2, av({ x, y: -.7, z: .4, axe: 'z', cotes: 8, couleur: '#2f2a3a' })); },
      gare: (f) => { b(f, 2.4, 1.6, 0, -1, '#e8b87a'); f.face([[-1.6, .6, .3], [1.6, .6, .3], [0, 1.8, .3]], av({ couleur: '#c8503c' })); b(f, .7, 1, 0, -1, '#6a4030'); },
      pain: (f) => { f.sphere(1.3, av({ z: .2, ex: 1.25, ey: .65, ez: .3, cotes: 10, etages: 5, couleur: '#d99a4a' })); for (const x of [-.7, 0, .7]) f.boite(.2, .9, .1, av({ x, y: -.3, z: .65, rz: -.6, couleur: '#8a5a2a' })); },
      ombre: (f) => { b(f, .4, 1.2, 0, -1.6, '#7c4a2c'); f.sphere(1.2, av({ y: .3, z: .2, ez: .3, cotes: 9, etages: 5, couleur: '#4fa04e' })); },
      eau: (f) => { f.sphere(.95, av({ y: -.5, z: .2, ez: .35, cotes: 10, etages: 5, couleur: '#3f9ad8' })); f.face([[-.85, -.1, .4], [.85, -.1, .4], [0, 1.7, .4]], av({ couleur: '#3f9ad8' })); },
      lumiere: (f) => { f.sphere(1, av({ y: .3, z: .2, ez: .35, cotes: 10, etages: 5, couleur: '#ffd23a' })); b(f, .9, .7, 0, -1.4, '#8a8a9a'); },
      musique: (f) => { for (const x of [-.7, .9]) { f.sphere(.5, av({ x: x - .25, y: -.9, z: .2, ez: .4, cotes: 8, etages: 4, couleur: '#6a4ab0' })); b(f, .22, 2.1, x + .12, -.9, '#6a4ab0'); } b(f, 1.9, .4, .32, 1, '#6a4ab0'); },
      visite: (f) => { coeur(f, '#f0902e', .7, -.9, .3); coeur(f, '#3fa890', .7, .9, -.5); } };
    for (const g in ICONES) objets.bulles[g] = (g === 'coeur' ? [0, 1] : [0]).map((i) => os('vie:b' + g + i, (f) => { fond(f); ICONES[g](f); }));
    for (let i = 0; i < 3; i++) objets.chapeaux.push(os('vie:ch' + i, (f) => { const c = ['#2f2a3a', '#c8503c', '#3f6fb0', '#e8b84a', '#5a8a4a'][i]; f.cylindre(1.2, 1.2, .18, { cotes: 9, couleur: c }); f.cylindre(.7, .55, .9, { y: .15, cotes: 9, couleur: c }); }));
    for (let i = 0; i < 4; i++) objets.paras.push(os('vie:pa' + i, (f) => { f.sphere(3, { y: 6.4, ey: .6, demi: true, cotes: 10, etages: 3, couleur: ['#e8604a', '#4f9ad0', '#f0b83a'][i % 3] }); for (const s of [-1, 1]) { f.barre([0, 2.8, 0], [s * 2.8, 6.4, 0], .07, { cotes: 4, couleur: '#5a4a50', trait: false }); f.barre([0, 2.8, 0], [0, 6.4, s * 2.8], .07, { cotes: 4, couleur: '#5a4a50', trait: false }); } }));
    for (let i = 0; i < 4; i++) objets.lanternes.push(os('vie:la' + i, (f) => { f.boite(.8, .9, .8, { couleur: '#ffd060', lueur: 1, trait: false }); f.boite(1, .2, 1, { y: .9, couleur: '#3a3040', trait: false }); }));
    const C = { 'saint-flocon': (f) => { f.boite(5, 6, 4, { couleur: '#f4ead8' }); f.toit(5.4, 2.4, 4.4, { y: 6, couleur: '#4f7fb0' }); f.boite(3.8, 1.5, .2, { y: 3.8, z: 2.1, couleur: '#fff', trait: false }); f.texte('LAIT', { h: 1, couleur: '#c8303c', y: 4, z: 2.25 }); f.sphere(.9, { x: .9, y: 1.7, z: 2.2, ez: .45, couleur: '#f590b4', cotes: 9, etages: 5 }); for (const s of [-.3, .3]) f.sphere(.13, { x: .9 + s, y: 1.9, z: 2.62, couleur: '#2a2030', trait: false }); },
      patatras: (f) => { f.cylindre(3.4, 3.4, .1, { x: 1.5, cotes: 14, couleur: '#b8763a', trait: false }); f.sphere(1.6, { y: 1.9, ex: 1.3, couleur: '#fbfbf4', cotes: 10, etages: 6 }); f.barre([1.2, 2.5, 0], [1.9, 4.6, 0], .45, { couleur: '#fbfbf4' }); f.sphere(.8, { x: 2, y: 5, couleur: '#fbfbf4', cotes: 9, etages: 5 }); f.cylindre(.35, 0, 1.1, { x: 3.1, y: 4.8, axe: 'x', couleur: '#f59a2b', cotes: 5 }); f.boite(.9, .16, .1, { x: 2.3, y: 5.55, z: .68, rz: .35, couleur: '#2a2030', trait: false }); for (const s of [-.6, .6]) f.boite(.25, 1, .25, { z: s, couleur: '#f59a2b' }); },
      fracas: (f) => { f.boite(4.4, 12, 2, { couleur: '#2e2a38', biseau: .3 }); f.boite(4, .2, .1, { y: 6, z: 1.05, couleur: '#f4f0e8', trait: false }); for (const [x, y] of [[-1, 9.6], [1, 8], [-1, 3.6], [1, 2], [0, 2.8], [1, 3.6], [-1, 2]]) f.sphere(.5, { x, y, z: 1.05, ez: .25, couleur: '#f4f0e8', trait: false, cotes: 8, etages: 3 }); f.boite(5.4, 1, 3, { y: 12, couleur: '#c8503c' }); },
      cymatique: (f) => { f.boite(8, .7, 8, { couleur: '#3a3848' }); for (const r of [1.2, 2.5, 3.6]) f.tore(r, .22, { y: .8, couleur: '#f0d890', cotes: 4 + r * 4 | 0, tube: 3, trait: false }); },
      ferrofluide: (f) => { f.cylindre(2.6, 2.6, 2, { couleur: '#cfe8f0', cotes: 10 }); f.cylindre(2.7, 2.7, .5, { y: 2, couleur: '#b8b8c8', cotes: 10 }); f.cylindre(.9, 0, 2.6, { y: 2.4, couleur: '#1c1a24', brille: .9, cotes: 7 }); for (let i = 0; i < 6; i++) f.cylindre(.55, 0, 1.5, { x: cos(i * 1.05) * 1.5, y: 2.4, z: sin(i * 1.05) * 1.5, couleur: '#1c1a24', brille: .9, cotes: 6 }); f.boite(1.4, .7, .8, { x: 4, couleur: '#d8303c' }); },
      ruche: (f) => { f.sphere(.8, { ex: 1.35, couleur: '#ffc62a', cotes: 8, etages: 5 }); f.sphere(.76, { x: -.2, ex: .3, ey: 1.04, ez: 1.04, couleur: '#2a2030', trait: false }); for (const s of [-.6, .6]) f.sphere(.6, { y: .8, z: s, ex: .8, ey: .15, couleur: '#eaf6ff', trait: false, cotes: 7, etages: 3 }); },
      fourmiliere: (f) => { for (let i = 0; i < 5; i++) { const x = i * 2.6 - 5; for (const [d, r] of [[-.55, .4], [0, .3], [.55, .36]]) f.sphere(r, { x: x + d, y: .45, couleur: '#3a2230', cotes: 6, etages: 3, trait: false }); if (i % 2 === 0) f.boite(.9, .9, .9, { x, y: .75, couleur: '#ffffff' }); } },
      aquareve: (f) => { f.sphere(2.6, { y: 2.4, ey: .85, couleur: '#4f9ad0', brille: .5, cotes: 11, etages: 7 }); f.cylindre(.5, .3, 3, { x: 3, y: 3, rz: -.9, couleur: '#4f9ad0' }); f.tore(1.3, .3, { x: -2.6, y: 2.6, axe: 'z', couleur: '#4f9ad0', cotes: 9 }); f.sphere(.6, { y: 4.8, couleur: '#f4f0e8', cotes: 8, etages: 4 }); f.sphere(1.4, { x: 5.4, y: .2, ex: 1.6, ey: .15, couleur: '#7fd0f0', trait: false }); },
      lutherie: (f) => { const c = ['#e8504a', '#f09030', '#f0c830', '#60b050', '#3f9ad8']; c.forEach((k, i) => f.boite(1.4, .5, 8 - i, { x: i * 1.8 - 3.6, y: 1, couleur: k })); for (const z of [-2, 2]) f.boite(10, 1, .7, { z, couleur: '#b8743f' }); f.barre([-3, 2, 4], [2, 3.4, -1], .15, { couleur: '#7c4a2c' }); f.sphere(.6, { x: 2, y: 3.4, z: -1, couleur: '#e8567a' }); },
      nimbus: (f) => { for (const [x, y, r] of [[0, 0, 2.6], [2.6, -.4, 1.9], [-2.6, -.5, 1.8], [1, 1.3, 1.7]]) f.sphere(r, { x, y, couleur: '#ffffff', cotes: 9, etages: 6 }); } };
    for (const c of P.clins) objets.clins.push(os('vie:' + c.id, (f) => { C[c.id](f); }));
    objets.gouttes = [0, 1, 2].map((i) => os('vie:g' + i, (f) => f.sphere(.4, { ey: 1.7, couleur: '#4fa8e8', trait: false, cotes: 6, etages: 4 }))); };

  const dessin = (dt) => { const Mo = V.mobile, C = V.cartons; if (!Mo || !C) return; if (!objets) preparer(); tour++;
    const oeil = (V.camera && V.camera.oeil) || { x: 0, y: 200, z: 200 }, pose = (o, t) => Mo.poser(o, GR.matrice(t)), face = (x, z) => Math.atan2(oeil.x - x, oeil.z - z);
    if (tour % 20 === 1) for (const k of pris) C.oter(k + '|hab0');
    for (const q of P.gens) { let x = q.x, y = q.y + q.dy, z = q.z, buste = false, h = q.h, saute = q.saute > 0 ? 1 : 0;
      if (q.etat === 'descend') { x = q.px; z = q.pz; }
      if (q.etat === 'abord') { const nx = -q.uz, nz = q.ux, s = (oeil.x - x) * nx + (oeil.z - z) * nz > 0 ? 1 : -1; x += nx * s * 2.35; z += nz * s * 2.35; buste = true; h = 2.7; }
      if (q.etat === 'dedans') y = -900; if (q.qui === 'fantome' && !buste) y += .8 + sin(P.t * 1.6) * .5;
      if (!q.pose) { C.mettre(q.cle, { type: 'voyageur', nom: q.qui, x, y, z, h, saute, buste }); q.pose = true; q.buste = buste; }
      else if (q.buste !== buste) { C.oter(q.cle); C.mettre(q.cle, { type: 'voyageur', nom: q.qui, x, y, z, h, saute, buste }); q.buste = buste; }
      else C.bouger(q.cle, { x, y, z, saute, rz: q.rz }); }
    const n = {}; for (const g in objets.bulles) for (const o of objets.bulles[g]) Mo.cacher(o);
    for (const b of bulles) { const L = objets.bulles[b.genre], i = n[b.genre] || 0, q = b.q; if (!L || i >= L.length || q.etat === 'dedans') continue; n[b.genre] = i + 1; const u = min(1, b.t * 4, (b.d - b.t) * 4), e = max(.01, u * (1 + .25 * max(0, 1 - b.t * 3))); pose(L[i], { x: q.x, y: q.y + q.h + 3.6 + sin(P.t * 2 + q.k) * .25, z: q.z, ry: face(q.x, q.z), ech: e * .82 }); }
    objets.chapeaux.forEach((o, i) => { const c = chapeaux[i]; if (!c) return Mo.cacher(o); pose(o, { x: c.x, y: c.y, z: c.z, rz: c.t < 1.4 ? c.t * 9 : .2, ech: 1 }); });
    let p = 0; for (const q of P.gens) if (q.etat === 'para' && p < 4) pose(objets.paras[p++], { x: q.x, y: q.y, z: q.z, rz: sin(q.tb * 2 + q.k) * .15 }); for (; p < 4; p++) Mo.cacher(objets.paras[p]);
    let l = 0; if (nuit()) for (const q of P.gens) if (l < 4 && q.etat !== 'dedans' && q.etat !== 'abord') pose(objets.lanternes[l++], { x: q.x + 1.8, y: q.y + 1.3 + q.dy, z: q.z + .4 }); for (; l < 4; l++) Mo.cacher(objets.lanternes[l]);
    P.clins.forEach((c, i) => { let x = c.x, y = c.y, z = c.z, ry = 0, rz = 0, ech = 1; const a = c.a > 0 ? c.a : 0;
      if (c.id === 'ruche') { const w = veh.find((v) => v.fiche && /jardin|fleur/.test(v.fiche.modele || '')) || veh.find((v) => v.rang === 2) || veh[0]; if (w) { x = w.x + cos(P.t * 2.3) * 4; z = w.z + sin(P.t * 3.1) * 3; y = w.y + 9 + sin(P.t * 5) * 1.2; ry = -P.t * 2.3; c.x = x; c.y = y; c.z = z; } }
      else if (c.id === 'fourmiliere') x += sin(P.t * .12) * 14; else if (c.id === 'nimbus') { y += 30 + sin(P.t * .7) * 1.5; ech = 1 + a * .03; } else if (c.id === 'patatras') { ry = -1.2; rz = a ? sin(P.t * 9) * .06 : 0; } else if (c.id === 'cymatique') { const v = veh.some((v) => hyp(v.x - x, v.z - z) < 30); ry = v ? sin(P.t * 7) * .12 : 0; } else if (c.id === 'ferrofluide') ech = 1 + sin(P.t * 2.2) * .04 + a * .06;
      if (a && c.id !== 'nimbus') y += abs(sin(a * 8)) * a * .5; pose(objets.clins[i], { x, y, z, ry, rz, ech }); });
    const nu = P.clins[9]; objets.gouttes.forEach((o, i) => { if (nu.a <= 0) return Mo.cacher(o); const u = (P.t * 1.4 + i * .33) % 1; pose(o, { x: nu.x + (i - 1) * 2.2, y: nu.y + 27 - u * 25, z: nu.z }); });
  };
  return P;
};
(GR.etapesRendu = GR.etapesRendu || []).push({ nom: 'La vie du grenier', rang: 60, fn: (V, M, R) => { if (!V.mobile || !M || !R) return; const P = V.peuple = GR.peuple(M, R, V); const C = GR.chat ? (V.chat = GR.chat(M, R, V)) : null; P.chat = C; V.vie = { toucher: (x, y, z) => (C && C.toucher(x, y, z)) || P.toucher(x, y, z) };
  V.chaqueImage.push((dt) => { try { P.pas(dt); if (C) C.pas(dt); } catch (e) { if (!V.vie.erreur) console.error(e); V.vie.erreur = e; } }); } });
if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
