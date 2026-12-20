/* Voyages · coupe de sol — la terre vue de côté, comme dans une fourmilière d'observation ou un talus entaillé (Fourmilière, Atype d'Arachnofolies).
   Global COUPE. Canvas 2D, aucune dépendance, aucune requête réseau. Unités du monde : centimètres ; x de gauche à droite, y vers le BAS, 0 = la surface du sol.
   const C = COUPE.creer(canvas, { largeur: 40, profondeur: 30, ciel: 8, graine: 7, sol: 'jardin' });   // sol : jardin | prairie | sable | argile | tropical
   C.noeud(x, y, r) → id        une chambre (cavité ronde)               C.galerie(a, b, largeur, { soie }) → id   un couloir entre deux nœuds (ou deux points {x,y})
   C.creuser(x, y, r)           un coup de pelle (ajoute une cavité)      C.combler(x, y, r)    la terre se referme (éboulement, remblai)
   C.preset('fourmiliere' | 'atype' | 'terrier')     un nid prêt à l'emploi (chambres, couloirs ; le terrier de l'atype est un tube de soie en « chaussette »)
   C.cavite(x, y) → bool        C.distance(x, y) → cm au bord de cavité le plus proche (négatif dedans)     C.surface()  → { x0, y0, x1, y1 } cadre en pixels
   C.versMonde(px, py) → { x, y }       C.versEcran(x, y) → { x, y, k }
   C.regler({ lumiere: { x, y, couleur: "#ffd9a0", force: 1 }, ambiance: "#1a1208" })   une lampe dans le sol, la couleur du fond des cavités (#3a2a1c par défaut) ; C.noeuds et C.galeries : lecture
   C.dessiner(ctx?)   redessine (le sol statique est mis en cache ; reconstruit seulement après un creusement)      C.objets : [{ type: 'racine'|'caillou', … }] (lecture)
   Pose tes fourmis ou ton araignée par-dessus avec C.versEcran(x, y) (brique « insectes »). */
