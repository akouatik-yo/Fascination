/* Les maladroits — ml-atelier.js : l'atelier (fabriquer sa créature au doigt).
 *  ML.vues.atelier : tiroir de bois (objets, yeux autocollants, pattes, pieds, crayon), établi sur la table, puis « Le lâcher ».
 *  Gestes, à un doigt :  tirer un objet du tiroir (ou le toucher) · tirer une patte depuis le bord d'un objet ou depuis un point cousu ·
 *    glisser un œil sur n'importe quoi · glisser un objet pour le déplacer (vers le tiroir : il est rangé) · le bouton rond pour tourner et grandir.
 *    À deux doigts : tourner et grandir.  Vivant : on l'attrape, il pend, il retombe.
 *  ML.atelier : les opérations sur le plan (pures, sans écran) : poser, patte, oeil, attacher, miroir, retirer, transformer, finir, forme.
 *  ml-atelier.css accompagne ce fichier. Les objets photo entrent au catalogue par une brique de travail : même silhouette à l'entraînement qu'à l'écran. */

// ——— les trouvailles qui n'étaient pas encore au catalogue (silhouettes relevées sur les photos)
ML.brique('atelier-objets', function (ML) {
  'use strict';
  const O = (id, nom, matiere, l, h, prof, plein, contour) => { if (!ML.objets[id]) ML.objets[id] = { id, nom, matiere, l, h, prof, plein, corps: true, patte: false, pied: false, contour }; };
  O('theiere', 'la théière', 'metal', 6.4, 4.8, 4.4, 0.16, [[-0.5, 0.202], [-0.39, -0.214], [-0.23, -0.466], [-0.143, -0.496], [0.074, -0.5], [0.215, -0.475], [0.456, -0.139], [0.5, 0.08], [0.466, 0.197], [0.415, 0.252], [0.002, 0.5], [-0.491, 0.223]]);
  O('escargot', 'la coquille d’escargot', 'nacre', 4.8, 3.85, 3.2, 0.2, [[-0.49, -0.157], [-0.437, -0.322], [-0.209, -0.5], [0.368, -0.483], [0.5, -0.417], [0.457, -0.037], [0.384, 0.182], [0.242, 0.38], [0.116, 0.463], [-0.149, 0.488], [-0.311, 0.393], [-0.48, 0.107]]);
  O('pelote', 'la pelote', 'laine', 4.4, 4.3, 4.2, 0.7, [[-0.5, -0.044], [-0.407, -0.345], [-0.23, -0.472], [0.047, -0.5], [0.33, -0.419], [0.469, -0.21], [0.479, 0.154], [0.341, 0.387], [0.119, 0.493], [-0.213, 0.472], [-0.379, 0.337], [-0.469, 0.193]]);
  O('grelot', 'le grelot', 'metal', 3, 3.6, 3, 0.12, [[-0.421, -0.255], [-0.291, -0.409], [0.031, -0.5], [0.241, -0.444], [0.433, -0.248], [0.5, -0.038], [0.408, 0.119], [0.128, 0.437], [0.048, 0.49], [-0.144, 0.444], [-0.395, 0.122], [-0.5, -0.049]]);
  O('gland', 'le gland', 'bois', 2.7, 3.7, 2.7, 0.75, [[-0.495, 0.07], [-0.36, -0.228], [-0.26, -0.359], [0.034, -0.5], [0.287, -0.336], [0.369, -0.205], [0.491, 0.084], [0.437, 0.248], [0.12, 0.48], [0.034, 0.5], [-0.36, 0.287], [-0.495, 0.156]]);
  O('pot', 'le petit pot', 'pierre', 4.4, 4, 4.4, 0.2, [[-0.486, 0.226], [-0.298, -0.444], [-0.265, -0.48], [-0.06, -0.5], [0.171, -0.496], [0.291, -0.448], [0.478, 0.222], [0.489, 0.476], [0.312, 0.5], [-0.211, 0.5], [-0.424, 0.488], [-0.5, 0.46]]);
  O('moufle', 'la moufle', 'laine', 4, 5, 2.4, 0.7, [[-0.492, 0.089], [-0.215, -0.469], [-0.141, -0.497], [0.391, -0.497], [0.441, -0.447], [0.492, 0.024], [0.488, 0.277], [0.398, 0.409], [0.23, 0.491], [0.105, 0.5], [-0.039, 0.453], [-0.461, 0.205]]);
  O('cle', 'la vieille clé', 'metal', 6.2, 2.45, 0.7, 0.45, [[-0.5, -0.079], [-0.481, -0.183], [-0.393, -0.452], [-0.353, -0.5], [0.459, -0.484], [0.466, -0.468], [0.5, -0.024], [0.491, 0.127], [-0.312, 0.5], [-0.359, 0.484], [-0.412, 0.397], [-0.487, 0.119]]);
  O('pinceau', 'le pinceau', 'bois', 7, 1.95, 1.1, 0.65, [[-0.491, -0.375], [-0.469, -0.5], [-0.438, -0.5], [0.375, -0.295], [0.453, -0.216], [0.491, -0.091], [0.5, 0.045], [0.459, 0.239], [0.381, 0.33], [-0.456, 0.5], [-0.487, 0.432], [-0.5, 0.205]]);
  O('tire-bouchon', 'le tire-bouchon', 'bois', 4.4, 4.6, 1.6, 0.3, [[-0.479, 0.29], [-0.011, -0.476], [0.014, -0.497], [0.489, 0.311], [0.5, 0.411], [0.475, 0.462], [0.393, 0.49], [0.064, 0.5], [-0.054, 0.5], [-0.425, 0.486], [-0.479, 0.452], [-0.5, 0.383]]);
  O('galet-ocre', 'le galet blond', 'pierre', 7, 3.25, 4, 0.66, [[-0.5, -0.021], [-0.438, -0.261], [-0.328, -0.394], [-0.058, -0.5], [0.201, -0.458], [0.429, -0.289], [0.49, 0.127], [0.425, 0.31], [0.247, 0.458], [-0.032, 0.5], [-0.308, 0.43], [-0.448, 0.282]]);
  if (ML.ancrer) ML.ancrer();
}, { travail: true });

