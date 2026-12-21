/* Voyages — briques/houle · FOND : la carte du fond marin, ses formes prêtes, ses pinceaux (CONTRAT.md § 1)
 *
 *   FOND.creer({ nx, ny, dx, origine?, z0?, mat? })            → FOND (fond plat à z0)
 *   FOND.construire(grille, [PRIM])                          → FOND (les primitives posées dans l'ordre ; la recette est gardée)
 *   FOND.poser(fond, PRIM)                                    pose une primitive de plus (formes prêtes de « Façonner »)
 *   FOND.pinceau(fond, { outil, x, y, rayon, force, cible? }) → rectangle modifié { i0, j0, i1, j1 } ou null
 *       outils : relever, creuser, aplanir (vers `cible`, ou la moyenne sous le pinceau), lisser, sillon (creuse et rejette
 *       le sable sur les bords, volume conservé), digue (monte vers `cible`, flancs raides)
 *   FOND.ebouler(fond, rect?, iterations?)                    le sable ne tient pas plus raide que son angle de repos
 *   FOND.profil(fond, x1, y1, x2, y2, n)                      → { x, z, mat } coupe le long d'un segment (le bassin prend le profil d'un lieu)
 *   FOND.vers1D(fond, x1, y1, x2, y2, dx)                     → FOND à ny = 1 (même coupe, en carte pour HOULE)
 *   FOND.exporter(fond) → objet JSON compact ; FOND.importer(obj) → FOND ; FOND.copier(fond)
 *   FOND.hauteur(fond, x, y)                                  altitude interpolée ; FOND.MATIERES
 * Repère : i le long du rivage, j de la terre vers le large ; x = origine.x + (i + ½)·dx, y = origine.y + (j + ½)·dx.
 * Écrit pour Voyages (dépôt GPL-3.0). Sans dépendance ; marche en page, en worker et sous Node.
 */
