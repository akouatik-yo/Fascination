/* Voyages — Laboratoire : verser. On amène un récipient au-dessus d'un autre (il se cale, bord au-dessus de l'ouverture) ;
   on l'incline en écartant le doigt : l'angle vient de la position du doigt autour du bord. Le débit suit l'inclinaison et le niveau.
   Double appui : versement assisté d'une petite dose. Les quantités passent par la chimie de C ; le filet visible est celui du moteur. */
(function () {
  'use strict';
  var LB = window.LB, S = LB.scene, T = LB.TYPES, G = LB.gestes, clamp = LB.clamp;
  var flush = {}; // transferts cumulés (src→cible), appliqués à la chimie par petits paquets

  function ouvert(c) { var t = T[c.type]; return t.vol > 0 && !t.appareil && !t.outil && !c.bouche && !(t.pipette); }
  function source(o) { var t = T[o.type]; if (!ouvert(o) && !(t.outil === 'spatule')) return null; if (t.outil === 'spatule') return o.contenu.solides.length ? 'solide' : null; if (o.contenu.liquides.length) return 'liquide'; if (o.contenu.solides.length) return 'solide'; return null; }
  function rimLocal(o, dir) { var t = T[o.type]; if (t.outil === 'spatule') return { x: 0, y: -2 }; var b = S.bouche(o); return { x: b.x - o.x + dir * b.demi, y: b.y - o.y }; }
  function rot(v, a) { var c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; }
  function seuil(o, genre) { var t = T[o.type]; if (genre === 'solide') return t.outil === 'spatule' ? 0.55 : 0.85; var f = clamp(LB.contenu.volume(o.contenu) / (t.vol || 1), 0.02, 1); return 0.2 + 1.2 * Math.pow(1 - f, 1.1); }
  function debitFormule(o, th, genre) {
    var t = T[o.type]; if (genre === 'solide') return t.outil === 'spatule' ? 3.2 * (th - 0.55) : Math.min(14, 9 * (th - 0.85));
    var thr = seuil(o, 'liquide'); if (th <= thr) return 0; var b = S.bouche(o), larg = clamp(b.demi / (S.L.pxCm * 2.5), 0.2, 1); return Math.min(110, 120 * (th - thr)) * larg;
  }
  function cibleProche(o, dir) {
    var rl = rimLocal(o, dir), Rx = o.x + rl.x, Ry = o.y + rl.y, best = null, bd = 1e9, pc = S.L.pxCm;
    S.objs.forEach(function (c) {
      if (c === o || c.tenu || !ouvert(c)) return; var m = S.bouche(c), dx = Rx - m.x, dy = Ry - m.y;
      if (Math.abs(dx) > Math.max(m.demi * 1.5 + 14, 46) || dy < -10 * pc || dy > 1.5 * pc) return; var d = Math.abs(dx) + Math.abs(dy) * 0.6; if (d < bd) { bd = d; best = { c: c, m: m }; }
    }); return best;
  }

  /* pendant la saisie : place l'objet s'il est calé ; renvoie vrai si c'est le cas */
  G.versementMise = function (h, px, py) {
    var o = h.o, gen = source(o); if (!gen || T[o.type].filtre) { h.snap = null; return false; }
    var sn = h.snap;
    if (!sn) {
      var dir = 0, cands = [1, -1].map(function (d) { var c = cibleProche(o, d); return c && { d: d, c: c, dist: Math.abs(c.m.x - o.x) }; }).filter(Boolean);
      if (!cands.length) return false; cands.sort(function (a, b) { return a.dist - b.dist; }); var k = cands[0];
      // le côté du bord : celui qui fait face à la cible
      var dd = k.c.m.x >= o.x ? 1 : -1, c2 = cibleProche(o, dd); if (!c2) return false;
      var rl = rimLocal(o, dd), pc = S.L.pxCm, P = { x: c2.m.x - dd * c2.m.demi * 0.35, y: c2.m.y - 3.0 * pc };
      var Gx = (px - o.x) - rl.x, Gy = (py - o.y) - rl.y, a0 = Math.atan2(Gy, Gx);
      sn = h.snap = { off: { x: 0, y: 0 }, cible: c2.c, dir: dd, rl: rl, P: P, G: { x: Gx, y: Gy }, a0: a0, th: 0, th0: null, gen: gen };
      LB.son.jouer('tink', .4);
    }
    var vx = px - sn.P.x, vy = py - sn.P.y; if (Math.hypot(vx, vy) > T[o.type].hCm * S.L.pxCm * 1.9 + 60) { h.snap = null; return false; }
    var raw = sn.dir * (Math.atan2(vy, vx) - sn.a0); raw = Math.atan2(Math.sin(raw), Math.cos(raw));
    if (sn.th0 == null) sn.th0 = raw; var th = clamp(raw - sn.th0, 0, 2.3); sn.cible = sn.cible; sn.th += (th - sn.th) * 0.35;
    var a = sn.dir * sn.th, r = rot(sn.rl, a); o.angle = a; sn.px = px; sn.py = py;
    recaler(sn, o);
    o.x = sn.P.x - r.x + sn.off.x; o.y = sn.P.y - r.y + sn.off.y; sn.lastBec = true;
    return true;
  };
  G.versementFin = function (h) { var sn = h.snap; if (sn && LB.fx && LB.fx.verser) LB.fx.verser(h.o.id, null, 0); h.snap = null; flushTout(); };

  /* le moteur dit où le bord est vraiment à l'écran et où est l'ouverture visée : on recale pour que le filet tombe dedans */
  function recaler(sn, o) {
    var fx = LB.fx; if (!fx || !fx.infos || sn.th < 0.05) return; var inf = fx.infos(o.id), ci = fx.infos(sn.cible.id); if (!inf || !inf.bec) return;
    var tx = ci && ci.ouverture ? ci.ouverture.x : sn.P.x, ty = (ci && ci.ouverture ? ci.ouverture.y : sn.P.y + 3 * S.L.pxCm) - 2.6 * S.L.pxCm, sg = sn.dir;
    tx -= sg * Math.min(10, (ci && ci.ouverture ? ci.ouverture.l : 20) * 0.12);
    sn.off.x = clamp(sn.off.x + (tx - inf.bec.x) * 0.45, -90, 90); sn.off.y = clamp(sn.off.y + (ty - inf.bec.y) * 0.25, -60, 60);
  }
  /* transfert de q (mL ou g) de src vers cible ; renvoie les effets déclenchés */
  function transfert(src, cible, q, genre) {
    var cle = src.id + '>' + cible.id, f = flush[cle] || (flush[cle] = { src: src, cible: cible, liq: [], sol: [], t: 0 });
    var out = genre === 'solide' ? LB.contenu.preleverSolide(src, q) : LB.contenu.prelever(src, q);
    out.forEach(function (x) { var l = genre === 'solide' ? f.sol : f.liq, e = l.filter(function (y) { return y.id === x.id; })[0]; if (e) e.q += x.volume || x.masse; else l.push({ id: x.id, q: x.volume || x.masse }); });
    if (genre === 'solide') cible._depuis = 'versement'; else if (!cible._depuis) cible._depuis = 'versement';
  }
  function appliquer(f) {
    var C = f.cible, ordre = null; f.liq.concat(f.sol).forEach(function (x) {
      var R = LB.contenu.reactif(x.id), ctx = { ordre: ordre, flamme: false, ferme: C.bouche ? 'bouchon' : null, verse: true, agite: C.agite || 0 };
      if (R.acide > 0 || (R.pictos && R.pictos.indexOf('corrosif') >= 0)) ctx.ordre = LB.contenu.volume(C.contenu) > 0 ? 'acide_dans_eau' : null; if ((x.id === 'eau' || x.id === 'eau_chaude') && C.contenu.liquides.some(function (l) { var r2 = LB.contenu.reactif(l.id); return r2.acide > 0.5; })) ctx.ordre = 'eau_dans_acide';
      var r = LB.contenu.ajouter(C, x.id, x.q, ctx); r.effets.forEach(function (e) { S.programmerEffet(C, e); }); r.messages.forEach(function (m) { LB.toast(m, 5200); });
    }); S.dirty = true; if (S.sel === C || S.sel === f.src) S.majInfos();
  }
  function flushTout(force) { Object.keys(flush).forEach(function (k) { var f = flush[k]; if (force || f.t > 0.12) { appliquer(f); delete flush[k]; } }); }

  /* chaque image : versement sous le doigt, assisté, vidage */
  G.pasVersement = function (dt) {
    Object.keys(flush).forEach(function (k) { flush[k].t += dt; });
    var h = G.h;
    if (h && h.snap && h.o.tenu) {
      var sn = h.snap, o = h.o, th = sn.th, gen = sn.gen, Q = 0;
      if (LB.fx && LB.fx.infos && gen === 'liquide') { var inf = LB.fx.infos(o.id); Q = inf ? Math.min(inf.debitVersable || 0, 85) : debitFormule(o, th, gen); } else Q = debitFormule(o, th, gen);
      verser(o, sn.cible, Q, gen, dt, sn);
    }
    if (G.auto) pasAuto(dt);
    flushTout();
    S.objs.forEach(function (o) { if (o.secoue > 0) { o.secoue -= dt; o.angle = Math.sin(S.t * 38) * 0.06 * Math.min(1, o.secoue); if (o.secoue <= 0) { o.agite = 0; o.angle = 0; } } });
  };
  function verser(o, cible, Q, gen, dt, sn) {
    if (Q <= 0.01) { if (LB.fx && LB.fx.verser && sn && sn.coule) LB.fx.verser(o.id, null, 0); if (sn) { sn.coule = false; } return; }
    var q = Q * dt, dst = cible; o.flux = Q;
    if (gen === 'liquide' && LB.fx && LB.fx.verser) { var r = LB.fx.verser(o.id, cible.id, Q); if (r) { if (r.cible == null) dst = null; else if (r.cible !== cible.id) dst = S.trouver(r.cible) || cible; } }
    if (sn) { if (!sn.coule) { sn.coule = true; LB.son.jouer('verse', 0.5); } sn.snd = (sn.snd || 0) - dt; if (sn.snd <= 0) { sn.snd = 0.22; LB.son.jouer('verse', 0.15 + Q / 200); } }
    var dispo = gen === 'solide' ? LB.contenu.masseSolide(o.contenu) : LB.contenu.volume(o.contenu); q = Math.min(q, dispo);
    if (!dst) { gen === 'solide' ? LB.contenu.preleverSolide(o, q) : LB.contenu.prelever(o, q); if (sn && !sn.toastee) { sn.toastee = true; LB.toast('Ça coule à côté ! Place mieux le bord au-dessus de l\'ouverture.'); } S.dirty = true; return; }
    // trop-plein
    var cap = T[dst.type].vol || 1e9, v = LB.contenu.volume(dst.contenu) + LB.contenu.masseSolide(dst.contenu) * 0.5; if (v + q > cap * 1.02) { var perte = v + q - cap * 1.02; if (perte > 0 && !(sn && sn.deborde)) { if (sn) sn.deborde = true; LB.toast('Ça déborde !'); } q = Math.max(0, cap * 1.02 - v); }
    if (q > 0) transfert(o, dst, q, gen); else { gen === 'solide' ? LB.contenu.preleverSolide(o, 0.01) : LB.contenu.prelever(o, Math.min(dt * Q, dispo)); }
    S.dirty = true;
  }

  /* ---------- versement assisté (double appui) : va au récipient le plus proche, verse une dose, revient ---------- */
  G.assister = function (o) {
    if (G.auto || G.h) return; if (o.bouche && (T[o.type].flacon || T[o.type].etiq || T[o.type].bouchon)) { o.bouche = false; LB.son.jouer('pop', .5); S.dirty = true; S.majBarre(); } var gen = source(o); if (!gen) { LB.toast(T[o.type].vol ? 'Rien à verser ici.' : ''); return; }
    var dir = 1, best = null, bd = 1e9; S.objs.forEach(function (c) { if (c === o || !ouvert(c) || c.sur === o.id) return; var d = Math.abs(c.x - o.x); if (d < bd) { bd = d; best = c; } });
    if (!best) { LB.toast('Pose d\'abord un récipient ouvert à côté.'); return; }
    dir = best.x >= o.x ? 1 : -1; var tot = gen === 'solide' ? LB.contenu.masseSolide(o.contenu) : LB.contenu.volume(o.contenu), dose = gen === 'solide' ? Math.min(tot, 2) : Math.min(tot, Math.max(5, Math.round((T[o.type].vol || 100) * 0.04))), rl = rimLocal(o, dir), m = S.bouche(best), pc = S.L.pxCm;
    LB.annul.noter(); o.tenu = true; o.sur = null; S.objs.forEach(function (c) { if (c.sur === o.id) c.sur = null; });
    G.auto = { off: { x: 0, y: 0 }, cible: best, o: o, c: best, dir: dir, rl: rl, P: { x: m.x - dir * m.demi * 0.35, y: m.y - 3.0 * pc }, ph: 0, t: 0, dose: dose, fait: 0, gen: gen, x0: o.x, y0: o.y, th: 0, snap: { coule: false } };
  };
  function pasAuto(dt) {
    var A = G.auto, o = A.o; A.t += dt; var e = function (u) { return u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u); };
    if (A.ph === 0) { var u = e(A.t / 0.45), r = rot(A.rl, 0); o.x = A.x0 + (A.P.x - A.rl.x - A.x0) * u; o.y = A.y0 + (A.P.y - A.rl.y - A.y0) * u; o.angle = 0; if (A.t >= 0.45) { A.ph = 1; A.t = 0; } }
    else if (A.ph === 1) { // inclinaison jusqu'à ce que ça coule, puis on ajuste pour une dose en ~1,5 s
      var thMax = 2.1, cible = clamp(seuil(o, A.gen) + 0.35, 0.3, thMax); A.th += (cible - A.th) * Math.min(1, dt * 3.5); var a = A.dir * A.th, r2 = rot(A.rl, a); o.angle = a; recaler(A, o); o.x = A.P.x - r2.x + A.off.x; o.y = A.P.y - r2.y + A.off.y;
      var Q = LB.fx && LB.fx.infos && A.gen === 'liquide' ? Math.min((LB.fx.infos(o.id) || {}).debitVersable || 0, 85) : debitFormule(o, A.th, A.gen); Q = Math.min(Q, A.dose / 0.9);
      if (Q > 0.01) { var q = Math.min(Q * dt, A.dose - A.fait); A.fait += q; verser(o, A.c, q / dt, A.gen, dt, A.snap); }
      if (A.fait >= A.dose - 0.01 || A.t > 5) { A.ph = 2; A.t = 0; A.th1 = A.th; if (LB.fx && LB.fx.verser) LB.fx.verser(o.id, null, 0); }
    } else { var u2 = e(A.t / 0.45), th = A.th1 * (1 - u2), r3 = rot(A.rl, A.dir * th), px = A.P.x - r3.x, py = A.P.y - r3.y; o.angle = A.dir * th; o.x = px + (A.x0 - px) * u2; o.y = py + (A.y0 - py) * u2; if (A.t >= 0.45) { G.auto = null; o.angle = 0; G.poser(o); flushTout(true); } }
  }
})();
