/*
 * L'Eau — les instruments du canal (agent D). Global `CANAL_INSTRUMENTS`. Script classique, sans dépendance.
 * Une couche à la demande par-dessus `CANAL_VUE` : sondes à houle (courbes en direct, export CSV), capteurs de pression,
 * traceurs colorés (on voit les orbites), champ de vitesses, nombre d'Iribarren, run-up contre la loi de Synolakis, loi de Green.
 *
 *   const I = CANAL_INSTRUMENTS.creer(V, { fond, niveau: 0, batteur: { type, H, T }, noyau: s });
 *   I.sonde(x) · I.pression(x, z) · I.traceurs(x, n) · I.effacer()           // poser et retirer
 *   I.afficher.courbes / .vitesses / .traceurs / .infos = true|false         // couches
 *   I.enregistrer(champs, t, dt)    // à chaque image, avant V.dessiner ; I.csv() → texte
 *   I.mesures() → { iribarren, type, runupLoi, runupMesure, … }
 * Fonctions pures (essais sous Node) : iribarren, synolakis, green, orbites, longueurOnde.
 * Références : Battjes 1974 (ξ), Synolakis 1987 (R/d = 2,831 √(cot β) (H/d)^1,25 ; limite de déferlement H/d < 0,8183 (cot β)^(−10/9)),
 * Green 1838 (H ∝ h^(−1/4)). Les orbites emploient le profil de la houle linéaire pour la forme verticale, ancré sur la
 * vitesse du noyau (CONTRAT § 2 : w(z) = −(z − b)∂u/∂x − u ∂b/∂x dans la limite des vagues longues).
 */
