// L'Herbier de l'infini — chemins/fabriquer.mjs : calcule les chemins du voyage et écrit chemins/fr-chemins.js.
// Usage : node voyages/briques/herbier/chemins/fabriquer.mjs   (quelques minutes ; résultats intermédiaires dans chemins/.cache.json)
// Tout est calculé au CPU en double précision (perturbation autour d'orbites en BigInt) :
//  - caméra des plongées (regard.mjs) : un but choisi parmi ce qu'on voit de plus beau, une courbe lisse vers lui, le but suivant
//    quand il déborde de l'écran ; près de la graine, la courbe s'écarte aussi du noir ;
//  - chemins des métamorphoses de c (Julia), contrôlés : peu d'intérieur ;
//  - plongées profondes : les buts successifs, puis, au fond, un mini-Mandelbrot trouvé par
//    sa période (domaine d'atome) et Newton en BigInt, avec l'estimation de sa taille.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { viser, courbe, PAS_BUT } from './regard.mjs';
const ICI = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
require(join(ICI, '..', 'fr-orbite.js'));
require(join(ICI, '..', 'fr-pilote.js'));
const FR = globalThis.FR, hp = FR.hp;
const CACHE = join(ICI, '.cache.json');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const garder = () => writeFileSync(CACHE, JSON.stringify(cache));

// ---------- orbites et champ au CPU ----------
function orbite64(fam, x0, y0, cr, ci, b, N) {
  const B = BigInt(b), Z = new Float64Array(2 * (N + 1));
  let x = fam === 'J' ? x0 : 0n, y = fam === 'J' ? y0 : 0n; if (fam !== 'J') { cr = x0; ci = y0; }
  let n = 0;
  for (; n <= N; n++) {
    const a = hp.nombre(x, b), c = hp.nombre(y, b); Z[2 * n] = a; Z[2 * n + 1] = c;
    if (a * a + c * c > 1e8) { n++; break; }
    const nx = ((x * x - y * y) >> B) + cr; y = ((x * y) >> (B - 1n)) + ci; x = nx;
  }
  return { Z, len: Math.min(n, N + 1) };
}
// o : { fam, x, y, b (BigInt), cr, ci (BigInt, Julia), h (petit côté), angle, W, H, maxIt } → { n (−1 intérieur), de (px) }
function champ(o) {
  const N = o.maxIt, W = o.W, H = o.H, px = o.h / Math.min(W, H), J = o.fam === 'J';
  const A = J ? orbite64('J', o.x, o.y, o.cr, o.ci, o.b, N) : orbite64('M', o.x, o.y, 0n, 0n, o.b, N);
  const Bo = J ? orbite64('M', o.cr, o.ci, 0n, 0n, o.b, N) : A;
  const n = new Float32Array(W * H), de = new Float32Array(W * H), ca = Math.cos(o.angle || 0), sa = Math.sin(o.angle || 0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const fx = (i + 0.5 - W / 2) * px, fy = (H / 2 - j - 0.5) * px, dcr = ca * fx - sa * fy, dci = sa * fx + ca * fy;
    let dr = J ? dcr : 0, di = J ? dci : 0, zr0 = 0, zi0 = 0, ddr = J ? 1 : 0, ddi = 0, m = 0, O = A, k = j * W + i, it = -1, d = 0;
    for (let t = 0; t < N; t++) {
      const zr = O.Z[2 * m] + dr, zi = O.Z[2 * m + 1] + di, mag = zr * zr + zi * zi;
      if (mag > 1e4) { const l = Math.log(mag) / 2; it = t + 1 - Math.log2(l) + (J ? 1 : 0); d = Math.sqrt(mag) * l / Math.hypot(ddr, ddi) / px; break; }
      if (mag < dr * dr + di * di || m >= O.len - 1) { dr = zr; di = zi; m = 0; O = Bo; }
      const t2 = 2 * (zr * ddr - zi * ddi) + (J ? 0 : 1); ddi = 2 * (zr * ddi + zi * ddr); ddr = t2;
      const ar = 2 * O.Z[2 * m] + dr, ai = 2 * O.Z[2 * m + 1] + di;
      const nr = ar * dr - ai * di + (J ? 0 : dcr); di = ar * di + ai * dr + (J ? 0 : dci); dr = nr; m++;
    }
    n[k] = it; de[k] = d;
    void zr0; void zi0;
  }
  return { n, de, W, H };
}
const itPour = (h) => Math.round(Math.min(60000, Math.max(1500, 600 + 400 * Math.log10(Math.max(4 / h, 1)))));

