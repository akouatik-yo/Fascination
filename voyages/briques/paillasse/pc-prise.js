/* Paillasse & Compagnie · pc-prise.js : la toile prêtée. Un moteur écrit pour avoir SON canevas WebGL dessine dans une texture de NOTRE scène, sans le savoir.
 *
 *  PC.prise.brancher(renderer)                       une fois, après GR.rendu : PC.prise.brancher(V.gl)
 *  t = PC.prise.creer({ l, h, cssL, cssH, hdr })     l, h en points ; hdr : cible 16 bits. t se donne au moteur à la place du canevas.
 *     t.texture (THREE.Texture, à mettre dans un matériau) · t.rt · t.width, t.height (modifiables par le moteur) · t.css(l, h)
 *     t.avec(fn, { programme, sansAttente }) → ce que rend fn. TOUT ce que le moteur fait passe par là (création, chargement, dessin).
 *        programme    : un programme déjà lié (PC.prise.compiler) ; pendant fn, createProgram le rend et plus rien ne se compile
 *        sansAttente  : pendant fn, les questions « compilé ? lié ? » répondent oui tout de suite (le pilote compile en parallèle ; ne lire aucun emplacement d'uniforme avant la fin)
 *     t.lire(x, y, l, h) → Uint8Array · t.image() → canvas 2D (essais) · t.detruire()
 *  await PC.prise.compiler(vs, fs, { attribs, surAttente }) → WebGLProgram    compilé sans figer ; gardé en mémoire par ses deux sources
 *  Hors de t.avec, l'état appartient à three. Les avec ne s'emboîtent pas. L'image a son bas en y = 0, comme toute cible : une texture affichée avec uv ordinaires est droite.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, T = R.THREE;
let gl3 = null, w = null, dedans = null, khr = null;
const toiles = new Set(), programmes = new Map();
const COMPILE = ['createShader', 'shaderSource', 'compileShader', 'attachShader', 'linkProgram', 'deleteShader', 'detachShader', 'getShaderParameter', 'getShaderInfoLog', 'createProgram'];
/* rendre la main à three. resetState() remet la fenêtre de dessin sur la toile ENTIÈRE, et three ne la repose qu'au prochain setRenderTarget. Or, quand la vue bouge, la scène n'occupe qu'un coin de la toile que la page agrandit :
 * l'image dessinée juste après un `avec` partait trop grande et décalée, une image sur deux ou trois (« comme si un autre décor apparaissait »). Toujours reposer la cible derrière resetState(). */
