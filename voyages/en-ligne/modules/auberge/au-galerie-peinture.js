/* L'Auberge · la main du peintre : transforme une scène dessinée en peinture à l'huile, une fois pour toutes.
   AU.huile.peindre(cle, L, H, scene, options) → canvas L×H gardé en mémoire.
     scene(c, L, H)       la composition, dessinée normalement (traits, dégradés, objets, matières calculées)
     options.sens(x, y)   direction de la touche là où rien ne la dicte (radians ; x, y en 0..1)
     options.lisse(c, L, H) dessine en blanc les zones laissées sans matière (couleur exacte de la scène)
     options.taille       1 par défaut : largeur des touches ; options.fin 0..1 : part de détail ; options.relief
     options.images       images attendues : tant qu'elles manquent, la scène est montrée sans matière et rien n'est gardé
     options.decoupe      couleur de bord d'une pièce à fond transparent
   Principe : touches de plus en plus fines, posées seulement là où la toile diffère encore du modèle, dans le sens des
   formes (d'après Aaron Hertzmann, « Painterly Rendering with Curved Brush Strokes of Multiple Sizes », 1998 ; code original),
   puis l'épaisseur de pâte et la trame de la toile sont éclairées par une lampe en haut à gauche.
   Rien de ce qu'on compare ne passe ici : ces surfaces sont peintes après, d'un aplat exact. */
