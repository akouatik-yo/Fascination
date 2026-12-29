/* Les maladroits — ml-obstacles.js : les obstacles du salon (physique seulement ; tourne aussi dans le travailleur).
 *  ML.parcours.meubles            catalogue { sorte:{ nom, phrase, l (encombrement cm), h, passage (compte comme obstacle à franchir) } }
 *  ML.parcours.decouverte()       → { v:1, nom, meubles:[{ id, sorte, x (bord gauche, cm), miroir?, a? }], depart, arrivee }        le salon d'origine
 *  ML.parcours.terrain(parcours)  → terrain pour ML.monde : { id:'salon', sol, objets, passages:[{ id, sorte, nom, x0, x1 }], arrivee }
 *  ML.parcours.approche(parcours, idMeuble, { avant=16, apres=26 }) → le même terrain, vu depuis juste avant ce passage (l'entraînement commence à x = 0)
 *  ML.parcours.essai(tache) → { avancer(nPas) → fini, resultat() }   une traversée entière sans image ; tache : { terrain, plan, commande, duree, patience }
 *  ML.parcours.classer(resultats) · ML.parcours.suivi(terrain) → s ; s.lire(acteur) à chaque pas (passages franchis, chutes, arrivée)
 *  ML.parcours.vent(objet, t) → 0..1 : la force du souffle à cet instant, la même pour toutes les copies du salon
 *
 *  Rien ici ne pousse vers l'avant ni ne relève : ressorts, frottements, poids, vent. Le tapis freine et soutient ce qui s'y enfonce, le vent repousse vers le départ.
 *  Chaque pièce mobile a sa ligne dans acteur.objets : { id, objet, x, y, a } (+ rompu pour le pont, souffle pour la porte). 1 unité planck = 5 cm. */