// part d'intérieur et de vide d'une sous-fenêtre (ox, oy en px du champ, w × h px)
function parts(f, cx, cy, w, h, ang) {
  let tot = 0, inter = 0, vide = 0;
  const c = Math.cos(ang || 0), s = Math.sin(ang || 0), nx = 36, ny = Math.round(36 * h / w);
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
    const u = ((a + 0.5) / nx - 0.5) * w, v = ((b + 0.5) / ny - 0.5) * h;
    const i = Math.floor(cx + c * u - s * v), j = Math.floor(cy - (s * u + c * v));
    if (i < 0 || j < 0 || i >= f.W || j >= f.H) continue;
    const k = j * f.W + i; tot++;
    if (f.n[k] < 0) inter++; else if (f.de[k] > 24 * (f.W / 140)) vide++;
  }
  return { interieur: inter / Math.max(1, tot), vide: vide / Math.max(1, tot) };
}

// ---------- décalages d'une plongée : programmation dynamique sur une grille d'écarts ----------
// seg : { fam, a: [cx, cy], b: [cx, cy], ha, hb, c? } ; renvoie [[log2 h, ox, oy]] (écarts en unités de h, repère du plan)
function decalages(seg, nom) {
  if (cache[nom]) return cache[nom];
  const b = hp.bits(Math.min(seg.ha, seg.hb)) + 16;
  const ax = hp.lire(seg.a[0], b), ay = hp.lire(seg.a[1], b), bx = hp.lire(seg.b[0], b), by = hp.lire(seg.b[1], b);
  const cr = seg.c ? hp.lire(seg.c[0], b) : 0n, ci = seg.c ? hp.lire(seg.c[1], b) : 0n;
  const la = Math.log2(seg.ha), lb = Math.log2(seg.hb), pas = 0.5 * Math.sign(lb - la), niveaux = [];
  for (let l = la; pas < 0 ? l > lb + 1e-9 : l < lb - 1e-9; l += pas) niveaux.push(l);
  niveaux.push(lb);
  const U = 50, FW = 320, FH = 320;                     // 50 px par unité (petit côté), champ 6,4 × 6,4 unités
  // écarts permis : la destination peut sortir un moment de l'écran aux échelles intermédiaires, elle y revient
  const G = seg.G || (seg.large ? [-1.8, -1.4, -1.05, -0.8, -0.6, -0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42, 0.6, 0.8, 1.05, 1.4, 1.8] : [-1.05, -0.8, -0.6, -0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42, 0.6, 0.8, 1.05]);
  const couts = [];
  for (const l of niveaux) {
    const h = 2 ** l, f = (h - seg.hb) / (seg.ha - seg.hb), F = BigInt(Math.round(Math.max(0, Math.min(1, f)) * 2 ** 48));
    const x = bx + ((ax - bx) * F >> 48n), y = by + ((ay - by) * F >> 48n);
    const fld = champ({ fam: seg.fam, x, y, b, cr, ci, h: h * FW / U, W: FW, H: FH, maxIt: itPour(h), angle: 0 });
    const ang = (seg.angle || [0, 0])[0] + ((seg.angle || [0, 0])[1] - (seg.angle || [0, 0])[0]) * (l - la) / (lb - la || 1);
    const c = [];
    for (const ox of G) for (const oy of G) {
      const cxp = FW / 2 + ox * U, cyp = FH / 2 - oy * U;
      const P = parts(fld, cxp, cyp, U, U * 2.17, ang + Math.PI / 2), L = parts(fld, cxp, cyp, U * 1.6, U, ang);   // en hauteur, le voyage tourne d'un quart de tour
      const pire = Math.max(P.interieur, L.interieur);
      c.push({ ox, oy, pire, vide: P.vide, cout: 8 * Math.max(0, pire - 0.1) + 40 * Math.max(0, pire - 0.135) + pire + (seg.poidsVide || 0.3) * P.vide + 0.12 * (ox * ox + oy * oy) });
    }
    couts.push(c);
    process.stdout.write('.');
  }
  // les deux bouts sont fixés à zéro (raccords exacts) ; transitions douces
  const n = niveaux.length, D = [], P = [];
  for (let i = 0; i < n; i++) {
    D.push([]); P.push([]);
    for (let s = 0; s < couts[i].length; s++) {
      const c = couts[i][s];
      if ((i === 0 || i === n - 1) && (c.ox || c.oy)) { D[i].push(1e9); P[i].push(-1); continue; }
      if (i === 0) { D[i].push(c.cout); P[i].push(-1); continue; }
      let best = 1e18, arg = -1;
      for (let r = 0; r < couts[i - 1].length; r++) {
        const p = couts[i - 1][r], t = D[i - 1][r] + 8 * ((p.ox - c.ox) ** 2 + (p.oy - c.oy) ** 2);
        if (t < best) { best = t; arg = r; }
      }
      D[i].push(best + c.cout); P[i].push(arg);
    }
  }
  let s = D[n - 1].indexOf(Math.min(...D[n - 1]));
  const res = [];
  for (let i = n - 1; i >= 0; i--) { const c = couts[i][s]; res.unshift([+niveaux[i].toFixed(3), c.ox, c.oy, +c.pire.toFixed(3)]); s = P[i][s]; }
  console.log(`\n${nom} : vide moyen ${(res.reduce((a, r, i) => a + couts[i].find((c) => c.ox === r[1] && c.oy === r[2]).vide, 0) / res.length).toFixed(2)}, intérieur max ${Math.max(...res.map((r) => r[3])).toFixed(3)} (sans décalage : ${Math.max(...couts.map((c) => c[Math.floor(c.length / 2)].pire)).toFixed(3)})`);
  cache[nom] = res; garder();
  return res;
}