(function (g) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const SOLS = {
    jardin:  { couches: ['#6a4a2e', '#5a3d25', '#4b3320', '#3d2a1b', '#2f2115'], grain: 0.5, herbe: '#4f7a2c' },
    prairie: { couches: ['#6b5a30', '#5e4a2a', '#4e3b24', '#3f301e', '#33261a'], grain: 0.45, herbe: '#7a8a34' },
    sable:   { couches: ['#d9c08a', '#c8ac74', '#b79860', '#a68652', '#947642'], grain: 0.8, herbe: '#a9a35a' },
    argile:  { couches: ['#9a5a38', '#8a4c2e', '#78412a', '#663724', '#552e1f'], grain: 0.35, herbe: '#6a8a38' },
    tropical:{ couches: ['#4a3322', '#3e2a1c', '#33231a', '#2a1d15', '#21170f'], grain: 0.55, herbe: '#2f7a3a' }
  };
  // bruit de valeur à graine
  function bruit(graine) { const h = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(graine | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), w); };
    return { h, v, f: (x, y) => v(x, y) * 0.5 + v(x * 2.03, y * 2.03) * 0.3 + v(x * 4.1, y * 4.1) * 0.2 }; }
  function creer(canvas, o) {
    o = o || {}; const L = o.largeur || 40, D = o.profondeur || 30, CIEL = o.ciel == null ? D * 0.28 : o.ciel, sol = SOLS[o.sol] || SOLS.jardin, graine = o.graine == null ? 7 : o.graine;
    const N = bruit(graine), noeuds = [], galeries = [], remblais = []; let idn = 1, sale = true, cacheSol = null, cacheCav = null;
    const C = { objets: [], lumiere: null, ambiance: '#3a2a1c', largeur: L, profondeur: D };
    const GW = o.grille || 340, GH = Math.round(GW * (D + CIEL) / L);
    function vue() { const W = canvas.width, H = canvas.height, k = Math.min(W / L, H / (D + CIEL)); return { k, ox: (W - L * k) / 2, oy: (H - (D + CIEL) * k) / 2 }; }
    C.versEcran = (x, y) => { const v = vue(), d = canvas.width / (canvas.clientWidth || canvas.width); return { x: (v.ox + x * v.k) / d, y: (v.oy + (y + CIEL) * v.k) / d, k: v.k / d }; };
    C.versMonde = (px, py) => { const v = vue(), d = canvas.width / (canvas.clientWidth || canvas.width); return { x: (px * d - v.ox) / v.k, y: (py * d - v.oy) / v.k - CIEL }; };
    C.surface = () => { const v = vue(); return { x0: v.ox, y0: v.oy + CIEL * v.k, x1: v.ox + L * v.k, y1: v.oy + (CIEL + D) * v.k }; };
    const pt = (p) => (typeof p === 'object' ? p : noeuds.find((n) => n.id === p));
    C.noeud = (x, y, r) => { const n = { id: idn++, x, y, r }; noeuds.push(n); sale = true; return n.id; };
    C.galerie = (a, b, largeur, opt) => { const A = pt(a), B = pt(b); if (!A || !B) return 0; const e = { id: idn++, a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y }, r: largeur / 2, soie: !!(opt && opt.soie) }; galeries.push(e); sale = true; return e.id; };
    C.creuser = (x, y, r) => C.noeud(x, y, r || 1.2);
    C.combler = (x, y, r) => { remblais.push({ x, y, r }); sale = true; };
    // distance signée au bord de la cavité la plus proche (cm) : négative dedans
    const dcap = (x, y, a, b) => { const ax = b.x - a.x, ay = b.y - a.y, t = clamp(((x - a.x) * ax + (y - a.y) * ay) / (ax * ax + ay * ay || 1), 0, 1); return Math.hypot(x - a.x - ax * t, y - a.y - ay * t); };
    C.distance = (x, y) => { let d = 1e9; for (const n of noeuds) d = Math.min(d, Math.hypot(x - n.x, y - n.y) - n.r); for (const e of galeries) d = Math.min(d, dcap(x, y, e.a, e.b) - e.r); for (const r of remblais) { const f = r.r - Math.hypot(x - r.x, y - r.y); if (f > -d) d = -f; } return y < 0 ? 1e9 : d; };
    C.cavite = (x, y) => C.distance(x, y) < 0;
    C.preset = (nom) => {
      noeuds.length = galeries.length = remblais.length = 0; C.objets = C.objets.filter((q) => q.type !== 'x');
      const R = N.h; const w = L;
      if (nom === 'atype') { // tube de soie : puits vertical, coude, « chaussette » qui court dans la terre, avec la partie qui dépasse en surface
        const a = C.noeud(w * 0.42, 0.3, 0.55), b = C.noeud(w * 0.42, D * 0.34, 0.55), c = C.noeud(w * 0.56, D * 0.46, 0.55), d = C.noeud(w * 0.62, D * 0.7, 0.5);
        C.galerie(a, b, 1.0, { soie: true }); C.galerie(b, c, 1.0, { soie: true }); C.galerie(c, d, 1.0, { soie: true });
      } else if (nom === 'terrier') {
        const e = C.noeud(w * 0.2, 0.3, 1.1), p = C.noeud(w * 0.25, D * 0.25, 1.4), q = C.noeud(w * 0.55, D * 0.38, 3.2), r = C.noeud(w * 0.78, D * 0.3, 1.6), s = C.noeud(w * 0.82, 0.3, 1.0);
        C.galerie(e, p, 2.2); C.galerie(p, q, 2.4); C.galerie(q, r, 2.0); C.galerie(r, s, 2.0);
      } else { // fourmilière : un puits d'entrée, des étages de chambres reliées par des couloirs sinueux
        const e = C.noeud(w * 0.5, 0.2, 0.8); let prec = e, y = D * 0.08;
        for (let i = 0; i < 6; i++) { const x = w * (0.2 + 0.6 * R(i * 3 + 1, graine)), yy = y + D * (0.08 + 0.1 * R(i, 5)); const c = C.noeud(x, yy, 1.1 + 1.6 * R(i + 9, graine)); C.galerie(prec, c, 0.7 + 0.3 * R(i, 77)); if (i > 1 && R(i, 11) > 0.4) { const d = C.noeud(clamp(x + (R(i, 3) - 0.5) * w * 0.4, 2, w - 2), yy + D * 0.1, 1 + 1.2 * R(i, 21)); C.galerie(c, d, 0.6); } prec = c; y = yy; }
      }
      // racines et cailloux
      for (let i = 0; i < 9; i++) C.objets.push({ type: 'racine', x: w * R(i, 31), y: 0, a: 1.2 + R(i, 4) * 0.5, l: D * (0.2 + 0.3 * R(i, 8)), courbe: (R(i, 13) - 0.5) * 6 });
      for (let i = 0; i < 14; i++) C.objets.push({ type: 'caillou', x: w * R(i + 40, 9), y: D * (0.05 + 0.9 * R(i + 40, 2)), r: 0.3 + 1.1 * R(i + 40, 6) * R(i + 40, 6) * 1.6 });
      sale = true; return C;
    };
    function construire() {
      const sc = document.createElement('canvas'); sc.width = GW; sc.height = GH; const x = sc.getContext('2d'), im = x.createImageData(GW, GH), d = im.data, ca = hex(C.ambiance);
      const strates = sol.couches.map(hex), cav = new Float32Array(GW * GH);
      for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
        const wx = (i + 0.5) / GW * L, wy = (j + 0.5) / GH * (D + CIEL) - CIEL, p = (j * GW + i) * 4;
        cav[j * GW + i] = wy < 0 ? 1e3 : C.distance(wx, wy);
        if (wy < 0) { d[p + 3] = 0; continue; }
        // strates ondulées + grain + marbrures
        const u = wy / D + (N.f(wx * 0.18, wy * 0.35) - 0.5) * 0.22, k = clamp(u * (strates.length - 1), 0, strates.length - 1), a = Math.floor(k), b = Math.min(strates.length - 1, a + 1), f = k - a;
        const gr = (N.f(wx * 4.5, wy * 4.5) - 0.5) * 70 * sol.grain, mb = (N.f(wx * 0.9 + 9, wy * 0.9) - 0.5) * 26;
        for (let q = 0; q < 3; q++) d[p + q] = clamp(mix(strates[a][q], strates[b][q], f) + gr + mb, 0, 255);
        d[p + 3] = 255;
      }
      // parois : relief tiré du champ de distance (lumière du ciel venant du haut-gauche) ; fond des cavités : terre sombre et chaude, plus claire vers la lampe ; bord adouci (anticrénelage)
      const px = L / GW;
      for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) {
        const p = (j * GW + i) * 4, c0 = cav[j * GW + i]; if (d[p + 3] === 0) continue;
        const gx = (cav[j * GW + i + 1] - cav[j * GW + i - 1]) * 0.5, gy = (cav[(j + 1) * GW + i] - cav[(j - 1) * GW + i]) * 0.5;
        const wx = (i + 0.5) / GW * L, wy = (j + 0.5) / GH * (D + CIEL) - CIEL;
        let r = d[p], gg = d[p + 1], b = d[p + 2];
        if (c0 < 3) { const t = 1 - clamp(c0, 0, 3) / 3, eclair = -(gx * -0.6 + gy * -0.8) * 0.55, k = 1 + t * (eclair * 1.0 + 0.12) - t * t * 0.12; r *= k; gg *= k; b *= k; }
        const a = clamp(0.5 - c0 / px, 0, 1);
        if (a > 0) {
          const prof = clamp(-c0 / 1.4, 0, 1), haut = clamp(1 - wy / D, 0, 1), gl = C.lumiere ? Math.exp(-Math.hypot(wx - C.lumiere.x, wy - C.lumiere.y) / 7) * (C.lumiere.force || 1) : 0, lc = C.lumiere ? hex(C.lumiere.couleur || '#ffd9a0') : [0, 0, 0];
          const sol0 = [d[p], d[p + 1], d[p + 2]], bruit = (N.f(wx * 5, wy * 5) - 0.5) * 18;
          const cc = [0, 1, 2].map((q) => clamp(ca[q] * (0.55 + 0.45 * prof) + sol0[q] * (0.3 + 0.12 * haut) * (0.6 + 0.4 * prof) + lc[q] * gl * 0.8 + bruit, 0, 255));
          r = mix(r, cc[0], a); gg = mix(gg, cc[1], a); b = mix(b, cc[2], a);
        }
        d[p] = clamp(r, 0, 255); d[p + 1] = clamp(gg, 0, 255); d[p + 2] = clamp(b, 0, 255);
      }
      // soie des galeries marquées (tube blanc-gris, légère transparence)
      for (const e of galeries) if (e.soie) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const wx = (i + 0.5) / GW * L, wy = (j + 0.5) / GH * (D + CIEL) - CIEL; if (wy < 0) continue; const dd = dcap(wx, wy, e.a, e.b) - e.r, p = (j * GW + i) * 4; if (dd > -e.r * 0.28 && dd < 0.18) { const t = clamp(1 - Math.abs(dd + e.r * 0.1) / (e.r * 0.2), 0, 1); for (let q = 0; q < 3; q++) d[p + q] = mix(d[p + q], 226 - q * 6 + (N.f(wx * 9, wy * 9) - 0.5) * 40, t * 0.85); } }
      x.putImageData(im, 0, 0); cacheSol = sc; sale = false;
    }
    C.noeuds = noeuds; C.galeries = galeries;
    C.dessiner = (ctx) => {
      ctx = ctx || canvas.getContext('2d'); if (sale || !cacheSol) construire(); const v = vue(), W = canvas.width, H = canvas.height;
      // ciel et herbe
      const sy = v.oy + CIEL * v.k, gc = ctx.createLinearGradient(0, v.oy, 0, sy); gc.addColorStop(0, '#9fc6e6'); gc.addColorStop(1, '#e8f0e4'); ctx.fillStyle = '#1a1208'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = gc; ctx.fillRect(v.ox, v.oy, L * v.k, CIEL * v.k);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cacheSol, v.ox, v.oy, L * v.k, (D + CIEL) * v.k);
      ctx.save(); ctx.beginPath(); ctx.rect(v.ox, sy, L * v.k, D * v.k); ctx.clip();
      for (const q of C.objets) {
        if (q.type === 'racine') { ctx.strokeStyle = 'rgba(196,164,112,.55)'; ctx.lineWidth = Math.max(1, v.k * 0.18); ctx.lineCap = 'round'; ctx.beginPath(); let px = q.x, py = 0; ctx.moveTo(v.ox + px * v.k, sy); for (let s = 1; s <= 12; s++) { const t = s / 12; px = q.x + Math.sin(t * 5 + q.x) * q.courbe * t * 0.4; py = q.l * t; if (C.cavite(px, py)) break; ctx.lineTo(v.ox + px * v.k, sy + py * v.k); } ctx.stroke(); }
        else if (q.type === 'caillou' && !C.cavite(q.x, q.y)) { const cx = v.ox + q.x * v.k, cy = sy + q.y * v.k, r = q.r * v.k, gr = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r); gr.addColorStop(0, '#b9b09c'); gr.addColorStop(1, '#4e463a'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.78, 0.3, 0, 7); ctx.fill(); }
      }
      ctx.restore();
      // brins d'herbe sur la ligne de surface
      ctx.strokeStyle = sol.herbe; ctx.lineCap = 'round'; for (let i = 0; i < 160; i++) { const x = v.ox + (i / 160) * L * v.k + (N.h(i, 3) - 0.5) * v.k * 0.4, h = v.k * (0.5 + 1.6 * N.h(i, 5)), lean = (N.h(i, 9) - 0.5) * v.k * 0.9; ctx.lineWidth = Math.max(1, v.k * 0.07); ctx.globalAlpha = 0.6 + 0.4 * N.h(i, 11); ctx.beginPath(); ctx.moveTo(x, sy + v.k * 0.1); ctx.quadraticCurveTo(x + lean * 0.3, sy - h * 0.6, x + lean, sy - h); ctx.stroke(); } ctx.globalAlpha = 1;
      ctx.fillStyle = lumiere(sol.herbe, 0.55); ctx.fillRect(v.ox, sy - v.k * 0.12, L * v.k, v.k * 0.3);
      // vignettage
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,0,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    };
    const lumiere = (h, k) => { const c = hex(h); return 'rgb(' + c.map((v) => Math.round(v * k)).join(',') + ')'; };
    C.regler = (r) => { Object.assign(C, r); sale = true; };
    C.taille = () => { const d = Math.min(g.devicePixelRatio || 1, 2), w = Math.round((canvas.clientWidth || canvas.width) * d), h = Math.round((canvas.clientHeight || canvas.height) * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
    C.preset(o.preset || 'fourmiliere');
    return C;
  }
  g.COUPE = { creer, SOLS: Object.keys(SOLS) };
})(typeof window !== 'undefined' ? window : globalThis);