(function (g) {
  'use strict';
  const ML = g.ML;
  const P = ML.plan, PI = Math.PI, DEG = PI / 180;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const R3 = (v) => Math.round(v * 1000) / 1000;
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };

  /* ═════════════════════ 1. les opérations sur le plan ═════════════════════ */
  const A = (ML.atelier = {});
  A.PATTES = {
    ressort: { nom: 'ressort', objet: 'ressort', h: 0.85 },
    fil: { nom: 'fil de fer', objet: 'fil-de-fer', h: 0.45 },
    feutre: { nom: 'feutre', objet: 'patte-feutre', h: 1.1 },
    allumette: { nom: 'allumette', objet: 'allumette', h: 0.5, prof: 0.5 },
    bois: { nom: 'bois', objet: 'membre', h: 0.85 },
    plume: { nom: 'plume', objet: 'plume', h: 1.2 }, fourchette: { nom: 'fourchette', objet: 'fourchette', h: 0.8 }, crayon: { nom: 'crayon', objet: 'crayon', h: 0.65 },
    brindille: { nom: 'brindille', objet: 'brindille', h: 1.3 }, chaine: { nom: 'chaîne', objet: 'chaine', h: 0.6 }, cuillere: { nom: 'cuillère', objet: 'petite-cuillere', h: 1 },
    dents: { nom: 'brosse', objet: 'brosse-dents', h: 1 }, corde: { nom: 'corde', objet: 'corde', h: 0.6 }, metre: { nom: 'mètre', objet: 'metre', h: 0.65 }, vis: { nom: 'vis', objet: 'vis', h: 0.85 },
  };
  A.PIEDS = {
    gomme: { nom: 'gomme', s: { objet: 'gomme', l: 2.3, h: 0.8, a: 0, deb: 0.38, dy: -0.32 } },
    bouton: { nom: 'bouton', s: { objet: 'petit-bouton', l: 2.1, h: 0.6, a: 0, deb: 0.4, dy: -0.22 } },
    chausson: { nom: 'chausson', s: { objet: 'chausson', l: 2.3, h: 1, a: 0, deb: 0.32, dy: -0.3 } },
    de: { nom: 'dé', s: { objet: 'de-a-coudre', l: 1.6, h: 1.7, prof: 1.6, a: 0, deb: 0.5, dy: -0.7 } },
    bouchon: { nom: 'bouchon', s: { objet: 'bouchon', l: 2, h: 1.3, prof: 1.5, a: 0, deb: 0.45, dy: -0.5 } },
    perle: { nom: 'perle', s: { objet: 'perle', l: 1.3, h: 1.3, prof: 1.3, a: 0, deb: 0.5, dy: -0.35 } },
    ventouse: { nom: 'ventouse', s: { objet: 'ventouse', l: 2.2, h: 1.3, prof: 2, a: 0, deb: 0.45, dy: -0.5 } },
    roulette: { nom: 'roulette', s: { objet: 'roulette', l: 1.4, h: 2.2, a: 0, deb: 0.4, dy: -0.9 } },
    monnaie: { nom: 'sou', s: { objet: 'monnaie', l: 1.8, h: 1.8, a: 0, deb: 0.5, dy: -0.6 } },
    roue: { nom: 'roue', s: { objet: 'roue', l: 2.3, h: 2.3, a: 0, deb: 0.5, dy: -0.8 } },
    rien: { nom: 'sans pied', s: null },
  };
  A.YEUX = [0.55, 0.8, 1.12];
  A.LIMITE = 26;

  const par = (plan, id) => plan.pieces.find((p) => p.id === id);
  const libre = (plan, prefixe) => { let n = 1; while (plan.pieces.some((p) => p.id === prefixe + n || p.id.startsWith(prefixe + n + '-')) || plan.liens.some((l) => l.id === 'l-' + prefixe + n)) n++; return prefixe + n; };
  A.neuf = () => ({ v: 1, id: 'a-' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36), nom: 'Sans nom', graine: 1 + Math.floor(Math.random() * 100000), pieces: [], liens: [], yeux: [] });

  const contourM = (p) => P.contour(p).map(([x, y]) => P.monde(p, x, y));
  const dedans = (poly, x, y) => { let d = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) d = !d; } return d; };
  const proche = (poly, x, y) => { let m = 1e9, X = 0, Y = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay, t = borne(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1), px = ax + ex * t, py = ay + ey * t, d = Math.hypot(x - px, y - py); if (d < m) { m = d; X = px; Y = py; } } return [m, X, Y]; };
  const echantillon = (poly, pas) => { const r = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)); for (let k = 0; k < n; k++) r.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return r; };
  // deux pièces : se recouvrent-elles, et où ; sinon à quelle distance et par quels points
  const rencontre = (p, q) => {
    const a = contourM(p), b = contourM(q), ea = echantillon(a, 0.25), eb = echantillon(b, 0.25);
    const commun = ea.filter(([x, y]) => dedans(b, x, y)).concat(eb.filter(([x, y]) => dedans(a, x, y)));
    if (commun.length) { let X = 0, Y = 0; for (const [x, y] of commun) { X += x; Y += y; } return { d: 0, n: commun.length, x: X / commun.length, y: Y / commun.length }; }
    let r = { d: 1e9 };
    for (const [x, y] of eb) { const [d, X, Y] = proche(a, x, y); if (d < r.d) r = { d, n: 0, ax: X, ay: Y, bx: x, by: y }; }
    return r;
  };

  const sous = (plan, id) => { const ar = P.arbre(plan), r = new Set([id]); for (const k of ar.ordre) { const q = ar.parent[k]; if (q && r.has(q.parent)) r.add(k); } return r; };
  A.sous = sous;
  const glisser = (plan, ensemble, dx, dy) => { for (const p of plan.pieces) if (ensemble.has(p.id)) { p.x += dx; p.y += dy; } for (const l of plan.liens) if (ensemble.has(l.b)) { l.x += dx; l.y += dy; } };
  A.glisser = glisser;
  const patteLa = (p) => p.role === 'patte' || p.role === 'pied';
  // la hanche d'une patte : on remonte tant que le parent est lui aussi une patte
  const hanche = (plan, id) => { const ar = P.arbre(plan); let k = id; while (ar.parent[k] && patteLa(par(plan, k)) && patteLa(par(plan, ar.parent[k].parent))) k = ar.parent[k].parent; return k; };
  A.hanche = hanche;

  // relie la pièce `id` (et ce qui y tient) à la plus proche des autres, en la poussant au contact
  const groupeDe = (plan, id) => { const g2 = new Set([id]); let encore = true; while (encore) { encore = false; for (const l of plan.liens) if (g2.has(l.a) !== g2.has(l.b)) { g2.add(l.a); g2.add(l.b); encore = true; } } return g2; };
  A.attacher = (plan, id) => {
    const bloc = groupeDe(plan, id), p = par(plan, id), autres = plan.pieces.filter((q) => !bloc.has(q.id));
    if (!p || !autres.length) return null;
    let choix = null, m = 1e9;
    for (const q of autres) { const r = rencontre(q, p), note = r.d > 0 ? r.d + (patteLa(q) ? 0.6 : 0) : -r.n * (patteLa(q) ? 0.3 : 1) / 1000 - (patteLa(q) ? 0 : 1); if (note < m) { m = note; choix = { q, r }; } }
    const { q, r } = choix; let x, y;
    if (r.d > 0) {
      const u = r.ax - r.bx, v = r.ay - r.by, n = Math.hypot(u, v) || 1, dx = u + (u / n) * 0.15, dy = v + (v / n) * 0.15;
      glisser(plan, bloc, dx, dy); x = r.ax; y = r.ay;
    } else { x = r.x; y = r.y; }
    plan.liens.push({ id: 'l-' + p.id, a: q.id, b: p.id, x: R3(x), y: R3(y), type: 'muscle', min: -0.9, max: 0.9, force: 0.05, auto: 1 });
    return q.id;
  };

  /* ——— les accroches : des points sur chaque objet et chaque membre ——— */
  A.ancres = (plan, ens) => {
    const r = [];
    for (const p of plan.pieces) if (!ens || ens.has(p.id)) ML.ancresDe(p).forEach(([x, y, m], i) => { const [X, Y] = P.monde(p, x, y); r.push({ id: p.id, i, X, Y, m }); });
    return r;
  };
  // les couples (une accroche du bloc tenu, une accroche d'ailleurs) à moins de R cm, du plus près au plus loin
  A.paires = (plan, bloc, R) => {
    const a = A.ancres(plan, bloc), r = [];
    for (const q of A.ancres(plan)) if (!bloc.has(q.id)) for (const p of a) { const d = Math.hypot(p.X - q.X, p.Y - q.Y); if (d < R) r.push({ p, q, d }); }
    return r.sort((u, v) => u.d - v.d);
  };
  // retourne les liens d'un groupe pour qu'ils partent de `tete`
  const enraciner = (plan, tete) => {
    const vu = new Set([tete]), file = [tete];
    while (file.length) { const c = file.shift(); for (const l of plan.liens) { const o = l.a === c ? l.b : l.b === c ? l.a : null; if (o && !vu.has(o)) { if (l.b === c) { l.b = l.a; l.a = c; const t = l.min; l.min = -l.max; l.max = -t; } vu.add(o); file.push(o); } } }
    return vu;
  };
  const noeud = (plan, a, b, x, y, mode) => { let id = 'l-' + b; while (plan.liens.some((l) => l.id === id)) id += 'x'; const l = { id, a, b, x: R3(x), y: R3(y), type: 'muscle', min: -0.9, max: 0.9, force: 0.05, auto: 1, noeud: 1 }; plan.liens.push(l); if (mode) A.regler(plan, l, mode); return l; };
  // accroche le bloc de `id` sur les couples donnés (déjà au contact) : un point = articulé, deux points = raide, deux voisins = entre les deux
  A.accrocher = (plan, id, paires) => {
    if (!paires.length) return 0;
    const ar = P.arbre(plan), bloc = sous(plan, id), { p, q } = paires[0];
    if (ar.parent[id]) plan.liens = plan.liens.filter((l) => l.id !== ar.parent[id].lien);
    for (const k of enraciner(plan, p.id)) delete (par(plan, k) || {}).seul;
    const l = noeud(plan, q.id, p.id, q.X, q.Y);
    let n = 1;
    const second = paires.find((z) => z.q.id === q.id && Math.hypot(z.q.X - q.X, z.q.Y - q.Y) > 1 && z.d < 0.07);
    if (second) { A.regler(plan, l, 'raide'); l.d2 = [R3(second.q.X - q.X), R3(second.q.Y - q.Y)]; n = 2; }
    const autre = paires.find((z) => z.q.id !== q.id && z.d < 0.14 && !bloc.has(z.q.id));
    if (autre) {
      const a2 = P.arbre(plan), k = autre.q.id; let z = q.id, ancetre = false; while (z) { if (z === k) ancetre = true; z = a2.parent[z] && a2.parent[z].parent; }
      if (!ancetre && a2.parent[k]) { plan.liens = plan.liens.filter((w) => w.id !== a2.parent[k].lien); enraciner(plan, k); noeud(plan, autre.p.id, k, autre.q.X, autre.q.Y); n = 3; }
    }
    return n;
  };
  A.MODES = { libre: 'articulé', ressort: 'ressort', raide: 'raide', muscle: 'muscle' };
  A.regler = (plan, l, mode) => {
    if (!l.m0) l.m0 = [l.min, l.max];
    l.mode = mode; l.type = mode === 'raide' ? 'libre' : mode;
    if (mode === 'raide') { l.min = 0; l.max = 0; } else if (mode === 'libre') { l.min = -2.6; l.max = 2.6; } else { [l.min, l.max] = l.m0[0] || l.m0[1] ? l.m0 : [-0.9, 0.9]; delete l.d2; }
  };
  A.detacher = (plan, idLien) => {
    const l = plan.liens.find((z) => z.id === idLien); if (!l) return null;
    const bloc = sous(plan, l.b), pa = par(plan, l.a), pb = par(plan, l.b);
    plan.liens = plan.liens.filter((z) => z !== l); pb.seul = 1;
    const u = pb.x - pa.x, v = pb.y - pa.y, n = Math.hypot(u, v) || 1;
    for (const p of plan.pieces) if (bloc.has(p.id)) { p.x = R3(p.x + (u / n) * 1.6); p.y = R3(p.y + (v / n) * 1.6); }
    for (const z of plan.liens) if (bloc.has(z.a) && bloc.has(z.b)) { z.x = R3(z.x + (u / n) * 1.6); z.y = R3(z.y + (v / n) * 1.6); }
    return l.b;
  };

  // un objet du tiroir
  A.poser = (plan, objet, x, y) => {
    const o = ML.objets[objet], id = libre(plan, 'o');
    plan.pieces.push({ id, objet, role: 'corps', x: R3(x), y: R3(y), a: 0, l: o.l, h: o.h, prof: o.prof, forme: null, matiere: o.matiere, cote: 0 });
    return id;
  };

  // une patte tirée de (X, Y) jusqu'à (X1, Y1) ; rend l'identifiant de la hanche
  A.patte = (plan, corps, X, Y, X1, Y1, matiere, pied) => {
    const m = A.PATTES[matiere] || A.PATTES.ressort, L = borne(Math.hypot(X1 - X, Y1 - Y), 1.2, 11), th = Math.atan2(Y1 - Y, X1 - X) / DEG;
    const n = L < 3.1 ? 1 : L < 6 ? 2 : 3, plis = n === 1 ? [0] : n === 2 ? [16, -16] : [20, -22, 9], som = plis.reduce((s, a) => s + Math.cos(a * DEG), 0), l = R3(L / som);
    const butees = [[-1.9, 1.9], [-1.8, 1.0], [-1.4, 1.4]];
    const nPattes = plan.pieces.filter((p) => p.role === 'patte' && (!par(plan, P.arbre(plan).parent[p.id] ? P.arbre(plan).parent[p.id].parent : '') || !patteLa(par(plan, P.arbre(plan).parent[p.id].parent)))).length;
    const segs = plis.map((a, i) => ({ objet: m.objet, l, h: R3(m.h * (1 - i * 0.08)), ...(m.prof ? { prof: m.prof } : {}), a: R3(th + a), min: butees[i][0], max: butees[i][1], force: 0.1 }));
    const f = A.PIEDS[pied] && A.PIEDS[pied].s;
    if (f) segs.push(Object.assign({ role: 'pied', type: 'ressort', min: -0.6, max: 0.6, force: 0.08 }, f));
    const nom = libre(plan, 'j') + '-';
    const avant = plan.liens.length;
    P.patte(plan, corps, R3(X), R3(Y), segs, nPattes % 2 ? 1 : -1, nom);
    for (const l of plan.liens.slice(avant)) l.auto = 1;
    return nom + '1';
  };
  // le bout libre d'un segment : à l'opposé de son attache
  const bout = (plan, p) => { const l = plan.liens.find((q) => q.b === p.id); const s = l && P.local(p, l.x, l.y)[0] > 0 ? -1 : 1; return P.monde(p, (s * p.l) / 2, 0); };
  A.changerPied = (plan, idHanche, pied) => {
    const bloc = sous(plan, idHanche), pieds = plan.pieces.filter((p) => bloc.has(p.id) && p.role === 'pied').map((p) => p.id);
    plan.pieces = plan.pieces.filter((p) => !pieds.includes(p.id)); plan.liens = plan.liens.filter((l) => !pieds.includes(l.b) && !pieds.includes(l.a)); plan.yeux = plan.yeux.filter((y) => !pieds.includes(y.piece));
    const f = A.PIEDS[pied] && A.PIEDS[pied].s; if (!f) return;
    const b2 = sous(plan, idHanche), segs = plan.pieces.filter((p) => b2.has(p.id) && p.role === 'patte'), dernier = segs[segs.length - 1];
    if (!dernier) return;
    const [X, Y] = bout(plan, dernier), avant = plan.liens.length;
    P.patte(plan, dernier.id, R3(X), R3(Y), [Object.assign({ role: 'pied', type: 'ressort', min: -0.6, max: 0.6, force: 0.08 }, f)], dernier.cote, libre(plan, 'j') + '-');
    for (const l of plan.liens.slice(avant)) l.auto = 1;
  };
  A.changerPatte = (plan, idHanche, matiere) => {
    const m = A.PATTES[matiere], o = ML.objets[m.objet], bloc = sous(plan, idHanche); let i = 0;
    for (const p of plan.pieces) if (bloc.has(p.id) && p.role === 'patte') { Object.assign(p, { objet: m.objet, h: R3(m.h * (1 - i++ * 0.08)), prof: m.prof || o.prof, matiere: o.matiere }); delete p.plein; }
  };

  A.miroir = (plan, id) => {
    let racineBloc = patteLa(par(plan, id)) ? hanche(plan, id) : id;
    const ar = P.arbre(plan), p0 = par(plan, racineBloc), lp = ar.parent[racineBloc] && plan.liens.find((l) => l.id === ar.parent[racineBloc].lien);
    const bloc = lp ? sous(plan, racineBloc) : new Set([racineBloc]);
    const pere = lp ? par(plan, ar.parent[racineBloc].parent) : null;
    const ancre = lp ? lp.x : p0.x, cx = pere ? pere.x : p0.x + p0.l * 0.45;
    const reflet = lp ? Math.abs(ancre - cx) > 0.9 : true;               // presque au milieu : une jumelle décalée plutôt qu'un reflet
    const dx = reflet ? 0 : ancre <= cx ? 1.9 : -1.9;
    const X = (x) => (reflet ? 2 * cx - x : x + dx);
    const noms = {}; let neuf = null;
    const pieces = plan.pieces.filter((p) => bloc.has(p.id));
    if (plan.pieces.length + pieces.length > A.LIMITE) return null;
    for (const p of pieces) {
      const q = ML.copie(p); q.id = libre(plan, patteLa(p) ? 'j' : 'o') + (patteLa(p) ? '-1' : ''); noms[p.id] = q.id; if (p.id === racineBloc) neuf = q.id;
      delete q.principal;
      if (reflet) {
        if (p.role === 'patte') { q.x = 2 * cx - p.x; q.a = R3(PI - (p.a || 0)); }
        else if (p.role === 'pied') { const l = plan.liens.find((z) => z.b === p.id); q.x = 2 * cx - (l ? l.x : p.x) + (p.x - (l ? l.x : p.x)); }
        else { q.x = 2 * cx - p.x; q.a = -(p.a || 0); if (p.forme) q.forme = p.forme.map(([x, y]) => [-x, y]).reverse(); else q.miroir = !p.miroir; }
      } else q.x = p.x + dx;
      if (patteLa(p)) q.cote = p.cote ? -p.cote : 1;
      plan.pieces.push(q);
    }
    for (const l of plan.liens.slice()) {
      if (!bloc.has(l.b)) continue;
      const a = noms[l.a] || l.a;
      if (!noms[l.a] && l.b !== racineBloc) continue;
      const k = Object.assign(ML.copie(l), { id: 'l-' + noms[l.b], a, b: noms[l.b], x: R3(X(l.x)) });
      if (reflet && par(plan, l.b).role !== 'pied') { k.min = -l.max; k.max = -l.min; }
      plan.liens.push(k);
    }
    for (const y of plan.yeux.slice()) if (noms[y.piece] && plan.yeux.length < 8) plan.yeux.push(Object.assign({}, y, { piece: noms[y.piece], x: reflet && !patteLa(par(plan, y.piece)) ? -y.x : y.x }));
    if (!lp) { A.attacher(plan, neuf); }
    return neuf;
  };

  A.retirer = (plan, id) => {
    const ar = P.arbre(plan), ens = ar.racine === id ? new Set([id]) : sous(plan, id);
    plan.pieces = plan.pieces.filter((p) => !ens.has(p.id)); plan.liens = plan.liens.filter((l) => !ens.has(l.a) && !ens.has(l.b)); plan.yeux = plan.yeux.filter((y) => !ens.has(y.piece));
    if (!plan.pieces.some((p) => p.role === 'corps') && plan.pieces.length) P.racine(plan).role = 'corps';
    A.recoudre(plan);
  };
  // plus rien ne doit rester seul sur la table
  A.recoudre = (plan) => {
    for (let k = 0; k < plan.pieces.length; k++) {
      const vus = new Set(), groupes = [];
      for (const p of plan.pieces) if (!vus.has(p.id)) { const g2 = groupeDe(plan, p.id); g2.forEach((i) => vus.add(i)); groupes.push(g2); }
      const poids = (g2) => [...g2].reduce((t, i) => t + P.masse(par(plan, i)).kg * (par(plan, i).role === 'corps' ? 1000 : 1), 0);
      const tenus = groupes.filter((g2) => !plan.pieces.some((p) => g2.has(p.id) && p.seul)).sort((a, b) => poids(b) - poids(a));
      if (tenus.length < 2) break;
      const ens = tenus[1], autres = plan.pieces.filter((p) => tenus[0].has(p.id));
      // on raccroche le groupe détaché par sa pièce la plus lourde
      const tete = plan.pieces.filter((p) => ens.has(p.id)).sort((a, b) => P.masse(b).kg - P.masse(a).kg)[0];
      enraciner(plan, tete.id);
      let choix = null, m = 1e9;
      for (const p of plan.pieces) if (ens.has(p.id)) for (const q of autres) { const r = rencontre(q, p); if (r.d < m) { m = r.d; choix = { q, p, r }; } }
      if (!choix) break;
      const { q, p, r } = choix;
      // le groupe pend désormais par la pièce qui touche
      enraciner(plan, p.id);
      if (r.d > 0) glisser2(plan, ens, r.ax - r.bx, r.ay - r.by);
      plan.liens.push({ id: libre(plan, 'r') + '-l', a: q.id, b: p.id, x: R3(r.d > 0 ? r.ax : r.x), y: R3(r.d > 0 ? r.ay : r.y), type: 'muscle', min: -0.9, max: 0.9, force: 0.05, auto: 1 });
    }
  };
  const glisser2 = (plan, ens, dx, dy) => { for (const p of plan.pieces) if (ens.has(p.id)) { p.x += dx; p.y += dy; } for (const l of plan.liens) if (ens.has(l.a) && ens.has(l.b)) { l.x += dx; l.y += dy; } };

  // tourner (rot) et grandir (k) une pièce autour de son attache ; ce qui y tient suit
  A.transformer = (plan, id, k, rot) => {
    const p = par(plan, id), ar = P.arbre(plan), lp = ar.parent[id] && plan.liens.find((l) => l.id === ar.parent[id].lien), bloc = sous(plan, id);
    const patte = patteLa(p), grand = Math.max(p.l, p.h);
    k = borne(k, Math.min(1, 0.9 / Math.max(0.3, patte ? p.l : grand)), Math.max(1, 14 / grand));
    const kx = k, ky = patte ? Math.sqrt(k) : k;
    const attache = lp ? P.local(p, lp.x, lp.y) : null;
    const enfants = plan.liens.filter((l) => l.a === id && bloc.has(l.b) && ar.parent[l.b] && ar.parent[l.b].lien === l.id).map((l) => ({ l, loc: P.local(p, l.x, l.y), ens: sous(plan, l.b), avant: [l.x, l.y] }));
    const cx = p.x, cy = p.y, c = Math.cos(rot), s = Math.sin(rot);
    const tourner = (o) => { const u = o.x - cx, v = o.y - cy; o.x = cx + c * u - s * v; o.y = cy + s * u + c * v; };
    for (const q of plan.pieces) if (bloc.has(q.id)) { tourner(q); q.a = R3((q.a || 0) + rot); }
    for (const l of plan.liens) if (bloc.has(l.a) && bloc.has(l.b)) tourner(l);
    p.l = R3(p.l * kx); p.h = R3(p.h * ky); if (!patte) p.prof = R3(borne(p.prof * k, 0.3, 9));
    if (p.forme) p.forme = p.forme.map(([x, y]) => [R3(x * kx), R3(y * ky)]);
    for (const e of enfants) { const [X, Y] = P.monde(p, e.loc[0] * kx, e.loc[1] * ky); glisser(plan, e.ens, X - e.l.x, Y - e.l.y); }
    for (const y of plan.yeux) if (y.piece === id) { y.x = R3(y.x * kx); y.y = R3(y.y * ky); }
    if (attache) { const [X, Y] = P.monde(p, attache[0] * kx, attache[1] * ky), dx = lp.x - X, dy = lp.y - Y; const gx = lp.x, gy = lp.y; glisser(plan, bloc, dx, dy); lp.x = gx; lp.y = gy; }
  };

  // coller un œil au point (X, Y) du plan sur la pièce `id`
  A.oeil = (plan, id, X, Y, r) => {
    const p = par(plan, id), c = P.contour(p); let [x, y] = P.local(p, X, Y);
    if (!dedans(c, x, y)) { const [, a, b] = proche(c, x, y); x = a * 0.94; y = b * 0.94; }
    // deux autocollants ne se montent pas dessus : le nouveau se pousse un peu
    for (let k = 0; k < 4; k++) for (const o of plan.yeux) if (o.piece === id) { const d = Math.hypot(x - o.x, y - o.y), m = (r + o.r) * 0.96; if (d < m) { const u = d > 0.05 ? (x - o.x) / d : 1, v = d > 0.05 ? (y - o.y) / d : 0; x = o.x + u * m; y = o.y + v * m; } }
    plan.yeux.push({ piece: id, x: R3(x), y: R3(y), r, cote: 1 });
  };
  // là où l'on collerait un œil sans viser
  A.placeOeil = (plan, r) => {
    const c = P.racine(plan); if (!c) return null;
    const n = plan.yeux.filter((y) => y.piece === c.id).length, bo = P.boite({ pieces: [c] }), w = bo.x1 - bo.x0, h = bo.y1 - bo.y0;
    return { piece: c.id, X: c.x + w * 0.14 + (n % 3) * r * 1.75 - (n > 2 ? r : 0), Y: c.y + h * 0.16 - Math.floor(n / 3) * r * 1.8 - (n % 2) * 0.12 };
  };

  // deux pièces voisines de profil mais non reliées passent chacune sur son côté : sinon elles se repoussent d'un bond
  A.desemmeler = (plan) => {
    for (const p of plan.pieces) if (!patteLa(p)) p.cote = 0;
    const lies = new Set(); for (const l of plan.liens) { lies.add(l.a + '|' + l.b); lies.add(l.b + '|' + l.a); }
    const touche = (p, q) => !lies.has(p.id + '|' + q.id) && rencontre(p, q).d === 0;
    const faits = [];
    for (const p of plan.pieces) {
      const libreDe = (c) => !faits.some((q) => (q.cote || 0) === c && touche(p, q));
      if (!libreDe(p.cote || 0)) { const c = [1, -1, 0].find(libreDe); if (c != null) p.cote = c; }
      faits.push(p);
    }
  };
  // des muscles à la mesure du poids
  A.doser = (plan) => {
    if (!plan.pieces.length) return;
    const M = plan.pieces.reduce((s, p) => s + P.masse(p).kg, 0), ar = P.arbre(plan);
    const prof = (id) => { let n = 0; while (ar.parent[id] && n < 30) { id = ar.parent[id].parent; n++; } return n; };
    // sans aucune patte, les jointures entre objets sont tout ce qu'elle a : grandes et fortes, pour rouler ou ramper
    const sansPatte = !plan.pieces.some((p) => p.role === 'patte');
    for (const l of plan.liens) {
      const p = par(plan, l.b); if (!p || !l.auto) continue;
      const entreObjets = !patteLa(p);
      if (l.mode === 'raide' || l.mode === 'libre') { l.force = Math.round(borne(M * 2, 0.012, 60) * 1000) / 1000; continue; }
      if (entreObjets && l.coulisse == null) { const t = sansPatte ? 2.4 : 0.9; l.min = -t; l.max = t; }
      const d = prof(p.id), k = l.type === 'ressort' ? 1.4 : !entreObjets ? [1.9, 1.65, 1.35, 1.1][Math.min(3, Math.max(0, d - 1))] : sansPatte ? 6 : 2;
      l.force = Math.round(borne(M * k, 0.012, 60) * 1000) / 1000;
    }
  };
  A.nommer = (plan) => {
    const c = P.racine(plan); if (!c) return 'Sans nom';
    const n = c.forme ? 'la petite forme' : ML.objets[c.objet] ? ML.objets[c.objet].nom : 'la trouvaille';
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  // le plan tel qu'on le confie au monde : posé sur la table, centré, dosé
  // filet de sécurité : un arbre, ni plus ni moins (pas d'articulation en boucle, rien qui flotte)
  A.sain = (plan) => {
    const chef = {}; for (const p of plan.pieces) chef[p.id] = p.id;
    const de = (k) => { while (chef[k] !== k) k = chef[k]; return k; };
    plan.liens = plan.liens.filter((l) => { if (chef[l.a] == null || chef[l.b] == null) return false; const a = de(l.a), b = de(l.b); if (a === b) return false; chef[a] = b; return true; });
    if (plan.pieces.length && plan.liens.length < plan.pieces.length - 1) A.recoudre(plan);
  };
  A.finir = (plan) => {
    if (!plan.pieces.length) return plan;
    A.sain(plan);
    A.desemmeler(plan); A.doser(plan);
    if (String(plan.id).startsWith('a-')) { plan.rampe = !plan.pieces.some((p) => p.role === 'patte'); plan.nom = A.nommer(plan); }
    return plan;
  };
  A.asseoir = (plan) => {
    if (!plan.pieces.length) return [0, 0];
    const b = P.boite(plan), dx = -(b.x0 + b.x1) / 2, dy = -b.y0;
    for (const p of plan.pieces) { p.x = R3(p.x + dx); p.y = R3(p.y + dy); }
    for (const l of plan.liens) { l.x = R3(l.x + dx); l.y = R3(l.y + dy); }
    return [dx, dy];
  };
  // une seule remarque à la fois, en mots simples
  A.remarque = (plan) => {
    if (!plan.pieces.length) return null;
    const muscles = plan.liens.filter((l) => l.type === 'muscle').length;
    const s = P.verifier(plan).soucis;
    const grave = s.find((q) => q.grave); if (grave) return grave;
    if (!muscles) return { id: 'seule', texte: 'D’un seul morceau, elle ne peut que rester là. Tire-lui une patte, ou appuie un autre objet contre elle.', reparer: null };
    for (const id of ['nombreuse', 'lourde', 'nerveuse']) { const q = s.find((z) => z.id === id); if (q) return q; }
    const autre = s.find((q) => q.id !== 'sans-yeux' && q.id !== 'sans-muscle'); if (autre) return autre;
    return plan.yeux.length ? null : s.find((q) => q.id === 'sans-yeux') || null;
  };

  // un trait quelconque → un contour simple (remplir, épaissir un peu, suivre le bord)
  A.forme = (pts) => {
    if (pts.length < 3) return null;
    let long = 0; for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (long < 2.5) return null;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const k = Math.min(1, 12 / Math.max(x1 - x0, y1 - y0, 0.1)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ep = 0.8;
    const res = 0.08, W = Math.ceil(((x1 - x0) * k + 2) / res), H = Math.ceil(((y1 - y0) * k + 2) / res);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
    const X = (u) => ((u - cx) * k) / res + W / 2, Y = (v) => H / 2 - ((v - cy) * k) / res;
    x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = ep / res; x.lineJoin = x.lineCap = 'round';
    x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(X(u), Y(v)) : x.moveTo(X(u), Y(v)))); x.fill(); x.stroke();
    const d = x.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    // la plus grande tache
    const vu = new Int32Array(W * H); let best = 0, taille = 0, depart = -1, num = 0;
    for (let i = 0; i < W * H; i++) if (m[i] && !vu[i]) { num++; let n = 0; const pile = [i]; vu[i] = num; while (pile.length) { const q = pile.pop(); n++; for (const v of [q - 1, q + 1, q - W, q + W]) if (v >= 0 && v < W * H && m[v] && !vu[v]) { vu[v] = num; pile.push(v); } } if (n > taille) { taille = n; best = num; depart = i; } }
    if (depart < 0) return null;
    const dd = (i, j) => i >= 0 && j >= 0 && i < W && j < H && vu[j * W + i] === best;
    const V = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    let i = depart % W, j = (depart / W) | 0, dir = 6; const i0 = i, j0 = j, bord = [];
    for (let n = 0; n < 12000; n++) {
      bord.push([i, j]); let f = false;
      for (let q = 0; q < 8; q++) { const t = (dir + 6 + q) % 8, a = i + V[t][0], b = j + V[t][1]; if (dd(a, b)) { i = a; j = b; dir = t; f = true; break; } }
      if (!f || (i === i0 && j === j0)) break;
    }
    // on lisse puis on simplifie (Ramer, Douglas, Peucker)
    const lis = bord.map((_, n) => { let a = 0, b = 0; for (let q = -3; q <= 3; q++) { const z = bord[(n + q + bord.length) % bord.length]; a += z[0]; b += z[1]; } return [a / 7, b / 7]; });
    const rdp = (l, e) => { if (l.length < 3) return l; const [ax, ay] = l[0], [bx, by] = l[l.length - 1], n = Math.hypot(bx - ax, by - ay) || 1; let m2 = 0, q = 0; for (let t = 1; t < l.length - 1; t++) { const z = Math.abs((bx - ax) * (l[t][1] - ay) - (by - ay) * (l[t][0] - ax)) / n; if (z > m2) { m2 = z; q = t; } } return m2 > e ? rdp(l.slice(0, q + 1), e).slice(0, -1).concat(rdp(l.slice(q), e)) : [l[0], l[l.length - 1]]; };
    let loin = 0, far = 0; lis.forEach((p, n) => { const z = Math.hypot(p[0] - lis[0][0], p[1] - lis[0][1]); if (z > far) { far = z; loin = n; } });
    let e = 1.6, s = null;
    do { s = rdp(lis.slice(0, loin + 1), e).slice(0, -1).concat(rdp(lis.slice(loin).concat([lis[0]]), e).slice(0, -1)); e *= 1.25; } while (s.length > 34 && e < 40);
    if (s.length < 3) return null;
    let poly = s.map(([a, b]) => [cx + (a + 0.5 - W / 2) * res, cy - (b + 0.5 - H / 2) * res]);
    let aire = 0, gx = 0, gy = 0; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const z = poly[b][0] * poly[a][1] - poly[a][0] * poly[b][1]; aire += z; gx += (poly[b][0] + poly[a][0]) * z; gy += (poly[b][1] + poly[a][1]) * z; }
    if (Math.abs(aire) < 1) return null;
    gx /= 3 * aire; gy /= 3 * aire; if (aire < 0) poly.reverse();
    const forme = poly.map(([a, b]) => [R3(a - gx), R3(b - gy)]);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [a, b] of forme) { u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b); }
    return { x: gx, y: gy, forme, l: R3(u1 - u0), h: R3(v1 - v0) };
  };
  A.dessin = (plan, f) => {
    const id = libre(plan, 'o');
    plan.pieces.push({ id, objet: 'feutrine', role: 'corps', x: R3(f.x), y: R3(f.y), a: 0, l: f.l, h: f.h, prof: R3(borne(Math.min(f.l, f.h) * 0.62, 1.2, 3.4)), forme: f.forme, matiere: 'feutre', cote: 0 });
    return id;
  };

  /* ═════════════════════ 2. la vue ═════════════════════ */
  const FAMILLES = [
    ['Trouvailles', ['theiere', 'galet', 'chaussette', 'accordeon', 'galet-ocre', 'grelot', 'cle']],
    ['Maison', ['tasse', 'reveil', 'cuillere', 'brosse', 'eponge', 'poire', 'sardines', 'pot', 'bouchon', 'pince', 'tire-bouchon']],
    ['Jouets', ['canard', 'toupie', 'voiture', 'poupee', 'cavalier', 'de-jeu', 'domino', 'harmonica', 'boule', 'buste', 'perle']],
    ['Couture', ['bobine', 'champignon', 'ciseaux', 'pelote', 'pompon', 'pelote-epingles', 'noeud-pap', 'gant', 'moufle', 'talon', 'de-a-coudre', 'bouton']],
    ['Bureau', ['livre', 'lunettes', 'boussole', 'cadenas', 'tube', 'pinceau']],
    ['Nature', ['patate', 'coquillage', 'pomme-de-pin', 'noix', 'escargot', 'gland']],
  ];
  // ceux dont le volume 3D n'est pas simplement la photo : on les montre tels qu'ils seront sur la table
  const FABRIQUES = ['chaussette', 'noix', 'accordeon', 'boule', 'buste', 'perle', 'talon'];
  const PHOTO = { 'de-a-coudre': 'de' };
  const urlImage = (nom) => (ML.images && ML.images[nom]) || (ML.dossierImages || 'images/') + 'ml-' + nom + '.webp';
  const ICONE = {
    ressort: '<path d="M14 3c8 2 8 5 0 6s-8 4 0 5 8 4 0 5 -6 3 0 5" fill="none" stroke="#e8e2da" stroke-width="2.2" stroke-linecap="round"/>',
    fil: '<path d="M11 3C21 9 6 17 17 25" fill="none" stroke="#c4584a" stroke-width="3.4" stroke-linecap="round"/>',
    feutre: '<path d="M11 6L17 22" stroke="#d99a2b" stroke-width="9" stroke-linecap="round"/><path d="M11 7L17 21" stroke="#fdf0d0" stroke-width="1.2" stroke-dasharray="2.5 2.5"/>',
    allumette: '<path d="M10 24L17 6" stroke="#e8c58c" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="17.6" cy="5" rx="3.2" ry="4" fill="#b23522" transform="rotate(22 17.6 5)"/>',
    bois: '<path d="M10 7L14 13M14.5 15L18 22" stroke="#d9a46a" stroke-width="6.5" stroke-linecap="round"/>',
    gomme: '<rect x="4" y="11" width="20" height="9" rx="3" fill="#e99aa0"/>',
    bouton: '<ellipse cx="14" cy="15" rx="11" ry="6" fill="#efe9dc"/><circle cx="11" cy="14" r="1.3" fill="#6a5846"/><circle cx="17" cy="14" r="1.3" fill="#6a5846"/>',
    chausson: '<path d="M5 20c0-6 3-11 8-11 3 0 3 5 8 6s4 5 1 5z" fill="#7d8f4a"/>',
    de: '<path d="M6 23L9 9c1-4 9-4 10 0l3 14z" fill="#c9c6bd"/><path d="M9 13h10M8.5 17h11" stroke="#7c786f" stroke-dasharray="1.5 2"/>',
    bouchon: '<rect x="5" y="9" width="18" height="12" rx="3" fill="#c89a5c"/><path d="M9 12h2M16 17h2M13 14h1" stroke="#8a6436" stroke-width="1.6"/>',
    perle: '<circle cx="14" cy="15" r="8" fill="#a8603a"/><circle cx="11" cy="12" r="2.4" fill="#f3c9a0"/>',
    rien: '<path d="M14 5v14" stroke="#e8c58c" stroke-width="3" stroke-linecap="round"/><path d="M8 24h12" stroke="#c9a06a" stroke-width="1.6" stroke-dasharray="2 2"/>',
  };
  const svg = (s, t) => '<svg viewBox="0 0 28 28" width="' + (t || 28) + '" height="' + (t || 28) + '" aria-hidden="true">' + s + '</svg>';

  ML.vues = ML.vues || {};
  ML.vues.atelier = {
    id: 'atelier', nom: 'L’atelier',
    creer(ctx) {
      const S = ctx.scene, T = S.THREE, hote = ctx.hote, son = ctx.son, mem = ctx.memoire || { creatures: [], sauver() {} }, reg = ctx.reglages || {};
      const toile = () => S.rendu.domElement;
      if (!document.querySelector('link[href$="ml-atelier.css"], style[data-ml-atelier]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = 'ml-atelier.css'; document.head.append(l); }

      let plan = A.neuf(), histoire = [], mode = 'etabli', choisi = null, fig = null, suivante = null, figPlan = null;
      let matPatte = 'ressort', pied = 'gomme', geste = null, aRefaire = false, dernierRefait = 0, temps = 0, la = false;
      const doigts = new Map(), glisse = { x: 0, y: 0 }, ronds = [];
      let monde = null, acteur = null, reste = 0, graineChute = 1, avantTombe = false, avantMoment = '', suiviX = 0;
      const dits = {};

      /* ——— le décor de la vue ——— */
      const calque = el('canvas', 'ml-at-calque'), crayon = el('div', 'ml-at-crayon'), tiroir = el('div', 'ml-at-tiroir'), note = el('div', 'ml-at-note'), lacher = el('button', 'ml-at-annule', 'Laisser le crayon');
      const noteTexte = el('span'), noteBouton = el('button', '', 'Arranger'); noteBouton.type = 'button'; note.append(noteTexte, noteBouton); note.hidden = true;
      crayon.hidden = true; lacher.type = 'button'; crayon.append(lacher);
      hote.append(calque, crayon, tiroir, note);
      const c2 = calque.getContext('2d');
      if (ML.images && ML.images['mat-noyer']) tiroir.style.setProperty('--ml-bois', 'url(' + ML.images['mat-noyer'] + ')'); else tiroir.style.setProperty('--ml-bois', 'url(images/ml-mat-noyer.webp)');

      // les yeux autocollants, sur leur carton : de vraies petites pastilles qui roulent
      const carton = el('div', 'ml-at-yeux'), planche = [];
      A.YEUX.forEach((r, i) => {
        const b = el('button', 'ml-at-oeil'); b.type = 'button'; b.setAttribute('aria-label', ['Un petit œil', 'Un œil', 'Un grand œil'][i]); b.dataset.oeil = i;
        const c = el('canvas'); const t = [38, 48, 58][i]; c.width = c.height = t * 2; c.style.width = c.style.height = t + 'px'; b.append(c); carton.append(b);
        planche.push({ c, x: c.getContext('2d'), pa: ML.yeux.pastille({ r: 1, rp: 0.56, graine: 11 + i * 7, gravite: 40 }), t: i * 1.3, sx: 0, ancien: null });
        tenir(b, { tap: () => oeilTout(i), sortir: (e) => oeilNeuf(e, i), tous: true });
      });
      const pattes = el('div', 'ml-at-pattes'), puces = {};
      const puce = (ligne, id, nom, faire) => { const b = el('button', 'ml-at-puce'); b.type = 'button'; b.innerHTML = svg(ICONE[id]) + '<span>' + nom + '</span>'; b.dataset.puce = id; b.onclick = () => { son.ui(); faire(); }; ligne.append(b); puces[id] = b; };
      const l1 = el('div', 'ml-at-ligne'), l2 = el('div', 'ml-at-ligne'); l1.append(el('em', '', 'Pattes')); l2.append(el('em', '', 'Pieds'));
      for (const id in A.PATTES) puce(l1, id, A.PATTES[id].nom, () => choisirPatte(id));
      for (const id in A.PIEDS) puce(l2, id, A.PIEDS[id].nom, () => choisirPied(id));
      pattes.append(l1, l2);
      for (const li of [l1, l2]) { // les rangées de pattes et de pieds se font glisser
        let x0 = null, s0 = 0, glisse2 = false;
        li.addEventListener('pointerdown', (e) => { x0 = e.clientX; s0 = li.scrollLeft; glisse2 = false; });
        li.addEventListener('pointermove', (e) => { if (x0 == null || !e.buttons) return; if (Math.abs(e.clientX - x0) > 8) { glisse2 = true; li.scrollLeft = s0 - (e.clientX - x0); } });
        li.addEventListener('click', (e) => { if (glisse2) { e.stopPropagation(); e.preventDefault(); glisse2 = false; } }, true);
      }
      const bande = el('div', 'ml-at-bande');
      const bDessin = el('button', 'ml-at-objet ml-at-dessin'); bDessin.type = 'button'; bDessin.dataset.objet = 'dessin';
      bDessin.innerHTML = '<svg viewBox="0 0 56 44" width="56" height="44" aria-hidden="true"><path d="M8 30C4 16 20 6 28 14s24-6 22 12-18 14-28 10S10 38 8 30z" fill="#8a9a52" stroke="#f3e2b8" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M38 4l9 7-14 17-10 4 2-11z" fill="#e9b14a"/><path d="M23 32l2-11 8 7z" fill="#f4e3c0"/></svg><span>dessiner</span>';
      bDessin.onclick = () => { son.ui(); modeCrayon(!crayonOuvert()); };
      bande.append(bDessin);
      const vignettes = [];
      for (const [famille, ids] of FAMILLES) { bande.append(el('b', 'ml-at-famille', famille)); for (const id of ids) {
        if (!ML.objets[id]) continue;
        const b = el('button', 'ml-at-objet'); b.type = 'button'; b.dataset.objet = id; b.setAttribute('aria-label', ML.objets[id].nom);
        const im = el('img'); im.alt = ''; im.draggable = false;
        if (FABRIQUES.includes(id)) vignettes.push({ id, b }); else im.src = urlImage('obj-' + (PHOTO[id] || id));
        b.append(im); bande.append(b);
        tenir(b, { tap: () => objetTout(id), sortir: (e) => objetNeuf(e, id), tous: false });
      } }
      tiroir.append(carton, pattes, bande);
      async function faireVignettes() {
        while (vignettes.length && ML.vignette) {
          const v = vignettes.shift(), o = ML.objets[v.id];
          try {
            const c = ML.vignette({ v: 1, id: 'v-' + v.id, nom: v.id, graine: 3, liens: [], yeux: [], pieces: [{ id: 'c', objet: v.id, role: 'corps', x: 0, y: 0, a: 0, l: o.l, h: o.h, prof: o.prof, forme: null, matiere: o.matiere, cote: 0 }] }, 64, { large: 76 });
            await c.pret; const im = v.b.querySelector('img'); if (im) c.toBlob((z) => { if (z) im.src = URL.createObjectURL(z); });
          } catch (e) { const im = v.b.querySelector('img'); if (im) im.src = urlImage('obj-' + (PHOTO[v.id] || v.id)); }
          await new Promise((r) => setTimeout(r, 120));
        }
      }

      // un doigt posé sur le tiroir : un toucher, une rangée qu'on fait glisser, ou quelque chose qu'on en sort
      let elan = 0;
      function tenir(b, q) {
        b.addEventListener('pointerdown', (e) => {
          if (mode !== 'etabli' || geste) return;
          const x0 = e.clientX, y0 = e.clientY, t0 = e.timeStamp; let sorti = false, loin = false, defile = false, xa = x0, ta = t0;
          elan = 0;
          try { b.setPointerCapture(e.pointerId); } catch (x) { /* pointeur synthétique */ }
          const bouge = (f) => {
            if (f.pointerId !== e.pointerId) return;
            const dx = f.clientX - x0, dy = f.clientY - y0, d = Math.hypot(dx, dy); if (d > 10) loin = true;
            // on sort l'objet en le tirant vers le haut, ou dès que le doigt quitte la rangée
            if (!sorti && d > 14 && (q.tous || (!defile && -dy > Math.abs(dx) * 0.6) || f.clientY < bande.getBoundingClientRect().top - 6)) { sorti = true; q.sortir(f); }
            if (sorti) suivreNouveau(f);
            else if (!q.tous && loin) { if (!defile) { defile = Math.abs(dx) > Math.abs(dy) * 1.6; } bande.scrollLeft -= f.clientX - xa; const dt = Math.max(8, f.timeStamp - ta); elan = borne((xa - f.clientX) / dt, -2.5, 2.5); }
            xa = f.clientX; ta = f.timeStamp;
          };
          const fin = (f) => {
            if (f.pointerId !== e.pointerId) return;
            b.removeEventListener('pointermove', bouge); b.removeEventListener('pointerup', fin); b.removeEventListener('pointercancel', fin);
            if (sorti) { elan = 0; lacherNouveau(f, f.type === 'pointercancel'); } else if (f.type === 'pointerup' && !loin && f.timeStamp - t0 < 900) q.tap();
            if (f.timeStamp - ta > 90) elan = 0;
          };
          b.addEventListener('pointermove', bouge); b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin);
          e.preventDefault();
        });
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      /* ——— l'écran et le plan ——— */
      const V = new T.Vector3();
      const dim = () => ctx.taille();
      const ecran = (X, Y, Z) => { const [L, H] = dim(); V.set(X, Y, Z || 0).project(S.cam); return [(V.x + 1) / 2 * L, (1 - V.y) / 2 * H]; };
      const table = (px, py, Z) => { const [L, H] = dim(); Z = Z || 0; V.set(px / L * 2 - 1, 1 - py / H * 2, 0.5).unproject(S.cam).sub(S.cam.position).normalize(); const k = (Z - S.cam.position.z) / V.z; return [S.cam.position.x + V.x * k, S.cam.position.y + V.y * k]; };
      const pxcm = () => { const a = ecran(0, 2, 0), b = ecran(1, 2, 0); return Math.hypot(b[0] - a[0], b[1] - a[1]) || 40; };
      const surCanevas = (e) => { const r = toile().getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const profondeur = (p) => { const c = plan.pieces.length ? P.racine(plan) : p; return (p.cote || 0) * Math.min(1.5, c.prof * 0.27); };
      const devant = (p) => profondeur(p) + p.prof * 0.36;
      const hautTiroir = () => { if (tiroir.classList.contains('parti')) return dim()[1]; const r = tiroir.getBoundingClientRect(); return r.top - toile().getBoundingClientRect().top; };
      const surTiroir = (py) => mode === 'etabli' && py > hautTiroir() - 4;
      let hauteurBarre = 0, hautBarreY = 0;
      function mesurer() {
        /* la place que prend la rangée du bas du menu commun */
        const h = Math.max(8, parseFloat(document.documentElement.style.getPropertyValue('--mn-bas')) || 0);
        if (h && h !== hauteurBarre) { hauteurBarre = h; hote.style.setProperty('--ml-barre', h + 'px'); cadrer(); }
        hautBarreY = dim()[1] - (hauteurBarre || 8);
      }
      function cadrer(coupe) {
        const [L, H] = dim(); if (L < 2) return;
        const etabli = mode === 'etabli', bas = (etabli ? (tiroir.offsetHeight ? H - (hauteurBarre || 8) - tiroir.offsetHeight : H * 0.62) : H - (hauteurBarre || 8) - 24) - (etabli ? (H < 560 ? 34 : 56) : 30);
        const b = plan.pieces.length ? P.boite(plan) : { x0: -4, x1: 4, y0: 0, y1: 6 };
        const Hf = Math.max(160, bas - (H < 560 ? 40 : 70)), portrait = L / H < 0.9;
        const k = Math.min(Hf / Math.max(b.y1 + 2, etabli ? 9.5 : 11), L / Math.max(b.x1 - b.x0 + (portrait ? 3.5 : 4.5), portrait ? 11 : etabli ? 23 : 18));
        S.camera({ mode: 'libre', x: etabli ? 0 : suiviX, y: (bas - H / 2) / k, z: 0, large: L / k, haut: 9, cote: -5, vite: 3, coupe: coupe ? 1 : 0 });
      }

      /* ——— la figurine : refaite quand l'anatomie change, déplacée quand elle bouge ——— */
      const index = () => (plan.graine || 0) % 8;
      function refaire() {
        aRefaire = false; dernierRefait = temps;
        if (suivante) { S.retirer(suivante.f); suivante = null; }
        if (!plan.pieces.length) { if (fig) { S.retirer(fig.f); fig = null; } return; }
        const copie = ML.copie(plan), f = S.ajouter(copie, { rang: 0, vedette: true, index: index(), graine: plan.graine });
        suivante = { f, ids: copie.pieces.map((p) => p.id), etat: new Float32Array(copie.pieces.length * 3), poussee: ronds.poussee };
        ronds.poussee = null;
        poser(suivante);
      }
      function poser(z) {
        if (!z) return;
        const m = new Map(plan.pieces.map((p) => [p.id, p]));
        z.ids.forEach((id, i) => { const p = m.get(id); if (!p) return; z.etat[i * 3] = p.x + glisse.x; z.etat[i * 3 + 1] = p.y + glisse.y; z.etat[i * 3 + 2] = p.a || 0; });
        z.f.poses(z.etat, z.etat, 1);
      }
      function echanger() {
        if (!suivante || !suivante.f.pret) return;
        if (fig) S.retirer(fig.f);
        fig = suivante; suivante = null;
        if (fig.poussee != null) { const y = fig.f.yeux.find((o) => o.y === fig.f.plan.yeux[fig.poussee]); if (y) { y.pa.pousse(14 + Math.random() * 10, 22); fig.f.regard.cligne(); } }
      }

      /* ——— l'histoire, et ce qui suit chaque changement ——— */
      const garder = () => { histoire.push(JSON.stringify(plan)); if (histoire.length > 60) histoire.shift(); };
      function annuler() {
        if (!histoire.length) return;
        plan = JSON.parse(histoire.pop()); choisi = null; finir(false); ctx.message('');
      }
      function finir(asseoir) {
        A.finir(plan);
        if (asseoir !== false) { const [dx, dy] = A.asseoir(plan); glisse.x -= dx; glisse.y -= dy; if (plan.pieces.length === 0) glisse.x = glisse.y = 0; }
        if (choisi && choisi.piece && !par(plan, choisi.piece)) choisi = null;
        if (choisi && choisi.oeil != null && !plan.yeux[choisi.oeil]) choisi = null;
        refaire(); cadrer(); remarquer(); marquerPuces();
        reg.atelierBrouillon = ML.copie(plan); mem.sauver();
        ctx.actualiser();
      }
      function remarquer() {
        const r = mode === 'etabli' ? A.remarque(plan) : null;
        // les yeux ne sont réclamés qu'une fois la bête un peu faite
        if (!r || (r.id === 'sans-yeux' && plan.pieces.length < 2) || (r.id === 'seule' && !plan.yeux.length)) { note.hidden = true; return; }
        note.hidden = false; noteTexte.textContent = r.texte.replace('Elle ne pourra que pendouiller', 'elle ne pourra que pendouiller'); noteBouton.hidden = !r.reparer;
        noteBouton.onclick = () => { son.ui(); garder(); if (r.reparer && r.reparer.f === 'yeux') { for (const t of [1, 0]) { const q = A.placeOeil(plan, A.YEUX[t]); A.oeil(plan, q.piece, q.X, q.Y, A.YEUX[t]); } finir(); } else { const q = P.reparer(plan, [r.id]); plan.pieces = q.pieces; plan.liens = q.liens; plan.yeux = q.yeux; finir(); } };
      }
      const dire = (cle, texte, s) => { if (dits[cle]) return; dits[cle] = 1; ctx.message(texte, s || 4); };

      /* ——— choisir une patte, un pied ——— */
      const patteChoisie = () => { if (!choisi || !choisi.piece) return null; const p = par(plan, choisi.piece); return p && (p.role === 'patte' || p.role === 'pied') ? A.hanche(plan, choisi.piece) : null; };
      function marquerPuces() {
        const h = patteChoisie(); let m = matPatte, f = pied;
        if (h) { const bloc = A.sous(plan, h), seg = plan.pieces.find((p) => bloc.has(p.id) && p.role === 'patte'), pi = plan.pieces.find((p) => bloc.has(p.id) && p.role === 'pied');
          if (seg) m = Object.keys(A.PATTES).find((k) => A.PATTES[k].objet === seg.objet) || m; f = pi ? Object.keys(A.PIEDS).find((k) => A.PIEDS[k].s && A.PIEDS[k].s.objet === pi.objet) || f : 'rien'; }
        for (const k in puces) { const on = k === m || k === f; puces[k].classList.toggle('ici', on); puces[k].setAttribute('aria-pressed', on ? 'true' : 'false'); }
      }
      function choisirPatte(id) { matPatte = id; const h = patteChoisie(); if (h) { garder(); A.changerPatte(plan, h, id); choisi = { piece: h }; finir(); } else { marquerPuces(); dire('tirer', 'Tire depuis le bord d’un objet : la patte vient avec ton doigt.'); } }
      function choisirPied(id) { pied = id; const h = patteChoisie(); if (h) { garder(); A.changerPied(plan, h, id); choisi = { piece: h }; finir(); } else marquerPuces(); }

      /* ——— ce qu'on sort du tiroir ——— */
      const plein = () => { if (plan.pieces.length >= A.LIMITE) { ctx.message('La table est pleine. Retire une pièce pour en poser une autre.'); return true; } return false; };
      function ouPoser(id) { // à côté de la bête, du côté le moins chargé
        const o = ML.objets[id]; if (!plan.pieces.length) return [0, o.h / 2 + 3.2];
        const c = P.racine(plan), b = P.boite(plan), droite = b.x1 - c.x <= c.x - b.x0;
        return [droite ? b.x1 + o.l * 0.34 : b.x0 - o.l * 0.34, borne(c.y, o.h / 2, 12)];
      }
      function objetTout(id) {
        if (plein()) return;
        garder(); const [x, y] = ouPoser(id), premier = !plan.pieces.length, p = A.poser(plan, id, x, y);
        if (!premier) A.attacher(plan, p); choisi = { piece: p }; son.poc(0); finir(); conseil();
      }
      function conseil() {
        if (!plan.yeux.length) dire('yeux', 'Fais glisser un œil sur ta trouvaille.');
        else if (!plan.pieces.some((p) => p.role === 'patte')) dire('patte', 'Tire une patte depuis un des petits points cousus.', 5);
        else dire('lache', 'Quand elle te plaît : « Le lâcher ».');
      }
      function objetNeuf(e, id) {
        if (plein()) return;
        garder(); ctx.message(''); const [px, py] = surCanevas(e), o = ML.objets[id], lever = e.pointerType === 'touch' ? 40 : 0;
        const [x, y] = table(px, py - lever, o.prof * 0.36), p = A.poser(plan, id, x, y);
        geste = { k: 'nouveau', piece: p, lever }; choisi = { piece: p }; refaire(); note.hidden = true;
      }
      // l'œil qui suit le doigt : un vrai, avec sa pastille, sa capsule et sa paupière
      let volant = null, rendu = null;
      function preparerOeil() {
        if (rendu) return;
        rendu = ML.yeux.rendu(T, S.decorActif.lumiere, 2, { brins: 420 }); S.monde.add(rendu.groupe);
        const t = S.atelier.texture('mat-feutre-creme'); t.p.then((x) => { if (x && rendu) rendu.feutre(x); });
      }
      function prendreOeil(r, px, py, tactile) {
        preparerOeil();
        const lever = tactile ? 58 : 0;
        volant = { r, lever, px, py: py - lever, pa: ML.yeux.pastille({ r, graine: 5 + plan.yeux.length * 13 }), reg: ML.yeux.regard(1, 7 + plan.yeux.length), retour: 0, m: new T.Matrix4(), t: 0, vise: null };
        volant.reg.humeur({ peur: 0.45 });
      }
      function oeilNeuf(e, i) {
        if (plan.yeux.length >= 8) { ctx.message('Huit yeux, c’est déjà beaucoup de regard.'); return; }
        ctx.message(''); const [px, py] = surCanevas(e); prendreOeil(A.YEUX[i], px, py, e.pointerType === 'touch');
        geste = { k: 'oeil', taille: i }; choisi = null; note.hidden = true;
      }
      function oeilTout(i) {
        if (!plan.pieces.length) { ctx.message('Pose d’abord quelque chose : un œil a besoin d’un objet où se coller.'); return; }
        if (plan.yeux.length >= 8) { ctx.message('Huit yeux, c’est déjà beaucoup de regard.'); return; }
        garder(); const q = A.placeOeil(plan, A.YEUX[i]); A.oeil(plan, q.piece, q.X, q.Y, A.YEUX[i]); colle(plan.yeux.length - 1); conseil();
      }
      function colle(k) {
        ronds.poussee = k; const y = plan.yeux[k], p = par(plan, y.piece);
        const [X, Y] = P.monde(p, y.x, y.y); ronds.push({ X, Y, Z: devant(p), r: y.r, t: 0 });
        son.poc(borne(X / 8, -1, 1)); try { navigator.vibrate && navigator.vibrate(12); } catch (x) { /* sans vibreur */ }
        finir(); choisi = null; ctx.actualiser();
      }
      // la pièce sous un point de l'écran (pour coller un œil) ; sinon la plus proche à moins de `marge` px
      function sousLe(px, py, marge) {
        let best = null;
        for (const p of plan.pieces) {
          const Z = devant(p), poly = P.contour(p).map(([x, y]) => { const [X, Y] = P.monde(p, x, y); return ecran(X, Y, Z); });
          const d = dedans(poly, px, py) ? -proche(poly, px, py)[0] : proche(poly, px, py)[0];
          if (d > (marge || 0)) continue;
          const note2 = d <= 0 ? -1000 - Z * 10 + Math.max(p.l, p.h) * 0.1 : d;
          if (!best || note2 < best.note) best = { id: p.id, d, note: note2, Z, poly };
        }
        return best;
      }
      function suivreNouveau(e) {
        if (!geste) return;
        const [px, py] = surCanevas(e);
        if (geste.k === 'nouveau') {
          const p = par(plan, geste.piece); if (!p) return;
          const [x, y] = table(px, py - geste.lever, p.prof * 0.36); p.x = x; p.y = Math.max(y, -1); geste.sur = surTiroir(py);
          if (!geste.sur) aimanter(new Set([p.id]));
          tiroir.classList.toggle('range', geste.sur);
        } else if (geste.k === 'oeil' && volant) { volant.px = px; volant.py = py - volant.lever; volant.vise = surTiroir(volant.py) ? null : sousLe(volant.px, volant.py, 34); }
      }
      function lacherNouveau(e, annule) {
        if (!geste) return;
        const q = geste; geste = null; tiroir.classList.remove('range');
        const [px, py] = surCanevas(e);
        if (q.k === 'nouveau') {
          if (annule || surTiroir(py)) { plan = JSON.parse(histoire.pop()); choisi = null; finir(false); return; }
          const p = par(plan, q.piece); if (plan.pieces.length > 1 && !accrocher(p.id)) A.attacher(plan, p.id);
          son.poc(borne(p.x / 8, -1, 1)); finir(); conseil();
        } else if (q.k === 'oeil') deposerOeil(annule);
      }
      function deposerOeil(annule, ancien) {
        if (!volant) return;
        const v = volant, cible = annule || surTiroir(v.py) ? null : sousLe(v.px, v.py, 34);
        if (cible) {
          if (!ancien) garder();
          const [X, Y] = table(v.px, v.py, cible.Z); A.oeil(plan, cible.id, X, Y, v.r); volant = null; colle(plan.yeux.length - 1); conseil();
        } else {
          if (ancien && surTiroir(v.py)) { volant = null; finir(false); return; }     // rangé
          if (ancien) { plan = JSON.parse(histoire.pop()); volant = null; finir(false); return; }
          if (!annule && !surTiroir(v.py)) ctx.message('Un œil a besoin d’un objet où se coller.', 3);
          v.retour = 0.001; v.ox = v.px; v.oy = v.py;
        }
      }

      /* ——— le crayon : un trait devient du feutre cousu ——— */
      const crayonOuvert = () => !crayon.hidden;
      let trait = null;
      function modeCrayon(on) {
        crayon.hidden = !on; trait = null; bDessin.classList.toggle('ici', on);
        if (on) { choisi = null; note.hidden = true; ctx.message('Dessine une forme d’un seul trait : elle deviendra du feutre cousu.', 5); ctx.actualiser(); } else { ctx.message(''); remarquer(); }
      }
      lacher.onclick = () => modeCrayon(false);
      crayon.addEventListener('pointerdown', (e) => { if (e.target !== crayon || trait) return; e.preventDefault(); try { crayon.setPointerCapture(e.pointerId); } catch (x) { /* synthétique */ } trait = { id: e.pointerId, pts: [surCanevas(e)] }; ctx.message(''); });
      crayon.addEventListener('pointermove', (e) => { if (!trait || e.pointerId !== trait.id) return; const p = surCanevas(e), d = trait.pts[trait.pts.length - 1]; if (Math.hypot(p[0] - d[0], p[1] - d[1]) > 3) trait.pts.push(p); });
      const finTrait = (e) => {
        if (!trait || e.pointerId !== trait.id) return;
        const pts = trait.pts; trait = null;
        if (e.type === 'pointercancel' || plein()) return;
        const f = A.forme(pts.map(([x, y]) => table(x, Math.min(y, hautTiroir()), 0.8)));
        if (!f) { ctx.message('Trace une forme un peu plus grande, sans lever le doigt.', 3); return; }
        garder(); const premier = !plan.pieces.length, id = A.dessin(plan, f);
        if (!premier) A.attacher(plan, id);
        crayon.hidden = true; bDessin.classList.remove('ici'); choisi = { piece: id }; son.poc(0); finir(); conseil();
      };
      crayon.addEventListener('pointerup', finTrait); crayon.addEventListener('pointercancel', finTrait);

      /* ——— ce que le doigt touche sur l'établi ——— */
      function points() { // les petits points cousus d'où l'on tire une patte
        if (!plan.pieces.length || mode !== 'etabli') return [];
        const c = choisi && choisi.piece ? par(plan, choisi.piece) : P.racine(plan);
        if (!c || c.role !== 'corps') return [];
        if (!choisi && plan.pieces.some((p) => p.role === 'patte')) return [];
        const poly = contourM(c), b = P.boite({ pieces: [c] }), w = b.x1 - b.x0;
        const r = [];
        for (const k of w > 2.6 ? [0.24, 0.74] : [0.5]) {
          const x = b.x0 + w * k; let bas = 1e9;
          for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i]; if (ax > x !== bx > x) bas = Math.min(bas, ay + ((by - ay) * (x - ax)) / (bx - ax)); }
          if (bas < 1e8) r.push({ piece: c.id, X: x, Y: bas + 0.22, Z: devant(c) });
        }
        return r;
      }
      function poignee() {
        if (!choisi) return null;
        if (choisi.oeil != null) { const y = plan.yeux[choisi.oeil]; if (!y) return null; const p = par(plan, y.piece), [X, Y] = P.monde(p, y.x, y.y), [cx, cy] = ecran(X, Y, devant(p) + 0.3), r = y.r * pxcm() + 18; return { x: cx + r * 0.75, y: cy - r * 0.75, cx, cy }; }
        const p = par(plan, choisi.piece); if (!p) return null;
        const ar = P.arbre(plan), lp = ar.parent[p.id] && plan.liens.find((l) => l.id === ar.parent[p.id].lien);
        const pts = P.contour(p).map(([x, y]) => { const [X, Y] = P.monde(p, x, y); return ecran(X, Y, devant(p)); });
        let x1 = -1e9, y0 = 1e9; for (const [x, y] of pts) { x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
        const c = lp ? ecran(lp.x, lp.y, devant(p)) : ecran(p.x, p.y, devant(p));
        const [L] = dim();
        return { x: borne(x1 + 26, 26, L - 26), y: Math.max(70, y0 - 22), cx: c[0], cy: c[1], pts };
      }
      /* ——— les accroches sous le doigt ——— */
      const aimantR = () => Math.max(0.55, 20 / pxcm());
      let cleAimant = '';
      // aimant doux : tout près, le bloc saute sur le point ; un peu plus loin, il penche vers lui
      function aimanter(bloc) {
        const R = aimantR(), z = A.paires(plan, bloc, R * 2)[0];
        if (!z) { cleAimant = ''; return; }
        const k = z.d <= R ? 1 : (1 - (z.d - R) / R) * 0.5;
        A.glisser(plan, bloc, (z.q.X - z.p.X) * k, (z.q.Y - z.p.Y) * k);
        const cle = z.d <= R ? z.p.id + z.p.i + z.q.id + z.q.i : '';
        if (cle && cle !== cleAimant) { try { navigator.vibrate && navigator.vibrate(8); } catch (x) { /* sans vibreur */ } }
        cleAimant = cle;
      }
      // au lâcher : si des points se touchent, on noue
      function accrocher(id) {
        const bloc = A.sous(plan, id), z = A.paires(plan, bloc, 0.4);
        if (!z.length || z[0].d > 0.12) return 0;
        const n = A.accrocher(plan, id, z); cleAimant = '';
        if (n) { ronds.push({ X: z[0].q.X, Y: z[0].q.Y, Z: devant(par(plan, z[0].q.id)), r: 0.45, t: 0 }); try { navigator.vibrate && navigator.vibrate(14); } catch (x) { /* sans vibreur */ } if (n === 2) ctx.message('Deux points : c’est rigide.', 3); else if (n === 3) ctx.message('Accroché entre les deux.', 3); else dire('noeud', 'Touche le nœud : articulé, ressort, raide ou muscle.', 5); }
        return n;
      }
      const noeudZ = (l) => { const a = par(plan, l.a), b = par(plan, l.b); return Math.max(devant(a), devant(b)) + 0.1; };
      const fiche = el('div', 'ml-at-fiche'); fiche.hidden = true; hote.append(fiche);
      let lienOuvert = null;
      function fermerFiche() { fiche.hidden = true; lienOuvert = null; }
      function ouvrirFiche(idLien) {
        const l = plan.liens.find((z) => z.id === idLien); if (!l) return;
        lienOuvert = idLien; choisi = null; fiche.textContent = ''; son.ui();
        const bouton = (nom, ici, faire) => { const b = el('button', ici ? 'ici' : '', nom); b.type = 'button'; b.onclick = () => { son.ui(); faire(); }; fiche.append(b); };
        for (const m in A.MODES) bouton(A.MODES[m], (l.mode || l.type) === m, () => { garder(); const z = plan.liens.find((w) => w.id === idLien); if (z) A.regler(plan, z, m); fermerFiche(); finir(); });
        bouton('détacher', false, () => { garder(); const id = A.detacher(plan, idLien); fermerFiche(); if (id) choisi = { piece: id }; finir(); ctx.message('Détaché. Glisse-le sur un point pour l’accrocher ailleurs.', 4); });
        fiche.hidden = false;
        const [x, y] = ecran(l.x, l.y, noeudZ(l)), [L] = dim(), w = fiche.offsetWidth || 300, h = fiche.offsetHeight || 50;
        fiche.style.left = borne(x - w / 2, 8, L - w - 8) + 'px'; fiche.style.top = borne(y - h - 24, 56, Math.max(56, hautTiroir() - h - 8)) + 'px';
      }
      function cible(px, py) {
        const h = poignee(); if (h && Math.hypot(px - h.x, py - h.y) < 30) return { k: 'poignee', h };
        const k = pxcm();
        let oeil = null;
        plan.yeux.forEach((y, i) => { const p = par(plan, y.piece), [X, Y] = P.monde(p, y.x, y.y), [a, b] = ecran(X, Y, devant(p) + 0.3), d = Math.hypot(px - a, py - b); if (d < Math.max(y.r * k, 22) && (!oeil || d < oeil.d)) oeil = { k: 'oeil', i, d }; });
        if (oeil) return oeil;
        { // un nœud se touche dans un rond de 44 px, sauf si le doigt est plus près du milieu de la pièce qu'il recouvre
          const s = sousLe(px, py, 30); let m = null;
          for (const l of plan.liens) { const [a, b] = ecran(l.x, l.y, noeudZ(l)), d = Math.hypot(px - a, py - b); if (d < 22 && (!m || d < m.d)) m = { k: 'noeud', lien: l.id, s, d }; }
          if (m) { if (!s || s.d > 0) return m; const [a, b] = centreEcran(par(plan, s.id)); if (m.d <= Math.hypot(px - a, py - b)) return m; }
        }
        if (choisi && choisi.piece && par(plan, choisi.piece)) { // les points de la pièce choisie : on en tire une patte
          const p = par(plan, choisi.piece), Z = devant(p); let m = null;
          for (const q of A.ancres(plan, new Set([p.id]))) { if (q.m && !patteLa(p)) continue; const [a, b] = ecran(q.X, q.Y, Z), d = Math.hypot(px - a, py - b); const [cx, cy] = centreEcran(p); if (d < 21 && (patteLa(p) || d < Math.hypot(px - cx, py - cy)) && (!m || d < m.d)) m = { k: 'ancre', d, piece: p.id, X: q.X, Y: q.Y, s: sousLe(px, py, 30) || { id: p.id, d: 0 } }; }
          if (m) return m;
        }
        for (const q of points()) { const [a, b] = ecran(q.X, q.Y, q.Z); if (Math.hypot(px - a, py - b) < 26) return { k: 'point', q }; }
        const s = sousLe(px, py, 30); if (s) return { k: 'piece', s };
        return null;
      }
      const centreEcran = (p) => ecran(p.x, p.y, devant(p));
      function commencerPatte(piece, X, Y, px, py) {
        if (plein()) { geste = null; return; }
        garder(); geste = { k: 'patte', piece, X, Y, base: JSON.stringify(plan), px, py, hip: null }; choisi = null; note.hidden = true; ctx.message('');
      }
      function tirerPatte(px, py) {
        const q = geste; q.px = px; q.py = py;
        const p = par(JSON.parse(q.base), q.piece), Z = devant(p) - p.prof * 0.2, [X1, Y1] = table(px, py, Z);
        q.X1 = X1; q.Y1 = Y1;
        q.sur = null;
        { let m = aimantR(); for (const a of A.ancres(JSON.parse(q.base))) { if (a.id === q.piece) continue; const d = Math.hypot(a.X - X1, a.Y - Y1); if (d < m) { m = d; q.sur = a; } } }
        const [U, V2] = q.sur ? [q.sur.X, q.sur.Y] : [X1, Y1];
        if (Math.hypot(X1 - q.X, Y1 - q.Y) < 0.9) { plan = JSON.parse(q.base); q.hip = null; aRefaire = true; return; }
        plan = JSON.parse(q.base); q.hip = A.patte(plan, q.piece, q.X, q.Y, U, V2, matPatte, q.sur ? 'rien' : pied); A.desemmeler(plan); aRefaire = true;
      }
      function debutPince() {
        const [a, b] = Array.from(doigts.values());
        let id = geste && (geste.piece || (geste.c && geste.c.s && geste.c.s.id)) || (choisi && choisi.piece) || null;
        const oeil = geste && geste.c && geste.c.k === 'oeil' ? geste.c.i : choisi && choisi.oeil;
        if (!id && oeil == null) { const s = sousLe((a.x + b.x) / 2, (a.y + b.y) / 2, 60); id = s && s.id; }
        if (geste && (geste.k === 'patte' || geste.k === 'piece')) { if (geste.base) plan = JSON.parse(geste.base); if (geste.k === 'patte' || geste.bouge) histoire.pop(); if (geste.k === 'patte') { id = geste.piece; aRefaire = true; } }
        if (!id && oeil == null) { geste = null; return; }
        garder(); geste = { k: 'pince', piece: oeil != null && oeil !== false ? null : id, oeil: oeil != null ? oeil : null, base: JSON.stringify(plan), d0: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), a0: Math.atan2(b.y - a.y, b.x - a.x) };
        choisi = geste.oeil != null ? { oeil: geste.oeil } : { piece: id }; note.hidden = true;
      }
      function transformer(k, rot) {
        plan = JSON.parse(geste.base);
        if (geste.oeil != null) { const y = plan.yeux[geste.oeil]; y.r = R3(borne(y.r * k, 0.36, 1.8)); }
        else A.transformer(plan, geste.piece, k, rot);
        geste.bouge = true; aRefaire = true;
      }

      function pointeur(type, e, px, py) {
        if (type === 'bas') finGeste();
        if (mode === 'vivant') return mainVivante(type, e, px, py);
        if (type === 'bas') {
          doigts.set(e.pointerId, { x: px, y: py });
          if (doigts.size === 2) { debutPince(); return; }
          if (doigts.size > 2 || geste) return;
          if (!plan.pieces.length) return;
          fermerFiche();
          const c = cible(px, py);
          geste = { k: 'attente', c, x0: px, y0: py, id: e.pointerId, t0: e.timeStamp, tactile: e.pointerType === 'touch' };
          if (c && c.k === 'poignee') { garder(); geste = { k: 'poignee', piece: choisi.piece || null, oeil: choisi.oeil != null ? choisi.oeil : null, h: c.h, base: JSON.stringify(plan), d0: Math.max(14, Math.hypot(px - c.h.cx, py - c.h.cy)), a0: Math.atan2(py - c.h.cy, px - c.h.cx), id: e.pointerId }; note.hidden = true; }
          return;
        }
        const d = doigts.get(e.pointerId); if (!d) return;
        if (type === 'bouge') {
          d.x = px; d.y = py;
          if (!geste) return;
          if (geste.k === 'pince' && doigts.size >= 2) { const [a, b] = Array.from(doigts.values()); let rot = -(Math.atan2(b.y - a.y, b.x - a.x) - geste.a0); rot = Math.atan2(Math.sin(rot), Math.cos(rot)); transformer(Math.hypot(b.x - a.x, b.y - a.y) / geste.d0, rot); return; }
          if (geste.id !== e.pointerId) return;
          if (geste.k === 'poignee') { const h = geste.h; let rot = -(Math.atan2(py - h.cy, px - h.cx) - geste.a0); rot = Math.atan2(Math.sin(rot), Math.cos(rot)); if (Math.abs(rot) < 0.07) rot = 0; transformer(Math.hypot(px - h.cx, py - h.cy) / geste.d0, rot); return; }
          if (geste.k === 'attente') {
            const dx = px - geste.x0, dy = py - geste.y0; if (Math.hypot(dx, dy) < 11) return;
            let c = geste.c; const id = geste.id, tactile = geste.tactile;
            if (!c) { geste = { k: 'rien', id }; return; }
            if (c.k === 'ancre') { // vers le dehors ou de côté : une patte pousse ; vers le dedans : on déplace
              const p = par(plan, c.piece), [ex, ey] = centreEcran(p), u = geste.x0 - ex, v = geste.y0 - ey;
              const travers = patteLa(p) ? Math.abs(Math.cos(p.a || 0) * dx - Math.sin(p.a || 0) * dy) < 0.75 * Math.hypot(dx, dy) : u * dx + v * dy >= -0.35 * Math.hypot(u, v) * Math.hypot(dx, dy);
              if (travers) c = { k: 'point', q: c };
              else c = { k: 'piece', s: c.s };
            } else if (c.k === 'noeud') { if (!c.s) { geste = { k: 'rien', id }; return; } c = { k: 'piece', s: c.s }; }
            if (c.k === 'point') { commencerPatte(c.q.piece, c.q.X, c.q.Y, px, py); if (geste) geste.id = id; }
            else if (c.k === 'oeil') {
              const y = plan.yeux[c.i]; if (!y) return;
              garder(); plan.yeux.splice(c.i, 1); choisi = null; prendreOeil(y.r, px, py, tactile); geste = { k: 'oeil-pris', id }; refaire(); note.hidden = true;
            } else {
              const p = par(plan, c.s.id), [ex, ey] = centreEcran(p);
              const patte = p.role === 'patte' || p.role === 'pied';
              const dehors = (geste.x0 - ex) * dx + (geste.y0 - ey) * dy > 0;
              const dim2 = Math.min(p.l, p.h) * pxcm(), bande2 = Math.min(24, Math.max(10, dim2 * 0.26));
              let tirer = c.s.d > -bande2 && dehors;
              if (patte) { // seule la pointe d'une patte se prolonge
                const l = plan.liens.find((z) => z.b === p.id), bouts = [-1, 1].map((s) => P.monde(p, (s * p.l) / 2, 0)).sort((a, b) => Math.hypot(b[0] - l.x, b[1] - l.y) - Math.hypot(a[0] - l.x, a[1] - l.y));
                const [a, b] = ecran(bouts[0][0], bouts[0][1], devant(p)); tirer = p.role === 'pied' ? false : Math.hypot(geste.x0 - a, geste.y0 - b) < 22 && dehors && !plan.liens.some((z) => z.a === p.id);
              }
              if (tirer) {
                const [X, Y] = table(geste.x0, geste.y0, devant(p) - p.prof * 0.2), poly = contourM(p);
                let ax = X, ay = Y; const [dist, bx, by] = proche(poly, X, Y); if (!dedans(poly, X, Y) || dist < 0.25) { const u = p.x - bx, v = p.y - by, n = Math.hypot(u, v) || 1; ax = bx + (u / n) * Math.min(0.25, n); ay = by + (v / n) * Math.min(0.25, n); }
                commencerPatte(p.id, ax, ay, px, py); if (geste) geste.id = id;
              } else {
                const bouge2 = patte ? A.hanche(plan, p.id) : p.id;
                garder(); geste = { k: 'piece', piece: bouge2, saisi: p.id, base: JSON.stringify(plan), Z: devant(p), depart: table(geste.x0, geste.y0, devant(p)), id, bouge: true };
                choisi = { piece: bouge2 }; note.hidden = true;
              }
            }
            if (!geste) return;
          }
          if (geste.k === 'piece') {
            plan = JSON.parse(geste.base); const [X, Y] = table(px, py, geste.Z); const dx = X - geste.depart[0], dy = Math.max(Y - geste.depart[1], -P.boite({ pieces: plan.pieces.filter((z) => A.sous(plan, geste.piece).has(z.id)) }).y0 - 2);
            A.glisser(plan, A.sous(plan, geste.piece), dx, dy); if (!surTiroir(py)) aimanter(A.sous(plan, geste.piece)); geste.dx = dx; geste.dy = dy; geste.sur = surTiroir(py); tiroir.classList.toggle('range', geste.sur);
          } else if (geste.k === 'patte') tirerPatte(px, py);
          else if (geste.k === 'oeil-pris' && volant) { volant.px = px; volant.py = py - volant.lever; volant.vise = surTiroir(volant.py) ? null : sousLe(volant.px, volant.py, 34); tiroir.classList.toggle('range', surTiroir(volant.py)); }
          return;
        }
        // haut ou annulé
        doigts.delete(e.pointerId);
        if (!geste) return;
        if (geste.k === 'pince') { if (doigts.size >= 2) return; const bouge = geste.bouge; geste = null; if (!bouge) histoire.pop(); doigts.clear(); finir(); return; }
        if (geste.id !== e.pointerId) return;
        const q = geste; geste = null; tiroir.classList.remove('range');
        const annule = type === 'annule';
        if (q.k === 'attente') { // un simple toucher : on choisit
          const c = q.c;
          if (!c) choisi = null;
          else if (c.k === 'noeud') ouvrirFiche(c.lien);
          else if (c.k === 'ancre') { if (fig) fig.f.regard.cligne(); }
          else if (c.k === 'oeil') { choisi = { oeil: c.i }; if (fig) fig.f.regard.cligne(); }
          else if (c.k === 'piece') { choisi = { piece: c.s.id }; if (fig) fig.f.regard.cligne(); }
          else if (c.k === 'point') { garder(); const p = par(plan, c.q.piece); A.patte(plan, c.q.piece, c.q.X, c.q.Y, c.q.X + (c.q.X - p.x) * 0.15, c.q.Y - 3.8, matPatte, pied); son.poc(0); finir(); conseil(); }
          marquerPuces(); remarquer(); ctx.actualiser();
        } else if (q.k === 'poignee') { if (!q.bouge) histoire.pop(); finir(); }
        else if (q.k === 'piece') {
          if (annule) { plan = JSON.parse(histoire.pop()); finir(false); return; }
          if (surTiroir(py)) { A.retirer(plan, q.piece); choisi = null; finir(); return; }
          if (!accrocher(q.piece)) reaccrocher(q.piece); finir();
        } else if (q.k === 'patte') {
          if (annule || !q.hip) { plan = JSON.parse(histoire.pop()); finir(false); return; }
          choisi = { piece: q.hip }; if (q.sur) coiffer(q.hip, q.sur); son.poc(0); finir(); conseil();
        } else if (q.k === 'oeil-pris') deposerOeil(annule, true);
      }
      // une pièce déplacée reste à son père si elle le touche encore ; sinon elle se recolle à sa voisine
      // le bout d'une patte tirée jusqu'au point d'un autre objet : il s'y accroche
      function coiffer(hip, q) {
        const ar = P.arbre(plan), bloc = A.sous(plan, hip), bouts = plan.pieces.filter((p) => bloc.has(p.id)), dernier = bouts[bouts.length - 1];
        let z = hip, ancetre = false; while (z) { if (z === q.id) ancetre = true; z = ar.parent[z] && ar.parent[z].parent; }
        const o = par(plan, q.id); if (!dernier || !o || ancetre || bloc.has(q.id) || !ar.parent[q.id] || patteLa(o)) return;
        const [a] = A.ancres(plan, new Set([dernier.id])).sort((u, v) => Math.hypot(u.X - q.X, u.Y - q.Y) - Math.hypot(v.X - q.X, v.Y - q.Y));
        const sien = A.sous(plan, q.id); A.glisser(plan, sien, a.X - q.X, a.Y - q.Y);
        A.accrocher(plan, q.id, [{ p: Object.assign({}, q, { X: a.X, Y: a.Y }), q: a, d: 0 }]);
      }
      function reaccrocher(id) {
        if (par(plan, id).seul) { const moi = contourM(par(plan, id)); if (plan.pieces.some((z) => z.id !== id && !A.sous(plan, id).has(z.id) && rencontre(z, par(plan, id)).d === 0) && moi) { delete par(plan, id).seul; A.attacher(plan, id); } return; }
        const ar = P.arbre(plan), lien = ar.parent[id] && plan.liens.find((l) => l.id === ar.parent[id].lien); if (!lien) return;
        const p = par(plan, id), pere = par(plan, ar.parent[id].parent), patte = p.role === 'patte' || p.role === 'pied';
        if (patte) {
          const bloc = A.sous(plan, id); let q = null;
          for (const z of plan.pieces) if (!bloc.has(z.id) && z.role === 'corps') { const poly = contourM(z), [d, X, Y] = proche(poly, lien.x, lien.y), dd = dedans(poly, lien.x, lien.y) ? 0 : d; if (!q || dd < q.d) q = { z, d: dd, X, Y }; }
          if (!q) return;
          lien.a = q.z.id;
          if (q.d > 0.05) { const u = q.z.x - q.X, v = q.z.y - q.Y, n = Math.hypot(u, v) || 1; A.glisser(plan, bloc, q.X + (u / n) * 0.2 - lien.x, q.Y + (v / n) * 0.2 - lien.y); }
          return;
        }
        const poly = contourM(pere);
        if (rencontre(pere, p).d < 0.2 && (dedans(poly, lien.x, lien.y) || proche(poly, lien.x, lien.y)[0] < 0.6)) return;
        plan.liens = plan.liens.filter((l) => l !== lien); A.attacher(plan, id);
      }

      /* ——— le lâcher : la bête tombe sur la table, vivante ——— */
      function lacherLaBete() {
        if (!plan.pieces.length) return;
        if (plan.pieces.length > A.LIMITE) { ctx.message('Il y a trop de pièces pour que la table suive.'); return; }
        if (crayonOuvert()) modeCrayon(false);
        fermerFiche();
        if (plan.pieces.some((p) => p.seul)) { for (const p of plan.pieces) delete p.seul; A.finir(plan); refaire(); }
        A.asseoir(plan); glisse.x = glisse.y = 0; choisi = null; geste = null; volant = null; doigts.clear();
        mode = 'vivant'; if (g.MENU && g.MENU.reussir) g.MENU.reussir('atelier'); tiroir.classList.add('parti'); note.hidden = true; hote.classList.add('vif');
        tomber();
        ctx.message(plan.liens.some((l) => l.type === 'muscle') ? plan.nom + ' découvre qu’elle peut bouger.' : plan.nom + ' regarde autour d’elle. D’un seul morceau, elle ne peut pas faire plus.', 5);
        ctx.actualiser();
      }
      function tomber() {
        if (suivante) { S.retirer(suivante.f); suivante = null; }
        if (fig) { S.retirer(fig.f); fig = null; }
        graineChute = (graineChute * 31 + 7 + (plan.graine || 1)) % 100003;
        monde = ML.monde(ML.terrains.table, graineChute);
        const copie = ML.copie(plan);
        acteur = monde.poser(copie, ML.commande.neuve(copie, graineChute), 0, { chute: 4.5 });
        const f = S.ajouter(copie, { rang: 0, vedette: true, index: index(), graine: plan.graine });
        fig = { f, vif: true }; f.poses(acteur.poses, acteur.poses, 1);
        reste = 0; suiviX = 0; avantTombe = false; avantMoment = '';
        cadrer();
      }
      function retoucher() {
        mode = 'etabli'; monde = acteur = null; doigts.clear(); geste = null; tiroir.classList.remove('parti'); hote.classList.remove('vif'); ctx.message('');
        if (fig) { S.retirer(fig.f); fig = null; }
        refaire(); cadrer(); remarquer(); ctx.actualiser();
      }
      function apprendre() {
        if (!plan.liens.some((l) => l.type === 'muscle')) { ctx.message('D’un seul morceau, elle n’a rien à plier. Retouche-la : une patte, ou un second objet.', 5); return; }
        const q = ML.copie(plan);
        mem.creatures = mem.creatures || [];
        const i = mem.creatures.findIndex((c) => c.id === q.id); if (i >= 0) mem.creatures.splice(i, 1);
        mem.creatures.push(q); while (mem.creatures.length > 24) mem.creatures.shift(); mem.sauver();
        if (ctx.vue && !ctx.vue('table')) { ctx.message(q.nom + ' est rangée avec tes créatures. La table n’est pas encore prête à la recevoir.'); return; }
        ctx.aller('table', { plan: q });
      }
      function mainVivante(type, e, px, py) {
        if (!monde || !acteur) return;
        if (type === 'bas') {
          let best = null; const po = acteur.poses, k = pxcm();
          acteur.plan.pieces.forEach((p, i) => {
            const c = Math.cos(po[i * 3 + 2]), s = Math.sin(po[i * 3 + 2]), Z = devant(p);
            const poly = P.contour(p).map(([x, y]) => ecran(po[i * 3] + c * x - s * y, po[i * 3 + 1] + s * x + c * y, Z));
            const d = dedans(poly, px, py) ? 0 : proche(poly, px, py)[0]; if (d < Math.max(30, k * 0.6) && (!best || d < best.d)) best = { p, d, Z };
          });
          if (!best) return;
          const [X, Y] = table(px, py, best.Z);
          doigts.set(e.pointerId, { n: monde.saisir(acteur, best.p.id, X, Math.max(0.2, Y)), Z: best.Z });
          if (fig) fig.f.regard.cligne(); son.souffle('effort', borne(X / 10, -1, 1));
          return;
        }
        const d = doigts.get(e.pointerId); if (!d) return;
        if (type === 'bouge') { const [X, Y] = table(px, py, d.Z); monde.bouger(X, borne(Y, 0.2, 16), d.n); }
        else { monde.lacher(d.n); doigts.delete(e.pointerId); }
      }
      function vivre(dt) {
        reste += Math.min(dt, 0.1); let n = 0; const chocs = [];
        const t0 = performance.now();
        while (reste >= ML.pasFixe && n < 14) {
          monde.pas(); reste -= ML.pasFixe; n++;
          for (const c of monde.contacts) { chocs.push(c); if (fig && c.acteur === acteur && c.sol && c.impulsion > 0.02) fig.f.choc(c.piece, c.impulsion, c.x, c.y, c.glisse); }
          if (performance.now() - t0 > 12) break;
        }
        if (reste > 0.1) reste = 0;
        if (chocs.length) son.contacts(chocs, (c) => borne((c.x - suiviX) / 12, -1, 1));
        const E = acteur.etat;
        if (E.tombe && !avantTombe && monde.t > 1.2) son.souffle('depit', 0);
        if (E.moment === 'pousse' && avantMoment === 'ramasse') son.souffle('effort', 0);
        avantTombe = E.tombe; avantMoment = E.moment;
        if (fig) { fig.f.poses(acteur.precedentes, acteur.poses, borne(reste / ML.pasFixe, 0, 1)); fig.f.humeur(acteur.humeur()); }
        if (!Number.isFinite(E.centre[0]) || Math.abs(E.centre[0]) > 400 || E.centre[1] < -8) { tomber(); return; }
        if (Math.abs(E.centre[0] - suiviX) > 1.2 && !doigts.size) { suiviX = E.centre[0]; cadrer(); }
      }

      /* ——— ce qu'on dessine par-dessus : fil cousu, points, bouton rond ——— */
      function dessiner(dt) {
        const [L, H] = dim(), d = Math.min(2, g.devicePixelRatio || 1);
        if (calque.width !== Math.round(L * d) || calque.height !== Math.round(H * d)) { calque.width = Math.round(L * d); calque.height = Math.round(H * d); }
        c2.setTransform(d, 0, 0, d, 0, 0); c2.clearRect(0, 0, L, H);
        if (mode !== 'etabli') return;
        const k = pxcm(), calme = !glisse.x && !glisse.y;
        if (calme && !volant) dessinerAccroches(k);
        const fil = (poly, coul, ep, tirets) => { c2.beginPath(); poly.forEach(([x, y], i) => (i ? c2.lineTo(x, y) : c2.moveTo(x, y))); c2.closePath(); c2.setLineDash(tirets || []); c2.lineWidth = ep; c2.strokeStyle = coul; c2.lineJoin = c2.lineCap = 'round'; c2.stroke(); c2.setLineDash([]); };
        if (choisi && calme && (!geste || geste.k === 'poignee' || geste.k === 'pince' || geste.k === 'attente')) {
          const h = poignee();
          if (choisi.oeil != null) { const y = plan.yeux[choisi.oeil]; if (y && h) { c2.beginPath(); c2.arc(h.cx, h.cy, y.r * k * 1.3, 0, 7); c2.setLineDash([7, 6]); c2.lineWidth = 2; c2.strokeStyle = '#ffe9bd'; c2.stroke(); c2.setLineDash([]); } }
          else if (h && h.pts) { const [cx, cy] = [h.pts.reduce((s, p) => s + p[0], 0) / h.pts.length, h.pts.reduce((s, p) => s + p[1], 0) / h.pts.length]; const gros = h.pts.map(([x, y]) => { const u = x - cx, v = y - cy, n = Math.hypot(u, v) || 1; return [x + (u / n) * 6, y + (v / n) * 6]; }); fil(gros, 'rgba(30,14,4,.55)', 4.5, [8, 7]); fil(gros, '#ffe9bd', 2, [8, 7]); }
          if (h) {
            c2.beginPath(); c2.arc(h.x, h.y, 19, 0, 7); c2.fillStyle = '#efe4cf'; c2.shadowColor = '#000a'; c2.shadowBlur = 8; c2.shadowOffsetY = 3; c2.fill(); c2.shadowColor = 'transparent';
            c2.lineWidth = 2.4; c2.strokeStyle = '#6b3a1c'; c2.beginPath(); c2.arc(h.x, h.y, 9, -0.3, 4.2); c2.stroke();
            const a = 4.2, ex = h.x + Math.cos(a) * 9, ey = h.y + Math.sin(a) * 9; c2.beginPath(); c2.moveTo(ex - 2, ey - 5); c2.lineTo(ex + 1, ey + 0.5); c2.lineTo(ex - 5.5, ey + 2); c2.stroke();
          }
        }
        if (!volant && calme && !crayonOuvert() && (!geste || geste.k === 'attente')) {
          const bat = 1 + 0.12 * Math.sin(temps * 3.2);
          for (const q of points()) {
            const [x, y] = ecran(q.X, q.Y, q.Z);
            c2.beginPath(); c2.arc(x, y, 9 * bat, 0, 7); c2.fillStyle = '#efe4cf'; c2.shadowColor = '#000a'; c2.shadowBlur = 6; c2.shadowOffsetY = 2; c2.fill(); c2.shadowColor = 'transparent';
            c2.fillStyle = '#6b3a1c'; for (const s of [-1, 1]) { c2.beginPath(); c2.arc(x + s * 3, y, 1.5, 0, 7); c2.fill(); }
            if (!plan.pieces.some((p) => p.role === 'patte')) { c2.beginPath(); c2.moveTo(x, y + 14); c2.lineTo(x, y + 34); c2.moveTo(x - 6, y + 28); c2.lineTo(x, y + 35); c2.lineTo(x + 6, y + 28); c2.lineWidth = 2.2; c2.strokeStyle = 'rgba(255,233,189,.75)'; c2.stroke(); }
          }
        }
        if (volant && volant.vise && !volant.retour) { fil(volant.vise.poly, 'rgba(255,233,189,.85)', 2.4, [6, 6]); }
        for (let i = ronds.length - 1; i >= 0; i--) { const r = ronds[i]; r.t += dt; if (r.t > 0.55) { ronds.splice(i, 1); continue; } const u = r.t / 0.55, [x, y] = ecran(r.X, r.Y, r.Z); c2.beginPath(); c2.arc(x, y, r.r * k * (1.05 + u * 1.1), 0, 7); c2.lineWidth = 3 * (1 - u); c2.strokeStyle = 'rgba(255,236,190,' + (1 - u) + ')'; c2.stroke(); }
        if (crayonOuvert() && trait && trait.pts.length > 1) {
          c2.beginPath(); trait.pts.forEach(([x, y], i) => (i ? c2.lineTo(x, y) : c2.moveTo(x, y))); c2.fillStyle = 'rgba(128,148,72,.35)'; c2.fill();
          c2.lineJoin = c2.lineCap = 'round'; c2.lineWidth = 9; c2.strokeStyle = '#8a9a52'; c2.stroke(); c2.setLineDash([8, 7]); c2.lineWidth = 2; c2.strokeStyle = '#f6e7c0'; c2.stroke(); c2.setLineDash([]);
        }
      }
      const cousu = (x, y, r, coul) => { c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.fillStyle = coul || '#efe4cf'; c2.fill(); c2.lineWidth = 1.2; c2.strokeStyle = '#5a3018'; c2.stroke(); if (r > 4.5) { c2.beginPath(); c2.moveTo(x - r * 0.45, y - r * 0.45); c2.lineTo(x + r * 0.45, y + r * 0.45); c2.moveTo(x + r * 0.45, y - r * 0.45); c2.lineTo(x - r * 0.45, y + r * 0.45); c2.stroke(); } };
      function dessinerAccroches(k) {
        // les nœuds de fil ; une punaise quand c'est raide
        for (const l of plan.liens) {
          const Z = noeudZ(l);
          for (const [X, Y] of l.d2 ? [[l.x, l.y], [l.x + l.d2[0], l.y + l.d2[1]]] : [[l.x, l.y]]) {
            const [x, y] = ecran(X, Y, Z), r = l.noeud ? 7 : 4.5;
            if (l.mode === 'raide') { c2.beginPath(); c2.arc(x + 1.5, y + 2.5, r, 0, 7); c2.fillStyle = '#0007'; c2.fill(); c2.beginPath(); c2.arc(x, y, r, 0, 7); c2.fillStyle = '#c4452f'; c2.fill(); c2.beginPath(); c2.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, 7); c2.fillStyle = '#fff9'; c2.fill(); continue; }
            const coul = l.mode === 'ressort' ? '#e8b24a' : l.mode === 'libre' ? '#efe4cf' : '#d8735a';
            c2.lineWidth = 2; c2.strokeStyle = coul; c2.beginPath(); c2.arc(x, y, r * 0.75, 0.4, 5.4); c2.stroke(); c2.beginPath(); c2.moveTo(x - r, y + r * 0.7); c2.quadraticCurveTo(x, y - r * 0.4, x + r, y + r * 0.8); c2.stroke();
          }
        }
        // les points d'accroche : ceux de la pièce choisie ; en tirant, ceux qui approchent grossissent
        let bloc = null, bout = null;
        if (geste && (geste.k === 'piece' || geste.k === 'nouveau') && geste.piece && par(plan, geste.piece)) bloc = A.sous(plan, geste.piece);
        else if (geste && geste.k === 'patte' && geste.X1 != null) bout = { X: geste.sur ? geste.sur.X : geste.X1, Y: geste.sur ? geste.sur.Y : geste.Y1 };
        else if (gesteM && gesteM.deplace && par(plan, gesteM.deplace)) bloc = A.sous(plan, gesteM.deplace);
        if (bloc || bout) {
          const miens = bout ? [bout] : A.ancres(plan, bloc), tous = A.ancres(plan);
          for (const q of tous) {
            if (bloc && bloc.has(q.id)) continue;
            let d = 1e9; for (const p of miens) d = Math.min(d, Math.hypot(p.X - q.X, p.Y - q.Y));
            const [x, y] = ecran(q.X, q.Y, devant(par(plan, q.id)));
            cousu(x, y, 2.6 + 6.4 * Math.max(0, 1 - d / 1.4), d < 0.15 ? '#ffd36a' : null);
          }
          if (bloc) for (const p of miens) { const [x, y] = ecran(p.X, p.Y, devant(par(plan, p.id))); cousu(x, y, 3.4, '#f2b9a0'); }
        } else if (choisi && choisi.piece && par(plan, choisi.piece) && (!geste || geste.k === 'attente')) {
          const p = par(plan, choisi.piece), Z = devant(p);
          for (const q of A.ancres(plan, new Set([p.id]))) { const [x, y] = ecran(q.X, q.Y, Z); cousu(x, y, q.m ? 3.4 : 5); }
        }
      }
      function dessinerPlanche(dt) {
        for (const q of planche) {
          q.t += dt;
          const r = q.c.getBoundingClientRect(), bouge = q.ancien == null ? 0 : r.left - q.ancien; q.ancien = r.left;
          // le carton frémit de temps en temps : les pastilles roulent
          const secoue = Math.sin(q.t * 0.9) > 0.985 ? Math.sin(q.t * 23) * 0.12 : 0;
          q.sx += (secoue - q.sx) * 0.4; q.pa.bouge(q.sx + bouge * 0.03, 0, 0, dt);
          const c = q.x, W = q.c.width, m = W / 2, R = W * 0.44;
          c.clearRect(0, 0, W, W);
          c.beginPath(); c.arc(m, m + 3, R, 0, 7); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
          const gr = c.createRadialGradient(m - R * 0.3, m - R * 0.35, R * 0.1, m, m, R); gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.8, '#ebe5d6'); gr.addColorStop(1, '#c9c1ae');
          c.beginPath(); c.arc(m, m, R, 0, 7); c.fillStyle = gr; c.fill();
          c.beginPath(); c.arc(m + q.pa.px * R, m - q.pa.py * R, 0.56 * R, 0, 7); c.fillStyle = '#141110'; c.fill();
          c.beginPath(); c.ellipse(m - R * 0.34, m - R * 0.45, R * 0.26, R * 0.15, -0.7, 0, 7); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
          c.beginPath(); c.arc(m, m, R * 0.93, 0, 7); c.lineWidth = W * 0.025; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke();
        }
      }

      const Q = new T.Quaternion(), Pv = new T.Vector3(), Ev = new T.Vector3();
      function voler(dt) {
        if (!rendu) return;
        if (!volant) { rendu.nombre(0); return; }
        const v = volant;
        if (v.retour) { v.retour += dt * 3.4; const u = Math.min(1, v.retour), c = carton.getBoundingClientRect(), t = toile().getBoundingClientRect(); v.px = v.ox + (c.left + c.width / 2 - t.left - v.ox) * u * u; v.py = v.oy + (c.top + c.height / 2 - t.top - v.oy) * u * u; if (u >= 1) { volant = null; rendu.nombre(0); return; } }
        v.t += dt;
        const Z = (v.vise ? v.vise.Z : 2) + 0.9, [X, Y] = table(v.px, v.py, Z), grossi = 1 + 0.25 * Math.max(0, 1 - v.t * 5) + (v.vise ? 0 : 0.06);
        v.pa.bouge(X, Y, 0, dt); v.reg.pas(dt);
        v.m.compose(Pv.set(X, Y, Z), Q, Ev.setScalar(v.r * grossi * (v.retour ? 1 - 0.7 * Math.min(1, v.retour) : 1)));
        rendu.poser(0, v.m, v.pa, v.reg, 0, fig ? fig.f.couleur : new T.Color(0.4, 0.066, 0.035), 0, 1, 0.2); rendu.nombre(1);
      }

      /* ——— la manette (../manette) : la pièce ou l'œil choisi, par petits pas ; une suite de pas fait un seul « Annuler » ——— */
      let gesteM = null, finM = 0;
      function finGeste() {
        if (!gesteM) return; const q = gesteM; gesteM = null; clearTimeout(finM);
        if (mode !== 'etabli' || !la) return;
        /* posée au millimètre : tant qu'elle touche encore sa voisine, elle reste là où on l'a mise (seule la couture suit) */
        const id = q.deplace;
        if (id && par(plan, id)) {
          const z = A.paires(plan, A.sous(plan, id), 0.45)[0];
          if (z) { A.glisser(plan, A.sous(plan, id), z.q.X - z.p.X, z.q.Y - z.p.Y); if (accrocher(id)) { finir(); return; } }
          const ar = P.arbre(plan), lien = ar.parent[id] && plan.liens.find((l) => l.id === ar.parent[id].lien), p = par(plan, id), r = lien && !patteLa(p) && rencontre(par(plan, ar.parent[id].parent), p);
          if (r && r.d < 0.2) { lien.x = R3(r.n ? r.x : (r.ax + r.bx) / 2); lien.y = R3(r.n ? r.y : (r.ay + r.by) / 2); } else reaccrocher(id);
        }
        finir();
      }
      const commencer = () => { if (!gesteM) { garder(); gesteM = {}; } clearTimeout(finM); finM = setTimeout(finGeste, 700); };
      const oeilMonde = (y) => { const p = par(plan, y.piece), [X, Y] = P.monde(p, y.x, y.y); return { p, X, Y }; };
      function retirerChoisi() { if (!choisi) return; finGeste(); garder(); if (choisi.oeil != null) plan.yeux.splice(choisi.oeil, 1); else A.retirer(plan, choisi.piece); choisi = null; finir(); }
      function miroirChoisi() { if (!choisi || !choisi.piece) return; finGeste(); garder(); const n = A.miroir(plan, choisi.piece); if (!n) { histoire.pop(); ctx.message('La table est pleine.'); return; } son.poc(0); finir(); }
      const choisirM = (c) => { choisi = c; marquerPuces(); remarquer(); ctx.actualiser(); };
      const manette = {
        actif: () => la && mode === 'etabli' && !crayonOuvert(),
        choisie() {
          if (!choisi) return null;
          if (choisi.oeil != null) { const y = plan.yeux[choisi.oeil]; if (!y) return null; const o = oeilMonde(y); return { id: 'oeil' + choisi.oeil, nom: 'l’œil', x: o.X, y: o.Y, z: devant(o.p) + 0.3, sol: 0, l: y.r * 2, p: y.r * 2 }; }
          const p = choisi.piece && par(plan, choisi.piece); if (!p) return null;
          return { id: p.id, x: p.x, y: p.y, z: devant(p), sol: 0, rz: -(p.a || 0) / DEG, l: p.l, p: p.h };
        },
        projeter: (x, y, z) => ecran(x, y, z),
        bouger(v) {
          if (!manette.choisie() || geste) return false;
          const dx = v.dx || 0, dy = v.dy || 0;
          if (choisi.oeil != null) {
            const y = plan.yeux[choisi.oeil], o = oeilMonde(y);
            if (v.taille) { const r = R3(borne(y.r * (1 + v.taille), 0.36, 1.8)); if (r === y.r) return false; commencer(); plan.yeux[choisi.oeil].r = r; aRefaire = true; return true; }
            if (!dx && !dy) return false;
            const X = o.X + dx, Y = o.Y + dy, sur = plan.pieces.filter((q) => dedans(contourM(q), X, Y)).sort((a, b) => devant(b) - devant(a));
            const q = sur.includes(o.p) ? o.p : sur[0]; if (!q) return false;
            commencer(); const [u, w] = P.local(q, X, Y); y.piece = q.id; y.x = R3(u); y.y = R3(w); aRefaire = true; return true;
          }
          const p = par(plan, choisi.piece), patte = patteLa(p);
          if (v.taille) { const avant = p.l; commencer(); A.transformer(plan, p.id, 1 + v.taille, 0); aRefaire = true; return p.l !== avant; }
          commencer();
          if (v.drz) A.transformer(plan, p.id, 1, -v.drz * DEG);
          if (dx || dy) { const bloc = patte ? A.hanche(plan, p.id) : p.id; A.glisser(plan, A.sous(plan, bloc), dx, Math.max(dy, -P.boite({ pieces: plan.pieces.filter((z) => A.sous(plan, bloc).has(z.id)) }).y0 - 2)); gesteM.deplace = bloc; }
          aRefaire = true; return true;
        },
        valider() { finGeste(); choisirM(null); },
        annuler() { finGeste(); const c = choisi; annuler(); choisirM(c && (c.piece ? par(plan, c.piece) : plan.yeux[c.oeil]) ? c : null); },
        copier() {
          if (!choisi) return;
          if (choisi.oeil == null) return miroirChoisi();
          if (plan.yeux.length >= 8) { ctx.message('Huit yeux, c’est déjà beaucoup de regard.'); return; }
          finGeste(); const r = plan.yeux[choisi.oeil].r; garder(); const q = A.placeOeil(plan, r); A.oeil(plan, q.piece, q.X, q.Y, r); colle(plan.yeux.length - 1); choisirM({ oeil: plan.yeux.length - 1 });
        },
        jeter: retirerChoisi,
        voisine(sens) {
          const l = plan.pieces.map((p) => ({ c: { piece: p.id }, x: ecran(p.x, p.y, devant(p))[0] })).concat(plan.yeux.map((y, i) => { const o = oeilMonde(y); return { c: { oeil: i }, x: ecran(o.X, o.Y, devant(o.p))[0] }; })).sort((a, b) => a.x - b.x);
          if (!l.length) return; const i = l.findIndex((e) => choisi && e.c.piece === choisi.piece && e.c.oeil === choisi.oeil); finGeste(); choisirM(l[(i + sens + l.length) % l.length].c);
        },
      };

      let tic = 0;
      // pour les essais : où sont, à l'écran, les points et les nœuds
      A.sonde = () => { const r = toile().getBoundingClientRect(), o = (X, Y, Z) => { const [x, y] = ecran(X, Y, Z); return [Math.round(x + r.left), Math.round(y + r.top)]; }; return { plan, choisi, points: A.ancres(plan).map((q) => Object.assign(q, { px: o(q.X, q.Y, devant(par(plan, q.id))) })), noeuds: plan.liens.map((l) => ({ id: l.id, a: l.a, b: l.b, mode: l.mode || l.type, min: l.min, max: l.max, px: o(l.x, l.y, noeudZ(l)) })), pieces: plan.pieces.map((p) => ({ id: p.id, objet: p.objet, role: p.role, seul: p.seul, px: o(p.x, p.y, devant(p)) })), cousus: points().map((q) => o(q.X, q.Y, q.Z)) }; };
      return {
        manette,
        garderBarre: true,
        entrer(donnees) {
          la = true; mode = 'etabli'; tiroir.classList.remove('parti'); hote.classList.remove('vif'); choisi = null; geste = null; volant = null; doigts.clear(); histoire = []; glisse.x = glisse.y = 0; hauteurBarre = 0;
          const d = donnees && (donnees.plan || null), b = reg.atelierBrouillon;
          if (d) plan = ML.copie(d);
          else if (b && b.pieces && b.pieces.length) plan = ML.copie(b);
          else if (!plan.pieces.length) { plan = A.neuf(); A.poser(plan, 'theiere', 0, 2.4); }
          plan.liens = plan.liens || []; plan.yeux = plan.yeux || [];
          if (!d) A.finir(plan); A.asseoir(plan); refaire(); marquerPuces(); remarquer(); cadrer(true);
          if (plan.pieces.length === 1 && !plan.yeux.length) dire('yeux', 'Fais glisser un œil sur ta trouvaille.', 6);
          faireVignettes();
          setTimeout(() => { if (la) { mesurer(); cadrer(); ctx.actualiser(); } }, 60);
        },
        sortir() {
          finGeste(); la = false; geste = null; volant = null; doigts.clear(); monde = acteur = null; crayon.hidden = true; trait = null;
          if (fig) { S.retirer(fig.f); fig = null; }
          if (suivante) { S.retirer(suivante.f); suivante = null; }
          if (rendu) { S.monde.remove(rendu.groupe); rendu.detruire(); rendu = null; }
        },
        taille() { if (!la) return; hauteurBarre = 0; mesurer(); cadrer(true); },
        image(t, dt) {
          temps = t; tic++;
          if (tic < 5 || tic % 20 === 0) mesurer();
          echanger();
          if (tic % 10 === 0) carton.classList.toggle('appelle', mode === 'etabli' && !volant && plan.pieces.length > 0 && !plan.yeux.length);
          if (Math.abs(elan) > 0.02) { bande.scrollLeft += elan * dt * 1000; elan *= Math.exp(-dt * 4); }
          if (mode === 'vivant') { if (monde) vivre(dt); }
          else {
            // le plan se repose sur la table en douceur
            const k = geste && geste.k === 'patte' ? 1 : Math.exp(-dt * 11); glisse.x *= k; glisse.y *= k; if (Math.abs(glisse.x) < 0.02) glisse.x = 0; if (Math.abs(glisse.y) < 0.02) glisse.y = 0;
            if (aRefaire && temps - dernierRefait > 0.09 && !suivante) refaire();
            // la bête se dresse à mesure qu'on tire sa patte vers le bas
            if (geste && geste.k === 'patte') glisse.y = plan.pieces.length ? Math.max(0, -P.boite(plan).y0) : 0;
            poser(fig); poser(suivante);
            const leve = geste && (geste.k === 'piece' || geste.k === 'nouveau' || geste.k === 'patte');
            for (const z of [fig, suivante]) if (z) z.f.humeur({ effort: 0, fatigue: 0, joie: 0, peur: leve ? 0.55 : volant && volant.vise ? 0.25 : 0 });
            voler(dt); dessinerPlanche(dt);
          }
          dessiner(dt);
        },
        pointeur,
        actions() {
          if (mode === 'vivant') return [
            { id: 'retoucher', nom: 'Retoucher', faire: retoucher },
            { id: 'encore', nom: 'Encore une chute', faire: () => { doigts.clear(); tomber(); } },
            { id: 'apprendre', nom: 'Le laisser apprendre', actif: true, faire: apprendre },
          ];
          const piece = choisi && (choisi.piece || choisi.oeil != null);
          return [
            { id: 'annuler', nom: 'Annuler', gris: !histoire.length, faire: annuler },
            { id: 'miroir', nom: 'Miroir', gris: !(choisi && choisi.piece), faire: () => { if (!choisi || !choisi.piece) return; garder(); const n = A.miroir(plan, choisi.piece); if (!n) { histoire.pop(); ctx.message('La table est pleine.'); return; } choisi = { piece: n }; son.poc(0); finir(); } },
            piece ? { id: 'retirer', nom: 'Retirer', faire: retirerChoisi }
              : { id: 'vider', nom: 'Tout ôter', gris: !plan.pieces.length, faire: () => { garder(); const n = A.neuf(); plan = n; choisi = null; finir(); ctx.message('La table est libre. « Annuler » la ramène.'); } },
            { id: 'lacher', nom: 'Le lâcher !', actif: true, gris: !plan.pieces.length, faire: lacherLaBete },
          ];
        },
        voir(id) { if (id === 'lacher') lacherLaBete(); else if (id === 'etabli') retoucher(); },
        // pour les essais
        essai: { plan: () => plan, mode: () => mode, choisi: () => choisi, acteur: () => acteur, figurine: () => fig && fig.f, ecran, table, devant, points: () => points().map((q) => ecran(q.X, q.Y, q.Z)), poignee, pret: () => !suivante && (!fig || fig.f.pret) },
      };
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