// ---------- la caméra : une courbe lisse d'un but à l'autre (regard.mjs) ----------
// seg : { fam, a (bout large), b (bout fin), ha > hb, c?, angle, buts : [{ x, y, de, a }] (log2 h où le but est choisi, puis atteint),
//         eviter : l'intérieur noir écarte la vue, sans que le but quitte l'écran } ; renvoie [[log2 h, ox, oy]] du large au fin
const DELTA = 0.25;
function regards(seg, nom) {
  const b = hp.bits(seg.hb) + 16, L = (t) => hp.lire(t, b), ax = L(seg.a[0]), ay = L(seg.a[1]), bx = L(seg.b[0]), by = L(seg.b[1]);
  const la = Math.log2(seg.ha), lb = Math.log2(seg.hb), n = Math.max(12, Math.round((la - lb) / DELTA)) + 1, d = (la - lb) / (n - 1), l = [], T = [[], []], w = [];
  const buts = (seg.buts || []).map((q) => ({ x: L(q.x) - bx, y: L(q.y) - by, de: q.de, a: q.a }));
  // près de la graine : on s'écarte du noir (au plus 0,6 écran), jusqu'à h = 2^-5 ; ensuite seul le but compte
  const HE = 2 ** -5, e0 = seg.eviter, ex = e0 && L(e0[0]) - bx, ey = e0 && L(e0[1]) - by;
  const evite = e0 ? decalages({ fam: seg.fam, a: seg.a, b: e0, ha: seg.ha, hb: HE, angle: seg.angle, poidsVide: 1.6, G: seg.G || [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6] }, nom + (seg.G ? 'k' + seg.G.at(-1) : 'l')) : null;
  for (let i = 0; i < n; i++) {
    const v = la - i * d, h = 2 ** v; l.push(v);
    const q = buts.find((q) => v <= q.de + 1e-9 && v > q.a), s = q ? (q.de - v) / (q.de - q.a) : 1;
    let tx = q ? hp.nombre(q.x, b) / h : 0, ty = q ? hp.nombre(q.y, b) / h : 0, p = q ? 0.25 + 3 * s * s : Math.min(3, 0.3 + (la - v) * 0.5);
    if (evite && v > -5) {
      const e = evite.reduce((m, r) => (Math.abs(r[0] - v) < Math.abs(m[0] - v) ? r : m)), f = (h - HE) / (seg.ha - HE);
      tx = (hp.nombre(ax - bx - ex, b) * f + hp.nombre(ex, b)) / h + e[1]; ty = (hp.nombre(ay - by - ey, b) * f + hp.nombre(ey, b)) / h + e[2]; p = 12;
    }
    T[0].push(tx); T[1].push(ty); w.push(p);
  }
  const Y = [courbe(T[0], w, d, hp.nombre(ax - bx, b) / seg.ha), courbe(T[1], w, d, hp.nombre(ay - by, b) / seg.ha)], res = [];
  let vmax = 0, amax = 0, loin = 0, avant = null;
  for (let i = 0; i < n; i++) {
    const h = 2 ** l[i], f = (h - seg.hb) / (seg.ha - seg.hb), g = f / h;
    res.push([+l[i].toFixed(3), +(Y[0][i] - hp.nombre(ax - bx, b) * g).toFixed(4), +(Y[1][i] - hp.nombre(ay - by, b) * g).toFixed(4)]);
    loin = Math.max(loin, Math.hypot(Y[0][i] - T[0][i], Y[1][i] - T[1][i]));
    if (i + 1 < n) { const k = 2 ** -d, V = [(Y[0][i + 1] * k - Y[0][i]) / d, (Y[1][i + 1] * k - Y[1][i]) / d]; vmax = Math.max(vmax, Math.hypot(...V)); if (avant) amax = Math.max(amax, Math.hypot(V[0] - avant[0], V[1] - avant[1]) / d); avant = V; }
  }
  res[0][1] = res[0][2] = res[n - 1][1] = res[n - 1][2] = 0;
  if (evite) console.log(nom, 'bout fin vu à :', l.filter((v, i) => i < 34 && !(i % 3)).map((v) => { const i = l.indexOf(v); return `2^${v.toFixed(1)} (${(-Y[0][i]).toFixed(2)}, ${(-Y[1][i]).toFixed(2)})`; }).join(' '));
  // contrôle : part de noir et de vide le long de la courbe
  let noir = 0, vide = 0, nn = 0, detail = [];
  for (let i = 0; i < n; i += 4) {
    const h = 2 ** l[i], x = hp.ajouter(bx, b, Y[0][i] * h), y = hp.ajouter(by, b, Y[1][i] * h);
    const fld = champ({ fam: seg.fam, x, y, b, cr: seg.c ? L(seg.c[0]) : 0n, ci: seg.c ? L(seg.c[1]) : 0n, h: h * 2.2, W: 110, H: 110, maxIt: itPour(h) * 2, angle: 0 });
    const ang = (seg.angle || [0, 0])[0] + ((seg.angle || [0, 0])[1] - (seg.angle || [0, 0])[0]) * i / (n - 1), P = parts(fld, 55, 55, 50, 108, ang + Math.PI / 2), Q = parts(fld, 55, 55, 80, 50, ang);
    noir = Math.max(noir, P.interieur, Q.interieur); vide += Q.vide; nn++; detail.push(Math.round(100 * Math.max(P.interieur, Q.interieur)));
  }
  console.log(`${nom} : ${n} nœuds, ${buts.length} buts · vitesse max ${vmax.toFixed(2)} écran/doublement, variation max ${amax.toFixed(2)} · noir max ${noir.toFixed(2)}, vide moyen ${(vide / nn).toFixed(2)} · noir % : ${detail.join(' ')}`);
  return res;
}
const inverser = (d) => d.slice().reverse();

