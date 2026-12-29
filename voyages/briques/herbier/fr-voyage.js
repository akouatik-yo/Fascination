/* L'Herbier de l'infini — fr-voyage.js : le grand voyage, qui démarre seul et boucle sans coupure.
   Un rail de segments (chemins/fr-chemins.js, calculés par chemins/fabriquer.mjs) parcouru par une horloge de progression τ :
   - « plonge » : l'allure (doublements par seconde) monte d'une rampe douce, croise en ondulant (houle), redescend ; la durée du
     segment en découle. Le centre suit centre(h) = b + (a − b)·(h − hb)/(ha − hb), plus des écarts calculés d'avance (dec) :
     un but est choisi parmi ce qu'on voit de plus beau, la vue s'y dirige en une courbe lisse, le but suivant est choisi quand il
     déborde de l'écran (chemins/regard.mjs) ; la destination est toujours atteinte exactement ;
   - « morphe » : Julia entière dont c parcourt un chemin (clés vives, voir fr-moteur) ;
   - raccords Mandelbrot ⇄ Julia en des points de Misiurewicz c0 : la vue change de plan (z = c0 + λ (c − c0), Tan Lei 1990)
     sans que l'image change ; les deux familles de clés se recouvrent quelques secondes ;
   - « scene » : flammes, fougère, romanesco (rendus par l'interface, FR.scenes.*), en fondus enchaînés ;
   - « souffle » : la graine entière respire ; la fin rejoint exactement le début.
   Netteté garantie : une clé par demi-doublement (« créneau »), assez fine pour n'être jamais agrandie plus de GROS fois à l'écran.
   Six clés d'avance. La plongée ne va jamais plus vite que ce que cette avance permet (retenue) : si le calcul ne suit pas, elle
   ralentit en douceur, avant le flou, sans jamais s'arrêter. Le doigt dévie la vue ; au lâcher elle revient à son chemin. */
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
  // chapitre → segments du rail (les durées viennent des segments)
  const SEGMENTS = { graine: [0, 3], profondeurs: [4, 4], braise: [5, 5], jardin: [6, 6], romanesco: [7, 7], metamorphoses: [8, 10], retour: [11, 12] };
  const GROS = [1.46, 1.9];          // agrandissement permis (px d'écran par px de clé) : la règle, et quand la puce ne suit vraiment pas
  const PAS = 0.5, MARGE = 1.14;     // une clé par demi-doublement ; taille d'une clé par rapport à l'écran (rotation et écarts compris)
  const AVANCE = 2.6, NB_AVANCE = 8, HORIZON = 45;   // d'avance : tant de doublements, au plus tant de clés et tant de secondes
  const RETENUE = 3.4;               // s : l'allure ne dépasse jamais (avance en doublements) / RETENUE
  const FILET = 0.03;                // doublements par seconde : même sans avance, la plongée ne s'arrête pas
  const HOULE = 17;                  // s : période de l'ondulation, la même pour le mouvement, la lumière et le son

  function creer(I) {
    const etats = {};
    const etatM = (id) => etats[id] || (etats[id] = FR.couleur.etat(id));
    let tSaut = 0, G = [], gi = 0, classe = 0, moyG = 1, tClasse = 0, musique = 0.5;
    let segs = [], duree = 900, tau = 0, enPause = false, g_ = 1, energie = 0.5, chapitre = -1, dernierAllure = 0;
    let dev = { x: 0, y: 0 }, tenu = false, seg = null, tDebut = null, scenesActives = new Map(), filamentsPrets = null, filamentsDemandes = -1;
    const allure = { vitesse: 0, houle: 0.5, intensite: 0 };
    const V = {
      CHAPITRES, allure, avance: 0, avanceFine: 0, reserve: 0, eclat: 1, facteur: 1, opacite: 1, sortant: null,
      get g() { return g_; },
      get enPause() { return enPause; },
      demarrer(a) {
        if (tDebut == null) tDebut = I.maintenant();
        tau = ((a || 0) % duree + duree) % duree; enPause = false; chapitre = -1; seg = null; dev = { x: 0, y: 0 };
        g_ = tau > 1 ? 0.08 : 1; moyG = 1;      // reprise en route : on attend la première clé avant de reprendre l’allure
        V.sortant = null; tSaut = I.maintenant();
        V.avancer(0);
      },
      pause(p) { enPause = !!p; },
      quitter() {
        I.raccord = null; I.couleur = null; I.opacite = 1;
        V.sortant = null;
        for (const [nom, e] of scenesActives) { try { e.sc.liberer(); } catch (x) { /* rien */ } scenesActives.delete(nom); }
      },
      moduler(e) { energie = Math.max(0, Math.min(1, +e || 0)); },
      devier(dx, dy) { tenu = true; dev.x = Math.max(-0.14, Math.min(0.14, dev.x - dx)); dev.y = Math.max(-0.14, Math.min(0.14, dev.y + dy)); },
      lacher() { tenu = false; },
      etat(enCours) {
        const c = CHAPITRES[Math.max(0, chapitre)];
        return { enCours: !!enCours, enPause, t: tau, duree, profondeur: I.vue ? Math.log10(I.vue.h) : 0,
          chapitre: c ? { index: Math.max(0, chapitre), id: c.id, titre: c.titre, sous: c.sous, type: c.type, debut: c.debut, fin: c.fin } : null };
      },
      avancer, planifier, necessaire, perimee, aVenir, specSecours, couvrant,
      get liste() { return G; }, get indice() { return gi; }, get classe() { return classe; }, get segments() { return segs; }
    };

    // ---------- construction du rail ----------
    function construire() {
      const C = FR.CHEMINS || {};
      segs = [];
      let t = 0;
      for (const s0 of (C.voyage || [])) {
        const s = Object.assign({}, s0, { t0: t, index: segs.length });
        if (s.type === 'plonge') {
          s.b = hp().bits(Math.min(s.de.h, s.vers.h)) + 16;
          s.ax = hp().lire(s.de.cx, s.b); s.ay = hp().lire(s.de.cy, s.b);
          s.bx = hp().lire(s.vers.cx, s.b); s.by = hp().lire(s.vers.cy, s.b);
          s.la = Math.log2(s.de.h); s.lb = Math.log2(s.vers.h);
          s.angle = (s.angle || [0, 0]).slice();
          if (s.c) s.c = { x: String(s.c[0]), y: String(s.c[1]) };
        }
        if (s.type === 'souffle') { const b = 80; s.b = b; s.x = hp().lire(s.vue.cx, b); s.y = hp().lire(s.vue.cy, b); }
        if (s.raccord) {
          const r = s.raccord, l = FR.pilote.lambda({ r: Number(r.c0[0]), i: Number(r.c0[1]) }, r.k, r.p);
          s.R = { c0x: Number(r.c0[0]), c0y: Number(r.c0[1]), lr: l.lr, li: l.li, cid: String(r.c0[0]) + ',' + String(r.c0[1]), angle: l.angle, module: l.module };
        }
        segs.push(s);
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
      for (const s of segs) { s.t0 = t; if (s.type === 'plonge') rythmer(s); s.t1 = t = s.t0 + s.duree; }
      duree = Math.max(t, 1);
      for (const c of CHAPITRES) { const [i, j] = SEGMENTS[c.id]; if (segs[j]) { c.debut = segs[i].t0; c.fin = segs[j].t1; } }
      G = [];
      for (const s of segs) if (s.type === 'plonge' || s.type === 'souffle') decouper(s);
    }
    // allure du segment : rampes douces aux deux bouts, croisière qui ondule. La durée est celle qu'il faut pour parcourir
    // tous ses doublements ; s.e = part du chemin (en log2 h) parcourue, tabulée.
    function rythmer(s) {
      const n = Math.abs(s.lb - s.la), v = s.allure || 0.45, [r0, r1] = s.rampes || [10, 10], [v0, v1] = s.bouts || [0, 0], A = 0.1;
      const f = (t, D) => v * (v0 / v + (1 - v0 / v) * doux(t / r0)) * (v1 / v + (1 - v1 / v) * doux((D - t) / r1)) * (1 + A * Math.sin(2 * Math.PI * (s.t0 + t) / HOULE));
      const table = (D) => { const m = Math.ceil(D * 6), E = new Float64Array(m + 1); for (let i = 0; i < m; i++) E[i + 1] = E[i] + f((i + 0.5) * D / m, D) * D / m; return E; };
      let a = 1, b = n / v * 3 + r0 + r1;
      for (let i = 0; i < 30; i++) { const m = (a + b) / 2, E = table(m); if (E[E.length - 1] < n) a = m; else b = m; }
      s.duree = b; s.e = table(b); const fin = s.e[s.e.length - 1]; for (let i = 0; i < s.e.length; i++) s.e[i] /= fin;
    }
    // un créneau par demi-doublement ; plus court là où le centre se déplace vite, pour que la clé garde sa taille
    function decouper(s) {
      const souffle = s.type === 'souffle', n = Math.abs(s.lb - s.la);
      if (!souffle) { s.dx = hp().nombre(s.ax - s.bx, s.b); s.dy = hp().nombre(s.ay - s.by, s.b); }
      for (let a = 0; a < 1 - 1e-9;) {
        let cr = null, b = 1;
        for (const p of souffle ? [9] : [PAS, 0.42, 0.34, 0.26, 0.19, 0.13]) {
          const k = Math.max(1, Math.ceil((1 - a) * n / p - 1e-6)); b = souffle || k === 1 ? 1 : a + (1 - a) / k;       // parts égales jusqu'au bout
          cr = { s, g: G.length, uA: souffle ? 0 : inverse(s, a), uB: souffle ? 1 : inverse(s, b) };
          cr.tA = s.t0 + cr.uA * s.duree; cr.tB = s.t0 + cr.uB * s.duree;
          cr.lA = souffle ? Math.log2(s.vue.h) : s.la + (s.lb - s.la) * a; cr.lB = souffle ? cr.lA : s.la + (s.lb - s.la) * b;
          cr.L = souffle ? cr.lA + Math.log2(1.06) : Math.max(cr.lA, cr.lB);         // étendue la plus large montrée par cette clé
          cr.p = Math.abs(cr.lB - cr.lA);
          if (emprise(cr).m <= MARGE * 2 ** (PAS - cr.p)) break;
        }
        G.push(cr); a = b;
      }
    }
    function inverse(s, e) {
      const E = s.e; let a = 0, b = E.length - 1;
      if (e >= 1) return 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (E[m] <= e) a = m; else b = m; }
      return (a + (e - E[a]) / (E[b] - E[a] || 1)) / (E.length - 1);
    }

    // ---------- vues ----------
    // écran en hauteur : tout le voyage tourne d'un quart de tour, la graine et les Julia (plus larges que hautes) emplissent
    // la longueur de l'écran au lieu d'y flotter (les chemins sont contrôlés dans les deux sens par fabriquer.mjs)
    const pivot = () => (I.H > I.W * 1.15 ? Math.PI / 2 : 0);
    function loi(s, u) { const E = s.e, x = Math.max(0, Math.min(1, u)) * (E.length - 1), i = Math.min(E.length - 2, Math.floor(x)); return E[i] + (E[i + 1] - E[i]) * (x - i); }
    // écarts de la caméra (chemins/regard.mjs), nœuds réguliers en log2 h. Courbe cubique qui passe par les nœuds sans ralentir :
    // une interpolation adoucie entre deux nœuds arrêterait la vue à chacun d'eux, environ une fois par seconde.
    function ecart(s, l) {
      const d = s.dec, n = d ? d.length : 0; if (n < 2) return [0, 0];
      const x = (l - d[0][0]) / (d[n - 1][0] - d[0][0]) * (n - 1); if (!(x > 0 && x < n - 1)) return [0, 0];
      const i = Math.floor(x), t = x - i, a = d[Math.max(0, i - 1)], b = d[i], c = d[i + 1], e = d[Math.min(n - 1, i + 2)];
      const f = (k) => { const m0 = (c[k] - a[k]) / 2, m1 = (e[k] - b[k]) / 2, q = b[k] - c[k]; return b[k] + t * (m0 + t * (-3 * q - 2 * m0 - m1 + t * (2 * q + m0 + m1))); };
      return [f(1), f(2)];
    }
    function fois(d, f) {                          // d (BigInt) × f (nombre entre 0 et 1, aussi petit qu'on veut)
      if (!(f > 0)) return 0n;
      const e = 52 - Math.floor(Math.log2(f)); return d * BigInt(Math.round(f * 2 ** Math.min(e, 1000))) >> BigInt(Math.min(e, 1000));
    }
    function vuePlonge(s, u) {
      const e = loi(s, u), l = s.la + (s.lb - s.la) * e, h = 2 ** l;
      const ha = 2 ** s.la, hb = 2 ** s.lb;
      // part du trajet comptée depuis le bout FIN, en virgule flottante : au fond, elle est bien plus petite que 2^-48 de l'ensemble
      // (comptée en pas fixes, la caméra avançait par saccades de plusieurs pixels autour de 1e-14 et de 1e-21)
      const versFin = hb < ha, f = Math.max(0, Math.min(1, Math.abs(ha - hb) > 0 ? (versFin ? (h - hb) / (ha - hb) : (h - ha) / (hb - ha)) : 0));
      let x = versFin ? s.bx + fois(s.ax - s.bx, f) : s.ax + fois(s.bx - s.ax, f), y = versFin ? s.by + fois(s.ay - s.by, f) : s.ay + fois(s.by - s.ay, f);
      const [ox, oy] = ecart(s, l);
      x = hp().ajouter(x, s.b, ox * h); y = hp().ajouter(y, s.b, oy * h);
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
      // retenue : la vitesse est au plus l'avance (en doublements déjà calculés devant nous) divisée par RETENUE. L'avance fond, la
      // plongée ralentit d'autant et n'arrive jamais au bout de ce qui est net ; elle revient, l'allure remonte sans brusquerie.
      musique += (energie - musique) * Math.min(1, dt / 1.5);
      const voulue = (I.reglages.vitesse || 1) * (0.88 + 0.24 * musique), s0 = segA(tau);
      let but = 1;
      if (!I.virtuel) {
        const e = etendue(), v0 = s0.type === 'plonge' ? pente(s0, (tau - s0.t0) / s0.duree) * voulue : 0;
        V.reserve = e.octaves; V.avance = e.secondes; V.avanceFine = e.secondes;
        but = Math.min(1, e.secondes / RETENUE / voulue);
        if (v0 > 1e-4) but = Math.min(1, Math.max(e.octaves / RETENUE, I.gros > 1.95 ? FILET / 4 : FILET) / v0);
        else but = Math.max(but, 0.05);
      }
      g_ = but < g_ ? Math.max(but, g_ - dt * 0.6) : Math.min(but, g_ + dt * 0.18 * (0.3 + g_));
      if (dt && !enPause) moyG += (g_ - moyG) * Math.min(1, dt / 8);
      const vitesse = voulue * g_;
      const dtau = enPause ? 0 : dt * vitesse;
      tau += dtau;
      if (tau >= duree) tau -= duree;
      if (!tenu) { dev.x *= Math.exp(-dt / 5); dev.y *= Math.exp(-dt / 5); }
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
      V.sortant = s.Rprec && tau - s.t0 < 2.4 ? { fam: s.famPrec, f: 1 - doux((tau - s.t0) / 2.4) } : null;
      scenes(dt, dtau);
      // chapitre, couleur, allure
      const ci = CHAPITRES.findIndex((c) => tau >= c.debut && tau < c.fin);
      if (ci !== chapitre) { chapitre = ci; const c = CHAPITRES[ci]; if (c) I.emettre('chapitre', { index: ci, id: c.id, titre: c.titre, sous: c.sous, type: c.type, matiere: c.matiere }); }
      allure.houle = 0.5 + 0.5 * Math.sin(2 * Math.PI * tau / HOULE);
      allure.intensite = Math.sin(Math.PI * tau / duree) ** 2;
      allure.vitesse = s.type === 'plonge' ? pente(s, u) * vitesse : 0;
      I.couleur = couleurA(tau, s);
      V.eclat = Math.min(1, 0.35 + (I.maintenant() - tDebut) / 900);
      const now = I.maintenant();
      if (now - dernierAllure > 250) { dernierAllure = now; I.emettre('allure', { vitesse: allure.vitesse, houle: allure.houle, intensite: allure.intensite }); }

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

    // ---------- clés à calculer d'avance ----------
    const enAvant = (t) => ((t - tau) % duree + duree) % duree;       // délai avant t, sur la boucle
    const pente = (s, u) => { const E = s.e, i = Math.min(E.length - 2, Math.max(0, Math.floor(u * (E.length - 1)))); return (E[i + 1] - E[i]) * (E.length - 1) * Math.abs(s.lb - s.la) / s.duree; };
    // place de l'écran dans la clé : centre et étendue de tout ce que le créneau montrera, bord adouci compris (fr-moteur, BORD).
    // En nombres ordinaires : seuls comptent les écarts à la vue du milieu.
    function emprise(cr) {
      const s = cr.s, W = I.Wp || I.W, H = I.Hp || I.H, m = Math.min(W, H), pr = I.H > I.W * 1.15 ? Math.PI / 2 : 0, vs = [];
      for (let i = 0; i <= 4; i++) {
        if (s.type === 'souffle') { vs.push({ h: s.vue.h * (1 + 0.06 * i / 4), x: 0, y: 0, a: pr }); continue; }
        const l = cr.lA + (cr.lB - cr.lA) * i / 4, h = 2 ** l, u = inverse(s, (l - s.la) / (s.lb - s.la)), hf = 2 ** Math.min(s.la, s.lb), f = (h - hf) / (2 ** s.la - 2 ** s.lb), [ox, oy] = ecart(s, l);
        vs.push({ h, f, ox: ox * h, oy: oy * h, a: s.angle[0] + (s.angle[1] - s.angle[0]) * doux(u) + pr });
      }
      const ref = vs[2], p0 = 2 ** cr.L / m, ca = Math.cos(-ref.a), sa = Math.sin(-ref.a);
      let x0 = 1e300, x1 = -1e300, y0 = 1e300, y1 = -1e300;
      for (const v of vs) {
        const p = v.h / m, cv = Math.cos(v.a), sv = Math.sin(v.a);
        const dx = s.dx === undefined ? 0 : s.dx * (v.f - ref.f) + v.ox - ref.ox, dy = s.dx === undefined ? 0 : s.dy * (v.f - ref.f) + v.oy - ref.oy;
        for (const [fx, fy] of [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]]) {
          const X = dx + (cv * fx - sv * fy) * p, Y = dy + (sv * fx + cv * fy) * p, a = ca * X - sa * Y, b = sa * X + ca * Y;
          x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b);
        }
      }
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, bord = 0.08 * m;
      return { x: ca * mx + sa * my, y: -sa * mx + ca * my, m: Math.max(((x1 - x0) / p0 + bord) / W, ((y1 - y0) / p0 + bord) / H) };
    }
    function specCreneau(cr, gros) {
      const W = I.Wp, H = I.Hp, e = emprise(cr), d = 2 ** PAS / gros;
      const px = 2 ** cr.L / Math.min(W, H) / d * Math.max(1, e.m / MARGE), s = cr.s;
      const v = s.type === 'souffle' ? vueSouffle(s, 0.5) : vuePlonge(s, inverse(s, ((cr.lA + cr.lB) / 2 - s.la) / (s.lb - s.la)));
      return { id: 'v' + cr.g, g: cr.g, L: cr.L, fam: v.fam, x: hp().ajouter(v.x, v.b, e.x), y: hp().ajouter(v.y, v.b, e.y), b: v.b, c: v.c, angle: v.angle,
        px, W: Math.min(4096, Math.ceil(W * d * MARGE)), H: Math.min(4096, Math.ceil(H * d * MARGE)), raison: 'voyage', reserve: true, dens: d * I.W / W, tA: cr.tA, tB: cr.tB, indice: indiceIt(cr) };
    }
    // itérations de la clé voisine déjà calculée : l'orbite n'est pas plus longue qu'il ne faut
    function indiceIt(cr) { for (const d of [-1, 1, -2]) { const k = I.cle('v' + (cr.g + d)), q = G[cr.g + d]; if (k && k.stats && q && q.s === cr.s) return k.stats.nMax; } return 0; }
    function situer() {                            // créneau où l'on est, ou le prochain (scène, métamorphose)
      const n = G.length; let i = Math.min(gi, n - 1);
      if (!(tau >= G[i].tA && tau <= G[i].tB)) { i = 0; while (i < n && G[i].tB < tau) i++; if (i === n) i = 0; }
      return i;
    }
    const pretG = (i) => { const k = I.cle('v' + G[i].g); return !!k && k.etat === 'pret'; };
    // ce qui est déjà calculé devant nous, d'un seul tenant : en doublements et en secondes
    function etendue() {
      gi = situer(); const n = G.length; let octaves = 0, secondes = 0, i = gi, t = tau;
      for (let q = 0; q < NB_AVANCE + 1; q++, i = (i + 1) % n) {
        const c = G[i], trou = ((c.tA - t) % duree + duree) % duree;
        if (q || t < c.tA) { if (trou < duree / 2) { secondes += trou; octaves += trou > 6 ? 9 : 0; } }
        if (secondes > HORIZON) break;
        if (!pretG(i)) break;
        const dans = q === 0 && tau >= c.tA && tau <= c.tB, part = dans ? (c.tB - tau) / (c.tB - c.tA || 1) : 1;
        octaves += c.s.type === 'souffle' ? 9 : dans ? Math.abs(I.vue && I.vue.l != null && I.vue.fam === c.s.fam ? c.lB - I.vue.l : (c.lB - c.lA) * part) : Math.abs(c.lB - c.lA);
        secondes += dans ? c.tB - tau : c.tB - c.tA; t = c.tB;
      }
      return { octaves, secondes };
    }
    function planifier() {
      if (!G.length) return;
      gi = situer(); const n = G.length, now = I.maintenant();
      // la puce ne suit pas (allure retenue sous la moitié) : clés deux fois plus légères, toujours sous 2 ; elle suit de nouveau : retour à la règle
      if (!I.virtuel && now - tSaut > 9000 && now - tClasse > 15000) {
        if (classe === 0 && moyG < 0.35) { classe = 1; tClasse = now; } else if (classe === 1 && moyG > 0.8 && now - tClasse > 30000) { classe = 0; tClasse = now; }
      }
      V.facteur = GROS[0] / GROS[classe];
      const gros = GROS[classe] / I.finesse;
      let manque = 0;
      for (let q = 0, o = 0; q <= NB_AVANCE && o < AVANCE; q++) {
        const i = (gi + q) % n, cr = G[i], a = q === 0 && tau >= cr.tA ? 0 : enAvant(cr.tA);
        if (a > HORIZON) break;
        let k = I.cle('v' + cr.g);
        if (k && k.etat === 'attente' && k.gros !== gros) { I.oublier(k); k = null; }
        if (!k) { k = I.demanderCle(Object.assign(specCreneau(cr, gros), { prio: q })); k.gros = gros; }
        k.prio = q - 10; if (k.etat !== 'pret') manque++; o += q || a ? cr.p : Math.abs(cr.lB - (I.vue && I.vue.l != null ? I.vue.l : cr.lB));
      }
      if (!manque) parfaire(GROS[0] / I.finesse);
    }
    // clé légère à l'écran alors que rien ne manque devant : la clé pleine la recouvre
    function parfaire(gros) {
      const cr = G[gi]; if (!cr || tau < cr.tA) return;
      const k = I.cle('v' + cr.g), id = 'v' + cr.g + 'b';
      if (k && k.etat === 'pret' && k.gros > gros * 1.01 && !I.cle(id) && cr.tB - tau > 1.5) { const n = I.demanderCle(Object.assign(specCreneau(cr, gros), { id, prio: -5 })); n.gros = gros; }
    }
    const rang = (k) => { const n = G.length, d = ((k.g - gi) % n + n) % n; return d > n / 2 ? d - n : d; };
    // dernier filet du moteur : une clé légère du créneau où l'on est
    let nSecours = 0;
    function specSecours() {
      const cr = G[gi]; if (!cr || cr.s.type === 'scene') return null;
      const sp = specCreneau(cr, 3.4);
      return Object.assign(sp, { id: 'secours' + ++nSecours, reserve: false, prio: -20 });
    }
    function couvrant() { const k = G[gi] && I.cle('v' + G[gi].g); return k && k.etat === 'pret' ? k : null; }
    function necessaire(k) { return k.raison === 'voyage' && rang(k) >= 0 && rang(k) <= 1; }
    function aVenir(k) { const r = rang(k); return r >= -1 && r <= NB_AVANCE; }
    function perimee(k) { return !aVenir(k) && !(V.sortant && rang(k) >= -2); }
    construire();
    return V;
  }

  FR.voyage = { creer, CHAPITRES };
})(typeof window !== 'undefined' ? window : globalThis);
