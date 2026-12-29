/* Voyages — briques/feu · l'homme de bois (scène « geant ») : une effigie de vingt-six mètres dans un désert de sel, la nuit, devant la foule.
   La charpente est faite des pièces de feu-structures.js (elle brûle, casse et tombe vraiment) ; le déroulé du spectacle est mis en scène ici.
   effigie(S) est pure (sans image) : node s'en sert pour vérifier qu'elle tient debout. Unités : mètres, y vers le haut. */
(function (racine) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), doux = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const SOCLE = 3.5;   // hauteur du socle à degrés
  const CLE_MIENNE = 'voyages-feu-effigie';

  /* ───────── la charpente ───────── */
  function effigie(S, o) {
    o = o || {};
    const noeuds = [], E = { bras: [{ haut: [], bas: [] }, { haut: [], bas: [] }], liens: { epaules: [[], []], coudes: [[], []], cou: [], jambes: [] }, lampes: [], mains: [], tete: [], jambes: [[], []] };
    // une barre d'un point à un autre, clouée à ce qui passe par les mêmes points (dans le même groupe : un bras reste séparé du tronc tant qu'il n'est pas levé)
    const bar = (x1, y1, x2, y2, e, o2) => {
      o2 = o2 || {}; const g = o2.g || 'corps';
      const p = S.piece({ type: o2.type || 'poutre', mat: o2.mat || 'pin', x: (x1 + x2) / 2, y: (y1 + y2) / 2, l: Math.hypot(x2 - x1, y2 - y1) + e * 0.5, e, angle: Math.atan2(y2 - y1, x2 - x1), plan: o2.plan == null ? 1 : o2.plan, prof: o2.prof || Math.max(e, 0.4), force: o2.force || 1.6 });
      for (const [x, y] of [[x1, y1], [x2, y2]]) {
        let n = null; for (const q of noeuds) if (q.g === g && Math.hypot(q.x - x, q.y - y) < 0.3) { n = q; break; }
        if (n) S.lier(p, n.p, x, y); else noeuds.push({ x, y, p, g });
      }
      return p;
    };
    const au = (x, y, g) => { let b = null, d = 1.2; for (const q of noeuds) if (q.g === (g || 'corps')) { const k = Math.hypot(q.x - x, q.y - y); if (k < d) { d = k; b = q; } } return b && b.p; };

    /* le socle : une pyramide à trois degrés */
    const marches = [[6.6, 0, 1.15], [5.4, 1.15, 2.3], [4.6, 2.3, SOCLE]];
    let dessous = null;
    for (const [w, y0, y1] of marches) {
      const xs = [-w, -w * 0.5, 0, w * 0.5, w], montants = xs.map((x) => S.piece({ type: 'poutre', mat: 'chene', x, y: (y0 + y1 - 0.3) / 2, l: y1 - y0, e: 0.55, prof: 0.9, angle: Math.PI / 2, plan: 0, force: 3 }));
      const plateau = [-1, 1].map((s) => S.piece({ type: 'poutre', mat: 'chene', x: s * (w + 0.2) / 2, y: y1 - 0.15, l: w + 0.2, e: 0.3, prof: 1.6, plan: 0, force: 3 }));
      S.lier(plateau[0], plateau[1], 0, y1 - 0.15);
      xs.forEach((x, i) => { S.lier(montants[i], plateau[x < 0 ? 0 : 1], x, y1 - 0.3); S.lier(montants[i], dessous ? dessous[x < 0 ? 0 : 1] : null, x, y0); });
      dessous = plateau;
    }
    for (const s of [-1, 1]) { const n = { x: s * 4.2, y: SOCLE, p: dessous[s < 0 ? 0 : 1], g: 'corps' }; noeuds.push(n, { x: s * 2.0, y: SOCLE, p: n.p, g: 'corps' }); }

    /* les jambes en treillis, écartées */
    const hanche = 12.8;
    [-1, 1].forEach((s, k) => {
      const H = [SOCLE, 6.6, 9.7, hanche], Xe = [4.2, 3.6, 3.0, 2.45], Xi = [2.0, 1.55, 1.05, 0.55], J = E.jambes[k];
      for (let i = 0; i < 3; i++) {
        J.push(bar(s * Xe[i], H[i], s * Xe[i + 1], H[i + 1], 0.62, { force: 2.2 }), bar(s * Xi[i], H[i], s * Xi[i + 1], H[i + 1], 0.62, { force: 2.2 }));
        J.push(bar(s * Xi[i], H[i], s * Xe[i + 1], H[i + 1], 0.3, { plan: 2 }), bar(s * Xi[i + 1], H[i + 1], s * Xe[i + 1], H[i + 1], 0.36, { plan: 2 }));
      }
    });
    /* le bassin */
    bar(-2.45, hanche, -0.55, hanche, 0.7, { force: 2.2 }); bar(-0.55, hanche, 0.55, hanche, 0.7, { force: 2.2 }); bar(0.55, hanche, 2.45, hanche, 0.7, { force: 2.2 });
    bar(-2.45, hanche, 0, 14.4, 0.45); bar(2.45, hanche, 0, 14.4, 0.45); bar(-0.55, hanche, 0, 14.4, 0.4); bar(0.55, hanche, 0, 14.4, 0.4);
    /* la colonne, la cage thoracique en côtes, les flancs */
    const col = [14.4, 16.1, 17.8, 19.6];
    for (let i = 0; i < 3; i++) bar(0, col[i], 0, col[i + 1], 0.66, { force: 2.4 });
    const flanc = [[2.45, hanche], [1.85, 14.9], [2.35, 16.9], [3.0, 19.3]];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) bar(s * flanc[i][0], flanc[i][1], s * flanc[i + 1][0], flanc[i + 1][1], 0.46);
    [1, 2].forEach((i) => { for (const s of [-1, 1]) { const w = flanc[i + 1][0], y = col[i]; bar(0, y, s * w * 0.55, y + 0.75, 0.36, { plan: 2 }); bar(s * w * 0.55, y + 0.75, s * flanc[i + 1][0], flanc[i + 1][1], 0.36, { plan: 2 }); } });
    bar(-1.85, 14.9, 0, 14.4, 0.34, { plan: 2 }); bar(1.85, 14.9, 0, 14.4, 0.34, { plan: 2 });
    for (const s of [-1, 1]) bar(0, 19.6, s * 3.0, 19.3, 0.62, { force: 2.2 });
    for (const s of [-1, 1]) bar(0, 17.8, s * 3.0, 19.3, 0.3, { plan: 2 });
    /* la tête, facettée en lattes */
    const cou = bar(0, 19.6, 0, 20.5, 0.8, { force: 2.4 }); E.tete.push(cou);
    const T = [[0, 20.5], [-1.15, 21.05], [-1.75, 22.45], [-1.25, 23.85], [0, 24.45], [1.25, 23.85], [1.75, 22.45], [1.15, 21.05]];
    for (let i = 0; i < T.length; i++) E.tete.push(bar(...T[i], ...T[(i + 1) % T.length], 0.42, { plan: 2 }));
    E.tete.push(bar(0, 20.5, 0, 24.45, 0.24, { plan: 1 }));
    for (const [y, w] of [[21.7, 1.5], [22.6, 1.72], [23.4, 1.4]]) E.tete.push(bar(-w, y, w, y, 0.26, { plan: 1, type: 'planche', prof: 0.6 }));
    for (const s of [-1, 1]) { const p = bar(s * 3.05, 18.3, s * 3.05, 20.4, 0.7, { force: 2.6 }); for (const q of noeuds) if (q.g === 'corps' && q.p !== p && Math.hypot(q.x - s * 3.0, q.y - 19.3) < 0.2) { S.lier(p, q.p, s * 3.0, 19.3); break; } S.lier(p, au(0, 19.6), s * 2.9, 19.35, { force: 3 }); }   // l'attache de l'épaule
    /* les bras, dessinés levés : épais, longs, en treillis, une main ouverte */
    [-1, 1].forEach((s, k) => {
      const B = E.bras[k], g1 = 'h' + k, g2 = 'b' + k;
      const P = [s * 3.1, 19.35], C1 = [s * 6.0, 22.5], C2 = [s * 7.0, 21.5], M1 = [s * 6.9, 26.4], M2 = [s * 8.0, 26.1];
      B.pivot = P; B.coude = [s * 6.45, 22.0]; B.main = [s * 7.6, 27.0];
      B.haut.push(bar(P[0], P[1] + 0.45, ...C1, 0.6, { g: g1 }), bar(P[0] + s * 0.3, P[1] - 0.5, ...C2, 0.6, { g: g1 }), bar(P[0], P[1] + 0.45, P[0] + s * 0.3, P[1] - 0.5, 0.36, { g: g1 }), bar(...C1, ...C2, 0.45, { g: g1 }), bar(P[0] + s * 0.3, P[1] - 0.5, ...C1, 0.3, { g: g1, plan: 2 }));
      B.bas.push(bar(...C1, ...M1, 0.55, { g: g2 }), bar(...C2, ...M2, 0.55, { g: g2 }), bar(...C1, ...C2, 0.36, { g: g2 }), bar(...M1, ...M2, 0.42, { g: g2 }), bar(...C2, ...M1, 0.28, { g: g2, plan: 2 }));
      B.bas.push(bar(...M1, s * 6.5, 27.8, 0.3, { g: g2 }), bar(...M1, s * 7.45, 28.1, 0.3, { g: g2 }), bar(...M2, s * 8.3, 27.9, 0.3, { g: g2 }), bar(...M2, s * 9.0, 26.9, 0.3, { g: g2 }));
    });
    /* l'habit */
    if (o.habit === 'paille') {
      const bottes = [[-3.4, 7.8, 1.9], [3.4, 7.8, -1.9], [-2.2, 11, 1.85], [2.2, 11, -1.85], [-1.1, 15.6, 0], [1.1, 15.6, 0], [-1.2, 17.4, 0], [1.2, 17.4, 0], [0, 22.1, 0], [-4.6, 20.9, -0.8], [4.6, 20.9, 0.8]];
      for (const [x, y, a] of bottes) { const n = au(x, y) || au(x, y, x < 0 ? 'h0' : 'h1'); const p = S.piece({ type: 'botte', mat: 'paille', x, y, l: 1.9, e: 0.9, angle: a, plan: 3, prof: 0.8 }); if (n) S.lier(p, n, x, y); if (Math.abs(x) > 4) E.bras[x < 0 ? 0 : 1].haut.push(p); }
    } else if (o.habit === 'toile') {
      const toiles = [[0, 16.3, 3.4, 3.4, 0], [0, 18.4, 4.4, 1.6, 0], [-2.55, 8.2, 8.6, 1.0, 1.7], [2.55, 8.2, 8.6, 1.0, -1.7]];
      for (const [x, y, l, e, a] of toiles) { const p = S.piece({ type: 'toile', mat: 'tissu', x, y, l, e, angle: a, plan: 3, prof: 0.1 }); const n = au(x, y) || au(x * 1.2, y + l / 2) || au(0, y); if (n) S.lier(p, n, x, y); const q = au(x, y + 2) || au(x, y - 2); if (q) S.lier(p, q, x, y + 0.6); }
    }
    /* les liens des articulations : noués après le lever des bras */
    E.nouer = () => [0, 1].forEach((k) => {
      const B = E.bras[k], s = k ? 1 : -1; if (E.liens.epaules[k].length) return;
      const tronc = au(s * 3.05, 20.3), h0 = B.haut[0], h1 = B.haut[1];
      const q = (p, u) => { const w = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl * u, y: 0 }); return [w.x, w.y]; };
      E.liens.epaules[k].push(S.lier(tronc, h0, ...q(h0, 0.05), { force: 4 }), S.lier(tronc, h1, ...q(h1, 0.05), { force: 4 }));
      E.liens.coudes[k].push(S.lier(h0, B.bas[0], ...q(B.bas[0], 0.03), { force: 3 }), S.lier(h1, B.bas[1], ...q(B.bas[1], 0.03), { force: 3 }));
    });
    /* les bras baissés (p = 0) ou levés (p = 1) : on les fait tourner à l'épaule puis au coude, tant que rien ne bouge encore */
    const garde = (p) => { const c = p.corps.getPosition(); return { p, x: c.x, y: c.y, a: p.corps.getAngle() }; };
    const G = E.bras.map((B) => ({ haut: B.haut.map(garde), bas: B.bas.map(garde) }));
    const tour = (x, y, cx, cy, a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
    E.lever = (v) => E.bras.forEach((B, k) => {
      const s = k ? 1 : -1, a = -s * 1.72 * (1 - v), b = -s * 0.95 * (1 - v), [ex, ey] = tour(...B.coude, ...B.pivot, a);
      for (const r of G[k].haut) if (!r.p.mort) { const [x, y] = tour(r.x, r.y, ...B.pivot, a); S.placer(r.p, x, y, r.a + a); }
      for (const r of G[k].bas) if (!r.p.mort) { let [x, y] = tour(r.x, r.y, ...B.pivot, a); [x, y] = tour(x, y, ex, ey, b); S.placer(r.p, x, y, r.a + a + b); }
      B.ou = tour(...tour(...B.main, ...B.pivot, a), ex, ey, b);
    });
    E.au = au;
    return E;
  }

  const API = { effigie, SOCLE, CLE_MIENNE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  racine.FEU_GEANT = API;
  if (!racine.document) return;

  /* ═════════════════════════ la scène ═════════════════════════ */
  const src = (n) => (window.FEU_IMAGES2 && window.FEU_IMAGES2[n]) || 'images/' + n + '.webp';
  const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const hasard = (g) => { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* le décor : la photo du désert, la Voie lactée ravivée, la poussière à l'horizon, le camp et ses lampions */
  function peindreDecor(im) {
    const R = hasard(11);
    return toile(1536, 1024, (g, W, H) => {
      const hz = 783;
      g.drawImage(im, 0, 0, W, H);
      g.save(); g.beginPath(); g.rect(0, 0, W, hz - 14); g.clip(); g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.3; g.drawImage(im, 0, 0, W, H); g.globalAlpha = 1;
      const bleu = g.createLinearGradient(0, 0, 0, hz); bleu.addColorStop(0, 'rgb(2,4,12)'); bleu.addColorStop(0.62, 'rgb(7,10,26)'); bleu.addColorStop(1, 'rgb(38,24,36)'); g.fillStyle = bleu; g.fillRect(0, 0, W, hz);
      for (let i = 0; i < 26; i++) { const x = R() * W, y = hz - 20 - R() * R() * 120, r = 90 + R() * 200; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(120,86,70,.10)'); q.addColorStop(1, 'rgba(120,86,70,0)'); g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, 0.22); g.translate(-x, -y); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
      g.restore();
      // le sel : la photo est presque noire, on lui rend son grain pour que la lueur du feu s'y voie
      g.save(); g.beginPath(); g.rect(0, hz + 6, W, H - hz); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.drawImage(im, 0, 0, W, H); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      const lueur = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
      const teintes = ['255,190,100', '255,150,70', '255,214,150', '120,220,255', '255,90,200', '140,255,170'];
      for (const [x0, x1, n] of [[20, 470, 34], [1070, 1520, 36], [560, 1000, 12]]) {
        for (let i = 0; i < n; i++) {
          const x = x0 + R() * (x1 - x0), y = hz + 2 + R() * 12, w = 10 + R() * 22, h = 6 + R() * 12, loin = x0 === 560 ? 0.45 : 1;
          g.fillStyle = '#0b0809'; g.beginPath();
          if (R() < 0.5) { g.moveTo(x - w * loin, y); g.lineTo(x, y - h * loin); g.lineTo(x + w * loin, y); } else g.ellipse(x, y, w * 0.8 * loin, h * loin, 0, Math.PI, 2 * Math.PI);
          g.fill();
          if (R() < 0.72) { const c = teintes[(R() * R() * 6) | 0]; g.globalCompositeOperation = 'lighter'; lueur(x + (R() - 0.5) * w * 0.6, y - 3, 9 + R() * 9, c, 0.55 * loin); g.fillStyle = `rgba(${c},1)`; g.fillRect(x - 1, y - 4, 2.5, 2.5); g.globalCompositeOperation = 'source-over'; }
        }
      }
      g.globalCompositeOperation = 'lighter';
      for (const [x0, x1, y0] of [[60, 330, 762], [1180, 1470, 758], [380, 520, 770]]) for (let i = 0; i <= 24; i++) { const t = i / 24, x = x0 + (x1 - x0) * t, y = y0 + Math.sin(t * Math.PI * 3) * 3 + Math.abs(Math.sin(t * Math.PI * 3)) * 4; lueur(x, y, 5, teintes[i % 3], 0.6); g.fillStyle = '#ffd9a0'; g.fillRect(x - 1, y - 1, 2, 2); }
      g.globalCompositeOperation = 'source-over';
    });
  }

  /* un petit groupe de spectateurs lointains, dos tourné : bras baissés ou levés */
  function groupe(graine, leve) {
    const R = hasard(graine);
    return toile(192, 96, (g) => {
      for (let i = 0; i < 6; i++) {
        const x = 14 + i * 28 + R() * 22, h = 38 + R() * 34 + (R() < 0.15 ? 12 : 0), y = 80 + R() * 16, t = h * 0.12, bras = leve && R() < 0.75;
        g.fillStyle = g.strokeStyle = ['#241a18', '#2e1d1a', '#1d1a24', '#2b2119'][(R() * 4) | 0]; g.lineCap = 'round';
        g.beginPath(); g.arc(x, y - h + t, t, 0, 7); g.fill();
        g.beginPath(); g.moveTo(x - h * 0.15, y - h * 0.3); g.quadraticCurveTo(x - h * 0.19, y - h * 0.78, x, y - h * 0.78); g.quadraticCurveTo(x + h * 0.19, y - h * 0.78, x + h * 0.15, y - h * 0.3); g.fill();
        g.lineWidth = h * 0.085; g.beginPath(); g.moveTo(x - h * 0.07, y - h * 0.35); g.lineTo(x - h * 0.09, y); g.moveTo(x + h * 0.07, y - h * 0.35); g.lineTo(x + h * 0.09, y); g.stroke();
        g.lineWidth = h * 0.065; g.beginPath();
        for (const s of [-1, 1]) { g.moveTo(x + s * h * 0.13, y - h * 0.72); if (bras) g.lineTo(x + s * h * (0.2 + R() * 0.12), y - h * (1.02 + R() * 0.14)); else g.lineTo(x + s * h * 0.18, y - h * 0.45); }
        g.stroke();
        if (R() < 0.18) { g.fillRect(x - t * 1.5, y - h - 1, t * 3, 3); g.fillRect(x - t, y - h - t, t * 2, t + 2); }
      }
    });
  }

  /* les choses que la main peut tenir */
  const EN_MAIN = [['rien', 'Rien'], ['guitare', 'Une guitare'], ['ours', 'Un ours en peluche'], ['chaise', 'Une chaise'], ['sapin', 'Un sapin sec'], ['pneu', 'Un pneu'], ['aerosol', 'Un aérosol'], ['ballon', 'Un ballon']];
  const HABITS = [['nu', 'Bois nu'], ['paille', 'Paille'], ['toile', 'Toile']];

  function installer(P) {
    const m = P.m, son = () => P.son;
    let S = null, E = null, on = false, t = 0, joue = true, fait = null, offs = [], decor = null, lampes = [], spect = [], tourb = [], leve = 0, chaleur = 0, cri = 0, approche = 0, recul = 0, tamb = 0, fus = 0, aube = 0, main = null;
    const reg = { habit: 'nu', main: 'rien', mienne: false };
    const R = hasard(5);
    const imgs = {};
    for (const n of ['desert', 'foule']) { const im = new Image(); im.onload = () => { imgs[n] = im; if (n === 'foule') m.image('foule', im); else if (on) poserDecor(); }; im.src = src(n); }
    m.image('lampe', toile(32, 32, (g) => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, 'rgba(255,240,205,1)'); q.addColorStop(0.3, 'rgba(255,190,110,.95)'); q.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); }));
    for (let i = 0; i < 4; i++) { m.image('gens' + i, groupe(31 + i, false)); m.image('gensL' + i, groupe(31 + i, true)); }

    function poserDecor() { if (!imgs.desert) return; decor = decor || peindreDecor(imgs.desert); m.decor('geant', { image: decor, ligne: 0.8, sol: 0.872, clarte: 5, ambiance: 0.55, couleurAmbiante: [0.66, 0.74, 1] }); }
    const sonner = (n, a) => { const s = son(); if (s && s.evenement) s.evenement(n, a); };
    const lireMienne = () => { try { return localStorage.getItem(CLE_MIENNE); } catch (e) { return null; } };

    /* ── monter l'effigie ── */
    function monter() {
      if (S) S.detruire();
      S = window.FEU_STRUCT.creer(m, { graine: 17, rythme: 1.2, flamme: 0.5, usure: 0.22, vent: P.r.tirage });
      const mienne = reg.mienne && lireMienne();
      lampes = []; main = null;
      if (mienne) {
        const M = window.FEU_GEANT.effigie(S, {});   // le socle seul : on ôte l'homme, on pose la construction de l'atelier dessus
        for (const p of S.pieces.slice()) { const w = p.corps.getPosition(); if (w.y > SOCLE - 0.05) S.oter(p); }
        void M;
        const base = S.charger(mienne, 0, SOCLE);
        E = { mienne: true, lever() {}, nouer() {}, bras: [], liens: { epaules: [[], []], coudes: [[], []] }, tete: [], jambes: [[], []], au: () => null };
        for (const p of base) if (!p.mort) for (const u of [0.05, 0.5, 0.95]) lampes.push({ p, u });
      } else {
        E = effigie(S, { habit: reg.habit }); E.lever(joue && t > 24 ? 1 : 0);
        for (const p of S.pieces) { const y = p.corps.getPosition().y; if (y > 20) p.flamme = 0.12; else if (y > 13) p.flamme = 0.3; else if (y > 9) p.flamme = 0.6; }
        for (const B of E.bras) for (const p of B.haut.concat(B.bas)) p.flamme = 0.12;   // les bras flambent peu : leur dessin doit rester lisible là-haut
        S.pieces.forEach((p, i) => { if (p.plan === 0) { if (p.type === 'poutre' && p.L > 3) for (let u = 0.08; u < 1; u += 0.16) lampes.push({ p, u }); return; } if (p.type === 'poutre' && p.e > 0.4) { const n = Math.max(1, Math.round(p.L / 1.25)); for (let k = 0; k <= n; k++) lampes.push({ p, u: 0.04 + 0.92 * k / n }); } else if (i % 2 === 0) lampes.push({ p, u: 0.5 }); });
      }
      S.sur('choc', (c) => { if (c.v > 5 && S.temps - (fait.choc || -9) > 0.25) { fait.choc = S.temps; sonner('effondre'); } });
      return S;
    }
    function recommencer(spectacle) {
      t = 0; joue = spectacle !== false; fait = {}; tourb = []; leve = 0; chaleur = 0; cri = 0; approche = 0; recul = 0; aube = 0;
      m.emetteurs('tourbillons', null); m.emetteurs('brasier', null);
      m.ambiance('geant', 0.55, [0.66, 0.74, 1]);
      m.vider(); monter(); peindre(0);
    }

    /* la foule : deux rangs lointains au pied du socle, un premier plan de dos */
    function placerFoule() {
      spect = [];
      for (let i = 0; i < 18; i++) { const c = i % 2 ? 1 : -1, k = (i / 2) | 0; spect.push({ x: c * (8.4 + k * 2.3 + R() * 2), y: -0.15 - R() * 1.3 - (k % 3) * 0.2, k: (R() * 4) | 0, ph: R() * 7, w: 4.3 + R() * 0.7, leve: R() }); }
      for (let i = 0; i < 8; i++) spect.push({ x: (i - 3.5) * 2.4 + (R() - 0.5) * 1.8, y: -0.9 - R() * 0.9, k: (R() * 4) | 0, ph: R() * 7, w: 4.4, leve: R(), centre: true });
      spect.sort((a, b) => b.y - a.y);
    }

    /* ── ce qu'on voit d'autre que les pièces : lampes, foule, objet tenu ── */
    const liste = [];
    function peindre(dt) {
      if (!S) return;
      const v = m.vue, M = v.metre; liste.length = 0;
      const leger = m.etat.qualite === 'legere';   // palier léger : une lampe et un groupe sur deux, moins de spires
      for (let il = 0; il < lampes.length; il += leger ? 2 : 1) {
        const l = lampes[il], p = l.p; if (p.mort) continue; const i = clamp((l.u * p.n) | 0, 0, p.n - 1); if (p.feu[i] > 0.15 || p.bois[i] < 0.85 || Math.max(p.Ta[i], p.Tb[i]) > 220) { l.u = -9; continue; } if (l.u < 0) continue;
        const q = p.corps.getWorldPoint({ x: p.s0 + l.u * p.n * p.dl, y: 0 }), s = S.versEcran(q.x, q.y), al = doux(0.2, 3, t + (joue ? 0 : 3) - l.u * 0.8) * (1 - doux(30, 46, joue ? t : 0));
        if (al > 0.02) liste.push({ image: 'lampe', x: s[0], y: s[1], w: 0.56 * M, h: 0.56 * M, braise: 0.5 * al, opacite: al, devant: 1, dessus: true });
      }
      // l'objet à bout de bras
      if (reg.main !== 'rien' && E.bras.length && window.FEU_OBJETS && (!fait.main || fait.main < 1)) {
        const B = E.bras[0], h = B.bas[5], cas = window.FEU_OBJETS.CASES[reg.main];
        if (h && cas) {
          const q = h.mort ? null : h.corps.getWorldPoint({ x: h.s0 + h.n * h.dl, y: 0 });
          if (!main) main = { x: B.ou ? B.ou[0] : B.main[0], y: B.ou ? B.ou[1] : B.main[1], feu: 0, vy: 0, a: 0, chu: false };
          if (q && !main.chu) { main.x = q.x; main.y = q.y; if (Math.max(...h.feu) > 0.3 || S.chaleurEn(q.x, q.y) > 420) main.feu += dt; if (h.bois[h.n >> 1] < 0.4) main.chu = true; }
          else { main.chu = true; main.vy -= 9.81 * dt; main.y = Math.max(1, main.y + main.vy * dt); main.a += dt * (main.y > 1 ? 2 : 0); if (main.y <= 1) main.feu += dt; }
          const s = S.versEcran(main.x, main.y), g = 3.4 * M / Math.max(cas[2], cas[3]);
          liste.push({ image: 'objets', uv: [cas[0] / 2048, cas[1] / 1536, (cas[0] + cas[2]) / 2048, (cas[1] + cas[3]) / 1536], x: s[0], y: s[1], w: cas[2] * g, h: cas[3] * g, angle: -main.a, noirci: clamp(main.feu / 6, 0, 1), consume: clamp((main.feu - 5) / 12, 0, 1), devant: 0.75, dessus: true });
          if (main.feu > 0 && main.feu < 17) flambeeMain(s[0], s[1], dt);
          if (main.feu >= 17) fait.main = 1;
        }
      }
      // les spectateurs lointains
      for (let ig = 0; ig < spect.length; ig += leger ? 2 : 1) {
        const g = spect[ig];
        const c = Math.sign(g.x) || 1, x = g.x + c * recul * (g.centre ? 0.6 : 2.6) - c * approche * (g.centre ? 0 : 1.6), haut = cri > g.leve * 0.9 || (t > 10 && t < 22 && g.leve < 0.35);
        const saut = haut ? Math.abs(Math.sin(t * 5 + g.ph)) * 0.22 : Math.sin(t * 1.3 + g.ph) * 0.04;
        const s = S.versEcran(x, g.y + saut), w = g.w * M;
        liste.push({ image: (haut ? 'gensL' : 'gens') + g.k, x: s[0], y: s[1] - w / 4, w, h: w / 2, devant: 1, dessus: true, graine: g.ph / 7 });
      }
      // le premier plan, de dos
      if (imgs.foule) {
        const h = v.H * 0.108, w = h * 1536 / 562, n = Math.ceil(v.W / (w * 0.9)) + 1;
        for (let i = 0; i < n; i++) {
          const saut = Math.sin(t * (cri > 0.2 ? 6 : 1.1) + i * 2.3) * h * (cri > 0.2 ? 0.035 : 0.006);
          liste.push({ image: 'foule', x: (i + 0.5) * w * 0.9 - (n * w * 0.9 - v.W) / 2, y: v.H - h * 0.4 + saut + h * 0.05 * recul - h * 0.08 * cri, w, h, miroir: i % 2 === 1, devant: 1, dessus: true, teinte: [1.5, 1.3, 1.2] });
        }
      }
      m.images('geant', liste);
    }
    function flambeeMain(x, y, dt) {
      const M = m.vue.metre, k = reg.main, f = main.feu;
      if (k === 'aerosol' || k === 'ballon') {
        if (f > 1.2 && !fait.boum) { fait.boum = 1; fait.main = 1; m.bouffee({ x, y, r: 1.6 * M, gaz: 6, chaleur: 1.3, gonfle: 24, duree: 0.2, suie: 2 }); m.eclair(x, y, 5 * M, 1.5, [1, 0.8, 0.5], 1); m.eclats(x, y, 260, 430, 0, -0.2, 1); sonner('boum', 1); cri = 1; }
        return;
      }
      const noir = k === 'pneu' || k === 'ours';
      fait.tm = (fait.tm || 0) - dt; if (fait.tm > 0) return; fait.tm = 0.12;
      m.bouffee({ x: x + (R() - 0.5) * M, y, r: (0.6 + R() * 0.5) * M, gaz: k === 'sapin' ? 3 : 1.4, chaleur: 0.8, suie: noir ? 2.5 : 1, fumee: noir ? 7 : 1, teinte: noir ? [0.012, 0.011, 0.01] : [0.3, 0.27, 0.24], etincelles: k === 'sapin' ? 30 : 4, vy: -2 * M, prise: 0.3, duree: 0.35, sel: k === 'guitare' ? [0.3, 1.4, 1.1] : null });
      if (k === 'guitare' && R() < 0.05) sonner('corde', 180 + R() * 300);
    }

    /* ── les feux d'artifice du socle ── */
    const COULEURS = [[1, 0.8, 0.35, 1], [0.45, 0.75, 1, 1], [1, 0.35, 0.45, 1], [0.6, 1, 0.55, 1], [0.95, 0.55, 1, 1]];
    let fusees = [];
    function fusee() {
      const c = R() < 0.5 ? -1 : 1; fusees.push({ x: c * (4 + R() * 2.5), y: 1.4, vx: c * (2 + R() * 5), vy: 19 + R() * 7, t: 0, fin: 0.85 + R() * 0.45, c: COULEURS[(R() * COULEURS.length) | 0] }); sonner('fusee');
    }
    function artifices(dt) {
      for (let i = fusees.length - 1; i >= 0; i--) {
        const f = fusees[i]; f.t += dt; f.vy -= 7 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        const s = S.versEcran(f.x, f.y);
        m.eclats(s[0], s[1], 5, 40, 0, 0.6, 0.5, [1, 0.75, 0.4, 0.6], 0.5);
        if (f.t > f.fin) {
          m.eclats(s[0], s[1], 240, 330, 0, 0, 1, f.c, 1.5); m.eclats(s[0], s[1], 60, 150, 0, 0, 1, [1, 0.95, 0.85, 1], 0.9);
          m.eclair(s[0], s[1], 5 * m.vue.metre, 0.55, f.c.slice(0, 3), 0.9); sonner('pop'); fusees.splice(i, 1);
        }
      }
    }

    /* ── les tourbillons de feu et de poussière qui marchent sur le sel ── */
    function tourbillon(cote, feu) { tourb.push({ x: cote * (5 + R() * 2), v: cote * (0.7 + R() * 0.6), t: 0, vie: 16 + R() * 8, h: 8 + R() * 6, ph: R() * 7, feu }); }
    const spires = [];
    function tourner(dt) {
      spires.length = 0;
      for (let i = tourb.length - 1; i >= 0; i--) {
        const w = tourb[i]; w.t += dt; if (w.t > w.vie) { tourb.splice(i, 1); continue; }
        w.x += (w.v + 0.6 * Math.sin(w.t * 0.9 + w.ph) + P.r.tirage * 2) * dt;
        const k = doux(0, 2, w.t) * (1 - doux(w.vie - 4, w.vie, w.t)), M = m.vue.metre;
        for (let j = 0; j < 12; j += m.etat.qualite === 'legere' ? 2 : 1) {
          const u = j / 11, a = w.t * 8 - j * 1.05 + w.ph, r = 0.2 + u * u * 1.7, s = S.versEcran(w.x + Math.cos(a) * r + Math.sin(w.t * 1.4 + u * 3) * u * 1.5, 0.3 + u * w.h);
          const f = w.feu * (1 - doux(0.55, 1.05, u));
          spires.push({ x: s[0], y: s[1], r: (0.42 + u * 0.5) * M, gaz: 1.8 * f * k, chaleur: f > 0.1 ? (0.78 + 0.1 * Math.sin(a)) * k : 0.1, suie: 1.6 * f, fumee: (0.3 + 2.4 * u * u) * k, teinte: [0.55, 0.45, 0.36], vx: -Math.sin(a) * 7 * M, vy: -5 * M, prise: 0.6 * k, etincelles: j % 4 === 1 ? 10 * f * k : 0, graine: u, langue: 0.9 });
        }
        if (k > 0.2) { const s = S.versEcran(w.x, 0.2); spires.push({ x: s[0], y: s[1], r: 1.6 * M, fumee: 2.2 * k, teinte: [0.62, 0.52, 0.42], vx: Math.sign(w.v) * 3 * M, prise: 0.15, chaleur: 0.12, etire: 0.45, graine: w.ph % 1 }); }
      }
      m.emetteurs('tourbillons', spires);
    }

    /* ── le grand brasier derrière la charpente : c'est sur lui qu'elle se découpe ── */
    const feux = [];
    function brasier(force, bas) {
      feux.length = 0;
      if (force > 0.02) {
        const M = m.vue.metre, L = bas ? [[-4, 1.4, 1.5], [0, 1.8, 1.9], [4, 1.4, 1.5], [-2, 2.6, 1.3], [2, 2.6, 1.3]] : [[-3.4, 4.6, 1.2], [3.4, 4.6, 1.2], [0, 3.2, 1.7], [-1.2, 8.5, 0.9], [1.2, 8.5, 0.9], [0, 14.6, 0.8]];
        if (!bas && joue && !fait.tete) L.push([0, 21.9, 1.05], [0, 18.6, 1]);
        // derrière les bras aussi, tant qu'ils tiennent : c'est ce qui les détache
        if (!bas && joue && !fait.bras1) L.push([5.3, 20.6, 0.75], [6.9, 23.6, 0.7]);
        if (!bas && joue && !fait.bras2) L.push([-5.3, 20.6, 0.75], [-6.9, 23.6, 0.7]);
        for (let i = 0; i < L.length; i++) {
          const [x, y, r] = L[i], b = 0.7 + 0.5 * Math.sin(t * (1.1 + i * 0.23) + i * 2.1) * Math.sin(t * 0.47 + i), s = S.versEcran(x + Math.sin(t * 0.8 + i * 3) * 0.35, y);
          feux.push({ x: s[0], y: s[1], r: r * 1.15 * M, gaz: (Math.abs(x) > 5 ? 1.9 : y > 20 ? 2.3 : y > 12 ? 1.7 : 2.6) * force * b, chaleur: 0.82 + 0.3 * b, suie: 1, vy: (y > 12 ? -3 : -6) * M, prise: 0.22, langue: 1, etire: y > 20 ? 1.25 : 1.7, etincelles: (y > 12 ? 4 : 12) * force, graine: (i * 0.37) % 1 });
        }
      }
      m.emetteurs('brasier', feux);
    }

    /* ── le déroulé ── */
    const quand = (s, cle, f) => { if (!fait[cle] && t >= s) { fait[cle] = 1; f(); } };
    const allumer = (x, y, r, duree, puissance) => { if (S) S.allumer(x, y, r, { duree, puissance }); };
    function embraser() {
      if (fait.cage) return; fait.cage = 1;
      const M = m.vue.metre;
      for (const [x, y] of [[0, 14], [-1.6, 15.8], [1.6, 15.8], [0, 17.6], [-1.6, 19.2], [1.6, 19.2], [0, 22.4]]) { allumer(x, y, 0.9, 8, 1.3); const s = S.versEcran(x, y); m.bouffee({ x: s[0], y: s[1], r: 1.6 * M, gaz: 3.2, chaleur: 0.95, gonfle: 6, suie: 1.5, duree: 0.7, vy: -4 * M, prise: 0.3 }); }
      const c = S.versEcran(0, 16.5); m.eclair(c[0], c[1], 11 * M, 1.2, [1, 0.72, 0.4], 1.6); m.eclats(c[0], c[1], 320, 340, 0, -0.5, 1); sonner('essence'); sonner('wouf', 2); cri = 1; sonner('foule', 1);
    }
    function lacher(k, quoi) {
      if (!E.liens[quoi]) return; const l = quoi === 'epaules' ? E.liens.epaules[k] : [];
      for (const j of l) if (j && j.j) S.delier(j);
      const B = E.bras[k]; if (B) for (const p of B.haut.concat(B.bas)) if (!p.mort) { const w = p.corps.getPosition(), mm = p.corps.getMass(); p.corps.applyLinearImpulse({ x: (k ? 1 : -1) * mm * 1.6, y: -mm * 0.4 }, { x: w.x, y: w.y }, true); }
      sonner('eclat'); cri = 0.8; sonner('foule', 0.7);
    }
    const delier = (f) => { for (const l of S.joints.slice()) if (l.j) { const w = l.j.getAnchorA(); if (f(w, l)) S.delier(l); } };
    const pousser = (f, vx, vy) => { for (const p of S.pieces) { const w = p.corps.getPosition(); if (p.plan !== 0 && p.corps.isDynamic() && f(w, p)) { const mm = p.corps.getMass(); p.corps.setAwake(true); p.corps.applyLinearImpulse({ x: mm * (vx + (R() - 0.5) * 1.5), y: mm * (vy + (R() - 0.5)) }, { x: w.x + (R() - 0.5) * 0.6, y: w.y + (R() - 0.5) * 0.6 }, true); } } };
    function decapiter() {
      delier((w) => w.y > 19.2 && w.y < 21.2 && Math.abs(w.x) < 1.8);
      pousser((w) => w.y > 20.1 && Math.abs(w.x) < 2.3, 2.6, 0.6);
      sonner('effondre'); cri = 0.9; sonner('foule', 0.8);
    }
    function effondrer() {
      const M = m.vue.metre;
      delier((w) => w.y > SOCLE - 0.4 && R() < 0.82);
      for (const p of S.pieces.slice()) { const w = p.corps.getPosition(); if (p.plan !== 0 && w.y > SOCLE && w.y < 10 && p.e > 0.4 && !p.mort) S.casser(p); }
      pousser((w) => w.y > SOCLE - 0.4, 0.5, -2);
      S.regler({ usure: 0.9 });
      const c = S.versEcran(0, 6);
      for (let i = -3; i <= 3; i++) { const s = S.versEcran(i * 1.9, 3 + R() * 4); m.eclats(s[0], s[1], 420, 480, i * 0.12, -1, 0.85, null, 2.4); }
      m.bouffee({ x: c[0], y: c[1], r: 4 * M, gaz: 2.2, chaleur: 0.8, gonfle: 8, suie: 1.5, duree: 0.8, vy: -5 * M, prise: 0.4 });
      m.eclair(c[0], c[1], 14 * M, 0.8, [1, 0.7, 0.36], 2.2); sonner('effondre'); sonner('boum', 0.9); cri = 1; sonner('foule', 1.3);
    }
    function deroule(dt) {
      // les tambours
      const cadence = t < 10 ? 1.5 : t < 30 ? 1.0 : t < 52 ? 0.6 : t < 135 ? 0.5 : t < 175 ? 1.8 : 0;
      if (cadence && (tamb -= dt) <= 0) { fait.coup = (fait.coup || 0) + 1; tamb = cadence * (fait.coup % 4 === 3 ? 0.5 : 1); sonner('tambour', fait.coup % 4 === 0 ? 52 : 74); }
      if (!joue) return;
      if (t > 9 && t < 23 && !E.mienne && !S.actif) { leve = doux(9, 22.5, t); E.lever(leve); }
      quand(23, 'noue', () => { if (!S.actif) { E.lever(1); E.nouer(); } });
      if (t > 21 && t < 34 && (fus -= dt) <= 0) { fus = t > 30 ? 0.16 : 0.45; fusee(); }
      quand(27, 'pied', () => { allumer(-3.4, 4.3, 1.4, 14, 1.6); sonner('meche'); });
      quand(32, 'j1', () => allumer(-3.0, 7, 1.0, 9, 1.4));
      quand(37, 'j2', () => allumer(-2.2, 9.8, 1.0, 9, 1.4));
      quand(40, 'pied2', () => allumer(3.4, 4.3, 1.2, 12, 1.4));
      quand(43, 'j3', () => allumer(-1.3, 12.4, 1.0, 8, 1.3));
      quand(45, 'j4', () => allumer(2.6, 8.5, 1.0, 8, 1.3));
      if (t >= 50) embraser();
      quand(56, 'brasG', () => { allumer(-5.6, 21.5, 0.8, 7, 1.2); });
      quand(59, 'brasD', () => { allumer(5.6, 21.5, 0.8, 7, 1.2); });
      quand(68, 'tb1', () => { tourbillon(-1, 1); });
      quand(78, 'tb2', () => { tourbillon(1, 1); });
      quand(93, 'tb3', () => { tourbillon(-1, 0.8); });
      quand(96, 'mur', () => S.regler({ usure: 0.55 }));
      quand(112, 'bras1', () => { S.regler({ usure: 1 }); lacher(1, 'epaules'); });
      quand(122, 'bras2', () => lacher(0, 'epaules'));
      quand(130, 'tete', decapiter);
      quand(142, 'tout', effondrer);
      quand(146, 'tb4', () => { tourbillon(1, 1); tourbillon(-1, 1); });
      quand(160, 'tb5', () => tourbillon(1, 0.6));
      if (t > 144 && t < 150 && (fus -= dt) <= 0) { fus = 0.5; const s = S.versEcran((R() - 0.5) * 12, 2); m.eclats(s[0], s[1], 300, 420, 0, -1, 0.7, null, 2.6); }
    }

    let venteux = null;
    function pas(dt) {
      if (!S) return;
      if (venteux !== P.r.tirage) { venteux = P.r.tirage; S.regler({ vent: venteux }); }
      t += dt; fait.t = t;
      deroule(dt); artifices(dt); tourner(dt);
      const e = S.etat(); chaleur += (clamp(e.enFeu / 160, 0, 1) - chaleur) * (1 - Math.exp(-dt / 2.5));
      cri = Math.max(0, cri - dt * 0.14);
      recul += ((joue && fait.tout && t > 150 ? 0 : chaleur) - recul) * (1 - Math.exp(-dt / 4));
      if (joue) approche += ((t > 152 ? 1 : 0) - approche) * (1 - Math.exp(-dt / 8));
      // à contre-jour dès que le feu est là ; le brasier derrière suit le spectacle, ou ce qui brûle quand on mène soi-même
      S.regler({ contrejour: 0.3 + 0.7 * doux(0.02, 0.3, chaleur) * (1 - 0.6 * doux(160, 185, joue ? t : 0)) });
      let f, bas = false;
      if (joue) { f = t < 142 ? doux(36, 54, t) * (1 - 0.45 * doux(100, 138, t)) : (1 - doux(146, 200, t)) * 0.75; bas = t >= 142; if (t > 215) f = 0; }
      else { f = doux(0.15, 0.7, chaleur) * 0.6; bas = !!E.mienne; }
      brasier(f, bas);
      // l'aube
      if (joue && t > 195) { aube = doux(195, 260, t); if ((fait.au = (fait.au || 0) - dt) <= 0) { fait.au = 0.3; m.ambiance('geant', 0.55 + 2.4 * aube, [0.66 + 0.4 * aube, 0.74 - 0.04 * aube, 1 - 0.28 * aube]); } }
      peindre(dt);
    }

    /* ── le doigt : une torche ── */
    let torche = 0;
    function bouter(x, y) {
      const [X, Y] = S.versMonde(x, y);
      if (!S.actif) { E.lever(1); E.nouer(); }
      if (joue && t < 50) { joue = false; }
      S.allumer(X, Y, 0.9, { duree: 6, puissance: 1.4 }); m.eclats(x, y, 30, 140, 0, -0.5, 1);
      if (performance.now() - torche > 500) { torche = performance.now(); sonner('wouf', 0.6); }
    }

    return {
      entrer() {
        if (on) return; on = true; poserDecor(); placerFoule();
        offs = [m.sur('pas', pas), m.sur('taille', () => peindre(0))];
        recommencer(true); offs.push(() => {});
      },
      sortir() {
        if (!on) return; on = false; offs.forEach((f) => f()); offs = []; if (S) S.detruire(); S = null; fusees = []; tourb = [];
        m.emetteurs('tourbillons', null); m.emetteurs('brasier', null); m.images('geant', null); if (P.r.outil === 'torche') P.regler({ outil: 'souffle' });
      },
      pointeur(type, x, y) { if (!S || P.r.outil !== 'torche') return; if (type === 'bas' || (type === 'bouge' && performance.now() - torche > 150)) bouter(x, y); },
      prend: () => P.r.outil === 'torche',
      vent(v) { if (S) S.regler({ vent: v }); },
      recommencer,
      spectacle() { recommencer(true); },
      embraser() { if (!S) return; if (!S.actif) { E.lever(1); E.nouer(); } if (joue) { t = Math.max(t, 50); Object.assign(fait, { noue: 1, pied: 1, j1: 1, j2: 1, pied2: 1, j3: 1, j4: 1 }); } for (const [x, y] of [[-3.4, 4.4], [3.4, 4.4], [-2, 10], [2, 10]]) allumer(x, y, 1.1, 10, 1.4); embraser(); },
      reg,
      regler(o) { Object.assign(reg, o); recommencer(true); },
      mienne: () => !!lireMienne(),
      EN_MAIN, HABITS,
      get S() { return S; }, get t() { return t; }, get joue() { return joue; }, get effigie() { return E; },
      /* essais : avancer le spectacle jusqu'à t secondes */
      aller(s) { const p = P.enPause(); m.regler({ pause: true }); while (t < s - 0.02) m.avancer(Math.min(1, s - t), 1 / 30); if (!p) m.regler({ pause: false }); return t; },
    };
  }
  API.installer = installer;
  const P = racine.FEU_PAGE; if (!P) return;
  const G = installer(P); P.jeux.geant = G;
  const MENU = racine.MENU;
  if (MENU && MENU.icone) {
    MENU.icone('fe-torche', '<path d="M12 3c2.6 2.6 3.6 4.4 3.6 6.2a3.6 3.6 0 0 1-7.2 0C8.4 7.4 9.4 5.6 12 3z"/><path d="M9 13h6l-2 8h-2z"/>');
    MENU.icone('fe-spectacle', '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>');
    MENU.icone('fe-habit', '<path d="M8 3.5 3.5 7l2 3.5L8 9.5V20h8V9.5l2.5 1L20.5 7 16 3.5a4 4 0 0 1-8 0z"/>');
    MENU.icone('fe-main', '<path d="M8 12V6a1.4 1.4 0 0 1 2.8 0v5M10.8 10V4.5a1.4 1.4 0 0 1 2.8 0V10M13.6 10V5.5a1.4 1.4 0 0 1 2.8 0V13c0 5-2 7.5-5 7.5-3.4 0-4.6-2.6-6.6-6.5a1.4 1.4 0 0 1 2.4-1.400L8 14"/>');
    MENU.icone('fe-homme', '<circle cx="12" cy="6" r="2.4"/><path d="M5 3.5 8 10h8l3-6.500M9 10l1 5-3 6M15 10l-1 5 3 6M10 15h4"/>');
  }
  const outil = (id, nom, dire) => ({ id, nom, icone: 'fe-' + id, type: 'outil', lire: () => P.r.outil === id, ecrire: () => { P.regler({ outil: id }); P.dire(dire || P.OUT[id], 2600); } });
  G.bas = () => {
    const l = [
      { id: 'spectacle', nom: 'Spectacle', icone: 'fe-spectacle', type: 'action', faire: () => { G.spectacle(); P.dire('La nuit tombe sur le sel.', 2600); } },
      { id: 'embraser', nom: 'Embraser', icone: 'fe-essence', type: 'action', faire: () => G.embraser() },
      outil('torche', 'Torche'), outil('souffle', 'Souffler'), outil('eau', 'Eau', 'Eau · vise puis lâche. Autant arroser un volcan à la petite cuillère, mais essaie'), outil('petard', 'Pétard'),
      { id: 'habit', nom: 'Habit', icone: 'fe-habit', type: 'choix', choix: G.HABITS.map(([id, nom]) => ({ id, nom })), lire: () => G.reg.habit, ecrire: (v) => G.regler({ habit: v }), visible: () => !G.reg.mienne },
      { id: 'enmain', nom: 'En main', icone: 'fe-main', type: 'choix', choix: G.EN_MAIN.map(([id, nom]) => ({ id, nom })), lire: () => G.reg.main, ecrire: (v) => G.regler({ main: v }), visible: () => !G.reg.mienne },
      { id: 'effigie', nom: 'Effigie', icone: 'fe-homme', type: 'choix', choix: [{ id: 'geant', nom: 'L’homme de bois' }, { id: 'mienne', nom: 'Ma construction' }], lire: () => (G.reg.mienne ? 'mienne' : 'geant'),
        ecrire: (v) => { if (v === 'mienne' && !G.mienne()) { P.dire('Construis d’abord quelque chose à l’atelier, puis « Au désert ».', 3600); return; } G.regler({ mienne: v === 'mienne' }); } }
    ];
    return l;
  };
})(typeof window !== 'undefined' ? window : globalThis);