// ---------- les buts d'une plongée libre : à chaque étape, ce qu'il y a de plus beau à l'écran ----------
// mini : à cette étape, la vue file droit sur une graine miniature ; les motifs se dédoublent autour d'elle et tout devient plus dense.
// On s'arrête à PRES fois sa taille : dans ses propres vallées, il faudrait vingt fois plus d'itérations, trop pour une tablette.
const PRES = 90;
function buts(nom, depart, hDepart, hFin, graine, mini) {
  if (cache[nom]) return cache[nom];
  const b = hp.bits(hFin) + 40, out = []; let x = hp.lire(depart[0], b), y = hp.lire(depart[1], b), h = hDepart, k = graine, cap;
  const hasard = () => { k = (k * 1103515245 + 12345) % 2147483648; return k / 2147483648; };
  while (h > hFin) {
    if (mini === out.length) {
      const m = miniBrot(nom + 'm', hp.texte(x, b, hp.chiffres(h * 1e-5)), hp.texte(y, b, hp.chiffres(h * 1e-5)), h), l = Math.log2(h); h = m.taille * PRES;
      x = hp.lire(m.x, b); y = hp.lire(m.y, b); out.push({ x: m.x, y: m.y, de: +l.toFixed(3), a: +Math.log2(h).toFixed(3), h }); cap = undefined; continue;
    }
    const vue = (X, Y, H, W) => champ({ fam: 'M', x: X, y: Y, b, h: H, W, H: W, maxIt: itPour(H) * 2, angle: 0 });
    const q = viser({ vue, hp, b, x, y, h, D: PAS_BUT, hasard, cap });
    if (!q) { console.log(nom + ' : aucun but à', h); break; }
    x = q.x; y = q.y; cap = q.cap; const l = Math.log2(h); h /= 2 ** PAS_BUT;
    out.push({ x: hp.texte(x, b, hp.chiffres(h * 1e-5)), y: hp.texte(y, b, hp.chiffres(h * 1e-5)), de: +l.toFixed(3), a: +(l - PAS_BUT).toFixed(3), h, r: +q.r.toFixed(2), score: +q.score.toFixed(3), noir: +q.noir.toFixed(3) });
    console.log(nom, h.toExponential(1), 'distance', q.r.toFixed(2), 'score', q.score.toFixed(2), 'noir', q.noir.toFixed(2));
  }
  cache[nom] = out; garder();
  return out;
}
// période (domaine d'atome) puis noyau par Newton en BigInt, et taille estimée
function miniBrot(nom, cx, cy, h, apres) {   // apres : période plus grande que celle-ci (une autre graine que la précédente)
  if (cache[nom]) return cache[nom];
  const b = hp.bits(h) + 96, B = BigInt(b), N = itPour(h) * 6;
  let x = hp.lire(cx, b), y = hp.lire(cy, b);
  // période : itération où |z| atteint son plus petit
  let zx = 0n, zy = 0n, min = Infinity, p = 1;
  for (let n = 1; n <= N; n++) {
    const nx = ((zx * zx - zy * zy) >> B) + x; zy = ((zx * zy) >> (B - 1n)) + y; zx = nx;
    const m = Math.hypot(hp.nombre(zx, b), hp.nombre(zy, b));
    if (m > 1e4) break;
    if (m < min && (!apres || (n > apres && n % apres))) { min = m; p = n; }
  }
  // Newton : c ← c − z_p(c) / z_p'(c)
  const UN = 1n << B;
  for (let it = 0; it < 60; it++) {
    let ar = 0n, ai = 0n, dr = 0n, di = 0n;
    for (let n = 0; n < p; n++) {
      const ndr = (((ar * dr - ai * di) >> B) << 1n) + UN; di = ((ar * di + ai * dr) >> B) << 1n; dr = ndr;
      const nar = ((ar * ar - ai * ai) >> B) + x; ai = ((ar * ai) >> (B - 1n)) + y; ar = nar;
    }
    const d2 = (dr * dr + di * di) >> B; if (d2 === 0n) break;
    const qr = ((ar * dr + ai * di) << B) / (d2 << B) , qi = ((ai * dr - ar * di) << B) / (d2 << B);
    x -= qr; y -= qi;
    const pasR = Math.hypot(hp.nombre(qr, b), hp.nombre(qi, b));
    if (pasR < h * 1e-12) break;
  }
  // taille : 1 / |β λ²|, λ = Π 2 z_j, β = 1 + Σ 1 / Π_{i≤j} 2 z_i  (en log pour ne pas déborder)
  let zr = 0, zi = 0, lr = 1, li = 0, le = 0, br = 1, bi = 0;
  zx = 0n; zy = 0n;
  for (let n = 1; n < p; n++) {
    const nx = ((zx * zx - zy * zy) >> B) + x; zy = ((zx * zy) >> (B - 1n)) + y; zx = nx;
    zr = 2 * hp.nombre(zx, b); zi = 2 * hp.nombre(zy, b);
    const nr = lr * zr - li * zi; li = lr * zi + li * zr; lr = nr;
    const s = Math.hypot(lr, li); if (s > 1e100 || s < 1e-100) { lr /= s; li /= s; le += Math.log10(s); }
    // β += 1/λ_n  (λ_n = (lr, li) · 10^le)
    const q = lr * lr + li * li, ex = 10 ** (-le);
    br += lr / q * ex; bi += -li / q * ex;
  }
  const lmod = Math.log10(Math.hypot(lr, li)) + le, taille = 10 ** (-(Math.log10(Math.hypot(br, bi)) + 2 * lmod));
  const res = { p, x: hp.texte(x, b, hp.chiffres(taille * 1e-6)), y: hp.texte(y, b, hp.chiffres(taille * 1e-6)), taille, tour: -(Math.atan2(bi, br) + 2 * Math.atan2(li, lr)) };
  console.log(`${nom} : période ${p}, taille ${taille.toExponential(2)}`);
  cache[nom] = res; garder();
  return res;
}

