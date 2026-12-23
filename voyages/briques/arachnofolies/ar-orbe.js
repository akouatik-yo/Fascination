// Arachnofolies — toile orbiculaire : validation des appuis (validateAnchors, autoFixAnchors, drawSupportOverlay),
// les 8 étapes (STAGES), le plan de la toile (planOrbWeb : cadre, rayons, moyeu, zone libre, spirales auxiliaire
// et de capture avec retours pendulaires ; architectures des songes), la suite d'actions (buildActions) et le
// chantier rembobinable qui l'exécute sur le réseau (WebBuilder).
// Dépend de : ar-outils.js, ar-physique.js.
'use strict';

// ---------- Anchor Support Validation ----------
function validateAnchors(world) {
  if (world.primaries.length < 2) return { ok: false, msg: 'Place deux appuis principaux sur deux tiges.' };
  const a0 = world.primaries[0], a1 = world.primaries[1];
  const p0 = world.getStem(a0.stemId).sample(a0.s);
  const p1 = world.getStem(a1.stemId).sample(a1.s);
  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  const span = Math.hypot(dx, dy);
  if (a0.stemId === a1.stemId && span < 170) {
    return { ok: false, msg: 'Les deux appuis principaux sont trop proches sur la même tige.' };
  }
  if (span < 135) {
    return { ok: false, msg: 'Portée du pont trop courte : écarte les deux appuis dorés ou les tiges.' };
  }
  if (Math.abs(dx) < 85) {
    return { ok: false, msg: 'Le premier pont est presque vertical : décale un appui latéralement.' };
  }
  const slope = Math.abs(dy) / (Math.abs(dx) + 1);
  if (slope > 1.05) {
    return { ok: false, msg: 'Pont trop pentu : rapproche un peu les hauteurs des deux appuis principaux.' };
  }
  const midY = (p0.y + p1.y) * 0.5;
  if (midY > 110) {
    return { ok: false, msg: 'Pont placé trop bas : remonte les appuis pour laisser de l’espace sous le moyeu.' };
  }
  return { ok: true, msg: 'Appuis valides — l’épeire adaptera le moyeu, les secteurs et son trajet.' };
}

function autoFixAnchors(world) {
  const sL = world.stems[0], sR = world.stems[1];
  world.primaries[0] = { stemId: sL.id, s: 0.78 };
  world.primaries[1] = { stemId: sR.id, s: 0.76 };
  sL.targetBendX = clamp(sL.targetBendX, -80, 40);
  sR.targetBendX = clamp(sR.targetBendX, -40, 80);
}
// ---------- Les 8 étapes naturalistes (Araneus diadematus) ----------
const STAGES = [
  { id: 0, name: '1. Premier pont', short: 'Premier pont · fil porté par l’air' },
  { id: 1, name: '2. Mise en tension & proto-moyeu', short: 'Tension du pont · descente en rappel' },
  { id: 2, name: '3. Appuis & cadre', short: 'Haubans & cadre périphérique' },
  { id: 3, name: '4. Rayons (aller-retour)', short: 'Pose des rayons · fil provisoire rembobiné' },
  { id: 4, name: '5. Moyeu & renfort', short: 'Cercle du moyeu · zone libre' },
  { id: 5, name: '6. Spirale auxiliaire', short: 'Spirale auxiliaire · vers l’extérieur' },
  { id: 6, name: '7. Spirale de capture', short: 'Spirale de capture · retrait de l’auxiliaire' },
  { id: 7, name: '8. Finition & affût', short: 'Toile achevée · affût tête en bas' },
];

// ---------- Espèces orbitèles (paramètres du plan, voir CONTRAT.md) ----------
// Valeurs d'après Foelix (Biology of Spiders), Zschokke (1993, 1996), Eberhard (Spider Webs, 2020) ; distances en
// unités toile (1 u ≈ 0,7 mm).
const ORBE = {
  DEFAUT: {
    nom: 'Épeire diadème', latin: 'Araneus diadematus',
    rayons: [25, 35], secondaires: true,
    toursCapture: [34, 46], espacement: [2.6, 6.2],
    asymetrie: 1.45,             // rapport (moyeu → cadre en bas) / (moyeu → cadre en haut)
    moyeu: { tours: 4, rayon: 17, trou: false },
    zoneLibre: 15, auxTours: 5,
    secteurLibre: null, filSignal: null,
    horizontale: false, inclinaison: 0,
    soieCapture: 'flagelliforme', stabilimentum: null,
    irregularite: 0.55, retours: true, arch: null,
    morpho: 'epeire', terrain: 'classic', teinteSoie: null,
    chantier: { vitesseCapture: 0.46 },
  },
  ESPECES: {},
  // Choisit l'espèce courante (clé ou objet partiel complété par DEFAUT) ; la reconstruction est à demander ensuite.
  choisir(e) {
    const def = typeof e === 'string' ? (this.ESPECES[e] || this.DEFAUT) : (e || this.DEFAUT);
    AR.espece = Object.assign({}, this.DEFAUT, def, {
      moyeu: Object.assign({}, this.DEFAUT.moyeu, def.moyeu || {}),
      chantier: Object.assign({}, this.DEFAUT.chantier, def.chantier || {}),
    });
    if (typeof ARAIGNEE !== 'undefined' && ARAIGNEE.appliquer) ARAIGNEE.appliquer(spider, AR.espece.morpho);
    return AR.espece;
  },
  courante() { return AR.espece || this.choisir('epeire'); },
};
ORBE.ESPECES = {
  epeire: ORBE.DEFAUT,
  argiope: {
    nom: 'Argiope frelon', latin: 'Argiope bruennichi',
    rayons: [30, 40], toursCapture: [30, 40], espacement: [2.4, 5.0], asymetrie: 1.2,
    moyeu: { tours: 5, rayon: 14, trou: false }, zoneLibre: 9, auxTours: 6,
    stabilimentum: 'zigzag', morpho: 'argiope', irregularite: 0.4,
  },
  zygielle: {
    nom: 'Zygielle des fenêtres', latin: 'Zygiella x-notata',
    rayons: [25, 35], toursCapture: [26, 38], espacement: [2.2, 4.8], asymetrie: 1.25,
    moyeu: { tours: 4, rayon: 13, trou: false }, zoneLibre: 12,
    secteurLibre: { angle: -Math.PI * 0.5 + 0.42, largeur: 0.62 }, filSignal: true,
    morpho: 'zygielle', irregularite: 0.45,
  },
  uloboride: {
    nom: 'Uloboride', latin: 'Uloborus plumipes',
    rayons: [15, 25], secondaires: false, toursCapture: [20, 30], espacement: [3.0, 5.5], asymetrie: 1.05,
    moyeu: { tours: 6, rayon: 16, trou: false }, zoneLibre: 8, horizontale: true, inclinaison: 1.2,
    soieCapture: 'cribellee', retours: false, morpho: 'uloboride', irregularite: 0.35, stabilimentum: 'lineaire',
    teinteSoie: [0.9, 0.95, 1.06],
  },
  nephile: {
    nom: 'Néphile dorée', latin: 'Trichonephila clavipes',
    rayons: [45, 60], toursCapture: [44, 60], espacement: [2.0, 4.4], asymetrie: 2.1,
    moyeu: { tours: 6, rayon: 16, trou: false }, zoneLibre: 10, teinteSoie: [1.0, 0.82, 0.38],
    morpho: 'nephile', irregularite: 0.5,
  },
};

// Distance (depuis le moyeu H) d'un point de rayon r à l'abscisse u de son brin
function orbePointRayon(plan, r, u) {
  const H = plan.hub;
  if (!r.secondary) return { x: lerp(H.x, r.fx, u), y: lerp(H.y, r.fy, u), z: lerp(H.z, r.fz, u) };
  return { x: lerp(r.jx, r.fx, u), y: lerp(r.jy, r.fy, u), z: lerp(r.jz, r.fz, u) };
}
// Bascule un plan calculé à plat : la toile devient presque horizontale, vue en légère plongée.
// inclinaison : angle (rad) entre le plan de la toile et le plan de l'image (π/2 = parfaitement horizontale).
function orbeBasculer(pl, inclinaison) {
  const c = Math.cos(inclinaison), s = Math.sin(inclinaison);
  const cy0 = pl.hub.y;
  const T = (o, kx = 'x', ky = 'y', kz = 'z') => {
    if (!o || o[kx] == null) return;
    const v = o[ky] - cy0;
    o[ky] = cy0 + v * c;
    o[kz] = (o[kz] || 0) + v * s * 0.55;
  };
  for (const a of pl.anchors) T(a);
  for (const f of pl.framePts) T(f);
  T(pl.protoHub);
  for (const r of pl.radii) { T(r, 'fx', 'fy', 'fz'); if (r.secondary) T(r, 'jx', 'jy', 'jz'); }
  if (pl.signal) T(pl.signal);
  T(pl.hub);
}

// Position et cap le long d'une polyligne de points 3D, à la fraction f de sa longueur
function orbeSuivreChemin(pts, f) {
  if (pts.length < 2) { const a = pts[0] || { x: 0, y: 0, z: 0 }; return { x: a.x, y: a.y, z: a.z || 0, ang: 0 }; }
  let L = 0;
  const ls = [];
  for (let i = 1; i < pts.length; i++) { const l = hypot3(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, (pts[i].z || 0) - (pts[i - 1].z || 0)); ls.push(l); L += l; }
  let d = f * L;
  for (let i = 0; i < ls.length; i++) {
    if (d <= ls[i] || i === ls.length - 1) {
      const a = pts[i], b = pts[i + 1], k = ls[i] > 1e-6 ? clamp(d / ls[i], 0, 1) : 1;
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z || 0, b.z || 0, k), ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    d -= ls[i];
  }
  const z = pts[pts.length - 1];
  return { x: z.x, y: z.y, z: z.z || 0, ang: 0 };
}

// Abscisse u sur le brin du rayon r pour une distance d au moyeu (null si le rayon n'existe pas à cette distance)
function orbeUDistance(plan, r, d) {
  if (!r.secondary) return d / r.len;
  const H = plan.hub;
  const ax = r.jx - H.x, ay = r.jy - H.y, bx = r.fx - r.jx, by = r.fy - r.jy;
  // |a + s b| = d
  const A = bx * bx + by * by, B = 2 * (ax * bx + ay * by), C = ax * ax + ay * ay - d * d;
  const disc = B * B - 4 * A * C;
  if (disc < 0 || A < 1e-6) return null;
  const s = (-B + Math.sqrt(disc)) / (2 * A);
  return s >= 0.03 && s <= 1 ? s : null;
}

