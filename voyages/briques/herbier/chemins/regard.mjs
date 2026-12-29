// L'Herbier de l'infini — chemins/regard.mjs : où regarder pendant une plongée, et comment y aller.
// 1. viser() : depuis une vue, cherche ce qu'il y a de plus ouvragé à l'écran (sommets du nombre d'itérations lissé : cœurs de
//    spirales, étoiles, carrefours de filaments), précise le point en trois agrandissements, puis juge la plongée entière vers lui
//    (détail, peu de noir, peu de vide à chaque doublement). Le meilleur devient le but ; le suivant n'est choisi que PAS_BUT
//    doublements plus loin, quand le premier déborde de l'écran.
// 2. courbe() : la caméra. Une seule courbe lisse pour toute la plongée, solution d'un problème de moindres carrés : rester près du
//    but du moment tout en changeant le moins possible de vitesse et d'accélération À L'ÉCRAN. Elle connaît les buts à venir :
//    elle s'incurve vers le prochain avant d'avoir atteint le précédent, sans arrêt ni angle.
export const PAS_BUT = 5;

export function flouter(v, W, H, r) {
  let a = v; const t = new Float32Array(W * H), u = new Float32Array(W * H);
  for (let q = 0; q < 2; q++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const i = x + k; if (i >= 0 && i < W) { s += a[y * W + i]; n++; } } t[y * W + x] = s / n; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { const j = y + k; if (j >= 0 && j < H) { s += t[j * W + x]; n++; } } u[y * W + x] = s / n; }
    a = u;
  }
  return Float32Array.from(a);
}
// carte de ce qui est ouvragé : log(itérations), l'intérieur comptant pour rien ;
// comparé à ses alentours, sinon tout pointe vers la graine la plus proche
function relief(f, r) {
  let min = Infinity; for (const n of f.n) if (n >= 0) min = Math.min(min, Math.log(n + 1));
  const v = new Float32Array(f.n.length); for (let i = 0; i < v.length; i++) v[i] = f.n[i] < 0 ? 0 : Math.log(f.n[i] + 1) - min;
  const a = flouter(v, f.W, f.H, r), b = flouter(v, f.W, f.H, r * 4); for (let i = 0; i < a.length; i++) a[i] = a[i] - b[i] + 1;
  return a;
}
export function viser(o) {               // o : { champ, vue(x, y, h, W) → champ, hp, b, x, y, h, D, hasard, cap }
  const { hp, b, h } = o, D = o.D || PAS_BUT, W = 144, f = o.vue(o.x, o.y, h, W), v = relief(f, 3), px = h / W, C = [];
  for (let y = 3; y < W - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = y * W + x, r = Math.hypot(x - W / 2, y - W / 2) / W; if (r > 0.4 || r < 0.07) continue;
    let max = true; for (let a = -3; a <= 3 && max; a++) for (let c = -3; c <= 3; c++) if (v[i + a * W + c] > v[i]) { max = false; break; }
    if (max) C.push({ x, y, r, v: v[i] });
  }
  C.sort((a, c) => c.v - a.v);
  const L = C.slice(0, o.nb || 9), bons = [];
  for (const c of L) {
    let x = hp.ajouter(o.x, b, (c.x + 0.5 - W / 2) * px), y = hp.ajouter(o.y, b, (W / 2 - c.y - 0.5) * px), noir = 0;
    for (let q = 1; q <= 3; q++) {       // préciser : le sommet du relief, vu de plus en plus près
      const w = 56, hq = h / 5 ** q, g = o.vue(x, y, hq, w), u = relief(g, 2); let best = -1, bi = 0;
      for (let j = 6; j < w - 6; j++) for (let i = 6; i < w - 6; i++) { const d = Math.hypot(i - w / 2, j - w / 2) / w, s = u[j * w + i] * (1 - 0.7 * d); if (s > best) { best = s; bi = j * w + i; } }
      noir = Math.max(noir, g.n.reduce((s, n) => s + (n < 0 ? 1 : 0), 0) / (w * w)); if (noir > 0.5) break;
      const p = hq / w; x = hp.ajouter(x, b, (bi % w + 0.5 - w / 2) * p); y = hp.ajouter(y, b, (w / 2 - Math.floor(bi / w) - 0.5) * p);
    }
    if (noir > 0.5) continue;
    let s = 0, pire = 0;                 // la plongée entière vers ce point
    for (let q = 1; q <= D + 2; q++) {
      const w = 64, g = o.vue(x, y, 2 * h / 2 ** q, w); let inter = 0, vide = 0, pres = 0, m = 0, m2 = 0, n = 0;
      for (let i = 0; i < w * w; i++) { if (g.n[i] < 0) { inter++; continue; } const l = Math.log(g.n[i] + 1); m += l; m2 += l * l; n++; if (g.de[i] > 11) vide++; else if (g.de[i] < 1.2) pres++; }
      const sd = Math.sqrt(Math.max(0, m2 / Math.max(1, n) - (m / Math.max(1, n)) ** 2)), I = inter / (w * w), V = vide / (w * w), P = pres / (w * w);
      pire = Math.max(pire, I); s += Math.min(sd, 0.35) * 2 + Math.min(P, 0.5) - 6 * Math.max(0, I - 0.06) - 1.3 * V;
    }
    s = s / (D + 2) - 0.5 * Math.abs(c.r - 0.24) + (o.hasard ? 0.08 * o.hasard() : 0);
    if (o.cap !== undefined) s += 0.14 * Math.cos(Math.atan2(W / 2 - c.y, c.x - W / 2) - o.cap);   // plutôt dans le prolongement du mouvement
    bons.push({ x, y, cap: Math.atan2(W / 2 - c.y, c.x - W / 2), r: c.r, score: s, noir: pire });
  }
  bons.sort((a, c) => c.score - a.score);
  return bons[0] || null;
}

