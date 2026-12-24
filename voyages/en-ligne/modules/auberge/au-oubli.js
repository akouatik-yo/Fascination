/* L'Auberge · la galerie qui oublie : trois pièces meublées d'objets ; un rideau passe, quelque chose change.
   Tout vient de (scène, difficulté, graine) : la même graine redonne le même avant et le même après. Ni score ni chronomètre. */
(function (AU) {
  'use strict';
  const N = AU.noyau, TAU = Math.PI * 2;
  const SERIF = "'Voyages Serif', Georgia, serif";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const toile = (l, h) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c; };
  /* Dix-huit places par pièce, les mêmes dans les deux sens de l'écran : la place n° i porte le même objet en portrait
     (six planches de trois, recomposées à la verticale) et en paysage (dans le décor entier). [x, pied, hauteur] */
  const rang = (y, h, xs) => xs.map((x) => [x, y, h]);
  const NB = 18, LP = 600, HP = 985, RANGS = [160, 320, 480, 640, 800, 955];
  const DEBOUT = [...Array(NB)].map((_, i) => [105 + (i % 3) * 195 + [-8, 6, -4, 9, -9, 3][(i * 5) % 6], RANGS[(i / 3) | 0], 140]);
  const SCENES = {
    buffet: {
      nom: 'Le buffet du matin', phrase: 'La table de l’auberge avant le réveil des voyageurs.', decor: 'dc-buffet', planche: 'dej', cadrage: [285, 1085], haut: [40, 700], cote: -1,
      places: [...rang(208, 130, [380, 505, 630, 760, 885, 990]), ...rang(505, 124, [355, 475, 595, 715, 835, 955]), ...rang(598, 138, [345, 490, 630, 770, 905, 1025])],
      taille: [1.15, 1, 0.72, 0.74, 0.95, 0.85, 0.9, 1, 1.1, 0.62, 0.95, 0.92, 0.74, 0.88, 0.75, 0.9, 0.95, 0.85, 0.75, 0.75, 1.1, 1.1, 1.15, 0.8, 0.65, 1.1, 0.8, 0.8, 0.62, 0.95], exclus: []
    },
    horloger: {
      nom: 'L’établi de l’horloger', phrase: 'Engrenages, montres et petits outils.', decor: 'dc-horloger', planche: 'hor', cadrage: [225, 1100], haut: [60, 690], cote: -1,
      places: [...rang(266, 155, [285, 405, 520, 645, 765, 885, 1010]), ...rang(525, 140, [280, 405, 525, 650, 775, 900, 1030]), ...rang(640, 128, [285, 405, 920, 1035])],
      taille: [1.15, 1.05, 1, 1, 1, 1.15, 0.85, 0.7, 0.75, 0.85, 0.5, 0.5, 0.55, 0.85, 0.85, 1.2, 0.7, 0.8, 0.5, 0.95, 0.85, 1.2, 0.75, 1, 0.55, 1.15, 0.95, 0.6, 0.95, 0.75], exclus: [4, 19]
    },
    bibliotheque: {
      nom: 'La bibliothèque du curieux', phrase: 'Livres, coquillages… et une souris qui ne tient pas en place.', decor: 'dc-bibliotheque', planche: 'bib', cadrage: [285, 1090], haut: [130, 830], cote: -1,
      places: [...rang(237, 68, [380, 690, 990]), ...rang(367, 70, [330, 430, 640, 745, 955, 1045]), ...rang(565, 115, [925, 1045]), ...rang(718, 150, [340, 470, 600, 730]), ...rang(815, 140, [405, 540, 675])],
      taille: [1, 0.7, 1.05, 1.05, 0.65, 0.65, 1.15, 0.6, 0.95, 0.8, 0.85, 1, 1.05, 1.1, 1.05, 1.05, 1.05, 1.05, 0.75, 0.55, 0.95, 1.1, 0.7, 0.85, 0.85, 1.1, 0.65, 0.65, 1.1, 0.75], exclus: [12], bete: 27
    }
  };
  /* le mur et les meubles en portrait, faits de morceaux du même décor */
  function meubler(g, sc, d) {
    const bout = (sx, sy, sl, sh, x, y, l, h) => g.drawImage(d, sx, sy, sl, sh, x, y, l, h);
    const pave = (sx, sy, sl, sh, l, h) => { for (let j = 0; j * h < HP; j++) for (let i = 0; i * l < LP; i++) { g.save(); g.translate(i * l + (i & 1 ? l : 0), j * h + (j & 1 ? h : 0)); g.scale(i & 1 ? -1 : 1, j & 1 ? -1 : 1); bout(sx, sy, sl, sh, 0, 0, l + 0.6, h + 0.6); g.restore(); } };
    const ombre = (y, h, a) => { const o = g.createLinearGradient(0, y, 0, y + h); o.addColorStop(0, 'rgba(12,4,0,' + a + ')'); o.addColorStop(1, 'rgba(12,4,0,0)'); g.fillStyle = o; g.fillRect(0, y, LP, h); };
    const h = AU.pretes['dc-horloger'];
    const planche = (y, teinte) => {          // une étagère : le dessus sous les pieds, le chant dessous, son ombre
      ombre(y + 14, 34, 0.6);
      g.drawImage(h || d, 60, 253, 1160, 40, -6, y - 9, LP + 12, 28);
      if (teinte) { g.fillStyle = teinte; g.fillRect(0, y - 9, LP, 28); }
      g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(0, y - 9, LP, 1.5);
    };
    if (sc === 'buffet') {
      pave(430, 0, 400, 170, 300, 128);
      /* les appliques, fondues dans le papier peint */
      const a = toile(180, 180), ga = a.getContext('2d');
      ga.drawImage(d, 190, 0, 180, 180, 0, 0, 180, 180); ga.globalCompositeOperation = 'destination-in';
      const f = ga.createRadialGradient(90, 80, 30, 90, 80, 90); f.addColorStop(0, '#000'); f.addColorStop(1, 'transparent'); ga.fillStyle = f; ga.fillRect(0, 0, 180, 180);
      for (const x of [-48, LP - 104]) g.drawImage(a, x, -16, 152, 152);
      for (const y of RANGS.slice(0, 3)) planche(y, 'rgba(70,28,6,.25)');
      bout(305, 172, 765, 150, -4, RANGS[3] - 14, LP + 8, 128);          // le dessus et les tiroirs du buffet
      ombre(RANGS[3] + 110, 40, 0.7);
      bout(150, 436, 1000, 210, -30, 728, LP + 60, 257);                  // la table, vue de près
    } else if (sc === 'horloger') {
      pave(200, 350, 700, 105, 420, 90);
      for (const y of RANGS.slice(0, 4)) planche(y);
      ombre(718, 26, 0.45);
      bout(220, 478, 840, 172, -8, 736, LP + 16, 249);                    // l'établi
    } else {
      pave(600, 175, 240, 55, 300, 70);
      for (const y of RANGS.slice(0, 4)) planche(y, 'rgba(50,16,2,.42)');
      bout(280, 450, 250, 190, -2, 660, 302, 70); bout(590, 450, 250, 190, 300, 660, 302, 70);   // les portes basses
      ombre(722, 40, 0.6);
      bout(300, 640, 620, 210, -4, 724, LP + 8, 261);                     // le parquet
      for (const x of [-22, LP - 20]) bout(528, 100, 52, 350, x, -8, 42, 668);                    // les pilastres
    }
  }
  const NIVEAUX = { facile: { n: 1, nom: 'Douce' }, moyen: { n: 2, nom: 'Deux changements' }, difficile: { n: 3, nom: 'Trois petits' }, mystere: { n: -1, nom: 'Mystère' } };

  /* la manche : avant, après, et la liste vraie des changements */
  function manche(sc, niveau, graine) {
    const S = SCENES[sc], al = N.alea(graine * 7919 + sc.length * 131 + niveau.length);
    const melange = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(al() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const objets = melange([...Array(30).keys()].filter((i) => i !== S.bete && !S.exclus.includes(i)));
    const avant = S.places.map(() => -1);
    const libres = melange(S.places.map((_, i) => i));
    const remplis = libres.slice(0, NB - 4), vides = libres.slice(remplis.length);
    remplis.forEach((p, i) => { avant[p] = objets[i]; });
    if (S.bete != null) avant[vides.pop()] = S.bete;
    const reserve = objets.slice(remplis.length);
    let n = NIVEAUX[niveau].n;
    if (n < 0) n = Math.floor(al() * 4);
    const apres = avant.slice(), changes = [], pris = new Set();
    const tri = remplis.slice().sort((a, b) => S.taille[avant[b]] - S.taille[avant[a]]);
    const cibles = melange(niveau === 'facile' ? tri.slice(0, 7) : niveau === 'difficile' ? tri.slice(-10) : tri.slice());
    for (let i = 0; i < n; i++) {
      const genre = ['parti', 'venu', 'remplace'][Math.floor(al() * 3)];
      const p = genre === 'venu' ? vides.find((v) => !pris.has(v) && avant[v] < 0) : cibles.find((v) => !pris.has(v));
      if (p == null) continue;
      pris.add(p);
      apres[p] = genre === 'parti' ? -1 : reserve.shift();
      changes.push({ place: p, genre, avant: avant[p], apres: apres[p] });
    }
    return { avant, apres, changes };
  }
  AU.oubli = { SCENES, manche, DEBOUT, NB };

  AU.bancs.oubli = {
    id: 'oubli', nom: 'La galerie qui oublie', phrase: 'Un rideau passe. Qu’est-ce qui a changé ?',
    creer(hote, ctx) {
      const T = N.toile(hote, { budget: 2.4e6 }), cv = T.canvas, c = cv.getContext('2d');
      let W = 2, H = 2, k = 1, actif = true, sale = true, V = null;
      let sc = 'buffet', niveau = 'moyen', graine = 1 + (Date.now() % 900), phase = 'voir', rid = 0, sens = 0, marques = [], coupe = 0.5, vue = { z: 1, x: 0.5, y: 0.5 }, M = null;
      let fondAv = null, fondAp = null;
      const S = () => SCENES[sc];
      const salir = () => { sale = true; };
      AU.charger(Object.keys(AU.images).filter((n) => /^(dc-|obj-|au-tx-)/.test(n)), () => refaire());
      const debout = () => H > W;
      function cadrer() {
        const m = ctx.marges(), x0 = m.gauche * k, y0 = m.haut * k, w = W - (m.gauche + m.droite) * k, hb = H - (m.haut + m.bas) * k;
        const bas = H / k < 500;            // téléphone couché : la phrase passe sur la pièce, qui gagne la place
        const s = S(), P = debout(), cx = P ? [0, LP] : s.cadrage, cy = P ? [0, HP] : s.haut;
        const h = hb - (bas ? 0 : 62 * k), e = Math.min((w - 14 * k) / (cx[1] - cx[0]), (h - 14 * k) / (cy[1] - cy[0]));
        if (V && V.P !== P) vue = { z: 1, x: 0.5, y: 0.5 };
        const l = Math.round((cx[1] - cx[0]) * e), ht = Math.round((cy[1] - cy[0]) * e);
        V = { x: Math.round(x0 + (w - l) / 2), y: Math.round(y0 + (h - ht) / 2 + 2 * k), l, h: ht, cx, cy, e, P, bas };
      }
      /* dessine la pièce dans une toile de la taille de la vue */
      function peindre(etat) {
        const s = S(), t = toile(V.l, V.h), g = t.getContext('2d'), z = vue.z, e = V.e * z;
        const lc = V.l / e, hc = V.h / e, ox = clamp(V.cx[0] + (V.cx[1] - V.cx[0]) * vue.x - lc / 2, V.cx[0], V.cx[1] - lc), oy = clamp(V.cy[0] + (V.cy[1] - V.cy[0]) * vue.y - hc / 2, V.cy[0], V.cy[1] - hc);
        g.setTransform(e, 0, 0, e, -ox * e, -oy * e);
        const d = AU.pretes[s.decor];
        if (!d) { g.fillStyle = '#4a2c18'; g.fillRect(0, 0, 1280, HP); } else if (V.P) meubler(g, sc, d); else g.drawImage(d, 0, 0, 1280, 853);
        const places = V.P ? DEBOUT : s.places;
        const ordre = places.map((p, i) => i).sort((a, b) => places[a][1] - places[b][1]);
        for (const i of ordre) {
          const o = etat[i]; if (o < 0) continue;
          const [x, y, hp] = places[i];
          AU.poser(g, s.planche, o, x, y, V.P ? Math.min(150, 150 * s.taille[o]) : hp * s.taille[o], { lmax: V.P ? 178 * Math.min(1, s.taille[o] + 0.15) : hp * 1.15, cote: V.P ? ((i % 3) === 2 ? 1 : -1) : (x > (V.cx[0] + V.cx[1]) / 2 && sc === 'buffet' ? 1 : -1) });
        }
        /* la pénombre de la pièce autour des flammes */
        g.setTransform(1, 0, 0, 1, 0, 0);
        const v = g.createRadialGradient(V.l / 2, V.h * 0.4, Math.min(V.l, V.h) * 0.3, V.l / 2, V.h / 2, Math.hypot(V.l, V.h) * 0.62);
        v.addColorStop(0, 'rgba(255,190,110,.06)'); v.addColorStop(1, 'rgba(10,3,0,.3)'); g.fillStyle = v; g.fillRect(0, 0, V.l, V.h);
        t.repere = { e, ox, oy };
        return t;
      }
      function refaire() { if (!V) return; M = manche(sc, niveau, graine); fondAv = peindre(M.avant); fondAp = peindre(M.apres); salir(); }
      function nouvelle(g) { graine = g; phase = 'voir'; rid = sens = 0; marques = []; vue = { z: 1, x: 0.5, y: 0.5 }; refaire(); ctx.emettre('reglages'); }
      const ou = (p) => { const [x, y, h] = (V.P ? DEBOUT : S().places)[p], R = fondAp.repere, haut = h * (V.P ? 0.9 : 0.95); return [(x - R.ox) * R.e, (y - haut / 2 - R.oy) * R.e, haut * 0.64 * R.e]; };
      /* une marque garde sa position ; si l'écran a tourné, elle suit la place la plus proche */
      const ouMarque = (m) => { const R = fondAp.repere; if (m.P === V.P) return [(m.x - R.ox) * R.e, (m.y - R.oy) * R.e]; if (m.p < 0) return null; const q = ou(m.p); return [q[0], q[1]]; };

      function dire() {
        if (phase === 'voir') return 'Regarde bien, puis tire le rideau.';
        if (phase === 'chercher') return rid > 0 ? '…' : 'Qu’est-ce qui a changé ? Touche l’endroit. Il se peut qu’il n’y ait rien.';
        const n = M.changes.length;
        return n ? (n === 1 ? 'Un changement. ' : n + ' changements. ') + 'Glisse le trait : avant à gauche, après à droite.' : 'Rien n’avait changé. Glisse le trait pour le vérifier.';
      }
      function cadreSimple(x, y, l, h) {
        const F = 9 * k;
        c.save(); c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 22 * k; c.shadowOffsetY = 8 * k;
        const g = c.createLinearGradient(x - F, y - F, x + l + F, y + h + F); [[0, '#f6dea0'], [0.25, '#a87a32'], [0.5, '#e8c474'], [0.75, '#7a531c'], [1, '#c79b4c']].forEach((s) => g.addColorStop(s[0], s[1]));
        c.fillStyle = g; c.fillRect(x - F, y - F, l + 2 * F, h + 2 * F); c.restore();
        c.fillStyle = '#1a0f06'; c.fillRect(x - 2 * k, y - 2 * k, l + 4 * k, h + 4 * k);
      }
      function rideau(q) {
        const { x, y, l, h } = V, d = l / 2 * q;
        for (const s of [0, 1]) {
          c.save(); c.beginPath(); c.rect(s ? x + l - d : x, y, d, h); c.clip();
          const x0 = s ? x + l - d : x + d - l / 2, n = 6;
          for (let i = 0; i < n; i++) { const a = x0 + i * l / 2 / n, g = c.createLinearGradient(a, 0, a + l / 2 / n, 0); g.addColorStop(0, '#2a0a0e'); g.addColorStop(0.5, '#8c282b'); g.addColorStop(1, '#2a0a0e'); c.fillStyle = g; c.fillRect(a, y, l / 2 / n + 1, h); }
          c.restore();
        }
      }
      function composer() {
        const fond = AU.pretes['au-tx-papier'];
        if (fond) { const p = toile(Math.round(300 * k), Math.round(300 * k)); p.getContext('2d').drawImage(fond, 0, 0, p.width, p.height); c.fillStyle = c.createPattern(p, 'repeat'); } else c.fillStyle = '#2e3a2a';
        c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(14,6,2,.66)'; c.fillRect(0, 0, W, H);
        cadreSimple(V.x, V.y, V.l, V.h);
        c.drawImage(phase === 'voir' || (phase === 'chercher' && sens === 1) ? fondAv : fondAp, V.x, V.y);
        c.save(); c.beginPath(); c.rect(V.x, V.y, V.l, V.h); c.clip(); c.translate(V.x, V.y);
        if (phase === 'solution') {
          const x = coupe * V.l;
          c.drawImage(fondAv, 0, 0, x, V.h, 0, 0, x, V.h);
          for (const ch of M.changes) { const [cx, cy, r] = ou(ch.place); c.lineWidth = 5 * k; c.strokeStyle = '#140c05'; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); c.lineWidth = 2.5 * k; c.strokeStyle = '#ffd783'; c.stroke(); }
          c.fillStyle = '#ffd783'; c.fillRect(x - 1.5 * k, 0, 3 * k, V.h); c.beginPath(); c.arc(x, V.h / 2, 15 * k, 0, TAU); c.fill();
          c.fillStyle = '#2a170a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold ' + 16 * k + 'px ' + SERIF; c.fillText('‹ ›', x, V.h / 2);
          c.font = 14 * k + 'px ' + SERIF; c.lineWidth = 4 * k; c.strokeStyle = '#140c05'; c.fillStyle = '#fff1d0';
          for (const [t, px] of [['avant', 30 * k], ['après', V.l - 30 * k]]) { c.strokeText(t, px, 14 * k); c.fillText(t, px, 14 * k); }
        }
        if (phase !== 'voir' && rid === 0) for (const m of marques) { const q = ouMarque(m); if (!q) continue; const [x, y] = q; c.lineWidth = 2.5 * k; c.strokeStyle = '#9fe3ff'; c.setLineDash([6 * k, 5 * k]); c.beginPath(); c.arc(x, y, 22 * k, 0, TAU); c.stroke(); c.setLineDash([]); }
        c.restore();
        if (rid > 0) rideau(rid);
        if (V.bas) {
          let t = 13.5 * k; c.font = 'italic ' + t + 'px ' + SERIF; const texte = dire(); while (c.measureText(texte).width > V.l - 20 * k && t > 9 * k) { t *= 0.95; c.font = 'italic ' + t + 'px ' + SERIF; }
          const l = c.measureText(texte).width + 22 * k, y = V.y + V.h - 30 * k;
          c.fillStyle = 'rgba(30,18,11,.82)'; c.beginPath(); c.roundRect(V.x + (V.l - l) / 2, y, l, 26 * k, 13 * k); c.fill();
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4dfae'; c.fillText(texte, V.x + V.l / 2, y + 13 * k);
          return;
        }
        const y = Math.min(H - (ctx.marges().bas + 58) * k, V.y + V.h + 18 * k), l = Math.min(W - 16 * k, 560 * k), x = (W - l) / 2;
        c.fillStyle = 'rgba(30,18,11,.92)'; c.beginPath(); c.roundRect(x, y, l, 54 * k, 10 * k); c.fill(); c.lineWidth = k; c.strokeStyle = 'rgba(222,176,100,.7)'; c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4dfae'; c.font = 'bold ' + 16 * k + 'px ' + SERIF; c.fillText(S().nom, W / 2, y + 17 * k);
        c.fillStyle = '#e6d4b0'; let t = 13.5 * k; c.font = 'italic ' + t + 'px ' + SERIF; const texte = dire(); while (c.measureText(texte).width > l - 14 * k && t > 9 * k) { t *= 0.95; c.font = 'italic ' + t + 'px ' + SERIF; } c.fillText(texte, W / 2, y + 38 * k);
      }

      /* gestes : toucher = entourer ; deux doigts = s'approcher ; glisser = se déplacer, ou le trait de comparaison */
      const doigts = new Map(); let geste = null;
      const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width - V.x, (e.clientY - r.top) * H / r.height - V.y]; };
      const zoomer = () => { refaireVues(); };
      const refaireVues = () => { fondAv = peindre(M.avant); fondAp = peindre(M.apres); salir(); };
      cv.addEventListener('pointerdown', (e) => {
        if (!M) return;
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* déjà relâché */ }
        const p = local(e); doigts.set(e.pointerId, p);
        if (doigts.size === 2) { const [a, b] = [...doigts.values()]; geste = { type: 'pince', d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z: vue.z }; }
        else geste = { type: phase === 'solution' ? 'trait' : 'un', p0: p, v: Object.assign({}, vue), bouge: false };
        if (geste.type === 'trait') { coupe = clamp(p[0] / V.l, 0, 1); salir(); }
      });
      cv.addEventListener('pointermove', (e) => {
        if (!doigts.has(e.pointerId) || !geste) return;
        const p = local(e); doigts.set(e.pointerId, p);
        if (geste.type === 'pince' && doigts.size === 2) { const [a, b] = [...doigts.values()]; vue.z = clamp(geste.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / geste.d, 1, 3); vue.x = clamp(((a[0] + b[0]) / 2) / V.l, 0, 1) * 0.6 + vue.x * 0.4; zoomer(); }
        else if (geste.type === 'trait') { coupe = clamp(p[0] / V.l, 0, 1); salir(); }
        else if (geste.type === 'un') {
          if (Math.hypot(p[0] - geste.p0[0], p[1] - geste.p0[1]) > 10 * k) geste.bouge = true;
          if (geste.bouge && vue.z > 1) { vue.x = clamp(geste.v.x - (p[0] - geste.p0[0]) / V.l / vue.z, 0, 1); vue.y = clamp(geste.v.y - (p[1] - geste.p0[1]) / V.h / vue.z, 0, 1); refaireVues(); }
        }
      });
      const fin = (e) => {
        if (!doigts.delete(e.pointerId)) return;
        if (e.type === 'pointerup' && geste && geste.type === 'un' && !geste.bouge && phase === 'chercher' && rid === 0) {
          const p = local(e), R = fondAp.repere;
          if (p[0] >= 0 && p[1] >= 0 && p[0] < V.l && p[1] < V.h) {
            const i = marques.findIndex((q) => { const o = ouMarque(q); return o && Math.hypot(o[0] - p[0], o[1] - p[1]) < 26 * k; });
            if (i >= 0) marques.splice(i, 1);
            else {
              let pres = -1, dm = 1e9;
              for (let j = 0; j < NB; j++) { const o = ou(j), dist = Math.hypot(o[0] - p[0], o[1] - p[1]); if (dist < o[2] * 1.2 && dist < dm) { dm = dist; pres = j; } }
              marques.push({ x: p[0] / R.e + R.ox, y: p[1] / R.e + R.oy, P: V.P, p: pres });
            }
            ctx.son.jouer('touche'); salir();
          }
        }
        if (!doigts.size) geste = null;
      };
      cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
      cv.addEventListener('wheel', (e) => { // souris : la molette approche, vers le pointeur
        e.preventDefault(); if (!M) return;
        const z = clamp(vue.z * Math.exp(-e.deltaY * 0.0012), 1, 3); if (z === vue.z) return;
        const p = local(e); if (z > vue.z) vue.x = clamp(p[0] / V.l, 0, 1) * 0.3 + vue.x * 0.7;
        vue.z = z; zoomer();
      }, { passive: false });

      const inst = {
        taille(l, h, dpr) { const t = T.tailler(l, h, dpr, ctx.qualite.niveau === 'eco' ? 0.75 : 1); W = t.w; H = t.h; k = t.k; cadrer(); refaire(); },
        image(t, dt) {
          if (!actif || !M) return;
          if (sens) {
            rid = clamp(rid + sens * dt / 0.7, 0, 1); salir();
            if (sens > 0 && rid === 1) { sens = -1; } else if (sens < 0 && rid === 0) sens = 0;
          }
          if (sale) { composer(); sale = false; }
        },
        regler(cle, v) { if (cle === 'niveau') niveau = v; if (cle === 'graine') graine = v | 0; nouvelle(graine); },
        reglages: () => [{ cle: 'niveau', nom: 'Difficulté', type: 'choix', valeur: niveau, options: Object.entries(NIVEAUX).map(([id, v]) => ({ id, nom: v.nom })) }, { cle: 'graine', nom: 'Numéro de la scène (le même redonne la même)', type: 'curseur', min: 1, max: 999, pas: 1, valeur: graine }],
        prereglages: () => Object.entries(SCENES).map(([id, s]) => { const v = toile(240, 160), g = v.getContext('2d'); const d = AU.pretes[s.decor]; if (d) g.drawImage(d, 0, 0, 240, 160); return { id, nom: s.nom, phrase: s.phrase, vignette: v }; }),
        appliquer(id) { if (!SCENES[id]) return; sc = id; if (W > 10) cadrer(); nouvelle(graine); },
        actions: () => [{ id: 'rideau', nom: phase === 'voir' ? 'Tirer le rideau' : 'Autre scène', vif: phase === 'voir' }],
        agir(a) {
          if (a !== 'rideau' || !M) return;
          ctx.son.jouer('bois', { force: 0.4 });
          if (phase === 'voir') { phase = 'chercher'; marques = []; if (ctx.reduit) { rid = 0; sens = 0; ctx.toast('Le rideau est passé.'); } else sens = 1; salir(); ctx.emettre('reglages'); }
          else nouvelle(graine % 999 + 1);
        },
        reveler(oui) { if (oui && phase !== 'voir') { phase = 'solution'; coupe = 0.5; rid = sens = 0; ctx.son.jouer('revele'); ctx.emettre('decouvert'); } else if (!oui && phase === 'solution') phase = 'chercher'; else if (oui) ctx.toast('Tire d’abord le rideau.'); salir(); },
        revele: () => phase === 'solution',
        recommencer() { nouvelle(graine); },
        legende: () => (phase === 'solution' ? { titre: 'Ce que la mémoire laisse filer', texte: 'On croit tout voir, mais on ne garde que quelques objets à la fois. Quand le rideau coupe la vue, le changement ne fait aucun mouvement pour attirer l’œil : il faut aller le chercher, objet par objet. (« Cécité au changement », étudiée notamment par R. Rensink.)' } : null),
        actif(oui) { actif = oui; if (oui) salir(); else { doigts.clear(); geste = null; } },
        etat: () => ({ v: 1, banc: 'oubli', sc, niveau, graine, phase, marques }),
        restaurer(e) { if (!e) return; if (SCENES[e.sc]) sc = e.sc; if (NIVEAUX[e.niveau]) niveau = e.niveau; if (W > 10) cadrer(); nouvelle(e.graine || graine); if (e.phase) phase = e.phase; marques = e.marques || []; salir(); ctx.emettre('reglages'); },
        photo(l) { const p = toile(V.l, V.h); p.getContext('2d').drawImage(phase === 'voir' ? fondAv : fondAp, 0, 0); return Promise.resolve(p); },
        detruire() { cv.remove(); },
        manche: () => M, etatVue: () => ({ phase, rid, V, marques })
      };
      return inst;
    }
  };
})(window.AU);
