/* L'Herbier de l'infini — fr-voyage.js : le voyage qui démarre seul.
   Un rail de segments (chemins/fr-chemins.js) parcouru par une horloge de progression τ :
   - « plonge » : la hauteur de vue suit une loi douce qui ondule (houle), le centre suit
     centre(h) = b + (a − b)·(h − hb)/(ha − hb) : la destination ne quitte jamais l'écran (vers le bas comme vers le haut) ;
   - « morphe » : Julia dont c parcourt un chemin (clé vive à chaque image) ;
   - raccord Mandelbrot → Julia en un point de Misiurewicz c0 : à la profondeur choisie, la vue passe dans le plan de Julia
     (z = c0 + λ (c − c0), Tan Lei 1990) sans que l'image change ; les deux familles de clés se recouvrent quelques secondes.
   Les images-clés de chaque octave sont demandées 12 s d'avance ; si l'appareil traîne, τ ralentit en douceur.
   Le doigt dévie la trajectoire (décalage qui revient de lui-même), sans arrêter. */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const hp = () => FR.hp;
  const doux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const tresDoux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };

  const CHAPITRES = [
    { id: 'graine', titre: 'La graine', sous: 'plongée vers une spirale', type: 'fractale', debut: 0, fin: 180, matiere: 'herbier' },
    { id: 'envers', titre: 'L\u2019envers', sous: 'les mondes de Julia', type: 'fractale', debut: 180, fin: 360, matiere: 'emaux' },
    { id: 'profondeurs', titre: 'Les profondeurs', sous: 'la grande plongée', type: 'fractale', debut: 360, fin: 510, matiere: 'joyaux' },
    { id: 'braise', titre: 'La braise', sous: 'flammes fractales', type: 'flammes', debut: 510, fin: 630, matiere: 'psyche' },
    { id: 'fougeres', titre: 'Le jardin', sous: 'fougères', type: 'fougere', debut: 630, fin: 720, matiere: 'phospho' },
    { id: 'romanesco', titre: 'Le romanesco', sous: 'plongée dans les bourgeons', type: 'chou', debut: 720, fin: 800, matiere: 'herbier' },
    { id: 'retour', titre: 'Le retour', sous: 'vers la graine', type: 'fractale', debut: 800, fin: 900, matiere: 'verre' }
  ];

  function creer(I) {
    const etats = {};
    const etatM = (id) => etats[id] || (etats[id] = FR.couleur.etat(id));
    let segs = [], duree = 900, tau = 0, enPause = false, g_ = 1, energie = 0.5, run = 0, chapitre = -1, dernierAllure = 0;
    let dev = { x: 0, y: 0 }, seg = null, tDebut = 0;
    const allure = { vitesse: 0, houle: 0.5, intensite: 0 };
    const V = {
      CHAPITRES, allure, avance: 0, eclat: 1, facteur: 1,
      get enPause() { return enPause; },
      demarrer(a) { run++; tau = a || 0; if (run === 1) tDebut = I.maintenant(); enPause = false; chapitre = -1; construire(); seg = null; dev = { x: 0, y: 0 }; V.avancer(0); },
      pause(p) { enPause = !!p; },
      quitter() { I.raccord = null; I.couleur = null; for (const k of I.cles) k.fonduForce = null; },
      moduler(e) { energie = Math.max(0, Math.min(1, +e || 0)); },
      devier(dx, dy) { dev.x = Math.max(-0.12, Math.min(0.12, dev.x - dx)); dev.y = Math.max(-0.12, Math.min(0.12, dev.y + dy)); },
      etat(enCours) {
        const c = CHAPITRES[Math.max(0, chapitre)];
        return { enCours: !!enCours, enPause, t: tau, duree, profondeur: I.vue ? Math.log10(I.vue.h) : 0,
          chapitre: c ? { index: Math.max(0, chapitre), id: c.id, titre: c.titre, sous: c.sous, type: c.type, debut: c.debut, fin: c.fin } : null };
      },
      avancer, planifier, necessaire, perimee, aVenir
    };

    // ---------- construction du rail ----------
    function construire() {
      const C = FR.CHEMINS || {};
      segs = [];
      let t = 0;
      for (const s0 of (C.voyage || [])) {
        const s = Object.assign({}, s0, { t0: t, t1: t + s0.duree, index: segs.length });
        if (s.type === 'plonge') {
          s.b = hp().bits(Math.min(s.de.h, s.vers.h)) + 8;
          s.ax = hp().lire(s.de.cx, s.b); s.ay = hp().lire(s.de.cy, s.b);
          s.bx = hp().lire(s.vers.cx, s.b); s.by = hp().lire(s.vers.cy, s.b);
          s.la = Math.log2(s.de.h); s.lb = Math.log2(s.vers.h);
          s.angle = s.angle || [0, 0];
          if (s.c) s.c = { x: String(s.c[0]), y: String(s.c[1]) };
        }
        if (s.raccord) {                          // λ du point de Misiurewicz
          const r = s.raccord, l = FR.pilote.lambda({ r: Number(r.c0[0]), i: Number(r.c0[1]) }, r.k, r.p);
          s.R = { c0x: Number(r.c0[0]), c0y: Number(r.c0[1]), lr: l.lr, li: l.li, cid: String(r.c0[0]) + ',' + String(r.c0[1]), angle: l.angle, module: l.module };
        }
        segs.push(s); t += s0.duree;
      }
      // le segment Julia qui suit un raccord hérite de λ : sa hauteur et son angle de départ en découlent
      for (let i = 1; i < segs.length; i++) {
        const a = segs[i - 1], b = segs[i];
        if (a.R && b.type === 'plonge' && b.fam === 'J') {
          b.la = Math.log2(a.vers.h * a.R.module);
          b.angle = [a.angle[1] + a.R.angle, b.angle[1]];
          b.Rprec = a.R;
        }
      }
      duree = Math.max(t, 1);
    }

    // vue sur un segment plonge à la progression u (0..1)
    function loi(s, u) {
      const m = s.houle || 0, A = s.amplitude == null ? 0.4 : s.amplitude;
      let e = m ? u - A * Math.sin(2 * Math.PI * m * u) / (2 * Math.PI * m) : u;
      const [d0, d1] = s.doux || [true, true];
      if (d0 && d1) e = tresDoux(e); else if (d0) e = 2 * tresDoux(e / 2); else if (d1) e = 2 * tresDoux(0.5 + e / 2) - 1;
      return e;
    }
    function vuePlonge(s, u) {
      const e = loi(s, u), l = s.la + (s.lb - s.la) * e, h = 2 ** l;
      const ha = 2 ** s.la, hb = 2 ** s.lb;
      const f = Math.abs(ha - hb) > 0 ? (h - hb) / (ha - hb) : 0;            // 1 au départ, 0 à l'arrivée
      const F = BigInt(Math.round(Math.max(0, Math.min(1, f)) * 2 ** 48));
      const x = s.bx + ((s.ax - s.bx) * F >> 48n), y = s.by + ((s.ay - s.by) * F >> 48n);
      const angle = s.angle[0] + (s.angle[1] - s.angle[0]) * doux(u);
      return { fam: s.fam, b: s.b, x, y, h, angle, c: s.c ? { x: s.c.x, y: s.c.y } : null, l };
    }
    function vueMorphe(s, u) {
      const P = s.cs, n = P.length - 1, x = doux(u) * n, i = Math.min(n - 1, Math.floor(x)), f = doux(x - i);
      const cr = Number(P[i][0]) + (Number(P[i + 1][0]) - Number(P[i][0])) * f, ci = Number(P[i][1]) + (Number(P[i + 1][1]) - Number(P[i][1])) * f;
      const b = hp().bits(s.h);
      return { fam: 'J', b, x: hp().lire(s.centre[0], b), y: hp().lire(s.centre[1], b), h: s.h, angle: s.angle || 0,
        c: { x: cr.toPrecision(17), y: ci.toPrecision(17) }, vive: true };
    }
    function segA(t) { for (const s of segs) if (t < s.t1) return s; return segs[segs.length - 1]; }
    function vueA(t) {
      const s = segA(t), u = Math.max(0, Math.min(1, (t - s.t0) / s.duree));
      return { s, u, v: s.type === 'morphe' ? vueMorphe(s, u) : vuePlonge(s, u) };
    }

    // ---------- à chaque image ----------
    function avancer(dt) {
      if (!segs.length) construire();
      if (!segs.length) return;
      // vitesse : réglage × musique × réserve de clés prêtes
      const cible = I.virtuel ? 1 : Math.max(0.05, Math.min(1, (V.avance - 0.6) / 3));
      g_ += (cible - g_) * Math.min(1, dt * (cible < g_ ? 3 : 0.8));
      const vitesse = (I.reglages.vitesse || 1) * (0.8 + 0.4 * energie) * g_;
      // appareil trop lent pour la finesse demandée : les clés à venir s'allègent un peu (jamais celles déjà à l'écran)
      if (!I.virtuel && !enPause) {
        if (V.avance < 1.5) V.facteur = Math.max(0.55, V.facteur - dt * 0.04);
        else if (V.avance > HORIZON * 0.8) V.facteur = Math.min(1, V.facteur + dt * 0.01);
      }
      if (!enPause) tau += dt * vitesse;
      if (tau >= duree) { tau -= duree; run++; }
      dev.x *= Math.exp(-dt / 6); dev.y *= Math.exp(-dt / 6);
      const { s, u, v } = vueA(tau);
      if (s !== seg) { seg = s; entrerSegment(s); }
      // déviation : décalage en fractions de l'écran, dans le repère de la vue
      const p = v.h / Math.min(I.W, I.H), c = Math.cos(v.angle), sn = Math.sin(v.angle), ox = dev.x * Math.min(I.W, I.H) * p, oy = dev.y * Math.min(I.W, I.H) * p;
      v.x = hp().ajouter(v.x, v.b, c * ox - sn * oy); v.y = hp().ajouter(v.y, v.b, sn * ox + c * oy);
      I.vue = v;
      // raccord : actif quelques secondes de part et d'autre de la bascule
      const R = s.R && (s.t1 - tau) < 4 ? s.R : (s.Rprec && tau - s.t0 < 3 ? s.Rprec : null);
      I.raccord = R;
      if (s.Rprec) {                               // après la bascule, les clés de Mandelbrot s'effacent en 1,5 s
        const f = 1 - doux((tau - s.t0) / 1.5);
        for (const k of I.cles) if (k.fam === 'M' && k.raison === 'voyage') k.fonduForce = f;
      }
      // chapitre, couleur, allure
      const ci = CHAPITRES.findIndex((c) => tau >= c.debut && tau < c.fin);
      if (ci !== chapitre) { chapitre = ci; const c = CHAPITRES[ci]; if (c) I.emettre('chapitre', { index: ci, id: c.id, titre: c.titre, sous: c.sous, type: c.type, matiere: c.matiere }); }
      const houle = 0.5 + 0.5 * Math.sin(2 * Math.PI * tau / 17);
      allure.houle = houle;
      allure.intensite = Math.max(0, Math.sin(Math.PI * Math.min(1, tau / duree)) ** 2);
      allure.vitesse = s.type === 'plonge' ? Math.abs((vuePlonge(s, Math.min(1, u + 0.01)).l - v.l) / (0.01 * s.duree)) * vitesse : 0;
      I.couleur = couleurA(tau, s);
      V.eclat = Math.min(1, 0.35 + (I.maintenant() - tDebut) / 900);   // ouverture en fondu court (temps réel)
      const now = I.maintenant();
      if (now - dernierAllure > 250) { dernierAllure = now; I.emettre('allure', { vitesse: allure.vitesse, houle, intensite: allure.intensite }); }
      if (v.vive) I.cleVive();
    }
    function entrerSegment(s) {
      const prec = segs[s.index - 1];
      if (prec && prec.R && s.fam === 'J') I.emettre('raccord', { de: 'M', vers: 'J' });
    }
    // couleur : la matière du segment, en fondu sur 6 s ; l'intensité monte vers le psychédélique au milieu du voyage
    function couleurA(t, s) {
      const prec = segs[s.index - 1];
      let e = etatM(s.matiere || 'joyaux');
      if (prec && prec.matiere && prec.matiere !== s.matiere) e = FR.couleur.melanger(etatM(prec.matiere), e, doux((t - s.t0) / 6));
      const psy = allure.intensite * 0.85;
      if (psy > 0.02) e = FR.couleur.melanger(e, etatM('psyche'), psy * 0.6);
      e = Object.assign({}, e);
      e.phase = (e.phase || 0) + t * (0.004 + 0.02 * psy);
      e.teinte = (e.teinte || 0) + psy * 0.6 * Math.sin(t * 0.05);
      return e;
    }

    // ---------- clés à calculer d'avance ----------
    const HORIZON = 12;
    function creneaux(s) {                         // les octaves d'un segment plonge, avec leur intervalle de τ
      if (s.creneaux) return s.creneaux;
      const N = Math.max(60, Math.ceil(Math.abs(s.lb - s.la) * 24)), pts = [];
      for (let i = 0; i <= N; i++) { const u = i / N; pts.push({ u, t: s.t0 + u * s.duree, l: vuePlonge(s, u).l }); }
      const out = [], sens = s.lb < s.la ? -1 : 1, l0 = s.la;
      let cour = null;
      for (const p of pts) {
        const j = Math.floor(sens * (p.l - l0) + 1e-9);
        if (!cour || j !== cour.j) { cour = { j, pts: [] }; out.push(cour); }
        cour.pts.push(p);
      }
      // chaque octave déborde un peu sur ses voisines (recouvrement des clés)
      s.creneaux = out.map((c, i) => ({ j: c.j, tA: c.pts[0].t, tB: c.pts[c.pts.length - 1].t, uA: c.pts[0].u, uB: c.pts[c.pts.length - 1].u, i }));
      return s.creneaux;
    }
    function specCreneau(s, cr) {
      const W = I.W, H = I.H, d = I.densCle();
      const us = [];
      for (let i = 0; i <= 6; i++) us.push(cr.uA + (cr.uB - cr.uA) * i / 6);
      const vs = us.map((u) => vuePlonge(s, u));
      const ref = vs[3];
      const hmax = Math.max(...vs.map((v) => v.h)), px = (hmax / Math.min(W, H)) / d;
      // étendue : tous les coins de toutes les vues de l'octave (avec la marge de déviation), dans le repère de la clé
      let ex = 0, ey = 0;
      const ca = Math.cos(-ref.angle), sa = Math.sin(-ref.angle), m = 1 + 2 * 0.13;
      for (const v of vs) {
        const p = v.h / Math.min(W, H), dx = hp().nombre(v.x - ref.x, s.b), dy = hp().nombre(v.y - ref.y, s.b);
        const cv = Math.cos(v.angle), sv = Math.sin(v.angle);
        for (const [fx, fy] of [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]]) {
          const X = dx + (cv * fx - sv * fy) * p * m, Y = dy + (sv * fx + cv * fy) * p * m;
          ex = Math.max(ex, Math.abs(ca * X - sa * Y)); ey = Math.max(ey, Math.abs(sa * X + ca * Y));
        }
      }
      return { id: 'v' + run + ':' + s.index + ':' + cr.i, fam: s.fam, x: ref.x, y: ref.y, b: s.b, c: s.c, angle: ref.angle,
        px, W: Math.ceil(2 * ex / px), H: Math.ceil(2 * ey / px), raison: 'voyage', prio: cr.tA, tauA: cr.tA, tauB: cr.tB, run, dens: d };
    }
    const MEMOIRE = 90e6;
    function planifier() {
      let avance = HORIZON, manque = false, octets = 0, nAvance = 0;
      const tFin = tau + HORIZON;
      for (let pas = 0; pas < 2; pas++) for (const s of segs) {
        const decal = pas * duree;                 // le début du tour suivant
        if (s.t1 + decal < tau || s.t0 + decal > tFin) continue;
        if (s.type !== 'plonge') continue;
        for (const cr of creneaux(s)) {
          if (cr.tB + decal < tau - 0.5 || cr.tA + decal > tFin) continue;
          const sp = specCreneau(s, cr);
          if (decal) { sp.id += ':b'; sp.prio += decal; sp.tauA += decal; sp.tauB += decal; sp.boucle = true; }
          // mémoire : on ne prépare pas plus d'avance que ce que le plafond permet (au moins deux octaves)
          if (sp.tauA > tau) { octets += sp.W * sp.H * 13.4; nAvance++; if (octets > MEMOIRE && nAvance > 2) { V.avance = Math.min(avance, sp.tauA - tau); return; } }
          const k = I.demanderCle(sp);
          if (k.etat !== 'pret' && !manque) { avance = Math.min(avance, Math.max(0, sp.tauA - tau)); manque = true; }
        }
      }
      V.avance = avance;
    }
    function aVenir(k) { return k.run === run && k.tauB >= tau - 1; }
    function necessaire(k) { return k.run === run ? k.tauA <= tau + 0.05 : false; }
    function perimee(k) {
      if (k.etat !== 'pret' && k.run !== run && !k.boucle) return true;
      return (k.tauB != null && k.tauB < tau - 1.5 && !(k.boucle && tau < k.tauA)) || (k.run != null && k.run < run - 1);
    }
    return V;
  }

  FR.voyage = { creer, CHAPITRES };
})(typeof window !== 'undefined' ? window : globalThis);
