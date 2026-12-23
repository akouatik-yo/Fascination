// Arachnofolies — espèces orbitèles et spéciales (agent E).
// ESPECES : le registre des scènes d'espèces (épeire, argiope, zygielle, uloboride, hyptiote ; bolas et Deinopis la nuit),
// leurs faits vérifiés (fiches), leur morphologie à taille réelle (morpho : échelle, proportions, pattes, livrée peinte),
// les paramètres d'orbe lus par le planificateur (rayons, tours, moyeu, plan vertical ou horizontal, soie de capture)
// (stabilimentum de l'argiope, secteur libre et fil-signal de la zygielle, toile horizontale cribellée de l'uloboride :
// ar-orbe.js les construit), les comportements (repos, attaque). Au chargement, les espèces et leurs morphologies sont
// enregistrées dans ORBE.ESPECES et ARAIGNEE.MORPHOS sans écraser les réglages du moteur ; ESPECES.ouvrir(id) ouvre une scène.
// Trois scènes autonomes (canevas 2D, physique de Verlet en millimètres) : l'hyptiote et sa toile-fronde, l'araignée
// à bolas et sa goutte gluante, la Deinopis et son filet lancé. Elles tournent seules (ESPECES.ouvrirScene) avec le
// décor de l'espèce ou un fond provisoire, et respectent « Masquer les araignées » (un point de lumière à la place).
// Dépend de : rien d'obligatoire. Lit, s'ils existent : AR (réglages, échelle), ARAIGNEE, ARI (légende, toast).
'use strict';

