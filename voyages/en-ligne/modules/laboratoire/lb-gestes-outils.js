/* Voyages — Laboratoire : outils à main. Pipette (poire : appuie, plonge, relâche pour aspirer ; appuie au-dessus pour une goutte),
   spatule (on charge de poudre en la plongeant dans un pot, on verse en l'inclinant), test de flamme (spatule chargée dans la flamme). */
(function () {
  'use strict';
  var LB = window.LB, S = LB.scene, T = LB.TYPES, G = LB.gestes, clamp = LB.clamp;
  var SEL = { sel: 'Na', kcl: 'K', licl: 'Li', cacl2: 'Ca', srcl2: 'Sr', bacl2: 'Ba', cuso4: 'Cu', cucl2: 'Cu', acide_borique: 'B' };
  LB.SEL_FLAMME = SEL;

  function contenant(o, marge) { // récipient ouvert dont l'ouverture est sous la pointe de l'outil (x,y = pointe)
    var best = null, bd = 1e9; S.objs.forEach(function (c) { var t = T[c.type]; if (c === o || !t.vol || t.appareil || t.outil || t.pipette && false) return; if (t.pipette) return; var m = S.bouche(c), g = S.geom(c), dx = Math.abs(o.x - m.x); if (dx > m.demi * (marge || 1.1) + 6) return; if (o.y < m.y - S.L.pxCm * 4 || o.y > g.yb + g.h * 0.35) return; if (dx < bd) { bd = dx; best = c; } }); return best;
  }
  function lameProche(o) { return S.objs.filter(function (c) { if (!T[c.type].lame || c.tenu) return false; var g = S.geom(c); return Math.abs(o.x - c.x) < g.w * 0.6 && o.y > g.y0 - S.L.pxCm * 4 && o.y < g.yb + S.L.pxCm * 2.5; })[0] || null; }
  function pointeDansLiquide(o, c) { var v = LB.contenu.volume(c.contenu); if (!v) return false; var s = S.surfaceMonde(c); return o.y >= s.y - 2; }

  /* à la saisie / au lâcher */
  G.outilPrise = function (h) { var o = h.o; if (o.dans) { o.dans = null; } };
  G.outilPose = function (h) {
    var o = h.o, t = T[o.type]; o.tenu = false; o.angle = 0.0;
    var c = contenant(o, 1.0);
    if (t.pipette) {
      if (c) { var m = S.bouche(c), g = S.geom(c), v = LB.contenu.volume(c.contenu), s = S.surfaceMonde(c); o.x = clamp(o.x, m.x - m.demi * 0.7, m.x + m.demi * 0.7); o.y = v ? Math.min(g.yb - 6, Math.max(s.y + 10, m.y + S.L.pxCm * 1.2)) : Math.min(g.yb - 6, m.y + S.L.pxCm * 4); o.dans = c.id; o.angle = clamp((o.x - m.x) / Math.max(1, m.demi) * 0.12, -0.12, 0.12); o.sur = null; o.prof = c.prof; LB.son.jouer('tink', .4); S.majBarre(); return true; }
      var la = lameProche(o); if (la) { var gl = S.geom(la); o.x = gl.x0 + gl.w * 0.36; o.y = gl.y0 - 1; o.dans = la.id; o.sur = null; o.prof = la.prof; LB.son.jouer('tink', .4); S.majBarre(); return true; }   // au-dessus d'une lame : la pointe se place sur le verre (la paillasse la repoussait à côté)
      return false; // posée sur la paillasse (G.poser)
    }
    if (t.outil === 'spatule') {
      if (c && ouvertPoudre(c)) { var m2 = S.bouche(c), g2 = S.geom(c); o.x = clamp(o.x, m2.x - m2.demi * 0.7, m2.x + m2.demi * 0.7); o.y = Math.min(g2.yb - 6, m2.y + S.L.pxCm * 3); o.angle = 0.18; o.dans = c.id; charger(o, c); return true; }
      return false;
    }
    return false;
  };
  function ouvertPoudre(c) { return !c.bouche; }
  function charger(o, c) {
    if (!c.contenu.solides.length) { LB.toast('Pas de poudre dans ce récipient.'); return; }
    if (LB.contenu.masseSolide(o.contenu) > 0) { LB.toast('La spatule est déjà chargée : vide-la d\'abord.'); return; }
    LB.annul.noter(); var out = LB.contenu.preleverSolide(c, 0.8); out.forEach(function (x) { o.contenu.solides.push({ id: x.id, masse: x.masse }); }); S.dirty = true; LB.son.jouer('tic', .5); LB.toast('Spatule chargée. Amène-la au-dessus d\'un récipient et incline-la.', 2200);
  }

  /* la poire : appuyer, relâcher */
  G.poire = function (o, sens) {
    var t = T[o.type]; if (!t.pipette) return; var p = o.poire = o.poire || {};
    if (sens === 'down') {
      p.t0 = S.t; p.appuyee = true; p.charge0 = LB.contenu.volume(o.contenu) > 0.01; p.goutte = 0; p.cont = false;
      if (p.charge0) goutte(o);
    } else if (p.appuyee) {
      p.appuyee = false; var dur = S.t - p.t0;
      if (!p.charge0) { var c = o.dans ? S.trouver(o.dans) : null; if (c && pointeDansLiquide(o, c)) { var q = clamp(dur * 1.6, 0.4, t.pipette - LB.contenu.volume(o.contenu)); aspirer(o, c, q); } else LB.toast('Plonge la pointe dans le liquide avant de relâcher la poire.', 2600); }
    }
  };
  function aspirer(o, c, q) {
    LB.annul.noter(); var out = LB.contenu.prelever(c, q), n = 0; out.forEach(function (x) { n += x.volume; LB.contenu.ajouter(o, x.id, x.volume, { aspire: true }); }); LB.son.jouer('bulle', .5); S.dirty = true; if (S.sel === c || S.sel === o) S.majInfos(); if (!n) LB.toast('Il n\'y a rien à aspirer.');
  }
  function goutte(o) {
    var vol = Math.min(0.12, LB.contenu.volume(o.contenu)); if (vol <= 0) return; var cible = o.dans ? S.trouver(o.dans) : null, dansLiq = cible && pointeDansLiquide(o, cible);
    if (!cible) cible = contenant(Object.assign({}, o, { y: o.y - S.L.pxCm * 0.5 }), 1.0); // au-dessus d'une ouverture
    var out = LB.contenu.prelever(o, vol), R = out[0] && LB.contenu.reactif(out[0].id);
    if (cible && LB.echange && LB.echange.accepte && LB.echange.accepte(cible)) { out.forEach(function (x) { LB.echange.recevoir(cible, x.id, x.volume); }); LB.son.jouer('tink', .5); S.dirty = true; return; }
    if (cible && T[cible.type].vol) {
      if (!dansLiq && LB.fx && LB.fx.goutte && R) LB.fx.goutte(o.id, cible.id, { couleur: R.couleur, opacite: R.opacite });
      LB.annul.noter(); out.forEach(function (x) { var r = LB.contenu.ajouter(cible, x.id, x.volume, { goutte: true, ferme: cible.bouche ? 'bouchon' : null }); r.effets.forEach(function (e) { S.programmerEffet(cible, e); }); r.messages.forEach(function (mm) { LB.toast(mm, 5200); }); });
      cible._depuis = 'goutte'; LB.son.jouer('tink', .4);
    } else { LB.son.jouer('tink', .2); }
    S.dirty = true; if (S.sel === cible) S.majInfos();
  }
  G.pasOutils = function (dt) {
    S.objs.forEach(function (o) { var p = o.poire; if (p && p.appuyee && p.charge0 && S.t - p.t0 > 0.4) { p.goutte += dt; if (p.goutte > 0.1) { p.goutte = 0; goutte(o); } } });
  };
  G.actionOutil = function (o, id) { if (id === 'poire') return true; return false; };
  G.actionsEn = function (o, l) {
    var t = T[o.type];
    if (t.pipette) { for (var i = 0; i < l.length; i++) if (l[i].id === 'poire') l[i] = { id: 'poire', txt: 'Poire (appuie)', fort: true, tenir: true }; if (LB.contenu.volume(o.contenu) > 0.01) l.push({ id: 'viderpip', txt: 'Vider la pipette' }); }
    if (t.outil === 'spatule' && LB.contenu.masseSolide(o.contenu) > 0) l.push({ id: 'viderpip', txt: 'Vider la spatule' });
    return l;
  };
  var ancien = G.action; G.action = function (o, id) { if (id === 'viderpip') { LB.annul.noter(); o.contenu = LB.contenu.neuf(); S.dirty = true; LB.son.jouer('tic'); S.majBarre(); return; } return ancien(o, id); };

  /* dessin : tas de poudre sur la spatule */
  S.surcouche = function (g) {
    S.objs.forEach(function (o) {
      var t = T[o.type]; if (t.outil !== 'spatule') return; var m = LB.contenu.masseSolide(o.contenu); if (m <= 0) return; var gm = S.geom(o), R = LB.contenu.reactif(o.contenu.solides[0].id);
      g.save(); g.translate(o.x, o.y); g.rotate(o.angle || 0); g.fillStyle = R.couleur || '#eee'; g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, -gm.h * 0.05, gm.w * 0.32, gm.h * 0.05 + m * 1.2, 0, Math.PI, 0); g.fill(); g.stroke(); g.restore();
    });
  };
  /* test de flamme : spatule chargée de sel métallique près du bec */
  S.selDansFlamme = function (bec) {
    var g = S.geom(bec), res = null; S.objs.forEach(function (o) { if (T[o.type].outil !== 'spatule') return; if (Math.abs(o.x - bec.x) < g.w * 0.45 && o.y > g.y0 - g.h * 0.8 && o.y < g.y0 + 12) o.contenu.solides.forEach(function (s) { if (SEL[s.id]) res = SEL[s.id]; }); }); return res;
  };
})();