/* exported HOULE_FOND_FABRIQUE */
function HOULE_FOND_FABRIQUE(g) {   // fabrique nommée : son texte est recopié dans le worker de HOULE
  'use strict';
  const MATIERES = [
    { nom: 'sable', manning: 0.022, repos: 32, couleur: '#d9c9a3' }, { nom: 'roche', manning: 0.035, repos: 70, couleur: '#5d5a55' },
    { nom: 'corail', manning: 0.04, repos: 75, couleur: '#c9b7a0' }, { nom: 'galets', manning: 0.03, repos: 38, couleur: '#9a948a' },
    { nom: 'vase', manning: 0.02, repos: 15, couleur: '#6f6650' }, { nom: 'herbier', manning: 0.045, repos: 30, couleur: '#4f6b3c' },
    { nom: 'béton', manning: 0.013, repos: 90, couleur: '#b5b1aa' }, { nom: 'sable mobile', manning: 0.022, repos: 30, couleur: '#d4c196' }];
  const MAT = { sable: 0, roche: 1, corail: 2, galets: 3, vase: 4, herbier: 5, beton: 6, 'béton': 6, mobile: 7 };

  const lisse = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const bosse = (t) => { t = Math.abs(t); return t >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * t); };   // 1 au centre, 0 à |t| = 1
  const rad = (d) => ((d || 0) * Math.PI) / 180;

  function creer(o) {
    const n = o.nx * o.ny;
    const f = { nx: o.nx, ny: o.ny, dx: o.dx, origine: { x: (o.origine && o.origine.x) || 0, y: (o.origine && o.origine.y) || 0 },
      z: new Float32Array(n).fill(o.z0 === undefined ? -5 : o.z0), mat: new Uint8Array(n).fill(o.mat || 0), niveau: o.niveau || 0,
      fige: null, primitives: [], nom: o.nom || '' };
    return f;
  }
  const xc = (f, i) => f.origine.x + (i + 0.5) * f.dx;
  const yc = (f, j) => f.origine.y + (j + 0.5) * f.dx;
  /* repère tourné du rivage : x' le long, y' vers le large (angle en degrés, sens trigonométrique) */
  const tourne = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + y * s, -x * s + y * c]; };

  /* distance d'un point à un segment, et position le long (0..1) */
  function distSeg(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1e-12;
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / l2));
    const dx = px - (x1 + t * vx), dy = py - (y1 + t * vy);
    return [Math.sqrt(dx * dx + dy * dy), t];
  }
  function distPoly(px, py, pts) {
    let d = Infinity;
    for (let k = 0; k + 1 < pts.length; k++) d = Math.min(d, distSeg(px, py, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1])[0]);
    return d;
  }
  function dansPoly(px, py, pts) {
    let dedans = false;
    for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
      const [xa, ya] = pts[a], [xb, yb] = pts[b];
      if ((ya > py) !== (yb > py) && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) dedans = !dedans;
    }
    return dedans;
  }
  /* bruit de valeurs fractal, déterministe */
  function bruit(x, y, graine) {
    const h = (ix, iy) => { let n = (ix * 374761393 + iy * 668265263 + graine * 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  const fbm = (x, y, graine) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { s += a * (bruit(x * f, y * f, graine + o) - 0.5); a *= 0.5; f *= 2; } return s; };

  /* une primitive au point (x, y) : { v, w, mode } ; mode 'pose' (v = altitude visée, w = poids) ou 'ajout' (v = écart) */
  function evaluer(p, x, y, zLocal) {
    const a = rad(p.angle);
    switch (p.type) {
      case 'plan': { const yp = tourne(x, y, a)[1]; return { v: (p.z0 || 0) - (p.pente || 0) * yp, w: 1, mode: 'pose' }; }
      case 'profil': {
        const yp = tourne(x, y, a)[1], pts = p.points;
        if (yp <= pts[0][0]) return { v: pts[0][1], w: 1, mode: 'pose' };
        for (let k = 0; k + 1 < pts.length; k++) if (yp <= pts[k + 1][0]) {
          const t = (yp - pts[k][0]) / (pts[k + 1][0] - pts[k][0]);
          return { v: pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (p.lisse === false ? t : lisse(t)), w: 1, mode: 'pose' };
        }
        return { v: pts[pts.length - 1][1], w: 1, mode: 'pose' };
      }
      case 'marche': {
        const [xp, yp] = tourne(x, y, a);
        const y0 = p.y + (p.courbure || 0) * xp * xp;
        const t = lisse((yp - (y0 - p.largeur / 2)) / Math.max(1e-6, p.largeur));
        return { v: p.z1 + (p.z2 - p.z1) * t, w: 1, mode: 'pose' };
      }
      case 'gauss': {
        const [xp, yp] = tourne(x - p.x, y - p.y, a);
        return { v: p.hauteur * Math.exp(-((xp / p.rx) ** 2) - ((yp / (p.ry || p.rx)) ** 2)), w: 1, mode: 'ajout' };
      }
      case 'crete': case 'canyon': {
        const [d, t] = distSeg(x, y, p.x1, p.y1, p.x2, p.y2);
        // les deux bouts s'arrondissent ; le canyon se creuse, la crête se lève
        const bout = Math.min(1, Math.min(t, 1 - t) * Math.hypot(p.x2 - p.x1, p.y2 - p.y1) / Math.max(1e-6, p.largeur) + 0.5);
        const amp = p.type === 'canyon' ? -(p.profondeur || 0) : (p.hauteur || 0);
        return { v: amp * bosse(d / (p.largeur / 2)) * (p.type === 'canyon' ? 1 : bout), w: 1, mode: 'ajout' };
      }
      case 'barre': {
        const [xp, yp] = tourne(x, y, a);
        const on = p.ondulation ? p.ondulation.amplitude * Math.sin((2 * Math.PI * xp) / p.ondulation.longueur + (p.ondulation.phase || 0)) : 0;
        return { v: p.hauteur * bosse((yp - p.y - on) / (p.largeur / 2)), w: 1, mode: 'ajout' };
      }
      // chenal : creusé jusqu'à la profondeur `profondeur` sous le niveau 0 (jamais relevé), raccord doux sur les bords
      case 'chenal': return { v: -(p.profondeur || 0), w: bosse(distPoly(x, y, p.points) / (p.largeur / 2)), mode: 'min' };
      case 'digue': {
        const [d] = distSeg(x, y, p.x1, p.y1, p.x2, p.y2);
        const w = 1 - lisse((d - p.largeur / 2) / Math.max(p.largeur * 0.35, 1e-6) + 0.5);
        return { v: p.sommet, w, mode: 'max' };
      }
      case 'recif': {
        const dedans = dansPoly(x, y, p.points);
        const d = dedans ? 0 : distPoly(x, y, p.points.concat([p.points[0]]));
        const w = dedans ? 1 : 1 - lisse(d / Math.max(1e-6, p.bord || 10));
        return { v: p.z, w, mode: 'pose' };
      }
      case 'bruit': {
        const prof = Math.max(0, -zLocal);
        const amp = Math.min(p.amplitude || 0, 0.05 * prof + 0.02);
        return { v: 2 * amp * fbm(x / (p.echelle || 10), y / (p.echelle || 10), p.graine || 1), w: 1, mode: 'ajout' };
      }
      default: return { v: 0, w: 0, mode: 'ajout' };
    }
  }

  function poser(f, p) {
    const op = p.op || null, matI = p.mat === undefined ? null : (typeof p.mat === 'string' ? MAT[p.mat] : p.mat);
    for (let j = 0; j < f.ny; j++) for (let i = 0; i < f.nx; i++) {
      const k = j * f.nx + i, z = f.z[k];
      if (f.fige && f.fige[k] && p.type !== 'digue') continue;
      // bassin (ny = 1) : la coordonnée « vers le large » des primitives est x, la distance au batteur
      const r = f.ny === 1 ? evaluer(p, 0, xc(f, i), z) : evaluer(p, xc(f, i), yc(f, j), z);
      if (!r.w) continue;
      let nz = z;
      const mode = op === 'ajouter' || op === 'creuser' ? 'ajout' : op === 'poser' ? 'pose' : op || r.mode;
      if (mode === 'ajout') nz = z + (op === 'creuser' ? -Math.abs(r.v) : r.v) * r.w;
      else if (mode === 'pose') nz = z + (r.v - z) * r.w;
      else if (mode === 'max') nz = z + r.w * Math.max(0, r.v - z);
      else if (mode === 'min') nz = z + r.w * Math.min(0, r.v - z);
      f.z[k] = nz;
      if (matI !== null && (mode === 'ajout' ? Math.abs(r.v * r.w) > 0.05 : r.w > 0.5)) f.mat[k] = matI;
      if (p.type === 'digue' && r.w > 0.5 && p.figer !== false) { if (!f.fige) f.fige = new Uint8Array(f.nx * f.ny); f.fige[k] = 1; }
    }
    f.primitives.push(JSON.parse(JSON.stringify(p)));
    return f;
  }

  function construire(grille, prims, o) {
    const f = creer(Object.assign({ z0: -10 }, grille, o || {}));
    f.primitives = [];
    for (const p of prims || []) poser(f, p);
    return f;
  }

  function hauteur(f, x, y) {
    const fi = Math.max(0, Math.min(f.nx - 1.000001, (x - f.origine.x) / f.dx - 0.5));
    const fj = f.ny === 1 ? 0 : Math.max(0, Math.min(f.ny - 1.000001, (y - f.origine.y) / f.dx - 0.5));
    const i = Math.floor(fi), j = Math.floor(fj), tx = fi - i, ty = fj - j;
    const k = j * f.nx + i, i1 = Math.min(i + 1, f.nx - 1) - i, j1 = f.ny === 1 ? 0 : f.nx;
    const a = f.z[k], b = f.z[k + i1], c = f.z[k + j1], d = f.z[k + j1 + i1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }

  /* ── pinceaux ── */
  function pinceau(f, o) {
    const r = Math.max(f.dx, o.rayon || 3 * f.dx), force = o.force === undefined ? 1 : o.force;
    const i0 = Math.max(0, Math.floor((o.x - r - f.origine.x) / f.dx)), i1 = Math.min(f.nx - 1, Math.ceil((o.x + r - f.origine.x) / f.dx));
    const j0 = f.ny === 1 ? 0 : Math.max(0, Math.floor((o.y - r - f.origine.y) / f.dx)), j1 = f.ny === 1 ? 0 : Math.min(f.ny - 1, Math.ceil((o.y + r - f.origine.y) / f.dx));
    if (i1 < i0 || j1 < j0) return null;
    const poids = (i, j) => { const d = Math.hypot(xc(f, i) - o.x, f.ny === 1 ? 0 : yc(f, j) - o.y) / r; return d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * d); };
    const libre = (k) => !(f.fige && f.fige[k]);
    const pas = force * Math.max(0.05, 0.08 * r);   // mètres par application, à force 1
    let cible = o.cible;
    if (o.outil === 'aplanir' && cible === undefined) {
      let s = 0, w = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p = poids(i, j); s += p * f.z[j * f.nx + i]; w += p; }
      cible = w ? s / w : 0;
    }
    const copie = o.outil === 'lisser' ? f.z.slice() : null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * f.nx + i, p = poids(i, j);
      if (!p || !libre(k)) continue;
      switch (o.outil) {
        case 'relever': f.z[k] += pas * p; break;
        case 'creuser': f.z[k] -= pas * p; break;
        case 'aplanir': f.z[k] += (cible - f.z[k]) * Math.min(1, 0.35 * force * p); break;
        case 'digue': f.z[k] += Math.max(0, (cible === undefined ? f.niveau + 1 : cible) - f.z[k]) * Math.min(1, 0.5 * force * (p > 0.3 ? 1 : p / 0.3)); break;
        case 'lisser': {
          let s = 0, w = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= f.nx || jj >= f.ny) continue; s += copie[jj * f.nx + ii]; w++;
          }
          f.z[k] += (s / w - copie[k]) * Math.min(1, 0.6 * force * p); break;
        }
        case 'sillon': {
          // creuse au centre (|d| < r/2), rejette sur les bords (r/2 < |d| < r) : le volume ne change pas
          const d = Math.hypot(xc(f, i) - o.x, f.ny === 1 ? 0 : yc(f, j) - o.y) / r;
          const prof = d < 0.5 ? -Math.cos(Math.PI * d) : (d < 1 ? 0.5 * Math.sin(Math.PI * (d - 0.5) * 2) * 0.67 : 0);
          f.z[k] += pas * prof; break;
        }
        default: break;
      }
    }
    const rect = { i0, j0, i1, j1 };
    if (o.ebouler !== false) ebouler(f, rect, 6);
    return rect;
  }

  /* éboulement : chaque couple de voisines plus raide que l'angle de repos du plus meuble des deux échange la moitié de l'excès */
  function ebouler(f, rect, iterations) {
    const r = rect || { i0: 0, j0: 0, i1: f.nx - 1, j1: f.ny - 1 };
    const m = 2;
    const i0 = Math.max(0, r.i0 - m), i1 = Math.min(f.nx - 1, r.i1 + m), j0 = Math.max(0, r.j0 - m), j1 = Math.min(f.ny - 1, r.j1 + m);
    const tanR = MATIERES.map((q) => Math.tan(rad(Math.min(89, q.repos))));
    let bouge = 0;
    for (let it = 0; it < (iterations || 4); it++) {
      bouge = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * f.nx + i;
        const voisins = [[i + 1, j], [i, j + 1]];
        for (const [ii, jj] of voisins) {
          if (ii > i1 || jj > j1 || jj >= f.ny) continue;
          const q = jj * f.nx + ii;
          const lim = Math.min(tanR[f.mat[k]] || 0.6, tanR[f.mat[q]] || 0.6) * f.dx;
          const dz = f.z[k] - f.z[q];
          if (Math.abs(dz) <= lim) continue;
          const ex = (Math.abs(dz) - lim) * 0.5 * Math.sign(dz);
          const hautK = dz > 0;
          // seul ce qui est meuble (sable, galets, vase, sable mobile) coule ; la roche, le corail et le béton tiennent
          const src = hautK ? k : q, meuble = [0, 3, 4, 7].includes(f.mat[src]);
          if (!meuble || (f.fige && (f.fige[k] || f.fige[q]))) continue;
          f.z[k] -= ex * 0.5; f.z[q] += ex * 0.5; bouge++;
        }
      }
      if (!bouge) break;
    }
    return bouge;
  }

  function profil(f, x1, y1, x2, y2, n) {
    const x = new Float32Array(n), z = new Float32Array(n), mat = new Uint8Array(n);
    const L = Math.hypot(x2 - x1, y2 - y1);
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0 : (k + 0.5) / n, px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
      x[k] = t * L; z[k] = hauteur(f, px, py);
      const i = Math.max(0, Math.min(f.nx - 1, Math.floor((px - f.origine.x) / f.dx))), j = f.ny === 1 ? 0 : Math.max(0, Math.min(f.ny - 1, Math.floor((py - f.origine.y) / f.dx)));
      mat[k] = f.mat[j * f.nx + i];
    }
    return { x, z, mat };
  }
  function vers1D(f, x1, y1, x2, y2, dx) {
    const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(8, Math.round(L / dx));
    const p = profil(f, x1, y1, x2, y2, n);
    const g = creer({ nx: n, ny: 1, dx: L / n, niveau: f.niveau, nom: (f.nom || '') + ' (coupe)' });
    g.z.set(p.z); g.mat.set(p.mat);
    return g;
  }

  /* ── échange (coffre, export) : altitudes en Int16 avec un quantum, matériaux en octets, le tout en base64 ── */
  const versB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); };
  const deB64 = (b) => { const s = typeof atob === 'function' ? atob(b) : Buffer.from(b, 'base64').toString('binary'); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  function exporter(f) {
    let lo = Infinity, hi = -Infinity; for (const v of f.z) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const q = Math.max(0.001, (Math.max(Math.abs(lo), Math.abs(hi)) + 0.01) / 32000);
    const z16 = new Int16Array(f.z.length); for (let i = 0; i < f.z.length; i++) z16[i] = Math.round(f.z[i] / q);
    return { format: 'fond-1', nx: f.nx, ny: f.ny, dx: f.dx, origine: f.origine, niveau: f.niveau, nom: f.nom, quantum: q,
      z: versB64(new Uint8Array(z16.buffer)), mat: versB64(f.mat), fige: f.fige ? versB64(f.fige) : null, primitives: f.primitives };
  }
  function importer(o) {
    if (!o || o.format !== 'fond-1') throw new Error('fond : format inconnu');
    const f = creer({ nx: o.nx, ny: o.ny, dx: o.dx, origine: o.origine, niveau: o.niveau, nom: o.nom });
    const u = deB64(o.z), z16 = new Int16Array(u.buffer, u.byteOffset, u.byteLength / 2);
    for (let i = 0; i < f.z.length; i++) f.z[i] = z16[i] * o.quantum;
    f.mat.set(deB64(o.mat));
    if (o.fige) f.fige = deB64(o.fige);
    f.primitives = o.primitives || [];
    return f;
  }
  function copier(f) {
    return Object.assign({}, f, { origine: Object.assign({}, f.origine), z: f.z.slice(), mat: f.mat.slice(), fige: f.fige ? f.fige.slice() : null, primitives: JSON.parse(JSON.stringify(f.primitives || [])) });
  }

  const FOND = { creer, construire, poser, pinceau, ebouler, profil, vers1D, exporter, importer, copier, hauteur, MATIERES, MAT, evaluer };
  g.FOND = FOND;
  return FOND;
}
HOULE_FOND_FABRIQUE(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.FOND;
