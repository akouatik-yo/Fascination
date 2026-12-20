/* Le Mycélium — la Souche aux cent fenêtres.
   Volume 80×80×40 de bois : deux espèces (une colonie verdissante, une pourriture blanche) s'y disputent les fibres ;
   tu regardes une coupe à la fois (de bout, de fil, biaise). Reprise de la scène « Souche » des archives, sans la boîte à musique
   ni la promenade des lanternes. Même interface que les scènes de Fascinations : (env) → { frame, down, move, up, ui, dispose }. */
(function boot() {
  if (!window.FK) return setTimeout(boot, 12);
  const { TAU } = window.FK;
  const M = (window.FK_MYCE = window.FK_MYCE || {});
  function xmur3(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const keep = { tool: 'ligne', mode: 'bout', off: 40, speed: 0.6, run: true };

  M.souche = function (env) {
    const ctx = env.ctx, W = env.w, H = env.h;
    const NX = 80, NY = 80, NZ = 40, NXY = NX * NY, N = NXY * NZ, OUT = 300;
    const KA = 0.085, KB = 0.12, SPA = [92, 168, 150];
    let dA = new Float32Array(N), dB = new Float32Array(N), nA = new Float32Array(N), nB = new Float32Array(N);
    const crk = new Float32Array(N), res = new Float32Array(N), mark = new Float32Array(N), tF = new Float32Array(N);
    const src = new Uint8Array(N), wall = new Uint8Array(N), PS = new Uint8Array(512);
    let memoMark = null, memoWeek = 0, tW = 0, stepAcc = 0, renderAcc = 1, dirty = true, nextSrc = 1, marker = null, showMemo = false;
    let plac = [], livre = false, play = false, playT = 0, lastCol = new Int16Array(24).fill(-99), info = 'Touche une ligne sombre ou une frontière pâle pour savoir ce qu’elle raconte.', infoT = 0, stroke = null, view = { x: 0, y: 0, s: 1 }, graine = 'SOUCHE-' + ((Math.random() * 1e4) | 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = OUT;
    const sCtx = cv.getContext('2d'), img = sCtx.createImageData(OUT, OUT);
    const bois = env.images && env.images.bois;
    const I = (x, y, z) => (z * NY + y) * NX + x;
    const ci = (v, a, b) => (v < a ? a : v > b ? b : v);

    function initPS(r) { const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) PS[i] = p[i & 255]; }
    function nS(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const h = (a, b) => PS[(PS[a & 255] + (b & 255)) & 255] / 255;
      const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function tri(F, x, y, z) {
      x = ci(x, 0, NX - 1.001); y = ci(y, 0, NY - 1.001); z = ci(z, 0, NZ - 1.001);
      const x0 = x | 0, y0 = y | 0, z0 = z | 0, fx = x - x0, fy = y - y0, fz = z - z0, i = I(x0, y0, z0);
      const c00 = F[i] + (F[i + 1] - F[i]) * fx, c10 = F[i + NX] + (F[i + NX + 1] - F[i + NX]) * fx;
      const c01 = F[i + NXY] + (F[i + NXY + 1] - F[i + NXY]) * fx, c11 = F[i + NXY + NX] + (F[i + NXY + NX + 1] - F[i + NXY + NX]) * fx;
      const a0 = c00 + (c10 - c00) * fy, a1 = c01 + (c11 - c01) * fy;
      return a0 + (a1 - a0) * fz;
    }
    function planeXYZ(mode, off, u, v) {
      const t = off / 95;
      if (mode === 'bout') return [u * (NX - 1), v * (NY - 1), t * (NZ - 1)];
      if (mode === 'fil') return [u * (NX - 1), t * (NY - 1), v * (NZ - 1)];
      const c = (0.5 + (t - 0.5) * 0.6) * NY;
      return [u * (NX - 1), ci(c + (u - 0.5) * NY * 0.5, 0, NY - 1), v * (NZ - 1)];
    }
    const near = (p) => I(ci(Math.round(p[0]), 0, NX - 1), ci(Math.round(p[1]), 0, NY - 1), ci(Math.round(p[2]), 0, NZ - 1));
    function ball(x, y, z, rad, fn) {
      const R = Math.ceil(rad), cx = Math.round(x), cy = Math.round(y), cz = Math.round(z);
      for (let k = -R; k <= R; k++) for (let j = -R; j <= R; j++) for (let l = -R; l <= R; l++) {
        if (l * l + j * j + k * k > rad * rad) continue;
        const X = cx + l, Y = cy + j, Z = cz + k;
        if (X < 1 || Y < 1 || Z < 1 || X > NX - 2 || Y > NY - 2 || Z > NZ - 2) continue;
        fn(I(X, Y, Z));
      }
    }
    function inoculate(sp, x, y, z, rad) {
      const id = nextSrc; nextSrc = nextSrc % 250 + 1;
      ball(x, y, z, rad, (i) => { if (wall[i] === 1) return; if (sp === 'A') dA[i] = Math.max(dA[i], 0.95); else dB[i] = Math.max(dB[i], 0.95); if (!src[i]) src[i] = id; });
      dirty = true;
    }
    const gratter = (x, y, z) => { ball(x, y, z, 3.2, (i) => { if (wall[i] === 1) return; dA[i] = 0; dB[i] = 0; mark[i] = 0; src[i] = 0; res[i] *= 0.7; }); dirty = true; };
    const nourrir = (x, y, z) => { ball(x, y, z, 6, (i) => { res[i] = Math.min(1, res[i] + 0.6); }); dirty = true; };
    function carve(px, py, pz) {
      const R = 1.2, setW = (i) => { wall[i] = 1; crk[i] = 1; dA[i] = 0; dB[i] = 0; };
      if (keep.mode === 'fil') {
        for (let z = Math.max(1, Math.floor(pz - R)); z <= Math.min(NZ - 2, Math.ceil(pz + R)); z++) for (let x = Math.max(1, Math.floor(px - R)); x <= Math.min(NX - 2, Math.ceil(px + R)); x++) { if (Math.hypot(x - px, z - pz) > R) continue; for (let y = 1; y < NY - 1; y++) setW(I(x, y, z)); }
      } else {
        for (let y = Math.max(1, Math.floor(py - R)); y <= Math.min(NY - 2, Math.ceil(py + R)); y++) for (let x = Math.max(1, Math.floor(px - R)); x <= Math.min(NX - 2, Math.ceil(px + R)); x++) { if (Math.hypot(x - px, y - py) > R) continue; for (let z = 1; z < NZ - 1; z++) setW(I(x, y, z)); }
      }
      dirty = true;
    }
    function growStep() {
      const wZ = 1, wR = 0.28, norm = 1 / (2 * wZ + 4 * wR);
      nA.set(dA); nB.set(dB);
      for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
        const i = I(x, y, z), w = wall[i];
        if (w === 1) { nA[i] = dA[i] * 0.8; nB[i] = dB[i] * 0.8; continue; }
        const a = dA[i], b = dB[i], r = res[i];
        const aN = (dA[i + NXY] + dA[i - NXY]) * wZ + (dA[i + 1] + dA[i - 1] + dA[i + NX] + dA[i - NX]) * wR;
        const bN = (dB[i + NXY] + dB[i - NXY]) * wZ + (dB[i + 1] + dB[i - 1] + dB[i + NX] + dB[i - NX]) * wR;
        const slow = w === 2 ? 0.5 : 1;
        const ga = KA * slow * (aN * norm) * r * (1 - a) * (1 - 0.85 * b), gb = KB * slow * (bN * norm) * r * (1 - b) * (1 - 0.85 * a);
        const con = Math.min(a, b) * 0.25 * (1 - 0.5 * r);
        const na = a + ga - con - a * (0.010 + 0.025 * (1 - r)), nbv = b + gb - con - b * (0.014 + 0.02 * (1 - r));
        nA[i] = na < 0 ? 0 : na > 1 ? 1 : na; nB[i] = nbv < 0 ? 0 : nbv > 1 ? 1 : nbv;
        res[i] = ci(r + 0.02 * (1 - r) - 0.04 * (a + b) * r, 0, 1);
      }
      let t = dA; dA = nA; nA = t; t = dB; dB = nB; nB = t;
      tW += 1;
      for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
        const i = I(x, y, z); if (wall[i] === 1) continue;
        const c = Math.min(1, 2 * Math.min(dA[i], dB[i])), m0 = mark[i], m1 = m0 * 0.9994 + 0.22 * c * (1 - m0);
        mark[i] = m1 > 1 ? 1 : m1;
        if (m0 < 0.05 && m1 >= 0.05) tF[i] = tW;
        if (!src[i] && dA[i] + dB[i] > 0.25) {
          let best = 0, bv = -1;
          for (const q of [i + 1, i - 1, i + NX, i - NX, i + NXY, i - NXY]) { const v = dA[q] + dB[q]; if (src[q] && v > bv) { bv = v; best = src[q]; } }
          if (best) src[i] = best;
        }
      }
      dirty = true;
    }
    function init(seed) {
      const r = mulberry32(xmur3(seed + ':souche')()); initPS(mulberry32(xmur3(seed + ':bruit-souche')()));
      dA.fill(0); dB.fill(0); nA.fill(0); nB.fill(0); mark.fill(0); tF.fill(0); src.fill(0); wall.fill(0); crk.fill(0);
      const cx = NX / 2, cy = NY / 2;
      for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const i = I(x, y, z), rr = Math.hypot(x - cx, y - cy);
        res[i] = 0.42 + 0.5 * nS(x * 0.09 + 3, y * 0.09 + z * 0.05);
        const rh = rr * 0.17 + 0.9 * nS(x * 0.05, y * 0.05 + z * 0.25), fr = rh - Math.floor(rh);
        if (fr < 0.07 && rr > 3) wall[i] = 2;
      }
      for (let k = 0; k < 3; k++) {
        const ang = r() * TAU, nx = Math.cos(ang), ny = Math.sin(ang), off = (r() - 0.5) * 8;
        for (let z = 1; z < NZ - 1; z++) {
          if (nS(z * 0.22, k * 3.1) < 0.35) continue;
          for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) { const dx = x - cx, dy = y - cy, along = dx * nx + dy * ny, perp = -dx * ny + dy * nx; if (Math.abs(perp - off) < 0.7 && along > 12 && along < 32) { wall[I(x, y, z)] = 1; crk[I(x, y, z)] = 1; } }
        }
      }
      tW = 0; nextSrc = 1; plac = []; livre = false; memoMark = null; marker = null; showMemo = false;
      inoculate('A', 25, 40, 20, 2.4); inoculate('B', 56, 42, 22, 2.4); dirty = true;
    }
    /* matière : l'image de bois spalté, lue une fois en pixels ; le champignon ne fait que s'y déposer (veines, taches) */
    let base = null;
    function lireBois() {
      if (base || !bois || !bois.complete || !bois.naturalWidth) return;
      const c = document.createElement('canvas'); c.width = c.height = OUT; const g = c.getContext('2d'); g.drawImage(bois, 0, 0, OUT, OUT);
      base = g.getImageData(0, 0, OUT, OUT).data; dirty = true;
    }
    const lineBuf = new Float32Array(OUT * OUT);
    const mir = (n) => { n %= 2 * OUT; return n < OUT ? n : 2 * OUT - 1 - n; };  /* tuilage en miroir : pas de couture */
    function renderSlice() {
      lireBois();
      const d = img.data, den = 1 / (OUT - 1), mm = showMemo && memoMark ? memoMark : null;
      const sh0 = keep.mode === 'bout' ? 0 : keep.mode === 'fil' ? 0.37 : 0.7, shift = Math.round((sh0 + keep.off * 0.004) * OUT);
      for (let j = 0; j < OUT; j++) {
        const v = j * den;
        for (let i = 0; i < OUT; i++) {
          const u = i * den, p = planeXYZ(keep.mode, keep.off, u, v), x = p[0], y = p[1], z = p[2];
          const a = tri(dA, x, y, z), b = tri(dB, x, y, z), wl = tri(wall, x, y, z), m = tri(mark, x, y, z);
          let R, G, B;
          if (base) { const bi = (mir(j + shift) * OUT + mir(i + (shift >> 1))) * 4; R = base[bi]; G = base[bi + 1]; B = base[bi + 2]; }
          else { const fib = nS(x * 0.35, y * 0.35 + z * 0.05) - 0.5; R = 214 + fib * 30; G = 170 + fib * 24; B = 112 + fib * 14; }
          const lum = (R + G + B) / 600, sh = 0.94 + 0.06 * (u * 0.6 + v * 0.4); R *= sh; G *= sh; B *= sh;
          // Chlorociboria (colonie verdissante) : teinte vert-de-gris qui garde le grain du bois
          const ca = Math.min(1, a * 1.15); if (ca > 0.01) { const k = ca * 0.78, l = 0.35 + lum * 0.9; R = R * (1 - k) + 62 * l * k * 1.4; G = G * (1 - k) + 150 * l * k * 1.2; B = B * (1 - k) + 132 * l * k * 1.2; }
          // pourriture blanche : le bois s'éclaircit, veiné par ses propres fibres
          const cb = Math.min(1, b * 1.05); if (cb > 0.01) { const k = cb * 0.72; R += (238 - R) * k * (0.55 + lum * 0.5); G += (232 - G) * k * (0.55 + lum * 0.5); B += (214 - B) * k * (0.55 + lum * 0.5); }
          const cr = tri(crk, x, y, z), fe = Math.max(0, Math.min(1, (cr - 0.3) * 2.2));
          const nat = (b < 0.05 && a > 0.02) ? Math.max(0, 1 - Math.abs(a - 0.5) / 0.05) : 0;
          const irr = 0.55 + 0.45 * nS(x * 0.6 + 9, y * 0.6 + z * 0.3);
          const duel = Math.max(0, 1 - Math.abs(a - b) / 0.07) * Math.min(1, Math.min(a, b) * 6) * irr;
          if (nat > 0) { const k = nat * 0.4; R = R * (1 - k) + 70 * k; G = G * (1 - k) + 48 * k; B = B * (1 - k) + 30 * k; }
          if (duel > 0.02) { const k = Math.min(0.96, duel * 1.05); R = R * (1 - k) + 14 * k; G = G * (1 - k) + 11 * k; B = B * (1 - k) + 9 * k; }
          if (m > 0.05) { const k = Math.min(0.85, m * 0.8 * irr); R = R * (1 - k) + 24 * k; G = G * (1 - k) + 18 * k; B = B * (1 - k) + 13 * k; }
          if (fe > 0) { const k = fe * 0.95; R = R * (1 - k) + 10 * k; G = G * (1 - k) + 8 * k; B = B * (1 - k) + 6 * k; }
          if (mm) { const dd = Math.abs(tri(mm, x, y, z) - m); if (dd > 0.2) { R = R * 0.4 + 138; G = G * 0.4 + 42; B = B * 0.4 + 42; } }
          const o = j * OUT + i; lineBuf[o] = Math.max(duel, m * 0.9, nat * 0.8, fe * 0.9);
          const k4 = o * 4; d[k4] = R; d[k4 + 1] = G; d[k4 + 2] = B; d[k4 + 3] = 255;
        }
      }
      sCtx.putImageData(img, 0, 0); dirty = false;
    }
    function scoreAt(p) {
      const a = tri(dA, p[0], p[1], p[2]), b = tri(dB, p[0], p[1], p[2]), m = tri(mark, p[0], p[1], p[2]);
      const fe = Math.max(0, Math.min(1, (tri(crk, p[0], p[1], p[2]) - 0.3) * 2.2));
      const duel = Math.max(0, 1 - Math.abs(a - b) / 0.09) * Math.min(1, Math.min(a, b) * 6), nat = (b < 0.05 && a > 0.02) ? Math.max(0, 1 - Math.abs(a - 0.5) / 0.05) : 0;
      return { s: Math.max(duel, m * 0.9, nat * 0.8, fe * 0.9), duel, m, nat, fe };
    }
    function say(t) { info = t; infoT = 14; }
    function inspect(u0, v0) {
      const rad = 16 / Math.max(1, view.s); let best = null;
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
        const u = ci(u0 + a * rad / 4, 0, 1), v = ci(v0 + b * rad / 4, 0, 1), p = planeXYZ(keep.mode, keep.off, u, v), sc = scoreAt(p);
        if (!best || sc.s > best.sc.s) best = { p, sc };
      }
      if (!best || best.sc.s < 0.12) { say('Aucun trait ici. Touche une ligne sombre ou une frontière pâle.'); return; }
      const q = near(best.p), sid = src[q], tt = tF[q], pos = best.p;
      const kind = best.sc.fe > 0.5 ? 'Une fente : une fissure du bois, pas une espèce.' : best.sc.duel > 0.35 ? 'Un contact entre deux espèces : un duel.' : best.sc.m > 0.3 ? 'Un trait persistant : la frontière s’est figée, les espèces se sont retirées.' : 'La limite naturelle d’une colonie seule : pas un duel.';
      say(kind + ' Position : x ' + pos[0].toFixed(0) + ', y ' + pos[1].toFixed(0) + ', z ' + pos[2].toFixed(0) + '. ' + (sid ? 'Source : colonie n° ' + sid + ', semée au départ.' : 'Source : inconnue.') + (best.sc.m > 0.05 ? ' Formée vers la semaine ' + Math.round(tt) + ' (il y a ' + Math.round(tW - tt) + ' sem.).' : ''));
      marker = pos; dirty = true;
    }
    function prelever() {
      renderSlice(); const c = document.createElement('canvas'); c.width = c.height = OUT; c.getContext('2d').drawImage(cv, 0, 0);
      plac.push({ c, n: (plac.length ? plac[plac.length - 1].n : 0) + 1 }); if (plac.length > 6) plac.shift();
      say('Placage n° ' + plac[plac.length - 1].n + ' prélevé à la semaine ' + Math.round(tW) + '. « Ouvrir comme un livre » le retourne en miroir, comme deux feuillets de marqueterie.');
    }
    function exporter() {
      if (!plac.length) prelever();
      const pc = plac[plac.length - 1].c, c = document.createElement('canvas'); c.height = OUT; c.width = livre ? OUT * 2 : OUT; const g = c.getContext('2d');
      g.drawImage(pc, 0, 0); if (livre) { g.save(); g.translate(OUT * 2, 0); g.scale(-1, 1); g.drawImage(pc, 0, 0); g.restore(); }
      c.toBlob((b) => { if (!b) return; const nom = 'souche-placage-' + plac[plac.length - 1].n + '.png'; if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(b, nom, 'image/png').then(() => say('Placage exporté en PNG.')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.append(a); a.click(); a.remove(); say('Placage exporté en PNG.'); }, 'image/png');
    }
    function applyAt(u, v) {
      const p = planeXYZ(keep.mode, keep.off, u, v), t = keep.tool;
      if (t === 'A' || t === 'B') inoculate(t, p[0], p[1], p[2], 2.4); else if (t === 'nourrir') nourrir(p[0], p[1], p[2]); else if (t === 'gratter') gratter(p[0], p[1], p[2]); else if (t === 'fente') carve(p[0], p[1], p[2]);
    }
    const uv = (p) => [ci((p.x - view.x) / view.s, 0, 1), ci((p.y - view.y) / view.s, 0, 1)];
    const inside = (p) => p.x >= view.x - 8 && p.y >= view.y - 8 && p.x <= view.x + view.s + 8 && p.y <= view.y + view.s + 8;
    init(graine);

    return {
      frame(t, dt) {
        if (keep.run) { stepAcc += dt * keep.speed; let n = 0; while (stepAcc >= 1 && n < 2) { growStep(); stepAcc -= 1; n++; } if (stepAcc > 1) stepAcc = 0; }
        renderAcc += dt; if (infoT > 0) infoT -= dt;
        if (dirty && renderAcc > 0.18) { renderAcc = 0; renderSlice(); }
        const portrait = H > W, s = Math.max(200, Math.min(W * 0.92, portrait ? H * 0.58 : H - 150)), x0 = (W - s) / 2, y0 = portrait ? 64 : Math.max(56, (H - s) / 2 - 20);
        view = { x: x0, y: y0, s };
        ctx.fillStyle = '#0c0805'; ctx.fillRect(0, 0, W, H);
        if (bois && bois.complete && bois.naturalWidth) { ctx.globalAlpha = 0.32; const k = Math.max(W, H) / bois.naturalWidth; ctx.drawImage(bois, 0, 0, bois.naturalWidth, bois.naturalHeight, 0, 0, bois.naturalWidth * k, bois.naturalHeight * k); ctx.globalAlpha = 1; }
        const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.78)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 30; ctx.fillStyle = '#3a2a18'; ctx.fillRect(x0 - 8, y0 - 8, s + 16, s + 16); ctx.restore();
        ctx.imageSmoothingEnabled = true;
        if (livre && plac.length) {
          const q = Math.min((W - 28) / 2, H * 0.5), lx = W / 2 - q, ly = y0 + 10, pc = plac[plac.length - 1].c;
          ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 24; ctx.fillStyle = '#2a1c10'; ctx.fillRect(lx - 6, ly - 6, 2 * q + 12, q + 12); ctx.restore();
          ctx.drawImage(pc, lx, ly, q, q); ctx.save(); ctx.translate(W / 2 + q, ly); ctx.scale(-1, 1); ctx.drawImage(pc, 0, 0, q, q); ctx.restore();
          const gl = ctx.createLinearGradient(W / 2 - 14, 0, W / 2 + 14, 0); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(0.5, 'rgba(0,0,0,.55)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.fillRect(W / 2 - 14, ly, 28, q);
          ctx.fillStyle = 'rgba(233,226,207,.7)'; ctx.font = 'italic 12px "Voyages Serif", Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('placage n° ' + plac[plac.length - 1].n + ', ouvert comme un livre', W / 2, ly + q + 22);
          return;
        }
        ctx.drawImage(cv, x0, y0, s, s);
        if (play) {
          playT += dt / 12; if (playT > 1) { playT = 0; lastCol.fill(-99); }
          const col = Math.floor(playT * (OUT - 1)), au = env.audio;
          for (let r = 0; r < 24; r++) { const yy = Math.floor((r + 0.5) / 24 * OUT); if (lineBuf[yy * OUT + col] > 0.4 && col - lastCol[r] > 8) { lastCol[r] = col; if (au && au.on) au.pluck(window.FK.scale((23 - r) >> 1, 110), 1.4, 0.05); } }
          ctx.strokeStyle = 'rgba(255,240,200,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 + playT * s, y0); ctx.lineTo(x0 + playT * s, y0 + s); ctx.stroke();
        }
        if (marker) {
          let u = -1, v = -1;
          if (keep.mode === 'bout' && Math.abs(marker[2] - keep.off / 95 * (NZ - 1)) < 1.2) { u = marker[0] / (NX - 1); v = marker[1] / (NY - 1); } else if (keep.mode === 'fil' && Math.abs(marker[1] - keep.off / 95 * (NY - 1)) < 1.2) { u = marker[0] / (NX - 1); v = marker[2] / (NZ - 1); }
          if (u >= 0) { const px = x0 + u * s, py = y0 + v * s, pulse = 1 + 0.15 * Math.sin(t * 4); ctx.strokeStyle = 'rgba(255,240,210,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py, 11 * pulse, 0, TAU); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(233,226,207,.6)'; ctx.font = 'italic 12px "Voyages Serif", Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('coupe ' + (keep.mode === 'bout' ? 'de bout' : keep.mode === 'fil' ? 'de fil' : 'biaise') + ' · semaine ' + Math.round(tW), W / 2, y0 + s + 22);
      },
      down(p) { if (!inside(p)) return; const [u, v] = uv(p); stroke = { lu: u, lv: v, su: u, sv: v, pm: 0, sx: p.x, sy: p.y }; if (['A', 'B', 'nourrir', 'gratter', 'fente'].includes(keep.tool)) applyAt(u, v); },
      move(p) {
        if (!stroke || !p.down) return; const [u, v] = uv(p), s = stroke; s.pm = Math.max(s.pm, Math.hypot(p.x - s.sx, p.y - s.sy));
        if (keep.tool === 'gratter' || keep.tool === 'fente') { const d = Math.hypot(u - s.lu, v - s.lv), n = Math.min(40, Math.ceil(d * 300) + 1); for (let i = 1; i <= n; i++) applyAt(s.lu + (u - s.lu) * i / n, s.lv + (v - s.lv) * i / n); }
        s.lu = u; s.lv = v;
      },
      up() { if (stroke && keep.tool === 'ligne' && stroke.pm < 14) inspect(stroke.su, stroke.sv); stroke = null; },
      clear() { graine = 'SOUCHE-' + ((Math.random() * 1e4) | 0); init(graine); },
      dispose() {},
      ui() {
        const set = (k) => (v) => { keep[k] = v; dirty = true; };
        return [
          { type: 'section', label: 'La souche aux cent fenêtres' },
          { type: 'choice', label: 'Outil', value: keep.tool, options: [{ id: 'ligne', label: 'Lire une ligne' }, { id: 'A', label: 'Semer la verte' }, { id: 'B', label: 'Semer la blanche' }, { id: 'nourrir', label: 'Nourrir' }, { id: 'gratter', label: 'Gratter' }, { id: 'fente', label: 'Fendre' }], set: (v) => { keep.tool = v; } },
          { type: 'choice', label: 'Coupe', value: keep.mode, options: [{ id: 'bout', label: 'De bout' }, { id: 'fil', label: 'De fil' }, { id: 'biais', label: 'Biaise' }], set: set('mode') },
          { type: 'slider', label: 'Profondeur de la coupe', min: 0, max: 95, step: 1, value: keep.off, fmt: (v) => Math.round(v) + ' %', set: set('off') },
          { type: 'slider', label: 'Vitesse (semaines par seconde)', min: 0.1, max: 2, step: 0.1, value: keep.speed, fmt: (v) => v.toFixed(1).replace('.', ','), set: (v) => { keep.speed = v; } },
          { type: 'toggle', label: 'La croissance avance', value: keep.run, set: (v) => { keep.run = v; } },
          { type: 'buttons', items: [{ label: 'Mémoriser l’état', act: () => { memoMark = Float32Array.from(mark); memoWeek = tW; showMemo = false; dirty = true; say('Mémorisé à la semaine ' + Math.round(tW) + '. Laisse pousser, puis compare.'); } }, { label: 'Comparer', act: () => { if (!memoMark) { say('Mémorise d’abord l’état de la souche.'); return; } showMemo = !showMemo; dirty = true; say(showMemo ? 'En rouge : ce qui a changé depuis la semaine ' + Math.round(memoWeek) + '.' : 'Comparaison masquée.'); } }, { label: 'Autre souche', act: () => { graine = 'SOUCHE-' + ((Math.random() * 1e4) | 0); init(graine); } }] },
          { type: 'section', label: 'Placage et musique' },
          { type: 'buttons', items: [{ label: 'Prélever un placage', act: prelever }, { label: livre ? 'Refermer le livre' : 'Ouvrir comme un livre', act: () => { if (!plac.length) prelever(); livre = !livre; } }, { label: 'Exporter (PNG)', act: exporter }] },
          { type: 'toggle', label: 'Jouer la souche : une ligne de lecture traverse la coupe, chaque ligne noire sonne (active le son)', value: play, set: (v) => { play = v; playT = 0; lastCol.fill(-99); if (v && !(env.audio && env.audio.on)) say('Active le son dans Options pour entendre la souche.'); } },
          { type: 'note', text: info },
          { type: 'note', text: 'Deux champignons du bois se disputent les fibres. Quand ils se touchent, ils tracent une ligne sombre (une « ligne de zone ») que les mycologues repèrent dans les bois pourris : chaque ligne marque une frontière entre deux individus. Les fibres portent les hyphes plus loin dans le sens du fil que de travers, d’où les formes allongées de la coupe de fil.' },
        ];
      },
    };
  };
})();
