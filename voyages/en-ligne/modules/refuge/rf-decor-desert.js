/* Le refuge vivant — rf-decor-desert.js (agent D) : le village des grès (v2, low poly doux) et le refuge.
   Une falaise de grès en amphithéâtre, ouverte sur les dunes. Seize niches familiales sur quatre étages et la salle
   commune au pied, vues en diorama TOUJOURS ouvert : la façade (grès peint en strates, plan z = −5) est percée de
   l'ouverture de chaque pièce ; derrière, une petite voûte creusée, sol plat au niveau exact du plancher, nid de fibres.
   Corniches en saillie (dessus exactement à N_SOL[e]), talus, coulée, marches de rochers ; cheminées et passages
   restent dans la roche. Au pied : place de sable peint, bauge, mare et joncs, dattiers, figuiers de Barbarie, melons,
   agrès ; un éperon percé d'un tunnel mène aux dunes ; toile peinte au loin. Mise en page, graphe, cellules, sources et
   agrès : ceux de la v1. Kit et matériau commun : refuge2/KIT-LOWPOLY.md (rf-kit-decor.js, section v2).

   Agrès (decor.agres[k] = { id, type, nom, ancres: [{x,y,z,role}], etat, animer(t, etat) }) :
   - glissade   « La coulée de sable »    ancres haut, bas              état { glisse 0..1 } (traînée de sable)
   - arche      « L'arche »               ancres avant, apres, sommet   —
   - bascule    « La pierre branlante »   ancres boutA, boutB, pivot    état { inclinaison −1..1 } (−1 : bout A en bas)
   - empilement « L'éboulis de galets »   ancres = galets               état { galets: [{x,y,z}] } (posés par l'esprit)
   - guet       « La dalle du guet »      ancres bout                   —
   - chanteuse  « La pierre qui chante »  ancres trou, devant           état { chant 0..1 } (lueur et souffle de sable)
   - tourbillon « Le tourbillon »         ancres centre                 état { force 0..1 } (grains qui tournent)
   - ballon     « La coloquinte »         ancres position               état { x, z, angle } (on la pousse)
   - balancoire « La racine suspendue »   ancres accroche, siege        état { angle (rad) }
   - tunnel     « Le tunnel de l'éperon » ancres entree, sortie         —
   Sources : dattiers (dattes tombées au pied ; secouer() en fait tomber), figuiers de Barbarie (figues au bord des
   raquettes), melons (au frais près de la source). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.decors = RF.decors || {};
  const ZC = -5;                 // plan de coupe (face avant de la tranche des niches)
  const CADRE = { x0: -15, x1: 15, y0: -2, y1: 8.4 };   // fenêtre de la peau avant (dissoluble)
  const H0 = 10;                 // hauteur de la falaise au droit des niches
  const S0 = 16, RA = 11, SMAX = 32;   // partie droite puis ailes en arc (rayon RA)
  const BAUGE = { x: 0, z: 1.4, r: 1.45, prof: .42, fond: .04 };
  const MARE = { x: -3.8, z: ZC + 1.75, r: .95 };

  // ─── les niches (cellules familiales) ───
  const N_SOL = [.18, 2.55, 4.95, 7.15];
  const NICHES = [
    // étage 0 (de plain-pied)
    { e: 0, x: -12.2, w: 2.8, h: 1.25 }, { e: 0, x: -7.3, w: 3.0, h: 1.3 }, { e: 0, x: 7.3, w: 3.0, h: 1.3 }, { e: 0, x: 12.2, w: 2.8, h: 1.25 },
    // étage 1
    { e: 1, x: -12.6, w: 2.7, h: 1.2 }, { e: 1, x: -7.6, w: 3.0, h: 1.3 }, { e: 1, x: -2.6, w: 2.9, h: 1.25 }, { e: 1, x: 2.6, w: 2.9, h: 1.25 }, { e: 1, x: 7.6, w: 3.0, h: 1.3 }, { e: 1, x: 12.6, w: 2.7, h: 1.2 },
    // étage 2
    { e: 2, x: -10.2, w: 3.0, h: 1.3 }, { e: 2, x: -3.6, w: 3.0, h: 1.25 }, { e: 2, x: 3.6, w: 3.0, h: 1.25 }, { e: 2, x: 10.2, w: 3.0, h: 1.3 },
    // étage 3 (sous le rebord)
    { e: 3, x: -6.0, w: 2.6, h: .92 }, { e: 3, x: 6.0, w: 2.6, h: .92 },
  ];
  const SALLE = { e: 0, x: 0, w: 4.4, h: 1.75, salle: true };
  // cheminées (verticales : saut) et passages (tubes) entre niches, en coordonnées de bas et de haut
  const CHEMINEES = [
    { a: 1, b: 5, xa: -7.0, xb: -7.3 }, { a: 2, b: 8, xa: 7.0, xb: 7.3 }, { a: 'salle', b: 7, xa: 1.3, xb: 2.1 },
    { a: 6, b: 11, xa: -2.9, xb: -3.3 }, { a: 9, b: 13, xa: 12.1, xb: 10.9 }, { a: 11, b: 14, xa: -4.2, xb: -5.3 },
  ];
  const PASSAGES = [{ a: 4, b: 5 }, { a: 7, b: 8 }, { a: 12, b: 13 }];
  // corniches : [x0, x1, étage, profondeur]
  const CORNICHES = [[-15.6, -5.0, 1, .95], [-4.3, 14.8, 1, .9], [-14.2, -1.9, 2, .85], [1.9, 12.4, 2, .85], [-7.6, -4.4, 3, .75], [4.4, 7.8, 3, .75]];
  const entreeDe = (n) => ({ x: n.x + (n.salle ? 0 : (n.e % 2 ? .25 : -.2)), y: N_SOL[n.e] + (n.salle ? .62 : .5), rx: n.salle ? .78 : .46, ry: n.salle ? .64 : .52 });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const fract = (x) => x - Math.floor(x);
  const h1 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

  // ═════════ géographie ═════════
  // pied de falaise : (x, z) → { sd (distance signée, > 0 côté village), s (abscisse le long de la falaise) }
  function pied(x, z) {
    const ax = Math.abs(x), sg = Math.sign(x) || 1;
    if (ax <= S0) return { sd: z - ZC, s: x };
    const dx = ax - S0, dz = z - (ZC + RA); const th = Math.atan2(dx, -dz); const r = Math.hypot(dx, dz);
    return { sd: RA - r, s: sg * (S0 + RA * Math.max(0, th)) };
  }
  function base(s) {
    const a = Math.abs(s), sg = Math.sign(s) || 1;
    if (a <= S0) return { x: s, z: ZC, nx: 0, nz: 1 };
    const th = (a - S0) / RA; return { x: sg * (S0 + RA * Math.sin(th)), z: ZC + RA * (1 - Math.cos(th)), nx: -sg * Math.sin(th), nz: Math.cos(th) };
  }
  function creerGeo(KIT) {
    const { fbm2, bruit2, worley2 } = KIT;
    const Hs = (s) => { const a = Math.abs(s); const k = lisse(16, 20, a); const crete = fbm2(s * .18, 1.7, 3) * .9 + Math.max(0, fbm2(s * .05, 7.7, 2)) * 1.6; const H = Math.max(1.4, (H0 + .2 + crete * (1 - k) + k * (fbm2(s * .07, 3.1, 3) * 3.2 + 1.2)) * lisse(SMAX, SMAX - 6.5, a)); return mix(7.0 + .3 * fbm2(s * .6, 4.4, 2), H, lisse(2.3, 4.6, a)); };   // échancrure au milieu : le ciel peint au-dessus des logis
    const ENT = NICHES.concat([SALLE]).map(entreeDe);
    const RAVINES = [[-15.4, .5, .25], [-9.9, .35, .22], [-5.0, .3, .18], [5.0, .32, .2], [9.8, .4, .24], [15.3, .5, .26], [19.5, .7, .35], [-21, .8, .4], [25, .6, .3]];
    // relief de la paroi (décalage vers l'avant) et masque des alvéoles
    function relief(s, y) {
      const dOut = Math.max(Math.abs(s) - 15, y - 8.4, 0); const amp = mix(.7, 1.15, lisse(0, 2.5, dOut));
      const b = (y + s * .035 + fbm2(s * .05, y * .05, 2) * .7) / .62, f = fract(b); const ra = .4 + h1(Math.floor(b)) * .9;
      const rib = lisse(0, .18, f) * (1 - lisse(.55, .92, f)) * ra;
      const large = fbm2(s * .09, y * .11, 3) * .75 + fbm2(s * .3 + 7, y * .3, 2) * .2;
      const [w1] = worley2(s * .85, y * 1.05); const msk = lisse(-.05, .2, fbm2(s * .07 + 5, y * .07 + 2, 2));
      const taff = Math.pow(clamp(1 - w1 / .55), 2) * msk;
      let rav = 0; for (const g of RAVINES) rav += Math.exp(-(((s - g[0]) / g[1]) ** 2)) * g[2] * lisse(-1, 2, y);
      let rel = .66 + amp * (large * .95 + rib * .22 - taff * .5) - rav;
      if (Math.abs(s) <= 15.2 && y <= 8.6) rel = clamp(rel, .2, .86);
      else if (Math.abs(s) <= 17.5) rel = Math.min(rel, .85 + lisse(15.5, 17.5, Math.abs(s)) * .6);   // au droit des niches : rien ne dépasse z = −4,15 (plan proche de la vue Coupe)
      let qmin = 9;
      if (Math.abs(s) < 16) for (const e of ENT) { const dx = (s - e.x) / e.rx, dy = (y - e.y) / e.ry; const q = dy < 0 ? Math.pow(Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dy), 3.2), .5) : Math.hypot(dx, dy); if (q < qmin) qmin = q; if (q < 2.3) rel = mix(.06, rel, lisse(1.0, 2.2, q)); }
      return { rel, taff, qmin };
    }
    // sol : place, cuvette de la bauge, mare, talus, coulée, dunes
    function hauteur(x, z) {
      const p = pied(x, z); let h = .18 + fbm2(x * .12, z * .12, 3) * .1 * lisse(2, 6, p.sd);
      // dunes au loin
      const d = Math.hypot(x / 23, (z - 2) / 15);
      if (d > .9) {
        const gauchi = fbm2(x * .02, z * .02, 2) * 9; const c = Math.pow(1 - Math.abs(Math.sin(x * .11 + z * .045 + gauchi * .3)), 2.2);
        const m = .45 + .55 * (fbm2(x * .03 + 4, z * .03, 2) * .5 + .5);
        h += lisse(.9, 2.4, d) * (c * 2.6 * m + fbm2(x * .1, z * .1, 2) * .5 + 1.2 * lisse(1.5, 4, d));
      }
      // tablier de sable au pied (moins sous les niches)
      if (p.sd > -1 && p.sd < 4) h += .3 * lisse(3.2, 0, p.sd) * mix(.15, 1, lisse(14, 17, Math.abs(p.s))) + .05 * lisse(1.5, 0, p.sd);
      // dans la roche : plus bas que les planchers
      if (p.sd < 0 && p.sd > -12 && Math.abs(p.s) < SMAX - 1) h -= lisse(0, -.7, p.sd) * .7;
      // talus de sable à gauche (rampe vers la corniche de l'étage 1)
      { const dx = x + 15.7, dz = z - (ZC + 1.0); const r = Math.hypot(dx / (dx > 0 ? 1.6 : 4.4), dz / 3.8); if (r < 1) h = Math.max(h, 2.62 * Math.pow(clamp(1 - r), 1.05) + fbm2(x, z, 2) * .05); }
      // coulée de sable à droite (de la corniche de l'étage 1 au sol)
      { const ax = 15.4, az = ZC + 1.0, bx = 20.4, bz = -.2; const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz; const t = clamp(((x - ax) * vx + (z - az) * vz) / L2); const qx = ax + vx * t, qz = az + vz * t; const lat = Math.hypot(x - qx, z - qz);
        const top = mix(2.6, .1, Math.pow(t, .85)); const prof = Math.exp(-(lat * lat) / 1.3) * top - (lat < .5 ? .1 * (1 - lat / .5) * Math.sin(Math.PI * t) : 0); if (t > 0 && t < 1) h = Math.max(h, prof + .05); }
      // cuvette de la bauge et son bourrelet
      // (le sol passe juste sous la cuvette d'argile modelée par le kit)
      { const r = Math.hypot(x - BAUGE.x, z - BAUGE.z); if (r < BAUGE.r + .8) { const cu = r < BAUGE.r ? BAUGE.fond + BAUGE.prof * Math.pow(r / BAUGE.r, 2.2) * .95 : BAUGE.fond + BAUGE.prof + .04; h = mix(h, cu - .05, lisse(BAUGE.r + .78, BAUGE.r + .56, r)); } }
      // mare de la source
      { const r = Math.hypot(x - MARE.x, z - MARE.z); if (r < MARE.r + .5) h = mix(h, -.12 + .22 * (r / MARE.r) ** 2, lisse(MARE.r + .5, MARE.r - .1, r)); }
      return h;
    }
    return { Hs, relief, hauteur, ENT };
  }

  // ═════════ la création (v2, low poly doux, diorama toujours ouvert) ═════════
  // La falaise est une façade de grès peint (strates), percée au plan z = ZC des ouvertures des pièces : on voit dedans,
  // toujours. Chaque pièce est une petite voûte creusée (sol plat au niveau exact du plancher, fond, plafond), nid de
  // fibres, dattes en réserve, lueur chaude la nuit. Corniches en saillie aux étages (dessus exactement à N_SOL[e]),
  // cheminées et passages ouverts. Au pied : place de sable peint (pistes damées), bauge, mare et joncs, dattiers,
  // figuiers, melons, agrès ; dunes et toile peinte au loin. Mise en page, graphe, cellules, sources et agrès : ceux de
  // la v1 (la société en dépend). Matériau commun du kit (KIT-LOWPOLY.md) : 3 textures (façade, sol, toile).
  function* peindreSol(THREE, R, opts, rnd) {
    const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { alpha: false });
    const SX = N / (R[2] - R[0]), SZ = N / (R[3] - R[1]);
    const X = (x) => (x - R[0]) * SX, Z = (z) => (R[3] - z) * SZ;       // flipY : rangée 0 = z max
    c.fillStyle = '#e9c99a'; c.fillRect(0, 0, N, N);
    const tache = (x, z, rx, rz, rgb, a) => { c.save(); c.translate(X(x), Z(z)); c.scale(rx * SX, rz * SZ); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.55, `rgba(${rgb},${a * .5})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < 70; i++) { yield; tache(R[0] + rnd() * (R[2] - R[0]), R[1] + rnd() * (R[3] - R[1]), 1 + rnd() * 3, .6 + rnd() * 2, rnd() < .5 ? '250,226,184' : '206,160,112', rnd() < .5 ? .45 : .3); }
    tache(0, 2, 15, 6, '246,222,184', .45);
    c.lineCap = 'round';
    for (const [ax, az, bx, bz] of opts.pistes) { yield; c.strokeStyle = 'rgba(196,150,104,.07)'; c.lineWidth = .9 * SX; c.beginPath(); c.moveTo(X(ax), Z(az)); c.lineTo(X(bx), Z(bz)); c.stroke(); }
    for (const [ax, az, bx, bz] of opts.pistes) { yield; c.strokeStyle = 'rgba(246,224,190,.06)'; c.lineWidth = .3 * SX; c.beginPath(); c.moveTo(X(ax), Z(az)); c.lineTo(X(bx), Z(bz)); c.stroke(); }
    yield; { const g = c.createLinearGradient(0, Z(opts.zc + 2.2), 0, Z(opts.zc)); g.addColorStop(0, 'rgba(150,96,62,0)'); g.addColorStop(1, 'rgba(150,96,62,.5)'); c.fillStyle = g; c.fillRect(0, Z(opts.zc + 2.2), N, Z(opts.zc) - Z(opts.zc + 2.2) + 4); }
    for (const t of opts.contacts) { yield; tache(t.x + .05, t.z + .04, t.rx, t.rz, '110,70,44', t.k); }
    tache(opts.bauge.x, opts.bauge.z, opts.bauge.r + .9, opts.bauge.r + .7, '150,100,64', .35);
    tache(opts.mare.x, opts.mare.z, opts.mare.r + 1.5, opts.mare.r + 1.1, '130,104,70', .5);
    for (let i = 0; i < 1300; i++) { yield;
      const x = rnd() * N, y = rnd() * N, L = 10 + rnd() * 34, a = -.15 + (rnd() - .5) * .3, w = 1 + rnd() * 1.6; const dx = Math.cos(a) * L, dy = Math.sin(a) * L, b = (rnd() - .5) * 10;
      c.strokeStyle = 'rgba(255,244,218,.2)'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + b, x + dx, y + dy); c.stroke();
      c.strokeStyle = 'rgba(170,120,80,.12)'; c.lineWidth = w * .8; c.beginPath(); c.moveTo(x, y + w * 1.6); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + b + w * 1.6, x + dx, y + dy + w * 1.6); c.stroke();
    }
    for (let i = 0; i < 9000; i++) { yield; c.fillStyle = rnd() < .5 ? `rgba(150,108,72,${.1 + rnd() * .2})` : `rgba(255,248,230,${.15 + rnd() * .3})`; const s = .8 + rnd() * 1.8; c.fillRect(rnd() * N, rnd() * N, s, s); }
    for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [N, 0, N - 60, 0], [0, 0, 0, 60], [0, N, 0, N - 60]]) { yield; const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(233,201,154,1)'); g.addColorStop(1, 'rgba(233,201,154,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  }

  function* creerG(THREE, KIT, graine) {
    KIT = KIT && KIT.materiauLP ? KIT : RF.kit; KIT.init(THREE); KIT.assurerU();
    const t0 = performance.now(); const etapes = {}; let tEt = t0; const etape = (n) => { const t = performance.now(); etapes[n] = Math.round(t - tEt); tEt = t; };
    const r = KIT.alea(graine ?? 7); const LP = KIT.lp, C = LP.couleur;
    const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], kC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const geo = creerGeo(KIT); const { Hs, hauteur } = geo;
    const racine = new THREE.Group(); racine.name = 'village-des-gres';
    const ajouter = (m, nom) => { if (nom) m.name = nom; racine.add(m); return m; };
    const EL = .52;
    const lotGres = KIT.lot('gres'), lot = KIT.lot('village'), lotSouple = KIT.lot('vegetation');
    const RECT_G = [-34, -1.5, 34, 13];
    yield; const matGres = KIT.materiauLP({ carte: yield* peindreGres(THREE, RECT_G, KIT.alea(57), { W: 2048, H: 512, frequence: 2.4, amplitude: .9, pente: 6, lavis: 2, taches: 1.3 }), carteRect: RECT_G, carteAxe: 'xy' });
    const contacts = [], obstacles = [];
    const semer = (L, g0, mats, cols) => { const b = g0.index ? g0.toNonIndexed() : g0; mats.forEach((m, i) => { const h = b.clone().applyMatrix4(m); if (cols) { if (!h.attributes.color) LP.colorer(h, () => [1, 1, 1]); const c = h.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * cols[i][0], c.getY(k) * cols[i][1], c.getZ(k) * cols[i][2]); } L.ajouter(h); }); };
    const inverserSi = (g, fn) => { g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let i = 0; i < n.count; i++) s += fn(n.getX(i), n.getY(i), n.getZ(i), p.getX(i), p.getY(i), p.getZ(i)); if (s < 0) { for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), cc = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, cc); } g.computeVertexNormals(); } return g; };
    const touffe = (L, x, y, z, s, brins, H, couleurs, souple) => { const [c0, c1] = couleurs.map(C); const rr = KIT.alea(Math.floor(Math.abs(x * 97 + z * 13)) + 1);
      for (let i = 0; i < brins; i++) { const a = i / brins * 6.283 + rr() * .6, h = H * (.6 + rr() * .5) * s; const g = LP.lame(h, (.04 + rr() * .03) * s * 1.4, (rr() - .3) * .5); g.rotateY(a); g.translate(x + Math.cos(a) * .04 * s, y, z + Math.sin(a) * .04 * s);
        LP.colorer(g, (px, py) => mixC(c0, c1, clamp((py - y) / h))); LP.souplesse(g, (px, py) => souple * ((py - y) / (H * s)) ** 2); L.ajouter(g); } };
    const grilleTri = (nu, nv, P) => { const pos = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); if (!A || !B || !Cc || !D) continue; pos.push(...A, ...B, ...Cc, ...B, ...D, ...Cc); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };

    // ─── les ouvertures (pièces, cheminées, passages) au plan de la façade ───
    const toutes = NICHES.concat([SALLE]);
    const nicheDe = (id) => (id === 'salle' ? SALLE : NICHES[id]);
    const PE = 3.2;
    const ouv = (n) => ({ cx: n.x, sol: N_SOL[n.e], hx: n.w / 2, h: n.h * (n.salle ? 1.05 : 1.12) });
    const OUV = toutes.map(ouv);
    const BOY = [];   // cheminées et passages : dans la roche, non percés (la façade reste lisible)
    const BOY_VIS = [];
    for (const c of CHEMINEES) { yield; const A0 = nicheDe(c.a), B0 = nicheDe(c.b); BOY_VIS.push([c.xa, N_SOL[A0.e] + A0.h * .55, c.xb, N_SOL[B0.e] + .32, .3]); }
    for (const p of PASSAGES) { yield; const A0 = NICHES[p.a], B0 = NICHES[p.b]; const y = N_SOL[A0.e] + .32; BOY_VIS.push([A0.x + A0.w / 2 - .4, y, B0.x - B0.w / 2 + .4, y, .28]); }
    function trou(x, y) {
      let best = 9, bx = x, by = y;
      for (const o of OUV) { if (y < o.sol - .4 || Math.abs(x - o.cx) > o.hx + .6 || y > o.sol + o.h + .6) continue; const u = (x - o.cx) / o.hx, v = Math.max(0, (y - o.sol) / o.h); const q = Math.pow(Math.abs(u) ** PE + v ** PE, 1 / PE) + (y < o.sol ? (o.sol - y) * 4 : 0);
        if (q < best) { best = q; const k = 1 / Math.max(q, 1e-3); bx = o.cx + (x - o.cx) * Math.min(k, 1 / Math.max(Math.abs(u), 1e-3)); by = y < o.sol + .1 ? o.sol : o.sol + (y - o.sol) * k; if (y >= o.sol + .1) bx = o.cx + (x - o.cx) * k; } }
      for (const [ax, ay, bx2, by2, rr] of BOY) { const vx = bx2 - ax, vy = by2 - ay, L2 = vx * vx + vy * vy || 1; const t = clamp(((x - ax) * vx + (y - ay) * vy) / L2); const px = ax + vx * t, py = ay + vy * t; const d = Math.hypot(x - px, y - py); const q = d / rr;
        if (q < best) { best = q; const k = rr / Math.max(d, 1e-3); bx = px + (x - px) * k; by = py + (y - py) * k; } }
      return { q: best, x: bx, y: by };
    }

    // ─── la façade : grille (s, y) le long du pied de falaise, trouée aux ouvertures, relief doux hors des ouvertures ───
    yield; {
      const DS = .44, DY = .4; const NS = Math.round(2 * SMAX / DS);
      const ys = []; for (let y = -.6; y < 9.4; y += DY) ys.push(y);
      const NY0 = ys.length;
      const col = (i) => -SMAX + i * DS;
      const sommet = (s) => Hs(s) - .55;
      const P = (i, j) => {
        const s = col(i), b = base(s), H = Hs(s);
        if (j < NY0) {
          let y = Math.min(ys[j], sommet(s)); let x = s;
          const t = Math.abs(s) < 16.5 ? trou(s, y) : { q: 9 };
          if (t.q < 1 + .9 * Math.max(DS / 1.4, DY / 1.1)) { x = t.x; y = t.y; }
          const relief = ((.22 + .3 * KIT.fbm2(s * .17, y * .2, 3) + .12 * Math.max(0, KIT.fbm2(s * .6, y * .5, 2))) * lisse(1.05, 2.2, t.q) + .12 * lisse(15, 20, Math.abs(s)) * KIT.fbm2(s * .1, y * .1, 2)) * lisse(sommet(s) + .01, sommet(s) - .8, y) + .02;
          const bb = base(x); return [bb.x + bb.nx * relief, y, bb.z + bb.nz * relief];
        }
        const k = j - NY0 + 1; const rr = .55;
        if (k <= 3) { const a = k / 3 * Math.PI / 2; const y = H - rr + rr * Math.sin(a) + KIT.fbm2(s * .4, 9, 2) * .08 * (k / 3); const d = .02 - rr + rr * Math.cos(a); return [b.x + b.nx * d, y, b.z + b.nz * d]; }
        const d = .02 - rr - (k - 3) * 1.6; const creux = 1 - lisse(2.3, 4.6, Math.abs(s)); return [b.x + b.nx * d, H + KIT.fbm2(s * .2, k * .3, 3) * .3 * Math.min(1, (k - 3) / 2) - creux * 3.2 * Math.pow((k - 3) / 4, 1.6), b.z + b.nz * d];   // dans l'échancrure, le plateau descend : on voit le ciel peint
      };
      const garde = (i, j) => { if (j >= NY0 - 1) return true; const s = col(i) + DS / 2, y = ys[j] + DY / 2; if (y > sommet(s)) return true; if (Math.abs(s) >= 16.5) return true; if (trou(s, y).q < 1) return false; for (const [ds, dy] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) if (trou(s + ds * DS, y + dy * DY).q < .985) return false; return true; };
      const pos = []; const NJ = NY0 + 7;
      for (let i = 0; i < NS; i++) for (let j = 0; j < NJ - 1; j++) { yield;
        if (!garde(i, j)) continue;
        if (j < NY0 - 1 && ys[j] > sommet(col(i)) && ys[j] > sommet(col(i + 1))) continue;
        const A0 = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A0, ...B, ...Cc, ...B, ...D, ...Cc);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      inverserSi(g, (nx, ny, nz, x, y) => (y < 8 ? nz : ny));
      LP.lisser(g, .55);
      LP.colorer(g, (x, y, z, nx, ny, nz) => {
        const t = Math.abs(x) < 16.5 ? trou(x, y).q : 9;
        const bosse = clamp((z - ZC - .2) / .4); let k = (.98 + .14 * bosse + .08 * clamp(nz) + .12 * clamp(ny)) * (1 - .25 * (1 - lisse(-.4, .6, y))) * (.94 + .1 * KIT.bruit3(x * 1.3, y * 1.3, z * 1.3));
        k *= 1 - .2 * (1 - lisse(1, 1.4, t));
        const hum = Math.abs(x - MARE.x) < 1.1 && y < 2.2 ? (1 - Math.abs(x - MARE.x) / 1.1) * lisse(2.2, .4, y) * .35 : 0;
        return [k * (1 - hum), k * (1 - hum * .95), k * (1 - hum * .85)];
      });
      lotGres.ajouter(g);
    }
    // la vie de la façade : petits replats avec une plante, herbes et lianes qui pendent, trous d'hirondelle
    //   (posés sur la surface réelle par lancer de rayon ; jamais près des ouvertures ni sur les corniches)
    yield; {
      const fac = new THREE.Mesh(lotGres.liste[0]); fac.updateMatrixWorld(); const ray = new THREE.Raycaster();
      const surface = (x, y) => { ray.set(new THREE.Vector3(x, y, ZC + 6), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObject(fac, false)[0]; return h ? h.point.z : null; };
      const surCorniche = (x, y) => CORNICHES.some(([xa, xb, e]) => x > xa - .4 && x < xb + .4 && y > N_SOL[e] - 1.0 && y < N_SOL[e] + .35);
      const rv = KIT.alea(77); const feuille = LP.prisme(.07, .0, .3, 5); feuille.rotateX(-1.05); feuille.scale(1, .7, 1);
      let nL = 0, nT = 0, nV = 0;
      for (let y = .9; y < 9.3; y += .62) for (let x = -15.5; x < 15.5; x += .8) { yield;
        const px = x + rv.entre(-.3, .3), py = y + rv.entre(-.2, .2);
        if (py > Hs(px) - .9 || trou(px, py).q < 1.55 || surCorniche(px, py)) continue;
        const u = rv(); const zs = surface(px, py); if (zs === null) continue;
        if (u < .22 && nT < 60) { nT++; const rr = rv.entre(.05, .1); const g = new THREE.CircleGeometry(rr, 9); g.deleteAttribute('uv'); g.scale(1, .72, 1); g.translate(px, py, zs + .015); const h = g.toNonIndexed(); h.computeVertexNormals(); LP.colorer(h, () => C('#6a3a24')); lot.ajouter(h); }
        else if (u < .34 && nL < 26) { nL++; const w = rv.entre(.3, .55);
          const g = LP.galet(Math.floor(rv() * 999), w, .1, .24, 1, .12); LP.lisser(g, .7); g.translate(px, py, zs + .04); LP.colorer(g, (qx, qy, qz, nx, ny) => (ny > .5 ? [1.22, 1.15, 1.06] : [.82, .74, .66])); lotGres.ajouter(g);
          if (rv() < .55) { const nF = 7; const vert = rv() < .5; for (let f = 0; f < nF; f++) { const gg = feuille.clone().applyMatrix4(KIT.matrice(px + (f % 3 - 1) * .05, py + .08, zs + .1, f / nF * 6.283, .9)); LP.colorer(gg, (qx, qy) => mixC(vert ? C('#4f7a3a') : C('#8a8a48'), vert ? C('#a8c070') : C('#d8c88a'), clamp((qy - py) / .15))); lot.ajouter(gg); } }
          else touffe(lotSouple, px, py + .06, zs + .1, .8, 6, .35, ['#8a6a38', '#eed59a'], .12);
          for (let q = 0; q < 5; q++) { const h = .18 + rv() * .3; const gl = LP.lame(h, .04, (rv() - .5) * .4); gl.rotateZ(Math.PI); gl.rotateY((rv() - .5) * .6); gl.translate(px + (q / 4 - .5) * w * 1.3, py - .06, zs + .16); const nn = gl.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, .5, .87);
            LP.colorer(gl, (qx, qy) => mixC(C('#efd69c'), C('#94723e'), clamp((py - .06 - qy) / h))); LP.souplesse(gl, (qx, qy) => .08 * ((py - qy) / h) ** 2); lotSouple.ajouter(gl); } }
        else if (u < .4 && nV < 14) { nV++;   // liane verte qui pend d'une fissure
          let vx = px, vy = py; const Lv = rv.entre(.8, 1.8); for (let q = 0; q < 9; q++) { const h = .2; const gl = LP.lame(h, .07, .2); gl.rotateZ(Math.PI + (q % 2 ? .5 : -.5)); gl.translate(vx, vy, zs + .05); const nn = gl.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, .5, .87);
            LP.colorer(gl, () => mixC(C('#4a7a32'), C('#9cc060'), rv())); LP.souplesse(gl, () => .06 * (q / 9)); lotSouple.ajouter(gl); vy -= Lv / 9; vx += (rv() - .5) * .08; } }
      }
    }
    yield; etape('facade');

    // ─── les pièces ───
    const dimNiche = (n) => { const c = n.creuse || 0; return { D: (n.salle ? 1.55 : 1.35) * (1 + .08 * c), elarg: 1 + .065 * c }; };
    const sp = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), 2 / p);
    function piece(n) {
      const o = ouv(n), d = dimNiche(n), NA = 14, NT = 6, Q = 3.2;
      const P = (i, j) => { const s = Math.PI * i / NA, tau = j / NT * Math.PI / 2; const ew = 1 + (d.elarg - 1) * Math.sin(tau);
        const cx = sp(Math.cos(s), PE), cy = Math.pow(Math.max(0, Math.sin(s)), 2 / PE); const kt = Math.pow(Math.cos(tau), 2 / Q);
        return [o.cx + o.hx * cx * kt * ew, o.sol + o.h * cy * kt, ZC - d.D * Math.pow(Math.sin(tau), 2 / Q) - .002]; };
      const g = grilleTri(NA, NT, P);
      inverserSi(g, (nx, ny, nz, x, y, z) => (o.cx - x) * nx + (o.sol + o.h * .3 - y) * ny + (ZC - .5 - z) * nz);
      LP.lisser(g, .8);
      LP.colorer(g, (x, y, z, nx, ny) => { const prof = clamp((ZC - z) / d.D); const haut = clamp((y - o.sol) / o.h); const k = (1.0 - .42 * prof * (1 - prof * .25) - .3 * haut - .12 * clamp(-ny)) * (1 - .2 * (1 - lisse(0, .2, y - o.sol))); return kC(mixC(C('#e2a274'), C('#b8683e'), prof * .7 + haut * .3), k); });
      LP.lueur(g, (x, y, z) => .45 + .45 * clamp((ZC - z) / d.D) * (1 - clamp((y - o.sol) / o.h) * .5));
      const pos = []; const NF = 14; const F = (i) => { const a = Math.PI * i / NF; return [o.cx + o.hx * sp(Math.cos(a), Q) * .995 * d.elarg, o.sol + .001, ZC - d.D * Math.pow(Math.sin(a), 2 / Q) * .995]; };
      for (let i = 0; i < NF; i++) { const A0 = F(i), B = F(i + 1); pos.push(o.cx, o.sol + .001, ZC, ...B, ...A0); }
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); inverserSi(gs, (nx, ny) => ny);
      LP.colorer(gs, (x, y, z) => kC(mixC(C('#f2d6a8'), C('#c88a5c'), clamp((ZC - z) / d.D)), 1)); LP.lueur(gs, () => .4);
      return [g, gs];
    }
    // la lèvre de chaque ouverture : un boudin lisse, clair et doré (le soleil accroche les arêtes)
    for (const n of toutes) { yield;
      const o = ouv(n); const pts = []; const M = 26;
      for (let i = 0; i <= M; i++) { yield; const sA = Math.PI * i / M; pts.push({ x: o.cx + o.hx * sp(Math.cos(sA), PE) * 1.01, y: o.sol + o.h * Math.pow(Math.max(0, Math.sin(sA)), 2 / PE) * 1.01 - (i === 0 || i === M ? .02 : 0), z: ZC + .06 }); }
      const g = LP.facettes(KIT.tube(pts, (f) => .11 + .025 * Math.sin(f * 17 + n.x), 6)); LP.lisser(g, 1);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { const k = .92 + .3 * clamp(ny * .7 + nz * .4 + .2) - .25 * clamp(-ny); return kC(C('#f4d2a4'), k); });
      lot.ajouter(g);
    }
    let meshPieces = null;
    const nidsGeo = [];
    // Un nid de brins tressés : l'ombre sur le plancher, un bourrelet de trois torons qui se croisent (jamais un anneau lisse), le creux de duvet
    // plus sombre au fond, et des brins qui dépassent. De loin, on voit une coupe de paille, pas un disque clair cerclé.
    const TORONS = ['#7c5630', '#b48448', '#946a3a', '#d2a866'].map(C);
    function* nid(n, cx, sol, cz, R, k) {
      const rM = KIT.alea(4100 + k), pr = dimNiche(n).D, forme = (a) => 1 + .07 * Math.sin(a * 2 + k) + .05 * Math.sin(a * 3 + k * 1.7), plancher = (z) => mixC(C('#f2d6a8'), C('#c88a5c'), clamp((ZC - z) / pr));
      { // l'ombre du nid : une couronne posée sur le plancher, de sa couleur au large, plus sombre contre la paille
        const N = 18, pos = [], P = (i, t) => { const a = i / N * 6.2832, d = R * forme(a) * (.8 + t * .85); return [cx + Math.cos(a) * d, sol + .006, cz + Math.sin(a) * d * .8]; };
        for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const A0 = P(i, j / 2), B = P(i + 1, j / 2), Cc = P(i, (j + 1) / 2), D = P(i + 1, (j + 1) / 2); pos.push(...A0, ...B, ...Cc, ...B, ...D, ...Cc); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); inverserSi(g, (nx, ny) => ny);
        LP.colorer(g, (x, y, z) => { const a = Math.atan2((z - cz) / .8, x - cx), t = clamp((Math.hypot(x - cx, (z - cz) / .8) / (R * forme(a)) - .8) / .85); return kC(mixC(C('#8a5230'), plancher(z), lisse(.12, 1, t)), 1); }); LP.lueur(g, (x, y, z) => .4 * clamp((Math.hypot(x - cx, (z - cz) / .8) / R - .8) / .85)); nidsGeo.push(g);
      }
      for (let b = 0; b < 3; b++) { yield;
        const NS = 20, NC = 4, rr = .052, pos = [], P = (i, j) => { const a = i / NS * 6.2832, tw = a * 5 + b * 2.094 + k, v = (j + .5) / NC * 6.2832, d = R * forme(a) + Math.cos(tw) * .04; const y = sol + .05 + Math.sin(tw) * .034 + .012 * Math.sin(a * 4 + k); return [cx + Math.cos(a) * (d + Math.cos(v) * rr), y + Math.sin(v) * rr * .85, cz + Math.sin(a) * (d + Math.cos(v) * rr) * .8]; };
        for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const A0 = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A0, ...Cc, ...B, ...B, ...Cc, ...D); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); LP.lisser(g, .75);
        LP.colorer(g, (x, y, z) => { const a = Math.atan2(z - cz, x - cx); return kC(mixC(TORONS[b], TORONS[(b + 1) % 4], .5 + .5 * Math.sin(a * 11 + b * 2 + k)), .62 + .6 * clamp((y - sol) / .12)); }); nidsGeo.push(g);
      }
      { // le creux : le duvet descend vers le fond, à l'ombre du bourrelet
        const g = LP.tour([[0, .014], [R * .34, .02], [R * .66, .042], [R * .92, .085]], 14); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = forme(a); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f * .8); } } g.translate(cx, sol, cz); inverserSi(g, (nx, ny) => ny); LP.lisser(g, .9);
        LP.colorer(g, (x, y, z) => { const t = clamp(Math.hypot(x - cx, (z - cz) / .8) / R), dos = clamp((z - cz) / R * .5 + .5); return kC(mixC(C('#8d6038'), C('#d6b384'), t * t * .8 + .12 * KIT.bruit2(x * 15, z * 15)), .82 + .22 * dos); }); nidsGeo.push(g);
      }
      { // flocons de duvet et brins qui dépassent du bourrelet
        yield; for (let q = 0; q < 4; q++) { const a = rM() * 6.28, d = R * rM.entre(.3, .75), s = rM.entre(.05, .085), g = LP.galet(900 + k + q, s, s * .36, s, 1, .35); LP.lisser(g, 1); g.translate(cx + Math.cos(a) * d, sol + .03 + .035 * (d / R) ** 2, cz + Math.sin(a) * d * .8); LP.colorer(g, (x, y) => kC(C('#cfae80'), .84 + .2 * clamp((y - sol) / .1))); nidsGeo.push(g); }
        for (let q = 0; q < 11; q++) { const a = q / 11 * 6.28 + rM() * .5, L = rM.entre(.12, .22), g = LP.lame(L, .02, (rM() - .5) * .3); g.rotateZ(-Math.PI / 2 + rM.entre(.1, .55)); g.rotateY(-a + (rM() - .5) * 1.3); g.translate(cx + Math.cos(a) * R * forme(a) * .98, sol + rM.entre(.04, .1), cz + Math.sin(a) * R * forme(a) * .8); LP.colorer(g, () => kC(TORONS[q % 4], .85 + rM() * .3)); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, .9, .43); nidsGeo.push(g); }
      }
    }
    yield; {
      const rN = KIT.alea(31);
      for (const [k, n] of toutes.entries()) {
        const sol = N_SOL[n.e]; const nb = n.salle ? 0 : 1 + (n.w > 2.9 ? 1 : 0);
        for (let q = 0; q < nb; q++) {
          const cx = n.x + (nb > 1 ? (q - .5) * n.w * .44 : rN.entre(-.3, .3)), cz = ZC - .62 + rN.entre(-.06, .06), R = rN.entre(.36, .44);
          yield* nid(n, cx, sol, cz, R, k * 3 + q); yield;
          // brindilles posées sur le duvet et autour
          for (let q = 0; q < 7; q++) { const a = rN() * 6.28, d = R * rN.entre(.2, 1.25); const L = rN.entre(.12, .24); const gl = LP.lame(L, .022, .05); gl.rotateX(-Math.PI / 2 + .1); gl.rotateY(rN() * 6.28);
            gl.translate(cx + Math.cos(a) * d, sol + (d < R ? .03 + .05 * (d / R) ** 2 : .012), cz + Math.sin(a) * d * .8); LP.colorer(gl, () => kC(C('#a87e4c'), .85 + rN() * .3)); const nn = gl.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); nidsGeo.push(gl); }
        }
        if (n.salle) continue;
        const g = LP.galet(500 + k, .09, .06, .08, 1, .15); LP.lisser(g, .7); g.translate(n.x - n.w * .34, sol + .04, ZC - .95); LP.colorer(g, (x, y, z, nx, ny) => kC(C('#b49a80'), .8 + .3 * clamp(ny))); nidsGeo.push(g);
        if (k % 2 === 0) { const pl = LP.lame(.2, .06, .15); pl.rotateX(-Math.PI / 2 + .25); pl.rotateY(rN() * 6.28); pl.translate(n.x + n.w * .12, sol + .02, ZC - .28); LP.colorer(pl, (x, y) => kC(C('#f4ece0'), 1)); const nn = pl.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); nidsGeo.push(pl); }
        if (k % 3 === 1) { const pot = LP.tour([[0, 0], [.07, .005], [.09, .06], [.07, .11], [.05, .12]], 8); pot.translate(n.x - n.w * .25, sol, ZC - .4); LP.colorer(pot, (x, y) => kC(C('#b06a42'), .8 + .3 * clamp((y - sol) / .12))); nidsGeo.push(pot); }
      }
    }
    function* construirePiecesG() {
      const L = KIT.lot('pieces'); for (const n of toutes) { yield; for (const g of piece(n)) L.ajouter(g); } yield; for (const g of nidsGeo) L.ajouter(g.clone());
      const m = L.maillage(KIT.materiauLP({ double: true }));
      if (meshPieces) { meshPieces.geometry.dispose(); meshPieces.geometry = m.geometry; } else meshPieces = ajouter(m, 'pieces');
    }
    const construirePieces = () => KIT.derouler(construirePiecesG());
    yield* construirePiecesG();
    for (const [ax, ay, bx, by, rr] of BOY) { yield;   // (vide)
      const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, px = -uy, py = ux; const NA = 8, NL = Math.max(2, Math.ceil(L / .4));
      const g = grilleTri(NA, NL, (i, j) => { const th = Math.PI * i / NA, t = j / NL; return [ax + ux * L * t + px * Math.cos(th) * rr, ay + uy * L * t + py * Math.cos(th) * rr, ZC - Math.sin(th) * rr * 1.2 - .002]; });
      inverserSi(g, (nx, ny, nz) => nz);
      LP.colorer(g, (x, y, z) => kC(C('#e2b48e'), .72 + .3 * clamp((z - ZC + rr) / rr))); LP.lueur(g, () => .2); lot.ajouter(g);
    }
    yield; etape('pieces');

    // ─── corniches : dessus exactement au plancher de l'étage ───
    for (const [xa, xb, e, prof] of CORNICHES) { yield;
      const sol = N_SOL[e], zf = ZC + 1.18 + prof * .15; const NX = Math.max(4, Math.ceil((xb - xa) / .5));
      const avance = (x) => KIT.fbm2(x * .45, e * 3.1, 2) * .16 + KIT.fbm2(x * 1.6, e, 2) * .05;
      const prof2 = (x) => [[ZC - .05, sol], [zf + avance(x) - .25, sol], [zf + avance(x), sol - .1], [zf + avance(x) - .05, sol - .24], [zf + avance(x) - .4, sol - .36], [ZC - .05, sol - .62 - .1 * KIT.bruit2(x, e)]];
      const pos = []; const xs = []; for (let i = 0; i <= NX; i++) xs.push(mix(xa, xb, i / NX));
      const pts = xs.map((x, i) => { const bout = Math.min(1, Math.min(i, NX - i) / 1.2); return prof2(x).map(([z, y], k) => [x, k <= 1 || k === 5 ? y : mix(sol - .2, y, .35 + .65 * bout), k === 0 || k === 5 ? z : mix(ZC + .1, z, .3 + .7 * bout)]); });
      for (let i = 0; i < NX; i++) for (let k = 0; k < 5; k++) { yield; const A0 = pts[i][k], B = pts[i + 1][k], Cc = pts[i][k + 1], D = pts[i + 1][k + 1]; pos.push(...A0, ...Cc, ...B, ...B, ...Cc, ...D); }
      for (const [i, sg] of [[0, -1], [NX, 1]]) for (let k = 1; k < 5; k++) { yield; const A0 = pts[i][0], B = pts[i][k], Cc = pts[i][k + 1]; if (sg < 0) pos.push(...A0, ...B, ...Cc); else pos.push(...A0, ...Cc, ...B); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      inverserSi(g, (nx, ny, nz, x, y) => (y > sol - .01 ? ny : nz));
      LP.lisser(g, .6);
      LP.colorer(g, (x, y, z, nx, ny) => { const k = ny > .8 ? 1.1 : (1.02 - .25 * clamp(-ny)) * (.94 + .1 * KIT.bruit2(x * 2, y * 2)); return [k, k * .98, k * .95]; });
      lotGres.ajouter(g);
    }
    yield; etape('corniches');

    // ─── blocs de grès ───
    const bloc = (x, y, z, sx, sy, sz, gr, o) => {
      o = o || {}; let g = LP.galet(gr, 1, 1, 1, o.niveau ?? 2, .13); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i), pz = p.getZ(i); const L = Math.hypot(px, py, pz) || 1, P2 = o.P ?? 2.6; const k = L / Math.pow(Math.abs(px) ** P2 + Math.abs(py) ** P2 + Math.abs(pz) ** P2, 1 / P2); p.setXYZ(i, px * k, py * k, pz * k); }
      g.scale(sx, sy, sz); g.rotateY(o.ry ?? r() * 6.28); g.translate(x, y, z);
      if (o.paliers !== false) LP.terrasses(g, .22, .35, 0);
      g = LP.facettes(g); LP.lisser(g, .7);
      LP.colorer(g, (px, py, pz, nx, ny, nz) => { const k = (ny > .7 ? 1.18 : 1.06 + .08 * clamp(nz)) * (1 - .28 * clamp(-ny)) * (1 - .2 * (1 - lisse(-.1, .35, py - hauteur(px, pz)))); return [k, k * .98, k * .94]; });
      lotGres.ajouter(g); return g;
    };
    const poserRoc = (x, z, s, y, obst = true) => { const yy = y ?? hauteur(x, z) - s * .25; bloc(x, yy + s * .35, z, s, s * (.6 + r() * .35), s * (.8 + r() * .3), Math.floor(r() * 1000), { niveau: s < .7 ? 1 : 2 }); if (obst && y === undefined) { obstacles.push({ x, z, r: s * .95 }); contacts.push({ x, z, rx: s * 1.4, rz: s * .9, k: .45 }); } };
    for (let q = 0; q < 16; q++) { yield; const s = r.entre(-30, 30); if (Math.abs(s) < 15.5) continue; const b = base(s); const d = r.entre(.6, 3.2); poserRoc(b.x + b.nx * d, b.z + b.nz * d, r.entre(.25, .9)); }
    for (let q = 0; q < 8; q++) { yield; const x = r.signe() * r.entre(18, 30), z = r.entre(4, 16); poserRoc(x, z, r.entre(.3, 1.1)); }
    const MARCHES = [
      { de: [-15.2, 2.55, ZC + 1.0], vers: [-14.4, 4.95, ZC + .95], blocs: [[-15.1, 3.15, ZC + 1.05, .42], [-14.75, 3.95, ZC + .95, .38]] },
      { de: [8.3, 4.95, ZC + 1.0], vers: [7.75, 7.15, ZC + .95], blocs: [[8.25, 5.6, ZC + 1.0, .4], [8.05, 6.45, ZC + .95, .36]] },
      { de: [7.75, 7.15, ZC + .95], vers: [9.7, 10.1, ZC + .5], blocs: [[8.35, 7.75, ZC + .95, .4], [8.95, 8.6, ZC + .85, .42], [9.5, 9.45, ZC + .7, .4]] },
    ];
    for (const M of MARCHES) for (const [x, y, z, s] of M.blocs) { yield; const zb = Math.min(z, ZC + 1.0); const prof = zb - ZC + s; bloc(x, y - s * .9, zb - prof / 2 + s * .5, s * 1.2, s * .9, prof / 2 + .15, Math.floor(x * 100), { paliers: false, niveau: 1, ry: 0, P: 3.2 }); }
    for (let q = 0; q < 5; q++) { yield; poserRoc(-14.5 + r.entre(-1, 1), ZC + 1.6 + r.entre(0, 1.2), r.entre(.18, .4)); }
    const EP = { x: 22.6, z: .6 };
    bloc(EP.x - .2, 1.2, EP.z - .3, 2.3, 2.4, 2.0, 301, { niveau: 2, ry: .3 });
    bloc(EP.x + 1.6, 2.0, EP.z - 2.4, 2.6, 3.4, 2.4, 307, { niveau: 2, ry: -.2 });
    yield; { const g = new THREE.CircleGeometry(.66, 14); g.deleteAttribute('uv'); g.scale(1, .85, 1); g.rotateY(-1.25); g.translate(EP.x - 2.35, .62, EP.z + .55); const h = g.toNonIndexed(); h.computeVertexNormals(); LP.colorer(h, () => C('#3e2418')); lot.ajouter(h); }
    obstacles.push({ x: EP.x - .2, z: EP.z - .3, r: 2.0 }, { x: EP.x + 1.6, z: EP.z - 2.4, r: 2.2 });
    yield; etape('rochers');

    // ─── la bauge, la mare ───
    const yFond = BAUGE.fond;
    const bauge = KIT.creerBauge({ centre: { x: BAUGE.x, y: yFond, z: BAUGE.z }, rayon: BAUGE.r, profondeur: BAUGE.prof, capacite: 40, types: ['datte', 'figue', 'datte', 'figue', 'merise'], hauteur, places: 90, visuel: 3, cuvette: { couleur: '#c79a72' } });
    yield; ajouter(bauge.groupe, 'bauge'); bauge.groupe.userData.bauge = true;
    yield; {
      const pts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const rr = MARE.r * 1.25 * (.92 + KIT.bruit2(Math.cos(a) * 1.6 + 3, Math.sin(a) * 1.6) * .2); pts.push(new THREE.Vector2(MARE.x + Math.cos(a) * rr, -(MARE.z + Math.sin(a) * rr))); }
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts), 1); g.rotateX(-Math.PI / 2); g.translate(0, .02, 0);
      ajouter(KIT.creerEau({ geometrie: g, couleur: 0x3f9a92, couleurFond: 0x5a8a70, opacite: .92 }), 'mare');
      for (let q = 0; q < 11; q++) { yield; const a = q / 11 * 6.283 + .3, d = MARE.r * 1.32; const x = MARE.x + Math.cos(a) * d, z = MARE.z + Math.sin(a) * d * .95; if (z < ZC + .3) continue; const gg = LP.galet(900 + q, .16, .09, .13, 1, .15); LP.lisser(gg, .7); gg.translate(x, hauteur(x, z) + .02, z); LP.colorer(gg, (px, py, pz, nx, ny) => kC(C('#c9b49a'), .8 + .3 * clamp(ny))); lot.ajouter(gg); }
      obstacles.push({ x: MARE.x, z: MARE.z, r: MARE.r * .9 });
    }
    const fruits = KIT.creerFruits({ max: 200, detail: 0, lisse: .9 }); ajouter(fruits.mesh, 'fruits');
    yield; etape('bauge');

    // ─── végétation souple (un maillage) ───
    for (let q = 0; q < 26; q++) { yield; const a = r() * 6.28, d = MARE.r * r.entre(.85, 1.5); const x = MARE.x + Math.cos(a) * d, z = MARE.z + Math.sin(a) * d * .9; if (z < ZC + .5) continue; touffe(lotSouple, x, hauteur(x, z) - .02, z, r.entre(.8, 1.2), 6, .6, ['#3e6a2a', '#9cbc58'], .25); }
    for (let q = 0; q < 900; q++) { yield;
      const x = r.entre(-30, 30), z = r.entre(-4, 18); const p = pied(x, z); if (p.sd < .6) continue; if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + 1.6) continue;
      const place = Math.hypot(x / 15, (z - 2) / 6) < 1; if (place && r() < .9) continue; if (r() < .8) continue;
      touffe(lotSouple, x, hauteur(x, z) - .02, z, r.entre(.7, 1.4), 5, .4, ['#9a7a46', '#efd69c'], .18);
    }
    // touffes au bord des corniches (loin des portes), quelques-unes accrochées aux bosses de la façade
    for (const [xa, xb, e] of CORNICHES) { yield; const sol = N_SOL[e]; for (let q = 0; q < Math.round((xb - xa) / 2.2); q++) { const x = r.entre(xa + .3, xb - .3); if (toutes.some((n) => n.e === e && Math.abs(entreeDe(n).x - x) < .7)) continue; touffe(lotSouple, x, sol - .02, ZC + r.entre(1.05, 1.2), r.entre(.6, 1), 5, .35, ['#8a7040', '#e8cf94'], .15); } }
    yield; etape('herbes');

    // ─── dattiers ───
    const sources = []; let troncPenche = null;
    yield; {
      const DATTIERS = [[-15.8, 1.4, 5.4, [.2, .1]], [-11.4, 7.2, 4.7], [-17.4, 6.4, 4.1], [15.2, 2.6, 5.2, [-1.1, .5]], [17.6, 6.8, 4.8], [10.6, 8.0, 4.2], [-20.5, 2.2, 3.6]];
      for (const [k, [x, z, Ht, pen]] of DATTIERS.entries()) {
        const zz = z; const y0 = hauteur(x, zz) - .1;
        const lean = pen || [r.entre(-.35, .35), r.entre(-.2, .35)];
        const pts = []; for (let i = 0; i <= 10; i++) { const f = i / 10; pts.push({ x: x + lean[0] * (f * .6 + f * f * .4) * Ht * .3, y: y0 + f * Ht * (1 - Math.abs(lean[0]) * .08 * f), z: zz + lean[1] * (f * .6 + f * f * .4) * Ht * .3 }); }
        if (k === 3) troncPenche = pts;
        const tr = LP.facettes(KIT.tube(pts, (f) => .2 - f * .05 + .12 * Math.pow(1 - f, 6), 6)); LP.lisser(tr, .7);
        LP.colorer(tr, (px, py) => kC(C('#a08262'), .78 + .22 * Math.abs(Math.sin((py - y0) * 6.5)))); lot.ajouter(tr);
        const top = pts[10]; obstacles.push({ x, z: zz, r: .3 }); contacts.push({ x, z: zz, rx: .5, rz: .32, k: .4 });
        const nf = 14;
        for (let q = 0; q < nf; q++) { yield;
          const vieille = q < 3; const phi = q * 2.39996 + r() * .3; const e0 = vieille ? -1.0 - r() * .35 : 1.0 - ((q - 3) / (nf - 3)) * 1.3 + r() * .15;
          const Lf = vieille ? r.entre(1.1, 1.5) : r.entre(1.8, 2.6); const Wd = vieille ? .3 : .5; const droop = vieille ? .2 : r.entre(.8, 1.4);
          const spn = []; let px = top.x, py = top.y - .05, pz = top.z, e = e0;
          for (let i = 0; i <= 6; i++) { spn.push([px, py, pz]); const dl = Lf / 6; px += Math.cos(e) * Math.cos(phi) * dl; py += Math.sin(e) * dl; pz += Math.cos(e) * Math.sin(phi) * dl; e -= droop * .17 * (1 + i * .15); }
          const side = [-Math.sin(phi), 0, Math.cos(phi)]; const pos = []; const cc = vieille ? C('#a8884c') : C('#4f7f2e'), cc2 = vieille ? C('#c8a868') : C('#9cc05a');
          const Q = (i, sg) => { const f = i / 6, w = Wd * Math.sin(Math.PI * Math.min(1, f * 1.1 + .06)); const [sx, sy, sz] = spn[i]; return [sx + side[0] * w * sg, sy - w * .25 * Math.abs(sg), sz + side[2] * w * sg]; };
          for (let i = 0; i < 6; i++) for (const sg of [-1, 1]) { const A0 = Q(i, 0), B = Q(i + 1, 0), Cc = Q(i, sg), D = Q(i + 1, sg); pos.push(...A0, ...B, ...Cc, ...B, ...D, ...Cc); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
          const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .4, Math.abs(n.getY(i)) * .5 + .5, Math.abs(n.getZ(i)) * .4 + .3);
          LP.colorer(g, (gx, gy, gz) => { const f = Math.hypot(gx - top.x, gz - top.z) / Lf; return mixC(cc, cc2, clamp(f + KIT.bruit2(gx * 5, gz * 5) * .2)); });
          LP.souplesse(g, (gx, gy, gz) => .14 * (Math.hypot(gx - top.x, gy - top.y, gz - top.z) / Lf) ** 2);
          lotSouple.ajouter(g);
        }
        const grappe = []; for (let gq = 0; gq < 2; gq++) { const a = r() * 6.28; for (let q = 0; q < 6; q++) { const i = fruits.ajouter('datte', top.x + Math.cos(a) * (.26 + q * .02) + r.entre(-.06, .06), top.y - .35 - q * .07, top.z + Math.sin(a) * (.26 + q * .02) + r.entre(-.06, .06), .9); if (i >= 0) grappe.push(i); } }
        const src = { id: 'dattier' + k, type: 'dattier', nom: 'Le dattier', fruit: 'datte', pos: { x, y: hauteur(x, zz), z: zz }, max: 6, stock: 0, au: [], grappe, cueillette: [] };
        for (let q = 0; q < 4; q++) { const a = q / 4 * 6.28 + .4; src.cueillette.push({ x: x + Math.cos(a) * .7, y: hauteur(x + Math.cos(a) * .7, zz + Math.sin(a) * .7), z: zz + Math.sin(a) * .7 }); }
        src._tomber = () => { if (src.au.length >= src.max) return false; const a = r() * 6.28, d = r.entre(.4, 1.0); const fx = x + Math.cos(a) * d, fz = zz + Math.sin(a) * d; const i = fruits.ajouter('datte', fx, hauteur(fx, fz) - .02, fz, 1); if (i < 0) return false; src.au.push(i); src.stock = src.au.length; return true; };
        src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; fruits.retirer(i); src.stock = src.au.length; return 'datte'; };
        src.secouer = () => { let n = 0; for (let q = 0; q < 3; q++) if (src._tomber()) n++; return n; };
        src._repousse = r.entre(14, 26); src._t = 0;
        for (let q = 0; q < 3; q++) src._tomber();
        sources.push(src);
      }
    }
    yield; etape('dattiers');
    // ─── figuiers de Barbarie ───
    yield; {
      const raq = LP.facettes(new THREE.IcosahedronGeometry(1, 0)); LP.lisser(raq, .9);
      [[-13.2, 8.6], [11.6, 8.7], [-17.6, 4.6]].forEach(([x, z], k) => {
        const y0 = hauteur(x, z) - .05; const figues = [];
        const pousser = (px, py, pz, ang, rot, niv) => {
          const s = .36 - niv * .05; const m = new THREE.Matrix4().compose(new THREE.Vector3(px, py + s * 1.1 * Math.cos(ang), pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, ang, 'YXZ')), new THREE.Vector3(s * .8, s * 1.12, s * .13));
          const g = raq.clone().applyMatrix4(m); LP.colorer(g, (gx, gy, gz, nx, ny) => mixC(C('#5f7f4c'), C('#93ab7a'), clamp(ny * .5 + .5))); lot.ajouter(g);
          const tip = new THREE.Vector3(0, 1.05, 0).applyMatrix4(m);
          if (niv < 3) { const n = niv === 0 ? 3 : 1 + (r() < .6 ? 1 : 0); for (let q = 0; q < n; q++) pousser(tip.x, tip.y - .05, tip.z, ang + r.entre(-.75, .75), rot + r.entre(-.9, .9), niv + 1); }
          else for (let q = 0; q < 2; q++) { const i = fruits.ajouter('figue', tip.x + r.entre(-.08, .08), tip.y - .02, tip.z + r.entre(-.05, .05), .85); if (i >= 0) figues.push(i); }
        };
        for (let q = 0; q < 3; q++) pousser(x + r.entre(-.3, .3), y0, z + r.entre(-.3, .3), r.entre(-.3, .3), r() * 6.28, 0);
        obstacles.push({ x, z, r: 1.0 }); contacts.push({ x, z, rx: 1.1, rz: .7, k: .45 });
        const src = { id: 'figuier' + k, type: 'figuier', nom: 'Le figuier de Barbarie', fruit: 'figue', pos: { x, y: y0, z }, max: figues.length, stock: figues.length, au: figues.slice(), cache: [], cueillette: [] };
        for (let q = 0; q < 4; q++) { const a = q / 4 * 6.28; src.cueillette.push({ x: x + Math.cos(a) * 1.25, y: hauteur(x + Math.cos(a) * 1.25, z + Math.sin(a) * 1.25), z: z + Math.sin(a) * 1.25 }); }
        src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; const e = fruits.etat(i); src.cache.push([e.x, e.y, e.z]); fruits.retirer(i); src.stock = src.au.length; return 'figue'; };
        src._tomber = () => { const p = src.cache.pop(); if (!p) return false; const i = fruits.ajouter('figue', p[0], p[1], p[2], .85); if (i >= 0) src.au.push(i); src.stock = src.au.length; return true; };
        src._repousse = r.entre(20, 34); src._t = 0;
        sources.push(src);
      });
    }
    // ─── melons ───
    yield; {
      const x = -1.9, z = -2.1; const au = [];
      for (let q = 0; q < 4; q++) { yield; const fx = x + r.entre(-.8, .8), fz = z + r.entre(-.5, .5); const i = fruits.ajouter('melon', fx, hauteur(fx, fz) - .05, fz, r.entre(.85, 1.05)); if (i >= 0) au.push(i); }
      const tige = LP.facettes(KIT.tube(Array.from({ length: 10 }, (_, i) => { const f = i / 9; const xx = x - 1 + f * 2, zz = z + Math.sin(f * 7) * .35; return { x: xx, y: hauteur(xx, zz) + .02, z: zz }; }), .018, 4)); LP.colorer(tige, () => C('#5a7a30')); lot.ajouter(tige);
      for (let q = 0; q < 9; q++) { yield; const fx = x + r.entre(-1.1, 1.1), fz = z + r.entre(-.6, .6); touffe(lotSouple, fx, hauteur(fx, fz) - .03, fz, r.entre(.9, 1.3), 3, .22, ['#4a6a28', '#8aaa48'], .1); }
      contacts.push({ x, z, rx: 1.3, rz: .7, k: .3 });
      const src = { id: 'melons', type: 'melons', nom: 'Les melons', fruit: 'melon', pos: { x, y: hauteur(x, z), z }, max: 4, stock: au.length, au, cache: [], cueillette: [{ x: x - .4, y: hauteur(x - .4, z + .9), z: z + .9 }, { x: x + .6, y: hauteur(x + .6, z + .9), z: z + .9 }] };
      src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; const e = fruits.etat(i); src.cache.push([e.x, e.y, e.z]); fruits.retirer(i); src.stock = src.au.length; return 'melon'; };
      src._tomber = () => { const p = src.cache.pop(); if (!p) return false; const i = fruits.ajouter('melon', p[0], p[1], p[2], .95); if (i >= 0) src.au.push(i); src.stock = src.au.length; return true; };
      src._repousse = 40; src._t = 0; sources.push(src);
    }
    yield; etape('sources');

    // ═════════ agrès ═════════
    const agres = [];
    const A = (o) => { o.etat = o.etat || {}; o.animer = o.animer || (() => {}); if (o.objet) o.objet.userData.agres = o.id; agres.push(o); return o; };
    const pt = (x, z, dy = 0, role) => ({ x, y: hauteur(x, z) + dy, z, role });
    A({ id: 'coulee', type: 'glissade', famille: 'glisse', nom: 'La coulée de sable', ancres: [{ x: 15.5, y: N_SOL[1], z: ZC + 1.05, role: 'haut' }, pt(20.3, -.15, 0, 'bas')] });
    yield; {
      const ax = 9.4, az = 3.8; const yb = hauteur(ax, az);
      const pts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; pts.push({ x: ax - Math.cos(a) * 1.62, y: yb - .2 + Math.sin(a) * 1.75, z: az }); }
      const g = LP.facettes(KIT.tube(pts, (f) => .4 + .1 * Math.cos(f * Math.PI * 2) ** 2 + .04 * KIT.bruit2(f * 9, 1), 8)); LP.lisser(g, .8);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { const k = (ny > .6 ? 1.15 : 1.04 + .08 * clamp(nz)) * (1 - .3 * clamp(-ny)); return [k, k * .97, k * .93]; }); lotGres.ajouter(g);
      bloc(ax - 1.62, yb + .1, az, .66, .5, .62, 411, { paliers: false }); bloc(ax + 1.62, yb + .1, az, .7, .45, .6, 419, { paliers: false });
      obstacles.push({ x: ax - 1.62, z: az, r: .66 }, { x: ax + 1.62, z: az, r: .7 }); contacts.push({ x: ax, z: az, rx: 2.4, rz: .7, k: .35 });
      // le dessus de l'arc : y = yb − 0,2 + 1,75 + rayon (≈ 0,5)
      A({ id: 'arche', type: 'arche', famille: 'franchir', nom: "L'arche", ancres: [pt(ax, az + 1.4, 0, 'avant'), pt(ax, az - 1.4, 0, 'apres'), { x: ax, y: yb + 2.05, z: az, role: 'sommet' }] });
    }
    yield; {
      const bx = -7.6, bz = 4.2, y0 = hauteur(bx, bz);
      bloc(bx, y0 + .12, bz, .42, .32, .4, 433, { paliers: false }); obstacles.push({ x: bx, z: bz, r: .5 }); contacts.push({ x: bx, z: bz, rx: 1.2, rz: .5, k: .35 });
      const gd = LP.galet(41, 1.25, .15, .46, 1, .1); LP.lisser(gd, .7); LP.colorer(gd, (x, y, z, nx, ny) => kC([1.12, 1.08, 1.02], ny > .5 ? 1.08 : .85)); LP.sansLueur(gd);
      const dalle = new THREE.Mesh(gd, matGres);
      const pivot = new THREE.Group(); pivot.position.set(bx, y0 + .42, bz); pivot.add(dalle); ajouter(pivot, 'pierre-branlante');
      A({ id: 'bascule', type: 'bascule', famille: 'bascule', nom: 'La pierre branlante', ancres: [{ x: bx - 1.1, y: y0 + .45, z: bz, role: 'boutA' }, { x: bx + 1.1, y: y0 + .45, z: bz, role: 'boutB' }, { x: bx, y: y0 + .5, z: bz, role: 'pivot' }],
        etat: { inclinaison: .35 }, objet: pivot,
        animer(t, e) { e = e || this.etat; pivot.rotation.z = e.inclinaison !== undefined ? -clamp(e.inclinaison, -1, 1) * .24 : -clamp(e.angle ?? 0, -.3, .3); },
        hauteurBout(cote, e) { e = e || this.etat; const a = -clamp(e.inclinaison ?? 0, -1, 1) * .24; return y0 + .45 + (cote === 'A' ? -1 : 1) * Math.sin(a) * 1.1; } });
    }
    yield; {
      const gx = -9.8, gz = ZC + 1.7; const gal = LP.galet(53, .2, .15, .18, 1, .1); LP.lisser(gal, .7); LP.colorer(gal, (x, y, z, nx, ny) => kC(C('#d9b896'), .85 + .25 * clamp(ny)));
      const mG = KIT.instancesLP(gal, Array.from({ length: 9 }, () => new THREE.Matrix4()), { nom: 'galets' }); mG.frustumCulled = false; ajouter(mG);
      const galets = []; for (let q = 0; q < 9; q++) { const x = gx + r.entre(-.9, .9), z = gz + r.entre(-.4, .6); galets.push({ x, y: hauteur(x, z) + .1, z, ry: r() * 6.28 }); }
      const ag = A({ id: 'eboulis', type: 'empilement', famille: 'escalade', nom: "L'éboulis de galets", ancres: galets.map((g) => ({ x: g.x, y: g.y, z: g.z, role: 'galet' })), etat: { galets: galets.map((g) => ({ x: g.x, y: g.y, z: g.z })) }, objet: mG,
        animer(t, e) { e = e || this.etat; e.galets.forEach((g, q) => { if (q < 9) mG.setMatrixAt(q, KIT.matrice(g.x, g.y, g.z, galets[q].ry, 1)); }); mG.instanceMatrix.needsUpdate = true; } });
      ag.animer(0); obstacles.push({ x: gx, z: gz, r: .9 }); contacts.push({ x: gx, z: gz, rx: 1.2, rz: .7, k: .3 });
    }
    yield; { const g = LP.galet(61, 1.25, .2, 1.0, 1, .1); LP.lisser(g, .6); g.rotateY(.15); g.translate(10.9, H0 + .08, ZC + .55); LP.colorer(g, (x, y, z, nx, ny) => kC([1.1, 1.06, 1], ny > .5 ? 1.12 : .82)); lotGres.ajouter(g);
      A({ id: 'guet', type: 'guet', famille: 'guet', nom: 'La dalle du guet', ancres: [{ x: 11.1, y: H0 + .28, z: ZC + 1.25, role: 'bout' }] }); }
    yield; {
      const cx = 5.6, cz = 5.4, y0 = hauteur(cx, cz);
      bloc(cx, y0 + .25, cz, .82, .55, .68, 457, { paliers: true });
      { const g = new THREE.CircleGeometry(.13, 10); g.deleteAttribute('uv'); g.rotateY(-Math.PI / 2); g.translate(cx - .84, y0 + .42, cz + .1); const h = g.toNonIndexed(); h.computeVertexNormals(); LP.colorer(h, () => C('#3a2216')); lot.ajouter(h); }
      const ml = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const lueurChant = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 6), ml); lueurChant.scale.set(4, 1, 1); lueurChant.position.set(cx, y0 + .45, cz); lueurChant.visible = false; ajouter(lueurChant, 'lueur-chant');
      obstacles.push({ x: cx, z: cz, r: .8 }); contacts.push({ x: cx, z: cz, rx: 1.1, rz: .8, k: .45 });
      A({ id: 'chanteuse', type: 'chanteuse', famille: 'chante', nom: 'La pierre qui chante', ancres: [{ x: cx - .95, y: y0 + .3, z: cz + .1, role: 'trou' }, pt(cx, cz + 1.1, 0, 'devant')], etat: { chant: 0 },
        animer(t, e) { e = e || this.etat; const k = clamp(e.chant ?? e.souffle ?? e.force ?? 0); ml.opacity = k * (.35 + .1 * Math.sin(t * 9)); lueurChant.visible = k > .01; } });
    }
    yield; {
      const cx = -3.2, cz = 6.6;
      const N = 70; const pp = new Float32Array(N * 3); const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      const mp = new THREE.PointsMaterial({ color: 0xe8c896, size: .05, transparent: true, opacity: 0, depthWrite: false });
      const pts = new THREE.Points(gP, mp); pts.frustumCulled = false; pts.visible = false; ajouter(pts, 'grains-tourbillon');
      const ph = Array.from({ length: N }, () => [r() * 6.28, r(), r()]); const y0 = hauteur(cx, cz);
      A({ id: 'tourbillon', type: 'tourbillon', famille: 'tourne', nom: 'Le tourbillon', ancres: [{ x: cx, y: y0, z: cz, role: 'centre' }], etat: { force: 0 },
        animer(t, e) { e = e || this.etat; const f = clamp(e.force ?? 0); mp.opacity = f * .8; pts.visible = f > .01; if (f < .01) return;
          for (let q = 0; q < N; q++) { const [a0, h, rr] = ph[q]; const a = a0 + t * (3 + 4 * (1 - h)) * f; const R = (.15 + rr * .55) * (.4 + h * .9); pp[q * 3] = cx + Math.cos(a) * R; pp[q * 3 + 1] = y0 + h * 1.4 * f; pp[q * 3 + 2] = cz + Math.sin(a) * R; }
          gP.attributes.position.needsUpdate = true; } });
    }
    yield; {
      const cx = 2.6, cz = 6.6; const iC = fruits.ajouter('melon', cx, hauteur(cx, cz) - .02, cz, .8);
      for (const [x, z] of [[3.4, 7.3], [1.8, 7.5]]) { yield; fruits.ajouter('melon', x, hauteur(x, z) - .03, z, .7); }
      A({ id: 'coloquinte', type: 'ballon', famille: 'pousse', nom: 'La coloquinte', rayon: .2, ancres: [{ x: cx, y: hauteur(cx, cz), z: cz, role: 'position' }], etat: { x: cx, z: cz, angle: 0 },
        animer(t, e) { e = e || this.etat; if (e.x === undefined) return; fruits.placer(iC, e.x, hauteur(e.x, e.z) - .02, e.z, e.angle ?? e.rx ?? 0); } });
    }
    yield; {
      const tp = troncPenche[5]; const ax = tp.x, ay = tp.y - .1, az = tp.z, L = Math.max(1.2, ay - .62);
      const pts = []; for (let i = 0; i <= 10; i++) { const f = i / 10; pts.push({ x: Math.sin(f * 9) * .03, y: -f * L, z: Math.sin(f * 5) * .03 }); }
      const g = LP.facettes(KIT.tube(pts, (f) => .04 + (f > .9 ? .07 * (f - .9) / .1 : 0), 5)); LP.colorer(g, () => C('#6a5238'));
      const pivot = new THREE.Group(); pivot.position.set(ax, ay, az); pivot.add(new THREE.Mesh(LP.sansLueur(g), KIT.materiauLP())); ajouter(pivot, 'racine-suspendue');
      A({ id: 'racine', type: 'balancoire', famille: 'balance', nom: 'La racine suspendue', ancres: [{ x: ax, y: ay, z: az, role: 'accroche' }, { x: ax, y: ay - L, z: az, role: 'siege' }], etat: { angle: 0 }, longueur: L, objet: pivot,
        animer(t, e) { e = e || this.etat; pivot.rotation.x = e.angle || Math.sin(t * .7) * .03; pivot.rotation.z = e.angleX || 0; } });
    }
    A({ id: 'tunnel', type: 'tunnel', famille: 'tunnel', nom: "Le tunnel de l'éperon", ancres: [pt(EP.x - 3.3, EP.z + .5, 0, 'entree'), pt(EP.x + 3.6, EP.z + 1.2, 0, 'sortie')] });
    yield; etape('agres');
    yield; { const g = LP.galet(71, 1, .6, .85, 0, .2); LP.colorer(g, () => [1, 1, 1], true); const mats = [], cols = [];
      for (let q = 0; q < 100; q++) { yield;
        let x, z; if (q < 60) { const s0 = r.entre(-28, 28), b = base(s0), d = r.entre(.4, 2.6) ** 1.5; x = b.x + b.nx * d; z = b.z + b.nz * d; } else { x = r.entre(-24, 24); z = r.entre(-3, 14); }
        if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + .4 || Math.hypot(x - MARE.x, z - MARE.z) < MARE.r) continue;
        const sc = r.entre(.04, .13) * (q < 60 ? 1.3 : 1); mats.push(KIT.matrice(x, hauteur(x, z) - sc * .2, z, r() * 6.28, sc, sc * r.entre(.6, 1))); cols.push(r() < .5 ? C('#d0a880') : C('#b49c82'));
      }
      semer(lot, g, mats, cols); }

    // ═════════ cellules et graphe (v1, inchangés) ═════════
    const nav = KIT.creerGraphe(); const cellules = [];
    const porteDe = new Map();
    const ground = (x, z) => ({ x, y: hauteur(x, z), z });
    const marcheSol = (a, b) => { const A0 = nav.points[a], B0 = nav.points[b]; const L = Math.hypot(B0.x - A0.x, B0.z - A0.z); const n = Math.max(2, Math.ceil(L / .5)); const ch = []; for (let i = 0; i <= n; i++) { const t = i / n, x = mix(A0.x, B0.x, t), z = mix(A0.z, B0.z, t); ch.push({ x, y: i === 0 ? A0.y : i === n ? B0.y : hauteur(x, z), z }); } return nav.relier(a, b, 'walk', { chemin: ch }); };
    const coupeObstacle = (A0, B0) => { for (const o of obstacles) { const vx = B0.x - A0.x, vz = B0.z - A0.z, L2 = vx * vx + vz * vz || 1; const t = clamp(((o.x - A0.x) * vx + (o.z - A0.z) * vz) / L2); const d = Math.hypot(A0.x + vx * t - o.x, A0.z + vz * t - o.z); if (d < o.r * .9 && t > .05 && t < .95) return true; } const mB = Math.hypot((A0.x + B0.x) / 2 - BAUGE.x, (A0.z + B0.z) / 2 - BAUGE.z); return mB < BAUGE.r * .8; };
    toutes.forEach((n, k) => {
      const e = entreeDe(n), sol = N_SOL[n.e];
      const porte = nav.point({ x: e.x, y: sol, z: ZC + .22 }, 'porte'); porteDe.set(n.salle ? 'salle' : k, porte);
      const places = []; const rangs = [ZC - .32, ZC - .82]; const nx = Math.max(2, Math.floor((n.w - .7) / .55) + 1);
      for (const zz of rangs) for (let q = 0; q < nx; q++) { const xx = n.x - (n.w / 2 - .42) + q * ((n.w - .84) / Math.max(1, nx - 1)); const sh = zz < ZC - .5 ? .85 : 1; places.push({ x: n.x + (xx - n.x) * sh, y: sol, z: zz }); }
      const cel = { id: n.salle ? 'salle' : 'niche' + k, nom: n.salle ? 'La salle commune' : 'Niche ' + (k + 1), etage: n.e, famille: null, entree: porte, centre: { x: n.x, y: sol + .5, z: ZC - .5 }, rayon: n.w / 2 + .2, sol, places, capacite: places.length,
        bornes: { x0: n.x - n.w / 2 + .3, x1: n.x + n.w / 2 - .3, y0: sol, y1: sol + n.h, z0: ZC - 1.05, z1: ZC + .1 } };
      if (n.salle) cel.commune = true; else cellules.push(cel);
      n._cel = cel;
      if (!n.salle) for (let q = 0; q < 2 + (k % 3); q++) fruits.ajouter('datte', n.x + n.w * .3 - q * .09, sol + .03, ZC - .7 + (q % 2) * .08, .95);
    });
    const ptsCorniche = [];
    CORNICHES.forEach(([xa, xb, e]) => {
      const sol = N_SOL[e]; const zl = ZC + .98; const xs = [xa + .3, xb - .3];
      toutes.forEach((n) => { if (n.e === e && !n.salle) { const ex = entreeDe(n).x; if (ex > xa + .2 && ex < xb - .2) xs.push(ex); } });
      xs.sort((a, b) => a - b); const ids = xs.map((x) => nav.point({ x, y: sol, z: zl }, 'corniche'));
      for (let i = 0; i < ids.length - 1; i++) nav.relier(ids[i], ids[i + 1], 'walk');
      ids.forEach((id) => ptsCorniche.push({ id, e, x: nav.points[id].x }));
    });
    toutes.forEach((n, k) => {
      const p = porteDe.get(n.salle ? 'salle' : k);
      if (n.e === 0) { const d = nav.point(ground(entreeDe(n).x, ZC + 1.7), 'sol'); nav.relier(d, p, 'walk'); n._devant = d; }
      else { let best = null, bd = 9; for (const c of ptsCorniche) if (c.e === n.e && Math.abs(c.x - nav.points[p].x) < bd) { bd = Math.abs(c.x - nav.points[p].x); best = c.id; } if (best !== null) nav.relier(best, p, 'walk'); }
    });
    yield; { const a = nav.plusProche(-5.3, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche'), b = nav.plusProche(-4.0, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche'); if (a !== b) nav.relier(a, b, 'saut'); }
    const dansNiche = (id, x) => { const n = nicheDe(id); const q = nav.point({ x, y: N_SOL[n.e], z: ZC - .3 }, 'cellule'); nav.points[q].cellule = n._cel.id; nav.relier(porteDe.get(id), q, 'walk'); return q; };
    for (const c of CHEMINEES) { yield; const a = dansNiche(c.a, c.xa), b = dansNiche(c.b, c.xb); const A0 = nav.points[a], B0 = nav.points[b]; nav.relier(a, b, Math.abs(c.xa - c.xb) < .7 ? 'saut' : 'tube', { chemin: [A0, { x: c.xa, y: A0.y + .4, z: ZC - .2 }, { x: c.xb, y: B0.y - .3, z: ZC - .2 }, B0] }); }
    for (const p of PASSAGES) { yield; const A0 = NICHES[p.a], B0 = NICHES[p.b]; const xa = A0.x + A0.w / 2 - .5, xb = B0.x - B0.w / 2 + .5; nav.relier(dansNiche(p.a, xa), dansNiche(p.b, xb), 'tube'); }
    for (const M of MARCHES) { yield;
      const a = nav.plusProche(M.de[0], M.de[1], M.de[2], (p) => p.genre === 'corniche' && Math.abs(p.y - M.de[1]) < .2);
      let b = nav.plusProche(M.vers[0], M.vers[1], M.vers[2], (p) => p.genre === 'corniche' && Math.abs(p.y - M.vers[1]) < .2 && Math.hypot(p.x - M.vers[0], p.z - M.vers[2]) < 1.2);
      if (b < 0) b = nav.point({ x: M.vers[0], y: M.vers[1], z: M.vers[2] }, M.vers[1] > 9 ? 'agres' : 'corniche');
      nav.relier(a, b, 'steps', { chemin: [nav.points[a]].concat(M.blocs.map(([x, y, z]) => ({ x, y, z }))).concat([nav.points[b]]) });
      if (M.vers[1] > 9) { nav.points[b].agres = 'guet'; const g = nav.point({ x: 11.1, y: H0 + .28, z: ZC + 1.2 }, 'agres'); nav.points[g].agres = 'guet'; nav.relier(b, g, 'walk'); }
    }
    const cG = nav.plusProche(-15.3, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche');
    const piedTalus = nav.point(ground(-19.6, -1.0), 'sol');
    yield; { const ch = []; for (let i = 0; i <= 12; i++) { const t = i / 12; const x = mix(-15.3, -19.6, t), z = mix(ZC + .98, -1.0, t); ch.push({ x, y: Math.max(i ? hauteur(x, z) : N_SOL[1], 0), z }); } nav.relier(cG, piedTalus, 'walk', { chemin: ch }); }
    const cD = nav.plusProche(15.0, N_SOL[1], ZC + .98, (p) => p.genre === 'corniche');
    const piedCoulee = nav.point(ground(20.5, -.1), 'sol');
    yield; { const ch = []; for (let i = 0; i <= 14; i++) { const t = i / 14; const x = mix(15.4, 20.5, t), z = mix(ZC + 1.0, -.1, t); ch.push({ x, y: i ? hauteur(x, z) + .02 : N_SOL[1], z }); } nav.relier(cD, piedCoulee, 'chute', { chemin: ch, sens: 1 }); }
    const ptsSol = [piedTalus, piedCoulee];
    toutes.forEach((n) => { if (n._devant !== undefined) ptsSol.push(n._devant); });
    const pBauge = []; for (let q = 0; q < 8; q++) { const a = q / 8 * 6.28; const id = nav.point(ground(BAUGE.x + Math.cos(a) * (BAUGE.r + .7), BAUGE.z + Math.sin(a) * (BAUGE.r + .7)), 'bauge'); pBauge.push(id); ptsSol.push(id); }
    const pCentre = nav.point({ x: BAUGE.x, y: yFond + .05, z: BAUGE.z }, 'bauge'); nav.points[pCentre].dansBauge = true;
    pBauge.forEach((id, q) => { if (q % 2 === 0) nav.relier(id, pCentre, 'walk'); });
    for (const s of sources) { yield; const c = s.cueillette[0]; const id = nav.point(c, 'source'); nav.points[id].source = s.id; s.nav = id; ptsSol.push(id); }
    for (const a of agres) for (const an of a.ancres) { yield; if (Math.abs(an.y - hauteur(an.x, an.z)) > .3 || an.role === 'trou' || an.role === 'sommet' || an.role === 'pivot') continue; const id = nav.point(an, 'agres'); nav.points[id].agres = a.id; nav.points[id].role = an.role; an.nav = id; ptsSol.push(id); }
    const voyage = nav.point(ground(EP.x + 5.4, EP.z + 1.8), 'voyage'); const tE = agres.find((a) => a.id === 'tunnel');
    nav.relier(tE.ancres[0].nav, tE.ancres[1].nav, 'tube', { chemin: [tE.ancres[0], { x: EP.x, y: .2, z: EP.z + .85 }, tE.ancres[1]] }); marcheSol(tE.ancres[1].nav, voyage);
    for (let x = -18; x <= 18; x += 3.6) for (let z = -2.2; z <= 9.2; z += 2.85) { yield;
      const xx = x + r.entre(-.6, .6), zz = z + r.entre(-.5, .5); if (obstacles.some((o) => Math.hypot(o.x - xx, o.z - zz) < o.r + .4)) continue; if (Math.hypot(xx - BAUGE.x, zz - BAUGE.z) < BAUGE.r + .9) continue; if (pied(xx, zz).sd < 1.2) continue;
      ptsSol.push(nav.point(ground(xx, zz), 'sol'));
    }
    const deja = new Set(nav.aretes.map((e) => Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b)));
    const lier = (a, b) => { const k2 = Math.min(a, b) + ':' + Math.max(a, b); if (deja.has(k2) || a === b) return false; deja.add(k2); marcheSol(a, b); return true; };
    for (const a of ptsSol) { yield;
      const A0 = nav.points[a]; const proches = ptsSol.filter((b) => b !== a).map((b) => [b, Math.hypot(nav.points[b].x - A0.x, nav.points[b].z - A0.z)]).sort((p, q) => p[1] - q[1]);
      let n = 0; for (const [b, d] of proches) { if (d > 5.2 || n >= 4) break; if (coupeObstacle(A0, nav.points[b])) continue; if (lier(a, b)) n++; else n++; }
    }
    yield; {
      const comp = () => { const c = new Int32Array(nav.points.length).fill(-1); let k = 0; for (let s = 0; s < nav.points.length; s++) { if (c[s] >= 0) continue; const pile = [s]; c[s] = k; while (pile.length) { const u = pile.pop(); for (const e of nav.aretes) { const v = e.a === u ? e.b : e.b === u ? e.a : -1; if (v >= 0 && c[v] < 0) { c[v] = k; pile.push(v); } } } k++; } return c; };
      for (let it = 0; it < 12; it++) { yield; const c = comp(); const solC = ptsSol.filter((p) => c[p] !== c[ptsSol[0]]); if (!solC.length) break; let best = null; for (const a of solC) for (const b of ptsSol) if (c[b] === c[ptsSol[0]]) { const d = Math.hypot(nav.points[a].x - nav.points[b].x, nav.points[a].z - nav.points[b].z); if (!best || d < best[2]) best = [a, b, d]; } if (!best) break; lier(best[0], best[1]); }
    }
    yield; etape('graphe');

    // ─── le sol ───
    yield; {
      const pistes = []; for (const e of nav.aretes) { if (e.style !== 'walk') continue; const A0 = nav.points[e.a], B0 = nav.points[e.b]; if (['corniche', 'cellule', 'porte'].includes(A0.genre) || ['corniche', 'cellule', 'porte'].includes(B0.genre)) continue; if (Math.abs(A0.y - hauteur(A0.x, A0.z)) > .35 || Math.abs(B0.y - hauteur(B0.x, B0.z)) > .35) continue; pistes.push([A0.x, A0.z, B0.x, B0.z]); }
      const RECT = [-26, -6, 26, 16];
      const carte = yield* peindreSol(THREE, RECT, { pistes, contacts, zc: ZC, bauge: BAUGE, mare: MARE }, KIT.alea(93));
      const NX = 72, NZ = 50;
      const mapX = (u) => 110 * Math.sign(u) * (.2 * Math.abs(u) + .8 * Math.abs(u) ** 3);
      const mapZ = (v) => (v >= 0 ? 1 + 40 * (.4 * v + .6 * v * v * v) : 1 - 125 * (.13 * -v + .87 * (-v) ** 3));
      const P = (i, j) => { const x = mapX(i / NX * 2 - 1), z = mapZ(j / NZ * 2 - 1); return [x, hauteur(x, z), z]; };
      const pos = [];
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { yield; const xc = mapX((i + .5) / NX * 2 - 1), zc = mapZ((j + .5) / NZ * 2 - 1); if (Math.abs(xc) < S0 - 1 && zc < ZC - 1.6 && zc > -70) continue; const A0 = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A0, ...Cc, ...B, ...B, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); inverserSi(g, (nx, ny) => ny); LP.lisser(g, .8);   // sans quoi les mailles du bourrelet de la bauge se lisent en carreaux
      LP.colorer(g, (x, y, z) => { const d = Math.hypot(x / 26, (z - 5) / 11); const loin = lisse(.85, 1.15, d); const k = .97 + .08 * KIT.fbm2(x * .1, z * .1, 2); return kC(mixC([1, 1, 1], [1.02, .94, .82], loin), k); });
      LP.sansLueur(g);
      ajouter(new THREE.Mesh(g, KIT.materiauLP({ carte, carteRect: RECT })), 'sol');
    }
    yield; etape('sol');

    // plans successifs : mesas lointaines (blocs à paliers, voilés par la perspective aérienne vers la toile)
    for (const [x, z, sx, sy, sz, g] of [[-20, -30, 9, 6.5, 4, 801], [6, -38, 12, 8.5, 5, 803], [30, -32, 8, 5.5, 4, 807], [-42, -40, 10, 7, 5, 809], [-4, -26, 5, 4.2, 3, 811]])
      bloc(x, sy * .45 - 1, z, sx, sy, sz, g, { niveau: 1, P: 3.4 });
    // premier plan : touffes hautes, palmes basses et figuier qui débordent du cadre (devant la place, hors des bornes)
    for (const [x, z, sc] of [[-2.2, 2.7, 2.2], [-1.75, 3.0, 1.8], [-2.55, 2.35, 1.6], [2.3, 2.8, 2.3], [1.85, 3.1, 1.7], [2.6, 2.4, 1.5], [-4.6, 3.6, 2], [4.8, 3.4, 2.2], [-7, 5, 2], [7.5, 4.6, 2]])
      touffe(lotSouple, x, hauteur(x, z) - .02, z, sc, 8, .42, ['#8a6a38', '#f2d89c'], .3);
    for (const [x, z, k] of [[-3.6, 4.4, 0], [3.8, 4.6, 1], [-9.8, 6.2, 2]]) { yield;   // jeunes palmiers nains : couronne de palmes au ras du sol
      const top = { x, y: hauteur(x, z) + .25, z };
      for (let q = 0; q < 9; q++) { yield; const phi = q * 2.39996 + k; const Lf = 1.4 + r() * .6; const spn = []; let px = top.x, py = top.y, pz = top.z, e = .9 - (q % 3) * .25;
        for (let i = 0; i <= 5; i++) { spn.push([px, py, pz]); const dl = Lf / 5; px += Math.cos(e) * Math.cos(phi) * dl; py += Math.sin(e) * dl; pz += Math.cos(e) * Math.sin(phi) * dl; e -= .28; }
        const side = [-Math.sin(phi), 0, Math.cos(phi)]; const pos = [];
        const Q = (i, sg) => { const f = i / 5, w = .32 * Math.sin(Math.PI * Math.min(1, f * 1.1 + .06)); const [sx, sy, sz] = spn[i]; return [sx + side[0] * w * sg, sy - w * .25 * Math.abs(sg), sz + side[2] * w * sg]; };
        for (let i = 0; i < 5; i++) for (const sg of [-1, 1]) { const A0 = Q(i, 0), B = Q(i + 1, 0), Cc = Q(i, sg), D = Q(i + 1, sg); pos.push(...A0, ...B, ...Cc, ...B, ...D, ...Cc); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .6, .8);
        LP.colorer(g, (gx, gy, gz) => mixC(C('#4f7a30'), C('#a6c060'), clamp(Math.hypot(gx - x, gz - z) / Lf))); LP.souplesse(g, (gx, gy, gz) => .12 * (Math.hypot(gx - x, gz - z) / Lf) ** 2); lotSouple.ajouter(g); }
    }
    yield; ajouter(lotGres.maillage(matGres), 'gres');
    yield; ajouter(lot.maillage(KIT.materiauLP()), 'village');
    yield; ajouter(lotSouple.maillage(KIT.materiauLP({ souple: 1, soupleAttr: true, double: true })), 'vegetation');

    yield; const toile = yield* KIT.creerToileG({ px: [2048, 512], largeur: 120, hauteur: 26, decalage: [0, 9.4], parallaxe: [.35, .3], graine: 23,
      reference: { cible: { x: 0, y: 3.4, z: -2 }, elevation: EL }, nuit: { teinte: [.14, .17, .3], etoiles: true },
      *peindre(c, W, H, rnd) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#d8a880'); g.addColorStop(.3, '#f0c898'); g.addColorStop(.58, '#ffe2b4'); g.addColorStop(.7, '#f3cc98'); g.addColorStop(1, '#e8bf8e');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        const sol = c.createRadialGradient(W * .3, H * .45, 0, W * .3, H * .45, W * .2); sol.addColorStop(0, 'rgba(255,246,214,.9)'); sol.addColorStop(.15, 'rgba(255,236,190,.5)'); sol.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = sol; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,${235 + rnd() * 20 | 0},${200 + rnd() * 40 | 0},${.05 + rnd() * .08})`; c.beginPath(); c.ellipse(rnd() * W, H * (.08 + rnd() * .45), 30 + rnd() * 160, 2 + rnd() * 7, 0, 0, 6.283); c.fill(); }
        const horizon = H * .66;
        const crete = (base0, amp, f, ph, col, plat) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) { let y = base0 - amp * (.55 + .45 * Math.sin(x * f + ph) * Math.cos(x * f * .43 + ph * 2)); if (plat) { const m = Math.sin(x * f * .7 + ph); if (m > .35) y = base0 - amp * 1.25 - plat * (m - .35); } c.lineTo(x, y + rnd() * 1.2); } c.lineTo(W, H); c.fill(); };
        crete(horizon - 6, 42, .0045, 1.3, 'rgba(200,146,130,.75)', 30);
        crete(horizon + 2, 24, .007, 4.1, 'rgba(212,158,122,.85)', 0);
        c.fillStyle = 'rgba(255,232,196,.35)'; c.fillRect(0, horizon - 26, W, 30);
        crete(horizon + 26, 20, .003, 2.2, '#e3b585', 0); crete(horizon + 52, 16, .0022, .7, '#e8c294', 0); crete(horizon + 90, 12, .0018, 5.2, '#e9c69a', 0);
      } });
    yield; ajouter(toile.mesh);
    yield; etape('toile');

    const tableAmb = KIT.ambiances([
      { h: 0.0, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1, lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
      { h: 0.22, soleilCouleur: '#ffc89a', soleilIntensite: 1.6, cielHaut: '#c8a890', cielZenith: '#7a8aa8', cielHorizon: '#f0c4a0', cielBas: '#8a6a50', hemiIntensite: .6, brumeCouleur: '#e8c0a0', brumeDensite: 0, expo: 1, nuit: .35, lpSoleil: '#a47e60', lpCiel: '#8a7a70', lpSol: '#4a3a2a', lpContre: '#304060', lpBrume: '#d8b090' },
      { h: 0.3, soleilCouleur: '#ffe2b8', soleilIntensite: 2.3, cielHaut: '#f2dcbc', cielZenith: '#9ab4d4', cielHorizon: '#ffe6c0', cielBas: '#a08060', hemiIntensite: .75, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0, lpSoleil: '#c8a888', lpCiel: '#b2a492', lpSol: '#6a5a40', lpContre: '#26324a', lpBrume: '#ebc99c' },
      { h: 0.4, soleilCouleur: '#ffdcaa', soleilIntensite: 2.35, cielHaut: '#f4d8b0', cielZenith: '#a0b4cc', cielHorizon: '#ffe2b6', cielBas: '#a88462', hemiIntensite: .78, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0, lpSoleil: '#d8b898', lpCiel: '#c0b4a4', lpSol: '#706048', lpContre: '#283452', lpBrume: '#ecc89a' },
      { h: 0.66, soleilCouleur: '#ffd29a', soleilIntensite: 2.2, cielHaut: '#f0cca0', cielZenith: '#98aac4', cielHorizon: '#ffd8a8', cielBas: '#a07c5a', hemiIntensite: .72, brumeCouleur: '#e8c090', brumeDensite: 0, expo: 1, nuit: 0, lpSoleil: '#cc9c70', lpCiel: '#b09c84', lpSol: '#6a5438', lpContre: '#24304a', lpBrume: '#e8c090' },
      { h: 0.8, soleilCouleur: '#ff9e6a', soleilIntensite: 1.7, cielHaut: '#b07e74', cielZenith: '#4a4a6a', cielHorizon: '#e89a70', cielBas: '#6a4a3a', hemiIntensite: .5, brumeCouleur: '#c08070', brumeDensite: 0, expo: 1, nuit: .3, lpSoleil: '#a86848', lpCiel: '#7a6670', lpSol: '#3e2c22', lpContre: '#2a3456', lpBrume: '#b07a6a' },
      { h: 0.88, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1, lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
    ]);
    const dirJour = new THREE.Vector3(-5.4, 8.5, 4.2).normalize(), dirLune = new THREE.Vector3(-.3, .9, .35).normalize();
    const GAIN = { lpSoleil: 1.25, lpCiel: 1.12, lpSol: 1.0, lpContre: .9, lpBrume: 1 };
    function ambiance(h) { const a = tableAmb(h); a.soleilDir = dirJour.clone().lerp(dirLune, a.nuit).normalize(); for (const k in GAIN) if (a[k]) a[k].multiplyScalar(GAIN[k]); return a; }
    function eclairer(h) {
      const a = ambiance(h); KIT.reglerLumiere(a); const u = KIT.u;
      for (let k = 0; k < 4; k++) u.lueursC.value[k].setRGB(0, 0, 0);
      u.flaque.value.set(BAUGE.x, BAUGE.z, 3, .25 * a.nuit);
      u.brume.value.copy(a.lpBrume); u.brumeZ.value.set(-14, -40, .6);
      return a;
    }
    eclairer(.4);

    let temps = 0;
    function animer(dt, t, h) {
      dt = Math.min(dt || 0, .1); temps = t ?? temps + dt; KIT.u.temps.value = temps;
      const raf = .45 + .35 * Math.sin(temps * .21) + .2 * Math.sin(temps * .73); KIT.u.vent.value.set(.7 * raf, .25 * raf);
      if (h !== undefined && h !== null) eclairer(h);
      bauge.animer(dt);
      for (const ag of agres) if (ag.type === 'balancoire' || ag.type === 'tourbillon' || ag.type === 'chanteuse') ag.animer(temps);
      for (const s of sources) { if (!s._tomber) continue; s._t += dt; if (s._t > s._repousse) { s._t = 0; s._tomber(); } }
    }
    let creuserEnAttente = null;
    function creuser(id, niveau) {
      const n = toutes.find((q) => q._cel && q._cel.id === id); if (!n) return false;
      const c = Math.max(0, Math.min(4, Math.round(niveau ?? ((n.creuse || 0) + 1)))); if (c === (n.creuse || 0)) return false;
      n.creuse = c; const d = dimNiche(n);
      const cel = n._cel; const sol = N_SOL[n.e]; const larg = n.w * d.elarg;
      cel.places.length = 0; const nx = Math.max(2, Math.floor((larg - .7) / .55) + 1);
      for (const zz of [ZC - .32, ZC - .82, ZC - 1.25].slice(0, c >= 3 ? 3 : 2)) for (let q = 0; q < nx; q++) { const xx = n.x - (larg / 2 - .42) + q * ((larg - .84) / Math.max(1, nx - 1)); cel.places.push({ x: n.x + (xx - n.x) * (zz < ZC - .5 ? .85 : 1), y: sol, z: zz }); }
      cel.capacite = cel.places.length; cel.rayon = larg / 2 + .2; cel.creuse = c; cel.bornes.z0 = ZC - d.D + .3;
      try { decor._navE = null; } catch (e) {}
      clearTimeout(creuserEnAttente); creuserEnAttente = setTimeout(construirePieces, 30);
      return true;
    }
    for (const ag of agres) { yield; ag.animer(0); }
    const ms = performance.now() - t0;
    const decor = {
      version: 2, style: 'lowpoly',
      racine, village: 'desert', nom: 'Le village des grès',
      hauteur, bornes: { x0: -19, x1: 19, z0: ZC + 1.2, z1: 10, y1: 11 }, obstacles,
      nav, cellules, commune: SALLE._cel, bauge, agres, sources, fruits,
      creuser,
      secouer(id) { const s = sources.find((q) => q.id === id); return s && s.secouer ? s.secouer() : 0; },
      coupe() {}, plan: { z: ZC, x0: CADRE.x0, x1: CADRE.x1, y0: 0, y1: CADRE.y1 },
      cameras: {
        // vue par défaut (portrait 390 : une créature ≈ 10-11 % de la largeur) : une colonne de logis (salle, niches 7 et 12), la place et la bauge en bas, l'échancrure de ciel en haut à droite
        village: { cible: { x: -2.9, y: 2.8, z: -2 }, hauteur: 10.2, hauteurPaysage: 6.2, angle: EL, elevation: EL, position: { x: 0, y: 9.5, z: 25 }, fov: 34 },
        coupe: { cible: { x: 0, y: 4.2, z: ZC }, hauteur: 7, angle: .4, elevation: .4 },
        bauge: { cible: { x: BAUGE.x, y: .4, z: BAUGE.z }, hauteur: 4, angle: EL, elevation: EL },
        panorama: { x0: -19, x1: 19, v0: -2, v1: 9 },
      },
      heureDoree: .40, heureNuit: .95,
      ambiance, toile, ciel: { mesh: toile.mesh, regler() {} }, animer, accent: '#c8814a',
      lumiere: { fond: '#ecc89a', lueurs: [] },
      mesures: { ms: Math.round(ms), etapes },
      detruire() { clearTimeout(creuserEnAttente); racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.lowpoly && o.material.dispose) o.material.dispose(); }); toile.detruire(); racine.removeFromParent(); },
    };
    Object.assign(decor.mesures, KIT.mesurer(racine));
    return decor;
  }

  // les créations sont des générateurs : l'interface les avance par tranches (aucun gel) ; `creer` les déroule d'un coup
  const creer = (...a) => RF.kit.derouler(creerG(...a)), creerRefuge = (...a) => RF.kit.derouler(creerRefugeG(...a));
  RF.decors.desert = { creer, creerG, nom: 'Le village des grès', ZC };


  // ═════════ Le refuge : le coin intime (v2, low poly doux) ═════════
  // Une alcôve creusée dans le grès, ouverte vers le spectateur (+z) : voûte en surplomb, lèvre aux arêtes adoucies et
  // éclairées, intérieur plus chaud et plus sombre au fond. Au creux, un nid de tresses à demi enfoui dans un bourrelet de
  // sable, du duvet, des brins épars ; un rai de soleil tombe d'une fente de la voûte sur le nid. Au premier plan, des
  // touffes d'herbes sèches et des plantes grasses qui débordent du cadre ; une palme sèche pend de la voûte. Hors du
  // champ serré : deux blocs de grès, la coupelle (bauge), des galets ; au loin la toile peinte (ciel doré, mesas, dunes).
  // Composé pour le cadrage « refuge » : Nouk au centre, hauteur vue ≈ 3 (portrait 390 : Nouk ≈ 35 % de la largeur).
  // Matériau commun du kit (KIT-LOWPOLY.md), aucune ombre portée : contacts peints dans le sable et cuits aux sommets.
  // Échelle du monde : rayon d'une créature adulte ≈ 0,25.

  // peinture du sable (canevas 1024², une texture) : fond chaud, taches douces, flaque de soleil, creux et bourrelet du nid,
  // rides de vent, grains, ombres de contact (liste de taches { x, z, rx, rz, k }) et pied des roches (pres(x, z) < 1)
  function* peindreSable(THREE, R, pres, NID, contacts, rnd) {
    const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { alpha: false });
    const X = (x) => (x - R[0]) / (R[2] - R[0]) * N, Z = (z) => (R[3] - z) / (R[3] - R[1]) * N, S = N / (R[2] - R[0]);   // flipY : la rangée 0 est z = R[3]
    c.fillStyle = '#ecd2a6'; c.fillRect(0, 0, N, N);
    const tache = (x, z, rx, rz, rgb, a, a1 = 0) => { c.save(); c.translate(X(x), Z(z)); c.scale(rx * S, rz * S); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.55, `rgba(${rgb},${a * .55})`); g.addColorStop(1, `rgba(${rgb},${a1})`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < 30; i++) { yield; tache(R[0] + rnd() * 9, R[1] + rnd() * 9, .4 + rnd() * 1.2, .3 + rnd() * .8, rnd() < .5 ? '248,226,186' : '214,174,128', rnd() < .5 ? .5 : .3); }
    // l'ombre douce de l'alcôve sur le sable du fond, puis la flaque du rai de soleil
    tache(0, -.9, 1.5, .75, '176,120,84', .45);
    tache(NID.x - .12, NID.z + .35, 1.15, .8, '255,238,200', .9);
    tache(NID.x - .05, NID.z + .28, .55, .4, '255,248,226', .7);
    // pied des roches
    const im = c.getImageData(0, 0, N, N), d = im.data;
    for (let j = 0; j < N; j += 2) { yield; for (let i = 0; i < N; i += 2) {
      const x = R[0] + (i + 1) / N * (R[2] - R[0]), z = R[3] - (j + 1) / N * (R[3] - R[1]); const p = pres(x, z); if (p > 1.3) continue;
      const k = 1 - .3 * (1 - Math.min(1, Math.max(0, (p - .88) / .4))) ** 1.7;
      for (const o of [0, 4, N * 4, N * 4 + 4]) { const q = (j * N + i) * 4 + o; d[q] *= k; d[q + 1] *= k * .96; d[q + 2] *= k * .9; }
    } }
    c.putImageData(im, 0, 0);
    // rides de vent, plus marquées loin du nid
    c.lineCap = 'round';
    for (let i = 0; i < 700; i++) { yield;
      const x = rnd() * N, y = rnd() * N, L = 14 + rnd() * 44, a = -.2 + (rnd() - .5) * .35, w = 1 + rnd() * 2; const dx = Math.cos(a) * L, dy = Math.sin(a) * L, bend = (rnd() - .5) * 14;
      c.strokeStyle = 'rgba(255,244,218,.24)'; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + bend, x + dx, y + dy); c.stroke();
      c.strokeStyle = 'rgba(170,122,82,.14)'; c.lineWidth = w * .8; c.beginPath(); c.moveTo(x, y + w * 1.6); c.quadraticCurveTo(x + dx / 2, y + dy / 2 + bend + w * 1.6, x + dx, y + dy + w * 1.6); c.stroke();
    }
    // le nid : creux plus sombre au centre, bourrelet clair autour, ombre de la tresse
    tache(NID.x, NID.z, NID.r * .95, NID.r * .85, '150,98,62', .45);
    c.save(); c.translate(X(NID.x), Z(NID.z)); c.scale(1, .88);
    for (const [rr, w, col] of [[NID.r + .02, .07, 'rgba(120,76,48,.45)'], [NID.r + .14, .11, 'rgba(255,240,210,.4)'], [NID.r + .26, .1, 'rgba(200,150,104,.12)']]) { yield; c.strokeStyle = col; c.lineWidth = w * S; c.beginPath(); c.arc(0, 0, rr * S, 0, 6.283); c.stroke(); }
    c.restore();
    // ombres de contact des objets (galets, plantes, coupelle)
    for (const t of contacts) { yield; tache(t.x + .02, t.z + .015, t.rx, t.rz, '110,70,44', t.k); }
    // grains et petits débris
    for (let i = 0; i < 6400; i++) { yield; c.fillStyle = rnd() < .5 ? `rgba(150,108,72,${.12 + rnd() * .2})` : `rgba(255,248,230,${.2 + rnd() * .3})`; const s = .8 + rnd() * 2; c.fillRect(rnd() * N, rnd() * N, s, s); }
    for (let i = 0; i < 140; i++) { yield; const x = rnd() * N, y = rnd() * N, s = 2 + rnd() * 5; c.fillStyle = 'rgba(120,80,50,.25)'; c.beginPath(); c.ellipse(x + s * .4, y + s * .4, s, s * .6, 0, 0, 6.283); c.fill(); c.fillStyle = rnd() < .5 ? 'rgba(170,140,110,.7)' : 'rgba(210,186,156,.7)'; c.beginPath(); c.ellipse(x, y, s, s * .7, rnd() * 3, 0, 6.283); c.fill(); c.fillStyle = 'rgba(255,250,235,.45)'; c.beginPath(); c.ellipse(x - s * .25, y - s * .25, s * .4, s * .3, 0, 0, 6.283); c.fill(); }
    // bords fondus dans la couleur de fond (la carte est étirée au-delà de son rectangle)
    for (const [x0, y0, x1, y1] of [[0, 0, 60, 0], [N, 0, N - 60, 0], [0, 0, 0, 60], [0, N, 0, N - 60]]) { yield; const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(236,210,166,1)'); g.addColorStop(1, 'rgba(236,210,166,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;   // sans mipmaps ni anisotropie : moins cher, la carte est vue à peu près à sa taille
  }
  // peinture du grès (canevas 1024 × 512, projetée de face, plan xy) : strates horizontales d'épaisseurs inégales aux
  // bords ondulés, fines lignes sombres entre les bancs, litages obliques, coulures verticales, mouchetures claires
  function* peindreGres(THREE, R, rnd, o) {
    o = o || {}; const W = o.W || 1024, H = o.H || 512, fq = o.frequence || 1, am = o.amplitude || 1, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false });
    const Y = (y) => H - (y - R[1]) / (R[3] - R[1]) * H;
    const teintes = ['#f2d2b2', '#f8e2c8', '#eab894', '#f6dcc0', '#e4ad8c', '#f4d8bc', '#edc3a2', '#fae8d2', '#dea080'];
    let y = R[1], k = 0; const bancs = [];
    while (y < R[3]) { const e = .07 + rnd() * rnd() * .38; bancs.push([y, y + e, y > .7 && rnd() < .85 ? (rnd() < .5 ? '#f8e6ce' : '#f2dcc0') : teintes[Math.floor(rnd() * teintes.length)]]); y += e; k++; }
    const bord = (x, y0, ph) => y0 + (Math.sin(x * .009 * fq + ph) * 5 + Math.sin(x * .031 * fq + ph * 2) * 2.5 + Math.sin(x * .002 * fq + ph * 3) * 7) * am + (o.pente ? Math.sin(x * .0007 * fq + ph) * o.pente : 0);
    for (const [y0, y1, col] of bancs.reverse()) { yield;   // du haut vers le bas : chaque banc couvre ce qui est sous lui
      const ph = rnd() * 9; c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
      yield; for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph)); c.lineTo(W, H); c.closePath(); c.fill();
      // ligne sombre douce au toit du banc, liseré clair dessous
      c.strokeStyle = `rgba(150,88,62,${.12 + rnd() * .26})`; c.lineWidth = 1.4 + rnd() * 1.6; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph)); c.stroke();
      c.strokeStyle = 'rgba(255,240,220,.25)'; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, bord(x, Y(y1), ph) + 3); c.stroke();
      // litages obliques dans les bancs épais
      if (y1 - y0 > .22) for (let i = 0; i < 14; i++) { const x = rnd() * W, a = Y(y0) - 3, b = Y(y1) + 4; c.strokeStyle = 'rgba(160,104,74,.12)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, a); c.quadraticCurveTo(x + 30, (a + b) / 2, x + 70 + rnd() * 30, b); c.stroke(); }
    }
    // coulures et lavis
    for (let i = 0; i < 40; i++) { yield; const x = rnd() * W, y0 = rnd() * H * .6, L = 40 + rnd() * 160; const g = c.createLinearGradient(0, y0, 0, y0 + L); g.addColorStop(0, 'rgba(140,84,60,.08)'); g.addColorStop(1, 'rgba(140,84,60,0)'); c.fillStyle = g; c.fillRect(x, y0, 3 + rnd() * 9, L); }
    for (let i = 0; i < 30 * (o.lavis || 1); i++) { yield; const x = rnd() * W, y0 = rnd() * H; const g = c.createRadialGradient(x, y0, 0, x, y0, (40 + rnd() * 90) * (o.taches || 1)); const cl = rnd() < .5; g.addColorStop(0, cl ? 'rgba(255,236,210,.22)' : 'rgba(170,110,80,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    for (let i = 0; i < 2600; i++) { yield; c.fillStyle = rnd() < .5 ? `rgba(255,246,228,${.15 + rnd() * .25})` : `rgba(140,90,62,${.08 + rnd() * .14})`; const s = .8 + rnd() * 1.8; c.fillRect(rnd() * W, rnd() * H, s, s); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;   // sans mipmaps ni anisotropie : moins cher, la carte est vue à peu près à sa taille
  }
  function* creerRefugeG(THREE, KIT, graine) {
    KIT = KIT && KIT.materiauLP ? KIT : RF.kit; KIT.init(THREE); KIT.assurerU();
    const t0 = performance.now(); const LP = KIT.lp, C = LP.couleur;
    const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], kC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const r = KIT.alea(graine ?? 3); const racine = new THREE.Group(); racine.name = 'refuge';
    const ajouter = (m, nom) => { if (nom) m.name = nom; racine.add(m); return m; };
    // poser des copies d'une géométrie dans un lot (au lieu d'instances : un appel de moins par famille d'objets)
    const semer = (L, geo, mats, cols) => { const b = geo.index ? geo.toNonIndexed() : geo; mats.forEach((m, i) => { const h = b.clone().applyMatrix4(m); if (cols) { if (!h.attributes.color) LP.colorer(h, () => [1, 1, 1]); const c = h.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * cols[i][0], c.getY(k) * cols[i][1], c.getZ(k) * cols[i][2]); } L.ajouter(h); }); };
    const NID = { x: 0, z: -.2, r: .4 };
    const EL = .47;                                      // élévation de la caméra (27°)
    const ALC = { x: 0, z0: -.02, W: 1.0, H: 1.5, D: .9, lean: .22 };   // l'alcôve (ellipsoïde creusé)
    // ─ sol : creux du nid, bourrelet de sable autour, dunes douces sur les côtés et au loin
    const hauteur = (x, z) => {
      const d = Math.hypot(x - NID.x, (z - NID.z) / .88);
      const creux = d < NID.r ? -.03 * (1 - (d / NID.r) ** 2) : 0;
      const bourrelet = .04 * Math.exp(-(((d - NID.r - .12) / .11) ** 2));
      const dune = lisse(1.8, 4.5, Math.abs(x)) * (.12 + .1 * KIT.bruit2(x * .5, z * .5)) + lisse(2.8, 6, z) * .08 * (1 + KIT.bruit2(x * .7, 3));
      return creux + bourrelet + dune + .006 * KIT.bruit2(x * 3, z * 3);
    };
    // blocs extérieurs (masse de la falaise autour de l'alcôve, et deux blocs détachés)
    const BLOCS = [
      { x: 0, y: -.2, z: -2.4, sx: 2.9, sy: 2.4, sz: 1.1, lean: .15, niveau: 3, g: 31 },
      { x: -2.25, y: -.2, z: -.75, sx: .9, sy: 1.05, sz: .95, lean: .15, niveau: 3, g: 47, ry: .5 },
      { x: 2.3, y: -.2, z: -.6, sx: .95, sy: .9, sz: 1.0, lean: .1, niveau: 3, g: 59, ry: -.4 },
    ];
    const presBloc = (x, z) => { let d = 9; for (const q of BLOCS) d = Math.min(d, Math.hypot((x - q.x) / (q.sx + .2), (z - q.z) / (q.sz + .2))); return d; };
    // l'alcôve compte comme une roche pour le sable : sa paroi au sol suit une demi-ellipse ouverte vers +z. Derrière elle, l'ombre de
    // la falaise s'arrête avec la falaise (|x| ≈ 3) : sinon une bande sombre barre tout le sable, visible sur les côtés en paysage.
    const presAlc = (x, z) => { const dx = x / ALC.W, dz = (z - ALC.z0) / ALC.D, fin = Math.max(0, Math.abs(x) - 2.2) * 1.2; if (dz > -.1) return Math.abs(dx) > .95 ? .9 + Math.max(0, z - ALC.z0) * 2.2 + fin : 9; return Math.max(.6, 2 - Math.hypot(dx, dz)) + fin; };
    const pres = (x, z) => Math.min(presBloc(x, z), presAlc(x, z));

    // couleurs
    const PAILLE = [C('#d6ad6c'), C('#e8c88e'), C('#c39256'), C('#b8874c')];
    const lot = KIT.lot('refuge-statique'), lotGres = KIT.lot('gres');
    const contacts = [];

    // ─ l'alcôve : une demi-coupole creusée (quart d'ellipsoïde), ouverte vers +z ; l'ouverture est une arche
    //   (demi-ellipse W × H) dont le haut avance en surplomb ; paroi plus sombre et plus chaude au fond
    const ouvZ = (y) => ALC.z0 + ALC.lean * clamp(y / ALC.H) ** 1.5;          // plan de l'ouverture (penché en surplomb)
    const O = (s) => { const n = 1 + .05 * KIT.bruit2(s * 3.1, 4); const x = ALC.W * Math.cos(s) * n, y = Math.max(0, ALC.H * Math.sin(s) * n) - .06; return [x, y, ouvZ(y)]; };
    const NS = 40, NT = 14; const corniches = [];
    yield; {
      const P = (i, j) => { const s = Math.PI * i / NS, tau = (j / NT) * Math.PI / 2 * .97; const o = O(s); const n = 1 + .06 * KIT.bruit3(Math.cos(s) * 2, Math.sin(s) * 2, tau * 2);
        let x = o[0] * Math.cos(tau) * n, y = (o[1] + .06) * Math.cos(tau) * n - .06, z = o[2] - ALC.D * Math.sin(tau) * n;
        if (y > .15) y = .15 + Math.round((y - .15) / .2) * .2 * .3 + (y - .15) * .7;     // paliers de strates
        return [x, y, z]; };
      const pos = [];
      for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { yield; const A = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A, ...Cc, ...B, ...B, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      { const n = g.attributes.normal; let sz = 0; for (let i = 0; i < n.count; i++) sz += n.getZ(i); if (sz < 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), cc = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, cc); } g.computeVertexNormals(); } }
      LP.lisser(g, .85);
      LP.colorer(g, (x, y, z, nx, ny) => {
        const prof = clamp((ouvZ(y) - z) / ALC.D), haut = lisse(.45, 1.1, y);
        let k = 1.02 - .42 * prof - .3 * haut * (1 - prof * .3) - .12 * clamp(-ny);
        k *= 1 - .2 * (1 - lisse(0, .22, y));
        const bande = .94 + .06 * Math.sin(y * 21 + KIT.bruit2(x * 2, z * 2) * 2);
        return kC(C('#e2b48e'), k * bande);
      });
      LP.lueur(g, (x, y, z) => clamp((ouvZ(y) - z) / ALC.D) * .35);
      lot.ajouter(g);
    }
    // la lèvre de l'arche : un boudin lisse, plus clair (le soleil l'accroche)
    const bord = []; for (let i = 0; i <= NS; i++) { const o = O(Math.PI * i / NS); bord.push({ x: o[0], y: o[1], z: o[2] + .03 }); }
    yield; {
      const g0 = KIT.tube(bord, (q) => .07 + .025 * KIT.bruit2(q * 6, 2), 7);
      const g = LP.facettes(g0); LP.lisser(g, 1);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { const k = 1.12 + .2 * clamp(nz * .7 + ny * .5) - .2 * clamp(-ny); return [k * 1.03, k * .97, k * .9]; });
      lotGres.ajouter(g);
    }
    // la façade : une couronne de roche autour de l'arche, qui s'évase vers l'extérieur et recule un peu
    yield; {
      const NF = 8; const pos = [];
      const F = (i, t) => { const s = Math.PI * i / NS, p = bord[i]; let dx = Math.cos(s), dy = Math.sin(s) * 1.1; const L = Math.hypot(dx, dy); dx /= L; dy /= L;
        const w = (.04 + 1.7 * t * t + .5 * t) * (1 + .22 * KIT.bruit2(i * .25, t * 3));
        return [p.x + dx * w, Math.max(-.08, p.y + dy * w + .06 * KIT.bruit2(i * .5 + 3, t * 4) * t), p.z - .03 - .5 * t * t + .1 * Math.sin(t * 3.1) + .04 * KIT.bruit2(i * .7, t * 5 + 9)]; };
      for (let i = 0; i < NS; i++) for (let j = 0; j < NF; j++) { yield; const A = F(i, j / NF), B = F(i + 1, j / NF), Cc = F(i, (j + 1) / NF), D = F(i + 1, (j + 1) / NF); pos.push(...A, ...B, ...Cc, ...B, ...D, ...Cc); }
      const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gf.computeVertexNormals();
      { const n = gf.attributes.normal; let sz = 0; for (let i = 0; i < n.count; i++) sz += n.getZ(i); if (sz < 0) { const p = gf.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), cc = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, cc); } gf.computeVertexNormals(); } }
      LP.terrasses(gf, .24, .25, 0); LP.lisser(gf, .8);
      { const p = gf.attributes.position, n = gf.attributes.normal; for (let i = 0; i < p.count && corniches.length < 10; i += 37) if (n.getY(i) > .55 && p.getY(i) > 1.55 && p.getY(i) < 3 && Math.abs(p.getX(i)) < 1.4) corniches.push({ x: p.getX(i), y: p.getY(i) - .02, z: p.getZ(i) }); }
      LP.colorer(gf, (x, y, z, nx, ny, nz) => { const k = (1.08 + .12 * clamp(nz) + .1 * clamp(ny)) * (1 - .22 * (1 - lisse(0, .3, y))) * (1 - .3 * lisse(1.7, 3.2, y)) * (.94 + .1 * KIT.bruit3(x * 2.5, y * 2.5, z * 2.5)); return [k * 1.02, k * .98, k * .93]; });
      lotGres.ajouter(gf);
    }
    // blocs extérieurs : icosphères bosselées en superellipsoïdes, paliers, arêtes adoucies
    for (const q of BLOCS) { yield;
      let g = LP.galet(q.g, 1, 1, 1, q.niveau, .15);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { yield;
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        { const L = Math.hypot(x, y, z) || 1, P = 2.7; const k = L / Math.pow(Math.abs(x) ** P + Math.abs(y) ** P + Math.abs(z) ** P, 1 / P); x *= k; y *= k; z *= k; }
        if (y > .62) y = .62 + (y - .62) * .55 + KIT.bruit2(x * 2.2, z * 2.2) * .04;
        const h = clamp((y + .35) / 1.35); z += q.lean * h * h; x *= 1 + .12 * Math.sin(y * 3.1 + q.g);
        p.setXYZ(i, x, y, z);
      }
      g.scale(q.sx, q.sy, q.sz); if (q.ry) g.rotateY(q.ry); g.translate(q.x, q.y, q.z);
      LP.terrasses(g, .26, .45, 0); g = LP.facettes(g); LP.lisser(g, .75);
      LP.colorer(g, (x, y, z, nx, ny, nz) => { let c = ny > .72 ? [1.2, 1.17, 1.12] : [1.1 + .1 * clamp(nz), 1.06 + .08 * clamp(nz), 1.02 + .05 * clamp(nz)]; c = kC(c, 1 - .3 * clamp(-ny) - .2 * (1 - lisse(.05, .4, y))); return kC(c, .95 + .1 * KIT.bruit3(x * 2.6, y * 2.6, z * 2.6)); });
      lotGres.ajouter(g);
    }
    const RECT_G = [-4.4, -.3, 4.4, 3.7];
    yield; const matGres = KIT.materiauLP({ carte: yield* peindreGres(THREE, RECT_G, KIT.alea(57)), carteRect: RECT_G, carteAxe: 'xy' });

    // ─ le nid : trois tresses à demi enfouies, duvet bombé, flocons de duvet, brins épars
    for (let b = 0; b < 3; b++) { yield;
      const segR = 48, segT = 6, R0 = NID.r, rr = .058; const pos = [];
      const P = (i, j) => { const a = i / segR * 6.2832, tw = a * 8 + b * 2.094, v = j / segT * 6.2832; const Rb = R0 * (1 + KIT.bruit2(Math.cos(a) * 2, Math.sin(a) * 2) * .05) + Math.cos(tw) * .03;
        const cx = NID.x + Math.cos(a) * Rb, cz = NID.z + Math.sin(a) * Rb * .88, cy = .035 + Math.sin(tw) * .024;
        return [cx + Math.cos(a) * Math.cos(v) * rr, cy + Math.sin(v) * rr * .85, cz + Math.sin(a) * Math.cos(v) * rr * .88]; };
      for (let i = 0; i < segR; i++) for (let j = 0; j < segT; j++) { yield; const A = P(i, j), B = P(i + 1, j), Cc = P(i, j + 1), D = P(i + 1, j + 1); pos.push(...A, ...Cc, ...B, ...B, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); LP.lisser(g, .9);
      LP.colorer(g, (x, y, z) => { const a = Math.atan2(z - NID.z, x - NID.x); return kC(mixC(PAILLE[b], PAILLE[(b + 1) % 4], .5 + .5 * Math.sin(a * 26 + b)), (.66 + .42 * clamp((y + .01) / .11)) * (.94 + .08 * Math.sin(a * 71 + b * 3))); });
      lot.ajouter(g);
    }
    yield; { // duvet : disque bombé, crème, plus sombre au bord (dans le creux)
      const NA = 16, NR = 4, pos = []; const P = (a, t) => [NID.x + Math.cos(a) * t * NID.r * .9, .01 + .05 * (1 - t * t) + KIT.bruit2(Math.cos(a) * t * 3, Math.sin(a) * t * 3) * .012, NID.z + Math.sin(a) * t * NID.r * .8];
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { yield; const a0 = i / NA * 6.2832, a1 = (i + 1) / NA * 6.2832, t0 = j / NR, t1 = (j + 1) / NR; const A = P(a0, t0), B = P(a1, t0), Cc = P(a0, t1), D = P(a1, t1); if (j === 0) pos.push(...A, ...D, ...Cc); else pos.push(...A, ...D, ...B, ...A, ...Cc, ...D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      { const p = g.attributes.position, n = g.attributes.normal; let sy = 0; for (let i = 0; i < n.count; i++) sy += n.getY(i); if (sy < 0) { for (let i = 0; i < p.count; i += 3) { const a = p.getX(i + 1), b = p.getY(i + 1), c = p.getZ(i + 1); p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a, b, c); } g.computeVertexNormals(); } }
      LP.lisser(g, .8);
      LP.colorer(g, (x, y, z) => { const t = Math.hypot(x - NID.x, (z - NID.z) / .9) / NID.r; return kC(mixC(C('#f6ead4'), C('#d4bc96'), t * t), .95 + .07 * KIT.bruit2(x * 11, z * 11)); });
      lot.ajouter(g);
    }
    yield; { // flocons de duvet accrochés au bord intérieur et quelques-uns envolés sur le sable
      const g = LP.galet(3, 1, .7, 1, 1, .3); LP.lisser(g, 1); LP.colorer(g, (x, y) => kC(C('#fbf2e2'), .85 + .2 * clamp(y + .5)));
      const mats = [];
      for (let q = 0; q < 16; q++) { yield; const a = r() * 6.28, d = q < 11 ? NID.r * r.entre(.62, .9) : NID.r * r.entre(1.3, 2.6); const x = NID.x + Math.cos(a) * d, z = NID.z + Math.sin(a) * d * .88; const s = r.entre(.018, .034); mats.push(KIT.matrice(x, (q < 11 ? .04 : hauteur(x, z)) + s * .4, z, r() * 6, s)); }
      semer(lot, g, mats);
    }
    yield; { // brins de paille épars, couchés sur le sable autour du nid
      const g = LP.lame(1, .045, .05); g.rotateX(-Math.PI / 2 + .08); const cols = [], mats = [];
      for (let q = 0; q < 46; q++) { yield; const a = r() * 6.28, d = NID.r + r.entre(.05, .55) * (1 + r() * r() * 2); const x = NID.x + Math.cos(a) * d, z = NID.z + Math.sin(a) * d * .88; const L = r.entre(.08, .2);
        mats.push(KIT.matrice(x, hauteur(x, z) + .004, z, r() * 6.28, L, L)); cols.push(kC(PAILLE[q % 4], .9 + r() * .2)); }
      { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } semer(lot, g, mats, cols);
    }

    // ─ le rai de soleil : deux plans croisés additifs, d'une fente de la voûte (en haut à gauche) jusqu'au nid
    const rai = (() => {
      const H = 1.7, Wb = .42, Wt = .16; const geos = [];
      for (let k = 0; k < 1; k++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-Wb / 2, 0, 0, Wb / 2, 0, 0, -Wt / 2, H, 0, Wb / 2, 0, 0, Wt / 2, H, 0, -Wt / 2, H, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1], 2)); g.rotateY(k * Math.PI / 2); geos.push(g); }
      const g = KIT.fusionner(geos);
      const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit };
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uT, uNuit; varying vec2 vU;
void main(){ float bord = smoothstep(0., .35, vU.x) * smoothstep(1., .65, vU.x); float h = smoothstep(0., .25, vU.y) * smoothstep(1., .7, vU.y);
  float grain = .85 + .15 * sin(vU.y * 23. - uT * .7 + sin(vU.x * 9. + uT * .4) * 2.);
  gl_FragColor = vec4(vec3(1., .86, .58) * bord * h * grain * .16 * (1. - uNuit), 1.); }` });
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 6; mesh.frustumCulled = false; mesh.name = 'rai';
      mesh.position.set(NID.x - .08, -.02, NID.z + .05); mesh.rotation.set(0, 0, .36); mesh.rotateX(-.12);
      return mesh;
    })();
    yield; ajouter(rai);

    // ─ galets et cailloux
    const GALETS = [[-.78, .55, .1, 11], [.82, -.12, .075, 23], [-.42, 1.05, .06, 37], [.78, 2.3, .2, 41], [-1.25, 1.9, .2, 43], [-.62, -.55, .07, 17], [.3, .95, .05, 19]];
    for (const [x, z, s, gg] of GALETS) { yield;
      const g = LP.galet(gg, s * 1.25, s * .7, s, 1, .12); LP.lisser(g, .6); g.rotateY(gg); g.translate(x, hauteur(x, z) + s * .15, z);
      LP.colorer(g, (px, py, pz, nx, ny) => kC(mixC(C('#a89a86'), C('#ddd0b8'), clamp(ny * .5 + .5)), 1 - .25 * (1 - lisse(0, s * .5, py - hauteur(x, z))))); lot.ajouter(g);
      contacts.push({ x, z, rx: s * 1.7, rz: s * 1.1, k: .5 });
    }
    yield; { const g = LP.galet(5, 1, .6, .85, 0, .2); LP.colorer(g, () => [1, 1, 1], true); const mats = [], cols = [];
      for (let q = 0; q < 90; q++) { yield; const a = r() * 6.28, d = r.entre(.55, 3.8); const x = Math.cos(a) * d * 1.3, z = .3 + Math.sin(a) * d; if (pres(x, z) < .95 || Math.hypot(x - NID.x, z - NID.z) < NID.r + .2) continue; const s = r.entre(.012, .04); mats.push(KIT.matrice(x, hauteur(x, z), z, r() * 6.28, s, s * .7)); cols.push(r() < .5 ? C('#c8a982') : C('#a99a86')); if (s > .028) contacts.push({ x, z, rx: s * 1.6, rz: s, k: .35 }); }
      semer(lot, g, mats, cols); }

    // ─ végétation : touffes d'herbes sèches (premier plan, débordant du cadre), plantes grasses, fleurs, palme qui pend
    const ph = [], phG = [];
    const touffe = (x, z, s) => { ph.push({ x, y: hauteur(x, z) - .01, z, s, r: r() * 6.28 }); contacts.push({ x, z, rx: .16 * s, rz: .1 * s, k: .4 }); };
    // premier plan (portrait : coins bas ; paysage : bords)
    for (const [x, z, s] of [[-.62, 1.85, 1.6], [-.85, 2.1, 1.9], [-.45, 2.3, 1.3], [.66, 2.0, 1.7], [.9, 1.75, 1.3], [.5, 2.35, 1.5], [-1.4, 1.1, 1.3], [1.45, 1.0, 1.2], [-1.05, .2, 1.0], [1.1, .25, .9]]) { yield; touffe(x, z, s); }
    // au pied des parois de l'alcôve
    for (let q = 0; q < 240 && ph.length < 30; q++) { yield; const a = -.1 + r() * (Math.PI + .2); const x = Math.cos(a) * ALC.W * .9, z = ALC.z0 - Math.sin(a) * ALC.D * .85; if (Math.hypot(x - NID.x, z - NID.z) < NID.r + .25) continue; touffe(x, z, r.entre(.6, 1)); }
    // plus loin, épars
    for (let q = 0; q < 14; q++) { yield; const x = r.entre(-4, 4), z = r.entre(1.2, 4.2); if (Math.abs(x) < 1.6 && z < 2.6) continue; touffe(x, z, r.entre(.7, 1.2)); }
    const phHaut = [];
    for (const c of corniches) { yield; phHaut.push({ x: c.x, y: c.y, z: c.z, s: r.entre(.6, 1), r: r() * 6.28 }); }
    for (const x of [-.85, -.5, -.15, .3, .62, .9]) { yield; const s0 = Math.acos(clamp(x / (ALC.W + .12), -1, 1)); const o = O(s0); const w = .12; phHaut.push({ x: x + Math.cos(s0) * w, y: o[1] + Math.sin(s0) * w + .02, z: o[2] - .02, s: r.entre(.7, 1.1), r: r() * 6.28 }); }
    yield; { const gT = KIT.creerTouffes({ geometrie: true, couleurs: ['#94723e', '#efd69c'], brins: 9, hauteur: .26, largeur: .32, graine: 21 }); semer(lot, gT, phHaut.map((p) => KIT.matrice(p.x, p.y, p.z, p.r, p.s))); }
    // herbes plus vertes, plus rares, dans l'ombre de l'alcôve
    for (const [x, z] of [[-.85, -.35], [.92, -.3], [-.7, .05], [.62, -.62]]) { yield; ph.push({ x, y: hauteur(x, z) - .01, z, s: r.entre(.8, 1.1), r: r() * 6.28, teinte: [.72, .92, .55] }); }
    yield; ajouter(KIT.creerTouffes({ positions: ph, couleurs: ['#94723e', '#efd69c'], brins: 9, hauteur: .26, largeur: .32, souplesse: 3, graine: 21, nom: 'herbes', fusion: true }));
    void phG;
    // plantes grasses : rosettes de feuilles charnues (cônes aplatis), une fleur jaune ou rose au centre
    yield; {
      const feuille = LP.prisme(.06, .0, .3, 5); feuille.rotateX(-1.05); feuille.scale(1, .7, 1);
      const lotR = lot;
      const ROS = [[-1.0, .95, 1.1], [1.02, .7, 1], [-.95, -.62, .8], [.38, 1.55, .9], [-1.7, .55, 1.2], [1.8, 1.55, 1.3], [-.3, 2.1, 1.2], [-.55, 1.25, .7]];
      for (const [x, z, s] of ROS) { yield;
        const y0 = hauteur(x, z); const nF = 9;
        for (let f = 0; f < nF; f++) { const a = f / nF * 6.283 + r() * .3, sc = s * (f < 3 ? .7 : 1) * r.entre(.85, 1.1); const m = KIT.matrice(x, y0, z, a, sc); const g = feuille.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(f < 3 ? .5 : 0)).applyMatrix4(m);
          LP.colorer(g, (px, py) => { const t = clamp((py - y0) / (.12 * s)); return kC(mixC(C('#5e7a4c'), C('#a8b878'), t), 1); }); lotR.ajouter(g); }
        const fl = LP.galet(Math.round(x * 31), .03 * s, .02 * s, .03 * s, 1, .3); fl.translate(x, y0 + .07 * s, z); LP.colorer(fl, () => (x > 0 ? C('#f2b8a8') : C('#f4d46a'))); lotR.ajouter(fl);
        contacts.push({ x, z, rx: .2 * s, rz: .13 * s, k: .45 });
      }
    }
    // petites fleurs de sable sur tige (instances)
    yield; { const g = LP.galet(8, 1, .5, 1, 0, .1); LP.colorer(g, () => [1, 1, 1], true); const mats = [], cols = []; const pal = [C('#fff2d0'), C('#f6c6b4'), C('#f8dc80')];
      for (let q = 0; q < 26; q++) { yield; const base = ph[q % 12]; const x = base.x + r.entre(-.12, .12), z = base.z + r.entre(-.1, .1); const s = r.entre(.014, .022); mats.push(KIT.matrice(x, hauteur(x, z) + .1 + r() * .08, z, r() * 6, s)); cols.push(pal[q % 3]); }
      semer(lot, g, mats, cols); }
    // la palme sèche qui pend de la voûte (en haut à gauche) et une seconde plus courte à droite
    yield; {
      const lotP = KIT.lot('palmes');
      const palme = (x0, y0, z0, dirx, L, n, teinte) => {
        let px = x0, py = y0, pz = z0, e = .2; const pts = [];
        for (let i = 0; i <= n; i++) { pts.push([px, py, pz]); px += dirx * L / n * Math.cos(e) * .9; py -= L / n * Math.sin(e) * .8; pz += L / n * .3; e = Math.min(1.25, e + .13); }
        for (let i = 1; i < n; i++) { const [x, y, z] = pts[i], [x2, y2, z2] = pts[i + 1]; const t = i / n;
          for (const sg of [-1, 1]) { const Lf = .16 * Math.sin(Math.PI * Math.min(1, t * 1.2 + .1)) + .03; const g = LP.lame(Lf, .028, .1);
            g.rotateZ(sg * (1.1 + t * .3)); g.rotateY(Math.atan2(z2 - z, x2 - x)); g.translate(x, y, z);
            LP.colorer(g, () => kC(teinte, .85 + .25 * t)); lotP.ajouter(g); } }
        const tube = KIT.tube(pts.map(([x, y, z]) => ({ x, y, z })), (q) => .012 * (1 - q * .7), 4); const tg = LP.facettes(tube); LP.colorer(tg, () => kC(teinte, .7)); lotP.ajouter(tg);
      };
      { const top = (x) => { const s = Math.acos(clamp(x / ALC.W, -1, 1)); const o = O(s); return [x, o[1] + .04, o[2] + .06]; };
        let q = top(-.62); palme(q[0], q[1], q[2], 1, .6, 10, C('#c9a565'));
        q = top(.55); palme(q[0], q[1], q[2], -1, .45, 8, C('#b39050'));
        q = top(-.35); palme(q[0], q[1], q[2], .5, .42, 9, C('#8d9a5a')); }
      ajouter(lotP.maillage(KIT.materiauLP({ souple: .6, double: true })), 'palmes');
    }

    // ─ fruits : le fruit de jeu (une figue) près du nid ; la coupelle (bauge) à droite
    const fruits = KIT.creerFruits({ max: 24, detail: 2 }); ajouter(fruits.mesh, 'fruits');
    const JOUET0 = { x: .5, z: .3 };
    const jouet = { type: 'figue', i: -1, pos: { x: JOUET0.x, y: 0, z: JOUET0.z }, rayon: KIT.FRUITS.figue.taille * 1.3,
      poser(x, z, ry, rx, rz) { if (jouet.i < 0) return; const y = hauteur(x, z); jouet.pos.x = x; jouet.pos.y = y; jouet.pos.z = z; fruits.placer(jouet.i, x, y, z, ry, rx, rz); } };
    function remettreJouet() { if (jouet.i >= 0 && fruits.etat(jouet.i) && fruits.etat(jouet.i).actif) return jouet.i; jouet.i = fruits.ajouter('figue', JOUET0.x, hauteur(JOUET0.x, JOUET0.z), JOUET0.z, 1.3); jouet.poser(JOUET0.x, JOUET0.z, .6, .25, 0); return jouet.i; }
    remettreJouet();
    contacts.push({ x: JOUET0.x, z: JOUET0.z, rx: .1, rz: .06, k: .4 });
    const BG = { x: 1.3, z: .55 };
    const bauge = KIT.creerBauge({ centre: { x: BG.x, y: .005, z: BG.z }, rayon: .24, profondeur: .08, capacite: 8, types: ['datte', 'figue'], hauteur, places: 10, visuel: 2, echelleFruits: 1.1, pasPlaces: .5, tailleGouttes: .03, cuvette: { couleur: '#c0906a' } });
    yield; ajouter(bauge.groupe, 'coupelle'); bauge.groupe.userData.bauge = true; bauge.remplir(.5);
    contacts.push({ x: BG.x, z: BG.z, rx: .42, rz: .26, k: .45 });

    // ─ le sable peint (avec toutes les ombres de contact) et le sol
    const RECT = [-4.5, -3.2, 4.5, 5.8];
    const matSol = KIT.materiauLP({ carte: yield* peindreSable(THREE, RECT, pres, NID, contacts, KIT.alea(91)), carteRect: RECT });
    const sol = KIT.creerSol({ x0: -14, x1: 14, z0: -3.4, z1: 15, nx: 40, nz: 30, hauteur, materiau: matSol,
      couleur: (x, z) => { const ao = .88 + .12 * lisse(.9, 1.25, pres(x, z)); return [ao, ao, ao]; } });
    yield; ajouter(sol, 'sol');
    // ─ le haut du mur : corniches de grès en saillie (posées sur la façade réelle, par lancer de rayon), plantes grasses
    //   dessus, herbes sèches qui pendent dessous, trous d'hirondelle ; le mur s'assombrit doucement vers le haut
    yield; {
      const ray = new THREE.Raycaster(), tmp = lotGres.liste.map((g) => { const m = new THREE.Mesh(g); m.updateMatrixWorld(); return m; });
      const surface = (x, y) => { ray.set(new THREE.Vector3(x, y, 6), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObjects(tmp, false)[0]; return h ? h.point.z : null; };
      const feuille = LP.prisme(.05, .0, .22, 5); feuille.rotateX(-1.05); feuille.scale(1, .7, 1);
      for (const [x, y, w, plante] of [[-.62, 1.85, .42, 1], [.72, 2.15, .36, 1], [-.15, 2.65, .5, 0], [-1.05, 2.4, .3, 0], [1.1, 1.75, .3, 0]]) { yield;
        const zs = surface(x, y + .05); if (zs === null) continue;
        const g = LP.galet(Math.round(x * 50 + y * 7), w, .09, .2, 1, .12); LP.lisser(g, .7); g.translate(x, y, zs + .02);
        LP.colorer(g, (px, py, pz, nx, ny) => (ny > .5 ? [1.2, 1.16, 1.1] : [.86, .8, .74])); lotGres.ajouter(g);
        if (plante) { const nF = 8; for (let f = 0; f < nF; f++) { const gg = feuille.clone().applyMatrix4(KIT.matrice(x + (f % 3 - 1) * .04, y + .07, zs + .06, f / nF * 6.283, .8)); LP.colorer(gg, (px, py) => mixC(C('#5e7a4c'), C('#a8b878'), clamp((py - y) / .12))); lot.ajouter(gg); } }
        for (let q = 0; q < 6; q++) { const h = .14 + r() * .2; const gl = LP.lame(h, .035, (r() - .5) * .4); gl.rotateZ(Math.PI); gl.rotateY((r() - .5) * .8); gl.translate(x + (q / 5 - .5) * w * 1.4, y - .05, zs + .12); { const nn = gl.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, .5, .87); }
          LP.colorer(gl, (px, py) => mixC(C('#e8cf94'), C('#94723e'), clamp((y - .05 - py) / h))); lot.ajouter(gl); }
      }
      for (const [x, y, rr] of [[.35, 2.0, .06], [.48, 2.06, .045], [-.4, 2.25, .05], [.95, 2.6, .055]]) { yield; const zs = surface(x, y); if (zs === null) continue; const g = new THREE.CircleGeometry(rr, 9); g.deleteAttribute('uv'); g.scale(1, .75, 1); g.translate(x, y, zs + .012); const h = g.toNonIndexed(); h.computeVertexNormals(); LP.colorer(h, () => C('#6a3c26')); lot.ajouter(h); }
    }
    yield; ajouter(lot.maillage(KIT.materiauLP({ double: true })), 'nid');
    yield; ajouter(lotGres.maillage(matGres), 'gres');

    // ─ grains de poussière dans le rai de lumière (un appel, additif)
    const poussiere = (() => {
      const n = 60, pos = new Float32Array(n * 3); const rr = KIT.alea(721);
      for (let i = 0; i < n; i++) { const t = rr(); pos[i * 3] = NID.x - .1 - t * .65 + rr.entre(-.2, .2); pos[i * 3 + 1] = .1 + t * 1.6; pos[i * 3 + 2] = NID.z + rr.entre(-.3, .4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit, uPx: { value: 60 } };
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: `uniform float uT, uNuit, uPx; varying float vA;
void main(){ vec3 p = position; float ph = p.x * 5. + p.y * 4.; p.x += .06 * sin(uT * .31 + ph); p.z += .05 * cos(uT * .23 + ph); p.y += .05 * cos(uT * .4 + ph);
  vA = pow(.5 + .5 * sin(uT * (.7 + .3 * cos(ph)) + ph), 3.) * (1. - uNuit * .7);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(uPx * .012, 1., 7.); }`,
        fragmentShader: `varying float vA; void main(){ vec2 v = gl_PointCoord - .5; float r = dot(v, v); gl_FragColor = vec4(1., .9, .62, vA * (exp(-r * 60.) + .35 * exp(-r * 12.)) * .9); }` });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'poussiere';
      const vt = new THREE.Vector2();
      pts.onBeforeRender = (rd, s, cam) => { rd.getDrawingBufferSize(vt); const h = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * Math.tan(cam.fov * Math.PI / 360) * 4; U.uPx.value = vt.y / Math.max(.1, h); };
      return pts;
    })();
    yield; ajouter(poussiere);

    // ─ la toile de fond : ciel doré, soleil voilé, mesas lointaines, dunes (vue quand on recule, et sur les côtés en paysage)
    yield; const toile = yield* KIT.creerToileG({ px: [1024, 512], largeur: 40, hauteur: 11, decalage: [0, 4.3], parallaxe: [.3, .3], graine: 17,
      reference: { cible: { x: 0, y: .25, z: -.2 }, elevation: EL }, nuit: { teinte: [.14, .17, .3], etoiles: true },
      *peindre(c, W, H, rnd) {
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9b98a'); g.addColorStop(.35, '#f6d2a2'); g.addColorStop(.62, '#ffe7bf'); g.addColorStop(.75, '#f3cf9e'); g.addColorStop(1, '#e2b588');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        const sol = c.createRadialGradient(W * .28, H * .42, 0, W * .28, H * .42, W * .32); sol.addColorStop(0, 'rgba(255,246,214,.95)'); sol.addColorStop(.12, 'rgba(255,236,190,.6)'); sol.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = sol; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(255,${235 + rnd() * 20 | 0},${200 + rnd() * 40 | 0},${.05 + rnd() * .08})`; c.beginPath(); c.ellipse(rnd() * W, H * (.1 + rnd() * .45), 20 + rnd() * 120, 2 + rnd() * 7, 0, 0, 6.283); c.fill(); }
        const horizon = H * .72;
        const crete = (base, amp, f, ph, col, plat) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) { let y = base - amp * (.55 + .45 * Math.sin(x * f + ph) * Math.cos(x * f * .43 + ph * 2)); if (plat) { const m = Math.sin(x * f * .7 + ph); if (m > .35) y = base - amp * 1.25 - plat * (m - .35); } c.lineTo(x, y + rnd() * 1.2); } c.lineTo(W, H); c.fill(); };
        crete(horizon - 6, 46, .009, 1.3, 'rgba(203,150,132,.75)', 34);
        crete(horizon + 2, 26, .014, 4.1, 'rgba(214,160,124,.85)', 0);
        c.fillStyle = 'rgba(255,232,196,.35)'; c.fillRect(0, horizon - 30, W, 34);
        crete(horizon + 26, 22, .006, 2.2, '#e3b585', 0); crete(horizon + 54, 18, .0045, .7, '#e8c294', 0); crete(horizon + 92, 14, .0035, 5.2, '#ebc99c', 0);
        for (let i = 0; i < 260; i++) { const x = rnd() * W, y = horizon + 20 + rnd() * (H - horizon); c.strokeStyle = `rgba(${rnd() < .5 ? '255,236,200' : '190,140,100'},${.06 + rnd() * .08})`; c.lineWidth = 1 + rnd() * 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 3, x + 40 + rnd() * 40, y + rnd() * 2); c.stroke(); }
      } });
    yield; ajouter(toile.mesh);

    // ─ lumière : jour doré (0,40) → nuit (0,95) ; clés v1 pour le pelage + clés lp* pour le matériau commun
    const tableAmb = KIT.ambiances([
      { h: 0.0, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
      { h: 0.22, soleilCouleur: '#ffc89a', soleilIntensite: 1.6, cielHaut: '#c8a890', cielZenith: '#7a8aa8', cielHorizon: '#f0c4a0', cielBas: '#8a6a50', hemiIntensite: .6, brumeCouleur: '#e8c0a0', brumeDensite: 0, expo: 1, nuit: .35,
        lpSoleil: '#a47e60', lpCiel: '#8a7a70', lpSol: '#4a3a2a', lpContre: '#304060', lpBrume: '#d8b090' },
      { h: 0.3, soleilCouleur: '#ffe2b8', soleilIntensite: 2.3, cielHaut: '#f2dcbc', cielZenith: '#9ab4d4', cielHorizon: '#ffe6c0', cielBas: '#a08060', hemiIntensite: .75, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#c8a888', lpCiel: '#b2a492', lpSol: '#6a5a40', lpContre: '#26324a', lpBrume: '#ebc99c' },
      { h: 0.4, soleilCouleur: '#ffdcaa', soleilIntensite: 2.35, cielHaut: '#f4d8b0', cielZenith: '#a0b4cc', cielHorizon: '#ffe2b6', cielBas: '#a88462', hemiIntensite: .78, brumeCouleur: '#ebc99c', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#d8b898', lpCiel: '#c0b4a4', lpSol: '#706048', lpContre: '#283452', lpBrume: '#ebc99c' },
      { h: 0.66, soleilCouleur: '#ffd29a', soleilIntensite: 2.2, cielHaut: '#f0cca0', cielZenith: '#98aac4', cielHorizon: '#ffd8a8', cielBas: '#a07c5a', hemiIntensite: .72, brumeCouleur: '#e8c090', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#cc9c70', lpCiel: '#b09c84', lpSol: '#6a5438', lpContre: '#24304a', lpBrume: '#e8c090' },
      { h: 0.8, soleilCouleur: '#ff9e6a', soleilIntensite: 1.7, cielHaut: '#b07e74', cielZenith: '#4a4a6a', cielHorizon: '#e89a70', cielBas: '#6a4a3a', hemiIntensite: .5, brumeCouleur: '#c08070', brumeDensite: 0, expo: 1, nuit: .3,
        lpSoleil: '#a86848', lpCiel: '#7a6670', lpSol: '#3e2c22', lpContre: '#2a3456', lpBrume: '#b07a6a' },
      { h: 0.88, soleilCouleur: '#8aa0e0', soleilIntensite: .5, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#2a2018', hemiIntensite: .3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#33406a', lpCiel: '#28324e', lpSol: '#1a1510', lpContre: '#1c2a48', lpBrume: '#262c44' },
    ]);
    const dirJour = new THREE.Vector3(-5.4, 8.5, 4.2).normalize(), dirLune = new THREE.Vector3(-.3, .9, .35).normalize();
    const GAIN = { lpSoleil: 1.25, lpCiel: 1.12, lpSol: 1.0, lpContre: .9, lpBrume: 1 };
    function ambiance(h) { const a = tableAmb(h); a.soleilDir = dirJour.clone().lerp(dirLune, a.nuit).normalize(); for (const k in GAIN) if (a[k]) a[k].multiplyScalar(GAIN[k]); return a; }
    const LANTERNE = { x: .1, y: .85, z: .1 };
    function eclairer(h) {
      const a = ambiance(h); KIT.reglerLumiere(a); const u = KIT.u, n = a.nuit;
      u.lueurs.value[0].set(LANTERNE.x, LANTERNE.y, LANTERNE.z, 1.6); u.lueursC.value[0].setRGB(1.05 * n, .62 * n, .3 * n);
      u.lueurs.value[1].set(NID.x - .3, .5, NID.z + .1, .9); u.lueursC.value[1].setRGB(.35 * (1 - n), .24 * (1 - n), .1 * (1 - n));   // le rai de soleil éclaire un peu le creux
      for (let k = 2; k < 4; k++) u.lueursC.value[k].setRGB(0, 0, 0);
      u.flaque.value.set(NID.x, NID.z + .15, .7, .5 * n);
      u.brume.value.copy(a.lpBrume); u.brumeZ.value.set(-2.8, -3.6, .55);
      return a;
    }
    eclairer(.4);

    // ─ places sur le nid, petit graphe
    const places = []; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283; places.push({ x: NID.x + Math.cos(a) * .2, y: .03, z: NID.z + Math.sin(a) * .17 }); } places.push({ x: NID.x, y: .04, z: NID.z });
    const nav = KIT.creerGraphe(); const c0 = nav.point({ x: 0, y: hauteur(0, .55), z: .55 }, 'porte');
    const anneau = []; for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283 + .3; const x = Math.cos(a) * 1.0, z = .3 + Math.sin(a) * .65; anneau.push(nav.point({ x, y: hauteur(x, z), z }, 'sol')); }
    anneau.forEach((id, q) => { nav.relier(id, anneau[(q + 1) % 6], 'walk'); if (q % 2 === 0) nav.relier(id, c0, 'walk'); });
    const pB = nav.point({ x: BG.x - .05, y: hauteur(BG.x, BG.z + .36), z: BG.z + .36 }, 'bauge'); nav.relier(pB, anneau[0], 'walk'); nav.relier(pB, c0, 'walk');

    const ms = performance.now() - t0;
    let temps = 0;
    const decor = {
      version: 2, style: 'lowpoly',
      racine, village: 'refuge', nom: 'Le refuge', hauteur,
      // bornes : le sol sous l'arcade s'arrête à la paroi (demi-ellipse W × D) ; on reste à 0,3 du fond
      bornes: { x0: -1.4, x1: 1.6, z0: ALC.z0 - .58, z1: 1.4, y1: 2 },
      // la paroi de l'alcôve et le pied de la façade, en chapelet de petits cercles posés sur le bord réel du sol
      obstacles: [...Array.from({ length: 19 }, (_, i) => { const s = Math.PI * i / 18; return { x: ALC.W * .97 * Math.cos(s), z: ALC.z0 - ALC.D * .97 * Math.sin(s), r: .14 }; }),
        ...[1.15, 1.45, 1.75, 2.05, -1.15, -1.45, -1.75, -2.05].map((x) => ({ x, z: ALC.z0 - .1, r: .2 })),
        { x: BG.x, z: BG.z, r: .32 }, ...GALETS.map(([x, z, s]) => ({ x, z, r: s * 1.3 })), ...BLOCS.map((q) => ({ x: q.x, z: q.z + q.sz * .3, r: Math.min(q.sx, q.sz) * .9 }))],
      nav, cellules: [{ id: 'nid', nom: 'Le nid', etage: 0, famille: null, entree: c0, centre: { x: NID.x, y: .15, z: NID.z }, rayon: NID.r, sol: .02, places, capacite: places.length, bornes: { x0: -.45, x1: .45, y0: 0, y1: .6, z0: -.6, z1: .2 } }],
      bauge, agres: [], sources: [], fruits, jouet, remettreJouet, coupe() {}, plan: null,
      secouer() { return 0; }, creuser() {},
      cameras: {
        // hauteur vue visée : 3,0 en portrait (Nouk ≈ 35 % de la largeur à 390), 1,9 en paysage
        refuge: { cible: { x: NID.x, y: .2, z: NID.z }, hauteur: 3.0, hauteurPaysage: 1.9, angle: EL, elevation: EL },
        gros: { cible: { x: NID.x, y: .2, z: NID.z }, hauteur: 2.4, hauteurPaysage: 1.5, angle: EL, elevation: EL },
        village: { cible: { x: 0, y: .4, z: -.3 }, hauteur: 4.2, angle: EL, elevation: EL, position: { x: 0, y: 2.6, z: 6.8 }, fov: 36 },
        bauge: { cible: { x: BG.x, y: .05, z: BG.z }, hauteur: 1.4, angle: EL, elevation: EL, position: { x: 2.4, y: 1.6, z: 3.2 }, fov: 34 },
      },
      heureDoree: .40, heureNuit: .95,
      ambiance, toile, accent: '#c8814a',
      lumiere: { fond: '#e9c49a', lueurs: [{ x: LANTERNE.x, y: LANTERNE.y, z: LANTERNE.z, portee: 1.6, couleur: [1, .62, .3] }] },
      ciel: { mesh: toile.mesh, regler() {} },
      mesures: { ms: Math.round(ms) },
      animer(dt, t, h) {
        dt = Math.min(dt || 0, .1); temps = t ?? temps + dt; KIT.u.temps.value = temps;
        KIT.u.vent.value.set(.06 + .05 * Math.sin(temps * .3) + .03 * Math.sin(temps * 1.1), .02);
        if (h !== undefined && h !== null) eclairer(h);
        rai.visible = KIT.u.nuit.value < .98;
        bauge.animer(dt);
      },
      detruire() { racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.lowpoly && o.material.dispose) o.material.dispose(); }); toile.detruire(); racine.removeFromParent(); },
    };
    Object.assign(decor.mesures, KIT.mesurer(racine));
    return decor;
  }
  RF.decors.refuge = { creer: creerRefuge, creerG: creerRefugeG, nom: 'Le refuge' };
})();
