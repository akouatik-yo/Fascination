/* L'Orchestre impossible · La Rouleuse de billes.
   Des billes d'acier dévalent un panneau que l'on garnit soi-même ; une vis d'Archimède les remonte ; un bec les lâche en mesure.
   Entrées → événements JSON → jouer(evt) → mondes (un pour le direct, un par chaise) → chocs datés → son et dessin.
   Le monde avance à pas fixe (1/240 s) et ne dépend que de son état et de ses événements : même photo + mêmes gestes = mêmes chocs. */
(function () {
  'use strict';
  const LU = (window.LU = window.LU || {}); LU.instruments = LU.instruments || [];
  const born = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t, r3 = (x) => Math.round(x * 1000) / 1000, PI = Math.PI;

  /* ================================================================ 1. le monde (aucune dépendance : les parcours sont calculés sous Node avec ce même code) */
  const HZ = 240, H = 1 / HZ, R = .085, G = 4.6, MUR = 3.44, VIS_X = 3.86, PAS_VIS = .46, TOUR = 168, Y_HAUT = 4.42, BEC_Y = 4.14, TPS = 124;   // TPS : ticks par temps (0,53 s)
  const yGoul = (x) => .27 + (MUR - x) * .034, yRail = (x) => BEC_Y + .02 + Math.max(0, x) * ((Y_HAUT - BEC_Y - .02) / VIS_X);
  /* chaque sorte de pièce : e = rebond, h = demi-épaisseur, n = étendue des notes (degrés d'une gamme de sept notes), l(n) = longueur ou rayon */
  const SORTES = {
    acier: { e: .67, h: .036, n0: 9, n1: 22, l: (n) => .53 - (n - 9) * .014, nom: 'Lame d’acier' },
    bois: { e: .67, h: .036, n0: 0, n1: 14, l: (n) => .57 - n * .013, nom: 'Lame de bois' },
    cloche: { e: .66, h: 0, n0: 5, n1: 18, l: (n) => .30 - (n - 5) * .0085, rond: 1, nom: 'Cloche' },
    corde: { e: 1, h: 0, n0: 0, n1: 16, l: (n) => 1.55 - n * .052, nom: 'Corde' },
    peau: { e: 1.0, h: .05, n0: 0, n1: 0, l: () => .62, nom: 'Tambour' },
    rail: { e: .22, h: .03, n0: 0, n1: 0, l: () => 1.2, libre: 1, nom: 'Rail' },
  };
  const longueur = (p) => (SORTES[p.t].libre ? p.l || 1.2 : SORTES[p.t].l(p.n));
  function preparerPiece(p) { const S = SORTES[p.t], l = longueur(p); p.S = S; p.L = l; p.c = Math.cos(p.a || 0); p.s = Math.sin(p.a || 0); p.rayon = S.rond ? l : S.h; return p; }

  class Monde {
    constructor(e) { this.k = 0; this.px = 0; this.py = 0; this.marche = 1; this.ecart = 4; this.motif = [-1, 1]; this.pieces = []; this.billes = []; this.chocs = []; this.nid = 1; if (e) this.poser(e); }
    poser(e) {
      this.k = e.k || 0; this.px = e.px || 0; this.py = e.py || 0; this.marche = e.marche == null ? 1 : e.marche; this.ecart = e.ecart || 4; this.motif = (e.motif || [-1, 1]).slice(); this.nom = e.nom || '';
      this.pieces = (e.pieces || []).map((p) => preparerPiece({ id: p.id || this.nid++, t: p.t, x: p.x, y: p.y, a: p.a || 0, n: p.n || 0, l: p.l || 0, e: p.e || 0 })); this.nid = Math.max(this.nid, ...this.pieces.map((p) => p.id + 1), 1);
      if (Array.isArray(e.billes)) this.billes = e.billes.map((b) => Object.assign(this.bille(), b)); else { this.billes = []; const n = e.nb || 10; for (let i = 0; i < n; i++) { const b = this.bille(); b.m = 5; b.x = i * R * 2.04; b.y = yRail(b.x); this.billes.push(b); } }
      return this;
    }
    bille() { return { m: 0, x: 0, y: 0, vx: 0, vy: 0, s: 0, r: 0, f: 0, fant: 0, lent: 0, d: null }; }
    photo() { return { k: this.k, px: this.px, py: this.py, marche: this.marche, ecart: this.ecart, motif: this.motif, nom: this.nom, pieces: this.pieces.map((p) => ({ id: p.id, t: p.t, x: p.x, y: p.y, a: p.a, n: p.n, l: p.l, e: p.e })), billes: this.billes.map((b) => ({ m: b.m, x: b.x, y: b.y, vx: b.vx, vy: b.vy, s: b.s, r: b.r, f: b.f, fant: b.fant, lent: b.lent, d: b.d })) }; }
    piece(id) { return this.pieces.find((p) => p.id === id); }
    dire(o) { o.k = this.k; this.chocs.push(o); }
    /** un choc entre la bille et la pièce, s'il a lieu : change la bille, renvoie la vitesse d'impact ou 0 */
    toucher(b, p, gx, gy) {
      const dx = b.x - p.x, dy = b.y - p.y, D = R + p.rayon;
      let qx, qy, u = .5;
      if (p.S.rond) { qx = dx; qy = dy; if (qx * qx + qy * qy > D * D) return 0; }
      else { const L = p.L / 2; let w = dx * p.c + dy * p.s; if (w < -L - D || w > L + D) return 0; w = w < -L ? -L : w > L ? L : w; qx = dx - w * p.c; qy = dy - w * p.s; if (qx * qx + qy * qy > D * D) return 0; u = w / p.L + .5; }
      const d = Math.sqrt(qx * qx + qy * qy) || 1e-6, nx = qx / d, ny = qy / d, vn = b.vx * nx + b.vy * ny; b.x += nx * (D - d); b.y += ny * (D - d);
      if (vn >= 0) return 0; const tx = -ny, ty = nx; let vt = b.vx * tx + b.vy * ty, e = p.e || p.S.e; if (!p.S.rond) { const q = Math.max(0, Math.abs(2 * u - 1) - .6); e *= 1 - 1.1 * q * q; };
      let w = 0; if (-vn < .20) { e = 0; const gt = gx * tx + gy * ty; vt -= gt * H * (2 / 7); vt *= 1 - .16 * H; b.r = Math.min(1, Math.abs(vt) / 2.6); b.f = p.id; } else { w = -vn; vt *= .985; }
      b.vx = tx * vt - nx * vn * e; b.vy = ty * vt - ny * vn * e; if (w) this.dire({ t: 'p', id: p.id, v: w, u, x: b.x - nx * R, y: b.y - ny * R }); return w;
    }
    /** corde traversée entre deux instants : pincée, la bille à peine freinée */
    traverser(b, p, ax, ay) {
      const d0 = (ax - p.x) * -p.s + (ay - p.y) * p.c, d1 = (b.x - p.x) * -p.s + (b.y - p.y) * p.c; if (d0 * d1 > 0 || d0 === d1) return 0; const w = (b.x - p.x) * p.c + (b.y - p.y) * p.s; if (Math.abs(w) > p.L / 2) return 0;
      const vn = b.vx * -p.s + b.vy * p.c; b.vx -= -p.s * vn * .06; b.vy -= p.c * vn * .06; this.dire({ t: 'p', id: p.id, v: Math.abs(vn), u: w / p.L + .5, x: b.x, y: b.y }); return Math.abs(vn);
    }
    pas() {
      this.k++; const gx = G * Math.sin(this.px * .34), gy = -G * Math.cos(this.px * .34) * (1 + .4 * this.py), B = this.billes, P = this.pieces, k = this.k;
      /* le bec : à chaque « écart » de temps, exactement, il lâche la première bille ; toujours le même départ, donc toujours la même musique */
      const inter = this.ecart * TPS; if (this.marche && k % inter === 0) { const b = B.find((q) => q.m === 5 && q.x < .004), dir = this.motif[(k / inter) % this.motif.length]; if (b && dir) { b.m = 0; b.x = 0; b.y = BEC_Y; b.vx = dir * .95; b.vy = 0; b.r = 0; this.dire({ t: 'bec', dir }); } }
      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (b.m === 0) {
          b.r *= .95; b.vx += gx * H; b.vy += gy * H; const v2 = b.vx * b.vx + b.vy * b.vy; if (v2 > 49) { const q = 7 / Math.sqrt(v2); b.vx *= q; b.vy *= q; } const ax = b.x, ay = b.y; b.x += b.vx * H; b.y += b.vy * H;
          if (b.fant > 0) b.fant--; else for (let j = 0; j < P.length; j++) { const p = P[j]; if (p.t === 'corde') this.traverser(b, p, ax, ay); else this.toucher(b, p, gx, gy); }
          if (b.x < -MUR + R) { b.x = -MUR + R; if (b.vx < -.3) this.dire({ t: 'mur', v: -b.vx, x: -MUR, y: b.y }); b.vx = Math.abs(b.vx) * .55; } else if (b.x > MUR - R) { b.x = MUR - R; if (b.vx > .3) this.dire({ t: 'mur', v: b.vx, x: MUR, y: b.y }); b.vx = -Math.abs(b.vx) * .55; }
          if (b.y > Y_HAUT - .1) { b.y = Y_HAUT - .1; b.vy = -Math.abs(b.vy) * .5; }
          if (v2 < .006) { if (++b.lent > 500) { b.lent = 0; b.fant = 150; } } else b.lent = 0;   // une bille coincée finit toujours par passer
          if (b.y < yGoul(b.x) + R) { this.dire({ t: 'goul', v: Math.abs(b.vy), x: b.x, y: b.y }); b.m = 1; b.vx = born(b.vx * .5, -.8, 1.3); b.vy = 0; b.fant = 0; }
        } else if (b.m === 1) {
          const cible = 1.25 + this.px * .7; b.vx += (Math.max(.55, cible) - b.vx) * 1.1 * H; b.x += b.vx * H; if (b.x < -MUR + R) { b.x = -MUR + R; b.vx = Math.abs(b.vx); }
          for (let j = 0; j < B.length; j++) { const q = B[j]; if (q !== b && (q.m === 1 || q.m === 2) && q.x > b.x && q.x - b.x < 2 * R) { b.x = q.x - 2 * R; b.vx = Math.min(b.vx, q.vx); } }
          b.y = yGoul(b.x) + R; b.r = Math.min(1, Math.abs(b.vx) / 2.4); if (b.x >= VIS_X - .02) { b.x = VIS_X; b.m = 2; b.vx = 0; b.r = 0; }
        } else if (b.m === 2) { b.y = yGoul(MUR) + R; if (this.marche && k % TOUR === 0) { b.m = 3; b.s = b.y; } }
        else if (b.m === 3) { if (this.marche) b.s += PAS_VIS / TOUR; b.x = VIS_X; b.y = b.s; if (b.s >= Y_HAUT) { b.m = 4; b.vx = -.3; b.y = yRail(b.x); this.dire({ t: 'haut', x: b.x, y: b.y }); } }
        else if (b.m === 4 || b.m === 5) {
          b.vx -= .55 * H; if (b.vx < -1.5) b.vx = -1.5; b.x += b.vx * H; let lim = 0; for (let j = 0; j < B.length; j++) { const q = B[j]; if (q !== b && (q.m === 4 || q.m === 5) && (q.x < b.x || (q.x === b.x && j < i))) lim = Math.max(lim, q.x + 2 * R); }
          if (b.x <= lim) { if (b.vx < -.35 && b.m === 4) this.dire({ t: 'file', v: -b.vx, x: b.x, y: b.y }); b.x = lim; b.vx = 0; b.m = 5; b.r = 0; } else b.r = Math.min(1, -b.vx / 2.2); b.y = yRail(b.x);
        }
      }
      for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.m !== 0 && a.m !== 6) continue; for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (b.m !== 0 && b.m !== 6 || a.m === 6 && b.m === 6) continue; const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 > 4 * R * R || d2 < 1e-12) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, c = (2 * R - d) / 2; a.x -= nx * c; a.y -= ny * c; b.x += nx * c; b.y += ny * c; if (rel < 0) { const q = rel * .95; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q; if (rel < -.12) this.dire({ t: 'bb', v: -rel, x: a.x + nx * R, y: a.y + ny * R }); } } }
    }
  }
  const MOTEUR = { Monde, SORTES, preparerPiece, longueur, HZ, R, G, MUR, TPS, BEC_Y, Y_HAUT, VIS_X, PAS_VIS, TOUR, yGoul, yRail };

  /* ================================================================ les parcours, calculés par le moteur lui-même : chaque pièce est posée là où la bille passera au bon moment (outils : L5/solveur) */
  const LETTRE = { a: 'acier', b: 'bois', c: 'cloche', k: 'corde', r: 'rail', p: 'peau' }, lire = (L) => L.map((q) => ({ t: LETTRE[q[0]], n: q[1], x: q[2], y: q[3], a: q[4], e: q[5], l: q[6] })), miroir = (L, f) => L.map((q) => { const z = [f && f[q[0]] ? f[q[0]][0] : q[0], q[1] + (f && f[q[0]] ? f[q[0]][1] : 0), -q[2], q[3], -q[4], q[5], q[6]]; return z; });
  const CANON = [['b',7,0.350346072518726,3.419827719168951,-0.137106984191815,0.58,0],['b',8,1.181757581049421,3.351780326413105,0.103701145286315,0.58,0],['b',9,1.792733896060603,3.222531849635262,0.096640098908135,0.5,0],['b',7,2.454201659699565,3.124181062189209,0.509311867110085,0.5,0],['b',9,2.05465137899801,2.836781049592987,0.251151137982893,0.86,0],['b',10,1.474559771725982,2.74637028706459,0.086794124509481,0.76,0],['b',11,1.003009114381873,2.571817708028949,-0.251590657448435,0.86,0],['b',11,0.472505208085694,1.877411131420879,-0.605096972925324,0.42,0],['b',12,1.027593952029162,1.71680252208065,0.010522273673548,0.34,0],['b',11,1.544703407507957,1.657075477976838,-0.099716510332674,0.67,0],['b',10,1.906005896067475,1.553478872593399,0.141561246635418,0.42,0],['b',9,2.353259090416357,1.56421801076692,0.460401641481933,0.34,0],['b',7,3.024660584442358,1.515443309948778,0.617907524090356,0.5,0],['c',14,2.612906657928992,0.974539704236073,0,0.67,0],['c',11,2.099656407819258,0.83024235179649,0,0.76,0],['c',14,1.318143269908723,0.775549678615961,0,0.42,0]];
  const PROM_G = [['a',16,0.437089676559905,3.403348815633482,-0.034272353518572,0.42,0],['a',18,0.938810354305983,3.295830311955482,-0.271667660848546,0.42,0],['a',19,1.427040061408323,3.122608029621296,-0.36579490619974,0.34,0],['a',21,1.844165015755253,2.927137499333366,0.284101231678278,0.5,0],['a',19,2.531498420384438,2.994466925250155,0.655388897697276,0.5,0],['a',18,2.327777556627951,2.727446205060311,0.521071964226175,0.34,0],['a',16,1.983678512269825,2.471328811502125,0.117182368384281,0.34,0],['a',18,1.562324051877965,2.344796795770482,-0.374832057899051,0.34,0],['a',14,0.994209414079675,2.231492842990439,-0.543605778465813,0.34,0],['c',16,1.402119815070771,1.57520135374546,0,0.86,0],['c',14,1.983269425213696,0.897250412258508,0,0.34,0]];
  const PROM_D = [['b',7,0.568023703971378,3.392605978983888,-0.106912274431149,0.34,0],['b',11,1.092016662966753,3.102764250458911,0.189928115815482,0.34,0],['b',9,1.403676786986395,2.931501683452,-0.107071385432676,0.42,0],['b',12,2.024893355492543,2.569061561493257,0.028056089113854,0.42,0],['b',11,2.62690230098306,2.445439112847855,0.538275855781705,0.42,0],['b',7,2.357185030943193,2.095745977098726,0.218633350526618,0.58,0],['b',4,1.88624702006033,1.851023984956456,0.048596063921719,0.5,0],['c',11,0.979513630513294,1.473840791592529,0,0.58,0],['c',14,1.940689715803055,1.346722378171052,0,0.34,0]];
  const PLUIE_G = [['a',14,0.568490923447736,3.404561888395732,0.039632985844033,0.67,0],['r',0,1.296452990286763,3.609350716112206,-0.079388144942717,0,1.0422200213990251],['k',9,2.431629528662868,3.127863197994576,0.554094767126152,0,0],['k',11,2.297106063887246,2.711417828971202,0.041642099187693,0,0],['k',14,2.629190284150871,2.319621641546277,-0.090223553265858,0,0],['a',16,2.79810260514346,1.249952480621332,0.373029966878586,0.42,0],['a',18,2.132208383099662,1.367536934727476,0.100883116598669,0.42,0],['a',16,1.647728200768921,1.253327572890468,0.091471814140208,0.76,0],['c',14,1.191548732710376,1.064636165358826,0,0.86,0],['c',11,0.40376491394791,0.771746873381366,0,0.34,0]];
  const PLUIE_D = [['a',11,0.364909436116108,3.42089567817498,-0.164968582719439,0.58,0],['k',7,0.763624513162393,3.393392646739734,1.138694696400367,0,0],['k',9,0.944506806801149,3.364482690390174,1.086690915717038,0,0],['k',12,1.401237739130902,3.550712807895558,0.503504949295208,0,0],['a',14,1.539382293626306,2.877216725665065,0.010301650737836,0.34,0],['a',16,2.342999058518235,2.754360303803487,0.61639667434476,0.42,0],['r',0,1.692896533922149,2.412627700447162,0.130874537166097,0,1.0102336372947305],['c',18,0.567503262188409,1.551060272086788,0,0.67,0],['c',16,1.818050571103707,1.297680807821433,0,0.34,0]];
  const PARCOURS = [
    { nom: 'La promenade', dit: 'La promenade : l’acier raconte, le bois écoute et répond.', ecart: 4, motif: [-1, 1], nb: 11, pieces: () => lire(PROM_D.concat(miroir(PROM_G))) },
    { nom: 'Le canon', dit: 'Un canon : le bois répète, une octave plus bas, ce que l’acier vient de dire. Tu le connais.', ecart: 4, motif: [-1, 1], nb: 14, pieces: () => lire(CANON.concat(miroir(CANON, { b: ['a', 7] }))) },
    { nom: 'La pluie', dit: 'La pluie : des rails, des cordes effleurées, et les cloches en bas.', ecart: 4, motif: [-1, 1], nb: 11, pieces: () => lire(PLUIE_D.concat(miroir(PLUIE_G))) },
  ];

  /* ================================================================ 2. l'instrument */
  LU.rouleuse = MOTEUR; const T3 = window.THREE, A = LU.atelier; if (!T3 || !A || typeof document === 'undefined') return;
  const ZB = .27, OX = .02, OY = -2.2, PIV = [.33, 2.2], X0 = -3.56, X1 = 4.22, YB = -.02, YH = 4.70, ID = 'rouleuse', CIEL = 'atelier';
  const TEINTES = [0xe0354c, 0xf07a28, 0xf0bf30, 0x43b863, 0x25b0bd, 0x4a74ea, 0xa552d8];
  const HEPTA = { mineure: 'mineure', pentamineure: 'mineure', hirajoshi: 'mineure', dorienne: 'dorienne' };
  /** sept notes par octave, qui contiennent toujours la gamme commune : 0 = tonique grave (147 Hz en ré) */
  function hauteur(n) { const g = LU.gamme, p = g.nom === 'tons' ? [0, 2, 4, 6, 8, 10, 10] : ((g.NOMS && g.NOMS[HEPTA[g.nom] || 'majeure']) || { pas: [0, 2, 4, 5, 7, 9, 11] }).pas, o = Math.floor(n / 7); return 440 * Math.pow(2, (48 + g.tonique + 12 * o + p[n - 7 * o] - 69) / 12); }
  const dansGamme = (n) => { const g = LU.gamme; if (g.libre || !g.rang) return true; const f = hauteur(n); return Math.abs(Math.log2(g.degre(g.rang(f)) / f)) < .01; };
  const CASES = ['acier', 'bois', 'cloche', 'corde', 'rail', 'peau', 'bille'], NOTE0 = { acier: 14, bois: 7, cloche: 14, corde: 7, rail: 0, peau: 0 };

  function creer(ctx) {
    const sc = ctx.scene, cam = ctx.camera, M = A.matieres, F = A.formes, V3 = T3.Vector3;
    const lum = A.lumieres(ctx, CIEL, { ombre: 5.4, cible: [0, .2, 0] }); lum.cle.shadow.autoUpdate = false; sc.environmentIntensity = .95; lum.cle.intensity = 1.9; lum.cle.color.set(0xffd9a6); lum.cle.position.set(-3.4, 6.6, 6.4); lum.contre.color.set(0x86aaff); lum.contre.intensity = 2.6; lum.contre.position.set(3.2, 5, -4.5);
    const decor = A.decor(ctx, CIEL, { zoom: 1.0, x: .5, y: .5, flou: .9, lumiere: .92, ombre: .28 }), pous = A.poussiere(22, [-6, -2.2, -3, 6, 3.6, 1.8], 0xffd9a0, 44); sc.add(pous.points);
    const pivot = new T3.Group(), O = new T3.Group(), fixe = new T3.Group(); pivot.position.set(PIV[0] - OX, PIV[1] + OY, 0); O.position.set(-PIV[0], -PIV[1], 0); pivot.add(O); fixe.position.set(-OX, OY, 0); sc.add(pivot, fixe);
    const om = (m, r) => { m.castShadow = true; m.receiveShadow = r !== false; return m; }, aj = (p, g, m, r) => { const q = om(new T3.Mesh(g, m), r); p.add(q); return q; };
    const laiton = M.laiton({ patine: .26 }), or = M.or({ patine: .12 }), acier = M.acier(), noyer = M.noyer({ fil: 'x', ech: .62, teinte: 0xe0b094, rugosite: .62, relief: .6 }), noyerY = M.noyer({ fil: 'y', ech: .62, teinte: 0xe0b094, rugosite: .62, relief: .6 }), sombre = M.noyer({ fil: 'x', ech: .7, teinte: 0x7a5a48, rugosite: .5 });
    const cyl = (r, l, n) => new T3.CylinderGeometry(r, r, l, n || 14), COUCHE = [PI / 2, 0, 0], enZ = (g, x, y, z) => F.pose(g, [x, y, z], COUCHE), boite = (l, h, p) => new T3.BoxGeometry(l, h, p);

    /* ---------------------------------------------------------------- le panneau : émail bleu nuit, gravures d'or */
    const LP = X1 - X0, HP = YH - YB, CX = (X0 + X1) / 2, CY = (YB + YH) / 2;
    function graver() {
      const L = 2048, Hh = Math.round(L * HP / LP), c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = d.width = L; c.height = d.height = Hh; const g = c.getContext('2d'), m = d.getContext('2d'), e = L / LP, X = (x) => (x - X0) * e, Y = (y) => (YH - y) * e, C0 = 2.35;
      const deg = g.createRadialGradient(X(0), Y(2.6), 60, X(0), Y(2.2), L * .62); deg.addColorStop(0, '#1f3f86'); deg.addColorStop(.45, '#132a64'); deg.addColorStop(1, '#081233'); g.fillStyle = deg; g.fillRect(0, 0, L, Hh); m.fillStyle = 'rgb(0,52,0)'; m.fillRect(0, 0, L, Hh);   // vert = rugosité, bleu = métal
      let s = 77; const h = () => (s = (s * 16807) % 2147483647) / 2147483647, deux = (f, a) => { for (const [k, q] of [[g, 'rgba(232,186,104,' + a + ')'], [m, 'rgba(0,84,235,' + a + ')']]) { k.strokeStyle = k.fillStyle = q; f(k); } };
      for (let i = 0; i < 900; i++) { const x = h() * L, y = h() * Hh, r = .6 + h() * h() * 2.2; g.fillStyle = 'rgba(190,210,255,' + (.08 + h() * .4) + ')'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      const astre = (k, x, y, R0, n) => { k.beginPath(); for (let j = 0; j < n * 2; j++) { const a = j * PI / n, r = j % 2 ? R0 * .3 : R0; k.lineTo(X(x) + Math.cos(a) * r, Y(y) + Math.sin(a) * r); } k.closePath(); k.fill(); }, semis = []; for (let i = 0; i < 46; i++) semis.push([X0 + .2 + h() * (LP - .4), YB + .5 + h() * (HP - .8), 4 + h() * 7]);
      deux((k) => { const pt = (a, r) => [X(Math.cos(a) * r), Y(C0 + Math.sin(a) * r)]; for (const [r, w] of [[.62, 5], [.70, 2], [1.42, 2.4], [1.48, 5], [2.34, 2.4], [3.02, 3], [3.08, 1.6]]) { k.lineWidth = w; k.beginPath(); k.arc(X(0), Y(C0), r * e, 0, 7); k.stroke(); }
        for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * PI; k.lineWidth = i % 8 ? 1.8 : 4; k.beginPath(); k.moveTo(...pt(a, i % 8 ? 2.96 : 2.84)); k.lineTo(...pt(a, 3.02)); k.stroke(); }
        for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * PI, q = PI / 32; k.beginPath(); k.moveTo(...pt(a, i % 2 ? .98 : 1.3)); k.lineTo(...pt(a - q, .74)); k.lineTo(...pt(a + q, .74)); k.closePath(); if (i % 2) { k.lineWidth = 2; k.stroke(); } else k.fill(); } }, .55);
      deux((k) => { const C = [[[-3.2, 3.9], [-2.7, 4.2], [-2.2, 3.8], [-1.7, 4.1], [-1.5, 3.6]], [[2.0, 3.9], [2.5, 3.6], [3.0, 3.9], [3.1, 3.3]], [[-3.3, 1.0], [-2.9, 1.5], [-2.4, 1.2], [-2.6, .7], [-3.3, 1.0]], [[2.1, .8], [2.7, 1.2], [3.2, .9], [2.9, .55]]];
        for (const q of C) { k.lineWidth = 1.8; k.setLineDash([9, 9]); k.beginPath(); q.forEach((p, i) => (i ? k.lineTo(X(p[0]), Y(p[1])) : k.moveTo(X(p[0]), Y(p[1])))); k.stroke(); k.setLineDash([]); q.forEach((p, i) => astre(k, p[0], p[1], i % 2 ? 11 : 17, 4)); } for (const q of semis) astre(k, q[0], q[1], q[2], 4); k.lineWidth = 5; k.strokeRect(26, 26, L - 52, Hh - 52); k.lineWidth = 2; k.strokeRect(38, 38, L - 76, Hh - 76); }, .7);
      const t = new T3.CanvasTexture(c), n = new T3.CanvasTexture(d); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = n.anisotropy = 4; return [t, n];
    }
    const [tP, tM] = graver(), panneau = new T3.Mesh(new T3.PlaneGeometry(LP, HP), new T3.MeshStandardMaterial({ map: tP, metalnessMap: tM, roughnessMap: tM, metalness: 1, roughness: 1, emissiveMap: tP, emissive: 0xb0b8c8, emissiveIntensity: .42 })); panneau.position.set(CX, CY, 0); panneau.receiveShadow = true; O.add(panneau); aj(O, F.pose(boite(LP + .1, HP + .1, .12), [CX, CY, -.07]), sombre);

    /* le cadre de noyer, coins et filets de laiton */
    { const c = .25, z = .15, ep = .62, zf = z + ep / 2, f = [], filet = (x, y, l, v) => F.pose(boite(v ? .018 : l, v ? l : .018, .018), [x, y, zf + .001]);
      aj(O, F.fusion([F.pose(F.pave(LP + 2 * c, c, ep, .05), [CX, YH + c / 2, z]), F.pose(F.pave(LP + 2 * c, c, ep, .05), [CX, YB - c / 2, z])]), noyer); aj(O, F.fusion([F.pose(F.pave(c, HP + .01, ep, .05), [X0 - c / 2, CY, z]), F.pose(F.pave(c, HP + .01, ep, .05), [X1 + c / 2, CY, z]), F.pose(boite(.05, HP - .6, .34), [-MUR - .05, CY + .05, .17]), F.pose(boite(.05, 3.55, .34), [MUR + .05, 2.42, .17])]), noyerY);
      for (const [x, y] of [[X0, YB], [X1, YB], [X0, YH], [X1, YH]]) { const sx = x < 0 ? -1 : 1, sy = y < 1 ? -1 : 1, px = x + sx * (c + .012), py = y + sy * (c + .012), G0 = F.extrusion([[0, 0], [.62, 0], [.56, .10], [.30, .15], [.19, .19], [.15, .30], [.10, .56], [0, .62]], { ep: .035, biseau: .012 }); f.push(F.pose(G0, [px, py, zf + .006], [0, 0, sx > 0 ? (sy > 0 ? PI : PI / 2) : (sy > 0 ? -PI / 2 : 0)])); for (const q of [[.10, .10], [.42, .06], [.06, .42]]) f.push(enZ(F.piece('clou', .028), px - sx * q[0], py - sy * q[1], zf + .024)); }
      f.push(filet(CX, YH + c * .4, LP - .75), filet(CX, YB - c * .4, LP - .75), filet(X0 - c * .4, CY, HP - .75, 1), filet(X1 + c * .4, CY, HP - .75, 1)); aj(O, F.fusion(f), or); }

    /* ---------------------------------------------------------------- goulotte, rail du haut, bec */
    { const a = Math.atan(.034), x0 = -MUR - .02, x1 = VIS_X + .2, xm = (x0 + x1) / 2, l = (x1 - x0) / Math.cos(a), y = yGoul(xm); aj(O, F.fusion([F.pose(boite(l, .06, .40), [xm, y - .032, .22], [0, 0, -a]), F.pose(F.pave(l, .13, .04, .015), [xm, y - .02, .435], [0, 0, -a])]), noyer); aj(O, F.pose(boite(l, .012, .05), [xm, y + .05, .437], [0, 0, -a]), or); }
    { const f = [], p = [], x1 = VIS_X + .1, b = R * .72; for (const z of [ZB - .062, ZB + .062]) f.push(F.tube([[x1 + .12, yRail(x1) + .10, z], [x1, yRail(x1) - b, z], [2.6, yRail(2.6) - b, z], [1.2, yRail(1.2) - b, z], [.10, yRail(.1) - b, z], [.0, yRail(0) - b + .02, z], [-.05, yRail(0) - b + .07, z]], .014, { seg: 70, tour: 8, tension: .2 })); for (const x of [.55, 1.35, 2.15, 2.95]) p.push(enZ(cyl(.016, .36), x, yRail(x) - b - .03, .17), enZ(F.piece('bague', .034), x, yRail(x) - b - .03, .02)); aj(O, F.fusion(f), acier); aj(O, F.fusion(p), laiton); }
    const bec = new T3.Group(); bec.position.set(0, BEC_Y - .10, ZB); O.add(bec); aj(bec, F.tour([[.15, .06], [.145, .04], [.105, -.03], [.092, -.10], [.10, -.115], [.112, -.105], [.105, -.08], [.12, -.03], [.162, .045], [.168, .06]], { seg: 32 }), or);
    { const s = new T3.Shape(); for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * PI + PI / 2, r = i % 2 ? .10 : i % 4 ? .15 : i % 8 ? .19 : .25; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } aj(O, F.fusion([F.pose(F.extrusion(s, { ep: .05, biseau: .016 }), [0, YH + .12, .50]), enZ(F.tour([[0, .06], [.05, .052], [.085, .02], [.09, 0], [0, 0]], { seg: 28 }), 0, YH + .12, .52)]), or); }

    /* ---------------------------------------------------------------- la vis d'Archimède dans sa cage de laiton */
    const vis = new T3.Group(), ZV = ZB - .09, yV0 = .12, yV1 = Y_HAUT + .02; vis.position.set(VIS_X, 0, ZV); O.add(vis);
    { const re = .20, n = 24, N = Math.round((yV1 - yV0) / PAS_VIS * n), P = [], I = [], U = []; for (let i = 0; i <= N; i++) { const th = i / n * 2 * PI, y = yV0 + i / n * PAS_VIS; for (const r of [.026, re]) { P.push(Math.sin(th) * r, y + (r === re ? 0 : .035), Math.cos(th) * r); U.push(0, 0); } if (i < N) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = M.or({ patine: .1 }); m.side = T3.DoubleSide; aj(vis, g, m); const bord = []; for (let i = 0; i <= N; i += 2) { const th = i / n * 2 * PI; bord.push([Math.sin(th) * re, yV0 + i / n * PAS_VIS, Math.cos(th) * re]); }
      aj(vis, F.fusion([F.pose(cyl(.028, yV1 - yV0 + .2), [0, (yV0 + yV1) / 2, 0]), F.tube(bord, .015, { seg: N, tour: 6 })]), or);
      const f = []; for (const a of [.75, -.75, 2.3, -2.3]) f.push(F.pose(cyl(.012, yV1 - yV0 + .16, 8), [VIS_X + Math.sin(a) * .262, (yV0 + yV1) / 2, ZV + Math.cos(a) * .262])); for (const y of [yV0 - .03, 1.2, 2.3, 3.4]) f.push(F.pose(new T3.TorusGeometry(.262, .015, 8, 40), [VIS_X, y, ZV], COUCHE)); f.push(F.pose(F.tour([[0, .13], [.03, .12], [.05, .09], [.16, .07], [.28, .03], [.285, 0], [.24, -.02], [0, -.02]], { seg: 36 }), [VIS_X, yV1 + .10, ZV])); aj(O, F.fusion(f), laiton); }

    /* la roue : arrêter, repartir, espacer les billes */
    const roue = new T3.Group(), XR = VIS_X - .06, YR = -.17, RR = .40; roue.position.set(XR, YR, .57); O.add(roue);
    { const s = new T3.Shape(), nd = 28; for (let i = 0; i < nd * 4; i++) { const a = i / (nd * 4) * 2 * PI, r = i % 4 < 2 ? RR : RR - .042; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } for (let q = 0; q < 5; q++) { const h = new T3.Path(), a = q / 5 * 2 * PI; h.absarc(Math.cos(a) * .21, Math.sin(a) * .21, .085, 0, 2 * PI, true); s.holes.push(h); } aj(roue, F.fusion([F.extrusion(s, { ep: .06, biseau: .010, courbes: 8, pas: 2 }), enZ(F.piece('molette', .10), 0, 0, .03), enZ(cyl(.03, .4), 0, 0, -.18)]), or); aj(roue, enZ(F.tour([[0, .20], [.035, .19], [.05, .14], [.045, .07], [.03, .02], [.03, -.03], [0, -.03]], { seg: 20 }), RR * .74, 0, .05), M.noyer({ fil: 'y', ech: 1.4, teinte: 0xb06a4a })); }
    const perles = []; for (let i = 0; i < 8; i++) { const a = PI * (1.0 - i * .143), m = new T3.Mesh(new T3.SphereGeometry(.036, 14, 10), new T3.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xffa030, emissiveIntensity: 0, roughness: .25 })); m.position.set(XR + Math.cos(a) * (RR + .11), YR + Math.sin(a) * (RR + .11), .50); O.add(m); perles.push(m); }

    /* ---------------------------------------------------------------- le bâti et le casier aux pièces */
    { const g = [], b = [], o2 = []; for (const s of [-1, 1]) { const x = s < 0 ? X0 - .16 : X1 + .16; g.push(F.pose(F.extrusion(F.contour([[-.62, -.62], [-.42, -.36], [-.17, .55], [-.15, 1.7], [0, 2.02], [.15, 1.7], [.17, .55], [.42, -.36], [.62, -.62], [.3, -.68], [-.3, -.68]]), { ep: .13, biseau: .03 }), [x + s * .19, -.10, -.16], [0, -PI / 2, 0])); o2.push(F.pose(F.tour([[0, .15], [.07, .145], [.10, .11], [.10, .07], [.16, .05], [.17, .0], [0, 0]], { seg: 30 }), [x + s * .25, 1.6, -.16], [0, 0, -s * PI / 2])); for (const z of [-.55, .25]) b.push(F.pose(F.piece('pied', .14), [x + s * .19, -.86, z])); }
      aj(fixe, F.fusion([...g, F.pose(F.pave(LP + .6, .20, .30, .05), [CX, -.66, -.16])]), noyer); aj(fixe, F.fusion([...b, ...o2]), laiton); }
    const HC = .70, YC = (i) => 4.42 - i * HC, XC = X0 - 1.02, casier = new T3.Group(); casier.position.set(XC, 0, .05); O.add(casier);
    { const l = 1.06, g = [], y1 = YC(0) + HC / 2, y0 = YC(6) - HC / 2, h = y1 - y0; for (const s of [-1, 1]) g.push(F.pose(F.pave(.07, h + .1, .56, .02), [s * l / 2, (y0 + y1) / 2, .1])); for (let i = 0; i <= 7; i++) g.push(F.pose(F.pave(l, .045, .54, .012), [0, y0 + i * HC, .1])); aj(casier, F.fusion(g), noyerY); aj(casier, F.pose(boite(l, h, .03), [0, (y0 + y1) / 2, -.16]), M.cuir({ teinte: 0x7a2436 }));
      aj(casier, F.pose(F.extrusion(F.contour([[-.58, 0], [-.42, .10], [-.17, .13], [0, .26], [.17, .13], [.42, .10], [.58, 0], [0, -.03]]), { ep: .1, biseau: .02 }), [0, y1 + .05, .1]), noyer); aj(casier, F.fusion([enZ(F.piece('clou', .05), 0, y1 + .15, .16), ...CASES.map((_, i) => F.pose(boite(l - .06, .012, .012), [0, YC(i) - HC / 2 + .024, .375]))]), or); }
    const sol = A.solOmbre(18, 9, .55); sol.position.y = OY - .86; sc.add(sol); { const q = A.ombreContact(5.6, 1.1, .8); q.position.set(-.3, OY - .855, .1); sc.add(q); }

    /* ================================================================ les pièces : des réserves d'exemplaires */
    const NM = 72, vide = new T3.Matrix4().makeScale(0, 0, 0), res = (g, m, n) => { const q = new T3.InstancedMesh(g, m, n || NM); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; for (let i = 0; i < q.count; i++) q.setMatrixAt(i, vide); O.add(q); return q; };
    const gLame = F.pave(1, .072, .34, .022), bAc = res(gLame, M.metal(0xaeb6c2, .30, { patine: .12, ech: 1.2 })), bBo = res(gLame, M.noyer({ fil: 'x', ech: .9, teinte: 0xc8784c, rugosite: .5 })), bEm = res(F.pave(1, .040, .022, .008), new T3.MeshStandardMaterial({ roughness: .2, metalness: .1 }), NM);
    const clous = res(F.piece('clou', .027, 14), or, NM * 2), tiges = res(F.fusion([enZ(cyl(.017, .46, 10), 0, 0, .23), enZ(F.piece('bague', .036, 14), 0, 0, .02)]), laiton, NM * 2);
    const bCl = res(F.pose(F.fusion([F.tour([[1, 0], [.995, .05], [.95, .20], [.84, .38], [.66, .53], [.42, .63], [.16, .67], [0, .675]], { seg: 44, doux: true }), F.tour([[1.0, .0], [1.035, .012], [1.04, .04], [1.01, .06], [.97, .06]], { seg: 44 }), F.tour([[.62, .56], [.635, .585], [.60, .60], [.58, .575]], { seg: 40 })]), [0, 0, 0], COUCHE), M.metal(0xe9b45a, .17, { patine: .10, ech: 1.6 })), ecrou = res(enZ(F.tour([[0, .13], [.022, .125], [.034, .10], [.034, .07], [.055, .065], [.06, .03], [.05, .0], [0, 0]], { seg: 18 }), 0, 0, 0), new T3.MeshStandardMaterial({ roughness: .2, metalness: .25 }));
    const chev = res(F.fusion([enZ(cyl(.026, .40, 12), 0, 0, .20), enZ(F.piece('molette', .05, 20), 0, 0, .37), enZ(F.piece('bague', .05, 16), 0, 0, .02)]), or, NM * 2), PLAT = [1, 1, .62];
    const tambour = res(F.pose(F.tour([[0, -.24], [.25, -.24], [.29, -.21], [.31, -.10], [.31, -.01], [0, -.01]], { seg: 36 }), null, null, PLAT), M.noyer({ fil: 'x', ech: 1, teinte: 0xe0705a, rugosite: .35 }), 24), peaux = res(F.pose(F.tour([[0, .048], [.27, .046], [.30, .03], [.30, -.02], [0, -.02]], { seg: 36 }), null, null, PLAT), new T3.MeshStandardMaterial({ color: 0xf6e6c4, roughness: .7 }), 24), cercles = res(F.fusion([.018, -.15].map((y, i) => F.pose(new T3.TorusGeometry(.312, .017 - i * .004, 8, 40), [0, y, 0], COUCHE, [1, .62, 1]))), or, 24);
    const rails = res(F.fusion([-.062, .062].map((z) => F.pose(cyl(.014, 1, 8), [0, .046, z], [0, 0, PI / 2]))), acier, 40), trav = res(F.fusion([enZ(cyl(.011, .15, 8), 0, .034, 0), enZ(cyl(.015, .30, 8), 0, .010, -.12)]), laiton, 160);
    /* les cordes : un fil qui s'ouvre en fuseau quand il vibre */
    const gCo = new T3.CylinderGeometry(1, 1, 1, 6, 24, true), aVib = new T3.InstancedBufferAttribute(new Float32Array(NM * 2), 2); gCo.rotateZ(PI / 2); gCo.setAttribute('aVib', aVib);
    const cordes = res(gCo, new T3.ShaderMaterial({ vertexShader: 'attribute vec2 aVib;varying vec3 vN;varying float vA;void main(){vec3 p=position;float e=cos(p.x*3.14159);p.yz*=.0095;p.y+=aVib.x*e*sin(aVib.y+p.x*2.);vA=aVib.x*e;vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(0.,normal.y,normal.z));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}', fragmentShader: 'varying vec3 vN;varying float vA;void main(){float d=max(0.,dot(normalize(vN),normalize(vec3(-.3,.7,.6))));vec3 c=mix(vec3(.30,.20,.09),vec3(1.,.84,.52),d)+vec3(1.,.8,.5)*pow(d,18.)*1.5+vec3(1.,.7,.3)*vA*9.;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); cordes.castShadow = false;

    /* ---------------------------------------------------------------- les billes : acier poli qui reflète pour de bon le panneau et la salle */
    const NB = 64, cible = new T3.WebGLRenderTarget(640, Math.round(640 * HP / LP), { type: T3.HalfFloatType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter }), camP = new T3.OrthographicCamera(-LP / 2, LP / 2, HP / 2, -HP / 2, .1, 4); camP.position.set(CX, CY, 3.2); O.add(camP);
    const uB = { uCiel: { value: A.ciel(CIEL) }, uPan: { value: cible.texture }, uInv: { value: new T3.Matrix4() }, uBord: { value: new T3.Vector4(X0, YB, LP, HP) } }, gB = new T3.SphereGeometry(R, 32, 22), aT = new T3.InstancedBufferAttribute(new Float32Array(NB * 4), 4); gB.setAttribute('aT', aT);
    const billes = res(gB, new T3.ShaderMaterial({ uniforms: uB, vertexShader: 'attribute vec4 aT;varying vec3 vP,vN;varying vec4 vT;void main(){vT=aT;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vP,vN;varying vec4 vT;uniform sampler2D uPan;uniform mat4 uInv;uniform vec4 uBord;' + A.glsl.ciel + `void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP),Rf=reflect(-V,N);float nv=clamp(dot(N,V),0.,1.);vec3 e=min(ciel(Rf)*1.15,vec3(6.))+vec3(.05,.045,.05);
        vec2 bx=smoothstep(vec2(.30,.24),vec2(.24,.18),abs(vec2(Rf.x+.50,Rf.y-.56)));e+=vec3(3.6,3.0,2.2)*bx.x*bx.y*step(-.3,Rf.z);e+=vec3(2.2,1.4,.7)*smoothstep(.10,.05,length(vec2(Rf.x-.62,Rf.y-.34)))*step(0.,Rf.z);   /* fenêtre et bougies de l'atelier, derrière le joueur */
        e+=vec3(.42,.24,.12)*smoothstep(-.05,-.35,Rf.y)*smoothstep(-.95,-.3,Rf.y);e*=1.-.75*smoothstep(.10,.0,abs(Rf.y-.02))*step(-.1,Rf.z);
        float lune=smoothstep(.62,.30,length(Rf-normalize(vec3(.05,.42,-1.))));e+=vec3(.10,.24,.75)*lune*1.3+vec3(1.4,1.7,2.4)*smoothstep(.16,.10,length(Rf-normalize(vec3(.22,.55,-1.))))*2.;   /* la lune dans la fenêtre ronde */
        vec3 c=e,L=(uInv*vec4(vP,1.)).xyz,D=(uInv*vec4(Rf,0.)).xyz;if(D.z<-.02){float t=(.10-L.z)/D.z;vec2 q=(L.xy+D.xy*t-uBord.xy)/uBord.zw;vec2 b=smoothstep(vec2(0.),vec2(.03),q)*smoothstep(vec2(1.),vec2(.97),q);vec3 p=textureLod(uPan,clamp(q,0.,1.),clamp(log2(1.+max(t,0.)*3.),0.,4.)).rgb;c=mix(e*.7,p*2.4+vec3(.035,.05,.10),b.x*b.y*.9);}
        c*=mix(vec3(.90,.92,.95),vec3(1.),pow(1.-nv,4.));c*=vT.rgb;vec3 Hh=normalize(V+normalize(vec3(-3.4,6.6,6.4)));c+=pow(max(dot(N,Hh),0.),500.)*22.*vT.rgb+pow(max(dot(N,Hh),0.),40.)*.12;c*=.55+.45*smoothstep(-1.,.2,N.y);c+=vT.rgb*vT.a;gl_FragColor=vec4(min(c,vec3(9.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }), NB); billes.castShadow = false;
    const ombres = res(new T3.PlaneGeometry(1, 1), new T3.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){gl_FragColor=vec4(.005,.008,.03,smoothstep(1.,.25,length(v))*.62);}' }), NB); ombres.castShadow = false; ombres.renderOrder = 2;
    const mat = new T3.Matrix4(), qt = new T3.Quaternion(), v3 = new V3(), s3 = new V3(), AX = new V3(0, 0, 1), col = new T3.Color();
    const mettre = (q, i, x, y, z, a, sx, sy, sz) => { qt.setFromAxisAngle(AX, a || 0); mat.compose(v3.set(x, y, z), qt, s3.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)); q.setMatrixAt(i, mat); };
    const NE = 24, etin = Array.from({ length: NE }, () => { const s = A.lueur(0xffffff, .5, 0); s.visible = false; O.add(s); return { s, v: 0 }; }); let ne = 0;
    const eclat = (x, y, c, f) => { const e = etin[ne++ % NE]; e.v = f; e.s.position.set(x, y, ZB + .2); e.s.material.color.setHex(c); };
    const poignee = () => { const g = new T3.Group(); aj(g, enZ(F.tour([[0, .06], [.05, .055], [.08, .02], [.085, -.02], [0, -.02]], { seg: 24 }), 0, 0, 0), or); g.add(A.lueur(0xffc860, .5, .75)); g.visible = false; O.add(g); return g; }, po = [poignee(), poignee()];

    /* ================================================================ 3. état, son, événements */
    const VITRINE = CASES.slice(0, 6).map((t, i) => MOTEUR.preparerPiece({ id: 'v' + i, t, x: XC, y: YC(i) + (t === 'cloche' ? 0 : t === 'peau' ? .04 : -.03), a: t === 'corde' ? .5 : t === 'rail' ? -.12 : 0, n: { acier: 9, bois: 0, cloche: 12, corde: 15 }[t] || 0, l: t === 'rail' ? .78 : 0 })); VITRINE[0].L = VITRINE[1].L = .74; VITRINE[3].L = .74;
    const S = { t: 0, W: null, mondes: new Map(), choix: null, neuf: null, demo: null, gele: false, main: false, sale: true, ombre: 3, vue: { px: 100 }, pen: { x: 0, y: 0 }, lisse: { x: 0, y: 0 }, roueA: 0, visA: 0, becA: 0, becV: 0, concert: 0, ecart: 4, av: .07, mien: null, rang: 0, dit: {} };
    const son = () => LU.son, horloge = () => son().maintenant(), dt0 = 1 / HZ;
    /** un monde qui tourne : la musique du direct (0), d'une chaise (1..4) ou de la démonstration */
    const ouvrirMonde = (ch, e, t0) => ({ ch, M: new Monde(e), t0, k0: e.k || 0, file: [], effets: [], vib: new Map(), traces: new Map(), h: new Float32Array(TR * NB * 3), hk: new Int32Array(TR).fill(-1), dern: t0 }), TR = 64;
    const tempsDe = (W, k) => W.t0 + (k - W.k0) * dt0;
    const recaler = (W, t) => { W.t0 = t; W.k0 = W.M.k; };

    /* une voix par pièce, rangée par monde */
    const voix = new Map(), roul = {};
    function voixDe(W, p) {
      const cle = W.ch + ':' + p.id; let v = voix.get(cle); if (v && v.t !== p.t) { v.v.oublier(); v = null; } if (v) return v.v;
      const o = { f: hauteur(p.n), pan: born(p.x / 4.4, -.85, .85), piece: .34 }; let q; try {
        q = p.t === 'corde' ? son().voix('corde', Object.assign(o, { timbre: 'metal', gain: .85 })) : p.t === 'cloche' ? son().voix('lame', Object.assign(o, { matiere: 'argent', gain: .62, piece: .5 })) : p.t === 'peau' ? son().voix('lame', Object.assign(o, { matiere: 'bois', f: hauteur(0), duree: .28, gain: 1 })) : p.t === 'rail' ? son().voix('bille', { surface: 'metal', gain: .5, pan: o.pan, piece: .3 }) : son().voix('lame', Object.assign(o, { matiere: p.t === 'acier' ? 'acier' : 'bois', gain: p.t === 'acier' ? .66 : .95 })); } catch (e) { return null; }
      if (voix.size > 90) for (const [k, z] of voix) if (!z.v.active) { z.v.oublier(); voix.delete(k); break; } voix.set(cle, { v: q, t: p.t }); return q;
    }
    const oublier = (ch, id) => { for (const [k, z] of voix) if (k === ch + ':' + id || (id == null && k.startsWith(ch + ':'))) { z.v.lacher(.3); z.v.oublier(); voix.delete(k); } };
    let vCogne = null, vBille = null, vBois = null;
    /** vitesse, masse et matière décident de la force et de la dureté */
    function frapper(W, p, v, u, quand, f) {
      const c = son().choc(v * .55, 5.5), q = voixDe(W, p); if (!q) return c.force; const a = { force: c.force, durete: p.t === 'bois' ? c.durete * .75 : c.durete, position: r3(born(u, 0, 1)), f: f || (p.t === 'peau' ? hauteur(0) : p.t === 'rail' ? undefined : hauteur(p.n)) }; if (quand) a.quand = quand;
      if (p.t === 'corde') { a.ongle = .75; delete a.durete; a.force = born(c.force * 1.1, .15, 1); } if (p.t === 'rail') { delete a.f; a.force *= .8; } q.attaque(a); return c.force;
    }
    function sonner(W, c, t) {
      try {
        if (c.t === 'p') { const p = W.M.piece(c.id); if (p) c.f = frapper(W, p, c.v, c.u, t); }
        else if (c.t === 'bb') { vBille = vBille || son().voix('bille', { surface: 'metal', gain: .7, piece: .3 }); vBille.attaque({ force: son().choc(c.v * .55, 5.5).force, quand: t }); }
        else if (c.t === 'goul' || c.t === 'mur') { vBois = vBois || son().voix('lame', { matiere: 'bois', duree: .12, gain: .34, piece: .2 }); vBois.attaque({ f: c.t === 'mur' ? 210 : 160, force: born(c.v * .16, .05, .5), durete: .45, quand: t }); }
        else if (c.t === 'bec' || c.t === 'file' || c.t === 'haut') { vCogne = vCogne || son().voix('bille', { surface: 'metal', gain: .22, piece: .2 }); vCogne.attaque({ force: c.t === 'bec' ? .22 : .16, quand: t }); }
      } catch (e) { /* une note de moins */ }
    }
    function rouler(W) {
      const r = { bois: 0, metal: 0 }; if (W) for (const b of W.M.billes) { if (b.m === 1) r.bois = Math.max(r.bois, b.r); else if (b.m === 4 || b.m === 0) r.metal = Math.max(r.metal, b.r * (b.m === 4 ? .7 : 1)); }
      for (const s in r) { if (!roul[s] && r[s] > .05) roul[s] = son().voix('bille', { surface: s, taille: .4, gain: s === 'bois' ? .30 : .24, piece: .15 }); if (roul[s]) { const v = r3(r[s] < .04 ? 0 : r[s]); if (v !== roul[s].dernier) { roul[s].dernier = v; roul[s].regler({ roule: v }); } } }
    }

    /* ---- les parcours de départ */
    const charger = (i) => { const P = PARCOURS[i]; return { k: 0, nom: P.nom, ecart: P.ecart, motif: P.motif, nb: P.nb, pieces: P.pieces() }; };
    const direct = () => S.demo || S.W;
    function appliquer(W, e) {
      const Mo = W.M, visible = W === S.montre; switch (e.type) {
        case 'penche': Mo.px = e.x; Mo.py = e.y; break;
        case 'pose': { const p = MOTEUR.preparerPiece({ id: e.id || Mo.nid, t: e.p.t, x: e.p.x, y: e.p.y, a: e.p.a || 0, n: e.p.n || 0, l: e.p.l || 0, e: e.p.e || 0 }); Mo.nid = Math.max(Mo.nid, p.id) + 1; Mo.pieces.push(p); break; }
        case 'bouge': { const p = Mo.piece(e.id); if (p) { if (e.x != null) { p.x = e.x; p.y = e.y; } if (e.a != null) p.a = e.a; if (e.n != null) p.n = e.n; if (e.l) p.l = e.l; if (e.x == null) p.e = 0; MOTEUR.preparerPiece(p); } break; }
        case 'ote': { const i = Mo.pieces.findIndex((p) => p.id === e.id); if (i >= 0) { Mo.pieces.splice(i, 1); oublier(W.ch, e.id); } break; }
        case 'frappe': { const p = Mo.piece(e.id); if (p) { const f = frapper(W, p, e.v, e.u == null ? .5 : e.u, e.quand); W.vib.set(p.id, { f, t: S.t }); eclat(p.x, p.y, TEINTES[p.n % 7], f); } break; }
        case 'prend': { const b = Mo.billes[e.b]; if (b) { b.m = 6; b.d = e.d; b.vx = b.vy = 0; b.x = e.x; b.y = e.y; b.r = 0; } break; }
        case 'porte': { const b = Mo.billes.find((q) => q.m === 6 && q.d === e.d); if (b) { b.vx = (e.x - b.x) * 20; b.vy = (e.y - b.y) * 20; b.x = e.x; b.y = e.y; } break; }
        case 'lance': { const b = Mo.billes.find((q) => q.m === 6 && q.d === e.d); if (b) { b.m = 0; b.d = null; b.vx = e.vx; b.vy = e.vy; } break; }
        case 'ajoute': if (Mo.billes.length < 40) { const b = Mo.bille(); b.x = e.x; b.y = e.y; Mo.billes.push(b); } break;
        case 'marche': Mo.marche = e.v; break; case 'ecart': Mo.ecart = e.v; break; case 'motif': Mo.motif = e.v; break;
        case 'secoue': for (const b of Mo.billes) if (b.m === 0) { b.vy += 2.4 * e.f; b.vx += ((b.x * 7919 % 1) - .3) * 1.6 * e.f; } break;
        case 'parcours': { const a = Mo.k; Mo.poser(e.etat); Mo.k = Math.ceil(a / (TPS * 4)) * TPS * 4; if (W.ch === 0) recaler(W, tempsDe(W, a)); W.hk.fill(-1); W.vib.clear(); oublier(W.ch); break; }
      }
      if (visible && e.type !== 'penche' && e.type !== 'porte') S.sale = true;
    }
    /* ================================================================ jouer : le seul chemin */
    function jouer(e) {
      const ch = e.chaise || 0;
      if (e.type === 'monde') { oublier(ch); S.mondes.set(ch, ouvrirMonde(ch, e.etat, (e.quand == null ? horloge() : e.quand) + (e.a || S.av))); S.sale = true; ceder(ch); return; }
      if (e.type === 'relacher') { if (ch) { S.mondes.delete(ch); oublier(ch); S.sale = true; } else { S.pen.x = S.pen.y = 0; if (S.W) { S.W.M.px = S.W.M.py = 0; } } return; }
      if (e.type === 'note') { noteConcert(e); return; }
      const W = ch ? S.mondes.get(ch) : direct(); if (!W) return; if (ch && e.k != null && e.k > W.M.k) { W.file.push(e); return; } appliquer(W, e);
    }
    function emettre(e) {
      if (S.demo) arreterDemo(); const W = S.W; photoSiArmee(); e.k = W.M.k; if (ctx.noter) ctx.noter(e); jouer(e);
    }
    /** une chaise reprend la machine : la tienne s'arrête, pour ne pas jouer deux fois la même chose ; la roue la relance */
    const vues = new Map(); function ceder(ch) { const neuve = !vues.has(ch) || S.t - vues.get(ch) > 1; vues.set(ch, S.t); const M0 = S.W.M; if (!neuve || !ctx.enMain() || !M0.marche) return; M0.marche = 0; S.cede = 1; for (const b of M0.billes) if (b.m === 0) { b.fant = 4000; } ctx.annoncer('La chaise fait tourner sa machine. Touche la roue pour ajouter la tienne.'); }
    /** une chaise attend : elle reçoit d'abord toute la machine, telle qu'elle est à cet instant */
    function photoSiArmee() { const o = LU.orchestre; if (o && o.chaises && ctx.noter && !S.demo && o.chaises.some((c) => c.etat === 'arme' && c.id === ID)) { ctx.noter({ type: 'monde', etat: S.W.M.photo(), a: S.av }); return true; } return false; }
    /** le concert écrit : la note choisit la pièce la plus proche, une bille de passage la frappe */
    const passantes = [];
    function noteConcert(e) {
      const W = S.montre || S.W, f = LU.gamme.degre(e.degre), t = e.quand || horloge(); S.concert = S.t; let m = null, d = 99; for (const p of W.M.pieces) { if (p.t === 'rail' || p.t === 'peau') continue; const q = Math.abs(Math.log2(hauteur(p.n) / f)) + (S.t - (p.vu || -9) < .5 ? .4 : 0) + (p.t === 'corde' ? .1 : 0); if (q < d) { d = q; m = p; } }
      if (!m) return; m.vu = S.t; const c = born(e.force == null ? .5 : e.force, .05, 1), v = 4.4 * Math.pow(c, 1.6) / 1.05; frapper({ ch: 'c' + (e.chaise || 0) }, m, v, .5, t, f); W.effets.push({ t, c: { t: 'p', id: m.id, f: c, x: m.x, y: m.y } }); passantes.push({ x: m.x, y: m.y + m.rayon + R, vx: (m.id % 2 ? 1 : -1) * .5, vy: 1.3 + c, t0: t, n: m.n }); if (passantes.length > 20) passantes.shift();
    }

    /* ================================================================ faire avancer les mondes */
    function avancer(W, maxi) {
      const h = horloge(); if (h < W.dern - .4 || h > W.dern + (W.ch ? 30 : .5)) recaler(W, h); W.dern = h; const fin = h + (W.ch > 0 ? Math.min(S.av, .09) : S.av); let n = 0;
      while (tempsDe(W, W.M.k + 1) <= fin && n < maxi) {
        n++; if (W.file.length) for (let i = 0; i < W.file.length; i++) if (W.file[i].k <= W.M.k) { const e = W.file.splice(i--, 1)[0]; delete e.quand; appliquer(W, e); }
        W.M.pas(); const k = W.M.k, t = tempsDe(W, k); if (W.M.chocs.length) { for (const c of W.M.chocs) { if (t > h - .05) sonner(W, c, t); W.effets.push({ t, c }); if (W === S.W && c.t === 'p' && !S.demo) photoSiArmee(); } W.M.chocs.length = 0; }
        if ((k & 1) === 0) { const j = (k >> 1) % TR, B = W.M.billes; W.hk[j] = k; for (let i = 0; i < B.length && i < NB; i++) { const q = (j * NB + i) * 3, b = B[i]; W.h[q] = b.x; W.h[q + 1] = b.y; W.h[q + 2] = b.m; } }
      }
      if (n >= maxi && !W.ch) recaler(W, fin - dt0);
    }
    /** où la bille i est vue à l'instant t (le monde a un peu d'avance sur le son) */
    function vueBille(W, i, k, o) { const j = Math.floor(k / 2), a = ((j % TR) + TR) % TR, b = (a + 1) % TR, q = (a * NB + i) * 3, r = (b * NB + i) * 3, B = W.M.billes[i]; if (W.hk[a] !== j * 2 || W.hk[b] !== j * 2 + 2) { o.x = B.x; o.y = B.y; o.m = B.m; return o; } const f = k / 2 - j; let u = f; if (Math.abs(W.h[r] - W.h[q]) + Math.abs(W.h[r + 1] - W.h[q + 1]) > .3) u = f < .5 ? 0 : 1; o.x = mel(W.h[q], W.h[r], u); o.y = mel(W.h[q + 1], W.h[r + 1], u); o.m = W.h[r + 2]; return o; }

    /* ================================================================ les doigts */
    const doigts = new Map(), ray = new V3(), p3 = new V3(), inv = new T3.Matrix4(), taille = () => ctx.taille();
    const ecran = (x, y, z) => { const t = taille(); p3.set(x, y, z == null ? ZB : z).applyMatrix4(O.matrixWorld).project(cam); return { x: (p3.x * .5 + .5) * t.l, y: (.5 - p3.y * .5) * t.h }; };
    function lieu(x, y) { const t = taille(); ray.set((x / t.l) * 2 - 1, 1 - (y / t.h) * 2, .5).unproject(cam); inv.copy(O.matrixWorld).invert(); const o = p3.copy(cam.position).applyMatrix4(inv), d = ray.applyMatrix4(inv).sub(o), k = (ZB - o.z) / d.z; return { x: o.x + d.x * k, y: o.y + d.y * k }; }
    const dist = (p, x, y) => { const dx = x - p.x, dy = y - p.y; if (p.S.rond) return Math.max(0, Math.hypot(dx, dy) - p.L); let w = born(dx * p.c + dy * p.s, -p.L / 2, p.L / 2); return Math.hypot(dx - w * p.c, dy - w * p.s); };
    const dedans = (x, y) => x > -MUR && x < MUR && y > .42 && y < 4.05, vibre = (n) => { try { if (navigator.vibrate && ctx.enMain()) navigator.vibrate(n); } catch (e) { /* sans vibreur */ } };
    const dire = (c, t) => { if (!S.dit[c]) { S.dit[c] = 1; ctx.annoncer(t); } };
    /** bouts de la pièce choisie, un peu au-delà d'elle, à l'écart l'un de l'autre d'au moins un doigt */
    function bouts(p) { const l = p.S.rond ? p.L + .20 : Math.max(p.L / 2 + .14, 34 / S.vue.px), a = p.S.rond ? 0 : p.a; return p.S.rond ? [[p.x + l, p.y]] : [[p.x + Math.cos(a) * l, p.y + Math.sin(a) * l], [p.x - Math.cos(a) * l, p.y - Math.sin(a) * l]]; }
    const pieceSous = (x, y, large) => { let m = null, d = (large || 26) / S.vue.px; for (const p of S.W.M.pieces) { const q = dist(p, x, y); if (q < d) { d = q; m = p; } } return m; };
    function doigt(type, id, x, y, t) {
      if (type === 'bas') {
        if (S.demo) { arreterDemo(); } if (S.gele) { S.gele = false; recaler(S.W, horloge()); } const q = lieu(x, y), d = { id, k: id % 10, x0: x, y0: y, x, y, t, t0: t, q0: q, mode: 'vide', b: 0, tr: [] }; doigts.set(id, d); const px = S.vue.px, Mo = S.W.M;
        const ch = S.choix && Mo.piece(S.choix); if (ch) { const B = bouts(ch); let i = -1, dm = 32 / px; B.forEach((b, k) => { const e = Math.hypot(b[0] - q.x, b[1] - q.y); if (e < dm) { dm = e; i = k; } }); if (i >= 0 && !(dist(ch, q.x, q.y) <= .03 && dm > 14 / px)) { d.mode = 'bout'; d.p = ch.id; d.i = i; return; } }
        let ib = -1, db = Math.max(.17, 21 / px); const kv = S.W.k0 + (horloge() - S.W.t0) * HZ, o = {}; Mo.billes.forEach((b, i) => { if (b.m > 1 || i >= NB) return; vueBille(S.W, i, kv, o); const e = Math.hypot(o.x - q.x, o.y - q.y); if (e < db) { db = e; ib = i; } });
        const p = pieceSous(q.x, q.y); if (ib >= 0 && (!p || db < .11)) { d.mode = 'bille'; emettre({ type: 'prend', b: ib, d: d.k, x: r3(q.x), y: r3(q.y) }); vibre(10); dire('jongle', 'Attrapée au vol ! Lance-la où tu veux.'); return; }
        if (p) { d.mode = 'piece'; d.p = p.id; d.dx = p.x - q.x; d.dy = p.y - q.y; return; }
        if (Math.abs(q.x - XC) < .62) { const i = Math.round((YC(0) - q.y) / HC); if (i >= 0 && i < 7) { d.mode = 'case'; d.i = i; return; } }
        if (Math.hypot(q.x - XR, q.y - YR) < Math.max(RR + .1, 30 / px)) { d.mode = 'roue'; d.a = Math.atan2(q.y - YR, q.x - XR); d.tour = 0; return; }
        if (Math.hypot(q.x, q.y - BEC_Y) < Math.max(.26, 26 / px)) { d.mode = 'bec'; return; }
        d.mode = 'penche'; return;
      }
      const d = doigts.get(id); if (!d) return; const q = lieu(x, y), px = S.vue.px;
      if (type === 'bouge') {
        d.b = Math.max(d.b, Math.hypot(x - d.x0, y - d.y0)); d.x = x; d.y = y; d.tr.push([t, q.x, q.y]); if (d.tr.length > 6) d.tr.shift(); const du = d.te == null || t - d.te > 28;
        if (d.mode === 'piece' && d.b > 9) { d.mode = 'tient'; S.choix = d.p; } if (d.mode === 'case' && d.b > 12) { d.mode = 'neuve'; const ty = CASES[d.i]; S.neuf = ty === 'bille' ? { bille: 1, x: q.x, y: q.y } : MOTEUR.preparerPiece({ id: 'n', t: ty, x: q.x, y: q.y, a: ty === 'corde' ? .5 : 0, n: noteLibre(ty), l: ty === 'rail' ? 1.2 : 0 }); }
        if (d.mode === 'tient' && du) { d.te = t; emettre({ type: 'bouge', id: d.p, x: r3(q.x + d.dx), y: r3(q.y + d.dy) }); }
        else if (d.mode === 'neuve' && S.neuf) { S.neuf.x = q.x; S.neuf.y = q.y + 20 / px; }
        else if (d.mode === 'bout' && du) { const p = S.W.M.piece(d.p); if (p) { d.te = t; let dx = q.x - p.x, dy = q.y - p.y; if (d.i) { dx = -dx; dy = -dy; } const l = Math.max(.12, Math.hypot(dx, dy)), e = { type: 'bouge', id: p.id }; if (!p.S.rond) { let a = Math.atan2(dy, dx); const c = Math.round(a / (PI / 12)) * PI / 12; if (Math.abs(a - c) < .035) a = c; e.a = r3(a); }
          const lp = p.S.rond ? l - .20 : (l - .14) * 2; if (p.S.libre) e.l = r3(born(lp, .4, 2.6)); else if (p.t !== 'peau') { let m = p.n, dm = 9; for (let n = p.S.n0; n <= p.S.n1; n++) if (dansGamme(n)) { const w = Math.abs(p.S.l(n) - lp); if (w < dm) { dm = w; m = n; } } if (d.l0 == null) d.l0 = lp; if (Math.abs(lp - d.l0) > .05 || d.libre) { d.libre = 1; e.n = m; } } const av = p.n; emettre(e); if (e.n != null && e.n !== av) { emettre({ type: 'frappe', id: p.id, v: 1.3 }); vibre(5); } } }
        else if (d.mode === 'bille' && du) { d.te = t; emettre({ type: 'porte', d: d.k, x: r3(born(q.x, -MUR + R, MUR - R)), y: r3(born(q.y, .5, 4.3)) }); }
        else if (d.mode === 'roue') { const a = Math.atan2(q.y - YR, q.x - XR); let da = a - d.a; da -= 2 * PI * Math.round(da / (2 * PI)); d.a = a; d.tour += da; if (Math.abs(d.tour) > .55) { const L = [1, 2, 3, 4, 6, 8], i = born(L.indexOf(S.W.M.ecart) + (d.tour > 0 ? 1 : -1), 0, 5); d.tour = 0; if (L[i] !== S.W.M.ecart) { emettre({ type: 'ecart', v: L[i] }); vibre(8); ctx.annoncer(L[i] === 1 ? 'Une bille à chaque temps.' : 'Une bille tous les ' + L[i] + ' temps.'); } } }
        else if (d.mode === 'penche' && d.b > 10) { d.mode = 'pencher'; S.choix = null; } if (d.mode === 'pencher') { S.doigtP = { x: born((x - d.x0) / (2.6 * px), -1, 1), y: born((y - d.y0) / (2.6 * px), -1, 1) }; }
        return;
      }
      doigts.delete(id); const bref = d.b < 10;
      if (d.mode === 'bille') { const a = d.tr[0], b = d.tr[d.tr.length - 1], h = a && b && t - b[0] < 90 ? Math.max(8, b[0] - a[0]) / 1000 : 0; emettre({ type: 'lance', d: d.k, vx: h ? r3(born((b[1] - a[1]) / h, -6, 6)) : 0, vy: h ? r3(born((b[2] - a[2]) / h, -6, 6)) : 0 }); }
      else if (d.mode === 'piece') { const p = S.W.M.piece(d.p); if (p && type === 'haut') { S.choix = p.id; const u = p.S.rond ? .5 : ((d.q0.x - p.x) * p.c + (d.q0.y - p.y) * p.s) / p.L + .5; emettre({ type: 'frappe', id: p.id, v: 2.2, u: r3(born(u, 0, 1)) }); vibre(6); if (p.t !== 'peau') dire('bout', 'Tire un bout : la pièce tourne. Plus longue, elle sonne plus grave.'); } }
      else if (d.mode === 'tient') { if (!dedans(q.x + d.dx, q.y + d.dy)) { emettre({ type: 'ote', id: d.p }); S.choix = null; vibre(12); } }
      else if (d.mode === 'neuve') { const n = S.neuf; S.neuf = null; if (n && type === 'haut' && dedans(n.x, n.y)) { if (n.bille) emettre({ type: 'ajoute', x: r3(n.x), y: r3(n.y) }); else if (S.W.M.pieces.length < 60) { const idp = S.W.M.nid; emettre({ type: 'pose', id: idp, p: { t: n.t, x: r3(n.x), y: r3(n.y), a: n.a, n: n.n, l: n.l } }); emettre({ type: 'frappe', id: idp, v: 1.6 }); S.choix = idp; vibre(8); } else ctx.annoncer('Le panneau est plein. Range une pièce dans le casier.'); } S.sale = true; }
      else if (d.mode === 'case' && bref && type === 'haut') { if (d.i < 6) { const p = VITRINE[d.i]; frapper({ ch: 'v' }, Object.assign({}, p, { n: noteLibre(p.t) }), 1.8, .5); p.vib = S.t; } dire('case', 'Fais-la glisser sur le panneau. Pour la ranger, ramène-la ici.'); }
      else if (d.mode === 'roue' && bref) { const v = S.W.M.marche ? 0 : 1; emettre({ type: 'marche', v }); ctx.annoncer(v ? 'La vis remonte les billes.' : 'La vis s’arrête. Touche la roue pour repartir.'); }
      else if (d.mode === 'bec' && bref) { const L = [[-1, 1], [1], [-1]], i = (L.findIndex((m) => m.join() === S.W.M.motif.join()) + 1) % 3; emettre({ type: 'motif', v: L[i] }); ctx.annoncer(['Une bille à gauche, une bille à droite.', 'Tout à droite.', 'Tout à gauche.'][i]); }
      else if (d.mode === 'penche' && bref) { S.choix = null; S.sale = true; } if (d.mode === 'pencher') S.doigtP = null;
    }
    /** la note que propose le casier : la suivante d'un petit air, jamais fausse */
    let suite = 0; const noteLibre = (t) => { const base = NOTE0[t]; if (t === 'rail' || t === 'peau') return 0; const L = []; for (let n = SORTES[t].n0; n <= SORTES[t].n1; n++) if (dansGamme(n)) L.push(n); let i = L.findIndex((n) => n >= base); if (i < 0) i = 0; return L[Math.min(L.length - 1, i + [0, 2, 4, 1, 3, 5][suite++ % 6])]; };

    /* ================================================================ capteurs et penchant */
    let secu = 0; const cap = { x: 0, y: 0, t: 0 };
    function penchant(dt) {
      let x = 0, y = 0; if (S.doigtP) { x = S.doigtP.x; y = S.doigtP.y; } if (ctx.enMain() && LU.capteurs) { const p = LU.capteurs.pente || { x: 0, y: 0 }, z = (v) => (Math.abs(v) < .07 ? 0 : v - Math.sign(v) * .07); x += z(p.x); y += z(p.y) * .6; const s = LU.capteurs.secousse || 0; secu -= dt; if (s > .55 && secu < 0) { secu = .5; emettre({ type: 'secoue', f: r3(s) }); } }
      x = born(x, -1, 1); y = born(y, -1, 1); const k = 1 - Math.exp(-dt * 12); cap.x = mel(cap.x, x, k); cap.y = mel(cap.y, y, k); if (Math.abs(cap.x) < .004 && !x) cap.x = 0; if (Math.abs(cap.y) < .004 && !y) cap.y = 0; cap.t += dt;
      const Mo = S.W.M; if (cap.t > .03 && (Math.abs(cap.x - Mo.px) > .003 || Math.abs(cap.y - Mo.py) > .003 || (!cap.x && Mo.px) || (!cap.y && Mo.py))) { cap.t = 0; emettre({ type: 'penche', x: r3(cap.x), y: r3(cap.y) }); }
    }

    /* ================================================================ la démonstration : le canon, puis on penche */
    function demo() { if (S.demo) { arreterDemo(); return false; } S.gele = false; S.choix = null; const W = ouvrirMonde('d', charger(1), horloge() + .1); W.M.k = TPS * 4 - 40; recaler(W, horloge()); W.T = S.t; S.demo = W; S.sale = true; return true; }
    function arreterDemo() { if (!S.demo) return; S.demo = null; oublier('d'); recaler(S.W, horloge()); S.sale = true; cap.x = cap.y = 0; }
    function conduireDemo() { const W = S.demo, t = S.t - W.T; W.M.px = t > 21 && t < 25 ? .9 * Math.sin((t - 21) / 4 * PI * 2) : 0; if (t > 27 && !W.b) { W.b = 1; W.M.marche = 0; } if (t > 40) arreterDemo(); }

    /* ================================================================ image */
    const o = {};
    const jumelle = (W, p) => W.M.pieces.find((z) => z.t === p.t && Math.abs(z.x - p.x) + Math.abs(z.y - p.y) < .02);
    function dessinerPieces(W) {
      const n = { ac: 0, bo: 0, em: 0, cl: 0, ti: 0, cb: 0, ch: 0, ta: 0, ra: 0, tr: 0, co: 0 }, L = W.M.pieces.concat(VITRINE); if (S.neuf && !S.neuf.bille) L.push(S.neuf); const nb = L.length, F0 = []; if (W === S.W && L.length < NM) for (const w of S.mondes.values()) for (const p of w.M.pieces) if (L.length < NM && !jumelle(W, p)) { L.push(p); F0.push(w); }   // les pièces d'une chaise qui ne sont plus au panneau : enfoncées dans l'émail
      for (let i = 0; i < L.length; i++) {
        const p = L[i], z = i >= nb ? .10 : ZB + (p === S.neuf ? .25 : 0), v = (i >= nb ? F0[i - nb] : W).vib.get(p.id), age = v ? S.t - v.t : p.vib ? S.t - p.vib : 9, fo = v ? v.f : .5, f = age < 1.6 ? fo * Math.exp(-age * 4.5) : 0, dy = f * .035 * Math.sin(age * 95), x = p.x - p.s * dy, y = p.y + p.c * dy, T = TEINTES[((p.n % 7) + 7) % 7];
        if (p.t === 'acier' || p.t === 'bois') { const q = p.t === 'acier' ? bAc : bBo, k = p.t === 'acier' ? n.ac++ : n.bo++; mettre(q, k, x, y, z, p.a, p.L, 1, 1); mettre(bEm, n.em, x, y, z + .172, p.a, p.L * .86, 1 + f * .4, 1); col.setHex(T).multiplyScalar(1 + f * 5); bEm.setColorAt(n.em++, col); for (const s of [-.29, .29]) { const w = s * p.L; mettre(clous, n.cl++, x + p.c * w - p.s * .035, y + p.s * w + p.c * .035, z, p.a); mettre(tiges, n.ti++, p.x + p.c * w + p.s * .054, p.y + p.s * w - p.c * .054, 0, p.a); } }
        else if (p.t === 'cloche') { const r = p.L * .965, b = f * .10 * Math.sin(age * 60); mettre(bCl, n.cb, x + b * .1, y + b * .15, z - .17, b, r, r, r * .92); mettre(ecrou, n.cb, x + b * .1, y + b * .15, z - .17 + r * .60, b); col.setHex(T).multiplyScalar(1 + f * 5); ecrou.setColorAt(n.cb++, col); }
        else if (p.t === 'corde') { const h = p.L / 2; mettre(cordes, n.co, p.x, p.y, z, p.a, p.L, 1, 1); aVib.setXY(n.co++, f * .11 + (age < 4 ? fo * .02 * Math.exp(-age) : 0), age * 71); for (const s of [-1, 1]) mettre(chev, n.ch++, p.x + p.c * h * s, p.y + p.s * h * s, z - ZB); }
        else if (p.t === 'peau') { mettre(tambour, n.ta, x, y, z, p.a); mettre(peaux, n.ta, x, y - f * .02, z, p.a, 1, 1 + f * .8 * Math.sin(age * 50), 1); mettre(cercles, n.ta++, x, y, z, p.a); }
        else if (p.t === 'rail') { mettre(rails, n.ra++, p.x, p.y, z, p.a, p.L, 1, 1); const c = Math.max(2, Math.round(p.L / .38)); for (let i = 0; i < c; i++) { const w = ((i + .5) / c - .5) * p.L; mettre(trav, n.tr++, p.x + p.c * w, p.y + p.s * w, z, p.a); } }
      }
      const fin = (q, k) => { q.count = k; q.visible = k > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; };
      fin(bAc, n.ac, 'ac'); fin(bBo, n.bo, 'bo'); fin(bEm, n.em, 'em'); fin(clous, n.cl, 'cl'); fin(tiges, n.ti, 'ti'); fin(bCl, n.cb, 'cb'); fin(ecrou, n.cb, 'cb'); fin(cordes, n.co, 'co'); fin(chev, n.ch, 'ch'); fin(tambour, n.ta, 'ta'); fin(peaux, n.ta, 'ta'); fin(cercles, n.ta, 'ta'); fin(rails, n.ra, 'ra'); fin(trav, n.tr, 'tr'); aVib.needsUpdate = true;
    }
    const TON = [[1, 1, 1, 0], [1.0, .62, .42, .04], [.62, .95, .70, .03], [.62, .74, 1.05, .04], [1.05, .85, .45, .04]];
    function dessinerBilles() {
      let n = 0; const une = (x, y, z, r, T) => { if (n >= NB) return; mettre(billes, n, x, y, z, 0, r, r, r); aT.setXYZW(n, T[0], T[1], T[2], T[3]); const h = z - .012; if (x > X0 && x < X1) mettre(ombres, n, x + h * .5, y - h * .98, .014, 0, R * 3.4, R * 3.4, 1); else ombres.setMatrixAt(n, vide); n++; };
      const h = horloge(); for (const W of [S.montre, ...(S.montre === S.W ? S.mondes.values() : [])]) { const k = W.k0 + (h - W.t0) * HZ, T = TON[W.ch] || TON[0]; for (let i = 0; i < W.M.billes.length; i++) { vueBille(W, i, k, o); une(o.x, o.y, o.m === 3 || o.m === 2 ? ZV + .135 : o.m === 6 ? ZB + .12 : ZB, 1, T); } }
      for (const p of passantes) { const t = h - p.t0; if (t < -.25 || t > 1.1) continue; const u = Math.abs(t); une(p.x + p.vx * t, p.y + p.vy * u - .5 * G * u * u, ZB + .02, t > .7 ? (1.1 - t) / .4 : 1, TON[4]); }
      if (S.neuf && S.neuf.bille) une(S.neuf.x, S.neuf.y, ZB + .25, 1.15, TON[0]); for (const [i, q] of [[0, [-.24, -.15]], [1, [-.05, -.16]], [2, [.15, -.15]], [3, [-.14, -.01]], [4, [.06, -.01]]]) { void i; une(XC + q[0], YC(6) + q[1] - .06, ZB - .05 + (q[1] > -.1 ? -.05 : 0), 1, TON[0]); }
      billes.count = ombres.count = n; billes.instanceMatrix.needsUpdate = ombres.instanceMatrix.needsUpdate = aT.needsUpdate = true;
    }
    let lt = null, etaitLa = false, aRefleter = 0;
    function dessiner(dt) {
      dt = born(dt || 0, 0, .35); S.t += dt; S.av = mel(S.av, born(dt * 1.7 + .02, .055, .19), .1); const la = ctx.enMain(); if (la && !etaitLa) { S.gele = false; if (S.cede && !S.mondes.size) { S.W.M.marche = 1; S.cede = 0; } recaler(S.W, horloge()); } etaitLa = la; const enConcert = S.t - S.concert < 2.5 && S.concert > 0;
      const premier = S.mondes.values().next().value, avant = S.montre; S.montre = S.demo || (la || !premier ? S.W : premier); if (S.montre !== avant) { S.sale = true; }
      if (S.demo) conduireDemo(); if (S.demo) avancer(S.demo, 200); else if (la && !S.gele && !enConcert) { penchant(dt); avancer(S.W, 200); } else { recaler(S.W, horloge()); S.W.dern = horloge(); } for (const W of S.mondes.values()) { avancer(W, 1200); vues.set(W.ch, S.t); } rouler(S.demo || (la && !S.gele && !enConcert ? S.W : S.mondes.values().next().value));
      const h = horloge(), W = S.montre; for (const w of [W, ...S.mondes.values()]) { let j = 0; for (const e of w.effets) { if (e.t > h) { w.effets[j++] = e; continue; } const c = e.c; if (c.t === 'p') { const p = w.M.piece(c.id); if (p) { let q = p.id; if (w !== W) { const r = jumelle(W, p); q = r ? r.id : null; } (q == null ? w : W).vib.set(q == null ? p.id : q, { f: c.f || .5, t: S.t }); eclat(c.x, c.y, p.t === 'rail' || p.t === 'peau' ? 0xffd9a0 : TEINTES[p.n % 7], (c.f || .5) * (p.t === 'rail' ? .5 : 1)); } } else if (c.t === 'bb') eclat(c.x, c.y, 0xe8f0ff, .5); else if (c.t === 'bec' && w === W) S.becV = c.dir * 5; } w.effets.length = j; }
      for (const e of etin) { if (e.v > .02) { e.v *= Math.exp(-dt * 6); e.s.visible = true; e.s.material.opacity = e.v * .8; e.s.scale.setScalar(.35 + .55 * e.v); } else e.s.visible = false; }
      /* le panneau pivote vraiment */
      const a = -W.M.px * .30, a0 = pivot.rotation.z; pivot.rotation.z = mel(a0, a, 1 - Math.exp(-dt * 14)); pivot.rotation.x = mel(pivot.rotation.x, W.M.py * .10, 1 - Math.exp(-dt * 14)); if (Math.abs(pivot.rotation.z - a0) > .0015) { S.ombre = Math.max(S.ombre, 1); } O.updateWorldMatrix(true, true);
      if (W.M.marche && !(W === S.W && (S.gele || enConcert))) { S.visA = -2 * PI * ((W.k0 + (h - W.t0) * HZ) / MOTEUR.TOUR); S.roueA -= dt * 1.5; } vis.rotation.y = S.visA - 2 * PI * ((yV0 - (yGoul(MUR) + .0)) / PAS_VIS) * -1; roue.rotation.z = S.roueA; S.becA += S.becV * dt; S.becV += (-S.becA * 60 - S.becV * 7) * dt; if (Math.abs(S.becA) > .6) S.becA = Math.sign(S.becA) * .6; bec.rotation.z = S.becA; perles.forEach((p, i) => { p.material.emissiveIntensity = i < W.M.ecart ? (W.M.marche ? 1.6 + .8 * (Math.floor(W.M.k / TPS) % W.M.ecart === i ? 1.5 : 0) : .5) : 0; });
      const ch = S.choix && S.W.M.piece(S.choix), Bt = ch && W === S.W ? bouts(ch) : []; po.forEach((g, i) => { g.visible = !!Bt[i]; if (Bt[i]) { g.position.set(Bt[i][0], Bt[i][1], ZB + .1); g.children[1].material.opacity = .55 + .25 * Math.sin(S.t * 5); } });
      dessinerPieces(W); dessinerBilles(); const P = (la && LU.capteurs && LU.capteurs.pente) || { x: 0, y: 0 }; decor.maj(dt, P.x, P.y); pous.maj(dt, 0);
      if (S.sale) { S.sale = false; S.ombre = 2; aRefleter = 2; } if (S.ombre > 0) { S.ombre--; lum.cle.shadow.needsUpdate = true; } S.t1 = (S.t1 || 0) + dt; if (S.t1 > 1 && S.t1 < 9) { S.t1 = 10; S.sale = true; }
      const T = taille(); if (!lt || lt.l !== T.l || lt.h !== T.h) { lt = { l: T.l, h: T.h }; cadre(); }
    }
    /** une image du panneau, pour que les billes le reflètent ; refaite seulement quand il change */
    function rendre(rendu, scene, camera) {
      if (aRefleter > 0) { aRefleter--; const c = rendu.getRenderTarget(), v = [billes, ombres, decor.mesh, pous.points, vis], bg = scene.background; v.forEach((m) => { m.visible = false; }); scene.background = null; rendu.setRenderTarget(cible); rendu.clear(); camP.updateMatrixWorld(true); rendu.render(scene, camP); rendu.setRenderTarget(c); scene.background = bg; v.forEach((m) => { m.visible = true; }); }
      uB.uInv.value.copy(O.matrixWorld).invert(); rendu.render(scene, camera);
    }
    function cadre() { const t = taille(), petit = t.h < 520; S.vue = A.cadrer(cam, t, [XC - .62 - OX, OY - (petit ? .52 : .95), X1 + .34 - OX, YH + OY + .42], { haut: petit ? 52 : 66, bas: petit ? 4 : 22, gauche: petit ? 88 : 22, droite: petit ? 14 : 92 }, { incline: .20, ancreX: .5 }); cam.updateMatrixWorld(true); }

    /* ---- un seul bouton : le parcours suivant ; le tien n'est jamais perdu */
    let bouton = null; if (ctx.racine) { bouton = document.createElement('button'); bouton.type = 'button'; bouton.className = 'lu-petit'; bouton.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:24px;min-height:44px'; ctx.racine.appendChild(bouton);
      bouton.addEventListener('click', () => { arreterDemo(); const Mo = S.W.M, base = S.rang < PARCOURS.length ? JSON.stringify(charger(S.rang).pieces.map((p) => [p.t, r3(p.x), r3(p.y), p.n])) : null; if (base !== JSON.stringify(Mo.pieces.map((p) => [p.t, r3(p.x), r3(p.y), p.n]))) { S.mien = Mo.photo(); S.mien.nom = 'Ma machine'; S.mien.billes = null; S.mien.nb = Mo.billes.length; } S.rang = (S.rang + 1) % (PARCOURS.length + (S.mien ? 1 : 0)); const e = S.rang < PARCOURS.length ? charger(S.rang) : JSON.parse(JSON.stringify(S.mien)); e.nom = e.nom || 'Ma machine'; S.choix = null; S.gele = false; emettre({ type: 'parcours', etat: e }); ctx.annoncer((PARCOURS[S.rang] || {}).dit || 'Ta machine, comme tu l’avais laissée.'); titre(); }); }
    const titre = () => { if (bouton) bouton.textContent = 'Parcours : ' + (S.W.M.nom || 'Ma machine'); };
    S.W = S.montre = ouvrirMonde(0, charger(0), horloge()); S.W.M.k = TPS * 4 - 100; recaler(S.W, horloge()); titre(); cadre(); if (LU.gamme.surChangement) LU.gamme.surChangement(() => { S.sale = true; });

    return {
      doigt, jouer, demo, dessiner, rendre, taille: cadre,
      /* la pièce choisie, pour la manette virtuelle : la planche est vue de face (x, y), l'angle en radians ; la taille d'une lame accordée est sa note */
      atelier: {
        choisie() { const p = S.choix && S.W.M.piece(S.choix); return p ? { id: p.id, x: p.x, y: p.y, z: 0, sol: p.y, rz: (p.a || 0) * 180 / PI, l: p.L } : null; },
        bouger(v) {
          const p = S.choix && S.W.M.piece(S.choix); if (!p) return false;
          const e = { type: 'bouge', id: p.id, x: p.x, y: p.y };
          if (v.dx || v.dy) { e.x = r3(p.x + (v.dx || 0)); e.y = r3(p.y + (v.dy || 0)); if (!dedans(e.x, e.y)) return false; }
          if (v.drz) e.a = r3((p.a || 0) + v.drz * PI / 180);
          if (v.taille) { const s = v.taille > 0 ? 1 : -1; if (p.S.libre) e.l = r3(born(p.L * (1 + .08 * s), .3, 2.4)); else { const n = born(p.n - s, p.S.n0, p.S.n1); if (n === p.n) return false; e.n = n; } }
          emettre(e); S.sale = true; return true;
        },
        jeter() { if (S.choix && S.W.M.piece(S.choix)) { emettre({ type: 'ote', id: S.choix }); S.choix = null; S.sale = true; } },
        copier() { const p = S.choix && S.W.M.piece(S.choix); if (!p || S.W.M.pieces.length >= 60) return; const id = S.W.M.nid; emettre({ type: 'pose', id, p: { t: p.t, x: r3(born(p.x + .25, -MUR + .05, MUR - .05)), y: r3(born(p.y + .25, .45, 4)), a: p.a, n: p.n, l: p.l } }); S.choix = id; S.sale = true; },
        voisine(sens) { const L = S.W.M.pieces.slice().sort((a, b) => a.x - b.x || a.y - b.y), i = L.findIndex((p) => p.id === S.choix); if (L.length) { S.choix = L[(i + sens + L.length) % L.length].id; S.sale = true; } },
        valider() { S.choix = null; S.sale = true; },
        ecran: (x, y) => ecran(x, y)
      },
      etat() { const e = S.W.M.photo(); e.billes = null; e.nb = S.W.M.billes.length; e.px = e.py = 0; e.marche = 1; return { v: 1, m: e, rang: S.rang, mien: S.mien }; },
      poser(e) { if (!e || !e.m || !Array.isArray(e.m.pieces)) return; e.m.k = Math.floor((e.m.k || 0) / (TPS * 8)) * TPS * 8 + TPS * 4 - 100; S.W = S.montre = ouvrirMonde(0, e.m, horloge()); S.rang = e.rang || 0; S.mien = e.mien || null; S.choix = null; S.sale = true; titre(); },
      quitter() { arreterDemo(); doigts.clear(); S.doigtP = null; S.neuf = null; S.choix = null; cap.x = cap.y = 0; S.W.M.px = S.W.M.py = 0; for (const b of S.W.M.billes) if (b.m === 6) { b.m = 0; b.d = null; } S.gele = true; oublier(0); rouler(null); },
      debug: { S, ecran, lieu, bouts, doigts, MOTEUR, voix, hauteur },
    };
  }
  /** miniature de l'accueil */
  function maquette(T, at) {
    const F = at.formes, m = at.matieres, g = new T.Group(), d = new T.Group(); d.scale.setScalar(.158); d.position.set(-.05, .16, 0); g.add(d); const o = (G0, q) => { const z = new T.Mesh(G0, q); z.castShadow = z.receiveShadow = true; d.add(z); return z; }, C = [(X0 + X1) / 2, (YB + YH) / 2], L = X1 - X0, Hh = YH - YB;
    o(F.pose(new T.BoxGeometry(L, Hh, .1), [C[0], C[1], -.05]), new T.MeshStandardMaterial({ color: 0x16306e, roughness: .3, metalness: .2 })); o(F.fusion([F.pose(new T.BoxGeometry(L + .6, .3, .6), [C[0], YH + .15, .1]), F.pose(new T.BoxGeometry(L + .6, .3, .6), [C[0], YB - .15, .1]), F.pose(new T.BoxGeometry(.3, Hh, .6), [X0 - .15, C[1], .1]), F.pose(new T.BoxGeometry(.3, Hh, .6), [X1 + .15, C[1], .1]), F.pose(new T.BoxGeometry(.3, 1.6, 1.4), [X0 - .4, -.4, 0]), F.pose(new T.BoxGeometry(.3, 1.6, 1.4), [X1 + .4, -.4, 0])]), m.noyer({ ech: .5 }));
    const P = (PARCOURS[1] || PARCOURS[0]).pieces(), ac = [], bo = [], la = []; for (const p of P) { MOTEUR.preparerPiece(p); if (p.S.rond) la.push(F.pose(new T.SphereGeometry(p.L, 12, 6, 0, 2 * PI, 0, PI / 2), [p.x, p.y, .1], [PI / 2, 0, 0])); else (p.t === 'bois' ? bo : ac).push(F.pose(new T.BoxGeometry(p.L, .1, .36), [p.x, p.y, .27], [0, 0, p.a])); } if (ac.length) o(F.fusion(ac), m.acier()); if (bo.length) o(F.fusion(bo), m.noyer({ teinte: 0xffb888 }));
    la.push(F.pose(new T.CylinderGeometry(.24, .24, 4.4, 10), [VIS_X, 2.3, .2]), F.pose(new T.TorusGeometry(2.0, .03, 5, 40), [0, 2.35, .02]), F.pose(new T.TorusGeometry(1.0, .03, 5, 32), [0, 2.35, .02])); o(F.fusion(la), m.laiton()); o(F.fusion([[.6, 3.2], [-1.4, 2.9], [1.9, 2.0], [-2.4, .5], [1.0, .45]].map((q) => F.pose(new T.SphereGeometry(.13, 12, 8), [q[0], q[1], .3]))), m.acier()); return g;
  }
  const preparer = [() => A.ciel(CIEL), (rendu) => rendu && A.environnement(rendu, CIEL)];
  LU.instruments.push({ maquette, preparer, id: ID, nom: 'La Rouleuse de billes', geste: 'Pose une pièce sous les billes. Pousse le panneau pour le pencher.', capteurs: ['mouvement'], disque: false, creer });
})();
