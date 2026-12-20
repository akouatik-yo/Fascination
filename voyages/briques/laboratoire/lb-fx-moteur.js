/* Voyages — Laboratoire · moteur des réactions visuelles (B) : l'assemblage et l'interface (voir le contrat CONTRAT-FX).
   Un seul canvas WebGL 2 sous le verre détouré de A : décor éclairé par les effets (lumière portée = halo large de l'image
   précédente, comme la photo de Nimbus), contenus des récipients, filets, mousse, fumées et flammes advectées, étincelles,
   arcs, ondes de choc, halo, tirage qui laisse le décor de A intact sous 0,8. Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};
  LBFX.FICHIERS = ['lb-fx-glsl.js', 'lb-fx-spectre.js', 'lb-fx-recipient.js', 'lb-fx-fluide.js', 'lb-fx-particules.js', 'lb-fx-moteur.js'];
  var S = LBFX._S;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var QUAL = [
    { nom: 'haute', dpr: 2, cell: 6, iters: 20, halo: 6 },
    { nom: 'moyenne', dpr: 1.5, cell: 8, iters: 14, halo: 6 },
    { nom: 'basse', dpr: 1, cell: 11, iters: 10, halo: 5 },
    { nom: 'minimale', dpr: 0.75, cell: 14, iters: 8, halo: 4 }];

  function bouchon() {   // sans WebGL 2 : la même interface, sans effet
    var f = function () { return null; }, h = { arreter: f, regler: f, fini: true };
    return { ok: false, etape: f, dessiner: f, qualite: function () { return 'aucune'; }, pause: f, detruire: f, sur: f, ambiance: f, objet: f, lumiere: f,
      poserRecipient: f, majRecipient: f, retirerRecipient: f, transformCSS: function () { return ''; }, infos: function () { return null; }, contenu: f,
      verser: function () { return { cible: null, x: 0, y: 0 }; }, goutte: f, secouer: f, effet: function () { return h; } };
  }

  LBFX.creer = function (canvas, opts) {
    opts = opts || {};
    var gl = null;
    try { gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }); } catch (e) { gl = null; }
    if (!gl) return bouchon();
    var kit = LBFX._kit(gl), G = LBFX._G, F = G.F;
    var P = {
      decor: kit.prog(F.decor), sprite: kit.prog(F.sprite, G.VS_QUAD), recipient: kit.prog(F.recipient, G.VS_QUAD), fumee: kit.prog(F.fumee), bec: kit.prog(F.bec, G.VS_QUAD),
      part: kit.prog(F.part, F.VS_PART), filet: kit.prog(F.filet, F.VS_FILET), msplat: kit.prog(F.msplat, F.VS_MSPLAT), mousse: kit.prog(F.mousse), sph: kit.prog(F.sph, F.VS_SPH), mousse2: kit.prog(F.mousse2),
      bas: kit.prog(F.bas), haut: kit.prog(F.haut), final: kit.prog(F.final), noir: kit.prog(F.noir)
    };
    var fluide = LBFX._Fluide(kit, G), parts = LBFX._Particules(9000), mousse = LBFX._Mousse(1400);
    var texCN = kit.tex(256, 1, 'rgba16f', 'lin', S.tableCN());
    // tampons d'instances
    var vaoPart = gl.createVertexArray(), vboPart = gl.createBuffer();
    gl.bindVertexArray(vaoPart); gl.bindBuffer(gl.ARRAY_BUFFER, vboPart);
    for (var a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, a * 16); gl.vertexAttribDivisor(a, 1); }
    var vaoMs = gl.createVertexArray(), vboMs = gl.createBuffer();
    gl.bindVertexArray(vaoMs); gl.bindBuffer(gl.ARRAY_BUFFER, vboMs);
    for (a = 0; a < 2; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, a * 16); gl.vertexAttribDivisor(a, 1); }
    var vaoFil = gl.createVertexArray(), vboFil = gl.createBuffer();
    gl.bindVertexArray(vaoFil); gl.bindBuffer(gl.ARRAY_BUFFER, vboFil);
    for (a = 0; a < 2; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, a * 16); }
    gl.bindVertexArray(null);

    var E = {
      W: 1, H: 1, dpr: 1, q: 0, qAuto: (opts.qualite || 'auto') === 'auto', externe: !!opts.externe, labo: opts.labo || 'serieux', lumiere: 1, sol: null, hotte: null,
      decor: null, decorTex: null, decorDims: null, decorRect: null, recs: {}, ordre: [], objets: {}, lumieres: {}, effets: [], sources: [], lumDyn: [],
      filets: {}, gouttes: [], flaques: [], suies: [], piece: [0, 0, 0], pieceDec: 5, ebloui: 0, expo: 1, ondes: [], flash: 0, t: 0, pause: false, ecoute: {}, sonT: {}, chromas: [], arcs: [], pxParCm: 10, detruit: false,
      cibles: null, halo: [], mesure: { n: 0, s: 0, t0: 0, baisses: 0, dernier: 0 }
    };
    var Br = LBFX._Briques ? LBFX._Briques(gl, kit, E, S) : null;   // briques communes flamme et fumee (lb-fx-briques.js), facultatives
    if (opts.qualite && opts.qualite !== 'auto') E.q = Math.max(0, QUAL.findIndex(function (q) { return q.nom === opts.qualite; }));

    /* ---------- tailles ---------- */
    function cibles() {
      var cw = canvas.clientWidth || canvas.width || 300, ch = canvas.clientHeight || canvas.height || 150, Q = QUAL[E.q];
      var dpr = Math.min(window.devicePixelRatio || 1, Q.dpr);
      var w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
      if (E.cibles && E.cibles.w === w && E.cibles.h === h && E.cibles.q === E.q) return;
      if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h;
      E.W = cw; E.H = ch; E.dpr = dpr;
      if (E.cibles) { kit.liberer(E.cibles.scene); kit.liberer(E.cibles.ms); kit.liberer(E.cibles.msC); E.halo.forEach(function (l) { kit.liberer(l.d); kit.liberer(l.u); }); }
      var sc = kit.cible(w, h, 'rgba16f'), ms = kit.cible(Math.ceil(w / 2), Math.ceil(h / 2), 'rgba16f'), msC = kit.cible(Math.ceil(w / 2), Math.ceil(h / 2), 'rgba16f');
      E.halo = []; var lw = w, lh = h;
      for (var i = 0; i < Q.halo; i++) { lw = Math.max(1, Math.ceil(lw / 2)); lh = Math.max(1, Math.ceil(lh / 2)); E.halo.push({ d: kit.cible(lw, lh, 'rgba16f'), u: kit.cible(lw, lh, 'rgba16f') }); }
      E.cibles = { w: w, h: h, q: E.q, scene: sc, ms: ms, msC: msC };
      fluide.taille(cw, ch, Q.cell); fluide.iters = Q.iters;
    }
    var ro = null; try { ro = new ResizeObserver(function () { cibles(); }); ro.observe(canvas); } catch (e) { ro = null; }
    cibles();

    /* ---------- évènements ---------- */
    function emettre(nom, o) { (E.ecoute[nom] || []).forEach(function (f) { try { f(o); } catch (e) { console.error(e); } }); }
    function son(type, intensite, x, garde) {
      var now = E.t; if (E.sonT[type] && now - E.sonT[type] < (garde || 0.09)) return; E.sonT[type] = now;
      emettre('son', { type: type, intensite: clamp(intensite == null ? 0.6 : intensite, 0, 1), x: x == null ? 0.5 : x / E.W });
    }

    /* ---------- décor, objets, lampes ---------- */
    function televerser(img, srgb) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !srgb);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) { console.warn('LBFX : image illisible', e); }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function dims(img) { return [img.naturalWidth || img.videoWidth || img.width || 1, img.naturalHeight || img.videoHeight || img.height || 1]; }
    function ambiance(o) {
      o = o || {};
      if (o.labo) E.labo = o.labo;
      if (o.lumiere != null) E.lumiere = clamp(+o.lumiere, 0, 1);
      if (o.sol !== undefined) E.sol = o.sol;
      if (o.hotte !== undefined) E.hotte = o.hotte;
      if (o.decorRect) E.decorRect = o.decorRect;
      if (o.decor !== undefined) {
        if (E.decorTex) { gl.deleteTexture(E.decorTex); E.decorTex = null; }
        E.decor = o.decor;
        if (o.decor && dims(o.decor)[0] > 1) { E.decorTex = televerser(o.decor, true); E.decorDims = dims(o.decor); }
      }
    }
    function decorU() {
      var r = E.decorRect || { x: 0, y: 0, l: E.W, h: E.H }, d = E.decorDims || [1, 1];
      var ar = r.l / r.h, ai = d[0] / d[1], uv = [0, 0, 1, 1];
      if (ai > ar) { var w = ar / ai; uv = [(1 - w) / 2, 0, w, 1]; } else { var hh = ai / ar; uv = [0, (1 - hh) / 2, 1, hh]; }
      return { uDec: E.decorTex, uDR: [r.x, r.y, r.l, r.h], uDUV: uv, uHasDec: E.decorTex ? 1 : 0 };
    }
    function objet(id, o) {
      var ob = E.objets[id];
      if (!o) { if (ob && ob.tex) gl.deleteTexture(ob.tex); delete E.objets[id]; return; }
      if (!ob) ob = E.objets[id] = { z: 0 };
      if (o.image && (o.image !== ob.image || o.maj)) { if (ob.tex) gl.deleteTexture(ob.tex); ob.tex = televerser(o.image, false); ob.image = o.image; ob.dims = dims(o.image); }
      Object.assign(ob, o);
    }
    function lumiere(id, o) { if (!o) delete E.lumieres[id]; else E.lumieres[id] = Object.assign({}, E.lumieres[id] || {}, o); }

    /* ---------- récipients ---------- */
    function rec(id) { return E.recs[id] || null; }
    function poserRecipient(id, spec) {
      var r = E.recs[id];
      if (r) { r.liberer(); }
      r = new LBFX._Recipient(gl, kit, id, spec); E.recs[id] = r;
      majPxParCm(); return r;
    }
    function majPxParCm() { var l = Object.keys(E.recs).map(function (k) { return E.recs[k].pxParCm(); }).sort(function (a, b) { return a - b; }); if (l.length) E.pxParCm = l[l.length >> 1]; }
    function majRecipient(id, o) { var r = rec(id); if (!r || !o) return; if (o.x != null) r.x = o.x; if (o.y != null) r.y = o.y; if (o.echelle != null) r.echelle = o.echelle; if (o.angle != null) r.angle = o.angle; }
    function retirerRecipient(id) { var r = rec(id); if (!r) return; r.liberer(); delete E.recs[id]; delete E.filets[id]; majPxParCm(); }
    function infos(id) {
      var r = rec(id); if (!r) return null;
      var M = r.matrice(), b = r.bec(M), r0 = r.rows[0], p0 = r.versEcran(r0.xg, r0.y, M), p1 = r.versEcran(r0.xd, r0.y, M), surf = null;
      if (r.niv && r.volVis > 0.05 && !r.spec.vueDessus) {
        // la surface croise les parois : on cherche le passage du niveau sur chaque bord
        var xs = [];
        ['xg', 'xd'].forEach(function (cote) {
          for (var i = 0; i < r.rows.length - 1; i++) {
            var a = r.versEcran(r.rows[i][cote], r.rows[i].y, M), c = r.versEcran(r.rows[i + 1][cote], r.rows[i + 1].y, M);
            if ((a[1] - r.niv.s) * (c[1] - r.niv.s) <= 0 && a[1] !== c[1]) { var f = (r.niv.s - a[1]) / (c[1] - a[1]); xs.push(a[0] + (c[0] - a[0]) * f); break; }
          }
        });
        if (xs.length === 2) surf = { x0: Math.min(xs[0], xs[1]), x1: Math.max(xs[0], xs[1]), y: r.niv.s };
      }
      var tete = r.tete || 0, larg = Math.min(2.5, b.larg) * 0.5;
      var debit = tete > 0 && r.vol > 0.05 ? 26.6 * larg * Math.pow(tete, 1.5) / (1 + 6 * (r.visq || 0)) : 0;
      return { volume: r.vol, capacite: r.capacite, surface: surf, bec: { x: b.x, y: b.y }, debitVersable: Math.min(debit, r.vol * 4 + 1), ouverture: { x: (p0[0] + p1[0]) / 2, y: (p0[1] + p1[1]) / 2, l: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) }, contient: function (x, y) { return r.contient(x, y); } };
    }
    function lieu(p, quoi) {
      var r = p && p.cible != null ? rec(p.cible) : null;
      if (!r) return { x: p.x || E.W / 2, y: p.y || E.H / 2, r: null, ppc: E.pxParCm };
      var M = r.matrice(), r0 = r.rows[0], c = r.versEcran((r0.xg + r0.xd) / 2, r0.y, M), w = Math.abs(r0.xd - r0.xg) * r.echelle;
      if (quoi === 'surface' && r.niv && r.volVis > 0.05) { var ci = r.versImage(r.x, r.niv.s, M); var sp = r.versEcran((r.gx0 + r.gx1) / 2, ci[1], M); return { x: sp[0], y: r.niv.s, r: r, ppc: r.pxParCm(), w: (r.gx1 - r.gx0) * r.echelle * 0.8, col: c }; }
      if (quoi === 'fond') { var f = r.versEcran((r.gx0 + r.gx1) / 2, r.y1, M); return { x: f[0], y: f[1], r: r, ppc: r.pxParCm(), w: w }; }
      return { x: c[0], y: c[1], r: r, ppc: r.pxParCm(), w: w };
    }

    /* ---------- filets, gouttes, flaques ---------- */
    var GRAV = function () { return 981 * E.pxParCm; };
    // où tombe un point qui part de (x, y) avec (vx, vy) ? premier récipient traversé par son col, ou la paillasse
    function trajectoire(x, y, vx, vy, exclu) {
      var g = GRAV(), dt = 1 / 240, ids = Object.keys(E.recs);
      for (var k = 0; k < 480; k++) {
        var nx = x + vx * dt, ny = y + vy * dt; vy += g * dt;
        for (var i = 0; i < ids.length; i++) {
          var r = E.recs[ids[i]]; if (ids[i] === exclu || r.spec.vueDessus && false) continue;
          var hit = toucheRecipient(r, x, y, nx, ny); if (hit) return { cible: ids[i], x: hit[0], y: hit[1], r: r };
        }
        if (E.sol != null && ny > E.sol) return { cible: null, x: nx, y: E.sol };
        if (ny > E.H + 50) return { cible: null, x: nx, y: E.H };
        x = nx; y = ny;
      }
      return { cible: null, x: x, y: y };
    }
    function toucheRecipient(r, x, y, nx, ny) {
      var M = r.matrice();
      // entre par le col (segment du bord), ou atteint la surface du liquide à l'intérieur
      var r0 = r.rows[0], a = r.versEcran(r0.xg, r0.y, M), b = r.versEcran(r0.xd, r0.y, M);
      var hc = coupe(x, y, nx, ny, a, b);
      if (hc) {
        var t = hc[0], s = hc[1];
        if (t > 0.02 && t < 0.98 && s >= 0 && s <= 1) {
          if (r.niv && r.volVis > 0.05) { var surf = r.niv.s; if (ny < surf) return null; }
          return [nx, ny];
        }
      }
      if (r.contient(nx, ny) && !r.contient(x, y) && r.spec.vueDessus) return [nx, ny];
      if (r.contient(nx, ny) && r.niv && r.volVis > 0.05 && ny >= r.niv.s && y < r.niv.s) return [nx, r.niv.s];
      if (r.contient(nx, ny) && (!r.niv || r.volVis <= 0.05)) { var q = r.versImage(nx, ny, M); if (q[1] > r.y1 - 3) return [nx, ny]; }
      return null;
    }
    function passeLeCol(r, x, y, nx, ny) {
      var M = r.matrice(), r0 = r.rows[0], a = r.versEcran(r0.xg, r0.y, M), b = r.versEcran(r0.xd, r0.y, M);
      var hc = coupe(x, y, nx, ny, a, b);
      return !!hc && hc[0] >= 0 && hc[0] <= 1 && hc[1] >= 0 && hc[1] <= 1 && ny > y;
    }
    // intersection du pas p → q avec le segment a → b : [paramètre sur le pas, paramètre sur le segment]
    function coupe(x, y, nx, ny, a, b) {
      var dx = nx - x, dy = ny - y, ex = b[0] - a[0], ey = b[1] - a[1], D = dx * ey - dy * ex; if (Math.abs(D) < 1e-9) return null;
      var ax = a[0] - x, ay = a[1] - y;
      return [(ax * ey - ay * ex) / D, (ax * dy - ay * dx) / D];
    }
    function couleurDe(r) {
      var c = r && r.coucheGrille; if (!c) return [0.02, 0.02, 0.02, 0];
      return [c.a[0] + c.s * 0.8, c.a[1] + c.s * 0.8, c.a[2] + c.s * 0.8, 1];
    }
    function verser(src, dst, debit) {
      var r = rec(src); if (!r) return { cible: null, x: 0, y: 0 };
      var f = E.filets[src] || (E.filets[src] = { pts: [], debit: 0, acc: 0 });
      f.debit = Math.max(0, +debit || 0); f.dstVoulue = dst; f.vu = E.t;
      var M = r.matrice(), b = r.bec(M), ppc = r.pxParCm();
      var tete = Math.max(0.15, r.tete || 0), v0 = Math.min(30, Math.sqrt(2 * 981 * tete) * 0.4 + 5) * ppc;
      f.x = b.x; f.y = b.y; f.vx = b.dir * v0 * 0.8; f.vy = v0 * 0.2;
      var tr = trajectoire(b.x + b.dir * 1.5, b.y + 1, f.vx, f.vy, src);
      f.cible = tr.cible; f.couleur = couleurDe(r);
      return { cible: tr.cible, x: tr.x, y: tr.y };
    }
    function etapeFilets(dt) {
      var g = GRAV();
      Object.keys(E.filets).forEach(function (id) {
        var f = E.filets[id], r = rec(id);
        if (f.vu < E.t - 0.25) f.debit = 0;   // A n'appelle plus : le versement s'arrête
        if (r && f.debit > 0.01) {
          // un point par 1/90 s ; chaque point porte son débit (la section en découle)
          f.acc += dt; var pas = 1 / 90;
          while (f.acc >= pas) {
            f.acc -= pas;
            // chaque point a déjà parcouru le reste du pas : les points d'une même image s'échelonnent le long de la trajectoire
            var ta = f.acc + 0.002;
            f.pts.push({ x: f.x + f.vx * ta + (Math.random() - 0.5) * 0.4, y: f.y + f.vy * ta + 0.5 * g * ta * ta, vx: f.vx, vy: f.vy + g * ta, q: f.debit, c: f.couleur, age: ta, ch: f.chaine || 0, neuf: true });
          }
        } else { f.chaine = (f.chaine || 0) + 1; f.acc = 0; }
        var garde = [];
        for (var i = 0; i < f.pts.length; i++) {
          var p = f.pts[i], ox = p.x, oy = p.y;
          if (p.neuf) p.neuf = false; else { p.age += dt; p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
          var touche = null, ids = Object.keys(E.recs);
          if (p.dans && E.recs[p.dans]) {
            // entré par le col : il glisse le long de la paroi jusqu'à la surface
            var rd = E.recs[p.dans], Md = rd.matrice(), qd = rd.versImage(p.x, p.y, Md), wd = rd.largeur(qd[1]);
            if (qd[0] < wd[0] + 1 || qd[0] > wd[1] - 1) { qd[0] = clamp(qd[0], wd[0] + 1, wd[1] - 1); var pe = rd.versEcran(qd[0], qd[1], Md); p.x = pe[0]; p.vx *= 0.3; }
            if (!rd.niv || rd.volVis <= 0.05 ? qd[1] > rd.y1 - 2 : p.y >= rd.niv.s) touche = { r: rd, x: p.x, y: rd.niv && rd.volVis > 0.05 ? rd.niv.s : p.y };
          }
          for (var k = 0; k < ids.length && !touche && !p.dans; k++) {
            if (ids[k] === id) continue; var rk = E.recs[ids[k]], h = toucheRecipient(rk, ox, oy, p.x, p.y);
            if (h) { touche = { r: rk, x: h[0], y: h[1] }; break; }
            if (passeLeCol(rk, ox, oy, p.x, p.y)) { p.dans = ids[k]; break; }
          }
          if (touche) {
            var rr = touche.r; rr.dernierImpact = { x: touche.x, y: touche.y, t: rr.t }; rr.actif = 2; f.queue = { x: touche.x, y: touche.y, vx: p.vx, vy: p.vy, q: p.q, c: p.c, ch: p.ch, t: E.t };
            if (Math.random() < 0.5) rr.emettreBulles(0.6, 'fines', 'point'), rr.pointBulles = rr.versImage(touche.x, touche.y + 6);
            if (Math.random() < 0.08 * Math.min(4, p.q / 5)) gouttelettes(touche.x, touche.y, 2, p.c, E.pxParCm * 0.12);
            var gi = rr.versImage(touche.x, touche.y + 4), gx = ((gi[0] - rr.gx0) / rr.cw) | 0, gy = ((gi[1] - rr.y0) / rr.ch) | 0;
            if (gx >= 0 && gx < rr.GW && gy >= 0 && gy < rr.GH) { var ci = gy * rr.GW + gx; rr.v[ci] += 2 * Math.min(3, p.q / 4); if (gy + 1 < rr.GH) rr.v[ci + rr.GW] += Math.min(3, p.q / 4); }
            son('plouf', Math.min(1, p.q / 20), touche.x, 0.25);
            continue;
          }
          if (E.sol != null && p.y >= E.sol) { flaque(p.x, p.q / 90, p.c); if (Math.random() < 0.15) gouttelettes(p.x, E.sol - 1, 2, p.c, E.pxParCm * 0.1); continue; }
          if (p.y > E.H + 40 || p.age > 3) continue;
          garde.push(p);
        }
        f.pts = garde;
        if (!f.pts.length && f.debit <= 0.01) delete E.filets[id];
      });
      // gouttes de pipette
      E.gouttes = E.gouttes.filter(function (d) {
        d.vy += g * dt; var ox = d.x, oy = d.y; d.x += d.vx * dt; d.y += d.vy * dt;
        var r = rec(d.dst);
        if (r) { var h = toucheRecipient(r, ox, oy, d.x, d.y); if (h) { r.derniereGoutte = { x: h[0], y: h[1], t: r.t }; ondulation(r, h[0], h[1]); son('goutte', 0.5, h[0], 0.05); if (d.cb) d.cb(); gouttelettes(h[0], h[1], 1, d.c, E.pxParCm * 0.08); return false; } }
        if (E.sol != null && d.y > E.sol) { flaque(d.x, 0.05, d.c); return false; }
        return d.y < E.H + 30;
      });
    }
    function ondulation(r, x, y) {
      var gi = r.versImage(x, y + 5), gx = ((gi[0] - r.gx0) / r.cw) | 0, gy = ((gi[1] - r.y0) / r.ch) | 0;
      // anneau tourbillonnaire d'une goutte : deux tourbillons qui descendent (le « champignon » de l'encre)
      for (var dy = 0; dy < 3; dy++) for (var dx = -2; dx <= 2; dx++) { var X = gx + dx, Y = gy + dy; if (X < 0 || Y < 0 || X >= r.GW || Y >= r.GH) continue; var i = Y * r.GW + X; r.v[i] += 9 * (1 - Math.abs(dx) / 3); r.u[i] += dx * 1.5; }
      r.onde = Math.min(4, r.onde + 0.8); r.actif = 2;
    }
    function gouttelettes(x, y, n, c, rayon) {
      var col = c ? [Math.exp(-c[0] * 0.6), Math.exp(-c[1] * 0.6), Math.exp(-c[2] * 0.6)] : [0.8, 0.85, 0.9];
      for (var i = 0; i < n; i++) parts.ajouter({ x: x, y: y, vx: rnd(-1, 1) * 40 * E.pxParCm / 10, vy: -rnd(30, 90) * E.pxParCm / 10, vie: rnd(0.3, 0.6), taille: Math.max(0.9, rayon * rnd(0.6, 1.3)), sorte: 2, c: col, k: 0.85, grav: 1 });
    }
    function flaque(x, vol, c) {
      if (E.sol == null) return;
      var fl = null; for (var i = 0; i < E.flaques.length; i++) if (Math.abs(E.flaques[i].x - x) < E.flaques[i].rx + 8) { fl = E.flaques[i]; break; }
      if (!fl) { fl = { x: x, vol: 0, c: c, rx: 0 }; E.flaques.push(fl); if (E.flaques.length > 8) E.flaques.shift(); }
      fl.vol += vol; fl.rx = Math.sqrt(fl.vol) * E.pxParCm * 1.4 + 3; fl.c = c || fl.c; fl.t = E.t;
      if (!fl.annonce || E.t - fl.annonce > 1) { fl.annonce = E.t; emettre('flaque', { x: x, volume: fl.vol }); }
    }
    function goutte(src, dst, o) {
      var rs = rec(src), rd = rec(dst), x, y;
      if (rs) { var M = rs.matrice(), bas = rs.versEcran((rs.gx0 + rs.gx1) / 2, rs.y1 + 2, M); x = bas[0]; y = bas[1]; }
      else if (rd) { var l = lieu({ cible: dst }); x = l.x; y = l.y - 40; } else return;
      var c = o && o.couleur ? LBFX._absorbance(o.couleur, o.opacite).concat([1]) : couleurDe(rs);
      E.gouttes.push({ x: x, y: y, vx: 0, vy: 0, dst: dst, c: c });
    }
    function secouer(id, k) { var r = rec(id); if (r) { r.secousse = Math.min(1.5, (r.secousse || 0) + (k == null ? 0.6 : k)); r.actif = 2; } }

    /* ---------- effets ---------- */
    var avertis = {};
    function src(o) { E.sources.push(o); }
    function eclatPiece(c, k, dec) { E.piece = [E.piece[0] + c[0] * k, E.piece[1] + c[1] * k, E.piece[2] + c[2] * k]; E.pieceDec = dec || 5; }
    function lum(x, y, r, c, k) { E.lumDyn.push({ x: x, y: y, r: r * 0.7, c: c, k: k * 0.3 }); }   // relatif à l'ambiance d'un labo allumé (1)
    function selC(p, def) { var s = p.sel ? S.sel(p.sel) : null; if (s) return s.map(function (v) { return v * S.eclat(p.sel); }); if (p.couleur) return S.lin(p.couleur); return def; }

    var EFFETS = {
      bulles: function (p) {
        var r = rec(p.cible); if (!r) return null;
        r.debitBulles = clamp((p.debit == null ? 0.5 : p.debit) * (p.intensite == null ? 1 : p.intensite), 0, 1.5); r.tailleBulles = p.taille || 'moyennes'; r.depuisBulles = p.depuis || 'fond';
        if (p.x != null && p.depuis === 'point') r.pointBulles = r.versImage(p.x, p.y);
        return { maj: function (dt, e) { if (!E.recs[p.cible]) return false; son('bulles', 0.3 + 0.5 * r.debitBulles, null, 0.6); return true; }, fin: function () { r.debitBulles = 0; }, regler: function (q) { if (q.debit != null) r.debitBulles = q.debit; } };
      },
      mousse: function (p) {
        var r = rec(p.cible); if (!r) return null;
        if (!p.rigide) return mousseCorde(p, r);
        var id = ++E.uidMousse || (E.uidMousse = 1);
        var vol = p.volume || 600, duree = Math.min(p.duree || 3, 10), rCm = clamp(0.3 + vol / 6000, 0.3, 0.6), ppc = r.pxParCm(), rPx = rCm * ppc;
        // vue de côté : la mousse d'un volume V couvre à peu près V^(2/3) cm² à l'écran (un tas en 3D vu en projection)
        var aire = 2.2 * Math.pow(vol, 2 / 3), total = Math.min(900, aire / (Math.PI * rCm * rCm)), vP = vol / total, fait = 0, coul = S.lin(p.couleur || '#f4f2ea'), ray = (p.rayures || []).map(S.lin);
        var o = { src: id, push: { dx: 0, dy: 0 } };
        E.poussee = E.poussee || {}; E.poussee[id] = o.push;
        var lean = rnd(-0.25, 0.25);
        return {
          maj: function (dt, e) {
            if (!E.recs[p.cible]) return false;
            var t = e.t, taux = total / duree * (t < duree * 0.25 ? 1.4 : 1) * (t < duree ? 1 : 0);
            var nb = taux * dt + (o.reste || 0), k = Math.floor(nb); o.reste = nb - k;
            var M = r.matrice(), sIm = r.niv && r.volVis > 0.05 ? r.versImage(r.x, r.niv.s, M)[1] : r.y1 - 4;
            // vitesse de sortie : le débit de mousse passe par le col
            var r0w = Math.abs(r.rows[0].xd - r.rows[0].xg) * r.cm, vSort = clamp(total * Math.PI * rCm * rCm / duree / Math.max(0.5, r0w) * 3, 10, 80) * ppc;
            // par rangées : une bulle par couloir sur toute la largeur → la colonne sort d'un bloc et les rayures restent continues
            var w = r.largeur(sIm - 2), lw = (w[1] - w[0]) * r.echelle, nl = Math.max(3, Math.min(11, Math.round(lw / (rPx * (p.rigide ? 1.7 : 1.5)))));
            o.rang = (o.rang || 0) + k / nl;
            while (o.rang >= 1 && fait < total) {
              o.rang -= 1; o.ligne = (o.ligne || 0) + 1;
              for (var j = 0; j < nl; j++, fait++) {
                var u = (j + 0.5 + (o.ligne % 2 ? 0.25 : -0.25)) / nl, mrg = p.rigide ? 0.15 : 0;
                var ix = w[0] + (mrg + u * (1 - 2 * mrg)) * (w[1] - w[0]), pnt = r.versEcran(ix, sIm - rPx / r.echelle, M);
                var c = coul;
                                if (p.rigide) c = c.map(function (v) { return v * rnd(0.7, 1.2); });
                mousse.ajouter({ x: pnt[0], y: pnt[1], vx: 0, vy: p.rigide ? 0 : -vSort, r: rPx * (p.rigide ? rnd(0.75, 1.45) : rnd(0.95, 1.05)), c: c, tenue: p.tenue || 18, rigide: !!p.rigide, src: id });
              }
            }
            // la pression pousse la mousse vers le col (écoulement « bouchon ») ; à la sortie, le colorant des parois la raye
            if (!p.rigide) {
              var MM = mousse.M, nM = mousse.n, r0 = r.rows[0], ga = r.versEcran(r0.xg, r0.y, M), gb = r.versEcran(r0.xd, r0.y, M), axe = (ga[0] + gb[0]) / 2, yb = (ga[1] + gb[1]) / 2, lc = Math.max(4, Math.abs(gb[0] - ga[0]));
              var pousse = t < duree + 0.6;
              for (var q = 0; q < nM; q++) {
                if (MM.src[q] !== id || MM.sortie[q]) continue;
                if (MM.y[q] < yb) {
                  MM.sortie[q] = 1;
                  if (ray.length) { var lane = clamp(Math.floor((MM.x[q] - (axe - lc / 2)) / lc * ray.length * 2), 0, ray.length * 2 - 1); var cq = lane % 2 === 0 ? ray[(lane / 2) % ray.length] : coul, mixk = lane % 2 === 0 ? 0.75 : 0; MM.c[q * 3] = cq[0] * mixk + coul[0] * (1 - mixk); MM.c[q * 3 + 1] = cq[1] * mixk + coul[1] * (1 - mixk); MM.c[q * 3 + 2] = cq[2] * mixk + coul[2] * (1 - mixk); }
                  continue;
                }
                if (pousse && r.contient(MM.x[q], MM.y[q])) {
                  // continuité : lente dans la panse, rapide dans le col
                  var qi = r.versImage(MM.x[q], MM.y[q], M), wl = r.largeur(qi[1]), lw2 = Math.max(lc, (wl[1] - wl[0]) * r.echelle), vloc = vSort * Math.pow(lc / lw2, 2);
                  MM.vx[q] += (axe - MM.x[q]) * dt * 6 * (lc / lw2); MM.vy[q] = Math.min(MM.vy[q], -vloc * 0.9);
                }
              }
              // juste sorties : la colonne reste serrée (pas d'éventail)
              for (q = 0; q < nM; q++) if (MM.src[q] === id && MM.sortie[q] && MM.y[q] < yb && MM.y[q] > yb - 6 * lc && MM.age[q] < duree + 1) { MM.vx[q] = MM.vx[q] * 0.85 + (axe - MM.x[q]) * 0.02 / Math.max(dt, 0.01) * 0.05; }
            }
            if (p.rigide) { o.push.dy = t < duree ? (vol / Math.max(duree, 0.5)) / (3.14 * Math.pow((r.gx1 - r.gx0) * r.cm / 2, 2)) * ppc * 0.8 : 0; o.push.dx = o.push.dy * lean * 0.3; o.push.amp = o.push.dy * 0.9; o.push.w = 0.9; o.push.ph = o.push.ph || rnd(0, 6.28); }
            if (p.vapeur && !p.rigide) { var top = mousse.plusHaut(id); if (top && t < duree + 4) src({ x: top[0], y: top[1] - rPx, r: rPx * 2, sorte: 0, vy: -40, fumee: 0.35, chaleur: 0.8, couleur: [0.92, 0.92, 0.92] }); }
            if (t < duree) son('pschitt', 0.7, null, 0.4);
            return t < duree + (p.tenue || 18) + 8 || mousse.compte(id) > 0;
          }
        };
      },
      transition: function (p) { var r = rec(p.cible); if (r) r.transition = { front: p.front || 'point', duree: p.duree == null ? 2 : p.duree }; return null; },
      oscillation: function (p) {
        var r = rec(p.cible); if (!r) return null;
        r.osc = { couleurs: p.couleurs && p.couleurs.length ? p.couleurs : ['#ffffff', '#d9a020', '#141a3a'], periode: p.periode || 6, cycles: p.cycles, front: p.front || 'uniforme', t: 0 };
        return { maj: function () { return !!(E.recs[p.cible] && r.osc); }, fin: function () { r.osc = null; } };
      },
      fumee: function (p) {
        var sorte = p.sorte || 'fumee', c = S.lin(p.couleur || (sorte === 'vapeur' ? '#f2f4f6' : sorte === 'brouillard' ? '#e8eef2' : sorte === 'gaz' ? '#b8742a' : '#6b6b6b'));
        var ch = p.chaleur != null ? p.chaleur : sorte === 'vapeur' ? 0.9 : sorte === 'brouillard' ? -1 : sorte === 'gaz' ? 0.1 : 0.5;
        return { maj: function (dt, e) {
          var l = lieu(p, 'col'); if (p.cible != null && !l.r) return false;
          var k = (p.debit == null ? 0.6 : p.debit) * (p.intensite == null ? 1 : p.intensite), w = l.w || 20;
          src({ x: l.x + rnd(-0.2, 0.2) * w, y: l.y - 2, r: Math.max(6, w * 0.45), sorte: 0, vx: rnd(-8, 8), vy: ch < 0 ? 25 : -30 * ch, fumee: k * (sorte === 'vapeur' ? 0.9 : 1.6), chaleur: Math.max(0, ch) * 1.2, couleur: c });
          return true;
        } };
      },
      flamme: function (p) {
        var sorte = p.sorte || 'surface', fc = selC(p, null), bleu = !p.sel && !p.couleur && (sorte === 'surface' || sorte === 'souffle');
        if (bleu) fc = S.sel('bleu');
        var part = fc ? (bleu ? 0.7 : 1) : 0, taille = p.taille == null ? 0.6 : p.taille;
        var r0 = p.cible != null ? rec(p.cible) : null;
        if (sorte === 'souffle' && r0) { r0.lumi = { c: S.sel('bleu'), k: 2.5, montee: 0.05, descente: 0.4, duree: 0.25, t: 0 }; son('souffle', 0.9); }
        if (sorte === 'boule') son('souffle', 0.8);
        return { maj: function (dt, e) {
          var l = lieu(p, sorte === 'surface' ? 'surface' : 'col'); if (p.cible != null && !l.r) return false;
          var ppc = l.ppc, w = l.w || 3 * ppc, t = e.t, k = (p.intensite == null ? 1 : p.intensite);
          if (sorte === 'surface') {
            for (var i = 0; i < 3; i++) src({ x: l.x + (i - 1) * w * 0.3, y: l.y - 2, r: Math.max(5, w * 0.18), sorte: 1, vy: -40, chaleur: 2.2 * k * taille, combustible: 1.6 * k * taille, flamme: fc || [0, 0, 0], part: part });
            lum(l.x, l.y - w * 0.4, w * 1.5, fc || [1, 0.6, 0.25], 0.8 * k * taille);
          } else if (sorte === 'jet' || sorte === 'souffle') {
            var fort = sorte === 'souffle' ? Math.max(0, 1 - t / 0.9) * 2.5 : 1;
            src({ x: l.x, y: l.y - 4, r: Math.max(5, (l.w || 2 * ppc) * 0.35), sorte: 4, vy: -(90 + 260 * fort) * ppc / 10, chaleur: 2.5 * k * fort * taille + 0.5, combustible: 2.2 * k * fort * taille + 0.4, flamme: fc || [0, 0, 0], part: part });
            lum(l.x, l.y - 3 * ppc, 6 * ppc, fc || [1, 0.6, 0.25], 1.2 * k * fort);
            if (sorte === 'souffle' && t > 1.1) return false;
          } else if (sorte === 'boule') {
            if (t < 0.25) { src({ x: l.x, y: l.y - 2 * ppc, r: 3 * ppc * (0.5 + taille), sorte: 3, vx: 3 + 4 * taille, chaleur: 9 * taille, combustible: 8 * taille, flamme: fc || [0, 0, 0], part: part }); }
            lum(l.x, l.y - 3 * ppc, 14 * ppc, fc || [1, 0.55, 0.2], 3 * Math.exp(-t * 2.5) * taille);
            if (t > 2.5) return false;
          }
          return true;
        } };
      },
      bec: function (p) {
        var st = Object.assign({ x: 0, y: 0, gaz: 0.7, air: 1, sel: null, intensite: 1 }, p);
        var o = { bec: st, maj: function (dt, e) {
          var ppc = st.ppc || E.pxParCm, sc = st.sel ? S.sel(st.sel) : null, H = (st.air > 0.5 ? 7 : 11) * ppc * (0.5 + st.gaz * 0.7) * (sc ? 1.9 : 1);
          o.dessin = { x: st.x, y: st.y, H: H, W: 1.3 * ppc * (1 + (1 - st.air) * 0.5) * (sc ? 2.4 : 1), gaz: st.gaz * st.intensite, air: clamp(st.air, 0, 1), sel: sc || [0, 0, 0], selK: sc ? S.eclat(st.sel) * 1.3 : 0 };
          if (sc) { E.extraAdd.push([st.x, st.y - H * 0.45, H * 0.16, 4, 0, H * 0.3, sc[0], sc[1], sc[2], 0.3]); E.ebloui += 0.08; }
          src({ x: st.x, y: st.y - H * 0.9, r: Math.max(4, ppc * 1.2), sorte: 2, vy: -60, chaleur: 1.4 * st.gaz });
          var c = sc ? sc : st.air > 0.5 ? [0.35, 0.5, 1] : [1, 0.6, 0.22];
          lum(st.x, st.y - H * 0.5, (sc ? 12 : 9) * ppc, c, (st.air > 0.5 && !sc ? 0.35 : sc ? 1.4 : 1.1) * st.gaz);
          if (sc && Math.random() < dt * 40) parts.ajouter({ x: st.x + rnd(-0.5, 0.5) * ppc, y: st.y - H * rnd(0.15, 0.75), vx: rnd(-10, 10), vy: -rnd(80, 180), vie: rnd(0.1, 0.25), taille: 1.6, sorte: 0, c: sc, k: 3.5, grav: -0.05 });
          son('souffle', 0.12 * st.gaz, st.x, 2.5);
          return true;
        }, regler: function (q) { Object.assign(st, q); } };
        return o;
      },
      etincelles: function (p) {
        var sorte = p.sorte || 'gerbe', nb = p.nombre || (sorte === 'cierge' ? 300 : 120), T0 = p.temperature || (sorte === 'cierge' ? 2600 : 2200), coul = p.sel || p.couleur ? selC(p, null) : null;
        var vit = p.vitesse || 260, dir = p.direction == null ? -Math.PI / 2 : p.direction, ouv = p.ouverture == null ? (sorte === 'fontaine' ? 0.5 : sorte === 'gerbe' ? Math.PI : 6.3) : p.ouverture;
        var duree = p.duree != null ? p.duree : sorte === 'gerbe' ? 0 : 3, fait = 0;
        function une(l, ppc) {
          var a = dir + (Math.random() - 0.5) * ouv, v = vit * rnd(0.35, 1.1) * ppc / 10;
          var T = T0 * rnd(0.85, 1.1), c = coul || [0, 0, 0];
          parts.ajouter({ x: l.x + rnd(-1, 1), y: l.y + rnd(-1, 1), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: rnd(0.4, 1.3) * (sorte === 'cierge' ? 0.35 : 1), taille: rnd(0.9, 1.6), sorte: 0, c: c, k: coul ? 3 : 1.6, temp: coul ? 0 : T, refroid: coul ? 0 : 900, frein: sorte === 'cierge' ? 2.5 : 0.6, grav: sorte === 'pluie' ? 1 : 0.55, rebond: 0.35 });
        }
        return { maj: function (dt, e) {
          var l = lieu(p, 'col'); if (p.cible != null && !l.r) return false;
          var ppc = l.ppc, t = e.t;
          if (duree <= 0) { if (t === 0 || !fait) { for (var i = 0; i < nb; i++) une(l, ppc); fait = nb; lum(l.x, l.y, 14 * ppc, coul || [1, 0.7, 0.35], 2); son('crepite', 0.8, l.x); } return t < 0.5; }
          var taux = nb / Math.max(0.2, duree) * (sorte === 'crepite' ? (Math.random() < dt * 6 ? 25 : 0) : 1);
          var k = Math.floor(taux * dt + Math.random()); for (var j = 0; j < k; j++) une(l, ppc);
          if (sorte === 'cierge') { E.extraAdd.push([l.x, l.y, 2.2 * ppc * 0.4, 4, 0, 0, 1, 0.92, 0.75, 6]); }
          lum(l.x, l.y, 10 * ppc, coul || [1, 0.75, 0.45], 1.2);
          son('crepite', 0.5, l.x, 0.15);
          return t < duree;
        } };
      },
      explosion: function (p) {
        var pw = clamp(p.puissance == null ? 0.5 : p.puissance, 0.02, 1), fc = selC(p, null), l0 = lieu(p, 'col'), ppc = l0.ppc;
        var cx = l0.x, cy = l0.y - (l0.r ? ppc * 1.0 : 0), R = (1.2 + 4 * pw) * ppc;   // rayon de la boule de feu
        // étincelles projetées en arcs, braises qui durent, éclats (verre si un récipient éclate)
        var nS = Math.round(60 + 380 * pw), nD = l0.r && p.eclats !== false ? Math.round(10 + 50 * pw) : Math.round(10 * pw);
        for (var i = 0; i < nS; i++) {
          var a = rnd(-Math.PI, 0.25) + (Math.random() < 0.15 ? Math.PI : 0), v = Math.pow(Math.random(), 0.6) * (220 + 1000 * pw) * ppc / 10, braise = Math.random() < 0.3;
          parts.ajouter({ x: cx + rnd(-0.3, 0.3) * R, y: cy + rnd(-0.3, 0.3) * R, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: braise ? rnd(1.2, 2.6) : rnd(0.4, 1.3), taille: braise ? rnd(1.4, 2.4) : rnd(0.9, 1.6), sorte: 0, c: fc || [0, 0, 0], k: fc ? 3 : 2, temp: fc ? 0 : rnd(2300, 3200), refroid: fc ? 0 : (braise ? 450 : 1200), frein: braise ? 0.4 : 0.9, grav: 0.8, rebond: 0.35 });
        }
        var vc = l0.r && l0.r.spec.verre === 'ambre' ? [0.5, 0.3, 0.1] : [0.78, 0.88, 0.9];
        for (i = 0; i < nD; i++) { var a2 = rnd(-Math.PI, 0), v2 = rnd(0.3, 1) * (200 + 700 * pw) * ppc / 10; parts.ajouter({ x: cx, y: cy, vx: Math.cos(a2) * v2, vy: Math.sin(a2) * v2, vie: rnd(1.5, 3), taille: rnd(1.2, 3.2) * (1 + pw), sorte: 3, c: l0.r ? vc : [0.25, 0.22, 0.2], k: 1, grav: 1, rebond: 0.25, vrot: rnd(-20, 20) }); }
        // onde de choc (deux anneaux), secousse, son, éclair blanc qui éclaire toute la pièce
        E.ondes.push({ x: cx, y: cy, r: 0, v: (700 + 2200 * pw) * ppc / 10, k: 0.35 + 1.1 * pw, t: 0 });
        if (pw > 0.35) E.ondes.push({ x: cx, y: cy, r: -R * 0.6, v: (500 + 1200 * pw) * ppc / 10, k: 0.25 + 0.6 * pw, t: 0 });
        emettre('secousse', { amplitude: 4 + 22 * pw, duree: 0.3 + 0.8 * pw });
        son(pw < 0.2 ? 'pop' : 'boum', 0.4 + 0.6 * pw, cx, 0.05);
        E.flash = Math.max(E.flash, 0.04 + 0.12 * pw);
        eclatPiece(fc || [1, 0.85, 0.65], 0.5 + 1.1 * pw, 16);
        // suie sur le carrelage et la paillasse
        if (pw > 0.25) for (i = 0; i < 3 + 8 * pw; i++) E.suies.push({ x: cx + rnd(-1, 1) * R * 1.2, y: cy - rnd(0, 1.6) * R, r: R * rnd(0.4, 1.1), k: rnd(0.25, 0.55) * pw, n: Math.random() * 100 });
        if (E.suies.length > 40) E.suies.splice(0, E.suies.length - 40);
        return { maj: function (dt, e) {
          var t = e.t;
          // souffle puis boule de feu qui monte en champignon (le panache chaud s'élève, le confinement de la vorticité l'enroule)
          if (t < 0.08) src({ x: cx, y: cy, r: R * 0.7, sorte: 3, vx: 8 + 16 * pw, chaleur: 60 * pw + 15, combustible: 40 * pw + 8, flamme: fc || [0, 0, 0], part: fc ? 1 : 0 });
          if (t < 0.6) { var mt = cy - t * (40 + 110 * pw) * ppc / 10; src({ x: cx + rnd(-0.15, 0.15) * R, y: mt, r: R * (0.45 + 0.6 * t), sorte: 4, vy: -(60 + 140 * pw) * ppc / 10, chaleur: (30 * pw + 6) * (1 - t / 0.6), combustible: (18 * pw + 3) * (1 - t / 0.6), flamme: fc || [0, 0, 0], part: fc ? 1 : 0 }); }
          // fumée épaisse qui roule (sombre, beaucoup), puis traîne
          if (p.fumee !== false && t > 0.04 && t < 1.6) src({ x: cx + rnd(-0.6, 0.6) * R, y: cy - t * (30 + 80 * pw) * ppc / 10 - rnd(0, 0.5) * R, r: R * (0.45 + 0.3 * t), sorte: 0, vx: rnd(-20, 20), vy: -40, fumee: (5 + 9 * pw) * (t < 0.8 ? 1 : (1.6 - t) / 0.8), chaleur: 0.9, couleur: [0.22, 0.21, 0.2] });
          E.ebloui += 1.5 * pw * Math.exp(-t * 3);
          lum(cx, cy - t * 40 * ppc / 10, (15 + 30 * pw) * ppc, fc || [1, 0.7, 0.4], (5 + 20 * pw) * Math.exp(-t * 6) + 2 * pw * Math.exp(-t * 1.2));
          return t < 3;
        } };
      },
      thermite: function (p) {
        // aluminothermie : éblouissante, gerbe d'étincelles, fer en fusion qui coule et rougeoie sur la paillasse, fumée blanche
        var d = p.duree || 6, k = p.intensite == null ? 1 : p.intensite, l0 = lieu(p, 'col'), ppc = l0.ppc, flaq = null;
        son('crepite', 1, l0.x);
        return { maj: function (dt, e) {
          var t = e.t, l = lieu(p, 'col'), f = lieu(p, 'fond'), on = t < d, env = on ? Math.min(1, t * 3) * (0.8 + 0.4 * Math.random()) : Math.exp(-(t - d) * 1.5);
          if (p.cible != null && !l.r) return false;
          if (on) {
            for (var i = 0, n = Math.floor(dt * 420 * k + Math.random()); i < n; i++) { var a = -Math.PI / 2 + rnd(-0.7, 0.7), v = rnd(0.4, 1) * 600 * ppc / 10; parts.ajouter({ x: l.x + rnd(-0.3, 0.3) * (l.w || 20), y: l.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: rnd(0.6, 1.6), taille: rnd(1.3, 2.3), sorte: 0, k: 2.6, temp: rnd(2800, 3400), refroid: 600, frein: 0.4, grav: 0.8, rebond: 0.4 }); }
            // gouttes de fer fondu (lueurs épaisses qui tombent et refroidissent lentement)
            for (i = 0, n = Math.floor(dt * 40 * k + Math.random()); i < n; i++) parts.ajouter({ x: f.x + rnd(-0.4, 0.4) * ppc, y: f.y + 2, vx: rnd(-15, 15), vy: rnd(20, 80), vie: rnd(1.5, 3), taille: rnd(0.25, 0.45) * ppc, sorte: 0, temp: 3000, refroid: 160, frein: 0.2, grav: 1, rebond: 0.05, etire: 0.4 });
            src({ x: l.x, y: l.y - 0.5 * ppc, r: (l.w || 2 * ppc) * 0.4, sorte: 4, vy: -140 * ppc / 10, chaleur: 6 * k, combustible: 0, fumee: 2 * k, couleur: [0.85, 0.84, 0.82] });
            if (l.r) l.r.lumi = { c: [1, 0.75, 0.45], k: 5 * k * env, montee: 0.01, descente: 1, t: 1, env: 1 };
            if (E.sol != null) { flaq = flaq || { x: f.x, r: 0.5 * ppc, T: 3000 }; flaq.r = Math.min(4 * ppc, flaq.r + dt * 0.5 * ppc); flaq.T = 3000; }
            son('crepite', 0.9, l.x, 0.12);
          }
          if (flaq) { flaq.T = Math.max(900, flaq.T - dt * (on ? 0 : 150)); var cc = [0, 0, 0]; LBFX._corpsNoir(flaq.T, cc); E.extraAdd.push([flaq.x, E.sol - 1, flaq.r * 0.22, 4, flaq.r * 1.6, 0, cc[0], cc[1], cc[2], 1.4]); }
          // le foyer : un cœur blanc éblouissant dans la poudre, au fond
          var opaque = l.r && (l.r.spec.verre === 'opaque' || (l.r.H - l.r.y1) < 0 || (l.r.y1 - l.r.y0) * l.r.cm < 4), fx0 = opaque ? l.x : f.x, fy = opaque ? l.y - 0.9 * ppc : f.y - 1.2 * ppc;
          E.extraAdd.push([fx0, fy, 2 * ppc, 4, 0, 0, 1, 0.92, 0.8, 16 * env * k]); E.extraAdd.push([fx0, fy, 6 * ppc, 4, 0, 0, 1, 0.6, 0.25, 1.8 * env * k]);
          lum(fx0, fy, 30 * ppc, [1, 0.82, 0.6], 8 * env * k);
          if (on) E.flash = Math.max(E.flash, 0.12 * Math.random() * env);
          E.ebloui += 2 * env * k;   // l'œil (la caméra) se ferme : le reste de la pièce s'assombrit
          if (!on && l.r) l.r.lumi = null;
          return t < d + 8;
        } };
      },
      flash: function (p) {
        var l0 = lieu(p, 'col'), d = p.duree || 0.4, k = p.intensite == null ? 1 : p.intensite, c = p.couleur ? S.lin(p.couleur) : [1, 0.97, 0.92];
        E.flash = Math.max(E.flash, 0.25 * k);
        return { maj: function (dt, e) { var l = lieu(p, 'col'); var env = e.t < d ? 1 : Math.exp(-(e.t - d) * 4); E.ebloui += 1.2 * k * env; lum(l.x, l.y, 30 * l.ppc, c, 9 * k * env * (0.85 + 0.3 * Math.random())); E.extraAdd.push([l.x, l.y, 1.4 * l.ppc, 4, 0, 0, c[0], c[1], c[2], 12 * k * env]); return e.t < d + 1; } };
      },
      eclair: function (p) {
        var d = p.duree || 0.3, c = p.couleur ? S.lin(p.couleur) : [0.75, 0.7, 1], k = p.intensite == null ? 1 : p.intensite, arc = null, nv = 0;
        son('zap', 0.8 * k, p.de ? p.de.x : null, 0.05);
        return { maj: function (dt, e) {
          var de = p.de || { x: E.W / 2, y: E.H / 3 }, vers = p.vers || { x: de.x + rnd(-1, 1) * 120, y: de.y + rnd(-0.6, 1) * 120 };
          nv -= dt; if (!arc || nv <= 0) { arc = LBFX._arc(de.x, de.y, vers.x, vers.y, 0.45, p.branches == null ? 0.6 : p.branches); nv = rnd(0.03, 0.07); }
          var fl = (0.6 + 0.4 * Math.random()) * k * (e.t < d ? 1 : 0);
          dessinerArc(arc, c, fl); lum((de.x + vers.x) / 2, (de.y + vers.y) / 2, 160, c, 3 * fl);
          return e.t < d;
        } };
      },
      tesla: function (p) {
        var ok = function (v) { return typeof v === 'number' && isFinite(v); };
        var st = Object.assign({ x: E.W / 2, y: E.H / 3, rayon: 30, cibles: [], intensite: 1 }, p), arcs = [], c = p.couleur ? S.lin(p.couleur) : [0.72, 0.62, 1];
        return { maj: function (dt) {
          if (Math.random() < dt * 14 * st.intensite) {
            var a = rnd(0, 6.283), x0 = st.x + Math.cos(a) * st.rayon, y0 = st.y + Math.sin(a) * st.rayon * 0.35, x1, y1, cib = null;
            if (!ok(st.x) || !ok(st.y) || !ok(st.rayon)) return true;
            (st.cibles || []).forEach(function (q) { if (q && ok(q.x) && ok(q.y) && Math.hypot(q.x - st.x, q.y - st.y) < st.rayon * 7 && Math.random() < 0.6) cib = q; });
            if (cib) { x1 = cib.x; y1 = cib.y; } else { var L = st.rayon * rnd(1.5, 4.5); x1 = x0 + Math.cos(a) * L; y1 = y0 + Math.sin(a) * L * 0.8 - rnd(0, L * 0.4); }
            arcs.push({ g: LBFX._arc(x0, y0, x1, y1, 0.5, 0.8), vie: rnd(0.05, 0.16), k: rnd(0.6, 1.2), nv: 0, a: [x0, y0, x1, y1] });
            son('zap', 0.5 * st.intensite, st.x, 0.06);
          }
          arcs = arcs.filter(function (q) { q.vie -= dt; q.nv -= dt; if (q.nv <= 0) { q.g = LBFX._arc(q.a[0], q.a[1], q.a[2], q.a[3], 0.5, 0.8); q.nv = 0.04; } dessinerArc(q.g, c, q.k * st.intensite * (0.5 + 0.5 * Math.random())); return q.vie > 0; });
          E.extraAdd.push([st.x, st.y, st.rayon * 1.3, 4, 0, 0, c[0], c[1], c[2], 0.12 * st.intensite]);
          lum(st.x, st.y, st.rayon * 8, c, (0.4 + arcs.length * 0.6) * st.intensite);
          return true;
        }, regler: function (q) { Object.assign(st, q); } };
      },
      luminescence: function (p) {
        var r = rec(p.cible); if (!r) return null;
        r.lumi = { c: S.lin(p.couleur || '#3fa8ff'), k: 1.6 * (p.intensite == null ? 1 : p.intensite), montee: p.montee == null ? 0.6 : p.montee, descente: p.descente == null ? 6 : p.descente, duree: p.duree, t: 0 };
        return { maj: function () { return !!(E.recs[p.cible] && r.lumi); }, fin: function () { if (r.lumi) { r.lumi.duree = r.lumi.t - r.lumi.montee; } } };
      },
      cristallisation: function (p) { var r = rec(p.cible); if (!r) return null; r.cristal = { motif: p.motif || 'aiguilles', couleur: p.couleur || '#f2f2ee', duree: p.duree || 4, depart: p.depart || 'point', t: 0 }; son('gresil', 0.4, null); return null; },
      dissolution: function (p) {
        var r = rec(p.cible); if (!r) return null; var ab = LBFX._absorbance(p.couleur || '#7a1fa0'), d = p.duree || 8;
        return { maj: function (dt, e) {
          if (!E.recs[p.cible]) return false;
          var pos = r.solidesPos && r.solidesPos.length ? r.solidesPos : [[(r.gx0 + r.gx1) / 2, r.y1 - 3, (r.gx1 - r.gx0) * 0.3, 3]];
          for (var j = 0; j < 2; j++) {
            var sp = pos[(Math.random() * pos.length) | 0], gx = (((sp[0] + rnd(-0.5, 0.5) * sp[2]) - r.gx0) / r.cw) | 0, gy = ((sp[1] - r.y0) / r.ch) | 0;
            if (gx < 0 || gy < 0 || gx >= r.GW || gy >= r.GH) continue; var i = gy * r.GW + gx; if (!r.masque[i]) continue;
            var k = 2.5 * dt * Math.max(0, 1 - e.t / d) * 10;
            r.aR[i] += ab[0] * k; r.aG[i] += ab[1] * k; r.aB[i] += ab[2] * k; r.rho[i] += 0.4 * dt * 10; r.actif = 2;
          }
          return e.t < d;
        } };
      },
      metal_eau: function (p) {
        var r = rec(p.cible); if (!r) return null;
        var met = p.metal || 'Na', tl = p.taille == null ? 0.5 : p.taille, d = p.duree || (met === 'Li' ? 9 : met === 'K' ? 4 : 6), u = 0.5, vu = rnd(-1, 1), feu = met === 'K' ? 0.05 : met === 'Na' ? 0.45 : 2;
        var coulF = S.sel(met), fini = false;
        return { maj: function (dt, e) {
          if (!E.recs[p.cible] || !r.niv) return false;
          var t = e.t, M = r.matrice(), sIm = r.versImage(r.x, r.niv.s, M)[1], w = r.largeur(sIm + 1);
          vu += rnd(-1, 1) * dt * 18 * (met === 'Li' ? 0.4 : 1); vu = clamp(vu, -1.6, 1.6); u += vu * dt * 0.6; if (u < 0.08 || u > 0.92) { vu = -vu; u = clamp(u, 0.08, 0.92); }
          var ix = w[0] + u * (w[1] - w[0]), pnt = r.versEcran(ix, sIm, M), ppc = r.pxParCm(), shrink = Math.max(0.15, 1 - t / d);
          r.pointBulles = [ix, sIm + 1.5]; r.emettreBulles(dt * 40 * tl, 'fines', 'point');
          var brule = t > feu * d * 0.3;
          if (brule) { src({ x: pnt[0], y: pnt[1] - 2, r: ppc * 0.6, sorte: 1, vy: -40, chaleur: 2 * tl, combustible: 1.6 * tl, flamme: coulF, part: 1 }); lum(pnt[0], pnt[1] - ppc, 5 * ppc, coulF, 1.4 * tl); }
          E.extraOver.push([pnt[0], pnt[1] - ppc * 0.15, ppc * 0.35 * shrink * (0.6 + tl), 5, 0, 0, 0.75, 0.76, 0.78, 1]);
          if (brule) E.extraAdd.push([pnt[0], pnt[1] - ppc * 0.15, ppc * 0.5 * shrink, 4, 0, 0, coulF[0], coulF[1], coulF[2], 3]);
          src({ x: pnt[0], y: pnt[1] - 3, r: ppc * 0.8, sorte: 0, vy: -30, fumee: 0.4 * tl, chaleur: 0.6, couleur: [0.95, 0.95, 0.95] });
          son('pschitt', 0.6 * tl, pnt[0], 0.3);
          if (t > d && !fini) { fini = true; if (met !== 'Li') { E.effets.push(creerEffet('explosion', { x: pnt[0], y: pnt[1], puissance: met === 'K' ? 0.18 + 0.25 * tl : 0.08 + 0.15 * tl, sel: met, eclats: false })); gouttelettes(pnt[0], pnt[1], 14, couleurDe(r), ppc * 0.12); } }
          return t < d;
        } };
      },
      chaleur: function (p) {
        return { maj: function () { var n = Math.max(1, Math.round((p.l || 60) / 30)); for (var i = 0; i < n; i++) src({ x: (p.x || 0) + (i + 0.5) * (p.l || 60) / n, y: (p.y || 0), r: 14, sorte: 2, vy: -20, chaleur: 0.5 * (p.intensite == null ? 1 : p.intensite) }); return true; } };
      },
      bouchon: function (p) {
        var l = lieu(p, 'col'), v = (p.vitesse || 1) * 380 * l.ppc / 10;
        parts.ajouter({ x: l.x, y: l.y - 4, vx: rnd(-0.3, 0.3) * v, vy: -v, vie: 3, taille: l.ppc * 0.7, sorte: 5, c: [0.55, 0.36, 0.2], k: 1, grav: 1, rebond: 0.4, rot: 0, vrot: rnd(-12, 12), etire: 0.8 });
        son('pop', 0.8, l.x, 0.05); E.ondes.push({ x: l.x, y: l.y, r: 0, v: 400, k: 0.15, t: 0 });
        return { maj: function (dt, e) { if (e.t < 0.3) src({ x: l.x, y: l.y - 5, r: 8, sorte: 4, vy: -120, fumee: 1, chaleur: 0.3, couleur: [0.95, 0.95, 0.95] }); return e.t < 0.4; } };
      },
      chromatographie: function (p) {
        var cv = document.createElement('canvas'); cv.width = 48; cv.height = 192; var g = cv.getContext('2d');
        var st = { x: p.x || 0, y: p.y || 0, l: p.l || 30, h: p.h || 120, encres: p.encres || [{ couleur: '#202020', composants: [{ couleur: '#2a3cc0', rf: 0.7 }, { couleur: '#d0306a', rf: 0.45 }, { couleur: '#e8c020', rf: 0.85 }] }], d: p.duree || 30, cv: cv, tex: null, acc: 1 };
        E.chromas.push(st);
        return { maj: function (dt, e) {
          st.acc += dt; if (st.acc < 0.1) return true; st.acc = 0;
          var f = 1 - Math.exp(-e.t / (st.d / 3)), W = cv.width, H = cv.height, front = H * 0.92 - f * H * 0.82, base = H * 0.85;
          g.fillStyle = '#f3f0e8'; g.fillRect(0, 0, W, H);
          g.fillStyle = 'rgba(160,170,180,0.25)'; g.fillRect(0, front, W, H - front);
          var n = st.encres.length;
          st.encres.forEach(function (enc, k) {
            var x = (k + 0.5) / n * W;
            enc.composants.forEach(function (c2) {
              var y = base - (base - front) * c2.rf, h2 = 4 + (base - y) * 0.25, gr = g.createRadialGradient(x, y, 0, x, y, h2);
              gr.addColorStop(0, c2.couleur); gr.addColorStop(1, 'rgba(255,255,255,0)');
              g.save(); g.translate(x, y); g.scale(0.55, 1); g.translate(-x, -y); g.globalAlpha = 0.85; g.fillStyle = gr; g.beginPath(); g.arc(x, y, h2, 0, 6.283); g.fill(); g.restore();
            });
            g.globalAlpha = Math.max(0.15, 1 - f); g.fillStyle = enc.couleur; g.beginPath(); g.arc(x, base, 3, 0, 6.283); g.fill(); g.globalAlpha = 1;
          });
          if (st.tex) gl.deleteTexture(st.tex); st.tex = televerser(cv, false);
          return e.t < st.d * 2 || true;
        }, fin: function () { E.chromas = E.chromas.filter(function (q) { return q !== st; }); if (st.tex) gl.deleteTexture(st.tex); } };
      }
    };
    // dentifrice d'éléphant : la panse se remplit de mousse, puis une colonne continue sort du col
    function mousseCorde(p, r) {
      var vol = p.volume || 600, duree = p.duree || 3, ppc = r.pxParCm(), r0 = r.rows[0];
      var rCol = Math.max(0.35, Math.abs(r0.xd - r0.xg) * r.cm / 2);               // rayon du col (cm)
      var Rcm = rCol * 0.95, L0cm = Rcm * 0.55, nMax = Math.min(700, vol / (Math.PI * Rcm * Rcm * L0cm));
      var v = clamp(vol / duree / (Math.PI * Rcm * Rcm), 12, 110) * ppc;
      var coul = S.lin(p.couleur || '#f6f3ec'), ray = (p.rayures || []).map(S.lin), lanes = [];
      if (ray.length) { lanes.push(coul); ray.forEach(function (c) { lanes.push(coul, c.map(function (x, k) { return x * 0.95 + coul[k] * 0.05; }), coul); }); lanes.push(coul); } else lanes = [coul, coul, coul];   // de fines rayures sur fond blanc
      var corde = LBFX._Corde({ R: Rcm * ppc, v: v, tenue: p.tenue || 25 }), tRemp = Math.max(0.5, Math.min(1.5, duree * 0.2));
      var o = { corde: corde, lanes: lanes, r: r, remplir: 0, maj: function (dt, e) {
        if (!E.recs[p.cible]) return false;
        var t = e.t, M = r.matrice(), a = r.versEcran(r0.xg, r0.y, M), b = r.versEcran(r0.xd, r0.y, M), axe = (a[0] + b[0]) / 2, col = [axe, (a[1] + b[1]) / 2];
        o.remplir = Math.min(1, t / tRemp);
        var emet = t > tRemp * 0.85 && t < duree + tRemp && corde.n.length < nMax;
        corde.etape(dt, GRAV() * 0.9, axe, col, emet, obstacleMousse, E.sol, function (x, y) { return r.contient(x, y); });
        if (t < duree + tRemp) son('pschitt', 0.7, axe, 0.4);
        if (p.vapeur && corde.n.length) { var tip = corde.n[0]; src({ x: tip.x, y: tip.y - corde.R, r: corde.R * 1.5, sorte: 0, vy: -30, fumee: 0.3, chaleur: 0.7, couleur: [0.95, 0.95, 0.95] }); }
        return t < duree + (p.tenue || 25) + 30;
      } };
      return o;
    }
    // instances de la mousse continue : sphères de hauteur (union) et gaussiennes de couleur par couloir
    var bufSph = new Float32Array(8 * 6000), bufCol = new Float32Array(8 * 24000);
    function splatsMousse() {
      var ns = 0, nc = 0;
      function sph(x, y, R) { if (ns >= 6000) return; var k = ns * 8; bufSph[k] = x; bufSph[k + 1] = y; bufSph[k + 2] = R; bufSph[k + 3] = 0; ns++; }
      function colr(x, y, R, c) { if (nc >= 24000) return; var k = nc * 8; bufCol[k] = x; bufCol[k + 1] = y; bufCol[k + 2] = R; bufCol[k + 3] = 0; bufCol[k + 4] = c[0]; bufCol[k + 5] = c[1]; bufCol[k + 6] = c[2]; bufCol[k + 7] = 1; nc++; }
      E.effets.forEach(function (o) {
        if (!o.corde) return;
        var r = o.r, M = r.matrice(), R = o.corde.R, n = o.corde.n, K = o.lanes.length;
        // panse pleine : une grille serrée sous le niveau de mousse, qui monte de la surface du liquide jusqu'au col
        if (o.remplir > 0) {
          var sIm = r.niv && r.volVis > 0.05 ? r.versImage(r.x, r.niv.s, M)[1] : r.y1, top = sIm + (r.y0 - sIm) * o.remplir, sp = Math.max(3, R * 0.35) / r.echelle;
          for (var y = r.y1 - sp * 0.5; y > top; y -= sp) { var w = r.largeur(y); for (var x = w[0] + sp * 0.5; x < w[1] - sp * 0.3; x += sp) { var q = r.versEcran(x, y, M), dm = Math.min(x - w[0], w[1] - x, r.y1 - y) + sp * 0.4; sph(q[0], q[1], Math.min(sp * 3.2, dm) * r.echelle); colr(q[0], q[1], sp * r.echelle * 0.9, o.lanes[0]); } }
        }
        // la colonne : sphères très rapprochées le long de l'axe, couloirs de couleur décalés le long de la normale
        for (var i = 0; i < n.length - 1; i++) {
          var a = n[i], b = n[i + 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1e-3, nx = -dy / L, ny = dx / L;
          var st = Math.max(1, Math.ceil(L / (R * 0.22))), rl = Math.max(1.2, R / K * 1.6), sc2 = Math.max(1, Math.ceil(L / (rl * 1.1)));
          for (var k = 0; k < st; k++) { var f = k / st; sph(a.x + dx * f, a.y + dy * f, R); }
          for (k = 0; k < sc2; k++) { var f2 = k / sc2, cx = a.x + dx * f2, cy = a.y + dy * f2; for (var j = 0; j < K; j++) { var off = ((j + 0.5) / K - 0.5) * 1.9 * R; colr(cx + nx * off, cy + ny * off, rl, o.lanes[j]); } }
        }
      });
      return { s: bufSph.subarray(0, ns * 8), ns: ns, c: bufCol.subarray(0, nc * 8), nc: nc };
    }
    function dessinerArc(arc, c, k) {
      arc.forEach(function (br) {
        for (var i = 0; i < br.pts.length - 1; i++) {
          var a = br.pts[i], b = br.pts[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
          E.extraAdd.push([mx, my, 0.7 * br.w + 0.35, 4, dx, dy, 0.9 + 0.1 * c[0], 0.9 + 0.1 * c[1], 1, 6 * k * br.w]);
          E.extraAdd.push([mx, my, 6 * br.w + 1.5, 4, dx, dy, c[0], c[1], c[2], 0.7 * k * br.w]);
        }
      });
    }
    function creerEffet(type, p) {
      var f = EFFETS[type];
      if (!f) { if (!avertis[type]) { avertis[type] = 1; console.warn('LBFX : effet inconnu « ' + type + ' »'); } return null; }
      p = p || {};
      var o = f(p); if (!o) return null;
      o.t = 0; o.type = type; o.duree = p.duree; o.fini = false;
      return o;
    }
    function effet(type, p) {
      var o = creerEffet(type, p);
      var h = { fini: !o, arreter: function () { if (o && !o.fini) { o.fini = true; h.fini = true; if (o.fin) o.fin(); } }, regler: function (q) { if (o && o.regler) o.regler(q || {}); } };
      if (o) { o.h = h; E.effets.push(o); }
      return h;
    }

    /* ---------- pas ---------- */
    function etape(dt) {
      if (E.pause || E.detruit) return;
      dt = clamp(+dt || 0.016, 0.001, 1 / 15); E.t += dt;
      E.expo += (1 / (1 + E.ebloui) - E.expo) * (1 - Math.exp(-dt * (E.ebloui > 0 ? 6 : 1.5)));
      E.sources = []; E.lumDyn = []; E.extraAdd = []; E.extraOver = []; E.ebloui = 0;
      var ids = Object.keys(E.recs);
      for (var i = 0; i < ids.length; i++) E.recs[ids[i]].etape(dt, api);
      E.effets = E.effets.filter(function (o) {
        if (o.fini) return false;
        var vivant = o.maj ? o.maj(dt, o) : false; o.t += dt;
        if (o.duree != null && o.t > o.duree && ['explosion', 'metal_eau', 'flamme', 'eclair', 'flash', 'etincelles', 'mousse', 'chromatographie', 'luminescence'].indexOf(o.type) < 0) vivant = false;
        if (!vivant) { o.fini = true; if (o.h) o.h.fini = true; if (o.fin) o.fin(); }
        return vivant;
      });
      // vapeur qui sort des récipients chauds, bouillonnements
      ids.forEach(function (id) {
        var r = E.recs[id]; if (r.vol < 0.5 || r.bouche) return;
        if (r.T > 70) { var l = lieu({ cible: id }, 'col'); src({ x: l.x + rnd(-0.3, 0.3) * l.w, y: l.y - 3, r: Math.max(5, l.w * 0.3), sorte: 0, vy: -25, fumee: clamp((r.T - 70) / 30, 0, 1) * (r.T >= r.ebu - 0.5 ? 0.9 : 0.25), chaleur: 0.7, couleur: [0.95, 0.96, 0.97] }); }
        if (r.T > 45) { var l2 = lieu({ cible: id }, 'col'); src({ x: l2.x, y: l2.y - 6, r: Math.max(5, l2.w * 0.35), sorte: 2, vy: -20, chaleur: clamp((r.T - 45) / 60, 0, 1) * 0.5 }); }
        if (r.T >= r.ebu - 0.5) son('bulles', 0.5, null, 0.7);
        if (r.lumi && r.lumi.env > 0.05) { var l3 = lieu({ cible: id }, 'fond'); lum(l3.x, l3.y - r.H * r.echelle * 0.3, r.H * r.echelle * 1.2, r.lumi.c, r.lumi.k * r.lumi.env * 0.6); }
        r.couches.forEach(function (c) { if (c.flk > 0.05) { var l4 = lieu({ cible: id }, 'fond'); lum(l4.x, l4.y - r.H * r.echelle * 0.3, r.H * r.echelle, c.fl, c.flk * 0.35 * Math.min(1, c.vol / 50)); } });
        // trop plein : le liquide plus haut que le bord s'en va
        if ((r.tete || 0) > 0.25 && r.vol > 1 && !E.filets[id]) { var trop = 20 * Math.pow(r.tete, 1.5) * dt; verser(id, null, trop / dt); E.filets[id].auto = true; r.debord = (r.debord || 0) + trop; if (r.debord > 0.5) { emettre('deborde', { id: id, volume: r.debord }); r.debord = 0; } }
      });
      etapeFilets(dt);
      var g = GRAV();
      parts.etape(dt, g, E.sol);
      mousse.etape(dt, g, obstacleMousse, E.poussee);
      E.ondes = E.ondes.filter(function (o) { o.t += dt; o.r += o.v * dt; o.k *= Math.exp(-dt * 3); return o.t < 1.2; });
      E.flash *= Math.exp(-dt * 18);
      var pd = Math.exp(-dt * E.pieceDec); E.piece = E.piece.map(function (v) { return v * pd; });
      E.suies.forEach(function (q) { q.k *= Math.exp(-dt / 400); });
      E.flaques.forEach(function (f) { f.vol *= Math.exp(-dt / 600); });
      if (Br) { Br.emettre(E.sources, dt); Br.majFumee(dt); }
      fluide.etape(dt, E.sources.slice(0, 16), { sol: E.sol, hotte: E.hotte, t: E.t });
    }
    function obstacleMousse(x, y, r, ox, oy, rig) {
      var nx = x, ny = y, chg = false, ids = Object.keys(E.recs), dedans = false;
      for (var i = 0; i < ids.length; i++) {
        var R = E.recs[ids[i]]; if (R.spec.vueDessus) continue;
        var M = R.matrice(), q = R.versImage(nx, ny, M), o = R.versImage(ox, oy, M), e = R.echelle, ri = r / e, ep = 5;
        if (q[1] < R.y0 - ri || q[1] > R.y1 + ep + ri) continue;
        var w = R.largeur(clamp(q[1], R.y0, R.y1)), dedansAvant = o[0] > w[0] - ep * 0.5 && o[0] < w[1] + ep * 0.5 && o[1] > R.y0 - 1;
        if (dedansAvant && q[1] >= R.y0) dedans = true;
        if (q[1] >= R.y0) {
          if (dedansAvant) {
            if (q[0] < w[0] + ri) { q[0] = w[0] + ri; chg = true; } if (q[0] > w[1] - ri) { q[0] = w[1] - ri; chg = true; }
            if (q[1] > R.y1 - ri) { q[1] = R.y1 - ri; chg = true; }
          } else {
            if (q[0] > w[0] - ep - ri && q[0] < (w[0] + w[1]) / 2) { q[0] = w[0] - ep - ri; chg = true; }
            else if (q[0] < w[1] + ep + ri && q[0] >= (w[0] + w[1]) / 2) { q[0] = w[1] + ep + ri; chg = true; }
          }
        } else {
          // bord du col : deux points arrondis
          [[w[0] - ep / 2, R.y0], [w[1] + ep / 2, R.y0]].forEach(function (b) { var dx = q[0] - b[0], dy = q[1] - b[1], d = Math.hypot(dx, dy), m = ri + ep / 2; if (d < m && d > 1e-4) { q[0] = b[0] + dx / d * m; q[1] = b[1] + dy / d * m; chg = true; } });
        }
        if (chg) { var p = R.versEcran(q[0], q[1], M); nx = p[0]; ny = p[1]; }
      }
      if (!dedans && E.sol != null && ny > E.sol - r * 0.8) { ny = E.sol - r * 0.8; chg = true; }   // la paillasse (pas à l'intérieur d'un récipient dont le pied est plus bas)
      return chg ? [nx, ny] : null;
    }

    /* ---------- rendu ---------- */
    function lumieres() {
      var l = E.lumDyn.slice();
      Object.keys(E.lumieres).forEach(function (k) { var o = E.lumieres[k]; l.push({ x: o.x, y: o.y, r: o.rayon || 120, c: S.lin(o.couleur || '#ffffff'), k: o.intensite == null ? 1 : o.intensite }); });
      l.sort(function (a, b) { return b.k - a.k; }); l = l.slice(0, 10);
      var Pp = new Float32Array(40), C = new Float32Array(40);
      l.forEach(function (o, i) { Pp.set([o.x, o.y, Math.max(4, o.r), 0], i * 4); C.set([o.c[0], o.c[1], o.c[2], o.k], i * 4); });
      return { uNL: l.length, uLP: Pp, uLC: C };
    }
    function ambianteC() {
      var t = E.labo === 'fou' ? [0.86, 0.92, 1.0] : E.labo === 'maison' ? [1.02, 0.98, 0.92] : [1, 1, 1];
      var k = E.lumiere; return [t[0] * k + E.piece[0], t[1] * k + E.piece[1], t[2] * k + E.piece[2]];
    }
    var blancTex = kit.tex(1, 1, 'rgba8', 'lin', null);
    function dessiner() {
      if (E.detruit) return;
      cibles();
      var now = performance.now(); qualiteAuto(now);
      var C = E.cibles, sc = C.scene, L = lumieres(), lm = E.halo.length > 3 ? E.halo[3].u : (E.halo.length ? E.halo[E.halo.length - 1].u : blancTex);
      var base = Object.assign({ uAmb: ambianteC(), uLM: lm, uLMk: 0.3, uRes: [E.W, E.H], uT: E.t }, L);
      var D = decorU(), opaque = !!E.decorTex;
      kit.vider(sc, 0, 0, 0, 0);
      gl.disable(gl.BLEND);
      if (opaque) kit.plein(P.decor, sc, Object.assign({}, base, D));
      else if (E.lumiere < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); kit.plein(P.noir, sc, { uA: 1 - E.lumiere }); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      kit.lier(sc); gl.bindVertexArray(kit.vao);
      // suie sur le décor
      if (E.suies.length) { var su = E.suies.map(function (q) { return [q.x, q.y, q.r, 7, 0, 0, q.n, 0, 0, q.k]; }); dessinerInstances(parts.seuls(su), Math.min(64, su.length), base, false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); kit.lier(sc); gl.bindVertexArray(kit.vao); }
      // objets confiés et bandes de chromatographie
      var obs = Object.keys(E.objets).map(function (k) { return E.objets[k]; }).filter(function (o) { return o.tex; }).sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
      obs.forEach(function (o) {
        var e = o.echelle || 1, c = Math.cos(o.angle || 0) * e, s = Math.sin(o.angle || 0) * e, pv = o.pivot || { x: o.dims[0] / 2, y: o.dims[1] };
        kit.utiliser(P.sprite, Object.assign({}, base, { uImg: o.tex, uTaille: o.dims, uM: [c, s, -s, c], uTr: [o.x - (c * pv.x - s * pv.y), o.y - (s * pv.x + c * pv.y)], uBord: [0, 0, o.dims[0], o.dims[1]], uEmis: o.emission || 0, uAlpha: 1 }));
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
      E.chromas.forEach(function (st) { if (!st.tex) return; kit.utiliser(P.sprite, Object.assign({}, base, { uImg: st.tex, uTaille: [48, 192], uM: [st.l / 48, 0, 0, st.h / 192], uTr: [st.x, st.y], uBord: [0, 0, 48, 192], uEmis: 0, uAlpha: 1 })); gl.drawArrays(gl.TRIANGLES, 0, 6); });
      // récipients
      Object.keys(E.recs).map(function (k) { return E.recs[k]; }).sort(function (a, b) { return (a.spec.z || 0) - (b.spec.z || 0); }).forEach(function (r) {
        kit.utiliser(P.recipient, Object.assign({}, base, D, { uOpaque: opaque ? 1 : 0 }, r.uniformes()));
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      });
      // flaques, gouttelettes, débris, bulles (matière)
      var extraOver = E.extraOver.slice();
      E.flaques.forEach(function (f) { if (f.vol < 0.02) return; var c = f.c || [0, 0, 0]; extraOver.push([f.x, E.sol + 1, Math.max(1.5, f.rx * 0.09), 6, f.rx * 2, 0, Math.exp(-c[0] * 0.8), Math.exp(-c[1] * 0.8), Math.exp(-c[2] * 0.8), 0.7]); });
      Object.keys(E.recs).forEach(function (k) {
        var r = E.recs[k], M = r.matrice();
        r.bulles.forEach(function (b) { var p = r.versEcran(b.x, b.y, M); extraOver.push([p[0], p[1], Math.max(0.8, b.r * r.echelle), 1, 0, 0, 1, 1, 1, 0.9]); });
        if (r.barreau && r.vol > 0.5) { var f = r.versEcran((r.gx0 + r.gx1) / 2, r.y1 - 0.25 / r.cm, M), Lb = 1.25 * r.pxParCm(), ph = E.t * 40 * r.agitation; extraOver.push([f[0], f[1], 0.32 * r.pxParCm(), 5, Lb * Math.cos(ph) + 0.01, 0, 0.92, 0.92, 0.9, 1, 0]); }
      });
      // filets
      dessinerFilets(base, D);
      // gouttes en vol
      E.gouttes.forEach(function (d) { var c = d.c; extraOver.push([d.x, d.y, 0.17 * E.pxParCm, 2, 0, d.vy * 0.004, Math.exp(-c[0] * 0.5), Math.exp(-c[1] * 0.5), Math.exp(-c[2] * 0.5), 0.95]); });
      E.filets && Object.keys(E.filets).forEach(function (id) { var f = E.filets[id]; if (f.debit > 0 && f.debit < 1.2) f.pts.forEach(function (p, i) { if (i % 6 === 0) { var c = p.c; extraOver.push([p.x, p.y, 0.15 * E.pxParCm, 2, 0, 0, Math.exp(-c[0] * 0.5), Math.exp(-c[1] * 0.5), Math.exp(-c[2] * 0.5), 0.95]); } }); });
      var inst = parts.remplir(E.extraAdd, extraOver);
      dessinerInstances(inst.over, inst.nOver, base, false);
      // mousse
      if (mousse.n) {
        var buf = mousse.remplir();
        kit.vider(C.ms, 0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        kit.utiliser(P.msplat, { uRes: [E.W, E.H] }); gl.bindVertexArray(vaoMs); gl.bindBuffer(gl.ARRAY_BUFFER, vboMs); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW);
        kit.lier(C.ms); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, mousse.n);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        kit.plein(P.mousse, sc, Object.assign({}, base, { uM: C.ms, uTx: [1 / C.ms.w, 1 / C.ms.h], uSeuil: 0.55 }));
      }
      // mousse continue (dentifrice d'éléphant)
      var MS = splatsMousse();
      if (MS.ns) {
        gl.enable(gl.BLEND); gl.bindVertexArray(vaoMs); gl.bindBuffer(gl.ARRAY_BUFFER, vboMs);
        kit.vider(C.ms, 0, 0, 0, 0); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
        kit.utiliser(P.sph, { uRes: [E.W, E.H] }); gl.bufferData(gl.ARRAY_BUFFER, MS.s, gl.DYNAMIC_DRAW); kit.lier(C.ms); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, MS.ns);
        gl.blendEquation(gl.FUNC_ADD);
        kit.vider(C.msC, 0, 0, 0, 0); kit.utiliser(P.msplat, { uRes: [E.W, E.H] }); gl.bufferData(gl.ARRAY_BUFFER, MS.c, gl.DYNAMIC_DRAW); kit.lier(C.msC); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, MS.nc);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        kit.plein(P.mousse2, sc, Object.assign({}, base, { uH: C.ms, uC: C.msC, uTx: [1 / C.ms.w, 1 / C.ms.h], uPx: 2 / E.dpr }));
      }
      // fumées et flammes
      var FT = fluide.textures();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (Br && Br.fumee) Br.dessinerFumee();   // bouffées de la brique fumee ; le fluide ne garde que les flammes libres et la chaleur
      if (!fluide.vide) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); kit.plein(P.fumee, sc, Object.assign({}, base, { uS: FT.S, uF: FT.F, uC: FT.C, uCN: texCN, uN: FT.N, uFlam: 1, uSm: Br && Br.fumee ? 0 : 0.5 })); }
      // becs
      var flammeBrique = false;
      if (Br && E.effets.some(function (o) { return o.dessin; })) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); flammeBrique = Br.dessinerFlammes(); }   // flamme du bec : brique flamme
      gl.blendFunc(gl.ONE, gl.ONE); kit.lier(sc); gl.bindVertexArray(kit.vao);
      if (!flammeBrique) E.effets.forEach(function (o) { if (!o.dessin) return; var d = o.dessin; kit.utiliser(P.bec, Object.assign({}, base, { uCN: texCN, uGaz: d.gaz, uAir: d.air, uSel: d.sel, uSelK: d.selK, uM: [d.W, 0, 0, -d.H], uTr: [d.x, d.y], uBord: [-1, 0, 1, 1] })); gl.drawArrays(gl.TRIANGLES, 0, 6); });
      // lumière ajoutée : étincelles, arcs, lueurs
      dessinerInstances(inst.add, inst.nAdd, base, true);
      // halo
      gl.disable(gl.BLEND);
      var src0 = sc;
      for (var i = 0; i < E.halo.length; i++) { var lv = E.halo[i]; kit.plein(P.bas, lv.d, { uSrc: src0, uTx: [1 / src0.w, 1 / src0.h], uPremier: i === 0 ? 1 : 0, uSeuil: 1.6 }); src0 = lv.d; }
      for (i = E.halo.length - 1; i >= 0; i--) { var lv2 = E.halo[i], bas = i === E.halo.length - 1 ? null : E.halo[i + 1].u; kit.plein(P.haut, lv2.u, { uSrc: bas || lv2.d, uBas: lv2.d, uTx: [1 / lv2.u.w, 1 / lv2.u.h], uK: bas ? 1 : 0 }); }
      // tirage
      var ond = new Float32Array(16), no = Math.min(4, E.ondes.length); E.ondes.slice(0, 4).forEach(function (o, k) { ond.set([o.x, o.y, o.r, o.k], k * 4); });
      kit.plein(P.final, null, { uScene: sc, uHalo: E.halo.length ? E.halo[0].u : blancTex, uChal: FT.F, uHaloK: 0.9, uExpo: E.expo, uFlash: E.flash, uOpaque: opaque ? 1 : 0, uT: E.t, uChalK: fluide.vide ? 0 : 1, uNO: no, uOnde: ond, uRes: [E.W, E.H], uVign: [E.labo === 'fou' ? 1.1 : 0.5, opaque ? 1 : 0, 0] });
    }
    function dessinerInstances(buf, n, base, add) {
      if (!n) return;
      gl.enable(gl.BLEND); if (add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      kit.lier(E.cibles.scene); kit.utiliser(P.part, base);
      gl.bindVertexArray(vaoPart); gl.bindBuffer(gl.ARRAY_BUFFER, vboPart); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      gl.bindVertexArray(null);
    }
    var bufFil = new Float32Array(8 * 6 * 2000);
    function dessinerFilets(base, D) {
      var nv = 0, ppc = E.pxParCm;
      Object.keys(E.filets).forEach(function (id) {
        var f = E.filets[id]; if (f.pts.length < 2 || (f.debit > 0 && f.debit < 1.2 && !f.auto)) return;
        var pts = f.pts;
        // le filet part du bec tant qu'on verse
        if (f.debit > 0.01 && pts.length) { var h0 = pts[pts.length - 1]; pts = pts.concat([{ x: f.x, y: f.y, vx: f.vx, vy: f.vy, q: f.debit, c: h0.c, ch: h0.ch }]); }
        if (f.queue && E.t - f.queue.t < 0.06 && pts.length && pts[0].ch === f.queue.ch) pts = [f.queue].concat(pts);
        // bande continue : une normale par point (moyenne des deux segments voisins), pas de recouvrement
        var N = [], R = [];
        for (var i = 0; i < pts.length; i++) {
          var p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)], dx = p1.x - p0.x, dy = p1.y - p0.y, L = Math.hypot(dx, dy) || 1;
          N.push([-dy / L, dx / L]);
          var v = Math.max(20, Math.hypot(pts[i].vx, pts[i].vy)) / ppc; R.push(clamp(Math.sqrt(pts[i].q / (Math.PI * v)) * ppc, 0.55, 2.2 * ppc));
        }
        for (i = 0; i < pts.length - 1 && nv < 2000 * 6 - 6; i++) {
          var a = pts[i], b = pts[i + 1]; if (a.ch !== b.ch) continue;
          var L2 = Math.hypot(b.x - a.x, b.y - a.y); if (L2 < 0.01 || L2 > 160) continue;
          var na = N[i], nb = N[i + 1], ra = R[i], rb = R[i + 1], c = a.c, th = (ra + rb) / ppc;
          var V = [[a.x - na[0] * ra, a.y - na[1] * ra, -1], [a.x + na[0] * ra, a.y + na[1] * ra, 1], [b.x - nb[0] * rb, b.y - nb[1] * rb, -1], [b.x + nb[0] * rb, b.y + nb[1] * rb, 1]];
          [0, 1, 2, 2, 1, 3].forEach(function (k) { var o = nv * 8, w = V[k]; bufFil[o] = w[0]; bufFil[o + 1] = w[1]; bufFil[o + 2] = w[2]; bufFil[o + 3] = 0; bufFil[o + 4] = c[0]; bufFil[o + 5] = c[1]; bufFil[o + 6] = c[2]; bufFil[o + 7] = th; nv++; });
        }
      });
      E._nvFil = nv; if (!nv) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      kit.lier(E.cibles.scene); kit.utiliser(P.filet, Object.assign({}, base, D));
      gl.bindVertexArray(vaoFil); gl.bindBuffer(gl.ARRAY_BUFFER, vboFil); gl.bufferData(gl.ARRAY_BUFFER, bufFil.subarray(0, nv * 8), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, nv); gl.bindVertexArray(null);
    }

    /* ---------- qualité ---------- */
    function qualiteAuto(now) {
      var m = E.mesure;
      if (m.dernier) { var d = now - m.dernier; if (d < 250) { m.s += d; m.n++; } }
      m.dernier = now;
      if (!E.qAuto || E.externe || m.n < 45) return;   // E.externe : le juge commun (briques/qualite, piloté par la scène) décide
      var moy = m.s / m.n; m.s = 0; m.n = 0;
      if (moy > 42 && E.q < QUAL.length - 1 && m.baisses < 3) { E.q++; m.baisses++; cibles(); }
    }
    function qualite(q) {
      if (q == null) return QUAL[E.q].nom;
      if (q === 'auto') { E.qAuto = true; return QUAL[E.q].nom; }
      var i = QUAL.findIndex(function (x) { return x.nom === q; }); if (i >= 0) { E.q = i; E.qAuto = false; cibles(); }
      return QUAL[E.q].nom;
    }
    function detruire(garder) {
      E.detruit = true; if (ro) ro.disconnect();
      Object.keys(E.recs).forEach(function (k) { E.recs[k].liberer(); }); E.recs = {};
      fluide.liberer(); if (Br) Br.liberer();
      if (garder === true) return;   // retour du contexte (Android) : on repart de ce contexte, on ne le reperd pas
      try { var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); } catch (e) { /* rien */ }
    }

    var api = {
      ok: true,
      etape: etape, dessiner: dessiner, qualite: qualite, pause: function (b) { E.pause = !!b; }, detruire: detruire,
      sur: function (nom, f) { (E.ecoute[nom] = E.ecoute[nom] || []).push(f); },
      ambiance: ambiance, objet: objet, lumiere: lumiere,
      poserRecipient: function (id, spec) { poserRecipient(id, spec); }, majRecipient: majRecipient, retirerRecipient: retirerRecipient,
      transformCSS: function (id) { var r = rec(id); return r ? r.transformCSS() : ''; }, infos: infos,
      contenu: function (id, e, o) { var r = rec(id); if (r) r.contenu(e, o, api); },
      verser: verser, goutte: goutte, secouer: secouer, effet: effet,
      _embrun: function (x, y, r) { if (Math.random() < 0.5) gouttelettes(x, y - 1, 1, couleurDe(r), E.pxParCm * 0.05); },
      _etat: E
    };
    return api;
  };
})();