function planOrbWeb(world) {
  const E = ORBE.courante();
  const rng = mulberry32(1307 + world.presetKey.charCodeAt(0) * 31 + (E.latin || '').length * 97);
  const irr = clamp(E.irregularite, 0, 1);
  // Appuis principaux triés de gauche à droite
  let pA = { ...world.primaries[0] }, pB = { ...world.primaries[1] };
  let wA = world.getStem(pA.stemId).sample(pA.s);
  let wB = world.getStem(pB.stemId).sample(pB.s);
  if (wA.x > wB.x) { [pA, pB] = [pB, pA]; [wA, wB] = [wB, wA]; }
  const rawAnchors = [
    { stemId: pA.stemId, s: pA.s, x: wA.x, y: wA.y, z: wA.z, primary: 0 },
    { stemId: pB.stemId, s: pB.s, x: wB.x, y: wB.y, z: wB.z, primary: 1 },
  ];
  for (const ex of world.extras) {
    const p = world.getStem(ex.stemId).sample(ex.s);
    if (rawAnchors.every(a => hypot2(a.x - p.x, a.y - p.y) > 48)) rawAnchors.push({ stemId: ex.stemId, s: ex.s, x: p.x, y: p.y, z: p.z, primary: -1 });
  }
  const bridgeMidY = (wA.y + wB.y) * 0.5;
  if (rawAnchors.filter(a => a.y > bridgeMidY + 130).length < 2) {
    const candidates = [];
    for (const st of world.stems) {
      for (const s of [0.22, 0.34, 0.50, 0.68]) {
        const p = st.sample(s);
        if (p.y > bridgeMidY + 145 && p.y < 330 && Math.abs(p.x) < 420 && rawAnchors.every(a => hypot2(a.x - p.x, a.y - p.y) > 95)) {
          candidates.push({ stemId: st.id, s, x: p.x, y: p.y, z: p.z, primary: -1 });
        }
      }
    }
    candidates.sort((a, b) => a.x - b.x);
    if (candidates.length) rawAnchors.push(candidates[0]);
    if (candidates.length > 1) rawAnchors.push(candidates[candidates.length - 1]);
  }
  if (rawAnchors.length < 4) {
    for (let k = 0; k < Math.min(2, world.stems.length); k++) {
      const st = world.stems[k];
      const p = st.sample(0.24);
      if (rawAnchors.every(a => hypot2(a.x - p.x, a.y - p.y) > 70)) rawAnchors.push({ stemId: st.id, s: 0.24, x: p.x, y: p.y, z: p.z, primary: -1 });
    }
  }
  // Toile horizontale (uloboride) : le plan est calculé à plat, sur des amarres en anneau (rameaux, fils
  // tendus dans une serre ou un grenier), puis basculé dans l'espace et vu en légère plongée (orbeBasculer).
  if (E.horizontale) {
    rawAnchors.length = 0;
    const n = 6, R0 = 235, cy0 = -20;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.5 - Math.PI / n + (i / n) * TAU + (rng() - 0.5) * 0.25;
      const rr = R0 * (0.9 + rng() * 0.25);
      rawAnchors.push({ stemId: -1, s: 0, fixe: true, x: Math.cos(a) * rr * 1.15, y: cy0 + Math.sin(a) * rr, z: 0, primary: i === 0 ? 0 : (i === 1 ? 1 : -1) });
    }
  }
  let hull = convexHull2D(rawAnchors);
  if (hull.length < 3) hull = rawAnchors.slice();
  if (hull.length > 7) hull = hull.filter((a, i) => a.primary >= 0 || i % 2 === 0);
  let cx = 0, cy = 0, cz = 0, minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
  for (const a of hull) {
    cx += a.x; cy += a.y; cz += a.z;
    minY = Math.min(minY, a.y); maxY = Math.max(maxY, a.y); minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x);
  }
  cx /= hull.length; cy /= hull.length; cz /= hull.length;
  const spanX = Math.max(120, maxX - minX), spanY = Math.max(140, maxY - minY);
  hull.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  const idxA = hull.findIndex(a => a.primary === 0);
  if (idxA > 0) hull = hull.slice(idxA).concat(hull.slice(0, idxA));
  const anchors = hull.map((a, i) => ({ ...a, idx: i }));

  // Moyeu provisoire au centre ; le cadre est rentré depuis les amarres (les haubans restent visibles)
  const hub = { x: cx + (rng() - 0.5) * spanX * 0.04, y: cy, z: cz };
  const framePts = anchors.map((a, i) => {
    const inset = a.primary >= 0 ? 0.80 : 0.83;
    return { idx: i, anchorIdx: i, x: lerp(cx, a.x, inset), y: lerp(cy, a.y, inset), z: lerp(cz, a.z, inset) };
  });
  // Moyeu décentré vers le haut : (distance au cadre en bas) = asymétrie × (distance en haut)
  for (let it = 0; it < 3; it++) {
    const up = rayPolyIntersect(hub.x, hub.y, 0, -1, framePts).t, dn = rayPolyIntersect(hub.x, hub.y, 0, 1, framePts).t;
    const top = hub.y - up, bot = hub.y + dn;
    hub.y = top + (bot - top) / (1 + E.asymetrie);
    const lf = rayPolyIntersect(hub.x, hub.y, -1, 0, framePts).t, rt = rayPolyIntersect(hub.x, hub.y, 1, 0, framePts).t;
    hub.x += (rt - lf) * 0.25;
  }
  const upT = rayPolyIntersect(hub.x, hub.y, 0, -1, framePts).t;
  if (upT < 60) hub.y += 60 - upT;
  const protoHub = { x: cx + (wA.x + wB.x - 2 * cx) * 0.25, y: Math.min(hub.y, cy - spanY * 0.18), z: cz };

  const isMagic = !!(E.arch || world.magicSpider);
  const mArch = E.arch || world.magicArch || 'rose';
  if (isMagic) hub.z += 15;

  // ---- Rayons primaires : densité angulaire un peu plus forte là où le cadre est loin ----
  const nTotal = isMagic ? 24 : Math.round(lerp(E.rayons[0], E.rayons[1], rng()));
  const nSec = (!isMagic && E.secondaires !== false) ? Math.round(nTotal * (0.16 + rng() * 0.08)) : 0;
  const nPrim = nTotal - nSec;
  const samples = 240;
  const cdf = [0];
  for (let i = 0; i < samples; i++) {
    const ang = -Math.PI + ((i + 0.5) / samples) * TAU;
    const hit = rayPolyIntersect(hub.x, hub.y, Math.cos(ang), Math.sin(ang), framePts);
    cdf.push(cdf[i] + Math.pow(clamp(hit.t, 45, 320), 0.42));
  }
  const totalCdf = cdf[samples];
  const mkRadius = (ang) => {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const hit = rayPolyIntersect(hub.x, hub.y, dx, dy, framePts);
    const fx = hub.x + dx * hit.t, fy = hub.y + dy * hit.t;
    const fa = framePts[hit.edgeIdx], fb = framePts[(hit.edgeIdx + 1) % framePts.length];
    const edgeL = hypot2(fb.x - fa.x, fb.y - fa.y) || 1;
    const edgeT = clamp(((fx - fa.x) * (fb.x - fa.x) + (fy - fa.y) * (fb.y - fa.y)) / (edgeL * edgeL), 0.04, 0.96);
    return { ang, dx, dy, len: hit.t, fx, fy, fz: lerp(fa.z, fb.z, edgeT), frameEdgeIdx: hit.edgeIdx, frameEdgeT: edgeT, secondary: false };
  };
  const prim = [];
  const off = rng();
  for (let i = 0; i < nPrim; i++) {
    const target = ((i + off + (rng() - 0.5) * 0.36 * (0.4 + irr)) / nPrim) * totalCdf;
    let lo = 0, hi = samples;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (cdf[m] < target % totalCdf) lo = m; else hi = m; }
    const frac = ((target % totalCdf) - cdf[lo]) / Math.max(1e-5, cdf[hi] - cdf[lo]);
    prim.push(mkRadius(-Math.PI + ((lo + frac) / samples) * TAU));
  }
  prim.sort((a, b) => a.ang - b.ang);

  // ---- Rayons secondaires : là où l'écart au cadre est le plus grand, un rayon naît sur le cadre et rejoint
  // un rayon voisin vers mi-longueur (jonction en Y) ----
  const secs = [];
  if (nSec > 0) {
    const gaps = prim.map((r, i) => {
      const r2 = prim[(i + 1) % nPrim];
      let da = r2.ang - r.ang; if (da <= 0) da += TAU;
      return { i, gap: da * Math.min(r.len, r2.len), da };
    }).sort((a, b) => b.gap - a.gap);
    for (let k = 0; k < Math.min(nSec, gaps.length); k++) {
      const g = gaps[k];
      const r = prim[g.i], r2 = prim[(g.i + 1) % nPrim];
      const mid = r.ang + g.da * (0.42 + rng() * 0.16);
      const s = mkRadius(mid);
      const parent = rng() < 0.5 ? r : r2;
      const ju = 0.40 + rng() * 0.22;
      s.secondary = true;
      s.parentRef = parent;
      s.ju = ju;
      s.jx = hub.x + parent.dx * parent.len * ju;
      s.jy = hub.y + parent.dy * parent.len * ju;
      s.jz = lerp(hub.z, parent.fz, ju);
      s.jd = parent.len * ju;
      s.len = hypot2(s.fx - hub.x, s.fy - hub.y);
      secs.push(s);
    }
  }
  const radii = prim.concat(secs).sort((a, b) => a.ang - b.ang);
  radii.forEach((r, i) => { r.idx = i; });
  for (const r of radii) if (r.secondary) r.parent = r.parentRef.idx;
  const numRadii = radii.length;
  const primIdx = radii.filter(r => !r.secondary).map(r => r.idx);

  const lensSorted = radii.filter(r => !r.secondary).map(r => r.len).sort((a, b) => a - b);
  const medLen = lensSorted[lensSorted.length >> 1];
  const minLen = lensSorted[0];
  const maxLen = lensSorted[lensSorted.length - 1];

  // ---- Moyeu : spirale serrée irrégulière de 3 à 6 tours (rayons primaires seulement) ----
  const rHub = Math.min(E.moyeu.rayon, minLen * 0.2);
  const hubTurns = E.moyeu.tours;
  const hubPts = [];
  const hubSteps = Math.round(primIdx.length * hubTurns);
  for (let i = 0; i <= hubSteps; i++) {
    const f = i / hubSteps;
    const ri = primIdx[i % primIdx.length];
    const d = lerp(4.5, rHub, f) * (1 + (rng() - 0.5) * 0.22 * (0.5 + irr));
    hubPts.push({ ri, u: clamp(d / radii[ri].len, 0.012, 0.3), d });
  }
  const rFree = rHub + E.zoneLibre;

  // ---- Spirale auxiliaire : sèche, large, vers l'extérieur ----
  const auxPts = [];
  const auxTurns = E.auxTours + 0.35;
  const allowedAt = (r, d) => {
    if (d > r.len * 0.93) return false;
    if (r.secondary) return d > r.jd + 3;
    return true;
  };
  {
    let seq = 0;
    const steps = Math.round(numRadii * auxTurns);
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const r = radii[i % numRadii];
      const d = lerp(rFree * 1.05, r.len * 0.86, Math.pow(f, 0.88));
      if (!allowedAt(r, d)) continue;
      const u = orbeUDistance({ hub }, r, d);
      if (u == null) continue;
      auxPts.push({ seq: seq++, ri: r.idx, u, d, turn: Math.floor(i / numRadii) });
    }
  }

  // ---- Spirale de capture ----
  // Niveau L(d) = nombre d'espacements entre la zone libre et la distance d ; l'espacement croît vers l'extérieur
  // et diminue un peu vers le bas. Le rayon le plus profond porte `tours` niveaux ; les rayons plus courts en portent
  // moins : la différence est comblée par les retours pendulaires (Zschokke 1993).
  const capPts = [];
  const sigilSegs = [];
  const turnsTarget = Math.round(lerp(E.toursCapture[0], E.toursCapture[1], rng()));
  const angFactor = (ang) => 1 - 0.10 * Math.max(0, Math.sin(ang));
  const dOut = (r) => r.len - Math.max(5, r.len * 0.045);
  const maxOut = Math.max(...radii.map(dOut));
  const NT = 400;
  const G = new Float32Array(NT + 1);
  const span = Math.max(10, maxOut - rFree);
  for (let i = 1; i <= NT; i++) {
    const x = rFree + span * (i - 0.5) / NT;
    const sp = E.espacement[0] + (E.espacement[1] - E.espacement[0]) * Math.pow((x - rFree) / span, 0.85);
    G[i] = G[i - 1] + (span / NT) / sp;
  }
  const Gat = d => { const f = clamp((d - rFree) / span, 0, 1) * NT, i = Math.floor(f); return i >= NT ? G[NT] : lerp(G[i], G[i + 1], f - i); };
  const Ginv = L => {
    let lo = 0, hi = NT;
    if (L <= 0) return rFree;
    if (L >= G[NT]) return rFree + span;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (G[m] < L) lo = m; else hi = m; }
    return rFree + span * (lo + (L - G[lo]) / Math.max(1e-6, G[hi] - G[lo])) / NT;
  };
  const deepest = radii.reduce((b, r) => (dOut(r) > dOut(b) ? r : b), radii[0]);
  const kScale = (Gat(dOut(deepest)) * angFactor(deepest.ang)) / turnsTarget; // niveaux → G
  const levelAt = (r, d) => Gat(d) * angFactor(r.ang) / kScale;
  const distAt = (r, L) => Ginv(L * kScale / angFactor(r.ang));
  const Lmax = radii.map(r => levelAt(r, dOut(r)));
  const free = E.secteurLibre;
  const inFree = (r) => free ? Math.abs(angleDiff(r.ang, free.angle)) < free.largeur * 0.5 : false;
  // Irrégularités : bruit doux de l'espacement, anneaux rapprochés, rayon sauté
  const ringNoise = (k, ri) => (Math.sin(k * 1.7 + ri * 0.61 + 3.1) * 0.6 + Math.sin(k * 0.53 - ri * 1.37) * 0.4) * 0.16 * irr;
  const closeRings = new Map();
  for (let k = 1; k < turnsTarget; k++) if (rng() < 0.07 * irr) closeRings.set(k, { from: Math.floor(rng() * numRadii), n: 5 + Math.floor(rng() * 8) });
  const ringOffset = (k, ri) => {
    const c = closeRings.get(k);
    if (!c) return 0;
    const dd = (ri - c.from + numRadii) % numRadii;
    return dd < c.n ? 0.32 * Math.sin(Math.PI * dd / c.n) : 0;
  };
  const pointAt = (r, L, extra = {}) => {
    const Lj = L + ringNoise(Math.round(L), r.idx) + ringOffset(Math.round(L), r.idx);
    const d = distAt(r, Math.max(0, Lj));
    if (!allowedAt(r, d) || d < rFree * 0.98) return null;
    const u = orbeUDistance({ hub }, r, d);
    if (u == null) return null;
    return Object.assign({ ri: r.idx, u, d }, extra);
  };
  const skipProb = 0.004 * (0.5 + irr);

  if (!isMagic) {
    // Arc de rayons primaires contigus autour du rayon le plus profond où le niveau k tient
    const primOrder = primIdx.slice(); // ordre angulaire
    const posOf = new Map(primOrder.map((ri, i) => [ri, i]));
    const deepPrim = deepest.secondary ? deepest.parent : deepest.idx;
    const P = primOrder.length;
    const fits = (ri, k) => !inFree(radii[ri]) && Lmax[ri] >= k + 0.35;
    // Lobes : suites contiguës de rayons primaires où le niveau k tient (3 rayons au moins)
    const lobesFor = (k) => {
      const ok = primOrder.map(ri => fits(ri, k));
      const nOk = ok.filter(Boolean).length;
      if (nOk === P) return 'plein';
      const out = [];
      // départ sur un rayon qui ne tient pas, pour ne pas couper un lobe en deux
      let start = ok.findIndex(v => !v);
      if (start < 0) return 'plein';
      let cur = null;
      for (let s = 1; s <= P; s++) {
        const p = (start + s) % P;
        if (ok[p]) { if (!cur) cur = { lo: start + s, hi: start + s }; else cur.hi = start + s; }
        else if (cur) { if (cur.hi - cur.lo >= 2) out.push(cur); cur = null; }
      }
      if (cur && cur.hi - cur.lo >= 2) out.push(cur);
      return out;
    };
    // Rayons (primaires et secondaires) rencontrés entre deux positions angulaires primaires, dans un sens
    const radiiBetween = (pa, pb, dir) => {
      const out = [];
      let steps = dir > 0 ? pb - pa : pa - pb;
      if (steps < 0) steps += P;
      const span = [];
      for (let s = 0; s <= steps; s++) span.push(primOrder[(((pa + s * dir) % P) + P) % P]);
      for (let s = 0; s < span.length; s++) {
        out.push(span[s]);
        if (s < span.length - 1) {
          const ia = span[s], ib = span[s + 1];
          const between = [];
          for (const r of radii) {
            if (!r.secondary) continue;
            let t1 = angleDiff(radii[ia].ang, r.ang), t2 = angleDiff(radii[ia].ang, radii[ib].ang);
            if (dir < 0) { t1 = -t1; t2 = -t2; }
            if (t1 > 0 && t1 < t2) between.push({ ri: r.idx, t: t1 });
          }
          between.sort((x, y) => x.t - y.t);
          for (const b of between) out.push(b.ri);
        }
      }
      return out;
    };
    let lastPos = null, lastRi = -1, lastLobe = null;
    let k = Math.floor(Math.max(...primOrder.map(ri => Lmax[ri])) - 0.35);
    let fullStart = -1;
    // Phase A : retours pendulaires dans chaque lobe trop profond pour un tour complet (et tous les tours si un
    // secteur libre coupe le cercle : zygielle)
    while (k >= 0) {
      const lobes = lobesFor(k);
      if (lobes === 'plein' && !free) { fullStart = k; break; }
      const list = lobes === 'plein' ? [{ lo: 0, hi: P - 1 }] : lobes;
      // on commence par le lobe le plus proche du dernier passage
      if (lastPos != null) list.sort((A, B) => Math.min(Math.abs(A.lo - lastPos), Math.abs(A.hi - lastPos)) - Math.min(Math.abs(B.lo - lastPos), Math.abs(B.hi - lastPos)));
      for (const lobe of list) {
        const dir = (k % 2 === 0) ? 1 : -1;
        const pa = dir > 0 ? lobe.lo : lobe.hi, pb = dir > 0 ? lobe.hi : lobe.lo;
        const seq = radiiBetween(pa, pb, dir);
        const memeLobe = lastLobe && list.length === 1 && lastLobe.n === 1;
        let first = true;
        for (let i = 0; i < seq.length; i++) {
          const r = radii[seq[i]];
          if (i === 0 && r.idx === lastRi) continue; // pas de fil le long d'un rayon au virage
          if (i > 0 && i < seq.length - 1 && rng() < skipProb) continue;
          const pt = pointAt(r, k, { pendular: true, dir });
          if (!pt) continue;
          if (first && !memeLobe && capPts.length) pt.chainBreak = true;
          first = false;
          capPts.push(pt);
          lastRi = r.idx;
        }
        lastPos = pb;
        lastLobe = { n: list.length };
      }
      k--;
    }
    // Phase B : tours complets vers l'intérieur, sans retour
    if (fullStart >= 0) {
      const loopDir = -1;
      let pos = lastPos != null ? lastPos : posOf.get(deepPrim);
      let L = fullStart + 0.0;
      let curAng = radii[primOrder[((pos % P) + P) % P]].ang;
      const all = radii.slice().sort((a, b) => a.ang - b.ang);
      let idx = all.findIndex(r => r.idx === primOrder[((pos % P) + P) % P]);
      let guard = 0, premier = true;
      while (L > 0 && guard++ < 20000) {
        idx = (idx + loopDir + all.length) % all.length;
        const r = all[idx];
        let da = Math.abs(angleDiff(curAng, r.ang));
        curAng = r.ang;
        L -= da / TAU;
        if (rng() < skipProb) continue;
        const pt = pointAt(r, Math.max(0, L), { pendular: false, dir: loopDir });
        if (pt) { if (premier && lastLobe && lastLobe.n > 1) pt.chainBreak = true; premier = false; capPts.push(pt); }
      }
    }
  } else {
    // Architectures des songes (reprises de Chimère pour Iris) : rayons primaires seulement
    const outerMargin = 0.885;
    void outerMargin;
    // EXTRAORDINARY SACRED ARCHITECTURES OF THE MAGICAL SPIDER (Araneus chimerica)
    capPts.length = 0; // Replace outer reversals with pure sacred geometry adapted to frame!
    if (mArch === 'rose') {
      // 1) "Rosace d'or" — 5-petal golden Rhodonea spiral + inner Star-Astrolabe & Zigzag Stabilimentum
      const turns = 10;
      const steps = turns * numRadii;
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const ri = (numRadii - (i % numRadii)) % numRadii;
        const theta = radii[ri].ang;
        const petal = 0.78 + 0.22 * Math.cos(5 * theta + f * 3.14159 * 1.62);
        const uBase = lerp(0.89, 0.24, Math.pow(f, 0.92));
        const u = clamp(uBase * petal, 0.19, 0.90);
        capPts.push({ ri, u, dist: u * radii[ri].len, pendular: false, dir: -1, zArc: Math.sin(5 * theta) * 4.5 * (1 - f) });
      }
      // Sacred 8-pointed Star Chord Ring + vertical Zigzag Stabilimentum lace
      for (let k = 0; k < numRadii; k += 3) {
        const rA = k % numRadii, rB = (k + 9) % numRadii;
        sigilSegs.push({ prev: { ri: rA, u: 0.24 }, cur: { ri: rB, u: 0.24 }, label: 'Étoile d’opale' });
      }
      const topR = radii.reduce((bi, r, i) => Math.abs(angleDiff(r.ang, -Math.PI * 0.5)) < Math.abs(angleDiff(radii[bi].ang, -Math.PI * 0.5)) ? i : bi, 0);
      const botR = (topR + (numRadii >> 1)) % numRadii;
      for (const baseR of [topR, botR]) {
        const rL = (baseR - 1 + numRadii) % numRadii, rR = (baseR + 1) % numRadii;
        for (let z = 0; z < 5; z++) {
          const u0 = 0.14 + z * 0.055, u1 = 0.14 + (z + 1) * 0.055;
          sigilSegs.push({ prev: { ri: z % 2 === 0 ? rL : rR, u: u0 }, cur: { ri: z % 2 === 0 ? rR : rL, u: u1 }, label: 'Stabilimentum prismatique' });
        }
      }
    } else if (mArch === 'vortex') {
      // 2) "Vortex de Fibonacci" — Dual counter-rotating spirals forming a living sunflower diamond lattice!
      const turns = 6;
      const steps = turns * numRadii;
      // Spiral 1: Counter-clockwise inward with subtle golden wave
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const ri = (numRadii - (i % numRadii)) % numRadii;
        const u = clamp(lerp(0.88, 0.25, f) * (0.94 + 0.06 * Math.sin(3 * radii[ri].ang)), 0.22, 0.90);
        capPts.push({ ri, u, dist: u * radii[ri].len, pendular: false, dir: -1 });
      }
      // Spiral 2: Clockwise outward intersecting Spiral 1 on every radius!
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const ri = i % numRadii;
        const u = clamp(lerp(0.27, 0.86, f) * (0.94 + 0.06 * Math.cos(3 * radii[ri].ang)), 0.23, 0.89);
        capPts.push({ ri, u, dist: u * radii[ri].len, pendular: false, dir: 1, chainBreak: i === 0 });
      }
      // Fibonacci skip-2 inner crown chords
      for (let k = 0; k < numRadii; k++) {
        sigilSegs.push({ prev: { ri: k, u: 0.21 }, cur: { ri: (k + 2) % numRadii, u: 0.26 }, label: 'Couronne de Fibonacci' });
      }
    } else if (mArch === 'hyperbolic') {
      // 3) "Toile hyperbolique" — Deep Poincaré catenary festoons & high-tension heptagram/octagram star!
      const rings = 8;
      for (let b = 0; b < rings; b++) {
        const f = b / (rings - 1);
        const uRing = lerp(0.88, 0.30, Math.pow(f, 0.88));
        for (let s = 0; s <= numRadii; s++) {
          const ri = (numRadii - (s % numRadii)) % numRadii;
          const u = clamp(uRing * (0.92 + 0.08 * Math.cos(6 * radii[ri].ang)), 0.24, 0.90);
          // Pronounced hyperbolic inward sag & 3D Z festoon arch!
          capPts.push({
            ri, u, dist: u * radii[ri].len, pendular: false, dir: -1,
            chainBreak: s === 0 && b > 0,
            sag: 9.5 * (1 - f * 0.55),
            zArc: (b % 2 === 0 ? 7.5 : -5.5) * (1 - f * 0.4),
          });
        }
      }
      // High-tension Star-Polygon resonator around the hub (skip-5 star + skip-3 inner ring)
      for (let k = 0; k < numRadii; k++) {
        if (k % 2 === 0) sigilSegs.push({ prev: { ri: k, u: 0.28 }, cur: { ri: (k + 5) % numRadii, u: 0.28 }, label: 'Polygone hyperbolique' });
      }
    } else {
      // 4) "Cathédrale stellaire" — Three harmonic Gothic galleries + 4 Satellite Rosette Lancets!
      const bands = [[0.89, 0.71, 3], [0.60, 0.44, 3], [0.34, 0.23, 3]];
      for (let bi = 0; bi < bands.length; bi++) {
        const [uStart, uEnd, bTurns] = bands[bi];
        const steps = bTurns * numRadii;
        for (let i = 0; i <= steps; i++) {
          const f = i / steps;
          const ri = (numRadii - (i % numRadii)) % numRadii;
          const archMod = 0.93 + 0.07 * Math.abs(Math.cos(4 * radii[ri].ang));
          const u = clamp(lerp(uStart, uEnd, f) * archMod, 0.20, 0.90);
          capPts.push({ ri, u, dist: u * radii[ri].len, pendular: false, dir: -1, chainBreak: i === 0 && bi > 0, zArc: 4.0 });
        }
      }
      // Woven Gothic Lancet Rosettes in the airy gallery (u = 0.36 .. 0.69) across all 6 hex-sectors!
      for (let sec = 0; sec < numRadii; sec += 4) {
        const r0 = sec, r1 = (sec + 1) % numRadii, r2 = (sec + 2) % numRadii, r3 = (sec + 3) % numRadii;
        sigilSegs.push({ prev: { ri: r0, u: 0.42 }, cur: { ri: r2, u: 0.64 }, label: 'Rosace satellite' });
        sigilSegs.push({ prev: { ri: r2, u: 0.42 }, cur: { ri: r0, u: 0.64 }, label: 'Rosace satellite' });
        sigilSegs.push({ prev: { ri: r1, u: 0.36 }, cur: { ri: r3, u: 0.56 }, label: 'Ogive harmonique' });
        sigilSegs.push({ prev: { ri: r0, u: 0.21 }, cur: { ri: r3, u: 0.21 }, label: 'Chœur stellaire' });
      }
    }
    for (const c of capPts) c.d = c.u * radii[c.ri].len;
  }

  // ---- Ordre de pose des rayons : d'abord le plus vertical, un par secteur d'amarre, puis en alternance ----
  const firstRadIdx = primIdx.reduce((bi, i) =>
    Math.abs(angleDiff(radii[i].ang, -Math.PI * 0.5)) < Math.abs(angleDiff(radii[bi].ang, -Math.PI * 0.5)) ? i : bi, primIdx[0]);
  const radOrder = [firstRadIdx];
  const used = new Set([firstRadIdx]);
  const protoIndices = [];
  for (let k = 0; k < Math.min(anchors.length, 5); k++) {
    const a = anchors[k];
    const ang = Math.atan2(a.y - hub.y, a.x - hub.x);
    let bi = -1, bd = 9;
    for (const i of primIdx) {
      if (used.has(i)) continue;
      const d = Math.abs(angleDiff(radii[i].ang, ang));
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi >= 0) { used.add(bi); protoIndices.push(bi); }
  }
  const rem = primIdx.filter(i => !used.has(i)).sort((a, b) => a - b);
  let toggle = 0;
  while (rem.length) { radOrder.push(rem.splice((toggle % 2 === 0) ? 0 : (rem.length >> 1), 1)[0]); toggle++; }
  const secondaries = radii.filter(r => r.secondary).map(r => r.idx);

  // ---- Stabilimentum (argiope) : rubans en zigzag au-dessus et au-dessous du moyeu ----
  const stabSegs = [];
  if (E.stabilimentum === 'zigzag' || E.stabilimentum === 'croix' || E.stabilimentum === 'lineaire') {
    const lin = E.stabilimentum === 'lineaire';
    const arms = E.stabilimentum === 'croix' ? [-Math.PI / 2, Math.PI / 2, 0, Math.PI] : (lin ? [-Math.PI * 0.5 + 0.3, Math.PI * 0.5 + 0.3] : [-Math.PI / 2, Math.PI / 2]);
    for (const armAng of arms) {
      // les deux rayons qui encadrent la direction du bras
      const sorted = primIdx.slice().sort((a, b) => Math.abs(angleDiff(radii[a].ang, armAng)) - Math.abs(angleDiff(radii[b].ang, armAng)));
      const rA = sorted[0];
      const pi = primIdx.indexOf(rA), np = primIdx.length;
      const side = angleDiff(radii[rA].ang, armAng) >= 0 ? 1 : -1;
      const rB = primIdx[(pi + side + np) % np];
      const d0 = lin ? rHub * 0.7 : rFree * 0.85;
      const d1 = lin ? rFree + 0.22 * Math.min(radii[rA].len, radii[rB].len) : Math.min(radii[rA].len, radii[rB].len) * (armAng > 0 ? 0.5 : 0.58);
      const n = Math.round((d1 - d0) / (lin ? 1.1 : 1.6));
      for (let i = 0; i < n; i++) {
        const da = lerp(d0, d1, i / n), db = lerp(d0, d1, (i + 0.5 + (rng() - 0.5) * 0.4) / n);
        const a = i % 2 === 0 ? rA : rB, b = i % 2 === 0 ? rB : rA;
        stabSegs.push({ prev: { ri: a, u: da / radii[a].len }, cur: { ri: b, u: db / radii[b].len } });
      }
    }
  }
  // ---- Fil-signal (zygielle) : du moyeu à la retraite, au milieu du secteur libre ----
  let signal = null;
  if (free && E.filSignal) {
    const dx = Math.cos(free.angle), dy = Math.sin(free.angle);
    const hit = rayPolyIntersect(hub.x, hub.y, dx, dy, framePts);
    signal = { x: hub.x + dx * (hit.t + 70), y: hub.y + dy * (hit.t + 70), z: hub.z - 6 };
  }

  if (E.horizontale) orbeBasculer({ anchors, framePts, hub, protoHub, radii, signal }, E.inclinaison || 1.1);

  return {
    espece: E, anchors, framePts, hub, protoHub, radii, numRadii, primIdx, secondaries,
    medLen, minLen, maxLen, rHub, rFree, turns: turnsTarget,
    hubPts, auxPts, capPts, sigilSegs, stabSegs, signal, isMagic, mArch,
    firstRadIdx, protoIndices, radOrder,
    primaryA: anchors.findIndex(a => a.primary === 0),
    primaryB: anchors.findIndex(a => a.primary === 1),
  };
}

