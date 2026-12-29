/* Le refuge vivant — rf-agres.js : l'aire de jeux et sa petite physique.

   Quand une créature joue sur un agrès, c'est CE fichier qui la conduit (et non plus un trajet imposé) : un corps en
   boule molle (rayon, demi-hauteur, poids = taille³, vitesse, rebond, frottement) contre des solides fixes ou mobiles
   (boîte orientée, capsule, plateau, goulotte ouverte, tube creux), à pas fixe de 1/120 s. En sortant, elle est rendue
   à la marche : posée au sol, vitesse nulle, navigation rétablie.

   Agrès : la bascule-catapulte (un gros saute, les petits s'envolent et planent comme des écureuils volants), la
   balançoire, le toboggan, les plateformes suspendues à des chaînes, le tube en S. Au refuge : une petite balançoire
   et une petite bascule. Les dimensions viennent de la plus grande créature possible (voir TAILLES ci-dessous).

   RF.agres.installer(THREE, KIT, decor, village)   pose les agrès dans un décor (appelé à sa création)
   RF.agres.pas(dt, monde, decor)                   physique, envies, rires ; appelé par RF.mouvement.pas
   RF.agres.inscrire(c, agres, a) → bool            la créature va jouer (activité de l'esprit « agres » ou « jouer »)
   RF.agres.activite(c, a, dt) → bool               vrai quand son tour est fini
   RF.agres.quitter(c)                              on s'en va (nuit, festin…) : le corps retombe en douceur
   RF.agres.saisir / tirer / lacher / appeler       le doigt : appeler, tirer la balançoire, peser sur la bascule
   RF.agres.stats                                   usages, planés, filet de sûreté */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const G = 15.4, H = 1 / 120;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /* ── Tailles : la plus grande créature possible (fusion, taille 1,9) et la plus petite (nouveau-né, 0,36). ── */
  const TAILLES = {
    max: 1.9, adulte: 1.39, min: .36,
    rayonMax: .25 * 1.9 * 1.2,       // 0,57 : boule la plus large
    hauteurMax: .5 * 1.9 * .94,      // 0,89
    goulotte: .72,                   // demi-largeur intérieure du toboggan (≥ 0,57 × 1,15)
    tube: .66,                       // rayon intérieur du tube
    plateau: .8,                     // rayon d'une plateforme suspendue
    siege: .72,                      // demi-largeur de l'assise de la balançoire
    montants: 1.2,                   // écart des montants au milieu (passage libre ± 1,1)
    planche: .75,                    // demi-largeur de la planche de la bascule
  };
  // le corps tel que la physique le voit (indépendant des formes du moment)
  const rayonDe = (c) => .25 * (c.taille || 1) * (1 + clamp((c.profil && c.profil.shape) ?? .5) * .2);
  const demiDe = (c) => .25 * (c.taille || 1) * (.94 - clamp((c.profil && c.profil.shape) ?? .5) * .09) + .006;
  const poidsDe = (c) => Math.pow(c.taille || 1, 3);
  const estPetit = (c) => (c.taille || 1) < 1.02;
  const estGros = (c) => c.stade !== 'juvenile' && (c.taille || 1) >= .98;

  const stats = { filet: 0, usages: {}, planes: [], envols: 0, maxJoueurs: 0, abandons: 0 };

  const E = () => RF.esprit, MV = () => RF.mouvement;
  let MONDE = null, DECOR = null, S_ = null;       // contexte du pas en cours
  const alea = () => (MONDE && E() && E().alea ? E().alea(MONDE).suivant() : Math.random());
  const solDe = (x, z) => MV().sol(DECOR, x, z);
  const muet = () => !MONDE || MONDE._muet || (RF.monde && MONDE !== RF.monde);
  function son(type, x, z, o) { try { if (!muet() && RF.son && !RF.son._bouchon && RF.son.evenement) RF.son.evenement(type, x, z, o); } catch (e) { /* son absent */ } }
  function cri(c, genre, f) { try { if (E() && E().cri && !muet()) E().cri(MONDE, c, genre, f); } catch (e) { /* voix absente */ } }
  function emettre(type, evt) { try { if (!muet() && RF.emit) RF.emit(type, evt); } catch (e) { /* rien */ } }
  function decouvrir(c, cle) { try { if (RF.culture && RF.culture.trouvaille) RF.culture.trouvaille(MONDE, c, cle); } catch (e) { /* rien */ } }

  /* ═════════ solides ═════════ */
  // Capsule { a, b, r } : montants, poutres, rambardes. Le corps est une boule molle (il s'enfonce un peu puis repart).
  function contreCapsule(j, s, rest) {
    const ax = s.a.x, ay = s.a.y, az = s.a.z, dx = s.b.x - ax, dy = s.b.y - ay, dz = s.b.z - az;
    const u = clamp(((j.x - ax) * dx + (j.y - ay) * dy + (j.z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1));
    return contrePoint(j, ax + dx * u, ay + dy * u, az + dz * u, s.r, rest);
  }
  function contrePoint(j, px, py, pz, epais, rest) {
    let nx = j.x - px, ny = j.y - py, nz = j.z - pz; const d = Math.hypot(nx, ny, nz), min = epais + Math.min(j.r, j.h * 1.15);
    if (d >= min || d < 1e-5) return false;
    nx /= d; ny /= d; nz /= d;
    j.x += nx * (min - d); j.y += ny * (min - d); j.z += nz * (min - d);
    const vn = j.vx * nx + j.vy * ny + j.vz * nz;
    if (vn < 0) { const k = (1 + (rest ?? .35)) * vn; j.vx -= k * nx; j.vy -= k * ny; j.vz -= k * nz; j.choc = Math.max(j.choc || 0, clamp(-vn / 6)); }
    return true;
  }
  // Boîte orientée (tournée dans le plan x-y d'un angle a) : planche, plateau, marche.
  function contreBoite(j, b, rest) {
    const ca = Math.cos(b.a || 0), sa = Math.sin(b.a || 0), rx = j.x - b.x, ry = j.y - b.y;
    const lx = rx * ca + ry * sa, ly = -rx * sa + ry * ca, lz = j.z - b.z;
    const qx = clamp(lx, -b.hx, b.hx), qy = clamp(ly, -b.hy, b.hy), qz = clamp(lz, -b.hz, b.hz);
    return contrePoint(j, b.x + qx * ca - qy * sa, b.y + qx * sa + qy * ca, b.z + qz, 0, rest);
  }

  /* ═════════ le corps d'un joueur ═════════ */
  function prendre(j) {
    const c = j.c;
    j.r = rayonDe(c); j.h = demiDe(c); j.m = poidsDe(c);
    j.x = c.x; j.y = c.y + j.h; j.z = c.z; j.vx = j.vy = j.vz = 0; j.phys = true; j.spin = 0;
    c._jeu = j;
    const m = c._m; if (m) { m.segs = []; m.arrive = true; m.tenu = null; m.porte = null; m.dy = 0; m.vy = 0; m.dans = null; m.appui = null; }
    c.dans = null;
  }
  // Rendre la créature à la marche : posée, sans vitesse. En l'air, elle tombe sous la gravité ordinaire.
  function rendre(j) {
    const c = j.c; j.phys = false;
    if (c._jeu !== j) return;
    c._jeu = null; c._formeP = null; c.herisse = Math.min(c.herisse || 0, .3); c.tangage = 0; c.roulis = 0;
    const sol = solDe(c.x, c.z), m = c._m;
    if (m) { m.segs = []; m.arrive = true; m.tenu = null; m.appui = null; m.yCible = null; m.vy = 0; m.dy = Math.max(0, c.y - sol); m.enGuide = false; }
    c._yb = sol; c.y = sol + (m ? m.dy : 0);
  }
  // Bond : une vraie parabole vers une cible (qui peut bouger), avec un sommet à « haut » au-dessus.
  function bond(j, cible, haut, suite) {
    const p = typeof cible === 'function' ? cible() : cible;
    const sommet = Math.max(j.y, p.y) + haut;
    const vy = Math.sqrt(2 * G * Math.max(.02, sommet - j.y));
    const T = vy / G + Math.sqrt(2 * Math.max(.02, sommet - p.y) / G);
    j.vy = vy; j.etat = 'bond'; j.t = 0; j.bond = { cible, T, suite };
    j.c.ressort[0] = -.22;
  }
  function pasBond(j, dt) {
    const b = j.bond, p = typeof b.cible === 'function' ? b.cible() : b.cible, reste = b.T - j.t;
    j.t += dt;
    if (reste <= dt * 1.01) {
      j.x = p.x; j.y = p.y; j.z = p.z; const vy = j.vy; j.vx = j.vz = j.vy = 0; j.etat = 'pose'; j.t = 0; j.c.ressort[0] = clamp(-vy / 16, 0, .42);
      if (b.suite) b.suite(j, vy);
      return;
    }
    // la vitesse horizontale vise toujours la cible ; la verticale rattrape une cible qui bouge
    j.vx = (p.x - j.x) / reste; j.vz = (p.z - j.z) / reste;
    j.vy -= G * dt;
    const attendu = j.y + j.vy * reste - .5 * G * reste * reste;
    j.vy += (p.y - attendu) / reste * Math.min(1, dt * 6);
    j.x += j.vx * dt; j.z += j.vz * dt; j.y += j.vy * dt;
    if (Math.abs(j.vx) > .3) tourner(j, j.vx, j.vz, dt);
  }
  function tourner(j, vx, vz, dt) { j.c.lacet += wrap(Math.atan2(-vz, vx) - j.c.lacet) * (1 - Math.exp(-dt * 8)); }

  /* ═════════ le vol plané, comme un écureuil volant ═════════ */
  function planer(j, cible, opts) {
    j.etat = 'plane'; j.t = 0;
    j.cible = cible || pointDeChute(j, j.x, j.z);
    j.cap = Math.hypot(j.vx, j.vz) > .4 ? Math.atan2(j.vz, j.vx) : Math.atan2(j.cible.z - j.z, j.cible.x - j.x);
    j.v = Math.max(1.2, Math.hypot(j.vx, j.vz));
    j.vol = { x0: j.x, z0: j.z, haut: j.y - j.h - solDe(j.x, j.z), t: 0, ouvert: false, source: (opts && opts.source) || j.eq.type };
    stats.envols++;
  }
  // Où se poser : près d'un ami au calme, ou sur un coin de sol libre, à quelques pas.
  function pointDeChute(j, x, z) {
    let best = null, bs = -1e9;
    const eq = j.eq;
    for (let k = 0; k < 28; k++) {
      const a = alea() * 6.283, d = 2.5 + alea() * 4.5;
      const p = { x: x + Math.cos(a) * d * 1.2, z: z + Math.sin(a) * d * .55 };
      if (!libre(p.x, p.z, j.r + .25, j.c)) continue;
      let s = alea() + (j.sens ? clamp((p.x - x) * j.sens, -4, 4) * .25 : 0) - Math.abs(p.z - eq.z) * .15;
      for (const o of MONDE.creatures) if (o !== j.c && !o._absent && !o._jeu) { const dd = Math.hypot(o.x - p.x, o.z - p.z); if (dd < 1.6 && dd > j.r + rayonDe(o) + .2) s += .4 + (E() ? E().lien(j.c, o).ami : 0); }
      if (s > bs) { bs = s; best = p; }
    }
    return best || eq.sortie(j);
  }
  // un point de sol où l'on peut se tenir
  function libre(x, z, r, moi) {
    const d = DECOR; if (!d) return false;
    const b = d.bornes; if (b && (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r)) return false;
    for (const o of d.obstacles || []) if (Math.hypot(x - o.x, z - o.z) < o.r + r * .9) return false;
    const h = solDe(x, z); if (Math.abs(h) > .45) return false;
    const bg = d.bauge && MV().P3(d.bauge.centre); if (bg && Math.hypot(x - bg.x, z - bg.z) < (d.bauge.rayon || 1.5) + r) return false;
    for (const o of MONDE.creatures) if (o !== moi && !o._absent && !o._jeu && Math.hypot(o.x - x, o.z - z) < r + rayonDe(o)) return false;
    return true;
  }
  function pasPlane(j, dt) {
    const c = j.c, v = j.vol; v.t += dt; j.t += dt;
    const sol = solDe(j.x, j.z);
    if (!v.ouvert) {                          // la montée : en boule, puis on s'étale près du sommet
      j.vy -= G * dt;
      j.x += j.vx * dt; j.z += j.vz * dt; j.y += j.vy * dt;
      v.haut = Math.max(v.haut, j.y - j.h - sol);
      c._formeP = { boule: .7, goutte: .3 };
      if (j.vy < 1.2) {
        if (j.y - j.h - sol > .75) { v.ouvert = true; son('plane', j.x, j.z); if (j.peur) cri(c, 'surprise', .7); j.v = Math.max(1.4, Math.hypot(j.vx, j.vz)); j.cap = Math.atan2(j.vz, j.vx || 1e-3); }
        else if (j.vy < -.5 && j.y - j.h <= sol + .02) return atterrir(j, sol);
      }
    } else {
      const dx = j.cible.x - j.x, dz = j.cible.z - j.z, d = Math.hypot(dx, dz), haut = j.y - j.h - sol;
      const voulu = Math.atan2(dz, dx), e = wrap(voulu - j.cap), virage = clamp(e * 2.5, -2.1, 2.1);
      j.cap += virage * dt;
      j.v = damp(j.v, clamp(d * 1.7 + .35, .5, 3.2), 2.2, dt);
      // portance : la chute se freine et se stabilise ; trop loin de la cible, on se laisse couler un peu plus
      const chute = v.t > 4.5 ? -2.4 : d < .5 ? -1.7 : haut > 1.6 && d < 1.5 ? -1.8 : -.95;
      j.vy = damp(j.vy, chute, 3.2, dt);
      j.vx = Math.cos(j.cap) * j.v; j.vz = Math.sin(j.cap) * j.v;
      j.x += j.vx * dt; j.z += j.vz * dt; j.y += j.vy * dt;
      c._formeP = { galette: 1 };
      c.ressort[0] = damp(c.ressort[0], .46 + Math.sin(v.t * 23) * .045, 10, dt);     // bords qui frémissent
      c.ressort[2] = Math.sin(v.t * 17) * .07; c.herisse = .45;
      c.tangage = damp(c.tangage || 0, clamp(virage * .28, -.5, .5), 6, dt);             // penché dans le virage
      c.roulis = damp(c.roulis || 0, -.1, 4, dt);
      if (j.y - j.h <= sol + .02) return atterrir(j, sol);
    }
    tourner(j, j.vx, j.vz, dt);
    const b = DECOR.bornes; if (b) { if (j.x < b.x0 + j.r || j.x > b.x1 - j.r) j.vx = -j.vx, j.cap = Math.PI - j.cap; j.x = clamp(j.x, b.x0 + j.r, b.x1 - j.r); j.z = clamp(j.z, b.z0 + j.r, b.z1 - j.r); }
  }
  function atterrir(j, sol) {
    const c = j.c, v = j.vol;
    j.y = sol + j.h;
    if (v) {
      stats.planes.push({ haut: +v.haut.toFixed(2), duree: +v.t.toFixed(2), loin: +Math.hypot(j.x - v.x0, j.z - v.z0).toFixed(2), source: v.source });
      if (stats.planes.length > 4000) stats.planes.shift();
      if (v.ouvert && v.t > 1) { decouvrir(c, v.source === 'catapulte' ? 'catapulte' : 'planer'); if (alea() < .5) decouvrir(c, 'planer'); }
      j.vol = null;
    }
    c.ressort[0] = .4; j.choc = .5; son('plouf', j.x, j.z, { force: .5, taille: c.taille });
    if (j.eq.poussiere) j.eq.poussiere(j.x, sol, j.z, .6);
    j.etat = 'roule'; j.t = 0; j.vy = 1.1 + Math.min(.6, j.v ? j.v * .15 : 0); j.vx *= .75; j.vz *= .75;
  }
  // le roulé-boulé, puis on se remet d'aplomb
  function pasRoule(j, dt) {
    const c = j.c; j.t += dt;
    j.vy -= G * dt; j.y += j.vy * dt;
    const sol = solDe(j.x, j.z);
    if (j.y - j.h <= sol) { j.y = sol + j.h; if (j.vy < -1.2) { j.vy = -j.vy * .32; c.ressort[0] = .25; } else j.vy = 0; const f = Math.exp(-2.8 * dt); j.vx *= f; j.vz *= f; }
    let nx = j.x + j.vx * dt, nz = j.z + j.vz * dt;
    for (const o of DECOR.obstacles || []) { const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz), min = o.r + j.r * .9; if (d < min && d > 1e-4) { nx = o.x + dx / d * Math.min(min, d + 2 * dt); nz = o.z + dz / d * Math.min(min, d + 2 * dt); j.vx *= .9; j.vz *= .9; } }
    j.x = nx; j.z = nz;
    const sp = Math.hypot(j.vx, j.vz);
    c._formeP = { boule: 1 };
    if (sp > .25) { j.spin -= sp / Math.max(.15, j.h) * dt * (Math.cos(c.lacet) * j.vx - Math.sin(c.lacet) * j.vz >= 0 ? 1 : -1); c.roulis = wrap(j.spin); }
    else { c.roulis = damp(c.roulis || 0, 0, 9, dt); j.spin = c.roulis; }
    c.tangage = damp(c.tangage || 0, 0, 6, dt);
    if (j.t > .5 && sp < .25 && j.vy === 0 && Math.abs(c.roulis) < .15) {
      c._rire = .9 + alea(); cri(c, 'joie', .7);
      if (j.peur) { j.peur = false; c.besoins.estime = clamp(c.besoins.estime + .3); c.humeur.plaisir = clamp(c.humeur.plaisir + .2); c.herisse = .6; }
      finir(j);
    }
  }
  // sortie : un petit bond vers un coin libre à côté de l'agrès, puis on rend la main
  function sortir(j) {
    const p = j.eq.sortie(j);
    bond(j, { x: p.x, y: solDe(p.x, p.z) + j.h, z: p.z }, .35, () => finir(j));
  }
  function finir(j) { j.fini = true; rendre(j); }
  // parti en plein jeu : une fois posé, il reprend la route qu'on lui a demandée entre-temps
  function reprendre(j) {
    const c = j.c, m = c._m, but = m && !m.arrive && m.segs.length ? m.but : null;
    rendre(j);
    if (but) MV().aller(c, { x: but.x, y: but.y, z: but.z }, { proche: m.proche }, DECOR);
  }

  /* ═════════ agrès : socle commun ═════════ */
  function creerEq(o) {
    return Object.assign({
      joueurs: [], t: 0, solides: [], obstacles: [], capacite: 2, envie: 1,
      y0: 0,
      accepte() { return this.joueurs.length < this.capacite; },
      role() { return 'joueur'; },
      pas() {}, jouer() {}, animer() {},
      // un coin d'attente, par rang dans la file
      attente(j) { const k = this.joueurs.indexOf(j); return { x: this.x + (k % 2 ? 1 : -1) * (.6 + .5 * Math.floor(k / 2)), z: this.z + this.prof + j.r + .25 }; },
      sortie(j) {
        for (let k = 0; k < 20; k++) { const p = { x: this.x + (alea() - .5) * this.long * 1.2, z: this.z + this.prof + j.r + .2 + alea() * 1.2 }; if (libre(p.x, p.z, j.r + .05, j.c)) return p; }
        return this.attente(j);
      },
      long: 3, prof: 1,
    }, o);
  }
  // copains qui attendent
  const enAttente = (eq, role) => eq.joueurs.filter((j) => (!role || j.role === role) && j.etat === 'attente');

  /* ── La bascule-catapulte ──
     Planche épaisse sur un pivot rond ; l'angle suit le vrai couple (poids × bras). Les petits s'assoient sur le bout
     bas (A, x < 0) ; un gros grimpe au perchoir (x > 0), prend son élan, saute en boule et s'écrase sur le bout haut. */
  function bascule(x, z, k, refuge) {
    const L = 2 * k, larg = TAILLES.planche * (refuge ? .6 : 1), pivotH = .52 * k + .04, ep = .09 * k;
    const thM = Math.asin(clamp((pivotH - ep) / L, 0, .6));
    const eq = creerEq({
      type: refuge ? 'petite-bascule' : 'catapulte', nom: refuge ? 'La petite bascule' : 'La bascule-catapulte', x, z, L, larg, pivotH, ep, thM, k,
      long: 2 * L + 1.6, prof: larg + .15, capacite: refuge ? 2 : 4, th: thM, om: 0, appui: 0, envie: refuge ? .5 : 1.8,
      perchoir: refuge ? null : { x: x + L + .95, h: 1.55, r: .72 },
      role(c) {
        const a = this.joueurs.filter((j) => j.role === 'petit').length, gros = this.joueurs.some((j) => j.role === 'gros'), b = this.joueurs.some((j) => j.role === 'face');
        if (this.perchoir && estGros(c) && !gros && !b) return 'gros';
        if (refuge) return a < 1 ? 'petit' : !b ? 'face' : null;
        if (estPetit(c) && a < 2) return 'petit';
        if (!gros && !b && a >= 1 && alea() < .5) return 'face';      // à défaut de gros : on se balance à deux
        if (a < 1 && !estGros(c)) return 'petit';
        return null;
      },
      accepte(c) { return this.joueurs.length < this.capacite && !!this.role(c); },
      // point du dessus de la planche à l'abscisse u (repère de la planche)
      dessus(u, j) { const ca = Math.cos(this.th), sa = Math.sin(this.th), d = ep + .04 * k + j.h; return { x: this.x + u * ca - sa * d, y: this.y0 + pivotH + u * sa + ca * d, z: this.z + (j.dz || 0) }; },
      attente(j) {
        if (j.role === 'gros') return { x: this.perchoir.x + this.perchoir.r + j.r + .35, z: this.z + .4 };
        const i = this.joueurs.filter((o) => o.role === j.role).indexOf(j);
        return { x: this.x + (j.role === 'face' ? 1 : -1) * L * (.85 - i * .45), z: this.z + this.prof + j.r + .2 };
      },
      sortie(j) {
        const s = j.role === 'petit' ? -1 : 1;
        for (let i = 0; i < 20; i++) { const p = { x: this.x + s * (.4 + alea() * (L + .5)), z: this.z + this.prof + j.r + .15 + alea() * 1.1 }; if (libre(p.x, p.z, j.r + .05, j.c)) return p; }
        return { x: this.x + s * L * .5, z: this.z + this.prof + j.r + .4 };
      },
      siege(j) {
        const s = j.role === 'face' ? 1 : -1; let u = L - j.r * .9;
        const pris = this.joueurs.filter((o) => o !== j && o.phys && o.u * s > 0).sort((a, b) => Math.abs(b.u) - Math.abs(a.u));
        for (const o of pris) if (Math.abs(u - Math.abs(o.u)) < j.r + o.r + .06) u = Math.abs(o.u) - o.r - j.r - .08;
        j.u = s * Math.max(.5, u); j.dz = 0; return j.u;
      },
      pas(dt) {
        // couple : planche (équilibrée) + corps assis ; rappel des bouts par le sol
        let couple = 0, inertie = 1.2 * (2 * L) * (2 * L) / 12;
        for (const j of this.joueurs) if (j.etat === 'assis') { couple -= j.m * j.u * G * Math.cos(this.th); inertie += j.m * j.u * j.u; }
        if (this.appui) { couple -= this.appui * L * G * 1.2; }           // le doigt sur un bout
        this.om += couple / inertie * dt;
        this.om *= Math.exp(-.55 * dt);
        this.th += this.om * dt;
        if (Math.abs(this.th) >= thM && this.th * this.om > 0) {
          const bas = this.th > 0 ? -1 : 1, choc = Math.abs(this.om);
          this.th = thM * Math.sign(this.th);
          // au bout de la course : la planche claque ; à deux, celui du bas repousse le sol du pied
          if (choc > .6) { son('bois', this.x + bas * L, this.z, { force: clamp(choc / 3) }); this.poussiere(this.x + bas * L, this.y0, this.z, clamp(choc / 3)); }
          const assis = this.joueurs.filter((j) => j.etat === 'assis');
          const duo = assis.some((j) => j.u > 0) && assis.some((j) => j.u < 0);
          this.om = -this.om * .18;
          if (duo) { const j = assis.find((o) => Math.sign(o.u) === bas); if (j && j.tours < 9) { j.tours++; this.om = bas * 2.1; j.c.ressort[0] = .25; if (j.tours % 3 === 1) cri(j.c, 'joie', .6); } }
        }
      },
      jouer(j, dt) {
        const c = j.c;
        if (j.etat === 'attente') {
          if (j.role === 'petit' || j.role === 'face') {
            // on monte quand le bout est libre et calme
            if (!this.joueurs.some((o) => o.role === 'gros' && (o.etat === 'saut' || o.etat === 'elan')) && (j.role !== 'face' || j.t > 3 || refuge)) {
              prendre(j); this.siege(j); bond(j, () => this.dessus(j.u, j), .4, () => { j.etat = 'assis'; j.tours = 0; j.t = 0; this.om += (j.u > 0 ? -1 : 1) * .25 * j.m; son('bois', j.x, j.z, { force: .25 }); if (j.peur) { c.herisse = .7; cri(c, 'surprise', .5); } });
            } else if (j.t > 25) { stats.abandons++; j.fini = true; }
          } else if (this.joueurs.some((o) => o.role === 'petit' && o.etat === 'assis')) {
            prendre(j); bond(j, { x: this.perchoir.x, y: this.y0 + this.perchoir.h + j.h, z: this.z }, .5, () => { j.etat = 'elan'; j.t = 0; son('bois', j.x, j.z, { force: .2 }); encourager(this, j); });
          } else if (j.t > 20) { stats.abandons++; j.fini = true; }
          return;
        }
        if (j.etat === 'elan') {                 // il se tasse, se balance, puis se met en boule
          j.t += dt; tourner(j, -1, 0, dt);
          c._formeP = j.t < .9 ? { galette: .55 } : { boule: 1 };
          c.ressort[0] = j.t < .9 ? .2 + .12 * Math.sin(j.t * 14) : -.1;
          if (j.t > 1.25 && this.joueurs.some((o) => o.role === 'petit' && o.etat === 'assis') && !this.joueurs.some((o) => o.role === 'petit' && o.etat === 'bond')) {
            if (this.th < thM * .8) return;
            j.qualite = .75 + alea() * .5 * (.6 + (c.traits.energie ?? .5));
            j.u = L - j.r * .8;
            bond(j, () => this.dessus(j.u, j), .35 + .55 * j.qualite, (o, vy) => this.ecraser(o, Math.abs(vy)));
            j.etat = 'saut'; cri(c, 'joie', .8);
          } else if (j.t > 9) sortir(j);
          return;
        }
        if (j.etat === 'saut') { pasBond(j, dt); if (j.etat === 'bond') j.etat = 'saut'; c._formeP = { boule: 1 }; return; }
        if (j.etat === 'assis') {
          j.t += dt;
          const p = this.dessus(j.u, j); j.x = p.x; j.y = p.y; j.z = p.z;
          c.roulis = this.th; c.tangage = 0;
          tourner(j, j.u > 0 ? -1 : 1, 0, dt);
          c._formeP = { galette: .3, boule: .5 };
          const partenaire = this.joueurs.some((o) => o !== j && o.etat === 'assis' && o.u * j.u < 0);
          const gros = this.joueurs.some((o) => o.role === 'gros');
          if (j.role === 'gros') { if (j.t > 1.4) sortir(j); }
          else if (partenaire && j.t > 7) sortir(j);
          else if (!partenaire && !gros && j.t > (refuge ? 8 : 16)) sortir(j);
          else if (j.t > 30) sortir(j);
          if (j.etat === 'bond') c.roulis = 0;
        }
      },
      // l'impact : le gros donne tout son élan à la planche, les petits du bout d'en face s'envolent
      ecraser(g, vitesse) {
        g.etat = 'assis'; g.t = 0; g.tours = 0;
        const petits = this.joueurs.filter((o) => o.etat === 'assis' && o.u < 0);
        let I = 1.2 * (2 * L) * (2 * L) / 12 + g.m * g.u * g.u; for (const p of petits) I += p.m * p.u * p.u;
        const om = g.m * vitesse * g.u / I;                       // moment cinétique du choc
        this.om = -om; son('catapulte', this.x, this.z, { force: clamp(g.m / 3), taille: g.c.taille });
        this.poussiere(this.x + L, this.y0, this.z, 1);
        g.c.ressort[0] = .5; g.c.besoins.estime = clamp(g.c.besoins.estime + .2); g.c._rire = 1.5;
        for (const p of petits) {
          // la planche flexible claque : d'autant plus haut que le gros est lourd et qu'il a bien sauté
          const rapport = g.m / (g.m + p.m);
          const vy = clamp(2.2 + om * Math.abs(p.u) * .5 + 3.2 * Math.sqrt(g.m) * g.qualite * rapport, 5.5, 11.5);
          p.etat = 'ejecte'; p.vy = vy; p.vx = -(.9 + alea() * 1.2); p.vz = (alea() - .5) * 1.6; p.sens = -1;
          p.c.ressort[0] = -.35; cri(p.c, p.peur ? 'surprise' : 'joie', 1);
          planer(p, null, { source: 'catapulte' });
          stats.catapulte = stats.catapulte || []; stats.catapulte.push({ gros: +g.c.taille.toFixed(2), petit: +p.c.taille.toFixed(2), vy: +vy.toFixed(2) });
          if (stats.catapulte.length > 500) stats.catapulte.shift();
        }
        if (petits.length) { decouvrir(g.c, 'catapulte'); emettre('agres', { acteurs: [g.c.id].concat(petits.map((p) => p.c.id)), agres: this.id, effet: 'envol', lieu: { x: this.x, y: this.y0 + 1, z: this.z } }); }
      },
    });
    // obstacles pour ceux qui passent : toute la longueur de la planche, et le perchoir
    for (let u = -L; u <= L + .01; u += L / 2) eq.obstacles.push({ x: x + u, z, r: larg + .05 });
    if (eq.perchoir) eq.obstacles.push({ x: eq.perchoir.x, z, r: eq.perchoir.r + .05 });
    return eq;
  }

  /* ── La balançoire : un vrai pendule, assise en creux où la boule tient sans glisser. ── */
  function balancoire(x, z, k, refuge) {
    const haut = 3.1 * k + (refuge ? .1 : 0), L = 2.35 * k, demi = TAILLES.siege * (refuge ? .62 : 1), zm = TAILLES.montants * (refuge ? .6 : 1);
    const eq = creerEq({
      type: refuge ? 'petite-balancoire' : 'balancoire', nom: refuge ? 'La petite balançoire' : 'La balançoire', x, z, haut, L, demi, zm, k,
      long: 2 * L + .6, prof: zm + .2, capacite: refuge ? 2 : 3, th: 0, om: 0, doigt: null, envie: 1.5,
      role() { return !this.joueurs.some((j) => j.role === 'assis') ? 'assis' : !this.joueurs.some((j) => j.role === 'pousseur') ? 'pousseur' : 'file'; },
      siege(j) { const s = Math.sin(this.th), co = Math.cos(this.th), d = L - j.h - .03; return { x: this.x + s * d, y: this.y0 + haut - co * d, z: this.z }; },
      attente(j) { const i = this.joueurs.indexOf(j); return j.role === 'pousseur' ? { x: this.x - L * .86 - j.r - .2, z: this.z } : { x: this.x - .5 + i * .8, z: this.z + this.prof + j.r + .25 }; },
      pas(dt) {
        if (this.doigt != null) { const t = clamp(this.doigt, -1.1, 1.1); this.om = (t - this.th) * 8; this.th += this.om * dt; return; }
        this.om += -(G / L) * Math.sin(this.th) * dt;
        this.om *= Math.exp(-.14 * dt);
        this.th += this.om * dt;
        if (Math.abs(this.th) > 1.15) { this.th = 1.15 * Math.sign(this.th); this.om = 0; }
        const v = Math.sign(this.om);
        if (v && v !== this.sensPrec) { if (Math.abs(this.th) > .25) son('corde', this.x, this.z, { force: Math.abs(this.th) }); this.extreme = this.th; }
        this.sensPrec = v || this.sensPrec;
      },
      jouer(j, dt) {
        const c = j.c;
        const assis = this.joueurs.find((o) => o.role === 'assis' && o.etat === 'assis');
        if (j.etat === 'attente') {
          if (j.role === 'file' && !this.joueurs.some((o) => o.role === 'assis')) j.role = 'assis';
          if (j.role === 'assis' && Math.abs(this.th) < .3) { prendre(j); bond(j, () => this.siege(j), .45, () => { j.etat = 'assis'; j.t = 0; this.om += .3; j.duree = 9 + alea() * 7; j.envol = alea() < .3 + .4 * (c.traits.jeu ?? .5); son('corde', j.x, j.z, { force: .5 }); if (j.peur) cri(c, 'surprise', .4); }); }
          else if (j.role === 'pousseur' && assis && j.t > .5) {
            // on pousse depuis le sol, à l'arrière : un petit saut quand l'assise revient
            if (this.th < -.2 && this.om < 0 && !j.pousse && Math.abs(c.x - (this.x - L * .86 - j.r - .2)) < .8) { j.pousse = true; j.n = (j.n || 0) + 1; MV().sauter(c, .18); this.om -= .35 * Math.min(1.5, Math.sqrt(j.m)); c.lacet = 0; c.ressort[0] = .2; if (j.n === 2) c._rire = 1; }
            if (this.th > 0) j.pousse = false;
            if (j.n >= 5) j.fini = true;
          }
          if (j.t > 40) { j.fini = true; }
          return;
        }
        if (j.etat === 'assis') {
          j.t += dt;
          // elle se donne de l'élan par son poids : se ramasser en bas, s'allonger en haut
          const fin = j.t > j.duree;
          if (this.doigt == null) {
            if (!fin && Math.abs(this.th) < .9) this.om += Math.sign(this.om || 1) * (.55 + .4 * (c.traits.energie ?? .5)) * dt;
            else if (fin) this.om *= Math.exp(-.9 * dt);
          }
          const p = this.siege(j); j.vx = (p.x - j.x) / dt; j.vy = (p.y - j.y) / dt; j.x = p.x; j.y = p.y; j.z = p.z;
          c.roulis = this.th; c.lacet += wrap(0 - c.lacet) * Math.min(1, dt * 5);
          c._formeP = Math.abs(this.th) < .3 ? { galette: .35 } : { goutte: .45 };
          if (Math.abs(this.th) > .75 && alea() < dt * .5) c._rire = .8;
          if (j.envol && j.t > 6 && this.th > .42 && this.om > 1) {
            // au plus haut : elle lâche tout et plane
            j.vx = Math.cos(this.th) * this.om * L * 1.1; j.vy = Math.sin(this.th) * this.om * L + 3.4; j.vz = (alea() - .5) * .8; j.sens = 1;
            this.om *= .55; cri(c, 'joie', .9); c.roulis = 0; planer(j);
          } else if (fin && Math.abs(this.th) < .16 && Math.abs(this.om) < .7) sortir(j);
          else if (j.t > 30) sortir(j);
        }
      },
    });
    for (const s of [-1, 1]) {
      for (const sx of [-1, 1]) eq.solides.push({ genre: 'capsule', a: { x: x + sx * 1.35 * k, y: 0, z: z + s * zm }, b: { x: x + sx * .62 * k, y: haut, z: z + s * zm }, r: .1 * k });
    }
    for (const u of [-.4, 0, .4]) eq.obstacles.push({ x: x + u * L, z, r: zm + .12 });
    eq.solides.push({ genre: 'capsule', a: { x, y: haut, z: z - zm }, b: { x, y: haut, z: z + zm }, r: .11 * k });
    return eq;
  }

  /* ── Le toboggan : des paliers à leur taille, une plateforme à rebord, une goulotte avec sa bosse, un tas où tomber. ── */
  // profil de la goulotte : [x, y] depuis le pied de l'échelle
  const PROFIL = [[1.95, 2.05], [2.4, 1.93], [2.95, 1.55], [3.55, 1.08], [4.05, .9], [4.55, .98], [5.1, .76], [5.75, .4], [6.35, .3], [6.75, .32]];
  function toboggan(x, z) {
    const pts = []; for (const [u, v] of PROFIL) pts.push({ u, v });
    let s = 0; for (let i = 0; i < pts.length; i++) { if (i) s += Math.hypot(pts[i].u - pts[i - 1].u, pts[i].v - pts[i - 1].v); pts[i].s = s; }
    const total = s;
    const virage = (u) => (u < 2.6 ? 0 : Math.sin(clamp((u - 2.6) / 3.4) * Math.PI) * .3);
    function sur(sd) {
      let i = 1; while (i < pts.length - 1 && pts[i].s < sd) i++;
      const a = pts[i - 1], b = pts[i], k = clamp((sd - a.s) / (b.s - a.s || 1));
      const u = mix(a.u, b.u, k), v = mix(a.v, b.v, k), l = b.s - a.s || 1;
      return { u, v, du: (b.u - a.u) / l, dv: (b.v - a.v) / l, w: virage(u) };
    }
    const MARCHES = [[.0, .52], [.6, 1.05], [1.2, 1.58]];
    const eq = creerEq({
      type: 'toboggan', nom: 'Le toboggan', x, z, sur, total, virage, marches: MARCHES, long: 8, prof: TAILLES.goulotte + .2, capacite: 4, envie: .75,
      pointGoulotte(sd, j) { const p = sur(sd); return { x: this.x + p.u - p.dv * j.h * .8, y: this.y0 + p.v + p.du * j.h * .95 + .02, z: this.z + p.w }; },
      attente(j) { const i = this.joueurs.filter((o) => o.etat === 'attente' || o === j).indexOf(j); return { x: this.x - .75 - j.r - i * .9, z: this.z + (i % 2) * .5 }; },
      sortie(j) { for (let i = 0; i < 24; i++) { const p = { x: this.x + 6.5 + alea() * 2.2, z: this.z + this.prof + j.r + alea() * 1.2 }; if (libre(p.x, p.z, j.r + .05, j.c)) return p; } return { x: this.x + 7.8, z: this.z + this.prof + j.r + .5 }; },
      // place occupée en haut (plateforme) : 1 gros, ou 3 petits
      occupe() { return this.joueurs.filter((o) => o.etat === 'haut' || o.etat === 'monte' || o.etat === 'bond'); },
      pas() {
        // les glisseurs ne se rentrent pas dedans : le suivant pousse celui de devant (train)
        const L = this.joueurs.filter((j) => j.etat === 'glisse').sort((a, b) => b.sd - a.sd);
        for (let i = 1; i < L.length; i++) {
          const d = L[i - 1], j = L[i], min = (d.r + j.r) * 1.02;
          if (d.sd - j.sd < min) { const v = (d.v * d.m + j.v * j.m) / (d.m + j.m); d.v = Math.max(d.v, v + .05); j.v = Math.min(j.v, v - .05); j.sd = d.sd - min; if (!j.train) { j.train = d.train = true; if (L.length >= 3) for (const o of L) decouvrir(o.c, 'train'); } }
        }
      },
      jouer(j, dt) {
        const c = j.c;
        if (j.etat === 'attente') {
          const devant = this.occupe();
          const place = devant.length === 0 || (estPetit(c) && devant.length < 3 && devant.every((o) => estPetit(o.c) && o.etat === 'haut' && o.t < 2));
          if (place) { prendre(j); j.marche = 0; let rg = 0; while (devant.some((o) => o.rang === rg)) rg++; j.rang = rg; this.monter(j); }
          else if (j.t > 35) { stats.abandons++; j.fini = true; }
          return;
        }
        if (j.etat === 'haut') {           // on regarde en bas ; les petits s'attendent pour partir en train
          j.t += dt; tourner(j, 1, 0, dt);
          c._formeP = j.t > .7 ? { galette: .2 + (j.plat ? .6 : 0) } : null;
          const autres = this.joueurs.filter((o) => o !== j && (o.etat === 'monte' || (o.etat === 'bond' && o.marche != null)) && estPetit(o.c));
          if (j.t > (j.peur ? 1.8 : .8) && (!autres.length || j.t > 3.5) && !this.joueurs.some((o) => o.etat === 'glisse' && o.sd < j.r + o.r + .6 && o.rang <= j.rang)) {
            j.etat = 'glisse'; j.sd = Math.max(0, .5 - (j.rang || 0) * .5); j.v = 1.1; j.train = false; j.plat = j.plat || alea() < .25; son('glisse', j.x, j.z, { force: clamp(j.m / 2) }); cri(c, 'joie', .7);
          }
          return;
        }
        if (j.etat === 'glisse') {
          j.t += dt;
          const p = sur(j.sd);
          // gravité le long de la pente, frottement, air : les gros vont plus vite et finissent plus loin
          const mu = j.plat ? .07 : .14, a = -G * p.dv - mu * G * Math.abs(p.du) - (j.plat ? .07 : .12) * j.v * Math.abs(j.v) / Math.sqrt(j.c.taille || 1);
          j.v = clamp(j.v + a * dt, .8, 8.5); j.sd += j.v * dt;
          const q = this.pointGoulotte(Math.min(j.sd, total), j);
          j.vx = (q.x - j.x) / dt; j.vz = (q.z - j.z) / dt; j.x = q.x; j.y = q.y; j.z = q.z;
          c.lacet += wrap(Math.atan2(-j.vz, j.vx) - c.lacet) * Math.min(1, dt * 10);
          c.roulis = Math.atan2(p.dv, p.du); c.tangage = -(q.z - this.z) * .5;
          c._formeP = j.plat ? { galette: .85 } : { goutte: .4 };
          if (j.sd >= total) {
            j.etat = 'envol'; j.vx = p.du * j.v * .85; j.vy = 1.7 + j.v * .12; j.vz = 0; c.roulis = 0; c.tangage = 0; j.vol = null;
          }
          return;
        }
        if (j.etat === 'envol') {          // le saut dans le tas de sable ou de feuilles
          j.vy -= G * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
          const sol = solDe(j.x, j.z) + .12;
          if (j.y - j.h <= sol && j.vy < 0) { j.y = sol - .12 + j.h; this.poussiere(j.x, sol, j.z, 1); j.v = j.vx; atterrir(j, sol - .12); }
          return;
        }
      },
      // l'échelle : un petit bond par palier
      monter(j) {
        const i = j.marche;
        const ou = i < MARCHES.length ? { x: this.x + MARCHES[i][0], y: this.y0 + MARCHES[i][1] + j.h, z: this.z } : { x: this.x + 1.85 - (j.rang || 0) * (j.r * 2 + .08), y: this.y0 + 2.08 + j.h, z: this.z };
        bond(j, ou, .25, (o) => {
          o.marche++;
          if (o.marche <= MARCHES.length) { o.etat = 'monte'; o.t = 0; son('bois', o.x, o.z, { force: .12 }); this.monter(o); }
          else { o.etat = 'haut'; o.t = 0; o.marche = null; }
        });
      },
    });
    for (const [u, v] of MARCHES) eq.solides.push({ genre: 'boite', x: x + u, y: v - .09, z, a: 0, hx: .28, hy: .09, hz: TAILLES.goulotte });
    for (const s2 of [-1, 1]) eq.solides.push({ genre: 'capsule', a: { x: x + 1.45, y: 2.55, z: z + s2 * (TAILLES.goulotte + .06) }, b: { x: x + 2.0, y: 2.55, z: z + s2 * (TAILLES.goulotte + .06) }, r: .06 });
    for (let u = 0; u <= 6.8; u += .75) eq.obstacles.push({ x: x + u, z: z + virage(u), r: TAILLES.goulotte + .12 });
    return eq;
  }

  /* ── Les plateformes suspendues : elles balancent et penchent sous le poids ; on saute de l'une à l'autre. ── */
  function plateformes(x, z) {
    const R = TAILLES.plateau, POUTRE = 4.35;
    const P = [[0, .8], [2.15, 1.35], [4.3, 1.9]].map(([u, v], i) => ({ u, v, i, dx: 0, vdx: 0, ph: 0, vph: 0, souffle: i * 2.1 }));
    const eq = creerEq({
      type: 'plateformes', nom: 'Les plateformes suspendues', x, z, P, R, POUTRE, long: 6, prof: R + .15, capacite: 3, envie: 1.3,
      place(p, off, j) { return { x: this.x + p.u + p.dx + off * Math.cos(p.ph), y: this.y0 + p.v + off * Math.sin(p.ph) + .07 + j.h, z: this.z + (j.dz || 0) }; },
      attente(j) { const i = this.joueurs.filter((o) => o.etat === 'attente' || o === j).indexOf(j); return { x: this.x - R - j.r - 1.1 - i * .8, z: this.z + (i % 2) * .5 }; },
      sur(i) { return this.joueurs.filter((o) => o.pl === i); },
      // deux petits tiennent côte à côte (chacun d'un côté) ; un gros a le plateau pour lui
      peut(i, j) { const L = this.sur(i).filter((o) => o !== j); return !L.length || (L.length < 2 && L[0].r < R * .45 && j.r < R * .45); },
      decalage(i, j) { if (j.r >= R * .45) return 0; const L = this.sur(i).filter((o) => o !== j); return (L.length && L[0].off < 0 ? 1 : -1) * (R - j.r - .03); },
      pas(dt) {
        for (const p of P) {
          let m = 0, mo = 0; for (const j of this.joueurs) if (j.pl === p.i && j.etat === 'pose') { m += j.m; mo += j.m * j.off; }
          p.souffle += dt;
          const long = POUTRE - p.v;
          p.vdx += (-(G / long) * p.dx - .35 * p.vdx + Math.sin(p.souffle * 1.3) * .03) * dt; p.dx += p.vdx * dt;
          const vise = clamp(-mo * .2 / (.6 + m * .35), -.22, .22);
          p.vph += ((vise - p.ph) * 22 - p.vph * 2.6) * dt; p.ph += p.vph * dt;
          p.dx = clamp(p.dx, -.45, .45);
        }
      },
      // une arrivée secoue la plateforme : elle part dans le sens de l'élan et penche du côté où l'on tombe
      secousse(p, j, vx) { p.vdx += clamp(vx, -3, 3) * .28 * j.m / (j.m + 1); p.vph += (-j.off * 1.6 - .25) * j.m / (j.m + .8); son('chaine', this.x + p.u, this.z, { force: clamp(.35 + j.m * .2) }); },
      aller(j, i) {
        const p = P[i], vx = i ? 2.1 : .8;
        j.off = this.decalage(i, j); j.pl = i; j.dz = 0;
        bond(j, () => this.place(p, j.off, j), .42, () => { this.secousse(p, j, vx); j.etat = 'pose'; j.t = 0; j.attendre = .7 + alea() * 1.3 + (j.peur ? .8 : 0); });
        j.enSaut = true;
      },
      jouer(j, dt) {
        const c = j.c;
        if (j.etat === 'attente') {
          if (this.peut(0, j) && j.t > .4) { prendre(j); this.aller(j, 0); }
          else if (j.t > 30) { stats.abandons++; j.fini = true; }
          return;
        }
        if (j.etat === 'pose' && j.pl != null) {
          j.t += dt;
          const p = P[j.pl], q = this.place(p, j.off, j); j.x = q.x; j.y = q.y; j.z = q.z;
          c.roulis = p.ph; tourner(j, 1, 0, dt);
          c._formeP = j.t < .25 ? { galette: .55 } : Math.abs(p.vph) > .5 ? { pseudopode: .25 } : null;
          if (j.t > j.attendre) {
            if (j.pl < 2) {
              if (this.peut(j.pl + 1, j)) {
                if (alea() < .16) {                 // raté ! la chute devient un plané
                  j.vx = 1.9; j.vz = (alea() < .5 ? -1 : 1) * 1.1; j.vy = 3.8; j.pl = null; j.sens = 1; c.roulis = 0; cri(c, 'surprise', .8); planer(j);
                } else this.aller(j, j.pl + 1);
              } else if (j.t > j.attendre + 6) { j.pl = null; c.roulis = 0; sortir(j); }
            } else {                               // tout en haut : le grand plané
              j.vx = 2.4; j.vz = (alea() - .5) * 2; j.vy = 4.2; j.pl = null; j.sens = 1; c.roulis = 0; p.vdx -= .5; cri(c, 'joie', .9); son('chaine', j.x, j.z, { force: .6 }); planer(j);
            }
          }
        }
      },
    });
    // les montants du portique
    for (const u of [-1.15, 5.45]) {
      for (const s of [-1, 1]) eq.solides.push({ genre: 'capsule', a: { x: x + u, y: 0, z: z + s * (R + .25) }, b: { x: x + u, y: POUTRE, z }, r: .12 });
    }
    for (let u = -.35; u <= 4.66; u += 1) eq.obstacles.push({ x: x + u, z, r: R + .48 });
    eq.solides.push({ genre: 'capsule', a: { x: x - 1.15, y: POUTRE, z }, b: { x: x + 5.45, y: POUTRE, z }, r: .14 });
    return eq;
  }

  /* ── Le tube en S, percé de hublots : un seul à la fois, dans un seul sens ; les bien ronds poussent, puis « plop ». ── */
  function tube(x, z) {
    const R = TAILLES.tube, LONG = 4.2;
    const chemin = (k) => ({ u: k * LONG, w: Math.sin(k * Math.PI * 2) * .5 });
    const eq = creerEq({
      type: 'tube', nom: 'Le tube', x, z, R, LONG, chemin, long: LONG + 2, prof: R + .65, capacite: 3, envie: 1,
      attente(j) { const i = this.joueurs.filter((o) => o.etat === 'attente' || o === j).indexOf(j); return { x: this.x - .55 - j.r - i * .85, z: this.z + (i % 2) * .4 }; },
      sortie(j) { return { x: this.x + LONG + .7 + j.r, z: this.z + alea() * .8 }; },
      point(k, j) { const p = chemin(k); return { x: this.x + p.u, y: this.y0 + .06 + j.h + .04, z: this.z + p.w }; },
      jouer(j, dt) {
        const c = j.c;
        if (j.etat === 'attente') {
          if (!this.joueurs.some((o) => o.etat === 'dedans' || o.etat === 'bond')) { prendre(j); bond(j, () => this.point(0, j), .2, () => { j.etat = 'dedans'; j.k = 0; j.v = 1.4; j.pousse = 0; son('tube', j.x, j.z, { force: .4 }); }); }
          else if (j.t > 25) { stats.abandons++; j.fini = true; }
          return;
        }
        if (j.etat === 'dedans') {
          j.t += dt;
          const serre = clamp((j.r / (R * .98) - .62) / .25);   // à l'étroit ?
          const p = chemin(j.k);
          let vise = 2.1;
          if (serre > 0 && j.k > .38 && j.k < .62 && j.pousse < 1) {          // coincé au coude : il pousse…
            j.pousse += dt / (.6 + serre * 1.2); vise = .12;
            c.ressort[0] = -.15 - .2 * Math.abs(Math.sin(j.pousse * 14)); if (j.pousse >= 1) { j.v = 4.2; cri(c, 'joie', .8); son('plop', j.x, j.z, { force: .6 }); }
          }
          j.v = damp(j.v, vise, 3, dt);
          j.k += j.v * dt / (LONG * 1.12);
          const q = this.point(Math.min(1, j.k), j); j.vx = (q.x - j.x) / dt; j.vz = (q.z - j.z) / dt; j.x = q.x; j.y = q.y; j.z = q.z;
          c.lacet += wrap(Math.atan2(-j.vz, j.vx || 1e-3) - c.lacet) * Math.min(1, dt * 10);
          c._formeP = { goutte: .55 + serre * .3, colonne: 0 };
          c.roulis = Math.sin(j.k * 30) * .06 * (1 - serre); c.tangage = -p.w * .35;
          if (j.k >= 1) {                                                        // plop, petit rebond
            son('plop', j.x, j.z, { force: clamp(j.m / 2) }); this.poussiere(j.x + .2, this.y0, j.z, .5);
            j.etat = 'envol'; j.vx = 1.5 + j.v * .2; j.vy = 3.1; j.vz = 0; c.roulis = c.tangage = 0; c.ressort[0] = -.3;
          }
          return;
        }
        if (j.etat === 'envol') {
          j.vy -= G * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt;
          const sol = solDe(j.x, j.z);
          if (j.y - j.h <= sol && j.vy < 0) { j.v = j.vx; atterrir(j, sol); }
        }
      },
    });
    for (let k = 0; k <= 1.001; k += .125) { const p = chemin(k); eq.obstacles.push({ x: x + p.u, z: z + p.w, r: R + .12 }); }
    return eq;
  }

  /* ═════════ les lieux ═════════ */
  const PLANS = {
    desert: [['catapulte', 3.9, .5], ['balancoire', -4.4, .7], ['toboggan', 6.9, -1.1], ['tube', -12.6, 3.1], ['plateformes', -13.6, .6]],
    foret: [['catapulte', -4.4, .1], ['balancoire', -13.4, -.7], ['toboggan', 4.4, -1.45], ['tube', -7.6, 10.9], ['plateformes', 13.4, -.7]],
    refuge: [['petite-balancoire', -1.75, .85], ['petite-bascule', 1.85, 1.05]],
  };
  const FABRIQUE = {
    catapulte: (x, z) => bascule(x, z, 1, false), balancoire: (x, z) => balancoire(x, z, 1, false), toboggan, plateformes, tube,
    'petite-balancoire': (x, z) => balancoire(x, z, .42, true), 'petite-bascule': (x, z) => bascule(x, z, .45, true),
  };

  /* ═════════ installation dans un décor ═════════ */
  function installer(THREE, KIT, decor, village) {
    if (!decor || decor._agres || !PLANS[village]) return decor;
    const eqs = [];
    for (const [type, x, z] of PLANS[village]) {
      const eq = FABRIQUE[type](x, z);
      eq.id = 'ag-' + eq.type; eq.village = village;
      eq.y0 = decor.hauteur ? +decor.hauteur(x, z) || 0 : 0;
      for (const s of eq.solides) { if (s.genre === 'capsule') { s.a.y += eq.y0; s.b.y += eq.y0; } else s.y += eq.y0; }
      eqs.push(eq);
    }
    const A = { eqs, envieT: 0, acc: 0, sortants: [] };
    Object.defineProperty(decor, '_agres', { value: A, enumerable: false, configurable: true, writable: true });
    const cercles = [].concat(...eqs.map((e) => e.obstacles));
    decor.obstacles = (decor.obstacles || []).concat(cercles);
    devierChemins(decor, cercles);
    if (THREE && KIT && decor.racine) { try { habiller3D(THREE, KIT, decor, A, village); } catch (e) { console.error('[RF] agres', e); } }
    decor.agres = decor.agres || [];
    for (const eq of eqs) {
      const anc = (u, v, role) => ({ x: eq.x + u, y: eq.y0 + v, z: eq.z, role });
      const long = eq.type === 'toboggan' ? [0, 6] : eq.type === 'plateformes' ? [0, 4.3] : eq.type === 'tube' ? [0, 4] : eq.type.indexOf('bascule') >= 0 || eq.type === 'catapulte' ? [-eq.L, eq.L] : [-.5, .5];
      eq.emprise = long;   // d'un bout à l'autre, le long de x : pour reconnaître un agrès touché au doigt
      const ag = { id: eq.id, type: eq.type, nom: eq.nom, famille: 'physique', eq, ancres: [anc(long[0], .5, 'a'), anc((long[0] + long[1]) / 2, .9, 'milieu'), anc(long[1], .5, 'b')], etat: {}, animer: (t) => eq.animer(t) };
      eq.ag = ag; decor.agres.push(ag);
    }
    return decor;
  }
  // les sentiers du graphe contournent l'aire de jeux
  function devierChemins(decor, cercles) {
    const nav = decor.nav; if (!nav || !nav.aretes || !nav.points) return;
    const hors = (p, m) => { let bouge = false; for (let it = 0; it < 3; it++) for (const o of cercles) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + m; if (d < min) { const k = d < 1e-4 ? 0 : min / d; p.x = d < 1e-4 ? o.x : o.x + dx * k; p.z = d < 1e-4 ? o.z + min : o.z + dz * k; bouge = true; } } return bouge; };
    const auSol = (p) => Math.abs(p.y - (decor.hauteur ? decor.hauteur(p.x, p.z) : 0)) < .35;
    for (const p of nav.points) if (p && auSol(p)) hors(p, .4);
    for (const e of nav.aretes) {
      if (!e || e.style !== 'walk' || typeof e.courbe !== 'function') continue;
      const pts = []; let bouge = false;
      for (let i = 0; i <= 16; i++) { const q = e.courbe(i / 16); pts.push({ x: q.x, y: q.y, z: q.z }); }
      if (!pts.every(auSol)) continue;
      for (const q of pts) if (hors(q, .4)) { bouge = true; q.y = decor.hauteur ? decor.hauteur(q.x, q.z) : q.y; }
      if (!bouge) continue;
      const f = (u) => { const k = clamp(u) * 16, i = Math.min(15, Math.floor(k)), a = pts[i], b = pts[i + 1], t = k - i; return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) }; };
      let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
      e.courbe = f; e.longueur = l; if (e.chemin) e.chemin = pts;
    }
  }

  /* ═════════ le dessin : mêmes volumes simples que le décor ═════════ */
  const TEINTES = {
    desert: { bois: '#c2a078', boisF: '#9a7654', pierre: '#d9a472', terre: '#c2673d', terreF: '#9c4c2e', corde: '#dcb981', chaine: '#6f9a86', tas: '#f0cf98', feuille: '#e2b97c' },
    foret: { bois: '#c9a373', boisF: '#7a5232', pierre: '#9a8a70', terre: '#a86a3c', terreF: '#6b4428', corde: '#7c9440', chaine: '#c07c3e', tas: '#c8862e', feuille: '#d9a040' },
    refuge: { bois: '#c9a27c', boisF: '#99714f', pierre: '#d6a678', terre: '#b96b44', terreF: '#8f4c30', corde: '#d8b884', chaine: '#a9794a', tas: '#eccb95', feuille: '#dfb47a' },
  };
  function habiller3D(THREE, KIT, decor, A, village) {
    const LP = KIT.lp, C = TEINTES[village], mat = KIT.materiauLP();
    const teinter = (g, hex, k) => { const c = LP.couleur(hex); const h = LP.facettes(g); if (h.attributes.uv) h.deleteAttribute('uv'); LP.colorer(h, (x, y, z, nx, ny) => { const f = (k || 1) * (.84 + .2 * Math.max(0, ny)); return [c[0] * f, c[1] * f, c[2] * f]; }); return LP.sansLueur(h); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // rondin, branche ou montant entre deux points
    const rondin = (liste, a, b, r0, hex, r1, k) => {
      const va = V(a[0], a[1], a[2]), d = V(b[0], b[1], b[2]).sub(va), l = d.length();
      const g = new THREE.CylinderGeometry(r1 ?? r0 * .82, r0, l, 5, 1); g.translate(0, l / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(va.x, va.y, va.z);
      liste.push(teinter(g, hex, k));
    };
    const boite = (liste, x, y, z, w, h, d, hex, a, k) => { const g = new THREE.BoxGeometry(w, h, d); if (a) g.rotateZ(a); g.translate(x, y, z); liste.push(teinter(g, hex, k)); };
    const boule = (liste, x, y, z, sx, sy, sz, hex, k) => { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(sx, sy, sz); g.translate(x, y, z); liste.push(teinter(g, hex, k)); };
    const maillage = (liste, nom, id, parent) => { const g = KIT.fusionner(liste); liste.forEach((q) => q.dispose()); const m = new THREE.Mesh(g, mat); m.name = nom; m.castShadow = true; m.receiveShadow = true; if (id) m.userData.agres = id; (parent || decor.racine).add(m); return m; };
    // tout ce qui est fixe : un seul maillage
    const fixe = [];
    // maillons et brins de corde : une seule série d'instances pour tout le village
    // peu de facettes et pas d'ombre portée : la tablette compte ses triangles
    const maillon = new THREE.TorusGeometry(.1, village === 'foret' ? .036 : .03, 3, 5);
    const gm = teinter(maillon, C.chaine);
    const chaines = [];                       // fonctions qui rendent les deux bouts
    const tas = (x, y, z, r, hex) => { boule(fixe, x, y - .04, z, r, .2, r * .8, hex); boule(fixe, x + r * .5, y - .05, z + r * .3, r * .5, .15, r * .4, hex, 1.08); boule(fixe, x - r * .55, y - .05, z - r * .2, r * .45, .13, r * .4, hex, .94); };

    for (const eq of A.eqs) {
      const x = eq.x, z = eq.z, y = eq.y0, id = eq.id;
      if (eq.type === 'catapulte' || eq.type === 'petite-bascule') {
        const { L, larg, pivotH, ep, k } = eq;
        rondin(fixe, [x, y + pivotH - ep - .2 * k, z - larg - .08], [x, y + pivotH - ep - .2 * k, z + larg + .08], .22 * k, C.boisF, .22 * k);
        boule(fixe, x, y, z, .48 * k, .3 * k, larg + .12, C.pierre);
        if (eq.perchoir) {                    // le perchoir : un rocher ou une souche à paliers
          const p = eq.perchoir;
          rondin(fixe, [p.x, y - .1, z], [p.x, y + p.h * .55, z], p.r + .1, village === 'foret' ? C.boisF : C.pierre, p.r);
          rondin(fixe, [p.x, y + p.h * .55, z], [p.x, y + p.h - .08, z], p.r, village === 'foret' ? C.boisF : C.pierre, p.r * .96, 1.06);
          rondin(fixe, [p.x, y + p.h - .09, z], [p.x, y + p.h, z], p.r * .98, village === 'foret' ? C.bois : C.terre, p.r * .9, 1.1);
          boite(fixe, p.x + p.r + .12, y + .45, z, .42, .14, .7, C.bois); boite(fixe, p.x + p.r - .05, y + .95, z, .36, .14, .66, C.bois);
        }
        const piv = new THREE.Group(); piv.position.set(x, y + pivotH, z); decor.racine.add(piv); piv.userData.agres = id;
        const pl = [];
        // trois madriers, des bouts ronds, une assise de corde tressée à chaque bout et deux poignées
        for (let i = 0; i < 3; i++) boite(pl, 0, 0, (i - 1) * larg * .675, 2 * L, 2 * ep, larg * .63, i === 1 ? C.boisF : C.bois, 0, i === 1 ? 1.18 : .96 + i * .03);
        for (const s of [-1, 1]) {
          rondin(pl, [s * L, 0, -larg], [s * L, 0, larg], ep * 1.5, C.boisF, ep * 1.5);
          for (let i = 0; i < 4; i++) rondin(pl, [s * (L - .18 * k - i * .2 * k), ep, -larg * .78], [s * (L - .18 * k - i * .2 * k), ep, larg * .78], .045 * k, C.corde, .045 * k, 1.05);
          rondin(pl, [s * (L - 1.05 * k), ep, -larg * .85], [s * (L - 1.05 * k), ep + .24 * k, -larg * .85], .05 * k, C.terre); rondin(pl, [s * (L - 1.05 * k), ep, larg * .85], [s * (L - 1.05 * k), ep + .24 * k, larg * .85], .05 * k, C.terre);
        }
        rondin(pl, [0, 0, -larg - .16], [0, 0, larg + .16], .1 * k, C.chaine, .1 * k);
        maillage(pl, 'agres-planche', id, piv);
        eq.animer = () => { piv.rotation.z = eq.th; };
      } else if (eq.type === 'balancoire' || eq.type === 'petite-balancoire') {
        const { haut, L, demi, zm, k } = eq;
        // un portique ouvert : de face, on voit la boule se balancer entre les montants
        for (const s of eq.type === 'petite-balancoire' ? [-1] : [-1, 1]) {
          for (const sx of [-1, 1]) rondin(fixe, [x + sx * 1.35 * k, y - .08, z + s * zm], [x + sx * .62 * k, y + haut + .05, z + s * zm], .11 * k + .015, C.boisF);
          rondin(fixe, [x - .8 * k, y + haut, z + s * zm], [x + .8 * k, y + haut, z + s * zm], .09 * k + .01, C.bois, .09 * k + .01);
        }
        rondin(fixe, [x, y + haut, z - zm - .2 * k], [x, y + haut, z + zm + .2 * k], .12 * k + .01, C.bois, .12 * k + .01);
        const piv = new THREE.Group(); piv.position.set(x, y + haut, z); decor.racine.add(piv); piv.userData.agres = id;
        const pl = [];
        // une coupe : fond arrondi et rebord, la boule y tient
        const coupe = new THREE.LatheGeometry([[0, -.05], [demi * .6, -.04], [demi * .92, .02], [demi, .09 * k + .03], [demi * .93, .08 * k + .04], [demi * .72, .025], [0, .012]].map(([r, v]) => new THREE.Vector2(r, v)), 12);
        coupe.scale(.82, 1, 1); coupe.translate(0, -L, 0); pl.push(teinter(coupe, village === 'desert' ? C.terre : C.bois));
        maillage(pl, 'agres-assise', id, piv);
        for (const s of [-1, 1]) for (const sx of [-1, 1]) chaines.push(() => { const si = Math.sin(eq.th), co = Math.cos(eq.th), d = L - .2 * k; return [[x + sx * .12, y + haut, z + s * demi * .94], [x + si * d + co * sx * demi * .55, y + haut - co * d + si * sx * demi * .55, z + s * demi * .94], k < .6 ? .5 : 1]; });
        eq.animer = () => { piv.rotation.z = eq.th; };
      } else if (eq.type === 'toboggan') {
        const larg = TAILLES.goulotte;
        for (const [u, v] of eq.marches) { boite(fixe, x + u, y + v - .09, z, .52, .14, 2 * larg, C.bois); for (const s of [-1, 1]) rondin(fixe, [x + u, y - .05, z + s * (larg - .1)], [x + u, y + v - .12, z + s * (larg - .1)], .09, C.boisF); }
        boite(fixe, x + 1.75, y + 1.99, z, .78, .14, 2 * larg + .12, C.bois);
        for (const s of [-1, 1]) {
          rondin(fixe, [x + 1.45, y - .05, z + s * (larg - .02)], [x + 1.45, y + 2.55, z + s * (larg + .06)], .09, C.boisF);
          rondin(fixe, [x + 2.0, y - .05, z + s * (larg - .02)], [x + 2.0, y + 2.55, z + s * (larg + .06)], .09, C.boisF);
          rondin(fixe, [x + 1.4, y + 2.55, z + s * (larg + .06)], [x + 2.05, y + 2.55, z + s * (larg + .06)], .065, C.bois, .065);
        }
        rondin(fixe, [x + 3.6, y - .05, z + .25], [x + 3.6, y + .95, z + .25], .16, C.boisF);
        rondin(fixe, [x + 5.3, y - .05, z + .2], [x + 5.3, y + .55, z + .2], .14, C.boisF);
        // la goulotte ouverte : une section en U qui suit le profil, dessus et dessous
        const section = [[-larg - .1, .5], [-larg, .14], [-larg * .6, .0], [0, -.03], [larg * .6, 0], [larg, .14], [larg + .1, .5]];
        const N = 24, pos = [];
        const pt = (i, k, dy) => { const p = eq.sur(eq.total * i / N); const [w, h] = section[k]; return [x + p.u - p.dv * (h + dy), y + p.v + p.du * (h + dy), z + p.w + w]; };
        const quad = (a, b, c2, d) => pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
        for (let i = 0; i < N; i++) for (let k = 0; k < section.length - 1; k++) {
          quad(pt(i, k, 0), pt(i, k + 1, 0), pt(i + 1, k + 1, 0), pt(i + 1, k, 0));
          quad(pt(i, k, -.09), pt(i + 1, k, -.09), pt(i + 1, k + 1, -.09), pt(i, k + 1, -.09));
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
        fixe.push(teinter(g, village === 'foret' ? C.terreF : C.terre, 1.12));
        for (const k of [0, section.length - 1]) for (let i = 0; i < N; i += 3) rondin(fixe, pt(i, k, 0), pt(Math.min(N, i + 3), k, 0), .065, C.bois, .065);
        tas(x + 7.7, y, z, 1.05, C.tas);
      } else if (eq.type === 'plateformes') {
        const { R, POUTRE } = eq;
        for (const u of [-1.15, 5.45]) for (const s of [-1, 1]) rondin(fixe, [x + u, y - .08, z + s * (R + .25)], [x + u, y + POUTRE + .12, z], .15, C.boisF);
        rondin(fixe, [x - 1.45, y + POUTRE, z], [x + 5.75, y + POUTRE, z], .15, C.bois, .13);
        const disques = eq.P.map((p) => {
          const grp = new THREE.Group(); decor.racine.add(grp); grp.userData.agres = id; const pl = [];
          const g1 = new THREE.CylinderGeometry(R, R * .9, .14, 14); pl.push(teinter(g1, C.bois));
          const g2 = new THREE.TorusGeometry(R * .96, .055, 3, 14); g2.rotateX(Math.PI / 2); g2.translate(0, .05, 0); pl.push(teinter(g2, C.corde));
          maillage(pl, 'agres-plateau', id, grp); return grp;
        });
        for (const p of eq.P) for (const [au, az] of [[-.78, -.5], [.78, -.5], [-.78, .5], [.78, .5]]) chaines.push(() => { const ca = Math.cos(p.ph), sa = Math.sin(p.ph); return [[x + p.u + au * .4, y + POUTRE - .1, z + az * .12], [x + p.u + p.dx + au * R * ca, y + p.v + au * R * sa, z + az * R]]; });
        eq.animer = () => { eq.P.forEach((p, i) => { disques[i].position.set(x + p.u + p.dx, y + p.v, z); disques[i].rotation.z = p.ph; }); };
      } else if (eq.type === 'tube') {
        const { R } = eq, N = 32, M = 14, pos = [], col = [];
        const coul = [LP.couleur(village === 'foret' ? C.boisF : C.terre), LP.couleur(village === 'foret' ? C.bois : C.tas), LP.couleur(village === 'foret' ? C.terreF : C.terreF)];
        const pt = (i, k, r) => { const p = eq.chemin(i / N), a = k / M * 6.283; const q = eq.chemin(Math.min(1, i / N + .01)), o = eq.chemin(Math.max(0, i / N - .01)); const tx = q.u - o.u, tz = q.w - o.w, l = Math.hypot(tx, tz) || 1; return [x + p.u - tz / l * Math.cos(a) * r, y + R + .06 + Math.sin(a) * r, z + p.w + tx / l * Math.cos(a) * r]; };
        const quad = (a, b, c2, d, c, f) => { pos.push(...a, ...b, ...c2, ...a, ...c2, ...d); for (let n = 0; n < 6; n++) col.push(c[0] * f, c[1] * f, c[2] * f); };
        const hublot = (i, k) => (i % 8 >= 2 && i % 8 <= 6 && k >= 0 && k <= 4) || (i % 8 >= 3 && i % 8 <= 5 && k === 5);
        for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) {
          if (hublot(i, k)) continue;
          const haut = .8 + .28 * Math.max(0, Math.sin((k + .5) / M * 6.283));
          quad(pt(i, k, R + .11), pt(i + 1, k, R + .11), pt(i + 1, k + 1, R + .11), pt(i, k + 1, R + .11), coul[i % 8 === 0 ? 1 : 0], haut);
          quad(pt(i, k, R + .01), pt(i, k + 1, R + .01), pt(i + 1, k + 1, R + .01), pt(i + 1, k, R + .01), coul[2], .85);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.computeVertexNormals();
        fixe.push(LP.sansLueur(g));
        // les bouches : un bourrelet
        for (const [i, k] of [[0, 0], [N, 1]]) { const p = eq.chemin(k); const t = new THREE.TorusGeometry(R + .06, .1, 4, 14); t.rotateY(Math.PI / 2 - (k ? .95 : .95) * 0 ); t.rotateY(Math.atan(-Math.PI * Math.cos(k * Math.PI * 2) / eq.LONG)); t.translate(x + p.u, y + R + .06, z + p.w); fixe.push(teinter(t, C.bois)); }
        for (const k of [.2, .8]) { const p = eq.chemin(k); for (const c of [-1, 1]) boite(fixe, x + p.u, y + .06, z + p.w + c * (R - .04), .34, .16, .28, C.pierre); }   // deux cales : une seule traverse perçait la paroi
        tas(x + eq.LONG + 1.1, y, z, .75, C.tas);
      }
    }
    maillage(fixe, 'agres-fixe', null);
    // ── maillons ──
    const NB = 320, im = new THREE.InstancedMesh(gm, mat, NB); im.name = 'agres-chaines'; im.frustumCulled = false; decor.racine.add(im);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = V(1, 0, 0), dir = V(0, 0, 0), pos = V(0, 0, 0), un = V(1.15, .9, .9);
    let image = -1;
    function poserChaines() {
      let n = 0;
      for (const f of chaines) {
        const [a, b, ech = 1] = f(); dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = dir.length(); dir.normalize(); const k = Math.max(1, Math.round(l / (.19 * ech))); un.set(1.15 * ech, .9 * ech, .9 * ech);
        for (let i = 0; i < k && n < NB; i++) { const t = (i + .5) / k; pos.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); q.setFromUnitVectors(up, dir); q2.setFromAxisAngle(up, i % 2 ? 1.5708 : 0); q.multiply(q2); mtx.compose(pos, q, un); im.setMatrixAt(n++, mtx); }
      }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
    // ── grains qui volent (sable, feuilles) : une seule série de points ──
    const NP = 90, pp = new Float32Array(NP * 3), pv = new Float32Array(NP * 4), gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const grains = new THREE.Points(gp, new THREE.PointsMaterial({ color: new THREE.Color(C.feuille), size: village === 'refuge' ? .045 : .09, transparent: true, opacity: .95, depthWrite: false }));
    grains.name = 'agres-grains'; grains.frustumCulled = false; grains.visible = false; decor.racine.add(grains);
    let prochain = 0;
    for (let i = 0; i < NP; i++) pp[i * 3 + 1] = -99;
    const poussiere = (x, y, z, force) => { const n = Math.round(6 + 16 * clamp(force)); for (let i = 0; i < n; i++) { const k = prochain++ % NP, a = Math.random() * 6.283, v = .5 + Math.random() * 1.6 * force; pp[k * 3] = x + Math.cos(a) * .15; pp[k * 3 + 1] = y + .08; pp[k * 3 + 2] = z + Math.sin(a) * .12; pv[k * 4] = Math.cos(a) * v; pv[k * 4 + 1] = 1 + Math.random() * 2 * force; pv[k * 4 + 2] = Math.sin(a) * v * .6; pv[k * 4 + 3] = .5 + Math.random() * .5; } };
    let tPrec = null;
    const commun = (t) => {
      if (t === image) return; image = t;
      poserChaines();
      const dt = tPrec == null ? 0 : clamp(t - tPrec, 0, .05); tPrec = t; let vivant = false;
      for (let k = 0; k < NP; k++) { if (pv[k * 4 + 3] <= 0) continue; vivant = true; pv[k * 4 + 3] -= dt; pv[k * 4 + 1] -= 7 * dt; pp[k * 3] += pv[k * 4] * dt; pp[k * 3 + 1] += pv[k * 4 + 1] * dt; pp[k * 3 + 2] += pv[k * 4 + 2] * dt; if (pv[k * 4 + 3] <= 0) pp[k * 3 + 1] = -99; }
      grains.visible = vivant; if (vivant) gp.attributes.position.needsUpdate = true;
    };
    for (const eq of A.eqs) { const propre = eq.animer; eq.animer = (t) => { propre.call(eq, t); commun(t); }; eq.poussiere = poussiere; }
    for (const eq of A.eqs) eq.animer(0);
  }

  /* ═════════ l'envie d'y jouer ═════════ */
  const OCCUPATIONS_LEGERES = { errer: 1, explorer: 1, jouer: 1, inviter: 1, soleil: 1, visiter: 1, toiletter: .5, enseigner: .5, farce: .5, jouerAvec: 1, attendre: 1 };
  const nbJoueurs = (A) => A.eqs.reduce((n, e) => n + e.joueurs.length, 0);
  const plafond = () => Math.max(2, Math.floor(MONDE.creatures.filter((c) => !c._absent).length / 3));
  // à une place du plafond, on la garde au gros que les petits attendent sur la bascule
  const reserve = (A, c, eq) => eq.type !== 'catapulte' && nbJoueurs(A) >= plafond() - 1 && A.eqs.some((e) => e.type === 'catapulte' && e.joueurs.length && !e.joueurs.some((j) => j.role === 'gros'));
  function disponible(c) {
    return !c._absent && !c._jeu && !c._p && !c.dort && !c.mitose && !c.fusionEnCours && !c.porte && !(c._tenue > 0) && !(c._m && c._m.porte) && (c.besoins ? c.besoins.repos > .3 : true) && c.age > 2.5 && !(c._finJeu > MONDE.temps.t);
  }
  function changer(c, eq) {
    const A_ = E().A, a = c._a;
    if (a && A_[a.type] && A_[a.type].fin) { try { A_[a.type].fin(c, contexte(), a); } catch (e) { /* rien */ } }
    const n = { type: 'agres', phase: 0, t: 0 };
    if (!inscrire(c, eq.ag, n)) { c._a = null; return false; }
    c._a = n; c.etat = 'jouer'; return true;
  }
  function contexte() { return { monde: MONDE, decor: DECOR, S: S_, g: E().alea(MONDE), m: E().moment(MONDE) }; }
  // Qui a envie ? L'énergie, l'âge, les amis déjà là. La bascule réclame un gros, et les petits l'appellent.
  function envies(A) {
    if (!MONDE.societe || !E() || !E().moment) return;
    const m = E().moment(MONDE);
    if (m.nuit || MONDE.societe.festin || MONDE.societe.veillee) return;
    const max = plafond(), n = nbJoueurs(A);
    for (const eq of A.eqs) {
      if (eq.type !== 'catapulte') continue;
      const petits = eq.joueurs.filter((j) => j.role === 'petit'), gros = eq.joueurs.some((j) => j.role === 'gros' || j.role === 'face');
      if (petits.length && !gros && petits.some((j) => j.etat === 'assis' || j.t > 1) && n < max) {
        const c = MONDE.creatures.filter((o) => disponible(o) && estGros(o) && !(o._a && o._a.type === 'dormir') && Math.abs(o.x - eq.x) < 16).sort((p, q) => Math.abs(p.x - eq.x) - Math.abs(q.x - eq.x))[0];
        if (c && changer(c, eq)) { const p = petits[0].c; cri(p, 'joie', .8); p._rire = .8; try { if (!muet() && E().parler) E().parler(MONDE, DECOR, p, 'inviter', { cible: c }); } catch (e) { /* sans un mot */ } }
      }
    }
    if (nbJoueurs(A) >= max) return;
    const cand = MONDE.creatures.filter((c) => disponible(c) && c._a && OCCUPATIONS_LEGERES[c._a.type]);
    if (!cand.length) return;
    cand.sort((a, b) => a.id < b.id ? -1 : 1);
    const c = cand[Math.floor(alea() * cand.length)];
    const goût = (1 - (c.besoins.jeu ?? .5)) * .6 + (c.traits.jeu ?? .5) * .5 + (c.stade === 'juvenile' ? .35 : c.stade === 'ancien' ? -.3 : 0) + (c.traits.energie ?? .5) * .2;
    if (alea() > goût) return;
    let best = null, bs = 0;
    for (const eq of A.eqs) {
      if (!eq.accepte(c) || reserve(A, c, eq)) continue;
      let s = eq.envie * (.4 + alea()) / (1 + Math.abs(eq.x - c.x) * .07 + Math.abs(eq.z - c.z) * .05);
      for (const j of eq.joueurs) s *= 1 + .7 * clamp(E().lien(c, j.c).ami + E().lien(c, j.c).jeu);
      if (eq.type === 'catapulte' && eq.joueurs.length && estPetit(c)) s *= 1.6;
      if (s > bs) { bs = s; best = eq; }
    }
    if (best) changer(c, best);
  }
  function encourager(eq, j) {
    for (const o of eq.joueurs) if (o !== j && o.etat === 'assis' && alea() < .7) { cri(o.c, 'joie', .6); o.c._rire = 1; }
    let n = 0;
    for (const o of MONDE.creatures) if (n < 3 && !o._absent && !o._jeu && !o.dort && !o._p && Math.hypot(o.x - eq.x, o.z - eq.z) < 5 && alea() < .5) { n++; o._rire = .8 + alea(); if (o._m && !o._m.segs.length && !(o.dans != null)) { o.lacet = Math.atan2(-(eq.z - o.z), eq.x - o.x); MV().sauter(o, .14); } }
  }

  /* ═════════ inscription et tour de jeu ═════════ */
  function inscrire(c, ag, a) {
    const eq = ag && ag.eq; if (!eq || !DECOR || c._jeu || !eq.accepte(c)) return false;
    if (nbJoueurs(DECOR._agres) >= plafond() + (c._appele ? 2 : 0)) return false;   // jamais plus d'un tiers du village (le doigt : deux de plus)
    if (c._finJeu > MONDE.temps.t) return false;                       // on sort d'en jouer : d'abord autre chose
    if (MONDE.village === 'refuge' && MONDE.temps.t < 150 && !c._appele) return false;   // le coin intime reste calme au début
    const role = eq.role(c); if (!role) return false;
    const j = { c, eq, role, etat: 'venir', t: 0, total: 0, r: rayonDe(c), h: demiDe(c), m: poidsDe(c), fini: false, peur: !(c.memoire && c.memoire.agres && c.memoire.agres[eq.id]) };
    eq.joueurs.push(j);
    const p = eq.attente(j);
    if (!MV().aller(c, { x: p.x, z: p.z }, { proche: .18, vitesse: 1.25 }, DECOR)) { eq.joueurs.pop(); return false; }
    a.ag = ag; a.j = j;
    stats.maxJoueurs = Math.max(stats.maxJoueurs, nbJoueurs(DECOR._agres));
    return true;
  }
  function oublier(j) { const i = j.eq.joueurs.indexOf(j); if (i >= 0) j.eq.joueurs.splice(i, 1); }
  function activite(c, a) {
    const j = a.j; if (!j || j.eq.joueurs.indexOf(j) < 0) return true;
    if (j.fini) return true;
    if (j.phys === false || !j.phys) { if (E() && E().moment(MONDE).nuit) return true; }
    return false;
  }
  function quitter(c, a) {
    const j = (a && a.j) || c._jeu; if (!j) return;
    if (c._jeu === j && !j.sortant) {
      const A = DECOR && DECOR._agres;
      if (A && j.phys && !c._absent && !c.mitose && !c.fusionEnCours) {
        j.sortant = true; A.sortants.push(j);
        if (j.etat === 'plane' || j.etat === 'roule') j.choc = 0;       /* en vol : on finit de se poser */
        else if (j.etat !== 'bond') { c.roulis = c.tangage = 0; const p = j.eq.sortie(j); bond(j, { x: p.x, y: solDe(p.x, p.z) + j.h, z: p.z }, .45, () => { j.fini = true; }); }
        else { const s = j.bond.suite; j.bond.suite = () => { const p = j.eq.sortie(j); bond(j, { x: p.x, y: solDe(p.x, p.z) + j.h, z: p.z }, .45, () => { j.fini = true; }); }; }
      } else rendre(j);
    }
    if (!j.compte && j.aJoue) {
      j.compte = true; stats.usages[j.eq.type] = (stats.usages[j.eq.type] || 0) + 1;
      c.memoire = c.memoire || { episodes: [], sources: {} }; c.memoire.agres = c.memoire.agres || {};
      c.memoire.agres[j.eq.id] = clamp((c.memoire.agres[j.eq.id] || 0) + .25);
    }
    c._finJeu = MONDE ? MONDE.temps.t + (MONDE.village === 'refuge' ? 120 + alea() * 200 : 14 + alea() * 25) : 0; c._appele = false;
    oublier(j);
  }
  const ACTIVITE = {
    pas(c, x, a, dt) {
      c.besoins.jeu = clamp(c.besoins.jeu + dt * .05);
      c.humeur.plaisir = clamp(c.humeur.plaisir + dt * .012);
      c.humeur.eveil = clamp(c.humeur.eveil + dt * .02);
      return activite(c, a, dt);
    },
    fin(c, x, a) { quitter(c, a); },
  };

  // filet de sûreté : sortie du monde, sous le sol ou coincée plus de 6 s → reposée doucement au sol voisin, et comptée
  function filet(j) {
    const c = j.c; stats.filet++;
    stats.pourquoi = (stats.pourquoi || []).slice(-20); stats.pourquoi.push(j.eq.type + ':' + j.etat + ':' + j.role);
    const p = j.eq.sortie(j); j.x = p.x; j.z = p.z; j.y = solDe(p.x, p.z) + j.h; c.x = p.x; c.z = p.z; c.y = j.y - j.h;
    finir(j);
  }
  const LIMITE = { bond: 6, envol: 6, plane: 14, roule: 6, glisse: 9, dedans: 9, saut: 6, elan: 12, haut: 9, monte: 4, pose: 14, assis: 34, ejecte: 4 };

  function pas(dt, monde, decor) {
    const A = decor && decor._agres; if (!A || !monde || !MV()) return;
    MONDE = monde; DECOR = decor; S_ = monde.societe;
    if (E() && E().A && !E().A.agres) { E().A.agres = ACTIVITE; if (E().LIBELLES) E().LIBELLES.agres = 'Joue'; }
    const m = E() && E().moment ? E().moment(monde) : null;
    // ménage : ceux qui ne jouent plus (rappelés ailleurs, partis, endormis)
    for (const eq of A.eqs) for (let i = eq.joueurs.length - 1; i >= 0; i--) {
      const j = eq.joueurs[i], c = j.c, a = c._a;
      const parti = c._absent || c._p || c.mitose || c.fusionEnCours || !monde.creatures.includes(c);
      if (parti || !a || a.j !== j) { quitter(c, { j }); continue; }
      j.total += dt;
      if (j.etat === 'venir') {
        if (MV().arrive(c) || j.total > 40) { const p = eq.attente(j); if (Math.hypot(c.x - p.x, c.z - p.z) < 1.6 && Math.abs(c.y - solDe(c.x, c.z)) < .4) { j.etat = 'attente'; j.t = 0; j.vu = null; } else if (j.total > 40 || j.relance) { j.fini = true; stats.abandons++; } else { j.relance = true; MV().aller(c, { x: p.x, z: p.z }, { proche: .18 }, decor); } }
        if (m && m.nuit) j.fini = true;
      } else if (j.etat === 'attente') {
        if (m && m.nuit) j.fini = true;
        // la file avance : chacun rejoint sa nouvelle place
        const p = eq.attente(j); if (MV().arrive(c) && Math.hypot(c.x - p.x, c.z - p.z) > .7 && j.role !== 'pousseur') MV().aller(c, { x: p.x, z: p.z }, { proche: .2, vitesse: .8 }, decor);
        else if (MV().arrive(c) && !j.pousse) c.lacet += wrap(Math.atan2(-(eq.z - c.z), eq.x + (j.role === 'gros' ? 0 : 1) - c.x) - c.lacet) * Math.min(1, dt * 4);
      }
    }
    // la physique, à pas fixe
    A.acc = Math.min(.3, A.acc + dt);
    while (A.acc >= H - 1e-9) {
      A.acc -= H;
      for (const eq of A.eqs) {
        if (!eq.joueurs.length && !eq.doigt && !eq.appui) { if (!(Math.abs(eq.om || 0) > .02 || Math.abs(eq.th || 0) > .02 || eq.P)) continue; }
        eq.pas(H);
        for (let i = 0; i < eq.joueurs.length; i++) {
          const j = eq.joueurs[i]; if (j.fini || j.etat === 'venir') continue;
          if (j.etat === 'attente') { j.t += H; eq.jouer(j, H); continue; }
          if (!j.phys) continue;
          j.aJoue = true;
          const etat = j.etat;
          if (etat === 'bond' || (etat === 'monte' && j.bond)) pasBond(j, H);
          else if (etat === 'plane' || etat === 'ejecte') pasPlane(j, H);
          else if (etat === 'roule') pasRoule(j, H);
          else eq.jouer(j, H);
          if (!j.phys) continue;
          // en liberté : les solides du voisinage et les autres corps
          if (j.etat === 'plane' || j.etat === 'roule' || j.etat === 'envol') contacts(A, j);
          // filet
          if (j.etat !== j.vu) { j.vu = j.etat; j.depuis = 0; } else j.depuis += H;
          const b = decor.bornes;
          if (j.depuis > (LIMITE[j.etat] || 8) || j.y - j.h < solDe(j.x, j.z) - .4 || !Number.isFinite(j.x + j.y + j.z) || (b && (j.x < b.x0 - 3 || j.x > b.x1 + 3 || j.z < b.z0 - 3 || j.z > b.z1 + 3))) filet(j);
        }
      }
    }
    // ceux qui s'en vont : un dernier bond (ou la fin de leur vol), puis la marche reprend
    for (let i = A.sortants.length - 1; i >= 0; i--) {
      const j = A.sortants[i], c = j.c; j.duree = (j.duree0 = (j.duree0 || 0) + dt);
      for (let t = 0; t < dt - 1e-6 && !j.fini; t += H) { if (j.etat === 'bond') pasBond(j, H); else if (j.etat === 'plane') pasPlane(j, H); else if (j.etat === 'roule') pasRoule(j, H); else break; if (j.etat === 'plane' || j.etat === 'roule') contacts(A, j); }
      if (j.fini || c._jeu !== j || j.duree0 > 6 || !['bond', 'plane', 'roule'].includes(j.etat) || c._absent || c.mitose || c.fusionEnCours) { if (c._jeu === j) reprendre(j); A.sortants.splice(i, 1); continue; }
      c.x = j.x; c.z = j.z; c.y = j.y - j.h; c._yb = c.y; MV().habiller(c, dt);
    }
    // ce que le rendu lit
    for (const eq of A.eqs) for (const j of eq.joueurs) {
      if (!j.phys) continue;
      const c = j.c;
      c.x = j.x; c.z = j.z; c.y = j.y - j.h; c._yb = c.y; c.dans = null;
      MV().habiller(c, dt, j.etat);
    }
    if ((A.envieT += dt) > .9) { A.envieT = 0; envies(A); }
  }
  // les corps libres rebondissent sur les montants, les planches et les autres
  function contacts(A, j) {
    for (const eq of A.eqs) {
      if (Math.abs(eq.x - j.x) > 9 && eq.type !== 'toboggan') continue;
      for (const s of eq.solides) { if (s.genre === 'capsule') contreCapsule(j, s); else contreBoite(j, s); }
    }
    for (const o of MONDE.creatures) {
      if (o === j.c || o._absent || (o._m && o._m.porte)) continue;
      const r2 = o._jeu ? o._jeu.r : rayonDe(o), h2 = o._jeu ? o._jeu.h : demiDe(o);
      const dx = j.x - o.x, dz = j.z - o.z, dy = j.y - (o.y + h2), rr = j.r + r2;
      if (Math.abs(dy) > j.h + h2 || dx * dx + dz * dz >= rr * rr) continue;
      const d = Math.hypot(dx, dz) || 1e-3, q = (rr - d) / d, part = o._jeu ? .5 : 1;
      j.x += dx * q * part; j.z += dz * q * part;
      const vn = (j.vx * dx + j.vz * dz) / d; if (vn < 0) { j.vx -= 1.4 * vn * dx / d; j.vz -= 1.4 * vn * dz / d; if (!o._jeu) { o.ressort[0] = Math.max(o.ressort[0], .2); o.ressort[1] = clamp(-dx / d * .4, -.4, .4); o.ressort[2] = clamp(-dz / d * .4, -.4, .4); } }
    }
  }

  /* ═════════ le doigt ═════════ */
  // le point touché (sur une pièce fixe, fondue dans le décor) appartient-il à un agrès ? Au-dessus du sol, le long de son emprise.
  function touche(decor, pt) {
    if (!decor || !decor._agres || pt.y < decor.hauteur(pt.x, pt.z) + .12) return null;
    for (const eq of decor._agres.eqs) { const [a, b] = eq.emprise, dx = Math.max(eq.x + a - pt.x, 0, pt.x - eq.x - b);
      if (Math.hypot(dx, pt.z - eq.z) < .95 || (eq.obstacles || []).some((o) => Math.hypot(pt.x - o.x, pt.z - o.z) < o.r + .3)) return eq.id; }
    return null;
  }
  const trouverEq = (decor, id) => (decor && decor._agres ? decor._agres.eqs.find((e) => e.id === id) : null);
  /* Trois gestes, sans rien retirer aux autres : toucher un agrès y appelle quelqu'un (la créature suivie d'abord) ;
     tirer la balançoire du doigt ; garder le doigt sur un bout de la planche pour peser dessus. */
  function saisir(monde, decor, id, ecran) {
    const eq = trouverEq(decor, id); if (!eq || !monde) return null;
    if (eq.type.indexOf('balancoire') >= 0) return 'tirer';
    if (eq.type === 'catapulte' || eq.type === 'petite-bascule') {
      const S = RF.interface, m = S && S.moteur, e = m && m.versEcran ? m.versEcran({ x: eq.x, y: eq.y0 + eq.pivotH, z: eq.z }) : null;
      eq.appui = e && ecran.x > e.x ? 1 : -1;            // +1 : le bout de droite
      eq.om -= eq.appui * .9; return 'appuyer';
    }
    return null;
  }
  function tirer(decor, id, angle) { const eq = trouverEq(decor, id); if (eq) eq.doigt = clamp(angle, -1.1, 1.1); return !!eq; }
  function lacher(decor, id) { const eq = trouverEq(decor, id); if (eq) { eq.doigt = null; eq.appui = 0; } return !!eq; }
  function appeler(monde, decor, id, choisie) {
    const eq = trouverEq(decor, id); if (!eq || !monde || !MV()) return false;
    MONDE = monde; DECOR = decor; S_ = monde.societe;
    if (eq.type.indexOf('balancoire') >= 0 && Math.abs(eq.th) < .5) eq.om += eq.om >= 0 ? .9 : -.9;
    if (!monde.societe || E().moment(monde).nuit) return false;
    const veut = (c) => { c._finJeu = 0; c._appele = true; return disponible(c) && eq.accepte(c); };
    const libres = monde.creatures.filter(veut).sort((a, b) => (b.id === choisie) - (a.id === choisie) || Math.hypot(a.x - eq.x, a.z - eq.z) - Math.hypot(b.x - eq.x, b.z - eq.z));
    for (const c of libres.slice(0, 6)) if (changer(c, eq)) return true;
    return false;
  }
  // poser une créature sur un agrès (depuis l'extérieur : essais, gestes)
  function poser(monde, decor, c, id) { const eq = trouverEq(decor, id); if (!eq) return false; MONDE = monde; DECOR = decor; S_ = monde.societe; c._finJeu = 0; c._appele = true; return changer(c, eq); }

  RF.agres = { TAILLES, touche, installer, pas, inscrire, activite, quitter, appeler, saisir, tirer, lacher, poser, stats, PLANS, contreCapsule, contreBoite, trouver: trouverEq };

  // Chaque décor reçoit ses agrès à sa création.
  for (const v of ['desert', 'foret', 'refuge']) {
    const d = RF.decors && RF.decors[v]; if (!d || d._avecAgres) continue;
    const g0 = d.creerG;
    d.creerG = function* (THREE, KIT, graine) { const decor = yield* g0(THREE, KIT, graine); installer(THREE, KIT, decor, v); return decor; };
    d.creer = (...a) => RF.kit.derouler(d.creerG(...a));
    d._avecAgres = true;
  }
})();
