/* Voyages · coupe de sol — version FIDÈLE : le nuanceur de coupe de la Fourmilière lui-même (src/fo-coupe-shader.js, extrait sans changement de fo-coupe.js) et son
   champ de distance (FOU.coupe.construireSdf) : photo de coupe, grain éclairé d'en haut, chambres et galeries creusées DANS la terre de la photo (bord grumeleux
   qui suit les grains, liseré de terre tassée, voûte dans l'ombre, plancher éclairé, déblais), herbe et ciel de la photo.
   Charger : src/fo-outils.js, src/fo-gl.js, src/fo-coupe.js, src/fo-coupe-shader.js, puis coupe-fidele.js.
   const C = COUPE_F.creer(canvas, { sol: 'jardin' | 'prairie' | 'tropical' | 'atype', nid: COUPE_F.nid('fourmiliere' | 'terrier' | 'atype', graine), images: { jardin: 'images/coupe-jardin.webp', … } });
   C.nid  (largeur, profondeur en mm ; noeuds [{ x, y, rx, ry, etat, type, idx }] ; aretes [{ a, b, w, etat, kx, ky }])      C.creuser(x, y, r)  C.sale()  (après avoir modifié le nid)
   C.dessiner({ x, y, zoom, nuit: 0..1, neon: false, temps })    x, y : point du nid (mm) au centre de l'écran ; zoom : pixels par mm
   C.versMonde(px, py) → { x, y } mm      C.versEcran(x, y) → { x, y }       C.pret() : la photo est chargée
   « atype » : la coupe du talus d'Arachnofolies (ar-atype-coupe) avec un tube-chaussette creusé par le même nuanceur ; la scène complète de l'Atype (soie, grains, proies)
   reste dans arachnofolies/ar-terriers.js (elle dépend du système de scènes d'Arachnofolies). */