// Helper: find approximate closest already-built neighbor radius index
function nearestBuiltRadius(ri, builtSet, numRadii) {
  for (let d = 1; d < numRadii; d++) {
    const r1 = (ri - d + numRadii) % numRadii;
    if (builtSet.has(r1)) return r1;
    const r2 = (ri + d) % numRadii;
    if (builtSet.has(r2)) return r2;
  }
  return ri;
}

// Suite d'actions déterministe du chantier (rembobinable : jumpTo rejoue les actions sans animation)
function buildActions(plan) {
  const actions = [];
  const stageStart = new Array(STAGES.length).fill(0);
  const markStage = (s) => { stageStart[s] = actions.length; };
  const add = (stage, type, data) => actions.push({ stage, type, ...data });
  const E = plan.espece || ORBE.DEFAUT;
  const idxA = Math.max(0, plan.primaryA);
  const idxB = plan.primaryB >= 0 ? plan.primaryB : Math.min(1, plan.anchors.length - 1);

  // --- 1. Premier pont (fil porté par la brise) ---
  markStage(0);
  add(0, 'spawn_anchor', { anchorIdx: idxA, label: 'Ancrage du pont (gauche)', dur: 0.45 });
  add(0, 'drift_bridge', { from: idxA, to: idxB, dur: 2.2 });
  add(0, 'walk_bridge_reinforce', { from: idxA, to: idxB, dur: 1.5 });

  // --- 2. Mise en tension depuis le milieu, descente en rappel : proto-moyeu ---
  markStage(1);
  add(1, 'tighten_bridge', { from: idxB, to: idxA, dur: 1.15 });
  add(1, 'drop_proto_hub', { dur: 1.65 });
  for (let i = 0; i < plan.anchors.length; i++) {
    if (i === idxA || i === idxB) continue;
    add(1, 'proto_mooring', { anchorIdx: i, dur: 0.95 });
  }

  // --- 3. Appuis et cadre ---
  markStage(2);
  add(2, 'shift_hub', { dur: 0.9 });
  add(2, 'lay_moorings', { dur: 0.7 });
  for (let i = 0; i < plan.framePts.length; i++) add(2, 'lay_frame', { fi: i, fj: (i + 1) % plan.framePts.length, dur: 0.85 });

  // --- 4. Rayons : aller-retour avec rayon provisoire rembobiné, puis rayons secondaires en Y ---
  markStage(3);
  const builtRadii = new Set();
  const allRadiiSeq = [plan.firstRadIdx, ...plan.protoIndices, ...plan.radOrder.filter(r => r !== plan.firstRadIdx)];
  for (const ri of allRadiiSeq) {
    if (builtRadii.has(ri)) continue;
    let exitRi = ri;
    if (builtRadii.size) {
      let bd = 9;
      for (const b of builtRadii) { const d = Math.abs(angleDiff(plan.radii[b].ang, plan.radii[ri].ang)); if (d < bd) { bd = d; exitRi = b; } }
    }
    add(3, 'lay_radius', { ri, exitRi, first: builtRadii.size === 0, dur: 0.82 });
    builtRadii.add(ri);
  }
  for (const ri of plan.secondaries || []) add(3, 'lay_secondary', { ri, parent: plan.radii[ri].parent, dur: 0.9 });

  // --- 5. Moyeu et zone libre ---
  markStage(4);
  for (let i = 1; i < plan.hubPts.length; i++) add(4, 'lay_hub_seg', { prev: plan.hubPts[i - 1], cur: plan.hubPts[i], idx: i, dur: 0.12 });

  // --- 6. Spirale auxiliaire (vers l'extérieur, large, sèche) ---
  markStage(5);
  const auxSegs = [];
  for (let i = 1; i < plan.auxPts.length; i++) {
    const a = plan.auxPts[i - 1], b = plan.auxPts[i];
    const ra = plan.radii[a.ri], rb = plan.radii[b.ri];
    auxSegs.push({ seq: i, angA: ra.ang, angB: rb.ang, d: ((a.d ?? a.u * ra.len) + (b.d ?? b.u * rb.len)) * 0.5, eaten: false });
    add(5, 'lay_aux_seg', { seq: i, prev: a, cur: b, dur: 0.22 });
  }

  // --- 7. Spirale de capture (vers le centre, collante) : l'auxiliaire est mangée au passage ---
  markStage(6);
  const capDur = plan.isMagic ? 0.56 : (E.chantier && E.chantier.vitesseCapture) || 0.46;
  const between = (x, a, b) => { const t = angleDiff(a, x), w = angleDiff(a, b); return w >= 0 ? t >= -0.02 && t <= w + 0.02 : t <= 0.02 && t >= w - 0.02; };
  for (let i = 1; i < plan.capPts.length; i++) {
    const a = plan.capPts[i - 1], b = plan.capPts[i];
    const ra = plan.radii[a.ri], rb = plan.radii[b.ri];
    const dCap = Math.min(a.d ?? a.u * ra.len, b.d ?? b.u * rb.len);
    const toEat = [];
    for (const s of auxSegs) {
      if (s.eaten || s.d < dCap - 1.5) continue;
      const mid = s.angA + angleDiff(s.angA, s.angB) * 0.5;
      if (between(mid, ra.ang, rb.ang)) { s.eaten = true; toEat.push(s.seq); }
    }
    add(6, 'lay_cap_seg', {
      seq: i, prev: a, cur: b,
      chainBreak: !!b.chainBreak, sag: b.sag || 0, zArc: b.zArc || 0,
      eatAux: toEat, uTurn: a.pendular && b.pendular && a.dir !== b.dir,
      dur: b.chainBreak ? 2.6 : capDur,
    });
  }

  // --- 8. Finition : restes de l'auxiliaire, stabilimentum, fil-signal, moyeu, affût ---
  markStage(7);
  add(7, 'eat_remaining_aux', { dur: 0.85 });
  if (plan.sigilSegs && plan.sigilSegs.length) {
    for (const sg of plan.sigilSegs) add(7, 'lay_sigil_seg', { prev: sg.prev, cur: sg.cur, label: sg.label || 'Sigil d’opale', dur: 0.44 });
  }
  if (plan.stabSegs && plan.stabSegs.length) {
    for (const sg of plan.stabSegs) add(7, 'lay_stab_seg', { prev: sg.prev, cur: sg.cur, dur: 0.16 });
  }
  if (plan.signal) add(7, 'lay_signal', { dur: 2.4 });
  add(7, 'finish_hub', { dur: 1.4 });
  add(7, 'settle_wait', { dur: 1.0 });
  return { actions, stageStart };
}