ML.brique('obstacles', function (ML) {
  'use strict';
  const S = 5, G = 120 / 5, borne = ML.borne, cos = ML.m.cos, sin = ML.m.sin, atan2 = ML.m.atan2;
  const fiche = (id, corps, objet, plus) => { const vue = Object.assign({ id, objet, x: 0, y: 0, a: 0 }, plus), e = { id, corps, vue, lire() { const p = corps.getPosition(); vue.x = p.x * S; vue.y = p.y * S; vue.a = corps.getAngle(); } }; e.lire(); return e; };
  const planche = (K, w, o, id, x, y, a, l, h, kg, matiere, frottement, groupe) => {
    const V = K.Vec2, m = ML.matieres[matiere], b = w.createBody({ type: 'dynamic', position: V(x / S, y / S), angle: a, angularDamping: 0.6, linearDamping: 0.05 });
    b.createFixture(new K.Box(l / 2 / S, h / 2 / S), { density: kg / (l * h / 25), friction: frottement == null ? m.frottement : frottement, restitution: 0, filterGroupIndex: groupe || 0 }).setUserData({ objet: id, matiere, cote: 0 });
    return b;
  };
  // ressort de pliure : ramène vers `repos`, avec une force qui croît avec l'écart, bornée
  const plier = (j, repos, k, base, max) => { const e = repos - j.getJointAngle(); j.setMotorSpeed(borne(9 * e, -5, 5)); j.setMaxMotorTorque(Math.min(max, base + k * Math.abs(e))); };
  const lignes = (K, b, pts, matiere, id, frottement, groupe) => {
    const V = K.Vec2, m = ML.matieres[matiere], p = pts.map(([x, y]) => V(x / S, y / S));
    for (let i = 0; i + 1 < p.length; i++) { const e = new K.Edge(p[i], p[i + 1]); if (i) e.setPrevVertex(p[i - 1]); if (i + 2 < p.length) e.setNextVertex(p[i + 2]); b.createFixture(e, { friction: frottement || m.frottement, restitution: 0, filterGroupIndex: groupe || 0 }).setUserData({ objet: id, matiere, cote: 0 }); }
  };
  const O = ML.obstacles;

  // ——— L'ENVELOPPE : quatre pans de papier, un pli. Son bord gauche est tenu par le parquet, l'autre glisse. Sous une charge, elle s'aplatit ; après, elle se regonfle.
  O.enveloppe = { creer(K, q, ob) {
    const V = K.Vec2, w = q.w, L = ob.l / 4, a = ob.pente, e = 0.34, r = [], angles = [a + 0.10, a - 0.10, -a + 0.10, -a - 0.10], kg = 0.007;
    let x = ob.x, y = ob.y + e / 2; const b = [], pts = [[x, y]];
    angles.forEach((t, i) => { const cx = x + cos(t) * L / 2, cy = y + sin(t) * L / 2; b.push(planche(K, w, ob, ob.id, cx, cy, t, L, e, kg, 'carton', 0.75)); x += cos(t) * L; y += sin(t) * L; pts.push([x, y]); r.push(fiche(ob.id + ':' + i, b[i], ob)); });
    const pied = ob.miroir ? 3 : 0, bout = ob.miroir ? 4 : 0;
    w.createJoint(new K.RevoluteJoint({ collideConnected: true }, q.sol, b[pied], V(pts[bout][0] / S, pts[bout][1] / S)));
    const J = [0, 1, 2].map((i) => { const j = new K.RevoluteJoint({ enableMotor: true }, b[i], b[i + 1], V(pts[i + 1][0] / S, pts[i + 1][1] / S)); w.createJoint(j); return j; });
    const F = ob.raideur;
    r[0].pas = () => { plier(J[0], 0, 1.6 * F, 0.1 * F, 2 * F); plier(J[1], 0, F, 0.2 * F, 0.8 * F); plier(J[2], 0, 1.6 * F, 0.1 * F, 2 * F); };
    return r;
  } };
  // ——— LE CRAYON : il roule, et ne s'arrête que s'il en a envie.
  O.crayon = { creer(K, q, ob) {
    const b = q.w.createBody({ type: 'dynamic', position: K.Vec2((ob.x + ob.l / 2) / S, (ob.y + ob.l / 2) / S), angularDamping: 0.55, linearDamping: 0.05 }), r = ob.l / 2 / S;
    b.createFixture(new K.Circle(r), { density: 0.02 / (Math.PI * r * r), friction: 0.6, restitution: 0.05 }).setUserData({ objet: ob.id, matiere: 'bois', cote: 0 });
    return fiche(ob.id, b, ob);
  } };
  // ——— LA RÈGLE : posée sur une gomme, elle penche du côté de celui qui arrive, et bascule quand on dépasse le milieu.
  O.regle = { creer(K, q, ob) {
    const V = K.Vec2, m = ob.miroir ? -1 : 1, h = 0.42, py = ob.y + ob.h, cx = ob.x + ob.l / 2, dec = 0.7 * m, bras = ob.l / 2 - dec * m * -1, a = m * Math.min(0.5, (ob.h - 0.05) / bras);
    const g = q.w.createBody({ type: 'static', position: V((cx + dec) / S, ob.y / S) }), H = ob.h - h / 2 - 0.02;
    g.createFixture(new K.Polygon([V(-1.3 / S, 0), V(1.3 / S, 0), V(0.8 / S, H / S), V(-0.8 / S, H / S)]), { friction: 1, filterGroupIndex: -7 }).setUserData({ objet: ob.id, matiere: 'gomme', cote: 0 });
    const b = planche(K, q.w, ob, ob.id, cx + dec - cos(a) * dec, py - sin(a) * dec, a, ob.l, h, ob.kg || 0.045, 'bois', 0.62, -7);
    q.w.createJoint(new K.RevoluteJoint({ enableMotor: true, maxMotorTorque: 0.02, motorSpeed: 0 }, g, b, V((cx + dec) / S, py / S)));
    return [fiche(ob.id, b, ob), { id: ob.id + ':gomme', corps: g, vue: { id: ob.id + ':gomme', objet: ob, x: cx + dec, y: ob.y, a: 0, h: H }, lire() {} }];
  } };
  // ——— LE TAPIS : son bord est dans le sol ; ses poils freinent et portent un peu ce qui s'y enfonce (rien d'autre).
  O.tapis = { creer(K, q, ob) {
    const x0 = ob.x / S, x1 = (ob.x + ob.l) / S, haut = (ob.y + ob.h + ob.poil) / S, prof = ob.poil / S, V = K.Vec2, vue = { id: ob.id, objet: ob, x: ob.x, y: ob.y, a: 0 };
    return { id: ob.id, corps: null, vue, lire() {}, pas() {
      for (const A of q.acteurs) for (const { b } of A.tous || A.corps.map((b) => ({ b }))) {
        const p = b.getPosition(); if (p.x < x0 - 0.4 || p.x > x1 + 0.4 || p.y > haut + 0.9) continue;
        for (let f = b.getFixtureList(); f; f = f.getNext()) {
          const s = f.getShape(), n = s.m_count || s.m_vertices.length; let bas = 1e9, g = 1e9, d = -1e9;
          for (let i = 0; i < n; i++) { const v = b.getWorldPoint(s.m_vertices[i]); if (v.y < bas) bas = v.y; if (v.y < haut) { if (v.x < g) g = v.x; if (v.x > d) d = v.x; } }
          const e = Math.min(prof, haut - bas); if (!(e > 0) || d < x0 || g > x1) continue;
          const k = e / prof, large = 0.15 + Math.max(0, d - g), P = V(borne((g + d) / 2, x0, x1), Math.max(bas, haut - prof)), v = b.getLinearVelocityFromWorldPoint(P);
          b.applyForce(V(borne(-ob.frein * k * v.x, -ob.frein, ob.frein), ob.porte * k * k * large - borne(ob.frein * 0.25 * k * v.y, -ob.frein * 0.3, ob.frein * 0.3)), P, false);
        }
      }
    } };
  } };
  // ——— LA CUILLÈRE : une cuvette de métal. On y descend tout seul ; en sortir est une autre histoire.
  const galbe = [[0, 0], [0.9, 0.42], [2, 1.02], [2.9, 1.12], [3.9, 0.78], [5.2, 0.42], [6.9, 0.26], [8.6, 0.36], [10.2, 0.76], [11.7, 1.36], [13, 1.86], [14.2, 2.06], [16, 1.96], [19, 1.42], [22, 0.72], [24.4, 0.12], [24.8, 0]];
  
  O.cuillere = { creer(K, q, ob) {
    const b = q.w.createBody({ type: 'static', position: K.Vec2(ob.x / S, ob.y / S) }), k = ob.l / 24.8, p = galbe.map(([x, y]) => [x * k, y * k]);
    lignes(K, b, ob.miroir ? p.map(([x, y]) => [ob.l - x, y]).reverse() : p, 'metal', ob.id, 0.62);
    return { id: ob.id, corps: b, vue: { id: ob.id, objet: ob, x: ob.x, y: ob.y, a: 0 }, lire() {} };
  } };
  // ——— LE PONT DE CARTES : deux boîtes d'allumettes, quatre cartes. Il plie sous chacun ; si la charge s'attarde au milieu, l'agrafe du milieu lâche et le pont devient un fossé en V.
  O.cartes = { creer(K, q, ob) {
    const V = K.Vec2, w = q.w, bl = ob.boite, h = ob.h, rl = ob.rampe, x0 = ob.x, vide = ob.l - 2 * (bl + rl), xa = x0 + rl + bl, xb = xa + vide, y = ob.y, r = [];
    const s = w.createBody({ type: 'static', position: V(0, y / S) });
    lignes(K, s, [[x0, 0], [x0 + rl, h], [xa, h], [xa, 0]], 'carton', ob.id, 0.7, -8); lignes(K, s, [[xb, 0], [xb, h], [xb + bl, h], [ob.x + ob.l, 0]], 'carton', ob.id, 0.7, -8);
    r.push({ id: ob.id, corps: s, vue: { id: ob.id, objet: ob, x: x0, y, a: 0, rompu: 0 }, lire() {} });
    const L = vide / 4, e = 0.24, yc = y + h - e / 2, b = [];
    for (let i = 0; i < 4; i++) { b.push(planche(K, w, ob, ob.id, xa + L * (i + 0.5), yc, 0, L - 0.04, e, 0.012, 'carton', 0.7, -8)); r.push(fiche(ob.id + ':' + i, b[i], ob)); }
    const lien = (A, B, x) => { const j = new K.RevoluteJoint({ enableMotor: true, collideConnected: A === q.sol || B === q.sol }, A, B, V(x / S, yc / S)); w.createJoint(j); return j; };
    const J = [lien(q.sol, b[0], xa), lien(b[0], b[1], xa + L), lien(b[1], b[2], xa + 2 * L), lien(b[2], b[3], xa + 3 * L), lien(b[3], q.sol, xb)], R = ob.raideur, D = 1 / 120; let peine = 0, use = 0;
    r[0].pas = () => {
      const f = J[2] ? 1 - 0.55 * use : 0.05;                                      // le carton marqué est moins raide
      plier(J[0], 0, 1.5 * R * f, 0.3 * R * f, 1.6 * R * f); plier(J[1], 0, 2 * R, 0.5 * R, 2.5 * R); plier(J[3], 0, 2 * R, 0.5 * R, 2.5 * R); plier(J[4], 0, 1.5 * R * f, 0.3 * R * f, 1.6 * R * f);
      if (!J[2]) return;
      plier(J[2], 0, 2 * R * f, 0.4 * R * f, 2 * R * f);
      const F = J[2].getReactionForce(1 / D), T = Math.sqrt(F.x * F.x + F.y * F.y); peine += (T - peine) * 0.05; use = Math.min(1, use + D * Math.max(0, peine / ob.tient - 0.55) * 0.9);
      const p = b[1].getWorldPoint(V(L / 2 / S, 0)), g = b[2].getWorldPoint(V(-L / 2 / S, 0));
      if (use >= 1 || peine > ob.tient * 1.6 || Math.abs(p.x - g.x) + Math.abs(p.y - g.y) > 0.12) { w.destroyJoint(J[2]); J[2] = null; r[0].vue.rompu = 1; }
      r[0].vue.use = use; r[0].vue.peine = peine;
    };
    return r;
  } };
  // ——— LES DOMINOS (l'inédit) : une rangée debout, comme une palissade. On ne la contourne pas : il faut lui tomber dessus. Couchés les uns sur les autres, ils font un chemin.
  O.dominos = { creer(K, q, ob) {
    const n = ob.nombre, r = [], pas = (ob.l - ob.h - ob.ep) / (n - 1);
    for (let i = 0; i < n; i++) r.push(fiche(ob.id + ':' + i, planche(K, q.w, ob, ob.id, ob.x + ob.ep / 2 + (ob.miroir ? ob.h : 0) + i * pas, ob.y + ob.h / 2, 0, ob.ep, ob.h, ob.kg, 'nacre', 0.5), ob));
    return r;
  } };
  // ——— LE COURANT D'AIR : il passe sous la porte, au ras du sol, et repousse d'autant plus qu'on lui offre de surface.
  const vent = (ob, t) => { const u = (t + ob.retard) % ob.periode, d = ob.dure; if (u > d) return 0; const m = u < 0.6 ? u / 0.6 : u > d - 0.9 ? (d - u) / 0.9 : 1, s = m * m * (3 - 2 * m); return s * (0.86 + 0.14 * sin(u * 7.1)); };
  O.courant = { creer(K, q, ob) {
    const V = K.Vec2, vue = { id: ob.id, objet: ob, x: ob.x, y: ob.y, a: 0, souffle: 0 }, x0 = ob.x / S, x1 = (ob.x + ob.l) / S, y0 = ob.y / S, sens = ob.miroir ? 1 : -1;
    const souffler = (b, prof, k) => {
      const p = b.getPosition(); if (p.x < x0 || p.x > x1) return; let bas = 1e9, haut = -1e9;
      for (let f = b.getFixtureList(); f; f = f.getNext()) { const s = f.getShape(); if (s.m_type === 'circle') { bas = Math.min(bas, p.y - s.m_radius); haut = Math.max(haut, p.y + s.m_radius); } else for (const z of s.m_vertices) { const v = b.getWorldPoint(z); if (v.y < bas) bas = v.y; if (v.y > haut) haut = v.y; } }
      const y = (bas + haut) / 2 - y0, u = k * ob.vitesse / S * (1.15 - 0.5 * borne(y * S / 7, 0, 1)), bord = borne(Math.min(p.x - x0, x1 - p.x) / 0.6, 0, 1), d = u * bord + b.getLinearVelocity().x * -sens; if (d <= 0) return;
      b.applyForceToCenter(V(sens * ob.densite * (haut - bas) * prof / S * d * d, 0), false);
    };
    return { id: ob.id, corps: null, vue, lire() {}, pas(dt, t) {
      const k = (vue.souffle = vent(ob, t)); if (k <= 0) return;
      for (const A of q.acteurs) for (const { b, i } of A.tous || A.corps.map((b, i) => ({ b, i }))) souffler(b, A.plan.pieces[i].prof || 1, k);
      for (const o of q.objets) if (o.corps && o.corps.isDynamic() && o.vue.objet.sorte !== 'regle' && o.vue.objet.sorte !== 'cartes') souffler(o.corps, 1.5, k);
    } };
  } };
  // ——— LE BOUTON DE NACRE, dans sa rainure.
  O.bouton = { creer(K, q, ob) {
    const r = ob.l / 2 / S, b = q.w.createBody({ type: 'dynamic', position: K.Vec2((ob.x + ob.l / 2) / S, (ob.y + ob.l / 2) / S), angularDamping: 0.9, linearDamping: 0.1 });
    b.createFixture(new K.Circle(r), { density: 0.014 / (Math.PI * r * r), friction: 0.5, restitution: 0.2 }).setUserData({ objet: ob.id, matiere: 'nacre', cote: 0 });
    return fiche(ob.id, b, ob);
  } };
  // ——— les supports : de simples choses posées, fixes ; `cale` est un coin de carton (rampe)
  O.support = { creer(K, q, ob) {
    const V = K.Vec2, b = q.w.createBody({ type: 'static', position: V((ob.x + ob.l / 2) / S, ob.y / S), angle: 0 }), l = ob.l / 2 / S, h = ob.h / S, c = 0.12;
    const p = ob.modele === 'cale' ? (ob.miroir ? [V(-l, h), V(-l, 0), V(l, 0)] : [V(-l, 0), V(l, 0), V(l, h)]) : [V(-l, 0), V(l, 0), V(l, h - c), V(l - c, h), V(-l + c, h), V(-l, h - c)];
    b.createFixture(new K.Polygon(p), { friction: ML.matieres[ob.matiere].frottement, restitution: 0 }).setUserData({ objet: ob.id, matiere: ob.matiere, cote: 0 });
    return { id: ob.id, corps: b, vue: { id: ob.id, objet: ob, x: ob.x + ob.l / 2, y: ob.y, a: 0 }, lire() {} };
  } };

  // ————————————————————————————————————————————————————————————————— le salon
  const P = (ML.parcours = {});
  P.vent = vent; P.galbe = galbe;
  P.meubles = {
    enveloppe: { nom: 'L’enveloppe', phrase: 'Une rampe qui s’affaisse sous le poids, puis se regonfle.', l: 24, h: 3.4, passage: 1, reglage: { pente: 0.25, raideur: 1.8 } },
    crayon: { nom: 'Le crayon', phrase: 'Il roule. C’est son seul métier.', l: 0.9, h: 0.9, passage: 1, reglage: {} },
    cuillere: { nom: 'La cuillère', phrase: 'On y descend tout seul. Pour en sortir, il faut une idée.', l: 24.8, h: 2.06, passage: 1, reglage: {} },
    regle: { nom: 'La règle', phrase: 'En équilibre sur une gomme : au milieu, elle change d’avis.', l: 26, h: 2, passage: 1, reglage: {} },
    tapis: { nom: 'Le tapis', phrase: 'Un bord qui accroche, puis une forêt de laine.', l: 46, h: 0.4, passage: 1, reglage: { poil: 0.7, frein: 0.16, porte: 1.4 } },
    cartes: { nom: 'Le pont de cartes', phrase: 'Il plie. Si l’on s’attarde au milieu, il cède.', l: 50, h: 2.3, passage: 1, reglage: { boite: 6, rampe: 9.5, raideur: 0.6, tient: 6.2 } },
    dominos: { nom: 'Les dominos', phrase: 'Une palissade. Il faut lui tomber dessus.', l: 21, h: 4.4, passage: 1, reglage: { nombre: 6, ep: 0.9, kg: 0.022 } },
    courant: { nom: 'Le courant d’air', phrase: 'Un souffle sous la porte, puis plus rien, puis un souffle.', l: 30, h: 7, passage: 1, reglage: { periode: 7, dure: 2.8, retard: 0, vitesse: 60, densite: 0.02 } },
    bouton: { nom: 'Le bouton de nacre', phrase: 'Il attend dans sa rainure.', l: 3, h: 3, reglage: {} },
    livre: { nom: 'Un livre', phrase: 'Posé à plat, une marche.', l: 14, h: 1.6, reglage: { modele: 'livre', matiere: 'carton' }, support: 1 },
    boite: { nom: 'Une boîte d’allumettes', phrase: 'Une petite marche.', l: 6, h: 1.4, reglage: { modele: 'boite', matiere: 'carton' }, support: 1 },
    cale: { nom: 'Une cale de carton', phrase: 'Une pente toute simple, pour aider à monter.', l: 9, h: 1.6, reglage: { modele: 'cale', matiere: 'carton' }, support: 1 },
  };
  P.decouverte = () => ({ v: 1, nom: 'Le salon', depart: 0, arrivee: 350, meubles: [['enveloppe', 26], ['crayon', 62], ['cuillere', 74], ['regle', 112], ['tapis', 150], ['cartes', 206], ['dominos', 267], ['courant', 302]].map(([sorte, x]) => ({ id: sorte, sorte, x })) });
  P.terrain = (pa) => {
    const sol = [], objets = [], tapis = pa.meubles.filter((m) => m.sorte === 'tapis').map((m) => ({ x0: m.x, x1: m.x + (m.l || P.meubles.tapis.l), h: P.meubles.tapis.h })).sort((a, b) => a.x0 - b.x0);
    let x = -80; const seg = (x1, y0, y1, matiere) => { if (x1 > x + 1e-6) { sol.push({ x0: x, x1, y0, y1, matiere }); x = x1; } }, fin = pa.arrivee == null ? 1e9 : pa.arrivee, large = 1.45, creux = 0.5;
    for (const t of tapis) { if (t.x0 < x) continue; seg(t.x0, 0, 0, 'bois'); seg(t.x0 + 0.5, 0, t.h, 'tapis'); seg(t.x1 - 0.5, t.h, t.h, 'tapis'); seg(t.x1, t.h, 0, 'tapis'); }
    if (fin < 1e8) { seg(fin - large, 0, 0, 'bois'); seg(fin - 0.35, 0, -creux, 'bois'); seg(fin + 0.35, -creux, -creux, 'bois'); seg(fin + large, -creux, 0, 'bois'); }
    seg(Math.max(x, fin < 1e8 ? fin : 0) + 120, 0, 0, 'bois');
    const haut = (a, b) => { let y = 0; for (const t of tapis) if (b > t.x0 && a < t.x1) y = t.h; return y; }, passages = [];
    for (const m of pa.meubles) {
      const c = P.meubles[m.sorte]; if (!c || m.sorte === 'bouton') continue; const l = m.l || c.l;
      let y = m.sorte === 'tapis' || m.sorte === 'courant' ? 0 : haut(m.x, m.x + l);
      // un support ou un objet léger posé sur un support : on monte d'un étage
      if (m.y) y = m.y;
      objets.push(Object.assign({ id: m.id, objet: m.sorte, sorte: c.support ? 'support' : m.sorte, x: m.x, y, l, h: m.h || c.h, matiere: 'carton' }, c.reglage, m.reglage, m.miroir ? { miroir: 1 } : {}));
      if (c.passage) passages.push({ id: m.id, sorte: m.sorte, nom: c.nom, x0: m.x, x1: m.x + l });
    }
    passages.sort((a, b) => a.x1 - b.x1);
    if (fin < 1e8) { const c = P.meubles.bouton; objets.push({ id: 'bouton', objet: 'bouton', sorte: 'bouton', x: fin - c.l / 2, y: -0.36, l: c.l, h: c.h, matiere: 'nacre' }); }
    return { v: 1, id: 'salon', nom: pa.nom || 'Le salon', sol, objets, passages, arrivee: fin, depart: pa.depart || 0 };
  };
  const deplacer = (t, d) => { t = ML.copie(t); for (const s of t.sol) { s.x0 += d; s.x1 += d; } for (const o of t.objets) o.x += d; for (const p of t.passages) { p.x0 += d; p.x1 += d; } t.arrivee += d; t.decale = (t.decale || 0) - d; return t; };
  P.approche = (pa, id, o) => {
    o = o || {}; const T = P.terrain(pa), p = T.passages.find((q) => q.id === id); if (!p) return T;
    const a = p.x0 - (o.avant == null ? 16 : o.avant), b = p.x1 + (o.apres == null ? 30 : o.apres), g = T.objets.filter((q) => q.x < b && q.x + q.l > a - 6);
    const r = deplacer(Object.assign({}, T, { objets: g, passages: T.passages.filter((q) => g.some((z) => z.id === q.id)) }), -a); r.id = 'approche'; r.passage = id; r.but = p.x1 - a + (o.but == null ? 14 : o.but); return r;
  };
  // le suivi d'une course : ce qu'on compte est lu dans la physique, le même compte à l'entraînement et à l'écran
  P.suivi = (T) => {
    const s = { t: 0, x: 0, loin: 0, dernier: -1, franchis: [], entrees: {}, arrive: null, atteint: null, bloque: 0, chutes: 0 }; let xm = -1e9, tm = 0;
    s.lire = (A) => {
      s.t += ML.pasFixe; const x = (s.x = A.etat.centre[0]); if (x > s.loin) s.loin = x;
      if (x > xm + 1) { xm = x; tm = s.t; } s.bloque = s.t - tm;
      for (const p of T.passages) { if (s.entrees[p.id] == null && x > p.x0 - 3) s.entrees[p.id] = s.t; if (x > p.x1 + 1.5 && !s.franchis.some((f) => f.id === p.id)) { s.franchis.push({ id: p.id, nom: p.nom, t: s.t, x1: p.x1 }); } }
      s.chutes = A.mesures.chutes;
      if (T.but != null && s.atteint == null && x > T.but) s.atteint = s.t; const d = A.boutonTouche; if (s.arrive == null && T.arrivee < 1e8 && (d || x > T.arrivee - 1)) s.arrive = s.t;
      return s;
    };
    // le bouton touché : un contact entre une pièce et lui (lu une fois par pas dans le monde de l'acteur)
    s.bouton = (A) => { if (A.boutonTouche || T.arrivee - A.etat.centre[0] > 14) return; const o = A.piste.objets.find((q) => q.id === 'bouton'); if (!o) return; for (let c = o.corps.getContactList(); c; c = c.next) if (c.contact.isTouching() && c.other.getFixtureList() && c.other.getFixtureList().getUserData().acteur) { A.boutonTouche = true; return; } };
    s.resume = () => { const f = s.franchis[s.franchis.length - 1]; return { arrive: s.arrive, atteint: s.atteint, franchis: s.franchis.slice(), nombre: s.franchis.length, au: f ? s.loin - f.x1 : s.loin, loin: s.loin, x: s.x, chutes: s.chutes, bloque: s.bloque, duree: s.t }; };
    return s;
  };
  P.classer = (l) => l.map((r, i) => ({ r, i, t: r.arrive != null ? r.arrive : r.atteint != null ? r.atteint : 1e9 })).sort((a, b) => a.t < 1e9 || b.t < 1e9 ? a.t - b.t : b.r.nombre - a.r.nombre || b.r.au - a.r.au).map((z) => z.i);
  // la note d'une traversée : un point par centimètre gagné, jusqu'au bout du terrain, puis un petit avantage à celle qui arrive tôt. Tomber n'est pas puni : seul compte d'avancer.
  P.noter = (r, T, duree) => { const but = Math.min(T.arrivee, T.but == null ? 1e9 : T.but), fin = r.arrive != null ? r.arrive : r.atteint; const a = Math.min(r.loin, but); return Math.round(1e4 * (a + (fin != null ? 20 + 80 * Math.max(0, 1 - fin / duree) : 0) + 2 * Math.min(4, a / Math.max(4, r.duree)))) / 1e4; };
  // ML.essai sait reconnaître un terrain du salon (il a des `passages`) : la lignée et le travailleur s'entraînent alors sur la vraie traversée
  let essaiSimple = ML.essai;
  Object.defineProperty(ML, 'essai', { configurable: true, set(f) { essaiSimple = f; }, get() { return (t) => {
    if (!t.terrain || !t.terrain.passages) return essaiSimple(t);
    const e = P.essai(t), R = (x) => Math.round(x * 1e4) / 1e4;
    return { avancer: e.avancer, resultat() { const r = e.resultat(), m = r.mesures, mm = {}; m.masse = e.acteur.masse; for (const c in m) mm[c] = Array.isArray(m[c]) ? m[c].map(R) : R(m[c]); const n = P.noter(r, t.terrain, t.duree || 120); mm.salon = { nombre: r.nombre, au: R(r.au), loin: R(r.loin), arrive: r.arrive, atteint: r.atteint, chutes: r.chutes, duree: R(r.duree) }; return { note: n, details: { avance: R(r.loin), debout: 0, retrait: 0 }, mesures: mm }; } };
  }; } });
  P.essai = (t) => {
    const M = ML.monde(t.terrain, t.graine || 1, { leger: true }), A = M.poser(t.plan, t.commande, t.terrain.depart || 0), s = P.suivi(t.terrain), N = Math.round((t.duree || 120) / ML.pasFixe), pa = t.patience || 12; let k = 0, fini = false; 
    return { monde: M, acteur: A, suivi: s, avancer(n) { while (n-- > 0 && !fini) { M.pas(); k++; s.bouton(A); s.lire(A); if (k >= N || s.arrive != null || s.atteint != null || s.bloque > pa) fini = true; } return fini; }, resultat: () => Object.assign(s.resume(), { mesures: A.mesures }) };
  };
}, { travail: true });