(function (g) {
  'use strict';
  const FOU = g.FOU, GLU = FOU.gl, O = FOU.outils;
  const LIGNE = { jardin: 0.125, prairie: 0.2, tropical: 0.115, atype: 0.255 };
  const rnd = (s) => O.mulberry32(s);
  function nid(type, graine) {
    const R = rnd(graine || 7), n = { largeur: 600, profondeur: 800, noeuds: [], aretes: [], sale: true }; let id = 0;
    const N = (x, y, rx, ry, t) => { n.noeuds.push({ idx: id, x, y, rx, ry, etat: 1, type: t || 'chambre' }); return id++; };
    const A = (a, b, w, kx, ky) => { const na = n.noeuds[a], nb = n.noeuds[b]; n.aretes.push({ a, b, w, etat: 1, kx: kx == null ? (na.x + nb.x) / 2 + (R() - 0.5) * 50 : kx, ky: ky == null ? (na.y + nb.y) / 2 : ky }); };
    if (type === 'atype') { // le tube-chaussette : un puits qui plonge dans le talus, un coude, puis le fourreau qui court dans la terre
      n.largeur = 600; n.profondeur = 900; const a = N(300, 4, 7, 7, 'entree'), b = N(300, 230, 7, 7), c = N(360, 330, 7, 7), d = N(400, 520, 8, 8); A(a, b, 15, 300, 120); A(b, c, 15, 320, 290); A(c, d, 15, 395, 420);
    } else if (type === 'terrier') {
      const e = N(120, 8, 14, 14, 'entree'), p = N(160, 190, 24, 18), q = N(340, 330, 64, 40), r = N(480, 250, 30, 22), s = N(520, 8, 14, 14, 'entree'); A(e, p, 22); A(p, q, 26); A(q, r, 22); A(r, s, 22);
    } else {
      let prec = N(300, 10, 14, 14, 'entree'), y = 60;
      for (let i = 0; i < 7; i++) { const x = 90 + R() * 420, yy = y + 70 + R() * 50, c = N(x, yy, 26 + R() * 34, 18 + R() * 16); A(prec, c, 12 + R() * 6); if (i > 1 && R() > 0.4) { const d2 = N(Math.max(60, Math.min(540, x + (R() - 0.5) * 220)), yy + 80, 20 + R() * 26, 14 + R() * 12); A(c, d2, 11); } prec = c; y = yy; }
    }
    return n;
  }
  function creer(canvas, o) {
    o = o || {}; const gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return null;
    const FS = FOU.coupeShader(GLU), pr = GLU.programme(gl, GLU.VS_PLEIN, FS, 'coupe'); if (!pr) return null;
    const type = o.sol || 'jardin', C = { nid: o.nid || nid(type === 'atype' ? 'atype' : 'fourmiliere', o.graine), type, aspect: 1.5, photo: 0 }, vao = gl.createVertexArray(); let texSdf = null, sdfW = 0, sdfH = 0, cam = { x: 300, y: 300, zoom: 1 }, vp = [0, 0, 1, 1];
    // terre de repli (strates dessinées) tant que la photo charge : même contenu que le bouchon de la Fourmilière
    const bouchon = document.createElement('canvas'); bouchon.width = 4; bouchon.height = 6; const bg = bouchon.getContext('2d'); bg.fillStyle = '#3b2a1c'; bg.fillRect(0, 0, 4, 6);
    let tex = GLU.texture(gl, 0, 0, { source: bouchon, mip: false });
    const src = (o.images || {})[type];
    if (src) { const im = new Image(); im.onload = () => { const t = GLU.texture(gl, 0, 0, { source: im, mip: true, aniso: true }); gl.deleteTexture(tex); tex = t; C.aspect = im.naturalHeight / im.naturalWidth; C.photo = 1; }; im.src = src; }
    const fond = GLU.texture(gl, 1, 1, { donnees: new Uint8Array([60, 50, 40, 255]) });
    C.pret = () => !!C.photo; C.sale = () => { C.nid.sale = true; };
    C.creuser = (x, y, r) => { const n = C.nid; n.noeuds.push({ idx: n.noeuds.length, x, y, rx: r, ry: r * 0.8, etat: 1, type: 'chambre' }); n.sale = true; };
    C.dessiner = (c) => {
      c = c || {}; cam = { x: c.x == null ? C.nid.largeur / 2 : c.x, y: c.y == null ? C.nid.profondeur * 0.35 : c.y, zoom: c.zoom || 1 };
      const d = Math.min(g.devicePixelRatio || 1, 2), w = Math.max(1, Math.round((canvas.clientWidth || canvas.width) * d)), h = Math.max(1, Math.round((canvas.clientHeight || canvas.height) * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      cam.zoom *= d; vp = [0, 0, w, h];
      if (C.nid.sale || !texSdf) { C.nid.sale = false; const s = FOU.coupe.construireSdf(C.nid); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        if (texSdf && sdfW === s.W && sdfH === s.H) { gl.bindTexture(gl.TEXTURE_2D, texSdf); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.W, s.H, gl.RED, gl.FLOAT, s.d); }
        else { // champ flottant R16F lu en bilinéaire (comme la Fourmilière) : bord lisse au pixel, sans paliers en gros plan
          if (texSdf) gl.deleteTexture(texSdf); texSdf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texSdf);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, s.W, s.H, 0, gl.RED, gl.FLOAT, s.d); sdfW = s.W; sdfH = s.H; }
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
      const nuit = c.nuit || 0, u = pr.u, lerp = O.lerp;
      gl.viewport(0, 0, w, h); gl.useProgram(pr.p);
      gl.uniform4f(u.uVp, 0, 0, w, h); gl.uniform3f(u.uCam, cam.x, cam.y, cam.zoom); gl.uniform2f(u.uNid, C.nid.largeur, C.nid.profondeur); gl.uniform1f(u.uSdfK, 1);
      gl.uniform1f(u.uAspectSol, C.aspect); gl.uniform1f(u.uFondOk, 0); gl.uniform1f(u.uLigne, C.photo ? (LIGNE[type] || 0.13) : 0); gl.uniform1f(u.uPhoto, C.photo);
      gl.uniform3f(u.uLum, lerp(0.95, 0.42, nuit), lerp(0.86, 0.5, nuit), lerp(0.72, 0.72, nuit)); gl.uniform3f(u.uAmb, lerp(0.32, 0.08, nuit), lerp(0.3, 0.09, nuit), lerp(0.3, 0.14, nuit));
      gl.uniform1f(u.uNeon, c.neon ? 1 : 0); gl.uniform1f(u.uNuit, nuit); gl.uniform1f(u.uTemps, c.temps || 0); gl.uniform1f(u.uPluie, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uSol, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texSdf); gl.uniform1i(u.uSdf, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fond); gl.uniform1i(u.uFond, 2);
      gl.disable(gl.BLEND); gl.bindVertexArray(vao); GLU.pleinEcran(gl);
    };
    C.versMonde = (px, py) => { const d = canvas.width / (canvas.clientWidth || canvas.width); return { x: cam.x + (px * d - vp[2] / 2) / cam.zoom, y: cam.y + (py * d - vp[3] / 2) / cam.zoom }; };
    C.versEcran = (x, y) => { const d = canvas.width / (canvas.clientWidth || canvas.width); return { x: ((x - cam.x) * cam.zoom + vp[2] / 2) / d, y: ((y - cam.y) * cam.zoom + vp[3] / 2) / d, k: cam.zoom / d }; };
    return C;
  }
  g.COUPE_F = { creer, nid };
})(typeof window !== 'undefined' ? window : globalThis);
