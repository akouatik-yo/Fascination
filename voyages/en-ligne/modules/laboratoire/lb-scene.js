/* Voyages — Laboratoire : la scène. Objets posés sur la paillasse, dessin en trois couches
   (c-fond : décor et appareils ; c-fx : contenus et effets, par le moteur ; c-verre : verrerie par-dessus), boucle, physique douce
   (chauffe, agitation, centrifugation, filtration, pesée), état exportable pour l'annulation. */
(function () {
  'use strict';
  var LB = window.LB, T = LB.TYPES, clamp = LB.clamp, $ = LB.$;
  var S = LB.scene = { objs: [], L: null, sel: null, tenu: null, t: 0 };
  var cF, cV, gF, gV, DPR = 1, raf = 0, dernier = 0, suiv = 1, qual = 1, lent = 0, juge = null, jugeIdx = -1, jugeFx = false;
  var cacheTeinte = {};

  /* ---------- mise en page ---------- */
  S.mise = function () {
    var sc = $('#scene'), w = sc.clientWidth, h = sc.clientHeight; if (!w || !h) return;
    DPR = Math.min(window.devicePixelRatio || 1, qual < 0.8 ? 1.25 : 2);
    [cF, cV].forEach(function (c) { c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); });
    var d = LB.decors[LB.mode] || {}, paysage = w > h * 1.1;
    S.L = { w: w, h: h, paysage: paysage, yb: h * (paysage ? (d.banc || 0.72) : (d.bancP || d.banc || 0.7)), prof: h * (paysage ? 0.17 : 0.15) };
    S.L.pxCm = Math.min(w / (paysage ? 64 : 28), S.L.yb * 0.9 / 24);
    if (paysage && window.innerHeight <= 480) S.L.pxCm = Math.min(w / 60, S.L.yb * 0.9 / 20);   // téléphone couché : la verrerie en plus grand
    if (LB.fx && LB.fx.taille) LB.fx.taille(w, h, DPR);
  };
  S.geom = function (o) {
    var L = S.L, t = T[o.type], p = (t.appareil ? null : LB.profil(o.type)), im = LB.img(t.img), r = im.naturalWidth ? im.naturalHeight / im.naturalWidth : (p ? p.r : 1.2);
    var k = (1 + (o.prof || 0) * 0.2) * (o.zoom || 1), hp = Math.min(t.hCm * L.pxCm * (!L.paysage && (t.flacon || (t.etiq && o.reactif)) ? 0.78 : 1), L.yb * 0.78) * k, wp = hp / r;
    var base = o.y; return { w: wp, h: hp, x: o.x, yb: base, x0: o.x - wp / 2, y0: base - hp, k: k, r: r };
  };
  S.bancY = function (prof) { return S.L.yb + (prof || 0) * S.L.prof; };

  /* ---------- objets ---------- */
  S.ajouter = function (type, o) {
    var t = T[type]; if (!t) return null; o = o || {};
    var pl = o.x == null ? S.placeLibre(type, o.reactif) : null; var ob = { id: 'o' + (suiv++), type: type, x: pl ? pl.x : o.x, prof: pl ? pl.prof : (o.prof || 0), y: 0, angle: 0, contenu: LB.contenu.neuf(), bouche: false, sur: null, etat: t.appareil ? LB.APPAREILS[t.appareil].neuf() : null, reactif: o.reactif || null, sous: null };
    if (window.innerHeight <= 480 && S.L.paysage) { var demi = S.geom(ob).w / 2 + 4; ob.x = clamp(ob.x, demi, Math.max(demi, S.L.w - demi)); }   // la verrerie agrandie reste entière au bord
    ob.y = S.bancY(ob.prof); if (o.reactif) S.remplirFlacon(ob, o.reactif, o.quantite);
    if (o.contenu) ob.contenu = o.contenu; if (o.bouche) ob.bouche = true;
    S.objs.push(ob); LB.img(t.img, function () { S.sale = true; }); S.sale = true; return ob;
  };
  S.remplirFlacon = function (ob, id, q) { var R = LB.contenu.reactif(id), t = T[ob.type], sol = R.etat === 'solide' || R.etat === 'poudre'; q = q || (sol ? 60 : t.vol * 0.8); if (sol) ob.contenu.solides = [{ id: id, masse: q }]; else ob.contenu.liquides = [{ id: id, volume: q }]; ob.reactif = id; ob.bouche = true; };
  S.placeLibre = function (type, reactif) { // renvoie { x, prof } : la plus grande place libre, sur l'une des deux rangées
    var L = S.L, w = S.geom({ type: type, x: 0, y: S.bancY(0), prof: 0 }).w, best = { x: L.w * 0.5, prof: 0.15 }, bd = -1e9;
    (T[type].flacon || (T[type].etiq && reactif) ? [0.05, 0.4] : [0.85, 0.5]).forEach(function (pr) { for (var x = w / 2 + 6; x < L.w - w / 2 - 6; x += L.w * 0.02) { var d = 1e9; S.objs.forEach(function (o) { if (o.tenu || Math.abs(o.prof - pr) > 0.45) return; d = Math.min(d, Math.abs(o.x - x) - (S.geom(o).w + w) / 2 * 0.85); }); d -= pr * 4; if (d > bd) { bd = d; best = { x: x, prof: pr }; } } });
    return best;
  };
  S.retirer = function (o) { var i = S.objs.indexOf(o); if (i >= 0) S.objs.splice(i, 1); S.objs.forEach(function (x) { if (x.sur === o.id) x.sur = null; if (x.sous === o.id) x.sous = null; }); if (LB.fx && LB.fx.oublier) LB.fx.oublier(o.id); if (S.sel === o) S.choisir(null); };
  S.trouver = function (id) { return S.objs.filter(function (o) { return o.id === id; })[0] || null; };
  S.ranger = function () { LB.annul.noter(); S.objs.slice().forEach(S.retirer); S.sel = null; S.garnir(true); S.dirty = true; };
  S.surfaceMonde = function (o) { // ordonnée (écran) de la surface du liquide et position de la bouche
    var g = S.geom(o), v = LB.contenu.volume(o.contenu); return { y: g.y0 + g.h * LB.surfaceY(o.type, v), g: g };
  };
  S.bouche = function (o) { // centre et demi-largeur de la bouche, au repos (sans rotation)
    var g = S.geom(o), p = LB.profil(o.type), i = p.haut, gg = p.g[i] < 0 ? 0.3 : p.g[i], dd = p.d[i] < 0 ? 0.7 : p.d[i];
    return { x: g.x0 + g.w * (gg + dd) / 2, y: g.y0 + g.h * (i / p.n), demi: g.w * (dd - gg) / 2 };
  };

  /* ---------- départ d'un mode ---------- */
  S.ouvrir = function (mode) {
    cF = $('#c-fond'); cV = $('#c-verre'); gF = cF.getContext('2d'); gV = cV.getContext('2d');
    S.objs = []; S.sel = null; S.tenu = null; suiv = 1; S.t = 0; LB.mode = mode;
    $('#guide').hidden = true; $('#tiroir').hidden = true; $('#actions').hidden = true; $('#infos').hidden = true;
    S.mise(); var d = LB.decors[mode]; if (d) { var sal = function () { S.plaqueSale = true; }; LB.img('decor/' + d.fond, sal); LB.img('decor/' + d.paillasse, sal); (d.accessoires || []).forEach(function (a) { LB.img(a.img, sal); }); } S.plaqueSale = true;
    if (S.garde) { S.garde.detruire(); S.garde = null; }
    // Le moteur des effets perd volontairement son contexte WebGL à la fermeture d'un mode, et un contexte perdu ne se rouvre pas sur le même canevas :
    // sans cette ligne, entrer une deuxième fois dans un mode laissait la paillasse sans flammes ni liquides (nuanceur refusé). On pose un canevas neuf.
    if (LB.fx) { var vieux = $('#c-fx'), neuf = vieux.cloneNode(false); vieux.parentNode.replaceChild(neuf, vieux); }
    LB.fx = LB.pont ? LB.pont.ouvrir($('#c-fx'), mode, S) : null; $('#c-fx').style.display = LB.fx ? '' : 'none';
    // Android peut reprendre le contexte WebGL : on rouvre le moteur des effets sur le même canevas, la scène reste telle quelle.
    if (LB.fx && window.SOCLE && SOCLE.gardeGL) S.garde = SOCLE.gardeGL($('#c-fx'), { perdu: function () { /* rien à arrêter : les appels GL sont sans effet */ }, restaure: function () {
      LB.fx = LB.pont.ouvrir($('#c-fx'), LB.mode, S, true); $('#c-fx').style.display = LB.fx ? '' : 'none'; S.plaqueSale = true; S.dirty = true; } });
    S.garnir(); lancer();
  };
  S.garnir = function () { var d = LB.decors[LB.mode]; if (!d) return; (S.L.paysage ? d.depart : (d.departP || d.depart) || []).forEach(function (a) { var o = S.ajouter(a.type, { x: S.L.w * a.x, prof: a.prof || 0 }); if (o && a.sur) { /* posé sur un appareil */ } }); };

  /* ---------- photo : la paillasse seule (décor, contenus, verrerie), sans les commandes ni le cadre de sélection ---------- */
  // La couche WebGL ne se lit que dans la tâche qui vient de la dessiner : on attend la fin de la prochaine image.
  S.photo = function () {
    return new Promise(function (ok) {
      if (!cF) { ok(null); return; }
      var sel = S.sel, fait = false; S.sel = null; S.dirty = true;
      function prendre() {
        if (fait) return; fait = true; S.sel = sel; S.dirty = true;
        try {
          var o = document.createElement('canvas'); o.width = cF.width; o.height = cF.height; var q = o.getContext('2d');
          [cF, $('#c-fx'), cV].forEach(function (c) { if (c && c.width > 8 && c.style.display !== 'none') q.drawImage(c, 0, 0, o.width, o.height); });
          ok(o);
        } catch (e) { console.error(e); ok(null); }
      }
      S.apresRendu = prendre; setTimeout(prendre, 900);
    });
  };

  /* ---------- état exportable ---------- */
  S.exporter = function () { return JSON.stringify({ n: suiv, o: S.objs.filter(function (o) { return !o.tenu; }).map(function (o) { var c = Object.assign({}, o); delete c.tenu; delete c._f; return c; }) }); };
  S.importer = function (s) { var d = JSON.parse(s); suiv = d.n; S.objs.slice().forEach(function (o) { if (LB.fx && LB.fx.oublier) LB.fx.oublier(o.id); }); S.objs = d.o; S.sel = null; S.tenu = null; S.choisir(null); S.dirty = true; if (LB.fx && LB.fx.synchro) LB.fx.synchro(S.objs); };

  /* ---------- sélection, infos, actions ---------- */
  S.choisir = function (o) { S.sel = o; S.majBarre(); };
  S.majBarre = function () {
    var o = S.sel, a = $('#actions'), i = $('#infos'); a.innerHTML = '';
    if (!o) { a.hidden = true; i.hidden = true; return; }
    var t = T[o.type], l = [];
    if (t.appareil) { var A = LB.APPAREILS[t.appareil]; A.actions(o, S.ctxApp(o)).forEach(function (x) { l.push(x); }); }
    else {
      if (t.bouchon || t.flacon) l.push({ id: 'bouchon', txt: o.bouche ? 'Déboucher' : 'Boucher' });
      if (t.vol && !t.outil) { l.push({ id: 'secouer', txt: 'Secouer' }); l.push({ id: 'vider', txt: 'Vider' }); }
      if (t.pipette) l.push({ id: 'poire', txt: 'Poire' });
    }
    if (!t.appareil || !o.fixe) l.push({ id: 'ranger', txt: 'Ranger' });
    (LB.gestes && LB.gestes.actionsEn ? LB.gestes.actionsEn(o, l) : l);
    l.forEach(function (x) { var b = document.createElement('button'); b.className = 'lb-btn' + (x.fort ? ' fort' : ''); b.textContent = x.txt; b.dataset.id = x.id; if (x.tenir) { b.addEventListener('pointerdown', function (e) { e.stopPropagation(); b.setPointerCapture && b.setPointerCapture(e.pointerId); LB.gestes.poire(o, 'down'); }); var fin = function (e) { e.stopPropagation(); LB.gestes.poire(o, 'up'); }; b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); } else b.addEventListener('click', function (e) { e.stopPropagation(); LB.gestes.action(o, x.id); }); a.appendChild(b); });
    a.hidden = false; S.majInfos();
  };
  S.majInfos = function () {
    var o = S.sel, i = $('#infos'); if (!o) return; var t = T[o.type], h = '<b>' + LB.esc(o.reactif ? LB.contenu.reactif(o.reactif).nom : t.nom) + '</b>';
    if (t.appareil) { var A = LB.APPAREILS[t.appareil]; h += '<br>' + LB.esc(A.info(o, S.ctxApp(o))); }
    else if (t.vol) { h += '<br>' + LB.esc(LB.contenu.texte(o.contenu)); if (o.contenu.T > 25 || o.contenu.T < 15) h += '<br>' + Math.round(o.contenu.T) + ' °C'; if (o.bouche) h += ' · bouché'; }
    if (o.reactif) { var R = LB.contenu.reactif(o.reactif); if (R.formule) h += ' <small>(' + LB.esc(R.formule) + ')</small>'; if (R.danger >= 2) h += '<br><span class="mal">Attention : ' + (R.danger >= 3 ? 'très dangereux' : 'dangereux') + ' dans la vraie vie</span>'; }
    i.innerHTML = h; i.hidden = false;
  };
  S.ctxApp = function (o) { // ce qui est posé sur l'appareil
    var sur = S.objs.filter(function (x) { return x.sur === o.id; }), m = 0; sur.forEach(function (x) { m += S.masse(x); });
    return { sur: sur, masse: m };
  };
  S.masse = function (o) { var t = T[o.type], m = (t.hCm * 3 + 10) * (t.vol ? 1 : 0.3); o.contenu.liquides.forEach(function (l) { var R = LB.contenu.reactif(l.id); m += l.volume * (R.densite || 1); }); o.contenu.solides.forEach(function (s) { m += s.masse; }); return m; };

  /* ---------- physique douce ---------- */
  function physique(dt) {
    var tc = S.t, chim = window.LBCHIMIE;
    S.objs.forEach(function (o) {
      var t = T[o.type]; if (t.appareil) {
        if (t.appareil === 'centrifugeuse' && o.etat.tourne) { o.etat.t += dt; o.etat.rot = (o.etat.rot || 0) + dt * 40; if (o.etat.t >= o.etat.duree) { o.etat.tourne = false; LB.son.jouer('tic'); S.majBarre(); S.objs.forEach(function (x) { if (x.sur === o.id && LB.fx && LB.fx.centrifuger) LB.fx.centrifuger(x.id); else if (x.sur === o.id) x.centrifuge = true; }); } }
        if (t.appareil === 'balance' && S.sel === o) S.majInfos();
        return;
      }
      if (o.tenu) return;
      var sup = o.sur ? S.trouver(o.sur) : null;
      if (sup && T[sup.type].appareil) {
        var A = LB.APPAREILS[T[sup.type].appareil], P = A.chauffe ? A.chauffe(sup, o) : 0; if (T[sup.type].appareil === 'agitateur') o.agite = sup.etat.marche ? sup.etat.rpm / 1500 : 0; else o.agite = 0;
        if (P > 0 && t.vol) { var V = Math.max(LB.contenu.volume(o.contenu), 8), cap = T[sup.type].appareil === 'bunsen' ? 600 : (sup.etat.consigne || 100); o.contenu.T = Math.min(cap, o.contenu.T + P * dt * (40 / (V + 15))); if (T[sup.type].appareil === 'bunsen' && o.contenu.T >= 100 && LB.contenu.volume(o.contenu) > 0) o.contenu.T = 100; }
      } else { o.agite = 0; if (o.contenu.T > 21) o.contenu.T = Math.max(20, o.contenu.T - dt * 0.4); else if (o.contenu.T < 19) o.contenu.T += dt * 0.2; }
      // filtration : l'entonnoir laisse passer le liquide vers le récipient dessous
      if (t.filtre && o.sous) { var cible = S.trouver(o.sous); if (cible && LB.contenu.volume(o.contenu) > 0) { var q = Math.min(LB.contenu.volume(o.contenu), 4 * dt), out = LB.contenu.prelever(o, q); out.forEach(function (x) { if (LB.fx && LB.fx.filet) LB.fx.filet(o.id, cible.id, x.volume); LB.contenu.ajouter(cible, x.id, x.volume, { filtre: true }); }); S.dirty = true; } }
    });
    // pas de chimie (toutes les 0,25 s)
    S.cadence = (S.cadence || 0) + dt;
    if (S.cadence > 0.25) {
      var d2 = S.cadence; S.cadence = 0;
      S.objs.forEach(function (o) {
        var t = T[o.type]; if (t.appareil || !t.vol || LB.contenu.vide(o.contenu)) return;
        if (chim && chim.pas) { try { var r = chim.pas(o.contenu, d2, { T: o.contenu.T, agite: o.agite || 0, secoue: o.secoue > 0, ferme: o.bouche ? 'bouchon' : null, bouche: o.bouche, flamme: (o.sur && S.trouver(o.sur) && T[S.trouver(o.sur).type].appareil === 'bunsen' && S.trouver(o.sur).etat.allume), obj: o, mode: LB.mode }); if (r) { if (r.contenu) o.contenu = r.contenu; (r.effets || []).forEach(function (e) { S.programmerEffet(o, e); }); (r.messages || []).forEach(function (m) { LB.toast(m); }); } } catch (e) { /* chimie absente ou en échec : on continue */ } }
      });
    }
  }
  /* un effet venu de la chimie : positionné sur l'objet, dessiné par le moteur */
  /* la pièce s'éteint pour les luminescences : le moteur assombrit sa couche, nous la nôtre */
  var tLum = 0;
  S.assombrir = function (v, duree) { S.lumiere = v; var c = $('#c-verre'); c.style.transition = 'filter 1.2s'; c.style.filter = 'brightness(' + (0.25 + v * 0.75) + ')'; if (LB.fx && LB.fx.lumiere) LB.fx.lumiere(v); clearTimeout(tLum); tLum = setTimeout(function () { S.lumiere = 1; c.style.filter = ''; if (LB.fx && LB.fx.lumiere) LB.fx.lumiere(1); }, (duree || 20) * 1000); };
  /* le récipient où ça se passe grossit un instant (portrait) : les effets, qui suivent son échelle, remplissent l'écran */
  S.zoomer = function (o, v, duree) { var g = S.geom(o), h0 = g.h / (o.zoom || 1); v = Math.min(v, Math.max(1, S.L.h * (S.L.paysage ? 0.5 : 0.4) / h0)); if (S.L.paysage) v = Math.min(v, 1.4); o.zoomCible = v; o.zoomFin = S.t + duree; };
  function zooms(dt) { S.objs.forEach(function (o) { if (o.zoomCible == null) return; if (S.t > o.zoomFin) o.zoomCible = 1; o.zoom = (o.zoom || 1) + (o.zoomCible - (o.zoom || 1)) * Math.min(1, dt * 3); if (o.zoomCible === 1 && Math.abs(o.zoom - 1) < 0.01) { o.zoom = 1; o.zoomCible = null; } }); }
  /* flacons de réactifs : tous entiers, sur une ou deux rangées à l'arrière, rétrécis au besoin */
  S.ranger_flacons = function () {
    var L = S.L, fl = S.objs.filter(function (o) { return o.reactif && !o.tenu && !o.sur; }); if (!fl.length) return;
    var par = L.paysage ? 8 : 4, cols = Math.min(par, fl.length), rows = Math.ceil(fl.length / par), slot = (L.w - 12) / cols;
    fl.forEach(function (o, i) { var r = Math.floor(i / par), c = i % par, n = Math.min(par, fl.length - r * par), sl = (L.w - 12) / n; o.zoom = 1; var w = S.geom(o).w; o.zoom = Math.min(1, sl * 0.94 / w); o.prof = rows > 1 ? (r ? 0.45 : 0.02) : 0.05; o.y = S.bancY(o.prof); o.x = 6 + sl * (c + 0.5); });
    var au = S.objs.filter(function (o) { var t = T[o.type]; return !o.reactif && t.vol && !t.appareil && !t.outil && !t.pipette && !o.sur && !o.tenu; });
    au.forEach(function (o, i) { o.zoom = 1; o.prof = 0.85; o.y = S.bancY(0.85); o.x = L.w * (i + 1) / (au.length + 1); });
    S.dirty = true;
  };
  S.file = [];
  /* les effets de la chimie arrivent avec un délai (s) ; ceux que le moteur ne connaît pas sous ce nom sont traduits ici */
  var TRAD = { lueur: 'luminescence', cristaux: 'cristallisation', oscille: 'oscillation', virage: 'transition', ebullition: null, precipite: null };
  S.programmerEffet = function (o, e) { if (e.regle && LB.guide) LB.guide.noter(e.regle);
    o._vus = o._vus || {}; var cle = e.type + '|' + (e.regle || '') + '|' + (e.params && e.params.produit || ''); if (S.t - (o._vus[cle] || -99) < 6) return; o._vus[cle] = S.t; S.file.push({ t: S.t + (e.delai || 0), o: o, e: e }); };
  function jouerFile() { for (var i = S.file.length - 1; i >= 0; i--) { var f = S.file[i]; if (S.t >= f.t) { S.file.splice(i, 1); if (S.objs.indexOf(f.o) >= 0) S.effet(f.o, f.e); } } }
  S.effet = function (o, e) {
    var g = S.geom(o), type = e.type, p = Object.assign({}, e.params || {});
    if (type === 'precipite') { S.zoomer(o, 1.5, 14); (o._precip = o._precip || {})[p.produit] = S.t; S.dirty = true; if (e.son) LB.son.jouer(e.son, .6); return; }
    if (TRAD.hasOwnProperty(type)) { type = TRAD[type]; if (!type) return; }
    if (/^(mousse|explosion|flamme|etincelles|fumee|cristallisation|luminescence)$/.test(type) && T[o.type].vol) S.zoomer(o, 1.7, (p.duree || 12) + 8);
    if (type === 'luminescence') S.assombrir(0.12, (p.duree || 25) + (p.montee || 2));
    if (LB.fx && LB.fx.effet) {
      if (LB.fx.infos && !LB.fx.infos(o.id) && (e._essais = (e._essais || 0) + 1) < 12) { S.file.push({ t: S.t + 0.25, o: o, e: e }); return; } // le moteur n'a pas encore posé le récipient
      var h = LB.fx.effet(type, Object.assign({ id: o.id, cible: o.id }, p));
      if (h && h.fini && (e._essais = (e._essais || 0) + 1) < 5) { S.file.push({ t: S.t + 0.4, o: o, e: e }); return; }
    }
    var SONS = { petillement: 'bulle', pschitt: 'sss', pop: 'pop', boum: 'boum', sss: 'sss' }; if (e.son) LB.son.jouer(SONS[e.son] || (/^(bulle|sss|pop|boum|tink|zzz|allume|verse|tic)$/.test(e.son) ? e.son : 'bulle'), .55);
    S.dirty = true;
  };

  /* ---------- dessin ---------- */
  function fondDecor(g, t, statique) {
    var L = S.L, d = LB.decors[LB.mode] || {}; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, L.w, L.h);
    var bg = LB.img('decor/' + d.fond); g.fillStyle = d.couleur || '#111'; g.fillRect(0, 0, L.w, L.h);
    if (bg.naturalWidth) { var ar = bg.naturalWidth / bg.naturalHeight, ib = d.imgBanc || 0.72, bw = Math.max(L.w, (L.yb / ib) * ar), bh = bw / ar, bx = (L.w - bw) * (d.cx == null ? 0.5 : d.cx), by = L.yb - bh * ib; g.drawImage(bg, bx, by, bw, bh); S.rectFond = { x: bx, y: by, w: bw, h: bh }; }
    if (d.fondDessin && !bg.naturalWidth) { S.rectFond = null; d.fondDessin(g, L, t); }
    (d.accessoires || []).forEach(function (a) { var im = LB.img(a.img); if (!im.naturalWidth) return; var h = a.h * L.h, w = h * im.naturalWidth / im.naturalHeight; var x = a.x * L.w - w / 2, y = (a.sol ? L.yb : a.y * L.h) - h; if (a.anim) a.anim(g, x, y, w, h, t); g.drawImage(im, x, y, w, h); });
    var bn = LB.img('decor/' + d.paillasse); if (bn.naturalWidth) { var bh2 = L.h - L.yb + 6, bw2 = L.w, sc = Math.max(bw2 / bn.naturalWidth, bh2 / bn.naturalHeight); g.save(); g.beginPath(); g.rect(0, L.yb - 6, L.w, L.h); g.clip(); g.drawImage(bn, (L.w - bn.naturalWidth * sc) / 2, L.yb - 6, bn.naturalWidth * sc, Math.max(bh2, bn.naturalHeight * sc)); g.restore(); }
    else { g.fillStyle = d.paillasseCouleur || '#222'; g.fillRect(0, L.yb - 4, L.w, L.h); }
    if (d.paillasseTeinte && bn.naturalWidth) { g.fillStyle = d.paillasseTeinte; g.fillRect(0, L.yb - 6, L.w, L.h); }
    // ligne de lumière et vignette
    var gr = g.createLinearGradient(0, L.yb - 14, 0, L.yb + 10); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, L.yb - 14, L.w, 24);
    if (d.ambiance && !statique) d.ambiance(g, L, t, S);
  }
  // plaque de décor pour le moteur (dessinée une fois, refaite quand les images arrivent ou que la taille change)
  S.plaque = function () { var L = S.L; if (!S.decorCv) S.decorCv = document.createElement('canvas'); var c = S.decorCv; c.width = Math.round(L.w * DPR); c.height = Math.round(L.h * DPR); fondDecor(c.getContext('2d'), 0, true); S.plaqueSale = false; if (LB.fx && LB.fx.decor) LB.fx.decor(c, S); };
  function tracerOmbre(g, o, gm) { var w = gm.w * 0.55; g.save(); g.globalAlpha = o.tenu ? 0.18 : 0.32; g.fillStyle = '#000'; g.beginPath(); g.ellipse(gm.x, S.bancY(o.prof) + 3, w, Math.max(3, gm.h * 0.04), 0, 0, 7); g.fill(); g.restore(); }
  function chemin(g, o, gm) { // polygone du contenu possible (intérieur du récipient) dans le repère de l'objet
    var p = LB.profil(o.type), n = p.n; g.beginPath(); var first = true, i;
    for (i = p.haut; i <= p.bas; i++) { if (p.g[i] < 0) continue; var x = gm.x0 + gm.w * p.g[i], y = gm.y0 + gm.h * (i / n); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); }
    for (i = p.bas; i >= p.haut; i--) { if (p.d[i] < 0) continue; g.lineTo(gm.x0 + gm.w * p.d[i], gm.y0 + gm.h * ((i + 1) / n)); } g.closePath();
  }
  /* la photo de la bouteille porte son bouchon bleu : débouchée, on le retire et on dessine le goulot fileté (la mousse sortait à travers le bouchon) */
  var goulot = null;
  function goulotNu(im) {
    if (goulot || !im.naturalWidth || LB.DESSIN && im.toDataURL) return goulot || im;
    var W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H; c.naturalWidth = W; c.naturalHeight = H;
    var q = c.getContext('2d'), yb = H * 0.108, xg = W * 0.3, xd = W * 0.7, yh = H * 0.012; q.drawImage(im, 0, 0); q.clearRect(0, 0, W, yb);
    var gr = q.createLinearGradient(xg, 0, xd, 0); [[0, .55], [.1, .12], [.24, .5], [.34, .1], [.8, .08], [.92, .4], [1, .5]].forEach(function (s) { gr.addColorStop(s[0], 'rgba(225,238,245,' + s[1] + ')'); });
    q.fillStyle = gr; q.fillRect(xg, yh, xd - xg, yb - yh + 1); q.strokeStyle = 'rgba(70,90,100,.55)'; q.lineWidth = Math.max(1, W * 0.008);
    q.beginPath(); q.moveTo(xg, yh); q.lineTo(xg, yb + 1); q.moveTo(xd, yh); q.lineTo(xd, yb + 1); q.stroke();
    for (var i = 0; i < 3; i++) { var y = H * (0.036 + i * 0.02); q.strokeStyle = 'rgba(70,90,100,.4)'; q.beginPath(); q.moveTo(xg - W * .012, y); q.quadraticCurveTo(W / 2, y + H * .014, xd + W * .012, y + H * .006); q.stroke(); q.strokeStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.moveTo(xg, y - 1.4); q.quadraticCurveTo(W / 2, y + H * .014 - 1.4, xd, y + H * .006 - 1.4); q.stroke(); }
    q.strokeStyle = 'rgba(80,100,110,.7)'; q.fillStyle = 'rgba(235,245,250,.35)'; q.beginPath(); q.ellipse(W / 2, yh + H * .006, (xd - xg) / 2, H * .008, 0, 0, 7); q.fill(); q.stroke();
    q.fillStyle = 'rgba(215,230,238,.6)'; q.strokeStyle = 'rgba(70,90,100,.5)'; q.fillRect(xg - W * .05, yb - H * .008, xd - xg + W * .1, H * .013); q.strokeRect(xg - W * .05, yb - H * .008, xd - xg + W * .1, H * .013);
    return (goulot = c);
  }
  function dessinerObjet(g, o, couche) {
    var t = T[o.type], gm = S.geom(o), im = LB.img(t.img), x = gm.x, yb = gm.yb;
    if (couche === 'fond' && !t.appareil) return; if (couche === 'verre' && t.appareil) return;
    if (!im.naturalWidth) { g.fillStyle = 'rgba(200,200,200,.2)'; g.fillRect(gm.x0, gm.y0, gm.w, gm.h); return; }
    if (o.type === 'bouteille' && !o.bouche) im = goulotNu(im);
    g.save();
    if (couche === 'fond') tracerOmbre(g, o, gm); else if (!o.tenu && !o.sur) tracerOmbre(g, o, gm);
    var ang = o.angle || 0; // on tourne autour du bas-centre (x, y) ; pendant un versement, la main place ce point pour que le bord reste au-dessus de la cible
    if (ang) { g.translate(x, yb); g.rotate(ang); gm = Object.assign({}, gm, { x0: -gm.w / 2, y0: -gm.h, x: 0, yb: 0 }); }
    // contenu de secours (si le moteur n'est pas là)
    if (couche === 'verre' && !LB.fx && t.vol && !LB.contenu.vide(o.contenu)) {
      var te = LB.contenu.teinte(o.contenu), V = LB.contenu.volume(o.contenu), sy = gm.y0 + gm.h * LB.surfaceY(o.type, V);
      g.save(); chemin(g, o, gm); g.clip(); if (te) { g.fillStyle = 'rgba(' + te.r + ',' + te.g + ',' + te.b + ',' + te.a + ')'; g.fillRect(gm.x0 - 4, sy, gm.w + 8, gm.h); }
      if (o.contenu.solides.length) { g.fillStyle = 'rgba(235,235,225,.9)'; var hh = Math.min(gm.h * 0.12, 3 + LB.contenu.masseSolide(o.contenu) * 0.2); g.fillRect(gm.x0, gm.yb - hh, gm.w, hh); } g.restore();
    }
    g.drawImage(im, gm.x0, gm.y0, gm.w, gm.h);
    if ((t.flacon || t.etiq) && o.reactif) etiquette(g, o, gm);
    if (o.bouche && t.bouchon && !t.flacon && o.type !== 'bouteille' && o.type !== 'bocal-maison') { /* bouchon schématique */ var m = S.bouche(Object.assign({}, o, { x: gm.x, y: gm.yb })); g.fillStyle = '#7b5a3a'; g.fillRect(gm.x - gm.w * 0.12, gm.y0 - gm.h * 0.03, gm.w * 0.24, gm.h * 0.06); }
    g.restore();
  }
  function etiquette(g, o, gm) { // étiquette lisible, au tiers inférieur du flacon
    var R = LB.contenu.reactif(o.reactif), w = gm.w * 0.62, h = gm.h * 0.3, x = gm.x - w / 2, y = gm.yb - gm.h * 0.45; g.save(); g.fillStyle = 'rgba(250,248,240,.96)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.4)'; g.strokeRect(x, y, w, h);
    var dg = R.danger >= 2 ? '#d33' : R.danger === 1 ? '#e8a317' : '#2a8f5b'; g.fillStyle = dg; g.fillRect(x, y, w, h * 0.12);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; var fs = Math.max(8, Math.min(15, h * 0.28)); g.font = '700 ' + fs + 'px system-ui,sans-serif'; var nom = R.nom; while (g.measureText(nom).width > w * 0.92 && fs > 7) { fs -= 0.5; g.font = '700 ' + fs + 'px system-ui,sans-serif'; } while (g.measureText(nom).width > w * 0.92 && nom.length > 4) nom = nom.slice(0, -2); g.fillText(nom, gm.x, y + h * 0.5);
    if (R.formule) { g.font = '500 ' + Math.max(7, fs * 0.8) + 'px system-ui,sans-serif'; g.fillStyle = '#333'; g.fillText(R.formule, gm.x, y + h * 0.8); } g.restore();
  }
  function accessoiresSupport(g, o, A) { // trépied et toile pour le bec ; flamme de secours
    if (A !== 'bunsen') return; var gm = S.geom(o), x = gm.x, y = gm.y0, haut = S.objs.some(function (c) { return c.sur === o.id; });
    if (haut) { var w = Math.max(gm.w * 1.5, 5 * S.L.pxCm), yy = y - 3.8 * S.L.pxCm * gm.k; g.save(); g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.moveTo(x - w / 2, yy); g.lineTo(x - w / 2 + 6, gm.yb); g.moveTo(x + w / 2, yy); g.lineTo(x + w / 2 - 6, gm.yb); g.stroke(); g.restore(); }
  }
  S.dessiner = function (dt) {
    var L = S.L; if (!L) return; var t = S.t;
    if (S.plaqueSale || !S.decorCv) S.plaque();
    if (LB.fx) { gF.setTransform(1, 0, 0, 1, 0, 0); gF.clearRect(0, 0, cF.width, cF.height); } else fondDecor(gF, t);
    var z = function (o) { var k = o.tenu ? 1e6 : 0, a = o.sur ? S.trouver(o.sur) : null; return k + (a ? a.y + 0.5 + (o.sous ? 0.2 : 0) : o.y); };
    var tri = S.objs.slice().sort(function (a, b) { return z(a) - z(b); });
    if (!LB.fx) { gF.setTransform(DPR, 0, 0, DPR, 0, 0); tri.forEach(function (o) { if (T[o.type].appareil) { dessinerObjet(gF, o, 'fond'); accessoiresSupport(gF, o, T[o.type].appareil); } }); }
    gV.setTransform(DPR, 0, 0, DPR, 0, 0); gV.clearRect(0, 0, L.w, L.h);
    tri.forEach(function (o) { if (LB.fx && T[o.type].appareil) { dessinerObjet(gV, o, 'fond'); accessoiresSupport(gV, o, T[o.type].appareil); } else dessinerObjet(gV, o, 'verre'); });
    if (!LB.fx) S.objs.forEach(function (o) { if (T[o.type].appareil === 'bunsen' && o.etat.allume) { var gm = S.geom(o), fl = 0.9 + 0.1 * Math.sin(S.t * 30), h = 4.6 * S.L.pxCm * fl, bleu = o.etat.air > 0.5, gr = gV.createLinearGradient(0, gm.y0, 0, gm.y0 - h); gr.addColorStop(0, bleu ? 'rgba(90,140,255,.95)' : 'rgba(255,190,60,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gV.fillStyle = gr; gV.beginPath(); gV.moveTo(o.x - gm.w * 0.12, gm.y0); gV.quadraticCurveTo(o.x - gm.w * 0.14, gm.y0 - h * 0.6, o.x, gm.y0 - h); gV.quadraticCurveTo(o.x + gm.w * 0.14, gm.y0 - h * 0.6, o.x + gm.w * 0.12, gm.y0); gV.fill(); } });
    if (!LB.fx) S.objs.forEach(function (o) { if (T[o.type].appareil === 'tesla' && o.etat.allume) { var gm = S.geom(o); gV.save(); gV.strokeStyle = 'rgba(190,150,255,.9)'; gV.lineWidth = 2; gV.shadowColor = '#b48cff'; gV.shadowBlur = 12; for (var k = 0; k < 3; k++) { var a = Math.random() * 6.28, x = o.x, y = gm.y0 + gm.h * 0.07; gV.beginPath(); gV.moveTo(x + Math.cos(a) * gm.w * 0.4, y); for (var i = 1; i < 8; i++) { x += Math.cos(a) * 18 + (Math.random() - .5) * 20; y += Math.sin(a) * 18 + (Math.random() - .5) * 20; gV.lineTo(x, y); } gV.stroke(); } gV.restore(); } });
    if (S.surcouche) S.surcouche(gV, dt);
    if (S.sel && !S.sel.tenu) { var gm = S.geom(S.sel); gV.save(); gV.strokeStyle = 'rgba(88,196,221,.85)'; gV.lineWidth = 2; gV.setLineDash([6, 5]); gV.strokeRect(gm.x0 - 5, gm.y0 - 5, gm.w + 10, gm.h + 10); gV.restore(); }
  };

  /* ---------- boucle ---------- */
  function lancer() {
    if (raf) return; dernier = performance.now();
    // juge de qualité commun (briques/qualite) : baisse ET remonte ; quatre niveaux, ceux du moteur d'effets (minimale à haute)
    if (!juge && window.QUALITE) { juge = window.QUALITE.creer({ niveaux: ['minimale', 'basse', 'moyenne', 'haute'], cle: 'voyages-laboratoire', echelleMin: 1 }); LB.qualite = juge; }
    raf = requestAnimationFrame(boucle);
  }
  function appliquerQualite() {
    // niveaux 0-1 : définition réduite (DPR 1,25 au plus) ; l'effet WebGL suit le niveau nommé
    var q = juge.index <= 1 ? 0.7 : 1;
    if (jugeIdx !== juge.index) { jugeIdx = juge.index; if (q !== qual) { qual = q; S.mise(); } jugeFx = false; }
    if (!jugeFx && LB.fx && LB.fx.qualite) { LB.fx.qualite(juge.niveau); jugeFx = true; }
  }
  function boucle(now) {
    raf = requestAnimationFrame(boucle); if ($('#paillasse').hidden) return; var dt = Math.max(0, Math.min(0.5, (now - dernier) / 1000)); dernier = now;
    var nPas = Math.max(1, Math.ceil(dt / 0.05)), h = dt / nPas;
    // qualité adaptative : si le rendu est lent, on baisse la résolution
    if (juge) { juge.image(now); appliquerQualite(); }
    else if (dt > 0.034) lent++; else lent = Math.max(0, lent - 1); if (!juge && lent > 40 && qual > 0.6) { qual = 0.7; lent = 0; S.mise(); if (LB.fx && LB.fx.qualite) LB.fx.qualite(qual); }
    // image lente : plusieurs petits pas plutôt qu'un grand
    for (var i = 0; i < nPas; i++) { S.t += h; if (LB.gestes && LB.gestes.pas) LB.gestes.pas(h); jouerFile(); zooms(h); physique(h); if (LB.fx && LB.fx.pas) LB.fx.pas(h, S); }
    S.dessiner(dt); if (LB.fx && LB.fx.dessiner) LB.fx.dessiner(S);
    if (S.apresRendu) { var f = S.apresRendu; S.apresRendu = null; try { f(); } catch (e) { console.error(e); } }
  }
  window.addEventListener('resize', function () { if (!$('#paillasse').hidden) S.mise(); });
  document.addEventListener('visibilitychange', function () { dernier = performance.now(); });
})();