// ---------- métamorphoses : part d'intérieur de la Julia entière ----------
function controleMorphe(cs, nom) {
  const b = 80, out = [];
  for (let i = 0; i + 1 < cs.length; i++) for (let k = 0; k < 6; k++) {
    const t = k / 6, cr = +cs[i][0] + (cs[i + 1][0] - cs[i][0]) * t, ci = +cs[i][1] + (cs[i + 1][1] - cs[i][1]) * t;
    const f = champ({ fam: 'J', x: 0n, y: 0n, b, cr: hp.lire(cr.toFixed(17), b), ci: hp.lire(ci.toFixed(17), b), h: HJ * 1.6, W: 160, H: 160, maxIt: 1200, angle: 0 });
    out.push(Math.max(parts(f, 80, 80, 100, 217, Math.PI / 2).interieur, parts(f, 80, 80, 160, 100, 0).interieur));
  }
  console.log(`${nom} : intérieur max ${Math.max(...out).toFixed(3)} (${out.map((v) => v.toFixed(2)).join(' ')})`);
  return Math.max(...out);
}

// ================= le voyage =================
const C0 = ['-0.77568376800905381', '0.13646736829469011'];   // M(24,1), spirale de la vallée des hippocampes
const C1 = ['-0.10109636384562219', '0.95628651080914151'];   // M(4,1), l'étoile de mer
const C2 = ['-0.55825331012858570', '0.63449333373288075'];   // M(26,1), spirale de la vallée du haut
const GRAINE = { cx: '-0.62', cy: '0', h: 2.6 };
const HJ = 2.6;   // Julia entière : cadre serré
const L1 = FR.pilote.lambda({ r: +C1[0], i: +C1[1] }, 4, 1), L2 = FR.pilote.lambda({ r: +C2[0], i: +C2[1] }, 26, 1);
const HS = 3e-7;