const ESPECES = (() => {
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function alea(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ── Échelle : 1 unité du moteur orbiculaire ≈ 0,7 mm (CONTRAT du moteur) ; les scènes autonomes sont en mm ─────────
  const MM_DEFAUT = 0.7;
  const mmParUnite = () => (typeof AR !== 'undefined' && AR && AR.echelle && AR.echelle.mm) || (typeof ECHELLE !== 'undefined' && ECHELLE.mm) || MM_DEFAUT;
  // Masquage commun (réglage « Masquer les araignées ») : l'araignée devient un point de lumière, la soie reste.
  function araigneesVisibles() {
    try {
      if (typeof AR !== 'undefined' && AR && AR.reglages) return !AR.reglages.araigneesMasquees;
      if (typeof MOTEUR !== 'undefined' && MOTEUR && typeof MOTEUR.reglages === 'function') { const r = MOTEUR.reglages(); if (r && r.araignees === false) return false; }
    } catch (_) { /* rien */ }
    return !ESPECES_LOCAL.masquees;
  }
  const ESPECES_LOCAL = { masquees: false };
  const legende = (t) => { try { if (typeof ARI !== 'undefined' && ARI && ARI.legende) ARI.legende(t); } catch (_) {} };

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 1. LIVRÉES : contours et peintures dans le repère de Spider.draw
  //    Abdomen : pédicelle en 0, filières vers +x ; prosoma : centre en 0, tête vers +x.
  //    s = pixels par unité normalisée (l'échelle de l'espèce y est déjà incluse).
  // ════════════════════════════════════════════════════════════════════════════════════════
  function gradientSoleil(ctx, cx, cy, r, sun, stops) {
    const g = ctx.createRadialGradient(cx + sun.x * r * 0.35, cy + sun.y * r * 0.35, r * 0.06, cx, cy, r);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }
  // contours d'abdomen (L longueur, W demi-largeur)
  const CONTOURS = {
    coeur(ctx, s, L, W) { // épeire : épaules marquées
      const k = L / 17.4, w = W / 9.4;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0.8 * k * s, -6.4 * w * s, 4.6 * k * s, -9.8 * w * s, 7.6 * k * s, -9.1 * w * s);
      ctx.bezierCurveTo(11.8 * k * s, -8.2 * w * s, 16.2 * k * s, -4.4 * w * s, L * s, 0);
      ctx.bezierCurveTo(16.2 * k * s, 4.4 * w * s, 11.8 * k * s, 8.2 * w * s, 7.6 * k * s, 9.1 * w * s);
      ctx.bezierCurveTo(4.6 * k * s, 9.8 * w * s, 0.8 * k * s, 6.4 * w * s, 0, 0); ctx.closePath();
    },
    ovale(ctx, s, L, W) { // argiope, zygielle : ovale allongé, arrière un peu pointu
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0, -W * 0.85 * s, L * 0.22 * s, -W * s, L * 0.45 * s, -W * s);
      ctx.bezierCurveTo(L * 0.78 * s, -W * 0.95 * s, L * 0.96 * s, -W * 0.45 * s, L * s, 0);
      ctx.bezierCurveTo(L * 0.96 * s, W * 0.45 * s, L * 0.78 * s, W * 0.95 * s, L * 0.45 * s, W * s);
      ctx.bezierCurveTo(L * 0.22 * s, W * s, 0, W * 0.85 * s, 0, 0); ctx.closePath();
    },
    cylindre(ctx, s, L, W) { // Deinopis : long bâton, légèrement renflé au milieu
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0, -W * 0.8 * s, L * 0.15 * s, -W * s, L * 0.4 * s, -W * 1.05 * s);
      ctx.bezierCurveTo(L * 0.7 * s, -W * 1.0 * s, L * 0.95 * s, -W * 0.6 * s, L * s, 0);
      ctx.bezierCurveTo(L * 0.95 * s, W * 0.6 * s, L * 0.7 * s, W * 1.0 * s, L * 0.4 * s, W * 1.05 * s);
      ctx.bezierCurveTo(L * 0.15 * s, W * s, 0, W * 0.8 * s, 0, 0); ctx.closePath();
    },
    bossu(ctx, s, L, W) { // uloboride : bosse antérieure, abdomen qui s'effile
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0, -W * 0.9 * s, L * 0.18 * s, -W * 1.15 * s, L * 0.34 * s, -W * 1.05 * s);
      ctx.bezierCurveTo(L * 0.55 * s, -W * 0.9 * s, L * 0.9 * s, -W * 0.42 * s, L * s, 0);
      ctx.bezierCurveTo(L * 0.9 * s, W * 0.42 * s, L * 0.55 * s, W * 0.9 * s, L * 0.34 * s, W * 1.05 * s);
      ctx.bezierCurveTo(L * 0.18 * s, W * 1.15 * s, 0, W * 0.9 * s, 0, 0); ctx.closePath();
    },
    triangle(ctx, s, L, W) { // hyptiote : ramassé, large à l'arrière, bossu (un bourgeon)
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(L * 0.05 * s, -W * 0.7 * s, L * 0.35 * s, -W * 0.95 * s, L * 0.62 * s, -W * s);
      ctx.bezierCurveTo(L * 0.86 * s, -W * 0.98 * s, L * 1.02 * s, -W * 0.55 * s, L * s, 0);
      ctx.bezierCurveTo(L * 1.02 * s, W * 0.55 * s, L * 0.86 * s, W * 0.98 * s, L * 0.62 * s, W * s);
      ctx.bezierCurveTo(L * 0.35 * s, W * 0.95 * s, L * 0.05 * s, W * 0.7 * s, 0, 0); ctx.closePath();
    },
    globe(ctx, s, L, W) { // bolas : abdomen globuleux à deux épaules
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0, -W * 0.6 * s, L * 0.12 * s, -W * 1.02 * s, L * 0.36 * s, -W * 1.0 * s);
      ctx.bezierCurveTo(L * 0.72 * s, -W * 0.98 * s, L * 1.0 * s, -W * 0.62 * s, L * s, 0);
      ctx.bezierCurveTo(L * 1.0 * s, W * 0.62 * s, L * 0.72 * s, W * 0.98 * s, L * 0.36 * s, W * 1.0 * s);
      ctx.bezierCurveTo(L * 0.12 * s, W * 1.02 * s, 0, W * 0.6 * s, 0, 0); ctx.closePath();
    },
  };
  function traceProsoma(ctx, s, L, W, tete) { // poire : arrière en -0,22 L, tête en +0,78 L ; tete = demi-largeur de la tête
    const a = -L * 0.22, b = L * 0.78, h = tete == null ? W * 0.45 : tete;
    ctx.beginPath(); ctx.moveTo(a * s, 0);
    ctx.bezierCurveTo(a * s, -W * 0.85 * s, (a + L * 0.32) * s, -W * 1.02 * s, (a + L * 0.6) * s, -W * 0.8 * s);
    ctx.bezierCurveTo((b - L * 0.15) * s, -h * 1.15 * s, b * s, -h * s, b * s, 0);
    ctx.bezierCurveTo(b * s, h * s, (b - L * 0.15) * s, h * 1.15 * s, (a + L * 0.6) * s, W * 0.8 * s);
    ctx.bezierCurveTo((a + L * 0.32) * s, W * 1.02 * s, a * s, W * 0.85 * s, a * s, 0); ctx.closePath();
  }
  function tache(ctx, s, x, y, rx, ry, rot, couleur) {
    ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(rot || 0); ctx.fillStyle = couleur;
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(0.2, rx * s), Math.max(0.2, ry * s), 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  function yeux(ctx, s, liste, reflet) {
    for (const [x, y, r] of liste) {
      ctx.fillStyle = '#0b0705'; ctx.beginPath(); ctx.arc(x * s, y * s, Math.max(0.25, r * s), 0, TAU); ctx.fill();
      if (r * s > 0.6) { ctx.fillStyle = reflet || 'rgba(255,248,220,0.9)'; ctx.beginPath(); ctx.arc((x + r * 0.3) * s, (y - r * 0.3) * s, Math.max(0.2, r * 0.33 * s), 0, TAU); ctx.fill(); }
    }
  }
  function bordLumineux(ctx, s, L, W, sun, couleur) { // liseré de contre-jour
    const g = ctx.createRadialGradient(L * 0.5 * s - sun.x * W * 0.3 * s, -sun.y * W * 0.3 * s, W * 0.55 * s, L * 0.5 * s, 0, Math.max(L * 0.55, W * 1.15) * s);
    g.addColorStop(0.6, couleur.replace('A', '0')); g.addColorStop(0.9, couleur.replace('A', '0.3')); g.addColorStop(1, couleur.replace('A', '0.55'));
    ctx.fillStyle = g; ctx.fillRect(-2 * s, -W * 1.3 * s, (L + 4) * s, W * 2.6 * s);
  }

  const LIVREES = {
    // ── Épeire diadème : abdomen châtain doré, folium sombre, croix de taches de guanine ──
    epeire: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.coeur(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.48 * s, 0, W * 1.3 * s, sun, [[0, '#df9952'], [0.38, '#b5682a'], [0.74, '#6d3512'], [1, '#2e1305']]); ctx.fill();
        ctx.save(); CONTOURS.coeur(ctx, s, L, W); ctx.clip();
        ctx.fillStyle = 'rgba(54,23,8,0.48)'; ctx.beginPath();
        ctx.moveTo(4.8 * s, -5.6 * s); ctx.quadraticCurveTo(8 * s, -4 * s, 8.8 * s, -5.8 * s); ctx.quadraticCurveTo(11.2 * s, -4.2 * s, 12.6 * s, -4.8 * s);
        ctx.quadraticCurveTo(15 * s, -2.2 * s, 16.8 * s, 0); ctx.quadraticCurveTo(15 * s, 2.2 * s, 12.6 * s, 4.8 * s); ctx.quadraticCurveTo(11.2 * s, 4.2 * s, 8.8 * s, 5.8 * s);
        ctx.quadraticCurveTo(8 * s, 4 * s, 4.8 * s, 5.6 * s); ctx.quadraticCurveTo(3.2 * s, 0, 4.8 * s, -5.6 * s); ctx.fill();
        const iv = 'rgba(250,240,214,0.93)';
        for (const [x, y, rx, ry, r] of [[4.6, 0, 1.95, 0.92, 0], [7.6, -2.85, 1.65, 0.95, -0.22], [7.6, 2.85, 1.65, 0.95, 0.22], [7.7, 0, 1.15, 0.85, 0], [10.8, 0, 1.9, 0.88, 0], [13.8, 0, 1.35, 0.62, 0], [15.8, 0, 0.8, 0.4, 0], [5.4, -5.8, 0.72, 0.44, 0.4], [5.4, 5.8, 0.72, 0.44, -0.4], [11.1, -2.7, 0.62, 0.36, -0.3], [11.1, 2.7, 0.62, 0.36, 0.3]])
          tache(ctx, s, x, y, rx, ry, r, iv);
        bordLumineux(ctx, s, L, W, sun, 'rgba(255,190,100,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#c6884c'], [0.5, '#86481c'], [0.9, '#3f1c08'], [1, '#220e03']]); ctx.fill();
        tache(ctx, s, L * 0.25, 0, L * 0.38, W * 0.2, 0, 'rgba(32,12,4,0.5)');
        tache(ctx, s, L * 0.22, -W * 0.62, L * 0.24, W * 0.18, -0.18, 'rgba(244,228,196,0.3)'); tache(ctx, s, L * 0.22, W * 0.62, L * 0.24, W * 0.18, 0.18, 'rgba(244,228,196,0.3)');
        yeux(ctx, s, [[L * 0.71, -0.85, 0.55], [L * 0.71, 0.85, 0.55], [L * 0.63, -0.75, 0.45], [L * 0.63, 0.75, 0.45], [L * 0.64, -2.0, 0.4], [L * 0.64, 2.0, 0.4]]);
      },
    },
    // ── Argiope frelon : avant de l'abdomen blanc argenté, bandes transversales jaunes et noires ondulées ──
    argiope: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.ovale(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.45 * s, 0, W * 1.6 * s, sun, [[0, '#fff1a6'], [0.45, '#f1cf3a'], [0.85, '#b8920e'], [1, '#6b5206']]); ctx.fill();
        ctx.save(); CONTOURS.ovale(ctx, s, L, W); ctx.clip();
        // avant blanc argenté
        ctx.fillStyle = 'rgba(248,246,232,0.92)'; ctx.beginPath(); ctx.ellipse(L * 0.06 * s, 0, L * 0.22 * s, W * 1.2 * s, 0, 0, TAU); ctx.fill();
        // bandes noires ondulées, dentelées au milieu (la « livrée de guêpe »)
        ctx.strokeStyle = '#17130a'; ctx.lineCap = 'round';
        const n = 7;
        for (let i = 0; i < n; i++) {
          const x0 = L * (0.25 + i * 0.105), ep = (0.55 + (i % 2) * 0.35 + (i > 4 ? 0.3 : 0)) * s;
          ctx.lineWidth = Math.max(0.4, ep);
          ctx.beginPath();
          for (let k = -6; k <= 6; k++) {
            const y = (k / 6) * W * 1.1, x = x0 + Math.cos(k * 0.9 + i) * 0.35 + (Math.abs(k) < 2 ? 0.7 : 0) - (k * k) * 0.035;
            if (k === -6) ctx.moveTo(x * s, y * s); else ctx.lineTo(x * s, y * s);
          }
          ctx.stroke();
        }
        // ligne médiane de points blancs à l'arrière
        for (let i = 0; i < 3; i++) tache(ctx, s, L * (0.8 + i * 0.06), 0, 0.5, 0.35, 0, 'rgba(250,250,240,0.7)');
        bordLumineux(ctx, s, L, W, sun, 'rgba(255,236,140,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W);
        // couvert de poils blanc argenté
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#ffffff'], [0.45, '#e5e4dc'], [0.85, '#a9a69a'], [1, '#55534b']]); ctx.fill();
        tache(ctx, s, L * 0.3, 0, L * 0.3, W * 0.14, 0, 'rgba(70,64,48,0.35)');
        yeux(ctx, s, [[L * 0.71, -0.7, 0.45], [L * 0.71, 0.7, 0.45], [L * 0.62, -0.65, 0.38], [L * 0.62, 0.65, 0.38]]);
      },
    },
    // ── Zygielle : abdomen gris argenté, « feuille » sombre bordée de clair, reflets rosés ──
    zygielle: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.ovale(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.45 * s, 0, W * 1.6 * s, sun, [[0, '#e9e6e8'], [0.5, '#bdb3b8'], [0.85, '#6d6064'], [1, '#2e2628']]); ctx.fill();
        ctx.save(); CONTOURS.ovale(ctx, s, L, W); ctx.clip();
        // folium (feuille) sombre à bords ondulés, liseré clair
        const folium = (dx) => {
          ctx.beginPath(); ctx.moveTo(L * 0.12 * s, 0);
          for (let k = 0; k <= 8; k++) { const u = k / 8, x = L * (0.12 + 0.86 * u), y = -W * (0.62 - 0.5 * u * u) * (1 + 0.12 * Math.sin(k * 2.3)) - dx; ctx.lineTo(x * s, y * s); }
          for (let k = 8; k >= 0; k--) { const u = k / 8, x = L * (0.12 + 0.86 * u), y = W * (0.62 - 0.5 * u * u) * (1 + 0.12 * Math.sin(k * 2.3)) + dx; ctx.lineTo(x * s, y * s); }
          ctx.closePath();
        };
        folium(0.25); ctx.fillStyle = 'rgba(240,228,230,0.55)'; ctx.fill();
        folium(0); ctx.fillStyle = 'rgba(92,58,62,0.82)'; ctx.fill();
        ctx.fillStyle = 'rgba(178,112,118,0.35)'; ctx.beginPath(); ctx.ellipse(L * 0.45 * s, 0, L * 0.25 * s, W * 0.28 * s, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 4; i++) { tache(ctx, s, L * (0.35 + i * 0.15), -W * 0.12, 0.35, 0.25, 0, 'rgba(30,18,20,0.6)'); tache(ctx, s, L * (0.35 + i * 0.15), W * 0.12, 0.35, 0.25, 0, 'rgba(30,18,20,0.6)'); }
        bordLumineux(ctx, s, L, W, sun, 'rgba(255,225,215,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#d7b98d'], [0.55, '#a5824f'], [0.9, '#4d3820'], [1, '#2a1d10']]); ctx.fill();
        ctx.strokeStyle = 'rgba(40,26,12,0.7)'; ctx.lineWidth = Math.max(0.3, 0.5 * s); ctx.stroke();
        tache(ctx, s, L * 0.28, 0, L * 0.34, W * 0.18, 0, 'rgba(60,40,20,0.55)');
        yeux(ctx, s, [[L * 0.71, -0.7, 0.45], [L * 0.71, 0.7, 0.45], [L * 0.62, -0.6, 0.38], [L * 0.62, 0.6, 0.38]]);
      },
    },
    // ── Uloboride à pattes plumeuses : brun-gris marbré de blanc, bosse antérieure ──
    uloboride: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.bossu(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.35 * s, 0, W * 1.8 * s, sun, [[0, '#e8dcc6'], [0.45, '#a8957a'], [0.85, '#5b4b3a'], [1, '#2b2219']]); ctx.fill();
        ctx.save(); CONTOURS.bossu(ctx, s, L, W); ctx.clip();
        const R = alea(41);
        for (let i = 0; i < 26; i++) tache(ctx, s, L * (0.08 + 0.85 * R()), W * (R() * 2 - 1) * 0.9, 0.5 + R() * 0.9, 0.3 + R() * 0.5, R() * 3, R() < 0.5 ? 'rgba(250,244,232,0.55)' : 'rgba(52,40,30,0.5)');
        // deux tubercules de la bosse
        tache(ctx, s, L * 0.3, -W * 0.55, 0.8, 0.6, 0, 'rgba(255,250,236,0.6)'); tache(ctx, s, L * 0.3, W * 0.55, 0.8, 0.6, 0, 'rgba(255,250,236,0.6)');
        bordLumineux(ctx, s, L, W, sun, 'rgba(255,232,190,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W, W * 0.55);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#c8ad8a'], [0.55, '#8a6f50'], [0.9, '#3f3022'], [1, '#221910']]); ctx.fill();
        tache(ctx, s, L * 0.25, -W * 0.45, L * 0.3, W * 0.14, 0, 'rgba(240,230,214,0.4)'); tache(ctx, s, L * 0.25, W * 0.45, L * 0.3, W * 0.14, 0, 'rgba(240,230,214,0.4)');
        yeux(ctx, s, [[L * 0.72, -0.8, 0.42], [L * 0.72, 0.8, 0.42], [L * 0.6, -1.3, 0.38], [L * 0.6, 1.3, 0.38]]);
      },
    },
    // ── Hyptiote : brun rugueux, taches claires, tubercules : un bourgeon de conifère ──
    hyptiote: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.triangle(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.55 * s, 0, W * 1.5 * s, sun, [[0, '#c9a678'], [0.5, '#86633e'], [0.88, '#3e2a17'], [1, '#22160b']]); ctx.fill();
        ctx.save(); CONTOURS.triangle(ctx, s, L, W); ctx.clip();
        const R = alea(77);
        for (let i = 0; i < 30; i++) tache(ctx, s, L * (0.1 + 0.88 * R()), W * (R() * 2 - 1), 0.4 + R() * 0.9, 0.3 + R() * 0.6, R() * 3, R() < 0.4 ? 'rgba(226,206,170,0.5)' : 'rgba(38,24,12,0.45)');
        for (const sg of [-1, 1]) { tache(ctx, s, L * 0.55, sg * W * 0.55, 1.1, 0.9, 0, 'rgba(70,48,26,0.8)'); tache(ctx, s, L * 0.52, sg * W * 0.6, 0.5, 0.4, 0, 'rgba(230,210,176,0.6)'); }
        bordLumineux(ctx, s, L, W, sun, 'rgba(255,214,150,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W, W * 0.6);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#b99368'], [0.55, '#7a5a37'], [0.9, '#352414'], [1, '#1f150b']]); ctx.fill();
        yeux(ctx, s, [[L * 0.7, -0.9, 0.42], [L * 0.7, 0.9, 0.42], [L * 0.58, -1.5, 0.36], [L * 0.58, 1.5, 0.36]]);
      },
    },
    // ── Araignée à bolas (Mastophora) : abdomen globuleux marbré de blanc crème et de brun (une fiente d'oiseau) ──
    bolas: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.globe(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.45 * s, 0, W * 1.25 * s, sun, [[0, '#f4ecdc'], [0.45, '#cbb99a'], [0.82, '#6e5a42'], [1, '#2d2318']]); ctx.fill();
        ctx.save(); CONTOURS.globe(ctx, s, L, W); ctx.clip();
        const R = alea(13);
        for (let i = 0; i < 34; i++) tache(ctx, s, L * (0.08 + 0.9 * R()), W * (R() * 2 - 1), 0.6 + R() * 1.6, 0.4 + R() * 1.1, R() * 3, R() < 0.55 ? 'rgba(255,253,246,0.6)' : 'rgba(84,62,40,0.45)');
        for (const sg of [-1, 1]) tache(ctx, s, L * 0.3, sg * W * 0.72, 1.6, 1.3, 0, 'rgba(255,255,250,0.55)'); // épaules claires
        bordLumineux(ctx, s, L, W, sun, 'rgba(205,220,255,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W, W * 0.7);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.5 * s, sun, [[0, '#e8dcc4'], [0.55, '#a48c6a'], [0.9, '#4a3a28'], [1, '#251c12']]); ctx.fill();
        // deux tubercules en « cornes » sur la région céphalique
        for (const sg of [-1, 1]) { tache(ctx, s, L * 0.35, sg * W * 0.42, 0.95, 0.95, 0, 'rgba(90,70,48,0.9)'); tache(ctx, s, L * 0.33, sg * W * 0.45, 0.45, 0.45, 0, 'rgba(250,240,220,0.75)'); }
        yeux(ctx, s, [[L * 0.72, -0.7, 0.36], [L * 0.72, 0.7, 0.36], [L * 0.64, -1.3, 0.3], [L * 0.64, 1.3, 0.3]], 'rgba(220,230,255,0.85)');
      },
    },
    // ── Deinopis : long bâton brun-gris rayé, deux yeux médians postérieurs géants ──
    deinopis: {
      abdomen(ctx, s, sun, m) {
        const { L, W } = m.abdomen; CONTOURS.cylindre(ctx, s, L, W);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.4 * s, 0, W * 3 * s, sun, [[0, '#b9a58a'], [0.5, '#7d6a52'], [0.85, '#3d3226'], [1, '#1d1712']]); ctx.fill();
        ctx.save(); CONTOURS.cylindre(ctx, s, L, W); ctx.clip();
        ctx.strokeStyle = 'rgba(40,30,22,0.55)'; ctx.lineWidth = Math.max(0.3, 0.35 * s);
        for (const y of [-0.55, 0, 0.55]) { ctx.beginPath(); ctx.moveTo(0, y * W * s); ctx.lineTo(L * s, y * W * 0.5 * s); ctx.stroke(); }
        for (const sg of [-1, 1]) tache(ctx, s, L * 0.42, sg * W * 0.75, 0.9, 0.55, 0, 'rgba(225,210,185,0.55)'); // deux petites bosses claires
        bordLumineux(ctx, s, L, W, sun, 'rgba(200,215,255,A)');
        ctx.restore();
      },
      prosoma(ctx, s, sun, m) {
        const { L, W } = m.prosoma; traceProsoma(ctx, s, L, W, W * 0.95);
        ctx.fillStyle = gradientSoleil(ctx, L * 0.3 * s, 0, W * 1.8 * s, sun, [[0, '#a99478'], [0.55, '#6e5c46'], [0.9, '#30271d'], [1, '#18130e']]); ctx.fill();
        ctx.strokeStyle = 'rgba(30,22,16,0.6)'; ctx.lineWidth = Math.max(0.3, 0.3 * s);
        ctx.beginPath(); ctx.moveTo(-L * 0.2 * s, 0); ctx.lineTo(L * 0.6 * s, 0); ctx.stroke();
        // les deux yeux géants (médians postérieurs), tournés vers l'avant, et les petits yeux
        const eyeR = m.yeuxGeants || 1.0;
        for (const sg of [-1, 1]) {
          const ex = L * 0.74, ey = sg * eyeR * 0.95;
          const g = ctx.createRadialGradient((ex + 0.25 * eyeR) * s, (ey - 0.25 * eyeR) * s, 0.05 * s, ex * s, ey * s, eyeR * s);
          g.addColorStop(0, '#3a3a40'); g.addColorStop(0.55, '#121216'); g.addColorStop(1, '#050506');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex * s, ey * s, eyeR * s, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(225,235,255,0.85)'; ctx.beginPath(); ctx.arc((ex + 0.32 * eyeR) * s, (ey - 0.3 * eyeR) * s, Math.max(0.25, 0.22 * eyeR * s), 0, TAU); ctx.fill();
        }
        yeux(ctx, s, [[L * 0.86, -0.45, 0.22], [L * 0.86, 0.45, 0.22], [L * 0.55, -W * 0.8, 0.25], [L * 0.55, W * 0.8, 0.25]], 'rgba(220,230,255,0.8)');
      },
    },
  };

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 2. MORPHOLOGIES (unités normalisées : l'épeire de référence fait prosoma 11,9 + abdomen 17,4)
  //    echelle = corps_mm / ((prosoma.L + abdomen.L) × mm par unité) : taille réelle dans le moteur.
  //    pattes = facteurs de longueur par paire (1 = épeire), epaisseur = facteur d'épaisseur.
  // ════════════════════════════════════════════════════════════════════════════════════════
  const MORPHO = {
    epeire:   { corps_mm: 14, abdomen: { L: 17.4, W: 9.4, forme: 'coeur' }, prosoma: { L: 11.9, W: 5.2 }, pattes: [1, 1, 1, 1], epaisseur: 1,
      couleurPattes: ['#5a2c10', '#b8763a'], anneaux: 'rgba(40,18,6,0.55)', posture: 'moyeu-tete-en-bas' },
    argiope:  { corps_mm: 15, abdomen: { L: 19.5, W: 6.4, forme: 'ovale' }, prosoma: { L: 10.5, W: 4.6 }, pattes: [1.22, 1.15, 0.78, 1.1], epaisseur: 0.92,
      couleurPattes: ['#7b6a3c', '#e8d79a'], anneaux: 'rgba(22,18,10,0.85)', posture: 'moyeu-x' },
    zygielle: { corps_mm: 6.5, abdomen: { L: 17.5, W: 7.2, forme: 'ovale' }, prosoma: { L: 12, W: 5 }, pattes: [1.08, 1.0, 0.8, 0.95], epaisseur: 0.95,
      couleurPattes: ['#6f5532', '#d4bb8a'], anneaux: 'rgba(60,40,20,0.45)', posture: 'retraite' },
    uloboride:{ corps_mm: 5, abdomen: { L: 18.5, W: 5.6, forme: 'bossu' }, prosoma: { L: 11, W: 4.6 }, pattes: [1.45, 0.92, 0.72, 1.0], epaisseur: 0.95,
      couleurPattes: ['#5c4a37', '#cdb894'], anneaux: 'rgba(40,30,20,0.5)', touffes: [0], posture: 'baton' },
    hyptiote: { corps_mm: 3.6, abdomen: { L: 16.5, W: 9.5, forme: 'triangle' }, prosoma: { L: 11.5, W: 5.6 }, pattes: [0.82, 0.68, 0.55, 0.74], epaisseur: 1.35,
      couleurPattes: ['#4a331d', '#a98458'], anneaux: 'rgba(30,20,10,0.4)', posture: 'apex-tendue' },
    bolas:    { corps_mm: 11, abdomen: { L: 18.5, W: 11.5, forme: 'globe' }, prosoma: { L: 10.5, W: 5.4 }, pattes: [0.78, 0.84, 0.56, 0.66], epaisseur: 1.15,
      couleurPattes: ['#5d4a34', '#d8c8aa'], anneaux: 'rgba(60,44,28,0.5)', posture: 'suspendue-bolas' },
    deinopis: { corps_mm: 22, abdomen: { L: 21.5, W: 3.3, forme: 'cylindre' }, prosoma: { L: 10.5, W: 3.6 }, pattes: [1.65, 1.55, 1.05, 1.4], epaisseur: 0.72,
      couleurPattes: ['#3e3226', '#9a8468'], anneaux: 'rgba(30,24,18,0.5)', posture: 'filet-tendu', yeuxGeants: 1.0 },
  };
  for (const id in MORPHO) {
    const m = MORPHO[id];
    m.id = id;
    m.longueurNormalisee = m.prosoma.L + m.abdomen.L - 2;     // le pédicelle fait chevaucher les deux parties
    m.echelle = m.corps_mm / (m.longueurNormalisee * MM_DEFAUT);
    m.peindreAbdomen = LIVREES[id].abdomen;
    m.peindreProsoma = LIVREES[id].prosoma;
  }
  // morphologie avec l'échelle du moteur courant (si AR.echelle.mm diffère de 0,5)
  function morpho(id) {
    const m = MORPHO[id]; if (!m) return null;
    const mm = mmParUnite(); return mm === MM_DEFAUT ? m : Object.assign({}, m, { echelle: m.corps_mm / (m.longueurNormalisee * mm) });
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 3. ARAIGNÉE AUTONOME (scènes spéciales, banc, vignettes) : 8 pattes en IK à deux os dans le plan,
  //    corps peint par la livrée de l'espèce, toujours à taille réelle (px par mm donné par la scène).
  // ════════════════════════════════════════════════════════════════════════════════════════
  // emplacements des hanches (repère du prosoma, unités normalisées) et longueurs (épeire) : d'après LEG_SPECS
  const HANCHES = [
    { pair: 0, side: -1, sx: 6.2, sy: -3.2, l1: 14.5, l2: 25.5, th: 1.85, ang: -0.5, r: 28 },
    { pair: 0, side: 1, sx: 6.2, sy: 3.2, l1: 14.5, l2: 25.5, th: 1.85, ang: 0.5, r: 28 },
    { pair: 1, side: -1, sx: 4.2, sy: -4.2, l1: 12.6, l2: 22, th: 1.68, ang: -1.16, r: 24 },
    { pair: 1, side: 1, sx: 4.2, sy: 4.2, l1: 12.6, l2: 22, th: 1.68, ang: 1.16, r: 24 },
    { pair: 2, side: -1, sx: 1.6, sy: -4.4, l1: 9.5, l2: 16.6, th: 1.5, ang: -1.86, r: 18 },
    { pair: 2, side: 1, sx: 1.6, sy: 4.4, l1: 9.5, l2: 16.6, th: 1.5, ang: 1.86, r: 18 },
    { pair: 3, side: -1, sx: -0.9, sy: -3.8, l1: 13.5, l2: 23.8, th: 1.72, ang: -2.48, r: 26 },
    { pair: 3, side: 1, sx: -0.9, sy: 3.8, l1: 13.5, l2: 23.8, th: 1.72, ang: 2.48, r: 26 },
  ];
  // postures : [angle local (rad, 0 = devant), portée (fraction de la longueur de patte)] par patte
  const POSTURES = {
    'moyeu-tete-en-bas': HANCHES.map(h => [h.ang, 0.78]),
    'moyeu-x': [[-0.3, 0.92], [0.3, 0.92], [-0.42, 0.9], [0.42, 0.9], [-1.7, 0.6], [1.7, 0.6], [-2.75, 0.9], [2.75, 0.9]], // pattes groupées en X
    'retraite': [[-0.35, 0.7], [0.35, 0.7], [-0.9, 0.62], [0.9, 0.62], [-2.0, 0.55], [2.0, 0.55], [-2.7, 0.7], [2.7, 0.7]],
    'baton': [[-0.07, 0.97], [0.07, 0.97], [-0.55, 0.6], [0.55, 0.6], [-1.75, 0.45], [1.75, 0.45], [-3.0, 0.92], [3.0, 0.92]],
    'apex-tendue': [[-0.12, 0.9], [0.12, 0.9], [-0.5, 0.7], [0.5, 0.7], [-1.9, 0.6], [1.9, 0.6], [-2.9, 0.85], [2.9, 0.85]],
    'suspendue-bolas': [[-0.75, 0.75], [0.75, 0.75], [-1.3, 0.95], [1.5, 0.55], [-1.9, 0.6], [1.9, 0.6], [-2.6, 0.75], [2.6, 0.75]],
    'filet-tendu': [[-0.42, 0.95], [0.42, 0.95], [-0.62, 0.92], [0.62, 0.92], [-2.4, 0.55], [2.4, 0.55], [-2.9, 0.8], [2.9, 0.8]],
  };
  function ik2(sx, sy, fx, fy, L1, L2, cx, cy) { // genou du côté opposé au centre du corps
    let dx = fx - sx, dy = fy - sy, d = Math.hypot(dx, dy) || 1e-6;
    const dm = (L1 + L2) * 0.999; if (d > dm) { fx = sx + dx / d * dm; fy = sy + dy / d * dm; dx = fx - sx; dy = fy - sy; d = dm; }
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), base = Math.atan2(dy, dx);
    const k1x = sx + Math.cos(base + a) * L1, k1y = sy + Math.sin(base + a) * L1, k2x = sx + Math.cos(base - a) * L1, k2y = sy + Math.sin(base - a) * L1;
    const far1 = (k1x - cx) ** 2 + (k1y - cy) ** 2, far2 = (k2x - cx) ** 2 + (k2y - cy) ** 2;
    return far1 > far2 ? [k1x, k1y, fx, fy] : [k2x, k2y, fx, fy];
  }
  // soies (poils) le long d'un article : courtes épines dirigées vers l'extrémité, visibles dès qu'elles font un pixel
  function soiesPatte(ctx, ax, ay, bx, by, w, n, couleur) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    ctx.strokeStyle = couleur; ctx.lineWidth = Math.max(0.35, w * 0.16); ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), x = ax + dx * t, y = ay + dy * t, sg = i % 2 ? 1 : -1, l = w * (0.9 + 0.5 * ((i * 7) % 3) / 2);
      ctx.moveTo(x - uy * sg * w * 0.45, y + ux * sg * w * 0.45);
      ctx.lineTo(x - uy * sg * (w * 0.45 + l * 0.8) + ux * l * 0.6, y + ux * sg * (w * 0.45 + l * 0.8) + uy * l * 0.6);
    }
    ctx.stroke();
  }
  function segmentPatte(ctx, ax, ay, bx, by, w0, w1, c0, c1, anneaux, nA) {
    const g = ctx.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, c0); g.addColorStop(1, c1);
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(ax + nx * w0 * 0.5, ay + ny * w0 * 0.5); ctx.lineTo(bx + nx * w1 * 0.5, by + ny * w1 * 0.5);
    ctx.lineTo(bx - nx * w1 * 0.5, by - ny * w1 * 0.5); ctx.lineTo(ax - nx * w0 * 0.5, ay - ny * w0 * 0.5); ctx.closePath(); ctx.fill();
    if (anneaux && nA && L > 6) {
      ctx.strokeStyle = anneaux; ctx.lineCap = 'butt';
      for (let i = 0; i < nA; i++) {
        const t = (i + 0.6) / (nA + 0.2), w = lerp(w0, w1, t), x = ax + dx * t, y = ay + dy * t;
        ctx.lineWidth = Math.max(0.5, L / (nA * 3.2)); ctx.beginPath(); ctx.moveTo(x + nx * w * 0.55, y + ny * w * 0.55); ctx.lineTo(x - nx * w * 0.55, y - ny * w * 0.55); ctx.stroke();
      }
    }
  }
  // o : { x, y (px), angle (rad, direction de la tête), pxmm, t, pieds: [[x,y]×8] en px ou null, posture, soleil: {x,y} direction écran,
  //       alpha, lacet (rotation de l'abdomen), plie (0..1 : pattes repliées) }
  const HORS = { c: null, g: null };
  function dessinerAraignee(ctx, id, o) {
    const m = MORPHO[id] || MORPHO.epeire;
    // la nuit, la livrée est vue au clair de lune : rendu hors écran puis voile bleu sombre posé sur la seule araignée
    if (o.nuit && !o._horsEcran && araigneesVisibles()) {
      const u0 = o.pxmm * MM_DEFAUT * m.echelle, Rr = Math.ceil((Math.max(...m.pattes) * 44 + m.abdomen.L + 8) * u0);
      if (Rr > 6 && Rr < 900) {
        const k = (ctx.getTransform ? ctx.getTransform().a : 1) || 1, n = Math.ceil(2 * Rr * k);
        if (!HORS.c) { HORS.c = document.createElement('canvas'); HORS.g = HORS.c.getContext('2d'); }
        if (HORS.c.width < n || HORS.c.height < n) { HORS.c.width = HORS.c.height = n; }
        const g = HORS.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.setTransform(k, 0, 0, k, 0, 0);
        const dx = Rr - o.x, dy = Rr - o.y;
        const pieds = o.pieds ? o.pieds.map(p => p ? [p[0] + dx, p[1] + dy] : null) : null;
        dessinerAraignee(g, id, Object.assign({}, o, { x: o.x + dx, y: o.y + dy, pieds, _horsEcran: true }));
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(14,26,58,0.34)'; g.fillRect(0, 0, n, n);
        // bord de lune : le côté tourné vers la lune s'éclaire d'argent
        const sl = o.soleil || { x: 0, y: -1 }, lg = g.createLinearGradient((Rr - sl.x * Rr * 0.4) * k, (Rr - sl.y * Rr * 0.4) * k, (Rr + sl.x * Rr * 0.5) * k, (Rr + sl.y * Rr * 0.5) * k);
        lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(180,205,255,0.32)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lg; g.fillRect(0, 0, n, n);
        g.globalCompositeOperation = 'source-over';
        ctx.drawImage(HORS.c, 0, 0, n, n, o.x - Rr, o.y - Rr, n / k, n / k);
        return;
      }
    }
    const u = o.pxmm * MM_DEFAUT * m.echelle; // px par unité normalisée
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle);
    const L2W = (lx, ly) => [o.x + ca * lx - sa * ly, o.y + sa * lx + ca * ly];
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (!araigneesVisibles() && !o.forcer) { pointDeLumiere(ctx, o.x, o.y, Math.max(1.6, 2.2 * u), o.nuit); ctx.restore(); return; }
    const sun = o.soleil || { x: -0.5, y: -0.7 };
    const sunL = { x: ca * sun.x + sa * sun.y, y: -sa * sun.x + ca * sun.y }; // dans le repère du corps
    const post = POSTURES[o.posture || m.posture] || POSTURES['moyeu-tete-en-bas'];
    const tiny = u < 0.35; // très petite à l'écran : silhouette simplifiée
    // pattes
    for (let i = 0; i < 8; i++) {
      const h = HANCHES[i], f = m.pattes[h.pair], L1 = h.l1 * f * u, L2 = h.l2 * f * u;
      const [sxw, syw] = L2W(h.sx * m.prosoma.W / 5.2, h.sy * m.prosoma.W / 5.2);
      let fx, fy;
      if (o.pieds && o.pieds[i]) { fx = o.pieds[i][0]; fy = o.pieds[i][1]; }
      else {
        const [ang, por] = post[i], plie = o.plie || 0, R = (L1 + L2) * por * (1 - 0.45 * plie);
        const lx = h.sx * m.prosoma.W / 5.2 + Math.cos(ang) * R, ly = h.sy * m.prosoma.W / 5.2 + Math.sin(ang) * R;
        [fx, fy] = L2W(lx, ly);
      }
      const [kx, ky, gx, gy] = ik2(sxw, syw, fx, fy, L1, L2, o.x, o.y);
      const th = h.th * m.epaisseur * u;
      if (tiny) {
        ctx.strokeStyle = m.couleurPattes[0]; ctx.lineWidth = Math.max(0.5, th * 0.8); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sxw, syw); ctx.lineTo(kx, ky); ctx.lineTo(gx, gy); ctx.stroke();
      } else {
        // trois articles visibles : fémur, patella-tibia, métatarse-tarse (une légère cassure entre les deux derniers)
        const sg = (i % 2 ? 1 : -1), tx = lerp(kx, gx, 0.55), ty = lerp(ky, gy, 0.55), dL = Math.hypot(gx - kx, gy - ky) || 1;
        const mx = tx - (gy - ky) / dL * sg * dL * 0.045, my = ty + (gx - kx) / dL * sg * dL * 0.045;
        segmentPatte(ctx, sxw, syw, kx, ky, th * 1.15, th * 0.9, m.couleurPattes[0], m.couleurPattes[1], m.anneaux, 2);
        segmentPatte(ctx, kx, ky, mx, my, th * 0.85, th * 0.6, m.couleurPattes[1], m.couleurPattes[0], m.anneaux, 2);
        segmentPatte(ctx, mx, my, gx, gy, th * 0.58, Math.max(0.45, th * 0.22), m.couleurPattes[0], m.couleurPattes[1], m.anneaux, 1);
        // articulations : petits nœuds sombres, reflet du côté de la lumière
        ctx.fillStyle = 'rgba(20,12,6,0.55)'; for (const [jx, jy, jw] of [[kx, ky, th * 0.5], [mx, my, th * 0.34]]) { ctx.beginPath(); ctx.arc(jx, jy, Math.max(0.4, jw), 0, TAU); ctx.fill(); }
        if (th > 0.9) {
          ctx.fillStyle = o.nuit ? 'rgba(200,220,255,0.55)' : 'rgba(255,236,190,0.55)';
          ctx.beginPath(); ctx.arc(kx + sun.x * th * 0.25, ky + sun.y * th * 0.25, Math.max(0.35, th * 0.22), 0, TAU); ctx.fill();
          const poil = o.nuit ? 'rgba(170,190,225,0.5)' : 'rgba(40,26,14,0.6)';
          soiesPatte(ctx, sxw, syw, kx, ky, th, 4, poil); soiesPatte(ctx, kx, ky, mx, my, th * 0.75, 5, poil); soiesPatte(ctx, mx, my, gx, gy, th * 0.5, 3, poil);
        }
        if (m.touffes && m.touffes.includes(h.pair)) { // touffe plumeuse sur le tibia (uloboride)
          const tx = lerp(kx, gx, 0.32), ty = lerp(ky, gy, 0.32);
          ctx.fillStyle = 'rgba(40,30,22,0.85)'; ctx.beginPath(); ctx.ellipse(tx, ty, th * 1.3, th * 0.8, Math.atan2(gy - ky, gx - kx), 0, TAU); ctx.fill();
        }
      }
    }
    // abdomen
    const ped = L2W(-m.prosoma.L * 0.17, 0);
    ctx.save(); ctx.translate(ped[0], ped[1]); ctx.rotate(o.angle + PI + (o.lacet || 0));
    const sunA = { x: -sunL.x, y: -sunL.y };
    // ombre douce
    if (!tiny) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(m.abdomen.L * 0.5 * u - sunA.x * 2 * u, -sunA.y * 2 * u, m.abdomen.L * 0.55 * u, m.abdomen.W * 1.05 * u, 0, 0, TAU); ctx.fill(); }
    if (tiny) { CONTOURS[m.abdomen.forme](ctx, u, m.abdomen.L, m.abdomen.W); ctx.fillStyle = m.couleurPattes[1]; ctx.fill(); }
    else {
      m.peindreAbdomen(ctx, u, sunA, m, o.t || 0);
      // reflet brillant de la cuticule et frange de poils fins du côté de la lumière
      const L = m.abdomen.L, W = m.abdomen.W;
      ctx.save(); CONTOURS[m.abdomen.forme](ctx, u, L, W); ctx.clip();
      const gl = ctx.createRadialGradient((L * 0.42 + sunA.x * W * 0.5) * u, sunA.y * W * 0.5 * u, 0, (L * 0.42 + sunA.x * W * 0.5) * u, sunA.y * W * 0.5 * u, W * 0.7 * u);
      gl.addColorStop(0, o.nuit ? 'rgba(220,235,255,0.42)' : 'rgba(255,250,235,0.34)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(-W * u, -W * 1.3 * u, (L + 2 * W) * u, W * 2.6 * u); ctx.restore();
      if (u > 0.45) {
        ctx.strokeStyle = o.nuit ? 'rgba(190,210,245,0.45)' : 'rgba(255,230,180,0.45)'; ctx.lineWidth = Math.max(0.3, 0.12 * u); ctx.beginPath();
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * TAU, cx2 = L * 0.5 + Math.cos(a) * L * 0.5, cy2 = Math.sin(a) * W * 0.95;
          if (Math.cos(a) * sunA.x + Math.sin(a) * sunA.y < -0.2) continue;
          ctx.moveTo(cx2 * u, cy2 * u); ctx.lineTo((cx2 + Math.cos(a) * 0.9) * u, (cy2 + Math.sin(a) * 0.9) * u);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    // prosoma
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.angle);
    if (tiny) { traceProsoma(ctx, u, m.prosoma.L, m.prosoma.W); ctx.fillStyle = m.couleurPattes[0]; ctx.fill(); }
    else {
      // pédipalpes
      ctx.strokeStyle = m.couleurPattes[0]; ctx.lineWidth = Math.max(0.5, 1.1 * m.epaisseur * u); ctx.lineCap = 'round';
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m.prosoma.L * 0.7 * u, sg * 1.6 * u); ctx.quadraticCurveTo(m.prosoma.L * 0.95 * u, sg * 2.8 * u, m.prosoma.L * 1.08 * u, sg * 2.0 * u); ctx.stroke(); }
      m.peindreProsoma(ctx, u, sunL, m, o.t || 0);
    }
    ctx.restore();
    ctx.restore();
  }
  function pointDeLumiere(ctx, x, y, r, nuit) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, nuit ? 'rgba(220,235,255,0.95)' : 'rgba(255,246,220,0.95)'); g.addColorStop(0.3, nuit ? 'rgba(170,200,255,0.35)' : 'rgba(255,220,160,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill();
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 5. MINI-PHYSIQUE DES SCÈNES SPÉCIALES : Verlet 2D en millimètres, câbles unilatéraux, sans allocation
  // ════════════════════════════════════════════════════════════════════════════════════════
  class Fils {
    constructor() { this.p = []; this.l = []; }
    point(x, y, m, fixe) { const q = { x, y, px: x, py: y, im: fixe ? 0 : 1 / (m || 1), fx: 0, fy: 0, colle: null }; this.p.push(q); return q; }
    lien(a, b, o) {
      o = o || {};
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      const k = { a, b, rest: (o.rest != null ? o.rest : L * (o.prec != null ? o.prec : 1)), raideur: o.raideur != null ? o.raideur : 1, cable: o.cable !== false, type: o.type || 'sec', actif: true, larg: o.larg || 1 };
      this.l.push(k); return k;
    }
    pas(dt, g, amort, iter) {
      const P = this.p, dt2 = dt * dt;
      for (const q of P) {
        if (!q.im) { q.px = q.x; q.py = q.y; continue; }
        const vx = (q.x - q.px) * amort, vy = (q.y - q.py) * amort;
        q.px = q.x; q.py = q.y;
        q.x += vx + q.fx * q.im * dt2; q.y += vy + (g + q.fy * q.im) * dt2;
        q.fx = 0; q.fy = 0;
      }
      for (let it = 0; it < iter; it++) {
        for (const k of this.l) {
          if (!k.actif) continue;
          const a = k.a, b = k.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-9;
          if (k.cable && d < k.rest) continue; // un fil ne pousse pas
          const w = a.im + b.im; if (!w) continue;
          const c = (d - k.rest) / d * k.raideur / w;
          a.x += dx * c * a.im; a.y += dy * c * a.im; b.x -= dx * c * b.im; b.y -= dy * c * b.im;
        }
      }
    }
  }
  // éclat d'un fil fin éclairé par une source (soleil ou lune) : arcs de lumière concentriques autour de la source
  function eclat(x0, y0, x1, y1, lx, ly, net) {
    const tx = x1 - x0, ty = y1 - y0, tl = Math.hypot(tx, ty) || 1;
    const rx = (x0 + x1) * 0.5 - lx, ry = (y0 + y1) * 0.5 - ly, rl = Math.hypot(rx, ry) || 1;
    const c = (tx * rx + ty * ry) / (tl * rl);       // 0 quand le fil est perpendiculaire au rayon venu de la source
    const prox = 1 / (1 + rl * 0.002);
    return 0.18 + 0.82 * Math.exp(-c * c * (net || 40)) * (0.45 + 0.55 * prox);
  }
  class Lot { // segments regroupés par niveau de brillance (un trait par niveau)
    constructor(n) { this.n = n || 10; this.b = []; for (let i = 0; i < this.n; i++) this.b.push([]); }
    vider() { for (const a of this.b) a.length = 0; }
    ajouter(x0, y0, x1, y1, v) { const i = clamp((v * this.n) | 0, 0, this.n - 1); this.b[i].push(x0, y0, x1, y1); }
    tracer(ctx, rgb, alpha, larg, lighter) {
      ctx.lineCap = 'round';
      for (let i = 0; i < this.n; i++) {
        const a = this.b[i]; if (!a.length) continue;
        ctx.globalCompositeOperation = lighter && i > this.n * 0.55 ? 'lighter' : 'source-over';
        ctx.beginPath(); for (let k = 0; k < a.length; k += 4) { ctx.moveTo(a[k], a[k + 1]); ctx.lineTo(a[k + 2], a[k + 3]); }
        ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha(i / (this.n - 1)).toFixed(3) + ')'; ctx.lineWidth = larg; ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 6. CADRE COMMUN DES SCÈNES AUTONOMES : canevas, caméra en mm, fond (décor ou provisoire), boucle, gestes
  // ════════════════════════════════════════════════════════════════════════════════════════
  const IMAGES = {};
  function chargerDecor(nom, base) {
    if (!nom) return null;
    const cle = (base || '') + nom;
    if (IMAGES[cle]) return IMAGES[cle];
    const img = new Image(); img.decoding = 'async'; img.onerror = () => { img._rate = true; };
    img.src = cle; IMAGES[cle] = img; return img;
  }
  function fondCover(ctx, img, w, h, fx, fy) {
    if (!img || !img.complete || !img.naturalWidth || img._rate) return false;
    const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih);
    const dw = iw * k, dh = ih * k, x = clamp(w * 0.5 - dw * (fx == null ? 0.5 : fx), w - dw, 0), y = clamp(h * 0.5 - dh * (fy == null ? 0.5 : fy), h - dh, 0);
    ctx.drawImage(img, x, y, dw, dh); return true;
  }
  // fonds provisoires peints une fois (sous-bois de conifère au jour, forêt de nuit au clair de lune)
  function fondProvisoire(w, h, dpr, sorte) {
    const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w * dpr * 0.5)); c.height = Math.max(2, Math.round(h * dpr * 0.5));
    const g = c.getContext('2d'); g.scale(c.width / w, c.height / h);
    const R = alea(sorte === 'nuit' ? 5 : 9);
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (sorte === 'nuit') { grad.addColorStop(0, '#0b1426'); grad.addColorStop(0.55, '#08101d'); grad.addColorStop(1, '#04070d'); }
    else { grad.addColorStop(0, '#2b3a2a'); grad.addColorStop(0.5, '#1c2a1d'); grad.addColorStop(1, '#101a12'); }
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const tach = sorte === 'nuit' ? ['rgba(70,100,150,A)', 'rgba(40,70,110,A)', 'rgba(150,170,210,A)'] : ['rgba(220,190,120,A)', 'rgba(120,150,90,A)', 'rgba(250,230,170,A)'];
    for (let i = 0; i < 70; i++) {
      const x = R() * w, y = R() * h, r = (14 + 80 * R() * R()) * Math.min(w, h) / 500;
      const gg = g.createRadialGradient(x, y, 0, x, y, r), col = tach[i % 3], a = (sorte === 'nuit' ? 0.05 : 0.08) + R() * 0.14;
      gg.addColorStop(0, col.replace('A', a.toFixed(2))); gg.addColorStop(1, col.replace('A', '0')); g.fillStyle = gg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // aiguilles ou feuilles floues sur les bords
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const bord = R() < 0.5, x0 = bord ? R() * w * 0.25 : w - R() * w * 0.25, y0 = R() * h, a = R() * TAU, L = (40 + 90 * R()) * Math.min(w, h) / 500;
      g.strokeStyle = sorte === 'nuit' ? `rgba(16,28,44,${0.5 + R() * 0.4})` : `rgba(18,30,18,${0.45 + R() * 0.45})`;
      g.lineWidth = (3 + R() * 7) * Math.min(w, h) / 500;
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.cos(a) * L * 0.5 + 10, y0 + Math.sin(a) * L * 0.5, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); g.stroke();
    }
    if (sorte === 'nuit') for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(220,230,255,${0.2 + R() * 0.5})`; g.fillRect(R() * w, R() * h * 0.5, 1, 1); }
    return c;
  }
  // une source de lumière (soleil bas ou lune) : halo
  function haloSource(ctx, w, h, sx, sy, nuit, force) {
    const R = Math.max(w, h) * (nuit ? 0.7 : 0.9), g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
    if (nuit) { g.addColorStop(0, `rgba(235,240,255,${0.9 * force})`); g.addColorStop(0.03, `rgba(200,215,255,${0.35 * force})`); g.addColorStop(0.2, `rgba(90,120,190,${0.1 * force})`); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { g.addColorStop(0, `rgba(255,246,214,${0.8 * force})`); g.addColorStop(0.06, `rgba(255,214,140,${0.4 * force})`); g.addColorStop(0.3, `rgba(240,170,90,${0.12 * force})`); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  }

  function Cadre(canvas, scene, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const C = { canvas, ctx, w: 1, h: 1, dpr: 1, pxmm: 4, ox: 0, oy: 0, t: 0, scene, decor: null, fond: null, ferme: false, dernier: 0, vitesse: 1, pause: false, opts };
    C.mm2px = (x, y) => [C.ox + x * C.pxmm, C.oy + y * C.pxmm];
    C.px2mm = (x, y) => [(x - C.ox) / C.pxmm, (y - C.oy) / C.pxmm];
    C.portrait = () => C.h > C.w * 1.05;
    C.redim = () => {
      const r = canvas.getBoundingClientRect(); C.w = Math.max(10, r.width || canvas.clientWidth || 390); C.h = Math.max(10, r.height || canvas.clientHeight || 844);
      C.dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(C.w * C.dpr); canvas.height = Math.round(C.h * C.dpr);
      // la scène définit sa boîte en mm (selon l'orientation) ; on la cadre avec une marge : pas de gros plan
      // marges de l'interface (médaillon en haut, dock et tiroir en bas) : la scène se cadre dans ce qui reste
      const box = scene.boite(C.portrait()), mg = opts.marges || (C.portrait() ? { haut: 64, bas: 150 } : { haut: 56, bas: 96 });
      C.haut = mg.haut; C.bas = mg.bas;
      const hu = Math.max(80, C.h - mg.haut - mg.bas);
      C.pxmm = Math.min(C.w / box.w, hu / box.h) * (opts.zoom || 1);
      C.ox = C.w * 0.5 - box.cx * C.pxmm; C.oy = mg.haut + hu * 0.5 - box.cy * C.pxmm;
      C.fond = fondProvisoire(C.w, C.h, C.dpr, scene.nuit ? 'nuit' : 'jour');
      if (scene.redim) scene.redim(C);
    };
    // décor : url donnée (IMAGES_AR.fonds), ou nom de l'espèce sous `base` (banc) ; sinon fond provisoire peint
    C.decor = opts.decorUrl ? chargerDecor(opts.decorUrl, '') : (opts.base != null ? chargerDecor(scene.decor, opts.base) : null);
    // fond préparé une fois par taille : décor cadré sur le point d'intérêt de la scène, exposition relevée
    // (les décors de nuit sont très sombres), puis bas assombri pour que la légende et les commandes se lisent
    C.preparer = () => {
      const pret = C.decor && C.decor.complete && C.decor.naturalWidth && !C.decor._rate;
      const cle = (pret ? 'i' : 'p') + C.w + 'x' + C.h;
      if (C.fondPret && C.fondPret.cle === cle) return C.fondPret.c;
      const k = Math.min(1.5, C.dpr), c = document.createElement('canvas'); c.width = Math.round(C.w * k); c.height = Math.round(C.h * k);
      const g = c.getContext('2d'); g.scale(k, k);
      if (pret) {
        const f = (scene.focus && scene.focus(C.portrait())) || [0.5, 0.5];
        fondCover(g, C.decor, C.w, C.h, f[0], f[1]);
        const ex = scene.exposition || 0;
        if (ex > 0) { g.globalCompositeOperation = 'screen'; g.globalAlpha = ex; fondCover(g, C.decor, C.w, C.h, f[0], f[1]); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
        if (scene.voile) { g.fillStyle = scene.voile; g.fillRect(0, 0, C.w, C.h); }
      } else g.drawImage(C.fond, 0, 0, C.w, C.h);
      const bas = g.createLinearGradient(0, C.h * 0.45, 0, C.h);
      bas.addColorStop(0, 'rgba(3,6,8,0)'); bas.addColorStop(0.55, 'rgba(3,6,8,0.38)'); bas.addColorStop(1, 'rgba(3,6,8,0.62)');
      g.fillStyle = bas; g.fillRect(0, 0, C.w, C.h);
      const haut = g.createLinearGradient(0, 0, 0, 90); haut.addColorStop(0, 'rgba(3,6,8,0.35)'); haut.addColorStop(1, 'rgba(3,6,8,0)'); g.fillStyle = haut; g.fillRect(0, 0, C.w, 90);
      C.fondPret = { cle, c }; return c;
    };
    C.dessinerFond = () => {
      ctx.save();
      ctx.drawImage(C.preparer(), 0, 0, C.w, C.h);
      const L = scene.lumiere(C); haloSource(ctx, C.w, C.h, L[0], L[1], scene.nuit, scene.nuit ? 0.75 : 0.8);
      ctx.restore();
    };
    const boucle = (now) => {
      if (C.ferme) return;
      const dt = Math.min(0.05, Math.max(0, (now - (C.dernier || now)) / 1000)); C.dernier = now;
      if (!C.pause && !document.hidden) {
        const pasFixe = 1 / 120; C.acc = (C.acc || 0) + dt * C.vitesse; let n = 0;
        while (C.acc >= pasFixe && n < 12) { scene.pas(pasFixe, C); C.t += pasFixe; C.acc -= pasFixe; n++; }
        if (n === 12) C.acc = 0;
      }
      ctx.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
      C.dessinerFond(); scene.dessiner(ctx, C);
      C.raf = requestAnimationFrame(boucle);
    };
    const toucher = (e) => {
      const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      if (scene.toucher) scene.toucher(x, y, C);
    };
    C.redim(); scene.ouvrir(C);
    const onR = () => C.redim();
    window.addEventListener('resize', onR); canvas.addEventListener('pointerdown', toucher);
    if (!opts.sansBoucle) C.raf = requestAnimationFrame(boucle);
    C.fermer = () => { C.ferme = true; cancelAnimationFrame(C.raf); window.removeEventListener('resize', onR); canvas.removeEventListener('pointerdown', toucher); if (scene.fermer) scene.fermer(C); };
    C.avancer = (sec) => { const p = 1 / 120; for (let t = 0; t < sec; t += p) { scene.pas(p, C); C.t += p; } }; // pour les captures et l'état chaud
    C.rendre = () => { ctx.setTransform(C.dpr, 0, 0, C.dpr, 0, 0); C.dessinerFond(); scene.dessiner(ctx, C); };
    return C;
  }

  // petit insecte volant (moucheron, papillon de nuit) : silhouette simple vue de dessus
  function dessinerInsecte(ctx, type, x, y, s, ang, t, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha *= alpha == null ? 1 : alpha;
    if (type === 'papillon') {
      const bat = 0.35 + 0.65 * Math.abs(Math.sin(t * 28));
      for (const sg of [-1, 1]) {
        ctx.save(); ctx.scale(1, sg * bat);
        const g = ctx.createLinearGradient(0, 0, 0, 10 * s); g.addColorStop(0, 'rgba(150,135,115,0.95)'); g.addColorStop(1, 'rgba(90,78,64,0.75)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(1.5 * s, 0); ctx.bezierCurveTo(3 * s, 4 * s, 2 * s, 11 * s, -2 * s, 11.5 * s); ctx.bezierCurveTo(-5 * s, 9 * s, -5.5 * s, 3 * s, -3 * s, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(210,200,180,0.35)'; ctx.beginPath(); ctx.ellipse(-1 * s, 6 * s, 1.2 * s, 1.6 * s, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#5b4c3c'; ctx.beginPath(); ctx.ellipse(-1.5 * s, 0, 5 * s, 1.3 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(120,105,90,0.9)'; ctx.lineWidth = Math.max(0.4, 0.25 * s);
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(3 * s, sg * 0.5 * s); ctx.quadraticCurveTo(5 * s, sg * 2.5 * s, 6.5 * s, sg * 3.5 * s); ctx.stroke(); }
    } else if (type === 'fourmi') {
      ctx.fillStyle = '#1f1712';
      ctx.beginPath(); ctx.ellipse(-2.4 * s, 0, 1.6 * s, 1.2 * s, 0, 0, TAU); ctx.ellipse(0, 0, 1.1 * s, 0.6 * s, 0, 0, TAU); ctx.ellipse(1.8 * s, 0, 0.9 * s, 0.8 * s, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1f1712'; ctx.lineWidth = Math.max(0.4, 0.22 * s);
      for (let i = 0; i < 3; i++) for (const sg of [-1, 1]) { const ph = Math.sin(t * 18 + i * 2 + (sg > 0 ? PI : 0)) * 0.4; ctx.beginPath(); ctx.moveTo((i - 1) * 0.6 * s, 0); ctx.lineTo((i - 1) * 1.2 * s + ph * s, sg * 2.4 * s); ctx.stroke(); }
    } else { // moucheron
      const bat = 0.4 + 0.6 * Math.abs(Math.sin(t * 60));
      ctx.fillStyle = 'rgba(220,225,235,0.45)';
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-0.6 * s, sg * 1.4 * s * bat, 1.9 * s, 0.8 * s, sg * 0.4, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.ellipse(0, 0, 1.7 * s, 0.6 * s, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // ── Soie lumineuse : fils plus fins que le pixel rendus par couverture (alpha ∝ largeur), éclat anisotrope selon
  //    l'orientation du fil par rapport à la source (arcs de lumière autour du soleil ou de la lune), diffusion vers
  //    l'avant près de la source ; la soie cribellée est plus large, laineuse et mate. Courbes subdivisées : l'éclat glisse.
  const LOT_SEC = new Lot(12), LOT_CRIB = new Lot(10);
  function ajouterFil(lot, x0, y0, x1, y1, Lx, Ly, net, cx, cy) {
    const n = cx == null ? Math.max(1, Math.min(8, Math.round(Math.hypot(x1 - x0, y1 - y0) / 16))) : Math.max(2, Math.min(10, Math.round(Math.hypot(x1 - x0, y1 - y0) / 10)));
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      let qx, qy;
      if (cx == null) { qx = x0 + (x1 - x0) * t; qy = y0 + (y1 - y0) * t; }
      else { const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; qx = a * x0 + b * cx + c * x1; qy = a * y0 + b * cy + c * y1; }
      const mx = (px + qx) * 0.5, my = (py + qy) * 0.5, dist = Math.hypot(mx - Lx, my - Ly);
      const avant = Math.exp(-dist / 260); // diffusion vers l'avant : la soie s'allume près de la source
      const v = clamp(0.1 + 0.95 * (eclat(px, py, qx, qy, Lx, Ly, net) - 0.18) / 0.82 * (0.55 + 0.45 * avant) + 0.25 * avant, 0, 1);
      lot.ajouter(px, py, qx, qy, v); px = qx; py = qy;
    }
  }
  function tracerSoie(ctx, nuit, densite) {
    const d = densite || 1;
    const sec = nuit ? '205,222,255' : '255,240,212', crib = nuit ? '215,228,255' : '246,244,236';
    LOT_CRIB.tracer(ctx, crib, v => (0.03 + 0.16 * v) * d, 3.0, false);           // duvet de laine (halo large et pâle)
    LOT_CRIB.tracer(ctx, crib, v => (0.06 + 0.55 * v * v) * d, 1.15, true);        // âme cribellée
    LOT_SEC.tracer(ctx, sec, v => (0.05 + 0.95 * Math.pow(v, 2.2)) * d, 0.62, true); // soie sèche : presque invisible hors des reflets
    LOT_SEC.vider(); LOT_CRIB.vider();
  }
  // perles de rosée (jour) ou de lune (nuit) : sprite de goutte réfractive (cœur transparent, bord clair, point spéculaire)
  const PERLES = {};
  function spritePerle(nuit) {
    const k = nuit ? 'n' : 'j'; if (PERLES[k]) return PERLES[k];
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d');
    const glow = g.createRadialGradient(24, 24, 0, 24, 24, 24); glow.addColorStop(0, nuit ? 'rgba(180,205,255,0.35)' : 'rgba(255,230,170,0.35)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 48, 48);
    const b = g.createRadialGradient(24, 26, 2, 24, 24, 12);
    b.addColorStop(0, nuit ? 'rgba(30,45,80,0.25)' : 'rgba(60,70,40,0.2)'); b.addColorStop(0.7, nuit ? 'rgba(120,150,210,0.35)' : 'rgba(230,220,170,0.35)'); b.addColorStop(0.92, nuit ? 'rgba(225,235,255,0.95)' : 'rgba(255,250,225,0.95)'); b.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = b; g.beginPath(); g.arc(24, 24, 12, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,1)'; g.beginPath(); g.arc(20, 20, 2.6, 0, TAU); g.fill();
    g.fillStyle = nuit ? 'rgba(200,220,255,0.6)' : 'rgba(255,235,190,0.6)'; g.beginPath(); g.ellipse(27, 30, 3.5, 1.6, -0.5, 0, TAU); g.fill();
    PERLES[k] = c; return c;
  }
  function dessinerPerle(ctx, x, y, r, eclatV, nuit) {
    if (r < 0.35) return;
    const R = Math.max(0.9, r) * 2; // le sprite porte un halo autour de la goutte
    ctx.globalAlpha = clamp(0.35 + 0.75 * eclatV, 0, 1);
    ctx.drawImage(spritePerle(nuit), x - R, y - R, R * 2, R * 2);
    ctx.globalAlpha = 1;
  }
  // fil cribellé : laineux, bleuté, mat (deux passes : âme fine et duvet pointillé)
  function traitCribelle(ctx, pts, pxmm, alpha, nuit) {
    if (pts.length < 4) return;
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); for (let k = 0; k < pts.length; k += 4) { ctx.moveTo(pts[k], pts[k + 1]); ctx.lineTo(pts[k + 2], pts[k + 3]); }
    ctx.strokeStyle = nuit ? `rgba(170,195,240,${0.12 * alpha})` : `rgba(205,222,245,${0.14 * alpha})`; ctx.lineWidth = Math.max(1.3, 0.35 * pxmm); ctx.stroke();
    ctx.setLineDash([0.5, Math.max(1.2, 0.3 * pxmm)]); ctx.lineDashOffset = 0.3;
    ctx.strokeStyle = nuit ? `rgba(210,225,255,${0.3 * alpha})` : `rgba(240,246,255,${0.32 * alpha})`; ctx.lineWidth = Math.max(1.1, 0.28 * pxmm); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); for (let k = 0; k < pts.length; k += 4) { ctx.moveTo(pts[k], pts[k + 1]); ctx.lineTo(pts[k + 2], pts[k + 3]); }
    ctx.strokeStyle = nuit ? `rgba(225,235,255,${0.38 * alpha})` : `rgba(250,252,255,${0.4 * alpha})`; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.restore();
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 7. SCÈNE : L'HYPTIOTE ET SA TOILE-FRONDE (jour, rameau de conifère)
  //    Repère local : apex de la toile en (0,0), la toile s'ouvre vers +x (rotée vers le bas en portrait).
  //    Quatre rayons secs, une quinzaine de fils cribellés en travers ; un fil de contrôle de l'apex à l'araignée,
  //    qui le tient avec les pattes avant ; derrière elle, un fil vers le rameau dont elle garde une boucle lâche.
  //    Elle tend (raccourcit le fil de contrôle), puis relâche la boucle : la tension de la toile la projette.
  // ════════════════════════════════════════════════════════════════════════════════════════
  function sceneHyptiote() {
    const rnd = alea(11); // hasard reproductible (captures, voyage)
    const S = {
      id: 'hyptiote', nuit: false, decor: 'ar-hyptiote.png', etat: 'tendre', te: 0, coups: 0,
      exposition: 0.42, voile: 'rgba(40,46,20,0.06)',
      focus(portrait) { return portrait ? [0.86, 0.55] : [0.5, 0.5]; }, // le rameau d'if du bas à droite reste dans le cadre
      boite(portrait) { return portrait ? { w: 120, h: 210, cx: 0, cy: 55 } : { w: 230, h: 130, cx: 55, cy: 0 }; },
      lumiere(C) { return C.portrait() ? [C.w * 0.8, C.h * 0.16] : [C.w * 0.85, C.h * 0.12]; },
    };
    const RANGS = 15, LONG = 120, OUV = 0.52; // longueur des rayons (mm), demi-ouverture du triangle (rad)
    let F, apex, ancresLoin, noeuds, rayons, rangs, ctrl, corde, prise, proie, araignee, rot, sac;
    function construire(C) {
      rot = C.portrait() ? PI / 2 : 0;
      const R = (x, y) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
      F = new Fils();
      // rameau (repère local) : l'araignée est entre l'apex et un point du rameau, à -22 mm
      const [tx, ty] = R(-34, -4); S.rameau = { x: tx, y: ty };
      const ancreR = F.point(tx, ty, 1, true);
      apex = F.point(...R(0, 0), 0.6);
      ancresLoin = []; noeuds = []; rayons = []; rangs = [];
      const angs = [-OUV, -OUV / 3, OUV / 3, OUV];
      for (let r = 0; r < 4; r++) {
        const a = angs[r] + (r === 1 ? 0.03 : 0);
        const L = LONG * (1 - 0.06 * Math.abs(r - 1.5));
        const fin = F.point(...R(Math.cos(a) * L, Math.sin(a) * L), 1, true); ancresLoin.push(fin);
        const col = [];
        for (let k = 0; k < RANGS; k++) {
          const u = 0.3 + 0.7 * (k / (RANGS - 1)) * (0.98 + 0.04 * Math.sin(k * 3 + r));
          col.push(F.point(...R(Math.cos(a) * L * u, Math.sin(a) * L * u), 0.08));
        }
        noeuds.push(col);
        let prev = apex; const seg = [];
        for (const q of col) { seg.push(F.lien(prev, q, { prec: 0.955, raideur: 0.7, type: 'sec' })); prev = q; }
        seg.push(F.lien(prev, fin, { prec: 0.955, raideur: 0.7, type: 'sec' })); rayons.push(seg);
      }
      // fils cribellés en travers (un léger mou : ils pendent un peu)
      for (let k = 0; k < RANGS; k++) for (let r = 0; r < 3; r++) rangs.push(F.lien(noeuds[r][k], noeuds[r + 1][k], { prec: 0.995, raideur: 0.6, type: 'crib' }));
      // rosée fine et irrégulière sur la laine cribellée (pas de colliers réguliers : pas de glu) ; quelques gouttes plus
      // grosses sur les rayons secs
      const Rp = alea(57);
      for (const k of rangs) { k.perles = []; const n = Math.floor(Rp() * 3.2); for (let i = 0; i < n; i++) k.perles.push([0.1 + 0.8 * Rp(), 0.05 + 0.2 * Rp() * Rp()]); }
      for (const seg of rayons) for (const k of seg) { k.perles = []; if (Rp() < 0.3) k.perles.push([0.2 + 0.6 * Rp(), 0.12 + 0.22 * Rp()]); }
      // l'araignée : point lourd ; fil de contrôle vers l'apex ; corde (avec boucle lâche) vers le rameau
      const [sx, sy] = R(-13, -1.5);
      araignee = F.point(sx, sy, 6);
      ctrl = F.lien(araignee, apex, { rest: Math.hypot(apex.x - sx, apex.y - sy) * 0.97, type: 'sec' });
      corde = F.lien(ancreR, araignee, { rest: Math.hypot(sx - tx, sy - ty), type: 'sec' });
      S.corde0 = corde.rest; S.ctrl0 = ctrl.rest; sac = 0; prise = null; proie = null; S.coups = 0;
      S.etat = 'tendre'; S.te = 0; S.lacher = 0; S.emmail = 0;
      // état chaud : la toile se pose sous tension
      for (let i = 0; i < 360; i++) F.pas(1 / 120, 0, 0.985, 10);
    }
    function nouvelleProie(C, cx, cy) {
      // un moucheron arrive du côté ouvert de la toile, vers un point visé
      const R = (x, y) => [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
      let cible;
      if (cx != null) cible = C.px2mm(cx, cy); else cible = R(55 + rnd() * 45, (rnd() - 0.5) * 30);
      const dep = R(170, (rnd() - 0.5) * 120);
      proie = { x: dep[0], y: dep[1], vx: 0, vy: 0, cible, colle: null, t: 0, debat: 0, emb: 0 };
    }
    S.ouvrir = (C) => { construire(C); S.prochaine = 2.5; legende('L’hyptiote tend sa toile triangulaire : quatre rayons, des fils laineux, et elle au bout du fil.'); };
    S.redim = (C) => { if (F) construire(C); };
    S.toucher = (x, y, C) => { if (!proie && (S.etat === 'tendre' || S.etat === 'affut')) nouvelleProie(C, x, y); };
    S.action = (a, C) => { if (a === 'proie' && !proie && (S.etat === 'tendre' || S.etat === 'affut')) nouvelleProie(C); };
    S.pas = (dt, C) => {
      S.te += dt;
      // vent léger : souffle sur les fils cribellés
      const vent = Math.sin(C.t * 0.7) * 0.6 + Math.sin(C.t * 1.9 + 1) * 0.3;
      for (const col of noeuds) for (const q of col) q.fx += vent * 0.04;
      if (S.etat === 'tendre') { // elle ramène le fil de contrôle : la toile se tend, la boucle grossit
        ctrl.rest = Math.max(S.ctrl0 - 5.5, ctrl.rest - dt * 1.6); sac = S.ctrl0 - ctrl.rest;
        if (ctrl.rest <= S.ctrl0 - 5.5 + 1e-3) { S.etat = 'affut'; S.te = 0; legende('Toile tendue : elle retient une boucle de fil entre ses pattes, prête à lâcher.'); }
      } else if (S.etat === 'affut') {
        S.prochaine -= dt; if (S.prochaine <= 0 && !proie) { nouvelleProie(C); S.prochaine = 7 + rnd() * 5; }
        if (prise && prise.debat > 0.25) { S.etat = 'lacher'; S.te = 0; }
      } else if (S.etat === 'lacher') { // elle lâche la boucle : la toile, tendue comme un ressort, part d'un coup
        if (S.te < dt * 1.5) { corde.rest += sac * 0.55 + 3; ctrl.rest += sac * 0.45; S.coups++; legende(S.coups === 1 ? 'Relâche ! La toile part comme une fronde et s’effondre sur l’insecte.' : 'Encore une secousse : les fils laineux l’enveloppent.'); }
        if (S.te > 1.1) {
          if (S.coups < 3) { S.etat = 'retendre'; S.te = 0; }
          else { S.etat = 'emmailler'; S.te = 0; ctrl.actif = false; corde.actif = false; araignee.im = 0; S.depart = { x: araignee.x, y: araignee.y }; legende('Sans venin, elle rejoint sa proie et l’emmaillote longuement.'); }
        }
      } else if (S.etat === 'retendre') {
        ctrl.rest = Math.max(ctrl.rest - dt * 6, S.ctrl0 - 3); sac = 3;
        if (S.te > 0.6) { S.etat = 'lacher'; S.te = 0; }
      } else if (S.etat === 'emmailler') {
        S.emmail = Math.min(1, S.emmail + dt * 0.18);
        if (S.te > 7) { S.etat = 'refaire'; S.te = 0; legende('Elle découpe le paquet, le rapporte, et retisse ses fils laineux.'); }
      } else if (S.etat === 'refaire') {
        if (S.te > 2.2) { construire(C); S.prochaine = 4; legende('De nouveau tendue : la fronde est armée.'); }
      }
      // la proie vole vers sa cible en zigzaguant, se colle au premier fil cribellé touché
      if (proie && !proie.colle) {
        proie.t += dt;
        const dx = proie.cible[0] - proie.x, dy = proie.cible[1] - proie.y, d = Math.hypot(dx, dy) || 1;
        proie.vx += (dx / d * 40 - proie.vx) * dt * 2 + Math.sin(proie.t * 9) * 30 * dt; proie.vy += (dy / d * 40 - proie.vy) * dt * 2 + Math.cos(proie.t * 7) * 30 * dt;
        proie.x += proie.vx * dt; proie.y += proie.vy * dt;
        for (const k of rangs) {
          const ax = k.a.x, ay = k.a.y, bx = k.b.x, by = k.b.y, vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
          const t = clamp(((proie.x - ax) * vx + (proie.y - ay) * vy) / L2, 0, 1), qx = ax + vx * t, qy = ay + vy * t;
          if ((proie.x - qx) ** 2 + (proie.y - qy) ** 2 < 1.4) { proie.colle = t < 0.5 ? k.a : k.b; prise = proie; proie.ang = Math.atan2(proie.vy, proie.vx); break; }
        }
        if (d < 2 && !proie.colle) proie.cible = [proie.cible[0] + 30, proie.cible[1] + (rnd() - 0.5) * 40];
        if (Math.abs(proie.x) > 400 || Math.abs(proie.y) > 400) proie = null;
      } else if (proie && proie.colle) {
        proie.debat += dt; const q = proie.colle;
        if (S.emmail < 0.6) { q.fx += (rnd() - 0.5) * 40; q.fy += (rnd() - 0.5) * 40; }
        proie.x = q.x; proie.y = q.y;
      }
      F.pas(dt, 0, 0.985, 10);
      // l'araignée : la corde vers le rameau est un câble ; si elle a été projetée, elle revient doucement (elle remonte le fil)
      if (S.etat === 'emmailler' && prise && S.depart) { // elle marche jusqu'à l'apex, puis le long d'un rayon jusqu'à la proie
        const q = prise.colle, k = smooth(0, 1, S.te / 3);
        const x = k < 0.35 ? lerp(S.depart.x, apex.x, k / 0.35) : lerp(apex.x, q.x, (k - 0.35) / 0.65);
        const y = k < 0.35 ? lerp(S.depart.y, apex.y, k / 0.35) : lerp(apex.y, q.y, (k - 0.35) / 0.65);
        araignee.x = araignee.px = x; araignee.y = araignee.py = y;
      }
    };
    S.dessiner = (ctx, C) => {
      const P = (q) => C.mm2px(q.x, q.y);
      const L = S.lumiere(C), mm = C.pxmm;
      const sa = P(araignee), ap = P(apex), rm = P({ x: S.rameau.x, y: S.rameau.y });
      // le rameau d'if, en contre-jour : aiguilles plates sur deux rangs, liseré doré du côté du soleil
      ctx.save(); ctx.lineCap = 'round';
      const rb = C.mm2px(S.rameau.x + (rot ? 34 : -14), S.rameau.y + (rot ? -16 : -34)), re = C.mm2px(S.rameau.x - (rot ? 34 : -20), S.rameau.y + (rot ? 22 : 34));
      const axe = Math.atan2(re[1] - rb[1], re[0] - rb[0]), Rn = alea(23);
      const aig = [];
      for (let i = 0; i < 30; i++) {
        const t = (i + 0.5) / 30, x = lerp(rb[0], re[0], t), y = lerp(rb[1], re[1], t), sg = i % 2 ? 1 : -1;
        const a2 = axe + sg * (1.0 + 0.25 * Rn()) - 0.35, Ln = (13 + 6 * Rn()) * mm * (1 - 0.35 * Math.abs(t - 0.5));
        aig.push([x, y, x + Math.cos(a2) * Ln, y + Math.sin(a2) * Ln, a2]);
      }
      for (const [x, y, ex, ey, a2] of aig) { // limbe sombre, nervure, liseré lumineux
        const nx = Math.cos(a2 + 1.57), ny = Math.sin(a2 + 1.57), w = 0.85 * mm;
        ctx.fillStyle = 'rgba(14,30,14,0.96)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + ex) / 2 + nx * w, (y + ey) / 2 + ny * w, ex, ey); ctx.quadraticCurveTo((x + ex) / 2 - nx * w, (y + ey) / 2 - ny * w, x, y); ctx.fill();
        const lit = Math.max(0, -(nx * (L[0] - x) + ny * (L[1] - y)) / (Math.hypot(L[0] - x, L[1] - y) || 1));
        ctx.strokeStyle = `rgba(214,226,120,${0.25 + 0.55 * lit})`; ctx.lineWidth = Math.max(0.5, 0.18 * mm);
        ctx.beginPath(); ctx.moveTo(x - nx * w * 0.5, y - ny * w * 0.5); ctx.quadraticCurveTo((x + ex) / 2 - nx * w * 0.9, (y + ey) / 2 - ny * w * 0.9, ex, ey); ctx.stroke();
        ctx.strokeStyle = 'rgba(120,150,70,0.45)'; ctx.lineWidth = Math.max(0.4, 0.12 * mm); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
      }
      const gtw = ctx.createLinearGradient(rb[0], rb[1] - 3, rb[0], rb[1] + 3); gtw.addColorStop(0, '#8a643a'); gtw.addColorStop(1, '#2c1d10');
      ctx.strokeStyle = gtw; ctx.lineWidth = Math.max(2, 1.3 * mm); ctx.beginPath(); ctx.moveTo(rb[0], rb[1]); ctx.quadraticCurveTo(rm[0] - 4, rm[1], re[0], re[1]); ctx.stroke();
      ctx.restore();
      // soie : rayons secs, fil de contrôle, corde avec sa boucle lâche, fils cribellés en légère chaînette
      for (const seg of rayons) for (const k of seg) { const a2 = P(k.a), b2 = P(k.b); ajouterFil(LOT_SEC, a2[0], a2[1], b2[0], b2[1], L[0], L[1], 55); }
      if (ctrl.actif || S.etat === 'emmailler') ajouterFil(LOT_SEC, sa[0], sa[1], ap[0], ap[1], L[0], L[1], 55);
      const dSR = Math.hypot(sa[0] - rm[0], sa[1] - rm[1]), mou = Math.max(0, corde.rest * mm - dSR) * 0.35 + sac * mm * 0.45;
      ajouterFil(LOT_SEC, rm[0], rm[1], sa[0], sa[1], L[0], L[1], 55, (rm[0] + sa[0]) / 2, (rm[1] + sa[1]) / 2 + mou);
      const courbes = [];
      for (const k of rangs) {
        const a2 = P(k.a), b2 = P(k.b), lache = k.rest > Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y);
        const cx = (a2[0] + b2[0]) / 2, cy = (a2[1] + b2[1]) / 2 + mm * (lache ? 1.8 : 0.25);
        ajouterFil(LOT_CRIB, a2[0], a2[1], b2[0], b2[1], L[0], L[1], 9, cx, cy); courbes.push([k, a2, b2, cx, cy]);
      }
      tracerSoie(ctx, false, 1);
      // perles de rosée : sur la courbe des fils, plus vives là où le fil brille
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [k, a2, b2, cx, cy] of courbes) for (const [t, r] of k.perles) {
        const q = (1 - t) * (1 - t), w2 = 2 * (1 - t) * t, z = t * t, x = q * a2[0] + w2 * cx + z * b2[0], y = q * a2[1] + w2 * cy + z * b2[1];
        const e = eclat(a2[0], a2[1], b2[0], b2[1], L[0], L[1], 9); dessinerPerle(ctx, x, y, r * mm * 2.6, (e - 0.18) / 0.82 * 0.8 + 0.2 * Math.sin(C.t * 2 + x), false);
      }
      for (const seg of rayons) for (const k of seg) for (const [t, r] of k.perles) {
        const a2 = P(k.a), b2 = P(k.b); dessinerPerle(ctx, lerp(a2[0], b2[0], t), lerp(a2[1], b2[1], t), r * mm * 2.4, (eclat(a2[0], a2[1], b2[0], b2[1], L[0], L[1], 40) - 0.18) / 0.82, false);
      }
      ctx.restore();
      // proie
      if (proie) {
        const p = C.mm2px(proie.x, proie.y), ang = proie.colle ? proie.ang : Math.atan2(proie.vy, proie.vx);
        dessinerInsecte(ctx, 'moucheron', p[0], p[1], C.pxmm * 0.9, ang, C.t, 1 - S.emmail * 0.6);
        if (S.emmail > 0) { ctx.fillStyle = `rgba(235,240,250,${0.7 * S.emmail})`; ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.2 * C.pxmm * S.emmail, 1.4 * C.pxmm * S.emmail, ang, 0, TAU); ctx.fill(); }
      }
      // l'araignée : tête vers l'apex, pattes avant sur le fil de contrôle, pattes arrière tenant la boucle
      const marche = S.etat === 'emmailler' && prise;
      const vise = marche ? (Math.hypot(ap[0] - sa[0], ap[1] - sa[1]) > 3 * C.pxmm && S.te < 1.2 ? ap : P(prise.colle)) : ap;
      const ang = Math.atan2(vise[1] - sa[1], vise[0] - sa[0]) || 0;
      const dir = [Math.cos(ang), Math.sin(ang)], nrm = [-dir[1], dir[0]];
      const pieds = [
        [sa[0] + dir[0] * 5 * mm - nrm[0] * 0.3 * mm, sa[1] + dir[1] * 5 * mm - nrm[1] * 0.3 * mm], [sa[0] + dir[0] * 5.2 * mm + nrm[0] * 0.3 * mm, sa[1] + dir[1] * 5.2 * mm + nrm[1] * 0.3 * mm],
        [sa[0] + dir[0] * 3 * mm - nrm[0] * 1.2 * mm, sa[1] + dir[1] * 3 * mm - nrm[1] * 1.2 * mm], [sa[0] + dir[0] * 3 * mm + nrm[0] * 1.2 * mm, sa[1] + dir[1] * 3 * mm + nrm[1] * 1.2 * mm],
        null, null,
        [sa[0] - dir[0] * 4.2 * mm - nrm[0] * 0.5 * mm, sa[1] - dir[1] * 4.2 * mm - nrm[1] * 0.5 * mm + sac * 0.15 * mm], [sa[0] - dir[0] * 4.2 * mm + nrm[0] * 0.5 * mm, sa[1] - dir[1] * 4.2 * mm + nrm[1] * 0.5 * mm + sac * 0.15 * mm],
      ];
      dessinerAraignee(ctx, 'hyptiote', { x: sa[0], y: sa[1], angle: ang, pxmm: C.pxmm, t: C.t, pieds: marche ? null : pieds, posture: 'apex-tendue', soleil: dirVers(sa, L) });
      // échelle discrète : 1 cm
      echelle(ctx, C);
    };
    return S;
  }
  function dirVers(p, L) { const dx = L[0] - p[0], dy = L[1] - p[1], d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; }
  function echelle(ctx, C) {
    if (!C.opts.echelle) return; // la règle n'apparaît que sur demande (banc : ?echelle)
    const L = 10 * C.pxmm, x = 18, y = (C.haut || 0) + 16;
    ctx.save(); ctx.strokeStyle = 'rgba(240,236,225,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.moveTo(x + L, y - 3); ctx.lineTo(x + L, y + 3); ctx.stroke();
    ctx.fillStyle = 'rgba(240,236,225,0.65)'; ctx.font = '12px "Voyages Sans", system-ui, sans-serif'; ctx.fillText('1 cm', x + L + 6, y + 3.5); ctx.restore();
  }

  // feuille vernissée au clair de lune (limbe sombre, nervures, reflet de lune le long de la nervure) ; p0 → p1 = pétiole → pointe
  // Vraies feuilles (IMAGES_AR.feuilles) passées au clair de lune : la luminance de la photo sert de relief (estampage dans la
  // direction de la lune, comme le sol de la Fourmilière), la couleur devient un vert-bleu de nuit, et un lustre large suit le bombé.
  const FEUILLES = { im: null, cache: new Map() };
  function feuilleNuit(idx, lx, ly) { // lx, ly : direction de la lune dans le repère de la feuille (pétiole à gauche)
    const I = typeof IMAGES_AR !== 'undefined' && IMAGES_AR && IMAGES_AR.feuilles; if (!I) return null;
    if (!FEUILLES.im) { FEUILLES.im = new Image(); FEUILLES.im.src = I.image; }
    const im = FEUILLES.im; if (!im.complete || !im.naturalWidth) return null;
    const q = Math.round(Math.atan2(ly, lx) / TAU * 12), cle = idx + ':' + q; let c = FEUILLES.cache.get(cle); if (c) return c;
    const [rx, ry, w, h] = I.rects[idx], ux = Math.cos(q / 12 * TAU), uy = Math.sin(q / 12 * TAU);
    c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, rx, ry, w, h, 0, 0, w, h);
    let D; try { D = g.getImageData(0, 0, w, h); } catch (e) { return null; }
    const d = D.data, l = new Float32Array(w * h); for (let k = 0; k < w * h; k++) l[k] = (d[k * 4] * 0.3 + d[k * 4 + 1] * 0.55 + d[k * 4 + 2] * 0.15) / 255 * (d[k * 4 + 3] / 255);
    const lire = (x, y) => l[clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x; if (!d[k * 4 + 3]) continue;
      const v = l[k], rel = clamp((lire(x - ux * 2.2, y - uy * 2.2) - lire(x + ux * 2.2, y + uy * 2.2)) * -2.4, -0.6, 1);
      const px = (x / w - 0.5) * 2, py = (y / h - 0.5) * 2, cote = 0.5 + 0.5 * clamp(px * ux * 0.5 + py * uy, -1, 1);           // le demi-limbe tourné vers la lune
      const lustre = Math.exp(-Math.pow((py - uy * 0.42) * 2.6, 2) - Math.pow((px - ux * 0.25) * 1.25, 2));
      const m = (0.35 + 0.75 * cote) * (1 + 0.55 * Math.min(0, rel)), s = Math.max(0, rel) * (0.35 + 0.65 * cote) + lustre * (0.1 + 0.35 * v);
      d[k * 4] = clamp(4 + 52 * v * m + 100 * s, 0, 255); d[k * 4 + 1] = clamp(12 + 106 * v * m + 134 * s, 0, 255); d[k * 4 + 2] = clamp(20 + 120 * v * m + 184 * s, 0, 255);
    }
    g.putImageData(D, 0, 0); FEUILLES.cache.set(cle, c); return c;
  }
  // pose une feuille réelle de p0 (pétiole) à p1 (pointe) ; rend false tant que l'image n'est pas prête
  function poserFeuille(ctx, idx, x0, y0, x1, y1, larg, L, alpha, miroir) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, vx = L[0] - mx, vy = L[1] - my, sg = miroir ? -1 : 1;
    const c = feuilleNuit(idx, vx * Math.cos(a) + vy * Math.sin(a), sg * (-vx * Math.sin(a) + vy * Math.cos(a))); if (!c) return false;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.scale(l / c.width, sg * larg / c.height); ctx.globalAlpha *= alpha == null ? 1 : alpha; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, -c.height / 2); ctx.restore(); return true;
  }
  function feuilleLune(ctx, x0, y0, x1, y1, larg, L, teinte, idx) {
    if (idx != null && poserFeuille(ctx, idx, x0, y0, x1, y1, larg * 1.5, L)) return;
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = larg / 2;
    const bord = (sg) => { ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + dx * 0.25 + nx * w * sg * 1.1, y0 + dy * 0.25 + ny * w * sg * 1.1, x0 + dx * 0.75 + nx * w * sg * 0.9, y0 + dy * 0.75 + ny * w * sg * 0.9, x1, y1); };
    ctx.save(); ctx.beginPath(); bord(1); ctx.bezierCurveTo(x0 + dx * 0.75 - nx * w * 0.9, y0 + dy * 0.75 - ny * w * 0.9, x0 + dx * 0.25 - nx * w * 1.1, y0 + dy * 0.25 - ny * w * 1.1, x0, y0); ctx.closePath();
    const g = ctx.createLinearGradient(x0 + nx * w, y0 + ny * w, x0 - nx * w, y0 - ny * w);
    g.addColorStop(0, teinte[0]); g.addColorStop(0.5, teinte[1]); g.addColorStop(1, teinte[2]); ctx.fillStyle = g; ctx.fill();
    ctx.clip();
    // reflet de lune : bande claire légèrement décalée de la nervure, du côté de la lune
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, sgL = Math.sign(nx * (L[0] - mx) + ny * (L[1] - my)) || 1;
    const rx = mx + nx * w * 0.35 * sgL, ry = my + ny * w * 0.35 * sgL, rg = ctx.createRadialGradient(rx, ry, 0, rx, ry, l * 0.45);
    rg.addColorStop(0, 'rgba(190,215,255,0.07)'); rg.addColorStop(1, 'rgba(190,215,255,0)'); ctx.fillStyle = rg; ctx.fillRect(Math.min(x0, x1) - w * 2, Math.min(y0, y1) - w * 2, Math.abs(dx) + w * 4, Math.abs(dy) + w * 4);
    // éclat vernissé : un trait de lune étroit et doux sur le bombé du limbe, du côté de la lune
    ctx.lineCap = 'round';
    for (const [lw, al] of [[0.14, 0.05], [0.05, 0.14]]) {
      ctx.strokeStyle = `rgba(205,225,255,${al})`; ctx.lineWidth = Math.max(0.8, larg * lw); ctx.beginPath();
      ctx.moveTo(x0 + dx * 0.15 + nx * w * 0.45 * sgL, y0 + dy * 0.15 + ny * w * 0.45 * sgL);
      ctx.quadraticCurveTo(x0 + dx * 0.5 + nx * w * 0.62 * sgL, y0 + dy * 0.5 + ny * w * 0.62 * sgL, x0 + dx * 0.85 + nx * w * 0.3 * sgL, y0 + dy * 0.85 + ny * w * 0.3 * sgL); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(170,200,235,0.2)'; ctx.lineWidth = Math.max(0.6, larg * 0.025); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.lineWidth = Math.max(0.4, larg * 0.012); ctx.strokeStyle = 'rgba(150,180,220,0.1)';
    for (let i = 1; i < 9; i++) { const t = i / 9, bx = x0 + dx * t, by = y0 + dy * t; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + nx * w * 0.5 * sg + dx * 0.04, by + ny * w * 0.5 * sg + dy * 0.04, bx + nx * w * 0.95 * sg + dx * 0.1, by + ny * w * 0.95 * sg + dy * 0.1); ctx.stroke(); } }
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,220,255,0.28)'; ctx.lineWidth = 0.8; ctx.beginPath(); bord(sgL); ctx.stroke(); // liseré de lune
  }
  // goutte de verre au clair de lune : corps transparent qui réfracte le ciel à l'envers (clair en bas), bord sombre de
  // Fresnel, point spéculaire net tourné vers la lune, petite caustique à l'opposé, halo
  function goutteVerre(ctx, x, y, r, L, force) {
    const dx = L[0] - x, dy = L[1] - y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const h = ctx.createRadialGradient(x, y, 0, x, y, r * 5); h.addColorStop(0, `rgba(170,200,255,${0.28 * force})`); h.addColorStop(1, 'rgba(170,200,255,0)');
    ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const b = ctx.createLinearGradient(x, y - r, x, y + r); b.addColorStop(0, 'rgba(20,30,55,0.55)'); b.addColorStop(0.55, 'rgba(70,95,150,0.45)'); b.addColorStop(1, 'rgba(200,220,255,0.75)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,24,0.6)'; ctx.lineWidth = Math.max(0.5, r * 0.14); ctx.beginPath(); ctx.arc(x, y, r * 0.93, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(x + ux * r * 0.45, y + uy * r * 0.45, Math.max(0.6, r * 0.22), 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(190,215,255,0.55)'; ctx.beginPath(); ctx.ellipse(x - ux * r * 0.5, y - uy * r * 0.5, r * 0.35, r * 0.16, Math.atan2(uy, ux) + PI / 2, 0, TAU); ctx.fill();
    if (force > 0.6) { const st = r * 3 * force; ctx.strokeStyle = 'rgba(230,240,255,0.45)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x + ux * r * 0.45 - st, y + uy * r * 0.45); ctx.lineTo(x + ux * r * 0.45 + st, y + uy * r * 0.45); ctx.moveTo(x + ux * r * 0.45, y + uy * r * 0.45 - st); ctx.lineTo(x + ux * r * 0.45, y + uy * r * 0.45 + st); ctx.stroke(); }
    ctx.restore();
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 8. SCÈNE : L'ARAIGNÉE À BOLAS (nuit). Un fil horizontal (trapèze), l'araignée suspendue dessous ;
  //    d'une patte de la deuxième paire, elle tient un fil court terminé par une goutte gluante.
  //    Le panache d'odeur (imitation de phéromone) dérive avec le vent ; un papillon mâle le remonte en zigzag.
  // ════════════════════════════════════════════════════════════════════════════════════════
  function sceneBolas() {
    const rnd = alea(12); // hasard reproductible (captures, voyage)
    const S = {
      id: 'bolas', nuit: true, decor: 'ar-nuit.png', etat: 'pendre', te: 0, voirOdeur: true, coups: 0,
      exposition: 0.6, voile: 'rgba(20,40,80,0.1)',
      focus(portrait) { return portrait ? [0.08, 0.45] : [0.3, 0.5]; }, // la grande feuille et la fougère de gauche
      boite(portrait) { return portrait ? { w: 105, h: 150, cx: 4, cy: 2 } : { w: 190, h: 105, cx: 22, cy: -2 }; },
      lumiere(C) { return [C.w * 0.72, C.h * 0.1]; },
    };
    let F, P1, P2, corps, fil, goutte, papillon, odeur, attente, rGoutte;
    const NF = 14, LFIL = 32; // nœuds du fil de la bolas, longueur (mm)
    const GB = 9800 * 0.05; // gravité ralentie (temps de la scène ≈ 4,5 fois plus lent) : le balancement se lit
    function construire() {
      F = new Fils();
      P1 = F.point(-30, -34, 1, true); P2 = F.point(30, -31, 1, true);
      corps = { x: 0, y: -27 }; // le corps pend sous le trapèze
      const main = F.point(5, -24, 1, true); // extrémité de la patte II (cinématique)
      fil = [main];
      for (let i = 1; i <= NF; i++) fil.push(F.point(5 + i * 0.2, -24 + LFIL * i / NF, i === NF ? 4 : 0.06));
      for (let i = 0; i < NF; i++) F.lien(fil[i], fil[i + 1], { rest: LFIL / NF, type: 'sec' });
      goutte = fil[NF]; rGoutte = 1.4;
      S.main = main; attente = 0; papillon = null; S.etat = 'pendre'; S.te = 0; S.tourne = 0; S.balance = 0;
      odeur = [];
      for (let i = 0; i < 360; i++) F.pas(1 / 120, GB, 0.99, 8);
    }
    function nouveauPapillon(C, x, y) {
      const dep = x != null ? C.px2mm(x, y) : [140 + rnd() * 40, -60 + rnd() * 90];
      papillon = { x: dep[0], y: dep[1], vx: -10, vy: 0, t: 0, colle: false, perdu: 0, ang: PI };
    }
    S.ouvrir = (C) => { construire(); S.prochain = 4; legende('Pas de toile : un fil, une goutte gluante au bout, et une odeur de papillon femelle.'); };
    S.toucher = (x, y, C) => { if (!papillon && S.etat !== 'manger') nouveauPapillon(C, x, y); };
    S.action = (a, C) => {
      if (a === 'papillon' && !papillon && S.etat !== 'manger') nouveauPapillon(C);
      if (a === 'odeur') { S.voirOdeur = !S.voirOdeur; legende(S.voirOdeur ? 'Le panache d’odeur rendu visible : pour nous, il est invisible.' : 'Odeur cachée : la nuit telle que nous la voyons.'); }
    };
    S.pas = (dt, C) => {
      S.te += dt; attente += dt;
      const vent = 14 + 6 * Math.sin(C.t * 0.3); // mm/s vers la droite : le panache s'étire à droite
      // panache d'odeur : bouffées émises par l'araignée, qui dérivent et s'étalent
      if (S.etat !== 'manger' && rnd() < dt * 9) odeur.push({ x: corps.x + 3, y: corps.y + 2, vx: vent * (0.7 + rnd() * 0.6), vy: (rnd() - 0.5) * 4, age: 0, vie: 7 + rnd() * 4 });
      for (const o of odeur) { o.age += dt; o.x += o.vx * dt; o.y += o.vy * dt + Math.sin(o.age * 1.3 + o.vie) * 3 * dt; }
      odeur = odeur.filter(o => o.age < o.vie);
      // le papillon remonte le panache en zigzag ; à portée, elle fait tournoyer la bolas
      if (!papillon) { S.prochain -= dt; if (S.prochain <= 0 && S.etat === 'pendre') { nouveauPapillon(C); S.prochain = 10 + rnd() * 6; legende('Un papillon de nuit mâle a senti l’odeur : il remonte le panache en zigzag.'); } }
      if (papillon && papillon.rate) { const p = papillon; p.t += dt; p.vy -= 10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ang = Math.atan2(p.vy, p.vx); if (p.x > 260 || p.y < -220) papillon = null; }
      else if (papillon && !papillon.colle) {
        const p = papillon; p.t += dt;
        const cible = { x: corps.x + 9, y: corps.y + 24 };
        const dx = cible.x - p.x, dy = cible.y - p.y, d = Math.hypot(dx, dy) || 1;
        const zig = Math.sin(p.t * 3.1) * 55 * clamp(d / 80, 0.2, 1);
        p.vx += (dx / d * 55 - p.vx) * dt * 1.5; p.vy += (dy / d * 55 + zig - p.vy) * dt * 1.5;
        p.x += p.vx * dt; p.y += p.vy * dt; p.ang = Math.atan2(p.vy, p.vx);
        if (d < 55 && S.etat === 'pendre') { S.etat = 'tournoyer'; S.te = 0; legende('Elle sent le battement d’ailes et fait tournoyer la goutte.'); }
        const gd = Math.hypot(goutte.x - p.x, goutte.y - p.y);
        if (gd < rGoutte + 3.2 && !p.rate) {
          if (S.coups++ % 3 !== 1) { p.colle = true; S.etat = 'prise'; S.te = 0; goutte.im = 1 / 9; legende('Collé ! La goutte, très visqueuse, retient le papillon malgré ses écailles.'); }
          else { p.rate = true; p.vx = 80; p.vy = -60; S.etat = 'pendre'; legende('Raté : le papillon a frôlé la goutte et s’échappe. Elle attendra le suivant.'); }
        }
        if (d < 4) p.perdu += dt; if (p.perdu > 1.5 || S.te > 14 && S.etat === 'tournoyer') { p.vx = 60; p.vy = -40; S.etat = 'pendre'; }
        if (p.x > 260 || p.x < -200 || Math.abs(p.y) > 220) papillon = null;
      }
      // la main (patte II) : immobile, ou décrit de petits cercles pour lancer la goutte en rond
      const m = S.main;
      if (S.etat === 'tournoyer') {
        S.tourne += dt * 7.5; m.x = 5 + Math.cos(S.tourne) * 2.6; m.y = -24 + Math.sin(S.tourne) * 1.6;
        // elle lance la goutte vers le battement d'ailes qu'elle sent (la patte fouette le fil)
        if (papillon && !papillon.colle) { const dx = papillon.x - goutte.x, dy = papillon.y - goutte.y, d = Math.hypot(dx, dy) || 1; if (d < 45) { goutte.fx += dx / d * 2600; goutte.fy += dy / d * 2600; } }
      }
      else if (S.etat === 'prise') {
        // elle remonte le fil : on raccourcit les segments
        const k = Math.min(1, S.te / 6); for (const l of F.l) l.rest = (LFIL / NF) * (1 - 0.85 * k);
        if (papillon) { papillon.x = goutte.x; papillon.y = goutte.y + 2; papillon.t += dt; goutte.fx += (rnd() - 0.5) * 900 * (1 - k); }
        if (S.te > 7) { S.etat = 'manger'; S.te = 0; legende('Elle mord, emmaillote, et mangera plus tard.'); }
      } else if (S.etat === 'manger') {
        if (S.te > 4) { construire(); papillon = null; S.prochain = 5; legende('Nouvelle goutte, nouvelle odeur : l’attente recommence.'); }
      } else { m.x = lerp(m.x, 5, dt * 3); m.y = lerp(m.y, -24, dt * 3); }
      // sans prise au bout d'un moment, elle mange la goutte et en refait une (une demi-heure en vrai)
      if (S.etat === 'pendre' && attente > 40 && !papillon) {
        S.etat = 'manger'; S.te = 0; legende('Rien depuis une demi-heure : elle remonte la goutte, la mange, et en file une neuve.');
      }
      if (S.etat === 'manger' && S.te < 3) rGoutte = Math.max(0.2, 1.4 * (1 - S.te / 3)); else if (S.etat !== 'manger') rGoutte = lerp(rGoutte, 1.4, dt);
      m.px = m.x; m.py = m.y;
      F.pas(dt, GB, 0.992, 8);
    };
    S.dessiner = (ctx, C) => {
      const L = S.lumiere(C), mm = C.pxmm;
      const p1 = C.mm2px(P1.x, P1.y), p2 = C.mm2px(P2.x, P2.y), cb = C.mm2px(corps.x, corps.y);
      // rameau et feuille vernissée d'où part le trapèze
      ctx.save(); ctx.lineCap = 'round';
      const r0 = C.mm2px(-62, -50), r1 = C.mm2px(62, -46), rc = C.mm2px(0, -58);
      ctx.strokeStyle = '#141c24'; ctx.lineWidth = Math.max(2, 1.6 * mm); ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.quadraticCurveTo(rc[0], rc[1], r1[0], r1[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(170,195,235,0.4)'; ctx.lineWidth = Math.max(0.6, 0.3 * mm); ctx.beginPath(); ctx.moveTo(r0[0], r0[1] - 0.6 * mm); ctx.quadraticCurveTo(rc[0], rc[1] - 0.6 * mm, r1[0], r1[1] - 0.6 * mm); ctx.stroke();
      ctx.restore();
      const fa = C.mm2px(-46, -52), fb = C.mm2px(-26, -33);
      feuilleLune(ctx, fa[0], fa[1], fb[0], fb[1], 13 * mm, L, ['#10201c', '#08120f', '#040a09'], 1);
      const fc = C.mm2px(30, -49), fd = C.mm2px(48, -30);
      feuilleLune(ctx, fc[0], fc[1], fd[0], fd[1], 10 * mm, L, ['#132220', '#091412', '#050b0a'], 4);
      // panache d'odeur (visible si l'option est active) : la « vraie » scène est invisible à nos yeux
      if (S.voirOdeur) { // rendu sur une couche au quart de la résolution puis agrandi : un voile doux, sans grain
        const k = 0.25, cw = Math.max(4, Math.ceil(C.w * k)), ch = Math.max(4, Math.ceil(C.h * k));
        if (!S.couche || S.couche.width !== cw || S.couche.height !== ch) { S.couche = document.createElement('canvas'); S.couche.width = cw; S.couche.height = ch; }
        const g2 = S.couche.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, cw, ch); g2.setTransform(k, 0, 0, k, 0, 0);
        for (const o of odeur) {
          const q = C.mm2px(o.x, o.y), f = Math.min(1, o.age / o.vie), r = (2.5 + o.age * 2.6) * mm, a2 = 0.036 * Math.sin(Math.PI * f) * (1 - f * 0.6);
          g2.fillStyle = `rgba(255,212,140,${a2.toFixed(3)})`; g2.beginPath(); g2.arc(q[0], q[1], r, 0, TAU); g2.fill();
          g2.fillStyle = `rgba(255,232,190,${(a2 * 0.8).toFixed(3)})`; g2.beginPath(); g2.arc(q[0], q[1], r * 0.45, 0, TAU); g2.fill();
        }
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.85; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(S.couche, 0, 0, C.w, C.h); ctx.restore();
      }
      // soie au clair de lune : trapèze, fils d'attache aux feuilles, fil de la bolas
      const a1 = C.mm2px(-30, -40), a2p = C.mm2px(34, -40);
      ajouterFil(LOT_SEC, a1[0], a1[1], p1[0], p1[1], L[0], L[1], 50); ajouterFil(LOT_SEC, a2p[0], a2p[1], p2[0], p2[1], L[0], L[1], 50);
      ajouterFil(LOT_SEC, p1[0], p1[1], cb[0] - 3, cb[1] - 4 * mm, L[0], L[1], 50); ajouterFil(LOT_SEC, cb[0] + 3, cb[1] - 4 * mm, p2[0], p2[1], L[0], L[1], 50);
      for (let i = 0; i < NF; i++) { const q0 = C.mm2px(fil[i].x, fil[i].y), q1 = C.mm2px(fil[i + 1].x, fil[i + 1].y); ajouterFil(LOT_SEC, q0[0], q0[1], q1[0], q1[1], L[0], L[1], 30); }
      tracerSoie(ctx, true, 1.25);
      // quelques perles de lune sur le trapèze
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [t, r] of [[0.18, 0.22], [0.33, 0.14], [0.7, 0.2], [0.86, 0.12]]) { const x = lerp(p1[0], p2[0], t), y = lerp(p1[1], p2[1], t); dessinerPerle(ctx, x, y, r * mm * 1.8, 0.55 + 0.45 * Math.sin(C.t * 1.3 + t * 9), true); }
      ctx.restore();
      // la goutte gluante : une perle de verre que la lune allume
      const g = C.mm2px(goutte.x, goutte.y), rg = Math.max(1.6, rGoutte * mm);
      const vit = Math.hypot(goutte.x - goutte.px, goutte.y - goutte.py);
      goutteVerre(ctx, g[0], g[1], rg, L, clamp(0.65 + 0.35 * Math.sin(C.t * 2.1) + vit * 3, 0.4, 1));
      // papillon
      if (papillon) { const q = C.mm2px(papillon.x, papillon.y); dessinerInsecte(ctx, 'papillon', q[0], q[1], C.pxmm * 1.05, papillon.colle ? PI / 2 : papillon.ang, papillon.colle ? papillon.t * 0.6 : papillon.t, 1); }
      // l'araignée suspendue : tête vers le bas-gauche, pattes I, III et IV sur le trapèze, patte II droite tenant le fil
      const main = C.mm2px(S.main.x, S.main.y);
      const yT = (x) => { const t = (x - P1.x) / (P2.x - P1.x); return lerp(P1.y, P2.y, t); };
      const pied = (x) => C.mm2px(x, yT(x));
      const pieds = [pied(-7), pied(-3.5), pied(-10), main, pied(-1.5), pied(2), pied(6.5), pied(9.5)];
      dessinerAraignee(ctx, 'bolas', { x: cb[0], y: cb[1] + 2.5 * mm, angle: PI * 0.62, pxmm: mm, t: C.t, pieds, soleil: dirVers(cb, L), nuit: true });
      echelle(ctx, C);
    };
    return S;
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 9. SCÈNE : LA DEINOPIS ET SON FILET LANCÉ (nuit). Suspendue tête en bas à un petit échafaudage de fils,
  //    elle tient un filet rectangulaire de soie cribellée entre ses quatre pattes avant. Une proie qui marche
  //    sous elle (près de la tache blanche) : elle se jette vers le bas, écarte le filet et la capture.
  //    Un insecte qui vole derrière elle : elle l'entend (ondes) et lance le filet en arrière.
  // ════════════════════════════════════════════════════════════════════════════════════════
  function sceneDeinopis() {
    const rnd = alea(13); // hasard reproductible (captures, voyage)
    const S = {
      id: 'deinopis', nuit: true, decor: 'ar-nuit.png', etat: 'affut', te: 0,
      exposition: 0.6, voile: 'rgba(20,40,80,0.1)',
      focus(portrait) { return portrait ? [0.92, 0.55] : [0.7, 0.5]; }, // les feuilles vernissées de droite
      boite(portrait) { return portrait ? { w: 110, h: 150, cx: 0, cy: 22 } : { w: 200, h: 112, cx: 0, cy: 18 }; },
      lumiere(C) { return [C.w * 0.3, C.h * 0.08]; },
    };
    const SOL = 62; // hauteur du sol (mm, vers le bas)
    let proie, ondes, filet, pose, cible, papillon;
    function init() {
      pose = { x: 0, y: -10, ang: PI / 2, plonge: 0, arriere: 0, ecart: 0 };
      cible = { x: 4, y: SOL };
      proie = null; papillon = null; ondes = []; S.etat = 'affut'; S.te = 0; S.prochaine = 3; filet = { charge: null, ferme: 0 };
    }
    S.ouvrir = () => { init(); legende('Tête en bas, ses grands yeux fouillent le sol ; le filet est tendu entre ses pattes avant.'); };
    S.action = (a) => {
      if (S.etat !== 'affut') return;
      if (a === 'fourmi' && !proie) { const g = rnd() < 0.5; proie = { x: g ? -110 : 110, y: SOL - 1, vx: g ? 14 : -14, t: 0, prise: false, type: 'fourmi' }; }
      if (a === 'papillon' && !papillon) papillon = { x: (rnd() - 0.5) * 40, y: -95, t: 0, prise: false };
    };
    S.toucher = (x, y, C) => {
      const [mx, my] = C.px2mm(x, y);
      if (my > SOL - 15 && !proie && S.etat === 'affut') proie = { x: mx < 0 ? -110 : 110, y: SOL - 1, vx: mx < 0 ? 14 : -14, t: 0, prise: false, type: 'fourmi' };
      else if (my < pose.y && !papillon && S.etat === 'affut') papillon = { x: mx, y: my - 20, t: 0, prise: false };
    };
    function mainsFilet(C) { // les quatre extrémités des pattes I et II (mm), selon la pose
      const d = pose.plonge, ar = pose.arriere, e = 1 + pose.ecart * 1.6;
      const bx = pose.x, by = pose.y + 13 + d * (SOL - pose.y - 17) - ar * 34;
      const larg = 6 * e, haut = 4.5 * e;
      return [[bx - larg, by - haut * (1 - ar * 2)], [bx + larg, by - haut * (1 - ar * 2)], [bx - larg * 0.9, by + haut], [bx + larg * 0.9, by + haut]];
    }
    S.pas = (dt, C) => {
      S.te += dt;
      if (!proie && S.etat === 'affut') { S.prochaine -= dt; if (S.prochaine <= 0) { const g = rnd() < 0.5; proie = { x: g ? -110 : 110, y: SOL - 1, vx: g ? 13 : -13, t: 0, prise: false, type: 'fourmi' }; S.prochaine = 12 + rnd() * 6; } }
      if (!papillon && S.etat === 'affut' && rnd() < dt * 0.02) papillon = { x: (rnd() - 0.5) * 60, y: -90, t: 0, prise: false };
      if (proie && !proie.prise) {
        proie.t += dt; proie.x += proie.vx * dt * (0.8 + 0.4 * Math.sin(proie.t * 2));
        if (S.etat === 'affut' && Math.abs(proie.x - cible.x) < 9) { S.etat = 'plonger'; S.te = 0; legende('La proie passe sur la tache blanche : elle se jette, filet grand ouvert.'); }
        if (Math.abs(proie.x) > 140) proie = null;
      }
      if (papillon && !papillon.prise) {
        papillon.t += dt; papillon.x += Math.sin(papillon.t * 1.7) * 18 * dt; papillon.y += 9 * dt + Math.cos(papillon.t * 2.3) * 10 * dt;
        if (rnd() < dt * 10) ondes.push({ x: papillon.x, y: papillon.y, r: 0 });
        if (S.etat === 'affut' && papillon.y > pose.y - 38 && papillon.y < pose.y - 8) { S.etat = 'revers'; S.te = 0; legende('Elle l’entend arriver derrière elle et lance le filet à la renverse.'); }
        if (papillon.y > SOL) papillon = null;
      }
      for (const o of ondes) o.r += 70 * dt; ondes = ondes.filter(o => o.r < 60);
      // poses
      if (S.etat === 'affut') { pose.plonge = lerp(pose.plonge, 0, dt * 3); pose.ecart = lerp(pose.ecart, 0, dt * 3); pose.arriere = lerp(pose.arriere, 0, dt * 3); pose.y = -10 + Math.sin(C.t * 0.8) * 0.4; }
      else if (S.etat === 'plonger') {
        const k = clamp(S.te / 0.18, 0, 1); pose.plonge = smooth(0, 1, k); pose.ecart = Math.sin(k * PI * 0.5);
        if (k >= 1) { if (proie && Math.abs(proie.x - pose.x) < 12) { proie.prise = true; filet.charge = proie; } S.etat = 'tenir'; S.te = 0; }
      } else if (S.etat === 'tenir') { // un instant plaquée au sol, filet ouvert sur la proie
        filet.ferme = Math.min(1, filet.ferme + dt * 0.6);
        if (S.te > 0.7) { S.etat = 'remonter'; S.te = 0; }
      } else if (S.etat === 'revers') {
        const k = clamp(S.te / 0.2, 0, 1); pose.arriere = smooth(0, 1, k); pose.ecart = Math.sin(k * PI * 0.5);
        if (k >= 1) { if (papillon) { papillon.prise = true; filet.charge = papillon; } S.etat = 'tenir'; S.te = 0; }
      } else if (S.etat === 'remonter') {
        pose.plonge = lerp(pose.plonge, 0, dt * 2.2); pose.arriere = lerp(pose.arriere, 0, dt * 2.2); pose.ecart = lerp(pose.ecart, 0.15, dt * 2); filet.ferme = Math.min(1, filet.ferme + dt * 0.8);
        if (S.te > 1.2 && filet.charge) legende(filet.charge.type === 'fourmi' ? 'Prise. Elle referme le filet en sac et mord.' : 'Prise en plein vol, sans rien voir : à l’oreille.');
        if (S.te > 5) { init(); legende('Elle tisse un filet neuf et reprend l’affût.'); }
      }
      if (filet.charge) { const m = mainsFilet(C); filet.charge.x = (m[0][0] + m[3][0]) / 2; filet.charge.y = (m[0][1] + m[3][1]) / 2; }
    };
    // Le feuillage du bas, composé une fois par taille : fougère et feuilles floues derrière, la grande feuille vernissée où elle
    // chasse, deux feuilles dans l'ombre devant ; chaque feuille porte son ombre sur celle d'en dessous.
    let plan = null;
    function feuillage(ctx, C, L) {
      const cle = C.w + 'x' + C.h + 'x' + C.dpr;
      if (!plan || plan.cle !== cle) {
        const c = document.createElement('canvas'), k = Math.min(1.75, C.dpr), mm = C.pxmm; c.width = Math.round(C.w * k); c.height = Math.round(C.h * k);
        const g = c.getContext('2d'); g.scale(k, k);
        const f = (idx, x0, y0, x1, y1, larg, alpha, flou, miroir) => {
          const a = C.mm2px(x0, y0), b = C.mm2px(x1, y1); let hote = g, t = null;
          if (flou) { t = document.createElement('canvas'); t.width = Math.max(2, Math.round(C.w * flou)); t.height = Math.max(2, Math.round(C.h * flou)); hote = t.getContext('2d'); hote.scale(t.width / C.w, t.height / C.h); }
          else { g.save(); g.shadowColor = 'rgba(0,3,8,0.75)'; g.shadowBlur = 5 * mm * k; g.shadowOffsetX = 1.5 * mm * k; g.shadowOffsetY = 3 * mm * k; }
          const ok = poserFeuille(hote, idx, a[0], a[1], b[0], b[1], larg * mm, L, alpha, miroir);
          if (flou) { g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, C.w, C.h); } else g.restore();
          return ok;
        };
        if (!f(3, -104, 78, -14, 40, 40, 0.5, 0.35)) return false;
        f(4, 118, 70, 34, 44, 50, 0.5, 0.4); f(1, -40, 122, -96, 60, 44, 0.6, 0.6);
        f(1, 104, 104, 16, 70, 48, 0.85, 0, true);
        f(0, -86, 82, 54, 58, 44, 1, 0);
        f(2, 30, 128, 88, 80, 36, 0.8, 0); f(4, -118, 112, -30, 92, 38, 0.8, 0, true);
        plan = { cle, c };
      }
      ctx.drawImage(plan.c, 0, 0, C.w, C.h); return true;
    }
    S.dessiner = (ctx, C) => {
      const L = S.lumiere(C), mm = C.pxmm;
      // la feuille où elle chasse : vernissée, éclairée par la lune ; la tache blanche qu'elle a déposée (cible)
      if (!feuillage(ctx, C, L)) {
        const fa = C.mm2px(-78, SOL + 14), fb = C.mm2px(44, SOL - 5);
        feuilleLune(ctx, fa[0], fa[1], fb[0], fb[1], 24 * mm, L, ['#10211f', '#09140f', '#040a09']);
      }
      const tc = C.mm2px(cible.x, cible.y + 1.5); ctx.fillStyle = 'rgba(235,238,240,0.85)'; ctx.beginPath(); ctx.ellipse(tc[0], tc[1], 1.6 * mm, 0.7 * mm, 0, 0, TAU); ctx.fill();
      // échafaudage de fils secs (en « A ») depuis deux rameaux hors champ
      const top1 = C.mm2px(-40, -100), top2 = C.mm2px(35, -100), haut = C.mm2px(pose.x - 3, pose.y - 28), haut2 = C.mm2px(pose.x + 3, pose.y - 28);
      ajouterFil(LOT_SEC, top1[0], top1[1], haut[0], haut[1], L[0], L[1], 50); ajouterFil(LOT_SEC, top2[0], top2[1], haut2[0], haut2[1], L[0], L[1], 50);
      ajouterFil(LOT_SEC, haut[0], haut[1], haut2[0], haut2[1], L[0], L[1], 50);
      // filet : cadre sec + mailles cribellées laineuses, tendu entre les quatre pattes avant
      const m = mainsFilet(C).map(p => C.mm2px(p[0], p[1]));
      const ferme = filet.ferme;
      if (ferme > 0) { const cx = (m[0][0] + m[3][0]) / 2, cy = (m[0][1] + m[3][1]) / 2; for (const p of m) { p[0] = lerp(p[0], cx, ferme * 0.6); p[1] = lerp(p[1], cy, ferme * 0.6); } }
      const bil = (u2, v) => [lerp(lerp(m[0][0], m[1][0], u2), lerp(m[2][0], m[3][0], u2), v), lerp(lerp(m[0][1], m[1][1], u2), lerp(m[2][1], m[3][1], u2), v) + Math.sin(u2 * PI) * Math.sin(v * PI) * 0.6 * mm];
      const NU = 7, NV = 9, noeudsF = [];
      for (let j = 0; j <= NV; j++) for (let i = 0; i < NU; i++) { const a3 = bil(i / NU, j / NV), b3 = bil((i + 1) / NU, (j + (i % 2 ? -0.5 : 0.5)) / NV); ajouterFil(LOT_CRIB, a3[0], a3[1], b3[0], b3[1], L[0], L[1], 9); if ((i * 3 + j) % 5 === 0) noeudsF.push(a3); }
      for (let i = 0; i <= NU; i++) for (let j = 0; j < NV; j++) { const a3 = bil(i / NU, j / NV), b3 = bil(i / NU, (j + 1) / NV); ajouterFil(LOT_CRIB, a3[0], a3[1], b3[0], b3[1], L[0], L[1], 9); }
      for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) ajouterFil(LOT_SEC, m[i][0], m[i][1], m[j][0], m[j][1], L[0], L[1], 50);
      tracerSoie(ctx, true, 0.85);
      // perles de lune accrochées aux mailles laineuses
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      noeudsF.forEach((q, i) => dessinerPerle(ctx, q[0], q[1], (0.1 + 0.08 * (i % 3)) * mm * 1.8, 0.5 + 0.5 * Math.sin(C.t * 1.7 + i), true));
      ctx.restore();
      // ondes sonores (ce que ses pattes entendent) — discrètes
      ctx.save(); for (const o of ondes) { const q = C.mm2px(o.x, o.y); ctx.strokeStyle = `rgba(190,210,255,${0.18 * (1 - o.r / 60)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(q[0], q[1], o.r * mm, 0, TAU); ctx.stroke(); } ctx.restore();
      // proies
      if (proie) { const q = C.mm2px(proie.x, proie.y); dessinerInsecte(ctx, 'fourmi', q[0], q[1], mm * 0.9, proie.prise ? PI / 2 : (proie.vx > 0 ? 0 : PI), proie.t, 1); }
      if (papillon) { const q = C.mm2px(papillon.x, papillon.y); dessinerInsecte(ctx, 'papillon', q[0], q[1], mm * 0.8, PI / 2 + Math.sin(papillon.t) * 0.3, papillon.prise ? papillon.t * 0.3 : papillon.t, 1); }
      // l'araignée tête en bas : corps qui pivote vers le bas (plongée) ou se cambre (revers)
      const ang = PI / 2 - pose.arriere * 0.9 + pose.plonge * 0.05;
      const corpsY = pose.y + pose.plonge * (SOL - pose.y - 30) - pose.arriere * 6;
      const c = C.mm2px(pose.x, corpsY);
      const pieds = [m[2], m[3], m[0], m[1], C.mm2px(pose.x - 4, pose.y - 26 - pose.plonge * 0), C.mm2px(pose.x + 4, pose.y - 26), C.mm2px(pose.x - 2.5, pose.y - 28.5), C.mm2px(pose.x + 2.5, pose.y - 28.5)];
      dessinerAraignee(ctx, 'deinopis', { x: c[0], y: c[1], angle: ang, pxmm: mm, t: C.t, pieds, soleil: dirVers(c, L), nuit: true });
      // les deux grands yeux renvoient un peu de lune (deux points nets, visibles même à taille réelle)
      if (araigneesVisibles()) {
        const md = MORPHO.deinopis, u = mm * MM_DEFAUT * md.echelle, ca = Math.cos(ang), sa = Math.sin(ang);
        for (const sg of [-1, 1]) {
          const lx = md.prosoma.L * 0.78, ly = sg * 0.95, ex = c[0] + (ca * lx - sa * ly) * u, ey = c[1] + (sa * lx + ca * ly) * u;
          const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, Math.max(2, 1.6 * u)); g.addColorStop(0, 'rgba(230,240,255,0.85)'); g.addColorStop(1, 'rgba(160,190,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, Math.max(2, 1.6 * u), 0, TAU); ctx.fill();
        }
      }
      echelle(ctx, C);
    };
    return S;
  }

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 10. LE REGISTRE DES ESPÈCES (ordre du voyage) — faits vérifiés pour les fiches (agent I)
  // ════════════════════════════════════════════════════════════════════════════════════════
  const LISTE = [
    {
      id: 'epeire', nom: 'Épeire diadème', latin: 'Araneus diadematus', auteur: 'Clerck, 1757', famille: 'Araneidae', nuit: false,
      couleur: '#d9a35a', decor: 'ar-epeire.png', preuve: 'documenté', taille_mm: { femelle: [10, 20], male: [5, 10] },
      modes: ['contempler', 'chantier', 'ecouter', 'harpe'], moteur: 'orbe',
      accroche: 'La toile de référence : orbe vertical, moyeu haut, spirale perlée de rosée.',
      orbe: { nom: 'Épeire diadème', latin: 'Araneus diadematus', rayons: [25, 35], toursCapture: [30, 46], asymetrie: 1.45, soieCapture: 'flagelliforme', stabilimentum: null, morpho: 'epeire' },
      comportement: { repos: 'moyeu-tete-en-bas', soir: 'retraite', attaque: 'mord-puis-emmaillote', vitesse: 1 },
      faits: [
        'Femelle jusqu’à 2 cm sans les pattes ; le mâle fait à peu près la moitié.',
        'La croix blanche de l’abdomen est faite de taches de guanine, un déchet azoté stocké sous la peau.',
        'Toile verticale jusqu’à 40 cm, une trentaine de rayons, moyeu décalé vers le haut : la moitié basse est plus grande.',
        'Elle refait souvent sa toile chaque jour, en une heure environ, et mange l’ancienne : la soie est recyclée.',
        'Spirale de capture en fil très extensible enduit de glu qui se rompt en perles ; rayons et cadre en soie raide.',
        'Adultes de la fin de l’été à l’automne, dans les jardins et les haies.',
      ],
    },
    {
      id: 'argiope', nom: 'Argiope frelon', latin: 'Argiope bruennichi', auteur: 'Scopoli, 1772', famille: 'Araneidae', nuit: false,
      couleur: '#e8c62e', decor: 'ar-argiope.png', preuve: 'documenté', taille_mm: { femelle: [11, 17], male: [4, 6] },
      modes: ['contempler', 'chantier', 'ecouter', 'harpe'], moteur: 'orbe',
      accroche: 'Rayée comme une guêpe, au centre d’un zigzag de soie blanche.',
      orbe: { nom: 'Argiope frelon', latin: 'Argiope bruennichi', rayons: [30, 40], toursCapture: [30, 40], asymetrie: 1.2, moyeu: { tours: 5, trou: false }, stabilimentum: 'zigzag', morpho: 'argiope' },
      comportement: { repos: 'moyeu-x', attaque: 'emmaillote-puis-mord', vitesse: 1.1, proie: 'criquet' },
      faits: [
        'Femelle d’environ 1,5 cm, rayée jaune, noir et blanc ; mâle trois fois plus petit, brun pâle.',
        'Toile basse dans les hautes herbes ensoleillées, moyeu dense qu’elle ne mange pas.',
        'Le stabilimentum, zigzag de soie blanche au-dessus et au-dessous du moyeu, a un rôle discuté : signal aux oiseaux, leurre ultraviolet, camouflage…',
        'Elle emmaillote d’abord sa proie dans un large ruban de soie, puis la mord : surtout des criquets et des sauterelles.',
        'Espèce du sud qui a gagné le nord de l’Europe au XXᵉ siècle.',
        'Cocon brun en forme d’urne, suspendu dans les herbes à l’automne.',
      ],
    },
    {
      id: 'zygielle', nom: 'Zygielle des fenêtres', latin: 'Zygiella x-notata', auteur: 'Clerck, 1757', famille: 'Araneidae', nuit: false, soir: true,
      couleur: '#b9a7ad', decor: 'ar-zygielle.png', preuve: 'documenté', taille_mm: { femelle: [5, 7], male: [3, 5] },
      modes: ['contempler', 'chantier', 'ecouter', 'harpe'], moteur: 'orbe',
      accroche: 'Une part manquante dans la toile, et un fil qui file vers sa cachette.',
      orbe: { nom: 'Zygielle des fenêtres', latin: 'Zygiella x-notata', rayons: [25, 35], toursCapture: [26, 36], asymetrie: 1.25, secteurLibre: { angle: -Math.PI * 0.5 + 0.42, largeur: 0.62 }, filSignal: true, morpho: 'zygielle' },
      comportement: { repos: 'retraite', attaque: 'depuis-retraite', vitesse: 1.2 },
      faits: [
        'Femelle de 6 à 7 mm, abdomen gris argenté marqué d’une feuille sombre.',
        'Vit près des maisons : coins de fenêtres, volets, clôtures ; visible presque toute l’année.',
        'Sa toile a un secteur libre, souvent en haut : la spirale de capture y fait demi-tour.',
        'Un fil-signal traverse ce secteur, du moyeu à sa retraite : cachée, une patte dessus, elle lit les vibrations.',
      ],
    },
    {
      id: 'uloboride', nom: 'Uloboride à pattes plumeuses', latin: 'Uloborus plumipes', auteur: 'Lucas, 1846', famille: 'Uloboridae', nuit: false,
      couleur: '#bfae8f', decor: 'ar-uloboride.png', preuve: 'documenté', taille_mm: { femelle: [4, 6], male: [3, 4] },
      modes: ['contempler', 'chantier', 'ecouter'], moteur: 'orbe',
      accroche: 'Une toile à plat, en soie laineuse sans glu, tissée par une araignée sans venin.',
      orbe: { nom: 'Uloboride', latin: 'Uloborus plumipes', rayons: [15, 25], secondaires: false, toursCapture: [18, 28], asymetrie: 1.05, horizontale: true, soieCapture: 'cribellee', retours: false, morpho: 'uloboride' },
      comportement: { repos: 'sous-moyeu-baton', attaque: 'emmaillote-sans-venin', vitesse: 0.7, emmaillotage_s: 20 },
      faits: [
        'Corps de 4 à 6 mm ; touffes de poils sur les pattes avant (plumipes : « pieds à plumes »).',
        'Toile horizontale, souvent incomplète, parfois avec un stabilimentum.',
        'Soie cribellée : un peigne de ses pattes arrière (calamistrum) carde les nanofibres sorties d’une plaque criblée (cribellum). Le fil accroche comme du velours, sans glu.',
        'Pas de glandes à venin : elle emmaillote sa proie très serré puis la digère.',
        'Introduite en Europe avec les plantes : serres chauffées et jardineries, toute l’année.',
      ],
    },
    {
      id: 'hyptiote', nom: 'Hyptiote paradoxale', latin: 'Hyptiotes paradoxus', auteur: 'C. L. Koch, 1834', famille: 'Uloboridae', nuit: false,
      couleur: '#9c7b55', decor: 'ar-hyptiote.png', preuve: 'documenté', taille_mm: { femelle: [3, 4], male: [2, 3] },
      modes: ['contempler'], moteur: 'autonome', scene: sceneHyptiote,
      accroche: 'Une toile en triangle qu’elle tend puis lâche comme une fronde.',
      comportement: { repos: 'apex-tendue', attaque: 'fronde', emmaillotage_s: 7 },
      faits: [
        'Minuscule (3 à 4 mm), brune et ramassée : on la prend pour un bourgeon de conifère.',
        'Toile triangulaire : quatre rayons réunis en un seul fil, traversés de fils cribellés.',
        'Elle tend ce fil en gardant une boucle lâche ; une proie touche : elle relâche, la toile bondit et l’enveloppe.',
        'Une étude de 2019 sur une espèce du même genre (H. cavatus) a montré que la toile sert de ressort : une amplification de puissance externe.',
        'Sans venin, comme l’uloboride : elle emmaillote.',
      ],
    },
    {
      id: 'bolas', nom: 'Araignée à bolas', latin: 'Mastophora', auteur: 'genre (Amériques)', famille: 'Araneidae', nuit: true,
      couleur: '#d8cdb6', decor: 'ar-nuit.png', preuve: 'documenté', taille_mm: { femelle: [8, 15], male: [1, 2] },
      modes: ['contempler'], moteur: 'autonome', scene: sceneBolas, options: { voirOdeur: true },
      accroche: 'Pas de toile : une goutte gluante au bout d’un fil, et une fausse odeur de papillon.',
      comportement: { repos: 'suspendue-bolas', attaque: 'bolas' },
      faits: [
        'Le jour, immobile sur une feuille, elle ressemble à une fiente d’oiseau.',
        'La nuit, elle pend un fil court terminé par une goutte très gluante, qu’elle tient d’une patte.',
        'Elle imite l’odeur (les phéromones) de femelles de papillons de nuit : seuls des mâles viennent.',
        'Mastophora hutchinsoni change de mélange dans la nuit pour attirer deux espèces qui volent à des heures différentes.',
        'Sans prise au bout d’une demi-heure environ, elle mange la goutte et en refait une.',
        'Ses cousines vivent en Australie et en Afrique ; aucune en Europe.',
      ],
    },
    {
      id: 'deinopis', nom: 'Araignée lanceuse de filet', latin: 'Deinopis', auteur: 'genre (régions chaudes)', famille: 'Deinopidae', nuit: true,
      couleur: '#8d7a62', decor: 'ar-nuit.png', preuve: 'documenté', taille_mm: { femelle: [15, 25], male: [12, 20] },
      modes: ['contempler'], moteur: 'autonome', scene: sceneDeinopis,
      accroche: 'Un filet tenu à bout de pattes, des yeux immenses, et une oreille dans les pattes.',
      comportement: { repos: 'filet-tendu', attaque: 'filet' },
      faits: [
        'Corps jusqu’à 2,5 cm, long et brun comme une brindille.',
        'Deux yeux médians géants, très sensibles à la faible lumière ; leur membrane sensible est refaite chaque soir.',
        'Elle tient un petit filet rectangulaire de soie cribellée, extensible, entre ses quatre pattes avant.',
        'Vers l’avant et le bas, elle capture à vue une proie qui marche (parfois sur une tache blanche qu’elle a déposée).',
        'En arrière, elle attrape à l’oreille un insecte en vol : en 2020, on a montré qu’elle entend les sons aériens par ses pattes.',
      ],
    },
  ];
  const PAR_ID = {}; for (const e of LISTE) PAR_ID[e.id] = e;
  // le songe (ar-songe.js) figure au registre pour l'interface : étiquette « imaginaire »
  const SONGE_E = {
    id: 'songe', nom: 'Iris, l’ourdisseuse d’infinis', latin: 'araignée imaginaire', auteur: '', famille: 'imaginaire', nuit: false,
    couleur: '#c9a7e6', decor: null, preuve: 'imaginaire', modes: ['songe'], moteur: 'songe',
    accroche: 'Un rêve de cinq minutes : Iris tisse quatre architectures impossibles.',
    faits: [
      'Iris n’existe pas : c’est une araignée de rêve, sans prétention naturaliste.',
      'Ses quatre architectures (Rosace d’or, Vortex de Fibonacci, Toile hyperbolique, Cathédrale stellaire) sont inventées, mais chacune joue avec une idée vraie : le stabilimentum de l’argiope, les spirales du tournesol, les chaînettes que dessine la rosée, les secteurs d’une orbe.',
    ],
  };
  LISTE.push(SONGE_E); PAR_ID.songe = SONGE_E;

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 11. BRANCHEMENT AU MOTEUR : morphologies (ARAIGNEE.MORPHOS) et espèces (ORBE.ESPECES)
  // ════════════════════════════════════════════════════════════════════════════════════════
  const COULEURS = {
    epeire: { abdomen: ['#df9952', '#b5682a', '#6d3512', '#2e1305'], prosome: ['#c6884c', '#86481c', '#3f1c08', '#220e03'], patte: ['#b8763a', '#5a2c10', '#5a2c10'], forme: 'epeire', motif: 'croix' },
    argiope: { abdomen: ['#fff1a6', '#f1cf3a', '#b8920e', '#6b5206'], prosome: ['#ffffff', '#e5e4dc', '#a9a69a', '#55534b'], patte: ['#e8d79a', '#7b6a3c', '#7b6a3c'], forme: 'argiope', motif: 'argiope' },
    zygielle: { abdomen: ['#e9e6e8', '#bdb3b8', '#6d6064', '#2e2628'], prosome: ['#d7b98d', '#a5824f', '#4d3820', '#2a1d10'], patte: ['#d4bb8a', '#6f5532', '#6f5532'], forme: 'allongee', motif: 'bandes' },
    uloboride: { abdomen: ['#e8dcc6', '#a8957a', '#5b4b3a', '#2b2219'], prosome: ['#c8ad8a', '#8a6f50', '#3f3022', '#221910'], patte: ['#cdb894', '#5c4a37', '#5c4a37'], forme: 'allongee', motif: 'aucun' },
    hyptiote: { abdomen: ['#c9a678', '#86633e', '#3e2a17', '#22160b'], prosome: ['#b99368', '#7a5a37', '#352414', '#1f150b'], patte: ['#a98458', '#4a331d', '#4a331d'], forme: 'ronde', motif: 'aucun' },
    bolas: { abdomen: ['#f4ecdc', '#cbb99a', '#6e5a42', '#2d2318'], prosome: ['#e8dcc4', '#a48c6a', '#4a3a28', '#251c12'], patte: ['#d8c8aa', '#5d4a34', '#5d4a34'], forme: 'ronde', motif: 'aucun' },
    deinopis: { abdomen: ['#b9a58a', '#7d6a52', '#3d3226', '#1d1712'], prosome: ['#a99478', '#6e5c46', '#30271d', '#18130e'], patte: ['#9a8468', '#3e3226', '#3e3226'], forme: 'allongee', motif: 'aucun' },
  };
  // morphologie au format du moteur (CONTRAT : nom, corps mm, pattes, couleurs, forme, motif) + peintures complètes
  function morphoMoteur(id) {
    const m = MORPHO[id], c = COULEURS[id], e = PAR_ID[id]; if (!m || !c) return null;
    return {
      nom: e ? e.nom : id, corps: m.corps_mm, pattes: m.pattes.slice(), epaisseur: m.epaisseur,
      couleurs: { abdomen: c.abdomen, prosome: c.prosome, patte: c.patte }, forme: c.forme,
      motif: c.motif, // le moteur dessine sa forme ; peindreAbdomen/peindreProsoma donnent la silhouette exacte s'il les appelle
      peindreAbdomen: m.peindreAbdomen, peindreProsoma: m.peindreProsoma,
      abdomen: m.abdomen, prosoma: m.prosoma, anneaux: m.anneaux, touffes: m.touffes || null, posture: m.posture, yeuxGeants: m.yeuxGeants || null,
    };
  }
  let enregistre = false;
  function enregistrer() {
    if (enregistre) return true;
    const okA = typeof ARAIGNEE !== 'undefined' && ARAIGNEE && ARAIGNEE.MORPHOS;
    const okO = typeof ORBE !== 'undefined' && ORBE && ORBE.ESPECES;
    if (okA) for (const id of Object.keys(MORPHO)) {
      // les livrées déjà dessinées par le moteur (épeire, argiope, zygielle, uloboride) restent les siennes : pas de doublon
      if (ARAIGNEE.MORPHOS[id]) continue;
      const mm = morphoMoteur(id); if (!mm) continue;
      ARAIGNEE.MORPHOS[id] = mm;
    }
    if (okO) for (const e of LISTE) {
      if (!e.orbe) continue;
      if (!ORBE.ESPECES[e.id]) ORBE.ESPECES[e.id] = Object.assign({}, e.orbe);
      else if (!ORBE.ESPECES[e.id].morpho) ORBE.ESPECES[e.id].morpho = e.id;
    }
    enregistre = !!(okA && okO); return enregistre;
  }
  enregistrer();

  // ════════════════════════════════════════════════════════════════════════════════════════
  // 12. OUVRIR UNE SCÈNE (appelé par l'interface) : orbitèles par le moteur, spéciales dans leur canevas
  // ════════════════════════════════════════════════════════════════════════════════════════
  let sceneOuverte = null;
  function ouvrirScene(id, canvas, opts) {
    const e = PAR_ID[id]; if (!e || !e.scene) return null;
    if (sceneOuverte) { sceneOuverte.fermer(); sceneOuverte = null; }
    const sc = e.scene(); if (e.options) Object.assign(sc, e.options);
    const C = Cadre(canvas, sc, opts || {}); sceneOuverte = C;
    return {
      id, cadre: C, scene: sc,
      fermer() { C.fermer(); if (sceneOuverte === C) sceneOuverte = null; },
      pause(on) { C.pause = !!on; }, vitesse(v) { C.vitesse = v; },
      regler(o) { if (o && 'voirOdeur' in o) sc.voirOdeur = !!o.voirOdeur; if (o && 'araignees' in o) ESPECES_LOCAL.masquees = !o.araignees; },
      action(a) { if (sc.action) sc.action(a, C); },
      avancer(s) { C.avancer(s); }, rendre() { C.rendre(); },
    };
  }
  const HOTE = { cv: null, poignee: null, id: null, moteurFige: null };
  const couchesMoteur = () => document.querySelectorAll('#ar-scene > canvas.ar-couche');
  function fermerAutonome(restaurerMoteur) {
    if (HOTE.poignee) { try { HOTE.poignee.fermer(); } catch (_) {} HOTE.poignee = null; }
    if (HOTE.cv) HOTE.cv.style.display = 'none';
    if (HOTE.id && restaurerMoteur) {
      for (const c of couchesMoteur()) c.style.display = 'block';
      if (typeof MOTEUR !== 'undefined') { if (typeof MOTEUR.pause === 'function') MOTEUR.pause(false); else MOTEUR.fige = false; }
    }
    HOTE.id = null;
  }
  function ouvrirAutonome(id, opts) {
    const hote = (opts && opts.conteneur) || document.getElementById('ar-scene') || document.body;
    if (!HOTE.cv) {
      HOTE.cv = document.createElement('canvas'); HOTE.cv.id = 'ar-e';
      Object.assign(HOTE.cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    }
    if (HOTE.cv.parentNode !== hote) hote.appendChild(HOTE.cv);
    HOTE.cv.style.display = 'block';
    for (const c of couchesMoteur()) c.style.display = 'none';
    if (typeof MOTEUR !== 'undefined') { if (typeof MOTEUR.pause === 'function') MOTEUR.pause(true); else MOTEUR.fige = true; }
    const img = (opts && opts.fond) || (typeof IMAGES_AR !== 'undefined' && IMAGES_AR && IMAGES_AR.fonds && IMAGES_AR.fonds[id]) || (window.IMAGES_AR && window.IMAGES_AR.fonds && window.IMAGES_AR.fonds[id]) || null;
    HOTE.poignee = ouvrirScene(id, HOTE.cv, { decorUrl: typeof img === 'string' ? img : (img && img.src) || null });
    HOTE.id = id;
    return !!HOTE.poignee;
  }
  let courante = null;
  function ouvrir(id, opts) {
    opts = opts || {};
    const e = PAR_ID[id]; if (!e) return false;
    enregistrer();
    fermerAutonome(true);
    courante = id;
    if (e.moteur === 'autonome') return ouvrirAutonome(id, opts);
    if (e.moteur === 'songe') return true; // le songe s'ouvre par son mode (SONGE.entrer)
    const cle = (typeof ORBE !== 'undefined' && ORBE.ESPECES && ORBE.ESPECES[id]) ? id : (e.orbe || id);
    if (typeof MOTEUR === 'undefined') return false;
    if (MOTEUR.fond) MOTEUR.fond(opts.fond || null);
    if (typeof MOTEUR.espece === 'function') MOTEUR.espece(cle, opts.debut != null ? opts.debut : 0.98); // terrain de l'espèce compris
    else { if (typeof ORBE !== 'undefined' && ORBE.choisir) ORBE.choisir(cle); if (MOTEUR.reconstruire) MOTEUR.reconstruire(opts.debut != null ? opts.debut : 0.98); }
    return true;
  }
  // l'interface annonce chaque changement de scène : si ce n'est plus la nôtre, on referme le canevas autonome
  document.addEventListener('arachno:scene', (ev) => { const id = ev && ev.detail && ev.detail.id; if (HOTE.id && id !== HOTE.id) fermerAutonome(false); });
  const ACTIONS = {
    hyptiote: [{ id: 'proie', nom: 'Un moucheron' }],
    bolas: [{ id: 'papillon', nom: 'Un papillon de nuit' }, { id: 'odeur', nom: 'Voir l’odeur' }],
    deinopis: [{ id: 'fourmi', nom: 'Une fourmi' }, { id: 'papillon', nom: 'Un papillon' }],
  };
  function regler(R) {
    if (!R) return;
    if ('masquer' in R) ESPECES_LOCAL.masquees = !!R.masquer;
    if ('araignees' in R) ESPECES_LOCAL.masquees = !R.araignees;
  }

  return {
    liste: LISTE, get: (id) => PAR_ID[id] || null, ids: LISTE.map(e => e.id),
    scenes: () => LISTE.map(e => ({ id: e.id, nom: e.nom, latin: e.latin, famille: e.famille, nuit: e.nuit, modes: e.modes, couleur: e.couleur, accroche: e.accroche, moteur: e.moteur })),
    ouvrir, fermer() { fermerAutonome(true); courante = null; }, courante: () => courante, regler,
    actions: (id) => ACTIONS[id] || [], action(id, a) { if (HOTE.poignee && HOTE.id === id) HOTE.poignee.action(a); },
    morpho, morphoMoteur, enregistrer, MORPHO, LIVREES, CONTOURS, POSTURES,
    dessinerAraignee, dessinerInsecte, pointDeLumiere, araigneesVisibles, masquer(on) { ESPECES_LOCAL.masquees = !!on; },
    ouvrirScene, Fils, Lot, eclat, traitCribelle, mmParUnite,
  };
})();