const rendre = (cible) => { gl3.resetState(); gl3.setRenderTarget(cible || null); };
const PRISE = PC.prise = {
  brancher(renderer) { if (gl3 === renderer) return PRISE; gl3 = renderer; w = renderer.getContext(); khr = w.getExtension('KHR_parallel_shader_compile'); w.getExtension('EXT_color_buffer_float'); w.getExtension('EXT_color_buffer_half_float'); w.getExtension('OES_texture_float_linear');
    const c = renderer.domElement;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); PRISE.pertes++; programmes.clear(); for (const t of toiles) t._dire('webglcontextlost', e); }, false);
    c.addEventListener('webglcontextrestored', (e) => setTimeout(() => { khr = w.getExtension('KHR_parallel_shader_compile'); for (const t of toiles) { t._neuve = true; t.avec(() => t._dire('webglcontextrestored', e)); } if (PC.bus) PC.bus.dire('contexte:rendu', {}); }, 0), false);
    return PRISE; },
  /* combien de fois la carte graphique a tout oublié ; la() attend qu'elle soit là */ pertes: 0, async la() { while (w.isContextLost()) await new Promise((ok) => setTimeout(ok, 60)); },
  get gl() { return w; }, get renderer() { return gl3; },
  creer(o) {
    if (!gl3) throw new Error('PC.prise.brancher(renderer) d’abord');
    let l = Math.max(1, Math.round(o.l)), h = Math.max(1, Math.round(o.h)), cl = o.cssL || l, ch = o.cssH || h; const ecoute = new Map();
    const rt = new T.WebGLRenderTarget(l, h, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, type: o.hdr ? T.HalfFloatType : T.UnsignedByteType });
    let fb = null, sale = true;
    const refaire = () => { sale = false; if (rt.width !== l || rt.height !== h) rt.setSize(l, h); gl3.initRenderTarget(rt); fb = gl3.properties.get(rt).__webglFramebuffer; };
    const taille = (nl, nh) => { nl = Math.max(1, nl | 0); nh = Math.max(1, nh | 0); if (nl === l && nh === h) return; l = nl; h = nh; sale = true; if (dedans === t) { refaire(); etat(); lier(); } };
    const etat = () => { w.bindVertexArray(null); for (const k of [w.DEPTH_TEST, w.CULL_FACE, w.BLEND, w.SCISSOR_TEST, w.STENCIL_TEST, w.POLYGON_OFFSET_FILL, w.SAMPLE_ALPHA_TO_COVERAGE]) w.disable(k); w.depthMask(false); w.colorMask(true, true, true, true); w.blendEquation(w.FUNC_ADD); w.blendFunc(w.ONE, w.ZERO); w.clearColor(0, 0, 0, 0);
      w.pixelStorei(w.UNPACK_FLIP_Y_WEBGL, false); w.pixelStorei(w.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); w.pixelStorei(w.UNPACK_COLORSPACE_CONVERSION_WEBGL, w.BROWSER_DEFAULT_WEBGL); w.pixelStorei(w.UNPACK_ALIGNMENT, 4); w.pixelStorei(w.UNPACK_ROW_LENGTH, 0); w.pixelStorei(w.UNPACK_SKIP_ROWS, 0); w.pixelStorei(w.UNPACK_SKIP_PIXELS, 0); w.pixelStorei(w.UNPACK_SKIP_IMAGES, 0); w.pixelStorei(w.UNPACK_IMAGE_HEIGHT, 0); w.bindBuffer(w.PIXEL_UNPACK_BUFFER, null); w.activeTexture(w.TEXTURE0); };
    const lier = () => { const P = Object.getPrototypeOf(w); P.bindFramebuffer.call(w, w.FRAMEBUFFER, fb); P.viewport.call(w, 0, 0, l, h); };
    const t = {
      rt, texture: rt.texture, style: {}, dataset: {}, ownerDocument: typeof document !== 'undefined' ? document : null, isConnected: true, tagName: 'CANVAS',
      get width() { return l; }, set width(v) { taille(v, h); }, get height() { return h; }, set height(v) { taille(l, v); },
      get clientWidth() { return cl; }, get clientHeight() { return ch; }, css(a, b) { cl = a; ch = b; },
      getBoundingClientRect: () => ({ left: 0, top: 0, x: 0, y: 0, right: cl, bottom: ch, width: cl, height: ch }),
      getContext: (genre) => (/webgl/.test(genre) ? w : null),
      addEventListener(n, fn) { if (!ecoute.has(n)) ecoute.set(n, new Set()); ecoute.get(n).add(fn); }, removeEventListener(n, fn) { const E = ecoute.get(n); if (E) E.delete(fn); },
      _dire(n, e) { const E = ecoute.get(n); if (E) for (const fn of [...E]) { try { fn(e); } catch (x) { console.error(x); } } },
      set _neuve(v) { sale = true; },
      avec(fn, o2) {
        if (dedans) throw new Error('PC.prise : deux avec emboîtés'); if (w.isContextLost()) return undefined;
        const P = Object.getPrototypeOf(w), pr = o2 && o2.programme, sa = o2 && o2.sansAttente, poses = ['bindFramebuffer', 'canvas', 'drawingBufferWidth', 'drawingBufferHeight'];
        dedans = t; const ou = gl3.getRenderTarget();
        try {
          if (sale) refaire(); etat();
          w.bindFramebuffer = (k, f) => P.bindFramebuffer.call(w, k, f == null ? fb : f);
          /* « l'écran » du moteur est notre cible : sa taille est la nôtre */
          for (const [k, get] of [['canvas', () => t], ['drawingBufferWidth', () => l], ['drawingBufferHeight', () => h]]) Object.defineProperty(w, k, { configurable: true, get });
          if (pr) { const vide = {}; w.createProgram = () => pr; w.createShader = () => vide; for (const n of ['shaderSource', 'compileShader', 'attachShader', 'linkProgram', 'deleteShader', 'detachShader']) w[n] = () => {}; w.getShaderParameter = () => true; w.getShaderInfoLog = () => ''; poses.push(...COMPILE); }
          else if (sa) { w.getShaderParameter = (s, k) => (k === w.COMPILE_STATUS ? true : P.getShaderParameter.call(w, s, k)); w.getProgramParameter = (p, k) => (k === w.LINK_STATUS ? true : P.getProgramParameter.call(w, p, k)); poses.push('getShaderParameter', 'getProgramParameter'); }
          lier(); return fn(t);
        } finally { for (const n of poses) delete w[n]; dedans = null; w.bindVertexArray(null); w.depthMask(true); w.disable(w.SCISSOR_TEST); rendre(ou); }
      },
      lire(x, y, a, b) { x = x || 0; y = y || 0; a = a || l; b = b || h; const px = o.hdr ? new Float32Array(a * b * 4) : new Uint8Array(a * b * 4); const ou = gl3.getRenderTarget(); if (sale) refaire(); w.bindFramebuffer(w.FRAMEBUFFER, fb); w.readPixels(x, y, a, b, w.RGBA, o.hdr ? w.FLOAT : w.UNSIGNED_BYTE, px); rendre(ou); return px; },
      image() { const px = t.lire(), c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d'), im = x.createImageData(l, h); for (let j = 0; j < h; j++) for (let i = 0; i < l * 4; i++) im.data[j * l * 4 + i] = px[(h - 1 - j) * l * 4 + i]; x.putImageData(im, 0, 0); return c; },
      detruire() { toiles.delete(t); rt.dispose(); ecoute.clear(); },
    };
    toiles.add(t); { const ou = gl3.getRenderTarget(); refaire(); rendre(ou); } return t;
  },
  compiler(vs, fs, o) {
    const cle = vs + '\u0000' + fs, deja = programmes.get(cle); if (deja) return deja; o = o || {};
    const p = (async () => { await PRISE.la(); const n = PRISE.pertes; const sh = (g, s) => { const q = w.createShader(g); w.shaderSource(q, s); w.compileShader(q); return q; }, a = sh(w.VERTEX_SHADER, vs), b = sh(w.FRAGMENT_SHADER, fs), pr = w.createProgram(); w.attachShader(pr, a); w.attachShader(pr, b); if (o.attribs) for (const n in o.attribs) w.bindAttribLocation(pr, o.attribs[n], n); w.linkProgram(pr); w.flush();
      /* attendre la fin sans interroger le lien (qui, lui, bloque). Sans l'extension : une clôture GPU, puis au pire deux secondes */
      const t0 = performance.now(), clot = khr ? null : w.fenceSync(w.SYNC_GPU_COMMANDS_COMPLETE, 0);
      for (;;) { await new Promise((ok) => setTimeout(ok, 16)); if (w.isContextLost() || performance.now() - t0 > 30000) break; if (khr ? w.getProgramParameter(pr, khr.COMPLETION_STATUS_KHR) : w.getSyncParameter(clot, w.SYNC_STATUS) === w.SIGNALED || performance.now() - t0 > 2000) break; }
      /* la carte graphique a tout oublié entre-temps : on recommence */ if (n !== PRISE.pertes || w.isContextLost()) { await PRISE.la(); if (programmes.get(cle) === p) programmes.delete(cle); return PRISE.compiler(vs, fs, o); }
      if (!w.getProgramParameter(pr, w.LINK_STATUS) && !w.isContextLost()) { programmes.delete(cle); throw new Error('nuanceur : ' + (w.getProgramInfoLog(pr) || '') + (w.getShaderInfoLog(b) || w.getShaderInfoLog(a) || '')); }
      w.deleteShader(a); w.deleteShader(b); return pr; })();
    programmes.set(cle, p); return p;
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