// ---------- Builder State Machine (executes actions on WebWorld) ----------
class WebBuilder {
  constructor(world) {
    this.world = world;
    this.plan = null;
    this.actions = [];
    this.stageStart = [];
    this.idx = 0;
    this.t = 0; // progress [0..1] inside current action
    this.playing = true;
    this.speed = 1.0;
    this.done = false;
    this.stage = 0;
    // Live topological references during build
    this.anchorNodes = [];
    this.frameNodes = [];
    this.frameStrands = [];
    this.radStrands = [];
    this.auxStrands = new Map();
    this.protoStrands = [];
    this.bridgeStrand = null;
    this.lastSpiralNode = null;
    this.lastAuxNode = null;
    this.lastCapNode = null;
    this.capUOffset = 0;
    // Active dragline / drifting filament drawn from spider spinnerets
    this.dragAnchor = null; // WebNode or {x,y,z}
    this.dragKind = SILK_DRAG;
    this.driftLine = null; // {ax,ay,az, bx,by,bz, progress}
    this.provisional = null; // {ax,ay,az, bx,by,bz}
    // Spider behavioral cue emitted each frame
    this.cue = {
      x: 0, y: 0, z: 0,
      angle: Math.PI * 0.5,
      mode: 'wait', // 'walk' | 'attach' | 'drop' | 'drift' | 'tighten' | 'wait' | 'eat'
      abdomenYaw: 0,
      abdomenDip: 0,
      attachPhase: 0, // 0..1 during cementing pause
      reachTo: null,  // {x,y,z} next target to bridge across void
      anchorFrom: null, // {x,y,z} previous radius where rear/mid leg stays anchored
      pullLeg4: false,
      spinneretTo: null,
      pauseTimer: 0,
    };
    this.onAttachCallback = null;
    this.onStageChange = null;
    this.onComplete = null;
    this._attachedInStep = false;
    this._eatenInStep = false;
    this._subPhase = 0;
    this.alertPause = 0; // spider interrupts briefly when user vibrates web strongly
  }

