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

  // ---------- état de marche ----------
  function M(c) {
    if (!c._m) c._m = { segs: [], arrive: true, vy: 0, dy: 0, vx: 0, vz: 0, tenu: null, porte: null, dans: c.dans ?? null, style: null, u: 0, pas: 0, impact: 0, vit: 0, tps: 0, rv: [0, 0, 0] };
    return c._m;
  }
  function vitesseDe(c) {
    const t = c.traits || {};
    const base = c.stade === 'juvenile' ? 1.55 : c.stade === 'ancien' ? .95 : 1.3;
    return base * (.8 + (t.energie ?? .5) * .45) * (c.fusion ? .85 : 1) * (c.dort ? 0 : 1);
  }
  // Où suis-je ? 'cellule' (dans une niche ou un terrier), 'sol', ou 'nav' (sur un point du graphe en hauteur).
  function ancrage(c, decor, nav) {
    const m = M(c);
    if (m.dans != null) { const cel = cellulePar(nav, m.dans); if (cel) return { type: 'cellule', cel }; m.dans = null; }
    const sol = solDe(decor, c.x, c.z);
    if (!nav || !nav.points.length || c.y - sol < .35) return { type: 'sol' };
    return { type: 'nav', i: plusProche(nav.points, c) };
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
    if (!celDest && nav && but && but.cellule == null) {
      // Un point libre à l'intérieur d'une cellule ? On y entre par sa porte.
      for (const cel of nav.commune ? nav.cellules.concat([nav.commune]) : nav.cellules) if (Math.abs(dest.y - cel.sol) < .6 && dist2(dest, cel.centre) < cel.rayon * cel.rayon && Math.abs(dest.y - solDe(decor, dest.x, dest.z)) > .2) { celDest = cel; break; }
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
    m.arrive = false; m.u = 0; m.but = dest;
    return true;
  }
  function hashId(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  function arreter(c) { const m = M(c); m.segs = []; m.arrive = true; m.tenu = null; }
  function sauter(c, h, vers) {
    const m = M(c);
    if (m.dy > .02 || m.tenu || m.porte) return false;
    m.vy = Math.sqrt(2 * G * Math.max(.05, h));
    if (vers) { const t = 2 * m.vy / G, dx = vers.x - c.x, dz = vers.z - c.z; m.vx = dx / t; m.vz = dz / t; m.libre = t; }
    c.ressort[0] -= .25;
    return true;
  }
  function tenir(c, p, lacet) { const m = M(c); m.tenu = { x: p.x, y: p.y, z: p.z, lacet }; m.segs = []; m.arrive = true; }
  function porter(petit, parent) { const m = M(petit); m.porte = parent.id; m.segs = []; m.arrive = true; m.tenu = null; }
  function lacher(petit) { const m = M(petit); m.porte = null; }

  // ---------- avance le long des segments ----------
  function suivre(c, m, dt, decor) {
    const seg = m.segs[0];
    if (!seg) { m.arrive = true; return 0; }
    const v = m.vMax || vitesseDe(c);
    if (seg.t === 'arete') {
      const e = seg.e;
      const glisse = e.style === 'chute' && (seg.sens > 0 ? e.courbe(0).y > e.courbe(1).y : e.courbe(1).y > e.courbe(0).y);
      const k = { tube: .85, steps: .7, chute: glisse ? 2.2 : .6, saut: 1.4 }[e.style] || 1;
      m.u = Math.min(1, m.u + dt * v * k / e.longueur * (glisse ? .6 + m.u * 1.6 : 1));
      const u = seg.sens > 0 ? m.u : 1 - m.u;
      const q = e.courbe(u), q2 = e.courbe(clamp(u + seg.sens * .02));
      const dx = q2.x - q.x, dz = q2.z - q.z;
      if (dx * dx + dz * dz > 1e-6) m.cap = Math.atan2(-dz, dx);
      m.pente = Math.atan2(q2.y - q.y, Math.hypot(dx, dz) || 1e-3);
      let saut = 0;
      if (e.style === 'steps') saut = Math.abs(Math.sin(m.u * Math.PI * Math.max(3, Math.round(e.longueur * 3)))) * .14;
      if (e.style === 'saut') saut = Math.sin(m.u * Math.PI) * Math.min(1.4, .4 + e.longueur * .25);
      const vx = (q.x - c.x) / Math.max(dt, 1e-3), vz = (q.z - c.z) / Math.max(dt, 1e-3);
      c.x = q.x; c.z = q.z; c._yb = q.y + saut;
      m.style = e.style; m.glisse = glisse;
      if (m.u >= 1) { m.segs.shift(); m.u = 0; m.impact = Math.max(m.impact, e.style === 'saut' || glisse ? .5 : .2); m.style = null; }
      return Math.hypot(vx, vz);
    }
    // marche, cel, entrer, sortir : ligne droite (au sol on suit le terrain, en cellule on glisse sur son plancher)
    const p = seg.p;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
    const fin = m.segs.length === 1 ? m.proche : .4;   // un point de passage n'a pas besoin d'être atteint au millimètre (on s'y bouscule)
    if (d <= Math.max(fin, .04)) {
      if (seg.t === 'entrer') m.dans = seg.cel.id;
      if (seg.t === 'sortir') m.dans = null;
      if (seg.t === 'cel' || seg.t === 'entrer') c._yb = p.y;
      m.segs.shift();
      if (!m.segs.length) m.arrive = true;
      return 0;
    }
    const vise = Math.min(v, d * 3 + .2);
    m.vit = damp(m.vit, vise, 6, dt);
    const s = Math.min(d, m.vit * dt);
    c.x += dx / d * s; c.z += dz / d * s;
    m.cap = Math.atan2(-dz, dx);
    if (seg.t === 'marche') { c._yb = solDe(decor, c.x, c.z); m.dans = null; }
    else {
      const depart = seg.t === 'sortir' ? seg.cel.sol : null;
      c._yb = depart != null ? mix(depart, p.y, clamp(1 - d / (seg.cel.rayon + .5))) : mix(c._yb ?? p.y, p.y, clamp(s / Math.max(d, 1e-3)));
      if (seg.t === 'entrer' && Math.abs(c._yb - p.y) < .2) m.dans = seg.cel.id;
    }
    m.pente = 0;
    return m.vit;
  }

  // ---------- un pas pour une créature ----------
  function avancer(c, dt, monde, decor, index) {
    const m = M(c);
    m.decor = decor;
    if (!c.ressort || c.ressort.length !== 3) c.ressort = [0, 0, 0];
    if (!(c.formes instanceof Float32Array)) { const f = new Float32Array(12); if (c.formes) for (let i = 0; i < 12; i++) f[i] = +c.formes[i] || 0; else f[0] = 1; c.formes = f; }
    let vitesse = 0;
    const x0 = c.x, z0 = c.z;
    if (m.porte) {
      const p = index.get(m.porte);
      if (!p || p._absent) m.porte = null;
      else { c.x = p.x - Math.cos(p.lacet) * .05; c.z = p.z + Math.sin(p.lacet) * .05; c._yb = p.y + .42 * p.taille * (1 - p.formes[IDX.galette] * .4); m.cap = p.lacet; m.dans = p._m ? p._m.dans : null; m.dy = 0; m.vy = 0; vitesse = p._m ? p._m.vit : 0; }
    } else if (m.tenu) {
      const t = m.tenu;
      c.x = damp(c.x, t.x, 8, dt); c.z = damp(c.z, t.z, 8, dt); c._yb = damp(c._yb ?? t.y, t.y, 8, dt);
      if (t.lacet != null) m.cap = t.lacet;
      vitesse = Math.hypot(c.x - x0, c.z - z0) / Math.max(dt, 1e-3);
    } else if (m.segs.length) {
      vitesse = suivre(c, m, dt, decor);
    } else {
      m.vit = damp(m.vit, 0, 6, dt);
      if (c._yb == null) c._yb = m.dans != null ? c.y : solDe(decor, c.x, c.z);
      if (m.dans == null && !m.libre) c._yb = solDe(decor, c.x, c.z);
    }
    // saut balistique (au-dessus du support)
    if (m.vy !== 0 || m.dy > 0) {
      m.dy += m.vy * dt; m.vy -= G * dt;
      if (m.libre) { c.x += m.vx * dt; c.z += m.vz * dt; m.libre -= dt; if (m.dans == null && !m.porte) c._yb = solDe(decor, c.x, c.z); }
      if (m.dy <= 0) {
        const choc = clamp(-m.vy / 7.8);
        m.dy = 0; m.vy = 0; m.libre = 0; m.vx = m.vz = 0;
        if (choc > .08) { m.impact = Math.max(m.impact, choc); c._atterri = choc; }
      }
    }
    c.y = (c._yb ?? c.y) + m.dy;
    // bornes du village (au sol seulement)
    const b = decor && decor.bornes;
    if (b && m.dans == null && !m.porte && !m.tenu && !m.segs.length && Math.abs(c.y - m.dy - solDe(decor, c.x, c.z)) < .4) { /* flânerie seulement : un chemin peut mener à une porte hors des bornes */ c.x = clamp(c.x, b.x0, b.x1); c.z = clamp(c.z, b.z0, b.z1); }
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

  // ---------- collisions et contacts ----------
  // Le scénario (chemins, arêtes, agrès, rites) donne une position « logique » ; les corps affichés en sont écartés juste
  // assez pour ne jamais se traverser (au pire un recouvrement d'un dixième du plus petit rayon). Une créature libre garde
  // l'écart (elle a simplement été poussée) ; les autres (sur une arête, tenue) gardent leur chemin : l'écart est à part,
  // retiré avant le pas suivant (restaurer) puis recalculé.
  function rayon(c) {
    if (RF.corps && typeof RF.corps.rayonHorizontal === 'function' && !RF.corps._bouchon) { try { const r = RF.corps.rayonHorizontal(c); if (r > 0) return Math.min(r, .6 * (c.taille || 1)); } catch (e) { /* repli */ } }
    return .25 * (c.taille || 1);
  }
  function restaurer(monde) {
    for (const c of monde.creatures) {
      const m = c._m; if (!m || !m.ecart) continue;
      const e = m.ecart;
      if (c.x === e.wx && c.z === e.wz) { c.x = e.lx; c.z = e.lz; }   // personne d'autre ne l'a déplacée entre-temps
      else { e.x = 0; e.z = 0; }
    }
  }
  // fusion et mitose : les corps DOIVENT se mêler ; un petit porté est sur le dos de son parent
  const seMele = (c) => !!(c._absent || c.morph || c.fusionEnCours || c.mitose || (c._m && c._m.porte));
  const ECART_MAX = 3, PAS_MAX = .9;
  function collisions(monde, dt) {
    const L = [];
    for (const c of monde.creatures) {
      c.contacts = c.contacts || []; c.contacts.length = 0;   // le sol est ajouté d'office par le rendu ; ici les voisines qui touchent
      if (seMele(c)) { const m = c._m; if (m) m.ecart = null; continue; }
      const m = M(c);
      const fixe = !!(m.tenu || (m.segs[0] && m.segs[0].t === 'arete'));
      const nav = m.decor ? navigation(m.decor) : null;
      const passe = m.segs[0] && (m.segs[0].t === 'sortir' || m.segs[0].t === 'entrer');   // on franchit la porte
      const cel = m.dans != null && nav && !passe && !m.tenu ? cellulePar(nav, m.dans) : null;
      const r = rayon(c);
      const auSol = !fixe && m.dans == null && nav && nav.obstacles.length && c.y - m.dy - solDe(m.decor, c.x, c.z) < .3;
      const lx = c.x, lz = c.z;
      const e = fixe && m.ecart ? m.ecart : { x: 0, z: 0 };
      // une créature tenue par le doigt (esprit « pose ») ne bouge presque pas : ce sont les autres qui cèdent
      const poids = c._tenue > 0 ? 12 : fixe ? 1.5 : (c.taille || 1);
      L.push({ c, m, r, fixe, cel, obst: auSol ? nav.obstacles : null, lx, lz, x: lx + e.x * .92, z: lz + e.z * .92, y: c.y - m.dy, ex: e.x, ez: e.z, poids });
    }
    const paires = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], B = L[j];
      if (Math.abs(A.y - B.y) > .45) continue;   // autre étage : on ne se gêne pas
      const rr = A.r + B.r;
      if (Math.hypot(A.lx - B.lx, A.lz - B.lz) > rr + 2 * ECART_MAX) continue;
      paires.push([A, B, rr - .08 * Math.min(A.r, B.r)]);
    }
    for (let it = 0; it < 160; it++) {
      // les dernières passes font passer la non-traversée avant les parois du logis
      const serre = it < 60;
      let pire = 0;
      for (const [A, B, min] of paires) {
        const dx = A.x - B.x, dz = A.z - B.z, d = Math.hypot(dx, dz);
        if (d >= min) continue;
        const manque = min - d; if (manque > pire) pire = manque;
        let nx, nz;
        if (d < .01) { const a = (((hashId(A.c.id) ^ hashId(B.c.id)) >>> 0) % 628) / 100; nx = Math.cos(a); nz = Math.sin(a); } else { nx = dx / d; nz = dz / d; }
        const q = manque * 1.02 + .001, pa = B.poids / (A.poids + B.poids);
        A.x += nx * q * pa; A.z += nz * q * pa; B.x -= nx * q * (1 - pa); B.z -= nz * q * (1 - pa);
      }
      for (const A of L) {
        if (A.obst) for (const ob of A.obst) { const dx = A.x - ob.x, dz = A.z - ob.z, d = Math.hypot(dx, dz), lim = ob.r + A.r * .8; if (d < lim && d > 1e-4) { A.x = ob.x + dx / d * lim; A.z = ob.z + dz / d * lim; } }
        if (A.cel) { const dx = A.x - A.cel.centre.x, dz = A.z - A.cel.centre.z, d = Math.hypot(dx, dz), lim = Math.max(.2, A.cel.rayon - A.r * .5) + (serre ? 0 : A.r * 2); if (d > lim) { A.x = A.cel.centre.x + dx / d * lim; A.z = A.cel.centre.z + dz / d * lim; } }
      }
      if (pire < .005) break;
    }
    for (const A of L) {
      const c = A.c, m = A.m;
      if (!A.fixe) { c.x = A.x; c.z = A.z; m.ecart = null; continue; }
      let ex = A.x - A.lx, ez = A.z - A.lz;
      const n = Math.hypot(ex, ez); if (n > ECART_MAX) { ex *= ECART_MAX / n; ez *= ECART_MAX / n; }
      const ddx = ex - A.ex, ddz = ez - A.ez, dn = Math.hypot(ddx, ddz); if (dn > PAS_MAX) { ex = A.ex + ddx * PAS_MAX / dn; ez = A.ez + ddz * PAS_MAX / dn; }
      if (Math.hypot(ex, ez) < .002) { c.x = A.lx; c.z = A.lz; m.ecart = null; continue; }
      c.x = A.lx + ex; c.z = A.lz + ez;
      m.ecart = { x: ex, z: ez, lx: A.lx, lz: A.lz, wx: c.x, wz: c.z };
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
    for (let k = 0; k < n; k++) {
      restaurer(monde);
      // les porteurs d'abord, pour que les petits portés suivent sans retard
      for (const c of monde.creatures) if (!c._absent && !(c._m && c._m.porte)) avancer(c, h, monde, decor, indexCache);
      for (const c of monde.creatures) if (!c._absent && c._m && c._m.porte) avancer(c, h, monde, decor, indexCache);
      collisions(monde, h);
    }
    for (const c of monde.creatures) if (c.porte || c._fruitI != null) fruitPorte(c, decor);
  }

  RF.mouvement = {
    reglages: { pas: 1 / 30 },   // pas interne maximal (un banc sans tête peut l'allonger)
    pas, aller: (c, but, opts, decor) => aller(c, but, opts, decor),
    arrive: (c) => M(c).arrive && !M(c).segs.length,
    arreter, sauter, tenir, porter, lacher, navigation, cellulePar, rayon,
    enVol: (c) => M(c).dy > .02,
    dans: (c) => M(c).dans,
    vitesse: (c) => M(c).vitesse || 0,
    sol: solDe, P3,
  };
})();
