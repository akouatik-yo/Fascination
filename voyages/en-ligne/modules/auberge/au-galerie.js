/* L'Auberge · le banc « galerie » : un mur du salon, un grand cadre doré, un tableau à la fois, et les instruments.
   Le tableau est peint dans sa propre toile (celle que la pipette lit), puis reporté pixel pour pixel dans le cadre.
   Rien ne bouge sans le doigt : on ne redessine que quand quelque chose change. */
(function (AU) {
  'use strict';
  const N = AU.noyau, TAU = Math.PI * 2;
  const SERIF = "'Voyages Serif', Georgia, serif";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fr = (v, d) => v.toFixed(d == null ? 1 : d).replace('.', ',');
  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c; };

  /* ───── le décor : papier peint, lambris, lampe de tableau, appliques ───── */
  function motif(c, img, cote, secours) {
    if (!img) return secours;
    const t = toile(cote, cote); t.getContext('2d').drawImage(img, 0, 0, cote, cote);
    return c.createPattern(t, 'repeat');
  }
  const lueur = (c, x, y, r, rvb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rvb + ',' + a + ')'); g.addColorStop(0.45, 'rgba(' + rvb + ',' + a * 0.35 + ')'); g.addColorStop(1, 'rgba(' + rvb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  function applique(c, x, y, u) {
    lueur(c, x, y - u * 0.5, u * 2.6, '255,180,90', 0.5);
    const or = c.createLinearGradient(x - u * 0.3, 0, x + u * 0.3, 0); or.addColorStop(0, '#5a3d14'); or.addColorStop(0.45, '#f0d28c'); or.addColorStop(1, '#4a3010');
    c.fillStyle = or; c.beginPath(); c.ellipse(x, y + u * 0.62, u * 0.12, u * 0.3, 0, 0, TAU); c.fill();
    c.fillRect(x - u * 0.035, y + u * 0.1, u * 0.07, u * 0.5); c.beginPath(); c.ellipse(x, y + u * 0.1, u * 0.2, u * 0.06, 0, 0, TAU); c.fill();
    c.fillStyle = '#e9d6ac'; c.fillRect(x - u * 0.065, y - u * 0.34, u * 0.13, u * 0.44);
    lueur(c, x, y - u * 0.5, u * 0.34, '255,220,140', 0.95);
    c.fillStyle = '#fff3c8'; c.beginPath(); c.moveTo(x, y - u * 0.68); c.bezierCurveTo(x + u * 0.1, y - u * 0.5, x + u * 0.07, y - u * 0.37, x, y - u * 0.37); c.bezierCurveTo(x - u * 0.07, y - u * 0.37, x - u * 0.1, y - u * 0.5, x, y - u * 0.68); c.fill();
  }
  function peindreMur(c, W, H, k, plinthe, cx, haut) {
    const u = Math.min(W, H), I = AU.pretes;
    c.fillStyle = motif(c, I['au-tx-papier'], Math.round(300 * k), '#3c4a38'); c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(16,8,4,.38)'; c.fillRect(0, 0, W, H);
    lueur(c, cx, haut, Math.max(W, H) * 0.55, '255,190,110', 0.55);
    let v = c.createLinearGradient(0, 0, 0, haut); v.addColorStop(0, 'rgba(8,4,2,.7)'); v.addColorStop(1, 'rgba(8,4,2,0)');
    c.fillStyle = v; c.fillRect(0, 0, W, haut);
    const y = plinthe, hl = H - y;
    if (hl > 8) {
      c.fillStyle = motif(c, I['au-tx-lambris'], Math.round(230 * k), '#3a2113');
      c.save(); c.translate(0, y); c.fillRect(0, 0, W, hl); c.restore();
      v = c.createLinearGradient(0, y, 0, H); v.addColorStop(0, 'rgba(20,8,0,.15)'); v.addColorStop(1, 'rgba(10,4,0,.7)'); c.fillStyle = v; c.fillRect(0, y, W, hl);
      const cim = c.createLinearGradient(0, y - 6 * k, 0, y + 8 * k); cim.addColorStop(0, '#c08c52'); cim.addColorStop(0.3, '#6a3d20'); cim.addColorStop(1, '#1c0e06');
      c.fillStyle = cim; c.fillRect(0, y - 6 * k, W, 13 * k);
    }
    v = c.createRadialGradient(W / 2, H * 0.4, u * 0.55, W / 2, H * 0.45, Math.hypot(W, H) * 0.66);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  }
  /* la lampe de laiton posée au-dessus du tableau */
  function lampe(c, cx, y, l, k) {
    const or = c.createLinearGradient(0, y - 12 * k, 0, y + 2 * k); or.addColorStop(0, '#fbe6a8'); or.addColorStop(0.5, '#a97c33'); or.addColorStop(1, '#3d280d');
    lueur(c, cx, y + 6 * k, l * 0.75, '255,205,130', 0.4);
    c.fillStyle = or; c.fillRect(cx - 2 * k, y - 16 * k, 4 * k, 10 * k);
    c.beginPath(); c.roundRect(cx - l / 2, y - 9 * k, l, 9 * k, [9 * k, 9 * k, 2 * k, 2 * k]); c.fill();
    c.fillStyle = 'rgba(255,240,200,.95)'; c.fillRect(cx - l / 2 + 5 * k, y - 1.5 * k, l - 10 * k, 2 * k);
  }
  /* cadre découpé en 5 × 5 : les angles et les ornements du milieu gardent leurs proportions, seuls les rangs s'étirent */
  function peindreCadre(c, n, x, y, l, h, F) {
    const img = AU.pretes['gal-cadre-' + (n < 10 ? '0' + n : n)], d = AU.cadres[n];
    c.save(); c.shadowColor = 'rgba(0,0,0,.72)'; c.shadowBlur = F; c.shadowOffsetX = F * 0.2; c.shadowOffsetY = F * 0.45;
    if (!img) { c.fillStyle = '#8a6428'; c.fillRect(x - F, y - F, l + 2 * F, h + 2 * F); c.restore(); c.fillStyle = '#140d05'; c.fillRect(x, y, l, h); return; }
    const [w, ht, x0, y0, x1, y1] = d, s = F / Math.min(x0, w - x1, ht - y1);
    const coupes = (o, a, b, fin, p, taille) => {
      const iw = b - a, q = a + iw * 0.2, c0 = a + iw * 0.38, c1 = a + iw * 0.62, mil = Math.min((c1 - c0) * s, taille * 0.3), coin = Math.min(iw * 0.2 * s, taille * 0.24);
      const src = [0, q, c0, c1, b - iw * 0.2, fin];
      const dst = [p - a * s, p + coin, p + taille / 2 - mil / 2, p + taille / 2 + mil / 2, p + taille - coin, p + taille + (fin - b) * s];
      return { src, dst };
    };
    const X = coupes(0, x0, x1, w, x, l), Y = coupes(0, y0, y1, ht, y, h);
    const t = toile(Math.ceil(X.dst[5] - X.dst[0]) + 2, Math.ceil(Y.dst[5] - Y.dst[0]) + 2), g = t.getContext('2d');
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      if (i > 0 && i < 4 && j > 0 && j < 4) continue;
      const dx = Math.floor(X.dst[i] - X.dst[0]), dy = Math.floor(Y.dst[j] - Y.dst[0]);
      g.drawImage(img, X.src[i], Y.src[j], X.src[i + 1] - X.src[i], Y.src[j + 1] - Y.src[j], dx, dy, Math.ceil(X.dst[i + 1] - X.dst[0]) - dx, Math.ceil(Y.dst[j + 1] - Y.dst[0]) - dy);
    }
    c.drawImage(t, Math.round(X.dst[0]), Math.round(Y.dst[0]));
    c.restore();
  }
  function rideau(c, L, H, lignes) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const g = c.createLinearGradient(i * L / n, 0, (i + 1) * L / n, 0);
      g.addColorStop(0, '#2a0a0e'); g.addColorStop(0.45, '#7a2026'); g.addColorStop(0.6, '#8f2a2c'); g.addColorStop(1, '#2a0a0e');
      c.fillStyle = g; c.fillRect(Math.floor(i * L / n), 0, Math.ceil(L / n) + 1, H);
    }
    const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,.5)'); v.addColorStop(0.3, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = v; c.fillRect(0, 0, L, H);
    c.fillStyle = '#f4e3bd'; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = Math.round(Math.min(L, H) * 0.055);
    lignes.forEach((s, i) => { c.font = (i ? 'italic ' : '') + Math.round(t * (i ? 0.85 : 1.2)) + 'px ' + SERIF; c.fillText(s, L / 2, H / 2 + (i - (lignes.length - 1) / 2) * t * 1.8); });
  }

  AU.bancs.galerie = {
    id: 'galerie', nom: 'La galerie', phrase: 'Des tableaux immobiles qui n’en font qu’à leur tête.',
    creer(hote, ctx) {
      const T = N.toile(hote, { budget: 2.6e6 }), cv = T.canvas, c = cv.getContext('2d');
      const tab = toile(2, 2), ct = tab.getContext('2d', { willReadFrequently: true });
      let W = 2, H = 2, k = 1, R = { x: 0, y: 0, l: 2, h: 2, F: 10, pl: 0, mb: 10 }, mur = null, actif = true, temps = 0, dernier = 0;
      let id = 'echiquier', etats = {}, cible = 0, rev = 0, sale = true, peindre = true, voile = false, annonce = null;
      let instrument = null, prises = [], regle = null, gab = null, geste = null, decouverts = {}, message = '';
      const ill = () => AU.illusions[id];
      const S = () => etats[id] || (etats[id] = ill().creer());
      const salir = () => { sale = true; peindre = true; };
      /* chaque image arrivée refait le mur ; le tableau, lui, attend qu'elles soient toutes là */
      AU.charger(Object.keys(AU.images).filter((n) => /^(au-tx-|gal-cadre-|obj-)/.test(n)), () => { mur = null; sale = true; }).then(() => { mur = null; chauffes.clear(); for (const n in vignettes) { vignettes[n].fait = false; if (!aVoir.includes(n)) aVoir.push(n); } salir(); });
      const finEcoute = AU.huile.ecouter(() => salir());        // une peinture vient de sécher
      let vignettes = {}, aVoir = [], calme = 0, chauffes = new Set(), lumiere = 1;
      if (document.fonts) document.fonts.load('20px "Voyages Serif"').then(() => { sale = true; }, () => {});

      function mesures(n) {
        const m = ctx.marges(), x0 = m.gauche * k, y0 = m.haut * k, w = W - (m.gauche + m.droite) * k, h = H - (m.haut + m.bas) * k;
        const u = Math.min(w, h), F = Math.round(clamp(u * 0.075, 22 * k, 46 * k)), pl = Math.round(clamp(H * 0.082, 60 * k, 80 * k));
        const d = AU.cadres[n], s = F / Math.min(d[2], d[0] - d[4], d[1] - d[5]);
        const mg = d[2] * s, md = (d[0] - d[4]) * s, mt = d[3] * s, mb = (d[1] - d[5]) * s, lum = 14 * k;
        let l = Math.floor(w - mg - md - 4 * k), ht = Math.floor(h - mt - mb - lum - pl - 4 * k);
        if (l / ht > 1.34) l = Math.floor(ht * 1.34); else if (ht / l > 1.5) ht = Math.floor(l * 1.5);
        l = Math.max(2, l); ht = Math.max(2, ht);
        return { x: Math.round(x0 + (w - l - md + mg) / 2), y: Math.round(y0 + lum + mt + (h - mt - mb - lum - pl - ht) / 2), l, h: ht, F, pl, mt, mb };
      }
      function cadrer() {
        R = mesures(ill().cadre || 0); const l = R.l, ht = R.h; chauffes.clear(); calme = 0; if (voile) prechauffer();
        if (tab.width !== l || tab.height !== ht) { tab.width = l; tab.height = ht; }
        mur = null; regle = null; gab = null; prises = []; salir();
      }
      /* pendant qu'on regarde, les deux tableaux voisins sèchent en réserve */
      function prechauffer() {
        const i = AU.ordre.indexOf(id), n = (voile ? [0, 1, -1] : [1, -1]).map((d) => AU.ordre[(i + d + AU.ordre.length) % AU.ordre.length]).find((q) => !chauffes.has(q)); if (!n) return;
        chauffes.add(n); const q = AU.illusions[n]; if (!q.huile) return;
        const r = mesures(q.cadre || 0), t = toile(r.l, r.h), h = AU.huile.humide; q.dessiner(t.getContext('2d'), r.l, r.h, q.creer(), 0, 0); AU.huile.humide = h;
      }
      function vignette(n) {
        const v = vignettes[n], g = v.getContext('2d'), i = AU.illusions[n]; v.fait = true; AU.huile.mode = 'esquisse';
        try { if (i.mouvement) rideau(g, 216, 270, ['voilé']); else i.dessiner(g, 216, 270, i.creer(), 0, 0); } finally { AU.huile.mode = ''; }
      }
      function peindreTableau() {
        AU.huile.humide = false; ct.clearRect(0, 0, R.l, R.h); ct.save(); ct.globalAlpha = 1;
        if (voile) rideau(ct, R.l, R.h, ['Ce tableau est voilé', 'Il semble bouger tout seul.', 'Touche le rideau pour le découvrir']);
        else ill().dessiner(ct, R.l, R.h, ctx.reduit && id === 'derive' ? Object.assign({}, S(), { suite: 'muette' }) : S(), rev, temps);
        ct.restore();
        /* tableau encore frais : il reste dans la pénombre, puis la bougie s'approche en une seconde */
        if (AU.huile.humide) lumiere = 0; AU.huile.eclairage = lumiere < 1;
      }
      const pixel = (x, y) => { const d = ct.getImageData(clamp(x | 0, 0, R.l - 1), clamp(y | 0, 0, R.h - 1), 1, 1).data; return [d[0], d[1], d[2]]; };

      function texte(s, x, y, taille, couleur, police, maxl) {
        c.font = (police || '') + ' ' + Math.round(taille) + 'px ' + SERIF; c.fillStyle = couleur;
        while (maxl && c.measureText(s).width > maxl && taille > 9) { taille *= 0.94; c.font = (police || '') + ' ' + Math.round(taille) + 'px ' + SERIF; }
        c.fillText(s, x, y);
      }
      function plaque() {
        const y = R.y + R.h + R.mb + 4 * k, h = R.pl - 6 * k, l = Math.min(W - 16 * k, Math.max(R.l, 340 * k)), x = (W - l) / 2;
        c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 10 * k; c.shadowOffsetY = 4 * k;
        const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#2b1a10'); g.addColorStop(1, '#190e08');
        c.beginPath(); c.roundRect(x, y, l, h, 9 * k); c.fillStyle = g; c.fill(); c.restore();
        c.lineWidth = 1.2 * k; c.strokeStyle = 'rgba(222,176,100,.7)'; c.beginPath(); c.roundRect(x + 2 * k, y + 2 * k, l - 4 * k, h - 4 * k, 7 * k); c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        const cx = x + l / 2, y1 = y + h * 0.33, y2 = y + h * 0.7, ml = l - 20 * k;
        if (instrument === 'pipette' && prises.length) {
          const e = h - 14 * k, pos = [x + l * 0.5 - e * 1.02, x + l * 0.5 + e * 0.02];
          c.fillStyle = '#807d78'; c.fillRect(cx - e * 1.3, y + 5 * k, e * 2.6, h - 10 * k);
          prises.forEach((p, i) => {
            const v = pixel(p[0], p[1]);
            c.fillStyle = 'rgb(' + v + ')'; c.fillRect(pos[i], y + 7 * k, e, e);
            c.textAlign = i ? 'left' : 'right';
            const tx = i ? cx + e * 1.45 : cx - e * 1.45;
            texte('Point ' + (i + 1), tx, y1, 13 * k, '#cbb48a'); texte(v.join(' · '), tx, y2, 15 * k, '#fff1d4', 'bold', l / 2 - e * 1.6);
          });
          if (prises.length === 1) { c.textAlign = 'left'; texte('touche un autre point', cx + e * 0.2, y + h / 2, 12 * k, '#1a120c', 'italic', e * 1.05); }
          return;
        }
        let t1 = ill().nom, t2 = message || ill().phrase;
        if (instrument === 'pipette') t2 = 'Touche deux points du tableau pour comparer leurs couleurs.';
        if (instrument === 'regle' && regle) { const [a, b] = regle, dx = b[0] - a[0], dy = b[1] - a[1]; t1 = 'Règle : ' + fr(100 * Math.hypot(dx, dy) / R.l) + ' % de la largeur'; t2 = 'Inclinaison : ' + fr(Math.abs(dy) < 0.5 ? 0 : Math.atan(dy / (dx || 1e-6)) * 180 / Math.PI) + '°. Tire ses deux bouts.'; }
        if (instrument === 'gabarit' && gab) { t1 = 'Gabarit : ' + fr(200 * gab[2] / R.l) + ' % de la largeur'; t2 = 'Pose l’anneau sur un disque ; tire la poignée pour l’ajuster.'; }
        texte(t1, cx, y + h * 0.27, 17 * k, '#f4dfae', 'bold', ml);
        c.font = 'italic ' + Math.round(13.5 * k) + 'px ' + SERIF;
        const lignes = ['']; for (const m of t2.split(' ')) { const d = lignes[lignes.length - 1], e = d ? d + ' ' + m : m; if (c.measureText(e).width > ml && d) lignes.push(m); else lignes[lignes.length - 1] = e; }
        if (lignes.length === 1) texte(t2, cx, y + h * 0.68, 14 * k, '#e6d4b0', 'italic', ml);
        else lignes.slice(0, 2).forEach((l, i) => texte(l, cx, y + h * (0.57 + i * 0.25), 13.5 * k, '#e6d4b0', 'italic', ml));
      }
      function instruments() {
        c.save(); c.translate(R.x, R.y); c.beginPath(); c.rect(-R.F, -R.F, R.l + 2 * R.F, R.h + 2 * R.F); c.clip();
        const or = '#ffd783', noir = '#130c05';
        const rond = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(19,12,5,.35)'; c.fill(); c.lineWidth = 4 * k; c.strokeStyle = noir; c.stroke(); c.lineWidth = 2 * k; c.strokeStyle = or; c.stroke(); };
        if (instrument === 'pipette') prises.forEach((p, i) => { rond(p[0], p[1], 11 * k); c.font = 'bold ' + 13 * k + 'px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3 * k; c.strokeStyle = noir; c.strokeText(i + 1, p[0], p[1] - 22 * k); c.fillStyle = or; c.fillText(i + 1, p[0], p[1] - 22 * k); });
        if (instrument === 'regle' && regle) {
          const [a, b] = regle, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), n = Math.hypot(b[0] - a[0], b[1] - a[1]);
          c.save(); c.translate(a[0], a[1]); c.rotate(ang);
          /* le bord supérieur de la réglette est la droite mesurée : elle ne masque pas ce qu'on vise */
          c.fillStyle = 'rgba(216,169,90,.82)'; c.fillRect(0, 0, n, 17 * k); c.fillStyle = noir; c.fillRect(0, -0.7 * k, n, 1.4 * k);
          for (let i = 0, d = R.l / 50; i * d <= n; i++) c.fillRect(i * d - 0.5 * k, 0, k, (i % 5 ? 4 : 9) * k);
          c.restore(); rond(a[0], a[1], 13 * k); rond(b[0], b[1], 13 * k);
        }
        if (instrument === 'gabarit' && gab) {
          const [x, y, r] = gab; c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = 4 * k; c.strokeStyle = noir; c.stroke(); c.lineWidth = 2 * k; c.strokeStyle = or; c.stroke();
          rond(x + r * 0.707, y + r * 0.707, 12 * k); c.fillStyle = or; c.fillRect(x - 6 * k, y - k, 12 * k, 2 * k); c.fillRect(x - k, y - 6 * k, 2 * k, 12 * k);
        }
        c.restore();
      }
      function penombre() {
        const e = lumiere * lumiere * (3 - 2 * lumiere), x = R.x + R.l / 2, y = R.y - R.F * 0.4, D = Math.hypot(R.l, R.h) * 1.15, r = D * (0.42 + 1.1 * e), a = 0.86 * (1 - e);
        const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(24,10,2,' + a * 0.35 + ')'); g.addColorStop(0.55, 'rgba(18,8,3,' + a * 0.8 + ')'); g.addColorStop(1, 'rgba(12,6,4,' + a + ')');
        c.fillStyle = g; c.fillRect(R.x, R.y, R.l, R.h);
      }
      function composer() {
        if (!mur) {
          mur = toile(W, H); const m = mur.getContext('2d');
          const cx = R.x + R.l / 2, haut = R.y - R.mt - 2 * k;
          peindreMur(m, W, H, k, Math.round(Math.min(H - 20 * k, R.y + R.h + R.mb + R.pl * 0.6)), cx, Math.max(30 * k, haut));
          const libre = R.x - R.F;
          if (libre > 110 * k) for (const x of [libre * 0.52, W - libre * 0.52]) applique(m, x, R.y + R.h * 0.32, 56 * k);
          lampe(m, cx, haut, Math.min(150 * k, R.l * 0.45), k);
          peindreCadre(m, ill().cadre || 0, R.x, R.y, R.l, R.h, R.F);
        }
        c.drawImage(mur, 0, 0);
        c.drawImage(tab, R.x, R.y);
        if (lumiere < 1) penombre();
        if (instrument && !voile) instruments();
        plaque();
      }

      function choisirInstrument(n) {
        instrument = instrument === n ? null : n; prises = []; message = '';
        if (instrument === 'regle') regle = [[R.l * 0.22, R.h * 0.5], [R.l * 0.78, R.h * 0.5]];
        if (instrument === 'gabarit') gab = [R.l * 0.5, R.h * 0.5, Math.min(R.l, R.h) * 0.12];
        sale = true; ctx.emettre('reglages');
      }
      function voiler() {
        annonce && annonce.fin(); annonce = null; voile = false;
        if (!ill().mouvement) return;
        if (ctx.reduit) { message = id === 'derive' ? 'Sans mouvement : deux tons qui se répètent, sans aucun sens de rotation.' : ill().anime ? 'Sans mouvement : fais-le avancer avec ton doigt.' : ''; return; }
        voile = true;
        annonce = ctx.annonce({ texte: ill().mouvement, lancer() { voile = false; salir(); }, arreter() { voile = true; salir(); } });
      }
      function choisir(n) {
        if (!AU.illusions[n]) return;
        id = n; lumiere = 1; AU.huile.eclairage = false; cible = rev = 0; prises = []; instrument = null; message = ''; geste = null; temps = 0;
        if (W > 20) cadrer();
        voiler(); if (voile && R.l > 20) prechauffer();      // la peinture sèche derrière le rideau
        salir(); ctx.emettre('reglages');
      }
      function voisin(d) { const i = AU.ordre.indexOf(id); choisir(AU.ordre[(i + d + AU.ordre.length) % AU.ordre.length]); ctx.son.jouer('papier'); }

      /* ── gestes ── */
      const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width - R.x, (e.clientY - r.top) * H / r.height - R.y]; };
      const dedans = (p) => p[0] >= 0 && p[1] >= 0 && p[0] < R.l && p[1] < R.h;
      const borner = (p) => [clamp(p[0], 0, R.l - 1), clamp(p[1], 0, R.h - 1)];
      const bas = (e) => {
        if (geste) return;
        const p = local(e);
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* pointeur déjà relâché */ }
        geste = { id: e.pointerId, p0: p, type: 'mur' };
        if (voile && dedans(p)) { voiler(); annonce && annonce.lancer(); salir(); geste = null; return; }
        const pres = (a, r) => Math.hypot(p[0] - a[0], p[1] - a[1]) < (r || 30) * k;
        if (instrument === 'regle' && regle) {
          const i = regle.findIndex((a) => pres(a));
          if (i >= 0) geste = { id: e.pointerId, type: 'bout', i };
          else if (dedans(p)) geste = { id: e.pointerId, type: 'regle', p0: p, r0: regle.map((a) => a.slice()) };
        } else if (instrument === 'gabarit' && gab) {
          if (pres([gab[0] + gab[2] * 0.707, gab[1] + gab[2] * 0.707])) geste = { id: e.pointerId, type: 'rayon' };
          else if (dedans(p)) geste = { id: e.pointerId, type: 'gab', dx: gab[0] - p[0], dy: gab[1] - p[1] };
        } else if (instrument === 'pipette' && dedans(p)) {
          if (prises.length === 2) prises = [];
          prises.push(p); geste = { id: e.pointerId, type: 'pipette', i: prises.length - 1 };
        } else if (dedans(p) && ill().anime && ctx.reduit) {
          geste = { id: e.pointerId, type: 'main', x: p[0], t0: temps };      // sans mouvement : le doigt fait avancer le tableau
        } else if (dedans(p) && ill().toucher) {
          if (ill().arret) S()._t = temps;
          const prise = ill().toucher(S(), p[0], p[1], R.l, R.h); salir(); ctx.emettre('action');
          if (prise) { geste = { id: e.pointerId, type: 'tableau', prise }; if (S().valide === false && cible) { cible = 0; } message = ''; ctx.son.jouer('touche'); }
        }
        sale = true;
      };
      const bouge = (e) => {
        if (!geste || geste.id !== e.pointerId) return;
        const p = local(e);
        if (geste.type === 'bout') {
          regle[geste.i] = borner(p);
          const o = regle[1 - geste.i];
          if (Math.abs(regle[geste.i][1] - o[1]) < 6 * k) regle[geste.i][1] = o[1];          // accroche à l'horizontale
          else if (Math.abs(regle[geste.i][0] - o[0]) < 6 * k) regle[geste.i][0] = o[0];
        } else if (geste.type === 'regle') regle = geste.r0.map((a) => [a[0] + p[0] - geste.p0[0], a[1] + p[1] - geste.p0[1]]);
        else if (geste.type === 'rayon') gab[2] = clamp(Math.hypot(p[0] - gab[0], p[1] - gab[1]), 8 * k, R.l / 2);
        else if (geste.type === 'gab') { gab[0] = p[0] + geste.dx; gab[1] = p[1] + geste.dy; }
        else if (geste.type === 'pipette') prises[geste.i] = borner(p);
        else if (geste.type === 'main') { temps = Math.max(0, geste.t0 + (p[0] - geste.x) / R.l * 8); peindre = true; }
        else if (geste.type === 'tableau') { ill().glisser(S(), geste.prise, p[0], p[1], R.l, R.h); peindre = true; }
        sale = true;
      };
      const haut = (e) => {
        if (!geste || geste.id !== e.pointerId) return;
        const g = geste;                                  // voisin() change de tableau et efface le geste en cours
        if (g.type === 'mur' && e.type === 'pointerup') { const d = local(e)[0] - g.p0[0]; if (Math.abs(d) > 50 * k) voisin(d < 0 ? 1 : -1); }
        if (g.type === 'tableau') { ctx.emettre('action'); if (ill().suite) message = ill().suite(S()) || ''; salir(); }
        geste = null;
      };
      cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge);
      cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut);

      const inst = {
        taille(l, h, dpr) { const t = T.tailler(l, h, dpr, ctx.qualite.niveau === 'eco' ? 0.75 : 1); W = t.w; H = t.h; k = t.k; cadrer(); },
        image(t, dt) {
          if (!actif || W < 20) return;
          if (ill().anime && !voile && !ctx.reduit && !(ill().arret && ill().arret(S()))) { temps += Math.min(0.5, dt); salir(); }
          if (rev !== cible) { rev = ctx.reduit ? cible : clamp(rev + Math.sign(cible - rev) * dt / 0.7, 0, 1); salir(); }
          if (aVoir.length) vignette(aVoir.shift());
          if (lumiere < 1 && !AU.huile.humide) { lumiere = Math.min(1, lumiere + Math.min(0.5, dt)); if (lumiere === 1) AU.huile.eclairage = false; sale = true; }
          if (!sale) { if (AU.huile.sec() && (calme += dt) > (voile ? 0.05 : 0.8) && !aVoir.length && (!ill().anime || voile)) { calme = 0.4; prechauffer(); } return; }
          calme = 0;
          if (peindre) peindreTableau();
          composer(); sale = peindre = false;
        },
        regler(cle, v) { S()[cle] = v; salir(); },
        reglages() { const s = S(); return (ill().params || []).map((p) => Object.assign({}, p, { valeur: s[p.cle] })); },
        prereglages() {
          return AU.ordre.map((n) => {
            const i = AU.illusions[n]; if (!vignettes[n]) vignettes[n] = toile(216, 270);
            if (!vignettes[n].fait && !aVoir.includes(n)) aVoir.push(n);
            return { id: n, nom: i.nom, phrase: i.famille, vignette: vignettes[n] };
          });
        },
        appliquer: choisir,
        etat() { return { v: 1, banc: 'galerie', id, etats: JSON.parse(JSON.stringify(etats)) }; },
        restaurer(e) { if (!e) return; if (e.etats) etats = JSON.parse(JSON.stringify(e.etats)); if (e.id) choisir(e.id); salir(); },
        vues: () => [],
        actions() {
          const i = ill(), n = i.instrument, s = S(), a = [{ id: 'avant', nom: '‹', aide: 'Tableau précédent' }, { id: 'apres', nom: '›', aide: 'Tableau suivant' }];
          if (n) a.push({ id: n, nom: n === 'pipette' ? 'Pipette' : n === 'regle' ? 'Règle' : 'Gabarit', actif: instrument === n, tiroir: true });
          if (i.ajuste && s.taille !== undefined && s.taille !== 1 && !s.valide) a.push({ id: 'valider', nom: 'Valider mon réglage', vif: true });
          return a;
        },
        agir(a) {
          if (a === 'avant') return voisin(-1);
          if (a === 'apres') return voisin(1);
          if (a === 'valider') {
            const s = S(), e = ill().ajuste.ecart(s) * 100; s.valide = true; instrument = null;
            message = Math.abs(e) < 1 ? 'Ton réglage : à moins de 1 % de l’égalité. Bel œil !' : 'Ta vraie différence : ' + fr(Math.abs(e)) + ' % ' + (e > 0 ? 'de plus' : 'de moins') + ' que l’autre.';
            cible = 1; decouverts[id] = 1; ctx.son.jouer('revele'); sale = true; ctx.emettre('decouvert'); return;
          }
          if (voile) return;
          choisirInstrument(a);
        },
        reveler(oui) { if (voile) return; cible = oui ? 1 : 0; if (oui) { decouverts[id] = 1; ctx.son.jouer('revele'); ctx.emettre('decouvert'); } else message = ''; sale = true; },
        revele: () => cible === 1,
        recommencer() { delete etats[id]; choisir(id); },
        legende: () => (decouverts[id] ? ill().legende : null),
        actif(oui) { actif = oui; if (oui) { if (ill().mouvement) voiler(); salir(); } else { annonce && annonce.fin(); annonce = null; geste = null; } },
        photo(largeur) {
          const l = Math.round(largeur || 1600), h = Math.round(l * R.h / R.l), F = Math.round(l * 0.06), p = toile(l + 2 * F, h + 2 * F), g = p.getContext('2d'), t = toile(l, h);
          g.fillStyle = '#2a1a16'; g.fillRect(0, 0, p.width, p.height); peindreCadre(g, ill().cadre || 0, F, F, l, h, F * 0.75);
          AU.huile.mode = 'direct'; try { ill().dessiner(t.getContext('2d'), l, h, S(), cible, temps); } finally { AU.huile.mode = ''; } g.drawImage(t, F, F); plateau();
          return Promise.resolve(p);
        },
        detruire() { annonce && annonce.fin(); finEcoute(); cv.remove(); },
        /* pour les contrôles */
        tableau: () => ({ canvas: tab, rect: R, s: S(), id, k: rev }),
        pixel
      };
      const plateau = () => salir();
      voiler();
      return inst;
    }
  };
})(window.AU);
