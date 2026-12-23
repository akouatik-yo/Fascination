/* Cultures (Voyages) — la coquille : accueil des stations, barre haute, fiche, son, photo, régie du temps, petites fabriques d'interface.
   Contrat avec les autres fichiers : voir CONTRAT.md de l'atelier (CU.station, ctx, ctx.regie). */
(function () {
  'use strict';
  var CU = window.CU = window.CU || {};
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var el = function (tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  CU.el = el; CU.clamp = clamp;

  // ---------- icônes (SVG en ligne, trait) ----------
  var P = {
    pause: '<path d="M8 5v14M16 5v14" />', lecture: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" />',
    rapide: '<path d="M4 5v14l8-7zM12 5v14l8-7z" fill="currentColor" />', film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    loupe: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>', photo: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    retour: '<path d="M14 5l-7 7 7 7M7 12h13"/>', goutte: '<path d="M12 3.5c3.5 4.5 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.5-6 6-10.5z"/>',
    sec: '<path d="M12 3.5c3.5 4.5 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.5-6 6-10.5z" opacity=".35"/><path d="M4 20L20 4"/>',
    soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    lune: '<path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5z"/>', flocon: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
    flamme: '<path d="M12 3c1 3.5 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.6 1.2 2.4 2 2.5C10 8.5 10.5 5.5 12 3z"/>',
    couvert: '<path d="M4 11a8 8 0 0 1 16 0z"/><path d="M3 11h18v3H3z"/><path d="M12 3v-.5"/>', air: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>', pincee: '<path d="M7 20c0-4 2-5 2-8M17 20c0-4-2-5-2-8M9 12c0-3 1-5 3-9 2 4 3 6 3 9"/><circle cx="10" cy="5" r=".8"/><circle cx="14" cy="6.5" r=".8"/>',
    oeil: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', micro: '<path d="M9 3h4l1 5-3 1zM11 9v6M7 21h10M8 21a5 5 0 0 1 8-4"/>',
    neuf: '<path d="M4 4v6h6M4.5 10A8 8 0 1 1 6 17"/>', note: '<path d="M6 4h9l4 4v12H6z"/><path d="M15 4v4h4"/>'
  };
  CU.icone = function (n, taille) { return '<svg class="cu-ic" viewBox="0 0 24 24" width="' + (taille || 22) + '" height="' + (taille || 22) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>'; };

  // ---------- images (embarquées en URL data dans le fichier autonome, sinon sur disque) ----------
  var cacheImg = {};
  CU.imgUrl = function (p) { return (window.CU_IMG && window.CU_IMG[p]) || p; };
  CU.img = function (p) {
    if (cacheImg[p]) return cacheImg[p];
    return (cacheImg[p] = new Promise(function (ok) { var i = new Image(); i.onload = function () { if (i.decode) i.decode().then(function () { ok(i); }, function () { ok(i); }); else ok(i); }; i.onerror = function () { ok(null); }; i.src = CU.imgUrl(p); }));
  };
  CU.alea = function (g) { var a = (g >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  // ---------- son (synthétisé, discret ; passe par la sortie commune) ----------
  var son = CU.son = { actif: true, contexte: null, sortie: null };
  function ac() {
    if (!son.contexte) {
      try {
        var C = window.AudioContext || window.webkitAudioContext; son.contexte = new C({ latencyHint: 0.1 });
        son.sortie = window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(son.contexte, { reglages: { espace: 22, salle: 'salle' } }) : null;
        son.bus = son.contexte.createGain(); son.bus.gain.value = 0.9;
        son.bus.connect(son.sortie ? son.sortie.entree : son.contexte.destination);
      } catch (e) { son.contexte = null; }
    }
    if (son.contexte && son.contexte.state === 'suspended') son.contexte.resume();
    return son.actif ? son.contexte : null;
  }
  function bruitBuf(c, d) { var n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (var i = 0; i < n; i++) x[i] = Math.random() * 2 - 1; return b; }
  function env(g, t0, a, d, v) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  son.clic = function () { var c = ac(); if (!c) return; var t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(760, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.07); env(g, t, 0.004, 0.09, 0.07); o.connect(g); g.connect(son.bus); o.start(t); o.stop(t + 0.15); };
  son.tic = function () { var c = ac(); if (!c) return; var t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruitBuf(c, 0.03); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 2; env(g, t, 0.002, 0.03, 0.05); s.connect(f); f.connect(g); g.connect(son.bus); s.start(t); };
  son.souffle = function () { var c = ac(); if (!c) return; var t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruitBuf(c, 0.7); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.5); f.Q.value = 0.8; env(g, t, 0.05, 0.55, 0.16); s.connect(f); f.connect(g); g.connect(son.bus); s.start(t); };
  son.bulle = function () { var c = ac(); if (!c) return; var t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = 280 + Math.random() * 400; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.07); env(g, t, 0.005, 0.1, 0.06); o.connect(g); g.connect(son.bus); o.start(t); o.stop(t + 0.2); };
  son.obturateur = function () { var c = ac(); if (!c) return; var t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruitBuf(c, 0.12); f.type = 'highpass'; f.frequency.value = 1500; env(g, t, 0.002, 0.08, 0.1); s.connect(f); f.connect(g); g.connect(son.bus); s.start(t); };
  var nappe = null, voulue = null;   // l'ambiance demandée par la station, gardée pendant que le son est coupé
  son.reprendreNappe = function () { if (voulue) son.nappe(true, voulue); };
  son.nappe = function (actif, o) {
    o = o || {}; voulue = actif ? o : null;
    if (!actif || !son.actif) { if (nappe) { var n = nappe; nappe = null; try { n.g.gain.setTargetAtTime(0.0001, n.c.currentTime, 0.5); setTimeout(function () { n.os.forEach(function (x) { try { x.stop(); } catch (e) { /* déjà arrêté */ } }); }, 2500); } catch (e) { /* rien */ } } return; }
    var c = ac(); if (!c) return;
    if (!nappe) {
      var g = c.createGain(); g.gain.value = 0.0001; var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.5;
      var os = [], base = [55, 82.4, 110.2];
      base.forEach(function (fr, i) { var oo = c.createOscillator(); oo.type = i ? 'sine' : 'triangle'; oo.frequency.value = fr; oo.detune.value = (i - 1) * 6; var gg = c.createGain(); gg.gain.value = i ? 0.45 : 0.6; oo.connect(gg); gg.connect(f); oo.start(); os.push(oo); });
      var lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); os.push(lfo);
      f.connect(g); g.connect(son.bus); nappe = { c: c, g: g, f: f, os: os };
    }
    var niv = (o.niveau == null ? 0.05 : o.niveau); nappe.g.gain.setTargetAtTime(niv, nappe.c.currentTime, 0.8);
    nappe.f.frequency.setTargetAtTime(500 + (o.grave == null ? 0.3 : o.grave) * 900, nappe.c.currentTime, 0.6);
  };

  // ---------- fabriques d'interface ----------
  var ui = CU.ui = {};
  ui.bouton = function (texte, o) { o = o || {}; var b = el('button', 'cu-btn' + (o.rond ? ' rond' : '') + (o.on ? ' on' : '') + (o.cls ? ' ' + o.cls : ''), (o.icone ? CU.icone(o.icone) : '') + (texte ? '<span>' + texte + '</span>' : '')); b.type = 'button'; if (o.titre) { b.title = o.titre; b.setAttribute('aria-label', o.titre); } if (o.onclick) b.addEventListener('click', function (e) { son.clic(); o.onclick(e); }); return b; };
  ui.rang = function (items, actif, surChoix, cls) {
    var r = el('div', 'cu-rang' + (cls ? ' ' + cls : '')), bs = {};
    items.forEach(function (it) { var b = ui.bouton(it.texte, { icone: it.icone, titre: it.titre || it.texte }); b.classList.add('seg'); b.addEventListener('click', function () { choisir(it.id); surChoix(it.id); }); bs[it.id] = b; r.append(b); });
    function choisir(id) { for (var k in bs) { bs[k].classList.toggle('on', k === id); bs[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'); } }
    choisir(actif); r.choisir = choisir; return r;
  };
  ui.curseur = function (label, min, max, pas, val, surChange) {
    var w = el('label', 'cu-curseur'), s = el('span', null, label), i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = pas; i.value = val;
    i.addEventListener('input', function () { surChange(+i.value); }); w.append(s, i); w.input = i; return w;
  };
  ui.feuille = function (titre) {
    var f = el('div', 'cu-feuille'), tete = el('div', 'tete', '<b>' + titre + '</b>'), fer = ui.bouton('', { rond: true, icone: 'moins', titre: 'Fermer' }), corps = el('div', 'corps');
    tete.append(fer); f.append(tete, corps); f.hidden = true;
    var o = { el: f, corps: corps, ouvrir: function () { f.hidden = false; }, fermer: function () { f.hidden = true; }, bascule: function () { f.hidden = !f.hidden; } };
    fer.addEventListener('click', o.fermer); return o;
  };

  // ---------- la régie du temps ----------
  function etiquette(unite, tH) {
    if (unite === 'jour') { var j = Math.floor(tH / 24), h = Math.floor(tH - j * 24); return 'Jour ' + j + ' · ' + h + ' h'; }
    if (unite === 'minute') { var m = Math.floor(tH * 60); return Math.floor(m / 60) + ' h ' + ('0' + (m % 60)).slice(-2); }
    return (Math.round(tH * 10) / 10).toString().replace('.', ',') + ' h';
  }
  var regies = [];
  function creerRegie(o) {
    o = o || {}; var vit = o.vitesses || [{ id: 'pause', icone: 'pause', hParS: 0 }, { id: 'x1', icone: 'lecture', hParS: 1 }];
    var R = { tH: 0, el: el('div', 'cu-regie'), _tic: [], _img: [], _snaps: [], _vmax: 0, courant: null, _fps: 60, _dette: 0, _vivant: true, _evVit: [], max_h: o.max_h || 1e9 };
    var barre = el('div', 'rang'), lab = el('div', 'lab', etiquette(o.unite, 0)), frise = null, bts = {};
    vit.forEach(function (v) { var b = ui.bouton('', { icone: v.icone, rond: true, titre: v.titre || v.id }); b.addEventListener('click', function () { R.vitesse(v.id); }); bts[v.id] = b; barre.append(b); });
    barre.append(lab);
    R.el.append(barre);
    if (o.instantanes) { frise = el('input', 'frise'); frise.type = 'range'; frise.min = 0; frise.max = 0; frise.step = 1; frise.value = 0; frise.setAttribute('aria-label', 'Remonter le temps'); R.el.append(frise); }
    R.vitesse = function (id) { var v = vit.filter(function (x) { return x.id === id; })[0]; if (!v) return; R.courant = v; for (var k in bts) bts[k].classList.toggle('on', k === id); R._evVit.forEach(function (f) { f(v); }); };
    R.pause = function () { R._avant = R.courant; R.vitesse(vit[0].id); };
    R.reprendre = function () { R.vitesse((R._avant && R._avant.hParS ? R._avant : vit[1] || vit[0]).id); };
    R.surTic = function (f) { R._tic.push(f); }; R.surImage = function (f) { R._img.push(f); }; R.surChangeVitesse = function (f) { R._evVit.push(f); };
    R.surInstantane = function (o2) { R._inst = o2; if (o2) prendre(); };
    R.fps = function () { return R._fps; };
    function prendre() { if (!R._inst) return; var j = Math.floor(R.tH / 24); R._snaps = R._snaps.filter(function (s) { return s.j < j; }); R._snaps.push({ j: j, tH: R.tH, obj: R._inst.prendre(R.tH) }); R._vmax = Math.max(R._vmax, R.tH); if (frise) { frise.max = Math.ceil(R._vmax); } }
    R.aller = function (tH) {
      if (!R._inst || !R._snaps.length) return; tH = clamp(tH, 0, R._vmax);
      var s = null; R._snaps.forEach(function (x) { if (x.tH <= tH + 1e-6) s = x; }); if (!s) s = R._snaps[0];
      R._inst.restaurer(s.obj, s.tH); R.tH = s.tH;
      while (R.tH < tH - 1e-6) { var d = Math.min(1, tH - R.tH); R.tH += d; R._tic.forEach(function (f) { f(d, R.tH); }); }
      lab.textContent = etiquette(o.unite, R.tH); R._enRetour = true; if (frise) frise.value = Math.round(R.tH);
    };
    if (frise) { frise.addEventListener('input', function () { if (R.courant && R.courant.hParS) R.pause(); R.aller(+frise.value); }); }
    var dernier = 0, raf = 0, fin = false;
    function boucle(now) {
      if (!R._vivant) return; raf = requestAnimationFrame(boucle);
      var dms = dernier ? Math.min(now - dernier, 500) : 16; dernier = now; R._fps += (clamp(1000 / Math.max(dms, 1), 1, 120) - R._fps) * 0.05;
      var hs = R.courant ? R.courant.hParS : 0;
      if (hs > 0) {
        if (R._enRetour) { R._enRetour = false; R._snaps = R._snaps.filter(function (s) { return s.tH <= R.tH; }); R._vmax = R.tH; }
        R._dette = Math.min(R._dette + hs * dms / 1000, 72);
        var t0 = performance.now(), ancien = Math.floor(R.tH / 24);
        var part = Math.max(o.budget_ms || 11, Math.min(44, dms * 0.5));   // à 30 images/s ou moins, la simulation garde sa part du temps
        while (R._dette > 1e-4 && performance.now() - t0 < part) {
          var d = Math.min(R._dette, 1, R.max_h - R.tH); if (d <= 0) { R.pause(); R._dette = 0; break; }
          R._dette -= d; R.tH += d; for (var i = 0; i < R._tic.length; i++) R._tic[i](d, R.tH);
          var nj = Math.floor(R.tH / 24); if (nj !== ancien) { ancien = nj; prendre(); }
        }
        lab.textContent = etiquette(o.unite, R.tH);
        if (frise) { frise.max = Math.ceil(Math.max(R._vmax, R.tH)); frise.value = Math.round(R.tH); R._vmax = Math.max(R._vmax, R.tH); }
      } else R._dette = 0;
      for (var k = 0; k < R._img.length; k++) R._img[k](now);
    }
    R.detruire = function () { R._vivant = false; cancelAnimationFrame(raf); };
    R.vitesse(o.depart || vit[0].id); regies.push(R); raf = requestAnimationFrame(boucle);
    return R;
  }

  // ---------- accueil, station, barre haute ----------
  var racine = null, accueilEl = null, stationEl = null, courant = null, surFicheFn = null;
  var toastEl = null, toastT = 0;
  function toast(t, ms) { if (!toastEl) return; toastEl.textContent = t; toastEl.classList.add('vu'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('vu'); }, ms || 3200); }
  function flash() { var f = el('div', 'cu-flash'); racine.append(f); setTimeout(function () { f.remove(); }, 380); }
  function photo(canvas, nom) {
    flash(); son.obturateur();
    try { canvas.toBlob(function (b) { if (!b) { toast('La photo n\'a pas pu être faite.'); return; } if (window.SOCLE && SOCLE.exporter) { SOCLE.exporter(b, (nom || 'cultures') + '.png', 'image/png'); toast('Photo enregistrée'); return; } var a = el('a'); a.href = URL.createObjectURL(b); a.download = (nom || 'cultures') + '.png'; document.body.append(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Photo enregistrée'); }, 'image/png'); } catch (e) { toast('La photo n\'a pas pu être faite.'); }
  }
  function ctxPour(s, titreEl) {
    var mien = [];
    var c = {
      titre: function (t, sous) { titreEl.innerHTML = t + (sous ? '<small>' + sous + '</small>' : ''); },
      surFiche: function (f) { surFicheFn = f; }, toast: toast, photo: photo, son: son, ui: ui, alea: CU.alea, img: CU.img, imgUrl: CU.imgUrl,
      regie: function (o) { var r = creerRegie(o); mien.push(r); return r; },
      versMicroscope: function (spec) { if (CU.echange && CU.echange.versMicroscope) return CU.echange.versMicroscope(spec, c); toast('Le passage au microscope arrive bientôt.'); },
      gl: function (canvas, opt) { try { return canvas.getContext('webgl2', Object.assign({ antialias: false, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' }, opt || {})); } catch (e) { return null; } },
      _regies: mien
    };
    return c;
  }
  function dessinerAccueil() {
    accueilEl.innerHTML = '<h1>Cultures</h1><p class="sous">Laisse la vie s\'installer, observe-la grandir, puis regarde-la de plus près.</p><div class="etagere"></div>';
    var et = accueilEl.querySelector('.etagere');
    CU.stations.forEach(function (s) {
      var b = el('button', 'carte'); b.type = 'button'; b.style.setProperty('--c1', (s.couleurs || ['#2d2418', '#17120c'])[0]); b.style.setProperty('--c2', (s.couleurs || ['#2d2418', '#17120c'])[1]); b.style.setProperty('--t', s.texte || '#f3e3b8');
      var v = el('div', 'vitrine'); if (typeof s.vignette === 'string') { var im = new Image(); im.alt = ''; im.src = CU.imgUrl(s.vignette); im.onerror = function () { im.remove(); }; v.append(im); } else if (typeof s.vignette === 'function') { try { s.vignette(v); } catch (e) { /* vignette facultative */ } }
      b.append(v, el('div', 'nom', s.titre), el('div', 'epoque', s.sous || '')); b.addEventListener('click', function () { son.clic(); CU.ouvrir(s.id); }); et.append(b);
    });
    // l'atlas de tous les sujets (cu-fiches.js) : on peut le feuilleter sans ouvrir une station
    if (window.ATLAS && CU.atlas) { var at = el('button', 'cu-btn atlas-accueil'); at.type = 'button'; at.textContent = 'Atlas des sujets'; at.addEventListener('click', function () { son.clic(); CU.atlas.ouvrir(''); }); accueilEl.append(at); }
  }
  CU.stations = [];
  CU.station = function (s) { CU.stations = CU.stations.filter(function (x) { return x.id !== s.id; }); CU.stations.push(s); CU.stations.sort(function (a, b) { return (a.ordre || 0) - (b.ordre || 0); }); if (accueilEl && !courant) dessinerAccueil(); };
  CU.ouvrir = function (id) {
    var s = CU.stations.filter(function (x) { return x.id === id; })[0]; if (!s) return; CU.fermer(true);
    accueilEl.hidden = true; stationEl.hidden = false; var hote = stationEl.querySelector('.cu-hote'), titreEl = stationEl.querySelector('.titre'); hote.innerHTML = '';
    var c = ctxPour(s, titreEl); c.titre(s.titre, s.sous); surFicheFn = null;
    courant = { s: s, ctx: c, h: null };
    try { courant.h = s.monter(hote, c) || {}; } catch (e) { toast('Cette station a eu un souci : ' + e.message, 6000); if (window.console) console.error(e); }
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// */ }
  };
  // « Voir dans la scène » : ouvre la station, puis lui demande de se mettre sur le sujet (elle peut ne pas savoir)
  CU.voir = function (stationId, sujet) { CU.ouvrir(stationId); if (sujet && courant && courant.h && courant.h.voir) { try { courant.h.voir(sujet); } catch (e) { if (window.console) console.error(e); } } };
  // une boîte ensemencée au Laboratoire (#culture=<identifiant>) : elle s'ouvre dans la bonne station et commence à pousser
  CU.recevoir = function (id) {
    var E = window.ECHANTILLON, e = E && E.sortir(id), s = e && CU.echange && CU.echange.ensemencement(e); if (!s || !s.especes.length) return false;
    var cle = s.especes[0].cle; if (cle === 'levures') CU.voir('cellules', 'levures'); else CU.voir('bacteries', { recu: cle, nom: e.nom });
    return true;
  };
  CU.fermer = function (silencieux) {
    if (!courant) return; var c = courant; courant = null;
    try { if (c.h && c.h.demonter) c.h.demonter(); } catch (e) { /* rien */ } c.ctx._regies.forEach(function (r) { r.detruire(); }); son.nappe(false);
    stationEl.querySelector('.cu-hote').innerHTML = ''; if (!silencieux) { stationEl.hidden = true; accueilEl.hidden = false; dessinerAccueil(); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* rien */ } }
  };
  CU.demarrer = function () {
    racine = document.getElementById('cu'); accueilEl = document.getElementById('accueil'); stationEl = document.getElementById('station'); toastEl = document.getElementById('toast');
    document.getElementById('b-retour').onclick = function () { son.clic(); CU.fermer(); };
    // la fiche du sujet en cours (identifiant donné par la station) : cu-fiches.js, au format de la brique atlas
    document.getElementById('b-fiche').onclick = function () { son.clic(); CU.atlas.fiche(surFicheFn ? surFicheFn() : null); };
    var bs = document.getElementById('b-son'); bs.onclick = function () { son.actif = !son.actif; bs.setAttribute('aria-pressed', son.actif ? 'true' : 'false'); bs.classList.toggle('coupe', !son.actif); if (!son.actif) { var v = voulue; son.nappe(false); voulue = v; } else { son.clic(); son.reprendreNappe(); } };
    window.addEventListener('resize', function () { if (courant && courant.h && courant.h.redim) courant.h.redim(); });
    // Socle commun : écran gardé allumé, plein écran, retour d'Android.
    if (window.SOCLE) {
      SOCLE.veille.garder(); SOCLE.plein.bouton(document.getElementById('b-plein'));
      SOCLE.retour.ajouter(function () {
        if (CU.atlas.ouverte()) { CU.atlas.fermer(); return true; }
        if (courant) { CU.fermer(); return true; }
        return false;
      });
    }
    dessinerAccueil(); var h = (location.hash || '').slice(1), q = h.split('=');
    if (q[0] === 'culture' && q[1]) CU.recevoir(decodeURIComponent(q[1])); else if (h && CU.stations.some(function (s) { return s.id === h; })) CU.ouvrir(h);
  };
})();