const lg = Math.log2, d1 = regards({ fam: 'M', a: [GRAINE.cx, GRAINE.cy], b: C0, ha: GRAINE.h, hb: HS, angle: [0, 0.35], eviter: C0, G: [-0.6, -0.3, 0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] }, 'R1');
const d2 = inverser(regards({ fam: 'J', c: C0, a: ['0', '0'], b: C0, ha: HJ, hb: HS * FR.pilote.lambda({ r: +C0[0], i: +C0[1] }, 24, 1).module }, 'R2'));
const morphe1 = [C0, ['-0.7453', '0.1127'], ['-0.66', '0.45'], ['-0.39', '0.61'], ['-0.17', '0.79'], C1];
controleMorphe(morphe1, 'morphe1');
const d4 = regards({ fam: 'J', c: C1, a: ['0', '0'], b: C1, ha: HJ, hb: HS * L1.module, angle: [0, L1.angle] }, 'R4');
const p5 = buts('B5z', C1, HS, 2e-18, 7, 1), mb = miniBrot('MB5z', p5.at(-1).x, p5.at(-1).y, p5.at(-1).h, cache.B5zm.p), hFin5 = mb.taille * 7;
// la graine du fond doit être déjà visible quand on commence à la viser : les étapes qui s'en éloignent sont retirées
for (const b = hp.bits(hFin5) + 16, L = (t) => hp.lire(t, b); p5.length > 1;) { const q = p5.at(-1), r = Math.hypot(hp.nombre(L(q.x) - L(mb.x), b), hp.nombre(L(q.y) - L(mb.y), b)) / q.h; console.log('dernier but', q.h.toExponential(1), 'à', r.toFixed(2), 'écran de la graine du fond'); if (r < 0.4) break; p5.pop(); }
const d5 = regards({ fam: 'M', a: C1, b: [mb.x, mb.y], ha: HS, hb: hFin5, angle: [0, 2.2], buts: p5 }, 'R5');
const morphe7 = [['-0.8', '0.156'], ['-0.7269', '0.1889'], ['-0.66', '0.45'], C2];
controleMorphe(morphe7, 'morphe7');
const d8 = regards({ fam: 'J', c: C2, a: ['0', '0'], b: C2, ha: HJ, hb: HS * L2.module, angle: [0, L2.angle] }, 'R8');
const p9 = buts('B9z', C2, HS, 3e-22, 11, 1), fin9 = p9.at(-1);
const d9 = regards({ fam: 'M', a: C2, b: [fin9.x, fin9.y], ha: HS, hb: fin9.h, angle: [0, -1.4], buts: p9 }, 'R9');
// le retour repasse par les mêmes merveilles, en s'éloignant
const d10 = inverser(regards({ fam: 'M', a: [GRAINE.cx, GRAINE.cy], b: [fin9.x, fin9.y], ha: GRAINE.h, hb: fin9.h, angle: [-6.2832, -1.4], eviter: C2, buts: [{ x: C2[0], y: C2[1], de: lg(GRAINE.h), a: lg(HS) }, ...p9] }, 'R10'));