  _resetRefs() {
    this.anchorNodes = [];
    this.frameNodes = [];
    this.frameStrands = [];
    this.radStrands = [];
    this.auxStrands.clear();
    this.protoStrands = [];
    this.bridgeStrand = null;
    this.lastSpiralNode = null;
    this.lastAuxNode = null;
    this.lastCapNode = null;
    this.capUOffset = 0;
    this.signalStrand = null;
    this.retreatNode = null;
    this.dragAnchor = null;
    this.driftLine = null;
    this.provisional = null;
    this.idx = 0;
    this.t = 0;
    this.done = false;
    this.stage = 0;
    this._attachedInStep = false;
    this._eatenInStep = false;
    this._subPhase = 0;
    this.alertPause = 0;
  }

  /* etaler : la toile n'est pas rejouée tout de suite ; la boucle appelle avancerSaut(ms) jusqu'à « true » (ouverture sans gel) */
  rebuild(startFraction = 0.87, etaler = false) {
    this.world.clearWeb();
    this._resetRefs();
    this.plan = planOrbWeb(this.world);
    this.world.plan = this.plan;
    const built = buildActions(this.plan);
    this.actions = built.actions;
    this.stageStart = built.stageStart;
    if (etaler) this._preparerSaut(Math.round(clamp(startFraction, 0, 1) * this.actions.length));
    else this.jumpTo(startFraction);
  }

  jumpTo(fraction) {
    const f = clamp(fraction, 0, 1);
    const targetIdx = Math.round(f * this.actions.length);
    this.jumpToIndex(targetIdx);
  }

  jumpToStage(stageId) {
    const i = this.stageStart[clamp(stageId, 0, STAGES.length - 1)] || 0;
    this.jumpToIndex(i);
  }

  jumpToIndex(targetIdx) {
    this._preparerSaut(targetIdx);
    this.avancerSaut(Infinity);
  }

  _preparerSaut(targetIdx) {
    this.world.clearWeb();
    this._resetRefs();
    this.world.plan = this.plan;
    const n = clamp(targetIdx, 0, this.actions.length);
    // Rapid physical equilibrium settle (zero visible pop on load/scrub!)
    this._saut = { n, i: 0, pose: false, reste: n > 20 ? 36 : 12 };
  }

  get enSaut() { return !!this._saut; }

  avancerSaut(ms) {
    const S = this._saut;
    if (!S) return true;
    const t0 = performance.now(), n = S.n;
    while (S.i < n) {
      const i = S.i++;
      this.idx = i;
      this._attachedInStep = false;
      this._eatenInStep = false;
      this._subPhase = 0;
      this._applyFast(this.actions[i]);
      if (i >= n - 6) {
        const node = this.lastCapNode || this.lastAuxNode || this.lastSpiralNode || this.world.hubNode;
        if (node && node.active) {
          const prev = this.world.lastAttachments[this.world.lastAttachments.length - 1];
          if (!prev || prev.node !== node) {
            this.world.lastAttachments.push({ node, time: this.world.simTime, label: node.attachLabel || 'Attache récente' });
          }
        }
      }
      if (performance.now() - t0 >= ms) return false;
    }
    if (!S.pose) {
      S.pose = true;
      this.idx = n;
      this.t = 0;
      this._attachedInStep = false;
      this._eatenInStep = false;
      this._subPhase = 0;
      this.driftLine = null;
      this.provisional = null;
      this.done = n >= this.actions.length;
      this.stage = this.done ? 7 : this.actions[n].stage;
      // Place spider cleanly at current location
      if (this.done && this.world.hubNode) {
        const h = this.retreatNode || this.world.hubNode;
        this.cue.x = h.x; this.cue.y = h.y; this.cue.z = h.z;
        this.cue.angle = Math.PI * 0.5;
        this.cue.mode = 'wait';
        this.cue.abdomenYaw = 0; this.cue.abdomenDip = 0;
        this.cue.reachTo = null; this.cue.anchorFrom = null;
        this.dragAnchor = null;
      } else if (n < this.actions.length) {
        this._evalAction(this.actions[n], 0.01, true);
      }
    }
    while (S.reste > 0) {
      this.world.step(1 / 60, 5, 2);
      S.reste--;
      if (S.reste > 0 && performance.now() - t0 >= ms) return false;
    }
    this._saut = null;
    // Keep spider grounded on settled positions
    if (this.done && this.world.hubNode) {
      const h = this.retreatNode || this.world.hubNode;
      this.cue.x = h.x;
      this.cue.y = h.y;
      this.cue.z = h.z;
    } else if (n < this.actions.length) {
      this._evalAction(this.actions[n], 0.01, true);
    }
    if (typeof ROSEE !== 'undefined' && ROSEE.poser) ROSEE.poser(this.world);
    if (this.onStageChange) this.onStageChange(this.stage);
    return true;
  }

  get progress() {
    if (!this.actions.length) return 1;
    return clamp((this.idx + this.t) / this.actions.length, 0, 1);
  }

  _radPoint(ri, u) {
    const st = this.radStrands[ri];
    if (st && st.active) return this.world.sampleStrand(st, u);
    return orbePointRayon(this.plan, this.plan.radii[ri], u);
  }

  // Chemin à pied d'un point de capture à un autre en passant par la zone libre (rayons existants)
  _trajetLobe(prev, cur) {
    const p = this.plan, R = p.radii;
    const dIn = p.rFree * 0.92;
    const surRayon = (ri, d) => {
      const r = R[ri];
      if (r.secondary) return null;
      return this._radPoint(ri, clamp(d / r.len, 0.02, 1));
    };
    const pts = [this._radPoint(prev.ri, prev.u)];
    let ra = R[prev.ri];
    if (ra.secondary) { pts.push(this._radPoint(prev.ri, 0)); ra = R[ra.parent]; }
    let rb = R[cur.ri];
    const rbPrim = rb.secondary ? R[rb.parent] : rb;
    pts.push(surRayon(ra.idx, dIn));
    // rayons primaires entre les deux, par le plus court chemin angulaire
    const prims = p.primIdx.slice().sort((x, y) => R[x].ang - R[y].ang);
    const ia = prims.indexOf(ra.idx), ib = prims.indexOf(rbPrim.idx), P = prims.length;
    let dir = ((ib - ia + P) % P) <= P / 2 ? 1 : -1;
    for (let i = ia; i !== ib; ) { i = (i + dir + P) % P; pts.push(surRayon(prims[i], dIn)); }
    if (rb.secondary) pts.push(this._radPoint(cur.ri, 0));
    pts.push(this._radPoint(cur.ri, cur.u));
    return pts.filter(Boolean);
  }

  _ensureAnchor(i) {
    if (this.anchorNodes[i]) return this.anchorNodes[i];
    const a = this.plan.anchors[i];
    const n = this.world.addNode(a.x, a.y, a.z, 1.5, 'anchor');
    if (a.fixe) n.pinToPos(a.x, a.y, a.z);
    else n.pinToStem(a.stemId, a.s, this.world.getStem(a.stemId));
    this.world.markJunction(n, 'Appui sur tige', false);
    this.anchorNodes[i] = n;
    return n;
  }

  _applyFast(act) {
    this._evalAction(act, 1.0, false, true);
  }

  step(dt) {
    if (this.alertPause > 0) {
      this.alertPause = Math.max(0, this.alertPause - dt);
      return;
    }
    if (!this.playing || this.done) return;
    let rem = dt * this.speed;
    let guard = 0;
    while (rem > 0 && !this.done && guard++ < 40) {
      const act = this.actions[this.idx];
      if (!act) { this.done = true; break; }
      const dur = Math.max(0.08, act.dur);
      const need = (1 - this.t) * dur;
      if (rem >= need) {
        rem -= need;
        this.t = 1;
        this._evalAction(act, 1, false, false);
        this.idx++;
        this.t = 0;
        this._attachedInStep = false;
        this._eatenInStep = false;
        this._subPhase = 0;
        if (this.idx >= this.actions.length) {
          this.done = true;
          this.stage = 7;
          if (this.onStageChange) this.onStageChange(7);
          if (this.onComplete) this.onComplete();
          break;
        }
        const ns = this.actions[this.idx].stage;
        if (ns !== this.stage) {
          this.stage = ns;
          if (this.onStageChange) this.onStageChange(ns);
        }
      } else {
        this.t += rem / dur;
        rem = 0;
        this._evalAction(act, this.t, false, false);
      }
    }
  }

