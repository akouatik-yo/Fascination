/* Les Îles de la casserole · banc « L'île qui naît » (il-ile.js).
   La nuit, sous vingt mètres d'eau, la lave travaille déjà. Les jets de cendre bâtissent un cône (tir parabolique, angle de repos),
   l'île perce, puis les coulées descendent vers la mer (il-lave.js). Tout le relief vient de ces dépôts : rien n'est posé d'avance
   au-dessus de l'eau. Le temps de la lave est accéléré (ACCEL), son refroidissement aussi (FROID) : la légende le dit. */
(function (IL) {
  'use strict';
  const N = IL.noyau, ACCEL = 24, FROID = 12, H = 1 / 30;
  const B = N.borne, D = N.doux, BRECHE = -0.12;   // la brèche du cratère : azimut (0 au sud), face au regard de départ

  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: IL.rendu.budget(ctx.qualite) }), gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    let rendu = IL.rendu.creer(gl, { qualite: ctx.qualite, pano: creer.pano }), W = 1, HH = 1, mort = false, eveille = true, pause = false;
    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { rendu = null; }, restaure() { rendu = IL.rendu.creer(gl, { qualite: ctx.qualite }); rendu.taille(W, HH); } }) : null;
    const reg = { heure: 21, alim: 1, fluide: 1, froid: 1, vent: 7, mer: 0, feu: 1, vue: 'large', vitesse: 1 };
    const cam = { cible: [0, 20, 0], dist: 1000, azimut: -0.3, elev: 0.05, fov: 0.72, decale: 0 };
    let c, L, alea, ts, ta, tVue, reste, jets, etinc, cendre, panaches, bouches, boucheTap, dernierGeste = -99, tJet, tRepos, tVap, vigueur, haut, seme = 7, scenario = 'naissance', fini, reserve = 0;

    let avance = 0;
    function neuf(graine, depart, direct) {
      seme = graine || 7; alea = N.alea(seme + 100); c = IL.terrain.mont(seme, { sommet: -20 }); c.an = 0; ts = 0; ta = 0; reste = 0; tJet = 0; tRepos = 0; tVap = 0; vigueur = 0; reserve = 0; fini = false; haut = -20;
      L = IL.lave.creer(c, { dt: 1, p: { froid: FROID, Tsol: 880, eau: 9 } }); etinc = IL.rendu.eclats(2600, 5); cendre = IL.rendu.eclats(1500, 9); panaches = []; montres = new Map(); boucheTap = [];
      bouches = [];   // { x, z, debit, de, a, coulee } : ouvertures dans le temps de la scène
      const cote = (az, r) => [Math.sin(az) * r, Math.cos(az) * r];
      const poser = (de, a, az, r, debit) => { const p = cote(az, r); bouches.push({ x: p[0], z: p[1], debit, de, a, rayon: 20 }); };
      /* sous l'eau d'abord ; puis le cratère, ouvert vers le sud, déborde ; plus tard les flancs se fendent */
      poser(-9, 30, 0.3, 14, 60); poser(-9, 26, 2.8, 70, 45); poser(-9, 24, -1.6, 90, 45); poser(-9, 16, 0.9, 60, 45);
      poser(24, 60, BRECHE, 30, 620); poser(52, 1e9, BRECHE, 34, 560); poser(38, 1e9, 0.80, 175, 430); poser(43, 175, -0.95, 185, 430); poser(50, 1e9, 1.6, 215, 280);
      poser(95, 1e9, 0.5, 330, 110); poser(150, 300, 2.4, 300, 110); poser(190, 1e9, -0.5, 340, 110);
      c.plus.fenetre = IL.terrain.fenetre(c, 1560);   // la seule partie qui change : le rendu ne recharge qu'elle
      ctx.partage && (ctx.partage.ile = c);
      avance = 0; if (depart && direct) avancer(depart); else avance = Math.round((depart || 0) / H);   // l'histoire d'avant se déroule au fil des premières images
    }
    const vents = () => [-reg.vent * 0.86, -reg.vent * 0.5];
    const solEn = (x, z) => Math.max(c.mer - 0.2, N.lireChamp(c, altis, x, z)); let altis = null, tAlt = -9;
    function relever() { altis = N.altitudes(c, altis || undefined); tAlt = ts; let m = -1e9; for (let k = 0; k < altis.length; k++) if (altis[k] > m) m = altis[k]; haut = m; }

    /* un pas de la scène (1/30 s) : jets, bouches, lave, particules */
    function pas(dt) {
      ts += dt; const v = vents();
      if (!altis || ts - tAlt > 0.4) relever();
      /* la phase des jets : l'eau de mer dans la cheminée fait exploser la lave ; elle cesse quand le cône isole la bouche */
      const force = scenario === 'naissance' ? D(6, 11, ts) * (1 - D(34, 42, ts)) * reg.alim : 0; vigueur = force;
      if (force > 0.01) {
        reserve += IL.terrain.deblayer(c, 0, 0, 82, B(haut * 0.22, -14, 26)) + IL.terrain.deblayer(c, -210, -130, 46, B(haut * 0.4, -10, 60)) + [120, 190, 260, 330].reduce((s, r) => s + IL.terrain.deblayer(c, Math.sin(BRECHE) * r, Math.cos(BRECHE) * r, 52, 17 - r * 0.045), 0); const nb = Math.max(1, Math.round(3.4 * force)), azB = Math.PI / 2 - BRECHE; for (let q = 0; q < nb; q++) {
          /* la lave qui sort par la brèche emporte la cendre tombée devant elle : ce côté reste ouvert */
          let az = alea() * 6.2832; if (Math.abs(Math.atan2(Math.sin(az - azB), Math.cos(az - azB))) < 0.62 && alea() < 0.93) az += Math.PI * (0.6 + 0.8 * alea());
          const rendu1 = Math.min(reserve, 55000); reserve -= rendu1; const pres = alea() < 0.10, b2 = alea() < 0.24, gros = alea() < 0.05; IL.terrain.jet(c, b2 ? -210 : 0, b2 ? -130 : 0, (46000 * (0.5 + alea()) * (pres ? 0.8 : 1) ) * (gros ? 2.2 : 1) + rendu1, pres ? 30 : 40 + 32 * alea(), pres ? 0.05 + 0.3 * alea() : 0.62 + 0.5 * alea(), az, [v[0] * 1.6, v[1] * 1.6], pres ? 34 : gros ? 15 : 20 + 16 * alea()); }
        tRepos += dt; if (tRepos > 0.2) { tRepos = 0; IL.terrain.eboulis(c, 0.66, 2, IL.terrain.fenetre(c, 1300)); }
        /* les doigts noirs des jets, avec leur traîne de vapeur */
        tJet -= dt; if (tJet <= 0) { tJet = 0.16 + 0.42 * alea(); const b = alea() < 0.7 ? [0, 0] : [-210, -130], az = alea() * 6.2832, y = Math.max(0, solEn(b[0], b[1])), vit = (40 + 44 * alea()) * (0.6 + 0.4 * force), inc = 0.10 + 0.62 * alea(), sec = D(0, 60, haut);
          for (let j = 0; j < 5; j++) { const vv = vit * (0.55 + 0.11 * j); cendre.lancer(b[0], y, b[1], 8, { v: vv, az: az + (alea() - 0.5) * 0.5, incl: inc, ouverture: 0.13, traine: 0.16, T: 500 + 640 * sec, taille: 6 + 2.4 * j, dure: 6.5, frein: 0.07, voile: 0.92, gonfle: 4.2, vapeur: 0.03 + 0.10 * alea(), large: 12 }); }
          etinc.lancer(b[0], y + 3, b[1], Math.round(26 * (0.25 + sec)), { v: vit * 0.95, az, incl: inc * 0.8, ouverture: 0.5, T: 1140, taille: 0.9, dure: 5, traine: 0.045, frein: 0.05, large: 8, voile: 1 });
          ctx.son.jouer('vapeur', { force: 0.4 * force, pan: 0 }); }
      }
      if (scenario === 'naissance' && force <= 0.01 && ts > 30 && ts < 52) { tRepos += dt; if (tRepos > 0.2) { tRepos = 0; IL.terrain.eboulis(c, 0.66, 2, IL.terrain.fenetre(c, 700)); } }
      if (scenario === 'naissance' && ts > 17 && ts < 46) IL.terrain.gouttes(c, 90, alea);   // les orages du panache ravinent la cendre
      /* fontaines de lave aux bouches ouvertes */
      const src = []; let debit = 0;
      for (const b of bouches.concat(boucheTap)) {
        const k = D(b.de, b.de + 5, ts) * (1 - D(b.a - 8, b.a, ts)); if (k <= 0.01) continue; const q = b.debit * k * reg.alim * (0.72 + 0.28 * Math.sin(ts * 0.37 + b.x) + 0.12 * Math.sin(ts * 1.9 + b.z)); src.push({ x: b.x, z: b.z, debit: q, rayon: b.rayon }); debit += q;
        const y0 = N.lireChamp(c, altis, b.x, b.z), y = b.y == null ? y0 : b.y + (y0 - b.y) * Math.min(1, dt / 0.45); b.y = y; b.k = k;
        if (y > c.mer + 4) { b.sem = (b.sem || 0) + dt * q * 1.5; const m = b.sem | 0; b.sem -= m; if (m) etinc.lancer(b.x, y + 1, b.z, m, { v: 17 + 13 * k + 7 * Math.sin(ts * 1.3 + b.z), incl: 0.10, ouverture: 0.5, T: 1150, taille: 0.75, dure: 4.5, traine: 0.05, frein: 0.06, large: 10 }); }
      }
      L.sources = src; L.p.fluidite = reg.fluide; L.p.froid = FROID * reg.froid;
      reste += dt * ACCEL * reg.vitesse; let nb = 0; while (reste >= 1 && nb < 6) { L.pas(1); reste -= 1; nb++; } if (nb >= 6) reste = 0;
      ta += nb; if (nb && ((ta / 12) | 0) !== (((ta - nb) / 12) | 0)) L.tiedir(12);
      if (nb || force > 0) c.version++;
      etinc.pas(dt, solEn, [v[0] * 0.6, v[1] * 0.6]); cendre.pas(dt, solEn, v);
      /* la vapeur suit la chaleur que la lave donne à l'eau */
      tVap += dt; if (tVap > 0.3) { const w = L.vapeurs(5, tVap * ACCEL * reg.vitesse); tVap = 0; for (const p of panaches) p.vise = 0; for (const s of w) { const q = 1 - Math.exp(-s.q / 5e9); if (q < 0.03) continue; let m = null, dm = 230; for (const p of panaches) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < dm && !p.fixe) { dm = d; m = p; } } if (!m && panaches.length < 7) { m = { x: s.x, z: s.z, y: c.mer, q: 0, vise: 0 }; panaches.push(m); } if (m) { m.vise = Math.max(m.vise, q); m.x += (s.x - m.x) * 0.18; m.z += (s.z - m.z) * 0.18; } } }
      for (const p of panaches) p.q += (p.vise - p.q) * Math.min(1, dt * (p.vise > p.q ? 0.7 : 0.35)); panaches = panaches.filter((p) => p.q > 0.01 || p.vise > 0);
    }
    function avancer(s) { let k = Math.round(s / H) + avance; avance = 0; while (k-- > 0) pas(H); }

    /* un panache ne change ni de place, ni de force, ni de forme d'un coup : ce qu'on montre rejoint le calcul en une seconde environ */
    let montres = new Map(), nPhase = 0;
    function adoucir(pl, dt) {
      const a = 1 - Math.exp(-(dt || 0) / 0.8), vus = new Set();
      for (const p of pl) { vus.add(p.cle); let m = montres.get(p.cle); if (!m) { m = Object.assign({}, p, { q: ts < 6 ? p.q : 0, phase: (nPhase++ * 2.399 + 1.3) % 6.283 }); montres.set(p.cle, m); } for (const k of ['x', 'y', 'z', 'q', 'r', 'h', 'rouge', 'noir']) m[k] += (p[k] - m[k]) * a; }
      for (const [k, m] of montres) if (!vus.has(k)) { m.q -= m.q * a; if (m.q < 0.015) montres.delete(k); }
      pl.length = 0; for (const m of montres.values()) pl.push(m); pl.sort((x, y) => y.q - x.q);
    }

    /* ce que le rendu doit savoir */
    function scene(t, dt) {
      const pl = panaches.map((p) => ({ cle: p, x: p.x, y: c.mer, z: p.z, q: 0.35 + 0.5 * p.q, r: 20 + 20 * p.q, h: 210 + 330 * p.q, rouge: 0.08 + 0.42 * p.q, noir: 0 })).map((p, i) => { p.q *= Math.min(1, panaches[i].q * 6); return p; });
      const y0 = Math.max(c.mer, haut - 30);
      if (vigueur > 0.02) pl.push({ cle: 'jets', x: 0, y: c.mer - 2, z: 0, q: 1.05 * Math.min(1, vigueur * 1.4), r: 46 + 34 * vigueur, h: 520 + 620 * vigueur, rouge: 0.35 + 0.9 * D(-5, 40, haut), noir: 0.18 + 0.30 * D(0, 60, haut) });
      const ou = bouches.concat(boucheTap).filter((b) => b.k > 0.05 && b.y > c.mer + 4 && ts > b.de && ts < b.a); if (ou.length) { const n = ou.length; pl.push({ cle: 'cratere', x: 0, y: Math.max(N.lireChamp(c, altis, 0, 0) - 4, c.mer), z: 0, q: 0.13 + 0.02 * n, r: 46, h: 1000, rouge: 0.8, noir: 0.1 }); }
      adoucir(pl, dt); const foyers = panaches.map((p) => ({ x: p.x, z: p.z, r: 40 + 70 * p.q, q: Math.min(1, p.q * 1.3) })); const bout = (scenario === 'naissance' ? D(0.5, 8, ts) * (1 - D(24, 34, ts)) : 0); if (bout > 0.02) foyers.push({ x: 0, z: 0, r: 60 + 150 * bout, q: bout * 0.95 }, { x: -210, z: -130, r: 40 + 60 * bout, q: bout * 0.7 });
      const plan = reg.vue === 'coupe' ? { normale: [Math.sin(BRECHE), Math.cos(BRECHE)], d: 20, conduits: bouches.concat(boucheTap).filter((b) => b.k > 0.05).slice(0, 4).map((b) => ({ x: b.x, z: b.z, y: b.y, k: b.k })) } : null;
      return { coupe: plan, sousMer: reg.vue === 'plongee', champ: c, lave: L, cam: camera(dt), heure: reg.heure, t, dt, couv: 0.31, voile: 0.55, graine: 0.62, vent: vents(), panaches: pl, foyers, etincelles: etinc.liste, cendres: cendre.liste, houle: 0.65, brume: 1.25, feu: reg.feu, courant: 1, trouble: [0, 0, 0] };
    }
    /* la caméra recule et monte à mesure que l'île grandit, puis tourne lentement ; un geste la prend, elle attend 25 s avant de repartir */
    const VUES = { large: { dist: 1080, elev: 0.092, y: 70 }, pres: { dist: 620, elev: 0.10, y: 30 }, eau: { dist: 520, elev: 0.020, y: 26 }, ciel: { dist: 1500, elev: 0.95, y: 10 }, plongee: { dist: 48, elev: 0.13, y: -26, lave: 1 }, coupe: { dist: 1500, elev: 0.16, y: -70 } };
    /* la lave qui travaille sous l'eau, face au regard : où plonger */
    let sm = null, tSm = -9;
    function sousMarine() { if (sm && ts - tSm < 4) return sm; tSm = ts; let m = 0, P = null; const F = c.plus.fenetre, a = Math.sin(cam.azimut), b = Math.cos(cam.azimut); for (let j = F[1]; j <= F[3]; j += 2) for (let i = F[0]; i <= F[2]; i += 2) { const k = j * c.l + i; if (c.lave[k] < 0.3) continue; const h = N.altitude(c, k) - c.mer; if (h > -7 || h < -60) continue; const X = c.x0 + i * c.cote, Z = c.z0 + j * c.cote, g = Math.min(4, c.lave[k]) * (L.ouvert[k] + 0.1) * Math.max(0, X * a + Z * b) / (12 - h); if (g > m) { m = g; P = [X, Z, h]; } } if (P && (!sm || Math.hypot(P[0] - sm[0], P[1] - sm[1]) > 60)) sm = P; if (!sm) sm = [a * 420, b * 420, -24]; VUES.plongee.y = c.mer + Math.max(-40, Math.min(-13, sm[2] + 2)); return sm; }
    let camAuto = true; const AZ = -0.3;
    function camera(dt) {
      if (camAuto && ts - dernierGeste > 25 && !orb.touche()) {
        const g = scenario === 'naissance' ? D(6, 46, ts) : 1, v = VUES[reg.vue] || VUES.large, etroit = B(1.15 / Math.max(0.35, W / HH), 1, 1.75), k = 1 - Math.exp(-Math.min(0.6, dt || 0.016) * (dernierGeste < 0 ? 40 : 0.5));
        const vis = { dist: (reg.vue === 'plongee' ? v.dist : 720 + (v.dist - 720) * g) * (1 + (etroit - 1) * 0.42), elev: 0.045 + (v.elev - 0.045) * g, y: 26 + (v.y - 26) * g };
        cam.dist += (vis.dist - cam.dist) * k; cam.elev += (vis.elev - cam.elev) * k; cam.cible[1] += (vis.y - cam.cible[1]) * k; { const q = v.lave ? sousMarine() : [0, 0]; cam.cible[0] += (q[0] - cam.cible[0]) * k; cam.cible[2] += (q[1] - cam.cible[2]) * k; } { const v2 = vis; if (Math.abs(v2.dist - cam.dist) < 0.8 && Math.abs(v2.elev - cam.elev) < 0.0006) { cam.dist = v2.dist; cam.elev = v2.elev; if (Math.abs(vis.y - cam.cible[1]) < 0.8) cam.cible[1] = vis.y; if (!v.lave && Math.hypot(cam.cible[0], cam.cible[2]) < 0.8) cam.cible[0] = cam.cible[2] = 0; } }   // arrivée : la caméra se pose pour de bon
        if (!ctx.reduit) { const T = (inst.tt || 0) - 60; if (T > 0) { const u = T % 44; if (u < 16) cam.azimut += (dt || 0) * 0.016 * Math.sin(u / 16 * Math.PI) * (Math.floor(T / 44) % 2 ? -1 : 1); } }   // la caméra avance par moments, puis se pose : l'image gardée sert alors
      }
      const m = ctx.marges(); cam.decale = B((m.bas - m.haut) / HH * 0.6, -0.2, 0.2) - (W < HH ? 0.10 : 0.02);
      return cam;
    }
    /* toucher la roche : une bouche s'ouvre */
    function viser(px, py) {
      const m = N.camera(cam, W / HH), u = px / hote.clientWidth * 2 - 1, w = 1 - py / hote.clientHeight * 2 - m.decale, d = [0, 1, 2].map((i) => m.avant[i] + m.droite[i] * u * m.tan[0] + m.haut[i] * w * m.tan[1]), n = Math.hypot(...d); let s = 5;
      for (let q = 0; q < 900; q++) { const x = m.oeil[0] + d[0] / n * s, y = m.oeil[1] + d[1] / n * s, z = m.oeil[2] + d[2] / n * s, h = N.lireChamp(c, altis, x, z); if (y < h) return { x, y: h, z }; if (y < c.mer) return null; s += Math.max(1.5, (y - h) * 0.4); if (s > 9000) return null; }
      return null;
    }
    const orb = N.orbite(hote, cam, { elev: [0.012, 1.4], dist: [160, 5200], touche() { dernierGeste = ts; ctx.emettre('geste'); },
      tap(px, py) { const p = viser(px, py); if (!p || p.y < c.mer + 3) return; if (boucheTap.length >= 5) boucheTap.shift(); boucheTap.push({ x: p.x, z: p.z, debit: 85, de: ts, a: ts + 75, rayon: 14, tap: 1 }); ctx.son.jouer('lave', { force: 0.7 }); ctx.emettre('action'); } });

    /* sauvegarde : le mont sous-marin se recalcule de sa graine ; on ne garde que la fenêtre qui change, en entiers de 16 bits */
    const couches = () => ({ roche: c.roche, sable: c.sable, lave: c.lave, chaleur: c.chaleur, T: L.T, peau: L.peau, reste: L.reste, ouvert: L.ouvert, vx: L.vx, vz: L.vz });
    function serrer() { const F = c.plus.fenetre, m = (F[2] - F[0] + 1) * (F[3] - F[1] + 1), o = { F }; const K = couches(); for (const nom in K) { const s = K[nom], u = new Uint16Array(m), lg = nom === 'peau', v = (k) => (lg ? Math.log(1 + s[k]) : s[k]); let a = 1e9, b = -1e9, q = 0; for (let j = F[1]; j <= F[3]; j++) for (let i = F[0]; i <= F[2]; i++) { const x = v(j * c.l + i); if (x < a) a = x; if (x > b) b = x; } for (let j = F[1]; j <= F[3]; j++) for (let i = F[0]; i <= F[2]; i++) u[q++] = b > a ? Math.round((v(j * c.l + i) - a) / (b - a) * 65535) : 0; o[nom] = { a, b, u: N.coder(u) }; } return o; }
    function desserrer(o) { const F = o.F, K = couches(); for (const nom in K) { if (!o[nom]) continue; const s = K[nom], { a, b } = o[nom], u = N.decoder(o[nom].u); let q = 0; for (let j = F[1]; j <= F[3]; j++) for (let i = F[0]; i <= F[2]; i++) { const x = a + (b - a) * u[q++] / 65535; s[j * c.l + i] = nom === 'peau' ? Math.exp(x) - 1 : x; } if (nom === 'lave') for (let k = 0; k < s.length; k++) if (s[k] < 2e-3) s[k] = 0; } c.version++; }
    const PRE = [
      { id: 'naissance', nom: 'Une île naît', phrase: 'De l’eau noire à la roche qui fume.' },
      { id: 'coulees', nom: 'La nuit des coulées', phrase: 'La lave entre dans la mer.' },
      { id: 'couchant', nom: 'Le premier couchant', phrase: 'L’île neuve, dans la lumière du soir.' },
      { id: 'aube', nom: 'L’aube noire', phrase: 'Vapeur et basalte au lever du jour.' }
    ];
    const horloge = IL.rendu.horloge(); let surplus = 0;
    let cadre = null; const sourd = ctx.qualite.ecouter(() => { if (cadre && !mort) inst.taille(...cadre); });
    const inst = {
      taille(l, h, dpr) { cadre = [l, h, dpr]; const q = toile.tailler(l, h, dpr, ctx.qualite.echelle); W = q.w; HH = q.h; if (rendu) rendu.taille(W, HH); },
      image(t, dt) {
        if (!eveille || mort) return; dt = horloge(t, dt);
        /* pas fixe de 1/30 s, autant qu'il en faut : le rythme ne dépend pas de la cadence. Garde-fou : 150 ms de calcul par image */
        if (avance > 0) { const fin = performance.now() + 24; while (avance > 0 && performance.now() < fin) { avance--; pas(H); } }
        if (!pause) { const fin = performance.now() + 60; surplus += dt; while (surplus >= H) { pas(H); surplus -= H; if (performance.now() > fin) { surplus = 0; break; } } inst.tt = (inst.tt || 0) + dt; }
        if (rendu && !(garde && garde.estPerdu())) rendu.dessiner(scene(inst.tt || 0, dt));
        if (ctx.son.ambiance) { const a = pause ? 0 : 1, pr = B(900 / Math.max(300, cam.dist), 0.4, 1.4), fe = B(bouches.concat(boucheTap).reduce((s, b) => s + (b.k > 0.05 && b.y > c.mer ? b.k : 0), 0) * 0.35 + vigueur, 0, 1), va = B(panaches.reduce((s, p) => s + p.q, 0) * 0.4 + vigueur * 0.8, 0, 1); ctx.son.ambiance('mer', 0.5); ctx.son.ambiance('lave', a * fe * 0.8 * pr); ctx.son.ambiance('feu', a * fe * 0.7 * pr); ctx.son.ambiance('vapeur', a * va * 0.7 * pr); }
      },
      pause(o) { pause = !!o; }, enPause: () => pause, avancer(s) { avancer(s); },
      regler(k, v) { if (k === 'mer') { reg.mer = v; c.mer = v; c.version++; } else if (k === 'vue') { reg.vue = v; dernierGeste = -99; } else reg[k] = v; },
      reglages: () => [
        { cle: 'alim', nom: 'Alimentation', type: 'curseur', min: 0, max: 2.5, pas: 0.05, valeur: reg.alim, unite: '×', groupe: 'principal' },
        { cle: 'fluide', nom: 'Fluidité de la lave', type: 'curseur', min: 0.05, max: 4, pas: 0.05, valeur: reg.fluide, unite: '×', groupe: 'principal' },
        { cle: 'heure', nom: 'Heure', type: 'curseur', min: 0, max: 24, pas: 0.1, valeur: reg.heure, unite: 'h', groupe: 'principal' },
        { cle: 'vue', nom: 'Regard', type: 'choix', valeur: reg.vue, groupe: 'vue', options: [{ id: 'large', nom: 'Au large' }, { id: 'eau', nom: 'Au ras de l’eau' }, { id: 'pres', nom: 'De près' }, { id: 'ciel', nom: 'Du ciel' }, { id: 'plongee', nom: 'Sous la mer' }, { id: 'coupe', nom: 'En coupe' }] },
        { cle: 'froid', nom: 'Refroidissement', type: 'curseur', min: 0.2, max: 4, pas: 0.1, valeur: reg.froid, unite: '×', groupe: 'avance' },
        { cle: 'vent', nom: 'Vent', type: 'curseur', min: 0, max: 14, pas: 0.5, valeur: reg.vent, unite: 'm/s', groupe: 'avance' },
        { cle: 'mer', nom: 'Niveau de la mer', type: 'curseur', min: -40, max: 60, pas: 1, valeur: reg.mer, unite: 'm', groupe: 'avance' },
        { cle: 'vitesse', nom: 'Vitesse de la lave', type: 'curseur', min: 0.1, max: 2, pas: 0.1, valeur: reg.vitesse, unite: '×', groupe: 'temps' }
      ],
      prereglages: () => PRE,
      appliquer(id) { reg.alim = reg.fluide = reg.froid = reg.feu = reg.vitesse = 1; reg.mer = 0; reg.vue = 'large'; dernierGeste = -99; reg.heure = { naissance: 21, coulees: 22.5, couchant: 18.25, aube: 6.35 }[id] || 21; neuf(id === 'naissance' ? 7 : 7 + PRE.findIndex((p) => p.id === id), id === 'naissance' ? 5 : 75); ctx.emettre('neuf'); ctx.emettre('reglages'); },
      legende: () => (reg.vue === 'coupe' ? 'En coupe : les couches sont les vrais dépôts ; conduits et chambre de magma sont un schéma' : (ts < 45 && scenario === 'naissance' ? 'Naissance résumée : des mois en une minute' : 'Lave accélérée ' + Math.round(ACCEL * reg.vitesse) + ' fois, refroidissement ' + Math.round(ACCEL * FROID * reg.froid * reg.vitesse) + ' fois')),
      etat: () => (avancer(0), { v: 1, banc: 'ile', reg: Object.assign({}, reg), cam: JSON.parse(JSON.stringify(cam)), ts, relief: serrer(), t0: L.t, bilan: L.bilan, plusBilan: c.plus.bilan, bouches, boucheTap, seme }),
      restaurer(e) { if (!e) return; Object.assign(reg, e.reg || {}); if (e.cam) { Object.assign(cam, e.cam); dernierGeste = e.ts || 0; } if (e.relief) { neuf(e.seme); desserrer(e.relief); L.t = e.t0; Object.assign(L.bilan, e.bilan); Object.assign(c.plus.bilan, e.plusBilan || {}); L.reprendre(); ts = e.ts; bouches = e.bouches.map((b) => Object.assign({}, b, { a: b.a == null ? 1e9 : b.a })); boucheTap = e.boucheTap || []; altis = null; pas(H); } ctx.emettre('neuf'); },
      actif(o) { eveille = !!o; },
      async photo(largeur) { const w0 = W, h0 = HH, w = Math.min(4096, largeur || 2048), h = Math.round(w * h0 / w0); toile.canvas.width = w; toile.canvas.height = h; W = w; HH = h; rendu.taille(w, h, 2); rendu.dessiner(Object.assign(scene(inst.tt || 0, 0), { finesse: 'posee' })); const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').drawImage(toile.canvas, 0, 0); toile.canvas.width = w0; toile.canvas.height = h0; W = w0; HH = h0; rendu.taille(w0, h0); rendu.dessiner(scene(inst.tt || 0, 0)); return k; },
      detruire() { mort = true; sourd && sourd(); orb.retirer(); if (garde) garde.detruire(); if (rendu) rendu.detruire(); toile.canvas.remove(); },
      get champ() { return c; }, get lave() { return L; }, cam, get rendu() { return rendu; }, get temps() { return ts; }, get panaches() { return panaches; }
    };
    neuf(7, 5);
    return inst;
  }
  IL.bancs.ile = { id: 'ile', nom: 'L’île qui naît', phrase: 'La nuit, la lave entre dans la mer. Touche la roche : une bouche s’ouvre.', creer,
    programmes: () => IL.rendu.programmes(), tard: () => IL.rendu.programmes(true),
    donnees: async () => { const T = IL.terrain; if (T.cuits.mont[7]) return; const r = await N.travail('reliefs', { planchers: [7], monts: [7] }); if (r) { Object.assign(T.cuits.plancher, r.plancher); Object.assign(T.cuits.mont, r.mont); } } };
})(window.IL);
