/* L'Herbier de l'infini — fr-voyage.js : le voyage de 15 minutes, qui démarre seul et boucle sans coupure.
   Un rail de segments (chemins/fr-chemins.js, calculés par chemins/fabriquer.mjs) parcouru par une horloge de progression τ :
   - « plonge » : la hauteur de vue suit une loi douce qui ondule (houle) ; le centre suit
     centre(h) = b + (a − b)·(h − hb)/(ha − hb), plus des écarts calculés d'avance (dec) qui tiennent l'intérieur noir sous ~15 %
     de l'écran ; la destination est toujours atteinte exactement ;
   - « morphe » : Julia entière dont c parcourt un chemin (clé vive à chaque image) ;
   - raccords Mandelbrot ⇄ Julia en des points de Misiurewicz c0 : la vue change de plan (z = c0 + λ (c − c0), Tan Lei 1990)
     sans que l'image change ; les deux familles de clés se recouvrent quelques secondes ;
   - « scene » : flammes, fougère, romanesco (rendus par l'interface, FR.scenes.*), en fondus enchaînés ;
   - « souffle » : la graine entière respire ; la fin rejoint exactement le début.
   Chaque octave a deux images-clés : une ÉBAUCHE (dix fois moins de pixels), toujours calculée d'abord et jusqu'à 14 s d'avance, et
   une clé FINE (dans un plafond de mémoire) qui la recouvre dès qu'elle est prête. La plongée ne dépend que des ébauches : si
   l'appareil traîne, l'image est plus douce et les clés fines s'allègent, mais τ ne tombe jamais sous ALLURE_MIN. Le doigt dévie vraiment la trajectoire : au lâcher, le chemin
   restant est recalculé depuis l'endroit où il a mené, et rejoint la même destination. */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const hp = () => FR.hp;
  const doux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const tresDoux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };

  const CHAPITRES = [
    { id: 'graine', titre: 'La graine', sous: 'une spirale, puis l\u2019envers de Julia', type: 'fractale', debut: 0, fin: 116, matiere: 'joyaux' },
    { id: 'profondeurs', titre: 'Les profondeurs', sous: 'la grande plongée, jusqu\u2019à une graine minuscule', type: 'fractale', debut: 116, fin: 268, matiere: 'joyaux' },
    { id: 'braise', titre: 'La braise', sous: 'flammes fractales', type: 'flammes', debut: 268, fin: 380, matiere: 'psyche' },
    { id: 'jardin', titre: 'Le jardin', sous: 'fougères', type: 'fougere', debut: 380, fin: 480, matiere: 'phospho' },
    { id: 'romanesco', titre: 'Le romanesco', sous: 'plongée dans les bourgeons', type: 'chou', debut: 480, fin: 590, matiere: 'herbier' },
    { id: 'metamorphoses', titre: 'Les métamorphoses', sous: 'Julia, puis la vallée du haut', type: 'fractale', debut: 590, fin: 758, matiere: 'psyche' },
    { id: 'retour', titre: 'Le retour', sous: 'vers la graine', type: 'fractale', debut: 758, fin: 900, matiere: 'joyaux' }
  ];
  const HORIZON = 14, MEMOIRE = 90e6, OCTETS_PX = 5.4, ALLURE_MIN = 0.45, DENS_ESQUISSE = 0.5, DETAIL_MIN = 0.4;

  function creer(I) {
    const etats = {};
    const etatM = (id) => etats[id] || (etats[id] = FR.couleur.etat(id));
    let tSaut = 0, tPlan = 0, detailE = 1;
    let segs = [], duree = 900, tau = 0, enPause = false, g_ = 1, energie = 0.5, chapitre = -1, dernierAllure = 0;
    let dev = { x: 0, y: 0 }, seg = null, tDebut = null, scenesActives = new Map(), filamentsPrets = null, filamentsDemandes = -1;
    const allure = { vitesse: 0, houle: 0.5, intensite: 0 };
    const V = {
      CHAPITRES, allure, avance: 0, avanceFine: 0, eclat: 1, facteur: 1, opacite: 1,
      get g() { return g_; },
      get enPause() { return enPause; },
      demarrer(a) {
        if (tDebut == null) tDebut = I.maintenant();
        tau = ((a || 0) % 900 + 900) % 900; enPause = false; chapitre = -1; construire(); seg = null; dev = { x: 0, y: 0 };
        g_ = 1; tSaut = I.maintenant();
        V.avancer(0);
      },
      pause(p) { enPause = !!p; },
      quitter() {
        I.raccord = null; I.couleur = null; I.opacite = 1;
        for (const k of I.cles) k.fonduForce = null;
        for (const [nom, e] of scenesActives) { try { e.sc.liberer(); } catch (x) { /* rien */ } scenesActives.delete(nom); }
      },
      moduler(e) { energie = Math.max(0, Math.min(1, +e || 0)); },
      devier(dx, dy) { dev.x = Math.max(-0.14, Math.min(0.14, dev.x - dx)); dev.y = Math.max(-0.14, Math.min(0.14, dev.y + dy)); },
      lacher() { engager(); },
      etat(enCours) {
        const c = CHAPITRES[Math.max(0, chapitre)];
        return { enCours: !!enCours, enPause, t: tau, duree, profondeur: I.vue ? Math.log10(I.vue.h) : 0,
          chapitre: c ? { index: Math.max(0, chapitre), id: c.id, titre: c.titre, sous: c.sous, type: c.type, debut: c.debut, fin: c.fin } : null };
      },
      avancer, planifier, necessaire, perimee, aVenir, cleFinie, specSecours
    };

    // ---------- construction du rail ----------
    function construire() {
      const C = FR.CHEMINS || {};
      segs = [];
      let t = 0;
      for (const s0 of (C.voyage || [])) {
        const s = Object.assign({}, s0, { t0: t, t1: t + s0.duree, index: segs.length, version: 0 });
        if (s.type === 'plonge') {
          s.b = hp().bits(Math.min(s.de.h, s.vers.h)) + 16;
          s.ax = hp().lire(s.de.cx, s.b); s.ay = hp().lire(s.de.cy, s.b);
          s.bx = hp().lire(s.vers.cx, s.b); s.by = hp().lire(s.vers.cy, s.b);
          s.la = Math.log2(s.de.h); s.lb = Math.log2(s.vers.h);
          s.angle = (s.angle || [0, 0]).slice();
          s.devx = 0; s.devy = 0;                  // déviation engagée (unités du plan), portée par le bout grossier
          if (s.c) s.c = { x: String(s.c[0]), y: String(s.c[1]) };
        }
        if (s.type === 'souffle') { const b = 80; s.b = b; s.x = hp().lire(s.vue.cx, b); s.y = hp().lire(s.vue.cy, b); }
        if (s.raccord) {
          const r = s.raccord, l = FR.pilote.lambda({ r: Number(r.c0[0]), i: Number(r.c0[1]) }, r.k, r.p);
          s.R = { c0x: Number(r.c0[0]), c0y: Number(r.c0[1]), lr: l.lr, li: l.li, cid: String(r.c0[0]) + ',' + String(r.c0[1]), angle: l.angle, module: l.module };
        }
        segs.push(s); t += s0.duree;
      }
      // après un raccord, le segment de l'autre famille part du même point : hauteur et angle déduits de λ
      for (let i = 1; i < segs.length; i++) {
        const a = segs[i - 1], b = segs[i];
        if (a.R && b.type === 'plonge' && b.fam !== a.fam) {
          b.la = Math.log2(b.fam === 'J' ? a.vers.h * a.R.module : a.vers.h / a.R.module);
          b.angle[0] = a.angle[1] + (b.fam === 'J' ? a.R.angle : -a.R.angle);
          b.Rprec = a.R; b.famPrec = a.fam;
        }
      }
      duree = Math.max(t, 1);
    }

    // ---------- vues ----------
    // écran en hauteur : tout le voyage tourne d'un quart de tour, la graine et les Julia (plus larges que hautes) emplissent
    // la longueur de l'écran au lieu d'y flotter (les chemins sont contrôlés dans les deux sens par fabriquer.mjs)
    const pivot = () => (I.H > I.W * 1.15 ? Math.PI / 2 : 0);
    function loi(s, u) {
      const m = s.houle || 0, A = s.amplitude == null ? 0.4 : s.amplitude;
      let e = m ? u - A * Math.sin(2 * Math.PI * m * u) / (2 * Math.PI * m) : u;
      const [d0, d1] = s.doux || [true, true];
      if (d0 && d1) e = tresDoux(e); else if (d0) e = 2 * tresDoux(e / 2); else if (d1) e = 2 * tresDoux(0.5 + e / 2) - 1;
      return e;
    }
    function ecart(s, l) {                         // écarts calculés d'avance, interpolés en log2 h
      const d = s.dec; if (!d || !d.length) return [0, 0];
      const asc = d[d.length - 1][0] > d[0][0];
      for (let i = 0; i + 1 < d.length; i++) {
        const a = d[i], b = d[i + 1];
        if (asc ? (l >= a[0] && l <= b[0]) : (l <= a[0] && l >= b[0])) {
          const t = doux((l - a[0]) / (b[0] - a[0] || 1));
          return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        }
      }
      return [0, 0];
    }
    function vuePlonge(s, u) {
      const e = loi(s, u), l = s.la + (s.lb - s.la) * e, h = 2 ** l;
      const ha = 2 ** s.la, hb = 2 ** s.lb;
      const f = Math.max(0, Math.min(1, Math.abs(ha - hb) > 0 ? (h - hb) / (ha - hb) : 0));   // 1 au départ, 0 à l'arrivée
      const F = BigInt(Math.round(f * 2 ** 48));
      let x = s.bx + ((s.ax - s.bx) * F >> 48n), y = s.by + ((s.ay - s.by) * F >> 48n);
      const [ox, oy] = ecart(s, l);
      const wdev = s.la > s.lb ? f : 1 - f;          // la déviation est portée par le bout grossier : elle s'éteint au bout fin
      x = hp().ajouter(x, s.b, ox * h + s.devx * wdev); y = hp().ajouter(y, s.b, oy * h + s.devy * wdev);
      const angle = s.angle[0] + (s.angle[1] - s.angle[0]) * doux(u) + pivot();
      return { fam: s.fam, b: s.b, x, y, h, angle, c: s.c ? { x: s.c.x, y: s.c.y } : null, l };
    }
    function vueMorphe(s, u) {
      const P = s.cs, n = P.length - 1, x = doux(u) * n, i = Math.min(n - 1, Math.floor(x)), f = doux(x - i);
      const cr = Number(P[i][0]) + (Number(P[i + 1][0]) - Number(P[i][0])) * f, ci = Number(P[i][1]) + (Number(P[i + 1][1]) - Number(P[i][1])) * f;
      const b = hp().bits(s.h);
      const c = u <= 0 ? { x: String(P[0][0]), y: String(P[0][1]) } : u >= 1 ? { x: String(P[n][0]), y: String(P[n][1]) } : { x: cr.toPrecision(17), y: ci.toPrecision(17) };
      return { fam: 'J', b, x: hp().lire(s.centre[0], b), y: hp().lire(s.centre[1], b), h: s.h, angle: (s.angle || 0) + pivot(), c, vive: u > 0 && u < 1 };
    }
    function vueSouffle(s, u) {
      const h = s.vue.h * (1 + 0.06 * Math.sin(Math.PI * u) ** 2);
      return { fam: 'M', b: s.b, x: s.x, y: s.y, h, angle: pivot(), c: null, l: Math.log2(h) };
    }
    function vueDe(s, u) {
      if (s.type === 'plonge') return vuePlonge(s, u);
      if (s.type === 'morphe') return vueMorphe(s, u);
      if (s.type === 'souffle') return vueSouffle(s, u);
      // scène : la fractale reste sur la dernière vue du segment fractal qui précède (ou la première du suivant)
      for (let i = s.index - 1; i >= 0; i--) if (segs[i].type !== 'scene') return vueDe(segs[i], 1);
      return null;
    }
    function segA(t) { for (const s of segs) if (t < s.t1) return s; return segs[segs.length - 1]; }

    // ---------- à chaque image ----------
    function avancer(dt) {
      if (!segs.length) construire();
      if (!segs.length) return;
      // allure : pleine dès qu'une ébauche est prête d'avance. Sinon on continue sur la couche présente, un peu moins vite ;
      // seulement si elle devient illisible (un pixel de clé pour dix d'écran), ou si l'on recule vers du vide, on retient davantage.
      let cible = 1;
      if (!I.virtuel && I.maintenant() - tSaut > 2500) {       // au départ, l'ébauche de la première image suffit
        cible = ALLURE_MIN + (1 - ALLURE_MIN) * Math.max(0, Math.min(1, V.avance / 1.5));
        if (V.avance < 0.5 && (I.nettete < 0.1 || (seg && seg.type === 'plonge' && seg.lb > seg.la))) cible = 0.2;
      }
      g_ += (cible - g_) * Math.min(1, dt * (cible < g_ ? 2 : 1.2));
      const vitesse = (I.reglages.vitesse || 1) * (0.8 + 0.4 * energie) * g_;
      const dtau = enPause ? 0 : dt * vitesse;
      tau += dtau;
      if (tau >= duree) tau -= duree;
      dev.x *= Math.exp(-dt / 8); dev.y *= Math.exp(-dt / 8);
      const s = segA(tau), u = Math.max(0, Math.min(1, (tau - s.t0) / s.duree));
      if (s !== seg) { const prec = seg; seg = s; entrerSegment(s, prec); }
      const v = vueDe(s, s.type === 'scene' ? 1 : u);
      if (v) {
        if (s.type !== 'scene') {                  // déviation en cours (le doigt est posé) : décalage immédiat
          const p = v.h / Math.min(I.W, I.H), c = Math.cos(v.angle), sn = Math.sin(v.angle), k = Math.min(I.W, I.H) * p;
          v.x = hp().ajouter(v.x, v.b, (c * dev.x - sn * dev.y) * k); v.y = hp().ajouter(v.y, v.b, (sn * dev.x + c * dev.y) * k);
        }
        I.vue = v;
      }
      // raccord : actif quelques secondes de part et d'autre de la bascule
      const R = s.R && (s.t1 - tau) < 4 ? s.R : (s.Rprec && tau - s.t0 < 3 ? s.Rprec : null);
      I.raccord = R;
      if (s.Rprec) {
        const f = 1 - doux((tau - s.t0) / 1.5);
        for (const k of I.cles) if (k.fam === s.famPrec && k.raison === 'voyage') k.fonduForce = f;
      }
      scenes(dt, dtau);
      // chapitre, couleur, allure
      const ci = CHAPITRES.findIndex((c) => tau >= c.debut && tau < c.fin);
      if (ci !== chapitre) { chapitre = ci; const c = CHAPITRES[ci]; if (c) I.emettre('chapitre', { index: ci, id: c.id, titre: c.titre, sous: c.sous, type: c.type, matiere: c.matiere }); }
      allure.houle = 0.5 + 0.5 * Math.sin(2 * Math.PI * tau / 17);
      allure.intensite = Math.sin(Math.PI * tau / duree) ** 2;
      allure.vitesse = s.type === 'plonge' ? Math.abs((vuePlonge(s, Math.min(1, u + 0.01)).l - vuePlonge(s, u).l) / (0.01 * s.duree)) * vitesse : 0;
      I.couleur = couleurA(tau, s);
      V.eclat = Math.min(1, 0.35 + (I.maintenant() - tDebut) / 900);
      const now = I.maintenant();
      if (now - dernierAllure > 250) { dernierAllure = now; I.emettre('allure', { vitesse: allure.vitesse, houle: allure.houle, intensite: allure.intensite }); }
      if (v && v.vive && V.opacite > 0) I.cleVive();
    }
    function entrerSegment(s, prec) {
      if (prec && prec.R && s.fam && s.fam !== prec.fam) I.emettre('raccord', { de: prec.fam, vers: s.fam });
      if (s.type === 'scene') I.emettre('transition', { vers: s.scene === 'chou' ? 'chou' : s.scene, duree: s.fondu || 7 });
      else if (prec && prec.type === 'scene') I.emettre('transition', { vers: 'fractale', duree: s.entreeFondu || 7 });
    }

    // ---------- scènes de l'interface (fondus enchaînés) ----------
    function paletteRvb(e) {
      return e.pal.slice(0, 3).map((L) => {
        const l_ = L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2], m_ = L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2], s_ = L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2];
        const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
        const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
        return lin.map((v) => { v = Math.max(0, Math.min(1, v)); return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; });
      });
    }
    function scenes(dt, dtau) {
      const sc = FR.scenes || {};
      let fondFractal = 1;                          // opacité du canevas fractal
      for (const s of segs) {
        if (s.type !== 'scene' || !sc[s.scene]) continue;
        const F = s.fondu || 7, suivant = segs[s.index + 1] || segs[0];
        const finVisible = s.t1 + (suivant.type === 'scene' ? (suivant.fondu || 7) : (suivant.entreeFondu || 0));
        const dedans = tau >= s.t0 && tau < finVisible;
        // filaments de la fractale, demandés un peu avant l'entrée de la première scène
        if (!dedans && s.t0 - tau > 0 && s.t0 - tau < 2.5 && filamentsDemandes !== s.index) { filamentsDemandes = s.index; demanderFilaments(); }
        let e = scenesActives.get(s.scene);
        if (dedans && !e) {
          const precScene = segs[s.index - 1] && segs[s.index - 1].type === 'scene' ? scenesActives.get(segs[s.index - 1].scene) : null;
          const image = precScene && precScene.sc.instantane ? precScene.sc.instantane() : I.instantane();
          const o = { image, filaments: filamentsPrets || new Float32Array(0), palette: paletteRvb(couleurA(tau, s)), duree: s.duree, profondeur: 0 };
          try { sc[s.scene].entrer(o); } catch (x) { console.error(x); }
          e = { sc: sc[s.scene], s }; scenesActives.set(s.scene, e);
        }
        if (!dedans && e) { try { e.sc.liberer(); } catch (x) { /* rien */ } scenesActives.delete(s.scene); continue; }
        if (!e) continue;
        const t = tau - s.t0, fondu = t < F ? doux(t / F) : tau < s.t1 ? 1 : 1 - doux((tau - s.t1) / (finVisible - s.t1 || 1));
        try { e.sc.dessiner(dtau ? dt : 0, { fondu, t, houle: allure.houle, intensite: allure.intensite, allure: enPause ? 0 : undefined }); } catch (x) { console.error(x); }
        if (tau < s.t1 && segs[s.index - 1] && segs[s.index - 1].type !== 'scene') fondFractal = Math.min(fondFractal, 1 - fondu);
        else if (tau < s.t1) fondFractal = 0;
      }
      // segment fractal qui suit une scène : il apparaît pendant le fondu de sortie de la scène
      const s = segA(tau);
      if (s.type === 'scene' && !sc[s.scene]) fondFractal = 1;   // scène absente : la fractale reste
      if (s.entreeFondu && tau - s.t0 < s.entreeFondu) fondFractal = doux((tau - s.t0) / s.entreeFondu);
      V.opacite = fondFractal; I.opacite = fondFractal;
    }
    function demanderFilaments() {
      filamentsPrets = null;
      I.filaments().then((f) => { filamentsPrets = f; }).catch(() => {});
    }

    // ---------- couleur : la matière du segment en fondu ; montée vers le psychédélique au milieu ; boucle exacte ----------
    function couleurA(t, s) {
      const prec = segs[s.index - 1] || segs[segs.length - 1];
      let e = etatM(s.matiere || 'joyaux');
      if (prec && prec.matiere && prec.matiere !== s.matiere) e = FR.couleur.melanger(etatM(prec.matiere), e, doux((t - s.t0) / 8));
      const psy = allure.intensite;
      if (psy > 0.02) e = FR.couleur.melanger(e, etatM('psyche'), psy * 0.55);
      e = Object.assign({}, e);
      e.phase = (e.phase || 0) + 3 * t / duree + psy * 0.25 * Math.sin(t * 0.07);
      e.teinte = (e.teinte || 0) + psy * 0.7 * Math.sin(t * 0.05);
      return e;
    }

    // ---------- déviation engagée au lâcher : le chemin restant part de là où le doigt a mené ----------
    function engager() {
      const s = seg;
      if (!s || s.type !== 'plonge' || (!dev.x && !dev.y)) return;
      const u = Math.max(0, Math.min(1, (tau - s.t0) / s.duree));
      const v = vuePlonge(s, u), k = v.h, c = Math.cos(v.angle), sn = Math.sin(v.angle);
      const px = (c * dev.x - sn * dev.y) * k, py = (sn * dev.x + c * dev.y) * k;
      const ha = 2 ** s.la, hb = 2 ** s.lb, f = Math.max(0, Math.min(1, (v.h - hb) / (ha - hb))), w = s.la > s.lb ? f : 1 - f;
      if (w < 0.03) { return; }                    // tout près de la destination (raccord) : le décalage s'éteint seul
      s.devx += px / w; s.devy += py / w;
      dev = { x: 0, y: 0 };
      s.version++; s.creneaux = null;
    }

    // ---------- clés à calculer d'avance ----------
    function creneaux(s) {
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
      s.creneaux = out.map((c, i) => ({ j: c.j, tA: c.pts[0].t, tB: c.pts[c.pts.length - 1].t, uA: c.pts[0].u, uB: c.pts[c.pts.length - 1].u, i }));
      return s.creneaux;
    }
    function specCreneau(s, cr, dens, marge) {
      const W = I.W, H = I.H, d = dens || I.densCle();
      const vs = [];
      for (let i = 0; i <= 6; i++) vs.push(vuePlonge(s, cr.uA + (cr.uB - cr.uA) * i / 6));
      const ref = vs[3];
      const hmax = Math.max(...vs.map((v) => v.h)), px0 = (hmax / Math.min(W, H)) / d;
      let ex = 0, ey = 0;
      const ca = Math.cos(-ref.angle), sa = Math.sin(-ref.angle), m = 1 + 2 * (marge || 0.15);
      for (const v of vs) {
        const p = v.h / Math.min(W, H), dx = hp().nombre(v.x - ref.x, s.b), dy = hp().nombre(v.y - ref.y, s.b);
        const cv = Math.cos(v.angle), sv = Math.sin(v.angle);
        for (const [fx, fy] of [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]]) {
          const X = dx + (cv * fx - sv * fy) * p * m, Y = dy + (sv * fx + cv * fy) * p * m;
          ex = Math.max(ex, Math.abs(ca * X - sa * Y)); ey = Math.max(ey, Math.abs(sa * X + ca * Y));
        }
      }
      // jamais plus de 4096 px de côté ni de PX_MAX pixels : on desserre la finesse, on ne rogne pas la clé
      const px = px0 * Math.max(1, 2 * Math.max(ex, ey) / px0 / 4096, Math.sqrt(4 * ex * ey / (px0 * px0) / I.PX_MAX));
      return { id: 'v' + s.index + '.' + s.version + ':' + cr.i, fam: s.fam, x: ref.x, y: ref.y, b: s.b, c: s.c, angle: ref.angle,
        px, W: Math.min(4096, Math.ceil(2 * ex / px)), H: Math.min(4096, Math.ceil(2 * ey / px)), raison: 'voyage', tauA: cr.tA, tauB: cr.tB, dens: d * px0 / px };
    }
    const enAvant = (t) => ((t - tau) % duree + duree) % duree;       // délai avant t, sur la boucle
    function dedans(k) { return enAvant(k.tauA) > duree - (k.tauB - k.tauA) - 1.5 || enAvant(k.tauA) < 0.05; }
    // finesse d'une ébauche : ce que l'appareil sait calculer dans la moitié du temps que dure l'octave
    function specEsquisse(s, cr) {
      const c = I.cad, d0 = DENS_ESQUISSE * detailE;
      let sp = specCreneau(s, cr, d0, 0.06);
      if (c.debit && c.coutPx && c.cadenceMs) {
        const parS = c.debit * Math.max(0.35, Math.min(0.6, c.calc / c.cadenceMs)) * 1000, t = sp.W * sp.H * c.coutPx / parS, dispo = 0.5 * Math.max(0.35, cr.tB - cr.tA);
        if (t > dispo) sp = specCreneau(s, cr, Math.max(0.2, d0 * Math.sqrt(dispo / t)), 0.06);
      }
      const f = specDims(s, cr, sp);
      return Object.assign(sp, { id: sp.id + 'e', esquisse: true, preW: f.W, preH: f.H });
    }
    function specDims(s, cr, sp) { const q = I.densCle() / sp.dens; return { W: sp.W * q, H: sp.H * q }; }
    function planifier() {
      const now = I.maintenant(), dt = Math.max(0, Math.min(0.5, (now - tPlan) / 1000)); tPlan = now;
      let avance = HORIZON, fine = HORIZON, octets = 0, nAvance = 0, manque = false, manqueFine = false;
      const liste = [], esquisses = new Map();
      for (const s of segs) {
        if (s.type !== 'plonge') continue;
        for (const cr of creneaux(s)) {
          const a = enAvant(cr.tA), dans = a > duree - (cr.tB - cr.tA);
          if (dans || a < HORIZON) liste.push({ s, cr, a: dans ? 0 : a });
        }
      }
      liste.sort((p, q) => p.a - q.a);
      // 1. les ébauches, sur tout l'horizon : elles passent devant les clés fines des 3 s qui les précèdent
      if (!I.virtuel) for (const { s, cr, a } of liste) {
        const id = 'v' + s.index + '.' + s.version + ':' + cr.i + 'e';
        let k = I.cle(id);
        if (!k) k = I.demanderCle(Object.assign(specEsquisse(s, cr), { prio: a - 10 }));
        // l'octave en cours, presque finie et pas commencée : la suivante passe devant
        k.prio = a - 10 + (k.etat === 'attente' && dansCreneau(cr) && enAvant(cr.tB) < 0.7 ? 1.5 : 0); k.tauA = cr.tA; k.tauB = cr.tB; esquisses.set(cr, k);
        const pleine = I.cle(id.slice(0, -1));
        if (k.etat !== 'pret' && !(pleine && pleine.etat === 'pret') && !manque) { avance = Math.min(avance, a); manque = true; }
      }
      // 2. les clés fines, dans la mémoire permise ; plus légères si le débit mesuré ne permet pas de les finir à temps
      const debit = I.cad.fenetres > 3 ? I.cad.capacite * 0.8 : 0;   // pas par seconde
      let libre = now;
      for (const { s, cr, a } of liste) {
        const id = 'v' + s.index + '.' + s.version + ':' + cr.i, e = esquisses.get(cr);
        let k = I.cle(id);
        const neuve = !k || k.etat === 'attente';
        if (neuve && !I.virtuel && debit && e && e.prepa) {
          const sp = specCreneau(s, cr), besoin = sp.W * sp.H * e.prepa.cout / debit;       // secondes de calcul
          const reste = (dansCreneau(cr) ? enAvant(cr.tB) : a + (cr.tB - cr.tA) * 0.6) / Math.max(0.3, g_) - (libre - now) / 1000;
          if (besoin > reste) {
            const f = V.facteur * Math.sqrt(Math.max(0, reste) / besoin);
            if (now - tSaut > 2500 && a > 0) V.facteur = Math.max(DETAIL_MIN, Math.max(f, V.facteur - 0.12));
            if (k) { I.oublier(k); k = null; }
            if (f < DETAIL_MIN) { manqueFine = true; fine = Math.min(fine, a); continue; }                  // l'ébauche suffira pour cette octave
          }
        }
        if (!k) k = I.demanderCle(Object.assign(specCreneau(s, cr), { prio: a - 7, mere: e ? e.id : null }));
        k.prio = a - 7; k.tauA = cr.tA; k.tauB = cr.tB;
        if (a > 0) { octets += k.W * k.H * OCTETS_PX; nAvance++; if (octets > MEMOIRE && nAvance > 2) { if (!manqueFine) fine = Math.min(fine, a); break; } }
        if (k.etat !== 'pret') {
          if (debit && k.cout) libre += k.W * k.H * k.cout * (1 - (k.gk ? k.gk.lignes / k.gk.H : 0)) / debit * 1000;
          if (!manqueFine) { fine = Math.min(fine, a); manqueFine = true; }
        }
      }
      if (I.virtuel) avance = fine;
      else if (!manqueFine || (fine > 2 && avance > 3)) V.facteur = Math.min(1, V.facteur + dt * 0.05);
      // les ébauches elles-mêmes prennent du retard : plus légères ; de l'avance alors que les clés
      // fines n'arrivent pas : plus riches, ce sont elles qu'on voit
      if (now - tSaut > 2500) detailE = Math.max(0.55, Math.min(fine > 1.5 ? Math.max(1, detailE) : 2.2, detailE + dt * (avance < 2.5 ? -0.12 : avance > 7 ? 0.08 : 0)));
      // pendant une scène, rien à afficher en fractale : tout le temps de calcul va aux clés du retour
      V.avance = avance; V.avanceFine = fine;
    }
    const dansCreneau = (cr) => enAvant(cr.tA) > duree - (cr.tB - cr.tA);
    // une clé fine finie alors que son octave est déjà entamée : les suivantes seront un peu plus légères
    function cleFinie(k) {
      if (I.virtuel || k.esquisse || I.maintenant() - tSaut < 4000) return;
      if (enAvant(k.tauA) > duree / 2) V.facteur = Math.max(DETAIL_MIN, V.facteur * 0.94);
    }
    // dernier filet du moteur : une ébauche très légère de l'octave où l'on sera dans un instant
    let nSecours = 0;
    function specSecours() {
      const s = segA((tau + 0.8) % duree);
      if (s.type !== 'plonge') return null;
      const c = creneaux(s), cr = c.find((x) => tau + 0.8 >= x.tA && tau + 0.8 < x.tB) || c[0];
      const sp = specCreneau(s, cr, 0.28);
      return Object.assign(sp, { id: sp.id + 'e' + ++nSecours, esquisse: true, prio: -20 });
    }
    function necessaire(k) { return k.raison === 'voyage' && !k.esquisse && dedans(k); }
    function aVenir(k) { return dedans(k) || enAvant(k.tauA) < HORIZON + 2; }
    function perimee(k) {
      const sId = k.id && /^v(\d+)\.(\d+):/.exec(k.id), s = sId && segs[+sId[1]];
      if (s && s.version !== +sId[2] && !dedans(k)) return true;   // chemin dévié : l'ancienne clé ne sert plus
      return !aVenir(k);
    }
    return V;
  }

  FR.voyage = { creer, CHAPITRES };
})(typeof window !== 'undefined' ? window : globalThis);
