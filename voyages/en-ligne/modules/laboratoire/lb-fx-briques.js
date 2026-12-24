/* Voyages — Laboratoire · moteur des effets : adaptateur des briques communes `flamme` et `fumee`.
   Flamme du bec : FLAMME (moteur du Feu : corps noir, cœur bleu des gaz, ondulation) ; la teinte des sels reste celle de lb-fx-spectre.js
   (raies calculées), transmise à la brique comme couleur libre.
   Fumées : FUMEE (bouffées éclairées d'Artifice) ; les sources `src` du fluide de l'air (fumée, vapeur, brouillard) deviennent des bouffées,
   éclairées par les lueurs de la scène, la flamme du bec en premier.
   Chaque brique dessine sur un canvas hors champ ; l'image est reprise en texture et posée dans la scène HDR (alpha prémultiplié),
   donc le halo et la fin d'image du moteur s'appliquent aux flammes. Sans les briques (fichiers absents, pas de WebGL 2) : retour au dessin d'origine. */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};
  // Bouffées de la brique fumee : branchement conservé mais désactivé (la fumée du fluide de l'air, plus belle en volutes, reste l'affichage du labo). LBFX.fumeeBrique = true pour l'essayer.
  var FS = '#version 300 es\nprecision highp float;\nin vec2 vUv; uniform sampler2D uImg; uniform float uK; out vec4 o;\n' +
    'void main(){ vec4 c = texture(uImg, vec2(vUv.x, 1. - vUv.y)); o = vec4(c.rgb * uK, c.a); }';

  LBFX._Briques = function (gl, kit, E, S) {
    var self = { flamme: false, fumee: false };
    if (kit.prevoir) kit.prevoir(FS);
    var prog = null, fl = null, fu = null;
    function hote() {
      var c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed;left:-20000px;top:0;pointer-events:none;width:300px;height:150px;'; document.body.appendChild(c); return c;
    }
    function tex() {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t;
    }
    function taille(o) { var w = E.W + 'px', h = E.H + 'px'; if (o.w !== w || o.h !== h) { o.w = w; o.h = h; o.cv.style.width = w; o.cv.style.height = h; } }
    function monter() {
      if (prog) return;
      try {
        prog = kit.prog(FS);
        if (window.FLAMME && window.FLAMME.creer) {
          var cv = hote(), F = window.FLAMME.creer(cv, { qualite: Math.max(0.5, E.dpr / Math.min(window.devicePixelRatio || 1, 2)) });
          if (F) { fl = { cv: cv, F: F, tex: tex() }; self.flamme = true; } else cv.remove();
        }
        if (LBFX.fumeeBrique && window.FUMEE && window.FUMEE.creer) {
          var cv2 = hote(), U = window.FUMEE.creer(cv2, { max: 420 });
          if (U) { fu = { cv: cv2, F: U, tex: tex(), reste: 0 }; self.fumee = true; } else cv2.remove();
        }
      } catch (e) { console.warn('LBFX : briques flamme et fumée indisponibles', e); self.flamme = self.fumee = false; }
    }
    function televerser(o) {
      gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, o.cv); } catch (e) { /* canvas pas prêt */ }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    function poser(o, k) { kit.plein(prog, E.cibles.scene, { uImg: o.tex, uK: k }); }
    var rgb8 = function (c) { return '#' + c.map(function (v) { return Math.round(255 * Math.max(0, Math.min(1, v))).toString(16).padStart(2, '0'); }).join(''); };

    /* ---- flammes du bec ---- */
    // d : o.dessin d'un effet `bec` (x, y = pied ; H, W ; gaz, air, sel (rgb linéaire), selK) ; nom : nom du sel pour la couleur affichable
    function listeFlammes() {
      var l = [], i = 0;
      E.effets.forEach(function (o) {
        if (!o.dessin) return; var d = o.dessin, st = o.bec, sel = d.selK > 0 && st.sel;
        var f = { x: d.x, y: d.y, h: d.H * (sel ? 0.78 : 1.12), l: d.W * (sel ? 0.8 : 1.5), intensite: Math.max(0.35, Math.min(1.3, d.gaz)), vent: 0, vie: 1, graine: 3.7 * (++i) };
        if (sel) { f.couleur = LBFX.sel(st.sel) || rgb8(d.sel); f.teinte = 1; }
        else if (d.air > 0.15) { f.couleur = '#3f78ff'; f.teinte = Math.min(0.8, 0.2 + 0.7 * d.air); f.intensite *= 1 - 0.3 * d.air; f.l *= 0.95; }   // air ouvert : flamme bleue du Bunsen
        f.lum = window.FLAMME.lumiere ? fl.F.lumiere(f) : null; o._fl = f; l.push(f);
      });
      return l;
    }
    self.dessinerFlammes = function () {
      monter(); if (!self.flamme || !fl) return false;
      var l = listeFlammes(); if (!l.length) return true;
      taille(fl); fl.F.image(l, E.t); televerser(fl); poser(fl, 2.6); return true;
    };

    /* ---- fumées ---- */
    function lumieresFumee() {
      var l = [];
      E.effets.forEach(function (o) { var f = o._fl; if (!o.dessin || !f || !f.lum) return; var d = o.dessin; l.push({ x: d.x, y: d.y - d.H * 0.5, couleur: rgb8([f.lum.r, f.lum.g, f.lum.b]), force: 1.6 * f.lum.k * Math.min(1, d.gaz + 0.2), rayon: d.H * 3.2, k: 9 }); });
      E.lumDyn.forEach(function (o) { l.push({ x: o.x, y: o.y, couleur: rgb8(o.c.map(function (v) { return Math.min(1, Math.pow(v, 1 / 2.2)); })), force: Math.min(3, o.k * 4), rayon: o.r * 2.3, k: o.k }); });
      l.sort(function (a, b) { return b.k - a.k; });
      for (var i = 0; i < 4; i++) fu.F.lumiere(i, l[i] ? l[i] : null);
    }
    // les sources du fluide (fumee > 0) émettent des bouffées ; renvoie vrai si la brique prend la fumée en charge
    self.emettre = function (sources, dt) {
      monter(); if (!self.fumee || !fu) return false;
      for (var i = 0; i < sources.length; i++) {
        var s = sources[i]; if (!(s.fumee > 0) || s.sorte === 1 || s.sorte === 3) continue;
        var dense = Math.min(s.fumee, 6), n = (2 + 4 * Math.sqrt(dense)) * dt * Math.max(0.4, Math.min(1.2, (s.r || 10) / 24)) + fu.reste;
        var k = Math.min(9, Math.floor(n)); fu.reste = n - k - (n > 9 ? n - 9 : 0);
        var c = s.couleur || [0.8, 0.8, 0.8], blanc = (c[0] + c[1] + c[2]) / 3 > 0.7;
        for (var j = 0; j < k; j++) {
          fu.F.bouffee(s.x + (Math.random() - 0.5) * (s.r || 8) * 1.2, s.y + (Math.random() - 0.5) * (s.r || 8) * 0.6, Math.max(5, Math.min(30, (s.r || 10) * (0.28 + 0.2 * Math.random()))), {
            vx: (s.vx || 0) * 0.5 + (Math.random() - 0.5) * 8, vy: Math.min(-18, (s.vy || -25) * 0.9), vie: 5 + 3.5 * Math.random(), opacite: Math.min(0.12, (blanc ? 0.02 : 0.04) + 0.012 * dense) * (0.7 + 0.6 * Math.random()),
            couleur: rgb8([Math.min(1, c[0] * 1.15), Math.min(1, c[1] * 1.15), Math.min(1, c[2] * 1.15)]), croissance: 2.6 + 1.6 * Math.random()
          });
        }
      }
      return true;
    };
    self.majFumee = function (dt) { if (fu) fu.F.maj(dt, { vent: 2, flottabilite: 30, turbulence: 16 }); };
    self.dessinerFumee = function () {
      if (!self.fumee || !fu || !fu.F.n) return;
      taille(fu); lumieresFumee(); var a = E.lumiere, t = (E.labo === 'fou' ? [0.86, 0.92, 1] : E.labo === 'maison' ? [1.02, 0.98, 0.92] : [1, 1, 1]);
      fu.F.ambiance(rgb8([t[0] * (0.1 + 0.55 * a) + E.piece[0] * 0.3, t[1] * (0.1 + 0.55 * a) + E.piece[1] * 0.3, t[2] * (0.1 + 0.55 * a) + E.piece[2] * 0.3]));
      fu.F.dessiner(E.t); televerser(fu); poser(fu, 1);
    };
    self.vider = function () { if (fu) fu.F.vider(); };
    self.liberer = function () {
      [fl, fu].forEach(function (o) { if (!o) return; try { o.F.detruire && o.F.detruire(); gl.deleteTexture(o.tex); o.cv.remove(); } catch (e) { /* rien */ } });
      fl = fu = null; prog = null; self.flamme = self.fumee = false;
    };
    return self;
  };
})();