// Y : écart de la caméra au bout de la plongée, en unités de h. T, w : but du moment et son poids, par nœud (pas δ en doublements,
// du plus large au plus fin). Vitesse d'écran V_i = (c_{i+1} − c_i)/h_i = Y_{i+1}·2^−δ − Y_i ; c'est elle qu'on veut lisse.
export function courbe(T, w, delta, Y0, o) {
  const n = T.length, k = 2 ** -delta, A = Array.from({ length: n }, () => new Float64Array(n)), B = new Float64Array(n), p = Object.assign({ vit: 0.02, acc: 6, jerk: 40, bord: 50 }, o);
  const ajoute = (L, s, but) => { for (const [i, a] of L) { for (const [j, c] of L) A[i][j] += s * a * c; B[i] += s * a * but; } };
  const V = (i) => [[i + 1, k / delta], [i, -1 / delta]];
  const comb = (l) => { const m = new Map(); for (const [L, s] of l) for (const [i, a] of L) m.set(i, (m.get(i) || 0) + a * s); return [...m]; };
  for (let i = 0; i < n; i++) ajoute([[i, 1]], w[i] * delta, T[i]);
  for (let i = 0; i + 1 < n; i++) ajoute(V(i), p.vit * delta, 0);
  for (let i = 0; i + 2 < n; i++) ajoute(comb([[V(i + 1), 1 / delta], [V(i), -1 / delta]]), p.acc * delta, 0);
  for (let i = 0; i + 3 < n; i++) ajoute(comb([[V(i + 2), 1 / delta ** 2], [V(i + 1), -2 / delta ** 2], [V(i), 1 / delta ** 2]]), p.jerk * delta, 0);
  ajoute([[0, 1]], 1e7, Y0); ajoute([[n - 1, 1]], 1e7, 0); ajoute(V(0), p.bord, 0); ajoute(V(n - 2), p.bord, 0);
  // matrice en bande (demi-largeur 3) : Cholesky
  const L = Array.from({ length: n }, () => new Float64Array(n)), z = new Float64Array(n), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 3); j <= i; j++) { let s = A[i][j]; for (let q = Math.max(0, i - 3); q < j; q++) s -= L[i][q] * L[j][q]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  for (let i = 0; i < n; i++) { let s = B[i]; for (let q = Math.max(0, i - 3); q < i; q++) s -= L[i][q] * z[q]; z[i] = s / L[i][i]; }
  for (let i = n - 1; i >= 0; i--) { let s = z[i]; for (let q = i + 1; q <= Math.min(n - 1, i + 3); q++) s -= L[q][i] * Y[q]; Y[i] = s / L[i][i]; }
  return Y;
}