(function (AU) {
  'use strict';
  /* planche de verdure et d'oiseaux (images/obj-nat.webp) */
  if (AU.planches) AU.planches.nat = [[0, 0, 100, 100], [102, 0, 100, 56], [204, 0, 100, 25], [306, 0, 100, 69], [408, 0, 100, 72], [510, 0, 220, 230], [732, 0, 230, 150], [0, 232, 223, 230], [225, 232, 230, 194], [457, 232, 230, 187], [689, 232, 230, 173], [0, 464, 230, 229], [232, 464, 230, 222]];
  const N = AU.noyau, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const pas = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ═════ le cœur : fonctions pures, employées dans la page et recopiées telles quelles dans un travailleur ═════ */
  function COEUR() {
  const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), pas = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const alea = (graine) => { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* ───── bruits ───── */
  const G = new Float32Array(65536); { const al = alea(1871); for (let i = 0; i < 65536; i++) G[i] = al(); }
  function bruit(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = (yi & 255) << 8, b = ((yi + 1) & 255) << 8, x0 = xi & 255, x1 = (xi + 1) & 255, p = G[a + x0], q = G[b + x0];
    return (p + (G[a + x1] - p) * fx) * (1 - fy) + (q + (G[b + x1] - q) * fx) * fy;
  }
  function fbm(x, y, n) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < (n || 4); i++) { s += a * bruit(x, y); t += a; a *= 0.5; const X = x * 1.62 - y * 1.18 + 17.3; y = x * 1.18 + y * 1.62 + 9.1; x = X; } return s / t; }

  /* ───── brosses : alpha et épaisseur, 96 × 32, poils dans la longueur ───── */
  const BL = 96, BH = 32, NB = 8; let brosses = null;
  function faireBrosses() {
    brosses = [];
    const al = alea(77);
    for (let b = 0; b < NB; b++) {
      const A = new Float32Array(BL * BH), E = new Float32Array(BL * BH), poil = [], fin = [], deb = [];
      for (let j = 0; j < BH; j++) { poil.push(al()); fin.push(al()); deb.push(al()); }
      for (let j = 0; j < BH; j++) {
        const t = (j + 0.5) / BH * 2 - 1, p = 0.6 * poil[j] + 0.2 * poil[(j + 1) % BH] + 0.2 * poil[(j + BH - 1) % BH];
        const bout = 0.98 - 0.34 * fin[j] * fin[j] - 0.3 * t * t, dep = -0.97 + 0.16 * deb[j] + 0.3 * t * t;
        for (let i = 0; i < BL; i++) {
          const s = (i + 0.5) / BL * 2 - 1, k = j * BL + i;
          let a = pas(dep, dep + 0.1, s) * (1 - pas(bout - 0.14, bout, s)) * (1 - pas(0.84, 1, Math.abs(t)));
          const sec = pas(0.1, 1, s) * pas(0.45, 0.85, p) * 0.75; a *= 1 - sec;              // la brosse s'assèche en fin de course
          A[k] = a; E[k] = (0.35 + 0.65 * p) * (1 - 0.25 * pas(0, 1, s)) + 0.45 * pas(0.55, 0.9, Math.abs(t)) * (1 - pas(0.9, 1, Math.abs(t))) + 0.3 * pas(bout - 0.3, bout - 0.12, s) * (1 - pas(bout - 0.12, bout, s));
        }
      }
      brosses.push({ A, E });
    }
  }

  function flou(src, l, h, r) {        // moyenne glissante, deux passes ; src : Float32Array une composante
    r = Math.max(1, Math.round(r)); const t = new Float32Array(l * h), o = new Float32Array(l * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) { let s = 0; const b = y * l; for (let i = -r; i <= r; i++) s += src[b + clamp(i, 0, l - 1)]; for (let x = 0; x < l; x++) { t[b + x] = s / n; s += src[b + Math.min(l - 1, x + r + 1)] - src[b + Math.max(0, x - r)]; } }
    for (let x = 0; x < l; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[clamp(i, 0, h - 1) * l + x]; for (let y = 0; y < h; y++) { o[y * l + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * l + x] - t[Math.max(0, y - r) * l + x]; } }
    return o;
  }

  /* o : { l, h, d (rvba), ma (zones laissées exactes), forme (transparence à garder), graine, taille, fin, relief, sens (grille 40 × 40) } */
  function touches(o) {
    if (!brosses) faireBrosses();
    const { l, h, d, ma, forme } = o, n = l * h, u = Math.min(l, h);
    const R = new Float32Array(n), V = new Float32Array(n), B = new Float32Array(n), Y = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) { R[i] = d[j]; V[i] = d[j + 1]; B[i] = d[j + 2]; Y[i] = 0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2]; }
    const PR = new Float32Array(n), PV = new Float32Array(n), PB = new Float32Array(n), E = new Float32Array(n);
    PR.fill(-999);
    const al = alea(o.graine || 5), taille = o.taille || 1, fin = o.fin == null ? 1 : o.fin;
    const couches = [[0.028, 2.6, 0], [0.013, 3, 13], [0.0062, 3.5, 11], [0.0032, 3.8, 10]].map((q) => [Math.max(1.05, q[0] * u * taille), q[1], q[2]]);
    if (fin < 1) couches[3][2] = 12 + 40 * (1 - fin);
    couches.forEach(([w, allonge, seuil], ic) => {
      if (ic && w > couches[ic - 1][0] * 0.8) return;
      const fr = w * 0.55, r = fr < 1 ? R : flou(R, l, h, fr), v = fr < 1 ? V : flou(V, l, h, fr), b = fr < 1 ? B : flou(B, l, h, fr), y0 = flou(Y, l, h, Math.max(1, w * 0.5));
      /* sens des formes : tenseur de structure, calculé sur une grille quatre fois plus lâche */
      const q = Math.max(1, Math.round(w * 0.6)), gl = Math.ceil(l / q), gh = Math.ceil(h / q); let xx = new Float32Array(gl * gh), xy = new Float32Array(gl * gh), yy = new Float32Array(gl * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gl; i++) {
        const x = Math.min(l - 2, i * q + (q >> 1)), y = Math.min(h - 2, j * q + (q >> 1)), e = Math.max(1, Math.round(w * 0.5)); 
        const gx = y0[y * l + Math.min(l - 1, x + e)] - y0[y * l + Math.max(0, x - e)], gy = y0[Math.min(h - 1, y + e) * l + x] - y0[Math.max(0, y - e) * l + x];
        let a = o.sens ? o.sens[((y / h * 40) | 0) * 40 + ((x / l * 40) | 0)] : NaN; if (a !== a) a = 0.5 + 2.2 * (bruit(x / u * 2.6 + 3, y / u * 2.6) - 0.5);
        const p = 26, g = j * gl + i, cx = -Math.sin(a), cy = Math.cos(a);     // direction préférée = perpendiculaire du gradient
        xx[g] = gx * gx + p * cx * cx; xy[g] = gx * gy + p * cx * cy; yy[g] = gy * gy + p * cy * cy;
      }
      xx = flou(xx, gl, gh, 2); xy = flou(xy, gl, gh, 2); yy = flou(yy, gl, gh, 2);
      const angle = (x, y) => { const g = clamp((y / q) | 0, 0, gh - 1) * gl + clamp((x / q) | 0, 0, gl - 1); return 0.5 * Math.atan2(2 * xy[g], xx[g] - yy[g]) + Math.PI / 2; };
      const pasG = w * (ic ? 1.05 : 0.95), nx = Math.ceil(l / pasG) + 1, ny = Math.ceil(h / pasG) + 1, ordre = new Uint32Array(nx * ny);
      for (let i = 0; i < ordre.length; i++) ordre[i] = i;
      for (let i = ordre.length - 1; i > 0; i--) { const j = (al() * (i + 1)) | 0, t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
      for (let z = 0; z < ordre.length; z++) {
        const x = ((ordre[z] % nx) + al() - 0.5) * pasG, y = (((ordre[z] / nx) | 0) + al() - 0.5) * pasG;
        const xi = clamp(x | 0, 0, l - 1), yi = clamp(y | 0, 0, h - 1), k = yi * l + xi;
        const cr = r[k], cv = v[k], cb = b[k];
        if (ic) {
          /* écart sur une petite croix : là où la toile suffit, on n'ajoute rien */
          let ec = 0, m = 0; const e = Math.max(1, (w * 0.7) | 0);
          for (const [a, c] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]]) { const X = xi + a, Yy = yi + c; if (X < 0 || Yy < 0 || X >= l || Yy >= h) continue; const i = Yy * l + X; ec += Math.abs(PR[i] - R[i]) * 0.3 + Math.abs(PV[i] - V[i]) * 0.5 + Math.abs(PB[i] - B[i]) * 0.2; m++; }
          if (ec / m < seuil) continue;
        }
        const a0 = angle(x, y), lg = w * allonge * (0.75 + 0.5 * al()), dx = Math.cos(a0), dy = Math.sin(a0);
        let da = angle(x + dx * lg * 0.7, y + dy * lg * 0.7) - angle(x - dx * lg * 0.7, y - dy * lg * 0.7); da -= Math.PI * Math.round(da / Math.PI);
        const courbe = clamp(da, -1, 1) * 0.35 * lg / (1.4), br = brosses[(al() * NB) | 0], rev = al() < 0.5 ? -1 : 1, larg = w * (0.85 + 0.3 * al());
        const jl = 1 + (al() - 0.5) * (ic < 2 ? 0.12 : 0.06), jc = (al() - 0.5) * (ic < 2 ? 9 : 4), lum = (0.3 * cr + 0.59 * cv + 0.11 * cb) / 255;
        const cR = cr * jl + jc, cV = cv * jl, cB = cb * jl - jc, op = ic ? 0.94 : 1, pate = (0.35 + 0.9 * lum) * (ic ? 0.55 + 0.45 * w / couches[0][0] : 0.72);
        const bx = Math.abs(dx) * lg + Math.abs(dy) * (larg + Math.abs(courbe)) + 1, by = Math.abs(dy) * lg + Math.abs(dx) * (larg + Math.abs(courbe)) + 1;
        const x0 = Math.max(0, Math.floor(x - bx)), x1 = Math.min(l - 1, Math.ceil(x + bx)), Y0 = Math.max(0, Math.floor(y - by)), Y1 = Math.min(h - 1, Math.ceil(y + by));
        const marge = 1 + Math.abs(courbe) / larg;
        for (let py = Y0; py <= Y1; py++) {
          /* sur cette ligne, seuls les points de la touche : intersection de deux bandes */
          const Ay = py + 0.5 - y; let xa = x0, xb = x1;
          if (Math.abs(dx) > 0.02) { const q1 = (-lg - Ay * dy) / dx + x - 0.5, q2 = (lg - Ay * dy) / dx + x - 0.5; xa = Math.max(xa, Math.floor(Math.min(q1, q2))); xb = Math.min(xb, Math.ceil(Math.max(q1, q2))); }
          if (Math.abs(dy) > 0.02) { const q1 = (Ay * dx - larg * marge) / dy + x - 0.5, q2 = (Ay * dx + larg * marge) / dy + x - 0.5; xa = Math.max(xa, Math.floor(Math.min(q1, q2))); xb = Math.min(xb, Math.ceil(Math.max(q1, q2))); }
          for (let px = xa; px <= xb; px++) {
          const ax = px + 0.5 - x, ay = Ay; let s = (ax * dx + ay * dy) / lg; if (s <= -1 || s >= 1) continue;
          const t = (-ax * dy + ay * dx - courbe * (s * s - 0.33)) / larg; if (t <= -1 || t >= 1) continue;
          s *= rev; const m = (((t * 0.5 + 0.5) * BH) | 0) * BL + (((s * 0.5 + 0.5) * BL) | 0); let a = br.A[m] * op; const i = py * l + px;
          if (PR[i] < -900) { PR[i] = cR; PV[i] = cV; PB[i] = cB; E[i] = 0.2; continue; }
          if (a < 0.02) continue;
          const e = br.E[m], f = 0.93 + 0.12 * e;
          PR[i] += (cR * f - PR[i]) * a; PV[i] += (cV * f - PV[i]) * a; PB[i] += (cB * f - PB[i]) * a; E[i] += (e * pate - E[i]) * a;
        } }
      }
    });
    /* lumière sur la pâte, trame de la toile, vernis */
    const rel = o.relief == null ? 1 : o.relief, per = Math.max(2.7, u / 210), w1 = TAU / per;
    const e2 = flou(E, l, h, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const i = y * l + x, j = i * 4, xm = x ? i - 1 : i, xp = x < l - 1 ? i + 1 : i, ym = y ? i - l : i, yp = y < h - 1 ? i + l : i;
      const gx = (e2[xp] - e2[xm]) * 0.65 + (E[xp] - E[xm]) * 0.35, gy = (e2[yp] - e2[ym]) * 0.65 + (E[yp] - E[ym]) * 0.35;
      const tr = (Math.sin((x + 1.2 * bruit(x * 0.02, y * 0.11)) * w1) * (((y / per) | 0) & 1 ? 1 : -1) * 0.6 + Math.sin(y * w1 + bruit(x * 0.11, y * 0.02) * 2) * 0.6) * (0.55 + 0.6 * bruit(x * 0.05, y * 0.05));
      const lu = (0.3 * PR[i] + 0.59 * PV[i] + 0.11 * PB[i]) / 255, pente = clamp(gx * 0.7 + gy, -1, 1);       // positive : face à la lampe
      const f = 1 + rel * 0.34 * pente + 0.022 * tr * (1.15 - lu), sp = rel * 15 * Math.max(0, pente - 0.1) * (0.4 + lu);
      let r = PR[i] * f + sp, v = PV[i] * f + sp * 0.96, b = PB[i] * f + sp * 0.86;
      if (ma && ma[j + 3]) { const m = ma[j] / 255 * ma[j + 3] / 255; r += (R[i] - r) * m; v += (V[i] - v) * m; b += (B[i] - b) * m; }
      d[j] = r; d[j + 1] = v; d[j + 2] = b; d[j + 3] = forme ? forme[j + 3] : 255;
    }
    return d;
  }
  return { bruit, fbm, touches };
  }
  const { bruit, fbm, touches } = COEUR();

  /* ───── de la scène à la peinture : relevé dans la page, touches dans un travailleur ───── */
  const BUDGET = 0.7e6;
  function relever(scene, L, H, o) {
    const ech = Math.min(1, Math.sqrt(BUDGET / (L * H))), l = Math.max(2, Math.round(L * ech)), h = Math.max(2, Math.round(H * ech)), gr = toile(l, h).getContext('2d', { willReadFrequently: true });
    gr.drawImage(scene, 0, 0, l, h);
    /* pièce découpée : sa transparence est gardée, son bord est peint sur une couleur voisine (o.decoupe) */
    let forme = null, ma = null, sens = null;
    if (o.decoupe) { forme = gr.getImageData(0, 0, l, h).data; gr.fillStyle = o.decoupe; gr.fillRect(0, 0, l, h); gr.drawImage(scene, 0, 0, l, h); }
    const d = gr.getImageData(0, 0, l, h).data;
    if (o.lisse) { const g = toile(l, h).getContext('2d', { willReadFrequently: true }); o.lisse(g, l, h); ma = g.getImageData(0, 0, l, h).data; }
    if (o.sens) { sens = new Float32Array(1600); for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { const a = o.sens((i + 0.5) / 40, (j + 0.5) / 40); sens[j * 40 + i] = a == null ? NaN : a; } }
    return { l, h, d, ma, forme, sens, graine: o.graine, taille: o.taille, fin: o.fin, relief: o.relief };
  }
  function reporter(d, l, h, L, H) {
    const c = toile(l, h); c.getContext('2d').putImageData(new ImageData(d, l, h), 0, 0); if (l === L && h === H) return c;
    const f = toile(L, H), g = f.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, L, H); return f;
  }

  let ouvrier = null, occupe = null, veille = 0; const file = [];
  // worker en panne ou muet : on s'en passe, et les tableaux en attente se peignent dans la page, un par tour
  function sansOuvrier() {
    clearTimeout(veille); if (ouvrier && ouvrier.terminate) ouvrier.terminate();
    const j = occupe; ouvrier = false; occupe = null; if (j) file.push(j);
    const unParUn = () => { const q = file.pop(); if (!q) return; if (memoire.get(q.k) === q) { const r = relever(q.s, q.L, q.H, q.o); q.l = r.l; q.h = r.h; finir(q, touches(r)); } setTimeout(unParUn, 0); };
    unParUn();
  }
  const guetter = () => { clearTimeout(veille); veille = setTimeout(() => { if (!occupe) return; if (document.hidden) guetter(); else sansOuvrier(); }, 12000); };
  function embaucher() {
    if (ouvrier !== null) return ouvrier;
    try {
      const url = URL.createObjectURL(new Blob(['const K=(' + COEUR.toString() + ')();onmessage=(e)=>{const d=K.touches(e.data);postMessage(d,[d.buffer]);};'], { type: 'text/javascript' }));
      ouvrier = new Worker(url); URL.revokeObjectURL(url);
      ouvrier.onmessage = (e) => { clearTimeout(veille); const j = occupe; occupe = null; if (j) finir(j, e.data); suivant(); };
      ouvrier.onerror = (e) => { e.preventDefault && e.preventDefault(); sansOuvrier(); };
    } catch (e) { ouvrier = false; }
    return ouvrier;
  }
  function finir(j, d) { if (memoire.get(j.k) !== j) return; j.t = reporter(d, j.l, j.h, j.L, j.H); j.s = null; for (const f of ecoute) f(); }
  function suivant() {          // la demande la plus récente d'abord : c'est le tableau qu'on regarde
    if (occupe || !file.length) return;
    const j = file.pop(); if (memoire.get(j.k) !== j) return suivant();
    occupe = j; const r = relever(j.s, j.L, j.H, j.o); j.l = r.l; j.h = r.h;
    ouvrier.postMessage(r, [r.d.buffer].concat(r.ma ? [r.ma.buffer] : [], r.forme ? [r.forme.buffer] : [])); guetter();
  }

  /* mémoire bornée en pixels : assez pour aller et venir sans rien repeindre */
  const memoire = new Map(), ecoute = new Set(), MAX = 14e6;
  function elaguer() { let n = 0; for (const j of memoire.values()) n += j.L * j.H; for (const [k, j] of memoire) { if (n <= MAX || memoire.size < 6) break; if (j === occupe) continue; memoire.delete(k); n -= j.L * j.H; } }
  /* rend la peinture, ou la scène encore sans matière tant que la peinture n'est pas prête (AU.huile.ecouter prévient).
     AU.huile.mode : 'direct' peint sur-le-champ (photo) ; 'esquisse' ne peint pas (vignettes) */
  function peindre(cle, L, H, scene, o) {
    o = o || {}; L = Math.round(L); H = Math.round(H);
    const mode = AU.huile.mode, k = cle + ':' + L + 'x' + H, vu = mode === 'esquisse' ? null : memoire.get(k);
    if (vu && (vu.t || mode !== 'direct')) { memoire.delete(k); memoire.set(k, vu); if (!vu.t) AU.huile.humide = true; return vu.t || vu.s; }
    const s = toile(L, H), c = s.getContext('2d'); c.lineJoin = 'round'; scene(c, L, H);
    if (mode === 'esquisse' || !(o.images || []).every((n) => !AU.images[n] || (AU.pretes || {})[n])) return s;
    const j = { k, L, H, o, s, t: null, l: 0, h: 0 };
    if (mode === 'direct' || !embaucher()) { const r = relever(s, L, H, o); j.t = reporter(touches(r), r.l, r.h, L, H); j.s = null; if (mode !== 'direct') memoire.set(k, j); return j.t; }
    memoire.set(k, j); file.push(j); elaguer(); suivant(); AU.huile.humide = true;
    return s;
  }

  /* ═════ matières calculées pour les scènes ═════ */
  /* remplit un rectangle point par point, à résolution bornée ; fn(u, v, s) écrit s[0..3] (rvb 0..255, alpha 0..1) ; u, v en 0..1 */
  function champ(c, x, y, l, h, fn, max) {
    const e = Math.min(1, (max || 420) / Math.max(l, h)), W = Math.max(2, Math.round(l * e)), Ht = Math.max(2, Math.round(h * e)), t = toile(W, Ht), g = t.getContext('2d'), im = g.createImageData(W, Ht), d = im.data, s = [0, 0, 0, 1];
    for (let j = 0, i = 0; j < Ht; j++) for (let k = 0; k < W; k++, i += 4) { s[3] = 1; fn((k + 0.5) / W, (j + 0.5) / Ht, s); d[i] = s[0]; d[i + 1] = s[1]; d[i + 2] = s[2]; d[i + 3] = s[3] * 255; }
    g.putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(t, x, y, l, h);
  }
  const hexa = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const gamme = (arrets) => { const a = arrets.map((q) => [q[0], hexa(q[1])]); return (t, s) => { let i = 1; while (i < a.length - 1 && t > a[i][0]) i++; const p = a[i - 1], q = a[i], k = clamp((t - p[0]) / (q[0] - p[0]), 0, 1); s[0] = mix(p[1][0], q[1][0], k); s[1] = mix(p[1][1], q[1][1], k); s[2] = mix(p[1][2], q[1][2], k); }; };

  /* un objet de planche, teinté par la lumière du tableau ; o.teinte = couleur css posée dessus, o.mode = opération */
  function piece(c, pl, i, x, y, h, o) {
    o = o || {}; const q = AU.planches && AU.planches[pl] && AU.planches[pl][i], img = (AU.pretes || {})['obj-' + pl]; if (!q || !img) return;
    const w = h * q[2] / q[3], e = Math.min(1.5, Math.max(0.3, h / q[3])), t = toile(q[2] * e, q[3] * e), g = t.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, q[0], q[1], q[2], q[3], 0, 0, t.width, t.height);
    if (o.teinte) for (const [f, m] of Array.isArray(o.teinte) ? o.teinte : [[o.teinte, o.mode || 'source-atop']]) {
      if (m === 'source-atop') { g.globalCompositeOperation = m; g.fillStyle = f; g.fillRect(0, 0, t.width, t.height); }
      else { const k = toile(t.width, t.height), kg = k.getContext('2d'); kg.drawImage(t, 0, 0); kg.globalCompositeOperation = m; kg.fillStyle = f; kg.fillRect(0, 0, k.width, k.height); kg.globalCompositeOperation = 'destination-in'; kg.drawImage(t, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(k, 0, 0); g.globalCompositeOperation = 'source-over'; }
    }
    if (o.ombre) { c.save(); c.translate(x + w * (o.fuite == null ? 0.1 : o.fuite), y - h * 0.012); c.scale(1, o.plat || 0.22); const r = w * 0.7, d = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r); d.addColorStop(0, 'rgba(8,3,0,' + 0.8 * o.ombre + ')'); d.addColorStop(0.55, 'rgba(8,3,0,' + 0.36 * o.ombre + ')'); d.addColorStop(1, 'rgba(8,3,0,0)'); c.fillStyle = d; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore(); }
    c.save(); c.translate(x, y - h / 2); if (o.angle) c.rotate(o.angle); if (o.miroir) c.scale(-1, 1); c.globalAlpha *= o.alpha == null ? 1 : o.alpha; if (o.couche) { c.shadowColor = 'rgba(8,3,0,.7)'; c.shadowBlur = h * 0.08; c.shadowOffsetX = h * 0.03; c.shadowOffsetY = h * 0.06; } c.drawImage(t, -w / 2, -h / 2, w, h); c.restore();
  }

  AU.huile = { peindre, piece, champ, bruit, fbm, gamme, hexa, clamp, mix, pas, toile, oublier: () => memoire.clear(), mode: '', ecouter(f) { ecoute.add(f); return () => ecoute.delete(f); }, humide: false, eclairage: false, sec: () => !occupe && !file.length && !AU.huile.eclairage };
})(window.AU);
