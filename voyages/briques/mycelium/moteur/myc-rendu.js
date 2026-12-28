/* Le Mycélium (Voyages) — moteur public : window.MYC.creer(canvas, options). Dépend de myc-glsl.js et myc-sim.js.
   Contrat :
     const m = MYC.creer(canvas, { qualite: 'auto'|'haute'|'moyenne'|'basse', ambiance: 'foret'|'naturel'|'reverie',
                                   mode: 'colonisation'|'combat', duree: 600, graine, amorce: true, dpr })
     m.pas(dtSec)  m.dessiner()  m.avancer(sec)
     m.semer(x, y, espece?)  m.nourrir(x, y, r?)  m.tracer(pts)  m.gratter(pts, r?)  m.onde(x, y)
       (x, y en pixels CSS du canevas ; pts = [{x,y}…] ou [[x,y]…] ou [x0,y0,x1,y1…])
     m.regler(cle, valeur) : 'ambiance','mode','duree','vitesse','dpr','qualite','inclinaison' ({x,y} de -1 à 1),
                             'son','vitre' (0..1),'halo' (0..1,5),'respiration' (bool),'amorce' (bool),'espece' (0..3)
     m.etat() → { couverture, cible, t, pointes, nNoeuds, i_s, qualite, vigueur, colonies, fini, especes, ms_pas, ms_dessin, … }
     m.redimensionner(w?, h?)  (pixels CSS ; par défaut la taille affichée du canevas ; la colonie est recopiée)
     m.photo() → Promise<Blob>   m.exporter() → objet JSON   m.importer(json) → Promise<bool>   m.detruire()
     m.sur('floraison'|'rencontre'|'fin'|'qualite'|'semis'|'onde'|'nourrir'|'tracer'|'gratter', fn)
     m.especes() → noms des quatre espèces de l'ambiance
   Sans WebGL 2 : repli Canvas 2D (même API, rendu simplifié). */
