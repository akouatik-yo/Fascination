/* Cultures / moisissures : le moteur de rendu WebGL 2 (CUR_RENDU). Une passe plein cadre ; voir cu-rendu.glsl.
   Textures macro : images/moisi/tx-*.webp si présentes, sinon textures procédurales de secours (mêmes couleurs). */
window.CUR_RENDU = (function () {
  'use strict';
  var ESP = CUM_ESPECES.liste, NT = 512, COUCHES = ESP.length * 2 + 2; // jeune/sporulée par espèce, duvet, gouttes
  function hash2(i, j, g) { var h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(g, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function bruitP(x, y, per, g) { var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var m = function (a) { return ((a % per) + per) % per; }; var a = hash2(m(i), m(j), g), b = hash2(m(i + 1), m(j), g), c = hash2(m(i), m(j + 1), g), d = hash2(m(i + 1), m(j + 1), g); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  /* texture de secours : grain périodique à la couleur de l'espèce (poudre, velours ou duvet) */
  function procedurale(couleur, genre, graine) {
    var T = 256, c = document.createElement('canvas'); c.width = c.height = T; var x = c.getContext('2d'), im = x.createImageData(T, T), rgb = hex(couleur);
    for (var j = 0; j < T; j++) for (var i = 0; i < T; i++) {
      var n = 0.5 * bruitP(i / 32, j / 32, 8, graine) + 0.3 * bruitP(i / 9, j / 9, 28, graine + 1) + 0.2 * bruitP(i / 3, j / 3, 85, graine + 2), k = (j * T + i) * 4, f = 0.6 + 0.8 * n;
      if (genre === 'duvet') { var d = bruitP(i / 5, j / 14, 52, graine) * 0.6 + bruitP(i / 11, j / 3, 23, graine + 4) * 0.5; var v = Math.max(0, Math.min(255, (d - 0.25) * 420)); im.data[k] = im.data[k + 1] = im.data[k + 2] = v; }
      else if (genre === 'gouttes') { im.data[k] = im.data[k + 1] = im.data[k + 2] = 128; }
      else { im.data[k] = Math.min(255, rgb[0] * f); im.data[k + 1] = Math.min(255, rgb[1] * f); im.data[k + 2] = Math.min(255, rgb[2] * f); }
      im.data[k + 3] = 255;
    }
    x.putImageData(im, 0, 0); return c;
  }
  function procSupport(sup) {
    var T = 512, c = document.createElement('canvas'); c.width = c.height = T; var x = c.getContext('2d'), im = x.createImageData(T, T), rgb = hex(sup.couleur), bois = [150, 112, 72];
    for (var j = 0; j < T; j++) for (var i = 0; i < T; i++) {
      var u = i / T, v = j / T, k = (j * T + i) * 4, n = 0.6 + 0.5 * bruitP(i / 40, j / 40, 12, 3) + 0.25 * bruitP(i / 4, j / 4, 128, 4), on = sup.forme(u, v);
      var r = on ? rgb : bois; if (!on) n = 0.7 + 0.4 * bruitP(i / 80, j / 6, 7, 9);
      im.data[k] = Math.min(255, r[0] * n); im.data[k + 1] = Math.min(255, r[1] * n); im.data[k + 2] = Math.min(255, r[2] * n); im.data[k + 3] = 255;
    }
    x.putImageData(im, 0, 0); return c;
  }
  function compiler(gl, type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }

  function creer(canvas, gl, N) {
    var R = { N: N, vue: { cx: 0.5, cy: 0.5, demi: 0.5 }, lumiere: [-0.55, 0.62, 0.45], cond: 0, duvet: 1, sel: [-1, -1], erreur: null };
    var prog = gl.createProgram();
    gl.attachShader(prog, compiler(gl, gl.VERTEX_SHADER, '#version 300 es\nout vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }'));
    gl.attachShader(prog, compiler(gl, gl.FRAGMENT_SHADER, window.CU_GLSL));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog); var U = {}; ['uSup', 'uSp', 'uF1', 'uF2', 'uTex', 'uView', 'uN', 'uT', 'uMm', 'uCond', 'uLitDuv', 'uAsp', 'uL', 'uStain', 'uSel', 'uF3', 'uF4', 'uLite', 'uDry'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    U.A = gl.getUniformLocation(prog, 'uSpA'); U.B = gl.getUniformLocation(prog, 'uSpB'); U.C = gl.getUniformLocation(prog, 'uSpC'); U.D = gl.getUniformLocation(prog, 'uDuv'); U.H = gl.getUniformLocation(prog, 'uHalo');
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    function tex2(unit, filtre, mip) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    var tSup = tex2(0, gl.LINEAR, true), tSp = tex2(1, gl.NEAREST), tF1 = tex2(2, gl.LINEAR), tF2 = tex2(3, gl.LINEAR), tF3 = tex2(5, gl.LINEAR), tF4 = tex2(6, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.activeTexture(gl.TEXTURE5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.activeTexture(gl.TEXTURE6); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N >> 1, N >> 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    var tArr = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tArr);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, NT, NT, COUCHES);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    var tmp = document.createElement('canvas'); tmp.width = tmp.height = NT; var tx = tmp.getContext('2d');
    function couche(i, src) { // src : image ou canvas, carré recadré
      var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, m = Math.min(w, h);
      tx.drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, NT, NT);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tArr); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, NT, NT, 1, gl.RGBA, gl.UNSIGNED_BYTE, tmp); } catch (e) { /* canevas « teinté » (file:// hors fichier autonome) : on garde la texture de secours */ }
    }
    R.couche = couche; R.finirTextures = function () { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tArr); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };
    R.indices = { duvet: ESP.length * 2, gouttes: ESP.length * 2 + 1 };
    // tables d'espèces
    var A = new Float32Array(13 * 4), B = new Float32Array(13 * 4), C = new Float32Array(13 * 3), D = new Float32Array(13 * 3), H = new Float32Array(13 * 3);
    ESP.forEach(function (e, k) { var s = k + 1; A[s * 4] = k * 2; A[s * 4 + 1] = k * 2 + 1; A[s * 4 + 2] = (e.genre === 'moisissures' ? 5 : 6); A[s * 4 + 3] = e.duvet; B[s * 4] = e.gloss; B[s * 4 + 1] = e.exsud; B[s * 4 + 2] = e.relief; B[s * 4 + 3] = e.fibre != null ? e.fibre : (e.duvet > 0.6 ? 1 : 0.3);
      var c = hex(e.couleurs[1]); C[s * 3] = c[0] / 255; C[s * 3 + 1] = c[1] / 255; C[s * 3 + 2] = c[2] / 255; var d = hex(e.couleurs[2] || '#f0f0f0'); D[s * 3] = d[0] / 255; D[s * 3 + 1] = d[1] / 255; D[s * 3 + 2] = d[2] / 255; });
    ESP.forEach(function (e, k) { var h = e.halo || [0.85, 0.8, 0.6]; H[(k + 1) * 3] = h[0]; H[(k + 1) * 3 + 1] = h[1]; H[(k + 1) * 3 + 2] = h[2]; });
    A[3] = R.indices.duvet;
    R.fournirSupport = function (img, sup) {
      var src = img || procSupport(sup); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tSup); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { if (img) return R.fournirSupport(null, sup); throw e; }
      gl.generateMipmap(gl.TEXTURE_2D);
      var an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    };
    R.majSim = function (S) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tSp); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, S.sp);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tF1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, S.f1);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tF2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, S.f2);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tF3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, S.f3);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tF4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N >> 1, N >> 1, gl.RGBA, gl.UNSIGNED_BYTE, S.f4);
    };
    R.dimensionner = function (cssW, cssH, q) { var dpr = Math.min(window.devicePixelRatio || 1, 2) * (q || 1); var w = Math.max(64, Math.round(cssW * dpr)), h = Math.max(64, Math.round(cssH * dpr)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
    R.dessiner = function (tMs, sup) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.uniform1i(U.uSup, 0); gl.uniform1i(U.uSp, 1); gl.uniform1i(U.uF1, 2); gl.uniform1i(U.uF2, 3); gl.uniform1i(U.uTex, 4); gl.uniform1i(U.uF3, 5); gl.uniform1i(U.uF4, 6); gl.uniform1f(U.uLite, R.lite || 0); gl.uniform1f(U.uDry, R.dry || 0);
      gl.uniform3f(U.uView, R.vue.cx, R.vue.cy, R.vue.demi * 2); gl.uniform1f(U.uN, N); gl.uniform1f(U.uT, tMs / 1000); gl.uniform1f(U.uMm, sup.taille_mm); gl.uniform1f(U.uCond, R.cond); gl.uniform1f(U.uLitDuv, R.duvet); gl.uniform1f(U.uAsp, canvas.width / canvas.height);
      var L = R.lumiere, sw = 0.05 * Math.sin(tMs / 9000); gl.uniform3f(U.uL, L[0] + sw, L[1], L[2]); gl.uniform3f(U.uStain, 0.8, 0.68, 0.45); gl.uniform2f(U.uSel, R.sel[0], R.sel[1]);
      gl.uniform4fv(U.A, A); gl.uniform4fv(U.B, B); gl.uniform3fv(U.C, C); gl.uniform3fv(U.D, D); gl.uniform3fv(U.H, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    var unPx = new Uint8Array(4); R.attendre = function () { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, unPx); }; // force la fin du dessin en cours
    R.detruire = function () { var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); };
    R.procedurale = procedurale;
    return R;
  }
  return { creer: creer, NT: NT, COUCHES: COUCHES, procedurale: procedurale };
})();
