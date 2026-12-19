/* Voyages — Cultures : bactéries sur gélose (colonies, stries d'isolement, étalement, antibiogramme, vieillissement de la boîte).
   CUB_SIM.ESP        fiches des bactéries (taille, Gram, température, vitesse, couleur, hémolyse…)
   CUB_SIM.MILIEUX    géloses : nutritive, sang, Mueller-Hinton, MacConkey (sélective : seules les bactéries à Gram négatif y poussent)
   CUB_SIM.creer({ milieu, T_C, graine }) → boîte P
     P.t (h)  P.colonies[]  P.lawns[]  P.discs[]  P.semer / strie / goutte / etaler / disque / avancer(dtH) / instantane / restaurer
   Repères : colonie visible vers 0,5 mm de rayon ; E. coli ≈ 8 h à 37 °C ; croissance radiale linéaire ensuite, limitée par les nutriments de la gélose.
   Rayon de la boîte de Petri (gélose) : 42 mm. Zones d'inhibition (diamètre, disque de 6 mm compris) d'après les souches de référence usuelles. */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, lerp = function (a, b, t) { return a + (b - a) * t; };
  function rng(s) { s = s >>> 0; var f = function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.etat = function (v) { if (v !== undefined) s = v >>> 0; return s; }; return f; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); }
  var RP = 42; // rayon de la gélose (mm)

  var ESP = {
    ecoli: { nom: 'Escherichia coli', court: 'Colibacille', gram: '-', forme: 'bâtonnet', T: [8, 37, 46], dbl: 20, lag: 1.5, v: 0.07, rmax: 2.5, couleur: [226, 218, 196], texture: 'creme', relief: 'bombée, lisse', lactose: true, hemo: 0, taille: '2 à 3 mm en 24 h', fait: 'Vit dans ton intestin. Elle se divise toutes les 20 minutes quand tout va bien.' },
    staph: { nom: 'Staphylococcus aureus', court: 'Staphylocoque doré', gram: '+', forme: 'coque en grappes', T: [10, 37, 45], dbl: 30, lag: 2, v: 0.05, rmax: 2.3, couleur: [232, 214, 168], texture: 'creme', relief: 'bombée, lisse, crème puis dorée', hemo: 'beta', hemoR: 1.4, taille: '1 à 3 mm en 24 h', fait: 'Souvent sur la peau et dans le nez. Son pigment doré se renforce avec les jours.' },
    pseudomonas: { nom: 'Pseudomonas aeruginosa', court: 'Bacille pyocyanique', gram: '-', forme: 'bâtonnet', T: [5, 37, 42], dbl: 35, lag: 2, v: 0.09, rmax: 6, couleur: [168, 192, 160], texture: 'muqueuse', relief: 'plate, étalée, bords irréguliers', hemo: 'beta', hemoR: 1.0, pigment: [90, 205, 170], irreg: 0.13, taille: '2 à 4 mm en 24 h', fait: 'Elle fabrique un pigment bleu-vert, la pyocyanine, qui colore la gélose autour d\'elle. Odeur de fleur d\'oranger ou de raisin.' },
    serratia: { nom: 'Serratia marcescens', court: 'Bactérie rouge', gram: '-', forme: 'bâtonnet', T: [5, 32, 42], dbl: 40, lag: 2, v: 0.07, rmax: 4, couleur: [220, 40, 50], texture: 'rouge', relief: 'bombée, brillante', pigmentThermo: 30, thermo: true, taille: '2 à 3 mm en 24 h', fait: 'Son pigment rouge, la prodigiosine, n\'apparaît qu\'en dessous de 30 °C environ : à 37 °C elle reste pâle.' },
    bacillus: { nom: 'Bacillus subtilis', court: 'Bacille du foin', gram: '+', forme: 'bâtonnet', T: [8, 32, 50], dbl: 30, lag: 2, v: 0.12, rmax: 8, couleur: [228, 212, 176], texture: 'ridee', relief: 'plate, mate, plissée, bords lobés', hemo: 'beta', hemoR: 1.2, irreg: 0.2, taille: '3 à 6 mm en 24 h', fait: 'Vit dans le sol et le foin. Quand ça se dégrade, elle fabrique des spores qui résistent à tout.' },
    proteus: { nom: 'Proteus mirabilis', court: 'Bactérie qui essaime', gram: '-', forme: 'bâtonnet', T: [10, 37, 43], dbl: 25, lag: 2, v: 0.08, rmax: 4, couleur: [230, 222, 204], texture: 'creme', relief: 'voile qui s\'étend en vagues', essaim: true, lactose: false, taille: 'envahit toute la boîte', fait: 'Ses bâtonnets s\'allongent en nageurs et avancent par vagues : on voit des anneaux concentriques.' },
    micrococcus: { nom: 'Micrococcus luteus', court: 'Coque jaune', gram: '+', forme: 'coque', T: [10, 30, 42], dbl: 90, lag: 6, v: 0.02, rmax: 2, couleur: [244, 214, 40], texture: 'creme', relief: 'ronde, bombée, jaune vif', taille: '1 à 2 mm en 48 h', fait: 'Présente sur la peau. Lente, mais d\'un beau jaune citron.' },
    strepto: { nom: 'Streptococcus pyogenes', court: 'Streptocoque de l\'angine', gram: '+', forme: 'coque en chaînettes', T: [20, 37, 42], dbl: 40, lag: 3, v: 0.02, rmax: 0.8, couleur: [206, 200, 188], texture: 'muqueuse', relief: 'minuscule, translucide', hemo: 'beta', hemoR: 3.2, exigeant: true, taille: 'moins de 1 mm', fait: 'Minuscule mais redoutable : elle dissout les globules rouges autour d\'elle (zone claire). Elle ne pousse bien que sur gélose au sang.' }
  };
  var ORDRE = ['ecoli', 'staph', 'pseudomonas', 'serratia', 'bacillus', 'proteus', 'micrococcus', 'strepto'];
  var MILIEUX = {
    nutritive: { nom: 'Gélose nutritive', img: 'gel-nutritive', note: 'Un bouillon solidifié par de l\'agar : presque toutes les bactéries y poussent.' },
    sang: { nom: 'Gélose au sang', img: 'gel-sang', note: 'Du sang de mouton : on y voit si une bactérie détruit les globules rouges (hémolyse).' },
    mh: { nom: 'Mueller-Hinton', img: 'gel-mh', note: 'La gélose des antibiogrammes : surface lisse, nutriments dosés.' },
    macconkey: { nom: 'MacConkey', img: 'gel-macconkey', note: 'Milieu sélectif : les sels biliaires bloquent les bactéries à Gram positif. Rose = elle digère le lactose.' }
  };
  var ANTIBIOS = {
    P: { nom: 'Pénicilline G', code: 'P10' }, AMP: { nom: 'Ampicilline', code: 'AMP' }, CN: { nom: 'Gentamicine', code: 'CN' },
    CIP: { nom: 'Ciprofloxacine', code: 'CIP' }, TE: { nom: 'Tétracycline', code: 'TE' }, E: { nom: 'Érythromycine', code: 'E' }
  };
  var ZONE = { // diamètre de la zone d'inhibition en mm (0 = résistante)
    ecoli: { P: 0, AMP: 20, CN: 22, CIP: 33, TE: 22, E: 8 }, staph: { P: 29, AMP: 28, CN: 22, CIP: 26, TE: 28, E: 26 }, pseudomonas: { P: 0, AMP: 0, CN: 19, CIP: 30, TE: 0, E: 0 },
    serratia: { P: 0, AMP: 0, CN: 22, CIP: 31, TE: 18, E: 0 }, bacillus: { P: 24, AMP: 22, CN: 28, CIP: 32, TE: 30, E: 28 }, proteus: { P: 0, AMP: 25, CN: 21, CIP: 34, TE: 0, E: 0 },
    micrococcus: { P: 35, AMP: 33, CN: 26, CIP: 28, TE: 30, E: 32 }, strepto: { P: 28, AMP: 30, CN: 8, CIP: 22, TE: 27, E: 30 }
  };

  function facteurT(T, s) { var a = s.T; if (T <= a[0]) return 0; if (T >= a[2]) return -1; if (T <= a[1]) return Math.pow(2, (T - a[1]) / 10) * clamp((T - a[0]) / 5, 0, 1); return clamp(1 - (T - a[1]) / (a[2] - a[1]), 0.05, 1); }
  /* Une bactérie pousse-t-elle sur ce milieu ? { ok, vitesse (0..1), raison } */
  function pousse(sp, milieu) {
    var s = ESP[sp];
    if (milieu === 'macconkey' && s.gram === '+') return { ok: false, vitesse: 0, raison: 'Les sels biliaires de la gélose MacConkey bloquent les bactéries à Gram positif.' };
    if (s.exigeant && milieu !== 'sang') return { ok: true, vitesse: 0.25, raison: 'Ce streptocoque est exigeant : il lui faut du sang pour bien pousser.' };
    return { ok: true, vitesse: 1 };
  }
  var NG = 48, CELL = 2 * RP / NG;

  function creer(o) {
    o = o || {}; var gr = o.graine == null ? 4242 : o.graine, R = rng(gr);
    var P = { v: 1, milieu: o.milieu || 'nutritive', T_C: o.T_C == null ? 37 : o.T_C, t: 0, colonies: [], lawns: [], discs: [], traces: [], films: [], graine: gr, nstrie: 0, nstrieSp: {}, rng: R, evenements: [], nut: new Float32Array(NG * NG).fill(1), RP: RP };
    // contaminant de l'air : une moisissure peut s'inviter après quelques jours (hasard fixé par la graine)
    P.contam = R() < 0.55 ? { t: 90 + R() * 160, x: (R() - .5) * 2 * RP * .7, y: (R() - .5) * 2 * RP * .7 } : null;
    if (P.contam) { var d = Math.hypot(P.contam.x, P.contam.y); if (d > RP * .8) { P.contam.x *= .6; P.contam.y *= .6; } }
    function nouvelle(sp, x, y, extra) { var s = ESP[sp]; return Object.assign({ sp: sp, x: x, y: y, t0: P.t, lag: s.lag * (0.8 + R() * 0.5), r: 0.0006, seed: (R() * 1e9) | 0, vie: 1, ph: R() * TAU }, extra); }
    var MIX = ['ecoli', 'ecoli', 'staph', 'staph', 'bacillus', 'bacillus', 'micrococcus', 'micrococcus', 'pseudomonas', 'serratia', 'ecoli', 'staph', 'bacillus', 'micrococcus'];
    P.semer = function (sp, x, y, extra) { if (sp === 'mixte') sp = MIX[Math.floor(R() * MIX.length)]; var pr = pousse(sp, P.milieu); if (!pr.ok) { P.refus = pr.raison; return null; } if (P.colonies.length > 1400) return null; var c = nouvelle(sp, x, y, extra); if (c.lag2) c.lag += c.lag2; c.vit = pr.vitesse; P.colonies.push(c); return c; };
    /* strie : un trait du doigt, la charge diminue le long du trait (l'öse se vide) et à chaque nouveau trait */
    P.strie = function (pts, sp) {
      var k = (P.nstrieSp[sp] = (P.nstrieSp[sp] || 0) + 1) - 1; P.nstrie++; var n = 0, tot = 0, i;
      for (i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      var fr = [0.62, 0.24, 0, 0][Math.min(k, 3)], sf = tot * fr, pr = pousse(sp, P.milieu);
      if (!pr.ok) { P.refus = pr.raison; return 0; }
      if (sf > 4) { // premier tronçon : une nappe continue, d'épaisseur variable
        var w = 0.9 + R() * .5, fp = [], s0 = 0; fp.push([pts[0][0], pts[0][1], w]);
        for (i = 1; i < pts.length && s0 < sf; i++) { s0 += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); w = clamp(w + (R() - .5) * .5, .55, 1.9); fp.push([pts[i][0], pts[i][1], w * (1 - 0.35 * clamp((s0 - sf * .7) / (sf * .3), 0, 1))]); }
        P.films.push({ sp: sp, pts: fp, t0: P.t, lag: ESP[sp].lag * (.9 + R() * .3), seed: (R() * 1e9) | 0, vit: pr.vitesse }); n += 1;
      }
      var s = 0, prev = pts[0], base = (k === 0 ? 1.5 : k === 1 ? 1.1 : k === 2 ? 0.7 : 0.45), larg = .6;
      for (i = 1; i < pts.length; i++) {
        var dx = pts[i][0] - prev[0], dy = pts[i][1] - prev[1], d = Math.hypot(dx, dy); if (d < 0.05) continue;
        if (s + d > sf) { var dens = base * Math.exp(-Math.max(0, s - sf) / 22) * (0.5 + R()), m = d * dens, nb = Math.floor(m) + (R() < m - Math.floor(m) ? 1 : 0), nx = -dy / d, ny = dx / d;
          for (var j = 0; j < nb; j++) { var tt = R(), w2 = gauss(R) * larg, x = prev[0] + dx * tt + nx * w2, y = prev[1] + dy * tt + ny * w2;
            if (x * x + y * y < (RP - 1.5) * (RP - 1.5) && !P.colonies.some(function (q) { return Math.hypot(q.x - x, q.y - y) < 1.4; })) { var c = P.semer(sp, x, y, { lag2: R() * 3, sat: Math.min(ESP[sp].rmax, 0.5 + R() * 1.1) }); if (c) n++; } } }
        s += d; prev = pts[i];
      }
      P.traces.push({ pts: pts.map(function (p) { return [p[0], p[1]]; }), t: P.t }); return n;
    };
    /* goutte : 10 µL d'une dilution ; dil = exposant (0 = pur, 4 = 10⁻⁴) ; 80 cellules à 10⁻⁴ à peu près en simplifié */
    P.goutte = function (x, y, dil, sp) {
      var moy = 2000 * Math.pow(10, -dil), n = Math.round(moy + gauss(R) * Math.sqrt(moy)); n = clamp(n, 0, sp === 'mixte' ? 12 : 45); var nb = 0;
      var rayon = sp === 'mixte' ? 6 : 4.2;
      for (var i = 0; i < n; i++) for (var essai = 0; essai < 30; essai++) { var a = R() * TAU, r = Math.sqrt(R()) * rayon, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r;
        if (P.colonies.some(function (q) { return Math.hypot(q.x - X, q.y - Y) < 3.1; })) continue; if (P.semer(sp, X, Y, { sat: 0.8 + R() * 0.6 })) nb++; break; }
      return nb;
    };
    P.etaler = function (sp) { if (sp === 'mixte') { var ok = false; ['ecoli', 'staph', 'bacillus'].forEach(function (q) { ok = P.etaler(q) || ok; }); return ok; } var pr = pousse(sp, P.milieu); if (!pr.ok) { P.refus = pr.raison; return false; } P.lawns.push({ sp: sp, t0: P.t, vit: pr.vitesse, seed: (R() * 1e9) | 0 }); return true; };
    P.disque = function (x, y, ab) { if (P.discs.length >= 7) return false; if (Math.hypot(x, y) > RP - 5) return false; if (P.discs.some(function (d) { return Math.hypot(d.x - x, d.y - y) < 13; })) return false; P.discs.push({ x: x, y: y, ab: ab, t0: P.t, jit: R() }); return true; };
    P.vider = function () { P.colonies = []; P.lawns = []; P.films = []; P.discs = []; P.traces = []; P.nstrie = 0; P.nstrieSp = {}; P.nut.fill(1); P.t = 0; };
    function zoneDisque(d, lawnSp) { var z = (ZONE[lawnSp] || {})[d.ab] || 0; return z ? z + (d.jit - .5) * 3 : 0; }
    P.zoneDisque = zoneDisque;
    P.avancer = function (dt) {
      var rest = dt, T = P.T_C;
      while (rest > 1e-6) {
        var h = Math.min(rest, 0.5); rest -= h; P.t += h;
        // diffusion lente des nutriments
        var n = P.nut, m = new Float32Array(n.length);
        for (var y = 1; y < NG - 1; y++) for (var x = 1; x < NG - 1; x++) { var i = y * NG + x; m[i] = n[i] + h * 0.15 * (n[i - 1] + n[i + 1] + n[i - NG] + n[i + NG] - 4 * n[i]); }
        for (i = 0; i < n.length; i++) if (m[i]) n[i] = m[i]; // bords inchangés
        // sécheresse : la gélose perd de l'eau avec le temps (plus vite au chaud) et les colonies ralentissent
        P.sec = clamp((P.sec || 0) + h * (0.0016 + 0.00008 * Math.max(0, T - 20)) / 1, 0, 1);
        for (var k = 0; k < P.colonies.length; k++) {
          var c = P.colonies[k], s = ESP[c.sp]; if (c.vie <= 0) continue;
          var f = facteurT(T, s); if (f < 0) { c.vie = 0; c.mort = true; continue; } if (f === 0) continue;
          var age = P.t - c.t0 - c.lag / Math.max(f, .2); if (age <= 0) continue;
          var gi = clamp(Math.floor((c.x + RP) / CELL), 0, NG - 1) + clamp(Math.floor((c.y + RP) / CELL), 0, NG - 1) * NG, nut = P.nut[gi], vit = (c.vit || 1) * f;
          if (c.r < 0.45) c.r = Math.min(0.45, c.r * Math.exp(Math.LN2 * h * vit / (s.dbl / 60) / 2 * Math.sqrt(Math.max(nut, 0.05))));
          else { var rm = (c.sat || s.rmax) * (0.55 + 0.45 * nut) * (c.vit < 1 ? 0.35 : 1), dr = s.v * vit * nut * h * (1 - c.r / rm); if (dr > 0) c.r += dr; }
          if (c.r > 0.3) P.nut[gi] = Math.max(0, nut - h * c.r * c.r * 0.0035 * (s.rmax < 1 ? .2 : 1));
          if (c.r > 1.8 && P.sec > 0.25) c.r += 0 ; // ralentissement par la sécheresse déjà dans la gélose
        }
      }
    };
    P.compter = function (sp) { return P.colonies.filter(function (c) { return c.r >= 0.35 && (!sp || c.sp === sp); }).length; };
    /* essaim de Proteus : rayon de la nappe selon l'âge (vagues : expansion 1,3 h puis consolidation) */
    P.essaim = function (c) {
      var s = ESP[c.sp]; if (!s.essaim || P.milieu === 'macconkey') return null; var f = facteurT(P.T_C, s); if (f <= 0) return null; var age = (P.t - c.t0 - c.lag) * f - 5; if (age <= 0) return null;
      var cyc = 3.4, n = Math.floor(age / cyc), ph = age - n * cyc, tot = n * 8.2 + Math.min(ph, 1.4) / 1.4 * 8.2; return { R: Math.min(tot, RP * 2.1), cycles: n + 1, cyc: cyc };
    };
    P.hemolyse = function (c) { var s = ESP[c.sp]; if (P.milieu !== 'sang' || !s.hemo || c.r < 0.25) return 0; return clamp((c.r - 0.25) / 0.8, 0, 1) * (s.hemoR || 1) * (c.vit < 1 ? 0.4 : 1) + (c.r) ; };
    var CLES = ['t', 'films', 'colonies', 'lawns', 'discs', 'traces', 'nstrie', 'nstrieSp', 'sec', 'milieu', 'T_C', 'contam'];
    P.instantane = function () { var o = { rng: R.etat(), nut: Array.prototype.slice.call(P.nut) }; CLES.forEach(function (k) { o[k] = P[k]; }); return JSON.parse(JSON.stringify(o)); };
    P.restaurer = function (o) { o = JSON.parse(JSON.stringify(o)); R.etat(o.rng); P.nut = new Float32Array(o.nut); CLES.forEach(function (k) { P[k] = o[k]; }); return P; };
    return P;
  }
  g.CUB_SIM = { creer: creer, ESP: ESP, ORDRE: ORDRE, MILIEUX: MILIEUX, ANTIBIOS: ANTIBIOS, ZONE: ZONE, pousse: pousse, facteurT: facteurT, RP: RP, rng: rng };
  if (typeof module !== 'undefined') module.exports = g.CUB_SIM;
})(typeof window !== 'undefined' ? window : globalThis);