(function (root) {
  'use strict';
  const G = 9.81, RHO = 1000, TAU = Math.PI * 2;

  function nombreOnde(T, h) {
    const w = TAU / T; let k = w * w / G / Math.sqrt(Math.tanh(Math.max(w * w / G * h, 1e-6)));
    for (let i = 0; i < 4; i++) { const th = Math.tanh(k * h); k -= (G * k * th - w * w) / (G * th + G * k * h * (1 - th * th)); }
    return k;
  }
  const longueurOnde = (T, h) => TAU / nombreOnde(T, h);
  // ξ = tan β / √(H / L0), L0 = g T² / 2π ; type d'après Battjes (1974)
  function iribarren(H, T, tanBeta) {
    const L0 = G * T * T / TAU, xi = tanBeta / Math.sqrt(H / L0);
    return { xi, type: xi < 0.5 ? 'déversant' : xi < 3.3 ? 'plongeant' : 'gonflant', L0 };
  }
  // run-up de l'onde solitaire sur une pente (non déferlante), et critère de déferlement ; d : profondeur au large
  function synolakis(H, d, cotBeta) {
    const rel = H / d, limite = 0.8183 * Math.pow(cotBeta, -10 / 9);
    return { R: 2.831 * Math.sqrt(cotBeta) * Math.pow(rel, 1.25) * d, deferle: rel > limite, limite: limite * d };
  }
  const green = (H0, h0, h) => H0 * Math.pow(h0 / h, 0.25);

  // Vitesses d'une particule en (x, z) : u(z), w(z) à partir de la vitesse moyenne U du noyau, de la pente du fond et de ∂U/∂x.
  function orbites(c, x, z, T) {
    const i = Math.max(1, Math.min(c.nx - 2, Math.floor(x / c.dx))), b = c.b[i], h = Math.max(1e-3, c.h[i]);
    if (h < 0.02) return { u: 0, w: 0 };
    const U = c.u ? c.u[i] : 0, dU = c.u ? (c.u[i + 1] - c.u[i - 1]) / (2 * c.dx) : 0, db = (c.b[i + 1] - c.b[i - 1]) / (2 * c.dx);
    const zz = Math.max(0, Math.min(h, z - b));
    const k = T ? nombreOnde(T, h) : 0.01 / h, kh = Math.min(k * h, 20), sh = Math.sinh(kh) || 1e-9;
    const fu = kh < 0.05 ? 1 : kh * Math.cosh(k * zz) / sh, fw = kh < 0.05 ? zz : h * Math.sinh(k * zz) / sh;
    return { u: U * fu, w: -dU * fw + U * db * (kh < 0.05 ? 1 : kh / sh) };
  }

  function creer(V, cfg) {
    cfg = cfg || {};
    const fond = cfg.fond, niveau = cfg.niveau || 0;
    const st = { sondes: [], pressions: [], traceurs: [], t: 0, bat: cfg.batteur || null };
    const afficher = { courbes: true, vitesses: false, traceurs: true, infos: true };
    const COUL = ['#ffd166', '#ef476f', '#06d6a0', '#8ecae6', '#c77dff', '#f4a261'];
    let derniers = null;

    const sonde = (x) => { st.sondes.push({ x, serie: [], coul: COUL[st.sondes.length % COUL.length] }); return st.sondes.length - 1; };
    const pression = (x, z) => { st.pressions.push({ x, z, serie: [], coul: COUL[(st.sondes.length + st.pressions.length) % COUL.length] }); };
    function traceurs(x, n) {
      const c = derniers; if (!c) return;
      const i = Math.max(0, Math.min(c.nx - 1, Math.floor(x / c.dx))), h = c.h[i], b = c.b[i];
      for (let k = 0; k < (n || 5); k++) st.traceurs.push({ x, z: b + h * (0.08 + 0.84 * (k + 0.5) / (n || 5)), trace: [], coul: COUL[k % COUL.length] });
    }
    function effacer() { st.sondes.length = 0; st.pressions.length = 0; st.traceurs.length = 0; }

    function lecture(c, x) { const f = x / c.dx - 0.5, i = Math.max(0, Math.min(c.nx - 2, Math.floor(f))), t = f - i; const s0 = c.b[i] + c.h[i], s1 = c.b[i + 1] + c.h[i + 1]; return { eta: s0 + (s1 - s0) * t, h: c.h[i] + (c.h[i + 1] - c.h[i]) * t }; }

    function enregistrer(c, t, dt) {
      derniers = c; st.t = t; dt = dt || 1 / 30;
      const T = st.bat && st.bat.T;
      st.sondes.forEach(s => { s.serie.push([t, lecture(c, s.x).eta - niveau]); if (s.serie[0][0] < t - 30) s.serie.shift(); });
      st.pressions.forEach(p => { const l = lecture(c, p.x); p.serie.push([t, Math.max(0, RHO * G * (l.eta - p.z)) / 1000]); if (p.serie[0][0] < t - 30) p.serie.shift(); });
      st.traceurs.forEach(p => {                           // avance par pas courts (Heun) pour ne pas sauter l'orbite
        const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
        for (let q = 0; q < n; q++) {
          const a = orbites(c, p.x, p.z, T), b = orbites(c, p.x + a.u * h, p.z + a.w * h, T);
          p.x += 0.5 * (a.u + b.u) * h; p.z += 0.5 * (a.w + b.w) * h;
        }
        const l = lecture(c, p.x), i = Math.max(0, Math.min(c.nx - 1, Math.floor(p.x / c.dx)));
        p.z = Math.max(c.b[i] + 0.02, Math.min(l.eta - 0.01, p.z));
        p.trace.push([p.x, p.z]); if (p.trace.length > 160) p.trace.shift();
      });
      st.traceurs = st.traceurs.filter(p => p.x > 0 && p.x < c.nx * c.dx);
    }

    // pente moyenne du fond dans la zone de déferlement : de la profondeur 3H à la profondeur 0,3H (repli : 1/20)
    function penteZone(H) {
      const f = fond; let xa = null, xb = null;
      for (let i = 0; i < f.nx; i++) { const d = niveau - f.z[i]; if (xa == null && d <= 3 * H && d > 0) xa = i; if (xb == null && xa != null && d <= 0.3 * H) { xb = i; break; } }
      if (xa == null || xb == null || xb <= xa + 2) return null;
      return (f.z[xb] - f.z[xa]) / ((xb - xa) * f.dx);
    }
    function mesures() {
      const b = st.bat; if (!b || !(b.H > 0)) return null;
      const out = { H: b.H, T: b.T || null };
      if (b.T) { const tb = penteZone(b.H) || 0.05; const ir = iribarren(b.H, b.T, tb); out.tanBeta = tb; out.xi = ir.xi; out.type = ir.type; out.L0 = ir.L0; }
      if (b.type === 'solitaire' || b.type === 'onde-N') {
        const d = Math.max(0.1, niveau - Math.min.apply(null, fond.z)), tb = penteZone(b.H) || 0.05, s = synolakis(b.H, d, 1 / tb);
        out.runupLoi = s.R; out.deferleLoi = s.deferle; out.limiteLoi = s.limite; out.cot = 1 / tb;
        if (cfg.noyau && cfg.noyau.mesure) out.runupMesure = cfg.noyau.mesure().runupMax;
      }
      return out;
    }

    // ─── dessin ───
    function txt(ctx, s, x, y, o) { o = o || {}; ctx.font = (o.g ? '600 ' : '') + '12px "Voyages Sans", system-ui, sans-serif'; ctx.textAlign = o.a || 'left'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,12,18,0.75)'; ctx.strokeText(s, x, y); ctx.fillStyle = o.c || '#eaf5fa'; ctx.fillText(s, x, y); }

    function couche(ctx, rep, c, t) {
      const r = rep.rect;
      ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
      if (afficher.vitesses) {                              // champ de vitesses (comme les labos le mesurent par PIV)
        const nxg = Math.max(8, Math.round(r.w / 46)), nzg = Math.max(4, Math.round(r.h / 46));
        for (let a = 0; a < nxg; a++) for (let q = 0; q < nzg; q++) {
          const x = rep.x0 + (a + 0.5) / nxg * (rep.x1 - rep.x0); if (x < 0 || x > c.nx * c.dx) continue;
          const l = lecture(c, x), i = Math.max(0, Math.min(c.nx - 1, Math.floor(x / c.dx))), z = c.b[i] + (q + 0.5) / nzg * Math.max(0.01, l.h);
          if (l.h < 0.15) continue;
          const o = orbites(c, x, z, st.bat && st.bat.T), px = rep.x2px(x), py = rep.z2px(z), m = Math.hypot(o.u, o.w);
          if (m < 0.01) continue;
          const L = Math.min(34, 10 + m * 40), ux = o.u / m, uz = -o.w / m * (rep.sz / rep.sx);   // flèche dans l'espace écran
          const nrm = Math.hypot(ux, uz) || 1;
          ctx.strokeStyle = 'rgba(255,230,150,0.9)'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 1.5;
          const ex = px + ux / nrm * L, ey = py + uz / nrm * L;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - (ux + uz * 0.5) / nrm * 6, ey - (uz - ux * 0.5) / nrm * 6); ctx.lineTo(ex - (ux - uz * 0.5) / nrm * 6, ey - (uz + ux * 0.5) / nrm * 6); ctx.fill();
        }
      }
      if (afficher.traceurs) st.traceurs.forEach(p => {
        ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 1; i < p.trace.length; i++) { ctx.strokeStyle = p.coul; ctx.globalAlpha = i / p.trace.length * 0.9; ctx.beginPath(); ctx.moveTo(rep.x2px(p.trace[i - 1][0]), rep.z2px(p.trace[i - 1][1])); ctx.lineTo(rep.x2px(p.trace[i][0]), rep.z2px(p.trace[i][1])); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.fillStyle = p.coul; ctx.beginPath(); ctx.arc(rep.x2px(p.x), rep.z2px(p.z), 4.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#06141c'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      st.sondes.forEach((s, k) => {                         // sonde à deux fils : un mât, un fil, la valeur
        if (s.x < rep.x0 - 0.5 || s.x > rep.x1 + 0.5) return;
        const l = lecture(c, s.x), X = rep.x2px(s.x), yt = r.y + 4, ys = rep.z2px(l.eta);
        ctx.strokeStyle = 'rgba(230,240,245,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X - 3, yt); ctx.lineTo(X - 3, rep.z2px(c.b[Math.max(0, Math.min(c.nx - 1, Math.floor(s.x / c.dx)))])); ctx.moveTo(X + 3, yt); ctx.lineTo(X + 3, ys + 24); ctx.stroke();
        ctx.fillStyle = s.coul; ctx.fillRect(X - 7, yt, 14, 6); ctx.beginPath(); ctx.arc(X, ys, 5, 0, TAU); ctx.fill();
        txt(ctx, 'S' + (k + 1) + ' ' + ((l.eta - niveau) >= 0 ? '+' : '') + (l.eta - niveau).toFixed(2).replace('.', ',') + ' m', X + 9, yt + 16, { c: s.coul });
      });
      st.pressions.forEach((p, k) => {
        const X = rep.x2px(p.x), Y = rep.z2px(p.z), v = p.serie.length ? p.serie[p.serie.length - 1][1] : 0;
        ctx.fillStyle = p.coul; ctx.fillRect(X - 6, Y - 6, 12, 12); ctx.strokeStyle = '#06141c'; ctx.lineWidth = 1.5; ctx.strokeRect(X - 6, Y - 6, 12, 12);
        txt(ctx, 'P' + (k + 1) + ' ' + v.toFixed(1).replace('.', ',') + ' kPa', X + 9, Y + 4, { c: p.coul });
      });
      ctx.restore();
      if (afficher.courbes && (st.sondes.length || st.pressions.length)) courbes(ctx, rep);
      if (afficher.infos) infos(ctx, rep);
    }

    // l'écran de laboratoire : une courbe par sonde, 30 s glissantes, échelle commune
    function courbes(ctx, rep) {
      const r = rep.rect, w = Math.min(260, r.w - 20), h = 118, x = r.x + r.w - w - 10, y = r.y + 10 + (rep.mapH ? 0 : 0);
      ctx.fillStyle = 'rgba(6,16,22,0.8)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(200,225,235,0.35)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      const px = x + 34, pw = w - 42, py = y + 8, ph = h - 30;
      let m = 0.05; st.sondes.forEach(s => s.serie.forEach(q => { m = Math.max(m, Math.abs(q[1])); }));
      const ech = Math.pow(10, Math.ceil(Math.log10(m * 1.2))) * (m * 1.2 / Math.pow(10, Math.ceil(Math.log10(m * 1.2))) > 0.5 ? 1 : 0.5);
      ctx.strokeStyle = 'rgba(200,225,235,0.18)'; ctx.lineWidth = 1;
      [-1, 0, 1].forEach(g => { const yy = py + ph / 2 - g * ph / 2; ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px + pw, yy); ctx.stroke(); });
      txt(ctx, '+' + ech.toFixed(2).replace('.', ','), x + 3, py + 10); txt(ctx, '0', x + 3, py + ph / 2 + 4); txt(ctx, 'm', x + 3, py + ph);
      txt(ctx, '−30 s', px, y + h - 6); txt(ctx, 'maintenant', px + pw, y + h - 6, { a: 'right' });
      const tt = st.t;
      st.sondes.forEach(s => {
        ctx.beginPath(); ctx.strokeStyle = s.coul; ctx.lineWidth = 1.6;
        s.serie.forEach((q, i) => { const X = px + (q[0] - (tt - 30)) / 30 * pw, Y = py + ph / 2 - Math.max(-1, Math.min(1, q[1] / ech)) * ph / 2; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        ctx.stroke();
      });
    }

    function infos(ctx, rep) {
      const m = mesures(); if (!m) return;
      const r = rep.rect, l = [];
      if (m.xi != null) l.push('ξ = ' + m.xi.toFixed(2).replace('.', ',') + ' : ' + m.type);
      if (m.runupLoi != null) { l.push('Montée, loi : ' + m.runupLoi.toFixed(2).replace('.', ',') + ' m' + (m.deferleLoi ? ' (la loi vaut sans déferlement)' : '')); if (m.runupMesure != null) l.push('Montée, mesure : ' + m.runupMesure.toFixed(2).replace('.', ',') + ' m'); }
      if (!l.length) return;
      const w = 250, h = 12 + l.length * 17, x = r.x + 42, y = r.y + r.h - h - 10;
      ctx.fillStyle = 'rgba(6,16,22,0.8)'; ctx.fillRect(x, y, Math.min(w, r.w - 60), h);
      l.forEach((s, i) => txt(ctx, s, x + 8, y + 18 + i * 17, { g: i === 0 }));
    }
    V.couches.push(couche);

    function csv() {
      const cols = st.sondes.map((s, i) => 'sonde' + (i + 1) + '_x' + s.x.toFixed(1)).concat(st.pressions.map((p, i) => 'pression' + (i + 1) + '_kPa'));
      const n = Math.max.apply(null, [0].concat(st.sondes.map(s => s.serie.length), st.pressions.map(p => p.serie.length)));
      const lignes = ['t_s;' + cols.join(';')];
      for (let i = 0; i < n; i++) {
        const ref = st.sondes[0] ? st.sondes[0].serie[i] : st.pressions[0].serie[i];
        lignes.push([ref ? ref[0].toFixed(3) : ''].concat(st.sondes.map(s => s.serie[i] ? s.serie[i][1].toFixed(4) : ''), st.pressions.map(p => p.serie[i] ? p.serie[i][1].toFixed(3) : '')).join(';'));
      }
      return lignes.join('\n');
    }
    V.surToucher((x, z) => { if (V.etat.outil === 'sonde') sonde(x); else if (V.etat.outil === 'pression') pression(x, z); else if (V.etat.outil === 'traceurs') traceurs(x, 5); });
    return { sonde, pression, traceurs, effacer, enregistrer, mesures, csv, afficher, etat: st, regler(b) { st.bat = b; } };
  }

  const API = { creer, iribarren, synolakis, green, orbites, longueurOnde, nombreOnde };
  root.CANAL_INSTRUMENTS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