  _commitAttach(node, fromNode, kind, role, label, fast, opts = {}) {
    const w = this.world;
    if (node) w.markJunction(node, label, !fast);
    let strand = null;
    if (fromNode && node && fromNode !== node) {
      strand = w.addStrand(fromNode, node, { kind, role, ...opts });
    }
    if (!fast && node) {
      // Crisp micro-impulse: spinneret cements and releases tension so two nearby threads visibly twitch!
      if (fromNode) {
        const dx = fromNode.x - node.x, dy = fromNode.y - node.y;
        const l = Math.hypot(dx, dy) || 1;
        const kick = kind === SILK_FLAG ? 42 : (kind === SILK_MI ? 48 : 85);
        w.impulse(node, (dx / l) * kick, (dy / l) * kick, (w.rng() < 0.5 ? 1 : -1) * kick * 0.95);
        w.impulse(fromNode, -(dx / l) * kick * 0.48, -(dy / l) * kick * 0.48, -kick * 0.4);
      } else {
        w.impulse(node, 0, 18, 45);
      }
      if (this.onAttachCallback) this.onAttachCallback(node, kind, role, label);
    }
    return strand;
  }

  _evalAction(act, t, previewOnly = false, fast = false) {
    const w = this.world;
    const p = this.plan;
    const cue = this.cue;
    cue.abdomenYaw = 0;
    cue.abdomenDip = 0;
    cue.attachPhase = 0;
    cue.reachTo = null;
    cue.anchorFrom = null;
    cue.pullLeg4 = false;
    cue.spinneretTo = null;

    switch (act.type) {
      case 'spawn_anchor': {
        const nA = this._ensureAnchor(act.anchorIdx);
        cue.x = nA.x; cue.y = nA.y; cue.z = nA.z;
        cue.angle = 0; cue.mode = 'attach';
        cue.abdomenDip = Math.sin(t * Math.PI) * 0.6;
        break;
      }
      case 'drift_bridge': {
        const nA = this._ensureAnchor(act.from);
        const aB = p.anchors[act.to];
        cue.x = nA.x; cue.y = nA.y; cue.z = nA.z;
        cue.angle = Math.atan2(aB.y - nA.y, aB.x - nA.x);
        cue.mode = 'drift';
        cue.abdomenDip = -0.35; // abdomen lifted to release wind-borne bridge silk!
        if (!fast && t < 0.96) {
          this.driftLine = {
            ax: nA.x, ay: nA.y, az: nA.z,
            bx: lerp(nA.x, aB.x, smoothstep(0, 0.95, t)),
            by: lerp(nA.y, aB.y, smoothstep(0, 0.95, t)) + Math.sin(t * 7) * 18 * (1 - t),
            bz: lerp(nA.z, aB.z, t) + Math.sin(t * 5) * 14,
            t,
          };
        } else if (!previewOnly && !this._attachedInStep) {
          this._attachedInStep = true;
          this.driftLine = null;
          const nB = this._ensureAnchor(act.to);
          this.bridgeStrand = this._commitAttach(nB, nA, SILK_MA, 'bridge', 'Premier pont', fast, {
            sag: fast ? 6 : 26, prestress: fast ? 0.088 : 0.02, radius: 0.34, segLen: 30,
          });
        }
        break;
      }
      case 'walk_bridge_reinforce': {
        const nA = this._ensureAnchor(act.from), nB = this._ensureAnchor(act.to);
        const pos = this.bridgeStrand ? w.sampleStrand(this.bridgeStrand, t) : { x: lerp(nA.x, nB.x, t), y: lerp(nA.y, nB.y, t), z: 0 };
        cue.x = pos.x; cue.y = pos.y; cue.z = pos.z;
        cue.angle = Math.atan2(nB.y - nA.y, nB.x - nA.x);
        cue.mode = 'walk';
        this.dragAnchor = t < 0.98 ? nA : null;
        if (!previewOnly && t >= 0.98 && !this._attachedInStep) {
          this._attachedInStep = true;
          this.dragAnchor = null;
          if (this.bridgeStrand) {
            for (const e of this.bridgeStrand.edges) e.radius = 0.40;
            if (!fast) w.impulse(nB, 0, 15, 30);
          }
        }
        break;
      }
      case 'tighten_bridge': {
        const nA = this._ensureAnchor(act.to), nB = this._ensureAnchor(act.from);
        // Walk from right anchor B back to midpoint and haul the bridge taut (Zschokke 1996!)
        const u = lerp(1.0, 0.5, smoothstep(0, 0.55, t));
        const pos = this.bridgeStrand ? w.sampleStrand(this.bridgeStrand, u) : { x: (nA.x + nB.x) * 0.5, y: (nA.y + nB.y) * 0.5, z: 0 };
        cue.x = pos.x; cue.y = pos.y; cue.z = pos.z;
        cue.angle = Math.PI + Math.atan2(nB.y - nA.y, nB.x - nA.x);
        cue.mode = t > 0.55 ? 'tighten' : 'walk';
        if (!previewOnly && t >= 0.65 && !this._attachedInStep) {
          this._attachedInStep = true;
          if (this.bridgeStrand && !fast) {
            w.tightenStrand(this.bridgeStrand, 0.915);
            const midN = this.bridgeStrand.nodes[this.bridgeStrand.nodes.length >> 1];
            w.impulse(midN, 0, -55, 70);
          }
        }
        break;
      }
      case 'drop_proto_hub': {
        const midB = this.bridgeStrand ? w.sampleStrand(this.bridgeStrand, 0.5) : { x: p.protoHub.x, y: p.anchors[0].y, z: 0 };
        const ph = p.protoHub;
        const lowA = this._ensureAnchor(p.anchors.length - 1);
        if (t < 0.55) {
          const k = t / 0.55;
          cue.x = lerp(midB.x, lowA.x, k * 0.85);
          cue.y = lerp(midB.y, lowA.y, k * 0.85);
          cue.z = lerp(midB.z, lowA.z, k * 0.85);
          cue.angle = Math.PI * 0.5;
          cue.mode = 'drop';
          this.dragAnchor = midB;
        } else {
          const k = (t - 0.55) / 0.45;
          cue.x = lerp(lowA.x * 0.85 + midB.x * 0.15, ph.x, k);
          cue.y = lerp(lowA.y * 0.85 + midB.y * 0.15, ph.y, k);
          cue.z = ph.z;
          cue.angle = -Math.PI * 0.5;
          cue.mode = 'walk';
        }
        if (!previewOnly && t >= 0.92 && !this._attachedInStep) {
          this._attachedInStep = true;
          this.dragAnchor = null;
          if (!w.hubNode) {
            w.hubNode = w.addNode(ph.x, ph.y, ph.z, 1.35, 'hub');
            w.markJunction(w.hubNode, 'Proto-moyeu', !fast);
          }
          const midNode = this.bridgeStrand ? w.attachToStrand(this.bridgeStrand, midB.x, midB.y, 'Attache pont-moyeu', false) : this._ensureAnchor(0);
          this.protoStrands.push(w.addStrand(midNode, w.hubNode, { kind: SILK_MA, role: 'proto', prestress: 0.055, radius: 0.22 }));
          this.protoStrands.push(w.addStrand(w.hubNode, lowA, { kind: SILK_MA, role: 'proto', prestress: 0.055, radius: 0.22 }));
        }
        break;
      }
      case 'proto_mooring': {
        const hn = w.hubNode || p.protoHub;
        const an = this._ensureAnchor(act.anchorIdx);
        const k = t < 0.5 ? t * 2 : (1 - t) * 2;
        cue.x = lerp(hn.x, an.x, k); cue.y = lerp(hn.y, an.y, k); cue.z = lerp(hn.z, an.z, k);
        cue.angle = Math.atan2(an.y - hn.y, an.x - hn.x) + (t >= 0.5 ? Math.PI : 0);
        cue.mode = 'walk';
        this.dragAnchor = t < 0.5 ? hn : null;
        if (!previewOnly && t >= 0.5 && !this._attachedInStep) {
          this._attachedInStep = true;
          this.dragAnchor = null;
          if (w.hubNode) {
            this.protoStrands.push(w.addStrand(w.hubNode, an, { kind: SILK_MA, role: 'proto', prestress: 0.048, radius: 0.22 }));
          }
        }
        break;
      }
      case 'shift_hub': {
        const from = p.protoHub, to = p.hub;
        cue.x = lerp(from.x, to.x, smoothstep(0, 1, t));
        cue.y = lerp(from.y, to.y, smoothstep(0, 1, t));
        cue.z = lerp(from.z, to.z, t);
        cue.angle = Math.atan2(to.y - from.y, to.x - from.x);
        cue.mode = 'walk';
        if (!previewOnly && t >= 0.92 && !this._attachedInStep) {
          this._attachedInStep = true;
          // Remove loose provisional bridge/proto threads (cleanly superseded by final moorings + frame)
          for (const ps of this.protoStrands) w.removeStrand(ps, false);
          this.protoStrands.length = 0;
          if (!w.hubNode) w.hubNode = w.addNode(to.x, to.y, to.z, 1.4, 'hub');
          else { w.hubNode.x = w.hubNode.px = to.x; w.hubNode.y = w.hubNode.py = to.y; w.hubNode.z = w.hubNode.pz = to.z; }
          w.markJunction(w.hubNode, 'Moyeu définitif', !fast);
        }
        break;
      }
      case 'lay_moorings': {
        const hn = w.hubNode || p.hub;
        cue.x = hn.x; cue.y = hn.y; cue.z = hn.z;
        cue.angle = t * TAU; cue.mode = 'tighten';
        if (!previewOnly && t >= 0.9 && !this._attachedInStep) {
          this._attachedInStep = true;
          // Keep bridge softly replaced by upper moorings + top frame
          if (this.bridgeStrand) w.removeStrand(this.bridgeStrand, false);
          for (let i = 0; i < p.framePts.length; i++) {
            const fp = p.framePts[i];
            const an = this._ensureAnchor(fp.anchorIdx);
            const fn = w.addNode(fp.x, fp.y, fp.z, 1.45, 'frame');
            w.markJunction(fn, 'Angle du cadre', false);
            this.frameNodes[i] = fn;
            w.addStrand(an, fn, { kind: SILK_MA, role: 'anchor', prestress: 0.088, radius: 0.36, segLen: 24, ea: 2.0e7 });
          }
          // Keep direct high bridge mooring between the two primary anchors so top stays dramatically anchored!
          const a0 = this._ensureAnchor(Math.max(0, p.primaryA));
          const a1 = this._ensureAnchor(p.primaryB >= 0 ? p.primaryB : 1);
          this.bridgeStrand = w.addStrand(a0, a1, { kind: SILK_MA, role: 'bridge', prestress: 0.092, radius: 0.40, segLen: 30 });
        }
        break;
      }
      case 'lay_frame': {
        const fnA = this.frameNodes[act.fi], fnB = this.frameNodes[act.fj];
        const hn = w.hubNode || p.hub;
        if (!fnA || !fnB) break;
        if (t < 0.35) {
          const k = t / 0.35;
          cue.x = lerp(hn.x, fnA.x, k); cue.y = lerp(hn.y, fnA.y, k); cue.z = lerp(hn.z, fnA.z, k);
          cue.angle = Math.atan2(fnA.y - hn.y, fnA.x - hn.x);
          cue.mode = 'walk';
        } else if (t < 0.75) {
          const k = (t - 0.35) / 0.40;
          cue.x = lerp(fnA.x, fnB.x, k); cue.y = lerp(fnA.y, fnB.y, k); cue.z = lerp(fnA.z, fnB.z, k);
          cue.angle = Math.atan2(fnB.y - fnA.y, fnB.x - fnA.x);
          cue.mode = 'walk';
          this.dragAnchor = fnA;
        } else {
          const k = (t - 0.75) / 0.25;
          cue.x = lerp(fnB.x, hn.x, k); cue.y = lerp(fnB.y, hn.y, k); cue.z = lerp(fnB.z, hn.z, k);
          cue.angle = Math.atan2(hn.y - fnB.y, hn.x - fnB.x);
          cue.mode = 'walk';
          this.dragAnchor = null;
        }
        if (!previewOnly && t >= 0.74 && !this._attachedInStep) {
          this._attachedInStep = true;
          this.dragAnchor = null;
          const st = this._commitAttach(fnB, fnA, SILK_MA, 'frame', 'Fil de cadre', fast, {
            prestress: 0.075, radius: 0.32, segLen: 26, ea: 1.5e7,
          });
          this.frameStrands[act.fi] = st;
        }
        break;
      }
      case 'lay_radius': {
        const hn = w.hubNode || p.hub;
        const rad = p.radii[act.ri];
        const exRad = p.radii[act.exitRi];
        const fStrand = this.frameStrands[rad.frameEdgeIdx];
        const target = fStrand ? w.sampleStrand(fStrand, rad.frameEdgeT) : { x: rad.fx, y: rad.fy, z: rad.fz };
        const exitEnd = this._radPoint(act.exitRi, 1.0);
        // Authentic 3-phase out-and-back (Zschokke 1996):
        // 1) Walk out along existing exit radius (dragging provisional silk)
        // 2) Step along frame edge to new anchor point & attach provisional radius
        // 3) Return to hub reeling up provisional radius while laying definitive taut radius!
        if (t < 0.36) {
          const k = t / 0.36;
          const pos = (!act.first && this.radStrands[act.exitRi])
            ? w.sampleStrand(this.radStrands[act.exitRi], k)
            : { x: lerp(hn.x, target.x, k), y: lerp(hn.y, target.y, k), z: lerp(hn.z, target.z, k) };
          cue.x = pos.x; cue.y = pos.y; cue.z = pos.z;
          cue.angle = act.first ? rad.ang : exRad.ang;
          cue.mode = 'walk';
          this.dragAnchor = hn;
          this.dragKind = SILK_DRAG;
        } else if (t < 0.56) {
          const k = (t - 0.36) / 0.20;
          const from = act.first ? target : exitEnd;
          cue.x = lerp(from.x, target.x, k); cue.y = lerp(from.y, target.y, k); cue.z = lerp(from.z, target.z, k);
          cue.angle = Math.atan2(target.y - from.y + 0.001, target.x - from.x + 0.001);
          cue.mode = k > 0.7 ? 'attach' : 'walk';
          if (k > 0.7) { cue.abdomenDip = 0.55; cue.abdomenYaw = 0.35; }
          this.dragAnchor = hn;
        } else {
          if (!previewOnly && !this._attachedInStep) {
            this._attachedInStep = true;
            const fn = fStrand
              ? w.attachToStrand(fStrand, target.x, target.y, `Rayon ${act.ri + 1} sur cadre`, !fast)
              : w.addNode(target.x, target.y, target.z, 1.0, 'frame');
            const st = this._commitAttach(hn, fn, SILK_MA, 'radius', `Rayon ${act.ri + 1}`, fast, {
              radiusIdx: act.ri, segLen: 30, prestress: 0.045, radius: 0.17,
            });
            // Order strand from hub (u=0) -> frame (u=1) for consistent sampling
            if (st) {
              st.a = hn; st.b = fn;
              st.nodes.reverse();
              st.edges.reverse();
              for (const e of st.edges) { const tmp = e.a; e.a = e.b; e.b = tmp; }
            }
            this.radStrands[act.ri] = st;
          }
          const k = (t - 0.56) / 0.44;
          const pos = this.radStrands[act.ri]
            ? w.sampleStrand(this.radStrands[act.ri], 1 - k)
            : { x: lerp(target.x, hn.x, k), y: lerp(target.y, hn.y, k), z: lerp(target.z, hn.z, k) };
          cue.x = pos.x; cue.y = pos.y; cue.z = pos.z;
          cue.angle = rad.ang + Math.PI;
          cue.mode = 'walk';
          this.dragAnchor = null;
          // Show thin provisional thread being reeled up ahead of the spider while she walks back!
          if (!fast && k < 0.94) {
            this.provisional = { ax: pos.x, ay: pos.y, az: pos.z + 1.5, bx: hn.x, by: hn.y, bz: hn.z };
          } else {
            this.provisional = null;
          }
        }
        if (fast) this.provisional = null;
        break;
      }
      case 'lay_hub_seg': {
        const p0 = this._radPoint(act.prev.ri, act.prev.u);
        const p1 = this._radPoint(act.cur.ri, act.cur.u);
        cue.x = lerp(p0.x, p1.x, t); cue.y = lerp(p0.y, p1.y, t); cue.z = lerp(p0.z, p1.z, t);
        cue.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        cue.mode = t > 0.72 ? 'attach' : 'walk';
        this.dragAnchor = this.lastSpiralNode || p0;
        if (!previewOnly && t >= 0.85 && !this._attachedInStep) {
          this._attachedInStep = true;
          const rSt0 = this.radStrands[act.prev.ri];
          const rSt1 = this.radStrands[act.cur.ri];
          const n0 = this.lastSpiralNode || w.attachToStrand(rSt0, p0.x, p0.y, 'Moyeu', false);
          const n1 = w.attachToStrand(rSt1, p1.x, p1.y, 'Attache moyeu', false);
          this._commitAttach(n1, n0, SILK_MA, 'hub', 'Moyeu', fast, { subdivs: 1, prestress: 0.068, radius: 0.2 });
          this.lastSpiralNode = n1;
        }
        break;
      }
      case 'lay_aux_seg': {
        const p0 = this._radPoint(act.prev.ri, act.prev.u);
        const p1 = this._radPoint(act.cur.ri, act.cur.u);
        const walkK = smoothstep(0, 0.70, t);
        cue.x = lerp(p0.x, p1.x, walkK); cue.y = lerp(p0.y, p1.y, walkK); cue.z = lerp(p0.z, p1.z, walkK);
        cue.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        cue.anchorFrom = p0;
        cue.reachTo = p1;
        if (t < 0.70) {
          cue.mode = 'walk';
        } else {
          const ap = (t - 0.70) / 0.30;
          cue.mode = 'attach';
          cue.attachPhase = ap;
          cue.abdomenYaw = Math.sin(ap * Math.PI) * 0.42;
          cue.abdomenDip = Math.sin(ap * Math.PI) * 0.55;
        }
        this.dragAnchor = this.lastAuxNode || p0;
        this.dragKind = SILK_MI;
        if (!previewOnly && t >= 0.84 && !this._attachedInStep) {
          this._attachedInStep = true;
          const n0 = this.lastAuxNode || w.attachToStrand(this.radStrands[act.prev.ri], p0.x, p0.y, 'Départ auxiliaire', false);
          const n1 = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, `Auxiliaire · rayon ${act.cur.ri + 1}`, !fast);
          const st = this._commitAttach(n1, n0, SILK_MI, 'aux', 'Spirale auxiliaire', fast, {
            segLen: 26, prestress: 0.048, radius: 0.15, populateDrops: false,
          });
          this.auxStrands.set(act.seq, st);
          this.lastAuxNode = n1;
          this.dragAnchor = n1;
        }
        break;
      }
      case 'lay_cap_seg': {
        if (act.chainBreak) {
          // Nouveau départ dans un autre lobe : l'araignée y va à pied, le long du rayon vers le moyeu, autour
          // de la zone libre de rayon en rayon, puis vers l'extérieur le long du rayon d'arrivée (pas de saut).
          const path = this._trajetLobe(act.prev, act.cur);
          const k = clamp(t / 0.86, 0, 1);
          const q = orbeSuivreChemin(path, smoothstep(0, 1, k));
          cue.x = q.x; cue.y = q.y; cue.z = q.z;
          cue.angle = q.ang;
          cue.mode = t < 0.86 ? 'walk' : 'attach';
          this.dragAnchor = null;
          if (!previewOnly && t >= 0.86 && !this._attachedInStep) {
            this._attachedInStep = true;
            const p1 = this._radPoint(act.cur.ri, act.cur.u);
            const nStart = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, 'Nouveau départ de la spirale', !fast);
            this.lastCapNode = nStart;
            this.dragAnchor = nStart;
          }
          break;
        }
        // THE SIGNATURE HERO MOMENT!
        // 1) 0.00 -> 0.52: Spider steps across the void from prev radius to cur radius
        //    (front leg reaches & grips cur radius, rear leg maintains contact on prev radius,
        //    body slightly shifted inward along nearest auxiliary bridge; leg IV draws sticky silk!).
        // 2) 0.52 -> 0.84: Deliberate cementing pause! Abdomen pivots & dips toward the radius,
        //    silk touches and bonds at t = 0.72 -> splitEdge + tug impulse -> 2 existing threads twitch!
        // 3) 0.84 -> 1.00: Spider lifts abdomen, eats/removes passed auxiliary segment, begins leaning onward.
        const p0 = this._radPoint(act.prev.ri, act.prev.u);
        const p1 = this._radPoint(act.cur.ri, act.cur.u);
        const h = w.hubNode || p.hub;
        // Spider walks slightly closer to hub than the sticky thread (using inner aux loop as scaffolding!)
        const in0x = lerp(p0.x, h.x, 0.075), in0y = lerp(p0.y, h.y, 0.075);
        const in1x = lerp(p1.x, h.x, 0.075), in1y = lerp(p1.y, h.y, 0.075);
        const travelAng = Math.atan2(in1y - in0y, in1x - in0x);
        // Side sign: which side of the spider faces outward toward the attachment point p1
        const cross = (in1x - in0x) * (p1.y - in1y) - (in1y - in0y) * (p1.x - in1x);
        const outSign = cross >= 0 ? 1 : -1;

        cue.anchorFrom = p0;
        cue.reachTo = p1;

        if (t < 0.52) {
          const k = smoothstep(0, 1, t / 0.52);
          cue.x = lerp(in0x, in1x, k);
          cue.y = lerp(in0y, in1y, k);
          cue.z = lerp(p0.z, p1.z, k);
          cue.angle = travelAng;
          cue.mode = 'walk';
          cue.pullLeg4 = true;
          cue.abdomenYaw = -outSign * 0.14 * Math.sin(k * Math.PI);
          this.dragAnchor = this.lastCapNode || p0;
          this.dragKind = SILK_FLAG;
        } else if (t < 0.84) {
          const ap = (t - 0.52) / 0.32;
          cue.x = in1x; cue.y = in1y; cue.z = p1.z;
          // Body pivots subtly so spinnerets swing right over p1 on the outer side of the radius!
          const swing = Math.sin(ap * Math.PI);
          cue.angle = travelAng + outSign * swing * 0.24;
          cue.abdomenYaw = -outSign * swing * 0.62;
          cue.abdomenDip = Math.sin(Math.min(1, ap * 1.45) * Math.PI) * 0.85;
          cue.attachPhase = ap;
          cue.mode = 'attach';
          cue.pullLeg4 = ap < 0.55;
          cue.spinneretTo = ap > 0.32 && ap < 0.78 ? p1 : null;
          this.dragAnchor = this.lastCapNode || p0;
          this.dragKind = SILK_FLAG;
        } else {
          const k = (t - 0.84) / 0.16;
          cue.x = in1x; cue.y = in1y; cue.z = p1.z;
          cue.angle = travelAng;
          cue.mode = act.eatAux.length ? 'eat' : 'walk';
          cue.abdomenYaw = -outSign * (1 - k) * 0.12;
          this.dragAnchor = this.lastCapNode;
          this.dragKind = SILK_FLAG;
        }

        if (act.chainBreak && t < 0.70) this.dragAnchor = null;
        if (!previewOnly && t >= 0.70 && !this._attachedInStep) {
          this._attachedInStep = true;
          if (act.chainBreak) {
            const nStart = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, 'Nouvel anneau sacré', !fast);
            this.lastCapNode = nStart;
            this.dragAnchor = nStart;
          } else {
            const n0 = this.lastCapNode || w.attachToStrand(this.radStrands[act.prev.ri], p0.x, p0.y, 'Départ capture', false);
            const n1 = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, `Capture · rayon ${act.cur.ri + 1}`, !fast);
            const crib = p.espece && p.espece.soieCapture === 'cribellee';
            const st = this._commitAttach(n1, n0, crib ? SILK_CRIB : SILK_FLAG, 'capture', `Capture · rayon ${act.cur.ri + 1}`, fast, {
              subdivs: 2, prestress: crib ? 0.012 : 0.03, radius: p.isMagic ? 0.3 : (crib ? 0.34 : 0.12),
              ea: crib ? 3.0e5 : 2.1e5, windlass: !crib, nodeMass: 0.34,
              sag: act.sag || 0, zArc: act.zArc || 0, uOffset: this.capUOffset, populateDrops: false,
            });
            if (st) this.capUOffset = st.uEnd;
            this.lastCapNode = n1;
            this.dragAnchor = n1;
          }
        }
        if (!previewOnly && t >= 0.86 && !this._eatenInStep && act.eatAux.length) {
          this._eatenInStep = true;
          for (const seq of act.eatAux) {
            const auxSt = this.auxStrands.get(seq);
            if (auxSt && auxSt.active) {
              // Remove auxiliary segment bit-by-bit, leaving tiny curled fluff on the radii!
              w.removeStrand(auxSt, true);
              if (!fast && auxSt.b) w.impulse(auxSt.b, 0, 10, 22);
            }
          }
        }
        break;
      }
      case 'eat_remaining_aux': {
        const hn = w.hubNode || p.hub;
        const from = this.lastCapNode || hn;
        cue.x = lerp(from.x, hn.x, smoothstep(0, 1, t));
        cue.y = lerp(from.y, hn.y, smoothstep(0, 1, t));
        cue.z = lerp(from.z || 0, hn.z || 0, t);
        cue.angle = Math.atan2(hn.y - from.y, hn.x - from.x);
        cue.mode = 'walk';
        this.dragAnchor = null;
        if (!previewOnly && t >= 0.6 && !this._attachedInStep) {
          this._attachedInStep = true;
          for (const [, st] of this.auxStrands) {
            if (st && st.active) w.removeStrand(st, true);
          }
        }
        break;
      }
      case 'lay_sigil_seg': {
        const p0 = this._radPoint(act.prev.ri, act.prev.u);
        const p1 = this._radPoint(act.cur.ri, act.cur.u);
        const k = smoothstep(0, 0.72, t);
        cue.x = lerp(p0.x, p1.x, k);
        cue.y = lerp(p0.y, p1.y, k);
        cue.z = lerp(p0.z, p1.z, k) + 1.5;
        cue.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        cue.anchorFrom = p0; cue.reachTo = p1;
        cue.mode = t > 0.68 ? 'attach' : 'walk';
        if (t > 0.68) {
          const ap = (t - 0.68) / 0.32;
          cue.abdomenDip = Math.sin(ap * Math.PI) * 0.75;
          cue.abdomenYaw = Math.sin(ap * Math.PI) * 0.35;
        }
        this.dragAnchor = t < 0.76 ? p0 : p1;
        this.dragKind = SILK_SIGIL;
        if (!previewOnly && t >= 0.76 && !this._attachedInStep) {
          this._attachedInStep = true;
          const n0 = w.attachToStrand(this.radStrands[act.prev.ri], p0.x, p0.y, act.label, false);
          const n1 = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, act.label, !fast);
          this._commitAttach(n1, n0, SILK_SIGIL, 'sigil', act.label, fast, {
            segLen: 20, prestress: 0.084, radius: 0.3, ea: 8.6e6, zArc: 3.5, populateDrops: true,
          });
          this.dragAnchor = null;
        }
        break;
      }
      case 'lay_secondary': {
        // Rayon secondaire en Y : sortie le long du rayon parent jusqu'à la jonction, montée au cadre,
        // attache, puis retour en posant le rayon jusqu'à la jonction et au moyeu.
        const hn = w.hubNode || p.hub;
        const rad = p.radii[act.ri];
        const pSt = this.radStrands[act.parent];
        const J = pSt ? w.sampleStrand(pSt, rad.ju) : { x: rad.jx, y: rad.jy, z: rad.jz };
        const fStrand = this.frameStrands[rad.frameEdgeIdx];
        const F = fStrand ? w.sampleStrand(fStrand, rad.frameEdgeT) : { x: rad.fx, y: rad.fy, z: rad.fz };
        let pos;
        if (t < 0.3) {
          const k = t / 0.3;
          pos = pSt ? w.sampleStrand(pSt, rad.ju * k) : { x: lerp(hn.x, J.x, k), y: lerp(hn.y, J.y, k), z: lerp(hn.z, J.z, k) };
          cue.angle = p.radii[act.parent].ang; cue.mode = 'walk'; this.dragAnchor = hn; this.dragKind = SILK_DRAG;
        } else if (t < 0.55) {
          const k = (t - 0.3) / 0.25;
          pos = { x: lerp(J.x, F.x, k), y: lerp(J.y, F.y, k), z: lerp(J.z, F.z, k) };
          cue.angle = Math.atan2(F.y - J.y, F.x - J.x); cue.mode = k > 0.75 ? 'attach' : 'walk'; this.dragAnchor = J;
        } else {
          if (!previewOnly && !this._attachedInStep) {
            this._attachedInStep = true;
            const jn = pSt ? w.attachToStrand(pSt, J.x, J.y, `Jonction en Y · rayon ${act.ri + 1}`, false) : w.addNode(J.x, J.y, J.z, 1, 'radius');
            const fn = fStrand ? w.attachToStrand(fStrand, F.x, F.y, `Rayon secondaire ${act.ri + 1} sur cadre`, !fast) : w.addNode(F.x, F.y, F.z, 1, 'frame');
            const st = this._commitAttach(fn, jn, SILK_MA, 'radius', `Rayon secondaire ${act.ri + 1}`, fast, {
              radiusIdx: act.ri, segLen: 30, prestress: 0.06, radius: 0.16,
            });
            this.radStrands[act.ri] = st; // brin orienté de la jonction (u = 0) au cadre (u = 1)
          }
          const k = (t - 0.55) / 0.45;
          pos = { x: lerp(F.x, hn.x, k), y: lerp(F.y, hn.y, k), z: lerp(F.z, hn.z, k) };
          if (k < 0.5) pos = { x: lerp(F.x, J.x, k * 2), y: lerp(F.y, J.y, k * 2), z: lerp(F.z, J.z, k * 2) };
          else pos = pSt ? w.sampleStrand(pSt, rad.ju * (1 - (k - 0.5) * 2)) : pos;
          cue.angle = rad.ang + Math.PI; cue.mode = 'walk'; this.dragAnchor = null;
        }
        cue.x = pos.x; cue.y = pos.y; cue.z = pos.z;
        break;
      }
      case 'lay_stab_seg': {
        // Stabilimentum : ruban de soie aciniforme en zigzag serré entre deux rayons voisins
        const p0 = this._radPoint(act.prev.ri, act.prev.u);
        const p1 = this._radPoint(act.cur.ri, act.cur.u);
        const k = smoothstep(0, 0.8, t);
        cue.x = lerp(p0.x, p1.x, k); cue.y = lerp(p0.y, p1.y, k); cue.z = lerp(p0.z, p1.z, k) + 1;
        cue.angle = Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI * 0.5;
        cue.mode = t > 0.7 ? 'attach' : 'walk';
        this.dragAnchor = t < 0.8 ? p0 : null;
        this.dragKind = SILK_ACI;
        if (!previewOnly && t >= 0.8 && !this._attachedInStep) {
          this._attachedInStep = true;
          const n0 = w.attachToStrand(this.radStrands[act.prev.ri], p0.x, p0.y, 'Stabilimentum', false);
          const n1 = w.attachToStrand(this.radStrands[act.cur.ri], p1.x, p1.y, 'Stabilimentum', false);
          this._commitAttach(n1, n0, SILK_ACI, 'stabilimentum', 'Stabilimentum', true, {
            subdivs: 1, prestress: 0.0, radius: 0.22, ea: 1.2e6, windlass: false, populateDrops: false, alpha: 0.6,
          });
        }
        break;
      }
      case 'lay_signal': {
        // Fil-signal (zygielle) : du moyeu à la retraite à travers le secteur libre ; l'araignée s'y retire.
        const hn = w.hubNode || p.hub;
        const S = p.signal;
        const k = smoothstep(0, 1, t);
        cue.x = lerp(hn.x, S.x, k); cue.y = lerp(hn.y, S.y, k); cue.z = lerp(hn.z || 0, S.z, k);
        cue.angle = Math.atan2(S.y - hn.y, S.x - hn.x);
        cue.mode = 'walk';
        this.dragAnchor = t < 0.97 ? hn : null;
        this.dragKind = SILK_MA;
        if (!previewOnly && t >= 0.97 && !this._attachedInStep && w.hubNode) {
          this._attachedInStep = true;
          const rn = w.addNode(S.x, S.y, S.z, 1.5, 'retraite');
          rn.pinToPos(S.x, S.y, S.z);
          w.markJunction(rn, 'Retraite', !fast);
          this.signalStrand = w.addStrand(w.hubNode, rn, { kind: SILK_MA, role: 'signal', segLen: 30, prestress: 0.07, radius: 0.28, populateDrops: false });
          this.retreatNode = rn;
        }
        break;
      }
      case 'finish_hub': {
        const hn = w.hubNode || p.hub;
        const ang = t * TAU * 1.25;
        const rad = lerp(11, 2, t);
        cue.x = hn.x + Math.cos(ang) * rad;
        cue.y = hn.y + Math.sin(ang) * rad;
        cue.z = hn.z || 0;
        cue.angle = ang + Math.PI * 0.5;
        cue.mode = 'tighten';
        this.dragAnchor = null;
        break;
      }
      case 'settle_wait': {
        const hn = this.retreatNode || w.hubNode || p.hub;
        cue.x = hn.x; cue.y = hn.y; cue.z = hn.z || 0;
        cue.angle = lerp(cue.angle, Math.PI * 0.5, fast ? 1 : 0.15); // head-down posture!
        cue.mode = 'wait';
        this.dragAnchor = null;
        break;
      }
    }
  }
}

