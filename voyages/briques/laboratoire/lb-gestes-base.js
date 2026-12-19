/* Voyages — Laboratoire : gestes de base (toucher, saisir, déplacer, poser avec aimantation, double appui).
   LB.gestes.h = la saisie en cours { o, id, gx, gy, t0, x0, y0, bouge, snap, hist }. Les gestes spécialisés sont dans lb-gestes-versement.js et lb-gestes-outils.js. */
(function () {
  'use strict';
  var LB = window.LB, S = LB.scene, T = LB.TYPES, clamp = LB.clamp, $ = LB.$;
  var G = LB.gestes = { h: null, dernierTap: null, hooks: [] };

  function pos(e) { var r = $('#scene').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  G.toucher = function (x, y) {
    var fond = function (o) { var f = T[o.type].famille; return f === 'appareil' || f === 'support' ? 1 : 0; }, l = S.objs.slice().sort(function (a, b) { return fond(a) - fond(b) || b.y - a.y; });
    for (var i = 0; i < l.length; i++) {
      var o = l[i], g = S.geom(o), pad = 8, mw = Math.max(0, 44 - g.w) / 2, mh = Math.max(0, 44 - g.h) / 2;
      if (x >= g.x0 - pad - mw && x <= g.x0 + g.w + pad + mw && y >= g.y0 - pad - mh && y <= g.yb + 6 + mh) { // les objets creux : seulement le contour, pas les trous trop grands
        return o;
      }
    }
    return null;
  };
  /* appareil ou support sous un objet : renvoie { a, y, x } (la position où il se pose) ou null */
  G.supports = function (o) {
    var t = T[o.type], best = null, bd = 1e9; if (t.appareil || t.famille === 'support' || t.outil) return null;
    var g0 = S.geom(o);
    S.objs.forEach(function (a) {
      if (a === o) return; var ta = T[a.type]; if (!ta.dessus) return;
      if (ta.appareil === 'centrifugeuse' && o.type !== 'tube-essai') return; if (a.type === 'portoir' && o.type !== 'tube-essai' && o.type !== 'eprouvette-torsadee') return;
      if (ta.appareil === 'agitateur' && !t.vol) return; if (ta.appareil === 'bunsen' && !t.vol) return;
      var ga = S.geom(a), py = ga.y0 + ga.h * ta.dessus.y - (ta.appareil === 'bunsen' ? 3.8 * S.L.pxCm * ga.k : 0), xa0 = ga.x0 + ga.w * ta.dessus.x0, xa1 = ga.x0 + ga.w * ta.dessus.x1, px = o.x;
      if (a.type === 'portoir' || ta.appareil === 'centrifugeuse') { var n = ta.appareil ? 2 : 4, sl = []; for (var i = 0; i < n; i++) sl.push(ga.x0 + ga.w * (ta.appareil ? 0.35 + i * 0.3 : 0.2 + i * 0.2)); var occ = S.objs.filter(function (c) { return c !== o && c.sur === a.id; }).map(function (c) { return c.x; });
        sl = sl.filter(function (s) { return occ.every(function (x) { return Math.abs(x - s) > 8; }); }); if (!sl.length) return; sl.sort(function (u, v) { return Math.abs(u - px) - Math.abs(v - px); }); px = sl[0]; xa0 = px - ga.w * 0.1; xa1 = px + ga.w * 0.1; }
      var marge = g0.w * 0.25; if (o.x < xa0 - marge || o.x > xa1 + marge) return;
      var dy = Math.abs(o.y - py); if (dy > Math.max(70, g0.h * 0.55)) return;
      var d = dy + Math.abs(o.x - px) * 0.5; if (d < bd) { bd = d; best = { a: a, y: py, x: ta.appareil && ta.appareil !== 'centrifugeuse' ? clamp(o.x, xa0, xa1) : px }; }
    });
    return best;
  };
  G.poser = function (o) {
    var t = T[o.type], L = S.L, g = S.geom(o); o.angle = 0; o.tenu = false; o.sur = null; o.sous = o.type === 'entonnoir' ? null : o.sous;
    // l'entonnoir se pose sur un récipient
    if (t.filtre) { var cible = null, bd = 1e9; S.objs.forEach(function (c) { var tc = T[c.type]; if (c === o || !tc.vol || tc.appareil || tc.filtre || tc.outil) return; var m = S.bouche(c), d = Math.abs(o.x - m.x) + Math.abs(o.y - m.y) * 0.4; if (d < bd && d < Math.max(110, g.w * 1.5)) { bd = d; cible = c; } }); if (cible) { var m = S.bouche(cible); o.x = m.x; o.y = m.y + g.h * 0.25; o.sur = cible.id; o.sous = cible.id; o.prof = cible.prof; LB.son.jouer('tink', .5); return; } }
    var sp = G.supports(o);
    if (sp) { o.x = sp.x; o.y = sp.y; o.sur = sp.a.id; o.prof = sp.a.prof; LB.son.jouer('tink', .5); S.majBarre(); return; }
    // la paillasse : on retombe à la profondeur la plus proche
    o.prof = clamp((o.y - L.yb) / L.prof, 0, 1); o.y = S.bancY(o.prof); var g2 = S.geom(o), min = g2.w / 2 + 4;
    for (var it = 0; it < 6; it++) { var moved = false; S.objs.forEach(function (c) { if (c === o || c.sur || c.sous || Math.abs(c.prof - o.prof) > 0.4) return; var gc = S.geom(c), need = (g2.w + gc.w) / 2 * 0.8, dx = o.x - c.x; if (Math.abs(dx) < need) { o.x = c.x + (dx >= 0 ? need : -need); moved = true; } }); o.x = clamp(o.x, min, L.w - min); if (!moved) break; }
    // chute : de la hauteur où on l'a lâché
    o.chute = Math.max(0, 0); LB.son.jouer('tic', .35);
    S.majBarre();
  };

  /* ---------- pointeurs ---------- */
  function down(e) {
    var sc = $('#scene'); if (e.target.closest && e.target.closest('#actions,#guide,#tiroir')) return; if (G.h) return;
    var p = pos(e), o = G.toucher(p.x, p.y); $('#tiroir').hidden = true;
    if (!o) { if (S.sel) S.choisir(null); return; }
    sc.setPointerCapture && sc.setPointerCapture(e.pointerId);
    var g = S.geom(o); G.h = { o: o, id: e.pointerId, gx: p.x - o.x, gy: p.y - o.y, t0: performance.now(), x0: p.x, y0: p.y, bouge: false, hist: [], snap: null, px: p.x, py: p.y };
    e.preventDefault();
  }
  function move(e) {
    var h = G.h; if (!h || e.pointerId !== h.id) return; var p = pos(e), o = h.o, L = S.L;
    h.px = p.x; h.py = p.y; var now = performance.now(); h.hist.push([now, p.x, p.y]); if (h.hist.length > 20) h.hist.shift();
    if (!h.bouge) { if (Math.hypot(p.x - h.x0, p.y - h.y0) < 9) return; h.bouge = true; LB.annul.noter(); o.tenu = true; var ok = o.sur; o.sur = null; if (o.sous) o.sous = null; h.porte = S.objs.filter(function (c) { return c.sur === o.id; }).map(function (c) { return { c: c, dx: c.x - o.x, dy: c.y - o.y }; }); h.porte.forEach(function (q) { q.c.sur = o.id; }); S.choisir(o); if (o.bouche && T[o.type].flacon) { o.bouche = false; LB.son.jouer('pop', .5); S.dirty = true; S.majBarre(); } if (T[o.type].outil && LB.gestes.outilPrise) LB.gestes.outilPrise(h); }
    var tr = G.mise ? false : false;
    if (LB.gestes.versementMise && LB.gestes.versementMise(h, p.x, p.y)) { /* le versement place l'objet */ }
    else { o.angle = 0; o.x = clamp(p.x - h.gx, 10, L.w - 10); o.y = clamp(p.y - h.gy, 30, L.h - 4); }
    h.porte.forEach(function (q) { q.c.x = o.x + q.dx; q.c.y = o.y + q.dy; });
    G.secouage(h);
  }
  function up(e) {
    var h = G.h; if (!h || e.pointerId !== h.id) return; var o = h.o, t = performance.now() - h.t0; G.h = null;
    if (h.bouge) {
      if (LB.gestes.versementFin) LB.gestes.versementFin(h);
      if (T[o.type].outil && LB.gestes.outilPose && LB.gestes.outilPose(h)) { o.tenu = false; h.porte.forEach(function (q) { q.c.sur = o.id; }); S.dirty = true; return; }
      G.poser(o); h.porte.forEach(function (q) { q.c.x = o.x + q.dx; q.c.y = o.y + q.dy; q.c.sur = o.id; q.c.prof = o.prof; }); S.dirty = true;
    } else if (t < 450) {
      var now = performance.now(), dt = G.dernierTap;
      if (dt && dt.o === o && now - dt.t < 400) { G.dernierTap = null; G.doubleAppui(o); }
      else { G.dernierTap = { o: o, t: now }; S.choisir(o); LB.son.jouer('tic', .25); }
    }
  }
  /* double appui : appareil → première action ; récipient → versement assisté dans le récipient le plus proche */
  G.doubleAppui = function (o) {
    var t = T[o.type]; S.choisir(o);
    if (t.appareil) { var a = LB.APPAREILS[t.appareil].actions(o, S.ctxApp(o))[0]; if (a) G.action(o, a.id); }
    else if (LB.gestes.assister) LB.gestes.assister(o);
  };
  /* secouer : trois inversions rapides de direction pendant la saisie */
  G.secouage = function (h) {
    var o = h.o, H = h.hist; if (H.length < 8 || h.snap) return; var rev = 0, last = 0, now = H[H.length - 1][0];
    for (var i = 1; i < H.length; i++) { var dx = H[i][1] - H[i - 1][1]; if (now - H[i][0] > 700 || Math.abs(dx) < 6) continue; var s = dx > 0 ? 1 : -1; if (last && s !== last) rev++; last = s; }
    if (rev >= 3 && LB.gestes.secouer && (!h.dernierSec || now - h.dernierSec > 900)) { h.dernierSec = now; LB.gestes.secouer(o, 0.9); }
  };
  document.addEventListener('DOMContentLoaded', function () {
    var sc = $('#scene'); sc.addEventListener('pointerdown', down); sc.addEventListener('pointermove', move); sc.addEventListener('pointerup', up); sc.addEventListener('pointercancel', up);
    sc.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  /* mouvement et chute après le lâcher */
  G.pas = function (dt) {
    S.objs.forEach(function (o) { if (!o.tenu && o.angle && !o.auto) { o.angle *= Math.max(0, 1 - dt * 10); if (Math.abs(o.angle) < 0.01) o.angle = 0; } });
    if (G.pasVersement) G.pasVersement(dt); if (G.pasOutils) G.pasOutils(dt);
    if (S.sel && S.sel.tenu === false && T[S.sel.type].appareil && T[S.sel.type].appareil === 'balance') S.majInfos();
  };
  /* actions de la barre : appareils et récipients */
  G.action = function (o, id) {
    var t = T[o.type];
    if (t.appareil) { LB.APPAREILS[t.appareil].agir(o, id, S.ctxApp(o)); S.majBarre(); return; }
    if (id === 'ranger') { LB.annul.noter(); S.retirer(o); LB.son.jouer('tic'); return; }
    if (id === 'bouchon') { LB.annul.noter(); o.bouche = !o.bouche; LB.son.jouer('pop', .6); S.dirty = true; S.majBarre(); return; }
    if (id === 'vider') { LB.annul.noter(); o.contenu = LB.contenu.neuf(); S.dirty = true; LB.toast('Vidé dans l\'évier.'); LB.son.jouer('verse', .5); S.majBarre(); return; }
    if (id === 'secouer') { G.secouer(o, 0.8); return; }
    if (LB.gestes.actionOutil && LB.gestes.actionOutil(o, id)) return;
    if (LB.echange && LB.echange.action && LB.echange.action(o, id)) return;
  };
  G.secouer = function (o, k) {
    LB.annul.noter(); o.agite = 1; o.secoue = 1.6; LB.son.jouer('zzz', .6); if (LB.fx && LB.fx.secouer) LB.fx.secouer(o.id, k);
    if (!o.bouche && LB.contenu.volume(o.contenu) > (T[o.type].vol || 1) * 0.55) { LB.contenu.prelever(o, T[o.type].vol * 0.08); LB.toast('Ça déborde un peu : il vaut mieux boucher avant de secouer.'); }
    S.dirty = true;
  };
  LB.gestes.secouer = G.secouer;
})();