window.MYC = (function () {
  'use strict';
  var G = window.MYC_GLSL, SIM = window.MYC_SIM;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lisse(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  var NIVEAUX = ['haute', 'moyenne', 'basse'];
  var QUAL = {
    haute: { dpr: 1.5, px: 2.4e6, flou2: true, lite: 0, halo: 2 },
    moyenne: { dpr: 1.25, px: 1.6e6, flou2: true, lite: 0, halo: 2 },
    basse: { dpr: 1.05, px: 1.2e6, flou2: false, lite: 1, halo: 3 },
  };
  function tailleCss(canvas) {
    var r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    return [Math.max(1, Math.round((r && r.width) || canvas.clientWidth || canvas.width || 300)), Math.max(1, Math.round((r && r.height) || canvas.clientHeight || canvas.height || 150))];
  }

  function creer(canvas, o) {
    o = o || {};
    var gl = null;
    if (!o.force2d) { try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false }); } catch (e) { gl = null; } }
    if (!gl || !G || !SIM) return creer2D(canvas, o);
    try { return creerGL(canvas, gl, o); } catch (e) { console.warn('Mycélium : WebGL 2 inutilisable, repli 2D —', e.message); return creer2D(canvas, o); }
  }

  /* ═════════════════════════ WebGL 2 ═════════════════════════ */
  function creerGL(canvas, gl, o) {
    var qualiteAuto = !o.qualite || o.qualite === 'auto';
    /* juge commun (briques/qualite) : baisse ET remonte ; ses niveaux vont du plus bas au plus haut, les nôtres du plus haut au plus bas */
    var juge = null;
    function creerJuge(depart) {
      if (!window.QUALITE) return null;
      return window.QUALITE.creer({ niveaux: NIVEAUX.slice().reverse(), cle: 'voyages-mycelium', depart: depart || 'auto', echelleMin: 1,
        surChange: function (n, i) { if (n !== qualite) changerQualite(n, i.raison === 'lent' ? 'cadence' : i.raison === 'rapide' ? 'remontee' : 'reglage'); } });
    }
    if (qualiteAuto) juge = creerJuge();
    var qualite = qualiteAuto ? (juge ? juge.niveau : (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 ? 'moyenne' : 'haute')) : (QUAL[o.qualite] ? o.qualite : 'haute');
    var Q = QUAL[qualite];
    var sz = tailleCss(canvas), W = o.largeur || sz[0], H = o.hauteur || sz[1];
    var sim = SIM.creer(W, H, { mode: o.mode, ambiance: o.ambiance, duree: o.duree, graine: o.graine, qualite: qualite, amorce: o.amorce });
    var dprForce = o.dpr || 0, dpr = 1, RW = 1, RH = 1;
    var vitesse = 1, vitre = 0, halo = 1, resp = 0.06, son = false, especeDefaut = null, detruit = false, perdu = false;
    var ecouteurs = {}, diag = o.diag ? {} : null;
    function emit(k, d) { (ecouteurs[k] || []).forEach(function (f) { try { f(d); } catch (e) { console.warn(e); } }); }

    /* programmes */
    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function prog(vs, fs) {
      var p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, nm); }
      return { p: p, u: u };
    }
    var P, ext, halfOK, mrtOK, vaoVide, segVBO, segVAO, ptVBO, ptVAO;
    var SEG_MAX = 6000, SEG_F = 8 * 6, segData = new Float32Array(SEG_MAX * SEG_F);
    var PT_MAX = 5000, ptData = new Float32Array(PT_MAX * 7);
    function initGL() {
      P = {
        seg: prog(G.SEG_VS, G.SEG_FS), pt: prog(G.PT_VS, G.PT_FS), ptr: prog(G.PT_VS, G.PTR_FS), gomme: prog(G.PT_VS, G.GOMME_FS),
        voile: prog(G.VS_PLEIN, G.VOILE_FS), recopie: prog(G.VS_PLEIN, G.RECOPIE_FS), enc: prog(G.VS_PLEIN, G.ENC_FS), dec: prog(G.VS_PLEIN, G.DEC_FS),
        bas: prog(G.VS_PLEIN, G.BAS_FS), flou: prog(G.VS_PLEIN, G.FLOU_FS), fin: prog(G.VS_PLEIN, G.FIN_FS),
      };
      ext = gl.getExtension('EXT_color_buffer_float');
      halfOK = !!(ext || gl.getExtension('EXT_color_buffer_half_float'));
      vaoVide = gl.createVertexArray();
      segVBO = gl.createBuffer(); segVAO = gl.createVertexArray();
      gl.bindVertexArray(segVAO); gl.bindBuffer(gl.ARRAY_BUFFER, segVBO);
      gl.bufferData(gl.ARRAY_BUFFER, segData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28);
      ptVBO = gl.createBuffer(); ptVAO = gl.createVertexArray();
      gl.bindVertexArray(ptVAO); gl.bindBuffer(gl.ARRAY_BUFFER, ptVBO);
      gl.bufferData(gl.ARRAY_BUFFER, ptData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 28, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
      gl.bindVertexArray(null);
    }

    /* cibles */
    function texture(w, h, flottant, filtre) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (flottant) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      var f = filtre || gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function cible(w, h, flottant) {
      var t = texture(w, h, flottant), f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return ok ? { t: t, f: f, w: w, h: h } : null;
    }
    // accumulation : deux textures (couleur ; poids et naissance) dans un même tampon (MRT)
    function cibleDouble(w, h) {
      var essais = halfOK ? [true, false] : [false];
      for (var k = 0; k < essais.length; k++) {
        var ta = texture(w, h, essais[k]), tb = texture(w, h, essais[k]), f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ta, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tb, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          return { ta: ta, tb: tb, f: f, w: w, h: h, flottant: essais[k] };
        }
        gl.deleteTexture(ta); gl.deleteTexture(tb); gl.deleteFramebuffer(f);
      }
      throw new Error('aucune cible d\'accumulation');
    }
    var acc = null, b1a, b1b, b2a, b2b, grilleTex = null, grilleBuf = null, grilleW = 0, grilleH = 0;
    function libererCibles() {
      [b1a, b1b, b2a, b2b].forEach(function (c) { if (c) { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); } });
    }
    function calculerTaille() {
      var d = dprForce || Math.min(window.devicePixelRatio || 1, Q.dpr);
      while (W * H * d * d > Q.px && d > 0.75) d = Math.max(0.75, d - 0.125);
      dpr = d; RW = Math.max(1, Math.round(W * dpr)); RH = Math.max(1, Math.round(H * dpr));
    }
    function construireCibles(transfo) {
      var ancien = acc;
      calculerTaille();
      canvas.width = RW; canvas.height = RH;
      libererCibles();
      acc = cibleDouble(RW, RH);
      var w4 = Math.max(1, RW >> 2), h4 = Math.max(1, RH >> 2), w8 = Math.max(1, RW >> 3), h8 = Math.max(1, RH >> 3);
      b1a = cible(w4, h4, false); b1b = cible(w4, h4, false); b2a = cible(w8, h8, false); b2b = cible(w8, h8, false);
      if (ancien) {
        if (transfo) {
          // recopie de l'ancienne colonie, mise à l'échelle et centrée comme la simulation
          var s = transfo.s, W0 = transfo.W0, H0 = transfo.H0;
          gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, RW, RH); gl.disable(gl.BLEND);
          gl.useProgram(P.recopie.p);
          lier(0, ancien.ta, P.recopie.u.u_a); lier(1, ancien.tb, P.recopie.u.u_b);
          gl.uniform4f(P.recopie.u.u_m, W / (s * W0), H / (s * H0), -transfo.ox / (s * W0), 1 - H / (s * H0) + transfo.oy / (s * H0));
          gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.deleteTexture(ancien.ta); gl.deleteTexture(ancien.tb); gl.deleteFramebuffer(ancien.f);
      }
      allouerGrille();
      haloN = 0;
    }
    function allouerGrille() {
      if (grilleTex) gl.deleteTexture(grilleTex);
      grilleW = sim.GW; grilleH = sim.GH; grilleBuf = new Uint8Array(grilleW * grilleH * 4);
      grilleTex = texture(grilleW, grilleH, false);
      envoyerGrille();
    }
    function ageGrille() { return clamp(sim.duree * 2, 360, 3600); }
    function envoyerGrille() {
      if (grilleW !== sim.GW || grilleH !== sim.GH) { allouerGrille(); return; }
      sim.grilleRGBA(grilleBuf, ageGrille());
      gl.bindTexture(gl.TEXTURE_2D, grilleTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      // la grille est rangée du haut vers le bas : on la retourne en lisant v.y inversé → on l'envoie telle quelle et on retourne à l'échantillonnage
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, grilleW, grilleH, gl.RGBA, gl.UNSIGNED_BYTE, grilleBuf);
    }
    function lier(unite, t, loc) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unite); }
    function passe(pr, dst, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, w, h); gl.useProgram(pr.p); gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    initGL();
    construireCibles(null);

    /* palette de rendu de l'ambiance */
    var R = {};
    function paletteRendu() {
      var r = sim.AMB.rendu;
      R = { amb: r.amb, ocre: hex(r.ocre), brun: hex(r.brun), feutre: hex(r.feutre), spore: hex(r.spore), reflet: hex(r.reflet), tache: hex(r.tache), moisi: hex(r.moisi), RT: r.RT };
    }
    paletteRendu();
    var graineF = (sim.graine % 997) / 9.7;

    /* ───────── segments → accumulation ───────── */
    function viderSegments() {
      var s = sim.segs, gm = sim.gommes;
      if (!s.length && !gm.length) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, acc.w, acc.h);
      gl.enable(gl.BLEND);
      if (s.length) {
        gl.useProgram(P.seg.p); gl.uniform2f(P.seg.u.u_res, W, H);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(segVAO); gl.bindBuffer(gl.ARRAY_BUFFER, segVBO);
        var aa = 0.75 / dpr, k = 0, n = 0;
        var tirer = function () { gl.bufferSubData(gl.ARRAY_BUFFER, 0, segData, 0, k); gl.drawArrays(gl.TRIANGLES, 0, n * 6); k = 0; n = 0; };
        for (var i = 0; i < s.length; i += 10) {
          var x0 = s[i], y0 = s[i + 1], x1 = s[i + 2], y1 = s[i + 3];
          var dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
          var hw = s[i + 8] * 0.5 + aa, nx = (-dy / l) * hw, ny = (dx / l) * hw;
          var r = s[i + 4], g = s[i + 5], b = s[i + 6], a = s[i + 7], t = s[i + 9] / 1000;
          var V0x = x0 + nx, V0y = y0 + ny, V1x = x0 - nx, V1y = y0 - ny, V2x = x1 + nx, V2y = y1 + ny, V3x = x1 - nx, V3y = y1 - ny;
          k = sommet(k, V0x, V0y, 1, r, g, b, a, t); k = sommet(k, V1x, V1y, -1, r, g, b, a, t); k = sommet(k, V2x, V2y, 1, r, g, b, a, t);
          k = sommet(k, V2x, V2y, 1, r, g, b, a, t); k = sommet(k, V1x, V1y, -1, r, g, b, a, t); k = sommet(k, V3x, V3y, -1, r, g, b, a, t);
          if (++n >= SEG_MAX) tirer();
        }
        if (n) tirer();
        s.length = 0;
      }
      if (gm.length) {
        gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(P.gomme.p); gl.uniform2f(P.gomme.u.u_res, W, H); gl.uniform1f(P.gomme.u.u_dpr, dpr);
        var k2 = 0, n2 = 0;
        for (var j = 0; j < gm.length && n2 < PT_MAX; j += 3) { ptData[k2++] = gm[j]; ptData[k2++] = gm[j + 1]; ptData[k2++] = gm[j + 2] * 2.3; ptData[k2++] = 0; ptData[k2++] = 0; ptData[k2++] = 0; ptData[k2++] = 1; n2++; }
        gl.bindVertexArray(ptVAO); gl.bindBuffer(gl.ARRAY_BUFFER, ptVBO); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ptData, 0, k2);
        gl.drawArrays(gl.POINTS, 0, n2);
        gm.length = 0;
      }
      gl.disable(gl.BLEND);
    }
    function sommet(k, x, y, n, r, g, b, a, t) { segData[k++] = x; segData[k++] = y; segData[k++] = n; segData[k++] = r; segData[k++] = g; segData[k++] = b; segData[k++] = a; segData[k++] = t; return k; }

    /* voile : décroissance très lente une fois l'écran plein (évite la saturation après des heures) */
    var voileT = 0;
    function voile(f) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, acc.w, acc.h);
      gl.enable(gl.BLEND); gl.blendColor(f, f, f, f); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
      gl.useProgram(P.voile.p); gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }

    /* ───────── halo ───────── */
    function uniformesDerive(pr) {
      var u = pr.u;
      gl.uniform1f(u.uAmb, R.amb); gl.uniform1f(u.uAgeS, sim.duree); gl.uniform1f(u.uT, sim.T);
      gl.uniform3fv(u.uOcre, R.ocre); gl.uniform3fv(u.uBrun, R.brun);
    }
    var haloN = 0;
    function faireHalo() {
      gl.disable(gl.BLEND);
      gl.useProgram(P.bas.p); lier(0, acc.ta, P.bas.u.u_t); lier(1, acc.tb, P.bas.u.u_g); uniformesDerive(P.bas);
      passe(P.bas, b1a.f, b1a.w, b1a.h);
      gl.useProgram(P.flou.p);
      lier(0, b1a.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 1 / b1a.w, 0); passe(P.flou, b1b.f, b1b.w, b1b.h);
      lier(0, b1b.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 0, 1 / b1a.h); passe(P.flou, b1a.f, b1a.w, b1a.h);
      lier(0, b1a.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 1 / b2a.w, 0); passe(P.flou, b2b.f, b2b.w, b2b.h);
      lier(0, b2b.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 0, 1 / b2a.h); passe(P.flou, b2a.f, b2a.w, b2a.h);
      if (Q.flou2) {
        lier(0, b2a.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 1.6 / b2a.w, 0); passe(P.flou, b2b.f, b2b.w, b2b.h);
        lier(0, b2b.t, P.flou.u.u_t); gl.uniform2f(P.flou.u.u_d, 0, 1.6 / b2a.h); passe(P.flou, b2a.f, b2a.w, b2a.h);
      }
    }

    /* ───────── composition ───────── */
    var ONDC = { foret: [[0.8, 1, 0.62]], naturel: [[1, 0.95, 0.85]], reverie: [[0.5, 0.9, 1], [0.85, 0.6, 1], [1, 0.8, 0.45], [0.6, 1, 0.75]] };
    var ondesU = new Float32Array(32), ondcU = new Float32Array(24);
    function composer() {
      gl.disable(gl.BLEND);
      var pr = P.fin, u = pr.u;
      gl.useProgram(pr.p);
      lier(0, acc.ta, u.u_t); lier(1, acc.tb, u.u_g); lier(2, b1a.t, u.u_b1); lier(3, b2a.t, u.u_b2); lier(4, grilleTex, u.u_grille);
      uniformesDerive(pr);
      gl.uniform2f(u.u_px, 1 / RW, 1 / RH); gl.uniform2f(u.u_css, W, H);
      gl.uniform1f(u.u_eclat, 1.15 + 0.35 * lisse(8, 120, sim.T));
      gl.uniform1f(u.u_resp, resp); gl.uniform1f(u.u_vitre, vitre); gl.uniform1f(u.u_lite, Q.lite); gl.uniform1f(u.u_graine, graineF);
      gl.uniform1f(u.u_RT, R.RT); gl.uniform1f(u.u_halo, halo); gl.uniform1f(u.u_bord, 5);
      var fr = sim.fini ? Math.max(0, 1 - (sim.T - sim.tFin) / 40) : 0;
      gl.uniform1f(u.u_fruit, fr * fr);
      gl.uniform3fv(u.u_feutre, R.feutre); gl.uniform3fv(u.u_spore, R.spore); gl.uniform3fv(u.u_reflet, R.reflet); gl.uniform3fv(u.u_tache, R.tache); gl.uniform3fv(u.u_moisi, R.moisi);
      ondesU.fill(0);
      var od = sim.ondes, pal = ONDC[sim.ambiance] || ONDC.foret;
      for (var i = 0; i < od.length && i < 8; i++) {
        var q = od[i], c = pal[(q.s >= 0 ? q.s : i) % pal.length];
        ondesU[i * 4] = q.x; ondesU[i * 4 + 1] = q.y; ondesU[i * 4 + 2] = sim.T - q.t; ondesU[i * 4 + 3] = q.f * (Q.lite && i > 3 ? 0 : 1);
        ondcU[i * 3] = c[0]; ondcU[i * 3 + 1] = c[1]; ondcU[i * 3 + 2] = c[2];
      }
      gl.uniform4fv(u.u_ondes, ondesU); gl.uniform3fv(u.u_ondc, ondcU);
      passe(pr, null, RW, RH);
    }

    /* ───────── points vivants : pointes, impulsions, perles, spores ───────── */
    function points() {
      var k = 0, n = 0, T = sim.T, AMB = sim.AMB, kS = sim.kS, lim = Q.lite ? 2000 : PT_MAX;
      function pt(x, y, s, c, a) { if (n >= lim) return; ptData[k++] = x; ptData[k++] = y; ptData[k++] = s; ptData[k++] = Math.min(1, c[0]); ptData[k++] = Math.min(1, c[1]); ptData[k++] = Math.min(1, c[2]); ptData[k++] = a; n++; }
      // perles sombres (Floraison noire) : d'abord on assombrit
      var sombres = [];
      for (var i0 = 0; i0 < sim.perles.length; i0++) if (sim.perles[i0].sombre) sombres.push(sim.perles[i0]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, RW, RH);
      gl.enable(gl.BLEND);
      gl.bindVertexArray(ptVAO); gl.bindBuffer(gl.ARRAY_BUFFER, ptVBO);
      if (sombres.length) {
        for (var j = 0; j < sombres.length; j++) { var b = sombres[j]; pt(b.x, b.y, b.r * 2.6, b.col, -0.92); }
        gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(P.pt.p); gl.uniform2f(P.pt.u.u_res, W, H); gl.uniform1f(P.pt.u.u_dpr, dpr);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ptData, 0, k); gl.drawArrays(gl.POINTS, 0, n);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(P.ptr.p); gl.uniform2f(P.ptr.u.u_res, W, H); gl.uniform1f(P.ptr.u.u_dpr, dpr);
        for (var j2 = 0; j2 < n; j2++) ptData[j2 * 7 + 6] = 0.7;
        gl.drawArrays(gl.POINTS, 0, n);
        k = 0; n = 0;
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      var vg = Math.min(1, 0.45 + 0.55 * Math.min(1, sim.vigueur));
      var P2 = sim.pointes;
      for (var a = 0; a < P2.length; a++) {
        var p = P2[a], pl = AMB.places[p.s];
        if (p.dz) { pt(p.x, p.y, 2.6, pl.pointe, 0.22); continue; }
        if (pl.comp === 'verte') pt(p.x, p.y, 3.6, p.menthe ? [0.6, 1, 0.9] : sim.ACIDE, 0.42 * vg);
        else if (pl.mode === 'perles') pt(p.x, p.y, 6, pl.pointe, 0.5);
        else pt(p.x, p.y, (p.fd ? 6 : 3.8) * kS, pl.pointe, 0.5);
      }
      for (var b2 = 0; b2 < sim.perles.length; b2++) {
        var pe = sim.perles[b2]; if (pe.sombre) continue;
        var al = Math.min(1, (T - pe.t) * 0.8) * Math.min(1, (pe.vie - (T - pe.t)) / 20);
        pt(pe.x, pe.y, pe.r * 2.4, pe.col, 0.45 * al * (0.8 + 0.2 * Math.sin(T * 1.3 + pe.x)));
      }
      var NX = sim.NX, NY = sim.NY, C = sim.COULEURS;
      for (var q0 = 0; q0 < sim.impulsions.length; q0++) {
        var q = sim.impulsions[q0];
        var x = NX[q.n] + (NX[q.tgt] - NX[q.n]) * q.f, y = NY[q.n] + (NY[q.tgt] - NY[q.n]) * q.f;
        var c = q.col < 0 ? sim.OR : (C[q.col] || sim.ACIDE);
        var mx = Math.max(c[0], c[1], c[2], 0.05), kk = q.col < 0 ? 1 : 0.95 / mx;
        pt(x, y, 5 + 4 * q.b, [c[0] * kk + 0.1, c[1] * kk + 0.1, c[2] * kk + 0.08], q.b * 0.55);
      }
      for (var s0 = 0; s0 < sim.points.length; s0++) {
        var sp = sim.points[s0], tt = T - sp.t, a2 = (1 - tt / 5) * (0.6 + 0.4 * Math.sin(tt * 5));
        var cs = AMB.places[sp.s].comp === 'verte' ? (C[sp.col] && sp.col === 0 ? sim.IVOIRE : sim.ACIDE) : AMB.places[sp.s].pointe;
        pt(sp.x, sp.y, 24 * kS, cs, Math.max(0, a2) * 0.6);
      }
      for (var g0 = 0; g0 < sim.gouttes.length; g0++) { var gt = sim.gouttes[g0]; pt(gt.x, gt.y, gt.r * 2.4 * Math.sqrt(gt.k), [1, 0.82, 0.5], 0.22 * gt.k); }
      var spc = sim.ambiance === 'reverie' ? [0.8, 0.85, 1] : sim.ambiance === 'naturel' ? [1, 0.95, 0.85] : [0.92, 0.95, 0.7];
      for (var s1 = 0; s1 < sim.spores.length; s1++) { var so = sim.spores[s1]; pt(so.x, so.y, so.r * 2.2, spc, 0.4 * Math.min(1, so.vie / 4) * Math.min(1, (so.v0 - so.vie) * 2 + 0.2)); }
      if (n) {
        gl.useProgram(P.pt.p); gl.uniform2f(P.pt.u.u_res, W, H); gl.uniform1f(P.pt.u.u_dpr, dpr);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ptData, 0, k);
        gl.drawArrays(gl.POINTS, 0, n);
      }
      gl.disable(gl.BLEND);
    }

    /* ───────── boucle publique ───────── */
    var msPas = 0, msDessin = 0, iS = 0, dernierDessin = 0, fenetre = [], dernChangement = 0, envoiGrilleT = 0;
    function distribuer() {
      var E = sim.evts;
      while (E.length) { var e = E.shift(); emit(e.type, e.d); }
    }
    function pas(dt) {
      if (detruit) return;
      var t0 = performance.now();
      dt = Math.min(Math.max(0, +dt || 0), 0.25) * vitesse;
      var n = Math.max(1, Math.min(64, Math.ceil(dt / (1 / 30)))), h = dt / n;
      for (var i = 0; i < n; i++) { sim.pas(h); if (sim.segs.length > 10 * 40000) viderSegments(); }
      distribuer();
      msPas += (performance.now() - t0 - msPas) * 0.1;
    }
    function avancer(sec) {
      var fin = sim.T + Math.max(0, sec || 0);
      while (sim.T < fin - 1e-6) {
        var h = sim.T > 20 ? 1 / 15 : 1 / 30;
        h = Math.min(h, fin - sim.T);
        sim.pas(h);
        if (sim.segs.length > 10 * 30000 || sim.gommes.length) viderSegments();
        if (sim.fini && (voileT -= h) <= 0) { voileT = 20; voile(Math.exp(-20 / 2400)); }
      }
      viderSegments(); distribuer(); envoyerGrille(); haloN = 0;
    }
    function dessiner() {
      if (detruit || perdu) return;
      var t0 = performance.now();
      var px1 = diag ? new Uint8Array(4) : null, td = t0;
      var sync = function (k) { if (!diag) return; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); var n = performance.now(); diag[k] = (diag[k] || 0) * 0.8 + (n - td) * 0.2; td = n; };
      viderSegments(); sync('segments');
      if (sim.fini) { voileT -= (t0 - (dessiner.t || t0)) / 1000 * vitesse; if (voileT <= 0) { voileT = 20; voile(Math.exp(-20 / 2400)); } }
      dessiner.t = t0;
      if (sim.grilleSale && t0 - envoiGrilleT > 120) { envoiGrilleT = t0; envoyerGrille(); }
      sync('voile_grille');
      if (haloN++ % Q.halo === 0) faireHalo();
      sync('halo');
      composer(); sync('composition');
      points(); sync('points');
      var t1 = performance.now();
      msDessin += (t1 - t0 - msDessin) * 0.1;
      // cadence et garde-fou
      if (dernierDessin) {
        var d = t1 - dernierDessin;
        if (d < 250) {
          iS += (1000 / d - iS) * 0.05;
          fenetre.push(d); if (fenetre.length > 120) fenetre.shift();
          if (qualiteAuto && juge) juge.mesurer(d / 1000);
        }
      }
      dernierDessin = t1;
    }
    function changerQualite(qv, raison) {
      if (!QUAL[qv]) return;
      qualite = qv; Q = QUAL[qv]; sim.qualite = qv;
      construireCibles({ s: 1, ox: 0, oy: 0, W0: W, H0: H });
      emit('qualite', { qualite: qv, raison: raison || 'reglage' });
    }
    function redimensionner(w, h) {
      if (!w || !h) { var s2 = tailleCss(canvas); w = s2[0]; h = s2[1]; }
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      if (w === W && h === H) { var d0 = dpr; calculerTaille(); if (d0 === dpr) return; construireCibles({ s: 1, ox: 0, oy: 0, W0: W, H0: H }); return; }
      var W0 = W, H0 = H, tr = sim.redimensionner(w, h);
      W = w; H = h;
      construireCibles({ s: tr.s, ox: tr.ox, oy: tr.oy, W0: W0, H0: H0 });
    }

    /* ───────── photo, export, import ───────── */
    function photo() {
      return new Promise(function (ok) { dessiner(); canvas.toBlob(function (b) { ok(b); }, 'image/png'); });
    }
    function encoder(mode) {
      var c = cible(RW, RH, false);
      gl.disable(gl.BLEND); gl.useProgram(P.enc.p);
      lier(0, acc.ta, P.enc.u.u_a); lier(1, acc.tb, P.enc.u.u_b); gl.uniform1f(P.enc.u.u_mode, mode);
      passe(P.enc, c.f, RW, RH);
      var px = new Uint8Array(RW * RH * 4); gl.readPixels(0, 0, RW, RH, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f);
      var cv = document.createElement('canvas'); cv.width = RW; cv.height = RH;
      var x = cv.getContext('2d'), im = x.createImageData(RW, RH);
      for (var y = 0; y < RH; y++) im.data.set(px.subarray((RH - 1 - y) * RW * 4, (RH - y) * RW * 4), y * RW * 4);
      x.putImageData(im, 0, 0);
      return cv.toDataURL('image/png');
    }
    function exporter() {
      viderSegments();
      return { format: 'mycelium-1', sim: sim.exporter(), couleur: encoder(0), age: encoder(1) };
    }
    function importer(js) {
      return new Promise(function (ok) {
        if (!js || js.format !== 'mycelium-1') { ok(false); return; }
        var imgs = [new Image(), new Image()], k = 0;
        var fini = function () {
          if (++k < 2) return;
          var W0 = js.sim.W, H0 = js.sim.H;
          sim.importer(js.sim);       // remet la simulation à la taille actuelle (mise à l'échelle centrée)
          paletteRendu();
          var s = Math.sqrt((W * H) / (W0 * H0)), ox = W / 2 - (W0 / 2) * s, oy = H / 2 - (H0 / 2) * s;
          var ta = gl.createTexture(), tb = gl.createTexture();
          [[ta, imgs[0]], [tb, imgs[1]]].forEach(function (e) {
            gl.bindTexture(gl.TEXTURE_2D, e[0]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, e[1]);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          });
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          // décodage, puis recopie mise à l'échelle
          var tmp = cibleDouble(imgs[0].width, imgs[0].height);
          gl.disable(gl.BLEND); gl.useProgram(P.dec.p); lier(0, ta, P.dec.u.u_a); lier(1, tb, P.dec.u.u_b);
          passe(P.dec, tmp.f, tmp.w, tmp.h);
          gl.bindFramebuffer(gl.FRAMEBUFFER, acc.f); gl.viewport(0, 0, RW, RH); gl.useProgram(P.recopie.p);
          lier(0, tmp.ta, P.recopie.u.u_a); lier(1, tmp.tb, P.recopie.u.u_b);
          gl.uniform4f(P.recopie.u.u_m, W / (s * W0), H / (s * H0), -ox / (s * W0), 1 - H / (s * H0) + oy / (s * H0));
          gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.deleteTexture(tmp.ta); gl.deleteTexture(tmp.tb); gl.deleteFramebuffer(tmp.f); gl.deleteTexture(ta); gl.deleteTexture(tb);
          allouerGrille(); haloN = 0;
          ok(true);
        };
        imgs.forEach(function (im) { im.onload = fini; im.onerror = function () { ok(false); }; });
        imgs[0].src = js.couleur; imgs[1].src = js.age;
      });
    }

    function regler(cle, v) {
      switch (cle) {
        case 'ambiance': sim.ambiance = v; paletteRendu(); break;
        case 'mode': sim.mode = v; break;
        case 'duree': sim.duree = v; break;
        case 'vitesse': vitesse = clamp(+v || 1, 0, 64); break;
        case 'dpr': dprForce = +v || 0; construireCibles({ s: 1, ox: 0, oy: 0, W0: W, H0: H }); break;
        case 'qualite': if (v === 'auto') { qualiteAuto = true; if (!juge) juge = creerJuge(qualite); } else { qualiteAuto = false; if (v !== qualite) changerQualite(v, 'reglage'); } break;
        case 'inclinaison': sim.inclinaison = v; break;
        case 'son': son = !!v; break;
        case 'vitre': vitre = v === true ? 1 : clamp(+v || 0, 0, 1); break;
        case 'halo': halo = clamp(+v, 0, 1.5); break;
        case 'respiration': resp = v ? 0.06 : 0; break;
        case 'amorce': sim.amorce = v; break;
        case 'espece': especeDefaut = v == null ? null : clamp(v | 0, 0, 3); break;
      }
    }
    function etat() {
      return {
        couverture: sim.couverture, cible: sim.cible(sim.T), t: sim.T, pointes: sim.pointes.length, nNoeuds: sim.nNoeuds,
        i_s: Math.round(iS), qualite: qualite, auto: qualiteAuto, vigueur: sim.vigueur, colonies: sim.colonies, fini: sim.fini,
        especes: sim.couvEsp.slice(), ms_pas: +msPas.toFixed(2), ms_dessin: +msDessin.toFixed(2), ambiance: sim.ambiance, mode: sim.mode,
        duree: sim.duree, vitesse: vitesse, dpr: dpr, largeur: W, hauteur: H, pixels: RW * RH, flottant: acc.flottant, rendu: 'webgl2', son: son, etapes: diag,
      };
    }

    canvas.addEventListener('webglcontextlost', perte);
    canvas.addEventListener('webglcontextrestored', retour);
    function perte(e) { e.preventDefault(); perdu = true; }
    function retour() { perdu = false; acc = null; grilleTex = null; initGL(); construireCibles(null); emit('qualite', { qualite: qualite, raison: 'contexte' }); }

    return {
      pas: pas, dessiner: dessiner, avancer: avancer,
      semer: function (x, y, e) { sim.semer(x, y, e == null ? especeDefaut : e); distribuer(); },
      nourrir: function (x, y, r) { sim.nourrir(x, y, r); distribuer(); },
      tracer: function (pts) { sim.tracer(pts); distribuer(); },
      gratter: function (pts, r) { sim.gratter(pts, r); distribuer(); },
      onde: function (x, y) { var a = sim.onde(x, y, 1); distribuer(); return a; },
      regler: regler, etat: etat, redimensionner: redimensionner, photo: photo, exporter: exporter, importer: importer,
      sur: function (k, f) { (ecouteurs[k] = ecouteurs[k] || []).push(f); return function () { ecouteurs[k] = (ecouteurs[k] || []).filter(function (g) { return g !== f; }); }; },
      especes: function () { return sim.AMB.places.map(function (p) { return p.nom; }); },
      detruire: function () {
        detruit = true;
        canvas.removeEventListener('webglcontextlost', perte); canvas.removeEventListener('webglcontextrestored', retour);
        if (juge) juge.detruire();
        libererCibles(); if (acc) { gl.deleteTexture(acc.ta); gl.deleteTexture(acc.tb); gl.deleteFramebuffer(acc.f); } if (grilleTex) gl.deleteTexture(grilleTex);
        for (var k in P) gl.deleteProgram(P[k].p);
        ecouteurs = {};
      },
      _sim: sim,
    };
  }

  /* ═════════════════════════ repli Canvas 2D ═════════════════════════ */
  function creer2D(canvas, o) {
    var sz = tailleCss(canvas), W = o.largeur || sz[0], H = o.hauteur || sz[1];
    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    var sim = SIM.creer(W, H, { mode: o.mode, ambiance: o.ambiance, duree: o.duree, graine: o.graine, qualite: 'basse', amorce: o.amorce });
    var ctx = canvas.getContext('2d'), couche = document.createElement('canvas'), cg, vitesse = 1, ecouteurs = {}, iS = 0, dern = 0, msPas = 0, msDessin = 0, espece = null;
    function emit(k, d) { (ecouteurs[k] || []).forEach(function (f) { try { f(d); } catch (e) { console.warn(e); } }); }
    function taille(garde) {
      var ancien = garde ? couche : null;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      couche = document.createElement('canvas'); couche.width = canvas.width; couche.height = canvas.height;
      cg = couche.getContext('2d'); cg.fillStyle = '#000'; cg.fillRect(0, 0, couche.width, couche.height);
      if (ancien) cg.drawImage(ancien, garde.ox * dpr, garde.oy * dpr, ancien.width * garde.s, ancien.height * garde.s);
      cg.setTransform(dpr, 0, 0, dpr, 0, 0); cg.lineCap = 'round';
    }
    taille(null);
    function vider() {
      var s = sim.segs;
      cg.globalCompositeOperation = 'lighter';
      for (var i = 0; i < s.length; i += 10) {
        cg.strokeStyle = 'rgb(' + Math.min(255, s[i + 4] * 600 + s[i + 7] * 300) + ',' + Math.min(255, s[i + 5] * 600 + s[i + 7] * 300) + ',' + Math.min(255, s[i + 6] * 600 + s[i + 7] * 280) + ')';
        cg.globalAlpha = 0.35; cg.lineWidth = s[i + 8] * 0.8; cg.beginPath(); cg.moveTo(s[i], s[i + 1]); cg.lineTo(s[i + 2], s[i + 3]); cg.stroke();
      }
      s.length = 0;
      cg.globalCompositeOperation = 'source-over'; cg.globalAlpha = 1; cg.fillStyle = '#000';
      var g = sim.gommes; for (var j = 0; j < g.length; j += 3) { cg.beginPath(); cg.arc(g[j], g[j + 1], g[j + 2], 0, 6.2832); cg.fill(); }
      g.length = 0;
    }
    function distribuer() { var E = sim.evts; while (E.length) { var e = E.shift(); emit(e.type, e.d); } }
    return {
      pas: function (dt) { var t0 = performance.now(); dt = Math.min(Math.max(0, +dt || 0), 0.25) * vitesse; var n = Math.max(1, Math.min(64, Math.ceil(dt * 30))); for (var i = 0; i < n; i++) sim.pas(dt / n); distribuer(); msPas = performance.now() - t0; },
      avancer: function (sec) { var f = sim.T + sec; while (sim.T < f) { sim.pas(1 / 15); if (sim.segs.length > 200000) vider(); } vider(); distribuer(); },
      dessiner: function () {
        var t0 = performance.now(); vider();
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(couche, 0, 0);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(214,245,26,.5)';
        var P2 = sim.pointes; for (var i = 0; i < P2.length; i++) ctx.fillRect(P2[i].x - 1, P2[i].y - 1, 2, 2);
        ctx.globalCompositeOperation = 'source-over';
        var t1 = performance.now(); if (dern && t1 - dern < 250) iS += (1000 / (t1 - dern) - iS) * 0.05; dern = t1; msDessin = t1 - t0;
      },
      semer: function (x, y, e) { sim.semer(x, y, e == null ? espece : e); distribuer(); }, nourrir: function (x, y, r) { sim.nourrir(x, y, r); distribuer(); },
      tracer: function (p) { sim.tracer(p); distribuer(); }, gratter: function (p, r) { sim.gratter(p, r); distribuer(); }, onde: function (x, y) { return sim.onde(x, y, 1); },
      regler: function (k, v) { if (k === 'vitesse') vitesse = +v || 1; else if (k === 'ambiance') sim.ambiance = v; else if (k === 'mode') sim.mode = v; else if (k === 'duree') sim.duree = v; else if (k === 'inclinaison') sim.inclinaison = v; else if (k === 'amorce') sim.amorce = v; else if (k === 'espece') espece = v; },
      etat: function () { return { couverture: sim.couverture, cible: sim.cible(sim.T), t: sim.T, pointes: sim.pointes.length, nNoeuds: sim.nNoeuds, i_s: Math.round(iS), qualite: 'repli', vigueur: sim.vigueur, colonies: sim.colonies, fini: sim.fini, especes: sim.couvEsp.slice(), ms_pas: msPas, ms_dessin: msDessin, ambiance: sim.ambiance, mode: sim.mode, duree: sim.duree, vitesse: vitesse, rendu: '2d' }; },
      redimensionner: function (w, h) { if (!w || !h) { var s2 = tailleCss(canvas); w = s2[0]; h = s2[1]; } if (w === W && h === H) return; var tr = sim.redimensionner(w, h); W = w; H = h; taille(tr); },
      photo: function () { return new Promise(function (ok) { canvas.toBlob(ok, 'image/png'); }); },
      exporter: function () { return { format: 'mycelium-1-2d', sim: sim.exporter() }; }, importer: function () { return Promise.resolve(false); },
      sur: function (k, f) { (ecouteurs[k] = ecouteurs[k] || []).push(f); return function () {}; },
      especes: function () { return sim.AMB.places.map(function (p) { return p.nom; }); },
      detruire: function () { ecouteurs = {}; }, _sim: sim,
    };
  }

  return { creer: creer, version: '1.0', AMBIANCES: SIM ? Object.keys(SIM.AMBIANCES) : [] };
})();