// ---------- Support Edit Overlay ----------
function drawSupportOverlay(ctx, world, activeDrag) {
  ctx.save();
  // Soft dashed bridge line & preview hull
  const p0 = world.getStem(world.primaries[0].stemId).sample(world.primaries[0].s);
  const p1 = world.getStem(world.primaries[1].stemId).sample(world.primaries[1].s);
  const s0 = worldToScreen(p0.x, p0.y, p0.z);
  const s1 = worldToScreen(p1.x, p1.y, p1.z);
  const val = validateAnchors(world);
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = val.ok ? 'rgba(240,201,125,0.68)' : 'rgba(240,148,88,0.85)';
  ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
  ctx.setLineDash([]);

  const drawPin = (sx, sy, primary, label, hi) => {
    ctx.beginPath();
    ctx.arc(sx, sy, hi ? 15 : 12, 0, TAU);
    ctx.fillStyle = primary ? 'rgba(240,201,125,0.28)' : 'rgba(157,194,166,0.24)';
    ctx.fill();
    ctx.lineWidth = hi ? 2.4 : 1.8;
    ctx.strokeStyle = primary ? (val.ok ? '#f0c97d' : '#f09458') : '#9dc2a6';
    ctx.stroke();
    ctx.fillStyle = '#fff8e8';
    ctx.font = '600 12px "Voyages Sans", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, sx, sy);
  };
  drawPin(s0.x, s0.y, true, 'A', activeDrag && activeDrag.kind === 'primary' && activeDrag.idx === 0);
  drawPin(s1.x, s1.y, true, 'B', activeDrag && activeDrag.kind === 'primary' && activeDrag.idx === 1);
  world.extras.forEach((ex, i) => {
    const pe = world.getStem(ex.stemId).sample(ex.s);
    const se = worldToScreen(pe.x, pe.y, pe.z);
    drawPin(se.x, se.y, false, String(i + 1), activeDrag && activeDrag.kind === 'extra' && activeDrag.idx === i);
  });
  ctx.restore();
}
