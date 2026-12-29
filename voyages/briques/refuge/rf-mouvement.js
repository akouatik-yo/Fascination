/* Le refuge vivant — rf-mouvement.js (agent E) : locomotion, sauts, rebonds, collisions, formes du corps.
   Reprend de l'ancien module l'esprit de la physique (élan, écrasement à la réception, inertie) et les traversées
   en tube, glissière et paliers le long du graphe de déplacement.

   RF.mouvement.pas(dt, monde, decor)   intègre toutes les créatures (une fois par image ; pas interne ≤ 1/30 s)
   RF.mouvement.aller(c, but, opts)     but = { x, y, z } | { cellule: id, place?: k } | { nav: i } | { agres: id } | { source: id }
                                          opts = { vitesse, proche (distance d'arrivée), style } ; renvoie true si un chemin existe
   RF.mouvement.arrive(c) → bool        le dernier but est atteint (ou abandonné)
   RF.mouvement.arreter(c)              on reste là
   RF.mouvement.sauter(c, h, vers?)     saut balistique de hauteur h (unités), éventuellement vers un point
   RF.mouvement.tenir(c, p, lacet?)     place la créature (scènes guidées : portage, rite, mitose) ; libérée par aller/arreter
   RF.mouvement.porter(petit, parent)   le petit voyage sur le dos de son parent jusqu'à lacher(petit)
   RF.mouvement.navigation(decor)       graphe normalisé (points, aretes, suivant[][]), mis en cache sur le décor

   Ce que le rendu lit (écrit ici à chaque pas) : x, y, z, lacet (rotation.y de three.js, l'avant est l'axe +x local),
   tangage, roulis, taille, formes (Float32Array(12) dans l'ordre RF.FORMES), ressort [écrasement, balancement x, z],
   contacts : jusqu'à 3 plans [nx, ny, nz, d] des voisines qui la touchent (n·p + d = 0, n tourné vers la créature ;
   le sol est ajouté par le rendu).
   L'esprit écrit c._forme = { nom: poids } (formes voulues, mélangées ici en douceur) et c._pose = { haut, etire }.
   Tout l'état de marche est transitoire (c._m) : après un chargement, on repart de la position enregistrée. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const G = 15.4;
  const FORMES = RF.FORMES || ['boule', 'galette', 'colonne', 'goutte', 'coupe', 'pseudopode', 'arche', 'etoile', 'coeur', 'vague', 'tortillon', 'bourgeon'];
  const IDX = {}; FORMES.forEach((n, i) => (IDX[n] = i));

  // ---------- lecture souple du décor ----------
  const P3 = (p) => (!p ? null : Array.isArray(p) ? { x: +p[0] || 0, y: +p[1] || 0, z: +p[2] || 0 } : { x: +p.x || 0, y: +p.y || 0, z: +p.z || 0 });
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const dist3 = (a, b) => Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
  function solDe(decor, x, z) { try { return decor && decor.hauteur ? +decor.hauteur(x, z) || 0 : 0; } catch (e) { return 0; } }

  // Graphe : points [{x,y,z}] ou [[x,y,z]], arêtes [i, j, style] | { i, j, style, courbe(f), longueur } | { a, b } | { de, vers }.
  function navigation(decor) {
    if (!decor) return null;
    if (decor._navE) return decor._navE;
    const nav = decor.nav || {};
    const pts = (nav.points || []).map(P3);
    let brutes = nav.aretes;
    if (typeof brutes === 'function') { try { brutes = brutes(); } catch (e) { brutes = []; } }
    brutes = Array.isArray(brutes) ? brutes : [];
    const aretes = [];
    const courbeNav = typeof nav.courbe === 'function' ? nav.courbe : null;
    brutes.forEach((e, brut) => {
      let i, j, style = 'walk', courbe = null, longueur = 0, sens = 0;
      if (Array.isArray(e)) { [i, j, style = 'walk', longueur = 0] = e; if (courbeNav) courbe = (u) => courbeNav(brut, u); }
      else if (e) {
        i = Number.isInteger(e.i) ? e.i : Number.isInteger(e.a) ? e.a : e.de; j = Number.isInteger(e.j) ? e.j : Number.isInteger(e.b) ? e.b : e.vers;
        style = e.style || 'walk'; sens = e.sens || 0; longueur = +e.longueur || +e.length || 0;
        courbe = typeof e.courbe === 'function' ? e.courbe : typeof e.curve === 'function' ? e.curve : courbeNav ? (u) => courbeNav(brut, u) : null;
      }
      if (!pts[i] || !pts[j] || i === j) return;
      const a = pts[i], b = pts[j];
      let f = courbe ? (u) => P3(courbe(u)) : (u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) });
      try { const q = f(0); if (!q || !Number.isFinite(q.x)) throw 0; if (dist3(q, a) > dist3(q, b)) { const g = f; f = (u) => g(1 - u); } } catch (err) { f = (u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) }); }
      longueur = +longueur || 0;
      if (!longueur) { let prev = f(0); for (let k = 1; k <= 16; k++) { const q = f(k / 16); longueur += dist3(prev, q); prev = q; } }
      // une courbe aberrante (qui plonge puis remonte, bien plus longue que le trajet) : on va tout droit
      const droit = dist3(a, b);
      if (longueur > droit * 2 + 1) { f = (u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), z: mix(a.z, b.z, u) }); longueur = droit; }
      aretes.push({ id: aretes.length, i, j, style: String(style), courbe: f, longueur: Math.max(.05, longueur), sens });
    });
    // Plus courts chemins (Floyd-Warshall : quelques dizaines de points, calculé une seule fois).
    const n = pts.length, D = [], S = [], A = [];
    for (let a = 0; a < n; a++) { D.push(new Float64Array(n).fill(Infinity)); S.push(new Int32Array(n).fill(-1)); A.push(new Int32Array(n).fill(-1)); D[a][a] = 0; S[a][a] = a; }
    const cout = (e) => e.longueur * ({ tube: 1.25, chute: .8, steps: 1.3, saut: 1.1, gue: 1.2, pont: 1.05 }[e.style] || 1);
    for (const e of aretes) {
      const c = cout(e);
      // une glissade (sens 1) ne se remonte pas : on n'y passe que de a vers b
      if (c < D[e.i][e.j]) { D[e.i][e.j] = c; S[e.i][e.j] = e.j; A[e.i][e.j] = e.id; }
      if (e.sens !== 1 && c < D[e.j][e.i]) { D[e.j][e.i] = c; S[e.j][e.i] = e.i; A[e.j][e.i] = e.id; }
    }
    for (let k = 0; k < n; k++) for (let a = 0; a < n; a++) { const dak = D[a][k]; if (dak === Infinity) continue; for (let b = 0; b < n; b++) { const v = dak + D[k][b]; if (v < D[a][b]) { D[a][b] = v; S[a][b] = S[a][k]; } } }
    // Points au sol : ceux qui touchent le terrain (on y marche librement entre eux).
    const auSol = pts.map((p) => Math.abs(p.y - solDe(decor, p.x, p.z)) < .3);
    const norm = (cel, k) => {
      const places = (cel.places || []).map(P3);
      const iEntree = typeof cel.entree === 'number' ? cel.entree : cel.entree && Number.isInteger(cel.entree.point) ? cel.entree.point : null;
      const entree = iEntree != null && pts[iEntree] ? pts[iEntree] : P3(cel.entree) || places[0] || { x: 0, y: 0, z: 0 };
      const centre = P3(cel.centre) || moyenne(places.length ? places : [entree]);
      let rayon = +cel.rayon || 0;
      if (!rayon) for (const p of places) rayon = Math.max(rayon, Math.sqrt(dist2(p, centre)) + .35);
      const sol = Number.isFinite(cel.sol) ? cel.sol : places.length ? places[0].y : centre.y;
      return { id: cel.id ?? k, index: k, entree, places, petits: (cel.petits || []).map(P3), centre, sol, rayon: rayon || 1, nav: iEntree != null ? iEntree : plusProche(pts, entree) };
    };
    const cellules = (decor.cellules || []).map(norm);
    // la salle commune (désert) : pas une cellule familiale, mais on peut y aller (conseil, veillée, abri)
    const commune = decor.commune && decor.commune.places ? Object.assign(norm(decor.commune, -1), { commune: true }) : null;
    const voyage = pts.findIndex((p, i) => (nav.points[i] || {}).genre === 'voyage');
    const r = { points: pts, aretes, D, S, A, auSol, cellules, commune, voyage: voyage >= 0 ? voyage : null, bornes: decor.bornes || null, obstacles: (decor.obstacles || []).filter((o) => o && Number.isFinite(o.x) && Number.isFinite(o.r)) };
    Object.defineProperty(decor, '_navE', { value: r, enumerable: false, configurable: true, writable: true });
    return r;
  }
  function moyenne(l) { const m = { x: 0, y: 0, z: 0 }; for (const p of l) { m.x += p.x; m.y += p.y; m.z += p.z; } const n = Math.max(1, l.length); m.x /= n; m.y /= n; m.z /= n; return m; }
  function plusProche(pts, p, filtre) {
    let best = -1, bd = Infinity;
    for (let i = 0; i < pts.length; i++) { if (filtre && !filtre(i)) continue; const d = dist2(pts[i], p) + ((pts[i].y - (p.y || 0)) ** 2) * 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function cellulePar(nav, id) { if (!nav) return null; for (const c of nav.cellules) if (c.id === id || c.index === id) return c; if (nav.commune && nav.commune.id === id) return nav.commune; return null; }

  // ---------- au sol : contourner vraiment les obstacles (grille et A*, calculés seulement si la ligne droite est barrée) ----------
  const PAS_G = .3, MARGE_G = .26;
  function grille(decor) {
    if (decor._grille) return decor._grille;
    const b = decor.bornes || { x0: -20, x1: 20, z0: -4, z1: 12 };
    const x0 = b.x0 - 2, z0 = b.z0 - 1.6, W = Math.ceil((b.x1 - b.x0 + 4) / PAS_G) + 1, H = Math.ceil((b.z1 - z0 + 1.5) / PAS_G) + 1;
    const mur = new Uint8Array(W * H);
    for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) if (z0 + k * PAS_G < -3.15 || Math.abs(solDe(decor, x0 + i * PAS_G, z0 + k * PAS_G)) > .8) mur[k * W + i] = 1;
    for (const o of decor.obstacles || []) {
      if (!Number.isFinite(o.x) || !Number.isFinite(o.r)) continue; const R = o.r + MARGE_G;
      for (let k = Math.max(0, Math.floor((o.z - R - z0) / PAS_G)); k <= Math.min(H - 1, Math.ceil((o.z + R - z0) / PAS_G)); k++)
        for (let i = Math.max(0, Math.floor((o.x - R - x0) / PAS_G)); i <= Math.min(W - 1, Math.ceil((o.x + R - x0) / PAS_G)); i++)
          if (Math.hypot(x0 + i * PAS_G - o.x, z0 + k * PAS_G - o.z) < R) mur[k * W + i] = 1;
    }
    const G_ = { x0, z0, W, H, mur, g: new Float32Array(W * H), de: new Int32Array(W * H), vu: new Uint32Array(W * H), tour: 0 };
    Object.defineProperty(decor, '_grille', { value: G_, enumerable: false, configurable: true, writable: true });
    return G_;
  }
  const caseDe = (G_, p) => { const i = Math.round((p.x - G_.x0) / PAS_G), k = Math.round((p.z - G_.z0) / PAS_G); return i < 0 || k < 0 || i >= G_.W || k >= G_.H ? -1 : k * G_.W + i; };
  function degagee(G_, a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (PAS_G * .6)));
    const d0 = caseDe(G_, a), d1 = caseDe(G_, b);
    for (let i = 1; i < n; i++) { const t = i / n, q = caseDe(G_, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); if (q >= 0 && G_.mur[q] && q !== d0 && q !== d1) return false; }
    return true;
  }
  function chemin(decor, a, b) {
    const G_ = grille(decor);
    if (degagee(G_, a, b)) return [b];
    const s0 = caseDe(G_, a), s1 = caseDe(G_, b); if (s0 < 0 || s1 < 0) return null;
    // les mêmes trajets reviennent souvent (et ceux qui n'existent pas coûtent le plus) : on s'en souvient
    const memo = G_.memo || (G_.memo = new Map()), cle = s0 * 65536 + s1;
    let coins = memo.get(cle);
    if (coins === undefined) { coins = chercher(G_, decor, a, b, s0, s1); if (memo.size > 3000) memo.clear(); memo.set(cle, coins); }
    return coins && coins.concat([b]);
  }
  // les coins du détour (sans le but)
  function chercher(G_, decor, a, b, s0, s1) {
    const { W, H, mur, g, de, vu } = G_, tour = ++G_.tour, tas = [], ix = s1 % W, kz = (s1 / W) | 0;
    const h = (c) => Math.hypot(c % W - ix, ((c / W) | 0) - kz);
    const mettre = (c, f) => { let i = tas.length; tas.push([f, c]); while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= f) break; tas[i] = tas[p]; i = p; } tas[i] = [f, c]; };
    const prendre = () => { const r = tas[0], x = tas.pop(); if (tas.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= tas.length) break; if (j + 1 < tas.length && tas[j + 1][0] < tas[j][0]) j++; if (tas[j][0] >= x[0]) break; tas[i] = tas[j]; i = j; } tas[i] = x; } return r[1]; };
    vu[s0] = tour; g[s0] = 0; de[s0] = -1; mettre(s0, h(s0));
    let trouve = false, essais = 0;
    while (tas.length && essais++ < 9000) {
      const c = prendre(); if (c === s1) { trouve = true; break; }
      const i = c % W, k = (c / W) | 0;
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue; const x = i + di, z = k + dk; if (x < 0 || z < 0 || x >= W || z >= H) continue;
        const n = z * W + x; if (mur[n] && n !== s1 && !mur[c]) continue;
        const cout = g[c] + (di && dk ? 1.414 : 1) * (mur[n] ? 6 : 1);
        if (vu[n] === tour && g[n] <= cout) continue;
        vu[n] = tour; g[n] = cout; de[n] = c; mettre(n, cout + h(n));
      }
    }
    if (!trouve) return null;
    const pts = []; for (let c = s1; c >= 0; c = de[c]) pts.push({ x: G_.x0 + (c % W) * PAS_G, z: G_.z0 + ((c / W) | 0) * PAS_G });
    pts.reverse(); pts[pts.length - 1] = b;
    // on tire les fils : on ne garde que les coins utiles
    const out = []; let p = a, i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !degagee(G_, p, pts[j])) j--; p = pts[j]; if (p !== b) out.push({ x: p.x, z: p.z, y: solDe(decor, p.x, p.z) }); i = j; }
    return out;
  }
  // Les bouts de trajet qui se font à ras de terre sont refaits sur la grille.
  function detourner(c, m, decor, nav) {
    const auSol = (p) => Math.abs((p.y ?? 0) - solDe(decor, p.x, p.z)) < .35 && Math.abs(p.y ?? 0) < .9 && p.z > -3.15;
    const bout = (s) => (s.t === 'arete' ? s.e.courbe(s.sens > 0 ? 1 : 0) : s.p);
    const terre = (s) => (s.t === 'marche' ? auSol(s.p) : s.t === 'arete' && s.e.style === 'walk' && auSol(s.e.courbe(0)) && auSol(s.e.courbe(.5)) && auSol(s.e.courbe(1)));
    const out = []; let i = 0, depart = { x: c.x, y: c._yb ?? c.y, z: c.z }, dans = m.dans;
    while (i < m.segs.length) {
      let j = i; while (j < m.segs.length && terre(m.segs[j])) j++;
      if (j > i && dans == null && auSol(depart)) {
        const fin = bout(m.segs[j - 1]), l = chemin(decor, depart, fin);
        if (l) for (const p of l) out.push({ t: 'marche', p }); else for (let k = i; k < j; k++) out.push(m.segs[k]);
        depart = fin; i = j;
      } else { const s = m.segs[i++]; out.push(s); depart = bout(s); if (s.t === 'sortir') dans = null; else if (s.t === 'entrer') dans = s.cel.id; }
    }
    m.segs = out;
  }

  // ---------- état de marche ----------
  function M(c) {
    if (!c._m) c._m = { segs: [], arrive: true, vy: 0, dy: 0, vx: 0, vz: 0, tenu: null, porte: null, dans: c.dans ?? null, style: null, u: 0, pas: 0, impact: 0, vit: 0, tps: 0, rv: [0, 0, 0], appui: { x: c.x, y: c.y, z: c.z }, attente: 0, file: 0, stagne: 0, coince: 0, detour: 0, cote: 1 };
    return c._m;
  }
  // Les voisines du pas en cours (pour contourner au lieu de forcer) ; filet : les fois où l'on a dû aider.
  let FOULE = [];
  const stats = { filet: 0, coinces: 0, sol: 0 };
  function vitesseDe(c) {
    const t = c.traits || {};
    const base = c.stade === 'juvenile' ? 1.55 : c.stade === 'ancien' ? .95 : 1.3;
    return base * (.8 + (t.energie ?? .5) * .45) * (c.fusion ? .85 : 1) * (c.dort ? 0 : 1);
  }
  // Où suis-je ? 'cellule' (dans une niche ou un terrier), 'sol', ou 'nav' (sur un point du graphe en hauteur).
  function ancrage(c, decor, nav) {
    const m = M(c);
    if (m.dans != null) { const cel = cellulePar(nav, m.dans); if (cel && Math.hypot(c.x - cel.centre.x, c.z - cel.centre.z) < cel.rayon + .8 && Math.abs(c.y - cel.sol) < 1.2) return { type: 'cellule', cel }; m.dans = null; }
    const ici = logisDe(c, decor, nav); if (ici) { m.dans = ici.id; return { type: 'cellule', cel: ici }; }
    const sol = solDe(decor, c.x, c.z);
    if (!nav || !nav.points.length || c.y - sol < .35) return { type: 'sol' };
    return { type: 'nav', i: plusProche(nav.points, c) };
  }
  // Le logis où se trouve le corps (null dehors).
  function logisDe(c, decor, nav) {
    if (!nav) return null;
    for (const cel of nav.commune ? nav.cellules.concat([nav.commune]) : nav.cellules)
      if (Math.abs(c.y - cel.sol) < .5 && Math.hypot(c.x - cel.centre.x, c.z - cel.centre.z) < cel.rayon && (cel.sol > 1.2 || Math.abs(c.y - solDe(decor, c.x, c.z)) > .25)) return cel;
    return null;
  }
  // Point d'entrée dans le graphe depuis l'ancrage (et coût d'y aller).
  function versGraphe(c, anc, nav) {
    if (anc.type === 'cellule') return anc.cel.nav;
    if (anc.type === 'nav') return anc.i;
    return plusProche(nav.points, c, (i) => nav.auSol[i]);
  }

  // Construit la suite de segments : { t: 'marche', p } | { t: 'arete', e, sens } | { t: 'cel', p, cel } | { t: 'sortir', cel }
  function aller(c, but, opts, decor) {
    opts = opts || {};
    const m = M(c);
    decor = decor || m.decor;
    const nav = navigation(decor);
    m.tenu = null; m.porte = null;
    let dest = null, celDest = null;
    if (but && but.cellule != null && nav) {
      celDest = cellulePar(nav, but.cellule);
      if (celDest) dest = but.point ? P3(but.point) : celDest.places.length ? celDest.places[(but.place ?? Math.abs(hashId(c.id))) % celDest.places.length] : celDest.centre;
      if (celDest && dest) dest.y = celDest.sol;
    } else if (but && but.nav != null && nav) dest = nav.points[but.nav];
    else if (but && but.agres != null && decor) { const a = (decor.agres || []).find((x) => x.id === but.agres); if (a) dest = P3((a.ancres || [])[but.ancre || 0] || a.pos); }
    else if (but && but.source != null && decor) { const s = (decor.sources || []).find((x) => x.id === but.source); if (s) dest = P3((s.cueillette && s.cueillette.length ? s.cueillette[Math.abs(hashId(c.id)) % s.cueillette.length] : null) || (Number.isInteger(s.point) && nav ? nav.points[s.point] : null) || s.pos); }
    else if (but && Number.isFinite(but.x)) dest = { x: but.x, y: Number.isFinite(but.y) ? but.y : solDe(decor, but.x, but.z), z: but.z };
    if (!dest) { m.segs = []; m.arrive = true; return false; }
    dest = { x: dest.x, y: dest.y, z: dest.z };
    if (!celDest && nav && but && Number.isFinite(but.x) && !Number.isFinite(but.y) && dest.y > 1.5 && dest.z < -2.4 && dest.y - c.y > 1) {
      for (const cel of nav.cellules) if (cel.sol < 1.5 && Math.hypot(dest.x - cel.centre.x, dest.z - cel.centre.z) < cel.rayon) { celDest = cel; dest.y = cel.sol; break; }
      if (!celDest) { dest.z = Math.max(dest.z, -2.9); dest.y = solDe(decor, dest.x, dest.z); }
    }
    // place prise : la place voisine
    if (celDest && !but.point && celDest.places.length) dest = placeLibre(c, celDest, dest);
    else if (!celDest && but && (Number.isFinite(but.x) || but.agres != null || but.source != null)) dest = solLibre(c, decor, nav, dest);
    if (!celDest && nav && but && but.cellule == null) {
      // Un point libre à l'intérieur d'une cellule ? On y entre par sa porte.
      for (const cel of nav.commune ? nav.cellules.concat([nav.commune]) : nav.cellules) if (Math.abs(dest.y - cel.sol) < .6 && dist2(dest, cel.centre) < cel.rayon * cel.rayon && (Math.abs(dest.y - solDe(decor, dest.x, dest.z)) > .2 || dest.z < -3.1)) { celDest = cel; break; }
    }
    m.vMax = (opts.vitesse || 1) * vitesseDe(c);
    m.proche = opts.proche ?? .12;
    m.segs = [];
    const anc = ancrage(c, decor, nav);
    const destSol = !celDest && Math.abs(dest.y - solDe(decor, dest.x, dest.z)) < .35;
    // Même cellule : on s'y déplace en ligne droite.
    if (anc.type === 'cellule' && celDest && anc.cel === celDest) { m.segs.push({ t: 'cel', p: dest, cel: celDest }); }
    else if (anc.type === 'sol' && destSol || !nav || !nav.points.length) { m.segs.push({ t: 'marche', p: dest }); }
    else {
      const i0 = versGraphe(c, anc, nav);
      const i1 = celDest ? celDest.nav : destSol ? plusProche(nav.points, dest, (i) => nav.auSol[i]) : plusProche(nav.points, dest);
      if (anc.type === 'cellule') m.segs.push({ t: 'sortir', cel: anc.cel, p: nav.points[i0] });
      else if (i0 >= 0 && dist3(c, nav.points[i0]) > .05) m.segs.push({ t: anc.type === 'sol' ? 'marche' : 'cel', p: nav.points[i0] });
      if (i0 >= 0 && i1 >= 0 && i0 !== i1) {
        if (nav.D[i0][i1] === Infinity) { m.segs.push({ t: 'marche', p: nav.points[i1] }); }
        else {
          let a = i0, garde = 0;
          while (a !== i1 && garde++ < 200) {
            const b = nav.S[a][i1]; if (b < 0) break;
            const e = nav.aretes[nav.A[a][b]];
            if (e) m.segs.push({ t: 'arete', e, sens: e.i === a ? 1 : -1 });
            else m.segs.push({ t: 'marche', p: nav.points[b] });
            a = b;
          }
        }
      }
      if (celDest) m.segs.push({ t: 'entrer', cel: celDest, p: dest });
      else m.segs.push({ t: destSol ? 'marche' : 'cel', p: dest });
    }
    if (decor && decor.obstacles) detourner(c, m, decor, nav);
    m.arrive = false; m.u = 0; m.but = dest; m.stagne = 0; m.coince = 0; m.attente = 0; m.detour = 0; m.repere = null;
    return true;
  }
  // Ce qu'occupe (ou va occuper) une voisine.
  const posPrevue = (o) => (o._m && o._m.segs.length && o._m.but ? o._m.but : o);
  function degagement(c, p) {
    let min = 9; const r = rayon(c);
    for (const o of FOULE) { if (o === c || o._absent || o._jeu) continue; const q = posPrevue(o); if (Math.abs((q.y || 0) - (p.y || 0)) > .5) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) - r - rayon(o); if (d < min) min = d; }
    return min;
  }
  function placeLibre(c, cel, voulue) {
    let best = voulue, bs = -Infinity;
    for (const p of cel.places) {
      const q = { x: p.x, y: cel.sol, z: p.z };
      const s = Math.min(.02, degagement(c, q)) * 100 - Math.hypot(q.x - voulue.x, q.z - voulue.z) * .1;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }
  function dansSolide(nav, p, r) { if (!nav) return false; for (const o of nav.obstacles) if (Math.hypot(p.x - o.x, p.z - o.z) < o.r + r * .85) return true; return false; }
  function solLibre(c, decor, nav, d) {
    const r = rayon(c), auSol = Math.abs(d.y - solDe(decor, d.x, d.z)) < .35;
    if (!auSol) return d;
    if (degagement(c, d) > -.02 && !dansSolide(nav, d, r)) return d;
    for (let k = 1; k <= 24; k++) {
      const a = k * 2.4 + (Math.abs(hashId(c.id)) % 7), R = r * (1.2 + .28 * k);
      const q = { x: d.x + Math.cos(a) * R, z: d.z + Math.sin(a) * R }; q.y = solDe(decor, q.x, q.z);
      if (degagement(c, q) > 0 && !dansSolide(nav, q, r)) return q;
    }
    return d;
  }
  function hashId(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  function arreter(c) { const m = M(c); m.segs = []; m.arrive = true; m.tenu = null; }
  function sauter(c, h, vers) {
    const m = M(c);
    if (m.dy > .02 || m.tenu || m.porte) return false;
    m.vy = Math.sqrt(2 * G * Math.max(.05, h));
    if (vers) { vers = { x: vers.x, y: vers.y ?? c.y, z: vers.z }; if (m.decor && m.dans == null) vers = solLibre(c, m.decor, navigation(m.decor), vers); }
    if (vers) { const t = 2 * m.vy / G, dx = vers.x - c.x, dz = vers.z - c.z, k = Math.min(1, 5 * t / (Math.hypot(dx, dz) || 1)); m.vx = dx / t * k; m.vz = dz / t * k; m.libre = t; }
    c.ressort[0] -= .25;
    return true;
  }
  function tenir(c, p, lacet) { const m = M(c); m.tenu = { x: p.x, y: p.y, z: p.z, lacet }; m.segs = []; m.arrive = true; }
  function porter(petit, parent) { const m = M(petit); m.porte = parent.id; m.segs = []; m.arrive = true; m.tenu = null; }
  function lacher(petit) { const m = M(petit); m.porte = null; }

  // Cap dévié pour passer à côté des voisines : [ax, az, frein, distance d'arrivée].
  function contourner(c, m, ux, uz, p, dernier, fin) {
    const r = rayon(c);
    let ax = ux, az = uz, frein = 1;
    for (const o of FOULE) {
      if (o === c || o._absent || o._jeu || (o._m && o._m.porte === c.id)) continue;
      const ox = o.x - c.x, oz = o.z - c.z, od = Math.hypot(ox, oz), rr = r + rayon(o);
      if (od > rr + .7 || Math.abs(o.y - c.y) > .5 || od < 1e-4) continue;
      const bouge = o._m && (o._m.segs.length || o._m.enGuide);
      if (dernier && !bouge && Math.hypot(o.x - p.x, o.z - p.z) < rr * .9) fin = Math.max(fin, rr + .12);
      const devant = (ox * ux + oz * uz) / od;
      if (devant < .25) continue;
      let cote = ux * oz - uz * ox; cote = Math.abs(cote) < .04 ? m.cote : cote > 0 ? -1 : 1;
      const k = clamp((rr + .7 - od) / .7) * devant * (bouge ? .9 : 1.5);
      ax += -uz * cote * k; az += ux * cote * k;
      if (od < rr * 1.05 && devant > .7) frein = Math.min(frein, bouge ? .45 : .7);
    }
    return [ax, az, frein, fin];
  }

  // Le terrain qui se dresse d'un coup est un mur : on glisse le long (sauf si le but est là-haut).
  function sansMur(decor, c, nx, nz, butY) {
    const y = c._yb ?? c.y, haut = y + .9;   // une berge se monte ; une falaise, non
    if (butY != null && butY > haut) return [nx, nz];
    const s = solDe(decor, nx, nz), s0 = solDe(decor, c.x, c.z);
    if (s <= haut || (s <= s0 && s - y <= 1.2)) return [nx, nz];
    if (s0 - y > 1.2) return [nx, Math.max(nz, c.z + .03)];   // déjà dans la paroi : on n'en ressort que vers le dehors
    if (solDe(decor, nx, c.z) <= haut) return [nx, c.z];
    if (solDe(decor, c.x, nz) <= haut) return [c.x, nz];
    return [c.x, c.z];
  }

  // ---------- avance le long des segments ----------
  const ETROIT = { tube: 1, saut: 1, chute: 1 };
  function quelquUnDevant(c, m) {
    const hx = Math.cos(m.cap ?? c.lacet), hz = -Math.sin(m.cap ?? c.lacet);
    for (const o of FOULE) {
      if (o === c || o._absent || o._jeu || !o._m || o._m.porte || Math.abs(o.y - c.y) > .4) continue;
      const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), rr = rayon(c) + rayon(o);
      if (d > rr * 1.12 || d < 1e-3 || (dx * hx + dz * hz) / d < .55) continue;
      const s = o._m.segs[0];
      if (s && s.t === 'arete' && Math.cos((o._m.cap ?? o.lacet) - (m.cap ?? c.lacet)) < -.3) continue;   // il vient en face : chacun sa droite
      return true;
    }
    return false;
  }
  function passageOccupe(c, e, sens) {
    for (const o of FOULE) {
      if (o === c || o._absent || !o._m) continue; const s = o._m.segs[0];
      if (!s || s.t !== 'arete' || s.e !== e || o._m.u <= 0) continue;
      if (s.sens !== sens || o._m.u * e.longueur < rayon(c) + rayon(o) + .1) return true;
    }
    return false;
  }
  function suivre(c, m, dt, decor) {
    const seg = m.segs[0];
    if (!seg) { m.arrive = true; return 0; }
    const v = m.vMax || vitesseDe(c);
    if (seg.t === 'arete') {
      const e = seg.e;
      // tube, saut, chute : un seul à la fois (on patiente à l'entrée, jamais plus de 8 s)
      if (m.u === 0 && ETROIT[e.style] && m.attente < 4 && passageOccupe(c, e, seg.sens)) { m.attente += dt; m.vit = 0; return 0; }
      m.attente = 0; if (m.u === 0) m.u = 1e-4;
      if (m.file >= 0 && m.file < 1.2 && quelquUnDevant(c, m)) { m.file += dt; m.vit = 0; return 0; }
      if (m.file > 0) m.file = m.file >= 1.2 ? -1.5 : Math.max(0, m.file - dt); else if (m.file < 0) m.file = Math.min(0, m.file + dt);
      const glisse = e.style === 'chute' && (seg.sens > 0 ? e.courbe(0).y > e.courbe(1).y : e.courbe(1).y > e.courbe(0).y);
      const k = { tube: .85, steps: .7, chute: glisse ? 2.2 : .6, saut: 1.4 }[e.style] || 1;
      m.u = Math.min(1, m.u + dt * v * k / e.longueur * (glisse ? .6 + m.u * 1.6 : 1));
      const u = seg.sens > 0 ? m.u : 1 - m.u;
      let q = e.courbe(u); const q2 = e.courbe(clamp(u + seg.sens * .02));
      const dx = q2.x - q.x, dz = q2.z - q.z;
      if (e.style === 'walk' || e.style === 'pont') {
        // chacun tient sa droite (croisement propre sur les corniches) ; jamais sous le terrain
        const l = Math.hypot(dx, dz) || 1, k = Math.min(.34, rayon(c) * 1.02) * (.6 + .4 * Math.min(1, Math.min(m.u, 1 - m.u) * e.longueur / .6));
        q = { x: q.x - dz / l * k, y: q.y, z: q.z + dx / l * k };
        const sq = solDe(decor, q.x, q.z); if (q.y < sq && q.y > sq - .8) q.y = sq;
      }
      if (dx * dx + dz * dz > 1e-6) m.cap = Math.atan2(-dz, dx);
      m.pente = Math.atan2(q2.y - q.y, Math.hypot(dx, dz) || 1e-3);
      let saut = 0;
      if (e.style === 'steps') saut = Math.abs(Math.sin(m.u * Math.PI * Math.max(3, Math.round(e.longueur * 3)))) * .14;
      if (e.style === 'saut') saut = Math.sin(m.u * Math.PI) * Math.min(1.4, .4 + e.longueur * .25);
      let px = q.x - c.x, pz = q.z - c.z, py = q.y + saut - (c._yb ?? q.y); const pl = Math.hypot(px, pz), pm = Math.max(1.9, v * k * (glisse ? 2.6 : 1.5)) * dt;
      // en retard sur le chemin (on a été poussé, on en était loin) : on le rattrape sans sauter d'image
      const retard = (pl > .3 || Math.abs(py) > .3) && (m.bloque || 0) < 2;
      m.bloque = retard ? (m.bloque || 0) + dt : Math.max(0, (m.bloque || 0) - dt * 2);
      if (pl > pm) { px *= pm / pl; pz *= pm / pl; } py = clamp(py, -pm * 1.3, pm * 1.3);
      if (retard) { m.u = Math.max(0, m.u - dt * v * k / e.longueur * .7); }
      const vx = px / Math.max(dt, 1e-3), vz = pz / Math.max(dt, 1e-3);
      c.x += px; c.z += pz; c._yb = (c._yb ?? q.y) + py;
      m.style = e.style; m.glisse = glisse;
      if (m.u >= 1 && !retard) { m.segs.shift(); m.u = 0; m.impact = Math.max(m.impact, e.style === 'saut' || glisse ? .5 : .2); m.style = null; }
      return Math.hypot(vx, vz);
    }
    // marche, cel, entrer, sortir : vers le but, en contournant les voisines et les rochers
    const p = seg.p;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
    const dernier = m.segs.length === 1;
    const r = rayon(c);
    let fin = dernier ? m.proche : .4 + r * .4;   // un point de passage n'a pas besoin d'être atteint au millimètre (on s'y bouscule)
    // quelqu'un est déjà posé sur le but : on s'arrête à côté
    const ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0;
    const nav = decor ? navigation(decor) : null;
    let [ax, az, frein, fin2] = contourner(c, m, ux, uz, p, dernier, fin); fin = fin2;
    if (nav && seg.t === 'marche') for (const o of nav.obstacles) {
      const ox = o.x - c.x, oz = o.z - c.z, od = Math.hypot(ox, oz), lim = o.r + r;
      if (od > lim + .8 || od < 1e-4) continue;
      if (dernier && Math.hypot(o.x - p.x, o.z - p.z) < lim) fin = Math.max(fin, lim - Math.hypot(o.x - p.x, o.z - p.z) + .15);
      const devant = (ox * ux + oz * uz) / od;
      if (devant < .1 || od > d + o.r) continue;
      let cote = ux * oz - uz * ox; cote = Math.abs(cote) < .05 ? m.cote : cote > 0 ? -1 : 1;
      if (solDe(decor, o.x - uz * cote * lim, o.z + ux * cote * lim) > (c._yb ?? c.y) + .4) cote = -cote;   // pas du côté de la falaise
      const k = clamp((lim + .8 - od) / .8) * devant * 1.2;
      ax += -uz * cote * k; az += ux * cote * k;
    }
    if (d <= Math.max(fin, .04)) {
      if (seg.t === 'entrer') m.dans = seg.cel.id;
      if (seg.t === 'sortir') m.dans = null;
      if (seg.t === 'cel' || seg.t === 'entrer') { c._yb = (c._yb ?? p.y) + clamp(p.y - (c._yb ?? p.y), -.17, .17); m.yCible = p.y; }
      m.appui = { x: c.x, y: seg.t === 'cel' || seg.t === 'entrer' ? p.y : c._yb ?? c.y, z: c.z };
      m.segs.shift();
      if (!m.segs.length) m.arrive = true;
      return 0;
    }
    if (m.detour > 0) { m.detour -= dt; ax += -uz * m.cote * 1.6; az += ux * m.cote * 1.6; }
    const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    const vise = Math.min(v, d * 3 + .2) * frein;
    m.vit = damp(m.vit, vise, 6, dt);
    const s = Math.min(d, m.vit * dt);
    if (seg.t === 'marche') [c.x, c.z] = sansMur(decor, c, c.x + ax * s, c.z + az * s, p.y); else { c.x += ax * s; c.z += az * s; }
    m.cap = Math.atan2(-az, ax);
    if (seg.t === 'marche' || (seg.t === 'cel' && m.dans == null && Math.abs(p.y - solDe(decor, p.x, p.z)) < .35)) { c._yb = surSol(c, m, solDe(decor, c.x, c.z), dt); m.dans = null; }
    else {
      const depart = seg.t === 'sortir' ? seg.cel.sol : null;
      const yv = depart != null ? mix(depart, p.y, clamp(1 - d / (seg.cel.rayon + .5))) : mix(c._yb ?? p.y, p.y, clamp(s / Math.max(d, 1e-3)));
      const y0 = c._yb ?? yv; c._yb = y0 + clamp(yv - y0, -3.5 * dt, 3.5 * dt);
      if (seg.t === 'entrer' && Math.abs(c._yb - p.y) < .2) m.dans = seg.cel.id;
    }
    m.pente = 0;
    // on n'avance plus ? un pas de côté, puis on passe au point suivant, puis on renonce (filet)
    if (!m.repere || Math.hypot(c.x - m.repere.x, c.z - m.repere.z) > .3) { m.repere = { x: c.x, z: c.z }; m.stagne = 0; if (m.coince) m.coince -= .5; }
    else if ((m.stagne += dt) > 1.2) {
      m.stagne = 0; m.coince++; m.cote = -m.cote; m.detour = .7; stats.coinces++;
      if (dernier && d < .9 + r) { m.segs.length = 0; m.arrive = true; }
      else if (m.coince >= 3 && !dernier && d < 1.6) { m.segs.shift(); m.coince = 0; }
      else if (m.coince >= 4) { m.segs.length = 0; m.arrive = true; stats.filet++; }
    }
    return m.vit;
  }
  // Sur le terrain : on le suit ; si l'on était plus haut (rocher, corniche), on en tombe au lieu d'y être projeté.
  function surSol(c, m, sol, dt) {
    const y = c._yb ?? sol;
    if (sol - y > 1.2) return y;   // une falaise, un logis creusé dedans : on ne grimpe pas
    if (m.dy > 0) { m.dy = Math.max(.001, m.dy + y - sol); return sol; }   // en l'air : le sol change, pas la hauteur
    if (y > sol + .22 && m.vy === 0) { m.dy = y - sol; return sol; }
    if (y < sol - .3) return y + Math.min(sol - y, 4 * dt);
    return sol;
  }

  // ---------- un pas pour une créature ----------
  function avancer(c, dt, monde, decor, index) {
    const m = M(c);
    if (m.decor !== decor) {
      // premier pas dans ce décor : est-on dans un logis ?
      if (m.dans == null) { const cel = logisDe(c, decor, navigation(decor)); if (cel) m.dans = cel.id; }
    }
    m.decor = decor;
    if (!c.ressort || c.ressort.length !== 3) c.ressort = [0, 0, 0];
    if (!(c.formes instanceof Float32Array)) { const f = new Float32Array(12); if (c.formes) for (let i = 0; i < 12; i++) f[i] = +c.formes[i] || 0; else f[0] = 1; c.formes = f; }
    let vitesse = 0;
    const x0 = c.x, z0 = c.z;
    if (m.dans != null && !(m.segs[0] && (m.segs[0].t === 'entrer' || m.segs[0].t === 'sortir'))) { const cel = cellulePar(navigation(decor), m.dans); if (cel && (Math.hypot(c.x - cel.centre.x, c.z - cel.centre.z) > cel.rayon + .8 || Math.abs((c._yb ?? c.y) - cel.sol) > 1.5)) m.dans = null; }
    if (m.porte) {
      const p = index.get(m.porte);
      if (!p || p._absent) m.porte = null;
      else { c.x = p.x - Math.cos(p.lacet) * .05; c.z = p.z + Math.sin(p.lacet) * .05; c._yb = p.y + .42 * p.taille * (1 - p.formes[IDX.galette] * .4); m.cap = p.lacet; m.dans = p._m ? p._m.dans : null; m.dy = 0; m.vy = 0; vitesse = p._m ? p._m.vit : 0; }
    } else if (m.tenu) {
      const t = m.cible || m.tenu;
      const k = 1 - Math.exp(-8 * dt); let ex = (t.x - c.x) * k, ez = (t.z - c.z) * k; const el = Math.hypot(ex, ez), em = VTENU * dt;
      if (el > em) { ex *= em / el; ez *= em / el; }
      const loin = Math.hypot(t.x - c.x, t.z - c.z);
      m.enGuide = loin > .45;
      if (m.enGuide && el > 1e-5) {   // loin de sa place : on y va en contournant les autres
        let [ax, az] = contourner(c, m, (t.x - c.x) / loin, (t.z - c.z) / loin, t, false, 0); const al = Math.hypot(ax, az) || 1, pas = Math.min(el, em);
        ex = ax / al * pas; ez = az / al * pas;
      }
      c.x += ex; c.z += ez; const y0 = c._yb ?? t.y; c._yb = y0 + clamp((t.y - y0) * k, -5 * dt, 5 * dt);
      m.appui = { x: t.x, y: t.y, z: t.z };
      if (t.lacet == null && m.tenu.lacet != null) m.cap = m.tenu.lacet;
      if (t.lacet != null) m.cap = t.lacet;
      vitesse = Math.hypot(c.x - x0, c.z - z0) / Math.max(dt, 1e-3);
    } else if (m.segs.length) {
      m.enGuide = false; m.yCible = null;
      vitesse = suivre(c, m, dt, decor);
    } else {
      m.enGuide = false;
      m.vit = damp(m.vit, 0, 6, dt);
      if (c._yb == null) c._yb = m.dans != null ? c.y : solDe(decor, c.x, c.z);
      if (m.yCible != null) { c._yb += clamp(m.yCible - c._yb, -4 * dt, 4 * dt); if (Math.abs(m.yCible - c._yb) < .01) m.yCible = null; }
      if (m.dans == null && !m.libre && !(m.dy > 0)) {
        const sol = solDe(decor, c.x, c.z), a = m.appui;
        if (a && a.y > sol + .15 && Math.hypot(c.x - a.x, c.z - a.z) < .9 && Math.abs(a.y - c._yb) < .4) c._yb += clamp(a.y - c._yb, -4 * dt, 4 * dt);
        else c._yb = surSol(c, m, sol, dt);
      }
    }
    // saut balistique (au-dessus du support)
    if (m.vy !== 0 || m.dy > 0) {
      m.dy += m.vy * dt; m.vy -= G * dt;
      if (m.libre) { c.x += m.vx * dt; c.z += m.vz * dt; m.libre -= dt; if (m.dans == null && !m.porte) { const y0 = c._yb ?? c.y; c._yb = y0 + clamp(solDe(decor, c.x, c.z) - y0, -5 * dt, 5 * dt); } }
      if (m.dy <= 0) {
        const choc = clamp(-m.vy / 7.8);
        m.dy = 0; m.vy = 0; m.libre = 0; m.vx = m.vz = 0;
        if (choc > .08) { m.impact = Math.max(m.impact, choc); c._atterri = choc; }
      }
    }
    c.y = (c._yb ?? c.y) + m.dy;
    // bornes du village (au sol seulement)
    const b = decor && decor.bornes;
    if (b && m.dans == null && !m.porte && !m.tenu && !m.segs.length && Math.abs(c.y - m.dy - solDe(decor, c.x, c.z)) < .4) {
      // flânerie seulement, et en douceur : un chemin peut mener loin hors des bornes (porte, départ en voyage)
      const hx = clamp(c.x, b.x0, b.x1) - c.x, hz = clamp(c.z, b.z0, b.z1) - c.z;
      if (Math.abs(hx) < .6 && Math.abs(hz) < .6) { c.x += clamp(hx, -dt, dt); c.z += clamp(hz, -dt, dt); }
    }
    c.dans = m.dans;
    // orientation
    if (m.cap != null && (vitesse > .05 || m.tenu || m.porte)) c.lacet += wrap(m.cap - c.lacet) * (1 - Math.exp(-dt * (m.dy > .05 ? 3.5 : 6)));
    // ressort : écrasement à la réception, balancement selon l'accélération
    const ax = (c.x - x0) / Math.max(dt, 1e-3) - (m.vxPrec || 0), az = (c.z - z0) / Math.max(dt, 1e-3) - (m.vzPrec || 0);
    m.vxPrec = (c.x - x0) / Math.max(dt, 1e-3); m.vzPrec = (c.z - z0) / Math.max(dt, 1e-3);
    const r = c.ressort, rv = m.rv;
    if (m.impact > .01) { rv[0] -= m.impact * 3.2; m.impact = 0; }
    rv[0] += (-70 * r[0] - 7 * rv[0]) * dt;
    rv[1] += (-55 * r[1] - 6 * rv[1] - clamp(ax, -8, 8) * .9) * dt;
    rv[2] += (-55 * r[2] - 6 * rv[2] - clamp(az, -8, 8) * .9) * dt;
    for (let k = 0; k < 3; k++) { r[k] = clamp(r[k] + rv[k] * dt, -.6, .6); }
    m.vitesse = vitesse;
    // allure : petits bonds en marchant (rien quand on est porté ou tenu)
    m.pas += dt * (2 + vitesse * 6);
    const trot = !m.porte && !m.tenu && m.style == null && vitesse > .2 ? Math.abs(Math.sin(m.pas)) * Math.min(.06, vitesse * .04) * (c.stade === 'juvenile' ? 1.6 : 1) : 0;
    c.y += trot * c.taille;
    c.tangage = damp(c.tangage || 0, clamp(-(m.pente || 0) * .6 + Math.sin(m.pas) * Math.min(.12, vitesse * .05), -.6, .6), 8, dt);
    c.roulis = damp(c.roulis || 0, clamp(Math.cos(m.pas) * Math.min(.16, vitesse * .06) + (m.style === 'chute' ? .15 : 0), -.5, .5), 8, dt);
    formes(c, m, dt, vitesse);
  }

  // Mélange des formes voulues (esprit) et des formes de locomotion.
  const CIBLE = new Float32Array(12);
  function formes(c, m, dt, vitesse) {
    CIBLE.fill(0);
    const voulu = c._forme || null;
    if (voulu) for (const k in voulu) { const i = IDX[k]; if (i != null) CIBLE[i] = Math.max(CIBLE[i], clamp(voulu[k])); }
    if (m.style === 'tube') CIBLE[IDX.goutte] = Math.max(CIBLE[IDX.goutte], .7);
    else if (m.style === 'chute' && m.glisse) CIBLE[IDX.galette] = Math.max(CIBLE[IDX.galette], .5);
    else if (vitesse > 1.2) CIBLE[IDX.goutte] = Math.max(CIBLE[IDX.goutte], clamp((vitesse - 1.2) * .5, 0, .55));
    if (c.dort) CIBLE[IDX.galette] = Math.max(CIBLE[IDX.galette], .75);
    if (c.mitose) CIBLE[IDX.bourgeon] = clamp(c.mitose.progres || 0);
    let somme = 0; for (let i = 1; i < 12; i++) somme += CIBLE[i];
    if (somme > 1) for (let i = 1; i < 12; i++) CIBLE[i] /= somme;
    CIBLE[0] = Math.max(0, 1 - Math.min(1, somme));
    const f = c.formes;
    for (let i = 0; i < 12; i++) f[i] = damp(f[i], CIBLE[i], i === 11 ? 12 : 4.5, dt);
  }

  // Les places que les scènes assignent (festin, veillée, rites) sont desserrées : deux corps n'y tiennent pas l'un dans l'autre.
  function placesAssignees(monde, decor) {
    const L = [];
    for (const c of monde.creatures) {
      const m = c._m; if (!m) continue; m.cible = null;
      if (seMele(c) || c._jeu) continue;
      const t = c.taille || 1;
      if (m.tenu && !(c._tenue > 0)) L.push({ m, x: m.tenu.x, y: m.tenu.y, z: m.tenu.z, r: m.r || rayon(c), p: t * t * t, pose: false });
      else if (!m.segs.length) L.push({ m, x: c.x, y: c.y, z: c.z, r: m.r || rayon(c), p: 1e6, pose: true });
    }
    if (!L.some((A) => !A.pose)) return;
    const obst = decor ? navigation(decor).obstacles : [];
    // chacun ne regarde que les obstacles proches, à sa hauteur (calculés une fois)
    for (const A of L) if (!A.pose) A.obst = obst.filter((o) => Math.hypot(A.x - o.x, A.z - o.z) < o.r + A.r + 1.2 && Math.abs(A.y - (o.sol ?? (o.sol = solDe(decor, o.x, o.z)))) <= .4);
    for (let it = 0; it < 30; it++) {
      let pire = 0;
      for (let i = 0; i < L.length; i++) {
        const A = L[i];
        for (let j = i + 1; j < L.length; j++) {
          const B = L[j]; if ((A.pose && B.pose) || Math.abs(A.y - B.y) > .45) continue;
          const min = (A.r + B.r) * 1.02; let dx = A.x - B.x, dz = A.z - B.z, d = Math.hypot(dx, dz); if (d >= min) continue;
          if (d < .01) { dx = Math.cos(i * 2.4 + j); dz = Math.sin(i * 2.4 + j); d = 1; }
          const q = (min - Math.hypot(A.x - B.x, A.z - B.z)) / d, pa = B.p / (A.p + B.p);
          A.x += dx * q * pa; A.z += dz * q * pa; B.x -= dx * q * (1 - pa); B.z -= dz * q * (1 - pa); pire = Math.max(pire, q * d);
        }
        if (!A.pose) for (const o of A.obst) { const dx = A.x - o.x, dz = A.z - o.z, d = Math.hypot(dx, dz), lim = o.r + A.r * .85; if (d < lim && d > 1e-4) { A.x = o.x + dx / d * lim; A.z = o.z + dz / d * lim; } }
      }
      if (pire < .01) break;
    }
    for (const A of L) if (!A.pose && (A.x !== A.m.tenu.x || A.z !== A.m.tenu.z)) A.m.cible = { x: A.x, y: A.m.tenu.y, z: A.z, lacet: A.m.tenu.lacet };
  }

  // ---------- collisions et contacts ----------
  // Le scénario (chemins, arêtes, agrès, rites) donne une position « logique » ; les corps affichés en sont écartés juste
  // assez pour ne jamais se traverser (au pire un recouvrement d'un dixième du plus petit rayon). Une créature libre garde
  // l'écart (elle a simplement été poussée) ; les autres (sur une arête, tenue) gardent leur chemin : l'écart est à part,
  // retiré avant le pas suivant (restaurer) puis recalculé.
  function rayon(c) {
    if (RF.corps && typeof RF.corps.rayonHorizontal === 'function' && !RF.corps._bouchon) { try { const r = RF.corps.rayonHorizontal(c); if (r > 0) return r; } catch (e) { /* repli */ } }
    return .25 * (c.taille || 1);
  }
  // fusion et mitose : les corps DOIVENT se mêler ; un petit porté est sur le dos de son parent
  const seMele = (c) => !!(c._absent || c.morph || c.fusionEnCours || c.mitose || (c._m && c._m.porte));
  const ECART_MAX = .6, PAS_MAX = .17, VTENU = 2.3;
  const hauteurDe = (c) => (RF.corps && RF.corps.demiHauteur ? 2 * RF.corps.demiHauteur(c) : .46 * (c.taille || 1));
  function collisions(monde, dt) {
    const L = [];
    for (const c of monde.creatures) {
      c.contacts = c.contacts || []; c.contacts.length = 0;   // le sol est ajouté d'office par le rendu ; ici les voisines qui touchent
      if (c._jeu) continue;   // en jeu : la physique des agrès s'en charge
      if (seMele(c)) continue;
      const m = M(c);
      const seg = m.segs[0];
      const nav = m.decor ? navigation(m.decor) : null;
      const passe = seg && (seg.t === 'sortir' || seg.t === 'entrer');   // on franchit la porte
      const cel = m.dans != null && nav && !passe && !m.tenu ? cellulePar(nav, m.dans) : null;
      // le rayon qui compte suit la forme, sans les frémissements d'une image à l'autre (sinon les voisines tremblent)
      const r0 = rayon(c); m.r = m.r == null || r0 >= m.r ? r0 : Math.max(r0, m.r - dt * .08);
      const r = m.r;
      const auSol = m.dans == null && !(seg && seg.t === 'arete' && seg.e.style !== 'walk') && nav && nav.obstacles.length && (c._yb ?? c.y) - solDe(m.decor, c.x, c.z) < .45;
      // une créature tenue par le doigt (esprit « pose ») ne bouge presque pas ; les autres : le poids va comme la taille au cube
      const t = c.taille || 1, poids = c._tenue > 0 ? 40 : t * t * t * (seg && seg.t === 'arete' && ETROIT[seg.e.style] ? 6 : 1);
      const obst = auSol ? nav.obstacles.filter((o) => Math.hypot(c.x - o.x, c.z - o.z) < o.r + r + .8) : null;
      L.push({ c, m, r, h: hauteurDe(c), cel, obst, lx: c.x, lz: c.z, x: c.x, z: c.z, y: c.y, poids });
    }
    const paires = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], B = L[j];
      if (Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) <= .05 * Math.min(A.h, B.h)) continue;   // l'une au-dessus de l'autre
      const rr = A.r + B.r;
      if (Math.hypot(A.lx - B.lx, A.lz - B.lz) > rr + 2 * ECART_MAX) continue;
      // blotties l'une contre l'autre : on se serre un peu
      const serres = A.c._blotti && B.c._blotti ? .86 : .99;
      paires.push([A, B, rr * serres]);
    }
    for (let it = 0; it < 120; it++) {
      // les dernières passes font passer la non-traversée avant les parois du logis
      const serre = it < 50;
      let pire = 0;
      for (const [A, B, min] of paires) {
        const dx = A.x - B.x, dz = A.z - B.z, d = Math.hypot(dx, dz);
        if (d >= min) continue;
        const manque = min - d; if (manque < .006) continue; if (manque > pire) pire = manque;
        let nx, nz;
        if (d < .01) { const a = (((hashId(A.c.id) ^ hashId(B.c.id)) >>> 0) % 628) / 100; nx = Math.cos(a); nz = Math.sin(a); } else { nx = dx / d; nz = dz / d; }
        const q = manque + .0015, pa = B.poids / (A.poids + B.poids);
        A.x += nx * q * pa; A.z += nz * q * pa; B.x -= nx * q * (1 - pa); B.z -= nz * q * (1 - pa);
      }
      for (const A of L) {
        if (A.obst) for (const ob of A.obst) { const dx = A.x - ob.x, dz = A.z - ob.z, d = Math.hypot(dx, dz), lim = ob.r + A.r * .85; if (d < lim && d > 1e-4) { A.x = ob.x + dx / d * lim; A.z = ob.z + dz / d * lim; pire = Math.max(pire, (lim - d) * .5); } }
        if (A.cel) { const dx = A.x - A.cel.centre.x, dz = A.z - A.cel.centre.z, d = Math.hypot(dx, dz), lim = Math.max(.2, A.cel.rayon - A.r * .5) + (serre ? 0 : A.r * 2); if (d > lim) { A.x = A.cel.centre.x + dx / d * lim; A.z = A.cel.centre.z + dz / d * lim; } }
      }
      if (pire < .004) break;
    }
    // on s'écarte en douceur : jamais plus de PAS_MAX d'une image à l'autre
    const pm = Math.min(.3, PAS_MAX * Math.max(1, dt * 30));
    for (const A of L) {
      const c = A.c, m = A.m;
      let ex = A.x - A.lx, ez = A.z - A.lz; const n = Math.hypot(ex, ez);
      if (n < 1e-6) continue;
      if (n > pm) { ex *= pm / n; ez *= pm / n; }
      if (m.decor && m.dans == null && !(m.segs[0] && m.segs[0].t !== 'marche')) [c.x, c.z] = sansMur(m.decor, c, A.lx + ex, A.lz + ez, null);
      else { c.x = A.lx + ex; c.z = A.lz + ez; }
    }
    // plans de contact (contrat de rf-corps : n·p + d = 0, n vers la créature)
    for (const [A, B] of paires) {
      const a = A.c, b = B.c, dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), rr = A.r + B.r;
      if (d >= rr * 1.02 || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, k = B.r / rr, px = b.x + nx * rr * k, pz = b.z + nz * rr * k;
      if (a.contacts.length < 3) a.contacts.push([nx, 0, nz, -(nx * px + nz * pz)]);
      if (b.contacts.length < 3) b.contacts.push([-nx, 0, -nz, nx * px + nz * pz]);
    }
  }

  // ---------- fruits portés (réservoir du décor, s'il en a un) ----------
  function fruitPorte(c, decor) {
    const F = decor && decor.fruits;
    if (!F || typeof F.ajouter !== 'function') return;
    try {
      if (c.porte && c._fruitI == null && !c._absent) c._fruitI = F.ajouter(c.porte.fruit, c.x, c.y, c.z);
      if (c._fruitI != null && (!c.porte || c._absent)) { F.retirer(c._fruitI); c._fruitI = null; }
      if (c._fruitI != null) F.placer(c._fruitI, c.x, c.y + .5 * (c.taille || 1), c.z, c.lacet);
    } catch (e) { c._fruitI = null; }
  }

  // ---------- pas commun ----------
  let indexCache = new Map();
  function pas(dt, monde, decor) {
    if (!monde || !monde.creatures) return;
    dt = Math.min(dt, .25);
    const n = Math.max(1, Math.ceil(dt / (RF.mouvement.reglages.pas || 1 / 30)));
    const h = dt / n;
    indexCache.clear();
    for (const c of monde.creatures) indexCache.set(c.id, c);
    FOULE = monde.creatures;
    for (let k = 0; k < n; k++) {
      placesAssignees(monde, decor);
      // les porteurs d'abord, pour que les petits portés suivent sans retard
      for (const c of monde.creatures) if (!c._absent && !c._jeu && !(c._m && c._m.porte)) avancer(c, h, monde, decor, indexCache);
      for (const c of monde.creatures) if (!c._absent && !c._jeu && c._m && c._m.porte) avancer(c, h, monde, decor, indexCache);
      collisions(monde, h);
    }
    if (RF.agres) RF.agres.pas(dt, monde, decor);
    for (const c of monde.creatures) if (c.porte || c._fruitI != null) fruitPorte(c, decor);
  }

  // La forme d'une créature conduite par la physique des agrès (mêmes mélanges, même douceur).
  function habiller(c, dt) {
    const m = M(c);
    if (!(c.formes instanceof Float32Array)) return;
    m.style = null; m.vitesse = 0; m.vit = 0;
    formes(c, m, dt, 0);
    c.ressort[0] = damp(c.ressort[0], 0, 5, dt); c.ressort[1] = damp(c.ressort[1], 0, 6, dt); c.ressort[2] = damp(c.ressort[2], 0, 6, dt);
    c.contacts = c.contacts || []; c.contacts.length = 0;
  }

  RF.mouvement = {
    reglages: { pas: 1 / 30 },   // pas interne maximal (un banc sans tête peut l'allonger)
    pas, aller: (c, but, opts, decor) => aller(c, but, opts, decor),
    arrive: (c) => M(c).arrive && !M(c).segs.length,
    arreter, sauter, tenir, porter, lacher, navigation, cellulePar, rayon, stats, habiller,
    enVol: (c) => M(c).dy > .02,
    dans: (c) => M(c).dans,
    vitesse: (c) => M(c).vitesse || 0,
    sol: solDe, P3,
  };
})();
