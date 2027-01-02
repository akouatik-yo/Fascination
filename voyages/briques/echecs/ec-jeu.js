/* echecs · le jeu posé sur la table : JX.jeu('echecs'). Les règles vont d'abord (chess.js, ec-dames.js), les images suivent ;
   tout état visible peut être rebâti d'un coup depuis la liste des coups (reprendre, revenir, s'endormir en plein geste). */
(function (r) {
  'use strict';
  const EC = r.EC = r.EC || {}, JX = r.JX, TAU = Math.PI * 2, PI = Math.PI;
  const NIVEAUX = { echecs: ['personne : à deux', 'à moitié endormi', 'qui bâille encore', 'bien réveillé', 'au troisième café'], dames: ['personne : à deux', 'à moitié endormi', 'bien réveillé', 'au troisième café'] };
  const CAMP = { 1: 'le Réveil', '-1': 'le Sommeil' };
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), mele = (a, b, k) => a + (b - a) * k, doux = (k) => k * k * (3 - 2 * k), arc = (k) => 4 * k * (1 - k);
  const cx = (i) => ((i >> 3) - 3.5) * .08, cz = (i) => ((i % 8) - 3.5) * .08, deAlg = (s) => s.charCodeAt(0) - 97 + 8 * (+s[1] - 1);
  let S = null, T = null, J = null, M = null;

  /* ───────── les sons ───────── */
  const son = {
    note: (f, d, v, f2, forme, retard) => JX.son.note({ f, d, v, f2, forme, retard }),
    bruit: (f, d, v, q, type, f2, retard) => JX.son.bruit({ f, d, v, q, type, f2, retard }),
    pas: (k) => son.bruit(900 + Math.random() * 400, .06, k || .12, 2),
    porcelaine: () => { son.note(2100, .18, .05); son.note(3170, .12, .03, null, null, .03); },
    ressort: () => { son.note(160, .35, .14, 620, 'triangle'); son.bruit(2400, .05, .12, 3); },
    bee: () => { for (let i = 0; i < 6; i++) son.note(330 - i * 4, .07, .07, 310, 'sawtooth', i * .055); },
    coq: () => { [[520, 660, 0, .12], [700, 880, .14, .12], [990, 620, .28, .42]].forEach(([f, f2, t, d]) => son.note(f, d, .07, f2, 'sawtooth', t)); },
    reveil: () => { for (let i = 0; i < 14; i++) son.note(i % 2 ? 2350 : 1980, .07, .05, null, 'square', i * .045); },
    vapeur: () => JX.son.bruit({ f: 3200, d: .7, v: .06, q: .7, type: 'highpass', attaque: .15 }),
    baille: (k) => { son.note(260 * (k || 1), .35, .08, 390 * (k || 1), 'triangle'); son.note(390 * (k || 1), .7, .08, 150 * (k || 1), 'triangle', .33); },
    sursaut: () => { son.note(240, .16, .12, 760, 'triangle'); son.note(610, .22, .07, 420, 'triangle', .22); },
    nouk: (camp, m) => { const f = camp > 0 ? 520 : 350; if (m === 'hop') son.note(f, .13, .09, f * 1.6); else if (m === 'oh') { son.note(f * 1.3, .22, .08, f * .8); } else if (m === 'hein') { son.note(f, .12, .07); son.note(f * 1.35, .18, .07, f * 1.5, null, .13); } else { son.note(f * 1.1, .09, .05); son.note(f * 1.25, .14, .05, f, null, .1); } },
    doux: () => son.note(880, .25, .05, 990),
    tiroir: () => { son.bruit(500, .4, .18, .8, 'bandpass', 900); son.note(110, .15, .16, 80, null, .38); }
  };

  /* ───────── les animations ───────── */
  /* « petit » : un clignement, un frisson — rien qui empêche de faire autre chose */
  const anim = (d, f, delai = 0, petit = false) => new Promise((ok) => { S.anims.push({ t: -delai, d, f, ok, petit }); J.demander(); });
  const finirTout = () => { let g = 0; while (S.anims.length && g++ < 20) { const L = S.anims.splice(0); for (const a of L) { a.f(1); a.ok(); } } S.bulles.length = 0; S.ondes.length = 0; };

  /* ───────── les pièces visibles ───────── */
  const piece = (m, camp, x, z, y = 0) => { const yaw = EC.modele(m).regard && camp < 0 ? PI : 0; const e = { temp: (S.nes++ * 5 + (camp > 0 ? 0 : 2)) % 4, cligne: 0, perdu: false, fier: false, peur: false, m, camp, x, y, z, yaw, yaw0: yaw, rx: 0, rz: 0, sy: 1, k: 1, py: 0, prz: 0, pry: 0, pk: 1, case: -1, pris: false }; S.pieces.push(e); return e; };
  const oter = (e) => { const i = S.pieces.indexOf(e); if (i >= 0) S.pieces.splice(i, 1); };
  const droite = (e) => { e.fier = false; e.rx = e.rz = e.py = e.prz = e.pry = 0; e.sy = e.k = e.pk = 1; e.yaw = e.yaw0; };
  /* la place d'un pris, au bord : le Réveil à gauche, le Sommeil à droite, par huit */
  const assise = (th) => Math.abs(Math.sin(th === undefined ? S.th : th)) > .7;
  const auBord = (camp, n, th) => { const bord = .392 + (n >> 3) * .072, long = -.29 + (n % 8) * .083 + (n >> 3) * .02; return assise(th) ? { x: -camp * long, z: camp * bord, y: -EC.EP } : { x: -camp * bord, z: long, y: -EC.EP }; };
  /* le repère qui tourne : d'un point de la table (objet) à un point du dessus */
  const versDessus = (x, y, z) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), -S.th);
  const endormie = (e, n) => { droite(e); if (e.m === 'W' || e.m === 'S') { e.yaw = e.yaw0; e.sy = .9; return; } if (e.camp > 0) { e.rz = (n % 2 ? .2 : -.2); e.rx = .1; e.sy = .94; e.yaw = e.yaw0 + ((n * 7) % 5 - 2) * .2; } else { e.yaw = e.yaw0 + PI; e.rz = -.16; e.sy = .9; } };

  /* ───────── la partie ───────── */
  const E = () => S.mode === 'echecs';
  const histo = () => (E() ? S.e : S.d);
  const trait = () => (E() ? (S.chess.turn() === 'w' ? 1 : -1) : S.dames.trait);
  const machine = () => (E() ? S.advE : S.advD);
  const aLaMain = () => !machine() || trait() === S.camp;
  function fin() {
    if (!E()) { const v = EC.dames.fin(S.dames, S.cles); return v === null ? null : { v, txt: v ? `${CAMP[v]} gagne` : 'tout le monde somnole : partie nulle' }; }
    const c = S.chess; if (!c.isGameOver()) return null;
    if (c.isCheckmate()) { const v = -trait(); return { v, txt: v > 0 ? 'mat : tout sonne, le Réveil gagne' : 'mat : le camp du Réveil s’assoupit' }; }
    return { v: 0, txt: c.isStalemate() ? 'pat : plus personne ne peut bouger' : c.isThreefoldRepetition() ? 'trois fois pareil : on s’arrête là' : c.isInsufficientMaterial() ? 'plus assez de monde pour gagner' : 'cinquante coups sans rien : nulle' };
  }
  function debut() {
    S.pieces = []; S.nes = 0; S.cases = new Array(64).fill(null); S.nbPris = { 1: 0, '-1': 0 }; S.dernier = null;
    const poser = (i, m, camp) => { const e = piece(m, camp, cx(i), cz(i)); e.case = i; S.cases[i] = e; return e; };
    if (E()) { S.chess = new r.ECChess.Chess(); for (let i = 0; i < 64; i++) { const p = S.chess.get('abcdefgh'[i % 8] + (1 + (i >> 3))); if (p) poser(i, p.color === 'w' ? p.type.toUpperCase() : p.type, p.color === 'w' ? 1 : -1); } }
    else { S.dames = EC.dames.depart(); S.cles = [EC.dames.cle(S.dames)]; S.dames.p.forEach((v, i) => v && poser(i, v > 0 ? 'W' : 'S', Math.sign(v))); }
  }
  function prendre(i) { const e = S.cases[i]; S.cases[i] = null; e.case = -1; e.pris = true; e.nPris = S.nbPris[e.camp]++; return e; }
  function aller(e, i) { S.cases[e.case] = null; e.case = i; S.cases[i] = e; }
  /* un coup d'échecs : règles puis pièces ; rend ce qu'il faut montrer */
  function appliquerE(uci) {
    const c = S.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }), de = deAlg(c.from), a = deAlg(c.to), e = S.cases[de], q = { e, de, a, prises: [], tour: null };
    if (c.captured) q.prises.push(prendre(c.flags.includes('e') ? deAlg(c.to[0] + c.from[1]) : a));
    aller(e, a);
    if (c.flags.includes('k') || c.flags.includes('q')) { const g = c.from[1], k = c.flags.includes('k'), t = S.cases[deAlg((k ? 'h' : 'a') + g)], v = deAlg((k ? 'f' : 'd') + g); q.tour = { e: t, de: t.case, a: v }; aller(t, v); }
    if (c.promotion) q.promo = c.color === 'w' ? c.promotion.toUpperCase() : c.promotion;
    S.dernier = [de, a]; return q;
  }
  function appliquerD(c) {
    const e = S.cases[c.de], q = { e, de: c.de, a: c.a, chemin: c.chemin, prises: [] };
    const dame = Math.abs(S.dames.p[c.de]) === 1; S.dames = EC.dames.jouer(S.dames, c); S.cles.push(EC.dames.cle(S.dames));
    for (const i of c.pris) { const v = prendre(i); q.prises.push(v); if (v.dessus) { const h = v.dessus; v.dessus = null; h.x = v.x; h.z = v.z; h.y = .056; h.pris = true; h.nPris = S.nbPris[h.camp]++; q.prises.push(h); S.pieces.push(h); } }
    aller(e, c.a);
    if (dame && Math.abs(S.dames.p[c.a]) === 2) {
      /* une dame : un nouk grimpe sur ses épaules — un pris de sa famille revient exprès, sinon un voisin de la boîte */
      let h = S.pieces.find((p) => p.pris && p.camp === e.camp);
      if (h) { S.nbPris[e.camp]--; for (const p of S.pieces) if (p.pris && p.camp === h.camp && p.nPris > h.nPris) p.nPris--; q.grimpe = { x: h.x, y: h.y, z: h.z, h }; oter(h); }
      else { h = piece(e.m, e.camp, cx(c.a), cz(c.a)); oter(h); q.grimpe = { x: cx(c.a), y: .25, z: cz(c.a), h }; }
      droite(h); h.pris = false; e.dessus = h;
    }
    S.dernier = [c.de, c.a]; return q;
  }
  const coupD = (liste) => EC.dames.coups(S.dames).find((c) => c.de === liste[0] && c.chemin.join() === liste.slice(1).join());
  function transformer(q) { if (q.promo) { const e = q.e; e.m = q.promo; e.yaw0 = e.yaw = EC.modele(e.m).regard && e.camp < 0 ? PI : 0; } }
  /* tout à sa place, sans geste */
  function ranger() {
    for (const e of S.pieces) {
      droite(e); e.monte = null; e.enGeste = false; e.perdu = false;
      if (e.pris) { const b = auBord(e.camp, e.nPris); Object.assign(e, b); endormie(e, e.nPris); }
      else { e.x = cx(e.case); e.z = cz(e.case); e.y = 0; }
    }
    J.demander();
  }
  function rebatir() {
    debut(); const L = histo().slice();
    for (let n = 0; n < L.length; n++) {
      try { if (E()) transformer(appliquerE(L[n])); else { const c = coupD(L[n]); if (!c) throw 0; appliquerD(c); } }
      catch (err) { histo().length = n; break; }
    }
    S.sel = null; S.promo = null; ranger(); marques(); dire();
  }

  /* ───────── les gestes propres ───────── */
  function particule(x, y, z, o = {}) { if (S.bulles.length > 150) return; S.bulles.push(Object.assign({ x, y, z, vx: (Math.random() - .5) * .015, vy: .045, vz: (Math.random() - .5) * .015, t: 0, vie: 1.4, r: .005, c: 0xffffff }, o)); J.demander(); }
  const fumee = (e, n = 8) => { for (let i = 0; i < n; i++) particule(e.x + e.camp * .045, e.y + .11, e.z, { t: -i * .09, r: .0055, c: 0xfff3e0 }); son.vapeur(); };
  const dodo = (e) => { for (let i = 0; i < 3; i++) particule(e.x, e.y + EC.modele(e.m).h, e.z, { t: -i * .35, r: .005 + i * .0026, vy: .035, vx: .014, vie: 2, c: 0x9fb8ff }); };
  const etincelles = (x, y, z, c = 0xffd27a, n = 14) => { for (let i = 0; i < n; i++) { const a = i * TAU / n; particule(x, y, z, { vx: Math.cos(a) * .1, vz: Math.sin(a) * .1, vy: .05 + Math.random() * .08, g: .35, vie: .8, r: .0035, c }); } };
  /* un petit geste sur place : la pièce répond, ou annonce ce qu'elle va faire */
  function geste(e, muet) {
    if (e.enGeste) return Promise.resolve();
    e.enGeste = true;
    const t = e.m, base = { x: e.x, y: e.y, z: e.z, rz: e.rz, rx: e.rx, sy: e.sy, yaw: e.yaw };
    if (!muet) ({ N: son.ressort, n: son.bee, B: son.coq, K: son.reveil, Q: son.vapeur, q: son.doux, R: son.porcelaine, P: son.porcelaine, r: () => son.pas(.16), p: () => son.pas(.14), k: () => son.baille(.6), b: () => son.note(1320, .5, .06), W: () => son.nouk(1), S: () => son.nouk(-1) })[t]();
    if (t === 'Q') fumee(e, 5);
    return anim(.55, (k) => {
      const s = Math.sin(k * PI), o = Math.sin(k * PI * 6) * (1 - k);
      e.y = base.y; e.py = 0; e.prz = 0; e.sy = base.sy; e.rz = base.rz; e.yaw = base.yaw; e.pk = 1; e.rx = base.rx;
      if (t === 'N') { e.py = s * .05; e.pry = k * TAU; e.sy = base.sy * (1 - .1 * Math.sin(Math.min(1, k * 4) * PI)); }
      else if (t === 'n' || t === 'W' || t === 'S') { e.y = base.y + Math.max(0, Math.sin(k * PI * 2)) * .022; e.sy = base.sy * (1 + .14 * Math.sin(k * PI * 4) * (1 - k)); }
      else if (t === 'B') { e.rz = base.rz + s * .35 * e.camp; e.sy = base.sy * (1 + .12 * s); }
      else if (t === 'K') { e.prz = o * .16; e.rz = base.rz + o * .08; }
      else if (t === 'Q') { e.py = Math.abs(o) * .012; e.rz = base.rz + o * .05; }
      else if (t === 'q') { e.pk = 1 + .1 * Math.abs(o); e.y = base.y + s * .01; }
      else if (t === 'b') { e.prz = o * .35; }
      else if (t === 'P') { e.py = Math.max(0, Math.sin(k * PI * 2)) * .018; e.rz = base.rz + o * .1; }
      else if (t === 'p') { e.yaw = base.yaw + o * .5; e.y = base.y + Math.abs(o) * .012; }
      else if (t === 'R') { e.rz = base.rz + o * .08; e.prz = -o * .2; }
      else if (t === 'r') { e.pry = s * .6; e.py = s * .012; }
      else { e.sy = base.sy * (1 - .12 * s); e.rz = base.rz + o * .1; }
      if (k >= 1) { e.pry = 0; e.py = 0; e.enGeste = false; }
    });
  }
  /* le trajet d'une pièce, selon sa nature */
  function trajet(e, x, z, o = {}) {
    const x0 = e.x, y0 = e.y, z0 = e.z, y1 = o.y || 0, d = Math.hypot(x - x0, z - z0), t = o.type || e.m, dir = Math.atan2(-(z - z0), x - x0);
    const saut = t === 'N' || t === 'n', nouk = t === 'W' || t === 'S', D = o.d || (saut ? .85 : nouk ? .42 + d * .5 : .42 + d * 1.25);
    if (t === 'N') { son.ressort(); } else if (t === 'n') son.bee(); else if (t === 'B') son.coq(); else if (t === 'K') son.reveil(); else if (t === 'Q') fumee(e); else if (t === 'R') son.porcelaine(); else if (nouk) son.nouk(e.camp, 'hop'); else if (t === 'q') son.doux(); else if (t === 'b') son.note(1320, .4, .05); else son.pas(.14);
    let petits = 0;
    return anim(D, (k) => {
      let u = doux(k), h = 0; e.rz = 0; e.yaw = e.yaw0; e.sy = 1; e.py = 0; e.prz = 0; e.pry = 0; e.pk = 1;
      const o6 = Math.sin(k * PI * 7) * (1 - k * .6), n = Math.max(1, Math.round(d / .07)), hop = Math.abs(Math.sin(u * n * PI));
      if (saut) {
        const v = borne((k - .18) / .72, 0, 1); u = doux(v); h = arc(v) * (t === 'N' ? .13 : .12); e.sy = k < .18 ? 1 - .2 * Math.sin(k / .18 * PI) : k > .9 ? 1 - .14 * Math.sin((k - .9) / .1 * PI) : 1.06;
        e.rz = (t === 'n' ? Math.sin(v * TAU) * .28 : 0) * e.camp; if (t === 'N') { e.py = arc(borne(k * 1.05, 0, 1)) * .09; e.pry = doux(k) * TAU * 2; }
      } else if (nouk) { h = arc(u) * (o.h || .045 + d * .12); e.sy = k < .15 ? .78 : k > .85 ? 1 - .25 * Math.sin((k - .85) / .15 * PI) : 1.14; }
      else if (t === 'B') { const v = borne((k - .25) / .75, 0, 1); u = doux(v); h = Math.abs(Math.sin(u * n * PI)) * .022; e.rz = Math.sin(borne(k / .35, 0, 1) * PI) * .4 * e.camp; e.sy = 1 + .12 * Math.sin(borne(k / .35, 0, 1) * PI); }
      else if (t === 'P') { h = hop * .024; e.py = Math.abs(Math.sin(u * n * PI + .7)) * .014; e.rz = o6 * .08; }
      else if (t === 'p') { h = Math.abs(Math.sin(k * PI * (n * 2 + 1))) * .01; e.yaw = e.yaw0 + Math.sin(k * PI * (n * 2 + 1)) * .35 * (1 - k * k); if ((k * (n * 2 + 1) | 0) > petits) { petits++; son.pas(.07); } }
      else if (t === 'R') { e.rz = o6 * .07; e.prz = -o6 * .22; h = Math.abs(o6) * .004; }
      else if (t === 'r') { e.pry = Math.sin(k * PI) * .45; e.rz = Math.sin(k * TAU) * .03; }
      else if (t === 'Q') { e.py = Math.abs(o6) * .012; e.rz = Math.sin(k * TAU) * .05; }
      else if (t === 'q') { h = Math.sin(k * PI) * .03; e.pk = 1 + .07 * Math.abs(o6); e.rz = Math.sin(k * TAU) * .06; }
      else if (t === 'b') { e.rz = Math.sin(k * TAU) * .08; e.prz = o6 * .4; }
      else if (t === 'K') { h = hop * .012; e.prz = o6 * .2; }
      else if (t === 'k') { h = hop * .02; e.sy = 1 - .1 * (1 - hop); e.rx = Math.sin(u * n * PI) * .08; }
      /* au milieu des autres, celui qui glisse se fait un chemin par-dessus */
      if (!saut && !nouk && d > .12) h += arc(u) * Math.min(.05, d * .14) + (o.gene ? arc(u) * EC.modele(e.m).h : 0);
      e.x = mele(x0, x, u); e.z = mele(z0, z, u); e.y = mele(y0, y1, u) + h; if (k >= 1) { e.y = y1; e.x = x; e.z = z; droite(e); }
    }, o.delai || 0).then(() => { if (!o.muet) son.pas(t === 'W' || t === 'S' ? .08 : .18); void dir; });
  }
  /* la route croise-t-elle quelqu'un ? */
  const gene = (e, x, z) => S.pieces.some((p) => { if (p === e || p.pris) return false; const ax = x - e.x, az = z - e.z, k = borne(((p.x - e.x) * ax + (p.z - e.z) * az) / (ax * ax + az * az || 1), 0, 1); return k > .15 && k < .85 && Math.hypot(e.x + ax * k - p.x, e.z + az * k - p.z) < .045; });
  /* une prise : le Réveil s'endort au bord, le Sommeil se réveille en sursaut puis boude ; les nouks vont s'asseoir */
  function emporter(v, delai = 0) {
    const b = auBord(v.camp, v.nPris), x0 = v.x, y0 = v.y, z0 = v.z, nouk = v.m === 'W' || v.m === 'S';
    const partir = () => {
      if (nouk) return trajet(v, b.x, b.z, { y: b.y, d: .7, h: .12, muet: true }).then(() => { endormie(v, v.nPris); son.nouk(v.camp, 'hein'); });
      if (v.camp > 0) { son.baille(1.3); return anim(1.15, (k) => { const u = doux(k); v.x = mele(x0, b.x, u); v.z = mele(z0, b.z, u); v.y = mele(y0, b.y, u) + arc(u) * .09; v.rz = u * .2 * (v.nPris % 2 ? 1 : -1); v.rx = u * .1; v.sy = 1 + Math.sin(k * PI) * .08 - u * .06; if (k >= 1) { endormie(v, v.nPris); dodo(v); } }); }
      son.sursaut();
      return anim(.45, (k) => { v.y = y0 + arc(k) * .09; v.sy = 1 + .3 * Math.sin(k * PI); v.yaw = v.yaw0 + Math.sin(k * PI * 8) * .3 * (1 - k); }).then(() => anim(.8, (k) => { const u = doux(k); v.x = mele(x0, b.x, u); v.z = mele(z0, b.z, u); v.y = mele(y0, b.y, u) + arc(u) * .07; v.yaw = v.yaw0 + PI * doux(borne((k - .5) * 2, 0, 1)); v.sy = 1; if (k >= 1) { endormie(v, v.nPris); particule(v.x, v.y + .09, v.z, { r: .006, c: 0x6070c0, vy: .02 }); son.note(180, .25, .07, 140, 'triangle'); } }));
    };
    return anim(.001, () => {}, delai).then(partir);
  }
  function reagir() { for (const p of S.pieces) if (p.pris && (p.m === 'W' || p.m === 'S')) anim(.5, (k) => { p.rz = -Math.sin(k * PI) * .25; }, Math.random() * .4); }

  async function montrer(q, dejaLa) {
    const g = S.gen, e = q.e;
    if (E()) {
      const x = cx(q.a), z = cz(q.a), p = [];
      if (!dejaLa) p.push(trajet(e, x, z, { gene: gene(e, x, z) })); else { droite(e); p.push(anim(.18, (k) => { e.x = mele(e.x, x, k); e.z = mele(e.z, z, k); e.y = mele(e.y, 0, k); })); son.pas(.18); }
      for (const v of q.prises) p.push(emporter(v, dejaLa ? 0 : .35));
      if (q.tour) p.push(trajet(q.tour.e, cx(q.tour.a), cz(q.tour.a), { delai: .35, gene: true }));
      await Promise.all(p); if (g !== S.gen) return;
      if (q.promo) { etincelles(x, .06, z); await anim(.6, (k) => { e.sy = k < .5 ? 1 - k * 1.6 : .2 + (k - .5) * 1.6; e.yaw = e.yaw0 + k * TAU; if (k >= .5 && e.m !== q.promo) transformer(q); }); son.doux(); }
    } else {
      /* à saute-mouton, une case après l'autre */
      let n = 0, px = cx(q.de), pz = cz(q.de);
      for (const i of q.chemin) {
        const x = cx(i), z = cz(i), pris = q.prises.find((v) => !v.parti && !v.pris0 && Math.hypot(v.x - (px + x) / 2, v.z - (pz + z) / 2) < Math.hypot(x - px, z - pz) / 2 && Math.abs((v.x - px) * (z - pz) - (v.z - pz) * (x - px)) < .001);
        await trajet(e, x, z, { h: pris ? .11 : undefined, d: pris ? .55 : undefined }); if (g !== S.gen) return;
        if (pris) { pris.parti = true; son.nouk(pris.camp, 'oh'); const L = [pris, ...q.prises.filter((v) => v !== pris && !v.parti && Math.hypot(v.x - pris.x, v.z - pris.z) < .001)]; for (const v of L) { v.parti = true; emporter(v, n++ * .02); } }
        px = x; pz = z;
      }
      for (const v of q.prises) { if (!v.parti) emporter(v); delete v.parti; }
      if (q.grimpe) { const h = q.grimpe.h, x0 = q.grimpe.x, y0 = q.grimpe.y, z0 = q.grimpe.z; e.monte = { x: x0, y: y0, z: z0 }; son.nouk(e.camp, 'hein'); await anim(.8, (k) => { const u = doux(k); e.monte = k >= 1 ? null : { x: mele(x0, e.x, u), y: mele(y0, e.y + .056, u) + arc(u) * .12, z: mele(z0, e.z, u) }; void h; }); if (g !== S.gen) return; etincelles(e.x, .09, e.z); son.doux(); }
    }
    if ((e.m === 'W' || e.m === 'S') && q.prises.length) { e.fier = true; son.nouk(e.camp, 'hein'); anim(.5, (k) => { e.y = arc(k) * .02; e.sy = 1 + .14 * Math.sin(k * PI); }); }
    reagir();
  }
  const CONFETTI = [0xffb428, 0xff4d6a, 0x35d6c4, 0xfff4da, 0x6f8cff];
  const onde = (x, z, y = .09) => { if (S.ondes.length < 24) S.ondes.push({ x, y, z, t: 0 }); J.demander(); };
  const confetti = (x, z, n = 42) => { for (let i = 0; i < n; i++) particule(x, .16, z, { t: -Math.random() * .3, vx: (Math.random() - .5) * .36, vz: (Math.random() - .5) * .36, vy: .12 + Math.random() * .24, g: .3, vie: 1.7, r: .008, c: CONFETTI[i % 5] }); };
  async function final(f) {
    const g = S.gen, dames = !E(), perd = (p) => !p.pris && (f.v === 0 || p.camp !== f.v);
    marques();
    /* le camp perdant (ou tout le monde) bâille puis s'affaisse */
    const bailler = () => S.pieces.filter(perd).map((p, n) => { if (n < 8) son.baille(.8 + (n % 5) * .12); return anim(1.6, (k) => { const a = Math.sin(borne(k * 2, 0, 1) * PI), b = doux(borne((k - .45) * 1.8, 0, 1)); p.sy = 1 + .22 * a - .24 * b; p.rz = b * .2 * (n % 2 ? 1 : -1); p.rx = b * .09; p.perdu = k > .25; if (k >= 1) dodo(p); }, n * .06); });
    if (!f.v) { await Promise.all(bailler()); return; }
    /* les gagnants (et, quand le Réveil gagne, toute la table) sonnent et sautent */
    const sonne = !dames && f.v > 0, qui = () => S.pieces.filter((p) => (sonne ? true : !p.pris && p.camp === f.v));
    const sauts = async () => {
      for (let i = 0; i < 4; i++) {
        if (sonne) son.reveil(); else { [0, 2, 4, 7].forEach((d, j) => son.note((f.v > 0 ? 523 : 392) * Math.pow(2, d / 12), .18, .06, null, 'triangle', j * .09)); }
        confetti((Math.random() - .5) * .45, (Math.random() - .5) * .45); confetti((Math.random() - .5) * .45, (Math.random() - .5) * .45);
        qui().filter((p) => !p.pris).forEach((p, n) => { if ((n + i) % 2 === 0) onde(p.x, p.z, EC.modele(p.m).h + .02); });
        await Promise.all(qui().map((p, n) => { const y0 = p.y, yw = p.yaw; if (dames && !p.pris) p.fier = true; return anim(.55, (k) => { p.y = y0 + Math.abs(Math.sin(k * PI * 2)) * (dames ? .07 : p.camp < 0 ? .075 : .045); p.sy = 1 + .12 * Math.sin(k * PI * 4) * (1 - k); p.yaw = yw + Math.sin(k * PI * 8) * .2 * (1 - k); p.prz = Math.sin(k * PI * 12) * .22 * (1 - k); }, (n % 7) * .025); }));
        if (g !== S.gen) return;
      }
    };
    await Promise.all([sauts(), ...(sonne ? [] : bailler())]);
  }

  /* ───────── le tour de jeu ───────── */
  function suite() {
    if (!S || !J.eveil || S.occupe) return;
    dire(); const f = fin(); if (f) { marques(); return; }
    if (!aLaMain() && !S.pense) penser();
    marques();
  }
  function penser() {
    const id = ++S.demande, g = S.gen, t0 = performance.now(); S.pense = true;
    const msg = E() ? { jeu: 'echecs', id, niveau: S.advE, fen0: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', coups: S.e.slice(), legaux: S.chess.moves({ verbose: true }).map((c) => ({ uci: c.from + c.to + (c.promotion || ''), prise: !!c.captured })) } : { jeu: 'dames', id, niveau: S.advD, etat: S.dames };
    const repondre = (coup) => setTimeout(async () => {
      if (!S || id !== S.demande || g !== S.gen || !J.eveil) return;
      let c = coup; if (!c) { const L = msg.legaux || EC.dames.coups(S.dames); c = msg.legaux ? L[Math.random() * L.length | 0].uci : L[0]; }
      const e = S.cases[E() ? deAlg(c) : c.de]; S.occupe = true; await geste(e); if (!S || g !== S.gen) return; S.pense = false; jouer(E() ? c : [c.de, ...c.chemin], false, true);
    }, Math.max(0, 650 - (performance.now() - t0)));
    if (!S.ouvrier && EC.sourceWorker) { try { S.url = S.url || URL.createObjectURL(new Blob([EC.sourceWorker], { type: 'text/javascript' })); S.ouvrier = new Worker(S.url); } catch (err) { S.ouvrier = null; } }
    if (!S.ouvrier) { repondre(null); return; }
    S.ouvrier.onmessage = (ev) => { if (ev.data.id === id) repondre(ev.data.coup); };
    S.ouvrier.onerror = () => { S.ouvrier = null; repondre(null); };
    S.ouvrier.postMessage(msg);
  }
  const arreter = () => { S.demande++; S.pense = false; if (S.ouvrier) { S.ouvrier.terminate(); S.ouvrier = null; } };
  async function jouer(coup, dejaLa, deLaMachine) {
    const g = S.gen; S.occupe = true; S.sel = null; S.promo = null;
    let q; if (E()) { q = appliquerE(coup); S.e.push(coup); } else { const c = coupD(coup); q = appliquerD(c); S.d.push(coup); }
    J.garder(); marques(); dire(); void deLaMachine;
    await montrer(q, dejaLa); if (!S || g !== S.gen) return;
    const f = fin();
    if (f) await final(f);
    else if (E() && S.chess.inCheck()) { const v = trait(), roi = S.pieces.find((p) => p.m === (v > 0 ? 'K' : 'k') && !p.pris); if (v > 0) son.reveil(); else son.baille(1.4); await geste(roi, true); await geste(roi, true); }
    if (!S || g !== S.gen) return; S.occupe = false; suite();
  }
  function reprendre() {
    if (S.spectacle || !histo().length) return;
    S.gen++; arreter(); finirTout(); S.occupe = false;
    const L = histo(); L.pop(); rebatir();
    while (L.length && !aLaMain()) { L.pop(); rebatir(); }
    son.note(700, .18, .07, 420); J.garder(); suite();
  }
  function recommencer() { if (S.spectacle) return; S.gen++; arreter(); finirTout(); S.occupe = false; histo().length = 0; rebatir(); son.porcelaine(); J.garder(); S.pieces.forEach((p, i) => anim(.5, (k) => { p.y = arc(k) * .03; }, (i % 16) * .025)); suite(); }

  /* ───────── le point de vue : de sa place, derrière son camp, ou de côté ───────── */
  const maPlace = () => (machine() ? S.camp * PI / 2 : 0);
  const VUE = (th) => { const k = Math.abs(Math.sin(th)); return { dist: 1.24, el: mele(-46, -55, k), champ: mele(29, 30.5, k), cible: [0, 0, mele(.062, .045, k)] }; };
  function regarder(th) {
    const dessus = S.dessus; dessus.rotation.y = th; if (!J.options.table) return;
    const o = VUE(th), v = JX.vueUsage(J.pose, o), az = v.az * PI / 180, el = v.el * PI / 180, f = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], d = [Math.cos(az), 0, Math.sin(az)];
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], a = (J.L || 1) / (J.H || 1), ty = Math.min(Math.tan(v.champ * PI / 180) / a, .6);
    J.vue = v; J.camera({ o: v.pos, f, h3: h, tx: ty * a, ty });
  }
  function tourner(th) {
    const t0 = S.th, t1 = t0 + Math.atan2(Math.sin(th - t0), Math.cos(th - t0));
    const pris = S.pieces.filter((p) => p.pris).map((p) => ({ p, x: p.x, z: p.z, b: auBord(p.camp, p.nPris, t1) }));
    S.th = t1; if (Math.abs(t1 - t0) < .002) { regarder(t1); return Promise.resolve(); }
    son.bruit(420, .5, .07, .7, 'bandpass', 600);
    return anim(.9, (k) => { const u = doux(k), a = mele(t0, t1, u); regarder(a); S.dessus.position.y = Math.sin(k * PI) * .012; for (const q of pris) { q.p.x = mele(q.x, q.b.x, u); q.p.z = mele(q.z, q.b.z, u); q.p.y = -EC.EP + arc(u) * .06; } });
  }

  /* ───────── le tiroir : l'autre jeu ───────── */
  async function basculer() {
    if (S.spectacle) return; S.spectacle = true; S.gen++; arreter(); finirTout(); S.occupe = true; S.sel = null; S.promo = null; marques(); dire();
    const g = S.gen, tir = S.tiroir, ouvre = (de, a, d = .38) => { son.tiroir(); return anim(d, (k) => { tir.position.z = mele(de, a, doux(k)); }); };
    const bouche = () => { const v = versDessus((Math.random() - .5) * .24, 0, .37); return [v.x, v.z]; };
    await ouvre(0, .09); if (g !== S.gen) return;
    const ordre = () => { const v = versDessus(0, 0, 1); return S.pieces.slice().sort((a, b) => (b.x * v.x + b.z * v.z) - (a.x * v.x + a.z * v.z)); };
    await Promise.all(ordre().map((e, n) => { const [bx, bz] = bouche(), x0 = e.x, y0 = e.y, z0 = e.z; if (e.dessus) e.dessus = null; return anim(.75, (k) => { const u = doux(borne(k / .75, 0, 1)), v = borne((k - .75) / .25, 0, 1); e.x = mele(x0, bx, u); e.z = mele(z0, bz, u); e.y = mele(y0, 0, u) + Math.abs(Math.sin(u * PI * 3)) * .03 + arc(u) * .05 - v * .05; e.k = 1 - v; e.rz = 0; e.rx = Math.sin(k * PI * 6) * .1; e.sy = 1; if (k >= 1) son.note(300 + (n % 8) * 60, .07, .05); }, n * .055); }));
    if (g !== S.gen) return; S.pieces.length = 0;
    await ouvre(.09, 0, .25);
    son.bruit(700, .8, .2, 1, 'bandpass', 1800);
    await anim(.9, (k) => { const u = doux(k); tir.position.z = Math.sin(k * PI) * .17; tir.position.y = Math.sin(k * PI) * .11; tir.rotation.x = u * TAU; if (k >= 1) { tir.rotation.x = 0; tir.position.set(0, 0, 0); } });
    if (g !== S.gen) return; const sortie = versDessus(0, 0, .37); etincelles(sortie.x, .02, sortie.z);
    S.mode = E() ? 'dames' : 'echecs'; rebatir(); panneau();
    await tourner(maPlace()); if (g !== S.gen) return;
    const L = ordre().reverse(), but = L.map((e) => ({ x: e.x, y: e.y, z: e.z, k: 1 }));
    L.forEach((e) => { e.k = 0; });
    await ouvre(0, .09, .25);
    await Promise.all(L.map((e, n) => { const [bx, bz] = bouche(), b = but[n], hd = e.dessus; return anim(.8, (k) => { const v = borne(k / .2, 0, 1), u = doux(borne((k - .2) / .8, 0, 1)); e.k = v; e.x = mele(bx, b.x, u); e.z = mele(bz, b.z, u); e.y = mele(-.04, b.y, u) + v * (1 - u) * .04 + arc(u) * .1; if (k >= 1) { Object.assign(e, b); if (e.pris) endormie(e, e.nPris); if (e.m === 'W' || e.m === 'S') { if (n % 3 === 0) son.nouk(e.camp, 'hop'); } else son.pas(.1); } void hd; }, n * .06); }));
    if (g !== S.gen) return;
    await ouvre(.09, 0, .3);
    S.spectacle = false; S.occupe = false; J.garder(); suite();
  }

  /* ───────── marques au sol du plateau ───────── */
  function marques() {
    const m = S.marq, X = new T.Matrix4(), c = new T.Color(); let n = 0, na = 0;
    const pose = (maille, i, cas, col, ech) => { X.makeScale(ech, 1, ech).setPosition(cx(cas), .0016, cz(cas)); maille.setMatrixAt(i, X); maille.setColorAt(i, c.set(col)); };
    if (!S.spectacle) {
      if (S.dernier) for (const i of S.dernier) pose(m.fond, na++, i, 0x7c5a20, 1);
      if (S.sel) {
        pose(m.fond, na++, S.sel.e.case, 0xffc766, 1);
        for (const a of S.sel.buts) pose(S.cases[a] && S.cases[a] !== S.sel.e ? m.anneau : m.point, n++, a, 0xffd58a, 1);
      }
      if (aLaMain() && !fin() && !S.occupe) {
        if (!E()) { const L = EC.dames.coups(S.dames); if (L.length && L[0].pris.length && !S.sel) for (const i of new Set(L.map((q) => q.de))) pose(m.anneau, n++, i, 0xff8a3c, 1.05); }
        else if (S.chess.inCheck()) { const roi = S.pieces.find((p) => p.m === (trait() > 0 ? 'K' : 'k') && !p.pris); pose(m.anneau, n++, roi.case, 0xff5040, 1.1); }
      }
    }
    const f = S.spectacle ? null : fin();
    for (const camp of [1, -1]) S.feux[camp].visible = !S.spectacle && (f ? f.v === camp || f.v === 0 : trait() === camp);
    for (const p of S.pieces) p.peur = false;
    if (!E() && !S.spectacle && !f) for (const c of EC.dames.coups(S.dames)) for (const i of c.pris) { const p = S.cases[i]; if (p) p.peur = true; }
    m.point.count = 0; m.anneau.count = 0; let ip = 0, ia = 0;
    /* les deux mailles partagent la numérotation : on les retasse */
    const tmp = new T.Matrix4();
    for (let i = 0; i < n; i++) for (const q of [m.point, m.anneau]) { if (!q.userData.pose || !q.userData.pose.has(i)) continue; q.getMatrixAt(i, tmp); q.getColorAt(i, c); const j = q === m.point ? ip++ : ia++; q.setMatrixAt(j, tmp); q.setColorAt(j, c); }
    m.point.count = ip; m.anneau.count = ia; m.fond.count = na;
    for (const q of [m.point, m.anneau, m.fond]) { q.userData.pose.clear(); q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
    J.demander();
  }

  /* ───────── le doigt ───────── */
  function vise(rayon) {
    let m = null, dm = 1e9;
    const p = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), q = new T.Vector3();
    for (const e of S.pieces) {
      const h = EC.modele(e.m).h * (e.dessus ? 1.7 : 1.08); a.set(e.x, e.y + .012, e.z); b.set(e.x, e.y + Math.max(.016, h - .02), e.z);
      const d = Math.sqrt(rayon.distanceSqToSegment(a, b, p, q)); const t = p.distanceTo(rayon.origin);
      if (d < .032 && t < dm) { dm = t; m = e; }
    }
    return m;
  }
  const surDessus = (p) => { S.dessus.updateMatrix(); const rayon = p.rayon.clone().applyMatrix4(S.dessus.matrix.clone().invert()); return { x: p.x, y: p.y, id: p.id, rayon, objet: p.rayon, plan: (h = 0) => { const t = (h - rayon.origin.y) / rayon.direction.y; return t > 0 ? rayon.at(t, new T.Vector3()) : null; } }; };
  const caseDe = (p) => { if (!p) return -1; const g = Math.floor(p.x / .08 + 4), f = Math.floor(p.z / .08 + 4); return g >= 0 && g < 8 && f >= 0 && f < 8 ? f + 8 * g : -1; };
  function choisir(e) {
    let coups, buts;
    if (E()) { coups = S.chess.moves({ verbose: true, square: 'abcdefgh'[e.case % 8] + (1 + (e.case >> 3)) }); buts = [...new Set(coups.map((c) => deAlg(c.to)))]; }
    else { coups = EC.dames.coups(S.dames).filter((c) => c.de === e.case); buts = [...new Set(coups.flatMap((c) => [c.chemin[0], c.a]))]; }
    deposer();
    if (!coups.length) { geste(e); if (!E()) marques(); return; }
    S.sel = { e, coups, buts, fait: 0 }; son.note(e.camp > 0 ? 660 : 440, .1, .06);
    const y0 = e.y; anim(.16, (k) => { if (S.sel && S.sel.e === e && !S.prise) e.y = mele(y0, .022, k); }); marques();
  }
  function deposer() { if (S.sel) { const e = S.sel.e; if (S.sel.fait) { rebatir(); return; } e.x = cx(e.case); e.z = cz(e.case); e.y = 0; S.sel = null; } marques(); }
  function destination(cas, dejaLa) {
    const s = S.sel, e = s.e;
    if (E()) {
      const L = s.coups.filter((c) => deAlg(c.to) === cas); if (!L.length) return false;
      if (L.length > 1) { proposer(e, cas, L); return true; }
      jouer(L[0].from + L[0].to, dejaLa); return true;
    }
    const directs = s.coups.filter((c) => c.a === cas), pas = s.coups.filter((c) => c.chemin[s.fait] === cas);
    if (pas.length > 1 || (pas.length === 1 && pas[0].a !== cas)) { /* prise en plusieurs bonds : on avance d'un bond */
      s.coups = pas; s.fait++; s.buts = [...new Set(pas.flatMap((c) => [c.chemin[s.fait], c.a]))].filter((v) => v !== undefined);
      trajet(e, cx(cas), cz(cas), { h: .11, y: .022 }); marques(); return true;
    }
    const c = pas[0] || directs[0]; if (!c) return false;
    if (s.fait) { /* les bonds déjà montrés : on rebâtit puis on joue d'un trait depuis la case atteinte */ const q = appliquerD(c); S.d.push([c.de, ...c.chemin]); S.sel = null; J.garder(); const g = S.gen; S.occupe = true;
      montrer(Object.assign(q, { de: c.chemin[s.fait - 1], chemin: c.chemin.slice(s.fait) }), false).then(async () => { if (!S || g !== S.gen) return; ranger(); const f = fin(); if (f) await final(f); S.occupe = false; suite(); }); marques(); return true; }
    jouer([c.de, ...c.chemin], dejaLa); return true;
  }
  /* la promotion : les quatre candidats flottent au-dessus de la case */
  function proposer(e, cas, L) {
    const x = cx(cas), z = cz(cas); e.x = x; e.z = z; e.y = .02;
    S.promo = { L, choix: ['q', 'r', 'b', 'n'].map((t, i) => { const p = piece(e.camp > 0 ? t.toUpperCase() : t, e.camp, versDessus((i - 1.5) * .11, 0, .14).x, versDessus((i - 1.5) * .11, 0, .14).z, .09); p.flotte = t; p.yaw = p.yaw0 = t === 'n' || t === 'b' ? e.yaw0 : p.yaw0; anim(.3, (k) => { p.k = doux(k); }, i * .06); return p; }) };
    son.doux(); marques(); dire();
  }
  function finPromo(t) { const P = S.promo; S.promo = null; P.choix.forEach(oter); if (t) { const c = P.L.find((q) => q.promotion === t); jouer(c.from + c.to + t, true); } else { S.sel = null; rebatir(); suite(); } }

  function bas(doigt) {
    if (S.spectacle || S.tourne) return;
    const p = surDessus(doigt), e = vise(p.rayon), sol = p.plan(0);
    if (S.promo) { finPromo(e && e.flotte ? e.flotte : null); return; }
    /* le tiroir : son bouton, sur le bord le plus proche */
    const t = (-EC.EP / 2 - doigt.rayon.origin.y) / doigt.rayon.direction.y; const q = doigt.rayon.at(t, new T.Vector3()), devant = doigt.plan(0);
    if (!e && ((Math.abs(q.x) < .11 && q.z > .33 && q.z < .43) || (devant && Math.abs(devant.x) < .08 && devant.z > .345 && devant.z < .4))) { basculer(); return; }
    const glisse = () => { S.glisse = { x: p.x, th: S.th, id: p.id, parti: false }; };
    if (S.occupe || !aLaMain() || fin()) { if (e) geste(e); else glisse(); return; }
    const cas = caseDe(sol);
    if (S.sel) {
      const s = S.sel, cible = e && e !== s.e && !e.pris && s.buts.includes(e.case) ? e.case : s.buts.includes(cas) && (!e || e === s.e || e.camp !== trait() || e.pris) ? cas : -1;
      if (cible >= 0) { destination(cible, false); return; }
      if (s.fait) { S.sel = null; rebatir(); return; }
      if (e === s.e) { S.prise = { x: p.x, y: p.y, id: p.id, deja: true, tire: false }; return; }
    }
    if (e && !e.pris && e.camp === trait()) { choisir(e); S.prise = { x: p.x, y: p.y, id: p.id, tire: false }; return; }
    if (e) geste(e); else glisse();
    deposer();
  }
  function bouge(doigt) {
    const gl = S.glisse;
    if (gl && gl.id === doigt.id) { const dx = doigt.x - gl.x; if (!gl.parti && Math.abs(dx) < 30) return; if (S.anims.some((a) => !a.petit) || S.promo) return; if (!gl.parti) { gl.parti = true; S.tourne = true; gl.pris = S.pieces.filter((q) => q.pris); } S.th = gl.th + dx / 240; regarder(S.th); J.demander(); return; }
    const p = surDessus(doigt), g = S.prise; if (!g || g.id !== p.id || !S.sel) return;
    if (!g.tire && Math.hypot(p.x - g.x, p.y - g.y) < 14) return; g.tire = true;
    const q = p.plan(.04); if (q) { const e = S.sel.e; e.x = borne(q.x, -.33, .33); e.z = borne(q.z, -.33, .33); e.y = .04; J.demander(); }
  }
  function haut(doigt, j, annule) {
    const gl = S.glisse;
    if (gl && gl.id === doigt.id) { S.glisse = null; if (gl.parti) { const but = Math.round(S.th / (PI / 2)) * (PI / 2), g = S.gen; tourner(but).then(() => { if (S && g === S.gen) { S.tourne = false; marques(); } }); } return; }
    const p = surDessus(doigt), g = S.prise; if (!g || g.id !== p.id) return; S.prise = null; if (!S.sel) return;
    if (g.tire) { const e = S.sel.e, cas = annule ? -1 : caseDe(new T.Vector3(e.x, 0, e.z)); if (S.sel.buts.includes(cas) && destination(cas, true)) return; deposer(); }
    else if (g.deja) { geste(S.sel.e, true); deposer(); }
  }

  /* ───────── les quelques mots et boutons ───────── */
  const CSS = `.ec-ui{position:absolute;inset:0;pointer-events:none;font:500 14px/1.2 Georgia,'Times New Roman',serif;color:#ffeccb}
.ec-ui button{pointer-events:auto;font:inherit;color:inherit;border:1px solid rgba(232,187,98,.55);background:rgba(24,22,52,.82);border-radius:999px;min-height:44px;min-width:44px;padding:0 14px;cursor:pointer}
.ec-ui button[aria-pressed=true]{background:#e8bb62;color:#2a1405}
.ec-dit{position:absolute;left:8px;top:8px;max-width:150px;padding:6px 12px;font-size:13px;border-radius:14px;background:rgba(20,18,44,.75)}.ec-lu{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.ec-re,.ec-plus{position:absolute;bottom:10px;display:flex;align-items:center;justify-content:center;padding:0!important;width:46px;height:46px}.ec-re{left:10px}.ec-plus{right:10px}
.ec-p{pointer-events:auto;position:absolute;right:10px;bottom:62px;max-width:min(440px,92%);max-height:calc(100% - 74px);overflow:auto;background:rgba(20,18,44,.95);border:1px solid rgba(232,187,98,.55);border-radius:18px;padding:10px 12px;display:none}
.ec-p.ouvert{display:block}.ec-p div{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:5px 0}.ec-p span{width:100%;opacity:.7;font-size:12px}`;
  function interface_() {
    const u = document.createElement('div'); u.className = 'ec-ui';
    u.innerHTML = `<style>${CSS}</style><div class="ec-dit"></div><div class="ec-lu" aria-live="polite"></div><button class="ec-re" aria-label="reprendre le coup"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5 4 10l5 5"/><path d="M4 10h10a6 6 0 0 1 0 12h-2"/></svg></button><button class="ec-plus" aria-label="la partie"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button><div class="ec-p"></div>`;
    J.hote.appendChild(u); S.ui = u;
    u.querySelector('.ec-re').onclick = () => { JX.son.eveiller(); reprendre(); };
    u.querySelector('.ec-plus').onclick = () => { JX.son.eveiller(); u.querySelector('.ec-p').classList.toggle('ouvert'); panneau(); };
  }
  function panneau() {
    const P = S.ui.querySelector('.ec-p'); P.textContent = '';
    const rang = (titre, choix) => { const d = document.createElement('div'); if (titre) { const s = document.createElement('span'); s.textContent = titre; d.appendChild(s); } for (const [txt, actif, f] of choix) { const b = document.createElement('button'); b.textContent = txt; b.setAttribute('aria-pressed', !!actif); b.onclick = () => { if (S.spectacle) return; f(); panneau(); }; d.appendChild(b); } P.appendChild(d); };
    const rejouer = () => { S.gen++; arreter(); finirTout(); S.occupe = false; rebatir(); tourner(maPlace()); J.garder(); suite(); };
    rang('sur la table', [['les échecs', E(), () => { if (!E()) { P.classList.remove('ouvert'); basculer(); } }], ['les dames aux nouks', !E(), () => { if (E()) { P.classList.remove('ouvert'); basculer(); } }]]);
    rang('en face', NIVEAUX[S.mode].map((n, i) => [n, machine() === i, () => { if (E()) S.advE = i; else S.advD = i; rejouer(); }]));
    if (machine()) rang('vous menez', [1, -1].map((v) => [CAMP[v], S.camp === v, () => { S.camp = v; rejouer(); }]));
    rang('vous regardez', [['de votre place', assise(), () => { P.classList.remove('ouvert'); tourner(S.camp * PI / 2); }], ['de côté', !assise(), () => { P.classList.remove('ouvert'); tourner(0); }]]);
    rang('', [['nouvelle partie', false, () => { recommencer(); P.classList.remove('ouvert'); }]]);
  }
  function dire() {
    if (!S.ui) return; const d = S.ui.querySelector('.ec-dit'), v = S.ui.querySelector('.ec-lu');
    const f = S.spectacle ? null : fin(), echec = !f && E() && S.chess.inCheck(), force = !f && !E() && aLaMain() && (EC.dames.coups(S.dames)[0] || { pris: [] }).pris.length;
    /* en temps ordinaire rien ne s'écrit : les bougies du camp qui joue sont allumées */
    d.textContent = S.spectacle ? '' : S.promo ? 'qui prend la place ?' : f ? f.txt : echec ? `${CAMP[trait()]} est en échec` : force ? 'il faut prendre' : '';
    v.textContent = d.textContent || (S.spectacle ? 'on retourne le tiroir' : `${CAMP[trait()]} joue`);
    d.style.display = d.textContent ? 'block' : 'none';
    S.ui.querySelector('.ec-re').style.opacity = histo().length ? 1 : .35;
  }

  /* ───────── les petits riens, de temps en temps ───────── */
  function rien() {
    clearTimeout(S.riens); S.riens = setTimeout(() => {
      if (!S || !J.eveil) return;
      if (!S.spectacle && !S.anims.some((a) => !a.petit) && !S.promo) { const pris = S.pieces.filter((p) => p.pris), libres = S.pieces.filter((p) => !p.pris && (!S.sel || p !== S.sel.e));
        if (pris.length && Math.random() < .6) { const p = pris[Math.random() * pris.length | 0]; if (p.camp > 0) dodo(p); else { geste(p, true); if (p.m === 'S') son.nouk(-1); } }
        else if (libres.length) geste(libres[Math.random() * libres.length | 0], true); }
      rien();
    }, 6000 + Math.random() * 8000);
  }

  /* les nouks clignent des yeux : bref, et seulement tant qu'on joue */
  function cligner() {
    clearTimeout(S.clins); S.clins = setTimeout(() => {
      if (!S || !J.eveil) return;
      if (!E() && !S.spectacle) { for (const p of S.pieces) if (p.peur && !p.pris && !S.anims.some((a) => !a.petit)) { const x = p.x; anim(.4, (k) => { p.x = x + Math.sin(k * PI * 10) * .0018 * (1 - k); }, 0, true); } const L = S.pieces.filter((p) => !p.perdu); for (let i = 0; i < 2 && L.length; i++) { const p = L[Math.random() * L.length | 0]; anim(.24, (k) => { p.cligne = Math.sin(k * PI); }, i * .3, true); } }
      cligner();
    }, 1200 + Math.random() * 1600);
  }

  /* ───────── le contrat ───────── */
  const CAP = { K: 1, Q: 10, B: 11, N: 11, R: 11, P: 9, k: 1, q: 10, b: 11, n: 11, r: 11, p: 9 };
  const estNouk = (m) => m === 'W' || m === 'S';
  JX.jeu({
    nom: 'echecs',
    objet: { dist: 1.24, el: -50, champ: 30, cible: [0, 0, .052] },
    preparer(j) {
      J = j; T = r.THREE; M = EC.modeles(T, JX); EC.modele = M.modele;
      const o = j.options || {}, t = j.lire() || {};
      S = { mode: t.mode || o.mode || 'echecs', advE: t.advE === undefined ? 2 : t.advE, advD: t.advD === undefined ? 2 : t.advD, camp: t.camp || 1, e: t.e || [], d: t.d || [], anims: [], bulles: [], ondes: [], pieces: [], gen: 0, demande: 0, pense: false, occupe: false, spectacle: false };
      const p = M.plateau(!!o.table); EC.EP = p.EP; j.objet.add(p.groupe); S.tiroir = p.tiroir; S.plateau = p.groupe; S.dessus = p.dessus; S.feux = p.feux;
      S.th = t.th === undefined ? maPlace() : t.th;
      if (o.table) { const a = new T.DirectionalLight(0xffd9a8, .55); a.position.set(.4, 1.3, 1.1); j.scene.add(a); }
      S.mailles = {};
      const inst = (geo, n, mat) => { const m = new T.InstancedMesh(geo, mat || M.matiere, n); m.frustumCulled = false; m.count = 0; S.dessus.add(m); return m; };
      const nk = M.nouks(); S.nk = nk; S.nouks = { blanc: inst(nk.blanc, 28), bouches: nk.bouches.map((g) => inst(g, 28)) };
      for (const k of ['W', 'S']) { const g = nk[k], q = S.nouks[k] = {}; for (const part of ['corps', 'oreilles', 'pieds', 'iris', 'paupiere', 'coiffe']) q[part] = inst(g[part], 14); q.duvet = inst(g.duvet, 14, M.matDuvet(k)); }
      for (const k in CAP) { const d = M.modele(k); S.mailles[k] = { c: inst(d.corps, CAP[k]), p: d.part ? inst(d.part, CAP[k]) : null }; }
      S.ombres = j.ombres(72, S.dessus);
      const marque = (geo, n, op) => { geo.rotateX(-PI / 2); const mt = new T.MeshBasicMaterial({ transparent: true, opacity: op, depthWrite: false }); mt.userData.jx = 1; const m = new T.InstancedMesh(geo, JX.cachable(mt), n); m.frustumCulled = false; m.renderOrder = 2; S.dessus.add(m); m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0;
        m.userData.pose = new Set(); const poser = m.setMatrixAt.bind(m); m.setMatrixAt = (i, X) => { m.userData.pose.add(i); poser(i, X); }; return m; };
      S.marq = { point: marque(new T.CircleGeometry(.0125, 20), 64, .85), anneau: marque(new T.RingGeometry(.031, .0385, 32), 64, .9), fond: marque(new T.PlaneGeometry(.079, .079), 8, .42) };
      const bm = new T.MeshBasicMaterial({ transparent: true, opacity: .88, depthWrite: false, toneMapped: false }); bm.userData.jx = 1; S.boules = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), JX.cachable(bm), 160); S.boules.frustumCulled = false; S.boules.setColorAt(0, new T.Color(1, 1, 1)); S.boules.count = 0; S.dessus.add(S.boules);
      const om = new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: .75, depthWrite: false, blending: T.AdditiveBlending }); om.userData.jx = 1; const tg = new T.TorusGeometry(1, .045, 5, 36); tg.rotateX(PI / 2); S.anneaux = new T.InstancedMesh(tg, JX.cachable(om), 24); S.anneaux.frustumCulled = false; S.anneaux.count = 0; S.dessus.add(S.anneaux);
      interface_(); rebatir(); panneau(); regarder(S.th);
    },
    reveiller() { rien(); cligner(); regarder(S.th); S.occupe = false; S.spectacle = false; setTimeout(() => S && suite(), 300); },
    endormir() { S.gen++; arreter(); finirTout(); clearTimeout(S.riens); clearTimeout(S.clins); S.spectacle = false; S.occupe = false; S.tourne = false; S.glisse = null; S.dessus.position.y = 0; S.tiroir.position.set(0, 0, 0); S.tiroir.rotation.x = 0; rebatir(); },
    fermer() { if (S.url) URL.revokeObjectURL(S.url); S.ui.remove(); S = null; },
    etat: () => ({ th: Math.round(S.th / (PI / 2)) * (PI / 2), mode: S.mode, advE: S.advE, advD: S.advD, camp: S.camp, e: S.e, d: S.d }),
    pas(dt) {
      for (let i = 0; i < S.anims.length; i++) { const a = S.anims[i]; a.t += dt; if (a.t < 0) continue; const k = Math.min(1, a.t / a.d); a.f(k); if (k >= 1) { S.anims.splice(i--, 1); a.ok(); } }
      for (let i = 0; i < S.bulles.length; i++) { const b = S.bulles[i]; b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.g) b.vy -= b.g * dt; if (b.t > b.vie) S.bulles.splice(i--, 1); }
      for (let i = 0; i < S.ondes.length; i++) if ((S.ondes[i].t += dt) > .7) S.ondes.splice(i--, 1);
      const vif = S.anims.length > 0 || S.bulles.length > 0 || S.ondes.length > 0; if (!vif && S.avaitVif) { S.avaitVif = false; J.demander(); } else if (vif) S.avaitVif = true;
      return vif;
    },
    dessiner() {
      const X = new T.Matrix4(), Y = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(), s = new T.Vector3();
      const n = {}; for (const k in CAP) n[k] = 0; let no = 0;
      const nn = { W: 0, S: 0 }, nc = { W: 0, S: 0 }, nb = [0, 0, 0, 0]; let ny = 0;
      const Z = new T.Matrix4(), R = new T.Matrix4(), vue = new T.Vector3(-Math.sin(S.th), 0, Math.cos(S.th)), lacetVue = Math.atan2(-vue.z, vue.x), ecart = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const cible = S.sel ? S.sel.e : S.dernier ? { x: cx(S.dernier[1]), z: cz(S.dernier[1]) } : null;
      const ombre = (e, x, y, z, ray) => S.ombres.poser(no++, x, e.pris ? -EC.EP + .001 : .0008, z, ray * e.k, borne(1 - (y - (e.pris ? -EC.EP : 0)) * 3.5, .4, 1));
      /* un nouk : le corps, puis tout ce qui fait son visage et son humeur */
      const nouk = (e, x, y, z, cavalier, porte) => {
        const m = e.m, q = S.nouks[m], c = S.nk.NK[m], i = nn[m]; if (i >= 14) return; nn[m]++;
        /* il regarde surtout qui le regarde, un peu du côté où il va */
        const face = lacetVue + borne(ecart(e.yaw0 - lacetVue), -.7, .7) * .35, a = face + (e.yaw - e.yaw0), saut = !e.pris && y > .008 && !cavalier, peur = e.peur && !e.perdu;
        eu.set(e.rx, a, e.rz + (peur ? .14 : 0), 'YXZ'); qt.setFromEuler(eu); const G = 1.12, w = e.k * G / Math.sqrt(e.sy);
        X.compose(v.set(x, y, z), qt, s.set(w, e.k * e.sy * G, w));
        if (!saut) q.pieds.setMatrixAt(i, X);
        /* la frimousse se lève vers qui la regarde */
        X.multiply(R.makeTranslation(0, .021, 0)).multiply(Z.makeRotationZ(.36)).multiply(R.makeTranslation(0, -.021, 0));
        q.corps.setMatrixAt(i, X); q.duvet.setMatrixAt(i, X);
        const t = e.temp, ox = m === 'S' ? .0028 : 0;
        if (saut) q.pieds.setMatrixAt(i, Z.makeTranslation(-.004, -.003, 0).premultiply(X));
        const pivot = .045, incl = peur ? .75 : e.perdu ? .5 : e.fier ? -.18 : [0, .3, -.08, .16][t], haut = e.fier ? 1.14 : e.perdu ? .8 : 1;
        Z.makeTranslation(0, pivot, 0).multiply(R.makeScale(1, haut, 1)).multiply(R.makeRotationZ(m === 'S' ? incl * .4 : incl)).multiply(R.makeTranslation(0, -pivot, 0)); q.oreilles.setMatrixAt(i, Z.premultiply(X));
        const oe = S.nk.OEIL, grand = peur ? 1.14 : 1;
        Z.makeTranslation(oe[0] + ox, oe[1], 0).multiply(R.makeScale(grand, grand, grand)).multiply(R.makeTranslation(-oe[0], -oe[1], 0)); S.nouks.blanc.setMatrixAt(ny, Z.premultiply(X));
        /* les yeux suivent la partie */
        let dy = 0, dz = 0;
        if (cible && cible !== e && !peur) { const ax = cible.x - x, az = cible.z - z, d = Math.hypot(ax, az) + .02; dz = borne((ax * Math.sin(a) + az * Math.cos(a)) / d, -1, 1) * .0031; dy = -.0012; }
        else if (peur) dy = .001;
        q.iris.setMatrixAt(i, Z.makeTranslation(ox + (peur ? .0019 : 0), dy, dz).premultiply(X));
        const ouvert = e.perdu ? -1.5 : peur ? 1.75 : e.fier ? .8 : [1.5, 1.22, .98, .82][t], angle = mele(ouvert, -1.25, e.cligne);
        Z.makeTranslation(oe[0] + ox, oe[1], 0).multiply(R.makeScale(grand, grand, grand)).multiply(R.makeRotationZ(angle)); q.paupiere.setMatrixAt(i, Z.premultiply(X)); ny++;
        const bi = e.perdu ? 3 : peur ? 1 : e.fier ? 0 : t, gb = peur ? 1.35 : e.perdu ? 1.15 : 1;
        Z.makeTranslation(c.R * (e.perdu || peur ? 1.02 : 1.005), .0185, 0).multiply(R.makeScale(1, gb, gb)); S.nouks.bouches[bi].setMatrixAt(nb[bi]++, Z.premultiply(X));
        if (cavalier) q.coiffe.setMatrixAt(nc[m]++, X);
        if (!porte) ombre(e, x, y, z, .041);
      };
      const mettre = (e, x, y, z) => {
        const m = S.mailles[e.m], i = n[e.m]; if (i >= CAP[e.m]) return; n[e.m]++;
        /* le cadran du réveil suit le regard */
        eu.set(e.rx, e.yaw + (e.m === 'K' ? -S.th : 0), e.rz * (e.yaw0 ? -1 : 1), 'YXZ'); qt.setFromEuler(eu); const G = 1.08, w = e.k * G / Math.sqrt(e.sy);
        X.compose(v.set(x, y, z), qt, s.set(w, e.k * e.sy * G, w)); m.c.setMatrixAt(i, X);
        if (m.p) { const pivot = e.m === 'b' ? .092 : e.m === 'K' ? .085 : 0; const cosb = Math.cos(e.prz), sinb = Math.sin(e.prz);
          Y.makeRotationY(e.pry).multiply(R.makeRotationZ(e.prz)); const px = e.m === 'b' ? .012 : 0;
          Y.setPosition(px - (px * cosb - pivot * sinb), pivot - (px * sinb + pivot * cosb) + e.py, 0); if (e.pk !== 1) Y.scale(s.set(e.pk, e.pk, e.pk)); m.p.setMatrixAt(i, Y.premultiply(X)); }
        if (!e.flotte) ombre(e, x, y, z, e.m === 'p' ? .044 : .037);
      };
      for (const e of S.pieces) {
        if (!estNouk(e.m)) { mettre(e, e.x, e.y, e.z); continue; }
        nouk(e, e.x, e.y, e.z, false, false);
        if (e.dessus) { const d = e.dessus, haut = (e.m === 'W' ? .058 : .051) * e.sy * e.k, mt = e.monte || { x: e.x - .004 * Math.cos(lacetVue), y: e.y + haut, z: e.z + .004 * Math.sin(lacetVue) }; Object.assign(d, { yaw: e.yaw, yaw0: e.yaw0, rx: e.rx, rz: e.rz, sy: e.sy * .96, k: e.k * .78, fier: e.fier, peur: e.peur, perdu: e.perdu, cligne: d.cligne || 0 }); nouk(d, mt.x, mt.y, mt.z, !e.monte, true); }
      }
      for (const k of ['W', 'S']) { const q = S.nouks[k]; for (const part in q) { q[part].count = part === 'coiffe' ? nc[k] : nn[k]; q[part].instanceMatrix.needsUpdate = true; } }
      S.nouks.blanc.count = ny; S.nouks.blanc.instanceMatrix.needsUpdate = true; S.nouks.bouches.forEach((m, i) => { m.count = nb[i]; m.instanceMatrix.needsUpdate = true; });
      for (const k in CAP) for (const m of [S.mailles[k].c, S.mailles[k].p]) if (m) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; }
      for (let i = no; i < 72; i++) S.ombres.oter(i);
      const c = new T.Color(); let nbb = 0;
      for (const b of S.bulles) { if (b.t < 0 || nbb >= 160) continue; const a = Math.min(1, b.t * 6, (b.vie - b.t) * 3), ray = b.r * Math.max(.01, a); X.makeScale(ray, ray, ray).setPosition(b.x, b.y, b.z); S.boules.setMatrixAt(nbb, X); S.boules.setColorAt(nbb++, c.set(b.c)); }
      S.boules.count = nbb;
      S.ondes.forEach((o, i) => { const k = o.t / .7, w = .012 + .05 * k, ep = 1 - k; S.anneaux.setMatrixAt(i, X.makeScale(w, w * ep, w).setPosition(o.x, o.y + .02 * k, o.z)); }); S.anneaux.count = S.ondes.length; S.anneaux.instanceMatrix.needsUpdate = true; S.boules.instanceMatrix.needsUpdate = true; if (S.boules.instanceColor) S.boules.instanceColor.needsUpdate = true;
    },
    bas, bouge, haut
  });
  /* pour la pièce, et pour les essais */
  EC.basculer = () => basculer();
  EC.essai = { etat: () => S, jouer: (c) => jouer(c), reprendre: () => reprendre(), coups: () => (E() ? S.chess.moves({ verbose: true }).map((c) => c.from + c.to + (c.promotion || '')) : EC.dames.coups(S.dames).map((c) => [c.de, ...c.chemin])), fin: () => fin(), regler: (o) => { Object.assign(S, o); S.gen++; arreter(); finirTout(); S.occupe = false; if (o.th === undefined) S.th = maPlace(); rebatir(); panneau(); regarder(S.th); suite(); }, tourner: (th) => tourner(th) };
})(typeof window !== 'undefined' ? window : globalThis);
