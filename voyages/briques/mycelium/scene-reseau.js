/* Le Mycélium · la forêt souterraine (mycorhizes : sucre contre minéraux).
   Le modèle (lumière, paiements, routes, coupes) vient de Fascinations ; l'image est refaite : photos de lisière (jour et nuit) et de coupe de sol,
   arbres ramifiés feuille à feuille, racines en volume avec leurs manteaux fongiques, feutre d'hyphes dense. Tout ce qui ne bouge pas est peint une fois. */
(function boot() {
  if (!window.FK) return setTimeout(boot, 12);
  const { TAU, clamp, rnd, rint, layer, scale } = window.FK;
  const M = (window.FK_MYCE = window.FK_MYCE || {});
  const fr = (x, d = 0) => x.toFixed(d).replace('.', ',');
  const cfg = { share: false, day: 50, cycle: true };
  const KIND = {
    bouleau: { nom: 'Bouleau', h: 0.32, col: [148, 196, 84] },
    douglas: { nom: 'Douglas', h: 0.4, col: [46, 104, 70] },
    jeune: { nom: 'Jeune douglas', h: 0.4, col: [56, 118, 78] },
    hetre: { nom: 'Jeune hêtre', h: 0.3, col: [104, 160, 70] },
  };
  function glow(c) {
    const s = layer(32, 32), g = s.g, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, `rgba(${c},1)`); gr.addColorStop(0.25, `rgba(${c},.55)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return s.c;
  }

  M.reseau = function (env) {
    const ctx = env.ctx, W = env.w, H = env.h, au = env.audio;
    let quiet = true;
    const snd = () => !quiet && au && au.on;
    const V = () => env.view || { x0: 0, x1: W };
    const V0 = V(), VX = V0.x0, VW = V0.x1 - V0.x0;
    const GY = Math.round(H * 0.42); // la surface du sol
    const kS = clamp(Math.min(VW, H) / 700, 0.7, 1.6);
    const SUG = glow('255,190,80'), MIN = glow('90,205,255'), SHR = glow('255,140,200');
    const IM = env.images || {}, D2 = Math.min(2, env.dpr || 1);
    const calque = (w, h) => { const L = layer(Math.ceil(w * D2), Math.ceil(h * D2)); L.g.scale(D2, D2); return L; }; // calque à la finesse de l'écran, en unités de la scène
    const pose = (L) => ctx.drawImage(L.c, 0, 0, L.w / D2, L.h / D2);
    const quand = (im, f) => { if (!im) return; if (!(im.complete && im.naturalWidth)) im.addEventListener('load', () => { if (!parti) f(); }, { once: true }); };
    let parti = false;
    const hz = (() => { let a = 20231; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();

    /* ─ décor : le sol ─ */
    const soil = calque(W, H), patches = [];
    // des poches de phosphate et d'azote, plus loin et plus profond que les racines
    for (const [fx, fy] of [[0.04, 0.82], [0.36, 0.9], [0.66, 0.66], [0.97, 0.86], [0.5, 0.56], [0.18, 0.58]]) patches.push({ x: VX + VW * fx + rnd(20, -20), y: GY + (H - GY) * fy * (H > W ? 0.88 : 1), r: 34 * kS, q: 1 });
    function peindreSol() {
      const g = soil.g; g.clearRect(0, 0, W, H);
      const gr = g.createLinearGradient(0, GY, 0, H); gr.addColorStop(0, '#24170f'); gr.addColorStop(0.35, '#3a281a'); gr.addColorStop(1, '#4a3420'); g.fillStyle = gr; g.fillRect(0, GY, W, H - GY);
      const im = IM.foretSol;
      if (im && im.complete && im.naturalWidth) { // la photo : le ras du sol est à 13,5 % de sa hauteur ; on la répète en miroir si l'écran est large
        const ih = (H - GY) / 0.865, iw = Math.min(ih * im.naturalWidth / im.naturalHeight, Math.max(W / 2, 520)), y0 = GY - ih * 0.135;
        for (let k = 0, x = 0; x < W; k++, x += iw) { g.save(); if (k % 2) { g.translate(x + iw, 0); g.scale(-1, 1); g.drawImage(im, 0, y0, iw + 1, ih); } else g.drawImage(im, x, y0, iw + 1, ih); g.restore(); }
      }
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(26,42,22,.42)'; g.fillRect(0, 0, W, GY + 4); g.globalCompositeOperation = 'source-over'; // l'herbe vit à l'ombre des arbres
      // la terre reste sombre : la lumière viendra du réseau
      g.globalCompositeOperation = 'source-atop'; const v = g.createLinearGradient(0, GY - 30, 0, H); v.addColorStop(0, 'rgba(10,8,14,0)'); v.addColorStop(0.09, 'rgba(12,8,10,.34)'); v.addColorStop(0.5, 'rgba(10,8,14,.60)'); v.addColorStop(1, 'rgba(6,6,14,.80)'); g.fillStyle = v; g.fillRect(0, GY - 40, W, H - GY + 40); g.globalCompositeOperation = 'source-over';
      // minéraux : grains clairs pris dans la terre, et leur lueur
      for (const p of patches) {
        const { x, y, r } = p; g.globalCompositeOperation = 'lighter';
        const pg = g.createRadialGradient(x, y, 0, x, y, r * 1.9); pg.addColorStop(0, 'rgba(60,150,190,.26)'); pg.addColorStop(0.5, 'rgba(40,110,150,.10)'); pg.addColorStop(1, 'rgba(40,110,150,0)'); g.fillStyle = pg; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); g.globalCompositeOperation = 'source-over';
        for (let k = 0; k < 46; k++) {
          const a = hz() * TAU, d = Math.pow(hz(), 0.7) * r, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * 0.72, q = (0.7 + 2.6 * hz() * hz()) * kS, b = hz() * TAU, n = 4 + (hz() * 3 | 0);
          g.beginPath(); for (let j = 0; j < n; j++) { const u = b + j / n * TAU, l = q * (0.7 + 0.5 * hz()); g.lineTo(cx + Math.cos(u) * l, cy + Math.sin(u) * l * 0.85); } g.closePath();
          const cg = g.createLinearGradient(cx - q, cy - q, cx + q, cy + q); cg.addColorStop(0, 'rgba(206,240,250,.95)'); cg.addColorStop(0.45, 'rgba(96,170,196,.85)'); cg.addColorStop(1, 'rgba(20,52,72,.9)'); g.fillStyle = cg; g.fill();
        }
      }
    }
    const solN = calque(W, GY + 60); // la même bande d'herbe, la nuit
    const sols = () => { peindreSol(); const g = solN.g; g.clearRect(0, 0, W, GY + 60); g.drawImage(soil.c, 0, 0, soil.w / D2, soil.h / D2); g.globalCompositeOperation = 'source-atop'; const n = g.createLinearGradient(0, 0, 0, GY + 60); n.addColorStop(0, 'rgba(5,12,30,.80)'); n.addColorStop(GY / (GY + 60), 'rgba(5,10,26,.74)'); n.addColorStop(1, 'rgba(5,10,26,0)'); g.fillStyle = n; g.fillRect(0, 0, W, GY + 60); g.globalCompositeOperation = 'source-over'; };
    sols(); quand(IM.foretSol, sols);

    /* ─ la lisière, de jour et de nuit ─ */
    const fondJ = calque(W, GY + 2), fondN = calque(W, GY + 2);
    function peindreFond(L, im, c0, c1) {
      const g = L.g, gr = g.createLinearGradient(0, 0, 0, GY); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(0, 0, W, GY + 2);
      if (!(im && im.complete && im.naturalWidth)) return;
      const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(W / iw, GY / (ih * 0.94)), sw = W / k, sh = GY / k; // le bas de l'image est caché par l'herbe
      g.drawImage(im, (iw - sw) * 0.5, ih * 0.97 - sh, sw, sh, 0, 0, W, GY + 2);
    }
    const fonds = () => { peindreFond(fondJ, IM.foretJour, '#86b4e4', '#dfe9dc'); peindreFond(fondN, IM.foretNuit, '#050a1c', '#16263a'); };
    fonds(); quand(IM.foretJour, fonds); quand(IM.foretNuit, fonds);

    /* ─ les arbres ─ */
    const trees = [];
    /* Un arbre peint une fois : charpente récursive, puis feuillage en trois épaisseurs, du fond sombre vers les feuilles qui prennent la lumière (en haut à gauche). */
    function crownCanvas(kind, hpx, sick) {
      const conif = kind === 'douglas' || kind === 'jeune', w = Math.ceil(hpx * (conif ? 0.60 : 0.86)), h = Math.ceil(hpx * 1.02), L = layer(Math.ceil(w * D2), Math.ceil(h * D2)), g = L.g; g.scale(D2, D2);
      let gr0 = Math.round(hpx * 91 + kind.length * 577) | 0; const R = () => { gr0 = (gr0 + 0x6D2B79F5) | 0; let t = Math.imul(gr0 ^ (gr0 >>> 15), 1 | gr0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // même graine : l'arbre malade a exactement la même forme
      const cx = w / 2, col = sick ? [170, 140, 62] : KIND[kind].col;
      const teinte = (k, j) => { const v = j * (R() - 0.5); return `rgb(${clamp(col[0] * k + v * 40 + k * 14, 0, 255) | 0},${clamp(col[1] * k + v * 26 + k * 8, 0, 255) | 0},${clamp(col[2] * k + v * 18, 0, 255) | 0})`; };
      g.lineCap = 'round'; g.lineJoin = 'round';
      function tronc(larg, haut, c0, c1, c2) { // fût évasé au pied
        const b = larg * 2.1; g.beginPath(); g.moveTo(cx - b, h); g.quadraticCurveTo(cx - larg, h * 0.95, cx - larg, h * 0.86); g.lineTo(cx - larg * 0.25, haut); g.lineTo(cx + larg * 0.25, haut); g.lineTo(cx + larg, h * 0.86); g.quadraticCurveTo(cx + larg, h * 0.95, cx + b, h); g.closePath();
        const tg = g.createLinearGradient(cx - larg * 1.2, 0, cx + larg * 1.4, 0); tg.addColorStop(0, c1); tg.addColorStop(0.3, c0); tg.addColorStop(1, c2); g.fillStyle = tg; g.fill();
      }
      if (conif) {
        tronc(hpx * 0.017, h * 0.02, '#8a6248', '#5c3e2c', '#23160f');
        for (let i = 0; i < 90; i++) { const y = h * (0.25 + 0.75 * R()), x = cx + (R() - 0.5) * hpx * 0.03; g.strokeStyle = R() < 0.5 ? 'rgba(20,12,8,.5)' : 'rgba(170,130,100,.25)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 1.5, y + hpx * 0.02); g.stroke(); }
        // branches en verticilles, retombantes ; chacune porte ses rameaux d'aiguilles pendants
        const nb = kind === 'douglas' ? 170 : 96, Br = [];
        for (let i = 0; i < nb; i++) { const u = Math.pow(i / nb, 0.86), th = i * 2.39996 + R() * 0.5; Br.push({ u, z: Math.sin(th), c: Math.cos(th), l: w * (0.03 + 0.44 * Math.pow(u, 0.82)) * (0.78 + 0.34 * R()) }); }
        Br.sort((a, b) => a.z - b.z || a.u - b.u);
        for (const b of Br) {
          const y0 = h * (0.035 + 0.80 * b.u), dx = b.c * b.l, av = 0.5 + 0.5 * b.z, chute = b.l * (0.24 + 0.30 * b.u) + b.z * b.l * 0.10, relev = b.l * 0.10, lum = (0.34 + 0.52 * av) * (b.c < 0 ? 1.18 : 0.80) * (1.10 - 0.25 * b.u), n = Math.max(7, (b.l / (hpx * 0.0075)) | 0);
          const P = (t) => [cx + dx * t, y0 + chute * Math.pow(t, 1.25) - relev * t * t * t];
          g.strokeStyle = `rgba(${(52 * lum) | 0},${(38 * lum) | 0},${(26 * lum) | 0},.9)`; g.lineWidth = Math.max(0.5, hpx * 0.0045); g.beginPath(); g.moveTo(cx, y0); for (let k = 1; k <= 6; k++) { const q = P(k / 6); g.lineTo(q[0], q[1]); } g.stroke();
          for (let k = 1; k <= n; k++) { const t = k / n, q = P(t), lr = hpx * (0.012 + 0.020 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14))) * (0.7 + 0.6 * R());
            for (let e = 0; e < 3; e++) { const sg = e === 0 ? -1 : e === 1 ? 1 : 0, ax = sg * lr * 0.55 + Math.sign(dx || 1) * lr * 0.35, ay = lr * (0.55 + 0.35 * R()), kk = lum * (e === 0 ? 1.15 : e === 1 ? 0.9 : 0.72) * (0.8 + 0.4 * R()) * (0.86 + 0.3 * t); g.strokeStyle = teinte(kk, 0.5); g.lineWidth = Math.max(0.55, hpx * 0.0042); g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[0] + ax * 0.7, q[1] + ay * 0.3, q[0] + ax, q[1] + ay); g.stroke(); } }
        }
        g.strokeStyle = teinte(0.9, 0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(cx, 0); g.lineTo(cx, h * 0.06); g.stroke();
      } else {
        const boul = kind === 'bouleau', Bt = [];
        const rec = (x, y, a, l, e, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, mx = (x + x1) / 2 + (R() - 0.5) * l * 0.22, my = (y + y1) / 2 + (R() - 0.5) * l * 0.12; Bt.push([x, y, mx, my, x1, y1, e, d]); if (d <= 0) return; const n = d > 3 ? 2 + (R() < 0.6 ? 1 : 0) : 2 + (R() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) rec(x1, y1, a + (i - (n - 1) / 2) * (0.62 + 0.25 * R()) + (R() - 0.5) * 0.4 + (boul && d < 2 ? 0.18 * Math.sign(Math.cos(a) || 1) : 0), l * (0.70 + 0.16 * R()), e * 0.62, d - 1); };
        const hautF = h * (boul ? 0.60 : 0.66);
        // une flèche qui monte jusqu'à la cime, et des charpentières de plus en plus courtes et dressées
        for (let i = 0, sg = 1; i < 17; i++, sg = -sg) { const u = i / 16, y = hautF + (h * 0.21 - hautF) * u, prof = Math.sin(Math.PI * Math.pow(0.16 + 0.80 * u, 0.85)), a = -Math.PI / 2 + sg * (1.18 - 0.72 * u) + (R() - 0.5) * 0.25; rec(cx + (R() - 0.5) * hpx * 0.008, y, a, hpx * (boul ? 0.115 : 0.135) * (0.35 + 0.75 * prof), hpx * 0.010 * (1.2 - 0.7 * u), 3); }
        rec(cx, h * 0.20, -Math.PI / 2, hpx * 0.045, hpx * 0.005, 2);
        const feuilles = []; for (const b of Bt) if (b[7] <= 3) { const n = b[7] === 0 ? 11 : b[7] === 3 ? 9 : 7; for (let i = 0; i < n; i++) { const t = R(), sp = hpx * (b[7] === 3 ? 0.05 : 0.034); feuilles.push([b[0] + (b[4] - b[0]) * t + (R() + R() - 1) * sp, b[1] + (b[5] - b[1]) * t + (R() + R() - 1) * sp + (boul ? R() * sp * 0.9 : 0), R()]); } }
        const mx0 = cx, my0 = h * 0.38, rr = hpx * 0.42, tf = hpx * (boul ? 0.0062 : 0.0075);
        const feuillage = (q0, q1, k0, k1, r) => { for (const f of feuilles) { if (f[2] < q0 || f[2] >= q1) continue; const nx = (f[0] - mx0) / rr, ny = (f[1] - my0) / rr, s = clamp(0.5 - 0.42 * nx - 0.55 * ny, 0, 1), k = k0 + (k1 - k0) * s; g.fillStyle = teinte(k * (0.82 + 0.36 * R()), 0.6); g.beginPath(); g.ellipse(f[0], f[1], tf * r * (0.8 + 0.6 * R()), tf * r * (0.45 + 0.3 * R()), R() * TAU, 0, TAU); g.fill(); } };
        feuillage(0, 0.42, 0.20, 0.46, 1.9);
        const c0 = boul ? '#efece4' : '#9a9084', c1 = boul ? '#c9c4ba' : '#6f665c', c2 = boul ? '#6d675f' : '#37302a';
        tronc(hpx * (boul ? 0.015 : 0.019), h * 0.18, c0, c1, c2);
        for (const b of Bt) { g.strokeStyle = boul && b[6] > hpx * 0.0125 ? '#b9b3a8' : boul ? '#5b4a40' : '#574c42'; g.lineWidth = Math.max(0.45, b[6]); g.beginPath(); g.moveTo(b[0], b[1]); g.quadraticCurveTo(b[2], b[3], b[4], b[5]); g.stroke(); }
        if (boul) for (let i = 0; i < 40; i++) { const y = h * (0.30 + 0.69 * R()), lg = hpx * (0.004 + 0.016 * R()), x = cx + (R() - 0.5) * hpx * 0.026 - lg / 2; g.fillStyle = `rgba(30,26,24,${0.4 + 0.5 * R()})`; g.beginPath(); g.ellipse(x + lg / 2, y, lg / 2, 0.5 + R() * hpx * 0.0028, 0, 0, TAU); g.fill(); }
        feuillage(0.42, 0.78, 0.42, 0.98, 1.45); feuillage(0.78, 1, 0.60, 1.42, 1.1);
      }
      return L.c;
    }
    function growRoots(t) {
      // racines : quelques pivots qui se ramifient ; chaque extrémité est une pointe colonisée par le champignon
      t.paths = []; t.segs = [];
      const sz = t.s, maxD = (H - GY) * (0.2 + 0.28 * sz), spread = Math.sqrt(VW * (H - GY)) * (0.09 + 0.17 * sz);
      const rec = (pts, x, y, a, len, w, depth) => {
        const n = 5; let px = x, py = y;
        const P = pts.slice();
        for (let k = 0; k < n; k++) {
          a += rnd(0.35, -0.35); a = clamp(a, 0.05, Math.PI - 0.05);
          const nx = px + Math.cos(a) * (len / n), ny = Math.min(H - 12, py + Math.sin(a) * (len / n));
          t.segs.push([px, py, nx, ny, w * (1 - (0.5 * k) / n)]);
          px = nx; py = ny; P.push([px, py]);
        }
        if (depth > 0) { const nb = 2; for (let b = 0; b < nb; b++) rec(P, px, py, a + rnd(0.9, -0.9), len * rnd(0.75, 0.55), w * 0.6, depth - 1); }
        else t.paths.push(P);
      };
      const nm = sz > 0.6 ? 4 : 2;
      for (let i = 0; i < nm; i++) {
        const a = Math.PI / 2 + ((i + 0.5) / nm - 0.5) * 2.2 + rnd(0.2, -0.2);
        rec([[t.x, GY]], t.x, GY, a, Math.min(maxD, spread) * rnd(0.6, 0.38), 7 * kS * sz + 1.5, sz > 0.6 ? 2 : 1);
      }
    }
    function mkTree(kind, fx, s) {
      const K = KIND[kind], hpx = H * K.h * (kind === 'jeune' ? 1 : 1);
      const t = { kind, nom: K.nom, x: VX + VW * fx, s, hpx, shade: false, fert: 0, vig: 1, P: 0, Pav: 0.5 * s * s, pay: 0, payAv: 0, rec: 0, recAv: 0, shIn: 0, shOut: 0, inAv: 0, outAv: 0, rc: 1, rm: 1, tips: [] };
      t.crown = crownCanvas(kind, hpx, false); t.sick = null; // la cime jaunie n'est peinte que si l'arbre souffre
      growRoots(t);
      trees.push(t);
      return t;
    }
    mkTree('bouleau', 0.2, 1); mkTree('douglas', 0.52, 1); mkTree('jeune', 0.78, 0.36);
    trees[2].under = trees[1]; // le jeune pousse à l'ombre du grand

    /* ─ le réseau d'hyphes : un graphe ─ */
    let nodes = [], edges = [];
    const adj = () => { for (const n of nodes) n.e = []; for (const e of edges) if (!e.cut) { nodes[e.a].e.push(e); nodes[e.b].e.push(e); } };
    function bez(e) {
      const A = nodes[e.a], B = nodes[e.b], dx = B.x - A.x, dy = B.y - A.y, P = [];
      const c1x = A.x + dx / 3 + e.ox, c1y = A.y + dy / 3 + e.oy, c2x = A.x + (2 * dx) / 3 - e.ox2, c2y = A.y + (2 * dy) / 3 - e.oy2;
      for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; P.push([u * u * u * A.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * B.x, u * u * u * A.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * B.y]); }
      e.pts = P; e.len = 0; for (let k = 1; k < P.length; k++) e.len += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
    }
    function link(a, b) {
      if (a === b || edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return;
      const A = nodes[a], B = nodes[b], L = Math.hypot(B.x - A.x, B.y - A.y), nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L, o = rnd(0.28, -0.28) * L, o2 = rnd(0.28, -0.28) * L;
      const e = { a, b, ox: nx * o, oy: ny * o, ox2: nx * o2, oy2: ny * o2, tr: 0, cut: false, grow: 1, re: 0 };
      bez(e); edges.push(e);
    }
    function buildNet() {
      nodes = []; edges = [];
      for (const t of trees) { t.tips = []; for (const P of t.paths) { const q = P[P.length - 1]; t.tips.push(nodes.length); nodes.push({ x: q[0], y: q[1], tree: t, path: P }); } }
      for (const p of patches) { p.node = nodes.length; nodes.push({ x: p.x, y: p.y, patch: p }); }
      const nH = Math.round(46 * clamp((VW * (H - GY)) / 400000, 0.6, 1.6));
      for (let k = 0, tries = 0; k < nH && tries < 2000; tries++) {
        const x = rnd(V0.x1 - 10, VX + 10), y = rnd(H - 14, GY + 30);
        if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 42 * kS)) continue;
        nodes.push({ x, y }); k++;
      }
      const R = Math.max(VW, H) * 0.2;
      nodes.forEach((n, i) => {
        const near = nodes.map((m, j) => [j, Math.hypot(m.x - n.x, m.y - n.y)]).filter(([j, d]) => j !== i && d < R && !(n.tree && m_same(n, nodes[j]))).sort((p, q) => p[1] - q[1]);
        const k = n.patch ? 4 : 3;
        for (let q = 0; q < Math.min(k, near.length); q++) link(i, near[q][0]);
      });
      adj(); dirty = true; fuzz();
    }
    const m_same = (n, m) => m.tree && m.tree === n.tree;
    let dirty = true;
    const DT = new Map(); // distances au but (chaque arbre, et les poches de minéraux)
    function dijkstra(src) {
      const d = new Float64Array(nodes.length).fill(Infinity), done = new Uint8Array(nodes.length);
      for (const s of src) d[s] = 0;
      for (;;) {
        let u = -1, best = Infinity;
        for (let i = 0; i < nodes.length; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; }
        if (u < 0) break;
        done[u] = 1;
        for (const e of nodes[u].e) { if (e.grow < 0.6) continue; const v = e.a === u ? e.b : e.a, nd = d[u] + e.len; if (nd < d[v]) d[v] = nd; }
      }
      return d;
    }
    function routes() {
      if (!dirty) return;
      dirty = false; DT.clear();
      for (const t of trees) DT.set(t, dijkstra(t.tips));
      DT.set('P', dijkstra(patches.map((p) => p.node)));
    }
    // descendre le champ de distance jusqu'au but ; renvoie la liste des arêtes traversées
    function walk(from, d) {
      if (!isFinite(d[from])) return null;
      const out = []; let u = from, guard = 0;
      while (d[u] > 0 && guard++ < 80) {
        let be = null, bd = d[u];
        for (const e of nodes[u].e) { if (e.grow < 0.6) continue; const v = e.a === u ? e.b : e.a; const dv = d[v] + rnd(6, 0); if (dv < bd) { bd = dv; be = e; } }
        if (!be) return null;
        out.push([be, be.a === u]); u = be.a === u ? be.b : be.a;
      }
      return { edges: out, end: u };
    }

    /* le feutre d'hyphes (calque) : chaque cordon est un faisceau de filaments qui se croisent, avec ses ramifications ; plus un voile très fin dans toute la terre fouillée */
    const fz = calque(W, H), voile = calque(W, H); let voileFait = 0;
    function filament(g, x, y, a, n, pas, tours, prof) {
      g.moveTo(x, y); let da = 0;
      for (let q = 0; q < n; q++) { da += (hz() - 0.5) * tours; da *= 0.86; a += da; x += Math.cos(a) * pas; y += Math.sin(a) * pas; if (y < GY + 6) { a = -a; y = GY + 6; } g.lineTo(x, y); if (prof > 0 && hz() < 0.10) { filament(g, x, y, a + (hz() < 0.5 ? -1 : 1) * (0.5 + 0.6 * hz()), (n - q) * 0.7 | 0, pas, tours, prof - 1); g.moveTo(x, y); } }
    }
    function fuzz() {
      const g = fz.g; g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
      if (voileFait !== trees.length) { // une fois par arbre planté
        voileFait = trees.length; const v = voile.g; v.clearRect(0, 0, W, H);
        for (const [al, lw, nb, lg] of [[0.10, 0.5, 9, 44], [0.17, 0.6, 4, 26]]) { v.strokeStyle = `rgba(226,226,214,${al})`; v.lineWidth = lw; v.beginPath(); for (const n of nodes) { if (n.y < GY + 8) continue; const m = n.tree ? nb : n.patch ? nb : (nb / 2 | 0); for (let i = 0; i < m; i++) filament(v, n.x, n.y, hz() * TAU, lg, 3.4 * kS, 0.62, 2); } v.stroke(); }
      }
      for (const passe of [0, 1, 2]) {
        g.strokeStyle = ['rgba(150,170,190,.10)', 'rgba(232,228,212,.26)', 'rgba(255,250,236,.42)'][passe]; g.lineWidth = [3.4, 0.75, 0.6][passe] * kS; g.beginPath();
        for (const e of edges) {
          if (e.cut) continue; const P = e.pts, nf = [1, 7, 3][passe];
          for (let f = 0; f < nf; f++) {
            const am = (passe === 1 ? 7.5 : 3) * kS * (hz() - 0.5) * 2, ph = hz() * TAU, fq = 0.5 + hz() * 1.1;
            for (let k = 0; k < P.length; k++) { const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = Math.sin(Math.PI * k / (P.length - 1)), o = passe ? am * u * Math.sin(k * fq + ph) + (hz() - 0.5) * 1.6 : 0, x = P[k][0] - (b[1] - a[1]) / l * o, y = P[k][1] + (b[0] - a[0]) / l * o; k ? g.lineTo(x, y) : g.moveTo(x, y); }
          }
          if (passe === 1) for (let k = 0; k < 7; k++) { const q = P[1 + rint(P.length - 2)]; filament(g, q[0], q[1], hz() * TAU, 11, 3 * kS, 0.6, 1); }
        }
        g.stroke();
      }
      // le manteau fongique : les fines racines finissent en petits doigts gonflés, fourchus, enveloppés de blanc
      for (const n of nodes) if (n.tree) {
        const P = n.path, q = P[P.length - 2] || P[0], a0 = Math.atan2(n.y - q[1], n.x - q[0]), r = 1.9 * kS;
        const gr = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, 17 * kS); gr.addColorStop(0, 'rgba(255,232,190,.30)'); gr.addColorStop(1, 'rgba(255,232,190,0)'); g.fillStyle = gr; g.fillRect(n.x - 18 * kS, n.y - 18 * kS, 36 * kS, 36 * kS);
        for (let k = 0; k < 5; k++) { const a = a0 + (k - 2) * 0.62 + (hz() - 0.5) * 0.4, l = (5 + 5 * hz()) * kS, mx = n.x + Math.cos(a) * l * 0.55, my = n.y + Math.sin(a) * l * 0.55; for (const sg of [-1, 1]) { const x = mx + Math.cos(a + sg * 0.5) * l * 0.5, y = my + Math.sin(a + sg * 0.5) * l * 0.5; g.strokeStyle = 'rgba(70,44,26,.6)'; g.lineWidth = r * 2.5; g.beginPath(); g.moveTo(n.x, n.y); g.quadraticCurveTo(mx, my, x, y); g.stroke(); g.strokeStyle = '#d8c09a'; g.lineWidth = r * 1.9; g.stroke(); g.strokeStyle = 'rgba(255,248,228,.85)'; g.lineWidth = r * 0.7; g.beginPath(); g.moveTo(n.x - r * 0.4, n.y - r * 0.5); g.quadraticCurveTo(mx - r * 0.4, my - r * 0.5, x - r * 0.4, y - r * 0.5); g.stroke(); } }
      }
    }
    buildNet();

    /* ─ les flux ─ */
    const parts = [];
    const pathLen = (P) => { let L = 0; for (let k = 1; k < P.length; k++) L += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return L; };
    function treeUp(t, path) { // de la pointe de racine jusque dans la couronne
      const P = path.slice().reverse(), top = GY - t.hpx * t.s * rnd(0.85, 0.45);
      P.push([t.x + rnd(3, -3), GY - 4], [t.x + rnd(6, -6) * t.s, top], [t.x + rnd(0.25, -0.25) * t.hpx * t.s, top + rnd(20, -10) * t.s]);
      return P;
    }
    function netPts(w) { const P = []; for (const [e, fwd] of w.edges) { const Q = fwd ? e.pts : e.pts.slice().reverse(); for (const q of Q) P.push(q); } return P; }
    function launch(P, kind, edgesUsed, to, amt) { parts.push({ P, L: pathLen(P), s: 0, k: kind, E: edgesUsed, to, amt, v: (kind === 'm' ? 70 : 60) * kS * rnd(1.2, 0.8) }); }
    function sendMineral(t, amt) {
      routes();
      const d = DT.get(t), cand = patches.filter((p) => isFinite(d[p.node]));
      if (!cand.length) return false;
      const p = cand[rint(cand.length)], w = walk(p.node, d);
      if (!w || !nodes[w.end].tree) return false;
      const P = [[p.x + rnd(10, -10), p.y + rnd(8, -8)]].concat(netPts(w), treeUp(t, nodes[w.end].path));
      launch(P, 'm', w.edges, t, amt); return true;
    }
    function sendSugar(t, amt, toTree) {
      routes();
      const tips = t.tips.filter((i) => isFinite((toTree ? DT.get(toTree) : DT.get('P'))[i]));
      if (!tips.length) return false;
      const ti = tips[rint(tips.length)], n = nodes[ti];
      const down = treeUp(t, n.path).reverse();
      const w = walk(ti, toTree ? DT.get(toTree) : DT.get('P'));
      if (!w) return false;
      let P = down.concat(netPts(w));
      if (toTree) P = P.concat(treeUp(toTree, nodes[w.end].path));
      launch(P, toTree ? 'x' : 's', w.edges, toTree || null, amt); return true;
    }

    /* ─ le temps, la lumière ─ */
    let T = 0.3 * cfg.day, rainT = 0;
    const sun = () => { const ph = cfg.cycle ? (T / cfg.day) % 1 : 0.35; return { ph, el: Math.sin(ph * TAU) }; };
    function light(t) {
      // avec le cycle, ×2,4 au plus fort du jour : en moyenne sur la journée, à peu près autant que sans cycle
      const el = Math.max(0, sun().el), day = cfg.cycle ? Math.min(1, el * 1.6) * 2.4 : 1;
      let L = day * (t.shade ? 0.22 : 1);
      if (t.under) L *= 0.2; // à l'ombre du grand douglas : un cinquième de la lumière
      return L;
    }
    let acc = new Map();
    function econ(dt) {
      // photosynthèse, paiement du champignon, minéraux en retour (proportionnels au paiement : le champignon récompense)
      const raining = rainT > 0;
      let payTot = 0;
      for (const t of trees) {
        const A = t.s * t.s;
        t.P = light(t) * A * (0.4 + 0.6 * t.vig);
        // les réserves lissent la journée : le bilan se fait sur une moyenne d'environ un jour
        const k = 1 - Math.exp(-dt / (cfg.cycle ? cfg.day : 8)); t.Pav += (t.P - t.Pav) * k;
        t.fert = Math.max(0, t.fert - dt / 45);
        t.pay = 0.28 * t.Pav * (1 - 0.75 * t.fert);
        payTot += t.pay;
      }
      const Mtot = 1.3 * (raining ? 1.8 : 1);
      // partage (hypothèse) : des arbres en excédent vers ceux en déficit, à travers le réseau
      let give = 0, needT = 0;
      for (const t of trees) {
        const A = t.s * t.s, resp = 0.25 * A;
        t.need = Math.max(0, resp + t.pay - t.Pav);
        t.extra = Math.max(0, t.Pav - resp - t.pay);
        needT += t.need; give += t.extra;
      }
      const sh = cfg.share ? Math.min(give * 0.3, needT * 0.5) : 0; // au plus la moitié du manque
      for (const t of trees) {
        const A = t.s * t.s, resp = 0.25 * A;
        t.rec = payTot > 0 ? (Mtot * t.pay) / payTot : 0;
        t.shIn = needT > 0 ? (sh * t.need) / needT : 0;
        t.shOut = give > 0 ? (sh * t.extra) / give : 0;
        const need = 0.55 * t.Pav + 0.03 * A;
        t.rc = (t.Pav + t.shIn) / (resp + t.pay + t.shOut + 1e-6);
        t.rm = (t.rec + 0.5 * t.fert * A) / (need + 1e-6);
        const target = clamp(Math.min(t.rc, t.rm), 0, 1.15);
        t.vig = clamp(t.vig + (target - t.vig) * (1 - Math.exp(-dt / 25)), 0.05, 1.15);
        // les jeunes bien nourris grandissent (lentement)
        if (t.s < 1 && t.vig > 0.8) t.s = Math.min(1, t.s + dt * 0.0016 * (t.vig - 0.7));
        // les particules : une par petite quantité
        const a = acc.get(t) || { s: 0, m: 0, x: 0 };
        a.s += t.pay * dt * 32; a.m += t.rec * dt * 9; a.x += t.shOut * dt * 160;
        while (a.s >= 1) { a.s -= 1; sendSugar(t, 1); }
        while (a.m >= 1) { a.m -= 1; sendMineral(t, 1); }
        while (a.x >= 1) {
          a.x -= 1;
          const tgt = trees.filter((q) => q !== t && q.need > 0);
          if (tgt.length) { let r = Math.random() * tgt.reduce((s2, q) => s2 + q.need, 0), q = tgt[0]; for (const c of tgt) { r -= c.need; if (r <= 0) { q = c; break; } } sendSugar(t, 1, q); }
        }
        acc.set(t, a);
        const kk = 1 - Math.exp(-dt / 6);
        t.payAv += (t.pay - t.payAv) * kk; t.recAv += (t.rec - t.recAv) * kk; t.inAv += (t.shIn - t.inAv) * kk; t.outAv += (t.shOut - t.outAv) * kk;
      }
    }

    /* ─ dessin ─ */
    function sky() {
      const s = sun(), el = cfg.cycle ? s.el : 0.7, day = clamp(el * 2 + 0.42, 0, 1), dusk = clamp(1 - Math.abs(el - 0.02) * 3.6, 0, 1);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, GY + 1); ctx.clip();
      if (day < 1) pose(fondN); if (day > 0) { ctx.globalAlpha = day; pose(fondJ); ctx.globalAlpha = 1; }
      const v = V(), sx = v.x0 + (v.x1 - v.x0) * clamp(0.04 + s.ph * 1.84, 0, 1), sy = GY * (0.62 - Math.max(-0.2, el) * 0.52);
      if (dusk > 0.01) { // aube et crépuscule : la lumière rase le pré
        const g = ctx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, `rgba(70,60,130,${0.34 * dusk})`); g.addColorStop(0.55, `rgba(236,132,84,${0.42 * dusk})`); g.addColorStop(1, `rgba(120,50,40,${0.30 * dusk})`); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, GY); ctx.fillRect(0, 0, W, GY); ctx.globalCompositeOperation = 'source-over';
      }
      if (cfg.cycle && el > -0.12) { ctx.globalCompositeOperation = 'screen'; const f = clamp((el + 0.12) * 4, 0, 1), r = GY * 0.75, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r), ch = dusk > 0.3 ? '255,190,120' : '255,240,200'; g.addColorStop(0, `rgba(255,250,232,${f})`); g.addColorStop(0.035, `rgba(${ch},${0.75 * f})`); g.addColorStop(0.18, `rgba(${ch},${0.26 * f})`); g.addColorStop(1, `rgba(${ch},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, GY); ctx.globalCompositeOperation = 'source-over'; }
      if (day < 0.6) { const f = 1 - day / 0.6, mx = v.x0 + (v.x1 - v.x0) * 0.79, my = GY * 0.2, r = 9 * kS; ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(mx, my, 0, mx, my, r * 7); g.addColorStop(0, `rgba(180,200,240,${0.35 * f})`); g.addColorStop(1, 'rgba(120,150,220,0)'); ctx.fillStyle = g; ctx.fillRect(mx - r * 7, my - r * 7, r * 14, r * 14); ctx.globalCompositeOperation = 'source-over'; const m = ctx.createRadialGradient(mx - r * 0.3, my - r * 0.3, 0, mx, my, r); m.addColorStop(0, `rgba(255,252,240,${f})`); m.addColorStop(0.85, `rgba(214,220,236,${f})`); m.addColorStop(1, `rgba(214,220,236,0)`); ctx.fillStyle = m; ctx.beginPath(); ctx.arc(mx, my, r, 0, TAU); ctx.fill(); }
      // brume au pied des arbres
      const b = ctx.createLinearGradient(0, GY * 0.62, 0, GY); b.addColorStop(0, 'rgba(200,214,224,0)'); b.addColorStop(1, `rgba(${200 - 110 * (1 - day)},${212 - 100 * (1 - day)},${220 - 70 * (1 - day)},${0.18 + 0.22 * dusk + 0.12 * (1 - day)})`); ctx.fillStyle = b; ctx.fillRect(0, GY * 0.6, W, GY * 0.4);
      const e = ctx.createLinearGradient(0, 0, 0, 110); e.addColorStop(0, 'rgba(6,14,20,.55)'); e.addColorStop(1, 'rgba(6,14,20,0)'); ctx.fillStyle = e; ctx.fillRect(0, 0, W, 110); // le titre et les boutons restent lisibles en plein jour
      ctx.restore(); return day;
    }
    const TMPL = layer(Math.ceil(H * 0.5 * D2), Math.ceil(H * 0.5 * D2));
    let tm = 0;
    function drawTree(t, day) {
      const h = t.hpx * t.s, w = (t.crown.width / t.crown.height) * h * 1.02, hh = h * 1.02, g = TMPL.g;
      const tw = Math.min(TMPL.w, Math.ceil(w * D2)), th = Math.min(TMPL.h, Math.ceil(hh * D2));
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, tw + 2, th + 2);
      if (t.vig < 0.9) { if (!t.sick) t.sick = crownCanvas(t.kind, t.hpx, true); g.drawImage(t.sick, 0, 0, tw, th); }
      g.globalAlpha = clamp((t.vig - 0.25) / 0.6, 0, 1); g.drawImage(t.crown, 0, 0, tw, th); g.globalAlpha = 1;
      // nuit, ombre : on assombrit la silhouette elle-même
      const dark = (1 - day) * 0.74 + (t.shade ? 0.3 : 0) + (t.under ? 0.12 : 0);
      if (dark > 0.02) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(6,10,22,${Math.min(0.8, dark).toFixed(3)})`; g.fillRect(0, 0, tw, th); g.globalCompositeOperation = 'source-over'; }
      const tr = Math.sin(tm * 0.7 + t.x) * 0.004 + Math.sin(tm * 1.9 + t.x * 0.3) * 0.0016; // le vent : la cime penche à peine
      ctx.save(); ctx.translate(t.x, GY + 3); ctx.transform(1, 0, -tr * 3, 1, 0, 0); ctx.drawImage(TMPL.c, 0, 0, tw, th, -tw / D2 / 2, -th / D2, tw / D2, th / D2); ctx.restore();
      if (t.shade) {
        const cx = t.x, cy = GY - h * 1.1 - 26 * kS;
        ctx.fillStyle = 'rgba(214,220,230,.92)';
        for (const [dx, dy, r] of [[-26, 4, 16], [-8, -6, 20], [14, -2, 18], [30, 6, 13], [0, 8, 16]]) { ctx.beginPath(); ctx.arc(cx + dx * kS, cy + dy * kS, r * kS, 0, TAU); ctx.fill(); }
      }
      if (t.fert > 0.02) { ctx.fillStyle = `rgba(230,240,255,${(0.8 * t.fert).toFixed(3)})`; for (let k = 0; k < 14; k++) ctx.fillRect(t.x + ((k * 37) % 50) - 25, GY - 2 + ((k * 13) % 5), 2.5, 2.5); }
    }
    const roots = calque(W, H);
    function paintRoots() {
      const g = roots.g; g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
      // largeur continue : chaque racine est un chapelet de traits courts, ombre portée, corps brun, arête éclairée, écorce
      const trait = (sg, c, k, dx, dy, min) => { g.strokeStyle = c; for (const [x0, y0, x1, y1, w] of sg) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; g.lineWidth = Math.max(min, w * k); g.beginPath(); g.moveTo(x0 + dx, y0 + dy); g.quadraticCurveTo(mx + dx + (y1 - y0) * 0.06, my + dy - (x1 - x0) * 0.06, x1 + dx, y1 + dy); g.stroke(); } };
      for (const t of trees) {
        const sg = t.segs.map((q) => [q[0], q[1], q[2], q[3], q[4] * (0.35 + 0.65 * t.s) * 1.25]);
        trait(sg, 'rgba(8,5,4,.55)', 1.35, 1.6, 2.2, 1.6); trait(sg, '#3a2616', 1.12, 0, 0, 1.2); trait(sg, '#6e4c30', 0.86, -0.3, -0.4, 0.9); trait(sg, 'rgba(178,134,92,.75)', 0.34, -0.9, -1.1, 0.4);
        for (const [x0, y0, x1, y1, w] of sg) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; if (w > 2.4) for (let i = 0; i < l * 0.5; i++) { const u = hz(), o = (hz() - 0.5) * w * 0.8; g.strokeStyle = hz() < 0.6 ? 'rgba(26,15,9,.45)' : 'rgba(210,170,126,.22)'; g.lineWidth = 0.6; g.beginPath(); const px = x0 + (x1 - x0) * u + nx * o, py = y0 + (y1 - y0) * u + ny * o; g.moveTo(px, py); g.lineTo(px + (x1 - x0) / l * 3.4, py + (y1 - y0) / l * 3.4); g.stroke(); }
          // radicelles
          g.strokeStyle = 'rgba(176,138,100,.42)'; g.lineWidth = 0.55; g.beginPath(); for (let i = 0; i < 5; i++) { const u = hz(); filament(g, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, Math.atan2(y1 - y0, x1 - x0) + (hz() < 0.5 ? -1 : 1) * (0.6 + hz() * 0.8), 7, 2.4 * kS, 0.7, 1); } g.stroke(); }
      }
      champignons(g);
    }
    // les fructifications du champignon, au pied des arbres : ce qu'on cueille n'est que le fruit du réseau
    function champignons(g) {
      for (const t of trees) for (let i = 0; i < (t.s > 0.6 ? 2 : 1); i++) {
        const a = Math.sin(t.x * 7.3 + i * 4.1), x = t.x + (i ? -1 : 1) * (17 + 16 * Math.abs(a)) * kS, h = (12 + 6 * a) * kS, r = h * 0.52, y = GY + 2, rouge = t.kind === 'bouleau';
        const pg = g.createLinearGradient(x - r * 0.3, 0, x + r * 0.35, 0); pg.addColorStop(0, '#fbf3e2'); pg.addColorStop(1, '#a8957a'); g.fillStyle = pg; g.beginPath(); g.moveTo(x - r * 0.18, y - h * 0.7); g.quadraticCurveTo(x - r * 0.2, y - h * 0.3, x - r * 0.36, y); g.lineTo(x + r * 0.36, y); g.quadraticCurveTo(x + r * 0.22, y - h * 0.3, x + r * 0.18, y - h * 0.7); g.fill();
        g.beginPath(); g.moveTo(x - r, y - h * 0.62); g.bezierCurveTo(x - r * 0.95, y - h * 1.22, x + r * 0.95, y - h * 1.22, x + r, y - h * 0.62); g.quadraticCurveTo(x, y - h * 0.52, x - r, y - h * 0.62); g.closePath();
        const cg = g.createRadialGradient(x - r * 0.35, y - h * 0.98, r * 0.05, x, y - h * 0.7, r * 1.15); if (rouge) { cg.addColorStop(0, '#ff8a63'); cg.addColorStop(0.4, '#d02a1c'); cg.addColorStop(1, '#5e0d0a'); } else { cg.addColorStop(0, '#d9a66c'); cg.addColorStop(0.45, '#8e5a30'); cg.addColorStop(1, '#3a2212'); } g.fillStyle = cg; g.fill();
        if (rouge) for (let k = 0; k < 7; k++) { const u = (k / 6 - 0.5) * 1.6, v = Math.sin(k * 2.7) * 0.5 + 0.5; g.fillStyle = 'rgba(255,250,238,.95)'; g.beginPath(); g.ellipse(x + u * r * 0.9, y - h * (0.70 + 0.30 * v * (1 - u * u * 0.9)), r * 0.11, r * 0.08, 0, 0, TAU); g.fill(); }
      }
    }
    paintRoots();
    function drawNet(dt) {
      // les cordons : plus épais là où le trafic est fort (le champignon renforce ses meilleures routes)
      ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
      for (const e of edges) {
        e.tr *= Math.exp(-dt / 8);
        if (e.cut) { if ((e.re -= dt) <= 0) { e.cut = false; e.grow = 0; adj(); dirty = true; fuzz(); } continue; }
        if (e.grow < 1) { const was = e.grow < 0.6; e.grow = Math.min(1, e.grow + dt / 6); if (was && e.grow >= 0.6) dirty = true; }
        const P = e.pts, n = Math.max(1, Math.round((P.length - 1) * e.grow));
        const f = Math.min(1, e.tr * 0.06); if (e.grow >= 1 && f < 0.02) continue; // le cordon au repos est déjà dans le feutre peint
        ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let k = 1; k <= n; k++) ctx.lineTo(P[k][0], P[k][1]);
        ctx.strokeStyle = `rgba(255,214,150,${(0.10 * f).toFixed(3)})`; ctx.lineWidth = (5 + 9 * f) * kS; ctx.stroke();
        ctx.strokeStyle = `rgba(255,244,222,${(0.16 + 0.55 * f).toFixed(3)})`; ctx.lineWidth = (0.7 + 1.9 * f) * kS; ctx.stroke();
      }
      ctx.restore();
    }
    function drawParts(dt) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.s += p.v * dt;
        if (p.s >= p.L) {
          parts[i] = parts[parts.length - 1]; parts.pop();
          for (const [e] of p.E) e.tr += 1;
          if (p.k === 'm' && snd() && Math.random() < 0.05) au.pluck(scale(trees.indexOf(p.to) * 2 + 7 + rint(3), 220), 1.2, 0.02);
          continue;
        }
        let s = p.s, k = 1;
        while (k < p.P.length) { const L = Math.hypot(p.P[k][0] - p.P[k - 1][0], p.P[k][1] - p.P[k - 1][1]); if (s <= L) break; s -= L; k++; }
        if (k >= p.P.length) continue;
        const A = p.P[k - 1], B = p.P[k], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = A[0] + ((B[0] - A[0]) * s) / L, y = A[1] + ((B[1] - A[1]) * s) / L;
        const z = (p.k === 'm' ? 9 : 10) * kS, spr = p.k === 'm' ? MIN : p.k === 'x' ? SHR : SUG;
        ctx.globalAlpha = Math.min(1, p.s / 20, (p.L - p.s) / 20 + 0.2);
        ctx.drawImage(spr, x - z / 2, y - z / 2, z, z); if (y > GY) { const a0 = ctx.globalAlpha, zz = z * 4.2; ctx.globalAlpha = a0 * 0.16; ctx.drawImage(spr, x - zz / 2, y - zz / 2, zz, zz); } // la lueur sur la terre
      }
      ctx.restore();
    }
    function labels() {
      ctx.save(); ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 5;
      const tr = trees.slice().sort((a, b) => a.x - b.x); let fin = -1e9, bas = 0;
      for (const t of tr) {
        const v1 = `${Math.round(Math.min(1, t.vig) * 100)} %`; ctx.font = '600 12px "Atkinson Hyperlegible", system-ui, sans-serif'; const w = ctx.measureText(t.nom).width + 14; bas = t.x - w / 2 < fin ? (bas + 1) % 2 : 0; fin = t.x + w / 2;
        const y = GY + 19 * kS + 6 + bas * 31; ctx.fillStyle = 'rgba(246,240,224,.95)'; ctx.fillText(t.nom, t.x, y); ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.fillStyle = t.vig > 0.6 ? 'rgba(190,232,140,.95)' : 'rgba(255,190,120,.95)'; ctx.fillText('vigueur ' + v1, t.x, y + 13);
      }
      const v = V(), x0 = v.x0 + 18; let y = H - 92; ctx.textAlign = 'left'; ctx.font = '500 12px "Atkinson Hyperlegible", system-ui, sans-serif';
      const line = (txt, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x0 + 2, y - 4, 3.2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(240,234,220,.92)'; ctx.fillText(txt, x0 + 12, y); y -= 18; };
      if (cfg.share) line('sucre passé d’un arbre à l’autre (hypothèse)', 'rgb(255,150,205)');
      line('phosphore et azote, du champignon vers les arbres', 'rgb(110,215,255)'); line('sucres, des arbres vers le champignon' + (rainT > 0 ? ' · averse' : ''), 'rgb(255,200,96)');
      ctx.restore();
    }

    quiet = false;
    const drones = [];
    if (au) drones.push(au.drone(65.4, 'sine', 0.02), au.drone(98, 'sine', 0.008));
    let lastCut = null;
    function cutAlong(a, b) {
      let n = 0;
      for (const e of edges) {
        if (e.cut) continue;
        const P = e.pts;
        for (let k = 1; k < P.length; k++) {
          if (segX(a, b, P[k - 1], P[k])) { e.cut = true; e.re = rnd(30, 18); e.tr = 0; n++; break; }
        }
      }
      if (n) { adj(); dirty = true; fuzz(); for (let i = parts.length - 1; i >= 0; i--) if (parts[i].E.some(([e]) => e.cut)) parts.splice(i, 1); if (snd()) au.noise(0.12, 0.04, 2600, 2, 'bandpass'); }
    }
    const segX = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
    const nearestTree = (x) => trees.reduce((b, t) => (Math.abs(t.x - x) < Math.abs(b.x - x) ? t : b), trees[0]);
    let lastSnd = 0;

    return {
      frame(tt, dt) {
        dt = Math.min(dt, 0.1);
        T += dt; if (rainT > 0) rainT -= dt;
        econ(dt);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        const day = sky();
        tm += dt; pose(soil); if (day < 1) { ctx.globalAlpha = 1 - day; pose(solN); ctx.globalAlpha = 1; }
        for (const t of trees) drawTree(t, day);
        if (day < 1) { ctx.fillStyle = `rgba(4,8,22,${0.22 * (1 - day)})`; ctx.fillRect(0, GY, W, H - GY); }
        pose(voile); pose(roots); pose(fz);
        drawNet(dt);
        drawParts(dt);
        if (rainT > 0) {
          ctx.strokeStyle = 'rgba(200,215,240,.4)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let k = 0; k < W / 6; k++) { const x = rnd(W + 60), y = rnd(GY); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 18); }
          ctx.stroke();
          ctx.fillStyle = 'rgba(20,30,50,.12)'; ctx.fillRect(0, GY, W, H - GY);
          if (snd() && tt - lastSnd > 0.4) { lastSnd = tt; au.noise(0.6, 0.014, rnd(4000, 2500), 0.6, 'bandpass'); }
        }
        labels();
      },
      down(p) {
        const tool = env.tool;
        if (tool === 'ombrer') { const t = nearestTree(p.x); t.shade = !t.shade; if (snd()) au.note(t.shade ? 330 : 440, 0.3, 'sine', 0.03); return; }
        if (tool === 'nourrir') { const t = nearestTree(p.x); t.fert = 1; if (snd()) au.noise(0.3, 0.03, 3000, 1, 'bandpass'); return; }
        if (tool === 'arroser') { rainT = 10; return; }
        if (tool === 'tracer' || tool === 'gratter') { lastCut = { x: p.x, y: p.y }; return; }
        if (tool === 'semer') {
          if (trees.length >= 7) { const i = trees.findIndex((t) => t.s < 1 && t !== trees[2]); if (i >= 0) trees.splice(i, 1); else return; }
          const fx = clamp((p.x - VX) / VW, 0.03, 0.97);
          const t = mkTree(Math.random() < 0.5 ? 'hetre' : 'jeune', fx, 0.3);
          t.vig = 0.7; if (trees[1] && Math.abs(t.x - trees[1].x) < VW * 0.14) t.under = trees[1];
          buildNet(); paintRoots(); parts.length = 0;
          if (snd()) au.pluck(scale(rint(5) + 5, 220), 1.6, 0.05);
        }
      },
      move(p) {
        if (!p.down || !lastCut) return;
        const a = [lastCut.x, lastCut.y], b = [p.x, p.y];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return;
        cutAlong(a, b); lastCut = { x: p.x, y: p.y };
        ctx.save(); ctx.strokeStyle = 'rgba(255,120,90,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.restore();
      },
      up() { lastCut = null; },
      _heure(f) { T = (Math.floor(T / cfg.day) + f) * cfg.day; },
      dispose() { parti = true; drones.forEach((d) => d.stop()); },
      _sim(sec) { for (let i = 0; i < sec * 10; i++) { T += 0.1; econ(0.1); parts.length = 0; } return trees.map((t) => `${t.nom} vig ${t.vig.toFixed(2)} rc ${t.rc.toFixed(2)} rm ${t.rm.toFixed(2)} in ${(t.inAv * 100).toFixed(1)}`); },
      _trees: trees,
      ui() {
        const L = [{ type: 'section', label: 'Le réseau souterrain' }];
        for (const t of trees) L.push({ type: 'bar', label: t.nom + (t.shade ? ' (à l’ombre)' : '') + (t.fert > 0.05 ? ' (engrais)' : ''), color: t.vig > 0.6 ? '#9ad46a' : '#e0a050', value: t.vig / 1.15, txt: `donne ${fr(t.payAv * 100)} · reçoit ${fr(t.recAv * 100)}` + (cfg.share ? ` · partage +${fr(t.inAv * 100)} −${fr(t.outAv * 100)}` : '') });
        L.push({ type: 'toggle', label: 'Partage du carbone entre arbres (hypothèse débattue)', value: cfg.share, set: (v) => { cfg.share = v; } });
        L.push({ type: 'toggle', label: 'Le jour et la nuit', value: cfg.cycle, set: (v) => { cfg.cycle = v; } });
        L.push({ type: 'slider', label: 'Durée d’une journée', min: 20, max: 120, step: 5, value: cfg.day, fmt: (v) => v + ' s', set: (v) => { T *= v / cfg.day; cfg.day = v; } });
        L.push({ type: 'buttons', items: [{ label: 'Ombrer le jeune douglas', act: () => { const t = trees[2]; if (t) t.shade = !t.shade; } }, { label: 'Réparer le réseau', act: () => { for (const e of edges) if (e.cut) e.re = 0; } }, { label: 'Une averse', act: () => { rainT = 10; } }] });
        L.push({ type: 'note', text: 'Chaque arbre paie le champignon en sucres (or), à proportion de ce qu’il produit ; le champignon lui rend des minéraux (bleu) à proportion de ce qu’il paie. À l’ombre, un arbre produit moins, paie moins et reçoit moins. Avec de l’engrais (NOURRIR), il paie moins le champignon. Coupe des hyphes (TRACER) : les flux se reroutent, le réseau repousse en une demi-minute. Les « unités » sont arbitraires : seules les proportions comptent.' });
        if (cfg.share) L.push({ type: 'note', text: 'Partage activé : une part des sucres excédentaires des grands arbres rejoint, par le réseau, ceux qui en manquent (rose). Suzanne Simard l’a mesuré en 1997 avec des isotopes, entre bouleau et douglas ; l’ampleur et le sens écologique de ces transferts en forêt sont aujourd’hui contestés (Karst et al., 2023).' });
        return L;
      },
    };
  };
})();