// ---------- écriture ----------
const seg = (o) => JSON.stringify(o);
const lignes = [
  '/* L\u2019Herbier de l\u2019infini — chemins/fr-chemins.js : le rail du grand voyage (données lues par fr-voyage.js).',
  '   FICHIER PRODUIT par « node chemins/fabriquer.mjs » : ne pas modifier à la main (allures, durées et matières se règlent dans fabriquer.mjs).',
  '   Segments : « plonge » (de → vers ; dec = écarts de la caméra par quart de doublement, en unités de h : la courbe lisse',
  '   d\u2019un but à l\u2019autre calculée par regard.mjs ; raccord = finit sur un point de Misiurewicz, le segment suivant part dans l\u2019autre famille), « morphe »',
  '   (Julia entière, c suit un chemin), « scene » (flammes, fougère, romanesco : rendues par l\u2019interface, en fondu).',
  '   allure = croisière en doublements par seconde, rampes = secondes de mise en route et d\u2019arrêt, bouts = vitesses aux extrémités :',
  '   la durée d\u2019une plongée s\u2019en déduit (fr-voyage.js).',
  `   Mini-Mandelbrot du fond de la grande plongée : période ${mb.p}, taille ${mb.taille.toExponential(2)}. */`,
  '(function (g) {',
  "  'use strict';",
  '  const FR = (g.FR = g.FR || {});',
  `  const C0 = ${seg(C0)}, C1 = ${seg(C1)}, C2 = ${seg(C2)};`,
  '  FR.CHEMINS = {',
  '    voyage: [',
  `      { type: 'plonge', fam: 'M', allure: 0.42, rampes: [18, 12], bouts: [0.06, 0], de: ${seg(GRAINE)}, vers: { cx: C0[0], cy: C0[1], h: ${HS} }, angle: [0, 0.35], matiere: 'joyaux', raccord: { c0: C0, k: 24, p: 1 }, dec: ${seg(d1)} },`,
  `      { type: 'plonge', fam: 'J', allure: 0.45, rampes: [10, 14], bouts: [0, 0], c: C0, de: { cx: C0[0], cy: C0[1], h: 1e-6 }, vers: { cx: '0', cy: '0', h: ${HJ} }, angle: [0, 0], matiere: 'emaux', dec: ${seg(d2)} },`,
  `      { type: 'morphe', duree: 36, centre: ['0', '0'], h: ${HJ}, angle: 0, matiere: 'emaux', cs: ${seg(morphe1)} },`,
  `      { type: 'plonge', fam: 'J', allure: 0.45, rampes: [14, 10], bouts: [0, 0.2], c: C1, de: { cx: '0', cy: '0', h: ${HJ} }, vers: { cx: C1[0], cy: C1[1], h: ${HS * L1.module} }, angle: [0, ${(L1.angle).toFixed(4)}], matiere: 'verre', raccord: { c0: C1, k: 4, p: 1 }, dec: ${seg(d4)} },`,
  `      { type: 'plonge', fam: 'M', allure: 0.5, rampes: [12, 16], bouts: [0.2, 0], de: { cx: C1[0], cy: C1[1], h: ${HS} }, vers: { cx: '${mb.x}', cy: '${mb.y}', h: ${hFin5} }, angle: [0, 2.2], matiere: 'joyaux', dec: ${seg(d5)} },`,
  `      { type: 'scene', scene: 'flammes', duree: 112, matiere: 'psyche', fondu: 7 },`,
  `      { type: 'scene', scene: 'fougere', duree: 100, matiere: 'phospho', fondu: 7 },`,
  `      { type: 'scene', scene: 'chou', duree: 110, matiere: 'herbier', fondu: 7 },`,
  `      { type: 'morphe', duree: 50, centre: ['0', '0'], h: ${HJ}, angle: 0, matiere: 'psyche', cs: ${seg(morphe7)}, entreeFondu: 7 },`,
  `      { type: 'plonge', fam: 'J', allure: 0.45, rampes: [14, 10], bouts: [0, 0.2], c: C2, de: { cx: '0', cy: '0', h: ${HJ} }, vers: { cx: C2[0], cy: C2[1], h: ${HS * L2.module} }, angle: [0, ${(L2.angle).toFixed(4)}], matiere: 'phospho', raccord: { c0: C2, k: 26, p: 1 }, dec: ${seg(d8)} },`,
  `      { type: 'plonge', fam: 'M', allure: 0.5, rampes: [12, 14], bouts: [0.2, 0], de: { cx: C2[0], cy: C2[1], h: ${HS} }, vers: { cx: '${fin9.x}', cy: '${fin9.y}', h: ${fin9.h} }, angle: [0, -1.4], matiere: 'joyaux', dec: ${seg(d9)} },`,
  `      { type: 'plonge', fam: 'M', allure: 0.5, rampes: [12, 16], bouts: [0, 0.04], de: { cx: '${fin9.x}', cy: '${fin9.y}', h: ${fin9.h} }, vers: ${seg(GRAINE)}, angle: [-1.4, -6.2832], matiere: 'emaux', dec: ${seg(d10)} },`,
  `      { type: 'souffle', fam: 'M', duree: 12, vue: ${seg(GRAINE)}, matiere: 'joyaux' }`,
  '    ]',
  '  };',
  '})(typeof window !== \'undefined\' ? window : globalThis);',
  ''
];
writeFileSync(join(ICI, 'fr-chemins.js'), lignes.join('\n'));
console.log('fr-chemins.js écrit');
