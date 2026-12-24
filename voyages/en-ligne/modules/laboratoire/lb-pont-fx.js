/* Voyages — Laboratoire : pont entre la scène (A) et le moteur des effets (LBFX, B).
   LB.pont.ouvrir(canvas, mode, S) → l'adaptateur LB.fx, ou null si le moteur est absent ou sans WebGL 2 (la scène dessine alors les contenus elle-même). */
(function () {
  'use strict';
  var LB = window.LB, T = LB.TYPES, pont = LB.pont = {}, fx = null, S = null, recs = {}, sigs = {}, hBec = {}, acc = 0, mode = null;
  var FORME = { becher: 'becher', 'becher-fou': 'becher', erlenmeyer: 'erlenmeyer', 'ballon-rond': 'ballon', 'ballon-tordu': 'ballon', 'tube-essai': 'tube', eprouvette: 'eprouvette', 'eprouvette-torsadee': 'eprouvette', 'fiole-jaugee': 'fiole', 'fiole-serpentin': 'fiole', 'flacon-bulbeux': 'fiole', cristallisoir: 'cristallisoir', 'boite-petri': 'petri', 'flacon-ambre': 'flacon', 'flacon-clair': 'flacon', 'flacon-poudre': 'flacon', 'flacon-carre-fou': 'flacon', pipette: 'pipette', burette: 'burette', entonnoir: 'entonnoir', verre: 'verre', 'bocal-etiquette': 'bocal', 'bocal-maison': 'bocal', bouteille: 'bouteille' };
  var SON = { boum: 'boum', pop: 'pop', pschitt: 'sss', gresil: 'sss', plouf: 'verse', goutte: 'tink', crepite: 'sss', zap: 'zzz', souffle: 'allume', bulles: 'bulle', verre: 'tink' };

  pont.ouvrir = function (canvas, m, scene, garder) {
    S = scene; mode = m; pont.fermer(garder);
    if (!window.LBFX || !window.LBFX.creer) return null;
    try { fx = window.LBFX.creer(canvas, { qualite: 'auto', externe: !!window.QUALITE, labo: m }); } catch (e) { fx = null; }
    if (!fx || !fx.ok) { fx = null; return null; }
    recs = {}; sigs = {}; hBec = {}; acc = 0;
    fx.sur('son', function (e) { var n = SON[e.type]; if (n) LB.son.jouer(n, Math.min(1, e.intensite == null ? 0.6 : e.intensite)); });
    fx.sur('secousse', function (e) { var el = document.getElementById('scene'); if (!el || !el.animate) return; var a = Math.min(18, e.amplitude || 6); el.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + a + 'px,' + (-a / 2) + 'px)' }, { transform: 'translate(' + (-a) + 'px,' + a / 2 + 'px)' }, { transform: 'translate(' + a / 2 + 'px,0)' }, { transform: 'translate(0,0)' }], { duration: Math.max(180, (e.duree || 0.4) * 1000) }); });
    fx.sur('deborde', function (e) { var o = S.trouver(e.id); if (o) { LB.contenu.prelever(o, (e.volume || 0) / (o._fac || 1)); S.dirty = true; } });
    return pont.api;
  };
  pont.moteur = function () { return fx; };   // accès au moteur (essais)
  pont.fermer = function (garder) { if (fx && fx.detruire) { try { fx.detruire(garder === true); } catch (e) { /* rien */ } } fx = null; };

  function profilPx(o) {
    var p = LB.profil(o.type), im = LB.img(T[o.type].img), W = p.w || im.naturalWidth, H = p.h || im.naturalHeight, rows = [];
    for (var i = p.haut; i <= p.bas; i++) if (p.g[i] >= 0 && p.d[i] >= 0) rows.push({ y: (i / p.n) * H, xg: p.g[i] * W, xd: p.d[i] * W });
    return { W: W, H: H, rows: rows };
  }
  function pose(o) {
    var t = T[o.type], im = LB.img(t.img); if (!im.naturalWidth) return false; var pp = profilPx(o), g = S.geom(o);
    fx.poserRecipient(o.id, { image: { l: pp.W, h: pp.H }, profil: pp.rows, pivot: { x: pp.W / 2, y: pp.H }, x: o.x, y: o.y, echelle: g.h / pp.H, angle: o.angle || 0, cmParPx: t.hCm / pp.H, verre: o.type === 'flacon-ambre' ? 'ambre' : o.type === 'bouteille' ? 'plastique' : 'clair', forme: FORME[o.type] || 'autre', vueDessus: false });
    recs[o.id] = { echelle: g.h / pp.H }; return true;
  }
  /* contenu de l'objet → description déclarative du moteur */
  function description(o) {
    var C0 = window.LBCHIMIE; if (C0 && C0.contenuFX) { try { var ag = o.agite || 0, f = C0.contenuFX(o.contenu, { agite: ag > 0.1, barreau: false, ferme: o.bouche ? 'bouchon' : null }); f.agite = ag; var Vl = f.liquides.reduce(function (s, l) { return s + l.volume; }, 0); f.solides.forEach(function (s) { if (s.type === 'precipite') { s.masse = Math.min(s.masse, 0.015 * Vl + 0.2); if (s.id === 'pbi2') s.paillettes = true; } }); f.barreau = !!(o.sur && S.trouver(o.sur) && T[S.trouver(o.sur).type].appareil === 'agitateur' && f.liquides.length); f.bouche = !!o.bouche; if (o._serpent) f.solides = f.solides.filter(function (s) { return s.id !== 'carbone'; }); return f; } catch (e) { /* repli */ } }
    var c = o.contenu, d = { liquides: [], solides: [], T: c.T, agite: o.agite || 0, barreau: !!(o.sur && S.trouver(o.sur) && T[S.trouver(o.sur).type].appareil === 'agitateur') && T[o.type].vol > 0 && !!c.liquides.length, bouche: !!o.bouche };
    var C = window.LBCHIMIE, asp = null; if (C && C.aspectDe && c.liquides.length) { try { asp = C.aspectDe(c); } catch (e) { asp = null; } }
    var V = LB.contenu.volume(c);
    if (asp && asp.couches && asp.couches.length > 1 && !(o.agite > 0.1)) asp.couches.forEach(function (k) { var R = LB.contenu.reactif(k.id), vol = k.dose * 10; d.liquides.push(Object.assign({ id: k.id, volume: vol, couleur: R.couleur || '#ffffff', opacite: R.opacite || 0, densite: k.dens || 1, phase: k.miscible === false ? k.id : 'eau' }, R.fx || {})); });
    else if (asp && V > 0) d.liquides.push({ id: 'melange', volume: V, couleur: asp.couleur, opacite: asp.trouble, densite: 1, phase: 'eau' });
    else c.liquides.forEach(function (l) { var R = LB.contenu.reactif(l.id); d.liquides.push(Object.assign({ id: l.id, couleur: R.couleur || '#ffffff', opacite: R.opacite == null ? 0 : R.opacite, densite: R.densite || 1, phase: 'eau' }, R.fx || {}, l)); });
    // solides : ceux qui ne sont pas dissous (C les distingue dans l'aspect) ; les précipités naissent en nuage puis sédimentent
    var sols = asp ? asp.solides.map(function (s) { return { id: s.id, masse: s.dose * 10, couleur: s.couleur }; }) : c.solides.map(function (s) { return { id: s.id, masse: s.masse, couleur: LB.contenu.reactif(s.id).couleur }; });
    if (!asp) sols = c.solides.map(function (s) { return { id: s.id, masse: s.masse, couleur: LB.contenu.reactif(s.id).couleur }; });
    if (o._serpent) sols = sols.filter(function (s) { return s.id !== 'carbone'; });   // B : le carbone est la colonne du serpent
    sols.forEach(function (s) { var R = LB.contenu.reactif(s.id), pr = o._precip && o._precip[s.id] != null && S.t - o._precip[s.id] < 200; d.solides.push(Object.assign({ id: s.id, type: pr ? 'precipite' : (R.etat === 'metal' ? 'morceau' : 'poudre'), couleur: s.couleur || R.couleur || '#eeeeee', masse: s.masse }, pr ? { sedimente: 25, paillettes: s.id === 'pbi2' } : {}, R.fx || {})); });
    if (!asp && !c.liquides.length && !c.solides.length) { /* vide */ }
    return d;
  }
  function signature(o) { var c = o.contenu; return JSON.stringify([c.liquides.map(function (l) { return [l.id, Math.round(l.volume * 20)]; }), c.solides.map(function (s) { return [s.id, Math.round(s.masse * 20), s.type || '', s.couleur || '']; }), o._precip ? Object.keys(o._precip).length : 0, c.liquides.length, Math.round(c.T), o.bouche, o.agite ? Math.round(o.agite * 5) : 0, !!c.fluo]); }

  pont.api = {
    decor: function (cv) {
      var L = S.L, d = LB.decors[mode] || {};
      fx.ambiance({ labo: mode, decor: cv, decorRect: { x: 0, y: 0, l: L.w, h: L.h }, lumiere: S.lumiere == null ? 1 : S.lumiere, sol: L.yb + L.prof * 0.55, hotte: d.hotte && S.rectFond ? { x: S.rectFond.x + d.hotte.x * S.rectFond.w, y: S.rectFond.y + d.hotte.y * S.rectFond.h, l: d.hotte.l * S.rectFond.w, h: d.hotte.h * S.rectFond.h, aspiration: 0.8 } : null });
    },
    taille: function () { /* le moteur suit la taille du canvas tout seul */ },
    qualite: function (q) { fx.qualite(typeof q === 'string' ? q : q < 0.65 ? 'basse' : q < 0.85 ? 'moyenne' : 'auto'); },
    oublier: function (id) { if (recs[id]) { fx.retirerRecipient(id); delete recs[id]; delete sigs[id]; } if (hBec[id]) { hBec[id].arreter(); delete hBec[id]; } },
    synchro: function (objs) { Object.keys(recs).forEach(function (id) { fx.retirerRecipient(id); }); recs = {}; sigs = {}; },
    pas: function (dt) {
      acc += dt; var maj = acc > 0.1; if (maj) acc = 0;
      S.objs.forEach(function (o) {
        var t = T[o.type];
        if (t.appareil === 'bunsen') { // flamme du bec, continue
          var A = o.etat; if (A.allume && !hBec[o.id]) hBec[o.id] = fx.effet('bec', { x: o.x, y: S.geom(o).y0 + 2, gaz: 1, air: A.air, intensite: 1, ppc: S.L.pxCm * S.geom(o).k }); if (hBec[o.id]) { if (!A.allume) { hBec[o.id].arreter(); delete hBec[o.id]; } else { var sl = S.selDansFlamme ? S.selDansFlamme(o) : null; if (sl && !o.zoomCible && S.zoomer) S.zoomer(o, 1.7, 8); hBec[o.id].regler({ x: o.x, y: S.geom(o).y0 + 2, air: A.air, sel: sl, ppc: S.L.pxCm * S.geom(o).k }); } }
          return;
        }
        if (t.appareil === 'tesla') {
          var gt = S.geom(o), cib = S.objs.filter(function (c) { var tc = T[c.type]; return c !== o && !tc.appareil && Math.hypot(c.x - o.x, c.y - gt.y0) < gt.h * 1.3; }).map(function (c) { var gc = S.geom(c); return { x: c.x, y: gc.y0 }; });
          var par = { x: o.x, y: gt.y0 + gt.h * 0.07, rayon: gt.w * 0.42 }; if (cib.length) par.cibles = cib;
          if (o.etat.allume && !hBec[o.id]) hBec[o.id] = fx.effet('tesla', par); else if (hBec[o.id]) { if (!o.etat.allume) { hBec[o.id].arreter(); delete hBec[o.id]; } else hBec[o.id].regler(par); }
          return;
        }
        if (!t.vol || t.appareil) return;
        if (!recs[o.id] && !pose(o)) return;
        var g = S.geom(o), r = recs[o.id]; r.echelle = g.h / (LB.profil(o.type).h || LB.img(t.img).naturalHeight);
        fx.majRecipient(o.id, { x: o.x, y: o.y, echelle: r.echelle, angle: o.angle || 0 });
        if (maj || S.dirty || r.neuf !== true) { var sg = signature(o); if (sg !== sigs[o.id]) { sigs[o.id] = sg; var dsc = description(o); o._fac = 1; var cap = T[o.type].vol, Vt = dsc.liquides.reduce(function (s, l) { return s + l.volume; }, 0); if (Vt > 0 && cap > 100 && Vt < 0.15 * cap && !o.tenu) { o._fac = Math.min(3, 0.3 * cap / Vt); dsc.liquides.forEach(function (l) { l.volume *= o._fac; }); dsc.solides.forEach(function (s) { if (s.masse) s.masse *= o._fac; }); } var dsc0 = dsc, pr = dsc.solides.some(function (s) { return s.type === 'precipite'; }); fx.contenu(o.id, dsc, o._depuis && !(pr && !o._pr) ? { depuis: o._depuis } : pr && !o._pr ? { depuis: 'surface' } : { depuis: 'partout' }); o._pr = pr; if (window.__dbgFX) console.log('CT ' + S.t.toFixed(1) + ' ' + JSON.stringify(dsc).slice(0, 500)); o._depuis = null; } r.neuf = true; }
      });
      S.dirty = false; fx.etape(dt);
    },
    dessiner: function () { fx.dessiner(); },
    effet: function (type, p) {
      p = Object.assign({}, p); if (p.id && !p.cible) { p.cible = p.id; } delete p.id;
      // B : l'éclat qui accompagne une aluminothermie devient l'effet « thermite » (foyer, fer qui coule) ; le serpent de carbone remplace le tas de charbon
      var o = p.cible != null ? S.trouver(p.cible) : null, ids = o ? o.contenu.solides.concat(o.contenu.liquides).map(function (x) { return x.id; }) : [];
      if (type === 'flash' && ids.some(function (i) { return /^(thermite|fe_fondu)$/.test(i); })) { type = 'thermite'; p.duree = Math.max(8, p.duree || 0); }
      if (type === 'fumee' && ids.some(function (i) { return /^(thermite|fe_fondu)$/.test(i); })) p.debit = Math.min(p.debit == null ? 0.6 : p.debit, 0.12);   // la fumée ne doit pas noyer l'éclat
      if (type === 'mousse' && p.rigide && o) { o._serpent = true; sigs[o.id] = null; }
      if (type === 'fumee' && o && o._serpent) p.debit = Math.min(p.debit == null ? 0.6 : p.debit, 0.1);
      return fx.effet(type, p);
    },
    infos: function (id) { return recs[id] ? fx.infos(id) : null; },
    verser: function (a, b, q) { return fx.verser(a, b, q); },
    goutte: function (a, b, o) { return fx.goutte(a, b, o); },
    secouer: function (id, i) { fx.secouer(id, i); },
    centrifuger: function (id) { var o = S.trouver(id); if (o) { o.contenu.solides.forEach(function (s) { s.sedimente = 0.5; }); sigs[id] = null; } },
    lumiere: function (v) { S.lumiere = v; if (S.decorCv) pont.api.decor(S.decorCv); }
  };
})();
