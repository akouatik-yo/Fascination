/* Les maladroits — ml-monde.js : la physique (planck, de profil, pas fixe de 1/120 s) et les nerfs.
 *
 *  ML.monde(terrain, graine, { leger, ensemble }) → monde      leger : sans liste de contacts (entraînement) · ensemble : tous sur la même piste, ils se cognent
 *    monde.poser(plan, commande, x=0, { chute=1, inerte }) → acteur · monde.pas() · monde.n (pas faits) · monde.t (s)
 *    monde.acteurs · monde.objets (obstacles mobiles de la première piste ; acteur.objets pour chacun) · monde.contacts (dernier pas)
 *    monde.saisir(acteur, piece, x, y) → numero · monde.bouger(x, y, numero) · monde.lacher(numero) · monde.pousser(acteur, piece, jx, jy, X, Y) (assisté : acteur.assiste devient vrai)
 *    monde.photo() → JSON · ML.monde.depuis(photo) rejoue le journal pas à pas (exact, ~0,03 ms par pas et par acteur) · depuis(photo, { vite:true }) repose l'état (à un cheveu près)
 *  Mécanique interne (ML.objets[id].interne) : un corps par morceau ; acteur.internes[idPiece] / internesPrec (x,y,a par morceau), acteur.souffle[idPiece], acteur.ouverture[idPiece].
 *  acteur : poses et precedentes (Float32Array x,y,a par pièce, dans l'ordre du plan), etat, mesures, humeur(), plan, commande, objets (id, x, y, a), changer(commande)
 *
 *  Chaque acteur a son propre monde planck et sa copie des obstacles : l'entraînement (un seul) et l'écran (huit) donnent donc exactement la même course.
 *
 *  La commande (tout est transmissible ; elle n'agit QUE sur des moteurs d'articulation bornés en couple et en vitesse) :
 *   { v:1, h (Hz), liens:{ id:{ repos, ampl, phase, contact, pench, elan, pli, dos } }, reflexes:{ vif, retard, reprise:{ souffle, ramasse, pousse, patience } } }
 *    angle visé = repos + ampl·onde(horloge + phase) + contact·(le bout touche) + pench·(corps penché) + elan·(vitesse de bascule)
 *    reprise : le corps au sol depuis `patience` secondes → souffle (tout mou), ramasse (pattes à `pli`), pousse (de `pli` à `repos`), puis l'horloge repart.
 *    dos : la pose visée à la place de `repos` quand le corps est à l'envers (réflexe de retournement du scarabée). Rien d'autre ne change.
 *    Ces réflexes ne font que plier et déplier : rien ne redresse la créature si ses pattes n'y arrivent pas. */
