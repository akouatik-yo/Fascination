/* La Cathédrale de poche · kc-physique.js : la mécanique de la chambre (agent A). Contrat : CONTRAT.md §4.
   Corps rigides en 2D dans une cellule RONDE de rayon 1 (repère du tube, y vers le haut) : polygones convexes et disques,
   une pièce pouvant en assembler plusieurs (l'éclat cobalt et son encoche). Deux couches peu profondes : les pièces d'une
   même couche se heurtent, celles de couches différentes se croisent sans se toucher.
   Méthode : impulsions séquentielles (contacts à deux points par découpage de la face incidente, frottement de Coulomb,
   impulsions gardées d'un pas à l'autre), correction de pénétration par pseudo-vitesses (n'ajoute pas d'énergie),
   contacts anticipés (pas de traversée), pas fixe de 1/240 s, sommeil par pièce. Le verre de devant frotte : la gravité du
   plan vient de l'inclinaison du tube, la charge sur la vitre freine les glissements (petits blocages, attentes).
   La promenade (rotation automatique lente, demi-tours, reprises, attente après chaque chute) est faite ici.
   Le moteur pur (KC.physique.moteur) ne touche ni au DOM ni à KC : il tourne aussi sous Node pour les essais. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const KC = (G.KC = G.KC || {});

  const PAS = 1 / 240, ITER = 10, ITER_POS = 4;
  const MARGE = 0.004, MOU = 0.0006, BETA = 0.25, POUSSE_MAX = 0.6;
  const V_DORT = 0.006, W_DORT = 0.035, T_DORT = 0.45, G_REVEIL = 0.02; // rad : ~1,2°

  /* ---------- géométrie ---------- */
  function propsPoly(v) { // v : [x0,y0,x1,y1,…] sens trigo ; aire, centre, moment (densité 1, autour de l'origine)
    let A = 0, cx = 0, cy = 0, I = 0;
    const n = v.length / 2;
    for (let i = 0; i < n; i++) {
      const x0 = v[2 * i], y0 = v[2 * i + 1], j = (i + 1) % n, x1 = v[2 * j], y1 = v[2 * j + 1];
      const c = x0 * y1 - x1 * y0;
      A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
      I += c * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1);
    }
    A *= 0.5;
    return { A, cx: cx / (6 * A), cy: cy / (6 * A), I: I / 12 };
  }
  function orienter(v) { // sens trigonométrique
    let s = 0; const n = v.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += v[2 * i] * v[2 * j + 1] - v[2 * j] * v[2 * i + 1]; }
    if (s >= 0) return v;
    const o = new Float64Array(v.length);
    for (let i = 0; i < n; i++) { o[2 * i] = v[2 * (n - 1 - i)]; o[2 * i + 1] = v[2 * (n - 1 - i) + 1]; }
    return o;
  }
  function enveloppe(pts) { // enveloppe convexe (chaîne monotone), pts [x,y,…] → Float64Array sens trigo
    const P = [];
    for (let i = 0; i < pts.length; i += 2) P.push([pts[i], pts[i + 1]]);
    P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 1e-12) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 1e-12) hi.pop(); hi.push(p); }
    const h = lo.slice(0, -1).concat(hi.slice(0, -1)), o = new Float64Array(h.length * 2);
    h.forEach((p, i) => { o[2 * i] = p[0]; o[2 * i + 1] = p[1]; });
    return o;
  }

  /* Prépare une pièce pour le moteur : `parts` = [{ poly:[x,y,…] } | { cercle:[cx,cy,r] }] dans le repère local de la pièce.
     Recentre tout sur le centre de masse (et décale aussi p.local, le contour de rendu, s'il existe). */
  function preparer(p, densite) {
    densite = densite || 1;
    let parts = p.parts;
    if (!parts) parts = p.local ? [{ poly: enveloppe(p.local) }] : [{ cercle: [0, 0, p.r] }];
    let A = 0, cx = 0, cy = 0;
    const tmp = parts.map((q) => {
      if (q.poly) { const v = orienter(Float64Array.from(q.poly)), pr = propsPoly(v); A += pr.A; cx += pr.cx * pr.A; cy += pr.cy * pr.A; return { v, pr }; }
      const [x, y, r] = q.cercle, a = Math.PI * r * r; A += a; cx += x * a; cy += y * a; return { c: [x, y, r], a };
    });
    cx /= A; cy /= A;
    let I = 0, rb = 0;
    p._parts = tmp.map((q) => {
      if (q.v) {
        const v = q.v, n = v.length / 2;
        for (let i = 0; i < n; i++) { v[2 * i] -= cx; v[2 * i + 1] -= cy; rb = Math.max(rb, Math.hypot(v[2 * i], v[2 * i + 1])); }
        I += propsPoly(v).I;
        const nn = new Float64Array(v.length);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = v[2 * j] - v[2 * i], ey = v[2 * j + 1] - v[2 * i + 1], l = Math.hypot(ex, ey) || 1; nn[2 * i] = ey / l; nn[2 * i + 1] = -ex / l; }
        return { t: 0, v, n: nn, wv: new Float64Array(v.length), wn: new Float64Array(v.length), n2: n };
      }
      const x = q.c[0] - cx, y = q.c[1] - cy, r = q.c[2];
      I += q.a * (r * r / 2 + x * x + y * y); rb = Math.max(rb, Math.hypot(x, y) + r);
      return { t: 1, cx: x, cy: y, r, wx: 0, wy: 0 };
    });
    if (p.local && (Math.abs(cx) > 1e-9 || Math.abs(cy) > 1e-9)) {
      const L = Float32Array.from(p.local);
      for (let i = 0; i < L.length; i += 2) { L[i] -= cx; L[i + 1] -= cy; }
      p.local = L;
    }
    if (p.decor) for (const d of p.decor) { d[0] -= cx; d[1] -= cy; } // repères internes (bulle, trou…)
    // le centre de masse se déplace : on garde la même place à l'écran
    const c = Math.cos(p.a || 0), s = Math.sin(p.a || 0);
    p.x = (p.x || 0) + c * cx - s * cy; p.y = (p.y || 0) + s * cx + c * cy;
    p._m = A * densite; p._I = I * densite; p._rb = rb; p.r = p.r || rb;
    p.vx = p.vx || 0; p.vy = p.vy || 0; p.w = p.w || 0; p.a = p.a || 0;
    p._dort = false; p._tRepos = 0; p._gDort = 0; p._prete = true;
    if (p.mu === undefined) p.mu = 0.45;          // verre sur verre
    if (p.muP === undefined) p.muP = 0.22;        // glissement sur la vitre
    if (p.muS === undefined) p.muS = p.muP + 0.18; // départ arrêté : le verre accroche la vitre (petits blocages)
    if (p.rest === undefined) p.rest = 0.12;
    return p;
  }

  function majMonde(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    for (const P of b._parts) {
      if (P.t === 1) { P.wx = b.x + c * P.cx - s * P.cy; P.wy = b.y + s * P.cx + c * P.cy; continue; }
      const v = P.v, n = P.n, wv = P.wv, wn = P.wn;
      for (let i = 0; i < v.length; i += 2) {
        wv[i] = b.x + c * v[i] - s * v[i + 1]; wv[i + 1] = b.y + s * v[i] + c * v[i + 1];
        wn[i] = c * n[i] - s * n[i + 1]; wn[i + 1] = s * n[i] + c * n[i + 1];
      }
    }
  }

  /* ---------- détection : les points vont dans PT (x, y, pénétration (<0 = écart), id, normale), NP en donne le nombre ;
     la normale A→B est dans NX, NY ; aucune allocation : c'est le cœur du calcul, refait 240 fois par seconde ---------- */
  const PT = new Float64Array(6 * 512);
  let NP = 0, NX = 0, NY = 0, SI = 0;
  function sepMax(A, B) { // plus grande séparation (face dans SI) ; dès qu'un axe sépare, inutile de chercher mieux
    let best = -Infinity, bi = 0;
    const av = A.wv, an = A.wn, bv = B.wv, na = av.length, nb = bv.length;
    for (let i = 0; i < na; i += 2) {
      const nx = an[i], ny = an[i + 1], vx = av[i], vy = av[i + 1];
      let mn = Infinity;
      for (let j = 0; j < nb; j += 2) { const d = nx * (bv[j] - vx) + ny * (bv[j + 1] - vy); if (d < mn) { mn = d; if (mn <= best) break; } }
      if (mn > best) { best = mn; bi = i >> 1; if (best > MARGE) break; }
    }
    SI = bi;
    return best;
  }
  function ecarte(A, B, i) { // la face i de A sépare-t-elle les deux ?
    const bv = B.wv, nb = bv.length, nx = A.wn[2 * i], ny = A.wn[2 * i + 1], vx = A.wv[2 * i], vy = A.wv[2 * i + 1];
    for (let j = 0; j < nb; j += 2) if (!(nx * (bv[j] - vx) + ny * (bv[j + 1] - vy) > MARGE)) return false;
    return true;
  }
  let AXE = 0;                                 // la face qui séparait la paire au pas précédent (1 + face, négatif : face de B) : presque toujours la même
  function polyPoly(A, B) {
    if (AXE > 0 ? AXE <= A.n2 && ecarte(A, B, AXE - 1) : AXE < 0 && -AXE <= B.n2 && ecarte(B, A, -AXE - 1)) return false;
    AXE = 0;
    const sa = sepMax(A, B), ea = SI; if (sa > MARGE) { AXE = ea + 1; return false; }
    const sb = sepMax(B, A), eb = SI; if (sb > MARGE) { AXE = -eb - 1; return false; }
    let R = A, I = B, er = ea, flip = 0;
    if (sb > 0.98 * sa + 0.00005) { R = B; I = A; er = eb; flip = 1; }
    const nR = R.n2, nI = I.n2, Rv = R.wv, Iv = I.wv, In = I.wn;
    const rx = R.wn[2 * er], ry = R.wn[2 * er + 1];
    // face incidente : la plus opposée à la normale de référence
    let ei = 0, mn = Infinity;
    for (let i = 0; i < nI; i++) { const d = rx * In[2 * i] + ry * In[2 * i + 1]; if (d < mn) { mn = d; ei = i; } }
    const i2 = (ei + 1) % nI;
    let p1x = Iv[2 * ei], p1y = Iv[2 * ei + 1], p2x = Iv[2 * i2], p2y = Iv[2 * i2 + 1];
    const r2 = (er + 1) % nR, v1x = Rv[2 * er], v1y = Rv[2 * er + 1], v2x = Rv[2 * r2], v2y = Rv[2 * r2 + 1];
    let tx = v2x - v1x, ty = v2y - v1y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    // découpage contre les deux côtés de la face de référence
    for (let k = 0; k < 2; k++) {
      const sgn = k ? -1 : 1, lo = k ? -(tx * v2x + ty * v2y) : tx * v1x + ty * v1y;
      const d1 = sgn * (tx * p1x + ty * p1y) - lo, d2 = sgn * (tx * p2x + ty * p2y) - lo;
      if (d1 < 0 && d2 < 0) return false;
      if (d1 < 0) { const q = d1 / (d1 - d2); p1x += (p2x - p1x) * q; p1y += (p2y - p1y) * q; }
      else if (d2 < 0) { const q = d1 / (d1 - d2); p2x = p1x + (p2x - p1x) * q; p2y = p1y + (p2y - p1y) * q; }
    }
    NX = flip ? -rx : rx; NY = flip ? -ry : ry;
    const base = (flip << 1) | (er << 2) | (ei << 7);
    const s1 = rx * (p1x - v1x) + ry * (p1y - v1y), s2 = rx * (p2x - v1x) + ry * (p2y - v1y);
    if (s1 <= MARGE) point(p1x - rx * s1 * 0.5, p1y - ry * s1 * 0.5, -s1, base);
    if (s2 <= MARGE) point(p2x - rx * s2 * 0.5, p2y - ry * s2 * 0.5, -s2, base | (1 << 12));
    return NP > 0;
  }
  function point(x, y, d, id) { const o = 6 * NP++; PT[o] = x; PT[o + 1] = y; PT[o + 2] = d; PT[o + 3] = id; PT[o + 4] = NX; PT[o + 5] = NY; }
  function polyCercle(A, C) { // normale poly → cercle
    const cx = C.wx, cy = C.wy, r = C.r, v = A.wv, n = A.wn, N = A.n2;
    let s = -Infinity, ei = 0;
    for (let i = 0; i < N; i++) { const d = n[2 * i] * (cx - v[2 * i]) + n[2 * i + 1] * (cy - v[2 * i + 1]); if (d > s) { s = d; ei = i; } }
    if (s > r + MARGE) return false;
    const j = (ei + 1) % N, v1x = v[2 * ei], v1y = v[2 * ei + 1], v2x = v[2 * j], v2y = v[2 * j + 1];
    let nx = n[2 * ei], ny = n[2 * ei + 1], d = r - s, id = ei;
    if (s > 1e-9) {
      const u1 = (cx - v1x) * (v2x - v1x) + (cy - v1y) * (v2y - v1y), u2 = (cx - v2x) * (v1x - v2x) + (cy - v2y) * (v1y - v2y);
      if (u1 <= 0 || u2 <= 0) {
        const px = u1 <= 0 ? v1x : v2x, py = u1 <= 0 ? v1y : v2y, dx = cx - px, dy = cy - py, l = Math.hypot(dx, dy);
        if (l > r + MARGE) return false;
        nx = dx / (l || 1); ny = dy / (l || 1); d = r - l; id = 32 + (u1 <= 0 ? ei : j);
      }
    }
    NX = nx; NY = ny;
    point(cx - nx * (r - d * 0.5), cy - ny * (r - d * 0.5), d, id);
    return true;
  }
  function cercleCercle(A, B) {
    const dx = B.wx - A.wx, dy = B.wy - A.wy, l = Math.hypot(dx, dy), m = A.r + B.r;
    if (l > m + MARGE) return false;
    const d = m - l;
    NX = l > 1e-9 ? dx / l : 1; NY = l > 1e-9 ? dy / l : 0;
    point(A.wx + NX * (A.r - d * 0.5), A.wy + NY * (A.r - d * 0.5), d, 0);
    return true;
  }

  /* ---------- le moteur ---------- */
  function moteur(opt) {
    opt = opt || {};
    const M = {
      corps: [],
      paroi: opt.paroi || 1,
      gPlan: opt.gPlan || 2.6,     // gravité dans le plan de la cellule (rayons / s²) : le temps de la chambre est un ralenti
      inclinaison: opt.inclinaison || 0.87, // rad : le tube regarde vers le haut ; la vitre porte gPlan·tan(incl)
      gx: 0, gy: -1,               // direction de la gravité dans le tube (unitaire)
      omega: 0, alpha: 0,          // rotation du tube (rad/s, rad/s²) : forces d'inertie (atténuées)
      gEchelle: 1, courant: null,  // phosphore : presque sans poids, porté par des courants lents
      chocs: [],
      saisie: null,
      temps: 0
    };
    let acc = 0;
    /* contacts : `ordre` (dans l'ordre d'apparition, celui du calcul) et `parCle` ; les objets retirés resservent (`libres`) */
    let ordre = []; const parCle = new Map(), libres = [], gouttes = [];
    let tour = 0;
    const NC = 8;                              // par point gardé : x, y, d, id, Pn, Pt, nx, ny
    /* une ligne par point de contact : nx ny rax ray rbx rby mn mt cible Pn Pt ima iia imb iib mu ; puis d et l'approche */
    const NL = 18;
    let LG = new Float64Array(NL * 256), LI = new Int32Array(3 * 256);      // LI : corps a, corps b, contact
    let PO = new Int32Array(256), PP = new Float64Array(256), PC = new Float64Array(256);   // points à dégager
    let V = new Float64Array(0), F = new Uint8Array(0);
    /* voisins : les paires proches (à MARGE_V près), refaites seulement quand une pièce s'est déplacée de plus de la moitié de cette marge */
    const MARGE_V = 0.05;
    let vCorps = [], vX = new Float64Array(0), vDeb = new Int32Array(1), vJ = new Int16Array(1024), vAxe = new Int16Array(1024);
    function voisins() {
      const C = M.corps, N = C.length;
      let bon = vCorps.length === N;
      for (let i = 0; bon && i < N; i++) {
        const b = C[i], dx = b.x - vX[3 * i], dy = b.y - vX[3 * i + 1];
        bon = vCorps[i] === b && vX[3 * i + 2] === b.couche && dx * dx + dy * dy < MARGE_V * MARGE_V * 0.2;
      }
      if (bon) return;
      if (vX.length < 3 * N) { vX = new Float64Array(3 * N + 48); vDeb = new Int32Array(N + 17); }
      vCorps = C.slice();
      for (let i = 0; i < N; i++) { const b = C[i]; vX[3 * i] = b.x; vX[3 * i + 1] = b.y; vX[3 * i + 2] = b.couche; }
      let n = 0;
      for (let i = 0; i < N; i++) {
        const a = C[i], ax = a.x, ay = a.y, m0 = a._rb + MARGE + MARGE_V;
        vDeb[i] = n;
        for (let j = i + 1; j < N; j++) {
          const dx = vX[3 * j] - ax, dy = vX[3 * j + 1] - ay;
          if (vX[3 * j + 2] !== a.couche) continue;
          const b = C[j], m = m0 + b._rb;
          if (dx * dx + dy * dy > m * m || (a.huile && b.huile)) continue;     // deux gouttes d'huile ne se heurtent pas : elles s'attirent et fusionnent
          if (n === vJ.length) { const J = new Int16Array(2 * n), A = new Int16Array(2 * n); J.set(vJ); A.set(vAxe); vJ = J; vAxe = A; }
          vJ[n] = j; vAxe[n++] = 0;
        }
      }
      vDeb[N] = n;
    }
    function oublier(garde) { // retire les contacts que garde(c) refuse
      let n = 0;
      for (const c of ordre) if (garde(c)) ordre[n++] = c; else { parCle.delete(c.cle); c.a = c.b = null; libres.push(c); }
      ordre.length = n;
    }
    M.oublier = oublier;

    M.ajouter = (p) => { if (!p._prete) preparer(p, p.densite); M.corps.push(p); majMonde(p); reveillerTout(); return p; };
    M.retirer = (p) => { const i = M.corps.indexOf(p); if (i >= 0) M.corps.splice(i, 1); oublier((c) => c.a !== p && c.b !== p); reveillerTout(); };
    M.vider = () => { M.corps.length = 0; oublier(() => false); };
    function reveiller(b) { if (b._dort) { b._dort = false; b._tRepos = 0; } }
    function reveillerTout() { for (const b of M.corps) reveiller(b); }
    M.reveiller = reveillerTout;

    M.secouer = (x, y, force) => { // une tape : chaque pièce saute, plus fort près du doigt
      for (const b of M.corps) {
        if (b.epingle) continue;
        reveiller(b);
        const dx = b.x - x, dy = b.y - y, l = Math.hypot(dx, dy) || 1, k = force * 1.5 / (1 + 2.5 * l);
        b.vx += (dx / l) * k * 0.6 + (Math.random() - 0.5) * k; b.vy += (dy / l) * k * 0.6 + (Math.random() - 0.5) * k - M.gy * k * 0.5;
        b.w += (Math.random() - 0.5) * k * 8;
      }
    };
    M.saisir = (b, x, y) => { // point d'accroche dans le repère de la pièce
      const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y;
      M.saisie = { b, lx: c * dx + s * dy, ly: -s * dx + c * dy, tx: x, ty: y };
      reveiller(b);
    };
    M.tirer = (x, y) => { if (M.saisie) { M.saisie.tx = x; M.saisie.ty = y; reveiller(M.saisie.b); } };
    M.lacher = () => { M.saisie = null; };

    function pairesEtContacts() {
      const C = M.corps, N = C.length;
      if (F.length < N) F = new Uint8Array(N + 16);
      tour++;
      voisins();
      for (let i = 0; i < N; i++) { const b = C[i]; F[i] = b._dort || b.epingle ? 1 : 0; }
      for (let i = 0; i < N; i++) {
        const a = C[i], fa = F[i], ax = a.x, ay = a.y, ar = a._rb, Pa = a._parts, na = Pa.length;
        for (let v = vDeb[i], fin = vDeb[i + 1]; v < fin; v++) {
          const j = vJ[v];
          if (fa && F[j]) continue;                  // tous deux immobiles : on garde leurs contacts tels quels (impulsions conservées au réveil)
          const b = C[j], dx = b.x - ax, dy = b.y - ay, m = ar + b._rb + MARGE;
          if (dx * dx + dy * dy > m * m) continue;
          const Pb = b._parts, nb = Pb.length;
          for (let pa = 0; pa < na; pa++) for (let pb = 0; pb < nb; pb++) {
            const A = Pa[pa], B = Pb[pb];
            NP = 0;
            let touche;
            if (A.t === 0 && B.t === 0) { AXE = vAxe[v]; touche = polyPoly(A, B); vAxe[v] = AXE; }
            else if (A.t === 0) touche = polyCercle(A, B);
            else if (B.t === 0) { touche = polyCercle(B, A); if (touche) { PT[4] = NX = -NX; PT[5] = NY = -NY; } }
            else touche = cercleCercle(A, B);
            if (touche) garder((a.id * 8 + pa) * 65536 + b.id * 8 + pb, a, b);
          }
        }
        // la paroi ronde
        if (fa) continue;
        const R = M.paroi;
        if (Math.hypot(ax, ay) + ar < R - MARGE) continue;
        for (let pa = 0; pa < na; pa++) {
          const A = Pa[pa];
          NP = 0; NX = 0; NY = 0;
          if (A.t === 1) {
            const l = Math.hypot(A.wx, A.wy);
            if (l + A.r > R - MARGE) { NX = A.wx / (l || 1); NY = A.wy / (l || 1); const d = l + A.r - R; point(A.wx + NX * (A.r - d * 0.5), A.wy + NY * (A.r - d * 0.5), d, 0); }
          } else { // chaque sommet hors de la paroi donne un point, avec sa propre normale
            const wv = A.wv;
            for (let k = 0; k < wv.length; k += 2) { const l = Math.hypot(wv[k], wv[k + 1]); if (l > R - MARGE) { NX = wv[k] / l; NY = wv[k + 1] / l; point(wv[k], wv[k + 1], l - R, k >> 1); } }
          }
          if (NP) garder(-((a.id * 8 + pa) + 1), a, null);
        }
      }
      // les contacts non revus s'en vont, sauf s'ils sont figés (les deux pièces immobiles)
      let n = 0;
      for (let i = 0; i < ordre.length; i++) {
        const c = ordre[i];
        if (c.tour === tour || ((c.a._dort || c.a.epingle) && (!c.b || c.b._dort || c.b.epingle))) ordre[n++] = c;
        else { parCle.delete(c.cle); c.a = c.b = null; libres.push(c); }
      }
      ordre.length = n;
    }
    const gardes = new Float64Array(3 * 512);
    function garder(cle, a, b) {
      let c = parCle.get(cle), avant = 0;
      if (c) {
        avant = c.n;
        for (let i = 0, p = c.p; i < avant; i++) { gardes[3 * i] = p[NC * i + 3]; gardes[3 * i + 1] = p[NC * i + 4]; gardes[3 * i + 2] = p[NC * i + 5]; }
      } else {
        c = libres.pop() || { cle: 0, a: null, b: null, n: 0, tour: 0, p: new Float64Array(NC * 2) };
        c.cle = cle; parCle.set(cle, c); ordre.push(c);
      }
      c.a = a; c.b = b; c.n = NP; c.tour = tour;
      if (c.p.length < NC * NP) c.p = new Float64Array(NC * NP * 2);
      const p = c.p;
      for (let i = 0; i < NP; i++) {
        const o = NC * i, q = 6 * i, id = PT[q + 3];
        p[o] = PT[q]; p[o + 1] = PT[q + 1]; p[o + 2] = PT[q + 2]; p[o + 3] = id; p[o + 6] = PT[q + 4]; p[o + 7] = PT[q + 5];
        let Pn = 0, Pt = 0;
        for (let k = 0; k < avant; k++) if (gardes[3 * k] === id) { Pn = gardes[3 * k + 1]; Pt = gardes[3 * k + 2]; break; }
        p[o + 4] = Pn; p[o + 5] = Pt;
      }
    }

    function pas(dtx) {
      const C = M.corps, dt = dtx || PAS;
      M.temps += dt;
      const gP = M.gPlan, gN = gP * Math.tan(M.inclinaison);
      const gx = M.gx * gP * M.gEchelle, gy = M.gy * gP * M.gEchelle;
      const kF = 0.08, om = M.omega, al = Math.max(-6, Math.min(6, M.alpha));
      // 1. forces : gravité du plan, inertie du tube, frottement de la vitre
      for (const b of C) {
        if (b._dort || b.epingle) continue;
        let ax = gx + kF * (om * om * b.x + al * b.y + 2 * om * b.vy), ay = gy + kF * (om * om * b.y - al * b.x - 2 * om * b.vx);
        if (b.huile) { ax *= 0.35; ay *= 0.35; }
        if (M.courant) { const c = M.courant(b, M.temps); ax += c[0]; ay += c[1]; }
        b.vx += ax * dt; b.vy += ay * dt;
        const sp = Math.hypot(b.vx, b.vy), mu = sp < 0.02 ? b.muS : b.muP, f = mu * gN * dt;
        if (sp <= f) { b.vx = 0; b.vy = 0; } else { b.vx -= (b.vx / sp) * f; b.vy -= (b.vy / sp) * f; }
        const fw = (b.muW !== undefined ? b.muW * gN * dt : f) * 2.2 / Math.max(0.02, b._rb); // une bille roule sur la vitre mais pivote mal
        b.w = Math.abs(b.w) <= fw ? 0 : b.w - Math.sign(b.w) * fw;
        if (b.visq) { const k = Math.exp(-b.visq * dt); b.vx *= k; b.vy *= k; b.w *= k; }
      }
      // l'huile : les gouttes proches s'attirent (cohésion), se recouvrent et se séparent quand on secoue
      gouttes.length = 0;
      for (let i = 0; i < C.length; i++) if (C[i].huile) gouttes.push(C[i]);
      for (let i = 0; i < gouttes.length; i++) {
        const a = gouttes[i];
        for (let j = i + 1; j < gouttes.length; j++) {
          const b = gouttes[j]; if (b.couche !== a.couche) continue;
          const dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r;
          if (dx * dx + dy * dy > m * m * 2.26) continue;
          const d = Math.hypot(dx, dy) || 1e-6;
          if (d > m * 1.5) continue;
          if (a._dort || b._dort) { if (d < m * 1.2) { reveiller(a); reveiller(b); } else continue; }
          const k = d < m * 0.55 ? -(m * 0.55 - d) * 30 : (d - m * 0.55) * 1.6 * (1 - d / (m * 1.5)) * 3; // repousse au cœur, attire autour
          const fx = (dx / d) * k * dt, fy = (dy / d) * k * dt;
          a.vx += fx * (b._m / (a._m + b._m)) * 2; a.vy += fy * (b._m / (a._m + b._m)) * 2;
          b.vx -= fx * (a._m / (a._m + b._m)) * 2; b.vy -= fy * (a._m / (a._m + b._m)) * 2;
        }
      }
      // la main qui tient une pièce : ressort amorti vers le doigt
      if (M.saisie) {
        const s = M.saisie, b = s.b, c = Math.cos(b.a), sn = Math.sin(b.a);
        const ax = b.x + c * s.lx - sn * s.ly, ay = b.y + sn * s.lx + c * s.ly;
        const vx = (s.tx - ax) / 0.07, vy = (s.ty - ay) / 0.07;
        b.vx += (vx - b.vx) * 0.5; b.vy += (vy - b.vy) * 0.5; b.w *= 0.9;
      }
      // 2. contacts : les vitesses et les points passent dans des tableaux plats, le temps du calcul
      pairesEtContacts();
      const N = C.length;
      if (V.length < 6 * (N + 1)) V = new Float64Array(6 * (N + 17));
      for (let i = 0; i < N; i++) { const b = C[i], o = 6 * i; b._i = i; V[o] = b.vx; V[o + 1] = b.vy; V[o + 2] = b.w; V[o + 3] = V[o + 4] = V[o + 5] = 0; }
      V.fill(0, 6 * N, 6 * N + 6);               // la paroi : un corps immobile
      let nl = 0;
      for (let k = 0; k < ordre.length; k++) {
        const c = ordre[k], a = c.a, b = c.b;
        const aDyn = !(a._dort || a.epingle), bDyn = b && !(b._dort || b.epingle);
        if (!aDyn && !bDyn) continue;
        const ima = aDyn ? 1 / a._m : 0, iia = aDyn ? 1 / a._I : 0, imb = bDyn ? 1 / b._m : 0, iib = bDyn ? 1 / b._I : 0;
        const mu = b ? Math.sqrt(a.mu * b.mu) : a.mu * 0.8, e = b ? Math.max(a.rest, b.rest) : a.rest;
        const p = c.p, ia = 6 * a._i, ib = b ? 6 * b._i : 6 * N;
        if (LI.length < 3 * (nl + c.n)) {
          const L2 = new Float64Array(LG.length * 2), I2 = new Int32Array(LI.length * 2);
          L2.set(LG); I2.set(LI); LG = L2; LI = I2;
          PO = new Int32Array(PO.length * 2); PP = new Float64Array(PP.length * 2); PC = new Float64Array(PC.length * 2);
        }
        for (let i = 0; i < c.n; i++) {
          const o = NC * i, l = NL * nl, nx = p[o + 6], ny = p[o + 7];
          const rax = p[o] - a.x, ray = p[o + 1] - a.y, rbx = b ? p[o] - b.x : 0, rby = b ? p[o + 1] - b.y : 0;
          const rna = rax * ny - ray * nx, rnb = rbx * ny - rby * nx, rta = rax * nx + ray * ny, rtb = rbx * nx + rby * ny; // t = (-ny, nx) : r×t = rx·nx + ry·ny
          const vrx = V[ib] - V[ib + 2] * rby - (V[ia] - V[ia + 2] * ray), vry = V[ib + 1] + V[ib + 2] * rbx - (V[ia + 1] + V[ia + 2] * rax);
          const vn = vrx * nx + vry * ny, d = p[o + 2];
          let cible = d < 0 ? d / dt : 0;                         // contact anticipé : on peut encore s'approcher, jusqu'à combler l'écart
          if (vn < -0.3) cible = Math.max(cible, -e * vn);        // rebond seulement pour un vrai choc
          LG[l] = nx; LG[l + 1] = ny; LG[l + 2] = rax; LG[l + 3] = ray; LG[l + 4] = rbx; LG[l + 5] = rby;
          LG[l + 6] = 1 / (ima + imb + iia * rna * rna + iib * rnb * rnb);
          LG[l + 7] = 1 / (ima + imb + iia * rta * rta + iib * rtb * rtb);
          LG[l + 8] = cible; LG[l + 9] = p[o + 4]; LG[l + 10] = p[o + 5];
          LG[l + 11] = ima; LG[l + 12] = iia; LG[l + 13] = imb; LG[l + 14] = iib; LG[l + 15] = mu; LG[l + 16] = d; LG[l + 17] = vn;
          LI[3 * nl] = ia; LI[3 * nl + 1] = ib; LI[3 * nl + 2] = k;
          nl++;
        }
      }
      resoudre(LG, LI, V, nl);
      degager(LG, LI, V, nl, dt);
      for (let i = 0; i < N; i++) { const b = C[i], o = 6 * i; b.vx = V[o]; b.vy = V[o + 1]; b.w = V[o + 2]; }
      // 4. impulsions gardées pour le pas suivant ; chocs entendus (un par paire, le plus fort)
      for (let l = 0; l < nl;) {
        const k = LI[3 * l + 2], c = ordre[k], p = c.p;
        let best = 0, bi = -1;
        for (let i = 0; i < c.n; i++, l++) {
          const Pn = (p[NC * i + 4] = LG[NL * l + 9]); p[NC * i + 5] = LG[NL * l + 10];
          const f = -LG[NL * l + 17];
          if (f > best && Pn > 0) { best = f; bi = i; }
        }
        if (bi >= 0 && best > 0.12) M.chocs.push({ force: Math.min(1, (best - 0.12) / 1.3), a: c.a, b: c.b, x: p[NC * bi], y: p[NC * bi + 1] });
      }
      // 5. intégration, sommeil
      const gAng = Math.atan2(M.gy, M.gx);
      for (let i = 0; i < N; i++) {
        const b = C[i];
        if (b.epingle) { b.vx = b.vy = b.w = 0; continue; }
        if (b._dort) {
          let dg = gAng - b._gDort; dg = Math.atan2(Math.sin(dg), Math.cos(dg));
          if (Math.abs(dg) > G_REVEIL) reveiller(b); else continue;
        }
        b.x += (b.vx + V[6 * i + 3]) * dt; b.y += (b.vy + V[6 * i + 4]) * dt; b.a += (b.w + V[6 * i + 5]) * dt;
        majMonde(b);
        const vv = Math.hypot(b.vx, b.vy);
        if (vv < V_DORT * 2.5 && Math.abs(b.w) < W_DORT * 2.5 && !M.saisie) { b.vx *= 0.94; b.vy *= 0.94; b.w *= 0.94; } // les reptations très lentes s'éteignent
        if (vv < V_DORT && Math.abs(b.w) < W_DORT && M.saisie?.b !== b) {
          b._tRepos += dt;
          if (b._tRepos > T_DORT) { b._dort = true; b.vx = b.vy = b.w = 0; b._gDort = gAng; }
        } else b._tRepos = 0;
      }
      // un corps éveillé qui pousse un dormant le réveille
      for (let i = 0; i < ordre.length; i++) {
        const c = ordre[i], a = c.a, b = c.b; if (!b) continue;
        if (a._dort !== b._dort) {
          const ev = a._dort ? b : a, dor = a._dort ? a : b;
          if (Math.hypot(ev.vx, ev.vy) > V_DORT * 3 || Math.abs(ev.w) > W_DORT * 3) for (let q = 0; q < c.n; q++) if (c.p[NC * q + 2] > MOU * 2 || c.p[NC * q + 4] > 1e-5) { reveiller(dor); break; }
        }
      }
    }

    function resoudre(L, I, V, nl) {
      // impulsions gardées du pas précédent (après avoir lu toutes les vitesses d'approche : sinon le rebond se nourrit d'elles)
      for (let k = 0; k < nl; k++) {
        const l = NL * k, a = I[3 * k], b = I[3 * k + 1], nx = L[l], ny = L[l + 1], Pn = L[l + 9], Pt = L[l + 10];
        const Px = Pn * nx - Pt * ny, Py = Pn * ny + Pt * nx;
        V[a] -= Px * L[l + 11]; V[a + 1] -= Py * L[l + 11]; V[a + 2] -= (L[l + 2] * Py - L[l + 3] * Px) * L[l + 12];
        V[b] += Px * L[l + 13]; V[b + 1] += Py * L[l + 13]; V[b + 2] += (L[l + 4] * Py - L[l + 5] * Px) * L[l + 14];
      }
      for (let it = 0; it < ITER; it++) {
        for (let k = 0; k < nl; k++) {
          const l = NL * k, a = I[3 * k], b = I[3 * k + 1];
          const nx = L[l], ny = L[l + 1], rax = L[l + 2], ray = L[l + 3], rbx = L[l + 4], rby = L[l + 5];
          const ima = L[l + 11], iia = L[l + 12], imb = L[l + 13], iib = L[l + 14];
          let ax = V[a], ay = V[a + 1], aw = V[a + 2], bx = V[b], by = V[b + 1], bw = V[b + 2];
          // frottement
          let vrx = bx - bw * rby - (ax - aw * ray), vry = by + bw * rbx - (ay + aw * rax);
          const vt = -vrx * ny + vry * nx, maxT = L[l + 15] * L[l + 9], Pt0 = L[l + 10];
          const Pt = Math.max(-maxT, Math.min(maxT, Pt0 + -vt * L[l + 7])), dPt = Pt - Pt0;
          L[l + 10] = Pt;
          let Px = -dPt * ny, Py = dPt * nx;
          ax -= Px * ima; ay -= Py * ima; aw -= (rax * Py - ray * Px) * iia;
          bx += Px * imb; by += Py * imb; bw += (rbx * Py - rby * Px) * iib;
          // normale
          vrx = bx - bw * rby - (ax - aw * ray); vry = by + bw * rbx - (ay + aw * rax);
          const Pn0 = L[l + 9], Pn = Math.max(0, Pn0 + (L[l + 8] - (vrx * nx + vry * ny)) * L[l + 6]), dPn = Pn - Pn0;
          L[l + 9] = Pn;
          Px = dPn * nx; Py = dPn * ny;
          V[a] = ax - Px * ima; V[a + 1] = ay - Py * ima; V[a + 2] = aw - (rax * Py - ray * Px) * iia;
          V[b] = bx + Px * imb; V[b + 1] = by + Py * imb; V[b + 2] = bw + (rbx * Py - rby * Px) * iib;
        }
      }
    }
    /* 3. pseudo-vitesses (V[3..5] de chaque corps) : sortir des pénétrations sans rien rendre en énergie */
    function degager(L, I, V, nl, dt) {
      let n = 0;
      for (let k = 0; k < nl; k++) { const d = L[NL * k + 16]; if (!(d <= MOU)) { PO[n] = k; PP[n] = 0; PC[n++] = Math.min(POUSSE_MAX, BETA * (d - MOU) / dt); } }
      for (let it = 0; it < ITER_POS; it++) {
        for (let q = 0; q < n; q++) {
          const k = PO[q], l = NL * k, a = I[3 * k] + 3, b = I[3 * k + 1] + 3;
          const nx = L[l], ny = L[l + 1], rax = L[l + 2], ray = L[l + 3], rbx = L[l + 4], rby = L[l + 5];
          const vrx = V[b] - V[b + 2] * rby - (V[a] - V[a + 2] * ray), vry = V[b + 1] + V[b + 2] * rbx - (V[a + 1] + V[a + 2] * rax);
          const P0 = PP[q], P1 = Math.max(0, P0 + (PC[q] - (vrx * nx + vry * ny)) * L[l + 6]), d = P1 - P0;
          PP[q] = P1;
          const Px = d * nx, Py = d * ny;
          V[a] -= Px * L[l + 11]; V[a + 1] -= Py * L[l + 11]; V[a + 2] -= (rax * Py - ray * Px) * L[l + 12];
          V[b] += Px * L[l + 13]; V[b + 1] += Py * L[l + 13]; V[b + 2] += (rbx * Py - rby * Px) * L[l + 14];
        }
      }
    }

    /* avance de dt secondes (pas fixes) ; renvoie le nombre de pas faits */
    M.avancer = function (dt) {
      acc = Math.min(acc + dt, PAS * 12);
      let n = 0;
      while (acc >= PAS) { pas(); acc -= PAS; n++; }
      return n;
    };
    M.pasFixe = pas;
    M.agitation = function () {
      let e = 0, n = 0;
      for (const b of M.corps) { if (b._dort || b.epingle) continue; n++; e += b.vx * b.vx + b.vy * b.vy + (b.w * b._rb) ** 2 * 0.5; }
      if (!n) return 0;
      return Math.min(1, Math.sqrt(e / Math.max(1, M.corps.length)) / 0.18 + n / Math.max(1, M.corps.length) * 0.08);
    };
    M.endormis = () => M.corps.every((b) => b._dort || b.epingle);
    return M;
  }

  /* ---------- la promenade : lenteur extrême, petites reprises, demi-tours, attente après chaque chute ---------- */
  function promenade(alea) {
    alea = alea || Math.random;
    const P = { etat: 'tourne', sens: 1, omega: 0, cible: 0.05, t: 0, duree: 12, attente: 0, calme: 0 };
    P.vitesse = function (dt, agitation, omegaActuel) {
      P.t += dt;
      if (P.etat === 'attend') {
        P.cible = 0;
        if (agitation < 0.04) P.calme += dt; else P.calme = 0;
        if (P.calme > P.attente) { // on repart, parfois dans l'autre sens, parfois par une petite reprise
          const r = alea();
          if (r < 0.28) P.sens = -P.sens;
          P.etat = r > 0.8 ? 'reprise' : 'tourne'; P.t = 0; P.duree = P.etat === 'reprise' ? 1.2 + alea() * 1.4 : 8 + alea() * 22;
        }
      } else {
        const lent = P.etat === 'reprise' ? 0.2 + alea() * 0.0 : 0.035 + 0.035 * (0.5 + 0.5 * Math.sin(P.t * 0.21 + 1.3));
        P.cible = P.sens * lent;
        if (agitation > 0.3 && P.t > 1.5) { P.etat = 'attend'; P.attente = 2.5 + alea() * 4.5; P.calme = 0; }
        else if (P.t > P.duree) {
          if (P.etat === 'reprise' || alea() < 0.55) { P.etat = 'attend'; P.attente = 1.5 + alea() * 3; P.calme = 0; }
          else { if (alea() < 0.35) P.sens = -P.sens; P.t = 0; P.duree = 8 + alea() * 20; }
        }
      }
      // approche amortie de la vitesse visée : jamais de saut (reprise en main douce dans les deux sens)
      if (omegaActuel !== undefined) P.omega = omegaActuel;
      const k = 1 - Math.exp(-dt / (P.etat === 'attend' ? 1.6 : 2.4));
      P.omega += (P.cible - P.omega) * k;
      return P.omega;
    };
    return P;
  }

  /* ---------- branchement sur KC (contrat) ---------- */
  const monde = moteur();
  let liees = -1, promen = null, angleAvant = null, omegaAvant = 0, omegaMesure = 0, agit = 0;

  function lier() { // (re)construit le monde depuis KC.pieces.liste quand la composition change
    const P = KC.pieces;
    if (!P || !P.liste) return;
    if (P.version === liees && monde.corps.length === P.liste.length) return;
    const vivants = new Set(P.liste);                 // par identité : une nouvelle composition réutilise les mêmes numéros
    if (monde.corps.some((b) => !vivants.has(b))) {
      monde.corps = monde.corps.filter((b) => vivants.has(b));
      monde.oublier((c) => vivants.has(c.a) && (!c.b || vivants.has(c.b)));
    }
    const dedans = new Set(monde.corps);
    for (const p of P.liste) if (!dedans.has(p)) {
      if (!p._prete) preparer(p, p.densite);
      monde.corps.push(p); majMonde(p);
    }
    monde.corps.sort((a, b) => P.liste.indexOf(a) - P.liste.indexOf(b));
    monde.reveiller();
    liees = P.version;
  }

  /* phosphore (matière Noctiluca) : la chambre flotte, de lents courants tournants la brassent sans jamais s'arrêter */
  const COURANT = [0, 0];
  function courantNoctiluca(b, t) {
    const s = b.graine || 0;
    COURANT[0] = -b.y * 0.22 + Math.sin(t * 0.19 + s * 40) * 0.09; COURANT[1] = b.x * 0.22 + Math.cos(t * 0.17 + s * 31) * 0.09;
    return COURANT;
  }
  function reglerCharge() {
    const ch = KC.pieces && KC.pieces.reglage ? KC.pieces.reglage.charge : 'eclats';
    monde.gEchelle = ch === 'phosphore' ? 0.12 : 1;
    monde.courant = ch === 'phosphore' ? courantNoctiluca : null;
  }
  function emettreChocs() {
    if (!KC.bus) { monde.chocs.length = 0; return; }
    // regroupe : au plus quelques chocs par image, le plus fort d'abord ; douze reflets d'un choc = un seul son (il vient de la chambre)
    const l = monde.chocs.splice(0).sort((x, y) => y.force - x.force).slice(0, 4);
    for (const c of l) {
      const m = c.b && (c.b.matiere === 'metal' || c.b.matiere === 'or') ? c.b.matiere : c.a.matiere;
      KC.bus.emettre('choc', { force: c.force, matiere: m, r: Math.max(c.a.r || 0.1, c.b ? c.b.r || 0.1 : 0), x: c.x, y: c.y, id: c.a.id, paroi: !c.b });
    }
  }

  KC.physique = {
    moteur, preparer, promenade, enveloppe,
    monde,
    init() { lier(); },
    pas(dt) {
      const e = KC.etat || {};
      lier();
      if (!monde.corps.length) return;
      // la promenade fait tourner le tube quand personne ne le tient
      if (angleAvant === null) angleAvant = e.angle || 0;
      if (dt > 0) omegaMesure = ((e.angle || 0) - angleAvant) / dt;
      if (e.promenade && !e.main && dt > 0) {
        if (!promen) promen = promenade(KC.alea ? KC.alea((e.graine || 1) ^ 0x5a17) : Math.random);
        const w = promen.vitesse(dt, agit, promen._lache ? undefined : omegaMesure);
        promen._lache = true;
        e.angle = (e.angle || 0) + w * dt;
      } else if (promen) promen._lache = false; // à la reprise, la promenade part de la vitesse laissée par le doigt
      const om = dt > 0 ? ((e.angle || 0) - angleAvant) / dt : 0;
      monde.alpha = dt > 0 ? (om - omegaAvant) / dt : 0; monde.omega = om; omegaAvant = om; angleAvant = e.angle || 0;
      const g = KC.gravite ? KC.gravite() : [-Math.sin(e.angle || 0), -Math.cos(e.angle || 0)];
      const l = Math.hypot(g[0], g[1]) || 1;
      monde.gx = g[0] / l; monde.gy = g[1] / l;
      reglerCharge();
      if (monde.avancer(dt) > 0) {
        const bouge = !monde.endormis();
        if (bouge && KC.pieces) KC.pieces.version++, liees = KC.pieces.version;
      }
      agit = monde.agitation();
      emettreChocs();
    },
    secouer(x, y, force) { lier(); monde.secouer(x || 0, y || 0, force === undefined ? 0.6 : force); },
    agitation: () => agit,
    saisir(p, x, y) { monde.saisir(p, x, y); },
    tirer(x, y) { monde.tirer(x, y); },
    lacher() { monde.lacher(); },
    epingler(p, oui) { p.epingle = !!oui; if (!oui) monde.reveiller(); },
    /* repose des positions cuites : [x, y, a, vx, vy, w, endormi] par pièce, dans l'ordre de la liste */
    restaurer(etats) {
      lier(); reglerCharge();
      KC.pieces.liste.forEach((p, i) => { const q = etats[i]; p.x = q[0]; p.y = q[1]; p.a = q[2]; p.vx = q[3]; p.vy = q[4]; p.w = q[5]; p._dort = !!q[6]; });
      monde.chocs.length = 0;
    },
    /* la même chute que reposer(1,1) puis reposer(0,5), dans un monde à part : rend une fonction à appeler (budget en ms) jusqu'à « true » */
    aPart(L, charge) {
      const m = moteur(), g = KC.gravite ? KC.gravite() : [0, -1], l = Math.hypot(g[0], g[1]) || 1;
      m.gx = g[0] / l; m.gy = g[1] / l;
      m.gEchelle = charge === 'phosphore' ? 0.12 : 1; m.courant = charge === 'phosphore' ? courantNoctiluca : null;
      const tenus = L.filter((p) => p.cobalt || p.soleil);
      tenus.forEach((p) => (p.epingle = true));
      for (const p of L) m.ajouter(p);
      const phases = [Math.round(1.1 / (PAS * 2)), Math.round(0.5 / (PAS * 2))];
      let k = 0, i = 0;
      return function (budget) {
        const t0 = performance.now();
        while (k < 2) {
          if (i >= phases[k] || (i > 61 && m.endormis())) {
            if (k === 0) { tenus.forEach((p) => (p.epingle = false)); m.reveiller(); }
            k++; i = 0; continue;
          }
          m.pasFixe(PAS * 2); i++;
          if (performance.now() - t0 >= budget) return false;
        }
        return true;
      };
    },
    /* fait tomber la composition jusqu'au repos sans rien dessiner (au départ, après un changement de charge) */
    reposer(secondes) {
      lier();
      const e = KC.etat || {}, g = KC.gravite ? KC.gravite() : [-Math.sin(e.angle || 0), -Math.cos(e.angle || 0)], l = Math.hypot(g[0], g[1]) || 1;
      monde.gx = g[0] / l; monde.gy = g[1] / l; monde.omega = monde.alpha = 0; reglerCharge();
      const n = Math.round((secondes || 3) / (PAS * 2));               // pas doublé : on ne regarde pas, on attend le repos
      for (let i = 0; i < n; i++) { monde.pasFixe(PAS * 2); if (i > 60 && monde.endormis()) break; }
      monde.chocs.length = 0;
      if (KC.pieces) KC.pieces.version++, liees = KC.pieces.version;
    }
  };
})();
