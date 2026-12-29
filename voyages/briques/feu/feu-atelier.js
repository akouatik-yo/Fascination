/* Voyages — briques/feu · l'atelier (scène « atelier ») et la trousse commune aux épreuves : poser, relier, allumer, éteindre, revoir.
   Les gestes (ACTES) sont purs : node les rejoue pour vérifier les épreuves. Unités : mètres, x = 0 au milieu, y vers le haut. */
(function (racine) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const PIECES = [['poutre', 'Poutre'], ['planche', 'Planche'], ['rondin', 'Rondin'], ['panneau', 'Panneau'], ['botte', 'Botte'], ['mur', 'Mur'], ['plaque', 'Plaque'], ['toile', 'Toile'], ['bidon', 'Bidon fermé'], ['bac', 'Bac d’huile'], ['arbre', 'Arbre'], ['touffe', 'Herbe']];
  const DEBOUT = { arbre: 1 };
  const DOUX = { arbre: 1, touffe: 1 };

  /* ───────── les gestes ───────── */
  // une pièce posée se cloue d'elle-même à ce qu'elle croise (au plus deux points)
  function clouer(S, p) {
    if (DOUX[p.type] || p.type === 'bidon' || p.type === 'bac' || p.type === 'botte') return 0;
    const c = p.corps, vus = [];
    for (let i = 0; i <= 16 && vus.length < 4; i++) {
      const w = c.getWorldPoint({ x: p.s0 + p.n * p.dl * i / 16, y: 0 });
      for (const q of S.pieces) {
        if (q === p || DOUX[q.type] || q.type === 'bidon' || q.type === 'bac' || q.type === 'botte') continue;
        const l = q.corps.getLocalPoint({ x: w.x, y: w.y });
        if (Math.abs(l.y) <= q.e / 2 + 0.02 && l.x >= q.s0 - 0.02 && l.x <= q.s0 + q.n * q.dl + 0.02) {
          if (!vus.some((v) => v.q === q)) { vus.push({ q }); const k = 0.04, x = clamp(l.x, q.s0 + k, q.s0 + q.n * q.dl - k), m = q.corps.getWorldPoint({ x, y: 0 }); S.lier(p, q, (w.x + m.x) / 2, (w.y + m.y) / 2); }
          break;
        }
      }
    }
    return vus.length;
  }
  const ACTES = {
    poser(S, a) { const p = S.piece({ type: a.t, mat: a.mat, x: a.x, y: a.y, l: a.l, e: a.e, angle: a.a == null ? (DEBOUT[a.t] ? Math.PI / 2 : 0) : a.a, donnees: a.d, plan: a.plan }); if (a.clou !== false) clouer(S, p); return p; },
    corde(S, a) { const A = S.toucher(a.x, a.y, 0.08), B = S.toucher(a.x2, a.y2, 0.08); if (!A && !B) return null; return S.lier(A, B, a.x, a.y, { type: 'corde', x2: a.x2, y2: a.y2, meche: !!a.meche, longueur: a.longueur }); },
    clou(S, a) { const L = S.pieces.filter((p) => { const l = p.corps.getLocalPoint({ x: a.x, y: a.y }); return Math.abs(l.y) <= p.e / 2 + 0.06 && l.x >= p.s0 - 0.04 && l.x <= p.s0 + p.n * p.dl + 0.04; }); if (L.length >= 2) return S.lier(L[0], L[1], a.x, a.y); if (L.length === 1 && a.y < 0.15) return S.lier(L[0], null, a.x, a.y); return null; },
    oter(S, a) { const p = S.toucher(a.x, a.y, 0.08); if (p) S.oter(p); return p; },
    hache(S, a) { const p = S.toucher(a.x, a.y, 0.08); if (!p) return null; if (DOUX[p.type] || p.n < 3) { S.oter(p); return p; } const l = p.corps.getLocalPoint({ x: a.x, y: a.y }); S.casser(p, Math.round((l.x - p.s0) / p.dl)); return p; },
    allumette(S, a) { return S.allumer(a.x, a.y, 0.12, { duree: 4 }); },
    torche(S, a) { return S.allumer(a.x, a.y, 0.3, { duree: 6, puissance: 1.5 }); },
    seau(S, a) { return S.eau(a.x, a.y, 0.38, 2.5); },
    lance(S, a) { return S.eau(a.x, a.y, 0.2, 0.5); },
    mousse(S, a) { return S.mousse(a.x, a.y, 0.28, 0.35); },
    sable(S, a) { return S.sable(a.x, a.y, 0.28, 0.45); },
    couverture(S, a) { return S.etouffer(a.x, a.y, 0.55, 1); },
  };

  /* ───────── les huit modèles ───────── */
  const barre = (S, x1, y1, x2, y2, o) => S.piece(Object.assign({ type: 'poutre', mat: 'pin', x: (x1 + x2) / 2, y: (y1 + y2) / 2, l: Math.hypot(x2 - x1, y2 - y1), angle: Math.atan2(y2 - y1, x2 - x1) }, o));
  const MODELES = {
    cabane: { nom: 'Cabane', f(S) {
      const m = [-1.1, 0, 1.1].map((x) => barre(S, x, 0, x, 1.57, { e: 0.1, plan: 1 }));
      const h = barre(S, -1.25, 1.56, 1.25, 1.56, { e: 0.1, plan: 2 }); m.forEach((p, i) => S.lier(p, h, (i - 1) * 1.1, 1.52));
      for (const y of [0.45, 1.0]) { const t = barre(S, -1.2, y, 1.2, y, { type: 'planche', e: 0.07, plan: 2 }); m.forEach((p, i) => S.lier(p, t, (i - 1) * 1.1, y)); }
      const a = barre(S, -1.3, 1.6, 0.03, 2.3, { type: 'planche', e: 0.08 }), b = barre(S, 1.3, 1.6, -0.03, 2.3, { type: 'planche', e: 0.08 });
      S.lier(a, h, -1.15, 1.62); S.lier(b, h, 1.15, 1.62); S.lier(a, b, 0, 2.27);
      m.forEach((p, i) => S.lier(p, null, (i - 1) * 1.1, 0.02));
    } },
    palettes: { nom: 'Tour de palettes', f(S) {
      let y = 0;
      for (let k = 0; k < 7; k++) {
        const cales = [-0.5, 0, 0.5].map((x) => S.piece({ type: 'poutre', mat: 'pin', x, y: y + 0.08, l: 0.14, e: 0.16, prof: 0.8 }));
        const t = S.piece({ type: 'planche', mat: 'pin', x: 0, y: y + 0.185, l: 1.2, e: 0.05, prof: 0.8 });
        cales.forEach((c, i) => S.lier(c, t, (i - 1) * 0.5, y + 0.16)); y += 0.215;
      }
    } },
    paille: { nom: 'Château de paille', f(S) {
      const b = (x, y, l) => S.piece({ type: 'botte', mat: 'paille', x, y, l: l || 0.78, e: 0.36 });
      for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) b(x, 0.18);
      for (const x of [-1.6, -0.55, 0.55, 1.6]) b(x, 0.54);
      for (const x of [-1.6, 1.6]) { b(x, 0.9); b(x, 1.26); S.piece({ type: 'botte', mat: 'paille', x, y: 1.6, l: 0.4, e: 0.32 }); }
      b(0, 0.9);
    } },
    pont: { nom: 'Pont de rondins', f(S) {
      for (const x of [-1.8, -0.6, 0.6, 1.8]) { const p = barre(S, x, 0, x, 0.9, { type: 'rondin', e: 0.18 }); S.lier(p, null, x, 0.02); }
      const t = [-1.2, 0, 1.2].map((x) => barre(S, x - 0.62, 0.98, x + 0.62, 0.98, { type: 'rondin', e: 0.16 }));
      S.lier(t[0], t[1], -0.6, 0.98); S.lier(t[1], t[2], 0.6, 0.98);
      for (const x of [-1.8, -0.6, 0.6, 1.8]) { const a = S.toucher(x, 0.8, 0.05), b = S.toucher(x + (x > 0 ? -0.03 : 0.03), 0.98, 0.05); if (a && b && a !== b) S.lier(a, b, x, 0.9); }
      for (const [x1, x2] of [[-1.8, -0.6], [0.6, 1.8]]) { const d = barre(S, x1, 0.12, x2, 0.86, { type: 'planche', e: 0.06, plan: 2 }); S.lier(d, S.toucher(x1, 0.3, 0.1), x1 + 0.02, 0.14); S.lier(d, S.toucher(x2, 0.7, 0.1), x2 - 0.02, 0.84); }
    } },
    maison: { nom: 'Maison à étages', f(S) {
      const X = [-1.5, 0, 1.5];
      let dessous = null;
      for (let e = 0; e < 2; e++) {
        const y0 = e * 1.25, m = X.map((x) => barre(S, x, y0 + (e ? 0.06 : 0), x, y0 + 1.14, { e: 0.1, plan: 1 }));
        const s = barre(S, -1.7, y0 + 1.2, 1.7, y0 + 1.2, { type: 'planche', e: 0.11, plan: 2 });
        m.forEach((p, i) => { S.lier(p, s, X[i], y0 + 1.14); S.lier(p, dessous, X[i], y0 + 0.07); });
        for (const x of [-0.75, 0.75]) { const c = barre(S, x - 0.8, y0 + 0.62, x + 0.8, y0 + 0.62, { type: 'planche', e: 0.06, plan: 0 }); S.lier(c, m[x < 0 ? 0 : 1], x - 0.75, y0 + 0.62); S.lier(c, m[x < 0 ? 1 : 2], x + 0.75, y0 + 0.62); }
        dessous = s;
      }
      const a = barre(S, -1.75, 2.55, 0.03, 3.4, { type: 'planche', e: 0.09 }), b = barre(S, 1.75, 2.55, -0.03, 3.4, { type: 'planche', e: 0.09 });
      S.lier(a, dessous, -1.6, 2.53); S.lier(b, dessous, 1.6, 2.53); S.lier(a, b, 0, 3.37);
    } },
    pyramide: { nom: 'Pyramide', f(S) {
      let y = 0;
      for (let k = 0; k < 6; k++) {
        const w = 2.6 - k * 0.42, t = S.piece({ type: 'planche', mat: 'pin', x: 0, y: y + 0.3, l: w, e: 0.07 });
        for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) { const c = S.piece({ type: 'poutre', mat: 'pin', x, y: y + 0.135, l: 0.27, e: 0.12, angle: Math.PI / 2 }); S.lier(c, t, x, y + 0.27); }
        y += 0.335;
      }
    } },
    moulin: { nom: 'Moulin', f(S) {
      const a = barre(S, -0.85, 0, -0.42, 2.3, { e: 0.12 }), b = barre(S, 0.85, 0, 0.42, 2.3, { e: 0.12 });
      for (const [y, w] of [[0.7, 0.72], [1.45, 0.58], [2.3, 0.46]]) { const t = barre(S, -w - 0.08, y, w + 0.08, y, { e: 0.09, plan: 1 }); S.lier(a, t, -w, y); S.lier(b, t, w, y); }
      S.lier(a, null, -0.85, 0.02); S.lier(b, null, 0.85, 0.02);
      const moyeu = barre(S, 0, 2.22, 0, 2.88, { e: 0.14 }); S.lier(moyeu, S.toucher(0.3, 2.3, 0.1), 0, 2.32);
      for (let k = 0; k < 4; k++) {
        const an = k * Math.PI / 2 + 0.6, c = Math.cos(an), s = Math.sin(an);
        const v = barre(S, -c * 0.1, 2.72 - s * 0.1, c * 1.35, 2.72 + s * 1.35, { type: 'planche', e: 0.06, plan: 2 }); S.lier(v, moyeu, 0, 2.72);
        const t = S.piece({ type: 'toile', mat: 'tissu', x: c * 0.85 - s * 0.16, y: 2.72 + s * 0.85 + c * 0.16, l: 0.9, e: 0.3, angle: an, plan: 3 }); S.lier(t, v, c * 0.85, 2.72 + s * 0.85);
      }
    } },
    spirale: { nom: 'Bûcher en spirale', f(S) {
      const axe = barre(S, 0, 0, 0, 2.9, { type: 'rondin', e: 0.16 }); S.lier(axe, null, 0, 0.03);
      for (let k = 0; k < 14; k++) { const y = 0.18 + k * 0.2, l = 1.9 - k * 0.11, a = Math.sin(k * 1.15) * 0.42; const p = S.piece({ type: 'rondin', mat: k % 3 ? 'pin' : 'chene', x: Math.cos(k * 1.15) * 0.12, y, l, e: 0.11, angle: a, plan: k % 2 }); S.lier(p, axe, 0, y + Math.tan(a) * -Math.cos(k * 1.15) * 0.12); }
    } },
  };

  const API = { ACTES, MODELES, PIECES, clouer, barre };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  racine.FEU_ATELIER = API;
  const P = racine.FEU_PAGE; if (!racine.document || !P) return;

  /* ═════════════════════════ la scène et la trousse (atelier et épreuves) ═════════════════════════ */
  const m = P.m;
  const src = (n) => (window.FEU_IMAGES2 && window.FEU_IMAGES2[n]) || 'images/' + n + '.webp';
  const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const rond = (c0, c1) => toile(48, 48, (g) => { const q = g.createRadialGradient(20, 18, 2, 24, 24, 23); q.addColorStop(0, c0); q.addColorStop(0.75, c1); q.addColorStop(1, c1.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(0, 0, 48, 48); });
  m.image('j-eau', rond('rgba(235,248,255,.95)', 'rgba(140,190,235,.75)'));
  m.image('j-mousse', rond('rgba(255,255,255,1)', 'rgba(214,224,232,.93)'));
  m.image('j-sable', rond('rgba(226,200,146,1)', 'rgba(152,122,76,.92)'));
  m.image('j-cadre', toile(128, 64, (g) => { g.strokeStyle = '#ffd27a'; g.lineWidth = 5; g.setLineDash([12, 7]); g.strokeRect(3, 3, 122, 58); }));
  m.image('j-point', rond('rgba(255,236,190,1)', 'rgba(255,190,90,.8)'));
  m.image('j-riviere', toile(256, 32, (g) => { const q = g.createLinearGradient(0, 0, 0, 32); q.addColorStop(0, 'rgba(120,170,220,.85)'); q.addColorStop(1, 'rgba(20,45,80,.9)'); g.fillStyle = q; g.beginPath(); g.ellipse(128, 18, 127, 13, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(220,240,255,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 22; i++) { const x = 20 + Math.random() * 216, y = 9 + Math.random() * 18; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.stroke(); } }));
  const clairiere = new Image();
  clairiere.onload = () => { for (const s of ['atelier', 'epreuves']) m.decor(s, { image: clairiere, ligne: 0.76, sol: 0.8, clarte: 6, ambiance: 0.75, couleurAmbiante: [0.85, 0.82, 1] }); };
  clairiere.src = src('clairiere');

  const info = document.createElement('div'); info.id = 'jeuInfo'; info.hidden = true; document.body.appendChild(info);
  const style = document.createElement('style');
  style.textContent = `#jeuInfo{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);max-width:min(520px,calc(100vw - 150px));padding:7px 14px;border-radius:14px;background:rgba(16,11,9,.78);border:1px solid var(--bord);font:500 13px/1.35 var(--sans);text-align:center;pointer-events:none;z-index:1}
  #jeuInfo b{display:block;font:italic 15px var(--serif);font-weight:400} #jeuInfo span{opacity:.82} #jeuInfo:empty{display:none}
  @media (orientation:portrait){#jeuInfo{top:78px;max-width:calc(100vw - 24px)}}
  .fe-vignettes{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
  .mn .fe-vign{display:flex;flex-direction:column;gap:4px;align-items:center;padding:6px;border:1px solid rgba(244,234,223,.14);border-radius:12px;background:rgba(244,234,223,.05);color:inherit;font:500 12.5px var(--sans);cursor:pointer;min-height:48px}
  .fe-vign canvas{width:100%;height:auto;border-radius:8px;background:#20263c}`;
  document.head.appendChild(style);

  /* la trousse : le doigt, les outils, les gouttes et les poudres qu'on voit */
  function trousse(ctx) {
    let grains = [], doigt = null, cad = 0;
    const liste = [];
    const S = () => ctx.S();
    function grain(img, x, y, vx, vy, taille, vie, g) { if (grains.length < 110) grains.push({ img, x, y, vx, vy, w: taille, vie, t: 0, g: g == null ? 9.81 : g }); }
    const alea = (a) => (Math.random() - 0.5) * a;
    function effet(nom, x, y) {
      if (nom === 'seau') { for (let i = 0; i < 26; i++) grain('j-eau', x + alea(0.45), y + 0.45 + alea(0.3), alea(1.2), -1.5 - Math.random() * 2, 0.07 + Math.random() * 0.06, 0.55); P.son && P.son.evenement('eau'); }
      else if (nom === 'mousse') { for (let i = 0; i < 4; i++) grain('j-mousse', x + alea(0.42), y + alea(0.3), alea(0.2), alea(0.1), 0.12 + Math.random() * 0.14, 2.6, 0.25); P.son && P.son.evenement('pschit', 0.2); }
      else if (nom === 'sable') { for (let i = 0; i < 9; i++) grain('j-sable', x + alea(0.3), y + 0.35 + alea(0.2), alea(0.6), -0.8, 0.045 + Math.random() * 0.04, 0.8); P.son && P.son.evenement('sable'); }
    }
    // la lance : un jet depuis le bas, du côté le plus proche, qui retombe là où l'on vise
    function jet(x, y) {
      const s = x > 0 ? 1 : -1, x0 = s * 3.6, y0 = 0.9, T = clamp(Math.abs(x - x0) / 5.5, 0.25, 0.8), vx = (x - x0) / T, vy = (y - y0) / T + 4.905 * T;
      for (let i = 0; i < 6; i++) { const d = Math.random() * 0.04; grain('j-eau', x0 + vx * d + alea(0.04), y0 + vy * d + alea(0.04), vx + alea(0.3), vy + alea(0.3), 0.06 + Math.random() * 0.04, T + 0.05 - d); }
    }
    function dire(outil, a) { if (ctx.acte) ctx.acte(outil, a); }
    function appliquer(type) {
      const d = doigt, o = d.outil, a = { x: d.x, y: Math.max(0.02, d.y) };
      if (o === 'allumette') { if (type === 'bas') { dire(o, a); P.son && P.son.evenement('meche'); } }
      else if (o === 'torche') { if (type === 'bas' || cad > 0.35) { cad = 0; dire(o, a); } }
      else if (o === 'seau') { if (type === 'bas') { effet('seau', a.x, a.y); dire(o, a); } }
      else if (o === 'lance') { if (cad > (ctx.cadence || 0.16)) { cad = 0; jet(a.x, a.y); dire(o, a); } }
      else if (o === 'mousse' || o === 'sable') { if (type === 'bas' || cad > 0.14) { cad = 0; effet(o, a.x, a.y); dire(o, a); } }
      else if (o === 'couverture') { if (type === 'bas' || cad > 0.2) { cad = 0; dire(o, a); } }
      else if (o === 'pioche') { if (type === 'bas') { P.son && P.son.evenement('eclat'); dire('hache', a); } }
    }
    function pointeur(type, X, Y) {
      if (!S()) return;
      const [x, y] = S().versMonde(X, Y), o = P.r.outil;
      if (type === 'bas') { doigt = { outil: o, x, y, x0: x, y0: y }; cad = 0; if (ctx.construire && ctx.construire(type, doigt)) return; appliquer('bas'); }
      else if (doigt && type === 'bouge') { doigt.x = x; doigt.y = y; if (ctx.construire && ctx.construire(type, doigt)) return; if (doigt.outil === 'allumette' || doigt.outil === 'seau' || doigt.outil === 'pioche') return; }
      else if (doigt) { doigt.x = x; doigt.y = y; if (ctx.construire) ctx.construire(type, doigt); doigt = null; }
    }
    function pas(dt) {
      cad += dt;
      if (doigt && (doigt.outil === 'lance' || doigt.outil === 'torche' || doigt.outil === 'mousse' || doigt.outil === 'sable' || doigt.outil === 'couverture')) appliquer('tenu');
      for (let i = grains.length - 1; i >= 0; i--) { const g = grains[i]; g.t += dt; g.vy -= g.g * dt; g.x += g.vx * dt; g.y += g.vy * dt; if (g.y < 0.02) { g.y = 0.02; g.vx = g.vy = 0; } if (g.t > g.vie) grains.splice(i, 1); }
    }
    function peindre(plus) {
      if (!S()) return;
      const v = m.vue, M = S().versEcran(1, 0)[0] - S().versEcran(0, 0)[0]; liste.length = 0;
      if (plus) plus(liste, M, v);
      for (const g of grains) { const s = S().versEcran(g.x, g.y), w = g.w * M; liste.push({ image: g.img, x: s[0], y: s[1], w, h: w, devant: 0.85, dessus: true, opacite: clamp((g.vie - g.t) / (g.vie * 0.3), 0, 1) }); }
      if (doigt && doigt.outil === 'couverture' && window.FEU_OBJETS) { if (!m.aImage('j-couverture') && P.tiroir) m.image('j-couverture', P.tiroir.vignette.couverture()); const s = S().versEcran(doigt.x, doigt.y); liste.push({ image: 'j-couverture', x: s[0], y: s[1], w: 1.3 * M, h: 0.6 * M, devant: 0.9, dessus: true }); }
      m.images('jeu', liste);
    }
    return { pointeur, pas, peindre, effet, lacher() { doigt = null; }, vider() { grains = []; doigt = null; m.images('jeu', null); }, get doigt() { return doigt; } };
  }
  // l'écran étroit (téléphone debout) : on recule pour voir toute la largeur de la construction
  function cadrer(S) { const v = m.vue, large = v.W / v.metre; S.cadrer(large < 7 ? { x: v.W / 2, y: v.sol, metre: v.W / 7 } : null); }
  // les choses du tiroir qui brûlent mettent aussi le feu aux pièces
  let tic = 0;
  function objetsChauds(S, dt) {
    if (!P.tiroir || !S.pieces.length || (tic += dt) < 0.4) return; tic = 0;
    for (const o of P.tiroir.objets) if (!o.vol && m.temperature(o.x, o.y - o.h * 0.4) > 520) { const [x, y] = S.versMonde(o.x, o.y); S.allumer(x, Math.max(0.05, y), 0.14, { duree: 0.5, puissance: 0.7 }); }
  }
  API.trousse = trousse; API.cadrer = cadrer; API.info = (h) => { info.hidden = !h; info.innerHTML = h || ''; };

  /* une vignette dessinée d'après la sauvegarde (quelques traits par pièce) */
  const COUL = { pin: '#c99152', chene: '#8a5f3c', contreplaque: '#d8bd93', paille: '#d2b450', carton: '#a77a4c', tissu: '#c9b98e', corde: '#a88a5c', plastique: '#5a8cc4', mouille: '#8c7a68', herbe: '#b3a24c', feuillage: '#3f6b41', feuillu: '#5d8a3c', brique: '#a35342', pierre: '#8e9092', platre: '#e6e4df', acier: '#9aa3ad', laine: '#c4b650' };
  function vignette(O) {
    return toile(260, 170, (g) => {
      const k = 44 * 5 / (O.h || 5);
      g.translate(130, 158); g.strokeStyle = '#4a4036'; g.lineWidth = 2; g.beginPath(); g.moveTo(-130, 1); g.lineTo(130, 1); g.stroke(); g.lineCap = 'round';
      for (const [type, mat, x, y, l, e, a] of O.p) { g.strokeStyle = COUL[mat] || '#999'; g.lineWidth = Math.max(1.5, Math.min(e, 0.5) * k * (type === 'arbre' ? 1.4 : 1)); const c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2; g.beginPath(); g.moveTo((x - c) * k, -(y - s) * k); g.lineTo((x + c) * k, -(y + s) * k); g.stroke(); }
      g.lineWidth = 1.5; g.strokeStyle = '#d8c090'; for (const c of O.c || []) { g.beginPath(); g.moveTo(c[2] * k, -c[3] * k); g.lineTo(c[4] * k, -c[5] * k); g.stroke(); }
    });
  }
  API.vignette = vignette;

  /* ───────── l'atelier ───────── */
  const CLE = 'voyages-feu-constructions';
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || '[]') || []; } catch (e) { return []; } };
  const ecrire = (l) => { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { P.dire('Impossible de garder : la mémoire de l’appareil est pleine.', 3000); } };
  const MOYENS_CONSTRUIRE = ['poser', 'main', 'corde', 'clou', 'effacer'], FEUX = ['allumette', 'torche'], EAUX = ['seau', 'lance', 'mousse', 'sable', 'couverture', 'pioche'];
  Object.assign(P.OUT, {
    poser: 'Poser · touche pour placer la pièce choisie, glisse pour l’ajuster', main: 'Main · prends une pièce et déplace-la', corde: 'Corde · tire d’un point à un autre (elle brûle)', clou: 'Clou · touche là où deux pièces se croisent', effacer: 'Effacer · touche une pièce',
    allumette: 'Allumette · petite flamme, là où tu touches', torche: 'Torche · tiens-la sur ce que tu veux embraser', seau: 'Seau · deux litres et demi d’un coup', lance: 'Lance · jet continu, tant que le doigt reste', mousse: 'Mousse · elle tient, isole et fond', sable: 'Sable · il étouffe', couverture: 'Couverture · tiens-la sur le feu pour le priver d’air', pioche: 'Pioche · coupe une pièce ou ôte un arbre',
  });
  let S = null, on = false, offs = [], avant = null, actes = [], rejeu = null, sel = null, histo = [], litres = 0, choix = { t: 'poutre', mat: 'pin' }, aimant = true, meche = false, humidite = 0, thermique = false, cordeDe = null, rejouer = 0;
  const kit = trousse({ S: () => S, acte, construire });
  const grille = (v) => (aimant ? Math.round(v * 10) / 10 : v);
  function nouveau() { if (S) S.detruire(); S = window.FEU_STRUCT.creer(m, { graine: 7, vent: P.r.tirage, humidite, oxygene: P.r.oxygene }); if (thermique) S.thermique(true); cadrer(S); S.sur('boule', () => P.dire('L’eau sur l’huile en feu : elle devient vapeur d’un coup et emporte l’huile avec elle.', 4200)); S.sur('explosion', () => P.dire('Un récipient fermé ne prévient pas longtemps.', 3200)); S.sur('plie', () => P.dire('L’acier ne brûle pas : il mollit, puis il plie.', 3200)); S.sur('casse', (c) => { if (c.pourquoi === 'brule') P.son && P.son.evenement('eclat'); }); sel = null; }
  const etatJson = () => JSON.stringify(S.sauver());
  function noter() { if (!S.actif) { histo.push(etatJson()); if (histo.length > 30) histo.shift(); } }
  function charger(j) { nouveau(); m.vider(); if (j) S.charger(j); avant = null; actes = []; rejeu = null; litres = 0; montrer(); }
  function acte(nom, a) {
    if (rejeu) return;
    if (!S.actif && (FEUX.includes(nom))) { avant = etatJson(); actes = []; }
    if (nom === 'hache' && !S.actif) noter();
    if (S.actif || FEUX.includes(nom)) actes.push([+S.temps.toFixed(3), nom, a]);
    ACTES[nom](S, a);
    if (nom === 'seau') litres += 2.5; else if (nom === 'lance') litres += 0.5;
    montrer(); P.menu && P.menu.rafraichir();
  }
  // les gestes de construction (rend vrai quand le geste est pris)
  function construire(type, d) {
    const o = d.outil; if (!MOYENS_CONSTRUIRE.includes(o)) return false;
    if (S.actif) { if (type === 'bas') P.dire('Ça brûle : « Reconstruire » pour reprendre l’établi.', 2600); return true; }
    if (type === 'bas') {
      const p = S.toucher(d.x, d.y, 0.1);
      if (o === 'effacer') { if (p) { noter(); S.oter(p); sel = null; } else { const j = S.cordes[S.cordes.length - 1]; if (j) { noter(); S.delier(j); } } }
      else if (o === 'clou') { noter(); if (!ACTES.clou(S, { x: d.x, y: d.y })) { histo.pop(); P.dire('Un clou tient deux pièces : touche leur croisement.', 2200); } else P.son && P.son.evenement('tic'); }
      else if (o === 'corde') cordeDe = { x: grille(d.x), y: Math.max(0.02, grille(d.y)) };
      else if (p) { noter(); sel = p; d.p = p; const c = p.corps.getPosition(), l = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl / 2, y: 0 }); d.dx = l.x - d.x; d.dy = l.y - d.y; d.lx = l.x - c.x; d.ly = l.y - c.y; }
      else if (o === 'poser') { if (S.pieces.length >= 150) { P.dire('L’établi est plein : cent cinquante pièces.', 2400); return true; } noter(); const q = ACTES.poser(S, { t: choix.t, mat: choix.mat, x: grille(d.x), y: Math.max(0.05, grille(d.y)), clou: false }); sel = q; d.p = q; d.neuve = true; d.dx = d.dy = d.lx = d.ly = 0; P.son && P.son.evenement('floc'); }
      else sel = null;
      montrer();
    } else if (type === 'bouge') {
      if (d.p && !d.p.mort && (d.bouge || Math.hypot(d.x - d.x0, d.y - d.y0) > 0.07)) { d.bouge = true; deplacer(d.p, grille(d.x + d.dx) - d.lx, Math.max(0.03, grille(d.y + d.dy) - d.ly)); }
      else if (o === 'corde' && cordeDe) cordeDe.x2 = d.x, cordeDe.y2 = d.y;
    } else {
      if (o === 'corde' && cordeDe) { const x2 = grille(d.x), y2 = Math.max(0.02, grille(d.y)); if (Math.hypot(x2 - cordeDe.x, y2 - cordeDe.y) > 0.2) { noter(); if (!ACTES.corde(S, { x: cordeDe.x, y: cordeDe.y, x2, y2, meche })) { histo.pop(); P.dire('Une corde s’attache au moins à une pièce.', 2200); } } cordeDe = null; }
      else if (d.p && !d.p.mort && (d.neuve || d.bouge)) { detacher(d.p); clouer(S, d.p); }
      P.menu && P.menu.rafraichir(); montrer();
    }
    return true;
  }
  const detacher = (p) => { for (const j of S.joints.slice()) if (j.a === p || j.b === p) S.delier(j); };
  function deplacer(p, x, y, a) { detacher(p); S.placer(p, x, y, a); }
  // tourner, allonger, dupliquer : la pièce est reposée neuve au même endroit
  function refaire(o) {
    if (!sel || sel.mort || S.actif) return;
    noter(); const p = sel, c = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl / 2, y: 0 }), a = { t: p.type, mat: p.mat, x: c.x, y: c.y, l: p.L, e: p.e, a: p.corps.getAngle(), d: p.donnees };
    Object.assign(a, o(a)); if (!o.copie) { S.oter(p); } sel = ACTES.poser(S, a); P.menu && P.menu.rafraichir();
  }
  const tourner = (sens) => refaire((a) => ({ a: a.a + sens * Math.PI / 12 }));
  const allonger = (k) => refaire((a) => ({ l: clamp(a.l + k * 0.2, 0.2, 3.6) }));
  function dupliquer() { if (!sel || sel.mort || S.actif) return; const f = (a) => ({ x: a.x + 0.3, y: a.y + 0.15 }); f.copie = true; const g = (a) => f(a); g.copie = true; refaire(g); }
  function effacer() { if (sel && !sel.mort && !S.actif) { noter(); S.oter(sel); sel = null; P.menu && P.menu.rafraichir(); } }
  function annuler() { const j = histo.pop(); if (j == null) { P.dire('Rien à annuler.', 1600); return; } charger(j); }
  function reconstruire() { if (avant) charger(avant); else charger(etatJson()); P.dire('Comme avant l’allumette.', 1800); }
  function revoir(vitesse) {
    if (!avant || !actes.length) { P.dire('Allume d’abord quelque chose.', 2200); return; }
    const j = avant, l = actes.slice(); charger(j); avant = j; actes = l; rejeu = { i: 0 }; rejouer = vitesse; S.demarrer(); P.regler({ vitesse }); P.dire(vitesse < 1 ? 'Au ralenti : regarde par où le feu passe.' : vitesse > 1 ? 'En accéléré.' : 'La même combustion, à l’identique.', 2600); montrer();
  }
  function modele(id) {
    nouveau(); MODELES[id].f(S); const j = etatJson(); histo = []; charger(j); P.dire(MODELES[id].nom + ' · à toi d’allumer.', 2200);
  }
  function garder() {
    if (!S.pieces.length) { P.dire('Rien à garder : l’établi est vide.', 2000); return; }
    const l = lire(); l.unshift({ j: avant && S.actif ? avant : etatJson(), d: Date.now() }); ecrire(l.slice(0, 12)); P.dire('Construction gardée.', 1800);
  }
  function auDesert() {
    if (!S.pieces.length) { P.dire('Construis d’abord quelque chose.', 2000); return; }
    try { localStorage.setItem(window.FEU_GEANT.CLE_MIENNE, avant && S.actif ? avant : etatJson()); } catch (e) { return; }
    P.jeux.geant.reg.mienne = true; P.regler({ scene: 'geant' }); P.dire('Ta construction, vingt-six mètres de haut, devant tout le monde.', 3600);
  }
  function montrer() {
    if (!on) return;
    const e = S.etat();
    let t = '';
    if (rejeu) t = '<b>Revoir</b><span>×' + String(rejouer).replace('.', ',') + '</span>';
    else if (S.actif) t = litres ? '<span>Eau versée : ' + litres.toFixed(0) + ' l</span>' : '';
    else if (!e.pieces) t = '<b>L’établi est vide</b><span>Pose une pièce, ou prends un modèle dans « Modèles ».</span>';
    API.info(t);
  }
  let dernier = 0;
  function pas(dt) {
    if (!S) return;
    if (rejeu) { while (rejeu.i < actes.length && actes[rejeu.i][0] <= S.temps + 1e-4) { const [, nom, a] = actes[rejeu.i++]; if (nom === 'seau' || nom === 'mousse' || nom === 'sable') kit.effet(nom, a.x, a.y); ACTES[nom](S, a); } }
    kit.pas(dt); objetsChauds(S, dt);
    if ((dernier += dt) > 0.6) { dernier = 0; montrer(); }
    peindre();
  }
  function peindre() {
    kit.peindre((l, M) => {
      if (sel && !sel.mort && !S.actif) { const p = sel, c = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl / 2, y: 0 }), s = S.versEcran(c.x, c.y); l.push({ image: 'j-cadre', x: s[0], y: s[1], w: p.n * p.dl * M + 12, h: Math.max(p.e, 0.06) * M + 14, angle: -p.corps.getAngle(), devant: 1, dessus: true, braise: 0.45 }); }
      if (cordeDe && cordeDe.x2 != null) for (let i = 0; i <= 12; i++) { const s = S.versEcran(cordeDe.x + (cordeDe.x2 - cordeDe.x) * i / 12, cordeDe.y + (cordeDe.y2 - cordeDe.y) * i / 12); l.push({ image: 'j-point', x: s[0], y: s[1], w: 7, h: 7, devant: 1, dessus: true, braise: 0.4 }); }
    });
  }
  let memoire = null;
  const jeu = {
    entrer() {
      if (on) return; on = true; thermique = false; P.r.outil = 'poser';
      offs = [m.sur('pas', pas), m.sur('taille', () => { cadrer(S); })];
      nouveau(); histo = [];
      if (memoire) charger(memoire); else { MODELES.cabane.f(S); charger(etatJson()); }
      montrer(); P.regler({ vitesse: 1 });
    },
    sortir() {
      if (!on) return; on = false; memoire = avant && S.actif ? avant : etatJson(); offs.forEach((f) => f()); offs = []; S.detruire(); S = null; kit.vider(); API.info(null); P.regler({ vitesse: 1, outil: 'souffle' });
    },
    pointeur: (t, x, y) => { kit.pointeur(t, x, y); if (m.etat.pause) { peindre(); m.regler({ pause: true }); } },
    prend: () => MOYENS_CONSTRUIRE.concat(FEUX, EAUX).includes(P.r.outil),
    vent(v) { if (S) S.regler({ vent: v }); }, oxygene(v) { if (S) S.regler({ oxygene: v }); },
    humidite: { lire: () => humidite, ecrire(v) { humidite = v; if (S && !S.actif) charger(avecHumidite(etatJson())); } },
    thermique: { lire: () => thermique, ecrire() { thermique = !thermique; if (S) S.thermique(thermique); P.menu.rafraichir(); } },
    get S() { return S; }, modele, charger, revoir, reconstruire, annuler, garder, auDesert, tourner, allonger, dupliquer, effacer, choix, acte,
    get sel() { return sel; }, set sel(p) { sel = p; },
  };
  // l'humidité change : les pièces brûlables sont reposées avec leur nouvelle part d'eau
  function avecHumidite(j) { const O = JSON.parse(j); for (const p of O.p) { const s = p[7] || (p[7] = {}); s.h = humidite; if (!humidite) delete s.h; if (!Object.keys(s).length) p.length = 7; } return JSON.stringify(O); }
  P.jeux.atelier = jeu;

  /* ───────── le menu ───────── */
  const MENU = window.MENU; if (!MENU) return;
  const ic = (n, d) => MENU.icone('fe-' + n, d);
  ic('poser', '<rect x="3" y="14" width="18" height="5" rx="1"/><path d="M12 3v7M8.5 6.5h7"/>');
  ic('main', '<path d="M8 12V6a1.4 1.4 0 0 1 2.8 0v5M10.8 10V4.5a1.4 1.4 0 0 1 2.8 0V10M13.6 10V5.5a1.4 1.4 0 0 1 2.8 0V13c0 5-2 7.5-5 7.5-3.4 0-4.6-2.6-6.6-6.5a1.4 1.4 0 0 1 2.4-1.4L8 14"/>');
  ic('corde', '<path d="M4 4c8 0 0 16 8 16s0-16 8-16"/>');
  ic('clou', '<path d="M8 4h8M12 4v13l-1.2 3.5L12 17"/>');
  ic('effacer', '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13"/>');
  ic('allumette', '<path d="M5 20 15 9"/><path d="M16.5 3c2 2 2.6 3.4 2.6 4.6a2.8 2.8 0 0 1-5.6 0c0-1.4 1.2-2.6 3-4.6z"/>');
  if (!P.jeux.geant) ic('torche', '<path d="M12 3c2.6 2.6 3.6 4.4 3.6 6.2a3.6 3.6 0 0 1-7.2 0C8.4 7.4 9.4 5.6 12 3z"/><path d="M9 13h6l-2 8h-2z"/>');
  ic('seau', '<path d="M5 9h14l-2 11H7z"/><path d="M5 9c0-6 14-6 14 0"/>');
  ic('lance', '<path d="M3 20l7-7M9 11l4 4 4-4-4-4z"/><path d="M17 6c2-2 3-2 4-2M18 9c2 0 3 .5 3 1.500M15 4c0-1 .5-2 1.500-2"/>');
  ic('mousse', '<circle cx="8" cy="14" r="4"/><circle cx="15" cy="10" r="4.5"/><circle cx="16" cy="17" r="3"/>');
  ic('sable', '<path d="M3 20c3-1 5-9 9-9s6 8 9 9z"/><path d="M11 4v.5M13 6v.5M10 8v.5"/>');
  ic('couverture', '<path d="M4 6c4-2 12-2 16 0l-1 12c-4-2-10 2-14 0z"/><path d="M5 11c5-1.500 9 1.500 14 0"/>');
  ic('pioche', '<path d="M4 8c5-5 11-5 16 0-5-2-11-2-16 0z"/><path d="M12 5.500 9 21"/>');
  ic('piece', '<path d="M3 9l12-5 6 4-12 6z"/><path d="M3 9v4l6 5 12-6V8M9 14v4"/>');
  ic('matiere', '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.500"/>');
  ic('tourner', '<path d="M19 12a7 7 0 1 1-2.5-5.400M17 3v4h-4"/>');
  ic('dupliquer', '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M4 16V4h12"/>');
  ic('thermique', '<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v8"/>');
  ic('revoir', '<path d="M5 5v5h5"/><path d="M5.500 10a7 7 0 1 1-.5 4"/><path d="M11 9.500v5l4-2.500z"/>');
  ic('modeles', '<path d="M4 20V11l8-7 8 7v9M4 20h16M9 20v-6h6v6"/>');
  const outil = (id, nom) => ({ id, nom, icone: 'fe-' + id, type: 'outil', lire: () => P.r.outil === id, ecrire: () => { P.regler({ outil: id }); P.dire(P.OUT[id], 2400); fermer(); } });
  const fermer = () => setTimeout(() => { const c = document.querySelector('.mn-bulle .mn-croix'); if (c) c.click(); }, 0);
  const action = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const groupe = (id, nom, icone, ids, elements) => ({ id, nom, icone, type: 'groupe', elements, actif: () => ids.includes(P.r.outil) });
  const feux = () => [outil('allumette', 'Allumette'), outil('torche', 'Torche'), outil('essence', 'Essence'), outil('petard', 'Pétard'), outil('comete', 'Comète'), outil('lycopode', 'Lycopode'),
    { id: 'lancer', nom: 'Le tiroir', icone: 'fe-lancer', type: 'outil', lire: () => P.r.outil === 'lancer', ecrire: () => { P.regler({ outil: 'lancer' }); P.tiroirOuvrir && P.tiroirOuvrir(); } }];
  API.outil = outil; API.action = action; API.groupe = groupe;
  jeu.bas = () => [
    { id: 'piece', nom: 'Pièce', icone: 'fe-piece', type: 'choix', choix: PIECES.map(([id, nom]) => ({ id, nom })), lire: () => choix.t,
      ecrire: (v) => { choix.t = v; const T = window.FEU_STRUCT.TYPES[v]; choix.mat = T.mat; P.regler({ outil: 'poser' }); P.dire(T.nom + ' de ' + window.FEU_STRUCT.MAT[T.mat].nom + ' · touche pour la poser', 2200); } },
    { id: 'matiere', nom: 'Matière', icone: 'fe-matiere', type: 'choix', choix: Object.entries(window.FEU_STRUCT.MAT).filter(([k]) => k !== 'corde').map(([id, x]) => ({ id, nom: x.nom[0].toUpperCase() + x.nom.slice(1) })), lire: () => choix.mat,
      ecrire: (v) => { choix.mat = v; if (sel && !sel.mort && !S.actif) refaire(() => ({ mat: v })); else P.regler({ outil: 'poser' }); } },
    groupe('construire', 'Construire', 'fe-poser', MOYENS_CONSTRUIRE, [outil('poser', 'Poser'), outil('main', 'Main'), outil('corde', 'Corde'), outil('clou', 'Clou'), outil('effacer', 'Effacer'),
      { id: 'meche', nom: 'Mèche lente', icone: 'fe-corde', type: 'bascule', lire: () => meche, ecrire: () => { meche = !meche; } },
      { id: 'aimant', nom: 'Grille', icone: 'fe-piece', type: 'bascule', lire: () => aimant, ecrire: () => { aimant = !aimant; } },
      action('tourner', 'Tourner', 'fe-tourner', () => tourner(1)), action('plus', 'Allonger', 'plus', () => allonger(1)), action('moins', 'Raccourcir', 'fe-pioche', () => allonger(-1)), action('dupliquer', 'Dupliquer', 'fe-dupliquer', dupliquer),
      action('vider', 'Tout ôter', 'fe-effacer', () => { noter(); charger(null); })]),
    action('annuler', 'Annuler', 'annuler', annuler),
    groupe('allumer', 'Allumer', 'fe-allumette', FEUX.concat(['essence', 'petard', 'comete', 'lycopode', 'lancer']), feux()),
    groupe('eteindre', 'Éteindre', 'fe-seau', EAUX.concat(['souffle', 'eau']), [outil('seau', 'Seau'), outil('lance', 'Lance'), outil('mousse', 'Mousse'), outil('sable', 'Sable'), outil('couverture', 'Couverture'), outil('pioche', 'Pioche'), outil('souffle', 'Souffler')]),
    { id: 'revoir', nom: 'Revoir', icone: 'fe-revoir', type: 'groupe', elements: [action('reconstruire', 'Reconstruire', 'recommencer', reconstruire), action('ralenti', 'Au ralenti', 'fe-revoir', () => revoir(0.3)), action('pareil', 'Revoir', 'fe-revoir', () => revoir(1)), action('accelere', 'En accéléré', 'fe-revoir', () => revoir(3))] },
    jeu.sel && !jeu.sel.mort && S && !S.actif ? action('pivoter', 'Tourner', 'fe-tourner', () => tourner(1)) : null,
  ].filter(Boolean);

  /* la manette des ateliers, pour poser précisément au doigt */
  if (window.MANETTE && MANETTE.atelier) MANETTE.atelier({
    id: 'feu', nom: 'L’atelier du feu', actif: () => on && !!S && !S.actif,
    choisie: () => { if (!sel || sel.mort) return null; const c = sel.corps.getPosition(); return { id: sel.id, nom: sel.T.nom, x: c.x, y: c.y, z: 0 }; },
    axes: { gd: true, hb: true, rot: 'z', taille: [0.2, 3.6] }, pas: { move: 0.1, fin: 0.02, rot: 15, taille: 0.2 }, vitesse: 1.2,
    bouger: (d) => {
      if (!sel || sel.mort || S.actif) return false;
      if (d.taille) { allonger(Math.sign(d.taille)); return true; }
      const c = sel.corps.getPosition(), x = clamp(c.x + (d.dx || 0), -3.6, 3.6), y = clamp(c.y + (d.dy || 0), 0.02, 4.2), da = (d.drz || 0) * Math.PI / 180;
      deplacer(sel, x, y, sel.corps.getAngle() + da); peindre(); return true;
    },
    repere: () => ({ droite: [1, 0], fond: [0, -1] }), projeter: (x, y) => S.versEcran(x, y),
    valider: () => { if (sel) { clouer(S, sel); sel = null; } }, annuler, copier: dupliquer, jeter: effacer, poser: () => {}, cadrer: () => {},
    voisine: (sens) => { const l = S.pieces; if (!l.length) return; sel = l[(l.indexOf(sel) + sens + l.length) % l.length]; }, aimant: { lire: () => aimant, ecrire: (v) => { aimant = v; } },
  });

  /* la feuille des modèles et des constructions gardées */
  API.feuilleModeles = (h) => {
    const bouton = (nom, O, faire) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fe-vign'; if (O) b.appendChild(vignette(O)); const s = document.createElement('span'); s.textContent = nom; b.appendChild(s); b.addEventListener('click', () => { P.menu.fermerFeuille(); faire(); }); return b; };
    const rangee = () => { const g = document.createElement('div'); g.className = 'fe-vignettes'; h.appendChild(g); return g; };
    const titre = (t) => { const d = document.createElement('div'); d.className = 'fe-famille'; d.textContent = t; h.appendChild(d); };
    const actions = rangee(); actions.append(bouton('Garder ce qui est sur l’établi', null, garder), bouton('Le brûler au désert', null, auDesert));
    const siennes = lire();
    if (siennes.length) { titre('Mes constructions'); const g = rangee(); siennes.forEach((c, i) => g.appendChild(bouton('N° ' + (siennes.length - i), JSON.parse(c.j), () => { histo = []; charger(c.j); }))); }
    titre('Modèles'); const g = rangee(), t = window.FEU_STRUCT.creer(null, { metres: 5, graine: 7 });
    for (const [id, M] of Object.entries(MODELES)) { t.vider(); M.f(t); const b = bouton(M.nom, t.sauver(), () => modele(id)); b.setAttribute('data-mn', 'modele:' + id); g.appendChild(b); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