ML.brique('monde', function (ML) {
  'use strict';
  const S = 5, G = 120, DT = 1 / 120, TAU = 2 * Math.PI;                 // 1 unité planck = 5 cm
  const sin = ML.m.sin, cos = ML.m.cos, borne = ML.borne;
  const tour = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
  ML.pasFixe = DT; ML.gravite = G;

  function monde(terrain, graine, o) {
    o = o || {};
    const K = ML.planck, Vec2 = K.Vec2;
    terrain = terrain || ML.terrains.table;
    const M = { terrain, graine: graine || 1, n: 0, t: 0, acteurs: [], contacts: [], journal: [], leger: !!o.leger, options: { leger: !!o.leger, ensemble: !!o.ensemble } };
    const pistes = [];
    const prises = [];

    function piste() {
      if (o.ensemble && pistes.length) return pistes[0];
      const w = new K.World({ gravity: Vec2(0, -G / S), allowSleep: false, continuousPhysics: false });
      const q = { w, objets: [], acteurs: [], touches: [], terrain, t: 0, graine: M.graine, hasard: ML.hasard(M.graine), S };
      const sol = w.createBody(); q.sol = sol;
      const segs = [];
      const T = terrain.sol;
      for (let i = 0; i < T.length; i++) {
        const s = T[i], p = T[i - 1];
        if (p && Math.abs(p.x1 - s.x0) < 1e-6 && Math.abs(p.y1 - s.y0) > 1e-6) segs.push([p.x1, p.y1, s.x0, s.y0, p.y1 > s.y0 ? p.matiere : s.matiere, s]);
        segs.push([s.x0, s.y0, s.x1, s.y1, s.matiere, s]);
      }
      segs.forEach((s, i) => {
        const m = ML.matieres[s[4]] || ML.matieres.bois, e = new K.Edge(Vec2(s[0] / S, s[1] / S), Vec2(s[2] / S, s[3] / S)), a = segs[i - 1], b = segs[i + 1];
        if (a && a[2] === s[0] && a[3] === s[1]) e.setPrevVertex(Vec2(a[0] / S, a[1] / S));
        if (b && b[0] === s[2] && b[1] === s[3]) e.setNextVertex(Vec2(b[2] / S, b[3] / S));
        const f = sol.createFixture(e, { friction: s[5].frottement || m.frottement, restitution: m.rebond });
        f.setUserData({ sol: true, matiere: s[4], cote: 0 });
        // filet enterré : ce qui aurait percé la surface (patte fine sous un gros muscle, doigt qui appuie) est repoussé vers le haut
        if (s[2] - s[0] > 0.5) sol.createFixture(new K.Polygon([Vec2(s[0] / S, (s[1] - 0.15) / S), Vec2(s[0] / S, (s[1] - 40) / S), Vec2(s[2] / S, (s[3] - 40) / S), Vec2(s[2] / S, (s[3] - 0.15) / S)]), { friction: s[5].frottement || m.frottement }).setUserData({ sol: true, matiere: s[4], cote: 0 });
      });
      for (const ob of terrain.objets || []) if (!ob.sorte || !ML.obstacles[ob.sorte]) q.objets.push(ML.objetSimple(K, q, ob)); else { const r = ML.obstacles[ob.sorte].creer(K, q, ob); if (r) q.objets.push(...[].concat(r)); }
      pistes.push(q);
      return q;
    }

    M.poser = (plan, commande, x, opt) => {
      opt = opt || {}; x = x || 0;
      M.journal.push({ n: M.n, f: 'poser', plan, commande, x, opt });
      const q = piste(), A = acteur(M, q, plan, commande, x, opt, K);
      A.numero = M.acteurs.length; A.objets = q.objets.map((b) => b.vue); q.acteurs.push(A); M.acteurs.push(A);
      if (M.acteurs.length === 1) M.objets = q.objets.map((b) => b.vue);
      return A;
    };
    M.objets = [];

    M.pas = () => {
      M.n++; M.t = M.n * DT; M.contacts.length = 0;
      for (const q of pistes) {
        q.t = M.t;
        for (const ob of q.objets) if (ob.pas) ob.pas(DT, M.t);
        for (const A of q.acteurs) A._nerfs();
        for (const p of prises) if (p && p.piste === q) { const a = p.joint.getAnchorB(); let bas = -1e9; for (const s of q.terrain.sol) { const X = p.cible.x * S; if (X >= s.x0 && X <= s.x1) bas = Math.max(bas, s.y0 + ((s.y1 - s.y0) * (X - s.x0)) / (s.x1 - s.x0 || 1)); }
          const dx = p.cible.x - a.x, cy = Math.max(p.cible.y, (bas + 0.3) / S), dy = cy - a.y, d = Math.sqrt(dx * dx + dy * dy), m = 2.4 / S; p.joint.setTarget(d > m ? Vec2(a.x + (dx * m) / d, a.y + (dy * m) / d) : Vec2(p.cible.x, cy)); }
        q.w.m_continuousPhysics = prises.some((p) => p && p.piste === q);   // collisions continues seulement quand la main tire (sinon trop cher)
        q.w.step(DT, 8, 3);
        for (const A of q.acteurs) A._remise();
        for (let c = q.w.getContactList(); c; c = c.getNext()) if (c.isTouching()) lire(q, c);
        for (const A of q.acteurs) A._bilan();
        for (const ob of q.objets) ob.lire();
      }
    };

    // un contact : qui touche, avec quelle force, en glissant ou non
    const mw = new K.WorldManifold();
    function lire(q, c) {
      const m = c.getManifold(); let N = 0;
      for (let i = 0; i < m.pointCount; i++) N += m.points[i].normalImpulse;
      const fa = c.getFixtureA(), fb = c.getFixtureB(), a = fa.getUserData(), b = fb.getUserData();
      if (!(N > 0) && !a.acteur && !b.acteur) return;
      c.getWorldManifold(mw);
      const p = m.pointCount > 1 && m.points[1].normalImpulse > m.points[0].normalImpulse ? mw.points[1] : mw.points[0];
      const A = fa.getBody(), B = fb.getBody(), ca = A.getWorldCenter(), cb = B.getWorldCenter(), va = A.getLinearVelocity(), vb = B.getLinearVelocity(), wa = A.getAngularVelocity(), wb = B.getAngularVelocity();
      const vx = (vb.x - wb * (p.y - cb.y)) - (va.x - wa * (p.y - ca.y)), vy = (vb.y + wb * (p.x - cb.x)) - (va.y + wa * (p.x - ca.x));
      const glisse = Math.abs(vx * mw.normal.y - vy * mw.normal.x) * S;
      for (let k = 0; k < 2; k++) {
        const u = k ? b : a, v = k ? a : b;
        if (!u.acteur) continue;
        if (v.acteur !== u.acteur) u.acteur._touche(u, v, p.x * S, p.y * S, N, glisse);
        if (!M.leger && !(v.acteur === u.acteur && k)) M.contacts.push({ acteur: u.acteur, piece: u.piece, x: p.x * S, y: p.y * S, impulsion: N * S, glisse, matiere: v.matiere, propre: u.matiere, sol: !!v.sol, objet: v.objet || null, neuf: v.acteur === u.acteur ? false : u.acteur._neuf(u.i) });
      }
      if (!M.leger && !a.acteur && !b.acteur && N * S > 0.2) M.contacts.push({ acteur: null, piece: null, x: p.x * S, y: p.y * S, impulsion: N * S, glisse, matiere: a.matiere, propre: b.matiere, sol: !!(a.sol || b.sol), objet: (b.objet || a.objet) || null, neuf: false });
    }

    // ——— la main
    M.saisir = (A, piece, x, y) => {
      M.journal.push({ n: M.n, f: 'saisir', a: A.numero, piece, x, y }); A.assiste = true;
      let i = A.plan.pieces.findIndex((p) => p.id === piece || p === piece); if (i < 0) i = A.iRacine;
      const b = A.procheDe(i, x / S, y / S), q = A.piste; b.setBullet(true);
      const j = q.w.createJoint(new K.MouseJoint({ maxForce: A.masse * (G / S) * 5, frequencyHz: 3.2, dampingRatio: 0.9 }, q.sol, b, Vec2(x / S, y / S)));
      prises.push({ piste: q, joint: j, cible: Vec2(x / S, y / S), a: A }); A.tenu = (A.tenu || 0) + 1;
      return prises.length - 1;
    };
    const derniere = (k) => { if (k != null) return k; for (let i = prises.length - 1; i >= 0; i--) if (prises[i]) return i; return -1; };
    M.bouger = (x, y, k) => { k = derniere(k); if (!prises[k]) return; M.journal.push({ n: M.n, f: 'bouger', x, y, k }); prises[k].cible = Vec2(x / S, y / S); };
    M.lacher = (k) => { k = derniere(k); const p = prises[k]; if (!p) return; M.journal.push({ n: M.n, f: 'lacher', k }); p.piste.w.destroyJoint(p.joint); p.joint.getBodyB().setBullet(false); p.a.tenu--; prises[k] = null; };
    M.pousser = (A, piece, jx, jy, X, Y) => {
      M.journal.push({ n: M.n, f: 'pousser', a: A.numero, piece, jx, jy, X, Y }); A.assiste = true;
      const i = A.plan.pieces.findIndex((p) => p.id === piece), b = A.corps[i < 0 ? A.iRacine : i];
      b.applyLinearImpulse(Vec2(jx / S, jy / S), X == null ? b.getWorldCenter() : Vec2(X / S, Y / S), true);
    };
    M.retirer = (A) => { M.journal.push({ n: M.n, f: 'retirer', a: A.numero }); A.retire = true; A.piste.acteurs = A.piste.acteurs.filter((z) => z !== A); if (!o.ensemble) { const k = pistes.indexOf(A.piste); if (k >= 0) pistes.splice(k, 1); } else for (const c of A.tous) A.piste.w.destroyBody(c.b); };

    M._rejouer = (e) => {
      if (e.f === 'poser') M.poser(e.plan, e.commande, e.x, e.opt);
      else if (e.f === 'saisir') M.saisir(M.acteurs[e.a], e.piece, e.x, e.y);
      else if (e.f === 'bouger') M.bouger(e.x, e.y, e.k);
      else if (e.f === 'lacher') M.lacher(e.k);
      else if (e.f === 'pousser') M.pousser(M.acteurs[e.a], e.piece, e.jx, e.jy, e.X, e.Y);
      else if (e.f === 'changer') M.acteurs[e.a].changer(e.commande);
      else if (e.f === 'retirer') M.retirer(M.acteurs[e.a]);
    };
    M.photo = () => ({
      v: 1, terrain, graine: M.graine, options: M.options, n: M.n, journal: ML.copie(M.journal),
      etats: M.acteurs.map((A) => ({ corps: A.tous.map((c) => lireCorps(c.b)), nerfs: A._nerfsEtat() })), objets: pistes.map((q) => q.objets.map((ob) => ob.corps && lireCorps(ob.corps))),
    });
    const lireCorps = (b) => { const p = b.getPosition(), v = b.getLinearVelocity(); return [p.x, p.y, b.getAngle(), v.x, v.y, b.getAngularVelocity()]; };
    M._reposer = (ph) => {
      const mettre = (b, e) => { b.setTransform(Vec2(e[0], e[1]), e[2]); b.setLinearVelocity(Vec2(e[3], e[4])); b.setAngularVelocity(e[5]); };
      ph.etats.forEach((e, i) => { const A = M.acteurs[i]; if (!A || A.retire) return; e.corps.forEach((c, k) => mettre(A.tous[k].b, c)); A._nerfsMettre(e.nerfs); A._remise(); A.precedentes.set(A.poses); });
      ph.objets.forEach((l, i) => l.forEach((c, k) => { if (c && pistes[i] && pistes[i].objets[k]) { mettre(pistes[i].objets[k].corps, c); pistes[i].objets[k].lire(); } }));
      M.n = ph.n; M.t = M.n * DT; M.journal = ML.copie(ph.journal);
    };
    return M;
  }
  monde.depuis = (ph, o) => {
    const M = monde(ph.terrain, ph.graine, ph.options);
    let k = 0;
    if (o && o.vite) { for (const e of ph.journal) if (e.f === 'poser' || e.f === 'changer' || e.f === 'retirer') M._rejouer(e); M._reposer(ph); return M; }
    const avancer = (max) => { while (max-- > 0) { while (k < ph.journal.length && ph.journal[k].n <= M.n) M._rejouer(ph.journal[k++]); if (M.n >= ph.n) return true; M.pas(); } return M.n >= ph.n; };
    if (o && o.parTranches) return { monde: M, avancer };                       // avancer(nPas) → vrai quand c'est fini
    while (!avancer(1000));
    return M;
  };
  ML.monde = monde;

  // ——— obstacles mobiles : l'agent S ajoute ses sortes dans ML.obstacles (creer(K, piste, objet) → { corps, vue, lire(), pas?(dt,t) })
  ML.obstacles = {};
  ML.objetSimple = (K, q, ob) => {
    const V = K.Vec2, m = ML.matieres[ob.matiere] || ML.matieres.bois;
    const b = q.w.createBody({ type: ob.fixe ? 'static' : 'dynamic', position: V(ob.x / S, ob.y / S), angle: ob.a || 0, angularDamping: 0.2 });
    const formes = ob.rond ? [new K.Circle(ob.l / 2 / S)] : ML.plan.convexes(ML.plan.contour(ob)).map((c) => new K.Polygon(c.map(([x, y]) => V(x / S, y / S))));
    const aire = ob.rond ? (Math.PI * ob.l * ob.l) / 4 : ML.plan.masse(ob).aire, kg = ob.kg || (ob.rond ? (aire * (ob.prof || 1) * m.densite * (ob.plein || 1)) / 1000 : ML.plan.masse(ob).kg);
    for (const f of formes) b.createFixture(f, { density: kg / (aire / (S * S)), friction: ob.frottement || m.frottement, restitution: m.rebond }).setUserData({ objet: ob.id, matiere: ob.matiere || 'bois', cote: 0 });
    const vue = { id: ob.id, objet: ob, x: ob.x, y: ob.y, a: ob.a || 0 };
    return { id: ob.id, corps: b, vue, lire() { const p = b.getPosition(); vue.x = p.x * S; vue.y = p.y * S; vue.a = b.getAngle(); } };
  };

  // ————————————————————————————————————————————————————————————————— la mécanique interne (voir ML.objets[id].interne)
  // Ressorts « implicites » : la vitesse voulue au pas suivant est calculée d'avance, ils ne peuvent pas s'emballer.
  function fabriquerMeca(K, q, meca, A) {
    const V = K.Vec2, souples = [], moteurs = [], suivis = [];
    A.internes = {}; A.internesPrec = {}; A.souffle = {}; A.ouverture = {};
    const inertie = (b) => { const c = b.getLocalCenter(); return b.getInertia() - b.getMass() * (c.x * c.x + c.y * c.y); };
    for (const M of meca) {
      const { p, it, mi, bs, no } = M, c0 = cos(p.a || 0), s0 = sin(p.a || 0), id = p.id, axial = [];
      A.internes[id] = new Float32Array(3 * bs.length); A.internesPrec[id] = new Float32Array(3 * bs.length); A.souffle[id] = 0; A.ouverture[id] = 1;
      // repère de l'objet → monde (au moment de la pose)
      const o = bs[0].getPosition(), lieu = (x, y) => { const X = (x * p.l * mi) / S, Y = (y * p.h) / S; return V(o.x + c0 * X - s0 * Y, o.y + s0 * X + c0 * Y); };
      for (const l of it.liens) {
        const a = bs[no[l.a]], b = bs[no[l.b]], P = lieu(l.x || 0, l.y || 0), axe = (p.a || 0) + (mi < 0 ? Math.PI - (l.axe || 0) : l.axe || 0), u = V(cos(axe), sin(axe));
        const hz = l.raideur || 0, z = l.amorti == null ? 0.5 : l.amorti, Ia = inertie(a), Ib = inertie(b), Ie = 1 / (1 / Ia + 1 / Ib), me = 1 / (1 / a.getMass() + 1 / b.getMass());
        const long = (v, d) => (v == null ? d : (v * p.l) / S);
        if (l.sorte === 'souple') {
          const s = { a, b, la: a.getLocalPoint(P), lb: b.getLocalPoint(P), ax: a.getLocalVector(u), min: long(l.min, -0.3 / S), max: long(l.max, 0.3 / S), angle: l.angle == null ? 0.5 : l.angle, rest: b.getAngle() - a.getAngle(), hz: hz || 5, z, u: 0 };
          souples.push(s); axial.push(s);
        } else if (l.sorte === 'cage') {
          q.w.createJoint(new K.RopeJoint({ maxLength: Math.max(0.02, long(l.max, 0.05)), localAnchorA: a.getLocalPoint(P), localAnchorB: V(0, 0) }, a, b));
        } else if (l.sorte === 'coulisse') {
          const min = long(l.min, -0.1), max = long(l.max, 0.1), j = new K.PrismaticJoint({ enableLimit: true, lowerTranslation: min, upperTranslation: max, enableMotor: true }, a, b, P, u);
          q.w.createJoint(j); const s = { j, cou: true, hz, z, k: me, u: 0 }; moteurs.push(s); axial.push(s);
        } else {
          const lim = l.min != null || l.max != null, j = new K.RevoluteJoint({ enableLimit: lim, lowerAngle: l.min == null ? 0 : mi < 0 ? -l.max : l.min, upperAngle: l.max == null ? 0 : mi < 0 ? -l.min : l.max, enableMotor: true }, a, b, P);
          q.w.createJoint(j); moteurs.push({ j, cou: false, hz, z: lim || hz ? z : l.amorti || 0, k: Ie });
        }
      }
      // un soufflet que des muscles tirent se tient plus ferme (sinon ses plis avalent tout l'effort)
      const ferme = A.plan.liens.some((l) => l.type === 'muscle' && (l.a === p.id || l.b === p.id)) ? (ML.fermete || 2.5) : 1;
      for (const s of axial) if (s.la) s.hz *= ferme;
      suivis.push({ id, M, axial, long: p.l / S, avant: 1 });
    }
    const croix = (ax, ay, bx, by) => ax * by - ay * bx;
    // un ressort sur la direction (nx, ny) entre les deux points d'attache
    function tirer(s, pa, pb, nx, ny, C, hz, z) {
      const a = s.a, b = s.b, ca = a.getWorldCenter(), cb = b.getWorldCenter(), va = a.getLinearVelocity(), vb = b.getLinearVelocity(), wa = a.getAngularVelocity(), wb = b.getAngularVelocity();
      const rax = pa.x - ca.x, ray = pa.y - ca.y, rbx = pb.x - cb.x, rby = pb.y - cb.y;
      const Cd = (vb.x - wb * rby - va.x + wa * ray) * nx + (vb.y + wb * rbx - va.y - wa * rax) * ny;
      const w = TAU * hz, d = (Cd - DT * w * w * C) / (1 + 2 * z * w * DT + DT * DT * w * w), xa = croix(rax, ray, nx, ny), xb = croix(rbx, rby, nx, ny);
      const L = (d - Cd) / (1 / a.getMass() + 1 / b.getMass() + (xa * xa) / inertie(a) + (xb * xb) / inertie(b));
      a.applyLinearImpulse(V(-L * nx, -L * ny), pa, true); b.applyLinearImpulse(V(L * nx, L * ny), pb, true);
    }
    return {
      pas() {
        for (let tour = 0; tour < 2; tour++) for (const s of souples) {
          const pa = s.a.getWorldPoint(s.la), pb = s.b.getWorldPoint(s.lb), n = s.a.getWorldVector(s.ax), dx = pb.x - pa.x, dy = pb.y - pa.y;
          const u = dx * n.x + dy * n.y, v = -dx * n.y + dy * n.x; s.u = u;
          // en long : souple, puis de plus en plus ferme (l'air résiste, puis cède) ; au bout de course, dur
          const bout = u < 0 ? u / (s.min || -1e-6) : u / (s.max || 1e-6), hz = bout > 1 ? Math.max(14, 2 * s.hz) : s.hz * (1 + 0.6 * bout * bout);
          tirer(s, pa, pb, n.x, n.y, u, tour ? hz * 0.7 : hz, s.z);
          tirer(s, pa, pb, -n.y, n.x, v, 16, 0.8);
          const wa = s.a.getAngularVelocity(), wb = s.b.getAngularVelocity(), C = tour_(s.b.getAngle() - s.a.getAngle() - s.rest), w = TAU * (Math.abs(C) > s.angle ? 16 : s.hz * 1.4), Cd = wb - wa;
          const d = (Cd - DT * w * w * C) / (1 + 2 * s.z * w * DT + DT * DT * w * w), L = (d - Cd) / (1 / inertie(s.a) + 1 / inertie(s.b));
          s.a.applyAngularImpulse(-L, true); s.b.applyAngularImpulse(L, true);
        }
        for (const s of moteurs) {
          const e = s.cou ? s.j.getJointTranslation() : s.j.getJointAngle(), w = TAU * s.hz; if (s.cou) s.u = e;
          const v = s.hz ? borne(-e * w * 0.7, -12, 12) : 0, F = s.hz ? s.k * w * w * (Math.abs(e) + (s.cou ? 0.02 : 0.05)) : s.k * s.z * (s.cou ? G / S : 20);
          if (s.cou) { s.j.setMotorSpeed(v); s.j.setMaxMotorForce(F); } else { s.j.setMotorSpeed(v); s.j.setMaxMotorTorque(F); }
        }
      },
      lire() {
        for (const z of suivis) {
          const t = A.internes[z.id];
          z.M.bs.forEach((b, k) => { const w = k ? b.getPosition() : b.getWorldPoint(z.M.ref[0]); t[3 * k] = w.x * S; t[3 * k + 1] = w.y * S; t[3 * k + 2] = b.getAngle(); });
          if (z.axial.length) { let u = 0; for (const s of z.axial) u += s.u; const o = 1 + u / z.long; A.souffle[z.id] += ((o - z.avant) / DT - A.souffle[z.id]) * 0.2; z.avant = o; A.ouverture[z.id] = o; }
        }
      },
    };
  }
  const tour_ = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

  // ————————————————————————————————————————————————————————————————— l'acteur
  function acteur(M, q, plan, commande, x, opt, K) {
    const V = K.Vec2, Vec2 = K.Vec2, A = { plan, commande, piste: q, corps: [], assiste: false, plops: 0 };
    const n = plan.pieces.length, ar = ML.plan.arbre(plan), idx = {};
    plan.pieces.forEach((p, i) => (idx[p.id] = i));
    const racine = idx[ar.racine], bo = ML.plan.boite(plan), sous = (x0) => { let y = -Infinity; for (const s of M.terrain.sol) { if (s.x1 < x0 + bo.x0 || s.x0 > x0 + bo.x1) continue; y = Math.max(y, s.y0, s.y1); } return y === -Infinity ? 0 : y; };
    const dy = (opt.y != null ? opt.y : sous(x)) - bo.y0 + (opt.chute == null ? 1 : opt.chute);
    const poses = (A.poses = new Float32Array(3 * n)); A.precedentes = new Float32Array(3 * n);
    A.iRacine = racine;
    let masse = 0; const kgs = [];
    // chaque côté sur son plan de profondeur : deux pièces ne se touchent que du même côté, et jamais avec leur voisine directe
    const voisin = {}; for (const l of plan.liens) { voisin[l.a + '|' + l.b] = voisin[l.b + '|' + l.a] = 1; }
    const filtre = function (that) {
      const a = this.getUserData(), b = that.getUserData();
      if (!a || !b) return true;
      if (a.acteur === b.acteur && a.acteur) {
        if (a.libre || b.libre) return false;
        if (a.i === b.i) return a.k !== b.k && !a.lies[b.k];
        return a.cote === b.cote && !voisin[a.piece + '|' + b.piece] && !deja[a.n][b.n];
      }
      if (a.libre || b.libre) return false;
      return true;
    };
    // un corps par pièce ; une pièce à mécanique interne en a un par morceau (le premier, le principal, garde l'indice de la pièce)
    const tous = (A.tous = []), meca = [], deja = [];
    const corps = (p, i, k, poly, ox, oy, kg, matiere, rond, libre, lies) => {
      const m = ML.matieres[matiere] || ML.matieres.bois, c0 = cos(p.a || 0), s0 = sin(p.a || 0);
      const b = q.w.createBody({ type: 'dynamic', position: V((p.x + x + c0 * ox - s0 * oy) / S, (p.y + dy + s0 * ox + c0 * oy) / S), angle: p.a || 0, angularDamping: 0.35, linearDamping: 0.02 });
      const mc = rond ? null : ML.plan.convexes(poly); let air = 0; const formes = [];
      if (rond) { air = Math.PI * rond * rond; formes.push(new K.Circle(V(poly[0][0] / S, poly[0][1] / S), rond / S)); }
      else for (const c of mc) { let s = 0; for (let k = 0, j = c.length - 1; k < c.length; j = k++) s += c[j][0] * c[k][1] - c[k][0] * c[j][1]; air += Math.abs(s / 2); formes.push(new K.Polygon(c.map(([X, Y]) => V(X / S, Y / S)))); }
      const n = tous.length, monde = rond ? null : poly.map(([X, Y]) => [p.x + c0 * (ox + X) - s0 * (oy + Y), p.y + s0 * (ox + X) + c0 * (oy + Y)]);
      for (const forme of formes) {
        const f = b.createFixture(forme, { density: kg / (air / (S * S)), friction: m.frottement, restitution: m.rebond });
        f.setUserData({ acteur: A, piece: p.id, i, k, n, lies, libre, matiere, cote: p.cote || 0 }); f.shouldCollide = filtre;
      }
      // une patte creuse très légère au bout d'un muscle fort rend le calcul nerveux : inertie plancher (un doigt de pâte autour de l'axe)
      const md = { mass: 0, center: V(0, 0), I: 0 }; b.getMassData(md);
      const Imin = kg * 0.02; if (md.I < Imin) { md.I = Imin; b.setMassData(md); }
      tous.push({ b, i, kg, monde });
      return b;
    };
    const ventouses = [];
    plan.pieces.forEach((p, i) => {
      const ma = ML.plan.masse(p); masse += ma.kg; kgs.push(ma.kg);
      const o = ML.objets[p.objet], it = o && o.interne && !p.forme && !p.rigide && !plan.liens.some((l) => l.coulisse != null && l.type === 'muscle' && (l.a === p.id || l.b === p.id)) ? o.interne : null;
      if (!it) {
        // une roulette, une pièce, une roue : un vrai disque ; une ventouse : elle colle au sol un moment
        const disque = o && o.roule && !p.forme && Math.abs(p.l - p.h) < 0.25 * Math.max(p.l, p.h) ? Math.min(p.l, p.h) / 2 : 0;
        A.corps.push(corps(p, i, 0, disque ? [[0, 0]] : ML.plan.contour(p), 0, 0, ma.kg, p.matiere, disque, false, {}));
        if (o && o.colle && !p.forme) ventouses.push({ i, j: null, t: 0, pause: 0, point: null });
        return;
      }
      const mi = p.miroir ? -1 : 1;
      const ms = it.morceaux.map((z) => {
        const ox = z.x * p.l * mi, oy = z.y * p.h; let poly = z.contour.map(([X, Y]) => [X * p.l * mi - ox, Y * p.h - oy]); if (mi < 0) poly.reverse();
        let x0 = 1e9, x1 = -1e9, a2 = 0; for (let k = 0, j = poly.length - 1; k < poly.length; j = k++) { a2 += poly[j][0] * poly[k][1] - poly[k][0] * poly[j][1]; x0 = Math.min(x0, poly[k][0]); x1 = Math.max(x1, poly[k][0]); }
        return { z, ox, oy, poly, rond: z.rond ? (x1 - x0) / 2 : 0, poids: z.poids != null ? z.poids : Math.abs(a2 / 2) };
      });
      const tot = ms.reduce((s, z) => s + z.poids, 0), no = {}; ms.forEach((z, k) => (no[z.z.id] = k));
      const lies = ms.map(() => ({})); for (const l of it.liens) { lies[no[l.a]][no[l.b]] = 1; lies[no[l.b]][no[l.a]] = 1; }
      // le principal garde le repère de la pièce (poses inchangées) : ses formes sont décalées dans ce repère
      const bs = ms.map((z, k) => corps(p, i, k, z.rond ? [k ? [0, 0] : [z.ox, z.oy]] : k ? z.poly : z.poly.map(([X, Y]) => [X + z.ox, Y + z.oy]), k ? z.ox : 0, k ? z.oy : 0, Math.max(0.0004, (ma.kg * z.poids) / tot), z.z.matiere || p.matiere, z.rond, !!z.z.libre, lies[k]));
      A.corps.push(bs[0]);
      meca.push({ p, i, it, mi, ms, bs, no, ref: ms.map((z, k) => (k ? V(0, 0) : V(ms[0].ox / S, ms[0].oy / S))) });
    });
    // ce qui est déjà l'un sur l'autre dans le dessin y reste (sinon les deux pièces se battent sans fin)
    for (let n = 0; n < tous.length; n++) deja.push({});
    for (let n = 0; n < tous.length; n++) for (let m = n + 1; m < tous.length; m++) if (tous[n].i !== tous[m].i && tous[n].monde && tous[m].monde && ML.plan.chevauche(tous[n].monde, tous[m].monde) > 0.12) deja[n][m] = deja[m][n] = 1;
    A.dejaDessus = (n, m) => !!deja[n][m];
    const procheDe = (i, X, Y) => { let best = A.corps[i], d = 1e18; for (const c of tous) if (c.i === i) { const w = c.b === A.corps[i] ? c.b.getWorldCenter() : c.b.getPosition(), e = (w.x - X) * (w.x - X) + (w.y - Y) * (w.y - Y); if (e < d) { d = e; best = c.b; } } return best; };
    A.procheDe = procheDe;
    const ressorts = fabriquerMeca(K, q, meca, A);
    A.masse = masse;
    // les liens
    const L = plan.liens.filter((l) => idx[l.a] != null && idx[l.b] != null).map((l) => {
      const piv = V((l.x + x) / S, (l.y + dy) / S), cou = l.coulisse != null, a = procheDe(idx[l.a], piv.x, piv.y), b = procheDe(idx[l.b], piv.x, piv.y);
      let min = l.min == null ? (cou ? -0.6 : -1.2) : l.min, max = l.max == null ? (cou ? 0.6 : 1.2) : l.max;
      const pa = plan.pieces[idx[l.a]], pb = plan.pieces[idx[l.b]];
      if (!cou && (pa.cote || 0) === (pb.cote || 0)) [min, max] = ML.plan.butees(pa, pb, l, min, max);
      const tourne = !cou && l.type !== 'muscle' && [pa, pb].some((z) => (ML.objets[z.objet] || {}).roule && !z.forme);   // l'axe d'une roue : libre
      const j = cou ? new K.PrismaticJoint({ enableLimit: true, lowerTranslation: min / S, upperTranslation: max / S, enableMotor: l.type !== 'libre' }, a, b, piv, V(cos(l.coulisse), sin(l.coulisse)))
        : new K.RevoluteJoint({ enableLimit: !tourne, lowerAngle: min, upperAngle: max, enableMotor: true }, a, b, piv);
      q.w.createJoint(j);
      const force = l.force == null ? masse * 0.6 : l.force;
      return { id: l.id, l, j, cou, tourne, min, max, demi: (max - min) / 2, force, F: cou ? (force * G) / S : (force / S) * (G / S), vmax: l.vitesse || (cou ? 7 : 6.5), muscle: l.type === 'muscle', ressort: l.type === 'ressort', bout: ar.sous[l.id].map((id) => idx[id]), c: null, touche: 0, sat: 0, charge: 0 };
    });
    const muscles = L.filter((l) => l.muscle);
    A.liens = L;

    // ——— les nerfs
    const N = { envers: 0, phase: 0, allure: 0, moment: 'souffle', tm: 0, reprises: 0, pench: 0, elan: 0, sol: 0 };
    let C = null, rep = null;
    const lireCommande = (c) => {
      C = c || { h: 0, liens: {} }; A.commande = c; const rf = C.reflexes || {}; rep = rf.reprise || null;
      for (const l of L) { const g = (C.liens && C.liens[l.id]) || {}; l.c = { repos: g.repos || 0, ampl: g.ampl || 0, phase: g.phase || 0, contact: g.contact || 0, pench: g.pench || 0, elan: g.elan || 0, pli: g.pli == null ? (g.repos || 0) : g.pli, dos: g.dos == null ? (g.repos || 0) : g.dos }; }
      N.vif = rf.vif || 0; N.retard = Math.max(0.02, rf.retard || 0.06); N.inerte = !c || !!opt.inerte;
    };
    lireCommande(commande);
    A.changer = (c) => { M.journal.push({ n: M.n, f: 'changer', a: A.numero, commande: c }); lireCommande(c); };
    const debout0 = Math.max(0.5, ML.plan.debout(plan)), cr = A.corps[racine], a0 = plan.pieces[racine].a || 0;
    const souffle0 = opt.souffle != null ? opt.souffle : rep ? rep.souffle : 0.7;
    const passer = (m) => { N.moment = m; N.tm = 0; };
    const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

    A._nerfs = () => {
      A.precedentes.set(poses); for (const id in A.internes) A.internesPrec[id].set(A.internes[id]);
      const th = tour(cr.getAngle() - a0), om = cr.getAngularVelocity(), k = Math.min(1, DT / N.retard);
      N.pench += (borne(th, -2.4, 2.4) - N.pench) * k; N.elan += (borne(om, -6, 6) - N.elan) * k;
      N.envers += ((Math.abs(th) > 1.75 ? 1 : 0) - N.envers) * Math.min(1, DT / 0.2);
      N.tm += DT;
      let tonus = 1, mel = 1;                                               // mel : de `pli` (0) à la marche (1)
      if (N.inerte) tonus = 0;
      else if (N.moment === 'souffle') { tonus = 0.06; mel = 0; if (N.tm > (N.reprises ? rep.souffle : souffle0)) passer(rep ? 'ramasse' : 'marche'); }
      else if (N.moment === 'ramasse') { tonus = 0.55; mel = 0; if (N.tm > rep.ramasse) passer('pousse'); }
      else if (N.moment === 'pousse') { mel = lisse(N.tm / rep.pousse); if (N.tm > rep.pousse) passer('marche'); }
      const marche = N.moment === 'marche';
      N.allure += ((marche ? 1 : 0) - N.allure) * Math.min(1, DT / 0.25);
      if (N.moment === 'souffle') N.phase = 0; else N.phase += TAU * C.h * DT * (marche ? 1 : 0);
      if (N.phase > TAU) N.phase -= TAU;
      if (rep && marche && !N.inerte) { if (E.tombe && !A.tenu) N.sol += DT; else N.sol = Math.max(0, N.sol - 2 * DT); if (N.sol > rep.patience) { N.sol = 0; N.reprises++; passer('souffle'); } }
      let eff = 0, sat = 0;
      for (const l of L) {
        const ang = (l.cou ? l.j.getJointTranslation() * S : l.j.getJointAngle()), c = l.c;
        if (l.muscle) {
          let t = 0; for (const i of l.bout) t = Math.max(t, touche[i]);
          l.touche += (t - l.touche) * 0.15;
          const f = N.phase + c.phase, on = sin(f + N.vif * sin(f));
          const w = c.repos + (c.dos - c.repos) * N.envers + N.allure * (c.ampl * on + c.contact * l.touche), eq = (c.pench * N.pench + c.elan * N.elan * 0.2) * l.demi;
          const cible = borne(c.pli + (w - c.pli) * mel + eq, l.min, l.max);
          l.cible = cible;
          const v = borne(13 * (cible - ang), -l.vmax, l.vmax), F = l.F * tonus;
          if (l.cou) { l.j.setMotorSpeed(v / S); l.j.setMaxMotorForce(F); } else { l.j.setMotorSpeed(v); l.j.setMaxMotorTorque(F); }
          const u = l.F > 0 ? Math.abs(l.cou ? l.j.getMotorForce(1 / DT) : l.j.getMotorTorque(1 / DT)) / l.F : 0;
          l.charge = u; eff += u; if (u > 0.92 && Math.abs(cible - ang) > 0.25 * l.demi) sat++;
        } else if (l.tourne) { l.j.setMotorSpeed(0); l.j.setMaxMotorTorque(masse * 0.001 * (G / S) / S);
        } else if (l.ressort) {                                             // ressort amorti, borné par sa force
          const v = borne(16 * -ang, -12, 12), F = l.F * Math.min(1, 0.12 + (Math.abs(ang) / (0.6 * l.demi)));
          if (l.cou) { l.j.setMotorSpeed(v / S); l.j.setMaxMotorForce(F); } else { l.j.setMotorSpeed(v); l.j.setMaxMotorTorque(F); }
        } else if (!l.cou) { l.j.setMotorSpeed(0); l.j.setMaxMotorTorque(masse * 0.004 * (G / S) / S); } // un peu de frottement dans l'axe
      }
      const m = muscles.length || 1; eff /= m; E.effort += (eff - E.effort) * 0.12; bloc += (sat / m - bloc) * 0.02;
      ressorts.pas();
      for (let i = 0; i < n; i++) touche[i] = 0;
      chargeT = 0; chargeG = 0; chargeCorps = 0; chargeRacine = 0;
    };

    // ——— ce qu'on mesure (mêmes comptes à l'entraînement et à l'écran)
    const touche = new Float64Array(n), touchait = new Uint8Array(n);
    let chargeT = 0, chargeG = 0, chargeCorps = 0, chargeRacine = 0, bloc = 0, corpsTouche = false;
    const E = (A.etat = { centre: [0, 0], hauteur: 1, penche: 0, appuis: [], effort: 0, bloque: 0, tombe: false, moment: 'souffle', vitesse: 0, air: 0, debout: 0, elan: 0, secousse: 0 });
    const m = (A.mesures = { duree: 0, distance: 0, franche: 0, marchee: 0, glissee: 0, fenetres: [], debout: 0, hauteur: 0, air: 0, vol: 0, volMax: 0, tronc: 0, rotation: 0, chutes: 0, releves: 0, endroit: 0, dresse: 0, effort: 0, choc: 0, hautMax: 0, tenueMax: 0 });
    A._touche = (u, v, X, Y, imp, glisse) => {
      touche[u.i] = 1; chargeT += imp;
      if (v.sol && ventouses.length) for (const s of ventouses) if (s.i === u.i) s.point = [X / S, Y / S];
      const part = borne((glisse - 1.5) / 5, 0, 1); chargeG += imp * part;
      if (plan.pieces[u.i].role === 'corps') chargeCorps += imp;
      if (u.i === racine) chargeRacine += imp;
      if (imp > pic) pic = imp;
      if (!M.leger) { E.appuis.push({ piece: u.piece, x: X, y: Y, charge: imp * S, glisse, sol: !!v.sol, objet: v.objet || null }); }
    };
    A._neuf = (i) => !touchait[i];
    let pic = 0, cx = null, cx0 = 0, tAir = 0, tDebout = 0, tTombe = 0, etaitTombe = true, thP = null, sommeH = 0, sommeE = 0, sommeT = 0, nT = 0, prochain = 2;
    const calcul = () => { // centre de masse
      let X = 0, Y = 0, VX = 0; for (const c of tous) { const p = c.b.getWorldCenter(); X += p.x * c.kg; Y += p.y * c.kg; VX += c.b.getLinearVelocity().x * c.kg; }
      E.centre[0] = (X / masse) * S; E.centre[1] = (Y / masse) * S; E.vitesse = (VX / masse) * S;
    };
    A._remise = () => {
      for (let i = 0; i < n; i++) { const p = A.corps[i].getPosition(); poses[3 * i] = p.x * S; poses[3 * i + 1] = p.y * S; poses[3 * i + 2] = A.corps[i].getAngle(); }
      ressorts.lire();
      for (let i = 0; i < n; i++) touchait[i] = touche0[i];
      if (!M.leger) E.appuis = []; pic = 0;
    };
    const touche0 = new Uint8Array(n);
    A._bilan = () => {
      for (let i = 0; i < n; i++) touche0[i] = touche[i];
      calcul();
      for (const s of ventouses) {                                          // colle un peu, puis lâche (A.plops compte les « plop » pour le son)
        const b = A.corps[s.i];
        if (s.j) { s.t += DT; const a = s.j.getAnchorB(), c = s.j.getTarget(); if (s.t > 0.8 || (a.x - c.x) * (a.x - c.x) + (a.y - c.y) * (a.y - c.y) > 0.012) { q.w.destroyJoint(s.j); s.j = null; s.pause = 0.45; A.plops++; } }
        else if ((s.pause -= DT) <= 0 && s.point) { s.j = q.w.createJoint(new K.MouseJoint({ maxForce: masse * (G / S) * 0.7, frequencyHz: 7, dampingRatio: 1 }, q.sol, b, Vec2(s.point[0], s.point[1]))); s.t = 0; }
        s.point = null;
      }
      const y = poses[3 * racine + 1], th = tour(poses[3 * racine + 2] - a0), porte = chargeT > 0;
      let bas = Infinity; const X = poses[3 * racine];
      for (const s of M.terrain.sol) if (X >= s.x0 && X <= s.x1) bas = s.y0 + ((s.y1 - s.y0) * (X - s.x0)) / (s.x1 - s.x0 || 1);
      if (bas === Infinity) bas = 0;
      E.hauteur = (y - bas) / debout0; E.penche = th; E.elan = A.corps[racine].getAngularVelocity(); E.secousse = pic * S; E.bloque = bloc; E.moment = N.moment;
      corpsTouche = chargeRacine > 0.25 * chargeT && chargeT > 0;
      const bien = !corpsTouche && porte && Math.abs(th) < 0.7 && E.hauteur > 0.6;
      E.tombe = (corpsTouche && !bien) || (porte && Math.abs(th) > 1.25);
      E.debout = bien ? (E.debout || 0) + DT : (tAir > 0 && tAir < 0.3 ? E.debout : 0);
      if (cx === null) { cx = cx0 = E.centre[0]; }
      const dx = E.centre[0] - cx; cx = E.centre[0];
      m.duree += DT; m.distance = cx - cx0;
      // ce que vaut un centimètre : plein si le corps est porté, à l'endroit et assez haut ; un quart s'il est vautré ou en train de rouler
      const vaut = plan.rampe ? 1 : 0.25 + (corpsTouche || Math.abs(th) > 1.1 ? 0 : 0.75 * borne((E.hauteur - 0.4) / 0.25, 0, 1));
      if (!porte) { tAir += DT; m.air += DT; if (tAir > m.volMax) m.volMax = tAir; if (tAir < 0.3) { m.franche += dx; m.marchee += dx * vaut; } else m.vol += dx; }
      else { tAir = 0; const g = chargeG / chargeT; m.franche += dx * (1 - g); m.marchee += dx * (1 - g) * vaut; m.glissee += Math.abs(dx) * g; sommeT += chargeCorps / chargeT; nT++; }
      E.air = tAir;
      if (bien) { m.debout += DT; tDebout += DT; if (tDebout > m.tenueMax) m.tenueMax = tDebout; if (tDebout > 0.8 && etaitTombe) { etaitTombe = false; m.releves++; } } else if (porte) tDebout = Math.max(0, tDebout - 3 * DT);
      if (Math.abs(th) < 1) { m.endroit += DT; if (!corpsTouche) m.dresse += DT * borne((E.hauteur - 0.42) / 0.45, 0, 1); }
      if (E.tombe) { tTombe += DT; if (tTombe > 0.12 && !etaitTombe) { etaitTombe = true; m.chutes++; } } else tTombe = 0;
      if (thP !== null) m.rotation += tour(th - thP); thP = th;
      sommeH += borne(E.hauteur, 0, 2.5); sommeE += E.effort; m.hauteur = (sommeH / m.duree) * DT; m.effort = (sommeE / m.duree) * DT; m.tronc = nT ? sommeT / nT : 1;
      if (E.hauteur > m.hautMax) m.hautMax = E.hauteur;
      if (pic * S > m.choc) m.choc = pic * S;
      if (m.duree + 1e-9 >= prochain) { m.fenetres.push(m.marchee); prochain += 2; }
      // humeur : lue dans la physique, pour les paupières
      H.fatigue = borne(H.fatigue + DT * (E.effort > 0.45 ? (E.effort - 0.45) * 0.16 : -0.05) , 0, 1);
      const danger = borne((Math.abs(th + E.elan * 0.35) - 0.55) / 0.7, 0, 1) * (E.tombe ? 0.2 : 1) * (E.hauteur > 0.55 ? 1 : 0.4);
      H.peur += (danger - H.peur) * (danger > H.peur ? 0.25 : 0.03);
      const jo = borne(E.vitesse / (debout0 * 1.2), 0, 1) * (E.tombe ? 0 : 1); H.joie += (jo - H.joie) * 0.01;
      H.effort = E.effort;
    };
    const H = { effort: 0, peur: 0, fatigue: 0, joie: 0 };
    A.humeur = () => H;
    A._nerfsEtat = () => ({ N: { ...N }, H: { ...H }, touche: Array.from(touche), t: L.map((l) => l.touche), eff: E.effort });
    A._nerfsMettre = (z) => { Object.assign(N, z.N); Object.assign(H, z.H); z.touche.forEach((v, i) => (touche[i] = v)); z.t.forEach((v, i) => (L[i].touche = v)); E.effort = z.eff; };
    A._remise(); A.precedentes.set(poses); for (const id in A.internes) A.internesPrec[id].set(A.internes[id]); calcul();
    return A;
  }
}, { travail: true });
